// A Playwright recreation of Siphon's home screen widgets: the same layouts, colours, icons and text-fitting rules as
// the Java side (WidgetKit.pick / sizeToFit / scale), drawn at the common Samsung and Pixel grid sizes so the look and
// "nothing cut mid-word" can be checked without a phone.
//   node app/scripts/widget-previews.js                 -> res/drawable-nodpi/widget_preview_*.png (the picker previews)
//   node app/scripts/widget-previews.js --sheet out.png -> also a sheet of every widget at every size, light and dark
//                                                          wallpaper, and a report of any text that doesn't fit (exit 1)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const RES = path.join(__dirname, "../android/app/src/main/res");
const iconPath = (n) => (fs.readFileSync(path.join(RES, `drawable/ic_w_${n}.xml`), "utf8").match(/pathData="([^"]+)"/) || [])[1];
const ICONS = {};
for (const n of ["wc", "feed", "gear", "dose", "test", "treat", "quar", "task", "mark", "mark_white", "fall", "rise", "swing", "alert", "bulb"]) ICONS[n] = iconPath(n);

// home screen grids (cell sizes in dp as the launchers report them, portrait)
const GRIDS = {
  "Samsung 4x5": { "1x1": [84, 96], "2x1": [180, 96], "4x1": [372, 96], "2x2": [180, 196], "3x2": [276, 196], "4x2": [372, 196], "4x3": [372, 296] },
  "Samsung 5x5": { "1x1": [70, 88], "2x1": [152, 88], "4x1": [316, 88], "2x2": [152, 180], "3x2": [236, 180], "4x2": [316, 180], "4x3": [316, 272] },
  "Pixel 4x5": { "1x1": [90, 110], "2x1": [192, 110], "4x1": [396, 110], "2x2": [192, 232], "3x2": [294, 232], "4x2": [396, 232], "4x3": [396, 354] },
};
// Stephen's own tank photo (store/photos) stands in for a tank's photo
const PHOTO = "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "../../store/photos/1-betta-planted.jpg")).toString("base64");

// sample data: Stephen's tanks from the build 135 screenshot, and the states each widget has
const ROWS = [
  { key: "test|tt", tank: "tt", kind: "test", title: "Water Test", name: "Water Test", amt: "", sub: "Test Tank", tankShort: "Test", kindLabel: "Test", short: "Water Test", late: 11, open: "test" },
  { key: "wc|bd", tank: "bd", kind: "wc", title: "30% Water Change", name: "30% Water Change", amt: "", sub: "Blue Dreams", tankShort: "Blue", kindLabel: "Water Change", short: "Water Change", late: 6 },
  { key: "dose|ar|eg", tank: "ar", kind: "dose", title: "Dose Easy Green · 5 ml", name: "Dose Easy Green", amt: "5 ml", sub: "Community Planted 75", tankShort: "CP7", kindLabel: "Dose", short: "Easy Green", late: 0 },
  { key: "gear|bd|f", tank: "bd", kind: "gear", title: "Clean Canister Filter", name: "Clean Canister Filter", amt: "", sub: "Blue Dreams", tankShort: "Blue", kindLabel: "Gear", short: "Canister Filter", late: 2 },
];
const TANKS = {
  ar: { id: "ar", name: "African River", short: "African", photo: true, wcDays: 0, lastWc: -5, nextWc: null, lastTest: -3, next: { kind: "test", what: "Water Test", date: 3 }, stock: { species: 4, count: 23 },
    tests: [{ name: "pH", v: "7.2", unit: "", range: "6.5–7.8", out: "" }, { name: "KH", v: "5", unit: "dKH", range: "3–8 dKH", out: "" }, { name: "Nitrate", v: "10", unit: "ppm", range: "≤ 20 ppm", out: "" }, { name: "Temp", v: "77", unit: "°F", range: "74–80°F", out: "" }], warn: [], insights: [], insightN: 0 },
  bd: { id: "bd", name: "Blue Dreams", short: "Blue", photo: true, wcDays: 7, lastWc: -13, nextWc: -6, lastTest: -2, next: null, stock: { species: 2, count: 31 },
    tests: [{ name: "pH", v: "8.4", unit: "", range: "6.5–7.8", out: "hi" }, { name: "Nitrate", v: "40", unit: "ppm", range: "≤ 20 ppm", out: "hi" }, { name: "Ammonia", v: "0", unit: "ppm", range: "≤ 0.25 ppm", out: "" }, { name: "Temp", v: "77", unit: "°F", range: "74–80°F", out: "" }, { name: "KH", v: "3", unit: "dKH", range: "3–8 dKH", out: "" }, { name: "GH", v: "8", unit: "dGH", range: "", out: null }],
    warn: [{ kind: "fall", text: "KH Falling" }, { kind: "swing", text: "pH Swung +1.2" }], insights: [{ title: "Nitrate Up About 3.1 ppm A Day", sub: "Over 20 ppm: A Water Change Brings It Down", titleShort: "Nitrate +3.1 ppm A Day", subShort: "Over 20 ppm: Change Water" }], insightN: 1 },
  du: { id: "du", name: "Dutch", short: "Dutch", wcDays: 7, lastWc: -2, nextWc: 5, lastTest: null, next: { kind: "wc", what: "Water Change", date: 5 }, stock: { species: 6, count: null }, tests: [], warn: [], insights: [], insightN: 0 },
};

