// Corkbark Away Dates in the app: with the Pet Sitter Sheet's dates saved and today on the trip, Today shows "✈️ Away
// Until …" (no feed or care rows, no badge count, no reminder that day); I'm Not Away brings them back (toast, Undo);
// I'm Away turns it on again. On the Back day Welcome Back lists what came due on the trip (it counts from today, not
// late); Got It puts it away. The sheet keeps a trip already under way when reopened, and says how Today treats it.
// Settings ride in the backup (settings.away), and an old backup without them loads.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const S = require("../apps/reptile/www/rstore.js");
const day = (d) => Date.parse(`${d}T15:00:00`);
(async () => {
  const T = await boot({}, day("2026-12-09"));
  const { w, $, click, toast, R } = T;
  await T.addAnimal("Bo", { a_feed: "7", a_acq: "2026-12-04" }); // due Dec 11, on the trip
  await T.addAnimal("Rex", { a_feed: "7", a_acq: "2026-12-01" }); // due Dec 8, late before leaving
  // due from Acquired as animals added before `added` and the checklist existed (a new add counts from the add day or
  // the checklist's first feeding, test2650)
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); delete d.added; delete d.arrival; it.description = JSON.stringify(d); });
  R.db.settings.sitter = { v: 1, from: "2026-12-10", to: "2026-12-17" }; await R.db.save();
  const at = async (d) => { T.setNow(day(d)); R.refresh(); R.render(); await click('[data-act="tab"][data-t="today"]'); };
  const feedRow = (n) => [...w.document.querySelectorAll("main .trow")].find((r) => r.querySelector(".tn") && r.querySelector(".tn").textContent === n && r.querySelector('[data-act="quickfeed"]'));
  // before the trip: no card
  await at("2026-12-09"); assert.ok(!$(".awaycard")); assert.ok(feedRow("Rex"));
  // on the trip
  await at("2026-12-12");
  assert.ok(/✈️ Away Until Dec 16/.test($(".awaycard").textContent), $("main").textContent.slice(0, 200));
  assert.ok(!feedRow("Bo") && !feedRow("Rex"), "nothing as late on the trip");
  assert.strictEqual(R.model.dueCount, 0);
  R.db.settings.remind = { on: true, hour: 8 };
  const days = R.reminderPlan().map((p) => p.extra.wall.slice(0, 10));
  assert.ok(!days.some((d) => d < "2026-12-17") && days.includes("2026-12-17"), "no reminder while away, one on the Back day: " + days);
  // I'm Not Away → rows back; Undo; I'm Away again
  await click('[data-act="awayoff"]'); assert.strictEqual(toast(), "✅ I'm Back: Due Dates Count As Usual");
  assert.strictEqual(R.db.settings.away.off, "2026-12-10|2026-12-17"); assert.ok(feedRow("Bo") && feedRow("Rex"));
  assert.ok(/Pet Sitter Dates: Dec 10 – Dec 17/.test($(".awaycard").textContent));
  await click("#toastact"); await sleep(30); assert.ok(!R.db.settings.away || R.db.settings.away.off !== "2026-12-10|2026-12-17"); assert.ok(!feedRow("Bo"));
  await click('[data-act="awayoff"]'); await click('[data-act="awayon"]');
  assert.strictEqual(toast(), "✅ I'm Away Until Dec 16: Nothing Shows As Late"); assert.ok(!feedRow("Bo"));
  // the sheet, opened mid-trip, keeps the trip's dates and says what Today does
  R.openSitter(); await sleep(80);
  assert.strictEqual($("#st_from").value, "2026-12-10"); assert.strictEqual($("#st_to").value, "2026-12-17");
  assert.ok(/Today shows nothing as late/.test($("#sitterov").textContent));
  await click("#stclose"); await sleep(40); assert.strictEqual(R.db.settings.sitter.from, "2026-12-10");
  // the Back day: Welcome Back; Bo due today (not late), Rex still late
  await at("2026-12-17");
  const wb = $(".awaycard"); assert.ok(/👋 Welcome Back/.test(wb.textContent), wb.textContent);
  assert.ok(/1 thing came due while you were away \(Dec 10 – Dec 17\)\. It counts from today, not as late\./.test(wb.textContent), wb.textContent);
  assert.ok(/Feeding: Bo/.test(wb.textContent));
  assert.ok(/Feed Due Today/.test(feedRow("Bo").textContent)); assert.ok(/Feed Overdue Since/.test(feedRow("Rex").textContent));
  await click('[data-act="awayseen"]'); assert.strictEqual(toast(), "✅ Welcome Back Card Put Away"); assert.ok(!$(".awaycard"));
  // backup round trip keeps the settings; an old backup without them loads
  const text = await R.db.exportBackup(new Date("2026-12-17T16:00:00Z"));
  const info = S.readBackup(text); assert.ok(info.ok); assert.strictEqual(info.settings.away.seen, "2026-12-10|2026-12-17");
  const T2 = await boot({}, day("2026-12-17"));
  T2.R.importText(text); await sleep(20); await T2.click('#sheethost [data-act="save"]'); await sleep(30);
  assert.ok(/^✅ Restored 2 Animals/.test(T2.toast()), T2.toast()); await T2.click('[data-act="tab"][data-t="today"]');
  assert.ok(!T2.$(".awaycard"), "seen stays seen"); assert.strictEqual(T2.R.model.byId[R.model.animals[0].id].status, "due");
  const old = { format: "reptile-room-backup", version: 1, exported: "2026-06-01T00:00:00Z", settings: { feedDay: -1 }, photos: {}, lists: { animals: [{ uid: "u1", summary: "Old", status: "needs_action", description: JSON.stringify({ id: "old", group: "snake", feedDays: 7, updated: 1, v: 1 }) }], log: [], freezer: [] } };
  const T3 = await boot({}, day("2026-12-17"));
  T3.R.importText(JSON.stringify(old)); await sleep(20); await T3.click('#sheethost [data-act="save"]'); await sleep(30);
  assert.ok(/^✅ Restored 1 Animal/.test(T3.toast()), T3.toast()); assert.strictEqual(T3.R.model.away, null);
  console.log("test2106 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
