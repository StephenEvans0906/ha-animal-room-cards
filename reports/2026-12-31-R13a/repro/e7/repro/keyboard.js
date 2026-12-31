// E7: the iOS keyboard over sheets (iOS doesn't make the page shorter for the keyboard; WKWebView only shrinks the
// visual viewport). Siphon's ios.js turns that into --kb and `.overlay.bsheet { padding-bottom: var(--kb) !important }`
// lifts a bottom sheet above it (test711, the iPhone screen sweep). This shows, by the cascade:
//  1. Siphon on an iPhone: the Log sheet's dim layer gets the keyboard's height as bottom padding (lifted).
//  2. Siphon on an iPad (600px+ wide and 500px+ tall: the centred dialogs): the medium rule's `padding: var(--sp5) !important`
//     on the same selector comes later and wins, so --kb does nothing; the dialog stays centred on the full screen, and its
//     lower part (the Save / Log button, often the box itself) is under the keyboard.
//  3. Corkbark and Leaflitter (iPhone and iPad): nothing reads the visual viewport at all (no --kb, no kbHold on iOS: the
//     window never gets shorter), so a bottom sheet with a text box sits behind the keyboard, as Siphon's did before
//     815dcc0c.
//   REPO=<checkout> node keyboard.js   → out/keyboard.txt
const { BOOT, tick, REPO } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const q = (h, s) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(s)]; if (e.length) return e; } return []; };
const KB = { 390: 336, 834: 398, 1194: 450 }; // the iPad / iPhone keyboard with its suggestion bar, points (portrait 11": ~398; landscape: ~450)
(async () => {
  const out = [];
  for (const [W, H, tag] of [[390, 844, "iPhone 14"], [834, 1194, "iPad 11 upright"], [1194, 834, "iPad 11 sideways"], [507, 1194, "iPad Split View 2/3"]]) {
    const h = await BOOT.siphon({ width: W, height: H, platform: "ios", vv: true }); const w = h.w;
    w.document.getElementById("nav_tanks").click(); await tick(150);
    q(h, "[data-open]")[0].click(); await tick(300); q(h, "#tpfab")[0].click(); await tick(300);
    const kb = KB[W] || 400; w.visualViewport.height = H - kb; w.visualViewport.dispatchEvent(new w.Event("resize")); await tick(50);
    const set = w.document.documentElement.style.getPropertyValue("--kb");
    const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: H } });
    const ov = q(h, "#sheetov")[0], m = ov && ov.querySelector(":scope > .modal");
    const pb = cs.px(ov, "padding-bottom"), src = (cs.cascaded(ov)["padding-bottom"] || {}).sel;
    const mh = cs.value(m, "max-height");
    // the dialog's box: centred in the dim layer (medium) or on its bottom edge (phone), estimated 520px tall
    const SH = 520, pt = cs.px(ov, "padding-top") || 0;
    const centred = /center/.test(cs.value(ov, "align-items") || "") && W >= 600;
    const top = centred ? pt + (H - pt - pb - SH) / 2 : H - pb - SH, bottom = top + SH, kbTop = H - kb;
    out.push(`siphon     ${tag.padEnd(20)} ${W}x${H}: ios.js set --kb ${set || "(nothing)"}; Log sheet dim layer padding-bottom ${Math.round(pb)}px (from ${src}); ${centred ? "centred dialog" : "bottom sheet"}, a ${SH}px sheet spans ${Math.round(top)}..${Math.round(bottom)}, keyboard from ${kbTop} → ${bottom > kbTop + 1 ? `✗ its bottom ${Math.round(bottom - kbTop)}px are under the keyboard` : "clear of the keyboard"}`);
    w.close();
  }
  for (const app of ["corkbark", "leaflitter"]) for (const [W, H, tag] of [[390, 844, "iPhone 14"], [834, 1194, "iPad 11 upright"]]) {
    const h = await BOOT[app]({ width: W, height: H, platform: "ios", vv: true }); const w = h.w;
    w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
    q(h, app === "corkbark" ? ".fab" : "#isofab")[0].click(); await tick(400);
    const kb = KB[W] || 400; w.visualViewport.height = H - kb; w.visualViewport.dispatchEvent(new w.Event("resize")); await tick(50);
    const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: H } });
    const s = q(h, ".k-scrim > .k-sheet").find((e) => cs.shown(e));
    const boxes = s ? [...s.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea")].filter((e) => cs.shown(e)) : [];
    const lab = boxes.map((b) => { const l = b.id && s.querySelector(`label[for="${b.id}"]`) || b.closest("label"); return (l ? l.textContent : b.placeholder || b.name || b.id || b.type).trim().slice(0, 20); });
    const ov = s && s.parentElement; const pb = ov ? cs.px(ov, "padding-bottom") : null;
    const listens = /visualViewport/.test(fs.readFileSync(path.join(REPO, "apps/shared/appkit.js"), "utf8") + fs.readFileSync(path.join(REPO, app === "corkbark" ? "apps/reptile/www/rapp.js" : "apps/isopod/src/isoapp.js"), "utf8") + (app === "leaflitter" ? fs.readFileSync(path.join(REPO, "apps/isopod/src/isolayout.js"), "utf8") : ""));
    out.push(`${app.padEnd(10)} ${tag.padEnd(20)} ${W}x${H}: + Log opens ${s ? "a bottom sheet" : "no bottom sheet"}${boxes.length ? ` with ${boxes.length} text box(es) (${lab.join(", ")})` : ""}; --kb "${w.document.documentElement.style.getPropertyValue("--kb")}"; its dim layer padding-bottom ${pb == null ? "?" : Math.round(pb) + "px"} with the keyboard up; the app or kit reads visualViewport: ${listens ? "yes" : "NO"} → ${s && boxes.length && !listens ? "✗ the sheet stays on the bottom edge, behind the keyboard" : "-"}`);
    w.close();
  }
  fs.writeFileSync(path.join(__dirname, "../out/keyboard.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
