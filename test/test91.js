// W1 fixes, Helper B: schedules from the tank's start (4, 8), every new tank asks about WC reminders (11), treatment
// Dosed Today / Finished / tile ✅ (9, 17, 37), Rising in the header and reminders (10), 🧪 Dosed / Trim checks (13),
// Quarantine Days without the switch (14), quarantine names and Done (15), named phone reminders (16), archived tank (22),
// due-day subtitle (38), shrimp Change All button (34), Strain / Line only for Shrimp (36).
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
    close: async () => { R.getElementById("close").click(); await tick(); },
    tile: (name) => [...R.querySelectorAll(".tile")].find((b) => b.textContent.includes(name)),
    head: () => txt(R.querySelector(".head .big")),
    modal: () => txt(R.querySelector(".modal")),
  });
  return h;
}
const today = () => { const w = new JSDOM("", { runScripts: "outside-only" }).window; w.ARC_DEVICE_DATES = true; w.eval(read("cards/shared.js")); return w.ARC.todayStr(); };
const addD = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const pr = (s) => new Date(Date.parse(s + "T00:00:00Z")).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const tk = (id, extra = {}) => rec(extra.name || id, { id, name: extra.name || id, group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 10 }], ...extra });
let n = 0;
const lg = (tankId, type, date, x = {}) => { n++; return rec(`${date} · ${type}`, { id: `l${n}`, tankId, type, date, sortKey: Date.parse(date + "T00:00:00Z") + n, ts: n, ...x }); };

