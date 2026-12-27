// Feature batch 1: Treatment Course (5), Quarantine Tank (6), rising water-test trend (7), dose history + fertiliser words (3).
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
  // ---- 5. Treatment Course ----
  {
    const h = await boot({ tanks: [tk("alpha")], log: [lg("alpha", "treat", addD(T, -2), { id: "c1", what: "Paraguard", days: 5, amount: 5, unit: "mL" })] });
    assert.ok(txt(h.tile("Alpha")).includes("💊 Paraguard Day 3 Of 5"), "tile badge: " + txt(h.tile("Alpha")));
    assert.ok(txt(h.R.querySelector(".big")).includes("1 Treatment Due") || txt(h.R).includes("1 Treatment Due"), "header summary counts it");
    let ds = h.card.dueSchedule(7);
    assert.strictEqual(J(ds.map((x) => x.date)), J([T, addD(T, 1), addD(T, 2)]), "due each remaining day of the course: " + J(ds));
    assert.ok(ds.every((x) => x.text === "1 Treatment Due"), J(ds));
    await h.open("Alpha");
    const box = h.R.querySelector(".treat");
    assert.ok(box && txt(box).includes("Treatment") && txt(box).includes("Day 3 Of 5"), "Treatment box: " + txt(box));
    h.R.querySelector("[data-tdose]").click(); await tick(120);
    assert.ok(h.last().startsWith("✅"), "Dosed Today toasts: " + h.last());
    const dose = logs(h).find((x) => x.type === "dose");
    assert.ok(dose && dose.what === "Paraguard" && dose.treat === "c1" && dose.amount === 5 && dose.unit === "mL", "dose entry tied to the course: " + J(dose));
    assert.ok(txt(h.R.querySelector(".treat")).includes("✅ Dosed Today") && !h.R.querySelector("[data-tdose]"), "dosed today shown");
    ds = h.card.dueSchedule(7);
    assert.strictEqual(J(ds.map((x) => x.date)), J([addD(T, 1), addD(T, 2)]), "today no longer due: " + J(ds));
    // End Course: a note with treatEnd; the course stops everywhere, counts untouched
    h.R.querySelector("[data-tend]").click(); await tick(120);
    assert.ok(h.last().startsWith("✅"), "End Course toasts: " + h.last());
    const end = logs(h).find((x) => x.treatEnd === "c1");
    assert.ok(end && end.type === "note" && end.note === "Ended Paraguard Early", J(end));
    assert.ok(!h.R.querySelector("[data-tdose]") && /Ended Paraguard Early.*1 Of 3 Doses Given/.test(txt(h.R.querySelector(".treat"))), "after End Course only the Ended line is left: " + txt(h.R.querySelector(".treat")));
    assert.strictEqual(J(h.card.dueSchedule(7)), "[]", "nothing due after End Course");
    assert.ok(!txt(h.tile("Alpha")).includes("💊 Paraguard"), "tile badge gone");
    assert.strictEqual(h.tank("Alpha").livestock[0].count, 10, "no livestock count change");
  }
  // logging a course from the 💊 Treat quick button (Log form on Treatment)
  {
    const h = await boot({ tanks: [tk("alpha")] });
    await h.open("Alpha");
    h.R.querySelector("[data-treat]").click(); await tick();
    assert.strictEqual(h.$("ev").value, "treat", "Treat opens the form on Treatment");
    assert.ok([...h.R.querySelectorAll("#ev option")].some((o) => o.textContent === "Treatment"), "label Treatment");
    assert.ok(h.$("f_days") && h.$("f_amount") && h.$("f_unit"), "Days, amount and unit boxes");
    h.set("f_what", "Ich-X"); h.$("logbtn").click(); await tick(80);
    assert.ok(h.last().startsWith("⚠️") && !logs(h).length, "days required: " + h.last());
    h.set("f_days", "7"); h.$("logbtn").click(); await tick(150);
    assert.ok(h.last().startsWith("✅"), h.last());
    const e = logs(h).find((x) => x.type === "treat");
    assert.ok(e && e.what === "Ich-X" && e.days === 7 && e.date === T, J(e));
    assert.strictEqual(h.tank("Alpha").livestock[0].count, 10, "Treatment changes no count");
    assert.ok(!e.fx, "no fx: not a tank-changing entry");
    assert.ok(txt(h.R.querySelector(".treat")).includes("Day 1 Of 7"), "course starts at Day 1");
    assert.strictEqual(e.dosed, true, "logged with Dosed Today ticked (the default)");
    assert.strictEqual(h.card.dueSchedule(14).length, 6, "today counted as dosed: 6 more days of reminders");
    // the log line shows the course length
    assert.ok(txt(h.R).includes("Treatment · Ich-X · 7 Days"), "Recent line: " + txt(h.R).slice(0, 3000));
  }
  // ---- 3. Dose history and fertiliser words ----
  {
    const h = await boot({ tanks: [tk("alpha", { doses: [{ what: "Prime", amount: 2, unit: "mL", every: 7 }, { what: "Excel" }] })], log: [lg("alpha", "dose", addD(T, -3), { what: "Prime", amount: 2, unit: "mL" })] });
    await h.open("Alpha");
    const t = txt(h.R.querySelector(".modal"));
    assert.ok(t.includes("Regular Doses") && t.includes("Due In 4d") && t.includes("Dosed 3d Ago · Every 7 Days") && t.indexOf("Due In 4d") < t.indexOf("Dosed 3d Ago"), "dose history: " + t);
    assert.ok(/Excel\s*Never Logged/.test(t), "a dose not logged yet");
    h.set("ev", "dose", "change"); await tick();
    const opts = [...h.R.querySelectorAll("#whatlist option")].map((o) => o.value);
    assert.strictEqual(J(opts.slice(0, 2)), J(["Prime", "Excel"]), "tank's own doses first");
    for (const f of ["Easy Green", "Thrive", "Flourish", "Flourish Excel", "Root Tabs", "Iron", "Potassium"]) assert.ok(opts.includes(f), f);
  }
  // ---- 6. Quarantine Tank ----
  {
    const h = await boot({ tanks: [tk("qt", { livestock: [{ name: "Neon", count: 6 }, { name: "Otto", count: 2 }] }), tk("main", { livestock: [] })],
      log: [lg("qt", "added", addD(T, -40), { what: "Neon", count: 4 }), lg("qt", "added", addD(T, -10), { what: "Neon", count: 2 }), lg("qt", "added", addD(T, -30), { what: "Otto", count: 2 })] });
    await h.open("Qt");
    h.$("editbtn").click(); await tick();
    assert.ok(h.$("ed_quarantine") && !h.$("ed_quarantine").checked, "switch off");
    h.$("ed_quarantine").checked = true;
    h.$("edsave").click(); await tick(120);
    assert.ok(h.last().startsWith("✅ Saved"), h.last());
    assert.strictEqual(h.tank("Qt").quarantine, true); assert.strictEqual(h.tank("Qt").qDays, 28, "default 28");
    const m = txt(h.R.querySelector(".modal"));
    assert.ok(m.includes(`🩺 Clear On ${pr(addD(T, 18))}`), "clear date from the latest Added: " + m);
    assert.ok(m.includes("✅ Quarantine Done"), "Otto is done");
    h.$("close").click(); await tick();
    assert.ok(txt(h.tile("Qt")).includes("🩺 Neon: 18 Days Left"), "tile names the row: " + txt(h.tile("Qt")));
    // moving out early asks once; the second Save moves
    await h.open("Qt");
    h.$("movebtn").click(); await tick();
    h.set("mv_dest", "main", "change"); h.set("mv_what", "Neon", "change"); h.set("mv_count", "2");
    h.$("mvsave").click(); await tick(80);
    assert.ok(txt(h.$("mvqwarn")).includes("Quarantine isn't finished (18 days left). Move anyway?") && !h.$("mvqwarn").hidden, "asks: " + txt(h.$("mvqwarn")));
    assert.strictEqual(h.$("mvsave").textContent, "Move Anyway");
    assert.ok(!logs(h).some((x) => x.move), "nothing moved yet");
    h.$("mvsave").click(); await tick(150);
    assert.ok(h.last().startsWith("✅ Moved 2 Neon"), h.last());
    assert.ok(logs(h).some((x) => x.move === "out"), "moved");
    // a finished row moves without asking
    await h.open("Qt");
    h.$("movebtn").click(); await tick();
    h.set("mv_dest", "main", "change"); h.set("mv_what", "Otto", "change"); h.set("mv_count", "1");
    h.$("mvsave").click(); await tick(150);
    assert.ok(h.last().startsWith("✅ Moved 1 Otto"), "done row not asked: " + h.last());
    // switched off: stored as false, rows stop showing it
    await h.open("Qt"); h.$("editbtn").click(); await tick();
    assert.ok(h.$("ed_quarantine").checked, "switch shows on");
    h.$("ed_quarantine").checked = false; h.$("edsave").click(); await tick(120);
    assert.ok(h.last().startsWith("✅ Saved"), h.last());
    assert.strictEqual(h.tank("Qt").quarantine, false);
    assert.ok(!txt(h.R.querySelector(".modal")).includes("Clear On"), "no quarantine lines when off");
  }
  // ---- 7. rising trend ----
  {
    const t3 = [addD(T, -6), addD(T, -4), addD(T, -2)];
    const up = (tid) => t3.map((d, i) => lg(tid, "test", d, { p_no3: [5, 10, 20][i], p_temp: [70, 72, 74][i] }));
    const h = await boot({
      tanks: [tk("rise"), tk("wc"), tk("flat")],
      log: [...up("rise"), ...up("wc"), lg("wc", "wc", addD(T, -3), { pct: 30 }),
        ...t3.map((d, i) => lg("flat", "test", d, { p_no3: [5, 10, 10][i] }))],
    });
    assert.ok(txt(h.tile("Rise")).includes("📈 Nitrate Rising"), "rising badge: " + txt(h.tile("Rise")));
    assert.ok(!/Temp Rising/.test(txt(h.R)), "not for other values");
    assert.ok(!txt(h.tile("Wc")).includes("Rising"), "a water change between: no warning");
    assert.ok(!txt(h.tile("Flat")).includes("Rising"), "not each going up: no warning");
    await h.open("Rise");
    assert.ok(txt(h.R.querySelector(".rising")).includes("📈 Nitrate Rising"), "shown in the tests section");
    // a water change before the first reading doesn't stop it
    const h2 = await boot({ tanks: [tk("rise")], log: [lg("rise", "wc", addD(T, -8), { pct: 30 }), ...up("rise")] });
    assert.ok(txt(h2.tile("Rise")).includes("📈 Nitrate Rising"), "wc outside the span still warns");
  }
  console.log("test84 ok");
})().catch((e) => { console.error(e); process.exit(1); });
