// Siphon and Leaflitter: a delete made on the phone is honoured by the next photo sync, offline deletes included
// (test7201; apps/shared/photosync.js watchArc / noteGone / run). The phone's only photo deleted stays deleted; a delete
// made while Home Assistant can't be reached goes at the next sync that reaches it; a remove Home Assistant refuses is
// tried again (the note stays); a delete noted while a sync runs isn't lost; a wiped phone (nothing noted) still gets
// its photos back. The three apps' owner links turn it on (app.js, isolink.js, rlink.js).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const PS = require("../apps/shared/photosync.js");

const JPG = (n) => `data:image/jpeg;base64,${Buffer.from(`photo-${n}`).toString("base64")}`;
function fakeHA(files = {}) {
  const ha = { files: { ...files }, down: false, refuseRemove: false };
  ha.call = async (m) => {
    if (ha.down) throw new Error("Failed to connect");
    if (m.type === "media_source/browse_media") {
      if (!Object.keys(ha.files).length) throw new Error("Path does not exist.");
      return { children: Object.keys(ha.files).map((t) => ({ title: t, can_expand: false })) };
    }
    if (m.type === "media_source/local_source/remove") {
      if (ha.refuseRemove) { const e = new Error("Unauthorized"); e.code = "unauthorized"; throw e; }
      const n = m.media_content_id.split("/").pop(); if (!(n in ha.files)) { const e = new Error("x"); e.code = "not_found"; throw e; } delete ha.files[n]; return null;
    }
    throw new Error("Unknown command");
  };
  ha.http = { async upload(a, name, data) { ha.files[name] = data; }, async fetchData(a, name) { return ha.files[name]; } };
  return ha;
}
// ARC.photos as cards/shared.js has it (remove / removeMany by id), in memory
function fakePhotos() {
  let id = 0; const rows = [];
  return {
    rows,
    validKey: (k) => /^(tank:[^:]+|row:[^:]+:[^:]+|plant:[^:]+:[^:]+|entry:[^:]+)$/.test(k),
    put(key, at, data) { rows.push({ id: ++id, key, at, data }); return id; },
    async index() { return rows.map((x) => ({ id: x.id, key: x.key, at: x.at, size: x.data.length })); },
    async get(i) { return rows.find((x) => x.id === i) || null; },
    async restore(list) { let n = 0; for (const x of list) { if (rows.some((y) => y.key === x.key && y.at === x.at)) continue; this.put(x.key, x.at, x.data); n++; } return n; },
    async remove(i) { const k = rows.findIndex((x) => x.id === i); if (k >= 0) rows.splice(k, 1); },
    async removeMany(ids) { for (const i of ids) await this.remove(i); return ids.length; },
    async setMeta() { return null; },
  };
}
const memState = () => { let v = null; return { async read() { return v ? JSON.parse(v) : null; }, async write(o) { v = JSON.stringify(o); }, get raw() { return v ? JSON.parse(v) : null; } }; };

