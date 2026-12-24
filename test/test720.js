// Android paid path (Play build, Pro paid, proForAll false), with purchases shaped exactly as @capgo/native-purchases 9.0.1
// hands them over on Android (NativePurchasesPlugin.java): purchaseState is the Billing Library's number as a string
// ("1" PURCHASED, "2" PENDING), willCancel is always null, and there is no expirationDate, planIdentifier, grace or
// subscriptionState on a purchase. A subscription is listed only while it gives access (active, cancelled but not yet
// expired, grace period); on account hold, paused, expired or refunded Play stops listing it.
// The whole life of a customer: first purchase of each plan, trial running, renewals, cancel to period end, lapse (and
// account hold) with the payment hint, resubscribe, pending (state "2"), refund, restore on a fresh install, Lifetime
// after a subscription, offline launch, and the free tier at exactly 3 tanks (the 4th opens the Pro sheet).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const Billing = require("../app/www/billing.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const PLAY = { number: 8, commit: "abcdef1", date: "2026-12-24", store: "play", proForAll: false };

// a purchase as the Android plugin builds it (buildPurchaseTransactionObject)
const AP = (productId, tok, o = {}) => ({ transactionId: tok, productIdentifier: productId, purchaseDate: "2026-12-24T10:00:00Z", quantity: 1, productType: productId === "siphon_pro_sub" ? "subs" : "inapp", orderId: `GPA.${tok}`, purchaseToken: tok, isAcknowledged: true, purchaseState: "1", appAccountToken: null, willCancel: null, ...o });
const SUB = (o) => AP("siphon_pro_sub", "sub-1", o), LIFE = (o) => AP("siphon_pro", "life-1", o);

function fakePlay(o = {}) {
  const m = {
    calls: [], purchases: o.purchases || [], listeners: {}, offline: false, trial: o.trial !== false, buy: null,
    async getProducts(a) {
      m.calls.push(["getProducts", a]); if (m.offline) throw new Error("Service unavailable");
      if (a.productType === "subs") return { products: [
        { identifier: "monthly", planIdentifier: "siphon_pro_sub", offerId: null, offerToken: "m-base", priceString: "$4.99", price: 4.99 },
        { identifier: "yearly", planIdentifier: "siphon_pro_sub", offerId: null, offerToken: "y-base", priceString: "$39.99", price: 39.99 },
        ...(m.trial ? [{ identifier: "yearly", planIdentifier: "siphon_pro_sub", offerId: "yearly-trial", offerToken: "y-trial", priceString: "$39.99", price: 39.99 }] : []),
      ] };
      return { products: [{ identifier: "siphon_pro", planIdentifier: "siphon_pro", priceString: "$99.99", price: 99.99 }] };
    },
    async getPurchases(a) { m.calls.push(["getPurchases", a]); if (m.offline) throw new Error("Service unavailable"); return { purchases: m.purchases.filter((p) => p.productType === a.productType) }; },
    async purchaseProduct(a) { m.calls.push(["purchaseProduct", a]); const b = typeof m.buy === "function" ? m.buy(a) : m.buy; if (b instanceof Error) throw b; return b; },
    async acknowledgePurchase(a) { m.calls.push(["acknowledgePurchase", a]); m.purchases = m.purchases.map((p) => (p.purchaseToken === a.purchaseToken ? { ...p, isAcknowledged: true } : p)); },
    async addListener(ev, fn) { m.listeners[ev] = fn; return { remove() {} }; },
    async manageSubscriptions() { m.calls.push(["manageSubscriptions"]); },
  };
  return m;
}
const err = (code, message) => Object.assign(new Error(message || code), { code });
const memStore = (init) => { const s = { ...(init || {}) }; return { s, getItem: (k) => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = v; } }; };

