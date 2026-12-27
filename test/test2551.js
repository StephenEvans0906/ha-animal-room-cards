// The Pet Sitter Sheet and Away Dates (test2551): in Siphon the sheet's dates and tanks come from the trip, and it
// remembers that trip (sitter.json `trip`): reopened mid-trip after the trip was edited (Back moved, a tank added) it
// follows the edit (D3 #6), while an unchanged trip keeps what the person changed on the sheet. The preview's pager
// (shared by all three apps, D2 L4): ‹ Back is disabled on the first page and Next › on the last.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const EXTRA = ["cards/journal.js", "app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];

(async () => {
  const files = {};
  const h = await boot({ files, now: "2026-12-16T10:00:00", extra: EXTRA });
  await seed(h);
  const c = h.card(), A = h.w.ARC.AWAY;
  const mem = {}, backend = { async read(f) { return mem[f] || null; }, async write(f, d) { mem[f] = d; } };
  const sheetOf = (hh) => hh.w.SiphonSitter.create({ backend, card: () => hh.card(), toast() {}, problem() {} });
  const tr = await A.save(c, "", { from: "2026-12-16", to: "2026-12-21", ids: ["black-rose", "murder-bowl"] }); await tick(80);
  const s1 = await sheetOf(h).host.load();
  assert.strictEqual(JSON.stringify([s1.from, s1.to, s1.skip]), JSON.stringify(["2026-12-16", "2026-12-21", ["lotl-lounge"]]), "the trip's dates and tanks"); // (arrays from jsdom's realm)
  assert.strictEqual(s1.trip.id, tr.id, "the trip it came from");
  await sheetOf(h).save(s1);
  assert.strictEqual(JSON.parse(mem["sitter.json"]).trip.id, tr.id, "saved with the sheet");

  // unchanged trip: the person's own change on the sheet stands
  await sheetOf(h).save({ ...s1, skip: ["lotl-lounge", "murder-bowl"] });
  const s2 = await sheetOf(h).host.load();
  assert.strictEqual(JSON.stringify(s2.skip), JSON.stringify(["lotl-lounge", "murder-bowl"]), "the person left Murder Bowl out: kept");

  // Dec 18: the trip is edited under way (Back Dec 23, Lotl Lounge goes too): the sheet follows it
  const h2 = await boot({ files, now: "2026-12-18T10:00:00", extra: EXTRA });
  assert.ok(await h2.w.ARC.AWAY.save(h2.card(), tr.id, { from: "2026-12-16", to: "2026-12-23", ids: ["black-rose", "murder-bowl", "lotl-lounge"] })); await tick(80);
  const s3 = await sheetOf(h2).host.load();
  assert.strictEqual(s3.to, "2026-12-23", "the new Back date");
  assert.strictEqual(s3.from, "2026-12-18", "from today (the days already gone are past)");
  assert.ok(!s3.skip.includes("lotl-lounge"), "Lotl Lounge is on the sheet now");
  assert.ok(s3.skip.includes("murder-bowl"), "the person's own left-out tank, still on the trip, stays left out");
  assert.strictEqual(s3.trip.to, "2026-12-23");

  // the pager: open the sheet with every tank, a sheet of several pages
  const S = h2.w.SiphonSitter.create({ backend, card: () => h2.card(), toast() {}, problem() {} });
  await S.save({ ...s3, skip: [] });
  await S.open();
  const D = h2.w.document, $ = (id) => D.getElementById(id);
  for (let i = 0; i < 150 && !/Page 1 Of/.test(($("stpgn") || {}).textContent || ""); i++) await tick(20);
  const pages = +(($("stpgn").textContent.match(/Of (\d+)/) || [])[1] || 0);
  assert.ok(pages >= 2, `several pages (${$("stpgn").textContent})`);
  assert.ok($("stpgp").disabled && !$("stpgn2").disabled, "page 1: ‹ Back off, Next › on");
  for (let p = 1; p < pages; p++) { $("stpgn2").click(); for (let i = 0; i < 100 && !new RegExp(`Page ${p + 1} Of`).test($("stpgn").textContent); i++) await tick(20); }
  assert.ok(new RegExp(`Page ${pages} Of ${pages}`).test($("stpgn").textContent), $("stpgn").textContent);
  assert.ok(!$("stpgp").disabled && $("stpgn2").disabled, "the last page: Next › off, ‹ Back on");
  $("stpgp").click(); for (let i = 0; i < 100 && !new RegExp(`Page ${pages - 1} Of`).test($("stpgn").textContent); i++) await tick(20);
  assert.ok(!$("stpgn2").disabled, "back a page: Next › on again");
  assert.ok(/^5 days with the sitter: Fri, Dec 18 – Tue, Dec 22\. Back Wed, Dec 23 is your first day home\.$/.test($("stdays").textContent), $("stdays").textContent);
  console.log("test2551 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
