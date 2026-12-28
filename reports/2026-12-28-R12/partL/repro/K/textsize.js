// R11 part K: the smallest text on each main screen and sheet, by the cascade (font-size of every visible element that holds
// text of its own). The kit's smallest size is 13px (--k-fs-c); 11-12px only in its tab labels, badge and chart labels.
//   REPO=<checkout> node textsize.js
const { BOOT, tick } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const q = (h, sel) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(sel)]; if (e.length) return e; } return []; };
const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
(async () => {
  const out = [];
  for (const app of ["siphon", "corkbark", "leaflitter"]) for (const scr of ["main", "today", "log", "money", "more", "menu", "add", "detail", "logsheet"]) {
    const h = await BOOT[app](); const w = h.w;
    const tabs = q(h, ".k-nav .k-tab"); const ti = ["main", "today", "log", "money", "more"].indexOf(scr);
    if (ti >= 0) tabs[ti].click(); else { tabs[0].click(); await tick(100); const b = q(h, { menu: MENU, add: ADD, detail: OPEN, logsheet: LOG }[scr][app])[0]; if (b) b.click(); }
    await tick(300);
    w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(process.env.REPO || "/root/w/r11wK", "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
    const cs = new Cascade(w, w.APPKIT.css);
    const fr = q(h, '[role="dialog"], .k-sheet, .k-full, .k-msheet, .overlay > .modal, .sheet, #ov > .tpage').filter((e) => cs.shown(e) && !e.closest("[inert]")).pop();
    const scope = fr ? [fr] : h.roots();
    const small = new Map(); let n = 0;
    for (const r of scope) for (const e of (r.querySelectorAll ? r.querySelectorAll("*") : [])) {
      if (!cs.shown(e) || e.closest("[aria-hidden=true], .k-nav, .k-vh, svg, .k-bar-m, .k-badge, .k-chart, .mbars") || /^(STYLE|SCRIPT|svg|path|OPTION)$/.test(e.tagName)) continue;
      if (fr == null && e.closest('[role="dialog"], .overlay')) continue;
      const own = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length > 1); if (!own) continue;
      n++; const f = cs.fontSize(e); if (f < 12.99) { const k = `${f.toFixed(1)}px ${e.tagName.toLowerCase()}.${String(e.className).split(" ").slice(0, 3).join(".")} (size from: ${(cs.cascaded(e)["font-size"] || {}).sel || "inherited"}${f < 13 && !(cs.cascaded(e)["font-size"]) ? "; parent " + (cs.parentOf(e).tagName.toLowerCase() + "." + String(cs.parentOf(e).className).split(" ").slice(0, 2).join(".")) : ""})`; small.set(k, (small.get(k) || "") || [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join(" ").slice(0, 40)); }
    }
    out.push(`${app.padEnd(10)} ${scr.padEnd(8)} ${fr ? "(sheet " + String(fr.className).slice(0, 30) + ")" : "(page)"} ${n} text elements, ${small.size} kinds under 13px${small.size ? ":" : ""}`);
    for (const [k, t] of small) out.push(`      ${k}  "${t}"`);
    w.close();
  }
  fs.writeFileSync(path.join(__dirname, "../out/textsize.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})();
