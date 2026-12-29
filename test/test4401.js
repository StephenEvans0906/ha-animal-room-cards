// Photo sync, one run end to end (test4401; apps/shared/photosync.js run / arcStore / corkStore, rstore.js putPhoto) against a
// pretend Home Assistant media folder: a first sync sends every phone photo and brings Home Assistant's down with their
// own times, a second sync changes nothing; a delete on either side reaches the other; a failed upload is said
// ("📷 2 Photos Not Sent: …"), never fails the run, isn't remembered as sent and goes next time; a refusal that every photo
// would get (not an admin) stops after the first try; at most 20 a run ("More Next Sync"); a different Home Assistant is
// a first sync (nothing deleted); the folder being unreadable changes nothing. Corkbark's own store keeps a downloaded
// photo at its time without taking the cover from a picked one.
const assert = require("assert");
const PS = require("../apps/shared/photosync.js");
const S = require("../apps/reptile/www/rstore.js");

const JPG = (n) => `data:image/jpeg;base64,${Buffer.from(`photo-${n}`).toString("base64")}`;
// Home Assistant: a folder of files, the websocket calls photo sync uses, and the upload
function fakeHA(app, files = {}) {
  const ha = { files: { ...files }, uploads: 0, refuse: null, unreadable: false, calls: [] };
  ha.call = async (m) => {
    ha.calls.push(m.type);
    if (m.type === "media_source/browse_media") {
      if (ha.unreadable) { const e = new Error("Unknown error"); e.code = "unknown_error"; throw e; }
      if (!Object.keys(ha.files).length) { const e = new Error("Path does not exist."); e.code = "browse_media_failed"; throw e; }
      return { children: Object.keys(ha.files).map((t) => ({ title: t, media_content_id: `${PS.folderId(app)}/${t}`, can_expand: false })).concat([{ title: "sub", can_expand: true }, { title: "holiday.jpg", can_expand: false }]) };
    }
    if (m.type === "media_source/local_source/remove") { const n = m.media_content_id.split("/").pop(); if (!(n in ha.files)) { const e = new Error("Path does not exist"); e.code = "not_found"; throw e; } delete ha.files[n]; return null; }
    throw Object.assign(new Error("Unknown command"), { code: "unknown_command" });
  };
  ha.http = {
    async upload(a, name, data) { assert.strictEqual(a, app); ha.uploads++; if (ha.refuse && ha.refuse(name)) { const e = new Error("refused"); e.status = ha.refuse(name); throw e; } ha.files[name] = data; },
    async fetchData(a, name) { if (!(name in ha.files)) { const e = new Error("gone"); e.status = 404; throw e; } return ha.files[name]; },
  };
  return ha;
}
// ARC.photos as the phone has it, in memory (index / get / restore / removeMany / setMeta)
function fakePhotos() {
  let id = 0; const rows = [];
  return {
    rows,
    validKey: (k) => /^(tank:[^:]+|row:[^:]+:[^:]+|plant:[^:]+:[^:]+|entry:[^:]+)$/.test(k),
    put(key, at, data, cover) { rows.push({ id: ++id, key, at, data, ...(cover ? { cover: true } : {}) }); },
    async index() { return rows.map((x) => ({ id: x.id, key: x.key, at: x.at, size: x.data.length, ...(x.cover ? { cover: true } : {}) })); },
    async get(i) { return rows.find((x) => x.id === i) || null; },
    async restore(list) { let n = 0; for (const x of list) { if (rows.some((y) => y.key === x.key && y.at === x.at)) continue; this.put(x.key, x.at, x.data, x.cover); n++; } return n; },
    async removeMany(ids) { for (const i of ids) { const k = rows.findIndex((x) => x.id === i); if (k >= 0) rows.splice(k, 1); } return ids.length; },
    async setMeta(i, patch) { const r = rows.find((x) => x.id === i); if (patch.cover) rows.forEach((x) => { if (x.key === r.key) delete x.cover; }); if (patch.cover) r.cover = true; else delete r.cover; return r; },
  };
}
const memState = () => { let v = null; return { async read() { return v ? JSON.parse(v) : null; }, async write(o) { v = JSON.stringify(o); }, get raw() { return v ? JSON.parse(v) : null; } }; };
const keep = (d) => d; // (photos are already small JPEGs here)

