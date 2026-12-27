// R9 finding 15 (Leaflitter part L 4): one date reader, careIso, for every real date in the shapes older data, the HA chat or a
// hand edit wrote ("12/19/26", "12-19-2026", "2026.12.19", "2026-12-19T10:00:00", "19 December 2026", "Dec 19th, 2026"),
// used by the popup, Money, the Sales Log and Edit Entry's date box; an impossible one in those shapes is named
// (badDate / badDateSay), and a log date no reader takes is undated and named, never filed by its first letters in Money.
// From r9L-hunt.js 4 and r9L-entry-dates.js.
const { app, tick, check, done } = require("./d9leaf.js");
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
(async () => {
  const a = await app({ freeColonies: 99 });
  const L = a.L;
  const SHAPES = ["12/19/26", "12-19-2026", "2026.12.19", "2026-12-19T10:00:00", "2026-12-19 10:00", "2026-12-19T10:00:00Z", "19 December 2026", "19 Dec, 2026", "Dec 19th, 2026", "December 19 2026", "12/19/2026", "2026/12/19"];
  for (const v of SHAPES) check(L.careIso(v) === "2026-12-19" && !L.badDate(v), `careIso ${JSON.stringify(v)} → ${L.careIso(v)}`);
  for (const v of ["13/45/26", "2026.02.30", "2026-02-30T10:00:00", "30 February 2026", "Feb 30th, 2026", "02-30-2026", "Dec 99"]) check(L.careIso(v) === "" && L.badDate(v), `${JSON.stringify(v)} is named: ${L.badDateSay(v)}`);
  for (const v of ["lots", "Spring 2024", "", "Dec 7"]) check(!L.badDate(v), `${JSON.stringify(v)} isn't a bad date shape`);
  await a.seed({
    tanks: [{ summary: "Shape", d: { id: "b1", added: "2026-12-01", count: 40, last_care: "12/19/26", protein: "19 December 2026" } }],
    log: [
      { summary: "12/19/26 · Shape · Sold 2 · $50", d: { type: "event", id: "s1", date: "12/19/26", species: "Shape", event: "Sold", qty: 2, price: 50, sortKey: Date.UTC(2026, 11, 19, 12) } },
      { summary: "sometime · Shape · Sold 1 · $7", d: { type: "event", id: "s2", date: "sometime", species: "Shape", event: "Sold", qty: 1, price: 7, sortKey: Date.UTC(2026, 11, 18, 12) } },
    ],
  });
  const m = a.card._model();
  const s1 = m.money.sales.find((e) => e.price === 50), s2 = m.money.sales.find((e) => e.price === 7);
  check(s1 && s1.date === "2026-12-19", `Money reads the sale as Dec 19: ${s1 && s1.date}`);
  const p2 = m.parsed.find((p) => p.kind === "event" && p.price === 7);
  check(s2 && s2.date === "" && p2 && p2.date === "" && p2.badDate === "sometime", `a date no reader takes is undated and named: ${p2 && JSON.stringify([s2 && s2.date, p2.date, p2.badDate])}`);
  await a.open("Shape");
  const pop = a.$("#ov") ? a.$("#ov").textContent : "";
  check(/Misted 5d Ago/.test(pop) && /Fed Protein 5d Ago/.test(pop) && !/Never Logged · Every (7|14) Days/.test(pop), `the popup reads both: ${pop.replace(/\s+/g, " ").slice(0, 400)}`);
  // Edit Entry: the date box shows the day; a Note-only save keeps the stored date and rebuilds the line with "Dec 19"
  await a.closeAll(); await a.tab("log");
  const it = a.lists().log.find((y) => P(y).id === "s1");
  await a.click(a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid), 150);
  const box = a.$("#le_date");
  check(box && box.value === "2026-12-19" && box.type === "date", `Edit Entry's date box: ${box && box.type} ${box && box.value}`);
  a.type(a.$("#le_note"), "checked"); await a.click("#lesave", 300); await tick(100);
  const now = a.lists().log.find((y) => P(y).id === "s1");
  check(P(now).date === "12/19/26" && now.summary === "Dec 19 · Shape · Sold 2 · $50 · checked", `the stored date is kept, the line says Dec 19: ${P(now).date} · ${now.summary}`);
  check(a.card._editRead("12-19-2026") === "2026-12-19", "Edit Entry's typed date is read by careIso too");
  done("test3452");
})();
