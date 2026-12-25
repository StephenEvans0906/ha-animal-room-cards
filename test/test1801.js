// Data safety, Corkbark (test1801): the phone storage four older builds left after two years of use
// (test/fixtures/upgrade/corkbark-*.json, made by scripts/data-safety/upgrade-fixtures.js from each build's own code)
// opens in the current code with every animal, log entry, freezer item, photo, reminder, Pro and Pet Sitter detail, never on
// the welcome screen; it keeps working (a new log entry saves, a second start changes nothing, the start-up photo tidy
// keeps every photo); and its backup file restores whole on a fresh phone, photos and sitter details included.
const fs = require("fs"), path = require("path");
const { boot } = require("./reptile-app-rig.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const DIR = path.join(__dirname, "fixtures/upgrade");
const NOW = Date.parse("2026-12-24T15:00:00");
(async () => {
  const fx = fs.readdirSync(DIR).filter((f) => /^corkbark-\w+\.json$/.test(f)).sort();
  check(fx.length >= 3, `at least 3 older Corkbark builds (${fx.length})`);
  for (const f of fx) {
    const F = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")), E = F.expect, tag = `${F.commit} (${F.why})`;
    const h = await boot({ ...F.storage.localStorage }, NOW + 7200000);
    const db = h.R.db;
    const txt = h.w.document.body.textContent;
    check(!/Welcome To/.test(txt), `${tag}: opens on the animals, not the welcome screen`);
    check(db.lists.animals.length === E.animals && E.names.every((n) => db.lists.animals.some((a) => a.summary === n)), `${tag}: all ${E.animals} animals (${db.lists.animals.length})`);
    check(db.lists.log.length === E.log, `${tag}: all ${E.log} log entries (${db.lists.log.length})`);
    check(db.lists.freezer.length === E.freezer, `${tag}: freezer (${db.lists.freezer.length})`);
    const ids = db.lists.animals.map((x) => JSON.parse(x.description).id);
    let photosOk = true, nPh = 0;
    for (const id of ids) {
      const want = E.photos[id] || 0, list = await db.photoList(id), cover = await db.photo(id);
      nPh += list.length;
      if (list.length !== want || (want && !/^data:image\/jpeg;base64,/.test(cover)) || list.filter((e) => e.cover).length !== (want ? 1 : 0)) { photosOk = false; console.log(`   ${id}: ${list.length} photos (want ${want}), cover ${cover.slice(0, 30)}`); }
    }
    check(photosOk, `${tag}: every photo is there with one cover (${nPh})`);
    check(db.settings.remind && db.settings.remind.on === true && h.R.reminderPlan().length > 0, `${tag}: daily reminder still on and planned (${h.R.reminderPlan().length} days)`);
    check(h.R.Gate.isPro(), `${tag}: Pro still on`);
    if (E.sitter) check(db.settings.sitter && db.settings.sitter.owner.name === "Sam Keeper" && /frozen-thawed/.test(db.settings.sitter.notes), `${tag}: Pet Sitter Sheet details kept`);
    // the start-up photo tidy (current code) never takes a photo still in a timeline, legacy files included
    const gone = await db.tidyPhotos();
    check(gone === 0, `${tag}: start-up photo tidy removes nothing (${gone})`);
    // still works: a new entry saves; a restart reads the same
    const L = h.w.ReptileLogic, t = NOW + 7300000;
    const plan = L.log(db.forLogic(), { source: "app", animal: E.names[0], type: "feed", prey: "Small Mice", grams: 30 }, t, { tz: 0 });
    db.apply(plan); await db.save();
    const store2 = h.dump();
    const h2 = await boot(store2, NOW + 9000000);
    check(h2.R.db.lists.log.length === E.log + 1 && h2.R.db.lists.animals.length === E.animals, `${tag}: a new log entry saves and a restart keeps everything`);
    // the backup file from the updated phone restores whole on a fresh phone
    const text = await h2.R.db.exportBackup(new Date(NOW));
    const fresh = await boot({}, NOW + 9100000);
    check(/Welcome To/.test(fresh.w.document.body.textContent), `${tag}: a fresh phone starts on the welcome screen`);
    fresh.R.importText(text); await fresh.sleep(40);
    const sheet = fresh.w.document.querySelector(".sheet");
    check(sheet && new RegExp(`${E.animals}`).test(sheet.textContent), `${tag}: Restore says what's in the file`);
    const go = sheet && [...sheet.querySelectorAll("[data-act]")].find((b) => /restore|replace/i.test(b.textContent) && !/cancel/i.test(b.textContent));
    check(!!go, `${tag}: a Restore button`);
    if (go) { go.click(); await fresh.sleep(300); }
    const fdb = fresh.R.db;
    check(fdb.lists.animals.length === E.animals && fdb.lists.log.length === E.log + 1 && fdb.lists.freezer.length === E.freezer, `${tag}: restored on the fresh phone: animals, log, freezer (${fdb.lists.animals.length}/${fdb.lists.log.length}/${fdb.lists.freezer.length})`);
    let fPh = 0, fOk = true; for (const id of ids) { const l = await fdb.photoList(id); fPh += l.length; if (l.length !== (E.photos[id] || 0)) fOk = false; }
    check(fOk, `${tag}: every photo restored (${fPh} of ${nPh})`);
    if (E.sitter) check(fdb.settings.sitter && fdb.settings.sitter.vet.phone === "555-0199", `${tag}: sitter details restored`);
    check(fdb.settings.remind && fdb.settings.remind.on && fresh.R.reminderPlan().length > 0, `${tag}: reminder setting restored and planned`);
    const after = await boot(fresh.dump(), NOW + 9200000);
    check(after.R.db.lists.log.length === E.log + 1 && !/Welcome To/.test(after.w.document.body.textContent), `${tag}: the restore is still there after a restart`);
  }
  if (failed) { console.log(`test1801: ${failed} failed`); process.exit(1); }
  console.log("test1801: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
