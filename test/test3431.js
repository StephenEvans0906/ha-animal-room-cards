// test3431 (R9 findings 8, 9, 10, 20, sweep): Corkbark. Edit Animal keeps a Name left as shown exactly ("rex", an older
// name over 60 characters with lower-case words) and saves the box typed in. A gear Every left as shown is kept ("2 weeks",
// null) on a rename; swapping two gear names swaps the whole rows (no "Last Must Be A Date"). An own care row left as shown
// keeps its stored name. Make Animals from a mother whose older species is over 80 characters cuts it and says so.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const item = (summary, d, uid) => ({ uid, summary, status: "needs_action", description: J(d) });
const store = (animals, log = []) => ({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J({ pro: true }) });
const act = async (T, a, data = {}, ms = 80) => { const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a; Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; }); T.w.document.getElementById("app").appendChild(b); b.click(); b.remove(); await T.sleep(ms); };
const rex = (x) => ({ id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, ...x });
const rec = (T) => JSON.parse(T.R.db.lists.animals[0].description);
(async () => {
  for (const name of ["rex", "Pastel lesser clown het pied female 2024 from Bob Smith reptiles #12"]) {
    const T = await boot(store([item(name, rex({ name }), "u-rex")]));
    await act(T, "editanimal", { id: "rex" }); T.fill("a_notes", "calm"); await T.click('#sheethost [data-act="save"]');
    assert.ok(/✅ Saved/.test(T.toast()), `${name}: ${T.toast()}`);
    assert.strictEqual(rec(T).name, name); assert.strictEqual(T.R.db.lists.animals[0].summary, name); assert.strictEqual(rec(T).notes, "calm");
  }
  for (const every of ["2 weeks", null]) {
    const gear = [{ name: "Mister", kind: "other", every, last: "2026-12-01", note: "Exo Terra" }];
    const T = await boot(store([item("Rex", rex({ gear }), "u-rex")]));
    await act(T, "editanimal", { id: "rex" }); T.fill("a_gear0", "Mister 2"); await T.click('#sheethost [data-act="save"]');
    assert.ok(/✅ Saved Rex/.test(T.toast()), T.toast());
    assert.strictEqual(J(rec(T).gear), J([{ ...gear[0], name: "Mister 2" }]), J(rec(T).gear));
  }
  {
    const gear = [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }, { name: "UVB Tube", kind: "uvb", every: 182, last: "06/15/2026" }];
    const T = await boot(store([item("Rex", rex({ gear }), "u-rex")]));
    await act(T, "editanimal", { id: "rex" }); T.fill("a_gear0", "UVB Tube"); T.fill("a_gear1", "Thermostat"); await T.click('#sheethost [data-act="save"]');
    assert.ok(/✅ Saved Rex/.test(T.toast()), T.toast());
    assert.strictEqual(J(rec(T).gear), J([gear[1], gear[0]]), J(rec(T).gear));
  }
  {
    // renaming row 1 onto row 3's name is refused, even though the row it brings is stored whole (R9)
    const gear = [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01" }, { name: "UVB Tube", kind: "uvb", every: 182 }, { name: "Cork Hide", every: 0, last: "2026-11-01" }];
    const T = await boot(store([item("Rex", rex({ gear }), "u-rex")]));
    await act(T, "editanimal", { id: "rex" }); T.fill("a_gear0", "Cork Hide"); await T.click('#sheethost [data-act="save"]');
    const err = (T.$("#sherr") && T.$("#sherr").textContent) || T.toast();
    assert.ok(/Cork Hide Is Already In The Gear List/.test(err), err); assert.strictEqual(J(rec(T).gear), J(gear));
  }
  {
    const own = [{ k: "own_perch", name: "perch check", every: 14 }, { k: "own_lamp", name: "Lamp Check", every: 30 }];
    const T = await boot(store([item("Rex", rex({ careOwn: own, care: { own_perch: "2 weeks", own_lamp: 30 } }), "u-rex")]));
    await act(T, "editanimal", { id: "rex" });
    const e1 = T.w.document.querySelector('[id^="a_own_e"][id$="1"]'); assert.ok(e1, "own care Every box"); e1.value = "20";
    await T.click('#sheethost [data-act="save"]');
    assert.ok(/✅ Saved Rex/.test(T.toast()), T.toast());
    assert.strictEqual(rec(T).careOwn[0].name, "perch check", J(rec(T).careOwn)); assert.strictEqual(rec(T).care.own_perch, "2 weeks", J(rec(T).care));
    assert.strictEqual(rec(T).care.own_lamp, 20);
  }
  {
    const luna = { id: "luna", name: "Luna", species: "Leopard Gecko " + "x".repeat(86), sex: "Female", group: "lizard", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1 };
    const log = [item("c", { id: "c1", animalId: "luna", type: "clutch", count: 4, good: 4, date: "2026-10-01", sortKey: Date.parse("2026-10-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-c1"),
      item("h", { id: "h1", animalId: "luna", type: "hatch", clutchId: "c1", count: 2, date: "2026-12-01", sortKey: Date.parse("2026-12-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-h1")];
    const T = await boot(store([item("Luna", luna, "u-luna")], log));
    await act(T, "brhatchlings", { id: "c1" }, 120); await act(T, "brmakeall", {}, 200);
    assert.strictEqual(T.R.db.lists.animals.length, 3, T.toast());
    assert.ok(/Species Is Longer Than 80 Characters: Cut To Fit/.test(T.toast()), T.toast());
    assert.strictEqual(JSON.parse(T.R.db.lists.animals[1].description).species.length <= 80, true);
  }
  console.log("test3431 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
