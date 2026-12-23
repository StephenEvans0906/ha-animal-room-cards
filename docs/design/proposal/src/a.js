// Direction A: Polish within the current structure. One scrolling home, a tank opens over it (now a full-height
// sheet), the same sections in the same order. What changes: a real top app bar with ⋮ overflow (Settings live
// there), one icon set instead of emoji, photo tank cards, Material 3 type scale, spacing and touch targets.
const C = require("./common.js");
const { ico, img, T, TANKS } = C;
const css = `
:root{--bg:#0b1a21;--s1:#11242c;--s2:#173039;--s3:#1d3a44;--line:rgba(147,174,181,.16);--tx:#e8eef0;--mu:#93aeb5;--ac:#5fe0d0;--acd:#127a84;--on:#04262a;--warn:#f2b14c;--late:#ff8a7a;--ok:#5fd39b}
body{background:var(--bg);color:var(--tx)}
.top{height:56px;display:flex;align-items:center;padding:0 4px 0 16px;gap:4px}
.top h1{font-size:22px;font-weight:600;margin:0;flex:1;display:flex;align-items:center;gap:8px;letter-spacing:-.2px}
.top .mk{width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#5fe0d0,#127a84);display:grid;place-items:center;color:#04262a}
.ib{width:48px;height:48px;display:grid;place-items:center;color:var(--tx);border-radius:24px}
.scroll{padding:0 16px 90px}
.sum{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 14px}
.chip{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px 0 10px;border-radius:8px;border:1px solid var(--line);font-size:13px;font-weight:500;color:var(--tx);background:var(--s1)}
.chip.warn{color:var(--warn);border-color:rgba(242,177,76,.35);background:rgba(242,177,76,.08)}
.chip.late{color:var(--late);border-color:rgba(255,138,122,.35);background:rgba(255,138,122,.08)}
.chip .ico{width:16px;height:16px}
.acts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px}
.act{height:64px;border-radius:16px;background:var(--s2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;font-size:12px;font-weight:500;color:var(--tx)}
.act .ico{color:var(--ac)}
.money{display:flex;align-items:center;gap:12px;height:56px;padding:0 12px 0 16px;border-radius:16px;background:var(--s1);margin-bottom:20px;font-size:14px}
.money b{font-size:15px}.money .m{color:var(--mu);font-size:13px}.money .sp{flex:1}
.gh{font-size:13px;font-weight:600;color:var(--mu);letter-spacing:.4px;margin:4px 4px 8px;text-transform:none}
.card{border-radius:20px;background:var(--s1);overflow:hidden;margin-bottom:12px}
.card .ph{position:relative}
.card .bd{padding:12px 16px 14px}
.card .nm{display:flex;align-items:baseline;gap:8px}.card .nm b{font-size:18px;font-weight:600}.card .nm span{color:var(--mu);font-size:13px}
.due{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:14px;font-weight:600}
.due i{width:8px;height:8px;border-radius:4px;background:var(--ok);display:block}.due.soon i{background:var(--warn)}.due.late{color:var(--late)}.due.late i{background:var(--late)}
.sub{color:var(--mu);font-size:13px;margin-top:3px}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.chips .chip{height:28px;font-size:12.5px;border-radius:8px}
.fab{position:absolute;right:16px;bottom:16px;height:56px;padding:0 20px 0 16px;border-radius:16px;background:var(--ac);color:var(--on);display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px;box-shadow:0 6px 18px rgba(0,0,0,.4)}
/* sheet */
.scrim{position:absolute;inset:0;background:rgba(0,0,0,.55)}
.sheet{position:absolute;left:0;right:0;bottom:0;top:34px;background:var(--s1);border-radius:28px 28px 0 0;overflow:hidden;display:flex;flex-direction:column}
.handle{width:32px;height:4px;border-radius:2px;background:var(--mu);opacity:.5;margin:10px auto 0}
.sh{display:flex;align-items:center;padding:4px 4px 0 20px}.sh h2{flex:1;margin:0;font-size:22px;font-weight:600}
.shs{color:var(--mu);font-size:13.5px;padding:0 20px;margin-top:-4px}
.sc{flex:1;overflow:hidden;padding:12px 16px 0}
.photo{border-radius:16px;overflow:hidden}
.row3{display:flex;gap:8px;margin:12px 0}
.tb{flex:1;height:40px;border-radius:20px;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;gap:8px;font-size:13.5px;font-weight:500}
.tb .ico{width:18px;height:18px;color:var(--ac)}
.sect{font-size:14px;font-weight:600;color:var(--ac);margin:18px 4px 8px;display:flex;align-items:center;gap:8px}
.ql{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.q{height:68px;border-radius:16px;background:var(--s2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:12px;font-weight:500}
.q .ico{color:var(--ac)}
.q.pri{background:var(--ac);color:var(--on)}.q.pri .ico{color:var(--on)}
.list{border-radius:16px;background:var(--s2);overflow:hidden}
.li{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 16px;border-bottom:1px solid var(--line);font-size:14px}.li:last-child{border-bottom:0}
.li .k{flex:1;color:var(--mu)}.li .v{text-align:right;font-weight:500}.li .v small{display:block;color:var(--mu);font-weight:400;font-size:12px}
.li .ico{color:var(--mu)}
.btnp{height:48px;border-radius:24px;background:var(--ac);color:var(--on);display:flex;align-items:center;justify-content:center;font-weight:600;font-size:15px}
.field{border:1px solid rgba(147,174,181,.35);border-radius:12px;height:56px;padding:6px 14px;display:flex;flex-direction:column;justify-content:center;position:relative}
.field label{font-size:11.5px;color:var(--mu)}.field .val{font-size:17px;font-weight:500;margin-top:1px}.field .val small{color:var(--mu);font-size:13px;font-weight:400}
.field.f{border:2px solid var(--ac)}.field.f label{color:var(--ac)}
.fg{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.hint{font-size:11.5px;color:var(--mu);margin:4px 4px 0}
.menu{position:absolute;top:58px;right:8px;width:236px;background:#203f49;border-radius:12px;padding:8px 0;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.mi{height:48px;display:flex;align-items:center;gap:14px;padding:0 16px;font-size:14.5px}.mi .ico{color:var(--mu)}
.mdiv{height:1px;background:var(--line);margin:8px 0}
.pro{margin-left:auto;font-size:11px;font-weight:700;color:#3a2a00;background:var(--warn);padding:2px 7px;border-radius:6px}
.seg{display:flex;border:1px solid rgba(147,174,181,.35);border-radius:20px;overflow:hidden;height:40px}.seg div{flex:1;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:500;border-right:1px solid rgba(147,174,181,.35)}.seg div:last-child{border:0}.seg .on{background:rgba(95,224,208,.18);color:var(--ac)}
.insight{display:flex;gap:10px;padding:12px 14px;border-radius:16px;background:rgba(95,224,208,.08);border:1px solid rgba(95,224,208,.22);font-size:13px;line-height:1.45;margin-bottom:12px}.insight .ico{color:var(--ac)}
`;
const chip = (c) => `<span class="chip ${c.k || ""}">${ico(c.i, 16)}${c.t}</span>`;
const tankCard = (t) => `<div class="card"><div class="ph">${img(t.photo)}</div><div class="bd">
  <div class="nm"><b>${t.name}</b><span>${t.size}</span></div>
  <div class="due ${t.lvl}"><i></i>${t.due}</div>
  <div class="sub">${t.stock.slice(0, 2).map(([n, c]) => `${c > 1 ? c + " " : ""}${n}`).join(", ")}${t.stock.length > 2 ? ` +${t.stock.length - 2}` : ""}</div>
  ${t.chips.length ? `<div class="chips">${t.chips.map(chip).join("")}</div>` : ""}</div></div>`;
