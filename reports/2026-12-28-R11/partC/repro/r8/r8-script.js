// R8 part C: the script copy app/www/reptilelogic.js (model for script.reptile_log / reptile_update, and what Corkbark's own
// forms write through) after R7. A. breeding counts with todo.reptile_log passed (as Corkbark's forLogic does) and without
// (as the card's use_logic path does, cards/reptile-room-card.js:938); B. fields R7 didn't try; C. what Corkbark shows.
// Run: REPO=<checkout> node r8-script.js   (output OUT/out/r8-script.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const { item, seedStore, sleep, act } = L;
const RL = require(path.join(L.REPO, "app/www/reptilelogic.js"));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z");
const strip = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => !["id", "importKey", "sortKey", "ts", "updated", "v", "source", "animalId", "name"].includes(k)));
const cut = (s, n = 200) => (s.length > n ? s.slice(0, n) + `… (${s.length} chars)` : s);
(async () => {
  const rex = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 };
  const luna = { id: "luna", name: "Luna", species: "Leopard Gecko", sex: "Female", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 };
  const clutch = { uid: "u-c1", summary: "2026-11-25 · Luna · Clutch Laid · 8", description: J({ id: "c1", animalId: "luna", type: "clutch", count: 8, good: 6, slugs: 2, date: "2026-11-25", sortKey: 1, updated: 1, v: 1 }) };
  const lists = (withLog) => ({ "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J(rex) }, { uid: "u-luna", summary: "Luna", description: J(luna) }], "todo.reptile_freezer": [], ...(withLog ? { "todo.reptile_log": [clutch] } : {}) });
  say("== A. Breeding counts on Luna's clutch c1 (8 eggs, Good 6)");
  for (const x of [{ type: "hatch", animal: "Luna", count: 400, extra: { clutchId: "c1" } }, { type: "eggloss", animal: "Luna", count: 300, extra: { clutchId: "c1" } }, { type: "candle", animal: "Luna", extra: { clutchId: "c1", good: 50 } }, { type: "candle", animal: "Luna", extra: { clutchId: "nope", good: 3 } }, { type: "hatch", animal: "Luna", count: 2, extra: { clutchId: "c1" } }]) {
    const a = RL.log(lists(true), x, NOW), b = RL.log(lists(false), x, NOW);
    say(`   ${J(x)} → with todo.reptile_log: ${a.result.ok ? "ok" : "refused: " + a.result.error} · without (the card's call): ${b.result.ok ? "ok" : "refused: " + b.result.error}`);
  }
  say("\n== B. reptile_update fields R7 didn't try");
  const upd = [{ name: "x".repeat(3000) }, { species: "<b>Snake</b>" + "y".repeat(3000) }, { stage: "<b>x</b>" }, { group: "bogus" }, { guide: "no-such-guide" },
    { freezerItem: "gone_item" }, { gear: [{ name: "UVB Tube", kind: "bogus", every: 90 }] }, { gear: [{ name: "Thermostat", every: 30 }, { name: "thermostat", every: 90 }] },
    { bulbs: [{ id: "b1", kind: "bogus", type: "zzz", installed: "2026-06-01" }] }, { bulbs: Array.from({ length: 9 }, (_, i) => ({ id: "b" + i, kind: "uvb", type: "t5", installed: "2026-06-01" })) },
    { morph: "m".repeat(5000) }, { notes: "n".repeat(50000) }, { enclosure: "<img src=x>" }, { tgt: { tDay: [80, 90], rhDay: [0, 100] } }, { preyPct: [0.01, 99] },
    { sex: "0.0.1" }, { hatched: "Spring 2099" }, { checkup: 0 }, { checkup: 9999 }, { forSale: { price: 150, since: "2026-12-01", platform: "<b>x</b>" + "p".repeat(500) } }];
  const stored = {};
  for (const ch of upd) {
    const p = RL.update(lists(false), { animal: "Rex", changes: ch }, NOW);
    const u = p.updates[0]; const rec = u ? JSON.parse(u.description) : null; if (rec) stored[J(ch)] = { rec, summary: u.rename || "Rex" };
    say(`   update ${cut(J(ch), 110)} → ${p.result.ok ? "ok" : "refused: " + p.result.error}${rec ? ` · stores ${cut(J(strip(rec)), 220)}${u.rename ? ` · renamed to ${u.rename.length} chars` : ""}` : ""}`);
  }
  say("\n== B2. reptile_log fields R7 didn't try");
  const logs = [{ type: "note", animal: "Rex", note: "n".repeat(50000) }, { type: "feed", animal: "Rex", prey: "Mouse", extra: { dust: "bogus" } }, { type: "vet", animal: "Rex", extra: { fecal: "bogus" } },
    { type: "pair", animal: "Luna", extra: { mateId: "nobody" } }, { type: "brum", animal: "Rex", extra: { phase: "bogus" } }, { type: "move", animal: "Rex", what: "" }, { type: "dose", animal: "Rex" },
    { type: "med", animal: "Rex", what: "Baytril", extra: { days: 0 } }, { type: "bulb", animal: "Rex", extra: { bulb: "nope" } }, { type: "gear", animal: "Rex", what: "No Such Gear" }, { type: "lock", animal: "Luna" }];
  for (const x of logs) {
    const p = RL.log(lists(true), x, NOW); const a = p.adds[0] ? JSON.parse(p.adds[0].description) : null;
    say(`   log ${cut(J(x), 100)} → ${p.result.ok ? "ok" : "refused: " + p.result.error}${a ? ` · stores ${cut(J(strip(a)), 160)}` : ""}`);
  }
  say("\n== C. Corkbark with some stored results");
  for (const k of [J({ stage: "<b>x</b>" }), J({ group: "bogus" }), J({ gear: [{ name: "UVB Tube", kind: "bogus", every: 90 }] }), J({ gear: [{ name: "Thermostat", every: 30 }, { name: "thermostat", every: 90 }] }), J({ bulbs: [{ id: "b1", kind: "bogus", type: "zzz", installed: "2026-06-01" }] })]) {
    const s = stored[k]; if (!s) { say(`   ${k}: refused`); continue; }
    const T = await L.boot({ store: seedStore({ animals: [item(s.summary, s.rec, "u-rex")], log: [], settings: { pro: true } }), now: NOW });
    await act(T, "animal", { id: "rex" }); const ov = T.text("main"); await act(T, "atab", { t: "details" }); const det = T.text("main").replace(/^.*?Details/, "");
    const a = T.R.model.byId.rex;
    say(`   ${k}: overview ${J(cut(ov, 260))}\n      details ${J(cut(det, 300))} · gearList ${J((a.gearList || []).map((g) => [g.name, g.every, g.due]))} · bulbs ${J((a.bulbList || []).map((b) => [b.kind, b.label, b.state]))} · errors ${J(T.errors).slice(0, 200)}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r8-script.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
