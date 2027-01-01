// The App Store kits for Corkbark and Leaflitter (test3522): every field fits Apple's limits (name and subtitle 30, keywords 100
// with no spaces and no word already in the name or subtitle, promotional text 170, description, What's New and review notes
// 4000, product descriptions 55), the products match each app's app.config.json ids and the agreed prices, the 7-day trial is on
// Yearly only, the URLs are pages the site has, no other store or platform is named, and the owner checklist and release steps
// name the same ids and workflows.
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const len = (s) => [...s].length; // Apple counts characters, an emoji or bullet as one
const SITE = "https://stephenevans0906.github.io/ha-animal-room-cards/";
const APPS = {
  corkbark: { dir: "store/ios-corkbark", cfg: "apps/reptile/app.config.json", name: "Corkbark", limit: "5 active animals", prices: { lifetime: "$69.99", yearly: "$29.99", monthly: "$3.99" } },
  leaflitter: { dir: "store/ios-leaflitter", cfg: "apps/isopod/app.config.json", name: "Leaflitter", limit: "5 active colonies", prices: { lifetime: "$44.99", yearly: "$19.99", monthly: "$2.99" } },
};
const checklist = read("docs/launch/roomapps-ios-checklist.md"), releases = read("docs/launch/RELEASES.md");
for (const [app, A] of Object.entries(APPS)) {
  const k = read(A.dir + "/listing.md"), cfg = JSON.parse(read(A.cfg)), P = cfg.products;
  const field = (label) => { const m = new RegExp(`\\*\\*${label} \\((\\d+)\\):\\*\\* (.+?) \\((\\d+)\\)$`, "m").exec(k); assert.ok(m, `${app}: ${label}`); return { max: +m[1], text: m[2], said: +m[3] }; };
  const after = (label) => { const i = k.indexOf(`**${label}`); assert.ok(i >= 0, `${app}: ${label}`); return k.slice(k.indexOf("\n", i) + 1).split("\n")[0].trim(); };
  const block = (head) => { const i = k.indexOf(head); assert.ok(i >= 0, `${app}: ${head}`); const a = k.indexOf("```\n", i) + 4; return k.slice(a, k.indexOf("\n```", a)); };
  const name = field("Name"), sub = field("Subtitle");
  for (const f of [name, sub]) assert.ok(len(f.text) <= 30 && len(f.text) === f.said && f.max === 30, `${app}: "${f.text}" is ${len(f.text)} (said ${f.said}), at most 30`);
  assert.ok(name.text.startsWith(cfg.appName + ":"), `${app}: the store name starts with the app's name`);
  const promo = after("Promotional text (170):"), kw = after("Keywords (100");
  assert.ok(len(promo) <= 170 && promo.length > 60, `${app}: promotional text ${len(promo)} of 170`);
  assert.ok(len(kw) <= 100 && !/\s/.test(kw) && !/,,|^,|,$/.test(kw), `${app}: keywords ${len(kw)} of 100, commas, no spaces`);
  const words = new Set((name.text + " " + sub.text).toLowerCase().match(/[a-z]+/g)), list = kw.split(",");
  assert.deepStrictEqual(list.filter((w) => words.has(w)), [], `${app}: no keyword repeats the name or subtitle`);
  assert.strictEqual(new Set(list).size, list.length, `${app}: no keyword twice`);
  const desc = block("## Description (4000)"), whats = block("### What's New In This Version (1.0)"), notes = block("- **Notes:**");
  assert.ok(len(desc) <= 4000 && len(desc) > 1500, `${app}: description ${len(desc)} of 4000`);
  assert.ok(len(whats) <= 4000 && len(notes) <= 4000, `${app}: What's New and review notes fit`);
  for (const [t, what] of [[desc, "description"], [whats, "What's New"], [notes, "review notes"], [promo, "promotional text"], [kw, "keywords"]]) {
    assert.ok(!/google play|android|\bWC\b|test build|home assistant|\bphone app\b/i.test(t), `${app} ${what}: no other store or platform, no "WC", no test or owner words`);
  }
  // the subscription terms Apple asks for, and the prices the app sells at
  assert.ok(desc.includes(`Monthly (${A.prices.monthly}), Yearly (${A.prices.yearly}, 7-day free trial for new subscribers) or Lifetime (${A.prices.lifetime}, one payment)`), `${app}: the three prices in the description`);
  assert.ok(/renew automatically unless canceled at least 24 hours before the end of the current period/.test(desc) && /Settings › your name › Subscriptions/.test(desc), `${app}: Apple's renewal terms`);
  assert.ok(desc.includes("Terms of Use: https://") && desc.includes("Privacy Policy: " + SITE), `${app}: Terms and Privacy links`);
  assert.ok((desc.includes(`${A.name} Free has every feature for up to ${A.limit}`) || desc.includes(`${A.name} Free: up to ${A.limit}`) /* (Corkbark: Pro adds features, E4 #13) */ || desc.includes(`${A.name} Free keeps up to ${A.limit}`) /* (Leaflitter: the listing names what Pro adds, Jan 1 2027) */) && notes.includes(`${A.name} Pro`) && /Try With Sample (Animals|Colonies)/.test(notes) && notes.includes("Restore Purchase"), `${app}: free limit, where Pro is and sample data`);
  // products: the app's ids, the prices, the trial on Yearly only
  const row = (id) => (k.split("\n").find((l) => l.startsWith("|") && l.includes("`" + id + "`")) || "");
  assert.ok(P.lifetime && P.iosYearly && P.iosMonthly, `${app}: app.config.json has the iPhone product ids`);
  assert.ok(/Non-Consumable/.test(row(P.lifetime)) && row(P.lifetime).includes(A.prices.lifetime), `${app}: ${P.lifetime} lifetime ${A.prices.lifetime}`);
  assert.ok(/1 Year/.test(row(P.iosYearly)) && row(P.iosYearly).includes(A.prices.yearly) && /level 1/.test(row(P.iosYearly)), `${app}: ${P.iosYearly} yearly ${A.prices.yearly}, level 1`);
  assert.ok(/1 Month/.test(row(P.iosMonthly)) && row(P.iosMonthly).includes(A.prices.monthly) && /level 2/.test(row(P.iosMonthly)), `${app}: ${P.iosMonthly} monthly ${A.prices.monthly}, level 2`);
  assert.ok(/Introductory offer on Yearly only: \*\*Free\*\*, \*\*1 Week\*\*/.test(k) && new RegExp(`group \`${A.name} Pro\``).test(k), `${app}: one group, the free week on Yearly`);
  for (const d of (k.match(/Descriptions \(55\):[\s\S]*?\n- /) || [""])[0].match(/`[^`]+`/g) || []) assert.ok(len(d) - 2 <= 55, `${app}: product description ${d} fits 55`);
  assert.strictEqual(((k.match(/Descriptions \(55\):[\s\S]*?\n- /) || [""])[0].match(/`[^`]+`/g) || []).length, 3, `${app}: three product descriptions`);
  // the bundle ids, as the projects make them
  for (const id of [cfg.appId, cfg.appId + ".widget", "group." + cfg.appId]) assert.ok(k.includes("`" + id + "`") && checklist.includes("`" + id + "`"), `${app}: ${id} in the kit and the checklist`);
  for (const id of [P.lifetime, P.iosYearly, P.iosMonthly]) assert.ok(checklist.includes("`" + id + "`"), `${app}: checklist creates ${id}`);
  for (const p of Object.values(A.prices)) assert.ok(checklist.includes(`**${p}**`), `${app}: checklist price ${p}`);
  // URLs: pages the site has
  for (const u of k.match(new RegExp(SITE.replace(/[./]/g, "\\$&") + "[\\w./-]*", "g"))) {
    const rel = u.slice(SITE.length) || "index.html";
    assert.ok(fs.existsSync(path.join(ROOT, "site", rel.endsWith("/") ? rel + "index.html" : rel)), `${app}: ${u} is a page in site/`);
  }
  assert.ok(/\*\*Data Not Collected\*\*/.test(k) && /Age Rating/.test(k) && /\*\*4\+\*\*/.test(k), `${app}: App Privacy and age rating answers`);
  // screenshots: the plan, the two sizes, 8 Title Case captions
  const sh = read(A.dir + "/screenshots.md");
  assert.ok(sh.includes("1320 × 2868") && sh.includes("1284 × 2778") && sh.includes("pro-sheet.png"), `${app}: 6.9" and 6.5" sizes and the Pro sheet`);
  const caps = [...sh.matchAll(/^\d\. `\d-[a-z-]+\.png`: (.+)$/gm)].map((m) => m[1]);
  assert.strictEqual(caps.length, 8, `${app}: 8 screenshots`);
  for (const c of caps) assert.ok(c.split(" ").every((w) => /^[A-Z0-9]/.test(w)) && !/\bWC\b/.test(c), `${app}: Title Case caption "${c}"`);
  // the release steps
  assert.ok(releases.includes("`" + app + "-testflight`") && releases.includes(app + ".ios"), `${app}: in RELEASES.md's App Store step`);
}
assert.ok(releases.includes("workflowId `siphon-testflight`, branch `main`"), "Siphon's App Store step as it was");
assert.ok(/Already done for Siphon, so skip/.test(checklist) && /Tell Claude/.test(checklist), "the checklist skips what Siphon already did, and ends with what to tell Claude");
console.log("ok test3522");
