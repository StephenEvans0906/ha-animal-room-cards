// R10 part U (2)/(3): the same gear edit in Corkbark's Edit Animal and on the Reptiles card's Edit, side by side: names
// moved round (row 1 gets a new name, row 2 takes row 1's old name), a rename onto another row's name in another case
// ("heat mat"), and a rename plus a typed Every in one row. Rex: Thermostat (heat, 30, Nov 1, note, id g-th, ✓ Dec 15),
// UVB Tube (uvb, 180, Aug 1, brand, id g-uv), Heat Mat (heat, 60, Nov 20, note, id g-hm). Prints what each stores.
//   REPO=<main> node gear-rotate.js   (output OUT/out/gear-rotate.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js"), rig = require("./card-rig.js");
const { J, P } = C, OUT = path.resolve(__dirname, "..");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const sk = (d) => Date.parse(d + "T09:00:00-07:00");
const REX = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, acquired: "2025-01-01", updated: 1, v: 1, gear: [
  { id: "g-th", name: "Thermostat", kind: "heat", every: 30, last: "2026-11-01", note: "Herpstat" },
  { id: "g-uv", name: "UVB Tube", kind: "uvb", every: 180, last: "2026-08-01", brand: "Arcadia" },
  { id: "g-hm", name: "Heat Mat", kind: "heat", every: 60, last: "2026-11-20", note: "under tub" }] };
const L = [{ uid: "l1", summary: "2026-12-15 · Rex · Gear · Thermostat", status: "needs_action", description: J({ id: "g1", animalId: "rex", type: "gear", what: "Thermostat", date: "2026-12-15", sortKey: sk("2026-12-15"), ts: sk("2026-12-15") }) }];
const EDITS = [
  ["move round: row 1 → Probe, row 2 → Thermostat", { 0: "Probe", 1: "Thermostat" }],
  ["row 1 → \"heat mat\" (row 3's name, lower case)", { 0: "heat mat" }],
  ["row 3 renamed Heat Pad and its Every typed 45", { 2: "Heat Pad" }, { 2: "45" }],
];
(async () => {
  say(`# the same gear edits in Corkbark and on the Reptiles card; ${C.REPO}`);
  for (const [label, names, evs = {}] of EDITS) {
    say(`\n## ${label}`);
    const st = { "reptileroom/animals.json": J([{ uid: "a1", summary: "Rex", status: "needs_action", description: J(REX) }]), "reptileroom/log.json": J(L), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" };
    const h = await C.boot(C.REPO, st, Date.parse("2026-12-21T12:00:00")); await h.openAnimal("Rex"); await h.click('[data-act="editanimal"]', 80);
    for (const [i, v] of Object.entries(names)) h.fill(`a_gear${i}`, v); for (const [i, v] of Object.entries(evs)) h.fill(`a_gevery${i}`, v);
    await h.click('#sheethost [data-act="save"]', 150);
    const err = ((h.$("#sheethost .err, #sheethost [role=alert]") || {}).textContent || "").trim();
    const app = P(P(C.keepStore(h)["reptileroom/animals.json"])[0].description).gear;
    say(`  Corkbark: ${J(err || h.toast())}\n    ${J(app)}`);
    let cardG = null;
    for (const cfg of [{}, { use_logic: true }]) {
      const r = rig.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: REX }], "todo.reptile_log": L.map((x) => ({ ...x })) }, { config: cfg }); await r.ready();
      await r.click("[data-open='a1']"); await r.click("#editbtn");
      for (const [i, v] of Object.entries(names)) r.set(`ed_gname_${i}`, v); for (const [i, v] of Object.entries(evs)) r.set(`ed_gevery_${i}`, v);
      const t0 = r.toasts.length; await r.click("#edsave", 150); const g = r.animal("Rex").gear;
      say(`  card (${cfg.use_logic ? "script copy" : "stand-in"}): ${J(r.toasts.slice(t0).map((x) => x.message).join(" | "))}\n    ${J(g)}`);
      cardG = cardG || g;
    }
    say(`  ${J(app) === J(cardG) ? "SAME" : "DIFF"}: Corkbark and the card store ${J(app) === J(cardG) ? "the same gear" : "different gear"}`);
    const ids = (g) => (g || []).map((x) => x && x.id).filter(Boolean); const dup = (g) => ids(g).length !== new Set(ids(g)).size;
    say(`  ids: Corkbark ${J(ids(app))}${dup(app) ? " (an id twice)" : ""} · card ${J(ids(cardG))}${dup(cardG) ? " (an id twice)" : ""}`);
  }
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "gear-rotate.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
