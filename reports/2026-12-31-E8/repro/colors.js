// E8 (color alone): every shown element whose class gives it a status color (late / warn / ok / soon / due / in / out …,
// a dot, a badge, a line), on the main screens, Today, Log, Money and an item's page of each app, with the words next to it
// (its own text, and its row's: what a reader and a color-blind keeper get). A color class whose row says nothing of the
// status in words is listed as COLOR ONLY.  REPO=<checkout> node colors.js
const fs = require("fs"), path = require("path");
const { BOOT, tick } = require("./boot"); const { cascadeFor } = require("./csfor"); const A = require("./a11ylib"); const C = require("./color");
const OUT = path.resolve(__dirname, "../out");
const CLS = /\b(late|warn|ok|soon|due|over|bad|good|danger|err|crit|alert|hot|cold|low|high|inc|outc|pos|neg|st-[\w-]+|lv-[\w-]+|tone-[\w-]+|k-dot|sale|buy|trade|sold|amber|green|red)\b/;
const WORDS = /overdue|due|late|today|soon|in \d+d|never|missing|out of range|too (high|low|hot|cold)|high|low|ok\b|good|fine|paused|done|logged|tended|sale|sold|purchase|bought|trade|spent|in \$|\+\$|−\$|-\$|net|profit|loss|warning|watch|problem|need|alert|danger|safe|normal|in range|on order|arrived|cancel|new\b|fed|refus|skip|gravid|blue|shed|ago|since|yesterday|last/i;
const ROUTES = { siphon: [["main", []], ["today", ["#nav_today"]], ["log", ["#nav_log"]], ["money", ["#nav_money"]], ["tank", ["[data-open]"]], ["tank water", ["[data-open]", "[data-ttab=water]"]], ["more", ["#nav_more"]]],
  corkbark: [["main", []], ["today", ["[data-act=tab][data-t=today]"]], ["log", ["[data-act=tab][data-t=log]"]], ["money", ["[data-act=tab][data-t=money]"]], ["animal", ["[data-act=animal]"]]],
  leaflitter: [["main", []], ["today", ["[data-tab=today]"]], ["log", ["[data-tab=log]"]], ["money", ["[data-tab=money]"]], ["colony", ["[data-open]"]]] };
(async () => {
  const lines = []; const only = [];
  for (const app of Object.keys(ROUTES)) for (const [nm, steps] of ROUTES[app]) {
    const h = await BOOT[app](); for (const s of steps) { const e = A.qDeep(h.w.document, s).filter((x) => !x.closest(".k-nav") || /nav_|data-t=|data-tab=/.test(s))[0]; if (e) { e.click(); await tick(320); } else lines.push(`${app} ${nm}: no ${s}`); }
    const cs = cascadeFor(h); const seen = new Set();
    for (const e of A.walk(h.w.document)) {
      const cl = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || ""); const m = CLS.exec(cl); if (!m || !cs.shown(e)) continue;
      if (/^(HTML|BODY)$/.test(e.tagName) || e.closest(".k-nav")) continue;
      // the row: the nearest control, list row or card around it
      const row = e.closest("button, [role=button], li, .k-row, .k-krow, .row, tr, .k-card, .card") || e.parentElement;
      const own = A.vtext(e, cs); const rowTxt = (row && (row.getAttribute("aria-label") || A.vtext(row, cs))) || "";
      const col = C.parseColor(cs.value(e, "color")); const bgc = cs.value(e, "background-color") || cs.value(e, "background") || "";
      const k = `${cl}|${own.slice(0, 20)}|${rowTxt.slice(0, 30)}`; if (seen.has(k)) continue; seen.add(k);
      const says = WORDS.test(own) || WORDS.test(rowTxt);
      const ln = `${app.padEnd(10)} ${nm.padEnd(11)} .${m[1].padEnd(8)} <${A.describe(e)}> color ${col ? C.hex(col) : "?"}${/#|rgb/.test(bgc) ? " fill " + bgc.slice(0, 30) : ""}  own "${own.slice(0, 50)}"  row "${rowTxt.slice(0, 90)}"${says ? "" : "   ← COLOR ONLY?"}`;
      lines.push(ln); if (!says) only.push(ln);
    }
    h.w.close();
  }
  const txt = ["== no status words next to the color (to judge by hand)", ...only, "", "== every status-colored element", ...lines].join("\n") + "\n";
  fs.writeFileSync(path.join(OUT, "colors.txt"), txt); console.log(only.join("\n") || "none color-only"); console.log(lines.length, "colored elements"); process.exit(0);
})();
