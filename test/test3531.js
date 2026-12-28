// test3531 (iPhone words, Leaflitter billing): the same as test3530 for isobilling.js, and both room apps' billing files
// carry the same iPhone word list (they are kept in step by hand).
const assert = require("assert");
const { scenarios, BAD } = require("./ioswords-rig.js");
const B = require("../apps/isopod/src/isobilling.js"), RB = require("../apps/reptile/www/rbilling.js");
(async () => {
  const ios = await scenarios(B, {}, true);
  for (const m of ios) assert.ok(!BAD.test(m), `iPhone: no Google / Play / Android in "${m}"`);
  const want = [
    "App Store purchases aren't available on this iPhone, so Leaflitter Pro can't be bought here.",
    "⚠️ Couldn't Buy Leaflitter Pro: The App Store Isn't Available On This iPhone",
    "Leaflitter Pro isn't listed in the App Store yet",
    "⚠️ Leaflitter Pro Isn't Listed In The App Store Yet: Try Again Later",
    "⚠️ Couldn't Buy Leaflitter Pro: The App Store Didn't Confirm The Purchase",
    "No Leaflitter Pro Found For This Apple Account: Check The App Store Uses The Account You Bought It With",
    "⏳ Purchase Pending: Leaflitter Pro Unlocks As Soon As The App Store Confirms The Payment",
    "⚠️ Leaflitter Pro Has Ended On This Apple Account: Back To The Free Version (Nothing Is Deleted)",
    "⚠️ Couldn't Reach The App Store: offline. Try again when you're online.",
  ];
  for (const w of want) assert.ok(ios.includes(w), `iPhone says: ${w}\n${ios.join("\n")}`);
  console.log(`ok - iPhone: ${ios.length} messages, none names Google Play, Play Store or Android`);
  const and = await scenarios(B, {}, false);
  for (const w of ["⚠️ Couldn't Buy Leaflitter Pro: Google Play Billing Isn't Available On This Phone", "Leaflitter Pro isn't listed in Google Play yet",
    "No Leaflitter Pro Found For This Google Account: Check The Play Store Uses The Account You Bought It With",
    "⚠️ Couldn't Buy Leaflitter Pro: Google Play Didn't Confirm The Purchase"])
    assert.ok(and.includes(w), `Android unchanged: ${w}\n${and.join("\n")}`);
  console.log("ok - Android: the Google Play words are unchanged");
  assert.deepStrictEqual(B.IOS_WORDS, RB.IOS_WORDS, "the same iPhone words in both billing files");
  for (const [, b] of B.IOS_WORDS) assert.ok(!BAD.test(b), `the iPhone side never names Google: ${b}`);
  assert.strictEqual(B.IOS_MANAGE, "https://apps.apple.com/account/subscriptions");
  console.log("ok - the two billing files share one iPhone word list; Apple's subscriptions page");
  console.log("test3531: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });
