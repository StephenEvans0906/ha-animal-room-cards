// test3673: scripts/roomapp-ios/submit.js against a pretend App Store Connect, for the first release (version 1.0; later
// versions with What's New and screenshots are test5411). The dry run only reads; --apply answers
// export compliance, puts the newest 5000+ build on version 1.0 (never an older GitHub build), sends the three Pro
// products and submits; it stops if a product isn't ready; Siphon and requests off the list are refused.
const assert = require("assert");
const S = require("../scripts/roomapp-ios/submit.js");

function fake({ productState = "READY_TO_SUBMIT" } = {}) {
  const calls = [];
  const ok = (data) => ({ ok: true, status: 200, json: async () => ({ data }) });
  async function fetch(url, opt) {
    const method = (opt && opt.method) || "GET", p = url.replace("https://api.appstoreconnect.apple.com/", ""), bare = p.split("?")[0];
    calls.push(method + " " + bare + (opt && opt.body ? " " + opt.body : ""));
    if (bare === "v1/apps/6853262620") return ok({ id: "6853262620", attributes: { bundleId: "app.onemoretank.reptiles" } });
    if (bare.endsWith("/appStoreVersions")) return ok([{ id: "v1", attributes: { versionString: "1.0", appStoreState: "PREPARE_FOR_SUBMISSION" } }]);
    if (bare === "v1/builds") return ok([{ id: "b-gh", attributes: { version: "6004", uploadedDate: "2026-12-29T00:00", usesNonExemptEncryption: null } }, { id: "b-old", attributes: { version: "12", uploadedDate: "2026-12-20T00:00" } }]);
    if (method === "GET" && bare.endsWith("/build")) return { ok: false, status: 404, json: async () => ({}) };
    if (bare.endsWith("/inAppPurchasesV2")) return ok([{ id: "i1", attributes: { productId: "reptile_pro", state: productState } }]);
    if (bare.endsWith("/subscriptionGroups")) return ok([{ id: "g1" }]);
    if (bare.endsWith("/subscriptions")) return ok([{ id: "s1", attributes: { productId: "reptile_pro_yearly", state: "READY_TO_SUBMIT" } }, { id: "s2", attributes: { productId: "reptile_pro_monthly", state: "READY_TO_SUBMIT" } }]);
    if (bare.endsWith("/reviewSubmissions") && method === "GET") return ok([]);
    if (method === "POST") return { ok: true, status: 201, json: async () => ({ data: { id: "rs1" } }) };
    if (method === "PATCH") return ok({});
    return { ok: false, status: 404, json: async () => ({}) };
  }
  return { calls, fetch };
}

(async () => {
  let F = fake();
  await S.run({ app: "corkbark", version: "1.0", fetch: F.fetch, token: () => "t", log: () => {} });
  assert.ok(F.calls.every((c) => c.startsWith("GET ")), "the dry run only reads");

  F = fake();
  await S.run({ app: "corkbark", version: "1.0", apply: true, fetch: F.fetch, token: () => "t", log: () => {} });
  const w = F.calls.filter((c) => !c.startsWith("GET "));
  assert.ok(w.some((c) => c.startsWith("PATCH v1/builds/b-gh") && c.includes('"usesNonExemptEncryption":false')), "export compliance answered");
  assert.ok(w.some((c) => c.startsWith("PATCH v1/appStoreVersions/v1/relationships/build") && c.includes('"id":"b-gh"')), "the 5000+ build goes on 1.0");
  assert.ok(!w.some((c) => c.includes("b-old")), "never the old build");
  assert.strictEqual(w.filter((c) => /POST v1\/(inAppPurchaseSubmissions|subscriptionSubmissions)/.test(c)).length, 3, "the three products go along");
  assert.ok(w.some((c) => c.startsWith("POST v1/reviewSubmissionItems")) && w.some((c) => c.startsWith("PATCH v1/reviewSubmissions/rs1") && c.includes('"submitted":true')), "submitted");

  F = fake({ productState: "MISSING_METADATA" });
  await assert.rejects(S.run({ app: "corkbark", version: "1.0", apply: true, fetch: F.fetch, token: () => "t", log: () => {} }), /not ready/);
  assert.ok(!F.calls.some((c) => c.startsWith("POST v1/reviewSubmissions")), "nothing submitted when a product isn't ready");

  const api = S.client({ fetch: F.fetch, token: () => "t", appId: "6853262620" });
  await assert.rejects(api.call("GET", "v1/apps/6851736963/appStoreVersions"), /another app/);
  await assert.rejects(api.call("GET", "v1/builds?filter[app]=6851736963"), /another app/);
  await assert.rejects(api.call("PATCH", "v1/builds/x", { data: { attributes: { expired: true } } }), /only export compliance/);
  await assert.rejects(api.call("DELETE", "v1/appStoreVersions/v1"), /isn't one of/);
  await assert.rejects(S.run({ app: "siphon", fetch: F.fetch, token: () => "t", log: () => {} }), /corkbark or leaflitter/);
  console.log("ok test3673");
})().catch((e) => { console.error(e); process.exit(1); });
