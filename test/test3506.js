// R10 blocker 2 (Leaflitter part L 1): 📦 Arrived counts only isopods of the colony's own line. An open order whose Category
// isn't Isopods (a restored backup, older HA: "Cork Bark" Supplies) or whose What is another line ("Orange Dairy Cow") is
// refused by the app's 📦 Arrived and by isopod_log's JS copy, and nothing is counted; a Starter Culture still arrives.
// isopod_log refuses an online order outside Isopods. From r10L-order.js.
const { app, tick, check, done } = require("./d9leaf.js");
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const ord = (what, cat) => ({ summary: `Dec 21 · Dairy Cow · Bought 10 · $30 · ${what}`, d: { type: "event", id: "o1", date: "2026-12-21", sortKey: Date.parse("2026-12-21T19:00:00Z"), species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what, cat, order: "open" } });
const BINS = [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }];
(async () => {
  const a = await app({ freeColonies: 99 });
  const cnt = () => P(a.lists().tanks.find((x) => x.summary === "Dairy Cow")).count;
  const arrive = async () => {
    await a.open("Dairy Cow"); const it = a.lists().log.find((y) => P(y).id === "o1");
    const b = a.$$("[data-arrive]").find((el) => el.dataset.arrive === it.uid); if (!b) return "(no 📦 Arrived)";
    await a.click(b, 120); a.type(a.$("#oalive"), "10"); await a.click("#oarrsave", 600); const t = a.toast(); await a.closeAll(); return t;
  };
  for (const [what, cat, re] of [["Orange Dairy Cow", "Supplies", /Only Isopods Arrive Into A Colony: This Order Is Supplies/], ["Cork Bark", "Supplies", /Only Isopods Arrive Into A Colony/], ["Cubaris", "Isopods", /Lines Stay Separate: Cubaris Can't Go Into Dairy Cow/], ["Orange Dairy Cow", "Isopods", /Lines Stay Separate: Orange Dairy Cow Can't Go Into Dairy Cow/]]) {
    await a.seed({ tanks: BINS, log: [ord(what, cat)] });
    const t = await arrive();
    check(re.test(t) && String(cnt()) === "40" && !a.lists().log.some((y) => P(y).event === "Arrived") && P(a.lists().log.find((y) => P(y).id === "o1")).order === "open", `${what} (${cat}): ${t} · count ${cnt()}`);
  }
  await a.seed({ tanks: BINS, log: [ord("Starter Culture", "Isopods")] });
  const ok = await arrive();
  check(/📦 Arrived: 10 Dairy Cow · Count Now 50/.test(ok) && String(cnt()) === "50", `a Starter Culture arrives: ${ok}`);
  // isopod_log's JS copy, on its own (the live script's twin)
  const L = a.L, bd = { id: "b1", added: "2026-12-01", count: 40 }, bin = { summary: "Dairy Cow", description: JSON.stringify(bd), status: "needs_action" };
  const opts = (o) => ({ today: "2026-12-24", now: Date.UTC(2026, 11, 24, 17), bins: [bin, { summary: "Cubaris Rubber Ducky", description: "{}" }], log: [{ description: JSON.stringify(o.d) }] });
  for (const [what, cat, re] of [["Cork Bark", "Supplies", /^Only Isopods Arrive Into A Colony: This Order Is Supplies$/], ["Cubaris", "Isopods", /^Lines Stay Separate: Cubaris Can't Go Into Dairy Cow$/]]) {
    const r = L.isoLog(bin, { species: "Dairy Cow", event: "Arrived", quantity: "10", pair: "o1" }, opts(ord(what, cat)));
    check(!r.ok && re.test(r.error), `isoLog Arrived ${what} (${cat}): ${r.ok ? "ok" : r.error}`);
  }
  const g = L.isoLog(bin, { species: "Dairy Cow", event: "Arrived", quantity: "10", pair: "o1" }, opts(ord("Starter Culture", "Isopods")));
  check(g.ok && String(g.next.count) === "50", `isoLog Arrived Starter Culture counts: ${g.ok ? g.next.count : g.error}`);
  for (const c of ["Supplies", "Other"]) {
    const r = L.isoLog(bin, { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: c, order: "open" }, opts(ord("x", "Isopods")));
    check(!r.ok && r.error === "An Online Order Needs A Bin And The Isopods Category", `isoLog open order in ${c} refused: ${r.ok ? "ok" : r.error}`);
  }
  const o = L.isoLog(bin, { species: "Dairy Cow", event: "Bought", quantity: "10", price: "30", what: "Starter Culture", cat: "isopods", order: "open" }, opts(ord("x", "Isopods")));
  check(o.ok && o.entry.order === "open" && String(o.next.count) === "40", `an Isopods order is taken and waits: ${o.ok ? o.next.count : o.error}`);
  done("test3506");
})();