const page_js = String.raw`
const C = { white: "#fff", muted: "#93AEB5", teal: "#6FD3C5", green: "#5FD39B", amber: "#F2B14C", red: "#FF8A7A", dim: "#7F9AA1", ink: "#0F1E26" };
const cv = document.createElement("canvas").getContext("2d");
const fits = (s, sp, w, med) => { cv.font = (med ? "500 " : "400 ") + sp + "px Inter"; return cv.measureText(String(s)).width <= w - 1; };
const width = (s, sp, med) => { cv.font = (med ? "500 " : "400 ") + sp + "px Inter"; return cv.measureText(String(s)).width; };
const pick = (sp, w, med, ...forms) => { let last = ""; for (const f of forms) { if (!f) continue; last = f; if (fits(f, sp, w, med)) return f; } return last; };
const sizeToFit = (s, big, small, w, med) => { for (let sp = big; sp > small; sp -= 1) if (fits(s, sp, w, med)) return sp; return small; };
const scale = (w, h, rw, rh) => Math.max(0.92, Math.min(1.3, Math.min(w / rw, h / rh)));
const svg = (n, color, size) => '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" style="flex:none"><path fill="' + color + '" fill-rule="evenodd" d="' + ICONS[n] + '"/></svg>';
const ago = (n) => (n <= 0 ? "Today" : n === 1 ? "Yesterday" : n + "d Ago");
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const when = (n) => (n === 1 ? "Tomorrow" : n < 7 ? DAY[(3 + n) % 7] : "Jan " + (n - 8));
// a text box: data-fit marks one line that must not be cut (data-cut: the tank name, which may ellipsize)
const T = (text, sp, color, opt = {}) => '<div class="t' + (opt.med ? " med" : "") + '" ' + (opt.cut ? "data-cut" : opt.two ? "data-two" : "data-fit") + ' style="font-size:' + sp + 'px;color:' + color + ';' + (opt.style || "") + '">' + text + "</div>";
// WidgetKit.wcFacts: the full words, and the drop icon form for a widget too narrow for them (never "WC")
const wcFact = (t) => {
  const two = (f, c) => ["Water Change " + f, c, "💧 " + f];
  if (t.wcDays !== 0 && t.nextWc != null) { const l = t.nextWc; if (l < 0) return two(-l + "d Late", -l >= 7 ? C.red : C.amber); if (l === 0) return two("Due Today", C.amber); return two(l === 1 ? "Tomorrow" : "In " + l + "d", C.muted); }
  if (t.lastWc != null) return two(-t.lastWc === 0 ? "Today" : ago(-t.lastWc), C.muted);
  return t.wcDays === 0 ? two("As Needed", C.muted) : ["No Water Change Yet", C.muted, "💧 None Yet"];
};
const head = (name, short, sub, subColor, s, inner) => {
  const nm = pick(16 * s, inner - 42, true, name, short);
  return '<div class="row"><div class="grow">' + T(nm, 16 * s, C.white, { med: true }) + T(sub, 12 * Math.min(s, 1.15), subColor) + '</div><div class="badge" style="width:34px;height:34px;margin-left:8px">' + svg("mark_white", "#fff", 21) + "</div></div>";
};

function nextUp(row, state, w, h, pro) {
  const late = row ? row.late : 0;
  const f = state === "caught" ? { icon: "task", kc: C.green, kind: "Caught Up", big: "✓", bc: C.green, tank: "Nothing Due", ts: "All Done", title: "All Caught Up", state: "Nothing Due Today", late: "" }
    : { icon: row.kind, kc: C.teal, kind: row.kindLabel, big: late > 0 ? late + "d" : "Today", bc: late >= 7 ? C.red : late > 0 ? C.amber : C.white, tank: row.sub, ts: row.tankShort, title: row.title, tshort: row.name, word: row.short, state: row.sub, late: late > 0 ? "· " + late + "d Late" : "· Due Today", lc: late >= 7 ? C.red : late > 0 ? C.amber : C.muted };
  if (w < 140) {
    const s = scale(w, h, 84, 96), room = w - 19, ks = 12 * s, ts = 11.5 * Math.min(s, 1.15);
    const ini = (f.ts || "").split(" ").map((x) => x[0]).join("");
    return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:8px 8px 8px 11px;justify-content:center">'
      + '<div class="row">' + svg(f.icon, f.kc, 16) + T(pick(ks, room - 21, true, f.kind, f.kind === "Caught Up" ? "Done" : f.kind), ks, f.kc, { med: true, two: true, style: "margin-left:5px" }) + "</div>"
      + T(f.big, sizeToFit(f.big, 30 * s, 14, room, true), f.bc, { med: true, style: "line-height:1.05;margin-top:1px" })
      + T(pick(ts, room, false, f.tank, f.ts, ini.length >= 2 ? ini : f.ts), ts, C.muted, { style: "margin-top:2px" }) + "</div>";
  }
  const s = scale(w, h, 180, 84), hasCheck = pro && state !== "caught", hasPill = !pro && state !== "caught";
  const room = w - 24 - 36 - 10 - (hasCheck ? 34 : 0);
  const title = pick(14.5 * s, room, true, f.title, f.tshort, f.word, f.kind), tsz = sizeToFit(title, 14.5 * s, 11.5, room, true);
  const lateW = f.late ? width(f.late, 12.5, true) + 4 : 0; let stt = f.late ? pick(12.5, room - lateW, false, f.state, f.ts) : f.state, lt = f.late;
  if (f.late && !fits(stt, 12.5, room - lateW, false)) { stt = ""; lt = f.late.replace(/^· /, ""); }
  const badge = state === "caught" ? '<div class="ibg" style="width:36px;height:36px;background:#1F4A3A">' + svg("task", C.green, 20) + "</div>" : '<div class="ibg" style="width:36px;height:36px">' + svg(f.icon, C.teal, 20) + "</div>";
  return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:8px 12px;flex-direction:row;align-items:center">' + badge
    + '<div class="grow" style="margin-left:10px">' + (h >= 64 ? '<div class="row">' + T(pick(11, room - (hasPill ? 40 : 0), true, state === "caught" ? "Next Up" : "Next Up · +2", "Next Up"), 11, C.teal, { med: true }) + (hasPill ? '<div class="pill" style="margin-left:6px;font-size:10px;padding:1px 7px">Pro</div>' : "") + "</div>" : "")
    + T(title, tsz, C.white, { med: true })
    + '<div class="shrinkrow">' + T(stt, 12.5, C.muted, { cut: true, style: "flex:0 1 auto" }) + (lt ? T(lt, 12.5, f.lc, { med: true, style: "flex:none;padding-left:" + (stt ? 4 : 0) + "px" }) : "") + "</div></div>"
    + (hasCheck ? '<div class="ring" style="width:26px;height:26px;margin-left:8px"></div>' : "") + "</div>";
}

function today(rows, w, h) {
  const wd = w - 30 - 52, cnt = '3 Due · 1 Done';
  const hd = fits("Wed, Dec 23 · " + cnt, 13, wd, false) ? ["Wed, Dec 23", cnt] : fits("Wed, Dec 23 · 3 Due", 13, wd, false) ? ["Wed, Dec 23", "3 Due"] : fits("Wed 23 · " + cnt, 13, wd, false) ? ["Wed 23", cnt] : ["Wed 23", "3 Due"];
  return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:14px 14px 12px 16px">'
    + '<div class="row"><div class="grow">' + T("Today", 20, C.white, { med: true }) + T(hd[0] + ' · <span style="color:' + C.teal + '">' + hd[1] + "</span>", 13, C.muted) + '</div><div class="badge" style="width:44px;height:44px">' + svg("mark_white", "#fff", 28) + "</div></div>"
    + '<div data-scroll style="margin-top:6px;overflow:hidden;flex:1">' + rows.map((r, i) => {
      const st = r.state || "";
      const sub = st === "done" ? T("Logged · Tap To Undo", 12.5, C.green) : st === "arm" ? T("Tap Again To Log", 12.5, C.amber)
        : '<div class="shrinkrow">' + T((r.amt ? r.amt + " · " : "") + r.sub, 12.5, C.muted, { cut: true, style: "flex:0 1 auto" }) + (r.late > 0 ? T("· " + r.late + "d Late", 12, r.late >= 7 ? C.red : C.amber, { med: true, style: "flex:none;margin-left:4px" }) : "") + "</div>";
      return '<div class="row" style="min-height:56px;padding:6px 0"><div class="ibg" style="width:34px;height:34px">' + svg(r.kind, C.teal, 20) + '</div><div class="grow" style="margin-left:12px">'
        + T(r.name, 15, st === "done" ? C.dim : C.white, { med: true, two: true }) + sub + '</div><div class="ring ' + st + '" style="width:28px;height:28px;margin-left:10px">' + (st === "done" ? "✓" : "") + "</div></div>" + (i < rows.length - 1 ? '<div class="div" style="margin-left:46px"></div>' : "");
    }).join("") + "</div></div>";
}

function tank(t, rows, w, h, pro) {
  // with the tank's photo: 4x2 and wider puts it on the left, smaller sizes put it behind under a dark gradient
  const wide = t.photo && w >= 250, behind = t.photo && !wide, col = w - 32;
  const inner = wide ? col * 0.58 - 2 : w - 26, s = scale(Math.round(inner + 26), h, 170, 170), s2 = Math.min(s, 1.15);
  const [factFull, fc, factIcon] = wcFact(t), fact = pick(12 * s2, inner - 42, false, factFull, factIcon);
  const calm = rows.length === 0, cs = 11.5 * s2;
  const bad = t.tests.filter((x) => x.out === "hi" || x.out === "lo"), good = t.tests.filter((x) => x.out === "");
  const pills = [...bad.map((x) => [x.name + " " + x.v + (x.out === "hi" ? " ↑" : " ↓"), "bad"]), ...(calm ? good.map((x) => [x.name + " " + x.v, "ok"]) : bad.length || !good.length ? [] : [["✓ Tests In Range", "ok"]])];
  let used = 0, shownBad = 0, html = "";
  for (const [txt, k] of pills) {
    const pw = width(txt, cs, true) + 21, badLeft = bad.length - shownBad - (k === "bad" ? 1 : 0), plus = badLeft > 0 ? width("+" + badLeft, cs, true) + 21 : 0;
    if (used + pw + plus > inner) break;
    html += '<span class="chip ' + k + '" style="font-size:' + cs + 'px" data-fit>' + txt + "</span>"; used += pw; if (k === "bad") shownBad++;
  }
  if (bad.length - shownBad > 0) html += '<span class="chip bad" style="font-size:' + cs + 'px" data-fit>+' + (bad.length - shownBad) + "</span>";
  const chips = html ? '<div class="row" style="margin-top:8px">' + html + "</div>" : "";
  const st = t.stock, sp = st.species + " Species";
  const stockText = st.species ? pick(12 * s2, inner - 21, false, st.count != null ? st.count + " Livestock · " + sp : sp, st.count != null ? st.count + " Livestock" : sp, sp) : "";
  const stock = stockText ? '<div class="row" style="margin-top:6px">' + svg("mark", C.teal, 15) + T(stockText, 12 * s2, C.muted, { style: "margin-left:6px" }) + "</div>" : "";
  let body = "";
  if (calm) {
    const nx = t.next, day = nx ? when(nx.date) : "", inn = nx && nx.date > 1 ? " · In " + nx.date + "d" : "";
    body = '<div style="flex:1;display:flex;flex-direction:column;justify-content:center">'
      + '<div class="row"><div class="ibg" style="width:18px;height:18px;background:#1F4A3A;color:' + C.green + ';font-size:11px">✓</div>' + T(pick(12.5 * s2, inner - 25, true, "Nothing Due Today", "Nothing Due", "All Done"), 12.5 * s2, C.green, { med: true, style: "margin-left:7px" }) + "</div>"
      + (nx ? '<div class="row card" style="margin-top:8px"><div class="ibg" style="width:30px;height:30px">' + svg(nx.kind, C.teal, 17) + '</div><div class="grow" style="margin-left:10px">' + T(nx.what, 14 * Math.min(s, 1.2), C.white, { med: true, two: true }) + T(pick(12 * s2, inner - 58, false, "Next · " + day + inn, "Next · " + day, day), 12 * s2, C.teal) + "</div></div>" : "")
      + "</div>";
    const need = 22 + 38 * s + (chips ? 28 : 0) + 22 + (nx ? 60 * s : 0) + 22;
    body += need <= h ? stock : "";
  } else {
    const rowH = 41 * s2, room = h - 22 - 38 * s - (chips ? 28 : 0) - (!pro ? 20 : 0);
    let fit = Math.max(1, Math.floor(room / rowH)); if (rows.length > fit && pro) fit = Math.max(1, Math.floor((room - 20) / rowH));
    const n = Math.min(fit, rows.length), ts = 13 * s2, icons = inner >= 140, rr = inner - (icons ? 34 : 0) - (pro ? 28 : 0);
    body = '<div style="flex:1;margin-top:3px;overflow:hidden">' + rows.slice(0, n).map((r, i) => {
      const title = pick(ts, rr, true, r.title, r.name, r.short), tail = r.late > 0 ? r.late + "d Late" : r.open ? "Tap To Open" : "Due Today";
      return '<div class="row" style="min-height:40px">' + (icons ? '<div class="ibg" style="width:25px;height:25px">' + svg(r.kind, C.teal, 15) + '</div>' : "") + '<div class="grow" style="margin-left:' + (icons ? 9 : 0) + 'px">' + T(title, sizeToFit(title, ts, 11, rr, true), C.white, { med: true }) + T(tail, 11.5, r.late >= 7 ? C.red : r.late > 0 ? C.amber : C.muted) + "</div>" + (pro ? '<div class="ring" style="width:22px;height:22px;margin-left:6px"></div>' : "") + "</div>" + (i < n - 1 ? '<div class="div" style="margin-left:34px"></div>' : "");
    }).join("") + "</div>";
    const fs = 11.5 * s2;
    body += !pro ? T(pick(fs, inner, false, "Log These From Here With Siphon Pro", "Log From Here With Siphon Pro", "Log With Siphon Pro", "Siphon Pro"), fs, C.amber, { style: "margin-top:4px" }) : rows.length > n ? T(pick(fs, inner, false, "+" + (rows.length - n) + " More · Open Siphon", "+" + (rows.length - n) + " More"), fs, C.muted, { style: "margin-top:4px" }) : room - n * rowH >= 22 ? stock : "";
  }
  const content = head(t.name, t.short, fact, fc, s, inner) + chips + body;
  if (wide) return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:10px;flex-direction:row"><div style="flex:none;width:' + col * 0.42 + 'px;border-radius:14px;background:url(' + PHOTO + ') center/cover"></div><div style="flex:none;width:' + (col * 0.58) + 'px;margin-left:12px;padding:2px 2px 0 0;display:flex;flex-direction:column;overflow:hidden">' + content + "</div></div>";
  if (behind) return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:12px 12px 10px 14px;background:linear-gradient(180deg,rgba(11,23,29,.70),rgba(11,23,29,.45) 50%,rgba(11,23,29,.95)),url(' + PHOTO + ') center/cover">' + content + "</div>";
  return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:12px 12px 10px 14px">' + content + "</div>";
}

function water(t, rows, w, h, pro) {
  if (h < 120) return waterStrip(t, rows, w, h);
  const s = scale(w, h, 180, 170), s2 = Math.min(s, 1.15), inner = w - 26;
  const due = rows.some((r) => r.kind === "test") ? " · Test Due" : "";
  const sub = t.lastTest == null ? (due ? "Test Due" : "No Tests Yet") : pick(12 * s2, inner - 42, false, "Tested Dec " + (23 + t.lastTest) + " · " + ago(-t.lastTest) + due, "Tested " + ago(-t.lastTest) + due, due ? "Test Due · " + ago(-t.lastTest) : "Tested " + ago(-t.lastTest), due ? "Test Due" : ago(-t.lastTest));
  const subH = sub.replace("Test Due", '<span style="color:' + C.amber + '">Test Due</span>');
  let body = "";
  if (!t.tests.length) {
    body = '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center"><div class="ibg" style="width:38px;height:38px">' + svg("test", C.teal, 21) + "</div>"
      + T("No Tests Yet", 15 * s2, C.white, { med: true, style: "margin-top:7px" }) + '<div class="btn" data-fit style="font-size:' + 13 * s2 + 'px">' + pick(13 * s2, inner - 32, true, "Log First Test", "Log A Test", "Log Test") + "</div></div>";
  } else {
    const vals = [...t.tests.filter((x) => x.out === "hi" || x.out === "lo"), ...t.tests.filter((x) => !(x.out === "hi" || x.out === "lo"))];
    const cols = w >= 340 ? 5 : w >= 300 ? 4 : w >= 200 ? 3 : 2, avail = Math.round(h - 22 - 38 * s - 11 - 19), warnN = t.warn.length;
    const minWarn = warnN > 0 ? 1 : 0, rowFull = Math.round(64 * s2), rowSmall = Math.round(50 * s2), needRows = Math.ceil(vals.length / cols);
    const compact = avail - minWarn * 22 < rowFull || (needRows * rowFull > avail - minWarn * 22 && needRows * rowSmall <= avail - minWarn * 22);
    const rowH = compact ? rowSmall : rowFull;
    const gridRows = Math.max(1, Math.min(needRows, Math.floor((avail - minWarn * 22) / rowH)));
    const warnShown = Math.min(warnN, Math.min(3, Math.max(minWarn, Math.floor((avail - gridRows * rowH) / 22))));
    const cells = Math.min(vals.length, gridRows * cols), room = (inner + 6) / cols - 21;
    let grid = "";
    for (let r = 0; r < gridRows; r++) {
      grid += '<div class="row">';
      for (let c = 0; c < cols; c++) {
        const x = vals[r * cols + c];
        if (r * cols + c >= cells || !x) { grid += '<div class="cell" style="visibility:hidden"></div>'; continue; }
        const bad = x.out === "hi" || x.out === "lo", unit = x.unit && (x.unit[0] === "°" || !x.range) ? x.unit : "";
        const vtxt = x.v + unit + (bad ? (x.out === "hi" ? " ↑" : " ↓") : "");
        grid += '<div class="cell' + (bad ? " bad" : "") + '">' + T(x.name, sizeToFit(x.name, 10.5 * s2, 8.5, room, false), C.muted) + T(x.v + (unit ? '<span style="font-size:.62em;color:' + C.muted + '">' + unit + "</span>" : "") + (bad ? (x.out === "hi" ? " ↑" : " ↓") : ""), sizeToFit(vtxt, 17 * s, 12, room, true), x.out == null ? C.white : bad ? C.red : C.green, { med: true })
          + (compact ? "" : T(pick(10 * s2, room, false, x.range || "No Target", (x.range || "").replace(/ /g, ""), x.unit ? (x.range || "").replace(x.unit, "").replace(/ /g, "") : ""), 10 * s2, C.dim)) + "</div>";
      }
      grid += "</div>";
    }
    let used = gridRows * rowH + warnShown * 22, notes = "";
    for (const x of t.warn.slice(0, warnShown)) notes += '<div class="row" style="padding:3px 0">' + svg(x.kind, C.amber, 15) + T(x.text, 12.5, C.amber, { med: true, style: "margin-left:7px" }) + "</div>";
    let insShown = 0, footGone = false;
    if (pro) for (const x of t.insights) {
      const two = used + 38 <= avail, one = !two && insShown === 0 && used + 22 <= avail + 19; if (!two && !one) break;
      const ti = pick(12.5, inner - 22, true, x.title, x.titleShort); if (!fits(ti, 10, inner - 22, true)) break;
      notes += '<div class="row" style="padding:3px 0">' + svg("bulb", C.teal, 15) + '<div class="grow" style="margin-left:7px">' + T(ti, sizeToFit(ti, 12.5, 10, inner - 22, true), C.white, { med: true }) + (two ? T(pick(11, inner - 22, false, x.sub, x.subShort), 11, C.muted) : "") + "</div></div>";
      used += two ? 38 : 22; insShown++; if (one && used > avail) footGone = true;
    }
    const fs = 11.5 * s2, hidden = vals.length - cells, hiddenNotes = warnN - warnShown + (pro ? t.insights.length - insShown : 0);
    let foot;
    if (footGone) foot = "";
    else if (!pro) foot = t.insightN ? pick(fs, inner, false, t.insightN + " Water Insight" + (t.insightN > 1 ? "s" : "") + " With Siphon Pro", t.insightN + " Insight" + (t.insightN > 1 ? "s" : "") + " With Siphon Pro", "Insights: Siphon Pro") : pick(fs, inner, false, "Water Insights With Siphon Pro", "Insights With Siphon Pro", "Siphon Pro");
    else if (hidden > 0 || hiddenNotes > 0) { const more = hidden > 0 ? "+" + hidden + " More Value" + (hidden > 1 ? "s" : "") : "+" + hiddenNotes + " More"; foot = pick(fs, inner, false, more + " · Open Siphon", more, "+" + (hidden || hiddenNotes)); }
    else foot = used > avail ? "" : "Log A Test ›";
    body = '<div style="margin:7px -3px 0">' + grid + '</div><div style="margin-top:4px">' + notes + '</div><div style="flex:1"></div>' + (foot ? T(foot, fs, pro ? C.muted : C.amber, { style: "margin-top:4px" }) : "");
  }
  return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:12px 12px 10px 14px">' + head(t.name, t.short, subH, C.muted, s, inner) + body + "</div>";
}

function waterStrip(t, rows, w, h) {
  const inner = w - 23, due = rows.some((r) => r.kind === "test");
  const vals = [...t.tests.filter((x) => x.out === "hi" || x.out === "lo"), ...t.tests.filter((x) => !(x.out === "hi" || x.out === "lo"))];
  const nm = pick(14, inner * 0.5, true, t.name, t.short), tested = t.lastTest == null ? "No Tests Yet" : "Tested " + ago(-t.lastTest);
  const alert = due ? "Test Due" : t.warn.length === 1 ? t.warn[0].text : t.warn.length > 1 ? t.warn.length + " Warnings" : "";
  const sub = pick(12, inner - 30 - width(nm, 14, true), false, alert ? tested + " · " + alert : tested, alert || tested, t.lastTest == null ? "" : ago(-t.lastTest));
  let body;
  if (!vals.length) body = '<div class="row" style="margin-top:6px"><div class="btn" data-fit style="margin-top:0;font-size:13px">' + pick(13, inner, true, "Log First Test", "Log A Test") + "</div></div>";
  else {
    const cols = Math.min(vals.length, Math.max(2, Math.min(6, Math.floor((inner + 6) / 68)))), room = (inner + 6) / cols - 21;
    body = '<div class="row" style="margin:3px -3px 0">' + vals.slice(0, cols).map((x) => {
      const bad = x.out === "hi" || x.out === "lo", unit = x.unit && (x.unit[0] === "°" || !x.range) ? x.unit : "", vtxt = x.v + unit + (bad ? " ↑" : "");
      return '<div class="cell' + (bad ? " bad" : "") + '">' + T(x.name, sizeToFit(x.name, 10.5, 8.5, room, false), C.muted) + T(x.v + (unit ? '<span style="font-size:.62em;color:' + C.muted + '">' + unit + "</span>" : "") + (bad ? (x.out === "hi" ? " ↑" : " ↓") : ""), sizeToFit(vtxt, 17, 12, room, true), x.out == null ? C.white : bad ? C.red : C.green, { med: true }) + "</div>";
    }).join("") + "</div>";
  }
  return '<div class="w" style="width:' + w + "px;height:" + h + 'px;padding:8px 10px 7px 13px;justify-content:center"><div class="row">' + svg("mark", C.teal, 16) + T(nm, 14, C.white, { med: true, style: "margin-left:6px" })
    + T(alert ? sub.replace(alert, '<span style="color:' + C.amber + '">' + alert + "</span>") : sub, 12, C.muted, { style: "margin-left:8px" }) + "</div>" + body + "</div>";
}

// any line marked data-fit that is wider than its box (or a two-line text over two lines) is reported, and any widget
// whose content runs past its bottom edge
function check() {
  const bad = [];
  const name = (el) => { const n = el.closest("[data-name]"); return n ? n.dataset.name : "?"; };
  for (const el of document.querySelectorAll("[data-fit],[data-two]")) {
    const two = el.hasAttribute("data-two");
    const over = two ? el.scrollHeight > el.clientHeight + 1 : el.scrollWidth > el.clientWidth + 1;
    if (over) bad.push(name(el) + ": cut \"" + el.textContent + "\"");
  }
  for (const w of document.querySelectorAll(".w")) {
    const box = w.getBoundingClientRect();
    for (const el of w.querySelectorAll(".t, .chip, .btn")) { if (el.closest("[data-scroll]")) continue; const r = el.getBoundingClientRect(); if (r.height && (r.bottom > box.bottom - 4 || r.right > box.right - 4)) bad.push(name(w) + ": outside the card \"" + el.textContent + "\""); }
  }
  return bad;
}
`;

