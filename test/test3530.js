// test3530 (iPhone words, Corkbark billing): App Review turns down an iPhone app that names Google Play. Every message
// rbilling.js can show (toasts, the Pro sheet's price error, a check's error) says the App Store / Apple Account on an
// iPhone build (create({ ios: true })), and Android's words stay exactly as before. Shared scenarios: test/ioswords-rig.js.
const assert = require("assert");
const { scenarios, BAD } = require("./ioswords-rig.js");
const B = require("../apps/reptile/www/rbilling.js");
(async () => {
  const ios = await scenarios(B, { name: "Corkbark Pro", freeName: "Corkbark Free" }, true);
  for (const m of ios) assert.ok(!BAD.test(m), `iPhone: no Google / Play / Android in "${m}"`);
  const want = [
    "App Store purchases aren't available on this iPhone, so Corkbark Pro can't be bought here.",
    "⚠️ Couldn't Buy Corkbark Pro: The App Store Isn't Available On This iPhone",
    "⚠️ Couldn't Reach The App Store: The App Store isn't available on this iPhone. Try again when you're online.",
    "Corkbark Pro isn't listed in the App Store yet",
    "⚠️ Corkbark Pro Isn't Listed In The App Store Yet: Try Again Later",
    "⚠️ Couldn't Buy Corkbark Pro: The App Store Didn't Confirm The Purchase",
    "No Corkbark Pro Found For This Apple Account: Check The App Store Uses The Account You Bought It With",
    "⏳ Purchase Pending: Corkbark Pro Unlocks As Soon As The App Store Confirms The Payment",
    "⚠️ Corkbark Pro Has Ended On This Apple Account: Back To Corkbark Free (Nothing Is Deleted)",
    "⚠️ Couldn't Reach The App Store: offline. Try again when you're online.",
  ];
  for (const w of want) assert.ok(ios.includes(w), `iPhone says: ${w}\n${ios.join("\n")}`);
  console.log(`ok - iPhone: ${ios.length} messages, none names Google Play, Play Store or Android`);
  const and = await scenarios(B, { name: "Corkbark Pro", freeName: "Corkbark Free" }, false);
  for (const w of ["⚠️ Couldn't Buy Corkbark Pro: Google Play Billing Isn't Available On This Phone", "Corkbark Pro isn't listed in Google Play yet",
    "No Corkbark Pro Found For This Google Account: Check The Play Store Uses The Account You Bought It With",
    "⏳ Purchase Pending: Corkbark Pro Unlocks As Soon As Google Play Confirms The Payment", "⚠️ Couldn't Buy Corkbark Pro: Google Play Didn't Confirm The Purchase"])
    assert.ok(and.includes(w), `Android unchanged: ${w}\n${and.join("\n")}`);
  console.log("ok - Android: the Google Play words are unchanged");
  assert.strictEqual(B.IOS_MANAGE, "https://apps.apple.com/account/subscriptions");
  assert.ok(/^https:\/\/play\.google\.com\/store\/account\/subscriptions\?/.test(B.MANAGE("app.onemoretank.reptiles")));
  console.log("ok - Manage Subscription: Apple's page on iPhone, Google Play's on Android");
  console.log("test3530: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });
