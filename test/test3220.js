// D9 blocker 8 (Reptiles dashboard card): Edit Animal saved with no changes writes nothing and says "No Changes";
// saved with only Notes changed, every other stored value is kept exactly: a text Acquired ("Spring 2024", the card's
// own first version), one with a time, Quarantine Since "12/01/2026", Quarantine Days "60 days", Feeds Every text,
// gear with no kind (not made a UVB bulb) and every: null (not given 182 / 0), a freezer item since deleted, and a
// care key the card doesn't list. Records from Duet's D9 part C (oldseed.js).
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const ANIMALS = [
  ["Loki", { id: "loki", name: "Loki", species: "ball python", sex: "male", prey: "f/t small rat", feedDays: "7", price: "150", acquired: "Spring 2024", tempDay: "88-90°F warm hide", notes: "Eats every Saturday.", preyPct: ["10", "15"], freezerItem: "small_rat" }, "o-loki"],
  ["Betty", { name: "Betty", species: "Carpet Python", sex: "F", feedDays: "every 10 days", acquired: "10/15/2026", hatched: "2024", tgt: { tDay: "84-88", rhDay: ["60", "80"], tNight: [72, "76"] }, care: { mist: "2", water: "3", spot: null }, qSince: "12/01/2026", qDays: "60 days" }, "o-betty"],
  ["Kyle", { id: "kyle", name: "Kyle", species: "Veiled Chameleon", sex: "Male", feedDays: 0, preyPct: "10-15%", freezerItem: "gone_item", gear: [{ name: "UVB Bulb", kind: "uvb", every: null, last: "2026-06-01" }, { name: "Mister Filter", kind: "other", every: 90 }, { name: "Heat Lamp", kind: "heat", every: null }], tgt: { tDay: [75, 85], dayStart: "7", dayEnd: "19" }, updated: 5, v: 3 }, "o-kyle"],
  ["Snakey", { id: "gtp", name: "Snakey", species: "Green Tree Python", feedDays: "10-14", acquired: "2026-10-01", careOwn: [{ k: "own_perch", name: "perch check", every: "14" }], care: { own_perch: "14", water: 3 }, gear: [{ name: "Thermostat", every: "365", last: "2026-01-01" }], updated: 9, v: 2 }, "o-snakey"],
  ["Mystery", { id: 42, name: "Mystery", feedDays: "14", acquired: "2026-12-01T09:00:00", sex: "female" }, "o-myst"],
];
const seed = () => ({ "todo.reptiles": ANIMALS.map(([summary, d, uid]) => ({ uid, summary, description: d })), "todo.reptile_freezer": [{ uid: "of-1", summary: "Small Rat", description: { id: "small_rat", name: "small rat", grams: "40" } }] });
(async () => {
  for (const pass of ["none", "notes"]) {
    const h = R.make(seed()); await h.ready();
    for (const [name, b0, uid] of ANIMALS) {
      await h.click(`[data-open='${uid}']`); await h.click("#editbtn");
      if (pass === "notes") h.set("ed_notes", (h.$("ed_notes").value + " Checked.").trim());
      const before = h.data["todo.reptiles"].find((x) => x.uid === uid).description, n0 = h.toasts.length;
      await h.click("#edsave", 40);
      const t = h.toasts.slice(n0).map((x) => x.message).join(" | ");
      const after = JSON.parse(h.data["todo.reptiles"].find((x) => x.uid === uid).description), b = JSON.parse(before);
      if (pass === "none") {
        ok(h.data["todo.reptiles"].find((x) => x.uid === uid).description === before, `${name}: a no-change save wrote ${J(after)}`);
        ok(/No Changes/.test(t), `${name}: a no-change save says "${t}"`);
      } else {
        ok(/✅ Saved/.test(t), `${name}: a Notes save says "${t}"`);
        for (const k of new Set([...Object.keys(b), ...Object.keys(after)])) {
          if (["updated", "v", "notes"].includes(k)) continue;
          ok(J(after[k]) === J(b[k]), `${name}: a Notes save changed ${k}: ${J(b[k])} → ${J(after[k])}`);
        }
        ok(/Checked\./.test(after.notes || ""), `${name}: notes not saved`);
      }
      if (h.q("#close")) await h.click("#close"); if (h.q("#close")) await h.click("#close");
    }
  }
  // a changed Acquired in a text box is still read as a date (US dates are read; text that can't be is refused, naming the box)
  {
    const h = R.make(seed()); await h.ready();
    await h.click("[data-open='o-loki']"); await h.click("#editbtn");
    h.set("ed_acquired", "Summer"); await h.click("#edsave", 40);
    ok(/⚠️ Acquired Must Be A Date Like/.test(h.last()) && h.animal("Loki").acquired === "Spring 2024", `Loki: junk Acquired "Summer" → ${h.last()} · ${h.animal("Loki").acquired}`);
    h.set("ed_acquired", "5/1/2024"); await h.click("#edsave", 40);
    ok(h.animal("Loki").acquired === "2024-05-01", `Loki: Acquired 5/1/2024 not read (${h.animal("Loki").acquired} · ${h.last()})`);
  }
  // a new gear row typed with Kind and Every left alone is a piece with no kind and No Schedule, starting today, as Corkbark
  // saves the same typing (R9 #3, #17: no more UVB / 182-day default on row 1)
  {
    const h = R.make(seed()); await h.ready();
    await h.click("[data-open='o-myst']"); await h.click("#editbtn");
    h.set("ed_gname_0", "UVB Bulb"); await h.click("#edsave", 40);
    const g = (h.animal("Mystery").gear || [])[0] || {};
    ok(!("kind" in g) && g.every === 0 && g.last === h.today(), `new row: ${J(g)}`);
  }
  console.log(fails ? `test3220: ${fails} FAILED` : "test3220: all passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
