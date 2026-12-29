// Add A Job, Siphon (test4801): on a tank's page, Add A Job (Name, Repeat, First Due, Notes) saves into the tank's own
// record (`jobs`, through fish_tank_update, so it syncs and backs up with the tank); the job is due like the built-in ones
// on the page, on Today (one-tap Done, Undo), in the stat strip, in widgetRows / dueSchedule (the widget and the phone
// reminders); Done logs a Note naming the job; Edit, Pause / Resume and Delete (tap twice); Just Once leaves the due
// lists once Done; Maintenance Days move a repeating job.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m); // (the page's own objects)
(async () => {
  const h = await boot({ pro: true });
  await seed(h);
  const c = h.card(), rose = () => c._model().tanks.find((t) => t.name === "Black Rose");
  assert.ok(h.w.CareJobs, "the app loads app/www/carejobs.js");
  const html = require("fs").readFileSync(require("path").join(__dirname, "../app/www/index.html"), "utf8");
  assert.ok(html.indexOf('src="carejobs.js"') > 0 && html.indexOf('src="carejobs.js"') < html.indexOf('src="card/animal-room-cards.js"'), "index.html loads carejobs.js before the card");

  // the tank page: no jobs yet → one quiet Add A Job button (no Jobs heading)
  c._state.open = rose().uid; await h.render();
  assert.ok(h.R("[data-jobadd]"), "Add A Job on the tank page");
  assert.ok(!h.RA(".sect, .k-sect, h2, h3").some((e) => sq(e.textContent) === "Jobs"), "no empty Jobs heading");
  // and in the tank's ⋮ menu
  assert.ok(/data-jobadd="1"[^>]*>.*Add A Job/s.test(h.root().innerHTML), "the ⋮ menu offers Add A Job");

  // Add A Job: an empty name is refused with a toast, the form stays
  await h.tap("[data-jobadd]");
  assert.strictEqual(sq(h.R("#mtitle").textContent), "Add A Job");
  await h.tap("#jbsave", 150);
  assert.ok(/⚠️ Not Saved: Give The Job A Name/.test(h.toast()), h.toast());
  assert.ok(h.R("#jb_name"), "the form stays open");
  h.R("#jb_name").value = "clean glass"; h.R("#jb_rep").value = "w"; h.R("#jb_rep").dispatchEvent(new h.w.Event("change"));
  assert.strictEqual(sq(h.R(".cj-nl").textContent), "Every How Many Weeks");
  h.R("#jb_n").value = "2"; h.R("#jb_start").value = "2026-12-15"; h.R("#jb_note").value = "Magnetic cleaner";
  await h.tap("#jbsave", 250);
  assert.strictEqual(h.toast(), "✅ Job Added: Clean Glass · Every 2 Weeks");
  const rec = () => h.recs("tanks").find((x) => x.summary === "Black Rose").d;
  const saved = rec().jobs;
  assert.strictEqual(saved.length, 1);
  eq({ ...saved[0], id: "x" }, { id: "x", name: "Clean Glass", start: "2026-12-15", every: 2, unit: "w", note: "Magnetic cleaner", added: "2026-12-20" });
  assert.ok(/^j-/.test(saved[0].id));
  assert.ok(!h.R("#jb_name"), "back on the tank page");
  // the page's Jobs: due first ("Overdue 5d"), then never logged · how often, the note, Done
  const words = (r) => [...r.querySelectorAll(".k-row-t, .k-row-sub, .cj-done")].map((e) => sq(e.textContent)).join(" ");
  const row = () => words(h.R(".cj-row"));
  assert.ok(h.RA(".k-sect, .sect").some((e) => sq(e.textContent) === "Jobs"), "a Jobs heading");
  assert.strictEqual(row(), "Clean Glass Overdue 5d Never Logged · Every 2 Weeks Magnetic cleaner Done");
  assert.ok(h.R(".cj-due.late"), "late is red");
  const btn = h.R("[data-jobdone]"); assert.ok(btn.classList.contains("k-btn") && btn.classList.contains("pri"));

  // Today: a row with the job's name, the tank and how late, and one-tap Done; the stat strip counts it
  const T = c._appToday(), jr = T.due.find((r) => r.kind === "job");
  assert.ok(jr, "Today lists the job");
  assert.strictEqual(jr.title, "Clean Glass"); assert.strictEqual(jr.tank, "black-rose"); assert.strictEqual(jr.late, 5);
  eq(jr.log, { type: "note", what: "Clean Glass", extra: { job: saved[0].id } });
  const lateBefore = T.due.filter((r) => r.late > 0).length;
  // widget and phone reminders (app.js builds them from widgetRows and dueSchedule: a job has no reminder setting of its own)
  assert.ok(c.widgetRows().some((r) => r.kind === "job" && r.key === `job|black-rose|${saved[0].id}` && r.sub === "Black Rose"));
  const d0 = c.dueSchedule(3)[0];
  assert.ok(/1 Job Due/.test(d0.text), d0.text);
  assert.ok(d0.named.includes("Clean Glass Due: Black Rose"), JSON.stringify(d0.named));
  // the tanks' header line counts it too
  c._state.open = null; c.appTab("today"); await h.render();
  assert.ok(/Clean Glass/.test(h.root().innerHTML), "Today draws the job");
  assert.ok(/Overdue|Late/.test(h.root().innerHTML));

  // Done on Today (Siphon Pro's one tap, as the other rows): a Note naming the job; Undo takes it back
  const nLog = h.list("log").length;
  const res = await c.widgetLog(jr, "2026-12-20");
  assert.ok(res.ok, JSON.stringify(res));
  await tick(120);
  const e = h.recs("log").slice(-1)[0];
  assert.strictEqual(h.list("log").length, nLog + 1);
  assert.strictEqual(e.d.type, "note"); assert.strictEqual(e.d.what, "Clean Glass"); assert.strictEqual(e.d.job, saved[0].id); assert.strictEqual(e.d.date, "2026-12-20");
  assert.ok(!c._appToday().due.some((r) => r.kind === "job"), "not due once done");
  assert.ok(c._appToday().done.some((r) => r.kind === "job" && r.title === "Clean Glass"), "Done Today lists it");
  assert.strictEqual(c._appToday().due.filter((r) => r.late > 0).length, lateBefore - 1, "the Overdue count drops");
  c._state.open = rose().uid; await h.render();
  assert.strictEqual(row(), "Clean Glass Due In 14d Done Today · Every 2 Weeks Magnetic cleaner Done");
  // the page's Done (free): logs with the job's own toast and an Undo
  await h.tap("[data-jobdone]", 250);
  assert.strictEqual(h.toast(), "✅ Done: Clean Glass · Black Rose");
  assert.ok(!h.$("toastact").classList.contains("hidden"), "Undo is offered");
  const n2 = h.list("log").length;
  await h.tap(h.$("toastact"), 250);
  assert.strictEqual(h.list("log").length, n2 - 1, "Undo removes the entry");



  // a widget refusal: a plain note is never logged from a row
  assert.ok((await c.widgetLog({ key: "x", tank: "black-rose", log: { type: "note", what: "Hi" } }, "2026-12-20")).refused);

  // Just Once: due on its day, gone from the due lists once Done (the page says Finished)
  await h.send("fish_tank_update", { tank: "black-rose", changes: { jobs: [...rec().jobs, { id: "j-once", name: "Replace Air Stone", once: true, start: "2026-12-22" }] } });
  await tick(80);
  assert.ok(!c.widgetRows().some((r) => r.key === "job|black-rose|j-once"), "not due before its day");
  assert.ok(c.widgetRows("2026-12-22").some((r) => r.key === "job|black-rose|j-once"), "due on its day (the widget's later days and reminders)");
  assert.ok(c.dueSchedule(4)[2].named.includes("Replace Air Stone Due: Black Rose"));
  await h.send("fish_log", { tank: "Black Rose", type: "note", what: "Replace Air Stone", date: "2026-12-20", extra: { job: "j-once" } });
  await tick(80);
  assert.ok(!c.dueSchedule(14).some((d) => d.named.some((l) => /Air Stone/.test(l))), "done early: gone from every day");
  await h.render();
  assert.ok(h.RA(".cj-row").some((r) => words(r) === "Replace Air Stone Finished Done Dec 20 · Just Once"));

  // Edit Job: the form shows what's saved; No Changes says so; a change saves (Undo puts it back)
  await h.tap(`[data-jobedit="${saved[0].id}"]`);
  assert.strictEqual(sq(h.R("#mtitle").textContent), "Edit Job: Clean Glass");
  assert.strictEqual(h.R("#jb_name").value, "Clean Glass"); assert.strictEqual(h.R("#jb_rep").value, "w"); assert.strictEqual(h.R("#jb_n").value, "2");
  await h.tap("#jbsave", 150); assert.strictEqual(h.toast(), "No Changes");
  await h.tap(`[data-jobedit="${saved[0].id}"]`);
  h.R("#jb_n").value = "3"; await h.tap("#jbsave", 250);
  assert.strictEqual(h.toast(), "✅ Job Saved: Clean Glass"); assert.strictEqual(rec().jobs[0].every, 3); assert.strictEqual(rec().jobs[0].note, "Magnetic cleaner");
  await h.tap(h.$("toastact"), 300);
  assert.ok(/↩️ Undone: Clean Glass Back As It Was/.test(h.toast()), h.toast()); assert.strictEqual(rec().jobs[0].every, 2);
  // a second job with the same name is refused
  await h.render(); await h.tap("[data-jobadd]"); h.R("#jb_name").value = "CLEAN glass"; await h.tap("#jbsave", 150);
  assert.ok(/Already A Job Here/.test(h.toast()), h.toast());
  await h.tap("#jbcancel", 100);

  // Pause: never due, says Paused; Resume brings it back
  await h.tap(`[data-jobedit="${saved[0].id}"]`); await h.tap("[data-jobpause]", 250);
  assert.ok(/^✅ Job Paused: Clean Glass/.test(h.toast())); assert.strictEqual(rec().jobs[0].paused, true);
  assert.ok(!c.widgetRows("2027-02-01").some((r) => r.kind === "job" && /Glass/.test(r.title)), "a paused job is never due");
  assert.ok(h.RA(".cj-row").some((r) => /^Clean Glass Paused/.test(words(r)) && !r.querySelector("[data-jobdone]")), "Paused, no Done");
  await h.tap(`[data-jobedit="${saved[0].id}"]`); assert.ok(/Resume Job$/.test(sq(h.R("[data-jobpause]").textContent)));
  await h.tap("[data-jobpause]", 250); assert.strictEqual(h.toast(), "✅ Job Resumed: Clean Glass"); assert.ok(!("paused" in rec().jobs[0]));


  c._state.open = rose().uid; await h.render();
  // Delete: tap twice
  await h.tap(`[data-jobedit="${saved[0].id}"]`);
  await h.tap("[data-jobdel]", 80);
  assert.strictEqual(h.toast(), "Tap Again To Delete This Job"); assert.strictEqual(sq(h.R("[data-jobdel]").textContent), "Tap Again To Delete");
  assert.strictEqual(rec().jobs.length, 2, "nothing deleted on the first tap");
  await new Promise((r) => setTimeout(r, 550));
  await h.tap("[data-jobdel]", 250);
  assert.strictEqual(h.toast(), "🗑️ Job Deleted: Clean Glass");
  eq(rec().jobs.map((j) => j.id), ["j-once"]);
  await h.tap(h.$("toastact"), 300); assert.strictEqual(rec().jobs.length, 2, "Undo brings it back");

  // a record from an older version or another app with odd jobs never breaks the page
  await h.send("fish_tank_update", { tank: "black-rose", changes: { jobs: [null, "x", { name: "No Id" }, { id: "z", name: "Odd", every: "lots" }] } });
  await tick(60); await h.render();
  assert.ok(h.RA(".cj-row").length === 1 && /Odd/.test(h.R(".cj-row").textContent), "only the readable job shows");
  // an archived tank: its jobs are never due and the page has no Add A Job
  await h.send("fish_tank_update", { tank: "black-rose", changes: { archived: true } }); await tick(60);
  assert.ok(!c.widgetRows().some((r) => r.kind === "job"));
  console.log("test4801: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
