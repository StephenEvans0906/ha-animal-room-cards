// Corkbark (the Reptile Room app): the phone database. Lists are kept in Home Assistant's todo-item shape ({uid, summary, status,
// description: JSON}) so the same records can be synced with the Reptile Room dashboard card later. Every save writes
// the new copy and keeps the one before it (<name>.bak); start-up reads the newest copy that parses.
// Backends: the app's private data folder (Capacitor Filesystem) on a phone, localStorage in a browser or a test.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileStore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const LISTS = ["animals", "log", "freezer", "supplies", "deleted"];
  const FORMAT = "reptile-room-backup", VERSION = 1; // (the file format's name: never changes with the app's name)
  const APP = () => (typeof window !== "undefined" && window.REPTILE_CONFIG && window.REPTILE_CONFIG.appName) || "Corkbark";
  const parse = (t) => { try { return JSON.parse(t); } catch (e) { return undefined; } };
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const goodItem = (x) => isObj(x) && typeof x.description === "string" && typeof x.summary === "string";
  let seq = 0;
  const newUid = () => `local-${Date.now().toString(36)}-${(++seq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  function localBackend(ls, prefix = "reptileroom/") {
    return {
      async read(n) { try { return ls.getItem(prefix + n); } catch (e) { return null; } },
      async write(n, t) { ls.setItem(prefix + n, t); },
      async remove(n) { try { ls.removeItem(prefix + n); } catch (e) { /* gone already */ } },
    };
  }
  function capBackend(fs) {
    const o = (n) => ({ path: `reptileroom/${n}`, directory: "DATA", encoding: "utf8" });
    return {
      async read(n) { try { return (await fs.readFile(o(n))).data; } catch (e) { return null; } },
      async write(n, t) { await fs.writeFile({ ...o(n), recursive: true, data: t }); },
      async remove(n) { try { await fs.deleteFile({ path: `reptileroom/${n}`, directory: "DATA" }); } catch (e) { /* gone already */ } },
    };
  }
  function pickBackend() {
    const C = typeof window !== "undefined" && window.Capacitor;
    const fs = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Filesystem;
    if (fs) return capBackend(fs);
    return localBackend(typeof localStorage !== "undefined" ? localStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  }

  async function open(backend) {
    const be = backend || pickBackend();
    const db = { lists: {}, settings: {}, backend: be, version: 0 };
    const readJson = async (n) => { for (const f of [n, n + ".bak"]) { const v = parse(await be.read(f)); if (v !== undefined && v !== null) return v; } return undefined; };
    for (const l of LISTS) { const v = await readJson(`${l}.json`); db.lists[l] = Array.isArray(v) ? v.filter(goodItem) : []; }
    const s = await readJson("settings.json"); db.settings = isObj(s) ? s : {};
    const writeJson = async (n, v) => {
      const t = JSON.stringify(v), old = await be.read(n);
      if (old === t) return;
      if (old != null && parse(old) !== undefined) await be.write(n + ".bak", old);
      await be.write(n, t);
      if (parse(await be.read(n)) === undefined) throw new Error(`Couldn't save ${n}`);
    };
    // save every list (only the changed ones are rewritten); throws when the phone wouldn't save
    db.save = async () => { for (const l of LISTS) await writeJson(`${l}.json`, db.lists[l]); await writeJson("settings.json", db.settings); db.version++; };
    // apply ReptileLogic's plan ({adds, updates}) to the lists; entity ids map to list names
    const listOf = (eid) => ({ "todo.reptiles": "animals", "todo.reptile_log": "log", "todo.reptile_freezer": "freezer", "todo.reptile_deleted": "deleted", "todo.reptile_supplies": "supplies" }[eid]);
    db.apply = (plan) => {
      (plan.adds || []).forEach((a) => { const l = listOf(a.entity_id); if (l) db.lists[l].push({ uid: newUid(), summary: a.item, status: "needs_action", description: a.description }); });
      (plan.updates || []).forEach((u) => { const l = listOf(u.entity_id); const it = l && db.lists[l].find((x) => x.uid === u.item); if (it) { it.description = u.description; if (u.rename) it.summary = u.rename; } });
    };
    db.remove = (list, uid, now = Date.now()) => {
      const i = db.lists[list].findIndex((x) => x.uid === uid); if (i < 0) return false;
      const [it] = db.lists[list].splice(i, 1), id = (parse(it.description) || {}).id;
      // the Reptile Room card's shape (todo.reptile_deleted): summary = the id, {id, list, deleted, summary, v}
      if (id) db.lists.deleted.push({ uid: newUid(), summary: String(id), status: "needs_action", description: JSON.stringify({ id: String(id), list, deleted: now, summary: it.summary, v: 1 }) });
      return true;
    };
    db.snapshot = () => JSON.stringify({ lists: db.lists, settings: db.settings });
    db.restore = (snap) => { const s = parse(snap); if (!s) return false; db.lists = s.lists; db.settings = s.settings; return true; };
    db.forLogic = () => ({ "todo.reptiles": db.lists.animals.map((x) => ({ ...x })), "todo.reptile_freezer": db.lists.freezer.map((x) => ({ ...x })) });
    // photos: one file per animal (a downscaled JPEG data URL), never in the lists or the backup's lists
    db.photo = async (id) => (await be.read(`photo-${id}.txt`)) || "";
    db.setPhoto = async (id, dataUrl) => (dataUrl ? be.write(`photo-${id}.txt`, dataUrl) : be.remove(`photo-${id}.txt`));
    // keep(list, item): optional, which records go in (rapp.js leaves sample animals out)
    db.exportBackup = async (now = new Date(), keep = null) => {
      const photos = {}, lists = keep ? Object.fromEntries(Object.entries(db.lists).map(([l, arr]) => [l, arr.filter((it) => keep(l, it))])) : db.lists;
      for (const it of lists.animals) { const id = (parse(it.description) || {}).id; if (id) { const p = await db.photo(id); if (p) photos[id] = p; } }
      return JSON.stringify({ format: FORMAT, version: VERSION, exported: now.toISOString(), lists, settings: db.settings, photos });
    };
    return db;
  }

  // a backup file's content, checked: { ok, lists, settings, photos, counts } or { ok: false, error }
  function readBackup(text) {
    const b = parse(String(text || "").replace(/^\uFEFF/, ""));
    if (!isObj(b) || b.format !== FORMAT) return { ok: false, error: `This Isn't A ${APP()} Backup File` };
    if (!(b.version <= VERSION)) return { ok: false, error: "This Backup Is From A Newer Version: Update The App First" };
    const lists = {};
    for (const l of LISTS) lists[l] = Array.isArray(b.lists && b.lists[l]) ? b.lists[l].filter(goodItem).map((x) => ({ uid: typeof x.uid === "string" && x.uid ? x.uid : newUid(), summary: x.summary.slice(0, 2000), status: "needs_action", description: x.description })) : [];
    const photos = isObj(b.photos) ? Object.fromEntries(Object.entries(b.photos).filter(([k, v]) => typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(v) && /^[\w-]{1,120}$/.test(k))) : {};
    return { ok: true, lists, settings: isObj(b.settings) ? b.settings : {}, photos, counts: { animals: lists.animals.length, log: lists.log.length, freezer: lists.freezer.length } };
  }

  return { open, readBackup, localBackend, LISTS, FORMAT, newUid };
});
