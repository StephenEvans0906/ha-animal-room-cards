// Runs in the page before the app: pretend phone (Capacitor) + pretend Home Assistant.
(() => {
  const J = JSON.stringify, LS = window.localStorage;
  const load = (k, d) => { try { return JSON.parse(LS.getItem(k)) ?? d; } catch (e) { return d; } };
  const files = load("__files", {}); const saveFiles = () => LS.setItem("__files", J(files));
  const secure = load("__secure", {}); const saveSecure = () => LS.setItem("__secure", J(secure));
  const ENT = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  const ha = window.__ha = load("__ha", null) || { lists: { "todo.fish_tanks": [], "todo.fish_log": [], "todo.fish_supplies": [], "todo.fish_deleted": [] }, n: 0, tokens: { refresh: "R1", access: "A1" }, calls: [] };
  const saveHA = window.__saveHA = () => LS.setItem("__ha", J(ha));
  const T = window.__t = { online: true, tokenMode: "ok", wsDelay: 2, log: [], listeners: {}, opened: [], shared: [], clip: [], writeFail: false, release: load("__release", { body: "Test build 1", assets: [{ name: "fish-room.apk" }] }), launchUrl: null, left: 0 };
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: {
      async readFile({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { data: files[path] }; },
      async writeFile({ path, data }) { if (T.writeFail) throw new Error("No space left on device"); files[path] = data; saveFiles(); return { uri: "file:///cache/" + path }; },
      async stat({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { size: files[path].length }; },
    },
    Share: { async share(o) { T.shared.push(o); if (T.shareCancel) throw new Error("Share canceled"); } },
    Browser: { async open({ url }) { T.opened.push(url); }, async close() {} },
    App: { addListener(ev, cb) { (T.listeners[ev] = T.listeners[ev] || []).push(cb); }, async getLaunchUrl() { return T.launchUrl ? { url: T.launchUrl } : undefined; }, async minimizeApp() { T.left++; }, async exitApp() { T.left++; } },
    Clipboard: { async write({ string }) { T.clip.push(string); } },
    SecureStoragePlugin: {
      async get({ key }) { if (!(key in secure)) throw new Error("Item with given key does not exist"); return { value: secure[key] }; },
      async set({ key, value }) { secure[key] = value; saveSecure(); return { value: true }; },
      async remove({ key }) { delete secure[key]; saveSecure(); return { value: true }; },
    },
    CapacitorHttp: { async request({ url, method, data }) {
      T.log.push(["http", method, url]);
      if (!T.online) throw new Error("Unable to resolve host");
      if (url.includes("api.github.com")) return { status: 200, data: T.release };
      if (url.includes("github.io")) return T.pages ? { status: 200, data: '<link rel="redirect_uri" href="io.github.stephenevans0906.fishroom://auth-callback">' } : { status: 404, data: "" };
      if (url.endsWith("/auth/token")) {
        const f = typeof data === "string" ? Object.fromEntries(new URLSearchParams(data)) : data || {};
        if (f.action === "revoke" || f.token && !f.grant_type) { T.revoked = true; return { status: 200, data: {} }; }
        if (f.grant_type === "authorization_code") { if (f.code !== "CODE1") return { status: 400, data: { error: "invalid_request", error_description: "Invalid code" } }; return { status: 200, data: { access_token: ha.tokens.access, refresh_token: ha.tokens.refresh, expires_in: 1800, token_type: "Bearer" } }; }
        if (f.grant_type === "refresh_token") {
          if (T.tokenMode === "revoked" || f.refresh_token !== ha.tokens.refresh) return { status: 400, data: { error: "invalid_grant" } };
          if (T.tokenMode === "500") return { status: 500, data: "Server error" };
          ha.tokens.access = "A" + (++ha.n); saveHA(); return { status: 200, data: { access_token: ha.tokens.access, expires_in: 1800, token_type: "Bearer" } };
        }
      }
      return { status: 404, data: "" };
    } },
  } };
  const clone = (x) => JSON.parse(J(x));
  window.WebSocket = class {
    constructor(url) { this.url = url; T.log.push(["ws", url]);
      setTimeout(() => { if (!T.online) { this.onerror && this.onerror(new Event("error")); this.onclose && this.onclose({}); return; } this.onopen && this.onopen({}); this._out({ type: "auth_required" }); }, T.wsDelay); }
    _out(x) { setTimeout(() => { if (!this.closed && this.onmessage) this.onmessage({ data: J(x) }); }, T.wsDelay); }
    send(t) { const m = JSON.parse(t);
      if (m.type === "auth") return this._out(m.access_token === ha.tokens.access && T.tokenMode !== "badaccess" ? { type: "auth_ok", ha_version: "2026.12.1" } : { type: "auth_invalid", message: "Invalid access token" });
      let result, error;
      try {
        if (T.dropAfter != null && --T.dropAfter < 0) { this.closed = true; setTimeout(() => this.onclose && this.onclose({}), 1); return; }
        if (m.type === "auth/current_user") result = { name: "Stephen" };
        else if (m.type === "todo/item/list") { if (!ha.lists[m.entity_id]) throw new Error("Entity not found"); result = { items: clone(ha.lists[m.entity_id]) }; }
        else if (m.type === "call_service" && m.domain === "todo") {
          ha.calls.push([m.service, m.target.entity_id, m.service_data]);
          const L = ha.lists[m.target.entity_id], d = m.service_data;
          const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item: " + ref); return i; };
          if (m.service === "add_item") L.push({ uid: "ha-" + (++ha.n), summary: d.item, status: "needs_action", description: d.description });
          else if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
          else if (m.service === "remove_item") for (const r of d.item) L.splice(find(r), 1);
          else throw new Error("Unknown service");
          saveHA(); result = { context: {} };
        } else throw new Error("Unknown command " + m.type);
      } catch (e) { error = e; }
      this._out(error ? { id: m.id, type: "result", success: false, error: { code: "x", message: error.message } } : { id: m.id, type: "result", success: true, result });
    }
    close() { this.closed = true; }
  };
  window.__fire = (ev, arg) => (T.listeners[ev] || []).forEach((cb) => cb(arg));
  window.__files = files;
})();
