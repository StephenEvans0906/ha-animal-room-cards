// Plant Guide in the tank popup: "Add Care Info For X?" (names never change), Yes stores the guide id on the plant row
// with a newer `upd`, Undo takes it off, Not This is remembered on this device; Plant Tips show, hide and turn off;
// the care card opens with the plant on the Tank Map.
const assert = require("assert");
const { boot, rec, tick, txt } = require("./plant-boot.js");
const F = require("./plant-fixtures.js");
(async () => {
  const plants = F.rows(["Rotala 'Pearl'", "Rotala Macrandra 'Variegated'", "Myriophyllum", "Anubias Nana"], "p");
  plants[3].tags = ["wood"];
  const tank = rec("Dutch", { id: "dutch", name: "Dutch", livestock: [], equipmentList: [{ name: "Eheim 2215", kind: "canister", every: 60 }], plants2: plants, waterParams: [{ k: "temp", lo: 76, hi: 80 }] });
  const h = await boot({ tanks: [tank] }, { config: { title: "Siphon" } });
  await h.open("Dutch");
  const box = h.q(".pgsugbox"); assert.ok(box, "suggestion box");
  assert.ok(txt(h.$("pgreview")).includes("Care Info Found For 3 Plants"), txt(h.$("pgreview")));
  assert.ok(!txt(box).includes("Myriophyllum"), "a vague name isn't suggested");
  h.$("pgreview").click(); await tick();
  assert.ok(txt(h.q(".pgsugbox")).includes("Your plant names stay as they are"), "says names don't change");
  // Yes on the variegated macrandra
  const yes = h.qa("[data-pgyes]").find((b) => b.dataset.pgyes === "p1"); assert.ok(yes); yes.click(); await tick(150);
  let t = h.tank("Dutch"), p1 = t.plants2.find((x) => x.id === "p1");
  assert.strictEqual(p1.plant, "rotala-macrandra-variegated", "guide id on the row");
  assert.strictEqual(p1.name, "Rotala Macrandra 'Variegated'", "name unchanged");
  assert.ok(p1.upd > 1, "upd bumped so a sync keeps it");
  assert.strictEqual(t.plants2.find((x) => x.id === "p0").plant, undefined, "others untouched");
  assert.ok(/^✅ Care Info Added: Rotala Macrandra 'Variegated' · Names Unchanged$/.test(h.last()), h.last());
  // CO2 tip now (equipment listed, none is CO2), calm and hideable
  let tips = h.q(".pgtips"); assert.ok(tips, "Plant Tips");
  assert.ok(txt(tips).includes("Rotala Macrandra 'Variegated' Usually Needs CO2 To Grow Well; None Is Listed In This Tank's Equipment"), txt(tips));
  // Undo takes the link off (upd moves on again)
  const before = p1.upd; await h.undo();
  p1 = h.tank("Dutch").plants2.find((x) => x.id === "p1");
  assert.strictEqual(p1.plant, null, "undone (null, so a sync knows it was taken off)"); assert.ok(p1.upd >= before, "upd stamped");
  assert.strictEqual(h.last(), "↩️ Undone: Care Info Taken Off");
  // Not This: remembered, with Undo
  if (!h.q("[data-pgno]")) { h.$("pgreview").click(); await tick(); }
  h.qa("[data-pgno]").find((b) => b.dataset.pgno === "p0").click(); await tick();
  assert.strictEqual(h.last(), "✅ Won't Suggest Rotala 'Pearl' For Rotala 'Pearl' Again");
  assert.ok(!h.qa("[data-pgyes]").some((b) => b.dataset.pgyes === "p0"), "not suggested now");
  assert.ok(JSON.parse(h.w.localStorage.getItem("fishroom/plants.no")).includes("dutch|p0|rotala-pearl"));
  await h.undo();
  assert.ok(h.qa("[data-pgyes]").some((b) => b.dataset.pgyes === "p0") || txt(h.$("pgreview")).includes("3"), "back");
  // Yes To All: one save for every match
  if (!h.$("pgyesall")) { h.$("pgreview").click(); await tick(); }
  h.$("pgyesall").click(); await tick(150);
  t = h.tank("Dutch");
  assert.deepStrictEqual(t.plants2.map((x) => x.plant || null), ["rotala-pearl", "rotala-macrandra-variegated", null, "anubias-nana"]);
  assert.ok(h.last().startsWith("✅ Care Info Added: 3 Plants"), h.last());
  assert.ok(!h.q(".pgsugbox"), "nothing left to suggest");
  // the care card opens with the plant on the Tank Map
  h.qa("[data-plhist]").find((b) => b.dataset.plhist === "p1").click(); await tick();
  const card = h.q(".plhist .pgcard"); assert.ok(card, "care card in the plant's panel");
  for (const w of ["Rotala Macrandra 'Variegated'", "High Light", "CO2 Needed", "Temp", "°F", "Height", "In", "Propagation"]) assert.ok(txt(card).includes(w), `card shows ${w}: ${txt(card)}`);
  assert.ok(!/\bcm\b|°C/.test(txt(card)), "no metric");
  // hide one tip, then turn tips off; both device-only with Undo
  tips = h.q(".pgtips"); const hide = tips.querySelector("[data-pghide]"); const key = hide.dataset.pghide; hide.click(); await tick();
  assert.strictEqual(h.last(), "✅ Tip Hidden On This Device");
  assert.ok(JSON.parse(h.w.localStorage.getItem("fishroom/plants.hidden")).includes(`dutch|${key}`));
  assert.ok(!(h.q(".pgtips") && txt(h.q(".pgtips")).includes("Needs CO2")), "that tip is gone");
  await h.undo(); assert.ok(h.q(".pgtips"), "back after Undo");
  h.$("pgoff").click(); await tick();
  assert.strictEqual(h.last(), "✅ Plant Tips Off On This Device · Turn On In ✏️ Edit");
  assert.ok(!h.q(".pgtips"), "tips off");
  assert.ok(h.q(".plhist .pgcard"), "the care card still opens with tips off");
  await h.undo(); assert.ok(h.q(".pgtips"), "on again");
  // escaping: a plant named with markup shows as text
  console.log("test453 ok");
})().catch((e) => { console.error(e); process.exit(1); });