(async () => {
  const T = today();
  // ---- 4 / 11 / 36: new tanks store `added`; WC reminders count from it; every new tank asks; Strain / Line only for Shrimp ----
  {
    const h = await boot({});
    h.$("firsttank").click(); await tick();
    assert.ok(h.$("ed_lineWrap").hidden, "Strain / Line hidden on a Fish tank");
    h.set("ed_group", "Shrimp", "change");
    assert.ok(!h.$("ed_lineWrap").hidden, "Strain / Line shown once the group is Shrimp");
    h.set("ed_group", "Fish", "change");
    h.set("ed_name", "Living Room 29"); h.$("wcq7").click(); await tick();
    h.$("edsave").click(); await tick(200);
    const t1 = h.tank("Living Room 29");
    assert.strictEqual(t1.added, T, "added stored: " + J(t1)); assert.strictEqual(t1.wcDays, 7);
    assert.ok(!t1.started, "Started stays blank");
    const ds = h.card.dueSchedule(10);
    assert.ok(ds.some((x) => x.date === addD(T, 7) && x.text === "1 Water Change Due"), "a WC reminder 7 days after the tank was added: " + J(ds));
    assert.ok(!ds.some((x) => x.date < addD(T, 7)), "nothing before: " + J(ds));
    assert.ok(txt(h.tile("Living Room 29")).includes("Water Change In 7d"), "tile counts down: " + txt(h.tile("Living Room 29")));
    // 11: the second tank asks too
    h.$("addtankbtn").click(); await tick();
    assert.ok(h.$("wcq") && h.$("wcq7"), "the Water Change Reminders question on the second tank too");
    h.set("ed_name", "Second"); h.$("wcq7").click(); await tick(); h.$("edsave").click(); await tick(200);
    assert.strictEqual(h.tank("Second").wcDays, 7, "second tank saves 7 from the question");
  }
  // an older tank with neither Started nor added counts from its first log entry, else today
  {
    const h = await boot({ tanks: [tk("old", { name: "Old 10", wcDays: 7 }), tk("bare", { name: "Bare 5", wcDays: 7 })], log: [lg("old", "feed", addD(T, -10))] });
    assert.ok(/Water Change (Overdue 3d|Due)/.test(txt(h.tile("Old 10"))), "from the first log entry: " + txt(h.tile("Old 10")));
    assert.ok(txt(h.tile("Bare 5")).includes("Water Change In 7d"), "no log: from today: " + txt(h.tile("Bare 5")));
    assert.ok(h.head().includes("1 Water Change Due"), h.head());
  }
  // ---- 8: never-logged gear / tests / doses are due `every` days after the start ----
  {
    const h = await boot({ tanks: [tk("g", { name: "Gear 20", started: addD(T, -5), testDays: 7, equipmentList: [{ name: "Sponge", kind: "sponge", every: 3 }, { name: "Canister", kind: "canister", every: 30 }], doses: [{ what: "Easy Green", every: 6 }] })] });
    assert.ok(h.head().includes("Gear Due On 1 Tank"), "Sponge (every 3, start 5 days ago) is overdue: " + h.head());
    assert.ok(!h.head().includes("Test Due") && !h.head().includes("Dose Due"), "test (7) and dose (6) not due yet: " + h.head());
    const ds = h.card.dueSchedule(4);
    assert.ok(ds.find((x) => x.date === addD(T, 1)).text.includes("1 Dose Due"), "dose due day 6: " + J(ds));
    assert.ok(ds.find((x) => x.date === addD(T, 2)).text.includes("1 Test Due"), "test due day 7: " + J(ds));
    await h.open("Gear 20");
    assert.ok(/Canister.*Never Logged.*Due In 25d/.test(h.modal()), "canister due 30 days after the start");
    assert.ok(/Easy Green.*Never Logged.*Due In 1d/.test(h.modal()), "dose says when it's due");
  }
  // ---- 9 / 37 / 17: Treatment form's Dosed Today; tile ✅; Finished line ----
  {
    const h = await boot({ tanks: [tk("qt", { name: "QT 10" })], log: [
      lg("qt", "treat", addD(T, -5), { id: "c1", what: "Kanaplex", days: 3 }), lg("qt", "dose", addD(T, -5), { what: "Kanaplex" }), lg("qt", "dose", addD(T, -3), { what: "Kanaplex" }),
      lg("qt", "treat", addD(T, -20), { id: "c0", what: "Old Med", days: 3 })] });
    await h.open("QT 10");
    const tb = txt(h.R.querySelector(".modal .treat"));
    assert.ok(tb.includes("Finished Kanaplex") && tb.includes("2 Of 3 Doses Given"), "Finished line: " + tb);
    assert.ok(!tb.includes("Old Med"), "older than 7 days: not shown");
    h.R.querySelector("[data-treat]").click(); await tick();
    assert.ok(h.$("f_tdosed") && h.$("f_tdosed").checked, "Dosed Today ticked by default");
    assert.ok(txt(h.$("f_tdosed").parentElement).includes("✅ Dosed Today"));
    h.set("f_what", "Paraguard"); h.set("f_days", "5"); h.$("logbtn").click(); await tick(200);
    const e = logs(h).find((x) => x.type === "treat" && x.what === "Paraguard");
    assert.ok(e && e.dosed === true, "dosed stored: " + J(e));
    assert.ok(!h.head().includes("Treatment Due"), "today's dose counted: " + h.head());
    await h.close();
    assert.ok(txt(h.tile("QT 10")).includes("💊 Paraguard Day 1 Of 5 ✅"), "tile badge: " + txt(h.tile("QT 10")));
    assert.ok(!h.card.dueSchedule(1).length, "no treatment reminder today");
    // unticked: only starts the course
    await h.open("QT 10"); h.R.querySelector("[data-treat]").click(); await tick();
    h.$("f_tdosed").checked = false; h.$("f_tdosed").dispatchEvent(new h.w.Event("change", { bubbles: true }));
    h.set("f_what", "Ich-X"); h.set("f_days", "3"); h.$("logbtn").click(); await tick(200);
    assert.ok(!logs(h).find((x) => x.what === "Ich-X").dosed, "unticked: not dosed");
    assert.ok(h.head().includes("1 Treatment Due"), h.head());
    await h.close();
    assert.ok(/💊 Ich-X Day 1 Of 3(?! ✅)/.test(txt(h.tile("QT 10"))), txt(h.tile("QT 10")));
  }
  // ---- 10: Rising in the header and reminders ----
  {
    const h = await boot({ tanks: [tk("p", { name: "Planted 20" })], log: [lg("p", "test", addD(T, -2), { p_no3: 5 }), lg("p", "test", addD(T, -1), { p_no3: 10 }), lg("p", "test", T, { p_no3: 15 })] });
    assert.ok(txt(h.tile("Planted 20")).includes("Nitrate Rising"));
    assert.ok(h.head().includes("1 Rising"), h.head());
    const ds = h.card.dueSchedule(2);
    assert.ok(ds.length === 2 && ds.every((x) => x.text === "1 Rising"), J(ds));
    assert.ok(h.tile("Planted 20").className.includes("st-due"), "tile not left grey: " + h.tile("Planted 20").className);
  }
  // ---- 13: 🧪 Dosed opens the Dose form; Trim with plants needs a plant or text ----
  {
    const h = await boot({ tanks: [tk("pl", { name: "Plants 40", plants2: [{ id: "p1", name: "Rotala", cells: [], tags: [] }] })] });
    await h.open("Plants 40");
    const n0 = h.st.lists.log.length;
    h.R.querySelector("[data-doseform]").click(); await tick(100);
    assert.strictEqual(h.$("ev").value, "dose", "Dose form open"); assert.strictEqual(h.st.lists.log.length, n0, "nothing logged");
    h.$("logbtn").click(); await tick(100);
    assert.ok(/Type The Product/.test(h.last()), h.last());
    h.R.querySelector("[data-trimform]").click(); await tick();
    h.$("logbtn").click(); await tick(100);
    assert.ok(/Pick A Plant Or Type What You Trimmed/.test(h.last()), h.last());
    assert.strictEqual(h.st.lists.log.length, n0, "no bare Trim saved");
    h.R.querySelector("[data-trimpl='p1']").click(); h.$("logbtn").click(); await tick(200);
    assert.ok(logs(h).some((x) => x.type === "trim" && x.what === "Rotala"), "a Trim with a plant saves");
  }
  // ---- 14 / 15: Quarantine Days without the switch; names, In Since, Done ----
  {
    const h = await boot({ tanks: [tk("plain", { name: "Plain 5" }), tk("qt", { name: "QT 10", quarantine: true, qDays: 10, livestock: [{ name: "Kuhli Loach", count: 5 }, { name: "Harlequin", count: 8 }] })],
      log: [lg("qt", "added", addD(T, -4), { what: "Kuhli Loach", count: 5 }), lg("qt", "added", addD(T, -10), { what: "Harlequin", count: 8 })] });
    await h.open("Plain 5"); h.$("editbtn").click(); await tick();
    h.set("ed_qDays", "14"); h.$("edsave").click(); await tick(100);
    assert.strictEqual(h.last(), "⚠️ Turn On Quarantine Tank To Use Quarantine Days");
    h.set("ed_qDays", ""); h.$("edsave").click(); await tick(100);
    assert.strictEqual(h.last(), "No Changes", "blank again: saves as before");
    const tl = txt(h.tile("QT 10"));
    assert.ok(tl.includes("🩺 Kuhli Loach: 6 Days Left") && tl.includes("🩺 Harlequin: Quarantine Done"), tl);
    assert.ok(h.head().includes("Quarantine Done: QT 10"), h.head());
    const d0 = h.card.dueSchedule(7);
    assert.ok(d0[0].text.includes("Quarantine Done: QT 10") && d0.find((x) => x.date === addD(T, 6)).text.includes("Quarantine Done: QT 10"), J(d0));
    await h.open("QT 10");
    assert.ok(h.modal().includes(`In Since ${pr(addD(T, -4))} · Day 5 Of 10`), h.modal());
  }
  // ---- 16: reminders name up to 3 tanks per kind; the app passes largeBody ----
  {
    const h = await boot({ tanks: ["a", "b", "c", "d"].map((x) => tk(x, { name: `Tank ${x.toUpperCase()}`, wcDays: 7, started: addD(T, -8) })) });
    const d = h.card.dueSchedule(1)[0];
    assert.strictEqual(d.text, "4 Water Changes Due");
    assert.strictEqual(J(d.named), J(["Water Change Due: Tank A, Tank B, Tank C +1"]), J(d));
    const app = read("app/www/app.js");
    assert.ok(/body: named\.join\(" · "\), largeBody: named\.join\("\\n"\)/.test(app), "the app sends body and largeBody from the named lines");
  }
  // ---- 22 / 38 / 34: archived tank; due-day subtitle; Change All Shrimp Tanks ----
  {
    const h = await boot({ tanks: [tk("ar", { name: "Archived 5", archived: true }), tk("due", { name: "Due 10", wcDays: 7 }), tk("s1", { name: "Rack A", group: "Shrimp" }), tk("s2", { name: "Rack B", group: "Shrimp" })],
      log: [lg("due", "wc", addD(T, -7), { pct: 30 })] });
    await h.open("Archived 5");
    assert.ok(h.modal().includes("Archived: Unarchive To Log") && !h.$("logbtn") && !h.$("ev"), "no Log form on an archived tank");
    assert.ok(!h.modal().includes("Tap 📊 Test"), "no Test hint without the button");
    await h.close();
    await h.open("Due 10");
    assert.strictEqual(txt(h.R.querySelector(".msub")), "Water Change Due Today", "no Next <today>");
    await h.close();
    assert.ok(h.$("rackwc").textContent.includes("💧 Change All Shrimp Tanks"));
    h.$("rackwc").click(); await tick();
    assert.ok(txt(h.R.querySelector(".modal .msub")).includes("2 Tanks: Rack A, Rack B"), txt(h.R.querySelector(".modal .msub")));
  }
  console.log("test91 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
