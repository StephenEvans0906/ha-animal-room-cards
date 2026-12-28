// R8 part U (3), two readers for one value: Siphon's sync cleans what it reads from Home Assistant with the shared Store's
// cleanItem / cleanRecord (app/www/store.js), which takes only YYYY-MM-DD dates and plain numbers, while the Fish Room card
// (on the dashboard, and the app's own card) reads the same old shapes with ARC.oldDate / oldDays / oldNum (R6/R7: "one
// reader per value"). Home Assistant holds a tank and log entries in the shapes the HA chat or an older writer leaves:
// gear Every "2 weeks" / "monthly", gear Last "12/01/2026" / "Dec 5, 2026", Water Change Every "every 7 days", a Water
// Change dated "12/19/2026". The dashboard card reads them; then the main phone signs in and syncs (its own Sync Now).
// Prints what each side holds and shows. Run: REPO=<checkout> node sip-sync-clean.js   (output OUT/out/sip-sync-clean.txt)
const path = require("path"), fs = require("fs");
const L = require("./lib.js");
const { J, P, tick } = L;
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fails.push(msg); };
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const rec = (uid, s, d) => ({ uid, summary: s, status: "needs_action", description: J({ updated: Date.parse("2026-12-19T10:00:00"), v: 1, ...d }) });
async function syncNow(h, who) {
  const t0 = h.toasts.length;
  h.$a("ha_check").click(); await tick(300); await h.idle(20000);
  let asked = "";
  if (!h.$a("sync_plan").classList.contains("hidden")) { asked = sq((h.$a("sp_text") || {}).textContent); h.$a("sp_go").click(); await tick(300); await h.idle(20000); }
  const said = sq((h.$a("ha_detail") || {}).textContent);
  say(`  ⇄ ${who} Sync Now${asked ? ` (asked first: ${asked.slice(0, 400)})` : ""}: ${said.slice(0, 300)}${h.toasts.slice(t0).length ? ` | toasts: ${h.toasts.slice(t0).join(" | ").slice(0, 300)}` : ""}`);
}
// the tank popup's Equipment rows and the history lines, as the card draws them
const rowsOf = (R) => [...R.querySelectorAll(".kv.gear")].map((r) => `${sq(r.firstElementChild.firstChild.textContent)}: ${sq(r.lastElementChild.textContent).replace(/✓.*$/, "").trim()}`);
const histOf = (R) => [...R.querySelectorAll(".kv")].filter((r) => /Last Water Change|Water Change Every|Water Change Due|Next Water Change/i.test(r.firstElementChild.textContent)).map((r) => sq(r.textContent));
(async () => {
  const tank = { id: "pl", name: "Planted", group: "Fish", wcDays: "every 7 days", started: "2026-01-01", livestock: [{ name: "Neons", count: 10 }],
    equipmentList: [{ name: "Sponge", kind: "sponge", every: "2 weeks", last: "12/01/2026" }, { name: "HOB", kind: "hob", every: "monthly", last: "Dec 5, 2026" }, { name: "FX6", kind: "canister", every: 60, last: "2026-11-26" }] };
  const log = [rec("l1", "Planted · Water Change", { id: "l1", type: "wc", date: "12/19/2026", tankId: "pl", pct: 30, sortKey: Date.parse("2026-12-19T09:00:00") }),
    rec("l2", "Planted · Water Change", { id: "l2", type: "wc", date: "2026-12-10", tankId: "pl", pct: 25, sortKey: Date.parse("2026-12-10T09:00:00") }),
    // a sale and a water change with text amounts (ISO dates, so the sync takes them): the card reads them with oldNum
    rec("l3", "Planted · Sale", { id: "l3", type: "sale", date: "2026-12-12", tankId: "pl", what: "Neons", count: 4, price: "$12.50", fee: "$1.50", sortKey: Date.parse("2026-12-12T09:00:00") }),
    rec("l4", "Planted · Water Change", { id: "l4", type: "wc", date: "2026-12-05", tankId: "pl", pct: "30%", sortKey: Date.parse("2026-12-05T09:00:00") })];
  const ha = L.fakeHA({ tanks: [rec("t1", "Planted", tank)], log });
  const haBefore = J(ha.lists);
  L.setClock("2026-12-22T12:00:00");
  // the dashboard card on Home Assistant
  const D = await L.dashboard(L.newReader(), ha);
  D.R.querySelector("[data-open]").click(); await tick(200);
  const dashRows = rowsOf(D.R), dashHist = histOf(D.R);
  say("# The Fish Room card on the dashboard reads Home Assistant's records:");
  dashRows.forEach((x) => say("  dashboard  " + x)); dashHist.forEach((x) => say("  dashboard  " + x));
  // the main phone signs in and syncs
  const h = await L.boot({ read: L.newReader(), label: "main", ha, files: { "fishroom/owner.json": J({ unlocked: true }) } });
  await syncNow(h, "main");
  await syncNow(h, "main (again)");
  const phTank = P((P(h.files["fishroom/tanks.json"] || "[]")[0] || {}).description || "{}");
  const phLog = P(h.files["fishroom/log.json"] || "[]").map((x) => P(x.description));
  const haTank = P((ha.lists.tanks[0] || {}).description || "{}"), haLog = ha.lists.log.map((x) => P(x.description));
  say("# After the sync:");
  say(`  Home Assistant's tank:  wcDays ${J(haTank.wcDays)} · gear ${J((haTank.equipmentList || []).map((g) => [g.name, g.every, g.last]))}`);
  say(`  the phone's tank:       wcDays ${J(phTank.wcDays)} · gear ${J((phTank.equipmentList || []).map((g) => [g.name, g.every, g.last]))}`);
  say(`  Home Assistant's log:   ${J(haLog.map((x) => [x.id, x.date]))}`);
  say(`  the phone's log:        ${J(phLog.map((x) => [x.id, x.date]))}`);
  say(`  Home Assistant was written by the sync: ${J(ha.lists) !== haBefore ? "yes: " + ha.writes.filter((x) => x.from === "app-sync").map((x) => `${x.service} ${x.entity} ${String(x.desc || "").slice(0, 160)}`).join(" | ") : "no"}`);
  // the app's tank page
  const c = h.card(); Object.assign(c._state, { open: null, modal: null }); await c._render(); await tick(80);
  const tile = h.R().querySelector("[data-open]"); if (tile) { tile.click(); await tick(200); }
  const appRows = rowsOf(h.R()), appHist = histOf(h.R());
  appRows.forEach((x) => say("  phone      " + x)); appHist.forEach((x) => say("  phone      " + x));
  // the dashboard again, after the sync wrote back (if it did)
  const D2 = await L.dashboard(L.newReader(), ha);
  D2.R.querySelector("[data-open]").click(); await tick(200);
  rowsOf(D2.R).forEach((x) => say("  dashboard after the sync  " + x)); histOf(D2.R).forEach((x) => say("  dashboard after the sync  " + x));
  { const p3 = phLog.find((x) => x.id === "l3") || {}, p4 = phLog.find((x) => x.id === "l4") || {};
    check(p3.price === "$12.50" || p3.price === 12.5, `the phone keeps the sale's price "$12.50" (has ${J(p3.price)}; fee ${J(p3.fee)})`);
    check(p4.pct === "30%" || p4.pct === 30, `the phone keeps the water change's "30%" (has ${J(p4.pct)})`);
    say(`  (the dashboard's Money counts the sale: In $12.50, Spent $1.50 fee; the phone has no price for it)`); }
  // the keeper adds a note to the sale on the phone (Edit Entry's own script), then syncs
  { const r = await h.card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_edit", service_data: { id: "l3", changes: { note: "paid cash" } }, return_response: true }); await tick(200); say(`# On the phone: a note on the sale (fish_edit): ${J(r && r.response).slice(0, 160)}`); }
  // 2. the keeper works on the phone: ✓ Cleaned on the HOB row (the app's own button), then a sync
  const hob = [...h.R().querySelectorAll(".kv.gear")].find((r) => /^HOB/.test(sq(r.firstElementChild.firstChild.textContent)));
  const btn = hob && hob.querySelector("button");
  say(`# On the phone: tap "${btn ? sq(btn.textContent) : "(no button)"}" on HOB, then Sync Now`);
  if (btn) { btn.click(); await tick(400); }
  L.setClock("2026-12-22T12:05:00");
  await syncNow(h, "main");
  const haTank2 = P((ha.lists.tanks[0] || {}).description || "{}");
  say(`  Home Assistant's tank now: wcDays ${J(haTank2.wcDays)} · gear ${J((haTank2.equipmentList || []).map((g) => [g.name, g.every, g.last]))}`);
  const D3 = await L.dashboard(L.newReader(), ha);
  D3.R.querySelector("[data-open]").click(); await tick(200);
  rowsOf(D3.R).forEach((x) => say("  dashboard after the phone's Cleaned + sync  " + x));
  for (const g of tank.equipmentList.filter((x) => x.name !== "HOB")) { const hh = (haTank2.equipmentList || []).find((x) => x.name === g.name) || {}; check(J(hh.every) === J(g.every), `after the phone's Cleaned on HOB and a sync, Home Assistant keeps ${g.name}'s Every ${J(g.every)} (has ${J(hh.every)})`); }
  { const hh = (haTank2.equipmentList || []).find((x) => x.name === "HOB") || {}; check(hh.every != null && hh.every !== "", `after the phone's Cleaned on HOB and a sync, Home Assistant keeps a schedule on HOB ("monthly" before; has ${J(hh.every)})`); }
  { const l3 = P((ha.lists.log.find((x) => P(x.description).id === "l3") || {}).description || "{}"); check(l3.price === "$12.50" || l3.price === 12.5, `after the phone's note on the sale and a sync, Home Assistant keeps its price "$12.50" (has ${J(l3.price)}, note ${J(l3.note)})`); }
  check(J(haTank2.wcDays) === J(tank.wcDays), `after the sync, Home Assistant keeps Water Change Every ${J(tank.wcDays)} (has ${J(haTank2.wcDays)})`);
  // what should hold: the phone keeps what Home Assistant holds (or reads it the same), and nothing is taken off Home Assistant
  for (const g of tank.equipmentList) {
    const p = (phTank.equipmentList || []).find((x) => x.name === g.name) || {}, hh = (haTank.equipmentList || []).find((x) => x.name === g.name) || {};
    check(J(p.every) === J(g.every) && J(p.last) === J(g.last), `the phone keeps ${g.name}'s Every ${J(g.every)} and Last ${J(g.last)} (has ${J(p.every)} / ${J(p.last)})`);
    check(J(hh.every) === J(g.every) && J(hh.last) === J(g.last), `Home Assistant keeps ${g.name}'s Every ${J(g.every)} and Last ${J(g.last)} (has ${J(hh.every)} / ${J(hh.last)})`);
  }
  check(J(phTank.wcDays) === J(tank.wcDays), `the phone keeps Water Change Every ${J(tank.wcDays)} (has ${J(phTank.wcDays)})`);
  check(J(haTank.wcDays) === J(tank.wcDays), `Home Assistant keeps Water Change Every ${J(tank.wcDays)} (has ${J(haTank.wcDays)})`);
  check(phLog.some((x) => x.id === "l1"), `the phone gets the Water Change dated "12/19/2026" the dashboard shows (phone log ids: ${phLog.map((x) => x.id).join(", ")})`);
  check(J(appRows) === J(dashRows), `the phone's Equipment rows read as the dashboard's did before the sync\n      dashboard: ${J(dashRows)}\n      phone:     ${J(appRows)}`);
  say(fails.length ? `${fails.length} FAIL` : "0 FAIL");
  fs.mkdirSync(path.join(L.OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(L.OUT, "out", "sip-sync-clean.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
