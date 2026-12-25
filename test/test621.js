// Home card "todo" section (check off, undo, late and due labels, read only) and the Budget month label after a month ends.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const w = new JSDOM(`<!DOCTYPE html><body></body>`, { url: "http://localhost/", runScripts: "outside-only" }).window;
const at = (...a) => new w.Date(...a).getTime();
let now = at(2026, 11, 23, 12);
w.Date.now = () => now;
for (const f of ["private-photos", "home-card", "budget-card", "year-review-card"]) w.eval(fs.readFileSync(path.join(__dirname, `../cards/${f}.js`), "utf8"));
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const txt = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
(async () => {
  let items = [
    { uid: "a", summary: "Later <b>", status: "needs_action", due: "2026-12-25" },
    { uid: "b", summary: "Now", status: "needs_action", due: "2026-12-23T21:00:00-07:00" },
    { uid: "c", summary: "Old", status: "needs_action", due: "2026-12-20" },
    { uid: "d", summary: "Finished", status: "completed" },
  ];
  const calls = []; let fail = false;
  const hass = { states: { "todo.x": { state: "3", attributes: {} } }, user: { id: "u" },
    callWS: async () => ({ items: JSON.parse(JSON.stringify(items)) }),
    callService: async (d, s, data) => { calls.push([d, s, data]); if (fail) throw new Error("no"); items = items.map((i) => (i.uid === data.item ? { ...i, status: data.status } : i)); },
    connection: { subscribeMessage: async () => () => {} } };
  const mk = async (sec) => { const c = w.document.createElement("home-card"); c.setConfig({ templates: {}, sections: [{ type: "todo", title: "List", entity: "todo.x", ...sec }] }); w.document.body.appendChild(c); c.hass = hass; await wait(); return c; };
  const c = await mk({ sort: "due", max: 2 });
  const rows = () => [...c.shadowRoot.querySelectorAll(".li.todo")];
  assert.deepStrictEqual(rows().map((r) => txt(r)), ["OldLate", "Now9 PM", "Finished"]);
  assert.ok(rows()[0].classList.contains("late") && rows()[2].classList.contains("done"));
  assert.strictEqual(txt(c.shadowRoot.querySelector(".sub")), "+1 More"); assert.strictEqual(txt(c.shadowRoot.querySelector(".more")), "3 Left ›");
  rows()[1].click(); await wait();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(calls[0])), ["todo", "update_item", { entity_id: "todo.x", item: "b", status: "completed" }]);
  assert.strictEqual(txt(c.shadowRoot.querySelector(".more")), "2 Left ›"); assert.strictEqual(rows().filter((r) => r.classList.contains("done")).length, 2);
  rows().find((r) => txt(r) === "Now").click(); await wait(); assert.strictEqual(items[1].status, "needs_action", "a second tap undoes it");
  fail = true; rows()[0].click(); await wait(); assert.strictEqual(txt(c.shadowRoot.querySelector(".more")), "3 Left ›", "a failed check comes back");
  const ro = await mk({ check: false });
  const rr = [...ro.shadowRoot.querySelectorAll(".li.todo")];
  assert.deepStrictEqual(rr.map((r) => txt(r)), ["Later <b>Fri 12/25", "Now9 PM", "OldLate"]); assert.ok(!rr[0].hasAttribute("role") && !rr[0].querySelector("b,.box"));

  // Terrarium theme: a leaf per finished to-do, a flower when all are done, animals react; no theme, no scene
  assert.ok(!ro.shadowRoot.querySelector(".scene") && !ro.classList.contains("terrarium"));
  fail = false; items = [{ uid: "a", summary: "A", status: "needs_action" }, { uid: "b", summary: "B", status: "completed" }];
  const tr = w.document.createElement("home-card"); tr.setConfig({ theme: "terrarium", templates: {}, sections: [{ type: "todo", title: "L", icon: "mdi:sprout", entity: "todo.x" }] }); w.document.body.appendChild(tr); tr.hass = hass; await wait();
  const pl = () => tr.shadowRoot.querySelectorAll(".plant .leaf").length; assert.ok(tr.classList.contains("terrarium")); assert.strictEqual(pl(), 1);
  assert.ok(tr.shadowRoot.querySelector("h2 ha-icon[icon='mdi:sprout']"));
  tr.shadowRoot.querySelector(".li.todo").click(); await wait(); assert.strictEqual(pl(), 3, "two leaves and a bloom");
  for (const k of ["curled", "hop", "zap"]) { const pet = tr.shadowRoot.querySelector(`[data-pet="${k}"]`); pet.dispatchEvent(new w.Event("click", { bubbles: true })); assert.ok(pet.classList.contains(k), k); }

  // Budget: on Jan 1 the snapshot is still December's
  const st = (m) => ({ "sensor.budget_groceries": { state: "50", attributes: { spent: 5, cap: 10, left: 5, status: "Under Cap" } }, "sensor.budget_snapshot": { state: "2026-12-31T12:00:00Z", attributes: { data: { month: m } } } });
  const eye = async (m) => { const b = w.document.createElement("budget-card"); b.setConfig({}); w.document.body.appendChild(b); b.hass = { states: st(m), callWS: async () => ({ items: [] }) }; await wait(); return txt(b.shadowRoot); };
  now = Date.UTC(2027, 0, 1, 15); let t = await eye("2026-12"); assert.ok(t.includes("December") && t.includes("Month Ended") && !t.includes("Days Left"));
  t = await eye("2027-01"); assert.ok(t.includes("January") && t.includes("30 Days Left"));
  // Payday chip: left or short before payday, hidden after it, when unknown, or without a date
  const pc = async (state, payday) => { const b = w.document.createElement("budget-card"); b.setConfig({}); w.document.body.appendChild(b);
    b.hass = { states: { ...st("2027-01"), "sensor.budget_until_payday": { state, attributes: { payday } } }, callWS: async () => ({ items: [] }) }; await wait();
    return [...b.shadowRoot.querySelectorAll(".chip")].filter((c) => txt(c).includes("Payday")).map((c) => txt(c) + (c.classList.contains("warn") ? "!" : "")).join(); };
  assert.strictEqual(await pc("412.4", "2027-01-08"), "$412 Until Payday Fri, Jan 8"); assert.strictEqual(await pc("-90", "2027-01-01"), "$90 Short Before Payday Fri, Jan 1!");
  assert.strictEqual(await pc("412", "2026-12-31") + await pc("unavailable", "2027-01-08") + await pc("5", "") + await pc("unknown", "2027-01-08"), "");
  // Year in review: totals from the store, stats by source, January looks back, nothing breaks when a source fails
  const T = (y, mo, d, h) => new Date(y, mo, d, h).getTime() / 1000;
  const J = (summary, o) => ({ summary: String(summary), description: JSON.stringify(o) });
  const lists = { "todo.s": [J(2026, { m: { 11: { v: [1, 0, 0, 0] }, 12: { ksp: 7, v: [2, 1, 0, 1], tk: 10, tc: 1.5 } } }), J(2027, { m: {} })],
    "todo.c": [J("f", { t: T(2026, 11, 16, 9), kind: "fame", score: 8, cap: "<b>Roof</b>", img: "hall/a.jpg" }), J("s", { t: T(2026, 11, 20, 9), kind: "shame", score: 2, cap: "Blur", img: "../x.jpg" })],
    "todo.v": [J("v", { t: T(2026, 11, 20, 14), m: 65, cams: "A, B" }), J("w", { t: T(2026, 11, 20, 15), m: 1, cams: "A" }), J("n", { t: T(2027, 0, 1, 1), m: 1, cams: "Z" })] };
  const day = (id, y, a) => ({ [id]: a.map((v, i) => ({ start: new Date(y, 11, 1 + i).getTime(), change: v })) });
  let broken = false; const asked = [];
  const yh = { states: {}, callWS: async (q) => {
    if (q.type === "todo/item/list") return { items: lists[q.entity_id] || [] };
    if (q.type === "recorder/list_statistic_ids") { if (broken) throw new Error("x"); return [{ statistic_id: "p:1", source: "p", unit_class: null }, { statistic_id: "p:2", source: "p", unit_class: "energy" }]; }
    if (q.type === "recorder/statistics_during_period") { if (broken) throw new Error("x"); asked.push(q.statistic_ids[0]); return new Date(q.start_time).getFullYear() === 2026 ? day(q.statistic_ids[0], 2026, q.statistic_ids[0] === "p:2" ? [50, 70] : [100, 300]) : {}; }
    return { path: "/signed" + q.path };
  } };
  const cfg = { store: "todo.s", cat: { name: "Cat", log: "todo.c" }, visits: "todo.v", odometer: "sensor.o", power_source: "p", trips: [["Near", 100], ["Far", 399], ["Too Far", 5000]] };
  const yc = async () => { const y = w.document.createElement("year-review-card"); y.setConfig(cfg); w.document.body.appendChild(y); y.hass = yh; await wait(); return y; };
  now = at(2027, 0, 1, 8); const y1 = await yc(); t = txt(y1.shadowRoot);
  for (const x of ["The Year In Review2026", "7 Sightings", "8/10<b>Roof</b>", "5 Visits", "People3", "Busiest CameraA", "3 PM To 4 PM", "1 hr 5 min", "400 Miles", "reach Far (399 mi)", "Longest Day300 mi", "10 kWh · $1.50", "120 kWh", "Biggest Day70 kWh"]) assert.ok(t.includes(x), x + " | " + t);
  assert.ok(asked.includes("p:2") && !asked.includes("p:1")); assert.ok(!y1.shadowRoot.innerHTML.includes("../x"), "no path outside the photo folder");
  // Taps: a bar says its day, a photo opens large, facts open their page
  const q1 = (s) => y1.shadowRoot.querySelector(s); q1(".bars i:nth-child(2)").click(); assert.ok(/: 300$/.test(txt(q1(".pick"))) && q1(".bars i:nth-child(2)").classList.contains("on"));
  q1("figure img").click(); assert.ok(txt(q1(".ov")).includes("<b>Roof</b>Fame · 8/10")); q1(".ov button").click(); assert.ok(!q1(".ov") && !q1("[data-go]"), "no links unless set");
  y1._c = { ...cfg, links: { visits: "/v/x", truck: "javascript:1" } }; y1._render(); assert.ok([...y1.shadowRoot.querySelectorAll("[data-go]")].every((x) => x.dataset.go === "/v/x")); q1("[data-go]").click(); assert.strictEqual(w.location.pathname, "/v/x");
  y1.shadowRoot.querySelector("[data-year='2027']").click(); await wait(); assert.ok(txt(y1.shadowRoot).includes("The Year So Far2027") && !txt(y1.shadowRoot).includes("400 Miles"));
  broken = true; const y2 = await yc(); t = txt(y2.shadowRoot); assert.ok(t.includes("5 Visits") && !t.includes("Miles"));
  console.log("ok todo section, budget month and year in review"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
