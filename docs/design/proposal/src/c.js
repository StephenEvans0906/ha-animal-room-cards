// Direction C: bolder. Photo-first and journal-first: swipe between tanks like pages, a timeline Journal of
// everything that happened, cross-tank Insights, a floating dock with a big Log button, and a real Light theme
// (sand and sea) beside the dark one.
const C = require("./common.js");
const { ico, img, T, TANKS } = C;
const LIGHT = `--bg:#f3efe6;--s1:#fffcf6;--s2:#ebe5d8;--line:rgba(16,38,44,.1);--tx:#10262c;--mu:#5d7178;--ac:#0f6e73;--acs:rgba(15,110,115,.1);--on:#fff;--warn:#a96400;--late:#b8402b;--ok:#2e8a5a;--dock:#10262c;--dockt:#e9f1f0`;
const DARK = `--bg:#071318;--s1:#0f2128;--s2:#163038;--line:rgba(147,174,181,.14);--tx:#eef4f3;--mu:#93aeb5;--ac:#6fe6d6;--acs:rgba(111,230,214,.12);--on:#03272b;--warn:#f2b14c;--late:#ff8a7a;--ok:#5fd39b;--dock:#e9f1f0;--dockt:#10262c`;
const css = `
body{background:var(--bg);color:var(--tx)}
.disp{font-family:"Inter Display",Inter,sans-serif}
.hd{display:flex;align-items:center;height:56px;padding:0 8px 0 20px}.hd .w{flex:1;font-size:15px;font-weight:700;letter-spacing:.1px;display:flex;align-items:center;gap:8px;color:var(--ac)}
.ib{width:44px;height:44px;border-radius:22px;display:grid;place-items:center}
.strip{display:flex;gap:18px;padding:0 20px;font-size:15px;font-weight:600;color:var(--mu);white-space:nowrap;overflow:hidden}.strip .on{color:var(--tx);position:relative}.strip .on:after{content:"";position:absolute;left:0;right:0;bottom:-8px;height:3px;border-radius:2px;background:var(--ac)}
.pg{padding:20px 16px 0}
.ph{border-radius:28px;overflow:hidden;box-shadow:0 12px 30px rgba(16,38,44,.18)}
.big{font-size:38px;font-weight:700;letter-spacing:-1px;margin:16px 4px 0;line-height:1}
.meta{color:var(--mu);font-size:14px;margin:6px 4px 0}
.rings{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:18px}
.rg{background:var(--s1);border-radius:22px;padding:14px 12px 12px;border:1px solid var(--line)}
.rg .ico{color:var(--ac)}.rg .v{font-size:17px;font-weight:700;margin-top:10px;letter-spacing:-.2px}.rg .l{font-size:12px;color:var(--mu);margin-top:2px}
.rg.soon{background:var(--acs);border-color:transparent}
.dots{display:flex;gap:6px;justify-content:center;margin-top:16px}.dots i{width:6px;height:6px;border-radius:3px;background:var(--mu);opacity:.35}.dots i.on{width:18px;opacity:1;background:var(--ac)}
.dock{position:absolute;left:16px;right:16px;bottom:12px;height:64px;border-radius:32px;background:var(--dock);color:var(--dockt);display:flex;align-items:center;justify-content:space-around;padding:0 6px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
.dk{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10.5px;font-weight:600;opacity:.6;width:56px}.dk.on{opacity:1}
.logb{width:56px;height:56px;border-radius:28px;background:var(--ac);color:var(--on);display:grid;place-items:center;margin-top:-26px;box-shadow:0 8px 20px rgba(15,110,115,.45);border:4px solid var(--bg)}
.title{font-size:34px;font-weight:700;letter-spacing:-.8px;margin:6px 20px 2px}
.subt{color:var(--mu);font-size:14px;margin:0 20px 12px}
.day{font-size:13px;font-weight:700;color:var(--mu);letter-spacing:.3px;margin:14px 20px 8px}
.ev{display:flex;gap:14px;padding:0 20px 0 20px;position:relative}
.ev .rail{width:36px;display:flex;flex-direction:column;align-items:center}.ev .rail .c{width:36px;height:36px;border-radius:18px;background:var(--s1);border:1px solid var(--line);display:grid;place-items:center;color:var(--ac)}
.ev .rail .ln{flex:1;width:2px;background:var(--line);margin:4px 0}
.ev .bx{flex:1;padding:6px 0 16px}.ev .t{font-size:15px;font-weight:600}.ev .s{font-size:13px;color:var(--mu);margin-top:2px}
.ev .phx{border-radius:18px;overflow:hidden;margin-top:10px}
.tag{display:inline-block;font-size:11.5px;font-weight:600;color:var(--ac);background:var(--acs);padding:3px 8px;border-radius:6px;margin-left:6px;vertical-align:1px}
.card{background:var(--s1);border-radius:24px;border:1px solid var(--line);padding:16px;margin:0 16px 12px}
.card h3{margin:0;font-size:15px;font-weight:700;display:flex;align-items:center;gap:8px}.card h3 span{margin-left:auto;font-size:12.5px;color:var(--mu);font-weight:500}
.week{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:12px;text-align:center}
.wd{padding:8px 0;border-radius:14px;font-size:12px;color:var(--mu)}.wd b{display:block;font-size:17px;color:var(--tx);margin:2px 0 6px}.wd.on{background:var(--ac);color:var(--on)}.wd.on b{color:var(--on)}
.wd .dd{display:flex;gap:3px;justify-content:center;height:6px}.wd .dd i{width:5px;height:5px;border-radius:3px;background:var(--ac)}.wd.on .dd i{background:var(--on)}.wd .dd i.w{background:var(--warn)}
.spark{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}.spark:last-child{border:0;padding-bottom:0}.spark .n{flex:1;font-size:14px;font-weight:600}.spark .n small{display:block;color:var(--mu);font-weight:400;font-size:12px}.spark .v{font-size:15px;font-weight:700;width:62px;text-align:right}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:16px 16px 0}
.st{background:var(--s1);border-radius:20px;padding:14px 12px;border:1px solid var(--line)}.st b{display:block;font-size:26px;font-weight:700;letter-spacing:-.6px}.st span{font-size:12px;color:var(--mu)}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 16px}
.tl{background:var(--s1);border:1px solid var(--line);border-radius:24px;height:96px;padding:14px;display:flex;flex-direction:column;justify-content:space-between}
.tl .ico{color:var(--ac)}.tl b{font-size:16px}.tl small{display:block;color:var(--mu);font-size:12px;font-weight:400;margin-top:2px}
.tl.pri{background:var(--ac);color:var(--on);border-color:transparent}.tl.pri .ico,.tl.pri small{color:var(--on);opacity:.9}
.snack{position:absolute;left:16px;right:16px;bottom:90px;background:var(--tx);color:var(--bg);border-radius:14px;height:52px;display:flex;align-items:center;padding:0 8px 0 16px;font-size:14px;box-shadow:0 8px 20px rgba(0,0,0,.25)}.snack .sp{flex:1}.snack b{color:#6fe6d6;font-weight:600;padding:0 12px}
.grp{background:var(--s1);border-radius:24px;border:1px solid var(--line);margin:0 16px 12px;overflow:hidden}
.row{display:flex;align-items:center;gap:14px;min-height:58px;padding:0 16px;border-bottom:1px solid var(--line)}.row:last-child{border:0}.row .ico{color:var(--ac)}.row .t{flex:1;font-size:15px;font-weight:500}.row .t small{display:block;color:var(--mu);font-size:12.5px;font-weight:400;margin-top:1px}
.tog{display:flex;background:var(--s2);border-radius:12px;padding:3px}.tog span{padding:6px 10px;border-radius:9px;font-size:12.5px;font-weight:600;color:var(--mu)}.tog .on{background:var(--s1);color:var(--tx);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.lsrow{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}.lsrow:last-child{border:0}.lsrow .n{flex:1;font-size:14.5px;font-weight:500}.lsrow .c{font-size:15px;font-weight:700}
`;
const dock = (on) => `<div class="dock">${[["tank", "Tanks"], ["journal", "Journal"], null, ["chart", "Insights"], ["tune", "Settings"]].map((d, i) => d ? `<div class="dk ${i === on ? "on" : ""}">${ico(d[0], 22)}${d[1]}</div>` : `<div class="logb">${ico("plus", 26)}</div>`).join("")}</div>`;
const shell = (vars, inner, on = -1, sb = null) => C.page(`:root{${vars}}` + css, `<div class="phone">${C.statusBar(sb || "var(--tx)")}<div class="body">${inner}${on >= 0 ? dock(on) : ""}</div>${C.gestureBar("var(--tx)")}</div>`);
const t = T.rose;
const screens = [];
// C1 Tank pager home (light)
screens.push({ file: "C1-tanks-pager.png", html: shell(LIGHT, `<div class="hd"><div class="w">${ico("fish", 20)}Siphon</div><div class="ib">${ico("search")}</div><div class="ib">${ico("plus")}</div></div>
  <div class="strip"><span class="on">Black Rose</span><span>Dutch 40</span><span>African River</span><span>Murder Bowl</span></div>
  <div class="pg"><div class="ph">${img(t.photo)}</div>
  <div class="big disp">Black Rose</div><div class="meta">40 gal Planted · 648 Days Running · 34 Animals</div>
  <div class="rings"><div class="rg soon">${ico("drop")}<div class="v">Tomorrow</div><div class="l">Water Change</div></div>
  <div class="rg">${ico("food")}<div class="v">Fed</div><div class="l">Today</div></div>
  <div class="rg">${ico("flask")}<div class="v">11 ppm</div><div class="l">Nitrate</div></div></div>
  <div class="dots"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div></div>`, 0) });
