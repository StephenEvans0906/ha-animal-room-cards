// App Store review proofing (test700, docs/launch/review-risk.md): what App Review reads against what the iPhone build does.
//  1. the subscription words on an iPhone: price per period, renewal, Apple Account, 24 hours, where to cancel, no Google
//  2. every iPhone word swap in ios.js still finds its Android text (a changed sentence would show Google Play on an iPhone)
//  3. the Pro sheet has Terms Of Use, Privacy Policy and Restore Purchase, and no price written into the page
//  4. store/ios/listing.md says only what is true: widget names, guide sizes, notification actions, prices, links, notes
//  5. the Terms page covers the App Store (cancel path, Apple's standard license); the Privacy page has On An iPhone
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const IOS = require("../app/www/ios.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

const app = read("app/www/app.js"), html = read("app/www/index.html"), listing = read("store/ios/listing.md");

// 1. the disclosure under Buy, as app.js writes it, then as an iPhone shows it
{
  const m = /const base = `\$\{p\.price\} per \$\{per\}\. ([^`]+)`;/.exec(app);
  assert.ok(m, "app.js still builds the subscription words in one place");
  for (const [price, per] of [["$4.99", "month"], ["$39.99", "year"]]) {
    const t = IOS.text(`${price} per ${per}. ${m[1]}`);
    assert.ok(t.startsWith(`${price} per ${per}.`), t);
    assert.ok(/Renews automatically until you cancel/.test(t), t);
    assert.ok(/charged to your Apple Account/.test(t), "who charges: " + t);
    assert.ok(/at least 24 hours before it renews/.test(t), "when to cancel: " + t);
    assert.ok(/Settings › your name › Subscriptions/.test(t), "where to cancel: " + t);
    assert.ok(!/Google|Android|Play/.test(t), "no other store on an iPhone: " + t);
  }
  assert.ok(/Free for 7 days, then \$\{p\.price\} per year unless you cancel before the trial ends/.test(app), "the trial says how long and what it costs after");
}

// 2. each swap's Android text is still somewhere in the app's own code
{
  const src = ["app/www/app.js", "app/www/billing.js", "app/www/problems.js", "app/www/index.html", "app/www/importer.js", "app/www/drivebackup.js",
    "cards/animal-room-cards.js", "cards/shared.js", "cards/applayout.js", "cards/journal.js", "cards/share-card.js"].map(read).join("\n");
  for (const [from, to] of IOS.RULES) {
    assert.ok(src.includes(from), `ios.js swaps a text the app no longer has: "${from}"`);
    assert.ok(!/Google|Android/.test(to), `the iPhone words name another platform: "${to}"`);
  }
}

// 3. the Pro sheet's fixed parts
{
  const sheet = html.slice(html.indexOf('<div id="prosheet"'), html.indexOf('<div id="tips"'));
  for (const id of ["proterms", "proprivacy", "prorestore", "prodisclose", "plan_yearly_price", "plan_monthly_price", "plan_lifetime_price"]) assert.ok(sheet.includes(`id="${id}"`), id);
  assert.ok(/>Terms Of Use</.test(sheet) && />Privacy Policy</.test(sheet) && />Restore Purchase</.test(sheet));
  assert.ok(!/\$\d/.test(sheet), "prices only come from the store");
  assert.ok(!/class="[^"]*\bhidden\b[^"]*"[^>]*id="proterms"|id="proterms"[^>]*class="[^"]*hidden/.test(sheet) && !/<div class="prolinks small hidden/.test(sheet), "Terms and Privacy are always on the sheet");
  // Restore Purchase on an iPhone build: shown whenever Pro is sold and not owned for life
  assert.ok(app.includes('$("prorestore").classList.toggle("hidden", !play || life);'));
  const url = (k) => (new RegExp(`const ${k} = "([^"]+)"`).exec(app) || [])[1];
  assert.ok(listing.includes(url("TERMS_URL")) && listing.includes(url("PRIVACY_URL")), "the listing links the same Terms and Privacy pages as the app");
  assert.ok(fs.existsSync(path.join(__dirname, "..", "site/terms.html")) && fs.existsSync(path.join(__dirname, "..", "site/privacy.html")));
}

// 4. the listing's claims
{
  const desc = listing.slice(listing.indexOf("## Description"), listing.indexOf("## App Review Information"));
  const widgets = read("app/ios/App/Widgets/SiphonWidgets.swift"), names = new Set([...widgets.matchAll(/configurationDisplayName\("([^"]+)"\)/g)].map((x) => x[1]));
  const w = /• (.+) widgets\n/.exec(desc); assert.ok(w, "the widget line");
  for (const n of w[1].replace(" and ", ", ").split(", ")) assert.ok(names.has(n), `no iPhone widget is called "${n}" (${[...names].join(", ")})`);
  global.window = global; require("../app/www/species-data.js"); require("../app/www/plant-data.js");
  assert.ok(desc.includes(`guide to ${global.SPECIES_DATA.length} fish`), "species count");
  assert.ok(desc.includes(`Plant Guide to ${global.PLANT_DATA.length} aquarium plants`), "plant count");
  const notes = read("app/ios/App/App/SiphonNotifications.swift");
  for (const a of ["Log It", "In 2 Hours", "Tomorrow"]) assert.ok(desc.includes(a) && notes.includes(`"${a}"`), a);
  assert.ok(/iOS 17/.test(desc), "widget logging names its iOS version");
  const setup = read("docs/launch/ios-setup.md");
  for (const p of ["$4.99", "$39.99", "$99.99"]) assert.ok(desc.includes(p) && setup.includes(p), p);
  assert.ok(/7-day free trial/.test(desc) && /7-day Free introductory offer/.test(setup));
  assert.ok(/at least 24 hours before the end of the current period/.test(desc), "auto-renew terms in the description");
  assert.ok(!/Cloud Backup|Google|Android|Home Assistant|beta|TestFlight/i.test(desc.replace(/iCloud Backup/g, "")), "nothing the iPhone build doesn't have");
  const review = listing.slice(listing.indexOf("## App Review Information"));
  assert.ok(review.includes("Explore With A Sample Tank") && read("cards/animal-room-cards.js").includes('id="sampletank">🔍 Explore With A Sample Tank<'), "the sample-tank button the notes point to");
  assert.ok(/More > Siphon Pro/.test(review) && app.includes('class="morepro" data-more="pro"'), "More > Siphon Pro exists");
}

// 5. the Terms and Privacy pages
{
  const t = read("site/terms.html"), p = read("site/privacy.html");
  assert.ok(/on iPhone, Settings → your name → Subscriptions/.test(t), "cancel on an iPhone");
  assert.ok(t.includes("https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"), "Apple's standard license");
  assert.ok(/iCloud Backup/.test(t), "the iPhone's backup is named");
  assert.ok(/<h2[^>]*>On An iPhone<\/h2>|On An iPhone/.test(p) && /not part of the iPhone app/.test(p));
  for (const s of [t, p]) assert.ok(!/Fish Tank Log for Android\./.test(s), "footer names both phones");
}

console.log("test700 passed");
