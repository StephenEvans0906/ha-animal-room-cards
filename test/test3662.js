// test3662: --apply --text-only against a pretend App Store Connect writes the listing in this order, each request once and
// only with the fields that differ: the app's Content Rights, App Information's categories, its English name, subtitle and
// privacy link, the age rating, version 1.0's copyright and manual release, its English description, keywords, promotional
// text and links, then App Review's contact and notes (created, since none was there; never a phone number). Every request
// is one of the listing's own (no submission, build, price or purchase). Run again, it has nothing to change.
process.env.REVIEW_PHONE = "+1 555 010 0000"; // a test number: the real one is the APP_REVIEW_PHONE secret
const assert = require("assert");
const L = require("../scripts/roomapp-ios/listing.js"), M = require("./asc-mock.js");
(async () => {
  const S = M.state(), api = M.mock(S), out = [], root = M.store("corkbark", { "6.9": [["1-a.png", 1320, 2868]] });
  await L.run({ app: "corkbark", apply: true, only: "text", fetch: api.fetch, token: () => "t", log: (s) => out.push(s), root });
  const writes = api.calls.filter((c) => c.method !== "GET");
  assert.deepStrictEqual(writes.map((c) => c.method + " " + c.path), [
    "PATCH apps/6853262620", "PATCH appInfos/info-1", "PATCH appInfoLocalizations/il-1", "PATCH ageRatingDeclarations/age-1",
    "PATCH appStoreVersions/v-1", "PATCH appStoreVersionLocalizations/vl-1", "POST appStoreReviewDetails",
  ], "the order of the writes");
  assert.ok(api.calls.every((c) => c.path && !/Submission|builds|price|inAppPurchase|subscription|appScreenshot/i.test(c.path)), "text only: nothing else, no screenshots");
  const body = (p) => writes.find((c) => c.path === p).body.data;
  assert.deepStrictEqual(body("apps/6853262620").attributes, { contentRightsDeclaration: "DOES_NOT_USE_THIRD_PARTY_CONTENT" });
  assert.deepStrictEqual(body("appInfos/info-1").relationships, { primaryCategory: { data: { type: "appCategories", id: "LIFESTYLE" } }, secondaryCategory: { data: { type: "appCategories", id: "UTILITIES" } } });
  assert.deepStrictEqual(Object.keys(body("appInfoLocalizations/il-1").attributes), ["name", "subtitle", "privacyPolicyUrl"], "only what differs ... and name differs");
  assert.strictEqual(body("appInfoLocalizations/il-1").attributes.name, "Corkbark: Reptile Keeper");
  assert.strictEqual(Object.keys(body("ageRatingDeclarations/age-1").attributes).length, 23);
  assert.ok(!("kidsAgeBand" in body("ageRatingDeclarations/age-1").attributes), "questions the kit doesn't answer are left alone");
  assert.deepStrictEqual(body("appStoreVersions/v-1").attributes, { copyright: "2026 Stephen Evans", releaseType: "AFTER_APPROVAL" });
  const vl = body("appStoreVersionLocalizations/vl-1").attributes;
  assert.deepStrictEqual(Object.keys(vl).sort(), ["description", "keywords", "marketingUrl", "promotionalText", "supportUrl"]);
  assert.ok(vl.description.startsWith("Corkbark keeps") && vl.description.endsWith("Siphon for fish keepers."));
  const rd = writes[6].body.data;
  assert.deepStrictEqual(rd.relationships, { appStoreVersion: { data: { type: "appStoreVersions", id: "v-1" } } });
  assert.ok(rd.attributes.contactPhone === process.env.REVIEW_PHONE && rd.attributes.contactEmail === "siphon.app.help@gmail.com" && rd.attributes.demoAccountRequired === false);
  assert.ok(out.some((l) => l === "Done. Nothing was submitted for review."), out.join("\n"));
  assert.ok(!out.some((l) => /phone number/.test(l)) && !out.join("\n").includes("555 010"), "the phone comes from the secret and is never printed");
  // a second run: everything matches, and the review detail is now edited in place, not made twice
  api.calls.length = 0; S.versions[0].attributes.copyright = "2025 Someone";
  const out2 = [];
  await L.run({ app: "corkbark", apply: true, only: "text", fetch: api.fetch, token: () => "t", log: (s) => out2.push(s), root });
  assert.deepStrictEqual(api.calls.filter((c) => c.method !== "GET").map((c) => c.method + " " + c.path + " " + Object.keys(c.body.data.attributes)), ["PATCH appStoreVersions/v-1 copyright"], "only the one field that drifted");
  console.log("ok test3662");
})().catch((e) => { console.error(e); process.exit(1); });
