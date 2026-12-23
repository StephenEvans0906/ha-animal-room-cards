// Direction B: a real app structure. Bottom navigation (Tanks / Today / Money / More), every tank is a full-screen
// page with tabs, one Log button for every quick log, and all settings in More. Same deep-water colors.
const C = require("./common.js");
const { ico, img, T, TANKS, TODAY } = C;
const css = `
:root{--bg:#0a181e;--s1:#10232a;--s2:#163038;--s3:#1d3b45;--line:rgba(147,174,181,.15);--tx:#e8eef0;--mu:#93aeb5;--ac:#5fe0d0;--acc:rgba(95,224,208,.16);--on:#03272b;--warn:#f2b14c;--late:#ff8a7a;--ok:#5fd39b}
body{background:var(--bg);color:var(--tx)}
.nav{height:72px;flex:none;background:#0f2128;display:flex;border-top:1px solid var(--line)}
.ni{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:12px;font-weight:500;color:var(--mu)}
.ni .pill{width:60px;height:32px;border-radius:16px;display:grid;place-items:center}
.ni.on{color:var(--tx)}.ni.on .pill{background:var(--acc);color:var(--ac)}
.ni .bdg{position:absolute;margin:-18px 0 0 22px;min-width:16px;height:16px;border-radius:8px;background:var(--late);color:#2a0600;font-size:10px;font-weight:700;display:grid;place-items:center;padding:0 4px}
.lt{padding:8px 20px 6px}.lt .d{font-size:13px;color:var(--mu);font-weight:500}.lt h1{margin:2px 0 0;font-size:28px;font-weight:600;letter-spacing:-.4px}
.tb{height:64px;display:flex;align-items:center;padding:0 4px 0 20px}.tb h1{flex:1;margin:0;font-size:22px;font-weight:600}
.ib{width:48px;height:48px;display:grid;place-items:center;border-radius:24px}
.prog{margin:10px 20px 6px;display:flex;align-items:center;gap:12px}.bar{flex:1;height:8px;border-radius:4px;background:var(--s2);overflow:hidden}.bar i{display:block;height:100%;width:25%;background:var(--ac);border-radius:4px}
.prog span{font-size:13px;color:var(--mu)}
.gh{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:600;color:var(--mu);margin:14px 20px 6px}
.task{display:flex;align-items:center;gap:14px;padding:0 16px 0 20px;min-height:64px}
.task .ti{width:40px;height:40px;border-radius:20px;background:var(--s2);display:grid;place-items:center;color:var(--ac)}
.task .tx{flex:1;min-width:0}.task .t{font-size:15px;font-weight:500}.task .s{font-size:13px;color:var(--mu);margin-top:2px}.task .s b{color:var(--late);font-weight:500}
.ck{width:28px;height:28px;border-radius:14px;border:2px solid var(--mu);display:grid;place-items:center}
.ck.on{background:var(--ac);border-color:var(--ac);color:var(--on)}
.task.done .t{color:var(--mu);text-decoration:line-through;text-decoration-color:rgba(147,174,181,.5)}
.fab{position:absolute;right:16px;bottom:16px;height:56px;padding:0 20px 0 16px;border-radius:16px;background:var(--ac);color:var(--on);display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px;box-shadow:0 6px 18px rgba(0,0,0,.45)}
.filters{display:flex;gap:8px;padding:2px 20px 12px;overflow:hidden}
.fc{height:32px;padding:0 14px;border-radius:8px;border:1px solid rgba(147,174,181,.35);display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;white-space:nowrap}
.fc.on{background:var(--acc);border-color:transparent;color:var(--ac)}
.tc{margin:0 16px 12px;border-radius:20px;background:var(--s1);overflow:hidden}
.tc .bd{display:flex;align-items:center;gap:10px;padding:12px 8px 12px 16px}.tc .nm{flex:1}.tc b{font-size:17px;font-weight:600}.tc .nm span{color:var(--mu);font-size:13px;margin-left:6px}
.tc .due{font-size:13px;margin-top:3px;color:var(--mu);display:flex;align-items:center;gap:6px}.tc .due i{width:8px;height:8px;border-radius:4px;background:var(--ok)}.tc .due.soon i{background:var(--warn)}.tc .due.late{color:var(--late)}.tc .due.late i{background:var(--late)}
.mini{display:flex;gap:6px}.mini span{height:26px;padding:0 8px;border-radius:13px;background:var(--s2);display:flex;align-items:center;gap:4px;font-size:12px;color:var(--mu)}
/* tank page */
.hero{position:relative}.hero .ov{position:absolute;left:0;right:0;top:0;height:64px;background:linear-gradient(rgba(0,0,0,.5),transparent);display:flex;align-items:center;padding:0 4px;color:#fff}
.hero .ov .sp{flex:1}
.circ{width:40px;height:40px;border-radius:20px;background:rgba(0,0,0,.35);display:grid;place-items:center;margin:0 4px}
.th{padding:14px 20px 0}.th h1{margin:0;font-size:26px;font-weight:600;letter-spacing:-.3px}.th .m{color:var(--mu);font-size:13.5px;margin-top:3px}
.tabs{display:flex;padding:0 8px;border-bottom:1px solid var(--line);margin-top:10px}.tab{flex:1;text-align:center;font-size:14px;font-weight:500;color:var(--mu);padding:14px 0 12px;position:relative}
.tab.on{color:var(--ac)}.tab.on:after{content:"";position:absolute;left:22%;right:22%;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--ac)}
.pad{padding:14px 16px 0}
.next{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.nc{border-radius:16px;background:var(--s1);padding:12px 14px}.nc .l{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--mu)}.nc .l .ico{color:var(--ac)}.nc .v{font-size:16px;font-weight:600;margin-top:6px}.nc .s{font-size:12px;color:var(--mu);margin-top:2px}
.nc.soon .v{color:var(--warn)}
.ql{display:flex;gap:8px;margin-top:12px;overflow:hidden}.qc{height:40px;padding:0 14px 0 12px;border-radius:20px;background:var(--s2);display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:500;white-space:nowrap}.qc .ico{color:var(--ac)}
.list{border-radius:16px;background:var(--s1);overflow:hidden}
.li{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 16px;border-bottom:1px solid var(--line);font-size:14px}.li:last-child{border-bottom:0}
.li .k{flex:1}.li .k small{display:block;color:var(--mu);font-size:12px;margin-top:1px}.li .v{font-weight:500;text-align:right}.li .ico{color:var(--mu)}
.sect{font-size:14px;font-weight:600;margin:18px 4px 8px;display:flex;align-items:center}
.sect a{margin-left:auto;color:var(--ac);font-size:13px;font-weight:500}
.insight{display:flex;gap:10px;padding:12px 14px;border-radius:16px;background:var(--acc);font-size:13px;line-height:1.45}.insight .ico{color:var(--ac)}
.seg{display:flex;gap:8px;margin:12px 0 10px;overflow:hidden}
.scrim{position:absolute;inset:0;background:rgba(0,0,0,.6);z-index:5}
.bs{position:absolute;left:0;right:0;bottom:0;background:var(--s1);border-radius:28px 28px 0 0;z-index:6;padding-bottom:6px}
.handle{width:32px;height:4px;border-radius:2px;background:var(--mu);opacity:.5;margin:10px auto 6px}
.bs h2{margin:4px 20px 2px;font-size:20px;font-weight:600}.bs .m{margin:0 20px;color:var(--mu);font-size:13px}
.tg{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:10px 12px 8px}
.tile{display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 0;font-size:12.5px;font-weight:500}
.tile .c{width:56px;height:56px;border-radius:18px;background:var(--s2);display:grid;place-items:center;color:var(--ac)}
.set{display:flex;align-items:center;gap:16px;min-height:64px;padding:0 20px}.set .c{width:40px;height:40px;border-radius:12px;background:var(--s2);display:grid;place-items:center;color:var(--ac)}
.set .tx{flex:1}.set .t{font-size:15px;font-weight:500}.set .s{font-size:12.5px;color:var(--mu);margin-top:2px}
.pro{font-size:11px;font-weight:700;color:#3a2a00;background:var(--warn);padding:2px 7px;border-radius:6px}
`;
const NAV = ["tank:Tanks", "today:Today", "wallet:Money", "menu:More"]; // (Tanks first: Stephen, 2026-12-23)
const OLDNAV = ["Today", "Tanks", "Money", "More"]; // (screens still pass the tab by its first-draft position)
const nav = (on) => `<div class="nav">${NAV.map((s, i) => { const [ic, l] = s.split(":"); return `<div class="ni ${l === OLDNAV[on] ? "on" : ""}"><div class="pill">${ico(ic)}${l === "Today" && OLDNAV[on] !== "Today" ? '<span class="bdg">6</span>' : ""}</div>${l}</div>`; }).join("")}</div>`;
const shell = (inner, on, { fab = false, sb } = {}) => C.page(css, `<div class="phone">${C.statusBar(sb)}<div class="body">${inner}${fab ? `<div class="fab">${ico("plus")}Log</div>` : ""}</div>${on >= 0 ? nav(on) : ""}${C.gestureBar("rgba(232,238,240,.85)", on >= 0 ? "#0f2128" : "transparent")}</div>`);
const task = (x) => `<div class="task ${x.done ? "done" : ""}"><div class="ti">${ico(x.k, 20)}</div><div class="tx"><div class="t">${x.t}</div><div class="s">${x.tank} · ${x.s}${x.late ? ` · <b>${x.late}d Overdue</b>` : ""}</div></div><div class="ck ${x.done ? "on" : ""}">${x.done ? ico("check", 16) : ""}</div></div>`;
const screens = [];
// B1 Today
screens.push({ file: "B1-today.png", html: shell(`<div class="tb" style="height:52px"><span style="flex:1"></span><div class="ib">${ico("search")}</div></div>
  <div class="lt" style="padding-top:0"><div class="d">Sunday, December 20</div><h1>Today</h1></div>
  <div class="prog"><div class="bar"><i></i></div><span>2 Of 8 Done</span></div>
  <div class="gh">Due Now</div>${TODAY.slice(0, 3).map(task).join("")}
  <div class="gh">Feeding</div>${TODAY.slice(3, 6).map(task).join("")}
  <div class="gh">Done</div>${TODAY.slice(6, 7).map(task).join("")}`, 0, { fab: true }) });
