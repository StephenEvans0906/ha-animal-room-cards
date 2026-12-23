// Clearing the log (Phone Data: tap twice, toast, the file on the phone emptied) and keeping it out of every backup:
// the Full Backup export holds only the lists, and Android's own backup excludes files/problems.
const assert = require("assert");
const { boot, tick, read } = require("./problems-rig.js");
(async () => {
  const a = await boot();
  const { $, w } = a;
  for (const m of ["first", "second", "third"]) w.dispatchEvent(new w.ErrorEvent("error", { message: `Problem ${m}`, error: new w.Error(`Problem ${m}`) }));
  await tick(450);
  assert.strictEqual(a.log().length, 3, "saved on the phone");
  assert.strictEqual($("probcount").textContent, "3 Problems Logged On This Phone");
  // the Full Backup export never carries the log
  const card = w.document.querySelector("fish-room-card");
  const full = card._exportData("json");
  assert.ok(!/Problem (first|second|third)|problems\/log|siphon\/problems/.test(full.text), "not in the Full Backup");
  assert.deepStrictEqual(Object.keys(JSON.parse(full.text).lists).sort(), ["deleted", "log", "notes", "supplies", "tanks"]);
  // Android's backup and device transfer leave files/problems out
  for (const f of ["data_extraction_rules.xml", "backup_rules.xml"]) {
    const x = read(`app/android/app/src/main/res/xml/${f}`);
    const n = (x.match(/<exclude domain="file" path="problems" \/>/g) || []).length;
    assert.strictEqual(n, f === "backup_rules.xml" ? 1 : 2, `${f} excludes problems (${n})`);
  }
  // Clear: the first tap asks, the second clears
  $("probclear").click(); await tick();
  assert.strictEqual($("probclear").textContent, "Tap Again To Clear 3 Problems");
  assert.strictEqual(a.log().length, 3, "nothing cleared on one tap");
  $("probclear").click(); await tick(80);
  assert.strictEqual(a.toast(), "✅ Problem Log Cleared");
  assert.deepStrictEqual(JSON.parse(a.files["problems/log.json"]).entries, [], "file emptied");
  assert.strictEqual($("probcount").textContent, "No Problems Logged On This Phone");
  assert.ok($("probclear").disabled && $("probclear").textContent === "🗑️ Clear Problem Log");
  // a lone tap that isn't followed up goes back to normal
  w.dispatchEvent(new w.ErrorEvent("error", { message: "again", error: new w.Error("again") }));
  await tick();
  $("probclear").click(); await tick();
  assert.strictEqual($("probclear").textContent, "Tap Again To Clear 1 Problem");
  await tick(4200);
  assert.strictEqual($("probclear").textContent, "🗑️ Clear Problem Log");
  assert.strictEqual(a.log().length, 1, "still there");
  // the open preview follows a clear
  $("probopen").click(); await tick();
  $("probclear").click(); $("probclear").click(); await tick(80);
  assert.ok(/Problem Log: Empty/.test($("probpreview").textContent), "preview says the log is empty");
  console.log("test407 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
