// Reptile app screens with the care guide and keeper tools, in a fake browser: the guide loads only when first needed;
// typing a species asks "Is This Ball Python?", Use Its Care Info fills feeding, prey % and targets (the Hatchling stage
// refills feeding and prey %), every box editable and checked; a feed from the freezer records the feeder's grams and
// takes one out; the Prey Size card; a stuck shed flags; payday settings and "Saturday After Payday" on Today;
// quarantine countdown and End; the Care Guide screen's search and species page; every action confirmed by a toast.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(__dirname, "../apps/reptile/www");
const BP = require("../apps/reptile/www/rguide-data.js").find((e) => e.id === "ball-python");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.__now = () => Date.parse("2026-12-24T15:00:00"); w.__noDownload = true; w.__reptileManualStart = true;
  w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  let loads = 0;
  w.__guideLoader = async () => { loads++; for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); };
  for (const f of ["config.js", "reptilelogic.js", "rmodel.js", "rstore.js", "rapp.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  await w.__reptileStart();
  const D = w.document, $ = (s) => D.querySelector(s), R = w.__reptile;
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = D.getElementById(id); assert.ok(el, "no field " + id); el.value = v; };
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(30); };
  const val = (id) => D.getElementById(id).value;
  const same = (x, y, m) => assert.strictEqual(JSON.stringify(x), JSON.stringify(y), m);
  const toast = () => D.getElementById("toastmsg").textContent;
  const main = () => $("main").textContent;
  assert.strictEqual(loads, 0, "the guide isn't loaded at start-up"); assert.ok(!w.ReptileGuide);
  // a feeder size with its weight
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:freezer"]'); await click('main [data-act="fzadd"]');
  fill("z_name", "small hoppers"); fill("z_qty", "20"); fill("z_grams", "abc"); await click('[data-act="save"]');
  assert.ok(/Each Weighs: Enter A Number/.test($("#sherr").textContent), $("#sherr").textContent);
  fill("z_grams", "10"); await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Added Small Hoppers");
  assert.ok(/10 g \(0\.35 oz\) Each/.test(main()), main());
  // add an animal from the guide
  await click('[data-act="tab"][data-t="animals"]'); await click('main [data-act="addanimal"]');
  fill("a_name", "pip"); await type("a_species", "pastel ball python");
  assert.strictEqual(loads, 1, "loaded on first use");
  assert.ok(/Is This Ball Python \(Python regius\)\?/.test($("#a_sugg").textContent), $("#a_sugg").textContent);
  await click('#a_sugg [data-act="guse"]');
  assert.strictEqual(toast(), "📖 Ball Python Care Info Filled In: Change Anything Before Saving");
  assert.strictEqual(val("a_species"), "Ball Python"); assert.strictEqual(val("a_guide"), "ball-python");
  assert.strictEqual(val("a_feed"), "21"); assert.strictEqual(val("a_pp_0"), "5"); assert.strictEqual(val("a_t_tDay_0"), String(BP.day[0])); assert.strictEqual(val("a_t_bask_1"), String(BP.bask[1]));
  assert.ok(/Using The Ball Python Care Guide/.test($("#a_sugg").textContent));
  await click('[data-act="pickst"][data-v="baby"]');
  assert.strictEqual(val("a_feed"), "6"); assert.strictEqual(val("a_pp_0"), "10"); assert.strictEqual(val("a_pp_1"), "15");
  assert.strictEqual(toast(), "📖 Hatchling Feeding And Prey Size From The Ball Python Guide");
  // editable and checked
  fill("a_feed", "7"); fill("a_t_tNight_1", ""); await click('[data-act="save"]');
  assert.ok(/Night Temp: Enter Both Min And Max/.test($("#sherr").textContent), $("#sherr").textContent);
  fill("a_t_tNight_1", "80"); fill("a_pp_0", "20"); await click('[data-act="save"]');
  assert.ok(/Prey Size: Min Is More Than Max/.test($("#sherr").textContent));
  fill("a_pp_0", "10"); D.getElementById("a_fz").value = "small_hoppers"; await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Added Pip");
  let a = R.model.animals[0];
  same([a.species, a.guide, a.group, a.stage, a.feedDays, a.sched], ["Ball Python", "ball-python", "snake", "baby", 7, "days"]);
  same(a.preyPct, [10, 15]); same(a.tgt.tDay, BP.day); same(a.tgt.bask, BP.bask);
  // weigh 74 g, then Fed: the feeder's 10 g is recorded and one leaves the freezer; Prey Size card on target
  await click('[data-act="animal"]'); await click('.qgrid [data-kind="weight"]'); fill("f_g", "74"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pip Weighed 74 g (2.61 oz)");
  await click('.qgrid [data-act="quickfeed"]');
  assert.ok(/Small Hoppers Taken From The Freezer \(19 Left\)/.test(toast()), toast());
  assert.strictEqual(R.model.logs.filter((l) => l.d.type === "feed")[0].d.preyG, 10);
  assert.ok(/Prey Size/.test(main()) && /14% · ✅ On Target/.test(main()), main());
  assert.ok(/Aim For7\.4–11\.1 g/.test(main().replace(/\s+/g, "")) || /7\.4–11\.1 g/.test(main()));
  assert.ok(/Day Temp/.test(main()) && main().includes(`${BP.day[0]}–${BP.day[1]}°F`) && /Basking Temp/.test(main()) && main().includes(`${BP.bask[0]}–${BP.bask[1]}°F`), main());
  // a stuck shed: flagged
  await click('.qgrid [data-kind="more"]'); await click('[data-act="pickk"][data-v="shed"]'); // (the quick Shed logs at once, corktrust #21: the form is under More)
  same([...D.querySelectorAll('[data-act="pickq"]')].map((b) => b.textContent), ["Complete (One Piece)", "In Pieces", "Stuck Shed", "Eye Caps Retained"]);
  await click('[data-act="pickq"][data-v="stuck"]'); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Pip Shed: Stuck Shed");
  assert.ok(/Retained Shed: Check Eye Caps And Tail Tip/.test(main()) && /⚠️ Retained Shed/.test(main()));
  // the guide page from the animal
  await click('main [data-act="gshow"]'); assert.strictEqual($("#shtitle").textContent, "Ball Python"); assert.ok(/Basking Spot/.test($(".sheet").textContent));
  await click('.sheet [data-act="close"]');
  // payday: refused without a date, saved, then Pip set to feed after payday
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:settings"]');
  await click('[data-act="paysave"]'); assert.strictEqual(toast(), "⚠️ Payday: Pick A Date");
  fill("s_pay", "2026-12-18"); fill("s_payevery", "14"); await click('[data-act="paysave"]');
  assert.strictEqual(toast(), "✅ Payday Saved: Every 14 Days From Dec 18"); assert.strictEqual(R.db.settings.payday, "2026-12-18");
  assert.ok(/Next Payday Feeding: Jan 2, 2027/.test(main()), main());
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"]'); await click('.appbar [data-act="editanimal"]');
  assert.ok(/Saturday After Payday/.test($(".sheet").textContent));
  await click('[data-act="picksch"][data-v="payday"]');
  // quarantine at the same time
  fill("a_qsince", "2026-12-01"); fill("a_qdays", "90"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Saved Pip");
  a = R.model.animals[0]; assert.strictEqual(a.sched, "payday"); assert.strictEqual(a.due, "2027-01-02"); assert.strictEqual(a.quarantine.left, 67);
  assert.ok(/67 Days Left/.test(main()) && /Service This One Last/.test(main()));
  await click('[data-act="tab"][data-t="today"]');
  assert.ok(/Payday Feeding/.test(main()) && /Jan 2, 2027 · Pip/.test(main()), main());
  assert.ok(/🧤 Quarantine: Service Last/.test(main()), "Today rows for a quarantined animal say so");
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"]'); await click('main [data-act="qend"]');
  assert.strictEqual(toast(), "✅ Pip: Quarantine Ended"); assert.strictEqual(R.model.animals[0].quarantine, null);
  // the Care Guide screen: search and a species page
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]');
  assert.ok($("#g_q")); await type("g_q", "veiled");
  assert.ok(/Veiled Chameleon/.test($("#glist").textContent) && !/Ball Python/.test($("#glist").textContent), "the list follows the search");
  await click('#glist [data-act="gshow"]'); assert.strictEqual($("#shtitle").textContent, "Veiled Chameleon");
  assert.ok(/Humidity Night/.test($(".sheet").textContent) && /°F/.test($(".sheet").textContent));
  await click('.sheet [data-act="close"]');
  await type("g_q", ""); await click('[data-act="ggroup"][data-g="Tortoise"]'); assert.ok(/Sulcata Tortoise/.test($("#glist").textContent) && !/Ball Python/.test($("#glist").textContent));
  assert.strictEqual(loads, 1, "loaded once");
  // an edit that changes the species text drops the guide link; clearing a target pair clears it
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"]'); await click('.appbar [data-act="editanimal"]');
  await type("a_species", "Noodle Snake"); assert.strictEqual(val("a_guide"), "");
  fill("a_t_bask_0", ""); fill("a_t_bask_1", ""); await click('[data-act="save"]');
  a = R.model.animals[0]; assert.strictEqual(a.guide, ""); assert.strictEqual(a.tgt.bask, null); same(a.tgt.tDay, BP.day);
  console.log("test1023 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