// B2 Tanks
const tc = (t) => `<div class="tc">${img(t.photo)}<div class="bd"><div class="nm"><b>${t.name}</b><span>${t.size}</span><div class="due ${t.lvl}"><i></i>${t.due}</div></div>
  <div class="mini"><span>${ico("thermo", 14)}${t.temp}</span></div>${ico("chev", 20, 'style="color:var(--mu)"')}</div></div>`;
screens.push({ file: "B2-tanks.png", html: shell(`<div class="tb"><h1>Tanks</h1><div class="ib">${ico("search")}</div><div class="ib">${ico("plus")}</div></div>
  <div class="filters"><div class="fc on">${ico("check", 16)}All 6</div><div class="fc">Fish 4</div><div class="fc">Invert 1</div><div class="fc">Amphibian 1</div><div class="fc">Planned</div></div>
  ${tc(T.dutch)}${tc(T.rose)}${tc(T.river)}`, 1) });
// B3 Tank page, Overview
const t = T.rose;
screens.push({ file: "B3-tank-page.png", html: shell(`<div class="hero">${img(t.photo)}<div class="ov"><div class="circ">${ico("back")}</div><span class="sp"></span><div class="circ">${ico("share", 20)}</div><div class="circ">${ico("vmore")}</div></div></div>
  <div class="th"><h1>${t.name}</h1><div class="m">${t.size} · Planted · Since Mar 2025</div></div>
  <div class="tabs"><div class="tab on">Overview</div><div class="tab">Water</div><div class="tab">Livestock</div><div class="tab">Log</div></div>
  <div class="pad"><div class="next">
   <div class="nc soon"><div class="l">${ico("drop", 16)}Water Change</div><div class="v">Tomorrow</div><div class="s">Last Dec 14 · 30%</div></div>
   <div class="nc"><div class="l">${ico("food", 16)}Feeding</div><div class="v">Fed Today</div><div class="s">Next Mon, Dec 21</div></div>
   <div class="nc"><div class="l">${ico("flask", 16)}Last Test</div><div class="v">2d Ago</div><div class="s">Nitrate 11 ppm</div></div>
   <div class="nc"><div class="l">${ico("wrench", 16)}Gear</div><div class="v">Filter In 4d</div><div class="s">Canister Filter</div></div></div>
  <div class="ql"><div class="qc">${ico("drop", 18)}30% WC</div><div class="qc">${ico("food", 18)}Fed</div><div class="qc">${ico("flask", 18)}Test</div><div class="qc">${ico("cycle", 18)}Filter</div></div>
  <div class="sect">Livestock · 34 Animals <a>See All</a></div>
  <div class="list">${t.stock.slice(0, 3).map(([n, c]) => `<div class="li">${ico("fish", 20)}<span class="k">${n}</span><span class="v">${c}</span></div>`).join("")}</div></div>`, -1, { fab: true }) });
