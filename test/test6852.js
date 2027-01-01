// test6852 (Duet campaign 4, E11 #2): Corkbark at breeder size. The model keeps each log entry it has read while its
// stored text is the same, adds new entries at the end without sorting the whole log again, and groups the log by animal
// once: every build must still equal a build from scratch (entries added, edited in place, removed, read back as new
// objects by a restore, a second copy of a uid). A tap builds the model once: the widget's next 6 days are only worked out
// when there is a widget to send them to (or W.__widget is read), and then once the taps stop for a moment.
const assert = require("assert");
const path = require("path");
const MP = path.join(__dirname, "../apps/reptile/www/rmodel.js");
const fresh = () => { delete require.cache[require.resolve(MP)]; return require(MP); };
const ser = (m) => JSON.stringify(m, (k, v) => (typeof v === "function" ? "fn" : v));
const { boot } = require("./reptile-app-rig.js");

// ---------- 1. the cached builds equal builds from scratch ----------
{
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const animals = [], log = [], freezer = [{ uid: "f1", summary: "Small Rat", description: JSON.stringify({ id: "rat-s", name: "Small Rat", low: 5 }) }];
  for (let i = 0; i < 20; i++) animals.push({ uid: `a${i}`, summary: `Snake ${i}`, status: "needs_action", description: JSON.stringify({ id: `an${i}`, species: "Ball Python", feedDays: 7 + (i % 5), freezerItem: "rat-s", acquired: "2026-01-01" }) });
  const TYPES = ["feed", "refuse", "shed", "weight", "freezer", "note", "clean"];
  for (let i = 0; i < 700; i++) {
    const day = 1 + Math.floor(rnd() * 360), date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10), type = TYPES[Math.floor(rnd() * TYPES.length)];
    // (sortKeys that tie: the order the log holds them in decides)
    const d = { id: `e${i}`, animalId: `an${Math.floor(rnd() * 20)}`, type, date, sortKey: day * 10 + Math.floor(rnd() * 3), ts: 1000 + (i % 4) };
    if (type === "weight") d.grams = 200 + i; if (type === "freezer") Object.assign(d, { item: "rat-s", kind: rnd() < 0.5 ? "buy" : "pull", qty: 3 });
    log.push({ uid: `l${i}`, summary: `${date} · ${type}`, status: "needs_action", description: JSON.stringify(d) });
  }
  const o = { today: "2026-12-30", settings: {} };
  const M = fresh(), lists = { animals, log: log.slice(), freezer, supplies: [] };
  const same = (what) => { const a = ser(M.build(lists, o)), b = ser(fresh().build(JSON.parse(JSON.stringify(lists)), o)); assert.ok(a === b, `${what}: the build equals one from scratch`); };
  same("first build");
  same("the same lists again");
  assert.strictEqual(ser(M.build(lists, { ...o, today: "2027-01-02" })), ser(fresh().build(JSON.parse(JSON.stringify(lists)), { ...o, today: "2027-01-02" })), "another day from the same lists");
  // added at the end (pushed onto the same array, as db.apply does), tying with entries already there
  const tie = JSON.parse(log[50].description);
  lists.log.push({ uid: "n1", summary: "new", status: "needs_action", description: JSON.stringify({ ...tie, id: "n1", type: "feed" }) });
  lists.log.push({ uid: "n2", summary: "new 2", status: "needs_action", description: JSON.stringify({ ...tie, id: "n2", type: "weight", grams: 999 }) });
  same("two entries added at the end");
  // a second copy of a uid already in the log, added at the end
  lists.log.push({ ...lists.log[3] });
  same("a second copy of a uid");
  // edited in place (db.apply changes the item itself)
  lists.log[10].description = JSON.stringify({ ...JSON.parse(lists.log[10].description), type: "refuse", sortKey: 5 });
  lists.log[11].summary = "renamed";
  same("an entry edited in place");
  // removed
  lists.log.splice(20, 2);
  same("two entries removed");
  // a restore: every item a new object with the same text
  lists.log = JSON.parse(JSON.stringify(lists.log));
  same("the log read back as new objects");
  // a new array with a changed item in the middle and one at the end
  lists.log = lists.log.map((x, i) => (i === 100 ? { ...x, description: JSON.stringify({ ...JSON.parse(x.description), date: "2026-12-29", sortKey: 1e9 }) } : x)).concat([{ uid: "n9", summary: "n9", status: "needs_action", description: JSON.stringify({ id: "n9", animalId: "an1", type: "shed", date: "2026-12-30", sortKey: 3640 }) }]);
  same("a changed item and a new one in a new array");
  // what build hands out can't change what the next build reads
  const m1 = M.build(lists, o); m1.logs.length = 0; m1.animals[0].logs.length = 0;
  same("after a reader emptied the arrays it was given");
}

