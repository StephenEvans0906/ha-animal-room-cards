// Cloud Backup (Siphon Pro): automatic backup to one backup file on Google Drive, or to a folder Android's picker offers.
// No Google Cloud project, no sign-in: Android's Storage Access Framework hands Siphon a lasting permission for that one
// file or folder, and the native plugin SiphonBackup (SiphonBackupPlugin.java) writes there. Google Drive's picker gives
// single files (Drive keeps each file's earlier versions); folders (on the phone, OneDrive, …) get dated copies.
//
// How it fits together:
// - The app "stages" a copy of the phone's data with the plugin (files/folder-backup/: latest.json, photos.json, meta.json,
//   written whole under the plugin's lock). latest.json is the Full Backup format (format "fish-room-backup", the lists),
//   photos.json the same format holding only the photos (one rolling copy, so 11 dated copies don't each carry every photo).
// - SiphonBackupCore.java copies the staged files into the folder with dated names (siphon-auto-2026-12-22-0314.json,
//   siphon-photos-…json), reads each one back to check it, and remembers what it copied. It runs when the app asks
//   (Back Up Now, after a burst of changes, on leaving the app) and every night from WorkManager, also with the app closed.
// - Rules live here (and are tested here): names, which copies to keep (7 daily + 4 weekly, 2 photo copies), when a
//   backup is due, what the status line says and when something is wrong (folder gone, permission lost, 2 failed runs,
//   nothing backed up for 3 days while the data changed). The app prunes old copies after each backup and on start.
// - Restore lists the copies (date, tanks, entries) and hands the chosen one to the app's own import preview, so it goes
//   through Replace Everything with its safety copy and Undo Last Import.
//
// Shared with Corkbark and Leaflitter (Cloud Backup in their Pro, copied by their build scripts): forApp(cfg) gives the
// same rules with that app's name, file names ("corkbark-auto-…json") and lists (cfg.data: what goes in a copy and how
// it's counted, see SIPHON_DATA below). Their native side is apps/shared/android/RoomBackup*.java, a port of Siphon's.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SiphonFolderBackup = api;
})(typeof self !== "undefined" ? self : this, function () {
  // Siphon's data: the four lists (tanks, log, supplies, deleted), plans and extras; counted as tanks / log entries / supplies
  const SIPHON_DATA = {
    // the lists worth backing up (deps.keep(name, items), optional: the app leaves the sample tank out)
    lists: (deps) => { const l = deps.store.lists, k = deps.keep || ((n, x) => x); return { tanks: k("tanks", l.tanks), log: k("log", l.log), supplies: l.supplies, notes: [], deleted: l.deleted }; },
    count: (lists) => ({ main: lists.tanks.length, log: lists.log.length, other: lists.supplies.length }),
    hashParts: (lists) => [lists.tanks, lists.log, lists.supplies, lists.deleted],
    empty: () => ({ tanks: [], log: [], supplies: [], notes: [], deleted: [] }),
    // a parsed copy (the app's parse(text)) → its counts
    parsed: (p) => ({ main: p.counts.tanks, log: p.counts.log, other: p.counts.supplies, photos: (p.photos || []).length, exported: p.exported }),
    // the photos part of a copy, and how a photo copy's photos join a lists copy on restore
    photoDoc: (list) => ({ photos: list }),
    addPhotos: (parsed, pp) => { if (!(pp && pp.ok && Array.isArray(pp.photos))) return false; parsed.photos = (parsed.photos || []).concat(pp.photos); return true; },
    plans: true,
  };
  const SIPHON = { prefix: "siphon", app: "Siphon", pro: "Siphon Pro", format: "fish-room-backup", version: 1, main: ["tank", "tanks"], where: "More → Backup & Restore", data: SIPHON_DATA };
  function make(CFG) {
  const C = { ...SIPHON, ...CFG, data: { ...SIPHON_DATA, ...((CFG && CFG.data) || {}) } };
  const D = C.data, APP = C.app, PRO = C.pro;
  const FORMAT = C.format;
  const LISTS_RE = new RegExp(`^${C.prefix}-auto-(\\d{4})-(\\d\\d)-(\\d\\d)-(\\d\\d)(\\d\\d)(\\d\\d)?\\.json$`);
  const PHOTOS_RE = new RegExp(`^${C.prefix}-photos-(\\d{4})-(\\d\\d)-(\\d\\d)-(\\d\\d)(\\d\\d)(\\d\\d)?\\.json$`);
  const KEEP_DAYS = 7, KEEP_WEEKS = 4, KEEP_PHOTOS = 2;
  const HOUR = 3600000, DAY = 86400000;
  const BURST_GAP = 3 * HOUR; // after changes, a copy is made when the newest one is at least this old
  const QUIET = 2 * 60000; // ... once the changes have stopped for this long
  const STALE = 3 * DAY; // nothing copied for this long while the data changed: ⚠️
  const PHOTO_REFRESH = 6 * HOUR; // photos are re-read at most this often when their number hasn't changed
  const pad = (n) => String(n).padStart(2, "0");

  // a file name of ours → { name, kind: "lists" | "photos", day: "YYYY-MM-DD", at (local time, ms), key (sorts by time) }
  function parseName(name) {
    const s = String(name == null ? "" : name);
    const m = LISTS_RE.exec(s) || PHOTOS_RE.exec(s);
    if (!m) return null;
    const [y, mo, d, h, mi, se] = [+m[1], +m[2], +m[3], +m[4], +m[5], m[6] == null ? 0 : +m[6]];
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || se > 59) return null;
    const at = new Date(y, mo - 1, d, h, mi, se).getTime();
    return { name: s, kind: LISTS_RE.test(s) ? "lists" : "photos", day: `${m[1]}-${m[2]}-${m[3]}`, at, key: `${m[1]}${m[2]}${m[3]}${m[4]}${m[5]}${m[6] || "00"}` };
  }
  // the name SiphonBackupCore.java gives a copy made at `t` (same pattern; seconds added only when the minute is taken)
  function nameFor(t, kind = "lists", seconds = false) {
    const d = new Date(t);
    return `${C.prefix}-${kind === "photos" ? "photos" : "auto"}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${seconds ? pad(d.getSeconds()) : ""}.json`;
  }
  // weeks start on Monday: the same number for every day of one Monday–Sunday week (1970-01-01 was a Thursday)
  function weekOf(day) {
    const [y, m, d] = String(day).split("-").map(Number);
    const days = Math.floor(Date.UTC(y, m - 1, d) / DAY);
    return Math.floor((days + 3) / 7);
  }
  // Which copies stay: the newest copy of each of the 7 newest days, then the newest copy of each of the 4 newest weeks
  // older than those, and the 2 newest photo copies. Files that aren't ours (other names) are never touched.
  function plan(names) {
    const all = (Array.isArray(names) ? names : []).map(parseName).filter(Boolean);
    const newest = (a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : a.name < b.name ? 1 : -1);
    const lists = all.filter((x) => x.kind === "lists").sort(newest);
    const photos = all.filter((x) => x.kind === "photos").sort(newest);
    const keep = new Set();
    const days = [];
    for (const x of lists) { if (days.length >= KEEP_DAYS && !days.includes(x.day)) break; if (!days.includes(x.day)) { days.push(x.day); keep.add(x.name); } }
    const weeks = [];
    for (const x of lists) {
      if (days.includes(x.day)) continue;
      const w = weekOf(x.day);
      if (weeks.includes(w)) continue;
      if (weeks.length >= KEEP_WEEKS) break;
      weeks.push(w); keep.add(x.name);
    }
    photos.slice(0, KEEP_PHOTOS).forEach((x) => keep.add(x.name));
    const ours = lists.concat(photos);
    return { keep: ours.filter((x) => keep.has(x.name)).map((x) => x.name), remove: ours.filter((x) => !keep.has(x.name)).map((x) => x.name) };
  }
  // where the folder lives, from the document provider's authority (Android's picker shows the same names)
  function providerName(authority, fallback) {
    const a = String(authority || "");
    if (/^com\.google\.android\.apps\.docs\.storage/.test(a)) return "Google Drive";
    if (a === "com.android.externalstorage.documents") return "This Phone";
    if (a === "com.android.providers.downloads.documents") return "Downloads";
    if (/onedrive|skydrive/i.test(a)) return "OneDrive";
    if (/dropbox/i.test(a)) return "Dropbox";
    if (/nextcloud/i.test(a)) return "Nextcloud";
    if (/^com\.android\.providers\.media/.test(a)) return "This Phone";
    return fallback || "Your Folder";
  }
  // "Tue, Dec 22 · 3:14 AM"
  function fmtWhen(ms) {
    const d = new Date(ms);
    if (!Number.isFinite(+ms) || isNaN(d)) return "";
    return `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  }
  const cleanErr = (e) => String((e && (e.message || e.errorMessage)) || e || "unknown error").replace(/[.\s]+$/, "").slice(0, 160);
  // the runs that did something (a run with nothing new to copy is "up to date", not a try)
  const tries = (runs) => (Array.isArray(runs) ? runs : []).filter((r) => r && !r.skipped);

  // What Phone Data shows, from the plugin's status. level: "none" (no plugin), "off" (nothing chosen), "pro" (chosen, but
  // automatic backup needs Siphon Pro), "hold" (the place holds another phone's backup: waiting for a restore or Back Up
  // Now), "ok", "note" (one try failed, or the data couldn't be got ready; the next may work), "warn" (needs the person).
  // extra.stageErr: why the app couldn't stage the latest data (shown, never silent)
  const cap1 = (t) => { const x = cleanErr(t); return x.charAt(0).toUpperCase() + x.slice(1); };
  // the failed tries that count: no good one since, and at least 2 hours apart (a night's retries count as one)
  function failedTries(runs) {
    const t = tries(runs), out = [];
    for (let i = t.length - 1; i >= 0 && out.length < 2; i--) {
      if (t[i].ok) break;
      if (!out.length || out[out.length - 1].at - t[i].at >= 2 * HOUR) out.push(t[i]);
    }
    return out;
  }
  function health(st, now = Date.now(), pro = true, extra = {}) {
    if (!st) return { level: "none", title: "", detail: "" };
    if (!st.uri) return { level: "off", title: "Cloud Backup Is Off", detail: "" };
    const file = st.kind === "file";
    const where = providerName(st.provider, st.name);
    const folder = st.name && st.name !== where ? `${where} · ${st.name}` : where;
    const local = where === "This Phone" || where === "Downloads";
    const good = st.lastGood && Number.isFinite(+st.lastGood.at) ? st.lastGood : null;
    const last = good ? `Last Backup: ${fmtWhen(good.at)} · ${where}` : "No Backup Yet";
    const base = { folder, where, file, local };
    if (!pro) return { ...base, level: "pro", title: "Cloud Backup Is Paused", detail: `${good ? `${last}. ` : ""}Backing up to ${folder} comes with ${PRO}. Restoring from it stays free.` };
    if (st.access === false) return { ...base, level: "warn", title: `⚠️ ${APP} Can't Reach The Backup ${file ? "File" : "Folder"}`, detail: `Android no longer lets ${APP} write to ${folder}. Choose it again; the backups already there are safe.`, problem: "access", toast: `⚠️ Cloud Backup Stopped: ${APP} lost access to the backup ${file ? "file" : "folder"}. Choose it again in ${C.where}` };
    if (st.exists === false) return { ...base, level: "warn", title: `⚠️ The Backup ${file ? "File" : "Folder"} Is Gone`, detail: `${folder} was moved or deleted. Choose a place again.${good ? ` Last backup: ${fmtWhen(good.at)}.` : ""}`, problem: "gone", toast: `⚠️ Cloud Backup Stopped: The backup ${file ? "file" : "folder"} is gone. Choose another in ${C.where}` };
    if (st.hold) return { ...base, level: "hold", title: `Waiting: This ${file ? "File" : "Folder"} Has A Backup From Another Phone`, detail: `Restore from it below, or tap Back Up Now to start backing up this phone there${file ? " (this replaces what the file holds now)" : ""}. Nothing is written until then.` };
    const f = failedTries(st.runs);
    const t = tries(st.runs);
    const lastErr = t.length && !t[t.length - 1].ok ? cap1(t[t.length - 1].error) : "";
    if (f.length >= 2) return { ...base, level: "warn", title: "⚠️ The Last 2 Backups Failed", detail: `${lastErr}.${good ? ` ${last}.` : " Nothing has been backed up yet."} Tap Back Up Now to try again, or choose another place.`, problem: "failed", toast: `⚠️ The Last 2 Cloud Backups Failed: ${lastErr}` };
    const changed = !!(st.staged && st.staged.hash && st.staged.hash !== st.lastHash);
    if (good && (changed || extra.stageErr) && now - good.at > STALE) {
      const days = Math.floor((now - good.at) / DAY);
      return { ...base, level: "warn", title: `⚠️ No Backup For ${days} Days`, detail: `${last}. ${extra.stageErr ? `${cap1(extra.stageErr)}.` : "Your changes since then aren't backed up yet."} Tap Back Up Now.`, problem: "stale", toast: `⚠️ No Cloud Backup For ${days} Days: Tap Back Up Now In ${C.where}` };
    }
    if (extra.stageErr) return { ...base, level: "note", title: last, detail: `Your newest changes aren't backed up yet: ${cleanErr(extra.stageErr)}.` };
    if (lastErr) return { ...base, level: "note", title: last, detail: `The last try didn't work (${lastErr}). ${APP} tries again tonight, or tap Back Up Now.` };
    const upToDate = good && !changed;
    const how = file ? `${folder} · Every Night And After Changes${upToDate ? " · Up To Date" : ""}` : `${folder} · Every Night And After Changes · Keeps 11 Copies${upToDate ? " · Up To Date" : ""}`;
    return { ...base, level: "ok", title: last, detail: local ? `${how}. These copies are on this phone only: choose Google Drive to be safe if the phone is lost.` : how };
  }

  // ---- the controller the app uses (everything async goes through the plugin; tests pass a fake) ----
  // deps: plugin (SiphonBackup), store (FishStore.Store), hashText, photos() (ARC.photos or null), isPro(), unsafe() (the
  // phone's data looks damaged: never stage it over a good copy), now(), note(msg) (problems log), onStatus(status)
  function create(deps) {
    const P = deps.plugin, now = deps.now || (() => Date.now()), note = deps.note || (() => {});
    const onStatus = deps.onStatus || (() => {});
    const isPro = deps.isPro || (() => false), unsafe = deps.unsafe || (() => false);
    const hashText = deps.hashText;
    let status = null, statusErr = "", dirty = false, quietTimer = null, stageTimer = null, busy = null, details = {};
    let photoMeta = null, photoList = null, stageErr = "", stageChain = Promise.resolve();
    const set = (s) => { if (s && typeof s === "object") { status = s; statusErr = ""; onStatus(status); } return status; };
    // (deps.keep(name, items), optional: the items worth backing up; the app leaves the sample tank out)
    const listsOf = () => D.lists(deps);
    // (deps.extra(), optional: more of the phone's data for the backup, e.g. {sitter}: the Pet Sitter Sheet's settings)
    const more = () => { try { const x = deps.extra && deps.extra(); return x && typeof x === "object" ? x : null; } catch (e) { return null; } };
    // (the Stocking Planner's plans ride along, app only: window.ARC.PLANS; not in a photos-only part)
    const plansNow = () => { if (!D.plans) return []; try { const P = typeof window !== "undefined" && window.ARC && window.ARC.PLANS; return P ? P.all() : []; } catch (e) { return []; } };
    // this phone's own mark on each copy, and when it last took the file over (Back Up Now, a restore from it): a single
    // file another phone wrote since then is never written over by an automatic run (Duet E16 #1: two phones on one
    // Drive file overwrote each other without a word). (deps.storage, optional: tests)
    const mem = {}, LS = deps.storage || (typeof localStorage !== "undefined" ? localStorage : { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } });
    const lsGet = (k) => { try { return LS.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { LS.setItem(k, v); } catch (e) { /* kept for this run only */ } };
    const PHONE_K = `${C.prefix}.backup.phone`, TOOK_K = `${C.prefix}.backup.took`;
    function phoneId() { let id = lsGet(PHONE_K); if (!id) { id = `p${Math.random().toString(36).slice(2, 10)}${now().toString(36)}`; lsSet(PHONE_K, id); } return id; }
    const tookFile = () => lsSet(TOOK_K, String(now()));
    const docOf = (lists, extra) => { const pl = extra && extra.photosOnly ? [] : plansNow(); return JSON.stringify({ format: FORMAT, version: C.version, exported: new Date(now()).toISOString(), app: APP, auto: true, phone: phoneId(), ...(extra || {}), ...(pl.length ? { plans: pl } : {}), lists }, null, 2); };
    // the single file holds a copy another phone made after this phone's last backup (or its taking the file over)
    async function otherPhoneWrote() {
      let d = null;
      try { const r = await P.read({ name: (status && status.name) || "" }); const t = String((r && r.text) || ""); d = t ? JSON.parse(t) : null; } catch (e) { return false; } // (can't tell: as before)
      if (!d || typeof d !== "object" || !d.phone || d.phone === phoneId()) return false; // (an older build's copy has no mark)
      const at = Date.parse(d.exported || ""), mine = Math.max(+((status && status.lastGood && status.lastGood.at) || 0), +(lsGet(TOOK_K) || 0));
      return Number.isFinite(at) && at >= mine; // (the same moment counts: two clocks can agree to the second)
    }
    const isFile = () => !!(status && status.kind === "file");
    const held = () => !!(status && status.hold);

    async function refresh() {
      try { return set(await P.status()); } catch (e) { statusErr = cleanErr(e); note(`Error: Couldn't read the backup status: ${statusErr}`); onStatus(status); return status; }
    }
    // photos: re-read when their number changed, when asked (Back Up Now), or every few hours. Returns the new meta and
    // list without keeping them: stage() keeps them only once the plugin has the copy (else the next stage resends them)
    async function photoPart(force) {
      const ph = deps.photos && deps.photos();
      if (!ph || !ph.available || !ph.available()) return { hash: "none", n: 0, list: [], fresh: false };
      const n = await ph.count();
      if (!force && photoMeta && photoList && photoMeta.n === n && now() - photoMeta.at < PHOTO_REFRESH) return { ...photoMeta, list: photoList, fresh: false };
      const list = n ? (await ph.all()).map((x) => (ph.out ? ph.out(x) : { key: x.key, at: x.at, data: x.data })) : [];
      const hash = list.length ? hashText(list.map((x) => `${x.key}|${x.at}|${x.data.length}`).join(",")) : "none";
      return { hash, n: list.length, at: now(), list, fresh: !photoMeta || photoMeta.hash !== hash || !!force };
    }
    // writes the staged copy (what the next backup copies). One at a time. Never stages data that loaded damaged, an
    // empty phone, or a phone whose tanks all went while the last staged copy had some (unless forced by Back Up Now).
    // Returns true when the staged copy is this phone's current data.
    function stage(force = false) {
      const p = stageChain.then(() => stageNow(force));
      stageChain = p.catch(() => {});
      return p;
    }
    async function stageNow(force) {
      if (!status || !status.uri) return false;
      const lists = listsOf(), cn = D.count(lists);
      const empty = !cn.main && !cn.log && !cn.other;
      if (empty) { stageErr = ""; return false; }
      if (unsafe()) { stageErr = "the phone's data looks damaged, so the last good backup was kept"; return false; }
      const hadN = status.staged ? Number(status.staged.main != null ? status.staged.main : status.staged.tanks) : 0;
      if (!force && hadN > 0 && !cn.main) { stageErr = `this phone has no ${C.main[1]} now, while the last backup had ${hadN}: tap Back Up Now if that's right`; return false; }
      const ex = more();
      const listsHash = hashText(JSON.stringify(D.hashParts(lists).concat(plansNow().length ? [plansNow()] : [], ex ? [ex] : [])));
      let ph;
      try { ph = await photoPart(force); }
      catch (e) { stageErr = `the photos couldn't be read: ${cleanErr(e)}`; note(`Error: Backup couldn't read the photos: ${cleanErr(e)}`); throw e; }
      const file = isFile();
      // one file holds lists and photos together, so its fingerprint covers both
      const hash = file ? hashText(`${listsHash}|${ph.hash}`) : listsHash;
      if (!force && status.staged && status.staged.hash === hash && status.staged.photosHash === ph.hash && !stageErr) return true;
      const meta = { hash, photosHash: ph.hash, photos: ph.n, at: now(), tanks: cn.main, log: cn.log, supplies: cn.other, ...(C.prefix === "siphon" ? {} : { main: cn.main, other: cn.other }), kind: file ? "file" : "tree" };
      const arg = { meta: JSON.stringify(meta), lists: file ? docOf(lists, { ...(ex || {}), ...(ph.list.length ? D.photoDoc(ph.list) : {}) }) : docOf(lists, ex) };
      if (!file && ph.fresh && ph.list.length) arg.photos = docOf(D.empty(), { photosOnly: true, ...D.photoDoc(ph.list) });
      try { await P.stage(arg); }
      catch (e) { stageErr = `couldn't get the data ready: ${cleanErr(e)}`; note(`Error: Backup couldn't stage the data: ${cleanErr(e)}`); throw e; }
      photoMeta = { hash: ph.hash, n: ph.n, at: ph.at || now() }; photoList = ph.list;
      status = { ...status, staged: meta };
      stageErr = "";
      return true;
    }
    // one backup: stage, copy (the plugin skips it when nothing changed, unless forced), then tidy this phone's old copies
    function run(by = "app", force = false) {
      if (busy) return busy;
      busy = (async () => {
        try {
          await refresh();
          if (!status || !status.uri) return { ok: false, error: statusErr || "no backup place is chosen" };
          if (!isPro()) return { ok: false, error: `cloud backup comes with ${PRO}`, pro: true };
          if (!force && held()) return { ok: false, held: true, error: "waiting: restore from it or tap Back Up Now" };
          let staged = false;
          try { staged = await stage(force); } catch (e) { return { ok: false, error: stageErr || `couldn't get the data ready: ${cleanErr(e)}` }; }
          // nothing current to copy: never copy an older staged copy and call it done
          if (!staged) return { ok: false, nothing: true, error: stageErr || "there's nothing on this phone to back up yet" };
          // (Back Up Now waits too, once: the place is then held, and Back Up Now again replaces the file, as the hold says)
          if (isFile() && !held() && await otherPhoneWrote()) {
            await hold(); note("Cloud backup waits: another phone backed up to this file since this phone's last backup");
            return { ok: false, held: true, other: true, error: "another phone backed up to this file since this phone's last backup: restore from it, or tap Back Up Now to replace it with this phone's data" };
          }
          let r;
          try { r = await P.backupNow({ by, force: !!force }); } catch (e) { r = { ok: false, error: cleanErr(e) }; }
          dirty = false;
          await refresh(); // (knows the copy just made, so it counts as this phone's newest)
          if (r && r.ok && isFile()) tookFile();
          if (r && r.ok) await prune().catch((e) => note(`Error: Backup couldn't remove old copies: ${cleanErr(e)}`));
          else note(`Error: Cloud backup failed: ${cleanErr(r && r.error)}`);
          return r || { ok: false, error: "no answer" };
        } finally { busy = null; }
      })();
      return busy;
    }
    // removes the copies this phone made that the plan doesn't keep: never another phone's copy, never another file,
    // never when the folder can't be listed, and never in single-file mode
    async function prune() {
      if (!status || !status.uri || isFile()) return 0;
      const mine = new Set(Array.isArray(status.mine) ? status.mine : []);
      if (!mine.size) return 0;
      const files = ((await P.list()) || {}).files || [];
      const p = plan(files.map((f) => f && f.name).filter((n) => mine.has(n)));
      if (!p.keep.length) return 0;
      let n = 0;
      for (const name of p.remove) { try { await P.remove({ name }); n++; delete details[name]; } catch (e) { note(`Error: Backup couldn't remove ${name}: ${cleanErr(e)}`); } }
      return n;
    }
    const canRun = () => !!(status && status.uri && isPro() && !held());
    // a change was saved on the phone: stage it a moment later; after a burst (quiet for 2 minutes), copy it when the
    // newest copy is 3+ hours old (otherwise tonight's run takes it)
    function changed() {
      dirty = true;
      if (!canRun()) return;
      clearTimeout(stageTimer); stageTimer = setTimeout(() => { stage().catch(() => {}); }, isFile() ? 15000 : 5000);
      clearTimeout(quietTimer); quietTimer = setTimeout(() => { if (due()) run("app").catch(() => {}); }, QUIET);
    }
    const due = () => { const g = status && status.lastGood; return !g || !Number.isFinite(+g.at) || now() - g.at >= BURST_GAP; };
    // leaving the app (Android may stop it soon): stage now, and copy if changes are waiting and the newest copy is old
    async function paused() {
      if (!canRun()) return null;
      clearTimeout(stageTimer); clearTimeout(quietTimer);
      try { await stage(); } catch (e) { return null; }
      if (dirty && due()) return run("app");
      return null;
    }
    // app start / resume: read the status, keep the native side's Pro flag in step (the nightly job runs only for Pro),
    // tidy this phone's old copies, and back up when the newest copy is over a day old and something changed
    async function start() {
      await refresh();
      if (!status) return health(status, now(), !!isPro());
      const pro = !!isPro();
      if (status.uri && status.pro !== pro) { try { set(await P.configure({ pro })); } catch (e) { note(`Error: Couldn't set the nightly backup: ${cleanErr(e)}`); } }
      const h = health(status, now(), pro);
      if (!status.uri || !pro || held() || h.problem === "access" || h.problem === "gone") return h;
      try { await stage(); } catch (e) {}
      const g = status.lastGood;
      if (!g || now() - g.at >= DAY) { if (status.staged && status.lastHash !== status.staged.hash && !stageErr) await run("app"); }
      else await prune().catch(() => {});
      return health(status, now(), pro, { stageErr });
    }
    // the copies there, newest first, each { name, at, when, mine }: dated copies in a folder, the one file in file mode
    async function copies() {
      const files = ((await P.list()) || {}).files || [];
      const mine = new Set((status && status.mine) || []);
      if (isFile()) return files.slice(0, 1).map((f) => { const at = (status.lastGood && status.lastGood.at) || f.modified || null; return { name: f.name, at, when: at ? fmtWhen(at) : "", file: true, mine: !!(status.lastGood) }; });
      return files.map((f) => parseName(f && f.name)).filter((x) => x && x.kind === "lists").sort((a, b) => (a.key < b.key ? 1 : -1)).map((x) => ({ name: x.name, at: x.at, when: fmtWhen(x.at), mine: mine.has(x.name) }));
    }
    // reads one copy: { ok, tanks, log, supplies, exported } (cached by name; a damaged copy says so)
    async function detail(name, parse) {
      if (details[name] && !isFile()) return details[name];
      let d;
      try {
        const r = await P.read({ name });
        const parsed = parse(String((r && r.text) || ""));
        const c = parsed && parsed.ok ? D.parsed(parsed) : null;
        // (when it was made: the copy's own "exported", a UTC time, also for an app whose parse leaves it out)
        const txt = String((r && r.text) || ""), ex = c && (c.exported || ((/"exported"\s*:\s*"([^"]{10,40})"/.exec(txt.slice(0, 4000)) || [])[1]) || null);
        d = c ? { ok: true, tanks: c.main, log: c.log, supplies: c.other, main: c.main, other: c.other, photos: c.photos, exported: ex } : { ok: false, error: (parsed && parsed.error) || "it couldn't be read" };
      } catch (e) { d = { ok: false, error: cleanErr(e) }; }
      details[name] = d;
      return d;
    }
    // a copy ready for the app's import preview. A folder copy gets the photos of the newest readable photo copy
    // (restoring photos only adds, so a newer photo copy never takes anything away); a single file has its own.
    async function load(name, parse) {
      const r = await P.read({ name });
      const parsed = parse(String((r && r.text) || ""));
      if (!parsed || !parsed.ok) return parsed || { ok: false, error: "That copy couldn't be read" };
      parsed.photoNote = "";
      if (!isFile()) {
        const files = ((await P.list()) || {}).files || [];
        const ph = files.map((f) => parseName(f && f.name)).filter((x) => x && x.kind === "photos").sort((a, b) => (a.key < b.key ? 1 : -1));
        let bad = 0;
        for (const x of ph) {
          let pp = null;
          try { const t = await P.read({ name: x.name }); pp = parse(String((t && t.text) || "")); } catch (e) { pp = null; }
          if (D.addPhotos(parsed, pp)) break;
          bad++;
        }
        if (bad && bad === ph.length) parsed.photoNote = `⚠️ The photo copy couldn't be read. You can still restore your ${C.main[1]} and log.`;
        else if (bad) parsed.photoNote = "⚠️ The newest photo copy couldn't be read, so an older one is used.";
      }
      parsed.folderCopy = { name, at: (parseName(name) || {}).at || null, file: isFile() };
      return parsed;
    }
    // kind: "tree" (a folder), "file" (make a new backup file), "existing" (a backup file that's there).
    // hold: the place may hold another phone's backup (picked to restore from): the automatic runs wait
    async function choose(kind = "tree", opts = {}) {
      const hold = !!opts.hold;
      const r = kind === "tree" ? await P.pickFolder({ hold }) : await P.pickFile({ existing: kind === "existing", hold });
      details = {};
      await refresh();
      if (status && status.uri && isPro() && status.pro !== true) { try { set(await P.configure({ pro: true })); } catch (e) {} }
      return r;
    }
    // the place's backup was restored (or this phone now goes there): automatic runs may write again
    async function release() { tookFile(); if (!held()) return status; try { return set(await P.configure({ hold: false })); } catch (e) { note(`Error: ${cleanErr(e)}`); return status; } }
    async function hold() { try { return set(await P.configure({ hold: true })); } catch (e) { note(`Error: ${cleanErr(e)}`); return status; } }
    async function forget() { const r = await P.forget(); details = {}; await refresh(); return r; }
    // the copies in the order they were made, once each has been read: by the UTC time inside each copy, never by its
    // file name, which is the writing phone's local time (a phone in another time zone put an older copy on top: Duet
    // E16 #2); each copy's time is shown in this phone's own. Unread or damaged copies leave the name order as it is.
    function byMade(items, details) {
      const ms = (x) => { const d = details && details[x.name], t = d && d.ok && d.exported ? Date.parse(d.exported) : NaN; return Number.isFinite(t) ? t : null; };
      if (!Array.isArray(items) || items.length < 2 || items.some((x) => x.file || ms(x) == null)) return items;
      return items.map((x) => ({ ...x, at: ms(x), when: fmtWhen(ms(x)) })).sort((a, b) => b.at - a.at || (a.name < b.name ? 1 : -1));
    }
    return {
      refresh, stage, run, prune, changed, paused, start, copies, detail, load, choose, forget, release, hold, byMade,
      get status() { return status; }, get dirty() { return dirty; }, get statusErr() { return statusErr; }, get stageErr() { return stageErr; },
      health: () => health(status, now(), !!isPro(), { stageErr }),
    };
  }

  return { create, plan, parseName, nameFor, weekOf, providerName, fmtWhen, health, failedTries, KEEP_DAYS, KEEP_WEEKS, KEEP_PHOTOS, BURST_GAP, QUIET, STALE, LISTS_RE, PHOTOS_RE, cfg: C };
  }
  const api = make({});
  api.forApp = make; // (Corkbark, Leaflitter)
  return api;
});
