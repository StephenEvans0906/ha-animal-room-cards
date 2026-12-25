// Corkbark New Arrival Checklist, saving: it lives on the animal record (`arrival` in todo.reptiles' JSON), so a backup
// carries it and a round trip (Export → Restore) keeps every step and check; an old backup with no `arrival` imports
// fine and shows no checklist; a broken `arrival` is ignored, not an error. Then the store build of Corkbark still
// passes scripts/roomapp-store.js, and the Reptile dashboard card holds no checklist code (app only).
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { boot, sleep } = require("./reptile-app-rig.js");
const ROOT = path.join(__dirname, ".."), WWW = path.join(ROOT, "apps/reptile/www");
const S = require("../apps/reptile/www/rstore.js");
(async () => {
  const T = await boot({});
  const { w, $, click, fill, toast, R } = T;
  await T.addAnimal("Pebble"); await T.addAnimal("Mango");
  const id = R.model.animals.find((a) => a.name === "Mango").id;
  await click(`[data-act="animal"][data-id="${id}"]`); await click('main [data-act="arrstart"]');
  assert.strictEqual(toast(), "✅ Arrival Checklist Started");
  await click('main [data-act="arrstep"][data-k="heat"]'); await click('main [data-act="arrstep"][data-k="leave"]');
  const arrOf = (db, n) => JSON.parse(db.lists.animals.find((it) => it.summary === n).description).arrival;
  const saved = arrOf(R.db, "Mango");
  assert.ok(saved && saved.state === "open" && saved.done.heat === "2026-12-24" && saved.done.leave === "2026-12-24" && saved.steps.length >= 5);
  // backup round trip
  const text = await R.db.exportBackup(new Date("2026-12-24T16:00:00Z"));
  const info = S.readBackup(text); assert.ok(info.ok);
  assert.deepStrictEqual(JSON.parse(info.lists.animals.find((it) => it.summary === "Mango").description).arrival, saved, "the backup keeps it");
  const T2 = await boot({});
  T2.R.importText(text); await sleep(20); await T2.click('#sheethost [data-act="save"]'); await sleep(30);
  assert.ok(/^✅ Restored 2 Animals/.test(T2.toast()), T2.toast());
  assert.deepStrictEqual(arrOf(T2.R.db, "Mango"), saved, "restored as it was");
  await T2.click(`[data-act="animal"][data-id="${id}"]`);
  assert.strictEqual(T2.$('main [data-act="arrstep"][data-k="heat"]').getAttribute("aria-pressed"), "true");
  assert.ok(/2 Of \d Done/.test(T2.$("main section.arr").textContent));
  // an old backup (before the checklist): no `arrival` at all, plus one broken value → imports, no card, no error
  const old = { format: "reptile-room-backup", version: 1, exported: "2026-06-01T00:00:00Z", settings: {}, photos: {}, lists: { animals: [
    { uid: "u1", summary: "Rex", status: "needs_action", description: JSON.stringify({ id: "rex", species: "Leopard Gecko", group: "lizard", feedDays: 7, updated: 1, v: 1 }) },
    { uid: "u2", summary: "Odd", status: "needs_action", description: JSON.stringify({ id: "odd", group: "snake", arrival: { on: "soon", steps: "x" }, updated: 1, v: 1 }) }], log: [], freezer: [] } };
  const T3 = await boot({});
  T3.R.importText(JSON.stringify(old)); await sleep(20); await T3.click('#sheethost [data-act="save"]'); await sleep(30);
  assert.ok(/^✅ Restored 2 Animals/.test(T3.toast()), T3.toast());
  for (const aid of ["rex", "odd"]) { await T3.click('[data-act="tab"][data-t="animals"]'); await T3.click(`[data-act="animal"][data-id="${aid}"]`); assert.ok(T3.$(".apage"), aid); assert.ok(!T3.$("main section.arr"), `${aid}: no checklist`); assert.strictEqual(T3.R.model.byId[aid].arrival, null); }
  // and adding a new animal there still offers it (free: no Pro gate)
  await T3.addAnimal("Newbie"); assert.strictEqual(T3.toast(), "✅ Added Newbie"); assert.strictEqual(T3.$("#toastgo").textContent, "Arrival Checklist");
  assert.ok(!/isPro|Gate\./.test(fs.readFileSync(path.join(WWW, "rapp.js"), "utf8").match(/function arrival[\s\S]*?\n  }/g).join("")), "no Pro gate");
  // the store build check still passes for Corkbark
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cork-arr-")), cork = path.join(tmp, "www");
  fs.cpSync(WWW, cork, { recursive: true }); fs.rmSync(path.join(cork, "link.js"), { force: true });
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(cork, "reptilelogic.js"));
  fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 41, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), cork, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
  fs.rmSync(tmp, { recursive: true, force: true });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  // app only: the dashboard card has none of it
  assert.ok(!/arrivalSteps|arrivalView|Arrival Checklist|arrstep/.test(fs.readFileSync(path.join(ROOT, "cards/reptile-room-card.js"), "utf8")), "dashboard card untouched");
  console.log("test1366 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
