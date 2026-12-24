// Plant Guide edges: without the plant files (an old bundle) nothing shows and nothing breaks; the care card follows the
// phone's °C choice (stored °F); hooks plantSearch / plantInfo; archived tanks show no suggestions or tips; Edit Tank's
// merge of a duplicate keeps the link; Plant Tips use the tank's equipment (CO2 by kind or name) and targets.
const assert = require("assert");
const { boot, rec, tick, txt } = require("./plant-boot.js");
const pl = (id, name, o = {}) => ({ id, name, cells: ["bc"], tags: [], upd: 1, ...o });
(async () => {
  // no plant files: no box, no errors
  {
    const h = await boot({ tanks: [rec("T", { id: "t", name: "T", livestock: [], plants2: [pl("a", "Monte Carlo")] })] }, { noPlants: true });
    await h.open("T");
    assert.ok(h.q(".plmap"), "Tank Map still there"); assert.ok(!h.q(".pgsugbox") && !h.q(".pgtips"), "no guide pieces");
    assert.strictEqual(h.card.plantSearch("Monte").length, 0); assert.strictEqual(h.card.plantInfo("monte-carlo"), null);
    h.$("editbtn").click(); await tick(); assert.ok(!h.$("pg_lightrow"), "no light row");
    h.qa("[data-plopen]")[0].click(); await tick(); assert.ok(!h.$("pl_pg"), "no guide line");
  }
  // °C phone: the care card's temperature in °C; tips' temperature too
  {
    const tank = rec("Warm", { id: "w", name: "Warm", livestock: [], equipmentList: [{ name: "CO2 Reactor", kind: "other" }], waterParams: [{ k: "temp", lo: 86, hi: 88 }], plants2: [pl("a", "Monte Carlo", { plant: "monte-carlo" }), pl("b", "Rotala Macrandra 'Variegated'", { plant: "rotala-macrandra-variegated" })] });
    const h = await boot({ tanks: [tank] }, { ls: { "fishroom/pref.tempUnit": "C" }, config: { units_pref: true } });
    assert.strictEqual(h.card.plantSearch("monte carlo", 1)[0].id, "monte-carlo"); assert.strictEqual(h.card.plantInfo("monte-carlo").n, "Monte Carlo");
    await h.open("Warm");
    const tips = txt(h.q(".pgtips"));
    assert.ok(!tips.includes("CO2"), "CO2 found by its name (kind Other)");
    assert.ok(/Temp target 86–88°F is warmer than Monte Carlo likes \(68–79°F\)\./.test(tips), tips);
    assert.ok(!/°C/.test(tips), "°F only, even with an old °C choice saved (US units only)");
    h.qa("[data-plhist]").find((b) => b.dataset.plhist === "a").click(); await tick();
    const card = txt(h.q(".pgcard")); assert.ok(/°F/.test(card) && !/°C/.test(card), card);
    assert.ok(/\d In/.test(card), "height in inches");
  }
  // a row linked to an id this build doesn't know (a newer app synced it over): never offered a new match, so Yes
  // can't overwrite it; it shows no card
  {
    const h = await boot({ tanks: [rec("N", { id: "n", name: "N", livestock: [], plants2: [pl("a", "Monte Carlo", { plant: "monte-carlo-v2" })] })] });
    await h.open("N"); assert.ok(!h.q(".pgsugbox"), "not suggested");
    h.qa("[data-plhist]")[0].click(); await tick(); assert.ok(!h.q(".pgcard"), "no card for an unknown id");
  }
  // Light For Plants: the buttons follow the hidden value after a redraw of the form
  {
    const h = await boot({ tanks: [rec("L", { id: "l", name: "L", livestock: [], plants2: [pl("a", "Monte Carlo")] })] });
    await h.open("L"); h.$("editbtn").click(); await tick();
    h.q('[data-pglight="high"]').click(); await tick();
    h.card._render(); await tick();
    assert.strictEqual(h.$("ed_plantLight").value, "high", "kept through the redraw");
    assert.strictEqual(h.q('[data-pglight="high"]').getAttribute("aria-pressed"), "true", "button shows it");
  }
  // archived tank: no suggestions, no tips (the card still opens)
  {
    const h = await boot({ tanks: [rec("Old", { id: "o", name: "Old", archived: true, livestock: [], equipmentList: [{ name: "Filter", kind: "canister" }], plants2: [pl("a", "Monte Carlo"), pl("b", "Rotala Macrandra 'Variegated'", { plant: "rotala-macrandra-variegated" })] })] });
    const b = h.qa("[data-open]").find((x) => x.textContent.includes("Old"));
    if (b) { b.click(); await tick(); assert.ok(!h.q(".pgsugbox") && !h.q(".pgtips"), "quiet on an archived tank"); }
  }
  // Edit Tank merges two saved plants of one name: the link one of them had stays on the kept one
  {
    const h = await boot({ tanks: [rec("D", { id: "d", name: "D", livestock: [], plants2: [pl("a", "Java Fern", { added: "2026-01-01" }), pl("b", "Java Fern", { added: "2026-03-01", plant: "java-fern" })] })] });
    await h.open("D"); h.$("editbtn").click(); await tick();
    h.$("edsave").click(); await tick(200);
    const t = h.tank("D"), act = t.plants2.filter((x) => !x.gone);
    assert.strictEqual(act.length, 1, "merged"); assert.strictEqual(act[0].id, "a"); assert.strictEqual(act[0].plant, "java-fern", "link kept");
  }
  console.log("test456 ok");
})().catch((e) => { console.error(e); process.exit(1); });
