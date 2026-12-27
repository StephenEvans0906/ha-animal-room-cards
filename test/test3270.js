// test3270 (R6 release blocker 1): the breeding Edit sheets (Paired, Lock, Clutch, Candled, Egg Loss, Hatched) saved with
// nothing changed write nothing and say "No Changes", ISO-dated or not; an old "10/05/2026" shows read in the date box.
// One change writes only that field: the stored date ("11/30/2026"), Incubator "88°F", "perlite" and Lock "rex" stay as
// they are, and an untouched "88°F" is never refused.
const assert = require("assert");
const { saveVia, fields, rec, bootR6, LOG } = require("./corkbark-r6-rig.js");
(async () => {
  const T = await bootR6();
  for (const it of LOG()) {
    const r = await saveVia(T, "editlog", { uid: it.uid });
    assert.strictEqual(r.err, "", `${it.summary}: no refusal (${r.err})`);
    assert.strictEqual(r.toast, "No Changes", it.summary);
    assert.deepStrictEqual(r.ch, [], `${it.summary}: nothing written`);
  }
  // the old date shows read, as Edit Entry does
  await saveVia(T, "editlog", { uid: "u-p3" }, (t) => { assert.strictEqual(t.$("#b_date").value, "2026-10-05"); });
  // the HA-chat clutch: a note typed keeps the date, the incubator text and the method as stored
  let r = await saveVia(T, "editlog", { uid: "u-c2" }, (t) => t.fill("b_note", "In the hovabator"));
  assert.strictEqual(r.err, "", r.err); assert.ok(/^✅ Saved/.test(r.toast), r.toast);
  assert.deepStrictEqual(fields(r.ch[0]), ["note"], `only the note (${fields(r.ch[0])})`);
  let c2 = rec(T, "log", "u-c2");
  assert.deepStrictEqual([c2.date, c2.incF, c2.incRh, c2.method, c2.count], ["11/30/2026", "88°F", "90%", "perlite", "8"]);
  // typing a number into Incubator Temp writes that box only
  r = await saveVia(T, "editlog", { uid: "u-c2" }, (t) => t.fill("b_incf", "86"));
  assert.deepStrictEqual(fields(r.ch[0]), ["incF"]); c2 = rec(T, "log", "u-c2");
  assert.strictEqual(c2.incF, 86); assert.strictEqual(c2.date, "11/30/2026");
  // Lock "rex" typed: a note keeps the name as typed
  r = await saveVia(T, "editlog", { uid: "u-p2" }, (t) => t.fill("b_note", "Long one"));
  assert.deepStrictEqual(fields(r.ch[0]), ["note"]); assert.strictEqual(rec(T, "log", "u-p2").what, "rex");
  // the "12/06/2026" candling: a changed date moves it; a bad one is still refused
  r = await saveVia(T, "editlog", { uid: "u-cd2" }, (t) => t.fill("b_date", "2026-12-07"));
  assert.deepStrictEqual(fields(r.ch[0]).sort(), ["date", "sortKey"]); assert.strictEqual(rec(T, "log", "u-cd2").date, "2026-12-07");
  r = await saveVia(T, "editlog", { uid: "u-cd2" }, (t) => t.fill("b_date", "2026-11-01"));
  assert.ok(/Can't Be Before The Clutch Was Laid/.test(r.err), r.err);
  // a Kind pick redrawn keeps what the sheet first showed: pairing switched to Lock and back is no change
  r = await saveVia(T, "editlog", { uid: "u-p3" }, async (t) => { await t.click('[data-act="brpk"][data-v="lock"]'); await t.click('[data-act="brpk"][data-v="pair"]'); });
  assert.strictEqual(r.toast, "No Changes"); assert.deepStrictEqual(r.ch, []);
  console.log("test3270 ok: breeding Edit sheets keep every untouched value; no change writes nothing");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