// C2 Journal timeline (light)
const ev = (i, t, s, extra = "", last = false) => `<div class="ev"><div class="rail"><div class="c">${ico(i, 18)}</div>${last ? "" : '<div class="ln"></div>'}</div><div class="bx"><div class="t">${t}</div><div class="s">${s}</div>${extra}</div></div>`;
screens.push({ file: "C2-journal.png", html: shell(LIGHT, `<div class="hd"><div class="w">${ico("fish", 20)}Siphon</div><div class="ib">${ico("search")}</div><div class="ib">${ico("tune")}</div></div>
  <div class="title disp">Journal</div><div class="subt">Everything, Every Tank, Newest First</div>
  <div class="day">Today · Sun, Dec 20</div>
  ${ev("food", 'Fed <span class="tag">Black Rose</span>', "Micro Pellets · 8:12 AM")}
  ${ev("camera", 'New Photo <span class="tag">Murder Bowl</span>', "After The Rescape", `<div class="phx">${img(T.murder.photo)}</div>`)}
  <div class="day">Sat, Dec 19</div>
  ${ev("dropper", 'Dosed Ich Medicine <span class="tag">African River</span>', "5 mL · Day 3 Of 10")}
  ${ev("flask", 'Water Test <span class="tag">Black Rose</span>', "Nitrate 11 ppm · KH 3 dKH · pH 6.8", "", true)}`, 1) });
