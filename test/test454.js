// Plant Guide in Edit Tank: the open plant's line offers "Add Care Info?" from its name (follows typing), Other / Find
// opens a picker that searches the guide; the pick is saved with Save (name unchanged, `upd` stamped); No Care Info
// takes it off. Light For Plants is saved as the tank's `plantLight` and drives the light tips. Text is escaped.
const assert = require("assert");
const { boot, rec, tick, txt } = require("./plant-boot.js");
(async () => {
  const plants = [{ id: "a", name: "Monte Carlo", cells: ["fl"], tags: [], upd: 1 }, { id: "b", name: "Mystery Stem", cells: ["bc"], tags: [], upd: 1 }, { id: "c", name: "<b>x</b> Fern", cells: ["bc"], tags: [], upd: 1, plant: "java-fern" }];
  const h = await boot({ tanks: [rec("Scape", { id: "scape", name: "Scape", livestock: [], equipmentList: [], plants2: plants })] });
  await h.open("Scape");
  h.$("editbtn").click(); await tick();
  assert.ok(h.$("pg_lightrow"), "Light For Plants in the Plants section");
  const open = async (id) => { h.qa("[data-plopen]").find((b) => b.dataset.plopen === id).click(); await tick(); };
  await open("a");
  let line = h.$("pl_pg"); assert.ok(line, "plant guide line");
  assert.ok(txt(line).includes("Add Care Info?"), txt(line));
  // typing a new name: the offer follows it
  h.set("pl_name", "Dwarf Hairgrass"); await tick();
  assert.ok(txt(h.$("pl_pg")).includes("Add Care Info?") && h.q("#pl_pg [data-pgset]").dataset.pgset === "dwarf-hairgrass", "follows the name");
  h.set("pl_name", "Monte Carlo"); await tick();
  h.q("#pl_pg [data-pgset]").click(); await tick();
  assert.ok(/^✅ Monte Carlo: Care Info From Monte Carlo · Name Unchanged · Saves With The Tank$/.test(h.last()), h.last());
  assert.ok(txt(h.$("pl_pg")).includes("✓ Care Info: Monte Carlo"));
  // the other plant: no match, Find opens the picker; search and pick
  h.$("pl_done").click(); await tick(); await open("b");
  assert.ok(txt(h.$("pl_pg")).includes("Find In The Plant Guide"));
  const sig0 = h.card._edSig();
  h.q("#pl_pg [data-pgpick]").click(); await tick();
  assert.strictEqual(h.card._edSig(), sig0, "opening the picker isn't a change to the form");
  const q = h.q("#pl_pg .pgq"); assert.ok(q, "picker search box");
  h.set(q, "ludwigia repens"); await tick();
  const opt = h.qa("#pl_pg .spopt").find((b) => b.dataset.pgset === "ludwigia-repens"); assert.ok(opt, "search results");
  opt.click(); await tick();
  assert.ok(txt(h.$("pl_pg")).includes("✓ Care Info: Ludwigia Repens"));
  assert.ok(!h.q("#pl_pg .pgq"), "picker closed");
  // the escaped one: its guide line and its name are text
  h.$("pl_done").click(); await tick(); await open("c");
  assert.ok(h.$("pl_name").value === "<b>x</b> Fern", "name kept as typed");
  h.q("#pl_pg [data-pgpick]").click(); await tick();
  h.q("#pl_pg [data-pgset='']").click(); await tick();
  assert.ok(/No Care Info · Saves With The Tank$/.test(h.last()), h.last());
  h.$("pl_done").click(); await tick();
  // Light For Plants: High, then tap again clears, then Low
  const lb = (k) => h.q(`[data-pglight="${k}"]`);
  lb("high").click(); await tick(); assert.strictEqual(h.last(), "✅ Light For Plants: High · Saves With The Tank");
  lb("high").click(); await tick(); assert.strictEqual(h.last(), "✅ Light For Plants: Cleared · Saves With The Tank");
  lb("low").click(); await tick(); assert.strictEqual(lb("low").getAttribute("aria-pressed"), "true");
  h.$("edsave").click(); await tick(200);
  const t = h.tank("Scape"), by = (id) => t.plants2.find((x) => x.id === id);
  assert.strictEqual(t.plantLight, "low", "light saved on the tank");
  assert.strictEqual(by("a").plant, "monte-carlo"); assert.strictEqual(by("a").name, "Monte Carlo");
  assert.strictEqual(by("b").plant, "ludwigia-repens"); assert.strictEqual(by("b").name, "Mystery Stem", "name unchanged");
  assert.strictEqual(by("c").plant, null, "taken off (null)");
  for (const id of ["a", "b", "c"]) assert.ok(by(id).upd > 1, `upd stamped on ${id}`);
  // the popup now: low light → Monte Carlo's carpet tip (no CO2 tip: no equipment listed, can't tell)
  await tick(100);
  const tips = h.q(".pgtips"); assert.ok(tips, "tips");
  assert.ok(txt(tips).includes("Monte Carlo carpets best with medium light; this tank has low light."), txt(tips));
  assert.ok(!txt(tips).includes("CO2"), "no CO2 tip without equipment");
  assert.ok(!h.q(".pgtips b"), "no markup from names");
  // tips off: Edit Tank offers Turn On
  h.$("pgoff").click(); await tick();
  h.$("editbtn").click(); await tick();
  assert.ok(h.$("pgon"), "Turn On in Edit Tank"); h.$("pgon").click(); await tick();
  assert.strictEqual(h.last(), "✅ Plant Tips On"); assert.ok(!h.$("pgon"));
  // an unchanged Save is still "No Changes" (the light box doesn't make a change by itself)
  h.$("edsave").click(); await tick(150);
  assert.strictEqual(h.last(), "No Changes");
  console.log("test454 ok");
})().catch((e) => { console.error(e); process.exit(1); });
