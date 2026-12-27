// test3277 (R6 part C 16, app/www/sitter.js, all three apps): the Pet Sitter Sheet refuses a phone with no digits in it
// ("call me"), the way the Vet contact sheet does (a phone saved that way before is left as it is), and a trip longer than
// 60 days says so in the hint instead of "60 days with the sitter … Back Sat, May 1".
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const loki = { uid: "u-loki", summary: "Loki", status: "needs_action", description: JSON.stringify({ id: "loki", name: "Loki", species: "Ball Python", group: "snake", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01" }) };
const open = async (settings) => { const T = await boot({ "reptileroom/animals.json": JSON.stringify([loki]), "reptileroom/settings.json": JSON.stringify({ pro: true, ...settings }) }); T.R.openSitter(); await sleep(300); return T; };
const set = (T, id, v) => { const e = T.w.document.getElementById(id); e.value = v; e.dispatchEvent(new T.w.Event("change", { bubbles: true })); };
(async () => {
  let T = await open({});
  set(T, "st_vp", "call me"); T.$("#stsave").click(); await sleep(150);
  assert.strictEqual(T.toast(), "⚠️ Emergency Vet Phone: Enter A Number");
  assert.ok(!(T.R.db.settings.sitter && T.R.db.settings.sitter.vet && T.R.db.settings.sitter.vet.phone), "nothing saved");
  set(T, "st_vp", "555-0100"); set(T, "st_op", "abc"); T.$("#stsave").click(); await sleep(150);
  assert.strictEqual(T.toast(), "⚠️ Your Phone: Enter A Number");
  set(T, "st_op", "555 0101"); T.$("#stsave").click(); await sleep(150);
  assert.strictEqual(T.toast(), "✅ Sitter Details Saved");
  assert.strictEqual(T.R.db.settings.sitter.vet.phone, "555-0100");
  // a phone saved before without digits isn't refused while it stays as it is
  T = await open({ sitter: { owner: { name: "Stephen", phone: "ask Sam" } } });
  set(T, "st_notes", "Door code 1234"); T.$("#stsave").click(); await sleep(150);
  assert.strictEqual(T.toast(), "✅ Sitter Details Saved");
  // a 120-day trip
  set(T, "st_from", "2026-12-28"); set(T, "st_to", "2027-05-01"); await sleep(50);
  assert.strictEqual(T.$("#stdays").textContent, "That's 124 days away: pick 60 days or less.");
  set(T, "st_to", "2027-01-03"); await sleep(50);
  assert.ok(/^6 days with the sitter/.test(T.$("#stdays").textContent), T.$("#stdays").textContent);
  console.log("test3277 ok: the Pet Sitter Sheet refuses a phone with no digits; a long trip's hint says it's too long");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
