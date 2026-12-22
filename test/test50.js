// Card input rules and robustness: one set of number / date rules in every form, refusals start with ⚠️, one bad record
// never stops the card, tank editor rows, Archive arm timeout, wording (money tile, estimate, categories, count notes),
// Show More in Recent, Add / Edit Tank keeps typing on a tap outside, export fixes.
// The card runs on the app stand-in (LocalHass + FishLogic over a Store), as in the phone app.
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

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R,
    $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    lastToast: () => h.toasts[h.toasts.length - 1],
    tank: (id) => P(st.lists.tanks.find((x) => x.uid === `u-${id}`).description),
    count: (id, name) => { const x = (h.tank(id).livestock || []).find((y) => y.name === name); return x ? x.count : undefined; },
    logs: () => st.lists.log.map((x) => ({ ...P(x.description), _s: x.summary, _uid: x.uid })),
    sup: (id) => P(st.lists.supplies.find((x) => x.uid === `u-${id}`).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
    close: async () => { R.getElementById("close")?.click(); await tick(); },
    shiftDays: (n) => { shift = n * 86400000; },
    today: () => w.ARC.todayStr(),
  });
  return h;
}

const TANKS = () => [
  rec("Alpha", { id: "a", name: "Alpha", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 9 }, { name: "Cory", count: 4 }, { name: "Mystery Snail", count: null }], equipmentList: [{ name: "FX4", kind: "canister", every: 45, last: "2026-11-20" }, { name: "Sponge", kind: "sponge", every: 90 }], food: "Flakes" }),
  rec("Beta", { id: "b", name: "Beta", group: "Fish", wcDays: 7, livestock: [{ name: "Green Neon Tetra", count: 6 }] }),
  rec("Reds", { id: "r", name: "Reds", group: "Shrimp", wcDays: 7, livestock: [{ name: "Blue Dream", count: 60 }, { name: "Nerite Snail", count: 3 }] }),
];
const SUPS = () => [rec("Prime", { id: "prime", qty: 1, unit: "bottles", low: 1, expires: "2027-01-05" }), rec("Pellets", { id: "pel", qty: 1, unit: "jars" }), rec("Filter Floss", { id: "fl", qty: 2, unit: "boxes" })];
const NOISE = /NaN|undefined|\[object Object\]|Infinity|Invalid Date/;

