// R9 part U (3), two readers: a gear piece whose newest ✓ was logged after its stored Last, renamed in place on the
// Reptiles card and in Corkbark. Both pages read the piece's Last as the newer of the two (the ✓ under its name);
// after the rename the ✓ no longer matches the new name. Corkbark saves the ✓'s date as the new Last (R8); the card?
//   REPO=<main> node cork-card-rename-last.js     (output OUT/out/cork-card-rename-last.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js"), rig = require("./card-rig.js");
const { J, P } = C, OUT = path.resolve(__dirname, ".."), sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const out = []; const say = (s) => { out.push(s); console.log(s); };
const sk = (d) => Date.parse(d + "T09:00:00-07:00");
const A = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, gear: [{ name: "Thermostat", kind: "heat", every: 30, last: "2026-11-01", note: "Herpstat" }, { name: "Hide", every: 0, last: "2026-10-01" }] };
const L = [{ uid: "l1", summary: "2026-12-15 · Rex · Gear · Thermostat", status: "needs_action", description: J({ id: "g1", animalId: "rex", type: "gear", what: "Thermostat", date: "2026-12-15", sortKey: sk("2026-12-15"), ts: sk("2026-12-15") }) }];
const row = (r, nm) => { const a = r.card._model().animals.find((x) => x.name === "Rex"); const d = r.w.document.createElement("div"); d.innerHTML = r.card._careHtml(a); const k = [...d.querySelectorAll(".kv.care")].find((x) => x.textContent.includes(nm)); return k ? sq(k.textContent) : "(no row)"; };
(async () => {
  say(`# gear renamed in place after a ✓ newer than its stored Last; ${C.REPO}`);
  for (const cfg of [{}, { use_logic: true }]) {
    const r = rig.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: A }], "todo.reptile_log": L.map((x) => ({ ...x })) }, { config: cfg }); await r.ready();
    say(`card before: ${row(r, "Thermostat")}`);
    await r.click("[data-open='a1']"); await r.click("#editbtn"); say(`card Edit: Last box shows ${J(r.$("ed_glast_0").value)}`);
    r.set("ed_gname_0", "Thermostat Probe"); const t0 = r.toasts.length; await r.click("#edsave", 120);
    say(`card (${cfg.use_logic ? "script copy" : "stand-in"}) rename → "Thermostat Probe": ${J(r.toasts.slice(t0).map((x) => x.message).join(" | "))} · stored ${J(r.animal("Rex").gear[0])} · row now: ${row(r, "Thermostat Probe")}`);
  }
  const st = { "reptileroom/animals.json": J([{ uid: "a1", summary: "Rex", status: "needs_action", description: J(A) }]), "reptileroom/log.json": J(L), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" };
  const h = await C.boot(C.REPO, st, Date.parse("2026-12-21T12:00:00")); await h.openAnimal("Rex");
  const rowA = () => sq((h.$$(".trow").find((x) => /Thermostat/.test(x.textContent)) || {}).textContent);
  say(`Corkbark before: ${rowA()}`);
  await h.click('[data-act="editanimal"]', 80); h.fill("a_gear0", "Thermostat Probe"); await h.click('#sheethost [data-act="save"]', 150);
  await h.openAnimal("Rex"); say(`Corkbark rename → "Thermostat Probe": ${J(h.toast())} · stored ${J(P(P(C.keepStore(h)["reptileroom/animals.json"])[0].description).gear[0])} · row now: ${rowA()}`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "cork-card-rename-last.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
