// Isopod app layout: what the Isopod Grove card draws when the app passes `layout: "app"` (the dashboard never does, so
// its page is drawn exactly as before). Bottom tabs (Colonies, Today, Log, Money, More), a top app bar with the page's own
// buttons, a floating Log button on Colonies, and the card's own popups shown as bottom sheets. Every save still goes
// through the card's forms and scripts (cards/isopod-room-card.js and IsopodLogic), so nothing here has rules of its own.
// The app shell (isoapp.js) gives `window.IsoApp` for the More page's phone actions (backup, restore, Pro, feedback).
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOAPP) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I_LOG = "todo.isopod_log";
  const TABS = [["colonies", "Colonies", "🪲"], ["today", "Today", "📅"], ["log", "Log", "📝"], ["money", "Money", "💰"], ["more", "More", "☰"]];
  // line icons for the bottom bar (as Siphon's): an isopod, a calendar with a check, a list, a wallet, a menu
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    colonies: svg('<path d="M5 13c0-4 3.1-7 7-7s7 3 7 7c0 2.8-3.1 5-7 5s-7-2.2-7-5z"/><path d="M8 8.6v8.6M12 6v12M16 8.6v8.6"/><path d="M9.5 5.5 8 3M14.5 5.5 16 3"/>'),
    today: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="m9 14.5 2.2 2.2 4-4"/>'),
    log: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
    money: svg('<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="4" y="8" width="16.5" height="11" rx="2.5"/><path d="M16 13.5h1.5"/>'),
    more: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  };
  const B = () => ARC.ISOBREED || null;
  const X = () => ARC.ISOCHARTS || null; // charts, Breeder Money, Share Colony (isocharts.js)
  const SIPHON_URL = "https://play.google.com/store/apps/details?id=app.siphon.tanks";
  // the iPhone app (Capacitor on iOS; never the dashboard card): Siphon's App Store page and the App Store's name, never Google Play.
  // Corkbark's store pages (on both stores since Dec 30 2026; site/app-versions.json; E3 #9)
  const SIPHON_IOS_URL = "https://apps.apple.com/app/id6851736963";
  const CORKBARK_URL = "https://play.google.com/store/apps/details?id=app.onemoretank.reptiles";
  const CORKBARK_IOS_URL = "https://apps.apple.com/app/id6853262620";
  const iosApp = () => !!(W.Capacitor && W.Capacitor.getPlatform && W.Capacitor.getPlatform() === "ios");
  const storeName = () => (iosApp() ? "The App Store" : "Google Play");
  const LS = () => { try { return W.localStorage; } catch (e) { return null; } };
  // (plain words first, the hobby word in brackets, as the Tending Round says them: isotend.js PLAIN)
  const SCHED_WORD = { protein: ["🍤", "Protein (e.g. Fish Flakes)", "Protein"], calcium: ["🦴", "Calcium (e.g. Cuttlebone)", "Calcium"], topup: ["🍂", "Top Up Leaf Litter", "Litter / Substrate Top-Up"] };
  // Coming Up's lines name the job as Today does ("Top Up Leaf Litter: Zebra", not "Top-Up: Zebra")
  const PLAIN_KIND = { Misting: "Misted + Fed", "Top-Up": "Top Up Leaf Litter", Protein: "Protein (e.g. Fish Flakes)", Calcium: "Calcium (e.g. Cuttlebone)" };
  const plainNamed = (t) => String(t).replace(/^(Misting|Top-Up|Protein|Calcium): /, (m, k) => `${PLAIN_KIND[k]}: `);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || `${one}s`}`;
  const app = () => W.IsoApp || null;
  // ---- the shared app kit (lib/appkit.js): rows in groups under headings, kit chips, kit log rows ----
  const K = () => W.APPKIT || null;
  const kic = (n, size = 22) => (K() ? K().icon(n, size) : "");
  // a log entry's line icon, from what happened
  const EV_IC = [[/mist|fed|water|humid/i, "drop"], [/protein|food|feed/i, "food"], [/calcium|cuttle/i, "egg"], [/litter|substrate|top-?up|moss/i, "leaf"], [/sold|traded|trade|sale/i, "cash"], [/bought|purchase|order/i, "receipt"], [/problem|mite|mold|loss|died|crash/i, "warn"], [/split/i, "split"], [/count|added|manca|cull|bred|born/i, "isopod"], [/photo/i, "camera"]];
  const evIcon = (ev) => (EV_IC.find(([re]) => re.test(String(ev || ""))) || [0, "note"])[1];
  // a section: a kit heading, then its rows in one kit group (the rows are .k-row)
  const kSect = (title, rows, id = "") => `<h2 class="k-sect"${id ? ` id="${id}"` : ""}>${esc(title)}</h2><div class="k-group">${rows}</div>`;
  // a row: an icon, a title and a muted line, opening data-open; then the row's own buttons
  const kRow = (icon, title, sub, openAttrs, end = "", subCls = "") => `<div class="iso-row k-row">${openAttrs ? `<button class="nmb k-row-tap" ${openAttrs}>` : `<span class="nm k-row-tap">`}<span class="k-row-av" aria-hidden="true">${icon}</span><span class="k-row-main"><span class="k-row-t">${title}</span>${sub ? `<span class="k-row-sub${subCls ? ` ${subCls}` : ""}">${sub}</span>` : ""}</span>${openAttrs ? "</button>" : "</span>"}${end ? `<span class="k-row-end">${end}</span>` : ""}</div>`;
  // day headings for the Log (Today, Yesterday, Dec 22, Dec 22, 2025)
  const isoDay = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dayWord(date) {
    const now = new Date(), t = isoDay(now), y = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    if (date === t) return "Today";
    if (date === y) return "Yesterday";
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ""));
    if (!m) return "Undated";
    return `${MON[+m[2] - 1]} ${+m[3]}${+m[1] !== now.getFullYear() ? `, ${m[1]}` : ""}`;
  }
  // the Log's filter chips: [key, words, test on the entry's event]
  const LOGF = [["all", "All", null], ["care", "Care", /mist|fed|protein|calcium|litter|substrate|top-?up|moss|water/i], ["counts", "Counts", /count|added|split|arrived|selected|manca|cull|bred|born/i], ["sales", "Sales", /sold|traded|trade|bought|sale|purchase|arrived/i], ["problems", "Problems", /problem|mite|mold|loss|died|crash|treatment/i], ["notes", "Notes", /^\s*note\s*$/i]];
  // (R11: every event the log takes is under a chip besides All: Arrived under Counts and Sales, Selected under Counts,
  // Treatment under Problems, a Note under Notes)

  const css = `
/* Leaflitter's palette, from its icon (leaf-litter brown #4a3020 → #140b06, slate-gray isopod, leaf green #b9eaa0): the app only; the dashboard keeps Isopod Grove's.
   Leaf green is the accent (14:1 on the background, dark text on it 12:1); warm amber marks what's due. */
