// Corkbark: deleting an animal's only photo stays deleted after a photo sync (test7200; apps/shared/photosync.js plan /
// run / watchCork / noteGone, apps/reptile/www/rstore.js removePhoto). The cause (Jan 2027, "I've deleted this photo so
// many times"): plan()'s wipe guard read a phone with ZERO photos as a wiped phone and copied the photo back from Home
// Assistant on every sync. Now the phone notes its deletes (photo-sync.json `gone`) and a noted delete is always honoured,
// while a phone that lost every photo with none noted (a real wipe) still gets them copied back.
const assert = require("assert");
const PS = require("../apps/shared/photosync.js");
const S = require("../apps/reptile/www/rstore.js");

const JPG = (n) => `data:image/jpeg;base64,${Buffer.from(`photo-${n}`).toString("base64")}`;
function fakeHA(app, files = {}) {
  const ha = { files: { ...files }, down: true };
  ha.call = async (m) => {
    if (ha.down) { const e = new Error("Failed to connect"); throw e; }
    if (m.type === "media_source/browse_media") {
      if (!Object.keys(ha.files).length) { const e = new Error("Path does not exist."); throw e; }
      return { children: Object.keys(ha.files).map((t) => ({ title: t, can_expand: false })) };
    }
    if (m.type === "media_source/local_source/remove") { const n = m.media_content_id.split("/").pop(); if (!(n in ha.files)) { const e = new Error("Path does not exist"); e.code = "not_found"; throw e; } delete ha.files[n]; return null; }
    throw new Error("Unknown command");
  };
  ha.http = { async upload(a, name, data) { ha.files[name] = data; }, async fetchData(a, name) { return ha.files[name]; } };
  ha.down = false;
  return ha;
}
const memState = () => { let v = null; return { async read() { return v ? JSON.parse(v) : null; }, async write(o) { v = JSON.stringify(o); }, get raw() { return v ? JSON.parse(v) : null; } }; };
const phone = async () => {
  const mem = new Map(), ls = { get length() { return mem.size; }, key: (i) => [...mem.keys()][i] ?? null, getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const db = await S.open(S.localBackend(ls));
  db.lists.animals.push({ uid: "u1", summary: "Noodle", status: "needs_action", description: JSON.stringify({ id: "noodle" }) });
  return db;
};

(async () => {
  // ---------- the cause, in plan(): the phone's only photo deleted ----------
  const h = [{ key: "animal:noodle", at: 100, cover: false, name: "noodle__100.jpg" }], base = { "animal:noodle|100": false };
  let p = PS.plan({ phone: [], ha: h, base });
  assert.strictEqual(p.download.length, 1, "(the old behaviour: no delete noted, so zero photos reads as a wipe and it comes back)");
  assert.strictEqual(p.held.phone, 1);
  p = PS.plan({ phone: [], ha: h, base, gone: { "animal:noodle|100": 5 } });
  assert.deepStrictEqual(p.download, [], "a noted delete is never copied back");
  assert.deepStrictEqual(p.removeHA.map((x) => x.name), ["noodle__100.jpg"], "it goes from Home Assistant");
  assert.strictEqual(p.held.phone, 0, "and isn't counted as a wipe");

  // ---------- end to end: rstore.js, watchCork, the app's delete (removePhoto, then the file once Undo runs out) ----------
  const db = await phone(), st = memState();
  PS.watchCork(db, st); PS.watchCork(db, st); // (once only)
  const ha = fakeHA("corkbark");
  const go = () => PS.run({ app: "corkbark", call: ha.call, http: ha.http, store: PS.corkStore(db, () => ["noodle"]), state: st, haId: "h", prepare: (d) => d });
  const e = await db.addPhoto("noodle", JPG(1), 100);
  let r = await go();
  assert.strictEqual(r.sent, 1); assert.ok(ha.files["noodle__100.jpg"]);
  assert.ok(await db.removePhoto("noodle", e.at), "deleted on the phone");
  await db.purgePhoto("noodle", e.at, false);
  assert.deepStrictEqual(Object.keys(st.raw.gone), ["animal:noodle|100"], "the delete is noted");
  r = await go();
  assert.deepStrictEqual(await db.photoList("noodle"), [], "still deleted after the photo sync");
  assert.deepStrictEqual(Object.keys(ha.files), [], "and gone from Home Assistant");
  assert.strictEqual(r.got, 0); assert.strictEqual(r.removedHA, 1);
  assert.strictEqual(st.raw.gone, undefined, "the note is dropped once Home Assistant has it gone");
  for (let i = 0; i < 3; i++) { r = await go(); assert.deepStrictEqual(await db.photoList("noodle"), [], `sync ${i + 2}: it stays deleted`); }
  assert.strictEqual(PS.summary(r), "", "nothing to say");

  // ---------- a real wipe (nothing noted) is still copied back ----------
  const db2 = await phone(), st2 = memState(), ha2 = fakeHA("corkbark");
  PS.watchCork(db2, st2);
  const go2 = (d) => PS.run({ app: "corkbark", call: ha2.call, http: ha2.http, store: PS.corkStore(d, () => ["noodle"]), state: st2, haId: "h", prepare: (x) => x });
  await db2.addPhoto("noodle", JPG(2), 200); await go2(db2);
  const wiped = await phone(); // (the phone's photo files gone, photo-sync.json kept: a restored phone)
  r = await go2(wiped);
  assert.strictEqual(r.got, 1, "a wiped phone gets its photo back"); assert.strictEqual(r.held.phone, 1);
  assert.strictEqual(await wiped.photoData("noodle", 200), JPG(2));
  assert.ok(ha2.files["noodle__200.jpg"], "nothing deleted in Home Assistant");

  // ---------- Undo: the photo is back on the phone, so nothing goes from Home Assistant ----------
  const db3 = await phone(), st3 = memState(), ha3 = fakeHA("corkbark");
  PS.watchCork(db3, st3);
  const go3 = () => PS.run({ app: "corkbark", call: ha3.call, http: ha3.http, store: PS.corkStore(db3, () => ["noodle"]), state: st3, haId: "h", prepare: (x) => x });
  await db3.addPhoto("noodle", JPG(3), 300); await go3();
  const before = await db3.removePhoto("noodle", 300); await db3.photoUndo("noodle", before);
  r = await go3();
  assert.ok(ha3.files["noodle__300.jpg"] && (await db3.photoList("noodle")).length === 1, "an undone delete deletes nothing");
  assert.strictEqual(st3.raw.gone, undefined, "and its note is dropped");
  console.log("test7200 passed: deleting an animal's only photo stays deleted after a photo sync; a real wipe is still copied back; Undo deletes nothing");
})().catch((e) => { console.error(e); process.exit(1); });
