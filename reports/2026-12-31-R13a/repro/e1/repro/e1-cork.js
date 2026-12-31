// E1, Corkbark on main: Govee sensors (govee: Bluetooth addr / ch, Cloud sku / device; goveeHist: 90 days of points),
// Your Own Jobs with On These Days, the daily reminder (settings.remind: on, hour, each), Maintenance Days, What's New
// "seen" and the List / Photo Cards choice, on 10 animals with 10 sensors, through: a restart, Edit Animal Save with no
// changes, Save Backup File → Restore on a new phone, the weekly Automatic Backup → Restore, Cloud Backup (a fake
// RoomBackup plugin, test/folder-rig.js) → Restore, the Animals / History spreadsheets → Import A Spreadsheet, and Hand
// Over Records → a new keeper's phone. Then Govee history: thinning, size, and what each path keeps.
//   REPO=<main checkout> node e1-cork.js      → OUT/out/e1-cork.txt
process.env.TZ = process.env.TZ || "America/Phoenix";
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js");
const { REPO, P, J, sleep } = C;
const OUT = path.resolve(__dirname, "..");
const G = require(path.join(REPO, "apps/reptile/www/rgovee.js"));
const { FB, fakePlugin } = require(path.join(REPO, "test/folder-rig.js"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 14).map((x) => "      " + x).join("\n")); } };
const NOW = Date.parse("2026-12-24T15:00:00"), MIN = 60000, DAYMS = 86400000;
const animalsOf = (st) => P(st["reptileroom/animals.json"] || "[]").map((x) => ({ s: x.summary, d: P(x.description) }));
const listsOf = (st) => Object.fromEntries(C.recs ? ["animals", "log", "freezer", "supplies"].map((l) => [l, C.recs(st, l).map((x) => ({ s: x.s, d: x.d }))]) : []);
const noUidDiff = (a, b) => { const r = []; for (const l of ["animals", "log", "freezer", "supplies"]) { const A = C.recs(a, l), B = new Map(C.recs(b, l).map((x) => [String(x.d.id || x.s), x])); for (const x of A) { const y = B.get(String(x.d.id || x.s)); if (!y) r.push(`${l} ${x.s} gone`); else if (J(x.d) !== J(y.d) || x.s !== y.s) r.push(`${l} ${x.s}: ${J(x.d).slice(0, 300)}\n   -> ${J(y.d).slice(0, 300)}`); B.delete(String(x.d.id || x.s)); } for (const y of B.values()) r.push(`${l} new: ${y.s}`); } return r; };
// 90+ days of a reading every 30 minutes, thinned as the app thins it (one addHist per half hour)
function history(seed, days = 100) {
  let h = []; const end = NOW;
  for (let ms = end - days * DAYMS; ms <= end; ms += 30 * MIN) { const n = (ms / MIN + seed * 37) % 1440; const day = n > 420 && n < 1140; const r = G.addHist(h, ms, (day ? 84 : 74) + ((seed + ms / MIN) % 7) / 10, (day ? 45 : 60) + (seed % 5)); if (r) h = r; }
  return h;
}
(async () => {
  say(`# E1 Corkbark on main (${REPO})`);
  const proOn = (w) => { /* nothing: settings.pro below */ };
  const a = await C.boot(REPO, {}, NOW);
  a.R.db.settings.pro = true; await a.R.db.save();
  const NAMES = ["Kyle", "Snakey", "Loki", "Betty", "Verde", "Rex", "Noodle", "Mango", "Pip", "Sol"];
  for (const n of NAMES) await a.addAnimal(n, { a_species: n === "Kyle" ? "Veiled Chameleon" : "Ball Python", a_feed: "10" });
  await sleep(100);
  check(a.R.model.active.length === 10, `10 animals made through Add Animal (${a.R.model.active.length})`);
  // Govee on every animal (6 Bluetooth, one of them an H5178's remote channel, 4 Cloud), 90 days of history each,
  // Your Own Jobs with On These Days, day/night targets
  const db = a.R.db;
  db.lists.animals = db.lists.animals.map((it, i) => {
    const d = P(it.description);
    d.govee = i < 6 ? { src: "ble", addr: `A4:C1:38:2E:C8:0${i}`, ...(i === 5 ? { ch: "remote" } : {}), model: i === 5 ? "H5178" : "H5075", name: `H5075 2EC${i}${i === 5 ? " Remote" : ""}` } : { src: "cloud", sku: "H5179", device: `11:22:33:44:55:66:77:0${i}`, model: "H5179", name: `Rack ${i}` };
    d.goveeHist = history(i);
    d.tgt = { dayStart: 7, dayEnd: 19, tDay: [80, 88], tNight: [72, 78], rhDay: [40, 60], rhNight: [50, 70] };
    if (i === 0) d.jobs = [{ id: "j-uvb", name: "Replace UVB Bulb", every: 6, unit: "m", start: "2026-07-01" }, { id: "j-mist", name: "Clean Mister", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 4] }, { id: "j-vet", name: "Vet Visit", once: true, start: "2027-01-05" }];
    return { ...it, description: J(d) };
  });
  db.settings.remind = { on: true, hour: 8, each: true };
  db.settings.maint = { days: [6], mode: "closest" };
  await db.save(); a.R.refresh(); a.R.render(); await sleep(150);
  // entries through the app's own buttons: Done For All (Today), one-tap Refused, a Shed from the Log sheet
  await a.tab("today").catch(() => {}); await sleep(60);
  { let b = a.$('[data-act="bulk"]'); if (b) { b.click(); await sleep(120); const b2 = a.$('[data-act="bulk"]'); if (b2 && /Again/i.test(b2.textContent + a.toast())) { b2.click(); await sleep(200); } } say(`Done For All: ${a.toast()}`); }
  a.setNow(NOW + 3600000);
  await a.openAnimal("Loki"); { const q = a.$('[data-act="quickrefuse"]'); if (q) { q.click(); await sleep(150); } say(`Refused: ${a.toast()}`); }
  await a.openAnimal("Snakey"); try { await a.click('[data-act="log"]'); const k = a.$$('[data-act="pickk"]').find((x) => /Shed/i.test(x.textContent)); if (k) { k.click(); await sleep(40); await a.click('#sheethost [data-act="save"]', 120); } } catch (e) { say("shed:", e.message); } say(`Shed: ${a.toast()}`);
  a.setNow(NOW);
  say(`log entries: ${db.lists.log.length} (${db.lists.log.map((x) => P(x.description).type).join(",")})`);
  a.w.localStorage.setItem("corkbark/pref.view", "cards"); a.w.localStorage.setItem("corkbark/update.seenVersion", "1.0.2"); a.w.localStorage.setItem("corkbark/pref.vet", J({ name: "Desert Vet", phone: "480-555-0100" }));
  const st0 = C.keepStore(a), aj = st0["reptileroom/animals.json"];
  const hist0 = animalsOf(st0).map((x) => x.d.goveeHist.length);
  say(`animals.json ${aj.length} bytes with 10 sensors (${hist0.join("/")} points); settings ${st0["reptileroom/settings.json"]}`);
  check(!a.errors.length, "no page error", a.errors.join("\n"));

  // ---- Govee history: the thinning is right ----
  const h0 = animalsOf(st0)[0].d.goveeHist, nowMin = Math.floor(NOW / MIN);
  const oldest = (nowMin - h0[0][0]) / 1440, fine = h0.filter((p) => p[0] >= nowMin - 7 * 1440), coarse = h0.filter((p) => p[0] < nowMin - 7 * 1440);
  const hrs = coarse.map((p) => Math.floor(p[0] / 60)), dupHr = hrs.length - new Set(hrs).size;
  const gapsFine = fine.slice(1).map((p, i) => p[0] - fine[i][0]), gapsCoarse = coarse.slice(1).map((p, i) => p[0] - coarse[i][0]);
  check(oldest <= 90 && oldest > 89.9, `nothing older than 90 days (oldest ${oldest.toFixed(2)} days)`);
  check(gapsFine.every((g) => g === 30), `the last 7 days: a point every 30 minutes (${fine.length} points, gaps ${[...new Set(gapsFine)].join(",")})`);
  check(!dupHr && gapsCoarse.every((g) => g === 60), `past 7 days: one point an hour (${coarse.length} points, gaps ${[...new Set(gapsCoarse)].join(",")}, ${dupHr} hours twice)`);
  check(h0.every((p, i) => !i || p[0] > h0[i - 1][0]), "points in time order, none twice");
  // the same sensor read again after a week away (the app closed): the old fine week is thinned on the next point
  const away = G.addHist(h0, NOW + 10 * DAYMS, 80, 50);
  const awayFine = away.filter((p) => p[0] >= nowMin + 10 * 1440 - 7 * 1440).length, awayCoarse = away.filter((p) => p[0] < nowMin + 3 * 1440);
  check(awayFine === 1 && new Set(awayCoarse.map((p) => Math.floor(p[0] / 60))).size === awayCoarse.length, `after 10 days away, one new point and the old week thinned to hourly (${away.length} points)`);
  // a phone clock that was a day fast for one reading: the next real readings
  const fast = G.addHist(h0, NOW + DAYMS, 81, 51); let after = fast, added = 0;
  for (let ms = NOW + 30 * MIN; ms <= NOW + 12 * 3600000; ms += 30 * MIN) { const r = G.addHist(after, ms, 80, 50); if (r) { after = r; added++; } }
  check(added >= 20, `after one reading with the clock a day fast, the next 12 hours of real readings are kept (${added} of 24 added)`, "addHist compares with the newest point (the one from tomorrow) and adds nothing until the real clock passes it: apps/reptile/www/rgovee.js:226");

  // ---- size ----
  const backup = await db.exportBackup(new Date(NOW));
  const per = Math.round(J(h0).length / 1024);
  say(`backup file with 10 sensors: ${(backup.length / 1024).toFixed(0)} KB (goveeHist ${per} KB an animal); animals.json ${(aj.length / 1024).toFixed(0)} KB`);
  check(backup.length < 1024 * 1024, `the backup stays under 1 MB with 10 sensors (${(backup.length / 1024).toFixed(0)} KB)`);
  // how often animals.json is written while the app is open with readings coming in: a flush every 5 minutes (rgovee.js SAVE_MS)
  say(`while open with 10 sensors: animals.json (${(aj.length / 1024).toFixed(0)} KB) + its .bak rewritten at each 5-minute flush: about ${Math.round((aj.length * 2 * 12) / 1024 / 1024 * 10) / 10} MB an hour of writes`);

  // ---- 1. restart: nothing rewritten ----
  const b = await C.boot(REPO, st0, NOW + 3600000);
  await sleep(150);
  const st1 = C.keepStore(b);
  const ch1 = Object.keys(st0).filter((k) => !/auto-backup|hints|update\.|review/.test(k) && st1[k] !== st0[k]);
  check(!ch1.length, "a restart rewrites nothing", ch1.join(", "));
  // Edit Animal with nothing changed (Kyle: govee, history, jobs)
  await b.openAnimal("Kyle"); const ed = b.$$('[data-act="editanimal"]')[0]; if (ed) { ed.click(); await sleep(80); }
  const pre = C.keepStore(b); await b.click('#sheethost [data-act="save"]', 150);
  const st2 = C.keepStore(b), ch2 = Object.keys(pre).filter((k) => /animals|log/.test(k) && st2[k] !== pre[k]);
  check(!ch2.length, `Edit Animal Kyle, Save with nothing changed, writes nothing ("${b.toast()}")`, ch2.join(", "));

  // ---- 2. Save Backup File → Restore on a new phone ----
  const restoreOn = async (label, text, at = NOW + 2 * DAYMS) => {
    const f = await C.boot(REPO, {}, at);
    f.R.importText(text); await sleep(80);
    const go = f.$('#sheethost [data-act="save"]'); if (!go) { say(`   ${label}: no Restore sheet (${f.toast()})`); return f; }
    go.click(); await sleep(400);
    return f;
  };
  const cmp = (label, f) => {
    const s = C.keepStore(f), d = noUidDiff(st0, s);
    check(!d.length, `${label}: every animal (govee, all ${hist0.reduce((x, y) => x + y, 0)} history points, jobs, On These Days) and entry back unchanged`, d.join("\n"));
    const se = P(s["reptileroom/settings.json"] || "{}"), s0 = P(st0["reptileroom/settings.json"]);
    check(J(se.remind) === J(s0.remind) && J(se.maint) === J(s0.maint), `${label}: the daily reminder (on, 8 AM, One Per Animal) and Maintenance Days come back (${J(se.remind)} ${J(se.maint)})`);
    const lsF = f.dump(), notC = ["corkbark/pref.view", "corkbark/pref.vet", "corkbark/update.seenVersion"].filter((k) => lsF[k] !== a.dump()[k]);
    say(`   ${label}: phone-only choices not carried: ${notC.map((k) => `${k} (${lsF[k] == null ? "unset" : lsF[k]})`).join(", ") || "none"}`);
  };
  const f1 = await restoreOn("Save Backup File → Restore", backup);
  say(`   restore toast: ${f1.toast()}`);
  cmp("Save Backup File → Restore", f1);

  // ---- 3. Automatic Backup (a week later, the app opened again) → Restore ----
  const c = await C.boot(REPO, st0, NOW + 8 * DAYMS);
  await sleep(300);
  const auto = c.dump()["reptileroom/auto-backup.json"];
  check(!!auto, `the Automatic Backup is written at the next start after a week (${auto ? (auto.length / 1024).toFixed(0) + " KB" : "none"})`);
  if (auto) {
    const ad = P(auto); say(`   auto-backup.json keys: ${Object.keys(ad).join(", ")}; settings in it: ${J(ad.settings && ad.settings.remind)}`);
    const f2 = await restoreOn("Automatic Backup → Restore", auto);
    cmp("Automatic Backup → Restore", f2);
  }
  // ---- 4. Cloud Backup (Pro, a fake RoomBackup plugin as test5764) → Restore ----
  const K = FB.forApp({ prefix: "corkbark", app: "Corkbark" });
  const plug = fakePlugin({ kit: K, now: () => NOW, filePick: { uri: "content://com.google.android.apps.docs.storage/document/f1", name: "Corkbark Backup.json" } });
  const d = await C.boot(REPO, st0, NOW, { setup: (w) => { w.Capacitor = { Plugins: { RoomBackup: plug } }; } });
  await d.tab("more"); await d.click('[data-act="more:backup"]', 80);
  const cbb = d.$('#cbk [data-cb="drive"]'); if (cbb) { cbb.click(); await sleep(600); }
  check(!!plug.file, `Cloud Backup wrote the Drive file (${plug.file ? (plug.file.length / 1024).toFixed(0) + " KB" : "none"}; ${d.toast()})`);
  if (plug.file) {
    const cd = P(plug.file); say(`   cloud copy keys: ${Object.keys(cd).join(", ")}`);
    const f3 = await restoreOn("Cloud Backup → Restore", plug.file);
    cmp("Cloud Backup → Restore", f3);
  }
  // ---- 5. spreadsheets: Animals and History CSV → Import A Spreadsheet on a new phone ----
  const csvA = a.R.csvOf("animals"), csvL = a.R.csvOf("log");
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "e1-cork-animals.csv"), csvA);
  say(`Animals CSV header: ${csvA.split("\n")[0]}`);
  check(!/A4:C1|11:22:33|goveeHist/.test(csvA), "the Animals spreadsheet doesn't carry sensor addresses or history (a sensor belongs to this phone's room)");
  // Import A Spreadsheet on a new phone with that Animals CSV (export → import round trip, test5985-5987)
  { const g = await C.boot(REPO, {}, NOW + DAYMS, { setup: (w) => { w.TextDecoder = TextDecoder; /* (jsdom has none; a WebView does: test5986) */ w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(REPO, "apps/reptile/www", f), "utf8")); }; } }); g.R.db.settings.pro = true; await g.R.db.save();
    await g.R.addFileBytes("corkbark-animals.csv", new TextEncoder().encode(csvA)); await sleep(150);
    for (let i = 0; i < 4; i++) { const go = g.$('#sheethost [data-act="save"]'); if (!go) break; go.click(); await sleep(250); }
    const A = animalsOf(st0).map((x) => x.d), B = animalsOf(C.keepStore(g)).map((x) => x.d);
    const F = ["name", "species", "feedDays", "tgt"];
    const lost = A.map((x) => { const y = B.find((z) => z.name === x.name); if (!y) return `${x.name}: not imported`; const k = F.filter((f) => J(x[f]) !== J(y[f])); return k.length ? `${x.name}: ${k.map((f) => `${f} ${J(x[f])} -> ${J(y[f])}`).join("; ")}` : ""; }).filter(Boolean);
    say(`   Animals CSV → Import: ${B.length} animals (${g.toast()})`);
    check(B.length === A.length && !lost.length, "Animals CSV → Import: every animal back with its species, feeding, prey and day / night targets (sensors and history stay on the old phone)", lost.join("\n"));
    check(!B.some((x) => x.jobs), `Animals CSV → Import: Your Own Jobs aren't in the spreadsheet (${A.filter((x) => x.jobs).length} animal had jobs)`); }
  // ---- 6. Hand Over Records: Kyle to a new keeper ----
  await a.openAnimal("Kyle"); await sleep(40);
  const shared = []; a.w.navigator.share = async (x) => { shared.push(x); };
  const ho = a.w.ReptileImport && a.w.ReptileImport.makeHandover ? null : null;
  const IM = a.w.ReptileImport || a.w.CorkbarkImport || a.w.RImport;
  const kyleIt = db.lists.animals.find((it) => it.summary === "Kyle");
  const IMx = IM || (() => { try { return require(path.join(REPO, "apps/reptile/www/rimport.js")); } catch (e) { return null; } })();
  if (IMx && IMx.makeHandover) {
    const text = IMx.makeHandover(kyleIt, db.lists.log, { appName: "Corkbark", made: new Date(NOW).toISOString() });
    const hd = P(text);
    check(!hd.animal.govee && !hd.animal.goveeHist, "Hand Over leaves the seller's sensor and its history out");
    say(`   Hand Over animal keys: ${Object.keys(hd.animal).join(", ")}; jobs carried: ${!!hd.animal.jobs}`);
  } else say("   (no makeHandover)");
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.writeFileSync(path.join(OUT, "out", "e1-cork.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", "e1-cork.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
