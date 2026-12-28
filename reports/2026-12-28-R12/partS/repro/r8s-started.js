// R8 part S (class: two readers for one value): a tank's Started saved as text that is a month or a year, in shapes the
// HA chat or a hand edit can write ("Dec 2024", "12/2024", "2024-12", "December 2024", "Spring 2024", "2024-2025",
// "Since 2019", "Nov '24"). R7 made schedules count from the 1st of a month or a year (startApprox, `_from`); this prints,
// per shape, what each reader makes of it: the Started line (sinceTxt), the water change base (`_from` / status), the
// Edit Tank "Saved Before" note, and the Track Cycling offer (cycling.js recent(): a start that isn't a day is "new").
// Run: REPO=<checkout> node repro/r8s-started.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const SH = ["Dec 2024", "12/2024", "2024-12", "December 2024", "Spring 2024", "2024-2025", "Since 2019", "Nov '24", "2024", "late 2023", "12/26/2025"];
(async () => {
  const T = SH.map((s, i) => mk(`u-s${i}`, `T${i}`, { id: `s${i}`, name: `T${i}`, group: "Fish", wcDays: 7, livestock: [], started: s }));
  const h = await boot({ extra: ["app/www/cycling.js"], files: { "fishroom/tanks.json": J(T) } });
  const c = h.card(), sq = h.sq, out = ["started | Started line | _from | water change status | Edit Tank note | Track Cycling offered"];
  for (let i = 0; i < SH.length; i++) {
    const t = c._model().tanks.find((x) => x.uid === `u-s${i}`);
    Object.assign(c._state, { open: t.uid, ttab: "overview", editing: null, modal: null }); await h.render();
    const line = h.RA(".kv").find((r) => sq(r.firstElementChild && r.firstElementChild.textContent) === "Started");
    Object.assign(c._state, { editing: t.uid }); await h.render();
    const note = h.RA(".muted.small").map((e) => sq(e.textContent)).find((x) => /^Saved Before/.test(x)) || "";
    out.push(`${J(SH[i])} | ${line ? sq(line.lastElementChild.textContent) : "-"} | ${t._from || ""} | ${t.statusText} | ${note} | ${c._cycOn ? c._cycOn(t) : "?"}`);
    Object.assign(c._state, { editing: null, open: null }); await h.render();
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
