// Shared boot for the P repros: the real app page (app/www/index.html + app.js and its modules) in jsdom,
// with a fake Capacitor layer, a fake Home Assistant behind a fake WebSocket, and hooks to break things.
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/c2-P";
const { JSDOM } = require(path.join(REPO, "node_modules", "jsdom"));
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// A fake Home Assistant: todo lists by entity id, with hooks.
function fakeHA(init = {}) {
  const E = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  const lists = {}; for (const eid of Object.values(E)) lists[eid] = (init[eid] || []).map((x) => ({ ...x }));
  let n = 0;
  const ha = { E, lists, log: [], hooks: { beforeCall: null }, sockets: [] };
  ha.call = async (m) => {
    ha.log.push(m.type === "call_service" ? `${m.service} ${m.target && m.target.entity_id}` : m.type);
    if (ha.hooks.beforeCall) await ha.hooks.beforeCall(m);
    if (m.type === "auth/current_user") return { name: "Stephen" };
    if (m.type === "todo/item/list") return { items: JSON.parse(J(lists[m.entity_id] || [])) };
    if (m.type === "call_service" && m.domain === "todo") {
      const L = lists[m.target.entity_id], d = m.service_data;
      if (m.service === "add_item") L.push({ uid: `ha${++n}`, summary: d.item, status: "needs_action", description: d.description });
      else if (m.service === "update_item") { const it = L.find((x) => x.uid === d.item); if (!it) throw new Error("no such item"); if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; }
      else if (m.service === "remove_item") { const u = [].concat(d.item); for (const x of u) { const i = L.findIndex((y) => y.uid === x); if (i >= 0) L.splice(i, 1); } }
      return null;
    }
    throw new Error("unknown " + m.type);
  };
  // the WebSocket class the app opens
  ha.WS = class {
    constructor(url) {
      this.url = url; this.readyState = 0; ha.sockets.push(this);
      if (ha.hooks.connect) { const r = ha.hooks.connect(this); if (r === "hang") return; if (r === "error") { setTimeout(() => { this.onerror && this.onerror(); this.onclose && this.onclose(); }, 1); return; } }
      setTimeout(() => { this.readyState = 1; this.onmessage({ data: J({ type: "auth_required" }) }); }, 1);
    }
    send(t) {
      if (this.readyState !== 1) return;
      const m = JSON.parse(t), out = (x) => setTimeout(() => { if (this.readyState === 1) this.onmessage({ data: J(x) }); }, 1);
      if (m.type === "auth") { const bad = ha.hooks.authInvalid === true || (typeof ha.hooks.authInvalid === "number" && ha.hooks.authInvalid-- > 0); return out(bad ? { type: "auth_invalid" } : { type: "auth_ok", ha_version: "2026.12.1" }); }
      ha.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => { if (e && e.silent) return; out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } }); });
    }
    // the network goes away: Android closes the socket
    drop() { this.readyState = 3; setTimeout(() => this.onclose && this.onclose(), 1); }
    close() { this.readyState = 3; }
  };
  return ha;
}

// boot({files, ha, http, now, owner, ln, ss, buildJson, onWrite, beforeScripts})
async function boot(o = {}) {
  const files = o.files || {};
  for (const n of ["tanks", "log", "supplies", "deleted"]) if (!(`fishroom/${n}.json` in files)) files[`fishroom/${n}.json`] = "[]";
  if (o.owner) files["fishroom/owner.json"] = J({ unlocked: true });
  const html = read("app/www/index.html").replace(/<script[^>]*>[\s\S]*?<\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  if (o.now != null) { const RD = w.Date; const shift = () => (typeof o.now === "function" ? o.now() : o.now) - RD.now(); w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift()); } static now() { return RD.now() + shift(); } }; }
  w.fetch = o.buildJson ? async () => ({ json: async () => o.buildJson }) : async () => { throw new Error("no build.json"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const listeners = {}; const h = { w, files, listeners, left: 0, opened: [], writes: [], http: [] };
  const fsPlugin = {
    async readFile({ path: p }) { if (o.onRead) await o.onRead(p); if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
    async writeFile({ path: p, data }) { h.writes.push(p); if (o.onWrite) await o.onWrite(p, data); files[p] = data; return { uri: p }; },
    async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; },
  };
  w.Capacitor = {
    isNativePlatform: () => o.native !== false,
    Plugins: {
      Filesystem: fsPlugin,
      Share: { async share() {} },
      Browser: { async open(x) { h.opened.push(x.url); }, async close() {} },
      App: { addListener(ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); return Promise.resolve({ remove() {} }); }, async getLaunchUrl() { return o.launchUrl ? { url: o.launchUrl } : undefined; }, async minimizeApp() { h.left++; }, async exitApp() { h.left++; } },
      CapacitorHttp: { async request(r) { h.http.push(r); if (o.http) return o.http(r); throw new Error("offline"); } },
      ...(o.ln ? { LocalNotifications: o.ln } : {}),
      ...(o.ss ? { SecureStoragePlugin: o.ss } : {}),
    },
  };
  if (o.ha) w.WebSocket = o.ha.WS;
  w.ARC_DEVICE_DATES = true;
  w.SIPHON_FEEDBACK_EMAIL = "siphon.app.help@gmail.com";
  w.__openUrl = (u) => h.opened.push(u);
  if (o.beforeScripts) o.beforeScripts(w);
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js"]) w.eval(read(f));
  if (o.afterModules) o.afterModules(w);
  w.eval(read("app/www/app.js"));
  await tick(o.settle || 200);
  const $ = (id) => w.document.getElementById(id);
  Object.assign(h, {
    $, shown: (id) => !$(id).classList.contains("hidden"),
    card: () => w.document.querySelector("fish-room-card"),
    R: () => w.document.querySelector("fish-room-card").shadowRoot,
    fire: async (ev, arg, ms = 60) => { for (const cb of listeners[ev] || []) cb(arg); await tick(ms); },
    back: async (ms = 60) => { for (const cb of listeners.backButton || []) cb({ canGoBack: false }); await tick(ms); },
    toast: () => $("toasttext").textContent,
    msg: () => $("msg").textContent,
    lists: (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]"),
  });
  return h;
}
const authFile = (base = "https://abc.ui.nabu.casa", extra = {}) => J({ base, clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 3600e3, ...extra });
module.exports = { boot, fakeHA, rec, tick, J, read, REPO, authFile };
