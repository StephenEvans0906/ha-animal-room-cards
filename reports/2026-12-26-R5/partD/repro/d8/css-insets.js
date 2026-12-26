// D8: static CSS scan. Every rule with position: fixed (or sticky at top/bottom) in the three apps' CSS: does it keep
// clear of the status bar / nav bar (uses --sat/--sab/--it/--ib/--sal/--sar/--il/--ir or env(safe-area-inset-*)), or is
// it full-screen / a backdrop? And every white-space: nowrap rule (what can't wrap at 200% text).
//   REPO=<checkout> node css-insets.js  → out/css-insets.txt
const L = require("./lib.js"), fs = require("fs"), path = require("path");
const FILES = ["cards/shared.js", "cards/applayout.js", "cards/animal-room-cards.js", "cards/isopod-room-card.js", "app/www/index.html", "app/www/away.js", "app/www/sitter.js", "app/www/cycling.js", "app/www/sitter-siphon.js", "app/www/importer.js", "app/www/problems.js", "app/www/arrival.js", "app/www/planner.js", "apps/reptile/www/styles.css", "apps/reptile/www/rapp.js", "apps/reptile/www/rsitter.js", "apps/reptile/www/rlabel.js", "apps/isopod/src/index.html", ...fs.readdirSync(path.join(L.REPO, "apps/isopod/src")).filter((f) => /\.js$/.test(f) && f !== "isoguide-data.js").map((f) => "apps/isopod/src/" + f)];
const out = [];
for (const f of FILES) {
  let src; try { src = L.read(f); } catch (e) { continue; }
  const lines = src.split("\n");
  const re = /([^{}]{1,300})\{([^{}]*position:\s*(fixed|sticky)[^{}]*)\}/g; let m;
  while ((m = re.exec(src))) {
    const sel = m[1].trim().split(/[;\n]/).pop().trim().slice(-120), body = m[2];
    const line = src.slice(0, m.index).split("\n").length;
    const safe = /--sa[tblr]|--i[tblr]\b|--it|--ib|--il|--ir|safe-area-inset|--navh|--kb|--arc-overlay-bottom/.test(body);
    const full = /(^|;|\s)inset:\s*0|top:\s*0[^.]*?(right|bottom|left):\s*0/.test(body.replace(/\s+/g, " ")) || /top:\s*0;\s*right:\s*0;\s*bottom:\s*0;\s*left:\s*0/.test(body);
    const edge = /bottom:\s*[0-9]|top:\s*[0-9]|bottom:\s*calc|top:\s*calc/.test(body);
    out.push(`${safe ? "inset-aware" : full ? "full-screen" : edge ? "NO INSET" : "other"}\t${f}:${line}\t${sel}\t${body.replace(/\s+/g, " ").slice(0, 160)}`);
  }
}
const nw = [];
for (const f of FILES) { let src; try { src = L.read(f); } catch (e) { continue; } const re = /([^{}]{1,200})\{([^{}]*white-space:\s*nowrap[^{}]*)\}/g; let m; while ((m = re.exec(src))) { const line = src.slice(0, m.index).split("\n").length; nw.push(`${f}:${line}\t${m[1].trim().split(/[;\n]/).pop().trim().slice(-90)}\t${/text-overflow:\s*ellipsis|overflow:\s*hidden/.test(m[2]) ? "clips with … " : "NO CLIP"}`); } }
L.writeOut("css-insets.txt", "# position fixed/sticky rules\n" + out.sort().join("\n") + "\n\n# white-space: nowrap rules\n" + nw.join("\n") + "\n");
console.log(out.filter((x) => x.startsWith("NO INSET")).join("\n"));
console.log(nw.filter((x) => /NO CLIP/.test(x)).length, "nowrap rules without clipping of", nw.length);
