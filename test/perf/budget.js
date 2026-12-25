// Time budgets for a big fish room (100 tanks, 20,000 log entries) with the CPU slowed 4x (about a mid-range Android
// phone). Used by test790; run by itself to see the numbers:  node test/perf/budget.js
// Machines differ, so each budget is in "reference ms": the time on the machine the budgets were set on (Dec 2026, the
// Claude Code cloud box). A fixed piece of work (`calibrate`, the same kind of work as the app: JSON, sorting, building
// HTML) is timed in the same slowed page first; the budgets are scaled by how much slower or faster it ran here.
// A budget is about 2x what that machine measured after the Dec 2026 performance pass (docs/launch/performance.md):
// it fails when a path gets much slower, not on noise. Targets on the slowed phone: launch under 3 s, a tap under 400 ms.
const { open } = require("./harness.js");
const { make } = require("./bigroom.js");
// reference ms (4x slowed) on the reference machine, and that machine's calibration time
const REF_CAL = 90;
const BUDGET = { launch: 6000, openTank: 1100, closeTank: 700, today: 700, tanksTab: 700, logSheet: 700, pickTank: 800, logFor10: 3000, searchOpen: 2200, searchKey: 400, money: 600, widgetRows: 300 };
// the fixed work: about what one redraw of a big room does (parse, sort, string building, a DOM write)
const calibrate = (h) => h.page.evaluate(() => {
  const t0 = performance.now(); let x = 0;
  for (let r = 0; r < 3; r++) {
    const a = []; for (let i = 0; i < 6000; i++) a.push({ id: `e${i}`, date: `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`, n: (i * 7919) % 1000, what: "Cherry Shrimp " + (i % 50) });
    const b = JSON.parse(JSON.stringify(a)); b.sort((p, q) => p.date.localeCompare(q.date) || p.n - q.n);
    const html = b.slice(0, 1500).map((e) => `<div class="r" data-id="${e.id}"><b>${e.what}</b> <span>${e.date}</span></div>`).join("");
    const d = document.createElement("div"); d.innerHTML = html; x += d.childElementCount;
  }
  return Math.round(performance.now() - t0) + (x < 0 ? 1 : 0);
});
async function check({ browser, rate = 4 } = {}) {
  const lists = make({ tanks: 100, log: 20000 });
  const h = await open({ lists, rate, browser });
  const times = {};
  try {
    times.launch = await h.launch(); // (the stand-in phone's files are read in a few ms here; on a phone that read is extra)
    await h.wait(1500);
    const cal = [await calibrate(h), await calibrate(h), await calibrate(h)].sort((a, b) => a - b)[1];
    const ov = "R.getElementById('ov')";
    times.openTank = await h.time("R.querySelectorAll('[data-open]')[3].click()", ov);
    times.closeTank = await h.time("R.getElementById('close').click()", "!" + ov);
    times.today = await h.time("document.getElementById('nav_today').click()", "R.getElementById('today')");
    times.tanksTab = await h.time("document.getElementById('nav_tanks').click()", "R.querySelector('[data-open]')");
    times.logSheet = await h.time("R.getElementById('appfab').click()", "R.getElementById('sheetov')");
    await h.time("R.getElementById('logmulti').click()", "R.querySelector('[data-logsel]')");
    const picks = []; for (let i = 0; i < 9; i++) picks.push(await h.time("window.__pk = R.querySelectorAll('[data-logsel][aria-checked=true]').length + 1; R.querySelector('[data-logsel][aria-checked=false]').click()", "R.querySelectorAll('[data-logsel][aria-checked=true]').length === window.__pk"));
    times.pickTank = picks.sort((a, b) => a - b)[Math.floor(picks.length / 2)];
    await h.time("R.querySelector('[data-logkind=wc]').click()", "R.getElementById('lmgo')");
    times.logFor10 = await h.time("R.getElementById('lmgo').click()", "!R.getElementById('lmgo') && !document.getElementById('toast').classList.contains('hidden')");
    await h.wait(500);
    times.searchOpen = await h.time("R.getElementById('searchbtn').click()", "R.getElementById('sq')");
    await h.wait(300);
    const keys = []; for (const q of ["s", "sh", "shr", "shri"]) keys.push(await h.time(`const q = R.getElementById('sq'); q.value = ${JSON.stringify(q)}; q.dispatchEvent(new Event('input', { bubbles: true }))`, "true"));
    times.searchKey = Math.max(...keys);
    await h.time("R.getElementById('close').click()", "!" + ov);
    times.money = await h.time("document.getElementById('nav_money').click()", "R.querySelector('.mtable, .mchart, svg')");
    times.widgetRows = await h.time("C.widgetRows(); C.dueSchedule(14)", "true");
    const speed = +(cal / REF_CAL).toFixed(2), over = [];
    for (const [k, b] of Object.entries(BUDGET)) { const lim = Math.round(b * Math.max(0.5, speed)); if (!(times[k] >= 0) || times[k] > lim) over.push(`${k}: ${times[k]} ms (budget ${lim} ms at speed ${speed})`); }
    return { times, cal, speed, over, errors: h.errors };
  } finally { await h.close(); }
}
module.exports = { check, BUDGET, REF_CAL, calibrate };
if (require.main === module) check().then((r) => console.log(JSON.stringify(r, null, 1))).catch((e) => { console.error(e); process.exit(1); });
