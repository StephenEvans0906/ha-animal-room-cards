// test3382 (R8 findings 4, 14, 22, sweep): the Reptiles card. Edit Animal keeps gear past the third piece (a no-change save
// says "No Changes"; a Notes save writes only notes); a piece renamed in place keeps its note and last date; a gear piece
// with no kind says "Replaced" as Corkbark does. Day Temps typed in Celsius ("28-30°C") are read as °F (82-86), with the
// script copy (use_logic) as well as without.
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const gear = [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }, { name: "Gear 2", every: 30, last: "2026-12-01" }, { name: "Gear 3", kind: "other", every: 90, last: "2026-12-01" }, { name: "Gear 4", every: 10 }, { name: "Gear 5" }];
const seed = () => ({ "todo.reptiles": [{ uid: "o-rex", summary: "Rex", description: { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, notes: "calm", gear } }, { uid: "o-cel", summary: "Cel", description: { id: "cel", name: "Cel", species: "Leopard Gecko", feedDays: 7, tempDay: "28-30°C", tempNight: "26-32" } }] });
(async () => {
  for (const config of [{}, { use_logic: true }]) {
    const tag = config.use_logic ? "use_logic" : "scripts";
    {
      const h = R.make(seed(), { config }); await h.ready();
      await h.click("[data-open='o-rex']");
      ok(/Replaced (\d+ Days|\d+ Weeks|\d+ Months) Ago/.test(h.q(".modal") ? h.q(".modal").textContent : "") , `${tag}: no-kind gear says Replaced`);
      await h.click("#editbtn"); await h.click("#edsave", 40);
      ok(h.last() === "No Changes" && J(h.animal("Rex").gear) === J(gear), `${tag}: no change: ${h.last()} · ${J(h.animal("Rex").gear)}`);
    }
    {
      const h = R.make(seed(), { config }); await h.ready();
      await h.click("[data-open='o-rex']"); await h.click("#editbtn");
      h.set("ed_notes", "calm, eats well"); await h.click("#edsave", 40);
      ok(/✅/.test(h.last()) && J(h.animal("Rex").gear) === J(gear) && h.animal("Rex").notes === "calm, eats well", `${tag}: notes only: ${h.last()} · ${J(h.animal("Rex").gear)}`);
    }
    {
      const h = R.make(seed(), { config }); await h.ready();
      await h.click("[data-open='o-rex']"); await h.click("#editbtn");
      h.set("ed_gname_0", "Thermostat 2"); await h.click("#edsave", 40);
      const g = h.animal("Rex").gear || [];
      ok(J(g[0]) === J({ ...gear[0], name: "Thermostat 2" }) && g.length === 5, `${tag}: rename in place: ${h.last()} · ${J(g)}`);
    }
    {
      const h = R.make(seed(), { config }); await h.ready();
      await h.click("[data-open='o-cel']");
      const t = h.q(".modal") ? h.q(".modal").textContent : "";
      ok(/82–86°F/.test(t) && /79–90°F/.test(t) && !/28–30°F/.test(t), `${tag}: Celsius Day / Night Temps read as °F: ${t.slice(0, 600)}`);
    }
  }
  console.log(fails ? `test3382: ${fails} FAILED` : "test3382: all passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
