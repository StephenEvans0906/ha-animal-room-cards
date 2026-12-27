// test3500 (R10 blocker 1): Corkbark Make Animals from a clutch whose typed father's name is over 80 characters, or whose
// pairing line (mother × father) is over 200, adds every hatchling: sireName is cut to 80 and lineage to 200, and the
// toast names each cut, as a long species is. The Father / Male boxes on the Pairing and Clutch forms take up to 80.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const item = (summary, d, uid) => ({ uid, summary, status: "needs_action", description: J(d) });
const store = (animals, log = []) => ({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J({ pro: true }) });
const act = async (T, a, data = {}, ms = 80) => { const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a; Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; }); T.w.document.getElementById("app").appendChild(b); b.click(); b.remove(); await T.sleep(ms); };
(async () => {
  for (const [damName, sire, wantSire, wantLin] of [
    ["Luna", "Pastel Enchi Clown Het Pied Proven Male From Bob Smith Reptiles Phoenix (2024) #12", true, false],
    ["L".repeat(80), "Big " + "Daddy ".repeat(21), true, true],
    ["Luna", "Zeus", false, false],
  ]) {
    const luna = { id: "luna", name: damName, species: "Ball Python", sex: "Female", group: "snake", feedDays: 7, acquired: "2024-01-01", updated: 1, v: 1 };
    const log = [item("c", { id: "c1", animalId: "luna", type: "clutch", count: 4, good: 4, what: sire.trim(), date: "2026-10-01", sortKey: Date.parse("2026-10-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-c1"),
      item("h", { id: "h1", animalId: "luna", type: "hatch", clutchId: "c1", count: 2, date: "2026-12-01", sortKey: Date.parse("2026-12-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-h1")];
    const T = await boot(store([item(damName, luna, "u-luna")], log));
    await act(T, "brhatchlings", { id: "c1" }, 120); await act(T, "brmakeall", {}, 200);
    const kids = T.R.db.lists.animals.slice(1).map((it) => JSON.parse(it.description));
    assert.strictEqual(kids.length, 2, `${sire.length}: ${T.toast()}`);
    assert.ok(/^✅ Added 2 Hatchlings/.test(T.toast()), T.toast());
    assert.strictEqual(/Father's Name Is Longer Than 80 Characters: Cut To Fit/.test(T.toast()), wantSire, T.toast());
    assert.strictEqual(/Lineage Is Longer Than 200 Characters: Cut To Fit/.test(T.toast()), wantLin, T.toast());
    assert.ok(kids[0].sireName.length <= 80 && kids[0].lineage.length <= 200, J(kids[0]).slice(0, 300));
    if (!wantSire) assert.strictEqual(kids[0].sireName, "Zeus");
    // the Pairing and Clutch forms' Father / Male boxes take up to 80
    await act(T, "brpairnew", { id: "luna" }, 120);
    assert.strictEqual(T.$("#b_sirename").getAttribute("maxlength"), "80", "pairing Male box");
    await act(T, "brclutchnew", { id: "luna" }, 120);
    assert.strictEqual(T.$("#b_sirename").getAttribute("maxlength"), "80", "clutch Father box");
  }
  console.log("test3500 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
