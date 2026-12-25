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
  assert.strictEqual(card().querySelector("h3").textContent, "📋 New Arrival Checklist");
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
  const BP = RG.byId("ball-python");
  const want = M.arrivalSteps({ group: "snake", stage: "juv", trackWeight: true, feedMode: "schedule" }, BP, { others: true });
  const rows = $$('main [data-act="arrstep"]');
  assert.deepStrictEqual(rows.map((r) => r.querySelector("b").textContent), want.map((s) => s.t), "the steps from the guide entry");
  assert.ok(rows[0].querySelector("b").textContent === `Set Warm Side To About ${BP.day[1]} °F`);
  assert.ok(rows.every((r) => r.getAttribute("aria-pressed") === "false"));
  assert.ok(/0 Of 6 Done/.test(card().textContent));
  assert.strictEqual(step("feed").querySelector(".arrdue").textContent, "Day 7 · Dec 31");
  assert.strictEqual(step("weigh").querySelector(".arrdue").textContent, "Arrival Day · Dec 24");
  // check / uncheck with toasts and Undo
  await click(step("heat"));
  assert.strictEqual(toast(), `✅ Done: Set Warm Side To About ${BP.day[1]} °F`); assert.ok(undoShown());
  assert.strictEqual(step("heat").getAttribute("aria-pressed"), "true");
  await click("#toastact"); await sleep(30); assert.strictEqual(step("heat").getAttribute("aria-pressed"), "false", "Undo unchecks");
  await click(step("heat")); await click(step("heat"));
  assert.strictEqual(toast(), `↩️ Not Done: Set Warm Side To About ${BP.day[1]} °F`); assert.ok(undoShown());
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
  assert.strictEqual(toast(), "✅ Logged: Noodle Weighed 250 g (8.82 oz) · Done: Weigh On Arrival");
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
  // wording: no "tick"; 48px targets
  const all = D.body.innerHTML + fs.readFileSync(path.join(WWW, "rapp.js"), "utf8").match(/function arrival[\s\S]*?\n  }/g).join("");
  assert.ok(!/\btick(ed|s)?\b/i.test(all.replace(/let tick|tick = |tick \+ 1|tick;/g, "")), "never says tick");
  const css = fs.readFileSync(path.join(WWW, "styles.css"), "utf8");
  for (const sel of [".arrstep {", ".arrline {", ".qb {", ".toast button {"]) assert.ok(new RegExp(sel.replace(/[.{]/g, "\\$&") + "[^}]*min-height: 48px").test(css), sel + " 48px");
  console.log("test1365 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
