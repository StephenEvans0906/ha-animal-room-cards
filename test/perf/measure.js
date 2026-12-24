// Big fish room timings on a slowed CPU (default 4x, about a mid-range Android phone). Prints one line per step, then a
// JSON summary. Run:  node test/perf/measure.js            (100 tanks, 20,000 log entries, 4x)
//                     RATE=1 TANKS=12 LOG=500 node test/perf/measure.js
// Each step is timed inside the page: from the tap to the second painted frame after the screen shows the result.
const { open } = require("./harness.js");
const { make } = require("./bigroom.js");
const N = (k, d) => (process.env[k] != null ? Number(process.env[k]) : d);
async function run({ rate = N("RATE", 4), tanks = N("TANKS", 100), log = N("LOG", 20000), quiet = false, only = process.env.ONLY ? process.env.ONLY.split(",") : null } = {}) {
  const scale = log / 20000;
  const lists = make({ tanks, log, tests: Math.round(3000 * scale), money: Math.round(2000 * scale), rows: Math.min(500, tanks * 5), plants: Math.min(300, tanks * 3) });
  const h = await open({ lists, rate });
  const out = {}, say = (k, v, note = "") => { out[k] = v; if (!quiet) console.log(`${k.padEnd(22)} ${String(v).padStart(7)} ms ${note}`); };
  const step = async (k, act, until, note) => { if (only && !only.includes(k)) return; try { say(k, await h.time(act, until), note); } catch (e) { say(k, -1, "ERROR " + e.message.split("\n")[0]); } };
  try {
    say("launch", await h.launch(), "(cold start to tank cards on screen)");
    await h.wait(1500); // the start-up work after the first screen (widget, reminders, auto-backup)
    out.heapAfterLaunch = await h.heap();
    const ov = "R.getElementById('ov')", noOv = "!R.getElementById('ov')";
    await step("openTank", "R.querySelectorAll('[data-open]')[3].click()", ov, "(a display tank)");
    await step("tankLogTab", "R.getElementById('tt-log') && R.getElementById('tt-log').click()", "!R.getElementById('tt-log') || R.getElementById('tt-log').getAttribute('aria-selected') === 'true'");
    await step("shareTank", "R.getElementById('sharebtn').click()", "R.querySelector('#shgo, #shsave, .shthemes') && !R.querySelector('.shbusy')", "(Share Tank screen, picture drawn)");
    await step("closeShare", "R.getElementById('close').click()", noOv + " || R.getElementById('tt-log')");
    if (await h.page.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.getElementById("ov"))) await step("closeTank", "R.getElementById('close').click()", noOv);
    await step("today", "document.getElementById('nav_today').click()", "R.getElementById('today')");
    await step("tanksTab", "document.getElementById('nav_tanks').click()", "R.querySelector('[data-open]')");
    // + Log, Several Tanks, 40 tanks picked one at a time, Water Change for all of them
    await step("logSheet", "R.getElementById('appfab').click()", "R.getElementById('sheetov')");
    await step("severalTanks", "R.getElementById('logmulti').click()", "R.querySelector('[data-logsel]')");
    if (!only || only.includes("pickTank")) {
      const picks = [], n = Math.min(40, await h.page.evaluate(() => document.querySelector("fish-room-card").shadowRoot.querySelectorAll("[data-logsel][aria-checked=false]").length));
      for (let i = 0; i < n; i++) picks.push(await h.time("const on = R.querySelectorAll('[data-logsel][aria-checked=true]').length; window.__pk = on + 1; R.querySelector('[data-logsel][aria-checked=false]').click()", "R.querySelectorAll('[data-logsel][aria-checked=true]').length === window.__pk"));
      say("pickTank", Math.round(picks.reduce((a, b) => a + b, 0) / picks.length), `(average of ${n} taps, slowest ${Math.max(...picks)} ms)`); out.pickTankMax = Math.max(...picks);
    }
    await step("wcForSeveral", "R.querySelector('[data-logkind=wc]').click()", "R.getElementById('lmgo')");
    await step("logFor40", "R.getElementById('lmgo').click()", "!R.getElementById('lmgo') && !document.getElementById('toast').classList.contains('hidden')", "(Log For N Tanks to the toast)");
    await h.wait(1500);
    if (await h.page.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.getElementById("sheetclose"))) await h.time("R.getElementById('sheetclose').click()", "true");
    // search: open, then type one letter at a time
    await step("searchOpen", "R.getElementById('searchbtn').click()", "R.getElementById('sq')");
    if (!only || only.includes("searchType")) {
      const word = "shrimp", times = [];
      for (let i = 1; i <= word.length; i++) times.push(await h.time(`const q = R.getElementById('sq'); q.value = ${JSON.stringify(word.slice(0, i))}; q.dispatchEvent(new Event('input', { bubbles: true }))`, "true"));
      const t0 = Date.now(); await h.page.waitForFunction(() => { const R = document.querySelector("fish-room-card").shadowRoot; return R.querySelector("[data-sopen]"); }, null, { timeout: 60000, polling: "raf" }).catch(() => {});
      say("searchType", Math.max(...times), `(slowest key of "${word}"; results ${Date.now() - t0} ms after the last key)`);
    }
    await step("closeSearch", "R.getElementById('close').click()", noOv);
    await step("money", "document.getElementById('nav_money').click()", "R.querySelector('.mtable, .mchart, svg')", "(Money tab with its chart)");
    await step("moneyAllTime", "const b = [...R.querySelectorAll('button')].find((x) => /All Time/.test(x.textContent)) || R.getElementById('mperbtn'); b.click()", "true");
    await step("tanksBack", "document.getElementById('nav_tanks').click()", "R.querySelector('[data-open]')");
    // Tank Journal: open for one tank, then make the PDF (Share PDF)
    await step("openTank2", "R.querySelectorAll('[data-open]')[3].click()", ov);
    await step("journalOpen", "const o = R.getElementById('tt-overview'); if (o && o.getAttribute('aria-selected') !== 'true') { o.click(); await new Promise((r) => setTimeout(r, 0)); } if (!R.getElementById('jnbtn')) { R.getElementById('tpmenu').click(); await new Promise((r) => setTimeout(r, 0)); } R.getElementById('jnbtn').click()", "R.getElementById('jngo') && !R.getElementById('jngo').disabled", "(Tank Journal preview ready)");
    await step("journalPdf", "window.__t.shared.length = 0; R.getElementById('jngo').click()", "window.__t.shared.length > 0", "(Share PDF made and handed to the share sheet)");
    for (let i = 0; i < 3 && await h.page.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.getElementById("ov")); i++) await h.time("R.getElementById('close') && R.getElementById('close').click()", "true");
    // Export -> Full Backup (handed to the share sheet)
    await step("backupExport", "window.__t.shared.length = 0; const C2 = C; C2._state.modal = 'export'; C2._render(); R.getElementById('ex_json').click()", "window.__t.shared.length > 0 || [...R.querySelectorAll('button')].some((b) => /Export Anyway|Continue/.test(b.textContent))", "(Export, Full Backup to the share sheet)");
    for (let i = 0; i < 3 && await h.page.evaluate(() => !!document.querySelector("fish-room-card").shadowRoot.getElementById("ov")); i++) await h.time("R.getElementById('close') && R.getElementById('close').click()", "true");
    // the home screen widget's data (what is worked out on every change)
    await step("widgetRows", "C.widgetRows(); C.dueSchedule(14)", "true", "(widgetRows + 14-day dueSchedule)");
    out.heapEnd = await h.heap();
    if (!quiet) console.log("heap", JSON.stringify(out.heapAfterLaunch), "->", JSON.stringify(out.heapEnd), "| writes", await h.page.evaluate(() => window.__t.writes.length));
    out.errors = h.errors;
    if (h.errors.length && !quiet) console.log("page errors:", h.errors.slice(0, 5));
  } finally { await h.close(); }
  return out;
}
module.exports = { run };
if (require.main === module) run().then((o) => console.log(JSON.stringify(o))).catch((e) => { console.error(e); process.exit(1); });
