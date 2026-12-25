// Corkbark merge (polish + care guide): the two feature sets working together. One target shape (tDay / tNight / bask /
// water / rhDay / rhNight) for the guide's fill and polish's warnings; the guide's groups (Snake, Gecko, Frog…) land on
// polish's Type; Feeding Log Only / Don't Track never get payday due dates; a frog with Track Weight off shows no prey %,
// size-up or growth; quarantine (qSince / qDays / qEnded) sorts last on Today; in the app, Use Its Care Info on a frog
// picks Amphibian with its defaults (Log Only, no weights) and fills its humidity targets.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const M = require("../apps/reptile/www/rmodel.js");
const it = (summary, d) => ({ uid: "u-" + summary, summary, description: JSON.stringify(d) });
let k = 0;
const log = (d) => it("x" + ++k, { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d });
const T = "2026-12-24"; // Thursday
const build = (animals, logs, freezer = [], settings = {}) => M.build({ animals, log: logs, freezer }, { today: T, settings });
const pay = { payday: "2026-12-18", payEvery: 14 };

// 1. guide groups map onto the Type keys
for (const [g, t] of [["Snake", "snake"], ["Gecko", "lizard"], ["Chameleon", "lizard"], ["Lizard", "lizard"], ["Tortoise", "turtle"], ["Turtle", "turtle"], ["Frog", "amphibian"], ["Salamander", "amphibian"], ["amphibian", "amphibian"], ["", "other"]])
  assert.strictEqual(M.groupOf({ group: g }), t, g);
assert.strictEqual(build([it("Kermit", { id: "k", group: "Frog" })], []).animals[0].group, "amphibian");

// 2. one target shape: the guide's bask / water are targets too, checked and listed with polish's
{
  const m = build([it("Pip", { id: "p", group: "snake", tgt: { tDay: [76, 90], bask: [88, 92], rhDay: [50, 60], water: [70, 80] } })], [log({ type: "reading", animalId: "p", rh: 40, tempF: 80, date: T })]);
  const a = m.animals[0];
  assert.deepStrictEqual(a.targets.map((t) => t.k), ["tDay", "bask", "water", "rhDay"], "temperatures first for a reptile");
  assert.ok(a.alerts.some((x) => x.k === "rh" && /Humidity Low: 40%/.test(x.text)));
}

// 3. payday only for Every N Days: Log Only / Don't Track get no due date and aren't on the payday list
{
  const m = build([
    it("Pip", { id: "p", group: "snake", feedDays: 7, sched: "payday" }),
    it("Kermit", { id: "k", group: "amphibian", feedMode: "log", sched: "payday" }),
    it("Iggy", { id: "i", group: "lizard", feedMode: "none", sched: "payday" }),
  ], [log({ type: "feed", animalId: "k", date: "2026-12-20" })], [], pay);
  const [p, kk, ig] = m.animals;
  assert.strictEqual(p.payday, true); assert.strictEqual(p.due, "2027-01-02", "a payday snake is due the Saturday after the next payday");
  assert.strictEqual(new Date(p.due + "T12:00:00Z").getUTCDay(), 6);
  assert.strictEqual(kk.payday, false); assert.strictEqual(kk.status, "log"); assert.strictEqual(kk.due, null);
  assert.strictEqual(ig.payday, false); assert.strictEqual(ig.statusText, "Feeding Not Tracked");
  assert.deepStrictEqual(m.pay.all.map((a) => a.name), ["Pip"]);
}

