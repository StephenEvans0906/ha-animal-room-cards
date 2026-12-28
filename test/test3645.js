// test3645 (R10 backlog 12): changing only Every on a gear piece whose older name is over 60 characters saves, in the
// script copy (reptilelogic.js, used by Corkbark and the card's use_logic mode) and through Corkbark's Edit Animal; the
// name stays exactly as stored. A name typed now is still held to 60.
const assert = require("assert");
const path = require("path");
const L = require(path.join(__dirname, "../app/www/reptilelogic.js"));
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const LONG = "Arcadia T5 HO 12% Desert UVB Tube In The Reflector Above The Basking Branch"; // 76
assert.ok(LONG.length > 60);
const rex = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, gear: [{ name: LONG, kind: "other", every: 180, last: "2026-06-01" }] };
const lists = () => ({ "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J(rex) }], "todo.reptile_freezer": [], "todo.reptile_log": [] });
const NOW = Date.parse("2026-12-21T19:00:00Z");
const up = (ch) => L.update(lists(), { animal: "Rex", changes: ch }, NOW);
let p = up({ gear: [{ ...rex.gear[0], every: 365 }] });
assert.ok(p.result.ok, J(p.result));
const g = JSON.parse(p.updates[0].description).gear[0];
assert.ok(g.every === 365 && g.name === LONG, J(g));
p = up({ gear: [{ ...rex.gear[0], name: LONG + " New" }] });
assert.ok(!p.result.ok && /Name/.test(p.result.error), `a new long name is refused: ${J(p.result)}`);
(async () => {
  const T = await boot({ "reptileroom/animals.json": J([{ uid: "u-rex", summary: "Rex", status: "needs_action", description: J({ ...rex, acquired: "2025-01-01", added: "2025-01-01", v: 1, updated: 1 }) }]), "reptileroom/settings.json": J({ pro: true }) });
  T.R.ui.animal = "rex"; T.R.render(); await sleep(20);
  await T.click('[data-act="editanimal"]'); await sleep(30);
  assert.strictEqual(T.$("#a_gear0").value, LONG);
  T.fill("a_gevery0", "365");
  T.$('#sheethost [data-act="save"]').click(); await sleep(120);
  const err = T.$("#sherr"); assert.ok(!err || err.classList.contains("hidden") || !err.textContent, `refused: ${err && err.textContent}`);
  assert.ok(/^✅/.test(T.toast()), T.toast());
  const a = JSON.parse(JSON.parse(T.dump()["reptileroom/animals.json"])[0].description);
  assert.ok(a.gear[0].every === 365 && a.gear[0].name === LONG, J(a.gear));
  console.log("test3645 ok: an Every-only change on a long older gear name saves");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
