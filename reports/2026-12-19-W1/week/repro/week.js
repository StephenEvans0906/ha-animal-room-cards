// Area 2 "A week later": Day 0 setup through the UI, then 10 days with the clock moved day by day.
// Each day: the 9:00 phone reminder fires (fake Android), the app is opened (resume, or a cold start on days 4 and 8),
// the main page, tiles and each tank popup are recorded, then the usual is logged through the real buttons.
// Run: REPO=<checkout> node week.js   (TZ defaults to America/Phoenix)
const H = require("./h.js"); const { setup, act } = require("./setup.js");
const { set, setEl, click, clickSel, byText, openTank, closeAll, T, kids, tick, setNow, notif, fmt } = H;
const P = JSON.parse;
const out = []; const log = (s) => { out.push(s); console.log(s); };
const days = ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29"];
const wd = (d) => new Date(d + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
let h;
const tankRec = (n) => P(P(h.files["fishroom/tanks.json"]).find((x) => x.summary === n).description);

async function snapMain(tag) {
  await closeAll(h);
  const big = T(h.R().querySelector(".head .big"));
  log(`  [${tag}] Header: "${big}"`);
  for (const t of h.R().querySelectorAll(".tile[data-open]")) log(`  [${tag}] Tile ${T(t.querySelector(".tname"))} (${[...t.classList].find((c) => c.startsWith("st-"))}): ${[...t.children].slice(1).map(T).filter(Boolean).join(" | ")}`);
}
async function snapTank(name) {
  await openTank(h, name);
  const m = h.R().querySelector(".modal");
  const full = T(m);
  const sub = T(m.querySelector(".msub"));
  const alerts = [...m.querySelectorAll(".alert, .alerts > *, .banner")].map(T).filter(Boolean);
  const treat = T(m.querySelector(".treat"));
  const cut = (a, b) => { const i = full.indexOf(a); if (i < 0) return ""; const j = b.map((x) => full.indexOf(x, i + a.length)).filter((x) => x > 0).sort((x, y) => x - y)[0]; return full.slice(i, j || i + 400); };
  log(`    ${name}: sub "${sub}"${alerts.length ? ` · alerts: ${alerts.join(" / ")}` : ""}`);
  if (treat) log(`      Treatment box: ${treat}`);
  log(`      ${cut("Livestock", ["Tank Map", "Water Tests", "Regular Doses", "Log Something"])}`);
  const w = cut("Water Tests", ["📈 Graph", "Regular Doses", "Log Something"]); if (w) log(`      ${w}`);
  const d = cut("Regular Doses", ["Log Something", "Equipment"]); if (d) log(`      ${d}`);
  return full;
}
async function morning(i, hour = "09:00") {
  const d = days[i];
  log(`\n=== Day ${i}: ${wd(d)} ${hour} ===`);
  const before = notif.shown.length;
  setNow(`${d}T${hour}:30`);
  const fired = notif.shown.slice(before);
  log(`  📱 Notifications shown since last time: ${fired.length ? fired.map((n) => `${n.at} "${n.body}"`).join(" ; ") : "(none)"}`);
}
async function openApp(cold) {
  if (cold) {
    const ls = h.lsDump(); try { h.w.close(); } catch (e) {}
    h = await H.boot(h.files, ls); await tick(2800);
    log("  (cold start of the app)");
  } else await h.resume();
  const st = T(h.$a("remstatus"));
  log(`  Pending reminders: ${notif.pending.slice().sort((a, b) => new Date(a.schedule.at) - new Date(b.schedule.at)).slice(0, 3).map((n) => `${fmt(n.schedule.at).slice(5)} "${n.body}"`).join(" ; ")}${notif.pending.length > 3 ? ` (+${notif.pending.length - 3} more)` : ""}`);
  if (st) log(`  Settings line: ${st}`);
}
const doIt = (name, fn, wait = 350) => act(h, log, name, fn, wait);
const fed = (tank) => doIt(`${tank}: 🍽️ Fed`, async () => { await openTank(h, tank); clickSel(h, "[data-feed]"); });
const eg = () => doIt("Planted 20: 🧪 Easy Green", async () => { await openTank(h, "Planted 20"); clickSel(h, '[data-dose="0"]'); });
const para = () => doIt("QT 10: 💊 Dosed Today (Treatment box)", async () => { await openTank(h, "QT 10"); clickSel(h, "[data-tdose]"); });
const wc = (tank, p) => doIt(`${tank}: 💧 ${p}% WC`, async () => { await openTank(h, tank); clickSel(h, `[data-wc="${p}"]`); });
const test = (tank, vals) => doIt(`${tank}: 📊 Test ${JSON.stringify(vals)}`, async () => { await openTank(h, tank); clickSel(h, "[data-test]"); await tick(); for (const [k, v] of Object.entries(vals)) set(h, `f_p_${k}`, String(v)); click(h, "logbtn"); });

(async () => {
  setNow(`${days[0]}T08:00`);
  h = await H.boot({});
  log("=== Day 0: Sat, Dec 19 — setup (as in the first hour) ===");
  await setup(h, log, { minus3: "2026-12-16" });
  await snapMain("after setup");
  for (const n of ["Planted 20", "Shrimp 10", "QT 10"]) await snapTank(n);
  await closeAll(h);
  // the evening of day 0
  setNow(`${days[0]}T19:00`);
  await fed("Planted 20"); await fed("Shrimp 10"); await eg(); await para(); await wc("QT 10", 30);
  await tick(2600); // reminders are re-planned 2 s after a change
  await snapMain("day 0 evening");
  await snapTank("QT 10");

  for (let i = 1; i <= 10; i++) {
    const hour = i === 6 ? "21:00" : "09:00";
    await morning(i, hour);
    await openApp(i === 4 || i === 8);
    await snapMain("opened");
    for (const n of ["Planted 20", "Shrimp 10", "QT 10"]) await snapTank(n);
    await closeAll(h);
    log("  -- logging --");
    await fed("Planted 20");
    if (i % 2 === 0) { await fed("Shrimp 10"); await eg(); }
    if (i <= 4 && i !== 2) await para();
    if (i === 2) { log("  (forgot the Paraguard dose today)"); await test("Planted 20", { no3: 15 }); }
    if (i === 3) {
      await wc("QT 10", 30);
      await doIt("QT 10: Log Added Otocinclus 4, $12", async () => { await openTank(h, "QT 10"); set(h, "ev", "added", "change"); await tick(); set(h, "f_what_sel", "__other__", "change"); await tick(); set(h, "f_what", "Otocinclus"); set(h, "f_count", "4"); set(h, "f_price", "12"); click(h, "logbtn"); }, 500);
    }
    if (i === 4) {
      await test("Planted 20", { no3: 20 });
      await doIt("QT 10: ↪️ Move 2 Otocinclus to Planted 20 (too early)", async () => { await openTank(h, "QT 10"); click(h, "movebtn"); await tick(); set(h, "mv_dest", "planted-20", "change"); set(h, "mv_what", "Otocinclus", "change"); set(h, "mv_count", "2"); click(h, "mvsave"); });
      log(`    move form says: ${T(h.$("mvqwarn"))} · button: ${T(h.$("mvsave"))}`);
      await doIt("Move form: Cancel", async () => { click(h, "mvcancel"); });
    }
    if (i === 5) { await wc("Planted 20", 50); await test("Shrimp 10", { no3: 5, gh: 8, kh: 4, tds: 200 }); }
    if (i === 6) { await test("Planted 20", { no3: 12 }); await wc("QT 10", 30); }
    if (i === 7) await wc("Shrimp 10", 20);
    if (i === 8) {
      await test("Planted 20", { no3: 18 });
      await doIt("QT 10: ↪️ Move 8 Harlequin Rasbora to Planted 20", async () => { await openTank(h, "QT 10"); click(h, "movebtn"); await tick(); set(h, "mv_dest", "planted-20", "change"); set(h, "mv_what", "Harlequin Rasbora", "change"); set(h, "mv_count", "8"); click(h, "mvsave"); }, 500);
      if (h.$("mvqwarn") && T(h.$("mvqwarn"))) log(`    move form says: ${T(h.$("mvqwarn"))}`);
    }
    if (i === 9) await wc("QT 10", 30);
    if (i === 10) await test("Planted 20", { no3: 25 });
    await tick(2600);
    await snapMain("after logging");
    if ([2, 4, 5, 8, 10].includes(i)) { await snapTank("Planted 20"); await snapTank("QT 10"); await closeAll(h); }
  }
  log("\n=== End: counts ===");
  for (const n of ["Planted 20", "Shrimp 10", "QT 10"]) log(`  ${n}: ${tankRec(n).livestock.map((x) => `${x.name} ${x.count}${x.qSince ? ` qSince ${x.qSince}` : ""}`).join(", ")}`);
  log(`  All notifications shown: \n    ${notif.shown.map((n) => `${n.at} "${n.body}"`).join("\n    ")}`);
  require("fs").writeFileSync(require("path").join(__dirname, "../out/week-files.json"), JSON.stringify(h.files));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
