// E14: every string literal and template text in the three apps' screen code (acorn), plus the HTML pages and What's New
// files, searched for words that must never be on a screen: "WC" (say Water Change) and "tick" (say check / mark).
// Comments are left out (acorn drops them). Each hit: file:line and the literal. Output: OUT/out/strings-wc-tick.txt
//   REPO=<checkout> node strings.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e14w");
const acorn = require(path.join(REPO, "node_modules/acorn")), walk = require(path.join(REPO, "node_modules/acorn-walk"));
const DIRS = ["cards", "app/www", "apps/isopod/src", "apps/reptile/www", "apps/shared"];
const skip = /species-data|plant-data|guide-data|rguide-data|isoguide-data|\.min\.|config\.js$/;
const files = [];
for (const d of DIRS) for (const f of fs.readdirSync(path.join(REPO, d))) { const p = path.join(d, f); if (/\.js$/.test(f) && !skip.test(f) && fs.statSync(path.join(REPO, p)).isFile()) files.push(p); }
const RX = [["WC", /\bWCs?\b/], ["tick", /\btick(s|ed|ing)?\b/i]];
const out = [], seen = new Set();
const lineOf = (src, i) => src.slice(0, i).split("\n").length;
for (const f of files) {
  const src = fs.readFileSync(path.join(REPO, f), "utf8"); let ast;
  try { ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "script", allowHashBang: true, allowReturnOutsideFunction: true }); } catch (e) { try { ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" }); } catch (e2) { out.push(`?? ${f}: ${e2.message}`); continue; } }
  const hit = (txt, at, kind) => {
    for (const [k, rx] of RX) if (rx.test(txt)) {
      // property keys, ids, CSS and data keys are not screen text: a literal that is one bare word of code (wc, wcDays, "tick")
      if (/^[a-z_$][\w$]*$/.test(txt.trim()) && !/^tick$/i.test(txt.trim())) continue;
      if (/^[\s\w.#\[\]="'>:-]*$/.test(txt) && /[#.\[]/.test(txt) && !/\s[A-Z][a-z]/.test(txt)) continue; // a selector
      const key = `${f}:${lineOf(src, at)}:${k}`; if (seen.has(key)) continue; seen.add(key);
      out.push(`${k.padEnd(4)} ${f}:${lineOf(src, at)} (${kind}) ${JSON.stringify(txt.length > 160 ? txt.slice(0, 160) + "…" : txt)}`);
    }
  };
  walk.full(ast, (n) => {
    if (n.type === "Literal" && typeof n.value === "string") hit(n.value, n.start, "string");
    else if (n.type === "TemplateElement") hit(n.value.cooked || n.value.raw, n.start, "template");
  });
}
for (const f of ["app/www/index.html", "apps/isopod/src/index.html", "apps/reptile/www/index.html", "app/www/whatsnew.json", "apps/isopod/src/whatsnew.json", "apps/reptile/www/whatsnew.json"]) {
  const src = fs.readFileSync(path.join(REPO, f), "utf8"); const text = f.endsWith(".html") ? src.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, (m) => m.replace(/[^\n]/g, " ")).replace(/<[^>]+>/g, (m) => { const a = /(?:aria-label|title|placeholder|alt)="([^"]*)"/.exec(m); return a ? " " + a[1] + " " + m.replace(/[^\n]/g, "").slice(a[1].length + 2) : m.replace(/[^\n]/g, " "); }) : src;
  text.split("\n").forEach((l, i) => { for (const [k, rx] of RX) if (rx.test(l)) out.push(`${k.padEnd(4)} ${f}:${i + 1} (page) ${JSON.stringify(l.trim().slice(0, 160))}`); });
}
const body = `Scanned ${files.length} script files + 3 pages + 3 What's New files.\n` + (out.length ? out.join("\n") : "No hits.") + "\n";
fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "strings-wc-tick.txt"), body); console.log(body);