(async () => {
  for (const [app, key, file] of [["siphon", "tank:t1", "t1__100.jpg"], ["leaflitter", "tank:iso-b1", "b1__100.jpg"]]) {
    // ---------- the phone's only photo deleted (the card's viewer: remove) ----------
    const P = fakePhotos(), st = memState(), ha = fakeHA();
    PS.watchArc(P, app, () => st);
    const go = () => PS.run({ app, call: ha.call, http: ha.http, store: PS.arcStore(P, app), state: st, haId: "h", prepare: (d) => d });
    const id = P.put(key, 100, JPG(1));
    await go(); assert.ok(ha.files[file], `${app}: sent`);
    await P.remove(id);
    let r = await go();
    assert.deepStrictEqual(P.rows, [], `${app}: still deleted after the photo sync`);
    assert.deepStrictEqual(Object.keys(ha.files), [], `${app}: gone from Home Assistant`);
    assert.strictEqual(r.got, 0); assert.strictEqual(st.raw.gone, undefined, `${app}: the note is dropped`);
    r = await go(); assert.deepStrictEqual(P.rows, []); assert.strictEqual(PS.summary(r), "");

    // ---------- deleted while offline: honoured at the next sync that reaches Home Assistant ----------
    const a = P.put(key, 200, JPG(2)), b = P.put(key, 300, JPG(3));
    await go(); assert.strictEqual(Object.keys(ha.files).length, 2);
    ha.down = true;
    await P.removeMany([a, b]); // (the phone's every photo)
    r = await go(); assert.ok(r.error, `${app}: offline: not synced`);
    assert.strictEqual(Object.keys(st.raw.gone).length, 2, `${app}: the deletes stay noted`);
    ha.down = false;
    r = await go();
    assert.deepStrictEqual(P.rows, [], `${app}: offline deletes are honoured`); assert.deepStrictEqual(Object.keys(ha.files), []);
    assert.strictEqual(r.removedHA, 2); assert.strictEqual(st.raw.gone, undefined);

    // ---------- Home Assistant refuses the remove: tried again, never copied back ----------
    const c = P.put(key, 400, JPG(4)); await go();
    await P.remove(c); ha.refuseRemove = true;
    r = await go();
    assert.deepStrictEqual(P.rows, [], `${app}: a refused remove doesn't bring it back`); assert.strictEqual(r.failed[0].op, "remove");
    assert.ok(st.raw.gone && st.raw.gone[`${key}|400`], `${app}: the note stays`);
    r = await go(); assert.deepStrictEqual(P.rows, [], `${app}: nor the sync after`);
    ha.refuseRemove = false; r = await go();
    assert.deepStrictEqual(Object.keys(ha.files), []); assert.strictEqual(st.raw.gone, undefined);

    // ---------- a delete noted while a sync runs is kept for the next ----------
    const d1 = P.put(key, 500, JPG(5)), d2 = P.put(key, 600, JPG(6)); await go();
    const slow = { ...PS.arcStore(P, app) };
    const list0 = slow.list.bind(slow); slow.list = async () => { const l = await list0(); await P.remove(d1); return l; };
    await PS.run({ app, call: ha.call, http: ha.http, store: slow, state: st, haId: "h", prepare: (x) => x });
    assert.ok(st.raw.gone && st.raw.gone[`${key}|500`], `${app}: not lost by the sync's own write`);
    r = await go();
    assert.ok(!ha.files[file.replace("100", "500")] && ha.files[file.replace("100", "600")], `${app}: it goes next time, the other stays`);
    assert.strictEqual(P.rows.length, 1); await P.remove(d2); await go();

    // ---------- a wiped phone (nothing noted) still gets its photos back ----------
    const P2 = fakePhotos(); P2.put(key, 700, JPG(7));
    const go2 = (ph) => PS.run({ app, call: ha.call, http: ha.http, store: PS.arcStore(ph, app), state: st, haId: "h", prepare: (x) => x });
    await go2(P2);
    const wiped = fakePhotos(); PS.watchArc(wiped, app, () => st);
    r = await go2(wiped);
    assert.strictEqual(r.got, 1, `${app}: a wiped phone gets it back`); assert.strictEqual(wiped.rows[0].data, JPG(7));
  }

  // ---------- the notes stay small ----------
  const old = Date.now() - 500 * 86400000, g = { "tank:a|1": old, "bad": 5 };
  for (let i = 0; i < 600; i++) g[`tank:a|${i + 10}`] = Date.now() - i;
  const c = PS.cleanGone(g);
  assert.strictEqual(Object.keys(c).length, 500, "at most 500 kept (the newest)"); assert.ok(!c["tank:a|1"] && !c.bad);

  // ---------- each app's owner link turns it on ----------
  const src = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  assert.ok(/PhotoSync\.watchArc\(window\.ARC\.photos, "siphon"/.test(src("app/www/app.js")), "Siphon");
  assert.ok(/PhotoSync\.watchArc\(W\.ARC\.photos, "leaflitter"/.test(src("apps/isopod/link/isolink.js")), "Leaflitter");
  assert.ok(/PhotoSync\.watchCork\(R\.db\(\)/.test(src("apps/reptile/link/rlink.js")), "Corkbark");
  console.log("test7201 passed: Siphon and Leaflitter photo deletes are honoured by the next photo sync (the only photo, offline, a refused remove, during a sync); a wiped phone still gets its photos back");
})().catch((e) => { console.error(e); process.exit(1); });
