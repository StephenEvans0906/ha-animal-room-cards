// Google Play feature graphics, v2 (1024x500, 24-bit PNG, no alpha) for Siphon, Corkbark and Leaflitter, made ONLY from
// real material, so they can be declared "not created or edited using AI" on Play:
//   - our own animal photos (store/photos/*.jpg: Stephen's tanks; store/photos/reptile, store/photos/isopod: Jennie's animals),
//   - a real capture of the running app (store/feature-graphic-v2-screens/*.png, see the README there: the main list screen
//     with the made-up sample data of the v2 screenshot scripts, cropped below the app bar so the app icon is not in it),
//   - the app's name and one line of plain text in the app's own fonts and --k-* colours, and plain gradients and a shadow
//     for legibility. No app icon (it was drawn with an AI assistant), no drawn shapes, textures or illustrations.
// Layout (Play's rules): name and line top left, the app screen floating on the right, the photo full-bleed behind; the
// middle (where Play puts a video's play button) and the outer edges carry nothing that matters. No price or promo words.
// Run: node scripts/feature-graphic-v2.js                     (all three)
//      node scripts/feature-graphic-v2.js corkbark leaflitter (just those)
// Writes store/feature-graphic-v2.png, store/reptile/feature-graphic-v2.png, apps/isopod/store/feature-graphic-v2.png.
// The first feature graphics (scripts/feature-graphic.js, scripts/reptile-feature-graphic.js, apps/isopod/store/make-store.js)
// are left alone. Needs Playwright with Chromium.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

const ROOT = path.join(__dirname, "..");
const W = 1024, H = 500;
const SCREENS = path.join(ROOT, "store", "feature-graphic-v2-screens");
const uri = (p) => `data:${p.endsWith(".png") ? "image/png" : p.endsWith(".woff2") ? "font/woff2" : "image/jpeg"};base64,` + fs.readFileSync(p).toString("base64");
const size = (p) => { const b = fs.readFileSync(p); // PNG or JPEG pixel size
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; i < b.length;) { const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + n; }
  throw new Error("no size: " + p); };
