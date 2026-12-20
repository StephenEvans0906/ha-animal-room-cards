// Z5: what leaves the phone, and where the Home Assistant sign-in ends up.
// Runs the whole app (index.html + every script) in jsdom on a fake Capacitor that records every way out of the phone
// (fetch, XMLHttpRequest, WebSocket, CapacitorHttp, Browser.open, window.open, location/mailto, sendBeacon, and any
// element or CSS that would load something from outside), for three builds: a test build (GitHub), a Play build and a
// build whose build.json can't be read. Each run: start, samples, log, Money, every Export, Send Feedback, resume, then
// (owner link unlocked with 7 taps) a full Home Assistant sign-in against a fake server, a first sync, Sync Now and
// Sign Out. Then it looks for the tokens everywhere the app writes: files, localStorage, sessionStorage, the page, toasts,
// console output, exports, the feedback email and every request body that isn't the sign-in itself.
// Also: the sign-in with the Keystore failing (the plain-file fallback) and the backup rules that should exclude it.
// Run: REPO=<checkout> NODE_PATH=<checkout>/node_modules node z5-network.js
const L = require("./lib");
const fs = require("fs"), path = require("path");
const { tick, set, click, closeOv, P, J } = L;
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const BASE = "https://ha.example.invalid";
const ACCESS = "Z5ACCESSTOKEN0123456789", REFRESH = "Z5REFRESHTOKEN9876543210", ACCESS2 = "Z5ACCESSRENEWED555";
const HA = { tanks: [], log: [], supplies: [], deleted: [] };
const ENT = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted" };

