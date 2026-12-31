// E1, Corkbark and Leaflitter: the new fields made on each store build that has them, then main opens the same phone.
// Corkbark (builds with rgovee.js: Play 9 = 25463a7, iPhone 1.0.2 = 55097aa9): Govee on two animals (Bluetooth and Cloud),
// their 90-day goveeHist, Your Own Jobs with On These Days, the daily reminder with One Per Animal. Leaflitter (builds with
// Add A Job: iPhone 1.0.1 = ab24e9ea, Play 10 = 25463a7, iPhone 1.0.2 = 55097aa9): jobs with On These Days, the nightly
// reminder. Checks: main rewrites nothing at start, Edit Animal / no-change saves write nothing, the old build's backup
// restores into main unchanged.
//   REPO=<main checkout> OLD=<old checkout> node e1-room-newfields-upgrade.js → OUT/out/e1-room-newfields-<tag>.txt
process.env.TZ = process.env.TZ || "America/Phoenix";
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js");
const { REPO, P, J, sleep } = C;
const OUT = path.resolve(__dirname, ".."), OLD = path.resolve(process.env.OLD || path.join(OUT, "builds/room-p25")), TAG = path.basename(OLD);
const NB = require(path.join(__dirname, "iso-kit.js"))(REPO), OB = require(path.join(__dirname, "iso-kit.js"))(OLD);
const G = fs.existsSync(path.join(OLD, "apps/reptile/www/rgovee.js")) ? require(path.join(OLD, "apps/reptile/www/rgovee.js")) : {};
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 10).map((x) => "      " + x).join("\n")); } };
const NOW = Date.parse("2026-12-24T15:00:00"), MIN = 60000, DAYMS = 86400000;
const noUidDiff = (a, b) => { const r = []; for (const l of ["animals", "log", "freezer", "supplies"]) { const A = C.recs(a, l), B = new Map(C.recs(b, l).map((x) => [String(x.d.id || x.s), x])); for (const x of A) { const y = B.get(String(x.d.id || x.s)); if (!y) r.push(`${l} ${x.s} gone`); else if (J(x.d) !== J(y.d)) r.push(`${l} ${x.s}: ${J(x.d).slice(0, 300)}\n   -> ${J(y.d).slice(0, 300)}`); B.delete(String(x.d.id || x.s)); } for (const y of B.values()) r.push(`${l} new: ${y.s}`); } return r; };
(async () => {
  say(`# E1 room apps, new fields on ${TAG} (${fs.readFileSync(path.join(OLD, "COMMIT"), "utf8").trim()}) → main`);
  // ---------------- Corkbark ----------------
  if (fs.existsSync(path.join(OLD, "apps/reptile/www/rgovee.js")) && G.addHist) {
    const o = await C.boot(OLD, {}, NOW);
    o.R.db.settings.pro = true; await o.R.db.save();
    for (const n of ["Kyle", "Loki"]) await o.addAnimal(n, { a_species: n === "Kyle" ? "Veiled Chameleon" : "Ball Python", a_feed: "10" });
    let h = []; for (let ms = NOW - 95 * DAYMS; ms <= NOW; ms += 30 * MIN) { const r = G.addHist(h, ms, 80 + (ms / MIN % 9) / 10, 55); if (r) h = r; }
    o.R.db.lists.animals = o.R.db.lists.animals.map((it, i) => { const d = P(it.description); d.govee = i ? { src: "cloud", sku: "H5179", device: "11:22:33:44:55:66:77:88", model: "H5179", name: "Rack 1" } : { src: "ble", addr: "A4:C1:38:2E:C8:01", model: "H5075", name: "H5075 2EC8" }; d.goveeHist = h; if (!i) d.jobs = [{ id: "j-mist", name: "Clean Mister", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 4] }]; return { ...it, description: J(d) }; });
    o.R.db.settings.remind = { on: true, hour: 8, each: true };
    await o.R.db.save(); o.R.refresh(); await sleep(100);
    check(!o.errors.length, `Corkbark ${TAG}: no page error making Govee / jobs data`, o.errors.join("\n"));
    const st0 = C.keepStore(o), bk = await o.R.db.exportBackup(new Date(NOW));
    const n = await C.boot(REPO, st0, NOW + 3600000); await sleep(200);
    const st1 = C.keepStore(n), ch = Object.keys(st0).filter((k) => !/auto-backup|hints|update\.|review/.test(k) && st1[k] !== st0[k]);
    check(!n.errors.length && !ch.length, `Corkbark: main opens ${TAG}'s phone and rewrites nothing (${h.length} history points each)`, ch.join(", ") + n.errors.join("\n"));
    const a = n.R.model.active.find((x) => x.name === "Kyle");
    check(a && a.govee && a.govee.addr === "A4:C1:38:2E:C8:01" && Array.isArray(a.goveeHist) && a.goveeHist.length === h.length, "Corkbark: main reads the sensor and its whole history");
    await n.openAnimal("Kyle"); const ed = n.$$('[data-act="editanimal"]')[0]; if (ed) { ed.click(); await sleep(80); }
    const pre = C.keepStore(n); await n.click('#sheethost [data-act="save"]', 150);
    check(C.keepStore(n)["reptileroom/animals.json"] === pre["reptileroom/animals.json"], `Corkbark: Edit Animal Kyle, nothing changed, writes nothing in main ("${n.toast()}")`);
    const f = await C.boot(REPO, {}, NOW + DAYMS); f.R.importText(bk); await sleep(80); const go = f.$('#sheethost [data-act="save"]'); if (go) { go.click(); await sleep(400); }
    const d = noUidDiff(st0, C.keepStore(f));
    check(!d.length && J(P(C.keepStore(f)["reptileroom/settings.json"]).remind) === J({ on: true, hour: 8, each: true }), `Corkbark: ${TAG}'s backup restores into main with the sensors, their history, the jobs and the reminder setting (${f.toast()})`, d.join("\n"));
  } else say(`Corkbark: ${TAG} has no Govee (rgovee.js), skipped`);
  // ---------------- Leaflitter ----------------
  if (/_jobWrite/.test(fs.readFileSync(path.join(OLD, "cards/isopod-room-card.js"), "utf8"))) {
    const o = await OB.boot({ freeColonies: 50, now: "2026-12-20T09:00:00" });
    for (const [sp, c] of [["Dairy Cow", "60"], ["Powder Blue", "40"]]) await o.card._script("isopod_add", { species: sp, count: c });
    await sleep(100);
    const b = o.card._model().bins.find((x) => x.summary === "Dairy Cow");
    await o.card._jobWrite(b, [{ id: "j-moss", name: "Mist Moss Corner", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 3, 5] }, { id: "j-once", name: "Rehouse", once: true, start: "2026-12-30" }], "✅ Saved"); await sleep(100);
    await o.card._script("isopod_log", { species: "Dairy Cow", event: "Loss", quantity: "2" });
    o.w.localStorage.setItem("isopod/remind", "on"); o.w.localStorage.setItem("isopod/remindAt", "19:30");
    const keep = (fl) => Object.fromEntries(Object.entries(fl).filter(([k]) => /^fishroom\/(tanks|log|supplies)\.json$/.test(k)));
    const lsO = {}; for (let i = 0; i < o.w.localStorage.length; i++) { const k = o.w.localStorage.key(i); lsO[k] = o.w.localStorage.getItem(k); }
    const due = (h) => { try { return h.card.dueSchedule(14).map((x) => `${x.date}:${x.items.map((y) => `${y.kind}/${y.bin}`).sort().join("+")}`).filter((x) => !/:$/.test(x)).join(" "); } catch (e) { return "ERR " + e.message; } };
    const A0 = keep(o.files), dueO = due(o), bk = J(o.w.IsoApp.backupDoc());
    const n = await NB.boot({ freeColonies: 50, now: "2026-12-20T09:30:00", files: { ...o.files }, ls: lsO });
    const ch = Object.keys(A0).filter((k) => n.files[k] !== A0[k]);
    check(!ch.length, `Leaflitter: main opens ${TAG}'s phone and rewrites nothing`, ch.join(", "));
    check(due(n) === dueO, "Leaflitter: main lists the same due days (jobs with On These Days included)", `${dueO}\n   -> ${due(n)}`);
    const f = await NB.boot({ freeColonies: 50, now: "2026-12-20T09:00:00" }); await f.w.IsoApp.restore(bk); await sleep(100); const go = f.w.document.getElementById("rgo"); if (go) { go.click(); await sleep(800); }
    const dd = Object.keys(A0).filter((k) => J(P(A0[k]).map((x) => [x.summary, x.description])) !== J(P(f.files[k] || "[]").map((x) => [x.summary, x.description])));
    check(!dd.length && f.w.localStorage.getItem("isopod/remind") === "on", `Leaflitter: ${TAG}'s backup restores into main with the jobs and the nightly reminder (${f.toast()})`, dd.join(", "));
  } else say(`Leaflitter: ${TAG} has no Add A Job, skipped`);
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", `e1-room-newfields-${TAG}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", `e1-room-newfields-${TAG}.txt`), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
