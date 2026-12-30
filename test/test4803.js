// Add A Job, Leaflitter (test4803): in a colony's page, Add A Job saves into the bin's own record (`jobs`), so it syncs and
// backs up with the bin; the job is due in the page, on Today (its own Jobs section, Done), in the Today count (badge and
// stat strip), in dueSchedule (the widget, the phone reminders, Coming Up); Done logs a Note naming the job (isopod_log
// keeps its `job` id); Edit, Pause / Resume, Delete (tap twice); Just Once leaves the due lists once Done.
const assert = require("assert");
const { boot, tick, read } = require("./iso-boot.js");
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
(async () => {
  // wiring: the build copies carejobs.js into lib/ and index.html loads it
  assert.ok(/"app\/www\/carejobs\.js": "lib\/carejobs\.js"/.test(read("apps/isopod/scripts/build.js")));
  assert.ok(/<script src="lib\/carejobs\.js"><\/script>/.test(read("apps/isopod/src/index.html")));
  // isopod_log keeps a Note's job id (and only a Note's)
  const L = require("../app/www/isopodlogic.js");
  assert.strictEqual(L.isoLog({ description: "{}", status: "needs_action" }, { species: "Zz", event: "Note", what: "Swap Leaf Litter", job: "j-1" }, { now: 1, today: "2026-12-24" }).entry.job, "j-1");
  assert.strictEqual(L.isoLog({ description: "{}", status: "needs_action" }, { species: "Zz", event: "Misted & Fed", job: "j-1" }, { now: 1, today: "2026-12-24" }).entry.job, undefined);

  const a = await boot();
  await run(a, "isopod_add", { species: "Dairy Cow", count: "30" }); await tick(150);
  const card = a.card, bin = () => a.bins().find((b) => b.name === "Dairy Cow").d;
  await a.click('[data-open="Dairy Cow"]', 150);
  assert.ok(a.$("[data-jobadd]"), "Add A Job in the colony's page");
  assert.ok(!a.$("[data-jobadd]").closest(".k-dpanel[hidden]"), "on the Overview tab, not a hidden one");
  await a.click("[data-jobadd]");
  assert.strictEqual(sq(a.$("#mtitle").textContent), "Add A Job");
  assert.ok(!a.$("#isodfab"), "no + Log over the form");
  await a.click("#jbsave", 120); assert.ok(/⚠️ Not Saved: Give The Job A Name/.test(a.toast()), a.toast());
  a.type("#jb_name", "swap leaf litter"); a.type("#jb_rep", "w"); a.type("#jb_n", "2"); a.type("#jb_start", "2026-12-20"); a.type("#jb_note", "Oak and magnolia");
  assert.strictEqual(sq(a.$(".cj-nl").textContent), "Every How Many Weeks");
  await a.click("#jbsave", 300);
  assert.strictEqual(a.toast(), "✅ Job Added: Swap Leaf Litter · Every 2 Weeks");
  const job = bin().jobs[0];
  eq({ ...job, id: "x" }, { id: "x", name: "Swap Leaf Litter", start: "2026-12-20", every: 2, unit: "w", note: "Oak and magnolia", added: "2026-12-24" });
  assert.strictEqual(String(bin().count), "30", "the rest of the bin is kept");
  const words = (r) => [...r.querySelectorAll(".k-row-t, .k-row-sub, .cj-done")].map((e) => sq(e.textContent)).join(" ");
  assert.strictEqual(words(a.$(".cj-row")), "Swap Leaf Litter Overdue 4d Never Logged · Every 2 Weeks Oak and magnolia Done");

  // the schedule (the widget and reminders come from it, isoapp.js dueByDay): named by the job
  const d0 = card.dueSchedule(2)[0];
  assert.ok(d0.items.some((it) => it.bin === "Dairy Cow" && it.kind === "Swap Leaf Litter" && it.late === 4), JSON.stringify(d0.items));
  assert.ok(d0.named.includes("Swap Leaf Litter: Dairy Cow"));
  // Today: a Jobs section with Done; the badge counts it
  a.w.localStorage.setItem("isopod/todayView", "job"); // (Today's By Job view: a section per job; By Bin is test5801's)
  card._state.open = null; card._render(); await tick(60); await a.tab("today");
  assert.ok(a.$$(".k-sect").some((e) => /Jobs \(1\)/.test(e.textContent)), a.$$(".k-sect").map((e) => e.textContent).join("|"));
  const tb = a.$("[data-jobdo]");
  assert.ok(tb && /Swap Leaf Litter.*Dairy Cow · Overdue 4d/.test(sq(tb.closest(".k-row").textContent)));
  assert.strictEqual(tb.getAttribute("aria-label"), "Done: Swap Leaf Litter, Dairy Cow");
  const L0 = a.lists().log.length;
  await a.click(tb, 300);
  assert.strictEqual(a.toast(), "✅ Logged: Dec 24 · Dairy Cow · Note · Swap Leaf Litter");
  const e = JSON.parse(a.lists().log.slice(-1)[0].description);
  assert.strictEqual(a.lists().log.length, L0 + 1);
  eq([e.event, e.what, e.job, e.species, e.date], ["Note", "Swap Leaf Litter", job.id, "Dairy Cow", "2026-12-24"]);
  assert.ok(!a.$("[data-jobdo]"), "gone from Today");
  assert.ok(!card.dueSchedule(1)[0].items.some((it) => it.kind === "Swap Leaf Litter"));
  // the page: Due In 14d, Done Today
  await a.tab("colonies"); await a.click('[data-open="Dairy Cow"]', 150);
  assert.strictEqual(words(a.$(".cj-row")), "Swap Leaf Litter Due In 14d Done Today · Every 2 Weeks Oak and magnolia Done");
  // the page's Done logs too, with the log's Undo
  await new Promise((r) => setTimeout(r, 1600)); // (a second Done within 1.5 s is a double tap: "Already Saved")
  await a.click("[data-jobdone]", 300);
  assert.ok(/^✅ Logged: Dec 24 · Dairy Cow · Note · Swap Leaf Litter/.test(a.toast()), a.toast());

  // Edit: No Changes; a change (Undo puts it back); the same name twice is refused
  await a.click(`[data-jobedit="${job.id}"]`);
  assert.strictEqual(sq(a.$("#mtitle").textContent), "Edit Job: Swap Leaf Litter");
  await a.click("#jbsave", 150); assert.strictEqual(a.toast(), "No Changes");
  await a.click(`[data-jobedit="${job.id}"]`); a.type("#jb_n", "3"); await a.click("#jbsave", 300);
  assert.strictEqual(a.toast(), "✅ Job Saved: Swap Leaf Litter"); assert.strictEqual(bin().jobs[0].every, 3);
  await a.click("[data-jobadd]"); a.type("#jb_name", "SWAP leaf litter"); await a.click("#jbsave", 150);
  assert.ok(/Already A Job Here/.test(a.toast()));
  // Just Once
  a.type("#jb_name", "Check For Mites"); a.type("#jb_rep", "once");
  assert.ok(a.$(".cj-every").hasAttribute("hidden")); assert.strictEqual(sq(a.$(".cj-sl").textContent), "Due On");
  a.type("#jb_start", "2026-12-26"); await a.click("#jbsave", 300);
  assert.strictEqual(a.toast(), "✅ Job Added: Check For Mites · Just Once");
  const once = bin().jobs.find((j) => j.once);
  const ds = card.dueSchedule(4);
  assert.ok(!ds[0].named.some((l) => /Mites/.test(l)) && ds[2].named.includes("Check For Mites: Dairy Cow"), "due on its day only");
  await run(a, "isopod_log", { species: "Dairy Cow", event: "Note", what: "Check For Mites", job: once.id }); await tick(150);
  assert.ok(!card.dueSchedule(14).some((d) => d.named.some((l) => /Mites/.test(l))), "done: gone from every day");

  // Pause / Resume
  card._render(); await tick(60);
  await a.click(`[data-jobedit="${job.id}"]`); await a.click("[data-jobpause]", 300);
  assert.ok(/^✅ Job Paused: Swap Leaf Litter/.test(a.toast())); assert.strictEqual(bin().jobs[0].paused, true);
  assert.ok(!card.dueSchedule(60).some((d) => d.named.some((l) => /Leaf Litter/.test(l))), "paused: never due");
  await a.click(`[data-jobedit="${job.id}"]`); await a.click("[data-jobpause]", 300);
  assert.strictEqual(a.toast(), "✅ Job Resumed: Swap Leaf Litter");
  // Delete: tap twice; Undo brings it back
  await a.click(`[data-jobedit="${job.id}"]`); await a.click("[data-jobdel]", 80);
  assert.strictEqual(a.toast(), "Tap Again To Delete This Job"); assert.strictEqual(bin().jobs.length, 2);
  await new Promise((r) => setTimeout(r, 550));
  await a.click("[data-jobdel]", 300);
  assert.strictEqual(a.toast(), "🗑️ Job Deleted: Swap Leaf Litter"); eq(bin().jobs.map((j) => j.id), [once.id]);

  // the backup file keeps the bin's record whole (jobs and all)
  const it = a.lists().tanks.find((x) => x.summary === "Dairy Cow");
  assert.ok(JSON.parse(it.description).jobs.length === 1);
  console.log("test4803: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
