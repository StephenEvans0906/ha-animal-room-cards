// Card side of the second round: Edit Tank rename sends renamedFrom, backdated Loss / Move are left to the script, toasts find the tank by fx.tank,
// and the app recounts after a sync (script fish_recount).
// NEEDS THE FISHLOGIC MERGE: "rename sends renamedFrom" checks only the call (passes now); the counts it expects after the rename, and the
// real fish_recount, are guarded by `FishLogic.fishRecount` / `SCRIPTS.fish_recount` being there.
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
  const HAVE = !!(FishLogic.SCRIPTS && FishLogic.SCRIPTS.fish_recount);
  const h = await boot({ tanks: [rec("Ta", { id: "ta", name: "Ta", group: "Fish", wcDays: 7, livestock: [] }), rec("Tb", { id: "tb", name: "Tb", group: "Fish", wcDays: 7, livestock: [] })] });
  const sc = (svc, d) => h.card._script(svc, d);
  assert.ok((await sc("fish_log", { tank: "ta", type: "added", what: "Neon", count: 10, date: ARC(10), as_new: true })).ok);
  await tick();
  await h.open("Ta");

  // 1. rename in Edit Tank sends renamedFrom
  h.$("editbtn").click(); await tick();
  const row = h.R.querySelector("#rows_ls .erow"); assert.strictEqual(row.dataset.orig, "Neon");
  row.querySelector(".r-name").value = "Neon Prime";
  h.calls.length = 0; h.$("edsave").click(); await tick(150);
  const upd = h.calls.find((c) => c.service === "fish_tank_update");
  assert.ok(upd, "saved through fish_tank_update");
  assert.strictEqual(upd.data.changes.livestock[0].renamedFrom, "Neon", J(upd.data));
  assert.strictEqual(upd.data.changes.livestock[0].name, "Neon Prime");
  if (HAVE) { // fishlogic merged: the renamed row keeps its history, so a Loss of 1 is accepted
    const r = await sc("fish_log", { tank: "ta", type: "loss", what: "Neon Prime", count: 1 });
    assert.ok(r.ok, "[needs merge] " + J(r));
  }
  // a row that wasn't renamed sends no renamedFrom
  h.R.getElementById("close")?.click(); await tick(); await h.open("Ta"); h.$("editbtn").click(); await tick();
  h.R.querySelector("#rows_ls .erow .r-count").value = "4"; h.calls.length = 0; h.$("edsave").click(); await tick(150);
  const upd2 = h.calls.find((c) => c.service === "fish_tank_update");
  assert.ok(upd2 && !("renamedFrom" in upd2.data.changes.livestock[0]), J(upd2 && upd2.data));
  h.R.getElementById("close")?.click(); await tick();

  // 3. a backdated Loss is not blocked by the card (today's number would block it); the script decides
  const g = await boot({ tanks: [rec("Ta", { id: "ta", name: "Ta", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 2 }] })] });
  await g.open("Ta");
  const sel = g.R.getElementById("ev"); assert.ok(sel, "log form");
  const fill = (date, count) => { g.set("ev", "loss", "change"); g.set("f_what_sel", "Neon", "change"); g.set("f_count", String(count)); if (g.$("fdate")) g.set("fdate", date); };
  const realScript = g.card._script.bind(g.card);
  const seen = [];
  g.card._script = async (svc, d) => { seen.push([svc, d]); return svc === "fish_log" ? { ok: true, id: "x1", summary: "Loss" } : realScript(svc, d); };
  fill(ARC(5), 5); g.$("logbtn").click(); await tick(80);
  assert.ok(seen.some(([s, d]) => s === "fish_log" && d.count === 5 && d.date === ARC(5)), "backdated Loss reached the script: " + J(seen));
  // a refusal from the script keeps the form and says so
  g.card._script = async (svc, d) => (svc === "fish_log" ? { ok: false, error: `Only 1 Neon On ${ARC(5)}` } : realScript(svc, d));
  g.toasts.length = 0; fill(ARC(5), 5); g.$("logbtn").click(); await tick(80);
  assert.strictEqual(g.last(), `⚠️ Only 1 Neon On ${g.w.ARC.pretty(ARC(5))}: Check The Date`);
  assert.ok(g.$("logbtn"), "the form stays open"); assert.strictEqual(g.$("f_count").value, "5", "what was typed is kept");
  // today's date keeps the card's own check
  g.card._script = realScript; g.toasts.length = 0; g.set("fdate", ARC(0)); g.$("logbtn").click(); await tick(80);
  assert.strictEqual(g.last(), "⚠️ Only 2 Neon In Ta");
  // 4. toast finds the tank by fx.tank
  const k = await boot({ tanks: [rec("Ta", { id: "ta", name: "Ta", group: "Fish", wcDays: 7, livestock: [] })] });
  assert.ok((await k.card._script("fish_log", { tank: "ta", type: "added", what: "Neon", count: 5, as_new: true })).ok); await tick();
  const logIt = k.st.lists.log[0], d0 = P(logIt.description);
  logIt.description = J({ ...d0, tankId: "stale-id", fx: { ...(d0.fx || {}), tank: "ta" } }); await k.st.saveList("log");
  await k.card._removeLog("todo.fish_log", logIt.uid, "Added"); await tick(80);
  assert.ok(/Neon Now 0|Neon Now/.test(k.last()) || /Deleted/.test(k.last()), k.last());
  console.log("card part ok");

  // 2. the app recounts after a sync that changed records
  await appPart(HAVE);
  console.log("test73 ok" + (HAVE ? "" : " (fishlogic merge not in: real recount skipped)")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

async function appPart() {
  const base = "https://abc.ui.nabu.casa";
  const E = S.ENTITY, lists = {};
  for (const [name, eid] of Object.entries(E)) lists[eid] = [];
  const hdesc = { id: "fh", name: "From HA Tank", group: "Fish", size: "20g", wcDays: 7, updated: 1, v: 1 };
  lists[E.tanks].push({ uid: "ha-1", summary: "From HA Tank", status: "needs_action", description: J(hdesc) });
  const calls = [];
  const conn = { async call(m) {
    if (m.type === "auth/current_user") return { name: "S" };
    if (m.type === "todo/item/list") return { items: JSON.parse(J(lists[m.entity_id] || [])) };
    if (m.type === "call_service" && m.domain === "todo") { const L = lists[m.target.entity_id], d = m.service_data; if (m.service === "add_item") L.push({ uid: "n" + L.length, summary: d.item, status: "needs_action", description: d.description }); return null; }
    throw new Error("unknown " + m.type);
  } };
  class WS {
    constructor() { setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); }
    send(t) { const m = JSON.parse(t), out = (x) => setTimeout(() => this.onmessage({ data: J(x) }), 1); if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" }); conn.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } })); }
    close() {}
  }
  const files = { "fishroom/ha-auth.json": J({ base, clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 3600e3 }) };
  for (const n of ["tanks", "log", "supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const w = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" }).window;
  w.fetch = async () => { throw new Error("no build.json"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: {}, Browser: { async open() {}, async close() {} }, App: { addListener() {}, async getLaunchUrl() {} }, CapacitorHttp: { async request() { throw new Error("not needed"); } } } };
  w.WebSocket = WS; w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js"]) w.eval(read(f));
  // watch the scripts the app runs; fish_recount is answered here when the merged fishlogic isn't in yet
  const real = w.FishLogic.runScript;
  w.FishLogic.runScript = async (store, svc, data, o) => { calls.push(svc); return svc === "fish_recount" && !(w.FishLogic.SCRIPTS && w.FishLogic.SCRIPTS.fish_recount) ? { ok: true, changed: [] } : real(store, svc, data, o); };
  for (const f of ["app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  const $ = (id) => w.document.getElementById(id);
  await tick(150);
  $("syncline").click(); $("sp_go").click(); await tick(300);
  assert.ok(/^✅ Synced/.test($("msg").textContent.trim()), $("msg").textContent);
  assert.ok(calls.includes("fish_recount"), "recount ran after a sync that changed records: " + J(calls));
  // a second sync with nothing to change does not recount
  calls.length = 0; $("ha_check").click(); await tick(300);
  assert.ok(!calls.includes("fish_recount"), "no recount when nothing changed: " + J(calls));
  // a failing recount: a ⚠️ toast, and it is noted
  w.FishLogic.runScript = async (store, svc, data, o) => (svc === "fish_recount" ? { ok: false, error: "boom" } : real(store, svc, data, o));
  lists[E.tanks].push({ uid: "ha-2", summary: "Second", status: "needs_action", description: J({ id: "sc", name: "Second", group: "Fish", wcDays: 7, updated: 2, v: 1 }) });
  $("ha_check").click(); await tick(300);
  assert.ok(/Counts Not Rechecked/.test($("toast").textContent), $("toast").textContent);
}
