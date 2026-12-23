// Draws the home screen widgets' picker previews (res/drawable-nodpi/widget_preview_*.png) from HTML that copies the
// widget layouts (deep teal card, teal fish badge, the same line icons and colours as the Java side), so the picker
// shows what the widget will look like. Run: node app/scripts/widget-previews.js [--sheet out.png]
// --sheet also writes a contact sheet of every widget on a light and a dark wallpaper (a readability check).
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const RES = path.join(__dirname, "../android/app/src/main/res");
const iconPath = (n) => (fs.readFileSync(path.join(RES, `drawable/ic_w_${n}.xml`), "utf8").match(/pathData="([^"]+)"/) || [])[1];
const svg = (n, color, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><path fill="${color}" fill-rule="evenodd" d="${iconPath(n)}"/></svg>`;
const C = { bg: "rgba(15,30,38,.92)", white: "#fff", muted: "#93AEB5", teal: "#6FD3C5", green: "#5FD39B", amber: "#F2B14C", red: "#FF8A7A", dim: "#7F9AA1" };

const css = `
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: Inter, Roboto, sans-serif; background: transparent; -webkit-font-smoothing: antialiased; }
.w { background: ${C.bg}; border-radius: 22px; color: #fff; overflow: hidden; display: flex; flex-direction: column; }
.med { font-weight: 500; }
.row { display: flex; align-items: center; }
.grow { flex: 1; min-width: 0; }
.ell { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.badge { border-radius: 50%; background: linear-gradient(135deg, #5FE0D0, #127A84); display: flex; align-items: center; justify-content: center; flex: none; }
.ibg { border-radius: 50%; background: #1E3D47; display: flex; align-items: center; justify-content: center; flex: none; }
.ring { border-radius: 50%; border: 2px solid #5FA8A0; flex: none; display: flex; align-items: center; justify-content: center; font-size: 14px; }
.done { background: #3DBE85; border: none; }
.arm { background: #E9A23B; border: none; }
.div { height: 1px; background: rgba(255,255,255,.10); }
.chip { border-radius: 99px; padding: 3px 8px; font-size: 11.5px; font-weight: 500; margin-right: 5px; white-space: nowrap; }
.cell { flex: 1; margin: 3px; border-radius: 12px; background: rgba(255,255,255,.08); padding: 5px 6px 6px 9px; min-width: 0; }
.cell.bad { background: rgba(255,138,122,.12); border: 1px solid rgba(255,138,122,.4); }
`;

const head = (name, sub, badge = 34) => `<div class="row"><div class="grow"><div class="med ell" style="font-size:16px">${name}</div><div class="ell" style="font-size:12px;color:${C.muted}">${sub}</div></div><div class="badge" style="width:${badge}px;height:${badge}px;margin-left:8px">${svg("mark_white", "#fff", Math.round(badge * 0.62))}</div></div>`;

const today = () => {
  const rows = [
    ["wc", "30% Water Change", "Blue Dreams", `<span style="color:${C.amber}" class="med"> · 3d Overdue</span>`, ""],
    ["feed", "Feed Bloodworms", "Community 40", "", "arm"],
    ["gear", "Clean Canister Filter", "Shrimp Rack", "", "done"],
  ];
  return `<div class="w" id="today" style="width:260px;height:180px;padding:14px 14px 12px 16px">
    <div class="row"><div class="grow"><div class="med" style="font-size:20px">Today</div><div style="font-size:13px;color:${C.muted}">Wed, Dec 23 · <span style="color:${C.teal}">2 Due · 1 Done</span></div></div><div class="badge" style="width:44px;height:44px">${svg("mark_white", "#fff", 28)}</div></div>
    <div style="margin-top:4px">${rows.map(([k, t, s, late, st], i) => `<div class="row" style="height:${i < 2 ? 37 : 36}px"><div class="ibg" style="width:30px;height:30px">${svg(k, C.teal, 18)}</div><div class="grow" style="margin-left:11px"><div class="med ell" style="font-size:14px;color:${st === "done" ? C.dim : "#fff"}">${t}</div><div class="ell" style="font-size:11.5px;color:${st === "done" ? C.green : st === "arm" ? C.amber : C.muted}">${st === "done" ? "Logged · Tap To Undo" : st === "arm" ? "Tap Again To Log" : s}${late}</div></div><div class="ring ${st}" style="width:25px;height:25px">${st === "done" ? "✓" : ""}</div></div>${i < 2 ? `<div class="div" style="margin-left:41px"></div>` : ""}`).join("")}</div></div>`;
};

const nextup = () => `<div class="w" id="nextup" style="width:84px;height:84px;padding:8px;align-items:center;justify-content:center;text-align:center">
  <div class="ibg" style="width:40px;height:40px">${svg("wc", C.teal, 22)}</div>
  <div class="med ell" style="font-size:12px;margin-top:5px;max-width:68px">Blue Dreams</div>
  <div class="ell" style="font-size:10.5px;color:${C.amber}">3d Overdue</div></div>`;

const nextupWide = () => `<div class="w" id="nextupwide" style="width:190px;height:76px;padding:8px 12px;flex-direction:row;align-items:center">
  <div class="ibg" style="width:36px;height:36px">${svg("wc", C.teal, 20)}</div>
  <div class="grow" style="margin-left:10px"><div class="med ell" style="font-size:11px;color:${C.teal}">Next Up · +2</div><div class="med ell" style="font-size:14.5px">30% Water Change</div><div class="ell" style="font-size:12.5px;color:${C.muted}">Blue Dreams · <span style="color:${C.amber}">3d Overdue</span></div></div>
  <div class="ring" style="width:26px;height:26px;margin-left:8px"></div></div>`;

const tank = () => {
  const rows = [["wc", "30% Water Change", `<span style="color:${C.amber}"> · 3d</span>`], ["dose", "Dose Easy Green · 2 ml", ""]];
  return `<div class="w" id="tank" style="width:170px;height:170px;padding:12px 12px 10px 14px">
    ${head("Blue Dreams", `WC <span style="color:${C.amber}">3d Overdue</span> · Last 10d Ago`)}
    <div class="row" style="margin-top:7px"><span class="chip" style="background:rgba(255,138,122,.2);color:${C.red}">pH 8.4 ↑</span><span class="chip" style="background:rgba(255,138,122,.2);color:${C.red}">+1</span></div>
    <div style="margin-top:3px">${rows.map(([k, t, late], i) => `<div class="row" style="height:38px"><div class="ibg" style="width:26px;height:26px">${svg(k, C.teal, 15)}</div><div class="med grow" style="font-size:13px;line-height:1.15;margin-left:9px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${t}${late}</div><div class="ring" style="width:23px;height:23px;margin-left:8px"></div></div>${i < rows.length - 1 ? `<div class="div" style="margin-left:35px"></div>` : ""}`).join("")}</div></div>`;
};

const water = () => {
  const cells = [["pH", "8.4", "", "6.5–7.8", "hi"], ["Nitrate", "40", "ppm", "≤ 20 ppm", "hi"], ["Ammonia", "0", "ppm", "≤ 0.25 ppm", ""], ["Temp", "77", "°F", "74–80°F", ""], ["KH", "3", "dKH", "3–8 dKH", ""], ["GH", "8", "dGH", "4–12 dGH", ""]];
  const cell = ([n, v, u, r, o]) => `<div class="cell ${o ? "bad" : ""}"><div class="ell" style="font-size:10.5px;color:${C.muted}">${n}</div><div class="med ell" style="font-size:17px;color:${o ? C.red : C.green}">${v}<span style="font-size:10.5px;color:${C.muted}">${u && u[0] === "°" ? u : ""}</span>${o ? (o === "hi" ? " ↑" : " ↓") : ""}</div><div class="ell" style="font-size:10px;color:${C.dim}">${r}</div></div>`;
  return `<div class="w" id="water" style="width:260px;height:222px;padding:12px 12px 10px 14px">
    ${head("Blue Dreams", `Tested Dec 21 · 2d Ago · <span style="color:${C.amber}">Test Due</span>`)}
    <div style="margin:7px -3px 0">${[0, 3].map((s) => `<div class="row">${cells.slice(s, s + 3).map(cell).join("")}</div>`).join("")}</div>
    <div style="margin-top:4px">${[["fall", "KH Falling"]].map(([i, t]) => `<div class="row" style="padding:3px 0">${svg(i, C.amber, 15)}<div class="med ell" style="font-size:12.5px;color:${C.amber};margin-left:7px">${t}</div></div>`).join("")}</div></div>`;
};

(async () => {
  const sheet = process.argv.includes("--sheet") ? process.argv[process.argv.indexOf("--sheet") + 1] : null;
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 3, viewport: { width: 900, height: 700 } });
  const all = [today(), nextup(), nextupWide(), tank(), water()];
  await page.setContent(`<style>${css} .stage{display:flex;flex-wrap:wrap;gap:20px;padding:20px;align-items:flex-start}</style><div class="stage">${all.join("")}</div>`);
  await page.evaluate(() => document.fonts.ready);
  const out = path.join(RES, "drawable-nodpi");
  fs.mkdirSync(out, { recursive: true });
  for (const [id, file] of [["today", "widget_preview_today"], ["nextup", "widget_preview_nextup"], ["tank", "widget_preview_tank"], ["water", "widget_preview_water"]]) {
    await page.locator(`#${id}`).screenshot({ path: path.join(out, `${file}.png`), omitBackground: true });
    console.log(`wrote ${file}.png`);
  }
  if (sheet) {
    await page.setContent(`<style>${css} .stage{display:flex;flex-wrap:wrap;gap:18px;padding:22px;align-items:flex-start;width:900px} .light{background:linear-gradient(135deg,#f6efe2,#cfe3ea)} .dark{background:linear-gradient(135deg,#0b0f14,#283a2e)}</style><div class="stage light">${all.join("").replace(/id="/g, 'data-x="')}</div><div class="stage dark">${all.join("").replace(/id="/g, 'data-y="')}</div>`);
    await page.screenshot({ path: sheet, fullPage: true });
    console.log(`wrote ${sheet}`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
