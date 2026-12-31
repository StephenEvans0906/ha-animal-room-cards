// The iPhone build's branches in app/www (ios.js, app.js, billing.js, problems.js): store "ios" is a store build (no Home
// Assistant link by any route, no GitHub update check, never Pro by mistake), no Android or Google Play words on screen, the
// honest iCloud Backup card, StoreKit through billing.js, photo files, and widget / notification taps that arrive late.
// Android and the dashboard are untouched: without Capacitor saying "ios", window.SiphonIOS doesn't exist.
// (Not in test/run.js: .github/workflows/ios.yml runs it.)
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const Billing = require("../app/www/billing.js");
const IOS = require("../app/www/ios.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const BUILD = { number: 7, commit: "abcdef1", date: "2026-12-24", store: "ios", proForAll: false };
const BOUGHT = { productIdentifier: "siphon_pro", transactionId: "77", productType: "inapp" }; // (what the plugin gives on an iPhone: no purchaseState, no token)

function store(o = {}) {
  const m = { calls: [], owned: o.owned || [], listeners: {}, buy: o.buy,
    async getProducts() { return { products: [{ identifier: "siphon_pro", priceString: "$4.99" }] }; },
    async getPurchases(a) { m.calls.push(["getPurchases", a]); return { purchases: m.owned.slice() }; },
    async purchaseProduct() { if (m.buy instanceof Error) throw m.buy; m.owned = [m.buy]; return m.buy; },
    async acknowledgePurchase(a) { m.calls.push(["acknowledgePurchase", a]); },
    async restorePurchases() { m.calls.push(["restorePurchases"]); if (m.restoreFail) throw m.restoreFail; },
    async addListener(ev, fn) { m.listeners[ev] = fn; } };
  return m;
}

async function boot({ build = BUILD, platform = "ios", files = {}, plugin, ls = {} } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!files[`fishroom/${k}.json`]) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const got = { http: 0, listen: {}, on: {}, saved: [], open: "", edge: false, perm: "granted" };
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; } },
    Share: { async share() {} }, Browser: { async open() {}, async close() {} }, CapacitorHttp: { async request() { got.http++; throw new Error("offline"); } },
    App: { addListener(ev, fn) { got.on[ev] = fn; return { remove() {} }; }, async toggleEdgeGestureHandler(o) { got.edge = o.enabled; } },
    LocalNotifications: { async checkPermissions() { return { display: got.perm }; }, async requestPermissions() { return { display: got.perm }; }, async cancel() {} },
    SiphonReminders: { async set() { return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, addListener() {} },
    SiphonWidget: { async refresh() {}, async takeQueue() { const o = got.open; got.open = ""; return { queue: "[]", open: o }; }, async putBack() {}, addListener(ev, fn) { got.listen[ev] = fn; } },
    SiphonPhotos: { async save(o) { got.saved.push(o); if (got.saveFail) throw new Error(got.saveFail); return {}; } },
    SiphonReview: { async installedAt() { return { firstInstall: 1, listing: !!got.listing }; }, async requestReview() {} },
    ...(plugin ? { NativePurchases: plugin } : {}),
  } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["app/www/ios.js", "cards/shared.js", "cards/calculators.js", "cards/applayout.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/billing.js", "app/www/drivebackup.js", "app/www/problems.js", "app/www/app.js"]) w.eval(read(f));
  await tick(300);
  const $ = (id) => w.document.getElementById(id);
  return { w, $, got, files, toast: () => $("toasttext").textContent, hidden: (id) => !$(id) || $(id).classList.contains("hidden") };
}

