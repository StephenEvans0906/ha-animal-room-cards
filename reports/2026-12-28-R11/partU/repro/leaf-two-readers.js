// R6 part U, "two readers for one value", Leaflitter: the same bins (older shapes: schedules typed as "every 3 days" /
// "14 days", Added as "12/01/2026" or the first card's yearless "Dec 7") read by the card's own schedule (dueSchedule ->
// dueOf, what the Colonies tab, Today, reminders and the widget use) and by the Pet Sitter Sheet's copy (IsoSitter.sched,
// apps/isopod/src/isositter.js), plus the Monday reset's own Added reader (isoapp.js isoAdded).
// Run: REPO=<checkout> node leaf-two-readers.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wU");
const B = require(path.join(__dirname, "iso-kit.js"))(REPO);
const J = JSON.stringify;
const logs = [
  // an older Count Update dated as the HA chat / older data wrote it (the card reads "12/20/2026" as Dec 20: careIso)
  { summary: "Dec 1 · Zebra · Added · 40", d: { id: "e1", type: "event", species: "Zebra", event: "Added", qty: "40", date: "2026-11-01", sortKey: Date.parse("2026-11-01T17:00:00Z") } },
  { summary: "Dec 20 · Zebra · Count Update · 80", d: { id: "e2", type: "event", species: "Zebra", event: "Count Update", qty: "80", date: "12/20/2026", sortKey: Date.parse("2026-12-20T17:00:00Z") } },
];
const bins = [
  { summary: "Zebra", status: "completed", d: { id: "zebra", species: "Armadillidium vulgare", kind: "isopod", count: 40, added: "2026-11-01", last_care: "2026-12-22", protein: "2026-12-14", every: { mist: "every 3 days", protein: "10 days" } } },
  { summary: "Duck", status: "completed", d: { id: "duck", species: "Cubaris sp. Rubber Ducky", kind: "isopod", count: 12, added: "12/01/2026", protein: "", calcium: "", every: { protein: 10 } } },
  { summary: "Spring", status: "completed", d: { id: "spring", species: "Springtails", kind: "springtail", count: 100, added: "Dec 7", every: { topup: "14 days" } } },
];
(async () => {
  const files = { "fishroom/tanks.json": J(bins.map((b, i) => ({ uid: "b" + i, summary: b.summary, status: b.status, description: J(b.d) }))), "fishroom/log.json": J(logs.map((x, i) => ({ uid: "e" + i, summary: x.summary, status: "needs_action", description: J(x.d) }))), "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
  const a = await B.boot({ files, freeColonies: 99 });
  const w = a.w, card = w.document.querySelector("isopod-room-card");
  await new Promise((r) => setTimeout(r, 200));
  const sched = card.dueSchedule(60), today = w.ARC.todayStr();
  const firstDue = (bin, word) => { for (const d of sched) if ((d.items || []).some((it) => it.bin === bin && it.kind === word)) return d.date; return "not in 60 days"; };
  const WORD = { mist: "Misting", protein: "Protein", calcium: "Calcium", topup: "Top-Up" };
  console.log(`# Leaflitter: card dueOf vs Pet Sitter Sheet copy, today ${today}, ${REPO}`);
  let diffs = 0;
  for (const b of card._model().bins) {
    for (const k of Object.keys(WORD)) {
      const s = w.IsoSitter.sched(b, k);
      const sitter = s ? `every ${s.every}, next ${s.next}` : "none";
      const cd = firstDue(b.summary, WORD[k]);
      const sitterNext = s ? (s.next < today ? today : s.next) : "none";
      const same = (cd === "not in 60 days" && (!s || s.next > w.ARC.addDays(today, 59))) || cd === sitterNext;
      if (!same) diffs++;
      console.log(`${same ? "SAME" : "DIFF"} ${b.summary} ${k}: card first due ${cd} | sitter ${sitter}`);
    }
  }
  // the Monday reset (isoapp.js weeklyReset): a checked-off bin with no misting date, added before this week's Monday, is unchecked
  const n = await w.IsoApp.weeklyReset();
  console.log(`Monday reset unchecked ${n} bin(s); bins now: ${J(a.A ? [] : w.IsoApp.store.lists.tanks.map((t) => `${t.summary}:${t.status}`))}`);
  console.log(`(Duck was added "12/01/2026" and Spring "Dec 7": the card reads both as added before this week; the reset reads neither)`);
  // Colony Size chart (isocharts.js series: raw entries, ISO dates only) vs the card's own log model (careIso)
  const zb = card._model().bins.find((b) => b.summary === "Zebra");
  const sr = w.ARC.ISOCHARTS ? w.ARC.ISOCHARTS.binSeries(card, zb) : null;
  const parsed = (card._model().parsed || []).filter((e) => e && e.item && /Zebra/.test(e.item.summary)).map((e) => `${e.date}:${(e.item.summary || "").split(" · ").slice(2).join(" ")}`);
  console.log(`Zebra: card's log model dates ${J(parsed)}; Colony Size chart points ${sr ? J(sr.pts) : "(no charts)"} marks ${sr ? J(sr.marks.map((m) => `${m.date}:${m.event}`)) : ""}`);
  if (sr && !sr.marks.some((m) => m.event === "Count Update")) { diffs++; console.log("DIFF Zebra: the card lists the Dec 20 Count Update, the Colony Size chart leaves it out"); }
  console.log(`${diffs} DIFF rows`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
