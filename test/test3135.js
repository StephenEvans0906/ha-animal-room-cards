// Corkbark (apps/reptile/www): store updates and What's New in the real app (jsdom, a Play build). First run (no
// animals yet): no banner and no What's New, its version stored silently. With animals: the banner once, Update opens
// Corkbark on Google Play, dismissed stays dismissed; below `min`: Update Required with Export My Data; offline never
// blocks; a test build is never checked; an upgrade sees What's New once; More → What's New lists the notes.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const NOTES = JSON.parse(fs.readFileSync(path.join(__dirname, "../apps/reptile/www/whatsnew.json"), "utf8"));
const URL = "https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json";
const PLAY = "https://play.google.com/store/apps/details?id=app.onemoretank.reptiles";
const vers = (play) => ({ corkbark: { play: { url: PLAY, ...play }, ios: { latest: "", min: "", id: "" }, reason: "" } });

async function app(store, o = {}) {
  const got = { http: [], opened: [] };
  const t = await boot(store, Date.parse("2026-12-27T15:00:00"), (w) => {
    const build = o.build || { number: 41, commit: "abc1234", date: "2026-12-27", store: "play", proForAll: true };
    w.fetch = async (u) => {
      if (String(u) === "build.json") return { ok: true, json: async () => build };
      if (String(u) === "whatsnew.json") return { ok: true, json: async () => NOTES };
      return { ok: false };
    };
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
      App: { addListener() { return { remove() {} }; }, async getInfo() { return { id: "app.onemoretank.reptiles", version: o.version || "1.0", build: "41" }; } },
      Browser: { async open({ url }) { got.opened.push(url); } },
      CapacitorHttp: { async request(r) { got.http.push(r.url); if (o.http) return o.http(r); return { status: 200, data: JSON.stringify(o.versions || vers({ latest: "1.0", min: "" })) }; } },
    } };
  });
  await sleep(300);
  return { ...t, got };
}

(async () => {
  // first run: onboarding (no animals): nothing over it, and its version is stored silently
  let a = await app({}, { versions: vers({ latest: "1.1", min: "" }) });
  assert.ok(!a.$("#au_banner"), "first run (onboarding): no banner over it");
  assert.ok(!a.$("#au_card"), "a fresh install: no What's New");
  assert.strictEqual(a.w.localStorage.getItem("corkbark/update.seenVersion"), "1.0");
  await a.addAnimal("Noodle");
  const withAnimal = a.dump();
  for (const k of Object.keys(withAnimal)) if (/^corkbark\/update\.(shown|dismissed|file|checked)$/.test(k)) delete withAnimal[k];

  // a newer version on Google Play: the banner once
  a = await app(withAnimal, { versions: vers({ latest: "1.1", min: "" }) });
  assert.deepStrictEqual(a.got.http, [URL], "the version file, by native HTTP");
  const ban = a.$("#au_banner");
  assert.ok(ban && /Corkbark 1\.1 Is Available/.test(ban.textContent), "Corkbark 1.1 Is Available");
  await a.click(ban.querySelector('[data-au="update"]'));
  assert.deepStrictEqual(a.got.opened, [PLAY], "Update opens Corkbark on Google Play");
  assert.ok(/Opening Google Play/.test(a.toast()));
  await a.click(ban.querySelector('[data-au="later"]'));
  assert.ok(!a.$("#au_banner"), "✕ closes it");
  assert.strictEqual(a.w.localStorage.getItem("corkbark/update.dismissed"), "1.1");
  const dismissed = a.dump(); delete dismissed["corkbark/update.file"]; delete dismissed["corkbark/update.checked"];
  a = await app(dismissed, { versions: vers({ latest: "1.1", min: "" }) });
  assert.ok(!a.$("#au_banner"), "dismissed stays dismissed");

  // below the minimum: Update Required with Export My Data
  a = await app(withAnimal, { versions: vers({ latest: "1.1", min: "1.1" }) });
  const blk = a.$("#au_block");
  assert.ok(blk && /Update Required/.test(blk.textContent), "below the minimum: Update Required");
  assert.ok(!a.$("#au_banner"));
  await a.click(blk.querySelector('[data-au="export"]')); await sleep(200);
  assert.ok(/✅ Backup/.test(blk.querySelector(".au_msg").textContent), "Export My Data makes the backup file, and says so");
  a.w.__reptileBack && assert.strictEqual(a.w.__reptileBack(), false, "Back never closes it (it leaves the app)");

  // offline / a bad file: never blocked
  for (const http of [async () => { throw new Error("offline"); }, async () => ({ status: 200, data: "nope" })]) {
    a = await app(withAnimal, { version: "0.1", http });
    assert.ok(!a.$("#au_block") && !a.$("#au_banner"), "offline or a bad file: the app just opens");
  }
  // a test build: never checked, never blocked
  a = await app(withAnimal, { version: "0.1", build: { number: 12, commit: "abc1234", date: "2026-12-27" }, versions: vers({ latest: "9", min: "9" }) });
  assert.ok(!a.$("#au_block") && !a.$("#au_banner") && !a.got.http.length, "a test build is never checked or blocked");

  // an upgrade: What's New once
  const up = { ...withAnimal, "corkbark/update.seenVersion": "0.9" };
  a = await app(up);
  const card = a.$("#au_card");
  assert.ok(card, "0.9 → 1.0: What's New");
  assert.strictEqual(card.querySelector("h2").textContent, "What's New In 1.0");
  assert.ok(card.querySelectorAll("li").length <= 3 && card.querySelectorAll("li").length >= 1);
  await a.click(card.querySelector('[data-au="gotit"]'));
  assert.ok(!a.$("#au_card"));
  a = await app(a.dump());
  assert.ok(!a.$("#au_card"), "never again for that version");

  // More → What's New
  await a.click('[data-act="tab"][data-t="more"]');
  const row = a.$('[data-act="whatsnew"]');
  assert.ok(row && /What's New/.test(row.textContent), "More has What's New");
  await a.click(row); await sleep(100);
  const list = a.$("#au_list");
  assert.ok(list && /Version 1\.0/.test(list.textContent), "it lists the notes");
  assert.ok(a.w.__reptileBack(), "Back closes it");
  assert.ok(!a.$("#au_list"));
  console.log("test3135 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
