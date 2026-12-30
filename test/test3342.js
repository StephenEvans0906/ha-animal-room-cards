// R7 findings 3, 30, 31 (test3342), Leaflitter popup Status rows: on a Pet Sitter trip a due schedule says "✈️ With The
// Sitter" as the tile and Today do (a colony left off the sheet stays the owner's, still overdue); the small line has a
// verb ("Misted 5d Ago · Every 7 Days"); a misting checked off with no date says "✅ Tended" (not "Due In 7d" forever);
// no schedule leads with the last date or "Never Logged" (never "✅ Tended" for a colony never misted).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify, sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
(async () => {
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  const RealDate = w.Date, t0 = RealDate.now(), fixed = RealDate.parse("2026-12-22T19:00:00Z");
  w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed + RealDate.now() - t0); } static now() { return fixed + RealDate.now() - t0; } };
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js"]) w.eval(read(f));
  const bin = (uid, summary, d, status = "needs_action") => ({ uid, summary, status, description: J({ added: "2026-11-01", count: 30, ...d }) });
  const data = { "todo.isopods": [
    bin("b1", "Rubber Ducky", { last_care: "2026-12-17", protein: "2026-12-02", calcium: "2026-12-21", every: { mist: 7, protein: 14, calcium: 30 } }),
    bin("b2", "Dairy Cow", { last_care: "2026-12-17", protein: "2026-12-02", every: { mist: 7, protein: 14, calcium: 0 } }),
    bin("b3", "Tended Undated", { every: { mist: 7, protein: 0, calcium: 0 } }, "completed"),
    bin("b4", "Never Misted", { every: { mist: 0, protein: 0, calcium: 0 } }, "completed"),
    bin("b5", "Misted No Sched", { last_care: "2026-12-19", every: { mist: 0, protein: 0, calcium: 0 } }, "completed"),
  ], "todo.isopod_log": [], "todo.isopod_notes": [] };
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
  c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async (m) => ({ response: { [m.target && m.target.entity_id]: { items: data[m.target && m.target.entity_id] || [] } } }) }, callService: async () => {} };
  await tick();
  const R = c.shadowRoot;
  const openBin = async (n) => { const x = R.querySelector("#ov .close, #ov [data-close]"); if (R.getElementById("ov")) { c._ui && (c._ui.open = null); } R.querySelector(`[data-open='${n}']`).click(); await tick(); };
  const kv = (k) => [...R.querySelectorAll("#ov .kv")].find((x) => sq(x.children[0].textContent) === k);
  const il = (k) => { const b = kv(k).querySelector(".duebig"); return { big: sq(b.textContent), cls: b.className, small: sq(b.nextElementSibling.nextElementSibling.textContent) }; };
  // home: the verbs and the edges
  await openBin("Rubber Ducky");
  let x = il("Misted + Fed"); assert.strictEqual(x.small, "Misted 5d Ago · Every 7 Days");
  x = il("Protein"); assert.deepStrictEqual([x.big, x.small], ["Overdue 6d", "Fed Protein 20d Ago · Every 14 Days"]); assert.ok(/\bneg\b/.test(x.cls));
  x = il("Calcium"); assert.strictEqual(x.small, "Gave Calcium Yesterday · Every 30 Days");
  x = il("Litter / Substrate"); assert.ok(/ · Every 30 Days$/.test(x.small) && /^(Never Logged|Topped Up)/.test(x.small), "Top-Up is every 30 days by default (Dec 30 2026): " + x.small);
  await openBin("Tended Undated");
  x = il("Misted + Fed"); assert.deepStrictEqual([x.big, x.small], ["✅ Tended", "No Misting Date Yet · Every 7 Days"], "checked off with no date: " + J(x)); assert.ok(!/neg|bad/.test(x.cls));
  await openBin("Never Misted");
  x = il("Misted + Fed"); assert.deepStrictEqual([x.big, x.small], ["Never Logged", "No Schedule"], "never misted, no schedule: " + J(x));
  await openBin("Misted No Sched");
  x = il("Misted + Fed"); assert.strictEqual(x.big, "✅ Misted 3d Ago", J(x));
  // a Pet Sitter trip (the app's IsoRoom): due rows rest with the sitter; Dairy Cow is left off the sheet
  w.IsoRoom = { awayNow: () => ({ from: "2026-12-20", to: "2026-12-28" }), skipped: () => new Set(["Dairy Cow"]) };
  await openBin("Rubber Ducky");
  x = il("Protein"); assert.strictEqual(x.big, "✈️ With The Sitter", "on a trip the popup follows the tile: " + J(x)); assert.ok(!/neg|bad/.test(x.cls), x.cls);
  assert.ok(!/Overdue/.test(sq(R.getElementById("ov").textContent).split("Added")[0]), "no Overdue on a trip");
  x = il("Calcium"); assert.strictEqual(x.big, "Due In 29d", "not due: unchanged");
  await openBin("Dairy Cow");
  x = il("Protein"); assert.strictEqual(x.big, "Overdue 6d", "left off the Pet Sitter Sheet: still the owner's");
  console.log("test3342: Leaflitter rows follow Due First, on a trip too");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