// B4 Water tab
screens.push({ file: "B4-water.png", html: shell(`<div class="tb" style="padding-left:4px"><div class="ib">${ico("back")}</div><h1 style="font-size:20px">${t.name}</h1><div class="ib">${ico("vmore")}</div></div>
  <div class="tabs" style="margin-top:0"><div class="tab">Overview</div><div class="tab on">Water</div><div class="tab">Livestock</div><div class="tab">Log</div></div>
  <div class="pad"><div class="insight">${ico("sparkle", 20)}<div>${C.INSIGHT}</div></div>
  <div class="seg"><div class="fc">Temp</div><div class="fc">pH</div><div class="fc on">Nitrate</div><div class="fc">GH</div><div class="fc">KH</div></div>
  <div class="list" style="padding:12px 0 8px">${C.no3Chart({ w: 328, h: 160 })}<div style="font-size:12px;color:var(--mu);padding:4px 14px 2px">Oct 18 – Dec 18 · 7 Of 11 In Your Target · Dashed: Water Changes</div></div>
  <div class="sect">Last Test · Fri, Dec 18 <a>History</a></div>
  <div class="list">${[["Nitrate", "0–20 ppm", "11 ppm"], ["KH", "2–6 dKH", "3 dKH ↓", 1], ["pH", "6.0–7.2", "6.8"]].map(([k, r, v, w]) => `<div class="li"><span class="k">${k}<small>Target ${r}</small></span><span class="v" ${w ? 'style="color:var(--warn)"' : ""}>${v}</span></div>`).join("")}</div></div>`, -1) });
