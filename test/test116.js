// Google Play Billing for Siphon Pro (app/www/billing.js + the Pro sheet in app.js), with a mocked billing plugin.
// Three plans (Stephen, 24 Dec 2026): Yearly (subscription `siphon_pro_sub`, base plan `yearly`, offer `yearly-trial`: 7
// days free for new customers), Monthly (base plan `monthly`) and Lifetime (the one-time product `siphon_pro`). Prices come
// from Play (never written in the app); "Save N%" is worked out from them; the trial shows only when Play offers it.
// Pro = owns `siphon_pro` or has the subscription active / in grace. Also: buy each plan, cancel, pending, restore (both
// products), offline cache, a lapse or refund, the subscribed view (plan, renewal, Manage Subscription), Lifetime over a
// subscription, test builds and "Pro for everyone" never touch billing, every upsell opens the Pro sheet.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const Billing = require("../app/www/billing.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

const PLAY = { number: 7, commit: "abcdef1", date: "2026-12-22", store: "play", proForAll: false };
const OWNED = (ack = false) => ({ productIdentifier: "siphon_pro", purchaseState: "1", purchaseToken: "tok-1", isAcknowledged: ack, transactionId: "tok-1" });
const PENDING = { productIdentifier: "siphon_pro", purchaseState: "0", purchaseToken: "tok-1", isAcknowledged: false, transactionId: "tok-1" };
const SUBD = (o = {}) => ({ productIdentifier: "siphon_pro_sub", purchaseState: "1", purchaseToken: "sub-1", isAcknowledged: true, transactionId: "sub-1", ...o });

// a stand-in for @capgo/native-purchases: records every call
function mockPlugin(o = {}) {
  const m = {
    calls: [], purchases: o.purchases || [], listeners: {},
    async getProducts(a) {
      m.calls.push(["getProducts", a]); if (o.productsFail) throw new Error("offline");
      if (a.productType === "subs") { if (o.noSubs) return { products: [] };
        return { products: [
          { identifier: "monthly", planIdentifier: "siphon_pro_sub", offerId: null, offerToken: "m-base", priceString: o.monthly || "$4.99", price: o.monthlyN || 4.99 },
          { identifier: "yearly", planIdentifier: "siphon_pro_sub", offerId: null, offerToken: "y-base", priceString: o.yearly || "$39.99", price: o.yearlyN || 39.99 },
          ...(o.trial === false ? [] : [{ identifier: "yearly", planIdentifier: "siphon_pro_sub", offerId: "yearly-trial", offerToken: "y-trial", priceString: o.yearly || "$39.99", price: o.yearlyN || 39.99 }]),
        ] }; }
      if (o.noLifetime) return { products: [] };
      return { products: [{ identifier: "siphon_pro", title: "Siphon Pro", priceString: o.price || "$99.99", price: o.priceN || 99.99 }] };
    },
    async getPurchases(a) { m.calls.push(["getPurchases", a]); if (m.offline) throw new Error("Service unavailable"); return { purchases: m.purchases.filter((p) => !a || !a.productType || (a.productType === "subs") === (p.productIdentifier === "siphon_pro_sub")) }; },
    async purchaseProduct(a) { m.calls.push(["purchaseProduct", a]); if (m.buy instanceof Error) throw m.buy; return m.buy; },
    async acknowledgePurchase(a) { m.calls.push(["acknowledgePurchase", a]); m.purchases = m.purchases.map((p) => (p.purchaseToken === a.purchaseToken ? { ...p, isAcknowledged: true } : p)); },
    async addListener(ev, fn) { m.calls.push(["addListener", ev]); m.listeners[ev] = fn; return { remove() {} }; },
  };
  m.offline = !!o.offline;
  return m;
}
const err = (code, message) => Object.assign(new Error(message || code), { code });

async function boot(build, plugin, { cache, extra = {}, seed = {}, app = false } = {}) {
  const files = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = J(seed[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  if (cache) w.localStorage.setItem(Billing.CACHE, J(cache));
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const appL = {};
  const LN = { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async getPending() { return { notifications: [] }; }, async cancel() {}, async schedule() {} };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {} },
    App: { addListener(ev, fn) { appL[ev] = fn; return Promise.resolve({ remove() {} }); } },
    LocalNotifications: LN,
    ...(plugin ? { NativePurchases: plugin } : {}), ...extra,
  } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", ...(app ? ["cards/applayout.js"] : []), "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/billing.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const $ = (id) => w.document.getElementById(id);
  return { w, $, appL, files, card: () => w.document.querySelector("fish-room-card"), sheetOpen: () => !$("prosheet").classList.contains("hidden"), toastText: () => $("toasttext").textContent };
}
const calledBilling = (m) => m.calls.filter((c) => c[0] !== "addListener");

