// App step 3: the ported fish scripts (app/www/fishlogic.js) give the same results as Home Assistant's.
// test/fixtures/fishlog-ha-results.jsonl is the real script.fish_log Jinja, run in Home Assistant on
// test/fixtures/fishlog-cases.json (fixed time, America/Phoenix = HA's -07:00).
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const L = require("../app/www/fishlogic.js");
const { Store, memoryBackend } = require("../app/www/store.js");

const fx = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/fishlog-cases.json"), "utf8"));
const ha = fs.readFileSync(path.join(__dirname, "fixtures/fishlog-ha-results.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const sortObj = (x) => (Array.isArray(x) ? x.map(sortObj) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortObj(x[k])])) : x);
// the app also writes `row` on livestock entries and `base` on livestock rows (counts come from the log; AGENTS.md); the
// Home Assistant script (voice) doesn't, so those two fields are left out of the comparison, as is a tank's `fat` (when each
// setting last changed, for the sync). Everything else must match.
const noLogFields = (x) => (Array.isArray(x) ? x.map(noLogFields) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== "row" && k !== "rid" && k !== "base" && k !== "fat").map(([k, v]) => [k, noLogFields(v)])) : x);
const eq = (a, b, msg) => assert.deepStrictEqual(sortObj(noLogFields(a)), sortObj(noLogFields(b)), msg);
const item = (t, i) => ({ uid: `u${i}`, summary: t.name, status: "needs_action", description: JSON.stringify(t) });
const lists = () => ({ tanks: fx.tanks.map(item), log: [], supplies: [], deleted: [] });

// ---- fish_log parity with Home Assistant ----
assert.strictEqual(fx.cases.length, ha.length);
fx.cases.forEach((c, i) => {
  const want = ha[i];
  const { result, ops } = L.fishLog(lists(), c, { now: fx.ts });
  const tag = `case ${i} ${JSON.stringify(c)}`;
  // D9 (Stephen, 26 Dec 2026): junk is refused now on both sides (docs/playbook/ha-prompt-2026-12-27-d9-scripts.md,
  // test3172); this recording is from before, when Home Assistant took any price
  // R7 (docs/playbook/ha-prompt-2026-12-27-r7-siphon.md, test3354): a type the card doesn't have is refused on both sides now
  const D9_REFUSED = { 13: "Price Must Be 0 To 1,000,000", 15: `Type Must Be One Of: ${[...Object.keys(L.LABEL), "health"].join(", ")}` };
  if (D9_REFUSED[i]) { assert.strictEqual(result.ok, false, tag); assert.strictEqual(result.error, D9_REFUSED[i], tag); return; }
  if (!want.ok) {
    assert.strictEqual(result.ok, false, tag);
    assert.strictEqual(ops.length, 0, tag);
    const msg = want.n === 0 ? `No tank matches ${c.tank}` : `More than one tank matches ${c.tank}: ${want.names.join(", ")}`;
    assert.strictEqual(result.error, msg, tag);
    return;
  }
  assert.strictEqual(result.ok, true, tag);
  const add = ops[ops.length - 1];
  // the app saves livestock names capitalized (titleName, test118); the recorded Home Assistant results are from before that
  const w0 = want.entry && want.entry.what, gw = JSON.parse(add.description).what;
  const cap = w0 && gw !== w0 && gw === L.titleName(w0);
  const wantS = cap ? want.summary.replace(` · ${w0}`, ` · ${gw}`) : want.summary, wantE = cap ? { ...want.entry, what: gw } : want.entry;
  assert.strictEqual(result.summary, wantS, tag);
  assert.strictEqual(add.op, "add"); assert.strictEqual(add.list, "log"); assert.strictEqual(add.summary, wantS, tag);
  // fx (what the entry changed on the tank, for undo) was added after these results were recorded: test47 checks it
  { const got = JSON.parse(add.description); delete got.fx; eq(got, { ...wantE, id: `app-${fx.ts}`, source: "app" }, tag); }
  assert.strictEqual(result.id, `app-${fx.ts}`);
  const upd = ops.filter((o) => o.op === "update");
  if (want.changed) {
    assert.strictEqual(upd.length, 1, tag);
    assert.strictEqual(ops[0], upd[0], "tank is updated before the log entry is added");
    const tank = fx.tanks.find((t) => t.id === want.nt.id);
    assert.strictEqual(upd[0].uid, `u${fx.tanks.indexOf(tank)}`);
    eq(JSON.parse(upd[0].description), { ...want.nt, updated: fx.ts, v: 1 }, tag);
  } else assert.strictEqual(upd.length, 0, tag);
});

