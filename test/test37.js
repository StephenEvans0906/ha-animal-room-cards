// App step 5: signing in to Home Assistant (app/www/haauth.js) and the Home Assistant section of Phone Data.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const A = require("../app/www/haauth.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
// wait until ok() is true (slow machines need more than a fixed tick), up to ms
const until = async (ok, ms = 5000) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await tick(25); };

// ---- a pretend Home Assistant: token endpoint + websocket ----
function fakeHA({ items = {}, user = "Stephen" } = {}) {
  const ha = { codes: new Set(["good-code"]), refresh: new Set(), access: new Set(), revoked: [], calls: [], down: false, items };
  let n = 0;
  ha.http = async ({ url, method, form }) => {
    ha.calls.push({ url, method, form });
    if (ha.down) throw new Error("Unable to resolve host");
    if (url.endsWith("/auth/revoke")) { ha.refresh.delete(form.token); ha.revoked.push(form.token); return { status: 200, data: "" }; }
    if (form.client_id !== A.CLIENT_ID) return { status: 400, data: { error: "invalid_request" } };
    if (form.grant_type === "authorization_code") {
      if (!ha.codes.delete(form.code)) return { status: 400, data: { error: "invalid_request", error_description: "Invalid code" } };
      const r = `R${++n}`, a = `A${n}`; ha.refresh.add(r); ha.access.add(a);
      return { status: 200, data: J({ access_token: a, token_type: "Bearer", refresh_token: r, expires_in: 1800 }) }; // native http may hand back text
    }
    if (form.grant_type === "refresh_token") {
      if (!ha.refresh.has(form.refresh_token)) return { status: 400, data: { error: "invalid_grant" } };
      const a = `A${++n}`; ha.access.add(a);
      return { status: 200, data: { access_token: a, token_type: "Bearer", expires_in: 1800 } };
    }
    return { status: 400, data: { error: "unsupported_grant_type" } };
  };
  ha.WS = class {
    constructor(url) {
      this.url = url; ha.lastWs = this;
      setTimeout(() => { if (ha.down) { this.onerror && this.onerror({}); this.onclose && this.onclose({}); return; } this._in({ type: "auth_required", ha_version: "2026.12.1" }); }, 1);
    }
    _in(m) { setTimeout(() => this.onmessage && this.onmessage({ data: J(m) }), 1); }
    send(text) {
      const m = JSON.parse(text);
      if (m.type === "auth") return this._in(ha.access.has(m.access_token) ? { type: "auth_ok", ha_version: "2026.12.1" } : { type: "auth_invalid", message: "Invalid access token" });
      if (m.type === "auth/current_user") return this._in({ id: m.id, type: "result", success: true, result: { name: user, is_admin: true } });
      if (m.type === "todo/item/list") {
        if (!(m.entity_id in ha.items)) return this._in({ id: m.id, type: "result", success: false, error: { code: "not_found", message: "Entity not found" } });
        return this._in({ id: m.id, type: "result", success: true, result: { items: ha.items[m.entity_id] } });
      }
      this._in({ id: m.id, type: "result", success: false, error: { code: "unknown_command", message: "Unknown command." } });
    }
    close() { this.closed = true; }
  };
  return ha;
}
const it = (d, status) => ({ uid: Math.random().toString(36), summary: d.name || d.id, status: status || "needs_action", description: J(d) });
const fishItems = () => ({
  "todo.fish_tanks": [it({ id: "a", name: "A" }), it({ id: "b", name: "B" }), it({ id: "g", name: "G", archived: true }, "completed")],
  "todo.fish_log": [it({ id: "l1" }), it({ id: "l2" })],
  "todo.fish_supplies": [it({ id: "s1", name: "Prime" })],
  "todo.fish_deleted": [],
});

