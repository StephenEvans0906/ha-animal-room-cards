// New Arrival Checklists in Siphon (test1362): the toast of a save that added livestock (the Log sheet's Livestock → Added
// form here) offers "Arrival Checklist" beside Undo; tapping it opens that tank's Overview with the checklist started (its
// own toast has Undo). Other toasts don't offer it. The checklist lives on the tank record (`arrivals`), so it is in the Full
// Backup / Cloud Backup file and a restore brings it back with its checked steps; an older backup without it imports fine
// (and still offers the checklist), and a broken `arrivals` value doesn't break the tank page. The record survives cleanTank,
// Edit Tank's Save, the Home Assistant sync merge (app/www/sync.js) and keeps fields from a newer build; Dismiss of a started
// checklist has Undo; a record that can't be drawn says "⚠️ Can't Show This One" and the page still works.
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

  // ---- the record on its way through the app: none of these drop it or the fields it has ----
  const rawR = () => h.recs("tanks").find((x) => x.d.id === "black-rose").d;
  const J = JSON.stringify;
  // cleanTank (the card's model of the tank) keeps it as saved
  assert.strictEqual(JSON.stringify(rose().arrivals), JSON.stringify(rawR().arrivals), "cleanTank keeps arrivals");
  // a record from a newer build: the fields this one doesn't know are kept through a check
  const r1 = rawR().arrivals[0];
  assert.ok((await h.send("fish_tank_update", { tank: "black-rose", changes: { arrivals: [{ ...r1, zz: { a: 1 }, done: { ...r1.done, future: "2026-12-20" } }] } })).ok); await h.tick(80);
  Object.assign(c._state, { open: rose().uid, modal: null, ttab: "overview" }); await h.render();
  await h.tap('.arrst[data-arrstep="temp"]', 150);
  assert.strictEqual(h.toast(), "✅ Done: Match The Tank's Temp");
  assert.deepStrictEqual(rawR().arrivals[0].zz, { a: 1 }, "an unknown field is kept");
  assert.strictEqual(rawR().arrivals[0].done.future, "2026-12-20", "an unknown step's date is kept");
  assert.strictEqual(rawR().arrivals[0].done.temp, "2026-12-20");
  // Edit Tank's Save (the form doesn't show the checklist) keeps it
  const before = J(rawR().arrivals);
  await h.tap("#editbtn", 80);
  const notes = R("#ed_notes"); notes.value = "New neons on the left."; notes.dispatchEvent(new h.w.Event("input", { bubbles: true }));
  await h.tap("#edsave", 400);
  assert.ok(/^✅ Saved/.test(h.toast()), h.toast());
  assert.strictEqual(rawR().notes, "New neons on the left.");
  assert.strictEqual(J(rawR().arrivals), before, "Edit Tank keeps arrivals");
  // the Home Assistant sync merge (app/www/sync.js): a tank changed on both sides keeps the phone's checklist when the
  // other side (the dashboard, another phone) logged on the tank later, and the other side's when only it has one
  const SY = require("../app/www/sync.js");
  const it = h.list("tanks").find((x) => /"black-rose"/.test(x.description));
  const mine = JSON.parse(it.description), was = { ...mine, updated: 100, fat: {} }; delete was.arrivals;
  const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
  const base = SY.baseOf({ ...empty(), tanks: [{ ...it, description: J(was) }] });
  const later = { ...was, livestock: was.livestock.map((x) => (x.name === "Ember Tetras" ? { ...x, count: 11 } : x)), updated: mine.updated + 5000 };
  const p1 = SY.planSync({ phone: { ...empty(), tanks: [it] }, ha: { ...empty(), tanks: [{ ...it, uid: "ha1", description: J(later) }] }, base });
  const toHA = p1.haOps.find((o) => o.list === "tanks"), m1 = JSON.parse(toHA.description);
  assert.deepStrictEqual(m1.arrivals, mine.arrivals, "the phone's checklist survives the merge");
  assert.strictEqual(m1.livestock.find((x) => x.name === "Ember Tetras").count, 11, "with the other side's change");
  const p3 = SY.planSync({ phone: { ...empty(), tanks: [{ ...it, description: J(later) }] }, ha: { ...empty(), tanks: [{ ...it, uid: "ha1" }] }, base });
  const toPh = p3.phoneOps.find((o) => o.list === "tanks");
  assert.deepStrictEqual(JSON.parse(toPh.description).arrivals, mine.arrivals, "the other side's checklist comes to the phone");

  // Dismiss a started checklist, Undo: it comes back with its checked steps
  const nDone = h.RA('.arr .arrst[aria-checked="true"]').length;
  assert.ok(nDone >= 3);
  await h.tap(".arr [data-arrdis]", 150);
  assert.strictEqual(h.toast(), "✅ Checklist Dismissed: Neon Tetras");
  assert.ok(!R(".arr .arrst") && !h.RA(".arroff").length, "dismissed: gone, not offered");
  assert.strictEqual(rawR().arrivals[0].state, "off");
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(h.toast(), "↩️ Undone: Checklist Back");
  assert.strictEqual(h.RA('.arr .arrst[aria-checked="true"]').length, nDone, "back with its checked steps");
  assert.deepStrictEqual(rawR().arrivals[0].zz, { a: 1 });

  // a record that can't be drawn: "⚠️ Can't Show This One" in its place, the rest of the page still works
  const SP = c._sp(), byId = SP.byId;
  SP.byId = function (id) { if (id === "boom") throw new Error("bad entry"); return byId.apply(this, arguments); };
  assert.ok((await h.send("fish_tank_update", { tank: "black-rose", changes: { arrivals: [...rawR().arrivals, { at: "x-broken", row: "Gone Fish", rid: "r-black-rose-embertetras", sp: "boom", date: "2026-12-19", state: "on", done: "zz", logs: 7 }] } })).ok); await h.tick(80);
  try {
    await h.render();
    assert.ok(R("#tp-overview .arrbad") && /⚠️ Can't Show This One/.test(R(".arrbad").textContent), "the broken one says so");
    assert.ok(R(".arr .arrst") && R("#tp-overview .tpacts"), "the good one and the page still draw");
  } finally { SP.byId = byId; }
  await h.render();
  assert.ok(!R(".arrbad"), "an odd done / logs value alone doesn't break it");
  assert.strictEqual(h.RA(".arr .arrh").length, 2, "both draw: " + h.RA(".arr .arrh").map((x) => h.sq(x.textContent)).join(" | "));
  console.log("test1362 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
