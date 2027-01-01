// test6801 (E13 #10, E9 #8, E9 #4), all three apps' billing:
// - offline, Google Play's getProducts throws (SERVICE_UNAVAILABLE): the Pro sheet says "Couldn't Reach Google Play: Try
//   Again When You're Online", not "isn't listed in Google Play yet" (an empty list still says not listed);
// - Pro that turns up on a start or resume the saved answer didn't have (an offer / promo code redeemed in the store, a
//   resubscribe there) says "⭐ <Pro> Is On: Thank You!" once; a restore and an already-known Pro stay quiet;
// - iPhone: Redeem A Code opens StoreKit's offer code sheet (presentOfferCodeRedeemSheet); Android has none;
// - Corkbark's and Leaflitter's Pro sheets carry the Privacy Policy link (and Apple's Terms Of Use on iPhone), the trial's
//   "then $X per year", and Apple's "charged to your Apple Account" line, as Siphon's.
const assert = require("assert"), fs = require("fs"), path = require("path");
const { mem } = require("./ioswords-rig.js");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const APPS = [["Siphon", require("../app/www/billing.js"), "Siphon Pro"], ["Corkbark", require("../apps/reptile/www/rbilling.js"), "Corkbark Pro"], ["Leaflitter", require("../apps/isopod/src/isobilling.js"), "Leaflitter Pro"]];
const plug = (o = {}) => ({
  async getProducts() { if (o.offline) { const e = new Error("Billing service unavailable on device."); e.code = "SERVICE_UNAVAILABLE"; throw e; } return { products: [] }; },
  async getPurchases(q) { return { purchases: o.owned && (!q || q.productType === "inapp") ? [o.owned] : [] }; },
  async acknowledgePurchase() { return {}; }, async restorePurchases() { return {}; }, async addListener() { return { remove() {} }; },
  ...(o.redeem ? { async presentOfferCodeRedeemSheet() { o.redeemed = (o.redeemed || 0) + 1; } } : {}),
});
(async () => {
  for (const [app, B, name] of APPS) {
    const out = [];
    const make = (plugin, storage, ios = false) => B.create({ name, freeName: app + " Free", plugin, storage: storage || mem(), ios, toast: (m) => out.push(m), onChange() {} });
    let b = make(plug({ offline: true }));
    await b.loadPrices();
    assert.strictEqual(b.state.priceErr, "Couldn't Reach Google Play: Try Again When You're Online", app + ": offline");
    b = make(plug());
    await b.loadPrices();
    assert.ok(/isn't listed in Google Play yet/.test(b.state.priceErr), app + ": nothing listed still says so: " + b.state.priceErr);

    // Pro from outside the app
    const life = { productIdentifier: B.PRODUCT || (B.PLANS && B.PLANS.lifetime && B.PLANS.lifetime.productId), purchaseState: "1", isAcknowledged: true, purchaseToken: "t1" };
    for (const why of ["start", "resume"]) {
      out.length = 0;
      b = make(plug({ owned: life }));
      await b.check(why);
      assert.ok(b.owned, app + ": Pro is on");
      assert.deepStrictEqual(out, [`⭐ ${name} Is On: Thank You!`], `${app} ${why}: one word that Pro arrived`);
      out.length = 0; await b.check(why);
      assert.deepStrictEqual(out, [], app + ": once only");
    }
    out.length = 0; b = make(plug({ owned: life })); await b.restore();
    assert.ok(!out.some((m) => /Is On: Thank You/.test(m)), app + ": a restore says its own words");

    // Redeem A Code: iPhone only, and only when the plugin has the sheet
    const o = { redeem: true };
    b = make(plug(o), null, true);
    assert.strictEqual(b.canRedeem, true, app + ": iPhone can redeem");
    assert.deepStrictEqual(await b.redeem(), { ok: true }); assert.strictEqual(o.redeemed, 1, app + ": StoreKit's sheet opened");
    assert.strictEqual(make(plug({ redeem: true })).canRedeem, false, app + ": not on Android");
    assert.strictEqual(make(plug(), null, true).canRedeem, false, app + ": not without the plugin's sheet");
  }
  // the sheets
  const sip = read("app/www/index.html"), sipjs = read("app/www/app.js");
  assert.ok(/id="proredeem">Redeem A Code</.test(sip) && /billing\.canRedeem/.test(sipjs) && /billing\.redeem\(\)/.test(sipjs), "Siphon: Redeem A Code");
  const cork = read("apps/reptile/www/rapp.js");
  assert.ok(/data-act="proredeem">Redeem A Code/.test(cork) && /case "proredeem": if \(billing\) billing\.redeem\(\)/.test(cork), "Corkbark: Redeem A Code");
  assert.ok(/data-act="proprivacy">Privacy Policy/.test(cork) && /data-act="proterms">Terms Of Use/.test(cork) && /reptile-privacy\.html/.test(cork) && /stdeula/.test(cork), "Corkbark: Terms and Privacy links");
  assert.ok(/Payment is charged to your Apple Account/.test(cork) && /Free for 7 days, then \$\{esc\(pr\.yearly\.price\)\} per year unless you cancel before the trial ends/.test(cork), "Corkbark: Siphon's subscription words");
  assert.ok(/Cancel anytime in Google Play: Subscriptions/.test(cork), "Corkbark Android: no Apple 24-hour rule");
  const leaf = read("apps/isopod/src/isoapp.js");
  assert.ok(/id="predeem">Redeem A Code/.test(leaf) && /id="pprivacy">Privacy Policy/.test(leaf) && /id="pterms">Terms Of Use/.test(leaf) && /isopod\/privacy\.html/.test(leaf), "Leaflitter: links and Redeem A Code");
  assert.ok(/Payment is charged to your Apple Account/.test(leaf) && /Free for 7 days, then \$\{esc\(pr\.yearly\.price\)\} per year/.test(leaf), "Leaflitter: Siphon's subscription words");
  assert.ok(/"Not Loaded"/.test(leaf), "Leaflitter offline: a plan isn't 'Not Listed Yet'");
  console.log("ok test6801");
})().catch((e) => { console.error(e); process.exit(1); });
