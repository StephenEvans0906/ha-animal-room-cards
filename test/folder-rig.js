// Rig for the automatic folder backup tests (test140–test146): a fake SiphonBackup plugin that behaves like
// SiphonBackupCore.java (stage, copy with dated names only when the fingerprint changed, runs kept, access / folder
// checks), and a jsdom copy of the app with it.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const FB = require("../app/www/drivebackup.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

function fakePlugin(opts = {}) {
  const K = opts.kit || FB; // (another app's names: FB.forApp({prefix}), tests 5764-5765)
  const clock = opts.now || (() => Date.now());
  const st = { uri: "", kind: "", name: "", hold: false, pro: false, access: true, exists: true, runs: [], lastHash: "", lastPhotosHash: "", lastGood: null, meta: null, lists: null, photos: null, mine: [] };
  const folder = new Map(Object.entries(opts.folder || {})); // name → text (folder mode)
  const calls = [];
  const P = {
    st, folder, calls,
    file: opts.file == null ? null : opts.file, // the single backup file's text (file mode)
    fail: null, // set to a message: the next copies fail
    pick: opts.pick || { uri: "content://com.google.android.apps.docs.storage/tree/abc", name: "Siphon Backups" },
    filePick: opts.filePick || { uri: "content://com.google.android.apps.docs.storage/document/f1", name: "Siphon Backup.json" },
    status: async () => { calls.push("status"); if (P.statusFail) throw new Error(P.statusFail); return J2({ uri: st.uri, kind: st.uri ? st.kind : "", hold: st.hold, name: st.name, provider: st.uri ? st.uri.split("/")[2] : "", pro: st.pro, ...(st.uri ? { access: st.access, exists: st.access ? st.exists : null } : {}), runs: st.runs, lastHash: st.lastHash, lastPhotosHash: st.lastPhotosHash, lastGood: st.lastGood, staged: st.meta, mine: st.mine }); },
    setTarget(t, kind, hold) {
      if (st.uri !== t.uri) Object.assign(st, { lastHash: "", lastPhotosHash: "", lastGood: null, runs: [] });
      Object.assign(st, { uri: t.uri, kind, hold: !!hold, name: t.name, access: true, exists: true });
    },
    pickFolder: async ({ hold } = {}) => {
      calls.push(`pickFolder:${!!hold}`);
      if (P.pick === "cancel") { const e = new Error("cancelled"); e.code = "CANCELLED"; throw e; }
      P.setTarget(P.pick, "tree", hold);
      return P.status();
    },
    pickFile: async ({ existing, hold } = {}) => {
      calls.push(`pickFile:${!!existing}:${!!hold}`);
      if (P.filePick === "cancel") { const e = new Error("cancelled"); e.code = "CANCELLED"; throw e; }
      if (!existing) P.file = "";
      P.setTarget(P.filePick, "file", hold);
      return P.status();
    },
    configure: async ({ pro, hold }) => { calls.push(`configure:${pro}${hold != null ? `:hold=${hold}` : ""}`); if (pro != null) st.pro = !!pro; if (hold != null) st.hold = !!hold; return P.status(); },
    stage: async ({ meta, lists, photos }) => { calls.push("stage"); if (P.stageFail) throw new Error(P.stageFail); if (photos != null) st.photos = photos; st.lists = lists; st.meta = JSON.parse(meta); return { ok: true }; },
    backupNow: async ({ by = "app", force = false } = {}) => {
      calls.push(`backupNow:${by}:${force}`);
      const now = clock(), res = { at: now, by };
      const rec = (r) => { st.runs.push({ ...r }); st.runs = st.runs.slice(-12); return r; };
      if (!st.uri) return { ...res, ok: false, error: "no backup folder is chosen" };
      if (by === "night" && !st.pro) return { ...res, ok: false, skipped: true };
      if (!force && st.hold) return { ...res, ok: false, skipped: true, held: true };
      if (force) st.hold = false;
      if (!st.meta || !st.lists) return rec({ ...res, ok: false, error: "Siphon hasn't got the data ready yet: open Siphon once" });
      const file = st.kind === "file";
      const listsNew = force || st.meta.hash !== st.lastHash;
      const photosNew = !file && st.photos != null && st.meta.photosHash && st.meta.photosHash !== "none" && (force || st.meta.photosHash !== st.lastPhotosHash);
      if (!listsNew && !photosNew) return rec({ ...res, ok: true, skipped: true });
      if (!st.access) return rec({ ...res, ok: false, access: false, error: "Siphon no longer has permission to use the backup folder" });
      if (!st.exists) return rec({ ...res, ok: false, exists: false, error: "the backup folder is gone" });
      if (P.fail) return rec({ ...res, ok: false, error: P.fail });
      if (file) { P.file = st.lists; P.writes = (P.writes || 0) + 1; st.lastHash = st.meta.hash; st.lastGood = { at: now, name: st.name }; return rec({ ...res, ok: true, name: st.name }); }
      const nm = (kind) => { let n = K.nameFor(now, kind); if (folder.has(n)) n = K.nameFor(now, kind, true); return n; };
      if (listsNew) { const n = nm("lists"); folder.set(n, st.lists); st.mine.push(n); st.lastHash = st.meta.hash; st.lastGood = { at: now, name: n }; res.name = n; }
      if (photosNew) { const n = nm("photos"); folder.set(n, st.photos); st.mine.push(n); st.lastPhotosHash = st.meta.photosHash; res.photos = n; }
      return rec({ ...res, ok: true });
    },
    list: async () => { calls.push("list"); if (P.listFail) throw new Error(P.listFail); if (st.kind === "file") return { files: [{ name: st.name, size: String(P.file || "").length, modified: 0 }] }; return { files: [...folder.keys()].map((name) => ({ name, size: folder.get(name).length, modified: 0 })) }; },
    read: async ({ name }) => { calls.push(`read:${name}`); if (st.kind === "file") return { text: P.file || "" }; if (!folder.has(name)) throw new Error(`${name} isn't in the folder any more`); return { text: folder.get(name) }; },
    remove: async ({ name }) => { calls.push(`remove:${name}`); if (!K.parseName(name) || st.kind === "file") throw new Error("only Siphon's own backup copies can be removed"); return { ok: folder.delete(name) }; },
    forget: async () => { calls.push("forget"); Object.assign(st, { uri: "", kind: "", hold: false, name: "", lastHash: "", lastPhotosHash: "", lastGood: null, runs: [] }); return P.status(); },
  };
  return P;
}
const J2 = (o) => JSON.parse(JSON.stringify(o));

