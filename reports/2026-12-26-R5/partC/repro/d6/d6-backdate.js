// D6 Leaflitter: a backdated split, through the screens only (Log form, then Edit Entry), around a Count Update.
//   REPO=<checkout> node d6-backdate.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t, card = t.card;
  await seed(t, [["isopod_add", { species: "Dairy Cow", count: "100" }, "2026-12-01"], ["isopod_add", { species: "Dairy Cow #2", count: "10" }, "2026-12-01"]]);
  const C = (n) => (t.bins().find((x) => x.name === n) || { d: {} }).d.count;
  const open = async (n) => { if (t.$("#close")) await t.click("#close"); await t.click(`[data-open="${n}"]`, 100); };
  const logForm = async (bin, ev, set) => { await open(bin); t.type("#ev", ev); await tick(60); for (const [k, v] of Object.entries(set)) { const el = t.$(k); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); await tick(20); } await t.click("#logbtn", 300); return t.toast(); };
  const show = (m) => console.log(`${m}: Dairy Cow ${C("Dairy Cow")} · Dairy Cow #2 ${C("Dairy Cow #2")} · toast '${t.toast()}'`);
  await logForm("Dairy Cow", "Count Update", { "#qty": "120", "#fdate": "2026-12-20" }); show("1. Count Update 120 dated Dec 20 (expect 120 / 10)");
  await logForm("Dairy Cow", "Split", { "#fsplit": "Dairy Cow #2", "#qty": "20", "#fdate": "2026-12-15" }); show("2. Split 20 into #2 dated Dec 15, before the count (expect 120 / 30: the later count already says 120)");
  await logForm("Dairy Cow", "Split", { "#fsplit": "Dairy Cow #2", "#qty": "5" }); show("3. Split 5 today (expect 115 / 35)");
  const sp = t.lists().log.filter((x) => P(x.description).event === "Split" && String(P(x.description).qty) === "20").pop();
  const so = P(sp.description);
  const ce = await card._commitEdit("todo.isopod_log", sp, so, { ...so, date: "2026-12-22", sortKey: Date.parse("2026-12-22T12:00:00") }, sp.summary); await tick(250);
  show(`4. Edit Entry: the 20 split moved to Dec 22, after the count (expect 95 / 35) ${JSON.stringify(ce)}`);
  console.log("Dairy Cow's log:", t.lists().log.map((x) => P(x.description)).filter((d) => d.species === "Dairy Cow").sort((a, b) => (a.sortKey || 0) - (b.sortKey || 0)).map((d) => `${d.date} ${d.event} ${d.qty || ""}`).join(" | "));
  console.log("countBase:", JSON.stringify(P(t.lists().tanks.find((x) => x.summary === "Dairy Cow").description).countBase));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
