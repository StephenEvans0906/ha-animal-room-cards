// test3199 (D9 #29): a save is never refused over a box the person didn't touch. Betty's Quarantine Days "60 days" (typed
// in Home Assistant's chat) used to stop every Edit Animal save ("Quarantine Days: Enter A Whole Number Above 0"); now a
// change to Notes saves and "60 days" stays as typed. Junk typed into that box is still refused, naming the fix.
const assert = require("assert");
const { bootOld, saveVia, rec, fields } = require("./corkbark-d9-rig.js");
(async () => {
  const T = await bootOld();
  const b = T.R.model.animals.find((a) => a.name === "Betty");
  let r = await saveVia(T, "editanimal", { id: b.id }, (t) => t.fill("a_notes", "Calm"));
  assert.strictEqual(r.err, ""); assert.strictEqual(r.toast, "✅ Saved Betty");
  assert.deepStrictEqual(fields(r.ch[0]), ["notes"]);
  assert.strictEqual(rec(T, "animals", b.uid).qDays, "60 days");
  r = await saveVia(T, "editanimal", { id: b.id }, (t) => t.fill("a_qdays", "sixty"));
  assert.strictEqual(r.err, "⚠️ Quarantine Days: Enter A Whole Number"); assert.strictEqual(r.ch.length, 0);
  r = await saveVia(T, "editanimal", { id: b.id }, (t) => t.fill("a_qdays", "90"));
  assert.strictEqual(r.err, ""); assert.strictEqual(rec(T, "animals", b.uid).qDays, 90);
  assert.deepStrictEqual(fields(r.ch[0]), ["qDays"]);
  console.log("test3199 ok: untouched boxes are never refused; a box the person changes still is");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
