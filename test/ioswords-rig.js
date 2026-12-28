// Shared by test3530-3531 (not a test itself): runs a billing module (rbilling.js / isobilling.js) through every message it
// can show (no plugin, nothing listed, an unconfirmed buy, a pending buy, offline, an unreadable answer, nothing to
// restore, Pro ended) and returns every toast, price error and check error, for an iPhone or an Android build.
const BAD = /Google|Play Store|\bPlay\b|Android/;
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
function plug(o = {}) {
  return {
    async getProducts() { return { products: [] }; },
    async getPurchases() { if (o.offline) throw new Error("offline"); return { purchases: o.junk ? "x" : [] }; },
    async purchaseProduct() { if (o.pending) { const e = new Error("pending"); e.code = "PURCHASE_PENDING"; throw e; } return null; },
    async acknowledgePurchase() { return {}; },
    async restorePurchases() { return {}; },
    async addListener() { return { remove() {} }; },
  };
}
async function scenarios(B, base, ios) {
  const out = [];
  const make = (plugin, storage) => B.create({ ...base, plugin, storage: storage || mem(), ios, toast: (m) => out.push(m), onChange() {} });
  // no billing on the phone
  let b = make(null);
  await b.loadPrices(); out.push(b.state.priceErr);
  await b.buy("lifetime"); await b.restore();
  const r = await b.check("start"); out.push(r.error);
  // the store answers, but nothing is listed and nothing is owned
  b = make(plug());
  await b.loadPrices(); out.push(b.state.priceErr);
  await b.buy("yearly"); await b.buy("lifetime"); await b.restore();
  // a pending payment, offline, an answer the app can't read
  b = make(plug({ pending: true })); await b.buy("lifetime");
  b = make(plug({ offline: true })); await b.restore();
  b = make(plug({ junk: true })); await b.restore(); out.push((await b.check("start")).error);
  // Pro was on, the store no longer lists it
  b = make(plug(), mem({ [B.CACHE]: JSON.stringify({ owned: true, checked: 1 }) })); await b.check("start");
  return out.filter((m) => m);
}
module.exports = { scenarios, BAD, mem };