(async () => {
  const vis = (h, id) => !h.$(id).classList.contains("hidden");
  // the sheet: three plans with Play's prices, Yearly picked and marked "Best Value · Save 33%" (4.99 × 12 vs 39.99), the
  // trial offered (Play returned it), the subscription terms under the button; buy Yearly → the trial offer, Pro on
  {
    const m = mockPlugin({ monthly: "4,99 €", yearly: "39,99 €", price: "99,99 €" });
    const h = await boot(PLAY, m);
    assert.strictEqual(h.w.SiphonPro.active, false, "not owned yet");
    assert.strictEqual(h.w.SiphonPro.reason, "play");
    assert.ok(m.calls.some((c) => c[0] === "getPurchases" && c[1].productType === "inapp") && m.calls.some((c) => c[0] === "getPurchases" && c[1].productType === "subs"), "both products asked on start");
    assert.ok(!h.$("proget").classList.contains("hidden"), "Unlock Siphon Pro on the Phone Data page");
    h.card()._getPro("years"); await tick(80);
    assert.ok(h.sheetOpen(), "upsell opens the Pro sheet");
    const feats = h.$("profeats").textContent;
    for (const f of [/Unlimited tanks/, /Past years in Money/, /Phone reminders/]) assert.ok(f.test(feats), feats);
    assert.ok(vis(h, "proplans") && ["yearly", "monthly", "lifetime"].every((k) => vis(h, `plan_${k}`)), "three plans");
    assert.strictEqual(h.$("plan_yearly_price").textContent, "39,99 € / Year"); assert.strictEqual(h.$("plan_monthly_price").textContent, "4,99 € / Month"); assert.strictEqual(h.$("plan_lifetime_price").textContent, "99,99 €");
    assert.strictEqual(h.$("plan_yearly_badge").textContent, "Best Value · Save 33%", "saving worked out from Play's prices");
    assert.ok(vis(h, "plan_yearly_trial"), "7-Day Free Trial: Play returned the offer");
    assert.strictEqual(h.$("plan_yearly").getAttribute("aria-checked"), "true", "Yearly picked first");
    assert.strictEqual(h.$("probuy").textContent, "Start 7-Day Free Trial");
    const terms = h.$("prodisclose").textContent;
    assert.ok(/Free for 7 days, then 39,99 € per year unless you cancel before the trial ends/.test(terms) && /Renews automatically until you cancel/.test(terms) && /Cancel anytime in Google Play/.test(terms), terms);
    assert.ok(!/no subscription/i.test(h.$("prosheet").textContent), "no 'no subscription' wording on the sheet");
    assert.ok(h.$("proterms") && h.$("proprivacy"), "Terms Of Use and Privacy Policy links");
    // Monthly and Lifetime words
    h.$("plan_monthly").click();
    assert.strictEqual(h.$("probuy").textContent, "Subscribe For 4,99 € / Month"); assert.ok(/^4,99 € per month\. Renews automatically/.test(h.$("prodisclose").textContent), h.$("prodisclose").textContent);
    h.$("plan_lifetime").click();
    assert.strictEqual(h.$("probuy").textContent, "Buy Lifetime For 99,99 €"); assert.ok(/One payment of 99,99 €/.test(h.$("prodisclose").textContent));
    assert.ok(h.$("cardview").hasAttribute("inert"), "the app behind the sheet can't be reached");
    h.$("plan_yearly").click();
    m.buy = SUBD({ isAcknowledged: false }); m.purchases = [SUBD({ isAcknowledged: false })];
    h.$("probuy").click(); await tick(150);
    const buy = m.calls.find((c) => c[0] === "purchaseProduct");
    assert.strictEqual(J(buy[1]), J({ productIdentifier: "siphon_pro_sub", planIdentifier: "yearly", offerToken: "y-trial", productType: "subs", autoAcknowledgePurchases: false }), "the trial offer bought");
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase" && c[1].purchaseToken === "sub-1"), "acknowledged");
    assert.strictEqual(h.w.SiphonPro.active, true, "Pro on at once");
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Unlocked: Thank You!");
    assert.ok(!h.sheetOpen(), "sheet closed");
    assert.ok(h.$("proget").classList.contains("hidden"), "no Unlock button with Pro");
    const c = JSON.parse(h.w.localStorage.getItem(Billing.CACHE)); assert.ok(c.sub && c.sub.plan === "yearly" && c.owned === false, "cached for offline use: " + J(c));
  }
  // no trial offer (this account had it): no trial words; another price pair works out its own saving
  {
    const m = mockPlugin({ trial: false, monthly: "$5.00", monthlyN: 5, yearly: "$50.00", yearlyN: 50 });
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    assert.ok(!vis(h, "plan_yearly_trial"), "no trial shown");
    assert.strictEqual(h.$("plan_yearly_badge").textContent, "Best Value · Save 17%");
    assert.strictEqual(h.$("probuy").textContent, "Subscribe For $50.00 / Year");
    assert.ok(!/Free for 7 days/.test(h.$("prodisclose").textContent));
    m.buy = SUBD(); h.$("probuy").click(); await tick(150);
    assert.strictEqual(m.calls.find((c) => c[0] === "purchaseProduct")[1].offerToken, "y-base", "the plain yearly plan");
    // Monthly bought
  }
  {
    const m = mockPlugin({});
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    h.$("plan_monthly").click(); m.buy = SUBD();
    h.$("probuy").click(); await tick(150);
    assert.strictEqual(J(m.calls.find((c) => c[0] === "purchaseProduct")[1]), J({ productIdentifier: "siphon_pro_sub", planIdentifier: "monthly", offerToken: "m-base", productType: "subs", autoAcknowledgePurchases: false }));
    assert.strictEqual(h.w.SiphonPro.active, true);
  }
  // Lifetime bought: the one-time product
  {
    const m = mockPlugin({});
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    h.$("plan_lifetime").click(); m.buy = OWNED(false); m.purchases = [OWNED(false)];
    h.$("probuy").click(); await tick(150);
    assert.strictEqual(J(m.calls.find((c) => c[0] === "purchaseProduct")[1]), J({ productIdentifier: "siphon_pro", productType: "inapp", autoAcknowledgePurchases: false }));
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Unlocked For Life: Thank You!");
  }
  // subscribed: the sheet says the plan and the renewal date, Manage Subscription opens Play's page for it, and only
  // Lifetime can be bought (with the note to cancel the subscription)
  {
    const m = mockPlugin({ purchases: [SUBD({ expirationDate: "2027-01-23T10:00:00Z" })] });
    const h = await boot(PLAY, m, { cache: { owned: false, sub: { plan: "yearly" }, checked: 1 } });
    assert.strictEqual(h.w.SiphonPro.active, true, "subscription gives Pro");
    h.card()._getPro("years"); await tick(80);
    assert.ok(h.sheetOpen());
    assert.ok(/Siphon Pro · Yearly/.test(h.$("prohave").textContent) && /Renews on January 23, 2027/.test(h.$("prohave").textContent), h.$("prohave").textContent);
    assert.ok(/Siphon Pro · Yearly\nRenews on/.test(h.$("prohave").textContent) && /#prohave \{ white-space: pre-line/.test(read("app/www/index.html")), "plan and renewal on their own lines");
    assert.ok(vis(h, "promanage"), "Manage Subscription");
    let opened = ""; h.w.__openUrl = (u) => { opened = u; };
    h.$("promanage").click();
    assert.strictEqual(opened, "https://play.google.com/store/account/subscriptions?sku=siphon_pro_sub&package=app.siphon.tanks");
    assert.ok(!vis(h, "plan_yearly") && !vis(h, "plan_monthly") && vis(h, "plan_lifetime"), "only Lifetime to buy");
    assert.ok(/doesn't stop your subscription/.test(h.$("pronote").textContent), h.$("pronote").textContent);
    // a subscription in its grace period still gives Pro, and says why to act
    m.purchases = [SUBD({ isInGracePeriod: true })];
    await h.w.eval("null"); h.appL.resume(); await tick(150);
    assert.strictEqual(h.w.SiphonPro.active, true, "grace period keeps Pro");
    assert.ok(/couldn't take the last payment/.test(h.$("prohave").textContent), h.$("prohave").textContent);
    // cancelled: says when it ends
    m.purchases = [SUBD({ willCancel: true, expirationDate: "2027-01-23T10:00:00Z" })];
    h.appL.resume(); await tick(150);
    assert.ok(/Ends on January 23, 2027/.test(h.$("prohave").textContent), h.$("prohave").textContent);
    // lapsed (on hold, expired, refunded: no longer in Play's list): back to Free, said once
    m.purchases = [];
    h.appL.resume(); await tick(150);
    assert.strictEqual(h.w.SiphonPro.active, false, "lapsed: Free");
    assert.ok(/Siphon Pro Has Ended/.test(h.toastText()), h.toastText());
  }
  // Lifetime and a subscription at once: Pro, with the note to cancel the subscription and Manage Subscription
  {
    const m = mockPlugin({ purchases: [OWNED(true), SUBD()] });
    const h = await boot(PLAY, m);
    h.card()._getPro("years"); await tick(80);
    assert.strictEqual(h.$("proprice").textContent, "⭐ You have Siphon Pro for life. Thank you!");
    assert.ok(/cancel it in Google Play so it doesn't renew/.test(h.$("pronote").textContent), h.$("pronote").textContent);
    assert.ok(vis(h, "promanage") && !vis(h, "probuy") && !vis(h, "proplans"), "nothing to buy, Manage shown");
  }
  // not listed in Play yet: says so, no plans, no Buy
  {
    const m = mockPlugin({ noSubs: true, noLifetime: true });
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    assert.ok(!vis(h, "proplans") && !vis(h, "probuy"), "nothing to pick");
    assert.ok(/isn't listed in Google Play yet/.test(h.$("pronote").textContent), h.$("pronote").textContent);
  }
  // cancel: nothing changes, a clear toast
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    assert.ok(h.sheetOpen());
    m.buy = err("USER_CANCELED", "User cancelled the purchase");
    h.$("probuy").click(); await tick(100);
    assert.strictEqual(h.w.SiphonPro.active, false);
    assert.strictEqual(h.toastText(), "Purchase Cancelled: Nothing Was Charged");
    assert.ok(h.sheetOpen(), "sheet stays so they can try again");
    m.buy = err("SERVICE_UNAVAILABLE", "Play Store not reachable");
    await tick(600);
    h.$("probuy").click(); await tick(100);
    assert.ok(/^⚠️ Couldn't Buy Siphon Pro: Play Store not reachable/.test(h.toastText()), h.toastText());
    h.$("proclose").click();
    assert.ok(!h.sheetOpen());
  }
  // pending (e.g. cash payment): "Purchase Pending", then unlocks when Play says it went through (on resume)
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    h.$("plan_lifetime").click();
    m.buy = err("PURCHASE_PENDING", "Purchase is pending"); m.purchases = [PENDING];
    h.$("probuy").click(); await tick(100);
    assert.strictEqual(h.w.SiphonPro.active, false, "not Pro while pending");
    assert.ok(/Purchase Pending/.test(h.toastText()), h.toastText());
    assert.strictEqual(h.$("proprice").textContent, "⏳ Purchase Pending");
    assert.ok(h.$("probuy").disabled, "can't buy twice while pending");
    h.$("proclose").click();
    m.purchases = [OWNED(false)];
    h.appL.resume(); await tick(120);
    assert.strictEqual(h.w.SiphonPro.active, true, "unlocked once Play confirms");
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase"), "acknowledged after pending");
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Unlocked For Life: Thank You!");
  }
  // a purchase completing while the app is open (transactionUpdated) unlocks too
  {
    const m = mockPlugin({ purchases: [PENDING] });
    const h = await boot(PLAY, m);
    assert.ok(/pending/i.test(h.$("prostatus").textContent), h.$("prostatus").textContent);
    m.purchases = [OWNED(true)];
    m.listeners.transactionUpdated(OWNED(true)); await tick(80);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.ok(!m.calls.some((c) => c[0] === "acknowledgePurchase"), "already acknowledged by Play: not again");
  }
  // restore checks both products: none → says so; offline → says so; a subscription → restored
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    h.$("prorestore").click(); await tick(100);
    assert.ok(/^No Siphon Pro Found/.test(h.toastText()), h.toastText());
    m.offline = true; await tick(600);
    h.$("prorestore").click(); await tick(100);
    assert.ok(/^⚠️ Couldn't Reach Google Play/.test(h.toastText()), h.toastText());
    m.offline = false; m.purchases = [SUBD()]; await tick(600);
    const n0 = m.calls.length;
    h.$("prorestore").click(); await tick(100);
    const asked = m.calls.slice(n0).filter((c) => c[0] === "getPurchases").map((c) => c[1].productType).sort();
    assert.deepStrictEqual(asked, ["inapp", "subs"], "restore asks for both");
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Restored: Your Subscription Is Active");
    assert.strictEqual(h.w.SiphonPro.active, true);
  }
  // already owned when buying (bought on another phone): treated as a restore
  {
    const m = mockPlugin({});
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(80);
    h.$("plan_lifetime").click();
    m.buy = err("ITEM_ALREADY_OWNED", "Item already owned"); m.purchases = [OWNED(true)];
    h.$("probuy").click(); await tick(120);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Restored");
  }
  // offline start: the last answer is kept, Pro works; refunded later: back to free, said once
  {
    const m = mockPlugin({ offline: true });
    const h = await boot(PLAY, m, { cache: { owned: true, checked: 1 } });
    assert.strictEqual(h.w.SiphonPro.active, true, "cached Pro works offline");
    m.offline = false; m.purchases = [];
    h.w.dispatchEvent(new h.w.Event("online")); await tick(100);
    assert.strictEqual(h.w.SiphonPro.active, false, "refund / revoke takes Pro away when Play answers");
    assert.ok(/Siphon Pro Has Ended/.test(h.toastText()), h.toastText());
  }
  // no cache and no billing plugin: free, and the sheet says why
  {
    const h = await boot(PLAY, null);
    assert.strictEqual(h.w.SiphonPro.active, false);
    h.$("proget").click(); await tick(80);
    // (test1933: the reason alone, not "isn't listed", and no "Getting The Prices…" left)
    assert.strictEqual(h.$("pronote").textContent, "⚠️ Google Play Billing isn't available on this phone, so Siphon Pro can't be bought here.");
    assert.ok(!/Getting The Prices/.test(h.$("proprice").textContent), h.$("proprice").textContent);
  }
  // test builds: Pro for testers as before, never a billing call; the sheet only explains
  {
    const m = mockPlugin({ purchases: [OWNED(true)] });
    const h = await boot({ number: 3, commit: "abcdef1", date: "2026-12-22" }, m);
    assert.strictEqual(h.w.SiphonPro.active, true);
    h.$("propreview").click(); await tick(60);
    assert.strictEqual(h.w.SiphonPro.active, false, "Preview Free still works");
    h.card()._getPro("years"); await tick(60);
    assert.ok(h.sheetOpen());
    assert.ok(vis(h, "proplans") && ["yearly", "monthly", "lifetime"].every((k) => vis(h, `plan_${k}`) && h.$(`plan_${k}_price`).textContent === "—"), "the three plans shown as they look, no prices");
    assert.ok(vis(h, "probuy") && h.$("probuy").disabled && !vis(h, "prorestore") && !vis(h, "prodisclose"), "Buy greyed out on a test build");
    assert.ok(/test build/.test(h.$("pronote").textContent), h.$("pronote").textContent);
    assert.strictEqual(m.calls.length, 0, `test build touched billing: ${J(m.calls)}`);
  }
  // Pro for everyone (closed test): Pro, billing skipped
  {
    const m = mockPlugin();
    const h = await boot({ ...PLAY, proForAll: true }, m);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.strictEqual(h.w.SiphonPro.reason, "beta");
    assert.strictEqual(m.calls.length, 0, "Pro-for-everyone build touched billing");
    assert.ok(h.$("proget").classList.contains("hidden"));
  }
  // unreadable build.json: fails closed, no billing, even with a cached Pro
  {
    const m = mockPlugin({ purchases: [OWNED(true)] });
    const h = await boot(null, m, { cache: { owned: true } });
    assert.strictEqual(h.w.SiphonPro.active, false);
    assert.strictEqual(calledBilling(m).length, 0);
  }
  // every upsell opens the sheet: Add Tank past the limit (⭐ Get Siphon Pro), Money's past years, Phone Reminders;
  // buying from the tank-limit box closes that box
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    const card = h.card();
    card._getPro("years"); await tick(60); assert.ok(h.sheetOpen(), "Money past years"); h.$("proclose").click();
    // (Siphon Free has the daily summary: its Log It And Snooze button is the upsell, 1.0.4)
    assert.ok(/Turn On Phone Reminders/.test(h.$("remtoggle").textContent), h.$("remtoggle").textContent);
    assert.ok(!h.$("remgopro").classList.contains("hidden"), "the upsell button");
    h.$("remgopro").click(); await tick(60); assert.ok(h.sheetOpen(), "reminders"); h.$("proclose").click();
    card._state.modal = "prolimit"; card._render(); await tick(40);
    card.shadowRoot.getElementById("getpro").click(); await tick(80);
    assert.ok(h.sheetOpen(), "tank limit");
    m.buy = SUBD();
    h.$("probuy").click(); await tick(150);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.ok(card._state.modal !== "prolimit" && !card.shadowRoot.getElementById("getpro"), "tank-limit box closed after buying");
  }
  // billing.js on its own: the entitlement matrix, and ack failures retried
  {
    const G = (t, ios) => Billing.givesPro(t, ios);
    assert.strictEqual(G(OWNED(true)), "pro", "lifetime");
    assert.strictEqual(G(SUBD()), "pro", "subscription active");
    assert.strictEqual(G(SUBD({ isInGracePeriod: true })), "pro", "grace period");
    assert.strictEqual(G(SUBD({ purchaseState: "0" })), "pending", "pending subscription");
    assert.strictEqual(G(PENDING), "pending");
    assert.strictEqual(G({ productIdentifier: "something_else", purchaseState: "1" }), "none", "another product");
    for (const [ss, want] of [["subscribed", "pro"], ["inGracePeriod", "pro"], ["inBillingRetryPeriod", "none"], ["expired", "none"], ["revoked", "none"]]) assert.strictEqual(G(SUBD({ purchaseState: undefined, subscriptionState: ss }), true), want, `StoreKit ${ss}`);
    assert.strictEqual(G({ ...OWNED(true), revocationDate: "2026-12-01" }, true), "none", "refunded on the App Store");
    assert.strictEqual(Billing.savings({ monthly: { amount: 4.99 }, yearly: { amount: 39.99 } }), 33);
    assert.strictEqual(Billing.savings({ monthly: { amount: 4.99 } }), null, "no yearly: no saving shown");
    assert.strictEqual(Billing.savings({ monthly: { amount: 3 }, yearly: { amount: 40 } }), null, "dearer yearly: no saving shown");
    const store = {}, storage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
    const m = mockPlugin({ purchases: [OWNED(false)] });
    let ackFail = true; const realAck = m.acknowledgePurchase;
    m.acknowledgePurchase = async (a) => { if (ackFail) { m.calls.push(["ackFail"]); throw new Error("net"); } return realAck(a); };
    const b = Billing.create({ plugin: m, storage, toast: () => {} });
    await b.start();
    assert.strictEqual(b.owned, true, "Pro on even when the ack failed");
    ackFail = false;
    await b.check("resume");
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase"), "ack tried again on the next check");
    assert.strictEqual(JSON.parse(store[Billing.CACHE]).owned, true);
    // a lapsed subscription with an empty list: Free; the cache follows
    const m2 = mockPlugin({ purchases: [SUBD()] }), store2 = {}, st2 = { getItem: (k) => (k in store2 ? store2[k] : null), setItem: (k, v) => { store2[k] = v; } };
    const b2 = Billing.create({ plugin: m2, storage: st2, toast: () => {} });
    await b2.start(); assert.strictEqual(b2.owned, true);
    m2.purchases = []; await b2.check("resume");
    assert.strictEqual(b2.owned, false, "subscription gone from Play: Free");
    assert.strictEqual(JSON.parse(store2[Billing.CACHE]).sub, null);
  }
  // Siphon Pro ended with 12 tanks (a subscription that lapsed): pick the 3 to keep (the most used, picked for you), the
  // other 9 are paused: still listed, readable, no logging (the Log sheet says why), off Today and the widgets. Which tanks
  // are active changes once in 30 days (a second change, an archive-unarchive round or a clock set back is refused, with the
  // date); a brand-new tank in an empty slot is fine; subscribing again makes every tank active and clears the 30 days.
  {
    const DAY = 864e5, used = [5, 6, 7];
    const tanks = Array.from({ length: 12 }, (_, i) => rec(`Tank ${i + 1}`, { id: `t${i + 1}`, group: "Fish", wcDays: 7, feedDays: 1, food: "Flakes" }));
    const log = used.flatMap((k) => [1, 2, 3].map((j) => rec(`wc ${k}${j}`, { id: `l${k}${j}`, tankId: `t${k}`, type: "wc", pct: 30, date: `2026-12-1${j}` })));
    const m = mockPlugin({ purchases: [SUBD()] });
    const h = await boot(PLAY, m, { seed: { tanks, log }, app: true });
    const card = h.card(), w = h.w, S = card._state;
    assert.strictEqual(w.SiphonPro.active, true, "subscribed: Pro");
    assert.strictEqual(S.modal == null || S.modal !== "actives", true, "nothing asked while subscribed");
    m.purchases = []; h.appL.resume(); await tick(900);
    assert.strictEqual(w.SiphonPro.active, false, "lapsed");
    assert.strictEqual(S.modal, "actives", "Siphon Pro Ended asks which tanks stay");
    assert.ok(/Siphon Pro Ended/.test(card.shadowRoot.getElementById("mtitle").textContent));
    const uid = (n) => card._model().tanks.find((t) => t.name === n).uid, idOf = (n) => card._model().tanks.find((t) => t.name === n).id;
    assert.deepStrictEqual([...S.actSel].sort(), used.map((k) => uid(`Tank ${k}`)).sort(), "the 3 most used picked for you");
    card.shadowRoot.getElementById("actsave").click(); await tick(900);
    const pausedNames = () => card._model().tanks.filter((t) => card._isPaused(t)).map((t) => t.name);
    assert.strictEqual(pausedNames().length, 9, "9 paused: " + J(pausedNames()));
    assert.ok(used.every((k) => !pausedNames().includes(`Tank ${k}`)), "the 3 picked stay active");
    assert.strictEqual(card._model().tanks.filter((t) => !t.archived).length, 12, "all 12 still there (none archived or hidden)");
    // read-only: the tank page has no log buttons, no + Log, no Edit Tank; it says why, with the two ways forward
    S.open = uid("Tank 1"); card._render(); await tick(60);
    const R = card.shadowRoot;
    assert.ok(R.querySelector(".pausedban") && R.getElementById("pausedpro") && R.getElementById("activesopen"), "paused banner with Get Siphon Pro / Change Active Tanks");
    assert.ok(!R.querySelector("[data-wc]") && !R.getElementById("tpfab") && !R.getElementById("editbtn"), "nothing to log or edit");
    assert.ok(!R.querySelector(".nexts"), "no Water Change / Feeding cards on a paused tank's page");
    // nothing is due on a paused tank: no due or medicine chips on its Tanks card, no status cards; an active tank keeps them
    const tk = (n) => card._model().tanks.find((t) => t.name === n);
    assert.strictEqual(card._appCardFacts(tk("Tank 1")).chips.length, 0, "paused card: no chips " + J(card._appCardFacts(tk("Tank 1")).chips));
    assert.strictEqual(card._appCardFacts(tk("Tank 1")).status, "Paused: Read-Only");
    assert.strictEqual(card._appStatusCards(tk("Tank 1")).length, 0, "paused: no status cards");
    assert.ok(card._appCardFacts(tk("Tank 5")).chips.some((c) => c.icon === "food") && card._appStatusCards(tk("Tank 5")).length, "an active tank still shows Feed Due and its status cards");
    assert.ok(card.widgetTanks().every((x) => !pausedNames().includes(x.name)) && card.widgetTanks().length === 3, "the widgets' tank list: only the 3 active tanks");
    S.tab = "tanks"; S.open = null; card._render(); await tick(60);
    const tc = [...R.querySelectorAll("[data-open]")].find((e) => /Tank 1\b/.test(e.getAttribute("aria-label") || ""));
    assert.ok(tc && /Pro Ended/.test(tc.textContent) && !/Feed|Due Today/.test(tc.querySelector(".chips") ? tc.querySelector(".chips").textContent : ""), "the Tanks card: Pro Ended, no Feed Due chip");
    S.open = null; card._render();
    // Today and the widget leave paused tanks out
    const pausedIds = card._model().tanks.filter((t) => card._isPaused(t)).map((t) => t.id);
    assert.ok(card.widgetRows().length > 0 && card.widgetRows().every((r) => !pausedIds.includes(r.tank)), "no paused tank on Today / the widgets");
    // the Log sheet: a paused tank is listed but tapping it says why
    S.logSheet = true; card._render(); await tick(60);
    const chip = [...R.querySelectorAll("[data-logtank]")].find((b) => b.dataset.logtank === uid("Tank 1"));
    assert.ok(chip && /Paused/.test(chip.getAttribute("aria-label")), "paused tank marked in the Log sheet");
    chip.click(); await tick(60);
    assert.strictEqual(S.modal, "pausedinfo");
    assert.ok(/paused because Siphon Pro ended\. Re-subscribe, or change your active tanks/.test(R.textContent), R.textContent.slice(0, 300));
    S.modal = null; card._render();
    // one change: Tank 1 in, Tank 5 out
    card._activesOpen("change"); S.actSel = [uid("Tank 1"), uid("Tank 6"), uid("Tank 7")]; card._render();
    R.getElementById("actsave").click(); await tick(900);
    assert.ok(!pausedNames().includes("Tank 1") && pausedNames().includes("Tank 5"), "the change went through: " + J(pausedNames()));
    const last = card._swapLast(); assert.ok(last > 0, "the change time is kept on the tanks (synced, in backups)");
    // a second change within 30 days: refused, with the date
    card._activesOpen("change"); S.actSel = [uid("Tank 2"), uid("Tank 6"), uid("Tank 7")]; card._render();
    assert.ok(/You can change your active tanks again on /.test(R.textContent) && R.getElementById("actsave").disabled, "refused, with the date");
    await card._activesSave(); await tick(200);
    assert.ok(pausedNames().includes("Tank 2"), "still paused");
    assert.ok(/You can change your active tanks again on /.test(h.toastText()), h.toastText());
    S.modal = null; card._render();
    // archive an active tank (always allowed), then bring an archived one back: refused (it would be a change)
    await card._script("fish_tank_update", { tank: idOf("Tank 7"), changes: { archived: true } }); card._render(); await tick(60);
    assert.ok(!card._atTankLimit(), "a slot is free");
    S.open = uid("Tank 7"); card._render(); await tick(60);
    R.getElementById("archbtn").click(); await tick(200);
    assert.ok(card._model().tanks.find((t) => t.name === "Tank 7").archived, "unarchive refused within 30 days");
    assert.ok(/You can change your active tanks again on /.test(h.toastText()), h.toastText());
    S.open = null; card._render();
    // a brand-new tank in the empty slot is fine
    const add = await card._script("fish_tank_update", { add: true, tank: "Brand New", changes: { group: "Fish" } }); card._render();
    assert.ok(add.ok && !pausedNames().includes("Brand New"), "new tank in an empty slot");
    // the phone's clock set back before the last change: refused; 31 days on: allowed again
    const realNow = w.Date.now;
    w.Date.now = () => last - 10 * DAY;
    assert.ok(card._swapBlock(w.Date.now()) && card._swapBlock(w.Date.now()).clock, "clock set back: still blocked");
    w.Date.now = () => last + 31 * DAY;
    assert.strictEqual(card._swapBlock(w.Date.now()), null, "31 days on: a change is allowed");
    w.Date.now = realNow;
    // subscribing again: every tank active, the 30 days cleared
    m.purchases = [SUBD()]; h.appL.resume(); await tick(1200);
    assert.strictEqual(w.SiphonPro.active, true);
    const recs = card._items("todo.fish_tanks").map((it) => JSON.parse(it.description));
    assert.ok(recs.every((d) => d.paused !== true && !d.swapAt), "paused flags and the change time cleared");
    assert.strictEqual(pausedNames().length, 0);
  }
  // Lifetime never pauses: owning it with 12 tanks, nothing is asked, even when a subscription beside it ends
  {
    const tanks = Array.from({ length: 12 }, (_, i) => rec(`Tank ${i + 1}`, { id: `t${i + 1}`, group: "Fish" }));
    const m = mockPlugin({ purchases: [OWNED(true), SUBD()] });
    const h = await boot(PLAY, m, { seed: { tanks }, app: true });
    m.purchases = [OWNED(true)]; h.appL.resume(); await tick(900);
    assert.strictEqual(h.w.SiphonPro.active, true, "Lifetime: still Pro");
    assert.notStrictEqual(h.card()._state.modal, "actives", "nothing to pick");
    assert.strictEqual(h.card()._model().tanks.filter((t) => h.card()._isPaused(t)).length, 0);
  }
  console.log("test116 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
