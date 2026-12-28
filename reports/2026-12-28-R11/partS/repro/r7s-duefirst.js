// R7 part S: the new "Due first" rows in Siphon (Equipment, Regular Doses, Room Equipment) and the Fish Room card.
// Boots the app (DASH=1: the dashboard card without the app layout), clock Dec 20 2026 10:00, one tank with pieces of
// equipment and regular doses in every shape the spec names, and prints each row's big line (with its color class), its
// small line, and what the tank's banner / Today say for the same piece.
// Run: REPO=<checkout> node repro/r7s-duefirst.js      (DASH=1 for the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const DASH = !!process.env.DASH;
(async () => {
  const eq = [
    { name: "Canister", kind: "canister", every: 30 },                                   // logged Cleaned Dec 10 -> Due In 20d
    { name: "Sponge", kind: "sponge", every: 30, last: "2026-11-22" },                    // piece date only -> Due In 2d (amber)
    { name: "HOB", kind: "hob", every: 10, last: "2026-12-10" },                          // due today
    { name: "Old HOB", kind: "hob", every: 7, last: "2026-12-01" },                       // overdue 12d
    { name: "CO2", kind: "co2", every: 30 },                                              // two buttons: Checked Nov 10, Refilled Nov 15 -> overdue
    { name: "CO2 B", kind: "co2", every: 30 },                                            // two buttons: Refilled Dec 15, Checked Nov 1
    { name: "Heater", kind: "heater", last: "2026-12-15" },                               // no schedule, piece date
    { name: "Light", kind: "light" },                                                     // no schedule, never logged
    { name: "Wavemaker", kind: "wavemaker" },                                             // no schedule, logged Dec 18
    { name: "New Canister", kind: "canister", every: 60, added: "2026-12-12" },           // never logged, added
    { name: "Winter Filter", kind: "canister", every: 30, last: "2026-12-05" },           // seasonal: every 10 in Dec
    { name: "Summer Chiller", kind: "chiller", every: 14, last: "2026-09-20" },           // seasonal: runs Apr-Oct only
    { name: "Huge Every", kind: "other", every: 5000, last: "2026-12-01" },               // old data over MAX_DAYS
    { name: "Text Every", kind: "canister", every: "30 days", last: "2026-12-01" },       // old text every
    { name: "Future Clean", kind: "canister", every: 30, last: "2026-12-01" },             // a clean logged with a future date (the voice copy takes one)
  ];
  const doses = [
    { what: "Easy Green", amount: 2, unit: "mL", every: 7 },     // dosed Dec 15 -> Due In 2d
    { what: "Excel", amount: 1, unit: "mL" },                     // no every, dosed Dec 19
    { what: "Iron", amount: 1, unit: "mL" },                      // no every, never
    { what: "Potassium", amount: 1, unit: "mL", every: 7 },       // never logged
    { what: "Winter Dose", amount: 1, unit: "mL", every: 14 },    // seasonal alt: every 3 in Dec; dosed Dec 14
    { what: "Treat Dose", amount: 1, unit: "mL", every: 7 },      // dosed via a treatment's Dosed Today (dose with extra treat)
    { what: "Future Dose", amount: 1, unit: "mL", every: 7 },     // dosed Dec 10, and once more with a future date (Jan 5)
  ];
  const tank = mk("u-t1", "Planted", { id: "t1", name: "Planted", group: "Fish", wcDays: 7, started: "2026-01-01", livestock: [], equipmentList: eq, doses,
    seasons: { "gear:winter filter": { alt: { m: [12], every: 10 } }, "gear:summer chiller": { on: [4, 5, 6, 7, 8, 9, 10] }, "dose:winter dose": { alt: { m: [12], every: 3 } } } });
  const L = (id, d) => mk(id, "x", { id, tankId: "t1", sortKey: Date.parse(d.date), ...d });
  const log = [
    L("l1", { type: "wc", date: "2026-12-18", pct: 30 }),
    L("l2", { type: "filter", date: "2026-12-10", what: "Canister", act: "Cleaned" }),
    L("l3", { type: "filter", date: "2026-11-10", what: "CO2", act: "Checked" }),
    L("l4", { type: "filter", date: "2026-11-15", what: "CO2", act: "Refilled" }),
    L("l5", { type: "filter", date: "2026-12-15", what: "CO2 B", act: "Refilled" }),
    L("l6", { type: "filter", date: "2026-11-01", what: "CO2 B", act: "Checked" }),
    L("l7", { type: "filter", date: "2026-12-18", what: "Wavemaker", act: "Cleaned" }),
    L("l8", { type: "dose", date: "2026-12-15", what: "Easy Green", amount: 2, unit: "mL" }),
    L("l9", { type: "dose", date: "2026-12-19", what: "Excel", amount: 1, unit: "mL" }),
    L("l10", { type: "dose", date: "2026-12-14", what: "Winter Dose", amount: 1, unit: "mL" }),
    L("l11", { type: "dose", date: "2026-12-18", what: "Treat Dose", amount: 1, unit: "mL", extra: { treat: "x" } }),
    L("l12", { type: "dose", date: "2026-12-10", what: "Future Dose", amount: 1, unit: "mL" }),
    L("l13", { type: "dose", date: "2027-01-05", what: "Future Dose", amount: 1, unit: "mL" }),
    L("l14", { type: "filter", date: "2027-01-05", what: "Future Clean", act: "Cleaned" }),
  ];
  const sup = [
    mk("u-rg1", "RO Filter", { kind: "gear", gk: "rodi", every: 3, everyU: "mo", last: "2026-09-01", act: "Replaced" }),
    mk("u-rg2", "Air Pump", { kind: "gear", gk: "air", every: 30, everyU: "d", last: "2026-12-18", act: "Checked" }),
    mk("u-rg3", "UV Bulb", { kind: "gear", gk: "uv", every: 30, everyU: "d", last: "2026-11-10" }),
  ];
  const h = await boot({ layout: !DASH, files: { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J(log), "fishroom/supplies.json": J(sup) } });
  const c = h.card();
  Object.assign(c._state, { open: "u-t1", ttab: "overview", modal: null }); await h.render();
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}: Equipment rows (tank page)`, "piece | left (name / kind) | big line [class] | small line | other text on the right"];
  const sq = h.sq;
  for (const row of h.RA(".kv.gear")) {
    const left = sq(row.firstElementChild.textContent), right = row.lastElementChild;
    const big = right.querySelector(".duebig"), small = big && big.nextElementSibling && big.nextElementSibling.nextElementSibling;
    const rest = sq(right.textContent.replace(big ? big.textContent : "", "").replace(small ? small.textContent : "", "").replace(/✓ \w+( \w+)?/g, ""));
    out.push(`${left} | ${big ? `${sq(big.textContent)} [${big.className.replace("duebig", "").trim() || "plain"}]` : "(none)"} | ${small ? sq(small.textContent) : ""} | ${rest}`);
  }
  out.push("", "## Regular Doses rows", "dose | big line [class] | small line | right text");
  const doseRows = h.RA(".kv").filter((r) => /^🧪/.test(sq(r.firstElementChild && r.firstElementChild.textContent)));
  for (const row of doseRows) {
    const right = row.lastElementChild, big = right.querySelector(".duebig"), small = big && big.nextElementSibling && big.nextElementSibling.nextElementSibling;
    out.push(`${sq(row.firstElementChild.textContent)} | ${big ? `${sq(big.textContent)} [${big.className.replace("duebig", "").trim() || "plain"}]` : "(none)"} | ${small ? sq(small.textContent) : ""} | ${sq(right.textContent)}`);
  }
  const t = c._model().tanks[0];
  out.push("", "## Model per piece (next, left, eff, lastBy, off)");
  for (const g of t.gear) out.push(`${g.name}: every=${J(g.every)} next=${g.next} left=${g.left} eff=${g.eff} lastBy=${J(g.lastBy)}${g.off ? ` off=${J(g.off)}` : ""}`);
  for (const d of t.doseAll) out.push(`dose ${d.what}: every=${d.every} next=${d.next} left=${d.left} lastD=${d.lastD}`);
  out.push("", "## Banner lines on the tank page (alerts)");
  out.push(...h.RA(".banner, .alert").map((e) => sq(e.textContent)).filter(Boolean).slice(0, 20));
  // Today / widget rows for the same pieces
  try { const rows = c.widgetRows(undefined, { kit: true }) || []; out.push("", "## Today / widget rows (widgetRows)", ...rows.map((r) => [r.kind, r.title, r.sub, r.late != null ? `late=${r.late}` : ""].filter((x) => x != null && x !== "").join(" | "))); } catch (e) { out.push("today: " + e.message); }
  Object.assign(c._state, { open: null, modal: null }); await h.render();
  out.push("", "## Room Equipment rows (_rgHtml)");
  const box = h.w.document.createElement("div"); box.innerHTML = c._rgHtml();
  for (const r of box.querySelectorAll(".rgrow")) { const b = r.querySelector(".supinfo"); out.push([...b.querySelectorAll("b, span.small, span.duebig")].map((e) => `${sq(e.textContent)}${/duebig/.test(e.className) ? ` [${e.className.replace(/duebig/g, "").trim() || "plain"}]` : e.className && /warnc|neg/.test(e.className) ? ` [${e.className.replace(/small|muted/g, "").trim()}]` : ""}`).join(" / ")); } // (R8: the big line is now span.duebig, so it is read too)
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