// B5 Log sheet from the FAB (on the Today page)
screens.push({ file: "B5-log-sheet.png", html: shell(`<div style="opacity:.6"><div class="lt" style="padding-top:50px"><div class="d">Sunday, December 20</div><h1>Today</h1></div>${TODAY.slice(0, 3).map(task).join("")}</div><div class="scrim"></div>
  <div class="bs"><div class="handle"></div><h2>Log</h2><div class="m">Pick A Tank, Then What You Did</div>
  <div class="filters" style="padding:12px 20px 4px">${TANKS.slice(0, 4).map((x, i) => `<div class="fc ${i === 1 ? "on" : ""}">${i === 1 ? ico("check", 16) : ""}${x.name}</div>`).join("")}</div>
  <div class="tg">${[["drop", "Water Change"], ["food", "Fed"], ["flask", "Test"], ["cycle", "Filter"], ["scissors", "Trim"], ["pill", "Treat"], ["dropper", "Dosed"], ["note", "Note"], ["fish", "Livestock"], ["camera", "Photo"], ["receipt", "Purchase"], ["dollar", "Sale"]].map(([i, l]) => `<div class="tile"><div class="c">${ico(i, 24)}</div>${l}</div>`).join("")}</div></div>`, 0) });
// B6 More (settings)
const set = (i, t, s, x = "") => `<div class="set"><div class="c">${ico(i, 20)}</div><div class="tx"><div class="t">${t}</div>${s ? `<div class="s">${s}</div>` : ""}</div>${x}</div>`;
screens.push({ file: "B6-more.png", html: shell(`<div class="tb"><h1>More</h1></div>
  <div style="margin:0 16px 8px;border-radius:20px;background:linear-gradient(135deg,#1b4a52,#123038);padding:14px 16px;display:flex;align-items:center;gap:14px"><div style="width:44px;height:44px;border-radius:14px;background:var(--warn);color:#3a2a00;display:grid;place-items:center">${ico("star", 24)}</div><div style="flex:1"><div style="font-weight:600">Siphon Pro</div><div style="font-size:12.5px;color:var(--mu);margin-top:2px">Unlimited Tanks, Reminders, Cloud Backup</div></div>${ico("chev", 20, 'style="color:var(--mu)"')}</div>
  ${set("cloud", "Backup &amp; Restore", "Google Drive · Last Backup 2h Ago")}${set("bell", "Phone Reminders", "On · 8:00 AM")}${set("ruler", "Units", "Gallons · °F · $")}
  ${set("upload", "Import From A Spreadsheet", "")}${set("journal", "Tank Journal", "", '<span class="pro">PRO</span>')}${set("calc", "Calculators", "")}${set("house", "Home Assistant", "Not Connected")}${set("help", "Help &amp; Feedback", "")}`, 3) });
module.exports = { screens };
