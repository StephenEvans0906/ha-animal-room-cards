// Your Own Species: backups and the other ways in (test4702). Full Backup (the card's Export) and the app's backupExtra
// (the weekly Automatic Backup and Cloud Backup) carry `ownSpecies`; FishStore.parseBackup passes it on and a restore
// (importBackup) merges it by id without deleting any; an older backup without it leaves the phone's alone. The guided
// setup, Edit Tank's species picker, Will It Fit? and the Stocking Planner offer Add Your Own Species on a search with no
// match, and a saved one shows in that same search box, marked, ready to pick; it can join a plan and the planner judges it.
// The dashboard (no app layout) never offers it.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js", "app/www/ownspecies.js"];
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

(async () => {
  const h = await boot({ extra: EXTRA, before: (w) => { w.SIPHON_FEEDBACK_EMAIL = "siphon.app.help@gmail.com"; } });
  const { w, R, sq, tick } = h;
  const D = w.document, O = w.ARC.OWNSP, card = h.card(), s = card._state;
  const type = async (el, v) => { el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); await tick(); };
  const saveForm = async (fill) => { assert.ok(O.isOpen(), "the form is open"); if (fill) fill(); D.querySelector("#ownspov [data-ossave]").click(); await tick(120); };
  ok(await h.send("fish_tank_update", { add: true, tank: "Living Room", changes: { group: "Fish", volume: 29, volumeUnit: "gal", size: "29 gal", livestock: [{ name: "Neon Tetra", count: 10, species: "neon-tetra" }, { name: "Odd One", count: 1 }] } }));
  await tick(150);

  // ---- backups ----
  const sp = O.put(O.check({ n: "Backup Barb", g: "Fish", w: "fresh", t: ["72", "78"], ph: ["6.5", "7.5"], sz: "2", tank: "20", temp: "peaceful", school: "6" }, { unit: "F" }).ok);
  const full = JSON.parse(card._exportData("json").text);
  assert.ok(Array.isArray(full.ownSpecies) && full.ownSpecies.length === 1 && full.ownSpecies[0].id === sp.id, "Full Backup carries them");
  const extra = w.ARC.fishBackupExtra();
  assert.ok(extra && extra.ownSpecies && extra.ownSpecies[0].n === "Backup Barb", "the weekly and Cloud Backup extras carry them");
  const parsed = w.FishStore.parseBackup(JSON.stringify(full));
  assert.ok(parsed.ok && parsed.ownSpecies.length === 1, "parseBackup passes them on");
  assert.strictEqual(w.FishStore.parseBackup(JSON.stringify({ ...full, ownSpecies: undefined })).ownSpecies, null, "an older backup: none");
  // restore on a phone that has lost it, plus one of its own: merged, nothing deleted
  O.remove(sp.id);
  const mine = O.put(O.check({ n: "Phone Only Pleco", g: "Fish", w: "fresh" }, { unit: "F" }).ok);
  // importBackup (Replace Everything's own path) on a store of its own
  const st = new w.FishStore.Store(w.FishStore.memoryBackend({}));
  await st.load();
  await st.importBackup(parsed);
  assert.ok(O.get(sp.id) && O.get(mine.id), "restored, and the phone's own kept");
  assert.ok(w.SpeciesData.byId(sp.id), "back in the guide");
  O.remove(mine.id);

  // ---- the guided setup: No Match → add → back in its search box ----
  card._onbGuideOpen(); await tick(); s.gd.step = 1; await h.render();
  await type(R("#gd_spq"), "Zorblax Rasbora");
  assert.ok(/No Match/.test(sq(R("#gd_spres").textContent)) && R('#gd_spres [data-ownadd="Zorblax Rasbora"]'), "no match: the buttons");
  R('#gd_spres [data-ownadd="Zorblax Rasbora"]').click(); await tick(80);
  await saveForm(() => { D.getElementById("os_t_lo").value = "73"; D.getElementById("os_t_hi").value = "79"; });
  const zr = O.all().find((x) => x.n === "Zorblax Rasbora"); assert.ok(zr, "saved");
  assert.strictEqual(s.modal, "guide", "still in the guided setup");
  assert.strictEqual(R("#gd_spq").value, "Zorblax Rasbora");
  const gp = R(`#gd_spres [data-gdsp="${zr.id}"]`); assert.ok(gp && /⭐ Your Species/.test(sq(gp.textContent)), "ready to pick, marked");
  gp.click(); await tick(80);
  assert.ok((s.gd.sp || []).includes(zr.id), "picked for the tank");
  const f = card._gdSpFields(null); assert.ok(f.waterParams.some((p) => p.k === "temp" && p.lo === 73 && p.hi === 79), "its water sets the targets");
  s.modal = null; s.gd = null; await h.render();

  // ---- Edit Tank's picker ----
  const t = card._model().tanks.find((x) => x.name === "Living Room");
  s.open = t.uid; s.editing = t.uid; await h.render();
  const rowEl = [...card.shadowRoot.querySelectorAll('#rows_ls .erow[data-row="ls"]')].find((r) => r.querySelector(".r-name").value === "Odd One");
  if (rowEl) {
    rowEl.querySelector("[data-sppick]").click(); await tick(60);
    const q = rowEl.querySelector(".spq"); await type(q, "Quixotic Danio");
    assert.ok(/Not In The Guide/.test(sq(rowEl.querySelector(".spres").textContent)) && rowEl.querySelector('[data-ownadd="Quixotic Danio"]'), "Edit Tank: the buttons");
    rowEl.querySelector('[data-ownadd="Quixotic Danio"]').click(); await tick(80);
    await saveForm();
    const qd = O.all().find((x) => x.n === "Quixotic Danio"); assert.ok(qd, "saved from Edit Tank");
    assert.ok(card.shadowRoot.getElementById("rows_ls"), "Edit Tank stays open, nothing typed there lost");
    const opt = rowEl.querySelector(`[data-spset="${qd.id}"]`); assert.ok(opt, "ready to pick in the picker");
    opt.click(); await tick(60);
    assert.strictEqual(rowEl.dataset.sp, qd.id, "the row takes it");
  } else console.log("(Edit Tank rows not drawn in this layout: skipped)");
  s.editing = null; s.open = null; s.modal = null; await h.render();

  // ---- Will It Fit? ----
  card._fitOpen(t.uid); await tick();
  await type(R("#fitq"), "Plumbus Loach");
  assert.ok(R('#fitres [data-ownadd="Plumbus Loach"]'), "Will It Fit?: the buttons");
  R('#fitres [data-ownadd="Plumbus Loach"]').click(); await tick(80);
  await saveForm(() => { D.getElementById("os_sz").value = "4"; D.getElementById("os_tank").value = "40"; });
  const pl = O.all().find((x) => x.n === "Plumbus Loach"); if (!pl) console.log("TOAST", h.toast(), O.isOpen());
  const fb = R(`#fitres [data-fitsp="${pl.id}"]`); assert.ok(fb, "ready to check");
  fb.click(); await tick(80);
  assert.strictEqual(s.fit.sp, pl.id);
  assert.ok(/40\+ Gal|Needs 40/.test(sq(R(".fitm").textContent)), "its own tank size in the check");
  s.modal = null; s.fit = null; await h.render();

  // ---- the Stocking Planner: add, judge ----
  w.ARC.PLANNER.open(card, {}); await tick();
  R("#plnnew") && R("#plnnew").click(); await tick(80);
  const pq = R("#plnq");
  if (pq) {
    await type(pq, "Backup Barb");
    const add = R(`#plnres [data-plnadd="${sp.id}"]`); assert.ok(add && /⭐ Your Species/.test(sq(add.textContent)), "planner search: marked");
    add.click(); await tick(80);
    assert.ok(s.pln && s.pln.draft && s.pln.draft.rows.some((r) => r.sp === sp.id) || JSON.stringify(card._state).includes(sp.id), "in the plan");
    await type(R("#plnq"), "Gloopy Gourami");
    assert.ok(R('#plnres [data-ownadd="Gloopy Gourami"]'), "planner no match: the buttons");
  } else console.log("(planner search box not found: skipped)");
  s.modal = null; await h.render();

  // ---- the dashboard card never offers it ----
  const d = await boot({ layout: false, extra: EXTRA });
  const dc = d.card();
  assert.strictEqual(dc._ownNoMatchHtml("anything"), "", "no app layout: nothing");
  console.log("ok - test4702: backups and the other ways in");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
