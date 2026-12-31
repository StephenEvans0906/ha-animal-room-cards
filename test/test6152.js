// Corkbark: More → App → Share Corkbark (test6152). The share sheet gets a short message and the app's page on the project
// site (it links to both stores); a cancelled share is silent; with no share sheet the link is copied ("Link Copied").
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const shared = [], copied = [];
  let mode = "ok";
  const T = await boot({}, undefined, (w) => {
    w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "android", Plugins: {
      App: { addListener() {}, getLaunchUrl: async () => null, exitApp() {} },
      Share: { async share(o) { if (mode === "cancel") throw new Error("Share canceled"); if (mode === "none") throw new Error("not here"); shared.push(o); return {}; } },
      Clipboard: { async write(o) { copied.push(o.string); } } } };
  });
  const { w, $, click, toast } = T;
  await click('[data-act="tab"][data-t="more"]');
  const row = $('[data-act="more:shareapp"]');
  assert.ok(row, "Share Corkbark row");
  assert.ok(/Share Corkbark/.test(row.textContent) && /Send It To A Friend/.test(row.textContent), row.textContent);
  await click(row); await sleep(60);
  assert.strictEqual(shared.length, 1);
  assert.strictEqual(shared[0].text, "Corkbark, the reptile keeping app I use:");
  assert.strictEqual(shared[0].url, "https://stephenevans0906.github.io/ha-animal-room-cards/corkbark/");
  assert.ok(/Thanks For Sharing Corkbark/.test(toast()), toast());
  mode = "cancel"; w.document.getElementById("toastmsg").textContent = ""; await sleep(550);
  await click('[data-act="more:shareapp"]'); await sleep(60);
  assert.strictEqual(toast(), "", "a cancelled share is silent");
  mode = "none"; await sleep(550);
  await click('[data-act="more:shareapp"]'); await sleep(60);
  assert.deepStrictEqual(copied, ["Corkbark, the reptile keeping app I use: https://stephenevans0906.github.io/ha-animal-room-cards/corkbark/"]);
  assert.strictEqual(toast(), "🔗 Link Copied");
  console.log("test6152: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
