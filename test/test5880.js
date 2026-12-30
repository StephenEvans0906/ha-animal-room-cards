// The simulation harness (scripts/sim, docs/playbook/sim-harness.md), test5880: its clock and seed basics.
// Without a browser: durations, the start time in the app's time zone (daylight saving too), the command-line flags, the
// seed files (what the playbook promises: 15 animals, 25 bins, 1 and 6 tanks) and the store ids the stand-in billing uses.
// In Chromium (a session run in this process, as scripts/sim/drive.js runs it in the background): Corkbark seeded with one
// leopard gecko fed 2 days ago (feeds every 3 days), opened on Mon Jan 4 2027 08:00 in Arizona: not due today; a day
// later (app closed and opened again) Feed Due Today; another day, Overdue 1d; the app's own clock follows; the animal is
// still there after each restart; a cancelled subscription stops being listed once its end passes; Free / Pro is what the
// store stand-in says. Everything is written under a temporary folder and removed.
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const D = require("../scripts/sim/drive.js");
const { parseLocal, Session } = require("../scripts/sim/session.js");
const A = require("../scripts/sim/apps.js");

(async () => {
  // ---------- no browser ----------
  assert.strictEqual(D.durMs("3d"), 3 * 864e5); assert.strictEqual(D.durMs("1d12h"), 1.5 * 864e5); assert.strictEqual(D.durMs("30m"), 30 * 6e4);
  assert.throws(() => D.durMs("soon"));
  assert.strictEqual(new Date(parseLocal("2027-01-04T08:00", "America/Phoenix")).toISOString(), "2027-01-04T15:00:00.000Z");
  assert.strictEqual(new Date(parseLocal("2027-01-04T08:00", "America/Chicago")).toISOString(), "2027-01-04T14:00:00.000Z");
  assert.strictEqual(new Date(parseLocal("2027-07-01T08:00", "America/Chicago")).toISOString(), "2027-07-01T13:00:00.000Z"); // (daylight saving)
  assert.strictEqual(new Date(parseLocal("2027-03-14", "America/Phoenix")).toISOString(), "2027-03-14T15:00:00.000Z"); // (no time: 08:00)
  const p = D.parse(["siphon", "--seed", "x.json", "--dark", "--text=200", "--warm"]);
  assert.deepStrictEqual(p.pos, ["siphon"]); assert.deepStrictEqual(p.fl, { seed: "x.json", dark: true, text: "200", warm: true });
  const seeds = path.join(ROOT, "scripts/sim/seeds"), J = (f) => JSON.parse(fs.readFileSync(path.join(seeds, f), "utf8"));
  assert.strictEqual(J("reptile-15.json").animals.length, 15); assert.strictEqual(J("isopod-25.json").colonies.length, 25);
  assert.strictEqual(J("siphon-6.json").tanks.length, 6); assert.strictEqual(J("siphon-betta.json").tanks.length, 1);
  for (const f of fs.readdirSync(seeds)) assert.ok(A.ADAPTERS[J(f).app], f + ": app");
  assert.deepStrictEqual(A.products("reptile").ids, { lifetime: "reptile_pro", sub: "reptile_pro_sub", iosMonthly: "reptile_pro_monthly", iosYearly: "reptile_pro_yearly" });
  assert.strictEqual(A.products("isopod").ids.lifetime, "isopod_pro"); assert.strictEqual(A.products("siphon").ids.sub, "siphon_pro_sub");
  assert.strictEqual(A.ALIAS.corkbark, "reptile"); assert.strictEqual(A.ALIAS.leaflitter, "isopod");

  // ---------- Chromium ----------
  let chromium = null; try { ({ chromium } = require("playwright")); } catch (e) {}
  let browser = null; if (chromium) { try { browser = await chromium.launch(); } catch (e) { browser = null; } }
  if (!browser && process.env.CI) throw new Error("test5880: Chromium must be installed in CI (see .github/workflows/test.yml)");
  if (!browser) { console.log("test5880: Chromium not available, browser part skipped"); console.log("test5880 ok"); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "test5880-"));
  let s = null;
  try {
    s = new Session("t5880", dir, { app: "reptile", seed: path.join(seeds, "reptile-1.json"), start: "2027-01-04T08:00", pro: "sub:1.5" });
    await s.start(browser);
    const cmd = (c, ...pos) => D.run(s, { cmd: c, pos, fl: {} }, dir);
    const today = () => s.page.evaluate(() => new Date().toLocaleDateString("en-CA"));
    const gecko = async () => { await cmd("tap", "Today"); const t = await cmd("text"); return t; };
    assert.strictEqual(await today(), "2027-01-04");
    assert.strictEqual(await s.page.evaluate(() => window.__reptile.db.lists.animals.length), 1, "seeded: one animal");
    let t = await gecko();
    assert.ok(!/Gecko[\s\S]{0,40}Feed (Due Today|Overdue)/.test(t), "day 1: not due yet\n" + t);
    assert.ok(/\[day 1 · Mon, Jan 4, 2027, 8:00 AM\]/.test(t), t.split("\n")[0]);
    assert.strictEqual(s.purchases({ productType: "subs", platform: "android" }, s.clockNow()).length, 1, "the subscription is listed while it runs");
    const r = await cmd("next-day", "09:00");
    assert.ok(/\[day 2 · Tue, Jan 5, 2027, 9:00 AM\] opened the app/.test(r), r);
    assert.strictEqual(await today(), "2027-01-05");
    t = await gecko();
    assert.ok(/Feed Due Today/.test(t), "day 2: due today\n" + t);
    assert.strictEqual(s.purchases({ productType: "subs", platform: "android" }, s.clockNow()).length, 1);
    await cmd("advance", "1d");
    assert.strictEqual(await today(), "2027-01-06");
    t = await gecko();
    assert.ok(/Feed Overdue 1d/.test(t), "day 3: overdue 1 day\n" + t);
    assert.strictEqual(await s.page.evaluate(() => window.__reptile.db.lists.animals.length), 1, "the animal lasted through two restarts");
    assert.strictEqual(s.purchases({ productType: "subs", platform: "android" }, s.clockNow()).length, 0, "the cancelled subscription has ended");
    assert.ok(/Free/.test(s.entWords()));
    s.setPro("lifetime"); assert.strictEqual(s.purchases({ productType: "inapp", platform: "android" }, s.clockNow())[0].productIdentifier, "reptile_pro");
    s.setPro("refund"); assert.strictEqual(s.purchases({ productType: "inapp", platform: "ios" }, s.clockNow()).length, 0);
    const log = fs.readFileSync(path.join(dir, "log.txt"), "utf8");
    assert.ok(/SEED: reptile-1\.json: \{"bad":\[\],"animals":1/.test(log), log.slice(0, 600));
    assert.ok(/TIME: \+1 day, now Wed, Jan 6, 2027/.test(log), log);
    console.log("test5880 ok");
  } finally {
    try { await browser.close(); } catch (e) {}
    try { if (s && s.build) s.build.close(); } catch (e) {}
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
