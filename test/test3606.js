// test3606 (R11 finding 13): the shared look kit's CSS reads the app's own tokens, never Siphon's colors: the Pro hero's
// avatar is --k-warn with --k-bg (no #f2b14c / #3a2400), the text on --k-late is --k-bg (no #1a0703), Money's Spent bars
// and legend are --k-late (no #a9b4ff fallback: no app sets --k-spent); and every text size is on the kit's type scale
// (--k-fs-c / l / b / h / t / d), times --k-navk / --k-fitk where the kit shrinks it to fit (cut-off text, test5000). Only an emoji or glyph box (an avatar, a picture) keeps a px size, sized as a picture.
const assert = require("assert"), fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const w = new JSDOM("<!doctype html><html><head></head><body></body></html>", { runScripts: "outside-only" }).window;
w.eval(fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8"));
const css = w.APPKIT.css;
for (const hex of ["#f2b14c", "#3a2400", "#1a0703", "#a9b4ff"]) assert.ok(!css.toLowerCase().includes(hex), `no ${hex} in the kit`);
assert.ok(!/--k-spent/.test(css), "no --k-spent (no app sets it)");
const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").split("}").map((r) => r.split("{")).filter((x) => x.length === 2).map(([sel, body]) => ({ sel: sel.trim(), body }));
const pro = rules.find((r) => /\.k-prohero \.k-row-av/.test(r.sel) && /background/.test(r.body));
assert.ok(pro && /background: var\(--k-warn\)/.test(pro.body) && /color: var\(--k-bg\)/.test(pro.body), "the Pro avatar: the app's --k-warn and --k-bg");
const SCALE = /^(?:var\(--k-fs-[cslbhtd]\)|calc\(var\(--k-fs-[cslbhtd]\) \* var\(--k-(?:navk|fitk), 1\)\)|inherit|1em|100%)$/;
// a box that holds an emoji or a glyph as its picture (its size is the picture's, not text)
const GLYPH = /k-row-av|k-hero-av|k-hero-ph|k-pcard-ph|k-empty-pic|k-tab-ic|k-chev|k-sheet-x|k-x\b|kemo|k-emo/;
const bad = [];
for (const { sel, body } of rules) {
  for (const m of body.matchAll(/(?:^|;)\s*font-size:\s*([^;]+)/g)) { const v = m[1].trim(); if (!SCALE.test(v) && !(GLYPH.test(sel) && /^\d+px$/.test(v))) bad.push(`${sel} { font-size: ${v} }`); }
  for (const m of body.matchAll(/(?:^|;)\s*font:\s*([^;]+)/g)) { const v = m[1].trim(); if (v === "inherit") continue; const size = (v.match(/(?:^|\s)((?:var\(--[\w-]+\)|calc\(var\(--k-fs-\w\) \* var\(--k-(?:navk|fitk), 1\)\)|[\d.]+px))(?:\/|\s)/) || [])[1]; if (!size || !SCALE.test(size)) bad.push(`${sel} { font: ${v} }`); }
}
assert.deepStrictEqual(bad, [], "every text size on the kit's scale");
console.log("test3606 ok");
