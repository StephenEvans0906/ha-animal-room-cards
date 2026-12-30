// Big fish rooms (launch performance): 1. fish_batch (Log For Several Tanks saves once) gives exactly what the same
// fish_log calls one at a time give, says which failed, and refuses a batch that would change an item it adds;
// 2. in the app, Log For Several Tanks writes the log once and draws once, and the model is built once per change of
// the data, never once per call while a list is still loading; 3. (Chromium, CPU slowed 4x) a 100-tank, 20,000-entry
// room stays inside its time budgets (test/perf/budget.js), measured against the same machine's speed.
const assert = require("assert");
const path = require("path");
const FishLogic = require("../app/www/fishlogic.js");
const { Store, memoryBackend } = require("../app/www/store.js");
const { make } = require("./perf/bigroom.js");
const J = JSON.stringify;

(async () => {
  // ---- 1. fish_batch: the same as one at a time ----
  {
    const L = make({ tanks: 8, log: 400, tests: 60, money: 40, rows: 20, plants: 10, supplies: 4 });
    const names = L.tanks.map((t) => t.summary);
    const calls = [names[0], names[1], "No Such Tank", names[2], names[3]].map((tank, i) => ({ service: "fish_log", data: i % 2 ? { type: "feed", what: "Flakes", tank } : { type: "wc", pct: 30, tank } }));
    const now = new Date("2026-12-20T10:00:00").getTime();
    // one at a time (each worked out on what the one before saved)
    let lists = { tanks: L.tanks, log: L.log, supplies: L.supplies, deleted: [] }; const one = [];
    let uid = 0;
    const apply = (ls, ops) => { const n = { ...ls }; for (const op of ops) { const a = n[op.list] = n[op.list].slice(); if (op.op === "add") a.push({ uid: `x${++uid}`, summary: op.summary, status: "needs_action", description: op.description }); else { const i = a.findIndex((x) => x.uid === op.uid); if (op.op === "remove") a.splice(i, 1); else a[i] = { ...a[i], ...(op.description != null ? { description: op.description } : {}), ...(op.rename != null ? { summary: op.rename } : {}) }; } } return n; };
    for (const c of calls) { const r = FishLogic.fishLog(lists, c.data, { now }); one.push(r.result); if (r.result.ok) lists = apply(lists, r.ops); }
    const b = FishLogic.fishBatch({ tanks: L.tanks, log: L.log, supplies: L.supplies, deleted: [] }, { calls }, { now });
    assert.strictEqual(b.result.ok, true);
    assert.deepStrictEqual(b.result.results.map((r) => r.ok), [true, true, false, true, true], "each call's own result, in order");
    assert.deepStrictEqual(b.result.results.map((r) => r.id || r.error), one.map((r) => r.id || r.error), "the same ids (and the same error) as one at a time");
    const batched = apply({ tanks: L.tanks, log: L.log, supplies: L.supplies, deleted: [] }, b.ops);
    const strip = (ls) => ({ tanks: ls.tanks.map((x) => [x.summary, x.description]), log: ls.log.map((x) => [x.summary, x.description]) });
    assert.deepStrictEqual(strip(batched), strip(lists), "the lists end up exactly as one at a time leaves them");
    assert.strictEqual(new Set(b.result.results.filter((r) => r.ok).map((r) => r.id)).size, 4, "entries made in the same millisecond get their own ids");
    // nothing that works: not ok, with the reason
    const none = FishLogic.fishBatch(lists, { calls: [{ service: "fish_log", data: { type: "wc", tank: "Nope" } }] }, { now });
    assert.strictEqual(none.result.ok, false); assert.ok(/Nope|tank/i.test(none.result.error), none.result.error); assert.strictEqual(none.ops.length, 0);
    // a tank added and stocked in one batch: the stocking changes the new tank, which at an item with no uid yet, so it's refused
    const odd = FishLogic.fishBatch(lists, { calls: [{ service: "fish_tank_update", data: { add: true, tank: "Brand New", changes: { group: "Fish" } } }, { service: "fish_log", data: { type: "added", what: "Neon Tetra", count: 5, extra: { cat: "Fish" }, tank: "Brand New" } }] }, { now });
    assert.strictEqual(odd.result.oneByOne, true, "a batch that changes what it adds is run one at a time instead"); assert.strictEqual(odd.ops.length, 0);
    assert.strictEqual(FishLogic.fishBatch(lists, { calls: [{ service: "fish_batch", data: { calls } }] }, { now }).result.ok, false, "no batch inside a batch");
    // through the Store: one save (each list written once, plus the journal), all or nothing
    const files = {}; const be = memoryBackend(files); let writes = [];
    const w0 = be.write.bind(be); be.write = async (n, t) => { writes.push(n); return w0(n, t); };
    for (const n of ["tanks", "log", "supplies", "deleted"]) files[`${n}.json`] = J(n === "deleted" ? [] : L[n]);
    const st = new Store(be); await st.load(); writes = [];
    const r = await FishLogic.runScript(st, "fish_batch", { calls });
    assert.strictEqual(r.ok, true); assert.strictEqual(st.lists.log.length, L.log.length + 4);
    assert.strictEqual(writes.filter((n) => /^log\.json/.test(n)).length, 2, `the log is saved once (its two copies), not once per tank: ${writes.join(", ")}`);
    console.log("test790 part 1 ok");
  }

  // ---- 2. the app (jsdom): Log For Several Tanks, model builds ----
  {
    const { boot } = require("./app-boot.js");
    const L = make({ tanks: 12, log: 600, tests: 80, money: 60, rows: 30, plants: 12, supplies: 6 });
    const files = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${n}.json`] = J(L[n] || []);
    const h = await boot({ files });
    const c = h.card();
    assert.ok(c._modelBuilds <= 4, `the model is built once per list arriving at most, not once per call (built ${c._modelBuilds} times)`);
    const b0 = c._modelBuilds; c._model(); c._model(); c.widgetRows(); c._render();
    assert.strictEqual(c._modelBuilds, b0, "drawing again with the same data doesn't build the model again");
    // + Log, Several Tanks, 5 tanks, Water Change
    await h.tap("#appfab"); await h.tap("#logmulti");
    for (let i = 0; i < 4; i++) await h.tap(h.R("[data-logsel][aria-checked=false]"));
    assert.strictEqual(h.RA("[data-logsel][aria-checked=true]").length, 5);
    await h.tap('[data-logkind="wc"]');
    const fs = h.w.Capacitor.Plugins.Filesystem, w0 = fs.writeFile; let wr = [];
    fs.writeFile = async (o) => { wr.push(o.path); return w0.call(fs, o); };
    let renders = 0; const r0 = c._render; c._render = function () { renders++; return r0.apply(this, arguments); };
    const before = h.list("log").length;
    await h.tap("#lmgo", 300);
    c._render = r0; fs.writeFile = w0;
    assert.strictEqual(h.list("log").length, before + 5, "5 entries logged");
    assert.ok(/Logged Water Change 30% For 5 Tanks/.test(h.toast()), h.toast());
    assert.strictEqual(wr.filter((p) => /fishroom\/log\.json/.test(p)).length, 2, `the log written once (main and spare copy): ${wr.join(", ")}`);
    assert.ok(renders <= 2, `drawn once at the end, not once per tank (${renders})`);
    console.log("test790 part 2 ok");
  }

  if (process.env.NO_BROWSER) { console.log("test790 ok"); return; }
  // ---- 3. Chromium: the big room's time budgets ----
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test790: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test790: Chromium not available, skipped the timed part"); console.log("test790 ok"); return; }
  try {
    const { check } = require("./perf/budget.js");
    const res = await check({ browser });
    console.log("test790 timings", J(res.times), "speed", res.speed);
    assert.deepStrictEqual(res.over, [], `over budget on the 4x-slowed big room:\n${res.over.join("\n")}`);
    assert.deepStrictEqual(res.errors, [], "no page errors");
  } finally { await browser.close(); }
  console.log("test790 ok");
})().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
