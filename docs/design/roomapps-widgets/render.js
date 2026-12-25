// Corkbark and Leaflitter "Due Today" home screen widgets, drawn in Chromium the way the Android side lays them out
// (ReptileWidget.java / IsoWidget.java and their res/layout XML: the same paddings, text sizes, colors, row heights,
// one-line rows from 250 dp wide when under 300 dp tall, no icon under 170 dp, rows that fit = (height - 86) / row height, "+N More"), at Pixel and Samsung grid sizes.
//   node docs/design/roomapps-widgets/render.js          -> before/ and after/ sheets here, and the widget pickers'
//                                                           preview PNGs (res/drawable-nodpi) for both apps
// "before" draws the layouts as they were on main (bc4e83d). The emulator can't host widgets in this container (no KVM);
// CI's reptile-emulator run screenshots the real Corkbark widget in scripts/emulator/widget-host.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "..", "..");
const OUT = __dirname;
const icon = (f) => "data:image/png;base64," + fs.readFileSync(path.join(ROOT, f)).toString("base64");
const ICON = { reptile: icon("docs/design/icons/corkbark-1024.png"), isopod: icon("docs/design/icons/leaflitter-1024.png") };
// home screen cell sizes in dp, portrait (as the launchers report them; the same table as app/scripts/widget-previews.js)
const GRIDS = {
  "Pixel 4x5": { "2x2": [192, 232], "4x2": [396, 232], "4x4": [396, 476] },
  "Samsung 5x5": { "2x2": [152, 180], "4x2": [316, 180], "4x4": [316, 364] },
};
const THEME = {
  reptile: { bg: "#06140a", edge: "rgba(240,163,68,.30)", accent: "#f0a344", text: "#F3ECE4", muted: "#94A898", ok: "#93B46C", serif: false,
    state: { late: "#DC664D", due: "#E8A640", soon: "#C4CFC6", ok: "#93B46C" } },
  isopod: { bg: "#140b06", edge: "rgba(185,234,160,.30)", accent: "#b9eaa0", text: "#EFE6D0", muted: "#B3AB94", ok: "#b9eaa0", serif: true,
    state: { late: "#EE8D6E", due: "#E3A857" } },
};

