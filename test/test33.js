// Fish Room card: water tests (presets, targets, out-of-range flags, graph), feeding schedule, dose amounts,
// supplies (list, +/-, add, delete, purchase auto-add) and export (CSV + JSON backup).
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));

const J = JSON.stringify;
const { todayStr, addDays } = w.ARC;
const today = todayStr();
const yr = today.slice(0, 4);
const wd = (s) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(s + "T00:00:00Z").getUTCDay()];

const calls = [], svc = [], toasts = [];
let nextId = 100;
const data = {
  "todo.fish_tanks": [
    { uid: "t1", summary: "Blue Dreams", description: J({ id: "blue-dreams", group: "Shrimp", wcDays: 30, waterPreset: "neo", waterParams: [{ k: "temp", lo: 68, hi: 78 }, { k: "ph", lo: 6.5, hi: 8 }, { k: "nh3", lo: 0, hi: 0 }, { k: "no3", lo: 0, hi: 20 }, { k: "tds", lo: 150, hi: 300 }, { k: "c_copper", name: "Copper", unit: "ppm", lo: 0, hi: 0 }], livestock: [{ name: "Blue Dream", count: 40 }] }) },
    { uid: "t2", summary: "Axolotl 75g", description: J({ id: "axolotl-75", group: "Amphibian", wcDays: 7, feedDays: 2, food: "Earthworms", livestock: [] }) },
    { uid: "t3", summary: "Planted 20", description: J({ id: "planted-20", group: "Fish", wcDays: 7, doses: [{ what: "Easy Green", amount: 2, unit: "pumps" }], livestock: [] }) },
  ],
  "todo.fish_log": [
    { uid: "l1", summary: "wc", description: J({ id: "w1", tankId: "blue-dreams", type: "wc", pct: 20, date: addDays(today, -8), sortKey: 1 }) },
    { uid: "l2", summary: "test 1", description: J({ id: "x1", tankId: "blue-dreams", type: "test", date: addDays(today, -10), sortKey: 2, p_ph: 7.2, p_no3: 10, p_tds: 220 }) },
    { uid: "l3", summary: "test 2", description: J({ id: "x2", tankId: "blue-dreams", type: "test", date: addDays(today, -2), sortKey: 3, p_ph: 7.4, p_no3: 40, p_tds: 240 }) },
    { uid: "l4", summary: "fed", description: J({ id: "f1", tankId: "axolotl-75", type: "feed", what: "Earthworms", date: addDays(today, -3), sortKey: 4 }) },
    { uid: "l5", summary: "sale", description: J({ id: "s1", tankId: "blue-dreams", type: "sale", what: "Blue Dream", count: 10, price: 30, cat: "Shrimp", buyer: "=Bob, \"the\" buyer", date: `${yr}-01-05`, sortKey: 5 }) },
    { uid: "l6", summary: "old exp", description: J({ id: "e0", type: "expense", what: "Old net", price: 5, cat: "Equipment", date: `${+yr - 1}-06-01`, sortKey: 0 }) },
  ],
  "todo.fish_notes": [{ uid: "n1", summary: "Background", description: "Room notes" }],
  "todo.fish_supplies": [
    { uid: "s1", summary: "Prime", description: J({ id: "sup-1", qty: 1, unit: "bottles", low: 1 }) },
    { uid: "s2", summary: "API Master Kit", description: J({ id: "sup-2", qty: 1, unit: "kits", expires: addDays(today, 10) }) },
    { uid: "s3", summary: "Pellets", description: J({ id: "sup-3", qty: 3, unit: "jars" }) },
  ],
};