// helpers match Jinja/Python
assert.strictEqual(L.fmtG(12.5), "12.5"); assert.strictEqual(L.fmtG(1234567), "1.23457e+06"); assert.strictEqual(L.fmtG(0.00001), "1e-05"); assert.strictEqual(L.fmtG(100000), "100000"); assert.strictEqual(L.fmtG(19.999999), "20");
assert.strictEqual(L.localDate(fx.ts), "2026-12-15");

// app-only edges: default date is today (local), ids never collide, regex characters in a tank name are plain text, nulls in extra dropped
{
  const ls = lists();
  ls.tanks.push(item({ id: "q", name: "Tank (Quarantine) 10g" }, 9));
  const r1 = L.fishLog(ls, { tank: "tank (quarantine) 10g", type: "note", extra: { gone: null, kept: 0 } }, { now: fx.ts });
  assert.strictEqual(r1.result.ok, true, JSON.stringify(r1.result));
  const e1 = JSON.parse(r1.ops[0].description);
  assert.strictEqual(e1.date, "2026-12-15"); assert.strictEqual(e1.tankId, "q"); assert.ok(!("gone" in e1)); assert.strictEqual(e1.kept, 0);
  ls.log.push({ uid: "l1", summary: "x", status: "needs_action", description: JSON.stringify({ id: `app-${fx.ts}` }) });
  const r2 = L.fishLog(ls, { type: "note" }, { now: fx.ts });
  assert.strictEqual(r2.result.id, `app-${fx.ts}-2`);
  assert.strictEqual(L.fishLog(ls, { type: "note", date: "12/15/2026" }, { now: fx.ts }).result.ok, false);
}

// ---- fish_tank_update (same rules as the HA script) ----
{
  const ls = lists();
  const add = L.fishTankUpdate(ls, { tank: " Shrimp Rack 1 ", add: true, changes: { size: "10g", wcDays: 7 } }, { now: fx.ts });
  assert.deepStrictEqual(add.result, { ok: true, summary: "Added Shrimp Rack 1", id: "shrimp-rack-1" }); // the app copy also gives the new id (Z2 K1); the card finds it by exact name when a script gives none
  eq(JSON.parse(add.ops[0].description), { group: "Fish", wcDays: 7, order: 50, size: "10g", id: "shrimp-rack-1", name: "Shrimp Rack 1", updated: fx.ts, v: 1 });
  assert.strictEqual(add.ops[0].summary, "Shrimp Rack 1");
  // id already used by a tank with another name -> id gets the time (seconds) added
  ls.tanks.push(item({ id: "guppy-tub", name: "Old Tub" }, 8));
  assert.strictEqual(JSON.parse(L.fishTankUpdate(ls, { tank: "Guppy Tub", add: true }, { now: fx.ts }).ops[0].description).id, "guppy-tub-2");
  assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "Blue Dreams", add: true }).result, { ok: false, error: "Blue Dreams already exists" });
  assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "  ", add: true }).result, { ok: false, error: "Give the tank a name" });

  const up = L.fishTankUpdate(ls, { tank: "blue dreams", changes: { name: "Blue Dreams 10g", notes: "moved" } }, { now: fx.ts });
  assert.deepStrictEqual(up.result, { ok: true, summary: "Updated Blue Dreams 10g: name, notes" });
  assert.strictEqual(up.ops[0].rename, "Blue Dreams 10g"); assert.strictEqual(up.ops[0].uid, "u1");
  const m = JSON.parse(up.ops[0].description);
  assert.strictEqual(m.id, "blue-dreams"); assert.strictEqual(m.notes, "moved"); assert.strictEqual(m.livestock[0].count, 30, "fields the change doesn't mention are kept");
  assert.strictEqual(m.updated, fx.ts); assert.strictEqual(m.v, 1);
  assert.strictEqual(JSON.parse(L.fishTankUpdate(ls, { tank: "prawn-75", changes: { id: "hacked" } }).ops[0].description).id, "prawn-75", "id never changes");
  assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "75g", changes: {} }).result, { ok: false, error: "More than one tank matches 75g: Murder Bowl 75g, Axolotl 75g, Prawn 75g" });
  assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "Nope", changes: {} }).result, { ok: false, error: "No tank matches Nope" });
  assert.deepStrictEqual(L.fishTankUpdate(ls, { tank: "", changes: {} }).result, { ok: false, error: "No tank matches " });
  assert.strictEqual(L.fishTankUpdate(ls, { tank: "Axolotl 75g", changes: { archived: true } }).result.summary, "Updated Axolotl 75g: archived");
}

