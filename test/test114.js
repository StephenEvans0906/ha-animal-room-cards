// Gear action words (test114): each piece's button says what you do to it ("✓ Cleaned", "✓ Refilled", "✓ Replaced"…), from
// its name and kind unless set in Edit Tank (Button Says / Second Button: act, act2). CO2 has ✓ Checked and ✓ Refilled
// (either resets its schedule, the Equipment line shows both dates). The word is on the entry (act) and used in the toast,
// Recent, Due wording and Edit Tank's Last date label; Last Filter Clean still counts only filters.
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
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();

async function boot(lists, { now = "2026-12-21T12:00:00", pro = null, gate = false } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  // the same clock in Node too: the log rules (LocalHass + FishLogic) run here and date new entries by it
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (pro !== null) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [], pro: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  w.document.addEventListener("siphon-pro", (e) => h.pro.push(e.detail.why));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(gate ? { pro_gate: true } : {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), M: w.ARC.MONEY,
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    set: (id, v, ev = "change") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    tap: async (sel) => { const el = R.querySelector(sel); assert.ok(el, `${sel} is there`); el.click(); await tick(); },
    label: () => sq(R.querySelector(".mlabel").textContent),
    sum: () => (R.querySelector(".msum") ? R.querySelector(".msum").textContent.replace(/\s+/g, "") : null),
    count: () => sq(R.querySelector(".mcount") && R.querySelector(".mcount").textContent),
    rows: () => [...R.querySelectorAll(".mbody .mtable .mrow:not(.mthead)")].map((r) => [...r.children].map((c) => sq((c.querySelector(".ma-x") || c).textContent))),
    lines: () => [...R.querySelectorAll("#ov .logline")].map((l) => sq(l.textContent)),
  });
  return h;
}

const EQ = () => [
  { name: "FX6", kind: "canister", every: 60, last: "2026-11-30" },
  { name: "CO2", kind: "co2", every: 30, last: "2026-12-15" },
  { name: "Drop Checker", kind: "co2", every: 30, last: "2026-12-15" },
  { name: "Root Tabs", kind: "other", every: 90, last: "2026-09-01" },
  { name: "UV Sterilizer", kind: "other", every: 180, last: "2026-12-01" },
  { name: "Heater", kind: "heater" },
];
const tank = (eq) => rec("African River", { id: "af", name: "African River", group: "Fish", wcDays: 0, livestock: [], equipmentList: eq || EQ() });
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const piece = (h, n) => (P(h.st.lists.tanks[0].description).equipmentList || []).find((g) => g.name === n);
const open = async (h) => { if (!h.$("ov")) { h.R.querySelector("[data-open]").click(); await tick(); } };
const gearRow = (h, n) => [...h.R.querySelectorAll("#ov .kv.gear")].find((r) => r.firstElementChild.firstChild.textContent === n);
const btns = (h, n) => [...gearRow(h, n).querySelectorAll("[data-gear]")].map((b) => sq(b.textContent));
const editRow = (h, n) => [...h.R.querySelectorAll("#rows_gear .erow")].find((r) => r.querySelector(".r-name").value === n);
const change = (h, el, v) => { el.value = v; el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };

