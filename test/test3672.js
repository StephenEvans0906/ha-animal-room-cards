// test3672: scripts/roomapp-ios/products.js against a pretend App Store Connect. The dry run only reads (GET) and lists
// every Pro product step for Corkbark (Free US-only app price, lifetime, group, yearly with the free week, monthly, review
// screenshots, grace period); --apply makes them with the prices and ids from store/ios-corkbark/listing.md; a second run
// finds them all and makes nothing; requests for Siphon or anything off the list are refused.
const assert = require("assert");
const P = require("../scripts/roomapp-ios/products.js");

function fakeApple() {
  const S = { subPrices: {}, iaps: [], groups: [], subs: [], gl: [], loc: {}, prices: {}, avail: {}, offers: {}, shots: {}, appPrice: null, appAvail: null, grace: { id: "gp-1", attributes: { optIn: false } } };
  const calls = []; let n = 0;
  const ok = (data, extra) => ({ ok: true, status: 200, json: async () => ({ data, ...(extra || {}) }) });
  const nf = () => ({ ok: false, status: 404, json: async () => ({ errors: [{ code: "NOT_FOUND", title: "x" }] }) });
  const points = (price) => [{ id: "pp-low", attributes: { customerPrice: "1.99" } }, { id: "pp-" + price, attributes: { customerPrice: price } }];
  async function fetch(url, opt) {
    const method = (opt && opt.method) || "GET", p = url.replace("https://api.appstoreconnect.apple.com/", ""), bare = p.split("?")[0];
    if (/^https:\/\/upload/.test(url)) { calls.push("UPLOAD"); return { ok: true, status: 200 }; }
    calls.push(method + " " + bare);
    const body = opt && opt.body ? JSON.parse(opt.body) : null, id = () => "id-" + ++n;
    let m;
    if (bare === "v1/apps/6853262620") return ok({ id: "6853262620", attributes: { bundleId: "app.onemoretank.reptiles" } });
    if (bare.endsWith("/appPriceSchedule")) return ok(S.appPrice || { id: "sched-empty", type: "appPriceSchedules" }); // Apple: an empty schedule for a new app
    if (/^v1\/appPriceSchedules\/[^/]+\/manualPrices$/.test(bare)) return ok(S.appPrice ? [{ id: "ap-1", type: "appPrices" }] : []);
    if (bare.endsWith("/appAvailabilityV2")) return S.appAvail ? ok(S.appAvail) : nf();
    if ((m = /^v1\/subscriptionPricePoints\/([^/]+)\/equalizations$/.exec(bare))) return ok([{ id: "eq-CAN", relationships: { territory: { data: { type: "territories", id: "CAN" } } } }, { id: "eq-LKA", relationships: { territory: { data: { type: "territories", id: "LKA" } } } }]);
    if (bare === "v1/territories") return ok([{ id: "CAN" }, { id: "USA" }, { id: "LKA" }]);
    if (bare.endsWith("/appPricePoints")) return ok([{ id: "app-free", attributes: { customerPrice: "0.0" } }]);
    if (bare === "v1/apps/6853262620/inAppPurchasesV2") return ok(S.iaps);
    if (bare === "v1/apps/6853262620/subscriptionGroups") return ok(S.groups);
    if (bare === "v1/apps/6853262620/subscriptionGracePeriod") return ok(S.grace);
    if ((m = /^v2\/inAppPurchases\/([\w-]+)\/pricePoints$/.exec(bare))) return ok(points("69.99"));
    if ((m = /^v1\/subscriptions\/([\w-]+)\/pricePoints$/.exec(bare))) return ok(points(S.subs.find((s) => s.id === m[1]).attributes.productId.endsWith("yearly") ? "29.99" : "3.99"));
    if ((m = /\/([\w-]+)\/(inAppPurchaseLocalizations|subscriptionLocalizations|subscriptionGroupLocalizations)$/.exec(bare))) return ok(S.loc[m[1]] || []);
    if ((m = /\/([\w-]+)\/(iapPriceSchedule)$/.exec(bare))) return S.prices[m[1]] ? ok(S.prices[m[1]]) : nf();
    if ((m = /\/([\w-]+)\/prices$/.exec(bare))) return ok((S.subPrices[m[1]] || []).map((x) => ({ id: x.id, relationships: { territory: { data: { type: "territories", id: x.t } } } })));
    if ((m = /\/([\w-]+)\/(inAppPurchaseAvailability|subscriptionAvailability)$/.exec(bare))) return S.avail[m[1]] ? ok(S.avail[m[1]]) : nf();
    if ((m = /\/([\w-]+)\/introductoryOffers$/.exec(bare))) return ok(S.offers[m[1]] || []);
    if ((m = /\/([\w-]+)\/appStoreReviewScreenshot$/.exec(bare))) return S.shots[m[1]] ? ok(S.shots[m[1]]) : nf();
    if ((m = /^v1\/subscriptionGroups\/([\w-]+)\/subscriptions$/.exec(bare))) return ok(S.subs);
    if (method === "POST") {
      const t = body.data.type, r = body.data.relationships || {}, owner = (o) => (r[o] && r[o].data.id);
      const made = { id: id(), type: t, attributes: { ...(body.data.attributes || {}) } };
      if (t === "inAppPurchases") S.iaps.push(made);
      else if (t === "subscriptionGroups") S.groups.push(made);
      else if (t === "subscriptions") S.subs.push(made);
      else if (/Localizations$/.test(t)) { const o = owner("inAppPurchaseV2") || owner("subscription") || owner("subscriptionGroup"); (S.loc[o] = S.loc[o] || []).push(made); }
      else if (t === "inAppPurchasePriceSchedules") S.prices[owner("inAppPurchase")] = { ...made, pp: body.included[0].relationships.inAppPurchasePricePoint.data.id };
      else if (t === "subscriptionPrices") { const o = owner("subscription"); (S.subPrices[o] = S.subPrices[o] || []).push({ id: made.id, t: r.territory.data.id, pp: r.subscriptionPricePoint.data.id }); }
      else if (/Availabilities$/.test(t) && t !== "appAvailabilities") S.avail[owner("inAppPurchase") || owner("subscription")] = made;
      else if (t === "subscriptionIntroductoryOffers") S.offers[owner("subscription")] = [made];
      else if (t === "appPriceSchedules") S.appPrice = { ...made, pp: body.included[0].relationships.appPricePoint.data.id };
      else if (t === "appAvailabilities") S.appAvail = { ...made, on: body.included.filter((x) => x.attributes.available).map((x) => x.relationships.territory.data.id), all: body.included.length };
      else if (/ReviewScreenshots$/.test(t)) { made.attributes.uploadOperations = [{ url: "https://upload.example/x", method: "PUT", offset: 0, length: 10, requestHeaders: [] }]; S.shots[owner("inAppPurchaseV2") || owner("subscription")] = { ...made, attributes: { assetDeliveryState: { state: "UPLOAD_COMPLETE" } } }; }
      return { ok: true, status: 201, json: async () => ({ data: made }) };
    }
    if (method === "PATCH") { if (body.data.type === "subscriptionGracePeriods") S.grace = { id: "gp-1", attributes: body.data.attributes }; return ok(body.data); }
    return nf();
  }
  return { S, calls, fetch };
}

