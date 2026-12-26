// D6 Leaflitter: a backdated Count Update logged by the script (as Home Assistant's script.isopod_log / Assist would,
// with no card around to recount), then a backdated Split in the app. What do the counts say, against the log's order?
//   REPO=<checkout> node d6-script-backdate.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t, card = t.card;
  await seed(t, [["isopod_add", { species: "Dairy Cow", count: "100" }, "2026-12-01"]]);
  const C = (n) => (t.bins().find((x) => x.name === n) || { d: {} }).d.count;
  const B = (n) => card._model().bins.find((b) => b.summary === n);
  const logOf = (n) => t.lists().log.map((x) => P(x.description)).filter((d) => d.species === n).sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0)).map((d) => `${d.date} ${d.event} ${d.qty || ""}`).join(" | ");
  await card._split(B("Dairy Cow"), "10", "\u0001new", "Dairy Cow #2", "", "2026-12-24"); await tick(150);
  console.log(`1. app split 10 today: ${C("Dairy Cow")} / ${C("Dairy Cow #2")} (expect 90 / 10)`);
  const r = await w.IsoScripts.runScript(w.IsoApp.store, "isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "120", date: "2026-12-20" });
  w.IsoApp.local.notify(); await tick(100);
  console.log(`2. script Count Update 120 dated Dec 20 (${r.ok}): bin says ${C("Dairy Cow")}; by the log's order it is 120 then -10 = 110`);
  await card._split(B("Dairy Cow"), "20", "Dairy Cow #2", "", "", "2026-12-15"); await tick(200);
  console.log(`3. app split 20 dated Dec 15: ${C("Dairy Cow")} / ${C("Dairy Cow #2")} (by the log: 100-20=80 -> count 120 -> -10 = 110 / 30) · toast '${t.toast()}'`);
  console.log("   log:", logOf("Dairy Cow"));
  console.log("   countBase:", JSON.stringify(P(t.lists().tanks.find((x) => x.summary === "Dairy Cow").description).countBase));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