(async () => {
  {
    const h = await boot({ tanks: [tank()] });
    await open(h);
    assert.deepStrictEqual(["FX6", "CO2", "Drop Checker", "Root Tabs", "UV Sterilizer"].map((n) => btns(h, n)), [["✓ Cleaned"], ["✓ Checked", "✓ Refilled"], ["✓ Refilled"], ["✓ Replaced"], ["✓ Bulb Changed"]], "words from name and kind");
    assert.deepStrictEqual(btns(h, "Heater"), ["✓ Checked"], "no schedule: still its button (test121), no Due line");
    assert.ok(/^Due In 39d ?Cleaned 21d Ago · Every 60 Days/.test(sq(gearRow(h, "FX6").lastElementChild.textContent)), "due first, then Cleaned 21 Days Ago: " + sq(gearRow(h, "FX6").lastElementChild.textContent));
    assert.ok(/^Overdue \d+d ?Replaced /.test(sq(gearRow(h, "Root Tabs").lastElementChild.textContent)));
    { const l = sq(gearRow(h, "CO2").lastElementChild.textContent); assert.ok(/^Due In \d+d ?Checked 6d Ago · Every 30 Days/.test(l) && !/Refilled (\d|Today)/.test(l), "CO2: its date as Checked until a Refill is logged: " + l); }
    // Due wording: the piece's word
    assert.ok(h.$("ov").textContent.includes("Root Tabs Replacement Overdue"), sq(h.$("ov").textContent).slice(0, 900));
    // ✓ Refilled on CO2: the entry has the word; the toast and Recent say it; both dates show
    gearRow(h, "CO2").querySelector('[data-gact="Refilled"]').click(); await tick(200);
    assert.strictEqual(h.last(), "✓ Refilled CO2");
    const e = logs(h).find((d) => d.type === "filter");
    assert.deepStrictEqual([e.what, e.act, e.date], ["CO2", "Refilled", "2026-12-21"]);
    assert.strictEqual(piece(h, "CO2").last, "2026-12-21", "either button resets the schedule");
    const line = sq(gearRow(h, "CO2").lastElementChild.textContent);
    assert.ok(/^Due In 30d ?Checked 6d Ago · Every 30 Days · Refilled Today/.test(line), line); // (R7 #11: the button Today names leads)
    assert.ok([...h.R.querySelectorAll("#ov .logline")].some((x) => /Refilled CO2/.test(x.textContent)), "Recent: Refilled CO2");
    assert.ok(/Last Filter CleanMon, Nov 30 · FX6/.test(sq(h.$("ov").textContent)), "a CO2 refill is not a filter clean");
    // ✓ Checked the same day: its own tap (not swallowed as a double tap of Refilled)
    gearRow(h, "CO2").querySelector('[data-gact="Checked"]').click(); await tick(200);
    assert.strictEqual(h.last(), "✓ Checked CO2");
    assert.ok(/^Due In 30d ?Checked Today · Every 30 Days · Refilled Today/.test(sq(gearRow(h, "CO2").lastElementChild.textContent)));
  }
  // an older entry without a word: shown with the piece's first word
  {
    const old = rec("x", { id: "o1", type: "filter", date: "2026-12-10", tankId: "af", what: "Drop Checker", sortKey: 1 });
    const h = await boot({ tanks: [tank()], log: [old] });
    await open(h);
    assert.ok([...h.R.querySelectorAll("#ov .logline")].some((x) => /Refilled Drop Checker/.test(x.textContent)));
  }
  // Edit Tank: Button Says / Second Button, the Last label follows; saved only when changed
  {
    const h = await boot({ tanks: [tank()] });
    await open(h); h.$("editbtn").click(); await tick();
    const co2 = editRow(h, "CO2");
    assert.deepStrictEqual([co2.querySelector(".r-act").value, co2.querySelector(".r-act2").value, sq(co2.querySelector(".rf-last .rfl").textContent)], ["Checked", "Refilled", "Last Checked"]);
    assert.strictEqual(sq(editRow(h, "Drop Checker").querySelector(".rf-last .rfl").textContent), "Last Refilled");
    assert.deepStrictEqual([...co2.querySelector(".r-act").options].map((o) => o.value), ["Cleaned", "Refilled", "Replaced", "Changed", "Bulb Changed", "Checked", "Serviced", "Done"]);
    h.$("edsave").click(); await tick(200);
    assert.strictEqual(h.last(), "No Changes", "defaults are not saved");
    h.$("editbtn").click(); await tick();
    const fx = editRow(h, "FX6"); change(h, fx.querySelector(".r-act"), "Serviced");
    assert.strictEqual(sq(fx.querySelector(".rf-last .rfl").textContent), "Last Serviced");
    change(h, editRow(h, "CO2").querySelector(".r-act2"), "");
    h.$("edsave").click(); await tick(250);
    assert.deepStrictEqual([piece(h, "FX6").act, piece(h, "FX6").act2, piece(h, "CO2").act, piece(h, "CO2").act2], ["Serviced", "", "Checked", ""]);
    assert.deepStrictEqual(btns(h, "FX6"), ["✓ Serviced"]); assert.deepStrictEqual(btns(h, "CO2"), ["✓ Checked"]);
    // a new row: the words follow its name and kind until picked by hand
    h.$("editbtn").click(); await tick();
    h.R.querySelector("[data-addrow='gear']").click(); const nr = h.R.querySelector("#rows_gear .erow:last-child");
    change(h, nr.querySelector(".r-name"), "Second Drop Checker");
    assert.strictEqual(nr.querySelector(".r-act").value, "Refilled");
    change(h, nr.querySelector(".r-name"), "Twinstar Light"); change(h, nr.querySelector(".r-kind"), "light");
    assert.strictEqual(nr.querySelector(".r-act").value, "Cleaned");
    h.$("close").click(); await tick();
  }
  // Edit Tank's Last date on any scheduled piece is logged with its word
  {
    const h = await boot({ tanks: [tank()] });
    await open(h); h.$("editbtn").click(); await tick();
    editRow(h, "Drop Checker").querySelector(".r-last").value = "2026-12-20";
    h.$("edsave").click(); await tick(250);
    assert.strictEqual(h.last(), "✅ Saved African River · Logged: Drop Checker Refilled (Dec 20)");
    const e = logs(h).find((d) => d.type === "filter");
    assert.deepStrictEqual([e.what, e.act, e.date], ["Drop Checker", "Refilled", "2026-12-20"]);
  }
  assert.ok(/test114/.test(read("AGENTS.md")));
  console.log("test114 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
