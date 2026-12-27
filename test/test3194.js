// test3194 (D9 #6, #29): Edit Entry saved with no change writes nothing ("No Changes"): a weight dated "12/20/2026" is no
// longer moved to today, the dashboard card's "In Sections" shed no longer becomes Complete, and "60%" humidity or a "52g"
// weight is no longer refused over a box nobody touched. The form shows them read (Dec 20, In Pieces, 60, 52). One change
// (the Note) writes only the note and leaves the stored date text as it was.
const assert = require("assert");
const { bootOld, saveVia, rec, fields } = require("./corkbark-d9-rig.js");
(async () => {
  const T = await bootOld();
  for (const it of T.R.db.lists.log.slice()) {
    const r = await saveVia(T, "editlog", { uid: it.uid });
    assert.strictEqual(r.err, "", `${it.summary}: ${r.err}`);
    assert.strictEqual(r.toast, "No Changes", it.summary);
    assert.deepStrictEqual(r.ch, [], `${it.summary}: nothing written`);
  }
  await saveVia(T, "editlog", { uid: "ol-1" }, (t) => { assert.strictEqual(t.$("#e_date").value, "2026-12-20"); assert.strictEqual(t.$("#e_g").value, "1500"); });
  await saveVia(T, "editlog", { uid: "ol-3" }, (t) => assert.strictEqual(t.$('[data-act="pickq"][aria-pressed="true"]').dataset.v, "pieces"));
  await saveVia(T, "editlog", { uid: "ol-10" }, (t) => assert.strictEqual(t.$("#e_g").value, "52"));
  for (const uid of ["ol-1", "ol-3", "ol-4", "ol-10"]) {
    const before = rec(T, "log", uid);
    const r = await saveVia(T, "editlog", { uid }, (t) => t.fill("e_note", "Checked"));
    assert.strictEqual(r.err, "", r.err); assert.ok(/^✅ Saved/.test(r.toast), r.toast);
    assert.deepStrictEqual(fields(r.ch[0]), ["note"], `${uid}: ${fields(r.ch[0])}`);
    const after = rec(T, "log", uid);
    assert.deepStrictEqual([after.date, after.quality, after.rh, after.grams], [before.date, before.quality, before.rh, before.grams]);
  }
  assert.ok(!/NaN/.test(T.R.db.lists.log.find((x) => x.uid === "ol-10").summary), "the line reads the old 52g");
  // a changed date still moves the entry
  const r = await saveVia(T, "editlog", { uid: "ol-1" }, (t) => t.fill("e_date", "2026-12-21"));
  assert.strictEqual(rec(T, "log", "ol-1").date, "2026-12-21", r.err);
  console.log("test3194 ok: Edit Entry keeps every untouched value; no change writes nothing");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
