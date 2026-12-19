// P / expired and revoked Home Assistant sign-ins.
const { boot, fakeHA, rec, tick, J, authFile } = require("./harness");
const tank = rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] });
const tokenAnswer = (status, data) => async () => ({ status, data });

(async () => {
  const out = [];
  const run = async (name, { http, auth, hooks = {}, wait = 600 }) => {
    const ha = fakeHA({}); Object.assign(ha.hooks, hooks);
    const h = await boot({ owner: true, ha, http, files: { "fishroom/ha-auth.json": auth, "fishroom/tanks.json": J([tank]), "fishroom/sync-state.json": J({ base: { lists: { tanks: {}, log: {}, supplies: {} }, markers: {} } }) } });
    await tick(wait);
    const signedIn = !!(h.files["fishroom/ha-auth.json"] || "").trim();
    out.push(`${name}: still signed in ${signedIn} · view ${["ha_out", "ha_wait", "ha_in"].find((v) => h.shown(v))} · Sync Now disabled ${h.$("ha_check").disabled} · line "${h.$("syncline").textContent}" · status "${h.$("ha_status").textContent}" · msg "${h.msg()}" · sync-state kept ${!!(h.files["fishroom/sync-state.json"] || "").trim()}`);
    return { h, ha };
  };
  const expired = authFile(undefined, { expiresAt: Date.now() - 1000 });
  await run("a. access expired, refresh token revoked (400 invalid_grant)", { auth: expired, http: tokenAnswer(400, { error: "invalid_grant", error_description: "Invalid refresh token" }) });
  await run("b. access expired, no network for the renewal", { auth: expired, http: async () => { throw new Error("Unable to resolve host"); } });
  await run("c. access expired, a proxy answers 403 with a web page", { auth: expired, http: tokenAnswer(403, "<html>Forbidden</html>") });
  await run("d. access looks valid but HA refuses it once; renewal works", { auth: authFile(), hooks: { authInvalid: 1 }, http: async () => ({ status: 200, data: { access_token: "A2", expires_in: 1800 } }) });
  await run("d2. HA refuses the renewed token too (user removed in HA)", { auth: authFile(), hooks: { authInvalid: true }, http: async () => { return { status: 200, data: { access_token: "A2", expires_in: 1800 } }; } });
  {
    // e. the sign-in renewal never answers (a network that takes the connection and stays silent)
    const { h } = await run("e. access expired, renewal request never answers", { auth: expired, http: () => new Promise(() => {}), wait: 300 });
    h.$("dataopen").click(); h.$("ha_check").click(); await tick(100);
    await h.fire("resume"); await tick(100);
    out.push(`   then Sync Now and resume: Sync Now disabled ${h.$("ha_check").disabled} · status "${h.$("ha_status").textContent}" · renewal requests made ${h.http.filter((r) => /auth\/token/.test(r.url)).length}`);
  }
  {
    // e2 (R3, added): same as e, but wait past the app's own 20 s backstop, then Sync Now again
    const { h } = await run("e2. renewal never answers, waited 21 s", { auth: expired, http: () => new Promise(() => {}), wait: 21000 });
    const req = h.http.find((r) => /auth\/token/.test(r.url)) || {};
    out.push(`   request timeouts passed: connectTimeout ${req.connectTimeout} readTimeout ${req.readTimeout}`);
    let n = 0; h.w.Capacitor.Plugins.CapacitorHttp.request = async (r) => { h.http.push(r); n++; return { status: 200, data: { access_token: "A2", expires_in: 1800 } }; };
    h.$("dataopen").click(); h.$("ha_check").click(); await tick(600);
    out.push(`   network answers again, Sync Now: Sync Now disabled ${h.$("ha_check").disabled} · line "${h.$("syncline").textContent}" · renewals after ${n}`);
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/tokens.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
