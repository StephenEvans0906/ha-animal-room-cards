// Focused repros for area 2 findings. Run: REPO=<checkout> node extra.js   (TZ defaults to America/Phoenix)
const H = require("./h.js"); const { act } = require("./setup.js");
const { set, setEl, click, clickSel, openTank, closeAll, T, tick, setNow, notif, fmt } = H;
const log = (s) => console.log(s);
const results = []; const check = (name, ok, detail = "") => { results.push(ok); log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` :: ${detail}` : ""}`); };
const reset = () => { notif.pending = []; notif.shown = []; };
const tiles = (h) => [...h.R().querySelectorAll(".tile[data-open]")].map((t) => `${T(t.querySelector(".tname"))} (${[...t.classList].find((c) => c.startsWith("st-"))}): ${[...t.children].slice(1).map(T).filter(Boolean).join(" | ")}`);
const header = (h) => T(h.R().querySelector(".head .big"));
async function addTank(h, name, fill) { click(h, h.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(); set(h, "ed_name", name); if (fill) await fill(); click(h, "edsave"); await tick(500); }
async function row(h, kind, vals) { clickSel(h, `[data-addrow="${kind}"]`); await tick(); const rs = h.R().querySelectorAll(`#rows_${kind} .erow`); const r = rs[rs.length - 1]; for (const [c, v] of Object.entries(vals)) setEl(h, r.querySelector(`.${c}`), v); }
async function remindersOn(h) { click(h, "dataopen", h.w.document); await tick(200); click(h, "remtoggle", h.w.document); await tick(800); click(h, "back", h.w.document); await tick(100); }
const shownSince = (n) => notif.shown.slice(n).map((x) => `${x.at} "${x.body}"`).join(" ; ") || "(none)";

