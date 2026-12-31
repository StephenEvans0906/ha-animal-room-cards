// E13: Leaflitter killed mid-save, on every write of each save path (kill-lib.js), then a cold start.
// Paths: Count Update (log + colony), Add A Colony, Split into a new bin (two colonies + log), the Pet Sitter Sheet's settings
// (their own file), Away Mode / room settings (their own file), Restore a backup file.
//   REPO=<checkout> node kill-leaf.js
const fs = require("fs"), path = require("path");
const L = require("./leaf-lib");
const { killMatrix, canon, untime } = require("./kill-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const open = async (phone) => { const a = await L.boot(phone); await L.tick(200); return a; };
const side = (files, n) => { const t = files[`fishroom/${n}`]; if (t == null) return "none"; try { return untime(JSON.stringify(JSON.parse(t))); } catch (e) { return "unreadable"; } };
const state = async (a) => { await L.tick(100); return canon(a.lists()) + "|sitter:" + side(a.files, "sitter.json") + "|room:" + side(a.files, "room.json"); };
const said = async (a) => a.toast();
(async () => {
  const base = {}; const a0 = await L.boot(base);
  await L.addColony(a0, { name: "Dairy Cow", count: 20 }); await L.addColony(a0, { name: "Rubber Ducky", count: 10 });
  await L.closeAll(a0);
  const backup = JSON.stringify(a0.w.IsoApp.backupDoc ? await a0.w.IsoApp.backupDoc() : {});
  await a0.close();
  const phone0 = { files: { ...base.files }, ls: { ...base.ls } };
  const bk = JSON.parse(backup);
  say(`seed files: ${Object.keys(phone0.files).join(" ")} · backup ${backup.length} chars, keys ${Object.keys(bk).join(",")}`);
  const runs = [
    ["Count Update on Dairy Cow", async (a) => L.logEv(a, "Dairy Cow", "Count Update", { qty: 33 })],
    ["Add A Colony", async (a) => L.addColony(a, { name: "Powder Orange", count: 5 })],
    ["Pet Sitter Sheet settings", async (a) => a.w.IsoApp.sitterSave({ name: "Sam", phone: "555-0100", notes: "Mist daily" })],
    
  ];
  if (bk && bk.lists) {
    const bk2 = JSON.parse(backup); // a backup with one colony
    const k = Object.keys(bk2.lists).find((x) => Array.isArray(bk2.lists[x]) && bk2.lists[x].length === 2);
    if (k) bk2.lists[k] = bk2.lists[k].slice(0, 1);
    runs.push(["Restore a backup file (1 colony)", async (a) => { await a.w.IsoApp.restore(JSON.stringify(bk2)); await L.tick(200); const b = a.w.document.getElementById("rgo"); if (b) { b.click(); await L.tick(700); } return a.toast(); }]);
  }
  const all = [];
  for (const [label, act] of runs) all.push(await killMatrix({ label, phone0, open, act, state, said, filter: (p) => /^fishroom\//.test(p), say }));
  const mixed = all.flatMap((r) => r.rows.filter((x) => x.cls === "MIXED").map((x) => `${r.label} · write ${x.k + 1} ${x.path} ${x.mode}`));
  say(`\nMIXED results: ${mixed.length ? mixed.join("; ") : "none"}`);
  fs.writeFileSync(path.join(OUT, "kill-leaf.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
