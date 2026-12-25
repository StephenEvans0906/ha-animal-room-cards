// Health Log (test2021): Log Something's Health kind (and the Log sheet's Health tile) opens a case: Symptom chips, Which
// Animals (optional), What You See (optional, but a case needs a symptom or words), date. Open cases show in the tank
// page's Health section (Overview) with Ongoing · Day N, 📷 Add Photo (entry:<id>), 💊 Start Treatment, ✅ Recovered and
// Lost, and on Today. Start Treatment opens Treatment tied to the case (`health` on the course); Recovered closes it with
// Undo; Lost opens Loss on Disease for that animal and logging it closes the case as Lost. Edit Entry has Outcome.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, RA, card } = h;
  const tank = () => card()._model().tanks.find((t) => t.name === "Black Rose");
  const cases = () => h.recs("log").filter((x) => x.d.type === "health");
  const page = async (ttab, more = {}) => { Object.assign(card()._state, { open: tank().uid, ttab, modal: null, logSheet: false, ...more }); card()._skipIds = null; await h.render(); };
  // the Log sheet has a Health tile; it opens Log Something on Health
  Object.assign(card()._state, { open: null, modal: null, logSheet: true, logTank: tank().uid, logMulti: false }); await h.render();
  const tile = R('[data-logkind="health"]'); assert.ok(tile && /Health/.test(tile.textContent), "Log sheet: Health");
  await h.tap(tile, 120);
  assert.strictEqual(R("#ev").value, "health", "Log Something on Health");
  assert.strictEqual(card()._state.ttab, "log");
  const syms = RA("[data-hlsym]").map((b) => b.textContent);
  assert.ok(["White Spots", "Clamped Fins", "Gasping", "Not Eating"].every((x) => syms.includes(x)), `symptoms: ${syms}`);
  assert.ok(/Which Animals \(Optional\)/.test(R("#f_what").closest("label").textContent), "Which Animals is optional");
  assert.ok(/What You See \(Optional\)/.test(R("#fnote").closest("label").textContent));
  // nothing picked or typed: refused, nothing saved
  await h.tap("#logbtn", 200);
  assert.ok(/⚠️ .*Pick A Symptom Or Say What You See/.test(h.toast()), h.toast()); assert.strictEqual(cases().length, 0);
  await h.tap('[data-hlsym="White Spots"]'); await h.tap('[data-hlsym="Clamped Fins"]'); await h.tap('[data-hlsym="Gasping"]'); await h.tap('[data-hlsym="Gasping"]');
  R("#f_what").value = "Ember Tetras"; R("#fnote").value = "Two fish, salt grains on fins";
  R("#fdate").value = "2026-12-17"; await h.tap("#logbtn", 250);
  let c = cases()[0];
  assert.ok(c, "a case was opened");
  assert.strictEqual(JSON.stringify(c.d.symptoms), JSON.stringify(["White Spots", "Clamped Fins"]), c.description);
  assert.ok(c.d.what === "Ember Tetras" && c.d.date === "2026-12-17" && !c.d.outcome && c.d.tankId === tank().id, c.description);
  assert.ok(/Health · Ember Tetras · White Spots, Clamped Fins$/.test(c.summary), c.summary);
  assert.ok(/✅ Logged: .*Health/.test(h.toast()) && !h.$("toastact").classList.contains("hidden"), `toast with Undo: ${h.toast()}`);
  // the tank page's Health section
  await page("overview");
  const blk = R(".hlblock"); assert.ok(blk, "Health section on Overview");
  const t = h.sq(blk.textContent);
  assert.ok(t.includes("White Spots, Clamped Fins · Ember Tetras") && t.includes("Ongoing · Day 4") && t.includes("Since"), t);
  assert.ok(R("[data-hltreat]") && R("[data-hlrec]") && R("[data-hllost]"), "Start Treatment, Recovered, Lost");
  // Today lists it
  Object.assign(card()._state, { open: null, appTab: "today", modal: null }); card().appTab && card().appTab("today"); await h.render();
  const tr = R('#thealth')?.closest("section"); assert.ok(tr, "Today: Health");
  assert.ok(h.sq(tr.textContent).includes("White Spots, Clamped Fins · Ember Tetras") && h.sq(tr.textContent).includes("Black Rose · Day 4"), h.sq(tr.textContent));
  await h.tap(tr.querySelector("[data-open]"), 120);
  assert.strictEqual(card()._state.open, tank().uid, "a Today row opens its tank");
  // Start Treatment: Treatment form tied to the case
  await page("overview");
  await h.tap("[data-hltreat]", 150);
  assert.strictEqual(R("#ev").value, "treat"); assert.strictEqual(card()._state.ttab, "log");
  assert.ok(/For Health Case: White Spots, Clamped Fins/.test(R(".hlfor").textContent), "says which case");
  R("#f_what").value = "Ich-X"; R("#f_days").value = "5"; await h.tap("#logbtn", 250);
  const course = h.recs("log").find((x) => x.d.type === "treat");
  assert.ok(course && course.d.health === c.d.id, `course tied to the case: ${course && course.description}`);
  await page("overview");
  assert.ok(/💊 Ich-X · Day 1 Of 5/.test(R(".hlblock").textContent), h.sq(R(".hlblock").textContent));
  assert.ok(!R("[data-hltreat]"), "no second Start Treatment while a course runs");
  // Recovered, with Undo
  await h.tap("[data-hlrec]", 300);
  c = cases()[0];
  assert.ok(c.d.outcome === "recovered" && c.d.closed === "2026-12-20", c.description);
  assert.ok(/✅ Health Case Closed: Recovered/.test(h.toast()) && !h.$("toastact").classList.contains("hidden"), h.toast());
  await page("overview");
  assert.ok(/Recovered/.test(R(".hlblock").textContent) && !R("[data-hlrec]"), "shown as Recovered this week");
  h.$("toastact").click(); await h.tick(300);
  c = cases()[0]; assert.ok(!c.d.outcome && c.d.closed == null, `Undo opened it again: ${c.description}`);
  assert.ok(/Open Again/.test(h.toast()), h.toast());
  // Lost: Loss form on Disease for that animal; logging it closes the case
  await page("overview");
  await h.tap("[data-hllost]", 150);
  assert.strictEqual(R("#ev").value, "loss");
  assert.strictEqual(R('[data-lcause="disease"]').getAttribute("aria-pressed"), "true", "Disease picked");
  assert.strictEqual(R("#f_what_sel").value, "Ember Tetras", "that animal picked");
  R("#f_count").value = "1"; await h.tap("#logbtn", 400);
  const loss = h.recs("log").filter((x) => x.d.type === "loss").slice(-1)[0];
  assert.ok(loss.d.cause === "disease" && loss.d.health === c.d.id, loss.description);
  c = cases()[0]; assert.ok(c.d.outcome === "lost" && c.d.closed === "2026-12-20", c.description);
  assert.ok(/Health Case Closed: Lost/.test(h.toast()), h.toast());
  assert.strictEqual(card().hlOpenAll().length, 0, "nothing open");
  // Edit Entry: Outcome (Ongoing opens it again and clears the closing date)
  assert.ok(card()._editFields(c.d).some((x) => x[0] === "outcome"));
  await page("log");
  Object.assign(card()._state, { editLog: c.uid, editLogEid: "todo.fish_log" }); await h.render();
  assert.strictEqual(R("#le_outcome").value, "lost");
  R("#le_outcome").value = ""; await h.tap("#lesave", 300);
  c = cases()[0]; assert.ok(!c.d.outcome && c.d.closed == null, c.description);
  // a photo key per case, counted as attached
  assert.strictEqual(card()._hlKey(c.d.id), `entry:${c.d.id}`);
  assert.ok(card()._phAttached()(`entry:${c.d.id}`), "its photos are attached");
  // the dashboard's tank popup has the section too (no app layout)
  console.log("test2021 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
