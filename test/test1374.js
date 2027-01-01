// Stocking Planner (test1374, the app): a tank page's ⋮ → Plan Additions plans for that tank (its size and water, its
// linked livestock counted as already in; the same plan opens again next time, and no Turn Into Tank). A new plan's
// Turn Into Tank makes a Planned tank through fish_tank_update: its size, water targets as Use These Settings sets them
// (the overlap of the species), the species as livestock linked to the guide; toast with Undo, which removes the tank
// again (with its deletion marker) unless it changed since. A taken name and the Siphon Free tank limit are refused.
// Share Plan shares the plan's text: what's in it, no verdicts.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

(async () => {
  const h = await boot({ extra: EXTRA, pro: true });
  ok(await h.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", volume: 40, livestock: [{ name: "Neon Tetras", count: 4, species: "neon-tetra" }, { name: "Mystery Plant", count: 1 }] } }));
  await h.tick(150);
  const body = () => h.sq(h.R(".plnbody").textContent);
  const type = async (sel, v, ev = "input") => { const el = h.R(sel); el.value = v; el.dispatchEvent(new h.w.Event(ev)); await h.tick(); };
  const tanks = () => h.recs("tanks");
  const c = h.card(), br = c._model().tanks.find((t) => t.name === "Black Rose");
  c._state.open = br.uid; await h.render();
  await h.tap("#tpmenu");
  assert.ok(h.RA(".amenu [role=menuitem]").some((b) => h.sq(b.textContent) === "Plan Additions"), "in the tank's menu");
  await h.tap("#plnadd");
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Plan Additions");
  assert.strictEqual(h.R("#plnname").value, "Black Rose Additions");
  assert.ok(/Based on Black Rose: its linked livestock counts as already in · 40 gal\./.test(body()), body());
  assert.ok(!h.R("#plngal") && !h.R("[data-plnw]"), "size and water come from the tank");
  assert.ok(!h.R("#plntank"), "no Turn Into Tank for a tank that exists");
  await type("#plnq", "neon tetra"); await h.tap('#plnres [data-plnadd="neon-tetra"]');
  assert.strictEqual(h.sq(h.R(".plnrow .muted").textContent), "4 Already In · Groups Of 6+");
  assert.ok(/Neon Tetra✓ 10 Of 6\+/.test(body()), "4 there + 6 planned: " + body());
  await h.tap("#plnsave"); assert.strictEqual(h.toast(), "✅ Plan Saved: Black Rose Additions");
  assert.strictEqual(h.w.ARC.PLANS.all()[0].tank, "black-rose");
  // Back: the list, then the tank it came from
  assert.strictEqual(await h.back(), true); assert.ok(/For Black Rose · 40 Gal · 1 Species/.test(body()), body());
  assert.strictEqual(await h.back(), true); await h.tick();
  assert.strictEqual(c._state.modal, null); assert.strictEqual(c._state.open, br.uid, "back on the tank");
  // the same plan again
  await h.tap("#tpmenu"); await h.tap("#plnadd");
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Black Rose Additions");
  assert.strictEqual(h.w.ARC.PLANS.all().length, 1);
  await h.back(); await h.back(); await h.tick();

  // Turn Into Tank
  c._state.open = null; await h.render();
  await h.tap("#appmenu"); await h.tap("#plnopen"); await h.tap("#plnnew");
  await type("#plnname", "Black Rose");
  await type("#plngal", "29", "change");
  await type("#plnq", "harlequin rasbora"); await h.tap('#plnres [data-plnadd="harlequin-rasbora"]');
  await type("#plnq", "pygmy cory"); await h.tap('#plnres [data-plnadd="pygmy-cory"]');
  await h.tap("#plnplanted");
  const n0 = tanks().length;
  await h.tap("#plntank", 300);
  assert.strictEqual(h.toast(), "⚠️ Not Saved: A tank called Black Rose already exists. Rename the plan first.");
  assert.strictEqual(tanks().length, n0, "nothing made");
  await type("#plnname", "Nano Plan");
  await h.tap("#plntank", 400);
  assert.strictEqual(h.toast(), "✅ Planned Tank Made: Nano Plan");
  const t = tanks().find((x) => x.d.name === "Nano Plan").d;
  assert.strictEqual(t.planned, true); assert.strictEqual(t.volume, 29); assert.strictEqual(t.volumeUnit, "gal"); assert.strictEqual(t.waterPreset, "planted");
  const sug = c.suggestTargets(["harlequin-rasbora", "pygmy-cory"]);
  for (const p of sug.waterParams) { const x = t.waterParams.find((y) => y.k === p.k); assert.ok(x && x.lo === p.lo && x.hi === p.hi, `${p.k} target`); }
  const S = c._sp(), want = ["harlequin-rasbora", "pygmy-cory"].map((id) => [S.plural(S.byId(id)), Math.max(1, +S.byId(id).school || 1), id]);
  assert.strictEqual(JSON.stringify(t.livestock.map((x) => [x.name, x.count, x.species])), JSON.stringify(want), "the species as linked livestock");
  assert.ok(h.w.ARC.PLANS.all().some((p) => p.name === "Nano Plan"), "the plan is kept");
  // Undo: the tank goes, with a deletion marker for the sync
  h.$("toastact").click(); await h.tick(300);
  assert.strictEqual(h.toast(), "↩️ Undone: Nano Plan Removed");
  assert.ok(!tanks().some((x) => x.d.name === "Nano Plan"), "removed");
  assert.ok(h.recs("deleted").some((x) => x.d.id === t.id && x.d.list), "deletion marker");
  // a tank changed since refuses the Undo
  await h.render(); await h.tap("#plntank", 400);
  assert.strictEqual(h.toast(), "✅ Planned Tank Made: Nano Plan");
  const act = h.$("toastact");
  ok(await h.send("fish_tank_update", { tank: "Nano Plan", changes: { wcDays: 5 } })); await h.tick(150);
  act.click(); await h.tick(300);
  assert.strictEqual(h.toast(), "⚠️ Couldn't Undo: The Tank Changed Since");
  assert.ok(tanks().some((x) => x.d.name === "Nano Plan"), "kept");
  // Siphon Free at its tank limit: a Planned tank is still made (planned tanks don't count: Duet E3 #5, Stephen 31 Dec 2026)
  h.w.SiphonPro.active = false;
  ok(await h.send("fish_tank_update", { add: true, tank: "Third", changes: { group: "Fish" } })); await h.tick(150);
  await type("#plnname", "Fourth Tank"); await h.render();
  const n1 = tanks().length;
  await h.tap("#plntank", 300);
  assert.strictEqual(h.toast(), "✅ Planned Tank Made: Fourth Tank");
  assert.strictEqual(tanks().length, n1 + 1);
  assert.strictEqual(h.card()._model().tanks.filter((t) => !t.archived && !t.planned).length, h.card()._activeTankCount(), "only set-up tanks count");
  // Share Plan: the text, no verdicts
  let shared = null; h.w.navigator.share = async (x) => { shared = x; };
  await h.tap("#plnshare", 100);
  assert.strictEqual(h.toast(), "✅ Plan Shared");
  assert.strictEqual(shared.title, "Fourth Tank");
  assert.ok(/^🐟 Fourth Tank\n29 Gal · Freshwater · Planted\n\n• 8 Harlequin Rasboras\n• \d+ Pygmy Cor/.test(shared.text), shared.text);
  assert.ok(/Temp \d+–\d+°F/.test(shared.text) && /Planned With Siphon$/.test(shared.text));
  assert.ok(!/conflict|good|worth|fit|crowd|warn|⚠️|✅/i.test(shared.text), "no verdicts");
  h.w.navigator.share = async () => { const e = new Error("x"); e.name = "AbortError"; throw e; };
  await h.tap("#plnshare", 100); assert.strictEqual(h.toast(), "Share Cancelled");
  console.log("test1374 ok");
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
