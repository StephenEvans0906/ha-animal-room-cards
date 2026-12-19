// Z4 extra: restoring an older backup over a phone that has its own photos, then Undo Last Import (this build).
// The phone (made by make.js new) has its own 3 photos; the backup (made by build 85, same tank names → same tank ids)
// has 3 other photos for the same tank, row and plant keys. Import (Replace Everything), then Undo Last Import.
// Shows which photo the tank banner and the Neon row show at each step, and how many photos each key holds.
// Run: REPO=<checkout> node OUT/repro/photo-undo.js
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { click, tick, say, P, J, text, clone } = L;
const { importFile, photoKeys, listsOf, recs, recDiff } = require("./z4");
(async () => {
  const ST = P(fs.readFileSync(path.join(L.OUT, "out", "state-bnew.json"), "utf8"));
  const bk = fs.readFileSync(path.join(L.OUT, "out", "backup-b83.json"), "utf8");
  L.setClock("2026-12-14T09:00:00");
  const files = clone(ST.files), before = recs(listsOf(files));
  const h = await L.boot({ read: L.buildReader("new"), files, idb: clone(ST.idb), label: "phone" });
  const shown = async () => {
    L.openTank(h, "Planted 40"); await tick(300);
    const out = [...h.R().querySelectorAll("[data-thumb]")].filter((e) => e.querySelector("img")).map((e) => `${e.dataset.thumb.split(":")[0]}=${Buffer.from(e.querySelector("img").src.split(",")[1], "base64").toString().replace("JPEG:", "")}`);
    for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(20); }
    const all = await h.w.ARC.photos.all(); const per = {}; for (const x of all) per[x.key.split(":")[0]] = (per[x.key.split(":")[0]] || 0) + 1;
    return `${out.join(", ")} | photos ${all.length} ${J(per)}`;
  };
  say(`phone's own: ${await shown()}`);
  const r = await importFile(h, "siphon-backup-b83.json", bk);
  say(`import (${r.go}): ${r.msg}\n  now shows: ${await shown()}`);
  click(h, "dataopen", h.w.document); await tick(300);
  const u = [...h.w.document.querySelectorAll("button")].find((b) => /Undo Last Import/.test(b.textContent) && !b.classList.contains("hidden"));
  u.click(); await tick(500); if (/again/i.test(text(h.$a("msg"))) || /Tap Again/i.test(u.textContent)) { u.click(); await tick(600); }
  say(`Undo Last Import: ${text(h.$a("msg"))}`);
  click(h, "back", h.w.document); await tick(200);
  say(`  records vs before: ${recDiff(before, recs(listsOf(files))).length ? "DIFFERENT" : "identical"}\n  now shows: ${await shown()}`);
  click(h, "dataopen", h.w.document); await tick(300); say(`  data page: ${text(h.$a("onphone")).slice(0, 300)}`);
  fs.writeFileSync(path.join(L.OUT, "out", "photo-undo.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
