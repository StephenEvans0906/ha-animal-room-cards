// Old values read as what they plainly say (D9 finding 12; Stephen, 26 Dec 2026: nothing an older version or the Home
// Assistant chat typed is thrown away). Log dates "12/19/2026" and "2026-12-5" count as that day (the water change
// counts, the tank isn't shown 42 days late); pct "30%", price "$12" (in Money), test values "78°F", "7.2-7.4" (7.3),
// "<5" (5) and a livestock count "12 adults" (12) read as numbers. Text that can't be read ("lots", "3,5", "0x10",
// "1e3") reads as no value, and the record keeps it exactly as it was.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const mkT = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ name, group: "Fish", livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
const mkL = (uid, d) => ({ uid, summary: "x", status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
(async () => {
  const TANKS = [
    mkT("u-s1", "Old Dates", { id: "s1", wcDays: 7 }),
    mkT("u-wp", "Text Tests", { id: "wp", wcDays: 7, waterParams: [{ k: "temp" }, { k: "ph" }, { k: "no3" }] }),
    mkT("u-lv", "Old Rows", { id: "lv", wcDays: 7, livestock: [{ name: "Nerites", count: "12 adults" }, { name: "Otos", count: "lots" }, { name: "Cherry Shrimp", count: "12" }] }),
  ];
  const LOGS = [
    mkL("l1", { id: "l1", tankId: "s1", type: "wc", date: "12/19/2026", pct: "30%" }),
    mkL("l2", { id: "l2", tankId: "s1", type: "wc", date: "2026-12-5", pct: "25" }),
    mkL("l3", { id: "l3", tankId: "wp", type: "test", date: "2026-12-19", sortKey: 2, p_temp: "78°F", p_ph: "7.2-7.4", p_no3: "<5" }),
    mkL("l4", { id: "l4", tankId: "lv", type: "sale", what: "Cherry Shrimp", date: "2026-12-12", count: "2", price: "$12", cat: "Shrimp" }),
    mkL("l5", { id: "l5", tankId: "lv", type: "wc", date: "Dec 18, 2026", pct: "3,5" }),
    mkL("l6", { id: "l6", tankId: "lv", type: "test", date: "2026-12-18T10:00:00", p_ph: "0x10", p_no3: "1e3" }),
  ];
  const h = await boot({ files: { "fishroom/tanks.json": J(TANKS), "fishroom/log.json": J(LOGS) } });
  const { card } = h;
  const m = card()._model();
  const L = (id) => m.logs.find((l) => l._d.id === id)._d;
  assert.strictEqual(L("l1").date, "2026-12-19", "12/19/2026");
  assert.strictEqual(L("l1").pct, 30, "30%");
  assert.strictEqual(L("l2").date, "2026-12-05", "2026-12-5");
  assert.strictEqual(L("l3").p_temp, 78, "78°F");
  assert.strictEqual(L("l3").p_ph, 7.3, "7.2-7.4 reads as the middle");
  assert.strictEqual(L("l3").p_no3, 5, "<5");
  assert.strictEqual(L("l4").price, 12, "$12");
  assert.strictEqual(L("l5").date, "2026-12-18", "Dec 18, 2026");
  assert.ok(!("pct" in L("l5")), "3,5 is never read as 35 or 3.5");
  assert.strictEqual(L("l6").date, "2026-12-18", "a date with a time");
  assert.ok(!("p_ph" in L("l6")) && !("p_no3" in L("l6")), "hex and exponents are not numbers");
  const t = (id) => m.tanks.find((x) => x.id === id);
  // the water change of 12/19 counts: the tank isn't shown as never changed
  assert.strictEqual(t("s1").lastWc._d.date, "2026-12-19");
  assert.strictEqual(t("s1").nextWc, "2026-12-26", "due a week after 12/19");
  assert.strictEqual(t("s1").statusText, "Water Change In 6d");
  const ls = (n) => t("lv").livestock.find((x) => x.name === n);
  assert.strictEqual(ls("Nerites").count, 12, "12 adults");
  assert.strictEqual(ls("Otos").count, null, "lots: no number");
  assert.strictEqual(ls("Cherry Shrimp").count, 12);
  // Money has the $12 sale
  const mcsv = card()._exportData("money", "2026").text;
  assert.ok(/12(\.00)?\b/.test(mcsv.split("\n").find((x) => /Cherry Shrimp/.test(x)) || ""), mcsv);
  // the log CSV has the dates
  const csv = card()._exportData("log").text;
  assert.ok(/2026-12-19/.test(csv) && /2026-12-05/.test(csv), csv.slice(0, 400));
  // nothing was written back: the records keep what they had
  const raw = (id) => h.recs("log").find((x) => x.d.id === id).d;
  assert.strictEqual(raw("l1").date, "12/19/2026");
  assert.strictEqual(raw("l1").pct, "30%");
  assert.strictEqual(raw("l5").pct, "3,5");
  assert.strictEqual(h.recs("tanks").find((x) => x.d.id === "lv").d.livestock[0].count, "12 adults");
  // the readers themselves
  const { oldNum, oldDate } = h.w.ARC;
  const N = { "30%": 30, "$12": 12, "78°F": 78, "12 adults": 12, "~20": 20, "<5": 5, "7.2-7.4": 7.3, "1,250.50": 1250.5, "1,250": 1250, "75g": 75, "12": 12, " 3.5 ": 3.5, "3,5": null, "1,5": null, "0x10": null, "1e3": null, "12/26": null, abc: null, "": null, lots: null, "½": null };
  for (const [k, v] of Object.entries(N)) assert.strictEqual(oldNum(k), v, `oldNum(${J(k)})`);
  assert.strictEqual(oldNum("25 C", "temp"), 77, "°C made °F");
  assert.strictEqual(oldNum(7), 7); assert.strictEqual(oldNum(null), null); assert.strictEqual(oldNum({}), null);
  const D = { "2026-12-05": "2026-12-05", "2026-12-5": "2026-12-05", "2026/12/05": "2026-12-05", "12/19/2026": "2026-12-19", "12/19/26": "2026-12-19", "Dec 18, 2026": "2026-12-18", "18 December 2026": "2026-12-18", "2026-02-30": "", "13/01/2026": "", abc: "", "": "" };
  for (const [k, v] of Object.entries(D)) assert.strictEqual(oldDate(k), v, `oldDate(${J(k)})`);
  console.log("test3170 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
