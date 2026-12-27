// R7 findings 2, 28, 30 (test3341), Corkbark app: on a Pet Sitter trip an overdue gear row says "With The Sitter" like the
// care rows (not "26 Days Late"); UVB bulb rows lead with the due line ("Overdue 237d" / "Due In 30d"); one wording
// ("Overdue 5d", "Due In 3d", "Never Logged", "5d Ago"); gear with no schedule leads with its last date.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const J = JSON.stringify;
(async () => {
  const T = await boot({}, Date.parse("2026-12-24T15:00:00"));
  const R = T.R;
  R.db.lists.animals.push({ uid: "u-rex", summary: "Rex", status: "needs_action", description: J({ id: "rex", name: "Rex", group: "lizard", feedMode: "log", care: { mist: 3 }, careSet: { mist: "2026-12-01" },
    gear: [{ name: "Water Bowl", every: 30, last: "2026-10-28" }, { name: "Cork Hide", last: "2026-12-14" }, { name: "Basking Rock" }],
    bulbs: [{ id: "b1", kind: "uvb", type: "t5", installed: "2025-11-01", months: 12 }, { id: "b2", kind: "uvb", type: "t5", installed: "2026-01-23", months: 12 }, { id: "b3", kind: "heat", installed: "2026-12-04" }] }) });
  const show = async () => { R.refresh(); R.render(); await T.click('[data-act="tab"][data-t="animals"]'); await T.click('[data-act="animal"][data-id="rex"]'); };
  const row = (sel) => { const b = T.$(sel); return b && b.closest(".trow"); };
  const parts = (r) => ({ due: r.querySelector(".tdue") ? r.querySelector(".tdue").textContent.trim() : "", cls: r.querySelector(".tdue") ? r.querySelector(".tdue").className : "", tx: r.querySelector(".tx").textContent.trim() });
  await show();
  let g = parts(row('[data-act="gearrep"][data-g="Water Bowl"]'));
  assert.strictEqual(g.due, "Overdue 27d", J(g)); assert.ok(/\blate\b/.test(g.cls), g.cls); assert.strictEqual(g.tx, "Replaced 57d Ago · Every 30 Days");
  g = parts(row('[data-act="gearrep"][data-g="Cork Hide"]'));
  assert.deepStrictEqual([g.due, g.tx], ["Replaced 10d Ago", "No Schedule"], "no schedule: the last date is the big line");
  assert.ok(!/late|warn/.test(g.cls));
  g = parts(row('[data-act="gearrep"][data-g="Basking Rock"]'));
  assert.deepStrictEqual([g.due, g.tx], ["Never Logged", "No Schedule"]);
  const c = parts(row('[data-act="caredone"][data-care="mist"]'));
  assert.strictEqual(c.due, "Overdue 20d"); assert.strictEqual(c.tx, "Never Logged · Every 3 Days");
  // UVB bulbs: due line first
  let b = parts(row('[data-act="bulbchg"][data-b="b1"]'));
  assert.ok(/^Overdue \d+d$/.test(b.due) && /\blate\b/.test(b.cls), J(b)); assert.ok(/^Went In .+ · Replace By /.test(b.tx), b.tx);
  b = parts(row('[data-act="bulbchg"][data-b="b2"]'));
  assert.ok(/^Due In \d+d$/.test(b.due), J(b));
  b = parts(row('[data-act="bulbchg"][data-b="b3"]'));
  assert.strictEqual(b.due, "Changed 20d Ago", "a heat bulb (no schedule) leads with its last date");
  // a Pet Sitter trip: overdue gear rests with the sitter, as care does
  R.db.settings.sitter = { ...(R.db.settings.sitter || {}), from: "2026-12-22", to: "2026-12-30" };
  await show();
  g = parts(row('[data-act="gearrep"][data-g="Water Bowl"]'));
  assert.strictEqual(g.due, "With The Sitter", "an overdue gear row on a trip: " + J(g)); assert.ok(!/late/.test(g.cls), g.cls);
  assert.ok(!/Late|Overdue/.test(row('[data-act="gearrep"][data-g="Water Bowl"]').textContent));
  assert.strictEqual(parts(row('[data-act="caredone"][data-care="mist"]')).due, "With The Sitter");
  assert.strictEqual(parts(row('[data-act="bulbchg"][data-b="b1"]')).due, "With The Sitter", "an overdue UVB bulb on a trip");
  assert.ok(/^Due In \d+d$/.test(parts(row('[data-act="bulbchg"][data-b="b2"]')).due), "not due: unchanged on a trip");
  assert.ok(!/Days Late|Not Logged Yet|No Date Yet/.test(T.$("main") ? T.$("main").textContent : T.w.document.body.textContent), "one wording");
  console.log("test3341: Corkbark gear and bulbs follow Due First, on a trip too");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
