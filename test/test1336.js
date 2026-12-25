// test1336: Corkbark's photo timeline in the store (apps/reptile/www/rstore.js): an animal's one photo from before the
// timeline becomes its first entry and stays the cover (dated by the file, else the acquired date); Add keeps the old
// photos and the newest becomes the cover; newest first; Set As Cover; captions trimmed to 140; Delete keeps the file
// until Undo has run out (purgePhoto never removes one that's back); and the pure parts: dates, age and apart text.
const assert = require("assert");
const S = require("../apps/reptile/www/rstore.js");
const PT = S.PT;
const mem = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const IMG = (c) => `data:image/jpeg;base64,${c}AAAA`;
const animal = (id, acquired) => ({ uid: "u-" + id, summary: id, status: "needs_action", description: JSON.stringify({ id, acquired }) });
const at = (s) => new Date(s).getTime();
(async () => {
  // ---- migration: the old photo-<id>.txt is entry one, the cover, never moved or lost ----
  const ls = mem();
  ls.setItem("reptileroom/animals.json", JSON.stringify([animal("noodle", "2025-09-01"), animal("pip", "")]));
  ls.setItem("reptileroom/photo-noodle.txt", IMG("OLD"));
  ls.setItem("reptileroom/photo-pip.txt", IMG("PIP"));
  let db = await S.open(S.localBackend(ls));
  db.clock = () => at("2026-12-24T15:00:00");
  assert.strictEqual(await db.photo("noodle"), IMG("OLD"), "db.photo still gives the old photo");
  let l = await db.photoList("noodle");
  assert.strictEqual(l.length, 1); assert.ok(l[0].cover && l[0].legacy);
  assert.strictEqual(PT.dateText(l[0].at), "Sep 1, 2025", "dated by the acquired date (no file time here)");
  assert.strictEqual(PT.dateText((await db.photoList("pip"))[0].at), "Dec 24, 2026", "no acquired date: now");
  assert.ok(ls.getItem("reptileroom/photo-noodle.txt") === IMG("OLD"), "the old file is still there");
  assert.deepStrictEqual(await db.photoList("nobody"), [], "no photo: an empty timeline");
  assert.strictEqual(await db.photo("nobody"), "");
  // a backend that knows the file's time dates it by that
  const ls2 = mem(); ls2.setItem("reptileroom/photo-x.txt", IMG("X"));
  const be2 = { ...S.localBackend(ls2), stat: async (n) => (n === "photo-x.txt" ? at("2026-02-03T10:00:00") : null) };
  const db2 = await S.open(be2);
  assert.strictEqual(PT.dateText((await db2.photoList("x"))[0].at), "Feb 3, 2026", "dated by the file's time");

  // ---- add: kept, newest is the cover, newest first ----
  const e1 = await db.addPhoto("noodle", IMG("B"), at("2026-03-04T09:00:00"));
  const e2 = await db.addPhoto("noodle", IMG("C"), at("2026-11-20T09:00:00"), "  First   time on the branch  ");
  l = await db.photoList("noodle");
  assert.deepStrictEqual(l.map((e) => PT.dateText(e.at)), ["Nov 20, 2026", "Mar 4, 2026", "Sep 1, 2025"], "newest first");
  assert.deepStrictEqual(l.map((e) => e.cover), [true, false, false], "the newest is the cover");
  assert.strictEqual(await db.photo("noodle"), IMG("C"));
  assert.strictEqual(await db.photoData("noodle", l[2].at), IMG("OLD"), "the old one is kept");
  assert.strictEqual(l[0].cap, "First time on the branch", "caption trimmed");
  assert.ok(ls.getItem(`reptileroom/photos/photo-noodle.${e1.at}.txt`) === IMG("B"), "each photo its own file");
  const same = await db.addPhoto("noodle", IMG("D"), e2.at);
  assert.notStrictEqual(same.at, e2.at, "two photos never share a time");
  await assert.rejects(db.addPhoto("noodle", "javascript:alert(1)"), "only image data");
  await assert.rejects(db.addPhoto("../x", IMG("E")), "only good ids");

  // ---- set cover (and Undo with the index from before) ----
  const before = await db.setCover("noodle", e1.at);
  assert.strictEqual(await db.photo("noodle"), IMG("B"), "Set As Cover");
  assert.strictEqual((await db.photoList("noodle")).filter((e) => e.cover).length, 1, "one cover");
  assert.strictEqual(await db.setCover("noodle", 12345), null, "a photo that isn't there: nothing changes");
  await db.photoUndo("noodle", before);
  assert.strictEqual(await db.photo("noodle"), IMG("D"), "Undo puts the cover back");

  // ---- caption: trimmed to 140, any text kept as text ----
  await db.setCaption("noodle", e1.at, "<b>" + "x".repeat(300));
  const c1 = (await db.photoList("noodle")).find((e) => e.at === e1.at).cap;
  assert.strictEqual(c1.length, 140); assert.ok(c1.startsWith("<b>"));
  await db.setCaption("noodle", e1.at, 42); assert.strictEqual((await db.photoList("noodle")).find((e) => e.at === e1.at).cap, "", "not a string: no caption");

  // ---- delete + undo: the file stays until purge, and purge never removes one that's back ----
  const cov = (await db.photoList("noodle"))[0];
  const b4 = await db.removePhoto("noodle", cov.at);
  l = await db.photoList("noodle");
  assert.strictEqual(l.length, 3); assert.ok(!l.some((e) => e.at === cov.at));
  assert.strictEqual(l.filter((e) => e.cover).length, 1, "the cover went: the newest left is the cover");
  assert.strictEqual(await db.photo("noodle"), IMG("C"));
  assert.ok(ls.getItem(`reptileroom/photos/photo-noodle.${cov.at}.txt`), "file kept while Undo is offered");
  await db.photoUndo("noodle", b4);
  assert.strictEqual((await db.photoList("noodle")).length, 4, "Undo: back");
  assert.strictEqual(await db.purgePhoto("noodle", cov.at), false, "purge leaves a photo that's back");
  assert.ok(ls.getItem(`reptileroom/photos/photo-noodle.${cov.at}.txt`));
  await db.removePhoto("noodle", cov.at);
  assert.strictEqual(await db.purgePhoto("noodle", cov.at), true);
  assert.strictEqual(ls.getItem(`reptileroom/photos/photo-noodle.${cov.at}.txt`), null, "and removes the file once Undo has run out");
  // deleting the legacy photo: its old file is the one that goes
  const leg = (await db.photoList("noodle")).find((e) => e.legacy);
  await db.removePhoto("noodle", leg.at); await db.purgePhoto("noodle", leg.at, true);
  assert.strictEqual(ls.getItem("reptileroom/photo-noodle.txt"), null);
  assert.strictEqual((await db.photoList("noodle")).length, 2);

  // ---- setPhoto (older backups, a new animal): just this one / none ----
  await db.setPhoto("pip", IMG("P2"));
  l = await db.photoList("pip"); assert.strictEqual(l.length, 1); assert.strictEqual(await db.photo("pip"), IMG("P2"));
  assert.strictEqual(ls.getItem("reptileroom/photo-pip.txt"), null, "the replaced old file is gone");
  await db.setPhoto("pip", null);
  assert.deepStrictEqual(await db.photoList("pip"), []); assert.strictEqual(await db.photo("pip"), "");
  assert.ok(![...ls.m.keys()].some((k) => /photo-pip|photos-pip/.test(k)), "no files left for pip");

  // ---- reopen: everything is read back ----
  db = await S.open(S.localBackend(ls));
  assert.strictEqual((await db.photoList("noodle")).length, 2); assert.strictEqual(await db.photo("noodle"), IMG("C"));

  // ---- pure parts ----
  assert.strictEqual(PT.dateText(at("2026-03-04T23:30:00")), "Mar 4, 2026");
  assert.strictEqual(PT.ageText("2025-09-01", at("2026-12-01T12:00:00")), "Owned 1 Yr 3 Mo");
  assert.strictEqual(PT.ageText("2025-09-01", at("2026-09-02T12:00:00")), "Owned 1 Yr");
  assert.strictEqual(PT.ageText("2026-01-10", at("2026-04-09T12:00:00")), "Owned 2 Months");
  assert.strictEqual(PT.ageText("2026-01-10", at("2026-02-10T12:00:00")), "Owned 1 Month");
  assert.strictEqual(PT.ageText("2026-01-10", at("2026-01-22T12:00:00")), "Owned 12 Days");
  assert.strictEqual(PT.ageText("2026-01-10", at("2026-01-11T12:00:00")), "Owned 1 Day");
  assert.strictEqual(PT.ageText("2026-01-10", at("2026-01-10T20:00:00")), "First Day Home");
  assert.strictEqual(PT.ageText("2026-01-10", at("2025-12-01T12:00:00")), "", "a photo from before it came home: nothing");
  assert.strictEqual(PT.ageText("", at("2026-01-01T12:00:00")), "", "no date: nothing");
  assert.strictEqual(PT.ageText(undefined, at("2026-01-01T12:00:00")), "");
  assert.strictEqual(PT.apartText(at("2026-03-04T09:00:00"), at("2026-03-16T20:00:00")), "12 Days Apart");
  assert.strictEqual(PT.apartText(at("2026-03-04T09:00:00"), at("2026-03-05T08:00:00")), "1 Day Apart");
  assert.strictEqual(PT.apartText(at("2026-03-04T09:00:00"), at("2026-03-04T20:00:00")), "Same Day");
  assert.strictEqual(PT.apartText(at("2026-01-31T09:00:00"), at("2026-03-01T09:00:00")), "1 Month Apart");
  assert.strictEqual(PT.apartText(at("2026-03-04T09:00:00"), at("2026-11-20T09:00:00")), "8 Months Apart");
  assert.strictEqual(PT.apartText(at("2026-11-20T09:00:00"), at("2026-03-04T09:00:00")), "8 Months Apart", "either order");
  assert.strictEqual(PT.apartText(at("2025-01-04T09:00:00"), at("2026-03-10T09:00:00")), "1 Yr 2 Mo Apart");
  assert.strictEqual(PT.apartText(at("2024-03-04T09:00:00"), at("2026-03-04T09:00:00")), "2 Yr Apart");
  assert.deepStrictEqual(PT.order([{ at: 1 }, { at: 3 }, { at: 2 }]).map((e) => e.at), [3, 2, 1]);
  assert.strictEqual(PT.sizeText(23, 4.3e6), "Photos: 23 · About 4.1 MB in backups");
  assert.strictEqual(PT.sizeText(0, 0), "Photos: 0 · About 0.1 MB in backups");
  assert.strictEqual(PT.sizeText(300, 52e6), "Photos: 300 · About 50 MB in backups");
  console.log("test1336 ok");
})().catch((e) => { console.error(e); process.exit(1); });
