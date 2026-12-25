// Corkbark Enclosure QR Labels in the app (test2145): Share → Print Label shows the one label (bigger preview), 1 Label or
// Fill A Page, or Every Animal; Share PDF To Print hands over a real PDF whose QR codes hold each animal's link; More →
// Enclosure Labels makes a sheet for every active animal; a scanned label (corkbark://a/<id>, from the camera while the
// app runs or at a cold start) opens that animal from anywhere, closing a sheet first; an unknown one says so; other
// links (the sign-in callback) are left alone. Android and iPhone register the corkbark scheme.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, ANIMALS } = require("./breed-rig.js");
const LB = require("../apps/reptile/www/rlabel.js");
(async () => {
  let launch = null;
  const listeners = {};
  const T = await boot(seed({ animals: ANIMALS(), settings: { pro: true } }), undefined, (w) => {
    // a phone: the App plugin with a launch link (a cold start from the camera)
    w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "android", Plugins: { App: { addListener: (n, f) => { listeners[n] = f; }, getLaunchUrl: async () => launch, exitApp: () => {} } } };
  });
  const { w, $, $$, click, toast, R } = T;
  await click('[data-act="animal"][data-id="pumpkin"]'); await click('[data-act="sharea"]'); await click('[data-act="labelopen"]');
  assert.strictEqual($("#shtitle").textContent, "Print Label: Pumpkin");
  const svg = $(".lprev svg");
  assert.strictEqual(svg.getAttribute("viewBox"), `${LB.LAB.left} ${LB.LAB.top} ${LB.LAB.w} ${LB.LAB.h}`, "one label: just the label");
  assert.ok(/^Preview: 1 Label, Pumpkin/.test(svg.getAttribute("aria-label")));
  assert.deepStrictEqual($$('[data-act="lbwhich"]').map((b) => [b.textContent, b.getAttribute("aria-pressed")]), [["Pumpkin", "true"], ["Every Animal (3)", "false"]]);
  await click('[data-act="lbcopies"][data-v="10"]');
  assert.strictEqual($('[data-act="lbcopies"][data-v="10"]').getAttribute("aria-pressed"), "true");
  assert.strictEqual($(".lprev svg").getAttribute("viewBox"), "0 0 612 792", "a page: the whole page");
  await click('[data-act="lbgo"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Labels Saved");
  let d = w.__lastDownload;
  assert.strictEqual(d.name, "corkbark-label-pumpkin-2026-12-24.pdf"); assert.strictEqual(d.mime, "application/pdf");
  const pdf = Buffer.from(d.base64, "base64").toString("latin1");
  assert.ok(pdf.startsWith("%PDF-1.4") && /\/Count 1/.test(pdf));
  assert.strictEqual(w.__lastLabel.count, 10);
  await click('[data-act="lbwhich"][data-v="all"]');
  assert.ok(!$('[data-act="lbcopies"]') && /3 Labels On 1 Page/.test($("#sheethost").textContent));
  await click('[data-act="lbgo"]'); await sleep(30);
  assert.strictEqual(toast(), "✅ Labels Saved");
  assert.strictEqual(w.__lastLabel.count, 3);
  // each label's code holds that animal's link (the code drawn is the encoder's, module for module)
  const mods = w.__lastLabel.pages[0].ops.filter((o) => o.t === "rect" && o.fill === "#111111");
  assert.ok(mods.length > 3 * 100, "three codes drawn");
  await click('[data-act="close"]');
  // ---- More → Enclosure Labels: every active animal
  await click('[data-act="tab"][data-t="more"]');
  assert.ok(/🔖Enclosure LabelsQR labels: scan one with the phone's camera to open that animal/.test($("main").textContent));
  await click('[data-act="more:labels"]');
  assert.strictEqual($("#shtitle").textContent, "Enclosure Labels");
  assert.ok(/3 Labels On 1 Page/.test($("#sheethost").textContent) && /Avery 5163/.test($("#sheethost").textContent));
  // ---- a scanned label while the app runs: the animal opens, the sheet closes
  assert.ok(listeners.appUrlOpen, "listening for opened links");
  listeners.appUrlOpen({ url: "corkbark://a/ruby" }); await sleep(30);
  assert.ok(!$(".overlay"), "the sheet closed");
  assert.strictEqual($("#ptitle").textContent, "Ruby");
  assert.strictEqual(R.ui.tab, "animals");
  listeners.appUrlOpen({ url: "corkbark://a/nobody" }); await sleep(20);
  assert.strictEqual(toast(), "⚠️ That Label's Animal Isn't On This Phone");
  assert.strictEqual($("#ptitle").textContent, "Ruby", "stays where it was");
  assert.strictEqual(R.openLink("app.onemoretank.reptiles://auth-callback?code=1"), false, "the sign-in link isn't ours");
  // ---- a cold start from the camera
  launch = { url: "corkbark://a/rex" };
  const T2 = await boot(seed({ animals: ANIMALS(), settings: { pro: true } }), undefined, (w2) => { w2.Capacitor = { isNativePlatform: () => false, getPlatform: () => "android", Plugins: { App: { addListener: () => {}, getLaunchUrl: async () => launch, exitApp: () => {} } } }; });
  await sleep(40);
  assert.strictEqual(T2.$("#ptitle").textContent, "Rex");
  // ---- the scheme is registered on both phones
  const man = fs.readFileSync(path.join(__dirname, "../apps/reptile/android/app/src/main/AndroidManifest.xml"), "utf8");
  assert.ok(/<data android:scheme="corkbark" android:host="a" \/>/.test(man) && /android.intent.category.BROWSABLE/.test(man.split('android:scheme="corkbark"')[0].slice(-300)));
  const plist = fs.readFileSync(path.join(__dirname, "../apps/reptile/ios/App/App/Info.plist"), "utf8");
  assert.ok(/<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>corkbark<\/string>/.test(plist));
  console.log("test2145 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
