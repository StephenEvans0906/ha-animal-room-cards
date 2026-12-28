// R10 part U (3), two readers for one value: a Leaflitter purchase's Category as older data or the HA chat stored it before
// R9 ("isopods", "ISOPODS", " Isopods ", "Isopod"). R9's IsopodLogic.catOf / isoCat read all of them as Isopods (the count,
// the line check, the starter-price rule, the Buyer Book). Does Money's By Category read them the same way?
//   REPO=<main> node leaf-cat-readers.js   (output OUT/out/leaf-cat-readers.txt)
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU"), OUT = path.resolve(__dirname, "..");
const B = require(path.join(__dirname, "iso-kit.js"))(REPO);
const J = JSON.stringify; const out = []; const say = (s) => { out.push(s); console.log(s); };
const bin = { summary: "Dairy Cow", status: "completed", d: { id: "dc", species: "Porcellio laevis 'Dairy Cow'", kind: "isopod", count: 30, added: "2026-12-01", last_care: "2026-12-22" } };
const buys = [["isopods", 10], ["ISOPODS", 12], [" Isopods ", 14], ["Isopod", 16], ["Isopods", 20], ["supplies", 5], ["Supplies", 6]];
(async () => {
  const log = buys.map(([cat, price], i) => ({ uid: "l" + i, summary: `Dec ${10 + i} · Dairy Cow · Bought`, status: "needs_action", description: J({ type: "event", event: "Bought", species: "Dairy Cow", what: "Dairy Cow", cat, price, quantity: 2, date: `2026-12-${10 + i}` }) }));
  const files = { "fishroom/tanks.json": J([{ uid: "b0", summary: bin.summary, status: bin.status, description: J(bin.d) }]), "fishroom/log.json": J(log), "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
  const a = await B.boot({ files, freeColonies: 99 }); const w = a.w, card = w.document.querySelector("isopod-room-card");
  await new Promise((r) => setTimeout(r, 200));
  const L = w.IsopodLogic, MONEY = w.ARC.MONEY, m = card._model().money;
  say(`# Leaflitter: a purchase's Category as stored before R9; ${REPO}`);
  for (const [c] of buys) say(`  stored ${J(c)}: IsopodLogic.catOf → ${J(L.catOf(c, "Bought"))}, isoCat → ${L.isoCat(c)}`);
  const per = MONEY.preset("all", w.ARC.todayStr());
  const rows = MONEY.breakdown(m.sales, m.spends, per, "cat").map((r) => `${r.name} (key ${J(r.key)}): $${r.spent} in ${r.nOut}`);
  say(`  Money → By Category rows: ${J(rows)}`);
  say(`  ${rows.length === 2 ? "SAME" : "DIFF"}: the five Isopods spellings ${rows.length === 2 ? "are one row" : "are split over several Category rows"} (isoCat reads them as one)`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "leaf-cat-readers.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
