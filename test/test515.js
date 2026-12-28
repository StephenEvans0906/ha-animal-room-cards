// Redesign B (test515): accessibility and wording on the app's new screens. Every button has a name a screen reader can
// say (its words or aria-label) and every line icon is hidden from screen readers; the snackbar is a polite live region;
// text colors keep a contrast of at least 4.5:1 on the surfaces they sit on (tokens in applayout.js and index.html);
// reduced motion is respected; labels are Title Case; no "tick" wording, no metric units; the group "Invert" shows as
// "Invertebrates"; emoji in what the user typed in a text box are left alone.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed } = require("./app-boot.js");
const { titleCaseBad } = require("./onb-boot.js");
const lum = (hex) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  const { R, RA, card, $ } = h;
  const APP = h.w.ARC.APP;
  // contrast
  const tok = (k) => new RegExp(`--a-${k}: (#[0-9a-f]{6})`).exec(APP.CSS)[1];
  for (const fg of ["tx", "mu", "ac", "warn", "late", "ok"]) for (const bg of ["bg", "s1", "s2"]) {
    const r = ratio(tok(fg), tok(bg)); assert.ok(r >= 4.5, `--a-${fg} on --a-${bg}: ${r.toFixed(2)}`);
  }
  assert.ok(ratio(tok("on"), tok("ac")) >= 4.5, "text on the accent (Log button, primary)");
  const html = fs.readFileSync(path.join(__dirname, "../app/www/index.html"), "utf8");
  assert.ok(ratio("#a3bbc1", "#0f2128") >= 4.5, "bottom bar labels"); assert.ok(/#appnav(:not\(\.k-nav\))? button \{[^}]*color: var\(--a-mu\)/.test(html)); // (with the shared kit: .k-nav .k-tab, --k-muted, test3414)
  assert.ok(ratio("#0a181e", "#dcebec") >= 4.5 && ratio("#00675e", "#dcebec") >= 4.5, "snackbar text and its Undo");
  assert.ok(/prefers-reduced-motion: reduce/.test(APP.CSS) && /prefers-reduced-motion: reduce/.test(html), "reduced motion");
  assert.strictEqual($("toast").getAttribute("role"), "status"); assert.strictEqual($("toast").getAttribute("aria-live"), "polite");
  // names and icons on every screen
  const named = (root, where) => {
    root.querySelectorAll("button").forEach((b) => { const n = (b.getAttribute("aria-label") || b.textContent || "").trim(); assert.ok(n, `${where}: a button with no name: ${b.outerHTML.slice(0, 120)}`); });
    root.querySelectorAll("svg.ic").forEach((s) => assert.strictEqual(s.getAttribute("aria-hidden"), "true", `${where}: icon hidden`));
    const bad = titleCaseBad(root, ["gal", "°F", "d", "app", "local", "galWater"]); assert.deepStrictEqual(bad, [], `${where}: Title Case`);
    // ("galWater": a kit row's size ("40 gal") and its status line ("Water Change …") are separate lines, read here as one text)
    const txt = root.textContent;
    assert.ok(!/\btick/i.test(txt), `${where}: no "tick" wording`);
    assert.ok(!/\d\s?(°C|liters?|litres?|cm|ml\b)|\bL\b(?!\w)/.test(txt.replace(/\bmL\b/g, "")), `${where}: no metric units`);
  };
  const screens = [];
  named(R("ha-card"), "Today"); screens.push("today");
  await h.tap($("nav_tanks")); named(R("ha-card"), "Tanks");
  assert.ok(RA(".fc").some((x) => /^Invertebrates 1$/.test(h.sq(x.textContent))), "Invertebrates");
  assert.ok(!RA(".fc").some((x) => /\bInvert\b/.test(x.textContent)));
  await h.tap("#appmenu"); named(R(".amenu"), "Tanks menu"); await h.tap("#menuclose");
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  await h.tap(R(`[data-open="${rose.uid}"]`));
  for (const k of ["overview", "water", "livestock", "log"]) { await h.tap(`#tt-${k}`); named(R(`#tp-${k}`), `tank ${k}`); }
  named(R(".tpbar"), "tank bar");
  await h.tap("#tpmenu"); named(R(".amenu"), "tank menu"); await h.tap("#menuclose");
  await h.tap("#tt-overview"); await h.tap("#tpfab"); named(R("#sheetov"), "Log sheet");
  await h.tap("#sheetclose");
  await h.tap("#close");
  named($("appnav"), "bottom bar");
  await h.tap($("nav_more")); named($("morehome"), "More");
  // a user's emoji in a textarea stays as typed; chrome emoji become icons
  const out = APP.deEmoji('<button class="qb">💧 30% WC</button><textarea id="n">💧 my note</textarea><option>💧 Water</option>');
  assert.ok(/<button class="qb"><svg class="ic ie"[^>]*>.*<\/svg>30% WC<\/button>/.test(out), out);
  assert.ok(out.includes("<textarea id=\"n\">💧 my note</textarea>") && out.includes("<option>Water</option>"));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(APP.toastIcon("✅ Logged: Thing"))), { icon: "check", text: "Logged: Thing" });
  console.log("test515 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
