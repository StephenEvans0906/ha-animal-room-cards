// Stocking Planner (test1375): plans go in the app's Full Backup (Export) and the weekly Automatic Backup / Cloud Backup
// documents as the optional `plans`; with no plans the backup is exactly as before. The dashboard card is unchanged:
// planner.js is not in the dashboard bundle, the dashboard's card never offers the planner (even with planner.js
// loaded, as it isn't in the app), and its Full Backup carries no plans.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot } = require("./app-boot.js");
const sb = require("./species-boot.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js"];

(async () => {
  // the app's Full Backup
  const h = await boot({ extra: EXTRA, pro: true });
  await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", volume: 20 } }); await h.tick(150);
  const none = JSON.parse(h.card()._exportData("backup").text);
  assert.ok(!("plans" in none), "no plans: the backup is as before");
  h.w.ARC.PLANS.put({ id: "plan-x", name: "Shrimp Idea", gal: 10, rows: [{ sp: "neocaridina-shrimp", count: 10 }] });
  const doc = JSON.parse(h.card()._exportData("backup").text);
  assert.strictEqual(doc.format, "fish-room-backup");
  assert.strictEqual(JSON.stringify(doc.plans.map((p) => [p.id, p.name, p.rows])), JSON.stringify([["plan-x", "Shrimp Idea", [{ sp: "neocaridina-shrimp", count: 10 }]]]));
  // and back in through the same restore the app uses
  const FS = h.w.FishStore, parsed = FS.parseBackup(JSON.stringify(doc));
  assert.ok(parsed.ok && parsed.plans.length === 1);
  // the weekly Automatic Backup and Cloud Backup documents carry them too (source check: both build their own document)
  assert.ok(/const autoDoc = \(\) => JSON\.stringify\(\{[^\n]*plans: window\.ARC\.PLANS\.all\(\)/.test(read("app/www/app.js")), "Automatic Backup");
  assert.ok(/const docOf = [^\n]*plans: pl/.test(read("app/www/drivebackup.js")) && /listsHash = hashText\([^\n]*plansNow\(\)/.test(read("app/www/drivebackup.js")), "Cloud Backup (a plan change makes a new copy)");
  // the app loads it, after the guide
  const idx = read("app/www/index.html"); assert.ok(idx.indexOf('<script src="planner.js">') > idx.indexOf('<script src="guide.js">'));

  // the dashboard: not in the bundle; the card never offers it
  const dist = read("dist/ha-animal-room-cards.js");
  assert.ok(!dist.includes("ARC.PLANNER = {") && !dist.includes("fishroom/plans"), "planner.js is not bundled");
  const d = await sb.boot({ tanks: [sb.rec("Big Tank", { id: "big", name: "Big Tank", group: "Fish", wcDays: 7, volume: 75, volumeUnit: "gal", livestock: [] })] });
  d.w.eval(read("app/www/planner.js"));
  d.card._render(); await sb.tick();
  assert.strictEqual(d.card._plnOn(), false, "off on the dashboard");
  assert.ok(!d.q("#plnopen") && !d.q("#plnadd"));
  d.w.ARC.PLANS.put({ id: "p", name: "P", rows: [] });
  assert.ok(!("plans" in JSON.parse(d.card._exportData("backup").text)), "the dashboard's backup: no plans");
  console.log("test1375 ok");
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
