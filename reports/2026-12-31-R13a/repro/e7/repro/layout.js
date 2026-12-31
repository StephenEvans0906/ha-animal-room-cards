// E7: iPad, tablet, fold, small-phone and big-text layout facts for Siphon, Corkbark and Leaflitter, read from the CSS
// cascade (cascade.js; jsdom has no layout, so every box is the CSS's own numbers, not a measurement).
// For each app × viewport it boots the app (jsdom, the kit loaded), opens the main list, a detail page, the Log sheet,
// an Add form and Money, and writes out/layout.txt:
//   - nav: bottom bar or rail, its width; the page's left edge against it (content under the rail?)
//   - + Log and the toast: where they sit (over the rail? under the bar?)
//   - each sheet / form: bottom sheet, centered dialog or full screen; its max width / height; the room left between the
//     scrim's padding, its sticky header and footer; and what the iOS keyboard (--kb, Siphon only) does to it
//   - "pane rules": inside a pane narrower than the screen (Siphon's list + detail, a centered dialog) every declaration
//     that won by a viewport-width @media rule whose answer would differ for the pane's own width
// REPO=<checkout> node layout.js [--only=siphon] [--vp=ipad11p,ipad13l]
const { BOOT, tick } = require("./boot"); const { Cascade, mediaOk, splitTop } = require("./cascade");
const fs = require("fs"), path = require("path"); const REPO = require("./boot").REPO;
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1];
const VPS = require("./viewports").VPS;
const ONLY = (arg("only") || "siphon,corkbark,leaflitter").split(",");
const ONLYVP = arg("vp") ? arg("vp").split(",") : null;
const q = (h, sel) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(sel)]; if (e.length) return e; } return []; };
const loadCss = (w) => w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
const r0 = (n) => (n == null ? "?" : Math.round(n));
const SEL = {
  siphon: { tab: (h, i) => h.w.document.querySelectorAll("#appnav [data-nav]")[i], open: "[data-open]", log: "#appfab", tlog: "#tpfab", add: "#addtankbtn", sheet: "#sheetov > .modal", sheetOv: "#sheetov", form: "#ov > .modal", formOv: "#ov", detail: "#ov > .tpage", detailOv: "#ov", page: "ha-card.app", money: "#ov.apptab > .modal" },
  corkbark: { tab: (h, i) => q(h, ".k-nav .k-tab")[i], open: "[data-act=animal]", log: ".fab", add: "[data-act=addanimal]", sheet: ".k-scrim > .sheet", sheetOv: ".k-scrim", form: ".k-scrim > .sheet", formOv: ".k-scrim", detail: ".apage", page: "main" },
  leaflitter: { tab: (h, i) => q(h, ".k-nav .k-tab")[i], open: "[data-open]", log: "#isofab", add: "#addbtn", sheet: ".k-scrim > .modal", sheetOv: ".k-scrim", form: ".k-scrim > .modal", formOv: ".k-scrim", detail: ".overlay.k-dpage > .modal", detailOv: ".overlay.k-dpage", page: ".iso-app" },
};
function insets(w, vp) {
  const d = w.document.documentElement;
  for (const [k, v] of [["--sat", vp.t], ["--sab", vp.b], ["--sal", vp.l], ["--sar", vp.r]]) d.style.setProperty(k, (v || 0) + "px");
}
function boxOf(cs, e) {
  if (!e) return null;
  const P = (p) => cs.px(e, p); const pos = cs.value(e, "position");
  return { pos, left: P("left"), right: P("right"), top: P("top"), bottom: P("bottom"), width: cs.widthOf(e), maxW: P("max-width"), maxH: cs.value(e, "max-height"), z: cs.value(e, "z-index"), ml: P("margin-left") };
}
// how a sheet / dialog is laid out: the scrim's flex alignment and padding, the box's max size
function sheetFacts(cs, ov, m, vp) {
  if (!ov || !m) return null;
  const pad = ["top", "right", "bottom", "left"].map((s) => cs.px(ov, "padding-" + s) || 0);
  const jc = cs.value(ov, "justify-content"), ai = cs.value(ov, "align-items"), dir = cs.value(ov, "flex-direction") || "row";
  const ovLeft = cs.px(ov, "left") || 0, ovRight = cs.px(ov, "right") || 0, ovBottom = cs.px(ov, "bottom") || 0, ovTop = cs.px(ov, "top") || 0;
  const mw = cs.px(m, "max-width"), mh = cs.value(m, "max-height"), minh = cs.value(m, "min-height");
  const full = m.classList.contains("k-full") || /k-full/.test(m.className);
  const availH = vp.h - ovTop - ovBottom - pad[0] - pad[2];
  const vertical = dir === "column" ? jc : ai;
  const mt = /auto/.test(cs.value(m, "margin-top") || ""), mb = /auto/.test(cs.value(m, "margin-bottom") || "");
  const where = mt && mb ? "centered" : mt ? "bottom" : mb ? "top" : /center/.test(vertical || "") ? "centered" : /end/.test(vertical || "") ? "bottom" : "top";
  const fullW = !(mw && mw < vp.w - 1);
  const mode = full && fullW && where !== "centered" ? "full screen" : where === "centered" ? "centered dialog" : where === "bottom" ? "bottom sheet" : "top-aligned box";
  return { mode, pad: pad.map(r0).join("/"), availH: r0(availH), maxW: mw == null ? "none" : r0(mw), maxH: mh || "none", minH: minh || "-", ovLeft: r0(ovLeft), z: cs.value(ov, "z-index"), padBsel: (cs.cascaded(ov)["padding-bottom"] || cs.cascaded(ov)["padding"] || {}).sel };
}
// declarations on els that won by a viewport-width @media rule whose answer differs for a pane `paneW` wide
function paneRules(cs, els, vp, paneW) {
  const out = new Map();
  for (const e of els) {
    if (!cs.shown(e)) continue;
    const c = cs.cascaded(e);
    for (const [p, d] of Object.entries(c)) {
      const m = /^@media (.+?) (?=[.#:a-zA-Z\[*])/.exec(d.sel || ""); if (!m) continue;
      const conds = m[1].split(" & ");
      if (!conds.some((x) => /(min|max)-width/.test(x))) continue;
      const now = mediaOk(conds, vp), pane = mediaOk(conds, { ...vp, w: paneW });
      if (now !== pane) { const k = `${d.sel.replace(/^@media /, "@media ")} { ${p} }`; if (!out.has(k)) out.set(k, `${e.tagName.toLowerCase()}.${String(e.className).split(" ").slice(0, 2).join(".")}`); }
    }
  }
  return [...out].map(([k, v]) => `${k}  (e.g. ${v})`);
}
(async () => {
  const lines = [];
  const say = (s) => { lines.push(s); };
  for (const app of ONLY) for (const vp of VPS) {
    if (ONLYVP && !ONLYVP.includes(vp.tag)) continue;
    const S = SEL[app];
    const h = await BOOT[app]({ width: vp.w, height: vp.h, platform: vp.ios ? "ios" : "android", vv: true }); const w = h.w;
    insets(w, vp); w.dispatchEvent(new w.Event("resize")); await tick(80);
    loadCss(w);
    say(`\n=== ${app} @ ${vp.tag} ${vp.w}x${vp.h} (insets t${vp.t} b${vp.b} l${vp.l} r${vp.r})${vp.note ? " · " + vp.note : ""}`);
    if (h.errs.length) say(`  boot errors: ${h.errs.join("; ")}`);
    // main list
    S.tab(h, 0)?.click(); await tick(200);
    let cs = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } });
    const nav = q(h, ".k-nav")[0], nb = boxOf(cs, nav);
    const rail = nb && nb.top === 0 && nb.bottom == null || (nb && nb.right == null && nb.width < vp.w / 2);
    const navW = rail ? cs.widthOf(nav) : 0;
    say(`  nav: ${rail ? `RAIL on the left, ${r0(navW)}px wide` : `bottom bar, full width`}; --navh on body ${w.document.body.style.getPropertyValue("--navh") || "(unset)"}; z ${nb && nb.z}`);
    const page = q(h, S.page).find((e) => cs.shown(e));
    if (app === "siphon") { const cv = w.document.getElementById("cardview"); say(`  page: #cardview margin-left ${r0(cs.px(cv, "margin-left"))}px; ha-card.app width ~${r0(cs.widthOf(page))}px`); }
    else if (page) say(`  page: ${page.tagName.toLowerCase()}.${String(page.className).split(" ")[0]} margin-left ${r0(cs.px(page, "margin-left"))}px, max-width ${cs.value(page, "max-width") || "none"}, width ~${r0(cs.widthOf(page))}px`);
    const fab = q(h, ".k-fab").find((e) => cs.shown(e) && !e.closest("[inert]"));
    if (fab) { const fb = boxOf(cs, fab); say(`  + Log: right ${r0(fb.right)} bottom ${r0(fb.bottom)} (from ${(cs.cascaded(fab)["bottom"] || {}).sel})`); }
    const toast = w.document.querySelector(".k-toast") || q(h, ".k-toast")[0];
    if (toast) { toast.classList.remove("hidden"); const c2 = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } }); const tb = boxOf(c2, toast); const L = tb.left || 0, R = tb.right || 0; const span = vp.w - L - R; const tw = Math.min(span, tb.maxW || span); const tl = L + (span - tw) / 2; say(`  toast: left ${r0(L)} right ${r0(R)} max ${r0(tb.maxW)} → x ${r0(tl)}..${r0(tl + tw)}, bottom ${r0(tb.bottom)} (left from ${(c2.cascaded(toast)["left"] || {}).sel})${rail && tl < navW ? "  ⚠ OVER THE RAIL" : ""}`); }
    // detail page
    const op = q(h, S.open).find((e) => cs.shown(e)); if (op) { op.click(); await tick(300); }
    cs = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } });
    const dov = S.detailOv ? q(h, S.detailOv).find((e) => cs.shown(e) && e.querySelector(":scope > .tpage, :scope > .k-detail")) : null;
    const det = q(h, S.detail).find((e) => cs.shown(e));
    if (det) {
      const left = dov ? cs.px(dov, "left") || 0 : 0, paneW = vp.w - left;
      const lst = app === "siphon" ? q(h, "ha-card.app")[0] : null;
      say(`  detail: ${dov ? `overlay left ${r0(left)}px` : "in the page"}, pane ~${r0(paneW)}px${lst ? `; list beside it ~${r0(cs.widthOf(lst))}px` : ""}${dov ? `, bottom ${r0(cs.px(dov, "bottom"))}` : ""}`);
      if (paneW < vp.w - 1) { const pr = paneRules(cs, [det, ...det.querySelectorAll("*")], vp, paneW); say(`  detail pane rules (viewport ${vp.w}px decides, the pane is ~${r0(paneW)}px): ${pr.length ? "\n    " + pr.join("\n    ") : "none"}`); }
      // Log sheet over the detail page
      const tl = q(h, app === "siphon" ? S.tlog : app === "corkbark" ? ".apage .fab, .fab" : "#isodfab").find((e) => cs.shown(e));
      if (tl) { tl.click(); await tick(300); }
      cs = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } });
      const sov = q(h, S.sheetOv).find((e) => cs.shown(e) && e.querySelector(":scope > .modal, :scope > .sheet")), sm = sov && sov.querySelector(":scope > .modal, :scope > .sheet");
      const f = sheetFacts(cs, sov, sm, vp);
      say(`  Log sheet over the detail: ${f ? `${f.mode}, max-width ${f.maxW}, max-height ${f.maxH}, scrim padding ${f.pad} (bottom from ${f.padBsel}), room ${f.availH}px tall, scrim left ${f.ovLeft}, z ${f.z}` : "not found"}`);
      if (sov && app === "siphon") {
        w.document.documentElement.style.setProperty("--kb", "300px");
        const ck = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } });
        say(`    iOS keyboard (--kb 300px): scrim padding-bottom ${r0(ck.px(sov, "padding-bottom"))}px (from ${(ck.cascaded(sov)["padding-bottom"] || {}).sel})`);
        w.document.documentElement.style.setProperty("--kb", "0px");
      }
      // the nav while the sheet is open: covered / inert?
      say(`    nav while it is open: ${nav && nav.hasAttribute("inert") ? "inert" : "not inert"}${w.document.body.classList.contains("navcover") ? ", hidden (navcover)" : ""}; sheet z ${f && f.z} vs nav z ${nb && nb.z}`);
      // close it
      const x = q(h, "#sheetclose, .k-scrim .k-x, .k-scrim [data-act=close], .k-scrim .x").find((e) => cs.shown(e)); if (x) { x.click(); await tick(200); }
      w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await tick(150);
    }
    // back to the list, Add form
    S.tab(h, 1)?.click(); await tick(150); S.tab(h, 0)?.click(); await tick(250);
    if (app === "siphon") { const c = h.card(); if (c && c._state) { c._state.open = null; c._render && c._render(); await tick(150); } }
    cs = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } });
    const ad = q(h, S.add).find((e) => cs.shown(e)) || q(h, S.add)[0]; if (ad) { ad.click(); await tick(350); }
    cs = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } });
    const fov = q(h, S.formOv).find((e) => cs.shown(e) && e.querySelector(":scope > .modal, :scope > .sheet")), fm = fov && fov.querySelector(":scope > .modal, :scope > .sheet");
    const ff = sheetFacts(cs, fov, fm, vp);
    say(`  Add form: ${ff ? `${ff.mode} (${String(fm.className).split(" ").filter((c) => /k-|modal|sheet/.test(c)).join(".")}), max-width ${ff.maxW}, max-height ${ff.maxH}, scrim padding ${ff.pad}, room ${ff.availH}px tall` : "not found (" + (ad ? "button found" : "no button") + ")"}`);
    if (fm && ff) {
      const head = fm.querySelector(":scope > .k-sheet-head, :scope > .mhead"), foot = fm.querySelector(".k-sheet-foot, .savebar");
      const hH = head ? Math.max(cs.px(head, "min-height") || 0, 48) : 0;
      say(`    sticky header ${head ? r0(hH) + "px" : "none"} (${head ? cs.value(head, "position") : "-"}), footer ${foot ? cs.value(foot, "position") + " " + r0((cs.px(foot, "padding-top") || 0) + (cs.px(foot, "padding-bottom") || 0) + 48) + "px" : "none"}`);
      if (app === "siphon") { w.document.documentElement.style.setProperty("--kb", "300px"); const ck = new Cascade(w, w.APPKIT.css, { vp: { w: vp.w, h: vp.h } }); say(`    iOS keyboard (--kb 300px): form scrim padding-bottom ${r0(ck.px(fov, "padding-bottom"))}px`); }
      if (ff.mode !== "full screen" && fm) { const pw = Math.min(ff.maxW === "none" ? vp.w : ff.maxW, vp.w - (cs.px(fov, "padding-left") || 0) - (cs.px(fov, "padding-right") || 0)); const pr = paneRules(cs, [fm, ...fm.querySelectorAll("*")], vp, pw); say(`    dialog pane rules (viewport ${vp.w}px decides, the dialog is ~${r0(pw)}px): ${pr.length ? "\n      " + pr.join("\n      ") : "none"}`); }
    }
    w.close();
  }
  const out = path.join(__dirname, "../out/layout" + (arg("tag") ? "-" + arg("tag") : "") + ".txt");
  fs.writeFileSync(out, lines.join("\n") + "\n"); console.log(lines.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
