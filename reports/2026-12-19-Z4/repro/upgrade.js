// Z4 step 2: upgrade build N's local data and backup to this build (REPO), and sync with a fake Home Assistant.
//  A. In place: this build boots on build N's phone files and photo store (out/state-b<N>.json, made by make.js).
//     Every tank is opened (archived too), the Money popup, the plant review is run where it's offered (Use These → Save),
//     then one new entry and the delete of the old build's Edit Tank Count. Checked: no record changed on start, every
//     livestock number, log count, photos and plants the same as build N showed, nothing doubled.
//  B. A fresh phone with this build imports out/backup-b<N>.json (📂 Import File), and the same file again on the
//     upgraded phone A (doubling?).
//  C. Home Assistant: build N signs in to an empty fake HA and does its first sync (OK); then this build starts on those
//     files and syncs; the dashboard card (this build) opens on HA's lists. One Loss on the dashboard, one Added on the
//     phone, sync: every copy must agree, nothing counted twice.
// Every native dialog, sync plan and visible panel is checked for a way to answer it.
// Run: REPO=<checkout> node OUT/repro/upgrade.js 82|83|84|85     (needs out/state-b<N>.json: make.js N)
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { act, set, click, clickSel, openTank, tick, say, P, J, text, clone } = L;
const N = Number(process.argv[2] || 82);
if (!fs.existsSync(path.join(L.OUT, "out", `state-b${N}.json`))) require("child_process").execFileSync(process.execPath, [path.join(__dirname, "make.js"), String(N)], { stdio: "ignore", env: process.env });
const ST = P(fs.readFileSync(path.join(L.OUT, "out", `state-b${N}.json`), "utf8"));
const BK = fs.readFileSync(path.join(L.OUT, "out", `backup-b${N}.json`), "utf8");
const { problems, flag, listsOf, recs, recDiff, moneyOf, inspect, prompts, importFile, photoKeys, oldPhotoKeys } = require("./z4");
const plantsOf = (lists) => Object.fromEntries(lists.tanks.map((it) => { const d = P(it.description); return [it.summary, Array.isArray(d.plants2) ? d.plants2.map((p) => `${p.id}:${p.name}:${(p.cells || []).join("")}:${(p.tags || []).join("+")}${p.gone ? ":gone" : ""}`).sort() : null]; }));

