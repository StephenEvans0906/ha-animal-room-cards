// Shared pieces for the redesign mockups: made-up but real-looking data in the app's own shapes, a consistent
// stroke icon set (24px grid, 1.8 stroke, round caps), the Android status/gesture bars, and the renderer.
// Run: node docs/design/proposal/src/render.js [A|B|C]   (writes docs/design/proposal/<dir>/*.png at 1080x1920)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../../../..");
const photo = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(ROOT, "store/photos", f)).toString("base64");
// photo aspect ratios (w/h), so every photo is shown at its own shape (never cropped)
const P = {
  rose: { src: photo("1-betta-planted.jpg"), ar: 1958 / 768 },
  dutch: { src: photo("4-bichir-planted.jpg"), ar: 2145 / 1128 },
  river: { src: photo("6-cory-driftwood.jpg"), ar: 2069 / 1050 },
  murder: { src: photo("2-blue-crayfish.jpg"), ar: 2212 / 1050 },
  lotl: { src: photo("5-axolotl-ledges.jpg"), ar: 2179 / 1249 },
  guppy: { src: photo("3-guppy-driftwood.jpg"), ar: 2212 / 852 },
};

const TANKS = [
  { id: "rose", name: "Black Rose", group: "Fish", size: "40 gal", photo: P.rose, started: "Mar 15, 2025", days: 648,
    due: "Water Change Tomorrow", lvl: "soon", last: "Last Water Change 6d Ago · 30%",
    stock: [["Black Rose Betta", 1], ["Ember Tetras", 12], ["Pygmy Corydoras", 8], ["Otocinclus", 4], ["Amano Shrimp", 6], ["Nerite Snails", 3]],
    chips: [{ i: "trendDown", t: "KH Falling", k: "warn" }], temp: "78°F", no3: "11 ppm" },
  { id: "dutch", name: "Dutch 40", group: "Fish", size: "40 gal", photo: P.dutch, started: "Jun 20, 2025", days: 551,
    due: "Water Change Overdue 1d", lvl: "late", last: "Last Water Change 8d Ago · 50%",
    stock: [["Rummy Nose Tetras", 20], ["Otocinclus", 6], ["Cherry Shrimp", 30], ["Siamese Algae Eater", 1]],
    chips: [{ i: "food", t: "Feed Today" }], temp: "77°F", no3: "15 ppm" },
  { id: "river", name: "African River", group: "Fish", size: "75 gal", photo: P.river, started: "Apr 18, 2026", days: 249,
    due: "Water Change In 4d", lvl: "ok", last: "Last Water Change 3d Ago · 25%",
    stock: [["Congo Tetras", 8], ["Kribensis", 2], ["African Butterfly Fish", 1], ["Synodontis", 3]],
    chips: [{ i: "pill", t: "Ich Medicine Day 4 Of 10" }, { i: "food", t: "Feed Today" }], temp: "79°F", no3: "12 ppm" },
  { id: "murder", name: "Murder Bowl", group: "Invert", size: "29 gal", photo: P.murder, started: "Jan 12, 2026", days: 345,
    due: "Water Change In 6d", lvl: "ok", last: "Last Water Change 4d Ago · 30%",
    stock: [["Blue Crayfish", 1], ["Assassin Snails", 4]],
    chips: [{ i: "wrench", t: "HOB Filter Due" }], temp: "76°F", no3: "10 ppm" },
  { id: "lotl", name: "Lotl Lounge", group: "Amphibian", size: "40 gal", photo: P.lotl, started: "Nov 2, 2025", days: 416,
    due: "Water Change In 5d", lvl: "ok", last: "Last Water Change 2d Ago · 30%",
    stock: [["Axolotl", 1]], chips: [{ i: "food", t: "Feed Today" }], temp: "63°F", no3: "8 ppm" },
  { id: "guppy", name: "Guppy Grow-Out", group: "Fish", size: "29 gal", photo: P.guppy, started: "Aug 1, 2024", days: 874,
    due: "Water Change In 2d", lvl: "ok", last: "Last Water Change 5d Ago · 50%",
    stock: [["Endler Guppies", 45], ["Fancy Guppies", 8], ["Bristlenose Pleco", 1]], chips: [], temp: "77°F", no3: "14 ppm" },
];
const T = Object.fromEntries(TANKS.map((t) => [t.id, t]));

