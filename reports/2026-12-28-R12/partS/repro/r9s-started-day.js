// R9 part S (two readers for one value): Started saved as a day without a year ("Dec 15", "Mar 24") or with a two-digit year,
// read by the card's startApprox (cards/animal-room-cards.js, R8: "Nov '24" is Nov 2024). The tank page's Saved Before note
// and the date schedules count from. Run: REPO=<checkout> node repro/r9s-started-day.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { rig, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
const V = ["Dec 15", "Mar 24", "Dec 05", "Nov '24", "Dec 2024", "12/15"];
(async () => {
  const { h, c, rec } = await rig({ "fishroom/tanks.json": J(V.map((v, i) => tank(`u-s${i}`, `T${i}`, { started: v }))) });
  const out = [];
  for (let i = 0; i < V.length; i++) {
    const t = c()._model().tanks.find((x) => x.uid === `u-s${i}`);
    Object.assign(c()._state, { open: `u-s${i}`, editing: `u-s${i}`, modal: null }); await h.render();
    const note = h.RA(".muted, .small").map((x) => h.sq(x.textContent)).find((x) => /Saved Before/.test(x)) || "";
    out.push(`${J(V[i])} → counts from ${J(t._from || "")} | ${note}`);
  }
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