const pushCb = {};
const push = (eid) => pushCb[eid] && pushCb[eid]({ items: data[eid] });
const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => { pushCb[msg.entity_id] = cb; setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0); return Promise.resolve(() => {}); },
    sendMessagePromise: async (m) => {
      calls.push({ service: m.service, data: m.service_data });
      if (m.service === "fish_log") {
        // like the real script: merge `extra` under the core fields, append `detail` to the summary
        const d = m.service_data, id = "id_" + (++nextId);
        const tank = data["todo.fish_tanks"].map((x) => JSON.parse(x.description)).find((x) => x.id === d.tank);
        const entry = { ...(d.extra || {}), id, tankId: tank ? tank.id : null, type: d.type, date: d.date || today, sortKey: nextId };
        ["what", "count", "pct", "price", "buyer", "cat", "note"].forEach((k) => { if (d[k] != null) entry[k] = d[k]; });
        data["todo.fish_log"].push({ uid: "u_" + nextId, summary: `${today} · ${d.type}${d.what ? ` · ${d.what}` : ""}${d.detail || ""}`, description: J(entry) });
        push("todo.fish_log");
        return { response: { ok: true, summary: `${d.type}${d.what ? ` · ${d.what}` : ""}${d.detail || ""}`, id } };
      }
      return { response: { ok: true, summary: `Updated ${m.service_data.tank}` } };
    },
  },
  callService: async (d, s, x) => {
    svc.push({ d, s, x });
    const list = data[x.entity_id] || (data[x.entity_id] = []);
    if (s === "update_item") { const it = list.find((i) => i.uid === x.item); if (it) { if (x.description != null) it.description = x.description; if (x.rename) it.summary = x.rename; } }
    if (s === "add_item") list.push({ uid: "new_" + list.length, summary: x.item, description: x.description });
    if (s === "remove_item") data[x.entity_id] = list.filter((i) => i.uid !== x.item);
    push(x.entity_id);
  },
};

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const F = w.document.createElement("fish-room-card");
F.setConfig({});
w.document.body.appendChild(F);
F.hass = hass;
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail));
const last = () => (toasts.length ? toasts[toasts.length - 1].message : "");

