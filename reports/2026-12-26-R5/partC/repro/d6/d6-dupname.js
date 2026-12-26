// D6 Leaflitter: two bins with one name (a restored hand-made backup; the same happens after a sync, d6-sync-samename.js).
// One is Dairy Cow, one Rubber Ducky. Can the second be opened, and where does a log on it go?
//   REPO=<checkout> node d6-dupname.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t;
  const binIt = (n, id, d) => ({ summary: n, status: "needs_action", description: JSON.stringify({ id, added: "2026-12-01", ...d }) });
  const lists = { tanks: [binIt("Bin A", "bin-a1", { count: 10, guide: "laevis-dairy-cow" }), binIt("Bin A", "bin-a2", { count: 20, guide: "cubaris-rubber-ducky" })], log: [], supplies: [], deleted: [] };
  // R5: the app's own restore step first (More → Restore From A Backup File, after the file is picked)
  const text = JSON.stringify({ format: "isopod-backup", v: 1, made: null, lists: { bins: lists.tanks, log: [] } });
  if (w.IsoApp.restore) { const ok = await w.IsoApp.restore(text); await tick(60); console.log("app restore():", ok === false ? "refused · toast: " + t.toast() : "accepted · sheet open"); if (ok === false) { console.log("HELD  the backup with two bins named Bin A is refused; nothing on the phone changed: bins " + JSON.stringify(t.bins().map((x) => x.name))); process.exit(0); } }
  const FS = w.FishStore, parsed = FS.parseBackup(JSON.stringify({ format: FS.BACKUP_FORMAT, version: 1, exported: null, lists }));
  console.log("restore accepted:", parsed.ok, "skipped:", parsed.skipped.length);
  await w.IsoApp.store.importBackup(parsed); await w.IsoApp.store.load(); w.IsoApp.local.notify(); await tick(120);
  const tiles = t.$$("[data-open]").map((x) => x.dataset.open);
  console.log("colony tiles:", JSON.stringify(tiles));
  const tilesA = t.$$('[data-open="Bin A"]');
  await t.click(tilesA[1], 120);
  console.log("tapped the 2nd tile; the popup shows:", (t.$(".modal") || { textContent: "" }).textContent.replace(/\s+/g, " ").match(/Bin A ✕ [^·]*/) ? (t.$(".modal").textContent.replace(/\s+/g, " ").match(/\((Cubaris|Porcellio)[^)]*\)/) || ["?"])[0] : "?");
  t.type("#ev", "Count Update"); await tick(60); t.type("#qty", "77"); await t.click("#logbtn", 250);
  console.log("logged Count Update 77 from that popup:", t.toast());
  console.log("bins now:", t.bins().map((x) => `${x.name} ${x.d.guide} count=${x.d.count}`).join(" · "));
  console.log(t.bins().find((x) => x.d.id === "bin-a2").d.count === 77 ? "HELD (went to the Rubber Ducky bin)" : "MIXED  the Count meant for the Rubber Ducky bin landed on the Dairy Cow bin (or both show it)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
