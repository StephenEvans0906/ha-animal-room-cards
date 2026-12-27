// test3193 (D9 #5, #29): Edit Animal saved with no change writes nothing and says "No Changes", for every old shape: a
// sex typed as text ("male", "F"), Acquired / Hatched / Quarantine Since in other shapes ("Spring 2024", "10/15/2026",
// "2024", "2026-12-01T09:00:00"), Stage "Adult", Feeds Every "every 10 days" / "10-14", Prey % "10-15%", targets "84-88",
// Quarantine Days "60 days" (no longer refused: the box wasn't touched), gear with a kind and with no last date. One
// change (Notes) writes only that field. A changed gear row keeps its kind and other fields; only a new item gets today.
const assert = require("assert");
const { bootOld, saveVia, rec, fields, J } = require("./corkbark-d9-rig.js");
(async () => {
  const T = await bootOld();
  const ids = T.R.model.animals.map((a) => [a.id, a.uid]);
  assert.strictEqual(ids.length, 5);
  for (const [id, uid] of ids) {
    const before = rec(T, "animals", uid);
    const r = await saveVia(T, "editanimal", { id });
    assert.strictEqual(r.err, "", `${before.name}: no refusal (${r.err})`);
    assert.strictEqual(r.toast, "No Changes", before.name);
    assert.deepStrictEqual(r.ch, [], `${before.name}: nothing written`);
    const r2 = await saveVia(T, "editanimal", { id }, (t) => t.fill("a_notes", ((before.notes || "") + " Checked.").trim()));
    assert.strictEqual(r2.err, "", r2.err); assert.ok(/^✅ Saved /.test(r2.toast), r2.toast);
    assert.strictEqual(r2.ch.length, 1);
    assert.deepStrictEqual(fields(r2.ch[0]), ["notes"], `${before.name}: only Notes changed (${fields(r2.ch[0])})`);
  }
  // the readable old text shows read in the form (Betty: Female, Adult, every 10, Oct 15, 84-88, 60 days)
  const betty = T.R.model.animals.find((a) => a.name === "Betty");
  await saveVia(T, "editanimal", { id: betty.id }, async (t) => {
    assert.strictEqual(t.$('[data-act="picks"][aria-pressed="true"]').dataset.v, "Female");
    assert.strictEqual(t.$('[data-act="pickst"][aria-pressed="true"]').dataset.v, "adult");
    assert.deepStrictEqual(["a_feed", "a_acq", "a_qsince", "a_qdays", "a_t_tDay_0", "a_t_tDay_1"].map((k) => t.$("#" + k).value), ["10", "2026-10-15", "2026-12-01", "60", "84", "88"]);
  });
  // gear: Kyle's three card-made rows; change only the middle one's Every
  const kyle = T.R.model.animals.find((a) => a.name === "Kyle");
  const r3 = await saveVia(T, "editanimal", { id: kyle.id }, (t) => t.fill("a_gevery1", "120"));
  const g = rec(T, "animals", kyle.uid).gear;
  assert.deepStrictEqual(g, [{ name: "UVB Bulb", kind: "uvb", every: null, last: "2026-06-01" }, { name: "Mister Filter", kind: "other", every: 120 }, { name: "Heat Lamp", kind: "heat", every: null }], J(g));
  assert.deepStrictEqual(fields(r3.ch[0]), ["gear"]);
  // a new gear item gets today as its last date
  const snakey = T.R.model.animals.find((a) => a.name === "Snakey");
  await saveVia(T, "editanimal", { id: snakey.id }, (t) => { t.fill("a_gear1", "Mister"); t.fill("a_gevery1", "30"); });
  const sg = rec(T, "animals", snakey.uid).gear;
  assert.deepStrictEqual(sg[0], { name: "Thermostat", every: "365", last: "2026-01-01" }, "the untouched row as stored");
  assert.deepStrictEqual(sg[1], { name: "Mister", every: 30, last: "2026-12-24" });
  console.log("test3193 ok: Edit Animal keeps every untouched value; no change writes nothing");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
