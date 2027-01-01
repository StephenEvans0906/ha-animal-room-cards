// E17 part F2: every place a room card or the Morning Brief card calls Home Assistant (_script, _logVia, callService,
// sendMessagePromise with a service) and whether a toast (or the shared failure text) is within the next 12 lines of
// the same method. A read-only check of the source; each "no toast near" line was then read by hand (report, part F).
// REPO=<checkout> node repro/static-calls.js → OUT/out/static-calls.txt
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e17w");
const files = ["cards/shared.js", "cards/animal-room-cards.js", "cards/reptile-room-card.js", "cards/isopod-room-card.js", "cards/morning-brief-card.js"];
const out = [];
for (const f of files) {
  const lines = fs.readFileSync(path.join(REPO, f), "utf8").split("\n");
  let n = 0, near = 0; const lack = [];
  lines.forEach((l, i) => {
    if (!/(this\._script\(|this\._logVia\(|callService\(|_scriptMany\(|sendMessagePromise\(\{ type: "call_service")/.test(l)) return;
    if (/^\s*\/\//.test(l)) return;
    n++;
    const win = lines.slice(Math.max(0, i - 2), i + 13).join("\n");
    if (/_logVia\(|_toast|_toastUndo|_failTxt|_refuse|say\(|toast\(|throw |return \{ ok: false|error:/.test(win)) near++;
    else lack.push(`${f}:${i + 1}: ${l.trim().slice(0, 160)}`);
  });
  out.push(`${f}: ${n} call sites, ${near} with a toast / error path within the next lines, ${lack.length} to read by hand`);
  lack.forEach((x) => out.push("   " + x));
}
fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "../out/static-calls.txt"), out.join("\n") + "\n");
console.log(out.join("\n"));
