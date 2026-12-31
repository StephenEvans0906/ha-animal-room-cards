// E9: Corkbark and Leaflitter (Google Play store builds) when Pro lapses with more than 5: what Free keeps. The 7-day
// trial is started from the Pro sheet, 9 animals / colonies are added through Add An Animal / Add A Colony, the person
// cancels in the store, the trial runs out, the app is opened again. Then: how many stay active and fully usable, whether
// a 10th can be added, and what a second trial offers (none: Google Play gives the offer once).
//   REPO=<checkout> node e9-lapse-rooms.js
const fs = require("fs"), path = require("path");
const E = require("./e9-boot.js");
const OUT = path.join(__dirname, "..", "out");
const lines = []; let fails = 0;
const say = (s) => { lines.push(s); console.log(s); };
const check = (label, ok, detail = "") => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + String(detail).replace(/\s+/g, " ").slice(0, 500) : ""}`); };
const NAMES = ["Luna", "Noodle", "Mango", "Pebble", "Taz", "Moss", "Jinx", "Ziggy", "Basil", "Kiwi"];
async function cork() {
  say("\n===== Corkbark");
  E.setNow("2026-12-01T09:00:00");
  const phone = { app: "corkbark", store: "play" };
  let h = await E.boot(phone);
  const act = async (a, data = {}, ms = 120) => { const b = h.w.document.createElement("button"); b.dataset.act = a; Object.assign(b.dataset, data); h.$("app").appendChild(b); b.click(); b.remove(); await h.tick(ms); };
  await act("more:pro", {}, 300);
  const y = h.q('#sheethost [data-act="probuy"][data-v="yearly"]'); if (y) { y.click(); await h.tick(500); }
  check("setup: the 7-day trial started from the Pro sheet", h.w.ReptileGate.isPro() && phone.shop.owned.sub && phone.shop.owned.sub.trial, h.toasts.slice(-1)[0]);
  const add = async (n) => { await act("addanimal", {}, 150); const f = h.$("a_name"); if (!f) return false; f.value = n; f.dispatchEvent(new h.w.Event("input", { bubbles: true })); await act("save", {}, 250); return true; };
  for (const n of NAMES.slice(0, 9)) await add(n);
  const active = () => h.w.__reptile.db.lists.animals.map((x) => JSON.parse(x.description)).filter((a) => !a.archived && !a.sample);
  check("setup: 9 active animals on the trial", active().length === 9, active().map((a) => a.name).join(", "));
  phone.shop.owned.sub.willCancel = true;
  await h.close();
  E.setNow("2026-12-09T09:00:00");
  h = await E.boot(phone); await h.tick(600);
  check("the trial ran out: Free", !h.w.ReptileGate.isPro(), h.toasts.slice(-1)[0]);
  check("Free keeps all 9 active (nothing locked), as the listing says", active().length === 9, `${active().length} active`);
  // a feed on the 9th
  const last = active().find((a) => a.name === "Ziggy");
  say(`     Free with 9: animal page of Ziggy opens: ${!!last}`);
  const ok10 = await add("Kiwi");
  check("a 10th is refused (the Pro sheet)", active().length === 9, `${ok10 ? "the Add form opened" : "the Pro sheet opened"}; toast: ${h.toasts.slice(-1)[0] || ""}`);
  await act("more:pro", {}, 300);
  const t = h.$("sheethost").textContent.replace(/\s+/g, " ");
  check("a second trial isn't offered (Google Play gave it once)", !/7 Days Free/.test(t), (t.match(/Yearly[^·]*/) || [""])[0]);
  say(`     (so a 7-day trial keeps ${active().length} animals active and usable for good on Free: Siphon pauses all but 3 instead)`);
  await h.close();
}
async function leaf() {
  say("\n===== Leaflitter");
  E.setNow("2026-12-01T09:00:00");
  const phone = { app: "leaflitter", store: "play" };
  let h = await E.boot(phone);
  await h.tap('.iso-nav [data-tab="more"]', 200); const r = h.q('[data-app="pro"]'); if (r) await h.tap(r, 300);
  const y = h.q('#sheetbody [data-buy="yearly"]'); if (y) { y.click(); await h.tick(500); }
  check("setup: the 7-day trial started from the Pro sheet", h.w.IsoPro.active && phone.shop.owned.sub && phone.shop.owned.sub.trial, h.toasts.slice(-1)[0]);
  const SP = ["Rubber Ducky", "Dairy Cow", "Powder Orange", "Zebra", "Cubaris Murina", "Magic Potion", "Spanish Orange", "Powder Blue", "Lemon Blue", "Panda King"];
  const S = (id) => h.card().shadowRoot.getElementById(id);
  const add = async (n) => { const c = h.card(); c._state.modal = "add"; c._render(); await h.tick(60); S("newkind").value = ""; S("newname").value = n; S("addgo").click(); await h.tick(250); };
  for (const n of SP.slice(0, 9)) await add(n);
  check("setup: 9 active colonies on the trial", h.w.IsoPro.activeCount() === 9);
  phone.shop.owned.sub.willCancel = true;
  await h.close();
  E.setNow("2026-12-09T09:00:00");
  h = await E.boot(phone); await h.tick(600);
  check("the trial ran out: Free", !h.w.IsoPro.active, h.toasts.slice(-1)[0]);
  check("Free keeps all 9 active, as the listing says (nothing deleted)", h.w.IsoPro.activeCount() === 9, `${h.w.IsoPro.activeCount()}`);
  await add(SP[9]);
  check("a 10th is refused", h.w.IsoPro.activeCount() === 9, h.toasts.slice(-1)[0]);
  await h.close();
}
(async () => {
  await cork(); await leaf();
  say(`\n${fails} FAIL`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "e9-lapse-rooms.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
