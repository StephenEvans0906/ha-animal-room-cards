// Isopod Grove in Leaflitter's look, on the Home Assistant dashboard (part of the dashboard resource dist/app-look.js,
// loaded after dist/ha-animal-room-cards.js; build/applook-iso.json lists the files that go in before this one).
// A dashboard card configured `type: custom:isopod-room-card`, `layout: "app"` (and `host: "dashboard"`) draws the
// Leaflitter app's screens (apps/isopod/src/isolayout.js: Colonies, Today, Log, Money, More) with the real Home Assistant
// data: every save is the card's own form and script (script.isopod_log, script.isopod_add, todo.update_item), as on the
// dashboard page. Nothing here has rules of its own. What this file adds, for the dashboard only:
//   - no phone shell: window.IsoApp is never made, so the app's phone-only parts (Pro, samples, backup and restore files,
//     the Home Assistant link, reminders, widgets, Send Feedback, What's New, Phone Data) stay hidden by their own guards
//   - a dashboard More: Supplies, Species Guide, Colony Tools, Bin Labels, Export, and the card's Ask box (page settings
//     and anything the dashboard user could ask before), in the app kit's rows
//   - Leaflitter's palette and display font on the card (the app sets them on its page), the logo from this resource's
//     folder (applook/), the top bar under Home Assistant's own header and the tab bar at the bottom of the card, both
//     sticky (not fixed), so they sit beside Home Assistant's sidebar on a computer
//   - Bin Labels download their PDF (the app shares it through the phone)
//   - the card's Ask box on Colonies too, under the stat strip, with a toast for every answer; and room under the tab bar and
//     + Log for the phone's system bar (Android's 3-button bar), also where Home Assistant's phone app reports no inset
// A card without layout: "app", or this file not loaded, draws exactly as before. The Leaflitter app never loads this file.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.APPLOOK_ISO) return;
  const L = ARC.ISOAPP;
  if (!L || typeof L.page !== "function") return; // (isolayout.js comes first in the list)
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- where this resource came from: its applook/ folder holds the logo and the display font ----------
  const FILE = /((?:https?|file):\/\/[^\s()'"]*?\/)app-look\.js/;
  const findBase = () => {
    try { const s = W.document && W.document.currentScript && W.document.currentScript.src; const m = s && FILE.exec(s); if (m) return m[1]; } catch (e) { /* none */ }
    try { throw new Error("where"); } catch (e) { const m = FILE.exec(String(e && e.stack)); if (m) return m[1]; }
    try { const el = W.document.querySelector('script[src*="app-look.js"]'); const m = el && FILE.exec(el.src); if (m) return m[1]; } catch (e) { /* none */ }
    return "";
  };
  const BASE = findBase();
  // (ARC.APPLOOK_ASSETS: a folder set before this file loads, for a test page; else <this resource's folder>/applook/)
  const assets = () => (typeof ARC.APPLOOK_ASSETS === "string" ? ARC.APPLOOK_ASSETS : BASE ? `${BASE}applook/` : "");
  const asset = (f) => (assets() ? `${assets()}${f}` : "");

  // ---------- the dashboard card: the app layout with no phone app around it ----------
  const dash = (card) => !!(card && card._config && card._config.layout === "app" && card._config.host !== "app" && !W.IsoApp);
  const st = (card) => card._state;
  const tabOf = (card) => ((L.TABS || []).some((t) => t[0] === st(card).tab) ? st(card).tab : "colonies");
  const K = () => W.APPKIT || null;
  const kic = (n, size = 20) => (K() ? K().icon(n, size) : "");

  // the display font, once, in the page (a font in a shadow root's style isn't used); without the files: Georgia
  let fontsIn = false;
  function fonts() {
    if (fontsIn || !W.document || !W.document.head) return;
    fontsIn = true;
    const f = (w) => asset(`cormorant-garamond-${w}.woff2`);
    if (!f(600)) return;
    const el = W.document.createElement("style"); el.setAttribute("data-applook-iso", "");
    el.textContent = [600, 700].map((w) => `@font-face { font-family: "Cormorant Garamond"; font-style: normal; font-weight: ${w}; font-display: swap; src: url("${f(w)}") format("woff2"); }`).join("\n");
    W.document.head.appendChild(el);
  }

  // Leaflitter's palette (apps/isopod/src/index.html :root) on the card itself, and the bars placed for Home Assistant
  const CSS = `
:host { --k-bg: #140b06; --k-surface: #2e1f14; --k-surface-2: #3a2818; --k-surface-3: #46311f; --k-line: #4a3423; --k-ink: #e9e2cf; --k-muted: #b8a98c; --k-accent: #b9eaa0; --k-on-accent: #13240c; --k-accent-soft: rgba(185,234,160,.16); --k-title: var(--k-accent); --k-warn: #e3a857; --k-late: #e8735a; --k-ok: #b9eaa0; --k-font-display: "Cormorant Garamond", Georgia, serif; --k-display-weight: 700;
  --bg: #140b06; --card: #2e1f14; --line: #4a3423; --ink: #e9e2cf; --soft: #b8ac98; --gold: #b9eaa0; --leaf: #b9eaa0; --parch: #efe6d0;
  --al-top: calc(var(--header-height, 0px) + var(--safe-area-inset-top, 0px));
  --ib: max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px)); --k-ib: var(--ib); --k-navbar: calc(var(--k-navh, 64px) + var(--ib));
  display: block; position: relative; color-scheme: dark; background: #140b06; color: var(--k-ink); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
/* the phone's system bar (Android's 3-button bar, the iPhone's home bar): the tab bar and + Log stay above it (--ib pads
   the bar and lifts + Log). Home Assistant's phone app can report 0 for the inset while its page draws under the bar, so
   a touch screen keeps at least 48px clear */
@media (pointer: coarse) { :host { --ib: max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px), 48px); } }
/* the page under Home Assistant's header (not under the status bar: the phone app's insets are 0 here) */
:host .iso-app { padding-top: 0; padding-bottom: calc(96px + var(--ib)); min-height: calc(100vh - var(--al-top)); min-height: calc(100dvh - var(--al-top)); }
/* the top bar: sticky under Home Assistant's header, the width of the card (fixed would run under the sidebar) */
:host .iso-bar, :host .iso-bar.k-bar { position: sticky; top: var(--al-top); left: auto; right: auto; margin: 0 -16px; z-index: 20; }
/* the tab bar: the bottom of the card, kept at the bottom of the screen while the page scrolls */
:host .iso-nav, :host .iso-nav.k-nav { position: sticky; bottom: 0; left: auto; right: auto; z-index: 20; }
/* a colony's page and the full-screen forms (Add, Edit, Search) start under Home Assistant's header, as its own pages do;
   bottom sheets dim the whole screen, as its dialogs do */
:host .overlay.k-dpage, :host .overlay.k-scrim:has(> .k-full) { top: var(--al-top); }
:host .al-logo-none { display: none; }
:host .al-ask { padding: 12px 14px; }
:host .al-ask .ask { margin: 0; }
:host .al-note { color: var(--k-muted); font-size: 13px; margin: 8px 2px 0; }
/* the Ask box on Colonies, under the stat strip (the dashboard's: the Leaflitter app has none) */
:host .al-askm { margin: 0 0 12px; }
:host .al-askm .answer { margin-top: 8px; overflow-wrap: anywhere; }
`;

  const askOn = (card) => !(card._config && card._config.ask === false) && typeof card._askHtml === "function";
  const askMain = (card) => `<h2 class="k-sect" id="al_askm">Ask</h2><div class="iso-card al-ask al-askm" role="group" aria-labelledby="al_askm">${card._askHtml("Log Or Ask Anything…")}</div>`;

  // ---------- More, on the dashboard: what the app's More has that works with Home Assistant data ----------
  function moreHtml(card, c) {
    const k = !!K();
    const row = (attrs, icon, title, sub = "") => `<button class="iso-row${k ? " k-row" : ""}" ${attrs}><span class="k-row-av" aria-hidden="true">${icon}</span><span class="nm k-row-main"><span class="k-row-t">${esc(title)}</span>${sub ? `<span class="k-row-sub">${esc(sub)}</span>` : ""}</span><span class="chev k-chev" aria-hidden="true">${k ? kic("chev") : "›"}</span></button>`;
    const grp = (title, rows) => `${title ? `<h2 class="k-sect">${esc(title)}</h2>` : ""}<div class="k-group iso-mgrp">${rows}</div>`;
    const sup = card._supplyState ? card._supplyState() : { n: 0 };
    const G = ARC.ISOGUIDE, live = (c && c.live) || [];
    return `<h2 class="k-sect">Supplies</h2><div class="iso-card iso-sup">${sup.n ? card._suppliesHtml() : `<div class="muted">Keep leaf litter, substrate, moss, calcium and food here, with a low mark.</div><div class="iso-btns"><button class="k-btn sec iso-btn" id="supadd">➕ Add Supply</button></div>`}</div>
      ${grp("Your Room", `${G ? row('id="guideopen"', "📖", "Species Guide", G.count && G.count() ? `Care for ${G.count()} species and morphs` : "Care for popular species and morphs") : ""}${ARC.ISOBREED ? row('data-isotool="tools"', "🧰", "Colony Tools", "Add several bins, split, cull or sell out, and the Sales Log") : ""}${ARC.ISOLABEL && live.length ? row('id="allabels"', "🏷️", "Bin Labels", `A printable label for each of your ${live.length === 1 ? "colony" : `${live.length} colonies`}`) : ""}`)}
      ${grp("Your Data", row('id="exportopen"', "⬇️", "Export", "CSV of colonies, log and money, or a full backup"))}
      ${askOn(card) ? `<h2 class="k-sect">Ask</h2><div class="iso-card al-ask">${card._askHtml("Log Or Ask Anything…")}<div class="al-note">Log in your own words, ask a question, or change this page's settings.</div></div>` : ""}
      <div class="al-note" style="text-align:center;margin:18px 0 4px">Saved In Home Assistant</div>`;
  }

  // ---------- the page: the app's, with the dashboard's More, the logo from this resource, the card's own title ----------
  const page0 = L.page;
  L.page = function (card, c) {
    const html = page0.call(this, card, c);
    if (!dash(card) || !W.document) return html;
    fonts();
    const t = W.document.createElement("template");
    t.innerHTML = html;
    const root = t.content;
    const logo = asset("icon-leaflitter.png");
    root.querySelectorAll('img[src="icon-leaflitter.png"]').forEach((im) => { if (logo) { im.setAttribute("src", logo); im.setAttribute("data-allogo", ""); } else im.remove(); });
    // (the main tab's title: this card's title, not the phone app's name)
    const name = String((card._config && card._config.title) || "Isopod Grove");
    const h = tabOf(card) === "colonies" ? root.querySelector(".iso-bar h1") : null;
    const tx = h && [...h.childNodes].find((n) => n.nodeType === 3);
    if (tx) tx.textContent = name;
    root.querySelectorAll(".k-empty p, .iso-empty p").forEach((p) => { p.textContent = p.textContent.replace(/kept on this phone/, "kept in Home Assistant"); });
    const wrap = tabOf(card) === "more" ? root.querySelector('.iso-app[data-page="more"] > .iso-wrap') : null;
    if (wrap) wrap.innerHTML = moreHtml(card, c);
    // Colonies: the card's Ask box (script.isopod_assistant) under the stat strip, bound by the card (_bindCommon), as on
    // the classic page (More has it too; one tab shows at a time)
    const stats = tabOf(card) === "colonies" && askOn(card) ? root.querySelector('.iso-app[data-page="colonies"] > .iso-wrap > .k-stats') : null;
    if (stats) { const t2 = W.document.createElement("template"); t2.innerHTML = askMain(card); stats.after(t2.content); }
    return `<style>${CSS}</style>${t.innerHTML}`;
  };

  // ---------- binding: the app's, then the dashboard's own parts ----------
  const bind0 = L.bind;
  L.bind = function (card) {
    if (dash(card) && card.shadowRoot && K()) {
      // (the app does this once it makes the card: isoapp.js startCard)
      if (!card.__alMounted) { card.__alMounted = true; K().mount(card.shadowRoot); if (K().watch) K().watch(card.shadowRoot); }
    }
    const out = bind0.call(this, card);
    if (dash(card)) dashBind(card);
    return out;
  };
  function dashBind(card) {
    const r = card.shadowRoot; if (!r) return;
    // the app's per-card parts that work with Home Assistant data (isoapp.js guardCard, without the Pro gate or the phone's share sheet)
    if (!card.__alWired) {
      card.__alWired = true;
      if (ARC.ISOARRIVE && ARC.ISOARRIVE.wire) ARC.ISOARRIVE.wire(card); // (New Arrival Checklist: the add toast's second action)
      if (ARC.ISOLABEL && ARC.ISOLABEL.wire) ARC.ISOLABEL.wire(card); // (Add Several Bins' toast: Print Labels)
    }
    // a logo that doesn't load (the resource's applook/ folder missing) goes, rather than a broken picture
    r.querySelectorAll("img[data-allogo]").forEach((im) => { im.addEventListener("error", () => im.classList.add("al-logo-none"), { once: true }); if (im.complete && im.naturalWidth === 0 && im.getAttribute("src")) im.classList.add("al-logo-none"); });
    r.getElementById("allabels")?.addEventListener("click", () => {
      const names = ((card._model().bins) || []).filter((b) => !(b._d && b._d.archived)).map((b) => b.summary);
      if (!names.length) { card._toast("⚠️ No Colonies To Label"); return; }
      ARC.ISOLABEL.open(card, names);
    });
    // Bin Labels: the PDF downloads (the app hands it to the phone's share sheet, which the dashboard doesn't have)
    const go = r.getElementById("isolblgo");
    if (go && !go.dataset.aldl) {
      const b = go.cloneNode(true); b.dataset.aldl = "1";
      if (!b.disabled) b.textContent = "🖨️ Download PDF To Print";
      go.replaceWith(b);
      b.addEventListener("click", () => labelPdf(card));
    }
  }
  async function labelPdf(card) {
    const s = st(card), Lb = s.isoLbl, X = ARC.ISOLABEL;
    if (!Lb || Lb.busy || !X) return;
    const list = (Lb.names || []).map((n) => card._model().bins.find((b) => b.summary === n)).filter(Boolean).map((b) => X.facts(card, b));
    if (!list.length) { card._toast("⚠️ Those Bins Aren't Here Any More"); return; }
    Lb.busy = true; card._render();
    let msg;
    try {
      // (the PDF writer is a part of the dashboard bundle fetched on first use: build/lazy.js)
      if (!ARC.journal && ARC.chunk) await ARC.chunk("journal");
      const Jn = ARC.journal;
      if (!Jn || !Jn.pdf || !Jn.b64) throw new Error("The PDF Maker Didn't Load");
      const d = X.doc(list, { skip: Lb.skip }), b64 = Jn.b64(Jn.pdf(d));
      const a = W.document.createElement("a"); a.href = `data:application/pdf;base64,${b64}`; a.download = d.file; a.style.display = "none";
      W.document.body.appendChild(a); a.click(); a.remove();
      msg = `✅ ${list.length === 1 ? "Label" : `${list.length} Labels`} Downloaded: ${d.file}`;
    } catch (e) { msg = `⚠️ Couldn't Make The Labels: ${(e && e.message) || e}`; }
    Lb.busy = false;
    if (s.isoLbl === Lb) card._render();
    card._toast(msg);
  }

  // ---------- photos: Home Assistant's media folder beside this browser's own (apps/shared/photosync.js) ----------
  // a photo added here goes to onemoretank/leaflitter/ and reaches the Leaflitter app at its next Sync; the app's go both ways
  const hookPhotos = (C) => {
    const Pr = C && C.prototype; if (!Pr || Pr.__alPhotos) return;
    Pr.__alPhotos = true;
    // the Ask box: a toast for every outcome (the card's own toasts only what was logged; the answer shows in the box)
    const ask0 = Pr._ask;
    if (ask0) Pr._ask = async function (svc, ...a) {
      if (!dash(this)) return ask0.call(this, svc, ...a);
      const box = this.shadowRoot && this.shadowRoot.getElementById("asktext");
      if (box && !box.value.trim() && !this._state.asking) { this._toast("Type What To Log Or Ask First"); try { box.focus(); } catch (e) { /* no focus */ } return; }
      const was = this._state.answer;
      const out = await ask0.call(this, svc, ...a);
      const x = this._state.answer;
      if (x && x !== was) {
        if (/^⚠️ Couldn't reach Gemini/.test(x.reply)) this._toast(`⚠️ Couldn't Reach Gemini: ${String(x.reply).replace(/^⚠️ Couldn't reach Gemini: /, "").replace(/\. Nothing was logged\.$/, "").slice(0, 80)}`);
        else if (!(x.done || []).length) this._toast((x.failed || []).length ? `⚠️ ${x.failed.length} Not Logged` : "✅ Gemini Answered");
      }
      return out;
    };
    const ph0 = Pr._P;
    Pr._P = function () { const base = ph0 ? ph0.call(this) : ARC.photos; return W.PhotoSync && base && dash(this) ? W.PhotoSync.forCard(this, "leaflitter", base) : base; };
  };
  if (W.customElements) {
    const C = W.customElements.get("isopod-room-card");
    if (C) hookPhotos(C); else W.customElements.whenDefined("isopod-room-card").then(() => hookPhotos(W.customElements.get("isopod-room-card"))).catch(() => {});
  }

  ARC.APPLOOK_ISO = { dash, css: CSS, moreHtml, assets, base: BASE, hookPhotos };
})();