// 4. a frog with Track Weight off: no prey %, no size-up, no growth, even with weights and prey weights logged
{
  const L = [log({ type: "weight", animalId: "k", grams: 60, date: "2026-11-01" }), log({ type: "weight", animalId: "k", grams: 80, date: "2026-12-20" }), log({ type: "feed", animalId: "k", preyG: 1, date: "2026-12-22" })];
  let a = build([it("Kermit", { id: "k", group: "amphibian", feedMode: "log", trackWeight: false, preyPct: [5, 10] })], L).animals[0];
  assert.strictEqual(a.trackWeight, false); assert.strictEqual(a.preySize, null); assert.strictEqual(a.growth, null);
  assert.ok(!a.alerts.some((x) => x.k === "prey" || x.k === "weight"));
  a = build([it("Kermit", { id: "k", group: "amphibian", feedMode: "log", trackWeight: true, preyPct: [5, 10] })], L).animals[0];
  assert.ok(a.preySize && a.preySize.state === "up", "turned on, with its own prey range, the check works");
  // a snake on Don't Track: no prey check either
  a = build([it("Pip", { id: "p", group: "snake", feedMode: "none" })], [log({ type: "weight", animalId: "p", grams: 100, date: T })]).animals[0];
  assert.strictEqual(a.preySize, null);
}

// 5. quarantine and a medication course: the quarantined animal's rows come after everyone else's
{
  const m = build([
    it("New", { id: "n", group: "snake", feedDays: 7, qSince: "2026-12-10", qDays: 60 }),
    it("Old", { id: "o", group: "snake", feedDays: 7 }),
  ], [log({ type: "feed", animalId: "n", date: "2026-12-01" }), log({ type: "feed", animalId: "o", date: "2026-12-17" })]);
  assert.deepStrictEqual(m.todayRows.filter((r) => r.a).map((r) => r.a.name), ["Old", "New"]);
  assert.strictEqual(m.animals[0].quarantine.left, 46);
}

// 6. the app: Use Its Care Info on a frog picks Amphibian (Log Only, Track Weight off) and fills its humidity targets
(async () => {
  const { JSDOM } = require("jsdom");
  require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
  const WWW = path.join(__dirname, "../apps/reptile/www");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.__now = () => Date.parse("2026-12-24T15:00:00"); w.__noDownload = true; w.__reptileManualStart = true;
  w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); };
  for (const f of ["config.js", "reptilelogic.js", "rmodel.js", "rstore.js", "rapp.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  await w.__reptileStart();
  const D = w.document, $ = (s) => D.querySelector(s), R = w.__reptile;
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = D.getElementById(id); assert.ok(el, "no field " + id); el.value = v; };
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(30); };
  const val = (id) => D.getElementById(id).value;
  const pressedV = (act) => { const b = $(`[data-act="${act}"][aria-pressed="true"]`); return b ? b.dataset.v : ""; };
  const toast = () => D.getElementById("toastmsg").textContent;
  const main = () => $("main").textContent;
  await click('main [data-act="addanimal"]');
  fill("a_name", "kermit"); await type("a_species", "whites tree frog");
  assert.ok(/Is This White's Tree Frog/.test($("#a_sugg").textContent), $("#a_sugg").textContent);
  await click('#a_sugg [data-act="guse"]');
  assert.ok(/Care Info Filled In/.test(toast()), toast());
  assert.strictEqual(pressedV("pickt"), "amphibian"); assert.strictEqual(pressedV("pickf"), "log"); assert.strictEqual(D.getElementById("a_tw").checked, false);
  assert.ok(val("a_t_rhDay_0") && val("a_t_rhDay_1"), "humidity targets filled");
  assert.strictEqual(D.querySelectorAll('[id^="a_t_rhDay_0"]').length, 1, "one set of target boxes");
  await click('[data-act="save"]'); assert.strictEqual(toast(), "✅ Added Kermit");
  const a = R.model.animals[0];
  assert.strictEqual(a.group, "amphibian"); assert.strictEqual(a.feedMode, "log"); assert.strictEqual(a.trackWeight, false); assert.strictEqual(a.guide, "whites-tree-frog");
  assert.ok(Array.isArray(a.tgt.rhDay));
  await click('[data-act="animal"]');
  assert.ok(!/Prey Size/.test(main()) && !/Size Up/.test(main()) && !$('.qgrid [data-kind="weight"]'), "no prey % or Weigh for this frog");
  assert.ok($('main [data-act="gshow"]'), "the care guide button");
  console.log("test1024 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
