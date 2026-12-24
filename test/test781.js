// Data safety 2 (docs/launch/data-safety-stress-test.md): a bad backup file either restores fully or is refused with a clear message.
// Corrupted (random bytes changed), cut off at every length, empty, another app's or page's backup, a newer version, a
// version that isn't a number, a spreadsheet; never a crash, never a silent drop: every record is either restored or named
// in the skipped list. Backups from older Siphon builds (made with those builds' own scripts, test/fixtures/old-backups) and
// the very first Fish Room card backup (Home Assistant's records, a notes list, no deleted list) restore whole and the
// current scripts can keep logging on them. FUZZ=<n> for more corrupted copies (default 6000).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const G = require("./ds-gen.js");
const { FishStore, FishLogic } = G;
const N = G.FUZZ || 6000;
const J = JSON.stringify;
const refused = (r, re, what) => { assert.ok(r && r.ok === false && typeof r.error === "string" && r.error.length > 10, `${what}: should be refused: ${J(r).slice(0, 200)}`); if (re) assert.ok(re.test(r.error), `${what}: ${r.error}`); };

(async () => {
  const t0 = Date.now();
  // ---- 1. files that aren't a Siphon backup ----
  for (const [t, what] of [["", "empty"], ["   \n", "blank"], ["null", "null"], ["[]", "a list"], ["{}", "an empty object"], ["42", "a number"], ["\"text\"", "a string"],
    ["Date,Tank,Type\n2026-01-01,A,Water Change", "a spreadsheet"], ["PK\u0003\u0004\u0000\u0000", "a zip"], ["\u0000\u0000\u0000", "binary"],
    [J({ format: "isopod-backup", v: 1, lists: { bins: [] } }), "the Isopod page's backup"], [J({ format: "reptile-room-backup", v: 1, lists: {} }), "the Reptiles page's backup"],
    [J({ format: "fish-room-backup", version: 1 }), "no lists"], [J({ format: "fish-room-backup", version: 1, lists: [] }), "lists not an object"],
    [J({ format: "fish-room-backup", version: 1, lists: { tanks: {} } }), "tanks not a list"], [J({ format: "fish-room-backup", version: 1, lists: { log: "x" } }), "log not a list"]]) {
    refused(FishStore.parseBackup(t), null, what);
  }
  refused(FishStore.parseBackup(J({ format: "fish-room-backup", version: 2, lists: { tanks: [] } })), /newer version/, "a newer version");
  refused(FishStore.parseBackup(J({ format: "fish-room-backup", version: 999, lists: { tanks: [] } })), /newer version/, "a much newer version");
  for (const v of ["1", 1.5, 0, -1, true, {}]) refused(FishStore.parseBackup(J({ format: "fish-room-backup", version: v, lists: { tanks: [] } })), /version/, `version ${J(v)}`);
  // a spreadsheet import refuses a Siphon backup and says where to restore it
  const Imp = require("../app/www/importer.js");
  const sheet = await Imp.readFile({ name: "siphon-backup-2026-12-24.json", text: G.exportDoc(G.dataSet(3)) });
  assert.ok(sheet && sheet.ok === false && /Restore/.test(sheet.error), J(sheet).slice(0, 200));

  // ---- 2. a good backup, cut off at every length: refused as damaged, never half-read ----
  const lists = G.dataSet(7, 2), good = G.exportDoc(lists);
  assert.ok(FishStore.parseBackup(good).ok);
  const step = Math.max(1, Math.floor(good.length / 1500));
  for (let n = 0; n < good.length - 1; n += step) {
    const r = FishStore.parseBackup(good.slice(0, n));
    assert.ok(!r.ok, `cut at ${n} of ${good.length}: accepted`);
    if (n > 30) assert.ok(r.damaged && /Damaged Or Cut Off/.test(r.error), `cut at ${n}: ${r.error}`);
  }
  // with a byte-order mark or Windows line ends (a file that went through a PC) it still restores
  assert.ok(FishStore.parseBackup("\uFEFF" + good).ok);
  assert.ok(FishStore.parseBackup(good.replace(/\n/g, "\r\n")).ok);

  // ---- 3. random damage: refused, or every record accounted for (restored or named as skipped) ----
  const r = G.rng(781);
  let accepted = 0, refusedN = 0, skippedN = 0;
  const total = (doc) => FishStore.LISTS.reduce((s, n) => s + (Array.isArray(doc.lists && doc.lists[n]) ? doc.lists[n].length : 0), 0);
  for (let i = 0; i < N; i++) {
    const src = G.dataSet(1000 + (i % 200), 0.5);
    let text = G.exportDoc(src);
    const kind = i % 4;
    if (kind === 0) { // a few characters changed anywhere
      const a = text.split("");
      for (let k = r.int(1, 4); k > 0; k--) a[r.int(0, a.length - 1)] = r.pick(["\"", "{", "}", "[", "]", ",", ":", "x", "0", "\\", " ", "é", "\u0000"]);
      text = a.join("");
    } else if (kind === 1) { // a record's text changed (still JSON)
      const doc = JSON.parse(text); const n = r.pick(FishStore.LISTS); const l = doc.lists[n];
      if (l.length) { const it = r.pick(l); const f = r.int(0, 6);
        if (f === 0) it.description = it.description.slice(0, r.int(0, it.description.length));
        else if (f === 1) it.description = null;
        else if (f === 2) it.summary = r.pick([null, 5, "", "   "]);
        else if (f === 3) { const d = JSON.parse(it.description); d[r.pick(["price", "pct", "count", "wcDays", "date", "livestock", "id", "what", "notes", "equipmentList"])] = r.pick([-5, "abc", 1e12, null, {}, [], "2026-13-45", true, NaN]); it.description = J(d); }
        else if (f === 4) l.push(JSON.parse(J(it))); // a duplicate
        else if (f === 5) l[l.indexOf(it)] = r.pick([null, 7, "x", [], {}]);
        else { const d = JSON.parse(it.description); let o = d; for (let k = 0; k < 80; k++) o = o.x = {}; it.description = J(d); } // nested too deep
      }
      text = J(doc);
    } else if (kind === 2) { // a list missing, or the format / version damaged
      const doc = JSON.parse(text); const f = r.int(0, 2);
      if (f === 0) delete doc.lists[r.pick(FishStore.LISTS)]; else if (f === 1) doc.format = r.pick(["fish-room-backu", "Fish-Room-Backup", null]); else doc.version = r.pick([2, "1", null, 0]);
      text = J(doc);
    } else text = text.slice(0, r.int(0, text.length)) + r.pick(["", "}", "]}}", "\"}]}}"]); // cut off, perhaps "closed"
    let p;
    try { p = FishStore.parseBackup(text); } catch (e) { assert.fail(`damaged copy ${i} (kind ${kind}) crashed the restore: ${e.stack}`); }
    if (!p.ok) { refused(p, null, `damaged copy ${i}`); refusedN++; continue; }
    accepted++;
    let doc; try { doc = JSON.parse(text.trim()); } catch (e) { assert.fail(`copy ${i}: unreadable JSON accepted`); }
    const kept = FishStore.LISTS.reduce((s, n) => s + p.lists[n].length, 0);
    assert.strictEqual(kept + p.skipped.length, total(doc), `copy ${i}: ${total(doc)} records in the file, ${kept} kept, ${p.skipped.length} named as skipped`);
    skippedN += p.skipped.length;
    // what is kept is what the card can use: an object with text, a log entry with a real date, a named tank
    for (const n of FishStore.LISTS) for (const it of p.lists[n]) {
      const d = JSON.parse(it.description);
      assert.ok(d && typeof d === "object" && d.id != null && typeof it.summary === "string", `copy ${i}`);
      if (n === "log") assert.ok(FishStore.validDate(d.date), `copy ${i}: a log entry without a real date was kept`);
      if (n === "tanks") { assert.ok(it.summary.trim()); for (const k of ["livestock", "equipmentList", "waterParams", "doses"]) if (d[k] !== undefined) assert.ok(Array.isArray(d[k])); }
    }
    // and restoring it onto a phone works (all of it, journalled)
    if (i % 10 === 0) { const st = await G.fresh(); await st.importBackup(p); }
  }
  assert.ok(accepted > N / 5 && refusedN > N / 5 && skippedN > 100, `${accepted} accepted, ${refusedN} refused, ${skippedN} skipped`);

  // ---- 4. backups from older builds restore whole, and the current scripts keep working on them ----
  const dir = path.join(__dirname, "fixtures", "old-backups");
  const olds = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.ok(olds.length >= 4, olds.join());
  for (const f of olds) {
    const text = fs.readFileSync(path.join(dir, f), "utf8"), doc = JSON.parse(text);
    const p = FishStore.parseBackup(text);
    assert.ok(p.ok, `${f}: ${p.error}`);
    assert.deepStrictEqual(p.skipped, [], `${f}: skipped ${p.skipped}`);
    for (const n of FishStore.LISTS) assert.strictEqual(p.lists[n].length, (doc.lists[n] || []).length, `${f}: ${n}`);
    for (const n of FishStore.LISTS) (doc.lists[n] || []).forEach((it, k) => { assert.strictEqual(p.lists[n][k].summary, it.summary); assert.deepStrictEqual(JSON.parse(p.lists[n][k].description), JSON.parse(it.description), `${f}: ${n}[${k}]`); });
    if (!doc.lists.deleted) assert.deepStrictEqual(p.missing, ["deleted"], f);
    const files = {}, st = await G.fresh(files);
    await st.importBackup(p);
    const back = await G.fresh(files);
    assert.deepStrictEqual(back.problems, []);
    // the current scripts: recount every tank, log a water change and a sale on the first tank, delete an entry
    const ops = (res) => { assert.ok(res.result.ok, J(res.result)); return res.ops; };
    if (back.lists.tanks.length) {
      await back.applyOps(ops(FishLogic.fishRecount(back.lists, {}, { now: Date.now() })));
      const t = JSON.parse(back.lists.tanks[0].description);
      await back.applyOps(ops(FishLogic.fishLog(back.lists, { tank: t.name, type: "wc", pct: 25 }, { now: Date.now() })));
      await back.applyOps(ops(FishLogic.fishLog(back.lists, { tank: t.name, type: "sale", what: "Neon Tetra", count: 1, price: 3 }, { now: Date.now() + 1 })));
    }
    const any = back.lists.log.find((x) => JSON.parse(x.description).id);
    if (any) await back.applyOps(ops(FishLogic.fishLogRemove(back.lists, { id: JSON.parse(any.description).id }, { now: Date.now() + 2 })));
    const again = await G.fresh(files);
    assert.deepStrictEqual(again.problems, [], f);
  }
  console.log(`test781 ok: bad files refused, ${N} damaged copies (${accepted} read with ${skippedN} records named as skipped, ${refusedN} refused), ${olds.length} old backups restored, in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
})().catch((e) => { console.error(e); process.exit(1); });
