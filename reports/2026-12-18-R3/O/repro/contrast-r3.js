// O. Accessibility: WCAG 2.x contrast of the text / background pairs in the app page (app/www/index.html) and the
// Fish Room card (F_THEME in cards/animal-room-cards.js on top of ARC.STYLE in cards/shared.js). jsdom has no layout,
// so the colours are taken from the CSS (the script checks each one is still in the file, so it fails loudly if the CSS changes).
// Translucent backgrounds are blended over what is under them; gradients are checked at every stop (worst one reported).
// "HA light" / "HA dark" = the card on a Home Assistant dashboard, where rules that fall back to HA theme variables
// (--secondary-text-color, --error-color, --warning-color) take HA's default light / dark values. The app defines none of those.
// R3 copy: updated to the CSS at 634cdd0 (the O fixes), same pairs plus the new rules.
// Run: node repro/contrast-r3.js   Output: repro/out/contrast-r3.txt
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/c2-O";
const html = fs.readFileSync(path.join(REPO, "app/www/index.html"), "utf8");
const cardsrc = fs.readFileSync(path.join(REPO, "cards/animal-room-cards.js"), "utf8");
const shared = fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8");
const must = (src, s, file, from = 0) => { const i = src.indexOf(s, from); if (i < 0) throw new Error(`CSS changed: "${s}" not found in ${file}`); return src.slice(0, i).split("\n").length; };
const FT = () => cardsrc.indexOf("const F_THEME"); // fish theme rules: look only after F_THEME starts (the reptile theme has look-alike lines)
const hex = (h) => { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const col = (c) => typeof c === "string" ? (c.startsWith("#") ? [...hex(c), 1] : (() => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m[1].split(",").map(Number); return [p[0], p[1], p[2], p[3] == null ? 1 : p[3]]; })()) : c;
const over = (top, under) => { const t = col(top), u = col(under); const a = t[3]; return [0, 1, 2].map((i) => Math.round(t[i] * a + u[i] * (1 - a))).concat(1); };
const stack = (...layers) => layers.reduceRight((acc, l) => (acc ? over(l, acc) : col(l)), null); // last = bottom
const lum = (c) => { const [r, g, b] = col(c).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const toHex = (c) => "#" + col(c).slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("");
const fade = (fg, op, bg) => over([...col(fg).slice(0, 3), op], bg); // element opacity: text drawn at op over its background

// ---------- app page ----------
const A = { bg: "#0b1a1f", card: "#12262d", ink: "#e6f4f3", muted: "#9cb8b6", accent: "#3fc8c0", stat: "#0e2026", btn: "#183239" };
must(html, "--bg: #0b1a1f; --card: #12262d; --line: #24414a; --ink: #e6f4f3; --muted: #9cb8b6; --accent: #3fc8c0", "app/www/index.html");
const rows = [];
const add = (where, what, fg, bgs, { large = false, nonText = false, src } = {}) => {
  const list = Array.isArray(bgs) ? bgs : [bgs];
  let worst = null; for (const b of list) { const r = ratio(fg, b); if (!worst || r < worst.r) worst = { r, b }; }
  const need = nonText ? 3 : large ? 3 : 4.5;
  rows.push({ where, what, fg: toHex(fg), bg: toHex(worst.b), r: Math.round(worst.r * 100) / 100, need, ok: worst.r >= need, src });
};
const L = (s) => `app/www/index.html:${must(html, s, "index.html")}`;
add("App", "Body text on page", A.ink, A.bg, { src: L("html, body {") });
add("App", "Muted text (.muted 14px) on a card", A.muted, A.card, { src: L(".muted { color: var(--muted)") });
add("App", "Stat label (13px) on stat box", A.muted, A.stat, { src: L(".stat span {") });
add("App", "Stat number (accent) on stat box", A.accent, A.stat, { large: true, src: L(".stat b {") });
add("App", "Heading h1 (accent) on page", A.accent, A.bg, { large: true, src: L("h1 { margin: 0; font-size: 24px") });
add("App", "Button text on button", A.ink, A.btn, { src: L("button, .btn {") });
add("App", "Primary button text", "#062124", A.accent, { src: L("button.primary, .btn.primary {") });
add("App", "Danger button text", "#ffffff", "#b84a35", { src: L("button.primary.danger {") });
add("App", "Message ok / bad / warn", A.ink, ["#123a33", "#3a1d1a", "#3a2e14"], { src: L(".msg.ok {") });
add("App", "Toast text", A.ink, "#16323d", { src: L("background: #16323d; border: 1px solid #2c5866") });
add("App", "Toast Undo button (accent on toast)", A.accent, "#16323d", { src: L(".toast button {") });
add("App", "Sync line / ⚙️ Backup & Phone Data link (muted on page)", A.muted, A.bg, { src: L("#dataopen {") });
add("App", "Footer build / storage (13px muted)", A.muted, A.bg, { src: L("footer { margin-top: 18px") });
add("App", "Textarea / text box text", A.ink, A.stat, { src: L("textarea { width: 100%") });
add("App", "Textarea border #4f7580 vs card (non-text)", "#4f7580", A.card, { nonText: true, src: L("textarea { width: 100%") });
add("App", "Text box border vs card (field edge, non-text)", "#4f7580", A.card, { nonText: true, src: L("input.text {") });
add("App", "Text box border vs its own fill (non-text)", "#4f7580", A.stat, { nonText: true, src: L("input.text {") });
add("App", "Button edge vs card (non-text)", "#24414a", A.card, { nonText: true, src: L("button, .btn {") });

// ---------- Fish Room card (F_THEME) ----------
const T = { ink: "#e2f0f4", soft: "#8db0bd", line: "rgba(124,196,255,.16)", accent: "#3fc8c0", sky: "#7cc4ff", ok: "#45cf9c", warn: "#f2b84b", late: "#ef6b6b" };
must(cardsrc, ":host { --t-ink: #e2f0f4; --t-soft: #8db0bd; --t-line: rgba(124,196,255,.16); --t-accent: #3fc8c0; --t-sky: #7cc4ff; --t-ok: #45cf9c; --t-warn: #f2b84b; --t-late: #ef6b6b; }", "animal-room-cards.js");
const C = (s) => `cards/animal-room-cards.js:${must(cardsrc, s, "animal-room-cards.js", FT())}`;
const S = (s) => `cards/shared.js:${must(shared, s, "shared.js")}`;
// page background: linear #0f2a38 → #0b1c26 → #08131a with a sky glow (.14) top right and an accent glow (.10) top left
const cardBg = ["#0f2a38", "#0b1c26", "#08131a", stack("rgba(124,196,255,.14)", "#0f2a38"), stack("rgba(63,200,192,.10)", "#0f2a38")];
const modalBg = ["#11303f", "#0b1c26"];
const tileBg = cardBg.map((b) => stack("rgba(124,196,255,.07)", b));
add("Card", "Muted / subtitle / tile sub-line (--t-soft) on page", T.soft, cardBg, { src: C(".muted, .tsub, .kv span:first-child { color: var(--t-soft); }") });
add("Card", "Muted / msub / kv label (--t-soft) in a popup", T.soft, modalBg, { src: C(".msub { color: var(--t-soft); }") });
add("Card", "Tile sub-line (.tile .tsub #9dbfcc) on a tile", "#9dbfcc", tileBg, { src: C(".tile { background: linear-gradient(165deg, rgba(124,196,255,.07)") });
add("Card", "Small section title .sect (accent) in a popup", T.accent, modalBg, { src: C(".sect { color: var(--t-accent); letter-spacing: .12em; }") });
add("Card", "Link (.link sky) in a popup", T.sky, modalBg, { src: C(".link { color: var(--t-sky); }") });
add("Card", "Money in (.pos) in a popup", T.ok, modalBg, { src: C(".pos { color: var(--t-ok); }") });
add("Card", "Money out / overdue (.neg) in a popup", T.late, modalBg, { src: C(".neg { color: var(--t-late); }") });
add("Card", "Due / low (.warnc) in a popup", T.warn, modalBg, { src: C(".warnc { color: var(--t-warn); }") });
add("Card", "Due / low (.warnc) on main page supply row", T.warn, cardBg.map((b) => stack("rgba(124,196,255,.04)", b)), { src: C(".suprow {") });
add("Card", "Warning badge on a tile (incl. new WC Due / WC Overdue badge)", "#f6c86a", tileBg.map((b) => stack("rgba(242,184,75,.10)", b)), { src: C(".badge.warn { background: rgba(242,184,75,.10); color: #f6c86a; }") });
add("Card", "Plain badge on a tile", "#bfe6ee", tileBg.map((b) => stack("rgba(124,196,255,.12)", b)), { src: C(".badge { background: rgba(124,196,255,.12)") });
add("Card", "Alert banner in a popup", T.warn, modalBg.map((b) => stack("rgba(242,184,75,.14)", b)), { src: C(".banner { background: rgba(242,184,75,.14)") });
add("Card", "Primary button text (gradient)", "#04161c", ["#3fc8c0", "#3a9fd8"], { src: C("button.primary { background: linear-gradient(135deg, #3fc8c0, #3a9fd8)") });
add("Card", "Secondary (alt) button text", "#bfe6ee", cardBg.map((b) => stack("rgba(124,196,255,.08)", b)), { src: C("button.primary.alt {") });
add("Card", "Selected graph chip (.segb.on)", "#04161c", T.accent, { src: C(".seg.wrap .segb.on {") });
add("Card", "Archive / Delete link (.link.danger, now --t-late)", T.late, modalBg, { src: C(".link.danger, .del.on { color: var(--t-late)") });
add("Card", "Armed delete 'Tap Again' (.del.on, now --t-late)", T.late, modalBg, { src: C(".link.danger, .del.on { color: var(--t-late)") });
add("Card", "Not counted / dim tile status (.tstat.quiet, opacity .7)", fade(T.ink, 0.7, tileBg[0]), tileBg, { src: C(".tstat.quiet { font-weight: 500; opacity: .7; }") });
add("Card", "Edit Tank column heads (.erow.rhead opacity .7, .78em)", fade(T.ink, 0.7, modalBg[0]), modalBg, { src: C(".erow.rhead { margin-bottom: 2px; opacity: .7; }") });
add("Card", "Edit Tank field captions (.rfl opacity .7, .78em)", fade(T.ink, 0.7, modalBg[0]), modalBg, { src: C(".erow .rfl { font-size: .78em; opacity: .7; }") });
add("Card", "Test box captions (.tlname 11px, opacity .75)", fade(T.ink, 0.75, modalBg[0]), modalBg, { src: C(".inputs .tlname { display: block; font-size: .8em; opacity: .75;") });
add("Card", "Text box edge #4d7a8c vs popup (non-text)", "#4d7a8c", modalBg, { nonText: true, src: C("select, input, textarea, .ask textarea { color-scheme: dark; background: #0a1820; color: var(--t-ink); border: 1px solid #4d7a8c; }") });
add("Card", "Text box edge #4d7a8c vs its own fill #0a1820 (non-text)", "#4d7a8c", "#0a1820", { nonText: true, src: C("border: 1px solid #4d7a8c; }") });
add("Card", "Quick button / tile edge (--t-line) vs popup (non-text)", stack(T.line, modalBg[0]), modalBg, { nonText: true, src: C(".qb { background: rgba(124,196,255,.07)") });
add("Card", "Tile status stripe: OK / Due / Late vs tile (non-text)", T.ok, tileBg, { nonText: true, src: C(".st-ok { border-left-color: var(--t-ok); }") });
add("Card", "Tile status stripe: planned #4b6b7a vs tile (non-text)", "#4b6b7a", tileBg, { nonText: true, src: C(".st-planned { border-left-color: #4b6b7a") });
// HA dashboard: these used to fall back to HA theme variables; F_THEME now sets them itself, so light and dark are the same
add("Card on HA light/dark", "Log line ✕ / Tap Again buttons (.del, now --t-soft)", T.soft, modalBg, { src: C(".del { color: var(--t-soft); }") });
add("Card on HA light/dark", "📈 Graph summary (--t-mute now = --t-soft)", T.soft, modalBg, { src: C(":host { --t-mute: var(--t-soft); }") });
add("Card on HA light/dark", "First-tank 'Remind Me Every 7 Days' chip when picked (.segb.on now #04161c on accent)", "#04161c", T.accent, { src: C(".segb.on { background: var(--t-accent); color: #04161c;") });
add("Card on HA light/dark", "Log line '⚠️ Can't Show This One' (.bad, --warning-color #ffa000)", "#ffa000", modalBg, { src: S(".bad { margin: 6px 0; font-weight: 600; color: var(--warning-color, #ffa000); }") });
add("Card", "Focus ring (--t-accent outline) vs popup (non-text)", T.accent, modalBg, { nonText: true, src: C("button:focus-visible, summary:focus-visible, .mtitle:focus-visible { outline: 2px solid var(--t-accent)") });
add("Card", "Focus ring (--t-accent outline) vs page (non-text)", T.accent, cardBg, { nonText: true, src: C("button:focus-visible, summary:focus-visible") });
add("App", "Import File focus ring (accent) vs card (non-text)", A.accent, A.card, { nonText: true, src: L("#importcard:has(#file:focus-visible)") });
const fails = rows.filter((r) => !r.ok);
const line = (r) => `${r.ok ? "pass" : "FAIL"}  ${r.r.toFixed(2)}:1 (needs ${r.need})  ${r.where}: ${r.what}  fg ${r.fg} on ${r.bg}  [${r.src}]`;
const out = [`FAILING (${fails.length})`, ...fails.map(line), "", `ALL PAIRS (${rows.length})`, ...rows.map(line),
  "", "Note: the app and the fish card have no light theme. index.html says color-scheme: dark and F_THEME paints its own dark background,", "so 'light' only changes the few rules above that fall back to Home Assistant theme variables."].join("\n");
fs.mkdirSync(path.join(__dirname, "out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "out", "contrast-r3.txt"), out + "\n");
console.log(out);
