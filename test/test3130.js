// Store updates and What's New (app/www/appupdate.js): the pure rules.
//   cmp: numeric, part by part (1.0.10 > 1.0.9, 1.0 == 1.0.0); decide: banner / block / none (a test build, a missing
//   entry, an iOS app with no App Store id, no file: none); pickNotes: newest notes newer than the last version seen and
//   no newer than the running one (skipped versions show the newest); allNotes: newest first.
const assert = require("assert");
const AU = require("../app/www/appupdate.js");

assert.strictEqual(AU.cmp("1.0.10", "1.0.9"), 1, "1.0.10 is newer than 1.0.9");
assert.strictEqual(AU.cmp("1.0.9", "1.0.10"), -1);
assert.strictEqual(AU.cmp("1.0", "1.0.0"), 0, "1.0 is 1.0.0");
assert.strictEqual(AU.cmp("2", "1.9.9"), 1);
assert.strictEqual(AU.cmp("", "1.0"), null, "a blank version compares as nothing");
assert.strictEqual(AU.cmp("1.0-beta", "1.0"), null);

const file = {
  siphon: { play: { latest: "1.0.10", min: "1.0.5", url: "https://play.google.com/store/apps/details?id=app.siphon.tanks" }, ios: { latest: "1.0.1", min: "1.0", id: "6851736963" }, reason: "A fix for saving." },
  corkbark: { play: { latest: "", min: "" }, ios: { latest: "1.1", min: "", id: "" } },
};
const d = (o) => AU.decide({ file, app: "siphon", store: "play", version: "1.0.9", ids: { package: "app.siphon.tanks" }, ...o });
assert.deepStrictEqual(d({}), { kind: "banner", latest: "1.0.10", url: "https://play.google.com/store/apps/details?id=app.siphon.tanks" }, "older than latest: a banner to Google Play");
assert.strictEqual(d({ version: "1.0.10" }).kind, "none", "up to date: nothing");
assert.strictEqual(d({ version: "1.0.11" }).kind, "none", "newer than the file (a store still rolling out): nothing");
assert.strictEqual(d({ dismissed: "1.0.10" }).kind, "none", "dismissed for that version: nothing");
assert.strictEqual(d({ dismissed: "1.0.8" }).kind, "banner", "dismissed for an older version: a newer one is told");
const b = d({ version: "1.0.4" });
assert.strictEqual(b.kind, "block", "below min: blocked"); assert.strictEqual(b.reason, "A fix for saving."); assert.strictEqual(b.min, "1.0.5");
assert.strictEqual(d({ version: "1.0.4", dismissed: "1.0.10" }).kind, "block", "a dismissed banner never hides Update Required");
assert.strictEqual(d({ store: null }).kind, "none", "a test build (sideloaded) is never told or blocked");
assert.strictEqual(d({ store: null, version: "0.1" }).kind, "none", "a test build is never blocked, even an old one");
assert.strictEqual(d({ file: null }).kind, "none", "no file (offline): nothing");
assert.strictEqual(d({ file: [] }).kind, "none", "a file that isn't an object: nothing");
assert.strictEqual(d({ app: "leaflitter" }).kind, "none", "no entry for the app: nothing");
assert.strictEqual(d({ version: "" }).kind, "none", "no version known: nothing");
const ios = d({ store: "ios", version: "1.0" });
assert.deepStrictEqual(ios, { kind: "banner", latest: "1.0.1", url: "https://apps.apple.com/app/id6851736963" }, "iOS: the App Store page from the id");
assert.strictEqual(AU.decide({ file, app: "corkbark", store: "ios", version: "1.0" }).kind, "none", "an iOS app with no App Store id: no banner");
assert.strictEqual(AU.decide({ file, app: "corkbark", store: "play", version: "1.0", ids: { package: "app.onemoretank.reptiles" } }).kind, "none", "blank latest and min: nothing");
assert.strictEqual(AU.decide({ file: { siphon: { play: { latest: "1.0.10", min: "1.0.5" } } }, app: "siphon", store: "play", version: "1.0.9", ids: { package: "app.siphon.tanks" } }).url, "https://play.google.com/store/apps/details?id=app.siphon.tanks", "no url in the file: the build's own package");
assert.strictEqual(AU.decide({ file: { siphon: { play: { latest: "1.0.10", url: "javascript:alert(1)" } } }, app: "siphon", store: "play", version: "1.0.9" }).kind, "none", "only an https url is opened");

// notes
const notes = { notes: [
  { play: "1.0.9", ios: "1.0.1", lines: ["Nine a", "Nine b", "Nine c", "Nine d"] },
  { play: "1.0.12", ios: "1.0.3", lines: ["Twelve"] },
  { play: "1.0.11", lines: [] },
  { version: "1.0.10", lines: ["Ten"] },
] };
assert.deepStrictEqual(AU.pickNotes(notes, "play", "1.0.9", "1.0.8"), { version: "1.0.9", lines: ["Nine a", "Nine b", "Nine c"] }, "the version's notes, at most 3 lines");
assert.strictEqual(AU.pickNotes(notes, "play", "1.0.9", "1.0.9"), null, "already seen: nothing");
assert.deepStrictEqual(AU.pickNotes(notes, "play", "1.0.13", "1.0.8").version, "1.0.12", "skipped versions: only the newest notes");
assert.deepStrictEqual(AU.pickNotes(notes, "play", "1.0.11", "1.0.8").version, "1.0.10", "a version with no lines is passed over");
assert.strictEqual(AU.pickNotes(notes, "play", "1.0.8", "1.0.7"), null, "no notes for this version or older: nothing");
assert.deepStrictEqual(AU.pickNotes(notes, "ios", "1.0.1", "1.0").version, "1.0.1", "iOS reads its own version");
assert.deepStrictEqual(AU.allNotes(notes, "play").map((n) => n.version), ["1.0.12", "1.0.10", "1.0.9"], "the list: newest first, empty ones left out");
console.log("test3130 ok");