// ---------- 2. one model build per tap; the widget rows when asked for ----------
(async () => {
  const t = await boot();
  await t.addFeeder("Small Rat", 20);
  await t.addAnimal("Noodle"); await t.addAnimal("Pretzel");
  const M = t.w.ReptileModel, own = M.build; let n = 0;
  M.build = function (...a) { n++; return own.apply(this, a); };
  const page = async (T) => { await T.click('[data-act="tab"][data-t="animals"]'); await T.click(T.$('[data-act="animal"]')); };
  await page(t);
  n = 0;
  const fed = t.$('[data-act="quickfeed"]'); assert.ok(fed, "a Fed button on the animal's page");
  await t.click(fed); await t.sleep(80);
  assert.ok(/Fed/.test(t.toast()), `the tap is saved (${t.toast()})`);
  assert.ok(n <= 1, `one model build for the tap, not 7 (${n})`);
  // the widget rows are still there to read, and are today's and the next 6 days', as before
  const wd = JSON.parse(t.w.__widget);
  assert.ok(wd.header && wd.days && Object.keys(wd.days).length === 7, "W.__widget: today and the next 6 days");
  assert.ok(n === 7, `reading it worked them out (${n} builds)`);
  const again = JSON.parse(t.w.__widget); assert.strictEqual(n, 7, "read again: kept, not built again");
  assert.deepStrictEqual({ ...again, stamp: 0 }, { ...wd, stamp: 0 }, "the same rows");
  // the next tap works them out again only when asked
  n = 0; await page(t); n = 0; const fed2 = t.$('[data-act="quickfeed"]'); if (fed2) { await t.click(fed2); await t.sleep(80); assert.ok(n <= 1, `the next tap: one build (${n})`); }
  const wd2 = JSON.parse(t.w.__widget); assert.ok(wd2.days && Object.keys(wd2.days).length === 7, "and the widget rows follow it");
  t.w.close();

  // with the widget plugin (Android / iPhone): sent once, after the taps stop
  const sent = [];
  const t2 = await boot({}, Date.parse("2026-12-24T15:00:00"), (w) => { w.Capacitor = Object.assign(w.Capacitor || {}, { Plugins: Object.assign((w.Capacitor && w.Capacitor.Plugins) || {}, { ReptileWidget: { update: async ({ data }) => { sent.push(JSON.parse(data)); return {}; } } }) }); });
  await t2.addFeeder("Small Rat", 20); await t2.addAnimal("Noodle"); await t2.addAnimal("Pretzel");
  await t2.sleep(800); sent.length = 0;
  await page(t2);
  const M2 = t2.w.ReptileModel, own2 = M2.build; let n2 = 0; M2.build = function (...a) { n2++; return own2.apply(this, a); };
  await t2.click(t2.$('[data-act="quickfeed"]')); const nTap = n2;
  assert.ok(nTap <= 1, `with the plugin, the tap itself builds once (${nTap})`);
  assert.strictEqual(sent.length, 0, "the widget isn't sent inside the tap");
  await t2.sleep(900);
  assert.strictEqual(sent.length, 1, `then sent once (${sent.length})`);
  assert.ok(sent[0].days && Object.keys(sent[0].days).length === 7, "with today and the next 6 days");
  t2.w.close();
  console.log("test6852 ok");
})().catch((e) => { console.error(e); process.exit(1); });
