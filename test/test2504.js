// Spreadsheet import (test2504, D2 S2): Undo puts a tank the import changed back exactly as it was, its sync stamps (`fat`)
// too: a controller file that brought a new reading (ORP) into a tank with no water values of its own used to leave
// `fat.waterParams` stamped, so the owner sync took the phone for a newer edit of the water values. The sync still takes
// the Undo when the import had already synced (the value differs from the last sync's), and a dashboard edit made before
// the import, not yet synced, is no longer beaten by it.
const assert = require("assert");
const { bootApp, rec } = require("./import-rig");
const S = require("../app/www/sync.js");
const J = JSON.stringify;
(async () => {
  const files = { "fishroom/tanks.json": J([rec("Reef 40", { id: "reef-40", name: "Reef 40", livestock: [], fat: { name: 5 } })]) };
  const h = await bootApp(files);
  const raw = () => JSON.parse(files["fishroom/tanks.json"])[0];
  const strip = (d) => { const o = { ...d }; delete o.updated; delete o.v; return o; };
  const before = raw(), d0 = JSON.parse(before.description);
  await h.open("apex.csv", "Date,Time,Tmp,pH,ORP\n05/09/2026,08:00,78.1,8.10,350\n05/09/2026,20:00,78.4,8.05,340\n");
  if (h.$("si_q_tank")) h.select("si_q_tank", "reef-40");
  await h.check(); await h.go();
  assert.ok(/Imported/.test(h.toast()), h.toast());
  const imported = raw(), d1 = JSON.parse(imported.description);
  assert.ok(Array.isArray(d1.waterParams) && d1.waterParams.some((x) => x.name === "ORP"), "ORP added to the tank");
  assert.ok(d1.fat && d1.fat.waterParams, "the import stamped the water values");
  await h.undo();
  assert.ok(/Import Undone/.test(h.toast()), h.toast());
  const undone = raw(), d2 = JSON.parse(undone.description);
  assert.deepStrictEqual(strip(d2), strip(d0), `the tank exactly as before, stamps too: ${undone.description}`);
  // the import had synced (Home Assistant and the last sync hold it): the sync sends the Undo
  {
    const L = (t) => ({ tanks: [t], log: [], supplies: [], deleted: [] });
    const pl = S.planSync({ phone: L(undone), ha: L({ ...imported, uid: "ha-1" }), base: S.baseOf(L(imported)), now: Date.now() + 1000 });
    const up = pl.haOps.find((o) => o.list === "tanks" && o.op === "update");
    assert.ok(up && !("waterParams" in JSON.parse(up.description)), `Home Assistant gets the tank without the import's water values: ${J(pl.haOps)}`);
  }
  // not synced yet, and the dashboard changed the water values meanwhile (before the import): the dashboard's stay
  {
    const L = (t) => ({ tanks: [t], log: [], supplies: [], deleted: [] });
    const dash = { ...before, uid: "ha-1", description: J({ ...d0, waterParams: [{ k: "temp" }, { k: "no3" }], fat: { ...d0.fat, waterParams: 50 }, updated: 50 }) };
    const pl = S.planSync({ phone: L(undone), ha: L(dash), base: S.baseOf(L(before)), now: Date.now() + 1000 });
    const toPhone = pl.phoneOps.find((o) => o.list === "tanks" && o.op === "update"), toHA = pl.haOps.find((o) => o.list === "tanks" && o.op === "update");
    const ha = toHA ? JSON.parse(toHA.description) : JSON.parse(dash.description);
    assert.deepStrictEqual(ha.waterParams, [{ k: "temp" }, { k: "no3" }], "Home Assistant keeps the dashboard's water values");
    assert.ok(toPhone && J(JSON.parse(toPhone.description).waterParams) === J([{ k: "temp" }, { k: "no3" }]), "and the phone gets them");
  }
  console.log("test2504 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