const css = `
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: Inter, Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
.w > * { flex-shrink: 0; } /* Android's LinearLayout never squeezes a line: content that doesn't fit runs past the edge (the check catches it) */
.w { background: rgba(15,30,38,.92); border-radius: 22px; color: #fff; overflow: hidden; display: flex; flex-direction: column; flex: none; }
.t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.25; }
[data-two] { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.med { font-weight: 500; }
.row { display: flex; align-items: center; }
.shrinkrow { display: flex; align-items: baseline; max-width: 100%; }
.grow { flex: 1; min-width: 0; }
.badge { border-radius: 50%; background: linear-gradient(135deg, #5FE0D0, #127A84); display: flex; align-items: center; justify-content: center; flex: none; }
.ibg { border-radius: 50%; background: #1E3D47; display: flex; align-items: center; justify-content: center; flex: none; }
.ring { border-radius: 50%; border: 2px solid #5FA8A0; flex: none; display: flex; align-items: center; justify-content: center; font-size: 14px; color: #fff; }
.ring.done { background: #3DBE85; border: none; } .ring.arm { background: #E9A23B; border: none; }
.div { height: 1px; background: rgba(255,255,255,.10); }
.chip { border-radius: 99px; padding: 3px 8px; font-weight: 500; margin-right: 5px; white-space: nowrap; overflow: hidden; }
.chip.bad { background: rgba(255,138,122,.2); color: #FF8A7A; } .chip.ok { background: rgba(61,190,133,.15); color: #5FD39B; }
.pill { border-radius: 99px; padding: 4px 9px; font-size: 11.5px; font-weight: 500; color: #F2B14C; background: rgba(242,177,76,.12); border: 1px solid rgba(242,177,76,.6); flex: none; }
.btn { margin-top: 9px; border-radius: 99px; padding: 7px 16px; background: #6FD3C5; color: #0F1E26; font-weight: 500; white-space: nowrap; overflow: hidden; max-width: 100%; }
.card { background: rgba(255,255,255,.08); border-radius: 12px; padding: 8px 9px; }
.cell { flex: 1; margin: 3px; border-radius: 12px; background: rgba(255,255,255,.08); padding: 5px 6px 6px 9px; min-width: 0; }
.cell.bad { background: rgba(255,138,122,.12); border: 1px solid rgba(255,138,122,.4); }
.stage { display: flex; flex-wrap: wrap; gap: 16px; padding: 18px; align-items: flex-start; }
.light { background: linear-gradient(135deg,#f6efe2,#cfe3ea); } .dark { background: linear-gradient(135deg,#0b0f14,#283a2e); }
h3 { font: 600 14px Inter; width: 100%; color: #345; } .dark h3 { color: #9ab; }
.lbl { font: 500 11px Inter; color: #456; margin: 0 0 5px 4px; } .dark .lbl { color: #9ab; }
`;

