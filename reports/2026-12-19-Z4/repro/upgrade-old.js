// Z4 step 3: the oldest real data from earlier rounds, upgraded to this build (REPO).
//  J. Build 81 (52c4488, main before counts-from-log): J's two-year data set (12 tanks, ~1,900 log entries, voice entries
//     with no row ids, a "lots" count, renamed rows, deleted entries), made with build 81's own code by J's build-old.js
//     (copied to OUT/jcopy; re-run here if OUT/jcopy/out/old-phone-files.json is missing). Paths:
//       J-A  this build starts on build 81's phone files with its sync memory, HA holding the same data
//       J-B  the same with no sync memory (signed in again after the update)
//       J-C  a new phone with this build signs in to that HA (pulls everything)
//       J-D  build 81 exports a Full Backup; a fresh phone with this build imports it
//     Each: every tank popup and Money opened, numbers vs what build 81's own card shows, the dashboard (this build) on HA.
//  W. W1's files (build 83 = c16fc48's code): backup82.json and backup83-photos.json imported on a fresh phone (plant
//     review run), and the W1 week phone (with its automatic backup) and the W1 search phone booted in place.
// Run: REPO=<checkout> node OUT/repro/upgrade-old.js     (DR=<the duet-reports folder>, default /root/w/dr)
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const L = require("./lib");
const { act, click, tick, say, P, J, text, clone } = L;
const { problems, flag, listsOf, recs, recDiff, inspect, prompts, importFile, photoKeys, jData } = require("./z4");
const DR = process.env.DR || "/root/w/dr";
const W1 = path.join(DR, "reports/2026-12-19-W1");

const phoneFiles = (raw, noState) => { const f = {}; for (const [k, v] of Object.entries(raw)) if (!(noState && k === "sync-state.json")) f[`fishroom/${k}`] = v; return f; };
const numsOf = (h) => { const o = {}; for (const t of h.card()._model().tanks) for (const r of t.livestock || []) { const k = `${t.name} / ${r.name}`; o[k in o ? k + " (2)" : k] = r.count; } return o; };
const dashNums = (d) => { const o = {}; for (const t of d.c._model().tanks) for (const r of t.livestock || []) { const k = `${t.name} / ${r.name}`; o[k in o ? k + " (2)" : k] = r.count; } return o; };

