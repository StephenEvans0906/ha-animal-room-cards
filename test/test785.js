// Data safety 6 (docs/launch/data-safety-stress-test.md): Siphon's own Export → Log CSV, read by Import From Spreadsheet Or App on another
// phone: every entry either comes in or is named as a skipped row (none dropped without a word), the same file again brings
// in nothing (all named as duplicates), and a file with one new row brings in just that row. The text of every entry is kept
// (the CSV's Type column is not read as the kind yet: see the report). Random data sets with odd characters, new lines and
// quotes in the notes.
const assert = require("assert");
const A = require("./ds-app.js");
const G = require("./ds-gen.js");
const R = require("./import-rig.js");

(async () => {
  let total = 0;
  const t = new Date(), today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  for (const seed of [11, 21, 33, 47]) {
    const data = G.dataSet(seed, 1);
    const a = await A.boot({ lists: data });
    const csv = a.card()._exportData("log", "").text;
    const exported = data.log.length;
    const h = await R.bootApp({});
    await h.open("siphon-log.csv", csv);
    await h.check();
    const skippedRows = (h.$("si_skipped") ? h.$("si_skipped").textContent.match(/Row \d+:/g) || [] : []).length;
    await h.go();
    const got = h.log();
    assert.strictEqual(got.length + skippedRows, exported, `seed ${seed}: ${exported} entries exported, ${got.length} imported, ${skippedRows} rows named as skipped`);
    // every imported entry keeps its tank, date and its words (what and note)
    const byDate = new Map();
    for (const it of data.log) { const d = JSON.parse(it.description); const k = d.date; byDate.set(k, (byDate.get(k) || 0) + 1); }
    for (const e of got) assert.ok(byDate.get(e.date) > 0, `seed ${seed}: an imported entry on ${e.date} that wasn't exported`);
    const words = (s) => String(s || "").replace(/\s+/g, " ").trim();
    for (const it of data.log) {
      const d = JSON.parse(it.description);
      if (!d.note || d.date > today) continue; // (an entry dated in the future is a skipped row)
      const n = words(d.note).slice(0, 40);
      if (!got.some((e) => words(`${e.note || ""} ${e.what || ""}`).includes(n))) assert.fail(`seed ${seed}: the note "${n}" was lost`);
    }
    // the same file again: nothing new, every entry named as a duplicate
    await h.open("siphon-log.csv", csv); await h.check();
    assert.ok(new RegExp(`^${got.length} Entr(y|ies) Already Imported Before: Skipped As Duplicates`).test(h.$("si_dupes").textContent), h.$("si_dupes").textContent);
    assert.ok(h.$("si_go").disabled);
    h.$("si_back").click(); await A.tick(); h.$("si_cancel").click(); await A.tick();
    // one more row: just that one comes in
    const extra = csv.replace(/\s*$/, "") + "\r\n2026-12-01,General,Note,,,,,,,,,,,,,,,One More Row\r\n";
    await h.open("siphon-log.csv", extra); await h.check(); await h.go();
    assert.strictEqual(h.log().length, got.length + 1, `seed ${seed}: one new row`);
    assert.ok(h.log().some((e) => /One More Row/.test(e.note || "")));
    total += exported;
  }
  console.log(`test785 ok: ${total} entries through Export → Log CSV → Import From Spreadsheet: none dropped silently, no duplicates on re-import`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
