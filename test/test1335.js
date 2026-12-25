// test1335: Corkbark's photo timeline, follow-ups. (1) The start-up tidy (db.tidyPhotos, run by rapp.js after the photos
// load) removes photo files no timeline lists (a delete whose Undo never ran out because the app was closed, a cut-short
// timeline) and keeps everything else: listed photos, an older photo-<id>.txt not yet read into a timeline, files of an
// animal whose index can't be read, other files; a backend that can't list does nothing. (2) An animal's age on its
// photos comes from its Hatched date when set ("Age 2 Yr 1 Mo"), else from Acquired ("Owned …").
const assert = require("assert");
const fs = require("fs"), path = require("path");
const S = require("../apps/reptile/www/rstore.js");
const PT = S.PT;
const mem = () => { const m = new Map(); return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const IMG = (c) => `data:image/jpeg;base64,${c}AAAA`;
const animal = (id, acquired) => ({ uid: "u-" + id, summary: id, status: "needs_action", description: JSON.stringify({ id, acquired }) });
const at = (s) => new Date(s).getTime();
const files = (ls) => [...ls.m.keys()].map((k) => k.replace(/^reptileroom\/(photos\/)?/, "")).filter((k) => /^photo/.test(k)).sort();

(async () => {
  const ls = mem();
  ls.setItem("reptileroom/animals.json", JSON.stringify([animal("noodle", "2025-09-01"), animal("pip", ""), animal("old-one", "")]));
  ls.setItem("reptileroom/photo-noodle.txt", IMG("OLD"));
  ls.setItem("reptileroom/photo-old-one.txt", IMG("UNREAD")); // a photo from before the timeline, not read yet
  const db = await S.open(S.localBackend(ls));
  let t = at("2026-12-01T10:00:00"); db.clock = () => (t += 1000);
  await db.photoList("noodle"); // (migrates: the old file is entry one)
  const a1 = (await db.addPhoto("noodle", IMG("A"), at("2026-03-01T10:00:00"))).at;
  const a2 = (await db.addPhoto("noodle", IMG("B"), at("2026-06-01T10:00:00"))).at;
  await db.addPhoto("pip", IMG("P"), at("2026-05-01T10:00:00"));
  // a delete whose Undo window the app never finished: out of the index, file left behind
  await db.removePhoto("noodle", a1);
  // a stray file of a photo no index ever listed, and one for an animal with no index at all
  ls.setItem(`reptileroom/photo-noodle.${at("2026-01-01")}.txt`, IMG("STRAY"));
  ls.setItem(`reptileroom/photo-ghost.${at("2026-01-01")}.txt`, IMG("GHOST"));
  // an animal whose index is damaged: nothing of it is touched
  ls.setItem("reptileroom/photos-broken.json", "{not json");
  ls.setItem(`reptileroom/photo-broken.${at("2026-01-02")}.txt`, IMG("BROKEN"));
  ls.setItem("reptileroom/photographs-notes.txt", "not a photo file");
  const before = files(ls);
  assert.ok(before.includes(`photo-noodle.${a1}.txt`), "the deleted photo's file is still there");
  const gone = await db.tidyPhotos();
  const after = files(ls);
  assert.strictEqual(gone, 3, `three orphans removed (${before.filter((x) => !after.includes(x)).join(", ")})`);
  assert.ok(!after.includes(`photo-noodle.${a1}.txt`), "the deleted photo's file went");
  assert.ok(!after.includes(`photo-noodle.${at("2026-01-01")}.txt`) && !after.includes(`photo-ghost.${at("2026-01-01")}.txt`), "stray files went");
  assert.ok(after.includes(`photo-noodle.${a2}.txt`) && after.includes("photo-noodle.txt"), "listed photos stay (the migrated old one too)");
  assert.ok(after.includes("photo-old-one.txt"), "an old single photo not yet in a timeline stays");
  assert.ok(after.includes(`photo-broken.${at("2026-01-02")}.txt`), "a damaged index: its files stay");
  assert.ok(ls.getItem("reptileroom/photographs-notes.txt"), "other files stay");
  assert.strictEqual((await db.photoList("noodle")).length, 2, "the timeline is whole");
  assert.strictEqual(await db.photoData("noodle", a2), IMG("B"));
  assert.strictEqual(await db.photo("old-one"), IMG("UNREAD"), "the unread old photo still shows");
  assert.strictEqual(await db.tidyPhotos(), 0, "a second tidy finds nothing");
  // every photo deleted, the old single one too: the index stays as [] so the old file counts as deleted
  for (const e of await db.photoList("noodle")) await db.removePhoto("noodle", e.at);
  assert.deepStrictEqual(await db.photoList("noodle"), []);
  assert.strictEqual(await db.tidyPhotos(), 2, "both left-behind files go");
  assert.strictEqual(await db.photo("noodle"), "", "and the deleted old photo never comes back");
  // a backend that can't list files: nothing happens
  const nolist = { ...S.localBackend(mem()) }; delete nolist.list;
  const db2 = await S.open(nolist);
  assert.strictEqual(await db2.tidyPhotos(), 0);
  // the app runs it at start-up, after the photos load
  assert.ok(/db\.tidyPhotos\(\)\.catch\(/.test(fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rapp.js"), "utf8")), "rapp.js tidies at start");
  console.log("test1335 part 1 ok (tidy)");

  // ---- ages: Hatched first, else Owned ----
  const ph = at("2026-12-24T12:00:00");
  assert.strictEqual(PT.animalAge({ hatched: "2024-11-10", acquired: "2025-02-01" }, ph), "Age 2 Yr 1 Mo");
  assert.strictEqual(PT.animalAge({ hatched: "2026-07-01" }, ph), "Age 5 Months");
  assert.strictEqual(PT.animalAge({ hatched: "2026-12-24" }, ph), "Hatch Day");
  assert.strictEqual(PT.animalAge({ hatched: "2027-01-05", acquired: "2026-01-01" }, ph), "", "a photo from before it hatched: no age");
  assert.strictEqual(PT.animalAge({ acquired: "2025-09-24" }, ph), "Owned 1 Yr 3 Mo", "no Hatched: how long it's been home");
  assert.strictEqual(PT.animalAge({ hatched: "", acquired: "" }, ph), "");
  assert.strictEqual(PT.animalAge({ hatched: "soon", acquired: "2025-09-24" }, ph), "Owned 1 Yr 3 Mo", "a bad Hatched value is ignored");
  const app = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rapp.js"), "utf8");
  assert.ok(!/PT\.ageText\(a\.acquired/.test(app) && (app.match(/PT\.animalAge\(a, e\.at\)/g) || []).length >= 4, "the timeline, viewer, Before & After and share image all use it");
  console.log("test1335 ok");
})().catch((e) => { console.error(e); process.exit(1); });