async function boot(plugin, { cache, seed = {}, app = true } = {}) {
  const files = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = J(seed[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  if (cache) w.localStorage.setItem(Billing.CACHE, J(cache));
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => PLAY }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const appL = {};
  const LN = { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async getPending() { return { notifications: [] }; }, async cancel() {}, async schedule() {} };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async readdir() { return { files: [] }; }, async mkdir() {}, async stat() { throw new Error("x"); } },
    App: { addListener(ev, fn) { appL[ev] = fn; return Promise.resolve({ remove() {} }); } },
    LocalNotifications: LN,
    ...(plugin ? { NativePurchases: plugin } : {}),
  } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", ...(app ? ["cards/applayout.js"] : []), "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/billing.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const $ = (id) => w.document.getElementById(id);
  return { w, $, appL, files, card: () => w.document.querySelector("fish-room-card"), sheetOpen: () => !$("prosheet").classList.contains("hidden"), toastText: () => $("toasttext").textContent };
}

(async () => {
  // ---- billing.js alone: one customer's year on Android ----
  {
    const m = fakePlay(), st = memStore(), toasts = [];
    const b = Billing.create({ plugin: m, storage: st, toast: (t) => toasts.push(t) });
    const last = () => toasts[toasts.length - 1];
    assert.strictEqual((await b.start()).state, "none", "new customer: Free");
    await b.loadPrices();
    assert.ok(b.state.prices.yearly.trial && b.state.prices.yearly.trialToken === "y-trial", "Play returned the trial offer");
    // first purchase: Yearly with the 7-day trial (the plugin acknowledges nothing: autoAcknowledgePurchases false)
    m.buy = SUB({ isAcknowledged: false }); m.purchases = [SUB({ isAcknowledged: false })];
    const r = await b.buy("yearly");
    assert.ok(r.ok && r.state === "owned", J(r));
    const pc = m.calls.find((c) => c[0] === "purchaseProduct")[1];
    assert.strictEqual(J(pc), J({ productIdentifier: "siphon_pro_sub", planIdentifier: "yearly", offerToken: "y-trial", productType: "subs", autoAcknowledgePurchases: false }));
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase" && c[1].purchaseToken === "sub-1"), "acknowledged (else Play refunds it in 3 days)");
    assert.strictEqual(last(), "⭐ Siphon Pro Unlocked: Thank You!");
    assert.strictEqual(b.sub.plan, "yearly", "plan known from the buy, though Play's purchase doesn't name it");
    // trial running, renewals, cancelled but running to the period end: still listed, Pro stays, nothing said
    const n = toasts.length;
    for (const why of ["resume", "resume", "online", "manage"]) { assert.strictEqual((await b.check(why)).state, "owned", why); }
    m.purchases = [SUB({ orderId: "GPA.sub-1..0" })]; // (a renewal: same token, new order id)
    assert.strictEqual((await b.check("resume")).state, "owned");
    assert.strictEqual(toasts.length, n, "renewals and checks say nothing");
    assert.strictEqual(b.sub.plan, "yearly", "plan kept across checks");
    assert.strictEqual(JSON.parse(st.s[Billing.CACHE]).sub.plan, "yearly", "cached");
    // offline launch: a new instance from the cache is Pro before Play answers, and a failed ask keeps it
    m.offline = true;
    const b2 = Billing.create({ plugin: m, storage: st, toast: (t) => toasts.push(t) });
    assert.strictEqual(b2.owned, true, "Pro remembered offline");
    assert.strictEqual((await b2.start()).ok, false, "Play unreachable");
    assert.strictEqual(b2.owned, true, "still Pro after the failed ask");
    m.offline = false;
    // lapse (period ended after a cancel, or account hold after failed payments): Play stops listing it
    m.purchases = [];
    assert.strictEqual((await b2.check("resume")).state, "none");
    assert.strictEqual(b2.owned, false);
    assert.strictEqual(toasts[toasts.length - 1], "⚠️ Siphon Pro Has Ended On This Google Account: Back To Siphon Free (Nothing Is Deleted). If A Payment Failed, Update Your Payment Method, Then Tap Restore Purchase", "lapse said once, with the payment hint");
    const k = toasts.length; await b2.check("resume"); assert.strictEqual(toasts.length, k, "said only once");
    // the payment fixed (account hold recovered): Restore brings it back
    m.purchases = [SUB()];
    await b2.restore();
    assert.strictEqual(b2.owned, true); assert.strictEqual(toasts[toasts.length - 1], "⭐ Siphon Pro Restored: Your Subscription Is Active");
    m.purchases = [];
    await b2.check("resume");
    // resubscribe: Monthly (the trial is not offered again: Play doesn't return it)
    m.trial = false; await b2.loadPrices();
    assert.ok(!b2.state.prices.yearly.trial, "no trial for a returning customer");
    m.buy = AP("siphon_pro_sub", "sub-2", { isAcknowledged: false }); m.purchases = [m.buy];
    assert.strictEqual((await b2.buy("monthly")).state, "owned");
    const pc2 = m.calls.filter((c) => c[0] === "purchaseProduct").pop()[1];
    assert.strictEqual(pc2.planIdentifier, "monthly"); assert.strictEqual(pc2.offerToken, "m-base");
    assert.strictEqual(b2.sub.plan, "monthly");
    // Lifetime bought after a subscription: Pro for life; the subscription ending later takes nothing away
    m.buy = LIFE({ isAcknowledged: false }); m.purchases = [m.purchases[0], LIFE({ isAcknowledged: false })];
    assert.strictEqual((await b2.buy("lifetime")).state, "owned");
    assert.strictEqual(toasts[toasts.length - 1], "⭐ Siphon Pro Unlocked For Life: Thank You!");
    assert.ok(b2.lifetime && b2.sub, "both");
    m.purchases = [LIFE()]; const k2 = toasts.length;
    await b2.check("resume");
    assert.ok(b2.owned && b2.lifetime && !b2.sub, "subscription ended, Lifetime stays");
    assert.strictEqual(toasts.length, k2, "nothing said: Pro didn't end");
    // refund (Remove entitlement) of the Lifetime purchase: Free, said once, no payment hint
    m.purchases = [];
    await b2.check("resume");
    assert.strictEqual(b2.owned, false);
    assert.strictEqual(toasts[toasts.length - 1], "⚠️ Siphon Pro Has Ended On This Google Account: Back To Siphon Free (Nothing Is Deleted)");
  }
  // ---- pending on Android is purchaseState "2" (Purchase.PurchaseState.PENDING), never Pro ----
  {
    assert.strictEqual(Billing.givesPro(LIFE({ purchaseState: "2" })), "pending", "Android PENDING");
    assert.strictEqual(Billing.givesPro(SUB({ purchaseState: "2" })), "pending");
    assert.strictEqual(Billing.givesPro(LIFE({ purchaseState: "0" })), "pending", "UNSPECIFIED_STATE: not Pro");
    assert.strictEqual(Billing.givesPro(LIFE({ purchaseState: "3" })), "none");
    const m = fakePlay(), st = memStore(), toasts = [];
    const b = Billing.create({ plugin: m, storage: st, toast: (t) => toasts.push(t) });
    await b.start(); await b.loadPrices();
    m.buy = err("PURCHASE_PENDING", "Purchase is pending"); m.purchases = [LIFE({ purchaseState: "2", isAcknowledged: false })];
    assert.strictEqual((await b.buy("lifetime")).state, "pending");
    // the next check (resume) finds it still waiting in Play's list: still pending, not dropped to Free
    assert.strictEqual((await b.check("resume")).state, "pending", "still pending after resume");
    assert.ok(b.pending && !b.owned);
    await b.restore();
    assert.ok(/Purchase Pending/.test(toasts[toasts.length - 1]), "restore while pending says pending: " + toasts[toasts.length - 1]);
    assert.ok(!m.calls.some((c) => c[0] === "acknowledgePurchase"), "a pending purchase is never acknowledged");
    // the payment goes through while Siphon is open: transactionUpdated with state "1"
    m.purchases = [LIFE({ isAcknowledged: false })];
    m.listeners.transactionUpdated(LIFE({ isAcknowledged: false })); await tick(60);
    assert.ok(b.owned && !b.pending);
    assert.strictEqual(toasts[toasts.length - 1], "⭐ Siphon Pro Unlocked For Life: Thank You!");
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase" && c[1].purchaseToken === "life-1"));
    // a pending one handed over by the listener (state "2") is pending too
    const m2 = fakePlay(), b3 = Billing.create({ plugin: m2, storage: memStore(), toast: () => {} });
    await b3.start();
    m2.purchases = [SUB({ purchaseState: "2" })];
    m2.listeners.transactionUpdated(SUB({ purchaseState: "2" })); await tick(60);
    assert.ok(b3.pending && !b3.owned, "listener: pending");
  }
  // ---- the app: restore on a fresh install (no cache), Android's purchase has no plan or renewal date ----
  {
    const m = fakePlay();
    const h = await boot(m);
    assert.strictEqual(h.w.SiphonPro.active, false);
    m.purchases = [SUB()];
    h.$("proget").click(); await tick(80);
    h.$("prorestore").click(); await tick(150);
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Restored: Your Subscription Is Active");
    assert.strictEqual(h.w.SiphonPro.active, true);
    h.card()._getPro("years"); await tick(80);
    const have = h.$("prohave").textContent;
    assert.strictEqual(have, "Siphon Pro\nCancel anytime in Google Play: Subscriptions.", "no made-up plan, renewal or 'renews' claim: " + J(have));
    assert.ok(!h.$("promanage").classList.contains("hidden"), "Manage Subscription shown");
    let opened = ""; h.w.__openUrl = (u) => { opened = u; };
    h.$("promanage").click(); await tick(80);
    assert.strictEqual(opened, "https://play.google.com/store/account/subscriptions?sku=siphon_pro_sub&package=app.siphon.tanks", "Manage Subscription opens Play's page for it");
    assert.strictEqual(h.toastText(), "Opening Google Play: Subscriptions…");
    assert.ok(h.$("plan_lifetime") && !h.$("plan_lifetime").classList.contains("hidden") && h.$("plan_yearly").classList.contains("hidden"), "only Lifetime can be bought over a subscription");
  }
  // ---- the app: a pending purchase at start (state "2") shows as pending, Buy disabled ----
  {
    const m = fakePlay({ purchases: [LIFE({ purchaseState: "2", isAcknowledged: false })] });
    const h = await boot(m);
    assert.strictEqual(h.w.SiphonPro.active, false, "pending: not Pro");
    assert.ok(/pending/i.test(h.$("prostatus").textContent), h.$("prostatus").textContent);
    h.$("proget").click(); await tick(100);
    assert.strictEqual(h.$("proprice").textContent, "⏳ Purchase Pending");
    assert.ok(h.$("probuy").disabled, "can't buy again while one waits");
  }
  // ---- the app: lapse with 5 tanks (pick 3, 2 paused, 30-day rule), toast with the payment hint, resubscribe: all back ----
  {
    const tanks = Array.from({ length: 5 }, (_, i) => rec(`Tank ${i + 1}`, { id: `t${i + 1}`, group: "Fish", wcDays: 7 }));
    const m = fakePlay({ purchases: [SUB()] });
    const h = await boot(m, { seed: { tanks } });
    const card = h.card(), S = card._state;
    assert.strictEqual(h.w.SiphonPro.active, true);
    m.purchases = []; h.appL.resume(); await tick(900);
    assert.strictEqual(h.w.SiphonPro.active, false);
    assert.ok(/If A Payment Failed, Update Your Payment Method, Then Tap Restore Purchase/.test(h.toastText()) || S.modal === "actives", h.toastText());
    assert.strictEqual(S.modal, "actives", "Siphon Pro Ended: pick 3");
    assert.strictEqual(S.actSel.length, 3);
    card.shadowRoot.getElementById("actsave").click(); await tick(700);
    const paused = () => card._model().tanks.filter((t) => card._isPaused(t)).map((t) => t.name);
    assert.strictEqual(paused().length, 2, J(paused()));
    assert.strictEqual(card._model().tanks.length, 5, "nothing deleted");
    assert.ok(card._atTankLimit(), "3 active: at the free limit");
    // resubscribe from the sheet (Yearly, no trial now)
    m.trial = false;
    h.card()._getPro("tanks"); await tick(120);
    assert.ok(h.sheetOpen());
    assert.ok(h.$("plan_yearly_trial").classList.contains("hidden"), "no trial shown to a returning customer");
    m.buy = SUB({ transactionId: "sub-3", purchaseToken: "sub-3", isAcknowledged: false }); m.purchases = [m.buy];
    h.$("probuy").click(); await tick(1200);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.strictEqual(paused().length, 0, "every tank active again");
    const recs = card._items("todo.fish_tanks").map((it) => JSON.parse(it.description));
    assert.ok(recs.every((d) => d.paused !== true && !d.swapAt), "paused flags and the 30 days cleared");
    assert.strictEqual(recs.length, 5, "nothing lost");
  }
  // ---- the free tier at exactly 3 tanks: 2 → Add Tank opens; 3 → the 4th opens the Pro limit box, then the Pro sheet ----
  {
    const mk = (n) => Array.from({ length: n }, (_, i) => rec(`Tank ${i + 1}`, { id: `t${i + 1}`, group: "Fish" }));
    const h2 = await boot(fakePlay(), { seed: { tanks: mk(2) } });
    assert.strictEqual(h2.card()._atTankLimit(), false, "2 tanks: room for a third");
    const m = fakePlay(), h = await boot(m, { seed: { tanks: mk(3) } });
    const card = h.card();
    assert.strictEqual(card._atTankLimit(), true, "3 tanks: at the limit");
    card._state.modal = null; card._state.tab = "tanks"; card._render(); await tick(60);
    const add = card.shadowRoot.getElementById("addtankbtn");
    assert.ok(add, "Add Tank button on Tanks");
    add.click(); await tick(60);
    assert.strictEqual(card._state.modal, "prolimit", "the 4th tank: the Pro limit box");
    card.shadowRoot.getElementById("getpro").click(); await tick(120);
    assert.ok(h.sheetOpen(), "⭐ Get Siphon Pro opens the Pro sheet");
    assert.ok(!h.$("plan_yearly").classList.contains("hidden") && !h.$("plan_monthly").classList.contains("hidden") && !h.$("plan_lifetime").classList.contains("hidden"), "three plans with Play's prices");
  }
  // ---- the production bundle: play.yml stamps a paid build unless the box is ticked; versionCode is the run number ----
  {
    const y = read(".github/workflows/play.yml");
    assert.ok(/pro_for_all:[\s\S]*?default: false/.test(y), "Pro for everyone is off by default");
    assert.ok(/"store": "play", "proForAll": %s/.test(y) && /inputs\.pro_for_all && 'true' \|\| 'false'/.test(y), "proForAll stamped from the box");
    assert.ok(/VERSION_CODE: \$\{\{ github\.run_number \}\}/.test(y) && /bundleRelease/.test(y), "release bundle, versionCode = the run number (always rises)");
    const g = read("app/android/app/build.gradle"), v = read("app/android/variables.gradle");
    assert.ok(/release \{[\s\S]*?signingConfigs\.upload/.test(g) && !/release \{[^}]*debuggable true/.test(g), "release: upload key, not debuggable");
    assert.ok(+(/targetSdkVersion = (\d+)/.exec(v) || [])[1] >= 36, "target SDK meets Google Play's 2026 rule (36+)");
    assert.ok(/com\.android\.vending\.BILLING/.test(read("app/android/app/src/main/AndroidManifest.xml")), "BILLING permission");
    const pc = read("store/PLAY_CONSOLE.md");
    for (const id of ["`siphon_pro`", "`siphon_pro_sub`", "`monthly`", "`yearly`", "`yearly-trial`"]) assert.ok(pc.includes(id), `PLAY_CONSOLE.md names ${id}`);
    assert.strictEqual(Billing.PLANS.yearly.trialOffer, "yearly-trial"); assert.strictEqual(Billing.PLANS.yearly.planId, "yearly"); assert.strictEqual(Billing.PLANS.monthly.planId, "monthly");
    assert.strictEqual(Billing.SUB, "siphon_pro_sub"); assert.strictEqual(Billing.PRODUCT, "siphon_pro");
  }
  console.log("test720 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
