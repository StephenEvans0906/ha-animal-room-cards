// Corkbark care guide: Use These Settings. The species page's button lists active animals linked to that species
// first, then other animals of the same type (none → it says so, with Add An Animal); picking one shows every setting
// it would change (now vs from the guide, "→ Changes" / "= Already Set") for the animal's life stage, saves through
// ReptileLogic update like Edit, toasts "✅ <Name>: Care Settings From The <Species> Guide", and Undo puts back the exact
// previous values. Feeding is left alone when it isn't on a schedule; nothing to change → it says so.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const RG = require("../apps/reptile/www/rguide.js");
(async () => {
  const T = await boot({}, undefined, (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; });
  const { w, $, $$, click, fill, toast, R } = T;
  const D = w.document;
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(30); };
  const sheet = () => $("#sheethost").textContent;
  const animal = (n) => R.model.animals.find((a) => a.name === n);
  const pick = (r) => JSON.parse(JSON.stringify({ tgt: r.tgt, feedDays: r.feedDays, preyPct: r.preyPct, species: r.species, guide: r.guide, stage: r.stage, notes: r.notes, group: r.group, feedMode: r.feedMode }));
  const BP = RG.byId("ball-python"), F = RG.fill(BP, "juv");
  // Noodle: a juvenile ball python with its own numbers
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", "Noodle");
  await click('[data-act="pickst"][data-v="juv"]');
  await type("a_species", "ball python"); await click('#a_sugg [data-act="guse"]');
  fill("a_t_tDay_0", "70"); fill("a_t_tDay_1", "75"); fill("a_t_rhNight_0", ""); fill("a_t_rhNight_1", ""); fill("a_feed", "14"); fill("a_pp_0", "8"); fill("a_pp_1", "9"); fill("a_notes", "Eats on Sundays");
  await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Added Noodle");
  // Biscuit: a snake with no species; Leafy: a lizard
  await click('[data-act="addanimal"]'); fill("a_name", "Biscuit"); await click('[data-act="pickt"][data-v="snake"]'); await click('[data-act="save"]');
  await click('[data-act="addanimal"]'); fill("a_name", "Leafy"); await click('[data-act="pickt"][data-v="lizard"]'); await click('[data-act="save"]');
  const before = pick(animal("Noodle"));
  assert.strictEqual(before.feedDays, 14); assert.deepStrictEqual(before.preyPct, [8, 9]); assert.deepStrictEqual(before.tgt.tDay, [70, 75]);
  // the species page → Use These Settings → the animal list
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]'); await sleep(30);
  await type("g_q", "ball python"); await click('#glist [data-act="gshow"][data-id="ball-python"]'); await sleep(20);
  await click('#sheethost [data-act="gapply"]');
  const hs = $$("#sheethost h3").map((h) => h.textContent);
  assert.deepStrictEqual(hs, ["Linked To Ball Python", "Other Snakes"], hs.join("|"));
  const names = $$("#sheethost [data-act=gapick]").map((b) => b.querySelector("b").textContent);
  assert.deepStrictEqual(names, ["Noodle", "Biscuit"], "linked first, then same type; the lizard isn't offered");
  // the preview
  await click(`#sheethost [data-act="gapick"][data-id="${animal("Noodle").id}"]`);
  assert.strictEqual($("#shtitle").textContent, "Noodle: Use These Settings");
  const rows = $$("#sheethost .cmp-row");
  const row = (l) => rows.find((r) => r.querySelector("b").textContent.startsWith(l));
  assert.ok(row("Day Temp").classList.contains("diff") && /→ Changes/.test(row("Day Temp").textContent) && /70–75/.test(row("Day Temp").textContent) && row("Day Temp").textContent.includes(`${F.tgt.tDay[0]}–${F.tgt.tDay[1]}`), row("Day Temp").textContent);
  assert.ok(/Not Set/.test(row("Night Humidity").textContent), "cleared value shows Not Set");
  assert.ok(/= Already Set/.test(row("Night Temp").textContent) && !row("Night Temp").classList.contains("diff"), "unchanged marked in words");
  assert.ok(row("Feeds Every (Juvenile)").textContent.includes(`${F.feedDays} Days`), "feeding for the life stage");
  assert.ok(row("Prey Size").textContent.includes(`${F.preyPct[0]}–${F.preyPct[1]}`));
  assert.ok(/Feeding is for Noodle's life stage \(Juvenile\)/.test(sheet()));
  assert.strictEqual($('#sheethost [data-act="save"]').textContent, "Use These Settings");
  // confirm → saved like Edit, with the toast
  await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Noodle: Care Settings From The Ball Python Guide");
  assert.ok(!$("#toastact").classList.contains("hidden"), "Undo offered");
  const after = pick(animal("Noodle"));
  for (const k of Object.keys(F.tgt)) assert.deepStrictEqual(after.tgt[k], F.tgt[k], k);
  assert.strictEqual(after.feedDays, F.feedDays); assert.deepStrictEqual(after.preyPct, F.preyPct);
  for (const k of ["species", "guide", "stage", "notes", "group", "feedMode"]) assert.deepStrictEqual(after[k], before[k], k + " untouched");
  // the saved record (what syncs) carries the change and a newer stamp
  const rec = R.db.lists.animals.map((it) => JSON.parse(it.description)).find((d) => d.name === "Noodle");
  assert.deepStrictEqual(rec.tgt.tDay, F.tgt.tDay);
  // Undo: the exact previous values
  await click("#toastact"); await sleep(30);
  assert.strictEqual(toast(), "↩️ Undone");
  assert.deepStrictEqual(pick(animal("Noodle")), before, "Undo puts back the exact previous values");
  // again, then nothing left to change
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]'); await sleep(20);
  await click('main [data-act="gshow"][data-id="ball-python"]'); await sleep(20);
  await click('#sheethost [data-act="gapply"]'); await click(`#sheethost [data-act="gapick"][data-id="${animal("Noodle").id}"]`); await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Noodle: Care Settings From The Ball Python Guide");
  await click('main [data-act="gshow"][data-id="ball-python"]'); await sleep(20);
  await click('#sheethost [data-act="gapply"]'); await click(`#sheethost [data-act="gapick"][data-id="${animal("Noodle").id}"]`);
  assert.ok(/Noodle already has these settings\./.test(sheet()), sheet());
  assert.ok(!$('#sheethost [data-act="save"]'), "no confirm when nothing changes");
  await click('#sheethost [data-act="close"]');
  // Biscuit: no life stage → adult feeding; not linked, so species and guide stay empty
  const FA = RG.fill(BP, "adult");
  await click('main [data-act="gshow"][data-id="ball-python"]'); await sleep(20);
  await click('#sheethost [data-act="gapply"]'); await click(`#sheethost [data-act="gapick"][data-id="${animal("Biscuit").id}"]`);
  assert.ok(/Biscuit has no life stage set, so feeding uses the adult guide\./.test(sheet()));
  await click('#sheethost [data-act="save"]');
  assert.strictEqual(toast(), "✅ Biscuit: Care Settings From The Ball Python Guide");
  assert.strictEqual(animal("Biscuit").feedDays, FA.feedDays); assert.strictEqual(animal("Biscuit").guide, ""); assert.strictEqual(animal("Biscuit").species, "");
  // no animal of that type: it says so and offers Add An Animal
  const frog = RG.data().find((e) => e.g === "Frog");
  await type("g_q", frog.n); await click(`#glist [data-act="gshow"][data-id="${frog.id}"]`); await sleep(20);
  await click('#sheethost [data-act="gapply"]');
  assert.ok(/No active amphibians to use the .+ guide on yet\./.test(sheet()), sheet());
  assert.ok($('#sheethost [data-act="addanimal"]'));
  await click('#sheethost [data-act="close"]');
  console.log("test1302 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