function http(req) {
  const u = String(req.url);
  if (u.startsWith("https://stephenevans0906.github.io/")) return { status: 200, data: '<link rel="redirect_uri" href="app.siphon.tanks://auth-callback">' };
  if (u === `${BASE}/auth/token`) {
    if (req.data && req.data.grant_type === "authorization_code") return { status: 200, data: { access_token: ACCESS, refresh_token: REFRESH, expires_in: 1800, token_type: "Bearer" } };
    if (req.data && req.data.grant_type === "refresh_token") return { status: 200, data: { access_token: ACCESS2, expires_in: 1800 } };
  }
  if (u === `${BASE}/auth/revoke`) return { status: 200, data: "" };
  if (u.startsWith("https://api.github.com/")) return { status: 200, data: { body: "Test build 1000 from abc", assets: [{ name: "fish-room.apk" }] } };
  return { status: 404, data: "" };
}
class FakeHAWS {
  constructor(url) { this.url = url; this.readyState = 1; setTimeout(() => this.onmessage && this.onmessage({ data: J({ type: "auth_required" }) }), 2); }
  send(t) {
    const m = P(t), reply = (x) => setTimeout(() => this.onmessage && this.onmessage({ data: J(x) }), 1);
    if (m.type === "auth") return reply(m.access_token === ACCESS || m.access_token === ACCESS2 ? { type: "auth_ok", ha_version: "2026.12.1" } : { type: "auth_invalid" });
    if (m.type === "auth/current_user") return reply({ type: "result", id: m.id, success: true, result: { name: "Owner" } });
    if (m.type === "todo/item/list") return reply({ type: "result", id: m.id, success: true, result: { items: HA[ENT[m.entity_id]].map((x) => ({ ...x })) } });
    if (m.type === "call_service") {
      const l = ENT[m.target && m.target.entity_id], d = m.service_data || {};
      if (l && m.service === "add_item") HA[l].push({ uid: "h" + Math.random().toString(36).slice(2), summary: d.item, status: "needs_action", description: d.description });
      else if (l && m.service === "update_item") { const i = HA[l].findIndex((x) => x.uid === d.item); if (i >= 0) HA[l][i] = { ...HA[l][i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
      else if (l && m.service === "remove_item") HA[l] = HA[l].filter((x) => ![].concat(d.item).includes(x.uid));
      return reply({ type: "result", id: m.id, success: true, result: {} });
    }
    reply({ type: "result", id: m.id, success: true, result: null });
  }
  close() { this.readyState = 3; }
}

function classify(n, kind) {
  const u = n.url;
  if (u === "build.json") return "local file (build.json, inside the app)";
  if (u.startsWith(BASE)) return "the user's own Home Assistant";
  if (u.startsWith(BASE.replace("https", "wss"))) return "the user's own Home Assistant (websocket)";
  if (u.startsWith("mailto:")) return "Send Feedback (opens the user's email app)";
  if (u.startsWith("https://api.github.com/repos/StephenEvans0906/ha-animal-room-cards/releases/tags/app-latest")) return kind === "play" ? "!! UPDATE CHECK IN A PLAY BUILD" : "update check (test builds only)";
  if (u.startsWith("https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/")) return kind === "play" ? "!! APK DOWNLOAD IN A PLAY BUILD" : "update download (test build, after the user taps it)";
  if (u.startsWith("https://stephenevans0906.github.io/ha-animal-room-cards/app/")) return "sign-in: GitHub Pages client page (checks it's up; carries no user data)";
  return "!! UNEXPECTED";
}
const scan = (label, text, found) => { if (typeof text !== "string") return; for (const [nm, tok] of [["access token", ACCESS], ["renewed access token", ACCESS2], ["refresh token", REFRESH]]) if (text.includes(tok)) found.push(`${nm} in ${label}`); };

async function run(kind, build, secureMode) {
  HA.tanks = []; HA.log = []; HA.supplies = []; HA.deleted = [];
  say(`\n=== ${kind} build${secureMode === "throw" ? " (Keystore fails)" : ""} — build.json ${build ? J(build) : "unreadable"} ===`);
  const h = await L.boot({}, { build, secure: secureMode, http, ws: FakeHAWS, pro: true });
  const mark = (step) => { h.net.forEach((n) => { if (!n.step) n.step = step; }); };
  mark("app start");
  click(h, "trysamples"); await tick(700); await closeOv(h);
  L.openTank(h, "Planted 29"); await tick(); L.clickSel(h, '[data-wc="30"]'); await tick(300); await closeOv(h);
  click(h, "moneyopen"); await tick(); await closeOv(h);
  click(h, "exportopen"); await tick(); for (const id of ["ex_log", "ex_money", "ex_json"]) if (h.$(id)) { click(h, id); await tick(250); } await closeOv(h);
  mark("samples, log, Money, every Export");
  click(h, "dataopen", h.w.document); await tick(100); click(h, "feedback", h.w.document); await tick(100);
  mark("Send Feedback");
  await h.fire("resume"); await tick(200);
  mark("app resumed");
  if (!h.$a("update").classList.contains("hidden")) { click(h, "update", h.w.document); await tick(100); mark("tapped Update Available"); }
  // clear the samples (sync refuses while they're there), add a real tank
  click(h, "back", h.w.document); await tick(100);
  if (h.$("clearsamples")) { click(h, "clearsamples"); await tick(700); click(h, "clearsamples"); await tick(700); }
  click(h, "addtankbtn"); await tick(); set(h, "ed_name", "Main 40"); click(h, "edsave"); await tick(400); await closeOv(h);
  // owner link: 7 taps on the build line, then sign in
  click(h, "dataopen", h.w.document); await tick(100);
  for (let i = 0; i < 7; i++) click(h, "build", h.w.document); await tick(200);
  h.$a("ha_url").value = "ha.example.invalid"; click(h, "ha_signin", h.w.document); await tick(300);
  mark("Sign In tapped (browser opens Home Assistant)");
  const pend = h.files["fishroom/ha-auth-pending.json"] ? P(h.files["fishroom/ha-auth-pending.json"]) : null;
  if (pend) { await h.fire("appUrlOpen", { url: `app.siphon.tanks://auth-callback?code=onetimecode&state=${pend.state}` }); for (let i = 0; i < 40; i++) { await tick(100); if (!h.$a("sync_plan").classList.contains("hidden")) break; } }
  mark("sign-in link back, token exchange, first sync plan");
  if (!h.$a("sync_plan").classList.contains("hidden")) { click(h, "sp_go", h.w.document); await tick(1500); }
  mark("first sync approved");
  click(h, "ha_check", h.w.document); await tick(1200);
  mark("Sync Now");
  const syncedOk = /Synced/.test(h.$a("ha_detail").textContent) || /Connected/.test(h.$a("ha_status").textContent);
  const status = h.$a("ha_status").textContent.replace(/\s+/g, " ");
  // snapshot of where the sign-in is kept while signed in
  const authFile = h.files["fishroom/ha-auth.json"] || "";
  const secureCopy = J(h.secure);
  // export a backup and an auto backup while signed in
  click(h, "back", h.w.document); await tick(100);
  click(h, "exportopen"); await tick(); if (h.$("ex_json")) { click(h, "ex_json"); await tick(250); } await closeOv(h);
  click(h, "dataopen", h.w.document); await tick(100); click(h, "feedback", h.w.document); await tick(100); const mail = decodeURIComponent(String(h.w.__lastMailto || ""));
  mark("Send Feedback while signed in");
  // sign out (two taps, more than 0.5 s apart)
  click(h, "ha_signout", h.w.document); await tick(700); click(h, "ha_signout", h.w.document); await tick(500);
  mark("Sign Out (revoke)");
  const after = { authFile: h.files["fishroom/ha-auth.json"] || "", secure: J(h.secure) };

  say("Every request, by step:");
  const byStep = new Map(); for (const n of h.net) { const k = n.step; if (!byStep.has(k)) byStep.set(k, []); byStep.get(k).push(n); }
  let unexpected = 0;
  for (const [step, list] of byStep) {
    say(`  ${step}:`);
    const seen = new Set();
    for (const n of list) { const c = classify(n, kind); if (/^!!/.test(c)) unexpected++; const line = `    ${n.via} ${n.method || ""} ${n.url.split("?")[0].slice(0, 110)} → ${c}`; if (!seen.has(line)) { seen.add(line); say(line); } }
  }
  say(`  Elements or CSS that load from outside: ${J(L.outsideRefs(h))}`);
  say(`  unexpected destinations: ${unexpected}`);
  // tokens
  const found = [];
  for (const [k, v] of Object.entries(h.files)) if (k !== "fishroom/ha-auth.json") scan(`file ${k}`, v, found);
  for (let i = 0; i < h.w.localStorage.length; i++) { const k = h.w.localStorage.key(i); scan(`localStorage ${k}`, h.w.localStorage.getItem(k), found); }
  for (let i = 0; i < h.w.sessionStorage.length; i++) { const k = h.w.sessionStorage.key(i); scan(`sessionStorage ${k}`, h.w.sessionStorage.getItem(k), found); }
  scan("the page text", h.w.document.body.textContent, found); scan("the card", h.R().textContent, found);
  scan("toasts", h.toasts.join("\n"), found); scan("console output", h.logs.join("\n"), found); scan("feedback email", mail, found);
  for (const n of h.net) { const isSignIn = n.url === `${BASE}/auth/token` || n.url === `${BASE}/auth/revoke`; if (!isSignIn) scan(`request to ${n.url.slice(0, 60)}`, J(n.data || ""), found); }
  scan("shared files", J(h.shared), found);
  say(`Sign-in: ${pend ? "pending sign-in written, link accepted" : "NO PENDING SIGN-IN"} · synced: ${syncedOk} · status: ${status.slice(0, 120)}`);
  say(`  while signed in: fishroom/ha-auth.json ${authFile ? (authFile.includes(REFRESH) ? "HOLDS THE TOKENS (plain text)" : "has text without tokens") : "is empty"} · secure storage ${secureCopy.includes(REFRESH) ? "holds the sign-in" : "has no sign-in"}`);
  say(`  after Sign Out: ha-auth.json ${after.authFile ? "NOT EMPTY" : "empty"} · secure storage ${after.secure.includes(REFRESH) ? "STILL HOLDS IT" : "empty"} · revoke sent: ${h.net.some((n) => n.url === `${BASE}/auth/revoke`)}`);
  say(`  tokens found outside the sign-in store: ${found.length ? found.join("; ") : "none"}`);
  say(`  feedback email mentions the Home Assistant address: ${/ha\.example\.invalid/.test(mail) ? "yes" : "no"}`);
  say(`  toasts/messages that said the Keystore failed: ${J(h.toasts.concat([h.$a("msg").textContent]).filter((t) => /keystore|encrypt|secure/i.test(t)))}`);
  say(`  page errors: ${J(h.errors.slice(0, 3))}`);
  return { unexpected, found };
}

(async () => {
  say("Commit:", require("child_process").execSync("git rev-parse --short HEAD", { cwd: L.ROOT }).toString().trim());
  await run("test", { number: 85, commit: "8cd7721", date: "2026-12-19" }, true);
  await run("play", { number: 86, commit: "6c8ebce", date: "2026-12-19", store: "play", proForAll: true }, true);
  await run("unreadable", null, true);
  await run("test", { number: 85, commit: "8cd7721", date: "2026-12-19" }, "throw");
  // links from any other app or web page (MainActivity is exported with a BROWSABLE app.siphon.tanks://auth-callback filter)
  say("\n=== Sign-in links from outside the app ===");
  for (const owner of [false, true]) {
    HA.tanks = []; HA.log = []; HA.supplies = []; HA.deleted = [];
    const h = await L.boot(owner ? { "fishroom/owner.json": J({ unlocked: true }) } : {}, { secure: true, http, ws: FakeHAWS });
    click(h, "dataopen", h.w.document); await tick(100);
    let pend = null;
    if (owner) { h.$a("ha_url").value = "ha.example.invalid"; click(h, "ha_signin", h.w.document); await tick(300); pend = P(h.files["fishroom/ha-auth-pending.json"]); }
    for (const [label, url] of [["error, no state", "app.siphon.tanks://auth-callback?error=access_denied&error_description=Your%20account%20is%20locked.%20Call%20555-0100"], ["error, wrong state", "app.siphon.tanks://auth-callback?state=deadbeef&error=x&error_description=Fake%20message"], ["code, wrong state", "app.siphon.tanks://auth-callback?code=attacker&state=deadbeef"], ["code, no state", "app.siphon.tanks://auth-callback?code=attacker"]]) {
      const n0 = h.net.length, m0 = h.$a("msg").textContent;
      await h.fire("appUrlOpen", { url }); await tick(300);
      const still = h.files["fishroom/ha-auth-pending.json"] && h.files["fishroom/ha-auth-pending.json"].includes(pend ? pend.state : "zz");
      const shown = h.$a("msg").textContent !== m0 && !h.$a("msg").classList.contains("hidden") ? h.$a("msg").textContent.slice(0, 100) : "(nothing shown)";
      say(`  ${owner ? "owner link shown, sign-in in progress" : "ordinary user (link hidden)"} · ${label}: requests ${h.net.length - n0} · message ${shown}${owner ? ` · sign-in in progress kept: ${!!still}` : ""}`);
    }
    if (owner) { await h.fire("appUrlOpen", { url: `app.siphon.tanks://auth-callback?state=${pend.state}&error=access_denied&error_description=Denied` }); await tick(300); say(`  owner · error with the right state: message ${h.$a("msg").textContent.slice(0, 80)} · sign-in in progress cleared: ${!h.files["fishroom/ha-auth-pending.json"]}`); }
  }
  // the plain-file fallback is excluded from Android's backups?
  const rules = ["backup_rules.xml", "data_extraction_rules.xml"].map((f) => fs.readFileSync(path.join(L.ROOT, "app/android/app/src/main/res/xml", f), "utf8"));
  for (const f of ["fishroom/ha-auth.json", "fishroom/ha-auth-pending.json"]) say(`backup rules exclude ${f}: full-backup-content ${rules[0].includes(`path="${f}"`)} · cloud-backup ${/<cloud-backup>[\s\S]*?<\/cloud-backup>/.exec(rules[1])[0].includes(`path="${f}"`)} · device-transfer ${/<device-transfer>[\s\S]*?<\/device-transfer>/.exec(rules[1])[0].includes(`path="${f}"`)}`);
  say(`backup rules mention the secure-storage SharedPreferences (domain="sharedpref"): ${rules.some((r) => /sharedpref/.test(r))}`);
  fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "z5-network.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.log("FATAL", e && e.stack || e); process.exit(1); });