const topBar = (menuOpen) => `<div class="top"><h1><span class="mk">${ico("fish", 18)}</span>Siphon</h1><div class="ib">${ico("search")}</div><div class="ib" ${menuOpen ? 'style="background:rgba(255,255,255,.1)"' : ""}>${ico("vmore")}</div></div>`;
const homeTop = () => `${topBar()}<div class="scroll">
  <div class="sum"><span class="chip late">${ico("drop", 16)}1 Water Change Due</span><span class="chip">${ico("food", 16)}4 Feedings</span><span class="chip warn">${ico("trendDown", 16)}1 Water Trend</span><span class="chip">${ico("wrench", 16)}1 Gear</span></div>
  <div class="acts"><div class="act">${ico("receipt")}Purchase</div><div class="act">${ico("dollar")}Sale</div><div class="act">${ico("calc")}Calculators</div><div class="act">${ico("plus")}Add Tank</div></div>
  <div class="money">${ico("wallet", 22, 'style="color:var(--ac)"')}<b>Money</b><span class="sp"></span><span class="m">December · Net −$19</span>${ico("chev", 18, 'style="color:var(--mu)"')}</div>
  <div class="gh">Fish · 4 Tanks</div>`;
const shell = (inner, { sb = "#e8eef0" } = {}) => C.page(css, `<div class="phone">${C.statusBar(sb)}<div class="body">${inner}</div>${C.gestureBar()}</div>`);

