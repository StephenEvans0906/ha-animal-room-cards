// Duet D7 #1 (campaign 3): every Siphon Pro gate is named where a buyer looks (Play listing, iPhone listing, website,
// help page, in-app Pro sheet), import stays free (ICP lab results included), the listings stay within the store limits,
// and the Pro sheet says why it opened: one line naming the feature that was tapped (none from Phone Data's own button).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./app-boot");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const len = (s) => [...s].length;
const low = (s) => s.toLowerCase().replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
(async () => {
  const play = read("store/listing.md").split("## Full Description (Max 4000)\n")[1].split("\n## ")[0].trim();
  const ios = read("store/ios/listing.md"), iosDesc = ios.split("## Description (4000)")[1].split("```")[1].trim();
  const review = ios.split("- **Notes:**")[1].split("```")[1].trim();
  assert.ok(len(play) <= 4000, `Play full description ${len(play)}`);
  assert.ok(len(iosDesc) <= 4000, `App Store description ${len(iosDesc)}`);
  assert.ok(len(review) <= 4000, `App Review notes ${len(review)}`);
  const site = read("site/index.html"), help = read("site/help/index.html").split('<h2 id="pro">')[1].split("</details>")[0];
  const sheet = read("app/www/index.html").split('<ul id="profeats">')[1].split("</ul>")[0];
  // each gate in the code, and the words that name it
  const GATES = [["Automatic Doses", /automatic doses/], ["Loss Rate", /loss rate and chart/], ["Colony Growth", /colony growth/],
    ["Stocking Plans", /more than 1 stocking plan|as many plans/], ["Graph Overlays", /graph overlays/]];
  // (Log Today's tasks on Today is free since Stephen's call of 31 Dec 2026, Duet E14 #2: no Pro list names it)
  for (const [where, text] of [["Play", play], ["App Store", iosDesc], ["website", site], ["help", help], ["Pro sheet", sheet]])
    for (const [g, re] of GATES) assert.ok(re.test(low(text)), `${where} names ${g} as Pro`);
  // the code still gates them (if a gate goes, its line here should go too)
  const card = read("cards/animal-room-cards.js");
  for (const why of ["autodose", "losses", "overlay"]) assert.ok(card.includes(`_getPro("${why}")`), `card gate ${why}`);
  assert.ok(read("app/www/breeding.js").includes('_getPro("breeding")') && read("app/www/planner.js").includes('_getPro("plans")'), "breeding and planner gates");
  // import is free, and no Pro list names ICP
  for (const [where, text] of [["Play", play], ["App Store", iosDesc]]) assert.ok(/spreadsheet or another app \(CSV or Excel, free\)/.test(text), `${where}: import is free`);
  assert.ok(!/icp/i.test(sheet) && !/icp/i.test(play.split("Free, With An Optional Siphon Pro")[1].split("Your Data")[0]), "ICP isn't in a Pro list");
  assert.ok(/ICP lab results<\/th><td><span class="yes"/.test(site), "website: ICP import is in the free row");
  // App Review notes: no "every other screen works without Pro"
  assert.ok(!/every other screen works without Pro/.test(review) && /Automatic Doses/.test(review), "App Review notes are true");

  // the Pro sheet's why line
  const h = await boot({ pro: false });
  const why = () => h.$("prowhy"), open = () => !h.$("prosheet").classList.contains("hidden");
  h.card()._getPro("autodose"); await tick(60);
  assert.ok(open() && h.shown(why()) && why().textContent === "Automatic Doses Are Part Of Siphon Pro", `autodose line: "${why().textContent}"`);
  h.$("proclose").click(); await tick();
  h.card()._getPro("plans"); await tick(60);
  assert.strictEqual(why().textContent, "Siphon Free Keeps 1 Stocking Plan");
  h.$("proclose").click(); await tick();
  for (const [k, re] of [["losses", /Loss Rate/], ["breeding", /Colony Growth/], ["overlay", /Graph Overlays/], ["widget", /Today's Tasks/], ["tanks", /3 Active Tanks/], ["years", /Past Years/]]) {
    h.card()._getPro(k); await tick(40);
    assert.ok(re.test(why().textContent), `${k}: "${why().textContent}"`);
    h.$("proclose").click(); await tick(20);
  }
  // an unknown reason, and Phone Data's own Unlock button: no line
  h.card()._getPro("nope<b>"); await tick(40);
  assert.ok(open() && !h.shown(why()) && why().textContent === "", "unknown reason: no line");
  h.$("proclose").click(); await tick(20);
  h.card()._getPro("autodose"); await tick(40); h.$("proclose").click(); await tick(20);
  h.$("proget").click(); await tick(40);
  assert.ok(open() && !h.shown(why()), "Unlock Siphon Pro from Phone Data: no stale line");
  console.log("test2800 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
