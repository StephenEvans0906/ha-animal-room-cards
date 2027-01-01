// A photo deleted on the phone reaches Home Assistant soon, so a reinstall can't bring it back (test7202;
// apps/shared/photosync.js watchCork / watchArc onGone). Stephen, Jan 2027: the deleted photo came back "after a
// reinstall": the delete hadn't reached Home Assistant yet (a photo edit started no sync), and a reinstalled phone has
// no photos, so its first sync copies Home Assistant's down. Now a noted delete asks the app for a sync once Undo has run
// out (9 s); after that sync, a reinstall (photo-sync.json restored by Android's cloud backup, or none at all) gets
// nothing back.
const assert = require("assert");
const PS = require("../apps/shared/photosync.js");
const S = require("../apps/reptile/www/rstore.js");

const JPG = (n) => `data:image/jpeg;base64,${Buffer.from(`photo-${n}`).toString("base64")}`;
function fakeHA(files = {}) {
  const ha = { files: { ...files } };
  ha.call = async (m) => {
    if (m.type === "media_source/browse_media") { if (!Object.keys(ha.files).length) throw new Error("Path does not exist."); return { children: Object.keys(ha.files).map((t) => ({ title: t, can_expand: false })) }; }
    if (m.type === "media_source/local_source/remove") { const n = m.media_content_id.split("/").pop(); if (!(n in ha.files)) { const e = new Error("x"); e.code = "not_found"; throw e; } delete ha.files[n]; return null; }
    throw new Error("Unknown command");
  };
  ha.http = { async upload(a, name, data) { ha.files[name] = data; }, async fetchData(a, name) { return ha.files[name]; } };
  return ha;
}
const memState = (v = null) => ({ async read() { return v ? JSON.parse(v) : null; }, async write(o) { v = JSON.stringify(o); }, get text() { return v; } });
const phone = async () => {
  const mem = new Map(), ls = { get length() { return mem.size; }, key: (i) => [...mem.keys()][i] ?? null, getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const db = await S.open(S.localBackend(ls));
  db.lists.animals.push({ uid: "u1", summary: "Bp", status: "needs_action", description: JSON.stringify({ id: "bp" }) });
  return db;
};
// timers run by hand (the 9 s wait)
const timers = []; const realSet = global.setTimeout, realClear = global.clearTimeout;
global.setTimeout = (fn, ms) => { const t = { fn, ms, on: true }; timers.push(t); return t; };
global.clearTimeout = (t) => { if (t) t.on = false; };
const due = () => timers.filter((t) => t.on);
const fire = () => { const l = due(); l.forEach((t) => { t.on = false; t.fn(); }); return l; };

(async () => {
  const db = await phone(), st = memState(), ha = fakeHA();
  let asked = 0;
  PS.watchCork(db, st, () => { asked++; });
  const go = (d, s) => PS.run({ app: "corkbark", call: ha.call, http: ha.http, store: PS.corkStore(d, () => ["bp"]), state: s, haId: "h", prepare: (x) => x });
  await db.addPhoto("bp", JPG(1), 1798688429614); await go(db, st);
  assert.ok(ha.files["bp__1798688429614.jpg"]);
  await db.removePhoto("bp", 1798688429614);
  const l = due(); assert.strictEqual(l.length, 1, "a delete asks for a sync"); assert.ok(l[0].ms >= 7600, "once Undo has run out");
  await db.removePhoto("bp", 1); assert.strictEqual(due().length, 1, "(nothing deleted: nothing asked)");
  fire(); assert.strictEqual(asked, 1);
  await go(db, st); // (the sync the app ran)
  assert.deepStrictEqual(Object.keys(ha.files), [], "the delete reached Home Assistant");
  // reinstalls: photo-sync.json brought back by Android's cloud backup (the photos are left out of it), or not at all
  for (const [what, s] of [["photo-sync.json restored", memState(st.text)], ["nothing restored", memState()]]) {
    const fresh = await phone();
    const r = await go(fresh, s);
    assert.deepStrictEqual(await fresh.photoList("bp"), [], `after a reinstall (${what}): the photo stays deleted`); assert.strictEqual(r.got, 0);
  }
  // Siphon and Leaflitter the same
  for (const app of ["siphon", "leaflitter"]) {
    const rows = [{ id: 1, key: "tank:iso-b1", at: 5 }];
    const P = { index: async () => rows.map((x) => ({ ...x })), async remove(i) { rows.splice(rows.findIndex((x) => x.id === i), 1); }, async removeMany(ids) { for (const i of ids) await this.remove(i); return ids.length; } };
    let n = 0; PS.watchArc(P, app, memState(), () => { n++; });
    await P.remove(1); fire(); assert.strictEqual(n, 1, `${app}: a delete asks for a sync`);
  }
  global.setTimeout = realSet; global.clearTimeout = realClear;
  console.log("test7202 passed: a photo deleted on the phone asks for a sync once Undo has run out, so a reinstall doesn't bring it back");
})().catch((e) => { global.setTimeout = realSet; console.error(e); process.exit(1); });
