// J, the in-between days: the dashboard runs the NEW card (the CDN updates within minutes) while the phone still runs the
// OLD app (Play updates later). Dashboard and phone both log on the same row, the old phone edits the tank, then the
// phone updates and syncs with the NEW app. Every number is checked against what was logged.
// Run: node mixed.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OLD, NEW, OUT, J, P, tick, req, read, numbers, diffNumbers, fakeHA, dashboard, cardNumbers } = L;
const { bootApp } = require("./applib.js");
const fs = require("fs"), path = require("path");
const OFL = req(OLD, "app/www/fishlogic.js");
const { Store, memoryBackend } = req(OLD, "app/www/store.js");
const OSync = req(OLD, "app/www/sync.js");
const LocalHass = req(OLD, "app/www/localhass.js");
const oldFiles = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));
const oldNums = P(fs.readFileSync(path.join(OUT, "old-numbers.json"), "utf8"));

async function oldPhoneCard(st) {
  const { JSDOM } = require(path.join(NEW, "node_modules/jsdom"));
  const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" }).window;
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(OLD, f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const local = LocalHass.createLocalHass(st, OFL);
  const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false, title: "Siphon" });
  w.document.body.appendChild(c); c.hass = local.hass; await tick(200);
  return { w, c, R: c.shadowRoot, toasts };
}

(async () => {
  const files = { ...oldFiles };
  const st = await new Store(memoryBackend(files)).load();
  const ha = fakeHA(oldHA);
  const dash = await dashboard(NEW, ha);
  const log = [];
  const nums = () => ({ phone: numbers(st.lists), ha: numbers(ha.lists) });
  let prev = nums();
  const step = async (name, fn) => { const r = await fn(); await tick(250); const n = nums(); log.push({ step: name, r: typeof r === "object" ? J(r).slice(0, 200) : r, phone: diffNumbers(prev.phone, n.phone), ha: diffNumbers(prev.ha, n.ha) }); prev = n; };
  const ph = await oldPhoneCard(st);
  await step("new dashboard: Loss 1 Neon Tetra (Community 75g)", () => dash.c._script("fish_log", { tank: "community-75g", type: "loss", what: "Neon Tetra", count: 1 }));
  await step("new dashboard: Birth 6 Blue Dream Shrimp (Shrimp Rack 2)", () => dash.c._script("fish_log", { tank: "shrimp-rack-2", type: "birth", what: "Blue Dream Shrimp", count: 6 }));
  await step("old phone sync", () => OSync.runSync({ conn: ha.conn, store: st, review: false }).then((r) => ({ status: r.status, left: r.left })));
  await step("old phone: Added 5 Neon Tetra", () => ph.c._script("fish_log", { tank: "community-75g", type: "added", what: "Neon Tetra", count: 5 }));
  await step("old phone: Sale 4 Blue Dream Shrimp", () => ph.c._script("fish_log", { tank: "shrimp-rack-2", type: "sale", what: "Blue Dream Shrimp", count: 4, price: 20 }));
  await step("old phone Edit Tank (Community 75g): Otocinclus 3 -> 4 (UI)", async () => {
    const R = ph.R; [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Community 75g")).click(); await tick(80);
    R.getElementById("editbtn").click(); await tick(80);
    const oto = [...R.querySelectorAll("#rows_ls .erow")].find((x) => x.querySelector(".r-name") && x.querySelector(".r-name").value === "Otocinclus");
    oto.querySelector(".r-count").value = "4"; R.getElementById("edsave").click(); await tick(400);
    R.getElementById("close") && R.getElementById("close").click(); await tick(30);
    return ph.toasts[ph.toasts.length - 1];
  });
  await step("old phone sync", () => OSync.runSync({ conn: ha.conn, store: st, review: false }).then((r) => ({ status: r.status, left: r.left })));
  const rowAfterOld = P(ha.lists.tanks.find((x) => x.summary === "Community 75g").description).livestock;
  await step("new dashboard: Added 1 Neon Tetra", () => dash.c._script("fish_log", { tank: "community-75g", type: "added", what: "Neon Tetra", count: 1 }));
  await step("new dashboard: Loss 1 Blue Dream Shrimp", () => dash.c._script("fish_log", { tank: "shrimp-rack-2", type: "loss", what: "Blue Dream Shrimp", count: 1 }));
  // the phone updates: the NEW app on the old app's files
  const appFiles = {}; for (const [k, v] of Object.entries(files)) appFiles[`fishroom/${k}`] = v;
  const app = await bootApp(appFiles, ha); await app.idle(); await tick(4800); await app.idle();
  const final = { phone: numbers(app.phone()), ha: numbers(ha.lists) };
  log.push({ step: "phone updates to the new app, syncs (+ recount)", toasts: app.toasts, syncline: app.syncline(), phone: diffNumbers(prev.phone, final.phone), ha: diffNumbers(prev.ha, final.ha) });
  const expect = { "Community 75g / Neon Tetra": oldNums["Community 75g / Neon Tetra"] - 1 + 5 + 1, "Shrimp Rack 2 / Blue Dream Shrimp": oldNums["Shrimp Rack 2 / Blue Dream Shrimp"] + 6 - 4 - 1, "Community 75g / Otocinclus": 4 };
  const wrong = Object.entries(expect).filter(([k, v]) => final.phone[k] !== v || final.ha[k] !== v).map(([k, v]) => `${k}: expected ${v}, phone ${final.phone[k]}, HA ${final.ha[k]}`);
  console.log(J({ log, rowsAfterOldPhoneEditTank: rowAfterOld.map((x) => ({ name: x.name, count: x.count, hasBase: !!x.base })), expect, wrong, phoneVsHA: diffNumbers(final.phone, final.ha), dashboardShows: diffNumbers(final.ha, cardNumbers(dash.c)) }, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
