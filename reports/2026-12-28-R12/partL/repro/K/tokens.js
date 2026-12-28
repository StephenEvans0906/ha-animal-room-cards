// R11 part K (1): every hard-coded color, size or font outside the --k-* tokens, in the kit and in each app's own CSS, with
// file and line. Reads CSS files, <style> blocks in HTML, and CSS inside JS strings / template literals (acorn) plus
// style="..." attributes drawn from JS. Writes OUT/out/hardcoded-<app>.tsv and prints a summary.
//   REPO=<checkout> node tokens.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wK");
const OUT = path.resolve(__dirname, "../out");
const acorn = require(path.join(REPO, "node_modules/acorn"));
const walk = require(path.join(REPO, "node_modules/acorn-walk"));
const { parse: parseCss, splitTop } = require("./cascade");

const rd = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const ls = (d, re) => fs.readdirSync(path.join(REPO, d)).filter((f) => re.test(f)).map((f) => d + "/" + f);
// the reptile app's www holds copies of shared files (configure.js); count them once, under "shared"
const corkCopies = new Set(["appkit.js", "appupdate.js", "reptilelogic.js", "journal.js", "sitter.js", "importer.js", "config.js"]);
const SOURCES = {
  kit: ["apps/shared/appkit.js"],
  siphon: ["app/www/index.html", "cards/applayout.js", "cards/animal-room-cards.js", ...ls("app/www", /\.js$/).filter((f) => !/sitter\.js$|journal|photokeeper|isopodlogic|reptilelogic|plant-data|species-data/.test(f))],
  corkbark: ["apps/reptile/www/styles.css", "apps/reptile/www/index.html", ...ls("apps/reptile/www", /\.js$/).filter((f) => !corkCopies.has(path.basename(f)))],
  leaflitter: ["apps/isopod/src/index.html", "cards/isopod-room-card.js", ...ls("apps/isopod/src", /\.js$/).filter((f) => !/isoguide-data/.test(f))],
  shared: ["cards/shared.js", "cards/journal.js", "cards/phototimeline.js", "cards/share-card.js", "app/www/sitter.js", "app/www/photokeeper.js", "app/www/appupdate.js"],
};
const COLOR_P = /^(color|background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|text-shadow|fill|stroke|caret-color|accent-color|text-decoration-color|column-rule|filter)$/;
const SIZE_P = /^(font-size|line-height)$/;
const SPACE_P = /^(padding|padding-(top|right|bottom|left)|margin|margin-(top|right|bottom|left)|gap|row-gap|column-gap|padding-inline|padding-block|margin-inline|margin-block)$/;
const DIM_P = /^(height|min-height|max-height|width|min-width|max-width|border-radius|border-(top|bottom)-(left|right)-radius|flex-basis|inset|top|bottom|left|right)$/;
const COLOR_LIT = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\b(white|black|red|green|blue|gold|gray|grey|orange|yellow|silver|navy|teal|purple|pink|brown|maroon|olive|lime|aqua|fuchsia|tomato|crimson)\b/;
const LEN_LIT = /(^|[\s(,])-?(\d*\.)?\d+(px|em|rem|vh|vw|%)\b/;

function cssChunksOfJs(file, src) {
  const out = [];
  let ast; try { ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "script", allowHashBang: true, locations: true }); } catch (e) { try { ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module", locations: true }); } catch (e2) { return out; } }
  const take = (text, line) => {
    if (/[^{}]*\{[^{}]*[a-z-]+\s*:[^{}]*\}/.test(text) && /;|\}/.test(text) && !/=>|function\s*\(|return\s/.test(text)) out.push({ kind: "css", text, line });
    const re = /style="([^"]*)"/g; let m; while ((m = re.exec(text))) if (m[1].includes(":")) out.push({ kind: "inline", text: m[1], line: line + text.slice(0, m.index).split("\n").length - 1 });
  };
  walk.full(ast, (n) => {
    if (n.type === "TemplateLiteral") for (const q of n.quasis) take(q.value.raw, q.loc.start.line);
    else if (n.type === "Literal" && typeof n.value === "string" && n.value.length > 8) take(n.raw.slice(1, -1), n.loc.start.line);
  });
  return out;
}
function cssChunksOfHtml(src) {
  const out = []; const re = /<style[^>]*>([\s\S]*?)<\/style>/g; let m;
  while ((m = re.exec(src))) out.push({ kind: "css", text: m[1], line: src.slice(0, m.index + m[0].indexOf(">") + 1).split("\n").length });
  const ri = /style="([^"]*)"/g; while ((m = ri.exec(src))) out.push({ kind: "inline", text: m[1], line: src.slice(0, m.index).split("\n").length });
  return out;
}
// declarations with their lines: walk the chunk text ourselves so each declaration keeps its line
function declsWithLines(chunk) {
  const res = [];
  if (chunk.kind === "inline") { for (const d of splitTop(chunk.text, ";")) { const k = d.indexOf(":"); if (k > 0) res.push({ sel: "style=", p: d.slice(0, k).trim().toLowerCase(), v: d.slice(k + 1).trim(), line: chunk.line }); } return res; }
  const t = chunk.text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const stack = []; let i = 0, start = 0;
  const lineAt = (pos) => chunk.line + t.slice(0, pos).split("\n").length - 1;
  while (i < t.length) {
    const c = t[i];
    if (c === "{") { const head = t.slice(start, i).trim(); stack.push(head); start = i + 1; }
    else if (c === "}" || c === ";") {
      const seg = t.slice(start, i); const k = seg.indexOf(":");
      const sel = stack.filter((s) => !s.startsWith("@")).pop() || "";
      if (k > 0 && sel && !/[{}]/.test(seg)) { const p = seg.slice(0, k).trim(); if (/^-?-?[a-zA-Z-]+$/.test(p)) res.push({ sel: sel.replace(/\s+/g, " "), p: p.startsWith("--") ? p : p.toLowerCase(), v: seg.slice(k + 1).replace(/!\s*important/i, "").trim(), line: lineAt(start + seg.search(/\S/)) }); }
      if (c === "}") stack.pop();
      start = i + 1;
    }
    i++;
  }
  return res;
}
function classify(d) {
  const { p, v } = d;
  if (p.startsWith("--")) return p.startsWith("--k-") ? null : (COLOR_LIT.test(v) ? { cat: "app-palette", why: "a non-kit custom property holds a color" } : null);
  const noK = v.replace(/var\(\s*--k-[\w-]+\s*(,[^()]*(\([^()]*\))*[^()]*)?\)/g, "K");
  const nonK = /var\(\s*--(?!k-)[\w-]+/.test(noK);
  const fallbackLit = /var\(\s*--k-[\w-]+\s*,\s*[^)]*(#[0-9a-f]{3,8}|\d+px)/i.test(v);
  if (COLOR_P.test(p)) {
    if (COLOR_LIT.test(noK.replace(/rgba\(0,\s*0,\s*0,[^)]*\)/g, "SHADOW"))) return { cat: "color", why: "literal color" };
    if (/rgba\(0,\s*0,\s*0/.test(noK) && /shadow/.test(p)) return { cat: "shadow", why: "literal black shadow" };
    if (nonK) return { cat: "color-appvar", why: "app token, not --k-*" };
    if (fallbackLit) return { cat: "fallback", why: "literal only as a var() fallback" };
    return null;
  }
  if (p === "font-family" || (p === "font" && !/^(inherit|initial|unset)$/.test(v))) {
    const fam = p === "font" ? v.replace(/^.*?(\d*\.?\d+(px|em|rem|%)|var\([^)]*\))(\/\S+)?\s+/, "") : v;
    if (/^(inherit|initial|unset)$/.test(fam.trim()) || /var\(--k-font/.test(v)) {} else if (!/^var\(--k-font/.test(fam.trim()) && fam.trim()) return { cat: "font", why: "font family not --k-font-*" };
  }
  if (SIZE_P.test(p) || p === "font") {
    const sz = p === "font" ? (v.match(/(^|\s)(-?\d*\.?\d+(px|em|rem|%))(\/|\s)/) || [])[2] : v;
    if (sz && LEN_LIT.test(" " + sz) && !/^var\(--k-fs/.test(sz) && p !== "line-height") return { cat: "type-size", why: "literal font size" };
  }
  if (SPACE_P.test(p)) { if (/(^|[\s(,])-?(\d*\.)?[1-9]\d*(\.\d+)?px/.test(noK)) return { cat: "spacing", why: "literal px spacing" }; }
  if (DIM_P.test(p)) { if (/(^|[\s(,])-?(\d*\.)?[1-9]\d*(\.\d+)?px/.test(noK)) return { cat: "size", why: "literal px size" }; }
  return null;
}
const summary = {};
for (const [app, files] of Object.entries(SOURCES)) {
  const rows = [];
  for (const f of files) {
    if (!fs.existsSync(path.join(REPO, f))) continue;
    const src = rd(f);
    const chunks = /\.css$/.test(f) ? [{ kind: "css", text: src, line: 1 }] : /\.html$/.test(f) ? cssChunksOfHtml(src) : cssChunksOfJs(f, src);
    for (const ch of chunks) for (const d of declsWithLines(ch)) { const c = classify(d); if (c) rows.push({ file: f, line: d.line, sel: d.sel.slice(0, 90), p: d.p, v: d.v.slice(0, 100), ...c, kitSel: /(^|[\s,>+~(])[.]k-|\bk-[\w-]+/.test(d.sel) }); }
  }
  // dedupe (a literal seen twice: a string and its template)
  const seen = new Set(); const uniq = rows.filter((r) => { const k = `${r.file}:${r.line}:${r.p}:${r.v}:${r.sel}`; if (seen.has(k)) return false; seen.add(k); return true; });
  fs.writeFileSync(path.join(OUT, `hardcoded-${app}.tsv`), "file\tline\tkit selector\tcategory\tselector\tproperty\tvalue\n" + uniq.map((r) => [r.file, r.line, r.kitSel ? "KIT" : "", r.cat, r.sel, r.p, r.v].join("\t")).join("\n") + "\n");
  const by = {}; for (const r of uniq) { const k = r.cat; by[k] = by[k] || { all: 0, kit: 0 }; by[k].all++; if (r.kitSel) by[k].kit++; }
  const perFile = {}; for (const r of uniq) perFile[r.file] = (perFile[r.file] || 0) + 1;
  summary[app] = { total: uniq.length, byCat: by, perFile, kitRules: uniq.filter((r) => r.kitSel).map((r) => `${r.file}:${r.line}  ${r.sel} { ${r.p}: ${r.v} }  [${r.cat}]`) };
}
fs.writeFileSync(path.join(OUT, "hardcoded-summary.json"), JSON.stringify(summary, null, 1));
for (const [app, s] of Object.entries(summary)) {
  console.log(`\n== ${app}: ${s.total} hard-coded declarations`);
  console.log("  by category (all / in a rule on a .k-* selector):", Object.entries(s.byCat).map(([k, v]) => `${k} ${v.all}/${v.kit}`).join(", "));
  console.log("  per file:", Object.entries(s.perFile).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(", "));
}
