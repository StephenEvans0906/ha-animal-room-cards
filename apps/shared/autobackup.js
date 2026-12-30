// The weekly Automatic Backup (free), shared by Corkbark and Leaflitter: Siphon's rules (app/www/app.js autoBackup) in one
// place. Once a week (app start or resume, the phone has data, the last copy 7+ days old) the app's data is written to
// auto-backup.json in the app's own folder (the backup file format, without photos). The copy it replaces is kept as
// auto-backup.prev.json (two generations): ".new" is written first, then the real file, then it is read back. A failed
// write goes in the app's problem notes and isn't tried again for a week. It never writes when the data looks damaged
// (the app says so: unsafe()) or every animal / colony is gone while the last copy had some. The Backup & Restore screen
// shows both copies with Restore, Restore Older and Share; a restore goes through the app's own Restore This Backup? sheet,
// so it keeps the copy from before the restore and offers Undo Restore.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AutoBackupKit = api;
})(typeof self !== "undefined" ? self : this, function () {
  const FILE = "auto-backup.json", PREV = "auto-backup.prev.json", WEEK = 7 * 86400000, DAY = 86400000;
  const pad = (n) => String(n).padStart(2, "0");
  // deps: backend {read(name), write(name, text)} (the app's own folder), format (the backup file's "format"), doc()
  // (async: the backup text to keep, no photos), count(parsed JSON) → how many main records it holds (animals / colonies),
  // main() → how many the phone has now, empty() → nothing worth keeping yet, unsafe() → the data looks damaged,
  // note(msg) (problem notes), now(), storage (localStorage, for the week's wait after a failed try), tryKey, slug (file
  // names: "corkbark-auto-backup-2026-12-24.json")
  function create(deps) {
    const be = deps.backend, now = deps.now || (() => Date.now()), note = deps.note || (() => {});
    const ls = deps.storage || null, TRY = deps.tryKey || "autoBackupTry";
    let busy = false, skipNoted = false;
    const getTry = () => { try { return Number(ls && ls.getItem(TRY)) || 0; } catch (e) { return 0; } };
    const setTry = (v) => { try { if (!ls) return; if (v) ls.setItem(TRY, String(v)); else ls.removeItem(TRY); } catch (e) { /* kept in memory only */ } };
    // latest: the main copy, or the ".new" copy written just before it if the main one was cut off mid-write; older: the one before
    async function stamp(which = "latest") {
      for (const f of which === "older" ? [PREV] : [FILE, `${FILE}.new`]) {
        try {
          const t = await be.read(f); const d = t ? JSON.parse(t) : null;
          const iso = d && (d.exported || d.made), ms = d && d.format === deps.format && d.lists && typeof d.lists === "object" && Array.isArray(d.lists.log) && Date.parse(iso);
          if (ms) return { at: ms, iso, text: t, main: deps.count(d), log: d.lists.log.length };
        } catch (e) { /* try the other copy */ }
      }
      return null;
    }
    const unsafe = (a) => !!(deps.unsafe && deps.unsafe()) || (!!a && a.main > 0 && !deps.main());
    // force: a copy whatever its age (not used by the apps yet; Siphon makes one before Update Required)
    // (a copy being made already: the same promise, so a caller can wait for it)
    let cur = null;
    function run(force) { if (!cur) cur = runNow(force).finally(() => { cur = null; }); return cur; }
    async function runNow(force) {
      if (busy) return false;
      busy = true;
      try {
        if (deps.empty()) return false;
        const a = await stamp(), t0 = now();
        if (!force && a && t0 - a.at < WEEK && a.at <= t0 + DAY) return false;
        if (unsafe(a)) { if (!skipNoted) { skipNoted = true; note("Automatic backup skipped: the phone's data looks damaged, so the last good copy was kept"); } return false; }
        const tried = getTry();
        if (!force && tried && t0 - tried < WEEK && tried <= t0) return false; // a failed try is not repeated for a week
        setTry(t0);
        try {
          const text = await deps.doc();
          if (unsafe(a)) throw new Error("the phone's data looks damaged");
          if (a) await be.write(PREV, a.text);
          await be.write(`${FILE}.new`, text); await be.write(FILE, text);
          if ((await be.read(FILE)) !== text) throw new Error("it didn't read back the same");
          setTry(0);
        } catch (e) { note(`Error: Automatic backup failed: ${(e && e.message) || e}`); return false; }
        return true;
      } finally { busy = false; }
    }
    // "corkbark-auto-backup-2026-12-24.json" (the day of the copy, local time)
    const shareName = (a) => { const d = new Date(a.at); return `${deps.slug || "app"}-auto-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`; };
    return { run, stamp, shareName, get busy() { return busy; } };
  }
  // "Tue, Dec 22 · 3:14 AM", as Siphon's Phone Data says it
  function when(ms) {
    const d = new Date(ms);
    if (!Number.isFinite(+ms) || isNaN(d)) return "";
    return `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  }
  return { create, when, FILE, PREV, WEEK };
});
