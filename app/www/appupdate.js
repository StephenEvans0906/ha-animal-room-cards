// Store updates and What's New, shared by the three phone apps: Siphon loads it from here; Corkbark's configure.js and
// Leaflitter's build.js copy it into their www folders. Tests: test3130-test3149.
//   - The version file (site/app-versions.json on GitHub Pages) holds, per app and store, `latest` and `min`:
//     a store build older than `latest` shows one dismissible banner ("Siphon 1.0.9 Is Available · Update"), once per
//     new version per phone, never while busy() (first-run onboarding, an open sheet); older than `min` shows the
//     full-screen Update Required screen, after a backup, with Export My Data (nobody is locked out of their records).
//   - Offline, an error, bad JSON, a missing entry or a 4 s timeout never blocks: the app just opens.
//   - Test builds from GitHub (no store) are never checked here (Siphon keeps its own checkUpdate in app.js).
//   - Fetched at launch and on resume, at most every 6 h after a good fetch (that file is kept for those 6 h); a failed
//     fetch is tried again at the next resume.
//   - What's New: notes ship in the app (whatsnew.json). The first open of a newer version with notes shows a small
//     card once; a fresh install shows none (its version is stored silently); skipped versions show the newest notes.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AppUpdate = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const URL = "https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json";
  const EVERY = 6 * 3600000, TIMEOUT = 4000;
  const valid = (v) => typeof v === "string" && /^\d+(\.\d+)*$/.test(v.trim());
  // numeric, part by part: 1.0.10 > 1.0.9, 1.0 == 1.0.0; null when either isn't a version
  function cmp(a, b) {
    if (!valid(a) || !valid(b)) return null;
    const x = a.trim().split(".").map(Number), y = b.trim().split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }
  const storeUrl = (store, entry, ids) => {
    if (entry && typeof entry.url === "string" && /^https:\/\//.test(entry.url)) return entry.url;
    if (store === "play" && ids && ids.package) return `https://play.google.com/store/apps/details?id=${encodeURIComponent(ids.package)}`;
    if (store === "ios" && ids && /^\d+$/.test(String(ids.iosId || ""))) return `https://apps.apple.com/app/id${ids.iosId}`;
    return "";
  };
  // what the version file says for this phone: { kind: "block" | "banner" | "none", ... }
  function decide({ file, app, store, version, ids, dismissed }) {
    const none = { kind: "none" };
    if (store !== "play" && store !== "ios") return none; // a test build (sideloaded) is never blocked or nagged here
    if (!valid(version) || !file || typeof file !== "object") return none;
    const all = file[app], entry = all && typeof all === "object" ? all[store] : null;
    if (!entry || typeof entry !== "object") return none;
    const url = storeUrl(store, entry, { package: ids && ids.package, iosId: (ids && ids.iosId) || entry.id });
    if (!url) return none; // nowhere to update from (an iOS app with no App Store id yet)
    const reason = typeof all.reason === "string" ? all.reason.trim().slice(0, 300) : "";
    if (valid(entry.min) && cmp(version, entry.min) < 0) return { kind: "block", min: entry.min.trim(), reason, url };
    if (valid(entry.latest) && cmp(version, entry.latest) < 0 && dismissed !== entry.latest.trim()) return { kind: "banner", latest: entry.latest.trim(), url };
    return none;
  }
  // the version an entry of whatsnew.json is for, in this store ({ play: "1.0.9", ios: "1.0.1" } or { version })
  const noteVer = (n, store) => (n && (valid(n[store]) ? n[store] : valid(n.version) ? n.version : valid(n.play) ? n.play : null)) || null;
  const lines = (n) => (Array.isArray(n && n.lines) ? n.lines : []).filter((l) => typeof l === "string" && l.trim()).slice(0, 3);
  // the notes to show once: the newest entry newer than `seen` and no newer than the running version
  function pickNotes(notes, store, version, seen) {
    const list = Array.isArray(notes) ? notes : (notes && Array.isArray(notes.notes) ? notes.notes : []);
    let best = null, bestV = null;
    for (const n of list) {
      const v = noteVer(n, store);
      if (!v || !lines(n).length || cmp(v, version) > 0 || (seen && cmp(v, seen) <= 0)) continue;
      if (!best || cmp(v, bestV) > 0) { best = n; bestV = v; }
    }
    return best ? { version: bestV, lines: lines(best) } : null;
  }
  // every entry, newest first (More → What's New)
  function allNotes(notes, store) {
    const list = Array.isArray(notes) ? notes : (notes && Array.isArray(notes.notes) ? notes.notes : []);
    return list.map((n) => ({ version: noteVer(n, store), lines: lines(n) })).filter((n) => n.version && n.lines.length).sort((a, b) => -cmp(a.version, b.version)).slice(0, 8);
  }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const withTimeout = (p, ms) => Promise.race([Promise.resolve().then(() => p), new Promise((res, rej) => setTimeout(() => rej(new Error("timed out")), ms))]);

  // o: { app: "siphon", name: "Siphon", store: () => "play" | "ios" | null, version: async () => "1.0.9", ids: () => ({ package, iosId }),
  //      http: async (url, ms) => ({ status, data }), notes: async () => whatsnew.json, storage, toast(msg), open(url),
  //      busy: () => bool, hasData: () => bool, backup: async () => {}, exportData: async () => message (or null when the app showed its own), colors, doc, now }
  function create(o) {
    const doc = o.doc || (root && root.document), now = o.now || (() => Date.now());
    const st = o.storage || (() => { try { return root.localStorage; } catch (e) { return null; } })();
    const K = (k) => `${o.app}/update.${k}`;
    const get = (k) => { try { return st ? st.getItem(K(k)) : null; } catch (e) { return null; } };
    const set = (k, v) => { try { if (st) st.setItem(K(k), v); } catch (e) { /* private mode: shown again next time */ } };
    // every message also shows on the screen it came from (a toast can sit under the Update Required screen)
    const toast = (m) => { try { if (o.toast) o.toast(m); } catch (e) {} try { const s = doc && doc.querySelector("#au_block .au_msg"); if (s) s.textContent = m; } catch (e) {} };
    const busy = () => { try { return !!(o.busy && o.busy()); } catch (e) { return true; } };
    const state = { version: null, store: null, blocked: false, banner: null, card: null, timer: null };
    let notesCache = null;
    const loadNotes = async () => { if (notesCache) return notesCache; try { notesCache = (o.notes && (await o.notes())) || []; } catch (e) { notesCache = []; } return notesCache; };
    const ver = async () => { if (state.version) return state.version; try { const v = await withTimeout(o.version(), TIMEOUT); state.version = valid(v) ? String(v).trim() : null; } catch (e) { state.version = null; } return state.version; };
    const storeOf = () => { try { const s = o.store && o.store(); return s === "play" || s === "ios" ? s : null; } catch (e) { return null; } };

    function style() {
      if (!doc || doc.getElementById("au_style")) return;
      const c = o.colors || {};
      const s = doc.createElement("style"); s.id = "au_style";
      s.textContent = `.au{--au-bg:${c.bg || "#0f1a24"};--au-card:${c.card || "#1b2a38"};--au-fg:${c.fg || "#eef4f8"};--au-muted:${c.muted || "#a9b8c4"};--au-accent:${c.accent || "#3fa7d6"};--au-on:${c.onAccent || "#06121b"};font:inherit;color:var(--au-fg)}
.au button{min-height:48px;min-width:48px;border-radius:12px;font:inherit;font-weight:600;padding:0 16px;border:0;cursor:pointer}
.au .au_go{background:var(--au-accent);color:var(--au-on)}.au .au_no{background:transparent;color:var(--au-fg);border:1px solid var(--au-muted)}
.au_ban{position:fixed;left:12px;right:12px;bottom:calc(12px + var(--navh,0px) + env(safe-area-inset-bottom,0px));z-index:9000;background:var(--au-card);border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.35);display:flex;align-items:center;gap:8px;padding:8px 8px 8px 14px}
.au_ban .au_t{flex:1;font-weight:600}
.au_full{position:fixed;top:0;right:0;bottom:0;left:0;z-index:10000;background:var(--au-bg);display:flex;flex-direction:column;justify-content:center;gap:14px;padding:24px;padding-top:calc(24px + env(safe-area-inset-top,0px));text-align:center}
.au_full h2,.au_box h2{margin:0;font-size:1.35em}.au_full p{margin:0;color:var(--au-muted)}.au_full button{width:100%;max-width:420px;margin:0 auto}
.au_dim{position:fixed;top:0;right:0;bottom:0;left:0;z-index:9500;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px}
.au_box{background:var(--au-card);border-radius:16px;padding:20px;max-width:420px;width:100%;max-height:80vh;overflow:auto;display:flex;flex-direction:column;gap:12px}
.au_box ul{margin:0;padding-left:1.2em;display:flex;flex-direction:column;gap:6px}.au .au_msg{min-height:1.3em;color:var(--au-fg)}.au_box h3{margin:6px 0 0;font-size:1em;color:var(--au-muted)}`;
      (doc.head || doc.documentElement).appendChild(s);
    }
    const el = (cls, html, attrs = {}) => { const d = doc.createElement("div"); d.className = `au ${cls}`; d.innerHTML = html; for (const [k, v] of Object.entries(attrs)) d.setAttribute(k, v); doc.body.appendChild(d); return d; };
    const openStore = async (url) => {
      try { await o.open(url); toast(state.store === "ios" ? "Opening The App Store…" : "Opening Google Play…"); }
      catch (e) { toast(`⚠️ Couldn't Open The Store: ${(e && e.message) || e}`); }
    };

    function showBanner(d) {
      if (!doc || state.banner || state.blocked) return;
      style();
      const b = el("au_ban", `<span class="au_t">${esc(o.name)} ${esc(d.latest)} Is Available</span><button class="au_go" data-au="update">Update</button><button class="au_no" data-au="later" aria-label="Not Now">✕</button>`, { role: "status", id: "au_banner" });
      state.banner = b;
      set("shown", d.latest); // at most once per new version, seen or not
      b.querySelector('[data-au="update"]').addEventListener("click", () => { openStore(d.url); });
      b.querySelector('[data-au="later"]').addEventListener("click", () => { set("dismissed", d.latest); b.remove(); state.banner = null; toast(`Got It: We'll Tell You About The Next Version`); });
    }
    // the banner waits while the person is busy (onboarding, a sheet): looked at again every 5 s for 2 minutes
    function bannerWhenFree(d, tries = 0) {
      clearTimeout(state.timer);
      if (!busy()) return showBanner(d);
      if (tries < 24) state.timer = setTimeout(() => bannerWhenFree(d, tries + 1), 5000);
    }
    async function showBlock(d) {
      if (!doc || state.blocked) return;
      state.blocked = true;
      if (state.banner) { state.banner.remove(); state.banner = null; }
      try { if (o.backup) await withTimeout(o.backup(), 20000); } catch (e) { /* the screen still offers Export My Data */ }
      style();
      const why = d.reason || `This version of ${o.name} needs an update to keep your records safe.`;
      const f = el("au_full", `<h2 id="au_bt" tabindex="-1">Update Required</h2><p>${esc(why)}</p><p>Your records stay on this phone. Update ${esc(o.name)} to keep going.</p><button class="au_go" data-au="update">Update</button><button class="au_no" data-au="export">Export My Data</button><p class="au_msg" role="status" aria-live="polite"></p>`, { role: "alertdialog", "aria-modal": "true", "aria-labelledby": "au_bt", id: "au_block" });
      f.querySelector('[data-au="update"]').addEventListener("click", () => openStore(d.url));
      f.querySelector('[data-au="export"]').addEventListener("click", async (e) => {
        const btn = e.currentTarget; btn.disabled = true;
        try { const m = o.exportData ? await o.exportData() : "Export Isn't Available Here"; if (m) toast(m === "Not Shared" ? "Not Shared" : `✅ ${m}`); } // (null: the app said it itself
        catch (err) { toast(`⚠️ Couldn't Export: ${(err && err.message) || err}`); }
        btn.disabled = false;
      });
      try { f.querySelector("#au_bt").focus({ preventScroll: true }); } catch (e) {}
    }

    // the version file: kept for 6 h after a good fetch; any failure is "nothing to say"
    async function file(force) {
      let kept = null; try { kept = JSON.parse(get("file") || "null"); } catch (e) { kept = null; }
      const at = Number(get("checked")) || 0;
      if (!force && kept && now() - at < EVERY && at <= now()) return kept;
      set("checked", String(now()));
      try {
        const r = await withTimeout(o.http(o.url || URL, TIMEOUT), TIMEOUT);
        if (!r || r.status !== 200) throw new Error("no file");
        const f = typeof r.data === "string" ? JSON.parse(r.data) : r.data;
        if (!f || typeof f !== "object" || Array.isArray(f)) throw new Error("bad file");
        set("file", JSON.stringify(f));
        return f;
      } catch (e) { set("file", ""); set("checked", ""); return null; } // offline or a bad file: try again next time
    }
    async function check(force) {
      const store = storeOf();
      state.store = store;
      if (!store || !o.http) return { kind: "none" };
      const version = await ver();
      if (!version) return { kind: "none" };
      const f = await file(force);
      const d = decide({ file: f, app: o.app, store, version, ids: o.ids ? o.ids() : {}, dismissed: get("dismissed") || get("shown") });
      if (d.kind === "block") await showBlock(d);
      else if (d.kind === "banner") bannerWhenFree(d);
      return d;
    }
    // What's New: once per version; a fresh install (no data, nothing stored) stores its version silently
    async function whatsNew() {
      const store = storeOf();
      if (!store) return null; // test builds: More → What's New still lists the notes
      const version = await ver();
      if (!version) return null;
      const seen = get("seenVersion");
      if (!seen) {
        let had = false; try { had = !!(o.hasData && o.hasData()); } catch (e) {}
        if (!had) { set("seenVersion", version); return null; } // a fresh install: no card
      }
      if (seen && cmp(version, seen) <= 0) return null;
      const n = pickNotes(await loadNotes(), store, version, seen || "0");
      if (!n) { set("seenVersion", version); return null; }
      const show = () => { if (state.blocked) return; showCard(version, n.lines); set("seenVersion", version); };
      if (!busy()) show(); else { let t = 0; const w = () => { if (!busy()) show(); else if (++t < 24) setTimeout(w, 5000); }; setTimeout(w, 5000); }
      return n;
    }
    function showCard(version, ls) {
      if (!doc || state.card) return;
      style();
      const c = el("au_dim", `<div class="au_box" role="dialog" aria-modal="true" aria-labelledby="au_wt"><h2 id="au_wt" tabindex="-1">What's New In ${esc(version)}</h2><ul>${ls.map((l) => `<li>${esc(l)}</li>`).join("")}</ul><button class="au_go" data-au="gotit">Got It</button></div>`, { id: "au_card" });
      state.card = c;
      c.querySelector('[data-au="gotit"]').addEventListener("click", () => { c.remove(); state.card = null; toast("👍 Enjoy The Update"); });
      try { c.querySelector("#au_wt").focus({ preventScroll: true }); } catch (e) {}
    }
    // More → What's New
    async function openList() {
      if (!doc) return;
      const list = allNotes(await loadNotes(), storeOf() || "play");
      style();
      const body = list.length ? list.map((n) => `<h3>Version ${esc(n.version)}</h3><ul>${n.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`).join("") : `<p>No notes yet.</p>`;
      const c = el("au_dim", `<div class="au_box" role="dialog" aria-modal="true" aria-labelledby="au_lt"><h2 id="au_lt" tabindex="-1">What's New</h2>${body}<button class="au_go" data-au="close">Close</button></div>`, { id: "au_list" });
      const close = () => { c.remove(); };
      c.querySelector('[data-au="close"]').addEventListener("click", () => { close(); toast("Closed What's New"); });
      c.addEventListener("click", (e) => { if (e.target === c) close(); });
      try { c.querySelector("#au_lt").focus({ preventScroll: true }); } catch (e) {}
      return list;
    }
    // Android back: closes the card or the list first (the block screen stays)
    function back() {
      if (!doc) return false;
      const x = doc.getElementById("au_list") || doc.getElementById("au_card");
      if (!x) return false;
      x.remove(); if (x.id === "au_card") state.card = null; return true;
    }
    async function start() { const d = await check(false).catch(() => ({ kind: "none" })); if (d.kind !== "block") await whatsNew().catch(() => null); return d; }
    return { start, check, whatsNew, openList, back, state, isBlocked: () => state.blocked };
  }
  return { URL, cmp, valid, decide, pickNotes, allNotes, storeUrl, create };
});
