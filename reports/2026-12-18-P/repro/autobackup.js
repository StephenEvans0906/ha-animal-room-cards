// P / the weekly automatic backup around the 7-day and midnight boundaries. Run with TZ set, for example
//   TZ=America/Phoenix node autobackup.js ; TZ=Australia/Sydney node autobackup.js
const { boot, rec, tick, J } = require("./harness");
const tank = rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] });
const localAt = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi).getTime(); // in the TZ the process runs in
const auto = (ms) => J({ format: "fish-room-backup", version: 1, exported: new Date(ms).toISOString(), lists: { tanks: [tank], log: [], supplies: [], notes: [], deleted: [] } });

(async () => {
  const out = [`TZ=${process.env.TZ || "(not set)"}`];
  const W = 7 * 864e5;
  for (const [label, t0] of [["made 11:59 PM Dec 11", localAt(2026, 12, 11, 23, 59)], ["made 12:01 AM Dec 12", localAt(2026, 12, 12, 0, 1)]]) {
    let now = t0 + W - 60e3;
    const files = { "fishroom/tanks.json": J([tank]), "fishroom/auto-backup.json": auto(t0) };
    const h = await boot({ files, now: () => now });
    const kept = JSON.parse(files["fishroom/auto-backup.json"]).exported === new Date(t0).toISOString();
    h.$("dataopen").click(); await tick(50);
    const info1 = h.$("auto_info").textContent;
    now = t0 + W + 60e3;
    await h.fire("resume", null, 300);
    const ex = JSON.parse(files["fishroom/auto-backup.json"]).exported;
    const info2 = h.$("auto_info").textContent;
    // Share: the file name carries the backup's date
    h.w.ARC.saveFile = async ({ name }) => `Shared ${name}`;
    h.$("autoshare").click(); await tick(100);
    out.push(`${label}: 1 min before a week: kept ${kept}, shows "${info1}" | 1 min after a week, on resume: new copy ${ex !== new Date(t0).toISOString()} (${ex}), shows "${info2}", share "${h.msg()}"`);
    h.w.close();
  }
  // the phone's clock was wrong (a year ahead) when a copy was made, then put right
  {
    const now = localAt(2026, 12, 18, 9, 0);
    const files = { "fishroom/tanks.json": J([tank]), "fishroom/auto-backup.json": auto(now + 365 * 864e5) };
    const h = await boot({ files, now });
    out.push(`copy dated a year ahead: replaced at start ${JSON.parse(files["fishroom/auto-backup.json"]).exported.slice(0, 10)}`);
    h.w.close();
  }
  {
    const now = localAt(2026, 12, 18, 9, 0);
    const files = { "fishroom/tanks.json": J([tank]), "fishroom/auto-backup.json": auto(now + 20 * 3600e3) };
    const h = await boot({ files, now });
    out.push(`copy dated 20 h ahead: replaced at start ${JSON.parse(files["fishroom/auto-backup.json"]).exported !== new Date(now + 20 * 3600e3).toISOString()} (next copy only 7 days after that future time)`);
    h.w.close();
  }
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").appendFileSync(__dirname + "/out/autobackup.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
