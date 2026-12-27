// D9 #32 (Leaflitter): Add Species refuses a Rough Count with no number ("abc", "75g", "½", "🐛", "12/26"), as Edit Bin and
// Count Update do, and still takes "20-30", "about 40" and "1.5k"; an old schedule "14 days" is read as every 14 days; an old
// text target "70-80" and a care card's "72-80°F is ideal" give the room check its range. From Duet's d9L-fields.js and
// d9L-old.js.
const { app, tick, check, done } = require("./d9leaf.js");
(async () => {
  const a = await app({ freeColonies: 100 });
  const base = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: [], supplies: [] };
  for (const v of ["abc", "75g", "½", "🐛", "12/26"]) {
    await a.seed(base); await a.closeAll(); await a.click("#addbtn", 100); a.put("newname", "Rubber Ducky"); a.put("newcount", v); await a.click(a.doc("addgo"), 300);
    check(/⚠️ Rough Count Must Be A Number, A Range Like 20-30, Or 1\.5k/.test(a.toast()) && !a.bin("Rubber Ducky"), `Rough Count ${JSON.stringify(v)}: ${a.toast()}`);
  }
  for (const v of ["20-30", "about 40", "1.5k"]) {
    await a.seed(base); await a.closeAll(); await a.click("#addbtn", 100); a.put("newname", "Rubber Ducky"); a.put("newcount", v); await a.click(a.doc("addgo"), 400);
    check(!!a.bin("Rubber Ducky"), `Rough Count ${JSON.stringify(v)} is taken (${a.toast()})`);
  }
  // old text schedules and targets
  await a.seed({ tanks: [
    { summary: "Every Text", d: { id: "o16", added: "2026-12-01", count: 30, last_care: "2026-12-23", protein: "2026-12-05", calcium: "2026-12-20", every: { mist: "3", protein: "21 days", calcium: null, topup: "" } } },
    { summary: "Tgt Text", d: { id: "o19", added: "2026-12-01", count: 30, tgt: { t: "70-80" } } },
    { summary: "Care Text", d: { id: "o20", added: "2026-12-01", count: 30, care: { name: "Porcellio laevis", temperature: "72-80°F is ideal; a 72-78°F room is fine." } } },
    { summary: "Junk Tgt", d: { id: "o21", added: "2026-12-01", count: 30, tgt: { t: "warm" } } },
  ] });
  await a.closeAll(); await a.tab("colonies");
  const tile = (a.$$("[data-open]").find((x) => x.dataset.open === "Every Text") || {}).textContent.replace(/\s+/g, " ");
  check(!/Protein Overdue/.test(tile), `protein "21 days" is read as every 21 days (fed Dec 5: due Dec 26, not overdue as the 14-day default would be): ${tile}`);
  const R = a.w.IsoRoom, bins = a.card._model().bins;
  const v = R && R.verdict ? R.verdict(bins, 90) : null;
  check(v && v.ranged === 2 && v.warm.map((x) => x.name).sort().join() === "Care Text,Tgt Text", `the room check reads "70-80" and "72-80°F": ${JSON.stringify(v)}`);
  done("test3229");
})().catch((e) => { console.error(e); process.exit(1); });