(async () => {
  const newRead = L.buildReader("new"), oldRead = L.buildReader(N);
  say(`Upgrade from build ${N} (${L.BUILDS[N]}) to ${require("child_process").execFileSync("git", ["-C", L.REPO, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim()}`);
  const oldLists = listsOf(ST.files), oldRecs = recs(oldLists);
  // what build N itself shows on its own data
  L.setClock("2026-12-13T09:00:00");
  const o = await L.boot({ read: oldRead, files: clone(ST.files), idb: clone(ST.idb), label: `build ${N}` });
  const oldView = await inspect(o, `build ${N}`);
  say(`build ${N} shows: ${J(oldView.numbers)}\n  money: ${oldView.money}`);
  const oldPh = oldPhotoKeys(ST.idb);

  // ===== A. in place =====
  say(`\n=== A. this build starts on build ${N}'s phone (local data, ${oldLists.log.length} log entries, ${oldPh.length} photos) ===`);
  const files = clone(ST.files);
  const h = await L.boot({ read: newRead, files, idb: clone(ST.idb), label: "A new" });
  await tick(300);
  say("  start-up toasts:", J(h.toasts), "| errors:", J(h.errors), "| prompts:", J(prompts(h, "A start")));
  const d0 = recDiff(oldRecs, recs(listsOf(files)));
  say(`  records changed by starting: ${d0.length ? "\n    " + d0.join("\n    ") : "none"}`);
  if (d0.length) flag("CHECK", `A: starting this build changed ${d0.length} record(s)`);
  const v = await inspect(h, "A");
  const dn = L.diffNumbers(oldView.numbers, v.numbers);
  say(`  numbers vs build ${N}: ${dn.length ? dn.join("; ") : "all equal"}`); if (dn.length) flag("DATA", `A: livestock numbers moved: ${dn.join("; ")}`);
  say(`  money vs build ${N}: ${v.money === oldView.money ? "same" : `build ${N}: ${oldView.money} | now: ${v.money}`}`); if (v.money !== oldView.money) flag("CHECK", "A: Money popup amounts differ");
  const tl = v.tileText.map((x, i) => (x === oldView.tileText[i] ? null : `    build ${N}: ${oldView.tileText[i]}\n    now:      ${x}`)).filter(Boolean);
  say(`  main-page tiles vs build ${N}: ${tl.length ? "\n" + tl.join("\n") : "same text"}`);
  for (const [n, t] of Object.entries(v.tanks)) say(`  ${n}: review=${J(t.review)} thumbs=${t.thumbs || "-"} toasts=${J(t.toasts)}`);
  const ph = await photoKeys(h);
  say(`  photos: ${ph.length} (build ${N}: ${oldPh.length})${J(ph) === J(oldPh) ? " same keys" : ` DIFFERENT: ${J(ph)} vs ${J(oldPh)}`}`); if (J(ph) !== J(oldPh)) flag("DATA", "A: photo store changed");
  say(`  prompts: ${J(prompts(h, "A after opening"))}`);
  // plant review wherever it's offered
  for (const [n, t] of Object.entries(v.tanks)) {
    if (!t.review) continue;
    openTank(h, n); await tick(100);
    const want = Number((t.review.match(/Check (\d+)/) || [])[1]);
    await act(h, `${n}: ${t.review}`, () => click(h, "plreview"), { expectToast: false });
    const rows = [...h.R().querySelectorAll(".plreview .kv")].map(text);
    say(`    review shows ${rows.length} rows: ${rows.join(" | ").slice(0, 400)}`);
    await act(h, `Tap "${text(h.$("pl_use"))}"`, () => click(h, "pl_use"), { expectToast: false });
    await act(h, "Save", () => click(h, "edsave"), { wait: 500 });
    const t2 = P(listsOf(files).tanks.find((x) => x.summary === n).description);
    say(`    saved plants2: ${Array.isArray(t2.plants2) ? t2.plants2.length : "none"} (review said ${want}); note kept: ${!!t2.plants}`);
    if (!Array.isArray(t2.plants2) || t2.plants2.length !== want) flag("BROKEN", `A: plant review on ${n} saved ${Array.isArray(t2.plants2) ? t2.plants2.length : "nothing"} of ${want}`);
    for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(30); }
  }
  const v2 = await inspect(h, "A after review");
  const dn2 = L.diffNumbers(oldView.numbers, v2.numbers); if (dn2.length) flag("DATA", `A after plant review: numbers moved: ${dn2.join("; ")}`);
  const dRev = recDiff(oldRecs, recs(listsOf(files))).filter((x) => !/\.plants2:/.test(x));
  say(`  records changed after review (other than plants2): ${dRev.length ? "\n    " + dRev.join("\n    ") : "none"}`);
  // one new entry and the old build's Edit Tank Count deleted
  L.setClock("2026-12-13T10:00:00");
  openTank(h, "Planted 40"); await tick(100);
  await act(h, "Planted 40: Loss 1 Neon Tetra (this build)", async () => { set(h, "ev", "loss", "change"); await tick(); if (h.$("f_what_sel")) set(h, "f_what_sel", "Neon Tetra", "change"); await tick(); set(h, "f_count", "1"); click(h, "logbtn"); }, { wait: 400 });
  for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(30); }
  openTank(h, "Planted 40"); await tick(100);
  const cnt = [...h.R().querySelectorAll("[data-del]")].find((b) => /Count/.test(b.closest(".logline").textContent) && /Otocinclus/.test(b.closest(".logline").textContent));
  if (cnt) { const uid = cnt.dataset.del; await act(h, `Delete build ${N}'s Edit Tank Count (Otocinclus 3 → 5)`, async () => { cnt.click(); await tick(1100); [...h.R().querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid).click(); }, { wait: 400 }); }
  else say("    (no Otocinclus Count entry in Recent)");
  for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(30); }
  const v3 = await inspect(h, "A after new entries");
  say(`  after Loss 1 Neon + delete Count: ${L.diffNumbers(oldView.numbers, v3.numbers).join("; ")}`);
  const neonOld = oldView.numbers["Planted 40 / Neon Tetra"], neonNow = v3.numbers["Planted 40 / Neon Tetra"];
  if (neonNow !== neonOld - 1) flag("DATA", `A: Neon after one Loss: ${neonOld} -> ${neonNow} (expected ${neonOld - 1})`);
  if (v3.numbers["Planted 40 / Otocinclus"] !== 3) flag("DATA", `A: Otocinclus after deleting the hand Count 3 → 5: ${v3.numbers["Planted 40 / Otocinclus"]} (expected 3, the number before it)`);

  // ===== B. backup =====
  say(`\n=== B. fresh phone with this build imports backup-b${N}.json ===`);
  L.setClock("2026-12-13T11:00:00");
  const g = await L.boot({ read: newRead, files: {}, label: "B fresh" });
  const r1 = await importFile(g, `siphon-backup-b${N}.json`, BK);
  say(`  preview: ${r1.prev}\n  button: ${r1.go}\n  message: ${r1.msg}`);
  say(`  prompts: ${J(prompts(g, "B import"))}`);
  const bl = P(BK).lists;
  const dB = recDiff(recs({ tanks: bl.tanks, log: bl.log, supplies: bl.supplies, deleted: bl.deleted }), recs(listsOf(g.files)));
  say(`  records vs the backup: ${dB.length ? "\n    " + dB.join("\n    ") : "identical"}`); if (dB.length) flag("CHECK", `B: import changed ${dB.length} record(s)`);
  const vB = await inspect(g, "B");
  const dnB = L.diffNumbers(oldView.numbers, vB.numbers); say(`  numbers vs build ${N}: ${dnB.length ? dnB.join("; ") : "all equal"}`); if (dnB.length) flag("DATA", `B: numbers moved: ${dnB.join("; ")}`);
  say(`  money: ${vB.money === oldView.money ? "same" : vB.money}`);
  const phB = await photoKeys(g); say(`  photos: ${phB.length} ${J(phB) === J(oldPh) ? "same keys" : "DIFFERENT " + J(phB)}`); if (J(phB) !== J(oldPh)) flag("DATA", "B: photos differ from the backup");
  for (const [n, t] of Object.entries(vB.tanks)) if (t.thumbs) say(`  ${n} thumbs: ${t.thumbs}`);
  const r2 = await importFile(g, `siphon-backup-b${N}.json`, BK);
  say(`  same file again: ${r2.go} → ${r2.msg}; log ${listsOf(g.files).log.length} (backup ${bl.log.length}); photos ${(await photoKeys(g)).length}`);
  if (listsOf(g.files).log.length !== bl.log.length) flag("DATA", "B: second import changed the log size");
  say(`  the upgraded phone A imports the same backup:`);
  const nA = listsOf(files).log.length;
  const r3 = await importFile(h, `siphon-backup-b${N}.json`, BK);
  say(`    ${r3.prev.slice(0, 300)}\n    ${r3.go} → ${r3.msg}; log ${nA} → ${listsOf(files).log.length}; photos ${(await photoKeys(h)).length}; prompts ${J(prompts(h, "A import"))}`);
  const vA2 = await inspect(h, "A after import"); say(`    numbers vs build ${N}: ${L.diffNumbers(oldView.numbers, vA2.numbers).join("; ") || "all equal"}`);

  // ===== C. Home Assistant =====
  say(`\n=== C. build ${N} signed in to Home Assistant, then this build ===`);
  L.setClock("2026-12-13T12:00:00");
  const ha = L.fakeHA({});
  const cf = clone(ST.files);
  const oh = await L.boot({ read: oldRead, files: cf, idb: clone(ST.idb), label: `C build ${N}`, ha });
  await oh.idle();
  say(`  build ${N} first sync: ${oh.syncline()} | prompts: ${J(prompts(oh, "C old first sync"))}`);
  if (!oh.w.document.getElementById("sync_plan").classList.contains("hidden")) { oh.$a("sp_go").click(); await oh.idle(); }
  await tick(4500); await oh.idle();
  say(`  after OK: ${oh.syncline()} | HA has ${ha.lists.tanks.length} tanks, ${ha.lists.log.length} log`);
  const haOld = L.numbers(ha.lists);
  const w0 = ha.writes.length;
  // this build on the same files and HA
  L.setClock("2026-12-13T13:00:00");
  const nh = await L.boot({ read: newRead, files: cf, idb: clone(ST.idb), label: "C new", ha });
  await nh.idle(); await tick(4500); await nh.idle();
  const pr = prompts(nh, "C new start");
  say(`  this build's start-up sync: ${nh.syncline()} | prompts: ${J(pr)} | toasts: ${J(nh.toasts)} | errors: ${J(nh.errors)}`);
  if (!nh.w.document.getElementById("sync_plan").classList.contains("hidden")) { flag("CHECK", `C: this build asked for OK on its first sync after the upgrade: ${pr.join(" ")}`); nh.$a("sp_go").click(); await nh.idle(); await tick(4500); await nh.idle(); }
  const upW = ha.writes.slice(w0).map((x) => `${x.service} ${x.entity} ${x.item || ""} ${x.desc ? x.desc.slice(0, 120) : ""}`);
  say(`  HA writes caused by the upgrade: ${upW.length}${upW.length ? "\n    " + upW.slice(0, 12).join("\n    ") : ""}`);
  const vC = await inspect(nh, "C phone");
  const phN = vC.numbers, haN = L.numbers(ha.lists);
  say(`  phone vs build ${N}: ${L.diffNumbers(oldView.numbers, phN).join("; ") || "equal"} | HA vs before: ${L.diffNumbers(haOld, haN).join("; ") || "equal"}`);
  if (L.diffNumbers(oldView.numbers, phN).length) flag("DATA", `C: phone numbers moved at the upgrade sync`);
  if (L.diffNumbers(haOld, haN).length) flag("DATA", `C: HA numbers moved at the upgrade sync: ${L.diffNumbers(haOld, haN).join("; ")}`);
  const dPH = recDiff(recs({ tanks: ha.lists.tanks, log: ha.lists.log, supplies: ha.lists.supplies }), recs({ tanks: listsOf(cf).tanks, log: listsOf(cf).log, supplies: listsOf(cf).supplies }));
  say(`  phone vs HA records: ${dPH.length ? dPH.slice(0, 8).join("\n    ") : "identical"}`); if (dPH.length) flag("DATA", `C: phone and HA differ after the upgrade sync (${dPH.length})`);
  // the dashboard (this build) on HA's lists
  const d = await L.dashboard(newRead, ha);
  const dashN = {}; for (const t of d.c._model().tanks) for (const r of t.livestock || []) dashN[`${t.name} / ${r.name}`] = r.count;
  say(`  dashboard vs phone: ${L.diffNumbers(phN, dashN).join("; ") || "equal"}`); if (L.diffNumbers(phN, dashN).length) flag("DATA", "C: dashboard shows other numbers than the phone");
  for (const b of [...d.R.querySelectorAll("[data-open]")]) { b.click(); await tick(40); if (/Can't Show This One/.test(text(d.R.querySelector(".modal")))) flag("BROKEN", `C dashboard: ${text(b)} can't show`); const x = d.R.getElementById("close"); if (x) { x.click(); await tick(20); } }
  if (d.errors.length) flag("BROKEN", `C dashboard errors: ${d.errors.join(" | ")}`);
  // dashboard: Loss 1 Neon; phone: Added 2 Neon; sync
  const open = (R, name) => [...R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)).click();
  open(d.R, "Planted 40"); await tick(80);
  const sel = (R, id, v, ev = "change") => { const el = R.getElementById(id); el.value = v; el.dispatchEvent(new d.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new d.w.Event("change", { bubbles: true })); };
  sel(d.R, "ev", "loss"); await tick(60); if (d.R.getElementById("f_what_sel")) { sel(d.R, "f_what_sel", "Neon Tetra"); await tick(40); } sel(d.R, "f_count", "1", "input"); d.R.getElementById("logbtn").click(); await tick(400);
  say(`  dashboard Loss 1 Neon: ${d.toasts.slice(-1)[0]}`);
  openTank(nh, "Planted 40"); await tick(100);
  await act(nh, "phone: Added 2 Neon Tetra", async () => { set(nh, "ev", "added", "change"); await tick(); if (nh.$("f_what_sel")) set(nh, "f_what_sel", "Neon Tetra", "change"); await tick(); set(nh, "f_count", "2"); click(nh, "logbtn"); }, { wait: 400 });
  for (let i = 0; i < 3 && nh.$("close"); i++) { click(nh, "close"); await tick(30); }
  await tick(4500); await nh.idle(); click(nh, "ha_check", nh.w.document); await nh.idle(); await tick(4500); await nh.idle();
  const vC2 = await inspect(nh, "C after both");
  const want = neonOld - 1 + 2;
  const ph2 = vC2.numbers["Planted 40 / Neon Tetra"], ha2 = L.numbers(ha.lists)["Planted 40 / Neon Tetra"];
  d.c.hass = { ...ha.hass }; await tick(200);
  const dash2 = d.c._model().tanks.find((t) => t.name === "Planted 40").livestock.find((r) => r.name === "Neon Tetra").count;
  say(`  after sync: Neon phone ${ph2}, HA ${ha2}, dashboard ${dash2} (expected ${want}) | ${nh.syncline()} | toasts ${J(nh.toasts.slice(-3))}`);
  if (ph2 !== want || ha2 !== want || dash2 !== want) flag("DATA", `C: Neon after a dashboard Loss 1 and a phone Added 2: phone ${ph2}, HA ${ha2}, dashboard ${dash2}, expected ${want}`);
  const others = L.diffNumbers(Object.fromEntries(Object.entries(oldView.numbers).filter(([k]) => k !== "Planted 40 / Neon Tetra")), Object.fromEntries(Object.entries(vC2.numbers).filter(([k]) => k !== "Planted 40 / Neon Tetra")));
  if (others.length) flag("DATA", `C: other numbers moved: ${others.join("; ")}`);
  const ids = listsOf(cf).log.map((x) => P(x.description).id); if (new Set(ids).size !== ids.length) flag("DATA", "C: duplicate log ids on the phone");
  const hids = ha.lists.log.map((x) => P(x.description).id); if (new Set(hids).size !== hids.length) flag("DATA", "C: duplicate log ids in HA");
  say(`  log: phone ${ids.length}, HA ${hids.length}; photos on the phone ${(await photoKeys(nh)).length}; prompts ${J(prompts(nh, "C end"))}`);
  say(`\nall page errors: ${J([...o.errors, ...h.errors, ...g.errors, ...oh.errors, ...nh.errors])}`);
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", `upgrade-b${N}.txt`), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); fs.writeFileSync(path.join(L.OUT, "out", `upgrade-b${N}.txt`), L.log.join("\n") + "\nFAILED " + (e.stack || e) + "\n"); process.exit(1); });
