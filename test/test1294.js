// Species & Plant Guide (test1294, the app): Use These Settings on a species page. Tanks that already have the species
// come first (and one is picked); a tank shows the targets it would get (the overlap of its linked species plus this one,
// as Suggested Targets works it out) with conflicts named; Set Targets saves the tank's water targets through
// fish_tank_update (like Edit Tank's Use These), toasts "✅ Targets Set For <Tank>" with Undo that puts the old targets
// back. Nothing to set, already set and no tanks are said plainly; a tank changed since refuses the Undo. Free (no Pro).
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

(async () => {
  const h = await boot({ extra: EXTRA, pro: false });
  ok(await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", volume: 20, livestock: [{ name: "Guppies", count: 5, species: "guppy" }] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Black Rose", changes: { group: "Fish", volume: 40, waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }, { k: "no3", lo: 0, hi: 20 }], livestock: [{ name: "Neon Tetras", count: 10, species: "neon-tetra" }, { name: "Bronze Corys", count: 6, species: "bronze-cory" }] } }));
  await h.tick(150);
  const S = h.w.SpeciesData, body = () => h.sq(h.R(".sgdbody").textContent);
  const tank = (n) => h.recs("tanks").find((x) => x.d.name === n || x.summary === n).d;
  const before = JSON.stringify(tank("Black Rose").waterParams);
  await h.tap("#appmenu"); await h.tap("#sgdopen");
  await h.tap('[data-sgdgo="sp:neon-tetra"]');
  await h.tap("#sgduseopen");
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Use These Settings");
  const chips = h.RA("[data-sgdtank]");
  assert.deepStrictEqual(chips.map((b) => h.sq(b.textContent)), ["Black Rose · Has Neon Tetras", "Alpha"], "tanks with this species first");
  assert.strictEqual(chips[0].getAttribute("aria-pressed"), "true", "the tank that has it is picked");
  assert.ok(/Nothing changes until you confirm\./.test(body()));
  // the plan: the overlap of Neon Tetra and Bronze Cory, beside the targets now
  const sug = h.card().suggestTargets(["neon-tetra", "bronze-cory"]);
  assert.ok(/The water Neon Tetras share with the 1 other species linked in Black Rose\./.test(body()), body());
  const lines = h.RA("#sgdplan .sptg").map((x) => h.sq(x.textContent));
  assert.strictEqual(lines.length, sug.waterParams.length);
  const t = sug.ranges.temp;
  assert.ok(lines[0].startsWith(`Temp${t[0]}–${t[1]}°F`) && /Now 72–80°F/.test(lines[0]), lines[0]);
  assert.ok(lines.some((l) => /^GH.*Not Set Now$/.test(l)), "a value not set now");
  const set = h.R("#sgdset");
  assert.ok(set && h.sq(set.textContent) === "Set Targets For Black Rose", "confirm button");
  assert.strictEqual(JSON.stringify(tank("Black Rose").waterParams), before, "nothing saved before the confirm");
  await h.tap(set, 300);
  assert.strictEqual(h.toast(), "✅ Targets Set For Black Rose");
  const wp = tank("Black Rose").waterParams;
  for (const p of sug.waterParams) { const x = wp.find((y) => y.k === p.k); assert.ok(x && x.lo === p.lo && x.hi === p.hi, `${p.k} saved`); }
  assert.ok(wp.some((x) => x.k === "no3" && x.lo === 0 && x.hi === 20), "other targets kept");
  await h.render();
  assert.ok(/Black Rose already uses these targets\./.test(body()) && !h.R("#sgdset"), "already set: said, no button");
  // Undo: the old targets back
  const act = h.$("toastact"); assert.ok(act && /Undo/.test(act.textContent), "Undo on the toast");
  act.click(); await h.tick(300);
  assert.strictEqual(JSON.stringify(tank("Black Rose").waterParams), before, "Undo put the old targets back");
  assert.strictEqual(h.toast(), "↩️ Undone: Old Targets Put Back");
  await h.render();
  assert.ok(h.R("#sgdset"), "can be set again");
  // another tank (no other linked species but guppies): its own plan; then a changed tank refuses Undo
  await h.tap('[data-sgdtank]:not([aria-pressed="true"])');
  assert.strictEqual(h.R('[data-sgdtank][aria-pressed="true"]').textContent.trim(), "Alpha");
  await h.tap("#sgdset", 300);
  assert.strictEqual(h.toast(), "✅ Targets Set For Alpha");
  const act2 = h.$("toastact");
  ok(await h.send("fish_tank_update", { tank: "Alpha", changes: { waterParams: [{ k: "temp", lo: 60, hi: 61 }] } })); await h.tick(150);
  act2.click(); await h.tick(300);
  assert.strictEqual(h.toast(), "⚠️ Couldn't Undo: The Targets Changed Since");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(tank("Alpha").waterParams)), [{ k: "temp", lo: 60, hi: 61 }], "left as changed");
  // nothing to set: no shared range at all (the rule's answer stubbed to empty) is said, with no button
  const real = h.card().suggestTargets.bind(h.card());
  h.card().suggestTargets = () => ({ ranges: {}, conflicts: ["Neon Tetras want 70–79°F; Discus want 82–86°F"], waterParams: [], mixed: false });
  await h.render();
  assert.ok(/Nothing To Set/.test(body()) && h.R("#sgdplan .banner") && /These species share no water range, so no targets can be set for Alpha\./.test(body()), body());
  assert.ok(h.R("#sgdplan .spconf") && /Neon Tetras want 70–79°F; Discus want 82–86°F/.test(body()), "conflicts named");
  assert.ok(!h.R("#sgdset"));
  h.card().suggestTargets = real;
  // a real conflict named: discus with neon tetras (no shared temperature)
  ok(await h.send("fish_tank_update", { tank: "Alpha", changes: { livestock: [{ name: "Discus", count: 3, species: "discus" }] } })); await h.tick(150);
  await h.render();
  const conf = h.RA("#sgdplan .spconf").map((x) => h.sq(x.textContent));
  if (S.byId("discus").t[0] > S.byId("neon-tetra").t[1]) assert.ok(conf.some((c) => /Discus want .*; Neon Tetras want/.test(c) || /Neon Tetras want .*; Discus want/.test(c)), "conflict named: " + conf);
  // no tanks: said
  const e = await boot({ extra: EXTRA });
  ok(await e.send("fish_tank_update", { add: true, tank: "Gone", changes: { group: "Fish", archived: true } })); await e.tick(150);
  e.w.ARC.GUIDE.open(e.card(), "sp:neon-tetra"); await e.tick();
  await e.tap("#sgduseopen");
  assert.ok(/No active tanks yet\. Add a tank first, then set its targets here\./.test(e.sq(e.R(".sgdbody").textContent)));
  console.log("test1294 ok");
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
