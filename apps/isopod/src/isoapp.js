// Isopod app shell: the phone Store (app/www/store.js, Siphon's, as it is), the Home Assistant stand-in (isohass.js) running
// the card's scripts on the phone (isoscripts.js), the Isopod Grove card in its app layout (isolayout.js), and the phone
// parts: toasts with Undo, Android Back, the free-tier gate (one place: PRO below), backup and restore, export through the
// share sheet, sample colonies, Send Feedback, Phone Data, the home-screen widget. No Home Assistant link in this build.
(function () {
  "use strict";
  const CFG = window.ISO_CONFIG || { appName: "Leaflitter", freeColonies: 5, build: { number: 0, test: true } };
  const BRAND = String(CFG.appName || "Leaflitter").replace(/ Test$/, ""); // the app's name without "Test"
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CAP = window.Capacitor || null, P = (CAP && CAP.Plugins) || {};
  const native = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
  const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const localDay = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  const pref = (k, v) => { try { if (v === undefined) return LS ? LS.getItem(`isopod/${k}`) : null; if (LS) { if (v === null) LS.removeItem(`isopod/${k}`); else LS.setItem(`isopod/${k}`, v); } } catch (e) { /* no storage */ } return null; };

  if (window.customElements && !customElements.get("ha-card")) {
    customElements.define("ha-card", class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<style>:host { display: block; }</style><slot></slot>"; } });
  }
  const store = new FishStore.Store(FishStore.defaultBackend(window));
  const local = IsoHass.createLocalHass(store, IsoScripts, { onChange: () => changed(), onRename: (step, mv) => buyersRename(step, mv) });
  let card = null;
  /*@test*/
  let LINK = null; // the owner-only link: a test build loads it from link.js (scripts/build.js); a store build has none
  /*@end-test*/

  // ---------- toast (the card's "hass-notification" messages, with Undo) ----------
  let toastTimer = null;
  function toast(d) {
    const t = $("toast"), m = typeof d === "string" ? { message: d } : d || {};
    $("toastmsg").textContent = String(m.message || "");
    const act = $("toastact");
    if (m.action && m.action.text) { act.textContent = m.action.text; act.onclick = () => { hideToast(); try { m.action.action(); } catch (e) { /* the card says why */ } }; act.classList.remove("hidden"); }
    else { act.onclick = null; act.classList.add("hidden"); }
    // a second action (the add toast's "Arrival Checklist", isoarrive.js)
    const act2 = $("toastact2");
    if (act2 && m.action2 && m.action2.text) { act2.textContent = m.action2.text; act2.onclick = () => { hideToast(); try { m.action2.action(); } catch (e) { /* the card says why */ } }; act2.classList.remove("hidden"); }
    else if (act2) { act2.onclick = null; act2.classList.add("hidden"); }
    t.classList.remove("hidden");
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, m.exact ? +m.duration : Math.max(3000, +m.duration || 4500));
    fitToast();
    sayInDialog(String(m.message || ""));
  }
  // (Duet E8 #1) VoiceOver hears nothing outside an open aria-modal popup, so while one is open the toast's words are also
  // said from a hidden status line inside it (Corkbark's sheets do the same with #sherr). If the popup closes before the
  // line speaks, the app's own toast says it again once the popup is gone.
  let dlgTimer = null;
  function sayInDialog(msg) {
    clearTimeout(dlgTimer);
    const open = (r) => (r ? [...r.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter((x) => !x.closest(".hidden, [hidden], [inert]")) : []);
    const top = () => (window.APPKIT && APPKIT.topModal && APPKIT.topModal()) || open(document)[0] || open(card && card.shadowRoot).pop() || null;
    const d = msg && top(); if (!d) return;
    let live = d.querySelector(":scope > .iso-dlglive");
    if (!live) { live = document.createElement("div"); live.className = "iso-dlglive"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); live.style.cssText = "position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;"; d.appendChild(live); }
    live.textContent = "";
    dlgTimer = setTimeout(() => {
      if (live.isConnected) { live.textContent = msg; return; }
      const d2 = top(); // (the popup was drawn again or closed)
      if (d2) { const again = d2.querySelector(":scope > .iso-dlglive"); if (again) { again.textContent = msg; return; } return sayInDialog(msg); }
      const tm = $("toastmsg"); if (tm && !$("toast").classList.contains("hidden") && tm.textContent === msg) { tm.textContent = ""; setTimeout(() => { tm.textContent = msg; }, 30); }
    }, 60);
  }
  function hideToast() { clearTimeout(toastTimer); $("toast").classList.add("hidden"); fitToast(); }
  // (as Siphon: popups and sheets end above the toast, however tall it is, and the Log button rises over it)
  function fitToast() {
    // (the shared kit's .k-toast: just above + Log; with a sheet, a card popup or the Pet Sitter Sheet open it stays at the
    // very bottom, .k-low, and those end above it)
    const t = $("toast"), sr = card && card.shadowRoot;
    const low = !$("appsheet").classList.contains("hidden") || document.documentElement.classList.contains("sitter-open") || !!(sr && sr.querySelector('.overlay:not(.k-dpage), [role="dialog"][aria-modal="true"]:not(.k-detail)')); // (a colony's page has the tab bar and + Log under it: the toast sits above + Log, as on the list)
    t.classList.toggle("k-low", low);
    const shown = !t.classList.contains("hidden");
    const h = shown ? Math.max(0, Math.ceil(window.innerHeight - t.getBoundingClientRect().top) + 8) : 0;
    const lift = shown && low ? Math.ceil(t.getBoundingClientRect().height) + 8 : 0;
    const pad = shown && !low ? h + 4 : 0; // (a page's end clears the toast above + Log while it shows)
    for (const el of [card, document.documentElement]) if (el) { el.style.setProperty("--arc-overlay-bottom", `${h}px`); el.style.setProperty("--toastlift", `${lift}px`); el.style.setProperty("--k-toastclear", `${pad}px`); }
  }
  // a tap on the message (not its Undo) puts it away
  $("toast").addEventListener("click", (e) => { if (e.target !== $("toastact") && e.target !== $("toastact2")) hideToast(); });
  window.addEventListener("resize", () => fitToast());
  if (window.MutationObserver) new MutationObserver(() => fitToast()).observe($("appsheet"), { attributes: true, attributeFilter: ["class"] }); // (the app's own sheets too)
  document.addEventListener("hass-notification", (e) => toast(e.detail || {}));

  // ---------- Pro: the free-tier gate, in this one place ----------
  // Free: CFG.freeColonies active (not archived) colonies. Test builds are Pro for everyone ("Preview Free" shows the limit).
  // Store builds: Pro isn't on sale yet (CFG.proOnSale false), so the limit applies with no way past it: a decision for Stephen.
  // Store builds with Pro on sale (CFG.proOnSale): Google Play Billing / the App Store through isobilling.js (Siphon's rules,
  // the products in app.config.json). Test builds never load it.
  // A store build stamped proForAll (exactly true: the closed test, roomapps-play.yml) is Pro for every tester, no billing.
  // Code between the test-only markers is cut from store builds (scripts/roomapp-store.js).
  // Pro For Everyone on a Google Play build lasts 60 days from the build's date (build.json "date", stamped at build time):
  // after that the build is a normal store build and the Pro sheet works as usual (Stephen, Jan 1 2027; test7003). A Play
  // build with no readable date fails closed. iPhone (TestFlight) builds are not changed.
  const PRO_ALL_DAYS = 60;
  const proAllLive = (b, now = Date.now()) => { if (!b || b.store !== "play") return true; const d = String(b.date || ""), t = d.length === 10 ? Date.parse(`${d}T00:00:00Z`) : NaN; return Number.isFinite(t) && now < t + PRO_ALL_DAYS * 864e5; };
  const TEST = !!(CFG.build && CFG.build.test), BETA = !TEST && !!CFG.build && CFG.build.proForAll === true && proAllLive(CFG.build), IOS = !!(CAP && CAP.getPlatform && CAP.getPlatform() === "ios");
  let BILL = null;
  let proWas = null; // (Pro before the store's last answer: proBackSay)
  const PRO = {
    limit: +CFG.freeColonies > 0 ? +CFG.freeColonies : Infinity,
    get active() { return TEST ? pref("previewFree") !== "1" : BETA || !!(BILL && BILL.owned); },
    // sample colonies never count toward the free limit
    // (springtail cultures don't count either: they're cleanup crew, not a colony you keep; Stephen, Dec 30 2026)
    counts(x) { try { const d = JSON.parse(x.description || "{}"); return !d.archived && d.sample !== true && d.kind !== "springtail"; } catch (e) { return true; } },
    activeCount() { return store.lists.tanks.filter((x) => PRO.counts(x)).length; },
    canAdd(n = 1) { return PRO.active || PRO.activeCount() + n <= PRO.limit; },
    // a refusal at the limit opens the Pro sheet, saying why (never a dead-end toast; Dec 30 2026)
    show(why) { proSheet(false, why); }, // (a Pro feature's prompt: Claims And Holds)
    refuse(why) { const m = String(why || `The Free Version Keeps ${PRO.limit} Active Colonies: Archive One, Or Get Pro For Unlimited`).replace(/^[⭐⚠️\uFE0F\s]+/u, ""); toast(`⭐ ${m}`); proSheet(false, m); },
  };
  window.IsoPro = PRO;
  if (!TEST && !BETA && CFG.proOnSale && window.IsoBilling && P.NativePurchases) {
    BILL = IsoBilling.create({ plugin: P.NativePurchases, storage: LS, ios: IOS, toast: (m) => toast(m), onChange: () => { render(); setTimeout(() => checkLapse(), 0); if (sheetOpen() && $("sheett").textContent.includes("Pro")) proSheet(true); if (CB) CB.start().catch(() => {}); proBackSay(); } });
  }
  proWas = PRO.active;
  PRO.billing = () => BILL;

  function guardCard(c) {
    const wrap = (name, test) => { const orig = c[name]; if (typeof orig !== "function") return; c[name] = function (...a) { if (!test.apply(this, a)) { PRO.refuse(); return Promise.resolve(false); } return orig.apply(this, a); }; };
    // (a springtail culture never counts, so adding one is never refused)
    wrap("_add", function () { return ((this.shadowRoot && this.shadowRoot.getElementById("newkind")) || {}).value === "springtail" || PRO.canAdd(); });
    wrap("_buyNewBin", (o) => /\bspringtails?\b|\bcollembola\b/i.test(String((o && o.what) || "")) || PRO.canAdd()); // (a springtail purchase starts a culture: Duet E9 #1)
    // a split into a new bin makes one more colony
    // (only when Into is the new bin: a name left in the new bin's box after picking an existing colony isn't used)
    wrap("_split", (b, qty, into) => !(into === "\u0001new" || !into) || !!(b && b._d && b._d.kind === "springtail") || PRO.canAdd());
    // at the limit, Add A Colony and Split › ➕ New Bin say so before anything is typed (as Siphon's and Corkbark's Add do),
    // with the Pro sheet a tap away; a springtail culture can still be added (Duet E14 #4)
    c._freeNotice = function (kind) {
      if (kind === "springtail" || PRO.canAdd()) return "";
      setTimeout(() => { const r = this.shadowRoot, b = r && r.getElementById("freepro"); if (b && !b._w) { b._w = true; b.addEventListener("click", () => PRO.show(`The Free Version Keeps ${PRO.limit} Active Colonies: Archive One, Or Get Pro For Unlimited`)); } }, 0);
      return `<div class="pro-why" role="note" style="margin:4px 0 10px"><b>⭐ The Free Version Keeps ${PRO.limit} Active Colonies, And You Have ${PRO.activeCount()}.</b> Archive one, or get ${esc(BRAND)} Pro for unlimited. Springtail cultures don't count.<button type="button" class="link" id="freepro" style="display:block;min-height:48px">⭐ See ${esc(BRAND)} Pro</button></div>`;
    };
    // unarchiving one brings a colony back
    wrap("_archiveBin", (b) => !(b && b._d && b._d.archived) || b._d.kind === "springtail" || PRO.canAdd());
    // Undo on "Archived …" brings the colony back: the same gate
    const act0 = c._toastAct;
    c._toastAct = function (message, fn) { const nm = /^✅ Archived (.+)$/.exec(String(message)), it = nm && store.lists.tanks.find((x) => x.summary === nm[1]), spring = !!it && /"kind":"springtail"/.test(it.description || ""); return act0.call(this, message, nm && !spring ? () => (PRO.canAdd() ? fn() : PRO.refuse()) : fn); };
    // the card's Download buttons: on the phone, the share sheet (Save To Files, Drive, email)
    c._exDownload = function (k) { if (!["bins", "log", "money"].includes(k)) return action("backup"); const x = this._exportData(k); return shareFile(x.name, x.csv ? "\uFEFF" + x.text : x.text, x.csv ? "text/csv" : "application/json"); };
    // the New Arrival Checklist (isoarrive.js): a new colony's offer card and the add toast's second action
    if (window.ARC && window.ARC.ISOARRIVE) window.ARC.ISOARRIVE.wire(c);
    if (window.ARC && window.ARC.ISOLABEL) window.ARC.ISOLABEL.wire(c); // (Add Several Bins' toast: Print Labels)
    if (window.ARC && window.ARC.ISOSELL && window.ARC.ISOSELL.wire) window.ARC.ISOSELL.wire(c); // (the Sale form: Buyer Book names; a sale to a waiting buyer offers Remove From Waitlist)
  }

  // ---------- files: share sheet (phone) or download (browser preview) ----------
  async function shareFile(name, text, mime) {
    try {
      if (native && P.Filesystem && P.Share) {
        const w = await P.Filesystem.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" });
        await P.Share.share({ title: name, files: [w.uri], dialogTitle: "Save Or Send" });
        toast(`✅ Ready To Save: ${name}`);
      } else {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.style.display = "none";
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        toast(`✅ Downloaded ${name}`);
      }
      return true;
    } catch (e) {
      if (/cancel/i.test(String((e && e.message) || e))) { toast("Not Saved: The Share Was Cancelled"); return false; }
      toast(`⚠️ Couldn't Save The File: ${(e && e.message) || e}`); return false;
    }
  }

  // a binary file (the Pet Sitter Sheet's PDF or image) from base64: the share sheet, or a download. → the toast's words
  // (the sheet's screen shows them: "Ready To Save: …", or "Not Shared: …" when the share was cancelled)
  async function shareB64(name, base64, mime) {
    try {
      if (native && P.Filesystem && P.Share) {
        const w = await P.Filesystem.writeFile({ path: name, data: base64, directory: "CACHE" }); // no encoding: base64 data
        await P.Share.share({ title: name, files: [w.uri], dialogTitle: "Save Or Send" });
        return `Ready To Save: ${name}`;
      }
      const bin = atob(base64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([u8], { type: mime })); a.download = name; a.style.display = "none";
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      return `Downloaded ${name}`;
    } catch (e) {
      if (/cancel/i.test(String((e && e.message) || e))) return "Not Shared: The Share Was Cancelled";
      throw new Error(`The File Couldn't Be Shared (${(e && e.message) || e})`);
    }
  }

  // ---------- the phone's own settings files (sitter.json, buyers.json, room.json): a spare copy (<file>.new) is written first,
  // so a write cut off by a kill or a full phone never loses the old copy; a file that can't be read uses the spare, and one
  // with no good copy says so at start (store.problems: the start toast and Phone Data) and is kept as <file>.damaged.json
  // (Duet E13 #8) ----------
  async function sideRead(file, what) {
    const B = store.backend, rd = async (f) => { try { return { t: await B.read(f) }; } catch (e) { return { err: e }; } };
    const ok = (t) => { if (t == null) return null; try { const j = JSON.parse(t); return j && typeof j === "object" && !Array.isArray(j) ? j : null; } catch (e) { return null; } };
    const main = await rd(file), mj = main.err ? null : ok(main.t);
    if (mj) return mj;
    if (!main.err && main.t == null) { const sp = await rd(`${file}.new`), sj = sp.err ? null : ok(sp.t); return sj || {}; } // (nothing saved yet, or only the spare)
    const sp = await rd(`${file}.new`), sj = sp.err ? null : ok(sp.t);
    if (sj) return sj;
    try { if (!main.err && main.t) await B.write(file.replace(/\.json$/, ".damaged.json"), String(main.t)); } catch (e) { /* kept as it was */ }
    store.problems = store.problems || [];
    const said = `${file} couldn't be read and had no good spare, so ${what} start empty${!main.err && main.t ? ` (the damaged text was kept as ${file.replace(/\.json$/, ".damaged.json")})` : ""}`;
    if (!store.problems.includes(said)) store.problems.push(said);
    return {};
  }
  async function sideWrite(file, text) { await store.backend.write(`${file}.new`, text); await store.backend.write(file, text); }
  // ---------- Pet Sitter Sheet details (contacts, notes, dates): sitter.json on this phone, in the backup file, never synced ----------
  const SITTER_FILE = "sitter.json";
  const sitterNorm = (x) => (window.SitterSheet && SitterSheet.norm ? SitterSheet.norm(x) : x && typeof x === "object" && !Array.isArray(x) ? x : {});
  let SITTER = sitterNorm({});
  async function sitterRead() { try { SITTER = sitterNorm(await sideRead(SITTER_FILE, "the Pet Sitter Sheet's details")); } catch (e) { SITTER = sitterNorm({}); } return SITTER; }
  async function sitterSave(x) { const n = sitterNorm(x); await sideWrite(SITTER_FILE, JSON.stringify(n)); SITTER = n; widgetSoon(); remSoon(); return true; } // (Away Dates change what's due: isoroom.js)
  const sitterLoad = () => SITTER;
  // ---------- Buyer Book (names, notes, who's waiting for what): buyers.json on this phone, in the backup file, never synced ----------
  const BUYERS_FILE = "buyers.json";
  const buyersNorm = (x) => (ARC.ISOSELL && ARC.ISOSELL.norm ? ARC.ISOSELL.norm(x) : x && typeof x === "object" && !Array.isArray(x) ? x : {});
  let BUYERS = buyersNorm({});
  async function buyersRead() { try { BUYERS = buyersNorm(await sideRead(BUYERS_FILE, "the Buyer Book's buyers")); } catch (e) { BUYERS = buyersNorm({}); } return BUYERS; }
  async function buyersSave(x) { const n = buyersNorm(x); await sideWrite(BUYERS_FILE, JSON.stringify(n)); BUYERS = n; return true; }
  const buyersLoad = () => BUYERS;
  // a bin renamed in Edit Bin takes its claims, holds, paid claims and Waitlist wants along, in the rename's one save (Duet
  // E19 #1, Stephen: "a blocker"; isohass.js todo.batch): buyers.move.json marks the move before the lists are saved, so an
  // app stopped part-way moves them at its next start once the rename is there (and forgets it when the rename isn't)
  const MOVE_FILE = "buyers.move.json";
  async function buyersRename(step, mv) {
    if (step === "before") { await store.backend.write(MOVE_FILE, JSON.stringify({ from: mv.from, to: mv.to })); return 0; }
    if (step !== "after") { await store.backend.write(MOVE_FILE, ""); return 0; }
    const S = window.ARC && window.ARC.ISOSELL, r = S && S.renameMove ? S.renameMove(BUYERS, store.lists.tanks || [], mv.from, mv.to) : null;
    if (r) await buyersSave(r.book);
    try { await store.backend.write(MOVE_FILE, ""); } catch (e) { /* the next start finds nothing left to move */ }
    return r ? r.n : 0;
  }
  async function buyersMoveFinish() {
    let mv = null; try { const t = await store.backend.read(MOVE_FILE); mv = t ? JSON.parse(t) : null; } catch (e) { mv = null; }
    if (!mv || typeof mv !== "object" || !mv.from || !mv.to) return;
    const names = new Set((store.lists.tanks || []).map((x) => x.summary));
    try { await buyersRename(names.has(mv.to) && !names.has(mv.from) ? "after" : "cancel", mv); } catch (e) { /* kept for the next start */ }
  }
  // Room readings (isoroom.js): room.json on this phone and in the backup file, like sitter.json
  const ROOM_FILE = "room.json";
  const roomNorm = (x) => (window.IsoRoom ? IsoRoom.norm(x) : x && typeof x === "object" && !Array.isArray(x) ? x : {});
  let ROOM = roomNorm({});
  async function roomRead() { try { ROOM = roomNorm(await sideRead(ROOM_FILE, "the room readings")); } catch (e) { ROOM = roomNorm({}); } return ROOM; }
  async function roomSave(x) { const n = roomNorm(x); await sideWrite(ROOM_FILE, JSON.stringify(n)); ROOM = n; return true; }
  const roomLoad = () => ROOM;
  // ---------- Maintenance Days (tests 2960-2962): {days: [Mon = 1 … Sun = 7], mode}, this phone's setting, in the backup file ----------
  // due dates of routine care (misting, protein, calcium, top-up) move onto these days (IsopodLogic.maintSnap via the card's dueOf)
  // (read once and kept: the card's dueOf asks for it for every colony and day)
  let MAINT = null;
  function maint() { const L = window.IsopodLogic; if (MAINT) return { days: MAINT.days.slice(), mode: MAINT.mode }; let x = null; try { x = JSON.parse(pref("maint") || "null"); } catch (e) { x = null; } const n = L ? L.maintNorm(x) : { days: [], mode: "closest" }; if (L) MAINT = n; return { days: n.days.slice(), mode: n.mode }; }
  function maintSave(x) { const L = window.IsopodLogic, n = L ? L.maintNorm(x) : x; if (!n.days.length && n.mode === "closest") pref("maint", null); else pref("maint", JSON.stringify(n)); MAINT = L ? n : null; widgetSoon(); remSoon(); if (card) card._render(); return n; }
  function maintSheet() {
    const L = window.IsopodLogic, cur = maint(), pick = { days: cur.days.slice(), mode: cur.mode };
    const draw = () => {
      sheet("🗓️ Maintenance Days", `<p class="muted">The days you do your care.</p>
        <div class="mdchips" role="group" aria-label="Maintenance Days">${L.MAINT_WD.map((w, i) => `<button type="button" data-md="${i + 1}" aria-pressed="${pick.days.includes(i + 1)}">${w}</button>`).join("")}</div>
        <p class="muted" style="margin:12px 0 0">Move Due Dates</p>
        <div class="mdseg" role="group" aria-label="Move Due Dates">${[["earlier", "Earlier"], ["closest", "Closest"], ["later", "Later"]].map(([k, t]) => `<button type="button" data-mm="${k}" aria-pressed="${pick.mode === k}">${t}</button>`).join("")}</div>
        <p class="muted">Jobs still follow their schedules; their due dates move to these days.</p>
        <p class="muted" id="md_one">With one day a week, a job lands every 1 or 2 weeks; its schedule line says which.</p>
        <button class="btn primary" id="mdsave">Save</button>`);
      document.querySelectorAll("#sheetbody [data-md]").forEach((b) => { b.onclick = () => { const n = +b.dataset.md; pick.days = pick.days.includes(n) ? pick.days.filter((x) => x !== n) : pick.days.concat(n).sort((a, c) => a - c); b.setAttribute("aria-pressed", String(pick.days.includes(n))); }; });
      document.querySelectorAll("#sheetbody [data-mm]").forEach((b) => { b.onclick = () => { pick.mode = b.dataset.mm; document.querySelectorAll("#sheetbody [data-mm]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.mm === pick.mode))); }; });
      $("mdsave").onclick = () => {
        try { const n = maintSave(pick); closeSheet(); toast(L.maintOn(n) ? `✅ Maintenance Days: ${L.maintLabel(n)}` : "✅ Maintenance Days Off"); }
        catch (e) { toast(`⚠️ Not Saved: ${(e && e.message) || e}`); }
      };
    };
    if (!L) return toast("⚠️ Maintenance Days Aren't In This Build");
    draw();
  }
  const sitterSome = (x) => !!x && !(window.SitterSheet && SitterSheet.isEmpty ? SitterSheet.isEmpty(x) : !Object.keys(x).length);

  // ---------- backup and restore (the card's Full Backup format, "isopod-backup") ----------
  const LIST_OF = { bins: "tanks", log: "log", supplies: "supplies", deleted: "deleted" };
  // skipSamples: the backup file a person saves leaves sample colonies (and entries on them) out; the copy kept before a
  // restore has everything
  function backupDoc({ skipSamples = false } = {}) {
    const l = store.lists, keep = skipSamples ? notSample() : () => true;
    return { format: "isopod-backup", v: 1, app: CFG.appName, made: new Date().toISOString(), lists: { bins: l.tanks.filter((x) => keep("tanks", x)), log: l.log.filter((x) => keep("log", x)), supplies: l.supplies.filter((x) => keep("supplies", x)), deleted: l.deleted, notes: [] }, sitter: SITTER, buyers: BUYERS, room: ROOM, remind: { on: pref("remind") === "on", at: /^\d{2}:\d{2}$/.test(pref("remindAt") || "") ? pref("remindAt") : "09:00", each: pref("remEach") === "1" }, maint: maint(), ...(ARC.ISOOWN ? { ownSpecies: ARC.ISOOWN.all() } : {}) };
  }
  // the backup file: the lists plus every photo on this phone (photos stay on the phone otherwise, never synced)
  const PHOTO_KEY = /^(tank:iso-[^:]+|row:iso-[^:]+:[^:]+)$/, PHOTO_DATA = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  async function backupFile() {
    const doc = backupDoc({ skipSamples: true });
    try { const ph = ARC.photos; if (ph && ph.available()) doc.photos = (await ph.all()).filter((x) => PHOTO_KEY.test(x.key)).map((x) => (ph.out ? ph.out(x) : { key: x.key, at: x.at, data: x.data })); }
    catch (e) { doc.photosError = String((e && e.message) || e); }
    return doc;
  }
  // ---------- the weekly Automatic Backup (free; lib/autobackup.js from apps/shared, Siphon's rules) ----------
  // Once a week (start or resume, the phone has colonies or entries, the last copy 7+ days old) the lists are kept on this
  // phone as auto-backup.json (no photos, no samples) with the copy before it. More → Automatic Backup restores either one
  // through Restore This Backup? (the copy from before it and Undo Restore come with it) or shares the latest.
  let AB = null, abSeen = null;
  function abSetup() {
    if (AB || !window.AutoBackupKit) return AB;
    const real = () => store.lists.tanks.filter((x) => !isSampleIt(x)).length;
    AB = window.AutoBackupKit.create({
      backend: store.backend, format: "isopod-backup", slug: BRAND.toLowerCase().replace(/[^a-z0-9]+/g, "-"), storage: LS, tryKey: "isopod/autoBackupTry",
      doc: async () => JSON.stringify({ ...backupDoc({ skipSamples: true }), exported: new Date().toISOString(), auto: true }),
      count: (d) => (Array.isArray(d.lists.bins) ? d.lists.bins.length : 0), main: real,
      empty: () => !real() && !store.lists.log.some((x) => !isSampleIt(x)),
      unsafe: () => (store.problems && store.problems.length > 0) || Object.keys(store.lost || {}).length > 0,
      note: (m) => { if (/^Error: /.test(m)) pref("autoBackupNote", m.replace(/^Error: /, "")); },
    });
    return AB;
  }
  async function abRead() { if (!abSetup()) return null; try { abSeen = { latest: await AB.stamp("latest"), older: await AB.stamp("older") }; } catch (e) { abSeen = { latest: null, older: null }; } moreRedraw("autobackup"); return abSeen; }
  // redraw only when More shows that row: a redraw elsewhere could land between the two taps of a double tap
  const moreRedraw = (row) => { try { if (card && card.shadowRoot && card.shadowRoot.querySelector(`[data-app="${row}"]`)) render(); } catch (e) { /* drawn next time */ } };
  async function autoBackup() { if (!abSetup()) return false; const made = await AB.run().catch(() => false); if (made) pref("autoBackupNote", null); if (made || !abSeen) await abRead(); return made; }
  const abLine = () => { const a = abSeen && abSeen.latest, o = abSeen && abSeen.older, w = window.AutoBackupKit && window.AutoBackupKit.when; return !abSeen ? "Checking…" : a ? `${w(a.at)} · No Photos${o ? ` · Older: ${w(o.at)}` : ""}` : "None Yet (Made Weekly)"; };
  function autoSheet() {
    const a = abSeen && abSeen.latest, o = abSeen && abSeen.older, bad = pref("autoBackupNote");
    sheet("🗓️ Automatic Backup", `<p class="muted">Once a week ${esc(BRAND)} keeps a copy of your colonies, log and supplies on this phone, and the copy before it. It has no photos: Save A Backup File has those.</p>
      <p id="auto_info">Automatic Backup: ${esc(abLine())}</p>${bad ? `<p class="muted">⚠️ The last automatic backup didn't work: ${esc(bad)}. ${esc(BRAND)} tries again next week.</p>` : ""}
      ${a ? `<button class="btn" id="abrestore">↩️ Restore Automatic Backup</button>` : ""}${a && o ? `<button class="btn" id="abolder">↩️ Restore Older Automatic Backup</button>` : ""}${a ? `<button class="btn" id="abshare">📤 Share Automatic Backup</button>` : ""}`);
    const go = (which) => async () => { const x = await AB.stamp(which).catch(() => null); if (!x) { toast("⚠️ There's No Automatic Backup To Restore"); return; } closeSheet(); await restore(x.text, { auto: window.AutoBackupKit.when(x.at) }); };
    const r = $("abrestore"), ro = $("abolder"), sh = $("abshare");
    if (r) r.onclick = go("latest"); if (ro) ro.onclick = go("older");
    if (sh) sh.onclick = async () => { const x = await AB.stamp("latest").catch(() => null); if (!x) { toast("⚠️ There's No Automatic Backup To Share"); return; } try { await shareFile(AB.shareName(x), x.text, "application/json"); } catch (e) { toast("⚠️ Couldn't Share The Automatic Backup"); } };
  }
  // ---------- Cloud Backup (Leaflitter Pro; Android): Siphon's, ported ----------
  // Every night and after changes, the colonies, log, supplies, the Buyer Book, Room and the other settings, and photos go
  // to one backup file on Google Drive or to a folder Android's picker offers. Rules: Siphon's drivebackup.js
  // (lib/drivebackup.js, SiphonFolderBackup.forApp); the card: lib/cloudui.js; the copying: the RoomBackup plugin (Siphon's
  // Java, made by apps/shared/android/roombackup.js). Restoring is free: the chosen copy opens Restore This Backup? (the
  // copy from before it and Undo Restore come with it). No plugin (iPhone): no row.
  let CB = null, cloudSaid = "";
  function cloudSetup() {
    if (CB || !P.RoomBackup || !window.SiphonFolderBackup || !window.CloudBackupUI) return CB;
    const lists = () => backupDoc({ skipSamples: true }).lists;
    // the rest of a backup (Sitter, Buyer Book, Room…), without its date, so the fingerprint only changes with the data
    const extra = () => { const { format, v, app, made, lists: l, ...rest } = backupDoc({ skipSamples: true }); return { v: 1, ...rest }; };
    const kit = window.SiphonFolderBackup.forApp({
      prefix: "leaflitter", app: BRAND, pro: `${BRAND} Pro`, format: "isopod-backup", version: 1, main: ["colony", "colonies"], where: "More → Cloud Backup",
      data: {
        lists,
        count: (l) => ({ main: l.bins.length, log: l.log.length, other: l.supplies.length }),
        hashParts: (l) => [l.bins, l.log, l.supplies, l.deleted],
        empty: () => ({ bins: [], log: [], supplies: [], deleted: [], notes: [] }),
        plans: false,
      },
    });
    const photoSrc = () => { const ph = ARC.photos; if (!ph) return null; return { available: () => ph.available(), count: async () => (await ph.all()).filter((x) => PHOTO_KEY.test(x.key)).length, all: async () => (await ph.all()).filter((x) => PHOTO_KEY.test(x.key)), out: ph.out ? (x) => ph.out(x) : null }; };
    // a copy, read as Restore reads it (the raw text kept: Restore This Backup? takes the file's text)
    const parse = (t) => { const r = readBackup(t, { allowEmpty: true }); return r.ok ? { ...r, ok: true, text: t, counts: r.parsed.counts, exported: null } : r; };
    CB = window.CloudBackupUI.create({
      plugin: P.RoomBackup, kit, app: BRAND, pro: `${BRAND} Pro`, words: { main: ["Colony", "Colonies"], mainLower: "colonies" },
      cls: { pri: "btn primary", sec: "btn", row: "cbk-row" },
      folderDeps: { extra, photos: photoSrc, isPro: () => PRO.active, unsafe: () => (store.problems && store.problems.length > 0) || Object.keys(store.lost || {}).length > 0, note: (m) => { if (/^Error: /.test(m)) pref("cloudBackupNote", m.replace(/^Error: /, "")); } },
      parse,
      isEmpty: (r) => !(r.counts.tanks + r.counts.log + r.counts.supplies),
      // a folder copy's photos come from its photo copy: put into the text Restore reads
      openRestore: (r, label) => { let t = r.text; try { const d = JSON.parse(t); d.photos = r.photos || []; t = JSON.stringify(d); } catch (e) { /* the copy as it is */ } restore(t, { cloud: label }); },
      openPro: () => proSheet(false, "Cloud Backup comes with Pro."),
      toast: (m, ms) => toast(ms ? { message: m, duration: ms } : m),
      redraw: () => { if (sheetOpen() && $("sheett").textContent === "☁️ Cloud Backup") $("sheetbody").innerHTML = CB.html(); const l = cloudLine(); if (l !== cloudSaid) { cloudSaid = l; moreRedraw("cloud"); } },
    });
    return CB;
  }
  function cloudSheet() { if (!cloudSetup()) return; sheet("☁️ Cloud Backup", CB.html()); }
  // the More row's line: what the card says, short
  const cloudLine = () => { if (!CB) return ""; const st = CB.folder.status, h = CB.folder.health(); return !PRO.active && !(st && st.uri) ? "⭐ Pro · Every night to Google Drive" : !st ? "Checking…" : !st.uri ? "Off" : h.title.replace(/^⚠️\s*/, "⚠️ "); };
  document.addEventListener("click", (e) => { const t = e.composedPath ? e.composedPath()[0] : e.target; const b = t && t.closest ? t.closest("[data-cb]") : null; if (b && CB && !b.disabled) CB.tap(b); });
  // Keep Lines Pure, checked over whole lists (a restore, and after a sync: an older phone has no line checks, D9 #33):
  // → [{bin, key, kind: "lines" | "split" | "buy", what}] for bins with two lines in the name or Line box, a split between two
  // species or lines, and a purchase into a bin of another species or line
  function lineIssues(binsIn, logIn) {
    const LG = window.IsopodLogic || {}, fold = LG.nameFold || ((n) => String(n || "").toLowerCase().replace(/\s+/g, " ").trim());
    const P = (it) => { try { const d = JSON.parse((it && it.description) || ""); return d && typeof d === "object" ? d : {}; } catch (e) { return {}; } };
    const out = [], byName = new Map(binsIn.map((b) => [b.summary, P(b)]));
    for (const b of binsIn) { const d = P(b); if (!(LG.isMixed && LG.isMixed(d)) && ((LG.twoLines && (LG.twoLines(d.line) || LG.twoLines(d.gen))) || (LG.twoNames && LG.twoNames(b.summary)))) out.push({ bin: b.summary, key: `lines:${b.summary}`, kind: "lines" }); }
    const sp = (n) => String(n || "").replace(/\s*#\d+$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
    const halves = new Map(), ents = (logIn || []).map(P);
    for (const e of ents) if (e.type === "event" && e.pair && ["Split", "Split In"].includes(e.event)) halves.set(`${e.pair}\u0001${e.event}`, e.species);
    for (const [k, from] of halves) {
      if (!k.endsWith("\u0001Split")) continue;
      const to = halves.get(k.replace(/\u0001Split$/, "\u0001Split In")); if (to == null || to === from) continue;
      const a = byName.get(from) || {}, b = byName.get(to) || {};
      if (LG.isMixed && LG.isMixed(b)) continue; // (a Mixed Bin takes any split in)
      const other = (a.kind === "springtail") !== (b.kind === "springtail") || (a.guide && b.guide ? a.guide !== b.guide || !!(LG.morphDiff && LG.morphDiff(LG.spWords(from), LG.spWords(to), [...LG.guideWords(a), ...LG.guideWords(b)]).length) : sp(from) !== sp(to)) || (a.line && b.line && fold(a.line).replace(/^line /, "") !== fold(b.line).replace(/^line /, ""));
      if (other) out.push({ bin: to, key: `split:${k}`, kind: "split", what: from });
    }
    for (const e of ents) {
      // (R10: an online order that arrived was counted into its bin whatever its Category says; an open one of another
      // Category can't arrive, 📦 Arrived refuses it)
      // (R11: and a purchase counted into its bin, fx.count, whatever its Category says now)
      const counted = LG.IsoLogic && LG.IsoLogic.buyCounts ? LG.IsoLogic.buyCounts(e) : false;
      if (e.type !== "event" || e.event !== "Bought" || !e.species || !e.what || !(e.order === "arrived" || counted || (LG.isoCat ? LG.isoCat(e.cat) : ["", undefined, "Isopods"].includes(e.cat))) || !byName.has(e.species)) continue;
      const d = byName.get(e.species); if (LG.isMixed && LG.isMixed(d)) continue;
      const k = LG.buyCheck ? LG.buyCheck(e.species, d, e.what, binsIn.map((b) => b.summary)) : { ok: true };
      if (!k.ok) out.push({ bin: e.species, key: `buy:${e.id || e.sortKey || e.what}`, kind: "buy", what: e.what });
    }
    return out;
  }
  // after a sync brought the other phone's changes: say once, plainly, which colonies got another species or line
  function syncLineCheck() {
    let seen; try { seen = new Set(JSON.parse(pref("lineWarned") || "[]")); } catch (e) { seen = new Set(); }
    const fresh = lineIssues(store.lists.tanks || [], store.lists.log || []).filter((x) => !seen.has(x.key));
    if (!fresh.length) return "";
    fresh.forEach((x) => seen.add(x.key)); pref("lineWarned", JSON.stringify([...seen].slice(-500)));
    const said = [...new Set(fresh.map((x) => x.kind === "lines" ? `${x.bin} Has Two Lines In Its Name Or Line Box` : `${x.bin} Got ${x.what} (${x.kind === "split" ? "A Split" : "A Purchase"})`))];
    const msg = `⚠️ After The Sync, ${said.slice(0, 3).join("; ")}${said.length > 3 ? `; And ${said.length - 3} More` : ""}. Another Phone Without Line Checks Did This: Check Those Colonies And Update That Phone.`;
    toast({ message: msg, duration: 15000 });
    return msg;
  }
  // → {ok, parsed (FishStore.parseBackup's result), counts} or {ok:false, error}
  function readBackup(text, opts = {}) {
    // (one that starts as a Leaflitter backup but doesn't parse was cut off or damaged, as Siphon and Corkbark say: Duet E10 #12)
    let doc; try { doc = JSON.parse(String(text || "").replace(/^\uFEFF/, "")); } catch (e) { return /^\uFEFF?\s*\{[\s\S]{0,400}"format"\s*:\s*"isopod-backup"/.test(String(text || "")) ? { ok: false, damaged: true, error: "This Backup File Is Damaged Or Cut Off: Nothing Was Changed" } : { ok: false, error: `That file isn't a ${BRAND} backup (it can't be read).` }; }
    if (!doc || typeof doc !== "object" || doc.format !== "isopod-backup" || !doc.lists || typeof doc.lists !== "object") return { ok: false, error: `That file isn't a ${BRAND} backup. Use More → Save A Backup File.` };
    if (typeof doc.v === "number" && doc.v > 1) return { ok: false, error: "This backup was made by a newer version. Update the app first." };
    const lists = {};
    // (the card's own Full Backup, on the dashboard or here, keeps each record's JSON as `data`; the app's as `description`)
    const asItem = (x) => (x && typeof x === "object" && typeof x.description !== "string" && x.data && typeof x.data === "object" ? { summary: x.summary, status: x.status, description: JSON.stringify(x.data) } : x);
    for (const [k, n] of Object.entries(LIST_OF)) { if (doc.lists[k] != null && !Array.isArray(doc.lists[k])) return { ok: false, error: `The backup's ${k} list is damaged.` }; lists[n] = (doc.lists[k] || []).map(asItem); }
    // the Store's own checks (ids, dates, damaged records): it reads its own format, so the lists are handed over in it
    const parsed = FishStore.parseBackup(JSON.stringify({ format: FishStore.BACKUP_FORMAT, version: 1, exported: doc.made || null, lists }), { keepOld: true });
    if (!parsed.ok) return { ok: false, error: parsed.error };
    // bin names come back whole: the Store cuts a name at 200 characters, and Leaflitter points at a bin by its name, so
    // a cut name lost the bin's log and two long names became one (Duet D2 L0). The typed name is capped at 200 now.
    const whole = new Map();
    for (const x of lists.tanks) { try { const id = String(JSON.parse(x.description).id); if (!whole.has(id) && typeof x.summary === "string" && x.summary.length <= FishStore.LINE_MAX) whole.set(id, x.summary); } catch (e) { /* (a record the Store left out) */ } }
    for (const it of parsed.lists.tanks) { try { const w = whole.get(String(JSON.parse(it.description).id)); if (w && w.length > it.summary.length && w.startsWith(it.summary)) it.summary = w; } catch (e) { /* (kept as the Store read it) */ } }
    // R6: what no form or isoLog would take is never stored (IsopodLogic.restoreJunk): a colony keeps everything else with
    // those values left out; a log entry or supply holding one is left out whole. The Restore sheet names them. (Undo
    // Restore puts the phone's own copy back as it was: opts.asIs)
    const junk = [], hist = [];
    if (!opts.asIs && window.IsopodLogic && IsopodLogic.restoreJunk) {
      const day = localDay();
      for (const name of ["tanks", "log", "supplies"]) {
        const keep = [];
        for (const it of parsed.lists[name] || []) {
          let d; try { d = JSON.parse(it.description || ""); } catch (e) { keep.push(it); continue; }
          const bad = d && typeof d === "object" ? IsopodLogic.restoreJunk(name, d, day) : [];
          if (!bad.length) { keep.push(it); continue; }
          const who = name === "log" ? `${d.species || "General"} ${d.event || "Entry"}` : String(it.summary || "").trim() || "A Record";
          // (an event in another case, "sold ", is only put right: nothing to name)
          // (R8: an older lower-case "sold 5" / "loss 3" stays history that moves nothing, as it did on that phone: named)
          for (const x of bad) if (x.hist) hist.push(String(d.event).trim());
          if (bad.some((x) => !x.fix)) junk.push(`${who}: ${bad.filter((x) => !x.fix).map((x) => x.said).join(", ")}`);
          // (R7: a log entry whose only bad values are parts a form adds later, a DOA report, shipping, an order's Alive /
          // DOA, keeps the rest; any other bad value leaves it out whole)
          if (name === "tanks" || (name === "log" && bad.every((x) => x.part))) keep.push({ ...it, description: JSON.stringify(IsopodLogic.restoreFix(d, bad)) });
          else parsed.skipped.push(`${name}: ${who}`);
        }
        parsed.lists[name] = keep; parsed.counts[name] = keep.length;
      }
    }
    // R7: a colony name with no letter ("🐛", "0") is one no form takes (binNameErr): it comes back as "Colony 🐛", and its log
    // entries with it, so nothing is lost and the name can be changed in Edit Bin
    const fold0 = (window.IsopodLogic && IsopodLogic.nameFold) || ((n) => String(n || "").toLowerCase().replace(/\s+/g, " ").trim());
    const renames = []; // (R9: [was, now], so the Buyer Book's wants follow the colony)
    if (!opts.asIs && window.IsopodLogic && IsopodLogic.binNameErr) {
      const noLetter = (parsed.lists.tanks || []).map((o) => String(o.summary == null ? "" : o.summary)).filter((n) => IsopodLogic.binNameErr(n));
      for (const b of parsed.lists.tanks || []) {
        const was = String(b.summary == null ? "" : b.summary);
        if (!IsopodLogic.binNameErr(was)) continue;
        // (R8: onto a free name: "Colony 🐛 2" when the file already has a "Colony 🐛", never a clash that refuses the file)
        const taken = new Set((parsed.lists.tanks || []).filter((o) => o !== b).map((o) => fold0(o.summary)));
        let now = `Colony ${was.trim()}`.trim();
        for (let i = 2; taken.has(fold0(now)); i++) now = `Colony ${was.trim()} ${i}`.trim();
        b.summary = now;
        try { const bd = JSON.parse(b.description || "{}"); if (bd && typeof bd === "object" && bd.name != null) { bd.name = now; b.description = JSON.stringify(bd); } } catch (e) { /* (kept as read) */ }
        for (const it of parsed.lists.log || []) {
          let d; try { d = JSON.parse(it.description || ""); } catch (e) { continue; }
          if (!d || typeof d !== "object" || d.species !== was) continue;
          d.species = now; it.description = JSON.stringify(d);
          if (typeof it.summary === "string") it.summary = it.summary.split(` · ${was} · `).join(` · ${now} · `);
        }
        // (R9: "🐛" and "🐛 " are told apart on the sheet: quoted with their spaces when two would read the same)
        const said = noLetter.filter((n) => n.trim() === was.trim()).length > 1 ? `"${was}"` : was.trim() || "A Colony";
        renames.push([was, now]);
        junk.unshift(`${said}: Renamed ${now} (A Bin Name Needs A Letter)`);
      }
    }
    // Keep Lines Pure: the log files entries by a colony's name, so two colonies with one name (case and spaces ignored)
    // would share one log; a hand-made backup like that is refused. Two lines in a Line box, or a split between two
    // species, are said on the Restore sheet (the keeper's own data is still restored)
    const LG = window.IsopodLogic || {}, fold = LG.nameFold || ((n) => String(n || "").toLowerCase().replace(/\s+/g, " ").trim());
    const P = (it) => { try { const d = JSON.parse((it && it.description) || ""); return d && typeof d === "object" ? d : {}; } catch (e) { return {}; } };
    const binsIn = (parsed.lists && parsed.lists.tanks) || [], seen = new Map();
    for (const b of binsIn) {
      const k = fold(b.summary); if (!k) continue;
      if (seen.has(k)) return { ok: false, error: `This backup has two colonies named ${seen.get(k)}, so their logs can't be told apart. Nothing was changed.` };
      seen.set(k, String(b.summary).trim());
    }
    const warn = [], byName = new Map(binsIn.map((b) => [b.summary, P(b)]));
    const nLines = binsIn.filter((b) => { const d = P(b); return (LG.twoLines && (LG.twoLines(d.line) || LG.twoLines(d.gen))) || (LG.twoNames && LG.twoNames(b.summary)); }).length;
    const nBuys = lineIssues(binsIn, (parsed.lists && parsed.lists.log) || []).filter((x) => x.kind === "buy").length;
    if (nBuys) warn.push(`${nBuys} ${nBuys === 1 ? "Purchase Put" : "Purchases Put"} Another Species Or Line Into A Colony: Check Those Colonies`);
    if (nLines) warn.push(`${nLines} ${nLines === 1 ? "Colony Has" : "Colonies Have"} Two Lines In Its Line Box Or Name: Give Each Line Its Own Bin`);
    const sp = (n) => String(n || "").replace(/\s*#\d+$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
    const halves = new Map();
    for (const it of (parsed.lists && parsed.lists.log) || []) { const e = P(it); if (e.type === "event" && e.pair && ["Split", "Split In"].includes(e.event)) halves.set(`${e.pair}\u0001${e.event}`, e.species); }
    let nCross = 0;
    for (const [k, from] of halves) {
      if (!k.endsWith("\u0001Split")) continue;
      const to = halves.get(k.replace(/\u0001Split$/, "\u0001Split In")); if (to == null || to === from) continue;
      const a = byName.get(from) || {}, b = byName.get(to) || {};
      const other = (a.kind === "springtail") !== (b.kind === "springtail") || (a.guide && b.guide ? a.guide !== b.guide || !!(LG.morphDiff && LG.morphDiff(LG.spWords(from), LG.spWords(to), [...LG.guideWords(a), ...LG.guideWords(b)]).length) : sp(from) !== sp(to)) || (a.line && b.line && fold(a.line).replace(/^line /, "") !== fold(b.line).replace(/^line /, ""));
      if (other) nCross++;
    }
    // (R9: a renamed colony was kept, so the headline says renamed as well as left out)
    const nRen = renames.length, nOut = junk.length - nRen, outSaid = [nOut ? `${nOut === junk.length ? (nOut === 1 ? "It Was" : "They Were") : nOut} Left Out (A Colony Keeps The Rest)` : "", nRen ? `${nRen === junk.length ? (nRen === 1 ? "It Was" : "They Were") : nRen} Renamed` : ""].filter(Boolean).join(", ");
    if (junk.length) warn.push(`${junk.length} ${junk.length === 1 ? "Record Had" : "Records Had"} Values No Form Takes, So ${outSaid}: ${junk.slice(0, 6).join(" · ")}${junk.length > 6 ? ` · And ${junk.length - 6} More` : ""}`);
    if (hist.length) { const ws = [...new Set(hist.map((x) => `"${x.slice(0, 20)}"`))]; warn.push(`${hist.length} Older ${hist.length === 1 ? "Line" : "Lines"} (${ws.slice(0, 4).join(", ")}${ws.length > 4 ? ", …" : ""}) Kept As History: ${hist.length === 1 ? "It Doesn't" : "They Don't"} Change A Count Or Money, As On The Phone ${hist.length === 1 ? "It" : "They"} Came From`); }
    if (nCross) warn.push(`${nCross} ${nCross === 1 ? "Split Moved" : "Splits Moved"} Animals Between Two Different Species Or Lines: Check Those Colonies`);
    // a file with nothing usable never replaces what's on the phone
    if (!opts.allowEmpty && !parsed.counts.tanks && !parsed.counts.log && !parsed.counts.supplies) return { ok: false, error: parsed.skipped.length ? `None of the backup's ${parsed.skipped.length} records could be read, so nothing was changed.` : "That backup has no colonies, log or supplies in it, so nothing was changed." };
    const photos = Array.isArray(doc.photos) ? doc.photos.filter((x) => x && typeof x === "object" && typeof x.key === "string" && PHOTO_KEY.test(x.key) && typeof x.data === "string" && PHOTO_DATA.test(x.data) && Number.isFinite(+x.at)).map((x) => { const o = { key: x.key, at: +x.at, data: x.data }; if (typeof x.cap === "string" && x.cap.trim()) o.cap = x.cap.trim().slice(0, 140); if (x.cover === true) o.cover = true; return o; }) : [];
    // the Pet Sitter Sheet's details (newer backups): a backup made before them has none, and the phone's are kept
    const sitter = doc.sitter && typeof doc.sitter === "object" && !Array.isArray(doc.sitter) ? sitterNorm(doc.sitter) : null;
    // the daily reminder (newer backups, test1904): {on, at "HH:MM"}; a backup made before it has none, and the phone's
    // setting is kept
    const rm = doc.remind, remind = rm && typeof rm === "object" && typeof rm.on === "boolean" ? { on: rm.on, at: /^([01]\d|2[0-3]):[0-5]\d$/.test(rm.at || "") ? rm.at : "09:00", ...(typeof rm.each === "boolean" ? { each: rm.each } : {}) } : null;
    // the Buyer Book (newer backups): a backup made before it has none, and the phone's is kept
    const buyers = doc.buyers && typeof doc.buyers === "object" && !Array.isArray(doc.buyers) ? buyersNorm(doc.buyers) : null;
    // (R9: a want for a colony Restore renamed follows it, "🐛" → "Colony 🐛", so its ⏳ Waiting chip stays; said on the sheet)
    if (buyers && buyers.b && renames.length) {
      const moved = [];
      for (const e of Object.values(buyers.b)) for (const w of e.wants || []) {
        const r = renames.find(([was]) => was === w.what) || renames.find(([was]) => was.trim() === String(w.what).trim());
        if (r) { moved.push(`${e.name}: ${String(w.what).trim()} → ${r[1]}`); w.what = r[1]; }
      }
      // (Duet E19 #1: a claim, hold or paid claim on a renamed colony follows it too)
      if (moved.length) warn.push(`${moved.length} Waitlist ${moved.length === 1 ? "Want Follows Its Renamed Colony" : "Wants Follow Their Renamed Colonies"}: ${moved.slice(0, 6).join(" · ")}`);
      const cMoved = [];
      for (const e of Object.values(buyers.b)) for (const c of e.claims || []) {
        const r = renames.find(([was]) => was === c.what) || renames.find(([was]) => was.trim() === String(c.what).trim());
        if (r) { cMoved.push(`${e.name}: ${String(c.what).trim()} → ${r[1]}`); c.what = r[1]; }
      }
      if (cMoved.length) warn.push(`${cMoved.length} ${cMoved.length === 1 ? "Claim Follows Its Renamed Colony" : "Claims Follow Their Renamed Colonies"}: ${cMoved.slice(0, 6).join(" · ")}`);
    }
    // room readings (newer backups, isoroom.js): a backup made before them has none, and the phone's are kept
    const room = doc.room && typeof doc.room === "object" && !Array.isArray(doc.room) ? roomNorm(doc.room) : null;
    // Maintenance Days (newer backups, tests 2960-2962): a backup made before them has none, and the phone's are kept
    const mt = doc.maint && typeof doc.maint === "object" && !Array.isArray(doc.maint) && window.IsopodLogic ? IsopodLogic.maintNorm(doc.maint) : null;
    // Your Own Species (newer backups, isoownsp.js): a backup made before them has none, and the phone's are kept
    const ownSpecies = ARC.ISOOWN ? ARC.ISOOWN.fromBackup(doc.ownSpecies) : null;
    return { ok: true, parsed, photos, sitter, remind, buyers, room, maint: mt, ownSpecies, warn };
  }
  // a restored reminder setting: on a new phone, notifications are asked for (the tap on Replace Everything); if they're
  // blocked, reminders stay off and the toast says so. Returns a note for the toast ("" when nothing to say).
  async function remindRestore(rm, ask) {
    if (!rm) return "";
    pref("remindAt", rm.at);
    // (E1: One Reminder Per Colony comes back too; a backup made before it says nothing, and the phone's is kept)
    if (typeof rm.each === "boolean") pref("remEach", rm.each ? "1" : null);
    if (!rm.on) { pref("remind", null); await remSchedule(); return ""; }
    if (LN) {
      try { let p = await LN.checkPermissions(); if (p.display !== "granted" && ask) p = await LN.requestPermissions(); if (p.display !== "granted") { pref("remind", null); await remSchedule(); return " · 🔕 Reminders Off: Allow Notifications, Then Turn Them On In More"; } }
      catch (e) { /* (the phone couldn't say: the setting is kept as the backup has it) */ }
    }
    pref("remind", "on"); await remSchedule();
    return "";
  }
  // (E4 #14, Rule 0: what this phone has that the file doesn't, said before the restore: another phone's backup takes it away)
  function restoreLoss(lists) {
    const idOf = (it) => { try { const d = JSON.parse(it.description); return d && d.id != null ? String(d.id) : null; } catch (e) { return null; } };
    const miss = (n) => { const f = new Set(((lists && lists[n]) || []).map(idOf).filter(Boolean)); return (store.lists[n] || []).filter((it) => !isSampleIt(it) && idOf(it) && !f.has(idOf(it))).length; };
    // (supplies too: E16 #5)
    const nb = miss("tanks"), nl = miss("log"), ns = miss("supplies"), bits = [nb ? plural(nb, "colony", "colonies") : "", nl ? plural(nl, "log entry", "log entries") : "", ns ? plural(ns, "supply", "supplies") : ""].filter(Boolean);
    return bits.length ? ` ${esc(bits.length > 2 ? `${bits.slice(0, -1).join(", ")} and ${bits[bits.length - 1]}` : bits.join(" and "))} on this phone ${nb + nl + ns === 1 ? "isn't" : "aren't"} in this backup and would be lost.` : "";
  }
  async function restore(text, from = {}) {
    const r = readBackup(text);
    if (!r.ok) { toast(`⚠️ ${r.error}`); return false; }
    const c = r.parsed.counts, skipped = r.parsed.skipped.length;
    const np = r.photos.length;
    sheet("Restore This Backup?", `${from.auto ? `<p class="muted">The automatic backup from ${esc(from.auto)}.</p>` : from.cloud ? `<p class="muted">${esc(from.cloud)}</p>` : ""}<p>It has <b>${c.tanks}</b> ${c.tanks === 1 ? "colony" : "colonies"}, <b>${c.log}</b> log ${c.log === 1 ? "entry" : "entries"}, <b>${c.supplies}</b> ${c.supplies === 1 ? "supply" : "supplies"}${np ? ` and <b>${np}</b> ${np === 1 ? "photo" : "photos"}` : ""}${sitterSome(r.sitter) ? ", plus your Pet Sitter Sheet details" : ""}${skipped ? ` (${skipped} damaged ${skipped === 1 ? "record" : "records"} left out)` : ""}.</p>${(r.warn || []).map((x) => `<p class="note">⚠️ ${esc(x)}</p>`).join("")}${np ? `<p class="muted">Photos are added to the ones on this phone; none are removed.</p>` : ""}
      <p>Everything on this phone now is replaced.${restoreLoss(r.parsed.lists)} A copy of it is kept first, so Undo Restore can bring it back.</p>
      <button class="btn danger" id="rgo">Replace Everything</button><button class="btn" id="rno">Cancel</button>`);
    $("rno").onclick = closeSheet;
    $("rgo").onclick = async () => {
      $("rgo").disabled = true;
      try {
        await local.run(async () => {
          try { await store.backend.write("before-restore.json", JSON.stringify(backupDoc())); } catch (e) { throw new Error(`the copy of this phone's data couldn't be kept, so nothing changed (${e.message || e})`); }
          await store.importBackup(r.parsed);
          await store.load();
        });
        if (card && card._dropUndos) card._dropUndos();
        if (r.sitter) { try { await sitterSave(r.sitter); } catch (e) { toast(`⚠️ Sitter Details Not Restored: ${(e && e.message) || e}`); } }
        if (r.buyers) { try { await buyersSave(r.buyers); } catch (e) { toast(`⚠️ Buyer Book Not Restored: ${(e && e.message) || e}`); } }
        if (r.room) { try { await roomSave(r.room); } catch (e) { toast(`⚠️ Room Readings Not Restored: ${(e && e.message) || e}`); } }
        let remNote = ""; try { remNote = await remindRestore(r.remind, true); } catch (e) { remNote = ""; }
        if (r.maint) maintSave(r.maint);
        if (r.ownSpecies && ARC.ISOOWN) { try { ARC.ISOOWN.restore(r.ownSpecies); } catch (e) { toast(`⚠️ Your Species Not Restored: ${(e && e.message) || e}`); } }
        // photos: added after the lists are safe; a photo that can't be kept doesn't undo the restore. Which ones were
        // added is noted, so Undo Restore takes exactly those away again (with their photo files, test1901).
        let phNote = ""; restoredPhotos = [];
        if (np) {
          try { const ph = ARC.photos; if (!ph || !ph.available()) throw new Error("this phone can't keep photos"); const ids = () => (typeof ph.index === "function" ? ph.index() : ph.all()); const had = await ids().then((l) => new Set(l.map((x) => x.id)), () => null); const n = await ph.restore(r.photos); restoredPhotos = had ? (await ids().catch(() => [])).filter((x) => x.id != null && !had.has(x.id)).map((x) => x.id) : []; /* (when what was here can't be read, Undo Restore leaves the photos alone: never one of the phone's own) */ phNote = ` · ${n} ${n === 1 ? "Photo" : "Photos"}`; if (card && card._phFill) card._phFill(); }
          catch (e) { phNote = ` · ⚠️ Photos Not Restored: ${(e && e.message) || e}`; }
        }
        local.notify(); closeSheet();
        pref("restoredAt", String(Date.now()));
        /*@test*/if (LINK) LINK.imported(true);/*@end-test*/
        if (from.cloud && CB) CB.restored().catch(() => {});
        toast({ message: `✅ Restored: ${c.tanks} ${c.tanks === 1 ? "Colony" : "Colonies"}, ${c.log} Log ${c.log === 1 ? "Entry" : "Entries"}${phNote}${remNote}`, duration: 12000, action: { text: "Undo Restore", action: undoRestore } });
      } catch (e) { $("rgo").disabled = false; toast(`⚠️ Not Restored: ${(e && e.message) || e}`); }
    };
    return true;
  }
  let restoredPhotos = []; // (the ids of the photos the last restore added: Undo Restore removes them)
  async function undoRestore() {
    let t = null; try { t = await store.backend.read("before-restore.json"); } catch (e) { t = null; }
    const r = t ? readBackup(t, { allowEmpty: true, asIs: true }) : { ok: false, error: "There's no copy from before the restore." };
    if (!r.ok) { toast(`⚠️ Couldn't Undo: ${r.error}`); return; }
    try { await local.run(async () => { await store.importBackup(r.parsed); await store.load(); }); if (card && card._dropUndos) card._dropUndos(); if (r.sitter) await sitterSave(r.sitter); if (r.buyers) await buyersSave(r.buyers); if (r.room) await roomSave(r.room); if (r.maint) maintSave(r.maint); if (r.ownSpecies && ARC.ISOOWN) ARC.ISOOWN.restore(r.ownSpecies); await remindRestore(r.remind, false).catch(() => {}); if (restoredPhotos.length && ARC.photos && ARC.photos.removeMany) { const ids = restoredPhotos; restoredPhotos = []; await ARC.photos.removeMany(ids).catch(() => {}); if (card && card._phFill) card._phFill(); } pref("restoredAt", null); local.notify(); /*@test*/if (LINK) LINK.imported();/*@end-test*/ toast("↩️ Undone: Your Data Is Back As It Was"); }
    catch (e) { toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
  }
  $("file").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    if (f.size > 400 * 1024 * 1024) { toast("⚠️ That File Is Too Big For A Backup"); return; }
    const rd = new FileReader(); rd.onload = () => restore(rd.result); rd.onerror = () => toast("⚠️ Couldn't Read That File"); rd.readAsText(f);
  });

  // ---------- Import From A Spreadsheet (FREE, Dec 30 2026): a CSV or .xlsx list of colonies (isoimport.js) ----------
  // Siphon's file reader (lib/importer.js) and Corkbark's analyze → plan pattern; each colony goes in through isopod_add, so
  // the Add Species rules hold, with its dates, lineage, rack and notes put on after. The preview's Columns step says what
  // each column becomes (a field, Add To Notes or Not Used), "I'm Caught Up" starts the undated schedules today, and Undo
  // Last Import stays on More › Your Data until the next import (importfix, test5980-5983).
  const IMX = () => window.SiphonImport, IMP = () => window.IsoImport;
  const plural = (n, one, many) => `${Number(n).toLocaleString("en-US")} ${n === 1 ? one : many || one + "s"}`;
  let impFile = null, impBusy = false;
  function importPick() {
    if (!IMX() || !IMP()) { toast("⚠️ Import Isn't Available In This Version"); return; }
    if (!impFile) {
      impFile = document.createElement("input"); impFile.type = "file"; impFile.id = "impfile"; impFile.hidden = true; impFile.setAttribute("aria-hidden", "true"); impFile.tabIndex = -1;
      impFile.accept = ".csv,.tsv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      document.body.appendChild(impFile);
      impFile.addEventListener("change", (e) => {
        const f = e.target.files && e.target.files[0]; e.target.value = "";
        if (!f) return;
        if (f.size > 30 * 1024 * 1024) { toast("⚠️ That File Is Too Big: Save Just The Colonies Sheet As CSV"); return; }
        const rd = new FileReader(); rd.onload = () => importBytes(f.name, new Uint8Array(rd.result)); rd.onerror = () => toast("⚠️ Couldn't Read That File"); rd.readAsArrayBuffer(f);
      });
    }
    impFile.click();
  }
  async function importBytes(name, bytes) {
    const X = IMX(), M = IMP();
    if (!X || !M) { toast("⚠️ Import Isn't Available In This Version"); return; }
    // a file of JSON: this app's backup goes to Restore; a cut-off one, or another app's, says so (Duet E10 #12)
    if (bytes[0] !== 0x50 && /^\s*\{/.test(X.decodeText(bytes.slice(0, 64)).replace(/^\uFEFF/, ""))) {
      const txt = X.decodeText(bytes).replace(/^\uFEFF/, ""), r = readBackup(txt);
      let fmt = ""; try { fmt = (JSON.parse(txt) || {}).format; } catch (e) { fmt = ""; }
      if (r.ok || fmt === "isopod-backup") toast("That's A Backup File: Use Restore From A Backup");
      else if (r.damaged) toast(`⚠️ ${r.error}`);
      else toast(`⚠️ That File Isn't A Spreadsheet Or A ${BRAND} Backup: Export A CSV Or Excel File`);
      return;
    }
    const f = await X.readFile({ name, bytes }).catch(() => ({ ok: false, error: "That File Couldn't Be Read" }));
    if (!f.ok) { toast(`⚠️ ${String(f.error).replace(/Siphon/g, BRAND)}`); return; }
    importOpen({ name, sheets: f.sheets, si: Math.max(0, f.sheets.findIndex((s) => M.analyze(s, X).ok)) });
  }
  let impSt = null;
  function importOpen(st) {
    const X = IMX(), M = IMP(), an = M.analyze(st.sheets[st.si], X, st.map || null);
    const order = st.order || (an.ok ? an.order : "mdy");
    // I'm Caught Up: on by itself when the file dates no tending (else every schedule would start overdue)
    const caught = st.caught != null ? st.caught : !(an.ok && an.tending);
    const G = window.ARC && ARC.ISOGUIDE; if (G && G.ensure) G.ensure();
    const pl = an.ok ? M.plan(an, { X, L: window.IsopodLogic, G: G && G.ready ? G : null, existing: store.lists.tanks, order, today: localDay(), caughtUp: caught }) : null;
    impSt = { ...st, order, caught, an, pl };
    importSheet();
  }
  const impRoom = () => (PRO.active ? Infinity : Math.max(0, PRO.limit - PRO.activeCount()));
  // the rows kept active when the import goes past the free limit: the keeper's picks, else the first that fit
  const impKeep = () => {
    if (impSt.keep) return impSt.keep;
    const room = impRoom(), out = new Set();
    for (const c of (impSt.pl ? impSt.pl.colonies : [])) { if (out.size >= room) break; if (!c.set.archived && c.data.kind !== "springtail") out.add(c.row); }
    return out;
  };
  function importSheet() {
    const s = impSt, M = IMP(), an = s.an, pl = s.pl;
    const chips = (attr, list, on, label) => `<div class="mdseg" role="group" aria-label="${esc(label)}">${list.map(([k, t]) => `<button type="button" ${attr}="${esc(k)}" aria-pressed="${k === on}">${esc(t)}</button>`).join("")}</div>`;
    let h = `<p class="muted small">${esc(s.name)}</p>`;
    if (s.sheets.length > 1) h += `<div class="muted small">Sheet</div>${chips("data-imsheet", s.sheets.map((x, i) => [String(i), x.name || `Sheet ${i + 1}`]), String(s.si), "Sheet")}`;
    const tpl = `<button class="btn" id="imtpl">📄 Get A Template</button>`;
    // the Columns step: each column, what's in it, and what it becomes (the heading's guess, or the keeper's pick)
    const colsHtml = (cols) => `<h3 class="imh">Columns</h3><p class="muted small">Each column's best guess from its heading. Change any that's wrong: a column can be a field, go into the notes, or not be used.</p><ul class="imcols">${cols.map((c) => `<li><label for="imc${c.i}"><b>${esc(c.heading)}</b><small>${c.samples && c.samples.length ? esc(c.samples.join(" · ")) : "Empty"}</small></label><select id="imc${c.i}" data-imcol="${c.i}">${M.TARGETS.map(([k, t]) => `<option value="${esc(k)}" ${k === c.to ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></li>`).join("")}</ul>`;
    if (!an.ok) {
      sheet("📥 Import From A Spreadsheet", h + `<p class="pro-why" role="alert"><b>⚠️ ${esc(an.error)}</b></p><p class="muted">${esc(BRAND)} reads a list of colonies: one row each, with a Name or Species, and any of Count, Rack, Line, Generation, From, Added, Misted &amp; Fed, What I Paid and Notes.</p>${an.cols && an.cols.length ? colsHtml(an.cols) : ""}${tpl}`);
      return importBind();
    }
    // (what isn't read leads the sheet, so a dropped column is seen before Import: c-migrate, l-collector)
    if (an.unused.length) h += `<p class="pro-why" role="note"><b>⚠️ Not Used: ${esc(an.unused.join(", "))}</b></p>`;
    if (an.noted.length) h += `<p class="small">📝 Added To Each Colony's Notes: ${esc(an.noted.join(", "))}</p>`;
    if (an.askOrder) h += `<div class="muted small">Dates Like 3/4/2026 Mean</div>${chips("data-imorder", [["mdy", "Month / Day (Mar 4)"], ["dmy", "Day / Month (3 Apr)"]], s.order, "Dates")}`;
    const n = pl.colonies.length, room = impRoom(), over = Math.max(0, pl.colonies.filter((c) => !c.set.archived && c.data.kind !== "springtail").length - room);
    const lines = [];
    if (n) lines.push(`<p>🪴 <b>${esc(M.plural(n, "New Colony", "New Colonies"))}</b>: ${esc(pl.colonies.slice(0, 6).map((c) => c.name).join(", "))}${n > 6 ? ` And ${n - 6} More` : ""}</p>`);
    const racks = new Set(pl.colonies.map((c) => c.rack).filter(Boolean));
    if (racks.size) lines.push(`<p class="muted small">Racks Or Shelves: ${esc([...racks].slice(0, 6).join(", "))}${racks.size > 6 ? "…" : ""}</p>`);
    if (over) {
      // over the free limit: the keeper picks which stay active (the first ones to start with); the rest go to Archived and
      // Bring Back All returns them after Pro (Stephen, Dec 30 2026). Springtail cultures don't count, so they aren't listed
      const counted = pl.colonies.filter((c) => !c.set.archived && c.data.kind !== "springtail"), keep = impKeep(), k = counted.filter((c) => keep.has(c.row)).length;
      // (E5 / E4 #12: with no room left there's nothing to pick: "pick the 0" and "0 Of 0 Free" read as broken)
      if (room < 1) lines.push(`<p class="pro-why" role="note"><b>The Free Version Keeps ${PRO.limit} Active Colonies, And ${PRO.limit} Are Active: There's No Room, So ${counted.length === 1 ? "This One Goes" : `These ${counted.length} Go`} To Archived.</b> ${counted.length === 1 ? "It keeps its" : "They keep their"} details, and Pro (or archiving one) brings ${counted.length === 1 ? "it" : "them"} back.</p>`);
      else lines.push(`<p class="pro-why" role="note"><b>The Free Version Keeps ${PRO.limit} Active Colonies: pick the ${room === 1 ? "one" : room} to keep active. The rest go to Archived with their details, and Pro brings them all back.</b></p>
        <p class="small" id="impickn" aria-live="polite"><b>${k} Of ${room} Free</b></p><ul class="imcols impick">${counted.map((c) => `<li><label class="chk"><input type="checkbox" data-impick="${c.row}" ${keep.has(c.row) ? "checked" : ""} ${!keep.has(c.row) && k >= room ? "disabled" : ""}>${esc(c.name)}</label></li>`).join("")}</ul>`);
    }
    if (pl.renamed) lines.push(`<p class="small">🆕 ${esc(M.plural(pl.renamed, "Colony", "Colonies"))} ${pl.renamed === 1 ? "Has" : "Have"} The Name Of A Bin Of Another Species: Added With A Number After The Name</p>`);
    if (pl.dupes) lines.push(`<p class="small">↩️ ${esc(M.plural(pl.dupes, "Colony", "Colonies"))} Already On This Phone (Skipped): ${esc(pl.dupeNames.join(", "))}${pl.dupes > pl.dupeNames.length ? "…" : ""}</p>`);
    const cut = pl.bad.filter((b) => /Cut To Fit$/.test(b)), skip = pl.bad.filter((b) => !/Cut To Fit$/.test(b));
    const list = (l, more) => `<ul class="small muted">${l.slice(0, 10).map((b) => `<li>${esc(b)}</li>`).join("")}${l.length + more > 10 ? `<li>…And ${l.length + more - 10} More</li>` : ""}</ul>`;
    if (skip.length || pl.badMore) lines.push(`<p class="small">⚠️ ${esc(M.plural(skip.length + pl.badMore, "Value"))} Not Used</p>${list(skip, pl.badMore)}`);
    if (cut.length) lines.push(`<p class="small">✂️ ${esc(M.plural(cut.length, "Value"))} Cut To Fit</p>${list(cut, 0)}`);
    // I'm Caught Up: Misted & Fed, Protein, Calcium and Top-Up the file doesn't date start today
    lines.push(`<label class="chk imcaught"><input type="checkbox" id="imcaught" ${s.caught ? "checked" : ""}>I'm Caught Up: Start Schedules Today</label><p class="muted small">${an.tending ? "Tending the file doesn't date (Misted & Fed, Protein, Calcium, Top-Up) counts as done today, so it isn't overdue. Dates in the file are kept." : "The file has no tending dates, so every colony starts as tended today. Uncheck to count from when each colony was added."}</p>`);
    lines.push(`<p class="muted small">Columns Read: ${esc(an.used.join(", "))}</p>`);
    sheet("📥 Import From A Spreadsheet", h + lines.join("") + `<p class="muted small">Adds to what's on this phone; nothing is replaced. Undo Last Import on More › Your Data takes it all back out, until your next import.</p>
      <button class="btn primary" id="imgo" ${n ? "" : "disabled"}>${n ? `📥 Import ${esc(M.plural(n, "Colony", "Colonies"))}` : "Nothing New To Import"}</button>${over ? `<button class="btn" id="impro">⭐ See ${esc(BRAND)} Pro</button>` : ""}${colsHtml(an.cols)}${tpl}`);
    importBind();
  }
  function importBind() {
    const q = (sel) => document.querySelectorAll(`#sheetbody ${sel}`);
    q("[data-imsheet]").forEach((b) => { b.onclick = () => importOpen({ ...impSt, si: +b.dataset.imsheet, order: null, map: null, caught: null, keep: null }); });
    q("[data-imorder]").forEach((b) => { b.onclick = () => importOpen({ ...impSt, order: b.dataset.imorder }); });
    q("[data-imcol]").forEach((el) => { el.onchange = () => {
      const k = +el.dataset.imcol, map = { ...(impSt.map || {}) };
      // (picking a field another column had moves that one to the notes, so each field is read from one column)
      if (!["xnote", "skip"].includes(el.value)) for (const c of (impSt.an.cols || [])) if (c.i !== k && c.to === el.value) map[c.i] = "xnote";
      map[k] = el.value;
      const y = $("sheetbody").scrollTop; importOpen({ ...impSt, map }); $("sheetbody").scrollTop = y;
      const back = $(`imc${k}`); if (back) try { back.focus({ preventScroll: true }); } catch (e) { /* fine */ }
      toast(`✅ ${impSt.an.cols.find((c) => c.i === k)?.heading || "Column"}: ${(IMP().TARGETS.find(([t]) => t === el.value) || [0, "Not Used"])[1]}`);
    }; });
    q("[data-impick]").forEach((el) => { el.onchange = () => {
      const keep = new Set(impKeep()), row = +el.dataset.impick;
      if (el.checked) { if (keep.size >= impRoom()) { el.checked = false; toast(`⚠️ ${PRO.limit} Of ${PRO.limit} Free Picked: Uncheck One First`); return; } keep.add(row); } else keep.delete(row);
      impSt.keep = keep; const y = $("sheetbody").scrollTop; importSheet(); $("sheetbody").scrollTop = y;
      toast(`✅ ${keep.size} Of ${impRoom()} Free Picked`);
    }; });
    const cu = $("imcaught"); if (cu) cu.onchange = () => { const y = $("sheetbody").scrollTop; importOpen({ ...impSt, caught: cu.checked }); $("sheetbody").scrollTop = y; toast(cu.checked ? "✅ Schedules Start Today" : "✅ Schedules Count From Each Colony's Dates"); };
    const t = $("imtpl"); if (t) t.onclick = () => shareFile(`${BRAND.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-colonies-template.csv`, IMP().template(localDay()), "text/csv");
    const p = $("impro"); if (p) p.onclick = () => proSheet(false, `The Free Version Keeps ${PRO.limit} Active Colonies: Get Pro To Import Them All As Active`);
    const g = $("imgo"); if (g) g.onclick = () => importSave();
  }
  async function importSave() {
    const pl = impSt && impSt.pl;
    if (impBusy || !pl || !pl.colonies.length) return;
    impBusy = true; const go = $("imgo"); if (go) go.disabled = true;
    const was = snap(), G = window.ARC && ARC.ISOGUIDE, room = impRoom(), left = [], ids = [], before = new Set(store.lists.log.map((it) => it.uid));
    const counted = pl.colonies.filter((c) => !c.set.archived && c.data.kind !== "springtail"), keep = impKeep(), pickN = counted.length > room;
    if (G && G.ensure) G.ensure();
    let added = 0, archived = 0, linked = 0, live = 0;
    try {
      await local.run(async () => {
        for (const c of pl.colonies) {
          // the guide entry the Species (or the name) names: its care targets and care card come with it
          const gid = IMP().guideFor(c, G && G.ready ? G : null), e = gid ? G.byId(gid) : null;
          const gd = e ? { guide: e.id, tgt: G.targets(e), care: G.careCard(e) } : {};
          const r = await IsoScripts.runScript(store, "isopod_add", { ...c.data, ...gd }, c.added ? { today: c.added } : {});
          if (!r.ok) { left.push(`Row ${c.row}: ${String(r.error || "Not Added").replace(/^⚠️\s*/, "").replace(/\.$/, "")}`); continue; }
          const it = store.lists.tanks.find((x) => x.summary === c.name);
          if (it) {
            // (past the free limit a colony goes to Archived, marked as parked by the import, so Pro brings them all back)
            const d = recOf(it), spring = c.data.kind === "springtail", parked = !c.set.archived && !spring && room !== Infinity && (pickN ? !keep.has(c.row) : live >= room), arch = !!c.set.archived || parked;
            if (!arch && !spring) live++;
            const set = { ...c.set };
            // a species the guide doesn't know stays in the notes, so nothing typed is lost
            if (c.speciesNote && !e) set.notes = [c.speciesNote, set.notes].filter(Boolean).join("\n").slice(0, 2000);
            const next = { ...d, ...set, ...(arch ? { archived: true } : {}), ...(parked ? { parked: "import" } : {}), updated: Date.now() };
            if (arch) archived++;
            if (e) linked++;
            await store.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: JSON.stringify(next), ...(set.last_care && !arch ? { status: set.last_care >= weekStartDay() ? "completed" : "needs_action" } : {}) }]);
            if (d.id) ids.push(String(d.id));
          }
          added++;
        }
      });
      local.notify();
      closeSheet();
      if (!added) { toast(`⚠️ Nothing Imported: ${left[0] || "No Colonies"}`); return; }
      // Undo Last Import (More › Your Data): these colonies, until the next import
      // (and the log entries already on those names before it, an older deleted colony's sales: Undo leaves them: Duet E10 #1)
      const impNames = new Set(store.lists.tanks.filter((it) => ids.includes(String(recOf(it).id || ""))).map((it) => String(it.summary).toLowerCase()));
      const older = store.lists.log.filter((it) => before.has(it.uid) && impNames.has(String(recOf(it).species || "").toLowerCase())).map((it) => it.uid);
      pref("lastImport", JSON.stringify({ at: localDay(), n: added, ids, older }));
      undoable(`✅ Imported ${added} ${added === 1 ? "Colony" : "Colonies"}${archived ? ` (${archived} In Archived)` : ""}${linked ? ` · ${linked} Linked To The Guide` : ""}${left.length ? ` · Left Out ${left.length === 1 ? left[0] : `${left.length} Rows (${left[0]} …)`}` : ""}`, was, () => pref("lastImport", null));
    } catch (e) { local.notify(); toast(`⚠️ Not Imported: ${(e && e.message) || e}`); if (go) go.disabled = false; } finally { impBusy = false; }
  }
  // this week's Monday (a colony misted and fed since then is checked off, as the card's tending does)
  const weekStartDay = () => { const t = new Date(); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return localDay(t); };
  // ---------- Undo Last Import (More › Your Data): the colonies the last import added, and what was logged on them ----------
  const lastImport = () => { try { const x = JSON.parse(pref("lastImport") || "null"); return x && Array.isArray(x.ids) ? x : null; } catch (e) { return null; } };
  // the log entries Undo Last Import takes with the colonies: those on their names, less any that were there before the import
  const importedLog = (bins) => { const x = lastImport() || {}, older = new Set(Array.isArray(x.older) ? x.older : []), names = new Set(bins.map((b) => String(b.summary).toLowerCase())); return store.lists.log.filter((it) => !older.has(it.uid) && names.has(String(recOf(it).species || "").toLowerCase())); };
  const importedBins = () => { const x = lastImport(); if (!x) return []; const ids = new Set(x.ids); return store.lists.tanks.filter((it) => ids.has(String(recOf(it).id || ""))); };
  const shortDay = (d) => { const t = new Date(`${d}T12:00:00`); return isNaN(t) ? d : t.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
  function undoImportSheet() {
    const x = lastImport(), bins = importedBins();
    if (!x || !bins.length) { pref("lastImport", null); render(); toast("Nothing To Undo: The Imported Colonies Are Gone Already"); return; }
    const on = importedLog(bins), ents = on.length;
    // (E5: the sales and purchases logged on them since go too, and Money with them: said plainly, before the tap)
    const LG = window.IsopodLogic || {}, pr = (d) => (LG.priceOf ? LG.priceOf(d.price) : 0) || 0, money = (evs) => { const l = on.map(recOf).filter((d) => d.type === "event" && evs.includes(d.event)); return { n: l.length, sum: Math.round(l.reduce((a, d) => a + pr(d), 0) * 100) / 100 }; };
    const sold = money(["Sold", "Traded"]), bought = money(["Bought"]), cash = (m) => (ARC.fmtMoney ? ARC.fmtMoney(m.sum) : `$${m.sum}`);
    const moneySay = [sold.n ? `${plural(sold.n, "sale", "sales")} (${cash(sold)})` : "", bought.n ? `${plural(bought.n, "purchase", "purchases")} (${cash(bought)})` : ""].filter(Boolean).join(" and ");
    sheet("↩️ Undo Last Import", `<p>Removes the ${esc(plural(bins.length, "colony", "colonies"))} the import on ${esc(shortDay(x.at))} added, with ${esc(plural(ents, "log entry", "log entries"))} on ${bins.length === 1 ? "it" : "them"} (what you logged since included).</p>${moneySay ? `<p class="pro-why" role="note"><b>${esc(moneySay)} logged on ${bins.length === 1 ? "it go" : "them go"} too, and Money loses ${sold.n + bought.n === 1 ? "it" : "them"}.</b> The toast's Undo puts everything back.</p>` : ""}<p class="muted small">${esc(bins.slice(0, 6).map((b) => b.summary).join(", "))}${bins.length > 6 ? ` and ${bins.length - 6} more` : ""}. Everything else stays as it is.</p>
      <button class="btn primary" id="unimgo">↩️ Remove ${esc(plural(bins.length, "Colony", "Colonies"))}</button><button class="btn" id="unimno">Keep Them</button>`);
    $("unimno").onclick = () => { closeSheet(); toast("Kept: Nothing Changed"); };
    $("unimgo").onclick = () => undoImport();
  }
  async function undoImport() {
    const bins = importedBins();
    if (!bins.length) { closeSheet(); pref("lastImport", null); render(); return; }
    const on = importedLog(bins), was = snap(), last = pref("lastImport"), t = Date.now();
    try {
      await local.run(async () => {
        const ops = [];
        for (const b of bins) ops.push({ op: "remove", list: "tanks", uid: b.uid });
        for (const it of on) ops.push({ op: "remove", list: "log", uid: it.uid });
        // (a deletion marker for each, as any delete leaves, so a linked copy knows they're gone)
        for (const o of ops) { const it = store.lists[o.list].find((y) => y.uid === o.uid), id = it && recOf(it).id; if (id) ops.push({ op: "add", list: "deleted", summary: String(id), description: JSON.stringify({ id, list: o.list === "tanks" ? "bins" : "log", deleted: t, summary: it.summary, v: 1 }) }); }
        await store.applyOps(ops);
      });
      pref("lastImport", null);
      if (card && card._dropUndos) card._dropUndos();
      local.notify(); closeSheet();
      // (E5: and it can be taken back, as Siphon's can: the colonies and their entries come back, the deletion markers go)
      const after = JSON.stringify(snap());
      toast({ message: `↩️ Import Undone: ${bins.length} ${bins.length === 1 ? "Colony" : "Colonies"} Removed`, duration: 10000, action: { text: "Undo", action: async () => {
        if (JSON.stringify(snap()) !== after) { toast("⚠️ Can't Undo: Something Changed Since"); return; }
        try {
          await local.run(async () => { await putBack(was); const marks = (store.lists.deleted || []).filter((it) => { try { return JSON.parse(it.description || "{}").deleted === t; } catch (e) { return false; } }); if (marks.length) await store.applyOps(marks.map((it) => ({ op: "remove", list: "deleted", uid: it.uid }))); });
          if (last) pref("lastImport", last);
          local.notify(); toast(`↩️ Put Back: ${plural(bins.length, "Colony", "Colonies")} And Their Log`);
        } catch (e) { local.notify(); toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
      } } });
    } catch (e) { local.notify(); toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
  }

  // ---------- Select Colonies (the Colonies list's ☑️ Select): archive or delete several at once, with Undo ----------
  let selPick = new Set(), selArm = false, selArmAt = 0;
  function selectSheet(keep) {
    const live = store.lists.tanks.filter((it) => !recOf(it).archived && !isSampleIt(it)).sort((a, b) => String(a.summary).localeCompare(String(b.summary), "en", { numeric: true }));
    if (!keep) { selPick = new Set(); selArm = false; }
    for (const u of [...selPick]) if (!live.some((it) => it.uid === u)) selPick.delete(u);
    if (!live.length) { toast("No Active Colonies To Select"); return; }
    const n = selPick.size, all = n === live.length;
    const rackOf = (it) => String(recOf(it).rack || "").trim();
    const html = `<p class="muted small">Check the colonies, then archive them (their history stays, and they come back from Archived) or delete them with everything logged on them.</p>
      <button class="btn" id="selall">${all ? "☐ Clear All" : `☑️ Select All ${live.length}`}</button>
      <ul class="imcols selbins">${live.map((it) => `<li><label class="chk"><input type="checkbox" data-selbin="${esc(it.uid)}" ${selPick.has(it.uid) ? "checked" : ""}>${esc(it.summary)}${rackOf(it) ? ` <small>${esc(rackOf(it))}</small>` : ""}</label></li>`).join("")}</ul>
      <button class="btn primary" id="selarch" ${n ? "" : "disabled"}>🗃️ Archive ${esc(plural(n, "Colony", "Colonies"))}</button>
      <button class="btn danger" id="seldel" ${n ? "" : "disabled"}>${selArm ? `Tap Again To Delete ${esc(plural(n, "Colony", "Colonies"))}` : `🗑️ Delete ${esc(plural(n, "Colony", "Colonies"))}`}</button>`;
    if (keep && sheetOpen()) { const y = $("sheetbody").scrollTop; $("sheetbody").innerHTML = html; $("sheetbody").scrollTop = y; } else sheet("☑️ Select Colonies", html);
    document.querySelectorAll("#sheetbody [data-selbin]").forEach((el) => { el.onchange = () => { if (el.checked) selPick.add(el.dataset.selbin); else selPick.delete(el.dataset.selbin); selArm = false; selectSheet(true); }; });
    $("selall").onclick = () => { selPick = all ? new Set() : new Set(live.map((it) => it.uid)); selArm = false; selectSheet(true); toast(all ? "Cleared" : `✅ ${plural(live.length, "Colony", "Colonies")} Selected`); };
    $("selarch").onclick = () => selDo("archive");
    // (the second half of a double tap, within half a second of arming, is not the confirm: Duet E13 #5, as the card's _armFresh)
    $("seldel").onclick = (e) => { if (!selArm) { selArm = true; selArmAt = performance.now(); selectSheet(true); toast(`Tap Again To Delete ${plural(n, "Colony", "Colonies")}`); return; } if (e && e.isTrusted && performance.now() - selArmAt < 500) return; selDo("delete"); };
  }
  async function selDo(how) {
    const bins = store.lists.tanks.filter((it) => selPick.has(it.uid));
    if (!bins.length) return;
    const was = snap(), names = new Set(bins.map((b) => String(b.summary).toLowerCase())), t = Date.now();
    try {
      await local.run(async () => {
        const ops = [];
        if (how === "archive") for (const b of bins) { const d = recOf(b); if (!d.id && window.IsopodLogic && IsopodLogic.binId) d.id = IsopodLogic.binId(b.summary); delete d.parked; ops.push({ op: "update", list: "tanks", uid: b.uid, description: JSON.stringify({ ...d, archived: true, updated: t }), status: "completed" }); }
        else {
          const gone = bins.concat(store.lists.log.filter((it) => names.has(String(recOf(it).species || "").toLowerCase())));
          for (const it of gone) {
            const list = bins.includes(it) ? "tanks" : "log", id = recOf(it).id;
            ops.push({ op: "remove", list, uid: it.uid });
            if (id) ops.push({ op: "add", list: "deleted", summary: String(id), description: JSON.stringify({ id, list: list === "tanks" ? "bins" : "log", deleted: t, summary: it.summary, v: 1 }) });
          }
        }
        await store.applyOps(ops);
      });
      local.notify(); closeSheet(); selPick = new Set(); selArm = false;
      undoable(`✅ ${how === "archive" ? "Archived" : "Deleted"} ${plural(bins.length, "Colony", "Colonies")}`, was);
    } catch (e) { local.notify(); toast(`⚠️ Not ${how === "archive" ? "Archived" : "Deleted"}: ${(e && e.message) || e}`); }
  }
  // ---------- Bring Back All: the colonies an import put in Archived past the free limit (parked: "import") ----------
  // (parked "limit": kept in Archived when Pro ended, E9 #6; both come back the same way)
  const parkedBins = () => store.lists.tanks.filter((it) => { const d = recOf(it); return d.archived && (d.parked === "import" || d.parked === "limit"); });
  // ---------- E9 #6 (Stephen, Dec 31 2026): once Pro is off (a trial or a subscription ended), Free's limit on ACTIVE
  // colonies applies again, also to someone already over it. Nothing is deleted or hidden: the first time it applies (each
  // start until it's done) the keeper picks which stay active (the first ones to start with); the rest are parked in
  // Archived (parked "limit") and Pro's Bring Back All returns them. Springtail cultures and samples don't count. ----------
  let lapseAsked = false, lapseSt = null;
  const lapseLive = () => store.lists.tanks.filter((x) => PRO.counts(x));
  function checkLapse() {
    if (lapseAsked || PRO.active || !Number.isFinite(PRO.limit) || sheetOpen() || (() => { try { return !!(AU && AU.isBlocked && AU.isBlocked()); } catch (e) { return false; } })()) return;
    const live = lapseLive();
    if (live.length <= PRO.limit) return;
    lapseAsked = true;
    lapseSt = { keep: new Set(live.slice(0, PRO.limit).map((x) => x.uid)) };
    lapseSheet();
  }
  function lapseSheet() {
    const live = lapseLive(), L0 = PRO.limit, keep = lapseSt.keep, k = live.filter((x) => keep.has(x.uid)).length;
    sheet(`Pick The ${L0} To Keep Active`, `<p>Pro is off now (a trial or a subscription ended), and the free version keeps <b>${L0} active colonies</b>. You have ${live.length}.</p><p class="small">Pick the ${L0} to keep active. The rest go to Archived with all their details and history: nothing is deleted, and Pro brings them all back in one tap. Springtail cultures don't count.</p>
      <p class="small" id="lapsen" aria-live="polite"><b>${k} Of ${L0} Picked</b></p><ul class="imcols impick">${live.map((x) => `<li><label class="chk"><input type="checkbox" data-lapsepick="${esc(x.uid)}" ${keep.has(x.uid) ? "checked" : ""} ${!keep.has(x.uid) && k >= L0 ? "disabled" : ""}>${esc(x.summary)}</label></li>`).join("")}</ul>
      <button class="btn primary" id="lapsekeep">Keep These ${k} Active</button><button class="btn" id="lapsepro">⭐ See Pro</button><p class="muted small">Not now? It asks again the next time ${esc(CFG.appName)} starts.</p>`);
    document.querySelectorAll("#sheetbody [data-lapsepick]").forEach((el) => { el.onchange = () => {
      const u = el.dataset.lapsepick;
      if (el.checked) { if (keep.size >= L0) { el.checked = false; toast(`⚠️ ${L0} Of ${L0} Picked: Uncheck One First`); return; } keep.add(u); } else keep.delete(u);
      const y = $("sheetbody").scrollTop; lapseSheet(); $("sheetbody").scrollTop = y;
      const b = [...document.querySelectorAll("#sheetbody [data-lapsepick]")].find((x) => x.dataset.lapsepick === u); if (b) b.focus({ preventScroll: true });
    }; });
    $("lapsekeep").onclick = () => lapseKeep();
    $("lapsepro").onclick = () => proSheet(false, `The Free Version Keeps ${L0} Active Colonies: Pro Keeps Them All Active`);
  }
  async function lapseKeep() {
    const live = lapseLive(), park = live.filter((x) => !lapseSt.keep.has(x.uid));
    if (lapseSt.keep.size > PRO.limit) { toast(`⚠️ ${lapseSt.keep.size} Picked: The Free Version Keeps ${PRO.limit}`); return; }
    if (!park.length) { closeSheet(); return; }
    const was = snap(), t = Date.now();
    try {
      await local.run(async () => { await store.applyOps(park.map((b) => ({ op: "update", list: "tanks", uid: b.uid, description: JSON.stringify({ ...recOf(b), archived: true, parked: "limit", updated: t }) }))); });
      local.notify(); closeSheet();
      undoable(`✅ ${live.length - park.length} Kept Active · ${plural(park.length, "Colony", "Colonies")} In Archived: Pro Brings ${park.length === 1 ? "It" : "Them"} Back`, was);
    } catch (e) { local.notify(); toast(`⚠️ Not Changed: ${(e && e.message) || e}`); }
  }
  // When Pro turns on (bought, restored, or found by the store check; the test build's switch too), every colony parked in
  // Archived at the free limit (parked "import" or "limit") comes back by itself, in one save, with a toast naming the count
  // and Undo, after the store's thank-you (Stephen, Jan 1 2027; as Corkbark). A colony the keeper archived (no parked flag)
  // stays where it is. Anything left keeps Bring Back All (More › Your Data, the Pro sheet).
  function proBackSay() {
    const on = !!(PRO && PRO.active), was = proWas; proWas = on;
    if (!on || was !== false) return;
    if (!parkedBins().length) return;
    setTimeout(() => { if (PRO.active) bringBackAll({ auto: true }); }, 3600);
  }
  async function bringBackAll(o = {}) {
    const bins = parkedBins();
    if (!bins.length) { if (!o.auto) toast("Nothing To Bring Back"); return; }
    if (!PRO.canAdd(bins.length)) { proSheet(false, `Bring Back ${plural(bins.length, "Colony", "Colonies")}: The Free Version Keeps ${PRO.limit} Active Colonies`); return; }
    const was = snap(), t = Date.now(), ws = weekStartDay();
    try {
      await local.run(async () => {
        await store.applyOps(bins.map((b) => { const d = recOf(b); delete d.archived; delete d.parked; return { op: "update", list: "tanks", uid: b.uid, description: JSON.stringify({ ...d, updated: t }), status: String((window.IsopodLogic && IsopodLogic.careIso ? IsopodLogic.careIso(d.last_care) : d.last_care) || "") >= ws ? "completed" : "needs_action" }; }));
      });
      local.notify(); if (sheetOpen() && $("pbback")) proSheet(true);
      undoable(o.auto ? `♻️ ${BRAND} Pro: Brought Back ${plural(bins.length, "Colony", "Colonies")} From Archived` : `✅ Brought Back ${plural(bins.length, "Colony", "Colonies")}`, was);
    } catch (e) { local.notify(); toast(`⚠️ Not Brought Back: ${(e && e.message) || e}`); }
  }

  // ---------- sample colonies (an empty grove can try the app) ----------
  // Every record they make carries sample: true. They stay on this phone (the owner link won't sync while there are any),
  // are left out of backup files unless kept, and never count toward the free limit. Remove Samples / Keep Them (with Undo)
  // are on the banner the Colonies and Today pages show.
  const recOf = (it) => { try { return JSON.parse(it.description || "{}") || {}; } catch (e) { return {}; } };
  // (E5 scale: only a record whose text says "sample" is parsed; the log's thousands of entries are asked on every draw)
  const isSampleIt = (it) => !!it && typeof it.description === "string" && it.description.includes('"sample"') && recOf(it).sample === true;
  const hasSamples = () => ["tanks", "log", "supplies"].some((l) => (store.lists[l] || []).some(isSampleIt));
  // what's not sample data: no sample record, and no entry on a sample colony (entries name their colony)
  function notSample() {
    const names = new Set(store.lists.tanks.filter(isSampleIt).map((it) => String(it.summary).toLowerCase()));
    return (list, it) => !isSampleIt(it) && !(list === "log" && names.has(String(recOf(it).species || "").toLowerCase()));
  }
  let samplesBusy = false;
  async function samples() {
    if (samplesBusy) return;
    if (store.lists.tanks.length) { toast("Samples Are Only For An Empty Grove"); return; }
    /*@test*/if (LINK && LINK.isOwner && LINK.isOwner()) { toast("⚠️ Samples Not Added: This Phone Is Linked To Home Assistant"); return; }/*@end-test*/
    samplesBusy = true;
    try { await addSamples(); } finally { samplesBusy = false; }
  }
  // the lists as they are, for Undo
  const snap = () => ({ tanks: store.lists.tanks.slice(), log: store.lists.log.slice(), supplies: store.lists.supplies.slice() });
  async function putBack(was) {
    const ops = [];
    for (const l of ["tanks", "log", "supplies"]) {
      const keepU = new Set(was[l].map((x) => x.uid));
      for (const it of store.lists[l]) if (!keepU.has(it.uid)) ops.push({ op: "remove", list: l, uid: it.uid });
      const now = new Map(store.lists[l].map((x) => [x.uid, x]));
      for (const it of was[l]) { const cur = now.get(it.uid); if (!cur) ops.push({ op: "add", list: l, summary: it.summary, status: it.status, description: it.description }); else if (cur.description !== it.description || cur.summary !== it.summary) ops.push({ op: "update", list: l, uid: it.uid, rename: it.summary, description: it.description }); }
    }
    if (ops.length) await store.applyOps(ops);
  }
  function undoable(msg, was, onUndo) {
    const after = JSON.stringify(snap());
    toast({ message: msg, duration: 7000, action: { text: "Undo", action: async () => {
      if (JSON.stringify(snap()) !== after) { toast("⚠️ Can't Undo: Something Changed Since"); return; }
      try { await local.run(() => putBack(was)); if (onUndo) onUndo(); local.notify(); toast("↩️ Undone"); } catch (e) { local.notify(); toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
    } } });
  }
  async function clearSamples() {
    if (samplesBusy || !hasSamples()) return;
    samplesBusy = true;
    const was = snap(), n = store.lists.tanks.filter(isSampleIt).length;
    try {
      await local.run(async () => {
        const keep = notSample(), ops = [];
        for (const l of ["tanks", "log", "supplies"]) for (const it of store.lists[l]) if (!keep(l, it)) ops.push({ op: "remove", list: l, uid: it.uid });
        if (ops.length) await store.applyOps(ops); // (no deletion markers: samples never left this phone)
      });
      local.notify();
      undoable(`✅ Removed ${n} Sample ${n === 1 ? "Colony" : "Colonies"}`, was);
    } catch (e) { local.notify(); toast(`⚠️ Not Removed: ${(e && e.message) || e}`); } finally { samplesBusy = false; }
  }
  async function keepSamples() {
    if (samplesBusy || !hasSamples()) return;
    const n = store.lists.tanks.filter(isSampleIt).length;
    if (!PRO.canAdd(n)) { PRO.refuse(`Not Kept: The Free Version Keeps ${PRO.limit} Active Colonies. Remove The Samples, Or Get Pro`); return; }
    samplesBusy = true;
    const was = snap();
    try {
      await local.run(async () => {
        const ops = [];
        for (const l of ["tanks", "log", "supplies"]) for (const it of store.lists[l]) if (isSampleIt(it)) { const d = recOf(it); delete d.sample; ops.push({ op: "update", list: l, uid: it.uid, description: JSON.stringify(d) }); }
        await store.applyOps(ops);
      });
      local.notify();
      undoable(`✅ Kept ${n} ${n === 1 ? "Colony" : "Colonies"} As Your Own`, was);
    } catch (e) { local.notify(); toast(`⚠️ Not Kept: ${(e && e.message) || e}`); } finally { samplesBusy = false; }
  }
  async function addSamples() {
    const run = (s, d) => IsoScripts.runScript(store, s, d);
    const add = [["Rubber Ducky", "24"], ["Dairy Cow", "60"], ["Powder Orange", "20-30"]];
    const before = new Set(["tanks", "log", "supplies"].flatMap((l) => store.lists[l].map((x) => x.uid)));
    // everything just written gets sample: true
    const mark = async () => {
      const ops = [];
      for (const l of ["tanks", "log", "supplies"]) for (const it of store.lists[l]) if (!before.has(it.uid)) ops.push({ op: "update", list: l, uid: it.uid, description: JSON.stringify({ ...recOf(it), sample: true }) });
      if (ops.length) await store.applyOps(ops);
    };
    try {
      await local.run(async () => {
        try { await addAll(); } finally { await mark(); }
      });
      local.notify();
      undoable("✅ Added 3 Sample Colonies: Remove Them Any Time From The Banner", { tanks: [], log: store.lists.log.filter((x) => before.has(x.uid)), supplies: store.lists.supplies.filter((x) => before.has(x.uid)) });
    } catch (e) { local.notify(); toast(`⚠️ Samples Not Added: ${(e && e.message) || e}`); }
    async function addAll() {
        for (const [n, c] of add) { const r = await run("isopod_add", { species: n, count: c }); if (!r.ok) throw new Error(r.error); }
        for (const d of [{ species: "Dairy Cow", event: "Mancae Spotted" }, { species: "Dairy Cow", event: "Protein" }, { species: "Powder Orange", event: "Calcium" }, { species: "", event: "Bought", what: "Leaf Litter", price: "12.99", cat: "Supplies" }, { species: "Dairy Cow", event: "Sold", quantity: "10", price: "35", buyer: "Local Expo", cat: "Isopods" }]) {
          const r = await run("isopod_log", d); if (!r.ok) throw new Error(r.error);
        }
    }
  }

  // ---------- the app's own sheets ----------
  let sheetFrom = null;
  // what had focus inside the card's shadow root (document.activeElement is only the card itself), so closing the sheet
  // puts TalkBack's focus back on the button that opened it, or on the same button after a redraw (by id)
  const deepActive = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  // (a tap doesn't always move focus, e.g. TalkBack's double-tap: the last button tapped stands in for it)
  let lastTap = null;
  document.addEventListener("click", (e) => { const t = e.composedPath ? e.composedPath()[0] : e.target; const b = t && t.closest ? t.closest("button, [data-app], [role=button]") : null; if (b && !b.closest("#appsheet")) lastTap = b; }, true);
  function sheet(title, html) {
    let a = deepActive(); if (!a || a === document.body || a.shadowRoot) a = lastTap;
    if (!sheetOpen() || !sheetFrom) sheetFrom = a && a !== document.body ? { el: a, id: a.id, root: a.getRootNode() } : null;
    $("sheett").textContent = title; $("sheetbody").innerHTML = html; $("appsheet").classList.remove("hidden");
    $("host").setAttribute("inert", ""); // (the page behind the sheet can't be reached by TalkBack or Tab)
    setTimeout(() => $("sheett").focus(), 30);
  }
  function closeSheet() {
    $("appsheet").classList.add("hidden"); $("sheetbody").innerHTML = ""; $("host").removeAttribute("inert");
    const f = sheetFrom; sheetFrom = null;
    try { const el = f && (f.el.isConnected ? f.el : f.id && f.root && f.root.getElementById ? f.root.getElementById(f.id) : null); if (el && el.focus) el.focus(); } catch (e) { /* gone */ }
  }
  $("sheetx").addEventListener("click", closeSheet);
  $("appsheet").addEventListener("click", (e) => { if (e.target.id === "appsheet") closeSheet(); });
  // a tap in the app's sheet (Replace Everything, Pro) that lands on the bottom bar as the sheet closes isn't a tab change
  $("appsheet").addEventListener("click", () => { window.__isoSheetTapAt = Date.now(); }, true);
  const sheetOpen = () => !$("appsheet").classList.contains("hidden");

  let pricesAsked = false;
  let proWhy = ""; // (why the sheet opened: a refusal at the free limit; kept when the store redraws it)
  function proSheet(redraw, why) {
    if (redraw !== true) proWhy = why || ""; why = proWhy;
    const test = TEST, n = PRO.activeCount();
    // prices: from the store when it sells Pro; the planned prices otherwise (test builds, not on sale yet)
    const pr = (BILL && BILL.state.prices) || {}, store = !!BILL;
    if (store && !pricesAsked) { pricesAsked = true; BILL.loadPrices(); }
    const plans = [["yearly", "Yearly", "$19.99 / Year", "7-Day Free Trial"], ["monthly", "Monthly", "$2.99 / Month", ""], ["lifetime", "Lifetime", "$44.99 Once", ""]]
      .map(([k, a, b, c]) => [k, a, store ? (pr[k] ? pr[k].price + (k === "yearly" ? " / Year" : k === "monthly" ? " / Month" : " Once") : "") : b, store ? (pr[k] && pr[k].trial ? "7-Day Free Trial" : "") : c]);
    // the yearly plan's saving against a year of monthly, as Siphon's and Corkbark's sheets say it (Duet E9 #9)
    const save = (() => { try { if (store) return BILL.savings ? BILL.savings() : null; const p = Math.round((1 - 19.99 / (2.99 * 12)) * 100); return p >= 1 ? p : null; } catch (e) { return null; } })();
    if (save) { const y = plans.find((x) => x[0] === "yearly"); if (y && y[2]) y[3] = [y[3], `Save ${save}%`].filter(Boolean).join(" · "); }
    const owned = store && BILL.owned, busy = store && BILL.state.busy;
    // what was bought: the plan, its renewal or end date when the store gives one, and Upgrade To Lifetime for a subscriber
    // (as Siphon's More → Siphon Pro; s-fishroom found only a thank-you line there)
    const sub = owned && !BILL.lifetime ? BILL.sub : null, day = (iso) => { const d = iso ? new Date(/^\d+$/.test(String(iso)) ? +iso : iso) : null; return d && !isNaN(d) ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : ""; };
    // (Rule 0 with Corkbark, Duet E9 #5: Lifetime bought while a subscription still runs says it keeps renewing until cancelled)
    const planLine = !owned ? "" : BILL.lifetime ? `Your Plan: Lifetime. Yours to keep, no renewal.${BILL.sub && !BILL.sub.willCancel ? ` You also have a subscription: cancel it with Manage Subscription so ${IOS ? "the App Store" : "Google Play"} doesn't charge you again.` : ""}` : sub ? `Your Plan: ${sub.plan === "yearly" ? "Yearly" : sub.plan === "monthly" ? "Monthly" : "Subscription"}${sub.grace ? `. ${IOS ? "The App Store" : "Google Play"} couldn't take the last payment: update it to keep Pro.` : sub.willCancel ? (day(sub.renews) ? `. Ends on ${day(sub.renews)}: it won't renew.` : ". It won't renew.") : day(sub.renews) ? `. Renews on ${day(sub.renews)}.` : `. Renews automatically until you cancel in ${IOS ? "the App Store" : "Google Play"}.`}` : "";
    const life = plans.find((x) => x[0] === "lifetime");
    const status = /*@test*/test ? (PRO.active ? "⭐ Pro is unlocked on this test build." : "Showing the free version on this test build.")
      : /*@end-test*/BETA ? "⭐ Pro is unlocked for every tester. Thank you for testing!" : owned ? (BILL.lifetime ? "⭐ Pro is yours for life. Thank you!" : "⭐ Pro is on. Thank you!")
      : store && BILL.pending ? "⏳ Purchase pending: Pro unlocks as soon as the store confirms the payment."
      : store ? (BILL.state.priceErr ? `⚠️ ${BILL.state.priceErr}` : "") : "Pro isn't on sale yet. Thanks for being an early grower!";
    const html = `${why && !PRO.active ? `<p class="pro-why" role="alert"><b>${esc(why)}</b></p>` : ""}<p>Free keeps <b>${PRO.limit} active colonies</b> with the guide, breeder tools, Today, reminders, Money and backups. Pro is for bigger groves and sellers: unlimited colonies, Claims and Holds on your sales, Shipping Charged and Postage Paid${cloudSetup() ? ", and Cloud Backup every night to Google Drive (restoring stays free)" : ""}.</p>
      <div class="muted">You have ${n} active ${n === 1 ? "colony" : "colonies"}. Springtail cultures and sample colonies don't count.</div>
      ${archPickHtml(why)}
      ${plans.map(([k, a, b, c]) => store && !owned ? `<button class="btn plan" data-buy="${k}" ${busy || !b ? "disabled" : ""}><b>${a}</b><span>${esc(b || (/Couldn't Reach/.test(BILL.state.priceErr || "") ? "Not Loaded" : "Not Listed Yet"))}${c ? ` · ${c}` : ""}</span></button>` : `<div class="plan"><b>${a}</b><span>${esc(b)}${c ? ` · ${c}` : ""}</span></div>`).join("")}
      <p class="muted" id="prostat">${esc(status)}</p>
      ${planLine ? `<p id="proplan">${esc(planLine)}</p>` : ""}
      ${PRO.active && parkedBins().length ? `<button class="btn primary" id="pbback">♻️ Bring Back All ${parkedBins().length}</button><p class="muted small">${esc(plural(parkedBins().length, "colony", "colonies"))} kept in Archived at the free limit.</p>` : ""}
      ${sub && life && life[2] ? `<button class="btn plan" id="pupgrade" data-buy="lifetime" ${busy ? "disabled" : ""}><b>Upgrade To Lifetime</b><span>${esc(life[2])}</span></button><p class="muted small">Buying Lifetime doesn't stop your subscription: cancel it with Manage Subscription afterwards.</p>` : ""}
      ${/*@test*/test ? `<button class="btn" id="pfree">${PRO.active ? "Preview Free Version" : "Show Pro Again"}</button>` : /*@end-test*/""}
      ${store ? `<button class="btn" id="prestore" ${busy ? "disabled" : ""}>Restore Purchase</button>${BILL.sub ? `<button class="btn" id="pmanage">Manage Subscription</button>` : ""}` : ""}
      ${store && !owned && BILL.canRedeem ? `<button class="btn" id="predeem">Redeem A Code</button>` : ""}
      ${store && !owned && pr.yearly && pr.yearly.trial ? `<p class="muted" id="protrial">Free for 7 days, then ${esc(pr.yearly.price)} per year unless you cancel before the trial ends.</p>` : ""}
      ${store ? `<p class="muted">${IOS ? "Payment is charged to your Apple Account. Subscriptions renew until cancelled in your Apple Account settings: cancel at least 24 hours before the end of a period to avoid the next charge." : "Subscriptions renew until cancelled. Cancel anytime in Google Play: Subscriptions. Payment is handled by Google."}</p>` : ""}
      <p class="muted small prolinks">${IOS ? `<button type="button" class="link" id="pterms">Terms Of Use</button><span aria-hidden="true"> · </span>` : ""}<button type="button" class="link" id="pprivacy">Privacy Policy</button></p>`;
    if (redraw === true) { if (sheetOpen()) $("sheetbody").innerHTML = html; } else sheet(`⭐ ${BRAND} Pro`, html);
    archPickBind();
    /*@test*/const b = $("pfree"); if (b) b.onclick = () => { pref("previewFree", PRO.active ? "1" : null); closeSheet(); render(); proBackSay(); toast(PRO.active ? "⭐ Pro On (Test Build)" : `Free Version: ${PRO.limit} Active Colonies`); };/*@end-test*/
    document.querySelectorAll("#sheetbody [data-buy]").forEach((el) => { el.onclick = () => BILL.buy(el.dataset.buy).then(() => proSheet(true)); });
    const pb = $("pbback"); if (pb) pb.onclick = () => bringBackAll();
    const rs = $("prestore"); if (rs) rs.onclick = () => BILL.restore().then(() => proSheet(true));
    // the links Apple 3.1.2 wants in the app (E9 #4: Apple's standard Terms Of Use, as the listing), and Redeem A Code (E9 #8)
    const web = (u) => { if (P.Browser && P.Browser.open) P.Browser.open({ url: u }).catch(() => toast("⚠️ Couldn't Open The Page: Check The Connection, Then Try Again")); else (window.__openUrl || ((x) => { window.open(x, "_blank", "noopener"); }))(u); };
    const tm = $("pterms"); if (tm) tm.onclick = () => web("https://www.apple.com/legal/internet-services/itunes/dev/stdeula/");
    const pv = $("pprivacy"); if (pv) pv.onclick = () => web("https://stephenevans0906.github.io/ha-animal-room-cards/isopod/privacy.html");
    const rd = $("predeem"); if (rd) rd.onclick = () => BILL.redeem();
    // (an iPhone: Apple's own Manage Subscription screen when the plugin has it, else Apple's subscriptions page)
    const mg = $("pmanage"); if (mg) mg.onclick = () => { const NP = P.NativePurchases; if (IOS && NP && NP.manageSubscriptions) { NP.manageSubscriptions().then(() => BILL.check && BILL.check("manage"), () => toast("⚠️ Couldn't Open Subscriptions: Open Settings, Tap Your Name, Then Subscriptions")); return; } const u = IOS ? IsoBilling.IOS_MANAGE : IsoBilling.MANAGE(CFG.appId); if (window.__openUrl) window.__openUrl(u); else window.open(u, "_blank"); };
  }
  // the Free limit's way out: the colonies that count, each with Archive (tap twice, right there), then the sheet closes so
  // the form behind it can be saved again (Archive was at the bottom of a colony's Details tab; l-beginner took 3 tries)
  let archArm = null;
  function archPickHtml(why) {
    if (PRO.active || !why || !card) return "";
    const list = store.lists.tanks.filter((x) => PRO.counts(x)).map((x) => x.summary).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    if (!list.length) return "";
    return `<h3 class="pro-archh">Make Room: Archive A Colony</h3><p class="muted small">An archived colony keeps its history, and you can unarchive it from Colonies any time.</p>
      <div class="pro-arch">${list.map((nm) => `<div class="kv"><span>${esc(nm)}</span><button class="btn" data-parch="${esc(nm)}" aria-label="${esc(`Archive ${nm}`)}">Archive</button></div>`).join("")}</div>`;
  }
  function archPickBind() {
    document.querySelectorAll("#sheetbody [data-parch]").forEach((el) => {
      el.onclick = async () => {
        const nm = el.dataset.parch;
        if (!archArm || archArm.nm !== nm || Date.now() - archArm.at < 400) { if (!archArm || archArm.nm !== nm) { archArm = { nm, at: Date.now() }; document.querySelectorAll("#sheetbody [data-parch]").forEach((x) => { x.textContent = "Archive"; }); el.textContent = "Tap Again To Archive"; setTimeout(() => { if (archArm && archArm.nm === nm) { archArm = null; if (el.isConnected) el.textContent = "Archive"; } }, 5000); } return; }
        archArm = null;
        const b = card && card._model ? card._model().bins.find((x) => x.summary === nm && !x._d.archived) : null;
        if (!b) { toast("⚠️ That Colony Is Gone"); return; }
        el.disabled = true; el.textContent = "Archiving…";
        card._state.confirmArch = nm; if (card._armAt) card._armAt.arch = null;
        await card._archiveBin(b);
        if (store.lists.tanks.some((x) => x.summary === nm && /"archived":true/.test(x.description || ""))) closeSheet(); else { el.disabled = false; el.textContent = "Archive"; }
      };
    });
  }
  function dataSheet() {
    const c = store.counts();
    sheet("📱 Phone Data", `<div class="kv"><span>Colonies</span><b>${c.activeTanks} Active${c.archivedTanks ? `, ${c.archivedTanks} Archived` : ""}</b></div>
      <div class="kv"><span>Log Entries</span><b>${c.log}</b></div><div class="kv"><span>Supplies</span><b>${c.supplies}</b></div>
      <p class="muted">${esc(store.backend.label || "")}. Nothing is sent anywhere. Uninstalling the app deletes it, so save a backup file now and then.</p>
      ${store.problems && store.problems.length ? `<p class="muted">⚠️ At start-up: ${esc(store.problems.join("; "))}</p>` : ""}
      <button class="btn primary" id="dbak">💾 Save A Backup File</button>`);
    $("dbak").onclick = () => { closeSheet(); action("backup"); };
  }
  function privacySheet() {
    sheet("🔒 Privacy", `<p>${esc(BRAND)} has no account, no ads and no tracking. Your colonies, log, money and photos are kept on this phone only.</p>
      <p>Nothing leaves the phone unless you send it: a backup or export you share, or feedback you email.</p>`);
  }
  function feedback() {
    const b = CFG.build || {};
    const body = `\n\n—\n${CFG.appName} build ${b.number || "?"} (${b.commit || "local"}) · ${navigator.userAgent}`;
    const url = `mailto:${CFG.feedbackEmail}?subject=${encodeURIComponent(`${BRAND} Feedback`)}&body=${encodeURIComponent(body)}`;
    if (window.__openUrl) window.__openUrl(url); else window.location.href = url;
  }
  // Share Leaflitter (More → Help): the app's page on the project site, which links to both stores. The share sheet, else the
  // browser's, else the link is copied; a cancelled share says nothing (test6154)
  const SHARE_APP_URL = "https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/";
  let shareAppAt = 0;
  async function shareApp() {
    if (Date.now() - shareAppAt < 500) return; shareAppAt = Date.now();
    const text = `${BRAND}, the isopod keeping app I use:`, url = SHARE_APP_URL;
    const cancelled = (e) => /cancel|abort/i.test(String((e && (e.message || e.name)) || e));
    try {
      if (P.Share && P.Share.share) { await P.Share.share({ title: BRAND, text, url, dialogTitle: `Share ${BRAND}` }); toast(`📤 Thanks For Sharing ${BRAND}!`); return; }
      if (navigator.share) { await navigator.share({ title: BRAND, text, url }); toast(`📤 Thanks For Sharing ${BRAND}!`); return; }
    } catch (e) { if (cancelled(e)) return; }
    try {
      const t = `${text} ${url}`;
      if (P.Clipboard && P.Clipboard.write) await P.Clipboard.write({ string: t }); else await navigator.clipboard.writeText(t);
      toast("🔗 Link Copied");
    } catch (e) { toast(`⚠️ Couldn't Share ${BRAND}: The Link Is ${url}`); }
  }
  function action(name) {
    if (name === "backup") return backupFile().then((doc) => { if (!doc.photosError) return doc; toast(`⚠️ Photos Couldn't Be Read (${doc.photosError}): The Backup Has Everything Else`); return new Promise((r) => setTimeout(() => r(doc), 2500)); }).then((doc) => shareFile(`${BRAND.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-backup-${localDay()}.json`, JSON.stringify(doc, null, 1), "application/json"));
    if (name === "restore") return $("file").click();
    if (name === "import") return importPick();
    if (name === "pro") return proSheet();
    if (name === "storage") return dataSheet();
    if (name === "autobackup") return autoSheet();
    if (name === "cloud") return cloudSheet();
    if (name === "privacy") return privacySheet();
    if (name === "whatsnew") { startUpdates(); return AUL ? AUL.openList().catch(() => toast("⚠️ Couldn't Open What's New")) : toast("⚠️ Couldn't Open What's New"); }
    if (name === "feedback") return feedback();
    if (name === "shareapp") return shareApp();
    if (name === "samples") return samples();
    if (name === "samplesclear") return clearSamples();
    if (name === "sampleskeep") return keepSamples();
    if (name === "hintok") { pref("hintFirst", "1"); return render(); }
    if (name === "hintseen") { pref("hintFirst", "1"); return; }
    if (name === "undorestore") return undoRestore();
    if (name === "undoimport") return undoImportSheet();
    if (name === "selectbins") return selectSheet();
    if (name === "bringback") return bringBackAll();
    if (name === "reminders") return remSheet();
    if (name === "maint") return maintSheet();
    if (name === "room" || name === "awayback" || name === "welcomeok" || name === "away" || name === "gapaway" || name === "gapno") return window.IsoRoom ? IsoRoom.action(name, card) : toast("⚠️ Room And Trips Aren't In This Build");
    if (name === "sitter") return window.IsoSitter ? IsoSitter.open() : toast("⚠️ The Pet Sitter Sheet Isn't In This Build");
    /*@test*/if (name === "owner") { if (LINK) return LINK.tap(); return toast("The Home Assistant Link Isn't In This Build"); }/*@end-test*/
  }
  function info() {
    const b = CFG.build || {}, c = store.counts();
    return {
      version: `${CFG.appName} · Build ${b.number || "Local"}${b.commit ? ` (${b.commit})` : ""}`,
      pro: false, proName: `${BRAND} ` + (PRO.active ? (/*@test*/TEST ? "Pro (Unlocked On This Test Build)" : /*@end-test*/BETA ? "Pro (Unlocked For Testers)" : "Pro (Unlocked)") : "Pro"), // (More › Leaflitter Pro, as App Review is told: Duet E9 #9)
      samples: hasSamples(), realColonies: store.lists.tanks.filter((x) => !isSampleIt(x)).length, hintSeen: pref("hintFirst") === "1",
      limitText: PRO.active ? "Unlimited colonies" : `${PRO.activeCount()} of ${PRO.limit} free colonies used`,
      restoredAt: +pref("restoredAt") || 0,
      lastImport: (() => { const x = lastImport(), n = x ? importedBins().length : 0; return n ? `${n} ${n === 1 ? "Colony" : "Colonies"}, ${shortDay(x.at)}` : ""; })(),
      parked: parkedBins().length,
      reminders: remOn() ? (remBlocked() ? "⚠️ On, But Blocked By The Phone" : `On · ${hourLabel(remAt())}`) : "Off",
      maint: window.IsopodLogic ? IsopodLogic.maintLabel(maint()) : "Off",
      autoBackup: abLine(),
      cloud: cloudLine(),
      counts: `${c.activeTanks} ${c.activeTanks === 1 ? "Colony" : "Colonies"} · ${c.log} Log ${c.log === 1 ? "Entry" : "Entries"}`,
    };
  }
  window.IsoApp = { autoBackup: () => autoBackup(), cloud: () => CB, importBytes: (name, bytes) => importBytes(name, bytes), /*@test*/get link() { return LINK; }, loadLink: () => loadLink(), linkHtml: () => (LINK && LINK.section ? LINK.section() : ""), linkTap: () => { if (!LINK) return false; LINK.tap(); return true; },/*@end-test*/ backupFile, get photoFiles() { return KEEPER; }, remPlan: () => remPlan(), remAsk: () => remAsk(), remTurnOn: () => remTurnOn(), remDismiss: () => remDismiss(), maint, maintSave, action, toast, shareB64, sitterLoad, sitterSave, sitterRead, buyersLoad, buyersSave, buyersRead, roomLoad, roomSave, roomRead, sheet, closeSheet, openLink: (u) => openLink(u), info, restore, readBackup, lineIssues, syncLineCheck, backupDoc, samples, clearSamples, keepSamples, hasSamples, store, local, PRO, tabChanged: () => hideToast(), get card() { return card; } };

  // ---------- the home-screen widget: what's due today ----------
  let widgetTimer = null;
  // what is due on each of the next n days: the card's schedule, with anything due on a day (today, overdue, or one of the
  // days after) carried to every day after it until it's logged (the card lists a job once, on the day it comes due; E2: a
  // job that comes due on a day the app isn't opened stays on the later reminders and widget days), its days late counted
  // from that day (an On These Days job from its latest picked day missed, CareJobs.dueOn, as Today counts it)
  function dueByDay(n) {
    let days = []; try { days = card.dueSchedule(n); } catch (e) { return []; }
    const CJ = window.CareJobs, jobSt = new Map();
    const stOf = (it) => {
      if (!CJ || !it.job) return null;
      if (!jobSt.has(it.bin)) { let l = []; try { const b = card._model().bins.find((x) => x.summary === it.bin); l = b ? card._jobsOf(b) : []; } catch (e) { l = []; } jobSt.set(it.bin, l); }
      return jobSt.get(it.bin).find((j) => j.id === it.job) || null;
    };
    const KIND_ORDER = ["Misting", "Protein", "Calcium", "Top-Up"];
    let live = []; try { live = card._model().bins.filter((b) => !b._d.archived).map((b) => b.summary); } catch (e) { live = []; }
    const binIx = (n) => { const k = live.indexOf(n); return k < 0 ? live.length : k; };
    const carry = [];
    const out = days.map((d, i) => {
      const items = d.items.slice();
      for (const c of carry) {
        if (items.some((x) => x.bin === c.it.bin && x.kind === c.it.kind)) continue;
        let late = (+c.it.late || 0) + i - c.i;
        const st = stOf(c.it);
        if (st && st.job && st.job.weekdays) { const on = CJ.dueOn(st, d.date); if (on && ARC.daysBetween) late = Math.max(0, ARC.daysBetween(on, d.date)); }
        items.push({ ...c.it, late });
      }
      for (const it of d.items) if (!carry.some((c) => c.it.bin === it.bin && c.it.kind === it.kind)) carry.push({ it, i });
      // (in the card's own order, so a day reads the same whichever day it was planned on)
      const key = (it) => { const k = KIND_ORDER.indexOf(it.kind), st = it.job ? stOf(it) : null, jl = st ? jobSt.get(it.bin) : null; return [it.job ? 2 : k < 0 ? 1 : 0, binIx(it.bin), it.job ? (jl ? jl.indexOf(st) : 0) : k]; };
      items.sort((x, y) => { const a = key(x), b = key(y); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
      const by = Object.create(null); items.forEach((it) => { (by[it.kind] = by[it.kind] || []).push(it.bin); });
      return { date: d.date, items, named: Object.entries(by).map(([k, v]) => `${k}: ${v.join(", ")}`) };
    });
    return window.IsoRoom ? IsoRoom.plan(out) : out; // (Away Dates: trip days have nothing due; it waits for the day back)
  }
  function widgetJson() {
    if (!card) return null;
    const live = card._model().bins.filter((b) => !b._d.archived);
    // today, and the next 6 days for the widget to show by its own clock when the app isn't open
    const dayOf = (d) => {
      const by = Object.create(null); ((d && d.items) || []).forEach((it) => { const r = (by[it.bin] = by[it.bin] || { kinds: [], late: 0 }); if (!r.kinds.includes(it.kind)) r.kinds.push(it.kind); r.late = Math.max(r.late, it.late || 0); });
      // most days late first, so a small widget shows what matters; "count" tells it how many there are in all (+N More)
      const rows = Object.entries(by).map(([n, r]) => ({ name: n, what: r.kinds.join(", "), late: r.late })).sort((a, b) => b.late - a.late);
      const all = `${live.length} ${live.length === 1 ? "Colony" : "Colonies"}`;
      return { sub: live.length ? (rows.length ? `${rows.length} Of ${all}` : all) : "No Colonies Yet", rows: rows.slice(0, 10), count: rows.length, empty: live.length ? "Nothing needs care today." : `Open ${CFG.appName} to add your first colony.` };
    };
    const plan = dueByDay(7), today = dayOf(plan[0]), days = Object.create(null);
    plan.forEach((d) => { days[d.date] = dayOf(d); });
    return { title: "Due Today", ...today, days, updated: Date.now() };
  }
  function widgetSoon() {
    clearTimeout(widgetTimer);
    widgetTimer = setTimeout(() => { const j = widgetJson(); if (j && P.IsoWidget && P.IsoWidget.update) P.IsoWidget.update({ json: JSON.stringify(j) }).catch(() => {}); }, 400);
  }
  // ---------- phone reminders: ONE summary a day at the chosen time, on days something is due (the next 14 days); One Per
  // Colony (off unless turned on, pref remEach) adds a notification per colony with its button (sims l-weekly25, l-seller,
  // l-collector, Dec 30 2026: one per colony was 9-56 a night) ----------
  // Inexact (isExactNotification: false, as Siphon's): with exact alarms not allowed (Android 12+; the manifest drops the
  // permission, scripts/android.js) the plugin would open "Alarms & reminders" on every schedule. allowWhileIdle: Doze.
  // extra.wall: the clock time, kept after a time-zone change by native ReminderZoneReceiver.java (test1930).
  const LN = P.LocalNotifications || null, REM_IDS = Array.from({ length: 14 }, (_, i) => 9100 + i);
  const remOn = () => pref("remind") === "on", remEach = () => pref("remEach") === "1", remAt = () => (/^\d{2}:\d{2}$/.test(pref("remindAt") || "") ? pref("remindAt") : "09:00");
  const hourLabel = (hm) => { const h = +hm.slice(0, 2); return `${h % 12 || 12}:${hm.slice(3)} ${h < 12 ? "AM" : "PM"}`; };
  let remTimer = null, remTypesSet = false;
  // the reminder's buttons (Capacitor action types) and the Today button each one stands for (the job's word in dueSchedule
  // → the event Today's Done logs)
  const REM_MIST = "lf-mist", REM_DONE = "lf-done";
  const REM_EV = { Misting: "Misted & Fed", Protein: "Protein", Calcium: "Calcium", "Top-Up": "Litter / Substrate Top-Up" };
  async function remTypes() {
    if (remTypesSet || !LN || !LN.registerActionTypes) return;
    try {
      // (both open the app: Android's plugin always does; foreground on iPhone, where they show on a long press)
      await LN.registerActionTypes({ types: [
        { id: REM_MIST, actions: [{ id: "tend", title: "Misted + Fed", foreground: true }] },
        { id: REM_DONE, actions: [{ id: "done", title: "Done", foreground: true }] },
      ] });
      remTypesSet = true;
    } catch (e) { /* the reminders still come, without buttons */ }
  }
  // A reminder tapped or its button (test4510). A tap: the colony's page when it's about one colony, else Today. Misted +
  // Fed and Done log through Today's own Done (card._tendBin / card._quickLog: the same entry, checks, toast with Undo,
  // then the reminders are planned again). The same press handed over twice (a cold start) logs once: each reminder (its
  // id and day, the colony and job) is kept on this phone. Nothing is logged when the job isn't due any more.
  const REM_ACTED = "isopod/remacted";
  const remActed = () => { try { const v = JSON.parse(localStorage.getItem(REM_ACTED) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch (e) { return []; } };
  const remActedSet = (list) => { try { localStorage.setItem(REM_ACTED, JSON.stringify(list.slice(-40))); return true; } catch (e) { return false; } };
  async function remAction(ev) {
    const n = (ev && ev.notification) || {}, x = n.extra && typeof n.extra === "object" ? n.extra : {}, act = String((ev && ev.actionId) || "tap");
    if (act === "dismiss" || !card || !card._state) return;
    const bins = card._model().bins || [];
    const b = (x.binId && bins.find((y) => String((y._d && y._d.id) || "") === String(x.binId))) || (typeof x.bin === "string" && bins.find((y) => y.summary === x.bin)) || null;
    const toToday = () => { if (window.IsoSitter && IsoSitter.isOpen && IsoSitter.isOpen()) IsoSitter.back(); if (sheetOpen()) closeSheet(); if (ARC.ISOAPP && ARC.ISOAPP.go) ARC.ISOAPP.go(card, "today"); else { Object.assign(card._state, { tab: "today", modal: null, open: null }); render(); } };
    const logs = act === "tend" || act === "done", want = logs && Object.values(REM_EV).includes(x.ev) ? x.ev : "";
    const key = b && want ? `${n.id}|${typeof x.day === "string" ? x.day : String(x.wall || "").slice(0, 10)}|${x.binId || x.bin}|${want}` : "";
    if (key && remActed().includes(key)) return; // (the same press again: logged the first time)
    const goOn = async () => {
      if (!logs) { if (b) openColony(b); else toToday(); return; }
      if (!b || b._d.archived) { toToday(); toast("⚠️ Not Logged: That Colony Isn't On This Phone"); return; }
      openColony(b);
      const done = remActed();
      if (!want || done.includes(key)) return;
      const word = Object.keys(REM_EV).find((k) => REM_EV[k] === want);
      let due = false;
      try { due = want === "Misted & Fed" ? (card._mistDue ? card._mistDue(b) : b.status !== "completed") : ((card.dueSchedule(1)[0] || {}).items || []).some((it) => it.bin === b.summary && it.kind === word); } catch (e) { due = false; }
      if (!due) { toast(`✅ Nothing To Log: ${want === "Misted & Fed" ? "Misted + Fed" : word} Isn't Due For ${b.summary} Now`); return; }
      if (!remActedSet(done.concat(key))) { toast("⚠️ Not Logged: This Phone Couldn't Save That. Use Today's Done."); return; }
      let ok = false;
      try { ok = !!(await (want === "Misted & Fed" ? card._tendBin(b.summary, true) : card._quickLog(b.summary, want))); } catch (e) { ok = false; toast(`⚠️ Not Logged: ${(e && e.message) || e}`); }
      if (!ok) remActedSet(remActed().filter((k) => k !== key)); // not saved (its toast says why): the button can try again
    };
    // something typed and not saved yet (as a bin label's link): it stays, and the toast offers to go on
    let typed = false;
    try { typed = !!(card._edKey && card._edSig() !== card._edClean) || !!(card._state.isoTool && ARC.ISOBREED && ARC.ISOBREED.typed(card)); } catch (e) { typed = false; }
    if (typed) { const label = logs && b ? "Log It" : b ? `Open ${b.summary}` : "Open Today"; toast({ message: `⚠️ Not Saved Yet: Save or cancel this first, or tap ${label} to leave what you typed.`, action: { text: label, action: () => { goOn().catch(() => {}); } }, duration: 8000 }); return; }
    await goOn();
  }
  // one notification per colony per day (Stephen, 29 Dec 2026), stacked under one heading: Android's group with a summary
  // ("Leaflitter · 5 Colonies To Tend"), iPhone's thread. At most REM_CAP a day (the most overdue first; the summary says
  // how many more) and REM_BUDGET in all (iPhone keeps 64): a later day that doesn't fit gets one notification for the day.
  // Ids are stable per colony and day, so a new plan replaces rather than adds.
  const REM_GROUP = "leaflitter.reminders", REM_CAP = 5, REM_BUDGET = 60, REM_SAVED = "isopod/remids";
  const remId = (k) => { let h = 2166136261; for (const c of String(k)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return 200000000 + (h % 1900000000); };
  const remSaved = () => { try { const v = JSON.parse(localStorage.getItem(REM_SAVED) || "[]"); return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : []; } catch (e) { return []; } };
  const remSaveIds = (ids) => { try { localStorage.setItem(REM_SAVED, JSON.stringify(ids.slice(0, 200))); } catch (e) { /* the plugin's own list is checked too */ } };
  // the day's one notification: "🪲 26 Colonies To Tend: Misting 25 · Protein 4 · Calcium 2" (each job's colonies counted),
  // then the colonies by job ("Misting: Zebra, Dairy Cow · Protein: …"); a tap opens Today
  function remDayNote(d, at) {
    const bins = new Set(d.items.map((it) => it.bin)), by = new Map();
    d.items.forEach((it) => { if (!by.has(it.kind)) by.set(it.kind, new Set()); by.get(it.kind).add(it.bin); });
    const n = bins.size;
    return { id: remId(`day|${d.date}`), title: `🪲 ${n} ${n === 1 ? "Colony" : "Colonies"} To Tend: ${[...by.entries()].map(([k, v]) => `${k} ${v.size}`).join(" · ")}`, body: d.named.join(" · ").slice(0, 240), largeBody: d.named.join("\n").slice(0, 1000),
      schedule: { at, allowWhileIdle: true }, isExactNotification: false, extra: { wall: `${d.date}T${remAt()}`, day: d.date, rem: "lf", summary: true } };
  }
  function remPlan() { const out = remPlanDays(); return card ? out.concat([remNudge()]) : out; }
  // the plan covers 14 days from when the app was last opened (each open plans again): the day after it ends, one last
  // notification asks to open it, so reminders don't just stop without a word (E3 #1)
  function remNudge() {
    const [hh, mm] = remAt().split(":").map(Number), t = new Date(); t.setDate(t.getDate() + 14);
    const day = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    return { id: remId(`nudge|${day}`), title: `Open ${BRAND} To Keep Reminders Coming`, body: "They're planned 2 weeks at a time, from when you last opened it.", schedule: { at: new Date(t.getFullYear(), t.getMonth(), t.getDate(), hh, mm, 0, 0), allowWhileIdle: true }, isExactNotification: false, extra: { wall: `${day}T${remAt()}`, day, rem: "lf", nudge: true } };
  }
  function remPlanDays() {
    if (!card) return [];
    if (!remEach()) {
      const [hh, mm] = remAt().split(":").map(Number), now = Date.now(), out = [];
      for (const d of dueByDay(14)) {
        if (!d.items.length) continue;
        const [y, m, dd] = d.date.split("-").map(Number), at = new Date(y, m - 1, dd, hh, mm, 0, 0);
        if (at.getTime() > now + 60000) out.push(remDayNote(d, at));
      }
      return out;
    }
    const [hh, mm] = remAt().split(":").map(Number), now = Date.now(), out = [], used = new Set();
    const idOf = (k) => { let id = remId(k); while (used.has(id)) id = id >= 2099999999 ? 200000000 : id + 1; used.add(id); return id; };
    const days = dueByDay(14);
    let live = []; try { live = card._model().bins.filter((b) => !b._d.archived); } catch (e) { live = []; }
    let left = REM_BUDGET - 1; // (one kept for the last one, remNudge)
    for (const d of days) {
      if (!d.items.length) continue;
      const [y, m, dd] = d.date.split("-").map(Number), at = new Date(y, m - 1, dd, hh, mm, 0, 0);
      if (at.getTime() <= now + 60000) continue;
      const base = { wall: `${d.date}T${remAt()}`, day: d.date, rem: "lf" };
      const note = (o) => ({ schedule: { at, allowWhileIdle: true }, isExactNotification: false, group: REM_GROUP, threadIdentifier: REM_GROUP, ...o });
      const by = new Map();
      d.items.forEach((it) => { if (!by.has(it.bin)) by.set(it.bin, []); by.get(it.bin).push(it); });
      const items = [...by.entries()].map(([bin, its]) => ({ bin, its, late: Math.max(0, ...its.map((x) => +x.late || 0)) })).sort((p, q) => q.late - p.late || p.bin.localeCompare(q.bin));
      const shown = items.slice(0, REM_CAP), more = items.length - shown.length, sum = !IOS && shown.length > 1;
      if (left < shown.length + (sum ? 1 : 0) + (more ? 1 : 0)) {
        if (left < 1) break;
        out.push(note({ id: idOf(`day|${d.date}`), title: `🪲 ${items.length} ${items.length === 1 ? "Colony" : "Colonies"} To Tend Today`, body: d.named.join(" · ").slice(0, 240), extra: base }));
        left -= 1; continue;
      }
      for (const it of shown) {
        const extra = { ...base, bin: it.bin }, b = live.find((x) => x.summary === it.bin);
        if (b && b._d && b._d.id) extra.binId = String(b._d.id);
        // misting due: Misted + Fed (its other jobs in the text); else one job alone: Done; else no button
        const kinds = [...new Set(it.its.map((x) => x.kind))];
        const ev = kinds.includes("Misting") ? REM_EV.Misting : kinds.length === 1 ? REM_EV[kinds[0]] || "" : "";
        if (ev) extra.ev = ev;
        out.push(note({ id: idOf(`c|${extra.binId || it.bin}|${d.date}`), title: `🪲 ${it.bin}: ${kinds.length} ${kinds.length === 1 ? "Job" : "Jobs"} Today`, body: kinds.map((k) => `${k}: ${it.bin}`).join(" · ").slice(0, 240), extra, ...(ev ? { actionTypeId: ev === "Misted & Fed" ? REM_MIST : REM_DONE } : {}) }));
      }
      // the rest of a busy day: one "+N More Due Today" of its own, on iPhone too (Siphon's rule; Stephen, Jan 1 2027)
      if (more) out.push(note({ id: idOf(`more|${d.date}`), title: `+${more} More Due Today`, body: `Open ${BRAND} to see them on Today.`, extra: { ...base } }));
      if (sum) out.push(note({ id: idOf(`sum|${d.date}`), groupSummary: true, title: `${BRAND} · ${items.length} ${items.length === 1 ? "Colony" : "Colonies"} To Tend`,
        body: shown.map((it) => it.bin).join(" · ") + (more ? ` · Showing The First ${REM_CAP}, ${more} More In The App` : ""),
        inboxList: shown.map((it) => `${it.bin}: ${[...new Set(it.its.map((x) => x.kind))].join(", ")}`).concat(more ? [`+${more} More: Open Today`] : []),
        summaryText: more ? `Showing ${REM_CAP} Of ${items.length}` : `${items.length} To Tend`, extra: { ...base, summary: true } }));
      left -= shown.length + (sum ? 1 : 0) + (more ? 1 : 0);
    }
    return out;
  }
  async function remSchedule() {
    if (!LN) return;
    if (remOn() && !card) return; // (the colonies aren't drawn yet: the reminders already set stay until they are)
    try {
      await remTypes();
      // cancelled first: the old one-a-day ids (9100-9113, before 29 Dec 2026: an update never leaves both), the ids set
      // last time (kept on this phone) and any pending reminder of ours the plugin still lists
      const ids = new Set(REM_IDS.concat(remSaved()));
      if (LN.getPending) { try { (((await LN.getPending()) || {}).notifications || []).forEach((n) => { if (n && n.extra && n.extra.rem === "lf") ids.add(+n.id); }); } catch (e) { /* the saved ids are enough */ } }
      await LN.cancel({ notifications: [...ids].filter((id) => Number.isInteger(id)).map((id) => ({ id })) });
      const list = remOn() ? remPlan() : [];
      if (list.length) await LN.schedule({ notifications: list });
      remSaveIds(list.map((n) => n.id));
    } catch (e) { /* reminders stay as they were; the settings sheet says if they can't be set */ }
  }
  // Every change (a log, Undo, an edit, a delete), open and resume: the reminders are worked out again at once, one run at a
  // time (no timer: a phone locked or Leaflitter swiped away a second after a log still gets the new plan, sim users
  // s-betta / s-fishroom, Dec 30 2026). Changes in a row make one new plan: one is queued at a time, reading the data on its turn.
  let remChain = Promise.resolve(), remQueued = false;
  function remSoon() {
    clearTimeout(remTimer); remTimer = null;
    if (remQueued) return;
    remQueued = true;
    remChain = remChain.then(() => { remQueued = false; return remSchedule(); }).catch(() => {});
  }
  // (Rule 0 with Corkbark, Duet E12 #1) while reminders are on and the phone blocks the notifications, More and the sheet say
  // so and a toast says it once; checked at start and on resume
  let remPerm = null, remWarned = false;
  async function remCheck() {
    if (!LN || !LN.checkPermissions) return remPerm;
    let p = null; try { p = ((await LN.checkPermissions()) || {}).display || null; } catch (e) { p = null; }
    const was = remPerm; remPerm = p;
    if (remOn() && p && p !== "granted" && !remWarned) { remWarned = true; toast(`⚠️ Reminders Are On But ${IOS ? "Your iPhone" : "Android"} Blocks ${BRAND}'s Notifications: Turn Them On In ${IOS ? "Settings › Notifications" : "Android Settings"}`); }
    if (p === "granted") remWarned = false;
    if (was !== p) render();
    return p;
  }
  const remBlocked = () => remOn() && !!remPerm && remPerm !== "granted";
  function remSheet() {
    const times = ["06:00", "07:00", "08:00", "09:00", "10:00", "12:00", "15:00", "18:00", "19:00", "20:00", "21:00"];
    sheet("🔔 Daily Reminder", `<p>On days a colony needs misting, protein, calcium or a top-up, the phone reminds you once, at the time you pick, with one summary of every colony to tend.</p>
      ${remBlocked() ? `<p class="warn small" id="remblocked" role="note">⚠️ On, but notifications are blocked for ${esc(BRAND)} on ${IOS ? "your iPhone" : "this phone"}, so none can show. Turn them on in ${IOS ? "Settings › Notifications" : "Android Settings › Apps › Notifications"}.</p>` : ""}
      <button class="btn ${remOn() ? "" : "primary"}" id="remtog">${remOn() ? "Turn Reminders Off" : "Turn Reminders On"}</button>
      <label class="muted" style="display:flex;align-items:center;gap:10px;min-height:48px;margin-top:10px"><input type="checkbox" id="remeach" ${remEach() ? "checked" : ""} style="width:24px;height:24px"> One Per Colony</label>
      <p class="muted small">Off: one notification a day. On: also one for each colony due, with Misted + Fed or Done.</p>
      <label class="muted" for="remtime" style="display:block;margin-top:14px">Time</label>
      <select id="remtime" class="btn" style="text-align:left">${times.map((t) => `<option value="${t}" ${t === remAt() ? "selected" : ""}>${hourLabel(t)}</option>`).join("")}</select>
      <p class="muted" id="remnext"></p>
      <p class="muted small" id="remhorizon">Reminders are planned 2 weeks ahead each time you open ${esc(BRAND)}. If it stays closed that long, one last notification asks you to open it.</p>`);
    const next = () => { const l = remOn() ? remPlanDays() : []; $("remnext").textContent = !remOn() ? "Reminders are off." : l.length ? `Next: ${l[0].schedule.at.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at ${hourLabel(remAt())}.` : "Nothing is due in the next two weeks."; };
    next();
    $("remtime").onchange = (e) => { pref("remindAt", e.target.value); remSchedule().then(next); toast(`✅ Reminder Time: ${hourLabel(e.target.value)}`); };
    $("remeach").onchange = (e) => { pref("remEach", e.target.checked ? "1" : null); remSchedule().then(next); toast(e.target.checked ? "✅ One Reminder Per Colony" : "✅ One Summary Reminder A Day"); };
    $("remtog").onclick = async () => {
      if (remOn()) { pref("remind", null); await remSchedule(); closeSheet(); toast("🔕 Reminders Off"); return; }
      if (await remTurnOn()) closeSheet();
    };
  }
  // turning reminders on (More › Daily Reminder, and Today's one-time card): asks for notifications; true when on
  async function remTurnOn() {
    pref("remAsked", "1");
    if (!LN) { toast("⚠️ Reminders Need The Phone App"); return false; }
    try {
      let p = await LN.checkPermissions(); if (p.display !== "granted") p = await LN.requestPermissions();
      if (p.display !== "granted") { toast("⚠️ Reminders Are Blocked: Allow Notifications For This App In The Phone's Settings"); return false; }
      pref("remind", "on"); await remSchedule(); toast(`🔔 Reminders On: ${hourLabel(remAt())} On Days Something Is Due`); return true;
    } catch (e) { toast(`⚠️ Couldn't Turn On Reminders: ${(e && e.message) || e}`); return false; }
  }
  // Today's card asks once (reminders off, something due, never asked or put away on this phone); Not Now puts it away
  const remAsk = () => !!LN && !remOn() && !pref("remAsked");
  const remDismiss = () => { pref("remAsked", "1"); toast("Reminders Stay Off: Turn Them On In More › Daily Reminder"); };

  function changed() { widgetSoon(); remSoon(); if (CB) CB.changed(); /*@test*/if (LINK) LINK.changed();/*@end-test*/ }

  // ---------- the Monday reset (Home Assistant's weekly automation, which the phone has no other stand-in for) ----------
  // isopod_add checks a new bin off "until next Monday", and Home Assistant unchecks bins each Monday. Without that, a bin
  // that was never misted stayed "Tended" for ever. So: a bin checked off with no misting on record, added before this
  // week's Monday, is unchecked (due), as Monday's reset would have left it. Bins with a misting date follow their schedule.
  // (R6: Added is read the card's one way, IsopodLogic.careIso: "12/01/2026", "2026/12/01" and the yearless "Dec 1" too)
  const isoAdded = (v) => (window.IsopodLogic && IsopodLogic.careIso ? IsopodLogic.careIso(v) : /^\d{4}-\d{2}-\d{2}$/.test(String(v || "").trim()) ? String(v).trim() : "");
  let resetting = false;
  async function weeklyReset() {
    if (resetting || !window.IsopodLogic || !IsopodLogic.weekStartOf) return 0;
    const wk = IsopodLogic.weekStartOf(localDay()), ops = [];
    for (const it of store.lists.tanks) {
      if (it.status !== "completed") continue;
      let d; try { d = JSON.parse(it.description || "{}"); } catch (e) { continue; }
      if (d.archived || String(d.last_care || "").trim()) continue;
      const add = isoAdded(d.added);
      if (add && add < wk) ops.push({ op: "update", list: "tanks", uid: it.uid, description: it.description, status: "needs_action" });
    }
    if (!ops.length) return 0;
    resetting = true;
    try { await local.run(async () => { await store.applyOps(ops); }); local.notify(); } catch (e) { /* tried again at the next start or new day */ } finally { resetting = false; }
    return ops.length;
  }
  window.IsoApp.weeklyReset = weeklyReset;

  // ---------- start ----------
  function render() { if (card) card._render(); }
  function startCard() {
    card = document.createElement("isopod-room-card");
    // large text (Android font size up to 200%): "bigtext" on the card stacks its two-up parts (isolayout.js), so words aren't cut
    const fitText = () => { const px = parseFloat(getComputedStyle(card).fontSize) || 16; card.classList.toggle("bigtext", window.innerWidth / px < 21); };
    window.addEventListener("resize", fitText); setTimeout(fitText, 0);
    // TalkBack: while one of the card's dialogs is open, the page behind it is inert (focus stays in the dialog) and focus
    // moves to its title; when it closes, focus goes back to what opened it (the same button drawn again), else the heading
    const marked = new Set(); let opener = null, wasOpen = false;
    const keyOf = (el) => { if (!el || !el.getAttribute) return null; if (el.id) return `#${el.id}`; for (const a of el.getAttributeNames()) if (a.startsWith("data-")) return `[${a}="${String(el.getAttribute(a)).replace(/["\\]/g, "")}"]`; return null; };
    const trap = () => {
      const sr = card.shadowRoot; if (!sr) return;
      const dlg = [...sr.querySelectorAll('[role="dialog"][aria-modal="true"]')].pop() || null;
      marked.forEach((el) => { el.inert = false; }); marked.clear();
      if (dlg) {
        if (!wasOpen) { const ae = sr.activeElement; opener = ae && !dlg.contains(ae) ? keyOf(ae) : opener; }
        // (a colony's page keeps the tab bar and its + Log usable under it, as the other two apps' detail pages do)
        const page = !!dlg.closest(".k-dpage"), keep = (el) => page && el.matches && el.matches(".k-nav, .k-dfab, .k-dband");
        for (let n = dlg; n && n.parentNode; n = n.parentNode) { for (const sib of n.parentNode.children || []) if (sib !== n && sib.tagName !== "STYLE" && !keep(sib)) { sib.inert = true; marked.add(sib); } if (n.parentNode === sr) break; }
        if (!wasOpen && !dlg.contains(sr.activeElement)) { const t = dlg.querySelector('[tabindex="-1"], h2, button'); if (t && t.focus) try { t.focus({ preventScroll: true }); } catch (e) { /* nothing */ } }
      } else if (wasOpen) {
        const t = (opener && sr.querySelector(opener)) || sr.querySelector("h1"); opener = null;
        if (t) { if (t.tagName === "H1" && !t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1"); try { t.focus({ preventScroll: true }); } catch (e) { /* nothing */ } }
      }
      wasOpen = !!dlg;
      fitToast(); // (a popup opening or closing moves the toast: .k-low)
    };
    const watch = () => { if (card.shadowRoot) new MutationObserver(trap).observe(card.shadowRoot, { childList: true, subtree: true }); else setTimeout(watch, 50); };
    watch();
    card.setConfig({ type: "custom:isopod-room-card", layout: "app", ask: false, research: false, title: CFG.appName });
    guardCard(card);
    $("host").appendChild(card);
    card.hass = local.hass;
    if (window.APPKIT && card.shadowRoot) window.APPKIT.mount(card.shadowRoot); // (the shared app kit: apps/shared/appkit.js)
    // the species guide soon after start: the line check knows a morph's name from it (Duet E15 #1); asked for once the
    // Colonies page is up, not before it, so opening the app doesn't wait on it (test1062)
    setTimeout(() => { try { if (ARC.ISOGUIDE && ARC.ISOGUIDE.ensure) ARC.ISOGUIDE.ensure(); } catch (e) { /* loaded when first needed */ } }, 1500);
    if (window.APPKIT && window.APPKIT.watch && card.shadowRoot) window.APPKIT.watch(card.shadowRoot); // (the look audit: anything the card adds later is the kit's too)
    fitToast();
    $("boot").classList.add("hidden");
    widgetSoon(); remSoon(); weeklyReset(); setTimeout(() => { remCheck().catch(() => {}); }, 1200);
    if (BILL) BILL.start().then(() => render(), () => {}).then(() => setTimeout(checkLapse, 0)); // (after the store's first answer)
    else setTimeout(checkLapse, 0);
  }
  // Android Back: the app's sheet, then a card popup (its own Back history), then the Log sheet / other tabs, then leave
  // the app's own layers over the card, in Back's order (true: one closed)
  function layerBack() {
    if (AUL && AUL.back()) return true; // What's New (the card or the list)
    // the Pet Sitter Sheet covers everything: it closes first (keeping what was typed)
    if (window.IsoSitter && IsoSitter.back()) return true;
    if (ARC.ISOOWN && ARC.ISOOWN.isOpen()) { ARC.ISOOWN.back(); return true; } // Your Own Species: its email text first, then the form
    if (sheetOpen()) { closeSheet(); return true; }
    if (card && ARC.ISOTEND && ARC.ISOTEND.stepBack && ARC.ISOTEND.stepBack(card)) return true; // a form the Log sheet opened: back to the Log sheet
    if (card && card._phSrcClose && card._phSrcClose()) return true; // 📷 Add A Photo's Take Photo / Choose From Photos sheet
    if (card && ARC.photoTL && ARC.photoTL.back(card)) return true; // the Photo Timeline's viewer / Before & After first
    return false;
  }
  // Escape on a keyboard (an iPad's, a Chromebook's) is Back while a popup is open, one layer at a time (cards/shared.js
  // _tapWatch asks this first). APPKIT.closing() puts focus back on what opened a popup that closed
  // (accessibility audit, test5650)
  const kitClosing = () => { if (window.APPKIT && APPKIT.closing) APPKIT.closing(); };
  ARC.appEscape = () => {
    if ((AU && AU.isBlocked()) || !(window.APPKIT && APPKIT.topModal && APPKIT.topModal())) return false;
    kitClosing(); if (layerBack()) return true;
    // a card popup: one layer, as Back does (the card's _arcPop: its ✕, or the part of it the card closes first)
    const s = card && card._state;
    if (s && (s.open || s.modal) && card._backdropClose) { if (card._backdropClose("x") && !card._closeTo()) card._closeAll(); if (card._historySync) card._historySync(); return true; }
    return !!(card && ARC.ISOAPP && ARC.ISOAPP.back(card));
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && ARC.appEscape()) e.preventDefault(); });
  if (P.App && P.App.addListener) {
    // Back that goes somewhere, or any tap, starts the "Press Back Again To Leave" over
    let leaveAt = 0;
    document.addEventListener("click", () => { leaveAt = 0; }, true);
    P.App.addListener("backButton", (e) => {
      if (AU && AU.isBlocked()) { if (P.App.minimizeApp) P.App.minimizeApp(); else if (P.App.exitApp) P.App.exitApp(); return; } // Update Required
      const armed = leaveAt; leaveAt = 0;
      kitClosing();
      if (layerBack()) return;
      const s = card && card._state;
      // a popup: one layer, as Escape and ✕ do, so a form with typed text asks first ("Press Back Again…": Duet E13 #4)
      if (s && (s.open || s.modal)) { if (card._backdropClose) { if (card._backdropClose("back") && !card._closeTo()) card._closeAll(); if (card._historySync) card._historySync(); } else if (e && e.canGoBack) history.back(); else if (card._closeAll) card._closeAll(); return; }
      if (card && ARC.ISOAPP.back(card)) return;
      // the main screen asks first: "Press Back Again To Leave", and a second Back within 2 s leaves (test6155)
      if (!armed || Date.now() - armed > 2000) { leaveAt = Date.now(); toast({ message: "Press Back Again To Leave", duration: 2000, exact: true }); return; } // (gone when the 2 s are up: test6155)
      if (P.App.minimizeApp) P.App.minimizeApp(); else if (P.App.exitApp) P.App.exitApp();
    });
    P.App.addListener("appUrlOpen", (ev) => { try { openLink(ev && ev.url); } catch (e) { /* not a label link */ } });
    P.App.addListener("resume", () => { remCheck().catch(() => {}); weeklyReset(); render(); autoBackup().catch(() => {}); if (CB) CB.start().catch(() => {}); widgetSoon(); remSoon(); if (BILL) BILL.check("resume"); if (AU) AU.check(false).catch(() => {}); /*@test*/if (LINK) LINK.resume();/*@end-test*/ });
  }
  // a new day while the app stays open: Today and the widget follow
  let day = new Date().toDateString();
  setInterval(() => { const d = new Date().toDateString(); if (d !== day) { day = d; weeklyReset(); render(); widgetSoon(); remSoon(); } }, 60000);

  (async () => {
    try { await store.load(); }
    catch (e) { $("boot").textContent = `⚠️ Couldn't open the data on this phone: ${(e && e.message) || e}`; return; }
    await sitterRead();
    await buyersRead();
    await buyersMoveFinish();
    await sitterRead(); await roomRead();
    if (store.lists.tanks.some((x) => !isSampleIt(x))) pref("hintFirst", "1"); // a phone with colonies already never sees first-run hints
    startCard();
    setTimeout(startNotes, 300);
    // a reminder's tap or button, while running or from a cold start (the plugin keeps it until this listener is added)
    if (LN && LN.addListener) { try { LN.addListener("localNotificationActionPerformed", (ev) => { setTimeout(() => { remAction(ev).catch(() => {}); }, 0); }); } catch (e) { /* no taps */ } }
    startPhotoFiles();
    startUpdates();
    setTimeout(() => { autoBackup().catch(() => {}); }, 0);
    if (cloudSetup()) { setTimeout(() => { CB.start().catch(() => {}); }, 0); if (P.App && P.App.addListener) P.App.addListener("pause", () => { CB.paused(); }); }
    /*@test*/loadLink();/*@end-test*/
    // opened from a bin label's QR code (leaflitter://colony/<id>): that colony
    try { const l = P.App && P.App.getLaunchUrl ? await P.App.getLaunchUrl() : null; if (l && l.url) openLink(l.url); } catch (e) { /* no launch link */ }
  })();
  // What start-up found (the phone Store, as Siphon's app.js says it): a change cut off last time and undone, named, with
  // Redo when the journal kept it, or one that was finished (damaged files are under More). Leaflitter used to say nothing.
  function startNotes() {
    const parts = [], redo = store.undone && store.undoneRedo ? store.undoneRedo : null;
    const LN = (names) => (Array.isArray(names) && names.length ? ` (${names.map((n) => ({ tanks: "Colonies", log: "Log Entries", supplies: "Supplies", deleted: "Deleted Items" })[n] || n).join(", ")})` : "");
    if (store.undone) parts.push(redo ? `↩️ A change that didn't finish saving last time was undone: ${FishStore.undoneWords(redo)}. Tap Redo to save it now.` : `↩️ A change that didn't finish saving last time was undone${LN(store.undone)}. Check your latest entries.`);
    if (store.recovered) parts.push(`✅ A change that was cut off last time was finished${LN(store.recovered)}.`);
    // damaged data is said at start too, not only in More › Phone Data (which keeps the details; Duet E13 #7, as Siphon)
    if (store.problems && store.problems.length) parts.push(`⚠️ Some saved data was damaged: ${store.problems.join(", ")}. Details are in More › Phone Data.`);
    store.undone = null; store.recovered = null;
    if (!parts.length) return;
    let busy = false;
    const again = async () => {
      if (busy) return; busy = true;
      try { const u = await local.run(() => store.redoUndone()); local.notify(); toast(`✅ Saved Again: ${FishStore.undoneWords(u)}`); }
      catch (e) { toast(`⚠️ Not Redone: ${(e && e.message) || e}`); }
      finally { busy = false; }
    };
    toast({ message: parts.join(" "), duration: redo ? 30000 : 12000, ...(redo ? { action: { text: "Redo", action: again } } : {}) });
  }
  // Store updates (a banner when the store has a newer version, Update Required below the minimum) and What's New
  // (lib/appupdate.js from app/www/appupdate.js; tests 3130-3149): store builds only; More → What's New on any build
  let AU = null, AUL = null;
  function startUpdates() {
    if (AUL || !window.AppUpdate) return;
    let ai = null;
    const realCount = () => store.lists.tanks.filter((x) => !isSampleIt(x)).length;
    AUL = window.AppUpdate.create({
      app: "leaflitter", name: CFG.appName,
      store: () => (!native || TEST ? null : IOS || (CFG.build && CFG.build.store === "ios") ? "ios" : CFG.build && CFG.build.store === "play" ? "play" : null),
      version: async () => { if (!ai && P.App && P.App.getInfo) ai = await P.App.getInfo(); return ai && ai.version; },
      ids: () => ({ package: (ai && ai.id) || CFG.appId }),
      http: P.CapacitorHttp ? (url, ms) => P.CapacitorHttp.request({ url, method: "GET", headers: { Accept: "application/json" }, connectTimeout: ms, readTimeout: ms }) : null,
      notes: () => fetch("whatsnew.json").then((r) => r.json()),
      toast: (m) => toast(m),
      open: async (url) => { if (P.Browser && P.Browser.open) await P.Browser.open({ url }); else (window.__openUrl || ((u) => { window.open(u, "_blank", "noopener"); }))(url); },
      busy: () => !realCount() || sheetOpen() || !!(window.IsoSitter && IsoSitter.isOpen()) || !!(card && card._state && (card._state.open || card._state.modal)),
      hasData: () => realCount() > 0,
      exportData: async () => {
        const doc = await backupFile();
        const ok = await shareFile(`${BRAND.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-backup-${localDay()}.json`, JSON.stringify(doc, null, 1), "application/json");
        return ok ? "Backup Ready To Save" : null;
      },
      colors: { bg: "#140b06", card: "#2e1f14", fg: "#e9e2cf", muted: "#b8ac98", accent: "#b9eaa0", onAccent: "#140b06" },
    });
    if (native && !TEST) { AU = AUL; AU.start().catch(() => {}); }
  }
  // a bin label's link (isolabel.js): leaflitter://colony/<bin id> → that colony's page; another link is left alone
  function openLink(u) {
    const id = ARC.ISOLABEL ? ARC.ISOLABEL.idFromUrl(u) : "";
    if (!card || !card._state) return false;
    if (!id) { if (ARC.ISOLABEL && ARC.ISOLABEL.isLink && ARC.ISOLABEL.isLink(u)) { toast("⚠️ That Label's Link Is Damaged"); return true; } return false; } // (Duet D7 #9)
    const b = (card._model().bins || []).find((x) => String((x._d && x._d.id) || "") === id);
    if (!b) {
      // a colony removed on this phone left a deletion record with its name (Duet D6 #15)
      const gone = (store.lists.deleted || []).map((x) => { try { return JSON.parse(x.description); } catch (e) { return null; } }).find((x) => x && x.list === "bins" && String(x.id) === id);
      toast(gone ? `⚠️ That Label's Colony${gone.summary ? ` (${String(gone.summary).slice(0, 60)})` : ""} Was Removed From This Phone` : "⚠️ That Label's Colony Isn't On This Phone");
      return true;
    }
    // something typed and not saved yet (Edit Bin, the Log form, a Sale, a Buyer Book note): ask before it's dropped
    // (Duet D6 #11, D7 #7)
    let typed = false;
    try { typed = !!(card._edKey && card._edSig() !== card._edClean) || !!(card._state.isoTool && ARC.ISOBREED && ARC.ISOBREED.typed(card)); } catch (e) { typed = false; }
    if (typed) {
      sheet(`Open ${b.summary}?`, `<p>What you typed isn't saved yet. Opening this colony throws it away.</p><button class="btn danger" id="lkgo">Open ${esc(b.summary)}</button><button class="btn" id="lkno">Keep Typing</button>`);
      $("lkno").onclick = () => { closeSheet(); toast("✅ Kept What You Typed"); };
      $("lkgo").onclick = () => { closeSheet(); openColony(b); toast("Discarded Changes"); };
      return true;
    }
    openColony(b);
    return true;
  }
  function openColony(b) {
    if (window.IsoSitter && IsoSitter.isOpen && IsoSitter.isOpen()) IsoSitter.back();
    if (sheetOpen()) closeSheet();
    Object.assign(card._state, { tab: "colonies", isoSheet: false, isoTool: null, isoChart: null, isoLbl: null, modal: null, editing: null, editLog: null, confirmDel: null, open: b.summary });
    render();
    if (b._d && b._d.archived) toast(`🗄️ ${b.summary} Is Archived`);
  }
  // ---------- photo files (Android and iPhone, test1901): every photo also has a file of its own ----------
  // Siphon's photokeeper.js (lib/photokeeper.js): photos/<name>.json in the app's folder, beside fishroom/. The page's
  // storage (IndexedDB) stays the copy the card reads; the files are the durable copy: iOS may clear a web view's storage
  // and an iPhone backup may leave it out, and on Android a cleared web view or a phone-to-phone move brings them back.
  // At start-up a phone whose page storage has no photos gets them back from the files; existing photos get their files
  // a few seconds after start (the one-time move). A file is removed only with its photo. Android's cloud backup leaves
  // photos/ out (native/android/res/xml: the 25 MB limit); backup files keep every photo as before.
  let KEEPER = null;
  function startPhotoFiles() {
    const PK = window.SiphonPhotoKeeper, ph = ARC.photos;
    if (!native || KEEPER || !PK || !P.Filesystem || !ph || !ph.available()) return;
    KEEPER = PK.photoKeeper({ fs: P.Filesystem, photos: ph, firstWait: 8000, onRestored: (n) => { if (card && card._phFill) card._phFill(); render(); toast(`✅ ${n} ${n === 1 ? "Photo" : "Photos"} Put Back From This Phone's Photo Files`); }, onError: () => { /* (tried again with the next change) */ } });
    KEEPER.started = KEEPER.start().catch(() => {});
  }
  /*@test*/
  function loadLink() {
    if (LINK || !TEST || IOS) return;
    const done = () => { if (!LINK && window.LeaflitterLink) { LINK = window.LeaflitterLink.attach({ store, local, card: () => card, toast, render, hasSamples, changed: () => { widgetSoon(); remSoon(); setTimeout(syncLineCheck, 2500); /* (after the sync's own "✅ Synced" toast) */ } }); render(); } };
    if (window.LeaflitterLink) return done();
    if (window.__noLinkFile) return;
    const el = document.createElement("script"); el.src = "link.js"; el.onload = done; el.onerror = () => {}; document.head.appendChild(el);
  }
  /*@end-test*/
})();
