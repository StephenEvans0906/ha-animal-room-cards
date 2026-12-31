// E1, Siphon on main: every field added since R12 (Your Own Jobs with On These Days and Just Once, Log All, Loss, the
// daily reminder and Pro reminder settings, What's New "seen", view choices, Maintenance Days, Time Of Day on tests) and
// the older ones, made through the app's own scripts, then through: a restart, Edit Tank Save with no changes, Full Backup
// → Restore on a new phone, the weekly Automatic Backup → restore, Cloud Backup (a fake SiphonBackup plugin, as
// test/folder-rig.js) → restore, and Export Full Log CSV → Import From A Spreadsheet on a new phone.
//   REPO=<main checkout> node e1-sip.js      → OUT/out/e1-sip.txt
const path = require("path"), fs = require("fs");
const L = require("./lib.js");
const { J, P, tick } = L;
const { fakePlugin } = require(path.join(L.REPO, "test/folder-rig.js"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 12).map((x) => "      " + x).join("\n")); } };
const LISTS = ["tanks", "log", "supplies", "deleted"];
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { s: x.summary, st: x.status, d }; });
const key = (n, x) => (x.d.id != null ? String(x.d.id) : `${n}:${x.s}`);
function diff(a, b, lists = LISTS) { const r = []; for (const n of lists) { const A = recs(a, n), mb = new Map(recs(b, n).map((x) => [key(n, x), x])); for (const x of A) { const y = mb.get(key(n, x)); if (!y) r.push(`${n} ${key(n, x)} (${x.s}) gone`); else if (J(x) !== J(y)) r.push(`${n} ${x.s}: ${J(x).slice(0, 500)}\n   -> ${J(y).slice(0, 500)}`); mb.delete(key(n, x)); } for (const y of mb.values()) r.push(`${n} new: ${y.s} ${J(y.d).slice(0, 200)}`); } return r; }
// (wasPro / freeSaid: the reminder pass at start ran before the harness turns Pro on, so main marks the free summary; not compared)
const lsPick = (h) => { const o = {}, d = h.lsDump(); for (const [k, v] of Object.entries(d)) if (/^(fishroom|siphon)\//.test(k) && !/autoBackupTry|pro\.|journal|problems|keep\.screen|siphon\/review|update\.(checked|file)/.test(k)) o[k] = k === "fishroom/pref.reminders" ? J((({ wasPro, freeSaid, ...x }) => x)(P(v))) : v; return o; };
const BUILD = { number: 12, commit: "25463a7", store: "play" };
const appInfo = { App: { addListener() {}, async getLaunchUrl() { return null; }, async getInfo() { return { version: "1.0.12", id: "app.siphon.tanks" }; } } };

async function seed(h) {
  const s = (svc, data) => h.card()._script(svc, data);
  const ok = (r, what) => { if (!r || r.ok === false) throw new Error(`${what}: ${J(r)}`); return r; };
  const gear = (name, kind, every) => ({ name, kind, every });
  ok(await s("fish_tank_update", { add: true, tank: "Planted 40", changes: { group: "Fish", started: "2025-03-15", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", waterPreset: "planted", waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }], equipmentList: [gear("Canister Filter", "canister", 30)], livestock: [] } }), "tank 1");
  ok(await s("fish_tank_update", { add: true, tank: "Shrimp 10", changes: { group: "Invert", started: "2026-01-12", size: "10 gal", wcDays: 10, livestock: [] } }), "tank 2");
  const t1 = recs(h.files, "tanks").find((x) => x.s === "Planted 40").d.id, t2 = recs(h.files, "tanks").find((x) => x.s === "Shrimp 10").d.id;
  const jobs = [
    { id: "j-glass", name: "Clean Glass", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 3, 5] }, // On These Days: Mon, Wed, Fri
    { id: "j-co2", name: "Refill CO2", every: 2, unit: "m", start: "2026-12-01", note: "Paintball tank" },
    { id: "j-once", name: "Order Plants", once: true, start: "2026-12-28" },
    { id: "j-pause", name: "Trim Stems", every: 1, unit: "w", start: "2026-12-05", paused: true },
    { id: "j-wknd", name: "Feed Bug Bites", every: 3, unit: "d", start: "2026-12-12", weekdays: [0, 6] },
  ];
  ok(await s("fish_tank_update", { tank: t1, changes: { jobs } }), "jobs");
  ok(await s("fish_tank_update", { tank: t2, changes: { jobs: [{ id: "j-moss", name: "Rinse Moss", every: 1, unit: "w", start: "2026-12-10", weekdays: [2] }] } }), "jobs 2");
  for (const [tank, a] of [[t1, { type: "added", what: "Ember Tetras", count: 12, date: "2026-11-01", extra: { cat: "Fish" } }], [t2, { type: "added", what: "Blue Dream Shrimp", count: 20, date: "2026-11-05", price: 40, extra: { cat: "Shrimp" } }],
    [t1, { type: "wc", pct: 30, date: "2026-12-12" }], [t1, { type: "test", date: "2026-12-18", extra: { p_temp: 79, p_ph: 6.9, time: "19:45" } }],
    [t1, { type: "loss", what: "Ember Tetras", count: 1, date: "2026-12-19", note: "Found by the filter", extra: { cause: "unknown" } }],
    [t2, { type: "note", what: "Rinse Moss", date: "2026-12-15", extra: { job: "j-moss" } }],
    [t1, { type: "note", what: "Clean Glass", date: "2026-12-18", extra: { job: "j-glass" } }]]) ok(await s("fish_log", { tank, ...a }), `log ${a.type}`);
  // Log All (the Today group's Log All: one fish_batch of fish_log calls)
  ok(await s("fish_batch", { calls: [{ service: "fish_log", data: { tank: t1, type: "feed", what: "Micro Pellets", date: "2026-12-20" } }, { service: "fish_log", data: { tank: t2, type: "feed", what: "Bacter AE", date: "2026-12-20" } }] }), "Log All");
  ok(await s("fish_log", { tank: t2, type: "sale", what: "Blue Dream Shrimp", count: 5, price: 25, buyer: "Jo", date: "2026-12-19", extra: { cat: "Shrimp", fee: 2.5, platform: "Facebook" } }), "sale");
  await tick(200);
  // Maintenance Days (More → Maintenance Days: Sat)
  h.card()._mdOpen(); await tick(80);
  const sat = h.R().querySelector('[data-mdday="6"]'); if (sat) { sat.click(); await tick(20); L.click(h, "mdsave"); await tick(400); }
  // the phone's own choices, as app.js / the card save them
  const ls = h.w.localStorage;
  ls.setItem("fishroom/pref.reminders", J({ on: true, time: "07:30" })); // the free daily summary at 7:30
  ls.setItem("fishroom/pref.remopts", J({ kinds: { feed: false }, quiet: true })); // Pro: no feeding reminders
  ls.setItem("fishroom/pref.tankView", "list");
  ls.setItem("fishroom/pref.tankSort", "size");
  ls.setItem("fishroom/pref.moneyTile", "small");
  ls.setItem("arc/fish-room-card/pref.moneyView", J({ per: "year", tab: "breakdown" }));
  ls.setItem("siphon/update.seenVersion", "1.0.12");
  ls.setItem("siphon/update.dismissed", "1.0.13");
  return { t1, t2 };
}

(async () => {
  say(`# E1 Siphon on main (${L.REPO})`);
  L.setClock("2026-12-20T09:00:00");
  const a = await L.boot({ read: L.newReader(), label: "phone A", buildJson: BUILD, plugins: appInfo });
  await seed(a);
  await a.card()._render(); await tick(100);
  check(!a.errors.length, "no page error making the data", a.errors.join("\n"));
  const A0 = { ...a.files }, lsA = lsPick(a);
  const jobsA = recs(A0, "tanks").map((x) => [x.s, x.d.jobs]);
  say(`phone A: ${recs(A0, "tanks").length} tanks, ${recs(A0, "log").length} log entries; files: ${Object.keys(A0).filter((k) => !k.startsWith("exports/")).join(", ")}`);
  say(`jobs: ${J(jobsA)}`);
  check(J((recs(A0, "tanks").find((x) => x.s === "Planted 40").d.jobs || []).find((j) => j.id === "j-glass").weekdays) === "[1,3,5]", "On These Days (Mon, Wed, Fri) saved on the tank's record");
  // what the app shows from them
  const due = (h) => { const keep = L.clock.at; L.setClock("2026-12-20T12:00:00"); try { return h.card().dueSchedule(14).map((x) => `${x.date}:${(x.named || []).filter((n) => /Glass|CO2|Plants|Moss|Bug/.test(n)).join("+")}`).filter((x) => !/:$/.test(x)).join(" "); } catch (e) { return "ERR " + e.message; } finally { L.clock.at = keep; } };
  const dueA = due(a); say(`job reminders (dueSchedule 14 days): ${dueA}`);

  // ---- 1. a restart (the app opened again): nothing written ----
  L.setClock("2026-12-20T10:00:00");
  const a2 = await L.boot({ read: L.newReader(), label: "phone A again", files: { ...A0 }, ls: a.lsDump(), idb: L.clone(a.idbs), buildJson: BUILD, plugins: appInfo });
  await a2.card()._render(); await tick(200);
  const w1 = Object.keys(A0).filter((k) => /^fishroom\/(tanks|log|supplies|deleted|maintdays)\.json$/.test(k) && a2.files[k] !== A0[k]);
  check(!w1.length, "a restart rewrites no list", w1.join(", "));
  check(J(lsPick(a2)) === J(lsA), "a restart keeps every choice (reminders, Pro reminder kinds, List, sort, Money view, What's New seen)", J([lsA, lsPick(a2)]));
  check(due(a2) === dueA, "the same job reminders after the restart");
  // Edit Tank → Save with no changes, on the tank with On These Days jobs
  const t1rec = recs(a2.files, "tanks").find((x) => x.s === "Planted 40");
  L.openTank(a2, "Planted 40"); await tick(120);
  try { L.click(a2, "editbtn"); } catch (e) { const c = a2.card(); Object.assign(c._state, { editing: P(a2.files["fishroom/tanks.json"]).find((x) => x.summary === "Planted 40").uid }); await c._render(); }
  await tick(150);
  const before = { ...a2.files };
  const r = await L.act(a2, "Edit Tank Planted 40: Save with no changes", () => L.click(a2, "edsave"), { wait: 500 });
  const w2 = ["tanks", "log", "supplies", "deleted"].filter((n) => a2.files[`fishroom/${n}.json`] !== before[`fishroom/${n}.json`]);
  check(!w2.length, `Edit Tank with nothing changed writes nothing (${r.said.join(" | ") || "no toast"})`, w2.map((n) => diff(before, a2.files, [n]).join("\n")).join("\n"));
  check(J(recs(a2.files, "tanks").find((x) => x.s === "Planted 40").d.jobs) === J(t1rec.d.jobs), "the jobs (On These Days, Just Once, paused, note) are as they were");

  // ---- 2. Full Backup → Restore on a new phone ----
  const full = a.card()._exportData("json");
  const doc = P(full.text);
  say(`Full Backup ${full.name}: keys ${Object.keys(doc).join(", ")}; ${full.text.length} bytes`);
  const restoreInto = async (label, text) => {
    L.setClock("2026-12-21T09:00:00");
    const f = await L.boot({ read: L.newReader(), label, buildJson: BUILD, plugins: appInfo });
    L.pickBackupFile(f, "backup.json", text); await tick(400);
    const go = f.$a("pgo"); if (go) go.click(); await tick(1200);
    await f.card()._render(); await tick(100);
    return f;
  };
  const cmpRestored = (label, f) => {
    const d = diff(A0, f.files);
    check(!d.length, `${label}: every record back unchanged (jobs, On These Days, Loss, Log All entries, Time Of Day, fees)`, d.join("\n"));
    check((f.files["fishroom/maintdays.json"] || "") === (A0["fishroom/maintdays.json"] || ""), `${label}: Maintenance Days back (${f.files["fishroom/maintdays.json"] || "none"})`, `${A0["fishroom/maintdays.json"]} -> ${f.files["fishroom/maintdays.json"]}`);
    check(due(f) === dueA, `${label}: the same job reminders as phone A`, `${dueA}\n   -> ${due(f)}`);
    const lsF = lsPick(f), carried = Object.keys(lsA).filter((k) => lsF[k] === lsA[k]), notCarried = Object.keys(lsA).filter((k) => lsF[k] !== lsA[k]);
    say(`   ${label}: choices carried: ${carried.join(", ") || "none"}; not carried: ${notCarried.map((k) => `${k} (${lsA[k]} -> ${lsF[k] == null ? "unset" : lsF[k]})`).join(", ") || "none"}`);
    return { notCarried };
  };
  const f1 = await restoreInto("new phone (Full Backup)", full.text);
  say(`   restore said: ${(f1.$a("msg") || {}).textContent || ""} ${f1.toasts.slice(-2).join(" | ")}`);
  const full1 = cmpRestored("Full Backup → Restore", f1);
  check(!full1.notCarried.includes("fishroom/pref.reminders"), "Full Backup → Restore: the daily reminder setting comes back (Corkbark's settings.remind and Leaflitter's remind do)", `pref.reminders ${lsA["fishroom/pref.reminders"]} -> ${lsPick(f1)["fishroom/pref.reminders"] || "unset (reminders off)"}`);
  // the restored phone's More line says what the reminders are
  // ---- 3. the weekly Automatic Backup ----
  L.setClock("2026-12-28T09:00:00"); // (a week on)
  const made = await a.w.SiphonAutoBackup(); await tick(200);
  const auto = a.files["fishroom/auto-backup.json"];
  check(made && !!auto, `the Automatic Backup is written (${auto ? auto.length : 0} bytes)`);
  if (auto) {
    const ad = P(auto);
    say(`   auto-backup.json keys: ${Object.keys(ad).join(", ")}`);
    const keysFull = Object.keys(doc).filter((k) => k !== "exported").sort(), keysAuto = Object.keys(ad).filter((k) => k !== "exported").sort();
    check(J(keysFull) === J(keysAuto), "the Automatic Backup holds what the Full Backup holds", `${keysFull} vs ${keysAuto}`);
    const f2 = await restoreInto("new phone (Automatic Backup)", auto);
    cmpRestored("Automatic Backup → Restore", f2);
  }
  // ---- 4. Cloud Backup (Pro), a fake SiphonBackup plugin that behaves like SiphonBackupCore.java ----
  L.setClock("2026-12-20T11:00:00");
  const plug = fakePlugin({ now: () => Date.now() });
  const c = await L.boot({ read: L.newReader(), label: "phone A cloud", files: { ...A0 }, ls: a.lsDump(), idb: L.clone(a.idbs), buildJson: BUILD, plugins: { ...appInfo, SiphonBackup: plug } });
  await tick(300);
  try { c.$a("dataopen") && c.$a("dataopen").click(); await tick(100); plug.filePick = { uri: "content://com.google.android.apps.docs.storage/document/f1", name: "Siphon Backup.json" }; c.$a("fbk_drive").click(); await tick(800); } catch (e) { say("cloud:", e.message); }
  check(!!plug.file, `Cloud Backup wrote the Drive file (${plug.file ? plug.file.length : 0} bytes; ${c.toasts.slice(-1)})`);
  if (plug.file) {
    const cd = P(plug.file);
    say(`   cloud copy keys: ${Object.keys(cd).join(", ")}`);
    const f3 = await restoreInto("new phone (Cloud Backup)", plug.file);
    cmpRestored("Cloud Backup → Restore", f3);
    const w3 = Object.keys(A0).filter((k) => /^fishroom\/(tanks|log|supplies|deleted)\.json$/.test(k) && c.files[k] !== A0[k]);
    check(!w3.length, "turning Cloud Backup on rewrites no list", w3.join(","));
  }
  // ---- 5. Export Full Log CSV → Import From A Spreadsheet (a new phone with the same tanks) ----
  try {
    const csv = a.card()._exportData("log");
    say(`Full Log CSV: ${csv.name}, ${csv.text.split("\n").length - 1} rows; header: ${csv.text.split("\n")[0].replace(/^\uFEFF/, "")}`);
    const rows = csv.text.split("\n").slice(1).filter(Boolean);
    check(rows.some((x) => /Loss/.test(x)) && rows.filter((x) => /,Fed,/.test(x)).length === 2 && rows.some((x) => /7:45 PM/.test(x)), "the CSV has the Loss, both Log All feeds and the test's Time Of Day", rows.join("\n"));
    fs.mkdirSync(path.join(L.OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(L.OUT, "out", "e1-sip-log.csv"), csv.text);
    // a new phone with the same tanks (its tanks.json from phone A), then Import From A Spreadsheet with that CSV
    L.setClock("2026-12-21T09:00:00");
    const g = await L.boot({ read: L.newReader(), label: "new phone (CSV)", files: { "fishroom/tanks.json": A0["fishroom/tanks.json"] }, buildJson: BUILD, plugins: appInfo });
    const bytes = new TextEncoder().encode(csv.text);
    await g.w.SiphonSheetImport.open({ name: csv.name, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }); await tick(60);
    const $ = (id) => g.w.document.getElementById(id);
    if ($("si_check")) { $("si_check").click(); for (let i = 0; i < 400 && !$("si_go") && !$("si_warn"); i++) await tick(25); }
    say(`   import preview: ${(($("sheetimp") || {}).textContent || "").replace(/\s+/g, " ").slice(0, 3000)}`);
    if ($("si_go")) { $("si_go").click(); for (let i = 0; i < 800 && !$("sheetimp").classList.contains("hidden") && !$("si_warn"); i++) await tick(25); await tick(80); }
    const A = recs(A0, "log").map((x) => x.d), B = recs(g.files, "log").map((x) => x.d);
    say(`   imported ${B.length} of ${A.length} entries; toast: ${g.toasts.slice(-1)}`);
    const F = ["type", "date", "what", "count", "pct", "price", "fee", "buyer", "platform", "cat", "note", "time", "p_temp", "p_ph"];
    const sig = (d) => F.map((k) => { const v = d[k] != null ? d[k] : d.extra && d.extra[k]; return v == null || v === "" ? "" : `${k}=${v}`; }).filter(Boolean).join(" ");
    const missing = A.filter((x) => !B.some((y) => sig(y) === sig(x))).map((x) => `${sig(x)}  (best match: ${sig(B.filter((y) => y.type === x.type && y.date === x.date)[0] || {})})`);
    check(B.length === A.length && !missing.length, `CSV → Import: every entry comes back with its date, type, what, count, %, price, fee, buyer, platform, category, note, time and readings (${B.length}/${A.length})`, missing.join("\n"));
    const jobLost = A.filter((x) => x.job && !B.some((y) => y.job === x.job)).length;
    say(`   entries whose job id the CSV can't carry (Done of Your Own Jobs: they still count by name): ${jobLost}`);
    fs.writeFileSync(path.join(L.OUT, "out", "e1-sip-csv-import.json"), J({ before: A, after: B }, null, 1));
  } catch (e) { say("csv:", e.message); }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(L.OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(L.OUT, "out", "e1-sip.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(L.OUT, "out", "e1-sip.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