(async () => {
  // ================= K. one set of number and date rules (ARC.readNum / ARC.readDate) =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS() });
    const { readNum, readDate, addDays, todayStr } = h.w.ARC;
    const eq = (a, b) => assert.deepStrictEqual(P(J(a)), b);
    eq(readNum("12", "count", "Count"), { v: 12 }); eq(readNum("", "count", "Count"), { v: null }); eq(readNum("0", "count", "Count"), { v: 0 });
    for (const bad of ["1.5", "5.", "$5", "abc", "1e3"]) eq(readNum(bad, "count", "Count"), { err: "⚠️ Count Must Be A Whole Number" }); eq(readNum("-1", "count", "Count"), { err: "⚠️ Count Can't Be Negative" });
    eq(readNum("100001", "count", "Count"), { err: "⚠️ Count Must Be 0 To 100,000" });
    eq(readNum("100", "pct", "Percent"), { v: 100 }); eq(readNum("0", "pct", "Percent"), { err: "⚠️ Percent Must Be 1 To 100" }); eq(readNum("300", "pct", "Percent"), { err: "⚠️ Percent Must Be 1 To 100" });
    eq(readNum("12.5", "pct", "Percent"), { err: "⚠️ Percent Must Be A Whole Number" });
    for (const [t, v] of [["$5", 5], ["5.", 5], [".5", 0.5], ["5.50", 5.5], ["$ 12.34", 12.34], ["0", 0], ["1000000", 1000000]]) eq(readNum(t, "money", "Price"), { v });
    eq(readNum("5.555", "money", "Price"), { err: "⚠️ Price Can Have Up To 2 Decimals" }); eq(readNum("1000001", "money", "Price"), { err: "⚠️ Price Must Be 0 To 1,000,000" });
    eq(readNum("1e12", "money", "Price"), { err: "⚠️ Price Must Be A Number" }); eq(readNum("$", "money", "Price"), { err: "⚠️ Price Must Be A Number" });
    eq(readNum("3650", "days", "Days"), { v: 3650 }); eq(readNum("3651", "days", "Days"), { err: "⚠️ Days Must Be 0 To 3,650" }); eq(readNum("2.5", "days", "Days"), { err: "⚠️ Days Must Be A Whole Number" });
    const today = todayStr();
    eq(readDate(today), { v: today }); eq(readDate(addDays(today, 1)), { v: addDays(today, 1) }); eq(readDate(""), { v: "" });
    eq(readDate("", { required: true }), { err: "⚠️ Pick A Date" });
    eq(readDate(addDays(today, 2)), { err: "⚠️ That Date Is In The Future" }); eq(readDate("9999-01-01"), { err: "⚠️ That Date Is In The Future" });
    eq(readDate("1989-12-31"), { err: "⚠️ That Date Is Before 1990" }); eq(readDate("0001-01-01"), { err: "⚠️ That Date Is Before 1990" }); eq(readDate("1990-01-01"), { v: "1990-01-01" });
    eq(readDate("2026-02-31"), { err: "⚠️ That Date Is Not A Real Date" }); eq(readDate("garbage"), { err: "⚠️ That Date Is Not A Real Date" });
    eq(readDate("2030-06-01", { future: true, label: "Expiry Date" }), { v: "2030-06-01" });

    // the tank's log form
    await h.open("Alpha");
    const tryLog = async (ev, vals) => { h.set("ev", ev, "change"); await tick(); for (const [k, v] of Object.entries(vals)) h.set(k, v, k.endsWith("_sel") ? "change" : "input"); h.calls.length = 0; h.$("logbtn").click(); await tick(35); return h.last(); };
    assert.strictEqual(await tryLog("loss", { f_what_sel: "Neon Tetra", f_count: "1.5" }), "⚠️ Count Must Be A Whole Number"); assert.strictEqual(h.calls.length, 0); assert.strictEqual(h.count("a", "Neon Tetra"), 9);
    assert.strictEqual(h.$("f_count").value, "1.5", "what was typed is still there");
    assert.strictEqual(await tryLog("loss", { f_what_sel: "Neon Tetra", f_count: "$5" }), "⚠️ Count Must Be A Whole Number");
    assert.strictEqual(await tryLog("wc", { f_pct: "150" }), "⚠️ Percent Must Be 1 To 100");
    assert.strictEqual(await tryLog("wc", { f_pct: "12.5" }), "⚠️ Percent Must Be A Whole Number");
    assert.strictEqual(await tryLog("wc", { f_pct: "0" }), "⚠️ Percent Must Be 1 To 100");
    assert.strictEqual(await tryLog("wc", { f_pct: "" }), "⚠️ Enter The Percent Changed");
    assert.strictEqual(await tryLog("sale", { f_what_sel: "Neon Tetra", f_count: "1", f_price: "1000000000000" }), "⚠️ Price Must Be 0 To 1,000,000");
    assert.strictEqual(await tryLog("wc", { f_pct: "20", fdate: h.w.ARC.addDays(h.today(), 3) }), "⚠️ That Date Is In The Future");
    assert.strictEqual(await tryLog("wc", { f_pct: "20", fdate: "1970-01-01" }), "⚠️ That Date Is Before 1990");
    assert.strictEqual(h.logs().length, 0, "nothing was logged by any refused entry");
    assert.ok((await tryLog("sale", { f_what_sel: "Neon Tetra", f_count: "1", f_price: "$5.", fdate: h.today() })).startsWith("✅ Logged:"), h.last());
    assert.strictEqual(h.logs()[0].price, 5); assert.strictEqual(h.count("a", "Neon Tetra"), 8);

    // Edit Entry follows the same rules (it used to keep decimals and take any size)
    h.R.querySelector("[data-editlog]").click(); await tick();
    const edit = async (k, v) => { h.set(`le_${k}`, v); h.$("lesave").click(); await tick(25); return h.last(); };
    assert.strictEqual(await edit("count", "2.5"), "⚠️ Count Must Be A Whole Number");
    assert.strictEqual(await edit("count", "1"), "No Changes"); h.R.querySelector("[data-editlog]").click(); await tick();
    assert.strictEqual(await edit("price", "5.999"), "⚠️ Price Can Have Up To 2 Decimals");
    assert.strictEqual(await edit("price", "1e12"), "⚠️ Price Must Be A Number");
    h.set("le_price", "5"); assert.strictEqual(await edit("date", "9999-12-31"), "⚠️ That Date Is In The Future");
    assert.strictEqual(await edit("date", ""), "⚠️ Pick A Date");
    h.set("le_date", h.today()); assert.ok((await edit("price", "$7.5")).startsWith("✅ Saved:"), h.last()); assert.strictEqual(h.logs()[0].price, 7.5);
    await h.close();

    // tank editor
    await h.open("Alpha"); h.$("editbtn").click(); await tick();
    const saveEd = async (id, v) => { h.set(id, v); h.calls.length = 0; h.$("edsave").click(); await tick(25); return h.last(); };
    assert.strictEqual(await saveEd("ed_wcDays", "100000000"), "⚠️ Water Change Every (Days) Must Be 0 To 3,650"); assert.strictEqual(h.calls.length, 0);
    assert.strictEqual(await saveEd("ed_wcDays", "7.5"), "⚠️ Water Change Every (Days) Must Be A Whole Number"); h.set("ed_wcDays", "7");
    assert.strictEqual(await saveEd("ed_feedDays", "9999"), "⚠️ Feed Every (Days) Must Be 0 To 3,650"); h.set("ed_feedDays", "");
    assert.strictEqual(await saveEd("ed_started", "2999-01-01"), "⚠️ That Start Date Is In The Future"); h.set("ed_started", "");
    const row0 = h.R.querySelector("#rows_ls .erow"); row0.querySelector(".r-count").value = "9.5"; h.$("edsave").click(); await tick(25);
    assert.strictEqual(h.last(), "⚠️ Count For Neon Tetra Must Be A Whole Number"); row0.querySelector(".r-count").value = "9";
    const g0 = h.R.querySelector("#rows_gear .erow"); g0.querySelector(".r-every").value = "100000000"; h.$("edsave").click(); await tick(25);
    assert.strictEqual(h.last(), "⚠️ Days For FX4 Must Be 0 To 3,650"); assert.ok(h.$("edsave"), "editor still open");
    h.$("edcancel").click(); await tick(); await h.close();

    // supplies
    h.R.querySelector("[data-supopen]").click(); await tick();
    h.set("sp_qty", "abc"); h.$("spsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ On Hand Must Be A Number");
    h.set("sp_qty", "1000000000000"); h.$("spsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ On Hand Must Be 0 To 1,000,000");
    h.set("sp_qty", "2"); h.set("sp_exp", "1980-01-01"); h.$("spsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ That Expiry Date Is Before 1990");
    h.set("sp_exp", "2030-01-01"); h.$("spsave").click(); await tick(25); assert.ok(h.last().startsWith("✅ Saved"), "an expiry date may be in the future: " + h.last());

    // header Sale and Purchase
    h.$("saleopen").click(); await tick();
    h.set("swhat", "API kit"); h.set("sqty", "1.5"); h.set("sprice", "5"); h.calls.length = 0; h.$("ssave").click(); await tick(25);
    assert.strictEqual(h.last(), "⚠️ How Many Must Be A Whole Number"); assert.strictEqual(h.calls.length, 0);
    h.set("sqty", "1"); h.set("sprice", ""); h.$("ssave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ Enter The Total Received");
    h.set("sprice", "5.123"); h.$("ssave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ Total Received Can Have Up To 2 Decimals");
    h.set("sprice", "$5."); h.set("sdate", "9999-01-01"); h.$("ssave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ That Date Is In The Future");
    h.set("sdate", h.today()); h.$("ssave").click(); await tick(35); assert.ok(h.last().startsWith("✅ Logged:"), h.last());
    assert.strictEqual(h.logs().find((l) => l.what === "API kit").price, 5);
    h.$("buyopen").click(); await tick();
    h.set("bwhat", "Net"); h.set("bprice", "abc"); h.calls.length = 0; h.$("bsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ Total Paid Must Be A Number");
    h.set("bprice", ""); h.$("bsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ Enter The Total Paid");
    h.set("bprice", "4"); h.set("bqty", "2.5"); h.$("bsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ How Many Must Be A Whole Number");
    h.set("bqty", ""); h.set("bwhat", ""); h.$("bsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ Say What You Bought");
    h.set("bwhat", "Net"); h.set("bdate", "1900-01-01"); h.$("bsave").click(); await tick(25); assert.strictEqual(h.last(), "⚠️ That Date Is Before 1990"); assert.strictEqual(h.calls.length, 0);
    await h.close();

    // rack water change and Move
    h.$("rackwc").click(); await tick();
    for (const [v, msg] of [["12.5", "⚠️ Percent Must Be A Whole Number"], ["300", "⚠️ Percent Must Be 1 To 100"], ["0", "⚠️ Percent Must Be 1 To 100"], ["", "⚠️ Enter The Percent Changed"]]) { h.set("rwc_pct", v); h.calls.length = 0; h.$("rwcsave").click(); await tick(25); assert.strictEqual(h.last(), msg); assert.strictEqual(h.calls.length, 0); }
    await h.close();
    await h.open("Alpha"); h.$("movebtn").click(); await tick();
    for (const [v, msg] of [["1.5", "⚠️ Count Must Be A Whole Number"], ["abc", "⚠️ Count Must Be A Whole Number"], ["0", "⚠️ Enter How Many To Move"], ["", "⚠️ Enter How Many To Move"]]) { h.set("mv_count", v); h.calls.length = 0; h.$("mvsave").click(); await tick(25); assert.strictEqual(h.last(), msg); assert.strictEqual(h.calls.length, 0); }
    // every refusal in this block started with ⚠️
    assert.ok(h.toasts.every((t) => /^(✅|⚠️|🗑️|↩️|No Changes|Discarded Changes)/.test(t.message)), J(h.toasts.map((t) => t.message).filter((m) => !/^(✅|⚠️|🗑️|↩️|No Changes|Discarded Changes)/.test(m))));
  }

  // ================= Sale popup: nothing is pre-picked =================
  {
    const h = await boot({ tanks: TANKS() });
    h.$("saleopen").click(); await tick(); h.set("sprice", "10"); h.set("sqty", "2"); h.set("sfor", "a", "change"); await tick();
    assert.deepStrictEqual([...h.$("swhat_sel").options].map((o) => o.textContent), ["Choose…", "Neon Tetra", "Cory", "Mystery Snail", "➕ New Kind"]);
    assert.strictEqual(h.$("swhat_sel").value, "", "starts on Choose…");
    h.calls.length = 0; h.$("ssave").click(); await tick(60);
    assert.strictEqual(h.last(), "⚠️ Choose What You Sold"); assert.strictEqual(h.calls.length, 0); assert.strictEqual(h.count("a", "Neon Tetra"), 9);
    h.set("swhat_sel", "Cory", "change"); await tick(); assert.strictEqual(h.$("sprice").value, "10", "typed values kept");
    h.$("ssave").click(); await tick(80); assert.ok(h.last().startsWith("✅ Logged:"), h.last()); assert.strictEqual(h.count("a", "Cory"), 2);
    // a name typed before the tank is chosen is carried over
    h.$("saleopen").click(); await tick(); h.set("swhat", "cory"); h.set("sfor", "a", "change"); await tick(); assert.strictEqual(h.$("swhat_sel").value, "Cory");
    await h.close(); h.$("saleopen").click(); await tick(); h.set("swhat", "Old Heater"); h.set("sfor", "a", "change"); await tick();
    assert.strictEqual(h.$("swhat_sel").value, "__other__"); assert.strictEqual(h.$("swhat").value, "Old Heater");
  }

  // ================= L. one bad record never stops the card =================
  {
    // date helpers give null instead of throwing
    const h0 = await boot({ tanks: TANKS() }); const A = h0.w.ARC;
    for (const f of [() => A.addDays("garbage", 3), () => A.addDays("2026-12-01", 1e12), () => A.addDays(undefined, 1), () => A.addDays(5, 1), () => A.dstr(NaN), () => A.dstr(1e300), () => A.nextSat("garbage"), () => A.nextSat(null)]) assert.strictEqual(f(), null, String(f));
    assert.strictEqual(A.addDays("2026-12-01", 7), "2026-12-08"); assert.strictEqual(A.nextSat("2026-12-15"), "2026-12-19"); assert.strictEqual(A.dstr(A.dnum("2026-01-31")), "2026-01-31");
    assert.strictEqual(A.ago("garbage"), ""); assert.strictEqual(A.pretty("garbage"), "—"); assert.strictEqual(A.pretty(undefined), "—");

    // every odd record at once, each in its own tank, next to one good tank: hand edits and bad imports (the list from the field-abuse run)
    let seq = 0;
    const it = (s, d) => ({ uid: `u${++seq}`, summary: s, status: "needs_action", description: J(d) });
    const good = () => it("Good", { id: "good", group: "Fish", wcDays: 7, livestock: [{ name: "Platy", count: 5 }] });
    const tanks = [good()], log = [it("ok", { id: "kgood", tankId: "good", type: "note", note: "fine", date: "2026-12-02", sortKey: 1796200000000 })], supplies = [];
    const T = (label, x) => { const id = `t${++seq}`; tanks.push(it(label, { id, group: "Shrimp", wcDays: 7, livestock: [{ name: "Guppy", count: 3 }], ...x })); log.push(it("l", { id: `k${seq}`, tankId: id, type: "wc", date: "2026-12-01", sortKey: 1796100000000, pct: 20 })); };
    const Lg = (label, x) => { const id = `t${++seq}`; tanks.push(it(label, { id, group: "Shrimp", wcDays: 7, feedDays: 2, livestock: [{ name: "Guppy", count: 3 }] })); log.push(it("l", { id: `k${seq}`, tankId: id, date: "2026-12-01", sortKey: 1796100000000, ...x })); };
    const Sp = (label, x) => supplies.push(it(label, { id: `s${++seq}`, qty: 1, ...x }));
    for (const v of ["str", { a: 1 }, [null], ["str"], [5], [{ count: 3 }], [{ name: 5, count: 1 }], [{ name: "a", count: "x" }], [{ name: "a", count: -5 }], [{ name: "a", count: 2.5 }], [{ name: "a" }, { name: "a" }]]) T("tank.livestock=" + J(v), { livestock: v });
    for (const v of ["s", [null], [{ kind: "canister" }], [{ name: 5 }], [{ name: "F", every: 5, last: "garbage" }], [{ name: "F", every: "x" }], [{ name: "F", every: 5, last: 5 }], [{ name: "F", kind: 5 }], [{ name: "F", every: 1e9, last: "2026-12-01" }]]) T("tank.equipmentList=" + J(v), { equipmentList: v });
    for (const v of ["x", [null], [{ k: 5 }], [{ k: "ph", lo: "a", hi: {} }], [{ k: "c_x" }], [{}], [{ k: "c_x", name: 5, unit: 5 }]]) T("tank.waterParams=" + J(v), { waterParams: v });
    for (const v of [5, [null], [{ what: 5 }], [{ what: "a", amount: "x" }], [{ what: "a", amount: {}, unit: 5 }]]) T("tank.doses=" + J(v), { doses: v });
    for (const [k, vs] of Object.entries({ fastDays: ["Mon", 5, [5]], started: [12, "garbage", "2026-13-45", {}], wcDays: ["abc", -7, 1e12, 1e8, {}, 0.5], name: [5], group: [7, {}], feedDays: ["x", 1e12, -1, 0.5], notes: [5, {}], size: [5, {}], founders: [{}], archived: ["no"], planned: ["x"], waterPreset: [5, "nope"], food: [5], order: ["x"], line: [{}], stock: [[1]] })) for (const v of vs) T(`tank.${k}=` + J(v), { [k]: v });
    for (const [ty, k, vs] of [["wc", "date", [undefined, "garbage", 20261201, "2026-13-45", "", {}]], ["wc", "type", [undefined, 5, {}, ""]], ["wc", "sortKey", ["abc", {}]], ["wc", "pct", ["x", {}, -5]], ["feed", "date", ["garbage", "2026-13-45"]], ["filter", "date", ["garbage"]], ["molt", "date", ["garbage", "2026-13-45"]], ["molt", "what", [5, {}]], ["berried", "date", ["garbage"]], ["birth", "date", ["garbage"]], ["count", "count", ["many", {}, -3]], ["count", "date", ["garbage"]], ["test", "date", ["garbage"]], ["test", "p_ph", ["abc", {}, [1]]], ["sale", "price", ["abc", {}, -50]], ["sale", "count", ["x", {}]], ["sale", "what", [5, {}]], ["sale", "buyer", [5, {}]], ["sale", "note", [5, {}]], ["sale", "cat", [9, {}]], ["sale", "date", ["garbage", 5, undefined]], ["expense", "price", ["abc", {}]], ["expense", "what", [5, {}]], ["expense", "date", ["garbage", undefined]], ["added", "price", [{}]], ["dose", "amount", ["x", {}]], ["dose", "unit", [5]], ["note", "note", [5, {}]], ["note", "tankId", [5, {}]], ["loss", "what", [{}]]]) for (const v of vs) { const base = { type: ty, ...(ty === "sale" || ty === "expense" ? { price: 5 } : {}), ...(ty === "test" ? { p_ph: 7 } : {}) }; base[k] = v; Lg(`log(${ty}).${k}=` + (v === undefined ? "missing" : J(v)), base); }
    for (const [k, vs] of Object.entries({ qty: ["lots", {}, -4], unit: [5, {}], expires: ["garbage", 5, "2026-02-31"], note: [5, {}], low: ["x", {}] })) for (const v of vs) Sp(`supply.${k}=` + J(v), { [k]: v });
    log.push({ uid: "unull", summary: "no description", status: "needs_action" }, { uid: "ubad", summary: "not json", status: "needs_action", description: "{oops" });
    assert.ok(tanks.length > 120 && supplies.length === 12, `the whole list of odd records is tried: ${tanks.length}`);
    // in batches (a page with every one of them at once is slow to redraw in the test browser)
    const bad = tanks.slice(1), where = [];
    for (let at = 0; at < bad.length; at += 12) {
      const tanks = [good()].concat(bad.slice(at, at + 12));
      const h = await boot({ tanks, log, supplies: at ? [] : supplies });
      const t5 = () => {}; // these taps redraw at once: nothing to wait for
      // record texts (the tank's own name is the odd value written out, so it is left out of the check)
      const look = (name, l) => { const ov = h.$("ov"); let tx = (ov || h.R).textContent; for (const x of tanks) tx = tx.split(x.summary).join(""); for (const x of supplies) tx = tx.split(x.summary).join(""); const m = tx.match(NOISE); if (m) where.push(`${name}: ${l} shows ${m[0]}`); };
      assert.ok(h.R.querySelector("ha-card"), "main page drawn"); look("all", "main");
      const names = [...h.R.querySelectorAll("[data-open]")].map((b) => b.dataset.open);
      assert.ok(tanks.every((x) => names.includes(x.uid)), `every tank is listed: ${names.length} of ${tanks.length}`);
      assert.ok(![...h.R.querySelectorAll(".tile")].some((x) => x.textContent.includes("Can't Show")), "all of these are read well enough to show");
      for (const x of tanks) {
        const name = x.summary;
        try {
          const b = [...h.R.querySelectorAll("[data-open]")].find((e) => e.dataset.open === x.uid); assert.ok(b, "listed");
          b.click(); await t5(); assert.ok(h.$("ov") && (h.$("logbtn") || h.$("ov").textContent.includes("Archived: Unarchive To Log")), "tank popup opens"); assert.ok(!h.$("ov").textContent.includes("Can't Show"), "popup drawn"); look(name, "tank");
          if (x === tanks[1] && h.R.querySelector("[data-wc='20']")) { h.R.querySelector("[data-wc='20']").click(); await tick(25); assert.ok(h.last().startsWith("✅"), "a water change can still be logged: " + h.last()); look(name, "after wc"); }
          const isLog = name.startsWith("log("); // an odd log entry: its Edit Entry form; an odd tank: its editor
          if (isLog && h.R.querySelector("[data-editlog]")) { h.R.querySelector("[data-editlog]").click(); await t5(); assert.ok(h.$("lesave"), "edit entry opens"); look(name, "edit entry"); }
          if (!isLog) { h.$("editbtn").click(); await t5(); assert.ok(h.$("edsave"), "editor opens"); look(name, "edit tank"); }
        } catch (e) { assert.fail(`${name}: ${e.message}`); }
      }
      await h.close(); h.$("moneyopen").click(); await tick(15); assert.ok(h.$("ov") && !h.$("ov").textContent.includes("Can't Show")); look("all", "money"); await h.close();
      for (const b of [...h.R.querySelectorAll("[data-supopen]")].map((e) => e.dataset.supopen)) { h.R.querySelector(`[data-supopen="${b}"]`).click(); await t5(); assert.ok(h.$("spsave")); look(b, "supply"); h.$("spcancel").click(); await t5(); }
      for (const kind of ["log", "money", "json"]) { const x = h.card._exportData(kind, "2026"); assert.ok(typeof x.text === "string" && x.text.length > 10); }
      assert.ok(!NOISE.test(h.card._exportData("log", "2026").text.split("\r\n").map((r) => r.split(",").slice(2).join(",")).join("\n")), "no NaN / undefined in the spreadsheet");
      await h.open("Good"); h.set("fnote", "still works"); h.$("logbtn").click(); await tick(60); assert.ok(h.last().startsWith("✅ Logged:"), "the good tank still logs: " + h.last());
    }
    assert.deepStrictEqual(where, []);

    // last line of defence: a tile or a log row that still throws shows "Can't Show This One" and the rest works
    const h = await boot({ tanks: TANKS(), log: [rec("x", { id: "l1", tankId: "a", type: "note", note: "one", date: "2026-12-01", sortKey: 1 }), rec("y", { id: "l2", tankId: "a", type: "note", note: "two", date: "2026-12-02", sortKey: 2 })] });
    const tile = h.card._tileHtml.bind(h.card); h.card._tileHtml = (t) => { if (t.id === "b") throw new Error("boom"); return tile(t); };
    const fmt = h.card._formatLog.bind(h.card); h.card._formatLog = (l, o) => { if (l._d.id === "l1") throw new Error("boom"); return fmt(l, o); };
    h.card._render(); await tick();
    const tiles = [...h.R.querySelectorAll(".tile")].map((x) => x.textContent);
    assert.strictEqual(tiles.length, 3); assert.ok(tiles.find((x) => x.includes("Beta")).includes("⚠️ Can't Show This One")); assert.ok(!tiles.find((x) => x.includes("Alpha")).includes("Can't Show"));
    await h.open("Alpha");
    const lines = [...h.R.querySelectorAll(".logline")].map((x) => x.textContent);
    assert.strictEqual(lines.length, 2); assert.ok(lines.some((x) => x.includes("⚠️ Can't Show This One")) && lines.some((x) => x.includes("two")), J(lines));
    const delBtn = [...h.R.querySelectorAll(".logline")].find((x) => x.textContent.includes("Can't Show")).querySelector("[data-del]"); assert.ok(delBtn, "the entry that can't be shown can still be deleted");
    delBtn.click(); await tick(); [...h.R.querySelectorAll(".logline")].find((x) => x.textContent.includes("Can't Show")).querySelector("[data-del]").click(); await tick(80);
    assert.strictEqual(h.logs().length, 1); assert.strictEqual(h.logs()[0].id, "l2");
    // a popup that can't be drawn says so
    const h3 = await boot({ tanks: TANKS() }); h3.card._itemModalHtml = () => { throw new Error("boom"); };
    await h3.open("Alpha"); assert.ok(h3.$("ov").textContent.includes("⚠️ Can't Show This One")); assert.ok(h3.R.querySelectorAll(".tile").length === 3); await h3.close(); assert.strictEqual(h3.$("ov"), null);
  }

  // ================= M. tank editor: gear rename keeps last / every, duplicates refused, blank count = not counted =================
  {
    const h = await boot({ tanks: TANKS() });
    await h.open("Alpha"); h.$("editbtn").click(); await tick();
    const gearRows = () => [...h.R.querySelectorAll("#rows_gear .erow")];
    gearRows()[0].querySelector(".r-name").value = "Fluval FX4";
    h.card._render(); // a redraw in between keeps the row's identity
    h.$("edsave").click(); await tick(80); assert.ok(h.last().startsWith("✅"), h.last());
    assert.deepStrictEqual(h.tank("a").equipmentList[0], { name: "Fluval FX4", kind: "canister", every: 45, last: "2026-11-20" });
    assert.strictEqual(h.tank("a").equipmentList[1].name, "Sponge");
    // two gear rows with the same name ignoring case
    h.$("editbtn").click(); await tick(); h.R.querySelector("[data-addrow=gear]").click(); gearRows().pop().querySelector(".r-name").value = "fluval fx4";
    h.calls.length = 0; h.$("edsave").click(); await tick(60);
    assert.strictEqual(h.last(), `⚠️ "fluval fx4" is in the equipment list twice. Give each a different name.`); assert.strictEqual(h.calls.length, 0);
    gearRows().pop().querySelector("[data-rx]").click();
    // two livestock rows with the same name ignoring case
    h.R.querySelector("[data-addrow=ls]").click(); const lr = [...h.R.querySelectorAll("#rows_ls .erow")].pop(); lr.querySelector(".r-name").value = "neon tetra";
    h.$("edsave").click(); await tick(60); assert.strictEqual(h.last(), `⚠️ "Neon Tetra" is in the livestock list twice. Put them on one row.`); assert.strictEqual(h.calls.length, 0);
    // a blank count is saved as null (not counted), as existing data has it
    lr.querySelector(".r-name").value = "Otocinclus"; lr.querySelector(".r-count").value = "";
    h.$("edsave").click(); await tick(80); assert.ok(h.last().startsWith("✅"), h.last());
    { const { base, ...oto } = h.tank("a").livestock.find((x) => x.name === "Otocinclus"); void base; assert.deepStrictEqual(oto, { name: "Otocinclus", count: null }); }
    assert.deepStrictEqual(h.tank("a").livestock.find((x) => x.name === "Mystery Snail"), { name: "Mystery Snail", count: null });
  }

  // ================= N. Archive "tap again" times out after 5 seconds =================
  {
    const h = await boot({ tanks: TANKS() });
    const RT = h.w.setTimeout; const timers = []; h.w.setTimeout = (fn, ms, ...a) => (ms === 5000 ? (timers.push(fn), 0) : RT(fn, ms, ...a));
    await h.open("Beta"); h.$("archbtn").click(); await tick();
    assert.strictEqual(h.$("archbtn").textContent, "Tap Again To Archive"); assert.strictEqual(timers.length, 1, "a 5 second timer was set");
    timers[0](); await tick();
    assert.strictEqual(h.$("archbtn").textContent, "🗄️ Archive", "no longer armed"); assert.ok(!h.tank("b").archived);
    h.$("archbtn").click(); await tick(); assert.strictEqual(h.$("archbtn").textContent, "Tap Again To Archive"); assert.ok(!h.tank("b").archived, "the tap after the timeout only arms it again");
    h.$("archbtn").click(); await tick(80); assert.strictEqual(h.tank("b").archived, true); assert.strictEqual(h.last(), "✅ Archived Beta");
  }

  // ================= O. wording and display =================
  {
    const today = new Date(); const p = (n) => String(n).padStart(2, "0"); const d0 = `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}`;
    const lg = (id, d, i) => rec(id, { id, date: d0, sortKey: Date.now() - 100000 + i, ...d });
    const h = await boot({ tanks: TANKS(), log: [
      lg("c1", { tankId: "r", type: "count", what: "Blue Dream", count: 60 }, 1), lg("c2", { tankId: "r", type: "count", what: "Nerite Snail", count: 3 }, 2),
      lg("s1", { tankId: "r", type: "sale", what: "Blue Dream", count: 10, price: 100, cat: "Shrimp" }, 3), lg("a1", { tankId: "r", type: "added", what: "Blue Dream", count: 5, price: 30 }, 4),
      lg("l1", { tankId: "r", type: "loss", what: "Nerite Snail", count: 1 }, 5),
      lg("g1", { tankId: null, type: "note", note: "general note" }, 6), lg("g2", { tankId: null, type: "expense", what: "Salt", price: 8, cat: "Supplies" }, 7),
    ] });
    // the shrimp estimate starts from the shrimp's own Count, not the snail Count that came after it
    const reds = h.card._model().tanks.find((t) => t.id === "r");
    assert.strictEqual(reds.est, 55, "60 counted − 10 sold + 5 added; the snail count and loss are left out"); assert.strictEqual(reds.health && reds.health.k !== "gone", true);
    const tileTxt = [...h.R.querySelectorAll(".tile")].find((x) => x.textContent.includes("Reds")).textContent; assert.ok(tileTxt.includes("≈55 Shrimp") && !tileTxt.includes("Basically gone"), tileTxt);
    // round 4: a Count logged later (ts) replaces the number whatever its date, as on the tank: Added +5 dated Dec 1,
    // then a Count of 18 dated Nov 20 logged after it is ≈18, not 23
    const hts = await boot({ tanks: TANKS(), log: [
      rec("t1", { id: "t1", tankId: "r", type: "added", what: "Blue Dream", count: 5, date: "2026-12-01", sortKey: 3000, ts: 1000 }),
      rec("t2", { id: "t2", tankId: "r", type: "count", what: "Blue Dream", count: 18, date: "2026-11-20", sortKey: 2000, ts: 2000 }),
    ] });
    assert.strictEqual(hts.card._model().tanks.find((t) => t.id === "r").est, 18, "the Count logged last wins");
    // a Count with no name is still the whole tank; a later named shrimp Count replaces it
    const hw = await boot({ tanks: TANKS(), log: [lg("w1", { tankId: "r", type: "count", count: 42 }, 1), lg("w2", { tankId: "r", type: "loss", count: 2 }, 2)] });
    assert.strictEqual(hw.card._model().tanks.find((t) => t.id === "r").est, 40);
    const hx = await boot({ tanks: TANKS(), log: [lg("w1", { tankId: "r", type: "count", count: 42 }, 1), lg("w2", { tankId: "r", type: "count", what: "Blue Dream", count: 50 }, 2), lg("w3", { tankId: "r", type: "count", what: "Nerite Snail", count: 4 }, 3)] });
    assert.strictEqual(hx.card._model().tanks.find((t) => t.id === "r").est, 50);
    // Money tile: money in and money out are on separate lines, never added under one label
    const mt = h.$("moneyopen").innerHTML, mm = h.card._model().money, tt = h.w.ARC.MONEY.tile(mm.moneySales, mm.moneySpends, h.w.ARC.todayStr());
    assert.ok(!/Sold:|Spent:/.test(mt) && mt.includes("This Month") && mt.includes("This Year") && mt.includes(h.w.ARC.fmtMoney(tt.year.in)) && mt.includes(h.w.ARC.fmtMoney(tt.year.spent)), mt); assert.ok(!mt.includes("$130"), mt);
    const m = h.card._model().money; assert.deepStrictEqual(P(J(m.soldByCat)), { Shrimp: 100 }); assert.deepStrictEqual(P(J(m.byCat)), { Shrimp: 30, Supplies: 8 });
    // the heading says what the list is: every entry with no tank
    const heads = [...h.R.querySelectorAll("ha-card .sect2")].map((x) => x.textContent.trim());
    assert.ok(heads.includes("General Purchases & Sales") && !heads.some((x) => x.includes("Sales Not Tied")), J(heads));
    // default Sale category: the tank's section, or the animal picked
    h.$("saleopen").click(); await tick(); assert.strictEqual(h.$("scat").value, "Other", "no tank: Other, not Shrimp");
    h.set("sfor", "a", "change"); await tick(); assert.strictEqual(h.$("scat").value, "Fish");
    h.set("swhat_sel", "Mystery Snail", "change"); await tick(); assert.strictEqual(h.$("scat").value, "Snails");
    h.set("sfor", "r", "change"); await tick(); assert.strictEqual(h.$("scat").value, "Shrimp");
    h.set("scat", "Plants", "change"); h.set("swhat_sel", "Nerite Snail", "change"); await tick(); assert.strictEqual(h.$("scat").value, "Plants", "a category picked by hand stays");
    await h.close();
    await h.open("Reds"); h.set("ev", "sale", "change"); await tick(); assert.strictEqual(h.$("f_cat").value, "Shrimp");
    h.set("f_what_sel", "Nerite Snail", "change"); await tick(); assert.strictEqual(h.$("f_cat").value, "Snails", "follows the animal picked");
    h.set("f_cat", "Other", "change"); h.set("f_what_sel", "Blue Dream", "change"); await tick(); assert.strictEqual(h.$("f_cat").value, "Shrimp", "picking another animal: follows it again");
    await h.close();
    // the toast says what happened to the count
    await h.open("Alpha");
    const log = async (ev, what, count, price) => { h.set("ev", ev, "change"); await tick(); h.set("f_what_sel", what, "change"); await tick(); h.set("f_count", count); if (price) h.set("f_price", price); h.$("logbtn").click(); await tick(80); return h.last(); };
    assert.strictEqual(await log("loss", "Cory", "10"), "⚠️ Only 4 Cory In Alpha", "more than counted is refused"); assert.strictEqual(h.count("a", "Cory"), 4);
    assert.ok(/· 4$/.test(await log("loss", "Cory", "4")), h.last()); assert.strictEqual(h.count("a", "Cory"), 0);
    assert.ok(/^Already Saved: .*Cory · 4\. Tap Again To Save Another$/.test(await log("loss", "Neon Tetra", "")), "a tap right after a save that would repeat the reset form asks first, keeping its Undo: " + h.last()); assert.ok(h.toasts[h.toasts.length - 1].action, "Undo kept");
    h.$("logbtn").click(); await tick(80); assert.strictEqual(h.last(), "⚠️ Enter How Many", "a Loss needs a number (test121)"); assert.strictEqual(h.count("a", "Neon Tetra"), 9);
    assert.ok((await log("birth", "Neon Tetra", "")).endsWith(" · Count Not Changed"), h.last());
    assert.ok((await log("sale", "Neon Tetra", "", "5")).endsWith(" · Count Not Changed"), h.last());
    assert.ok((await log("loss", "Mystery Snail", "1")).endsWith(" · Count Not Changed (Not Counted Yet)"), h.last()); assert.strictEqual(h.count("a", "Mystery Snail"), null);
    assert.ok(/· 2$/.test(await log("loss", "Neon Tetra", "2")), "an ordinary loss has no extra note: " + h.last()); assert.strictEqual(h.count("a", "Neon Tetra"), 7);
    await h.close();
    h.$("saleopen").click(); await tick(); h.set("sfor", "a", "change"); await tick(); h.set("swhat_sel", "Neon Tetra", "change"); await tick(); h.set("sqty", "50"); h.set("sprice", "20"); h.$("ssave").click(); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Only 7 Neon Tetra In Alpha"); assert.strictEqual(h.count("a", "Neon Tetra"), 7);
    h.set("sqty", "7"); h.$("ssave").click(); await tick(80);
    assert.ok(h.last().startsWith("✅"), h.last()); assert.strictEqual(h.count("a", "Neon Tetra"), 0);
  }

  // ================= P. Recent: Show More =================
  {
    const logs = []; for (let i = 1; i <= 30; i++) logs.push(rec(`n${i}`, { id: `n${i}`, tankId: "a", type: "note", note: `note ${i}`, date: "2026-12-01", sortKey: i }));
    const h = await boot({ tanks: TANKS(), log: logs });
    await h.open("Alpha");
    const n = () => h.R.querySelectorAll(".logline").length;
    assert.strictEqual(n(), 12); assert.strictEqual(h.$("recentmore").textContent, "Show More"); assert.ok(/min-height:\s*44px/.test(h.$("recentmore").getAttribute("style")), "44px tap target");
    assert.ok(h.$("ov").textContent.includes("Showing the newest 12 of 30"));
    h.$("recentmore").click(); await tick(); assert.strictEqual(n(), 24);
    h.$("recentmore").click(); await tick(); assert.strictEqual(n(), 30); assert.strictEqual(h.$("recentmore"), null, "nothing more to show");
    assert.ok([...h.R.querySelectorAll(".logline")].pop().textContent.includes("note 1"), "the oldest entry can be reached");
    await h.close(); await h.open("Alpha"); assert.strictEqual(n(), 12, "back to 12 when the tank is opened again");
    await h.close(); await h.open("Beta"); assert.strictEqual(h.$("recentmore"), null);
  }

  // ================= Q. Add / Edit Tank: a tap outside doesn't throw typing away =================
  {
    const h = await boot({ tanks: TANKS() });
    const outside = async () => { h.$("ov").dispatchEvent(new h.w.MouseEvent("click", { bubbles: true })); await tick(); };
    h.$("addtankbtn").click(); await tick(); await outside(); assert.strictEqual(h.$("ed_name"), null, "nothing typed: a tap outside closes it");
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "Delta"); h.toasts.length = 0; await outside();
    assert.strictEqual(h.$("ed_name").value, "Delta", "still open, typing kept"); assert.strictEqual(h.last(), "⚠️ Not Saved Yet. Tap Outside Again To Discard");
    h.card._render(); assert.strictEqual(h.$("ed_name").value, "Delta");
    await outside(); assert.strictEqual(h.$("ed_name"), null, "a second tap discards");
    // Edit Tank: a changed row counts as typing too
    await h.open("Alpha"); h.$("editbtn").click(); await tick(); await outside(); assert.strictEqual(h.$("edsave"), null, "unchanged editor closes");
    await h.open("Alpha"); h.$("editbtn").click(); await tick(); h.R.querySelector("#rows_ls .r-count").value = "11"; await outside();
    assert.ok(h.$("edsave"), "kept open"); assert.strictEqual(h.R.querySelector("#rows_ls .r-count").value, "11");
    h.$("edsave").click(); await tick(80); assert.strictEqual(h.count("a", "Neon Tetra"), 11);
    // other popups still close on a tap outside
    h.$("saleopen").click(); await tick(); h.set("sprice", "5"); await outside(); assert.ok(h.$("ssave"), "a typed Sale asks first"); await outside(); assert.strictEqual(h.$("ssave"), null);
    h.$("saleopen").click(); await tick(); await outside(); assert.strictEqual(h.$("ssave"), null, "an empty Sale closes on one tap");
  }

  // ================= R. Export =================
  {
    const h = await boot({ tanks: TANKS(), supplies: SUPS(), log: [
      rec("2026-12-01 · Old Name · Water Change · 20%", { id: "e1", tankId: "a", type: "wc", pct: 20, date: "2026-12-01", sortKey: 1 }),
      rec("2026-12-02 · Old Name · Note", { id: "e2", tankId: "a", type: "note", note: "Café añejo", date: "2026-12-02", sortKey: 2 }),
      rec("2026-12-03 · Old Name · Sale", { id: "e3", tankId: "a", type: "sale", what: "Cory", count: 1, price: 4, date: "2026-12-03", sortKey: 3 }),
    ] });
    const csv = h.card._exportData("log", "2026").text;
    assert.strictEqual(csv.charCodeAt(0), 0xfeff, "starts with a BOM");
    const rows = csv.slice(1).trim().split("\r\n").map((x) => x.split(","));
    assert.strictEqual(rows[0][rows[0].length - 1], "Note");
    assert.deepStrictEqual(rows.slice(1).map((x) => x[x.length - 1]), ["", "Café añejo", ""], "Note holds the note only");
    assert.ok(!csv.includes("Old Name"), "no old tank name"); assert.ok(rows.slice(1).every((x) => x[1] === "Alpha"));
    const money = h.card._exportData("money", "2026").text; assert.strictEqual(money.charCodeAt(0), 0xfeff);
    assert.ok(!h.card._exportData("json", "2026").text.startsWith("﻿"), "the JSON backup has no BOM");
    let copied = null; h.w.ARC.copyText = async (t) => { copied = t; }; await h.card._copy(h.card._exportData("log", "2026")); assert.ok(copied.startsWith("Date,Tank"), "Copy leaves the BOM out");
    let saved = null; h.w.ARC.saveFile = async (f) => { saved = f; return "ok"; }; await h.card._download(h.card._exportData("log", "2026")); assert.strictEqual(saved.text.charCodeAt(0), 0xfeff);
    // "1 jar", not "1 jars"
    const sup = h.R.querySelector(".suplist").textContent;
    assert.ok(sup.includes("1 jar ") || /1 jar\b(?!s)/.test(sup), sup); assert.ok(!/1 jars|1 bottles/.test(sup), sup); assert.ok(sup.includes("2 boxes"), sup);
    assert.ok(/1 bottle · Low · Expire[sd]/.test(sup), "low and expiry both shown: " + sup);
    h.R.querySelector("[data-supinc]").click(); await tick(80); assert.strictEqual(h.last(), "✅ Filter Floss: 3 boxes");
    h.R.querySelector("[data-supdec]").click(); h.R.querySelector("[data-supdec]").click(); await tick(120); assert.strictEqual(h.last(), "✅ Filter Floss: 1 box");
  }

  console.log("test50 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
