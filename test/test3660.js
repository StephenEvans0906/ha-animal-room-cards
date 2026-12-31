// test3660: listing.js reads both App Store kits (store/ios-corkbark and store/ios-leaflitter listing.md, the one source of
// truth) into every field it uploads, and each fits Apple's limits: name and subtitle 30, promotional text 170, keywords 100
// (commas, no spaces), description and review notes 4000, https links, categories, content rights, automatic release, the App
// Review contact without a phone number, and an answer for each age rating question (all None / No). A field over its limit
// is caught before anything is sent.
const assert = require("assert"), fs = require("fs"), path = require("path");
const L = require("../scripts/roomapp-ios/listing.js");
const ROOT = path.join(__dirname, "..");
const len = (s) => [...s].length;
for (const app of ["corkbark", "leaflitter"]) {
  const md = fs.readFileSync(path.join(ROOT, L.APPS[app].dir, "listing.md"), "utf8"), x = L.parse(md);
  assert.deepStrictEqual(L.problems(x), [], app + ": fits Apple's limits");
  assert.ok(x.name.startsWith(L.APPS[app].label + ": ") && len(x.name) <= 30 && len(x.subtitle) <= 30, app + ": name and subtitle");
  assert.ok(len(x.promotionalText) <= 170 && len(x.keywords) <= 100 && !/\s/.test(x.keywords), app + ": promotional text and keywords");
  assert.ok(len(x.description) <= 4000 && len(x.description) > 1500 && x.description.startsWith(L.APPS[app].label + " keeps"), app + ": the description block, whole");
  assert.ok(!x.description.includes("```") && !x.review.notes.includes("```") && len(x.review.notes) <= 4000 && /Restore Purchase/.test(x.review.notes), app + ": review notes block");
  assert.strictEqual(x.version, "1.0");
  assert.strictEqual(x.primaryCategory, "LIFESTYLE"); assert.strictEqual(x.secondaryCategory, "UTILITIES");
  assert.strictEqual(x.contentRights, "DOES_NOT_USE_THIRD_PARTY_CONTENT");
  assert.strictEqual(x.releaseType, "AFTER_APPROVAL"); // (automatic release: Stephen, Dec 31 2026)
  assert.strictEqual(x.copyright, "2026 Stephen Evans");
  for (const k of ["supportUrl", "marketingUrl", "privacyPolicyUrl"]) assert.ok(/^https:\/\/stephenevans0906\.github\.io\/ha-animal-room-cards\/\S+$/.test(x[k]) && md.includes(x[k]), `${app}: ${k} from the kit`);
  assert.ok(x.supportUrl.includes("/" + app + "/help/") && x.marketingUrl.endsWith("/" + app + "/"), app + ": the app's own pages");
  assert.deepStrictEqual(x.review, { contactFirstName: "Stephen", contactLastName: "Evans", contactEmail: "siphon.app.help@gmail.com", demoAccountRequired: false, notes: x.review.notes }, app + ": App Review contact, no phone");
  assert.ok(!("contactPhone" in x.review), app + ": the phone number is never made up");
  assert.strictEqual(Object.keys(x.age).length, 23, app + ": every age rating question answered");
  for (const [k, v] of Object.entries(x.age)) assert.ok(v === "NONE" || v === false, `${app}: ${k} is None / No`);
  // the same text as the kit, not a copy kept in the script
  const script = fs.readFileSync(path.join(ROOT, "scripts/roomapp-ios/listing.js"), "utf8");
  assert.ok(!script.includes(x.subtitle) && !script.includes(x.keywords.slice(0, 30)), app + ": the text lives only in listing.md");
  // over a limit: caught before anything is sent
  const long = L.parse(md.replace(/(\*\*Subtitle \(30\):\*\* )(.+?)( \(\d+\))$/m, "$1$2 And Much More Besides$3"));
  assert.ok(L.problems(long).some((p) => /^subtitle/.test(p)), app + ": a long subtitle is caught");
  assert.throws(() => L.parse(md.replace(/(Mature or suggestive themes: )\*\*None\*\*/, "$1**Infrequent**")), /only None or No/, app + ": another age answer is left for a person");
}
console.log("ok test3660");
