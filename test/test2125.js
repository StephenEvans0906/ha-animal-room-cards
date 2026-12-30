// Corkbark Fed sheet: dusting chips and greens picks. An insect eater's Fed shows Dusting (Plain · Calcium · Calcium + D3 ·
// Multivitamin) starting on the powder used last (Plain at first; an older "Dusted" feed reads as Calcium); never needed to
// save, a Refused has none. The toast and the log line name the powder; the entry keeps dusted: true for older readers.
// The quick Fed (animal page and Today) logs no powder (corktrust #4); Fed With… starts on the remembered one. The animal page shows "Dusting:
// D3 Last: Today". Plant eaters (a bearded dragon, a tortoise) get greens picks (Salad, Collards, Squash, CGD, Fruit), the
// dragon with insects after them, starting on what was fed last. A snake's Fed is unchanged.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({}, Date.parse("2026-12-20T15:00:00"));
  const { $, $$, click, fill, toast, R, setNow } = T;
  const add = async (name, type, f = {}) => { await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click(`[data-act="pickt"][data-v="${type}"]`); await click('[data-act="save"]'); assert.strictEqual(toast(), `✅ Added ${name}`); };
  const a = (n) => R.model.animals.find((x) => x.name === n);
  const page = async (n) => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${a(n).id}"]`); };
  const openFed = async (n, kind = "feed") => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${a(n).id}"]`); await click(kind === "feed" ? '.qgrid [data-act="log"][data-kind="more"]' : `.qgrid [data-act="log"][data-kind="${kind}"]`); if (kind === "feed") await click('[data-act="pickk"][data-v="feed"]'); };
  const dustOn = () => { const b = $('[data-act="pickdust"][aria-pressed="true"]'); return b ? b.textContent : null; };
  const picks = () => $$('[data-act="pickprey"]').map((b) => b.textContent);
  const lastLog = (n) => R.model.logs.filter((l) => l.d.animalId === a(n).id).pop();
  await add("Pip", "amphibian", { a_prey: "Fruit Flies" });
  // Fed: Dusting chips, Plain at first
  await openFed("Pip");
  assert.deepStrictEqual($$('[data-act="pickdust"]').map((b) => b.textContent), ["Plain", "Calcium", "Calcium + D3", "Multivitamin"]);
  assert.strictEqual(dustOn(), "Plain"); assert.ok(!$("#f_dust"), "the chips replace the old checkbox");
  for (const b of $$('[data-act="pickdust"]')) assert.ok(b.closest('[role="group"]').getAttribute("aria-label") === "Dusting");
  await click('[data-act="pickdust"][data-v="d3"]'); assert.strictEqual(dustOn(), "Calcium + D3");
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pip Fed · Calcium + D3");
  assert.strictEqual(lastLog("Pip").d.dust, "d3"); assert.strictEqual(lastLog("Pip").d.dusted, true);
  // the History line names the powder
  await click('[data-act="atab"][data-t="history"]'); assert.ok(/Calcium \+ D3/.test($("main").textContent));
  // next time it starts on Calcium + D3; Refused has no chips
  await openFed("Pip"); assert.strictEqual(dustOn(), "Calcium + D3"); await click('[data-act="close"]');
  await page("Pip"); await click('.qgrid [data-act="log"][data-kind="more"]'); await click('[data-act="pickk"][data-v="refuse"]');
  assert.ok(!$('[data-act="pickdust"]'), "Refused: no dusting"); await click('[data-act="close"]');
  // the quick Fed logs no dusting (corktrust #4: the log never claims a powder nobody gave); Fed With… still starts on the last one
  setNow(Date.parse("2026-12-22T15:00:00")); R.refresh(); R.render();
  await page("Pip");
  await click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]');
  assert.strictEqual(toast(), "✅ Logged: Pip Fed"); assert.strictEqual(lastLog("Pip").d.dust, undefined);
  // Plain saves as plain and isn't called dusted
  await openFed("Pip"); await click('[data-act="pickdust"][data-v="plain"]'); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pip Fed"); assert.strictEqual(lastLog("Pip").d.dusted, false);
  // the animal page's facts
  await click('[data-act="atab"][data-t="overview"]');
  const kv = () => { const s = [...$("main .kv").children].flatMap((x) => (x.classList.contains("k-kv") ? [...x.children] : [x])).map((x) => x.textContent); /* (the kit's key / value rows: one .k-kv per pair) */ const o = {}; for (let i = 0; i < s.length; i += 2) o[s[i]] = s[i + 1]; return o; };
  assert.strictEqual(kv().Dusting, "D3 Last: 2 Days Ago");
  // an older entry's "dusted: true" starts the chips on Calcium
  await add("Old Frog", "amphibian");
  await R.lock(async () => { const L = R.db.lists.log; L.push({ uid: "u-old", summary: "old", status: "needs_action", description: JSON.stringify({ id: "app-old", animalId: a("Old Frog").id, type: "feed", date: "2026-12-21", sortKey: Date.parse("2026-12-21"), ts: 1, dusted: true, v: 1 }) }); await R.db.save(); });
  R.refresh(); R.render();
  await openFed("Old Frog"); assert.strictEqual(dustOn(), "Calcium"); await click('[data-act="close"]');
  // a bearded dragon: greens first, then insects; dusting too
  await add("Sunny", "lizard", { a_species: "Bearded Dragon", a_prey: "Dubia Roaches" });
  await openFed("Sunny");
  assert.deepStrictEqual(picks().slice(0, 5), ["Salad", "Collards", "Squash", "CGD", "Fruit"]); assert.ok(picks().includes("Dubia Roaches"));
  assert.strictEqual($("#f_prey").value, "Dubia Roaches", "first time: the animal's own prey");
  await click('[data-act="pickprey"][data-v="Collards"]'); assert.strictEqual($("#f_prey").value, "Collards");
  await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Logged: Sunny Fed");
  await openFed("Sunny"); assert.strictEqual($("#f_prey").value, "Collards", "remembers the last food");
  assert.strictEqual($('[data-act="pickprey"][aria-pressed="true"]').textContent, "Collards"); await click('[data-act="close"]');
  // a tortoise: greens only
  await add("Shelly", "turtle", { a_species: "Russian Tortoise" });
  await openFed("Shelly"); assert.deepStrictEqual(picks(), ["Salad", "Collards", "Squash", "CGD", "Fruit"]); assert.ok($('[data-act="pickdust"]')); await click('[data-act="close"]');
  // a snake: no picks, no dusting (unchanged)
  await add("Noodle", "snake", { a_prey: "Small Mouse" });
  await openFed("Noodle"); assert.ok(!$('[data-act="pickprey"]') && !$('[data-act="pickdust"]')); await click('[data-act="close"]');
  console.log("test2125 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
