// D9 part S, steps 2 and 3: other old shapes (schedules as strings or words, counts null / strings, gear every null,
// missing id / v, start dates in other formats, test values as text, log dates in other formats, prices as text).
// Reads what the model, Today / widget rows, the latest tests, the CSV and Money make of them, then saves each tank in
// Edit Tank unchanged and with one change, and reports what the record lost.
// Run: REPO=<checkout> node repro/d9s-old-fields.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mkT = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ name, group: "Fish", livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
const TANKS = [
  mkT("u-s1", "Sched Strings", { id: "s1", wcDays: "7", feedDays: "2", testDays: "14", topDays: "3" }),
  mkT("u-s2", "Sched Words", { id: "s2", wcDays: "7 days", feedDays: "daily", testDays: "weekly", topDays: "3d" }),
  mkT("u-s3", "Sched Comma", { id: "s3", wcDays: "10,5", feedDays: "1.5", testDays: "-7", topDays: "0" }),
  mkT("u-lv", "Old Rows", { id: "lv", wcDays: 7, livestock: [{ name: "Ember Tetras", count: null }, { name: "Cherry Shrimp", count: "12" }, { name: "Otos", count: "lots" }, { name: "Nerites", count: "12 adults" }, { name: "Mystery Row" }, { count: 4 }],
    equipmentList: [{ name: "Canister", kind: "canister", every: null, last: "2026-12-01" }, { name: "HOB", kind: "hob", every: "30", last: "2026-11-01" }, { name: "Sponge", kind: "sponge", every: "monthly", last: "2026-11-01" }, { name: "UV", every: "30 days", last: "12/01/2026" }] }),
  mkT("u-noid", "No Id Tank", { wcDays: 7 }),
  { uid: "u-nov", summary: "No V Tank", status: "needs_action", description: J({ id: "nov", name: "No V Tank", group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01" }) },
  mkT("u-d1", "US Start Date", { id: "d1", wcDays: 7, started: "12/26/2025" }),
  mkT("u-d2", "Year Start", { id: "d2", wcDays: 7, started: "2025" }),
  mkT("u-wp", "Text Ranges", { id: "wp", wcDays: 7, waterParams: [{ k: "temp", lo: "72", hi: "78" }, { k: "ph", lo: "6.5-7.0" }, { k: "no3", hi: "20 ppm" }] }),
];
const mkL = (uid, d) => ({ uid, summary: "x", status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const LOGS = [
  mkL("l1", { id: "l1", tankId: "wp", type: "test", date: "2026-12-18", sortKey: 1, p_temp: "78", p_ph: "7.2" }),
  mkL("l2", { id: "l2", tankId: "wp", type: "test", date: "2026-12-19", sortKey: 2, p_temp: "78°F", p_ph: "7.2-7.4", p_no3: "<5" }),
  mkL("l3", { id: "l3", tankId: "s1", type: "wc", date: "12/19/2026", pct: "30%" }),
  mkL("l4", { id: "l4", tankId: "s1", type: "wc", date: "2026-12-5", pct: "30" }),
  mkL("l5", { id: "l5", tankId: "lv", type: "added", what: "Cherry Shrimp", date: "2026-12-10", count: "12" }),
  mkL("l6", { id: "l6", tankId: "lv", type: "sale", what: "Cherry Shrimp", date: "2026-12-12", count: "2", price: "$12", cat: "Shrimp" }),
  mkL("l7", { id: "l7", tankId: "lv", type: "sale", what: "Cherry Shrimp", date: "2026-12-13", count: "1", price: "12.50", cat: "Shrimp" }),
  mkL("l8", { tankId: "lv", type: "wc", date: "2026-12-14", pct: 25 }), // no id
  mkL("l9", { id: "l9", tankId: "s1", type: "topoff", date: "2026-12-15", gal: "2" }),
];
(async () => {
  const out = [];
  const h = await boot({ files: { "fishroom/tanks.json": J(TANKS), "fishroom/log.json": J(LOGS) } });
  const { card, R } = h;
  const m = card()._model();
  const byName = (n) => card()._model().tanks.find((t) => t.name === n);
  out.push("## Model");
  for (const t of m.tanks) out.push(`${t.name}: id=${J(t.id)} wcDays=${J(t.wcDays)} feedDays=${J(t.feedDays)} testDays=${J(t.testDays)} topDays=${J(t.topDays)} started=${J(t.started)} status=${J(t.statusText)} nextWc=${J(t.nextWc)}`);
  const lv = byName("Old Rows");
  out.push("Old Rows livestock: " + J(lv.livestock.map((x) => [x.name, x.count])));
  out.push("Old Rows gear: " + J((lv.gear || []).map((g) => [g.name, g.every, g.last, g.due, g.next])));
  out.push("Old Rows gearDue: " + J((lv.gearDue || []).map((g) => g.name || g)));
  const wp = byName("Text Ranges");
  out.push("Text Ranges wp: " + J(wp.wp));
  out.push("Text Ranges latest: " + J(wp.latest));
  out.push("Text Ranges tests: " + J((wp.tests || []).map((x) => x._d ? x._d : x)).slice(0, 600));
  out.push("Logs as read: " + J(m.logs.map((l) => ({ id: l._d.id, type: l._d.type, date: l._d.date, pct: l._d.pct, count: l._d.count, price: l._d.price, gal: l._d.gal, p_temp: l._d.p_temp, p_ph: l._d.p_ph, p_no3: l._d.p_no3 }))));
  const s1 = byName("Sched Strings"); out.push("Sched Strings lastWc: " + J(s1.lastWc && s1.lastWc._d.date) + " lastTop: " + J(s1.lastTop && s1.lastTop._d));
  let rows = []; try { rows = card().widgetRows() || []; } catch (e) { rows = ["err " + e.message]; }
  out.push("Widget / Today rows: " + J(rows.map((r) => (typeof r === "string" ? r : `${r.kind}|${r.tank}|${r.title}|late=${r.late}`))));
  const csv = card()._exportData("log").text.split("\n");
  out.push("Log CSV head: " + csv[0]); out.push("Log CSV rows: " + J(csv.slice(1, 12)));
  const mcsv = card()._exportData("money", "2026").text.split("\n"); out.push("Money CSV: " + J(mcsv));
  const mt = m.money; out.push("Money sales read: " + J((mt.moneySales || []).map((x) => [x.what, x.price, x.date])) + " unpriced: " + J((mt.moneyUnpriced || []).map((x) => [x.what, x.date])));
  out.push("", "## Edit Tank: unchanged save, then one change (Water Change 5)");
  for (const t0 of TANKS) {
    const n = t0.summary, before = h.list("tanks").find((x) => x.uid === t0.uid).description;
    const t = byName(n); if (!t) { out.push(`${n}: not in model`); continue; }
    card()._state.editing = null; card()._state.open = null; await h.render();
    Object.assign(card()._state, { open: t.uid, editing: t.uid, modal: null }); await h.render();
    const boxes = ["ed_wcDays", "ed_feedDays", "ed_testDays", "ed_topDays", "ed_started"].map((id) => `${id}=${J(R("#" + id) ? R("#" + id).value : null)}`).join(" ");
    const lsBoxes = h.RA("#rows_ls .erow").map((r) => `${(r.querySelector(".r-name") || {}).value}:${(r.querySelector(".r-count") || {}).value}`).join(", ");
    const gearBoxes = h.RA("#rows_eq .erow, #rows_gear .erow").map((r) => [...r.querySelectorAll("input,select")].map((i) => i.value).join("/")).join(", ");
    await h.tap("#edsave", 300);
    const a1 = h.list("tanks").find((x) => x.uid === t0.uid).description, t1 = h.toast();
    const diff = (a, b) => { const x = JSON.parse(a), y = JSON.parse(b); return Object.keys({ ...x, ...y }).filter((k) => !["updated", "fat", "v"].includes(k) && J(x[k]) !== J(y[k])).map((k) => `${k}: ${J(x[k])} → ${J(y[k])}`).join("; "); };
    out.push(`${n}: boxes ${boxes}${lsBoxes ? ` rows [${lsBoxes}]` : ""}${gearBoxes ? ` gear [${gearBoxes}]` : ""}`);
    out.push(`   unchanged save: ${J(t1)} ${diff(before, a1) || "(record unchanged)"}`);
    card()._state.editing = null; await h.render();
    const t2 = byName(n); Object.assign(card()._state, { open: t2.uid, editing: t2.uid, modal: null }); await h.render();
    if (R("#ed_wcDays")) R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
    const a2 = h.list("tanks").find((x) => x.uid === t0.uid).description;
    out.push(`   one change: ${J(h.toast())} ${diff(before, a2)}`);
    card()._state.editing = null; await h.render();
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
