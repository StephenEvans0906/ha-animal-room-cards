// Signing in to Home Assistant from the app, and talking to it over its websocket API.
// Sign-in is Home Assistant's own OAuth-style flow (the same one the official companion app uses):
//   1. open <ha>/auth/authorize in the phone's browser; the person signs in on their own HA page
//   2. HA sends the browser to REDIRECT_URI with a one-time code; Android hands that link to the app
//   3. the app swaps the code for tokens at <ha>/auth/token (native HTTP: the WebView's fetch would be
//      blocked by CORS), and keeps them in the app's private storage
// The app never sees the password. The access token lasts 30 minutes and is renewed with the refresh token;
// signing out revokes the refresh token in HA.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HAAuth = api;
})(typeof self !== "undefined" ? self : this, function () {
  // client_id must be a page HA can fetch that lists REDIRECT_URI: app/auth/index.html, pinned to the commit that
  // added it so it can never change under a signed-in phone. A new client_id means signing in again.
  const CLIENT_ID = "https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/63a7065a797175e66de6d076e67e00f840420312/app/auth/index.html";
  // The tidier address on GitHub Pages (site/app/index.html). Sign-in uses it once it's live, else CLIENT_ID.
  const PAGES_CLIENT_ID = "https://stephenevans0906.github.io/ha-animal-room-cards/app/";
  const REDIRECT_URI = "io.github.stephenevans0906.fishroom://auth-callback";
  const AUTH_FILE = "ha-auth.json";
  const PENDING_FILE = "ha-auth-pending.json";

  class AuthError extends Error {
    constructor(message, code) { super(message); this.code = code || "error"; }
  }

  // "abc.ui.nabu.casa" / "https://abc.ui.nabu.casa/lovelace/0" -> "https://abc.ui.nabu.casa"
  function normalizeBase(input) {
    let s = String(input == null ? "" : input).trim();
    if (!s) throw new AuthError("Type your Home Assistant address first.", "input");
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
    let u;
    try { u = new URL(s); } catch (e) { throw new AuthError("That doesn't look like a web address.", "input"); }
    if (u.protocol === "http:") throw new AuthError("Use your https address (for example your Home Assistant Link address). Android won't send a sign-in over plain http.", "input");
    if (u.protocol !== "https:" || !u.hostname) throw new AuthError("That doesn't look like a web address.", "input");
    return u.origin;
  }

  function randomState() {
    const a = new Uint8Array(16);
    (typeof crypto !== "undefined" && crypto.getRandomValues ? crypto : require("crypto").webcrypto).getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function authorizeUrl(base, state, clientId = CLIENT_ID) {
    const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT_URI, state });
    return `${base}/auth/authorize?${q}`;
  }

  // The link HA sent the browser to -> {code, state}
  function parseCallback(url) {
    if (typeof url !== "string" || !url.startsWith(REDIRECT_URI)) return null;
    const q = new URLSearchParams(url.slice(url.indexOf("?") + 1 || url.length));
    if (q.get("error")) throw new AuthError(`Home Assistant said: ${q.get("error_description") || q.get("error")}`, "denied");
    const code = q.get("code"), state = q.get("state");
    if (!code) throw new AuthError("Home Assistant didn't send a sign-in code. Try again.", "callback");
    return { code, state };
  }

  // http(req) -> {status, data}; req = {url, method, form}. The app passes native HTTP; tests pass a fake.
  async function tokenRequest(http, base, form) {
    let res;
    try { res = await http({ url: `${base}/auth/token`, method: "POST", form }); }
    catch (e) { throw new AuthError(`Couldn't reach Home Assistant at ${base}: ${(e && e.message) || e}`, "network"); }
    let data = res && res.data;
    if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { /* keep text */ } }
    if (res.status === 400 || res.status === 403) {
      // Only Home Assistant's own answer (JSON with an error code) ends a sign-in. A 400/403 page from something
      // in between (a proxy, a Wi-Fi sign-in page, a temporary ban) is a server problem to retry later.
      const code = data && typeof data === "object" ? data.error : null;
      const why = code && (data.error_description || code);
      if (code === "invalid_grant" || code === "access_denied" || code === "invalid_request" || code === "unauthorized_client") {
        throw new AuthError(code === "invalid_grant" ? "Home Assistant no longer accepts this sign-in. Sign in again." : `Home Assistant refused the sign-in${why ? `: ${why}` : ""}.`, "rejected");
      }
      throw new AuthError(`Home Assistant answered with an error (${res.status}). Check the address and try again.`, "server");
    }
    if (res.status !== 200 || !data || typeof data.access_token !== "string") throw new AuthError(`Home Assistant answered with an error (${res.status}). Check the address and try again.`, "server");
    return data;
  }

  async function exchangeCode(http, base, code, now = Date.now(), clientId = CLIENT_ID) {
    const d = await tokenRequest(http, base, { grant_type: "authorization_code", code, client_id: clientId });
    if (typeof d.refresh_token !== "string") throw new AuthError("Home Assistant didn't send a refresh token.", "server");
    return { base, clientId, access: d.access_token, refresh: d.refresh_token, expiresAt: now + (Number(d.expires_in) || 1800) * 1000 };
  }

  async function refresh(http, auth, now = Date.now()) {
    const d = await tokenRequest(http, auth.base, { grant_type: "refresh_token", refresh_token: auth.refresh, client_id: auth.clientId || CLIENT_ID });
    return { ...auth, access: d.access_token, expiresAt: now + (Number(d.expires_in) || 1800) * 1000 };
  }

  async function revoke(http, auth) {
    // HA answers 200 whether or not the token existed; a failure here only means it couldn't be reached
    await http({ url: `${auth.base}/auth/revoke`, method: "POST", form: { token: auth.refresh } });
  }

  const fresh = (auth, now = Date.now()) => auth && auth.access && auth.expiresAt - 60000 > now;

  // Use the GitHub Pages page as client_id if it's up and lists our redirect; otherwise the raw.githubusercontent one.
  async function pickClientId(http) {
    try {
      const r = await http({ url: PAGES_CLIENT_ID, method: "GET" });
      if (r && r.status === 200 && String(r.data || "").includes(`href="${REDIRECT_URI}"`)) return PAGES_CLIENT_ID;
    } catch (e) { /* not up yet */ }
    return CLIENT_ID;
  }

  // ---- websocket API ----
  // connect(WS, base, token) -> {ha_version, call(msg), subscribe(msg, cb), close()}
  function connect(WS, base, token, { timeoutMs = 15000, callTimeoutMs = 25000 } = {}) {
    return new Promise((resolve, reject) => {
      const url = base.replace(/^http/, "ws") + "/api/websocket";
      let ws, done = false, id = 0, closed = false;
      const pending = new Map(), subs = new Map();
      const fail = (err) => {
        if (!done) { done = true; reject(err); }
        for (const p of pending.values()) p.reject(err);
        pending.clear();
      };
      const timer = setTimeout(() => { fail(new AuthError(`Home Assistant at ${base} didn't answer.`, "network")); try { ws.close(); } catch (e) { /* closing */ } }, timeoutMs);
      try { ws = new WS(url); } catch (e) { clearTimeout(timer); reject(new AuthError(`Couldn't open a connection to ${base}.`, "network")); return; }
      const api = {
        ha_version: null,
        call(msg) {
          return new Promise((res, rej) => {
            // a closed socket doesn't throw on send, it just drops the message: check first, and never wait forever
            if (closed || (ws.readyState != null && ws.readyState !== 1)) { rej(new AuthError("The connection to Home Assistant closed.", "network")); return; }
            const mid = ++id;
            const t = setTimeout(() => {
              if (!pending.delete(mid)) return;
              rej(new AuthError("Home Assistant stopped answering.", "network"));
              closed = true; try { ws.close(); } catch (e) { /* closing */ }
            }, callTimeoutMs);
            pending.set(mid, { resolve: (v) => { clearTimeout(t); res(v); }, reject: (e) => { clearTimeout(t); rej(e); } });
            try { ws.send(JSON.stringify({ ...msg, id: mid })); } catch (e) { pending.delete(mid); clearTimeout(t); rej(new AuthError("The connection to Home Assistant closed.", "network")); }
          });
        },
        async subscribe(msg, cb) {
          const mid = id + 1;
          subs.set(mid, cb);
          try { await api.call(msg); } catch (e) { subs.delete(mid); throw e; }
          return () => { subs.delete(mid); return api.call({ type: "unsubscribe_events", subscription: mid }).catch(() => {}); };
        },
        close() { done = true; closed = true; clearTimeout(timer); try { ws.close(); } catch (e) { /* closing */ } },
      };
      ws.onmessage = (ev) => {
        let m;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.type === "auth_required") ws.send(JSON.stringify({ type: "auth", access_token: token }));
        else if (m.type === "auth_ok") { clearTimeout(timer); api.ha_version = m.ha_version || null; done = true; resolve(api); }
        else if (m.type === "auth_invalid") { clearTimeout(timer); fail(new AuthError("Home Assistant didn't accept the sign-in. Sign in again.", "rejected")); ws.close(); }
        else if (m.type === "result") {
          const p = pending.get(m.id); if (!p) return;
          pending.delete(m.id);
          if (m.success) p.resolve(m.result);
          else p.reject(new AuthError((m.error && m.error.message) || "Home Assistant refused that.", (m.error && m.error.code) || "error"));
        } else if (m.type === "event") { const cb = subs.get(m.id); if (cb) cb(m.event); }
      };
      ws.onerror = () => fail(new AuthError(`Couldn't reach Home Assistant at ${base}.`, "network"));
      ws.onclose = () => { closed = true; clearTimeout(timer); fail(new AuthError("The connection to Home Assistant closed.", "network")); };
    });
  }

  // What HA holds for the fish lists, to compare with the phone.
  const LIST_ENTITIES = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  async function haCounts(conn) {
    const out = {};
    for (const [name, eid] of Object.entries(LIST_ENTITIES)) {
      let r;
      try { r = await conn.call({ type: "todo/item/list", entity_id: eid }); }
      catch (e) { throw new AuthError(`Couldn't read ${eid} in Home Assistant: ${e.message}`, e.code); }
      out[name] = (r && r.items) || [];
    }
    const tanks = out.tanks.map((x) => { try { return JSON.parse(x.description) || {}; } catch (e) { return {}; } });
    const archived = tanks.filter((t) => t.archived).length;
    return { tanks: tanks.length, activeTanks: tanks.length - archived, archivedTanks: archived, log: out.log.length, supplies: out.supplies.length, deleted: out.deleted.length };
  }

  return { CLIENT_ID, PAGES_CLIENT_ID, pickClientId, REDIRECT_URI, AUTH_FILE, PENDING_FILE, AuthError, normalizeBase, randomState, authorizeUrl, parseCallback, exchangeCode, refresh, revoke, fresh, connect, haCounts, LIST_ENTITIES };
});
