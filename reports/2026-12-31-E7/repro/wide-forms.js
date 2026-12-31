// E7 finding 1 (BROKEN, Corkbark + Leaflitter): on any screen 840px or wider (an iPad held sideways, a 13" iPad either way,
// the Fold's inner screen, a tablet, a big phone held sideways) the shared kit makes a full-screen form's dim layer
// overflow: hidden and centres the form in it (apps/shared/appkit.js:206-213), expecting the form itself to scroll
// (max-height: 100%; overflow-y: auto). But those two lines lose to the kit's own base rule `div.k-full` (specificity
// 0,1,1 beats `.k-full` 0,1,0, line 184), so the form keeps max-height: none, overflow: visible and min-height: 100%,
// and since test6187 (Dec 31) it is `flex: none` (as tall as its fields). Nothing scrolls: a form taller than the screen
// is cut off at the top and the bottom (centred, so half the overflow is above the screen's top, where no scroll can
// reach). Leaflitter's colony page is one of these full-screen sheets, so the whole colony page can't scroll there.
// Also shown: the kit's centred-dialog lines for bottom sheets lose the same way (`div.k-scrim` / `div.k-sheet`), so a
// bottom sheet stays at the bottom but loses its grab handle and its footer moves 20px up off the home indicator.
// By the CSS cascade (jsdom has no layout); the form heights are a rough estimate (see est()).
//   REPO=<checkout> node wide-forms.js   → out/wide-forms.txt
const { BOOT, tick, REPO } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const SIZES = [[412, 915, "phone"], [834, 1194, "iPad 11 portrait"], [932, 430, "iPhone sideways"], [915, 412, "Android sideways"], [1194, 834, "iPad 11 landscape"], [1032, 1376, "iPad 13 portrait"], [1376, 1032, "iPad 13 landscape"], [884, 1104, "Fold open"], [1104, 884, "Fold open sideways"], [1280, 800, "tablet sideways"]];
const q = (h, s) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(s)]; if (e.length) return e; } return []; };
const FORMS = {
  corkbark: [
    ["Add Animal", async (h) => { q(h, "[data-act=addanimal]")[0].click(); await tick(400); }],
    ["Edit Animal", async (h) => { q(h, "[data-act=animal]")[0].click(); await tick(400); q(h, "[data-act=editanimal]")[0].click(); await tick(400); }],
    ["Search", async (h) => { const b = q(h, "[data-act=search]")[0]; if (b) { b.click(); await tick(400); } }],
  ],
  leaflitter: [
    ["Add Colony", async (h) => { q(h, "#addbtn")[0].click(); await tick(400); }],
    ["Colony page", async (h) => { q(h, "[data-open]")[0].click(); await tick(500); }],
    ["Edit Bin", async (h) => { q(h, "[data-open]")[0].click(); await tick(500); const b = q(h, "[data-k-edit], #editbtn, [data-act=edit], .k-dhead [aria-label^=Edit]")[0]; if (b) { b.click(); await tick(400); } }],
    ["Search", async (h) => { const b = q(h, "#searchbtn")[0]; if (b) { b.click(); await tick(400); } }],
  ],
};
// a rough height: each visible field ~76px (14px label + 48px box + gaps), chip / button rows ~56, text lines ~22, plus the
// sticky title (64) and Save row (72); summaries of closed sections ~56. Enough to say "taller than the screen" or not.
function est(cs, f) {
  let hgt = 64 + 72; const seen = new Set();
  for (const e of f.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea")) { if (cs.shown(e)) hgt += e.tagName === "TEXTAREA" ? 110 : 76; }
  for (const e of f.querySelectorAll("summary")) if (cs.shown(e)) hgt += 56;
  for (const e of f.querySelectorAll(".k-chips, .chips, .k-pills, .seg, .k-tabs, .k-tiles, .k-hero, .k-group > *, .kv, .logline")) { if (cs.shown(e) && !seen.has(e)) { seen.add(e); hgt += /k-hero/.test(e.className) ? 140 : /k-tiles/.test(e.className) ? 180 : 52; } }
  return hgt;
}
(async () => {
  const out = [];
  for (const app of ["corkbark", "leaflitter"]) for (const [name, open] of FORMS[app]) for (const [W, H, tag] of SIZES) {
    const h = await BOOT[app]({ width: W, height: H }); const w = h.w;
    for (const [k, v] of [["--sat", 24], ["--sab", 20]]) w.document.documentElement.style.setProperty(k, v + "px");
    w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
    try { await open(h); } catch (e) { out.push(`${app} ${name} ${tag}: could not open (${e.message})`); w.close(); continue; }
    const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: H } });
    const f = q(h, ".k-scrim > .k-full").find((e) => cs.shown(e));
    if (!f) { out.push(`${app.padEnd(10)} ${name.padEnd(12)} ${(W + "x" + H).padEnd(10)} (no full-screen form here: ${q(h, ".k-scrim > .k-sheet").find((e) => cs.shown(e)) ? "a bottom sheet" : "nothing open"})`); w.close(); continue; }
    const sc = f.parentElement, V = (e, p) => cs.value(e, p) || "-", S = (e, p) => ((cs.cascaded(e)[p] || {}).sel || "").slice(0, 60);
    const scY = V(sc, "overflow-y"), fY = V(f, "overflow-y"), fMax = V(f, "max-height");
    const scrolls = /auto|scroll/.test(scY) ? "the dim layer scrolls" : /auto|scroll/.test(fY) && fMax !== "none" ? "the form scrolls" : "NOTHING SCROLLS";
    const pad = ["top", "bottom"].map((s) => cs.px(sc, "padding-" + s) || 0);
    let room = H - pad[0] - pad[1]; if (!(room > 0 && room <= H)) room = H - (W >= 840 ? 84 : 0); const need = est(cs, f);
    const title = ((f.querySelector(".k-sheet-title, h2, h1") || {}).textContent || "").trim().slice(0, 24);
    const cut = scrolls === "NOTHING SCROLLS" && need > room;
    out.push(`${app.padEnd(10)} ${name.padEnd(12)} ${(W + "x" + H).padEnd(10)} ${tag.padEnd(19)} "${title}" dim layer overflow-y ${scY.padEnd(7)} justify ${V(sc, "justify-content").padEnd(8)} | form flex ${V(f, "flex").padEnd(5)} max-height ${fMax.padEnd(5)} overflow-y ${fY.padEnd(8)} max-width ${V(f, "max-width").padEnd(6)} margin ${V(f, "margin").padEnd(6)} → ${scrolls}; form ~${need}px, room ${Math.round(room)}px${cut ? `  ✗ CUT OFF: ~${Math.round((need - room) / 2)}px above the screen's top (unreachable) and ~${Math.round((need - room) / 2)}px below its bottom` : ""}`);
    if (W === 1194 && name === FORMS[app][0][0]) out.push(`${"".padEnd(34)} (why: dim layer overflow-y from "${S(sc, "overflow-y")}"; form max-height from "${S(f, "max-height")}", overflow-y from "${S(f, "overflow-y")}", flex from "${S(f, "flex")}")`);
    w.close();
  }
  fs.writeFileSync(path.join(__dirname, "../out/wide-forms.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
