// Isopod rules (test961, dashboard and Leaflitter alike: app/www/isopodlogic.js): a Count Update dated before the bin was added
// (its "Added" entry carries the rough count) is older news and doesn't replace the count; taking back an arrival of 0 alive
// into a new, uncounted bin leaves it uncounted (blank), not 0.
const { boot, check, done, tick } = require("./iso-boot.js");
const L = require("../app/www/isopodlogic.js");
const J = JSON.stringify, sk = (date) => Date.parse(`${date}T19:00:00Z`);
(async () => {
  // the rule itself
  const base = { n: 50, text: "", at: sk("2026-12-24") + 1000, seen: [] };
  const added = { type: "event", id: "a1", date: "2026-12-24", sortKey: sk("2026-12-24"), species: "Bin", event: "Added", qty: "50" };
  const old = { type: "event", id: "c1", date: "2026-12-01", sortKey: sk("2026-12-01"), species: "Bin", event: "Count Update", qty: 99, fx: { at: base.at + 5000, count: 50 } };
  const ents = [old, added].map((d) => ({ it: { uid: d.id, description: J(d) }, d }));
  check(L.IsoLogic.adjust(base, old, ents, 1).covered === true, "a Count Update before the Added entry is covered by it");
  const noAdded = [old].map((d) => ({ it: { uid: d.id, description: J(d) }, d }));
  check(L.IsoLogic.adjust(base, old, noAdded, 1).base.n === 99, "with no Added entry (older bins) it still sets the baseline, as before");
  const arr0 = { type: "event", id: "r1", date: "2026-12-24", sortKey: sk("2026-12-24"), species: "Bin", event: "Arrived", note: "12 Dead On Arrival", fx: { at: 1, count: "", countNote: "" } };
  check(L.IsoLogic.adjust({ n: 0, text: "", at: sk("2026-12-25"), seen: [] }, arr0, [], -1).base.n === null, "taking back a 0-alive arrival into an uncounted bin: uncounted again");
  check(L.IsoLogic.adjust({ n: 5, text: "", at: sk("2026-12-25"), seen: [] }, arr0, [], -1).base.n === 5, "but a bin with a count of its own keeps it");

  // in the app, through the card
  const a = await boot();
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_add", service_data: { species: "Beta", count: "50" } });
  await tick(100);
  await a.card._logVia("isopod_log", { species: "Beta", event: "Count Update", quantity: "99", date: "2026-12-01" }, "Beta", "todo.isopod_log"); await tick(400);
  const beta = () => a.bins().find((x) => x.name === "Beta").d;
  check(+beta().count === 50, "a Count Update backdated before the colony was added leaves its count: 50");
  check(a.lists().log.some((x) => / · Beta · Count Update 99/.test(x.summary)), "the entry is still in the log");
  // a current Count Update still replaces it
  await a.card._logVia("isopod_log", { species: "Beta", event: "Count Update", quantity: "60" }, "Beta", "todo.isopod_log"); await tick(400);
  check(+beta().count === 60, "today's Count Update still sets it: 60");
  // new-bin order, 0 alive, Undo → blank
  const ok = await a.card._buyNewBin({ what: "Powder Blue", price: 20, qty: 12, note: "", date: "2026-12-24", seller: "", platform: "", order: true }); await tick(200);
  check(ok !== false && a.bins().some((x) => x.name === "Powder Blue"), "ordered into a new colony");
  Object.assign(a.card._state, { open: "Powder Blue", modal: null }); a.card._render(); await tick(40);
  await a.click("[data-arrive]", 60); a.type("#oalive", "0"); a.type("#odoa", "12"); await a.click("#oarrsave", 600);
  const pb = () => a.bins().find((x) => x.name === "Powder Blue").d;
  check(String(pb().count) === "0", "0 alive: count 0");
  a.w.document.getElementById("toastact").click(); await tick(500);
  check(pb().count === undefined || pb().count === "", "Undo: the colony is uncounted again, not 0");
  check(a.card._openOrders("Powder Blue").length === 1, "and the order is open again");
  done("test961");
})().catch((e) => { console.error(e); process.exit(1); });
