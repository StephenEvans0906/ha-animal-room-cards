// Room apps QA (Dec 2026), Corkbark seams found by the careless-user rounds after the polish and care guide branches met:
// 1. the computed prey size (preySize) never overwrites the keeper's Prey text; a "[object Object]" left by it reads as blank
// 2. the freezer never goes below 0 when a buy is deleted or lowered after pulls
// 3. Undo of Feeding Day, After A Refusal, Save Payday and Clear Payday puts the setting back
// 4. deleting an animal lets go of its kept purchases and pulls (and its photo), so a new animal of the same name starts clean
// 5. a Life Stage tap keeps typed Feeds Every / prey size; retyping the species after a guide pick drops what the guide filled
// 6. Don't Track Feeding keeps the interval for when tracking comes back; a name of "constructor" stays as typed
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(__dirname, "../apps/reptile/www");
const M = require("../apps/reptile/www/rmodel.js");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot() {
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.__now = () => Date.parse("2026-12-24T15:00:00"); w.__noDownload = true; w.__reptileManualStart = true;
  w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); };
  for (const f of ["config.js", "reptilelogic.js", "rmodel.js", "rstore.js", "rapp.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  await w.__reptileStart();
  const D = w.document, $ = (s) => D.querySelector(s);
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = D.getElementById(id); assert.ok(el, "no field " + id); el.value = v; };
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(60); };
  const val = (id) => D.getElementById(id).value;
  const toast = () => D.getElementById("toastmsg").textContent;
  const undo = () => click("#toastact");
  const stored = (n) => JSON.parse(w.__reptile.db.lists.animals.find((x) => x.summary === n).description);
  const pressed = (act) => (($("#sheethost").querySelector(`[data-act="${act}"][aria-pressed="true"]`) || {}).dataset || {}).v;
  const add = async (n, f = {}) => { await click('[data-act="tab"][data-t="animals"]'); await click('main [data-act="addanimal"], .appbar [data-act="addanimal"]'); fill("a_name", n); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]'); };
  return { w, D, $, click, fill, type, val, toast, undo, stored, pressed, add, R: w.__reptile };
}
const item = (summary, d) => ({ uid: "u-" + summary, summary, description: JSON.stringify(d) });
let k = 0; const lg = (d) => item("l" + (++k), { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d });

