// Step C extras on build 83 (REPO): the corners of the upgrade path a new user can wander into.
//  1. Import the build-82 file with 📋 Paste Backup (the other import button); what the data page shows afterwards.
//  2. The review panel is up and the user taps Save without choosing (and Cancel).
//  3. A plant photo taken during the review (after "Use These", before Save), then Cancel: where does the photo go?
//  4. Shrimp 10 after "Use These": what the Tank Map shows when the note had no section words.
//  5. The old Plants note after the review: shown, editable, searchable?
//  6. Restore the build-82 file again after reviewing + a plant photo, then review again: does the photo come back?
// Run: REPO=/root/w/w1w-C node /root/w/w1-C/repro/c_extra.js
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const L = require("./lib");
const { act, set, click, openTank, tick, say, P, J, text, modal, tanks, photosOf, vis } = L;
const BK = path.join(L.OUT, "out", "backup82.json");
if (!fs.existsSync(BK)) cp.execFileSync(process.execPath, [path.join(__dirname, "a_make82.js")], { stdio: "ignore", env: process.env });

(async () => {
  const read = L.newReader(), bk = fs.readFileSync(BK, "utf8");
  L.setClock("2026-12-19T10:00:00");
  const h = await L.boot({ read, files: {}, label: "phone" });
  say("=== 1. 📋 Paste Backup ===");
  await act(h, "⚙️ Backup & Phone Data", () => click(h, "dataopen", h.w.document), { expectToast: false });
  await act(h, "📋 Paste Backup", () => click(h, "pasteopen", h.w.document), { expectToast: false });
  await act(h, "paste + Check Backup", () => { set(h, "pastetext", bk, "input", h.w.document); click(h, "pastego", h.w.document); }, { expectToast: false, wait: 200 });
  say("    preview:", text(h.$a("preview")));
  await act(h, "Import", () => click(h, "pgo", h.w.document), { expectToast: false, wait: 800 });
  say("    message:", text(h.$a("msg")));
  const shown = ["restore", "restore_hint", "autorestore", "autoshare", "back"].filter((id) => vis(h, id)).map((id) => `${id}="${text(h.$a(id)).slice(0, 120)}"`);
  say("    visible on the data page after a first import on an empty phone:", shown.join(" | "));
  say("    'On This Phone' text:", text(h.$a("c_detail")), "| auto:", text(h.$a("auto_info")));
  click(h, "back", h.w.document); await tick();
  click(h, "searchbtn"); await tick(); set(h, "sq", "rotala"); await tick(300);
  say("    Search 'rotala' right after the import (before any review):", text(h.$("sres")));
  click(h, "close"); await tick();

  say("\n=== 2. review up, Save without choosing; Cancel ===");
  openTank(h, "Planted 40"); await tick();
  click(h, "plreview"); await tick();
  await act(h, "Save (review still up, nothing chosen)", () => click(h, "edsave"), { wait: 500 });
  say("    plants2 now:", J(tanks(h).find((x) => x.name === "Planted 40").plants2), "| popup:", text(h.R().querySelector(".mtitle")));
  if (!h.$("ov")) { openTank(h, "Planted 40"); await tick(); }
  say("    review still offered?", !!h.$("plreview"));
  click(h, "plreview"); await tick();
  await act(h, "Use These, then Cancel", async () => { click(h, "pl_use"); await tick(); click(h, "edcancel"); }, { wait: 300 });
  say("    after Cancel:", h.$("ov") ? text(h.R().querySelector(".mtitle")) : "(closed)", "| plants2:", J(tanks(h).find((x) => x.name === "Planted 40").plants2));

  say("\n=== 3. plant photo during the review, then Cancel ===");
  if (!h.$("plreview")) { if (h.$("close")) { click(h, "close"); await tick(); } openTank(h, "Planted 40"); await tick(); }
  click(h, "plreview"); await tick();
  click(h, "pl_use"); await tick();
  const row = [...h.R().querySelectorAll("[data-plopen]")][0];
  await act(h, `open ${text(row)}`, () => row.click(), { expectToast: false });
  const pb = h.R().querySelector(".pled .phbtn");
  say("    photo button in the plant editor during review:", pb ? `${pb.getAttribute("aria-label")} → ${pb.dataset.photo}` : "(none)");
  if (pb) { h.nextPhoto = L.fileOf(h, "rotala-review.jpg"); await act(h, "📷 (plant, unsaved list)", () => pb.click(), { wait: 300 }); }
  await act(h, "Cancel Edit Tank", () => click(h, "edcancel"), { expectToast: false, wait: 300 });
  const after3 = await photosOf(h);
  say("    photos on phone:", after3.map((x) => x.key).join(", "), "| plants2 saved:", J(tanks(h).find((x) => x.name === "Planted 40").plants2));
  if (h.$("close")) { click(h, "close"); await tick(); }
  await act(h, "⬇️ Export (to see the orphan line)", () => click(h, "exportopen"), { expectToast: false, wait: 400 });
  say("    Export popup:", modal(h));
  if (h.$("close")) { click(h, "close"); await tick(); }
  // review again and save: does that photo come back on the same plant?
  openTank(h, "Planted 40"); await tick(); click(h, "plreview"); await tick(); click(h, "pl_use"); await tick();
  await act(h, "review again, Use These, Save", () => click(h, "edsave"), { wait: 500 });
  if (!h.$("ov")) { openTank(h, "Planted 40"); await tick(300); }
  await tick(200);
  say("    plant thumbs painted:", [...h.R().querySelectorAll("[data-thumb^='plant:']")].map((e) => `${e.dataset.thumb}:${e.querySelector("img") ? "img" : "empty"}`).slice(0, 3).join(" "), "| photo key was", after3.map((x) => x.key).join(","));

  say("\n=== 4. Shrimp 10 Tank Map after Use These (no section words in the note) ===");
  if (h.$("close")) { click(h, "close"); await tick(); }
  openTank(h, "Shrimp 10"); await tick(); click(h, "plreview"); await tick(); click(h, "pl_use"); await tick(); click(h, "edsave"); await tick(500);
  if (!h.$("ov")) { openTank(h, "Shrimp 10"); await tick(); }
  const tmS = [...h.R().querySelectorAll(".sect, .stitle, .sh")].find((x) => /Tank Map/.test(x.textContent));
  say("    Tank Map:", tmS ? text(tmS.parentElement).replace(/^.*Tank Map/, "Tank Map").slice(0, 600) : "(none)");

  say("\n=== 5. the old Plants note after the review ===");
  const info = [...h.R().querySelectorAll(".kv")].map(text).filter((x) => /^Plants/.test(x));
  say("    tank popup rows:", J(info));
  click(h, "editbtn"); await tick();
  say("    an editable Plants note box in Edit Tank?", !!h.$("ed_plants"), "| More Notes summary:", text(h.R().querySelector("details.morenotes summary")));
  click(h, "edcancel"); await tick();
  if (h.$("close")) { click(h, "close"); await tick(); }
  click(h, "searchbtn"); await tick();
  const sq = h.$("sq"); if (sq) { set(h, "sq", "trimming"); await tick(300); say("    search 'trimming' (a word only in the note and the bogus plant):", text(h.$("sres")).slice(0, 300)); set(h, "sq", "kedagang"); await tick(300); say("    search 'kedagang' (only in a plant's note):", text(h.$("sres")).slice(0, 300)); }
  if (h.$("close")) { click(h, "close"); await tick(); }

  say("\n=== 6. restore the build-82 file over the reviewed tanks, review again ===");
  openTank(h, "Planted 40"); await tick();
  const histBtn = [...h.R().querySelectorAll("[data-plhist]")].find((b) => /Ludwigia/.test(b.textContent));
  histBtn.click(); await tick();
  h.nextPhoto = L.fileOf(h, "ludwigia.jpg"); await act(h, "📷 Ludwigia (history)", () => h.R().querySelector(".plhist .phbtn").click(), { wait: 300 });
  const ludKey = (await photosOf(h)).find((x) => /plant:/.test(x.key) && x.data.includes(Buffer.from("JPEG:ludwigia.jpg").toString("base64").slice(0, 12))) || {};
  click(h, "close"); await tick();
  await act(h, "⚙️ Backup & Phone Data", () => click(h, "dataopen", h.w.document), { expectToast: false });
  L.pickBackupFile(h, "siphon-backup-2026-12-18.json", bk); await tick(300);
  say("    preview:", text(h.$a("preview")));
  await act(h, `Tap "${text(h.$a("pgo"))}"`, () => click(h, "pgo", h.w.document), { expectToast: false, wait: 800 });
  click(h, "back", h.w.document); await tick();
  openTank(h, "Planted 40"); await tick(); click(h, "plreview"); await tick(); click(h, "pl_use"); await tick(); click(h, "edsave"); await tick(500);
  if (!h.$("ov")) { openTank(h, "Planted 40"); await tick(300); }
  await tick(200);
  const lud = tanks(h).find((x) => x.name === "Planted 40").plants2.find((p) => /Ludwigia/.test(p.name));
  say(`    Ludwigia's photo key before: ${ludKey.key} | Ludwigia's id now: ${lud && lud.id} | photo shows? ${[...h.R().querySelectorAll("[data-thumb]")].some((e) => e.dataset.thumb === ludKey.key && e.querySelector("img"))}`);
  click(h, "close"); await tick();
  await act(h, "⬇️ Export", () => click(h, "exportopen"), { expectToast: false, wait: 400 });
  say("    Export popup:", modal(h));
  say("\nerrors:", J(h.errors));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
