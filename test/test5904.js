// More → Pro shows what was bought (s-fishroom: More → "Siphon Pro: Unlocked" showed only a thank-you line: no plan, no
// renewal date, no way to Lifetime, no Manage Subscription). In all three apps a subscriber now sees the plan and its
// renewal (or end) date when the store gives one, "Upgrade To Lifetime", and "Manage Subscription" opening the store's
// own subscription page; a Lifetime owner sees "Your Plan: Lifetime" and neither button. Prices and what Pro holds are unchanged.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const iso = require("./iso-boot.js");
const Billing = require("../app/www/billing.js");
const IsoBilling = require("../apps/isopod/src/isobilling.js");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const PLAY = { number: 8, commit: "abcdef1", date: "2026-12-24", store: "play", proForAll: false };
(async () => {
  // ---- Siphon: More → Siphon Pro ----
  const siphon = async (cache) => boot({ pro: true, extra: ["app/www/billing.js"], before: (w) => { w.localStorage.setItem(Billing.CACHE, JSON.stringify(cache)); w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => PLAY }; throw new Error("x"); }; } });
  const h = await siphon({ owned: false, sub: { plan: "monthly", renews: "2027-02-04T18:30:00Z", willCancel: false, grace: false, token: "" }, pending: false, checked: 1 });
  await tick(200);
  const vis = (id) => !h.$(id).classList.contains("hidden");
  assert.strictEqual(h.$("proplanline").textContent, "Your Plan: Monthly. Renews on February 4, 2027.", h.$("proplanline").textContent);
  assert.ok(vis("proplanline") && vis("proupgrade") && vis("promanage2"), "plan, Upgrade To Lifetime and Manage Subscription");
  assert.ok(/Upgrade To Lifetime$/.test(h.sq(h.$("proupgrade").textContent)), h.$("proupgrade").textContent);
  let opened = ""; h.w.__openUrl = (u) => { opened = u; };
  h.$("promanage2").click(); await tick(60);
  assert.strictEqual(opened, "https://play.google.com/store/account/subscriptions?sku=siphon_pro_sub&package=app.siphon.tanks", opened);
  await tick(600);
  h.$("proupgrade").click(); await tick(120);
  assert.ok(!h.$("prosheet").classList.contains("hidden"), "Upgrade opens the Pro sheet");
  assert.ok(h.$("plan_yearly").classList.contains("hidden") && h.$("plan_monthly").classList.contains("hidden"), "a subscriber is offered only Lifetime");
  // cancelled: the end date
  const h2 = await siphon({ owned: false, sub: { plan: "yearly", renews: "2027-03-01T00:00:00Z", willCancel: true, grace: false, token: "" }, pending: false, checked: 1 });
  await tick(200);
  assert.ok(/^Your Plan: Yearly\. Ends on (February 28|March 1), 2027: it won't renew\.$/.test(h2.$("proplanline").textContent), h2.$("proplanline").textContent);
  // Lifetime: the plan, no Upgrade, no Manage
  const h3 = await siphon({ owned: true, sub: null, pending: false, checked: 1 });
  await tick(200);
  assert.strictEqual(h3.$("proplanline").textContent, "Your Plan: Lifetime. Yours to keep, no renewal.");
  assert.ok(h3.$("proupgrade").classList.contains("hidden") && h3.$("promanage2").classList.contains("hidden"));
  // no date from the store (Android's purchase has none): nothing made up
  const h4 = await siphon({ owned: false, sub: { plan: "yearly", renews: "", willCancel: false, grace: false, token: "" }, pending: false, checked: 1 });
  await tick(200);
  assert.strictEqual(h4.$("proplanline").textContent, "Your Plan: Yearly. Renews automatically until you cancel in Google Play.");
  console.log("ok - Siphon: plan, renewal date, Upgrade To Lifetime, Manage Subscription");

  // ---- Leaflitter: the Pro sheet ----
  const store = (purchases) => ({ async getProducts(o) { return { products: o.productType === "subs" ? [{ identifier: "isopod_pro_sub", planIdentifier: "monthly", priceString: "$2.99", price: 2.99 }, { identifier: "isopod_pro_sub", planIdentifier: "yearly", priceString: "$19.99", price: 19.99 }] : [{ identifier: "isopod_pro", priceString: "$44.99", price: 44.99 }] }; },
    async getPurchases(o) { return { purchases: purchases.filter((p) => p.productType === o.productType) }; }, async addListener() { return { remove() {} }; }, async acknowledgePurchase() {}, async purchaseProduct() { throw new Error("cancelled"); } });
  const SUBP = { productIdentifier: "isopod_pro_sub", planIdentifier: "monthly", productType: "subs", purchaseToken: "t1", transactionId: "t1", purchaseState: "1", isAcknowledged: true, expirationDate: "2027-02-04T18:30:00Z" };
  const l = await iso.boot({ test: false, proOnSale: true, store: store([SUBP]), build: { store: "play", proForAll: false }, ls: { [IsoBilling.CACHE]: JSON.stringify({ owned: false, sub: { plan: "monthly", renews: "2027-02-04T18:30:00Z", willCancel: false, grace: false, token: "t1" }, pending: false, checked: 1 }) } });
  await tick(300);
  await l.tab("more"); await l.click('[data-app="pro"]', 300);
  const body = () => l.w.document.getElementById("sheetbody");
  const lp = body() && body().querySelector("#proplan");
  assert.ok(lp && lp.textContent === "Your Plan: Monthly. Renews on February 4, 2027.", lp ? lp.textContent : body() && body().textContent);
  const up = body().querySelector("#pupgrade");
  assert.ok(up && /Upgrade To Lifetime/.test(up.textContent) && /\$44\.99 Once/.test(up.textContent) && up.dataset.buy === "lifetime", up && up.textContent);
  let lu = ""; l.w.__openUrl = (u) => { lu = u; };
  body().querySelector("#pmanage").click(); await tick(60);
  assert.strictEqual(lu, IsoBilling.MANAGE("app.onemoretank.isopods"));
  assert.ok(/package=app\.onemoretank\.isopods/.test(lu) && /sku=isopod_pro_sub/.test(lu), lu);
  console.log("ok - Leaflitter: plan, renewal date, Upgrade To Lifetime, Manage Subscription");

  // ---- Corkbark: the Pro sheet ----
  const { boot: cork, sleep } = require("./reptile-app-rig.js");
  const c = await cork({ "reptileroom/pro.store": JSON.stringify({ owned: false, sub: { plan: "yearly", renews: "2027-12-01T12:00:00Z", willCancel: false, grace: false, token: "" }, checked: 1 }) },
    Date.parse("2026-12-24T15:00:00"), (w) => {
      const build = { number: 9, commit: "abcdef1234", date: "2026-12-25", store: "play", proForAll: false };
      w.fetch = async (u) => (/build\.json/.test(String(u)) ? { ok: true, json: async () => build } : { ok: false });
      w.Capacitor = { getPlatform: () => "android", isNativePlatform: () => false, Plugins: {} };
    });
  assert.ok(c.R.billing, "billing");
  c.R.billing.state.prices = { lifetime: { price: "$39.99", amount: 39.99 } };
  await c.click('[data-act="tab"][data-t="more"]'); await c.click('[data-act="more:pro"]'); await sleep(60);
  const cp = c.$(".sheet #proplan");
  assert.ok(cp && cp.textContent === "Your Plan: Yearly. Renews on December 1, 2027.", cp ? cp.textContent : c.$(".sheet").textContent);
  const cu = c.$('.sheet [data-act="probuy"][data-v="lifetime"]');
  assert.ok(cu && /Upgrade To Lifetime: \$39\.99/.test(cu.textContent), c.$(".sheet").textContent);
  assert.ok(c.$('.sheet [data-act="promanage"]'), "Manage Subscription");
  await c.click('.sheet [data-act="promanage"]');
  assert.ok(/^https:\/\/play\.google\.com\/store\/account\/subscriptions\?sku=.+&package=/.test(c.w.__lastOpen), c.w.__lastOpen);
  console.log("ok - Corkbark: plan, renewal date, Upgrade To Lifetime, Manage Subscription");
  console.log("test5904 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
