// A pretend Home Assistant for the room-app sync tests (test1200-1229): its todo lists, its websocket API (auth,
// todo/item/list, todo add/update/remove, auth/current_user) and its sign-in endpoints (/auth/token, /auth/revoke),
// plus the GitHub Pages sign-in page. Not a test itself. Tokens here are made up for the test.
// lists: { get(entity_id) -> items array, put(entity_id, items) } (the dashboard card's own data, so both see one HA)
const J = JSON.stringify;
exports.make = (lists, opts = {}) => {
  let n = 0;
  const ha = { lists, version: "2026.12.3", user: "Stephen", down: false, pagesUp: !!opts.pagesUp, calls: [], http: [], codes: new Set(), access: new Map(), refresh: new Set(), revoked: 0, failAfter: null, sockets: 0 };
  const now = () => Date.now();
  ha.code = () => { const c = `code-${++n}`; ha.codes.add(c); return c; };
  const issue = () => { const a = `access-${++n}`; ha.access.set(a, now() + 1800e3); return a; };
  // the token endpoint, as the phone's native HTTP (CapacitorHttp.request) reaches it
  ha.request = async ({ url, method, data }) => {
    ha.http.push({ url, method, data });
    if (ha.down) throw new Error("Unable to resolve host");
    if (method === "GET") return ha.pagesUp && /github\.io/.test(url) ? { status: 200, data: `<link rel="redirect_uri" href="${opts.redirect}">` } : { status: 404, data: "Not Found" };
    const f = data || {};
    if (/\/auth\/revoke$/.test(url)) { ha.refresh.delete(f.token); ha.revoked++; return { status: 200, data: "" }; }
    if (!/\/auth\/token$/.test(url)) return { status: 404, data: "" };
    if (f.grant_type === "authorization_code") {
      if (!ha.codes.delete(f.code)) return { status: 400, data: { error: "invalid_request", error_description: "Invalid code" } };
      ha.clientId = f.client_id;
      const r = `refresh-${++n}`; ha.refresh.add(r);
      return { status: 200, data: { access_token: issue(), refresh_token: r, expires_in: 1800, token_type: "Bearer" } };
    }
    if (f.grant_type === "refresh_token") {
      if (!ha.refresh.has(f.refresh_token)) return { status: 400, data: { error: "invalid_grant", error_description: "Invalid refresh token" } };
      return { status: 200, data: { access_token: issue(), expires_in: 1800, token_type: "Bearer" } };
    }
    return { status: 400, data: { error: "unsupported_grant_type" } };
  };
  const result = (id, r) => ({ id, type: "result", success: true, result: r });
  const fail = (id, code, message) => ({ id, type: "result", success: false, error: { code, message } });
  function handle(m) {
    if (m.type === "auth/current_user") return result(m.id, { name: ha.user, id: "u1", is_owner: true });
    if (m.type === "todo/item/list") {
      const items = lists.get(m.entity_id);
      if (!items) return fail(m.id, "not_found", "Entity not found");
      return result(m.id, { items: items.map((x) => ({ uid: x.uid, summary: x.summary, status: x.status || "needs_action", ...(x.description ? { description: x.description } : {}) })) });
    }
    if (m.type === "call_service" && m.domain === "todo") {
      ha.calls.push(JSON.parse(J(m)));
      if (ha.failAfter != null && ha.calls.length > ha.failAfter) return null; // the connection drops: no answer
      const eid = m.target && m.target.entity_id, L = lists.get(eid), d = m.service_data || {};
      if (!L) return fail(m.id, "not_found", "Entity not found");
      const find = (ref) => L.findIndex((x) => x.uid === ref || x.summary === ref);
      if (m.service === "add_item") { L.push({ uid: `ha-${++n}`, summary: d.item, status: "needs_action", description: d.description || "" }); }
      else if (m.service === "update_item") {
        const i = find(d.item); if (i < 0) return fail(m.id, "service_validation_error", "Unable to find to-do list item");
        L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) };
      } else if (m.service === "remove_item") {
        for (const r of Array.isArray(d.item) ? d.item : [d.item]) { const i = find(r); if (i < 0) return fail(m.id, "service_validation_error", "Unable to find to-do list item"); L.splice(i, 1); }
      } else return fail(m.id, "not_found", "Service not found");
      lists.put(eid, L);
      return result(m.id, null);
    }
    // other commands a test answers itself (sensor states, history): ha.more(m, { result, fail }) → a message, a list of them, or undefined
    if (ha.more) { const r = ha.more(m, { result, fail }); if (r !== undefined) return r; }
    return fail(m.id, "unknown_command", `Unknown command ${m.type}`);
  }
  ha.WS = class {
    constructor(url) {
      this.url = url; this.readyState = 0; ha.sockets++; ha.lastUrl = url;
      setTimeout(() => {
        if (ha.down) { this.readyState = 3; if (this.onerror) this.onerror({}); if (this.onclose) this.onclose({}); return; }
        this.readyState = 1; this.emit({ type: "auth_required", ha_version: ha.version });
      }, 1);
    }
    emit(m) { setTimeout(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: J(m) }); }, 0); }
    send(text) {
      const m = JSON.parse(text);
      if (m.type === "auth") {
        const exp = ha.access.get(m.access_token);
        if (exp && exp > now()) this.emit({ type: "auth_ok", ha_version: ha.version }); else this.emit({ type: "auth_invalid", message: "Invalid access token" });
        return;
      }
      const r = handle(m);
      if (Array.isArray(r)) r.forEach((x) => this.emit(x)); else if (r) this.emit(r);
    }
    close() { this.readyState = 3; }
  };
  // a plain object of the lists by entity id, copied (for checks)
  ha.view = (eids) => Object.fromEntries(eids.map((e) => [e, (lists.get(e) || []).map((x) => ({ ...x }))]));
  return ha;
};
// the phone's plugins for a sign-in: Browser, App (deep links), CapacitorHttp (to the pretend HA), the Keystore stand-in
exports.plugins = (ha) => {
  const listeners = {}, opened = [], secure = new Map();
  return {
    listeners, opened, secure,
    App: { addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return { remove() {} }; }, async getLaunchUrl() { return null; }, exitApp() {}, minimizeApp: async () => {} },
    Browser: { async open({ url }) { opened.push(url); }, async close() {} },
    CapacitorHttp: { request: (r) => ha.request(r) },
    SecureStoragePlugin: { async set({ key, value }) { secure.set(key, value); }, async get({ key }) { if (!secure.has(key)) throw new Error("Item with given key does not exist"); return { value: secure.get(key) }; }, async remove({ key }) { if (!secure.has(key)) throw new Error("Item with given key does not exist"); secure.delete(key); } },
    // Home Assistant sends the browser back to the app with the code (what Android hands the app)
    async callback(url) { for (const fn of listeners.appUrlOpen || []) await fn({ url }); },
  };
};