:host { display: block; --w-bg1: #140b06; --w-moss: #3a2818; --w-leaf: #b9eaa0; --w-gold: #b9eaa0; --t-accent: #b9eaa0; --w-terra: #e3a857; --iso-line: #4a3423; --iso-card: #2e1f14; --iso-card2: #22160d; --iso-amber: #e3a857; }
.iso-app { min-height: 100vh; min-height: 100dvh; box-sizing: border-box; padding: calc(var(--it, 0px) + 66px) calc(16px + var(--ir, 0px)) max(calc(var(--ib, 0px) + 88px), var(--k-toastclear, 0px)) calc(16px + var(--il, 0px)); /* (16 from the edges: the shared kit's page margin) */ background: radial-gradient(ellipse 120% 70% at top left, #4a3020 0%, #24150c 50%, #140b06 100%) fixed, #140b06; color: var(--w-ink); }
.iso-wrap { max-width: 760px; margin: 0 auto; padding-top: 10px; }
.iso-wrap > .k-empty:first-child { margin-top: 0; } /* (R11: the page starts 12 under the bar (64), as in every app: 66 + the wrap's 10) */
.iso-bar { position: fixed; top: 0; left: 0; right: 0; z-index: 20; display: flex; align-items: center; gap: 6px; padding: calc(var(--it, 0px) + 6px) calc(10px + var(--ir, 0px)) 6px calc(16px + var(--il, 0px)); background: #140b06; box-shadow: 0 6px 14px -6px rgba(0,0,0,.65); }
/* a soft shadow, not a hard line: content scrolls under the bar without a seam (Stephen, Dec 27) */
.iso-bar .iso-logo { width: 36px; height: 36px; border-radius: 10px; flex: 0 0 auto; box-shadow: 0 1px 6px rgba(0,0,0,.5); }
.iso-bar h1 { flex: 1; min-width: 0; margin: 0; line-height: 48px; font-family: "Cormorant Garamond", Georgia, serif; font-size: 1.45em; font-weight: 600; color: var(--w-gold); letter-spacing: .02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.iso-bar .ib { min-width: 48px; min-height: 48px; padding: 0 12px; border-radius: 24px; border: 1px solid var(--iso-line); background: rgba(74,48,32,.5); color: var(--w-parch); font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
.iso-bar .ib:disabled { opacity: .55; }
/* a heading the app moves focus to (a popup's title) shows no ring: the shared kit's rule */ .mtitle[tabindex="-1"]:focus, h1[tabindex="-1"]:focus, h2[tabindex="-1"]:focus, [role=heading][tabindex="-1"]:focus { outline: none; }
.iso-sum { font-family: Georgia, serif; font-style: italic; color: var(--w-parch); font-size: 1.08em; margin: 6px 2px 12px; overflow-wrap: anywhere; }
/* (cut-off text, test5002: a tile is never narrower than its widest word or amount, "$12,345.6 / 7"; the ones that don't fit beside
   the others go on the next line) */
.iso-stats { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 0 12px; }
.iso-stats > div { flex: 1 1 calc(25% - 6px); background: linear-gradient(160deg, var(--iso-card), var(--iso-card2)); border: 1px solid var(--iso-line); border-radius: 14px; padding: 8px 6px; text-align: center; min-width: min-content; box-sizing: border-box; }
.iso-stats b { display: block; font-family: Georgia, serif; font-size: 1.3em; color: var(--w-parch); font-weight: 600; overflow-wrap: break-word; line-height: 1.2; white-space: nowrap; } /* (one number: "−" never on a line of its own) */
.iso-stats b.warn { color: var(--iso-amber); } .iso-stats b.leaf { color: var(--w-leaf); }
.iso-stats span { display: block; color: var(--w-soft); font-size: .78em; overflow-wrap: break-word; }
/* the care card in the app: Leaflitter's brown and leaf green instead of the dashboard's parchment (cream on the dark
   brown theme stood out; parchment #efe6d0 on #2e1f14 is 12.9:1, leaf green on it 11.2:1, both AA) */
:host .care { background: linear-gradient(160deg, var(--iso-card), var(--iso-card2)); color: var(--w-parch, #efe6d0); border: 1px solid var(--iso-line); box-shadow: none; }
:host .care .ct { color: var(--w-leaf); }
.iso-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
:host(.bigtext) .iso-row { flex-wrap: wrap; }
:host(.bigtext) .iso-row .nm { flex: 1 1 calc(100% - 64px); overflow-wrap: break-word; }
/* large text (isoapp.js sets "bigtext" on the card when the screen is under ~21 lines of text wide): stack, never cut words */
:host(.bigtext) .iso-stats > div { flex-basis: calc(50% - 4px); }
:host(.bigtext) .iso-stats b, :host(.bigtext) .iso-stats span { overflow-wrap: normal; }
:host(.bigtext) .iso-stats b { font-size: 1.1em; }
:host(.bigtext) .iso-bar .iso-logo, :host(.bigtext) .iso-bar .ibt { display: none; }
:host(.bigtext) .iso-bar h1 { font-size: 1.2em; }
:host(.bigtext) .iso-app .grid { grid-template-columns: minmax(0, 1fr); }
:host(.bigtext) .iso-app .tname { overflow-wrap: break-word; }
.iso-nav button .tl { font-size: min(1em, 3.6vw); }
:host(.bigtext) .iso-nav button .tl { font-size: calc(min(.85em, 2.3vw) * var(--k-navk, 1)); } /* 2x text: whole tab names, not "Col…" (and the kit's fitNav factor on top, test5002) */
@media (max-width: 359px) { .iso-stats > div { flex-basis: calc(50% - 4px); } }
.iso-app .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
@media (min-width: 600px) { .iso-app .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 900px) { .iso-app .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.iso-app .tile { min-height: 120px; min-width: 0; overflow-wrap: anywhere; background: linear-gradient(160deg, #33231a, #22160d); border-color: var(--iso-line); border-radius: 16px; }
.iso-app .tile.done { border-color: var(--iso-line); border-left-color: var(--w-leaf); }
.iso-app .tile.due { border-color: #6b4a2a; border-left-color: var(--iso-amber); }
.iso-app .tname { overflow-wrap: anywhere; }
.iso-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; display: flex; justify-content: center; background: #140b06; border-top: 1px solid var(--iso-line); padding: 4px calc(4px + var(--ir, 0px)) calc(var(--ib, 0px) + 4px) calc(4px + var(--il, 0px)); }
.iso-nav .in { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); width: 100%; max-width: 760px; }
.iso-nav button { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-height: 60px; min-width: 0; padding: 4px 2px; border: 0; border-radius: 14px; background: transparent; color: var(--w-soft); font: inherit; font-size: .78em; cursor: pointer; }
.iso-nav button .ic { display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 28px; border-radius: 14px; line-height: 1; }
.iso-nav button .ic svg { width: 22px; height: 22px; }
.iso-nav button .tl { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.iso-nav button[aria-current=page] { color: var(--w-gold); font-weight: 700; }
.iso-nav button[aria-current=page] .ic { background: rgba(185,234,160,.16); }
.iso-nav .nb { position: absolute; top: 2px; left: calc(50% + 6px); min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border-radius: 10px; background: var(--iso-amber); color: #1a0f05; font-size: 12px; font-weight: 800; line-height: 20px; text-align: center; }
.iso-fab { position: fixed; z-index: 21; right: calc(16px + var(--ir, 0px)); bottom: calc(var(--ib, 0px) + 84px + var(--toastlift, 0px)); min-height: 56px; padding: 0 24px; border-radius: 28px; border: 0; background: var(--w-gold); color: #13240c; font: inherit; font-weight: 800; font-size: 1.05em; box-shadow: 0 6px 18px rgba(0,0,0,.55); cursor: pointer; }
.iso-card { background: linear-gradient(160deg, var(--iso-card), var(--iso-card2)); border: 1px solid var(--iso-line); border-radius: 16px; padding: 12px 14px; margin: 0 0 12px; }
.iso-card h2 { margin: 0 0 6px; font-family: Georgia, serif; color: var(--w-gold); font-size: 1.1em; font-weight: 600; }
.iso-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid var(--iso-line); min-height: 48px; }
.iso-row:first-of-type { border-top: 0; }
.iso-row .nm { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.iso-row .nm small, .iso-row .nmb small { display: block; color: var(--w-soft); font-size: .88em; }
.iso-row .go, .iso-btn { min-height: 48px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--iso-line); background: rgba(74,48,32,.55); color: var(--w-parch); font: inherit; font-weight: 600; cursor: pointer; flex: 0 0 auto; }
.iso-btn.gold { background: var(--w-gold); color: #13240c; border-color: var(--w-gold); font-weight: 600; } /* (R11: the kit's weight) */
.iso-row button.nmb { flex: 1 1 auto; min-width: 0; text-align: left; background: none; border: 0; color: inherit; font: inherit; padding: 0; cursor: pointer; min-height: 44px; }
.iso-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; } .iso-btns > * { flex: 1 1 140px; min-width: min-content; } /* (cut-off text, test5002: a button never narrower than its longest word, "Purchas / e" at big text) */
.iso-btn.wide { width: 100%; }
.iso-sample { border-color: var(--w-gold); }
.iso-sample h2 { font-family: Georgia, serif; color: var(--w-gold); margin: 0 0 4px; font-size: 1.1em; }
.iso-sample p { color: var(--w-soft); margin: 0 0 10px; }
.iso-sample .iso-btns { display: flex; flex-wrap: wrap; gap: 8px; }
.iso-sample .iso-btns .iso-btn { flex: 1 1 8rem; min-width: min-content; }
.iso-steps { text-align: left; max-width: 34ch; margin: 0 auto 14px; padding: 0; list-style: none; color: var(--w-ink); }
.iso-steps li { display: flex; gap: 10px; align-items: flex-start; padding: 4px 0; }
.iso-steps li span { flex: 0 0 auto; }
.iso-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.iso-chips button { min-height: 48px; padding: 0 16px; border-radius: 24px; border: 1px solid var(--iso-line); background: #2a1c12; color: var(--w-parch); font: inherit; cursor: pointer; max-width: 100%; overflow-wrap: anywhere; text-align: left; }
.iso-chips button.on { background: rgba(185,234,160,.16); border-color: var(--w-gold); color: var(--w-gold); font-weight: 700; }
.iso-filter { margin: 0 0 12px; }
.iso-group { margin: 0 0 12px; }
.iso-group h3 { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin: 0 0 4px; font-family: Georgia, serif; color: var(--w-gold); font-size: 1.05em; font-weight: 600; }
.iso-group h3 small { color: var(--w-soft); font-family: system-ui, sans-serif; font-weight: 400; font-size: .82em; }
.iso-row .st-due { color: var(--iso-amber); } .iso-row .st-ok { color: var(--w-leaf); }
.iso-more button.iso-row { width: 100%; background: none; border: 0; border-top: 1px solid var(--iso-line); color: inherit; font: inherit; text-align: left; cursor: pointer; }
.iso-more button.iso-row:first-of-type { border-top: 0; }
.iso-more button.iso-row:disabled { opacity: .5; }
.iso-more .chev { color: var(--w-soft); }
.iso-more .ico { width: 44px; height: 44px; border-radius: 11px; flex: 0 0 auto; }
/* the shared kit's rows (lib/appkit.js .k-row) keep none of the older row's spacing */
.k-group > .iso-row.k-row:first-of-type { border-top: 0; } .k-group .muted.small { padding: 6px 16px 10px !important; }
.k-krow { position: relative; display: block !important; padding: 0 !important; border: 0 !important; min-height: 0 !important; } .k-krow > .k-row.k-card { width: 100%; }
.k-krow > .go.k-ibtn { position: absolute; right: 44px; top: 12px; color: var(--k-accent); } .k-krow:has(> .go) > .k-row .k-row-main { padding-right: 44px; }
.k-row-av, .k-pcard-ph { position: relative; } .k-row-av .kph, .k-pcard-ph .kph { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; } .kph img, .kph canvas { width: 100%; height: 100%; object-fit: cover; display: block; } .k-row-av .kph, .k-pcard-ph .kph, .kph img { border-radius: 0 !important; margin: 0 !important; max-width: none !important; max-height: none !important; }
.iso-group > .k-sect small { margin-left: var(--k-sp2); font: 400 var(--k-fs-c) var(--k-font-body); color: var(--k-muted); }
.iso-sup { margin-bottom: 8px; } .iso-wrap.iso-money { padding-top: 10px; } /* (R11: 12 under the bar, as every tab) */ .iso-row .go.k-btn { border-radius: var(--k-r3); border: 0; padding: 0 16px; }
.iso-more .soon { flex: 0 0 auto; padding: 4px 10px; border-radius: 12px; border: 1px solid var(--iso-line); color: var(--w-soft); font-size: .82em; white-space: nowrap; }
.iso-check { display: flex; align-items: center; gap: 10px; min-height: 48px; }
.iso-check input { width: 24px; height: 24px; min-height: 24px; }
.iso-ver { text-align: center; color: var(--w-soft); font-size: .85em; margin: 16px 0 4px; min-height: 44px; display: flex; align-items: center; justify-content: center; user-select: none; }
.iso-pro { border-color: var(--w-gold); }
/* the card's own parts in Leaflitter's colors (buttons, boxes, rows): the same layout, the icon's browns */
.qb { background: #2a1c12; border-color: var(--iso-line); }
button.primary { background: var(--w-gold); color: #13240c; border-color: var(--w-gold); font-weight: 700; }
button.primary.alt { background: rgba(74,48,32,.55); color: var(--w-parch); border-color: var(--iso-line); }
.care { background: #efe6d0; }
.qb.on { background: #2f3a22; border-color: var(--w-leaf); }
.wkc { background: #22160d; border-color: var(--iso-line); }
.note { background: #2e1f14; border-color: var(--iso-line); color: var(--w-ink); }
.badge, .srow { background: #2a1c12; border-color: var(--iso-line); }
button.money, .money { background: linear-gradient(160deg, var(--iso-card), var(--iso-card2)); border-color: var(--iso-line); }
.sect2, .logline { border-color: var(--iso-line); }
select, input, textarea { background: #1a100a; border-color: var(--iso-line); }
.kv { border-color: var(--iso-line); }
/* the card's popups float in the middle of the screen, with or without the keyboard (a bottom sheet jumped to the bottom
   when the keyboard closed), clear of the status bar, the gesture bar and the toast; a long one scrolls inside itself */
.overlay { align-items: center; padding: calc(var(--it, 0px) + 12px) 12px calc(max(var(--arc-overlay-bottom, 0px), var(--ib, 0px)) + 12px); bottom: 0; overflow: hidden; z-index: 30; box-sizing: border-box; }
.modal:not(.k-sheet):not(.k-full), .modal.small:not(.k-sheet):not(.k-full) { max-width: 640px; width: 100%; box-sizing: border-box; border-radius: 22px; padding: 14px 16px 20px; margin: 0 auto; min-width: 0; background: linear-gradient(170deg, #2e1f14, #140b06); }
.modal:not(.k-full) { max-height: 100%; overflow-y: auto; overscroll-behavior: contain; }
/* the shared kit's sheets: a bottom sheet ends above the toast (--arc-overlay-bottom) */
.overlay.k-scrim { --k-sheet-b: var(--arc-overlay-bottom, 0px); }
.overlay.k-scrim:has(> .k-full) { padding-bottom: var(--arc-overlay-bottom, 0px); }
@media (min-width: 600px) and (min-height: 500px) { .overlay.k-scrim:not(.k-dpage):has(> .k-full) { padding-bottom: max(var(--arc-overlay-bottom, 0px), calc(max(var(--k-ib), var(--k-kb, 0px)) + var(--k-sp5))); }
  .overlay.k-scrim.k-dpage { padding-top: 0; padding-left: var(--il, 0px); padding-right: var(--ir, 0px); background: var(--k-bg); }
  .overlay.k-dpage > .modal.k-detail { overflow: visible; margin: 0 auto; border: 0; border-radius: 0; background: var(--k-bg); --k-sheet-bg: var(--k-bg); }
  .overlay.k-dpage > .modal.k-detail > .k-sheet-head { min-height: calc(var(--k-barh) + var(--k-it)); padding-top: var(--k-it); } } /* (a centred form keeps the kit's gap at the bottom; the colony page stays a page, a 720 column that grows while its layer scrolls, its sticky head at the top: E7 #1) */
.overlay.k-dpage { bottom: var(--k-navbar, calc(64px + var(--ib, 0px))) !important; padding-bottom: 0 !important; } /* (a colony's page keeps the tab bar under it, as the other two apps' detail pages do) */
.modal.k-detail > .k-sheet-head.k-dhead { padding-right: var(--k-sp2); } .modal.k-detail > .k-dhead .k-sheet-title { line-height: 1.2; } /* (the same bar as Siphon's tank page and Corkbark's animal: the last button 8px from the edge, the title's line 1.2) */
.overlay.k-dpage > .modal.k-detail { flex: none !important; height: auto !important; max-height: none !important; min-height: 100%; box-sizing: border-box; } /* (it grows with its content, so its end padding counts) */
.overlay.k-dpage > .modal.k-detail { padding-bottom: max(88px, calc(var(--k-toastclear, 0px) - var(--k-navbar, 88px))) !important; } /* (its end clears the floating + Log: 16 + 56 + 16) */
.modal.k-detail > .k-tabs { margin-top: var(--k-sp1); } /* (a flex column doesn't collapse the pills' and tabs' margins: the same gap as the other two apps) */
.iso-fab.k-dfab { z-index: 52; } /* (a colony page's + Log over the page) */
.k-group > .kv.k-intile[hidden], .k-dpanel[hidden] { display: none !important; } /* (a Status row a tile shows; a tab not picked) */ /* (over the colony's page, which sits over the list) */
.modal.k-full { display: flex; flex-direction: column; } .modal.k-full > * { flex: none; } .modal.k-full > .k-sheet-foot { margin-top: auto; } /* (a short form's Cancel / Add still at the bottom) */
.k-sheet-foot > button.primary { flex: 1 1 0; } .k-sheet-foot > button.primary:not(.alt) { flex: 1.4 1 0; }
.modal input, .modal select, .modal textarea { min-height: 48px; font-size: 16px; max-width: 100%; box-sizing: border-box; }
.modal button.primary { min-height: 48px; }
.modal .x { min-width: 48px; min-height: 48px; }
.iso-sheet .modal { padding-top: 10px; }
.iso-sheet .sect2 { margin: 14px 0 4px; }
.iso-sheet .sect2 + .iso-row { border-top: 0; }
.iso-sheet .mtitle:focus { outline: none; }
/* (R11: one red and one amber in the app: the card's own due and warning colors are the kit's --k-late and --k-warn here;
   the dashboard keeps Isopod Grove's) */
:host .kv span.duebig.bad, :host .bad, :host .banner, :host .badge.warn { color: var(--k-warn, #e3a857); }
:host .kv span.duebig.neg, :host .neg, :host .link.danger, :host .wkc.n { color: var(--k-late, #e8735a); }
/* (a danger button on the kit's raised fill, surface-3: a lighter red, 5.4:1 there; Duet E8 #10) */
:host .k-btn.sec.danger, :host .k-btn.link.danger { color: #f2937c; }
/* (R11: every page that shows + Log, not only the list: the tab bar (64) and + Log's band (88) plus a gap) */
.iso-app[data-page=colonies] { padding-bottom: max(calc(var(--ib, 0px) + 160px), var(--k-toastclear, 0px)); }
.iso-app[data-fab] { padding-bottom: max(calc(var(--ib, 0px) + 160px), var(--k-toastclear, 0px)); }
/* tap targets at least 48px in the app (the card's popups give some buttons 44px, the money page's chips 32-40px) */
:host .modal .row2 > button.primary, :host .logedit button.primary, :host .kv button.link.small, :host .kv .del, :host button.x, :host .phbtn, :host .mentrybtns > button, :host .mchip, :host .msubtabs > .mchip, :host .msubtabs.mseg > .mchip, :host .mthb, :host .mperbtn { min-height: 48px; }
/* Money's sort headings: a short one (In) is narrower than a finger, so its tap area reaches half the 14px column gap on
   each side (44px+ wide, no change to how it looks; Siphon's are 48px already: cards/applayout.js [data-msort]; test5652) */
:host .mthead > .mamt > .mthb { position: relative; } :host .mthead > .mamt > .mthb::after { content: ""; position: absolute; top: 0; bottom: 0; left: -7px; right: -7px; }
:host .gchip, :host .msubtabs.mseg > .mchip { min-width: 48px; }
/* the photo source sheet (📷 Take Photo / Choose From Photos, cards/shared.js): its Cancel clear of the gesture bar or taskbar, its buttons clear of the toast */
:host .phsrc .phsrcsh { padding-bottom: calc(16px + max(var(--ib, 0px), var(--arc-overlay-bottom, 0px))); }
/* Reduce Motion / Remove Animations on the phone: nothing in the card slides or fades (accessibility audit, test5652) */
@media (prefers-reduced-motion: reduce) { :host *, :host *::before, :host *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; } }
/* the first-colony card: Got It beside the title, not alone on a row of its own */
/* (and Today's Welcome Back card) */
.iso-hhead { display: flex; align-items: flex-start; gap: 8px; } .iso-hhead h2 { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; } .iso-hhead .iso-btn { flex: 0 0 auto; }
/* 48 px tap targets on the card's own small buttons (the dashboard keeps its sizes) */
.qb, .modal button.link, .lbtns button, .mchip, .segb, .modal .iso-chips button, summary { min-height: 48px; }
.lbtns button { min-width: 48px; }
.modal button.link { padding: 0 8px; }
`;

  const st = (card) => card._state;
  const tab = (card) => (TABS.some((t) => t[0] === st(card).tab) ? st(card).tab : "colonies");

  function bar(card, title, btns, logo) {
    // the shared app kit's header (lib/appkit.js): the logo on every main tab, the title in Cormorant, round icon-only
    // buttons on a tonal fill, a soft shadow under it
    const K = W.APPKIT;
    // (the main tab's title is the app's name, as Siphon's and Corkbark's; a screen reader still hears which tab it is)
    const name = ((W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter").replace(/ Test$/, "");
    if (K) return `<div class="iso-bar k-bar"><img class="iso-logo k-bar-logo" src="icon-leaflitter.png" alt="" aria-hidden="true"><h1 role="heading" aria-level="1" class="k-title">${title === "Colonies" ? `${esc(name)}<span class="k-vh">: Colonies</span>` : esc(title)}</h1>${K.hbtns(btns, { drop: ["ib"] })}</div>`;
    return `<div class="iso-bar">${logo ? `<img class="iso-logo" src="icon-leaflitter.png" alt="" aria-hidden="true">` : ""}<h1 role="heading" aria-level="1">${esc(title)}</h1>${btns}</div>`;
  }
  // how many things Today lists as due (misting, protein / calcium / top-up, problems): the Today tab's badge
  // colonies whose quarantine is over (the widget and reminders say "Quarantine Done" too): turned off in Edit Bin
  const quarDone = (card, c) => { const t = ARC.todayStr ? ARC.todayStr() : ""; return card._quarantine ? c.live.filter((b) => { const q = card._quarantine(b); return q && t && q.end <= t; }) : []; };
  // the colonies' own jobs due today or late (Add A Job, app/www/carejobs.js): [{b, j}], the latest first
  const dueJobs = (card, live) => { if (!card._jobsOf) return []; const out = []; live.forEach((b) => { try { card._jobsOf(b).forEach((j) => { if (j.isDue && !j.paused && !j.finished) out.push({ b, j }); }); } catch (e) { /* a bad record: nothing due */ } }); return out.sort((x, y) => y.j.late - x.j.late); };
  function dueCount(card, c) {
    // (Away Dates: nothing is due while away, except on colonies left off the Pet Sitter Sheet)
    const own = W.IsoRoom && W.IsoRoom.awayNow() ? (W.IsoRoom.skipped ? W.IsoRoom.skipped() : new Set()) : null;
    if (own && !own.size) return 0;
    const mine = (n) => !own || own.has(n), live = c.live.filter((b) => mine(b.summary));
    const mist = live.filter((b) => (card._mistDue ? card._mistDue(b) : b.status !== "completed")).length;
    const sched = ["protein", "calcium", "topup"].reduce((a, k) => a + (((c.sched || {})[k] || []).filter(mine).length), 0);
    // (one Due number everywhere, Dec 30 2026: the Today badge, the Colonies Due box and Today's "18 Of 54 Done" count care
    // jobs only; a problem is counted in its own Problems box, never inside Due too)
    const jobs = dueJobs(card, live).length; // (Add A Job)
    if (own) return mist + sched + jobs;
    return mist + sched + jobs + quarDone(card, c).length;
  }
  function nav(card, c) {
    const t = tab(card), n = c ? dueCount(card, c) : 0;
    // the shared app kit's tab bar (lib/appkit.js): the same line icons and pill as Siphon and Corkbark (an isopod for Colonies)
    const K = W.APPKIT, KT = { colonies: "isopod", today: "today", log: "log", money: "money", more: "more" };
    return `<nav class="iso-nav${K ? " k-nav" : ""}" aria-label="Pages"><div class="in${K ? " k-nav-in" : ""}">${TABS.map(([k, nm]) => `<button data-tab="${k}"${K ? ' class="k-tab"' : ""} ${k === t ? 'aria-current="page"' : ""} ><span class="ic${K ? " k-tab-ic" : ""}" aria-hidden="true">${K ? K.icon(KT[k]) : ICONS[k]}</span><span class="tl${K ? " k-tab-l" : ""}">${nm}</span>${k === "today" && n ? `<span class="nb${K ? " k-badge" : ""}" aria-hidden="true">${n > 99 ? "99+" : n}</span><span class="iso-vh">, ${n} Due</span>` : ""}</button>`).join("")}</div></nav>`;
  }
  // the sample banner (Colonies and Today) and the card under your first colony (once; Got It or a tap on it puts it away)
  const appInfo = () => { const A = app(); return (A && A.info && A.info()) || {}; };
  const samplesBar = () => appInfo().samples ? `<div class="iso-card iso-sample" role="note"><h2>🧪 You're Looking At Sample Colonies</h2><p>Made up to show how ${esc(((W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter").replace(/ Test$/, ""))} works. They stay on this phone, aren't in backup files and don't count toward your free colonies.</p><div class="iso-btns"><button class="k-btn pri iso-btn gold" data-app="samplesclear">Remove Samples</button><button class="k-btn sec iso-btn" data-app="sampleskeep">Keep Them</button></div></div>` : "";
  const firstHint = (c) => {
    const i = appInfo(); if (!app() || i.samples || i.hintSeen || c.live.length !== 1) return "";
    const b = c.live[0];
    return `<div class="iso-card iso-sample iso-hint" role="note"><div class="iso-hhead"><h2>🎉 ${esc(b.summary)} Is In</h2><button class="k-btn sec iso-btn" data-app="hintok">Got It</button></div><p>Tap 💧 when you mist and feed. Open the colony to log counts, mancae and sales. Today shows what's due.</p><div class="iso-btns"><button class="k-btn pri iso-btn gold" data-tend="${esc(b.summary)}">💧 Misted + Fed Today</button><button class="k-btn sec iso-btn" data-open="${esc(b.summary)}">Open ${esc(b.summary)}</button></div></div>`;
  };
  // an empty page: with the shared app kit (step 11) its empty state (.k-empty: the picture, the title, one line, the first
  // button the primary pill, the others tonal); a 🌱 / ➕ on the primary becomes the kit's plus
  const emptyHtml = (icon, title, text, btn = "") => {
    const Kt = K();
    if (!Kt) return `<div class="iso-card iso-empty"><div class="big" aria-hidden="true">${icon}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${btn}</div>`;
    let n = 0;
    const acts = String(btn).replace(/^\s*<div class="iso-btns">([\s\S]*)<\/div>\s*$/, "$1").replace(/<button class="k-btn (?:pri|sec)( [^"]*)?"([^>]*)>(?:🌱|➕) ?/g, (m, cls, rest) => `<button class="k-btn ${n++ ? "sec" : "pri"}${cls || ""}"${rest}>${n === 1 ? Kt.icon("plus", 20) : ""}`)
      .replace(/<button class="k-btn sec( [^"]*)?"/, (m, cls) => (n ? m : (n++, `<button class="k-btn pri${cls || ""}"`)));
    return Kt.empty({ pic: icon, title: esc(title), text: esc(text), acts, cls: "iso-empty" });
  };

  // the filters a big collection needs (only those with something in them, from 4 colonies up)
  const FILTERS = [["all", "All"], ["due", "Needs Care"], ["problem", "Problems"], ["springtail", "Springtails"], ["quarantine", "Quarantine"]];
  function filterOf(card, c) {
    const sched = c.sched || {}, dueNames = new Set(["protein", "calcium", "topup"].flatMap((k) => sched[k] || []));
    const test = {
      all: () => true,
      due: (b) => (card._mistDue ? card._mistDue(b) : b.status !== "completed") || dueNames.has(b.summary),
      problem: (b) => !!String(b._d.problem || "").trim(),
      springtail: (b) => b._d.kind === "springtail",
      quarantine: (b) => !!(W.IsopodLogic && W.IsopodLogic.quarOf ? W.IsopodLogic.quarOf(b._d) : card._quarantine && card._quarantine(b)), // (one reader, R6)
    };
    return test;
  }
  function weekBounds() {
    const t = ARC.todayStr ? ARC.todayStr() : new Date().toISOString().slice(0, 10);
    const d = new Date(`${t}T12:00:00Z`), back = (d.getUTCDay() + 6) % 7;
    const ws = new Date(d.getTime() - back * 864e5).toISOString().slice(0, 10), we = new Date(d.getTime() + (6 - back) * 864e5).toISOString().slice(0, 10);
    return [ws, we];
  }
  function colonyTiles(card, list) {
    const [ws, we] = weekBounds();
    return list.map((b) => { try { return card._tileHtml(b, ws, we); } catch (e) { return `<button class="tile due" data-open="${esc(b.summary)}"><div class="tname">${esc(b.summary)}</div><div class="tsub">⚠️ Can't Show This Bin</div></button>`; } }).join("");
  }
  // the list view: grouped by species ("Dairy Cow (Line B) #3" goes under Dairy Cow), each with its count and a quick Misted + Fed
  function colonyList(card, list) {
    const Bt = B(), groups = new Map();
    for (const b of list) { const k = Bt ? Bt.speciesOf(b.summary) : b.summary; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
    return [...groups.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([sp, bs]) => {
      let tot = 0, any = false;
      const rows = bs.map((b) => {
        const cn = Bt ? Bt.countOf(b) : { n: null }; if (cn.n != null) { tot += cn.n; any = true; }
        const due = card._mistDue ? card._mistDue(b) : b.status !== "completed";
        const bits = [cn.n != null ? `About ${cn.n.toLocaleString("en-US")}` : "Not Counted", b._d.kind === "springtail" ? "🌀 Springtails" : "", String(b._d.problem || "").trim() ? `⚠️ ${card._probLabel ? card._probLabel(b._d.problem) : String(b._d.problem).split(":")[0]}` : ""].filter(Boolean);
        return `<div class="iso-row"><button class="nmb" data-open="${esc(b.summary)}">${esc(b.summary)}<small><span class="${due ? "st-due" : "st-ok"}">${due ? "🕯️ Needs Tending" : "🌿 Tended"}</span> · ${esc(bits.join(" · "))}</small></button>${due ? `<button class="go" data-tend="${esc(b.summary)}" aria-label="Misted + Fed: ${esc(b.summary)}">💧</button>` : ""}</div>`;
      }).join("");
      return `<div class="iso-card iso-group"><h3>${esc(sp)}<small><span class="k-vh">, </span>${bs.length} ${bs.length === 1 ? "Bin" : "Bins"}${any ? ` · About ${tot.toLocaleString("en-US")}` : ""}</small></h3>${rows}</div>`;
    }).join("");
  }
  // the shared app kit's main list (lib/appkit.js): a colony as a row (.k-row.k-card: its own photo over its emoji as the
  // avatar, the name and count, the status dot and words, a chevron; 💧 Misted + Fed when it's due) or a big photo card
  // (.k-pcard). The words come from the card's own tile, so they say what the tile said.
  function kBin(card, b, ws, we) {
    let t = ""; try { t = card._tileHtml(b, ws, we); } catch (e) { t = ""; }
    // (the tile's words are HTML: tags out, then its entities back to characters, so a care line with "nosed" in quotes
    // reads "nosed", not &quot;nosed&quot; or quotnosedquot; the row escapes them once more itself)
    const txt = (h) => h.replace(/<[^>]*>/g, "").replace(/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos|nbsp));/gi, (m, d, x, n) => d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[n.toLowerCase()]).trim();
    const pick = (cls) => { const m = new RegExp(`<div class="${cls}">([\\s\\S]*?)</div>`).exec(t); return m ? txt(m[1]) : ""; };
    const emo = pick("temoji") || "🪲", stat = pick("tstat").replace(/^\P{L}+/u, ""), Bt = B(), cn = Bt ? Bt.countOf(b) : { n: null };
    const due = card._mistDue ? card._mistDue(b) : b.status !== "completed", key = card._binKey ? card._binKey(b) : "";
    const flags = [...t.matchAll(/<div class="tsub">([\s\S]*?)<\/div>/g)].map((m) => txt(m[1])).filter(Boolean).pop() || "";
    // (R11: every flag the tile shows, as words: a problem ("⚠️ Grain Mites") and mancae ("👶 Dec 20") too; the count is in
    // the title. A care job due today says "Due Today", as the colony page does)
    const keep = flags.split(" · ").map((f) => f.trim()).filter((f) => f && !/^About [\d,]+$/.test(f)).map((f) => {
      const w = f.replace(/^👶\s*/u, "Mancae ").replace(/^(🍤|🦴|🍂)\s*(.*) Due$/u, "$2 Due Today").replace(/[^\p{L}\p{N}:~ ,.()+'/"“”‘’&!?%°–—-]/gu, "").trim();
      return { w, prob: /^⚠️/u.test(f) && !/^⚠️ Can't/u.test(f), late: /Overdue/.test(f), soon: /^(🍤|🦴|🍂)\s*.* Due$/u.test(f) };
    }).filter((f) => f.w);
    // the dot: red for a problem or anything overdue, amber for what's due today, green otherwise
    const due2 = keep.some((f) => f.late || f.prob) ? "late" : due || keep.some((f) => f.soon) ? "warn" : "";
    const st0 = stat || (due ? "Needs Tending" : "Tended");
    // (the hero's one status line: its word and its colour agree, so a colony with Calcium overdue says "Calcium Overdue" in
    // red, never "Tended" in red; the most urgent flag leads)
    const top = keep.find((f) => f.prob) || keep.find((f) => f.late) || keep.find((f) => f.soon);
    const hst = due2 && /^(Tended|New)$/.test(st0) && top ? top.w.replace(/^⚠️\s*/u, "") : st0;
    // (the Buyer Book's waitlist: "⏳ 2 Waiting", so a seller sees it on the list, not only under the colony's Growth tab)
    let wait = 0; try { wait = ARC.ISOSELL && ARC.ISOSELL.waitOf ? ARC.ISOSELL.waitOf(card, b).length : 0; } catch (e) { wait = 0; }
    return { emo, stat: st0, hst, n: cn.n, due, key, lv: due2, flags, wait, sub: [st0, ...keep.map((f) => f.w), wait ? `⏳\u00a0${wait}\u00a0Waiting` : ""].filter(Boolean).join(" · ") };
  }
  function kRowBin(card, b, ws, we) {
    const x = kBin(card, b, ws, we), ph = x.key ? card._phThumb(x.key, "kph", b.summary) : "";
    const sub = x.sub;
    return `<div class="iso-row k-krow"><button class="nmb k-row k-card" data-open="${esc(b.summary)}"><span class="k-row-av" aria-hidden="true">${x.emo}${ph}</span><span class="k-row-main"><span class="k-row-t">${esc(b.summary)}${x.n != null ? `<span class="k-sz"><span class="k-vh">, About </span><span aria-hidden="true">~</span>${esc(x.n.toLocaleString("en-US"))}</span>` : ""}</span><span class="k-row-sub${x.lv ? ` ${x.lv}` : ""}"><i class="k-dot ${x.lv || "ok"}"></i>${esc(sub)}</span></span><span class="k-chev">${kic("chev", 20)}</span></button>${x.due ? `<button class="go k-ibtn" data-tend="${esc(b.summary)}" aria-label="Misted + Fed: ${esc(b.summary)}">${kic("drop", 20)}</button>` : ""}</div>`;
  }
  function kCardBin(card, b, ws, we) {
    const x = kBin(card, b, ws, we), ph = x.key ? card._phThumb(x.key, "kph", b.summary) : "";
    const N = card._phNewest, has = x.key && N && x.key in N ? !!N[x.key] : !ph ? false : null; // (unknown until the painter looks: a short strip, which it opens up for a photo)
    return `<button class="k-pcard${has ? "" : " k-pcard-noph"}" data-open="${esc(b.summary)}"><span class="k-pcard-ph" aria-hidden="true">${x.emo}${ph}</span><span class="k-pcard-bd"><span class="k-row-main"><span class="k-row-t">${esc(b.summary)}${x.n != null ? `<span class="k-sz"><span class="k-vh">, About </span><span aria-hidden="true">~</span>${esc(x.n.toLocaleString("en-US"))}</span>` : ""}</span><span class="k-row-sub${x.lv ? ` ${x.lv}` : ""}"><i class="k-dot ${x.lv || "ok"}"></i>${esc(x.sub)}</span></span><span class="k-chev">${kic("chev", 20)}</span></span></button>`;
  }
  // the list view with the kit: grouped by species, each a heading (its bins and count) over its rows
  function kColonyList(card, list) {
    const Bt = B(), groups = new Map(), [ws, we] = weekBounds();
    // (Sort Colonies, isotend.js: by rack, a heading per rack in rack order; most due first, one list in that order)
    const T = TD(), mode = T ? T.sortMode() : "name";
    if (T && mode !== "name" && (mode === "due" || T.hasRacks(list))) {
      const sorted = T.sortBins(card, list, mode);
      if (mode === "due") return `<section class="iso-group"><h3 class="k-sect k-vh">Most Due First</h3><div class="k-rows">${sorted.map((b) => kRowBin(card, b, ws, we)).join("")}</div></section>`;
      const by = new Map(); sorted.forEach((b) => { const k = T.rackOf(b) || "No Rack Set"; if (!by.has(k)) by.set(k, []); by.get(k).push(b); });
      return [...by.entries()].map(([k, bs]) => `<section class="iso-group"><h3 class="k-sect">${esc(k)}<small><span class="k-vh">, </span>${bs.length} ${bs.length === 1 ? "Bin" : "Bins"}</small></h3><div class="k-rows">${bs.map((b) => kRowBin(card, b, ws, we)).join("")}</div></section>`).join("");
    }
    for (const b of list) { const k = Bt ? Bt.speciesOf(b.summary) : b.summary; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
    // (species with one bin side by side share one set of rows, so on a tablet they fill both columns; each was its own
    // section with one row, and the list stood in the left half. Their headings stay, for screen readers only)
    const out = []; let run = [];
    const flush = () => { if (run.length) out.push(`<section class="iso-group"><div class="k-rows">${run.join("")}</div></section>`); run = []; };
    for (const [sp, bs] of [...groups.entries()].sort((x, y) => x[0].localeCompare(y[0]))) {
      let tot = 0, any = false;
      for (const b of bs) { const cn = Bt ? Bt.countOf(b) : { n: null }; if (cn.n != null) { tot += cn.n; any = true; } }
      // (a species with one bin: its heading is for screen readers only; the row already says its name)
      const head = `<h3 class="k-sect${bs.length === 1 ? " k-vh" : ""}">${esc(sp)}<small><span class="k-vh">, </span>${bs.length} ${bs.length === 1 ? "Bin" : "Bins"}${any ? ` · About ${tot.toLocaleString("en-US")}` : ""}</small></h3>`;
      if (bs.length === 1) { run.push(head + kRowBin(card, bs[0], ws, we)); continue; }
      flush(); out.push(`<section class="iso-group">${head}<div class="k-rows">${bs.map((b) => kRowBin(card, b, ws, we)).join("")}</div></section>`);
    }
    flush();
    return out.join("");
  }
  function colonies(card, c) {
    const s = st(card);
    // (with the shared kit: a list unless Photo Cards was picked; "tiles" is Photo Cards, as it was the tile grid)
    if (s.isoView == null) { const v = LS() && LS().getItem("isopod/view"); s.isoView = v === "list" ? "list" : v === "tiles" ? "tiles" : K() ? "list" : "tiles"; }
    let body;
    if (!c.live.length) {
      const first = !c.archived.length;
      body = first && K()
        ? K().empty({ cls: "iso-empty", logo: true, pic: `<img src="icon-leaflitter.png" alt="">`, title: `Welcome To ${esc(((W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter").replace(/ Test$/, ""))}`, text: "Your isopod colonies, their care and their sales, kept on this phone.",
          acts: `<button class="k-btn pri iso-btn gold wide" id="addbtn">${kic("plus", 20)}Add Your First Colony</button>${app() ? `<button class="k-btn sec iso-btn wide" data-app="samples">🧪 Try With Sample Colonies</button>` : ""}<button class="k-btn sec iso-btn wide" data-isotool="bulk">📦 Add Several Bins At Once</button>`,
          after: `<ul class="iso-steps"><li><span aria-hidden="true">🌱</span>Add a colony: the species is all it needs</li><li><span aria-hidden="true">💧</span>Tap Misted + Fed when you tend them</li><li><span aria-hidden="true">📅</span>Today shows what's due, every day</li></ul>` })
        : first
        ? `<div class="iso-card iso-empty"><img class="hero" src="icon-leaflitter.png" alt=""><h2>Welcome To ${esc(((W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter").replace(/ Test$/, ""))}</h2><p>Your isopod colonies, their care and their sales, kept on this phone.</p>
          <ul class="iso-steps"><li><span aria-hidden="true">🌱</span>Add a colony: the species is all it needs</li><li><span aria-hidden="true">💧</span>Tap Misted + Fed when you tend them</li><li><span aria-hidden="true">📅</span>Today shows what's due, every day</li></ul>
          <div class="iso-first"><button class="k-btn pri iso-btn gold wide" id="addbtn">🌱 Add Your First Colony</button>${app() ? `<button class="k-btn sec iso-btn wide" data-app="samples">🧪 Try With Sample Colonies</button>` : ""}<button class="k-btn sec iso-btn wide" data-isotool="bulk">📦 Add Several Bins At Once</button></div></div>`
        : emptyHtml("🪲", "No Active Colonies", "Every colony is archived. Add a colony or open an archived one below.", `<div class="iso-btns"><button class="k-btn sec iso-btn" id="addbtn">🌱 Add A Colony</button></div>`);
    } else {
      const test = filterOf(card, c), counts = Object.fromEntries(FILTERS.map(([k]) => [k, c.live.filter(test[k]).length]));
      let f = s.isoFilter && counts[s.isoFilter] ? s.isoFilter : "all";
      if (f !== s.isoFilter && s.isoFilter) s.isoFilter = "all"; // an emptied filter is let go, so it doesn't come back on its own later
      const shown = TD() ? TD().sortBins(card, c.live.filter(test[f])) : c.live.filter(test[f]);
      const chips = c.live.length >= 4 && FILTERS.some(([k]) => k !== "all" && counts[k]) ? `<div class="iso-chips iso-filter${K() ? " k-chips" : ""}" role="group" aria-label="Show">${FILTERS.filter(([k]) => k === "all" || counts[k]).map(([k, n]) => `<button data-isofilter="${k}" class="${K() ? "k-chip" : ""}${k === f ? " on" : ""}" aria-pressed="${k === f}">${K() ? K().chipN(n, counts[k]) : `${n} ${counts[k]}`}</button>`).join("")}</div>` : "";
      const Bt = B(); let tot = 0, anyCount = false;
      if (Bt) for (const b of c.live) { if ((b._d || {}).kind === "springtail") continue; const x = Bt.countOf(b); if (x.n != null) { tot += x.n; anyCount = true; } }
      const probs = counts.problem, due = dueCount(card, c); // (problems have their own box)
      const stats = K() ? K().stats([[c.live.length, c.live.length === 1 ? "Colony" : "Colonies"], [anyCount ? (tot >= 10000 ? `${(tot / 1000).toFixed(tot >= 100000 ? 0 : 1)}k` : tot.toLocaleString("en-US")) : "—", "Isopods", "ok"], [due, "Due", due ? "warn" : ""], [probs, probs === 1 ? "Problem" : "Problems", probs ? "late" : ""]], `data-tab="today" aria-label="Today: ${due} Due${probs ? `, ${probs} ${probs === 1 ? "Problem" : "Problems"}` : ""}. ${c.live.length} ${c.live.length === 1 ? "Colony" : "Colonies"}${anyCount ? `, ${tot.toLocaleString("en-US")} Isopods` : ""}"`) : `<div class="iso-stats"><div><b>${c.live.length}</b><span>${c.live.length === 1 ? "Colony" : "Colonies"}</span></div><div><b class="leaf">${anyCount ? (tot >= 10000 ? `${(tot / 1000).toFixed(tot >= 100000 ? 0 : 1)}k` : tot.toLocaleString("en-US")) : "—"}</b><span>Isopods</span></div><div><b class="${due ? "warn" : ""}">${due}</b><span>Due</span></div><div><b class="${probs ? "warn" : ""}">${probs}</b><span>${probs === 1 ? "Problem" : "Problems"}</span></div></div>`;
      body = `${samplesBar()}${stats}${firstHint(c)}${(() => { const x = homeExtra(card, c); return x ? `<div class="iso-sum">${esc(x)}</div>` : ""; })()}${X() ? X().roomRowHtml(card, c) : ""}${chips}${K() ? `<div class="k-listhead"><h2 class="k-sect">Your Colonies</h2>${TD() && c.live.length > 1 ? TD().sortBtnHtml() : ""}${app() && c.live.length > 1 ? `<button type="button" class="k-btn sec iso-selbtn" data-app="selectbins" aria-label="Select Colonies">☑️ Select</button>` : ""}${K().viewSwitch(s.isoView === "list" ? "list" : "cards", "Show Colonies As")}</div>${s.isoView === "list" ? kColonyList(card, shown) : `<div class="k-pcards">${(() => { const [ws, we] = weekBounds(); return shown.map((b) => kCardBin(card, b, ws, we)).join(""); })()}</div>`}${TD() && TD().racksBtnHtml && c.live.length > 1 ? TD().racksBtnHtml("wide") : ""}` : s.isoView === "list" ? colonyList(card, shown) : `<div class="grid">${colonyTiles(card, shown)}</div>`}`;
    }
    return bar(card, "Colonies", `<button class="ib" id="searchbtn" aria-label="Search">🔍</button>${c.live.length ? `<button class="ib" id="addbtn" aria-label="Add A Colony">🌱<span class="ibt"> Add</span></button>` : ""}<button class="ib" data-isotool="tools" aria-label="Colony Tools">⋯</button>`, true)
      + `<div class="iso-wrap">${body}${card._archivedHtml(c.archived.map((x) => ({ key: x.summary, name: x.summary })))}</div>`
      + (c.live.length && !s.open && !s.modal && !s.isoTool ? `<button class="iso-fab k-fab" id="isofab" aria-label="Log Something">${W.APPKIT ? W.APPKIT.fab("Log") : "＋ Log"}</button>` : "");
  }

  // the line under the stat boxes: only what the boxes don't already say (orders, supplies, a problem kind bins share), no
  // "1 Of 3 Colonies Need Tending" or "⚠️ 1 Problem" (declutter, Dec 29 2026); none when there's nothing else
  function homeExtra(card, c) {
    try {
      const nOrd = card._openOrders ? card._openOrders().length : 0, sup = card._supplyState ? card._supplyState() : {};
      return [nOrd ? `📦 ${nOrd} On Order` : "", sup.low ? `${sup.low} Suppl${sup.low === 1 ? "y" : "ies"} Low` : "", sup.exp ? `${sup.exp} Suppl${sup.exp === 1 ? "y" : "ies"} Expiring` : "", card._kindLine ? card._kindLine(c.live) : ""].filter(Boolean).join(" · ");
    } catch (e) { return ""; }
  }
  // + Log on Today and the Log (the shared kit, as on Colonies): the band behind it and the button, which opens the Log sheet
  function logFab(card, c) { const s = st(card); return K() && c.live.length && !s.open && !s.modal && !s.isoTool ? `<button class="iso-fab k-fab" id="isofab" aria-label="Log Something">${K().fab("Log")}</button>` : ""; }
  function today(card, c) {
    // Room And Trips (isoroom.js): while away the due lists wait (one Away card instead); after a trip, Welcome Back
    const R = app() && W.IsoRoom ? W.IsoRoom : null, away = R ? R.awayNow() : null, wb = R && !away ? R.justBack() : null;
    // (while away, only the colonies left off the Pet Sitter Sheet show as due: nobody else looks after them)
    const own = away && R.skipped ? R.skipped() : null, mine = (n) => !away || (own && own.has(n));
    const mist = c.live.filter((b) => mine(b.summary) && (card._mistDue ? card._mistDue(b) : b.status !== "completed"));
    const due = Object.fromEntries(Object.entries(c.sched || {}).map(([k, v]) => [k, (v || []).filter(mine)]));
    const cards = [];
    if (away) cards.push(R.awayHtml(away));
    // (with the shared kit: each kind of job is a kit heading over one card of kit rows: the colony, then its one-tap button)
    const k = !!K(), go = (attrs, label, words) => `<button class="go${k ? " k-btn pri" : ""}" ${attrs}${label ? ` aria-label="${esc(label)}"` : ""}>${words}</button>`;
    const sect = (title, rows) => (k ? kSect(title, rows) : `<div class="iso-card"><h2>${title}</h2>${rows}</div>`);
    // (a late job says how late, short as in Siphon and Corkbark: "Protein Overdue 5d", red; due today stays "Protein Due",
    // amber. Not around a trip, whose days don't count as late)
    const lateBy = {}; if (!(R && (away || wb || (R.trip && R.trip())))) { try { ((card.dueSchedule(1)[0] || {}).items || []).forEach((it) => { lateBy[`${it.kind}|${it.bin}`] = it.late; }); } catch (e) { /* no lateness: "Due" */ } }
    const dueSub = (what, word, bin) => { const n = lateBy[`${word}|${bin}`] || 0; return n > 0 ? [`${what} Overdue ${n}d`, "late"] : [`${what} Due`, "warn"]; };
    // the Tending Round (isotend.js, Dec 30 2026): By Bin, the default, walks the bins in rack order, each with its due jobs
    // as toggles; By Job is the list below, a section per job
    const T = k && c.live.length ? W.ARC.ISOTEND : null, byBin = T && T.todayView() === "bin";
    let rd = null;
    if (T) rd = T.roundHtml(card, c, mine);
    // (and the Log sheet's way in, under the round: Today has no floating + Log, which covered its last row)
    if (byBin && rd.any) cards.push(rd.html + `<div class="iso-btns iso-tlog"><button class="k-btn sec iso-btn" id="isofab2">${kic("plus", 20)}Log Something</button></div>`);
    if (!byBin && mist.length) cards.push(sect(`💧 Mist + Feed (${mist.length})`, mist.map((b) => k ? kRow(kic("drop"), esc(b.summary), dueSub("Misted + Fed", "Misting", b.summary)[0], `data-open="${esc(b.summary)}"`, go(`data-tend="${esc(b.summary)}"`, `Misted + Fed: ${b.summary}`, "💧 Done"), dueSub("Misted + Fed", "Misting", b.summary)[1])
      : `<div class="iso-row"><button class="nmb" data-open="${esc(b.summary)}">${esc(b.summary)}</button><button class="go" data-tend="${esc(b.summary)}" aria-label="Misted + Fed: ${esc(b.summary)}">💧 Done</button></div>`).join("")));
    for (const k of byBin ? [] : ["protein", "calcium", "topup"]) {
      const names = due[k] || [];
      if (!names.length) continue;
      const [ic, word, ev] = SCHED_WORD[k];
      cards.push(sect(`${ic} ${esc(word)} (${names.length})`, names.map((n) => k ? kRow(kic(evIcon(ev)), esc(n), esc(dueSub(word, { protein: "Protein", calcium: "Calcium", topup: "Top-Up" }[k], n)[0]), `data-open="${esc(n)}"`, go(`data-qlog="${esc(ev)}" data-bin="${esc(n)}"`, `${word}: ${n}`, `${ic} Done`), dueSub(word, { protein: "Protein", calcium: "Calcium", topup: "Top-Up" }[k], n)[1])
        : `<div class="iso-row"><button class="nmb" data-open="${esc(n)}">${esc(n)}</button><button class="go" data-qlog="${esc(ev)}" data-bin="${esc(n)}" aria-label="${esc(word)}: ${esc(n)}">${ic} Done</button></div>`).join("")));
    }
    const probs = byBin ? [] : c.live.filter((b) => String(b._d.problem || "").trim());
    if (probs.length) cards.push(sect(`⚠️ Problems (${probs.length})`, probs.map((b) => k ? kRow(kic("warn"), esc(b.summary), esc(card._probLabel ? card._probLabel(b._d.problem) : b._d.problem), `data-open="${esc(b.summary)}"`, go(`data-qlog="Problem Cleared" data-bin="${esc(b.summary)}"`, "", "✅ Cleared"), "late")
      : `<div class="iso-row"><button class="nmb" data-open="${esc(b.summary)}">${esc(b.summary)}<small>${esc(b._d.problem)}</small></button><button class="go" data-qlog="Problem Cleared" data-bin="${esc(b.summary)}">✅ Cleared</button></div>`).join("")));
    // the colonies' own jobs (Add A Job): the job, its colony and how late, then Done (a Note naming the job)
    const jd = byBin ? [] : dueJobs(card, c.live.filter((b) => mine(b.summary)));
    if (jd.length) cards.push(sect(`📋 Jobs (${jd.length})`, jd.map(({ b, j }) => { const when = j.late > 0 ? `Overdue ${j.late}d` : "Due Today", said = `${b.summary} · ${when}`; return k ? kRow(kic("clipboard"), esc(j.name), esc(said), `data-open="${esc(b.summary)}"`, go(`data-jobdo="${esc(j.id)}" data-bin="${esc(b.summary)}"`, `Done: ${j.name}, ${b.summary}`, "✅ Done"), j.late > 0 ? "late" : "warn")
      : `<div class="iso-row"><button class="nmb" data-open="${esc(b.summary)}">${esc(j.name)}<small>${esc(said)}</small></button><button class="go" data-jobdo="${esc(j.id)}" data-bin="${esc(b.summary)}" aria-label="Done: ${esc(j.name)}, ${esc(b.summary)}">✅ Done</button></div>`; }).join("")));
    const qd = quarDone(card, c);
    if (qd.length) cards.push(sect(`🩺 Quarantine Done (${qd.length})`, qd.map((b) => k ? kRow(kic("health"), esc(b.summary), "Turn It Off In Edit Bin", `data-open="${esc(b.summary)}"`, `<button class="go k-btn sec" data-open="${esc(b.summary)}" aria-label="Open ${esc(b.summary)}">Open</button>`)
      : `<div class="iso-row"><button class="nmb" data-open="${esc(b.summary)}">${esc(b.summary)}<small>Turn It Off In Edit Bin</small></button><button class="go" data-open="${esc(b.summary)}" aria-label="Open ${esc(b.summary)}">Open</button></div>`).join("")));
    const orders = card._openOrders ? card._openOrders() : [];
    if (orders.length) cards.push(sect(`📦 On Order (${orders.length})`, orders.map((o) => { const d = (o.item && o.item._d) || o._d || {}; const to = d.species || o.species || ""; const sub = esc([to, d.date ? (ARC.prettyShort && W.IsopodLogic ? ARC.prettyShort(W.IsopodLogic.careIso(d.date)) || d.date : d.date) : ""].filter(Boolean).join(" · ")); return k ? kRow(kic("box"), esc(d.what || to || "Order"), sub, "", to ? `<button class="go k-btn sec" data-open="${esc(to)}">Open</button>` : "") : `<div class="iso-row"><span class="nm">${esc(d.what || to || "Order")}<small>${sub}</small></span>${to ? `<button class="go" data-open="${esc(to)}">Open</button>` : ""}</div>`; }).join("")));
    // Selling (isosell.js todayRows): claims by state, and each hold that ended and each paid claim waiting to ship, so an
    // ended hold isn't silent (Seller sim D7, D35); a row opens Claims And Holds on its line
    let sl = null; try { sl = ARC.ISOSELL && ARC.ISOSELL.todayRows ? ARC.ISOSELL.todayRows() : null; } catch (e) { sl = null; }
    if (sl) { const open = (line, label) => `<button class="go k-btn sec" data-isoclaims="${esc(line)}" aria-label="${esc(label)}">Open</button>`;
      cards.push(sect(`🔖 Selling (${sl.n})`, [k ? kRow(kic("box"), "Claims And Holds", esc(sl.sum), "", open("", "Open Claims And Holds"), sl.ended ? "late" : "") : `<div class="iso-row"><span class="nm">Claims And Holds<small>${esc(sl.sum)}</small></span>${open("", "Open Claims And Holds")}</div>`,
        ...sl.rows.map((x) => (k ? kRow(kic("box"), esc(x.title), esc(x.sub), "", open(x.line, `Open Claims On ${x.line}`), x.late ? "late" : "warn") : `<div class="iso-row"><span class="nm">${esc(x.title)}<small>${esc(x.sub)}</small></span>${open(x.line, `Open Claims On ${x.line}`)}</div>`))].join(""))); }
    const sup = card._supplies ? card._supplies().filter((x) => card._supLow(x) || card._supExp(x)) : [];
    if (sup.length) cards.push(sect(`🧺 Supplies (${sup.length})`, sup.map((x) => k ? kRow(kic("box"), esc(x.summary), card._supLow(x) ? "Running Low" : "Expiring Soon", "", `<button class="go k-btn sec" data-supedit="${esc(x.uid)}">Edit</button>`, "warn")
      : `<div class="iso-row"><span class="nm">${esc(x.summary)}<small>${card._supLow(x) ? "Running Low" : "Expiring Soon"}</small></span><button class="go" data-supedit="${esc(x.uid)}">Edit</button></div>`).join("")));
    let next = [];
    try { next = card.dueSchedule(8).slice(1).filter((d) => d.named.length); } catch (e) { next = []; }
    // (trip days: the sitter's, except for colonies left off the sheet)
    const tr = R ? R.trip() : null;
    if (tr) { const sk = R.skipped ? R.skipped() : new Set(); next = next.map((d) => (d.date < tr.from || d.date > tr.to ? d : { ...d, named: (d.items || []).some((it) => sk.has(it.bin)) ? (() => { const by = {}; d.items.filter((it) => sk.has(it.bin)).forEach((it) => { (by[it.kind] = by[it.kind] || []).push(it.bin); }); return Object.entries(by).map(([k, v]) => `${k}: ${v.join(", ")}`); })() : [] })).filter((d) => d.named.length); }
    const room = R && c.live.length ? R.todayHtml(card) : { top: "", bottom: "" };
    const wbHtml = (wb ? R.welcomeHtml(card, wb, dueCount(card, c)) : "") + (R && R.gapHtml && !away ? R.gapHtml() : "");
    // (Going Away? under the list: Away Mode without opening the Pet Sitter Sheet)
    const goAway = R && R.awaySheet && !away && c.live.length ? `<div class="iso-btns iso-goaway"><button class="k-btn text iso-btn" data-app="away">✈️ Going Away?</button></div>` : "";
    const nextHtml = !next.length ? "" : k ? kSect("Coming Up", next.slice(0, 7).map((d) => kRow(kic("today"), esc(ARC.prettyShort ? ARC.prettyShort(d.date) : d.date), esc(d.named.map(plainNamed).join(" · ")), "")).join(""))
      : `<div class="iso-card"><h2>🗓️ Coming Up</h2>${next.slice(0, 7).map((d) => `<div class="iso-row"><span class="nm"><b>${esc(ARC.prettyShort ? ARC.prettyShort(d.date) : d.date)}</b><small>${esc(d.named.map(plainNamed).join(" · "))}</small></span></div>`).join("")}</div>`;
    const body = !c.live.length
      ? emptyHtml("📅", "Nothing Due Yet", "Once you add a colony, what needs misting, feeding and topping up shows here each day.", `<div class="iso-btns"><button class="k-btn pri iso-btn gold" id="addbtn">🌱 Add Your First Colony</button></div>`)
      : wbHtml + room.top + (T ? T.remindHtml(rd.p.total - rd.p.done) + (rd.p.total || cards.length ? T.viewSwitchHtml() + T.progressHtml(rd.p) : "") : "") + (cards.length ? cards.join("") : wbHtml ? "" : emptyHtml("🌿", "All Caught Up", "Every colony is tended. Nice work.", K() ? `<button class="k-btn pri iso-btn" id="isofab2">${kic("plus", 20)}Log Something</button>` : "")) + nextHtml + goAway + room.bottom;
    // (with the shared kit: Search as on the other tabs, and Tend All keeps its words: a lone drop wouldn't say what it does)
    // (Log All Due: every job due on the round and each such bin's Looks Fine, in one save; off only while it saves or when
    // nothing is due. It took the place of Tend All, which misted only and then went grey with Protein still due)
    const allN = T ? T.dueList(card, c, mine).n : mist.length, busyAll = st(card).tendingAll || st(card).isoMany;
    return bar(card, "Today", W.APPKIT ? `<button class="ib" id="searchbtn" aria-label="Search">🔍</button>${c.live.length ? `<button class="k-btn sec" id="tendall" ${busyAll || !allN ? "disabled" : ""}${allN ? ` aria-label="${esc(`Log All Due: ${allN} ${allN === 1 ? "Job" : "Jobs"}`)}"` : ""}>${busyAll ? "Saving…" : T ? `Log All Due${allN ? ` (${allN})` : ""}` : "Tend All"}</button>` : ""}`
      : c.live.length ? `<button class="ib" id="tendall" ${st(card).tendingAll || !mist.length ? "disabled" : ""}>${st(card).tendingAll ? "Saving…" : "💧 Tend All"}</button>` : "")
      + `<div class="iso-wrap">${samplesBar()}${body}</div>`; // (no + Log on Today: it is for checking off, and + Log covered its last row)
  }

  function logPage(card, c) {
    const s = st(card);
    const all = c.parsed.filter((p) => p.kind !== "week" && p.kind !== "week-legacy")
      .sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0) || y.item._idx - x.item._idx);
    const n = Math.max(30, +s.isoLogN || 30);
    const Kt = K();
    // (with the shared kit: Corkbark's room-wide Log: filter chips, then the entries under day headings, each a kit row in one
    // card per day: its icon, "Colony · What" over the details, then 📷, Edit and Delete as quiet round buttons)
    const evOf = (p) => String(p.event || (p.item && p.item._d && p.item._d.event) || "");
    const chips = Kt ? LOGF.filter(([, , re]) => !re || all.some((p) => re.test(evOf(p)))) : [];
    const lf = chips.some(([k]) => k === s.isoLogF) ? s.isoLogF : "all", lre = (LOGF.find(([k]) => k === lf) || [])[2];
    const shown = lre ? all.filter((p) => lre.test(evOf(p))) : all;
    const list = shown.slice(0, n).map((p) => p.item);
    const cam = (h) => h.replace(/<button class="phbtn"([^>]*)>📷<\/button>/g, (m, at) => `<button class="phbtn k-ibtn"${at}>${Kt.icon("camera", 20)}</button>`);
    const kitBody = () => {
      const days = [];
      for (const p of shown.slice(0, n)) { const d = dayWord(p.date || ""); const g = days[days.length - 1]; if (g && g.d === d) g.items.push(p); else days.push({ d, items: [p] }); }
      return `${chips.length > 2 ? `<div class="iso-chips k-chips" role="group" aria-label="Show">${chips.map(([k, w]) => `<button class="k-chip${k === lf ? " on" : ""}" data-isologf="${k}" aria-pressed="${k === lf}">${w}</button>`).join("")}</div>` : ""}`
        + days.map((g) => `<h2 class="k-sect">${esc(g.d)}</h2><div class="k-group iso-log">${g.items.map((p) => Kt.logRow(cam(card._logList(I_LOG, [p.item], [])), kic(evIcon(evOf(p))))).join("")}</div>`).join("")
        + (shown.length > n ? `<button class="k-btn sec iso-btn wide" id="isologmore">Show More (${shown.length - n} Older)</button>` : "");
    };
    const body = all.length
      ? Kt ? kitBody() : `<div class="iso-card">${card._logList(I_LOG, list, [])}${all.length > n ? `<button class="k-btn sec iso-btn wide" id="isologmore">Show More (${all.length - n} Older)</button>` : ""}</div>`
      : emptyHtml("📝", "Nothing Logged Yet", "Misting, feeding, counts, splits, sales and problems you log show here, newest first.", c.live.length ? `<div class="iso-btns"><button class="k-btn sec iso-btn" id="isofab2">📝 Log Something</button></div>` : `<div class="iso-btns"><button class="k-btn pri iso-btn gold" id="addbtn">🌱 Add Your First Colony</button></div>`);
    // (with the shared kit: + Log floats over the Log as on Colonies and in the other two apps, no header ➕ beside Search)
    return bar(card, "Log", `<button class="ib" id="searchbtn" aria-label="Search">🔍</button>${c.live.length && !K() ? `<button class="ib" id="isofab3" aria-label="Log Something">➕</button>` : ""}`) + `<div class="iso-wrap">${body}</div>` + logFab(card, c);
  }

  // the shared app kit's Money (lib/appkit.js, step 9): ← Month →, In / Spent / Net with the change from last month,
  // Purchase and Sale Or Trade, the month's Latest, See All Money (the card's own Money, every entry), then the chart (a
  // month's bars pick it) and the Breakdown by category
  function moneyKit(card, c) {
    const Kt = K(), MK = Kt.money, s = st(card), m = c.money || { sales: [], spends: [] }, has = m.sales.length || m.spends.length;
    const today = ARC.todayStr ? ARC.todayStr() : isoDay(new Date());
    const ym = /^\d{4}-\d{2}$/.test(s.isoMoneyYm || "") ? s.isoMoneyYm : today.slice(0, 7), M0 = ARC.MONEY;
    const pd = (d) => (d ? (ARC.prettyShort ? ARC.prettyShort(d) : d) : "");
    const E = [];
    for (const e of m.sales) {
      E.push({ date: e.date, amt: +e.price || 0, in: true, trade: !!e.isTrade, cat: e.cat || "Isopods", title: e.what || (e.noTank ? "General" : e.entity) || "Sale", sub: [pd(e.date), e.isTrade ? "Traded" : "Sold", e.buyer || ""].filter(Boolean).join(" · "), sk: +e.sortKey || 0 });
      const fee = M0 && M0.feeOf ? M0.feeOf(e) : 0; if (fee) E.push({ date: e.date, amt: fee, in: false, cat: "Fees", fee: true });
    }
    for (const e of m.spends) E.push({ date: e.date, amt: +e.price || 0, in: false, ...(e.refund ? { refund: true } : {}), cat: e.cat || "Supplies", title: e.what || (e.noTank ? "General" : e.entity) || "Purchase", sub: [pd(e.date), e.cat || "Purchase", e.what && !e.noTank ? e.entity : "", e.seller || ""].filter(Boolean).join(" · "), sk: +e.sortKey || 0 });
    const mine = E.filter((e) => !e.fee && String(e.date || "").slice(0, 7) === ym).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.sk - a.sk).slice(0, 4);
    const btns = `<div class="k-btns"><button class="k-btn sec" id="buyopen">${kic("receipt", 20)}Purchase</button><button class="k-btn sec" id="saleopen">${kic("cash", 20)}Sale Or Trade</button></div>`;
    const latest = has ? `<h2 class="k-sect">Latest</h2><div class="k-group">${mine.length ? MK.latest(mine) : `<div class="k-row"><span class="k-row-main"><span class="k-row-sub">Nothing Logged In ${esc(MK.label(ym))}</span></span></div>`}</div><button class="k-more" id="moneyopen2">See All Money ›</button>` : emptyHtml("💰", "No Money Logged Yet", "Log what you buy (cultures, supplies, food) and what you sell or trade, and the totals for the month and year show here.", `<button class="k-btn pri" id="buyfirst">${kic("receipt", 20)}Purchase</button>`);
    const chart = has ? `<h2 class="k-sect">${esc(ym.slice(0, 4))}</h2>${MK.chart(E, ym, today)}<h2 class="k-sect">Breakdown</h2>${MK.breakdown(E, ym)}` : "";
    return bar(card, "Money", `<button class="ib" id="searchbtn" aria-label="Search">🔍</button>`) + `<div class="iso-wrap iso-money">${MK.nav(ym, today, E)}${MK.tiles(E, ym, today)}${btns}${latest}${chart}${X() ? X().moneyRowHtml(card, c) : ""}</div>` + logFab(card, c); // (+ Log on Money too, as the approved draft and the other two apps)
  }
  function money(card, c) {
    if (K()) return moneyKit(card, c);
    const m = c.money || { sales: [], spends: [] };
    const has = m.sales.length || m.spends.length;
    const recent = [...m.sales.map((e) => ({ ...e, _in: true })), ...m.spends].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || (+b.sortKey || 0) - (+a.sortKey || 0) || ((b.item && b.item._idx) || 0) - ((a.item && a.item._idx) || 0)).slice(0, 8);
    const fm = ARC.fmtMoney || ((v) => `$${(+v || 0).toFixed(2)}`);
    const body = `${card._moneyTileHtml({ sales: m.sales, spends: m.spends, slim: false })}
      <div class="iso-btns" style="margin:12px 0"><button class="k-btn sec iso-btn" id="buyopen">🧾 Purchase</button><button class="k-btn sec iso-btn" id="saleopen">💵 Sale Or Trade</button></div>
      ${has ? `<div class="iso-card"><h2>Latest</h2>${recent.map((e) => `<div class="iso-row"><span class="nm">${esc(e.what || (e.noTank ? "General" : e.entity) || "Entry")}<small>${esc([e.date ? (ARC.prettyShort ? ARC.prettyShort(e.date) : e.date) : "", e.what && !e.noTank ? e.entity : "", e.buyer || e.seller || "", e.isTrade ? "Trade" : ""].filter(Boolean).join(" · "))}</small></span><b class="${e._in ? "pos" : "neg"}">${e.isTrade && !(+e.price) ? "" : e._in ? "+" : "−"}${esc(e.isTrade && !(+e.price) ? "Trade" : fm(+e.price || 0))}</b></div>`).join("")}<button class="k-btn sec iso-btn wide" id="moneyopen2">See All Money ›</button></div>`
        : emptyHtml("💰", "No Money Logged Yet", "Log what you buy (cultures, supplies, food) and what you sell or trade, and the totals for the month and year show here.")}`;
    return bar(card, "Money", "") + `<div class="iso-wrap">${body}${X() ? X().moneyRowHtml(card, c) : ""}</div>`;
  }

  function more(card, c) {
    const A = app(), info = (A && A.info && A.info()) || {};
    // (with the shared kit: kit rows in kit groups under kit headings; the emoji stay as the row icons)
    const k = !!K();
    const row = k ? (attrs, icon, title, sub = "") => `<button class="iso-row k-row" ${attrs}><span class="k-row-av" aria-hidden="true">${icon}</span><span class="nm k-row-main"><span class="k-row-t">${esc(title)}</span>${sub ? `<span class="k-row-sub">${esc(sub)}</span>` : ""}</span><span class="chev k-chev" aria-hidden="true">${kic("chev", 20)}</span></button>`
      : (attrs, icon, title, sub = "") => `<button class="iso-row" ${attrs}><span aria-hidden="true">${icon}</span><span class="nm">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</span><span class="chev" aria-hidden="true">›</span></button>`;
    // a group: an optional heading, then its rows in one card
    const grp = (title, rows) => (k ? `${title ? `<h2 class="k-sect">${esc(title)}</h2>` : ""}<div class="k-group iso-mgrp">${rows}</div>` : `<div class="iso-card iso-more">${title ? `<h2>${esc(title)}</h2>` : ""}${rows}</div>`);
    const sup = card._supplyState ? card._supplyState() : { n: 0 };
    // (before the first colony of your own the Pro row talks no limits: value first; it stays for restoring a purchase)
    const pro = info.pro ? "" : k ? `<div class="k-group iso-mgrp iso-pro">${row('data-app="pro"', "⭐", info.proName || "Pro", A && !info.realColonies && !info.samples ? "Restore a purchase or see what Pro adds" : info.limitText || "")}</div>` : `<div class="iso-card iso-more iso-pro">${row('data-app="pro"', "⭐", info.proName || "Pro", A && !info.realColonies && !info.samples ? "Restore a purchase or see what Pro adds" : info.limitText || "")}</div>`;
    return bar(card, "More", "") + `<div class="iso-wrap">
      ${pro}
      ${k ? `<h2 class="k-sect">Supplies</h2><div class="iso-card iso-sup">` : `<div class="iso-card"><h2>🧺 Supplies</h2>`}${sup.n ? card._suppliesHtml() : `<div class="muted">Keep leaf litter, substrate, moss, calcium and food here, with a low mark.</div>`}${sup.n ? "" : `<div class="iso-btns"><button class="k-btn sec iso-btn" id="supadd">➕ Add Supply</button></div>`}</div>
      ${grp(k ? "Your Room" : "", `${ARC.ISOGUIDE ? row('id="guideopen"', "📖", "Species Guide", ARC.ISOGUIDE.count() ? `Care for ${ARC.ISOGUIDE.count()} species and morphs` : "Care for popular species and morphs") : ""}${A ? `${row('data-app="reminders"', "🔔", "Daily Reminder", info.reminders || "")}${A.maint ? row('data-app="maint"', "🗓️", "Maintenance Days", info.maint || "Off") : ""}${W.IsoRoom && W.IsoRoom.awayLine ? row('data-app="away"', k ? kic("today", 22) : "✈️", "Away Mode", W.IsoRoom.awayLine()) : ""}` : ""}${A && W.IsoSitter ? row('data-app="sitter"', "🧾", "Pet Sitter Sheet", "Feeding days, checks and contacts for whoever looks after your colonies, and Away Dates") : ""}`)}
      ${/*@test*/A && A.linkHtml ? A.linkHtml() : /*@end-test*/""}
      ${k ? `<h2 class="k-sect">Your Data</h2><div class="k-group iso-mgrp">` : `<div class="iso-card iso-more"><h2>Your Data</h2>`}
        ${row('id="exportopen"', "⬇️", "Export", "CSV of colonies, log and money, or a full backup")}
        ${A ? row('data-app="backup"', "💾", "Save A Backup File", "Everything on this phone, in one file") : ""}
        ${A ? row('data-app="restore"', "📂", "Restore From A Backup", "Replaces what's on this phone") : ""}
        ${A ? row('data-app="import"', "📥", "Import From A Spreadsheet", "Add colonies from a CSV or Excel list") : ""}
        ${A && info.autoBackup ? row('data-app="autobackup"', "🗓️", "Automatic Backup", info.autoBackup) : ""}
        ${A && info.cloud ? row('data-app="cloud"', "☁️", "Cloud Backup", info.cloud) : ""}
        ${A ? row('data-app="storage"', "📱", "Phone Data", info.counts || "") : ""}
        ${ARC.photoTL ? `<div class="muted small" id="isophsize" style="padding:6px 4px 2px" aria-live="polite"></div>` : ""}
        ${A && info.lastImport ? row('data-app="undoimport"', "↩️", "Undo Last Import", `Removes the ${info.lastImport.replace(/,.*/, "")} it added (${info.lastImport.replace(/^[^,]*,\s*/, "")}), until your next import`) : ""}
        ${A && info.parked ? row('data-app="bringback"', "♻️", `Bring Back All ${info.parked}`, "Colonies kept in Archived at the free limit") : ""}
        ${A && info.restoredAt ? row('data-app="undorestore"', "↩️", "Undo Last Restore", `Puts back what was here before the restore on ${new Date(info.restoredAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`) : ""}
      </div>
      ${k ? `<h2 class="k-sect">Help</h2><div class="k-group iso-mgrp">` : `<div class="iso-card iso-more"><h2>Help</h2>`}
        ${A ? row('data-app="feedback"', "✉️", "Send Feedback", "Ideas, questions or something that went wrong") : ""}
        ${A ? row('data-app="shareapp"', "📤", `Share ${((W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter").replace(/ Test$/, "")}`, "Send It To A Friend") : ""}
        ${A ? row('data-app="privacy"', "🔒", "Privacy", "No account, no tracking: your data stays on this phone") : ""}
        ${A && W.AppUpdate ? row('data-app="whatsnew"', "✨", "What's New", "Notes for recent versions") : ""}
      </div>
      ${k ? `<h2 class="k-sect">More From One More Tank Studio</h2><div class="k-group iso-mgrp">
        <button class="iso-row k-row" id="isosiphon"><img class="ico k-row-av" src="icon-siphon.png" alt=""><span class="nm k-row-main"><span class="k-row-t">Siphon</span><span class="k-row-sub">Aquarium keeper: tanks, water tests and livestock</span></span><span class="iso-vh">, ${iosApp() ? "In" : "On"} ${storeName()}</span><span class="chev k-chev" aria-hidden="true">${kic("chev", 20)}</span></button>
        <button class="iso-row k-row" id="isocorkbark"><img class="ico k-row-av" src="icon-corkbark.png" alt=""><span class="nm k-row-main"><span class="k-row-t">Corkbark</span><span class="k-row-sub">Reptile keeper: feeding, sheds and weights</span></span><span class="iso-vh">, ${iosApp() ? "In" : "On"} ${storeName()}</span><span class="chev k-chev" aria-hidden="true">${kic("chev", 20)}</span></button>
      </div>` : `<div class="iso-card iso-more"><h2>More From One More Tank Studio</h2>
        <button class="iso-row" id="isosiphon"><img class="ico" src="icon-siphon.png" alt=""><span class="nm">Siphon<small>Aquarium keeper: tanks, water tests and livestock</small></span><span class="iso-vh">, ${iosApp() ? "In" : "On"} ${storeName()}</span><span class="chev" aria-hidden="true">›</span></button>
        <button class="iso-row" id="isocorkbark"><img class="ico" src="icon-corkbark.png" alt=""><span class="nm">Corkbark<small>Reptile keeper: feeding, sheds and weights</small></span><span class="iso-vh">, ${iosApp() ? "In" : "On"} ${storeName()}</span><span class="chev" aria-hidden="true">›</span></button>
      </div>`}
      <div class="iso-ver" id="isover">${esc(info.version || "")}</div>
    </div>`;
  }

  function logSheet(card, c) {
    return `<div class="overlay iso-sheet" id="isosheetov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="isosheett"><div class="mhead"><div class="mtitle" id="isosheett" tabindex="-1" role="heading" aria-level="2">What Happened?</div><button class="x" id="isosheetx" aria-label="Close">✕</button></div>
      <div class="muted" style="margin:2px 0 8px">Pick a colony to mist, feed, count, split or note something.</div>
      <div class="iso-chips">${c.live.map((b) => `<button data-open="${esc(b.summary)}">${esc(b.summary)}</button>`).join("")}</div>
      <div class="iso-btns" style="margin-top:14px"><button class="k-btn sec iso-btn" id="isobuy">🧾 Purchase</button><button class="k-btn sec iso-btn" id="isosale">💵 Sale Or Trade</button><button class="k-btn sec iso-btn" id="isotend" ${st(card).tendingAll ? "disabled" : ""}>💧 Tend All</button><button class="k-btn sec iso-btn" id="isoadd">🌱 Add Species</button><button class="k-btn sec iso-btn" data-isotool="cull">🧮 Cull Or Sell Out</button><button class="k-btn sec iso-btn" data-isotool="split">✂️ Split Into New Bins</button></div>
    </div></div>`;
  }

  const TD = () => (K() && ARC.ISOTEND ? ARC.ISOTEND : null); // (the Tending Round, the Log sheet, Count Estimate: isotend.js)
  function page(card, c) {
    const s = st(card), t = tab(card);
    // (the popup's scroll before this draw: the card puts back #ov's scrollTop before bind() makes #ov the kit's scrolling
    // .k-scrim, so it landed at 0 and every tap on a colony's page (Archive, an Arrival Checklist step) jumped to the top)
    try { const ov0 = card.shadowRoot && card.shadowRoot.getElementById("ov"), m0 = ov0 && ov0.querySelector(":scope > .modal"); card.__isoSc = ov0 ? { vk: card._lastView, tab: s.isoDtab, a: ov0.scrollTop || 0, b: (m0 && m0.scrollTop) || 0 } : null; } catch (e) { card.__isoSc = null; }
    const fn = { colonies, today, log: logPage, money, more }[t];
    if (app() && W.IsoRoom && W.IsoRoom.seen) { try { W.IsoRoom.seen(); } catch (e) { /* no storage */ } } // (the gap offer: isoroom.js)
    let html;
    try { html = fn(card, c); } catch (e) { html = bar(card, (W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter", "") + `<div class="iso-wrap">${emptyHtml("⚠️", "Can't Show This Page", String((e && e.message) || e))}</div>`; }
    // the Log sheet only when the card has nothing open itself
    // (with the kit: Siphon's Log sheet, isotend.js, which can sit over a colony's page; + Log there opens it for that colony)
    if (TD() && s.isoSheet && (s.isoTool || s.isoChart || s.isoLbl)) s.isoSheet = false;
    const sheet = TD() ? (s.isoSheet && !s.modal && !s.editing && c.live.length ? TD().sheetHtml(card, c) : "") + TD().overlays(card, c) : s.isoSheet && !s.open && !s.modal && c.live.length ? logSheet(card, c) : "";
    // a breeder tool (isobreed.js), likewise only when the card has nothing open
    const tool = s.isoTool && !s.open && !s.modal && B() ? B().sheetHtml(card, c) : "";
    if (s.isoTool && (s.open || s.modal)) s.isoTool = null;
    // a chart sheet (isocharts.js): Room Over Time, Breeder Money, Share Colony
    const chart = s.isoChart && !s.open && !s.modal && X() ? X().sheetHtml(card, c) : "";
    if (s.isoChart && (s.open || s.modal)) s.isoChart = null;
    // Bin Labels (isolabel.js), likewise
    const lbl = s.isoLbl && !s.open && !s.modal && ARC.ISOLABEL ? ARC.ISOLABEL.sheetHtml(card) : "";
    if (s.isoLbl && (s.open || s.modal)) s.isoLbl = null;
    // + Log on a colony's page too (the approved draft, as Siphon's tank and Corkbark's animal): it goes to the page's own Log form
    // (not on the page's History tab: its own form is there, and the button covered that tab's Edit and Delete)
    const ob = s.open && !s.modal && !s.editing && !s.jobFor && !s.isoTool && !s.isoSheet && K() ? c.live.find((b) => b.summary === s.open) : null;
    const dfab = ob ? `<button class="iso-fab k-fab k-dfab" id="isodfab"${s.isoDtab === "log" && s.isoDtabFor === s.open ? " hidden" : ""} aria-label="Log Something For ${esc(ob.summary)}">${K().fab("Log")}</button>` : "";
    return `<div class="iso-app" data-page="${t}"${/id="isofab"/.test(html) ? " data-fab" : ""}>${html}</div>${nav(card, c)}${tool}${chart}${lbl}${dfab}${sheet}`;
  }

  // a tap that lands on the bottom bar right after a tap in a sheet or popup (a double tap on Save as it closes) is the same
  // tap, not a tab change: it would hide the save's toast and Undo, or drop what's typed
  const TAP_THROUGH_MS = 600;
  // (tests that tap faster than a person set W.__isoTapGuardMs; test1042 checks the guard itself)
  function tappedThrough(card) { const at = Math.max(card._isoSheetTapAt || 0, W.__isoSheetTapAt || 0); return Date.now() - at < (W.__isoTapGuardMs != null ? W.__isoTapGuardMs : TAP_THROUGH_MS); }
  // something typed in the card's open popup (a note, a count): leaving by a tab says Discarded Changes, as ✕ does
  function ovTyped(card) {
    const ov = card.shadowRoot.getElementById("ov"); if (!ov) return false;
    return [...ov.querySelectorAll("input, textarea")].some((el) => !["date", "checkbox", "radio", "hidden", "file"].includes(el.type) && el.value.trim() !== "" && el.value !== el.defaultValue);
  }
  function go(card, t) {
    const s = st(card);
    const lost = (!!s.editLog && editTyped(card)) || ovTyped(card);
    if (!s.editLog && card._cancelOk) card._cancelOk(); // (an edit left open says "Discarded Changes", as closing it does)
    const lostTool = !!(s.isoTool && B() && B().typed(card));
    Object.assign(s, { tab: t, isoSheet: false, isoTool: null, isoChart: null, isoChShare: null, isoChFrom: null, isoLbl: null, isoBulk: null, isoSplit: null, isoCull: null, isoSort: false, isoRacks: false, isoRackT: null, isoEst: null, open: null, modal: null, editing: null, editLog: null, confirmDel: null });
    card._render();
    try { W.scrollTo(0, 0); } catch (e) { /* jsdom */ }
    if (app() && app().tabChanged) app().tabChanged(t);
    if (lost || lostTool) card._toast("Discarded Changes");
  }

  // Screen readers: no heading level skipped (axe heading-order). The card's shared parts are written for the dashboard
  // (section headings level 4 under a level-3 group); on a phone page or popup they sit right under a level-2 title. In
  // page order, each heading drawn with role="heading" becomes one level under the nearest heading above it that was
  // written higher (real <h1>…<h6> without aria-level are left as they are). Siphon does the same with ARC.APP.headLevels. Test: test1931.
  function headLevels(root) {
    if (!root || !root.querySelectorAll) return;
    const stack = []; // [written level, level now]
    root.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]').forEach((h) => {
      if (h.closest("[hidden]")) return;
      // (an <hN> with an aria-level, the Photo Timeline's, is moved like the others)
      const tag = !h.hasAttribute("aria-level") && /^H([1-6])$/.exec(h.tagName), L = tag ? +tag[1] : Math.max(1, Math.min(6, +h.getAttribute("aria-level") || 2));
      while (stack.length && stack[stack.length - 1][0] >= L) stack.pop();
      const n = tag ? L : Math.min(L, (stack.length ? stack[stack.length - 1][1] : 0) + 1);
      if (!tag && h.getAttribute("aria-level") !== String(n)) h.setAttribute("aria-level", String(n));
      stack.push([L, n]);
    });
  }

  // (R11: at big text the tab labels shrink together until the widest fits, the kit's fitNav as Siphon and Corkbark run it,
  // and the bar's title shrinks to its room (down to 60%) rather than ending in "…"; again on a resize)
  let fitCard = null;
  function fitBar(card) {
    const r = card.shadowRoot; if (!r) return;
    if (W.APPKIT && W.APPKIT.fitNav) W.APPKIT.fitNav(r.querySelector(".iso-nav.k-nav"));
    const h = r.querySelector(".iso-bar h1");
    if (h) { h.style.fontSize = ""; const room = h.clientWidth, need = h.scrollWidth; if (room > 0 && need > room) { const px = parseFloat(W.getComputedStyle(h).fontSize) || 0; if (px) h.style.fontSize = `${(Math.max(0.6, Math.floor((room / need) * 100) / 100) * px).toFixed(1)}px`; } }
    if (!fitCard) W.addEventListener("resize", () => { if (fitCard && fitCard.isConnected) fitBar(fitCard); });
    fitCard = card;
  }
  function bind(card) {
    const r = card.shadowRoot, s = st(card);
    headLevels(r);
    // (Today's header button, the card's #tendall, is Log All Due in the app: every due job, not misting only)
    if (!card.__isoTendAll && TD()) { const own = card._tendAll; card._tendAll = function () { return TD() ? TD().tendAll(card) : own.call(card); }; card.__isoTendAll = true; }
    // the shared app kit (lib/appkit.js): the card's own popups get its 48px pills (primary / alt = secondary); the class is
    // added after the draw, so the popup markup (the dashboard card's) stays as it is
    if (W.APPKIT) r.querySelectorAll(".overlay button.primary").forEach((b) => b.classList.add("k-btn", b.classList.contains("alt") ? "sec" : "pri"));
    if (W.APPKIT) kitSheets(card, r, s);
    // (the same popup drawn again keeps its place)
    { const sc = card.__isoSc; card.__isoSc = null; const ov = r.getElementById("ov");
      if (sc && ov && (sc.a || sc.b) && sc.vk === card._lastView && sc.tab === s.isoDtab) { try { if (sc.a) ov.scrollTop = sc.a; const m = ov.querySelector(":scope > .modal"); if (m && sc.b) m.scrollTop = sc.b; } catch (e) { /* jsdom */ } } }
    if (W.APPKIT && W.APPKIT.kitify) W.APPKIT.kitify(r); // (the look audit: every heading and button the kit's)
    fitBar(card);
    if (W.APPKIT && W.APPKIT.rowIcons) { if (tab(card) === "more" && !s.open) W.APPKIT.rowIcons(r.querySelector(".iso-app")); if (s.isoTool === "tools") r.querySelectorAll(".overlay").forEach((o) => W.APPKIT.rowIcons(o)); } // (More's and Colony Tools' rows: the kit's line icons, as Siphon's)
    if (ARC.photoTL && r.getElementById("isophsize")) ARC.photoTL.sizeNote(r.getElementById("isophsize")); // (Photo Timeline: what the photos add to a backup)
    // a colony opened from the Log sheet closes the sheet
    if (s.open && s.isoSheet && !TD()) s.isoSheet = false;
    r.querySelectorAll("[data-tab]").forEach((el) => el.addEventListener("click", () => { if (el.closest(".iso-nav") && tappedThrough(card)) return; go(card, el.dataset.tab); }));
    // (once per card: taps in any popup or sheet are noted for the tap-through guard above)
    // A tap on the page (not in a popup) right after one that closed a sheet or moved a row (Save, 💧, Done) is that same
    // double tap: it's stopped, so it can't open the colony that slid under the finger or change tab.
    if (!card._isoTapWatch) {
      card._isoTapWatch = true;
      r.addEventListener("click", (e) => {
        const t = e.target; if (!t || !t.closest) return;
        const inSheet = !!t.closest(".overlay, .modal") && !t.closest(".iso-nav");
        if (!inSheet && !r.querySelector(".overlay") && tappedThrough(card)) { e.stopPropagation(); e.preventDefault(); return; }
        if (inSheet || t.closest("[data-tend], [data-qlog], [data-jobdo]")) card._isoSheetTapAt = Date.now();
      }, true);
    }
    // Split's Into box starts on ➕ New Bin (it started on another colony, so a typed new name was ignored); a choice is kept
    const fsp = r.getElementById("fsplit");
    if (fsp) {
      const want = s.isoFsplit && s.isoFsplit.bin === s.open ? s.isoFsplit.v : "\u0001new";
      if ([...fsp.options].some((o) => o.value === want)) fsp.value = want;
      fsp.addEventListener("change", () => { s.isoFsplit = { bin: s.open, v: fsp.value }; });
      r.getElementById("fsplitnew")?.addEventListener("input", (e) => { if (e.target.value.trim()) { fsp.value = "\u0001new"; s.isoFsplit = { bin: s.open, v: fsp.value }; } });
    }
    const openSheet = () => { s.isoSheet = true; card._render(); setTimeout(() => r.getElementById("isosheett")?.focus(), 30); };
    ["isofab", "isofab2", "isofab3"].forEach((id) => r.getElementById(id)?.addEventListener("click", openSheet));
    if (TD()) r.getElementById("isodfab")?.addEventListener("click", () => { s.ltPick = s.open; s.ltMulti = false; openSheet(); });
    else r.getElementById("isodfab")?.addEventListener("click", () => { const m = r.querySelector("#ov > .modal.k-detail"); if (m) kitTab(m, s, "log"); const ev = r.querySelector("#ov #ev"); if (!ev) return; try { ev.scrollIntoView({ block: "center", behavior: window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } catch (e) { ev.scrollIntoView(); } ev.focus({ preventScroll: true }); });
    const closeSheet = () => { s.isoSheet = false; card._render(); };
    r.getElementById("isosheetx")?.addEventListener("click", closeSheet);
    r.getElementById("isosheetov")?.addEventListener("click", (e) => { if (e.target.id === "isosheetov") closeSheet(); });
    // Purchase / Sale / Tend All / Add from the sheet: the card's own forms (the same state its header buttons set)
    const shut = { isoSheet: false, open: null, editing: null, editLog: null, confirmDel: null };
    r.getElementById("buyfirst")?.addEventListener("click", () => r.getElementById("buyopen")?.click()); // (an empty Money's Log A Purchase: the page's own Purchase)
    r.getElementById("isobuy")?.addEventListener("click", () => { Object.assign(s, shut, { modal: "buy", bcat: null, bfor: card._soleFor(), bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false }); card._render(); });
    r.getElementById("isosale")?.addEventListener("click", () => { Object.assign(s, shut, { modal: "sale", saleType: "Sold", saleFor: card._soleFor(), saleCat: null, saleWhat: null }); card._render(); });
    r.getElementById("isoadd")?.addEventListener("click", () => { Object.assign(s, shut, { modal: "add" }); card._render(); setTimeout(() => r.getElementById("newname")?.focus(), 50); });
    r.getElementById("isotend")?.addEventListener("click", card._once("tendall", () => { s.isoSheet = false; return card._tendAll(); }));
    r.getElementById("isologmore")?.addEventListener("click", () => { s.isoLogN = Math.max(30, +s.isoLogN || 30) + 30; card._render(); });
    r.getElementById("moneyopen2")?.addEventListener("click", () => { Object.assign(s, { modal: "money", open: null, editing: null, editLog: null, confirmDel: null }, card._moneyOpenState ? card._moneyOpenState() : {}); card._render(); });
    // Today's Done buttons: a second tap within a moment of one is the same double tap (the list moves up under the finger,
    // so it would land on the next colony's Done and log that one too)
    const doneGuard = (fn) => (e) => { const now = Date.now(); if (now - (card._isoDoneAt || 0) < (W.__isoTapGuardMs != null ? W.__isoTapGuardMs : 900)) return; card._isoDoneAt = now; return fn(e); };
    r.querySelectorAll("[data-tend]").forEach((el) => el.addEventListener("click", doneGuard(card._once(`q:${el.dataset.tend}:Misted & Fed`, () => card._tendBin(el.dataset.tend, true)))));
    r.querySelectorAll("[data-jobdo]").forEach((el) => el.addEventListener("click", doneGuard(card._once(`jobdone|${el.dataset.jobdo}`, () => { const b = card._model().bins.find((x) => x.summary === el.dataset.bin && !x._d.archived); return b && card._jobDone ? card._jobDone(b, el.dataset.jobdo) : false; }))));
    r.querySelectorAll("[data-qlog]").forEach((el) => el.addEventListener("click", doneGuard(card._once(`q:${el.dataset.bin}:${el.dataset.qlog}`, () => (card._quickLog ? card._quickLog(el.dataset.bin, el.dataset.qlog) : card._logVia("isopod_log", { species: el.dataset.bin, event: el.dataset.qlog }, el.dataset.bin, I_LOG))))));
    // breeder tools (isobreed.js): from Colonies' ⋯, the Log sheet and the first-run card
    r.querySelectorAll("[data-isotool]").forEach((el) => { if (!el.closest("#isotoolov") && el.dataset.isotool && B()) el.addEventListener("click", () => B().open(card, el.dataset.isotool)); });
    if (B()) B().bind(card);
    if (TD()) TD().bind(card);
    if (ARC.ISOSELL) ARC.ISOSELL.bind(card); // (Buyer Book, sale details, Available List; the colony's ⏳ Waiting chip)
    if (X()) X().bind(card);
    if (ARC.ISOLABEL) ARC.ISOLABEL.bind(card); // (🏷️ Label in a colony's footer, and the label sheet)
    r.querySelectorAll("[data-isofilter]").forEach((el) => el.addEventListener("click", () => { s.isoFilter = el.dataset.isofilter; card._render(); }));
    r.querySelectorAll(".iso-money [data-kmonth]").forEach((el) => el.addEventListener("click", () => {
      if (el.disabled) return; const nav = !!el.closest(".k-month"), lab = el.getAttribute("aria-label");
      s.isoMoneyYm = el.dataset.kmonth; card._render();
      if (nav) r.querySelector(`.iso-money .k-month [aria-label="${lab}"]`)?.focus();
    }));
    r.querySelectorAll(".iso-app [data-kview]").forEach((el) => el.addEventListener("click", () => {
      s.isoView = el.dataset.kview === "cards" ? "tiles" : "list";
      let ok = true; try { W.localStorage.setItem("isopod/view", s.isoView); } catch (e) { ok = false; }
      card._render(); r.querySelector(`.iso-app [data-kview="${el.dataset.kview}"]`)?.focus();
      card._toast(ok ? `✅ Showing Colonies As ${s.isoView === "list" ? "A List" : "Photo Cards"}` : "⚠️ Couldn't Keep That Choice On This Phone");
    }));
    r.querySelectorAll("[data-isologf]").forEach((el) => el.addEventListener("click", () => { s.isoLogF = el.dataset.isologf; s.isoLogN = 0; card._render(); r.querySelector(`[data-isologf="${el.dataset.isologf}"]`)?.focus(); }));
    // More From One More Tank Studio
    const sister = (name, play, ios0) => () => {
      const ios = iosApp();
      try { (W.__openUrl || ((u) => { W.open(u, "_blank", "noopener"); }))(ios ? ios0 : play); card._toast(`Opening ${name} ${ios ? "In" : "On"} ${storeName()}…`); }
      catch (e) { card._toast(`⚠️ Couldn't Open ${storeName()}: ${(e && e.message) || e}`); }
    };
    r.getElementById("isosiphon")?.addEventListener("click", sister("Siphon", SIPHON_URL, SIPHON_IOS_URL));
    r.getElementById("isocorkbark")?.addEventListener("click", sister("Corkbark", CORKBARK_URL, CORKBARK_IOS_URL));
    r.querySelectorAll("[data-app]").forEach((el) => el.addEventListener("click", () => { const A = app(); if (A && A.action) A.action(el.dataset.app, card); }));
    // a tap on the first-colony card's buttons puts it away (once per phone)
    r.querySelectorAll(".iso-hint [data-tend], .iso-hint [data-open]").forEach((el) => el.addEventListener("click", () => { const A = app(); if (A && A.action) A.action("hintseen", card); }));
    // a colony's popup: 🧾 Sitter Sheet in its footer (beside Edit and Photo) opens the sheet with only that colony picked
    // (added here, in the app only: the dashboard's popup is drawn by the card as it always was)
    const foot = s.open && !s.modal && !s.editing && W.IsoSitter ? r.querySelector("#ov .foot") : null;
    if (foot && !r.getElementById("binsitter")) {
      const bin = (card._model().bins || []).find((x) => x.summary === s.open);
      if (bin && !(bin._d && bin._d.archived)) {
        const btn = document.createElement("button"); btn.className = "link"; btn.id = "binsitter"; btn.type = "button"; btn.textContent = "🧾 Sitter Sheet";
        btn.setAttribute("aria-label", `Pet Sitter Sheet: ${bin.summary}`);
        foot.insertBefore(btn, foot.querySelector("#archbtn"));
        btn.addEventListener("click", () => W.IsoSitter.open({ only: W.IsoSitter.idOf(bin) }));
      }
    }
    // the build line: tapped 7 times it tells the app (the owner-only Home Assistant link, when the app has one)
    /*@test*/
    const ver = r.getElementById("isover");
    if (ver) ver.addEventListener("click", () => { const A0 = app(); if (A0 && A0.linkTap && A0.linkTap()) return; s.isoVerTaps = (s.isoVerTaps || 0) + 1; if (s.isoVerTaps >= 7) { s.isoVerTaps = 0; const A = app(); if (A && A.action) A.action("owner", card); } });
    /*@end-test*/
  }

  // the shared app kit's sheets (lib/appkit.js .k-scrim / .k-sheet / .k-full), added after the draw so the card's popup markup
  // (the dashboard's) stays as it is: Add A Colony and Edit Bin full screen, every other popup a bottom sheet; the head's title
  // and ×; Cancel + the primary pill as a sticky footer (Add A Colony gets a Cancel beside Add, as its × does)
  function kitSheets(card, r, s) {
    const Kt = K();
    r.querySelectorAll(".overlay").forEach((ov) => {
      const m = ov.querySelector(":scope > .modal"); if (!m) return;
      const detail = ov.id === "ov" && !!s.open && !s.modal && !s.editing && !!m.querySelector(":scope > .quick, :scope > .foot");
      const full = ov.id === "ov" && (s.modal === "add" || s.modal === "search" || !!s.editing || detail); // (Search: the kit's full-height sheet in all three apps)
      ov.classList.add("k-scrim"); m.classList.add(full ? "k-full" : "k-sheet"); ov.classList.toggle("k-dpage", detail);
      if (detail) { kitDetail(card, r, s, m); return; }
      if (ov.id === "ov" && s.editing && !s.modal) kitFormSections(Kt, s, m);
      const h = m.querySelector(":scope > .mhead"); if (!h) return;
      h.classList.add("k-sheet-head");
      const t = h.querySelector(".mtitle"); if (t) t.classList.add("k-sheet-title");
      // (the sheet's own ✕: Money's head also has the ⚙ Money Settings button, class "x mgear", which became a second ✕)
      const x = h.querySelector("#close") || h.querySelector(".x:not(.mgear)"); if (x && !x.classList.contains("k-x")) { x.classList.add("k-x"); x.innerHTML = Kt.icon("close"); }
      const gear = h.querySelector(".x.mgear"); if (gear && !gear.classList.contains("k-x")) { gear.classList.add("k-x"); gear.innerHTML = Kt.icon("gear"); } // (the kit's round icon button, with its line gear)
      const save = m.querySelector("#edsave, #addgo, #bsave, #ssave, #jbsave");
      let foot = save && save.parentElement !== m ? save.parentElement : null;
      if (save && !foot) { foot = document.createElement("div"); foot.className = "row2"; save.before(foot); foot.appendChild(save); }
      if (save && save.id === "addgo" && foot && !foot.querySelector("#addcancel")) {
        const c = document.createElement("button"); c.type = "button"; c.id = "addcancel"; c.className = "primary alt k-btn sec"; c.textContent = "Cancel";
        c.addEventListener("click", () => r.getElementById("close")?.click()); foot.insertBefore(c, save); save.classList.remove("wide");
      }
      if (foot && foot.querySelectorAll("button").length >= 2 && foot.querySelectorAll("button").length <= 3) foot.classList.add("k-sheet-foot");
      // Search with no results: the kit's empty state, with Clear Search (step 11)
      const none = [...m.querySelectorAll(":scope > .muted")].find((e) => /^Nothing Found For /.test(e.textContent));
      if (none) {
        const q = none.textContent.replace(/^Nothing Found For /, ""), box = document.createElement("div");
        box.innerHTML = Kt.empty({ pic: Kt.icon("search", 36), title: "No Matches", text: `Nothing matches ${esc(q)}. Try fewer words or another name.`, acts: `<button class="k-btn pri" type="button" data-ksqclear="1">Clear Search</button>`, tag: "div" });
        none.replaceWith(box.firstElementChild);
        m.querySelector("[data-ksqclear]").addEventListener("click", () => { const i = r.getElementById("sq"); if (!i) return; i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); i.focus(); });
      }
    });
  }
  // Edit Bin with the shared kit: Siphon's form sections (Basics, Bin, Care Schedule, Care Targets), each a card that opens
  // and closes on its heading (what's open is kept while the app runs: s.isoFsec); a short form (Add A Colony) stays flat
  function kitFormSections(Kt, s, m) {
    if (!Kt.fsect || m.querySelector("details.k-fsect") || m.querySelectorAll("input, select, textarea").length <= 8) return;
    s.isoFsec = s.isoFsec || {};
    const keep = (k, open) => { s.isoFsec[k] = open; }, isOpen = (k) => s.isoFsec[k] !== false;
    const groups = [{ key: "basics", title: "Basics", nodes: [] }]; let g = groups[0];
    for (const el of [...m.children]) {
      if (el.matches(".mhead, .k-sheet-head, .k-sheet-foot, style") || el.querySelector("#edsave, #bsave")) continue;
      if (el.classList.contains("sect")) { const t = (el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : el.textContent).trim(); g = { key: /target/i.test(t) ? "targets" : /schedule/i.test(t) ? "schedule" : `s${groups.length}`, head: el, nodes: [] }; groups.push(g); continue; }
      if (g.key === "basics" && (el.matches("label.chk") || /quarantine/i.test(el.textContent)) ) { g = { key: "bin", title: "Bin", nodes: [] }; groups.push(g); }
      g.nodes.push(el);
    }
    for (const x of groups) {
      if (!x.nodes.length && !x.head) continue;
      const d = Kt.fsect(x.head ? [x.head, ...x.nodes] : x.nodes, { key: x.key, title: x.title || "", open: isOpen(x.key), onToggle: keep });
      if (d && x.head) { const sm = d.querySelector(":scope > summary"); sm.appendChild(x.head); x.head.classList.remove("k-sect"); } // (the heading, with its small note, is the section's summary)
    }
  }
  // a colony's page with the shared app kit (step 10): the card's popup (the dashboard's markup) becomes the kit's detail page
  // after the draw, as Siphon's tank and Corkbark's animal: the bar (← back, the name, Share Colony and Edit as round icon
  // buttons), a hero (its photo wide above, else its emoji; the name, the species and count, the status line), the quick
  // buttons as one row of pills, the sections as kit headings and groups of key / value rows, the footer's links as pills
  // a quick pill's leading emoji (the card's markup: "💧 Misted + Fed") becomes the kit's line icon, as Siphon's and Corkbark's
  const PILL_IC = { "💧": "drop", "🍤": "food", "🦴": "bone", "💵": "cash", "📷": "camera", "📝": "note", "🔢": "list", "✂️": "split" };
  function pillIcon(Kt, bt) {
    const t = bt.firstChild; if (!t || t.nodeType !== 3) return;
    const em = Object.keys(PILL_IC).find((e) => t.textContent.trimStart().startsWith(e)); if (!em) return;
    t.textContent = t.textContent.trimStart().slice(em.length).trimStart();
    const sp = document.createElement("span"); sp.className = "qi"; sp.setAttribute("aria-hidden", "true"); sp.innerHTML = Kt.icon(PILL_IC[em], 20); bt.prepend(sp);
  }
  function kitDetail(card, r, s, m) {
    const Kt = K(); if (!Kt || m.dataset.kdetail === s.open) return;
    m.dataset.kdetail = s.open; m.classList.add("k-detail");
    // (R11: the card has already put focus back on the control that had it (a checklist step, the Misted + Fed pill); the
    // tiles and tabs below move nodes, which drops it, so it goes back once they're done)
    const fo = r.activeElement;
    const h = m.querySelector(":scope > .mhead");
    if (h) {
      h.classList.add("k-sheet-head", "k-dhead");
      const t = h.querySelector(".mtitle"); if (t) { t.classList.add("k-sheet-title"); t.textContent = s.open; }
      const x = h.querySelector(".x"); if (x) { x.classList.add("k-x"); x.innerHTML = Kt.icon("back"); x.setAttribute("aria-label", "Back"); }
      const proxy = (sel, icon, label) => { const src = m.querySelector(sel); if (!src) return; const b = document.createElement("button"); b.type = "button"; b.className = "k-hbtn"; b.setAttribute("aria-label", label); b.innerHTML = Kt.icon(icon); b.addEventListener("click", () => src.click()); h.appendChild(b); };
      const share = [...m.querySelectorAll("button")].find((b) => /Share Colony/.test(b.textContent));
      if (share) { if (!share.id) share.dataset.kshare = "1"; proxy(share.id ? `#${share.id}` : "[data-kshare]", "share", `Share ${s.open}`); }
      proxy("#editbtn", "edit", `Edit ${s.open}`);
    }
    const b = (card._model().bins || []).find((x) => x.summary === s.open);
    let x = { emo: "🪲", stat: "", lv: "", n: null };
    if (b) { try { const wb = weekBounds(); x = kBin(card, b, wb[0], wb[1]); } catch (e) { /* the popup still works without the hero's words */ } }
    const sub0 = m.querySelector(":scope > .msub"), sub = [sub0 ? sub0.textContent.trim() : "", x.n != null ? `~${x.n.toLocaleString("en-US")}` : ""].filter(Boolean).join(" · ");
    if (sub0) sub0.hidden = true;
    const hero = document.createElement("div");
    hero.innerHTML = Kt.hero({ av: esc(x.emo), title: esc(s.open), sub: esc(sub), status: esc(x.hst || x.stat), lv: x.lv || (x.stat ? "ok" : ""), tag: "div", attrs: 'aria-hidden="true"' });
    const hEl = hero.firstElementChild;
    const ph = m.querySelector(".phthumb.phbanner");
    if (h) h.after(hEl); else m.prepend(hEl);
    if (ph) { ph.classList.add("k-hero-ph"); hEl.before(ph); }
    m.querySelectorAll(":scope > .quick").forEach((q) => { q.classList.add("k-pills"); q.setAttribute("role", "group"); q.setAttribute("aria-label", "Log Something"); q.querySelectorAll(":scope > button").forEach((bt) => { bt.classList.add("k-pill"); bt.classList.remove("on"); pillIcon(Kt, bt); }); hEl.after(q); });
    m.querySelectorAll(".sect").forEach((e) => { if (!e.closest(".k-group")) e.classList.add("k-sect"); });
    // (each run of key / value rows: one kit group)
    m.querySelectorAll(".kv").forEach((kv) => {
      if (kv.closest(".k-group") && !kv.parentElement.dataset.krun) return;
      const prev = kv.previousElementSibling;
      if (prev && prev.dataset.krun) { prev.appendChild(kv); kv.classList.add("k-kv"); return; }
      const g = document.createElement("div"); g.className = "k-group"; g.dataset.krun = "1"; kv.before(g); g.appendChild(kv); kv.classList.add("k-kv");
    });
    const foot = m.querySelector(":scope > .foot");
    if (foot) { foot.classList.add("k-dfoot"); foot.querySelectorAll(":scope > button").forEach((bt) => bt.classList.add("k-btn", "sec")); }
    // (each fact once: with a Count tile, the hero's line doesn't say the count again)
    if ((kitTiles(Kt, m, b, card, s) || []).includes("Count") && x.n != null) { const hs = hEl.querySelector(".k-hero-sub"), rest = sub0 ? sub0.textContent.trim() : ""; if (hs) { if (rest) hs.textContent = rest; else hs.remove(); } }
    kitTabs(card, s, m);
    if (TD() && b) TD().detail(card, m, b);
    if (fo && fo !== r.activeElement && fo.isConnected && !fo.closest("[hidden]")) { try { fo.focus({ preventScroll: true }); } catch (e) { /* no focus here */ } }
  }
  // the colony page's status tiles (the kit's .k-tiles, as Siphon's tank page and Corkbark's animal page): Misted + Fed,
  // Protein, Calcium (springtails: Litter / Substrate) and Count, read from the card's own Status rows, which stay in the
  // page hidden (the facts they show) above the rest of the rows
  const TILE_IC = { "Misted + Fed": "drop", Protein: "food", Calcium: "bone", "Litter / Substrate": "leaf", Count: "isopod" };
  // (each tile is a button, R12: Misted + Fed does what its pill does (saved at once, with Undo); Protein, Calcium, Litter /
  // Substrate and Count open the Log tab on that entry's form, its first box ready; nothing else is logged by the tap)
  const TILE_EV = { Protein: "Protein", Calcium: "Calcium", "Litter / Substrate": "Litter / Substrate Top-Up", Count: "Count Update" };
  function tileTap(card, s, k) {
    const r = card.shadowRoot;
    if (k === "Misted + Fed") { const q = r.querySelector('#ov [data-q="Misted & Fed"]'); if (q && !q.disabled) q.click(); return; }
    const ev = TILE_EV[k]; if (!ev) return;
    s.ev = ev; s.isoDtab = "log"; card._skipIds = /^(qty|fnote)$/; card._render();
    const m = r.querySelector("#ov > .modal.k-detail"); if (m) kitTab(m, s, "log");
    const f = r.querySelector("#ov #qty") || r.querySelector("#ov #ffood") || r.querySelector("#ov #ev"); if (!f) return;
    try { (r.querySelector("#ov #ev") || f).scrollIntoView({ block: "center" }); } catch (e) { /* no scroll */ }
    try { f.focus({ preventScroll: true }); } catch (e) { /* no focus */ }
  }
  function kitTiles(Kt, m, b, card, s) {
    if (m.querySelector(":scope > .k-tiles")) return;
    const g = m.querySelector(".k-group"); if (!g || !Kt.tiles) return;
    const rows = [...g.querySelectorAll(":scope > .kv")], by = {};
    rows.forEach((kv) => { const k = kv.firstElementChild && kv.firstElementChild.textContent.trim(); if (k && TILE_IC[k] && !by[k]) by[k] = kv; });
    const spring = b && (b._d || {}).kind === "springtail";
    const keys = (spring ? ["Misted + Fed", "Litter / Substrate", "Count"] : ["Misted + Fed", "Protein", "Calcium", "Count"]).filter((k) => by[k]);
    if (keys.length < 2) return;
    const list = keys.map((k) => {
      const v = by[k].children[1], big = v && v.querySelector(".duebig"), sm = v && v.querySelector(".muted"), mancae = rows.find((r) => /^Mancae Seen$/.test((r.firstElementChild || {}).textContent || ""));
      let val = (big ? big.textContent : v ? v.textContent : "").trim(), lv = big ? (big.classList.contains("neg") ? "late" : big.classList.contains("bad") ? "warn" : "") : "";
      if (/^✅\s*/.test(val)) { val = val.replace(/^✅\s*/, ""); lv = "ok"; }
      val = val.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "") || val;
      const sub = sm ? sm.textContent.trim() : k === "Count" && mancae ? `Mancae Seen ${mancae.children[1].textContent.trim()}` : "";
      if (!sm && k === "Count" && mancae) { mancae.hidden = true; mancae.classList.add("k-intile"); g.appendChild(mancae); } // (each fact once: the Count tile says it)
      by[k].hidden = true; by[k].classList.add("k-intile"); g.appendChild(by[k]); // (to the end: the first row shown starts the group, no line above it)
      const act = b && !(b._d || {}).archived && card ? (k === "Misted + Fed" ? (m.querySelector('[data-q="Misted & Fed"]') ? "Log Misted + Fed" : "") : TILE_EV[k] && [...m.querySelectorAll("#ev option")].some((o) => o.value === TILE_EV[k]) ? `Log ${TILE_EV[k]}` : "") : "";
      return { icon: TILE_IC[k], label: esc(k), value: esc(val), sub: esc(sub), lv, ...(act ? { act: esc(act), attrs: `data-ktile="${esc(k)}"` } : {}) };
    });
    const box = document.createElement("div"); box.innerHTML = Kt.tiles(list);
    const head = g.previousElementSibling && g.previousElementSibling.classList.contains("sect") ? g.previousElementSibling : g;
    const tl = box.firstElementChild; head.before(tl);
    tl.querySelectorAll("[data-ktile]").forEach((t) => t.addEventListener("click", () => tileTap(card, s, t.dataset.ktile)));
    return keys;
  }
  // the colony page's underline tabs (the kit's .k-tabs, as Siphon's and Corkbark's): the card's sections, all kept, each
  // under one tab by its heading; the tab is remembered while the colony is open (s.isoDtab), + Log opens Log
  const DTABS = [["overview", "Overview"], ["growth", "Growth"], ["log", "History"], ["photos", "Photos"], ["details", "Details"]];
  const SECT_TAB = { Status: "overview", Jobs: "overview", "Weekly Tending": "overview", "Colony Size": "growth", "Photo Timeline": "photos", "Log Something": "log", Recent: "log", "Species Guide": "details", "Care Card": "details" };
  function kitTabs(card, s, m) {
    if (s.isoDtabFor !== s.open) { s.isoDtabFor = s.open; s.isoDtab = "overview"; }
    if (m.querySelector(":scope > .k-tabs")) return;
    const after = m.querySelector(":scope > .k-pills") || m.querySelector(":scope > .k-hero"); if (!after) return;
    const panels = {}, mk = (k) => { const p = document.createElement("div"); p.className = "k-dpanel"; p.setAttribute("role", "tabpanel"); p.id = `kdp-${k}`; p.setAttribute("aria-labelledby", `kdt-${k}`); p.dataset.kdp = k; return (panels[k] = p); };
    DTABS.forEach(([k]) => mk(k));
    let cur = "overview";
    for (const el of [...m.children]) {
      if (el === after || el.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING) continue; // (the bar, hero and pills stay above the tabs)
      if (el.tagName === "STYLE") continue;
      if (el.classList.contains("sect")) { const t = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim() || el.textContent.trim(); const hit = Object.keys(SECT_TAB).find((h) => t.startsWith(h)); cur = hit ? SECT_TAB[hit] : "overview"; }
      if (el.tagName === "DETAILS" || el.classList.contains("foot")) cur = "details";
      panels[cur].appendChild(el);
    }
    const used = DTABS.filter(([k]) => panels[k].children.length);
    if (!used.some(([k]) => k === s.isoDtab)) s.isoDtab = "overview";
    const bar = document.createElement("div"); bar.className = "k-tabs"; bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "Colony Sections");
    bar.innerHTML = used.map(([k, t]) => `<button type="button" role="tab" id="kdt-${k}" data-kdtab="${k}" aria-controls="kdp-${k}" aria-selected="${k === s.isoDtab}" tabindex="${k === s.isoDtab ? 0 : -1}">${t}</button>`).join("");
    after.after(bar);
    // the tabs stay just under the bar while the page scrolls: the bar's real height, taller when big text wraps the name
    // (night sim Dec 31 2026: at 2x text Overview and Growth slid under a two-line bar; as Siphon's tank page does: test6173)
    const hd = m.querySelector(":scope > .k-dhead");
    if (hd) { const put = () => { if (hd.offsetHeight) m.style.setProperty("--k-tbh", hd.offsetHeight + "px"); }; put(); if (typeof ResizeObserver === "function") new ResizeObserver(put).observe(hd); }
    let at = bar; used.forEach(([k]) => { const p = panels[k]; p.hidden = k !== s.isoDtab; at.after(p); at = p; });
    const det = panels.details.querySelector("details"); if (det) det.open = true; // (under its own tab, Details & Notes shows open)
    bar.addEventListener("click", (e) => { const t = e.target.closest("[data-kdtab]"); if (t) kitTab(m, s, t.dataset.kdtab); });
    bar.addEventListener("keydown", (e) => { if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return; const bs = [...bar.children], i = bs.findIndex((x) => x.dataset.kdtab === s.isoDtab), n = bs[(i + (e.key === "ArrowRight" ? 1 : bs.length - 1)) % bs.length]; kitTab(m, s, n.dataset.kdtab); n.focus(); e.preventDefault(); });
  }
  function kitTab(m, s, k) {
    s.isoDtab = k;
    m.querySelectorAll(":scope > .k-tabs > [data-kdtab]").forEach((b) => { const on = b.dataset.kdtab === k; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    m.querySelectorAll(":scope > .k-dpanel").forEach((p) => { p.hidden = p.dataset.kdp !== k; });
    const f = m.getRootNode && m.getRootNode().getElementById ? m.getRootNode().getElementById("isodfab") : null; if (f) f.hidden = k === "log"; // (+ Log: not over History's own form)
  }
  // an entry edited in the Log tab (not in a popup, so the card's own check doesn't see it): leaving it says so if anything typed is dropped
  function editTyped(card) {
    const box = card.shadowRoot.querySelector(".logedit");
    return !!box && [...box.querySelectorAll("input, textarea, select")].some((el) => (el.type === "checkbox" ? el.checked !== el.defaultChecked : el.tagName === "SELECT" ? [...el.options].some((o) => o.selected !== o.defaultSelected) : el.value !== el.defaultValue));
  }
  function dropEdit(card) { if (editTyped(card)) card._toast("Discarded Changes"); }
  // Android Back: the Log sheet, then any other page back to Colonies. true when it did something.
  function back(card) {
    const s = st(card);
    if (TD() && TD().back(card)) return true;
    if (s.isoSheet) { s.isoSheet = false; card._render(); return true; }
    // a chart sheet: closed (Share Colony goes back to its colony)
    if (s.isoChart && X()) { X().close(card); return true; }
    if (s.isoLbl && ARC.ISOLABEL) { ARC.ISOLABEL.close(card); return true; }
    // a selling sheet (isosell.js): the sheet under it, then the Sales Log or the colony it came from
    if (s.isoTool && ARC.ISOSELL && ARC.ISOSELL.back(card)) return true;
    // a breeder tool: back to Colony Tools from one of its forms, then closed
    if (s.isoTool) { const lost = B() && B().typed(card); s.isoTool = s.isoTool !== "tools" && s.isoToolFrom === "tools" ? "tools" : null; s.isoBulk = s.isoSplit = s.isoCull = null; card._render(); if (lost) card._toast("Discarded Changes"); return true; }
    // an entry being edited in a list: Back closes the edit (saying so if something typed is dropped), not the page
    if (s.editLog && !s.open && !s.modal) { dropEdit(card); s.editLog = null; card._render(); return true; }
    if (!s.open && !s.modal && tab(card) !== "colonies") { go(card, "colonies"); return true; }
    return false;
  }

  ARC.ISOAPP = { icon: (n, size) => kic(n, size), get css() { return css + (TD() ? TD().css : "") + (X() ? X().css : "") + (ARC.ISOLABEL ? ARC.ISOLABEL.css : "") + (ARC.ISOSELL ? ARC.ISOSELL.css : ""); }, page, bind, back, go, TABS, headLevels };
})();