// ---- deletes leave a marker ----
{
  const ls = lists();
  const r = L.removeRecord(ls, "tanks", "u2", { now: fx.ts });
  assert.deepStrictEqual(r.ops[0], { op: "remove", list: "tanks", uid: "u2" });
  assert.deepStrictEqual(JSON.parse(r.ops[1].description), { id: "pluto-20l", list: "tanks", deleted: fx.ts, summary: "Pluto's 20L", v: 1 });
  assert.strictEqual(r.ops[1].summary, "pluto-20l"); assert.strictEqual(r.ops[1].list, "deleted");
  assert.strictEqual(L.removeRecord(ls, "tanks", "nope").result.ok, false);
}

// ---- running scripts against the phone Store ----
(async () => {
  const files = {};
  const store = await new Store(memoryBackend(files)).load();
  store.lists.tanks = lists().tanks; await store.saveList("tanks");
  const r = await L.runScript(store, "fish_log", { tank: "Blue Dreams", type: "sale", count: 3, price: 12.5, what: "Blue Dream Shrimp" }, { now: fx.ts });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const again = await new Store(memoryBackend(files)).load();
  assert.strictEqual(again.lists.log.length, 1);
  assert.strictEqual(again.lists.log[0].summary, "2026-12-15 · Blue Dreams · Sale · Blue Dream Shrimp · 3 · $12.50");
  assert.ok(again.lists.log[0].uid);
  assert.strictEqual(again.records("tanks").find((t) => t.data.id === "blue-dreams").data.livestock[0].count, 27, "tank count saved");

  const t = await L.runScript(store, "fish_tank_update", { tank: "Blue Dreams", changes: { name: "BD" } }, { now: fx.ts });
  assert.strictEqual(t.ok, true);
  assert.strictEqual((await new Store(memoryBackend(files)).load()).lists.tanks[1].summary, "BD");

  // a script error changes nothing
  const before = JSON.stringify(files);
  assert.deepStrictEqual(await L.runScript(store, "fish_log", { tank: "zzz", type: "note" }), { ok: false, error: "No tank matches zzz" });
  assert.strictEqual((await L.runScript(store, "fish_assistant", {})).ok, false);
  assert.strictEqual(JSON.stringify(files), before);

  // applyOps checks every change first: a bad one leaves data as it was
  await assert.rejects(store.applyOps([{ op: "add", list: "log", summary: "ok", description: "{}" }, { op: "update", list: "log", uid: "missing" }]), /not found/);
  assert.strictEqual(store.lists.log.length, 1);
  assert.strictEqual(JSON.stringify(files), before);
  // a failed save is undone in memory and reported
  const broken = new Store({ ...memoryBackend(files), async write() { throw new Error("disk full"); } });
  await broken.load();
  const br = await L.runScript(broken, "fish_log", { type: "note" }, { now: fx.ts + 5 });
  assert.deepStrictEqual(br, { ok: false, error: "Couldn't save on this phone: disk full" });
  assert.strictEqual(broken.lists.log.length, 1);
  // removing through the store leaves the marker
  const del = L.removeRecord(store.lists, "log", store.lists.log[0].uid, { now: fx.ts });
  await store.applyOps(del.ops);
  const after = await new Store(memoryBackend(files)).load();
  assert.strictEqual(after.lists.log.length, 0);
  assert.strictEqual(after.records("deleted")[0].data.list, "log");
  console.log("test35 ok");
})().catch((e) => { console.error(e); process.exit(1); });
