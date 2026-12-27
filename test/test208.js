// Reptile R8: care schedules (blank = not tracked), enclosure gear with action words, dueSchedule() feeding the header,
// the Care section with Tend All (one Undo), Edit Animal targets saved into tgt, stale sensors age out.
const assert = require("assert");
const R = require("./reptile-rig.js");
(async () => {
  const seed = R.SEED();
  const h = R.make(seed); await h.ready();
  // nothing new shows until a schedule is set
  assert.ok(!/Care Due/.test(h.text()) && !h.q("[data-tend]") && !/🌿 Care/.test(h.text()), "no Care section before any schedule");
  // Edit Animal: misting every 2 days, a UVB bulb last changed 200 days ago (default every 182 days)
  await h.click("[data-open='a1']"); await h.click("#editbtn");
  h.set("ed_care_mist", "2"); h.set("ed_care_soak", "abc");
  await h.click("#edsave"); assert.ok(/Soak Must Be A Whole Number/.test(h.last()), h.last());
  h.set("ed_care_soak", ""); h.set("ed_gname_0", "arcadia t5"); h.set("ed_gkind_0", "uvb"); h.set("ed_gevery_0", "182"); h.set("ed_glast_0", "2026-06-04"); // (R9: a new row has no kind and blank Every is No Schedule, so both are picked)
  h.set("ed_t_tDay_0", "82"); h.set("ed_t_tDay_1", "88"); h.set("ed_t_dayStart", "7"); h.set("ed_t_dayEnd", "22");
  await h.click("#edsave");
  const ch = h.scriptCalls("reptile_update").pop().data.changes;
  assert.strictEqual(JSON.stringify(ch.care), JSON.stringify({ mist: 2 }), "care sent: " + JSON.stringify(ch));
  assert.strictEqual(ch.careSet.mist, "2026-12-21", "the day the schedule was set");
  assert.strictEqual(JSON.stringify(ch.gear), JSON.stringify([{ name: "Arcadia T5", kind: "uvb", every: 182, last: "2026-06-04" }]));
  assert.strictEqual(JSON.stringify(ch.tgt), JSON.stringify({ tDay: [82, 88], dayStart: 7, dayEnd: 22 }), "only the changed targets: " + JSON.stringify(ch.tgt));
  let sn = h.card._model().animals.find((a) => a.realName === "Snakey");
  assert.strictEqual(sn.careDue[0].due, "2026-12-23", "misting due 2 days after it was set");
  assert.ok(sn.gearList[0].isDue && sn.gearList[0].late === 18, "UVB overdue 18 days: " + JSON.stringify(sn.gearList[0]));
  // the popup's Care block and ✓ buttons
  assert.ok(/Misting/.test(h.modal()) && /Due In 2d/.test(h.modal()) && /Arcadia T5/.test(h.modal()) && /Overdue 18d/.test(h.modal()), h.modal().slice(0, 600));
  await h.click("[data-gear='0']");
  const ge = h.logs().pop(); assert.ok(ge.type === "gear" && ge.what === "Arcadia T5" && ge.act === "Bulb Changed", JSON.stringify(ge));
  assert.ok(h.lastT().action, "gear ✓ has Undo");
  sn = h.card._model().animals.find((a) => a.realName === "Snakey"); assert.ok(!sn.gearList[0].isDue && sn.gearList[0].due === "2027-06-21");
  await h.click("#close");
  // dueSchedule: today, then the 23rd has misting
  const ds = h.card.dueSchedule(4);
  assert.strictEqual(ds.length, 4);
  assert.ok(ds[2].named.some((x) => /Misting Due: Snakey/.test(x)), JSON.stringify(ds[2]));
  assert.ok(ds[0].items.some((x) => x.kind === "feed" && x.animal === "Gus"), "today's feeds are in it");
  // Gus: misting set to 1 day, set 3 days ago, never done → due today, overdue; Kyle too
  for (const uid of ["a2", "a3"]) { const it = h.data["todo.reptiles"].find((x) => x.uid === uid); it.description = JSON.stringify({ ...JSON.parse(it.description), care: { mist: 1 }, careSet: { mist: "2026-12-18" } }); }
  h.card._data["todo.reptiles"] = h.data["todo.reptiles"].map((x) => ({ ...x })); h.card._render();
  assert.ok(/2 Care Due/.test(h.text()), "header counts care due today: " + h.text().slice(0, 200));
  assert.ok(/🌿 Care/.test(h.text()) && h.q("[data-tend='mist']"), "Care section with Tend All");
  const n0 = h.logs().length;
  await h.click("[data-tend='mist']", 40);
  assert.strictEqual(h.logs().length, n0 + 2, "one entry per animal due");
  assert.ok(h.logs().slice(-2).every((l) => l.type === "care" && l.care === "mist" && l.what === "Misted"));
  assert.ok(/Misted: (Kyle, Gus|Gus, Kyle)/.test(h.last()) && h.lastT().action, h.last());
  assert.ok(!/Care Due/.test(h.text()), "nothing due after Tend All");
  await h.lastT().action.action(); await h.tick(1500);
  assert.strictEqual(h.logs().length, n0, "one Undo takes both back");
  // stale sensor: an off-target reading older than 3 hours raises no alert
  const it = h.data["todo.reptiles"][0]; it.description = JSON.stringify({ ...JSON.parse(it.description), haTemp: "sensor.t1", tgt: { tDay: [82, 88], tNight: [82, 88] } });
  h.card._data["todo.reptiles"] = h.data["todo.reptiles"].map((x) => ({ ...x }));
  h.hass.states["sensor.t1"] = { state: "70", attributes: { unit_of_measurement: "°F" }, last_updated: new Date(h.now() - 60000).toISOString() };
  h.card._render(); assert.ok(/Off Target/.test(h.text()), "fresh off-target reading shows");
  h.hass.states["sensor.t1"] = { ...h.hass.states["sensor.t1"], last_updated: new Date(h.now() - 4 * 3600000).toISOString() };
  h.card._render(); assert.ok(!/Off Target/.test(h.text()), "a 4-hour-old reading ages out");
  console.log("test208 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