// C3 Tank story page (dark theme)
screens.push({ file: "C3-tank-story-dark.png", html: shell(DARK, `<div style="position:relative">${img(t.photo)}<div style="position:absolute;top:0;left:0;right:0;display:flex;padding:6px 8px;color:#fff;background:linear-gradient(rgba(0,0,0,.45),transparent)"><div class="ib">${ico("back")}</div><span style="flex:1"></span><div class="ib">${ico("share", 20)}</div><div class="ib">${ico("vmore")}</div></div></div>
  <div style="padding:0 20px"><div class="big disp" style="margin-left:0">Black Rose</div><div class="meta" style="margin-left:0">40 gal Planted · Since March 2025</div></div>
  <div class="stats"><div class="st"><b>648</b><span>Days Running</span></div><div class="st"><b>34</b><span>Animals</span></div><div class="st"><b>41</b><span>Water Changes</span></div></div>
  <div class="card" style="margin-top:12px"><h3>${ico("fish", 18)}Livestock<span>6 Kinds</span></h3>
  ${t.stock.slice(0, 4).map(([n, c]) => `<div class="lsrow"><div class="n">${n}</div><div class="c">${c}</div></div>`).join("")}</div>`, -1, "#fff") });
// C4 Insights (light)
const wk = [["Mon", 21, ["", ""]], ["Tue", 22, [""]], ["Wed", 23, ["w"]], ["Thu", 24, ["", ""]], ["Fri", 25, [""]], ["Sat", 26, ["", "", ""]], ["Sun", 27, [""]]];
const spk = (pts, c) => { const w = 90, h = 28, mx = Math.max(...pts); return `<svg width="${w}" height="${h}"><polyline fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((v, i) => `${(i * w / (pts.length - 1)).toFixed(1)},${(h - 3 - (v / mx) * (h - 6)).toFixed(1)}`).join(" ")}"/></svg>`; };
screens.push({ file: "C4-insights.png", html: shell(LIGHT, `<div class="hd"><div class="w">${ico("fish", 20)}Siphon</div></div>
  <div class="title disp">Insights</div><div class="subt">All 6 Tanks · December</div>
  <div class="card"><h3>${ico("today", 18)}Coming Up<span>13 Tasks</span></h3><div class="week">${wk.map(([d, n, dots], i) => `<div class="wd ${i === 0 ? "on" : ""}">${d}<b>${n}</b><div class="dd">${dots.map((k) => `<i class="${k}"></i>`).join("")}</div></div>`).join("")}</div></div>
  <div class="card"><h3>${ico("flask", 18)}Nitrate Since Last Change<span>ppm</span></h3>
  ${[["Black Rose", "Up 1.3 A Day", [7, 8, 9, 10, 11], "11"], ["Dutch 40", "Up 1.8 A Day", [4, 7, 9, 12, 15], "15"], ["African River", "Steady", [12, 11, 12, 12, 12], "12"]].map(([n, s, p, v]) => `<div class="spark"><div class="n">${n}<small>${s}</small></div>${spk(p, "#0f6e73")}<div class="v">${v}</div></div>`).join("")}</div>
  <div class="card"><h3>${ico("wallet", 18)}Spent This Month<span>Net −$19</span></h3><div style="display:flex;align-items:baseline;gap:8px;margin-top:8px"><b class="disp" style="font-size:30px;letter-spacing:-.6px">$49</b><span style="color:var(--ok);font-size:13px;font-weight:600">$30 In From Sales</span></div></div>`, 3) });