const screens = [];
// A1 Home
screens.push({ file: "A1-home.png", html: shell(`${homeTop()}${tankCard(T.rose)}${tankCard(T.dutch)}</div>
  <div class="fab">${ico("plus")}Log</div>`) });
// A2 Home scrolled + overflow menu open: where settings live
screens.push({ file: "A2-menu-settings.png", html: shell(`${topBar(true)}<div style="opacity:.45">${homeTop().replace(topBar(), "")}${tankCard(T.rose)}</div></div>
  <div class="menu">
    <div class="mi">${ico("cloud")}Backup &amp; Restore</div><div class="mi">${ico("bell")}Phone Reminders</div><div class="mi">${ico("upload")}Import From A Spreadsheet</div>
    <div class="mi">${ico("journal")}Tank Journal<span class="pro">PRO</span></div><div class="mdiv"></div>
    <div class="mi">${ico("tune")}Settings</div><div class="mi">${ico("sparkle")}Quick Tips</div><div class="mi">${ico("star")}Siphon Pro</div><div class="mi">${ico("help")}Help &amp; Feedback</div></div>`) });
// A3 Tank sheet
const t = T.rose;
screens.push({ file: "A3-tank-sheet.png", html: shell(`<div style="opacity:.5">${homeTop()}</div></div><div class="scrim"></div>
  <div class="sheet"><div class="handle"></div><div class="sh"><h2>${t.name}</h2><div class="ib">${ico("vmore")}</div><div class="ib">${ico("close")}</div></div>
  <div class="shs">Water Change Tomorrow · Mon, Dec 21</div>
  <div class="sc"><div class="photo">${img(t.photo)}</div>
  <div class="row3"><div class="tb">${ico("camera")}Photo</div><div class="tb">${ico("share")}Share</div><div class="tb">${ico("journal")}Journal</div></div>
  <div class="sect">Quick Log</div>
  <div class="ql"><div class="q pri">${ico("drop")}30% WC</div><div class="q">${ico("food")}Fed</div><div class="q">${ico("flask")}Test</div><div class="q">${ico("cycle")}Filter</div>
  <div class="q">${ico("scissors")}Trim</div><div class="q">${ico("pill")}Treat</div><div class="q">${ico("dropper")}Dosed</div><div class="q">${ico("note")}Note</div></div>
  <div class="sect">Status</div>
  <div class="list"><div class="li">${ico("drop", 20)}<span class="k">Last Water Change</span><span class="v">Mon, Dec 14 · 30%</span></div>
  <div class="li">${ico("flask", 20)}<span class="k">Last Tested</span><span class="v">Fri, Dec 18<small>2d Ago</small></span></div></div>
  </div></div>`) });
