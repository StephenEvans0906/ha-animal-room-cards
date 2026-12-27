// R6 findings 15, 17 and 23 (Leaflitter, one reader per value): the Pet Sitter Sheet's days are the card's (schedules
// "every 3 days", "10 days", "14 days"; Added "12/01/2026", "Dec 7"); a temperature target reads one way on the room check,
// the popup's Care Targets, Edit Bin and the Pet Sitter Sheet ("70-80" text, ["", 80], [80, 70], the care card's
// "72-80°F"); a quarantine since "Dec 20" is on everywhere. From Duet's leaf-two-readers.js, r6L-junk.js and r6L-misc.js.
const { app, tick, check, done, filesOf } = require("./r6leaf.js");
const LISTS = { tanks: [
  { summary: "Zebra", status: "completed", d: { id: "zebra", count: 40, added: "2026-11-01", last_care: "2026-12-22", protein: "2026-12-14", every: { mist: "every 3 days", protein: "10 days" } } },
  { summary: "Duck", status: "completed", d: { id: "duck", count: 12, added: "12/01/2026", every: { protein: 10 } } },
  { summary: "Spring", status: "completed", d: { id: "spring", kind: "springtail", count: 100, added: "Dec 7", every: { topup: "14 days" } } },
  { summary: "Tgt Text", d: { id: "t1", added: "2026-12-01", count: 30, tgt: { moist: "Humid", t: "70-80" } } },
  { summary: "Care Only", d: { id: "t2", added: "2026-12-01", count: 30, care: { name: "Porcellio laevis", temperature: "72-80°F is ideal." } } },
  { summary: "Tgt Blank Low", d: { id: "t3", added: "2026-12-01", count: 30, tgt: { t: ["", 80] } } },
  { summary: "Tgt Reversed", d: { id: "t4", added: "2026-12-01", count: 30, tgt: { t: [80, 70] } } },
  { summary: "Q Old", d: { id: "q1", added: "2026-11-01", count: 60, quarantine: { since: "Dec 20", days: "28" } } },
  { summary: "Q Done", d: { id: "q2", added: "2026-11-01", count: 60, quarantine: { since: "11/01/2026", days: 28 } } },
] };
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const W = a.w, card = a.card, today = W.ARC.todayStr();
  await tick(150);
  // ---- the Pet Sitter Sheet's days are the card's ----
  const sched = card.dueSchedule(60), WORD = { mist: "Misting", protein: "Protein", calcium: "Calcium", topup: "Top-Up" };
  const firstDue = (bin, word) => { for (const d of sched) if ((d.items || []).some((it) => it.bin === bin && it.kind === word)) return d.date; return "none"; };
  let diffs = [];
  for (const b of card._model().bins.filter((x) => ["Zebra", "Duck", "Spring"].includes(x.summary))) {
    for (const k of Object.keys(WORD)) {
      const s = W.IsoSitter.sched(b, k), cd = firstDue(b.summary, WORD[k]), sn = s ? (s.next < today ? today : s.next) : "none";
      if (!((cd === "none" && (!s || s.next > W.ARC.addDays(today, 59))) || cd === sn)) diffs.push(`${b.summary} ${k}: card ${cd}, sheet ${sn}`);
    }
  }
  check(!diffs.length, `the Pet Sitter Sheet's days are the card's (${diffs.join("; ") || "all the same"})`);
  const zb = card._model().bins.find((x) => x.summary === "Zebra");
  check(W.IsoSitter.sched(zb, "mist").every === 3 && W.IsoSitter.sched(zb, "protein").every === 10, "\"every 3 days\" and \"10 days\" read as 3 and 10");
  // ---- one temperature reader ----
  const want = { "Tgt Text": [70, 80], "Care Only": [72, 80], "Tgt Blank Low": null, "Tgt Reversed": null };
  for (const [name, r] of Object.entries(want)) {
    const b = card._model().bins.find((x) => x.summary === name);
    const room = W.IsoRoom.range(b), sit = (await W.IsoSitter.item(b, { photo: false })).temp || null;
    await a.open(name);
    const row = a.$$(".kv").find((x) => /^Care Targets/.test(x.textContent)), ct = row ? row.textContent.replace(/^Care Targets/, "") : null;
    const txt = r ? `${r[0]}–${r[1]}°F` : null;
    check(JSON.stringify(room) === JSON.stringify(r) && JSON.stringify(sit) === JSON.stringify(r) && (r ? ct && ct.includes(txt) : !ct || !/°F/.test(ct)), `${name}: room ${JSON.stringify(room)} · sheet ${JSON.stringify(sit)} · popup ${JSON.stringify(ct)}`);
  }
  // ---- one quarantine reader ----
  const qb = card._model().bins.find((x) => x.summary === "Q Old"), q = card._quarantine(qb);
  check(q && q.since === "2026-12-20" && q.days === 28 && q.end === "2027-01-17", `"Dec 20" is a quarantine since Dec 20: ${JSON.stringify(q)}`);
  const it = await W.IsoSitter.item(qb, { photo: false });
  check(it.donts.some((x) => /In Quarantine/.test(x)), "the Pet Sitter Sheet says it's in quarantine");
  check(W.ARC.ISOSELL.lines(card, card._model()).find((x) => x.line === "Q Old").quarantine === true, "the Available List treats it as in quarantine");
  await a.open("Q Old");
  check(/Quarantine: Day 5 Of 28/.test(a.$(".modal").textContent), "the popup shows the course");
  await a.click("#editbtn", 120);
  check(a.doc("ed_q").checked, "Edit Bin's In Quarantine is ticked");
  const done1 = card.dueSchedule(3)[0].items.filter((x) => x.kind === "Quarantine Done").map((x) => x.bin);
  check(done1.includes("Q Done") && !done1.includes("Q Old"), `a quarantine since "11/01/2026" reaches Quarantine Done: ${JSON.stringify(done1)}`);
  done("test3314");
})().catch((e) => { console.error(e); process.exit(1); });
