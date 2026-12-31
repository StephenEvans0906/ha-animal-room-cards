// The Isopod app's copy of app/www/billing.js (Siphon's, left as it is): Pro through Google Play Billing / the App Store, with
// the product ids from apps/isopod/app.config.json ("products", window.ISO_CONFIG.products) and the app's own name in its
// messages. Loaded only when the build sells Pro (proOnSale true and not a test build); isoapp.js wires it to IsoPro.
// Kept in step with Siphon's by hand: the rules below are the same, only the names differ.
// Siphon Pro through Google Play Billing (Play builds only; test builds and "Pro for everyone" builds never load it).
// Three ways to have Pro (Stephen, 24 Dec 2026), every price from the store, never written here:
//   lifetime  the one-time product `siphon_pro` (non-consumable; everyone who bought it before keeps it)
//   monthly   the subscription `siphon_pro_sub`, base plan `monthly` (P1M)
//   yearly    the subscription `siphon_pro_sub`, base plan `yearly` (P1Y), with the offer `yearly-trial` (7 days free,
//             new customers only: Google Play returns the offer only to someone who can still have it)
// Pro = owns `siphon_pro`, or has the subscription active or in its grace period (Google Play lists a subscription only
// while it gives access: on hold, paused, expired or refunded it isn't in the list). The plugin (@capgo/native-purchases)
// talks straight to the Billing Library on the phone: no server, no account, nothing sent anywhere but the store.
// The last answer is kept in localStorage so Pro works offline; a failed ask (offline, Play busy) keeps the last answer.
// There's no server-side check (there's no server): a rooted phone could fake the cached flag. Accepted for a hobby app.
(function (root) {
  const CFGP = (root && root.ISO_CONFIG && root.ISO_CONFIG.products) || {};
  const PRO = `${(root && root.ISO_CONFIG && root.ISO_CONFIG.appName) || "Leaflitter"} Pro`.replace(/ Test Pro$/, " Pro");
  const PRODUCT = CFGP.lifetime || "isopod_pro"; // lifetime (the one-time product)
  const SUB = CFGP.sub || "isopod_pro_sub"; // monthly and yearly
  // plan -> how the store sells it (an iPhone build puts its own product ids here: separate products, no base plans)
  const PLANS = {
    yearly: { productId: SUB, planId: "yearly", type: "subs", trialOffer: "yearly-trial", months: 12 },
    monthly: { productId: SUB, planId: "monthly", type: "subs", months: 1 },
    lifetime: { productId: PRODUCT, type: "inapp" },
  };
  // iPhone: the App Store has no base plans, so monthly and yearly are two products in one subscription group (`${PRO}`); the
  // yearly one has a 7-day free introductory offer, which StoreKit applies by itself for someone who can still have it
  const IOS_PLANS = {
    yearly: { productId: CFGP.iosYearly || "isopod_pro_yearly", type: "subs", months: 12 },
    monthly: { productId: CFGP.iosMonthly || "isopod_pro_monthly", type: "subs", months: 1 },
    lifetime: { productId: PRODUCT, type: "inapp" },
  };
  const ORDER = ["yearly", "monthly", "lifetime"];
  const CACHE = "isopod/pro.play";
  const msgOf = (e) => String((e && (e.message || e.errorMessage)) || e || "unknown error");
  const codeOf = (e) => String((e && (e.code || (e.data && e.data.code))) || "");
  const cancelled = (e) => codeOf(e) === "USER_CANCELED" || /cancel/i.test(msgOf(e));
  const pendingErr = (e) => codeOf(e) === "PURCHASE_PENDING" || /pending/i.test(msgOf(e));
  const ownedErr = (e) => codeOf(e) === "ITEM_ALREADY_OWNED" || /already owned/i.test(msgOf(e));
  // Android: "1" purchased, "2" pending (the Billing Library's Purchase.PurchaseState, which the plugin passes on as it is;
  // its docs say "0", which is UNSPECIFIED_STATE: read as pending too, never as Pro). A purchase without the field (older
  // plugin builds) came back from a finished buy.
  // iPhone (StoreKit 2): no such field, a refunded or revoked purchase carries its revocationDate and counts as not owned.
  const stateOf = (t) => (t && t.revocationDate ? "revoked" : t && t.purchaseState != null ? String(t.purchaseState) : "1");
  const ASK_MS = 24 * 3600000; // iPhone: Ask To Buy waits at most a day for a parent's answer
  // which product a purchase is ("lifetime" | "sub" | ""), and a subscription's plan when the store says (Google Play's
  // purchase doesn't name the base plan; StoreKit's product id does)
  const iosPlan = (id) => ORDER.find((k) => IOS_PLANS[k].productId === id && IOS_PLANS[k].type === "subs") || "";
  const kindOf = (t) => { const id = t && t.productIdentifier; if (iosPlan(id)) return "sub"; for (const k of ORDER) if (PLANS[k].productId === id) return PLANS[k].type === "subs" ? "sub" : "lifetime"; return ""; };
  const planOf = (t) => { const k = kindOf(t); if (k !== "sub") return k; const ip = iosPlan(t.productIdentifier); if (ip) return ip; const pid = t && t.planIdentifier; return ORDER.find((x) => PLANS[x].type === "subs" && (PLANS[x].planId === pid || (PLANS[x].productId === t.productIdentifier && PLANS[x].productId !== SUB))) || ""; };
  // does this purchase give Pro? one place, so an iPhone build can branch it ("pending" while a payment waits)
  function givesPro(t, ios) {
    if (!t) return "none";
    const kind = kindOf(t);
    if (!kind) return "none";
    const s = stateOf(t);
    if (s === "revoked") return "none";
    if (s === "2" || s === "0") return "pending";
    if (s !== "1") return "none";
    if (kind === "lifetime") return "pro";
    // a subscription: Google Play lists it only while it gives access (active, or in its grace period); a store that
    // reports a state (StoreKit) is read as it says
    if (t.subscriptionState) return ["subscribed", "inGracePeriod"].includes(t.subscriptionState) ? "pro" : "none";
    if (ios && t.isActive === false && !t.isInGracePeriod && !t.entitled) return "none"; // (entitled: it is in the App Store's own list of what gives access now, which keeps one in its grace period)
    return "pro";
  }
  // "Save 33%": a year of the monthly price against the yearly price, from the store's numbers (null when unknown or no saving)
  function savings(prices) {
    const m = prices && prices.monthly && +prices.monthly.amount, y = prices && prices.yearly && +prices.yearly.amount;
    if (!(m > 0) || !(y > 0)) return null;
    const pct = Math.round((1 - y / (m * 12)) * 100);
    return pct >= 1 ? pct : null;
  }

  // The iPhone's words for the store messages below (App Review turns down an iPhone app that names Google Play): create()
  // passes every toast, price error and check error through iosText on an iPhone build; Android's words stay as written.
  // The same swaps as Siphon's app/www/ios.js, and the same list in both room apps' billing files (test3530-3534).
  const IOS_WORDS = [
    ["Google Play Billing isn't available on this phone", "The App Store isn't available on this iPhone"],
    ["Google Play Billing Isn't Available On This Phone", "The App Store Isn't Available On This iPhone"],
    ["App Store purchases aren't available on this phone", "App Store purchases aren't available on this iPhone"],
    ["Google Play sent an answer", "The App Store sent an answer"],
    ["in Google Play yet", "in the App Store yet"],
    ["In Google Play Yet", "In The App Store Yet"],
    ["As Soon As Google Play Confirms", "As Soon As The App Store Confirms"],
    ["Has Ended On This Google Account", "Has Ended On This Apple Account"],
    ["For This Google Account: Check The Play Store Uses The Account You Bought It With", "For This Apple Account: Check The App Store Uses The Account You Bought It With"],
    ["Couldn't Reach Google Play", "Couldn't Reach The App Store"],
    ["Google Play Didn't Confirm The Purchase", "The App Store Didn't Confirm The Purchase"],
  ];
  const iosText = (s) => { let t = String(s == null ? "" : s); for (const [a, b] of IOS_WORDS) if (t.includes(a)) t = t.split(a).join(b); return t; };
  // Manage Subscription where the plugin can't open the iPhone's own sheet: Apple's subscriptions page
  const IOS_MANAGE = "https://apps.apple.com/account/subscriptions";

  function create(opts) {
    const plugin = opts.plugin, storage = opts.storage || null;
    const ios = !!opts.ios; // StoreKit 2 (the App Store) instead of Google Play Billing, through the same plugin
    const say = ios ? iosText : (m) => m, toast0 = opts.toast || (() => {}), onChange = opts.onChange || (() => {});
    const toast = (m) => toast0(say(m));
    const plans = ios ? IOS_PLANS : PLANS;
    const now = opts.now || (() => Date.now());
    const read = () => {
      try {
        const v = JSON.parse((storage && storage.getItem(CACHE)) || "null") || {};
        const sub = v.sub && typeof v.sub === "object" ? { plan: String(v.sub.plan || ""), renews: String(v.sub.renews || ""), willCancel: v.sub.willCancel === true, grace: v.sub.grace === true, token: String(v.sub.token || "") } : null;
        return { owned: v.owned === true, sub, pending: v.pending === true, checked: Number(v.checked) || 0, ...(ios ? { asked: Number(v.asked) || 0 } : {}) };
      } catch (e) { return { owned: false, sub: null, pending: false, checked: 0, ...(ios ? { asked: 0 } : {}) }; }
    };
    // owned: lifetime; sub: the subscription giving Pro now ({plan, renews, willCancel, grace}) or null
    const st = { ...read(), prices: {}, priceErr: "", busy: false };
    const save = () => { try { if (storage) storage.setItem(CACHE, JSON.stringify({ owned: st.owned, sub: st.sub, pending: st.pending, checked: st.checked, ...(ios ? { asked: st.asked } : {}) })); } catch (e) {} };
    const active = () => st.owned || !!st.sub;
    // one billing call at a time (the plugin's product query isn't safe to run twice at once)
    let chain = Promise.resolve();
    const queue = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
    const changed = () => { save(); onChange(); };
    const ack = async (t) => {
      if (ios) { // a purchase Siphon has seen is finished with the App Store, or it is handed over again at every start
        if (!t || !t.transactionId) return true;
        try { await plugin.acknowledgePurchase({ purchaseToken: String(t.transactionId) }); return true; } catch (e) { return false; }
      }
      if (!t || t.isAcknowledged === true || !t.purchaseToken) return true;
      // Play refunds a purchase that isn't acknowledged within 3 days; a failure here is tried again on the next check
      try { await plugin.acknowledgePurchase({ purchaseToken: t.purchaseToken }); return true; } catch (e) { return false; }
    };
    const thanks = { lifetime: `⭐ ${PRO} Unlocked For Life: Thank You!`, monthly: `⭐ ${PRO} Unlocked: Thank You!`, yearly: `⭐ ${PRO} Unlocked: Thank You!` };
    const pendingMsg = `⏳ Purchase Pending: ${PRO} Unlocks As Soon As Google Play Confirms The Payment`;
    const subOf = (t) => ({ plan: planOf(t) || st.lastPlan || (st.sub && st.sub.plan) || "", renews: String(t.expirationDate || ""), willCancel: t.willCancel === true, grace: t.isInGracePeriod === true || t.subscriptionState === "inGracePeriod", token: String(t.purchaseToken || "") });

    // what the store says this account has (a check, a restore, or a purchase finishing while the app runs)
    async function apply(list, why) {
      const was = active(), wasPending = st.pending, wasSub = !!st.sub && !st.owned;
      let owned = false, sub = null, pending = false;
      for (const t of list) {
        const g = givesPro(t, ios);
        if (g === "pro") { await ack(t); if (kindOf(t) === "sub") sub = subOf(t); else owned = true; }
        else if (g === "pending") pending = true;
      }
      // iPhone: a purchase waiting for a parent isn't in the list, so it stays pending until it's bought or a day has gone by
      if (!owned && !sub && ios && st.pending && now() - (st.asked || 0) < ASK_MS) pending = true;
      st.owned = owned; st.sub = sub; st.pending = !owned && !sub && pending; st.checked = now();
      changed();
      const is = active();
      if (is && !was && why !== "restore" && (why === "buy" || why === "update" || wasPending)) toast(thanks[owned ? "lifetime" : (sub && sub.plan) || "monthly"]);
      // Pro that came from outside the app (an offer or promo code redeemed in the store, a resubscribe there) on a start or a
      // resume that the saved answer didn't have: say so, so it isn't silent (E9 #8)
      else if (is && !was && why !== "restore") toast(`⭐ ${PRO} Is On: Thank You!`);
      // Pro ended (a subscription ran out or was refunded, or a refund took the lifetime purchase back)
      // (a subscription: Google Play stops listing it on account hold too, when a renewal payment keeps failing)
      if (was && !is && why !== "buy") toast(`⚠️ ${PRO} Has Ended On This Google Account: Back To The Free Version (Nothing Is Deleted)${wasSub ? ". If A Payment Failed, Update Your Payment Method, Then Tap Restore Purchase" : ""}`);
      return is ? "owned" : st.pending ? "pending" : "none";
    }
    // ask the store what this account has (run inside the queue): the one-time product and the subscription
    async function checkNow(why) {
      if (!plugin) return { ok: false, error: say("Google Play Billing isn't available on this phone") };
      let list = [];
      try {
        if (ios) { // (one list: the lifetime purchase and the subscription, only what gives access now)
          list = ((await plugin.getPurchases({ productType: "inapp", onlyCurrentEntitlements: true })) || {}).purchases;
          if (Array.isArray(list)) list = list.filter(Boolean).map((t) => ({ ...t, entitled: true }));
        }
        else {
          const a = ((await plugin.getPurchases({ productType: "inapp" })) || {}).purchases;
          const b = ((await plugin.getPurchases({ productType: "subs" })) || {}).purchases;
          if (!Array.isArray(a) || !Array.isArray(b)) list = null; else list = a.concat(b);
        }
      } catch (e) { return { ok: false, error: msgOf(e) }; }
      if (!Array.isArray(list)) return { ok: false, error: say(`Google Play sent an answer the app can't read`) };
      return { ok: true, state: await apply(list.filter((t) => kindOf(t)), why) };
    }
    const check = (why) => queue(() => checkNow(why));
    // one purchase the store hands over while the app runs (run inside the queue)
    async function takeOne(t) {
      const g = givesPro(t, ios);
      if (g === "pro") {
        const was = active(), wasPending = st.pending; await ack(t);
        if (kindOf(t) === "sub") st.sub = subOf(t); else st.owned = true;
        st.pending = false; changed();
        if (!was && wasPending !== undefined) toast(thanks[st.owned ? "lifetime" : (st.sub && st.sub.plan) || "monthly"]);
        return "owned";
      }
      if (g === "pending") { st.pending = !active(); changed(); return "pending"; }
      return (await checkNow("update")).state;
    }
    const restoreSay = (r) => {
      if (!r.ok) toast(`⚠️ Couldn't Reach Google Play: ${r.error}. Try again when you're online.`);
      else if (r.state === "owned") toast(st.owned ? `⭐ ${PRO} Restored` : `⭐ ${PRO} Restored: Your Subscription Is Active`);
      else if (r.state === "pending") toast(pendingMsg);
      else toast(`No ${PRO} Found For This Google Account: Check The Play Store Uses The Account You Bought It With`);
      return r;
    };
    // the prices (and the trial, when this account can still have it), from the store
    function loadPrices() {
      return queue(async () => {
        // (said on the sheet, never left on "Loading prices…": a phone or build with no store billing, test1903)
        if (!plugin) { st.priceErr = say(`${ios ? "App Store purchases aren't" : "Google Play Billing isn't"} available on this phone, so ${PRO} can't be bought here.`); onChange(); return null; }
        const prices = {};
        if (ios) {
          let err = "";
          try {
            const r = await plugin.getProducts({ productIdentifiers: ORDER.map((k) => plans[k].productId), productType: "subs" });
            for (const p of ((r && r.products) || [])) {
              const plan = p && ORDER.find((k) => plans[k].productId === p.identifier);
              if (!plan || !p.priceString) continue;
              prices[plan] = { price: String(p.priceString), amount: +p.price || 0 };
              // the trial, only when Apple says this account can have it (2) and it is what the sheet says: free, 7 days
              const o = p.introductoryPrice, d = (o && o.subscriptionPeriod) || {}, days = d.unit === 0 ? d.numberOfUnits : d.unit === 1 ? 7 * d.numberOfUnits : 0;
              if (plan !== "lifetime") prices[plan].trial = p.introEligibility === 2 && !!o && o.paymentMode === 0 && days * (o.numberOfPeriods || 1) === 7;
            }
          } catch (e) { err = msgOf(e); }
          st.prices = prices;
          st.priceErr = Object.keys(prices).length ? "" : say(err) || say(`${PRO} isn't listed in Google Play yet`);
          onChange();
          return prices;
        }
        let failed = ""; // (E13 #10: offline, Play answers SERVICE_UNAVAILABLE: that isn't "not listed")
        try {
          const r1 = await plugin.getProducts({ productIdentifiers: [PRODUCT], productType: "inapp" });
          const p = ((r1 && r1.products) || []).find((x) => x && (x.identifier === PRODUCT || x.planIdentifier === PRODUCT));
          if (p && p.priceString) prices.lifetime = { price: String(p.priceString), amount: +p.price || 0 };
        } catch (e) { failed = msgOf(e); /* not listed (yet), or Play couldn't be reached */ }
        try {
          const r2 = await plugin.getProducts({ productIdentifiers: [SUB], productType: "subs" });
          for (const p of ((r2 && r2.products) || [])) {
            if (!p || !p.priceString) continue;
            const plan = ["monthly", "yearly"].find((k) => PLANS[k].planId === p.identifier);
            if (!plan) continue;
            const e = prices[plan] || (prices[plan] = { price: "", amount: 0, token: "", trial: false, trialToken: "" });
            if (!p.offerId) { e.price = String(p.priceString); e.amount = +p.price || 0; e.token = String(p.offerToken || ""); }
            else if (p.offerId === PLANS[plan].trialOffer) { e.trial = true; e.trialToken = String(p.offerToken || ""); if (!e.price) { e.price = String(p.priceString); e.amount = +p.price || 0; } }
          }
          for (const k of ["monthly", "yearly"]) if (prices[k] && !prices[k].price) delete prices[k];
        } catch (e) { failed = msgOf(e); /* not listed (yet), or Play couldn't be reached */ }
        st.prices = prices;
        st.priceErr = Object.keys(prices).length ? "" : failed && !/not found|unknown product|item_unavailable|invalid product/i.test(failed) ? "Couldn't Reach Google Play: Try Again When You're Online" : `${PRO} isn't listed in Google Play yet`;
        onChange();
        return prices;
      });
    }
    function buy(plan) {
      plan = plans[plan] ? plan : "lifetime"; // (no plan named: the one-time product, as before there were plans)
      if (st.busy) return Promise.resolve({ ok: false, state: "busy" });
      st.busy = true; onChange();
      return queue(async () => {
        try {
          if (!plugin) { toast(`⚠️ Couldn't Buy ${PRO}: Google Play Billing Isn't Available On This Phone`); return { ok: false }; }
          const P = plans[plan], pr = st.prices[plan] || {};
          if (P.type === "subs" && !pr.price) { toast(`⚠️ ${PRO} Isn't Listed In Google Play Yet: Try Again Later`); return { ok: false, state: "error" }; }
          let t;
          try {
            // acknowledged here, not by the plugin, so the app knows it happened
            t = await plugin.purchaseProduct(P.type === "subs"
              ? { productIdentifier: P.productId, ...(P.planId ? { planIdentifier: P.planId } : {}), ...(pr.trial && pr.trialToken ? { offerToken: pr.trialToken } : pr.token ? { offerToken: pr.token } : {}), productType: "subs", autoAcknowledgePurchases: false }
              : { productIdentifier: P.productId, productType: "inapp", autoAcknowledgePurchases: false });
          } catch (e) {
            if (cancelled(e)) { toast("Purchase Cancelled: Nothing Was Charged"); return { ok: false, state: "cancelled" }; }
            if (pendingErr(e)) { st.asked = now(); st.pending = !active(); changed(); toast(pendingMsg); return { ok: true, state: "pending" }; }
            if (ownedErr(e)) return restoreSay(await checkNow("restore"));
            toast(`⚠️ Couldn't Buy ${PRO}: ${msgOf(e)}`); return { ok: false, state: "error" };
          }
          if (!t || (t.productIdentifier && t.productIdentifier !== P.productId)) { toast(`⚠️ Couldn't Buy ${PRO}: Google Play Didn't Confirm The Purchase`); return { ok: false, state: "error" }; }
          st.lastPlan = plan;
          const was = active(), g = givesPro(t, ios);
          if (g === "pro") {
            await ack(t);
            if (P.type === "subs") st.sub = subOf({ ...t, planIdentifier: P.planId }); else st.owned = true;
            st.pending = false; changed();
            if (!was || plan === "lifetime") toast(thanks[plan]);
            return { ok: true, state: "owned", plan };
          }
          if (g === "pending") { st.pending = !active(); changed(); toast(pendingMsg); return { ok: true, state: "pending" }; }
          toast(`⚠️ Couldn't Buy ${PRO}: Google Play Didn't Confirm The Purchase`); return { ok: false, state: "error" };
        } finally { st.busy = false; onChange(); }
      });
    }
    const restore = async () => {
      // iPhone: ask the App Store afresh first (Apple's rule for Restore; it may ask for the Apple Account's password)
      if (ios && plugin && plugin.restorePurchases) {
        const e = await queue(() => plugin.restorePurchases().then(() => null, (x) => x || new Error("unknown error")));
        if (e) { if (cancelled(e)) toast("Restore Cancelled: Nothing Changed"); else restoreSay({ ok: false, error: msgOf(e) }); return { ok: false }; }
      }
      return restoreSay(await check("restore"));
    };
    // a pending purchase that completes, a renewal or a refund while the app is open arrives here
    let listening = false;
    async function start() {
      if (plugin && !listening && plugin.addListener) {
        listening = true;
        try {
          await plugin.addListener("transactionUpdated", (t) => {
            if (kindOf(t)) queue(() => takeOne(t)); // (a pending payment going through, a renewal; a refund or revoke asks the store again)
          });
        } catch (e) {}
      }
      return check("start");
    }
    // iPhone: StoreKit's own Redeem Code sheet, for the offer codes handed out (E9 #8). Pro then arrives as a transaction
    // update (thanked as a purchase), or on the next resume ("… Is On: Thank You!"). Nothing to do on Android: Play's codes
    // are redeemed in the Play Store app.
    const canRedeem = () => !!(ios && plugin && typeof plugin.presentOfferCodeRedeemSheet === "function");
    async function redeem() {
      if (!canRedeem()) return { ok: false };
      try { await plugin.presentOfferCodeRedeemSheet(); return { ok: true }; }
      catch (e) { if (!cancelled(e)) toast(`⚠️ Couldn't Open Redeem Code: ${msgOf(e)}`); return { ok: false }; }
    }
    return {
      PRODUCT, SUB, PLANS: plans, ORDER, state: st, check, loadPrices, loadPrice: loadPrices, buy, restore, start, redeem, get canRedeem() { return canRedeem(); },
      savings: () => savings(st.prices),
      get owned() { return active(); }, get lifetime() { return st.owned; }, get sub() { return st.sub; }, get pending() { return st.pending; },
    };
  }
  const MANAGE = (pkg) => `https://play.google.com/store/account/subscriptions?sku=${SUB}&package=${encodeURIComponent(pkg)}`;
  const api = { create, PRODUCT, SUB, PLANS, IOS_PLANS, ORDER, CACHE, givesPro, savings, MANAGE, IOS_MANAGE, IOS_WORDS, iosText, stateOf, kindOf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.IsoBilling = api;
})(typeof window !== "undefined" ? window : null);
