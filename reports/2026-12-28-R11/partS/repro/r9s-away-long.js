// R9 part S (junk that gets through): a Whole Room trip three years long and two trips with one id, as fish_tank_update's
// JS copy now stores them from the Home Assistant chat (r9s-voice-r9.js, "trip 3 years long" / "two trips, same id"; the
// app's own Away Dates form allows 120 days and one trip per id: app/www/away.js:33). What the tank page and Today show.
// Run: REPO=<checkout> node repro/r9s-away-long.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
(async () => {
  const out = [];
  for (const [label, away, last] of [["3-year trip Dec 1 2026 - Dec 1 2029", [{ id: "aw-1", from: "2026-12-01", to: "2029-12-01", room: true }]],
    ["two trips with id aw-1: Dec 1-3 and Dec 18-27", [{ id: "aw-1", from: "2026-12-01", to: "2026-12-03", room: true }, { id: "aw-1", from: "2026-12-18", to: "2026-12-27", room: true }]],
    ["an ordinary trip Dec 18-27, the piece due Dec 22 (during the trip)", [{ id: "aw-1", from: "2026-12-18", to: "2026-12-27", room: true }], "2026-12-15"]]) {
    const tank = mk("u-t1", "Planted", { id: "t1", name: "Planted", group: "Fish", wcDays: 7, started: "2026-11-01", livestock: [], equipmentList: [{ name: "Old HOB", kind: "hob", every: 7, last: last || "2026-11-01" }], away });
    const h = await boot({ extra: ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js"], files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": "[]" } });
    const c = h.card();
    Object.assign(c._state, { open: "u-t1", ttab: "overview", modal: null }); await h.render();
    const row = h.RA(".kv.gear").map((r) => h.sq(r.textContent).replace(/✓ \w+/g, "") + ` [${(r.querySelector(".duebig") || {}).className}]`).join(" / ");
    out.push(`${label} (today Dec 20): Old HOB row: ${row} | trips the app reads: ${J((c._model().awayAll || []).map((x) => [x.id, x.from, x.to]))}`);
    h.w.close();
  }
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
