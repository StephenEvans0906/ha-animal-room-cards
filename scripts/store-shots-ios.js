// Makes the App Store's 6.9" iPhone pictures in store/ios/screenshots/ (1320x2868 PNG) from the real app's screens, taken on an
// iPhone Pro Max simulator by app/ios/scripts/store.sh (Codemagic: siphon-store-pictures), each in a drawn iPhone under a caption.
// The home screen picture is laid out here from the widgets the same build drew (shots/widgets). pro-sheet.png is copied as it is:
// it is for App Review only.      node scripts/store-shots-ios.js <the build's shots folder> [out folder]
// The drawn iPhone (STATUS and IPHONE below) is also used by scripts/store-shots-v2.js --ios.
const fs = require("fs"), path = require("path");
const [SRC, OUT = path.join(__dirname, "../store/ios")] = process.argv.slice(2);
const W = 1320, H = 2868, PT = 440;
const SHOTS = [["1-tanks", "All Your Tanks At A Glance"], ["2-tank", "Every Tank, Its Whole Story"], ["3-widget", "Log Tasks From Your Home Screen"], ["4-today", "Today's Tasks, Grouped For You"],
  ["5-log-several", "Log Several Tanks At Once"], ["6-share", "Show Off Your Tank"], ["7-will-it-fit", "Will It Fit? Check Before You Buy"], ["8-money", "Know What The Hobby Costs"]];
const url = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
const widget = (n) => url(path.join(SRC, "widgets", n + "-17.png"));
const STATUS = `<svg viewBox="0 0 80 14" width="80" height="14" fill="#fff"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M34 13l-3-3.2a4.4 4.4 0 0 1 6 0zM29 7.9a7.4 7.4 0 0 1 10 0l1.7-1.9a10 10 0 0 0-13.4 0zM25.7 4.4a12.3 12.3 0 0 1 16.6 0L44 2.5a15 15 0 0 0-20 0z"/><rect x="50" y="1" width="24" height="12" rx="3.6" fill="none" stroke="#fff" stroke-opacity=".5"/><rect x="52" y="3" width="20" height="8" rx="2"/><path d="M75.5 5v4c1-.3 1.6-1.1 1.6-2s-.6-1.700-1.600-2z" opacity=".5"/></svg>`;
// the drawn iPhone Pro Max, as fractions of the screen's width (1050 px here) and in points (440 across): bezel, corners, the
// Dynamic Island, the status bar's padding and the home indicator
const IPHONE = { PT, bezel: 23 / 1050, radius: 146 / 1050, island: { top: 14, w: 125, h: 37 }, status: { top: 22, left: 52, right: 34, font: 17 },
  bar: { w: 350 * PT / 1050, h: 13 * PT / 1050, bottom: 20 * PT / 1050 }, ring: [5, 8], edge: ["#5b646a", "#23292d"] };
// the home screen, in points (440 x 956): one large and two small widgets, as iOS lays them out
const home = () => `<div class="home"><div class="st"><b>09:41</b>${STATUS}</div>
  <div class="g"><div class="w l"><img src="${widget("today-taps-large")}"><p>Siphon</p></div>
  <div class="w"><img src="${widget("water-pro-small")}"><p>Siphon</p></div><div class="w"><img src="${widget("nextup-logged-small")}"><p>Siphon</p></div></div></div>`;
const html = (name, caption) => `<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(ellipse at 50% 0%,#17405a 0%,#0d1f2b 55%,#09161f 100%);font-family:"Inter",system-ui,sans-serif}
  .cap{position:absolute;left:70px;right:70px;top:30px;height:380px;display:flex;align-items:center;justify-content:center;text-align:center;text-wrap:balance;font-weight:800;font-size:104px;line-height:1.1;color:#eaf6f7;letter-spacing:-1px}
  .ph{position:absolute;left:${(W - 1096) / 2}px;top:430px;width:1096px;height:${Math.round(1050 * H / W) + 46}px;box-sizing:border-box;padding:23px;border-radius:168px;background:#050505;box-shadow:0 0 0 5px #5b646a,0 0 0 8px #23292d,0 40px 100px rgba(0,0,0,.6)}
  .sc{position:relative;width:1050px;height:${Math.round(1050 * H / W)}px;border-radius:146px;overflow:hidden;background:#0b1a1f}
  .sc>img{display:block;width:100%}
  .isl{position:absolute;left:50%;top:${14 * 1050 / PT}px;width:${125 * 1050 / PT}px;height:${37 * 1050 / PT}px;margin-left:-${62.5 * 1050 / PT}px;border-radius:99px;background:#000}
  .home{width:${PT}px;height:956px;transform:scale(${1050 / PT});transform-origin:0 0;color:#fff;background:radial-gradient(110% 60% at 15% 8%,#3a8791 0%,transparent 60%),radial-gradient(90% 55% at 95% 75%,#2a6680 0%,transparent 65%),linear-gradient(170deg,#1a4654,#0a1a22 75%)}
  .st{display:flex;justify-content:space-between;align-items:center;padding:22px 34px 0 52px;font-size:17px;height:22px}
  .g{display:grid;grid-template-columns:1fr 1fr;gap:20px 22px;padding:64px 34px 0}.w img{display:block;width:100%}.w p{margin:7px 0 0;text-align:center;font-size:12.5px;font-weight:500}.l{grid-column:1/3}
  .bar{position:absolute;left:50%;bottom:20px;width:350px;height:13px;margin-left:-175px;border-radius:9px;background:#fff;opacity:.9}
  </style><div class="cap">${caption}</div><div class="ph"><div class="sc">${name === "3-widget" ? home() : `<img src="${url(path.join(SRC, "store", name + ".png"))}">`}<div class="isl"></div>${name === "3-widget" ? '<div class="bar"></div>' : ""}</div></div>`;
module.exports = { STATUS, IPHONE };
if (require.main === module) (async () => {
  if (!SRC) { console.error("node scripts/store-shots-ios.js <shots folder> [out folder]"); process.exit(1); }
  const { chromium } = require("playwright");
  fs.mkdirSync(path.join(OUT, "screenshots"), { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H } });
  for (const [name, caption] of SHOTS) {
    await p.setContent(html(name, caption), { waitUntil: "load" });
    await p.screenshot({ path: path.join(OUT, "screenshots", name + ".png") });
  }
  await b.close();
  fs.copyFileSync(path.join(SRC, "store", "pro-sheet.png"), path.join(OUT, "pro-sheet.png"));
  console.log("wrote " + SHOTS.length + " pictures and pro-sheet.png to " + OUT);
})();
