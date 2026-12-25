// Data safety, Leaflitter (test1802): the phone storage four older builds left after two years of use
// (test/fixtures/upgrade/leaflitter-*.json, made by scripts/data-safety/upgrade-fixtures.js from each build's own code)
// opens in the current code with every colony and log entry, Pet Sitter details and the daily reminder (still
// scheduled), never on the welcome screen; it keeps working (a new entry saves, a restart keeps it); its backup file,
// photos included, restores whole on a fresh phone; a cut-off, corrupted, newer or foreign file is refused with a
// clear message and leaves the phone's files untouched.
const fs = require("fs"), path = require("path");
const B = require("./iso-boot.js");
const { check, done, tick } = B;
const DIR = path.join(__dirname, "fixtures/upgrade");
const IMG = (n) => "data:image/jpeg;base64," + Buffer.alloc(900 + n, n).toString("base64");
// the page's photo storage (IndexedDB on a phone), in memory
const photoStore = (w, list = []) => { const db = list.slice(); w.ARC.photos = { validData: (d) => /^data:image\//.test(d || ""), available: () => true, async all() { return db.slice(); }, async list(k) { return db.filter((x) => x.key === k); }, async count() { return db.length; }, async restore(l) { let n = 0; for (const x of l) if (!db.some((y) => y.key === x.key && +y.at === +x.at)) { db.push(x); n++; } return n; } }; return db; };
(async () => {
  const fx = fs.readdirSync(DIR).filter((f) => /^leaflitter-\w+\.json$/.test(f)).sort();
  check(fx.length >= 3, `at least 3 older Leaflitter builds (${fx.length})`);
  for (const f of fx) {
    const F = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")), E = F.expect, tag = `${F.commit} (${F.why})`;
    const files = { ...F.storage.files };
    const h = await B.boot({ files, ls: F.storage.localStorage });
    await tick(1000); // (reminders are planned a moment after start)
    const txt = h.sr().textContent;
    check(!/Welcome To/.test(txt), `${tag}: opens on the colonies, not the welcome screen`);
    const L = h.lists();
    check(L.tanks.length === E.colonies && E.names.every((n) => L.tanks.some((t) => t.summary === n)), `${tag}: all ${E.colonies} colonies (${L.tanks.length})`);
    check(L.log.length === E.log, `${tag}: all ${E.log} log entries (${L.log.length})`);
    if (E.sitter) check(h.w.IsoApp.sitterLoad().owner.name === "Sam Keeper", `${tag}: Pet Sitter details kept`);
    check(h.pending.size > 0 && [...h.pending.values()].every((n) => new Date(n.schedule.at).getHours() === 8), `${tag}: the daily reminder is still on and scheduled at 8 AM (${h.pending.size})`);
    // still works
    const r = await h.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: E.names[0], event: "Misted & Fed" }, return_response: true });
    check(r.response && r.response.ok, `${tag}: a new entry logs`);
    await tick(100);
    const h2 = await B.boot({ files, ls: F.storage.localStorage });
    check(h2.lists().log.length === E.log + 1 && h2.lists().tanks.length === E.colonies, `${tag}: a restart keeps everything and the new entry`);
    // the backup file (with 3 photos on a colony) restores whole on a fresh phone
    const key = `tank:iso-${JSON.parse(h2.lists().tanks[0].description).id}`;
    photoStore(h2.w, [0, 1, 2].map((i) => ({ key, at: Date.parse("2026-06-01") + i * 86400000, data: IMG(i) })));
    const doc = await h2.w.IsoApp.backupFile();
    const text = JSON.stringify(doc);
    check(doc.photos && doc.photos.length === 3, `${tag}: the backup file has the photos (${doc.photos && doc.photos.length})`);
    const ffiles = {};
    const fr = await B.boot({ files: ffiles });
    check(/Welcome To/.test(fr.sr().textContent), `${tag}: a fresh phone starts on the welcome screen`);
    const fph = photoStore(fr.w);
    // first a cut-off and a corrupted copy: refused, the fresh phone's files untouched
    for (const [bad, what] of [[text.slice(0, Math.floor(text.length / 2)), "cut in half"], [text.slice(0, 40), "the first 40 bytes"], [text.replace('"format":"isopod-backup"', '"format":"isopod-backuq"'), "changed format"], [JSON.stringify({ ...doc, v: 2 }), "a newer version"], [JSON.stringify({ format: "reptile-room-backup", version: 1, lists: {} }), "a Corkbark backup"], ["", "an empty file"]]) {
      const snap = JSON.stringify(ffiles);
      await fr.w.IsoApp.restore(bad); await tick(50);
      const msg = fr.toast();
      check(/^⚠️ /.test(msg) && !fr.w.document.getElementById("rgo") && JSON.stringify(ffiles) === snap, `${tag}: ${what}: refused ("${msg}"), nothing changed`);
    }
    await fr.w.IsoApp.restore(text); await tick(50);
    const go = fr.w.document.getElementById("rgo");
    check(!!go && /3/.test(fr.w.document.body.textContent), `${tag}: Restore This Backup? with the photo count`);
    go.click(); await tick(600);
    check(fr.lists().tanks.length === E.colonies && fr.lists().log.length === E.log + 1, `${tag}: restored on the fresh phone (${fr.lists().tanks.length}/${fr.lists().log.length})`);
    check(fph.length === 3 && fph.every((x) => x.key === key), `${tag}: the 3 photos restored`);
    if (E.sitter) check(fr.w.IsoApp.sitterLoad().vet.phone === "555-0199", `${tag}: sitter details restored`);
    const fr2 = await B.boot({ files: ffiles });
    check(fr2.lists().log.length === E.log + 1 && !/Welcome To/.test(fr2.sr().textContent), `${tag}: the restore is still there after a restart`);
  }
  done("test1802");
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
