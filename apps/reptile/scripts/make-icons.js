// The Corkbark app icons, all from apps/reptile/icon/corkbark.svg (the approved art, docs/design/icons on main):
//   Android adaptive layers (drawable-*dpi/ic_launcher_foreground.png on ic_launcher_bg.png, plus the themed-icon
//   layer ic_launcher_monochrome.png), the iOS AppIcon (1024, no alpha), store/reptile/icon-512.png and the
//   privacy page icon (site/img/corkbark-icon.png), the top bar logo (www/img/corkbark.png) and the More screen's
//   Leaflitter icon (www/img/leaflitter.png, from docs/design/icons/leaflitter.svg). node apps/reptile/scripts/make-icons.js (needs Playwright and
//   Python Pillow). Commit the PNGs it writes.
"use strict";
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

async function make(svgFile, out) {
  const svg = fs.readFileSync(svgFile, "utf8");
  const rectRe = /<rect width="512" height="512" fill="url\(#(\w+)\)"\/>/;
  const m = svg.match(rectRe); if (!m) throw new Error("no full-size gradient <rect> in " + svgFile);
  const gid = m[1];
  const grad = svg.match(new RegExp('<radialGradient id="' + gid + '"([^>]*)>([\\s\\S]*?)</radialGradient>'));
  const attr = (k) => parseFloat((grad[1].match(new RegExp(k + '="([\\d.]+)%"')) || [])[1]) / 100;
  const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  const fgInner = inner.replace(rectRe, "");
  // adaptive layers on the 108dp canvas: viewBox -128..640 (768 = 512 * 108/72)
  const big = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-128 -128 768 768">${body}</svg>`;
  const bgSvg = big(`<defs><radialGradient id="bgx" gradientUnits="userSpaceOnUse" cx="${attr("cx") * 512}" cy="${attr("cy") * 512}" r="${attr("r") * 512}">${grad[2]}</radialGradient></defs><rect x="-128" y="-128" width="768" height="768" fill="url(#bgx)"/>`);
  const fgSvg = big(fgInner);
  const full = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${inner}</svg>`;
  const b = await chromium.launch();
  const p = await b.newPage();
  const shot = async (s, px, file, { alpha = false, mask = "" } = {}) => {
    await p.setViewportSize({ width: px, height: px });
    await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${px}px;height:${px}px;overflow:hidden;${mask}">${s.replace("<svg ", `<svg width="${px}" height="${px}" `)}</div></body></html>`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: alpha, clip: { x: 0, y: 0, width: px, height: px } });
  };
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    if (out.fg) await shot(fgSvg, 108 * k, out.fg.replace("{d}", d), { alpha: true });
    if (out.bg) await shot(bgSvg, 108 * k, out.bg.replace("{d}", d));
    if (out.mono) await shot(fgSvg, 108 * k, out.mono.replace("{d}", d), { alpha: true });
    if (out.legacy) await shot(full, 48 * k, out.legacy.replace("{d}", d), { alpha: true, mask: "border-radius:18%" });
    if (out.legacyRound) await shot(full, 48 * k, out.legacyRound.replace("{d}", d), { alpha: true, mask: "border-radius:50%" });
  }
  for (const [k, px] of [["ios", 1024], ["store", 512], ["favicon", 192], ["logo", 144]]) if (out[k]) await shot(full, px, out[k]);
  await b.close();
  // the monochrome (themed icon) layer: one color, the creature's darker parts see-through in proportion
  if (out.mono) {
    const py = `import sys,glob
from PIL import Image
for f in sys.argv[1:]:
    im=Image.open(f).convert("RGBA"); px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=px[x,y]; L=(0.299*r+0.587*g+0.114*b)/255
            px[x,y]=(255,255,255,int(a*min(1,max(0,(L-0.08)/0.62))))
    im.save(f)`;
    const files = Object.keys(dens).map((d) => out.mono.replace("{d}", d));
    require("child_process").execFileSync("python3", ["-I", "-c", py, ...files], { stdio: "inherit" });
  }
  // iOS and store icons must have no alpha channel
  const flat = [out.ios, out.store, out.favicon, out.logo, ...(out.bg ? Object.keys(dens).map((d) => out.bg.replace("{d}", d)) : [])].filter(Boolean);
  require("child_process").execFileSync("python3", ["-I", "-c", "import sys\nfrom PIL import Image\nfor f in sys.argv[1:]: Image.open(f).convert('RGB').save(f, optimize=True)", ...flat], { stdio: "inherit" });
};
const A = path.join(__dirname, ".."), REPO = path.join(A, "..", ".."), R = path.join(A, "android", "app", "src", "main", "res");
make(path.join(A, "icon", "corkbark.svg"), {
  fg: path.join(R, "drawable-{d}", "ic_launcher_foreground.png"),
  bg: path.join(R, "drawable-{d}", "ic_launcher_bg.png"),
  mono: path.join(R, "drawable-{d}", "ic_launcher_monochrome.png"),
  ios: path.join(A, "ios", "App", "App", "Assets.xcassets", "AppIcon.appiconset", "AppIcon-512@2x.png"),
  store: path.join(REPO, "store", "reptile", "icon-512.png"),
  favicon: path.join(REPO, "site", "img", "corkbark-icon.png"),
  logo: path.join(A, "www", "img", "corkbark.png"),
})
  // the studio row's Leaflitter icon (docs/design/icons/leaflitter.svg)
  .then(() => make(path.join(REPO, "docs", "design", "icons", "leaflitter.svg"), { logo: path.join(A, "www", "img", "leaflitter.png") }))
  .then(() => console.log("made the Corkbark icons"), (e) => { console.error(e); process.exit(1); });
