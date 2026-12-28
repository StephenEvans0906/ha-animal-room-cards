// R10 part C: the reptilelogic.js script copy (reptile_update / reptile_log, what voice and Home Assistant chat call)
// after R9's new caps and reference checks: what still gets through, and what R9 now refuses that the apps themselves
// write. Run: REPO=<checkout> node r10-script.js   (output OUT/out/r10-script.txt)
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r12wC");
const L = require(path.join(REPO, "app/www/reptilelogic.js"));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify; const NOW = Date.parse("2026-12-21T19:00:00Z");
const rex = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, prey: "Small Rat", gear: [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01" }, { name: "Heat Mat ", every: 0 }], bulbs: [{ id: "b1", kind: "uvb", type: "t5", installed: "2026-06-01", months: 12 }, { id: 7, kind: "heat", name: "Basking", installed: "2026-06-01" }] };
const luna = { id: "luna", name: "Luna", species: "Leopard Gecko", sex: "Female" };
const zeus = { id: "zeus", name: "Zeus", species: "Leopard Gecko", sex: "Male", archived: true };
const lists = (r = rex) => ({ "todo.reptiles": [{ uid: "u-rex", summary: "Rex", description: J(r) }, { uid: "u-luna", summary: "Luna", description: J(luna) }, { uid: "u-zeus", summary: "Zeus", description: J(zeus) }], "todo.reptile_freezer": [], "todo.reptile_log": [] });
const short = (v) => { const s = J(v); return s.length > 150 ? s.slice(0, 150) + `… (${s.length} chars)` : s; };
const up = (ch, who = "Rex", base) => { const p = L.update(lists(base), { animal: who, changes: ch }, NOW); say(`   update ${short(ch)} → ${p.result.ok ? "ok · stores " + short(Object.fromEntries(Object.keys(ch).map((k) => [k, JSON.parse(p.updates[0].description)[k]]))) : "refused: " + p.result.error}`); };
const lg = (x) => { const p = L.log(lists(), x, NOW); say(`   log ${short(x)} → ${p.result.ok ? "ok · stores " + short(JSON.parse(p.adds[0].description)) : "refused: " + p.result.error}`); };
say("== reptile_log: entries the apps write, against the new reference checks");
lg({ type: "gear", animal: "Rex", what: "Heat Mat" });           // stored name has a trailing space
lg({ type: "gear", animal: "Rex", what: "thermostat" });
lg({ type: "bulb", animal: "Rex", what: "Basking", extra: { bulb: "7" } }); // Corkbark sends txt(b.id)
lg({ type: "bulb", animal: "Rex", what: "Basking", extra: { bulb: 7 } });
lg({ type: "pair", animal: "Luna", what: "Zeus", extra: { mateId: "zeus" } }); // an archived male
lg({ type: "feed", animal: "Rex", prey: "P".repeat(81) });
lg({ type: "feed", animal: "Rex", prey: ["x".repeat(5000)] });
say("\n== reptile_log: extra values that aren't text (no cap)");
lg({ type: "feed", animal: "Rex", prey: "Mouse", extra: { foo: ["<script>x</script>".repeat(2000)] } });
lg({ type: "feed", animal: "Rex", prey: "Mouse", extra: { foo: { deep: "y".repeat(50000) } } });
lg({ type: "feed", animal: "Rex", prey: "Mouse", extra: { "bad key": 1 } });
lg({ type: "sale", animal: "Rex", what: "Rex", price: 100, extra: { ship: { carrier: "c".repeat(5000) } } });
say("\n== reptile_update: fields and row keys with no cap");
up({ foo: "F".repeat(5000) });
up({ forSale: { price: 10, note: "n".repeat(5000), platform: "p".repeat(5000) } });
up({ gear: [{ ...rex.gear[0], brand: "B".repeat(5000) }, rex.gear[1]] });
up({ gear: [{ ...rex.gear[0], foo: "<img src=x>".repeat(500) }, rex.gear[1]] });
up({ bulbs: [{ ...rex.bulbs[0], strength: "S".repeat(5000) }, rex.bulbs[1]] });
up({ careOwn: [{ k: "own_x", name: "Perch", every: 7, foo: "z".repeat(5000) }], care: { own_x: 7 } });
up({ damName: "D".repeat(5000) });
up({ archivedWhy: "W".repeat(5000) });
up({ arrival: { on: "2026-12-01", state: "offer", steps: ["s".repeat(50000)] } });
say("\n== reptile_update: a changed gear row whose old name is over 60 (name untouched)");
up({ gear: [{ name: "T".repeat(70), kind: "heat", every: 90, last: "2026-06-01" }] }, "Rex", { ...rex, gear: [{ name: "T".repeat(70), kind: "heat", every: 180, last: "2026-06-01" }] });
const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "r10-script.txt"), lines.join("\n") + "\n");
process.exit(0);
