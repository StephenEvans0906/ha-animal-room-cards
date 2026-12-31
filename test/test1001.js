// Corkbark polish (apps/reptile/www): the screens in a fake browser. Adding a frog (typing a frog species picks
// Amphibian: feeding Log Only, no weights, humidity targets first), its quick buttons (Humidity, no Refused / Shed /
// In Blue / Weigh), insect feedings with How Many and Dusted, a Temp / Humidity reading checked against targets,
// target checks in the sheet, a chameleon with feeding not tracked, the Animals summary, type chips and sections, and
// the "More From One More Tank Studio" row (Siphon and Leaflitter open Google Play). Every save: a toast.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(__dirname, "../apps/reptile/www");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(store = {}, nowMs = Date.parse("2026-12-24T15:00:00")) {
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  Object.keys(store).forEach((k) => w.localStorage.setItem(k, store[k]));
  w.__now = () => nowMs; w.__noDownload = true; w.__reptileManualStart = true;
  w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  for (const f of ["config.js", "reptilelogic.js", "rmodel.js", "rstore.js", "rapp.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  await w.__reptileStart();
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = w.document.getElementById(id); assert.ok(el, "no field " + id); el.value = v; };
  const change = (id, v) => { fill(id, v); w.document.getElementById(id).dispatchEvent(new w.Event("change", { bubbles: true })); };
  const toast = () => w.document.getElementById("toastmsg").textContent;
  const err = () => (w.document.getElementById("sherr") || {}).textContent || "";
  return { w, $, $$, click, fill, change, toast, err, R: w.__reptile };
}
const quick = (t) => t.$$(".qgrid button").map((b) => b.lastChild.textContent.trim());
(async () => {
  const t = await boot();
  // first run: the app icon, three steps, no "reptile" where it means any animal
  assert.ok(t.$(".empty .hero-logo")); assert.ok(/Snakes, lizards, frogs and more/.test(t.$("main").textContent)); assert.ok(!/reptile/i.test(t.$("main").textContent));
  // a frog: typing the species picks Amphibian's defaults (Log Only, no weights, humidity targets first)
  await t.click('main [data-act="addanimal"]');
  t.fill("a_name", "azul"); t.change("a_species", "blue dart frog");
  assert.strictEqual(t.$('[data-act="pickf"][aria-pressed="true"]').dataset.v, "log"); assert.strictEqual(t.$("#a_tw").checked, false);
  assert.ok(t.$("#a_tgts input").id.startsWith("a_t_rhDay"), "humidity first for a frog");
  // targets: one half of a pair, then min over max, are refused
  t.fill("a_t_rhDay_0", "70"); await t.click('[data-act="save"]'); assert.ok(/Day Humidity: Enter Both Min And Max/.test(t.err()), t.err());
  t.fill("a_t_rhDay_1", "60"); await t.click('[data-act="save"]'); assert.ok(/Day Humidity: Min Is More Than Max/.test(t.err()), t.err());
  t.fill("a_t_rhDay_1", "90"); t.fill("a_t_rhNight_0", "80"); t.fill("a_t_rhNight_1", "120"); await t.click('[data-act="save"]'); assert.ok(/Night Humidity Max: Enter A Number/.test(t.err()), t.err());
  t.fill("a_t_rhNight_0", ""); t.fill("a_t_rhNight_1", ""); t.fill("a_prey", "fruit flies");
  await t.click('[data-act="save"]'); assert.strictEqual(t.toast(), "✅ Added Azul");
  let a = t.R.model.byId.azul;
  assert.strictEqual(a.group, "amphibian"); assert.strictEqual(a.feedMode, "log"); assert.strictEqual(a.trackWeight, false); assert.strictEqual(JSON.stringify(a.tgt.rhDay), "[70,90]"); assert.strictEqual(a.tgt.rhNight, undefined);
  // its page: Fed, Humidity, Care, Note, More (no Refused / Weigh / Shed / In Blue), a feeding line without a schedule
  await t.click('[data-act="animal"][data-id="azul"]');
  assert.deepStrictEqual(quick(t), ["Fed", "Humidity", "Care", "Note", "More"]);
  assert.ok(/Feeding\s*Logged, No Schedule/.test(t.$("main").textContent)); assert.ok(!/Last Shed|Weight/.test(t.$(".kv").textContent));
  assert.strictEqual(t.$(".status").textContent, "No Feeds Logged Yet");
  // an insect feeding: the food chips fill Prey; How Many and Dusted are kept; Log Only never makes it due
  await t.click('.qgrid [data-act="quickfeed"]'); assert.ok(/Logged: Azul Fed/.test(t.toast()));
  await t.click('.qgrid [data-act="log"][data-kind="more"]');
  assert.ok(!t.$('[data-act="pickk"][data-v="blue"]') && !t.$('[data-act="pickk"][data-v="shed"]') && !t.$('[data-act="pickk"][data-v="weight"]'), "no In Blue / Shed / Weight for a frog");
  await t.click('[data-act="pickprey"][data-v="Springtails"]'); assert.strictEqual(t.$("#f_prey").value, "Springtails");
  t.fill("f_cnt", "0"); await t.click('[data-act="save"]'); assert.ok(/How Many: Enter A Whole Number/.test(t.err()), t.err());
  t.fill("f_cnt", "40"); t.$("#f_dust").checked = true; await t.click('[data-act="save"]');
  assert.ok(/Logged: Azul Fed/.test(t.toast()), t.toast());
  const feed = t.R.model.byId.azul.logs.filter((l) => l.d.type === "feed").pop().d;
  assert.strictEqual(feed.prey, "Springtails"); assert.strictEqual(feed.count, 40); assert.strictEqual(feed.dusted, true);
  await t.click('[data-act="atab"][data-t="history"]'); assert.ok(/40 Springtails · Dusted/.test(t.$("main").textContent));
  assert.strictEqual(t.R.model.dueCount, 0); assert.strictEqual(t.R.model.byId.azul.status, "log");
  // a Temp / Humidity reading: empty refused; 55% by day is under 70–90% → a warning on the page and on Today
  await t.click('.qgrid [data-act="log"][data-kind="reading"]');
  assert.ok(t.$("#f_rh").compareDocumentPosition(t.$("#f_tf")) & 4, "humidity box first for a frog");
  await t.click('[data-act="save"]'); assert.ok(/Enter The Humidity, The Temperature, Or Both/.test(t.err()));
  t.fill("f_rh", "101"); await t.click('[data-act="save"]'); assert.ok(/Humidity: Enter A Number/.test(t.err()));
  t.fill("f_rh", "55"); await t.click('[data-act="pickn"][data-v="0"]'); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "⚠️ Logged, Out Of Range: Azul 55% Humidity (Day Target 70–90%)"); // (said as it's logged: test5931)
  await t.click('[data-act="atab"][data-t="overview"]');
  assert.ok(/Humidity Low: 55% \(Day Target 70–90%\)/.test(t.$("main").textContent)); assert.ok(/Last Reading\s*55% Humidity · Today/.test(t.$(".kv").textContent));
  // Undo takes the reading back
  await t.click("#toastact"); await sleep(30); assert.ok(!/Humidity Low/.test(t.$("main").textContent));
  // a chameleon, feeding not tracked: no Fed / Refused, Log opens on Care, never due, no freezer use
  await t.click('[data-act="back"]'); await t.click('.appbar [data-act="addanimal"]');
  t.fill("a_name", "Ziggy"); t.change("a_species", "veiled chameleon"); await t.click('[data-act="pickf"][data-v="none"]');
  assert.ok(t.$("#a_tgts input").id.startsWith("a_t_tDay"), "temperature first for a lizard");
  t.fill("a_t_rhDay_0", "40"); t.fill("a_t_rhDay_1", "50"); t.fill("a_t_rhNight_0", "80"); t.fill("a_t_rhNight_1", "100"); t.fill("a_care_mist", "1");
  await t.click('[data-act="save"]'); assert.strictEqual(t.toast(), "✅ Added Ziggy");
  a = t.R.model.byId.ziggy; assert.strictEqual(a.group, "lizard"); assert.strictEqual(a.feedMode, "none"); assert.strictEqual(a.noFeedTracking, true); assert.strictEqual(a.trackWeight, true);
  await t.click('[data-act="animal"][data-id="ziggy"]');
  assert.deepStrictEqual(quick(t), ["Weigh", "Shed", "Care", "Temp / RH", "Note", "More"]);
  assert.ok(!/Last Fed/.test(t.$(".kv").textContent)); assert.ok(/Feeding\s*Not Tracked/.test(t.$(".kv").textContent));
  await t.click('.qgrid [data-act="log"][data-kind="more"]'); assert.strictEqual(t.$('[data-act="pickk"][aria-pressed="true"]').dataset.v, "care"); assert.ok(!t.$('[data-act="pickk"][data-v="feed"]'));
  await t.click('[data-act="close"]');
  // a snake keeps every button
  await t.click('[data-act="back"]'); await t.click('.appbar [data-act="addanimal"]'); t.fill("a_name", "Pip"); t.change("a_species", "ball python"); await t.click('[data-act="save"]');
  await t.click('[data-act="animal"][data-id="pip"]'); assert.deepStrictEqual(quick(t), ["Fed", "Refused", "Weigh", "Shed", "In Blue", "Care", "Temp / RH", "Note", "More"]);
  // Animals: summary, type chips with counts, sections; a chip filters
  await t.click('[data-act="back"]');
  assert.deepStrictEqual(t.$$('[data-act="agroup"]').map((b) => b.textContent.replace(/\s+/g, " ").trim()), ["All 3", "Snakes 1", "Lizards 1", "Amphibians 1"]);
  assert.deepStrictEqual(t.$$(".gsect").map((h) => h.textContent.trim()), ["🐍 Snakes", "🦎 Lizards", "🐸 Amphibians"]);
  assert.ok(/3\s*Animals/.test(t.$(".summary").textContent));
  await t.click('[data-act="agroup"][data-g="amphibian"]'); assert.deepStrictEqual(t.$$("main .acard").map((c) => c.dataset.id), ["azul"]); assert.ok(!t.$(".gsect"));
  // the studio row: Siphon and Leaflitter open their Google Play pages (E3 #9)
  await t.click('[data-act="tab"][data-t="more"]');
  assert.ok(/More From One More Tank Studio/.test(t.$("main").textContent));
  await t.click('[data-act="studio"][data-id="siphon"]'); assert.strictEqual(t.w.__lastOpen, "https://play.google.com/store/apps/details?id=app.siphon.tanks"); assert.strictEqual(t.toast(), "⭐ Opening Siphon On Google Play…");
  await t.click('[data-act="studio"][data-id="leaflitter"]'); assert.strictEqual(t.w.__lastOpen, "https://play.google.com/store/apps/details?id=app.onemoretank.isopods"); assert.strictEqual(t.toast(), "⭐ Opening Leaflitter On Google Play…");
  assert.ok(t.$$(".studio img").every((i) => fs.existsSync(path.join(WWW, i.getAttribute("src")))), "studio icons are in www/img");
  // a backup round trip keeps types, feeding modes, targets and readings
  const before = JSON.stringify(t.R.db.lists);
  const text = await t.R.db.exportBackup(new Date());
  const t2 = await boot(); t2.R.importText(text); await sleep(20); await t2.click('[data-act="save"]');
  assert.strictEqual(JSON.stringify(t2.R.db.lists), before); assert.strictEqual(t2.R.model.byId.azul.feedMode, "log");
  console.log("test1001 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
