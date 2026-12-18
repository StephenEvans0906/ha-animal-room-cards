// Boot the NEW phone app (app/www/index.html + its scripts) in jsdom on a set of phone files, linked to a fake
// Home Assistant (websocket). Mirrors test/test73.js appPart.
const L = require("./lib.js");
const { NEW, J, P, tick, read } = L;
const path = require("path");

async function bootApp(files, ha, { repo = NEW } = {}) {
  const { JSDOM } = require(path.join(NEW, "node_modules/jsdom"));
  const base = "https://abc.ui.nabu.casa";
  files["fishroom/ha-auth.json"] = files["fishroom/ha-auth.json"] || J({ base, clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 3600e3 });
  const writes = []; // phone file writes
  class WS {
    constructor() { setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); }
    send(t) { const m = JSON.parse(t), out = (x) => setTimeout(() => this.onmessage({ data: J(x) }), 1); if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" }); ha.conn.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } })); }
    close() {}
  }
  const html = read(repo, "app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const w = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" }).window;
  w.fetch = async (u) => { if (/build\.json/.test(u)) return { json: async () => ({ number: 82, commit: "acabbcd0000", date: "2026-12-18" }) }; throw new Error("offline"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { writes.push(p); files[p] = data; return { uri: p }; } },
    Share: {}, Browser: { async open() {}, async close() {} }, App: { addListener() {}, async getLaunchUrl() {} }, CapacitorHttp: { async request() { throw new Error("not needed"); } } } };
  w.WebSocket = WS; w.ARC_DEVICE_DATES = true;
  const toasts = [];
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js"]) w.eval(read(repo, f));
  const scripts = [];
  const real = w.FishLogic.runScript;
  w.FishLogic.runScript = async (store, svc, data, o) => { const r = await real(store, svc, data, o); scripts.push({ svc, data, r }); return r; };
  for (const f of ["app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(repo, f));
  const $ = (id) => w.document.getElementById(id);
  // every toast the app shows
  const tt = $("toasttext");
  new w.MutationObserver(() => { const s = tt.textContent; if (s && toasts[toasts.length - 1] !== s) toasts.push(s); }).observe(tt, { childList: true, characterData: true, subtree: true });
  const app = { w, $, files, writes, toasts, scripts,
    card: () => w.document.querySelector("fish-room-card"),
    phone: () => { const o = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) o[n] = P(files[`fishroom/${n}.json`] || "[]"); return o; },
    syncline: () => $("syncline").textContent,
    async idle(max = 20000) { const t0 = Date.now(); await tick(200); while (Date.now() - t0 < max) { const s = $("syncline").textContent; if (!/⏳/.test(s)) { await tick(300); if (!/⏳/.test($("syncline").textContent)) return; } await tick(100); } },
  };
  return app;
}
module.exports = { bootApp };
