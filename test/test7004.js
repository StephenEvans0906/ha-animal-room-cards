// test7004 (Stephen, Jan 1 2027, decision 6): Corkbark Edit Animal has Lights On and Lights Off (whole hours, 7:00 AM and
// 7:00 PM by default), shown where day and night targets differ (night targets, hours already set, or typing a night
// target; Pro with a Govee sensor too). They are saved on the record (tgt dayStart / dayEnd) only once changed, so an
// animal without them keeps 7 to 7. Every reader agrees at every hour: Govee rangesAt and isNight (rgovee.js), the Home
// Assistant link (link/rlive.js), the reading form's Day / Night, and the dashboard cards' targetsAt (cards/shared.js),
// with the 7-7 default when unset and the 2 ramp hours after each. Backup and restore keep them (they are on the record);
// the Animals spreadsheet's Care Targets column writes and reads them ("Lights On 9; Lights Off 21").
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const { boot } = require("./reptile-app-rig.js");
const M = require("../apps/reptile/www/rmodel.js");
const GV = require("../apps/reptile/www/rgovee.js");
const LV = require("../apps/reptile/link/rlive.js");
const J = JSON.stringify;
// the dashboard's targetsAt (cards/shared.js, in a window)
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
dom.window.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
const TA = dom.window.ARC.targetsAt;
assert.ok(typeof TA === "function", "ARC.targetsAt");
// ---- every reader agrees ----
const unset = { tDay: [80, 86], tNight: [70, 75], rhDay: [40, 50], rhNight: [60, 70] }, set = { ...unset, dayStart: 9, dayEnd: 21 };
assert.strictEqual(J(M.lightsOf({})), J({ on: 7, off: 19, set: false }));
assert.strictEqual(J(M.lightsOf(set)), J({ on: 9, off: 21, set: true }));
assert.strictEqual(M.lightsOf({ dayStart: 20, dayEnd: 8 }).set, false, "Lights Off before Lights On is not used");
for (const tg of [unset, set]) {
  for (let hr = 0; hr < 24; hr++) {
    const g = GV.rangesAt(GV.recordTgt(tg), hr), l = LV.rangesAt(LV.recordTgt(tg), hr), d = TA(JSON.parse(J(tg)), hr);
    assert.strictEqual(J([g.t, g.rh]), J([l.t, l.rh]), `Govee and the link at ${hr}:00 (${J(tg)})`);
    assert.strictEqual(J([g.t, g.rh]), J([d.tr, d.hrng]), `Govee and the dashboard at ${hr}:00 (${J(tg)}): ${J(g)} vs ${J(d)}`);
    const ms = new Date(2027, 0, 5, hr, 30).getTime(), L = M.lightsOf(tg);
    assert.strictEqual(GV.isNight(tg, ms), !(hr >= L.on && hr < L.off), `isNight at ${hr}:00`);
    assert.strictEqual(M.isNightAt(tg, ms), GV.isNight(tg, ms));
  }
}
assert.strictEqual(J(TA({ tDay: [80, 86] }, 23)), J({ day: true, tr: [80, 86], hrng: undefined }), "the dashboard: day targets only, all day as before");
// ---- the Animals spreadsheet keeps them ----
const RI = require("../apps/reptile/www/rimport.js");
(async () => {
  const T = await boot({}, new Date(2027, 0, 5, 20, 0).getTime());
  const { $, click, fill, toast, R } = T;
  await T.addAnimal("Noodle", { a_species: "Ball Python" });
  const id = R.model.animals[0].id;
  const rec = () => JSON.parse(R.db.lists.animals.find((x) => JSON.parse(x.description).id === id).description);
  const edit = async () => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); await click(`[data-act="editanimal"][data-id="${id}"]`); };
  await edit();
  assert.ok($("#a_lon") && $("#a_loff"), "Edit Animal has Lights On and Lights Off");
  assert.strictEqual($("#a_lon").value, "7"); assert.strictEqual($("#a_loff").value, "19");
  assert.ok(/7:00 AM/.test($("#a_lon").selectedOptions[0].textContent) && /7:00 PM/.test($("#a_loff").selectedOptions[0].textContent), "shown as 7:00 AM and 7:00 PM");
  const shownNow = !$("#a_lights").hidden;
  // typing a night target shows them
  fill("a_t_tNight_0", "72"); $("#a_t_tNight_0").dispatchEvent(new T.w.Event("input", { bubbles: true }));
  assert.ok(!$("#a_lights").hidden, `a night target shows Lights On / Off (shown before: ${shownNow})`);
  fill("a_t_tNight_1", "76");
  await click('[data-act="save"]');
  assert.ok(rec().tgt && J(rec().tgt.tNight) === J([72, 76]) && rec().tgt.dayStart == null && rec().tgt.dayEnd == null, `left at 7 to 7: not written (${J(rec().tgt)}; ${toast()})`);
  // changed: saved
  await edit();
  assert.ok(!$("#a_lights").hidden, "an animal with night targets shows them");
  fill("a_lon", "9"); fill("a_loff", "21"); await click('[data-act="save"]');
  assert.strictEqual(J([rec().tgt.dayStart, rec().tgt.dayEnd]), J([9, 21]), `saved 9 and 21 (${toast()})`);
  // Off before On is refused
  await edit(); fill("a_lon", "20"); fill("a_loff", "8"); await click('[data-act="save"]');
  assert.ok(/Lights Off Must Be After Lights On/.test(toast() + (T.w.document.body.textContent)), "Lights Off before Lights On is refused");
  assert.strictEqual(rec().tgt.dayStart, 9, "and nothing changed");
  await click('[data-act="back"]').catch(() => {});
  // the reading form at 8 PM: still Day with Lights Off at 9 PM (7-7 would say Night)
  const a = R.model.animals.find((x) => x.id === id);
  assert.strictEqual(M.isNightAt(a.tgt, new Date(2027, 0, 5, 20, 0).getTime()), false, "8 PM is day with Lights Off at 9 PM");
  assert.strictEqual(M.isNightAt({ tNight: [70, 75] }, new Date(2027, 0, 5, 20, 0).getTime()), true, "8 PM is night with 7 to 7");
  const src = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rapp.js"), "utf8");
  assert.ok(src.includes("const night = s.night != null ? s.night : M.isNightAt(a && a.tgt, now());"), "the reading form's Day / Night uses the animal's hours");
  // backup keeps them
  const text = await R.db.exportBackup(new Date("2027-01-05T16:00:00Z"));
  assert.ok(/\\"dayStart\\":9/.test(text) || /"dayStart":9/.test(text), "the backup holds Lights On");
  // the Animals spreadsheet's Care Targets column
  const tt = RI.tgtText ? RI.tgtText(a.tgt) : null;
  assert.ok(tt != null && /Lights On 9/.test(tt) && /Lights Off 21/.test(tt), tt);
  const csv = R.csvOf ? R.csvOf("animals") : "";
  assert.ok(csv && /Lights On 9; Lights Off 21|Lights On 9.*Lights Off 21/.test(csv), "the Animals spreadsheet writes them");
  const rd = RI.tgtRead ? RI.tgtRead("Night Temp 70-75°F; Lights On 9; Lights Off 21") : null;
  assert.ok(rd && rd.tgt.dayStart === 9 && rd.tgt.dayEnd === 21, J(rd));
  console.log("test7004 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
