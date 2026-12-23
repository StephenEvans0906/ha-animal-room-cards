// test171: the pages the app and the store listing link to keep working at the same addresses.
// - site/app/index.html (Home Assistant reads it during sign-in: client_id page) is published byte for byte, with both
//   redirect_uri links, and the site build doesn't touch it.
// - site/privacy.html keeps every line of the policy word for word (test/fixtures/privacy-policy-items.txt: the 9 points
//   from before the website redesign, plus the Cloud Backup point and three small amendments so no line is untrue with Cloud Backup on, and the Report A Problem point, Dec 23) and the
//   contact address. A wording change to the policy must update the fixture on purpose.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { JSDOM } = require("jsdom");
const { build } = require("../scripts/site-build.js");
const HAAuth = require("../app/www/haauth.js");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// ---- sign-in page ----
const signin = read("site/app/index.html");
assert.ok(signin.includes(`<link rel="redirect_uri" href="${HAAuth.REDIRECT_URI}">`), "sign-in page lists the app's redirect");
assert.ok(signin.includes('<link rel="redirect_uri" href="io.github.stephenevans0906.fishroom://auth-callback">'), "sign-in page keeps the old test app's redirect");
assert.strictEqual(HAAuth.PAGES_CLIENT_ID.replace(/\/$/, "") + "/", "https://stephenevans0906.github.io/ha-animal-room-cards/app/", "the app's client_id is the app/ page");
// it still works as the app's client_id check expects
(async () => {
  assert.strictEqual(await HAAuth.pickClientId(async () => ({ status: 200, data: signin })), HAAuth.PAGES_CLIENT_ID, "pickClientId accepts the page");

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "siphon-site-"));
  try {
    for (const live of [false, true]) {
      const out = path.join(tmp, String(live));
      build(path.join(ROOT, "site"), out, { playLive: live });
      assert.ok(fs.readFileSync(path.join(out, "app/index.html")).equals(fs.readFileSync(path.join(ROOT, "site/app/index.html"))), "sign-in page published unchanged");
      assert.ok(fs.existsSync(path.join(out, "privacy.html")), "privacy page still at privacy.html");
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }

  // ---- privacy policy ----
  const priv = read("site/privacy.html");
  const items = read("test/fixtures/privacy-policy-items.txt").trim().split("\n");
  assert.strictEqual(items.length, 11, "fixture has the 11 policy points");
  const doc = new JSDOM(priv).window.document;
  const lis = [...doc.querySelectorAll("main li")].map((li) => li.innerHTML.trim());
  assert.deepStrictEqual(lis, items, "privacy policy points are unchanged, in order");
  assert.ok(doc.querySelector('main a[href="mailto:siphon.app.help@gmail.com"]'), "privacy page has the contact address");
  // Cloud Backup: says where the copies go and that Siphon has no servers; still no tracking promise
  const text = doc.querySelector("main").textContent;
  assert.ok(/Cloud Backup[^.]*file picker/.test(text) && /no servers and we never see them/.test(text), "privacy page explains Cloud Backup");
  assert.ok(/No accounts with us, no ads, no analytics, no tracking/.test(text), "no-tracking promise kept");
  assert.ok(/Report A Problem[^.]*log of errors on your phone/.test(text) && /never sent by itself/.test(text), "privacy page explains Report A Problem");
  assert.strictEqual(doc.querySelector("title").textContent, "Siphon: Privacy", "privacy page title unchanged");
  assert.strictEqual(doc.querySelector("main h1").textContent, "Siphon: Privacy");
  // the app's Privacy Policy button and the store listing use this address
  const app = read("app/www/app.js") + read("app/www/index.html");
  assert.ok(/stephenevans0906\.github\.io\/ha-animal-room-cards\/privacy\.html/i.test(app + read("store/listing.md")), "app / listing link to privacy.html");
  console.log("test171 ok");
})().catch((e) => { console.error(e); process.exit(1); });
