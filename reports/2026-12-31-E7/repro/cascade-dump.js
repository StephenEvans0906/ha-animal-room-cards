// E7 helper: prints the winning declaration (and its selector) of a Corkbark / Leaflitter sheet and its dim layer.
//   REPO=<checkout> node cascade-dump.js <corkbark|leaflitter> <width> <height> [log|add]
// dump the winning declarations (and their selectors) of the scrim and the sheet of each app's Log sheet at a size
const { BOOT, tick, REPO } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const [app, W, H, which] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5] || "log"];
(async () => {
  const h = await BOOT[app]({ width: W, height: H }); const w = h.w;
  w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
  const q = (s) => { for (const r of h.roots()) { const e = r.querySelector(s); if (e) return e; } return null; };
  const sel = { corkbark: { log: ".fab", add: "[data-act=addanimal]" }, leaflitter: { log: "#isofab", add: "#addbtn" } }[app][which];
  q(sel).click(); await tick(400);
  const cs = new Cascade(w, w.APPKIT.css, { vp: { w: W, h: H } });
  const ov = q(".k-scrim"), m = ov && ov.querySelector(":scope > *");
  for (const [n, e] of [["scrim", ov], ["sheet", m]]) { if (!e) { console.log(n, "missing"); continue; } console.log(`--- ${n}: ${e.tagName.toLowerCase()}.${String(e.className).split(" ").join(".")}`); const c = cs.cascaded(e); for (const p of ["position", "overflow", "overflow-x", "flex", "display", "flex-direction", "justify-content", "align-items", "padding", "padding-bottom", "margin", "margin-top", "margin-bottom", "width", "max-width", "max-height", "min-height", "border-radius", "overflow-y", "bottom"]) if (c[p]) console.log(`  ${p.padEnd(16)} ${c[p].v.slice(0, 70).padEnd(70)} ← ${c[p].sel.slice(0, 110)}${c[p].kit ? " [kit]" : ""}`); }
  process.exit(0);
})();
