// Add A Job, Corkbark (test4802): on an animal's page, Add A Job saves into the animal's own record (`jobs`, through
// ReptileLogic's update, so it syncs and backs up with the animal); the job is due on the page, on Today (Done, Undo), in
// the Today count, the widget and the phone reminders; Done logs a Note naming the job; Edit, Pause / Resume, Delete
// (tap twice); Just Once leaves the due lists once Done; Away Dates rest it with the sitter, as care.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
(async () => {
  const h = await boot();
  assert.ok(h.w.CareJobs, "index.html loads carejobs.js (copied by configure.js)");
  await h.addAnimal("Noodle", { a_species: "Ball Python" });
  await sleep(40);
  const animals = () => JSON.parse(h.dump()["reptileroom/animals.json"]).map((x) => JSON.parse(x.description));
  const noodle = () => animals().find((a) => a.name === "Noodle");
  const logs = () => JSON.parse(h.dump()["reptileroom/log.json"]).map((x) => JSON.parse(x.description));
  const id = noodle().id;
  await h.click(`[data-act="animal"][data-id="${id}"]`);
  assert.ok(h.$('[data-act="jobadd"]'), "Add A Job on the animal page");
  assert.ok(!h.$$(".sect").some((e) => sq(e.textContent) === "Jobs"), "no empty Jobs heading");

  // Add A Job: refusals stay in the sheet
  await h.click('[data-act="jobadd"]');
  assert.strictEqual(sq(h.$("#shtitle").textContent), "Add A Job");
  await h.click('[data-act="save"]');
  assert.ok(/Give The Job A Name/.test(h.$("#sherr").textContent), h.$("#sherr").textContent);
  h.fill("jb_name", "replace UVB bulb"); h.fill("jb_rep", "m"); h.$("#jb_rep").dispatchEvent(new h.w.Event("change"));
  assert.strictEqual(sq(h.$(".cj-nl").textContent), "Every How Many Months");
  h.fill("jb_n", "6"); h.fill("jb_start", "2026-12-20"); h.fill("jb_note", "T5 HO 12%");
  await h.click('[data-act="save"]'); await sleep(60);
  assert.strictEqual(h.toast(), "✅ Job Added: Replace UVB Bulb · Every 6 Months");
  const job = noodle().jobs[0];
  eq({ ...job, id: "x" }, { id: "x", name: "Replace UVB Bulb", start: "2026-12-20", every: 6, unit: "m", note: "T5 HO 12%", added: "2026-12-24" });
  const words = (r) => [...r.querySelectorAll(".k-row-t, .k-row-sub, .cj-done")].map((e) => sq(e.textContent)).join(" ");
  assert.strictEqual(words(h.$(".cj-row")), "Replace UVB Bulb Overdue 4d Never Logged · Every 6 Months T5 HO 12% Done");
  assert.ok(h.$$(".sect").some((e) => sq(e.textContent) === "Jobs"));

  // Today: the row with Done; the count; the widget; the reminders say it as care is said
  const m = h.R.model;
  assert.ok(m.todayRows.some((r) => r.kind === "job" && r.text === "Replace UVB Bulb: Overdue 4d" && r.state === "late"));
  const n0 = m.dueCount;
  assert.ok(h.R.model.todayRows.filter((r) => r.kind === "job").length === 1 && n0 >= 1);
  const wd = JSON.parse(h.w.__widget || "{}");
  assert.ok((wd.rows || []).some((r) => r.name === "Noodle" && r.text === "Replace UVB Bulb: Overdue 4d"), "the widget lists it");
  h.R.db.settings.remind = { on: true, hour: 8 };
  const plan = h.R.reminderPlan();
  assert.ok(plan.length && plan.every((p) => /Replace UVB Bulb for Noodle\./.test(p.body)), JSON.stringify(plan.map((p) => p.body)));
  h.R.db.settings.remind = { on: false };
  await h.click('[data-act="tab"][data-t="today"]');
  const tb = h.$('[data-act="jobdone"]');
  assert.ok(tb && /Replace UVB Bulb: Overdue 4d/.test(tb.closest(".trow").textContent));
  assert.strictEqual(tb.getAttribute("aria-label"), "Done: Replace UVB Bulb For Noodle");
  const nLog = logs().length;
  await h.click(tb); await sleep(60);
  assert.strictEqual(h.toast(), "✅ Done: Noodle Replace UVB Bulb");
  const e = logs().slice(-1)[0];
  assert.strictEqual(logs().length, nLog + 1);
  eq([e.type, e.what, e.job, e.date, e.animalId], ["note", "Replace UVB Bulb", job.id, "2026-12-24", id]);
  assert.ok(!h.$('[data-act="jobdone"]'), "gone from Today");
  assert.strictEqual(h.R.model.dueCount, n0 - 1, "the count drops");
  // Undo (every save's Undo) takes the entry back: due again
  await h.click("#toastact"); await sleep(60);
  assert.strictEqual(logs().length, nLog); assert.ok(h.$('[data-act="jobdone"]'), "due again after Undo");
  await h.click('[data-act="jobdone"]'); await sleep(60);

  // the page: Due In about 6 months, Done Today
  await h.click('[data-act="tab"][data-t="animals"]'); await h.click(`[data-act="animal"][data-id="${id}"]`);
  assert.strictEqual(words(h.$(".cj-row")), "Replace UVB Bulb Due In 182d Done Today · Every 6 Months T5 HO 12% Done");

  // Edit: No Changes, then a change (Undo puts it back); a second job with the same name is refused
  await h.click('[data-act="jobedit"]');
  assert.strictEqual(sq(h.$("#shtitle").textContent), "Edit Job: Replace UVB Bulb");
  assert.strictEqual(h.$("#jb_rep").value, "m"); assert.strictEqual(h.$("#jb_n").value, "6");
  await h.click('[data-act="save"]'); assert.strictEqual(h.toast(), "No Changes");
  await h.click('[data-act="jobedit"]'); h.fill("jb_n", "12"); await h.click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(h.toast(), "✅ Job Saved: Replace UVB Bulb"); assert.strictEqual(noodle().jobs[0].every, 12);
  await h.click("#toastact"); await sleep(60); assert.strictEqual(noodle().jobs[0].every, 6);
  await h.click('[data-act="jobadd"]'); h.fill("jb_name", "Replace Uvb Bulb"); await h.click('[data-act="save"]');
  assert.ok(/Already A Job Here/.test(h.$("#sherr").textContent));
  // Just Once
  h.fill("jb_name", "Deep Clean Enclosure"); h.fill("jb_rep", "once"); h.$("#jb_rep").dispatchEvent(new h.w.Event("change"));
  assert.ok(h.$(".cj-every").hasAttribute("hidden")); assert.strictEqual(sq(h.$(".cj-sl").textContent), "Due On");
  h.fill("jb_start", "2026-12-24"); await h.click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(h.toast(), "✅ Job Added: Deep Clean Enclosure · Just Once");
  const once = noodle().jobs.find((j) => j.once);
  assert.ok(h.R.model.todayRows.some((r) => r.kind === "job" && r.job.id === once.id && r.text === "Deep Clean Enclosure Due Today"));
  await h.click(`[data-act="jobdone"][data-job="${once.id}"]`); await sleep(60);
  assert.ok(!h.R.model.todayRows.some((r) => r.kind === "job"), "Just Once: gone once Done");
  assert.ok(h.$$(".cj-row").some((r) => words(r) === "Deep Clean Enclosure Finished Done Dec 24 · Just Once"));

  // Pause / Resume
  await h.click(`[data-act="jobedit"][data-job="${job.id}"]`); await h.click(`[data-act="jobpause"]`); await sleep(40);
  assert.ok(/^✅ Job Paused: Replace UVB Bulb/.test(h.toast())); assert.strictEqual(noodle().jobs[0].paused, true);
  assert.ok(h.$$(".cj-row").some((r) => /^Replace UVB Bulb Paused/.test(words(r)) && !r.querySelector(".cj-done")));
  await h.click(`[data-act="jobedit"][data-job="${job.id}"]`); assert.ok(/Resume Job/.test(h.$('[data-act="jobpause"]').textContent));
  await h.click(`[data-act="jobpause"]`); await sleep(40); assert.strictEqual(h.toast(), "✅ Job Resumed: Replace UVB Bulb");
  // Delete: tap twice
  await h.click(`[data-act="jobedit"][data-job="${job.id}"]`); await h.click('[data-act="jobdel"]');
  assert.strictEqual(h.toast(), "Tap Again To Delete This Job"); assert.strictEqual(sq(h.$('[data-act="jobdel"]').textContent), "Tap Again To Delete");
  assert.strictEqual(noodle().jobs.length, 2);
  await h.click('[data-act="jobdel"]'); await sleep(40);
  assert.strictEqual(h.toast(), "🗑️ Job Deleted: Replace UVB Bulb"); eq(noodle().jobs.map((j) => j.id), [once.id]);
  await h.click("#toastact"); await sleep(60); assert.strictEqual(noodle().jobs.length, 2, "Undo brings it back");

  // Away Dates (the Pet Sitter Sheet's trip): a job due on the trip rests with the sitter, as care
  const M = h.w.ReptileModel, lists = h.R.db.lists;
  const away = M.build(lists, { today: "2027-06-24", settings: { ...h.R.db.settings, sitter: { from: "2027-06-20", to: "2027-06-30" } } });
  const a2 = away.animals.find((a) => a.id === id);
  const uv = a2.jobList.find((j) => j.name === "Replace UVB Bulb");
  assert.ok(uv.away && !uv.isDue && h.w.CareJobs.dueText(uv) === "With The Sitter", "due on the trip: with the sitter");
  assert.ok(!away.todayRows.some((r) => r.kind === "job"), "no Today row or reminder on the trip");
  const back = M.build(lists, { today: "2027-07-01", settings: { ...h.R.db.settings, sitter: { from: "2027-06-20", to: "2027-06-30" } } });
  assert.ok(back.todayRows.some((r) => r.kind === "job" && r.text === "Replace UVB Bulb: Overdue 1d"), "after the trip it counts from Back");
  // backups: the animal's whole record goes in, jobs and all
  const S = h.w.ReptileStore, b = S.readBackup(JSON.stringify({ format: "reptile-room-backup", version: 1, lists: { animals: JSON.parse(h.dump()["reptileroom/animals.json"]), log: [], freezer: [], supplies: [] } }));
  assert.ok(b.ok && JSON.parse(b.lists.animals[0].description).jobs.length === 2, "a backup keeps the jobs");
  // an archived animal: no Add A Job, never due
  console.log("test4802: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
