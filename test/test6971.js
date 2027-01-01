// Reptiles card Add A Job (test6971, Duet E17 #2): Corkbark's Add A Job jobs (an animal's `jobs`) show on the dashboard's
// Reptiles card as on the Fish Room and Isopod Grove cards: in the animal popup (Jobs, with Done, Edit, Pause, Delete and
// ➕ Add A Job), on the main page's Care list and in dueSchedule, worked out by app/www/carejobs.js as Corkbark does
// (rmodel.js jobList). Done logs a Note naming the job (`job` = its id), as Corkbark; each button says it worked or didn't.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const rig = require("./reptile-rig.js");
const RM = require("../apps/reptile/www/rmodel.js");
const J = JSON.stringify;
const CJSRC = fs.readFileSync(path.join(__dirname, "../app/www/carejobs.js"), "utf8");
const jobs = [{ id: "j1", name: "Soak", every: 3, unit: "d", start: "2026-12-20" }, { id: "j2", name: "Vet Check", once: true, start: "2026-12-30" }, { id: "j3", name: "Deep Clean", every: 1, unit: "m", start: "2027-01-05" }];
const seed = () => ({
  "todo.reptiles": [{ uid: "r1", summary: "Rex", description: { id: "rex", species: "Ball Python", feedDays: 7, added: "2026-10-01", jobs } }, { uid: "r2", summary: "Nova", description: { id: "nova", species: "Corn Snake", feedDays: 7 } }],
  "todo.reptile_log": [{ uid: "l1", summary: "feed", description: { id: "e1", animalId: "rex", type: "feed", date: "2026-12-26", sortKey: Date.parse("2026-12-26T16:00:00Z") } }, { uid: "l2", summary: "soak", description: { id: "e2", animalId: "rex", type: "note", what: "Soak", job: "j1", date: "2026-12-23", sortKey: Date.parse("2026-12-23T16:00:00Z") } }],
});
(async () => {
  const r = rig.make(seed(), { now: Date.parse("2026-12-31T19:00:00Z") });
  r.w.eval(CJSRC); // (the dashboard bundle has app/www/carejobs.js: build/build.js parts)
  r.card._mc = null; r.card._render(); await r.ready();
  // the same job states as Corkbark's model on the same lists
  r.w.eval("globalThis.CareJobs = window.CareJobs"); global.CareJobs = r.w.CareJobs;
  const app = RM.build({ animals: r.data["todo.reptiles"], log: r.data["todo.reptile_log"], freezer: [] }, { today: "2026-12-31", settings: { feedDay: 6 } });
  const rexApp = app.animals.find((a) => a.id === "rex"), rex = r.card._model().animals.find((a) => a.id === "rex");
  assert.strictEqual(J(rex.jobList.map((j) => [j.id, j.next, j.isDue, j.left])), J(rexApp.jobList.map((j) => [j.id, j.next, j.isDue, j.left])), "the same jobs and due dates as Corkbark");
  // due today: Soak (done Dec 23, every 3 days: Overdue 5d) and Vet Check (Just Once, Dec 30); Deep Clean not yet
  const today = r.card.dueSchedule(7);
  const jt = today[0].items.filter((x) => x.kind === "job").map((x) => `${x.what}:${x.late}`);
  assert.strictEqual(J(jt), J(["Soak:5", "Vet Check:1"]), "today's jobs, with days late");
  assert.ok(today[5].items.some((x) => x.kind === "job" && x.what === "Deep Clean"), "a job due later is on its day");
  assert.ok(today[0].named.includes("Soak Due: Rex"), "the header's words");
  const page = r.text();
  assert.ok(/📋 Soak ?Rex \(5d\)/.test(page) && /📋 Vet Check ?Rex \(1d\)/.test(page), "the main page's Care list names the jobs: " + page.slice(page.indexOf("🌿 Care"), page.indexOf("🌿 Care") + 120));
  // the popup: Jobs, due first, with Done
  await r.click('[data-open="r1"]', 30);
  let m = r.modal();
  assert.ok(m.includes("Jobs") && m.includes("Soak") && m.includes("Overdue 5d") && m.includes("Deep Clean") && m.includes("➕ Add A Job"), "the popup's Jobs block: " + m.slice(m.indexOf("Jobs"), m.indexOf("Jobs") + 200));
  // Done: a Note naming the job, Undo offered
  await r.click('[data-jobdone="j1"]', 60);
  const c = r.scriptCalls("reptile_log").pop();
  assert.strictEqual(J(c.data), J({ animal: "Rex", type: "note", what: "Soak", extra: { job: "j1" } }), "Done logs a Note naming the job");
  assert.ok(/^✅ Logged/.test(r.last()) && r.lastT().action, "a toast with Undo: " + r.last());
  assert.ok(!r.card.dueSchedule(1)[0].items.some((x) => x.what === "Soak"), "Soak isn't due once done");
  // Done failing says so
  r.fail.reptile_log = 1;
  await r.click('[data-jobdone="j2"]', 60);
  assert.ok(/^⚠️/.test(r.last()), "a failed Done says so: " + r.last());
  // Add A Job: the shared form; saved on the animal's record through reptile_update
  await r.click("[data-jobadd]", 30);
  assert.ok(r.$("jb_name") && r.modal().includes("Add A Job"), "the Add A Job form");
  await r.click("#jbsave", 60);
  assert.strictEqual(r.last(), "⚠️ Not Saved: Give The Job A Name");
  r.$("jb_name").value = "check humidity gauge"; r.$("jb_rep").value = "w"; r.$("jb_rep").dispatchEvent(new r.w.Event("change"));
  r.$("jb_n").value = "2"; r.$("jb_start").value = "2027-01-02";
  await r.click("#jbsave", 80);
  assert.strictEqual(r.last(), "✅ Job Added: Check Humidity Gauge · Every 2 Weeks", r.last());
  const rec = r.animal("Rex");
  assert.strictEqual(rec.jobs.length, 4); assert.strictEqual(rec.jobs[3].name, "Check Humidity Gauge"); assert.strictEqual(rec.jobs[3].unit, "w");
  assert.ok(rec.species === "Ball Python" && rec.feedDays === 7, "the rest of the record kept");
  assert.ok(!r.$("jb_name") && r.modal().includes("Check Humidity Gauge"), "back on the popup, the job listed");
  // Undo takes the job away again
  await r.lastT().action.action(); await r.tick(60);
  assert.strictEqual(r.animal("Rex").jobs.length, 3, "Undo removed it"); assert.ok(/^↩️ Undone/.test(r.last()), r.last());
  // Edit: no changes says so; Pause; Delete needs a second tap
  await r.click('[data-jobedit="j3"]', 30);
  assert.strictEqual(r.$("jb_name").value, "Deep Clean");
  await r.click("#jbsave", 60); assert.strictEqual(r.last(), "No Changes");
  await r.click('[data-jobedit="j3"]', 30); await r.click("[data-jobpause]", 80);
  assert.ok(/^✅ Job Paused: Deep Clean/.test(r.last()), r.last()); assert.strictEqual(r.animal("Rex").jobs[2].paused, true);
  await r.click('[data-jobedit="j3"]', 30);
  await r.click("[data-jobdel]", 30); assert.strictEqual(r.last(), "Tap Again To Delete This Job");
  r.advance(1000); await r.click("[data-jobdel]", 80);
  assert.strictEqual(r.last().startsWith("🗑️ Job Deleted: Deep Clean"), true, r.last());
  assert.ok(!r.animal("Rex").jobs.some((j) => j.id === "j3"));
  // a save Home Assistant refuses says so and keeps the form
  await r.click("[data-jobadd]", 30); r.$("jb_name").value = "Weigh Water Bowl";
  r.fail.reptile_update = 1; await r.click("#jbsave", 80);
  assert.ok(/^⚠️ Not Saved: /.test(r.last()) && r.$("jb_name"), "refused: said, form kept: " + r.last());
  // ✕ goes back to the popup, not out of it
  await r.click("#close", 30);
  assert.ok(!r.$("jb_name") && r.modal().includes("Rex"), "✕ back to Rex's popup");
  // an animal with no jobs has just the add button; archived animals none
  await r.click("#close", 30); await r.click('[data-open="r2"]', 30);
  assert.ok(!r.modal().includes("Jobs ") && r.q("[data-jobadd]"), "no jobs: only ➕ Add A Job");
  console.log("test6971 ok");
})().catch((e) => { console.error(e); process.exit(1); });