// the data each app sends (rmodel.widgetData / isoapp widgetJson), for Stephen's kind of collection
const REPTILE_ROWS = [
  ["Bowser", "Feed 3 Days Late", "late"], ["Duchess", "Feed 1 Day Late", "late"], ["Pip", "Feed Due Today", "due"], ["Ember", "Feed Due Today", "due"],
  ["Ziggy", "Mist Enclosure", "due"], ["Tar", "Feed Due Today", "due"], ["Azul", "Feed Due Today", "due"], ["Kiwi", "Replace UVB Bulb", "due"],
  ["Sunny", "Feed Sat", "ok"], ["Jade", "Feed Mon", "ok"],
];
const ISO_ROWS = [
  ["Dairy Cow (Line B) #3", "Misting, Protein", 4], ["Rubber Ducky", "Misting", 2], ["Powder Orange", "Misting, Calcium", 0], ["Zebra #1", "Protein", 0],
  ["Magic Potion", "Misting", 0], ["Dairy Cow (Line B) #4", "Top-Up", 0], ["White Springtails", "Misting", 0], ["Orange Vigor", "Calcium", 0],
  ["Spanish Orange", "Misting", 0], ["Cubaris Murina", "Protein", 0],
];
const STATES = {
  reptile: {
    busy: { title: "8 Due Today", sub: "Thu, Dec 24 · 2 Late", rows: REPTILE_ROWS.map(([n, t, s]) => ({ n, t, c: THEME.reptile.state[s] })), stamp: "Updated 9:41 AM" },
    caught: { title: "Nothing Due Today", sub: "Thu, Dec 24", rows: [{ n: "Sunny", t: "Feed Sat", c: THEME.reptile.ok }, { n: "Jade", t: "Feed Mon", c: THEME.reptile.ok }, { n: "Pip", t: "Feed Dec 31", c: THEME.reptile.ok }], stamp: "Updated 9:41 AM" },
    empty: { title: "Nothing Due Today", sub: "Thu, Dec 24", rows: [], eT: "Add Your First Animal", eS: "Tap to open Corkbark." },
    load: { title: "Due Today", sub: "Thu, Dec 24", rows: [], eT: "Open Corkbark To Load", eS: "Feeds and care due today show here." },
  },
  isopod: {
    busy: { title: "Due Today", sub: "12 Of 40 Colonies", rows: ISO_ROWS.map(([n, w, l]) => ({ n, t: w + (l ? ` · ${l}d Late` : ""), tn: w, c: l ? THEME.isopod.state.late : THEME.isopod.state.due })), count: 12, stamp: "Updated 9:41 AM" },
    caught: { title: "Due Today", sub: "40 Colonies", rows: [], eT: "Every Colony Is Tended", eS: "Nothing needs care today." },
    empty: { title: "Due Today", sub: "No Colonies Yet", rows: [], eT: "Add Your First Colony", eS: "Open Leaflitter to add one." },
    load: { title: "Due Today", sub: "", rows: [], eT: "Open Leaflitter To Load", eS: "Misting, protein and top-ups due today show here." },
  },
};
// Free and Pro draw the same widget (neither app gates it); "free" is the free tier's 5 animals / 3 colonies
STATES.reptile.free = { ...STATES.reptile.busy, title: "3 Due Today", sub: "Thu, Dec 24 · 1 Late", rows: STATES.reptile.busy.rows.slice(1, 4).concat([{ n: "Sunny", t: "Feed Sat", c: THEME.reptile.ok }]) };
STATES.isopod.free = { ...STATES.isopod.busy, sub: "2 Of 3 Colonies", rows: STATES.isopod.busy.rows.slice(1, 3), count: 2 };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
// the new layout (widget_reptile*.xml / iso_widget*.xml)
function after(app, st, w, h) {
  const T = THEME[app], narrow = w < 250, wide = !narrow && h < 300, rowH = wide ? 26 : 42, slots = Math.max(1, Math.min(8, Math.floor((h - 86) / rowH)));
  const shown = st.rows.slice(0, slots).map((r) => (narrow && r.tn ? { ...r, t: r.tn } : r)), total = Math.max(st.rows.length, st.count || 0), more = total - shown.length;
  // ReptileWidget: under 250 dp the title is "Due Today" and the count goes on the line under it
  let title = st.title, sub = st.sub;
  if (app === "reptile" && narrow) { const m = /^(\d+ Due) Today$/.exec(st.title), cnt = m ? m[1] : /^Nothing/.test(st.title) ? "Nothing Due" : ""; title = "Due Today"; if (cnt) sub = cnt + (/ · \d+ Late$/.exec(st.sub) || [""])[0]; }
  const stamp = narrow && more > 0 ? "" : st.stamp;
  const name = (r) => `<div class="nm" style="color:${T.text}">${esc(r.n)}</div>`;
  const rows = shown.map((r) => wide
    ? `<div class="row w"><span class="dot" style="color:${r.c}">●</span>${name(r)}<div class="tk w" style="color:${r.c}">${esc(r.t)}</div></div>`
    : `<div class="row"><span class="dot" style="color:${r.c}">●</span><div class="col">${name(r)}<div class="tk" style="color:${r.c}">${esc(r.t)}</div></div></div>`).join("");
  const msg = shown.length ? "" : `<div class="et" style="color:${T.ok}">${esc(st.eT)}</div>${st.eS ? `<div class="es" style="color:${T.muted}">${esc(st.eS)}</div>` : ""}`;
  const foot = shown.length && (more > 0 || stamp) ? `<div class="foot"><span style="color:${T.accent}">${more > 0 ? `+${more} More` : ""}</span><span style="color:${T.muted}">${esc(stamp || "")}</span></div>` : "";
  return `<div class="wg" style="width:${w}px;height:${h}px;background:${T.bg};border-color:${T.edge}">
    <div class="hd"><div class="hl"><div class="ti ${T.serif ? "serif" : ""}" style="color:${T.accent}">${esc(title)}</div>${sub ? `<div class="sb" style="color:${T.muted}">${esc(sub)}</div>` : ""}</div>${w < 170 ? "" : `<img class="ic" src="${ICON[app]}">`}</div>
    <div class="bd" style="justify-content:${shown.length ? "flex-start" : "center"}">${rows}${msg}</div>${foot}</div>`;
}
// the layouts on main before this pass: Corkbark one line per row ("● Name · Task"), up to 5, clipped by the box;
// Leaflitter the old surface color, title, sub and up to 5 "name — what" rows
function before(app, st, w, h) {
  if (app === "reptile") {
    const rows = st.rows.length ? st.rows.slice(0, 5).map((r, i) => i === 4 && st.rows.length > 5 ? `<div class="ob" style="color:#94A898">+${st.rows.length - 4} More</div>` : `<div class="ob" style="color:#F3ECE4"><span style="color:${r.c}">● </span><b>${esc(r.n)}</b> · <span style="color:${r.c}">${esc(r.t)}</span></div>`).join("") : `<div class="ob" style="color:#94A898;white-space:normal">${esc(st.eT === "Add Your First Animal" ? "Add Your First Animal" : st.eT)}</div>`;
    return `<div class="wg old" style="width:${w}px;height:${h}px;background:#06140a;border-color:#1E3325;padding:12px 12px 10px 14px"><div class="ti" style="color:#f0a344;font-size:16px">${esc(st.title)}</div><div style="flex:1;overflow:hidden;margin-top:6px">${rows}</div>${st.stamp && st.rows.length ? `<div style="color:#7F8F83;font-size:11px">${st.stamp}</div>` : ""}</div>`;
  }
  const rows = st.rows.slice(0, 5).map((r) => `<div class="ob" style="color:#EFE6D0;margin-top:3px">${esc(r.n)}<span style="color:rgba(239,230,208,.7)"> — ${esc(r.t.replace(/ · \d+d Late/, ""))}</span></div>`).join("");
  const sub = st.sub === "All Caught Up" ? "All Caught Up 🌿" : st.sub;
  return `<div class="wg old" style="width:${w}px;height:${h}px;background:#22160D;border-color:rgba(185,234,160,.2);padding:14px"><div class="ti" style="color:#b9eaa0;font-weight:700;font-size:16px">${esc(st.title)}</div>${sub ? `<div class="ob" style="color:rgba(239,230,208,.7);font-size:12px;margin-bottom:4px">${esc(sub)}</div>` : ""}<div style="flex:1;overflow:hidden">${rows || `<div style="color:#EFE6D0;font-size:13px;margin-top:6px">${esc(st.eS || "")}</div>`}</div></div>`;
}
const CSS = `body{margin:0;background:#2a3036;font-family:Inter,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.sheet{padding:24px;display:flex;flex-direction:column;gap:22px}.band{display:flex;flex-wrap:wrap;gap:22px;align-items:flex-start}
.cap{color:#cfd6dc;font-size:13px;margin:0 0 8px}.wall{padding:16px;border-radius:18px}.dark{background:linear-gradient(160deg,#1d2a33,#0b1014)}.light{background:linear-gradient(160deg,#cfe0d8,#8fb3c4)}
.wg{box-sizing:border-box;border:1px solid;border-radius:20px;display:flex;flex-direction:column;padding:12px 12px 10px 14px;overflow:hidden}
.hd{display:flex;align-items:center}.hl{flex:1;min-width:0}.ti{font-size:17px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:23px}
.ti.serif{font-family:"Noto Serif",Georgia,serif;font-weight:700}.sb{font-size:12px;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ic{width:34px;height:34px;margin-left:8px;border-radius:9px}.bd{flex:1;margin-top:6px;overflow:hidden;display:flex;flex-direction:column}
.row{display:flex;align-items:flex-start;padding:3px 0}.row.w{align-items:center}.dot{width:16px;flex:none;font-size:11px;padding-top:2px;line-height:16px}
.col{flex:1;min-width:0}.nm{font-size:14px;font-weight:500;line-height:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
.tk{font-size:12px;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tk.w{font-size:13px;margin-left:8px;flex:none;max-width:55%}
.et{font-size:15px;font-weight:500;margin-top:6px;line-height:20px}.es{font-size:12px;margin-top:2px;line-height:16px}
.foot{display:flex;white-space:nowrap;font-size:12px;line-height:16px;font-weight:500}.foot span:first-child{flex:1}.foot span:last-child{font-size:11px;font-weight:400}
.ob{font-size:13px;line-height:19px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:3px 0}`;

