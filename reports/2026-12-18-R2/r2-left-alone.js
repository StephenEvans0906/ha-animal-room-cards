// R2: R1 #3. Records Home Assistant sent that Siphon left alone are said after a normal sync (not only in a review).
// Run from the repo root: REPO=$PWD NODE_PATH=./node_modules node <path>/r2-left-alone.js (setup copied from test/test38.js)
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const S = require(process.env.REPO + "/app/www/sync.js");
const { Store, memoryBackend } = require(process.env.REPO + "/app/www/store.js");
const LocalHass = require(process.env.REPO + "/app/www/localhass.js");
const FishLogic = require(process.env.REPO + "/app/www/fishlogic.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(process.env.REPO, p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

let uidN = 0;
const item = (summary, d, status) => ({ uid: `u${++uidN}`, summary, status: status || "needs_action", description: J(d) });
const mark = (list, id, deleted, summary) => item(id, { id, list, deleted, summary: summary || id, v: 1 });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const clone = (x) => JSON.parse(J(x));
const ops = (arr) => arr.map((o) => `${o.op}:${o.list}:${o.summary || o.rename || o.uid}`).sort();

// ---- a pretend Home Assistant holding the four lists ----
function fakeHA(lists) {
  const E = S.ENTITY, ha = { lists: {}, calls: [], failAfter: null };
  for (const [name, eid] of Object.entries(E)) ha.lists[eid] = clone(lists[name] || []).map((x) => ({ ...x, uid: `ha-${x.uid}` }));
  ha.conn = {
    ha_version: "2026.12.1",
    async call(m) {
      if (m.type === "auth/current_user") return { name: "Stephen" };
      if (m.type === "todo/item/list") { if (!ha.lists[m.entity_id]) throw new Error("Entity not found"); return { items: clone(ha.lists[m.entity_id]) }; }
      if (m.type === "call_service" && m.domain === "todo") {
        ha.calls.push(m);
        if (ha.failAfter != null && ha.calls.length > ha.failAfter) throw new Error("Connection lost");
        const L = ha.lists[m.target.entity_id], d = m.service_data;
        if (m.service === "add_item") { L.push({ uid: `ha-new-${++uidN}`, summary: d.item, status: "needs_action", description: d.description }); return null; }
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "update_item") {
          const i = find(d.item);
          L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) };
          return null;
        }
        if (m.service === "remove_item") { for (const r of d.item) L.splice(find(r), 1); return null; }
      }
      throw new Error(`Unknown command ${m.type}`);
    },
    close() {},
  };
  ha.view = () => Object.fromEntries(Object.entries(E).map(([n, eid]) => [n, ha.lists[eid]]));
  return ha;
}
(async () => {
  const base = "https://abc.ui.nabu.casa";
  const haL = empty();
  haL.tanks.push(item("From HA Tank", { id: "fh", name: "From HA Tank", group: "Fish", size: "20g", wcDays: 7, updated: 1, v: 1 }));
  const ha = fakeHA(haL);
  class WS {
    constructor() { setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); }
    send(t) { const m = JSON.parse(t); const out = (x) => setTimeout(() => this.onmessage({ data: J(x) }), 1);
      if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" });
      ha.conn.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } })); }
    close() {}
  }
  const files = { "fishroom/ha-auth.json": J({ base, clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 3600e3 }) };
  for (const [n, v] of Object.entries({ tanks: [], log: [], supplies: [], deleted: [] })) files[`fishroom/${n}.json`] = J(v);
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("no build.json"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const listeners = {};
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: {}, Browser: { async open() {}, async close() {} }, App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() {} },
    CapacitorHttp: { async request() { throw new Error("not needed"); } } } };
  w.WebSocket = WS; w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  const $ = (id) => w.document.getElementById(id), t = (id) => $(id).textContent.replace(/\s+/g, " ").trim(), shown = (id) => !$(id).classList.contains("hidden");
  await tick(200);
  if (shown("syncline") && /waiting/.test(t("syncline"))) { $("syncline").click(); $("sp_go").click(); await tick(250); }
  console.log("first sync:", t("syncline"));
  // Home Assistant now has a normal new supply plus two records Siphon leaves alone: one with no name, one with no id
  ha.lists["todo.fish_supplies"].push({ uid: "ha-s", summary: "Prime", status: "needs_action", description: J({ id: "sup-9", name: "Prime", qty: 2, updated: Date.now(), v: 1 }) });
  ha.lists["todo.fish_log"].push({ uid: "ha-b", summary: "   ", status: "needs_action", description: J({ id: "lb", tankId: "fh", type: "note", what: "x", date: "2026-12-18", updated: Date.now(), v: 1 }) });
  ha.lists["todo.fish_log"].push({ uid: "ha-n", summary: "No id note", status: "needs_action", description: "not json" });
  listeners.resume(); await tick(300);
  const detail = t("ha_detail");
  console.log("after a normal sync:", t("syncline"), "\n  detail:", detail);
  const ok = /Left alone in Home Assistant/.test(detail) && /no name/.test(detail);
  console.log(ok ? "ok    #3 records left alone are said after a normal sync" : "FAIL  #3 records left alone are not said after a normal sync");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
