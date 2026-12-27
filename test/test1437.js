// Corkbark breeding with the guide's incubation data (test1437): a mother linked to a guide entry that has inc gets a hatch
// window instead of "Typical Range Unknown". Temperature bands (byTemp): the band holding the incubator's °F, the nearest
// band marked "About" when it's outside them all, the whole range without a temperature; one source ("inc" in unc) says
// "About"; the Log A Clutch form shows it and follows the typed temperature; the countdown and Hatching Soon use it.
// (The data here is made up for the test: it's put on the loaded guide's entries.)
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal } = require("./breed-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
(async () => {
  const animals = [animal("Ruby", { species: "Leopard Gecko", sex: "Female", group: "lizard", guide: "leopard-gecko" }), animal("Pumpkin", { species: "Ball Python", sex: "Female", group: "snake", guide: "ball-python" })];
  const T = await boot(seed({ animals }), undefined, (w) => { w.__guideLoader = async () => {
    for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
    const g = w.ReptileGuide;
    const lg = g.byId("leopard-gecko"); lg.inc = { byTemp: [{ f: [79, 80], days: [55, 60] }, { f: [82, 84], days: [45, 53] }, { f: [87, 88], days: [35, 40] }] }; lg.unc = (lg.unc || []).filter((u) => u !== "inc"); // the shipped entry has inc marked About (test2650 checks it)
    const bp = g.byId("ball-python"); bp.inc = { days: [55, 60], f: [88, 90] }; bp.unc = (bp.unc || []).concat("inc");
  }; });
  const { w, $, $$, click, fill, toast, R, setNow } = T;
  const D = w.document;
  const kv = () => { const s = $$(".apage .kv span").map((e) => e.textContent); const o = {}; for (let i = 0; i < s.length; i += 2) o[s[i]] = s[i + 1]; return o; };
  const redraw = async () => { const el = D.getElementById("b_dam"); el.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(30); };
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  // load the guide (the app loads it the first time it's needed)
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]'); await sleep(60);
  assert.ok(w.ReptileGuide && w.ReptileGuide.ready(), "guide loaded");
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  // ---- Ruby: no temperature yet → the whole range; typed 83 → that band; 90 → nearest, About
  await click('.appbar [data-act="brclutchnew"]');
  assert.strictEqual($("#b_dam").value, "ruby");
  assert.ok(/From the care guide \(35–60 Days \(Depends On The Temperature\)\)/.test($("#sheethost").textContent), $("#sheethost").textContent);
  assert.ok(!$("#b_expect"), "no expected-date box when the guide has a window");
  fill("b_count", "2"); fill("b_date", "2026-12-01"); fill("b_incf", "83"); await redraw();
  assert.ok(/From the care guide \(At 82–84°F: 45–53 Days\): hatching Jan 15–Jan 23/.test($("#sheethost").textContent), $("#sheethost").textContent);
  fill("b_incf", "90"); await redraw();
  assert.ok(/\(About At 87–88°F: 35–40 Days · 90°F Is Outside The Guide's Range\): hatching Jan 5–Jan 10/.test($("#sheethost").textContent));
  fill("b_incf", "83"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: Ruby Clutch Laid · 2 Eggs");
  let k = kv(); assert.strictEqual(k["Hatch Window"], "Jan 15–Jan 23 (At 82–84°F: 45–53 Days)", JSON.stringify(k));
  assert.strictEqual($(".status").textContent, "Hatch In 22–30 Days");
  // the incubator's temperature changed in Edit: the window follows it
  await click('.appbar [data-act="bredit"]'); fill("b_incf", "90"); await click('[data-act="save"]');
  k = kv(); assert.strictEqual(k["Hatch Window"], "Jan 5–Jan 10 (About At 87–88°F: 35–40 Days · 90°F Is Outside The Guide's Range)");
  assert.strictEqual($(".status").textContent, "Hatch In 12–17 Days");
  // Hatching Soon in the window's last week before it opens
  setNow(Date.parse("2026-12-29T15:00:00")); R.refresh(); R.render();
  assert.strictEqual($(".status").textContent, "🐣 Hatching Soon: Window Opens In 7 Days");
  setNow(Date.parse("2026-12-24T15:00:00")); R.refresh(); R.render();
  // ---- Pumpkin: plain days with a temperature, one source → About
  await click('[data-act="back"]'); await click('.appbar [data-act="brclutchnew"]');
  D.getElementById("b_dam").value = "pumpkin"; await redraw();
  assert.ok(/\(About At 88–90°F: 55–60 Days\)/.test($("#sheethost").textContent), $("#sheethost").textContent);
  fill("b_count", "6"); fill("b_date", "2026-12-20"); await click('[data-act="save"]');
  k = kv(); assert.strictEqual(k["Hatch Window"], "Feb 13–Feb 18 (About At 88–90°F: 55–60 Days)");
  // Today shows both countdowns
  await click('[data-act="tab"][data-t="today"]');
  const t = $("main").textContent;
  assert.ok(/🥚 Ruby · 2 EggsHatch In 12–17 Days/.test(t) && /🥚 Pumpkin · 6 EggsHatch In 51–56 Days/.test(t), t);
  console.log("test1437 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
