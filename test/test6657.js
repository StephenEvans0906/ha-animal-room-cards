// Stephen, 31 Dec 2026 (Duet E3 #5, test6657): Planned tanks don't count toward Siphon Free's 3 active tanks.
// - With 3 active tanks, a Planned tank can still be added (the limit's sheet offers "Add A Planned Tank"); an active one
//   is refused as before. The limit's words: "3 active tanks; planned ones don't count".
// - Nothing is logged on a Planned tank (a test, a water change, a feed…) until ▶️ Start This Tank; a purchase is fine.
// - Start This Tank at the limit opens the limit's sheet (Siphon Pro, or archive one) and doesn't start it; with a slot
//   free it starts. Unticking Planned in Edit Tank at the limit is refused the same way.
// - A restore's limit (app.js overLimit) doesn't count planned tanks either.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: false }); await seed(h);
  const { card, R, tick } = h, c = card(), s = c._state;
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  assert.strictEqual(c._activeTankCount(), 3); assert.ok(c._atTankLimit(), "at the limit");
  // the limit's sheet: wording, and Add A Planned Tank
  Object.assign(s, { open: null, modal: "prolimit" }); await h.render();
  assert.match(h.sq(R("#ov").textContent), /Siphon Free covers 3 active tanks; planned ones don't count\. You have 3 active\./);
  await h.tap("#planadd", 100);
  assert.strictEqual(s.modal, "addtank"); assert.ok(R("#ed_planned").checked, "Planned is ticked");
  R("#ed_name").value = "Dream Reef"; R("#ed_name").dispatchEvent(new h.w.Event("input"));
  await h.tap("#edsave2", 400);
  const dream = () => c._model().tanks.find((t) => t.name === "Dream Reef");
  assert.ok(dream() && dream().planned, `the planned tank is added at the limit: ${h.toast()}`);
  assert.strictEqual(c._activeTankCount(), 3, "and doesn't count");
  // an active one is still refused
  Object.assign(s, { open: null, modal: "addtank", newPlanned: false }); await h.render();
  R("#ed_name").value = "Fourth"; R("#ed_name").dispatchEvent(new h.w.Event("input"));
  await h.tap("#edsave2", 300);
  assert.ok(!c._model().tanks.some((t) => t.name === "Fourth"), "an active fourth tank is refused");
  assert.match(h.toast(), /Siphon Free covers 3 active tanks \(planned ones don't count\)/);
  s.modal = null; await h.render();
  // nothing logged on a planned tank
  const id = dream().id, n0 = h.list("log").length;
  for (const type of ["test", "wc", "feed", "dose"]) {
    const r = await c._script("fish_log", { tank: id, type, ...(type === "wc" ? { pct: 30 } : {}), ...(type === "dose" ? { what: "Prime" } : {}) });
    assert.ok(r && r.ok === false && /Is Planned: Tap ▶️ Start This Tank First/.test(r.error), `${type} refused: ${JSON.stringify(r)}`);
  }
  const many = await c._scriptMany([{ service: "fish_log", data: { tank: id, type: "feed" } }, { service: "fish_log", data: { tank: id, type: "topoff" } }]);
  assert.ok(many.every((r) => r && r.ok === false), "a batch too");
  assert.strictEqual(h.list("log").length, n0, "nothing logged");
  ok(await c._script("fish_log", { tank: id, type: "expense", what: "Rock", price: 40 }));
  // Start This Tank at the limit: the limit's sheet
  Object.assign(s, { open: dream().uid, modal: null }); await h.render();
  const start = R("[data-start]"); assert.ok(start, "the Start button");
  start.click(); await tick(200);
  assert.strictEqual(s.modal, "prolimit", "the limit's sheet"); assert.ok(dream().planned, "not started");
  // Edit Tank: unticking Planned at the limit is refused
  Object.assign(s, { open: dream().uid, modal: null, editing: dream().uid }); await h.render();
  R("#ed_planned").checked = false; await h.tap("#edsave2", 300);
  assert.ok(dream().planned, "still planned"); assert.match(h.toast(), /Siphon Free covers 3 active tanks/);
  // a slot free (one archived): Start works
  s.editing = null;
  const br = c._model().tanks.find((t) => t.name === "Murder Bowl");
  ok(await c._script("fish_tank_update", { tank: br.id, changes: { archived: true } })); await tick(100);
  Object.assign(s, { open: dream().uid, modal: null }); await h.render();
  R("[data-start]").click(); await tick(400);
  assert.ok(!dream().planned, `started: ${h.toast()}`); assert.strictEqual(c._activeTankCount(), 3);
  // the restore's limit skips planned tanks
  assert.ok(/if \(d\.planned === true\) return false;/.test(fs.readFileSync(path.join(__dirname, "../app/www/app.js"), "utf8")), "app.js overLimit");
  console.log("test6657 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
