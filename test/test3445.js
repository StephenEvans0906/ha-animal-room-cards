// R9 finding 21 (test3445), Siphon: on a Pet Sitter trip, a job due later in the trip, up to its last night away, says
// "With The Sitter" (not colored), the same rule as Leaflitter and Corkbark (AGENTS.md); one due on the first day home or
// after keeps its due line. Trip Dec 18 - Dec 27 (Back Dec 27: the last night away is Dec 26), today Dec 20 (app-boot).
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const EXTRA = ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];
(async () => {
  // due Dec 22 (in 2d), Dec 26 (the last night away), Dec 27 (first day home), Dec 30
  const eq = [{ name: "Due 22", kind: "hob", every: 7, last: "2026-12-15" }, { name: "Due 26", kind: "hob", every: 7, last: "2026-12-19" }, { name: "Due 27", kind: "hob", every: 7, last: "2026-12-20" }, { name: "Due 30", kind: "hob", every: 10, last: "2026-12-20" }];
  const doses = [{ what: "Potassium", amount: 1, unit: "mL", every: 7 }];
  const tank = mk("u-t1", "Planted", { id: "t1", name: "Planted", group: "Fish", wcDays: 7, started: "2026-11-01", livestock: [], equipmentList: eq, doses, away: [{ id: "aw-1", from: "2026-12-18", to: "2026-12-27", room: true }] });
  const log = [mk("l1", "x", { id: "l1", tankId: "t1", type: "wc", date: "2026-12-17", sortKey: Date.parse("2026-12-17"), pct: 30 }), mk("l2", "x", { id: "l2", tankId: "t1", type: "dose", date: "2026-12-17", sortKey: Date.parse("2026-12-17"), what: "Potassium", amount: 1, unit: "mL" })];
  const sup = [mk("u-rg1", "UV Bulb", { kind: "gear", gk: "uv", every: 30, everyU: "d", last: "2026-11-23", act: "Replaced" })];
  const h = await boot({ extra: EXTRA, files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(log), "fishroom/supplies.json": J(sup) } });
  const c = h.card(), sq = h.sq;
  Object.assign(c._state, { open: "u-t1", ttab: "overview", modal: null }); await h.render();
  const rows = {};
  for (const row of h.RA(".kv").filter((r) => r.querySelector(".duebig"))) { const b = row.querySelector(".duebig"); rows[sq(row.firstElementChild.firstChild.textContent).replace(/^🧪 /, "")] = [sq(b.textContent), b.className.replace("duebig", "").trim()]; }
  for (const k of ["Due 22", "Due 26", "Potassium"]) assert.deepStrictEqual(rows[k], ["With The Sitter", ""], `${k}: ${J(rows)}`);
  assert.deepStrictEqual(rows["Due 27"], ["Due In 7d", ""], J(rows));
  assert.deepStrictEqual(rows["Due 30"], ["Due In 10d", ""], J(rows));
  const box = h.w.document.createElement("div"); box.innerHTML = c._rgHtml();
  const rg = {}; for (const r of box.querySelectorAll(".rgrow")) { const b = r.querySelector(".duebig"); rg[sq(r.querySelector("b").textContent)] = [sq(b.textContent), b.className.replace("duebig", "").trim()]; }
  assert.deepStrictEqual(rg["UV Bulb"], ["With The Sitter", ""], "Room Equipment due Dec 23: " + J(rg));
  h.w.close();
  console.log("test3445: a Siphon job due later in a trip says With The Sitter, up to the last night away");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
