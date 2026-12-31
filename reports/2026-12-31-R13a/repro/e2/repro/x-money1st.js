// E2, all three apps: Money on the morning of Jan 1 2027 (00:01) with December's money logged and nothing yet in January.
// Prints the month summary each app shows. Run: REPO=<checkout> TZ=<zone> node x-money1st.js
const L = require("./lib.js"), J = JSON.stringify;
L.setTZ(process.env.TZ || "America/Phoenix");
(async () => {
  const s = await L.siphon({ now: "2027-01-01T00:01:00" });
  await L.siphonSeed(s, [["Reef", { group: "Fish", livestock: [] }]]);
  await L.siphonLogs(s, [["Reef", { type: "sale", what: "Frag", price: 40, date: "2026-12-15" }], ["Reef", { type: "expense", what: "Salt", price: 25, date: "2026-12-02" }]]);
  { const t = await s.tab("money"), k = t.indexOf("January$0"); console.log("Siphon:", t.slice(k >= 0 ? k : 0, (k >= 0 ? k : 0) + 110)); }
  const c = await L.corkbark({ now: "2027-01-01T00:01:00" }); await c.addAnimal("Bo", { a_feed: "7" });
  c.R.db.lists.log.push({ uid: "s1", summary: "sale", status: "needs_action", description: J({ id: "s1", type: "sale", what: "Clutch", price: 300, date: "2026-12-20" }) }); await c.R.db.save(); c.R.refresh();
  console.log("Corkbark:", (await c.tab("money")).slice(0, 110));
  const i = await L.leaflitter({ files: { "fishroom/tanks.json": J([{ uid: "u", summary: "Zebra", status: "needs_action", description: J({ id: "b", added: "2026-01-01", count: 20, v: 1 }) }]), "fishroom/log.json": "[]" }, now: "2027-01-01T00:01:00" });
  await i.card._script("isopod_log", { species: "Zebra", event: "Sold", quantity: 5, price: 50, date: "2026-12-20" }); await i.tick(200);
  console.log("Leaflitter:", (await i.tab("money")).slice(0, 110));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
