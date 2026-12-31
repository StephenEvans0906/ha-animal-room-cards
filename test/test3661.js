// test3661: the dry run (no --apply) against a pretend App Store Connect: it only reads (GET), says which app, version and
// language it looked at, and prints each field it would change, old → new (long text as its length and start), the
// categories and the age rating, then the steps left for a person (the review phone number among them). Once the
// listing matches, it says Nothing to change.
process.env.REVIEW_PHONE = "+1 555 010 0000"; // a test number: the real one is the APP_REVIEW_PHONE secret
const assert = require("assert");
const L = require("../scripts/roomapp-ios/listing.js"), M = require("./asc-mock.js");
(async () => {
  const S = M.state(), api = M.mock(S), out = [];
  const root = M.store("corkbark");
  await L.run({ app: "corkbark", fetch: api.fetch, token: () => "t", log: (s) => out.push(s), root });
  const text = out.join("\n");
  const desc = L.parse(require("fs").readFileSync(require("path").join(root, "store/ios-corkbark/listing.md"), "utf8")).description; // (its length follows the listing: the guide count in it changed Dec 29)
  assert.ok(desc.length > 3000 && desc.length <= 4000, `description within Apple's 4000 (${desc.length})`);
  assert.ok(api.calls.every((c) => c.method === "GET"), "a dry run only reads: " + api.calls.filter((c) => c.method !== "GET").map((c) => c.method + " " + c.path));
  assert.ok(api.calls[0].path === "apps/6853262620", "it checks the app first");
  assert.ok(text.startsWith("Corkbark (6853262620, app.onemoretank.reptiles), version 1.0, en-US: dry run, nothing is changed"), text.split("\n")[0]);
  for (const line of [
    'App Information › name: "Corkbark" → "Corkbark: Reptile Keeper"',
    'App Information › subtitle: (empty) → "Feeding, Shed And Weight Log"',
    'App Information › primaryCategory: (empty) → "LIFESTYLE"',
    'App Information › secondaryCategory: (empty) → "UTILITIES"',
    'App › contentRightsDeclaration: (empty) → "DOES_NOT_USE_THIRD_PARTY_CONTENT"',
    'Age Rating › violenceRealistic: (empty) → "NONE"',
    "Age Rating › unrestrictedWebAccess: (empty) → false",
    'Version 1.0 › copyright: (empty) → "2026 Stephen Evans"',
    'Version 1.0 › releaseType: "MANUAL" → "AFTER_APPROVAL"',
    'Version 1.0 › keywords: (empty) → 99 characters, "snake,gecko',
    `Version 1.0 › description: (empty) → ${desc.length} characters, "Corkbark keeps your whole collection`,
    'App Review › contactEmail: (empty) → "siphon.app.help@gmail.com"',
    "App Review › demoAccountRequired: (empty) → false",
  ]) assert.ok(text.includes("  " + line), "the diff shows: " + line + "\n" + text);
  assert.ok(!/whatsNew/.test(text), "no What's New for a first version");
  assert.ok(/Run again with --apply/.test(text) && /By hand in App Store Connect: App Privacy/.test(text) && text.includes('App Review › contactPhone: (empty) → "(from the APP_REVIEW_PHONE secret)"') && !text.includes("555 010") && /App Privacy/.test(text), "says what's left");
  assert.ok(!/Screenshots/.test(text.split("By hand")[0].replace(/Already right.*$/m, "")), "no screenshots in the repo, so none would change");
  // a listing that already matches
  S.infoLocs[0].attributes = { locale: "en-US", name: "Corkbark: Reptile Keeper", subtitle: "Feeding, Shed And Weight Log", privacyPolicyUrl: "https://stephenevans0906.github.io/ha-animal-room-cards/reptile-privacy.html" };
  const x = L.parse(require("fs").readFileSync(require("path").join(root, "store/ios-corkbark/listing.md"), "utf8"));
  S.app.attributes.contentRightsDeclaration = x.contentRights;
  S.infos[0].relationships = { primaryCategory: { data: { type: "appCategories", id: "LIFESTYLE" } }, secondaryCategory: { data: { type: "appCategories", id: "UTILITIES" } } };
  Object.assign(S.age.attributes, x.age);
  Object.assign(S.versions[0].attributes, { copyright: x.copyright, releaseType: "AFTER_APPROVAL" });
  Object.assign(S.verLocs[0].attributes, { description: x.description, keywords: x.keywords, promotionalText: x.promotionalText, supportUrl: x.supportUrl, marketingUrl: x.marketingUrl });
  S.review = { type: "appStoreReviewDetails", id: "rd-9", attributes: { ...x.review, contactPhone: "+1 555 0100" } };
  const out2 = []; api.calls.length = 0;
  await L.run({ app: "corkbark", fetch: api.fetch, token: () => "t", log: (s) => out2.push(s), root });
  assert.ok(out2.includes("Nothing to change."), out2.join("\n"));
  assert.ok(!/phone number/.test(out2.join("\n")), "a phone already there isn't asked for again");
  // Leaflitter: its own app and words
  const S2 = M.state("6853262657", "app.onemoretank.isopods"), api2 = M.mock(S2), out3 = [];
  await L.run({ app: "leaflitter", fetch: api2.fetch, token: () => "t", log: (s) => out3.push(s), root: M.store("leaflitter") });
  assert.ok(out3[0].startsWith("Leaflitter (6853262657, app.onemoretank.isopods)") && out3.join("\n").includes('→ "Springtail And Colony Tracker"'), out3.join("\n"));
  console.log("ok test3661");
})().catch((e) => { console.error(e); process.exit(1); });
