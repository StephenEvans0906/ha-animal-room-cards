// Corkbark polish, careless-keeper round fixes (apps/reptile): a double tap of Fed logs one feed; a hidden feeder size
// can be used again (and re-adding it says where it is); a new scheduled animal comes due one schedule after it was
// acquired; tapping outside a sheet with typed changes keeps it open; a date in year 202 is refused; the shed toast.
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
(async () => {
  // never fed: due one schedule after it was acquired; "No Feeds Logged Yet" until then
  const A = [item("Pip", { id: "pip", feedDays: 7, acquired: "2026-12-10" }), item("New", { id: "new", feedDays: 7, acquired: "2026-12-22" }), item("Old", { id: "old", feedDays: 7 })];
  const m = M.build({ animals: A, log: [] }, { today: "2026-12-24" });
  assert.strictEqual(m.animals[0].status, "late"); assert.strictEqual(m.animals[0].due, "2026-12-17");
  assert.strictEqual(m.animals[1].statusText, "No Feeds Logged Yet · First Feed Dec 29", "says when (corkfix)"); assert.strictEqual(m.animals[1].due, "2026-12-29");
  assert.strictEqual(m.animals[2].statusText, "No Feeds Logged Yet"); assert.strictEqual(m.animals[2].due, null);

  const t = await boot(); t.w.__trustTaps = true;
  await t.click('main [data-act="addanimal"]'); t.fill("a_name", "Mango"); t.change("a_species", "crested gecko"); await t.click('[data-act="save"]');
  await sleep(500); // (a tap right after a sheet closes is taken as the second tap of a double tap)
  // a double tap of Fed: one feed
  await t.click('[data-act="animal"][data-id="mango"]');
  t.$('.qgrid [data-act="quickfeed"]').click(); await sleep(5); t.$('.qgrid [data-act="quickfeed"]').click(); await sleep(40);
  assert.strictEqual(t.R.db.lists.log.filter((x) => JSON.parse(x.description).type === "feed").length, 1);
  // a shed: "Shed: Complete (One Piece)" (the care guide's wording)
  await t.click('.qgrid [data-act="log"][data-kind="shed"]'); await t.click('[data-act="save"]'); assert.strictEqual(t.toast(), "✅ Logged: Mango Shed: Complete (One Piece)");
  // a date in year 202 is refused
  await sleep(500); await t.click('.qgrid [data-act="log"][data-kind="note"]'); t.fill("f_date", "0202-12-24"); await t.click('[data-act="save"]'); assert.ok(/Date: Pick A Real Date/.test(t.err()), t.err());
  // typed changes: tapping outside keeps the sheet and says how to discard; untouched, it closes
  t.$("#f_note").value = "half typed"; t.$("#f_note").dispatchEvent(new t.w.Event("input", { bubbles: true }));
  t.$(".overlay").click(); await sleep(20); assert.ok(t.$(".sheet")); assert.strictEqual(t.toast(), "Tap Cancel To Throw Away What You Typed");
  await t.click('[data-act="close"]'); await sleep(500);
  await t.click('.qgrid [data-act="log"][data-kind="note"]'); t.$(".overlay").click(); await sleep(20); assert.ok(!t.$(".sheet"));
  // a hidden feeder size: re-adding says where it is; Use Again brings it back
  await sleep(500); await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:freezer"]'); await t.click('main [data-act="fzadd"]');
  t.fill("z_name", "Small Mice"); t.fill("z_qty", "4"); await t.click('[data-act="save"]'); await sleep(500);
  await t.click('[data-act="fzedit"]'); t.$("#z_unused").checked = true; await t.click('[data-act="save"]'); await sleep(500);
  assert.strictEqual(t.R.model.freezer.length, 0); assert.ok(/Hidden Sizes/.test(t.$("main").textContent));
  await t.click('.appbar [data-act="fzadd"]'); t.fill("z_name", "small mice"); await t.click('[data-act="save"]'); assert.ok(/Small Mice Is Hidden: Tap Use Again Under Hidden Sizes/.test(t.err()), t.err());
  await t.click('[data-act="close"]'); await sleep(500);
  await t.click('[data-act="fzunhide"]'); assert.strictEqual(t.toast(), "✅ Small Mice Is Back In The Freezer List");
  assert.strictEqual(t.R.model.freezer.length, 1); assert.strictEqual(t.R.model.freezer[0].count, 4);
  console.log("test1003 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