// Today's list (what the widget shows): kind, tank, title, sub, late days, done
const TODAY = [
  { k: "drop", tank: "Dutch 40", t: "Water Change", s: "Every 7 Days · 50%", late: 1 },
  { k: "pill", tank: "African River", t: "Dose Ich Medicine", s: "Day 4 Of 10 · 5 mL" },
  { k: "wrench", tank: "African River", t: "Clean Canister Filter", s: "Every 30 Days" },
  { k: "food", tank: "Dutch 40", t: "Feed", s: "Micro Pellets" },
  { k: "food", tank: "African River", t: "Feed", s: "Frozen Bloodworms" },
  { k: "food", tank: "Lotl Lounge", t: "Feed", s: "Axolotl Pellets" },
  { k: "food", tank: "Black Rose", t: "Feed", s: "Micro Pellets", done: true },
  { k: "flask", tank: "Black Rose", t: "Water Test", s: "Every 3 Days", done: true },
];
// Black Rose nitrate readings (ppm), Oct 18 – Dec 18, target 0–20, water changes after index 5 and 6
const NO3 = [8, 10, 18, 26, 34, 40, 22, 14, 10, 7, 11];
const READINGS = [["Temp", "72–80°F", "78°F"], ["pH", "6.0–7.2", "6.8"], ["Ammonia", "0 ppm", "0 ppm"], ["Nitrite", "0 ppm", "0 ppm"],
  ["Nitrate", "0–20 ppm", "11 ppm"], ["GH", "3–10 dGH", "6 dGH"], ["KH", "2–6 dKH", "3 dKH", "warn"]];
const INSIGHT = "Nitrate Is Up About 1.3 ppm A Day Since The Last Water Change. It Reaches 20 ppm In About 5d. A Water Change Every 9d Keeps It Below 20 ppm.";
const MONEY = { month: "December 2026", in: "$30", spent: "$49", net: "−$19",
  bars: [[0, 22], [0, 12], [0, 30], [0, 18], [0, 50], [0, 30], [0, 48], [0, 26], [20, 44], [0, 24], [40, 30], [30, 49]],
  cats: [["Fish", "$30", "", "+$30", "1 Sale · 6 Sold"], ["Plants", "", "$24", "−$24", "1 Purchase"], ["Supplies", "", "$25", "−$25", "2 Purchases"]],
  recent: [["Dec 12", "Sale · Fancy Guppies × 6", "+$30", "Guppy Grow-Out"], ["Dec 10", "Water Conditioner", "$11", "General"], ["Dec 6", "Aquarium Plants", "$24", "Black Rose"], ["Dec 3", "Ich Medicine", "$14", "African River"]] };