// an app's --k-* tokens, read from its own stylesheet so they can't drift
const tokens = (file, sel) => { let css = fs.readFileSync(path.join(ROOT, file), "utf8"); if (sel) css = css.slice(css.indexOf(sel));
  const v = (n) => { const m = new RegExp(`--k-${n}:\\s*([^;]+);`).exec(css); if (!m) throw new Error(`no --k-${n} in ${file}`); return m[1].trim(); };
  return { bg: v("bg"), surface: v("surface"), line: v("line"), ink: v("ink"), muted: v("muted"), accent: v("accent") }; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const CORM = (w) => `@font-face{font-family:"Cormorant Garamond";font-weight:${w};src:url(${uri(path.join(ROOT, "apps/isopod/src", `cormorant-garamond-${w}.woff2`))}) format("woff2")}`;

// photo: which of our photos, drawn `pw` px wide (height follows), moved so its point (fx, fy) (0-1 of the photo) lands at
// (x, y) on the 1024x500 frame; screen: the real app capture, shown `sh` px tall at the right
const APPS = {
  siphon: { name: "Siphon", line: "Every Tank's Care, At A Glance", out: "store/feature-graphic-v2.png",
    k: tokens("app/www/index.html", "body.app {"), font: "inter",
    photo: { file: "store/photos/1-betta-planted.jpg", pw: 1275, fx: 0.5, fy: 0.5, x: 512, y: 250 },
    screen: "siphon-tanks.png" },
  corkbark: { name: "Corkbark", line: "Every Snake, Lizard And Frog, At A Glance", out: "store/reptile/feature-graphic-v2.png",
    k: tokens("apps/reptile/www/styles.css"), font: "inter",
    photo: { file: "store/photos/reptile/1-day-gecko-vivarium.jpg", pw: 1024, fx: 0.5, fy: 0.5, x: 512, y: 250 },
    screen: "corkbark-animals.png" },
  leaflitter: { name: "Leaflitter", line: "Every Colony, Every Count", out: "apps/isopod/store/feature-graphic-v2.png",
    k: tokens("apps/isopod/src/index.html"), font: "cormorant",
    photo: { file: "store/photos/isopod/1-orange-isopod.jpg", pw: 1024, fx: 0.473, fy: 0.578, x: 484, y: 412 },
    screen: "leaflitter-colonies.png" },
};

function html(a) {
  const { k } = a, [iw, ih] = size(path.join(ROOT, a.photo.file)), ph = Math.round(a.photo.pw * ih / iw);
  const px = Math.round(a.photo.x - a.photo.fx * a.photo.pw), py = Math.round(a.photo.y - a.photo.fy * ph);
  if (px > 0 || py > 0 || px + a.photo.pw < W || py + ph < H) throw new Error(`${a.name}: the photo doesn't cover the frame (${px}, ${py}, ${a.photo.pw}x${ph})`);
  const [sw, sh0] = size(path.join(SCREENS, a.screen)), sh = 420, swd = Math.round(sh * sw / sh0);
  const serif = a.font === "cormorant";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  ${serif ? CORM(700) + CORM(600) : ""}
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:${W}px;height:${H}px;overflow:hidden;background:${k.bg}}
  body{position:relative;font-family:"Inter","Roboto",system-ui,sans-serif;color:${k.ink}}
  .photo{position:absolute;left:${px}px;top:${py}px;width:${a.photo.pw}px;height:${ph}px;background:url(${uri(path.join(ROOT, a.photo.file))}) 0 0/100% 100% no-repeat}
  /* plain gradients for legibility: dark behind the words (top left), a little behind the screen (right) */
  .scrim{position:absolute;inset:0;background:
    radial-gradient(ellipse 620px 330px at 150px 95px, ${rgba(k.bg, 0.86)} 0%, ${rgba(k.bg, 0.62)} 45%, ${rgba(k.bg, 0)} 100%),
    linear-gradient(90deg, ${rgba(k.bg, 0)} 55%, ${rgba(k.bg, 0.5)} 100%),
    linear-gradient(180deg, ${rgba(k.bg, 0.15)} 0%, ${rgba(k.bg, 0)} 30%, ${rgba(k.bg, 0)} 75%, ${rgba(k.bg, 0.35)} 100%)}
  .copy{position:absolute;left:60px;top:58px;width:470px}
  h1{font-family:${serif ? '"Cormorant Garamond",Georgia,serif' : '"Inter Display","Inter",sans-serif'};font-weight:${serif ? 700 : 800};
    font-size:${serif ? 100 : 88}px;line-height:.95;letter-spacing:${serif ? -1 : -2.5}px;color:${k.accent};text-shadow:0 2px 18px ${rgba(k.bg, 0.6)}}
  .line{margin-top:${serif ? 10 : 16}px;max-width:290px;font-family:"Inter","Roboto",sans-serif;font-weight:700;font-size:30px;line-height:1.16;letter-spacing:-.3px;
    color:${k.ink};text-shadow:0 1px 12px ${rgba(k.bg, 0.8)};text-wrap:balance}
  .screen{position:absolute;right:62px;top:${(H - sh) / 2}px;width:${swd}px;height:${sh}px;border-radius:22px;overflow:hidden;
    border:1.5px solid ${rgba(k.ink, 0.14)};box-shadow:0 26px 60px rgba(0,0,0,.6),0 6px 18px rgba(0,0,0,.4);background:${k.bg}}
  .screen img{display:block;width:100%;height:100%}
  </style></head><body>
  <div class="photo"></div><div class="scrim"></div>
  <div class="copy"><h1>${a.name}</h1><div class="line">${a.line}</div></div>
  <div class="screen"><img src="${uri(path.join(SCREENS, a.screen))}" alt=""></div>
  </body></html>`;
}

(async () => {
  const want = process.argv.slice(2).filter((s) => APPS[s]);
  const list = want.length ? want : Object.keys(APPS);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    for (const id of list) {
      const a = APPS[id], out = path.join(ROOT, a.out);
      for (const bad of [/home assistant/i, /\bowner\b/i, /\bfree\b/i, /#1|\bbest\b|\$\d/i]) if (bad.test(a.name + " " + a.line)) throw new Error(`${a.name}: words Play or we don't allow: ${a.line}`);
      await page.setContent(html(a), { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      // the words stay out of the middle box (the centre 30% each way: x 35-65%, y 35-65%), where Play may put a video's
      // play button, and clear of the screen; measured line by line on the set text
      const box = await page.evaluate(() => { const out = [], sc = document.querySelector(".screen").getBoundingClientRect();
        for (const e of document.querySelectorAll("h1,.line")) { const r = document.createRange(); r.selectNodeContents(e);
          for (const q of r.getClientRects()) out.push([q.left, q.top, q.right, q.bottom, q.right > sc.left - 24]); }
        return out; });
      for (const [l, t, r, b, hitsScreen] of box) {
        if (hitsScreen) throw new Error(`${a.name}: text runs into the screen`);
        if (l < 48 || t < 40) throw new Error(`${a.name}: text too near the edge`);
        if (r > W * 0.35 && l < W * 0.65 && b > H * 0.35 && t < H * 0.65) throw new Error(`${a.name}: text in the middle box (${l}, ${t}, ${r}, ${b})`);
      }
      await page.screenshot({ path: out, omitBackground: false, clip: { x: 0, y: 0, width: W, height: H } });
      const b = fs.readFileSync(out); // 24-bit RGB PNG: colour type 2, 8 bits, exactly 1024x500
      if (b.readUInt32BE(16) !== W || b.readUInt32BE(20) !== H || b[24] !== 8 || b[25] !== 2) throw new Error(`${out}: not a ${W}x${H} 24-bit RGB PNG (type ${b[25]})`);
      console.log(`wrote ${path.relative(ROOT, out)}`);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
