// Corkbark live feeder cultures in the app: More → "Freezer & Feeders"; the page keeps the frozen sizes and adds Live
// Cultures (an empty state with Add A Culture, no new tab or top-level button). Adding Fruit Flies fills Restart Every 14;
// Dubia fills Feed / Water Every 3. Their due jobs join Today's Needs Doing (Done / Restarted right there), Plenty / Low /
// Crashed chips, Fed / Watered and Restarted each toast with Undo, Edit and Delete. Cultures ride in the backup file
// (settings.cultures), a restore brings them back (with Undo Restore), and an older backup without them still loads.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const day = (d) => Date.parse(`2026-12-${d}T15:00:00`);
  const T = await boot({}, day(10));
  const { $, $$, click, fill, toast, R, setNow } = T;
  const undo = async () => { await click("#toastact"); await sleep(30); assert.strictEqual(toast(), "↩️ Undone"); };
  await T.addAnimal("Azul");
  await click('[data-act="tab"][data-t="more"]');
  assert.ok(/Freezer & Feeders/.test($('[data-act="more:freezer"]').textContent));
  await click('[data-act="more:freezer"]');
  assert.strictEqual($(".appbar h1").textContent, "Freezer & Feeders");
  assert.ok(/Live Cultures/.test($("main").textContent));
  assert.ok($('main [data-act="cfadd"]'), "empty state offers Add A Culture");
  assert.ok($('main [data-act="fzadd"]'), "the freezer's own empty state stays");
  // add Fruit Flies: the kind's usual restart is filled in
  await click('main [data-act="cfadd"]');
  assert.strictEqual($("#shtitle").textContent, "Add A Culture");
  assert.strictEqual($('[data-act="cfkind"][aria-pressed="true"]').dataset.v, "ff");
  assert.strictEqual($("#cf_restart").value, "14"); assert.strictEqual($("#cf_care").value, "");
  fill("cf_name", "flies #1"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added Flies #1");
  assert.ok($('.appbar [data-act="cfadd"]'), "➕ Culture in the page's bar once there is one");
  // a Dubia colony: picking the kind fills Feed / Water Every 3, the typed name stays
  await click('.appbar [data-act="cfadd"]'); fill("cf_name", "Dubia Colony");
  await click('[data-act="cfkind"][data-v="dubia"]');
  assert.strictEqual($("#cf_name").value, "Dubia Colony"); assert.strictEqual($("#cf_care").value, "3"); assert.strictEqual($("#cf_restart").value, "");
  fill("cf_start", "2026-12-07"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added Dubia Colony");
  // a duplicate name is refused, said how to fix it
  await click('.appbar [data-act="cfadd"]'); fill("cf_name", "Dubia colony"); await click('[data-act="save"]');
  assert.ok(/Already On The List/.test($("#sherr").textContent)); await click('[data-act="close"]');
  // Today: Dubia's feed / water is due (Dec 10), with Done
  await click('[data-act="tab"][data-t="today"]');
  const row = (re) => $$(".trow").find((r) => re.test(r.textContent));
  assert.ok(!row(/Flies #1/), "not due yet");
  const d = row(/Dubia Colony: Feed \/ Water/); assert.ok(d, $("main").textContent);
  assert.ok(/Live Cultures/.test(d.querySelector(".tn").textContent));
  await click(d.querySelector('[data-act="cfcare"]'));
  assert.strictEqual(toast(), "✅ Dubia Colony: Fed / Watered"); assert.ok(!row(/Dubia Colony/));
  await undo(); assert.ok(row(/Dubia Colony/), "Undo brings the row back");
  await click(row(/Dubia Colony/).querySelector('[data-act="cfcare"]'));
  // 14 days on: the flies need restarting
  setNow(day(24)); R.refresh(); R.render();
  const f = row(/Flies #1: Restart Due Today/); assert.ok(f, $("main").textContent);
  await click(f.querySelector('[data-act="cfrestart"]'));
  assert.strictEqual(toast(), "✅ Flies #1: Restarted Today"); assert.ok(!row(/Flies #1/));
  assert.strictEqual(R.db.settings.cultures.find((c) => c.name === "Flies #1").started, "2026-12-24");
  // the page: levels and Crashed
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:freezer"]');
  const card = (n) => $$(".card.cult").find((c) => c.textContent.includes(n));
  assert.ok(/Started Today/.test(card("Flies #1").textContent) && /Restart Every 14 Days · Next Jan 7, 2027/.test(card("Flies #1").textContent), card("Flies #1").textContent);
  await click(card("Flies #1").querySelector('[data-act="cflevel"][data-v="crashed"]'));
  assert.strictEqual(toast(), "✅ Flies #1: Marked Crashed · Tap Restarted When You Start A New One");
  assert.strictEqual(card("Flies #1").querySelector('[aria-pressed="true"]').textContent, "Crashed");
  await click('[data-act="tab"][data-t="today"]'); assert.ok(row(/Flies #1: Crashed/));
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:freezer"]');
  await click(card("Flies #1").querySelector('[data-act="cflevel"][data-v="crashed"]'));
  assert.strictEqual(toast(), "Flies #1 Is Already Marked Crashed");
  await click(card("Flies #1").querySelector('[data-act="cflevel"][data-v="low"]')); assert.strictEqual(toast(), "✅ Flies #1: Marked Low");
  // Edit and Delete (with Undo)
  await click(card("Dubia Colony").querySelector('[data-act="cfedit"]'));
  assert.strictEqual($("#shtitle").textContent, "Edit Dubia Colony"); assert.strictEqual($("#cf_care").value, "3");
  fill("cf_care", "4"); await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Saved Dubia Colony");
  assert.ok(/Feed \/ Water Every 4 Days/.test(card("Dubia Colony").textContent));
  await click(card("Dubia Colony").querySelector('[data-act="cfedit"]')); await click('[data-act="cfdel"]');
  assert.strictEqual(toast(), "✅ Deleted Dubia Colony"); assert.ok(!card("Dubia Colony")); await undo(); assert.ok(card("Dubia Colony"));
  // every button on the page is a real target with a name
  for (const b of $$("main button")) assert.ok(b.textContent.trim() || b.getAttribute("aria-label"), b.outerHTML);
  // the More row says how many cultures
  await click('[data-act="tab"][data-t="more"]'); assert.ok(/2 Live Cultures/.test($('[data-act="more:freezer"]').textContent));
  // cultures don't count as animals (Free stays 5)
  assert.strictEqual(R.model.active.length, 1);
  // backup → restore on another phone; then an older backup without cultures
  const text = await R.db.exportBackup(new Date(day(24)));
  assert.strictEqual(JSON.parse(text).settings.cultures.length, 2);
  const T2 = await boot({}, day(24));
  T2.R.importText(text); await sleep(30); await T2.click('#sheethost [data-act="save"]'); await sleep(60);
  assert.deepStrictEqual([...T2.R.db.settings.cultures.map((c) => c.name)].sort(), ["Dubia Colony", "Flies #1"]);
  assert.ok(!T2.$("#toastact").classList.contains("hidden"), "Undo Restore offered");
  const old = JSON.parse(text); delete old.settings.cultures;
  const T3 = await boot({}, day(24));
  T3.R.importText(JSON.stringify(old)); await sleep(30); await T3.click('#sheethost [data-act="save"]'); await sleep(60);
  assert.strictEqual(T3.R.model.animals.length, 1);
  await T3.click('[data-act="tab"][data-t="more"]'); await T3.click('[data-act="more:freezer"]');
  assert.ok(T3.$('main [data-act="cfadd"]'), "no cultures: the empty state");
  console.log("test2121 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