(async () => {
  // 1. model: Prey stays the keeper's text, the size check is preySize
  let m = M.build({ animals: [item("Pip", { id: "pip", species: "Ball Python", group: "snake", prey: "Small Rat", trackWeight: true }), item("Old", { id: "old", prey: "[object Object]" })], log: [lg({ type: "weight", animalId: "pip", grams: 600, date: "2026-12-20" }), lg({ type: "feed", animalId: "pip", preyG: 40, date: "2026-12-21" })] }, { today: "2026-12-24" });
  assert.strictEqual(m.byId.pip.prey, "Small Rat"); assert.ok(m.byId.pip.preySize && m.byId.pip.preySize.state, "the prey size check is still there");
  assert.strictEqual(m.byId.old.prey, "", "a Prey broken by the earlier build reads as blank");
  // 2. model: buy 2, pull 2, the buy deleted (or lowered) -> 0, never -2
  const fz = item("Small Rats", { id: "small_rats", name: "Small Rats" });
  m = M.build({ animals: [], freezer: [fz], log: [lg({ type: "freezer", item: "small_rats", kind: "pull", qty: 1, date: "2026-12-20" }), lg({ type: "freezer", item: "small_rats", kind: "pull", qty: 1, date: "2026-12-21" })] }, { today: "2026-12-24" });
  assert.strictEqual(m.freezer[0].count, 0);
  m = M.build({ animals: [], freezer: [fz], log: [lg({ type: "freezer", item: "small_rats", kind: "buy", qty: 1, date: "2026-12-01" }), ...[2, 3, 4].map((d) => lg({ type: "freezer", item: "small_rats", kind: "pull", qty: 1, date: `2026-12-0${d}` })), lg({ type: "freezer", item: "small_rats", kind: "buy", qty: 5, date: "2026-12-10" })] }, { today: "2026-12-24" });
  assert.strictEqual(m.freezer[0].count, 5, "pulls with none left take nothing; a later buy counts in full");
  assert.strictEqual(M.titleCase("constructor"), "Constructor"); assert.strictEqual(M.titleCase("uvb bulb"), "UVB Bulb");

  const t = await boot();
  // 1. through the app: Prey typed, Fed, weight, Edit: still "Small Rat"
  await t.add("Pip", { a_species: "Ball Python", a_prey: "Small Rat" });
  await t.click('[data-act="animal"][data-id="pip"]'); await t.click('.qgrid [data-act="quickfeed"]');
  const feed = t.R.model.logs.filter((l) => l.d.type === "feed").pop(); assert.strictEqual(feed.d.prey, "Small Rat", "Fed takes the Prey");
  await t.click('[data-act="editanimal"][data-id="pip"]'); assert.strictEqual(t.val("a_prey"), "Small Rat"); await t.click('[data-act="save"]');
  assert.strictEqual(t.stored("Pip").prey, "Small Rat");
  await t.click('[data-act="back"]');

  // 1b. non-snakes keep Prey too (the earlier build set it to null for every animal but a weighed snake): a frog on fruit
  // flies and a gecko on crickets, through quick Fed, the Log sheet's food chips, Details, search and the CSV
  await t.add("Tar", { a_species: "Blue Dart Frog", a_prey: "Fruit Flies" });
  await t.add("Sunny", { a_species: "Giant Day Gecko", a_prey: "Crickets", a_feed: "3" });
  for (const [id, prey] of [["tar", "Fruit Flies"], ["sunny", "Crickets"], ["pip", "Small Rat"]]) {
    assert.strictEqual(t.R.model.byId[id].prey, prey, `${id}: the model keeps Prey`);
    await t.click('[data-act="tab"][data-t="animals"]'); await t.click(`[data-act="animal"][data-id="${id}"]`);
    if (id !== "pip") {
      await t.click('.qgrid [data-act="log"][data-kind="more"], .qgrid [data-act="log"][data-kind="feed"]');
      if (t.$('[data-act="pickprey"]')) assert.strictEqual(t.$('[data-act="pickprey"][aria-pressed="true"]').dataset.v, prey, `${id}: the food chip is preselected`);
      assert.strictEqual(t.val("f_prey"), prey, `${id}: the Log sheet's Prey box`);
      await t.click('#sheethost [data-act="close"]');
      const q = t.$('.qgrid [data-act="quickfeed"]');
      if (q) { await t.click(q); assert.strictEqual(t.R.model.logs.filter((l) => l.d.type === "feed" && l.d.animalId === id).pop().d.prey, prey, `${id}: quick Fed saves the prey`); }
    }
    await t.click('[data-act="atab"][data-t="details"]'); assert.ok(t.$("main").textContent.includes(prey), `${id}: Details shows Prey`);
    assert.ok(t.R.searchResults(prey.split(" ")[0]).animals.some((a) => a.id === id), `${id}: search finds it by its prey`);
  }
  const csv = t.R.csvOf("animals"); for (const p of ["Fruit Flies", "Crickets", "Small Rat"]) assert.ok(csv.includes(p), `the Animals CSV has ${p}`);
  assert.ok(!/object Object/.test(csv + t.$("main").textContent));

  // 3. settings Undo
  const set = () => JSON.stringify(t.R.db.settings);
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
  let before = set(); await t.click('[data-act="setrd"][data-v="3"]'); assert.ok(/After A Refusal: 3 Days/.test(t.toast())); assert.notStrictEqual(set(), before);
  await t.undo(); assert.strictEqual(t.toast(), "↩️ Undone"); assert.strictEqual(set(), before, "After A Refusal undone");
  before = set(); await t.click('[data-act="setfd"][data-v="0"]'); await t.undo(); assert.strictEqual(set(), before, "Feeding Day undone");
  before = set(); t.fill("s_pay", "2026-12-25"); t.fill("s_payevery", "14"); await t.click('[data-act="paysave"]'); assert.ok(/Payday Saved/.test(t.toast()), t.toast());
  await t.undo(); assert.strictEqual(set(), before, "Save Payday undone");
  t.fill("s_pay", "2026-12-25"); t.fill("s_payevery", "14"); await t.click('[data-act="paysave"]'); before = set();
  await t.click('[data-act="payclear"]'); assert.ok(!t.R.db.settings.payday); await t.undo(); assert.strictEqual(set(), before, "Clear Payday undone");

  // 4. delete an animal with a purchase, a freezer pull and a photo; a new one of the same name starts clean
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:freezer"]'); await t.click('main [data-act="fzadd"]'); t.fill("z_name", "Small Rats"); t.fill("z_qty", "3"); await t.click('[data-act="save"]');
  await t.add("Duchess", { a_species: "Ball Python", a_paid: "150" });
  await t.click('[data-act="animal"][data-id="duchess"]'); await t.click('.qgrid [data-act="log"][data-kind="more"]');
  t.w.document.getElementById("f_fz").value = "small_rats"; t.w.document.getElementById("f_fz").dispatchEvent(new t.w.Event("change", { bubbles: true })); await t.click('[data-act="save"]');
  await t.R.db.setPhoto("duchess", "data:image/png;base64,AAAA"); t.R.photos && (t.R.photos.duchess = "x");
  await t.click('[data-act="atab"][data-t="details"]'); await t.click('[data-act="delanimal"]'); await t.click('[data-act="delanimal"]');
  assert.ok(/Deleted Duchess/.test(t.toast()));
  assert.strictEqual(t.R.model.freezer[0].count, 2, "the pull stays"); assert.strictEqual(t.R.model.money.all.out, 150, "the purchase stays");
  assert.ok(t.R.model.logs.every((l) => l.d.animalId !== "duchess"), "kept entries let go of the deleted animal");
  assert.ok(t.R.model.logs.some((l) => l.d.animalName === "Duchess"), "and still name it");
  await t.add("Duchess", { a_species: "Corn Snake" });
  await t.click('[data-act="animal"][data-id="duchess"]'); await t.click('[data-act="atab"][data-t="history"]');
  assert.ok(!/Purchase|Pulled/.test(t.$("main").textContent), "the new Duchess has no history of the old one");
  assert.ok(!(await t.R.db.photo("duchess")), "nor its photo");
  await t.click('[data-act="back"]');

  // 5. a Life Stage tap keeps what was typed; the guide's own values change with the stage
  await t.click('main [data-act="addanimal"], .appbar [data-act="addanimal"]'); t.fill("a_name", "Kiwi"); await t.type("a_species", "ball python"); await sleep(300);
  await t.click('#a_sugg [data-act="guse"]'); assert.strictEqual(t.val("a_feed"), "21");
  await t.click('[data-act="pickst"][data-v="baby"]'); assert.strictEqual(t.val("a_feed"), "6", "untouched: follows the stage");
  t.fill("a_feed", "14"); t.fill("a_pp_0", "3"); t.fill("a_pp_1", "4");
  await t.click('[data-act="pickst"][data-v="adult"]');
  assert.deepStrictEqual([t.val("a_feed"), t.val("a_pp_0"), t.val("a_pp_1")], ["14", "3", "4"], "typed values stay");
  assert.ok(/Your Own Feeding And Prey Size Kept/.test(t.toast()), t.toast());
  // retyping the species: the guide's targets, schedule and snake type go
  await t.type("a_species", "leopard gecko");
  assert.strictEqual(t.val("a_guide"), ""); assert.strictEqual(t.pressed("pickt"), "lizard", "the Type is guessed again");
  assert.ok(![...t.D.querySelectorAll('[id^="a_t_"]')].some((i) => i.value), "the ball python's targets are cleared");
  assert.strictEqual(t.val("a_feed"), "14", "a typed Feeds Every stays");
  await t.click('[data-act="close"]'); if (t.$('#sheethost [data-act="close"]')) await t.click('#sheethost [data-act="close"]');

  // 6. Every N Days -> Don't Track -> Every N Days keeps 21; a "constructor" name
  await t.add("Bowser", { a_species: "Ball Python", a_feed: "21" });
  await t.click('[data-act="animal"][data-id="bowser"]'); await t.click('[data-act="editanimal"][data-id="bowser"]');
  await t.click('[data-act="pickf"][data-v="none"]'); await t.click('[data-act="save"]');
  await t.click('[data-act="editanimal"][data-id="bowser"]'); assert.strictEqual(t.val("a_feed"), "21", "the interval shows while not tracked");
  await t.click('[data-act="pickf"][data-v="schedule"]'); await t.click('[data-act="save"]');
  assert.strictEqual(+t.stored("Bowser").feedDays, 21); assert.strictEqual(t.stored("Bowser").feedMode, "schedule");
  await t.click('[data-act="back"]');
  t.R.db.settings.pro = true; await t.add("constructor"); assert.ok(/Added Constructor$/.test(t.toast()), t.toast());
  console.log("test1180 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
