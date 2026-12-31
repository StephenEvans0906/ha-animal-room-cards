// E7: what the shared kit's 840px block (apps/shared/appkit.js:206-213) really does to Corkbark's and Leaflitter's
// bottom sheets and forms, by the cascade, at a phone width and at 840+ wide. Its selectors (.k-scrim, .k-sheet,
// .k-full, .k-sheet-foot: specificity 0,1,0) lose to the kit's own base rules (div.k-scrim, div.k-sheet, div.k-full,
// div.k-sheet-foot: 0,1,1), so only the lines the base doesn't set apply: a bottom sheet stays on the bottom edge (not
// the centred dialog the block draws), loses its grab handle (.k-sheet::before visibility hidden: same specificity as the
// base, later), and its sticky Save row is moved up by the system bar's height (the footer's bottom offset drops the
// inset, the sheet's own bottom padding keeps it). Also Leaflitter's Add / Edit forms (.modal.small.k-full) are a 420px
// column on the left edge from 421 to 839 px wide (margin 0 from div.k-full, the dim layer's align-items: stretch).
//   REPO=<checkout> node kit840.js   → out/kit840.txt
const { BOOT, tick, REPO } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const q = (h, s) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(s)]; if (e.length) return e; } return []; };
(async () => {
  const out = [];
  const css = fs.readFileSync(path.join(REPO, "apps/shared/appkit.js"), "utf8");
  const blk = /@media \(min-width: 840px\) \{\n([\s\S]*?)\n\}`;/.exec(css);
  out.push(`The kit's 840 block (no min-height, so a phone held sideways gets it too):\n${blk ? blk[1].split("\n").map((l) => "  " + l.slice(0, 160)).join("\n") : "(not found)"}\n`);
  for (const app of ["corkbark", "leaflitter"]) for (const [W, H, b, tag] of [[412, 915, 24, "phone"], [1194, 834, 20, "iPad 11 sideways"], [884, 1104, 70, "Fold open (taskbar)"], [932, 430, 21, "iPhone sideways"]]) {
    const h = await BOOT[app]({ width: W, height: H }); const w = h.w;
    w.document.documentElement.style.setProperty("--sab", b + "px"); w.document.documentElement.style.setProperty("--sat", "24px");
    w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
    if (app === "corkbark") q(h, ".fab")[0].click(); else { q(h, "[data-open]")[0].click(); await tick(400); const s = q(h, ".overlay.k-dpage .k-pills button").find((x) => /Sale/.test(x.textContent)); if (s) s.click(); }
    await tick(400);
    const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: H } });
    const s = q(h, ".k-scrim > .k-sheet").find((e) => cs.shown(e));
    if (!s) { out.push(`${app} ${tag}: no bottom sheet`); w.close(); continue; }
    const sc = s.parentElement, foot = s.querySelector(".k-sheet-foot");
    const sel = (e, p) => ((cs.cascaded(e)[p] || {}).sel || "-").slice(0, 70);
    const pb = cs.px(s, "padding-bottom"), fb = foot ? cs.px(foot, "bottom") : null, fpb = foot ? cs.px(foot, "padding-bottom") : null;
    const gap = foot && pb != null && fb != null ? pb + fb : null; // sticky offsets count from the content box: the footer ends (pb + bottom) above the sheet's edge
    out.push(`${app.padEnd(10)} ${tag.padEnd(20)} ${W}x${H} b${b}: "${((s.querySelector(".k-sheet-title, h2") || {}).textContent || "").trim().slice(0, 16)}" dim layer justify ${cs.value(sc, "justify-content")} (${sel(sc, "justify-content")}); sheet margin ${cs.value(s, "margin")} (${sel(s, "margin")}), max-width ${cs.value(s, "max-width")}, padding-bottom ${Math.round(pb)}px (${sel(s, "padding-bottom")})${foot ? `; Save row: bottom ${Math.round(fb)}px (${sel(foot, "bottom")}), its padding-bottom ${Math.round(fpb)}px → ${gap > 1 ? `✗ the sticky Save row stops ${Math.round(gap)}px above the sheet's edge; the fields scroll on under it in that band` : "on the sheet's edge"}` : "; no Save row"}`);
    w.close();
  }
  out.push("");
  for (const W of [412, 507, 694, 800, 834, 1194]) {
    const h = await BOOT.leaflitter({ width: W, height: 1100 }); const w = h.w;
    q(h, "#addbtn")[0].click(); await tick(400);
    const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: 1100 } });
    const f = q(h, ".k-scrim > .k-full").find((e) => cs.shown(e)); const sc = f.parentElement;
    const mw = cs.px(f, "max-width"), al = cs.value(sc, "align-items"), mg = cs.value(f, "margin");
    const left = /center/.test(al) || /auto/.test(mg) ? (W - Math.min(W, mw)) / 2 : 0;
    out.push(`leaflitter Add A Colony at ${String(W).padStart(4)} wide: max-width ${cs.value(f, "max-width")} (${(cs.cascaded(f)["max-width"] || {}).sel}), margin ${mg}, dim layer align-items ${al} → the form spans ${Math.round(left)}..${Math.round(left + Math.min(W, mw))}${W > mw && left === 0 ? `  ✗ a ${mw}px column on the left edge, ${Math.round(W - mw)}px empty on the right` : ""}`);
    w.close();
  }
  for (const W of [834]) { const h = await BOOT.corkbark({ width: W, height: 1194 }); const w = h.w; w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); }); q(h, "[data-act=addanimal]")[0].click(); await tick(400); const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: 1194 } }); const f = q(h, ".k-scrim > .k-full")[0]; out.push(`(Rule 0) corkbark Add An Animal at ${W}: max-width ${cs.value(f, "max-width")}: the whole width; Siphon's Add Tank at ${W}: a centred 720px dialog (applayout.js:572-583)`); w.close(); }
  fs.writeFileSync(path.join(__dirname, "../out/kit840.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
