// A pretend Google Play for Corkbark (Capacitor.Plugins.NativePurchases, @capgo/native-purchases' shape as rbilling.js
// reads it). State lives in `store` so a test can let a subscription lapse between cold starts. Nothing leaves jsdom.
function playMock(store) {
  store.purchases = store.purchases || []; // [{ productIdentifier, planIdentifier, purchaseState, purchaseToken, isAcknowledged }]
  store.calls = store.calls || [];
  return {
    getPurchases: async ({ productType }) => { store.calls.push("getPurchases:" + productType); return { purchases: store.purchases.filter((p) => (productType === "subs") === (p.productIdentifier === "reptile_pro_sub")) }; },
    getProducts: async ({ productIdentifiers, productType }) => {
      store.calls.push("getProducts:" + productType);
      if (productType === "inapp") return { products: [{ identifier: "reptile_pro", price: 69.99, priceString: "$69.99" }] };
      return { products: [{ identifier: "monthly", price: 3.99, priceString: "$3.99", offerToken: "m" }, { identifier: "yearly", price: 29.99, priceString: "$29.99", offerToken: "y" }, { identifier: "yearly", offerId: "yearly-trial", price: 29.99, priceString: "$29.99", offerToken: "yt" }] };
    },
    purchaseProduct: async (o) => {
      store.calls.push("purchase:" + JSON.stringify(o));
      const sub = o.productType === "subs" || /sub/.test(o.productIdentifier);
      const t = { productIdentifier: sub ? "reptile_pro_sub" : "reptile_pro", planIdentifier: o.planIdentifier || "", purchaseState: "1", purchaseToken: "tok-" + store.purchases.length, transactionId: "t" + store.purchases.length, isAcknowledged: false };
      store.purchases.push(t); return t;
    },
    acknowledgePurchase: async () => ({}),
    restorePurchases: async () => ({}),
    addListener: async () => ({ remove() {} }),
  };
}
const PLAY = { number: "9", store: "play", proForAll: false };
const setupWith = (store, more) => (w) => { w.Capacitor = w.Capacitor || {}; w.Capacitor.Plugins = Object.assign(w.Capacitor.Plugins || {}, { NativePurchases: playMock(store) }); if (more) more(w); };
module.exports = { playMock, PLAY, setupWith };
