// test5985 (Corkbark, importfix): c-migrate's collection sheet (test/fixtures/import/c-migrate-collection.csv: Name, Species,
// Sex, Morph, Prey, Feed Every (days), Last Fed, Last Shed, Weight (g), Notes) imports everything it says it reads: each
// animal's feeding interval and prey, a back-dated Fed, Shed and Weigh, nothing Not Used. With no interval column the care
// guide's feeding comes in. Over the free limit the keeper picks which 5 stay active ("5 Of 5 Free").
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed } = require("./breed-rig.js");
const enc = (s) => new TextEncoder().encode(s);
const WWW = path.join(__dirname, "../apps/reptile/www");
const guide = (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; };
const csv = fs.readFileSync(path.join(__dirname, "fixtures/import/c-migrate-collection.csv"), "utf8");
(async () => {
  const T = await boot(seed({ animals: [], settings: { pro: true } }), Date.parse("2027-01-04T15:00:00"), guide);
  const { $, click, toast, R } = T, sheet = () => $("#sheethost").textContent;
  await R.addFileBytes("collection.csv", enc(csv)); await sleep(30);
  let s = sheet();
  assert.ok(/🦎 A List Of Animals/.test(s) && !/Not Used/.test(s), s.slice(0, 300));
  assert.ok(/Columns Read: Name, Species, Sex, Morph, Prey, Feed Every \(days\), Last Fed, Last Shed, Weight \(g\), Notes/.test(s), s);
  assert.ok(/40 Feeds · 40 Weights · 11 Sheds/.test(s), s);
  await click('[data-act="save"]'); await sleep(60);
  assert.ok(/^✅ Imported 40 Animals And 91 Entries/.test(toast()), toast());
  const m = R.model, n = m.byId.noodle;
  assert.strictEqual(n.feedDays, 14); assert.strictEqual(n.feedMode, "schedule"); assert.strictEqual(n.prey, "Medium Rat");
  assert.strictEqual(n.lastFeed.d.date, "2026-12-24"); assert.strictEqual(n.lastFeed.d.prey, "Medium Rat");
  assert.strictEqual(n.lastShed.d.date, "2026-11-30"); assert.strictEqual(n.lastW.g, 1650); assert.strictEqual(n.lastW.date, "2026-12-24");
  assert.ok(n.guide, "Ball Python links the care guide");
  assert.ok(!m.byId.pip.lastShed, "a blank Last Shed makes no entry");
  console.log("ok - c-migrate's collection: interval, prey, Last Fed, Last Shed and Weight all land");

  // ---- no interval column: the care guide's feeding (as Add An Animal fills it in) ----
  const T2 = await boot(seed({ animals: [], settings: { pro: true } }), Date.parse("2027-01-04T15:00:00"), guide);
  await T2.R.addFileBytes("b.csv", enc("Name,Species,Last Fed\nNoodle,Ball Python,12/24/2026\nZed,Leopard Gecko,12/30/2026\nMystery,Something Unknown,12/30/2026\n")); await sleep(30);
  assert.ok(/care guide's for their species/.test(T2.$("#sheethost").textContent));
  await T2.click('[data-act="save"]'); await sleep(60);
  const m2 = T2.R.model;
  assert.ok(m2.byId.noodle.feedDays > 0 && m2.byId.noodle.feedMode === "schedule", `ball python: the guide's interval (${m2.byId.noodle.feedDays})`);
  assert.ok(m2.byId.zed.feedDays > 0, `leopard gecko: the guide's interval (${m2.byId.zed.feedDays})`);
  assert.ok(!m2.byId.mystery.guide, "a species the guide doesn't know stays as typed");
  console.log(`ok - no interval column: the guide's feeding (ball python every ${m2.byId.noodle.feedDays} days, leopard gecko ${m2.byId.zed.feedDays})`);

  // ---- free: pick which 5 stay active ----
  const T3 = await boot(seed({ animals: [], settings: {} }), Date.parse("2027-01-04T15:00:00"), guide);
  const s3 = () => T3.$("#sheethost").textContent, picks = () => T3.$$("[data-impick]");
  await T3.R.addFileBytes("collection.csv", enc(csv)); await sleep(30);
  assert.ok(/pick the 5 to keep active/.test(s3()) && /5 Of 5 Free/.test(s3()) && picks().length === 40 && picks().filter((x) => x.checked).length === 5, s3().slice(0, 400));
  const pick = async (name, on) => { const el = picks().find((x) => x.dataset.impick === name); el.checked = on; el.dispatchEvent(new T3.w.Event("change", { bubbles: true })); await sleep(30); };
  await pick("Noodle", false);
  assert.ok(/4 Of 5 Free/.test(s3()) && /4 Of 5 Free Picked/.test(T3.toast()), T3.toast());
  const tenth = picks()[9].dataset.impick;
  await pick(tenth, true);
  assert.ok(picks().filter((x) => !x.checked).every((x) => x.disabled), `no sixth (${picks().filter((x) => x.checked).map((x) => x.dataset.impick)} ${T3.toast()} ${picks().filter((x) => !x.checked && !x.disabled).length})`);
  await T3.click('[data-act="save"]'); await sleep(60);
  const act = T3.R.model.active.map((a) => a.name).sort().join();
  assert.ok(T3.R.model.active.some((a) => a.name === tenth) && !T3.R.model.active.some((a) => a.name === "Noodle") && T3.R.model.active.length === 5, act);
  assert.ok(T3.R.model.archived.length === 35 && T3.R.model.archived.every((a) => a.archivedWhy === "limit"), "the rest wait in Archived, marked as the free limit's");
  console.log(`ok - free: the keeper's 5 stay active (${act}), 35 wait in Archived`);
  console.log("test5985 ok"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