(async () => {
  // 1. the owner's Home Assistant link: 7 taps, a restored owner.json, a sign-in link and the update check all do nothing
  {
    const h = await boot({ files: { "fishroom/owner.json": J({ unlocked: true }) } });
    assert.ok(h.w.SiphonIOS, "the iPhone module is on");
    { const d = h.w.document, m = d.createElement("select"), i = d.createElement("input"); d.body.append(m, i); i.focus(); m.focus(); assert.strictEqual(d.activeElement, i, "focus from code never opens a menu; text boxes still get it"); m.remove(); i.remove(); }
    assert.ok(h.hidden("hacard"), "an owner.json from somewhere else doesn't show the link");
    for (let i = 0; i < 9; i++) h.$("build").click();
    await tick(80);
    assert.ok(h.hidden("hacard"), "7 taps do nothing");
    assert.strictEqual(h.files["fishroom/owner.json"], J({ unlocked: true }), "nothing written");
    assert.ok(!h.got.on.appUrlOpen, "no sign-in link is listened for");
    assert.ok(!/Home Assistant/.test(h.$("morehome").textContent), "no Home Assistant row in More");
    assert.strictEqual(h.got.http, 0, "GitHub is never asked");
    assert.strictEqual(h.w.SiphonPro.active, false, "not Pro without buying it");
    assert.strictEqual(h.w.SiphonPro.reason, "play", "a store build");
    assert.ok(h.hidden("propreview"));
  }
  // before build.json is read, or when it says something else, an iPhone is still a store build, and never Pro
  for (const build of [null, { number: 7, commit: "a", date: "" }, { number: 7, commit: "a", date: "", store: "play", proForAll: true }]) {
    const h = await boot({ build });
    for (let i = 0; i < 9; i++) h.$("build").click();
    await tick(60);
    assert.ok(h.hidden("hacard") && h.got.http === 0 && h.w.SiphonPro.active === false, `build ${J(build)}`);
  }
  {
    const h = await boot({ build: { ...BUILD, proForAll: true } });
    assert.ok(h.w.SiphonPro.active && h.w.SiphonPro.reason === "beta", "TestFlight with Pro for everyone");
    assert.ok((await boot({ build: { ...BUILD, proForAll: "true" } })).w.SiphonPro.active === false, "only an exact true");
  }

  // 2. the words: nothing about Android or Google on any app page; the backup page says what's true
  {
    const h = await boot({ plugin: store() });
    h.$("proget").click(); await tick(60);
    const text = [...h.w.document.querySelectorAll("#dataview, #prosheet")].map((e) => { const c = e.cloneNode(true); c.querySelectorAll("#fbk, #hacard, script").forEach((x) => x.remove()); return c.textContent; }).join("\n");
    const left = text.replace("Google Sheets", "").match(/.{0,40}(Android|Google|Play Store).{0,30}/g);
    assert.deepStrictEqual(left, null, "no Android or Google words");
    assert.ok(h.hidden("fbk") && !h.hidden("icloudcard"), "iCloud Backup in place of Cloud Backup");
    assert.strictEqual(h.$("icloudcard").getAttribute("data-grp"), "backup");
    assert.ok(!/Cloud Backup:/.test(h.$("profeats").textContent), "Siphon Pro doesn't promise a cloud backup here");
    assert.ok(!/Cloud Backup/.test(h.$("morehome").textContent));
    assert.ok(/App Store/.test(h.$("propaid").textContent) && h.$("probuy").textContent === "Buy Lifetime For $4.99"); // (only the lifetime product in this store mock)
    assert.ok(h.hidden("ratecard"), "no rating button before there is a listing");
    assert.ok(/maximum-scale=1/.test(h.w.document.querySelector("meta[name=viewport]").content));
    assert.strictEqual(h.got.edge, true, "swipe from the edge is Back");
    // swiped away in the app switcher: put away, not a crash
    assert.strictEqual(h.w.localStorage.getItem("siphon/problems.alive"), "1");
    h.got.on.appStateChange({ isActive: false }); assert.notStrictEqual(h.w.localStorage.getItem("siphon/problems.alive"), "1");
    h.got.on.appStateChange({ isActive: true }); assert.strictEqual(h.w.localStorage.getItem("siphon/problems.alive"), "1");
    // reminders refused: the iPhone's own words
    h.w.SiphonPro.active = true; h.got.perm = "denied"; await tick(520);
    h.$("remtoggle").click(); await tick(80);
    assert.ok(/Notifications Are Off For Siphon/.test(h.toast()) && !/Android/.test(h.toast() + h.$("remstatus").textContent), h.toast());
    // saving a picture and a PDF
    assert.strictEqual(await h.w.ARC.sharePng({ name: "a.png", base64: "QUJD", mode: "save" }), "Saved To Photos (Pictures/Siphon)");
    assert.strictEqual(IOS.text("✅ Saved To Photos (Pictures/Siphon)"), "✅ Saved To Photos");
    assert.strictEqual(await h.w.ARC.sharePdf({ name: "a.pdf", base64: "QUJD", mode: "save" }), "Saved To Files (a.pdf)");
    h.got.saveFail = "cancelled";
    assert.strictEqual(await h.w.ARC.sharePdf({ name: "a.pdf", base64: "QUJD", mode: "save" }), "Not Saved");
  }
  // every swapped phrase is one the app really says (a reworded message must not bring Android back)
  {
    const src = ["app/www/app.js", "app/www/billing.js"].map(read).join("\n").replace(/\$\{st\.priceErr\}|\$\{r\.error\}/g, "");
    for (const [a] of IOS.RULES) assert.ok(src.includes(a), `ios.js swaps "${a}", which the app no longer says`);
    // and every message that names Android or Google Play is swapped (comments, Android-only blocks and patterns aside)
    const said = [...src.replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "").matchAll(/"[^"\n]*(?:Android|Google Play|Google Account|Play Store)[^"\n]*"|`[^`\n]*(?:Android|Google Play|Google Account)[^`\n]*`/g)].map((m) => m[0]);
    const okay = [/^"Android"$/, /^", Google Play"$/, /not a Google Play build/, /Google Drive/, /\\nSiphon \$\{b\}/, /^`Android \$\{android\}/, /\(\/Android /, /IOS \? ", iPhone"/, /^`\$\{ios \? "App Store purchases aren't" : "Google Play Billing isn't"\}/, /\$\{IOS \? "[Tt]he App Store" : "Google Play"\}/]; // (already says the App Store on an iPhone)// (the last picks its own iPhone words: test1933)
    const missed = said.filter((s) => /Android|Google Play|Google Account/.test(IOS.text(s)) && !okay.some((r) => r.test(s)));
    assert.deepStrictEqual(missed, [], "every message has its iPhone words");
    assert.strictEqual(IOS.text("✅ Logged: Android Reef · Water Change"), "✅ Logged: Android Reef · Water Change", "a tank's name stays");
  }

  // 3. StoreKit
  {
    const m = store({ buy: BOUGHT }), said = [], b = Billing.create({ plugin: m, ios: true, toast: (t) => said.push(t) });
    await b.start();
    assert.strictEqual(b.owned, false);
    assert.ok(m.calls.some((c) => c[0] === "getPurchases" && c[1].onlyCurrentEntitlements === true), "only what is owned now, never old refunded ones");
    await b.buy();
    assert.ok(b.owned && /unlocked/i.test(said.pop()));
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase" && c[1].purchaseToken === "77"), "finished with the App Store");
    // refunded while the app is open: the update carries the date; Pro goes, once said
    m.owned = []; m.listeners.transactionUpdated({ ...BOUGHT, revocationDate: "2026-12-24T00:00:00Z" }); await tick();
    assert.ok(!b.owned && /Apple Account/.test(IOS.text(said.pop())), "back to Siphon Free");
    m.owned = [{ ...BOUGHT, revocationDate: "2026-12-24T00:00:00Z" }]; await b.check("resume");
    assert.strictEqual(b.owned, false, "a revoked purchase is never Pro");
    // restore: the App Store is asked afresh first
    m.owned = [BOUGHT]; await b.restore();
    assert.ok(b.owned && m.calls.some((c) => c[0] === "restorePurchases") && /Restored/.test(said.pop()));
    m.restoreFail = new Error("The request was cancelled"); await b.restore();
    assert.ok(b.owned && /^Restore Cancelled/.test(said.pop()));
  }
  // the three plans: two subscription products, the trial only for someone who can have it, grace, billing retry, the end
  {
    const week = { paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { numberOfUnits: 1, unit: 1 } };
    const LIST = [{ identifier: "siphon_pro", priceString: "$99.99", price: 99.99 }, { identifier: "siphon_pro_monthly", priceString: "$4.99", price: 4.99 }, { identifier: "siphon_pro_yearly", priceString: "$39.99", price: 39.99, introductoryPrice: week, introEligibility: 2 }];
    const YEAR = { productIdentifier: "siphon_pro_yearly", transactionId: "9", productType: "subs", expirationDate: "2027-12-24T00:00:00Z", isActive: true, willCancel: false, subscriptionState: "subscribed" };
    const m = store(), said = [], b = Billing.create({ plugin: m, ios: true, toast: (t) => said.push(IOS.text(t)) }); let bought = null;
    m.getProducts = async (a) => { assert.strictEqual([...a.productIdentifiers].sort().join(), "siphon_pro,siphon_pro_monthly,siphon_pro_yearly"); return { products: LIST }; };
    m.purchaseProduct = async (a) => { bought = a; m.owned = [YEAR]; return YEAR; };
    await b.start(); await b.loadPrices();
    assert.deepStrictEqual([b.state.prices.yearly, b.state.prices.monthly.trial, b.state.prices.lifetime.price, b.savings()], [{ price: "$39.99", amount: 39.99, trial: true }, false, "$99.99", 33]);
    for (const [o, e] of [[week, 1], [null, 0], [{ ...week, paymentMode: 2 }, 2], [{ ...week, subscriptionPeriod: { numberOfUnits: 3, unit: 0 } }, 2]]) {
      LIST[2] = { ...LIST[2], introductoryPrice: o, introEligibility: e }; await b.loadPrices(); assert.strictEqual(b.state.prices.yearly.trial, false, "no trial promised: " + J([o, e]));
    }
    LIST[2] = { ...LIST[2], introductoryPrice: { ...week, subscriptionPeriod: { numberOfUnits: 7, unit: 0 } }, introEligibility: 2 }; await b.loadPrices(); assert.ok(b.state.prices.yearly.trial);
    await b.buy("yearly");
    assert.deepStrictEqual(bought, { productIdentifier: "siphon_pro_yearly", productType: "subs", autoAcknowledgePurchases: false }, "no Android plan or offer fields");
    assert.ok(b.owned && !b.lifetime && b.sub.plan === "yearly" && b.sub.renews === YEAR.expirationDate, J(b.sub));
    // the payment failed: Pro stays through Apple's grace period (also when its state can't be read), not through billing retry
    m.owned = [{ ...YEAR, isActive: false, subscriptionState: "inGracePeriod" }]; await b.check("resume"); assert.ok(b.owned && b.sub.grace);
    m.owned = [{ ...YEAR, isActive: false, subscriptionState: undefined }]; await b.check("resume"); assert.ok(b.owned, "in Apple's list of what gives access");
    assert.strictEqual(Billing.givesPro({ ...YEAR, isActive: false, subscriptionState: undefined }, true), "none", "but not from an old update alone");
    m.owned = [{ ...YEAR, isActive: false, subscriptionState: "inBillingRetryPeriod" }]; await b.check("resume"); assert.ok(!b.owned);
    assert.ok(/Has Ended On This Apple Account/.test(said.pop()));
    m.owned = [{ ...YEAR, productIdentifier: "siphon_pro_monthly" }, BOUGHT]; await b.check("resume"); assert.ok(b.lifetime && b.sub.plan === "monthly", "both at once");
    // the sheet: price, period, renewal and where to cancel, links, and Apple's own Manage Subscription
    m.owned = []; LIST[2].introEligibility = 2; let managed = 0; m.manageSubscriptions = async () => { managed++; };
    const h = await boot({ plugin: m }); h.$("proget").click(); await tick(80);
    assert.strictEqual(h.$("probuy").textContent, "Start 7-Day Free Trial");
    const terms = h.$("prodisclose").textContent;
    assert.ok(/Free for 7 days, then \$39\.99 per year/.test(terms) && /Renews automatically/.test(terms) && /Settings › your name › Subscriptions/.test(terms) && !/Google/.test(terms), terms);
    assert.ok(!h.hidden("proterms") && !h.hidden("proprivacy") && h.hidden("promanage"));
    m.owned = [YEAR]; h.w.dispatchEvent(new h.w.Event("online")); await tick(80); h.$("proget").click(); await tick(60);
    assert.ok(h.w.SiphonPro.active && !h.hidden("promanage"), "a subscriber can manage it");
    h.$("promanage").click(); await tick(60); assert.strictEqual(managed, 1);
  }
  {
    const mem = {}, ls = { getItem: (k) => mem[k] || null, setItem: (k, v) => { mem[k] = v; } }, m = store({ buy: new Error("Transaction pending") });
    const b = Billing.create({ plugin: m, ios: true, storage: ls });
    await b.start(); await b.buy();
    assert.ok(b.pending, "Ask To Buy waits for a parent");
    await b.check("resume"); assert.ok(b.pending, "still waiting");
    m.listeners.transactionUpdated(BOUGHT); await tick();
    assert.ok(b.owned && !b.pending, "approved later: unlocked");
    mem[Billing.CACHE] = J({ owned: false, pending: true, asked: Date.now() - 25 * 3600000 });
    const c = Billing.create({ plugin: store(), ios: true, storage: ls }); await c.start();
    assert.ok(!c.pending, "after a day it can be bought again");
  }

  // 4. photo files: written, removed with the photo, put back when the page's storage is empty
  {
    const files = {}, fsx = { async readdir() { const l = Object.keys(files); if (!l.length) throw new Error("no folder"); return { files: l.map((n) => ({ name: n.slice(7) })) }; }, async readFile({ path: p }) { return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; }, async deleteFile({ path: p }) { delete files[p]; } };
    const db = () => { let l = []; return { async all() { return l.slice(); }, async count() { return l.length; }, async add(key, data) { l.push({ id: l.length, key, data, at: 100 + l.length }); }, async remove(id) { l = l.filter((x) => x.id !== id); }, async removeMany() {}, async rekey() {}, async restore(x) { l.push(...x.map((y, i) => ({ id: 50 + i, ...y }))); return x.length; } }; };
    const a = db(), k = IOS.photoKeeper({ fs: fsx, photos: a, wait: 5 });
    await k.start();
    await a.add("tank:b/d é", "data:1"); await a.add("tank:x", "data:2"); await tick(30);
    assert.strictEqual(Object.keys(files).length, 2);
    await a.remove(1); await tick(30);
    assert.strictEqual(Object.keys(files).length, 1, "its file goes with it");
    files["photos/p_bad_1.json"] = "{";
    const b = db(); let told = 0;
    assert.strictEqual(await IOS.photoKeeper({ fs: fsx, photos: b, wait: 5, onRestored: (n) => { told = n; } }).start(), 1);
    assert.deepStrictEqual((await b.all()).map((x) => [x.key, x.data, x.at]), [["tank:b/d é", "data:1", 100]]); assert.strictEqual(told, 1);
    const c = db(); await c.add("tank:z", "data:9"); assert.strictEqual(await IOS.photoKeeper({ fs: fsx, photos: c, wait: 5 }).start(), 0, "never mixed into photos that are there");
  }

  // 5. a tap that arrives after the app is already in front still opens its place
  {
    const h = await boot({ build: { ...BUILD, proForAll: true } });
    await h.w.SiphonWidgetTake();
    h.got.open = J({ today: true }); h.got.listen.widgetOpen(); await tick(80);
    assert.strictEqual(h.w.document.querySelector("#nav_today").getAttribute("aria-selected"), "true", "Today opened");
  }

  // 6. the report says iPhone
  {
    const L = require("../app/www/problems.js").create({ env: { build: "7", commit: "abcdef1", store: "ios", os: "iOS", android: "26.1", model: "iPhone18,1" } });
    await L.load(); L.note("native", "SIGTRAP");
    const r = L.report();
    assert.ok(/Build 7 \(abcdef1, iPhone\)/.test(r) && /iOS 26\.1/.test(r) && /Crash \(iOS\)/.test(r) && !/Android/.test(r), r);
    assert.strictEqual(IOS.phone("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit"), "iOS 18.7 · iPhone");
  }

  // 7. Android: nothing of this
  {
    const h = await boot({ platform: "android", build: { number: 7, commit: "abcdef1", date: "2026-12-24" } });
    assert.ok(!h.w.SiphonIOS && !h.$("icloudcard") && h.w.SiphonPro.reason === "test" && /Google Play/.test(h.$("rateplay").textContent));
    for (let i = 0; i < 7; i++) h.$("build").click();
    await tick(80);
    assert.ok(!h.hidden("hacard"), "Stephen's test build still has his link");
  }

  // 8. the iOS project and its workflow keep to the same rules
  {
    const yml = read(".github/workflows/ios.yml");
    const cm = read("codemagic.yaml"), web = read("app/ios/scripts/web.sh");
    assert.ok(/"store": "ios"/.test(web) && [yml, cm].every((x) => x.includes("app/ios/scripts/web.sh")), "both Mac builders stamp store ios");
    const ent = ["app/ios/App/App/Siphon.entitlements", "app/ios/App/Widgets/SiphonWidgets.entitlements"].map(read);
    assert.ok(ent.every((e) => e.includes("group.app.siphon.tanks")) && read("app/ios/App/Shared/SiphonStore.swift").includes('"group.app.siphon.tanks"'), "one App Group");
    const swift = fs.readdirSync(path.join(__dirname, "../app/ios/App/Shared")).concat("../Widgets/SiphonWidgets.swift").filter((f) => /swift$/.test(f)).map((f) => read(`app/ios/App/Shared/${f}`)).join("\n");
    assert.ok(!/"[^"]*\bWC\b[^"]*"/.test(swift), "Water Change in full on every widget");
    const pbx = read("app/ios/App/App.xcodeproj/project.pbxproj");
    for (const d of ["App", "App/Plugins", "Shared", "Widgets", "Tests", "UITests"]) for (const f of fs.readdirSync(path.join(__dirname, "../app/ios/App", d)).filter((x) => /\.swift$/.test(x))) assert.ok(pbx.includes(`/* ${f} in Sources */`), `${f} isn't in the Xcode project: run app/ios/scripts/project.rb`);
  }
  console.log("ok test530");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