(async () => {
  const quiet = [];
  // dry run: reads only
  let A = fakeApple();
  let r = await P.run({ app: "corkbark", fetch: A.fetch, token: () => "t", log: (l) => quiet.push(l) });
  assert.ok(A.calls.every((c) => c.startsWith("GET ")), "the dry run only reads: " + A.calls.filter((c) => !c.startsWith("GET ")));
  for (const w of ["app price Free", "United States only", "non-consumable reptile_pro", 'subscription group "Corkbark Pro"', "subscription reptile_pro_yearly", "subscription reptile_pro_monthly", "billing grace period"])
    assert.ok(r.todo.some((t) => t.includes(w)), "the dry run lists: " + w + "\n" + r.todo.join("\n"));
  assert.ok(quiet.some((l) => /Run again with --apply/.test(l)));

  // apply: makes everything with the kit's prices
  A = fakeApple();
  r = await P.run({ app: "corkbark", apply: true, fetch: A.fetch, token: () => "t", log: () => {} });
  const S = A.S, sub = (id) => S.subs.find((s) => s.attributes.productId === id);
  assert.strictEqual(S.iaps.length, 1); assert.deepStrictEqual([S.iaps[0].attributes.productId, S.iaps[0].attributes.inAppPurchaseType, S.iaps[0].attributes.familySharable], ["reptile_pro", "NON_CONSUMABLE", false]);
  assert.strictEqual(S.prices[S.iaps[0].id].pp, "pp-69.99", "lifetime $69.99");
  assert.strictEqual(S.groups[0].attributes.referenceName, "Corkbark Pro");
  assert.deepStrictEqual([sub("reptile_pro_yearly").attributes.subscriptionPeriod, sub("reptile_pro_yearly").attributes.groupLevel], ["ONE_YEAR", 1]);
  assert.deepStrictEqual([sub("reptile_pro_monthly").attributes.subscriptionPeriod, sub("reptile_pro_monthly").attributes.groupLevel], ["ONE_MONTH", 2]);
  const usp = (id) => S.subPrices[sub(id).id].find((x) => x.t === "USA").pp;
  assert.strictEqual(usp("reptile_pro_yearly"), "pp-29.99"); assert.strictEqual(usp("reptile_pro_monthly"), "pp-3.99");
  assert.deepStrictEqual(S.subPrices[sub("reptile_pro_yearly").id].map((x) => x.t).sort(), ["CAN", "LKA", "USA"], "Apple's equivalents in every other territory");
  assert.deepStrictEqual(S.offers[sub("reptile_pro_yearly").id][0].attributes.offerMode, "FREE_TRIAL"); assert.ok(!S.offers[sub("reptile_pro_monthly").id], "the free week is on Yearly only");
  assert.strictEqual(S.loc[sub("reptile_pro_yearly").id][0].attributes.description, "Unlimited active animals, billed yearly");
  assert.strictEqual(S.appPrice.pp, "app-free"); assert.deepStrictEqual([S.appAvail.on, S.appAvail.all], [["USA"], 3], "every territory listed, only the US on");
  assert.strictEqual(Object.keys(S.shots).length, 3, "a review screenshot on each of the 3 products"); assert.strictEqual(A.calls.filter((c) => c === "UPLOAD").length, 3);
  assert.deepStrictEqual(S.grace.attributes, { optIn: true, sandboxOptIn: true, duration: "SIXTEEN_DAYS", renewalType: "ALL_RENEWALS" });
  // again: nothing left to make
  const before = A.calls.length;
  r = await P.run({ app: "corkbark", apply: true, fetch: A.fetch, token: () => "t", log: () => {} });
  assert.deepStrictEqual(r.todo, [], "a second run makes nothing");
  assert.ok(A.calls.slice(before).every((c) => c.startsWith("GET ")), "and only reads");

  // refused: another app (Siphon) and anything off the list
  const api = P.client({ fetch: A.fetch, token: () => "t", appId: "6853262620" });
  await assert.rejects(api.call("GET", "v1/apps/6851736963/inAppPurchasesV2"), /another app/);
  await assert.rejects(api.call("DELETE", "v2/inAppPurchases/id-1"), /isn't one of/);
  await assert.rejects(api.call("POST", "v1/reviewSubmissions", {}), /isn't one of/);
  await assert.rejects(P.run({ app: "siphon", fetch: A.fetch, token: () => "t", log: () => {} }), /corkbark or leaflitter/);
  console.log("ok test3672");
})().catch((e) => { console.error(e); process.exit(1); });
