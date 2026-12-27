// R7 finding 9 (Leaflitter): a colony with no readable Added and a Protein / Calcium never logged has nothing to count a
// schedule from; it is due today everywhere, as Corkbark's "never done, no start": the tile and Tend All (dueOf .due), the
// popup's big line ("Due Today"), Today / reminders / the widget (dueSchedule lists it today, and only today) and the Pet
// Sitter Sheet (next = today). Restore makes this shape when it drops a future Added. From Duet's r7L-duefirst.js and
// leaf-duefirst.js.
const { app, tick, check, done, filesOf } = require("./d9leaf.js");
const LISTS = { tanks: [
  { summary: "No Added", status: "completed", d: { id: "na", count: 30, last_care: "2026-12-22", every: { protein: 14, calcium: 30 } } },
  { summary: "Odd Added", status: "completed", d: { id: "oa", count: 30, added: "last spring", last_care: "2026-12-22" } },
  { summary: "Dated", status: "completed", d: { id: "da", count: 30, added: "2026-12-20", last_care: "2026-12-22" } },
] };
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const W = a.w; await tick(200);
  const card = a.card, today = "2026-12-24", sched = card.dueSchedule(40), now = card._dueNow(card._model().bins);
  const days = (bin, kind) => sched.filter((d) => d.items.some((it) => it.bin === bin && it.kind === kind)).map((d) => d.date);
  for (const bin of ["No Added", "Odd Added"]) for (const [k, kind] of [["protein", "Protein"], ["calcium", "Calcium"]]) {
    check(JSON.stringify(days(bin, kind)) === JSON.stringify([today]), `${bin} ${kind}: listed today only: ${JSON.stringify(days(bin, kind))}`);
    check(now[k].includes(bin), `${bin} ${kind}: Tend All counts it`);
    const s = W.IsoSitter.sched(card._model().bins.find((x) => x.summary === bin), k);
    check(s && s.next === today, `${bin} ${kind}: the Pet Sitter Sheet says today: ${JSON.stringify(s)}`);
  }
  check(JSON.stringify(days("Dated", "Protein")) === JSON.stringify(["2027-01-03"]), `a dated colony still counts from Added: ${JSON.stringify(days("Dated", "Protein"))}`);
  await a.tab("colonies");
  const tile = a.$$("[data-open]").find((x) => x.dataset.open === "No Added");
  check(tile && /Protein Due/.test(tile.textContent) && /Calcium Due/.test(tile.textContent), `the tile: ${tile && tile.textContent.replace(/\s+/g, " ")}`);
  await a.open("No Added");
  for (const w of ["Protein", "Calcium"]) {
    const row = a.$$(".modal .kv").find((x) => x.children[0].textContent.trim() === w), big = row && row.querySelector(".duebig");
    check(big && big.textContent.trim() === "Due Today" && /\bbad\b/.test(big.className) && /Never Logged/.test(row.textContent), `the popup's ${w} row: ${row && row.textContent.replace(/\s+/g, " ")}`);
  }
  // with Maintenance Days on, it is still listed today only (never once a day for every later day)
  W.IsoApp.maintSave({ days: [1, 4], mode: "closest" }); await tick(150);
  const sm = card.dueSchedule(40), dm = sm.filter((d) => d.items.some((it) => it.bin === "No Added" && it.kind === "Protein")).map((d) => d.date);
  check(JSON.stringify(dm) === JSON.stringify([today]), `Maintenance Days on: listed today only: ${JSON.stringify(dm)}`);
  done("test3371");
})().catch((e) => { console.error(e); process.exit(1); });
