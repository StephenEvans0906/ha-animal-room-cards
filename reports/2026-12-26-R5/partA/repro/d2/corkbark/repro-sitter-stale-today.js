// D2 Corkbark: saving the Pet Sitter Sheet's dates (Away Dates) doesn't refresh Today. An animal that is late shows
// nothing as late while a trip covers today; after the dates are changed so that today is no longer on the trip, Today
// (and the badge count, model.dueCount) still say nothing is due, until something else redraws (a restart, another save).
// The phone reminders aren't scheduled again either, so the ones for the trip's days stay set.
// REPO=<checkout> node repro-sitter-stale-today.js   (R5 copy: see the R5 update below)
const L = require("./lib.js");
const DAY = 86400000;
(async () => {
  const env = { ls: {}, now: Date.parse("2026-05-10T15:00:00") };
  const h = await L.boot(env); const { $, w, R } = h;
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; if (!el) throw new Error("no " + s); el.click(); await L.tick(60); };
  const fill = (id, v) => { const el = w.document.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Bo"); fill("a_feed", "7"); fill("a_acq", "2026-04-20"); await click('[data-act="save"]');
  // R5 update: since edc5657 a newly added animal is first due one schedule after the day it was added to the app (D5/D8,
  // AGENTS.md), so Bo would not be late. Bo is made an animal added on Apr 20 (the same record, \`added\` moved back), so it
  // is late as in D2.
  { const it = R.db.lists.animals.find((x) => x.summary === "Bo"); const d = JSON.parse(it.description); d.added = "2026-04-20"; it.description = JSON.stringify(d); await R.db.save(); R.refresh(); R.render(); }
  const today = async () => { await click('[data-act="tab"][data-t="today"]'); return { due: R.model.dueCount, late: /Late/.test($("main").textContent), away: !!$(".awaycard"), status: R.model.animals[0].status }; };
  console.log("1. Bo is due Apr 27, today May 10:", JSON.stringify(await today()));
  // the daily reminder on (what Settings' switch saves), so the app has a plan of phone reminders for the next 7 days
  R.db.settings.remind = { on: true, hour: 8 }; await R.db.save(); R.scheduleReminders();
  const remDays = () => (w.__reminders || []).map((p) => p.extra.wall.slice(0, 10));
  const sitter = async (from, to) => { await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:sitter"]'); fill("st_from", from); fill("st_to", to); await click("#stsave"); console.log(`   toast: ${$("#toastmsg").textContent}`); await click("#stclose"); };
  await sitter("2026-05-08", "2026-05-14");
  const a = await today();
  console.log("2. Pet Sitter Sheet saved: May 8 – May 14 (today is on the trip); Today:", JSON.stringify(a));
  console.log("   the phone reminders still scheduled (the last plan the app gave the phone):", remDays().join(", "));
  const fresh = R.reminderPlan().map((p) => p.extra.wall.slice(0, 10));
  console.log("   the plan for the saved trip would be:", fresh.join(", ") || "(none)");
  R.refresh(); R.render();
  const b = await today();
  console.log("3. after any redraw (R.refresh(), as a restart or the next save does), the same saved data:", JSON.stringify(b));
  await sitter("2026-05-01", "2026-05-05");
  const c = await today();
  console.log("4. dates changed to May 1 – May 5 (the trip is over); Today:", JSON.stringify(c));
  R.refresh(); R.render(); const d = await today();
  console.log("5. after a redraw:", JSON.stringify(d));
  console.log(a.away === b.away && c.away === d.away ? "SAME: not reproduced" : `STALE: Today after saving the dates (${JSON.stringify(a)} / ${JSON.stringify(c)}) differs from Today worked out from the same saved data (${JSON.stringify(b)} / ${JSON.stringify(d)})`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