const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
function phoneFiles(tanks = 1, logs = 1) {
  const files = {};
  const t = [], l = [];
  for (let i = 0; i < tanks; i++) t.push(rec(`Tank ${i + 1}`, { id: `t${i}`, name: `Tank ${i + 1}`, group: "Fish", wcDays: 7, livestock: [], updated: 1, v: 1 }));
  for (let i = 0; i < logs; i++) l.push(rec(`2026-12-01 · Tank 1 · Water Change`, { id: `l${i}`, tankId: "t0", type: "wc", pct: 30, date: "2026-12-01", sortKey: i, updated: 1, v: 1 }));
  files["fishroom/tanks.json"] = J(t); files["fishroom/log.json"] = J(l);
  for (const n of ["supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  // the Home Assistant sign-in, which must never reach the backup folder
  files["fishroom/ha-auth.json"] = J({ base: "https://example.invalid", refresh: "SECRET-REFRESH-TOKEN" });
  return files;
}
// a backup file in the Full Backup format
function backupText(tanks, logs, exported = "2026-12-20T03:14:00.000Z") {
  const f = phoneFiles(tanks, logs);
  return J({ format: "fish-room-backup", version: 1, exported, lists: { tanks: JSON.parse(f["fishroom/tanks.json"]), log: JSON.parse(f["fishroom/log.json"]), supplies: [], notes: [], deleted: [] } });
}

async function makeApp(o = {}) {
  const files = o.files || phoneFiles(o.tanks || 1, o.logs || 1);
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => (o.build || { number: 1 }) }; throw new Error("x"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  try { w.localStorage.setItem("fishroom/pref.tipsSeen", "1"); if (o.free) w.localStorage.setItem("fishroom/pref.previewFree", "1"); } catch (e) {}
  const plugin = "plugin" in o ? o.plugin : fakePlugin();
  const listeners = {};
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: `file:///${p}` }; }, async stat({ path: p }) { if (!(p in files)) throw new Error("no"); return {}; } },
      Share: {}, Browser: { async open() {}, async close() {} },
      App: { addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
      ...(plugin ? { SiphonBackup: plugin } : {}),
    },
  };
  w.ARC_DEVICE_DATES = true;
  const toasts = [];
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/billing.js", "app/www/drivebackup.js", "app/www/app.js"]) w.eval(read(f));
  // every toast the app shows, in order
  const tt = w.document.getElementById("toasttext");
  new w.MutationObserver(() => { if (tt.textContent) toasts.push(tt.textContent); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (o.photos) w.ARC.photos = o.photos;
  await tick(300);
  const $ = (id) => w.document.getElementById(id);
  const click = async (id, ms = 80) => { const el = typeof id === "string" ? $(id) : id; el.click(); await tick(ms); };
  const fire = async (ev) => { for (const fn of listeners[ev] || []) fn(); await tick(150); };
  return { w, $, plugin, files, toasts, click, fire, listeners };
}

function fakePhotos(list) {
  const restored = [];
  return { restored, list, available: () => true, count: async () => list.length, all: async () => list.slice(), restore: async (l) => { restored.push(...l); return l.length; }, lastRestore: { added: 0, tooBig: 0 } };
}
const PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";

module.exports = { FB, fakePlugin, makeApp, phoneFiles, backupText, fakePhotos, PHOTO, tick, read, J };
