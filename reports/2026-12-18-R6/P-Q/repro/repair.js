// R3 / start-up file repair (store.js load, _repairMain, _writeOrPend). Store only, memory files.
// 1. main torn, .new good                 2. same, and the main write is cut off (torn + ENOSPC)
// 3. same, storage full (write refused)   4. main good, .new torn       5. both torn
// 6. a save cut off mid-write of log.json (journal kept), then storage full during the start-up undo:
//    6s small list (journal holds the whole old list)   6b big list (journal holds only a patch)
const path = require("path");
const REPO = process.env.REPO || "/root/w/c2-P";
const FS = require(path.join(REPO, "app/www/store.js"));
const entry = (i) => ({ uid: `u${i}`, summary: `2026-12-0${(i % 9) + 1} · 90g · Water Change`, status: "needs_action", description: JSON.stringify({ id: `app-${1000 + i}`, tankId: "90g", type: "wc", date: `2026-12-0${(i % 9) + 1}`, ts: 1000 + i, updated: 1000 + i, v: 1 }) });
const good = JSON.stringify(Array.from({ length: 40 }, (_, i) => entry(i)));
const base = () => ({ "tanks.json": "[]", "supplies.json": "[]", "deleted.json": "[]" });
const whole = (t) => { try { JSON.parse(t); return "whole"; } catch (e) { return t == null ? "none" : "TORN"; } };
const out = [];
async function startTwice(name, files, failWrite) {
  const mem = FS.memoryBackend(files);
  const backend = { ...mem, async write(n, t) { const r = failWrite && failWrite(n, t, files); if (r === "throw") throw new Error("ENOSPC"); if (r === "tear") { files[n] = t.slice(0, t.length >> 1); throw new Error("ENOSPC"); } return mem.write(n, t); } };
  const s1 = await new FS.Store(backend).load();
  const after1 = `main ${whole(files["log.json"])}, .new ${whole(files["log.json.new"])}`;
  const s2 = await new FS.Store(mem).load();
  out.push(`${name}: start 1 shows ${s1.lists.log.length} (problems ${JSON.stringify(s1.problems)}) · files after: ${after1} · start 2 shows ${s2.lists.log.length} lost ${JSON.stringify(s2.lost)} problems ${JSON.stringify(s2.problems)}`);
}
(async () => {
  await startTwice("1 main torn", { ...base(), "log.json": good.slice(0, 120), "log.json.new": good });
  { let once = true; await startTwice("2 main torn, repair write torn", { ...base(), "log.json": good.slice(0, 120), "log.json.new": good }, (n) => (n === "log.json" && once ? ((once = false), "tear") : null)); }
  { let once = true; await startTwice("3 main torn, storage full", { ...base(), "log.json": good.slice(0, 120), "log.json.new": good }, (n) => (/^log\.json/.test(n) && once ? ((once = false), "throw") : null)); }
  await startTwice("4 .new torn", { ...base(), "log.json": good, "log.json.new": good.slice(0, 300) });
  await startTwice("5 both torn", { ...base(), "log.json": good.slice(0, 120), "log.json.new": good.slice(0, 5000) });
  out.push(`   5: log.damaged.json keeps ${(await (async () => { const f = { ...base(), "log.json": good.slice(0, 120), "log.json.new": good.slice(0, 5000) }; await new FS.Store(FS.memoryBackend(f)).load(); return (f["log.damaged.json"] || "").length; })())} chars (the torn .new had 5000)`);
  for (const big of [false, true]) {
    // a phone with 40 entries; adding one more is cut off half-way through writing log.json (the app is killed)
    const files = { ...base(), "log.json": good, "log.json.new": good };
    const mem = FS.memoryBackend(files);
    let kill = false;
    const killing = { ...mem, async write(n, t) { if (kill && n === "log.json") { files[n] = t.slice(0, 200); return new Promise(() => {}); } return mem.write(n, t); } };
    const s0 = await new FS.Store(killing).load(); if (big) s0.bigList = 1000;
    kill = true;
    s0.applyOps([{ op: "add", list: "log", summary: "2026-12-18 · 90g · Fed", description: JSON.stringify({ id: "app-new", tankId: "90g", type: "feed", date: "2026-12-18", ts: 9, updated: 9, v: 1 }) }]);
    await new Promise((r) => setTimeout(r, 50));
    const j = JSON.parse(files["fishroom-journal.json"] || files[Object.keys(files).find((k) => /journal/.test(k))] || "{}");
    // start 1: storage is full; the undo's first write (log.json.new) is torn
    let once = true;
    await startTwice(`6${big ? "b big list (journal patch)" : "s small list (journal back)"}: killed mid-save, then storage full at start`, files, (n) => (n === "log.json.new" && once ? ((once = false), "tear") : null));
    out.push(`   journal kind: ${j.patch ? "patch" : j.back ? "whole old list" : "?"}`);
  }
  console.log(out.join("\n"));
  require("fs").writeFileSync(__dirname + "/out/repair.txt", out.join("\n") + "\n");
})().catch((e) => { console.error(e); process.exit(1); });
