// R7 finding 6 (Leaflitter): a schedule saved as text is read as Siphon and Corkbark read it: "2 weeks" 14, "3 weeks" 21,
// "weekly" 7, "biweekly" 14, "monthly" 30, "6 months" 180, "quarterly" 90, "every other day" 2, "daily" 1; "every 10 days",
// "10 days", "3d" as before; "1,5", "lots", "10-14" are no schedule (the default applies). The card's Today (dueSchedule),
// the popup and the Pet Sitter Sheet all use it (a Top-Up of "2 weeks" is a Top-Up schedule). From Duet's leaf-everytext.js.
const { app, tick, check, done, filesOf } = require("./d9leaf.js");
const LISTS = { tanks: [
  { summary: "Spring", status: "completed", d: { id: "sp", kind: "springtail", count: 100, added: "2026-12-01", topup: "2026-12-01", every: { topup: "2 weeks" } } },
  { summary: "Texty", status: "completed", d: { id: "tx", count: 30, added: "2026-12-01", last_care: "2026-12-22", protein: "2026-12-01", calcium: "2026-12-20", every: { mist: "every other day", protein: "3 weeks", calcium: "weekly" } } },
] };
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const W = a.w, L = W.IsopodLogic;
  const ev = (v) => L.everyOf({ every: { protein: v } }, "protein");
  for (const [v, n] of [["2 weeks", 14], ["3 weeks", 21], ["weekly", 7], ["Weekly", 7], ["biweekly", 14], ["monthly", 30], ["6 months", 180], ["quarterly", 90], ["every other day", 2], ["daily", 1], ["every 10 days", 10], ["10 days", 10], ["3d", 3], ["14", 14], [21, 21]]) check(ev(v) === n, `"${v}" reads as ${n}: ${ev(v)}`);
  for (const v of ["1,5", "lots", "10-14", "", "abc"]) check(ev(v) === null, `"${v}" is no schedule: ${ev(v)}`);
  check(L.schedEvery({ every: { topup: "2 weeks" } }, "topup") === 14 && L.schedEvery({ every: { protein: "lots" } }, "protein") === 14, "schedEvery: the bin's text, else the default");
  await tick(200);
  const card = a.card, sched = card.dueSchedule(30);
  const first = (bin, kind) => { for (const d of sched) if (d.items.some((it) => it.bin === bin && it.kind === kind)) return d.date; return "-"; };
  check(first("Spring", "Top-Up") === "2026-12-24", `Top-Up "2 weeks" (Dec 1) is overdue on Today: ${first("Spring", "Top-Up")}`);
  check(first("Texty", "Misting") === "2026-12-24", `mist "every other day" (Dec 22) is due today: ${first("Texty", "Misting")}`);
  check(first("Texty", "Calcium") === "2026-12-27", `calcium "weekly" (Dec 20) is due Dec 27: ${first("Texty", "Calcium")}`);
  check(first("Texty", "Protein") === "2026-12-24", `protein "3 weeks" (Dec 1) is overdue: ${first("Texty", "Protein")}`);
  const b = card._model().bins.find((x) => x.summary === "Texty"), s = W.IsoSitter.sched(b, "protein"), t = W.IsoSitter.sched(card._model().bins.find((x) => x.summary === "Spring"), "topup");
  check(s && s.every === 21 && s.next === "2026-12-22", `the Pet Sitter Sheet: protein every 21 next Dec 22: ${JSON.stringify(s)}`);
  check(t && t.every === 14, `the Pet Sitter Sheet: Top-Up every 14: ${JSON.stringify(t)}`);
  await a.open("Texty");
  const row = a.$$(".modal .kv").find((x) => /Calcium/.test(x.children[0].textContent));
  check(row && /Due In 3d/.test(row.textContent) && /Every 7 Days/.test(row.textContent), `the popup's Calcium row: ${row && row.textContent}`);
  done("test3370");
})().catch((e) => { console.error(e); process.exit(1); });
