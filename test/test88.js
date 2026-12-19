// Batch 1 fixes: treatment course, quarantine, rising trend, dashboard midnight, Search.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

async function boot(lists) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tank: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
    tile: (name) => [...R.querySelectorAll(".tile")].find((b) => b.textContent.includes(name)),
  });
  return h;
}

// "today" as the card sees it (ARC.todayStr with device dates, as in the app)
const today = () => { const w = new JSDOM("", { runScripts: "outside-only" }).window; w.ARC_DEVICE_DATES = true; w.eval(read("cards/shared.js")); return w.ARC.todayStr(); };
const addD = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const pr = (s) => new Date(Date.parse(s + "T00:00:00Z")).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const tk = (id, extra = {}) => rec(id[0].toUpperCase() + id.slice(1), { id, name: id[0].toUpperCase() + id.slice(1), group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 10 }], ...extra });
let n = 0;
const lg = (tankId, type, date, x = {}) => { n++; return rec(`${date} · ${type}`, { id: `l${n}`, tankId, type, date, sortKey: Date.parse(date + "T00:00:00Z") + n, ts: n, ...x }); };
(async () => {
  const T = today();
  // dose of the medicine logged any other way counts; End Course wording
  {
    const h = await boot({ tanks: [tk("alpha")], log: [lg("alpha", "treat", addD(T, -2), { id: "c1", what: "Paraguard", days: 3 }), lg("alpha", "dose", T, { what: "paraguard" })] });
    await h.open("Alpha");
    assert.ok(txt(h.R.querySelector(".treat")).includes("✅ Dosed Today") && !h.R.querySelector("[data-tdose]"), "a plain dose of the same medicine counts");
    h.R.querySelector("[data-tend]").click(); await tick(120);
    assert.strictEqual(h.last(), "✅ Course Ended", "toast: " + h.last());
    assert.strictEqual(logs(h).find((x) => x.treatEnd === "c1").note, "Finished Paraguard", "last day: Finished");
    // a dose from before the course doesn't count
    const h2 = await boot({ tanks: [tk("alpha")], log: [lg("alpha", "treat", addD(T, -1), { id: "c1", what: "Paraguard", days: 3 }), lg("alpha", "dose", addD(T, -3), { what: "Paraguard" })] });
    await h2.open("Alpha");
    assert.ok(h2.R.querySelector("[data-tdose]"), "an old dose doesn't count");
    h2.R.querySelector("[data-tend]").click(); await tick(120);
    assert.strictEqual(logs(h2).find((x) => x.treatEnd === "c1").note, "Ended Paraguard Early");
  }
  // Edit Entry: Days 0 refused
  {
    const h = await boot({ tanks: [tk("alpha")], log: [lg("alpha", "treat", T, { id: "c1", what: "Paraguard", days: 3 })] });
    await h.open("Alpha");
    h.R.querySelector("[data-editlog]").click(); await tick();
    h.set("le_days", "0"); h.$("lesave").click(); await tick(100);
    assert.ok(h.last().startsWith("⚠️") && /Course Length/.test(h.last()), h.last());
    assert.strictEqual(logs(h).find((x) => x.type === "treat").days, 3, "days kept");
  }
  // rising trend: WC after the last reading, old readings, alerts off
  {
    const ds = [-12, -8, -4].map((n) => addD(T, n)), up = (tid, d3 = ds) => d3.map((d, i) => lg(tid, "test", d, { p_no3: [5, 10, 20][i] }));
    const old = [-60, -50, -40].map((n) => addD(T, n));
    const h = await boot({ tanks: [tk("rise"), tk("after"), tk("old")], log: [...up("rise"), ...up("after"), lg("after", "wc", addD(T, -2), { pct: 30 }), ...up("old", old)] });
    assert.ok(txt(h.tile("Rise")).includes("📈 Nitrate Rising"), "still rising");
    assert.ok(!txt(h.tile("After")).includes("Rising"), "a water change after the last reading clears it");
    assert.ok(!txt(h.tile("Old")).includes("Rising"), "readings over 30 days old don't warn");
    h.card._show = (k) => k !== "alerts"; h.card._render();
    assert.ok(!h.tile("Rise").className.includes("st-due"), "alerts off: not coloured: " + h.tile("Rise").className);
    delete h.card._show; h.card._render();
    assert.ok(h.tile("Rise").className.includes("st-due"), "alerts on: coloured");
  }
  // Doses Due uses 🧪
  {
    const h = await boot({ tanks: [tk("alpha", { doses: [{ what: "Prime", every: 3 }], started: addD(T, -3) })] });
    const t = txt(h.tile("Alpha"));
    assert.ok(t.includes("🧪 Dose Due") && !t.includes("💊 Dose"), t);
  }
  // quarantine: days 0 refused; a hand-added row starts today
  {
    const h = await boot({ tanks: [tk("qt", { quarantine: true, qDays: 28, livestock: [{ name: "Neon", count: 6 }] })], log: [lg("qt", "added", addD(T, -40), { what: "Neon", count: 6 })] });
    await h.open("Qt");
    h.$("editbtn").click(); await tick();
    h.set("ed_qDays", "0"); h.$("edsave").click(); await tick(100);
    assert.ok(h.last().startsWith("⚠️") && /Quarantine Days/.test(h.last()), h.last());
    h.set("ed_qDays", "28");
    h.R.querySelector("[data-add=\"ls\"], #addls, [data-addrow=\"ls\"]")?.click();
    const add = [...h.R.querySelectorAll("button")].find((b) => /Add Livestock/.test(b.textContent)); assert.ok(add, "add button"); add.click(); await tick();
    const rows = [...h.R.querySelectorAll('.erow[data-row="ls"]')], row = rows[rows.length - 1];
    row.querySelector(".r-name").value = "Pleco"; row.querySelector(".r-count").value = "2";
    h.$("edsave").click(); await tick(150);
    const row2 = h.tank("Qt").livestock.find((x) => x.name === "Pleco");
    // with a count it is logged as Added (W1 12), which starts its quarantine; without one it gets qSince
    assert.ok(row2 && row2.count === 2 && h.st.lists.log.map((x) => P(x.description)).some((d) => d.type === "added" && d.what === "Pleco" && d.date === T), "Added logged: " + J(row2));
    assert.ok(txt(h.R).includes("28 Days Left") || txt(h.R).includes("Clear On"), "quarantine line for the new row");
  }
  // dashboard left open past midnight redraws
  {
    const h = await boot({ tanks: [tk("alpha")], log: [lg("alpha", "treat", addD(T, -1), { id: "c1", what: "Paraguard", days: 3 })] });
    assert.ok(txt(h.tile("Alpha")).includes("Day 2 Of 3"));
    h.card._today = addD(T, -1); // the page was drawn yesterday
    let n = 0; const rr = h.card._render.bind(h.card); h.card._render = () => { n++; return rr(); };
    h.card.hass = { ...h.card._hass };
    assert.ok(n >= 1, "a new hass on a new day redraws");
    n = 0; h.card.hass = { ...h.card._hass };
    assert.strictEqual(n, 0, "and not again the same day");
  }
  // Search
  {
    const tanks = [tk("cafe", { name: "Café Shrimp", livestock: [{ name: "Plécostomus", count: 2 }, { name: "Neon", count: 5 }], plants2: [{ id: "p1", name: "Java Fern", cells: [] }] })];
    const log = [lg("cafe", "note", addD(T, -1), { note: "dead neon found" }), lg(null, "note", addD(T, -2), { note: "bought a gravel vac" })];
    const h = await boot({ tanks, log });
    const sm = (q) => h.w.ARC.searchModel(h.card._model(), q);
    assert.ok(sm("cafe").groups.tanks.length === 1 && sm("pleco").groups.livestock.length === 1, "accent folding");
    assert.ok(sm("cafe\u0301").groups.tanks.length === 1, "decomposed accent");
    assert.ok(sm("neon cafe").groups.livestock.length === 1 && sm("fern cafe").groups.plants.length === 1, "rows match the tank name too");
    // cap per group
    const many = []; for (let i = 0; i < 60; i++) many.push(tk(`t${i}`, { livestock: [{ name: "Neon Tetra", count: 1 }] }));
    const h2 = await boot({ tanks: many, log: [lg("t1", "note", T, { note: "dead neon" })] });
    const r = h2.w.ARC.searchModel(h2.card._model(), "neon");
    assert.ok(r.groups.livestock.length === 50 && r.groups.log.length === 1, "log not hidden by livestock: " + r.groups.log.length);
    // result rows are styled in the fish theme
    assert.ok(/\.offrow\s*\{/.test(h.R.querySelector("style").textContent), "offrow styled");
    // General entry: inline editor in the search popup; Back keeps the query
    h.$("searchbtn").click(); await tick();
    h.set("sq", "gravel"); await tick();
    h.R.querySelector("[data-sle]").click(); await tick();
    assert.ok(h.$("le_note") && h.$("sq"), "editor opens inside the search popup");
    assert.strictEqual(h.R.querySelectorAll("#le_note").length, 1, "one editor");
    h.set("le_note", "bought a big gravel vac"); h.$("lesave").click(); await tick(120);
    assert.ok(logs(h).some((x) => x.note === "bought a big gravel vac"), "saved");
    assert.ok(h.$("sq") && h.$("sq").value === "gravel", "still in the search with the query");
    // a tank result, then Back to the results
    h.set("sq", "neon"); await tick();
    h.R.querySelector("[data-sopen][data-sle]").click(); await tick();
    assert.ok(h.$("le_note"), "log editor of the tank popup");
    h.$("close").click(); await tick(); // closes the editor
    h.$("close").click(); await tick(); // back to the search
    assert.ok(h.$("sq") && h.$("sq").value === "neon" && h.$("sres").textContent.includes("Cafe"), "Back returns to the search");
    // a plant result opens its history
    h.set("sq", "fern"); await tick();
    h.R.querySelector("[data-splant]").click(); await tick();
    assert.ok(h.R.querySelector("#plhistclose"), "plant history is open");
    h.card.remove();
  }
  // opening a log result far down the history doesn't draw it all
  {
    const log = []; for (let i = 0; i < 80; i++) log.push(lg("alpha", "note", addD(T, -i - 1), { note: `entry ${i}` }));
    const h = await boot({ tanks: [tk("alpha")], log });
    h.$("searchbtn").click(); await tick();
    h.set("sq", "entry 70"); await tick();
    h.R.querySelector("[data-sle]").click(); await tick();
    const lines = h.R.querySelectorAll(".logline, .logedit").length;
    assert.ok(lines > 0 && lines <= 14, "only the neighbourhood is drawn: " + lines);
    assert.ok(h.$("le_note"), "editor is open");
  }
  console.log("test88 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
