// R8 part S (class: saves that change what wasn't touched): Siphon's Away Dates (app/www/away.js), Edit Trip → Save with
// nothing changed, on trips in shapes the HA chat, an older build or a hand edit can leave: a trip that isn't the last
// in a tank's list, a note longer than the form's 140, a note with spaces round it, a trip with a field the app doesn't
// write, and a tanks trip saved on one tank only. Prints the toast and each tank's stored `away` before and after.
// Run: REPO=<checkout> node repro/r8s-away-nochange.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const LONG = "Grandma is looking after them; feed once a day, " + "x".repeat(150);
const CASES = {
  "first of two trips": [{ id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true }, { id: "aw-b", from: "2027-02-10", to: "2027-02-14", room: true }],
  "note over 140": [{ id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true, note: LONG }],
  "note with spaces": [{ id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true, note: "  Grandma  " }],
  "an extra field": [{ id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true, by: "ha" }],
};
(async () => {
  const out = [];
  for (const [label, away] of Object.entries(CASES)) {
    const T = [mk("u-t1", "Reef", { id: "t1", name: "Reef", group: "Fish", wcDays: 7, livestock: [], away }), mk("u-t2", "Shrimp", { id: "t2", name: "Shrimp", group: "Shrimp", wcDays: 7, livestock: [], away })];
    const h = await boot({ extra: ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"], files: { "fishroom/tanks.json": J(T) } });
    const c = h.card(), A = h.w.ARC.AWAY, doc = h.w.document;
    const before = h.recs("tanks").map((x) => J(x.d.away));
    A.open(c, { edit: "aw-a" }); await h.tick(60);
    const note = doc.getElementById("aw_note");
    const shown = { from: doc.getElementById("aw_from") && doc.getElementById("aw_from").value, to: doc.getElementById("aw_to") && doc.getElementById("aw_to").value, note: note && note.value };
    h.$("toasttext").textContent = "";
    doc.querySelector("[data-awsave]").click(); await h.tick(400);
    const after = h.recs("tanks").map((x) => J(x.d.away));
    out.push(`## ${label}`, `form shows: ${J(shown)}`, `toast: ${J(h.toast().trim())}`);
    after.forEach((a, i) => out.push(`  ${T[i].summary}: ${before[i] === a ? `unchanged ${a}` : `${before[i]} → ${a}`}`));
    h.w.close();
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
