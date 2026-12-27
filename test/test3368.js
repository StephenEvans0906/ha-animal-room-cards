// test3368 (R7 32, app/www/sitter.js, all three apps): saving the Pet Sitter Sheet with nothing typed doesn't store the
// trip dates the sheet filled in itself (tomorrow + 6 days), so no trip starts by itself; a note typed keeps the dates
// unsaved too; dates the keeper picks are stored, and saved dates stay as they are on a later save.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const loki = { uid: "u-loki", summary: "Loki", status: "needs_action", description: J({ id: "loki", name: "Loki", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01" }) };
const open = async (settings) => { const T = await boot({ "reptileroom/animals.json": J([loki]), "reptileroom/settings.json": J({ pro: true, ...settings }) }); T.R.openSitter(); await sleep(300); return T; };
const set = (T, id, v) => { const e = T.w.document.getElementById(id); e.value = v; e.dispatchEvent(new T.w.Event("change", { bubbles: true })); };
const sitter = (T) => T.R.db.settings.sitter || {};
(async () => {
  let T = await open({});
  assert.ok(T.$("#st_from").value && T.$("#st_to").value, "dates filled in");
  T.$("#stsave").click(); await sleep(150);
  assert.ok(!sitter(T).from && !sitter(T).to, `no trip stored: ${J(sitter(T))}`);
  assert.ok(!T.R.model.away, "no trip");
  set(T, "st_notes", "Door code 1234"); T.$("#stsave").click(); await sleep(150);
  assert.strictEqual(T.toast(), "✅ Sitter Details Saved");
  assert.ok(sitter(T).notes === "Door code 1234" && !sitter(T).from, J(sitter(T)));
  set(T, "st_from", "2026-12-28"); set(T, "st_to", "2027-01-03"); T.$("#stsave").click(); await sleep(150);
  assert.ok(sitter(T).from === "2026-12-28" && sitter(T).to === "2027-01-03", `picked dates stored: ${J(sitter(T))}`);
  // saved dates are shown and kept on a later save
  T = await open({ sitter: { from: "2026-12-28", to: "2027-01-03" } });
  set(T, "st_notes", "Feed Sunday"); T.$("#stsave").click(); await sleep(150);
  assert.ok(sitter(T).from === "2026-12-28" && sitter(T).to === "2027-01-03" && sitter(T).notes === "Feed Sunday", J(sitter(T)));
  console.log("test3368 ok: the Pet Sitter Sheet doesn't store the dates it filled in itself");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
