// O. Accessibility: text scaling to 200%. jsdom has no layout, so this reads the CSS of the app page and the fish card
// (ARC.STYLE + F_THEME) and lists the rules that can cut, hide or overflow text when the font is twice as big:
// fixed heights / max-heights, overflow:hidden, white-space:nowrap, text-overflow, fixed px grid columns and fixed px font sizes.
// It also checks the viewport meta (pinch zoom allowed?) and whether sizes are in px (which Android WebView's text zoom still scales)
// Run: node repro/text-scale.js   Output: repro/out/text-scale.txt
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/zw8";
const files = { "app/www/index.html": null, "cards/shared.js": "const STYLE = `", "cards/animal-room-cards.js": "const F_THEME = `" };
const out = [];
for (const [f, start] of Object.entries(files)) {
  const src = fs.readFileSync(path.join(REPO, f), "utf8");
  let i0 = 0, i1 = src.length;
  if (start) { i0 = src.indexOf(start); i1 = src.indexOf("`;", i0); } else { i0 = src.indexOf("<style>"); i1 = src.indexOf("</style>"); }
  const lineAt = (i) => src.slice(0, i).split("\n").length;
  const css = src.slice(i0, i1);
  const re = /([^{}]+)\{([^{}]*)\}/g; let m;
  while ((m = re.exec(css))) {
    const sel = m[1].trim().split("\n").pop().trim(), body = m[2];
    const hits = [];
    for (const d of body.split(";")) {
      const t = d.trim(); if (!t) continue;
      if (/^(height|max-height)\s*:\s*\d/.test(t)) hits.push(t);
      if (/overflow(-x|-y)?\s*:\s*hidden/.test(t)) hits.push(t);
      if (/white-space\s*:\s*nowrap/.test(t)) hits.push(t);
      if (/text-overflow/.test(t)) hits.push(t);
      if (/grid-template-columns:.*\d+px/.test(t) && !/minmax\(\s*\d+px/.test(t.replace(/minmax\(0, 1fr\)/g, ""))) hits.push(t);
      if (/font(-size)?\s*:\s*[^;]*\b\d+px/.test(t)) hits.push(t);
    }
    if (hits.length) out.push(`${f}:${lineAt(i0 + m.index + m[0].indexOf(m[1].trim().split("\n").pop().trim()))}  ${sel.slice(0, 70)}  →  ${hits.join("; ")}`);
  }
}
const html = fs.readFileSync(path.join(REPO, "app/www/index.html"), "utf8");
const vp = (html.match(/<meta name="viewport" content="([^"]+)"/) || [])[1];
const head = [`viewport meta: "${vp}" → pinch zoom ${/user-scalable=no|maximum-scale=1(\.0)?\b/.test(vp) ? "BLOCKED" : "allowed"}`, "",
  "Rules that can cut or overflow text at 200% (read each against the screens; most are safe, see report):"];
const txt = head.concat(out).join("\n");
fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "out", "text-scale.txt"), txt + "\n");
console.log(txt);
