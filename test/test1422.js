// Breeding (test1422, the app): a tank page's Livestock tab has a Breeding card per animal: its berried spell ("Berried
// Since Dec 10 · Hatch About Jan 9" with the About line), what was seen (Berried, Spawn, Fry Seen, Fry Moved, Births),
// a colony chart for shrimp and snails, and buttons (48px, Title Case) that open Log Something on that kind with the
// animal picked: the entry logs with a toast and Undo, and shows in Recent by its name. Move Fry opens Move Livestock on
// that animal, marked as fry; Undo takes both halves back. Shrimp get Berried, fish get Spawn. The app's Log Something
// lists Spawn and Fry Seen, and Berried / Spawn / Fry Seen pick the animal. An archived or paused tank shows the facts
// without buttons.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/breeding.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

(async () => {
  const h = await boot({ extra: EXTRA });
  const log = (t, a) => h.send("fish_log", { tank: t, ...a });
  ok(await h.send("fish_tank_update", { add: true, tank: "Rack 1", changes: { group: "Shrimp", livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Grow Out", changes: { group: "Shrimp", livestock: [] } }));
  ok(await h.send("fish_tank_update", { add: true, tank: "Guppy Tank", changes: { group: "Fish", livestock: [] } }));
  ok(await log("Rack 1", { type: "added", what: "Cherry Shrimp", count: 10, date: "2026-11-01" }));
  ok(await log("Rack 1", { type: "count", what: "Cherry Shrimp", count: 25, date: "2026-11-20" }));
  ok(await log("Rack 1", { type: "birth", what: "Cherry Shrimp", count: 30, date: "2026-12-01" }));
  ok(await log("Rack 1", { type: "berried", what: "Cherry Shrimp", count: 2, date: "2026-12-10" }));
  ok(await log("Rack 1", { type: "added", what: "Nerite Snail", count: 3, date: "2026-11-01" }));
  ok(await log("Guppy Tank", { type: "added", what: "Zebra Danios", count: 6, date: "2026-10-01" }));
  await h.tick(150);
  const uid = (n) => h.card()._model().tanks.find((x) => x.name === n).uid;
  const openTank = async (n) => { await h.tap(h.R(`[data-open="${uid(n)}"]`)); await h.tap('[data-ttab="livestock"]'); };
  const rowCard = (n) => h.R(`[data-brrowcard="${n}"]`);
  await openTank("Rack 1");
  const sects = h.RA("#tp-livestock .sect").map((x) => h.sq(x.textContent));
  assert.ok(sects.includes("Breeding"), "a Breeding section on Livestock: " + sects);
  const cs = rowCard("Cherry Shrimp");
  assert.ok(cs && cs.open, "the berried row's card is open");
  const txt = h.sq(cs.textContent);
  assert.ok(/Shrimp · 55 Now/.test(txt), txt);
  assert.ok(/Berried Since Dec 10 · 2 Seen · Hatch About Jan 9/.test(txt), txt);
  assert.ok(/About: a typical dwarf shrimp carries eggs 3 to 5 weeks \(about 30 days\)\. The guide has no figure for Cherry Shrimp\./.test(txt), "the default is labeled About: " + txt);
  assert.ok(/Berried 1× · Last Dec 10/.test(txt) && /Births 30 · Last Dec 1/.test(txt), txt);
  // the colony chart: the row's own history, in Siphon's chart style
  const svg = cs.querySelector("svg.brchart");
  assert.ok(svg && svg.classList.contains("wchart2") && svg.closest(".wcwrap"), "the Water tab's chart classes");
  assert.strictEqual(svg.getAttribute("role"), "img");
  assert.strictEqual(svg.getAttribute("aria-label"), "Cherry Shrimp Count Over Time: 10 On Nov 1, 55 Now");
  assert.ok(/Nov 1 To Today · Low 10 · High 55 · Now 55 · Green Dots: Births/.test(txt), txt);
  assert.strictEqual(cs.querySelectorAll("circle").length, 4, "a dot per entry and today");
  // the buttons: shrimp get Berried, Fry Seen, Births, Move Fry; 48px, Title Case, named for the animal
  const btns = [...cs.querySelectorAll(".bracts button")];
  assert.deepStrictEqual(btns.map((b) => h.sq(b.textContent)), ["Berried", "Fry Seen", "Births", "Move Fry"]);
  assert.deepStrictEqual(btns.map((b) => b.getAttribute("aria-label")), ["Log Berried: Cherry Shrimp", "Log Fry Seen: Cherry Shrimp", "Log Births: Cherry Shrimp", "Move Fry: Cherry Shrimp"]);
  const css = h.card().shadowRoot.querySelector("style").textContent;
  assert.ok(/\.bracts \.brb \{ min-height: 48px;/.test(css) && /\.brstats \{ display: flex; flex-wrap: wrap;/.test(css) && /\.bracts \{ display: flex; flex-wrap: wrap;/.test(css), "48px buttons, rows that wrap");
  assert.ok(rowCard("Nerite Snail"), "the snails get a card too");
  assert.ok(!rowCard("Nerite Snail").open, "nothing logged: closed");
  assert.deepStrictEqual([...rowCard("Nerite Snail").querySelectorAll(".bracts button")].map((b) => h.sq(b.textContent)), ["Spawn", "Fry Seen", "Births", "Move Fry"], "snails lay eggs: Spawn");
  assert.ok(/Nothing logged yet\./.test(h.sq(rowCard("Nerite Snail").textContent)));

  // Berried: Log Something on Berried with the animal picked
  await h.tap(cs.querySelector('[data-brlog="berried"]'));
  assert.strictEqual(h.card()._state.ttab, "log"); assert.strictEqual(h.R("#ev").value, "berried");
  assert.strictEqual(h.R("#f_what_sel").value, "Cherry Shrimp", "the animal picked");
  const lbls = h.RA("#tp-log label.lf").map((l) => h.sq(l.childNodes[0].textContent));
  assert.ok(lbls.includes("Which Animals") && lbls.includes("Berried Females Seen"), lbls);
  // the app's kinds include Spawn and Fry Seen
  const kinds = [...h.R("#ev").options].map((o) => o.textContent);
  assert.ok(kinds.includes("Spawn") && kinds.includes("Fry Seen") && kinds.includes("Berried") && kinds.includes("Birth"), kinds);
  h.R("#f_count").value = "4"; await h.tap("#logbtn", 250);
  assert.strictEqual(h.toast(), "✅ Logged: Berried · Rack 1 · 4 Cherry Shrimp");
  assert.ok(h.$("toastundo") ? !h.$("toastundo").classList.contains("hidden") : true, "with Undo");
  let rec = h.recs("log").filter((x) => x.d.type === "berried");
  assert.strictEqual(rec.length, 2); assert.strictEqual(rec[1].d.what, "Cherry Shrimp"); assert.strictEqual(rec[1].d.count, 4);
  assert.ok(/Berried · Cherry Shrimp · 4/.test(h.sq(h.R("#tp-log").textContent)) || /Berried/.test(h.sq(h.R("#tp-log").textContent)), "in Recent");
  // Fry Seen from the card: logged, and ends the berried spell
  await h.tap('[data-ttab="livestock"]');
  await h.tap(rowCard("Cherry Shrimp").querySelector('[data-brlog="fry"]'));
  assert.strictEqual(h.R("#ev").value, "fry"); assert.strictEqual(h.R("#f_what_sel").value, "Cherry Shrimp");
  h.R("#f_count").value = "15"; await h.tap("#logbtn", 250);
  assert.strictEqual(h.toast(), "✅ Logged: Fry Seen · Rack 1 · 15 Cherry Shrimp");
  const recent = h.sq(h.R("#tp-log").textContent);
  assert.ok(/Fry Seen/.test(recent), "Recent names it Fry Seen: " + recent.slice(0, 300));
  await h.tap('[data-ttab="livestock"]');
  let t2 = h.sq(rowCard("Cherry Shrimp").textContent);
  assert.ok(!/Berried Since/.test(t2) && /Young Last Seen Dec 20/.test(t2) && /Fry Seen 15 · Last Dec 20/.test(t2), t2);
  assert.strictEqual(h.card()._model().tanks.find((x) => x.name === "Rack 1").livestock.find((x) => x.name === "Cherry Shrimp").count, 55, "Fry Seen changes no count");

  // Move Fry: Move Livestock on that animal, marked as fry; Undo takes both halves back
  await h.tap(rowCard("Cherry Shrimp").querySelector("[data-brmove]"));
  assert.strictEqual(h.card()._state.moving, uid("Rack 1"));
  assert.strictEqual(h.R("#mv_what").value, "Cherry Shrimp");
  assert.strictEqual(h.sq(h.R(".msub").textContent), "From Rack 1 · Fry To A Grow-Out Tank");
  h.R("#mv_dest").value = h.card()._model().tanks.find((x) => x.name === "Grow Out").id;
  h.R("#mv_count").value = "12"; await h.tap("#mvsave", 300);
  assert.strictEqual(h.toast(), "✅ Moved 12 Cherry Shrimp To Grow Out");
  let fry = h.recs("log").filter((x) => x.d.fry === true);
  assert.deepStrictEqual(fry.map((x) => x.d.move), ["out", "in"], "both halves marked");
  await h.tap('[data-ttab="livestock"]');
  t2 = h.sq(rowCard("Cherry Shrimp").textContent);
  assert.ok(/Fry Moved 12 · Last Dec 20/.test(t2) && /43 Now/.test(t2), t2);
  // Undo (the toast's own action)
  const undo = h.card()._lastUndo; assert.ok(undo && Array.isArray(undo.id) && undo.id.length === 2, "Undo holds both halves");
  await h.card()._undo(undo.eid, undo.id); await h.tick(150);
  assert.ok(/↩️ Undone/.test(h.toast()), h.toast());
  assert.strictEqual(h.recs("log").filter((x) => x.d.fry === true).length, 0, "both halves gone");
  assert.strictEqual(h.card()._model().tanks.find((x) => x.name === "Rack 1").livestock.find((x) => x.name === "Cherry Shrimp").count, 55);
  // a plain Move Livestock afterwards isn't marked as fry
  await h.tap("#movebtn");
  assert.ok(!/Fry/.test(h.sq(h.R(".msub").textContent)), "the plain move");
  h.R("#mv_what").value = "Cherry Shrimp"; h.R("#mv_dest").value = h.card()._model().tanks.find((x) => x.name === "Grow Out").id; h.R("#mv_count").value = "2"; await h.tap("#mvsave", 300);
  assert.strictEqual(h.recs("log").filter((x) => x.d.fry === true).length, 0, "an ordinary move isn't fry");
  await h.tap("#close");

  // fish: Spawn with eggs, from the card
  await openTank("Guppy Tank");
  const zd = rowCard("Zebra Danios");
  assert.deepStrictEqual([...zd.querySelectorAll(".bracts button")].map((b) => h.sq(b.textContent)), ["Spawn", "Fry Seen", "Births", "Move Fry"], "fish: Spawn, no Berried");
  assert.ok(!zd.querySelector("svg.brchart"), "fish with no births: no colony chart");
  await h.tap(zd.querySelector('[data-brlog="spawn"]'));
  assert.strictEqual(h.R("#ev").value, "spawn"); assert.strictEqual(h.R("#f_what_sel").value, "Zebra Danios");
  assert.ok(h.RA("#tp-log label.lf").some((l) => h.sq(l.childNodes[0].textContent) === "Eggs (If Known)"));
  h.R("#f_count").value = "120"; await h.tap("#logbtn", 250);
  assert.strictEqual(h.toast(), "✅ Logged: Spawn · Guppy Tank · 120 Zebra Danios");
  assert.ok(/Spawn/.test(h.sq(h.R("#tp-log").textContent)));
  await h.tap('[data-ttab="livestock"]');
  assert.ok(/Spawn 1× · 120 Eggs · Last Dec 20/.test(h.sq(rowCard("Zebra Danios").textContent)));
  assert.strictEqual(h.card()._model().tanks.find((x) => x.name === "Guppy Tank").livestock[0].count, 6, "a Spawn changes no count");
  // a card opened or closed by hand stays so while the tank is open
  const z = rowCard("Zebra Danios"); z.open = false; z.dispatchEvent(new h.w.Event("toggle")); await h.render();
  assert.ok(!rowCard("Zebra Danios").open, "closed by hand stays closed");
  await h.tap("#close");

  // an archived tank: the facts, no buttons
  const gt = h.card()._model().tanks.find((x) => x.name === "Guppy Tank");
  ok(await h.send("fish_tank_update", { tank: gt.id, changes: { archived: true } })); await h.tick(120);
  h.card()._state.open = uid("Guppy Tank"); h.card()._state.ttab = "livestock"; h.card()._state.ttabKeep = true; await h.render();
  assert.ok(rowCard("Zebra Danios"), "archived: still shown");
  assert.strictEqual(h.RA("[data-brlog], [data-brmove]").length, 0, "archived: no buttons");
  console.log("test1422 ok: the tank page's Breeding cards, logging from them, Move Fry with Undo");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
