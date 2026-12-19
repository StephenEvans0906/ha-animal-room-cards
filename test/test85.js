// Search (spec 9): the pure searchModel (word order, case, archived, removed plants, 50 cap) and the search box in the card.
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

(async () => {
  const day = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const lg = (id, tank, d, what, note, n) => ({ uid: `ul-${id}`, summary: `${what} ${note || ""}`, status: "needs_action", description: J({ id, tankId: tank, type: "note", date: day(n), what, note, sortKey: 1e12 - n * 1e6, updated: 1, v: 1 }) });
  const tanks = () => [
    rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetra", count: 6 }, { name: "Corydoras", count: 3 }], plants2: [{ id: "p1", name: "Java Fern" }, { id: "p2", name: "Amazon Sword", gone: true }] }),
    rec("Old Betta Bowl", { id: "tb", name: "Old Betta Bowl", group: "Fish", archived: true, livestock: [{ name: "Betta", count: 1 }] }),
  ];

  const key = (h, e) => (h.R.activeElement || h.$("ov")).dispatchEvent(new h.w.KeyboardEvent("keydown", { key: e, bubbles: true, composed: true }));

  // pure function
  {
    const h = await boot({ tanks: tanks(), log: [lg("l1", "ta", 1, "Algae", "scrubbed glass", 1), lg("l2", "tb", 2, "Feeding", "pellets", 2)] });
    const S = h.w.ARC.searchModel, m = h.card._model();
    const names = (r, k) => Array.from(r.groups[k], (x) => x.name);
    assert.strictEqual(S(m, "").total, 0, "empty query shows nothing");
    assert.strictEqual(S(m, "   ").total, 0);
    assert.deepStrictEqual(names(S(m, "TETRA neon"), "livestock"), ["Neon Tetra"], "any order, any case");
    assert.deepStrictEqual(names(S(m, "main"), "tanks"), ["Main 40"]);
    const bet = S(m, "betta");
    assert.deepStrictEqual(names(bet, "tanks"), ["Old Betta Bowl"]);
    assert.strictEqual(bet.groups.tanks[0].archived, true, "archived tanks are included and flagged");
    assert.strictEqual(bet.groups.livestock[0].archived, true);
    const pl = S(m, "sword");
    assert.deepStrictEqual(names(pl, "plants"), ["Amazon Sword"]); assert.strictEqual(pl.groups.plants[0].gone, true, "removed plant is found and flagged");
    assert.deepStrictEqual(names(S(m, "fern"), "plants"), ["Java Fern"]);
    assert.strictEqual(S(m, "zzzz").total, 0);
    assert.strictEqual(S(m, "glass scrubbed").groups.log.length, 1, "log note, any word order");
    assert.strictEqual(S(m, "pellets").groups.log[0].tankUid, "u-tb");
    // a tank record without plants2 is fine
    assert.doesNotThrow(() => S({ tanks: [{ uid: "x", name: "Bare", livestock: [] }], logs: [], tanksById: {} }, "bare"));
    h.card.remove();
  }

  // the 50 cap, newest first
  {
    const logs = []; for (let i = 0; i < 60; i++) logs.push(lg(`m${i}`, "ta", 0, "Moss", `batch ${i}`, i + 1));
    const h = await boot({ tanks: tanks(), log: logs });
    const r = h.w.ARC.searchModel(h.card._model(), "moss");
    assert.strictEqual(r.total, 60); assert.strictEqual(r.shown, 50); assert.strictEqual(r.groups.log.length, 50);
    assert.ok(r.groups.log[0].log.summary.includes("batch 0"), "newest first");
    h.$("searchbtn").click(); await tick();
    h.set("sq", "moss"); await tick();
    assert.ok(h.$("sres").textContent.includes("Showing 50 Of 60"));
    h.card.remove();
  }

  // the box in the card
  {
    const h = await boot({ tanks: tanks(), log: [lg("l1", "ta", 1, "Algae", "scrubbed <b>glass</b>", 1)] });
    assert.ok(h.$("searchbtn"), "🔍 in the header");
    h.$("searchbtn").click(); await tick();
    assert.ok(h.$("ov") && h.$("sq"), "search box opens");
    assert.strictEqual(h.R.activeElement, h.$("sq"), "focused on open");
    assert.strictEqual(h.$("sres").textContent.trim(), "", "empty query shows nothing");
    h.set("sq", "nomatchhere"); assert.ok(h.$("sres").textContent.includes("No Matches"));
    h.set("sq", "sword"); let t = h.$("sres").textContent;
    assert.ok(t.includes("Plants") && t.includes("Amazon Sword") && t.includes("Removed"));
    h.set("sq", "betta"); assert.ok(h.$("sres").textContent.includes("Archived"));
    // markup in data is escaped
    h.set("sq", "glass"); assert.ok(!h.$("sres").querySelector("b b") && h.$("sres").textContent.includes("<b>glass</b>"), "esc()");
    // tap a tank result: its popup
    h.set("sq", "main"); h.R.querySelector("#sres [data-sopen]").click(); await tick();
    assert.ok(h.$("mtitle").textContent.includes("Main 40"), "tank popup opened"); assert.ok(!h.$("sq"));
    h.$("close").click(); await tick();
    // tap a log result: the log editor for that entry
    h.$("searchbtn").click(); await tick(); h.set("sq", "glass");
    h.R.querySelector("#sres [data-sle]").click(); await tick();
    assert.ok(h.$("mtitle").textContent.includes("Main 40")); assert.ok(h.R.querySelector(".logedit"), "log editor open");
    h.$("lecancel").click(); await tick(); h.$("close").click(); await tick();
    // Escape closes the box
    h.$("searchbtn").click(); await tick();
    key(h, "Escape"); await tick();
    assert.ok(!h.$("ov"), "Escape closes search");
    // close button
    h.$("searchbtn").click(); await tick(); h.$("close").click(); await tick();
    assert.ok(!h.$("ov"), "✕ closes search");
    h.card.remove();
  }
  console.log("test85 ok");
})().catch((e) => { console.error(e); process.exit(1); });
