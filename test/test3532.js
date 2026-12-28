// test3532 (iPhone words, Corkbark app): an App Store build (build.json "store": "ios") names no Google Play, Play Store or
// Android: More (The Studio's Other Apps: Siphon opens its App Store page, Leaflitter stays Coming Soon with no link until it
// has an App Store id), the Pro sheet, Restore Purchase, Manage Subscription (Apple's subscriptions page when the plugin
// can't open the iPhone's own sheet) and the blocked-notifications toast. The Play build keeps its Google Play words.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const BAD = /Google|Play Store|\bPlay\b|Android/;
const start = (store, extra) => boot({ "reptileroom/pro.store": JSON.stringify({ owned: false, sub: { plan: "yearly", renews: "2027-12-01", willCancel: false, grace: false, token: "" }, checked: 1 }) },
  Date.parse("2026-12-24T15:00:00"), (w) => {
    const build = { number: 9, commit: "abcdef1234", date: "2026-12-25", store, proForAll: false };
    w.fetch = async (u) => (/build\.json/.test(String(u)) ? { ok: true, json: async () => build } : { ok: false });
    w.Capacitor = { getPlatform: () => (store === "ios" ? "ios" : "android"), isNativePlatform: () => false, Plugins: { LocalNotifications: { async requestPermissions() { return { display: "denied" }; } } } };
    if (extra) extra(w);
  });
(async () => {
  const h = await start("ios");
  assert.ok(h.R.billing, "the iPhone store build has billing");
  await h.click('[data-act="tab"][data-t="more"]');
  const more = h.$("main").textContent;
  assert.ok(/Siphon/.test(more) && /Leaflitter/.test(more), "the studio's apps are listed");
  assert.ok(!BAD.test(more), `More names no Google / Play / Android: ${more.match(BAD)}`);
  await h.click('[data-act="studio"][data-id="siphon"]');
  assert.strictEqual(h.w.__lastOpen, "https://apps.apple.com/app/id6851736963", "Siphon opens its App Store page");
  assert.strictEqual(h.toast(), "⭐ Opening Siphon In The App Store…");
  h.w.__lastOpen = null;
  await h.click('[data-act="studio"][data-id="leaflitter"]');
  assert.strictEqual(h.toast(), "🌱 Leaflitter Is Coming Soon"); assert.strictEqual(h.w.__lastOpen, null, "Leaflitter: no link on iPhone yet");
  console.log("ok - More: Siphon's App Store page, Leaflitter Coming Soon, no Google words");
  await h.click('[data-act="more:pro"]'); await sleep(60);
  const sheet = h.$(".sheet").textContent;
  assert.ok(/Manage Subscription/.test(sheet) && !BAD.test(sheet), `Pro sheet: ${sheet}`);
  await h.click('.sheet [data-act="promanage"]');
  assert.strictEqual(h.w.__lastOpen, "https://apps.apple.com/account/subscriptions", "Manage Subscription: Apple's page");
  await h.click('.sheet [data-act="prorestore"]'); await sleep(60);
  assert.ok(/App Store/.test(h.toast()) && !BAD.test(h.toast()), `Restore Purchase: ${h.toast()}`);
  console.log("ok - Pro sheet, Manage Subscription and Restore Purchase name the App Store only");
  await h.click('[data-act="close"]').catch(() => {});
  await h.click('[data-act="tab"][data-t="more"]'); await h.click('[data-act="more:settings"]');
  await h.click('[data-act="remon"][data-v="1"]'); await sleep(40);
  assert.strictEqual(h.toast(), "⚠️ Notifications Are Off For This App: Turn Them On In Settings › Notifications");
  console.log("ok - blocked notifications: the iPhone's Settings, not Android's");
  // every tab and every More row's screen, with an animal in the room
  await h.addAnimal("Noodle");
  for (const t of ["animals", "today", "log", "money", "more"]) {
    const b = h.$(`[data-act="tab"][data-t="${t}"]`); if (!b) continue;
    await h.click(b); const x = h.w.document.body.textContent; assert.ok(!BAD.test(x), `iPhone: the ${t} tab: ${x.slice(Math.max(0, x.search(BAD) - 80), x.search(BAD) + 40)}`);
  }
  await h.click('[data-act="tab"][data-t="more"]');
  const rows = h.$$('main [data-act^="more:"]').map((e) => e.dataset.act);
  assert.ok(rows.length >= 8 && rows.includes("more:backup"), rows.join(", "));
  for (const r of rows) {
    await h.click('[data-act="tab"][data-t="more"]'); const b = h.$(`main [data-act="${r}"]`); if (!b) continue;
    await h.click(b); await sleep(60);
    const x = h.w.document.body.textContent; assert.ok(!BAD.test(x), `iPhone: ${r}: ${x.slice(Math.max(0, x.search(BAD) - 80), x.search(BAD) + 40)}`);
    const c = h.$('.sheet [data-act="close"]'); if (c) await h.click(c);
  }
  console.log(`ok - iPhone: every tab and all ${rows.length} More screens name no Google / Play / Android`);
  // the Play build keeps its words
  const a = await start("play");
  await a.click('[data-act="tab"][data-t="more"]'); await a.click('[data-act="studio"][data-id="siphon"]');
  assert.strictEqual(a.w.__lastOpen, "https://play.google.com/store/apps/details?id=app.siphon.tanks"); assert.strictEqual(a.toast(), "⭐ Opening Siphon On Google Play…");
  await a.click('[data-act="more:pro"]'); await sleep(60); await a.click('.sheet [data-act="promanage"]');
  assert.ok(/^https:\/\/play\.google\.com\/store\/account\/subscriptions/.test(a.w.__lastOpen), a.w.__lastOpen);
  await a.click('[data-act="close"]').catch(() => {});
  await a.click('[data-act="tab"][data-t="more"]'); await a.click('[data-act="more:settings"]'); await a.click('[data-act="remon"][data-v="1"]'); await sleep(40);
  assert.strictEqual(a.toast(), "⚠️ Notifications Are Off For This App: Turn Them On In Android Settings");
  console.log("ok - the Play build: Google Play and Android Settings as before");
  console.log("test3532: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });
