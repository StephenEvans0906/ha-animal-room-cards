// R10 part C, blocker (a) and its class: more gear renames, swaps and taken names on old-shape records, in Corkbark Edit
// Animal and on the Reptiles card (default stand-in scripts and use_logic). Every stored field of every row is diffed and
// the page's Last / due is compared. Run: REPO=<checkout> node r10-gear.js   (output OUT/out/r10-gear.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const J = JSON.stringify;
const say = (s) => { lines.push(s); console.log(s); };
const sk = (d, n) => Date.parse(d + "T12:00:00-07:00") + n;
const gearLog = (uid, what, date, n) => item(`${date} · Rex · Gear · ${what}`, { id: uid, animalId: "rex", type: "gear", what, date, sortKey: sk(date, n), ts: 100 + n, updated: 1, v: 1 }, uid);
const rexOf = (gear) => ({ id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", gear, updated: 1, v: 1 });
const gdiff = (a, b) => {
  const out = []; const n = Math.max((a || []).length, (b || []).length);
  for (let i = 0; i < n; i++) {
    const x = (a || [])[i], y = (b || [])[i];
    if (x === undefined) { out.push(`row ${i} added ${J(y)}`); continue; }
    if (y === undefined) { out.push(`row ${i} removed ${J(x)}`); continue; }
    if (typeof x !== "object" || typeof y !== "object" || !x || !y) { if (J(x) !== J(y)) out.push(`row ${i} ${J(x)} → ${J(y)}`); continue; }
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (J(x[k]) !== J(y[k])) out.push(`row ${i}.${k} ${J(x[k])} → ${J(y[k])}`);
  }
  return out;
};
const pageRow = (g) => (g ? `${g.name} · last ${g.last || "-"} · due ${g.due || "-"} · ${g.act}` : "(none)");
const base = () => [
  { name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat", brand: "Spyder", id: "g1" },
  { name: "UVB Tube", kind: "uvb", every: 182, last: "06/15/2026", note: "T5 12%" },
  { name: "Cork Hide", every: 0, last: "2026-11-01" },
];
const five = () => base().concat([{ name: "Heat Mat", kind: "heat", every: 365, last: "2026-03-01", id: "g4" }, { name: "Mister", kind: "other", every: 30, last: "2026-12-10" }]);
const cases = [
  ["rotate three names (1→UVB Tube, 2→Cork Hide, 3→Thermostat)", base(), { 0: { name: "UVB Tube" }, 1: { name: "Cork Hide" }, 2: { name: "Thermostat" } }, []],
  ["row 1 → Thermostat 2 and row 3 (Cork Hide) → Thermostat in one save", base(), { 0: { name: "Thermostat 2" }, 2: { name: "Thermostat" } }, []],
  ["row 1 renamed onto row 4's name (Heat Mat, past the three shown)", five(), { 0: { name: "Heat Mat" } }, []],
  ["row 1 → \"uvb tube\" (row 2's name in other capitals)", base(), { 0: { name: "uvb tube" } }, []],
  ["row 1 → \"Thérmostat\" (same name, an accent)", base(), { 0: { name: "Thérmostat" } }, []],
  ["row 1 → Thermostat 2, ✓ logged Dec 1 as \"thermostat\" (lower case)", base(), { 0: { name: "Thermostat 2" } }, [gearLog("lg1", "thermostat", "2026-12-01", 1)]],
  ["row 1 → Thermostat 2, ✓ logged May 1 (before the stored Last Jun 1)", base(), { 0: { name: "Thermostat 2" } }, [gearLog("lg1", "Thermostat", "2026-05-01", 1)]],
  ["row 2 (Last \"06/15/2026\") → Arcadia, ✓ logged Dec 1", base(), { 1: { name: "Arcadia" } }, [gearLog("lg1", "UVB Tube", "2026-12-01", 1)]],
  ["two stored rows named Thermostat (rows 1 and 4): change row 1 Every to 90", [base()[0], base()[1], base()[2], { name: "Thermostat", kind: "heat", every: 90, last: "2026-01-01" }], { 0: { every: "90" } }, []],
  ["stored kind \"bogus\": rename", [{ name: "Fogger", kind: "bogus", every: 30, last: "2026-12-01" }], { 0: { name: "Fogger 2" } }, []],
  ["stored row with no name {every 30, last}: type a name into it", [{ name: "", every: 30, last: "2026-12-01", note: "old" }], { 0: { name: "Fogger" } }, []],
  ["stored row 1 is text \"heat mat\": type \"Heat Mat\" into row 1", ["heat mat", base()[0]], { 0: { name: "Heat Mat" } }, []],
  ["row 1 renamed to a 61-character name", base(), { 0: { name: "T".repeat(61) } }, []],
  ["row 1 → \"Thermostat  2\" (two spaces)", base(), { 0: { name: "Thermostat  2" } }, []],
];
(async () => {
  say("== Corkbark Edit Animal");
  for (const [label, gear, edits, log] of cases) {
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rexOf(gear), "u-rex")], log, settings: { pro: true } }) });
    const before = T.R.model.byId.rex.gearList.map(pageRow);
    await act(T, "editanimal", { id: "rex" }, 100);
    for (const [i, e] of Object.entries(edits)) { if (e.name != null) T.fill(`a_gear${i}`, e.name); if (e.every != null) T.fill(`a_gevery${i}`, e.every); }
    const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals");
    const after = T.R.model.byId.rex.gearList.map(pageRow);
    say(`Corkbark ${label} :: toast ${J(T.toast())} · error ${J(sherr(T))} · changes ${ch[0] ? J(gdiff(ch[0].before.gear, ch[0].after.gear)) : "nothing written"}`);
    say(`       page before ${J(before)}`); say(`       page after  ${J(after)}`);
  }
  for (const cfg of [{}, { use_logic: true }]) {
    const tag = cfg.use_logic ? "use_logic" : "default";
    say(`== Reptiles card (${tag})`);
    for (const [label, gear, edits, log] of cases) {
      const logs = log.map((it) => ({ uid: it.uid, summary: it.summary, description: JSON.parse(it.description) }));
      const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rexOf(gear) }], "todo.reptile_log": logs }, { config: cfg }); await h.ready();
      const model = () => (h.card._model().animals.find((a) => a.id === "rex") || {}).gearList || [];
      const before = model().map(pageRow);
      await h.click("[data-open='a1']"); await h.click("#editbtn");
      for (const [i, e] of Object.entries(edits)) { if (e.name != null) h.set(`ed_gname_${i}`, e.name); if (e.every != null) h.set(`ed_gevery_${i}`, e.every); }
      const g0 = h.animal("Rex").gear; const n0 = h.toasts.length; await h.click("#edsave", 80);
      const g1 = h.animal("Rex").gear; const after = model().map(pageRow);
      say(`Card ${tag} ${label} :: toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · changes ${J(gdiff(g0, g1))}`);
      say(`       page before ${J(before)}`); say(`       page after  ${J(after)}`);
    }
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r10-gear.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
