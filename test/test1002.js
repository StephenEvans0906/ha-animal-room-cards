// Corkbark polish, keeper test round fixes (apps/reptile): deleting an animal keeps freezer pulls and money; the
// freezer never goes below 0; picking a feeder ticks "Take One Out"; a hopper-fed snake keeps the Feeder list; the
// Feeding Day only moves weekly-or-longer schedules; a temperature-only reading doesn't clear a humidity warning;
// cost each follows the buys still in the log; Edit Entry edits a reading and an insect feed; the Animals CSV leaves
// Feeds Every blank for Log Only.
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

const M = require("../apps/reptile/www/rmodel.js");
const item = (summary, d) => ({ uid: "u-" + summary, summary, description: JSON.stringify(d) });
let k = 0; const lg = (d) => item("l" + (++k), { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d });
(async () => {
  // model: Feeding Day Saturday leaves every-2-days alone, still moves every 7
  let m = M.build({ animals: [item("Tar", { id: "tar", feedDays: 2 }), item("Pip", { id: "pip", feedDays: 7 })], log: [lg({ type: "feed", animalId: "tar", date: "2026-12-19" }), lg({ type: "feed", animalId: "pip", date: "2026-12-19" })] }, { today: "2026-12-20", settings: { feedDay: 6 } });
  assert.strictEqual(m.animals[0].due, "2026-12-21"); assert.strictEqual(m.animals[1].due, "2026-12-26");
  // a temperature-only reading after a low humidity one: the humidity warning stays
  m = M.build({ animals: [item("Ziggy", { id: "ziggy", tgt: { rhNight: [80, 100], tNight: [65, 80] } })], log: [lg({ type: "reading", animalId: "ziggy", rh: 60, night: true, date: "2026-12-23" }), lg({ type: "reading", animalId: "ziggy", tempF: 78, night: true, date: "2026-12-24" })] }, { today: "2026-12-24" });
  assert.deepStrictEqual(m.animals[0].alerts.map((x) => x.k), ["rh"]);
  // cost each: the newest priced buy in the log; none left: no cost
  const fz = item("Pinkies", { id: "pinkies", name: "Pinkies", unitCost: 5 });
  m = M.build({ animals: [], log: [lg({ type: "freezer", item: "pinkies", kind: "buy", qty: 20, price: 18, date: "2026-12-01" }), lg({ type: "freezer", item: "pinkies", kind: "buy", qty: 10, price: 10, date: "2026-12-10" })], freezer: [fz] }, { today: "2026-12-24" });
  assert.strictEqual(m.freezer[0].unitCost, 1);
  m = M.build({ animals: [], log: [], freezer: [fz] }, { today: "2026-12-24" }); assert.strictEqual(m.freezer[0].unitCost, null);

  const t = await boot();
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:freezer"]'); await t.click('main [data-act="fzadd"]');
  t.fill("z_name", "Small Rats"); t.fill("z_qty", "1"); await t.click('[data-act="save"]');
  await t.click('[data-act="tab"][data-t="animals"]');
  for (const [n, sp, fzi, prey] of [["Duchess", "Ball Python", "small_rats", "Small Rat"], ["Cali", "California Kingsnake", "", "Small Rat"], ["Hop", "Ball Python", "", "Small Hopper"]]) {
    await t.click('main [data-act="addanimal"], .appbar [data-act="addanimal"]'); t.fill("a_name", n); t.change("a_species", sp); t.fill("a_prey", prey); if (fzi) t.w.document.getElementById("a_fz").value = fzi; await t.click('[data-act="save"]');
  }
  // a hopper-fed snake: the Feeder list, not the insect picker
  await t.click('[data-act="animal"][data-id="hop"]'); await t.click('.qgrid [data-act="log"][data-kind="more"]');
  assert.ok(t.$("#f_fz") && !t.$('[data-act="pickprey"]')); await t.click('[data-act="close"]'); await t.click('[data-act="back"]');
  // Cali has no feeder: picking Small Rats ticks Take One Out
  await t.click('[data-act="animal"][data-id="cali"]'); await t.click('.qgrid [data-act="log"][data-kind="more"]');
  assert.strictEqual(t.$("#f_pull").checked, false); t.change("f_fz", "small_rats"); assert.strictEqual(t.$("#f_pull").checked, true);
  t.change("f_fz", "__live"); assert.strictEqual(t.$("#f_pull").checked, false); t.change("f_fz", "small_rats");
  await t.click('[data-act="save"]'); assert.ok(/Small Rats Taken From The Freezer/.test(t.toast()), t.toast());
  assert.strictEqual(t.R.model.freezer[0].count, 0);
  // the freezer is empty: Fed is logged, nothing is taken, the toast says to recount
  await t.click('[data-act="back"]'); await t.click('[data-act="animal"][data-id="duchess"]'); await t.click('.qgrid [data-act="quickfeed"]');
  assert.ok(/Logged: Duchess Fed · The Freezer Shows No Small Rats Left: Recount Or Log A Purchase/.test(t.toast()), t.toast());
  assert.strictEqual(t.R.model.freezer[0].count, 0); assert.strictEqual(t.R.model.byId.duchess.lastFeed.d.date, "2026-12-24");
  // a sale for Duchess, then delete her: her feeds go, the money and the freezer stay
  t.R.db.lists.log.push(...[]); await t.click('[data-act="tab"][data-t="money"]'); await t.click('[data-act="sale"]');
  t.fill("m_what", "Duchess Clutch"); t.fill("m_price", "200"); t.w.document.getElementById("m_animal").value = "duchess"; await t.click('[data-act="save"]');
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('[data-act="animal"][data-id="cali"]'); await t.click('[data-act="atab"][data-t="details"]');
  await t.click('[data-act="delanimal"]'); await t.click('[data-act="delanimal"]');
  assert.ok(/Deleted Cali/.test(t.toast())); assert.strictEqual(t.R.model.freezer[0].count, 0, "Cali's pull stays"); assert.strictEqual(t.R.model.money.all.in, 200);
  assert.ok(!t.R.model.logs.some((l) => l.d.animalId === "cali" && l.d.type === "feed"));
  // Edit Entry: a reading's humidity, temperature and Day / Night; an insect feed's How Many and Dusted
  await t.click('[data-act="animal"][data-id="hop"]'); await t.click('.qgrid [data-act="log"][data-kind="reading"]');
  t.fill("f_tf", "80"); await t.click('[data-act="save"]');
  const r = t.R.db.lists.log.find((x) => JSON.parse(x.description).type === "reading");
  await t.click('[data-act="atab"][data-t="history"]'); await t.click(`[data-act="editlog"][data-uid="${r.uid}"]`);
  assert.strictEqual(t.$("#e_tf").value, "80"); t.fill("e_rh", "55"); t.fill("e_tf", ""); await t.click('[data-act="pickn"][data-v="1"]'); await t.click('[data-act="save"]');
  let d = JSON.parse(t.R.db.lists.log.find((x) => x.uid === r.uid).description); assert.strictEqual(d.rh, 55); assert.ok(!("tempF" in d)); assert.strictEqual(d.night, true);
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('main [data-act="addanimal"], .appbar [data-act="addanimal"]'); t.fill("a_name", "Azul"); t.change("a_species", "Blue Dart Frog"); await t.click('[data-act="save"]');
  await t.click('[data-act="animal"][data-id="azul"]'); await t.click('.qgrid [data-act="log"][data-kind="more"]'); t.fill("f_cnt", "20"); await t.click('[data-act="save"]');
  const f = t.R.db.lists.log.filter((x) => JSON.parse(x.description).type === "feed").pop();
  await t.click('[data-act="atab"][data-t="history"]'); await t.click(`[data-act="editlog"][data-uid="${f.uid}"]`);
  assert.strictEqual(t.$("#e_cnt").value, "20"); t.fill("e_cnt", "30"); t.$("#e_dust").checked = true; await t.click('[data-act="save"]');
  d = JSON.parse(t.R.db.lists.log.find((x) => x.uid === f.uid).description); assert.strictEqual(d.count, 30); assert.strictEqual(d.dusted, true); assert.ok(/Saved/.test(t.toast()));
  // the Animals CSV: Feeds Every blank for the Log Only frog
  const csv = t.R.csvOf("animals"); const row = csv.split("\r\n").find((l) => l.startsWith("Azul")); assert.ok(row && row.split(",")[6] === "", row);
  console.log("test1002 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
