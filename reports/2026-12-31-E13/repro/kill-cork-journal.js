// E13: Corkbark's journal (rstore.js: a save that changes 2+ files writes journal.json first) under a kill on every write:
// Restore a backup that differs in animals, log and settings (3 files), and Delete An Animal (animals + log + deleted).
//   REPO=<checkout> node kill-cork-journal.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib");
const { killMatrix, canon, untime } = require("./kill-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const NOW = Date.parse("2027-01-04T09:00:00");
const open = async (phone) => { const T = await C.boot({ native: true, files: phone.files, now: NOW, store: phone.ls, onWrite: (...a) => { if (phone.onWrite) phone.onWrite(...a); } }); await C.sleep(200); T.close = async () => { phone.ls = T.dump(); }; return T; };
const state = async (T) => { await C.sleep(100); return canon(T.R.db.lists) + "|settings:" + untime(JSON.stringify(T.R.db.settings)); };
const said = async (T) => { await C.sleep(500); return T.toasts.join(" | "); };
(async () => {
  const o = { native: true, files: {}, now: NOW }; const T = await C.boot(o);
  await T.addFeeder("Small Mice", 10); await T.addAnimal("Noodle", { a_fz: "small_mice" }); await T.addAnimal("Pickles", { a_fz: "small_mice" });
  const ids = T.recs().map((a) => a.id);
  for (const id of ids) { await T.openAnimal(id); await C.act(T, "quickfeed", { id }, 200); }
  const bk = JSON.parse(await T.R.db.exportBackup(new Date(NOW)));
  bk.lists.animals = bk.lists.animals.slice(0, 1); bk.lists.log = bk.lists.log.slice(0, 1); bk.settings = { ...(bk.settings || {}), e13: "restored" };
  const phone0 = { files: { ...o.files }, ls: T.dump() };
  const runs = [
    ["Restore a backup (animals, log and settings all differ)", async (a) => { await a.R.importText(JSON.stringify(bk)); await C.sleep(150); const b = a.w.document.querySelector('#sheethost [data-act="save"]'); if (!b) return "no button"; b.click(); await C.sleep(600); return a.toast(); }],
    ["Delete Pickles and its history", async (a) => { await a.openAnimal(ids[1]); await a.click('[data-act="atab"][data-t="details"]'); const sel = `[data-act="delanimal"][data-id="${ids[1]}"]`; await a.click(sel); await a.click(sel); await C.sleep(300); return a.toast(); }],
  ];
  const all = [];
  for (const [label, act] of runs) all.push(await killMatrix({ label, phone0, open, act, state, said, filter: (p) => /^reptileroom\/(?!photos\/)/.test(p), say }));
  say(`\nMIXED: ${all.flatMap((r) => r.rows.filter((x) => x.cls === "MIXED").map((x) => `${r.label} · write ${x.k + 1} ${x.path} ${x.mode}`)).join("; ") || "none"}`);
  fs.writeFileSync(path.join(OUT, "kill-cork-journal.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
