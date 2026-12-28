// R12 blocker 2 (Corkbark, Duet part C r12-delete-contrast): the kit-styled Delete button's text reads at 4.5:1 or more
// (16px / 600 text) on its own background, and the armed "Tap Again" state too. Read from apps/reptile/www/styles.css.
const fs = require("fs"), path = require("path"), assert = require("assert");
const css = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/styles.css"), "utf8");
const vars = {}; for (const m of css.matchAll(/(--k-[\w-]+):\s*(#[0-9a-fA-F]{6})/g)) if (!(m[1] in vars)) vars[m[1]] = m[2];
const val = (v) => { v = v.trim(); const m = /^var\((--k-[\w-]+)\)$/.exec(v); return m ? vars[m[1]] : v; };
const rule = (sel) => { const m = new RegExp(sel.replace(/\./g, "\\.") + "\\s*\\{([^}]*)\\}").exec(css); assert.ok(m, sel + " is in styles.css"); const o = {}; for (const d of m[1].split(";")) { const [k, ...r] = d.split(":"); if (r.length) o[k.trim()] = val(r.join(":")); } return o; };
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => p - q); return (y + 0.05) / (x + 0.05); };
for (const sel of [".k-btn.btn.danger", ".k-btn.btn.arm"]) {
  const r = rule(sel), fg = r.color, bg = r.background;
  assert.ok(/^#[0-9a-f]{6}$/i.test(fg) && /^#[0-9a-f]{6}$/i.test(bg), `${sel}: plain colors (${fg} on ${bg})`);
  const c = ratio(fg, bg);
  assert.ok(c >= 4.5, `${sel}: ${fg} on ${bg} reads at ${c.toFixed(2)}:1, under 4.5:1`);
  console.log(`ok ${sel}: ${fg} on ${bg} = ${c.toFixed(2)}:1`);
}
console.log("ok test3671");
