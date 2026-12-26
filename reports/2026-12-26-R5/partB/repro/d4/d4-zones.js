// D4: time-zone suffixes on controller / monitor timestamps. The phone is in Arizona (UTC-7, no DST). The same reading
// written with "Z", "+01:00" and "-07:00": is the time made the phone's local time, or kept as written?
process.env.TZ = "America/Phoenix";
const L = require("./lib.js");
const fs = require("fs"), path = require("path");
const lines = [];
const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  // one reading taken at 8:30 PM on Dec 18 in Arizona = 03:30 Dec 19 UTC = 04:30 Dec 19 at +01:00
  const cases = [["local, no zone", "2026-12-18T20:30:00"], ["UTC Z", "2026-12-19T03:30:00Z"], ["UTC Z with ms", "2026-12-19T03:30:00.000Z"], ["+01:00 (Europe)", "2026-12-19T04:30:00+01:00"], ["-07:00 (Arizona)", "2026-12-18T20:30:00-07:00"], ["+0000", "2026-12-19T03:30:00+0000"], ["space and UTC word", "2026-12-19 03:30:00 UTC"]];
  for (const [label, ts] of cases) {
    const x = await L.runImport({ name: "seneye.csv", text: `Date,Temperature (°F),pH\n${ts},78.2,8.1\n2026-12-17T10:00:00,78.0,8.2\n` });
    const e = x.ok ? x.log.find((y) => y.p_ph === 8.1) : null;
    say(`${label.padEnd(20)} ${ts.padEnd(28)} → ${x.ok ? (e ? `${e.date} ${e.time} (sortKey ${new Date(e.sortKey).toString().slice(0, 24)})` : `not imported; skipped: ${JSON.stringify(x.p.skipped)}`) : x.error}`);
  }
  say("Expected for every row: 2026-12-18 20:30 (the reading's time on this phone's clock).");
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-zones.txt"), lines.join("\n") + "\n");
})();
