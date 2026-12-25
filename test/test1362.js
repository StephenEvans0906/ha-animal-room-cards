// New Arrival Checklists in Siphon (test1362): the toast of a save that added livestock (the Log sheet's Livestock → Added
// form here) offers "Arrival Checklist" beside Undo; tapping it opens that tank's Overview with the checklist started (its
// own toast has Undo). Other toasts don't offer it. The checklist lives on the tank record (`arrivals`), so it is in the Full
// Backup / Cloud Backup file and a restore brings it back with its checked steps; an older backup without it imports fine
// (and still offers the checklist), and a broken `arrivals` value doesn't break the tank page.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const onPhone = (files) => Object.fromEntries(Object.entries(files).map(([k, v]) => [/^fishroom\//.test(k) ? k : `fishroom/${k}`, v]));
const G = require("./ds-gen.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/arrival.js"];

(async () => {
  const h = await boot({ extra: EXTRA });
  await seed(h);
  const c = h.card(), R = h.R;
  const rose = () => c._model().tanks.find((x) => x.id === "black-rose");
  const vis = (id) => !h.$(id).classList.contains("hidden");
  // a water change: no Arrival Checklist on its toast
  c._state.open = rose().uid; await h.render();
  await h.tap('[data-wc="30"]', 150);
  assert.ok(/^✅/.test(h.toast()) && !vis("toastact2"), "a water change's toast: no checklist action");
  // Log → Livestock → Added: 6 Neon Tetras
  await h.tap("#tpfab"); await h.tap('[data-logkind="added"]');
  assert.strictEqual(R("#ev").value, "added");
  const sel = R("#f_what_sel"); sel.value = "__other__"; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await h.tick(60);
  const what = R("#f_what"), cnt = R("#f_count");
  assert.ok(what && cnt, "the Added form's fields: " + [...h.root().querySelectorAll("#ov input, #ov select")].map((x) => x.id).join(","));
  what.value = "Neon Tetras"; what.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  cnt.value = "6"; cnt.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  await h.tap("#logbtn", 300);
  assert.ok(/^✅ .*Neon Tetras/.test(h.toast()), h.toast());
  assert.ok(vis("toastact") && h.$("toastact").textContent === "Undo", "Undo still offered");
  assert.ok(vis("toastact2") && h.$("toastact2").textContent === "Arrival Checklist", "the add toast offers the checklist");
  // the next toast doesn't offer it again
  c._toast("✅ Something Else"); await h.tick(20);
  assert.ok(!vis("toastact2"));
  // (again, to use it)
  assert.ok(await c._logVia("fish_log", { tank: "black-rose", type: "added", what: "Neon Tetras", count: 2 }, null, "todo.fish_log")); await h.tick(80);
  assert.ok(vis("toastact2"));
  c._state.open = null; c._state.ttab = "log"; await h.render();
  await h.tap(h.$("toastact2"), 300);
  assert.strictEqual(c._state.open, rose().uid, "the tank page"); assert.strictEqual(c._state.ttab, "overview");
  assert.strictEqual(h.toast(), "✅ Arrival Checklist Started: Neon Tetras");
  assert.ok(R("#tp-overview .arr .arrst"), "the checklist, started");
  assert.strictEqual(h.RA(".arroff").length, 0, "one row, one checklist (the newest Added)");
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(h.toast(), "↩️ Undone: Checklist Not Started");
  assert.strictEqual(h.RA(".arroff").length, 1, "offered again after Undo");
  // start it and check two steps
  await h.tap("[data-arrgo]", 150);
  await h.tap('.arrst[data-arrstep="accl"]', 150); await h.tap('.arrst[data-arrstep="lights"]', 150);
  const rec0 = h.recs("tanks").find((x) => x.d.id === "black-rose").d.arrivals;
  assert.strictEqual(rec0.length, 1);
  assert.deepStrictEqual(Object.keys(rec0[0].done).sort(), ["accl", "lights"]);

  // Full Backup → restore on a fresh phone: the same checklist
  const lists = Object.fromEntries(["tanks", "log", "supplies", "deleted"].map((k) => [k, h.list(k)]));
  const text = G.exportDoc(lists);
  const p = G.FishStore.parseBackup(text);
  assert.ok(p.ok, p.error);
  const files = {}, st = await G.fresh(files);
  await st.importBackup(p);
  const back = JSON.parse((await G.fresh(files)).lists.tanks.find((x) => /black-rose/.test(x.description)).description);
  assert.deepStrictEqual(back.arrivals, rec0, "the round trip keeps it");
  const h2 = await boot({ extra: EXTRA, files: onPhone(files) });
  const c2 = h2.card(); c2._state.open = c2._model().tanks.find((x) => x.id === "black-rose").uid; await h2.render();
  assert.strictEqual(h2.RA('.arr .arrst[aria-checked="true"]').length, 2, "restored with its checked steps");
  assert.ok(/· 2 Of 5 Done$/.test(h2.R(".arr .arrh").textContent.trim()), h2.R(".arr .arrh").textContent);

  // an older backup (no arrivals on any tank) imports fine and still offers the checklist
  const old = JSON.parse(text);
  old.lists.tanks = old.lists.tanks.map((it) => { const d = JSON.parse(it.description); delete d.arrivals; return { ...it, description: JSON.stringify(d) }; });
  const p2 = G.FishStore.parseBackup(JSON.stringify(old));
  assert.ok(p2.ok && !p2.skipped.length, "old backup reads");
  const f3 = {}; await (await G.fresh(f3)).importBackup(p2);
  const h3 = await boot({ extra: EXTRA, files: onPhone(f3) });
  const c3 = h3.card(); c3._state.open = c3._model().tanks.find((x) => x.id === "black-rose").uid; await h3.render();
  assert.strictEqual(h3.RA(".arroff").length, 1, "offered");
  // a broken value: the page still draws
  const bad = JSON.parse(text);
  bad.lists.tanks = bad.lists.tanks.map((it) => { const d = JSON.parse(it.description); if (d.id === "black-rose") d.arrivals = "x"; return { ...it, description: JSON.stringify(d) }; });
  const f4 = {}; await (await G.fresh(f4)).importBackup(G.FishStore.parseBackup(JSON.stringify(bad)));
  const h4 = await boot({ extra: EXTRA, files: onPhone(f4) });
  const c4 = h4.card(); c4._state.open = c4._model().tanks.find((x) => x.id === "black-rose").uid; await h4.render();
  assert.ok(h4.R("#tp-overview") && h4.RA(".arroff").length === 1, "a broken arrivals value is ignored");
  console.log("test1362 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
