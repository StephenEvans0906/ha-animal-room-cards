// R8 finding 10 (Leaflitter): a stored date written like a date that is no real day ("Dec 99", "Dec 32", "Feb 30", "Jun 31",
// "Dec 0", "2026-02-30", "13/45/2026") is no date in every reader (IsopodLogic.careIso), never "Due In NaNd" or rolled on to
// Mar 2, and the popup says so ("Dec 99 Isn't A Real Date"). From Duet's r8L-hunt.js section 4.
const { app, check, done, P } = require("./r6leaf.js");
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
(async () => {
  const a = await app({ freeColonies: 99 });
  const L = a.w.IsopodLogic;
  for (const v of ["Dec 99", "Dec 32", "Feb 30", "Jun 31", "Dec 0", "2026-02-30", "2026-13-45", "13/45/2026", "2026/02/30"]) check(L.careIso(v) === "" && L.badDate(v), `"${v}" is no date: ${JSON.stringify(L.careIso(v))}`);
  for (const [v, iso] of [["Dec 7", "2026-12-07"], ["2026-12-07", "2026-12-07"], ["12/20/2026", "2026-12-20"], ["Feb 29, 2028", "2028-02-29"], ["2026-2-3", "2026-02-03"]]) check(L.careIso(v) === iso && !L.badDate(v), `"${v}" reads ${iso}: ${L.careIso(v)}`);
  check(!L.badDate("lots") && !L.badDate("") && !L.badDate(null), "text that isn't written like a date is not a bad date");
  check(L.badDateSay("Dec 99") === "Dec 99 Isn't A Real Date", L.badDateSay("Dec 99"));
  await a.seed({ tanks: [
    { summary: "Odd Dates", status: "completed", d: { id: "o1", added: "2026-12-01", count: 40, last_care: "Dec 99", protein: "Feb 30", calcium: "Jun 31", mancae: "Dec 0" } },
    { summary: "Odd Open", d: { id: "o2", added: "2026-12-01", count: 40, last_care: "2026-02-30" } },
  ], log: [], supplies: [] });
  await a.open("Odd Dates");
  const rows = Object.fromEntries(a.$$(".modal .kv").map((kv) => [txt(kv.children[0]), txt(kv.children[1])]));
  const all = Object.values(rows).join(" | ");
  check(!/NaN|Mar 2|Jul 1/.test(all), `nothing reads NaN or rolls on: ${all.slice(0, 500)}`);
  check(/Dec 99 Isn't A Real Date/.test(rows["Misted + Fed"] || ""), `Misted + Fed names the date: ${rows["Misted + Fed"]}`);
  check(/Feb 30 Isn't A Real Date/.test(rows.Protein || "") && /Due Today|Overdue/.test(rows.Protein || ""), `Protein counts from Added and names the date: ${rows.Protein}`);
  check(/Jun 31 Isn't A Real Date/.test(rows.Calcium || ""), `Calcium: ${rows.Calcium}`);
  check(/Dec 0 Isn't A Real Date/.test(rows["Mancae Seen"] || ""), `Mancae Seen: ${rows["Mancae Seen"]}`);
  await a.open("Odd Open");
  const r2 = a.$$(".modal .kv").map((kv) => txt(kv)).find((t) => /^Misted \+ Fed/.test(t)) || "";
  check(/Due Today/.test(r2) && /2026-02-30 Isn't A Real Date/.test(r2), `an open colony with "2026-02-30" is due today, named: ${r2}`);
  await a.closeAll();
  const plan = a.card.dueSchedule(3).flatMap((d) => d.items.filter((x) => x.bin === "Odd Open").map((x) => `${d.date} ${x.kind}`));
  check(plan.includes("2026-12-24 Misting"), `Today plans its misting today: ${JSON.stringify(plan)}`);
  // isoLog: a new misting moves a bad date on (it is no date, so any real day is later)
  const b = a.lists().tanks.find((x) => x.summary === "Odd Dates");
  const r = L.isoLog({ description: b.description, status: b.status }, { species: "Odd Dates", event: "Misted & Fed" }, { today: "2026-12-24", now: Date.UTC(2026, 11, 24, 17) });
  check(r.ok && r.next.last_care === "2026-12-24", `a misting replaces "Dec 99": ${r.ok ? r.next.last_care : r.error}`);
  check(P(b).last_care === "Dec 99", "the stored value isn't rewritten by reading it");
  done("test3400");
})();
