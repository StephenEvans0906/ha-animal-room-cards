// R8 part S: Due First rows while the tank is on an Away Dates trip (Siphon's Pet Sitter trips, app/www/away.js).
// AGENTS.md rule 10: "On a Pet Sitter trip a due row says "With The Sitter" (not colored), as the tile and Today do."
// One tank on a trip Dec 18 - Dec 27 (today Dec 20), with a piece overdue since before the trip, one due on a trip day,
// one fine, a dose overdue since before the trip and one due during it; plus a Whole Room trip for Room Equipment.
// Prints each Due First row (big line [class] / small line), the tank's banners, the tile, and Today's rows.
// Run: REPO=<checkout> node repro/r8s-duefirst-away.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r10wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
(async () => {
  const trip = { id: "aw-1", from: "2026-12-18", to: "2026-12-27", room: true };
  const eq = [
    { name: "Old HOB", kind: "hob", every: 7, last: "2026-12-01" },     // due Dec 8: 10 days late before the trip
    { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-19" },  // due Dec 19: a trip day
    { name: "Canister", kind: "canister", every: 30, last: "2026-12-10" }, // due Jan 9
  ];
  const doses = [{ what: "Potassium", amount: 1, unit: "mL", every: 7 }, { what: "Easy Green", amount: 2, unit: "mL", every: 7 }];
  const tank = mk("u-t1", "Planted", { id: "t1", name: "Planted", group: "Fish", wcDays: 7, started: "2026-11-01", livestock: [], equipmentList: eq, doses, away: [trip] });
  const L = (id, d) => mk(id, "x", { id, tankId: "t1", sortKey: Date.parse(d.date), ...d });
  const log = [L("l1", { type: "wc", date: "2026-12-17", pct: 30 }), L("l2", { type: "dose", date: "2026-12-01", what: "Potassium", amount: 1, unit: "mL" }), L("l3", { type: "dose", date: "2026-12-12", what: "Easy Green", amount: 2, unit: "mL" })];
  const sup = [mk("u-rg1", "RO Filter", { kind: "gear", gk: "rodi", every: 3, everyU: "mo", last: "2026-09-01", act: "Replaced" }), mk("u-rg3", "UV Bulb", { kind: "gear", gk: "uv", every: 30, everyU: "d", last: "2026-11-19" })];
  const h = await boot({ extra: ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"], files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(log), "fishroom/supplies.json": J(sup) } });
  const c = h.card(), sq = h.sq, out = ["# Siphon app, Dec 20, on a Whole Room trip Dec 18 - Dec 27"];
  const t = c._model().tanks[0];
  out.push(`tank awayNow=${J(t.awayNow && t.awayNow.id)} status=${t.status} "${t.statusText}"`);
  Object.assign(c._state, { open: "u-t1", ttab: "overview", modal: null }); await h.render();
  out.push("", "## Equipment / Regular Doses rows");
  for (const row of h.RA(".kv").filter((r) => r.querySelector(".duebig"))) {
    const big = row.querySelector(".duebig"), small = big.nextElementSibling && big.nextElementSibling.nextElementSibling;
    out.push(`${sq(row.firstElementChild.textContent)} | ${sq(big.textContent)} [${big.className.replace("duebig", "").trim() || "plain"}] | ${small ? sq(small.textContent) : ""}`);
  }
  out.push("", "## Banners on the tank page", ...h.RA(".banner, .alert").map((e) => sq(e.textContent)).filter(Boolean));
  out.push("", "## Model", ...t.gear.map((g) => `${g.name}: next=${g.next} left=${g.left} late=${g.late} due=${g.due}`), ...t.doseAll.map((d) => `dose ${d.what}: next=${d.next} left=${d.left}`));
  Object.assign(c._state, { open: null, modal: null }); await h.render();
  const rows = c.widgetRows(undefined, { kit: true }) || [];
  out.push("", "## Today rows", ...rows.map((r) => `${r.kind} | ${r.title} | ${r.sub} | late=${r.late} ${r.lateText || ""}`));
  const box = h.w.document.createElement("div"); box.innerHTML = c._rgHtml();
  out.push("", "## Room Equipment rows");
  for (const r of box.querySelectorAll(".rgrow")) { const b = r.querySelector(".duebig"); out.push(`${sq(r.querySelector("b").textContent)} | ${sq(b.textContent)} [${b.className.replace("duebig", "").trim() || "plain"}] | ${sq(b.nextElementSibling.nextElementSibling.textContent)}`); }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