// A4 Water section (sheet scrolled)
screens.push({ file: "A4-water.png", html: shell(`</div><div class="scrim"></div>
  <div class="sheet"><div class="handle"></div><div class="sh"><h2>${t.name}</h2><div class="ib">${ico("vmore")}</div><div class="ib">${ico("close")}</div></div>
  <div class="sc" style="padding-top:4px"><div class="sect" style="margin-top:6px">Water Tests <span class="chip warn" style="height:26px;margin-left:auto">${ico("trendDown", 15)}KH Falling</span></div>
  <div class="insight">${ico("sparkle", 20)}<div>${C.INSIGHT}</div></div>
  <div class="seg" style="margin-bottom:10px"><div>Temp</div><div>pH</div><div class="on">Nitrate</div><div>GH</div><div>KH</div></div>
  <div class="list" style="padding:10px 0 4px">${C.no3Chart({ w: 328 })}<div class="hint" style="margin:2px 14px 8px">Oct 18 – Dec 18 · 7 Of 11 In Your Target · Dashed: Water Changes</div></div>
  <div class="list" style="margin-top:12px">${C.READINGS.slice(4).map(([k, r, v, w]) => `<div class="li"><span class="k">${k} <small style="opacity:.7">(${r})</small></span><span class="v" ${w ? 'style="color:var(--warn)"' : ""}>${v}</span></div>`).join("")}</div>
  </div></div>`) });
// A5 Log a test (bottom sheet, numeric fields, Save pinned)
screens.push({ file: "A5-log-test.png", html: shell(`</div><div class="scrim"></div>
  <div class="sheet" style="top:70px"><div class="handle"></div><div class="sh"><h2>Log A Test</h2><div class="ib">${ico("close")}</div></div>
  <div class="shs">Black Rose · Today, Dec 20</div>
  <div class="sc"><div class="fg">
  ${C.READINGS.map(([k, r, v], i) => `<div><div class="field ${i === 4 ? "f" : ""}"><label>${k}</label><div class="val">${v.replace(/ (ppm|dGH|dKH)$/, ' <small>$1</small>').replace(/°F$/, ' <small>°F</small>')}</div></div><div class="hint">Target ${r}</div></div>`).join("")}
  <div><div class="field"><label>Date</label><div class="val">Dec 20</div></div></div></div>
  <div class="hint" style="margin-top:14px">Leave any box empty to skip it. Your last test is filled in as a starting point.</div>
  </div><div style="padding:12px 16px 14px;border-top:1px solid var(--line);display:flex;gap:10px"><div class="btnp" style="flex:1;background:transparent;color:var(--ac);border:1px solid var(--line)">Cancel</div><div class="btnp" style="flex:2">Save Test</div></div></div>`) });
// A6 Money (full-height sheet)
const M = C.MONEY;
screens.push({ file: "A6-money.png", html: shell(`</div><div class="scrim"></div>
  <div class="sheet"><div class="handle"></div><div class="sh"><h2>Money</h2><div class="ib">${ico("receipt")}</div><div class="ib">${ico("close")}</div></div>
  <div class="sc" style="padding-top:2px"><div style="display:flex;align-items:center;justify-content:center;gap:6px;font-weight:600;font-size:15px;height:40px">${ico("back", 18, 'style="color:var(--mu);margin-right:auto"')}December 2026 ${ico("chevDown", 16)}<span style="margin-left:auto;width:18px"></span></div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0 14px">${[["In", M.in, "var(--ok)"], ["Spent", M.spent, "var(--warn)"], ["Net", M.net, "var(--late)"]].map(([k, v, c]) => `<div class="list" style="padding:10px 12px"><div style="font-size:12px;color:var(--mu)">${k}</div><div style="font-size:20px;font-weight:600;color:${c};margin-top:2px">${v}</div></div>`).join("")}</div>
  <div class="list" style="padding:12px 8px 8px">${C.bars({ w: 312 })}</div>
  <div class="seg" style="margin:14px 0 10px"><div class="on">Category</div><div>Tank</div><div>Item</div><div>Platform</div></div>
  <div class="list">${M.cats.map(([k, a, b, n, s]) => `<div class="li"><span class="k" style="color:var(--tx)">${k}<small style="display:block;color:var(--mu);font-size:12px">${s}</small></span><span class="v" style="color:${n[0] === "+" ? "var(--ok)" : "var(--warn)"}">${n}</span>${ico("chev", 16, 'style="color:var(--mu)"')}</div>`).join("")}</div>
  </div></div>`) });
module.exports = { screens };