function sheet(fn, app, grid) {
  const g = GRIDS[grid], bands = [];
  for (const [state, label] of [["busy", "A busy day"], ["free", "Free tier"], ["caught", "All caught up"], ["empty", "No animals yet"], ["load", "Never opened"]]) {
    const st = STATES[app][state];
    bands.push(`<div><p class="cap">${label} · ${grid}</p><div class="band">${Object.entries(g).map(([sz, [w, h]], i) => `<div><p class="cap">${sz} (${w}×${h} dp)</p><div class="wall ${i === 1 ? "light" : "dark"}">${fn(app, st, w, h)}</div></div>`).join("")}</div></div>`);
  }
  return `<html><head><style>${CSS}</style></head><body><div class="sheet">${bands.join("")}</div></body></html>`;
}

// every line must fit whole (ellipsis only on names, never on tasks, titles or messages) in the new layout
const CHECK = () => {
  const bad = [];
  document.querySelectorAll(".wg:not(.old)").forEach((w) => {
    w.querySelectorAll(".ti,.sb,.tk,.et,.es,.foot span").forEach((e) => { if (e.scrollWidth > e.clientWidth + 1) bad.push(e.textContent); });
    const bd = w.querySelector(".bd"); if (bd && bd.scrollHeight > bd.clientHeight + 1) bad.push("rows overflow: " + bd.textContent.slice(0, 40));
  });
  return bad;
};

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  let problems = [];
  for (const kind of ["before", "after"]) {
    fs.mkdirSync(path.join(OUT, kind), { recursive: true });
    for (const app of ["reptile", "isopod"]) for (const grid of Object.keys(GRIDS)) {
      await p.setContent(sheet(kind === "after" ? after : before, app, grid)); await p.waitForTimeout(100);
      if (kind === "after") problems = problems.concat((await p.evaluate(CHECK)).map((x) => `${app} ${grid}: ${x}`));
      const name = `${app === "reptile" ? "corkbark" : "leaflitter"}-${grid.replace(/\s+/g, "-").toLowerCase()}.png`;
      await p.screenshot({ path: path.join(OUT, kind, name), fullPage: true });
      console.log("wrote", kind + "/" + name);
    }
  }
  // the widget pickers' previews (previewImage): a busy 4x2 on the Pixel grid, at 2x
  const pp = await b.newPage({ viewport: { width: 400, height: 240 }, deviceScaleFactor: 2 });
  for (const [app, file] of [["reptile", "apps/reptile/android/app/src/main/res/drawable-nodpi/widget_preview_due.png"], ["isopod", "apps/isopod/native/android/res/drawable-nodpi/iso_widget_preview.png"]]) {
    await pp.setContent(`<html><head><style>${CSS} body{background:transparent}</style></head><body>${after(app, STATES[app].busy, 396, 232)}</body></html>`);
    fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
    await (await pp.$(".wg")).screenshot({ path: path.join(ROOT, file), omitBackground: true });
    console.log("wrote", file);
  }
  await b.close();
  if (problems.length) { console.log("text that doesn't fit:\n" + problems.join("\n")); process.exit(1); }
  console.log("every line fits whole");
})();