// ---------- icons ----------
const PATHS = {
  drop: '<path d="M12 3.2c3.6 4.3 6 7.7 6 10.6a6 6 0 0 1-12 0c0-2.9 2.4-6.3 6-10.6z"/>',
  fish: '<path d="M4.5 12c2.4-3.7 6-5.2 9.6-4.4 2.5.6 4.4 2.2 5.6 4.4-1.2 2.2-3.1 3.8-5.6 4.4-3.6.8-7.2-.7-9.6-4.4z"/><path d="M4.5 12 2 9v6z"/><path d="M16.2 11.2v.1"/>',
  food: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 4.5c-.8 1 .8 1.8 0 3M13 4.5c-.8 1 .8 1.8 0 3"/>',
  flask: '<path d="M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3"/><path d="M7.2 15h9.6"/>',
  cycle: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
  scissors: '<circle cx="6" cy="6.5" r="2.8"/><circle cx="6" cy="17.5" r="2.8"/><path d="M8.2 8.3 20 19.5M8.2 15.7 20 4.5"/>',
  pill: '<path d="M10.6 3.9a5 5 0 0 1 7.1 7.1l-6.7 6.7a5 5 0 0 1-7.1-7.1z"/><path d="M7.2 7.3l7.1 7.1"/>',
  dropper: '<path d="M14.5 3.5l6 6M17.5 6.5l-9 9-3.5 1 1-3.5 9-9M10.5 9.5l4 4"/>',
  wrench: '<path d="M15 3.5a4.5 4.5 0 0 0-4.3 5.9L3.8 16.3a1.9 1.9 0 0 0 2.7 2.7l6.9-6.9A4.5 4.5 0 0 0 19.3 8l-2.6 2.6-2.4-.5-.5-2.4L16.4 5A4.5 4.5 0 0 0 15 3.5z"/>',
  leaf: '<path d="M5 19.5C5 11 10 5 20 4.5 20 14.5 14 19.5 5.5 19.5"/><path d="M5 19.5l8-8"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/>',
  today: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/><path d="M8.5 14.5l2.2 2.2 4.6-4.6"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.8"/><rect x="13" y="4" width="7" height="7" rx="1.8"/><rect x="4" y="13" width="7" height="7" rx="1.8"/><rect x="13" y="13" width="7" height="7" rx="1.8"/>',
  tank: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5c2.2 1 4 1 6 0s3.8-1 6 0 3.8 1 6 0"/><path d="M8 19v-3.5M12 19v-5M16 19v-2.5"/>',
  chart: '<path d="M3.5 17.5l5-5 4 3.5 7.5-8"/><path d="M3.5 20.5h17"/>',
  wallet: '<path d="M4 7.5h14.5a2.5 2.5 0 0 1 2.5 2.5v7.5a2.5 2.5 0 0 1-2.5 2.5H5.5A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4H17v3.5"/><path d="M16.5 13.8h1.5"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
  vmore: '<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="M9.5 6l6 6-6 6"/>',
  chevDown: '<path d="M6 9.5l6 6 6-6"/>',
  back: '<path d="M19.5 12h-15M10.5 6l-6 6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  camera: '<path d="M4 8.5h3l2-3h6l2 3h3V19H4z"/><circle cx="12" cy="13.3" r="3.3"/>',
  share: '<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="M8.7 10.8l6.6-4M8.7 13.2l6.6 4"/>',
  book: '<path d="M5 18V6.5A2.5 2.5 0 0 1 7.5 4H19v13H7.5A2.5 2.5 0 0 0 5 19.5 2.5 2.5 0 0 0 7.5 22H19v-5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 1.8H4.2z"/><path d="M10 21h4"/>',
  cloud: '<path d="M7 18.5a4.2 4.2 0 0 1-.6-8.4A6 6 0 0 1 18 9.6a4.5 4.5 0 0 1-.5 8.9z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  dollar: '<path d="M12 3v18M16.5 7.5C16.5 5.6 14.5 4.5 12 4.5S7.5 5.8 7.5 7.7c0 4.3 9 2.4 9 7 0 2-2 3.3-4.5 3.3s-4.5-1.2-4.5-3"/>',
  calc: '<rect x="5.5" y="3" width="13" height="18" rx="2.5"/><path d="M8.5 7.5h7"/><path d="M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" stroke-width="2.6"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  note: '<path d="M6 3.5h9l4 4V20.5H6z"/><path d="M14.5 3.5v4.5H19M9 12h7M9 16h5"/>',
  thermo: '<path d="M10 4.5a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  trendDown: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>',
  trendUp: '<path d="M3 17l6-6 4 4 8-8"/><path d="M21 13V7h-6"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2-2.4 3.6M12 17h.01"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  ruler: '<path d="M3.5 15.5l12-12 5 5-12 12z"/><path d="M7.5 11.5l2 2M10.5 8.5l2 2M13.5 5.5l2 2"/>',
  house: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  journal: '<path d="M6 3.5h11a2 2 0 0 1 2 2v15H8a2 2 0 0 1-2-2z"/><path d="M6 18.5a2 2 0 0 1 2-2h11M10 8h5M10 11.5h5"/>',
  sparkle: '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/><path d="M18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  move: '<path d="M4 12h15M14 7l5 5-5 5"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1"/><path d="M5 9v10.5h14V9M10 13h4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
};
const ico = (n, s = 22, extra = "") => `<svg class="ico" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${PATHS[n] || PATHS.note}</svg>`;
const KIND_ICON = { wc: "drop", feed: "food", test: "flask", filter: "cycle", trim: "scissors", treat: "pill", dose: "dropper", gear: "wrench" };

// a photo at its own shape: full width, height from its aspect ratio
const img = (p, cls = "", style = "") => `<img class="${cls}" src="${p.src}" style="width:100%;aspect-ratio:${p.ar};display:block;${style}">`;

// ---------- Android chrome ----------
const statusBar = (fg = "#e8eef0", bg = "transparent") => `<div class="sb" style="color:${fg};background:${bg}"><span>10:00</span><span class="sbi">
  <svg width="15" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M0 12h3V9H0zM4.3 12h3V6h-3zM8.6 12h3V3h-3zM12.9 12h3V0h-3z"/></svg>
  <svg width="15" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M8 12 0 3.5a11.6 11.6 0 0 1 16 0z"/></svg>
  <svg width="22" height="12" viewBox="0 0 24 12"><rect x=".7" y=".7" width="19.6" height="10.6" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="2.6" y="2.6" width="13" height="6.8" rx="1.2" fill="currentColor"/><rect x="21.3" y="4" width="1.8" height="4" rx=".8" fill="currentColor"/></svg></span></div>`;
