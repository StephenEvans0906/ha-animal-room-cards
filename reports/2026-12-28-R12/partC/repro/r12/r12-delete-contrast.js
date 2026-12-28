// R12 part C: Corkbark's Delete buttons (class "k-btn sec btn danger" / "... arm") by the cascade, read from styles.css
// and the kit (jsdom's getComputedStyle ignores specificity). Prints the winning rule for color and background, the
// colors they resolve to, and the contrast against WCAG AA (4.5:1 for 16px / weight 600 text). Also the c1ebc77 colors.
// Run: REPO=<checkout> node r12-delete-contrast.js   (output OUT/out/r12-delete-contrast.txt)
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r12wC");
const css = fs.readFileSync(path.join(REPO, "apps/reptile/www/styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const kit = fs.readFileSync(path.join(REPO, "apps/shared/appkit.js"), "utf8");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const vars = {}; for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) if (!(m[1] in vars)) vars[m[1]] = m[2].trim();
const res = (v) => { let s = v.trim(); for (let i = 0; i < 5; i++) s = s.replace(/var\((--[\w-]+)(?:,[^)]*)?\)/g, (_, k) => vars[k] || "?"); return s; };
const spec = (sel) => [(sel.match(/#/g) || []).length, (sel.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length, (sel.replace(/\.[\w-]+|\[[^\]]+\]|:+[\w-]+(\([^)]*\))?/g, " ").match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length];
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
// the button's classes, inside a sheet (.sheet) as on Edit Animal / Edit Supply / Edit Bulb
const CLASSES = (st) => new Set(["k-btn", "sec", "btn", "wide", st]);
const matches = (sel, cl) => { const last = sel.trim().split(/[\s>+~]+/).pop(); if (!/^(button)?(\.[\w-]+)+$/.test(last)) return false; return (last.match(/\.[\w-]+/g) || []).every((c) => cl.has(c.slice(1))); };
const L = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const sheets = [["styles.css", css], ["appkit.js (adopted after)", [...kit.matchAll(/const [A-Z_0-9]+ = `([\s\S]*?)`;/g)].map((m) => m[1]).join("\n").replace(/\/\*[\s\S]*?\*\//g, "")]];
for (const st of ["danger", "arm"]) {
  const cl = CLASSES(st); const win = {};
  sheets.forEach(([name, text], si) => { let order = 0;
    for (const m of text.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) { order++;
      for (const sel of m[1].split(",")) { if (!matches(sel, cl)) continue; const sp = spec(sel.trim());
        for (const d of m[2].split(";")) { const mm = d.match(/^\s*(color|background(?:-color)?)\s*:\s*(.+?)\s*$/); if (!mm) continue; const prop = mm[1].startsWith("background") ? "background" : "color";
          const cand = { sel: sel.trim(), sp, si, order, v: mm[2], name };
          const cur = win[prop]; if (!cur || cmp(sp, cur.sp) > 0 || (cmp(sp, cur.sp) === 0 && (si > cur.si || (si === cur.si && order > cur.order)))) win[prop] = cand; } } } });
  const fg = res(win.color.v), bg = res(win.background.v);
  say(`Delete button (${st}): color ${win.color.v} → ${fg} from "${win.color.sel}" (${win.color.sp}) in ${win.color.name}; background ${win.background.v} → ${bg} from "${win.background.sel}" (${win.background.sp}) in ${win.background.name}`);
  const r = /^#[0-9a-f]{6}$/i.test(fg) && /^#[0-9a-f]{6}$/i.test(bg) ? ratio(fg, bg) : NaN;
  say(`   contrast ${r.toFixed(2)}:1 · ${r >= 4.5 ? "passes" : "BELOW"} WCAG AA 4.5:1 for 16px / 600 text`);
}
say(`c1ebc77 (R11) for comparison: danger #ffb4a8 on #3a1d1a = ${ratio("#ffb4a8", "#3a1d1a").toFixed(2)}:1; armed #ffffff on #b84a35 = ${ratio("#ffffff", "#b84a35").toFixed(2)}:1`);
fs.writeFileSync(path.join(__dirname, "..", "..", "out", "r12-delete-contrast.txt"), out.join("\n") + "\n");
