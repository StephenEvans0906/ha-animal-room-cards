// R11 part K (3): big text (2x, as Android's font scale / text-size-adjust 200%), by the cascade: on the main screens, the
// detail page and the Add / Log / ⋮ sheets of each app, every visible element with text of its own whose text can't grow:
//  - CUT: white-space nowrap with overflow hidden / text-overflow ellipsis on itself (the words end in "…" or are cut)
//  - CLIPPED: a fixed px height (not min-height) with overflow hidden on itself or an ancestor, less than the text needs at 2x
//  - TALL: a fixed px height that the text at 2x needs more than (it spills out of the box)
// jsdom has no layout: whether a nowrap line actually overflows needs the real width, so CUT lists where it CAN happen; the
// pictures at 2x are the build session's (test522 / test1363 / test1369 / test1386 / chip-audit).
//   REPO=<checkout> node bigtext.js
const { BOOT, tick, REPO } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const q = (h, sel) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(sel)]; if (e.length) return e; } return []; };
const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const PART = (e) => { const k = e.closest(".k-nav") ? "tab bar" : e.closest(".k-bar, .k-sheet-head, .mhead, .appbar, .iso-bar, header") ? "header" : e.closest(".k-sheet-foot") ? "sheet footer" : e.closest(".k-sheet, .k-full, .modal, .sheet") ? "sheet" : e.closest(".k-fab") ? "+ Log" : "page"; return k; };
(async () => {
  const out = [], seen = new Set();
  for (const app of ["siphon", "corkbark", "leaflitter"]) for (const scr of ["main", "today", "log", "money", "more", "menu", "add", "detail", "logsheet"]) {
    const h = await BOOT[app](); const w = h.w;
    const tabs = q(h, ".k-nav .k-tab"); const ti = ["main", "today", "log", "money", "more"].indexOf(scr);
    if (ti >= 0) tabs[ti].click(); else { tabs[0].click(); await tick(150); const b = q(h, { menu: MENU, add: ADD, detail: OPEN, logsheet: LOG }[scr][app])[0]; if (b) b.click(); }
    await tick(300);
    w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
    const cs = new Cascade(w, w.APPKIT.css, { zoom: 2 });
    for (const r of h.roots()) for (const e of r.querySelectorAll("*")) {
      if (!cs.shown(e) || e.closest("[aria-hidden=true], .k-vh, svg") || /^(STYLE|SCRIPT|OPTION|svg|path)$/.test(e.tagName)) continue;
      const txt = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join(" ").trim(); if (txt.length < 2) continue;
      const fsz = cs.fontSize(e), lh = cs.lineHeight(e) * (/px$/.test(cs.value(e, "line-height") || "") ? 2 : 1);
      const ws = cs.value(e, "white-space"), ov = cs.value(e, "overflow-x") || cs.value(e, "overflow"), to = cs.value(e, "text-overflow");
      const why = [];
      if (/nowrap|pre/.test(ws || "") && (/hidden|clip/.test(ov || "") || to === "ellipsis")) why.push(`CUT (nowrap${to === "ellipsis" ? " + …" : " + overflow hidden"}; from ${(cs.cascaded(e)["white-space"] || {}).sel})`);
      for (let a = e, d = 0; a && d < 4; a = cs.parentOf(a), d++) {
        const H = cs.px(a, "height"); if (H == null || !/px|calc|var/.test(cs.value(a, "height") || "")) continue;
        const pad = (cs.px(a, "padding-top") || 0) + (cs.px(a, "padding-bottom") || 0);
        const need = lh + pad;
        if (need > H + 1) { const hid = /hidden|clip/.test(cs.value(a, "overflow-y") || cs.value(a, "overflow") || ""); why.push(`${hid ? "CLIPPED" : "TALL"} (needs ~${Math.round(need)}px at 2x, ${a === e ? "its" : "a parent's"} height is ${Math.round(H)}px from ${(cs.cascaded(a)["height"] || {}).sel})`); break; }
      }
      if (!why.length) continue;
      const part = PART(e);
      const key = `${app}|${part}|${e.tagName}.${String(e.className).split(" ")[0]}|${why.join(";").replace(/~\d+px|\d+px/g, "")}`;
      if (seen.has(key)) continue; seen.add(key);
      out.push(`${app.padEnd(10)} ${scr.padEnd(8)} ${part.padEnd(12)} ${e.tagName.toLowerCase()}.${String(e.className).split(" ").slice(0, 3).join(".")} "${txt.slice(0, 30)}" ${Math.round(fsz)}px: ${why.join("; ")}`);
    }
    w.close();
  }
  fs.writeFileSync(path.join(__dirname, "../out/bigtext.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})();
