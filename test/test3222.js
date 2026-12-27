// D9 #26 and #22 (Leaflitter): old counts and dates are read as what they plainly say, and a comma that isn't a thousands
// separator is never read as a bigger number. countParse: "40 adults", "40ish", "20-30 adults", "1 500" are counts (the text
// kept as the note); "1,5" has no number. careIso: "12/20/2026", "2026/12/20", "2026-12-7". Added "Dec 7" / "12/01/2026"
// give a colony age. On the app, such colonies are counted and not shown Due. From Duet's d9L-old.js.
const { app, tick, check, done } = require("./d9leaf.js");
const L = require("../app/www/isopodlogic.js");
const J = JSON.stringify;
for (const [v, n] of [["40", 40], ["1,500", 1500], ["1,250,000", 1250000], ["1 500", 1500], ["40 adults", 40], ["40ish", 40], ["20-30 adults", 25], ["about 40 isopods", 40], ["approx. 40", 40], ["~1.5K", 1500], ["50+", 50], ["0", 0],
  ["1,5", null], ["7,25", null], ["1,2345", null], ["lots", null], ["75g", null], ["12/26", null], ["-5", null], ["0x10", null], ["1e3", null]])
  check(L.countParse(v).n === n, `countParse(${J(v)}) → ${J(L.countParse(v))} (want ${n})`);
check(L.countParse("40 adults").text === "40 adults" && L.countParse("1,500").text === "", "a count's words are kept as its note; a plain number has none");
for (const [v, d] of [["12/20/2026", "2026-12-20"], ["2026/12/20", "2026-12-20"], ["2026-12-7", "2026-12-07"], ["Dec 1, 2026", "2026-12-01"], ["13/40/2026", ""], ["lots", ""]])
  check(L.careIso(v) === d, `careIso(${J(v)}) → ${J(L.careIso(v))} (want ${J(d)})`);
for (const [v, bad] of [["1,5", true], ["12,50", true], ["1,250", false], ["$1,250.50", false], ["1.5", false], ["", false]]) check(L.badComma(v) === bad, `badComma(${J(v)})`);
(async () => {
  const a = await app();
  await a.seed({ tanks: [
    { summary: "Adults", d: { id: "b1", added: "2026-12-01", count: "40 adults", last_care: "12/22/2026", protein: "12/20/2026", calcium: "12/20/2026" } },
    { summary: "Slashy", d: { id: "b2", added: "2026/12/01", count: "1 500", last_care: "2026/12/22", protein: "2026-12-20", calcium: "2026-12-20" } },
    { summary: "First Card", d: { added: "Dec 7", count: "about 40", starterPrice: 25 } },
    { summary: "Comma", d: { id: "b4", added: "2026-12-01", count: "1,5" } },
  ] });
  const m = a.card._model(), b = (n) => m.bins.find((x) => x.summary === n);
  check(a.L.binCount(b("Adults")._d).n === 40 && a.L.binCount(b("Slashy")._d).n === 1500, "old text counts are counted");
  check(a.L.binCount(b("Comma")._d).n == null && b("Comma")._d.count === "1,5", "\"1,5\" is kept as typed and not read as 15");
  await a.tab("colonies");
  const tile = (n) => (a.$$("[data-open]").find((x) => x.dataset.open === n) || {}).textContent.replace(/\s+/g, " ");
  check(!/Not Counted/.test(tile("Adults")) && /40/.test(tile("Adults")), `"40 adults" tile: ${tile("Adults")}`);
  check(!/Overdue|Due/.test(tile("Adults").replace(/Needs Tending/, "")), `a colony tended on 12/22/2026 isn't due: ${tile("Adults")}`);
  check(!/Overdue/.test(tile("Slashy")), `a colony tended on 2026/12/22 isn't overdue: ${tile("Slashy")}`);
  // Added "Dec 7" (the first card's): Money's starter culture is dated, not "Undated"
  const st = m.money.spends.find((e) => e.starter && e.entity === "First Card");
  check(st && st.date === "2026-12-07", `the first card's "Dec 7" dates its starter culture: ${J(st && st.date)}`);
  done("test3222");
})().catch((e) => { console.error(e); process.exit(1); });
