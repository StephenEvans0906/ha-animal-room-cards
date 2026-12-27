// R6 #33 (Reptiles card Sex) and the Edit Animal twins of #13 / #14 / #22: Sex is a pick list of what breeding reads (Not
// Set, Male, Female, Unknown); an older value ("0.1", "probably female") is listed as saved, with what it reads as, and is
// kept; junk can't be typed. Edit Animal saved with nothing changed on the shapes the card now reads (care "every 3 days",
// gear Last "06/01/2026", targets ["84°F", "88°F"] and "84-88", Prey % "10-15%", Feeds Every "2 weeks", Prey
// "[object Object]") says "No Changes" and writes nothing; a Notes change keeps every one of them as stored.
const R = require("./reptile-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const ANIMALS = [
  ["Rex", { id: "rex", name: "Rex", species: "Ball Python", sex: "probably female", feedDays: "2 weeks", care: { water: "every 3 days", mist: 2 }, gear: [{ name: "Thermostat", kind: "other", every: 180, last: "06/01/2026" }], tgt: { tDay: ["84°F", "88°F"], rhDay: "55-65" }, preyPct: "10-15%", prey: "[object Object]" }, "a1"],
  ["Mo", { id: "mo", name: "Mo", species: "Corn Snake", sex: "0.1", careSet: { mist: "12/01/2026" }, care: { mist: "2 days" }, tgt: { tDay: [80, 88], tNight: ["hot", "cold"] } }, "a2"],
  ["Cy", { id: "cy", name: "Cy", species: "Leopard Gecko", sex: "Male" }, "a3"],
];
(async () => {
  const h = R.make({ "todo.reptiles": ANIMALS.map(([summary, d, uid]) => ({ uid, summary, description: d })) });
  await h.ready();
  for (const pass of ["none", "notes"]) {
    for (const [name, b0, uid] of ANIMALS) {
      await h.click(`[data-open='${uid}']`); await h.click("#editbtn");
      const sx = h.$("ed_sex");
      if (pass === "none") {
        ok(sx && sx.tagName === "SELECT", `${name}: Sex is a pick list`);
        const opts = [...sx.options].map((o) => o.textContent);
        ok(J(opts.slice(0, 4)) === J(["Not Set", "Male", "Female", "Unknown"]), `${name}: choices ${J(opts)}`);
        if (name === "Rex") ok(sx.value === "probably female" && /probably female \(As Saved\)/.test(opts.join("|")), `Rex: older value listed as saved: ${J(opts)} · ${sx.value}`);
        if (name === "Mo") ok(sx.value === "0.1" && /0\.1 \(As Saved: Reads As Female\)/.test(opts.join("|")), `Mo: 0.1 reads as Female: ${J(opts)}`);
        if (name === "Cy") ok(sx.value === "Male" && opts.length === 4, `Cy: Male selected: ${J(opts)}`);
        if (name === "Rex") ok(h.$("ed_care_water").value === "3" && h.$("ed_glast_0").value === "2026-06-01" && h.$("ed_t_tDay_0").value === "84" && h.$("ed_feedDays").value === "14" && h.$("ed_pmin").value === "10" && h.$("ed_prey").value === "", `Rex: Edit shows the values read: care ${h.$("ed_care_water").value}, last ${h.$("ed_glast_0").value}, tDay ${h.$("ed_t_tDay_0").value}, feeds ${h.$("ed_feedDays").value}, prey % ${h.$("ed_pmin").value}, prey ${J(h.$("ed_prey").value)}`);
      } else h.set("ed_notes", "Checked.");
      const before = h.data["todo.reptiles"].find((x) => x.uid === uid).description, n0 = h.toasts.length;
      await h.click("#edsave", 40);
      const t = h.toasts.slice(n0).map((x) => x.message).join(" | ");
      const after = JSON.parse(h.data["todo.reptiles"].find((x) => x.uid === uid).description), b = JSON.parse(before);
      if (pass === "none") ok(h.data["todo.reptiles"].find((x) => x.uid === uid).description === before && /No Changes/.test(t), `${name}: a no-change save → "${t}" · ${J(after)}`);
      else {
        ok(/✅ Saved/.test(t), `${name}: a Notes save says "${t}"`);
        for (const k of new Set([...Object.keys(b), ...Object.keys(after)])) { if (["updated", "v", "notes"].includes(k)) continue; ok(J(after[k]) === J(b[k]), `${name}: a Notes save changed ${k}: ${J(b[k])} → ${J(after[k])}`); }
      }
      if (h.q("#close")) await h.click("#close"); if (h.q("#close")) await h.click("#close");
      h.advance(3000);
    }
  }
  // picking a choice saves it; Not Set clears; junk can't get in through the box
  await h.click("[data-open='a1']"); await h.click("#editbtn"); h.set("ed_sex", "Female"); await h.click("#edsave", 40);
  ok(h.animal("Rex").sex === "Female", `Rex: Female picked → ${h.animal("Rex").sex} · ${h.last()}`);
  if (h.q("#close")) await h.click("#close"); h.advance(3000);
  await h.click("[data-open='a3']"); await h.click("#editbtn");
  const sx = h.$("ed_sex"), o = h.w.document.createElement("option"); o.value = "Mael"; o.textContent = "Mael"; sx.appendChild(o); sx.value = "Mael";
  await h.click("#edsave", 40);
  ok(h.animal("Cy").sex === "Male" && /Sex: Pick Male, Female Or Unknown/.test(h.last()), `a forged Sex value is refused: ${h.animal("Cy").sex} · ${h.last()}`);
  console.log(fails ? `test3294: ${fails} FAILED` : "test3294: all passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
