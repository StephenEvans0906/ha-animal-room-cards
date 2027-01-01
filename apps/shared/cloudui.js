// Cloud Backup's card for Corkbark and Leaflitter (their Pro): Siphon's Phone Data card (app/www/app.js fbShow / fbChoose /
// fbNow / fbList / fbPickCopy) with the same steps, words and restore flow, drawn as an HTML string so each app puts it in
// its own screen (Corkbark: Backup & Restore; Leaflitter: More → Cloud Backup). The rules are Siphon's drivebackup.js
// (SiphonFolderBackup.forApp: names, which copies stay, when it runs, what's wrong); the copying is the native plugin
// RoomBackup (apps/shared/android/roombackup.js makes it from Siphon's Java). No plugin (iPhone, a browser): no card.
// Restoring is free: the chosen copy opens the app's own Restore This Backup? sheet, which keeps the copy from before the
// restore and offers Undo Restore; once restored, the place's hold ends (a new phone never writes over the old phone's
// backup before that, or before Back Up Now).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CloudBackupUI = api;
})(typeof self !== "undefined" ? self : this, function () {
  // FNV-1a over the text, as a short fingerprint (what changed since the last copy)
  function hashText(t) { let h = 0x811c9dc5; const s = String(t); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + "-" + s.length.toString(36); }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  // a backup the app's own reader turned down says why (E10 #5): from a newer version (update first), or damaged / cut off;
  // only a file that isn't this app's backup at all is "not a backup". Shared with Siphon's copy in app/www/app.js.
  const newer = (d) => !!(d && /newer version/i.test(String(d.error || "")));
  const cut = (d) => !!(d && (d.damaged || /damaged|cut off/i.test(String(d.error || ""))));
  const whyNot = (d, file) => newer(d) ? "⚠️ From A Newer Version: Update The App First" : `⚠️ Damaged: Can't Be Restored.${file ? "" : " Try An Older Copy."}`;
  const notBackup = (d, app) => newer(d) ? "⚠️ This Backup Is From A Newer Version: Update The App First, Then Restore It" : cut(d) ? "⚠️ This Backup File Is Damaged Or Cut Off, So It Wasn't Used: Pick Another Copy" : `⚠️ That File Isn't A ${app} Backup, So It Wasn't Used: Pick Another, Or Tap Back Up To Google Drive`;
  // deps: plugin (RoomBackup), kit (SiphonFolderBackup.forApp(...)), app, pro (names), words: {main: ["Animal", "Animals"],
  // mainLower: "animals"}, folderDeps (what kit.create needs besides the plugin: store / lists, photos, extra, keep, unsafe,
  // note, isPro), parse(text) (the app's backup reader, empty copies allowed), isEmpty(parsed), openRestore(parsed, label),
  // openPro(), toast(msg, ms), redraw() (draw the card again), cls: {pri, sec, row} (the app's button classes)
  function create(deps) {
    const P = deps.plugin, K = deps.kit, APP = deps.app, PRO = deps.pro, Wd = deps.words;
    const cls = { pri: "btn primary", sec: "btn", row: "cbk-row", ...(deps.cls || {}) };
    const toast = deps.toast || (() => {}), redraw = deps.redraw || (() => {});
    const folder = K.create({ plugin: P, hashText, onStatus: () => redraw(), ...deps.folderDeps });
    const ui = { picking: false, choosing: false, busy: false, offArmed: -Infinity, offTimer: null, list: null, warned: "" };
    const icon = { off: "☁️", pro: "⭐", ok: "✅", note: "⏳", warn: "⚠️", hold: "⏸️" };
    const err = (e) => { const t = String((e && (e.message || e.errorMessage)) || e || "unknown error").replace(/^Couldn't [^:]+: /, "").replace(/[.\s]+$/, ""); return t.charAt(0).toUpperCase() + t.slice(1); };
    const cancelled = (e) => /cancel/i.test(String((e && (e.code || e.message)) || e));
    const isPro = () => !!(deps.folderDeps && deps.folderDeps.isPro && deps.folderDeps.isPro());
    const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    const counts = (m) => `${plural(Number(m.main != null ? m.main : m.tanks) || 0, Wd.main[0], Wd.main[1])} · ${plural(Number(m.log) || 0, "Log Entry", "Log Entries")}${m.photos ? ` · ${plural(Number(m.photos), "Photo")}` : ""}`;
    const b = (attrs, text, c) => `<button type="button" class="${c || cls.sec}" ${attrs}>${esc(text)}</button>`;
    function listHtml() {
      const L = ui.list; if (!L) return "";
      const where = `<div class="cbk-lhead">Where is your backup?</div>`;
      const pick = `<div class="${cls.row}">${b('data-cb="rfile"', "📄 Backup File")}${b('data-cb="rfolder"', "📁 Backup Folder")}</div>${b('data-cb="lclose"', "Close")}`;
      const other = `${b('data-cb="other"', "📁 Choose Another Place")}${b('data-cb="lclose"', "Close")}`;
      const place = esc(folder.health().folder || "The Backup");
      if (L.mode === "where") return `<div class="cbk-list">${where}<div class="muted small">Pick the backup file (for Google Drive, usually “${esc(APP)} Backup.json”) or the folder your old phone backed up to.</div>${pick}</div>`;
      if (L.mode === "other") return `<div class="cbk-list">${where}${pick}</div>`;
      if (L.mode === "reading") return `<div class="cbk-list"><div class="muted small" role="status">Reading ${place}…</div></div>`;
      if (L.mode === "error") return `<div class="cbk-list"><div class="warn">⚠️ Couldn't Read ${place}: ${esc(L.msg)}.</div>${other}</div>`;
      if (L.mode === "none") return `<div class="cbk-list"><div class="muted">No ${esc(APP)} backups in ${esc(folder.health().folder || "this folder")} yet. Choose the place your old phone backed up to.</div>${other}</div>`;
      const n = L.items.length;
      return `<div class="cbk-list"><div class="cbk-lhead">${n > 1 ? "Choose A Copy To Restore" : "Restore This Backup"}</div>${L.items.map((x, i) => {
        const d = L.details[x.name];
        const sub = L.opening === x.name ? "Opening…" : !d ? "Reading…" : d.ok ? counts({ main: d.main, log: d.log, photos: d.photos }) : whyNot(d, folder.health().file);
        return `<button type="button" class="${cls.sec} cbk-copy" data-cb="copy" data-name="${esc(x.name)}" aria-describedby="cbd${i}" ${d && !d.ok ? "disabled" : ""}><span class="cw">${esc(x.when || (d && d.exported ? K.fmtWhen(Date.parse(d.exported)) : x.name))}${i === 0 && n > 1 ? ` <span class="pill">Newest</span>` : ""}${x.mine ? "" : ` <span class="pill dim">Another Phone</span>`}</span><span class="muted small" id="cbd${i}">${esc(sub)}</span></button>`;
      }).join("")}${other}</div>`;
    }
    function html() {
      const st = folder.status, h = folder.health(), pro = isPro(), has = !!(st && st.uri);
      const lvl = !st && folder.statusErr ? "warn" : st ? h.level : "off";
      const title = !st ? (folder.statusErr ? "Couldn't Check Cloud Backup" : "Checking…") : !has ? (pro ? "Cloud Backup Is Off" : `Cloud Backup Comes With ${PRO}`) : h.title.replace(/^⚠️\s*/, "");
      const detail = !st ? (folder.statusErr ? `${err(folder.statusErr)}. Close ${APP} and open it again.` : "")
        : !has ? `Every night and after changes, ${APP} backs up your ${Wd.mainLower}, log and photos to Google Drive (or a folder you choose). A new phone restores from it.${pro ? "" : " Restoring from a backup is free."}` : h.detail;
      const picking = pro && (!has || ui.picking);
      const lost = h.problem === "access" || h.problem === "gone";
      const off = nowMs() - ui.offArmed <= 5000 ? (pro ? "Tap Again To Turn Off" : "Tap Again To Forget") : pro ? "Turn Off Cloud Backup" : `Forget This ${h.file ? "File" : "Folder"}`;
      return `<div class="card cbk" id="cbk" data-level="${lvl}"><div class="cbk-head"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Cloud Backup</div>${pro ? "" : `<span class="pill">⭐ Pro</span>`}</div>`
        + `<div class="cbk-box" role="status" aria-live="polite"><div class="cbk-icon" aria-hidden="true">${icon[lvl] || "☁️"}</div><div class="cbk-txt"><div class="cbk-title">${esc(title)}</div><div class="muted small">${esc(detail)}</div></div></div>`
        + (picking ? `${b('data-cb="drive"', "☁️ Back Up To Google Drive", cls.pri)}<div class="${cls.row}">${b('data-cb="exist"', "📄 Existing File")}${b('data-cb="folder"', "📁 A Folder")}</div>${has ? b('data-cb="pickcancel"', "Cancel") : ""}` : "")
        + (pro ? "" : b('data-cb="pro"', `⭐ Turn On With ${PRO}`, cls.pri))
        + (pro && has && !ui.picking ? `<div class="${cls.row}">${b(`data-cb="now" ${ui.busy ? "disabled" : ""}`, ui.busy ? "☁️ Backing Up…" : "☁️ Back Up Now")}${b('data-cb="change"', lost ? "📁 Choose Again" : "📁 Change Place", lost ? cls.pri : cls.sec)}</div>` : "")
        + b('data-cb="restore"', has ? (h.file ? "↩️ Restore From Backup File" : "↩️ Restore From Backup Folder") : "↩️ Restore From A Backup")
        + listHtml()
        + (has ? b('data-cb="off" aria-live="polite"', off) : "") + `</div>`;
    }
    // kind: "file" (make a backup file: Google Drive is in Android's "save as"), "existing", "tree"; then "restore": held
    async function choose(kind, then) {
      if (ui.choosing) return false;
      ui.choosing = true;
      try {
        const restore = then === "restore";
        await folder.choose(kind, { hold: restore || kind === "existing" });
        ui.picking = false;
        const h = folder.health();
        if (kind === "existing") {
          let d = null; try { d = await folder.detail(folder.status.name, deps.parse); } catch (e) { d = null; }
          const text = d && d.ok ? null : await P.read({ name: "" }).then((r) => String((r && r.text) || "").trim(), () => "?");
          if (d && d.ok && d.main + d.log + (d.other || 0) > 0) {
            if (restore) return true;
            toast(`⏸️ ${h.folder}: A backup with ${plural(d.main, Wd.main[0].toLowerCase(), Wd.main[1].toLowerCase())} and ${plural(d.log, "log entry", "log entries")}. Restore it, or tap Back Up Now to replace it`, 9000);
            return true;
          }
          if (text) { await folder.forget().catch(() => {}); toast(notBackup(d, APP)); return false; }
          await folder.release();
        }
        if (restore) return true;
        if (!isPro()) { toast(`✅ Chosen: ${h.folder || "Your Folder"}`); return true; }
        toast(`✅ Backing Up To ${h.folder || "Your Folder"}…`);
        await now();
        return true;
      } catch (e) {
        if (cancelled(e)) toast("Nothing Chosen: Nothing Changed");
        else toast(`⚠️ Couldn't Use That ${kind === "tree" ? "Folder" : "File"}: ${err(e)}`);
        return false;
      } finally { ui.choosing = false; redraw(); }
    }
    async function now() {
      if (ui.busy) return; ui.busy = true; redraw();
      try {
        const r = await folder.run("app", true);
        const h = folder.health(), m = (folder.status && folder.status.staged) || {};
        if (r && r.ok) toast(`✅ Backed Up To ${h.where || "Your Folder"}: ${counts(m)}`);
        else if (r && r.other) toast("⏸️ Another Phone Backed Up To This File Since This Phone's Last Backup: Restore From It, Or Tap Back Up Now Again To Replace It With This Phone's Data", 10000);
        else toast(`⚠️ Backup Didn't Work: ${err(r && r.error)}${r && r.nothing ? "" : `. Nothing On This Phone Was Lost`}`, 8000);
      } catch (e) { toast(`⚠️ Backup Didn't Work: ${err(e)}`); }
      finally { ui.busy = false; redraw(); }
    }
    // Restore: nothing chosen yet → "Where is your backup?"; else the copies there, newest first; one opens the restore sheet
    async function list() {
      if (ui.list) { ui.list = null; redraw(); return; }
      if (!(folder.status && folder.status.uri)) { ui.list = { mode: "where" }; redraw(); return; }
      ui.list = { mode: "reading" }; redraw();
      let items;
      try { items = await folder.copies(); }
      catch (e) { ui.list = { mode: "error", msg: err(e) }; redraw(); toast(`⚠️ Couldn't Read The Backup: ${err(e)}`); return; }
      if (!items.length) { ui.list = { mode: "none" }; redraw(); return; }
      const L = ui.list = { mode: "copies", items, details: {} }; redraw();
      for (const x of items) { const d = await folder.detail(x.name, deps.parse); if (ui.list !== L) return; L.details[x.name] = d; redraw(); }
      if (folder.byMade) { L.items = folder.byMade(L.items, L.details); redraw(); } // (Newest: the one made last, E16 #2)
    }
    async function pickCopy(name) {
      const L = ui.list; if (!L || L.mode !== "copies" || L.opening) return;
      L.opening = name; redraw();
      try {
        const parsed = await folder.load(name, deps.parse);
        if (!parsed || !parsed.ok) throw new Error((parsed && parsed.error) || "it couldn't be read");
        if (deps.isEmpty(parsed)) throw new Error("that copy has nothing in it");
        ui.list = null; redraw();
        const h = folder.health(), c = parsed.folderCopy || {};
        const label = `From the backup ${c.file ? "file" : "folder"} (${h.where || "Your Folder"})${c.at ? ` · ${K.fmtWhen(c.at)}` : ""}.${parsed.photoNote ? ` ${parsed.photoNote}` : ""}`;
        deps.openRestore(parsed, label);
      } catch (e) { L.opening = null; redraw(); toast(`⚠️ Couldn't Read That Copy: ${err(e)}`); }
    }
    async function offTap() {
      const pro = isPro(), file = folder.health().file;
      if (nowMs() - ui.offArmed > 5000) { ui.offArmed = nowMs(); clearTimeout(ui.offTimer); ui.offTimer = setTimeout(() => { ui.offArmed = -Infinity; redraw(); }, 5000); redraw(); return; }
      if (nowMs() - ui.offArmed < 500) return; // a double tap is not the confirmation
      ui.offArmed = -Infinity; clearTimeout(ui.offTimer);
      try { await folder.forget(); toast(pro ? `✅ Cloud Backup Off · The Backup${file ? " File" : "s"} Already There Stay` : `✅ ${file ? "File" : "Folder"} Forgotten · The Backups In It Stay`); }
      catch (e) { toast(`⚠️ Couldn't Turn Off Cloud Backup: ${err(e)}`); }
      ui.list = null; redraw();
    }
    // a tap on one of the card's buttons (data-cb): true when it was ours
    function tap(el) {
      const k = el && el.dataset && el.dataset.cb; if (!k) return false;
      const go = async (kind) => { ui.list = null; redraw(); if (await choose(kind, "restore")) list(); };
      ({
        drive: () => choose("file"), exist: () => choose("existing"), folder: () => choose("tree"),
        pickcancel: () => { ui.picking = false; redraw(); }, change: () => { ui.picking = true; redraw(); },
        pro: () => deps.openPro(), now: () => now(), restore: () => list(), off: () => offTap(),
        rfile: () => go("existing"), rfolder: () => go("tree"), lclose: () => { ui.list = null; redraw(); },
        other: () => { ui.list = { mode: "other" }; redraw(); }, copy: () => pickCopy(el.dataset.name),
      }[k] || (() => {}))();
      return true;
    }
    // app start and resume: check the place, the nightly job's Pro flag, a backup if a day has gone by; say a problem once
    async function start() {
      try { await folder.start(); } catch (e) { if (deps.folderDeps && deps.folderDeps.note) deps.folderDeps.note(`Error: Cloud backup check failed: ${err(e)}`); }
      const h = folder.health();
      redraw();
      if (h && h.level === "warn" && h.toast && ui.warned !== h.problem) { ui.warned = h.problem; toast(h.toast, 10000); }
      if (h && h.level !== "warn") ui.warned = "";
      return h;
    }
    // the place's backup was restored: the automatic runs may write there again (and back up what's here now)
    // (a restore from the backup place: this phone takes it over, so a copy another phone wrote there before is no reason
    // to wait: release() notes that even when nothing was held, E16 #1)
    async function restored() { if (!folder.status) return; const was = !!folder.status.hold; await folder.release(); if (!was) return; redraw(); folder.changed(); }
    const changed = () => { try { folder.changed(); } catch (e) { /* the next start backs up */ } };
    const paused = () => folder.paused().catch(() => null);
    return { html, tap, start, restored, changed, paused, folder, get ui() { return ui; } };
  }
  return { create, hashText, whyNot, notBackup };
});
