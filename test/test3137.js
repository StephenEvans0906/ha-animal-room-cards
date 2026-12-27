// Leaflitter (apps/isopod): store updates and What's New in the real app (jsdom, a Play store build). First run (no
// colonies): no banner and no What's New, its version stored silently. With colonies: the banner once, Update opens
// Leaflitter on Google Play, dismissed stays dismissed; below `min`: Update Required with Export My Data; offline never
// blocks; a test build is never checked; an upgrade sees What's New once; More → What's New lists the notes.
const assert = require("assert");
const { boot, tick, read } = require("./iso-boot");
const NOTES = JSON.parse(read("apps/isopod/src/whatsnew.json"));
const URL = "https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json";
const PLAY = "https://play.google.com/store/apps/details?id=app.onemoretank.isopods";
const vers = (play) => ({ leaflitter: { play: { url: PLAY, ...play }, ios: { latest: "", min: "", id: "" }, reason: "" } });
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });

async function app(o = {}) {
  const got = { http: [] };
  const store = o.test ? {} : { store: "play", proForAll: true };
  const a = await boot({ test: !!o.test, build: store, files: o.files || {}, ls: o.ls || null, setup: (w) => {
    w.fetch = async (u) => { if (String(u) === "whatsnew.json") return { ok: true, json: async () => NOTES }; throw new Error("offline"); };
    const P = w.Capacitor.Plugins;
    P.App.getInfo = async () => ({ id: "app.onemoretank.isopods", version: o.version || "1.0", build: "7" });
    P.CapacitorHttp = { async request(r) { got.http.push(r.url); if (o.http) return o.http(r); return { status: 200, data: JSON.stringify(o.versions || vers({ latest: "1.0", min: "" })) }; } };
    P.Browser = { async open({ url }) { got.opened = (got.opened || []).concat(url); } };
    w.eval(read("app/www/appupdate.js")); // (lib/appupdate.js in the built app)
  } });
  await tick(400);
  const q = (s) => a.w.document.querySelector(s);
  const ls = () => { const o2 = {}; for (let i = 0; i < a.w.localStorage.length; i++) { const k = a.w.localStorage.key(i); o2[k] = a.w.localStorage.getItem(k); } return o2; };
  return { ...a, got, q, ls };
}

(async () => {
  // first run: no colonies yet (onboarding): nothing over it, version stored silently
  let a = await app({ versions: vers({ latest: "1.1", min: "" }) });
  assert.ok(!a.q("#au_banner") && !a.q("#au_card"), "first run: no banner, no What's New");
  assert.strictEqual(a.w.localStorage.getItem("leaflitter/update.seenVersion"), "1.0");
  await run(a, "isopod_add", { species: "Dairy Cow", count: "30" }); await tick(200);
  const files = JSON.parse(JSON.stringify(a.files));
  const keep = { "leaflitter/update.seenVersion": "1.0" };

  // a newer version: the banner once
  a = await app({ files: JSON.parse(JSON.stringify(files)), ls: keep, versions: vers({ latest: "1.1", min: "" }) });
  assert.deepStrictEqual(a.got.http, [URL], "the version file, by native HTTP");
  const ban = a.q("#au_banner");
  assert.ok(ban && /Leaflitter 1\.1 Is Available/.test(ban.textContent), "Leaflitter 1.1 Is Available");
  ban.querySelector('[data-au="update"]').click(); await tick(60);
  assert.deepStrictEqual(a.got.opened, [PLAY], "Update opens Leaflitter on Google Play");
  assert.ok(/Opening Google Play/.test(a.toast()));
  ban.querySelector('[data-au="later"]').click(); await tick(60);
  assert.ok(!a.q("#au_banner"));
  const dis = { ...keep, "leaflitter/update.dismissed": a.w.localStorage.getItem("leaflitter/update.dismissed") };
  assert.strictEqual(dis["leaflitter/update.dismissed"], "1.1");
  a = await app({ files: JSON.parse(JSON.stringify(files)), ls: dis, versions: vers({ latest: "1.1", min: "" }) });
  assert.ok(!a.q("#au_banner"), "dismissed stays dismissed");

  // below the minimum: Update Required with Export My Data
  a = await app({ files: JSON.parse(JSON.stringify(files)), ls: keep, versions: vers({ latest: "1.1", min: "1.1" }) });
  const blk = a.q("#au_block");
  assert.ok(blk && /Update Required/.test(blk.textContent), "below the minimum: Update Required");
  blk.querySelector('[data-au="export"]').click(); await tick(300);
  assert.ok(a.shared.some((s) => s.name && /^leaflitter-backup-\d{4}-\d\d-\d\d\.json$/.test(s.name)), "Export My Data makes a backup file");
  assert.ok(/Ready To Save/.test(a.toast()), "and says so");
  await a.back();
  assert.ok(a.q("#au_block") && a.left.n === 1, "Back leaves the app; the screen stays");

  // offline / a bad file: never blocked
  for (const http of [async () => { throw new Error("offline"); }, async () => ({ status: 200, data: "{" })]) {
    a = await app({ files: JSON.parse(JSON.stringify(files)), ls: keep, version: "0.1", http });
    assert.ok(!a.q("#au_block") && !a.q("#au_banner"), "offline or a bad file: the app just opens");
  }
  // a test build: never checked, never blocked
  a = await app({ test: true, files: JSON.parse(JSON.stringify(files)), ls: keep, version: "0.1", versions: vers({ latest: "9", min: "9" }) });
  assert.ok(!a.q("#au_block") && !a.q("#au_banner") && !a.got.http.length, "a test build is never checked or blocked");

  // an upgrade: What's New once
  a = await app({ files: JSON.parse(JSON.stringify(files)), ls: { "leaflitter/update.seenVersion": "0.9" } });
  const card = a.q("#au_card");
  assert.ok(card && card.querySelector("h2").textContent === "What's New In 1.0", "0.9 → 1.0: What's New");
  card.querySelector('[data-au="gotit"]').click(); await tick(60);
  assert.ok(!a.q("#au_card"));
  a = await app({ files: JSON.parse(JSON.stringify(files)), ls: a.ls() });
  assert.ok(!a.q("#au_card"), "never again for that version");

  // More → What's New
  await a.tab("more");
  const row = a.$('[data-app="whatsnew"]');
  assert.ok(row && /What's New/.test(row.textContent), "More has What's New");
  await a.click(row); await tick(120);
  const list = a.q("#au_list");
  assert.ok(list && /Version 1\.0/.test(list.textContent), "it lists the notes");
  await a.back();
  assert.ok(!a.q("#au_list"), "Back closes it");
  console.log("test3137 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