async function settle(h) { await h.idle(); await tick(4500); await h.idle(); }
async function answerPlan(h, tag) {
  const pr = prompts(h, tag);
  if (pr.length) say(`  ${tag} prompts: ${J(pr).slice(0, 700)}`);
  if (!h.w.document.getElementById("sync_plan").classList.contains("hidden")) { h.$a("sp_go").click(); await settle(h); say(`  OK tapped: ${h.syncline()}`); }
  return pr;
}
async function dashCheck(ha, want, tag) {
  const d = await L.dashboard(L.buildReader("new"), ha);
  const dn = dashNums(d), df = L.diffNumbers(want, dn);
  say(`  dashboard (this build) on HA vs build 81's card: ${df.join("; ") || "equal"}`); if (df.length) flag("DATA", `${tag}: dashboard numbers differ: ${df.join("; ")}`);
  let bad = 0; for (const b of [...d.R.querySelectorAll("[data-open]")]) { b.click(); await tick(30); if (/Can't Show This One/.test(text(d.R.querySelector(".modal")))) bad++; const x = d.R.getElementById("close"); if (x) { x.click(); await tick(10); } }
  if (bad) flag("BROKEN", `${tag}: dashboard: ${bad} popups can't show`);
  if (d.errors.length) flag("BROKEN", `${tag}: dashboard errors ${d.errors.join(" | ")}`);
  if (ha.scripts.length) say(`  dashboard called scripts: ${J(ha.scripts)}`);
}

(async () => {
  const newRead = L.buildReader("new");
  // ================= J =================
  const jd = jData();
  say(`J data (build 81): ${P(jd.files["tanks.json"]).length} tanks, ${P(jd.files["log.json"]).length} log, HA ${jd.ha.log.length} log`);
  L.setClock(new Date().toISOString().slice(0, 16)); // J's data is dated up to today
  const o = await L.boot({ read: L.buildReader(81), files: phoneFiles(jd.files), label: "build 81", idb: false });
  const old81 = numsOf(o);
  const dJ = L.diffNumbers(jd.nums, old81).filter((x) => !/Planned 125 \/ Bristlenose Pleco: null -> null/.test(x));
  say(`build 81's own card shows (vs J's stored numbers): ${dJ.join("; ") || "same"}`);
  const oldView = await inspect(o, "build 81");
  // build 81's Full Backup (its own Export → Full Backup → Share)
  click(o, "exportopen"); await tick(150); click(o, "ex_json"); await tick(600);
  const bkName = Object.keys(o.files).filter((k) => /^exports\/siphon-backup-.*\.json$/.test(k)).pop();
  const bk81 = o.files[bkName]; say(`build 81 Full Backup: ${(bk81.length / 1024).toFixed(0)} KB, version ${P(bk81).version}, keys ${Object.keys(P(bk81).lists).join(",")}`);

  for (const [tag, noState] of [["J-A", false], ["J-B", true]]) {
    say(`\n=== ${tag}: this build on build 81's phone ${noState ? "(no sync memory)" : "(sync memory kept)"}, HA holding the same data ===`);
    const ha = L.fakeHA(jd.ha);
    const files = phoneFiles(jd.files, noState);
    const before = recs(listsOf(files));
    const h = await L.boot({ read: newRead, files, label: tag, ha });
    await settle(h);
    say(`  sync: ${h.syncline()} | toasts ${J(h.toasts).slice(0, 400)} | errors ${J(h.errors)}`);
    await answerPlan(h, tag);
    const v = await inspect(h, tag);
    const dn = L.diffNumbers(old81, v.numbers); say(`  phone vs build 81: ${dn.join("; ") || "equal"}`); if (dn.length) flag("DATA", `${tag}: phone numbers moved: ${dn.join("; ")}`);
    // stored numbers (a text count is kept as text: the card's model shows it as null)
    const hn = L.numbers(ha.lists), pn = L.numbers(listsOf(files));
    const dh = L.diffNumbers(jd.nums, hn), dp = L.diffNumbers(jd.nums, pn);
    say(`  stored: phone vs build 81 ${dp.join("; ") || "equal"} | HA vs build 81 ${dh.join("; ") || "equal"}`);
    if (dh.length) flag("DATA", `${tag}: HA numbers moved: ${dh.join("; ")}`); if (dp.length) flag("DATA", `${tag}: phone stored numbers moved: ${dp.join("; ")}`);
    say(`  money: ${v.money === oldView.money ? "same as build 81" : `DIFFERENT\n    81: ${oldView.money.slice(0, 300)}\n    now: ${v.money.slice(0, 300)}`}`); if (v.money !== oldView.money) flag("CHECK", `${tag}: Money popup amounts differ from build 81`);
    const ch = recDiff(before, recs(listsOf(files)));
    const kinds = {}; for (const x of ch) { const k = x.replace(/^(\w+):[^ ]* /, "$1 ").replace(/:.*/, ""); kinds[k] = (kinds[k] || 0) + 1; }
    say(`  phone records changed: ${ch.length} ${J(kinds)}${ch.length ? "\n    e.g. " + ch.slice(0, 4).join("\n    e.g. ") : ""}`);
    const haW = ha.writes.length; say(`  HA writes: ${haW}${haW ? " " + J(ha.writes.slice(0, 3).map((x) => `${x.service} ${x.item || ""} ${(x.desc || "").slice(0, 100)}`)) : ""}`);
    const lids = listsOf(files).log.map((x) => P(x.description).id); if (new Set(lids).size !== lids.length) flag("DATA", `${tag}: duplicate log ids`);
    say(`  log: phone ${lids.length}, HA ${ha.lists.log.length} (build 81: ${P(jd.files["log.json"]).length})`);
    for (const [n, t] of Object.entries(v.tanks)) if (t.toasts.length || t.review) say(`  ${n}: ${J(t.toasts)} ${t.review}`);
    await dashCheck(ha, old81, tag);
    if (tag === "J-A") {
      // every row touched once on the upgraded phone: Added 1 (this build's Log Something). Expected: +1 on that row only
      // (a text count stays text); then a sync: HA the same as the phone.
      const want = { ...pn }, got = [];
      for (const it of listsOf(files).tanks) {
        const t = P(it.description); if (t.archived || t.planned) continue;
        for (const r of t.livestock || []) {
          const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.dataset.open && text(x).startsWith(it.summary)); if (!b) continue;
          b.click(); await tick(80);
          const t0 = h.toasts.length;
          L.set(h, "ev", "added", "change"); await tick(40); if (h.$("f_what_sel")) { L.set(h, "f_what_sel", r.name, "change"); await tick(30); } L.set(h, "f_count", "1"); click(h, "logbtn"); await tick(350);
          got.push(`${it.summary}/${r.name}: ${h.toasts.slice(t0).join(" / ")}`);
          for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(20); }
          const k = `${it.summary} / ${r.name}`; if (typeof want[k] === "number") want[k] += 1;
        }
      }
      say(`  Added 1 on every row:\n    ${got.join("\n    ")}`);
      await tick(4500); await settle(h); click(h, "ha_check", h.w.document); await settle(h);
      const pn2 = L.numbers(listsOf(files)), hn2 = L.numbers(ha.lists);
      const d1 = L.diffNumbers(want, pn2), d2 = L.diffNumbers(pn2, hn2);
      say(`  after: phone vs expected ${d1.join("; ") || "equal"} | HA vs phone ${d2.join("; ") || "equal"} | ${h.syncline()} | toasts ${J(h.toasts.slice(-3))}`);
      if (d1.length) flag("DATA", `J-A: Added 1 on every row gave: ${d1.join("; ")}`); if (d2.length) flag("DATA", `J-A: HA differs from the phone after the sync: ${d2.join("; ")}`);
    }
  }

  say(`\n=== J-C: a new phone with this build signs in to build 81's Home Assistant ===`);
  {
    const ha = L.fakeHA(jd.ha);
    const h = await L.boot({ read: newRead, files: {}, label: "J-C", ha });
    await settle(h); await answerPlan(h, "J-C");
    const v = await inspect(h, "J-C");
    const dn = L.diffNumbers(old81, v.numbers), dp = L.diffNumbers(jd.nums, L.numbers(listsOf(h.files)));
    say(`  phone vs build 81: shown ${dn.join("; ") || "equal"}, stored ${dp.join("; ") || "equal"} | log ${listsOf(h.files).log.length} | HA writes ${ha.writes.length}`);
    if (dn.length || dp.length) flag("DATA", `J-C: numbers moved: ${dn.concat(dp).join("; ")}`);
    say(`  money: ${v.money === oldView.money ? "same as build 81" : "DIFFERENT"}`);
  }

  say(`\n=== J-D: build 81's Full Backup on a fresh phone with this build ===`);
  {
    const g = await L.boot({ read: newRead, files: {}, label: "J-D" });
    const r = await importFile(g, bkName.split("/").pop(), bk81);
    say(`  ${r.prev.slice(0, 200)}\n  ${r.go} → ${r.msg}`);
    say(`  prompts ${J(prompts(g, "J-D"))}`);
    const bl = P(bk81).lists, d = recDiff(recs({ tanks: bl.tanks, log: bl.log, supplies: bl.supplies, deleted: bl.deleted }), recs(listsOf(g.files)));
    say(`  records vs the backup: ${d.length ? d.length + "\n    " + d.slice(0, 6).join("\n    ") : "identical"}`);
    const v = await inspect(g, "J-D");
    const dn = L.diffNumbers(old81, v.numbers), dp = L.diffNumbers(jd.nums, L.numbers(listsOf(g.files)));
    say(`  numbers vs build 81: shown ${dn.join("; ") || "equal"}, stored ${dp.join("; ") || "equal"}`); if (dn.length || dp.length) flag("DATA", `J-D: numbers moved: ${dn.concat(dp).join("; ")}`);
    say(`  money: ${v.money === oldView.money ? "same as build 81" : "DIFFERENT"}`);
  }

  // ================= W1 =================
  say(`\n=== W: W1's build-82 and build-83 backups on a fresh phone ===`);
  const w1n = { "Planted 40 / Neon Tetra": 11, "Planted 40 / Otocinclus": 3, "Planted 40 / Harlequin Rasbora": 4, "Shrimp 10 / Cherry Shrimp": 35, "Shrimp 10 / Nerite Snail": 2, "Quarantine 5 / Harlequin Rasbora": 4 };
  for (const f of ["backup82.json", "backup83-photos.json"]) {
    const body = fs.readFileSync(path.join(W1, "upgrade/out", f), "utf8");
    const g = await L.boot({ read: newRead, files: {}, label: `W ${f}` });
    const r = await importFile(g, f, body);
    say(`  ${f}: ${r.go} → ${r.msg} | prompts ${J(prompts(g, f))}`);
    const v = await inspect(g, f);
    const dn = L.diffNumbers(w1n, v.numbers); say(`    numbers vs W1's report: ${dn.join("; ") || "equal"} | photos ${(await photoKeys(g)).length} (backup ${(P(body).photos || []).length})`);
    if (dn.length) flag("DATA", `W ${f}: numbers: ${dn.join("; ")}`);
    if ((await photoKeys(g)).length !== (P(body).photos || []).length) flag("DATA", `W ${f}: photos lost`);
    for (const [n, t] of Object.entries(v.tanks)) {
      if (t.thumbs.includes("img")) say(`    ${n} thumbs: ${t.thumbs}`);
      if (!t.review) continue;
      const b = [...g.R().querySelectorAll("[data-open]")].find((x) => text(x).includes(n)); b.click(); await tick(100);
      click(g, "plreview"); await tick(80); const want = Number((t.review.match(/Check (\d+)/) || [])[1]);
      click(g, "pl_use"); await tick(80); click(g, "edsave"); await tick(500);
      const t2 = P(listsOf(g.files).tanks.find((x) => x.summary === n).description);
      say(`    ${n}: ${t.review} → saved ${Array.isArray(t2.plants2) ? t2.plants2.length : "none"}: ${(t2.plants2 || []).map((p) => p.name).join(", ")}`);
      if (!Array.isArray(t2.plants2) || t2.plants2.length !== want) flag("BROKEN", `W ${f}: review on ${n} saved ${(t2.plants2 || []).length} of ${want}`);
      for (let i = 0; i < 3 && g.$("close"); i++) { click(g, "close"); await tick(30); }
    }
    const v2 = await inspect(g, `${f} after review`); const dn2 = L.diffNumbers(w1n, v2.numbers); if (dn2.length) flag("DATA", `W ${f} after review: ${dn2.join("; ")}`);
    // photo plant thumb still attached after the review? (backup83 has a Rotala photo on an already-saved plant)
    const pk = (await photoKeys(g)).filter((k) => k.startsWith("plant:"));
    if (pk.length) { const [, tid, pid] = pk[0].split(":"); const t = listsOf(g.files).tanks.map((x) => P(x.description)).find((x) => x.id === tid); say(`    plant photo ${pk[0]} → plant ${((t && t.plants2) || []).find((p) => p.id === pid)?.name || "NOT FOUND (detached)"}`); }
  }

  for (const [tag, rel] of [["W week phone", "week/out/week-files.json"], ["W search phone", "search/out/room-files-6648ec0f.json"], ["W first-hour phone", "first-hour/out/walk1-state.json"]]) {
    say(`\n=== ${tag} (W1, build 83 code) booted in place ===`);
    let files = P(fs.readFileSync(path.join(W1, rel), "utf8")); if (files.files) files = files.files;
    L.setClock("2026-12-19T09:00:00");
    const o3 = await L.boot({ read: L.buildReader(83), files: clone(files), label: `${tag} b83` });
    const v83 = await inspect(o3, `${tag} b83`);
    const before = recs(listsOf(files));
    const h = await L.boot({ read: newRead, files, label: tag });
    await tick(300);
    say(`  start: toasts ${J(h.toasts)} errors ${J(h.errors)} prompts ${J(prompts(h, tag))}`);
    const ch = recDiff(before, recs(listsOf(files))); say(`  records changed by starting: ${ch.length ? ch.join("\n    ") : "none"}`); if (ch.length) flag("CHECK", `${tag}: start changed records`);
    const v = await inspect(h, tag);
    const dn = L.diffNumbers(v83.numbers, v.numbers); say(`  numbers vs build 83: ${dn.join("; ") || "equal"} (${Object.keys(v.numbers).length} rows) | money ${v.money === v83.money ? "same" : "DIFFERENT"}`); if (dn.length) flag("DATA", `${tag}: numbers moved: ${dn.join("; ")}`);
    for (const [n, t] of Object.entries(v.tanks)) if (t.review || t.toasts.length) say(`  ${n}: review ${J(t.review)} toasts ${J(t.toasts)}`);
    click(h, "dataopen", h.w.document); await tick(300);
    const ar = h.$a("autorestore");
    say(`  data page: Restore Automatic Backup ${ar && !ar.classList.contains("hidden") ? "offered" : "not offered"} | ${text(h.$a("onphone")).slice(0, 200)}`);
    if (ar && !ar.classList.contains("hidden")) {
      const n0 = listsOf(files).log.length; ar.click(); await tick(500); if (/Tap again/i.test(text(h.$a("msg")))) { ar.click(); await tick(700); } if (h.$a("pgo") && !h.$a("preview").classList.contains("hidden")) { say(`    preview: ${text(h.$a("preview")).slice(0, 200)}`); click(h, "pgo", h.w.document); await tick(800); }
      say(`    restored: ${text(h.$a("msg")).slice(0, 200)} | log ${n0} → ${listsOf(files).log.length} | dialogs ${J(h.dialogs)}`);
      click(h, "back", h.w.document); await tick(200);
      const v2 = await inspect(h, `${tag} after auto restore`); say(`    numbers vs build 83 after the automatic restore: ${L.diffNumbers(v83.numbers, v2.numbers).join("; ") || "equal"}`);
    } else { click(h, "back", h.w.document); await tick(100); }
  }
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", "upgrade-old.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); fs.writeFileSync(path.join(L.OUT, "out", "upgrade-old.txt"), L.log.join("\n") + "\nFAILED " + (e.stack || e) + "\n"); process.exit(1); });