(async () => {
  // ---------- Siphon: a first sync, then nothing to do ----------
  const P = fakePhotos(), st = memState();
  P.put("tank:t1", 1000, JPG(1)); P.put("tank:t1", 2000, JPG(2)); P.put("row:t1:r1", 1500, JPG(3));
  const ha = fakeHA("siphon", { "t2__3000.jpg": JPG(4), "t1.plant.p1__2500__cover.jpg": JPG(5), "t1.plant.p1__2600.jpg": JPG(9) });
  const go = (o = {}) => PS.run({ app: "siphon", call: ha.call, http: ha.http, store: PS.arcStore(P, "siphon"), state: st, haId: "ha.local:8123", prepare: keep, ...o });
  let r = await go();
  assert.strictEqual(r.sent, 3, "every phone photo went up"); assert.strictEqual(r.got, 3);
  assert.ok(ha.files["t1__1000.jpg"] && ha.files["t1__2000.jpg"] && ha.files["t1.row.r1__1500.jpg"], "named by tank, row and time");
  assert.ok(P.rows.some((x) => x.key === "tank:t2" && x.at === 3000 && x.data === JPG(4)), "Home Assistant's photo kept at its own time");
  assert.ok(P.rows.some((x) => x.key === "plant:t1:p1" && x.at === 2500 && x.cover), "a cover mark comes across");
  assert.strictEqual(PS.summary(r), "📷 3 Photos Sent, 3 Received");
  const ups = ha.uploads;
  r = await go();
  assert.strictEqual(ha.uploads, ups, "a second sync sends nothing"); assert.strictEqual(PS.summary(r), "", "and says nothing");
  // ---------- deletes both ways ----------
  await P.removeMany([P.rows.find((x) => x.at === 1000).id]); // deleted on the phone
  delete ha.files["t2__3000.jpg"]; // deleted on the dashboard
  r = await go();
  assert.ok(!("t1__1000.jpg" in ha.files), "a phone delete reaches Home Assistant"); assert.ok(!P.rows.some((x) => x.at === 3000), "a dashboard delete reaches the phone");
  assert.strictEqual(r.removedHA, 1); assert.strictEqual(r.removedPhone, 1); assert.strictEqual(PS.summary(r), "📷 2 Photos Removed");
  // ---------- failures: said, never thrown, tried again ----------
  P.put("tank:t1", 4000, JPG(6)); P.put("tank:t1", 4001, JPG(7)); P.put("tank:t3", 4002, JPG(8));
  ha.refuse = (n) => (/^t1__400/.test(n) ? 500 : 0);
  r = await go();
  assert.strictEqual(r.sent, 1); assert.strictEqual(r.failed.length, 2);
  assert.strictEqual(PS.summary(r), "📷 1 Photo Sent · 📷 2 Photos Not Sent: Home Assistant Couldn't Save It In Its Media Folder");
  assert.ok(!("tank:t1|4000" in st.raw.ids), "a failed photo isn't remembered as sent (so it is never deleted from the phone)");
  ha.refuse = null;
  r = await go();
  assert.strictEqual(r.sent, 2, "tried again next time"); assert.ok(ha.files["t1__4000.jpg"] && ha.files["t1__4001.jpg"]);
  // not an admin: the first refusal stops the rest (no 20 refused uploads)
  for (let i = 0; i < 6; i++) P.put("tank:t4", 5000 + i, JPG(10 + i));
  ha.refuse = () => 401; const before = ha.uploads;
  r = await go();
  assert.strictEqual(ha.uploads - before, 1, "one try, then the rest wait"); assert.strictEqual(r.failed.length, 6);
  assert.ok(/📷 6 Photos Not Sent: Home Assistant Only Takes Photos From An Admin User/.test(PS.summary(r)));
  ha.refuse = null;
  // 20 a run
  for (let i = 0; i < 30; i++) P.put("tank:t5", 6000 + i, JPG(100 + i));
  r = await go();
  assert.strictEqual(r.sent, 20); assert.strictEqual(r.later, 16); assert.ok(/📷 16 Photos More Next Sync/.test(PS.summary(r)));
  r = await go(); assert.strictEqual(r.sent, 16); assert.strictEqual(r.later, 0);
  // an unreadable folder: nothing changes, said once
  ha.unreadable = true; const filesBefore = JSON.stringify(ha.files), rowsBefore = P.rows.length;
  r = await go();
  assert.ok(r.error && PS.summary(r).startsWith("📷 Photos Not Synced:"), "said"); assert.strictEqual(JSON.stringify(ha.files), filesBefore); assert.strictEqual(P.rows.length, rowsBefore);
  ha.unreadable = false;
  // a different Home Assistant: a first sync there (it has none of these photos: they're sent, none deleted)
  const other = fakeHA("siphon"); const n0 = P.rows.length;
  r = await PS.run({ app: "siphon", call: other.call, http: other.http, store: PS.arcStore(P, "siphon"), state: st, haId: "other:8123", prepare: keep });
  assert.strictEqual(P.rows.length, n0, "nothing deleted on the phone"); assert.strictEqual(r.sent, 20);
  // ...and the folder emptied behind the phone's back (base says they were there): sent again, the phone keeps them
  for (const k of Object.keys(other.files)) delete other.files[k];
  r = await PS.run({ app: "siphon", call: other.call, http: other.http, store: PS.arcStore(P, "siphon"), state: st, haId: "other:8123", prepare: keep });
  assert.strictEqual(P.rows.length, n0, "an emptied folder deletes nothing on the phone"); assert.ok(r.held.ha >= 20, "they are sent again");

  // ---------- 📷 Photo Sync: Off on this phone ----------
  const st2 = memState(), P2 = fakePhotos(), ha2 = fakeHA("siphon"); P2.put("tank:t1", 1, JPG(50));
  const go2 = () => PS.run({ app: "siphon", call: ha2.call, http: ha2.http, store: PS.arcStore(P2, "siphon"), state: st2, haId: "h", prepare: keep });
  await go2(); const known = JSON.stringify(st2.raw.ids);
  assert.strictEqual(await PS.isOff(st2), false); assert.strictEqual(PS.offLabel(false), "📷 Photo Sync: On");
  assert.strictEqual(await PS.setOff(st2, true), true); assert.strictEqual(JSON.stringify(st2.raw.ids), known, "turning it off keeps what the last sync knew");
  P2.put("tank:t1", 2, JPG(51)); ha2.calls.length = 0;
  r = await go2();
  assert.ok(r.off && PS.summary(r) === "" && !ha2.calls.length && Object.keys(ha2.files).length === 1, "off: Home Assistant isn't asked, nothing sent, nothing said");
  assert.strictEqual(PS.offLabel(true), "📷 Photo Sync: Off"); assert.ok(/^✅ Photo Sync Turned Off/.test(PS.offToast(true)) && /^✅ Photo Sync Turned On/.test(PS.offToast(false)));
  await PS.setOff(st2, false); r = await go2();
  assert.strictEqual(r.sent, 1, "on again: only the new photo goes"); assert.strictEqual(r.removedPhone + r.removedHA, 0);

  // ---------- Leaflitter: only its own keys ----------
  const L = fakePhotos(); L.put("tank:iso-b1", 10, JPG(20)); L.put("row:iso-b1:e1", 11, JPG(21)); L.put("tank:other", 12, JPG(22));
  const lha = fakeHA("leaflitter");
  r = await PS.run({ app: "leaflitter", call: lha.call, http: lha.http, store: PS.arcStore(L, "leaflitter", (k) => /^(tank|row):iso-/.test(k)), state: memState(), haId: "h", prepare: keep });
  assert.deepStrictEqual(Object.keys(lha.files).sort(), ["b1.row.e1__11.jpg", "b1__10.jpg"]);

  // ---------- Corkbark: rstore.js on a pretend phone ----------
  const mem = new Map(), ls = { get length() { return mem.size; }, key: (i) => [...mem.keys()][i] ?? null, getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const db = await S.open(S.localBackend(ls));
  db.lists.animals.push({ uid: "u1", summary: "Pip", status: "needs_action", description: JSON.stringify({ id: "pip" }) });
  await db.addPhoto("pip", JPG(30), 100); await db.addPhoto("pip", JPG(31), 200); await db.setCover("pip", 100); // a picked cover (not the newest)
  const cha = fakeHA("corkbark", { "pip__150.jpg": JPG(32), "pip__300.jpg": JPG(33) });
  const cst = memState();
  const cgo = () => PS.run({ app: "corkbark", call: cha.call, http: cha.http, store: PS.corkStore(db, () => ["pip"]), state: cst, haId: "h", prepare: keep });
  r = await cgo();
  assert.ok(cha.files["pip__100__cover.jpg"] && cha.files["pip__200.jpg"], "the picked cover goes up marked");
  const tl = await db.photoList("pip");
  assert.deepStrictEqual(tl.map((e) => e.at), [300, 200, 150, 100], "downloads kept at their own times");
  assert.strictEqual(tl.find((e) => e.cover).at, 100, "the picked cover stays the cover");
  assert.strictEqual(await db.photoData("pip", 150), JPG(32));
  r = await cgo(); assert.strictEqual(PS.summary(r), "", "a second sync changes nothing");
  // cover picked again on the phone: the file names follow
  await db.setCover("pip", 300);
  r = await cgo();
  assert.ok(cha.files["pip__100.jpg"] && !cha.files["pip__100__cover.jpg"], "the old cover loses its mark"); assert.ok(cha.files["pip__300.jpg"] && !cha.files["pip__300__cover.jpg"], "the newest needs none");
  // a newer photo from Home Assistant takes over a cover that was only the newest
  cha.files["pip__400.jpg"] = JPG(34);
  await cgo();
  assert.strictEqual((await db.photoList("pip")).find((e) => e.cover).at, 400, "the newest is the cover");
  // deleted on the dashboard: gone from the phone, file too
  delete cha.files["pip__150.jpg"];
  r = await cgo();
  assert.ok(!(await db.photoList("pip")).some((e) => e.at === 150) && !(await db.photoData("pip", 150)), "deleted on the phone too"); assert.strictEqual(r.removedPhone, 1);
  console.log("test4401 passed: photo sync runs against a pretend Home Assistant for Siphon, Leaflitter and Corkbark: both ways, deletes, failures, limits, safety");
})().catch((e) => { console.error(e); process.exit(1); });
