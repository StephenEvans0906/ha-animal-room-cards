// Corkbark on the dashboard, part 3 of 3 (dist/app-look.js, loaded after dist/ha-animal-room-cards.js; docs/design/applook/rep.md).
// A Reptile Room card set to `layout: "app"` draws the Corkbark app's own screens (apps/reptile/www/rapp.js, unchanged)
// with Home Assistant's lists as its data. Without this file, or without the option, the card is exactly as before.
//
// How: the card's shadow root holds one frame (an about:blank iframe, same origin). Corkbark's files (between
// applook-rep-open.js and applook-rep-close.js) run once per frame with the frame's window and document, so the app's
// document-wide code, its styles and its fixed tab bar and sheets work as on the phone, inside the card's box, and never
// cover Home Assistant's header. Corkbark's store (rstore.js) opens on a backend that reads the five todo lists, and its
// save sends the records that changed (by their id, as the sync engine does: app/www/sync.js applyHA) to Home Assistant
// as todo.add_item / todo.update_item / todo.remove_item, then reads them back. A save Home Assistant refuses throws, so
// the app puts everything back and its toast says Not Saved. Lists changed elsewhere (the card, a script, the phone's
// sync) are pushed in by todo/item/subscribe and redrawn.
(() => {
  const W = window;
  const CB = (W.CorkbarkDash = W.CorkbarkDash || {});
  if (CB.host) return; // (loaded twice: the first copy stays)
  const LISTS = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
  const NAMES = Object.keys(LISTS);
  // Home Assistant's feeding schedule (script.reptile_feeding_due keeps it in this sensor), as the Reptile Room card reads it
  const SCHEDULE = "sensor.reptile_feeding_schedule";
  // ?animal=<key> links (Home Assistant's notifications open /reptile-room/animals?animal=<key>): the keys that differ from
  // the animal's id or name, the same as the card's R_LINK_ALIASES (cards/reptile-room-card.js); test4600 checks they match
  const LINK_ALIASES = { snakey: "gtp", betty: "carpet", loki: "bp_jennie", kyle: "cham", zachary_s_ball: "bp", liam_s_ball: "bp_liam2", cal_king: "calking" };
  const slug = (s) => String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const P = (s) => { try { const x = JSON.parse(s); return x && typeof x === "object" && !Array.isArray(x) ? x : null; } catch (e) { return null; } };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const st = (it) => (it && it.status === "completed" ? "completed" : "needs_action");
  const clean = (it) => ({ uid: String(it.uid), summary: String(it.summary == null ? "" : it.summary), status: st(it), description: it.description == null ? "" : String(it.description) });

  // ---------- where Corkbark's own files are (its pictures, styles and the care guide, fetched on first use) ----------
  // dist/app-look.js on jsDelivr pinned to a commit: .../ha-animal-room-cards@<sha>/dist/app-look.js -> .../@<sha>/apps/reptile/www/
  // (a module script has no currentScript: read it from a stack trace, as build/lazy.js does). Card option app_base wins.
  const FILE = /((?:https?|file):\/\/[^\s()'"]*?\/)app-look\.js/;
  const findBase = () => {
    try { const s = document.currentScript && document.currentScript.src; const m = s && FILE.exec(s); if (m) return m[1]; } catch (e) { /* next */ }
    try { throw new Error("where"); } catch (e) { const m = FILE.exec(String(e && e.stack)); if (m) return m[1]; }
    try { const el = document.querySelector('script[src*="app-look.js"]'); const m = el && FILE.exec(el.src); if (m) return m[1]; } catch (e) { /* none */ }
    return "";
  };
  const DIST = findBase();
  const appBase = (cfg) => (cfg && cfg.app_base ? String(cfg.app_base).replace(/\/?$/, "/") : DIST ? DIST.replace(/dist\/$/, "") + "apps/reptile/www/" : "");

  // ---------- record keys and the diff (what the sync engine would send) ----------
  // a record is known by its description's id; a deletion record by what it deleted and when (one id can be deleted twice)
  const keyOf = (list, it) => {
    const d = P(it.description);
    if (list === "deleted") return d && d.id != null ? `d:${d.list}:${d.id}:${d.deleted}` : `u:${it.uid}`;
    return d && d.id != null && d.id !== "" ? `i:${d.id}` : `u:${it.uid}`;
  };
  const same = (a, b) => a.summary === b.summary && st(a) === st(b) && String(a.description) === String(b.description);
  const byKey = (list, arr) => { const m = new Map(); for (const it of arr || []) m.set(keyOf(list, it), it); return m; };
  function diff(list, was, now) {
    const om = byKey(list, was), nm = byKey(list, now), ops = [];
    for (const [k, it] of nm) { const o = om.get(k); if (!o) ops.push({ op: "add", list, key: k, it }); else if (!same(o, it)) ops.push({ op: "update", list, key: k, it }); }
    for (const [k, it] of om) if (!nm.has(k)) ops.push({ op: "remove", list, key: k, it });
    return ops;
  }
  // two copies of a list hold the same records (uids aside: the app's new records keep their own until read back)
  const sameList = (list, a, b) => { if ((a || []).length !== (b || []).length) return false; const m = byKey(list, b); for (const it of a || []) { const o = m.get(keyOf(list, it)); if (!o || !same(o, it)) return false; } return true; };

  // ---------- one card's link to Home Assistant ----------
  function haLink(card) {
    const hass = () => card._hass;
    const ws = (msg) => {
      const h = hass(); if (!h) return Promise.reject(new Error("Not Connected To Home Assistant"));
      if (h.connection && h.connection.sendMessagePromise) return h.connection.sendMessagePromise(msg);
      if (h.callWS) return h.callWS(msg);
      return Promise.reject(new Error("Not Connected To Home Assistant"));
    };
    const why = (e) => (e && (e.message || (e.error && e.error.message) || e.code)) || String(e || "No Answer");
    const read = async (list) => {
      const r = await ws({ type: "todo/item/list", entity_id: LISTS[list] });
      if (!r || !Array.isArray(r.items)) throw new Error(`${LISTS[list]} Sent Nothing Readable`);
      return r.items.filter((x) => x && x.uid != null).map(clean);
    };
    const svc = (service, list, data) => ws({ type: "call_service", domain: "todo", service, target: { entity_id: LISTS[list] }, service_data: data });
    return { ws, why, read, svc };
  }

  // ---------- the host: one per card ----------
  class Host {
    constructor(card) {
      this.card = card; this.link = haLink(card);
      this.ha = {}; this.missing = new Set(); this.saving = false; this.subs = null; this.db = null; this.R = null; this.frame = null;
      this.keep = null; // the screen to come back to after the frame was taken off the page and put back
    }
    get cfg() { return this.card._config || {}; }
    // Home Assistant's media folder for photos (apps/shared/photosync.js), unless the card says ha_photos: false
    get haPhotos() { return !!W.PhotoSync && this.cfg.ha_photos !== false; }
    // the first hass, and every one after it
    setHass(h) {
      const first = !this.started, card = this.card; card._hass = h;
      // the card's own fields, in case anything of the usual card runs before the add-on's hooks (load order)
      if (!card._data) card._data = {};
      if (!card._state) card._state = {};
      // never the usual card's list subscriptions beside the app's own
      if (card._subs) { const s = card._subs; card._subs = null; s.forEach((p) => Promise.resolve(p).then((u) => typeof u === "function" && u()).catch(() => {})); }
      if (first) { this.started = true; this.listen(true); this.readLink(); this.schedSig = this.schedKey(); this.mount(); return; }
      // Home Assistant's feeding schedule changed: the app's due dates are worked out again with it
      const ss = this.schedKey();
      if (ss !== this.schedSig) { this.schedSig = ss; const R = this.R; if (R && R.lock) R.lock(async () => { R.refresh(); R.render(); }).catch(() => {}); }
      // a list's state (its count) changed and no subscription told us: read it again
      const sig = NAMES.map((l) => { const s = h.states && h.states[LISTS[l]]; return s ? `${s.state}|${s.last_changed || ""}|${s.last_updated || ""}` : "-"; }).join(",");
      if (this.sig != null && sig !== this.sig && !this.subs) this.reload().catch(() => {});
      this.sig = sig;
    }
    connected() { if (this.started) { this.listen(true); this.readLink(); } if (this.started && (!this.frame || !this.frame.isConnected || !this.frame.contentWindow || !this.frame.contentWindow.__corkbarkDash)) this.mount(); else if (this.started) this.subscribe(); }
    disconnected() {
      try { const u = this.R && this.R.ui; if (u) this.keep = { tab: u.tab, animal: u.animal, more: u.more, atab: u.atab }; } catch (e) { /* gone */ }
      this.unsubscribe(); this.listen(false);
    }
    // ---------- ?animal=<key>: that animal's page, as the card opens its pop-up (_readLink / _applyLink) ----------
    listen(on) {
      if (!this.onLoc) this.onLoc = () => { this.readLink(); this.applyLink(); };
      ["location-changed", "popstate"].forEach((t) => { W.removeEventListener(t, this.onLoc); if (on) W.addEventListener(t, this.onLoc); });
    }
    readLink() { try { const k = new URLSearchParams(W.location.search).get("animal"); if (k) this.linkKey = k; } catch (e) { /* no address */ } }
    // matched as the card matches it: the alias, else the id; then the record's own link key, then the name (or the name the
    // dashboard shows it by) made into a key; animals still kept first, then archived ones. The parameter is then taken off.
    applyLink() {
      const R = this.R, m = R && R.model, w0 = this.frame && this.frame.isConnected && this.frame.contentWindow;
      // (only the frame on the page takes the link: one taken off while it started leaves it for the next)
      if (!this.linkKey || !m || !R.ui || !w0 || w0.__reptile !== R) return;
      const raw = this.linkKey, key = slug(raw); this.linkKey = null;
      const id = LINK_ALIASES[key] || key, shown = (W.ARC && W.ARC.DISPLAY_NAMES) || {};
      const recKey = (a) => { const it = R.db && (R.db.lists.animals || []).find((x) => x.uid === a.uid); return slug((P(it && it.description) || {}).key); };
      const pick = (l) => l.find((a) => a.id === id) || l.find((a) => recKey(a) === key) || l.find((a) => slug(a.name) === key || slug(shown[a.id]) === key);
      const a = pick(m.animals.filter((x) => !x.archived)) || pick(m.animals);
      try { const u = new URL(W.location.href); if (u.searchParams.has("animal")) { u.searchParams.delete("animal"); W.history.replaceState(W.history.state, "", u.pathname + u.search + u.hash); } } catch (e) { /* no address */ }
      const w = this.frame && this.frame.contentWindow;
      if (!a) { if (w && w.__reptileToast) w.__reptileToast(`⚠️ No Animal Matches That Link (${String(raw).slice(0, 40)})`); return; }
      Object.assign(R.ui, { tab: "animals", more: null, clutch: null, animal: a.id, atab: "overview", open: null });
      R.render();
      try { if (w) w.scrollTo(0, 0); } catch (e) { /* jsdom */ }
    }
    // the sensor's schedule, for the app's due dates: {today, animals: [{id, due, last}]} (rmodel.js opts.haDue)
    schedule() {
      const st = this.card._hass && this.card._hass.states && this.card._hass.states[SCHEDULE], at = st && st.attributes;
      return at && at.today && Array.isArray(at.animals) ? { today: String(at.today), animals: at.animals } : null;
    }
    schedKey() { const st = this.card._hass && this.card._hass.states && this.card._hass.states[SCHEDULE]; return st ? `${st.last_updated || ""}|${st.attributes ? JSON.stringify(st.attributes) : ""}` : "-"; }
    unsubscribe() { (this.subs || []).forEach((p) => Promise.resolve(p).then((u) => typeof u === "function" && u()).catch(() => {})); this.subs = null; }
    subscribe() {
      const h = this.card._hass, c = h && h.connection;
      if (this.subs || !c || !c.subscribeMessage) return;
      this.subs = NAMES.map((l) => {
        const p = c.subscribeMessage((m) => { this.ha[l] = (m && Array.isArray(m.items) ? m.items : []).filter((x) => x && x.uid != null).map(clean); this.missing.delete(l); this.pull(); }, { type: "todo/item/subscribe", entity_id: LISTS[l] });
        if (p && p.catch) p.catch(() => {});
        return p;
      });
    }
    async reload() { for (const l of NAMES) { try { this.ha[l] = await this.link.read(l); this.missing.delete(l); } catch (e) { if (!this.ha[l]) this.ha[l] = []; this.missing.add(l); } } this.pull(); }
    // Home Assistant's lists into the app, when they hold something the app doesn't (never during a save: after it)
    pull() {
      const db = this.db, R = this.R;
      if (!db || !R || this.saving) { this.pullDue = true; return; }
      this.pullDue = false;
      R.lock(async () => {
        let changed = false;
        for (const l of NAMES) {
          const h = this.ha[l]; if (!h) continue;
          if (!sameList(l, db.lists[l], h)) { db.lists[l] = h.map((x) => ({ ...x })); changed = true; }
          this.base[l] = db.lists[l].map((x) => ({ ...x }));
        }
        if (changed) { R.refresh(); R.render(); }
      }).catch(() => {});
    }
    // the frame and Corkbark in it
    mount() {
      const card = this.card;
      if (!card.isConnected || !CB.source) return;
      if (!card.shadowRoot) card.attachShadow({ mode: "open" });
      // (a frame taken off the page lost its document: everything is read again into a new one)
      this.db = null; this.R = null; this.ha = {}; this.missing = new Set();
      const root = card.shadowRoot, cfg = this.cfg;
      // (the frame ends above the phone's system bar, Android's 3-button bar or the iPhone's home bar, so the app's tab bar
      // and + Log at the frame's foot are never under it: --cb-ib, below; a frame's own inset is always 0)
      const h = cfg.height ? String(cfg.height) : "calc(100dvh - var(--header-height, 56px) - env(safe-area-inset-top, 0px) - var(--cb-ib))";
      // the frame is the card's own child, shown through a slot: an iframe inside a shadow root gets no window in some
      // browsers' test doubles (jsdom), and a slotted one draws in the same place
      root.innerHTML = `<style>${IB_CSS}:host{display:block;background:#06140a;border-radius:var(--ha-card-border-radius,12px);overflow:hidden}::slotted(iframe){display:block;width:100%;height:${esc(h).replace(/;/g, "")};min-height:480px;border:0;background:#06140a;color-scheme:dark}.cberr{padding:24px;color:#f6eadb;font:16px system-ui,sans-serif}</style><slot></slot>`;
      if (this.frame) this.frame.remove();
      const f = (this.frame = document.createElement("iframe"));
      f.title = "Corkbark"; f.setAttribute("data-corkbark", "");
      card.appendChild(f);
      const w = f.contentWindow, d = f.contentDocument;
      if (!w || !d) { f.remove(); root.innerHTML += `<div class="cberr">⚠️ Corkbark Couldn't Open Here</div>`; return; }
      this.subscribe();
      this.boot(w, d).catch((e) => { try { d.body.innerHTML = `<div style="padding:24px;color:#f6eadb;font:16px system-ui,sans-serif"><h2>⚠️ Couldn't Open Your Reptile Lists</h2><p>${esc(e && e.message)}</p></div>`; } catch (e2) { /* gone */ } });
    }
    async boot(w, d) {
      const base = appBase(this.cfg);
      w.__corkbarkDash = true;
      d.documentElement.lang = "en";
      d.head.innerHTML = `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark">${base ? `<base href="${esc(base)}">` : ""}`;
      // Corkbark's styles: injected when the bundle carries them (CorkbarkDash.css), else read from its folder
      if (CB.css) { const s = d.createElement("style"); s.textContent = CB.css; d.head.appendChild(s); }
      else if (base) { const l = d.createElement("link"); l.rel = "stylesheet"; l.href = base + "styles.css"; d.head.appendChild(l); }
      const s2 = d.createElement("style"); s2.textContent = DASH_CSS; d.head.appendChild(s2);
      d.body.className = "dash";
      d.body.innerHTML = `<div id="app" aria-live="off"></div><div id="sheethost"></div><div id="toast" class="toast k-toast hidden" role="status" aria-live="polite"><span id="toastmsg"></span><button id="toastact" type="button" class="hidden">Undo</button><button id="toastgo" type="button" class="hidden"></button></div><input id="photofile" type="file" accept="image/*" class="vh" aria-hidden="true" tabindex="-1"><input id="backupfile" type="file" accept="application/json,.json,text/plain" class="vh" aria-hidden="true" tabindex="-1">`;
      // the app's switches for a page that isn't the phone app: no Home Assistant link file, start when told
      w.__reptileManualStart = true; w.__noLinkFile = true;
      w.__vetLoader = () => Promise.resolve(); // (journal.js and rvet.js are in the bundle)
      // the Feeding List's 🧊 Pulled on Today's feed rows (the card has it), and Home Assistant's feeding schedule
      w.__pulledButton = true; w.__haFeedDue = () => this.schedule();
      // Home Assistant's lists first: the app opens on them
      for (const l of NAMES) {
        if (this.ha[l]) continue;
        try { this.ha[l] = await this.link.read(l); } catch (e) { if (l === "animals") throw new Error(`${LISTS.animals}: ${this.link.why(e)}`); this.ha[l] = []; this.missing.add(l); }
      }
      const wf = w.fetch ? w.fetch.bind(w) : null;
      const fetchIn = (u, o) => (/^(build|whatsnew)\.json$/.test(String(u)) || !wf ? Promise.reject(new Error("not on the dashboard")) : wf(u, o));
      const bind = (k) => (typeof w[k] === "function" ? w[k].bind(w) : undefined);
      CB.source.call(w, w, d, w, w, w.location, w.localStorage, w.navigator, bind("getComputedStyle"), fetchIn, bind("setTimeout"), bind("clearTimeout"), bind("setInterval"), bind("clearInterval"), bind("requestAnimationFrame") || ((fn) => w.setTimeout(() => fn(Date.now()), 16)), bind("cancelAnimationFrame") || ((id) => w.clearTimeout(id)), bind("matchMedia"), bind("scrollTo") || (() => {}));
      const S = w.ReptileStore;
      if (!S || !w.__reptileStart) throw new Error("Corkbark's files didn't load");
      const self = this, open0 = S.open;
      S.open = async (be) => { const db = await open0(be); self.wire(db); return db; };
      this.watch(w, d);
      await w.__reptileStart(this.backend());
      // (a frame taken off the page while it started: the one put in its place is the app now)
      if (!this.frame || this.frame.contentWindow !== w) return;
      this.R = w.__reptile;
      try { if (this.prune) this.prune(); } catch (e) { /* the next draw */ }
      if (this.keep && this.R && this.R.ui) { Object.assign(this.R.ui, this.keep); this.keep = null; this.R.render(); }
      this.applyLink();
      if (this.pullDue) this.pull();
    }
    // the store's files: the lists come from Home Assistant; settings stay in this browser (as on a phone); photos are
    // Home Assistant's media folder (photos(db) below), never files here
    backend() {
      const mem = Object.create(null), self = this, LS = W.localStorage, KEY = "corkbark-dashboard/settings";
      return {
        async read(n) {
          const m = /^(animals|log|freezer|supplies|deleted)\.json$/.exec(n);
          if (m) return JSON.stringify(self.ha[m[1]] || []);
          if (n === "settings.json") {
            let s = null; try { s = P(LS.getItem(KEY)); } catch (e) { s = null; }
            // the dashboard is never limited (Pro), and feeds land on Saturdays as the Reptile Room card has them
            return JSON.stringify({ feedDay: 6, ...(s || {}), pro: true });
          }
          if (/^photos?[-/]/.test(n)) return null;
          return n in mem ? mem[n] : null;
        },
        async write(n, t) {
          if (/^photos?[-/]/.test(n)) throw new Error("Photos Stay In The Corkbark App");
          if (n === "settings.json") { LS.setItem(KEY, t); return; }
          mem[n] = t;
        },
        async remove(n) { delete mem[n]; },
        async list() { return []; },
      };
    }
    // the store's save: the records the app changed go to Home Assistant, the settings to this browser
    wire(db) {
      this.db = db; this.base = {};
      for (const l of NAMES) this.base[l] = (db.lists[l] || []).map((x) => ({ ...x }));
      const self = this, LS = W.localStorage;
      db.save = async () => {
        self.saving = true;
        try {
          const ops = [];
          for (const l of NAMES) ops.push(...diff(l, self.base[l], db.lists[l] || []));
          if (ops.length) await self.send(ops);
          for (const l of NAMES) self.base[l] = (db.lists[l] || []).map((x) => ({ ...x }));
          try { const { pro, ...s } = db.settings || {}; void pro; LS.setItem("corkbark-dashboard/settings", JSON.stringify(s)); } catch (e) { /* private mode: settings last until the page closes */ }
          db.version++;
        } catch (e) {
          // the app puts its copy back; Home Assistant may hold part of the change, so its lists are read again after
          self.reloadAfter = true;
          throw e;
        } finally {
          self.saving = false;
          if (self.reloadAfter) { self.reloadAfter = false; setTimeout(() => self.reload().catch(() => {}), 0); }
          else if (self.pullDue) setTimeout(() => self.pull(), 0);
        }
      };
      this.photos(db);
    }
    // the animals' photos: Home Assistant's media folder, onemoretank/corkbark/ (apps/shared/photosync.js), the same
    // photos the Corkbark app syncs. A photo added here goes there; one deleted here goes once Undo has run out (as the
    // app's files do); Set As Cover marks the file. Captions stay in the app. Without the photo code: none, as before.
    photos(db) {
      const self = this, PS = this.haPhotos ? W.PhotoSync : null;
      db.movePhotos = async () => ({ moved: 0, left: 0 }); db.tidyPhotos = async () => 0;
      if (!PS) {
        db.photo = async () => ""; db.photoList = async () => []; db.photoData = async () => ""; db.timelineData = async () => [];
        db.photoStats = async () => ({ count: 0, bytes: 0 });
        db.addPhoto = async () => { throw new Error("Photos Stay In The Corkbark App"); };
        return;
      }
      const C = PS.client("corkbark", () => self.card._hass), key = (id) => `animal:${id}`;
      const hidden = new Set(), hk = (id, at) => `${id}|${+at}`; // deleted here, until Undo has run out
      // newest first, exactly one cover (the picked one, else the newest), as rstore.js keeps it
      const idx = async (id) => {
        const l = (await C.of(key(id))).filter((x) => !hidden.has(hk(id, x.at))), c = l.find((x) => x.cover) || l[0];
        return l.map((x) => ({ at: x.at, cap: "", cover: x === c, name: x.name }));
      };
      // a signed link from this page's own address (the frame's base is Corkbark's folder)
      const url = async (x) => { const u = await C.url(x.name); return u.startsWith("/") ? W.location.origin + u : u; };
      const plain = (l) => l.map(({ at, cap, cover }) => ({ at, cap, cover }));
      db.photoList = async (id) => plain(await idx(id));
      db.photoData = async (id, at) => { const x = (await idx(id)).find((e) => e.at === +at); return x ? url(x) : ""; };
      db.photo = async (id) => { const x = (await idx(id)).find((e) => e.cover); return x ? url(x).catch(() => "") : ""; };
      db.timelineData = async (id) => (await Promise.all((await idx(id)).map(async (x) => { try { return { at: x.at, cap: "", cover: x.cover, data: await url(x) }; } catch (e) { return null; } }))).filter(Boolean);
      db.photoStats = async () => ({ count: C.items.length, bytes: 0 });
      db.addPhoto = async (id, dataUrl) => {
        const at = await C.add(key(id), dataUrl);
        if ((await C.of(key(id))).some((x) => x.cover)) await C.setCover(key(id), null); // (a new photo is the cover, as in the app)
        return { at, cap: "", cover: true };
      };
      db.removePhoto = async (id, at) => { const before = await db.photoList(id); if (!before.some((e) => e.at === +at)) return null; hidden.add(hk(id, at)); return before; };
      db.photoUndo = async (id, before) => {
        const keep = new Set((before || []).map((e) => +e.at));
        for (const x of await C.of(key(id))) { if (keep.has(x.at)) hidden.delete(hk(id, x.at)); else hidden.add(hk(id, x.at)); }
        const was = (before || []).find((e) => e.cover), now = (await idx(id)).find((e) => e.cover);
        if (was && now && was.at !== now.at) await C.setCover(key(id), was.at);
      };
      db.purgePhoto = async (id, at) => {
        if (!hidden.has(hk(id, at))) return false;
        const x = (await C.of(key(id))).find((e) => e.at === +at);
        if (x) await C.remove(x.name);
        hidden.delete(hk(id, at));
        return true;
      };
      db.setCover = async (id, at) => { const before = await db.photoList(id); if (!before.some((e) => e.at === +at)) return null; await C.setCover(key(id), at); return before; };
      db.setCaption = async () => { throw new Error("Captions Stay In The Corkbark App"); };
      // Home Assistant's folder changed (the phone synced, another browser): covers and timelines read again
      if (this.photosOff) this.photosOff();
      this.photosOff = C.on(async () => {
        const X = self.R; if (!X || !X.photos || self.db !== db) return;
        if (X.tl) Object.keys(X.tl).forEach((k) => { delete X.tl[k]; });
        for (const it of db.lists.animals) { const id = (P(it.description) || {}).id; if (!id) continue; const c = await db.photo(id).catch(() => ""); if (c) X.photos[id] = c; else delete X.photos[id]; }
        try { X.render(); } catch (e) { /* next draw */ }
      });
    }
    // the writes: deletion records first (a cut-off delete is finished by the next sync), then adds and changes, then removes
    async send(ops) {
      const L = this.link;
      const bad = ops.find((o) => this.missing.has(o.list));
      if (bad) throw new Error(`Home Assistant Has No ${LISTS[bad.list]}`);
      // a save that would take away most of a list is never sent from here (a wiped copy looks just like that); deleting an
      // animal with its history stays well under it
      for (const l of NAMES) {
        const n = ops.filter((o) => o.list === l && o.op === "remove").length, of = (this.base[l] || []).length;
        if (n >= 10 && n > of / 2) throw new Error(`That Would Remove ${n} Of ${of} Records From ${LISTS[l]}`);
      }
      const lists = [...new Set(ops.map((o) => o.list))], now = {};
      try { for (const l of lists) now[l] = await L.read(l); } catch (e) { throw new Error(`Couldn't Reach Home Assistant (${L.why(e)})`); }
      const find = (l, k) => (now[l] || []).find((x) => keyOf(l, x) === k);
      const order = [...ops.filter((o) => o.list === "deleted" && o.op === "add"), ...ops.filter((o) => o.op !== "remove" && !(o.list === "deleted" && o.op === "add")), ...ops.filter((o) => o.op === "remove")];
      const removes = {}, done = [];
      const call = async (service, list, data) => { try { await L.svc(service, list, data); } catch (e) { throw new Error(`Home Assistant Didn't Save (${L.why(e)})`); } };
      let later = false;
      for (const o of order) {
        const h = find(o.list, o.key), it = o.it;
        if (o.op === "remove") { if (h) (removes[o.list] = removes[o.list] || []).push(h.uid); continue; }
        if (h) { if (!same(h, it)) await call("update_item", o.list, { item: h.uid, rename: it.summary, description: it.description, status: st(it) }); }
        else { await call("add_item", o.list, { item: it.summary, description: it.description }); if (st(it) === "completed") later = true; }
        done.push(o);
      }
      for (const [l, uids] of Object.entries(removes)) await call("remove_item", l, { item: uids });
      // add_item can't set "completed": set it on what was just added
      if (later) {
        for (const o of done) {
          if (o.op === "remove" || st(o.it) !== "completed") continue;
          const fresh = await L.read(o.list).catch(() => []), h = fresh.find((x) => keyOf(o.list, x) === o.key);
          if (h && st(h) !== "completed") await call("update_item", o.list, { item: h.uid, status: "completed" });
        }
      }
      // read back what was written (the subscription brings it too; this way the next save starts from it)
      for (const l of lists) { try { this.ha[l] = await L.read(l); } catch (e) { /* the subscription will bring it */ } }
    }
    // ---------- Ask (Gemini: script.reptile_assistant, as the card's Ask box, cards/shared.js _ask) ----------
    askOn() {
      if (this.cfg.ask === false) return false;
      const sv = this.card._hass && this.card._hass.services;
      return !sv || !sv.script || !!sv.script.reptile_assistant;
    }
    askBox(w, d) {
      if (this.askEl && this.askEl.ownerDocument === d) return this.askEl;
      const el = (this.askEl = d.createElement("div"));
      el.id = "cbask";
      el.innerHTML = `<div class="sect k-sect" role="heading" aria-level="2" id="cbask_h">Ask</div><div class="card cbask" role="group" aria-labelledby="cbask_h"><label class="vh" for="cbask_t">Log Or Ask Anything</label><textarea id="cbask_t" rows="2" placeholder="Log Or Ask Anything…"></textarea><div class="cbask_acts"><button type="button" class="k-btn pri btn acc" id="cbask_go">Send</button></div><div id="cbask_out" aria-live="polite"></div><p class="muted small">Log in your own words, or ask a question. What Gemini logs is saved to your reptile lists in Home Assistant.</p></div>`;
      const go = () => this.ask(w, d);
      el.addEventListener("click", (e) => {
        const t = e.target && e.target.closest ? e.target : null; if (!t) return;
        if (t.closest("#cbask_go")) go();
        else if (t.closest("#cbask_x")) { this.askConv = null; el.querySelector("#cbask_out").innerHTML = ""; if (w.__reptileToast) w.__reptileToast("Answer Closed"); }
      });
      el.addEventListener("keydown", (e) => { if (e.target && e.target.id === "cbask_t" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } });
      return el;
    }
    async ask(w, d) {
      const el = this.askBox(w, d), box = el.querySelector("#cbask_t"), btn = el.querySelector("#cbask_go"), out = el.querySelector("#cbask_out");
      const toast = (m) => { if (w.__reptileToast) w.__reptileToast(m); };
      const text = box.value.trim();
      if (this.asking) return;
      if (!text) { toast("Type What To Log Or Ask First"); box.focus(); return; }
      this.asking = true; btn.disabled = true; box.disabled = true; btn.textContent = "⏳";
      out.innerHTML = `<div class="muted cbans">⏳ Working On: “${esc(text)}”…</div>`;
      const data = { text }; if (this.askConv) data.conversation_id = this.askConv;
      let res;
      try { const r = await this.link.ws({ type: "call_service", domain: "script", service: "reptile_assistant", service_data: data, return_response: true }); res = (r && r.response) || { error: "No Answer" }; }
      catch (e) { res = { error: this.link.why(e) }; }
      const done = Array.isArray(res.done) ? res.done : [], failed = Array.isArray(res.failed) ? res.failed : [];
      if (res.reply !== undefined) {
        this.askConv = res.conversation_id || null; box.value = "";
        out.innerHTML = `<div class="cbans"><div class="cbans_h"><span class="muted">You: ${esc(text)}</span><button type="button" class="k-btn sec btn" id="cbask_x" aria-label="Close The Answer">✕</button></div>${done.length ? `<div class="ok">${done.map((x) => `✅ ${esc(x)}`).join("<br>")}</div>` : ""}${failed.length ? `<div class="late">${failed.map((x) => `⚠️ Not Logged: ${esc(x)}`).join("<br>")}</div>` : ""}<div>${esc(res.reply || "No answer came back.")}</div></div>`;
        toast(done.length ? `✅ Logged ${done.length} Thing${done.length === 1 ? "" : "s"}${failed.length ? ` · ⚠️ ${failed.length} Not Logged` : ""}` : failed.length ? `⚠️ ${failed.length} Not Logged` : "✅ Gemini Answered");
        // what Gemini wrote is in Home Assistant's lists: read them again
        this.reload().catch(() => {});
      } else {
        out.innerHTML = `<div class="cbans late">⚠️ Couldn't Reach Gemini: ${esc(res.error || "No Answer")}. Nothing Was Logged.</div>`;
        toast(`⚠️ Couldn't Reach Gemini: ${String(res.error || "No Answer").slice(0, 80)}`);
      }
      this.asking = false; btn.disabled = false; box.disabled = false; btn.textContent = "Send";
    }
    // phone-only parts taken off the screens, every time the app draws (docs/design/applook/rep.md, "Hidden")
    watch(w, d) {
      const prune = () => {
        for (const sel of this.haPhotos ? HIDE_PH : HIDE) d.querySelectorAll(sel).forEach((el) => el.remove());
        // the More screen's studio list and its heading; its foot line about this phone
        d.querySelectorAll(".studio").forEach((el) => { const h = el.previousElementSibling; if (h && /\bsect\b/.test(h.className)) h.remove(); el.remove(); });
        d.querySelectorAll(".foot div").forEach((el) => { if (/stays on this phone/i.test(el.textContent)) el.textContent = "Your Reptile Lists In Home Assistant"; });
        d.querySelectorAll(".firsthow li").forEach((el) => { if (/leaves this phone/i.test(el.textContent)) el.innerHTML = "<b>3.</b> Today shows what's due. Everything saves to Home Assistant."; });
        d.querySelectorAll('[data-act="more:settings"] .ms, [data-act="more:settings"] .k-row-sub').forEach((el) => { if (/reminders/i.test(el.textContent)) el.textContent = "Maintenance days, feeding day, payday"; });
        // Settings: the phone's Daily Reminder card
        d.querySelectorAll('[data-act="remon"]').forEach((el) => { const c = el.closest(".card"); if (c) c.remove(); });
        // a group of More rows left empty
        d.querySelectorAll(".mlist").forEach((g) => { if (!g.children.length) { const h = g.previousElementSibling; if (h && /\bsect\b/.test(h.className)) h.remove(); g.remove(); } });
        // the Ask box (script.reptile_assistant): on Animals under the stat strip, and on More above its foot line, as the
        // card has it (one box, moved to the tab on screen, so what's typed and the answer stay)
        const u = this.R && this.R.ui, main = d.querySelector("#app main");
        if (u && !u.more && !u.animal && !u.clutch && main && this.askOn()) {
          const stats = u.tab === "animals" ? main.querySelector(":scope > .k-stats") : null;
          if (u.tab === "more") { const el = this.askBox(w, d); if (!main.contains(el)) main.insertBefore(el, main.querySelector(".foot")); }
          else if (stats) { const el = this.askBox(w, d); if (stats.nextElementSibling !== el) stats.after(el); }
        }
      };
      this.prune = prune; // (once more when the app is up: its first screen is drawn before this.R is set)
      if (w.MutationObserver) new w.MutationObserver(prune).observe(d.body, { childList: true, subtree: true });
      // photo buttons: without Home Assistant's photos (no photo code, or ha_photos: false) photos are kept by the phone
      // app, so a tap says so
      d.addEventListener("click", (e) => {
        if (this.haPhotos) return;
        const b = e.target && e.target.closest && e.target.closest('[data-act="photo"], [data-act^="ph"], [data-act="fspic"]');
        if (!b) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (w.__reptileToast) w.__reptileToast("📷 Photos Are Kept In The Corkbark App");
      }, true);
    }
  }
  // what the dashboard leaves out (phone-only): Pro and purchases, backups and restores, the Home Assistant link screen,
  // Send Feedback, What's New, sample animals, the build line (and the Photos tab without the photo code), a caption's editor
  const HIDE0 = ['[data-act="more:backup"]', '[data-act="more:pro"]', '[data-act="more:feedback"]', '[data-act="more:sync"]', '[data-act="whatsnew"]', '[data-act="studio"]', '[data-act="samples"]', '[data-act="buildline"]', '[data-act="protest"]'];
  const HIDE = HIDE0.concat('[data-act="atab"][data-t="photos"]'), HIDE_PH = HIDE0.concat('[data-act="phcap"]');
  // the phone's system bar under the card: the inset Home Assistant's page has, and on a touch screen at least 48px (Home
  // Assistant's phone app can report 0 while its page draws under the bar)
  const IB_CSS = ":host{--cb-ib:max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px))}@media (pointer:coarse){:host{--cb-ib:max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px),48px)}}";
  // the frame is the screen: no outer page scroll, the tab bar at the frame's foot
  const DASH_CSS = "html,body{min-height:100%}body.dash{overscroll-behavior:contain}"
    // the Ask box on More
    + "#cbask textarea{display:block;width:100%;box-sizing:border-box;min-height:64px;padding:10px 12px;border-radius:12px;border:1px solid #2a5838;background:#060e08;color:var(--ink);font:inherit;resize:vertical}"
    + "main>.k-stats+#cbask>.sect{margin-top:4px}main>.k-stats+#cbask{margin-bottom:12px}"
    + ".cbask_acts{display:flex;justify-content:flex-end;margin-top:8px}.cbans{margin-top:10px;overflow-wrap:anywhere}.cbans>div{margin-top:6px}.cbans_h{display:flex;align-items:center;justify-content:space-between;gap:8px}.cbans_h .btn{min-width:48px;min-height:48px;padding:0}";

  CB.host = (card) => card.__corkbark || (card.__corkbark = new Host(card));
  CB.isApp = (card) => !!(card && card._config && card._config.layout === "app" && CB.source);
  CB.diff = diff; CB.keyOf = keyOf; CB.LISTS = LISTS; CB.LINK_ALIASES = LINK_ALIASES; CB.SCHEDULE = SCHEDULE;

  // ---------- the Reptile Room card hands itself over when set to layout: "app" ----------
  const patch = (Card) => {
    const Pr = Card && Card.prototype;
    if (!Pr || Pr.__corkbarkPatched) return;
    Pr.__corkbarkPatched = true;
    let o = Pr, desc = null; while (o && !desc) { desc = Object.getOwnPropertyDescriptor(o, "hass"); o = Object.getPrototypeOf(o); }
    const setH = desc && desc.set, cc = Pr.connectedCallback, dc = Pr.disconnectedCallback, rr = Pr._render;
    Object.defineProperty(Pr, "hass", {
      configurable: true, enumerable: desc ? desc.enumerable : false,
      get() { return desc && desc.get ? desc.get.call(this) : this._hass; },
      set(h) {
        if (!CB.isApp(this)) { if (setH) setH.call(this, h); else this._hass = h; return; }
        // a card already drawn the usual way (the add-on loaded after it): its own subscriptions stop
        if (this._subs && !this.__corkbark && dc) { try { dc.call(this); } catch (e) { /* gone */ } }
        CB.host(this).setHass(h);
      },
    });
    Pr.connectedCallback = function () { if (CB.isApp(this)) { if (this.__corkbark) this.__corkbark.connected(); return; } return cc && cc.call(this); };
    Pr.disconnectedCallback = function () { if (CB.isApp(this)) { if (this.__corkbark) this.__corkbark.disconnected(); return; } return dc && dc.call(this); };
    Pr._render = function () { if (CB.isApp(this)) return; return rr && rr.apply(this, arguments); };
    // a card Home Assistant made and filled before this add-on arrived (it loads after the main bundle, and the dashboard
    // doesn't wait for it): take it over now rather than at its next update, which may be a long time coming
    takeOverLate(Card);
  };
  const takeOverLate = (Card) => {
    const found = [], q = [W.document]; let seen = 0;
    while (q.length && seen < 20000) {
      const r = q.shift();
      for (const e of r.querySelectorAll ? r.querySelectorAll("*") : []) { seen++; if (e instanceof Card) found.push(e); if (e.shadowRoot) q.push(e.shadowRoot); }
    }
    for (const c of found) if (CB.isApp(c) && !c.__corkbark && (c._hass || c.hass)) { try { c.hass = c._hass || c.hass; } catch (e) { /* next */ } }
  };
  if (W.customElements) {
    const C = W.customElements.get("reptile-room-card");
    if (C) patch(C); else W.customElements.whenDefined("reptile-room-card").then(() => patch(W.customElements.get("reptile-room-card"))).catch(() => {});
  }
})();