(async () => {
  const sheet = process.argv.includes("--sheet") ? process.argv[process.argv.indexOf("--sheet") + 1] : null;
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: sheet ? 1.5 : 3, viewport: { width: 1500, height: 900 } });
  await page.setContent(`<style>${css}</style><div id="root"></div>`);
  await page.evaluate(([icons, photo, js]) => { window.ICONS = icons; window.PHOTO = photo; (0, eval)(js); }, [ICONS, PHOTO, page_js]);
  await page.evaluate(() => document.fonts.ready);
  const data = { ROWS, TANKS };
  // the picker previews: each widget at its default size on a 4-column Samsung grid
  const previews = await page.evaluate(({ ROWS, TANKS }) => ({
    today: today([{ ...ROWS[1] }, { ...ROWS[2], state: "arm" }, { ...ROWS[3], state: "done" }], 372, 196),
    nextup: nextUp(ROWS[0], "due", 180, 96, true),
    tank: tank(TANKS.ar, [], 372, 196, true),
    water: water(TANKS.bd, [], 372, 96, true),
  }), data);
  const out = path.join(RES, "drawable-nodpi");
  fs.mkdirSync(out, { recursive: true });
  for (const [id, html] of Object.entries(previews)) {
    await page.evaluate((h) => { document.getElementById("root").innerHTML = '<div class="stage" style="background:transparent"><div id="pv">' + h + "</div></div>"; }, html);
    await page.locator("#pv > .w").screenshot({ path: path.join(out, `widget_preview_${id}.png`), omitBackground: true });
    console.log(`wrote widget_preview_${id}.png`);
  }
  if (sheet) {
    // every widget at every size it allows, per grid, on a light and a dark wallpaper
    const SIZES = {
      "Today": [["3x2", "min"], ["4x2", "default"], ["4x3", "taller"]],
      "Next Up": [["1x1", "short form"], ["2x1", "default"], ["2x1", "Free"]],
      "Tank": [["4x2", "default, photo"], ["4x2", "no photo"], ["2x2", "photo behind"], ["2x2", "nothing due"], ["4x3", "taller"]],
      "Water": [["4x1", "default strip"], ["4x1", "no tests"], ["4x2", "warnings + insight"], ["2x2", "tiles"], ["2x2", "Free"]],
    };
    let problems = [];
    const shots = [];
    for (const [g, sz] of Object.entries(GRIDS)) {
      problems = problems.concat(await page.evaluate(({ ROWS, TANKS, g, sz, SIZES }) => {
        const draw = (kind, cell, note) => {
          const [w, h] = sz[cell];
          if (kind === "Today") return today(ROWS.slice(1).concat([{ ...ROWS[0], name: "Water Test" }]), w, h);
          if (kind === "Next Up") return note === "Free" ? nextUp(ROWS[2], "due", w, h, false) : nextUp(ROWS[0], "due", w, h, true);
          if (kind === "Tank") return note === "no photo" ? tank({ ...TANKS.bd, photo: false }, [ROWS[1], ROWS[3]], w, h, true) : note === "nothing due" ? tank(TANKS.ar, [], w, h, true) : tank(TANKS.bd, [ROWS[1], ROWS[3]], w, h, true);
          if (note === "no tests") return water(TANKS.du, [], w, h, true);
          return water(TANKS.bd, [ROWS[0]], w, h, note !== "Free");
        };
        let html = "";
        for (const bg of ["light", "dark"]) {
          html += '<div class="stage ' + bg + '"><h3>' + g + " · " + bg + " wallpaper</h3>";
          for (const [kind, list] of Object.entries(SIZES)) for (const [cell, note] of list) html += '<div data-name="' + g + " · " + kind + " " + cell + " (" + note + ')"><div class="lbl">' + kind + " " + cell + " · " + note + "</div>" + draw(kind, cell, note) + "</div>";
          html += "</div>";
        }
        document.getElementById("root").innerHTML = html;
        return check();
      }, { ...data, g, sz, SIZES }));
      const file = sheet.replace(/\.png$/, "") + "-" + g.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".png";
      await page.screenshot({ path: file, fullPage: true });
      shots.push(file);
    }
    console.log("wrote " + shots.join(", "));
    if (problems.length) { console.log("TEXT THAT DOESN'T FIT:\n" + [...new Set(problems)].join("\n")); process.exitCode = 1; }
    else console.log("every line fits whole at every size");
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
