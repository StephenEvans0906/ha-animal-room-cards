// The owner-only Home Assistant link for the room apps (Corkbark = the Reptile Room app, Leaflitter = the Isopod app):
// Siphon's link (app/www/app.js "Home Assistant", app/www/haauth.js, app/www/sync.js) packaged once for both.
//   - Hidden until 7 taps on the app's build line (test builds only; no password: signing in needs the owner's own Home
//     Assistant login, which is what protects the data). Shown/hidden is remembered in owner.json.
//   - Sign-in: Home Assistant's own OAuth flow in the phone's browser, client_id = this app's page on GitHub Pages
//     (site/link/<app>/) when it's live, else the same page on raw.githubusercontent.com pinned to a commit. Tokens are
//     kept encrypted (Android Keystore, capacitor-secure-storage-plugin); a plain private file only as a fallback.
//   - Two-way sync: FishSync.make(<this app's lists>), the same engine and safety rules as Siphon (deletion records,
//     the newer edit wins, a first or risky sync shows its plan and waits for OK, a copy of the phone before a sync that
//     changes it: "Undo Last Sync On This Phone").
// Only test builds carry this file: apps/reptile/scripts/configure.js and apps/isopod/scripts/build.js leave it (and
// haauth.js, sync.js, the app's glue) out of a store build, and iPhone builds never load it (docs/launch/roomapps-sync.md).
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RoomLink = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const lib = (name, file) => (root && root[name]) || (typeof module === "object" && module.exports ? require(file) : null);
  const HAAuth = () => lib("HAAuth", "../../app/www/haauth.js");
  const Sync = () => lib("FishSync", "../../app/www/sync.js");
  const Photos = () => lib("PhotoSync", "./photosync.js");

  // the commit that added site/link/<app>/index.html: the fallback client_id can never change under a signed-in phone
  const PIN = "92d3c7210222ee18f9a783d364366ca2a15687b3";
  const RAW = (p) => `https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/${PIN}/${p}`;
  const PAGES = "https://stephenevans0906.github.io/ha-animal-room-cards/";
  // Each app's lists, as the dashboard card keeps them (cards/reptile-room-card.js SYNC_LISTS / DELETED_LIST,
  // cards/isopod-room-card.js). The phone keeps the same todo items, so a record goes across whole: fields only the app
  // uses stay in it, and the card keeps fields it doesn't know when it edits a record.
  const APPS = {
    corkbark: {
      appName: "Corkbark", page: "Reptile Room",
      redirect: "app.onemoretank.reptiles://auth-callback",
      clientId: RAW("site/link/corkbark/index.html"), pagesClientId: `${PAGES}link/corkbark/`,
      stats: [["animals", "Animals"], ["log", "Log Entries"], ["freezer", "Feeder Sizes"], ["supplies", "Supplies"]],
      sync: {
        lists: ["animals", "log", "freezer", "supplies"],
        entity: { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" },
        item: { animals: ["animal", "animals"], log: ["log entry", "log entries"], freezer: ["feeder size", "feeder sizes"], supplies: ["supply", "supplies"] },
        noun: { animals: ["animal", "animals"], log: ["log entry", "log entries"], freezer: ["feeder size", "feeder sizes"], supplies: ["supply", "supplies"] },
        clean: null, mergeTanks: null, dedupe: false, appName: "Corkbark", kind: {},
      },
    },
    leaflitter: {
      appName: "Leaflitter", page: "Isopod Grove",
      redirect: "app.onemoretank.isopods://auth-callback",
      clientId: RAW("site/link/leaflitter/index.html"), pagesClientId: `${PAGES}link/leaflitter/`,
      stats: [["tanks", "Colonies"], ["log", "Log Entries"], ["supplies", "Supplies"]],
      sync: {
        lists: ["tanks", "log", "supplies"],
        entity: { tanks: "todo.isopods", log: "todo.isopod_log", supplies: "todo.isopod_supplies", deleted: "todo.isopod_deleted" },
        item: { tanks: ["colony", "colonies"], log: ["log entry", "log entries"], supplies: ["supply", "supplies"] },
        noun: { tanks: ["colony", "colonies"], log: ["log entry", "log entries"], supplies: ["supply", "supplies"] },
        // the card's deletion records call todo.isopods "bins" (the phone's Store calls that list "tanks")
        // (each record changed on both sides is joined field by field, as Siphon joins its tanks: sync.js mergeFields)
        clean: null, mergeTanks: null, mergeFields: ["tanks", "log", "supplies"], dedupe: false, appName: "Leaflitter", kind: { tanks: "bins" },
        // the log files entries by a bin's name: a bin made here that Home Assistant has another of by name is renamed
        // "Name (2)" first, with its new entries (isopodlogic.js dupRename)
        beforePlan: async ({ store, ha, base }) => {
          const L = lib("IsopodLogic", "../../app/www/isopodlogic.js"); if (!L || !L.dupRename) return null;
          const r = L.dupRename(store.lists, ha, base);
          if (r.ops.length) await store.applyOps(r.ops);
          return { renamed: r.renamed };
        },
      },
    },
  };

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;
  const why = (e) => String((e && e.message) || e).replace(/[.!?\s]+$/, "");
  const hostOf = (base) => { try { return new URL(base).host; } catch (e) { return base; } };
  const OWNER_FILE = "owner.json";
  const SS_KEY = "ha-auth";
  const HTTP_TIMEOUT = 20000;

  // Authorize link / callback for this app's redirect address (HAAuth's own are Siphon's)
  function authorizeUrl(app, base, state, clientId) {
    const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: app.redirect, state });
    return `${base}/auth/authorize?${q}`;
  }
  function parseCallback(app, url) {
    const H = HAAuth();
    if (typeof url !== "string" || !url.startsWith(app.redirect)) return null;
    const q = new URLSearchParams(url.slice(url.indexOf("?") + 1 || url.length));
    if (q.get("error")) throw new H.AuthError(`Home Assistant said: ${q.get("error_description") || q.get("error")}`, "denied");
    const code = q.get("code"), state = q.get("state");
    if (!code) throw new H.AuthError("Home Assistant didn't send a sign-in code. Try again.", "callback");
    return { code, state };
  }
  async function pickClientId(app, http) {
    try {
      const r = await http({ url: app.pagesClientId, method: "GET" });
      if (r && r.status === 200 && String(r.data || "").includes(`href="${app.redirect}"`)) return app.pagesClientId;
    } catch (e) { /* not up yet */ }
    return app.clientId;
  }

  // o: { app: "corkbark" | "leaflitter", store: {lists, backend, applyOps, restoreLists, isEmpty, lost?, clearLost?},
  //      lock(fn) (runs fn with the app's own saves waiting), toast(msg), redraw(), onPhoneChanged(), openScreen(),
  //      testBuild() (true on a GitHub test build), ios, native, plugins (Capacitor.Plugins), WebSocket, hasSamples(),
  //      photos() (the phone's photo store for apps/shared/photosync.js: PhotoSync.arcStore / corkStore; none: photos stay
  //      on the phone), photoHttp (tests: in place of Capacitor's HTTP), onPhotosChanged() }
  function create(o) {
    const app = APPS[o.app];
    if (!app) throw new Error(`Unknown app ${o.app}`);
    const H = HAAuth(), S = Sync().make(app.sync);
    const P = o.plugins || {}, store = o.store, be = () => store.backend;
    const lock = o.lock || ((fn) => fn());
    const toast = (m) => { try { if (o.toast) o.toast(m); } catch (e) { /* no toast */ } };
    const redraw = () => { try { if (o.redraw) o.redraw(); } catch (e) { /* the screen redraws later */ } };
    const W = o.window || root || {};
    const canSignIn = o.canSignIn != null ? !!o.canSignIn : !!(o.native && !o.ios && P.Browser && P.App && P.CapacitorHttp);
    const http = o.http || (async ({ url, method, form }) => {
      let timer;
      const late = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("It took too long to answer (timed out)")), HTTP_TIMEOUT + 5000); });
      try {
        const r = await Promise.race([P.CapacitorHttp.request({ url, method, headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, data: form, connectTimeout: HTTP_TIMEOUT, readTimeout: HTTP_TIMEOUT }), late]);
        return { status: r.status, data: r.data };
      } finally { clearTimeout(timer); }
    });
    const st = { owner: false, auth: null, view: "out", status: "", detail: "", line: "", plan: null, sig: null, lastOk: 0, busy: false, url: "", confirmOut: false, armedAt: 0, ha: null, restore: null, confirmRestore: false, restoreAt: 0, taps: 0, tapTimer: null, syncTimer: null, interval: null };
    const readJson = async (f) => { try { const t = await be().read(f); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
    const clock = (t) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const set = (patch) => { Object.assign(st, patch); redraw(); };

    // ---- owner: the link is hidden until 7 taps on the build line ----
    async function loadOwner() { const x = o.ios ? null : await readJson(OWNER_FILE); st.owner = !!(x && x.unlocked); }
    async function setOwner(on) { if (o.ios) return; await be().write(OWNER_FILE, on ? JSON.stringify({ unlocked: true }) : ""); st.owner = on; }
    function tap() {
      if (o.ios) return;
      // store builds never carry this file; a build that isn't a test build ignores the taps all the same
      if (!st.owner && !(o.testBuild && o.testBuild())) return;
      clearTimeout(st.tapTimer); st.tapTimer = setTimeout(() => { st.taps = 0; }, 3000);
      if (++st.taps < 7) return;
      st.taps = 0;
      if (!st.owner) {
        setOwner(true).then(() => { toast("✅ Home Assistant Link Shown"); redraw(); if (o.openScreen) o.openScreen(); }, (e) => toast(`⚠️ Couldn't Save That: ${why(e)}.`));
        return;
      }
      if (st.auth) { toast("Sign Out Of Home Assistant First, Then The Link Can Be Hidden Again"); return; }
      setOwner(false).then(() => { toast("✅ Home Assistant Link Hidden"); redraw(); }, (e) => toast(`⚠️ Couldn't Save That: ${why(e)}.`));
    }

    // ---- the sign-in, kept encrypted when the Keystore plugin is there (Siphon's saveAuth / loadAuth) ----
    const SS = o.native ? P.SecureStoragePlugin : null;
    async function saveAuth(a) {
      st.auth = a ? { ...a, savedAt: Date.now() } : null;
      const text = st.auth ? JSON.stringify(st.auth) : "";
      if (SS) {
        try {
          if (st.auth) await SS.set({ key: SS_KEY, value: text });
          else {
            try { await SS.remove({ key: SS_KEY }); }
            catch (e) { let still = false; try { still = !!(await SS.get({ key: SS_KEY })).value; } catch (e2) { still = false; } if (still) await SS.set({ key: SS_KEY, value: "" }); }
          }
          await be().write(H.AUTH_FILE, "");
          return;
        } catch (e) { SS.remove({ key: SS_KEY }).catch(() => {}); /* keystore trouble: the file, and no older copy left behind */ }
      }
      await be().write(H.AUTH_FILE, text);
    }
    async function loadAuth() {
      const file = await readJson(H.AUTH_FILE);
      if (SS) {
        let v = null;
        try { v = JSON.parse((await SS.get({ key: SS_KEY })).value); } catch (e) { v = null; }
        if (v && !v.refresh) v = null;
        if (v && file && file.refresh && (file.savedAt || 0) > (v.savedAt || 0)) v = null;
        if (v) { if (file) await be().write(H.AUTH_FILE, "").catch(() => {}); return v; }
        if (file && file.refresh) { await saveAuth(file); return st.auth; }
      }
      return file && file.refresh ? file : null;
    }

    // ---- sync ----
    function planText(r) {
      const c = r.counts, toHA = S.describeLists(c.byList.toHA), toPh = S.describeLists(c.byList.toPhone);
      const lines = [r.phoneWins && c.kept != null ? `Home Assistant will be changed to match this restored phone, but nothing is removed from it${c.kept ? `: ${plural(c.kept, "record")} Home Assistant has that the backup doesn't (logged on another device since) ${c.kept === 1 ? "is" : "are"} copied to this phone` : ""}. This is what it will do:` : r.phoneWins ? "Home Assistant will be changed to match this phone. This is what it will do:" : r.first ? "First sync. This is what it will do:" : "This sync would remove more than usual. Check it's what you expect:"];
      lines.push(`• Home Assistant: ${toHA || "no changes"}`);
      lines.push(`• This phone: ${toPh || "no changes"}`);
      if (c.markers) lines.push(`• ${plural(c.markers, "removed item")} copied across`);
      if (c.conflicts) lines.push(`• ${plural(c.conflicts, "record")} changed on both sides: the newer edit wins`);
      if (r.plan.notes.length) lines.push(`• Left alone: ${r.plan.notes.join("; ")}`);
      if (r.lost) lines.unshift("⚠️ Some data that was on this phone is missing. This sync would copy it back from Home Assistant.");
      lines.push("If it changes or removes anything on this phone, a copy of the phone is saved first.");
      return lines.join("\n");
    }
    // ---- photos: after the records' sync, the same connection (apps/shared/photosync.js). Never fails the sync: what
    // didn't go is one line in the result ("📷 3 Photos Not Sent: …") and is tried again next time.
    async function photoSync(conn) {
      const PS = Photos();
      if (!PS || !o.photos) return "";
      let ps = null;
      try { ps = o.photos(); } catch (e) { ps = null; }
      const web = o.photoHttp || (P.CapacitorHttp ? PS.capHttp(P.CapacitorHttp, () => st.auth) : null);
      if (!ps || !web) return "";
      const r = await PS.run({ app: o.app, call: (m) => conn.call(m), http: web, store: ps, state: PS.fileState(be()), haId: hostOf(st.auth.base) });
      st.photoLine = PS.summary(r);
      if ((r.got || r.removedPhone) && o.onPhotosChanged) { try { await o.onPhotosChanged(); } catch (e) { /* redrawn later */ } }
      return st.photoLine;
    }
    // 📷 Photo Sync: On / Off (this phone only; records keep syncing either way)
    async function photosOnOff() {
      const PS = Photos(); if (!PS) return null;
      try { st.photoOff = await lock(() => PS.setOff(PS.fileState(be()), !st.photoOff)); st.photoLine = ""; redraw(); toast(PS.offToast(st.photoOff)); }
      catch (e) { toast(`⚠️ Couldn't Change Photo Sync: ${(e && e.message) || "Try Again"}`); }
      return null;
    }
    const countsOf = (lists) => app.stats.map(([k, label]) => `${(lists && lists[k] ? lists[k].length : 0).toLocaleString("en-US")} ${label}`).join(" · ");
    function changed() {
      if (!st.auth || st.busy) return;
      clearTimeout(st.syncTimer);
      st.syncTimer = setTimeout(() => sync(), 4000);
    }
    async function sync({ manual = false, approve = false } = {}) {
      if (!st.auth || st.busy) return null;
      // an automatic sync never replaces a plan that is waiting for the person's OK
      if (!manual && !approve && st.plan) return null;
      // sample data must never reach Home Assistant
      if (o.hasSamples && o.hasSamples()) {
        if (manual) toast("⚠️ Not Synced: Clear The Sample Data First");
        set({ status: "⚠️ Not Synced: Clear The Sample Data First", line: "⚠️ Not Synced: Sample Data" });
        return null;
      }
      const a0 = st.auth, signedOut = () => st.auth === null || st.auth.refresh !== a0.refresh;
      clearTimeout(st.syncTimer);
      set({ busy: true, view: "in", status: `Syncing With ${hostOf(a0.base)}…`, line: "⏳ Syncing With Home Assistant…" });
      let out = null;
      try {
        const renew = async () => { const n = await H.refresh(http, a0, Date.now()); if (signedOut()) throw new Error("Signed out."); await saveAuth(n); };
        if (!H.fresh(st.auth, Date.now())) await renew();
        const WS = o.WebSocket || W.WebSocket;
        let conn;
        try { conn = await H.connect(WS, st.auth.base, st.auth.access); }
        catch (e) { if (!e || e.code !== "rejected") throw e; await renew(); conn = await H.connect(WS, st.auth.base, st.auth.access); }
        try {
          const user = await conn.call({ type: "auth/current_user" });
          const r = await S.runSync({ conn, store, lock, review: !approve, approved: approve ? st.sig : null, stop: signedOut });
          out = r;
          if (r.status === "stopped") return r;
          if (r.changedPhone && o.onPhoneChanged) { try { o.onPhoneChanged(); } catch (e) { /* redrawn later */ } }
          await showRestore();
          if (signedOut()) return r;
          const ok = `✅ Connected To ${hostOf(st.auth.base)} As ${(user && user.name) || "You"}${conn.ha_version ? ` · Home Assistant ${conn.ha_version}` : ""}`;
          st.ha = r.ha;
          if (r.status === "review") {
            st.sig = r.sig;
            set({ status: ok, plan: (approve ? "Things changed since you looked. Here's the new plan:\n" : "") + planText(r), detail: "Nothing has changed yet.", line: "⚠️ Sync Is Waiting For Your OK" });
            if (manual) toast("⚠️ Sync Is Waiting For Your OK: Nothing Has Changed Yet");
            return r;
          }
          const toHA = S.describeLists(r.counts.byList.toHA), toPh = S.describeLists(r.counts.byList.toPhone);
          const ren = r.pre && Array.isArray(r.pre.renamed) && r.pre.renamed.length ? ` Renamed ${r.pre.renamed.map(([a, b]) => `${a} To ${b}`).join(", ")}: Home Assistant already has a bin with that name.` : "";
          const odd = (r.plan && r.plan.notes && r.plan.notes.length ? ` ⚠️ Left alone: ${r.plan.notes.join("; ")}.` : "") + ren;
          const pics = await photoSync(conn).catch(() => "");
          const did = (toHA || toPh || r.counts.markers ? `Home Assistant ${toHA || "no changes"}; this phone ${toPh || "no changes"}.` : "Nothing to change.") + odd + (pics ? ` ${pics}.` : "");
          if (r.left.length) {
            set({ status: ok, plan: null, detail: `${did} ⚠️ Still different after syncing: ${r.left.join(", ")}. Tap Sync Now to try again.`, line: "⚠️ Sync Didn't Finish" });
            if (manual) toast(`⚠️ Sync Didn't Finish: ${r.left.join(", ")} still differ. Tap Sync Now to try again.`);
          } else {
            st.lastOk = Date.now();
            set({ status: ok, plan: null, detail: did, line: `✅ Synced ${clock(st.lastOk)}` });
            if (manual) toast(toHA || toPh || r.counts.markers || pics ? `✅ Synced: ${did}` : "✅ Synced: Nothing To Change");
          }
        } finally { conn.close(); }
      } catch (e) {
        if (signedOut()) { /* signed out meanwhile: nothing to say */ }
        else if (e && e.code === "rejected") {
          await saveAuth(null).catch(() => {});
          // the next sign-in may be a different or rebuilt Home Assistant: its first sync shows its plan first
          await lock(() => be().write(S.STATE_FILE, "")).catch(() => {});
          set({ view: "out", plan: null, line: "⚠️ Signed Out Of Home Assistant", status: "" });
          toast(`⚠️ ${e.message}`);
        } else if (e && e.code === "unreadable") {
          set({ status: `⚠️ Home Assistant Sent Lists ${app.appName} Can't Read: Nothing Changed`, line: "⚠️ Not Synced" });
          if (manual) toast(`⚠️ Home Assistant Sent Lists ${app.appName} Can't Read: Nothing Changed`);
        } else {
          const msg = String((e && e.message) || e).replace(/[.!?\s]+$/, "");
          const missing = /Couldn't read (todo\.\w+)/.exec(msg);
          set({ status: `⚠️ ${msg}.${missing ? ` Check that the ${missing[1]} list is in Home Assistant.` : ""} Your phone data still works, and syncs when Home Assistant is back.`, line: `⚠️ Not Synced${st.lastOk ? ` Since ${clock(st.lastOk)}` : ""}: Can't Reach Home Assistant` });
          if (manual) toast(`⚠️ Couldn't Sync: ${msg}.`);
        }
      } finally { st.busy = false; redraw(); }
      return out;
    }

    // read(fn): fn(conn) on its own short connection with the saved sign-in (renewed when due), closed after. For reading
    // only (Corkbark's live sensor readings, apps/reptile/link/rlive.js); it never changes the lists or the sync's state.
    async function read(fn) {
      if (!st.auth) throw new Error("Not signed in.");
      const a0 = st.auth, signedOut = () => st.auth === null || st.auth.refresh !== a0.refresh;
      const renew = async () => { const n = await H.refresh(http, a0, Date.now()); if (signedOut()) throw new Error("Signed out."); await saveAuth(n); };
      if (!H.fresh(st.auth, Date.now())) await renew();
      const WS = o.WebSocket || W.WebSocket;
      let conn;
      try { conn = await H.connect(WS, st.auth.base, st.auth.access); }
      catch (e) { if (!e || e.code !== "rejected") throw e; await renew(); conn = await H.connect(WS, st.auth.base, st.auth.access); }
      try { return await fn(conn); } finally { conn.close(); }
    }

    async function signIn(typed) {
      if (!canSignIn) { toast("Sign-In Works In The Phone App"); return; }
      let base;
      try { base = H.normalizeBase(typed != null ? typed : st.url); } catch (e) { toast(`⚠️ ${e.message}`); return; }
      st.url = base;
      const state = H.randomState();
      try {
        const clientId = await pickClientId(app, http);
        await be().write(H.PENDING_FILE, JSON.stringify({ state, base, clientId, at: Date.now() }));
        set({ view: "wait" });
        await P.Browser.open({ url: authorizeUrl(app, base, state, clientId) });
      } catch (e) { set({ view: "out" }); toast(`⚠️ Couldn't Open The Sign-In Page: ${why(e)}.`); }
    }
    async function cancel() { await be().write(H.PENDING_FILE, ""); set({ view: "out" }); toast("Sign-In Cancelled: Nothing Changed"); }
    async function signOut() {
      if (!st.confirmOut) { st.confirmOut = true; st.armedAt = Date.now(); redraw(); setTimeout(() => { if (st.confirmOut) set({ confirmOut: false }); }, 5000); return; }
      if (Date.now() - st.armedAt < 500) return; // a double tap is not the confirmation
      const was = st.auth;
      st.confirmOut = false;
      try {
        st.auth = null; clearTimeout(st.syncTimer);
        let revoked = true;
        try { await H.revoke(http, was); } catch (e) { revoked = false; }
        await lock(async () => { await saveAuth(null); await be().write(S.STATE_FILE, ""); });
        set({ view: "out", plan: null, line: "", status: "", detail: "" });
        toast(revoked ? "✅ Signed Out Of Home Assistant: Phone Data Is Unchanged" : `⚠️ Signed Out On This Phone: Home Assistant couldn't be reached, so remove the ${app.appName} sign-in under your profile → Refresh Tokens there.`);
      } catch (e) { st.auth = was; redraw(); toast(`⚠️ Couldn't Sign Out: ${why(e)}. Try again.`); }
    }
    // Home Assistant sends the browser back to the app with a one-time code
    const seen = new Set();
    let started = null;
    async function callback(url) {
      if (started) await started.catch(() => {});
      if (!st.owner) return; // the link is hidden: a link from outside does nothing
      if (!url || seen.has(url)) return;
      seen.add(url);
      let cb;
      try { cb = parseCallback(app, url); } catch (e) {
        const p0 = await readJson(H.PENDING_FILE), sv = new URLSearchParams(url.slice(url.indexOf("?") + 1 || url.length)).get("state");
        if (!p0 || !sv || p0.state !== sv) return;
        await be().write(H.PENDING_FILE, ""); set({ view: "out" }); toast(`⚠️ ${e.message}`); return;
      }
      if (!cb) return;
      if (P.Browser && P.Browser.close) P.Browser.close().catch(() => {});
      if (o.openScreen) o.openScreen();
      const pend = await readJson(H.PENDING_FILE);
      if (pend && pend.state !== cb.state && Date.now() - pend.at <= 15 * 60000) return; // another sign-in's link
      await be().write(H.PENDING_FILE, "");
      if (!pend || pend.state !== cb.state || Date.now() - pend.at > 15 * 60000) {
        set({ view: st.auth ? "in" : "out" });
        if (!pend && st.auth) return;
        toast("⚠️ That Sign-In Didn't Start From This App, Or It Took Too Long: Tap Sign In Again");
        return;
      }
      try {
        const tokens = await H.exchangeCode(http, pend.base, cb.code, Date.now(), pend.clientId || app.clientId);
        const fresh = !st.auth;
        await saveAuth(tokens);
        if (fresh) await lock(() => be().write(S.STATE_FILE, ""));
        set({ view: "in" });
        toast("✅ Signed In To Home Assistant");
        await sync();
      } catch (e) { set({ view: "out" }); toast(`⚠️ Not Signed In: ${why(e)}.`); }
    }

    // ---- Undo Last Sync On This Phone: the copy saved just before a sync changed or removed phone records ----
    async function showRestore() {
      const s = await readJson(S.SNAPSHOT_FILE);
      st.restoreAt = s && s.phone && s.at ? s.at : 0;
    }
    async function restore() {
      if (!st.restoreAt) return;
      if (!st.confirmRestore) { st.confirmRestore = true; st.armedAt = Date.now(); redraw(); setTimeout(() => { if (st.confirmRestore) set({ confirmRestore: false }); }, 5000); return; }
      if (Date.now() - st.armedAt < 500) return;
      st.confirmRestore = false;
      try {
        await lock(async () => {
          const snap = await readJson(S.SNAPSHOT_FILE);
          if (!snap || !snap.phone) throw new Error("there's no saved copy");
          await store.restoreLists(snap.phone);
          // forget the last sync, so the next one shows its plan first
          await be().write(S.STATE_FILE, "");
          await be().write(S.SNAPSHOT_FILE, "");
        });
        await showRestore();
        if (o.onPhoneChanged) { try { o.onPhoneChanged(); } catch (e) { /* redrawn later */ } }
        set({ plan: null });
        toast(`✅ Phone Restored To Before The Last Sync${st.auth ? ": The Next Sync Will Ask First" : ""}`);
      } catch (e) { redraw(); toast(`⚠️ Couldn't Restore: ${why(e)}. Try again.`); }
    }
    // after a backup was restored on the phone: the phone is what's right, and the next sync asks before changing
    // Home Assistant to match it (Siphon's import does the same)
    // (restored: a restore never removes from Home Assistant what another device logged after the backup: the next sync
    // copies it to this phone instead, E16 #3; an undo still makes Home Assistant match the phone)
    async function imported(restored) { try { await lock(() => be().write(S.STATE_FILE, JSON.stringify({ phoneWins: true, ...(restored === true ? { keepHA: true } : {}), at: Date.now() }))); } catch (e) { /* the next sync asks anyway */ } }

    // ---- the Sync section ----
    // k: the app's classes { card, head, muted, input, btn, primary, row }
    function html(k = {}) {
      if (!st.owner) return "";
      const c = (n, d = "") => esc(k[n] != null ? k[n] : d);
      const btn = (act, label, primary, extra = "") => `<button type="button" class="${primary ? c("primary", "primary") : c("btn", "")}" data-link="${act}"${extra}>${esc(label)}</button>`;
      let body = "";
      if (st.view === "out") {
        body = `<p class="${c("muted", "muted")}">Sign in to your own Home Assistant to keep this phone and your ${esc(app.page)} page in step. The first sync shows what it will change and waits for your OK.</p>
          <input class="${c("input", "text")}" id="rl_url" type="url" inputmode="url" autocomplete="url" autocapitalize="off" spellcheck="false" placeholder="xxxx.ui.nabu.casa" aria-label="Home Assistant Address" value="${esc(st.url)}" style="width:100%;min-height:48px;box-sizing:border-box">
          <p class="${c("muted", "muted")}">${canSignIn ? "With Home Assistant Cloud, it's the Remote Access address (Settings → Home Assistant Cloud)." : "Sign-in works in the phone app (not in this preview)."}</p>
          <div class="${c("row", "row")}">${btn("signin", "🔐 Sign In", true, canSignIn ? "" : " disabled")}</div>`;
      } else if (st.view === "wait") {
        body = `<p class="${c("muted", "muted")}">Finish signing in on the Home Assistant page that opened, then you'll come back here.</p><div class="${c("row", "row")}">${btn("cancel", "Cancel")}</div>`;
      } else {
        const ha = st.ha ? `In Home Assistant: ${countsOf(st.ha)}` : "";
        body = `<div role="status" id="rl_status">${esc(st.status || (st.busy ? "Syncing…" : "Signed In"))}</div>
          <p class="${c("muted", "muted")}" id="rl_last">${esc(st.lastOk ? `Last Sync: ${clock(st.lastOk)}` : "Not Synced Yet")}${ha ? ` · ${esc(ha)}` : ""}</p>
          ${st.detail ? `<p class="${c("muted", "muted")}" id="rl_detail">${esc(st.detail)}</p>` : ""}
          ${st.plan ? `<div class="${c("warn", "warn")}" id="rl_plan" style="white-space:pre-line">${esc(st.plan)}</div><div class="${c("row", "row")}">${btn("planno", "Not Now")}${btn("plango", "Sync", true, st.busy ? " disabled" : "")}</div>` : ""}
          <div class="${c("row", "row")}">${btn("sync", "🔄 Sync Now", false, st.busy ? " disabled" : "")}${btn("signout", st.confirmOut ? "Tap Again To Sign Out" : "Sign Out")}</div>
          ${Photos() && o.photos ? `<div class="${c("row", "row")}">${btn("photos", Photos().offLabel(st.photoOff), false, ` aria-pressed="${st.photoOff ? "false" : "true"}"`)}</div>` : ""}`;
      }
      const undo = st.restoreAt ? `<div class="${c("row", "row")}">${btn("restore", st.confirmRestore ? "Tap Again To Restore" : "↩️ Undo Last Sync On This Phone")}</div><p class="${c("muted", "muted")}">Copy saved ${esc(clock(st.restoreAt))}, from before the last sync that changed or removed records on this phone. Restoring puts the phone back as it was then; the next sync asks before changing anything.</p>` : "";
      return `<div class="${c("card", "card")}" id="rl_card"><h2 class="${c("head", "sect")}">Home Assistant</h2>${body}${undo}</div>`;
    }
    // one line for the app's menu: "✅ Synced Dec 24, 10:02 AM", "Not Signed In"…
    const summary = () => (!st.owner ? "" : st.line || (st.auth ? (st.lastOk ? `✅ Synced ${clock(st.lastOk)}` : "Signed In") : "Not Signed In"));
    // taps on the section's buttons, wherever the app draws it (a card's shadow root too): one listener on the document
    let delegated = false;
    function delegate(doc) {
      if (delegated || !doc || !doc.addEventListener) return;
      delegated = true;
      const first = (ev) => (ev.composedPath ? ev.composedPath() : [ev.target]);
      doc.addEventListener("click", (ev) => {
        for (const el of first(ev)) {
          if (!el || !el.getAttribute) continue;
          const name = el.getAttribute("data-link");
          if (name) { if (el.disabled) return; ev.stopPropagation(); act(name); return; }
        }
      }, true);
      doc.addEventListener("input", (ev) => { const el = first(ev)[0]; if (el && el.id === "rl_url") st.url = el.value; }, true);
    }
    function act(name) {
      if (name === "signin") return signIn();
      if (name === "cancel") return cancel();
      if (name === "sync") return sync({ manual: true });
      if (name === "plango") return sync({ manual: true, approve: true });
      if (name === "planno") { set({ plan: null, line: "⚠️ Not Synced: Waiting For Your OK" }); toast("Sync Skipped: Nothing Changed"); return null; }
      if (name === "signout") return signOut();
      if (name === "restore") return restore();
      if (name === "photos") return photosOnOff();
      return null;
    }

    async function start() {
      started = (async () => {
        await loadOwner();
        const saved = await loadAuth().catch(() => null);
        if (!st.auth) st.auth = saved;
        const pend = await readJson(H.PENDING_FILE);
        const state = await readJson(S.STATE_FILE);
        if (state && state.lastSync) st.lastOk = state.lastSync;
        st.url = (st.auth && st.auth.base) || (pend && pend.base) || "";
        await showRestore();
        { const PS = Photos(); st.photoOff = !!(PS && o.photos && (await PS.isOff(PS.fileState(be())))); }
        if (st.auth && !st.owner) await setOwner(true).catch(() => {}); // signed in before the link was hidden: it stays
        st.view = st.auth ? "in" : pend && canSignIn && Date.now() - pend.at < 15 * 60000 ? "wait" : "out";
      })();
      await started;
      redraw();
      if (canSignIn && P.App && P.App.addListener) P.App.addListener("appUrlOpen", (ev) => callback(ev && ev.url));
      if (st.auth) sync();
      if (canSignIn && P.App && P.App.getLaunchUrl) {
        const l = await P.App.getLaunchUrl().catch(() => null);
        if (l && l.url) setTimeout(() => callback(l.url), 0);
      }
      if (!o.noTimer) st.interval = setInterval(() => { if (st.auth && !(W.document && W.document.hidden) && !st.plan) sync(); }, 120000);
    }
    const resume = () => { if (st.auth) sync(); };
    const stop = () => { clearInterval(st.interval); clearTimeout(st.syncTimer); clearTimeout(st.tapTimer); };

    return { start, stop, tap, html, delegate, act, sync, read, changed, resume, imported, callback, signIn, summary, planText, state: st, isOwner: () => st.owner, get signedIn() { return !!st.auth; }, engine: S, app, canSignIn };
  }

  return { create, APPS, authorizeUrl, parseCallback, pickClientId, PIN };
});
