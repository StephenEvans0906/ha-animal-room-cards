// test5987 (Corkbark, importfix): the animals an import parked at the free limit come back by themselves when Pro turns on,
// and with Bring Back All after Pro
// (Archived screen and the Pro sheet), the Pro sheet opened from Archived › Bring Back asks for its prices (it sat on
// "Loading prices…"), the welcome screen offers Import A Spreadsheet, and Not Used leads the import preview.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal } = require("./breed-rig.js");
const fs = require("fs"), path = require("path");
const enc = (s) => new TextEncoder().encode(s);
const WWW = path.join(__dirname, "../apps/reptile/www");
const guide = (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; };
const rows = ["Name,Species,Mood", ...["A1", "B2", "C3", "D4", "E5", "F6", "G7", "H8"].map((n) => `${n},Ball Python,blue`)].join("\n");
(async () => {
  // ---- welcome: Import A Spreadsheet; Not Used at the top ----
  const T = await boot(seed({ animals: [], settings: {} }), Date.parse("2026-12-24T15:00:00"), guide);
  const { $, $$, click, toast, R } = T;
  const btn = $$('[data-act="addfile"]').find((x) => /Import A Spreadsheet/.test(x.textContent));
  assert.ok(btn && /Add Your First Animal/.test($("main").textContent), "the welcome screen offers Import A Spreadsheet");
  await R.addFileBytes("animals.csv", enc(rows)); await sleep(30);
  assert.ok($("#imunused") && /Not Used: Mood/.test($("#imunused").textContent), "Not Used is named");
  const order = [...$("#sheethost").querySelectorAll("p")].map((p) => p.id || p.textContent.slice(0, 20));
  assert.ok(order.indexOf("imunused") <= 2, `and it leads the sheet (${order.slice(0, 4).join(" | ")})`);
  assert.ok(!/Columns Read:.*Mood/.test($("#sheethost").textContent), "Columns Read names only what's read");
  await click('[data-act="save"]'); await sleep(60);
  assert.ok(/3 In Archived Animals/.test(toast()), `${toast()} ${R.model.animals.length}`);
  assert.strictEqual(R.model.archived.filter((a) => a.archivedWhy === "limit").length, 3);
  console.log("ok - welcome Import A Spreadsheet; Not Used leads the preview; 3 parked at the free limit");
  // ---- free: Bring Back All opens Pro ----
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="more:archived"]');
  assert.ok(/Over The Free Limit/.test($("main").textContent), "the reason reads Over The Free Limit");
  await click('[data-act="bringall"]'); await sleep(30);
  assert.ok($("#sheethost .sheet") && /Pro/.test($("#sheethost").textContent) && R.model.archived.length === 3, "free: Bring Back All opens the Pro sheet");
  await click('#sheethost [data-act="close"]');
  // ---- Pro: they come back by themselves (Stephen, Jan 1 2027; test6903); after Undo, Bring Back All 3 from the Pro
  // sheet's thank-you and from Archived ----
  R.db.settings.pro = true; R.refresh(); R.render();
  for (let i = 0; i < 50 && R.model.archived.length; i++) await sleep(20);
  assert.ok(R.model.active.length === 8 && /Brought Back 3 Animals From Archived/.test(toast()), toast());
  await click("#toastact"); await sleep(60);
  assert.strictEqual(R.model.archived.length, 3, "Undo: back in Archived");
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:pro"]'); await sleep(30);
  const pb = $('#sheethost [data-act="bringall"]');
  assert.ok(pb && /Bring Back All 3/.test(pb.textContent), "the Pro sheet, once Pro: Bring Back All 3");
  await click(pb); await sleep(80);
  assert.ok(R.model.active.length === 8 && !R.model.archived.length && /Brought Back 3 Animals/.test(toast()), toast());
  await click("#toastact"); await sleep(60);
  assert.strictEqual(R.model.archived.length, 3, "Undo puts them back in Archived");
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="more:archived"]');
  await click('main [data-act="bringall"]'); await sleep(80);
  assert.ok(R.model.active.length === 8, "from Archived too");
  console.log("ok - Pro: Bring Back All 3, from the Pro sheet and from Archived, with Undo");

  // ---- a store build: the Pro sheet from Archived › Bring Back asks for its prices ----
  const build = { number: 9, commit: "abcdef1234", date: "2026-12-25", store: "play", proForAll: false };
  const S = await boot(seed({ animals: [..."ABCDEF"].map((n, i) => animal(`Snake ${n}`, { species: "Ball Python", group: "snake", ...(i === 5 ? { archived: true, archivedOn: "2026-12-01" } : {}) })), settings: {} }), Date.parse("2026-12-24T15:00:00"), (w) => { w.fetch = async (u) => (/build\.json/.test(String(u)) ? { ok: true, json: async () => build } : { ok: false }); });
  assert.ok(S.R.billing, "the store build has billing");
  await S.click('[data-act="tab"][data-t="animals"]'); await S.click('[data-act="more:archived"]');
  await S.click('main [data-act="unarchive"]'); await S.sleep(80);
  const t = S.$(".sheet").textContent;
  assert.ok(!/Loading prices/.test(t), `not stuck on Loading prices… (${t.slice(0, 200)})`);
  console.log("ok - the Pro sheet from Archived › Bring Back loads its prices");
  console.log("test5987 ok"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
