// Corkbark New Arrival Checklist in the app: Add An Animal's toast offers "Arrival Checklist" (beside Undo); the animal page
// shows a quiet offer card (Start Checklist / Dismiss, Dismiss has Undo); steps are big toggle rows (aria-pressed, as test1183 asks) whose numbers come
// from the species guide; checking toasts "✅ Done: <Step>" with Undo, unchecking toasts too; First Feeding logs a feed
// (Undo removes both), Weigh On Arrival opens the weigh form and is checked when it saves, Quarantine starts the animal's
// quarantine; all done → one line "Arrival Checklist Done ✓ (Dec 27)" that expands on tap. Not offered for an animal
// acquired long ago. Free (no Pro gate).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const M = require("../apps/reptile/www/rmodel.js"), RG = require("../apps/reptile/www/rguide.js");
(async () => {
  const T = await boot({}, Date.parse("2026-12-24T15:00:00"), (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; });
  const { w, $, $$, click, fill, toast, R } = T;
  const D = w.document;
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(30); };
  const go = () => $("#toastgo"), undoShown = () => !$("#toastact").classList.contains("hidden");
  const animal = (n) => R.model.animals.find((a) => a.name === n);
  const step = (k) => $(`[data-act="arrstep"][data-k="${k}"]`);
  const logs = (n, t) => R.model.logs.filter((l) => l.d.animalId === animal(n).id && l.d.type === t).length;
  // Biscuit: a snake with no species (generic steps)
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Biscuit"); await click('[data-act="pickt"][data-v="snake"]'); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added Biscuit");
  assert.ok(undoShown(), "Undo still offered"); assert.ok(!go().classList.contains("hidden")); assert.strictEqual(go().textContent, "Arrival Checklist");
  // the offer card on Biscuit's page
  await click(`[data-act="animal"][data-id="${animal("Biscuit").id}"]`);
  const card = () => $("main section.arr");
  assert.ok(card(), "offer card shown");
  assert.strictEqual(card().querySelector("h2").textContent, "📋 New Arrival Checklist", "a level-2 heading under the page's h1, like the page's sections");
  assert.strictEqual($('main [data-act="arrdismiss"]').getAttribute("aria-label"), "Dismiss New Arrival Checklist");
  assert.deepStrictEqual([...card().querySelectorAll("button")].map((b) => b.textContent), ["Start Checklist", "Dismiss"]);
  assert.ok(/^6 first-week steps for Biscuit\. Check them off as you go\.$/.test(card().querySelector("p").textContent), card().querySelector("p").textContent);
  assert.ok(!$("#sheethost .overlay"), "never a blocking popup");
  // Dismiss → toast with Undo → back
  await click('main [data-act="arrdismiss"]');
  assert.strictEqual(toast(), "✅ Arrival Checklist Dismissed"); assert.ok(undoShown()); assert.ok(!card(), "dismissed: gone");
  assert.strictEqual(animal("Biscuit").arrival.state, "dismissed");
  await click("#toastact"); await sleep(30); assert.strictEqual(toast(), "↩️ Undone"); assert.ok(card() && /Start Checklist/.test(card().textContent), "Undo brings the offer back");
  // Noodle: a ball python from the guide; the toast's Arrival Checklist opens its page with the checklist started
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Noodle"); await click('[data-act="pickst"][data-v="juv"]');
  await type("a_species", "ball python"); await click('#a_sugg [data-act="guse"]'); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added Noodle"); assert.strictEqual(go().textContent, "Arrival Checklist");
  await click("#toastgo"); await sleep(30);
  assert.strictEqual(toast(), "✅ Arrival Checklist Started"); assert.ok(undoShown());
  assert.strictEqual($("#ptitle") ? $("#ptitle").textContent : $(".apage .appbar h1, .apage h1").textContent, "Noodle");
  const BP = RG.byId("ball-python"), AB = BP.unc.includes("day") ? "About " : "";
  const want = M.arrivalSteps({ group: "snake", stage: "juv", trackWeight: true, feedMode: "schedule" }, BP, { others: true });
  const rows = $$('main [data-act="arrstep"]');
  const sp = (t) => t.replace(/\u00a0/g, " ");
  assert.deepStrictEqual(rows.map((r) => sp(r.querySelector("b").textContent)), want.map((s) => s.t), "the steps from the guide entry");
  assert.strictEqual(rows[0].querySelector("b").textContent, `Set Warm Side To ${AB}${BP.day[1]}\u00a0°F`, "no line break before °F");
  assert.ok(rows.every((r) => r.getAttribute("aria-pressed") === "false"));
  assert.ok(/0 Of 6 Done/.test(card().textContent));
  assert.strictEqual(step("feed").querySelector(".arrdue").textContent, "Day 7 · Dec 31");
  assert.strictEqual(step("weigh").querySelector(".arrdue").textContent, "Arrival Day · Dec 24");
  // check / uncheck with toasts and Undo
  await click(step("heat"));
  assert.strictEqual(toast(), `✅ Done: Set Warm Side To ${AB}${BP.day[1]} °F`); assert.ok(undoShown());
  assert.strictEqual(step("heat").getAttribute("aria-pressed"), "true");
  assert.strictEqual(D.activeElement, step("heat"), "focus stays on the step after the re-render");
  assert.strictEqual(step("heat").querySelector(".arrwhen").textContent, "Done Dec 24", "a checked step shows when");
  assert.ok(!step("heat").querySelector(".vh") && /Not Done$/.test(step("rh").textContent), "the name carries the state");
  assert.ok(step("rh").textContent.startsWith(want.find((s) => s.k === "rh").t), "the name starts with the label");
  await click("#toastact"); await sleep(30); assert.strictEqual(step("heat").getAttribute("aria-pressed"), "false", "Undo unchecks");
  await click(step("heat")); await click(step("heat"));
  assert.strictEqual(toast(), `↩️ Not Done: Set Warm Side To ${AB}${BP.day[1]} °F`); assert.ok(undoShown());
  await click(step("heat")); assert.strictEqual(step("heat").getAttribute("aria-pressed"), "true");
  // First Feeding: logs a feed; Undo removes both
  assert.strictEqual(logs("Noodle", "feed"), 0);
  await click(step("feed"));
  assert.strictEqual(toast(), "✅ Done: First Feeding After 7 Days · Feed Logged");
  assert.strictEqual(logs("Noodle", "feed"), 1); assert.strictEqual(step("feed").getAttribute("aria-pressed"), "true");
  await click("#toastact"); await sleep(30);
  assert.strictEqual(logs("Noodle", "feed"), 0, "Undo removes the feed"); assert.strictEqual(step("feed").getAttribute("aria-pressed"), "false", "and unchecks");
  await click(step("feed")); assert.strictEqual(logs("Noodle", "feed"), 1);
  // Weigh On Arrival: the weigh form, checked when it saves
  await click(step("weigh"));
  assert.strictEqual($("#shtitle").textContent, "Log For Noodle"); assert.ok($("#f_g"), "weight box");
  assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "false", "not checked until the form saves");
  fill("f_g", "250"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Noodle Weighed 250 g (8.82 oz) · Checklist: Weigh On Arrival Done");
  assert.strictEqual(logs("Noodle", "weight"), 1); assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "true");
  // Quarantine: Biscuit lives here, so it's a step; checking starts the animal's quarantine from the arrival day
  await click(step("quar"));
  assert.strictEqual(toast(), "✅ Done: Quarantine Separate From Other Animals · Quarantine Started");
  assert.strictEqual(animal("Noodle").qSince, "2026-12-24"); assert.ok(/Quarantine: Day 1 Of/.test($("main").textContent));
  // the rest, the last one three days later → one Done line with that date
  await click(step("rh"));
  T.setNow(Date.parse("2026-12-27T10:00:00")); R.refresh(); R.render();
  assert.ok(step("leave").querySelector(".arrdue").textContent === "Day 7 · Dec 31");
  await click(step("leave"));
  assert.strictEqual(toast(), "✅ Done: Leave Alone 5–7 Days Before Handling");
  const line = $('main [data-act="arrline"]');
  assert.ok(line, "done line"); assert.strictEqual(line.textContent, "Arrival Checklist Done ✓ (Dec 27)");
  assert.strictEqual(line.getAttribute("aria-expanded"), "false"); assert.ok(!step("heat"), "collapsed");
  await click(line); assert.strictEqual($('main [data-act="arrline"]').getAttribute("aria-expanded"), "true"); assert.ok(step("heat"), "expands on tap");
  await click('main [data-act="arrline"]'); assert.ok(!step("heat"));
  // the saved record carries it
  const rec = R.db.lists.animals.map((it) => JSON.parse(it.description)).find((d) => d.name === "Noodle");
  assert.strictEqual(rec.arrival.on, "2026-12-24"); assert.strictEqual(rec.arrival.state, "open"); assert.strictEqual(Object.keys(rec.arrival.done).length, 6);
  // an animal kept for years: no checklist offered
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Old Timer"); fill("a_acq", "2020-05-01"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added Old Timer"); assert.ok(go().classList.contains("hidden"), "no Arrival Checklist action");
  assert.strictEqual(animal("Old Timer").arrival, null);
  await click(`[data-act="animal"][data-id="${animal("Old Timer").id}"]`); assert.ok(!card());
  // ---- round 2 ----
  const open = async (n) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${animal(n).id}"]`); };
  // a weight logged from the page's own Weigh button checks off Weigh On Arrival; deleting that entry unchecks it
  T.setNow(Date.parse("2026-12-27T11:00:00")); R.refresh(); R.render();
  await open("Biscuit"); await click('main [data-act="arrstart"]');
  assert.strictEqual(D.activeElement, $('main [data-act="arrstep"]'), "Start puts focus on the first step");
  await click('main .qgrid [data-kind="weight"]'); fill("f_date", "2026-12-20"); fill("f_g", "90"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged (Dec 20): Biscuit Weighed 90 g (3.17 oz)", "a weight from before the arrival day doesn't count");
  assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "false");
  await click('main .qgrid [data-kind="weight"]'); fill("f_g", "95"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Biscuit Weighed 95 g (3.35 oz) · Checklist: Weigh On Arrival Done");
  assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "true"); assert.strictEqual(step("weigh").querySelector(".arrwhen").textContent, "Done Dec 27");
  const wid = R.model.logs.find((l) => l.d.animalId === animal("Biscuit").id && l.d.type === "weight" && l.d.grams === 95).d.id;
  assert.strictEqual(animal("Biscuit").arrival.by.weigh, wid, "the step remembers the entry");
  await click("#toastact"); await sleep(30); assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "false", "Undo of the weight unchecks it");
  assert.strictEqual(logs("Biscuit", "weight"), 1);
  await click('main .qgrid [data-kind="weight"]'); fill("f_g", "95"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "true");
  await click('[data-act="atab"][data-t="history"]');
  const del = () => [...D.querySelectorAll('main [data-act="dellog"]')].find((b) => b.closest(".lrow").textContent.includes("95 g"));
  await click(del()); await click(del());
  assert.strictEqual(toast(), "✅ Deleted: Biscuit Weighed · Checklist: Weigh On Arrival Not Done");
  await click('[data-act="atab"][data-t="overview"]'); assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "false");
  await click("#toastact"); await sleep(30); assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "true", "Undo of the delete checks it again");
  // a step checked by hand isn't unchecked by deleting some other weight
  await click('[data-act="atab"][data-t="history"]');
  const d90 = () => [...D.querySelectorAll('main [data-act="dellog"]')].find((b) => b.closest(".lrow").textContent.includes("90 g"));
  await click(d90()); await click(d90()); assert.strictEqual(toast(), "✅ Deleted: Biscuit Weighed");
  await click('[data-act="atab"][data-t="overview"]'); assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "true");
  // the feed a step logged: deleting it unchecks the step (Noodle's First Feeding)
  await open("Noodle"); await click('main [data-act="arrline"]');
  assert.strictEqual(step("feed").getAttribute("aria-pressed"), "true");
  await click('[data-act="atab"][data-t="history"]');
  const df = () => [...D.querySelectorAll('main [data-act="dellog"]')].find((b) => /Fed/.test(b.closest(".lrow").textContent));
  await click(df()); await click(df());
  assert.ok(/ · Checklist: First Feeding After 7 Days Not Done$/.test(toast()), toast());
  await click('[data-act="atab"][data-t="overview"]');
  assert.ok(/5 Of 6 Done/.test(card().textContent), "back to an open checklist"); assert.strictEqual(step("feed").getAttribute("aria-pressed"), "false");
  assert.strictEqual(card().querySelector("h2").textContent, "📋 New Arrival Checklist");
  // double taps (real taps): a step toggles once within 1.5 s; the step drawn where Start Checklist was ignores the second tap
  w.__trustTaps = true;
  await click(step("feed")); await click(step("feed"));
  assert.strictEqual(logs("Noodle", "feed"), 1, "one feed logged"); assert.strictEqual(step("feed").getAttribute("aria-pressed"), "true", "toggled once");
  await click('main [data-act="arrline"]'); // (all done again: expand the line)
  await open("Biscuit"); await click('[data-act="atab"][data-t="overview"]');
  await click('main [data-act="arrdismiss"]'); await click("#toastact"); await sleep(30); // Dismiss then Undo: back as it was
  assert.strictEqual(animal("Biscuit").arrival.state, "open"); assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "true");
  w.__trustTaps = false;
  await T.addAnimal("Zip"); await open("Zip"); await sleep(500); w.__trustTaps = true;
  await click('main [data-act="arrstart"]'); await click('main [data-act="arrstep"]');
  assert.ok($$('main [data-act="arrstep"]').every((b) => b.getAttribute("aria-pressed") === "false"), "a double tap on Start Checklist checks nothing");
  await sleep(650); await click('main [data-act="arrstep"]'); assert.strictEqual($('main [data-act="arrstep"]').getAttribute("aria-pressed"), "true", "a later tap does");
  w.__trustTaps = false;
  await open("Biscuit");
  // a checklist not started yet: a weight checks Weigh On Arrival quietly (the toast says nothing), shown once started
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Quiet"); await click('[data-act="pickt"][data-v="snake"]'); await click('[data-act="save"]');
  await open("Quiet"); await click('main .qgrid [data-kind="weight"]'); fill("f_g", "40"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Quiet Weighed 40 g (1.41 oz)"); assert.ok(/Start Checklist/.test(card().textContent), "still offered");
  await click('main [data-act="arrstart"]'); assert.strictEqual(step("weigh").getAttribute("aria-pressed"), "true");
  await open("Biscuit");
  // Archive hides the card; Bring Back From Archive shows it again, as it was
  await click('[data-act="atab"][data-t="details"]'); await click('main [data-act="archive"]'); await click('main [data-act="archive"]');
  assert.strictEqual(toast(), "✅ Archived Biscuit");
  await click('[data-act="atab"][data-t="overview"]'); assert.ok(!card(), "archived: no checklist");
  await click('[data-act="atab"][data-t="details"]'); await click('main [data-act="unarchive"]'); assert.strictEqual(toast(), "✅ Biscuit Is Back");
  await click('[data-act="atab"][data-t="overview"]'); assert.ok(card() && step("weigh").getAttribute("aria-pressed") === "true", "back with its checks");
  // Rename (Edit): the checklist stays, and checking still saves onto the renamed animal
  await click('.appbar [data-act="editanimal"]'); fill("a_name", "Biscuit Jr"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Saved Biscuit Jr");
  await click(step("heat")); assert.strictEqual(toast(), "✅ Done: Check Warm And Cool Sides"); assert.strictEqual(animal("Biscuit Jr").arrival.done.heat, "2026-12-27");
  // a page whose checklist can't be drawn still opens (the card is left out)
  const keep = w.ReptileModel.arrivalView; w.ReptileModel.arrivalView = () => { throw new Error("broken"); }; R.render();
  assert.ok($(".apage") && !card(), "page still shows"); w.ReptileModel.arrivalView = keep; R.render(); assert.ok(card());
  // wording: no "tick"; 48px targets
  const all = D.body.innerHTML + fs.readFileSync(path.join(WWW, "rapp.js"), "utf8").match(/function arrival[\s\S]*?\n  }/g).join("");
  assert.ok(!/\btick(ed|s)?\b/i.test(all.replace(/let tick|tick = |tick \+ 1|tick;/g, "")), "never says tick");
  const css = fs.readFileSync(path.join(WWW, "styles.css"), "utf8");
  for (const sel of [".arrstep {", ".arrline {", ".qb {", ".toast button {"]) assert.ok(new RegExp(sel.replace(/[.{]/g, "\\$&") + "[^}]*min-height: 48px").test(css), sel + " 48px");
  console.log("test1365 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
