// Card fixes from the Duet round 9 report: Move deletes both halves, Count Kept note, zero net, °C range edge, tile badge units, Tomorrow, Purchase wording.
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
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}

const S = require("../app/www/sync.js");

(async () => {
  const ARC = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const tanks = () => [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 4 }] }), rec("Quarantine", { id: "tb", name: "Quarantine", group: "Fish", wcDays: 7, livestock: [] })];
  const delBtn = (h) => h.R.querySelector("#ov [data-del]");
  const delVia = async (h, uid) => { await h.card._removeLog("todo.fish_log", uid, "label"); await tick(80); };

  // F1: deleting one half of a Move deletes both and puts both tanks back
  for (const which of [0, 1]) {
    const h = await boot({ tanks: tanks() });
    const mv = await h.card._script("fish_move", { from: "ta", to: "tb", what: "Guppy", count: 4 });
    assert.ok(mv.ok, J(mv)); await tick(80);
    assert.strictEqual(h.st.lists.log.length, 2, "two halves logged");
    assert.strictEqual(h.tankByName("Main 40").livestock.length === 0 || h.tankByName("Main 40").livestock[0].count === 0, true);
    const half = h.st.lists.log.find((x) => P(x.description).move === (which ? "in" : "out"));
    h.calls.length = 0; h.toasts.length = 0;
    await delVia(h, half.uid);
    assert.strictEqual(h.st.lists.log.length, 0, "both halves are gone");
    assert.strictEqual(h.last(), "🗑️ Deleted The Move: 4 Guppy Back In Main 40", h.last());
    assert.strictEqual(h.tankByName("Main 40").livestock.find((x) => x.name === "Guppy").count, 4, "source tank put back");
    const dest = h.tankByName("Quarantine").livestock.find((x) => x.name === "Guppy");
    assert.ok(!dest || !dest.count, "destination tank put back");
    assert.strictEqual(h.calls.filter((c) => c.service === "fish_log_remove").length, 1, "one fish_log_remove call: both halves in one save (Z2 K6)");
  }
  // the partner can't be found: delete the one, name the other tank
  {
    const h = await boot({ tanks: tanks() });
    await h.card._script("fish_move", { from: "ta", to: "tb", what: "Guppy", count: 4 }); await tick(80);
    const out = h.st.lists.log.find((x) => P(x.description).move === "out"), inn = h.st.lists.log.find((x) => P(x.description).move === "in");
    h.st.lists.log = h.st.lists.log.filter((x) => x !== inn); await h.st.saveList("log"); await tick(40);
    h.toasts.length = 0; await delVia(h, out.uid);
    assert.ok(/Only This Half Deleted: Its Other Half Isn't In Quarantine$/.test(h.last()) && !/Still In Recent/.test(h.last()), h.last());
  }
  // the delete fails: both halves are one save (Z2 K6), so neither goes and the toast says nothing was deleted
  {
    const h = await boot({ tanks: tanks() });
    await h.card._script("fish_move", { from: "ta", to: "tb", what: "Guppy", count: 4 }); await tick(80);
    const real = h.card._script.bind(h.card);
    h.card._script = async (svc, d) => (svc === "fish_log_remove" ? { ok: false, error: "boom" } : real(svc, d));
    h.toasts.length = 0; await delVia(h, h.st.lists.log.find((x) => P(x.description).move === "out").uid);
    assert.ok(/^⚠️/.test(h.last()), h.last());
    assert.strictEqual(h.st.lists.log.length, 2, "both halves kept");
  }

  // I4: the delete leaves the number because a later Count sets it
  {
    const h = await boot({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] });
    await h.card._script("fish_log", { tank: "ta", type: "added", what: "Neon", count: 10, date: ARC(5), as_new: true });
    await h.card._script("fish_log", { tank: "ta", type: "loss", what: "Neon", count: 1, date: ARC(3) });
    await h.card._script("fish_log", { tank: "ta", type: "count", what: "Neon", count: 8, date: ARC(1) }); await tick(80);
    const loss = h.st.lists.log.find((x) => P(x.description).type === "loss");
    h.toasts.length = 0; const t0 = Date.now(); await delVia(h, loss.uid);
    assert.ok(/Neon Count Kept: A Later Count Sets It$/.test(h.last()), h.last());
    assert.strictEqual(h.tankByName("Main 40").livestock.find((x) => x.name === "Neon").count, 8);
  }

  // C1 / D4 / F4 on the page
  {
    const h = await boot({ tanks: tanks() });
    // a sale and a purchase of the same amount: net is zero, not "−$0"
    await h.card._script("fish_log", { tank: "ta", type: "sale", what: "Guppy", count: 1, price: 0.3 });
    await h.card._script("fish_log", { tank: "ta", type: "expense", what: "Net", price: 0.1, cat: "Other" });
    await h.card._script("fish_log", { tank: "ta", type: "expense", what: "Food", price: 0.2, cat: "Other" }); await tick(80);
    const html = h.card.shadowRoot.innerHTML;
    assert.ok(!/−\$0(?![.\d])/.test(html), "no red −$0: " + (html.match(/.{60}−\$0(?![.\d]).{30}/s) || [""])[0]);
    const m = h.R.getElementById("moneyopen"); assert.ok(m, "money tile"); assert.ok(!/mt-v neg/.test(m.innerHTML), m.innerHTML); assert.ok(/class="mt-x">[^<]*<\/span><span class="mt-w">\$\d[\d,]*<\/span>/.test(m.innerHTML), "tile has whole-dollar amounts for a narrow screen: " + m.innerHTML);
    assert.ok(/\$0(?![.\d])/.test(m.textContent) && !/[−+]\$0(?![.\d])/.test(m.textContent), "a zero net is plain $0: " + m.textContent);
    // F4: Purchase wording
    const lab = h.card._readable("2026-12-18 · General · Expense · Net · $4");
    assert.strictEqual(lab.replace(/, \d{4}(?= ·)/, ""), "Fri, Dec 18 · General · Purchase · Net · $4"); // a past year shows its year
    m.click(); await tick();
    assert.ok(!/Expense/.test(h.R.querySelector(".modal").textContent), "no Expense word in the Money popup");
    // D4: a water change dated tomorrow
    assert.strictEqual(h.w.ARC.ago(ARC(-1)), "tomorrow"); assert.strictEqual(h.w.ARC.ago(ARC(-2)), "in 2d"); assert.strictEqual(h.w.ARC.ago(ARC(1)), "yesterday");
  }

  // D2 / D3: a value on the shown edge is in range in °C; the tile badge says the number the way the popup does (with its unit)
  {
    const mk = () => [rec("Warm", { id: "tw", name: "Warm", group: "Fish", wcDays: 7, livestock: [], waterParams: [{ k: "temp", lo: 72, hi: 82 }] })];
    const warn = (h) => { const b = h.R.querySelector(".badge.warn"); return b ? b.textContent : ""; };
    const setUnit = async (h, u) => { h.card._tempUnit = () => u; h.card._render(); await tick(30); };
    const h = await boot({ tanks: mk() });
    await h.card._script("fish_log", { tank: "tw", type: "test", extra: { p_temp: 82.04 }, date: ARC(0) }); await tick(60);
    assert.ok(/Temp/i.test(warn(h)) && /82\.04°F/.test(warn(h)), "°F: 82.04 is over 82, and the badge has its unit: " + warn(h));
    await setUnit(h, "C");
    assert.ok(!/Temp/i.test(warn(h)), "°C: 27.8 equals the shown edge 27.8, in range: " + warn(h));
    const h2 = await boot({ tanks: mk() });
    await h2.card._script("fish_log", { tank: "tw", type: "test", extra: { p_temp: 85 }, date: ARC(0) }); await tick(60);
    assert.ok(/Temp 85°F/.test(warn(h2)), warn(h2));
    await setUnit(h2, "C");
    assert.ok(/Temp 29\.4°C/.test(warn(h2)), "badge in the unit shown: " + warn(h2));
  }
  console.log("test75 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
