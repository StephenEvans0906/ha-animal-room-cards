// R6 part S (class: competing inputs). Edit Entry on a Top Off logged by the inch shows two boxes for one amount:
// Gallons and Inches Added. Typing in one doesn't clear the other, and when both are changed one silently wins.
// Prints, for each edit: the boxes before, what was typed, the toast and what was saved.
// Run: REPO=<checkout> node repro/r6s-topoff-edit.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const tank = { uid: "u-t1", summary: "Reef 20", status: "needs_action", description: J({ id: "t1", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, dimUnit: "in", wcDays: 7, started: "2026-01-01", livestock: [], updated: 1, v: 1 }) };
const entry = () => ({ uid: "u-top", summary: "2026-12-19 · Reef 20 · Top Off · 1 in (≈1.2 gal)", status: "needs_action", description: J({ id: "top", tankId: "t1", type: "topoff", date: "2026-12-19", in: 1, gal: 1.2, v: 1, updated: 1 }) });
const EDITS = [["gal only 3", { le_gal: "3" }], ["inches only 2", { le_in: "2" }], ["both: gal 3, inches 2", { le_gal: "3", le_in: "2" }], ["inches typed, then gal 5 (in the same visit)", { le_in: "4", le_gal: "5" }], ["gal 500 (tank holds 20)", { le_gal: "500" }], ["inches 99 (tank is 16 in tall)", { le_in: "99" }]];
(async () => {
  const out = [];
  for (const [label, typed] of EDITS) {
    const h = await boot({ files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J([entry()]) } });
    const c = h.card(), t = c._model().tanks[0];
    Object.assign(c._state, { open: t.uid, ttab: "log" }); await h.render();
    h.R('[data-editlog="u-top"]').click(); await h.tick(60);
    const before = h.RA(".logedit input").map((e) => `${e.id.replace(/^le_/, "")}=${J(e.value)}`).filter((x) => /^(gal|in)=/.test(x)).join(" ");
    for (const [id, v] of Object.entries(typed)) { const el = h.R("#" + id); el.value = v; el.dispatchEvent(new h.w.Event("input")); }
    const after = h.RA(".logedit input").map((e) => `${e.id.replace(/^le_/, "")}=${J(e.value)}`).filter((x) => /^(gal|in)=/.test(x)).join(" ");
    await h.tap("#lesave", 300);
    const d = h.recs("log")[0].d;
    out.push(`${label} | boxes before: ${before} | boxes after typing: ${after} | ${J(h.toast().trim())} | saved in=${J(d.in)} gal=${J(d.gal)}`);
    h.w.close();
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
