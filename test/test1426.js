// Breeding (test1426, the app): the new kinds anywhere an entry goes. Log Something's own kind picker (not only the
// Breeding buttons) logs Spawn and Fry Seen with the animal picked; Edit Entry on a Berried entry has its Which Animals
// box (an old unnamed Berried gets one, and the Breeding card follows); Edit Entry's kinds list Spawn and Fry Seen; a
// Spawn changed to Fry Seen moves on its card; Delete takes an entry off its Breeding card.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
(async () => {
  const h = await boot({ extra: ["app/www/breeding.js"] });
  ok(await h.send("fish_tank_update", { add: true, tank: "Rack 1", changes: { group: "Shrimp", livestock: [] } }));
  ok(await h.send("fish_log", { tank: "Rack 1", type: "added", what: "Cherry Shrimp", count: 10, date: "2026-11-01" }));
  ok(await h.send("fish_log", { tank: "Rack 1", type: "added", what: "Blue Velvet", count: 10, date: "2026-11-01" }));
  ok(await h.send("fish_log", { tank: "Rack 1", type: "berried", count: 2, date: "2026-12-12" })); // an old unnamed one
  await h.tick(150);
  const c = h.card(), s = c._state, uid = c._model().tanks[0].uid;
  const card = (n) => h.R(`[data-brrowcard="${n}"]`);
  await h.tap(h.R(`[data-open="${uid}"]`)); await h.tap('[data-ttab="livestock"]');
  assert.ok(!/Berried Since/.test(h.sq(card("Cherry Shrimp").textContent)) && !/Berried Since/.test(h.sq(card("Blue Velvet").textContent)), "unnamed on a two-row tank: neither row");
  // Log Something's own picker: Fry Seen for Blue Velvet
  await h.tap('[data-ttab="log"]');
  const ev = h.R("#ev"); ev.value = "fry"; ev.dispatchEvent(new h.w.Event("change")); await h.tick(60);
  assert.strictEqual(s.ev, "fry");
  const sel = h.R("#f_what_sel"); assert.ok(sel, "Fry Seen picks the animal");
  assert.deepStrictEqual([...sel.options].map((o) => o.value), ["Cherry Shrimp", "Blue Velvet", "__other__"]);
  sel.value = "Blue Velvet"; sel.dispatchEvent(new h.w.Event("change")); await h.tick(60);
  await h.tap("#logbtn", 250);
  assert.strictEqual(h.toast(), "✅ Logged: Fry Seen · Rack 1 · Blue Velvet");
  const fry = h.recs("log").find((x) => x.d.type === "fry");
  assert.strictEqual(fry.d.what, "Blue Velvet"); assert.ok(!("count" in fry.d), "no count typed: none saved");
  // Edit Entry on the unnamed Berried: Which Animals, then the Breeding card follows
  const bit = h.recs("log").find((x) => x.d.type === "berried");
  await h.tap(h.R(`[data-editlog="${bit.uid}"]`));
  const labels = h.RA("label").map((l) => h.sq(l.childNodes[0].textContent));
  assert.ok(labels.includes("Which Animals") && labels.includes("Berried Females Seen"), labels);
  const kinds = [...h.R("#le_type").options].map((o) => o.textContent);
  assert.ok(kinds.includes("Spawn") && kinds.includes("Fry Seen"), kinds);
  h.R("#le_what").value = "cherry shrimp"; await h.tap("#lesave", 250);
  assert.ok(/✅/.test(h.toast()), h.toast());
  assert.strictEqual(h.recs("log").find((x) => x.d.id === bit.d.id).d.what, "Cherry Shrimp", "saved capitalized");
  s.ttab = "livestock"; s.ttabKeep = true; await h.render();
  assert.ok(/Berried Since Dec 12 · 2 Seen · Hatch About Jan 11/.test(h.sq(card("Cherry Shrimp").textContent)), h.sq(card("Cherry Shrimp").textContent));
  // a Spawn edited to Fry Seen: the card follows
  ok(await h.send("fish_log", { tank: "Rack 1", type: "spawn", what: "Blue Velvet", count: 50, date: "2026-12-18" })); await h.tick(120);
  ok(await h.send("fish_log", { tank: "Rack 1", type: "spawn", what: "Blue Velvet", date: "2026-12-19" })); await h.tick(120);
  const sp = h.recs("log").find((x) => x.d.type === "spawn" && x.d.count === 50);
  s.ttab = "log"; s.ttabKeep = true; await h.render();
  await h.tap(h.R(`[data-editlog="${sp.uid}"]`));
  const lt = h.R("#le_type"); lt.value = "fry"; lt.dispatchEvent(new h.w.Event("change")); await h.tick(60);
  await h.tap("#lesave", 250);
  assert.ok(/✅ Saved/.test(h.toast()), h.toast());
  assert.strictEqual(h.recs("log").find((x) => x.d.id === sp.d.id).d.type, "fry");
  s.ttab = "livestock"; s.ttabKeep = true; await h.render();
  assert.ok(/Spawn 1× · Last Dec 19/.test(h.sq(card("Blue Velvet").textContent)) && /Fry Seen 50 · Last Dec 20/.test(h.sq(card("Blue Velvet").textContent)), h.sq(card("Blue Velvet").textContent));
  // Delete: off its card
  s.editLog = null; s.ttab = "livestock"; s.ttabKeep = true; await h.render();
  assert.ok(/Spawn 1×/.test(h.sq(card("Blue Velvet").textContent)));
  const sit = h.recs("log").find((x) => x.d.type === "spawn");
  await c._removeLog("todo.fish_log", sit.uid, sit.summary); await h.tick(200);
  s.ttab = "livestock"; s.ttabKeep = true; await h.render();
  assert.ok(!/Spawn 1×/.test(h.sq(card("Blue Velvet").textContent)), "deleted: gone from the card");
  console.log("test1426 ok: Log Something, Edit Entry and Delete with the new kinds");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