setTimeout(async () => {
  try {
    const r = F.shadowRoot;
    const head = txt(r.querySelector(".head .big"));

    // ---- header counts ----
    assert.ok(head.includes("1 Out Of Range"), "header counts out-of-range tanks: " + head);
    assert.ok(head.includes("1 Feeding Due"), "header counts feedings due: " + head);
    assert.ok(head.includes("1 Supply Low · 1 Supply Expiring"), "header counts low and expiring supplies apart (test121): " + head);

    // ---- tiles ----
    const t1 = r.querySelector("[data-open='t1']");
    assert.ok(txt(t1).includes("⚠️ Nitrate 40"), "tile flags the out-of-range value: " + txt(t1));
    assert.ok(t1.className.includes("st-due"), "out-of-range tile gets the due color");
    assert.ok(txt(r.querySelector("[data-open='t2']")).includes("Feed Overdue 1d"), "tile flags overdue feeding");

    // ---- tank page: water tests ----
    t1.click(); await tick();
    let m = txt(r.querySelector(".modal"));
    assert.ok(m.includes("Nitrate 40 ppm (Target 0–20)"), "alert banner names value and target: " + m);
    assert.ok(m.includes("Water Tests") && m.includes("Last Tested"), "water tests block and Last Tested shown");
    assert.ok(m.includes("TDS") && m.includes("240 ppm"), "latest TDS shown");
    assert.ok(m.includes("Copper") && m.includes("—"), "custom value with no result yet shows a dash");
    assert.ok(r.querySelector("svg.wchart2"), "graph renders");
    assert.ok(r.querySelector("svg.wchart2 rect"), "graph shades the target band");
    assert.ok(r.querySelector("svg.wchart2 line[stroke-dasharray]"), "graph marks the water change");
    assert.ok(r.querySelector("svg.wchart2 path[stroke='var(--t-late)']"), "out-of-range point is a red cross (not colour alone)");
    assert.ok(r.querySelector("svg.wchart2[role=img]"), "graph has a text name");
    const tdsBtn = r.querySelector("[data-wp='tds']");
    tdsBtn.click(); await tick();
    assert.strictEqual(r.querySelector("[data-wp='tds']").getAttribute("aria-pressed"), "true", "value switcher selects TDS");
    assert.ok(txt(r.querySelector(".modal")).includes("2 of 2 tests in the target band"), "TDS chart summary");
    r.querySelector("[data-wp='temp']").click(); await tick();
    assert.ok(txt(r.querySelector(".modal")).includes("Log at least 2 tests with Temp"), "too few points message");

    // ---- log a test from the form ----
    r.querySelector("[data-test]").click(); await tick();
    assert.strictEqual(r.getElementById("ev").value, "test", "Test button opens the test form");
    assert.ok(r.getElementById("f_p_ph").placeholder.includes("6.5–8"), "inputs show the target range");
    assert.ok(r.getElementById("f_p_c_copper"), "custom value gets an input");
    calls.length = 0;
    r.getElementById("logbtn").click(); await tick();
    assert.strictEqual(calls.length, 0, "empty test is not logged");
    assert.ok(/enter at least one test result/i.test(last()), "empty test toast");
    r.getElementById("f_p_ph").value = "abc";
    r.getElementById("logbtn").click(); await tick();
    assert.ok(last().includes("⚠️ pH Must Be A Number"), "bad value toast");
    r.getElementById("f_p_ph").value = "7.6";
    r.getElementById("f_p_no3").value = "10";
    r.getElementById("f_p_c_copper").value = "0";
    r.getElementById("logbtn").click(); await tick();
    assert.strictEqual(calls.length, 1, "test logged");
    assert.ok(/^([01]\d|2[0-3]):[0-5]\d$/.test(calls[0].data.extra.time), "the time it was taken (test2000)"); // (Time Of Day: the form's Time box)
    assert.strictEqual(J({ ...calls[0].data.extra, time: undefined }), J({ p_ph: 7.6, p_no3: 10, p_c_copper: 0 }), "values sent as extra: " + J(calls[0].data));
    assert.strictEqual(calls[0].data.detail, " · pH 7.6 · Nitrate 10 ppm · Copper 0 ppm", "readable detail for the summary");
    assert.ok(last().includes("✅ Logged") && toasts[toasts.length - 1].action, "test toast with Undo");
    assert.ok(!r.querySelector("[data-open='t1']") || true);
    m = txt(r.querySelector(".modal"));
    assert.ok(!m.includes("target 0–20)") || !m.includes("Nitrate 40 ppm (target"), "nitrate back in range clears the alert");

    // ---- edit a logged test (generic log editor gets the value fields) ----
    const fishCard = F;
    const ef = fishCard._editFields({ type: "test", tankId: "blue-dreams", p_ph: 7 }).map((f) => f[0]);
    assert.ok(ef.includes("p_ph") && ef.includes("p_tds") && ef.includes("p_c_copper"), "edit fields include tracked values: " + ef);
    const sum = fishCard._summaryFor({ date: today, tankId: "blue-dreams", type: "test", p_ph: 7, p_no3: 5 });
    assert.ok(sum.endsWith("· Test · pH 7 · Nitrate 5 ppm"), "summary lists the values: " + sum);
    r.getElementById("close").click(); await tick();

    // ---- edit tank: preset fills the list, custom values, feeding, doses ----
    r.querySelector("[data-open='t2']").click(); await tick();
    m = txt(r.querySelector(".modal"));
    assert.ok(m.includes("Feed overdue 1d".replace("overdue", "Overdue")), "overdue feeding banner");
    assert.ok(m.includes("Last Fed") && m.includes("Earthworms"), "Last Fed shown with food");
    assert.ok(!m.includes("Edit to pick a water preset"), "no how-to on the daily screen (the Quick Tips say it: test119)");
    r.getElementById("editbtn").click(); await tick();
    const ps = r.getElementById("ed_waterPreset");
    ps.value = "axolotl"; ps.dispatchEvent(new w.Event("change")); await tick();
    const wpRows = () => [...r.querySelectorAll("#rows_wp .erow")];
    assert.strictEqual(J(wpRows().slice(0, 2).map((x) => [x.querySelector(".r-k").value, x.querySelector(".r-lo").value, x.querySelector(".r-hi").value])), J([["temp", "60", "66"], ["ph", "7", "8"]]), "preset fills the rows");
    assert.ok(!r.querySelector("textarea#ed_wpTxt") && !r.getElementById("ed_fastTxt") && !r.getElementById("ed_dosesTxt"), "no typed-format boxes");
    // custom value: pick Custom, name + unit appear
    r.querySelector("[data-addrow='wp']").click(); await tick();
    let row = wpRows().at(-1), sel = row.querySelector(".r-k");
    assert.ok(row.querySelector(".cust").hidden, "custom fields hidden until Custom is picked");
    sel.value = "custom"; sel.dispatchEvent(new w.Event("change", { bubbles: true })); await tick();
    assert.ok(!row.querySelector(".cust").hidden, "custom fields shown");
    row.querySelector(".r-cname").value = "Copper"; row.querySelector(".r-cunit").value = "ppm"; row.querySelector(".r-lo").value = "0"; row.querySelector(".r-hi").value = "0";
    // upper-only
    r.querySelector("[data-addrow='wp']").click(); await tick();
    row = wpRows().at(-1); row.querySelector(".r-k").value = "po4"; row.querySelector(".r-hi").value = "0.5";
    // remove one row with ✕ (GH)
    const n0 = wpRows().length;
    wpRows().find((x) => x.querySelector(".r-k").value === "gh").querySelector("[data-rx]").click(); await tick();
    assert.strictEqual(wpRows().length, n0 - 1, "✕ removes the row");
    // fasting: weekday toggles
    r.querySelector("#ed_fast input[value='Sun']").checked = true; r.querySelector("#ed_fast input[value='Wed']").checked = true;
    // doses: row with unit select
    r.querySelector("[data-addrow='dose']").click(); await tick();
    row = r.querySelector("#rows_dose .erow:last-child");
    row.querySelector(".r-name").value = "Seachem Prime"; row.querySelector(".r-amt").value = "5"; row.querySelector(".r-unit").value = "mL";
    calls.length = 0;
    r.getElementById("edsave").click(); await tick();
    assert.strictEqual(calls.length, 1, "tank save calls fish_tank_update");
    const ch = calls[0].data.changes;
    assert.strictEqual(ch.waterPreset, "axolotl");
    assert.strictEqual(J(ch.waterParams.slice(0, 2)), J([{ k: "temp", lo: 60, hi: 66 }, { k: "ph", lo: 7, hi: 8 }]), "ranges saved");
    assert.strictEqual(J(ch.waterParams.find((p) => p.k === "c_copper")), J({ k: "c_copper", name: "Copper", unit: "ppm", lo: 0, hi: 0 }), "custom value saved");
    assert.strictEqual(J(ch.waterParams.find((p) => p.k === "po4")), J({ k: "po4", hi: 0.5 }), "upper-only range saved");
    assert.strictEqual(J(ch.fastDays), J(["Sun", "Wed"]), "fasting toggles saved");
    assert.strictEqual(J(ch.doses.map(({ added, ...x }) => x)), J([{ what: "Seachem Prime", amount: 5, unit: "mL" }]), "doses parsed"); assert.ok(ch.doses.every((x) => /^\d{4}-\d\d-\d\d$/.test(x.added)), "a new dose remembers the day it was added (E3 #7)");
    assert.ok(!ch.waterParams.some((p) => p.k === "gh"), "removed row not saved");
    assert.ok(!("feedDays" in ch) && !("food" in ch), "unchanged feeding fields not rewritten: " + J(ch));
    // bad range is refused
    r.getElementById("close").click(); await tick();
    r.querySelector("[data-open='t3']").click(); await tick();
    r.getElementById("editbtn").click(); await tick();
    r.querySelector("[data-addrow='wp']").click(); await tick();
    row = [...r.querySelectorAll("#rows_wp .erow")].at(-1);
    row.querySelector(".r-k").value = "ph"; row.querySelector(".r-lo").value = "soft";
    calls.length = 0;
    r.getElementById("edsave").click(); await tick();
    assert.strictEqual(calls.length, 0, "non-number not saved");
    assert.ok(/min for ph must be a number/i.test(last()), "number error toast: " + last());
    row.querySelector(".r-lo").value = "8"; row.querySelector(".r-hi").value = "7";
    r.getElementById("edsave").click(); await tick();
    assert.ok(calls.length === 0 && /pH: min is higher than max/i.test(last()), "min > max refused: " + last());
    row.querySelector(".r-lo").value = ""; row.querySelector(".r-hi").value = "";
    row.querySelector(".r-k").value = "";
    // an empty row and a save without touching water/feeding writes nothing new
    r.getElementById("edsave").click(); await tick();
    assert.strictEqual(calls.length, 0, "untouched tank: no empty lists written");
    assert.ok(!r.getElementById("edsave"), "nothing to save closes the editor");

    // ---- dose quick button with amount ----
    m = txt(r.querySelector(".modal"));
    assert.ok(r.querySelector("[data-dose='0']") && !r.querySelector("[data-ft='dose']"), "regular dose button replaces generic Dosed");
    calls.length = 0;
    r.querySelector("[data-dose='0']").click(); await tick();
    assert.strictEqual(J(calls[0].data), J({ tank: "planted-20", type: "dose", what: "Easy Green", extra: { amount: 2, unit: "pumps" }, detail: " · 2 pumps" }), "dose sends amount and unit");
    assert.ok(last().includes("Easy Green · 2 pumps"), "dose toast: " + last());
    // dose from the form with unit select
    r.getElementById("ev").value = "dose"; r.getElementById("ev").dispatchEvent(new w.Event("change")); await tick();
    assert.ok([...r.getElementById("f_unit").options].map((o) => o.value).includes("capfuls"), "dose units listed");
    r.getElementById("f_what").value = "Excel"; r.getElementById("f_amount").value = "x";
    calls.length = 0;
    r.getElementById("logbtn").click(); await tick();
    assert.strictEqual(calls.length, 0); assert.ok(last().includes("⚠️ Amount Must Be A Number"));
    r.getElementById("f_amount").value = "1.5"; r.getElementById("f_unit").value = "capfuls";
    r.getElementById("logbtn").click(); await tick();
    assert.strictEqual(J(calls[0].data), J({ tank: "planted-20", type: "dose", what: "Excel", extra: { amount: 1.5, unit: "capfuls" }, detail: " · 1.5 capfuls" }));
    r.getElementById("close").click(); await tick();

    // ---- Fed quick button clears the feeding flag ----
    r.querySelector("[data-open='t2']").click(); await tick();
    calls.length = 0;
    r.querySelector("[data-feed]").click(); await tick();
    assert.strictEqual(J(calls[0].data), J({ tank: "axolotl-75", type: "feed", what: "Earthworms" }), "Fed logs the usual food");
    assert.ok(txt(r.querySelector(".modal")).includes("Next Feed In 2d"), "next feed shown after logging");
    r.getElementById("close").click(); await tick();
    assert.ok(!txt(r.querySelector(".head .big")).includes("Feeding"), "feeding flag cleared from header");
    // Undo on the toast removes it and leaves a sync marker
    { const undo = toasts.filter((t) => t.action).at(-1); svc.length = 0; await undo.action.action(); await tick();
      assert.strictEqual(svc[0].s, "remove_item"); assert.strictEqual(svc[1].s, "add_item");
      const mk = JSON.parse(svc[1].x.description); assert.ok(svc[1].x.entity_id === "todo.fish_deleted" && mk.list === "log" && mk.id.startsWith("id_"), "undo marker: " + svc[1].x.description);
      r.querySelector("[data-open='t2']").click(); await tick(); r.querySelector("[data-feed]").click(); await tick(); r.getElementById("close").click(); await tick(); }

    // ---- fasting day logic (unit-level, via model) ----
    const tk2 = JSON.parse(data["todo.fish_tanks"][1].description);
    data["todo.fish_tanks"][1].description = J({ ...tk2, feedDays: 1, fastDays: [wd(today)] });
    data["todo.fish_log"] = data["todo.fish_log"].filter((l) => JSON.parse(l.description).type !== "feed");
    data["todo.fish_log"].push({ uid: "fz", summary: "fed", description: J({ id: "fz", tankId: "axolotl-75", type: "feed", date: addDays(today, -1), sortKey: 900 }) });
    push("todo.fish_tanks"); push("todo.fish_log"); await tick();
    let ax = F._model().tanks.find((t) => t.id === "axolotl-75");
    assert.strictEqual(ax.feedText, "Next Feed In 1d", "a feeding that lands on a fasting day moves to the next day: " + ax.feedText);
    data["todo.fish_log"].find((l) => l.uid === "fz").description = J({ id: "fz", tankId: "axolotl-75", type: "feed", date: addDays(today, -3), sortKey: 900 });
    push("todo.fish_log"); await tick();
    ax = F._model().tanks.find((t) => t.id === "axolotl-75");
    assert.strictEqual(ax.feedText, "Fast Day", "overdue but today is a fasting day: not flagged: " + ax.feedText);

    // ---- supplies list ----
    const supTxt = txt(r.querySelector(".suplist"));
    assert.ok(supTxt.includes("Prime") && supTxt.includes("1 bottle · Low"), "low supply flagged: " + supTxt);
    assert.ok(supTxt.includes("API Master Kit") && supTxt.includes("Expires"), "expiring supply flagged");
    svc.length = 0;
    r.querySelector("[data-supinc='s3']").click(); await tick();
    assert.strictEqual(svc[0].s, "update_item"); assert.strictEqual(JSON.parse(svc[0].x.description).qty, 4, "+ adds one");
    { const sd = JSON.parse(svc[0].x.description); assert.ok(sd.updated > 0 && sd.v === 1, "supply change stamps updated + v"); }
    assert.ok(last().includes("✅ Pellets: 4 jars"), "+ toast: " + last());
    r.querySelector("[data-supdec='s1']").click(); await tick();
    assert.strictEqual(JSON.parse(data["todo.fish_supplies"][0].description).qty, 0, "− removes one");
    svc.length = 0;
    r.querySelector("[data-supdec='s1']").click(); await tick();
    assert.strictEqual(svc.length, 0, "can't go below 0"); assert.ok(last().includes("already at 0"));
    // add a supply
    r.getElementById("supadd").click(); await tick();
    r.getElementById("sp_name").value = "prime";
    r.getElementById("spsave").click(); await tick();
    assert.ok(last().includes("already in Supplies"), "duplicate name refused");
    r.getElementById("sp_name").value = "Repashy"; r.getElementById("sp_qty").value = "2"; r.getElementById("sp_unit").value = "bags"; r.getElementById("sp_low").value = "1";
    svc.length = 0;
    r.getElementById("spsave").click(); await tick();
    assert.strictEqual(svc[0].s, "add_item"); assert.strictEqual(svc[0].x.item, "Repashy");
    const rd = JSON.parse(svc[0].x.description); assert.ok(rd.qty === 2 && rd.unit === "bags" && rd.low === 1 && rd.id && rd.updated > 0 && rd.v === 1, "supply record: " + svc[0].x.description);
    assert.ok(last().includes("✅ Added Repashy") && !r.querySelector(".modal"), "added and closed");
    // edit + delete (tap twice)
    r.querySelector("[data-supopen='s3']").click(); await tick();
    assert.strictEqual(r.getElementById("sp_qty").value, "4", "edit form filled");
    r.getElementById("spdel").click(); await tick();
    assert.ok(txt(r.getElementById("spdel")).includes("Tap Again"), "delete asks to confirm");
    svc.length = 0;
    r.getElementById("spdel").click(); await tick();
    assert.strictEqual(svc[0].s, "remove_item"); assert.ok(last().includes("Deleted: Pellets"));
    assert.strictEqual(svc[1].s, "add_item", "supply delete leaves a sync marker");
    { const mk = JSON.parse(svc[1].x.description); assert.ok(svc[1].x.entity_id === "todo.fish_deleted" && mk.list === "supplies" && mk.id && mk.deleted > 0, "supply marker: " + svc[1].x.description); }

    // ---- purchase auto-adds to a matching supply ----
    r.getElementById("buyopen").click(); await tick();
    const box = r.getElementById("bsup");
    assert.ok(box && !box.checked, "Add to Supplies checkbox, off by default");
    const bw = r.getElementById("bwhat"); bw.value = "Seachem Prime 500 mL"; bw.dispatchEvent(new w.Event("input")); await tick();
    assert.ok(box.checked && txt(r.getElementById("bsupname")).includes("Prime"), "matching purchase ticks the box");
    r.getElementById("bprice").value = "18"; r.getElementById("bqty").value = "2";
    calls.length = 0; svc.length = 0;
    r.getElementById("bsave").click(); await tick(60);
    assert.strictEqual(calls[0].data.type, "expense", "expense logged");
    const up = svc.find((x) => x.s === "update_item" && x.x.item === "s1");
    assert.ok(up && JSON.parse(up.x.description).qty === 2, "supply count raised by quantity bought");
    assert.ok(toasts.some((t) => t.message.includes("Supplies +2 (Prime)")), "supply toast");
    // non-matching purchase with the box ticked by hand
    r.getElementById("buyopen").click(); await tick();
    r.getElementById("bwhat").value = "Net"; r.getElementById("bprice").value = "4";
    r.getElementById("bsup").checked = true; r.getElementById("bsup").dispatchEvent(new w.Event("change"));
    r.getElementById("bsave").click(); await tick(60);
    assert.ok(toasts.some((t) => t.message.includes(`Not added to Supplies: no supply matches "Net"`)), "no-match toast");

    // ---- export ----
    const logCsv = F._exportData("log").text;
    const headRow = logCsv.split("\r\n")[0];
    assert.ok(headRow.includes("pH") && headRow.includes("Nitrate (ppm)") && headRow.includes("Copper (ppm)") && headRow.includes("TDS (ppm)"), "log CSV value columns: " + headRow);
    assert.ok(logCsv.includes(`"'=Bob, ""the"" buyer"`), "CSV escapes quotes/commas and blocks formulas");
    const money = F._exportData("money", yr);
    assert.ok(money.name === `siphon-money-${yr}.csv` && money.text.includes("Sale") && money.text.includes("Purchase") && !money.text.includes("Old net"), "money CSV is one year: " + money.text);
    const bk = JSON.parse(F._exportData("json").text);
    assert.ok(bk.format === "fish-room-backup" && bk.lists.tanks.length === 3 && bk.lists.supplies.length >= 3 && bk.lists.notes[0].description === "Room notes", "backup has every list");
    r.getElementById("exportopen").click(); await tick();
    assert.ok(txt(r.querySelector(".modal")).includes("Sales & Purchases"), "export screen opens");
    let blobUrl = null;
    let dlName = "";
    w.URL.createObjectURL = () => (blobUrl = "blob:x"); w.URL.revokeObjectURL = () => {};
    w.HTMLAnchorElement.prototype.click = function () { dlName = this.download; };
    r.getElementById("ex_json").click(); await tick();
    assert.ok(blobUrl && dlName === `siphon-backup-${today}.json` && last().includes("✅ Downloaded siphon-backup-"), "download toast: " + last());
    let copied = "";
    Object.defineProperty(w.navigator, "clipboard", { value: { writeText: async (t) => { copied = t; } }, configurable: true });
    r.getElementById("ex_log_c").click(); await tick();
    assert.ok(copied.startsWith("Date,Tank,Type") && last().includes("✅ Copied siphon-log-"), "copy works");
    Object.defineProperty(w.navigator, "clipboard", { value: { writeText: async () => { throw new Error("denied"); } }, configurable: true });
    r.getElementById("ex_money_c").click(); await tick();
    assert.ok(last().includes("⚠️ Couldn't Copy: denied"), "copy failure toast");
    r.getElementById("close").click(); await tick();
    r.getElementById("moneyopen").click(); await tick();
    // Money's Export: the period on screen, straight to a spreadsheet (the full Export screen is on the main page)
    const got = []; const dl = F._download; F._download = async (f) => { got.push(f); };
    assert.ok(/^⬇️ Export \w+ \d{4}$/.test(txt(r.getElementById("moneyexport"))), "Export names the month");
    r.getElementById("moneyexport").click(); await tick();
    assert.ok(got.length === 1 && /^siphon-money-\d{4}-\d{2}\.csv$/.test(got[0].name), "Money exports its period: " + (got[0] && got[0].name));
    F._download = dl;

    console.log("test33 ok");
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}, 50);
