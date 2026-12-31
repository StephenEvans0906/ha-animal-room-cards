// Siphon: More → Help → Share Siphon (test6150). The share sheet gets a short message and the app's page on the project
// site (it links to both stores); a cancelled share is silent; with no share sheet the link is copied ("Link Copied").
const assert = require("assert");
const { boot } = require("./app-boot.js");
(async () => {
  const shared = [], copied = [];
  let mode = "ok";
  const h = await boot({ before: (w) => {
    w.Capacitor.Plugins.Share = { async share(o) { if (mode === "cancel") throw new Error("Share canceled"); if (mode === "none") throw new Error("not here"); shared.push(o); return {}; } };
    w.Capacitor.Plugins.Clipboard = { async write(o) { copied.push(o.string); } };
  } });
  const { $, tap, toast, tick } = h;
  await tap($("nav_more"));
  const row = $("morehome").querySelector('[data-more="shareapp"]');
  assert.ok(row, "Share Siphon row");
  assert.ok(row.closest('[aria-labelledby="mghhelp"]'), "in the Help group");
  assert.strictEqual(row.querySelector(".k-row-t").textContent, "Share Siphon");
  assert.strictEqual(row.querySelector(".k-row-sub").textContent, "Send It To A Friend");
  await tap(row, 120);
  assert.strictEqual(shared.length, 1);
  assert.strictEqual(shared[0].text, "Siphon, the aquarium keeping app I use:");
  assert.strictEqual(shared[0].url, "https://stephenevans0906.github.io/ha-animal-room-cards/");
  assert.ok(/Thanks For Sharing Siphon/.test(toast()), toast());
  // cancelled: nothing said
  mode = "cancel"; $("toasttext").textContent = ""; await tick(600);
  await tap($("morehome").querySelector('[data-more="shareapp"]'), 120);
  assert.strictEqual(toast(), "", "a cancelled share is silent");
  // the share sheet fails: the link is copied
  mode = "none"; await tick(600);
  await tap($("morehome").querySelector('[data-more="shareapp"]'), 120);
  assert.deepStrictEqual(copied, ["Siphon, the aquarium keeping app I use: https://stephenevans0906.github.io/ha-animal-room-cards/"]);
  assert.ok(/Link Copied/.test(toast()), toast());
  console.log("test6150: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
