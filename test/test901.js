// Reptile app (apps/reptile/www): the screens in a fake browser. First run (empty states), add a feeder size and an
// animal, Fed from the animal page (feed + freezer pull, one tap, Undo puts both back), weight with ounces, a refused
// feed, delete tap-twice (the feed's pull goes with it), validation messages, the free limit (Pro sheet), archive,
// Today and the widget rows, Money, backup and restore, Back order, and every save confirmed by a toast.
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
  w.fetch = async () => ({ ok: false });
  w.scrollTo = () => {};
  for (const f of ["config.js", "reptilelogic.js", "rmodel.js", "rstore.js", "rapp.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  await w.__reptileStart();
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = w.document.getElementById(id); assert.ok(el, "no field " + id); el.value = v; };
  const toast = () => w.document.getElementById("toastmsg").textContent;
  const dump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  return { w, $, $$, click, fill, toast, dump, R: w.__reptile };
}
(async () => {
  let t = await boot();
  // first run: empty states, five tabs, Animals first
  assert.ok(/Welcome To Corkbark/.test(t.$("main").textContent) && /Add Your First Animal/.test(t.$("main").textContent)); // (first-five pass, test1380)
  assert.deepStrictEqual(t.$$(".nav button").map((b) => b.textContent.trim()), ["🦎Animals", "📅Today", "📓Log", "💵Money", "☰More"]);
  for (const tab of ["today", "log", "money", "more"]) { await t.click(`[data-act="tab"][data-t="${tab}"]`); assert.ok(t.$(".empty") || tab === "more", tab); }
  // a feeder size with a count
  await t.click('[data-act="more:freezer"]'); await t.click('main [data-act="fzadd"]');
  await t.click('[data-act="save"]'); assert.ok(/Name: Enter The Feeder Size/.test(t.$("#sherr").textContent));
  t.fill("z_name", "small rats"); t.fill("z_qty", "10"); t.fill("z_low", "3"); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "✅ Added Small Rats"); assert.ok(!t.$(".sheet"));
  assert.ok(/10\s*Small Rats/.test(t.$("main").textContent));
  // an animal: validation, then saved Title Case with the feeder and a care schedule
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('main [data-act="addanimal"]');
  t.fill("a_name", "noodle"); t.fill("a_feed", "-2"); await t.click('[data-act="save"]');
  assert.ok(/Feeds Every: Enter A Whole Number/.test(t.$("#sherr").textContent), t.$("#sherr").textContent);
  t.fill("a_feed", "7"); t.fill("a_species", "ball python"); t.w.document.getElementById("a_fz").value = "small_rats"; t.fill("a_care_water", "3"); t.fill("a_paid", "150");
  await t.click('[data-act="picks"][data-v="Female"]'); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "✅ Added Noodle");
  let a = t.R.model.animals[0];
  assert.strictEqual(a.name, "Noodle"); assert.strictEqual(a.species, "Ball Python"); assert.strictEqual(a.sex, "Female"); assert.strictEqual(a.freezerItem, "small_rats"); assert.strictEqual(a.care.water, 3);
  assert.strictEqual(t.R.model.money.all.out, 150, "the price paid is a purchase");
  // duplicate name refused
  await t.click('.appbar [data-act="addanimal"]'); t.fill("a_name", "NOODLE"); await t.click('[data-act="save"]');
  assert.ok(/Noodle Already Exists/i.test(t.$("#sherr").textContent), t.$("#sherr").textContent); await t.click('[data-act="close"]');
  // Fed from the animal page: a feed and a pull in one tap, Undo puts both back
  await t.click('[data-act="animal"]');
  assert.ok(/No Feeds Logged Yet/.test(t.$(".status").textContent));
  await t.click('.qgrid [data-act="quickfeed"]');
  assert.ok(/Logged: Noodle Fed · Small Rats Taken From The Freezer \(9 Left\)/.test(t.toast()), t.toast());
  assert.strictEqual(t.R.model.freezer[0].count, 9); assert.ok(/Next Feed Dec 31/.test(t.$(".status").textContent));
  const ids = t.R.db.lists.log.map((x) => JSON.parse(x.description).id);
  assert.ok(ids.every((id) => /^app-\d+$/.test(id)) && new Set(ids).size === ids.length, "app ids, all different: " + ids);
  await t.click("#toastact"); await sleep(30);
  assert.strictEqual(t.toast(), "↩️ Undone"); assert.strictEqual(t.R.model.freezer[0].count, 10); assert.strictEqual(t.R.model.animals[0].lastFeed, null);
  await t.click('.qgrid [data-act="quickfeed"]');
  // weight: refused when blank, saved with ounces
  await t.click('.qgrid [data-kind="weight"]'); await t.click('[data-act="save"]');
  assert.ok(/Weight: Enter A Number/.test(t.$("#sherr").textContent));
  t.fill("f_g", "412"); await t.click('[data-act="save"]'); assert.strictEqual(t.toast(), "✅ Logged: Noodle Weighed 412 g (14.5 oz)");
  // future date refused
  await t.click('.qgrid [data-kind="note"]'); t.fill("f_date", "2027-01-05"); await t.click('[data-act="save"]');
  assert.ok(/Can't Be In The Future/.test(t.$("#sherr").textContent)); await t.click('[data-act="close"]');
  // History: delete the feed tap-twice; its pull goes with it
  await t.click('[data-act="atab"][data-t="history"]');
  const feedRow = t.$$(".lrow").find((r) => /Fed/.test(r.textContent));
  const del = feedRow.querySelector('[data-act="dellog"]');
  await t.click(del); assert.ok(/Tap Again/.test(t.$$(".lrow").find((r) => /Fed/.test(r.textContent)).textContent));
  await t.click(t.$$(".lrow").find((r) => /Fed/.test(r.textContent)).querySelector('[data-act="dellog"]'));
  assert.ok(/Deleted: Noodle Fed \(And Its Freezer Pull\)/.test(t.toast()), t.toast());
  assert.strictEqual(t.R.model.freezer[0].count, 10);
  assert.strictEqual(t.R.db.lists.deleted.length, 2, "two deletion markers for sync");
  // Today: Noodle (fed 8 days ago in a fresh model) is late; Fed from Today
  await t.click('[data-act="back"]');
  t.R.db.lists.log.push({ uid: "old", summary: "x", description: JSON.stringify({ id: "app-1", type: "feed", animalId: "noodle", date: "2026-12-16", sortKey: 1, ts: 1 }) });
  t.R.refresh(); await t.click('[data-act="tab"][data-t="today"]');
  assert.ok(/Feed Overdue Since Yesterday/.test(t.$("main").textContent)); assert.ok(t.$(".nav .badge"));
  assert.ok(JSON.parse(t.w.__widget).header, "widget rows pushed");
  await t.click('main [data-act="quickfeed"]'); assert.ok(/Noodle Fed/.test(t.toast()));
  assert.ok(!/Day Late/.test(t.$("main").textContent)); assert.ok(/Coming Up This Week/.test(t.$("main").textContent));
  // Money: a sale with fees; summary
  await t.click('[data-act="tab"][data-t="money"]'); await t.click('[data-act="sale"]');
  t.fill("m_what", "hides"); t.fill("m_price", "abc"); await t.click('[data-act="save"]'); assert.ok(/Price: Enter A Number/.test(t.$("#sherr").textContent));
  t.fill("m_price", "40"); t.fill("m_count", "2"); t.fill("m_fee", "5"); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "✅ Sale Logged: Hides $40");
  assert.strictEqual(t.R.model.money.month.in, 40); assert.strictEqual(t.R.model.money.month.out, 155);
  // the free limit: 5 active animals, the 6th opens the Pro sheet; archived ones don't count
  for (const n of ["Bo", "Cy", "Di", "Ed"]) { await t.click('[data-act="tab"][data-t="animals"]'); await t.click('.appbar [data-act="addanimal"]'); t.fill("a_name", n); await t.click('[data-act="save"]'); assert.strictEqual(t.toast(), `✅ Added ${n}`); }
  await t.click('.appbar [data-act="addanimal"]'); assert.ok(/Corkbark Pro/.test(t.$(".sheet h2").textContent)); assert.ok(/Up To 5 Active Animals/i.test(t.$(".sheet").textContent));
  await t.click('[data-act="close"]');
  await t.click(t.$$('[data-act="animal"]').find((b) => /Ed/.test(b.textContent))); await t.click('[data-act="atab"][data-t="details"]');
  await t.click('[data-act="archive"]'); await t.click('[data-act="archive"]'); assert.strictEqual(t.toast(), "✅ Archived Ed");
  await t.click('[data-act="back"]'); await t.click('.appbar [data-act="addanimal"]'); assert.ok(t.$("#a_name"), "room for one more after archiving");
  await t.click('[data-act="close"]');
  // Back: sheet → page → More screen → Animals → leave
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
  assert.strictEqual(t.w.__reptileBack(), true); assert.ok(/More/.test(t.$("h1").textContent));
  assert.strictEqual(t.w.__reptileBack(), true); assert.ok(t.$('[data-t="animals"][aria-current="page"]'));
  assert.strictEqual(t.w.__reptileBack(), false);
  // settings: feeding day saved with a toast
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="setfd"][data-v="6"]');
  assert.strictEqual(t.toast(), "✅ Feeding Day: Saturday"); assert.strictEqual(t.R.db.settings.feedDay, 6);
  // saved to the phone: a fresh start reads the same
  const saved = t.dump();
  t = await boot(saved);
  assert.strictEqual(t.R.model.animals.length, 5); assert.strictEqual(t.R.db.settings.feedDay, 6);
  // backup round trip into an empty phone
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:backup"]'); await t.click('[data-act="export"]');
  assert.strictEqual(t.toast(), "✅ Backup File Saved");
  assert.ok(/^corkbark-backup-2026-12-24\.json$/.test(t.w.__lastDownload.name), t.w.__lastDownload.name);
  const file = t.w.__lastDownload.text;
  const t2 = await boot();
  t2.R.importText("{not a backup"); assert.strictEqual(t2.toast(), "⚠️ This Isn't A Corkbark Backup File");
  t2.R.importText(file); assert.ok(/Restore This Backup/.test(t2.$(".sheet h2").textContent)); await t2.click('[data-act="save"]'); await sleep(50);
  assert.ok(/Restored 5 Animals/.test(t2.toast()), t2.toast()); assert.strictEqual(t2.R.model.logs.length, t.R.model.logs.length);
  // the Home Assistant link stays hidden: nothing in the app names it but the 7-tap note
  assert.ok(!/home assistant/i.test(t2.$("#app").textContent));
  // a page that can't save: nothing changes, a toast says so
  t2.R.db.backend.write = async () => { throw new Error("Disk Full"); };
  const before = t2.R.db.lists.log.length;
  await t2.click('[data-act="tab"][data-t="animals"]'); await t2.click('[data-act="animal"]'); await t2.click('.qgrid [data-act="quickfeed"]');
  assert.ok(/Not Saved: Disk Full/.test(t2.toast()), t2.toast()); assert.strictEqual(t2.R.db.lists.log.length, before);
  console.log("test901 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