(async () => {
  // ---------- S1: "🔔 Remind Me Every 7 Days" on a new tank never reminds until a water change is logged ----------
  log("\n## S1: Remind Me Every 7 Days, no Started date, no WC logged");
  reset(); setNow("2026-12-19T08:00");
  let h = await H.boot({});
  await addTank(h, "Living Room 29", async () => { click(h, "wcq7"); await tick(); });
  log("  toasts: " + h.toasts.join(" / "));
  await remindersOn(h);
  for (const d of ["2026-12-26", "2026-12-27", "2026-12-30"]) {
    const n0 = notif.shown.length; setNow(`${d}T09:01`); await h.resume();
    log(`  ${d}: shown "${shownSince(n0)}" · header "${header(h)}" · ${tiles(h).join(" ; ")}`);
  }
  check("S1 a WC reminder by day 7 (Dec 26) for a tank set to Remind Me Every 7 Days", notif.shown.some((x) => /WC Due/.test(x.body)), shownSince(0));
  check("S1 the tile or header says a WC is due on Dec 30 (11 days, no WC ever)", /WC/.test(header(h)) || tiles(h).some((t) => /Due|Overdue/.test(t)), `${header(h)} · ${tiles(h)}`);
  await openTank(h, "Living Room 29"); log(`  popup sub: "${T(h.R().querySelector(".modal .msub"))}"`); await closeAll(h);

  // ---------- S2: logging before the 9:00 reminder re-plans today's reminder ----------
  log("\n## S2: everything logged at 7:30, then the 9:00 reminder");
  reset(); setNow("2026-12-19T08:00");
  h = await H.boot({});
  await addTank(h, "Tank A", async () => { click(h, "wcq7"); await tick(); set(h, "ed_feedDays", "1"); });
  await openTank(h, "Tank A"); clickSel(h, "[data-feed]"); await tick(300); await closeAll(h);
  await remindersOn(h);
  setNow("2026-12-20T07:30"); await h.resume();
  log(`  7:30 pending today: ${notif.pending.filter((n) => fmt(n.schedule.at).startsWith("2026-12-20")).map((n) => n.body).join(" ; ") || "(none)"}`);
  await openTank(h, "Tank A"); clickSel(h, "[data-feed]"); await tick(300); await closeAll(h); await tick(2600);
  const n2 = notif.shown.length; setNow("2026-12-20T09:01");
  check("S2 no 'Feeding Due' reminder at 9:00 after feeding at 7:30", !notif.shown.slice(n2).some((x) => /Feeding/.test(x.body)), shownSince(n2));

  // ---------- S3: moving every fish out leaves a 0 row that the tile shows as a bare name ----------
  log("\n## S3: Move all 6 Guppy out of a quarantine tank");
  reset(); setNow("2026-12-19T08:00");
  h = await H.boot({});
  await addTank(h, "Main 40", async () => { click(h, "wcq7"); await tick(); });
  await addTank(h, "QT 5", async () => { const q = h.$("ed_quarantine"); q.checked = true; q.dispatchEvent(new h.w.Event("change", { bubbles: true })); set(h, "ed_qDays", "7"); await row(h, "ls", { "r-name": "Guppy", "r-count": "6" }); await row(h, "ls", { "r-name": "Nerite Snail", "r-count": "" }); });
  setNow("2026-12-27T09:00"); await h.resume();
  await act(h, log, "QT 5: Move 6 Guppy to Main 40", async () => { await openTank(h, "QT 5"); click(h, "movebtn"); await tick(); set(h, "mv_dest", "main-40", "change"); set(h, "mv_what", "Guppy", "change"); set(h, "mv_count", "6"); click(h, "mvsave"); }, 500);
  await closeAll(h);
  const qt = tiles(h).find((t) => t.startsWith("QT 5"));
  log("  " + qt);
  check("S3 the QT tile doesn't list Guppy after all 6 left", !/Guppy/.test(qt), qt);
  await openTank(h, "QT 5"); const lsTxt = T(h.R().querySelector(".modal")); log("  popup livestock: " + (lsTxt.match(/Livestock.*?Counts come/) || [""])[0]); await closeAll(h);

  // ---------- S4: Nitrate Rising badge while the header says All Tanks Current; tile left grey on a tank with no WC yet ----------
  log("\n## S4: three rising nitrate readings");
  reset(); setNow("2026-12-19T08:00");
  h = await H.boot({});
  await addTank(h, "Planted 20", async () => { click(h, "wcq7"); await tick(); set(h, "ed_waterPreset", "planted", "change"); await tick(); });
  for (const [d, v] of [["2026-12-19", 5], ["2026-12-21", 10], ["2026-12-23", 15]]) { setNow(`${d}T19:00`); await h.resume(); await openTank(h, "Planted 20"); clickSel(h, "[data-test]"); await tick(); set(h, "f_p_no3", String(v)); click(h, "logbtn"); await tick(300); await closeAll(h); }
  log(`  header "${header(h)}" · ${tiles(h).join(" ; ")}`);
  check("S4 header mentions the rising nitrate shown on the tile", !/All Tanks Current/.test(header(h)), header(h));
  check("S4 a tile with a warning badge isn't left grey (st-none)", !/st-none/.test(tiles(h)[0]), tiles(h)[0]);

  // ---------- S5: a missed treatment day, and the end of the course ----------
  log("\n## S5: 3-day course, dose skipped on day 2");
  reset(); setNow("2026-12-19T08:00");
  h = await H.boot({});
  await addTank(h, "QT 10", async () => { click(h, "wcq0"); await tick(); });
  await openTank(h, "QT 10"); clickSel(h, "[data-treat]"); await tick(); set(h, "f_what", "Kanaplex"); set(h, "f_days", "3"); click(h, "logbtn"); await tick(300);
  clickSel(h, "[data-tdose]"); await tick(300); await closeAll(h);
  await remindersOn(h);
  for (const [d, dose] of [["2026-12-20", false], ["2026-12-21", true], ["2026-12-22", false]]) {
    const n0 = notif.shown.length; setNow(`${d}T09:01`); await h.resume();
    await openTank(h, "QT 10");
    log(`  ${d}: shown ${shownSince(n0)} · treatment box: "${T(h.R().querySelector(".modal .treat")) || "(none)"}" · tile "${(tiles(h)[0] || "")}"`);
    if (dose) { clickSel(h, "[data-tdose]"); await tick(300); }
    await closeAll(h);
  }
  await openTank(h, "QT 10");
  const recent = T(h.R().querySelector(".modal")); log("  popup on Dec 22 mentions the course: " + /Kanaplex/.test(recent) + " · " + ((recent.match(/Recent.*/) || [""])[0].slice(0, 300)));
  check("S5 on day 3 something says a day of the course was missed (Dec 20)", /Missed|Skipped|1 Of 3 Doses|2 Of 3|Not Dosed/i.test(T(h.R().querySelector(".modal"))), "");
  await closeAll(h);

  // ---------- S6: quarantine badge and dates ----------
  log("\n## S6: two quarantine rows, badge and dates");
  reset(); setNow("2026-12-19T08:00");
  h = await H.boot({});
  await addTank(h, "QT 10", async () => { click(h, "wcq0"); await tick(); const q = h.$("ed_quarantine"); q.checked = true; q.dispatchEvent(new h.w.Event("change", { bubbles: true })); set(h, "ed_qDays", "5"); set(h, "ed_started", "2026-12-17", "change"); await row(h, "ls", { "r-name": "Harlequin Rasbora", "r-count": "8" }); });
  setNow("2026-12-20T09:00"); await h.resume();
  await openTank(h, "QT 10"); set(h, "ev", "added", "change"); await tick(); set(h, "f_what_sel", "__other__", "change"); await tick(); set(h, "f_what", "Otocinclus"); set(h, "f_count", "4"); click(h, "logbtn"); await tick(400); await closeAll(h);
  await remindersOn(h);
  for (const d of ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-25"]) {
    const n0 = notif.shown.length; setNow(`${d}T09:01`); await h.resume();
    await openTank(h, "QT 10"); const m = T(h.R().querySelector(".modal")); await closeAll(h);
    log(`  ${d}: shown ${shownSince(n0)} · tile "${tiles(h)[0]}" · rows: ${(m.match(/Harlequin.*?(?=Counts come)/) || [""])[0]}`);
  }
  check("S6 the popup says when each fish went in (In Since / Day N)", /In Since|Since |Day \d+ Of \d+ Days|In For/i.test(T((await openTank(h, "QT 10"), h.R().querySelector(".modal")))), "");
  await closeAll(h);
  check("S6 a reminder said quarantine ended (Harlequin Dec 22, Otocinclus Dec 25)", notif.shown.some((x) => /Quarantine/i.test(x.body)), shownSince(0));

  const f = results.filter((x) => !x).length; log(`\n${results.length - f} pass, ${f} fail`);
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
