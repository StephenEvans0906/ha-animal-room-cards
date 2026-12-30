// Out-of-range water values are said when they're logged and stay in sight (test5931; s-shrimp, Dec 30 2026: TDS and GH
// above the tank's targets for six days showed only as orange cards on the tank's Overview; the toast was a green ✅,
// Today said all done and the Tanks row "Water Test In 1d", and the colony died).
//  1. a test with a value outside the tank's own target: an orange ⚠️ toast naming the value and its target
//  2. a value the tank has no target for is held to the species guide's range for its livestock (a betta at 70°F)
//  3. Today lists each such tank first, under Out Of Range; the Tanks list row has an Out Of Range line
//  4. a test back in range: the toast is the usual ✅, and the tank leaves Today's Out Of Range
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
(async () => {
  const T = [
    tank("u-crs", "Crystal Tank", { waterParams: [{ k: "temp", lo: 68, hi: 74 }, { k: "gh", lo: 4, hi: 6 }, { k: "no3", lo: 0, hi: 20 }] }),
    tank("u-bet", "Bubbles Tank", { waterParams: [{ k: "temp" }, { k: "ph" }, { k: "nh3", lo: 0, hi: 0 }], livestock: [{ name: "Betta", count: 1, species: "betta" }] }),
  ];
  const R = await rig({ "fishroom/tanks.json": J(T) }, true), h = R.h, c = R.c;
  const test = async (uid, vals) => {
    Object.assign(c()._state, { open: uid, modal: null, ev: "test", ttab: "log" }); c()._skipIds = /^(f_|fnote$|ftime$)/; await h.render();
    for (const [k, v] of Object.entries(vals)) R.type(h.R(`#f_p_${k}`), String(v));
    h.$("toasttext").textContent = "";
    await h.tap("#logbtn", 400);
    return h.toast();
  };
  // 1. own targets
  let t = await test("u-crs", { temp: 71, gh: 7.5, no3: 10 });
  assert.ok(/^⚠️ Logged, Out Of Range: GH 7\.5 \S+ \(Target 4–6 \S+\) · Crystal Tank/.test(t), `the toast names the value and its target: ${t}`);
  assert.ok(!/Temp|Nitrate/.test(t), `values in range aren't named: ${t}`);
  // 2. the guide's range for a linked betta (no target of its own for Temp)
  t = await test("u-bet", { temp: 70, ph: 7, nh3: 0 });
  assert.ok(/Out Of Range: Temp 70°F \(Guide Range 76–82°F\) · Bubbles Tank/.test(t), `the guide's range is used: ${t}`);
  const m = c()._model().tanks.find((x) => x.uid === "u-bet");
  assert.strictEqual(J(m.outRange.map((x) => x.p.k)), J(["temp"]), "the model flags it too (Overview's orange card)");
  // 3. Today and the Tanks list
  Object.assign(c()._state, { open: null, appTab: "today" }); await h.render();
  const sec = h.R("#toor"), rows = h.RA('.task.oor');
  assert.ok(sec && sec.textContent.trim() === "Out Of Range", "Today has an Out Of Range section");
  assert.strictEqual(rows.length, 2, "one row a tank");
  assert.ok(/^GH 7\.5\b/.test(h.sq(rows[0].querySelector(".t").textContent)) && h.sq(rows[1].querySelector(".t").textContent) === "Temp 70°F", "each row names the values");
  assert.ok(/Crystal Tank · GH Target 4–6/.test(h.sq(rows[0].textContent)), h.sq(rows[0].textContent));
  assert.ok(/Bubbles Tank · Temp Guide Range 76–82°F/.test(h.sq(rows[1].textContent)), h.sq(rows[1].textContent));
  const first = h.R("#today section");
  assert.ok(first && first.querySelector("#toor"), "Out Of Range comes first on Today");
  Object.assign(c()._state, { appTab: "tanks" }); await h.render();
  const rowTxt = h.RA("[data-open]").map((b) => h.sq(b.textContent)).join(" | ");
  assert.ok(/Crystal Tank.*Out Of Range: GH 7\.5/.test(rowTxt) && /Bubbles Tank.*Out Of Range: Temp 70°F/.test(rowTxt), rowTxt);
  // 4. back in range
  t = await test("u-crs", { gh: 5.5 });
  assert.ok(/^✅ Logged/.test(t), `in range again: the usual toast (${t})`);
  Object.assign(c()._state, { open: null, appTab: "today" }); await h.render();
  assert.deepStrictEqual(h.RA(".task.oor").map((r) => h.sq(r.textContent)).filter((x) => /Crystal/.test(x)), [], "Crystal Tank left Out Of Range");
  assert.strictEqual(h.RA(".task.oor").length, 1, "Bubbles Tank is still listed");
  console.log("ok - out-of-range values: toast, guide range, Today and the Tanks list");
  // Corkbark (Rule 0): a Temp / Humidity reading outside the animal's target: the same orange toast, and Today lists it first
  {
    const { boot } = require("./reptile-app-rig.js");
    const k = await boot();
    await k.addAnimal("Azul", { a_t_rhDay_0: "70", a_t_rhDay_1: "90" });
    const a = Object.values(k.R.model.byId).find((x) => x.name === "Azul");
    assert.ok(a, "Corkbark: the animal was added");
    await k.click(`[data-act="animal"][data-id="${a.id}"]`);
    await k.click('.qgrid [data-act="log"][data-kind="reading"]');
    k.fill("f_rh", "55"); await k.click('[data-act="pickn"][data-v="0"]'); await k.click('[data-act="save"]');
    assert.strictEqual(k.toast(), "⚠️ Logged, Out Of Range: Azul 55% Humidity (Day Target 70–90%)", k.toast());
    await k.click('[data-act="tab"][data-t="today"]');
    const sec = k.$("#toor"), row = k.$(".trow.oor");
    assert.ok(sec && row && /Azul/.test(row.textContent) && /Humidity Low: 55%/.test(row.textContent), "Corkbark: Today's Out Of Range row");
    assert.ok(sec.compareDocumentPosition(k.$("main").querySelector(".sect:not(#toor)") || sec) & 4 || !k.$("main").querySelector(".sect:not(#toor)"), "Corkbark: Out Of Range comes before Needs Doing");
    console.log("ok - Corkbark: an out-of-range reading is said as it's logged and listed on Today");
  }
  console.log("test5931 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
