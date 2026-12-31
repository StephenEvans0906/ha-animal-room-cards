// Siphon app layout (Redesign B): what the Fish Room card draws when the app passes `layout: "app"`. The Home Assistant
// dashboard never sets it, so the dashboard card is drawn exactly as before (test510). This file is app only: the app
// loads card/applayout.js (copied by app/scripts/copy-card.js) before the card; it is not in the dashboard bundle.
// It holds: one line-icon set (24px grid, 1.8 stroke) that replaces emoji in the app's chrome (emoji typed by the user
// stay), the type scale, spacing and color tokens, and the HTML of the app's own screens: the top app bar, Today, the
// Tanks list with photo cards, the full-screen tank page with its tabs, the Log sheet and the overflow menus. The data
// behind them comes from the card (its model, widgetRows, dueSchedule) and every save goes through the card's own forms
// and _logVia, so nothing here has rules of its own.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  // the photo store a card draws from (the card's own _P: ARC.photos, or the dashboard's Home Assistant photos in dist/app-look.js)
  const PH = (card) => (card && card._P ? card._P() : W.ARC.photos);
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.APP) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- icons ----------
  const PATHS = {
    drop: '<path d="M12 3.2c3.6 4.3 6 7.7 6 10.6a6 6 0 0 1-12 0c0-2.9 2.4-6.3 6-10.6z"/>',
    // Top Off: a smaller drop with a plus (water added, not changed); drawn in its own color (.ktop)
    topoff: '<path d="M10 6.5c2.9 3.4 4.8 6.1 4.8 8.4a4.8 4.8 0 0 1-9.6 0c0-2.3 1.9-5 4.8-8.4z"/><path d="M18.5 3.5v6M15.5 6.5h6"/>',
    fish: '<path d="M4.5 12c2.4-3.7 6-5.2 9.6-4.4 2.5.6 4.4 2.2 5.6 4.4-1.2 2.2-3.1 3.8-5.6 4.4-3.6.8-7.2-.7-9.6-4.4z"/><path d="M4.5 12 2 9v6z"/><path d="M16.2 11.2v.1"/>',
    food: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 4.5c-.8 1 .8 1.8 0 3M13 4.5c-.8 1 .8 1.8 0 3"/>',
    flask: '<path d="M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3"/><path d="M7.2 15h9.6"/>',
    cycle: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
    scissors: '<circle cx="6" cy="6.5" r="2.8"/><circle cx="6" cy="17.5" r="2.8"/><path d="M8.2 8.3 20 19.5M8.2 15.7 20 4.5"/>',
    pill: '<path d="M10.6 3.9a5 5 0 0 1 7.1 7.1l-6.7 6.7a5 5 0 0 1-7.1-7.1z"/><path d="M7.2 7.3l7.1 7.1"/>',
    dropper: '<path d="M14.5 3.5l6 6M17.5 6.5l-9 9-3.5 1 1-3.5 9-9M10.5 9.5l4 4"/>',
    wrench: '<path d="M15 3.5a4.5 4.5 0 0 0-4.3 5.9L3.8 16.3a1.9 1.9 0 0 0 2.7 2.7l6.9-6.9A4.5 4.5 0 0 0 19.3 8l-2.6 2.6-2.4-.5-.5-2.4L16.4 5A4.5 4.5 0 0 0 15 3.5z"/>',
    leaf: '<path d="M5 19.5C5 11 10 5 20 4.5 20 14.5 14 19.5 5.5 19.5"/><path d="M5 19.5l8-8"/>',
    today: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/><path d="M8.5 14.5l2.2 2.2 4.6-4.6"/>',
    tank: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5c2.2 1 4 1 6 0s3.8-1 6 0 3.8 1 6 0"/><path d="M8 19v-3.5M12 19v-5M16 19v-2.5"/>',
    chart: '<path d="M3.5 17.5l5-5 4 3.5 7.5-8"/><path d="M3.5 20.5h17"/>',
    wallet: '<path d="M4 7.5h14.5a2.5 2.5 0 0 1 2.5 2.5v7.5a2.5 2.5 0 0 1-2.5 2.5H5.5A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4H17v3.5"/><path d="M16.5 13.8h1.5"/>',
    vmore: '<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    logplus: '<path d="M6 3.5h8.5l4 4V20.5H6z"/><path d="M12.2 10.5v6.5M9 13.75h6.4"/>',
    chev: '<path d="M9.5 6l6 6-6 6"/>',
    back: '<path d="M19.5 12h-15M10.5 6l-6 6 6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    newt: '<path d="M3 15c3 0 4-3 7-3 2 0 3 1 5 1l3-2c1.5-1 3.5 0 3.5 1.6S19.6 15 18 15c-2 0-3 1-5 2-3 1.5-6 1-8 0"/><path d="M8 13l-1.5-2.5M12 13.5l1 2.5M16 13l-1-2.5"/><circle cx="19" cy="12.3" r=".6"/>',
    camera: '<path d="M4 8.5h3l2-3h6l2 3h3V19H4z"/><circle cx="12" cy="13.3" r="3.3"/>',
    share: '<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M8.7 10.8l6.6-4M8.7 13.2l6.6 4"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 1.8H4.2z"/><path d="M10 21h4"/>',
    cloud: '<path d="M7 18.5a4.2 4.2 0 0 1-.6-8.4A6 6 0 0 1 18 9.6a4.5 4.5 0 0 1-.5 8.9z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    dollar: '<path d="M12 3v18M16.5 7.5C16.5 5.6 14.5 4.5 12 4.5S7.5 5.8 7.5 7.7c0 4.3 9 2.4 9 7 0 2-2 3.3-4.5 3.3s-4.5-1.2-4.5-3"/>',
    calc: '<rect x="5.5" y="3" width="13" height="18" rx="2.5"/><path d="M8.5 7.5h7"/><path d="M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" stroke-width="2.6"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    note: '<path d="M6 3.5h9l4 4V20.5H6z"/><path d="M14.5 3.5v4.5H19M9 12h7M9 16h5"/>',
    thermo: '<path d="M10 4.5a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5h.01"/>',
    trendDown: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>',
    trendUp: '<path d="M3 17l6-6 4 4 8-8"/><path d="M21 13V7h-6"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2-2.4 3.6M12 17h.01"/>',
    ruler: '<path d="M3.5 15.5l12-12 5 5-12 12z"/><path d="M7.5 11.5l2 2M10.5 8.5l2 2M13.5 5.5l2 2"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    sitter: '<path d="M8 4.5H6.5a1.5 1.5 0 0 0-1.5 1.5v13.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H16"/><path d="M9 3h6v3H9zM8.5 12l2 2 4.5-4.5M9 17.5h6"/>',
    journal: '<path d="M6 3.5h11a2 2 0 0 1 2 2v15H8a2 2 0 0 1-2-2z"/><path d="M6 18.5a2 2 0 0 1 2-2h11M10 8h5M10 11.5h5"/>',
    sparkle: '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/><path d="M18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    move: '<path d="M4 12h15M14 7l5 5-5 5"/>',
    archive: '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1"/><path d="M5 9v10.5h14V9M10 13h4"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    box: '<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>',
    bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
    health: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M8.5 12h2l1-2 1.5 4 1-2h1.5"/>',
    loss: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M12 7.4l-1.6 3.8 2.8 1.6-1.6 3.6"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    undo: '<path d="M9 7 4.5 11.5 9 16"/><path d="M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>',
    folder: '<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.5l2 2.5H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
    bug: '<rect x="7.5" y="8" width="9" height="12" rx="4.5"/><path d="M12 8v12M9.5 8a2.5 2.5 0 0 1 5 0M4 13h3.5M16.5 13H20M5 8.5l2.8 1.8M19 8.5l-2.8 1.8M5 18l2.8-1.8M19 18l-2.8-1.8"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    hash: '<path d="M9.5 4 8 20M16 4l-1.5 16M4.5 9h15M4 15h15"/>',
    // Add A Job (app/www/carejobs.js): the shared kit's clipboard, so a job looks the same in all three apps
    clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8h.01"/>',
    egg: '<path d="M12 3.5c3.6 0 6.5 5.4 6.5 9.6a6.5 6.5 0 0 1-13 0c0-4.2 2.9-9.6 6.5-9.6z"/>',
    shrimp: '<path d="M18.5 6.5c-4.5-2-10.5 0-12 5-1 3.5 1.5 7 5 7 2.5 0 4-1.5 4-3.5"/><path d="M15.5 15c-2 0-3-1.5-2.5-3 .5-2 3-2.5 4.5-1.5M6.5 11.5 3 10M7.5 9 5 6.5"/><path d="M15.5 15l2 3 2-.5"/>',
    pin: '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    cart: '<path d="M3.5 4.5h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.5-1.1l1.6-6.3H6.6"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="16.8" cy="19.5" r="1.3"/>',
    clip: '<rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9.5 4.5h5v3h-5z"/>',
  };
  // a decorative icon (screen readers skip it: the button's own words or aria-label say what it does)
  const ic = (n, s = 24, cls = "") => `<svg class="ic${n === "topoff" ? " ktop" : ""}${cls ? ` ${cls}` : ""}" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATHS[n] || PATHS.note}</svg>`;
  // the emoji the card's chrome uses, and the icon each becomes in the app
  const EMOJI = {
    "💧": "drop", "🚰": "topoff", "🍽️": "food", "🍽": "food", "📊": "flask", "🧽": "cycle", "✂️": "scissors", "💊": "pill", "🧪": "dropper", "📷": "camera", "📸": "share",
    "📖": "journal", "🧾": "receipt", "💵": "dollar", "🔍": "search", "🔎": "search", "🧮": "calc", "➕": "plus", "💰": "wallet", "⚙️": "tune", "⚙": "tune", "✏️": "edit",
    "🗄️": "archive", "♻️": "undo", "↪️": "move", "📈": "trendUp", "📉": "trendDown", "⚡": "bolt", "⚠️": "warn", "💡": "sparkle", "🩺": "health", "📦": "box",
    "🦐": "shrimp", "🐟": "fish", "🐠": "fish", "🌱": "leaf", "⬇️": "download", "🔔": "bell", "📋": "clip", "✅": "check", "▶️": "play", "🔢": "hash", "🗑️": "trash",
    "⭐": "star", "↩️": "undo", "☁️": "cloud", "📁": "folder", "📂": "folder", "📄": "note", "🐞": "bug", "✉️": "mail", "📤": "share", "🔒": "lock", "🔐": "lock",
    "🔄": "cycle", "🥚": "egg", "📝": "note", "🗺️": "pin", "🚫": "warn", "📐": "ruler", "🔁": "cycle", "🧮": "calc", "🛒": "cart", "🖼️": "download", "🖼": "download", "💾": "download", "🎉": "sparkle",
  };
  const EKEYS = Object.keys(EMOJI).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const ERE = new RegExp(`(<(?:button|summary|a|span|div|b|label)\\b[^>]*>\\s*)(${EKEYS.join("|")})\\uFE0F?\\s?`, "g");
  const ORE = new RegExp(`(<option\\b[^>]*>)(${EKEYS.join("|")})\\uFE0F?\\s?`, "g");
  // the card's own chrome: an emoji that starts a button, summary, badge or banner becomes its line icon, a ✕ close button
  // becomes the close icon, and option texts lose their emoji (a select can't show an icon). What the user typed in a
  // text box is left alone (textarea contents are skipped).
  // which opening tags hold the card's own words: buttons and summaries (but not those that show a name the user typed),
  // and badges, banners, headings and notes; never a <b>, a name or a title, which can start with the user's own emoji
  const USER = /\bdata-(open|logtank|trimpl|supopen|spinfo|thumb)=|class="[^"]*\b(tname|lsn|lsname|tpname|nm|t|s|supinfo|fc)\b/;
  const CHROME = /class="[^"]*\b(badge|banner|sect2?|insight|insights|rising|warnc|qbt|qwc|catline|elabel|rfl|cxti|mtitle|habl|habhd|fiti|pgline|nw)\b/;
  const chrome = (open) => { const tag = /^<(\w+)/.exec(open)[1]; if (USER.test(open)) return false; return tag === "button" || tag === "summary" || tag === "label" || CHROME.test(open) || /\bid="f_tdosedl"/.test(open); };
  // the shared app kit (apps/shared/appkit.js, when the app loads it): the card's primary buttons are its 48px pills
  // (primary / alt = secondary) and a log row's Edit / Delete its quiet round icon buttons
  // the card's one-line empty states (_onbEmpty: "No Equipment Yet. Add a filter…" and its buttons) as the kit's empty state
  // (a picture, the title, one line of help, the first button the primary pill, the others tonal); Search's No Matches too
  const EMPTY_IC = [[/Money|Purchase/, "receipt"], [/Supplies|Supply/, "box"], [/Equipment/, "wrench"], [/Plant/, "leaf"], [/Livestock/, "fish"], [/Water Test/, "flask"], [/Match/, "search"]];
  const kitEmpty = (part) => String(part)
    .replace(/<div class="muted" style="margin-top:12px">No Matches<\/div><div class="onbempty"><span>Try Fewer Words<\/span>/g, '<div class="onbempty"><span>No Matches. Try fewer words or another name.</span>')
    .replace(/<div class="onbempty"><span>([\s\S]*?)<\/span>([\s\S]*?)<\/div>/g, (m, line, btns) => {
      const i = line.indexOf(". "), title = i > 0 ? line.slice(0, i) : line.replace(/\.$/, ""), text = i > 0 ? line.slice(i + 2) : "";
      let n = 0;
      const acts = btns.replace(/<button\b([^>]*?)\bclass="([^"]*)"/g, (b, pre, cls) => `<button${pre}class="${n ? "k-btn sec" : "k-btn pri"} ${cls.replace(n++ ? /\b(k-btn|sec|pri|small)\b/g : /\b(k-btn|sec|pri|small|alt)\b/g, "").replace(/\s+/g, " ").trim()}"`).replace(/(<button\b[^>]*>)✕ /g, "$1").trim();
      return window.APPKIT.empty({ pic: ic((EMPTY_IC.find(([re]) => re.test(line)) || [0, "note"])[1], 36), title, text, acts, cls: "onbempty", tag: "div" });
    });
  const kitClasses = (part) => !window.APPKIT ? part : kitEmpty(window.APPKIT.lineBtns(part)
    .replace(/(<button\b[^>]*?\bclass=")primary( alt)?(?=[ "])/g, (m, a, alt) => `${a}k-btn ${alt ? "sec" : "pri"} primary${alt || ""}`)
    // Money as a tab: its popup's header is the kit's bar too (the mark, the title, no ring when focus moves to it)
    .replace(/(<div class="overlay apptab" id="ov"><div class="modal mmodal"[^>]*>)<div class="mhead"><div class="mtitle" id="mtitle"/, (m, a) => `${a}<div class="mhead k-bar">${MARK.replace('class="mark"', 'class="mark k-bar-logo"')}<div class="mtitle k-title" id="mtitle"`));
  function deEmoji(html) {
    return String(html).split(/(<textarea\b[^>]*>[\s\S]*?<\/textarea>)/).map((part, i) => (i % 2 ? part
      : kitClasses(part).replace(ORE, "$1").replace(ERE, (m, open, e) => (chrome(open) ? `${open}${ic(EMOJI[e] || EMOJI[e.replace(/\uFE0F/g, "")] || "note", 20, "ie")}` : m))
        .replace(/(<button\b[^>]*class="[^"]*\bx\b[^"]*"[^>]*>)✕(<\/button>)/g, `$1${ic("close", 24)}$2`))).join("");
  }
  // an element whose words were set after the page was drawn (its own tag counts, as in deEmoji): true when it changed
  function iconize(el) {
    const o = el.outerHTML, open = o.slice(0, o.indexOf(">") + 1), inner = el.innerHTML;
    // (an older WebView writes < and > inside attribute values as they are: never re-parse such markup, a name could hide a tag)
    if (/="[^"]*[<>]/.test(o)) return false;
    const d = deEmoji(open + inner);
    if (d === open + inner || !d.startsWith(open)) return false;
    el.innerHTML = d.slice(open.length); return true;
  }
  // a toast's leading emoji, for the app's snackbar: the icon name and the text without it
  function toastIcon(text) {
    const m = new RegExp(`^(${EKEYS.join("|")})\\uFE0F?\\s*`).exec(String(text || ""));
    return m ? { icon: EMOJI[m[1]] || "note", text: String(text).slice(m[0].length) } : { icon: "", text: String(text || "") };
  }

  // ---------- tokens and styles (inside the card's shadow root, app only) ----------
  const CSS = `
:host { --a-top: #7cc4f2; --a-bg: #0a181e; --a-s1: #10232a; --a-s2: #163038; --a-s3: #1d3b45; --a-line: rgba(147,174,181,.16); --a-tx: #e8eef0; --a-mu: #a3bbc1; --a-ac: #5fe0d0; --a-acc: rgba(95,224,208,.16); --a-on: #03272b; --a-warn: #f2b14c; --a-late: #ff8a7a; --a-ok: #5fd39b;
  --fs-d: 30px; --fs-t: 22px; --fs-h: 18px; --fs-b: 16px; --fs-l: 14px; --fs-c: 13px;
  --sp1: 4px; --sp2: 8px; --sp3: 12px; --sp4: 16px; --sp5: 24px; --sp6: 32px; --r1: 12px; --r2: 16px; --r3: 20px; --r4: 28px;
  --t-ink: var(--a-tx); --t-soft: var(--a-mu); --t-accent: var(--a-ac); --t-line: var(--a-line); --t-warn: var(--a-warn); --t-late: var(--a-late); --t-ok: var(--a-ok);
  --primary-text-color: var(--a-tx); --secondary-text-color: var(--a-mu); --card-background-color: var(--a-s1); --divider-color: var(--a-line);
  font-family: Roboto, system-ui, -apple-system, "Segoe UI", sans-serif; }
ha-card.app { background: var(--a-bg); border: 0; border-radius: 0; box-shadow: none; padding: 0 0 max(calc(var(--navh, 80px) + 96px + var(--ib)), var(--k-toastclear, 0px)); color: var(--a-tx); font-size: var(--fs-b); line-height: 1.45; min-height: 100vh; }
.ic { display: block; flex: none; }
.ie { display: inline-block; width: 1.15em; height: 1.15em; vertical-align: -0.2em; margin-right: .35em; }
button, select, input:not([type=checkbox]):not([type=radio]), summary { min-height: 48px; }
button { font-family: inherit; }
button.link, button.del, button.x, .phbtn, .infob, button.primary.small, button.link.small, .segb, .qb, .mtab, [data-msort] { min-height: 48px; min-width: 48px; }
.x { display: grid; place-items: center; padding: 0; width: 48px; height: 48px; border-radius: 24px; color: var(--a-tx) !important; }
.muted, .tsub, .kv span:first-child, .msub { color: var(--a-mu); }
/* the plain Due First line keeps the text color (the label rule above matched it too; R8) */ .kv span.duebig { color: inherit; }
.small { font-size: var(--fs-c); }
button:focus-visible, summary:focus-visible, [tabindex]:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--a-ac); outline-offset: 2px; }
/* a heading the app moves focus to (a popup's or page's title) shows no ring: the shared kit's rule (AUDIT.md item 15) */ .mtitle[tabindex="-1"]:focus, h1[tabindex="-1"]:focus, h2[tabindex="-1"]:focus, [role=heading][tabindex="-1"]:focus { outline: none; }
.sect { color: var(--a-tx); letter-spacing: 0; text-transform: none; font-size: var(--fs-l); font-weight: 600; margin: var(--sp5) 4px var(--sp2); }
.sect2 { color: var(--a-tx); border-bottom: 0; font-size: var(--fs-h); font-weight: 600; letter-spacing: 0; margin: var(--sp5) 0 var(--sp3); padding: 0 4px; }
.kv { border-bottom: 1px solid var(--a-line); padding: 12px 4px; }
.banner { background: rgba(242,177,76,.14); color: var(--a-warn); border-radius: var(--r1); padding: 12px 14px; display: flex; gap: 10px; align-items: flex-start; }
.banner[hidden] { display: none; } /* (display: flex above would show an empty hidden banner, e.g. Move Livestock's quarantine question) */
.badge { background: var(--a-s2); color: var(--a-mu); border-radius: 13px; padding: 3px 10px; font-size: var(--fs-c); }
.badge.warn { background: rgba(242,177,76,.12); color: var(--a-warn); }
button.primary { background: var(--a-ac); color: var(--a-on); border: 0; box-shadow: none; border-radius: 24px; font-weight: 600; padding: 0 var(--sp5); }
button.primary.alt { background: var(--a-s2); color: var(--a-tx); border: 0; }
button.link { color: var(--a-ac); }
select, input, textarea { background: var(--a-s1); border: 1px solid #5f818b; color: var(--a-tx); border-radius: var(--r1); font-size: var(--fs-b); }
@supports (-webkit-touch-callout: none) { input[type="date"] { -webkit-appearance: none; appearance: none; min-width: 0; max-width: 100%; } input[type="date"]::-webkit-date-and-time-value { text-align: left; } } /* (iPhone only: its date boxes are wider than the form) */
.qb { background: var(--a-s2); color: var(--a-tx); border: 0; border-radius: 24px; padding: 0 16px; font-weight: 500; }
.qb .ie, button.primary.alt .ie, .tchip .ie { color: var(--a-ac); }
.segb { background: none; color: var(--a-tx); border: 1px solid rgba(163,187,193,.4); border-radius: 12px; font-weight: 500; }
.segb.on, .seg .segb.on, .seg.wrap .segb.on { background: var(--a-acc) !important; color: var(--a-ac) !important; border-color: transparent !important; }
label.chk { min-height: 48px; display: flex; align-items: center; gap: 10px; }
label.chk input[type=checkbox] { width: 22px; height: 22px; margin: 0; accent-color: var(--a-ac); }
.tpanel .kv.lsrow > span:first-child, .tpanel .lsn { color: var(--a-tx); }
.tpanel .graph > summary { color: var(--a-mu); font-size: var(--fs-l); }
/* every popup is a full-screen page with a top app bar; a small one stays a dialog */
.overlay { padding: 0 var(--ir) 0 var(--il) !important; background: var(--a-bg) !important; backdrop-filter: none !important; align-items: stretch !important; }
.modal { max-width: none !important; width: 100%; min-height: 100%; align-self: flex-start; /* (not stretched to the window: it grows with its content, so its bottom padding comes after the last button) */ border: 0 !important; border-radius: 0 !important; box-shadow: none !important; background: var(--a-bg) !important; padding: 0 var(--sp4) calc(112px + var(--ib)) !important; box-sizing: border-box; }
.modal > .mhead { position: sticky; top: 0; z-index: 6; background: var(--a-bg); margin: 0 calc(-1 * var(--sp4)) var(--sp2); padding: var(--it) 4px 0 4px; min-height: 64px; gap: 4px; }
.modal > .mhead > .x { order: -1; }
.modal > .mhead .mtitle { font-size: var(--fs-t); font-weight: 600; color: var(--a-tx); } .modal > .mhead .mtitle.k-title, .modal > .mhead .mtitle.k-sheet-title { color: var(--k-title); } /* (a kit bar's or sheet's title in the accent, as in the other two apps) */
.overlay.adlg:has(> .modal.small) { background: rgba(0,0,0,.62) !important; align-items: center !important; padding: var(--sp4) !important; }
.adlg > .modal.small { min-height: 0; max-width: 420px !important; border-radius: var(--r4) !important; background: var(--a-s1) !important; padding: var(--sp5) !important; }
.adlg > .modal.small > .mhead { position: static; background: none; margin: 0 0 var(--sp2); padding: 0; min-height: 48px; }
.adlg > .modal.small > .mhead > .x { order: 2; }
.cxti .ie { margin: 0; width: 24px; height: 24px; }
/* Money as a tab: the page above the bottom bar, no close button */
/* the photo viewer and the welcome toast clear Android's real system bars too (MainActivity's insets) */
.phv { padding: var(--it) var(--ir) var(--ib) var(--il) !important; }
.onbceleb { top: calc(14px + var(--it)) !important; }
.overlay.apptab { bottom: var(--navh, 80px) !important; z-index: 990 !important; } /* (under the bottom bar, which always draws on top) */
.overlay.apptab #close { display: none; }
.overlay.apptab .modal > .mhead { padding-left: var(--sp4); }
.overlay.apptab .modal > .mhead.k-bar { min-height: calc(64px + var(--it)); padding-right: calc(8px + var(--ir)); } /* (the shared kit's bar: 64 + the status bar, as on the other tabs) */
.overlay.apptab .modal { padding-bottom: max(104px, calc(var(--k-toastclear, 0px) - var(--navh, 80px))) !important; } /* (the last row scrolls clear of + Add) */
/* Money's rows of tabs never cut a word: at large text they scroll sideways (audit: "Categ…") */
.msubtabs { overflow-x: auto; scrollbar-width: none; }
/* Group By (Category / Tank / Item / Who / Platform): separate chips that wrap onto a second row, never one cut at the edge */
.msubtabs.mseg { flex-wrap: wrap !important; overflow: visible !important; gap: 8px !important; border: 0 !important; border-radius: 0 !important; }
.msubtabs.mseg > .mchip { flex: 0 0 auto !important; min-width: max-content; overflow: visible !important; text-overflow: clip !important; white-space: nowrap; padding: 0 14px !important; min-height: 48px; font-size: var(--fs-l); border: 1px solid rgba(163,187,193,.4) !important; border-radius: 12px !important; }
/* top app bar */
.appbar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 4px; min-height: 64px; padding: var(--it) calc(4px + var(--ir)) 0 calc(var(--sp4) + var(--il)); background: var(--a-bg); }
.appbar h1 { flex: 1; margin: 0; font-size: var(--fs-t); font-weight: 600; min-width: 0; overflow-wrap: break-word; }
.appbar h1.brand { display: flex; align-items: center; gap: 10px; }
.appbar h1.brand .mark { width: 30px; height: 30px; flex: none; }
.appbar h1.brand .wm { font-weight: 700; letter-spacing: .01em; }
.vh { position: absolute !important; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.ib { width: 48px; height: 48px; min-width: 48px; display: grid; place-items: center; border-radius: 24px; background: none; border: 0; color: var(--a-tx); cursor: pointer; padding: 0; }
.ib:active { background: var(--a-s2); }
.lt { padding: 0 calc(var(--sp5) + var(--ir)) var(--sp2) calc(var(--sp5) + var(--il)); }
.lt .d { font-size: var(--fs-l); color: var(--a-mu); font-weight: 500; }
.lt.kdate { padding-top: var(--sp3); } /* (the shared kit's header: Today's date under it) */
.jnpgs button.link { min-height: 48px; } /* (the Tank Journal's ‹ Prev / Next ›: 48px tall in the app, as every other tap target; R11 finding 13) */
.lt h1 { margin: 2px 0 0; font-size: var(--fs-d); font-weight: 600; letter-spacing: -.4px; line-height: 1.15; }
.apage { max-width: 760px; margin: 0 auto; }
/* overflow menu */
.amenu-back { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 1003; background: transparent; border: 0; min-height: 0; }
.amenu { position: fixed; top: calc(56px + var(--it)); right: 8px; z-index: 1004; min-width: 220px; max-width: calc(100vw - 16px); background: var(--a-s2); border-radius: var(--r1); box-shadow: 0 8px 28px rgba(0,0,0,.5); padding: 8px 0; display: flex; flex-direction: column; max-height: calc(100vh - 72px - var(--it)); overflow-y: auto; }
.amenu > button, .amenu > .phbtn { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 48px; padding: 0 20px; background: none; border: 0; color: var(--a-tx); font: inherit; font-size: var(--fs-b); text-align: left; cursor: pointer; border-radius: 0; }
.amenu > button .ic { color: var(--a-mu); }
.amenu > button.danger, .amenu > button.danger .ic { color: var(--a-late); }
/* Today */
.prog { margin: var(--sp2) var(--sp5) var(--sp2); display: flex; align-items: center; gap: 12px; }
.prog .bar { flex: 1; height: 8px; border-radius: 4px; background: var(--a-s2); overflow: hidden; }
.prog .bar i { display: block; height: 100%; background: var(--a-ac); border-radius: 4px; transition: width .3s; }
.prog span { font-size: var(--fs-l); color: var(--a-mu); white-space: nowrap; }
.gh { font-size: var(--fs-l); font-weight: 600; color: var(--a-mu); margin: var(--sp5) var(--sp5) var(--sp1); }
.task { display: flex; align-items: center; gap: 4px; padding: 0 8px 0 0; }
.task .trow { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; min-height: 64px; padding: 8px 8px 8px var(--sp5); background: none; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: 0 var(--r2) var(--r2) 0; }
.task .ti { width: 40px; height: 40px; border-radius: 20px; background: var(--a-s2); display: grid; place-items: center; color: var(--a-ac); flex: none; }
.task .tx { flex: 1; min-width: 0; }
.task .t { display: block; font-size: var(--fs-b); font-weight: 500; overflow-wrap: break-word; }
.task .s { display: block; font-size: var(--fs-l); color: var(--a-mu); margin-top: 2px; overflow-wrap: break-word; }
.task .s b { color: var(--a-late); font-weight: 500; }
.task .s .arm { color: var(--a-ac); font-weight: 600; }
.ck:not(.k-btn) { width: 48px; height: 48px; min-width: 48px; display: grid; place-items: center; background: none; border: 0; padding: 0; cursor: pointer; color: var(--a-mu); }
.ck.k-btn { flex: none; white-space: nowrap; padding: 0 var(--k-sp4); } /* (Today's Done pill keeps its word whole at big text; the row's words wrap instead) */
.ck i { width: 26px; height: 26px; border-radius: 15px; border: 2px solid currentColor; display: grid; place-items: center; box-sizing: border-box; }
.ck.armed i { border-color: var(--a-ac); background: var(--a-acc); color: var(--a-ac); }
.ck.on i { background: var(--a-ac); border-color: var(--a-ac); color: var(--a-on); }
.ck:disabled { opacity: .5; }
.task.done .t { color: var(--a-mu); text-decoration: line-through; text-decoration-color: rgba(163,187,193,.55); }
.todayfoot { margin: var(--sp4) var(--sp4) 0; }
/* supplies running low: a quiet line, its names wrap */
.todayrun { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin: var(--sp4) var(--sp4) 0; color: var(--a-mu); font-size: 14px; }
.todayrun .trb { min-height: 48px; padding: 0 4px; background: none; border: 0; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; text-align: left; }
.todayfoot button { width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; }
/* FAB */
.fab { position: fixed; right: max(16px, var(--ir)); bottom: calc(var(--navh, 80px) + 16px + var(--ib)); z-index: 4; width: 56px; height: 56px; padding: 0; justify-content: center; border-radius: 16px; border: 0; background: var(--a-ac); color: var(--a-on); display: flex; align-items: center; gap: 10px; font: inherit; font-weight: 600; font-size: var(--fs-b); box-shadow: 0 6px 18px rgba(0,0,0,.45); cursor: pointer; }
.logpill { display: inline-flex; align-items: center; gap: 6px; min-height: 48px; height: 48px; margin: 0 4px; padding: 0 18px 0 14px; border: 0; border-radius: 20px; background: var(--a-ac); color: var(--a-on); font: inherit; font-size: var(--fs-l); font-weight: 600; cursor: pointer; flex: none; position: relative; }
.xfab { position: fixed; right: max(16px, calc(var(--ir) + 16px)); bottom: calc(var(--navh, 80px) + 16px + var(--toastlift, 0px)); z-index: 995; transition: bottom .15s ease, padding .15s ease; min-width: 56px; height: 56px; padding: 0 20px 0 16px; border: 0; border-radius: 16px; background: var(--a-ac); color: var(--a-on); display: flex; align-items: center; justify-content: center; gap: 8px; font: inherit; font-size: var(--fs-b); font-weight: 600; box-shadow: 0 6px 18px rgba(0,0,0,.45); cursor: pointer; transition: padding .15s ease; }
.xfab .ic { width: 24px; height: 24px; flex: none; }
.xfab.mini { padding: 0; width: 56px; } .xfab.mini .xl { display: none; }
:host([data-k-bigtext]) .xfab { padding: 0; width: 56px; } :host([data-k-bigtext]) .xfab .xl { display: none; } :host([data-k-bigtext]) .xfab.tpx { display: none; } /* (big text: + Log is its icon, and off the tank page, whose tiles and Log tab do the same: test5932) */
/* every tap target 48px (the audit's list; the app only: the dashboard keeps its sizes) */
.del, .rx, .lbtns .del, .mstep, .mperbtn, .mchip.segb, .shchips .segb, .shtheme, .shlayouts .segb, button.small, .qb.small, .spchip, .link.small, .days .day, .seg .segb { min-height: 48px; }
.del, .rx, .lbtns .del, .mstep { min-width: 48px; }
/* chips size to their text, with a real gap, and a row that can't fit wraps (Android's big text: test523 chip audit).
   No equal-width split: a longer word ("Medium") gets the room it needs. */
.seg:not(.shlayouts), .shchips, .msubtabs, .mviews, .days { display: flex; flex-wrap: wrap; gap: 8px; }
.seg:not(.shlayouts) > .segb, .shchips > .segb, .msubtabs:not(.mseg) > .mchip, .mviews > .mchip, .days > .day { flex: 1 0 auto; min-width: 48px; white-space: nowrap; padding-left: 14px; padding-right: 14px; margin: 0 !important; box-sizing: border-box; }
.days .day { display: inline-flex; align-items: center; justify-content: center; }
#wcq { margin-bottom: var(--sp3); } #wcq .quick { gap: 8px; } /* (Add A Tank's two reminder choices: room under them when big text wraps them) */
/* Calculators' five tabs: each as wide as its name, onto a second row when they don't fit (never "Volu…") */
.calc .cxtabs { display: flex !important; flex-wrap: wrap; gap: 6px; } .calc .cxtabs .segb { flex: 1 0 auto; min-width: 56px; padding: 6px 8px; }
.calc .cxtn { overflow: visible; text-overflow: clip; }
/* Edit Tank's repeating rows (equipment, doses, water values): the first field and its ✕ share the first line, the other
   fields go under it side by side while they fit and wrap when they don't (by their own text, so big text wraps them);
   every field ends on the same line (one-line labels), every control is 48px, nothing past the card's edge */
.erow[data-row="gear"]:not(.rhead), .erow[data-row="dose"]:not(.rhead), .erow[data-row="wp"]:not(.rhead) { display: flex !important; flex-wrap: wrap; align-items: flex-end; gap: 8px; }
.erow[data-row="gear"]:not(.rhead) > *, .erow[data-row="dose"]:not(.rhead) > *, .erow[data-row="wp"]:not(.rhead) > * { grid-column: auto !important; grid-row: auto !important; order: 3; flex: 1 1 max-content; min-width: 0; }
.erow[data-row="gear"]:not(.rhead) > :first-child, .erow[data-row="dose"]:not(.rhead) > :first-child, .erow[data-row="wp"]:not(.rhead) > :first-child { order: 1; flex: 1 1 calc(100% - 56px); }
.erow[data-row]:not(.rhead) > .rx { order: 2 !important; flex: 0 0 48px !important; width: 48px; height: 48px; min-height: 48px; padding: 0; margin: 0; }
.erow[data-row="gear"] > .gacts, .erow[data-row="wp"] > .cust, .erow[data-row="dose"] > .r-wd { order: 4 !important; flex: 1 1 100% !important; }
.erow .rfl { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.erow input, .erow select { height: auto; min-height: 48px; padding-top: 10px; padding-bottom: 10px; line-height: 1.25; box-sizing: border-box; margin: 0; } /* (inputs and selects the same height: 48px, more for big text) */
.erow .r-every, .erow .r-amt { width: 4.5em; flex: 0 0 auto; } .erow .r-lo, .erow .r-hi { width: 100%; }
.erow[data-row="wp"]:not(.rhead) > .rf:not(:first-child) { flex: 1 1 6em; } /* (Min and Max side by side) */
.erow .rsfx { gap: 8px; } .erow .rsfxu { font-size: var(--fs-l); color: var(--a-mu); }
.row2 { align-items: end; }
/* a livestock row's ✕ column is 48px too (the card's 44px, in the same three widths) */
.erow[data-row="ls"] { grid-template-columns: minmax(0, 1fr) max(72px, calc(6ch + 26px)) 48px; align-items: end; }
@container (max-width: 40ch) { .erow[data-row="ls"] { grid-template-columns: minmax(0, 1fr) calc(6ch + 26px) 48px; } }
@container (max-width: 26ch) { .erow[data-row="ls"] { grid-template-columns: minmax(0, 1fr) 48px; } }
/* popup headers stay on one line with big text: the title takes what's left (and wraps inside its own box), ✕ and Save keep their place */
.modal > .mhead { flex-wrap: nowrap !important; }
.modal > .mhead > .mtitle { flex: 1 1 0 !important; min-width: 0; overflow-wrap: break-word; }
.modal > .mhead > .edtop { order: 3 !important; margin-left: auto !important; flex: none; }
.modal.k-full > .mhead.k-sheet-head > .edtop { display: none !important; } /* (with the shared kit Add / Edit Tank save from the sticky footer's Save, as every other form: no second Save at the top) */
/* a livestock row stacked for big text (name, then count under it): the shared header row can't sit over the count,
   so each row labels its own count */
@container (max-width: 26ch) {
  .erow.rhead[data-row="ls"] > span:nth-child(2) { display: none; }
  .erow[data-row="ls"]:not(.rhead)::before { content: "Count"; grid-column: 1; grid-row: 2; font-size: var(--fs-c); color: var(--a-mu); }
  .erow[data-row="ls"]:not(.rhead) > .r-count { grid-row: 3; }
}
.tpage > .phhero:not(:empty) ~ .tpanel .addphoto { display: none; } /* (Add Photo on Overview only while the tank has none; ⋮ adds more. Not :has(): a photo put in would restyle the whole tank page) */
/* Share Tank's layout cards wrap onto more rows when the words don't fit (big text) */
.seg.shlayouts { display: flex; flex-wrap: wrap; gap: 6px; } .seg.shlayouts .segb { flex: 1 1 7.5em; margin-left: 0 !important; overflow-wrap: normal; word-break: normal; hyphens: manual; }
.phthumb:not(.phfill):not(.phbanner) { position: relative; } .phthumb:not(.phfill):not(.phbanner)::after { content: ""; position: absolute; top: -10px; right: -10px; bottom: -10px; left: -10px; } /* (a small photo, a 48px tap) */
/* a short landscape screen: the main button is just its icon from the start, and steps aside while a form field is in use */
@media (orientation: landscape) and (max-height: 600px) {
  .xfab { padding: 0; width: 56px; } .xfab .xl { display: none; }
  #ov:has(input:focus, textarea:focus, select:focus) ~ .xfab, ha-card.app:has(input:focus, textarea:focus, select:focus) .xfab { display: none; }
}
.xfab.tpx { bottom: calc(max(var(--navh, 80px), var(--ib)) + 16px + var(--toastlift, 0px)); z-index: 999; } /* (above the tab bar, where + Log sits on every tab; over the page, under a sheet that comes after it) */
.mmodal > .mhead.k-bar > .mhbtns:empty { display: none; } /* (no gap before Money's Search) */
.amenu-back.k-mback { background: rgba(0,0,0,.62); }
.amenu.k-msheet, .amenu.k-msheet.up { display: block; top: auto; bottom: 0; left: 0; right: 0; width: 100%; min-width: 0; max-width: 640px; max-height: calc(100% - var(--it) - 8px); margin: 0 auto; overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; padding: 0 var(--k-sp4) calc(var(--k-sp4) + var(--ib)); border-radius: var(--k-r4) var(--k-r4) 0 0; background: var(--k-surface); box-shadow: 0 -8px 24px rgba(0,0,0,.4); --k-sheet-bg: var(--k-surface); }
.amenu.k-msheet::before { content: ""; display: block; width: 32px; height: 4px; margin: 10px auto 2px; border-radius: 2px; background: var(--k-muted); opacity: .5; }
.amenu.k-msheet .k-group { background: var(--k-bg); } .amenu.k-msheet .k-group > * { width: 100%; }
.amenu.k-msheet .k-row.danger .k-row-t, .amenu.k-msheet .k-row.danger .k-row-av { color: var(--k-late); }
.amenu.k-msheet .k-row-end { color: var(--k-muted); } .amenu.k-msheet .k-row:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }
.amenu.up { top: auto; bottom: calc(var(--navh, 80px) + 80px); right: max(16px, calc(var(--ir) + 16px)); }
.overlay.apptab .mhbtns #moneybuy, .overlay.apptab .mhbtns #moneysale { display: none; } /* (Money's + Add opens them) */
/* Tanks */
.filters { display: flex; gap: 8px; padding: 2px var(--sp4) var(--sp3); overflow-x: auto; scrollbar-width: none; }
.filters::-webkit-scrollbar { display: none; }
.fc { flex: none; min-height: 48px; padding: 0 16px; border-radius: 12px; border: 1px solid rgba(163,187,193,.4); background: none; color: var(--a-tx); display: flex; align-items: center; gap: 6px; font: inherit; font-size: var(--fs-l); font-weight: 500; white-space: nowrap; cursor: pointer; }
.fc[aria-pressed=true], .fc[aria-checked=true] { background: var(--a-acc); border-color: transparent; color: var(--a-ac); }
/* Log (the kit's fifth tab): chips that wrap, then each day's entries in one card */
#applog { padding: 0 var(--sp4); }
#applog .alogf { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--sp2) 0 var(--sp1); }
#applog .alog { background: var(--a-s1); border-radius: var(--r2); padding: 0 var(--sp3); }
#applog .alog > .logline:last-child { border-bottom: 0; }
/* the shared kit (apps/shared/appkit.js): Log's days and Today's sections are kit groups of kit rows, 16 in from the edges */
.bsheet .k-sheet::before { display: none; } /* (Siphon's bottom sheets draw their own handle) */
.k-full > .savebar.k-sheet-foot { margin-bottom: 0; }
#tanks .kmain { padding: 0 var(--sp4); } #tanks .kmain .k-stats { margin-top: var(--sp3); } #tanks .kmain .k-listhead { margin-top: var(--sp2); } #tanks .kmain .tcards, #tanks .kmain .trows { padding: 0; } #tanks .kmain .trows { gap: 0; }
#tanks .tr.k-card { padding: var(--sp3) var(--sp2) var(--sp3) var(--sp3) !important; border: 1px solid var(--k-line); border-radius: var(--k-r2); background: var(--k-surface); }
#tanks .tr.k-card .k-row-av { position: relative; } #tanks .tr.k-card .k-row-av .phfill { position: absolute; top: 0; right: 0; bottom: 0; left: 0; } /* (the 48px avatar crops the photo to its circle with the kit's own rule; card and tank page photos stay whole) */
#tanks .tr.k-card .kemo { font-size: 26px; line-height: 1; }
#tanks .trw.hasadd .addmini { left: 44px; top: calc(50% + 2px); }
#tanks .tr.k-card .k-row-sub.due { display: block; } #tanks .tr.k-card .k-row-sub.due.lv-muted { color: var(--k-muted); }
#tanks .tr.k-card .due i.k-dot { margin: 0 6px 1px 0; } /* (a quiet one stays a hollow dot, as everywhere in Siphon) */
#tanks .tc.k-pcard { border: 1px solid var(--k-line); border-radius: var(--k-r2); }
.k-qmenu > .qb { gap: 6px; } .k-qmenu > .qb .qwc { display: inline; } /* (a quick menu's choice: "💧 30% Water Change" on one line) */
.kmoneyon > .msumc, .kmoneyon .msumc { display: none !important; } /* (the kit's tiles say In / Spent / Net) */
.kmoney { margin: 0 0 var(--sp2); } .kmoneyon .mnav.k-month { margin-top: var(--sp3); } /* (12 under the bar, as Corkbark's and Leaflitter's) */ .kmoneyon .mnav.k-month .mstep { border: 0 !important; }
.kmoneyon .mnav.k-month .mperbtn { color: var(--k-title); font-size: var(--k-fs-h); }
#applog .alog.k-group { padding: 0; } #applog .alog.k-group > .logline.k-row { border-bottom: 0; }
#today > section, #today > .todayfoot { padding: 0 var(--sp4); } #today .gh.k-sect { margin: var(--sp5) var(--sp1) var(--sp2); }
#today .k-group .task.k-row { padding-left: var(--sp4); padding-right: var(--sp1); } #today .k-group .tgkids .task.k-row { border-top: 1px solid var(--k-line); padding-left: 28px; }
.tcards { display: grid; grid-template-columns: 1fr; gap: var(--sp3); padding: 0 var(--sp4); align-items: stretch; }
@media (min-width: 480px) { .tcards { grid-template-columns: 1fr 1fr; } } /* (480: an iPad's Split View or Slide Over column and up; every phone upright is narrower) */
@media (min-width: 840px) { .tcards { grid-template-columns: 1fr 1fr 1fr; } }
.tcw { position: relative; min-width: 0; display: flex; flex-direction: column; } .tcw > .tc { flex: 1 1 auto; } /* (two cards in a row: one height) */
/* a tank card off screen isn't styled, laid out or painted until it nears the screen (a big room: a fresh Tanks page and
   the page going inert under a tank page cost a few cards, not all of them); the size it had is kept for the scrollbar.
   (the focus ring, 4px outside a card, stays visible: overflow-clip-margin; a WebView without it draws every card as before) */
@supports (content-visibility: auto) and (overflow-clip-margin: 6px) {
  .tcw, .trw { content-visibility: auto; contain-intrinsic-size: auto 420px; overflow-clip-margin: 6px; }
  .trw { contain-intrinsic-size: auto 76px; }
}
/* tanks without a photo: compact rows under the photo cards */
.trhead { margin: var(--sp4) var(--sp4) var(--sp2); font-size: var(--fs-l); font-weight: 600; color: var(--a-mu); letter-spacing: .02em; }
.tcards + .trows { margin-top: var(--sp3); }
.trows { display: grid; grid-template-columns: 1fr; gap: 8px; padding: 0 var(--sp4); align-items: start; }
@media (min-width: 840px) { .trows { grid-template-columns: 1fr 1fr; } }
.trw { position: relative; min-width: 0; }
.tr { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 76px; padding: 10px 8px 10px 10px; border: 0; border-radius: var(--r3); background: var(--a-s1); color: inherit; font: inherit; text-align: left; cursor: pointer; }
.trw.hasadd .tr { padding-right: 36px; }
.trw:not(.hasadd) .tr { padding-right: 36px; }
.tr .trth { --w1: #1d5a66; --w2: #0f2f37; --w3: #0a1d23; --wl: rgba(150,230,225,.5); background: radial-gradient(120% 80% at 20% 0%, rgba(255,255,255,.10), transparent 55%), linear-gradient(180deg, var(--w1) 0%, var(--w2) 58%, var(--w3) 100%); position: relative; flex: none; width: 56px; height: 46px; border-radius: 12px; overflow: hidden; display: grid; place-items: center; }
.tr .trth .ic { position: relative; width: 22px; height: 22px; color: rgba(232,238,240,.85); }
.tr .trtx { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tr .trnm b { font-weight: 600; overflow-wrap: break-word; }
.tr .trnm .sz { color: var(--a-mu); font-size: var(--fs-l); margin-left: 6px; white-space: nowrap; }
.tr .due { font-size: var(--fs-l); color: var(--a-mu); display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
.tr .due i { width: 8px; height: 8px; border-radius: 4px; background: var(--a-ok); flex: none; margin-top: .5em; }
.tr .due.lv-due i { background: var(--a-warn); } .tr .due.lv-due { color: var(--a-warn); }
.tr .due.lv-late i { background: var(--a-late); } .tr .due.lv-late { color: var(--a-late); }
.tr .due.lv-none i { background: var(--a-mu); }
/* quiet: nothing due soon (or no schedule): the muted text and a hollow dot, never a warning color */
.tc .due.lv-muted, .tr .due.lv-muted, .tph .due.lv-muted { color: var(--a-mu); }
.tc .due.lv-muted i, .tr .due.lv-muted i, .tph .due.lv-muted i { background: none; box-shadow: inset 0 0 0 1.5px var(--a-mu); }
.tr .go { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); color: var(--a-mu); }
.trw .addmini { position: absolute; left: 38px; top: calc(50% - 4px); width: 40px !important; height: 40px !important; min-width: 0 !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 20px; box-sizing: border-box; z-index: 1; background: radial-gradient(circle, var(--a-s2) 0 12px, var(--a-s1) 12.5px 14px, transparent 14.5px) !important; background: var(--a-s2); color: var(--a-tx); display: grid; place-items: center; cursor: pointer; }
.trw .addmini .ic { width: 16px; height: 16px; }
.k-row .k-row-sub.oorln, .trtx .due.oorln { display: flex; align-items: baseline; } .k-row-sub.oorln > i, .trtx .due.oorln > i { flex: none; align-self: center; } /* (Out Of Range: its words wrap beside the dot, clear of the photo's camera) */
.trw .addmini::before { content: ""; position: absolute; top: -4px; right: -4px; bottom: -4px; left: -4px; } /* (a small camera on the thumbnail's corner, 48px to tap) */
/* 48px to tap where the card's own rules draw a control smaller (Share Tank's chips and buttons, the guide's Yes / Not This): the look stays the same */
.shchips > .segb { white-space: normal; max-width: 100%; overflow-wrap: anywhere; } /* (2x text with a wider font: "Made With Siphon" wraps inside its chip, never past it) */
.shmodal .shchips .segb, .shmodal .shtheme, .shmodal #shgo, .spacts .qb.small, .spacts .primary.small { position: relative; } .spacts .qb.small { overflow: visible; }
.shmodal .shchips .segb::before, .shmodal .shtheme::before, .shmodal #shgo::before, .spacts .qb.small::before, .spacts .primary.small::before { content: ""; position: absolute; top: -4px; right: 0; bottom: -4px; left: 0; }
/* Sort Tanks */
.sorts { display: flex; flex-direction: column; padding: 0 var(--sp2) var(--sp2); }
.srt { display: flex; align-items: center; gap: 14px; min-height: 52px; padding: 0 var(--sp3); border: 0; background: none; color: var(--a-tx); font: inherit; text-align: left; border-radius: 12px; cursor: pointer; }
.srt .rd { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--a-mu); box-sizing: border-box; flex: none; }
.srt[aria-checked=true] .rd { border-color: var(--a-ac); box-shadow: inset 0 0 0 4px var(--a-s1), inset 0 0 0 10px var(--a-ac); }
.corder { list-style: none; margin: 0; padding: 0 var(--sp3) var(--sp3); display: flex; flex-direction: column; gap: 6px; }
.co { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 0 4px 0 8px; border-radius: 12px; background: var(--a-s2); touch-action: pan-y; }
.co.dragging { opacity: .85; box-shadow: 0 6px 18px rgba(0,0,0,.45); position: relative; z-index: 2; }
.co .grip { width: 44px; height: 48px; display: grid; place-items: center; color: var(--a-mu); touch-action: none; cursor: grab; }
.co .con { flex: 1 1 auto; min-width: 0; overflow-wrap: break-word; }
.co .cmove .ic { transform: rotate(-90deg); } .co .cmove.dn .ic { transform: rotate(90deg); }
.co .cmove[disabled] { opacity: .35; }
.tc { display: flex; flex-direction: column; width: 100%; padding: 0; border: 0; border-radius: var(--r3); background: var(--a-s1); overflow: hidden; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.tc .bd { display: flex; flex: 1 1 auto; flex-wrap: wrap; align-items: flex-start; align-content: flex-start; gap: 6px 10px; padding: 12px 8px 14px 16px; }
.tc .bd { position: relative; padding-right: 40px; } .tc .bd > .go { position: absolute; top: 13px; right: 8px; margin: 0; } /* (words from the top, the chevron by the name, not after the chips: a row of cards lines up) */
.tc .nm { flex: 1 1 11em; min-width: 0; }
.tc .nm b { font-size: var(--fs-h); font-weight: 600; overflow-wrap: break-word; }
.tc .nm .sz { color: var(--a-mu); font-size: var(--fs-l); margin-left: 6px; }
.tc .due { font-size: var(--fs-l); margin-top: 3px; color: var(--a-mu); display: flex; align-items: flex-start; gap: 8px; }
.tc .due i { width: 8px; height: 8px; border-radius: 4px; background: var(--a-ok); flex: none; margin-top: .5em; }
.tc .due.lv-due i { background: var(--a-warn); } .tc .due.lv-due { color: var(--a-warn); }
.tc .due.lv-late i { background: var(--a-late); } .tc .due.lv-late { color: var(--a-late); }
.tc .due.lv-none i { background: var(--a-mu); }
.tc .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.tc .chips span, .tchip { min-height: 26px; padding: 2px 10px; border-radius: 13px; background: var(--a-s2); display: inline-flex; align-items: center; gap: 5px; font-size: var(--fs-c); color: var(--a-mu); }
.tc .chips span.warn { color: var(--a-warn); background: rgba(242,177,76,.12); }
.tc .chips .ic { width: 15px; height: 15px; }
.tc .habline { display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: var(--fs-c); color: var(--a-mu); }
.tc .habline .badge { background: none; padding: 0; color: inherit; font-size: inherit; }
.tc .go { color: var(--a-mu); }
/* every card's frame is the same shape (16:10): a photo shows whole inside it on a blurred copy of itself; no photo: water art */
.tc .fr { position: relative; display: block; aspect-ratio: 16 / 10; overflow: hidden; background: #08141a; }
@supports not (aspect-ratio: 1) { .tc .fr { height: 0; padding-top: 62.5%; } .tpanel .wchart2 { height: 180px; } } /* (WebView before Chrome 88: docs/playbook/device-checks.md) */
.tc .fr .phthumb.phfill { position: absolute; top: 0; right: 0; bottom: 0; left: 0; height: 100%; }
.tc .fr .phthumb.phfill img.phfg { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; max-height: none; object-fit: contain; }
.tc .noph { position: absolute; top: 0; right: 0; bottom: 0; left: 0; display: block; overflow: hidden; color: rgba(232,238,240,.85); --w1: #1d5a66; --w2: #0f2f37; --w3: #0a1d23; --wl: rgba(150,230,225,.5); background: radial-gradient(120% 80% at 20% 0%, rgba(255,255,255,.10), transparent 55%), linear-gradient(180deg, var(--w1) 0%, var(--w2) 58%, var(--w3) 100%); }
.tc .noph.g-fish, .tr .trth.g-fish { --w1: #1d5a73; --w2: #103446; --w3: #0a1d27; --wl: rgba(140,210,240,.5); }
.tc .noph.g-amphibian, .tr .trth.g-amphibian { --w1: #3c5e3a; --w2: #1f3a2b; --w3: #11221a; --wl: rgba(180,225,160,.45); }
.tc .noph.g-shrimp, .tr .trth.g-shrimp { --w1: #6a3b3a; --w2: #3a2229; --w3: #1e141a; --wl: rgba(255,180,160,.45); }
.tc .noph.g-invert, .tr .trth.g-invert { --w1: #2f4470; --w2: #1c2945; --w3: #111827; --wl: rgba(170,190,255,.45); }
.tc .noph svg.art, .tr .trth svg.art { position: absolute; top: 0; right: 0; bottom: 0; left: 0; width: 100%; height: 100%; }
.tc .noph svg.art .wv, .tr .trth svg.art .wv { fill: none; stroke: var(--wl); stroke-width: 1.5; }
.tc .noph svg.art .wv2, .tr .trth svg.art .wv2 { fill: rgba(0,0,0,.14); stroke: none; }
.tc .noph svg.art .bb, .tr .trth svg.art .bb { fill: none; stroke: rgba(255,255,255,.28); stroke-width: 1.2; }
.tc .noph .gic { position: absolute; left: 14px; bottom: 12px; display: flex; align-items: center; gap: 6px; font-size: var(--fs-c); color: rgba(232,238,240,.75); }
.tc .noph .gic .ic { width: 22px; height: 22px; }
.tcw .addph { position: absolute; top: 10px; right: 10px; z-index: 1; min-height: 40px; padding: 0 14px 0 10px; border: 0; border-radius: 20px; background: rgba(8,20,26,.72); color: var(--a-tx); display: flex; align-items: center; gap: 6px; font: inherit; font-size: var(--fs-l); font-weight: 600; cursor: pointer; backdrop-filter: blur(4px); }
.tcw .addph::before { content: ""; position: absolute; top: -4px; right: -4px; bottom: -4px; left: -4px; } /* 48px to tap */
.tcw .addph .ic { width: 20px; height: 20px; }
.tcw:has(.phfill:not(:empty)) .addph { display: none; }
.tc.k-pcard-noph .fr { aspect-ratio: auto; height: 76px; padding-top: 0; } /* (no photo: a short strip of the water art, with Add Photo in it) */
/* photos at their own shape: never cropped; a tall one sits on a blurred copy of itself */
.phthumb.phfill { position: relative; display: block; width: 100%; height: auto; max-height: none; margin: 0; border-radius: 0; overflow: hidden; background: #08141a; cursor: default; }
.phthumb.phfill.phhero { cursor: zoom-in; }
.phthumb.phfill img.phbg { position: absolute; top: -20px; right: -20px; bottom: -20px; left: -20px; width: calc(100% + 40px); height: calc(100% + 40px); max-height: none; object-fit: fill; filter: blur(18px) brightness(.6); }
.phthumb.phfill img.phfg { position: relative; display: block; width: 100%; height: auto; max-height: 260px; object-fit: contain; margin: 0 auto; }
.phthumb.phfill.phhero img.phfg { max-height: min(48vh, 420px); }
.phfill:empty { display: none; }
.tc .phfill:empty + .noph { display: block; }
.tc .phfill:not(:empty) + .noph { display: none; }
/* tank page */
.tpage { padding: 0 0 max(88px, calc(var(--k-toastclear, 0px) - var(--navh, 0px))) !important; } /* (the end clears the floating + Log: 16px + 56px + 16px; the tab bar under the page takes the gesture inset) */
#ov:has(> .tpage) { bottom: var(--navh, 0px) !important; } /* (the tab bar stays under a tank page, as on the other tabs and in Corkbark and Leaflitter) */
#ov:has(> .tpage):has(~ .overlay.bsheet) { bottom: 0 !important; } /* (a sheet over the page covers the bar: app.js navCover) */
.tpbar { position: sticky; top: 0; z-index: 6; display: flex; align-items: center; gap: 2px; min-height: 64px; padding: var(--it) 4px 0; background: var(--a-bg); }
.ttabs { position: sticky; top: var(--k-tbh, calc(64px + var(--it))); z-index: 5; background: var(--a-bg); display: flex; padding: 0 8px; border-bottom: 1px solid var(--a-line); margin-top: var(--sp3); flex-wrap: wrap; } /* (big text: a second row of tabs, never one cut at the edge) */
.ttab { flex: 1 0 auto; min-height: 48px; min-width: 48px; padding: 0 10px; background: none; border: 0; color: var(--a-mu); font: inherit; font-size: var(--fs-l); font-weight: 500; position: relative; cursor: pointer; white-space: nowrap; }
.ttab[aria-selected=true] { color: var(--a-ac); }
.tpanel { padding: var(--sp3) var(--sp4) 0; }
.tpanel * { scroll-margin-top: calc(var(--k-tbh, calc(64px + var(--it))) + var(--tth, 52px) + 8px); } /* (scrolled to, a button stays clear of the sticky bar and tabs: the tour's ring) */
.tpage > .k-pills > * { scroll-margin-top: calc(var(--k-tbh, calc(64px + var(--it))) + 8px); } /* (the quick pills sit above the tabs: clear of the sticky bar only) */
.tpanel > .banner { margin-bottom: 8px; }
/* the tank page with the shared app kit (apps/shared/appkit.js .k-hero / .k-pills / .k-tabs): the page has no side padding of its own, so its parts get the 16px gutter here */
.tpage > .k-hero, .tpage > .k-hero-ph { margin-left: var(--k-sp4); margin-right: var(--k-sp4); }
.tpage > .phthumb.k-hero-ph { width: auto; margin-bottom: var(--k-sp3); } .tpage > .phthumb.k-hero-ph img.phfg { max-height: none; }
.tpage > .tpbar + .k-hero, .tpage > .tpbar + .k-hero-ph, .tpage > .tpbar + .k-hero-ph:empty + .k-hero { margin-top: var(--k-sp3); }
.tpage > .k-tabs { margin-left: 0; margin-right: 0; }
.tpage > div.k-pills.k-pills { margin-left: var(--k-sp4); margin-right: var(--k-sp4); } /* (the quick actions' grid: in the gutter, as the hero) */
.tpage > .k-tabs ~ .tpanel { padding-top: 0; } /* (the tabs' own 12px gap above the tiles, as Corkbark's and Leaflitter's) */
.tpanel .quick { display: flex; flex-wrap: nowrap; overflow-x: auto; gap: 8px; margin: var(--sp3) -16px 0; padding: 0 16px 2px; scrollbar-width: none; }
.tpanel .quick .qb { flex: none; white-space: nowrap; width: auto; }
.tpanel .quick .qbt { white-space: nowrap; }
.tpanel .lcard .kv:last-child { border-bottom: 0; }
.tpanel details > summary { display: flex; align-items: center; }
.tpanel .wchart2 { height: auto; aspect-ratio: 300 / 180; border-radius: 8px; }
.tpanel .graph { background: var(--a-s1); border-radius: var(--r2); padding: 4px 12px 12px; margin-top: 12px; }
.tpanel .insight { background: var(--a-acc); border-radius: var(--r2); padding: 12px 14px; color: var(--a-tx); }
.addphoto { display: flex; gap: 8px; flex-wrap: wrap; margin-top: var(--sp5); }
.addphoto .phbtn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 48px; padding: 0 16px; border-radius: 24px; background: var(--a-s2); color: var(--a-tx); border: 0; font: inherit; }
/* Edit Tank / Move Livestock: two equal buttons side by side, one under the other (both full width) when their words
   don't fit (the card adds .stack); 48px, inside the page's side padding, a section's gap above */
.tpacts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: var(--sp5); } .tpacts.stack, .tpacts:has(> :only-child) { grid-template-columns: 1fr; }
.tpacts > button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; min-width: 0; padding: 0 12px; white-space: nowrap; overflow: hidden; }
.tpacts.stack > button { white-space: normal; }
.tdnone { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
.startadd { padding: 0 4px; min-height: 48px; }
/* Log sheet: a bottom sheet over everything */
.overlay.bsheet { background: rgba(0,0,0,.62) !important; align-items: flex-start !important; flex-direction: column; z-index: 1000; }
.overlay.bsheet { padding-bottom: var(--kb, 0px) !important; } /* (iPhone: the sheet sits above the keyboard, which doesn't shorten the page; ios.js sets --kb) */
/* a sheet taller than the screen (Log for several tanks on a small phone, 2x text) scrolls inside itself, below the status bar:
   its top never slides under the clock and no page shows below it (phone sweep, 2026-12-25) */
.overlay.bsheet { padding-top: calc(var(--it, 0px) + 8px) !important; overflow: clip !important; } /* (clip, not hidden: never a scroll box, so focusing a field can't shift the sheet up) */
.bsheet .modal { max-height: 100%; overflow-y: auto; overscroll-behavior: contain; }
.bsheet .modal { margin-top: auto !important; min-height: 0; max-width: 640px !important; margin: 0 auto; border-radius: var(--r4) var(--r4) 0 0 !important; background: var(--a-s1) !important; padding: 0 0 calc(16px + var(--ib) + var(--toastlift, 0px)) !important; }
.bsheet .handle { width: 32px; height: 4px; border-radius: 2px; background: var(--a-mu); opacity: .5; margin: 10px auto 2px; }
.bsheet .mhead { position: static !important; background: none !important; margin: 0 !important; padding: 0 4px 0 var(--sp5) !important; }
.bsheet .mhead > .x { order: 2 !important; }
.bsheet .bsm { margin: 0 var(--sp5); color: var(--a-mu); font-size: var(--fs-l); }
.bsheet .tanks { display: flex; gap: 8px; overflow-x: auto; padding: var(--sp3) var(--sp5) var(--sp2); scrollbar-width: none; }
.kgrid { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px 12px 8px; } .kgrid > button { flex: 1 0 max(76px, 6.2em); min-width: min-content !important; } /* (as many to a row as fit; a kind never narrower than its own name: big text gets fewer, wider ones) */
.kgrid button { overflow-wrap: normal; hyphens: manual; word-break: normal; min-width: 0; }
.kgrid button { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 10px 2px; background: none; border: 0; color: var(--a-tx); font: inherit; font-size: var(--fs-c); font-weight: 500; text-align: center; cursor: pointer; border-radius: var(--r2); min-width: 0; overflow-wrap: break-word; }
.kgrid button .c { width: 56px; height: 56px; border-radius: 18px; background: var(--a-s2); display: grid; place-items: center; color: var(--a-ac); }
.ic.ktop { color: var(--a-top); }
.kgrid button:disabled { opacity: .45; }
.lsrow { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 8px; }
.lmsearch { display: flex; align-items: center; gap: 8px; margin: 0 12px 8px; padding: 0 12px; min-height: 48px; border-radius: 12px; background: var(--a-s2); color: var(--a-mu); }
.lmsearch input { flex: 1; min-width: 0; border: 0; background: none; color: var(--a-tx); font: inherit; min-height: 44px; }
.tanks.multi { flex-wrap: wrap; overflow-x: visible; max-height: 40vh; overflow-y: auto; }
.lmform { display: flex; flex-direction: column; gap: 10px; padding: 4px 16px 8px; }
.lmf { display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-c); color: var(--a-mu); }
.lmf input, .lmf select, .lmf textarea { min-height: 48px; font-size: var(--fs-b); }
.lmchips { display: flex; flex-wrap: wrap; gap: 6px; }
.lmbtns { display: flex; gap: 8px; justify-content: space-between; padding: 8px 16px 12px; }
.lmbtns button { min-height: 48px; display: inline-flex; align-items: center; gap: 6px; }
/* Today: a group of the same task */
.tgroup .gchev { margin-left: auto; color: var(--a-mu); display: flex; transform: rotate(90deg); transition: transform .15s; }
.tgroup.open .gchev { transform: rotate(-90deg); }
.tgkids { margin-left: 20px; border-left: 2px solid var(--a-line); padding-left: 6px; }

/* Edit Tank: sections that open and close; a water value, its min and max on one row */
details.esect { background: var(--a-s1); border-radius: var(--r2); margin-top: var(--sp3); padding: 0 var(--sp3); }
details.esect > summary { padding: 0; min-height: 56px; display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: var(--fs-b); list-style: none; cursor: pointer; }
details.esect > summary::-webkit-details-marker { display: none; }
details.esect > summary::after { content: ""; width: 9px; height: 9px; margin: 0 8px 0 auto; border-right: 2px solid var(--a-mu); border-bottom: 2px solid var(--a-mu); transform: rotate(45deg); transition: transform .15s; }
details.esect[open] > summary::after { transform: rotate(-135deg); }
/* More Notes: a section card like the others (no browser triangle) */
details.morenotes { background: var(--a-s1); border-radius: var(--r2); margin-top: var(--sp3); padding: 0 var(--sp3); }
details.morenotes > summary { min-height: 56px; display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: var(--fs-b); list-style: none; cursor: pointer; }
details.morenotes > summary::-webkit-details-marker { display: none; }
details.morenotes .mnt { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; padding: 8px 0; }
details.morenotes .mnh { color: var(--a-mu); font-size: var(--fs-c); font-weight: 400; }
details.morenotes > summary::after { content: ""; width: 9px; height: 9px; margin: 0 8px 0 auto; border-right: 2px solid var(--a-mu); border-bottom: 2px solid var(--a-mu); transform: rotate(45deg); transition: transform .15s; }
details.morenotes[open] > summary::after { transform: rotate(-135deg); }
/* Money's breakdown rows: the app's chevron instead of a text triangle */
.mrowbtn > .mname::before { content: ""; width: 7px; height: 7px; top: .45em; border-right: 2px solid var(--a-mu); border-bottom: 2px solid var(--a-mu); transform: rotate(-45deg); opacity: 1; }
.mrowbtn[aria-expanded="true"] > .mname::before { content: ""; transform: rotate(45deg); }
/* the Test form's value labels at the same size as every other form label */
.inputs .tlab { font-size: var(--fs-c); color: var(--a-mu); }
/* Money's Category / Tank / Item / Who / Platform: wraps rather than cutting the last one off on a narrow phone */
@media (max-width: 400px) { .msubtabs { flex-wrap: wrap !important; } .msubtabs > .mchip { flex: 1 1 auto !important; } }
/* money spent in its own quiet hue: amber and red mean due, late and warnings only */
ha-card.app, .overlay, .bsheet { --a-spent: #a9b4ff; }
.out, .outc { color: var(--a-spent, #a9b4ff) !important; }
.mb-out, .mdot.out, .mdot2.out { background: var(--a-spent, #a9b4ff) !important; }
details.esect[open] > summary { border-bottom: 1px solid var(--a-line); margin-bottom: var(--sp2); }
.esbody { padding-bottom: var(--sp3); }
.esbody > .esec > .elabel { display: none; }
@container (min-width: 26ch) {
  .esbody .erow[data-row="wp"] { grid-template-columns: minmax(0, 2.2fr) minmax(0, 1fr) minmax(0, 1fr) 48px; }
  .esbody .erow[data-row="wp"] > * { grid-column: auto !important; grid-row: auto !important; }
  .esbody .erow[data-row="wp"] > .cust { grid-column: 1 / -1 !important; }
}
.savebar { position: sticky; bottom: 0; background: var(--a-bg); padding: var(--sp3) 0 calc(var(--sp3) + var(--ib)); z-index: 3; }
/* a field the keyboard brings into view stops clear of the sticky Save bar below and the page's header above (phone sweep,
   2026-12-25: Edit Tank's Amount box sat under Cancel / Save) */
.overlay { scroll-padding: calc(var(--it, 0px) + 64px) 0 96px; }
/* 48px tap targets in the app (the dashboard card keeps its 44px: test510) */
#recentmore, #recentnewest, .onbnav button, .onbw .onblinks .link, .shacts button { min-height: 48px !important; }
/* ---- Fold and tablet (docs/launch/fold-tablet.md, test820-823). Phone sizes are untouched: everything here sits behind a
   width AND height query, so a phone held sideways (under 500px tall) keeps its phone layout. ----
   Medium (600px+ wide, 500px+ tall: a Fold's inner screen held upright, a tablet upright): the Log and Sort sheets and the
   full-screen forms become centered dialogs with a readable width; Money keeps a readable width. */
@media (min-width: 600px) and (min-height: 500px) {
  .overlay.bsheet { align-items: center !important; justify-content: center; padding: calc(var(--it, 0px) + var(--sp5)) calc(var(--ir, 0px) + var(--sp5)) calc(max(var(--ib, 0px), var(--kb, 0px)) + var(--sp5)) calc(var(--il, 0px) + var(--sp5)) !important; } /* (clear of the status bar and taskbar, and above an iPad's keyboard: ios.js --kb; E7 #2, #8) */
  .bsheet .modal { margin: auto !important; width: 100%; max-width: 560px !important; max-height: 100%; overflow-y: auto; border-radius: var(--r4) !important; padding-bottom: var(--sp4) !important; }
  .bsheet .handle { visibility: hidden; }
  /* (the form scrolls inside its box, which starts below the status bar and ends above the taskbar: phone sweep 2026-12-25,
     Edit Tank's fields slid under the status bar on an open Fold) */
  .overlay:not(.apptab):not(.bsheet):not(.adlg):not(:has(> .tpage)) { background: rgba(0,0,0,.62) !important; padding: calc(var(--it, 0px) + var(--sp5)) calc(var(--ir, 0px) + var(--sp5)) calc(var(--ib, 0px) + var(--sp5)) calc(var(--il, 0px) + var(--sp5)) !important; overflow: clip !important; } /* (clip: a scroll made while the keyboard had it in the phone layout doesn't stay and push the form off the top) */
  .overlay:not(.apptab):not(.bsheet):not(.adlg):not(:has(> .tpage)) > .modal { max-height: 100%; overflow-y: auto; overscroll-behavior: contain; scroll-padding: 64px 0 96px; padding-bottom: var(--sp3) !important; } /* (the phone's 112px under the last button would hold the sticky Save bar up off the box's bottom) */
  .overlay:not(.apptab):not(.bsheet):not(.adlg):not(:has(> .tpage)) > .modal .savebar { padding-bottom: var(--sp3); } /* (the box already ends above the taskbar) */
  .overlay:not(.apptab):not(.bsheet):not(.adlg):not(:has(> .tpage)) > .modal { max-width: 720px !important; min-height: 0; margin: 0 auto !important; border-radius: var(--r4) !important; border: 1px solid var(--a-line) !important; }
  .overlay:not(.apptab):not(.bsheet):not(.adlg):not(:has(> .tpage)) > .modal > .mhead { border-radius: var(--r4) var(--r4) 0 0; }
  .overlay.apptab > .modal { max-width: 880px !important; margin: 0 auto; }
}
/* Expanded (840px+ wide, 500px+ tall: a Fold's inner screen sideways, a tablet sideways): the bottom bar is a rail on the
   left (index.html; --navw is its width, --navh is then 0), the screens keep a readable width with their headers lined up,
   Tanks gets more columns, and a tank opens as list + detail: the list stays on the left, the tank on the right. */
@media (min-width: 840px) and (min-height: 500px) {
  .overlay.apptab { left: var(--navw, 0px) !important; }
  .xfab { bottom: calc(16px + var(--ib) + var(--toastlift, 0px)); } /* (no bottom bar here, so it clears the taskbar itself) */
  ha-card.app > .appbar, ha-card.app > .lt { max-width: 760px; margin-left: auto; margin-right: auto; box-sizing: border-box; }
  ha-card.app > .appbar:has(~ #tanks), ha-card.app > #tanks { max-width: 1180px; }
  #tanks .tcards { grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); } /* (3 on the Fold, 4 on a tablet) */
  #tanks .trows { grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); }
  ha-card.app:has(~ #ov > .tpage) { --lpw: clamp(300px, 32vw, 400px); width: var(--lpw); max-width: var(--lpw); }
  ha-card.app:has(~ #ov > .tpage) > * { max-width: none !important; margin-left: 0 !important; margin-right: 0 !important; }
  ha-card.app:has(~ #ov > .tpage) .tcards, ha-card.app:has(~ #ov > .tpage) .trows { grid-template-columns: 1fr !important; }
  ha-card.app:has(~ #ov > .tpage) > .xfab { display: none; }
  #ov:has(> .tpage) { left: calc(var(--navw, 0px) + clamp(300px, 32vw, 400px)) !important; border-left: 1px solid var(--a-line); }
  #ov > .tpage .phthumb.phfill.phhero img.phfg { max-height: min(40vh, 420px); }
}
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; } }
.hlbtns { justify-content: flex-start; margin-top: 6px; }
`;

  // ---------- pieces ----------
  // the Siphon mark (the launcher icon's fish, drawn) and wordmark: the Tanks home screen's title
  const MARK = '<svg class="mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><defs><linearGradient id="mkbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16404b"/><stop offset="1" stop-color="#0b1f26"/></linearGradient></defs><rect width="48" height="48" rx="11" fill="url(#mkbg)"/><circle cx="11.5" cy="13" r="2.1" fill="none" stroke="#5fe0d0" stroke-width="1.4"/><circle cx="13.5" cy="18.5" r="2.7" fill="none" stroke="#5fe0d0" stroke-width="1.4"/><path d="M15 27c3-6 9-9 15-8.2 3.3.5 5.6 2.3 7 4.2l5-4.4v15.4l-5-4.4c-1.4 1.9-3.7 3.7-7 4.2C24 36.6 18 33.6 15 27z" fill="#3fc8c0"/><path d="M26 19.4c1.4-2.4 4-3.6 6.6-3.2l-1.4 3.6z" fill="#2fa9a3"/><path d="M31 23.5c1 2.3 1 4.7 0 7" fill="none" stroke="#2a9690" stroke-width="1.3" stroke-linecap="round"/><circle cx="21" cy="25.6" r="1.7" fill="#06232a"/></svg>';
  const brandTitle = () => `<h1 id="apptitle" class="brand" tabindex="-1">${MARK}<span class="wm">Siphon</span><span class="vh">: Tanks</span></h1>`;
  // with the shared app kit (apps/shared/appkit.js): one header on every main tab, as in Corkbark and Leaflitter: the Siphon
  // mark, the title, round icon-only buttons on a tonal fill (Today's date moves under the bar)
  const kitBar = (title, actions, { date = "", brand = false } = {}) => `<div class="appbar k-bar">${MARK.replace('class="mark"', 'class="mark k-bar-logo"')}<h1 id="apptitle" class="k-title" tabindex="-1">${brand ? `Siphon<span class="vh">: Tanks</span>` : esc(title)}</h1>${String(actions).replace(/class="ib"/g, 'class="ib k-hbtn tonal"')}</div>${date ? `<div class="lt kdate"><div class="d">${esc(date)}</div></div>` : ""}`;
  const appBar = (title, actions = "", { large = false, date = "", brand = false } = {}) => window.APPKIT ? kitBar(title, actions, { date: large ? date : "", brand }) : brand
    ? `<div class="appbar">${brandTitle()}${actions}</div>`
    : large
    ? `<div class="appbar"><span style="flex:1"></span>${actions}</div><div class="lt">${date ? `<div class="d">${esc(date)}</div>` : ""}<h1 id="apptitle" tabindex="-1">${esc(title)}</h1></div>`
    : `<div class="appbar"><h1 id="apptitle" tabindex="-1">${esc(title)}</h1>${actions}</div>`;
  // the one main button (the same place on every page): an icon and its word; it shrinks to the icon while scrolling down
  const xfab = (id, icon, word, label, cls = "", extra = "") => `<button class="xfab k-fab ${cls}" id="${id}" aria-label="${esc(label)}" ${extra}>${ic(icon, 24)}<span class="xl" aria-hidden="true">${esc(word)}</span></button>`;
  const ib = (id, icon, label, extra = "") => `<button class="ib" id="${id}" aria-label="${esc(label)}" ${extra}>${ic(icon)}</button>`;
  // an overflow menu: items [{id, icon, label, attrs, danger}], with an invisible backdrop that closes it
  // with the shared app kit the ⋮ menu is the kit's bottom sheet, as Corkbark's More Options and Leaflitter's Colony Tools:
  // a scrim (still #menuclose), a handle, the title and ×, the items as one group of rows (line icon, name, chevron); the
  // same #amenu role="menu" and [role="menuitem"] buttons, so the card's keys, focus and taps work as before
  const menuK = (items) => { const K = W.APPKIT, money = items.some((x) => x && x.proxy === "moneybuy");
    return `<button class="amenu-back k-mback" id="menuclose" aria-label="Close Menu" tabindex="-1"></button><div class="amenu k-msheet${money ? " up" : ""}" id="amenu" role="menu" aria-label="${money ? "Purchase Or Sale" : "More Options"}"><div class="k-sheet-head" aria-hidden="true"><div class="k-sheet-title">${money ? "Purchase Or Sale" : "More Options"}</div><button class="k-x" type="button" tabindex="-1" data-kmx="1" aria-label="Close Menu">${K.icon("close")}</button></div><div class="k-group">${items.filter(Boolean).map((x) => x.html ? x.html : `<button role="menuitem" ${x.id ? `id="${x.id}"` : ""} ${x.proxy ? `data-proxy="${x.proxy}"` : ""} ${x.attrs || ""} class="k-row${x.danger ? " danger" : ""}"><span class="k-row-av" aria-hidden="true">${ic(x.icon, 22)}</span><span class="k-row-main"><span class="k-row-t">${esc(x.label)}</span></span><span class="k-row-end" aria-hidden="true">${K.icon("chev", 20)}</span></button>`).join("")}</div></div>`; };
  const menu = (items) => W.APPKIT ? menuK(items) : `<button class="amenu-back" id="menuclose" aria-label="Close Menu" tabindex="-1"></button><div class="amenu" id="amenu" role="menu">${items.filter(Boolean).map((x) => x.html ? x.html : `<button role="menuitem" ${x.id ? `id="${x.id}"` : ""} ${x.proxy ? `data-proxy="${x.proxy}"` : ""} ${x.attrs || ""} class="${x.danger ? "danger" : ""}">${ic(x.icon, 22)}<span>${esc(x.label)}</span></button>`).join("")}</div>`;
  const KIND_ICON = { job: "clipboard", wc: "drop", topoff: "topoff", feed: "food", test: "flask", gear: "wrench", filter: "cycle", dose: "dropper", treat: "pill", quar: "health", trim: "scissors", note: "note", added: "fish", loss: "loss", health: "health", photo: "camera", expense: "receipt", sale: "dollar" };
  const GROUP_SHOW = { Invert: "Invertebrates" };
  // a tank with no photo: its frame shows water tinted by the tank's group, a waterline and a few bubbles (drawn, never a fake photo)
  const GROUP_ART = { Fish: { cls: "g-fish", icon: "fish", label: "Fish" }, Amphibian: { cls: "g-amphibian", icon: "newt", label: "Amphibian" }, Shrimp: { cls: "g-shrimp", icon: "shrimp", label: "Shrimp" }, Invert: { cls: "g-invert", icon: "shrimp", label: "Invertebrates" }, Other: { cls: "g-other", icon: "tank", label: "Tank" } };
  const WATER_ART = '<svg class="art" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden="true"><path class="wv2" d="M0 58c40-10 80-10 120 0s80 10 120 0 60-8 80-4V200H0z"/><path class="wv" d="M0 58c40-10 80-10 120 0s80 10 120 0 60-8 80-4"/><path class="wv" style="opacity:.45" d="M0 68c40-8 80-8 120 0s80 8 120 0 60-6 80-3"/><circle class="bb" cx="252" cy="150" r="6"/><circle class="bb" cx="266" cy="122" r="4"/><circle class="bb" cx="258" cy="98" r="2.5"/><circle class="bb" cx="60" cy="120" r="3"/></svg>';

  // ---------- Today ----------
  // Today: the same task due on many tanks is one row ("Feed · 24 Tanks", "Water Change · 9 Tanks Overdue") that opens
  // to each tank's row; two or more alike make a group (water changes, feedings and tests by kind; others by the task)
  const GROUP_WORD = { wc: "Water Change", topoff: "Top Off", feed: "Feed", test: "Water Test" };
  // what a bulk log's toast calls it: "✅ Logged Feeding For 11 Tanks"
  const BULK_WORD = { feed: "Feeding", wc: "Water Change", topoff: "Top Off", test: "Water Test" };
  const gkeyOf = (r) => `${GROUP_WORD[r.kind] ? r.kind : `${r.kind}|${r.title}`}|${r.late > 0 ? "late" : "due"}`;
  function todayGroups(rows) {
    const by = new Map();
    for (const r of rows) { const k = gkeyOf(r); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
    const out = [], seen = new Set();
    for (const r of rows) {
      const gkey = gkeyOf(r), g = by.get(gkey);
      if (g.length < 2) { out.push({ row: r }); continue; }
      if (seen.has(gkey)) continue;
      seen.add(gkey);
      const word = GROUP_WORD[r.kind] || r.title;
      out.push({ gkey, rows: g, kind: r.kind, late: r.late > 0, title: `${word} · ${g.length} Tanks${r.late > 0 ? " Overdue" : ""}`, log: g.every((x) => x.log) });
    }
    return out;
  }
  // ---------- Log: the shared kit's fifth tab (app only; apps/shared/appkit.js): every entry in the room, newest first, under
  // day headings, with filter chips (Corkbark's room-wide Log). Rows are the card's own log lines (_logList), so Edit (inline)
  // and Delete (tap twice) work as on a tank's Log. app.js switches to it (the card's appTab knows Tanks / Today / Money:
  // todayHtml draws this page when appTab is "log").
  const LOGF = [["all", "All", null], ["water", "Water", ["wc", "topoff", "filter"]], ["tests", "Tests", ["test"]], ["feeding", "Feeding", ["feed"]],
    ["livestock", "Livestock", ["added", "loss", "birth", "berried", "molt", "count", "spawn", "fry", "trim"]], ["health", "Health", ["dose", "treat", "health"]], ["money", "Money", ["sale", "expense"]]];
  const isoDay = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function logDay(date) {
    const now = new Date(), t = isoDay(now), y = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    if (date === t) return "Today";
    if (date === y) return "Yesterday";
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ""));
    if (!m) return "Undated";
    return `${MON[+m[2] - 1]} ${+m[3]}${+m[1] !== now.getFullYear() ? `, ${m[1]}` : ""}`;
  }
  function logHtml(card) {
    const s = card._state, m = card._model(), F = card._appFLog();
    const all = (m.logs || []).filter((l) => l && l._d).slice().sort((a, b) => String(b._d.date || "").localeCompare(String(a._d.date || "")) || (b._d.sortKey || 0) - (a._d.sortKey || 0));
    const chips = LOGF.filter(([k, , ty]) => !ty || all.some((l) => ty.includes(l._d.type)));
    const f = chips.some(([k]) => k === s.appLogF) ? s.appLogF : "all";
    const ty = (LOGF.find(([k]) => k === f) || [])[2];
    const list = ty ? all.filter((l) => ty.includes(l._d.type)) : all;
    const n = Math.max(60, +s.appLogN || 60), shown = list.slice(0, n);
    const days = [];
    for (const l of shown) { const d = logDay(l._d.date); const g = days[days.length - 1]; if (g && g.d === d) g.items.push(l); else days.push({ d, items: [l] }); }
    const K = W.APPKIT;
    const chipRow = all.length ? `<div class="alogf${K ? " k-chips" : ""}" role="group" aria-label="Show">${chips.map(([k, label]) => `<button class="fc${K ? " k-chip" : ""}" data-alogf="${k}" aria-pressed="${k === f}">${esc(label)}</button>`).join("")}</div>` : "";
    // (with the shared kit: each entry is a kit row in one card per day, its kind's icon first and no date: the heading says it)
    const rows = (items) => (K ? items.map((l) => K.logRow(card._logList(F, [l], { tanksById: m.tanksById }), ic(KIND_ICON[l._d.type] || "note", 22))).join("") : card._logList(F, items, { tanksById: m.tanksById }));
    const live0 = (m.tanks || []).filter((t) => !t.archived && !t.planned && !t.broken);
    const body = !all.length ? (K ? K.empty({ pic: ic("log", 36), title: "Nothing Logged Yet", text: "Water changes, tests, feedings and everything else you log show here, newest first.", acts: live0.length ? `<button class="k-btn pri" id="applogfirst">${ic("plus", 20)}Log Something</button>` : "" })
      : `<div class="muted" style="padding:8px 4px">Nothing Logged Yet. Water changes, tests, feedings and everything else you log show here, newest first.</div>`)
      : days.map((g) => `<div class="sect${K ? " k-sect" : ""}" role="heading" aria-level="2">${esc(g.d)}</div><div class="alog${K ? " k-group" : ""}">${rows(g.items)}</div>`).join("")
        + (list.length > n ? `<button class="primary alt" id="applogmore" style="width:100%;margin-top:12px">Show More (${list.length - n} Older)</button>` : "");
    const live = (m.tanks || []).filter((t) => !t.archived && !t.planned && !t.broken);
    return `${appBar("Log", ib("searchbtn", "search", "Search"))}<div class="apage" id="applog">${chipRow}${body}</div>${live.length ? xfab("appfab", "plus", "Log", "Log Something") : ""}`;
  }
  function logBind(card, r, s) {
    if (s.appTab !== "log") return;
    r.querySelectorAll("[data-alogf]").forEach((el) => el.addEventListener("click", () => { s.appLogF = el.dataset.alogf; s.appLogN = 0; card._render(); card._appFocus = `[data-alogf="${el.dataset.alogf}"]`; card._appDoFocus(); }));
    r.getElementById("applogmore")?.addEventListener("click", () => { s.appLogN = (Math.max(60, +s.appLogN || 60)) + 60; card._render(); });
  }
  function todayHtml(card) {
    if (card._state.appTab === "log") return logHtml(card);
    const s = card._state, d = card._appToday(), pro = card._pro(), K = W.APPKIT && typeof W.APPKIT.empty === "function" ? W.APPKIT : null;
    const total = d.due.length + d.done.length, doneN = d.done.length;
    const rowHtml = (r) => {
      const armed = !s.todaySaving && s.todayArm && s.todayArm.key === r.key && performance.now() - s.todayArm.at < 5000;
      const busy = s.busy === "today"; // (any Today save running: no second one starts beside it)
      const late = r.late > 0 ? ` · <b>Overdue ${r.late}d</b>` : ""; // (as everywhere else in the app: "Overdue 5d")
      const sub = armed ? `<span class="arm">Tap Again To Log</span>` : `${esc(r.sub)}${r.extra ? ` · ${esc(r.extra)}` : ""}${late}`;
      const said = `${esc(r.title)}, ${esc(r.sub)}${r.extra ? `, ${esc(r.extra)}` : ""}${r.late > 0 ? `, ${r.late} ${r.late === 1 ? "Day" : "Days"} Overdue` : ""}${armed ? ", Tap Again To Log" : ""}`;
      const check = r.open || !pro ? `<button class="ck" data-todayopen="${esc(r.key)}" aria-label="Open ${esc(r.sub)}: ${esc(r.title)}">${ic("chev", 22)}</button>`
        // (with the shared kit: a Done pill in the row, as Corkbark's and Leaflitter's; still tapped twice, "Tap Again" between)
        : K ? `<button class="ck k-btn pri${armed ? " armed" : ""}" data-todaycheck="${esc(r.key)}" aria-label="${armed ? "Tap Again To Log" : "Log"}: ${esc(r.title)}, ${esc(r.sub)}" ${busy ? "disabled" : ""}>${armed ? `${ic("check", 18)}Tap Again` : "Done"}</button>`
        : `<button class="ck${armed ? " armed" : ""}" data-todaycheck="${esc(r.key)}" aria-label="${armed ? "Tap Again To Log" : "Log"}: ${esc(r.title)}, ${esc(r.sub)}" ${busy ? "disabled" : ""}><i>${armed ? ic("check", 18) : ""}</i></button>`;
      return `<div class="task${K ? " k-row" : ""}" data-taskkey="${esc(r.key)}"><button class="trow${K ? " k-row-tap" : ""}" data-todayopen="${esc(r.key)}" aria-label="${said}"><span class="ti${K ? " k-row-av" : ""}">${ic(KIND_ICON[r.kind] || "note", 22)}</span><span class="tx${K ? " k-row-main" : ""}"><span class="t${K ? " k-row-t" : ""}">${esc(r.title)}</span><span class="s${K ? " k-row-sub" : ""}">${sub}</span></span></button>${check}</div>`;
    };
    const doneHtml = (r) => `<div class="task done${K ? " k-row" : ""}"><button class="trow${K ? " k-row-tap" : ""}" data-todaydone="${esc(r.tank)}" aria-label="Done: ${esc(r.title)}, ${esc(r.sub)}"><span class="ti${K ? " k-row-av" : ""}">${ic(KIND_ICON[r.kind] || "note", 22)}</span><span class="tx${K ? " k-row-main" : ""}"><span class="t${K ? " k-row-t" : ""}">${esc(r.title)}</span><span class="s${K ? " k-row-sub" : ""}">${esc(r.sub)}</span></span></button><span class="ck on" role="img" aria-label="Done"><i>${ic("check", 18)}</i></span></div>`;
    const groupHtml = (g) => {
      const open = !!(s.todayOpen && s.todayOpen[g.gkey]), key = `g:${g.gkey}`;
      // (while its save runs: "Saving 11…", the button off, never armed again: s-fishroom saw "Tap Again To Log All 6" mid-save)
      const saving = s.todaySaving && s.todaySaving.key === key ? s.todaySaving : null;
      const armed = !saving && s.todayArm && s.todayArm.key === key && performance.now() - s.todayArm.at < 5000;
      const busy = s.busy === "today";
      const names = g.rows.map((r) => r.sub), peek = names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3}` : "");
      const sub = saving ? `<span class="arm">Saving ${saving.n} Tanks…</span>` : armed ? `<span class="arm">Tap Again To Log All ${g.rows.length}</span>` : esc(peek);
      const lbl = saving ? `Saving…: ${esc(g.title)}` : `${armed ? "Tap Again To Log All" : "Log All"}: ${esc(g.title)}`;
      const check = !g.log || !pro ? "" : K ? `<button class="ck k-btn pri${armed ? " armed" : ""}" data-todaygcheck="${esc(g.gkey)}" aria-label="${lbl}" ${busy ? "disabled" : ""}>${saving ? "Saving…" : armed ? `${ic("check", 18)}Tap Again` : "Done"}</button>`
        : `<button class="ck${armed ? " armed" : ""}" data-todaygcheck="${esc(g.gkey)}" aria-label="${lbl}" ${busy ? "disabled" : ""}><i>${armed ? ic("check", 18) : ""}</i></button>`;
      const head = `<div class="task tgroup${open ? " open" : ""}${K ? " k-row" : ""}"><button class="trow${K ? " k-row-tap" : ""}" data-tgopen="${esc(g.gkey)}" aria-expanded="${open}" aria-label="${esc(g.title)}: ${esc(names.join(", "))}${armed ? ", Tap Again To Log All" : ""}"><span class="ti${K ? " k-row-av" : ""}">${ic(KIND_ICON[g.kind] || "note", 22)}</span><span class="tx${K ? " k-row-main" : ""}"><span class="t${K ? " k-row-t" : ""}">${esc(g.title)}</span><span class="s${K ? " k-row-sub" : ""}">${sub}</span></span><span class="gchev" aria-hidden="true">${ic("chev", 20)}</span></button>${check}</div>`;
      const kids = open ? `<div class="tgkids" role="group" aria-label="${esc(g.title)}">${g.rows.map(rowHtml).join("")}</div>` : "";
      return K && open ? `<div class="k-rowx">${head}${kids}</div>` : head + kids;
    };
    const listHtml = (rows) => todayGroups(rows).map((x) => (x.row ? rowHtml(x.row) : groupHtml(x))).join("");
    const dueNow = d.due.filter((r) => r.kind !== "feed"), feeding = d.due.filter((r) => r.kind === "feed");
    // (with the shared kit: each section's rows in one card under a kit heading; Coming Up's days are rows' first line)
    const grp = (title, html, id) => (html ? `<section aria-labelledby="${id}"><h2 class="gh${K ? " k-sect" : ""}" id="${id}">${esc(title)}</h2>${K ? `<div class="k-group">${html}</div>` : html}</section>` : "");
    const upcoming = K ? d.upcoming.map((g) => g.rows.map((r) => `<div class="task k-row"><button class="trow k-row-tap" data-todayopen="${esc(r.key)}" data-upcoming="1" aria-label="${esc(g.label)}: ${esc(r.title)}, ${esc(r.sub)}"><span class="ti k-row-av">${ic(KIND_ICON[r.kind] || "note", 22)}</span><span class="tx k-row-main"><span class="t k-row-t">${esc(r.title)}</span><span class="s k-row-sub">${esc(g.label)} · ${esc(r.sub)}</span></span></button></div>`).join("")).join("")
      : d.upcoming.map((g) => `<h3 class="gh" style="font-weight:500;margin-top:12px">${esc(g.label)}</h3>${g.rows.map((r) => `<div class="task"><button class="trow" data-todayopen="${esc(r.key)}" data-upcoming="1" aria-label="${esc(g.label)}: ${esc(r.title)}, ${esc(r.sub)}"><span class="ti">${ic(KIND_ICON[r.kind] || "note", 22)}</span><span class="tx"><span class="t">${esc(r.title)}</span><span class="s">${esc(r.sub)}</span></span></button></div>`).join("")}`).join("");
    // open health cases (the Health Log): one row each, opening its tank
    const hl = card.hlOpenAll ? card.hlOpenAll() : [];
    const hlSec = grp("Health", hl.map((x) => `<div class="task${K ? " k-row" : ""}"><button class="trow${K ? " k-row-tap" : ""}" data-open="${esc(x.uid)}" aria-label="Health Case: ${esc(x.title)}, ${esc(x.tank)}${x.day ? `, Day ${x.day}` : ""}"><span class="ti${K ? " k-row-av" : ""}">${ic("health", 22)}</span><span class="tx${K ? " k-row-main" : ""}"><span class="t${K ? " k-row-t" : ""}">${esc(x.title)}</span><span class="s${K ? " k-row-sub" : ""}">${esc(x.tank)}${x.day ? ` · Day ${x.day}` : ""}</span></span></button></div>`).join(""), "thealth");
    // water values out of range in each tank's latest test (its targets, or the species guide's range): first, one row a tank (test5931)
    const oor = card.appOutRange ? card.appOutRange() : [];
    const oorSec = grp("Out Of Range", oor.map((x) => `<div class="task oor${K ? " k-row" : ""}"><button class="trow${K ? " k-row-tap" : ""}" data-open="${esc(x.uid)}" aria-label="Out Of Range: ${esc(x.text)}, ${esc(x.tank)}. ${esc(x.why)}"><span class="ti${K ? " k-row-av" : ""}">${ic("warn", 22)}</span><span class="tx${K ? " k-row-main" : ""}"><span class="t${K ? " k-row-t" : ""}">${esc(x.text)}</span><span class="s${K ? " k-row-sub" : ""}">${esc(x.tank)} · ${esc(x.why)}</span></span></button></div>`).join(""), "toor");
    const body = oorSec + (!total && !d.upcoming.length
      ? (() => { // no tank has a schedule ("No Reminders" at setup): say so, not "All Caught Up"
        const live = card._model().tanks.filter((t) => !t.archived && !t.broken && !t.planned);
        const sched = live.some((t) => +t.wcDays > 0 || +t.testDays > 0 || +t.feedDays > 0 || (t.gear || []).some((g) => +g.every > 0) || (Array.isArray(t.doses) && t.doses.length) || (t.jobList || []).some((j) => !j.paused && !j.finished));
        const logBtn = live.length ? `<button class="k-btn pri" id="todayfirst">${ic("plus", 20)}Log Something</button>` : "";
        if (K) return live.length && !sched ? K.empty({ pic: ic("today", 36), title: "Nothing Scheduled Yet", text: "Set how often you change water in a tank's Edit Tank → Schedules, and it shows here when it's due.", acts: logBtn, cls: "tempty" })
          : K.empty({ pic: ic("check", 36), title: "All Caught Up", text: "Nothing is due in the next week.", acts: logBtn, cls: "tempty" });
        return live.length && !sched ? `<div class="tempty">${ic("check")}<b>Nothing Scheduled Yet</b>Set how often you change water in a tank's Edit Tank → Schedules, and it shows here when it's due.</div>`
          : `<div class="tempty">${ic("check")}<b>All Caught Up</b>Nothing is due in the next week.</div>`; })() + hlSec
      : `${total ? `<div class="prog"><div class="bar" role="progressbar" aria-label="Done Today" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${doneN}" aria-valuetext="${doneN} Of ${total} Done"><i style="width:${total ? Math.round((100 * doneN) / total) : 0}%"></i></div><span>${doneN} Of ${total} Done</span></div>` : K ? K.empty({ pic: ic("check", 36), title: "Nothing Due Today", text: "What's coming up this week is below.", cls: "tempty" }) : `<div class="tempty" style="margin-top:8px">${ic("check")}<b>Nothing Due Today</b></div>`}
        ${grp("Due Now", listHtml(dueNow), "tdue")}${grp("Feeding", listHtml(feeding), "tfeed")}${hlSec}${grp("Done Today", d.done.map(doneHtml).join(""), "tdone")}
        ${!pro && d.due.some((r) => !r.open) ? `<div class="todayfoot"><button class="primary alt" id="todaypro">${ic("star", 20)}Log These From Here With Siphon Pro</button></div>` : ""}
        ${grp("Upcoming", upcoming, "tup")}`);
    // supplies running low: one quiet line, each name opens its supply
    const runLow = (d.runLow || []).length ? `<div class="todayrun" role="group" aria-label="Running Low"><span class="trl">Running Low:</span>${d.runLow.map((x) => `<button class="trb" data-supopen="${esc(x.uid)}" aria-label="${esc(x.name)}, ${esc(x.when)}">${esc(x.name)}${x.when ? ` · ${esc(x.when)}` : ""}</button>`).join("")}</div>` : "";
    return `${appBar("Today", ib("searchbtn", "search", "Search"), { large: true, date: d.dateLong })}<div class="apage" id="today">${body}${runLow}</div>`;
  }

  // ---------- Tanks ----------
  function tankCard(card, t, hasPhoto) {
    const f = card._appCardFacts(t);
    const ph = card._phThumbFill ? card._phThumbFill(t) : "";
    const g = GROUP_ART[t.group] || GROUP_ART.Other, P = PH(card);
    const add = !hasPhoto && ph && P && P.available() && !t.archived && card._phBtn ? card._phBtn(P.tankKey(t.id), t.name, `${ic("camera", 20)}Add Photo`).replace('class="phbtn"', 'class="phbtn addph"').replace(/aria-label="Add Photo: /, 'aria-label="Add Photo For ') : "";
    // (no photo, known: hasPhoto false, or photos can't be kept here): a short strip; the photo painter changes it if one comes
    const noph = W.APPKIT && (hasPhoto === false || !(P && P.available()));
    return `<div class="tcw">${add}<button class="tc${W.APPKIT ? " k-pcard" : ""}${noph ? " k-pcard-noph" : ""}" data-open="${esc(t.uid)}" aria-label="${esc(t.name)}${f.size ? `, ${esc(f.size)}` : ""}${f.status ? `, ${esc(f.status)}` : ""}${f.oor ? `, ${esc(f.oor)}` : ""}"><span class="fr">${ph}<span class="noph ${g.cls}" aria-hidden="true">${WATER_ART}<span class="gic">${ic(g.icon)}${esc(g.label)}</span></span></span>
      <span class="bd"><span class="nm"><b>${esc(t.name)}</b>${f.size ? `<span class="sz">${esc(f.size)}</span>` : ""}${f.badge || ""}${card._isPaused(t) ? ` <span class="ptag">Pro Ended</span>` : ""}
      ${f.status ? `<span class="due lv-${f.level}"><i></i>${esc(f.status)}</span>` : ""}
      ${f.chips.length ? `<span class="chips">${f.chips.map((c) => `<span class="${c.warn ? "warn" : ""}">${ic(c.icon, 15)}${esc(c.text)}</span>`).join("")}</span>` : ""}${f.hab ? `<span class="habline">${f.hab}</span>` : ""}</span>
      ${f.temp ? `<span class="tchip">${ic("thermo", 16)}${esc(f.temp)}</span>` : ""}<span class="go">${ic("chev", 22)}</span></span></button></div>`;
  }
  // the shared app kit's row (apps/shared/appkit.js .k-row.k-card): the tank's own photo as its 48px avatar, its group's
  // emoji when it has none (with the small Add Photo camera on it), the name and size, the status dot and words, a chevron
  const GROUP_EMOJI = { Fish: "🐟", Amphibian: "🦎", Shrimp: "🦐", Invert: "🦀", Other: "🌿" };
  function tankRowKit(card, t, hasPhoto) {
    const f = card._appCardFacts(t), P = PH(card), lv = f.level === "late" ? "late" : f.level === "due" ? "warn" : "";
    const add = !hasPhoto && P && P.available() && !t.archived && t.id && card._phBtn ? card._phBtn(P.tankKey(t.id), t.name, ic("camera", 20)).replace('class="phbtn"', 'class="phbtn addmini"').replace(/aria-label="Add Photo: /, 'aria-label="Add Photo For ') : "";
    const av = hasPhoto && card._phThumbFill ? card._phThumbFill(t) : `<span class="kemo">${GROUP_EMOJI[t.group] || GROUP_EMOJI.Other}</span>`;
    return `<div class="trw${add ? " hasadd" : ""}"><button class="tr k-row k-card" data-open="${esc(t.uid)}" aria-label="${esc(t.name)}${f.size ? `, ${esc(f.size)}` : ""}${f.status ? `, ${esc(f.status)}` : ""}${f.oor ? `, ${esc(f.oor)}` : ""}"><span class="k-row-av" aria-hidden="true">${av}</span>
      <span class="k-row-main"><span class="k-row-t">${esc(t.name)}${f.size ? `<span class="k-sz">${esc(f.size)}</span>` : ""}${card._isPaused(t) ? ` <span class="ptag">Pro Ended</span>` : ""}</span>${f.status ? `<span class="k-row-sub due lv-${f.level}${lv ? ` ${lv}` : ""}"><i class="k-dot${lv ? ` ${lv}` : ""}"></i>${esc(f.status)}</span>` : ""}${f.oor ? `<span class="k-row-sub due oorln lv-due warn"><i class="k-dot warn"></i>${esc(f.oor)}</span>` : ""}</span><span class="k-chev">${ic("chev", 20)}</span></button>${add}</div>`;
  }
  // a tank without a photo: one compact row (drawn water as its thumbnail), with a small Add Photo button
  function tankRow(card, t) {
    const f = card._appCardFacts(t), g = GROUP_ART[t.group] || GROUP_ART.Other, P = PH(card);
    const add = P && P.available() && !t.archived && t.id && card._phBtn ? card._phBtn(P.tankKey(t.id), t.name, ic("camera", 20)).replace('class="phbtn"', 'class="phbtn addmini"').replace(/aria-label="Add Photo: /, 'aria-label="Add Photo For ') : "";
    return `<div class="trw${add ? " hasadd" : ""}"><button class="tr" data-open="${esc(t.uid)}" aria-label="${esc(t.name)}${f.size ? `, ${esc(f.size)}` : ""}${f.status ? `, ${esc(f.status)}` : ""}${f.oor ? `, ${esc(f.oor)}` : ""}"><span class="trth noph ${g.cls}" aria-hidden="true">${WATER_ART}${ic(g.icon, 22)}</span>
      <span class="trtx"><span class="trnm"><b>${esc(t.name)}</b>${f.size ? `<span class="sz">${esc(f.size)}</span>` : ""}${card._isPaused(t) ? ` <span class="ptag">Pro Ended</span>` : ""}</span>${f.status ? `<span class="due lv-${f.level}"><i></i>${esc(f.status)}</span>` : ""}${f.oor ? `<span class="due oorln lv-due"><i></i>${esc(f.oor)}</span>` : ""}</span><span class="go">${ic("chev", 22)}</span></button>${add}</div>`;
  }
  // ---------- Tanks: sort (a per-phone choice, like the app's other choices: fishroom/pref.tankSort) ----------
  const SORTS = [["photos", "Photos First"], ["name", "Name A–Z"], ["due", "Next Due First"], ["size", "Biggest First"], ["new", "Newest First"], ["custom", "Custom Order"]];
  const SORT_TOAST = { photos: "Sorted: Photos First", name: "Sorted By Name", due: "Sorted By Next Due", size: "Sorted By Size", new: "Sorted By Newest", custom: "Sorted: Custom Order" };
  const SORT_KEY = "fishroom/pref.tankSort";
  function sortPref() {
    try { const v = JSON.parse(W.localStorage.getItem(SORT_KEY) || "{}") || {}; return { mode: SORTS.some(([k]) => k === v.mode) ? v.mode : "photos", order: Array.isArray(v.order) ? v.order.map(String) : [] }; }
    catch (e) { return { mode: "photos", order: [] }; }
  }
  // List or Photo Cards (the shared kit's switch on Tanks), a per-phone choice; none saved: Photo Cards once any tank has a photo
  const VIEW_KEY = "fishroom/pref.tankView";
  const viewPref = () => { const v = W.APPKIT ? W.APPKIT.pref(VIEW_KEY) : null; return v === "list" || v === "cards" ? v : null; };
  function sortSave(v) { try { W.localStorage.setItem(SORT_KEY, JSON.stringify({ mode: v.mode, order: v.order })); return true; } catch (e) { return false; } }
  // (the one size reader, ARC.tankGal in animal-room-cards.js: the sort sees the same size as every other feature)
  const galOf = (t) => (window.ARC.tankGal ? window.ARC.tankGal(t) : null);
  const byName = (a, b) => String(a.name || "").localeCompare(String(b.name || ""), "en", { sensitivity: "base" });
  function sortTanks(list, pref) {
    const L = list.slice(), last = (x) => (x == null ? 1 : 0);
    if (pref.mode === "due") return L.sort((a, b) => last(a.nextWc) - last(b.nextWc) || String(a.nextWc || "").localeCompare(String(b.nextWc || "")) || byName(a, b));
    if (pref.mode === "size") return L.sort((a, b) => { const x = galOf(a), y = galOf(b); return last(x) - last(y) || (y || 0) - (x || 0) || byName(a, b); });
    if (pref.mode === "new") { const d = (t) => (/^\d{4}-\d{2}-\d{2}$/.test(String(t.started || "")) ? t.started : null); return L.sort((a, b) => last(d(a)) - last(d(b)) || String(d(b) || "").localeCompare(String(d(a) || "")) || byName(a, b)); }
    if (pref.mode === "custom") { const at = (t) => { const i = pref.order.indexOf(String(t.uid)); return i < 0 ? 1e6 : i; }; return L.sort((a, b) => at(a) - at(b) || byName(a, b)); }
    return L.sort(byName); // Photos First and Name A–Z (the photo tanks come first either way: they're the cards)
  }
  // which tanks have a photo: the card's photo cache; the ones not looked up yet are looked up once, then Tanks draws again
  function photoState(card, list) {
    const P = PH(card), out = {};
    if (!P || !P.available()) return out;
    if (card._phRev !== P.rev) { card._phNewest = Object.create(null); card._phRev = P.rev; }
    const N = card._phNewest = card._phNewest || Object.create(null), need = [];
    for (const t of list) { if (!t.id) continue; const k = P.tankKey(t.id); if (k in N) out[t.uid] = !!(N[k] && (P.ok ? P.ok(N[k]) : P.validData(N[k].data))); else need.push(k); }
    if (need.length && !card._appPhLook) {
      card._appPhLook = true;
      Promise.all(need.map((k) => P.list(k).then((l) => { N[k] = l[0] || null; }, () => { N[k] = null; }))).then(() => {
        card._appPhLook = false;
        const s = card._state;
        if (card.isConnected && (s.appTab || "tanks") === "tanks" && !s.open && !s.modal && !s.logSheet && !s.sortSheet) card._render();
      });
    }
    return out;
  }
  function sortSheet(card, list) {
    const pref = sortPref(), custom = pref.mode === "custom", L = custom ? sortTanks(list, pref) : [];
    return `<div class="overlay bsheet" id="sortov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="sortsheett"><div class="handle" aria-hidden="true"></div>
      <div class="mhead"><div class="mtitle" id="sortsheett" tabindex="-1" role="heading" aria-level="2">Sort Tanks</div><button class="x" id="sortclose" aria-label="Close">${ic("close")}</button></div>
      <div class="sorts" role="radiogroup" aria-label="Sort Tanks">${SORTS.map(([k, n]) => `<button class="srt" role="radio" data-sort="${k}" aria-checked="${pref.mode === k}" tabindex="${pref.mode === k ? 0 : -1}"><span class="rd" aria-hidden="true"></span>${n}</button>`).join("")}</div>
      ${custom ? `<div class="bsm">Drag a tank by its handle, or use the arrows.</div><ol class="corder" aria-label="Custom Order">${L.map((t, i) => `<li class="co" data-cuid="${esc(t.uid)}"><span class="grip" aria-hidden="true">${ic("menu", 20)}</span><span class="con">${esc(t.name)}</span><button class="ib cmove" data-cmove="-1" aria-label="Move ${esc(t.name)} Up" ${i ? "" : 'disabled aria-disabled="true"'}>${ic("chev", 20)}</button><button class="ib cmove dn" data-cmove="1" aria-label="Move ${esc(t.name)} Down" ${i < L.length - 1 ? "" : 'disabled aria-disabled="true"'}>${ic("chev", 20)}</button></li>`).join("")}</ol>` : ""}
    </div></div>`;
  }
  function tanksHtml(card, ctx) {
    const s = card._state, live = ctx.live;
    const groups = [...new Set(live.map((t) => t.group || "Other"))];
    // the filter row's last chip, Supplies, shows the room's Supplies (Shopping List) and Room Equipment in place of the
    // tanks: one tap from the top of Tanks, never at the end of a long tank list (D8 #5)
    const pick = groups.includes(s.appGroup) || s.appGroup === "supplies" ? s.appGroup : "all";
    // (with the shared kit: Corkbark's pills with a quiet count, no check mark)
    const chip = (k, label, n) => W.APPKIT ? `<button class="fc k-chip" data-appgroup="${esc(k)}" aria-pressed="${pick === k}">${W.APPKIT.chipN(esc(label), n)}</button>` : `<button class="fc" data-appgroup="${esc(k)}" aria-pressed="${pick === k}">${pick === k ? ic("check", 18) : ""}${esc(label)} ${n}</button>`;
    const pref = sortPref(), has = photoState(card, live);
    const shown0 = sortTanks(live.filter((t) => pick === "all" || (t.group || "Other") === pick), pref);
    const shown = shown0.filter((t) => !card._isPaused(t)).concat(shown0.filter((t) => card._isPaused(t))); // (paused tanks after the active ones)
    const withPh = shown.filter((t) => !t.broken && has[t.uid]), noPh = shown.filter((t) => t.broken || !has[t.uid]);
    const K = W.APPKIT, view = viewPref() || (live.some((t) => has[t.uid]) ? "cards" : "list");
    // (with the shared kit: the 4-up stat strip, Your Tanks with the List / Photo Cards switch, then every tank as a kit row or
    // a big photo card; the photo tanks first either way, in the sort picked)
    const kitStrip = () => {
      const d = card._appToday ? card._appToday() : { due: [] }, late = d.due.filter((r) => r.late > 0).length, dueN = d.due.length - late;
      const fishN = live.reduce((n, t) => n + (t.livestock || []).reduce((m, x) => m + (x && +x.count > 0 ? +x.count : 0), 0), 0);
      // (the strip is a button to Today, as Corkbark's and Leaflitter's are: the due work is what you tap it for)
      return `<div class="kmain">${K.stats([[live.length, live.length === 1 ? "Tank" : "Tanks"], [dueN, "Due Today", dueN ? "warn" : ""], [late, "Overdue", late ? "late" : ""], [fishN ? fishN.toLocaleString("en-US") : "—", "Livestock"]], `data-gotoday aria-label="Today: ${dueN + late} Due${late ? `, ${late} Overdue` : ""}. ${live.length} ${live.length === 1 ? "Tank" : "Tanks"}${fishN ? `, ${fishN.toLocaleString("en-US")} Livestock` : ""}"`)}</div>`;
    };
    const kitList = () => {
      const all = withPh.concat(noPh);
      const list = view === "cards" ? `<div class="tcards k-pcards">${all.map((t) => (t.broken ? card._tile(t) : tankCard(card, t, has[t.uid]))).join("")}</div>`
        : `<div class="trows k-rows">${all.map((t) => (t.broken ? card._tile(t) : tankRowKit(card, t, !!has[t.uid]))).join("")}</div>`;
      // (Planned follows the same List / Photo Cards choice: Dec 30 2026, a planned tank with no photo was a tall empty card)
      const pl = (ctx.planned || []), hasP = pl.length ? photoState(card, pl) : {};
      const plannedHtml = !pl.length ? "" : `${card._sect("Planned", { major: true })}${view === "cards" ? `<div class="tcards k-pcards" style="padding:0">${pl.map((t) => (t.broken ? card._tile(t) : tankCard(card, t, !!hasP[t.uid]))).join("")}</div>`
        : `<div class="trows k-rows">${pl.map((t) => (t.broken ? card._tile(t) : tankRowKit(card, t, !!hasP[t.uid]))).join("")}</div>`}`;
      return `<div class="kmain"><div class="k-listhead"><h2 class="k-sect">Your Tanks</h2>${K.viewSwitch(view, "Show Tanks As")}</div>${list}</div>${ctx.planned ? (plannedHtml ? `<div class="kmain">${plannedHtml}</div>` : "") : ""}<div style="padding:0 16px">${ctx.planned ? "" : ctx.plannedHtml}${ctx.archivedHtml}</div>`; // (Planned in the list's own column: same width as Your Tanks)
    };
    const acts = ib("searchbtn", "search", "Search") + (ctx.tanks.length ? ib("addtankbtn", "plus", "Add A Tank") : "") + ib("appmenu", "vmore", "More Options", `aria-haspopup="menu" aria-expanded="${s.appMenu === "tanks"}"`);
    const body = !ctx.tanks.length ? ctx.welcome
      : `${W.APPKIT ? kitStrip() : ""}<div class="filters${W.APPKIT ? " k-chips" : ""}" role="group" aria-label="Show">${chip("all", groups.length > 1 ? "All" : "Tanks", live.length)}${groups.length > 1 ? groups.map((g) => chip(g, GROUP_SHOW[g] || g, live.filter((t) => (t.group || "Other") === g).length)).join("") : ""}<button class="fc${W.APPKIT ? " k-chip" : ""}" data-appgroup="supplies" aria-pressed="${pick === "supplies"}">${pick === "supplies" && !W.APPKIT ? ic("check", 18) : ""}Supplies</button></div>
        ${pick === "supplies" ? `<div style="padding:0 16px" id="supview">${ctx.suppliesHtml}</div>` : K ? kitList() : `${withPh.length ? `<div class="tcards">${withPh.map((t) => tankCard(card, t, true)).join("")}</div>` : ""}
        ${noPh.length && withPh.length ? `<h3 class="trhead">No Photo Yet</h3>` : ""}
        ${noPh.length ? `<div class="trows">${noPh.map((t) => (t.broken ? card._tile(t) : tankRow(card, t))).join("")}</div>` : ""}
        <div style="padding:0 16px">${ctx.plannedHtml}${ctx.archivedHtml}</div>`}`; // (purchases and sales with no tank: on Money)
    const m = s.appMenu === "tanks" ? menu([
      { id: "buyopen", icon: "receipt", label: "Log A Purchase" }, { id: "saleopen", icon: "dollar", label: "Log A Sale" },
      ctx.orders ? { id: "ordersopen", icon: "box", label: `On Order (${ctx.orders})` } : null,
      ctx.rack ? { id: "rackwc", icon: "drop", label: "Change All Shrimp Tanks" } : null,
      ctx.calc ? { id: "calcopen", icon: "calc", label: "Calculators" } : null, card._rgOpen ? { id: "rgmenu", icon: "wrench", label: "Add Room Equipment" } : null, W.ARC.GUIDE ? { id: "sgdopen", icon: "leaf", label: "Species & Plant Guide" } : null, card._plnOn && card._plnOn() ? { id: "plnopen", icon: "fish", label: "Plan A Tank" } : null, W.ARC.BREED && W.ARC.BREED.any(card) ? { id: "bropen", icon: "egg", label: "Breeding" } : null, { id: "exportopen", icon: "download", label: "Export" },
      live.length > 1 ? { id: "sortopen", icon: "tune", label: "Sort Tanks" } : null,
    ]) : "";
    return `${appBar("Tanks", acts, { brand: true })}<div class="apage" id="tanks">${ctx.sampleBanner ? `<div style="padding:0 16px">${ctx.sampleBanner}</div>` : ""}${body}</div>${m}`;
  }

  // ---------- tank page ----------
  // the Photos tab: the tank's photos, then each livestock row's and plant's that has any (cards/phototimeline.js draws them)
  function ptlHost(card, t) {
    const P = PH(card), started = /^\d{4}-\d{2}-\d{2}/.test(String(t.started || "")) ? String(t.started).slice(0, 10) : /^\d{4}-\d{2}-\d{2}/.test(String(t.added || "")) ? String(t.added).slice(0, 10) : "";
    const facts = card._appCardFacts ? card._appCardFacts(t) : {}, sub = [facts.size, t.group ? GROUP_SHOW[t.group] || t.group : ""].filter(Boolean).join(" · ");
    const g = [{ key: P.tankKey(t.id), label: t.name, start: started, ageWord: "Tank Age", sub }];
    (t.livestock || []).forEach((x) => { if (x && x.name != null && card._phRid) g.push({ key: P.rowKey(t.id, card._phRid(t, x)), label: String(x.name), sub: t.name }); });
    (Array.isArray(t.plants2) ? t.plants2 : []).forEach((x) => { if (x && x.id != null) g.push({ key: P.plantKey(t.id, x.id), label: String(x.name || "Plant"), sub: t.name }); });
    return `<div class="ptl" data-ptl="${esc(JSON.stringify(g))}" data-ptl-name="${esc(t.name)}" data-ptl-sub="${esc(sub)}" data-ptl-brand="Siphon"></div>`;
  }
  // the tank page's Status rows with the kit: what a status tile above already says isn't said again (Last Water Change,
  // Last Fed and Last Tested each have a tile; Last Top Off (its inches), Last Filter Clean, Started and the rest stay)
  const TILE_ROW = { "Water Change": "Last Water Change", Feeding: "Last Fed", "Last Test": "Last Tested" };
  const statusLeft = (html, cards) => cards.reduce((h, c) => (TILE_ROW[c.label] ? h.replace(new RegExp(`<div class="kv"><span>${TILE_ROW[c.label]}</span>[\\s\\S]*?</div>\\s*`), "") : h), String(html || ""));
  // the tank page's quick actions with the kit (R12, Dec 29 2026: 10-14 buttons was too many): one tile per job, at most 6
  // (3 across), always in one order (Water Change, Fed, Test, Top Off, Dose, Filter, Trim, Treat, Molted: test5932); with more than 6 jobs
  // the 6th is More (the Log tab, every option). A job with presets is one tile with a pop-up menu of the card's own buttons
  // (Water Change 10 / 30 / 50% and Other Amount…, Top Off and its amounts and Other Amount…, each saved dose and Other…,
  // each animal that molted): a tap on a choice saves it with Undo, as the button did. One-button jobs (Fed, Test, Filter,
  // Trim, Treat) stay as they were. Buttons of jobs past the 6th stay in the page, hidden, as the Log tab offers them.
  const QJOB = [["wc", "Water Change", "drop"], ["topoff", "Top Off", "topoff"], ["dose", "Dose", "dropper"], ["molt", "Molted", "shrimp"], ["feed", "Fed"], ["test", "Test"], ["filter", "Filter"], ["trim", "Trim"], ["treat", "Treat"]];
  function quickFold(t, html) {
    const K = W.APPKIT, B = String(html).match(/<button\b[\s\S]*?<\/button>/g) || [];
    const has = (b, a) => new RegExp(`\\sdata-${a}(=|\\s|>)`).test(b), val = (b, a) => { const m = new RegExp(`\\sdata-${a}="([^"]*)"`).exec(b); return m ? m[1] : null; };
    const jobs = [];
    const job = (k) => { let j = jobs.find((x) => x.k === k); if (!j) { j = { k, at: jobs.length, btns: [] }; jobs.push(j); } return j; };
    for (const b of B) {
      const k = has(b, "wc") ? "wc" : has(b, "top") || has(b, "topin") ? "topoff" : has(b, "dose") || has(b, "doseform") ? "dose" : has(b, "molt") ? "molt" : has(b, "feed") ? "feed" : has(b, "test") ? "test"
        : val(b, "ft") === "filter" ? "filter" : val(b, "ft") === "trim" || has(b, "trimform") ? "trim" : has(b, "treat") ? "treat" : `x${jobs.length}`;
      job(k).btns.push(b);
    }
    const PRI = ["wc", "feed", "test", "topoff", "dose", "filter", "trim", "treat", "molt"], pri = (j) => { const i = PRI.indexOf(j.k); return i < 0 ? PRI.length + j.at : i; }; // (a new tank: Water Change first)
    // (s-shrimp, low vision at 2x text, and s-betta: the tiles moved about between visits as jobs came due and counts changed,
    // so they couldn't be found by place. A fixed order now: the card's, whatever is due or logged most; test5932)
    jobs.sort((a, b) => pri(a) - pri(b));
    const more = jobs.length > 6, shown = more ? jobs.slice(0, 5) : jobs, rest = more ? jobs.slice(5) : [];
    const pill = (b) => b.replace(/class="qb\b/, 'class="qb k-pill');
    let menus = "";
    const tiles = shown.map((j) => {
      const def = QJOB.find((x) => x[0] === j.k), other = j.k === "wc" ? `<button class="qb k-qother" data-tlog="wc">Other Amount…</button>` : j.k === "topoff" ? `<button class="qb k-qother" data-tlog="topoff">Other Amount…</button>`
        : j.k === "dose" && !j.btns.some((b) => has(b, "doseform")) ? `<button class="qb k-qother" data-doseform="1">Other…</button>` : "";
      if (!K || !K.qmenu || !def || !def[2] || j.btns.length + (other ? 1 : 0) < 2) return j.btns.map(pill).join("");
      const m = K.qmenu({ key: `t-${j.k}`, label: def[1], ic: ic(def[2], 20), items: j.btns.join("") + other, cls: "qb", attrs: `data-qjob="${j.k}"${j.btns.every((b) => / disabled[ >]/.test(b)) ? " disabled" : ""}` });
      menus += m.menu; return m.tile;
    }).join("") + (more ? `<button class="qb k-pill" data-tlog="more" aria-label="More: Everything You Can Log">${ic("plus", 20)}More</button>` : "");
    return `<div class="quick k-pills k-q6" role="group" aria-label="Log Something">${tiles}</div>${menus}${rest.length ? `<div class="k-qhide" hidden>${rest.map((j) => j.btns.join("")).join("")}</div>` : ""}`;
  }
  function tankPage(card, t, p) {
    // (Photos: the Photo Timeline, cards/phototimeline.js, where the app loaded it)
    const ptlOn = !!(W.ARC.photoTL && PH(card) && PH(card).available() && t.id);
    const TABS = [["overview", "Overview"], ["water", "Water"], ["livestock", "Livestock"], ...(ptlOn ? [["photos", "Photos"]] : []), ["log", "Log"]];
    const s = card._state, tab = TABS.some((x) => x[0] === s.ttab) ? s.ttab : "overview";
    const panel = (k, html) => `<div class="tpanel" role="tabpanel" id="tp-${k}" aria-labelledby="tt-${k}" ${k === tab ? "" : "hidden"}>${html}</div>`;
    const facts = card._appCardFacts(t), cards = card._appStatusCards(t);
    // (with the shared app kit, the page is the kit's detail page: the bar, a hero, quick actions as one row of pills above
    // the underline tabs, 2-up status tiles, sections as kit headings and groups; see kitDetail for the parts drawn by the card)
    const K = W.APPKIT, kl = (l) => (l === "due" ? "due warn" : l || "");
    // (each tile is a button: a tap opens that job's form on the Log tab, the form Log Something uses; a filter's tile its
    // Filter Clean form, another piece of gear its own buttons on the Overview; nothing is logged until the form is saved)
    const tAct = (c) => (c.tlog === "wc" ? "Log Water Change" : c.tlog === "topoff" ? "Log Top Off" : c.tlog === "feed" ? "Log Feeding" : c.tlog === "test" ? "Log Water Test" : c.tlog === "gear" ? (c.filter ? "Log Filter Clean" : `Go To ${c.sub}`) : "");
    const tAria = (c) => `${c.label}: ${c.value}${c.sub ? `, ${c.sub.replace(/\s+·\s+/g, ", ")}` : ""}. ${tAct(c)}`;
    const nexts = cards.length ? (K ? `<div class="nexts k-tiles">${cards.map((c) => (c.tlog && !t.archived
      ? `<button type="button" class="nc k-tile k-tact ${kl(c.level)}" data-tlog="${esc(c.tlog)}"${c.gear ? ` data-tgear="${esc(c.gear)}"` : ""} aria-label="${esc(tAria(c))}"><span class="l k-tile-l" aria-hidden="true">${ic(c.icon, 18)}${esc(c.label)}</span><span class="v k-tile-v" aria-hidden="true">${esc(c.value)}</span>${c.sub ? `<span class="s k-tile-s" aria-hidden="true">${esc(c.sub)}</span>` : ""}</button>`
      : `<div class="nc k-tile ${kl(c.level)}"><div class="l k-tile-l">${ic(c.icon, 18)}${esc(c.label)}</div><div class="v k-tile-v">${esc(c.value)}</div>${c.sub ? `<div class="s k-tile-s">${esc(c.sub)}</div>` : ""}</div>`)).join("")}</div>`
      : `<div class="nexts">${cards.map((c) => `<div class="nc ${c.level || ""}"><div class="l">${ic(c.icon, 18)}${esc(c.label)}</div><div class="v">${esc(c.value)}</div>${c.sub ? `<div class="s">${esc(c.sub)}</div>` : ""}</div>`).join("")}</div>`) : "";
    // (the quick buttons' rows as one scrolling row of pills under the hero; anything else drawn with them stays on the Overview)
    let qBtns = "";
    const qRest = K ? String(p.quickHtml || "").replace(/<div class="quick[^"]*">([\s\S]*?)<\/div>/g, (m, inner) => { qBtns += inner; return ""; }) : "";
    const quickK = qBtns ? quickFold(t, qBtns) : "";
    const photosOn = PH(card) && PH(card).available();
    const addPh = photosOn && !t.archived ? `<div class="addphoto" data-noph="1">${card._phBtn(PH(card).tankKey(t.id), t.name, `${ic("camera", 20)}Add Photo`)}</div>` : "";
    const overview = `${p.alerts.filter((x) => !(K && cards.some((c) => c.value === x))).map((x) => `<div class="banner">${ic("warn", 20)}<span>${esc(x)}</span></div>`).join("")}${nexts}${K ? qRest : p.quickHtml}${p.ordHtml}${p.doseHist}${p.gearBlock}
      ${card._sect("Status")}<div class="lcard">${K ? statusLeft(p.statusHtml, cards) : p.statusHtml}</div>
      ${card._sect("Tank Details")}${p.info ? `<div class="lcard">${p.info}</div>` : `<div class="lcard tdnone"><span class="muted">No details yet.</span><button type="button" class="link small" id="tdadd">Add Details</button></div>`}${addPh}
      ${card._isPaused(t) ? "" : `<div class="tpacts"><button class="primary alt" id="editbtn">${ic("edit", 20)}Edit Tank</button>${!t.archived ? `<button class="primary alt" id="movebtn">${ic("move", 20)}Move Livestock</button>` : ""}</div>`}`;
    // (the Graph opens on the Water tab, unless it was closed by hand on this tank)
    const water = p.waterHtml ? (card._state.wgraph === false ? p.waterHtml : p.waterHtml.replace(/<details class="graph"(?![^>]*\bopen\b)/, '<details class="graph" open')) : `<div class="muted" style="padding:16px 4px">Planned tanks have no water tests yet.</div>`;
    const m = s.appMenu === "tank" ? menu([
      card._isPaused(t) ? null : { proxy: "editbtn", icon: "edit", label: "Edit Tank" },
      photosOn && !t.archived ? { html: card._phBtn(PH(card).tankKey(t.id), t.name, `${ic("camera", 22)}<span>Add Photo</span>`).replace('class="phbtn"', 'class="phbtn" role="menuitem"') } : null,
      card._shareOn() && !t.archived ? { proxy: "sharebtn", icon: "share", label: "Share Tank" } : null,
      card._jnOn() ? { id: "jnbtn", icon: "journal", label: "Tank Journal" } : null,
      W.SitterSheet && W.SiphonSitter && !t.archived && !t.planned ? { attrs: `data-sitter="${esc(t.id)}"`, icon: "sitter", label: "Pet Sitter Sheet" } : null,
      card._cycOn && card._cycOn(t) ? { attrs: `data-cycstart="${esc(t.uid)}"`, icon: "cycle", label: "Track Cycling" } : null,
      // Automatic Doses / Seasonal Schedules: on the Overview where they matter (see _adTankHtml, _seTankHtml), else here
      card._adOpen && !t.archived && !t.planned && !t.broken && !card._isPaused(t) && !card._adTankHtml(t) ? { attrs: `data-adopen="${esc(t.uid)}"`, icon: "dropper", label: "Automatic Doses" } : null,
      card._seTankHtml && !t.archived && !t.planned && !card._seTankHtml(t) && card._seKeys(t).length ? { attrs: `data-seopen="${esc(t.uid)}"`, icon: "leaf", label: "Seasonal Schedules" } : null,
      W.CareJobs && card._jobOpen && !t.archived && !t.planned && !t.broken && !card._isPaused(t) ? { attrs: 'data-jobadd="1"', icon: "clipboard", label: "Add A Job" } : null,
      !t.archived && !card._isPaused(t) ? { proxy: "movebtn", icon: "move", label: "Move Livestock" } : null,
      card._calcOn() && !t.archived ? { attrs: 'data-calc=""', icon: "calc", label: "Calculators" } : null,
      card._plnOn && card._plnOn() && !t.archived && !t.broken ? { id: "plnadd", icon: "fish", label: "Plan Additions" } : null,
      !t.archived ? { id: "archbtn", icon: "archive", label: s.confirmArch === t.uid ? "Tap Again To Archive" : "Archive Tank", danger: true } : null,
    ]) : "";
    const meta = [facts.size, t.group ? GROUP_SHOW[t.group] || t.group : "", facts.since].filter(Boolean).join(" · ");
    // the + Log button and the ⋮ menu are drawn after #ov (a fixed button inside a scroll box gets no place on screen
    // for TalkBack), so the page owns them (aria-owns): a screen reader reads them as part of the tank page dialog
    const fabOn = !(t.archived || card._isPaused(t) || tab === "log"), owns = [fabOn ? "tpfab" : "", m ? "menuclose amenu" : ""].filter(Boolean).join(" ");
    return `<div class="overlay" id="ov"><div class="modal tpage" role="dialog" aria-modal="true" aria-labelledby="mtitle"${owns ? ` aria-owns="${owns}"` : ""}>
      ${K ? `<div class="tpbar k-bar"><button class="ib k-hbtn" id="close" aria-label="Back">${ic("back")}</button><span class="tpname k-title" aria-hidden="true">${esc(t.name)}</span>${(card._shareOn() && !t.archived ? ib("sharebtn", "share", "Share Tank") : "").replace('class="ib"', 'class="ib k-hbtn"')}${ib("tpmenu", "vmore", "More Options", `aria-haspopup="menu" aria-expanded="${s.appMenu === "tank"}"`).replace('class="ib"', 'class="ib k-hbtn"')}</div>`
        : `<div class="tpbar"><button class="ib" id="close" aria-label="Back">${ic("back")}</button><span class="tpname" aria-hidden="true">${esc(t.name)}</span>${card._shareOn() && !t.archived ? ib("sharebtn", "share", "Share Tank") : ""}${ib("tpmenu", "vmore", "More Options", `aria-haspopup="menu" aria-expanded="${s.appMenu === "tank"}"`)}</div>`}
      ${photosOn ? `<span class="phthumb phbanner phhero phfill${K ? " k-hero-ph" : ""}" data-thumb="${esc(PH(card).tankKey(t.id))}" data-label="${esc(t.name)}"></span>` : ""}
      ${K ? `<div class="tph k-hero"><span class="k-hero-av" aria-hidden="true">${GROUP_EMOJI[t.group] || GROUP_EMOJI.Other}</span><div class="k-hero-main"><h1 class="mtitle k-hero-t" id="mtitle" tabindex="-1">${esc(t.name)}</h1>${meta ? `<div class="m k-hero-sub">${esc(meta)}</div>` : ""}${facts.status && !cards.length ? `<div class="msub due lv-${facts.level} k-hero-st${facts.level === "late" ? " late" : facts.level === "due" ? " warn" : facts.level === "muted" ? "" : " ok"}"><i class="k-dot${facts.level === "late" ? " late" : facts.level === "due" ? " warn" : facts.level === "muted" ? "" : " ok"}"></i>${esc(facts.status)}</div>` : ""}</div></div>${quickK}`
        : `<div class="tph"><h1 class="mtitle" id="mtitle" tabindex="-1">${esc(t.name)}</h1>${meta ? `<div class="m">${esc(meta)}</div>` : ""}${facts.status ? `<div class="msub due lv-${facts.level}"><i></i>${esc(facts.status)}</div>` : ""}</div>`}
      <div class="ttabs${K ? " k-tabs" : ""}" role="tablist" aria-label="Tank Sections">${TABS.map(([k, n]) => `<button class="ttab" role="tab" id="tt-${k}" data-ttab="${k}" aria-selected="${k === tab}" aria-controls="tp-${k}" tabindex="${k === tab ? 0 : -1}">${n}</button>`).join("")}</div>
      ${panel("overview", overview)}${panel("water", water)}${panel("livestock", `${p.lsBlock}${W.ARC.BREED ? W.ARC.BREED.tankBlock(card, t) : ""}${p.mapHtml}`)}${ptlOn ? panel("photos", ptlHost(card, t)) : ""}${panel("log", `${card._sect("Log Something")}${p.logFormHtml}${card._sect("Recent")}${p.recentHtml}`)}
    </div></div>${!fabOn ? "" : xfab("tpfab", "plus", "Log", `Log Something For ${t.name}`, "tpx")}${m}`; // (outside the page's scroll box: Android gives a fixed button inside one no place on screen for TalkBack; none on the Log tab, whose own form it would cover on a small phone)
  }

  // ---------- Log sheet ----------
  const KINDS = [["wc", "Water Change"], ["topoff", "Top Off"], ["feed", "Fed"], ["test", "Test"], ["filter", "Filter"], ["trim", "Trim"], ["treat", "Treat"], ["health", "Health"], ["dose", "Dosed"], ["note", "Note"], ["added", "Livestock"], ["loss", "Loss"], ["photo", "Photo"], ["expense", "Purchase"], ["sale", "Sale"]];
  // what can be logged for several tanks at once (a water test's values differ per tank; livestock, photos and money are one tank's)
  const MULTI_KINDS = ["wc", "topoff", "feed", "dose", "note", "filter", "trim", "treat"];
  function logSheet(card, tanksIn) {
    const tanks = sortTanks(tanksIn, sortPref()); // (the chips in the Tanks screen's order)
    const s = card._state, ok = tanks.filter((t) => !card._isPaused(t)); // (a paused tank is listed, never picked: tapping it says why)
    const pick = ok.some((t) => t.uid === s.logTank) ? s.logTank : ok.length ? ok[0].uid : ""; // (always one picked: the tank you came from, the last one used, else the first)
    if (s.logMulti) return logSheetMulti(card, ok, pick);
    s.logTank = pick || null; // (the tank shown as picked is the one a kind logs for: no "Pick A Tank First" after the sheet said which)
    const photosOn = PH(card) && PH(card).available();
    return `<div class="overlay bsheet" id="sheetov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="logsheett"><div class="handle" aria-hidden="true"></div>
      <div class="mhead"><div class="mtitle" id="logsheett" tabindex="-1" role="heading" aria-level="2">Log</div><button class="x" id="sheetclose" aria-label="Close">${ic("close")}</button></div>
      ${(() => { const t = tanks.find((x) => x.uid === pick), sz = t && card._appCardFacts ? card._appCardFacts(t).size : ""; return t ? `<div class="bsm bpick" aria-live="polite">Logging for <b>${esc(t.name)}</b>${sz ? ` · ${esc(sz)}` : ""}</div>` : `<div class="bsm">Pick a tank, then what you did.</div>`; })()}
      ${ok.length > 1 ? `<div class="lsrow"><button class="fc" id="logmulti" aria-pressed="false">${ic("tank", 18)}Several Tanks</button></div>` : ""}
      <div class="tanks" role="radiogroup" aria-label="Tank">${tanks.map((t) => card._isPaused(t) ? `<button class="fc fcpaused" data-logtank="${esc(t.uid)}" aria-checked="false" aria-label="${esc(t.name)}, Paused" tabindex="-1">⏸️ ${esc(t.name)}</button>` : `<button class="fc" role="radio" data-kown data-logtank="${esc(t.uid)}" aria-checked="${t.uid === pick}" tabindex="${t.uid === pick || (!pick && t === tanks[0]) ? 0 : -1}">${t.uid === pick ? ic("check", 18) : ""}${esc(t.name)}</button>`).join("")}</div>
      <div class="kgrid" role="group" aria-label="What You Did">${KINDS.filter(([k]) => k !== "photo" || photosOn).map(([k, n]) => `<button data-logkind="${k}" ${pick ? "" : 'disabled aria-disabled="true"'}><span class="c">${ic(KIND_ICON[k], 24)}</span>${n}</button>`).join("")}</div>
      ${tanks.length ? "" : `<div class="bsm" style="margin-bottom:12px">Add a tank first.</div>`}
    </div></div>`;
  }

  function logSheetMulti(card, tanks, pick) {
    const s = card._state;
    if (!Array.isArray(s.logSel)) s.logSel = pick ? [pick] : [];
    s.logSel = s.logSel.filter((u) => tanks.some((t) => t.uid === u));
    const q = String(s.logQ || "").trim().toLowerCase(), n = s.logSel.length;
    const shown = q ? tanks.filter((t) => String(t.name).toLowerCase().includes(q)) : tanks;
    const photosOn = PH(card) && PH(card).available();
    const mk = MULTI_KINDS.includes(s.logMk) ? s.logMk : null, v = s.logMv || {};
    const byIn = mk === "topoff" && topByIn(card, tanks.filter((t) => s.logSel.includes(t.uid)));
    const head = `<div class="handle" aria-hidden="true"></div><div class="mhead"><div class="mtitle" id="logsheett" tabindex="-1" role="heading" aria-level="2">Log</div><button class="x" id="sheetclose" aria-label="Close">${ic("close")}</button></div>`;
    let body;
    if (mk) { // what was done, for all of them: the one value it needs
      const name = KINDS.find(([k]) => k === mk)[1];
      const f = {
        wc: `<label class="lmf">Percent Changed<input id="lm_pct" inputmode="numeric" maxlength="3" value="${esc(v.pct ?? "30")}"></label><div class="lmchips">${[10, 25, 30, 50].map((x) => `<button class="fc" data-lmpct="${x}" aria-pressed="${String(v.pct ?? "30") === String(x)}">${x}%</button>`).join("")}</div>`,
        // a top off is by volume (gallons, or none measured), never a percent (test1403)
        // every tank picked has its length and width: by the inch, each tank's own gallons worked out (test3114)
        topoff: byIn ? `<label class="lmf">Inches Added (Optional)<input id="lm_in" inputmode="decimal" maxlength="6" value="${esc(v.in || "")}" placeholder="Blank = Not Measured"></label><div class="lmchips">${["", "0.5", "1", "2"].map((x) => `<button class="fc" data-lmin="${x}" aria-pressed="${String(v.in || "") === x}">${x ? card._topAmt({ in: +x }) : "No Amount"}</button>`).join("")}</div><label class="lmf">Water (Optional)<input id="lm_what" maxlength="80" value="${esc(v.what || "")}" placeholder="e.g. RO/DI, Tap"></label>`
          : `<label class="lmf">Gallons Added (Optional)<input id="lm_gal" inputmode="decimal" maxlength="8" value="${esc(v.gal || "")}" placeholder="Blank = Not Measured"></label><div class="lmchips">${["", "1", "2", "5"].map((x) => `<button class="fc" data-lmgal="${x}" aria-pressed="${String(v.gal || "") === x}">${x ? `${x} gal` : "No Amount"}</button>`).join("")}</div><label class="lmf">Water (Optional)<input id="lm_what" maxlength="80" value="${esc(v.what || "")}" placeholder="e.g. RO/DI, Tap"></label>`,
        dose: `<label class="lmf">What<input id="lm_what" maxlength="80" value="${esc(v.what || "")}" placeholder="e.g. Prime"></label><label class="lmf">Amount (Optional)<input id="lm_amt" inputmode="decimal" maxlength="10" value="${esc(v.amt || "")}"></label><label class="lmf">Unit<select id="lm_unit">${["mL", "drops", "pumps", "capfuls", "tsp", "tablets"].map((u) => `<option ${u === (v.unit || "mL") ? "selected" : ""}>${u}</option>`).join("")}</select></label>`,
        note: `<label class="lmf">Note<textarea id="lm_note" maxlength="500" rows="3">${esc(v.note || "")}</textarea></label>`,
        filter: `<label class="lmf">Which Filter (Optional)<input id="lm_what" maxlength="80" value="${esc(v.what || "")}"></label>`,
        treat: `<label class="lmf">Medication<input id="lm_what" maxlength="80" value="${esc(v.what || "")}"></label>`,
      }[mk] || "";
      body = `<div class="bsm bpick" aria-live="polite">${esc(name)} for <b>${n} Tank${n === 1 ? "" : "s"}</b></div><div class="lmform">${f}</div>
        <div class="lmbtns"><button id="lmback">${ic("back", 18)}Back</button><button class="primary" id="lmgo" ${n && s.busy !== "multi" ? "" : "disabled"}>${s.busy === "multi" ? "Saving…" : `${ic("check", 18)}Log For ${n} Tank${n === 1 ? "" : "s"}`}</button></div>`;
    } else {
      body = `<div class="bsm bpick" aria-live="polite">${n ? `Logging for <b>${n} Tank${n === 1 ? "" : "s"}</b>` : "Pick the tanks, then what you did."}</div>
        <div class="lsrow"><button class="fc" id="logmulti" aria-pressed="true">${ic("check", 18)}Several Tanks</button><button class="fc" id="logall">Select All</button><button class="fc" id="lognone" ${n ? "" : "disabled"}>Clear</button></div>
        ${tanks.length > 8 ? `<label class="lmsearch"><span class="vh">Find A Tank</span>${ic("search", 18)}<input id="logq" type="search" maxlength="40" placeholder="Find A Tank" value="${esc(s.logQ || "")}"></label>` : ""}
        <div class="tanks multi" role="group" aria-label="Tanks">${shown.map((t) => { const on = s.logSel.includes(t.uid); return `<button class="fc" role="checkbox" data-logsel="${esc(t.uid)}" aria-checked="${on}">${on ? ic("check", 18) : ""}${esc(t.name)}</button>`; }).join("")}${shown.length ? "" : `<span class="bsm">No tank matches.</span>`}</div>
        <div class="kgrid" role="group" aria-label="What You Did">${KINDS.filter(([k]) => k !== "photo" || photosOn).map(([k, nm]) => { const ok = MULTI_KINDS.includes(k) && n > 0; return `<button data-logkind="${k}" ${ok ? "" : 'disabled aria-disabled="true"'}><span class="c">${ic(KIND_ICON[k], 24)}</span>${nm}</button>`; }).join("")}</div>
        ${n ? `<div class="bsm" style="margin-bottom:8px">Water tests, livestock, photos and money are logged one tank at a time.</div>` : ""}`;
    }
    return `<div class="overlay bsheet" id="sheetov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="logsheett">${head}${body}</div></div>`;
  }
  // ---- app-only card behaviour (kept out of the dashboard bundle): sort, several tanks, Today's groups, chip rows ----
  function sortBind(card) {
    const r = card.shadowRoot, s = card._state, APP = window.ARC.APP;
    // the stat strip: Today, through the bottom bar's own Today button (the phone app's, or the dashboard's), so the bar
    // shows where you are
    r.querySelectorAll("[data-gotoday]").forEach((el) => el.addEventListener("click", () => {
      const b = r.getElementById("alk_today") || (W.document && (W.document.getElementById("nav_today") || W.document.getElementById("alk_today")));
      if (b) b.click(); else if (card.appTab) card.appTab("today");
    }));
    r.getElementById("sortopen")?.addEventListener("click", () => { s.appMenu = null; s.sortSheet = true; card._render(); card._appFocus = "#sortsheett"; card._appDoFocus(); });
    if (!s.sortSheet) return;
    const close = () => { s.sortSheet = false; card._render(); card._appFocus = "#appmenu"; card._appDoFocus(); };
    r.getElementById("sortclose")?.addEventListener("click", close);
    const ov = r.getElementById("sortov"); if (ov) ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    const live = () => card._model().tanks.filter((x) => !x.archived && !x.planned && !x.broken && !card._appIsKit(x));
    const save = (next, msg) => {
      if (!APP.sortSave(next)) { card._toast("⚠️ Couldn't Save That Choice On This Device"); return false; }
      if (msg) card._toast(msg);
      card._render(); return true;
    };
    const pick = (k) => {
      const pref = APP.sortPref(); if (pref.mode === k) { card._toast(`✅ ${APP.SORT_TOAST[k]}`); return; }
      const order = k === "custom" && !pref.order.length ? APP.sortTanks(live(), { mode: "photos", order: [] }).map((t) => String(t.uid)) : pref.order; // (Custom starts from the order you see)
      if (save({ mode: k, order }, `✅ ${APP.SORT_TOAST[k]}`)) { card._appFocus = `[data-sort="${k}"]`; card._appDoFocus(); }
    };
    const radios = [...r.querySelectorAll("[data-sort]")];
    radios.forEach((el) => {
      el.addEventListener("click", () => pick(el.dataset.sort));
      el.addEventListener("keydown", (e) => {
        if (!/^Arrow(Down|Up|Right|Left)$/.test(e.key)) return;
        e.preventDefault(); const i = radios.indexOf(el); pick(radios[(i + (/Down|Right/.test(e.key) ? 1 : radios.length - 1)) % radios.length].dataset.sort);
      });
    });
    const orderNow = () => [...r.querySelectorAll("[data-cuid]")].map((x) => x.dataset.cuid);
    r.querySelectorAll("[data-cmove]").forEach((b) => b.addEventListener("click", () => {
      const li = b.closest("[data-cuid]"), o = orderNow(), i = o.indexOf(li.dataset.cuid), j = i + +b.dataset.cmove;
      if (j < 0 || j >= o.length) return;
      [o[i], o[j]] = [o[j], o[i]];
      const name = (li.querySelector(".con") || {}).textContent || "Tank";
      if (save({ mode: "custom", order: o }, `✅ Moved ${name} ${+b.dataset.cmove < 0 ? "Up" : "Down"}`)) { card._appFocus = `[data-cuid="${String(li.dataset.cuid).replace(/["\\]/g, "\\$&")}"] [data-cmove="${b.dataset.cmove}"]:not([disabled]), [data-cuid="${String(li.dataset.cuid).replace(/["\\]/g, "\\$&")}"] .cmove:not([disabled])`; card._appDoFocus(); }
    }));
    // drag by the handle (touch or mouse): the row follows the finger; let go to keep the new place
    const list = r.querySelector(".corder");
    r.querySelectorAll(".co .grip").forEach((g) => g.addEventListener("pointerdown", (e) => {
      const li = g.closest(".co"); if (!li || !list) return;
      e.preventDefault(); const pid = e.pointerId; // (followed on the window: moving the row in the page would drop a pointer capture)
      li.classList.add("dragging");
      let base = e.clientY; const before = orderNow().join("|");
      const move = (ev) => {
        if (ev.pointerId !== pid) return;
        li.style.transform = "";
        const top0 = li.getBoundingClientRect().top;
        const at = [...list.children].filter((x) => x !== li).find((x) => { const b = x.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
        if (at) { if (at !== li.nextSibling) list.insertBefore(li, at); } else if (list.lastChild !== li) list.appendChild(li);
        base += li.getBoundingClientRect().top - top0; // (moved in the list: the finger's offset is from its new place)
        li.style.transform = `translateY(${ev.clientY - base}px)`;
      };
      const up = (ev) => {
        if (ev && ev.pointerId !== pid) return;
        window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
        li.classList.remove("dragging"); li.style.transform = "";
        const o = orderNow();
        if (o.join("|") !== before) save({ mode: "custom", order: o }, `✅ Moved ${(li.querySelector(".con") || {}).textContent || "Tank"}`);
      };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    }));
  }
  // Top Off by the inch for these tanks: each has its length and width
  const topByIn = (card, tanks) => !!tanks.length && tanks.every((t) => card._topGal && card._topGal(t, 1));
  async function logMulti(card, k, v) {
    const s = card._state, A = window.ARC.APP;
    if (card._multiBusy || !A.MULTI_KINDS.includes(k)) return;
    const tanks = card._model().tanks.filter((t) => (s.logSel || []).includes(t.uid) && !t.archived && !t.broken && t.id);
    if (!tanks.length) { card._toast("⚠️ Pick The Tanks First"); return; }
    const what = String(v.what || "").trim(), note = String(v.note || "").trim();
    let data, label, perTank = null;
    if (k === "topoff" && topByIn(card, tanks)) {
      // every box reads through ARC.readNum, as Log Something's do (D9: "75g", "-5", "1,5" were read as other numbers)
      const x = window.ARC.readNum(v.in, "big", "Inches Added"), inch = x.v;
      if (x.err) { card._toast(x.err); return; }
      if (inch != null && !(inch > 0 && inch <= 100)) { card._toast("⚠️ Inches Added Must Be More Than 0, Up To 100"); return; }
      // never more than a tank is tall (topCap, as Log Something; the shortest tank picked names the limit)
      const tall = inch != null && card._topCap ? tanks.map((t) => ({ t, h: card._topCap(t).h })).filter((x) => x.h != null && inch > x.h).sort((a, b) => a.h - b.h)[0] : null;
      if (tall) { card._toast(`⚠️ Inches Added Can't Be More Than ${tall.t.name} Is Tall (${tall.h} In)`); return; }
      data = { type: "topoff", ...(what ? { what } : {}) };
      if (inch) perTank = (t) => { const x = card._topExtra(t, inch); return { extra: x, detail: card._topDetail(inch, x.gal) }; };
      label = inch ? `Top Off ${card._topAmt({ in: inch })}` : "Top Off";
    } else if (k === "wc") {
      // a cleared Percent is refused, as Log Something and Shrimp Water Change do (R6: it logged 30% for every tank)
      const x = window.ARC.readNum(String(v.pct == null ? "30" : v.pct).trim(), "pct", "Percent Changed"), pct = x.v;
      if (x.err) { card._toast(x.err); return; }
      if (pct == null) { card._toast("⚠️ Enter The Percent Changed"); return; }
      data = { type: "wc", pct }; label = `Water Change ${pct}%`;
    } else if (k === "topoff") {
      const x = window.ARC.readNum(v.gal, "big", "Gallons Added"), gal = x.v;
      if (x.err) { card._toast(x.err); return; }
      if (gal != null && !(gal > 0 && gal <= 100000)) { card._toast("⚠️ Gallons Added Must Be More Than 0, Up To 100,000"); return; }
      const full = gal != null && card._topCap ? tanks.map((t) => ({ t, g: card._topCap(t).gal })).filter((x) => x.g != null && gal > x.g).sort((a, b) => a.g - b.g)[0] : null;
      if (full) { card._toast(`⚠️ Gallons Added Can't Be More Than ${full.t.name} Holds (${full.g} Gal)`); return; }
      data = { type: "topoff", ...(what ? { what } : {}), ...(gal ? { extra: { gal: Math.round(gal * 1000) / 1000 }, detail: ` · ${Math.round(gal * 1000) / 1000} gal` } : {}) };
      label = gal ? `Top Off ${Math.round(gal * 1000) / 1000} gal` : "Top Off";
    } else if (k === "dose") {
      if (!what) { card._toast("⚠️ Say What Was Dosed"); return; }
      const x = window.ARC.readNum(v.amt, "pos", "Amount"), amt = x.v; // (more than 0: one range in every refusal)
      if (x.err) { card._toast(x.err); return; }
      // the amount goes in `extra`, the only place fish_log takes it from (D9 blocker 2: it was sent outside and dropped)
      const unit = String(v.unit || "mL").trim() || "mL";
      data = { type: "dose", what, ...(amt != null ? { extra: { amount: amt, unit }, detail: ` · ${amt} ${unit}` } : {}) };
      label = `Dosed ${card._appTitle(what)}${amt != null ? ` ${amt} ${unit}` : ""}`;
    } else if (k === "note") {
      if (!note) { card._toast("⚠️ Write The Note First"); return; }
      data = { type: "note", note }; label = "Note";
    } else if (k === "treat") {
      if (!what) { card._toast("⚠️ Say Which Medication"); return; }
      data = { type: "treat", what }; label = `Treat ${card._appTitle(what)}`;
    } else if (k === "filter") { data = { type: "filter", ...(what ? { what } : {}) }; label = what ? `Filter ${card._appTitle(what)}` : "Filter"; }
    else if (k === "trim") { data = { type: "trim" }; label = "Trim"; }
    else { data = { type: "feed" }; label = "Fed"; }
    card._multiBusy = true; s.busy = "multi";
    card._render(); // (Save reads Saving… while it runs)
    const ids = [], bad = [];
    const calls = tanks.map((t) => ({ service: "fish_log", data: { ...(k === "feed" && t.food ? { ...data, what: t.food } : data), ...(perTank ? perTank(t) : {}), tank: t.id } }));
    const held = card._holdPush; card._holdPush = true; // (one redraw at the end, not one per tank)
    try {
      // the app saves them all at once (fish_batch: one journalled save, all or nothing); Home Assistant one by one
      const res = await card._scriptMany(calls);
      tanks.forEach((t, i) => { const r = res[i]; if (r && r.ok && r.id) ids.push(r.id); else bad.push(`${t.name}${r && r.error ? ` (${r.error})` : ""}`); });
    } finally { card._multiBusy = false; s.busy = null; card._holdPush = held; }
    Object.assign(s, { logSheet: false, logMulti: false, logMk: null, logMv: {}, logQ: "" });
    card._render();
    const said = k === "feed" ? "Feeding" : label;
    const n = ids.length, msg = bad.length
      ? `⚠️ Logged ${said} For ${n} Of ${tanks.length} Tanks · Not Logged: ${bad.join(", ")}`
      : `✅ Logged ${said} For ${n} Tank${n === 1 ? "" : "s"}`;
    if (n) card._toastUndo(msg, card._appFLog(), ids); else card._toast(msg);
  }
  async function checkGroup(card, gkey) {
    const s = card._state, A = window.ARC.APP, key = `g:${gkey}`;
    if (s.busy === "today") return; // saving: a tap now neither arms nor logs again
    const d = card._appToday(), g = A.todayGroups(d.due).find((x) => x.gkey === gkey);
    if (!g || !g.log) { s.todayArm = null; card._render(); return; }
    if (!card._pro()) { card._getPro("widget"); return; }
    const a = s.todayArm, now = performance.now();
    if (a && a.key === key && now - a.at < 5000) {
      if (now - a.at < 350) return; // the rest of a double tap is not the confirm
      // every tank in ONE save (fish_batch on the phone: all or nothing if the app is closed part-way; it used to save them
      // one by one over 2-3 seconds, and closing the app then kept some and undid one: s-fishroom). The row says Saving…
      // and can't be armed again until it's done; the list redraws once, at the end.
      clearTimeout(card._todayArmT);
      const rows = g.rows.slice();
      s.busy = "today"; s.todaySaving = { key, n: rows.length }; s.todayArm = null; card._render();
      const held = card._holdPush; card._holdPush = true;
      let res;
      try { res = await card._scriptMany(rows.map((r) => ({ service: "fish_log", data: { ...r.log, tank: r.tank } }))); }
      finally { card._holdPush = held; s.busy = null; s.todaySaving = null; s.todayArm = null; }
      card._render();
      const ids = [], bad = [];
      rows.forEach((r, i) => { const x = res[i]; if (x && x.ok && x.id) ids.push(x.id); else bad.push(r.sub); });
      const word = BULK_WORD[g.kind] || g.title.replace(/ · \d+ Tanks( Overdue)?$/, "");
      const msg = bad.length ? `⚠️ Logged ${word} For ${ids.length} Of ${rows.length} Tanks · Not Logged: ${bad.join(", ")}` : `✅ Logged ${word} For ${ids.length} ${ids.length === 1 ? "Tank" : "Tanks"}`;
      if (ids.length) card._toastUndo(msg, card._appFLog(), ids); else card._toast(msg);
      return;
    }
    s.todayArm = { key, at: now };
    card._render();
    card._toast(`Tap Again To Log: ${g.title}`);
    clearTimeout(card._todayArmT); card._todayArmT = setTimeout(() => { if (card._state.todayArm && card._state.todayArm.key === key) { card._state.todayArm = null; card._render(); } }, 5000);
  }
  // (only the rows that scroll sideways and elements a scroll event came from, or that were scrolled here, are asked:
  // asking every element for its scrollLeft lays out each skipped tank card (content-visibility) one at a time)
  const SIDEWAYS = ".filters, .quick, .msubtabs, .bsheet .tanks";
  function sideSeen(card) {
    if (!card._sideSeen) {
      const S = card._sideSeen = new Set();
      card.shadowRoot.addEventListener("scroll", (e) => { const t = e.target; if (t && t.nodeType === 1) S.add(t); }, { capture: true, passive: true });
    }
    return card._sideSeen;
  }
  function scrollKeep(card) {
    const out = [], seen = Object.create(null), r = card.shadowRoot, S = sideSeen(card), list = [...r.querySelectorAll(SIDEWAYS)];
    for (const e of S) { if (e.isConnected && e.getRootNode() === r) { if (!list.includes(e)) list.push(e); } else S.delete(e); }
    // (in the page's order, as when every element was asked)
    list.sort((a, b) => (a === b ? 0 : a.compareDocumentPosition(b) & 4 ? -1 : 1)).forEach((e) => {
      if (!(e.scrollLeft > 0)) return;
      const base = e.id ? `#${e.id}` : `${e.tagName}.${typeof e.className === "string" ? e.className : ""}|${e.getAttribute("role") || ""}|${e.getAttribute("aria-label") || ""}`;
      const n = seen[base] = (seen[base] || 0) + 1;
      out.push([base, n, e.scrollLeft]);
    });
    return out;
  }
  function scrollPut(card, list) {
    if (!list || !list.length) return;
    const count = Object.create(null), S = sideSeen(card);
    card.shadowRoot.querySelectorAll("*").forEach((e) => {
      const base = e.id ? `#${e.id}` : `${e.tagName}.${typeof e.className === "string" ? e.className : ""}|${e.getAttribute("role") || ""}|${e.getAttribute("aria-label") || ""}`;
      if (!list.some((x) => x[0] === base)) return;
      const n = count[base] = (count[base] || 0) + 1, hit = list.find((x) => x[0] === base && x[1] === n);
      if (hit) { e.scrollLeft = hit[2]; S.add(e); }
    });
  }
  function chipInView(card) {
    const r = card.shadowRoot, row = r.querySelector("#sheetov .tanks"), chip = row && row.querySelector('[data-logtank][aria-checked="true"]');
    if (!chip) return;
    const a = chip.offsetLeft - row.offsetLeft, w = chip.offsetWidth, v = row.clientWidth, x = row.scrollLeft;
    if (!(v > 0) || (a >= x && a + w <= x + v)) return;
    const left = Math.max(0, a - (v - w) / 2);
    sideSeen(card).add(row);
    if (typeof row.scrollTo === "function") { try { row.scrollTo({ left, behavior: window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return; } catch (e) { /* older WebView */ } }
    row.scrollLeft = left;
  }
  // the shared app kit's sheets (apps/shared/appkit.js): every form page is .k-full (× at the left, the title, the sticky
  // Cancel / Save footer), the bottom sheets .k-sheet; added after the draw, so the popup markup (the dashboard card's) stays
  // as it is. (Siphon lays its own overlays out, so no .k-scrim.)
  function kitSheets(card, r) {
    if (!W.APPKIT) return;
    r.querySelectorAll(".overlay > .modal").forEach((m) => {
      const ov = m.parentElement;
      if (ov.classList.contains("adlg") || ov.classList.contains("apptab") || m.classList.contains("tpage") || m.classList.contains("mmodal")) return;
      m.classList.add(ov.classList.contains("bsheet") ? "k-sheet" : "k-full");
      const h = m.querySelector(":scope > .mhead"); if (!h) return;
      h.classList.add("k-sheet-head");
      h.querySelector(".mtitle")?.classList.add("k-sheet-title");
      h.querySelector(":scope > .x")?.classList.add("k-x");
      // (the last row with a primary button and at most three buttons: Cancel / Save)
      const rows = [...m.querySelectorAll(".savebar, .row2")].filter((x) => !x.closest(".logedit") && x.querySelector("button.primary:not(.alt)") && x.querySelectorAll("button").length <= 3);
      if (rows.length) rows[rows.length - 1].classList.add("k-sheet-foot");
    });
  }
  // the tank page with the shared app kit (step 10): the card's own parts on it (Status, Tank Details, Equipment...) as kit
  // headings and groups of key / value rows; added after the draw, so the card's markup (the dashboard's) stays as it is
  // the welcome (no tanks yet: every tab shows it) as the kit's empty state: the Siphon mark as its picture, the title, the
  // line, Set Up My First Tank as the primary pill, Explore With A Sample Tank tonal, the links as text buttons (step 11)
  function kitWelcome(card, r) {
    if (!W.APPKIT) return;
    r.querySelectorAll(".first:not(.k-empty)").forEach((w) => {
      w.classList.add("k-empty");
      const pic = document.createElement("span"); pic.className = "k-empty-pic k-logo"; pic.setAttribute("aria-hidden", "true"); pic.innerHTML = MARK;
      const t = w.querySelector(":scope > .big"), p = w.querySelector(":scope > .onblead, :scope > .muted");
      if (t) t.classList.add("k-empty-t"); if (p) p.classList.add("k-empty-p");
      const acts = document.createElement("div"); acts.className = "k-empty-acts";
      [...w.children].filter((c) => c !== t && c !== p).forEach((c) => acts.appendChild(c));
      w.prepend(pic); w.appendChild(acts);
      acts.querySelectorAll("button.link").forEach((b) => b.classList.add("k-btn", "text"));
    });
    // (an empty page's Log Something: the page's own + Log)
    [["applogfirst", "appfab"], ["todayfirst", "appfab"]].forEach(([a, b]) => r.getElementById(a)?.addEventListener("click", () => (r.getElementById(b) || r.querySelector(".xfab"))?.click()));
  }
  function kitDetail(card, r) {
    const pg = W.APPKIT && r.querySelector(".overlay > .modal.tpage"); if (!pg) return;
    pg.querySelectorAll(".tpanel .sect").forEach((h) => h.classList.add("k-sect"));
    pg.querySelectorAll(".tpanel .lcard").forEach((g) => { g.classList.add("k-group"); g.querySelectorAll(":scope > .kv").forEach((x) => x.classList.add("k-kv")); });
    // (rows the card draws straight on the page, Equipment's: one kit group per run of them)
    pg.querySelectorAll(".tpanel > .kv:not(.k-kv)").forEach((x) => {
      if (x.previousElementSibling && x.previousElementSibling.classList.contains("k-group") && x.previousElementSibling.dataset.krun) { x.previousElementSibling.appendChild(x); x.classList.add("k-kv"); return; }
      const g = document.createElement("div"); g.className = "k-group"; g.dataset.krun = "1"; x.before(g); g.appendChild(x); x.classList.add("k-kv");
    });
  }
  // Money with the shared app kit (step 9): the month switcher as the kit's (← Month →), In / Spent / Net as kit tiles with the
  // change from the period before, Purchase and Sale in the page, the period's Latest and See All Money (the Transactions),
  // put in above Siphon's own chart and Breakdown, which stay where they were (added after the draw: the money popup is the
  // dashboard card's)
  function kitMoney(card, r, s) {
    const K = W.APPKIT, MON = W.ARC.MONEY;
    if (!K || !MON || (s.appTab || "tanks") !== "money" || s.modal !== "money" || s.moneyOrders) return;
    // (Money's own button says + Log, as on every tab and in the other two apps; it still offers Purchase or Sale)
    const mf = r.getElementById("moneyadd");
    if (mf && mf.querySelector(".xl") && mf.querySelector(".xl").textContent !== "Log") { mf.querySelector(".xl").textContent = "Log"; mf.setAttribute("aria-label", "Log A Purchase Or Sale"); }
    // (Search in Money's bar, as Corkbark's and Leaflitter's: it opens Transactions and puts the cursor in its search box)
    const mbar = r.querySelector(".overlay.apptab .mmodal > .mhead.k-bar");
    if (mbar && !mbar.querySelector("#kmsearch") && !s.moneyLocked) {
      const sb = document.createElement("button"); sb.type = "button"; sb.id = "kmsearch"; sb.className = "k-hbtn tonal"; sb.setAttribute("aria-label", "Search Transactions"); sb.innerHTML = K.icon("search");
      sb.addEventListener("click", () => {
        const t = r.querySelector('[data-mview="txn"], [data-mview="sales"], [data-mview="buys"]'); if (t && t.getAttribute("aria-selected") !== "true") t.click();
        setTimeout(() => { const q = card.shadowRoot.getElementById("moneyq"); if (!q) return; try { q.scrollIntoView({ block: "center" }); } catch (e) { /* old WebView */ } q.focus(); }, 80);
      });
      mbar.appendChild(sb); // (last: the empty .mhbtns before it takes no room)
    }
    const m = r.querySelector(".overlay.apptab .modal.mmodal"), per0 = m && m.querySelector(":scope > .mper");
    if (!m || !per0 || m.querySelector(".kmoney") || m.querySelector(".mlock")) return;
    const mm = card._model().money, sales = mm.moneySales || [], spends = mm.moneySpends || [];
    if (!sales.length && !spends.length) return;
    const per = card._moneyPerNow(), T = MON.totals(sales, spends, per), pp = MON.prev(per), Tp = pp ? MON.totals(sales, spends, pp) : null;
    const vsW = pp ? (pp.k === "month" ? MON.label(pp).slice(0, 3) : pp.a) : "", usd = K.money.usd, sg = K.money.signed;
    // (a period with nothing logged yet, the morning of the 1st, says its own plain line: never "↓ 100% vs Dec" in red, E2 #6)
    const ch = (kind, c, p, none) => { const x = Tp && (Tp.nSales + Tp.nTrades + Tp.nBuys) && (T.nSales + T.nTrades + T.nBuys + (T.nRefunds || 0)) ? MON.change(c, p, kind) : null; return !x ? none : x.text === "same" ? `Same As ${vsW}` : x.text === "none" ? `None In ${vsW}` : `${x.text} vs ${vsW}`; };
    const q = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    const tiles = `<div class="k-stats k-3 k-money"><div class="k-stat"><span class="k-stat-n${T.in ? " ok" : ""}${K.money.tileFit(K.money.tileUsd(T.in))}">${K.money.tileUsd(T.in)}</span><span class="k-stat-l">In</span><span class="k-stat-s">${esc(ch("in", T.in, Tp && Tp.in, T.nSales + T.nTrades ? q(T.nSales + T.nTrades, "Sale", "Sales") : "Nothing Sold"))}</span></div>`
      + `<div class="k-stat"><span class="k-stat-n${K.money.tileFit(K.money.tileUsd(T.spent))}">${K.money.tileUsd(T.spent)}</span><span class="k-stat-l">Spent</span><span class="k-stat-s">${esc(ch("spent", T.spent, Tp && Tp.spent, T.nBuys ? q(T.nBuys, "Purchase", "Purchases") : "Nothing Bought"))}</span></div>`
      + `<div class="k-stat"><span class="k-stat-n${Math.round(T.net) > 0 ? " ok" : Math.round(T.net) < 0 ? " late" : ""}${K.money.tileFit(K.money.tileSigned(T.net))}">${K.money.tileSigned(T.net)}</span><span class="k-stat-l">Net</span><span class="k-stat-s">${esc(ch("net", T.net, Tp && Tp.net, MON.label(per)))}</span></div></div>`;
    const lat = [...sales.map((e) => ({ e, in: true })), ...spends.map((e) => ({ e, in: false }))].filter((x) => MON.inPer(x.e, per))
      .sort((a, b) => String(b.e.date || "").localeCompare(String(a.e.date || "")) || (+b.e.sortKey || 0) - (+a.e.sortKey || 0)).slice(0, 4)
      .map(({ e, in: inn }) => ({ in: inn, amt: +e.price || 0, title: e.what || (e.entity !== "No Tank" ? e.entity : "") || (inn ? "Sale" : "Purchase"), sub: [e.date ? (W.ARC.prettyShort ? W.ARC.prettyShort(e.date) : e.date) : "", inn ? "Sold" : e.cat || "Purchase", e.what && e.entity && e.entity !== "No Tank" ? e.entity : ""].filter(Boolean).join(" · "), icon: ic(inn ? "dollar" : "receipt", 22) }));
    const box = document.createElement("div"); box.className = "kmoney";
    box.innerHTML = `${tiles}<div class="k-btns"><button type="button" class="k-btn sec" id="kmbuy">${ic("receipt", 20)}Purchase</button><button type="button" class="k-btn sec" id="kmsale">${ic("dollar", 20)}Sale</button></div>`
      + `<h2 class="k-sect">Latest</h2><div class="k-group">${lat.length ? K.money.latest(lat) : `<div class="k-row"><span class="k-row-main"><span class="k-row-sub">Nothing Logged In ${esc(MON.label(per))}</span></span></div>`}</div><button type="button" class="k-more" id="kmall">See All Money ›</button>`;
    per0.after(box);
    m.classList.add("kmoneyon");
    // the switcher: the kit's round buttons and arrows
    const nav = per0.querySelector(".mnav"); if (nav) nav.classList.add("k-month");
    per0.querySelectorAll(".mnav .mstep").forEach((b) => { b.classList.add("k-hbtn", "tonal"); b.innerHTML = K.icon(b.id === "mprev" ? "back" : "next"); });
    per0.querySelector(".mperbtn")?.classList.add("k-month-l");
    box.querySelector("#kmbuy").addEventListener("click", () => r.getElementById("moneybuy")?.click());
    box.querySelector("#kmsale").addEventListener("click", () => r.getElementById("moneysale")?.click());
    box.querySelector("#kmall").addEventListener("click", () => { const t = r.querySelector('[data-mview="txn"], [data-mview="sales"], [data-mview="buys"]'); if (t && t.getAttribute("aria-selected") !== "true") t.click(); setTimeout(() => { const n = card.shadowRoot.querySelector(".mviews"); if (n) n.scrollIntoView({ block: "start" }); }, 60); });
  }
  function multiBind(card, r, s) {
    kitSheets(card, r);
    kitDetail(card, r);
    kitWelcome(card, r);
    kitMoney(card, r, s);
    if (W.APPKIT && W.APPKIT.qmenuBind) W.APPKIT.qmenuBind(r); // (the quick actions' pop-up menus)
    r.querySelector("[data-kmx]")?.addEventListener("click", () => r.getElementById("menuclose")?.click());
    if (W.APPKIT) r.querySelectorAll(".mrowbtn").forEach((b) => b.setAttribute("data-kown", "")); // (Money's Breakdown rows are the person's names: "📦 Bulk Order" keeps its 📦, R11 finding 14)
    if (W.APPKIT && W.APPKIT.kitify) W.APPKIT.kitify(r); // (the look audit: every heading and button the kit's)
    if (W.APPKIT && W.APPKIT.watch) W.APPKIT.watch(r); // (and what the card adds later: the photo source, the Photo Timeline) // (the ⋮ sheet's ×: as a tap on its scrim)
    // Tanks' List / Photo Cards switch: kept on this phone, with a toast
    r.querySelectorAll("#tanks [data-kview]").forEach((el) => el.addEventListener("click", () => {
      const v = el.dataset.kview, ok = W.APPKIT.pref(VIEW_KEY, v) != null;
      card._render(); card._appFocus = `#tanks [data-kview="${v}"]`; card._appDoFocus();
      card._toast(ok ? `✅ Showing Tanks As ${v === "cards" ? "Photo Cards" : "A List"}` : "⚠️ Couldn't Keep That Choice On This Phone");
    }));
    logBind(card, r, s); // (the Log tab's chips and Show More)
    // several tanks at once: the toggle, the checkboxes, Select All / Clear, Find, and the one-value form
    r.getElementById("logmulti")?.addEventListener("click", () => { s.logMulti = !s.logMulti; s.logMk = null; s.logSel = s.logMulti ? (s.logTank ? [s.logTank] : []) : s.logSel; card._render(); card._appFocus = "#logmulti"; card._appDoFocus(); });
    r.querySelectorAll("[data-logsel]").forEach((el) => el.addEventListener("click", () => { const u = el.dataset.logsel, a = new Set(s.logSel || []); if (a.has(u)) a.delete(u); else a.add(u); s.logSel = [...a]; card._render(); card._appFocus = `[data-logsel="${String(u).replace(/["\\]/g, "\\$&")}"]`; card._appDoFocus(); }));
    r.getElementById("logall")?.addEventListener("click", () => { s.logSel = [...new Set([...(s.logSel || []), ...[...r.querySelectorAll("[data-logsel]")].map((x) => x.dataset.logsel)])]; card._render(); card._toast(`✅ ${s.logSel.length} Tanks Picked`); }); // (every tank shown: the search narrows it)
    r.getElementById("lognone")?.addEventListener("click", () => { s.logSel = []; card._render(); card._appFocus = "#logall"; card._appDoFocus(); });
    const lq = r.getElementById("logq"); if (lq) lq.addEventListener("input", () => { s.logQ = lq.value; const at = lq.selectionStart; card._render(); const n = card.shadowRoot.getElementById("logq"); if (n) { n.focus(); try { n.setSelectionRange(at, at); } catch (e) { /* no caret */ } } });
    ["lm_pct", "lm_gal", "lm_in", "lm_what", "lm_amt", "lm_unit", "lm_note"].forEach((id) => { const e = r.getElementById(id); if (e) e.addEventListener("input", () => { const k = id.slice(3); (s.logMv = s.logMv || {})[k] = e.value; }); if (e && e.tagName === "SELECT") e.addEventListener("change", () => { (s.logMv = s.logMv || {}).unit = e.value; }); });
    r.querySelectorAll("[data-lmpct]").forEach((el) => el.addEventListener("click", () => { (s.logMv = s.logMv || {}).pct = el.dataset.lmpct; card._render(); card._appFocus = `[data-lmpct="${el.dataset.lmpct}"]`; card._appDoFocus(); }));
    r.querySelectorAll("[data-lmin]").forEach((el) => el.addEventListener("click", () => { (s.logMv = s.logMv || {}).in = el.dataset.lmin; const ib = r.getElementById("lm_in"); if (ib) ib.value = el.dataset.lmin; card._render(); card._appFocus = `[data-lmin="${el.dataset.lmin}"]`; card._appDoFocus(); }));
    r.querySelectorAll("[data-lmgal]").forEach((el) => el.addEventListener("click", () => { (s.logMv = s.logMv || {}).gal = el.dataset.lmgal; const gb = r.getElementById("lm_gal"); if (gb) gb.value = el.dataset.lmgal; card._render(); card._appFocus = `[data-lmgal="${el.dataset.lmgal}"]`; card._appDoFocus(); }));
    r.getElementById("lmback")?.addEventListener("click", () => { s.logMk = null; card._render(); card._appFocus = "#logsheett"; card._appDoFocus(); });
    r.getElementById("lmgo")?.addEventListener("click", () => card._appLogMulti(s.logMk, s.logMv || {}));
    // Today: a group opens to each tank's row; its circle logs all of them (tap twice, as one row)
    r.querySelectorAll("[data-tgopen]").forEach((el) => el.addEventListener("click", () => { const g = el.dataset.tgopen; s.todayOpen = { ...(s.todayOpen || {}), [g]: !(s.todayOpen && s.todayOpen[g]) }; card._render(); card._appFocus = `[data-tgopen="${String(g).replace(/["\\]/g, "\\$&")}"]`; card._appDoFocus(); }));
    r.querySelectorAll("[data-todaygcheck]").forEach((el) => el.addEventListener("click", () => card._appCheckGroup(el.dataset.todaygcheck)));
  }
  // ---- equipment saved before names were Title Cased ("Sponge filter"): renamed once per start as Edit Tank would
  // ("Sponge Filter", acronyms such as CO2 / HOB in capitals), its Filter Clean entries following (renamedFrom) ----
  async function gearTitleOnce(card) {
    if (card._gearTitled || !card._hass || card._state.busy) return;
    const items = card._items("todo.fish_tanks"); if (!items.length) return; // (nothing loaded yet: again after the next draw)
    card._gearTitled = true;
    let n = 0;
    for (const it of items) {
      let raw = null; try { raw = JSON.parse(it.description || "{}"); } catch (e) { continue; }
      const list = raw && Array.isArray(raw.equipmentList) ? raw.equipmentList : null; if (!list || !raw.id) continue;
      const taken = new Set(list.filter((g) => g && typeof g.name === "string").map((g) => g.name.trim().toLowerCase()));
      let changed = false;
      const next = list.map((g) => {
        if (!g || typeof g !== "object" || typeof g.name !== "string") return g;
        const nm = card._gearName(g.name); if (!nm || nm === g.name) return g;
        if (nm.toLowerCase() !== g.name.trim().toLowerCase() && taken.has(nm.toLowerCase())) return g; // (another row has that name)
        changed = true; return { ...g, name: nm, renamedFrom: g.name };
      });
      if (!changed) continue;
      const res = await card._script("fish_tank_update", { tank: raw.id, changes: { equipmentList: next } });
      if (res && res.ok) n++;
    }
    if (n) card._render();
  }
  // ---- 🔎 Find Species: under an unlinked livestock row on the tank page (also one answered Not This), the species search;
  // a pick links the row (with Undo, as Yes does) ----
  function spFindRes(card, t, q) {
    if (!String(q || "").trim()) return `<div class="muted small">Type a name, like Neon Tetra or Blue Dream</div>`;
    const res = card.speciesSearch(q, 6, { w: card._spWater(t) });
    if (!res.length) return `<div class="muted small">Not In The Guide</div>${card._ownNoMatchHtml ? card._ownNoMatchHtml(q, "spfq") : ""}`;
    return res.map((y) => `<button type="button" class="spopt" data-spfset="${esc(y.id)}"><b>${esc(y.n)}</b> <i class="muted small">${esc(y.sci)}</i>${y.via !== y.n && y.via !== y.sci ? `<span class="muted small"> · ${esc(y.via)}</span>` : ""}${card._spOwnTag ? card._spOwnTag(y.id) : ""}</button>`).join("") + (card._ownNoMatchHtml ? card._ownNoMatchHtml(q, "spfq", true) : "");
  }
  function spFindHtml(card, t, x) {
    const f = card._state.spFind; if (!f || f.uid !== t.uid || f.name !== x.name) return "";
    const q = f.q != null ? f.q : String(x.name || "").replace(/\([^()]*\)/g, " ").replace(/\s+/g, " ").trim();
    return `<div class="sppick spfindbox" role="group" aria-label="Pick A Species For ${esc(x.name)}"><input class="spq" id="spfq" maxlength="80" placeholder="Search The Species Guide" value="${esc(q)}" aria-label="Search The Species Guide"><div class="spres" id="spfres">${spFindRes(card, t, q)}</div><div class="spacts"><button type="button" class="link small" id="spfclose">Close</button></div></div>`;
  }
  function spFindBind(card, t) {
    const r = card.shadowRoot, s = card._state, host = r.querySelector(".modal"); if (!host) return;
    host.querySelectorAll("[data-spfind]").forEach((b) => b.addEventListener("click", () => {
      const f = s.spFind, on = f && f.uid === t.uid && f.name === b.dataset.spfind;
      s.spFind = on ? null : { uid: t.uid, name: b.dataset.spfind, q: null }; card._render();
      if (!on) { const q = card.shadowRoot.getElementById("spfq"); if (q) { try { q.focus({ preventScroll: true }); } catch (e) { /* no focus */ } } }
    }));
    r.getElementById("spfclose")?.addEventListener("click", () => { const nm = s.spFind && s.spFind.name; s.spFind = null; card._render(); const b = [...card.shadowRoot.querySelectorAll("[data-spfind]")].find((x) => x.dataset.spfind === nm); if (b) b.focus(); });
    const fq = r.getElementById("spfq"), fres = r.getElementById("spfres");
    const bindF = () => fres && fres.querySelectorAll("[data-spfset]").forEach((b) => b.addEventListener("click", card._once(`${t.uid}|spfset|${b.dataset.spfset}`, () => { const nm = s.spFind && s.spFind.name; s.spFind = null; if (nm) card._spLink(t, [[nm, b.dataset.spfset]]); })));
    fq?.addEventListener("input", () => { if (s.spFind) s.spFind.q = fq.value; if (fres) { fres.innerHTML = spFindRes(card, t, fq.value); bindF(); } });
    bindF();
  }
  // Headings follow the screen: a section is one level under the title of the screen or sheet it is in (the card's own
  // levels, 3 and 4, are the dashboard's, where the page title is level 2). TalkBack and VoiceOver list them in order.
  function headLevels(root) {
    if (!root || !root.querySelectorAll) return;
    const lvl = (el) => { if (!el) return 1; const m = /^H([1-6])$/.exec(el.tagName); if (m) return +m[1]; const a = +el.getAttribute("aria-level"); return a >= 1 && a <= 6 ? a : 1; };
    // (the Photo Timeline's heading, an <h3 aria-level>, counts as a major section: test1931)
    root.querySelectorAll('.sect2[role="heading"], .sect[role="heading"], .sect2 > [role="heading"], .sect-row > [role="heading"], .ptl-h > h3[aria-level]').forEach((h) => {
      const box = h.closest('[role="dialog"]') || h.closest("ha-card") || root;
      const id = box.getAttribute && box.getAttribute("aria-labelledby");
      const title = (id && root.getElementById && root.getElementById(id)) || (box.querySelector && box.querySelector("h1"));
      const base = lvl(title), major = h.classList.contains("sect2") || h.parentElement.classList.contains("sect2") || h.tagName === "H3";
      const n = Math.min(6, base + (major || !box.querySelector(".sect2") ? 1 : 2));
      if (h.getAttribute("aria-level") !== String(n)) h.setAttribute("aria-level", String(n));
    });
  }
  // big text (the card's _appBigText): the shared kit's data-k-bigtext when the kit is loaded (only this app-only file
  // may use the kit: test3410); false without it, so the card measures for itself
  const bigText = (el) => { const K = window.APPKIT; if (!K || !K.bigText) return false; K.bigText(el); return true; };
  ARC.APP = { MARK, gearTitleOnce, headLevels, bigText, spFindHtml, spFindBind, multiBind, sortBind, logMulti, checkGroup, scrollKeep, scrollPut, chipInView, todayGroups, MULTI_KINDS, xfab, ic, PATHS, EMOJI, deEmoji, iconize, toastIcon, CSS, appBar, ib, menu, todayHtml, tanksHtml, tankCard, tankRow, tankPage, logSheet, sortSheet, sortPref, sortSave, sortTanks, SORTS, SORT_TOAST, KINDS, KIND_ICON, GROUP_SHOW };
})();
