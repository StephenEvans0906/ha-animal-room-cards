// Z4 step 4: downgrade. This build's Full Backup (photos, plants2 with a renamed and a removed plant, a treatment marked
// Dosed, tanks with `added`) imported into build 83 (and, for comparison, build 82):
//  D1. a fresh build-83 phone imports it: records, numbers, photos, Tank Map, plant photo; then build 83 edits (Edit Tank
//      count, Trim, Loss) and exports; this build imports that file on a fresh phone: nothing lost on the round trip.
//  D2. a build-83 phone with its own data imports it (Replace Everything), then Undo Last Import.
//  D3. build 83 started on this build's phone files and photo store (an older APK installed over this one).
//  D4. a fresh build-82 phone (no photos, no plants2) imports it, edits the tank, exports; back into this build.
// Run: REPO=<checkout> node OUT/repro/downgrade.js      (needs out/state-bnew.json: make.js new)
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { act, set, click, tick, say, P, J, text, clone } = L;
const { problems, flag, listsOf, recs, recDiff, inspect, prompts, importFile, photoKeys } = require("./z4");
if (!fs.existsSync(path.join(L.OUT, "out", "state-bnew.json"))) require("child_process").execFileSync(process.execPath, [path.join(__dirname, "make.js"), "new"], { stdio: "ignore", env: process.env });
const ST = P(fs.readFileSync(path.join(L.OUT, "out", "state-bnew.json"), "utf8"));
const ST83 = fs.existsSync(path.join(L.OUT, "out", "state-b83.json")) ? P(fs.readFileSync(path.join(L.OUT, "out", "state-b83.json"), "utf8")) : null;
const closeAll = async (h) => { for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(30); } };
const tankRec = (files, name) => P(listsOf(files).tanks.find((x) => x.summary === name).description);
const plants = (t) => (t.plants2 || []).map((p) => `${p.name}${p.gone ? " (gone " + p.gone + ")" : ""}${p.names ? " was " + p.names.join("/") : ""} [${p.cells.join("")}|${p.tags.join("+")}]`);
async function exportFrom(h) {
  await closeAll(h); click(h, "exportopen"); await tick(200); click(h, "ex_json"); await tick(600);
  const n = Object.keys(h.files).filter((k) => /^exports\/siphon-backup-.*\.json$/.test(k)).pop(); await closeAll(h);
  return h.files[n];
}

