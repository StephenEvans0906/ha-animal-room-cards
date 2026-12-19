// Review fixes: Moved Out / Moved In, one-tank pre-select, Earlier Years, test labels, year ranges, Sale/Purchase wording, WC from Started.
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
async function boot(lists, { without = [], units = false, pref = null, gate = false } = {}) {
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
  if (pref) w.localStorage.setItem("fishroom/pref.tempUnit", pref);
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(gate ? { pro_gate: true } : {}), ...(units ? { units_pref: true } : {}) });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}


const today = () => new Date().toISOString().slice(0, 10);
const addD = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const pr = (s) => new Date(Date.parse(s + "T00:00:00Z")).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const tk = (id, extra = {}) => rec(id[0].toUpperCase() + id.slice(1), { id, name: id[0].toUpperCase() + id.slice(1), group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 10 }], ...extra });
const txt = (el) => el.textContent.replace(/\s+/g, " ");
const logs = (h) => h.st.lists.log.map((x) => P(x.description));
const sale = (id, date, price, tankId = "alpha") => rec(`${date} · Alpha · Sale · Neon · 1 · $${price}`, { id, tankId, type: "sale", what: "Neon", count: 1, price, cat: "Fish", date, sortKey: Date.parse(date + "T00:00:00Z"), ts: Date.parse(date + "T00:00:00Z") });
(async () => {
  const T = today(), Y = +T.slice(0, 4);
  // ---- 1. Move shows as a move, with a date ----
  for (const without of [[], ["fish_move"]]) {
    const h = await boot({ tanks: [tk("alpha"), tk("beta", { livestock: [] })] }, { without });
    await h.open("Alpha");
    h.R.getElementById("movebtn").click(); await tick();
    assert.ok(h.$("mv_date") && h.$("mv_date").value === T, "date defaults today");
    h.set("mv_dest", "beta"); h.set("mv_what", "Neon"); h.set("mv_count", "4"); h.set("mv_date", "2099-01-01");
    h.$("mvsave").click(); await tick(80);
    assert.ok(h.last().startsWith("⚠️") && !logs(h).length, "future date refused: " + h.last());
    const d3 = addD(T, -3);
    h.set("mv_date", d3); h.$("mvsave").click(); await tick(120);
    const L = logs(h), out = L.find((x) => x.move === "out"), inn = L.find((x) => x.move === "in");
    assert.ok(out && inn, "both halves marked");
    assert.strictEqual(out.type, "loss"); assert.strictEqual(inn.type, "added");
    assert.strictEqual(out.moveTank, "beta"); assert.strictEqual(inn.moveTank, "alpha");
    assert.strictEqual(out.date, d3); assert.strictEqual(inn.date, d3);
    const sums = h.st.lists.log.map((x) => x.summary);
    if (!without.length) {
      assert.ok(sums.includes(`${d3} · Alpha · Moved Out · Neon · 4`), sums.join("|"));
      assert.ok(sums.includes(`${d3} · Beta · Moved In · Neon · 4`), sums.join("|"));
    }
    assert.strictEqual(h.tankByName("Alpha").livestock[0].count, 6); assert.strictEqual(h.tankByName("Beta").livestock[0].count, 4);
    await h.open("Alpha");
    const t = txt(h.R);
    assert.ok(t.includes("Moved Out") && !/Loss · Neon · 4/.test(t), "Recent says Moved Out");
    h.R.querySelector("[data-editlog]").click(); await tick();
    assert.ok(txt(h.R.querySelector(".logedit")).includes("Moved Out"), "Edit Entry header");
    assert.ok(txt(h.R.querySelector("#le_type")).includes("Moved Out"), "type select");
  }
  // ---- 2. top Sale / Purchase pre-select the only tank ----
  {
    const h = await boot({ tanks: [tk("alpha")] });
    h.$("saleopen").click(); await tick();
    assert.strictEqual(h.$("sfor").value, "alpha"); assert.strictEqual(h.$("scat").value, "Fish", "category follows");
    h.$("close").click(); await tick();
    h.$("buyopen").click(); await tick();
    assert.strictEqual(h.$("bfor").value, "alpha"); assert.strictEqual(h.$("bcat").value, "Fish");
    const h2 = await boot({ tanks: [tk("alpha"), tk("beta")] });
    h2.$("saleopen").click(); await tick(); assert.strictEqual(h2.$("sfor").value, "");
    const h3 = await boot({ tanks: [tk("alpha"), tk("beta", { archived: true })] });
    h3.$("saleopen").click(); await tick(); assert.strictEqual(h3.$("sfor").value, "alpha", "archived tanks don't count");
  }
  // ---- 3. free view: Earlier Years; 5. year ranges ----
  {
    const lg = [sale("s1", `${Y}-01-01`, 10), sale("s2", `${Y - 1}-01-05`, 20), rec("x", { id: "e1", tankId: "alpha", type: "expense", what: "Food", price: 5, cat: "Food", date: `${Y - 1}-02-02`, sortKey: Date.parse(`${Y - 1}-02-02T00:00:00Z`) })];
    const free = await boot({ tanks: [tk("alpha")], log: lg }, { gate: true });
    free.$("moneyopen").click(); await tick();
    const dets = [...free.R.querySelectorAll("details.earlier")];
    assert.strictEqual(dets.length, 2, "one per list");
    assert.ok(dets.every((d) => /^Earlier Years \(1\)$/.test(txt(d.querySelector("summary")))) && dets.every((d) => !d.open), "collapsed heading with count");
    assert.ok(txt(free.R).includes("Past Years With Siphon Pro"));
    const pro = await boot({ tanks: [tk("alpha")], log: lg });
    pro.$("moneyopen").click(); await tick();
    assert.strictEqual(pro.R.querySelectorAll("details.earlier").length, 0, "Pro view unchanged");
    assert.ok(txt(pro.R).includes(`Jan 5, ${Y - 1} – Jan 1, ${Y}`), "range with years: " + txt(pro.R).slice(0, 800));
    const same = await boot({ tanks: [tk("alpha")], log: [sale("s1", `${Y}-01-01`, 10), sale("s3", `${Y}-01-02`, 10)] });
    same.$("moneyopen").click(); await tick();
    assert.ok(txt(same.R).includes("Jan 1 – Jan 2") && !txt(same.R).includes(`, ${Y} –`), "same year: no year");
  }
  // ---- 4. test form labels ----
  {
    const h = await boot({ tanks: [tk("alpha", { waterParams: [{ k: "temp" }, { k: "ph" }] })] });
    await h.open("Alpha"); h.R.querySelector("[data-test]").click(); await tick();
    assert.deepStrictEqual([...h.R.querySelectorAll(".tlname")].map((x) => x.textContent), ["Temp (°F)", "pH"]);
    const c = await boot({ tanks: [tk("alpha", { waterParams: [{ k: "temp" }] })] }, { units: true, pref: "C" });
    await c.open("Alpha"); c.R.querySelector("[data-test]").click(); await tick();
    assert.deepStrictEqual([...c.R.querySelectorAll(".tlname")].map((x) => x.textContent), ["Temp (°C)"]);
  }
  // ---- 6. Sale / Purchase wording and toast dates ----
  {
    const h = await boot({ tanks: [tk("alpha")] });
    h.$("saleopen").click(); await tick();
    assert.ok([...h.R.querySelectorAll("#swhat_sel option")].some((o) => o.textContent === "➕ New Kind"), "sale: New Kind");
    h.set("swhat_sel", "Neon", "change"); await tick();
    h.set("sqty", "1"); h.set("sprice", "5"); h.$("ssave").click(); await tick(120);
    assert.ok(h.last().startsWith("✅") && h.last().includes(pr(T)) && !h.last().includes(T), "sale toast date: " + h.last());
    assert.ok(h.st.lists.log.some((x) => x.summary.startsWith(T)), "stored summary stays ISO");
    h.$("buyopen").click(); await tick();
    assert.ok([...h.R.querySelectorAll("#bwhat_sel option")].some((o) => o.textContent === "➕ New Kind"), "buy: New Kind");
    h.set("bwhat_sel", "Neon", "change"); await tick();
    h.set("bqty", "2"); h.set("bprice", "7"); h.$("bsave").click(); await tick(120);
    assert.ok(h.last().startsWith("✅") && h.last().includes(pr(T)) && !h.last().includes(T), "purchase toast date: " + h.last());
    h.$("saleopen").click(); await tick();
    assert.ok(!/\(optional\)/.test(h.R.innerHTML) && h.R.innerHTML.includes("Buyer (Optional)"), "Optional capitalised");
  }
  // ---- 7. water change due counts from Started ----
  {
    const h = await boot({ tanks: [tk("old", { started: addD(T, -10) }), tk("fresh", { started: addD(T, -3) }), tk("fut", { started: addD(T, 5) }), tk("none"), tk("junk", { started: "soon" })] });
    const tile = (n) => txt([...h.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(n)));
    assert.ok(tile("Old").includes("WC Overdue 3d"), tile("Old"));
    assert.ok(tile("Fresh").includes("WC In 4d"), tile("Fresh"));
    // no usable Started date (and nothing logged): counts from today (W1 4)
    for (const n of ["Fut", "None", "Junk"]) assert.ok(tile(n).includes("WC In 7d"), tile(n));
  }
  console.log("test68 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test68", e); process.exit(1); });
