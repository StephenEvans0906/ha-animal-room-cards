// E16 Corkbark: an older app reading a newer backup, and back. Phone M (main) makes its data through its own sheets
// (old-cork-lib.js make: freezer, three animals with care and gear, feeds, a care done, a weight, a shed, a purchase, a
// sale), then main's newer things: Govee sensors (Bluetooth and Cloud) with 30 days of history, day / night targets with
// Lights On / Off hours, Your Own Jobs with On These Days, One Reminder Per Animal, Maintenance Days. Save Backup File.
// For each store build (docs/launch/releases.json): a new phone on that build restores the file (Restore From A File),
// shows it, does ordinary things (Edit Animal with no change on every animal, Edit Animal adding a note on one, a feed),
// saves its own backup, and a new main phone restores that. What survives? And the other way: the old build's own backup
// restored on main.
//   REPO=<main> OLDS=<dir>,<dir> node old-new-cork.js   (default OLDS: OUT/old-25463a7 (Play 9), OUT/old-e22d587 (iPhone
//   1.0), OUT/old-ab24e9ea (iPhone 1.0.1); output OUT/out/old-new-cork.txt)
const path = require("path"), fs = require("fs");
const C = require("./old-cork-lib.js");
const { J, P, sleep } = C;
const OUT = path.resolve(__dirname, "..");
const OLDS = (process.env.OLDS || ["old-25463a7", "old-e22d587", "old-ab24e9ea"].map((x) => path.join(OUT, x)).join(",")).split(",");
const G = require(path.join(C.REPO, "apps/reptile/www/rgovee.js"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 16).map((x) => "      " + x).join("\n")); } return ok; };
const NOW = Date.parse("2026-12-24T15:00:00"), MIN = 60000, DAYMS = 86400000;
const commit = (root) => { try { return require("child_process").execFileSync("git", ["-C", root, "rev-parse", "--short=8", "HEAD"]).toString().trim(); } catch (e) { return "?"; } };
function history(seed, days = 30) { let h = []; for (let ms = NOW - days * DAYMS; ms <= NOW; ms += 30 * MIN) { const r = G.addHist(h, ms, 80 + (seed % 5), 50 + (seed % 7)); if (r) h = r; } return h; }
async function restoreFile(h, text) { h.R.importText(text); await sleep(120); const sheet = (h.$("#sheethost .sheet") || {}).textContent || ""; const go = h.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(500); } return { sheet: sheet.replace(/\s+/g, " ").trim(), toast: h.toast() }; }
const settingsDiff = (a, b) => { const A = P(a || "{}"), B = P(b || "{}"); return [...new Set([...Object.keys(A), ...Object.keys(B)])].filter((k) => J(A[k]) !== J(B[k])).map((k) => `${k}: ${J(A[k])} -> ${J(B[k])}`); };
(async () => {
  say(`Main ${commit(C.REPO)}  TZ=${process.env.TZ}`);
  const M = await C.boot(C.REPO, {}, NOW);
  M.R.db.settings.pro = true;
  const miss = await C.make(M, () => {});
  say(`main made its data through its sheets${miss.length ? `; skipped: ${miss.join("; ")}` : ""}`);
  const db = M.R.db;
  db.lists.animals = db.lists.animals.map((it, i) => {
    const d = P(it.description);
    d.govee = i === 0 ? { src: "ble", addr: "A4:C1:38:2E:C8:01", model: "H5075", name: "H5075 2EC1" } : i === 1 ? { src: "cloud", sku: "H5179", device: "11:22:33:44:55:66:77:02", model: "H5179", name: "Rack 2" } : undefined;
    if (d.govee) d.goveeHist = history(i);
    d.tgt = { dayStart: 7, dayEnd: 19, tDay: [80, 88], tNight: [72, 78], rhDay: [40, 60], rhNight: [50, 70] };
    if (i === 0) d.jobs = [{ id: "j-mist", name: "Clean Mister", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 4] }, { id: "j-vet", name: "Vet Visit", once: true, start: "2027-01-05" }];
    return { ...it, description: J(d) };
  });
  db.settings.remind = { on: true, hour: 8, each: true };
  db.settings.maint = { days: [6], mode: "closest" };
  await db.save(); M.R.refresh(); M.R.render(); await sleep(120);
  const st0 = C.keepStore(M);
  const backup = await db.exportBackup(new Date(NOW));
  say(`main's backup: ${(backup.length / 1024).toFixed(0)} KB, ${C.recs(st0, "animals").length} animals, ${C.recs(st0, "log").length} log, settings ${st0["reptileroom/settings.json"]}`);

  for (const root of OLDS) {
    const tag = `${path.basename(root)} (${commit(root)})`;
    say(`\n#### ${tag}: restores main's backup`);
    const O = await C.boot(root, {}, NOW + 3600000);
    if (O.w.__skipped && O.w.__skipped.filter((f) => f !== "link.js").length) say(`   (scripts not found for this build: ${O.w.__skipped.join(", ")})`);
    const r = await restoreFile(O, backup);
    say(`   sheet: "${r.sheet.slice(0, 200)}"\n   toast: "${r.toast}"`);
    const so = C.keepStore(O);
    const d1 = C.diff(st0, so);
    check(!d1.length, `${tag}: every record comes in byte for byte`, d1.join("\n"));
    const sd1 = settingsDiff(st0["reptileroom/settings.json"], so["reptileroom/settings.json"]);
    check(!sd1.length, `${tag}: the settings come in as they are`, sd1.join("\n"));
    check(!O.errors.length, `${tag}: no page error showing them`, O.errors.join("\n"));
    // ordinary things on the old build: Edit Animal with no change on every animal, a note on one, a feed
    const names = C.recs(so, "animals").map((x) => x.d.name);
    for (const n of names) { try { await O.openAnimal(n); const e = O.$('[data-act="editanimal"]') || O.$$("[data-act]").find((x) => /^edit/i.test(x.dataset.act) && /Edit/.test(x.textContent)); if (!e) throw new Error("no Edit"); e.click(); await sleep(60); if (n === "Kyle") { const nt = O.w.document.getElementById("a_notes"); if (nt) { nt.value = "Edited on the old build"; nt.dispatchEvent(new O.w.Event("input", { bubbles: true })); } } await O.click('#sheethost [data-act="save"]', 120); say(`   old: Edit ${n}${n === "Kyle" ? " (a note)" : " (no change)"} → "${O.toast()}"`); } catch (e) { say(`   old: Edit ${n}: ${e.message}`); } }
    try { await O.openAnimal("Snakey"); const b = O.$('[data-act="quickfeed"]'); if (b) { b.click(); await sleep(100); const go = O.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(100); } } say(`   old: Snakey fed → "${O.toast()}"`); } catch (e) { say(`   old: feed: ${e.message}`); }
    const so2 = C.keepStore(O);
    const changed = C.diff(so, so2).map((x) => x.split("\n")[0]);
    say(`   records the old build rewrote: ${changed.length ? changed.join(" | ") : "none"}`);
    const back = await O.R.db.exportBackup(new Date(NOW + 7200000));
    const N = await C.boot(C.REPO, {}, NOW + 3 * 3600000);
    const r2 = await restoreFile(N, back);
    say(`   main restores the old build's backup: "${r2.toast}"`);
    const sn = C.keepStore(N);
    // what main lost: every field main wrote that isn't there now (beyond the old build's own edits: notes, the feed)
    const lost = [];
    for (const x of C.recs(st0, "animals")) { const y = C.recs(sn, "animals").find((z) => z.d.id === x.d.id); if (!y) { lost.push(`${x.d.name} gone`); continue; } for (const k of Object.keys(x.d)) if (!["updated", "notes", "lastFed", "v"].includes(k) && J(x.d[k]) !== J(y.d[k])) lost.push(`${x.d.name}.${k}: ${J(x.d[k]).slice(0, 80)} -> ${J(y.d[k]).slice(0, 80)}`); }
    for (const l of ["log", "freezer", "supplies"]) { const ids = new Set(C.recs(sn, l).map((x) => x.d.id)); for (const x of C.recs(st0, l)) if (!ids.has(x.d.id)) lost.push(`${l} ${x.s} gone`); }
    const sd2 = settingsDiff(st0["reptileroom/settings.json"], sn["reptileroom/settings.json"]);
    check(!lost.length, `${tag} → main: nothing main wrote is lost (Govee, history, targets, jobs, every entry)`, lost.join("\n"));
    check(!sd2.length, `${tag} → main: main's settings come back (reminder per animal, Maintenance Days)`, sd2.join("\n"));
    const loki = C.recs(sn, "animals").find((x) => x.d.name === "Kyle");
    check(loki && /Edited on the old build/.test(loki.d.notes || ""), `${tag} → main: the old build's own edit is there`);
    // the other way: the old build's own data (made on it) → main
    const O2 = await C.boot(root, {}, NOW);
    O2.R.db.settings.pro = true;
    await C.make(O2, () => {});
    const sOld = C.keepStore(O2), bOld = await O2.R.db.exportBackup(new Date(NOW));
    const N2 = await C.boot(C.REPO, {}, NOW + 3600000);
    const r3 = await restoreFile(N2, bOld);
    const d3 = C.diff(sOld, C.keepStore(N2));
    check(!d3.length, `${tag}'s own backup restores into main byte for byte ("${r3.toast}")`, d3.join("\n"));
    for (const x of [O, N, O2, N2]) x.w.close();
  }
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out/old-new-cork.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(OUT, "out/old-new-cork.txt"), out.join("\n") + "\n"); process.exit(1); });
