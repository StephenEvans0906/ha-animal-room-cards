// Corkbark breeding and the owner's Home Assistant dashboard (test1435). The breeding records are ordinary
// todo.reptile_log / todo.reptiles items, so the owner-only sync carries them whole and the dashboard card needs no
// change: the Reptiles card (unchanged) draws an animal with the app's pairings, locks, clutches, candlings, losses,
// hatches and births without an error; its own Edit Entry of a clutch keeps every breeding field; and those lists, read
// back by the app, give the same clutch page with the card's change. (test510 keeps the Fish Room dashboard unchanged.)
const assert = require("assert");
const fs = require("fs"), path = require("path");
const RR = require("./reptile-rig.js");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const CL = "app-1766100000000";
const sk = (d, n) => Date.parse(d + "T12:00:00-07:00") + n;
const e = (n, summary, d) => ({ uid: "l" + n, summary, description: { sortKey: sk(d.date, n), ts: sk(d.date, n), updated: 1, v: 1, source: "app", ...d } });
const seed = {
  "todo.reptiles": [
    { uid: "a1", summary: "Pumpkin", description: { id: "pumpkin", species: "Ball Python", sex: "Female", feedDays: 14, group: "snake" } },
    { uid: "a2", summary: "Rex", description: { id: "rex", species: "Ball Python", sex: "Male", feedDays: 14, group: "snake" } },
    { uid: "a3", summary: "Hatchling #1", description: { id: "hatchling_1", species: "Ball Python", stage: "baby", clutchId: CL, dam: "pumpkin", sire: "rex", hatched: "2026-12-20", acquired: "2026-12-20", hatchNo: 1, feedDays: 7 } },
  ],
  "todo.reptile_log": [
    e(1, "2026-09-01 · Pumpkin · Paired · Rex", { id: "app-1", animalId: "pumpkin", type: "pair", date: "2026-09-01", mateId: "rex", what: "Rex" }),
    e(2, "2026-09-04 · Pumpkin · Lock Observed · Rex", { id: "app-2", animalId: "pumpkin", type: "lock", date: "2026-09-04", mateId: "rex", what: "Rex" }),
    e(3, "2026-10-01 · Pumpkin · Ovulation", { id: "app-3", animalId: "pumpkin", type: "ovul", date: "2026-10-01" }),
    e(4, "2026-10-18 · Pumpkin · Pre-lay Shed", { id: "app-4", animalId: "pumpkin", type: "preshed", date: "2026-10-18" }),
    e(5, "2026-11-01 · Pumpkin · Clutch Laid · 8 · Rex", { id: CL, animalId: "pumpkin", type: "clutch", date: "2026-11-01", count: 8, slugs: 1, mateId: "rex", what: "Rex", incName: "Hova-Bator", incF: 89, incRh: 90, method: "Perlite", expect: "2026-12-28" }),
    e(6, "2026-11-08 · Pumpkin · Candled", { id: "app-6", animalId: "pumpkin", type: "candle", date: "2026-11-08", clutchId: CL, good: 6, slugs: 2 }),
    e(7, "2026-11-15 · Pumpkin · Egg Loss · 1", { id: "app-7", animalId: "pumpkin", type: "eggloss", date: "2026-11-15", clutchId: CL, count: 1 }),
    e(8, "2026-12-20 · Pumpkin · Hatched · 2", { id: "app-8", animalId: "pumpkin", type: "hatch", date: "2026-12-20", clutchId: CL, count: 2 }),
  ],
};
(async () => {
  // ---- the dashboard card draws it
  const h = RR.make(JSON.parse(J(seed))); await h.ready();
  const errs = []; h.w.addEventListener("error", (ev) => errs.push(ev.message));
  const main = h.text();
  assert.ok(/Pumpkin/.test(main) && !/undefined|NaN/.test(main), main.slice(0, 400));
  await h.click("[data-open='a1']");
  const pop = h.modal();
  assert.ok(/Breeding/.test(pop) && /Paired With Rex/.test(pop) && /Clutch: 8 Eggs · Rex/.test(pop), pop);
  assert.ok(!/undefined|NaN|\[object Object\]/.test(pop), pop);
  // its own Edit Entry on the clutch: a note added, every breeding field kept
  const before = JSON.parse(h.data["todo.reptile_log"].find((x) => x.uid === "l5").description);
  const btn = h.q("[data-editlog='l5']");
  if (!btn) { await h.click("#close"); }
  assert.ok(h.q("[data-editlog='l5']"), "the clutch has the card's ✏️");
  await h.click("[data-editlog='l5']");
  h.set("le_note", "Two pipped early"); await h.click("#lesave", 40);
  assert.ok(/^✅ Saved/.test(h.last()), h.last());
  const after = JSON.parse(h.data["todo.reptile_log"].find((x) => x.uid === "l5").description);
  for (const k of ["id", "animalId", "type", "date", "count", "slugs", "mateId", "what", "incName", "incF", "incRh", "method", "expect"]) assert.deepStrictEqual(after[k], before[k], `the card keeps ${k}`);
  assert.strictEqual(after.note, "Two pipped early");
  assert.deepStrictEqual(errs, [], "no page errors");
  // ---- the same lists back in the app (what the sync brings over): the clutch page shows them, with the card's note
  const store = {}; for (const [eid, l] of [["todo.reptiles", "animals"], ["todo.reptile_log", "log"]]) store[`reptileroom/${l}.json`] = J(h.data[eid].map((x) => ({ uid: x.uid, summary: x.summary, status: "needs_action", description: x.description })));
  const T = await boot(store);
  await T.click('[data-act="tab"][data-t="more"]'); await T.click('[data-act="more:breeding"]');
  assert.ok(/Incubating \(1\)/.test(T.$("main").textContent) && /Hatchlings Waiting/.test(T.$("main").textContent), T.$("main").textContent);
  await T.click(T.$$(".trow").find((r) => /🥚 Pumpkin × Rex/.test(r.textContent)).querySelector('[data-act="brclutch"]'));
  const pg = T.$("main").textContent;
  assert.ok(/Hatching Soon: Expected In 4 Days/.test(pg) && /Good6/.test(pg) && /Lost1/.test(pg) && /Hatched2/.test(pg) && /Still Incubating3 Eggs/.test(pg) && /NoteTwo pipped early/.test(pg) && /Hatchling #1/.test(pg) && /1 Hatchling Waiting/.test(pg), pg);
  // ---- the card's code isn't touched by breeding (no app-only words or hooks in it)
  const card = fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8");
  // (a Pre-lay Shed, `preshed`, is read by the card since Duet E17 #1: it pauses feeding there as in Corkbark, test6970)
  assert.ok(!/ReptileBreed|eggloss|brclutch/.test(card), "the dashboard card is unchanged");
  console.log("test1435 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
