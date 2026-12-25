// Photo files (Android and iPhone): every photo also has a file of its own in the app's folder (photos/ beside the tanks'
// lists, Capacitor Filesystem "DATA"), so it outlives the page's own storage (IndexedDB, which iOS may clear and which
// Android's phone backup leaves out: see app/android/app/src/main/res/xml/data_extraction_rules.xml).
// IndexedDB stays the copy the card reads; the files are the durable copy. Rules (tests: test530, test770-test773):
//   - a file is written for every photo (one JSON file each: {key, at, data}); a new photo's file is written right after it
//     is saved, the rest within `wait` ms of a change (and once at start-up, which is how existing photos get their files)
//   - a file is removed only when its photo is removed (or moved to another key) here, never because the page's storage
//     came up short, so a photo can't be lost by a storage hiccup
//   - at start-up, when the page's storage has no photos at all, the files are put back (restore only adds)
//   - nothing in IndexedDB is ever removed by this file (the old copy stays: the files are extra)
// Docs: docs/launch/photos-backup.md.
(function (root) {
  const DIR = "photos";
  const at = (name) => ({ path: name ? `${DIR}/${name}` : DIR, directory: "DATA" });
  // (the same names the iPhone's first build wrote, so its files are read as they are)
  const nameOf = (x) => `p_${encodeURIComponent(x.key).replace(/%/g, "=")}_${+x.at}.json`;

  function photoKeeper({ fs, photos, onRestored = () => {}, onError = () => {}, wait = 1500, firstWait }) {
    const names = async () => { try { return ((await fs.readdir(at())).files || []).map((f) => (typeof f === "string" ? f : f.name)).filter((n) => /^p_.+\.json$/.test(n)); } catch (e) { return []; } };
    // what is in the page's storage, without holding every photo's data at once when the storage can say it that way
    const index = async () => (typeof photos.index === "function" ? photos.index() : (await photos.all()).map((x) => ({ id: x.id, key: x.key, at: x.at, data: x.data })));
    const getOne = async (x) => (x.data ? x : typeof photos.get === "function" ? photos.get(x.id) : null);
    // (a caption and the cover pick go in the file too: the Photo Timeline's, test1332)
    const write = (x) => { const o = { key: x.key, at: +x.at, data: x.data }; if (x.cap) o.cap = String(x.cap); if (x.cover) o.cover = true; return fs.writeFile({ ...at(nameOf(x)), data: JSON.stringify(o), encoding: "utf8", recursive: true }); };
    let chain = Promise.resolve(), timer = null, ready = false, files = null;
    const run = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
    // every photo without a file gets one (files of photos removed here were already deleted with them)
    const sync = () => run(async () => {
      if (!ready) return null; // (never before the files had their chance to be put back)
      const list = await index();
      files = new Set(await names());
      let wrote = 0;
      for (const x of list) {
        const n = nameOf(x);
        if (files.has(n)) continue;
        const full = await getOne(x);
        if (!full || typeof full.data !== "string") continue;
        await write({ key: x.key, at: x.at, data: full.data, cap: full.cap, cover: full.cover }); files.add(n); wrote++;
      }
      return { wrote, gone: 0 };
    });
    // (a tidy-up that failed, a full disk say, is tried again with the next change)
    let behind = false;
    const later = (ms = wait) => { clearTimeout(timer); timer = setTimeout(() => { sync().then(() => { behind = false; }, (e) => { behind = true; onError(e); }); }, ms); };
    const gone = (list) => run(async () => {
      let n = 0;
      for (const name of list) { try { await fs.deleteFile(at(name)); n++; if (files) files.delete(name); } catch (e) { /* already gone */ } }
      return n;
    });
    // the files of some photos (by id), read before they are removed or moved
    const namesOfIds = async (ids) => {
      const want = new Set((Array.isArray(ids) ? ids : [ids]).filter((x) => x != null).map(String));
      if (!want.size) return [];
      return (await index()).filter((x) => want.has(String(x.id))).map(nameOf);
    };
    const namesOfKey = async (key) => (await index()).filter((x) => x.key === key).map(nameOf);
    const wrap = () => {
      const orig = {};
      for (const k of ["add", "remove", "removeMany", "rekey", "restore", "setMeta"]) orig[k] = typeof photos[k] === "function" ? photos[k] : null;
      if (orig.add) photos.add = async (key, data, opts) => {
        // a new photo past the 12-per-key limit drops the oldest one of its key: that file goes too
        const before = opts && opts.dropOldest ? await namesOfKey(key).catch(() => null) : null;
        const r = await orig.add.call(photos, key, data, opts);
        // the new photo's file right away
        if (Number.isFinite(+r) && typeof data === "string") run(async () => { const n = nameOf({ key, at: +r }); if (!files || !files.has(n)) { await write({ key, at: +r, data }); if (files) files.add(n); } }).catch(() => later());
        else later();
        if (behind) later();
        if (before) { const now = new Set(await namesOfKey(key).catch(() => before)); await gone(before.filter((n) => !now.has(n))); }
        return r;
      };
      if (orig.remove) photos.remove = async (id) => { const was = await namesOfIds(id).catch(() => []); const r = await orig.remove.call(photos, id); await gone(was); later(); return r; };
      if (orig.removeMany) photos.removeMany = async (ids) => { const was = await namesOfIds(ids).catch(() => []); const r = await orig.removeMany.call(photos, ids); await gone(was); later(); return r; };
      // moved photos get their new files first, then the old ones go
      if (orig.rekey) photos.rekey = async (from, to) => { const was = await namesOfKey(from).catch(() => []); const r = await orig.rekey.call(photos, from, to); if (r && was.length) { await sync(); await gone(was); } else later(); return r; };
      // a caption or cover changed: that photo's file is written again (same name), and a new cover takes the flag from the
      // key's other files, so each file says what IndexedDB does
      if (orig.setMeta) photos.setMeta = async (id, patch) => {
        const r = await orig.setMeta.call(photos, id, patch);
        if (r && typeof r.data === "string") {
          run(async () => {
            await write(r); if (files) files.add(nameOf(r));
            if (patch && patch.cover === true && typeof photos.list === "function") for (const o of await photos.list(r.key)) if (o.id !== r.id) await write(o);
          }).catch(() => later());
        }
        return r;
      };
      if (orig.restore) photos.restore = async (...a) => { const r = await orig.restore.apply(photos, a); later(); return r; };
    };
    const start = () => run(async () => {
      let n = 0;
      const have = await names();
      if ((await photos.count()) === 0) {
        const back = [];
        for (const f of have) { try { const r = await fs.readFile({ ...at(f), encoding: "utf8" }); back.push(JSON.parse(r.data)); } catch (e) { /* one unreadable file never stops the rest */ } }
        if (back.length) n = await photos.restore(back);
      }
      ready = true;
      files = new Set(have);
      wrap();
      if (n) onRestored(n);
      // (the start-up check that every photo has its file waits a little longer, so opening the app stays quick)
      later(firstWait == null ? wait : firstWait);
      return n;
    });
    return { start, sync, later, nameOf };
  }

  const api = { photoKeeper, nameOf, DIR };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.SiphonPhotoKeeper = api;
})(typeof window !== "undefined" ? window : null);