// C5 Quick Log (light) with Logged snackbar
screens.push({ file: "C5-quick-log.png", html: shell(LIGHT, `<div class="hd" style="padding-left:8px"><div class="ib">${ico("close")}</div><div class="w" style="color:var(--tx);font-size:17px">Log</div></div>
  <div class="strip" style="margin:4px 0 22px"><span class="on">Dutch 40</span><span>Black Rose</span><span>African River</span><span>Lotl Lounge</span></div>
  <div class="tiles">
  <div class="tl pri">${ico("drop", 26)}<b>Water Change<small>50% · 1d Overdue</small></b></div><div class="tl">${ico("food", 26)}<b>Fed<small>Due Today</small></b></div>
  <div class="tl">${ico("flask", 26)}<b>Water Test<small>Last 8d Ago</small></b></div><div class="tl">${ico("cycle", 26)}<b>Filter<small>Clean In 12d</small></b></div>
  <div class="tl">${ico("scissors", 26)}<b>Trim<small>Plants</small></b></div><div class="tl">${ico("dropper", 26)}<b>Dosed<small>Fertilizer</small></b></div>
  <div class="tl">${ico("camera", 26)}<b>Photo<small>Add To Journal</small></b></div><div class="tl">${ico("note", 26)}<b>Note<small>Anything Else</small></b></div></div>
  <div class="snack">${ico("check", 20, 'style="margin-right:10px;color:#6fe6d6"')}<span class="sp">Logged: Fed · Dutch 40</span><b>Undo</b></div>`) });
// C6 Settings (light) with theme choice
screens.push({ file: "C6-settings.png", html: shell(LIGHT, `<div class="hd"><div class="w">${ico("fish", 20)}Siphon</div></div>
  <div class="title disp">Settings</div><div class="subt">Siphon Pro · Unlocked</div>
  <div class="grp"><div class="row">${ico("moon")}<div class="t">Theme</div><div class="tog"><span>Light</span><span>Dark</span><span class="on">System</span></div></div>
  <div class="row">${ico("ruler")}<div class="t">Units<small>Gallons · °F · $</small></div>${ico("chev", 18, 'style="color:var(--mu)"')}</div>
  <div class="row">${ico("bell")}<div class="t">Phone Reminders<small>On · 8:00 AM · Quiet 10 PM – 7 AM</small></div>${ico("chev", 18, 'style="color:var(--mu)"')}</div></div>
  <div class="grp"><div class="row">${ico("cloud")}<div class="t">Backup &amp; Restore<small>Google Drive · 2h Ago</small></div>${ico("chev", 18, 'style="color:var(--mu)"')}</div>
  <div class="row">${ico("upload")}<div class="t">Import From A Spreadsheet</div>${ico("chev", 18, 'style="color:var(--mu)"')}</div>
  <div class="row">${ico("journal")}<div class="t">Tank Journal PDF</div>${ico("chev", 18, 'style="color:var(--mu)"')}</div></div>
  <div class="grp"><div class="row">${ico("house")}<div class="t">Home Assistant<small>Not Connected</small></div>${ico("chev", 18, 'style="color:var(--mu)"')}</div></div>`, 4) });
module.exports = { screens };
