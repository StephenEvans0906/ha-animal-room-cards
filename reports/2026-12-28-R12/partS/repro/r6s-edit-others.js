// R6 part S (class: saves that change what wasn't touched). Siphon's other Edit screens on records in older / HA-chat
// shapes: Supplies (Edit A Supply) and Room Equipment. Each is opened and saved with no change; prints the toast and every
// stored field that changed (expected: "No Changes", nothing written). Also how the list reads each record (two readers).
// Run: REPO=<checkout> node repro/r6s-edit-others.js     (DASH=1: the dashboard card)
const path = require("path");
const REPO = process.env.REPO || "/root/w/r12wS";
const { boot } = require(path.join(REPO, "test/app-boot.js"));
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const SUP = [
  ["s-qtytext", "Prime", { id: "s1", qty: "2 bottles", unit: "bottles" }],
  ["s-qtystr", "Safe", { id: "s2", qty: "2", low: "1" }],
  ["s-expmon", "Flakes", { id: "s3", qty: 1, expires: "Jan 2027" }],
  ["s-expus", "Pellets", { id: "s4", qty: 1, expires: "06/2027" }],
  ["s-expfull", "Stability", { id: "s5", qty: 1, expires: "12/31/2027" }],
  ["s-lowtext", "Test Kit", { id: "s6", qty: 3, low: "one" }],
  ["s-qtydec", "Seachem Flourish", { id: "s7", qty: "1,5" }],
  ["s-noid", "No Id Supply", { qty: 4 }],
  ["s-num-unit", "Number Unit", { id: "s9", qty: 2, unit: 5, note: 12 }],
  ["s-run-ml", "Lower ml", { id: "s10", qty: 1, size: 500, sizeU: "ml" }],
  ["s-run-str", "String Run", { id: "s11", qty: 1, size: "500", sizeU: "mL", lowDays: "14", remind: "true" }],
  ["s-run-ok", "Run Ok", { id: "s12", qty: 1, size: 500, sizeU: "mL", ml0: 300, mlAt: 1797000000000, mlDay: "2026-12-11", lowDays: 14, remind: true }],
];
const RG = [
  ["g-evstr", "Air Pump", { id: "g1", kind: "gear", gk: "air", every: "30", last: "2026-12-01" }],
  ["g-evword", "UV Bulb", { id: "g2", kind: "gear", gk: "pump", every: "monthly", last: "2026-11-01" }],
  ["g-usdate", "RO Filter", { id: "g3", kind: "gear", gk: "rodi", every: 90, last: "12/01/2026", bought: "Dec 2025" }],
  ["g-price", "Heater", { id: "g4", kind: "gear", gk: "ups", price: "$25", warranty: "2027" }],
  ["g-galstr", "Carbon", { id: "g5", kind: "gear", gk: "rodi", gal: "50", every: 60, everyU: "d" }],
  ["g-nogk", "Old Thing", { id: "g6", kind: "gear", every: 30 }],
];
(async () => {
  const out = [];
  const files = { "fishroom/supplies.json": J([...SUP, ...RG].map(([u, n, d]) => mk(u, n, d))), "fishroom/tanks.json": J([mk("u-t", "Tank", { id: "t", name: "Tank", group: "Fish", size: "20 gal", volume: 20, wcDays: 7, livestock: [] })]) };
  const h = await boot({ layout: !process.env.DASH, files });
  const c = () => h.card();
  const raw = (uid) => (h.recs("supplies").find((x) => x.uid === uid) || {}).d;
  out.push("## Supplies: how the list reads each, then Edit → Save with no change");
  for (const [uid] of SUP) {
    const L = c()._supList().find((x) => x.uid === uid) || {};
    const b = raw(uid);
    Object.assign(c()._state, { modal: "supply", supEdit: uid, open: null, editing: null }); await h.render();
    const boxes = h.RA(".modal input").map((e) => `${e.id}=${J(e.value)}`).join(" ");
    h.$("toasttext").textContent = "";
    await h.tap("#spsave", 300);
    const a = raw(uid) || {};
    const ch = Object.keys({ ...a, ...b }).filter((k) => !["updated", "v", "fat"].includes(k) && J(a[k]) !== J(b[k])).map((k) => `${k}: ${J(b[k])} → ${J(a[k])}`);
    out.push(`${uid} | list reads qty=${J(L.qty)} low=${J(L.low)} expires=${J(L.expires)} | form ${boxes} | ${J(h.toast().trim())} | ${ch.length ? ch.join("; ") : "(unchanged)"}`);
    Object.assign(c()._state, { modal: null, supEdit: null }); await h.render();
  }
  out.push("", "## Room Equipment: Edit → Save with no change");
  for (const [uid] of RG) {
    const b = raw(uid);
    let st = ""; try { const x = c()._rgList().find((y) => y.uid === uid); const q = c()._rgState(x); st = J({ due: q.due, next: q.next, act: q.act }); } catch (e) { st = "err " + e.message; }
    if (typeof c()._rgOpen === "function") c()._rgOpen(uid); else Object.assign(c()._state, { modal: "roomgear", rgEdit: uid }); await h.tick(80);
    const boxes = h.RA(".modal input, .modal select").filter((e) => e.type !== "checkbox").map((e) => `${e.id}=${J(e.value)}`).join(" ");
    h.$("toasttext").textContent = "";
    if (!h.R("#rgsave")) { out.push(`${uid} | (no form)`); continue; }
    await h.tap("#rgsave", 300);
    const a = raw(uid) || {};
    const ch = Object.keys({ ...a, ...b }).filter((k) => !["updated", "v", "fat"].includes(k) && J(a[k]) !== J(b[k])).map((k) => `${k}: ${J(b[k])} → ${J(a[k])}`);
    out.push(`${uid} | state ${st} | form ${boxes} | ${J(h.toast().trim())} | ${ch.length ? ch.join("; ") : "(unchanged)"}`);
    Object.assign(c()._state, { modal: null, rgEdit: null }); await h.render();
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
