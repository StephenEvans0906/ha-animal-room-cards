// R7 part C (2), class 4 (junk that gets through): the voice script copy app/www/reptilelogic.js (what the card and
// Corkbark write through, and the model for script.reptile_log / reptile_update after R6) with values R6 didn't try,
// then what Corkbark makes of the stored record.
// Run: REPO=<checkout> node r7-script.js   (output out/r7-script.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, sleep, act } = L;
const RL = require(path.join(L.REPO, "app/www/reptilelogic.js"));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
const strip = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => !["id", "importKey", "sortKey", "ts", "updated", "v", "source", "animalId", "name"].includes(k)));
(async () => {
  const rex = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 };
  const luna = { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 };
  const lists = () => ({ "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J(rex) }, { uid: "u-luna", summary: "Luna", description: J(luna) }], "todo.reptile_freezer": [] });
  say("== A. reptile_update (changes) with values R6 didn't try");
  const upd = [
    { price: -150 }, { price: "abc" }, { paid: -150 },
    { careSet: { mist: "2099-01-01" } }, { care: { mist: 3 }, careSet: { mist: "2099-01-01" } }, { careSet: { mist: "soon" } },
    { gear: [{ name: "UVB Tube", every: -5, last: "2099-12-01" }] }, { gear: [{ name: "Thermostat", every: "abc", last: "yesterday" }] },
    { bulbs: [{ id: "b9", kind: "uvb", type: "t5", installed: "not a date", months: 999 }] },
    { careOwn: [{ k: "own_x", name: "", every: -3 }] },
    { forSale: { since: "2099-01-01", price: "-5" } },
    { archived: "no" }, { archived: "false" }, { noFeedTracking: "false" }, { trackWeight: "no" }, { keepExact: "no" },
    { feedMode: "bogus" }, { qSince: "2026-02-30" }, { acquired: "2026-02-30" }, { acquired: "2099" }, { hatched: "13/40/2099" },
    { tgt: { foo: 999, tDay: [80, 90] } }, { name: "x".repeat(300) }, { species: "<b>Snake</b>" + "y".repeat(5000) },
  ];
  const stored = {};
  for (const ch of upd) {
    const p = RL.update(lists(), { animal: "Rex", changes: ch }, NOW);
    const after = p.updates[0] ? JSON.parse(p.updates[0].description) : null;
    if (after) stored[J(ch)] = after;
    let s = after ? J(strip(after)) : "-"; if (s.length > 260) s = s.slice(0, 260) + `… (${s.length} chars)`;
    say(`   update ${J(ch).slice(0, 120)} → ${p.result.ok ? "ok" : "refused: " + p.result.error} · stores ${s}`);
  }
  say("\n== B. reptile_log with values R6 didn't try (Luna has an 8-egg clutch c1)");
  const clutchLists = () => { const l = lists(); return l; };
  const logs = [
    { type: "clutch", animal: "Luna", count: 0 }, { type: "clutch", animal: "Luna", count: 8, extra: { good: 50, slugs: 40 } },
    { type: "candle", animal: "Luna", extra: { clutchId: "c1", good: 50 } }, { type: "hatch", animal: "Luna", count: 400, extra: { clutchId: "c1" } },
    { type: "eggloss", animal: "Luna", count: 300, extra: { clutchId: "c1" } }, { type: "candle", animal: "Luna", extra: { clutchId: "nope", good: 3 } },
    { type: "reading", animal: "Rex" }, { type: "care", animal: "Rex", extra: { care: "bogus" } }, { type: "care", animal: "Rex" },
    { type: "bulb", animal: "Rex", extra: { bulb: "nope" } }, { type: "gear", animal: "Rex" }, { type: "med", animal: "Rex", extra: { days: 7 } },
    { type: "dose", animal: "Rex", extra: { doseMl: 0.0001 } }, { type: "feed", animal: "Rex", prey: "p".repeat(3000) }, { type: "clutch", animal: "Luna", count: 8, extra: { expect: "2099-99-99", incF: 88 } },
    { type: "brum", animal: "Rex", extra: { phase: "bogus" } }, { type: "handle", animal: "Rex", extra: { minutes: -30 } }, { type: "shed", animal: "Rex", quality: "<img src=x onerror=1>" },
  ];
  const added = [];
  for (const x of logs) {
    const p = RL.log(clutchLists(), x, NOW);
    const a = p.adds[0] ? JSON.parse(p.adds[0].description) : null; if (a) added.push({ x, a, summary: p.adds[0].summary });
    let s = a ? J(strip(a)) : "-"; if (s.length > 220) s = s.slice(0, 220) + `… (${s.length} chars)`;
    say(`   log ${J(x).slice(0, 110)} → ${p.result.ok ? "ok" : "refused: " + p.result.error} · stores ${s}`);
  }
  // ---- what Corkbark makes of some of them ----
  say("\n== C. Corkbark with the stored results");
  const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
  const it = (o, uid) => item(o.name, { ...o }, uid);
  const show = async (label, rexRec, extraLog = []) => {
    const lunaClutch = [item("2026-11-25 · Luna · Clutch Laid · 8", { id: "c1", animalId: "luna", type: "clutch", count: 8, date: "2026-11-25", sortKey: sk("2026-11-25", 1), ts: 1, updated: 1, v: 1 }, "u-c1")];
    const T = await L.boot({ store: seedStore({ animals: [it(rexRec, "u-rex"), it(luna, "u-luna")], log: lunaClutch.concat(extraLog), settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
    const a = T.R.model.byId.rex, l = T.R.model.byId.luna;
    return { T, a, l };
  };
  for (const k of [J({ price: -150 }), J({ price: "abc" }), J({ care: { mist: 3 }, careSet: { mist: "2099-01-01" } }), J({ gear: [{ name: "UVB Tube", every: -5, last: "2099-12-01" }] }), J({ archived: "no" }), J({ noFeedTracking: "false" }), J({ acquired: "2099" })]) {
    const rec = stored[k]; if (!rec) { say(`   ${k}: (refused, nothing to show)`); continue; }
    const { T, a } = await show(k, rec);
    if (!a) { say(`   ${k}: Rex not in the model`); continue; }
    await act(T, "tab", { t: "animals" }); const listTxt = T.text("main").slice(0, 160);
    await act(T, "animal", { id: "rex" }); await act(T, "atab", { t: "details" });
    const det = T.text("main").replace(/^.*?Details/, "").slice(0, 260);
    await act(T, "atab", { t: "overview" });
    say(`   ${k}: archived ${a.archived} · feedMode ${a.feedMode} · status "${a.statusText}" · care ${J((a.careDue || []).map((c) => [c.k, c.due, c.late]))} · gear ${J((a.gearList || []).map((g) => [g.name, g.every, g.last, g.due]))}`);
    say(`      overview: ${T.text("main").slice(0, 300)}`);
    say(`      details: ${det}`);
  }
  // breeding counts beyond the clutch
  for (const { x, a } of added.filter((r) => ["candle", "hatch", "eggloss"].includes(r.x.type) && r.x.extra && r.x.extra.clutchId === "c1")) {
    const e = item(`2026-12-20 · Luna · ${x.type}`, { ...a, animalId: "luna", date: "2026-12-20", sortKey: sk("2026-12-20", 5), clutchId: "c1" }, "u-x");
    const { T } = await show("", rex, [e]);
    const BR = T.w.ReptileBreed, m = BR && BR.model ? null : null;
    await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: "luna" }); await act(T, "atab", { t: "overview" });
    const txt = T.text("main"); const i = txt.search(/Clutch|Breeding/);
    say(`   Luna after a scripted ${x.type} ${J(x.extra)}${x.count != null ? " count " + x.count : ""}: ${txt.slice(Math.max(0, i), i + 260)} · errors ${J(T.errors).slice(0, 200)}`);
  }
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r7-script.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r7-script.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
