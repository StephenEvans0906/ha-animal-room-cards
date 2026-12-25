// Data safety, Siphon (test1800): the phone storage three older builds left after two years of use
// (test/fixtures/upgrade/siphon-*.json, made by scripts/data-safety/upgrade-fixtures.js from each build's own code)
// opens in the current code with every tank and log entry and the Pet Sitter details, never on the welcome screen, and keeps
// working (a new entry saves, a restart keeps it, the lists are byte-for-byte what they were apart from the new entry).
// Siphon's backup files from older builds are test781's (test/fixtures/old-backups); its emulator update check is
// scripts/emulator/device_check.py.
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./app-boot.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const DIR = path.join(__dirname, "fixtures/upgrade");
(async () => {
  const fx = fs.readdirSync(DIR).filter((f) => /^siphon-\w+\.json$/.test(f)).sort();
  check(fx.length >= 3, `at least 3 older Siphon builds (${fx.length})`);
  for (const f of fx) {
    const F = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")), E = F.expect, tag = `${F.commit} (${F.why})`;
    const files = { ...F.storage.files };
    const before = (w) => { for (const [k, v] of Object.entries(F.storage.localStorage || {})) w.localStorage.setItem(k, v); };
    const extra = ["cards/journal.js", "app/www/sitter.js", "app/www/sitter-siphon.js"];
    const h = await boot({ files, before, extra });
    await tick(200);
    const txt = h.root().textContent;
    check(!/Welcome To Siphon/.test(txt), `${tag}: opens on the tanks, not the welcome screen`);
    const tanks = h.list("tanks"), log = h.list("log");
    check(tanks.length === E.tanks && E.names.every((n) => tanks.some((t) => t.summary === n)), `${tag}: all ${E.tanks} tanks (${tanks.length})`);
    check(log.length === E.log, `${tag}: all ${E.log} log entries (${log.length})`);
    E.names.forEach((n) => check(txt.includes(n), `${tag}: ${n} is on the Tanks page`));
    if (E.sitter) check(/Sam Keeper/.test(files["fishroom/sitter.json"] || "") && /Sam Keeper/.test(JSON.stringify(h.w.ARC.fishBackupExtra ? h.w.ARC.fishBackupExtra() : {})), `${tag}: Pet Sitter details kept and in the backup file`);
    const r = await h.send("fish_log", { tank: E.names[0], type: "wc", pct: 25, date: "2026-12-20" });
    check(r && r.ok !== false, `${tag}: a water change logs`);
    await tick(100);
    const was = new Map(log.map((x) => [x.uid, JSON.stringify(x)]));
    const h2 = await boot({ files, before, extra });
    const log2 = h2.list("log");
    check(log2.length === E.log + 1 && h2.list("tanks").length === E.tanks, `${tag}: a restart keeps everything and the new entry`);
    check(log2.filter((x) => was.has(x.uid)).every((x) => was.get(x.uid) === JSON.stringify(x)), `${tag}: the older entries are unchanged by the update`);
  }
  if (failed) { console.log(`test1800: ${failed} failed`); process.exit(1); }
  console.log("test1800: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
