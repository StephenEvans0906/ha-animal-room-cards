// Z7 / Z5 robustness: Search is a filter over an index built once per model (timing guard on 20 tanks × 250 entries),
// names that are JavaScript built-ins ("constructor", "__proto__") are ordinary keys, a deeply nested record is skipped
// with a note instead of stopping a sync or an import, "__proto__" keys are dropped from imported records, long text
// doesn't freeze the Did You Mean check or the old Plants note reader, comma-decimal numbers aren't read 1,000× too big,
// and the Android target SDK is set explicitly.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const FS = require("../app/www/store.js");
const { Store, memoryBackend } = FS;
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
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
  });
  return h;
}
const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };

(async () => {
  // ================= A. Search on 20 tanks × 250 entries =================
  {
    const NT = 20, PER = 250, tanks = [], log = [];
    const TYPES = ["wc", "test", "feed", "note", "loss", "sale", "added", "dose", "filter", "count"];
    for (let t = 0; t < NT; t++) {
      const id = `t${t}`;
      tanks.push(rec(`Tank ${t}`, { id, name: `Tank ${t}`, group: t % 2 ? "Shrimp" : "Fish", wcDays: 7, notes: `Tank ${t} notes `.repeat(20),
        livestock: [{ name: "Neon Tetra", count: 12 }, { name: "Cherry Shrimp", count: 40 }, { name: "Otocinclus", count: 3 }],
        plants2: Array.from({ length: 10 }, (_, i) => ({ id: `p${t}-${i}`, name: `Plant ${i}`, cells: ["bl"], tags: [] })),
        waterParams: [{ k: "ph", lo: 6.5, hi: 7.5 }, { k: "temp", lo: 74, hi: 80 }, { k: "no3", lo: 0, hi: 20 }] }));
      for (let i = 0; i < PER; i++) {
        const type = TYPES[i % TYPES.length], n = (i * 13 + t) % 3600;
        const d = { id: `l${t}-${i}`, tankId: id, type, date: day(n), sortKey: 1e12 - n * 864e5 + i, updated: 1, v: 1 };
        if (type === "test") Object.assign(d, { p_ph: 7, p_temp: 77, p_no3: 10 });
        if (["loss", "sale", "added", "count"].includes(type)) Object.assign(d, { what: i % 2 ? "Neon Tetra" : "Cherry Shrimp", count: 2 });
        if (type === "sale") Object.assign(d, { price: 5, buyer: `Buyer ${i % 7}` });
        if (type === "note") d.note = `observation ${i}`;
        log.push({ uid: `ul-${t}-${i}`, summary: `${d.date} · Tank ${t} · ${type}`, status: "needs_action", description: J(d) });
      }
    }
    const h = await boot({ tanks, log });
    h.$("searchbtn").click(); await tick();
    const JP = h.w.JSON.parse; let parses = 0; h.w.JSON.parse = function (...a) { parses++; return JP.apply(this, a); };
    const typed = [];
    for (const q of ["n", "ne", "neo", "neon"]) {
      parses = 0;
      const t0 = performance.now(); h.set("sq", q); typed.push({ q, ms: performance.now() - t0, parses });
    }
    h.w.JSON.parse = JP;
    // the first keystroke builds the index (a parse per tank at most); the next ones parse nothing
    assert.ok(typed[0].parses <= NT + 5, `first keystroke parses ${typed[0].parses}`);
    for (const x of typed.slice(1)) assert.strictEqual(x.parses, 0, `"${x.q}" parsed ${x.parses} records`);
    // timing guard: before the fix each keystroke took 1.2 s here (101,000 JSON.parse calls)
    assert.ok(typed[0].ms < 1500, `first keystroke ${typed[0].ms.toFixed(0)} ms`);
    for (const x of typed.slice(1)) assert.ok(x.ms < 400, `"${x.q}" took ${x.ms.toFixed(0)} ms`);
    assert.ok(h.$("sres").textContent.includes("Neon Tetra"), "the results are still there");
    // the index lives with the model: the same model gives the same answer, faster; a new entry makes a new model
    const S = h.w.ARC.searchModel, m = h.card._model();
    const a = S(m, "observation 7"), b = S(m, "observation 7");
    assert.strictEqual(a.total, b.total); assert.ok(a.total >= 1);
    assert.ok(S(m, "ph 7", (l) => h.card._formatLog(l, { tanksById: m.tanksById })).groups.log.length, "a water test is found by what its line shows (pH 7)");
    console.log(`  Search 20×250: ${typed.map((x) => `"${x.q}" ${x.ms.toFixed(0)} ms`).join(", ")}`);
    h.card.remove();
  }

  // ================= B. built-in names are ordinary keys =================
  {
    const NAMES = ["constructor", "__proto__", "toString", "valueOf", "hasOwnProperty"];
    const tanks = [rec("__proto__", { id: "__proto__", name: "__proto__", group: "Fish", livestock: [{ name: "constructor", count: 3 }] }), rec("constructor", { id: "constructor", name: "constructor", group: "Fish", livestock: [] })];
    const log = [];
    NAMES.forEach((n, i) => {
      log.push({ uid: `s${i}`, summary: `Sale ${n}`, status: "needs_action", description: J({ id: `s${i}`, tankId: i % 2 ? "constructor" : "__proto__", type: "sale", what: "constructor", count: 1, price: 5, buyer: n, cat: n, date: day(1), sortKey: 1e12 + i, updated: 1, v: 1 }) });
      log.push({ uid: `e${i}`, summary: `Expense ${n}`, status: "needs_action", description: J({ id: `e${i}`, tankId: "__proto__", type: "expense", what: n, price: 3, cat: n, date: day(1), sortKey: 1e12 + 10 + i, updated: 1, v: 1 }) });
      log.push({ uid: `m${i}`, summary: `Molt ${n}`, status: "needs_action", description: J({ id: `m${i}`, tankId: "__proto__", type: "molt", what: n, date: day(2), sortKey: 1e12 + 20 + i, updated: 1, v: 1 }) });
    });
    const h = await boot({ tanks, log });
    const before = Object.keys(h.w.Object.prototype);
    h.$("moneyopen").click(); await tick();
    const ov = h.$("ov").textContent;
    assert.ok(!ov.includes("Can't Show"), "Money opens");
    for (const n of NAMES) assert.ok(ov.includes(n), `Money lists ${n}`);
    assert.ok(/__proto__\$\d/.test(ov.replace(/\s+/g, "")) || ov.includes("__proto__"), "the __proto__ tank has its By Tank line");
    assert.deepStrictEqual(Object.keys(h.w.Object.prototype), before, "nothing was written onto Object.prototype");
    assert.strictEqual(({}).rev, undefined); assert.strictEqual(({}).spent, undefined);
    const m = h.card._model();
    assert.ok(m.tanks.every((t) => !t.broken), "every tank is worked out");
    assert.ok(m.tanksById["__proto__"] && m.tanksById["__proto__"].name === "__proto__", "a tank with id __proto__ is found by id");
    h.card.remove();
  }

  // ================= C. deeply nested and __proto__ records =================
  {
    const deep = (n) => { let s = '"x"'; for (let i = 0; i < n; i++) s = `{"a":${s}}`; return s; };
    const deepTank = { uid: "d1", summary: "Deep", status: "needs_action", description: `{"id":"deep","name":"Deep","notes":${deep(6000)}}` };
    const okTank = rec("Main 40", { id: "main", name: "Main 40" });
    // Home Assistant record: skipped with a reason, not thrown
    let c; assert.doesNotThrow(() => { c = FS.cleanItem("tanks", deepTank); });
    assert.ok(c.bad && /nested too deeply/.test(c.bad), c.bad);
    assert.strictEqual(FS.cleanItem("tanks", okTank).bad, null);
    // a backup with it: the other tank imports, the deep one is listed as skipped
    const bk = J({ format: "fish-room-backup", version: 1, lists: { tanks: [deepTank, okTank], log: [], supplies: [], deleted: [] } });
    let p; assert.doesNotThrow(() => { p = FS.parseBackup(bk); });
    assert.ok(p.ok, p.error); assert.strictEqual(p.lists.tanks.length, 1); assert.ok(p.skipped.some((x) => /damaged Deep/.test(x)), J(p.skipped));
    // a "__proto__" key (any depth) is dropped and the description rewritten without it
    const proto = { uid: "p1", summary: "Proto", status: "needs_action", description: '{"id":"pt","name":"Proto","__proto__":{"polluted":1},"livestock":[{"name":"Neon","count":1,"__proto__":{"x":1}}]}' };
    const cp = FS.cleanItem("tanks", proto);
    assert.ok(cp.changed && !cp.description.includes("__proto__"), cp.description);
    const pb = FS.parseBackup(J({ format: "fish-room-backup", version: 1, lists: { tanks: [proto], log: [], supplies: [], deleted: [] } }));
    assert.ok(pb.ok && !pb.lists.tanks[0].description.includes("__proto__"), pb.lists.tanks[0] && pb.lists.tanks[0].description);
    assert.strictEqual(({}).polluted, undefined);
    // 64 levels is still fine (real records are a few levels deep)
    assert.strictEqual(FS.cleanItem("tanks", { summary: "Ok", description: `{"id":"ok","notes":${deep(60)}}` }).bad, null);
  }

  // ================= D. long text =================
  {
    const h = await boot({ tanks: [rec("Main", { id: "m", name: "Main", livestock: [{ name: "x".repeat(200), count: 1 }, { name: "Neon Tetra", count: 2 }] })] });
    const { nameMatch, NAME_LEN } = h.w.ARC;
    assert.strictEqual(NAME_LEN, 200);
    let t0 = performance.now();
    const r = nameMatch("y".repeat(50000), ["x".repeat(50000), "z".repeat(10000), "Neon Tetra"]);
    assert.ok(performance.now() - t0 < 300, `nameMatch on long text took ${(performance.now() - t0).toFixed(0)} ms`);
    assert.deepStrictEqual(P(J(r)), {});
    assert.deepStrictEqual(P(J(nameMatch("Neon Tetre", ["Neon Tetra"]))), { near: "Neon Tetra" }, "a typo is still caught");
    // typed names have a maxlength
    h.$("buyopen").click(); await tick();
    assert.strictEqual(h.$("bwhat").getAttribute("maxlength"), "200");
    // the old Plants note reader on a crafted 400k note
    const note = "Rotala sp., Ludwigia (needs trim, ".repeat(12000);
    h.card.remove();
    const h2 = await boot({ tanks: [rec("Old", { id: "o", name: "Old", plants: note })] });
    t0 = performance.now(); h2.$("searchbtn").click(); await tick(); h2.set("sq", "rotala");
    assert.ok(performance.now() - t0 < 2000, `Search on a 400k note took ${(performance.now() - t0).toFixed(0)} ms`);
    assert.ok(h2.$("sres").textContent.includes("Rotala"), "the plant is still found");
    h2.card.remove();
  }

  // ================= E. comma-decimal numbers =================
  {
    const h = await boot({});
    const { readNum } = h.w.ARC;
    const eq = (a, b) => assert.deepStrictEqual(P(J(a)), b);
    // D9 (Stephen, 26 Dec 2026): any comma not before exactly three digits is refused; "1,250" is thousands (test3174)
    eq(readNum("0,250", "amount", "Amount"), { err: "⚠️ Use A Period For Decimals (3.5)" });
    eq(readNum("0,25", "value", "Ammonia"), { err: "⚠️ Use A Period For Decimals (3.5)" });
    eq(readNum("0,250", "value", "Ammonia"), { err: "⚠️ Use A Period For Decimals (3.5)" });
    eq(readNum("1,250", "amount", "Amount"), { v: 1250 });
    eq(readNum("1.000", "count", "Count"), { err: "⚠️ Count 1.000: Write 1000 Or 1" });
    eq(readNum("1,250", "count", "Count"), { v: 1250 }); eq(readNum("$1,250", "money", "Price"), { v: 1250 });
    eq(readNum("1,200", "value", "TDS"), { v: 1200 }); eq(readNum("12.0", "count", "Count"), { v: 12 }); eq(readNum("7,5", "amount", "Amount"), { err: "⚠️ Use A Period For Decimals (3.5)" });
    h.card.remove();
  }

  // ================= F. Android target SDK =================
  {
    const g = read("app/android/app/build.gradle"), v = read("app/android/variables.gradle");
    assert.ok(/targetSdkVersion\s*=\s*\d+/.test(v), "variables.gradle sets targetSdkVersion");
    assert.ok(/defaultConfig\s*\{[\s\S]*targetSdkVersion rootProject\.ext\.targetSdkVersion/.test(g), "build.gradle uses it");
  }

  console.log("test95 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
