// Reptile app: billing behind the Pro gate (rbilling.js, Siphon's rules with Reptile ids). A store build asks the store:
// prices from it (yearly first, trial and saving shown), buy unlocks (toast), cancel says nothing was charged, restore
// finds an earlier purchase, the test switch is gone and a stored test flag doesn't count, the free limit applies until
// Pro. A test build keeps its switch and never loads billing.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const CFG = require("../apps/reptile/app.config.json");
const fakeNP = () => {
  const np = { owned: [], buys: [], acks: [], listeners: {} };
  np.getProducts = async ({ productType }) => productType === "inapp" ? { products: [{ identifier: CFG.products.lifetime, priceString: "$59.99", price: 59.99 }] }
    : { products: [{ identifier: "monthly", priceString: "$2.99", price: 2.99, offerToken: "m" }, { identifier: "yearly", priceString: "$24.99", price: 24.99, offerToken: "y" }, { identifier: "yearly", offerId: "yearly-trial", priceString: "$24.99", price: 24.99, offerToken: "yt" }] };
  np.getPurchases = async ({ productType }) => ({ purchases: np.owned.filter((p) => (productType === "subs") === (p.productIdentifier === CFG.products.sub)) });
  np.purchaseProduct = async (o) => { np.buys.push(o); if (np.cancelNext) { np.cancelNext = false; const e = new Error("User canceled"); e.code = "USER_CANCELED"; throw e; } const t = { productIdentifier: o.productIdentifier, purchaseState: "1", purchaseToken: "tok" + np.buys.length, isAcknowledged: false }; np.owned.push(t); return t; };
  np.acknowledgePurchase = async (o) => { np.acks.push(o.purchaseToken); };
  np.addListener = async (ev, fn) => { np.listeners[ev] = fn; };
  return np;
};
const storeBoot = (np) => boot({}, Date.parse("2026-12-24T15:00:00"), (w) => {
  w.Capacitor = { isNativePlatform: () => false, Plugins: { NativePurchases: np } };
  w.fetch = async (u) => (String(u).includes("build.json") ? { ok: true, json: async () => ({ number: 9, commit: "abc", store: "play" }) } : { ok: false });
});
(async () => {
  const np = fakeNP();
  const t = await storeBoot(np);
  assert.ok(t.R.billing, "billing started in a store build");
  t.R.db.settings.pro = true; assert.strictEqual(t.R.Gate.isPro(), false, "a stored test flag doesn't count in a store build");
  for (const n of ["A1", "A2", "A3", "A4", "A5"]) await t.addAnimal(n);
  assert.strictEqual(t.R.model.active.length, 5);
  await t.click('.appbar [data-act="addanimal"]'); await t.sleep(40);
  const sheet = () => t.$(".sheet").textContent;
  assert.ok(/Reptile Room Pro/.test(sheet()));
  assert.ok(/Yearly: \$24\.99 \/ Year · 7 Days Free · Save 30%/.test(sheet()), sheet());
  assert.ok(/Monthly: \$2\.99 \/ Month/.test(sheet()) && /Lifetime: \$59\.99 Once/.test(sheet()));
  assert.ok(!t.$('[data-act="protest"]'), "no test switch in a store build");
  assert.ok(/renew until cancelled/.test(sheet()));
  np.cancelNext = true; await t.click('[data-act="probuy"][data-v="yearly"]'); await t.sleep(40);
  assert.strictEqual(t.toast(), "Purchase Cancelled: Nothing Was Charged"); assert.strictEqual(t.R.Gate.isPro(), false);
  await t.click('[data-act="probuy"][data-v="yearly"]'); await t.sleep(40);
  assert.strictEqual(np.buys[1].offerToken, "yt", "the trial offer"); assert.strictEqual(np.buys[1].productIdentifier, CFG.products.sub);
  assert.strictEqual(t.toast(), "⭐ Reptile Room Pro Unlocked: Thank You!"); assert.ok(t.R.Gate.isPro());
  assert.deepStrictEqual(np.acks, ["tok2"], "acknowledged");
  assert.ok(/Is Unlocked/.test(sheet()));
  await t.click('[data-act="close"]'); await t.click('.appbar [data-act="addanimal"]'); assert.ok(t.$("#a_name"), "the sixth animal can be added");
  await t.click('[data-act="close"]');
  // another phone, same account: checked at start; Restore asks again
  const np2 = fakeNP(); np2.owned = [{ productIdentifier: CFG.products.lifetime, purchaseState: "1", purchaseToken: "L", isAcknowledged: true }];
  const t2 = await storeBoot(np2); await t2.sleep(40);
  assert.ok(t2.R.Gate.isPro(), "checked at start");
  np2.owned = []; await t2.click('[data-act="tab"][data-t="more"]'); await t2.click('[data-act="more:pro"]'); await t2.click('[data-act="prorestore"]'); await t2.sleep(50);
  assert.ok(/Reptile Room Pro Has Ended|No Reptile Room Pro Found/.test(t2.toast()), t2.toast()); assert.strictEqual(t2.R.Gate.isPro(), false);
  np2.owned = [{ productIdentifier: CFG.products.lifetime, purchaseState: "1", purchaseToken: "L", isAcknowledged: true }];
  await t2.click('[data-act="prorestore"]'); await t2.sleep(50); assert.strictEqual(t2.toast(), "⭐ Reptile Room Pro Restored");
  // a test build: no billing, the switch works
  const t3 = await boot({}, Date.parse("2026-12-24T15:00:00"), (w) => { w.fetch = async () => ({ ok: true, json: async () => ({ number: 9, commit: "abc" }) }); });
  assert.strictEqual(t3.R.billing, null);
  await t3.click('[data-act="tab"][data-t="more"]'); await t3.click('[data-act="more:pro"]'); await t3.click('[data-act="protest"]'); await t3.sleep(40);
  assert.ok(t3.R.Gate.isPro()); assert.ok(/Unlocked \(Test Build\)/.test(t3.toast()), t3.toast());
  console.log("test908 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
