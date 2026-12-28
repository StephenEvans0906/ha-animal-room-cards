// R7 part U (3): Due first, Siphon. The app IS the card (one model), so this checks the one model's readers against each
// other on older shapes: the tank page's Equipment / Regular Doses rows (the new big line), Today / the widget
// (widgetRows: late days) and the tile, for gear and doses saved as text ("2 weeks", "weekly"), Last "12/01/2026",
// entries dated "12/10/2026" / "Dec 12, 2026". Run: REPO=<checkout> node sip-duefirst.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
const LocalHass = require(path.join(REPO, "app/www/localhass.js"));
const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
const J = JSON.stringify, read = (p) => fs.readFileSync(path.join(REPO, p), "utf8"), tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
(async () => {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD("2026-12-22T12:00:00").getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.Date, n0 = ND.now(); global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.FishLogic = FishLogic; w.customElements.define("ha-card", class extends w.HTMLElement {});
  const eq = [
    { name: "Sponge", kind: "sponge", every: "2 weeks", last: "12/01/2026" },
    { name: "Canister", kind: "canister", every: "monthly", last: "Nov 30, 2026" },
    { name: "UV", kind: "other", every: "6 months", last: "2026-07-01" },
    { name: "CO2", kind: "co2", every: "every 30 days", last: "12/01/2026" },
    { name: "Heater", kind: "heater", last: "12/20/2026" },
  ];
  const tank = rec("Planted", { id: "pl", name: "Planted", group: "Fish", wcDays: "weekly", started: "01/01/2026", livestock: [], equipmentList: eq, doses: [{ what: "Easy Green", every: "weekly" }, { what: "Excel", every: "3d" }, { what: "Iron" }] });
  const log = [rec("x", { id: "f1", type: "filter", date: "12/10/2026", tankId: "pl", what: "sponge", sortKey: 1 }), rec("x", { id: "f2", type: "filter", date: "Dec 12, 2026", tankId: "pl", what: "CO2", act: "Refilled", sortKey: 2 }), rec("x", { id: "d1", type: "dose", date: "12/19/2026", tankId: "pl", what: "easy green", sortKey: 3 }), rec("x", { id: "w1", type: "wc", date: "Dec 10, 2026", tankId: "pl", sortKey: 4 })];
  const st = await new Store(memoryBackend({})).load();
  st.lists.tanks = [tank]; st.lists.log = log; st.lists.supplies = []; st.lists.deleted = []; for (const n of ["tanks", "log", "supplies", "deleted"]) await st.saveList(n);
  const local = LocalHass.createLocalHass(st, FishLogic);
  const card = w.document.createElement("fish-room-card"); card.setConfig({ type: "custom:fish-room-card", ask: false }); w.document.body.appendChild(card); card.hass = local.hass; await tick(200);
  const R = card.shadowRoot;
  const tile = sq((R.querySelector("[data-open]") || {}).textContent);
  R.querySelector("[data-open]").click(); await tick(200);
  const rows = {};
  for (const r of R.querySelectorAll("#ov .kv")) { const b = r.querySelector(".duebig"); const name = sq(r.firstElementChild.firstChild && r.firstElementChild.firstChild.textContent).replace(/^🧪\s*/, ""); if (!name) continue; rows[name.toLowerCase()] = b ? { big: sq(b.textContent), cls: b.className, small: sq(b.nextElementSibling && b.nextElementSibling.nextElementSibling && b.nextElementSibling.nextElementSibling.textContent) } : { big: sq(r.lastElementChild.textContent).slice(0, 60), cls: "", small: "" }; }
  const today = card.widgetRows(undefined, { kit: true });
  console.log(`# Siphon Due first: tank page rows vs Today/widget rows, older shapes; ${REPO}`);
  console.log(`tile: ${tile.slice(0, 200)}`);
  const late = (s) => { let m; if ((m = /Overdue (\d+)d/.exec(s))) return +m[1]; if (/Due Today/.test(s)) return 0; if ((m = /Due In (\d+)d/.exec(s))) return -m[1]; return null; };
  let diffs = 0;
  for (const [n, x] of Object.entries(rows)) {
    if (!["sponge", "canister", "uv", "co2", "heater", "easy green", "excel", "iron"].includes(n)) continue;
    const tr = today.find((r) => (r.kind === "gear" || r.kind === "dose") && r.title.toLowerCase().includes(n));
    const l = late(x.big), inToday = !!tr, shouldToday = l != null && l >= 0;
    const same = inToday === shouldToday && (!tr || tr.late === l);
    if (!same) diffs++;
    console.log(`${same ? "SAME" : "DIFF"} ${n}: page "${x.big}" [${(x.cls.match(/neg|warnc/) || ["plain"])[0]}] "${x.small}" | Today ${tr ? `"${tr.title}" late ${tr.late}` : "not listed"}`);
  }
  console.log(`Today rows: ${J(today.map((r) => r.text))}`);
  console.log(`${diffs} DIFF rows`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