(async () => {
  // ---- addresses ----
  assert.strictEqual(A.normalizeBase(" abc.ui.nabu.casa "), "https://abc.ui.nabu.casa");
  assert.strictEqual(A.normalizeBase("https://ABC.ui.nabu.casa/lovelace/fish-room?x=1"), "https://abc.ui.nabu.casa");
  assert.strictEqual(A.normalizeBase("https://ha.example.com:8443/"), "https://ha.example.com:8443");
  assert.throws(() => A.normalizeBase(""), /Type your Home Assistant address/);
  assert.throws(() => A.normalizeBase("http://192.168.1.5:8123"), /https address/);
  assert.throws(() => A.normalizeBase("https://"), /doesn't look like a web address/);

  // ---- the sign-in page HA reads lists our redirect ----
  const page = read("app/auth/index.html");
  assert.ok(page.includes(`<link rel="redirect_uri" href="${A.REDIRECT_URI}">`), "auth page lists the redirect_uri");
  assert.strictEqual(A.CLIENT_ID, "https://raw.githubusercontent.com/StephenEvans0906/ha-animal-room-cards/63a7065a797175e66de6d076e67e00f840420312/app/auth/index.html", "client_id pinned to a commit");
  const manifest = read("app/android/app/src/main/AndroidManifest.xml");
  assert.ok(manifest.includes('android:scheme="app.siphon.tanks"') && manifest.includes('android:host="auth-callback"'), "Android opens the app for the redirect");
  assert.strictEqual(A.REDIRECT_URI, "app.siphon.tanks://auth-callback");

  // ---- authorize link and callback ----
  const st = A.randomState();
  assert.ok(/^[0-9a-f]{32}$/.test(st) && st !== A.randomState(), "random state");
  const au = new URL(A.authorizeUrl("https://abc.ui.nabu.casa", "s1"));
  assert.strictEqual(au.origin + au.pathname, "https://abc.ui.nabu.casa/auth/authorize");
  assert.deepStrictEqual(Object.fromEntries(au.searchParams), { response_type: "code", client_id: A.CLIENT_ID, redirect_uri: A.REDIRECT_URI, state: "s1" });
  assert.deepStrictEqual(A.parseCallback(`${A.REDIRECT_URI}?code=c1&state=s1`), { code: "c1", state: "s1" });
  assert.strictEqual(A.parseCallback("https://other/"), null);
  assert.throws(() => A.parseCallback(`${A.REDIRECT_URI}?state=s1`), /didn't send a sign-in code/);
  assert.throws(() => A.parseCallback(`${A.REDIRECT_URI}?error=access_denied`), /access_denied/);

  // ---- tokens ----
  const ha = fakeHA({ items: fishItems() });
  const base = "https://abc.ui.nabu.casa";
  const a1 = await A.exchangeCode(ha.http, base, "good-code", 1000);
  assert.deepStrictEqual(a1, { base, clientId: A.CLIENT_ID, access: "A1", refresh: "R1", expiresAt: 1000 + 1800000 });
  assert.deepStrictEqual(ha.calls[0], { url: `${base}/auth/token`, method: "POST", form: { grant_type: "authorization_code", code: "good-code", client_id: A.CLIENT_ID } });
  await assert.rejects(A.exchangeCode(ha.http, base, "good-code"), /refused the sign-in: Invalid code/, "a code works once");
  assert.ok(A.fresh(a1, 1000) && !A.fresh(a1, 1000 + 1800000 - 30000), "renews a minute early");
  const a2 = await A.refresh(ha.http, a1, 5000);
  assert.strictEqual(a2.access, "A2"); assert.strictEqual(a2.refresh, "R1"); assert.strictEqual(a2.expiresAt, 5000 + 1800000);
  ha.down = true;
  await assert.rejects(A.refresh(ha.http, a1), (e) => e.code === "network" && /Couldn't reach Home Assistant/.test(e.message));
  ha.down = false;

  // ---- websocket ----
  const conn = await A.connect(ha.WS, base, "A2");
  assert.strictEqual(ha.lastWs.url, "wss://abc.ui.nabu.casa/api/websocket");
  assert.strictEqual(conn.ha_version, "2026.12.1");
  assert.strictEqual((await conn.call({ type: "auth/current_user" })).name, "Stephen");
  assert.deepStrictEqual(await A.haCounts(conn), { tanks: 3, activeTanks: 2, archivedTanks: 1, log: 2, supplies: 1, deleted: 0 });
  await assert.rejects(conn.call({ type: "nope" }), /Unknown command/);
  conn.close();
  await assert.rejects(A.connect(ha.WS, base, "bad-token"), (e) => e.code === "rejected");
  const noList = fakeHA({ items: { "todo.fish_tanks": [] } }); noList.access.add("X");
  const c2 = await A.connect(noList.WS, base, "X");
  await assert.rejects(A.haCounts(c2), /Couldn't read todo\.fish_log/);
  const slow = class { constructor() { } send() {} close() {} };
  await assert.rejects(A.connect(slow, base, "x", { timeoutMs: 50 }), /didn't answer/);

  // revoke
  await A.revoke(ha.http, a1);
  assert.deepStrictEqual(ha.revoked, ["R1"]);
  await assert.rejects(A.refresh(ha.http, a1), (e) => e.code === "rejected" && /no longer accepts/.test(e.message));

  // ---- the app screen ----
  function boot(H, { files = {}, launchUrl = null, native = true } = {}) {
    const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
    const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window;
    w.fetch = async () => { throw new Error("no build.json"); };
    w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
    const opened = [], listeners = {};
    if (native) {
      w.Capacitor = {
        isNativePlatform: () => true,
        Plugins: {
          Filesystem: { files, async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: `file:///${p}` }; } },
          Share: { async share() {} },
          Browser: { async open({ url }) { opened.push(url); }, async close() {} },
          App: { addListener(ev, cb) { listeners[ev] = cb; return Promise.resolve({ remove() {} }); }, async getLaunchUrl() { return launchUrl ? { url: launchUrl } : undefined; } },
          CapacitorHttp: { async request({ url, method, headers, data }) { assert.strictEqual(headers["Content-Type"], "application/x-www-form-urlencoded"); return H.http({ url, method, form: data }); } },
        },
      };
    }
    w.WebSocket = H.WS;
    w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    const $ = (id) => w.document.getElementById(id);
    return { w, $, opened, listeners, files, t: (id) => $(id).textContent.replace(/\s+/g, " ").trim(), shown: (id) => !$(id).classList.contains("hidden") };
  }

  // browser preview: sign-in is off and says why
  let p = boot(fakeHA(), { native: false });
  await tick();
  assert.ok(p.$("ha_signin").disabled && p.t("ha_hint").includes("phone app"), "preview can't sign in");

  // phone: sign in start to finish
  const H = fakeHA({ items: fishItems() });
  const files = { "fishroom/owner.json": JSON.stringify({ unlocked: true }) }; // the link is unlocked (test46 covers the lock)
  p = boot(H, { files });
  await tick();
  assert.ok(p.shown("ha_out") && !p.shown("ha_in"), "signed out view");
  p.$("ha_signin").click(); await tick();
  assert.ok(p.t("msg").includes("Type your Home Assistant address"), "address needed");
  p.$("ha_url").value = "http://10.0.0.5:8123"; p.$("ha_signin").click(); await tick();
  assert.ok(p.t("msg").includes("https address"), "http refused");
  p.$("ha_url").value = "abc.ui.nabu.casa/lovelace"; p.$("ha_signin").click(); await tick();
  assert.strictEqual(p.$("ha_url").value, base, "address tidied");
  assert.strictEqual(p.opened.length, 1, "browser opened");
  const state = new URL(p.opened[0]).searchParams.get("state");
  assert.ok(p.shown("ha_wait"), "waiting view");
  // a link with the wrong state is ignored: nothing is saved, and the sign-in in progress keeps waiting (Duet R1)
  await p.listeners.appUrlOpen({ url: `${A.REDIRECT_URI}?code=good-code&state=forged` }); await tick();
  assert.ok(p.shown("ha_wait"), "forged state ignored: still waiting");
  assert.ok(files["fishroom/ha-auth-pending.json"], "the sign-in in progress is kept");
  assert.ok(!files["fishroom/ha-auth.json"], "no tokens saved");
  assert.ok(H.codes.has("good-code"), "code not spent");
  // the real one
  p.$("ha_signin").click(); await tick();
  const state2 = new URL(p.opened[1]).searchParams.get("state");
  assert.notStrictEqual(state2, state);
  await p.listeners.appUrlOpen({ url: `${A.REDIRECT_URI}?code=good-code&state=${state2}` }); await tick(60);
  assert.ok(p.t("msg").includes("✅ Signed in to Home Assistant"), p.t("msg"));
  assert.ok(p.shown("ha_in"));
  assert.ok(p.t("ha_status").startsWith("✅ Connected to abc.ui.nabu.casa as Stephen · Home Assistant 2026.12.1"), p.t("ha_status"));
  assert.strictEqual([p.t("h_tanks"), p.t("h_log"), p.t("h_sup")].join(","), "3,2,1");
  assert.ok(p.t("ha_detail").includes("2 active, 1 archived") && p.t("ha_detail").includes("Nothing has changed yet"), p.t("ha_detail"));
  assert.ok(p.shown("sync_plan") && p.t("sp_text").startsWith("First sync."), "first sync waits for an OK: " + p.t("sp_text"));
  const saved = JSON.parse(files["fishroom/ha-auth.json"]);
  assert.strictEqual(saved.refresh, "R1"); assert.strictEqual(saved.base, base);
  assert.strictEqual(files["fishroom/ha-auth-pending.json"], "", "pending sign-in cleared");

  // reopen the app: signed in, checks again; an expired access token is renewed first
  saved.expiresAt = Date.now() - 1; files["fishroom/ha-auth.json"] = J(saved);
  p = boot(H, { files });
  for (let i = 0; i < 60 && !p.t("ha_status").startsWith("✅ Connected"); i++) await tick(50); // (waits for the sync, however busy the machine)
  assert.ok(p.t("ha_status").startsWith("✅ Connected"), "reconnects on start: " + p.t("ha_status"));
  assert.ok(H.calls.some((c) => c.form && c.form.grant_type === "refresh_token"), "renewed");
  assert.notStrictEqual(JSON.parse(files["fishroom/ha-auth.json"]).access, saved.access, "new access token saved");
  // offline: keeps the sign-in, says the phone still works
  H.down = true;
  p.$("ha_check").click(); await tick(80);
  assert.ok(p.t("ha_status").startsWith("⚠️") && p.t("ha_status").includes("Your phone data still works"), p.t("ha_status"));
  assert.ok(files["fishroom/ha-auth.json"], "still signed in");
  H.down = false;
  // sign out needs a second tap, revokes in HA
  p.$("ha_signout").click();
  assert.strictEqual(p.t("ha_signout"), "Tap Again To Sign Out");
  assert.ok(files["fishroom/ha-auth.json"], "not yet");
  await tick(600); p.$("ha_signout").click(); await tick(60);
  assert.deepStrictEqual(H.revoked, ["R1"]);
  assert.strictEqual(files["fishroom/ha-auth.json"], "");
  assert.ok(p.shown("ha_out") && p.t("msg").startsWith("Signed out of Home Assistant"), p.t("msg"));

  // HA revoked the app's sign-in elsewhere: the app says so and goes back to signed out
  const H2 = fakeHA({ items: fishItems() });
  const f2 = { "fishroom/ha-auth.json": J({ base, clientId: A.CLIENT_ID, access: "old", refresh: "gone", expiresAt: 0 }) };
  p = boot(H2, { files: f2 });
  await tick(80);
  assert.ok(p.shown("ha_out") && p.t("msg").includes("no longer accepts this sign-in"), p.t("msg"));
  assert.strictEqual(f2["fishroom/ha-auth.json"], "");

  // the app was closed while the browser was open: the launch link finishes the sign-in
  const H3 = fakeHA({ items: fishItems() });
  const f3 = { "fishroom/owner.json": J({ unlocked: true }), "fishroom/ha-auth-pending.json": J({ state: "s9", base, at: Date.now() }) };
  p = boot(H3, { files: f3, launchUrl: `${A.REDIRECT_URI}?code=good-code&state=s9` });
  await until(() => p.t("ha_status").startsWith("✅ Connected"));
  assert.ok(p.t("ha_status").startsWith("✅ Connected"), "cold start sign-in: " + p.t("ha_status") + " / " + p.t("msg"));
  // cancel while waiting
  const f4 = {};
  p = boot(fakeHA(), { files: f4 });
  await tick();
  p.$("ha_url").value = base; p.$("ha_signin").click(); await tick();
  p.$("ha_cancel").click(); await tick();
  assert.ok(p.shown("ha_out") && p.t("msg").includes("Sign-in cancelled"), "cancel");
  assert.strictEqual(f4["fishroom/ha-auth-pending.json"], "");
  console.log("test37 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
