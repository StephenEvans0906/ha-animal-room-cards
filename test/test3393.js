// R8 finding 13, Siphon's part (test3393): on a Pet Sitter trip (Away Dates) a Due First row due now says "With The Sitter",
// not colored, as Today and the tile do (AGENTS.md item 10): Equipment, Regular Doses, the tank page's banners and Room
// Equipment. A row due after the trip keeps its due line. Off the trip (and on the dashboard: no Away Dates) the rows read
// as before. A banner never doubles a word ("Winter Dose Overdue 3d", not "Winter Dose Dose …"; R8 S 14).
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const EXTRA = ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];
async function run(trip) {
  const eq = [{ name: "Old HOB", kind: "hob", every: 7, last: "2026-12-01" }, { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-19" }, { name: "Canister", kind: "canister", every: 30, last: "2026-12-10" }];
  const doses = [{ what: "Potassium", amount: 1, unit: "mL", every: 7 }, { what: "Winter Dose", amount: 2, unit: "mL", every: 7 }];
  const tank = mk("u-t1", "Planted", { id: "t1", name: "Planted", group: "Fish", wcDays: 7, started: "2026-11-01", livestock: [], equipmentList: eq, doses, ...(trip ? { away: [trip] } : {}) });
  const L = (id, d) => mk(id, "x", { id, tankId: "t1", sortKey: Date.parse(d.date), ...d });
  const log = [L("l1", { type: "wc", date: "2026-12-17", pct: 30 }), L("l2", { type: "dose", date: "2026-12-01", what: "Potassium", amount: 1, unit: "mL" }), L("l3", { type: "dose", date: "2026-12-12", what: "Winter Dose", amount: 2, unit: "mL" })];
  const sup = [mk("u-rg1", "RO Filter", { kind: "gear", gk: "rodi", every: 3, everyU: "mo", last: "2026-09-01", act: "Replaced" }), mk("u-rg3", "UV Bulb", { kind: "gear", gk: "uv", every: 60, everyU: "d", last: "2026-11-19" })];
  const h = await boot({ extra: EXTRA, files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(log), "fishroom/supplies.json": J(sup) } });
  const c = h.card(), sq = h.sq;
  Object.assign(c._state, { open: "u-t1", ttab: "overview", modal: null }); await h.render();
  const rows = {};
  for (const row of h.RA(".kv").filter((r) => r.querySelector(".duebig"))) { const b = row.querySelector(".duebig"); rows[sq(row.firstElementChild.firstChild.textContent).replace(/^🧪 /, "")] = [sq(b.textContent), b.className.replace("duebig", "").trim()]; }
  const banners = h.RA(".banner, .alert").map((e) => sq(e.textContent)).join(" | ");
  const box = h.w.document.createElement("div"); box.innerHTML = c._rgHtml();
  const rg = {}; for (const r of box.querySelectorAll(".rgrow")) { const b = r.querySelector(".duebig"); rg[sq(r.querySelector("b").textContent)] = [sq(b.textContent), b.className.replace("duebig", "").trim()]; }
  h.w.close();
  return { rows, banners, rg };
}
(async () => {
  // today Dec 20 (app-boot), a Whole Room trip Dec 18 - Dec 27
  let r = await run({ id: "aw-1", from: "2026-12-18", to: "2026-12-27", room: true });
  for (const k of ["Old HOB", "Sponge", "Potassium", "Winter Dose"]) assert.deepStrictEqual(r.rows[k], ["With The Sitter", ""], `${k}: ${J(r.rows)}`);
  assert.deepStrictEqual(r.rows.Canister, ["Due In 20d", ""], J(r.rows));
  assert.ok(/Old HOB With The Sitter/.test(r.banners) && /Winter Dose With The Sitter/.test(r.banners) && !/Due Today|Overdue/.test(r.banners), r.banners);
  assert.deepStrictEqual(r.rg["RO Filter"], ["With The Sitter", ""], J(r.rg));
  assert.ok(!/Sitter/.test(r.rg["UV Bulb"][0]), J(r.rg));
  // no trip: the same rows read as due
  r = await run(null);
  assert.deepStrictEqual(r.rows["Old HOB"], ["Overdue 12d", "neg"], J(r.rows));
  assert.ok(/Winter Dose Overdue 1d/.test(r.banners) && !/Dose Dose/.test(r.banners), r.banners);
  assert.ok(/^Overdue/.test(r.rg["RO Filter"][0]), J(r.rg));
  console.log("test3393: on a Pet Sitter trip the due rows say With The Sitter");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
