// R7 part S (class: two readers for one value). Values saved in an older or Home Assistant chat shape that one part of the
// Fish Room card reads and another doesn't: a Sale fee "$3" (price "$12" is read), a Treatment's days "7 days", a Regular
// Dose amount "2 mL" (a livestock count "12 adults" is read), an equipment piece's Added "12/01/2026" (a tank's Added and a
// piece's Last in that shape are read), Quarantine Days "14 days". App boot, clock Dec 20 2026.
// Run: REPO=<checkout> node repro/r7s-readers2.js      (DASH=1: dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const DASH = !!process.env.DASH;
(async () => {
  const T = [
    mk("u-t1", "Reef 20", { id: "t1", name: "Reef 20", group: "Fish", wcDays: 7, started: "2026-01-01", volume: 20, livestock: [{ name: "Ember Tetras", count: 12 }],
      doses: [{ what: "Prime", amount: "2 mL", unit: "mL", every: 7 }, { what: "Excel", amount: 2, unit: "mL", every: 7 }],
      equipmentList: [{ name: "Canister", kind: "canister", every: 30, added: "12/01/2026" }, { name: "HOB", kind: "hob", every: 30, added: "2026-12-01" }] }),
    mk("u-t2", "QT", { id: "t2", name: "QT", group: "Fish", wcDays: 7, started: "2026-01-01", quarantine: true, qDays: "14 days", livestock: [{ name: "Otos", count: 3 }] }),
  ];
  const L = (uid, d) => mk(uid, "x", { id: uid, tankId: "t1", sortKey: Date.parse(d.date), ...d });
  const LOG = [
    L("s1", { type: "sale", date: "2026-12-12", what: "Ember Tetras", count: 1, price: "$12", fee: "$3", cat: "Fish" }),
    L("s2", { type: "sale", date: "2026-12-13", what: "Ember Tetras", count: 1, price: 12, fee: 3, cat: "Fish" }),
    L("tr1", { type: "treat", date: "2026-12-18", what: "Paraguard", days: "7 days" }),
    L("tr2", { tankId: "t2", type: "treat", date: "2026-12-18", what: "Paraguard", days: 7 }),
    L("ad1", { tankId: "t2", type: "added", date: "2026-12-15", what: "Otos", count: 3 }),
  ];
  const h = await boot({ layout: !DASH, files: { "fishroom/tanks.json": J(T), "fishroom/log.json": J(LOG) } });
  const c = h.card(), m = c._model(), out = [];
  const t1 = m.tanks.find((t) => t.id === "t1"), t2 = m.tanks.find((t) => t.id === "t2");
  out.push("## Sale fees: \"$3\" (s1) and 3 (s2)");
  const sales = (m.money && m.money.moneySales) || [];
  out.push("Money sales as read: " + J(sales.map((x) => ({ what: x.what, date: x.date, price: x.price, fee: window_fee(c, x) }))));
  const yr = c._exportData("money", "2026").text.split("\n"); out.push("Money CSV: " + J(yr));
  out.push("", "## Treatments: days \"7 days\" (Reef 20) and 7 (QT), both started Dec 18");
  out.push(`Reef 20 treatRun: ${J((t1.treatRun || []).map((x) => [x.what, x.day, x.days]))}`);
  out.push(`QT treatRun: ${J((t2.treatRun || []).map((x) => [x.what, x.day, x.days]))}`);
  out.push("", "## Regular Dose amounts: \"2 mL\" (Prime) and 2 (Excel)");
  out.push(`model doses: ${J(t1.doses)}`);
  let rows = []; try { rows = c.widgetRows(undefined, { kit: true }) || []; } catch (e) { rows = []; }
  out.push(`Today rows: ${J(rows.filter((r) => r.kind === "dose").map((r) => r.title))}`);
  out.push("", "## Equipment Added: \"12/01/2026\" (Canister) and \"2026-12-01\" (HOB), every 30, never cleaned");
  for (const g of t1.gear) out.push(`${g.name}: added=${J(g.added)} next=${g.next} left=${g.left}`);
  out.push("", "## Quarantine Days \"14 days\"");
  out.push(`QT qDays as used: ${J((t2.quar || []).map((q) => [q.name, q.since, q.clear]))}`);
  Object.assign(c._state, { open: "u-t2", editing: "u-t2", modal: null }); await h.render();
  const qb = h.R("#ed_qDays"); out.push(`Edit Tank Quarantine Days box shows: ${J(qb && qb.value)}`);
  console.log(out.join("\n")); process.exit(0);
  function window_fee(card, x) { try { return h.w.ARC.MONEY.feeOf(x); } catch (e) { return "err"; } }
})().catch((e) => { console.error(e); process.exit(1); });
