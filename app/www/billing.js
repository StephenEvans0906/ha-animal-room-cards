// Siphon Pro through Google Play Billing (Play builds only; test builds and "Pro for everyone" builds never load it).
// One non-consumable one-time product, `siphon_pro`. The plugin (@capgo/native-purchases) talks straight to the Google
// Play Billing Library on the phone: no server, no account, nothing sent anywhere but Google Play.
// Source of truth: Play's owned purchases, asked on start and on resume. The last answer is kept in localStorage so Pro
// works offline; a failed ask (offline, Play busy) keeps the last answer. There's no server-side check (there's no server):
// a rooted phone could fake the cached flag. Accepted for a one-time hobby-app unlock.
(function (root) {
  const PRODUCT = "siphon_pro";
  const CACHE = "fishroom/pro.play";
  const msgOf = (e) => String((e && (e.message || e.errorMessage)) || e || "unknown error");
  const codeOf = (e) => String((e && (e.code || (e.data && e.data.code))) || "");
  const cancelled = (e) => codeOf(e) === "USER_CANCELED" || /cancel/i.test(msgOf(e));
  const pendingErr = (e) => codeOf(e) === "PURCHASE_PENDING" || /pending/i.test(msgOf(e));
  const ownedErr = (e) => codeOf(e) === "ITEM_ALREADY_OWNED" || /already owned/i.test(msgOf(e));
  // Android: "1" purchased, "0" pending. A purchase without the field (older plugin builds) came back from a finished buy.
  // iPhone (StoreKit 2): no such field, a refunded or revoked purchase carries its revocationDate and counts as not owned.
  const stateOf = (t) => (t && t.revocationDate ? "revoked" : t && t.purchaseState != null ? String(t.purchaseState) : "1");
  const ASK_MS = 24 * 3600000; // iPhone: Ask To Buy waits at most a day for a parent's answer

  function create(opts) {
    const plugin = opts.plugin, storage = opts.storage || null;
    const toast = opts.toast || (() => {}), onChange = opts.onChange || (() => {});
    const ios = !!opts.ios; // StoreKit 2 (the App Store) instead of Google Play Billing, through the same plugin
    const read = () => { try { const v = JSON.parse((storage && storage.getItem(CACHE)) || "null") || {}; return { owned: v.owned === true, pending: v.pending === true, checked: Number(v.checked) || 0, ...(ios ? { asked: Number(v.asked) || 0 } : {}) }; } catch (e) { return { owned: false, pending: false, checked: 0 }; } };
    const st = { ...read(), price: "", priceErr: "", busy: false };
    const save = () => { try { if (storage) storage.setItem(CACHE, JSON.stringify({ owned: st.owned, pending: st.pending, checked: st.checked, ...(ios ? { asked: st.asked } : {}) })); } catch (e) {} };
    // one billing call at a time (the plugin's product query isn't safe to run twice at once)
    let chain = Promise.resolve();
    const queue = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
    const set = (owned, pending) => { st.owned = owned; st.pending = !owned && pending; save(); onChange(); };
    const ack = async (t) => {
      if (ios) { // a purchase Siphon has seen is finished with the App Store, or it is handed over again at every start
        if (!t || !t.transactionId) return true;
        try { await plugin.acknowledgePurchase({ purchaseToken: String(t.transactionId) }); return true; } catch (e) { return false; }
      }
      if (!t || t.isAcknowledged === true || !t.purchaseToken) return true;
      // Play refunds a purchase that isn't acknowledged within 3 days; a failure here is tried again on the next check
      try { await plugin.acknowledgePurchase({ purchaseToken: t.purchaseToken }); return true; } catch (e) { return false; }
    };
    const unlocked = () => toast("⭐ Siphon Pro unlocked — thank you!");
    const pendingMsg = "⏳ Purchase Pending: Siphon Pro Unlocks As Soon As Google Play Confirms The Payment";

    // a purchase Play reports (a check, a restore, or a pending one completing while the app runs)
    async function take(t, why) {
      if (stateOf(t) === "1") {
        const was = st.owned, wasPending = st.pending;
        await ack(t);
        set(true, false);
        if (!was && why !== "restore" && (why === "buy" || why === "update" || wasPending)) unlocked();
        return "owned";
      }
      if (stateOf(t) === "0") { set(false, true); return "pending"; }
      return "none";
    }
    // ask Play what this Google account owns (run inside the queue)
    async function checkNow(why) {
      if (!plugin) return { ok: false, error: "Google Play Billing isn't available on this phone" };
      let list;
      try { list = ((await plugin.getPurchases({ productType: "inapp", ...(ios ? { onlyCurrentEntitlements: true } : {}) })) || {}).purchases; } catch (e) { return { ok: false, error: msgOf(e) }; }
      if (!Array.isArray(list)) return { ok: false, error: "Google Play sent an answer Siphon can't read" };
      st.checked = Date.now();
      const mine = list.filter((t) => t && t.productIdentifier === PRODUCT);
      const t = mine.find((x) => stateOf(x) === "1") || mine.find((x) => stateOf(x) === "0");
      if (t) return { ok: true, state: await take(t, why) };
      const was = st.owned;
      // iPhone: a purchase waiting for a parent isn't in the list, so it stays pending until it's bought or a day has gone by
      if (ios && st.pending && !was && Date.now() - st.asked < ASK_MS) { save(); return { ok: true, state: "pending" }; }
      set(false, false);
      // refunded or revoked: say so once
      if (was) toast("⚠️ Siphon Pro Isn't On This Google Account Any More (Refunded Or Removed): Back To Siphon Free");
      return { ok: true, state: "none" };
    }
    const check = (why) => queue(() => checkNow(why));
    const restoreSay = (r) => {
      if (!r.ok) toast(`⚠️ Couldn't Reach Google Play: ${r.error}. Try again when you're online.`);
      else if (r.state === "owned") toast("⭐ Siphon Pro Restored");
      else if (r.state === "pending") toast(pendingMsg);
      else toast("No Siphon Pro Purchase Found For This Google Account: Check The Play Store Uses The Account You Bought It With");
      return r;
    };
    function loadPrice() {
      return queue(async () => {
        if (!plugin) { st.priceErr = "Google Play Billing isn't available on this phone"; return null; }
        try {
          const r = await plugin.getProducts({ productIdentifiers: [PRODUCT], productType: "inapp" });
          const p = ((r && r.products) || []).find((x) => x && (x.identifier === PRODUCT || x.planIdentifier === PRODUCT)) || ((r && r.products) || [])[0];
          if (!p || !p.priceString) throw new Error("Siphon Pro isn't listed in Google Play yet");
          st.price = String(p.priceString); st.priceErr = "";
          return st.price;
        } catch (e) { st.priceErr = msgOf(e); return null; }
      });
    }
    function buy() {
      if (st.busy) return Promise.resolve({ ok: false, state: "busy" });
      st.busy = true; onChange();
      return queue(async () => {
        try {
          if (!plugin) { toast("⚠️ Couldn't Buy Siphon Pro: Google Play Billing Isn't Available On This Phone"); return { ok: false }; }
          let t;
          try {
            // acknowledged here, not by the plugin, so the app knows it happened
            t = await plugin.purchaseProduct({ productIdentifier: PRODUCT, productType: "inapp", autoAcknowledgePurchases: false });
          } catch (e) {
            if (cancelled(e)) { toast("Purchase Cancelled: Nothing Was Charged"); return { ok: false, state: "cancelled" }; }
            if (pendingErr(e)) { st.asked = Date.now(); set(false, true); toast(pendingMsg); return { ok: true, state: "pending" }; }
            if (ownedErr(e)) return restoreSay(await checkNow("restore"));
            toast(`⚠️ Couldn't Buy Siphon Pro: ${msgOf(e)}`); return { ok: false, state: "error" };
          }
          if (!t || (t.productIdentifier && t.productIdentifier !== PRODUCT)) { toast("⚠️ Couldn't Buy Siphon Pro: Google Play Didn't Confirm The Purchase"); return { ok: false, state: "error" }; }
          const s = await take(t, "buy");
          if (s === "pending") toast(pendingMsg);
          return { ok: true, state: s };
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
    // a pending purchase that completes while the app is open arrives here
    let listening = false;
    async function start() {
      if (plugin && !listening && plugin.addListener) {
        listening = true;
        try { await plugin.addListener("transactionUpdated", (t) => { if (t && t.productIdentifier === PRODUCT) queue(() => (stateOf(t) === "revoked" ? checkNow("update") : take(t, "update"))); }); } catch (e) {}
      }
      return check("start");
    }
    return { PRODUCT, state: st, check, loadPrice, buy, restore, start, get owned() { return st.owned; }, get pending() { return st.pending; } };
  }
  const api = { create, PRODUCT, CACHE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.SiphonBilling = api;
})(typeof window !== "undefined" ? window : null);