const gestureBar = (fg = "rgba(232,238,240,.85)", bg = "transparent") => `<div class="gb" style="background:${bg}"><i style="background:${fg}"></i></div>`;
const BASE_CSS = `
*{box-sizing:border-box}html,body{margin:0;width:360px;height:640px;overflow:hidden;font-family:Inter,Roboto,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.phone{position:relative;width:360px;height:640px;overflow:hidden;display:flex;flex-direction:column}
.sb{height:26px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px 0 20px;font-size:12.5px;font-weight:600;letter-spacing:.2px;position:relative;z-index:30}
.sbi{display:flex;gap:6px;align-items:center}
.gb{height:18px;flex:none;display:flex;align-items:center;justify-content:center;position:relative;z-index:30}.gb i{width:108px;height:4px;border-radius:2px;display:block}
.ico{display:block;flex:none}
.body{flex:1;min-height:0;overflow:hidden;position:relative}
`;
const page = (css, inner) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}${css}</style></head><body>${inner}</body></html>`;

module.exports = { TANKS, T, TODAY, NO3, READINGS, INSIGHT, MONEY, P, ico, KIND_ICON, img, statusBar, gestureBar, page, ROOT };

// nitrate line chart: target band 0–20, dashed water-change lines, last point marked
function no3Chart({ w = 312, h = 150, line = "#5fe0d0", band = "rgba(95,224,208,.12)", grid = "rgba(255,255,255,.08)", text = "#93aeb5", dot = "#5fe0d0", area = true } = {}) {
  const max = 45, pl = 26, pr = 8, pt = 10, pb = 22, iw = w - pl - pr, ih = h - pt - pb;
  const x = (i) => pl + (i * iw) / (NO3.length - 1), y = (v) => pt + ih - (v / max) * ih;
  const pts = NO3.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks = [0, 20, 40].map((v) => `<line x1="${pl}" x2="${w - pr}" y1="${y(v)}" y2="${y(v)}" stroke="${grid}"/><text x="${pl - 6}" y="${y(v) + 3.5}" text-anchor="end" font-size="9" fill="${text}">${v}</text>`).join("");
  const wc = [5.5, 6.5, 8.5].map((i) => `<line x1="${x(i)}" x2="${x(i)}" y1="${pt}" y2="${pt + ih}" stroke="${text}" stroke-dasharray="2 3" opacity=".6"/>`).join("");
  const labels = [["Oct 18", 0], ["Nov 15", 4], ["Dec 18", NO3.length - 1]].map(([t, i], k) => `<text x="${x(i)}" y="${h - 6}" font-size="9" fill="${text}" text-anchor="${k === 0 ? "start" : k === 2 ? "end" : "middle"}">${t}</text>`).join("");
  const fill = area ? `<polygon points="${pl},${y(0)} ${pts} ${x(NO3.length - 1)},${y(0)}" fill="url(#g)"/>` : "";
  const li = NO3.length - 1;
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${line}" stop-opacity=".28"/><stop offset="1" stop-color="${line}" stop-opacity="0"/></linearGradient></defs>
  <rect x="${pl}" y="${y(20)}" width="${iw}" height="${y(0) - y(20)}" fill="${band}"/>${ticks}${wc}${fill}
  <polyline points="${pts}" fill="none" stroke="${line}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
  ${NO3.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === li ? 4.5 : 2.4}" fill="${i === li ? dot : line}" ${i === li ? `stroke="rgba(0,0,0,.35)" stroke-width="2"` : ""}/>`).join("")}${labels}</svg>`;
}
function bars({ w = 312, h = 110, inC = "#5fd39b", outC = "#f2b14c", text = "#93aeb5", sel = 11, selBg = "rgba(255,255,255,.08)" } = {}) {
  const pb = 16, bw = 9, gap = (w - 12 * bw * 2) / 12, max = 55, ih = h - pb - 4;
  const M = "JFMAMJJASOND";
  return `<svg width="${w}" height="${h}" style="display:block">${MONEY.bars.map(([a, b], i) => {
    const x0 = i * (bw * 2 + gap) + gap / 2;
    return `${i === sel ? `<rect x="${x0 - 4}" y="0" width="${bw * 2 + 8}" height="${h}" rx="8" fill="${selBg}"/>` : ""}
    <rect x="${x0}" y="${4 + ih - (a / max) * ih}" width="${bw}" height="${(a / max) * ih}" rx="3" fill="${inC}"/>
    <rect x="${x0 + bw}" y="${4 + ih - (b / max) * ih}" width="${bw}" height="${(b / max) * ih}" rx="3" fill="${outC}"/>
    <text x="${x0 + bw}" y="${h - 3}" font-size="9" text-anchor="middle" fill="${text}" font-weight="${i === sel ? 700 : 400}">${M[i]}</text>`; }).join("")}</svg>`;
}
module.exports.no3Chart = no3Chart; module.exports.bars = bars;
