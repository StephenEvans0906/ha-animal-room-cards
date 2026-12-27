// test3430 (R9 blocker 1, findings 3, 10, 17, 19, 20, 22 C14): the Reptiles card's Edit Animal gear rows, matched as
// Corkbark's rapp.js matches them (by name, else the row saved in its place). A rename changes only the name: a ✓ logged
// under the old name becomes the new Last; kind, Every, note, brand and id are kept; no kind stays no kind; Every "2 weeks"
// or null stays. Swapping two names swaps the whole rows. Renaming onto a name already in the list is refused. A new row
// left with Kind and Every as shown has no kind, No Schedule and starts today. A row that isn't an object is kept on a save
// as shown ("No Changes"). Gear past the three shown is named in the popup and in Edit. Default scripts and use_logic.
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const base = () => [
  { name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat", brand: "Spyder", id: "g1" },
  { name: "UVB Tube", kind: "uvb", every: 182, last: "06/15/2026", note: "T5 12%" },
  { name: "Cork Hide", every: 0, last: "2026-11-01" },
];
const seed = (gear, log = []) => ({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, gear } }], "todo.reptile_log": log });
const tick = { uid: "l1", summary: "2026-12-01 · Rex · Gear · Thermostat", description: { id: "l1", animalId: "rex", type: "gear", what: "Thermostat", date: "2026-12-01", sortKey: Date.parse("2026-12-01T19:00:00Z"), ts: 1, updated: 1, v: 1 } };
(async () => {
  for (const config of [{}, { use_logic: true }]) {
    const tag = config.use_logic ? "use_logic" : "scripts";
    const run = async (gear, edits, log) => {
      const h = R.make(seed(gear, log), { config }); await h.ready();
      await h.click("[data-open='a1']"); await h.click("#editbtn");
      for (const [id, v] of Object.entries(edits)) h.set(id, v);
      await h.click("#edsave", 40);
      return { h, g: h.animal("Rex").gear };
    };
    {
      const { h, g } = await run(base(), { ed_gname_0: "Thermostat 2" }, [tick]);
      ok(/✅/.test(h.last()) && J(g[0]) === J({ ...base()[0], name: "Thermostat 2", last: "2026-12-01" }) && J(g.slice(1)) === J(base().slice(1)), `${tag}: rename after a ✓: ${h.last()} · ${J(g)}`);
      const m = h.card._model().animals.find((a) => a.id === "rex"); ok(m.gearList[0].due === "2027-05-30", `${tag}: still due from the ✓: ${J(m.gearList[0])}`);
    }
    {
      const { h, g } = await run(base(), { ed_gname_2: "Cork Bark Hide" });
      ok(J(g[2]) === J({ name: "Cork Bark Hide", every: 0, last: "2026-11-01" }), `${tag}: no kind stays no kind: ${h.last()} · ${J(g[2])}`);
    }
    {
      const { h, g } = await run(base(), { ed_gname_0: "UVB Tube", ed_gname_1: "Thermostat" });
      ok(/✅/.test(h.last()) && J(g) === J([base()[1], base()[0], base()[2]]), `${tag}: swap swaps whole rows: ${h.last()} · ${J(g)}`);
    }
    {
      const { h, g } = await run(base(), { ed_gname_0: "cork hide" });
      ok(/Cork Hide Is Already In The Gear List/.test(h.last()) && J(g) === J(base()), `${tag}: onto an existing name: ${h.last()} · ${J(g)}`);
    }
    for (const every of ["2 weeks", null]) {
      const gear = [{ name: "Mister", kind: "other", every, last: "2026-12-01", note: "Exo Terra" }];
      const { h, g } = await run(gear, { ed_gname_0: "Mister 2" });
      ok(/✅/.test(h.last()) && J(g) === J([{ ...gear[0], name: "Mister 2" }]), `${tag}: Every ${J(every)} kept on a rename: ${h.last()} · ${J(g)}`);
    }
    {
      const { h, g } = await run([], { ed_gname_0: "Cork Hide" });
      ok(J(g) === J([{ name: "Cork Hide", every: 0, last: h.today() }]), `${tag}: new row as Corkbark adds it: ${J(g)}`);
    }
    {
      const gear = ["heat mat", { name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01" }];
      const { h, g } = await run(gear, {});
      ok(h.last() === "No Changes" && J(g) === J(gear), `${tag}: a non-object row kept: ${h.last()} · ${J(g)}`);
    }
    {
      const gear = [...base(), { name: "Gear 4", every: 10 }, { name: "Gear 5" }];
      const h = R.make(seed(gear), { config }); await h.ready();
      await h.click("[data-open='a1']");
      ok(/2 more gear pieces are saved but not shown here/.test(h.modal()), `${tag}: popup names the rest`);
      await h.click("#editbtn");
      ok(/2 more gear pieces are saved but not shown here/.test(h.modal()), `${tag}: Edit names the rest`);
      ok(h.$("ed_gkind_2").value === "" && /Not Set/.test(h.$("ed_gkind_2").textContent), `${tag}: no kind shows Not Set`);
    }
  }
  console.log(fails ? `test3430: ${fails} FAILED` : "test3430: all passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
