// R10 blocker 2 on the dashboard card (Home Assistant lists, IsoScripts as script.isopod_log): Edit Entry keeps an open order in
// Isopods, and 📦 Arrived refuses a Supplies order or another line's What with the line check's words; nothing is counted.
// The Restore sheet's line check (lineIssues) names an arrived order of another line whatever its Category.
const { JSDOM } = require("jsdom");
const { boot, tick, check, done, read } = require("./iso-boot.js");
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const sk = Date.parse("2026-12-21T19:00:00Z");
async function dashboard(log) {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const item = (summary, d, i) => ({ uid: `u${i}`, summary, status: "needs_action", description: JSON.stringify(d) });
  await store.restoreLists({ tanks: [item("Dairy Cow", { id: "b1", added: "2026-12-01", count: 40 }, 1), item("Cubaris Rubber Ducky", { id: "b2", added: "2026-12-01", count: 20 }, 2)], log: log.map((d, i) => item(`Dec 21 · Dairy Cow · Bought 10 · $30 · ${d.what}`, d, 10 + i)), supplies: [], deleted: [] });
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const toasts = []; w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(150);
  return { w, store, c, toasts, last: () => toasts[toasts.length - 1] || "" };
}
const O = (what, cat, order = "open") => ({ type: "event", id: "o1", date: "2026-12-21", sortKey: sk, species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what, cat, order });
(async () => {
  for (const [what, cat, re] of [["Cork Bark", "Supplies", /Only Isopods Arrive Into A Colony/], ["Cubaris", "Isopods", /Lines Stay Separate: Cubaris Can't Go Into Dairy Cow/]]) {
    const D = await dashboard([O(what, cat)]);
    D.c._state.arriving = "u10"; D.c._render(); await tick(40);
    const r = D.c.shadowRoot;
    // the form's boxes as the popup draws them
    const host = D.w.document.createElement("div"); host.innerHTML = `<input id="oarrdate" value="2026-12-24"><input id="oalive" value="10">`;
    const g0 = r.getElementById.bind(r); r.getElementById = (id) => g0(id) || host.querySelector(`#${id}`);
    const ok = await D.c._arrive("u10", "Dairy Cow"); await tick(150);
    const bin = P(D.store.lists.tanks.find((x) => x.summary === "Dairy Cow").description);
    check(!ok && re.test(D.last()) && String(bin.count) === "40" && !D.store.lists.log.some((x) => P(x.description).event === "Arrived"), `dashboard 📦 Arrived ${what} (${cat}): ${D.last()} · count ${bin.count}`);
  }
  // Edit Entry on the card: Category out of Isopods refused
  const D = await dashboard([O("Starter Culture", "Isopods")]);
  const it = D.store.lists.log[0], old = P(it.description);
  const res = await D.c._commitEdit("todo.isopod_log", it, old, { ...old, cat: "Supplies", what: "Cubaris" }, "x");
  check(res && /An Online Order Stays In Isopods/.test(res.error), `card Edit Entry keeps the order in Isopods: ${res && res.error}`);
  const res2 = await D.c._commitEdit("todo.isopod_log", it, old, { ...old, what: "Orange Dairy Cow" }, "x");
  check(res2 && /Lines Stay Separate: Orange Dairy Cow Can't Go Into Dairy Cow/.test(res2.error), `and its What gets the line check: ${res2 && res2.error}`);
  // the Restore sheet's line check: an order that arrived was counted in, whatever its Category says; an open Supplies one isn't
  const t = await boot();
  const bins = [{ summary: "Dairy Cow", description: JSON.stringify({ id: "b1", count: 40 }) }, { summary: "Cubaris Rubber Ducky", description: "{}" }];
  const li = (o) => t.w.IsoApp.lineIssues(bins, [{ description: JSON.stringify(o) }]).filter((x) => x.kind === "buy").map((x) => x.what);
  check(li(O("Cubaris", "Supplies", "arrived")).join() === "Cubaris", "an arrived Supplies order of Cubaris is named");
  check(li(O("Cork Bark", "Supplies", "open")).join() === "", "an open Supplies order isn't (📦 Arrived refuses it)");
  check(li(O("Cubaris", "Isopods", "open")).join() === "Cubaris", "an open Isopods order of Cubaris is named, as before");
  done("test3507");
})();
