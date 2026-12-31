// Siphon Pro with no store billing on the phone (test1933): with no billing plugin (a build without it, a phone without
// Google Play), the Siphon Pro sheet used to say "Getting The Prices From Google Play…" for ever: loadPrices set its error
// but never told the app. Now it says why, once, and the sheet shows it on its own (not after "isn't listed in Google Play
// yet"): "Google Play Billing isn't available on this phone, so Siphon Pro can't be bought here.", App Store words on an
// iPhone. Same wording as Corkbark's and Leaflitter's (claude/photo-safety). The rest of billing.js is unchanged.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const Billing = require("../app/www/billing.js");

(async () => {
  for (const [ios, want] of [[false, "Google Play Billing isn't available on this phone, so Siphon Pro can't be bought here."], [true, "App Store purchases aren't available on this phone, so Siphon Pro can't be bought here."]]) {
    let changes = 0;
    const b = Billing.create({ plugin: null, storage: null, ios, toast: () => {}, onChange: () => { changes++; } });
    await b.start();
    const r = await b.loadPrices(); // (what opening the Siphon Pro sheet asks)
    assert.strictEqual(r, null, "no prices");
    assert.ok(changes >= 1, `${ios ? "iPhone" : "Android"}: the app is told, so the sheet stops waiting`);
    assert.strictEqual(b.state.priceErr, want, `${ios ? "iPhone" : "Android"} wording`);
    await b.loadPrices();
    assert.strictEqual(b.state.priceErr, want, "asked again: the same");
    assert.ok(!Object.keys(b.state.prices || {}).length, "no plans to show");
  }
  // the sheet: that message on its own, and the old "isn't listed" line for a store that has no products yet
  const app = fs.readFileSync(path.join(__dirname, "..", "app", "www", "app.js"), "utf8");
  assert.ok(app.includes('st.priceErr ? (/available on this phone|Couldn\'t Reach/.test(st.priceErr) ? `⚠️ ${st.priceErr}` : `⚠️ Siphon Pro isn\'t listed in Google Play yet.'), "the note shows the reason alone");
  console.log("test1933 ok: no store billing: the Siphon Pro sheet says so instead of waiting for prices");
})().catch((e) => { console.error(e); process.exit(1); });
