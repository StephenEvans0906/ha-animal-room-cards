// E13: Corkbark's weekly Automatic Backup after the phone's log file was damaged. The kit is told the data is unsafe only
// when every animal is gone (rapp.js autoSetup passes no unsafe()), so a lost log (or one lost animal) is backed up over the
// good copy: after two weeks both copies (auto-backup.json and auto-backup.prev.json) hold the damaged data.
//   REPO=<checkout> node autobak-cork.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const D = 864e5, T0 = Date.parse("2027-01-04T09:00:00");
const ab = (files, f) => { try { const d = JSON.parse(files[`reptileroom/${f}`]); return `${d.exported.slice(0, 10)}: animals ${d.lists.animals.length}, log ${d.lists.log.length}`; } catch (e) { return "none"; } };
(async () => {
  const o = { native: true, files: {}, now: T0 }; const T = await C.boot(o);
  await T.addAnimal("Noodle"); await T.addAnimal("Pickles"); await T.addFeeder("Small Mice", 10);
  for (const a of T.recs()) { await T.openAnimal(a.id); await C.act(T, "quickfeed", { id: a.id }, 200); }
  T.fire("App:resume"); await C.sleep(600);
  say(`Jan 4: auto-backup.json ${ab(o.files, "auto-backup.json")} · prev ${ab(o.files, "auto-backup.prev.json")}`);
  for (const k of ["reptileroom/log.json", "reptileroom/log.json.bak"]) o.files[k] = o.files[k].slice(0, 40); // the log's two copies torn
  for (const day of [8, 16]) {
    const a = await C.boot({ native: true, files: o.files, now: T0 + day * D }); await C.sleep(800);
    say(`Jan ${4 + day}: start says "${a.toasts.join(" | ")}" · log entries shown ${a.R.db.lists.log.length} · auto-backup.json ${ab(o.files, "auto-backup.json")} · prev ${ab(o.files, "auto-backup.prev.json")}`);
  }
  say(`=> ${/log 3/.test(ab(o.files, "auto-backup.json") + ab(o.files, "auto-backup.prev.json")) ? "✓ a good copy kept" : "✗ no copy with the feedings is left"}`);
  fs.writeFileSync(path.join(OUT, "autobak-cork.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
