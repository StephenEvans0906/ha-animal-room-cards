// E7: big text (1.3x, 1.6x, 2x: Android's font scale / iOS Text Size, which Siphon's, Corkbark's and Leaflitter's iOS
// shells pass as -webkit-text-size-adjust, capped at 150%) at 320 px, an iPad 11" upright (834) and sideways (1194), by the
// cascade. For every visible element with text of its own on the main screens, the detail page and the Add / Log sheets:
//  - NOWRAP-CUT: white-space nowrap + overflow hidden / ellipsis, and the text (estimated 0.55em a character) is wider
//    than the box (estimated from the CSS: widthOf); the words end in "…" or are cut
//  - NOWRAP-SPILL: nowrap with overflow visible, text wider than the box: it runs out of its box (over its neighbour)
//  - CLIPPED / TALL: a fixed px height (not min-height) the text at that size needs more than (with / without overflow hidden)
// Widths and text widths are estimates (jsdom has no layout, no fonts): a lead for the build session's pictures, not proof.
//   REPO=<checkout> node bigtext2.js   → out/bigtext2.txt
const { BOOT, tick, REPO } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const q = (h, sel) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(sel)]; if (e.length) return e; } return []; };
const TABS = { siphon: (h) => [...h.w.document.querySelectorAll("#appnav [data-nav]")], corkbark: (h) => q(h, ".k-nav .k-tab"), leaflitter: (h) => q(h, ".k-nav .k-tab") };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const SIZES = [[320, 640], [834, 1194], [1194, 834]];
const ZOOMS = [1.3, 1.6, 2];
const PART = (e) => (e.closest(".k-nav, #appnav") ? "tab bar" : e.closest(".k-bar, .k-sheet-head, .mhead, .appbar, header") ? "header" : e.closest(".k-sheet-foot, .savebar") ? "footer" : e.closest(".k-sheet, .k-full, .modal, .sheet") ? "sheet" : e.closest(".k-fab") ? "+ Log" : "page");
(async () => {
  const out = [], seen = new Map();
  for (const app of ["siphon", "corkbark", "leaflitter"]) for (const [W, H] of SIZES) for (const scr of ["main", "today", "log", "money", "more", "detail", "add", "logsheet"]) {
    const h = await BOOT[app]({ width: W, height: H }); const w = h.w;
    const tabs = TABS[app](h); const order = app === "siphon" ? ["main", "today", "log", "money", "more"] : ["main", "today", "log", "money", "more"];
    const ti = order.indexOf(scr);
    if (ti >= 0) { if (tabs[ti]) tabs[ti].click(); } else { tabs[0] && tabs[0].click(); await tick(150); const b = q(h, { detail: OPEN, add: ADD, logsheet: LOG }[scr][app]).find(Boolean); if (b) b.click(); }
    await tick(300);
    w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
    const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: H } });
    const els = [];
    for (const r of h.roots()) for (const e of r.querySelectorAll("*")) {
      if (/^(STYLE|SCRIPT|OPTION|svg|path|SELECT|TEXTAREA|INPUT)$/.test(e.tagName) || e.closest("svg, [aria-hidden=true], .k-vh, .k-emo, .ma-x")) continue;
      const txt = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join(" ").trim(); if (txt.length < 3) continue;
      if (!cs.shown(e)) continue; els.push([e, txt]);
    }
    for (const z of ZOOMS) for (const [e, txt] of els) {
      const fsz = cs.fontSize(e) * z; const ws = cs.value(e, "white-space") || "normal";
      const ovx = cs.value(e, "overflow-x") || "visible", to = cs.value(e, "text-overflow");
      const why = [];
      if (/nowrap|pre$/.test(ws)) {
        const bw = cs.contentWidth(e), tw = txt.length * 0.55 * fsz;
        // an inline / inline-flex box grows with its text: its parent's width is what limits it
        const disp = cs.display(e); const lim = /^inline/.test(disp) && !/hidden|clip/.test(ovx) ? cs.contentWidth(cs.parentOf(e)) : bw;
        if (lim != null && tw > lim + 2) why.push(/hidden|clip/.test(ovx) || to === "ellipsis" ? `NOWRAP-CUT (~${Math.round(tw)}px of text in ~${Math.round(lim)}px; nowrap from ${(cs.cascaded(e)["white-space"] || {}).sel || "inherited"})` : `NOWRAP-SPILL (~${Math.round(tw)}px of text, ~${Math.round(lim)}px of room; nowrap from ${(cs.cascaded(e)["white-space"] || {}).sel || "inherited"})`);
      }
      const lh = cs.lineHeight(e) * z;
      for (let a = e, d = 0; a && d < 3; a = cs.parentOf(a), d++) {
        const hv = cs.value(a, "height") || ""; if (!/^-?[\d.]+px$|^calc|^var/.test(hv)) continue; const Hh = cs.px(a, "height"); if (Hh == null || Hh <= 0) continue;
        const pad = (cs.px(a, "padding-top") || 0) + (cs.px(a, "padding-bottom") || 0);
        if (lh + pad > Hh + 1) { const hid = /hidden|clip/.test(cs.value(a, "overflow-y") || cs.value(a, "overflow") || ""); why.push(`${hid ? "CLIPPED" : "TALL"} (one line needs ~${Math.round(lh + pad)}px, ${a === e ? "its" : "a parent's"} height is ${Math.round(Hh)}px from ${(cs.cascaded(a)["height"] || {}).sel})`); break; }
      }
      if (!why.length) continue;
      const kind = why.map((x) => x.split(" ")[0]).join("+");
      const key = `${app}|${PART(e)}|${e.tagName}.${String(e.className).split(" ")[0]}|${kind}`;
      const where = `${W}px ${z}x`;
      if (seen.has(key)) { const s = seen.get(key); if (!s.at.includes(where)) s.at.push(where); continue; }
      const rec = { app, scr, part: PART(e), el: `${e.tagName.toLowerCase()}.${String(e.className).split(" ").slice(0, 3).join(".")}`, txt: txt.slice(0, 32), why: why.join("; "), at: [where], fsz: Math.round(fsz) };
      seen.set(key, rec);
    }
    w.close();
  }
  for (const r of seen.values()) out.push(`${r.app.padEnd(10)} ${r.scr.padEnd(8)} ${r.part.padEnd(8)} ${r.el} "${r.txt}" (${r.fsz}px at first sighting): ${r.why}\n${"".padEnd(29)}at: ${r.at.join(", ")}`);
  fs.writeFileSync(path.join(__dirname, "../out/bigtext2.txt"), out.join("\n") + "\n"); console.log(out.length + " findings"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