(async () => {
  const newRead = L.buildReader("new");
  // ---- this build's backup ----
  L.setClock("2026-12-14T09:00:00");
  const n0 = await L.boot({ read: newRead, files: clone(ST.files), idb: clone(ST.idb), label: "new" });
  L.openTank(n0, "Planted 40"); await tick(100);
  await act(n0, "Edit Tank: rename Rotala rotundifolia → Rotala H'ra, remove Salvinia", async () => {
    click(n0, "editbtn"); await tick(100);
    const open = (re) => [...n0.R().querySelectorAll("[data-plopen]")].find((b) => re.test(b.textContent)).click();
    open(/Rotala/); await tick(40); set(n0, "pl_name", "Rotala H'ra"); click(n0, "pl_done"); await tick(40);
    open(/Salvinia/); await tick(40); click(n0, "pl_rm"); await tick(40);
    click(n0, "edsave");
  }, { wait: 500 });
  await closeAll(n0);
  const bk = await exportFrom(n0);
  fs.writeFileSync(path.join(L.OUT, "out", "backup-new-downgrade.json"), bk);
  const nv = await inspect(n0, "new");
  const t40 = tankRec(n0.files, "Planted 40");
  say(`this build's backup: ${(bk.length / 1024).toFixed(1)} KB, photos ${(P(bk).photos || []).length}, Planted 40 plants: ${plants(t40).join("; ")}, added=${t40.added}`);
  say(`  numbers: ${J(nv.numbers)}`);
  const bl = P(bk).lists, bkRecs = recs({ tanks: bl.tanks, log: bl.log, supplies: bl.supplies, deleted: bl.deleted });

  // ---- D1 ----
  for (const B of [83, 82]) {
    say(`\n=== D${B === 83 ? 1 : 4}. a fresh build-${B} phone imports this build's backup ===`);
    L.setClock("2026-12-14T10:00:00");
    const g = await L.boot({ read: L.buildReader(B), files: {}, label: `b${B} fresh` });
    const r = await importFile(g, "siphon-backup-new.json", bk);
    say(`  preview: ${r.prev}\n  ${r.go} → ${r.msg}\n  prompts ${J(prompts(g, `b${B} import`))} errors ${J(g.errors)}`);
    const d = recDiff(bkRecs, recs(listsOf(g.files)));
    say(`  records vs the backup: ${d.length ? d.join("\n    ") : "identical (every field kept)"}`); if (d.length) flag("DATA", `D b${B}: import changed records: ${d.length}`);
    const v = await inspect(g, `b${B}`);
    const dn = L.diffNumbers(nv.numbers, v.numbers); say(`  numbers vs this build: ${dn.join("; ") || "equal"} | money ${v.money === nv.money ? "same" : "DIFFERENT " + v.money}`); if (dn.length) flag("DATA", `D b${B}: numbers differ: ${dn.join("; ")}`);
    const ph = g.w.ARC && g.w.ARC.photos ? await photoKeys(g) : null;
    say(`  photos on the phone: ${ph ? ph.length : `(build ${B} has no photos)`} | thumbs ${v.tanks["Planted 40"] && v.tanks["Planted 40"].thumbs}`);
    if (B === 83 && (!ph || ph.length !== (P(bk).photos || []).length)) flag("DATA", `D b83: photos not restored (${ph && ph.length})`);
    for (const [n, t] of Object.entries(v.tanks)) if (t.toasts.length || t.review) say(`  ${n}: ${J(t.toasts)} ${t.review}`);
    // Tank Map and the plant's history with its photo (83)
    L.openTank(g, "Planted 40"); await tick(150);
    const tm = [...g.R().querySelectorAll(".sect2, .sect")].find((x) => /Tank Map/.test(x.textContent));
    say(`  Tank Map: ${tm ? text(tm.parentElement).match(/Tank Map.{0,300}/)?.[0] : "(none)"}`);
    const ph1 = [...g.R().querySelectorAll("[data-plhist]")].find((b) => /Rotala/.test(b.textContent));
    if (ph1) { ph1.click(); await tick(200); say(`  Rotala history: ${text(g.R().querySelector(".plhist")).slice(0, 200)} | photo ${g.R().querySelector(".plhist [data-thumb] img") ? "shown" : "not shown"}`); }
    await closeAll(g);
    // build B edits: Edit Tank (Otocinclus 5 → 6), Trim, Loss 1 Neon
    L.setClock("2026-12-14T11:00:00");
    L.openTank(g, "Planted 40"); await tick(100);
    await act(g, `b${B}: Edit Tank Otocinclus 5 → 6`, async () => { click(g, "editbtn"); await tick(100); const row = [...g.R().querySelectorAll("#rows_ls .erow")].find((x) => x.querySelector(".r-name").value === "Otocinclus"); row.querySelector(".r-count").value = "6"; click(g, "edsave"); }, { wait: 500 });
    await closeAll(g); L.openTank(g, "Planted 40"); await tick(100);
    await act(g, `b${B}: Trim`, async () => { const tf = g.R().querySelector("[data-trimform]"); if (tf) { tf.click(); await tick(); const b = [...g.R().querySelectorAll("[data-trimpl]")][0]; if (b) { b.click(); await tick(); } } else { set(g, "ev", "trim", "change"); await tick(); } click(g, "logbtn"); }, { wait: 400 });
    await closeAll(g); L.openTank(g, "Planted 40"); await tick(100);
    await act(g, `b${B}: Loss 1 Neon Tetra`, async () => { set(g, "ev", "loss", "change"); await tick(); if (g.$("f_what_sel")) set(g, "f_what_sel", "Neon Tetra", "change"); await tick(); set(g, "f_count", "1"); click(g, "logbtn"); }, { wait: 400 });
    await closeAll(g);
    const t2 = tankRec(g.files, "Planted 40");
    const lost = []; for (const k of Object.keys(t40)) if (!(k in t2)) lost.push(k);
    const pl2 = J((t2.plants2 || []).map((p) => ({ ...p }))), pl1 = J((t40.plants2 || []).map((p) => ({ ...p })));
    say(`  after build ${B}'s edits: tank fields dropped: ${lost.join(", ") || "none"}; plants2 ${pl1 === pl2 ? "unchanged" : `CHANGED\n    was ${pl1}\n    now ${pl2}`}`);
    if (lost.length) flag("DATA", `D b${B}: Edit Tank in build ${B} dropped ${lost.join(", ")}`);
    const bk2 = await exportFrom(g);
    say(`  build ${B}'s export: ${(bk2.length / 1024).toFixed(1)} KB, photos ${(P(bk2).photos || []).length}`);
    // back to this build
    const h = await L.boot({ read: newRead, files: {}, label: `new from b${B}` });
    const r2 = await importFile(h, "siphon-backup-from-old.json", bk2);
    say(`  this build imports it: ${r2.go} → ${r2.msg} | prompts ${J(prompts(h, "back"))}`);
    const v2 = await inspect(h, `new from b${B}`);
    const want = { ...nv.numbers, "Planted 40 / Otocinclus": 6, "Planted 40 / Neon Tetra": nv.numbers["Planted 40 / Neon Tetra"] - 1 };
    const dn2 = L.diffNumbers(want, v2.numbers); say(`  numbers vs expected: ${dn2.join("; ") || "equal"}`); if (dn2.length) flag("DATA", `D b${B} round trip: ${dn2.join("; ")}`);
    const t3 = tankRec(h.files, "Planted 40");
    say(`  Planted 40 plants now: ${plants(t3).join("; ")} | photos ${(await photoKeys(h)).length} | added=${t3.added}`);
    if (J((t3.plants2 || []).map((p) => [p.id, p.name, p.gone || "", J(p.names || [])])) !== J((t40.plants2 || []).map((p) => [p.id, p.name, p.gone || "", J(p.names || [])]))) flag("DATA", `D b${B} round trip: plants changed`);
    if ((await photoKeys(h)).length !== (P(bk).photos || []).length) flag(B === 82 ? "CHECK" : "DATA", `D b${B} round trip: photos ${(await photoKeys(h)).length} of ${(P(bk).photos || []).length}`);
    const treat = listsOf(h.files).log.map((x) => P(x.description)).find((x) => x.type === "treat");
    say(`  treatment entry: dosed=${treat && treat.dosed}`);
    for (const [n, t] of Object.entries(v2.tanks)) if (t.toasts.length) say(`  ${n}: ${J(t.toasts)}`);
  }

  // ---- D2 ----
  if (ST83) {
    say(`\n=== D2. a build-83 phone with its own data imports this build's backup, then Undo Last Import ===`);
    const files = clone(ST83.files);
    const before = recs(listsOf(files));
    const g = await L.boot({ read: L.buildReader(83), files, idb: clone(ST83.idb), label: "b83 own" });
    const ph0 = await photoKeys(g);
    const r = await importFile(g, "siphon-backup-new.json", bk);
    say(`  ${r.prev.slice(0, 300)}\n  ${r.go} → ${r.msg}`);
    say(`  photos: ${ph0.length} → ${(await photoKeys(g)).length} (both sets: ${J((await photoKeys(g)))})`);
    click(g, "dataopen", g.w.document); await tick(300);
    const u = [...g.w.document.querySelectorAll("button")].find((b) => /Undo Last Import/.test(b.textContent) && !b.classList.contains("hidden"));
    if (!u) flag("BROKEN", "D2: no Undo Last Import after Replace Everything");
    else { u.click(); await tick(500); if (/again|sure/i.test(text(g.$a("msg"))) || /Tap Again/i.test(u.textContent)) { u.click(); await tick(600); } say(`  Undo Last Import: ${text(g.$a("msg")).slice(0, 200)} | dialogs ${J(g.dialogs)}`); }
    click(g, "back", g.w.document); await tick(200);
    const d = recDiff(before, recs(listsOf(files))); say(`  records vs before the import: ${d.length ? d.join("\n    ") : "identical"}`); if (d.length) flag("DATA", `D2: Undo Last Import didn't bring the build-83 data back (${d.length})`);
  }

  // ---- D3 ----
  say(`\n=== D3. build 83 started on this build's phone files and photos ===`);
  {
    const files = clone(ST.files), before = recs(listsOf(files));
    const g = await L.boot({ read: L.buildReader(83), files, idb: clone(ST.idb), label: "b83 on new files" });
    await tick(300);
    say(`  start: toasts ${J(g.toasts)} errors ${J(g.errors)} prompts ${J(prompts(g, "D3"))}`);
    const d = recDiff(before, recs(listsOf(files))); say(`  records changed by starting: ${d.length ? d.join("\n    ") : "none"}`);
    const v = await inspect(g, "D3"); const nv0 = await inspect(await L.boot({ read: newRead, files: clone(ST.files), idb: clone(ST.idb), label: "new ref" }), "new ref");
    say(`  numbers vs this build: ${L.diffNumbers(nv0.numbers, v.numbers).join("; ") || "equal"} | photos ${(await photoKeys(g)).length}`);
    if (L.diffNumbers(nv0.numbers, v.numbers).length) flag("DATA", "D3: build 83 shows other numbers on this build's files");
    for (const [n, t] of Object.entries(v.tanks)) if (t.toasts.length) say(`  ${n}: ${J(t.toasts)}`);
  }
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", "downgrade.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); fs.writeFileSync(path.join(L.OUT, "out", "downgrade.txt"), L.log.join("\n") + "\nFAILED " + (e.stack || e) + "\n"); process.exit(1); });
