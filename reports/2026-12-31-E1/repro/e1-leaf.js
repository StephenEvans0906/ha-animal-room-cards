// E1, Leaflitter on main: colonies made through 🌱 Species, Your Own Jobs with On These Days (card._jobWrite, the Add A Job
// save), Log All Due on Today, a Loss (Died), a Sale, the nightly reminder (on, 7:30 PM) and One Per Colony (Pro), Maintenance
// Days, the List / Photo Cards choice and What's New "seen", through: a restart, Save A Backup File → Restore on a new phone,
// the weekly Automatic Backup → Restore, Cloud Backup (a fake RoomBackup plugin) → Restore, and Export → Import.
//   REPO=<main checkout> node e1-leaf.js     → OUT/out/e1-leaf.txt
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/e1w"), OUT = path.resolve(__dirname, "..");
const NB = require(path.join(__dirname, "iso-kit.js"))(REPO);
const { FB, fakePlugin } = require(path.join(REPO, "test/folder-rig.js"));
const J = JSON.stringify, P = JSON.parse, tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 14).map((x) => "      " + x).join("\n")); } };
const LISTS = ["tanks", "log", "supplies"];
const recs = (f, n) => P(f[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { s: x.summary, st: x.status, d }; });
function diff(a, b) { const r = []; for (const n of LISTS) { const A = recs(a, n), B = new Map(recs(b, n).map((x) => [String(x.d.id || x.s), x])); for (const x of A) { const k = String(x.d.id || x.s), y = B.get(k); if (!y) r.push(`${n} ${x.s} gone`); else if (J(x) !== J(y)) r.push(`${n} ${x.s}: ${J(x).slice(0, 300)}\n   -> ${J(y).slice(0, 300)}`); B.delete(k); } for (const y of B.values()) r.push(`${n} new: ${y.s}`); } return r; }
const keep = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith("fishroom/") && !/before-|sync-state|journal|auto-backup/.test(k)));
const lsOf = (w) => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
(async () => {
  say(`# E1 Leaflitter on main (${REPO})`);
  const a = await NB.boot({ freeColonies: 50, now: "2026-12-20T09:00:00" });
  const closeA = async () => { for (let i = 0; i < 3 && a.$("#close"); i++) await a.click("#close"); };
  const addBin = async (name, count) => { await closeA(); const b = a.$("#addbtn") || a.$('[data-act="add"]'); await a.click(b, 80); a.type("#newname", name); a.type("#newcount", String(count)); await a.click("#addgo", 150); };
  for (const [n, c] of [["Dairy Cow", 60], ["Rubber Ducky", 30], ["Powder Blue", 40], ["Springtails", 200]]) await addBin(n, c);
  const bin = (n) => a.card._model().bins.find((b) => b.summary === n);
  const jobs = [{ id: "j-moss", name: "Mist Moss Corner", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 3, 5] }, { id: "j-leaf", name: "Add Oak Leaves", every: 1, unit: "m", start: "2026-12-01" }, { id: "j-once", name: "Rehouse", once: true, start: "2026-12-30" }];
  await a.card._jobWrite(bin("Dairy Cow"), jobs, "✅ Saved"); await tick(120);
  for (const [sp, ev, q, extra] of [["Dairy Cow", "Loss", "2", { note: "Mold" }], ["Rubber Ducky", "Sold", "5", { price: "45", buyer: "Sam" }], ["Powder Blue", "Misted & Fed", "", { date: "2026-12-18" }]]) { const r = await a.card._script("isopod_log", { species: sp, event: ev, ...(q ? { quantity: q } : {}), ...extra }); if (!r.ok) say("log:", J(r)); }
  // Log All Due (Today's button saves every open job of the round in one isopod_batch: the same save, made here directly)
  { const r = await a.card._script("isopod_batch", { calls: ["Dairy Cow", "Rubber Ducky"].map((sp) => ({ service: "isopod_log", data: { species: sp, event: "Misted & Fed", date: "2026-12-20" } })) }); say(`Log All Due (isopod_batch): ${J(r).slice(0, 120)}`); }
  // the phone's own choices (as isoapp.js saves them)
  const ls = a.w.localStorage;
  ls.setItem("isopod/remind", "on"); ls.setItem("isopod/remindAt", "19:30"); ls.setItem("isopod/remEach", "1"); ls.setItem("isopod/view", "tiles"); ls.setItem("leaflitter/update.seenVersion", "1.0.2");
  a.w.IsoApp.maintSave({ days: [6], mode: "closest" }); await tick(100);
  const A0 = keep(a.files), lsA = lsOf(a.w);
  say(`phone A: ${recs(A0, "tanks").length} colonies, ${recs(A0, "log").length} entries; jobs on Dairy Cow: ${J(recs(A0, "tanks").find((x) => x.s === "Dairy Cow").d.jobs)}`);
  check(J((recs(A0, "tanks").find((x) => x.s === "Dairy Cow").d.jobs || [])[0].weekdays) === "[1,3,5]", "On These Days saved on the colony");
  check(recs(A0, "log").some((x) => x.d.event === "Loss"), "the Loss is in the log");
  const due = (h) => { try { return h.card.dueSchedule(14).map((d) => `${d.date}:${d.items.map((x) => `${x.kind}/${x.bin}`).sort().join("+")}`).filter((x) => !/:$/.test(x)).join(" "); } catch (e) { return "ERR " + e.message; } };
  const dueA = due(a);
  // ---- 1. restart ----
  const a2 = await NB.boot({ freeColonies: 50, now: "2026-12-20T10:00:00", files: { ...a.files }, ls: lsA });
  const w1 = Object.keys(A0).filter((k) => /tanks|log|supplies/.test(k) && a2.files[k] !== A0[k]);
  check(!w1.length, "a restart rewrites no list", w1.join(", "));
  // ---- 2. Save A Backup File → Restore on a new phone ----
  const doc = a.w.IsoApp.backupDoc();
  const text = J(doc);
  say(`backup keys: ${Object.keys(doc).join(", ")}; remind ${J(doc.remind)}; maint ${J(doc.maint)}`);
  const restoreOn = async (label, txt, extra = {}) => {
    const f = await NB.boot({ freeColonies: 50, now: "2026-12-20T09:00:00", ...extra });
    await f.w.IsoApp.restore(txt); await tick(100);
    const go = f.w.document.getElementById("rgo"); if (go) { go.click(); await tick(800); }
    return f;
  };
  const cmp = async (label, f, base = A0, dueBase = dueA) => {
    const d = diff(base, keep(f.files));
    check(!d.length, `${label}: every colony (jobs, On These Days) and entry (Loss, Sale, Log All Due) back unchanged`, d.join("\n"));
    if (dueBase) check(due(f) === dueBase, `${label}: the same due list as phone A`, `${dueBase}\n   -> ${due(f)}`);
    const L = lsOf(f.w), keys = ["isopod/remind", "isopod/remindAt", "isopod/remEach", "isopod/view", "leaflitter/update.seenVersion"];
    const notC = keys.filter((k) => L[k] !== lsA[k]);
    say(`   ${label}: not carried: ${notC.map((k) => `${k} (${lsA[k]} -> ${L[k] == null ? "unset" : L[k]})`).join(", ") || "none"}`);
    check(L["isopod/remind"] === "on" && L["isopod/remindAt"] === "19:30", `${label}: the nightly reminder (on, 7:30 PM) comes back`);
    check(L["isopod/remEach"] === "1", `${label}: One Reminder Per Colony (Pro) comes back, as Corkbark's settings.remind.each does`, `isopod/remEach: ${lsA["isopod/remEach"]} -> ${L["isopod/remEach"] == null ? "unset (back to one summary a night)" : L["isopod/remEach"]}`);
    check(J(f.w.IsoApp.maint()) === J(a.w.IsoApp.maint()), `${label}: Maintenance Days back (${J(f.w.IsoApp.maint())})`);
  };
  const f1 = await restoreOn("Save A Backup File → Restore", text);
  say(`   restore: ${f1.toast()}`);
  await cmp("Save A Backup File → Restore", f1);
  // ---- 3. Automatic Backup ----
  const c = await NB.boot({ freeColonies: 50, now: "2026-12-28T09:00:00", files: { ...a.files }, ls: lsA });
  await c.w.IsoApp.autoBackup(); await tick(200);
  const auto = c.files["fishroom/auto-backup.json"] || c.files["auto-backup.json"] || Object.entries(c.files).filter(([k]) => /auto-backup\.json$/.test(k)).map(([, v]) => v)[0];
  check(!!auto, `the Automatic Backup is written (${auto ? auto.length : 0} bytes; files ${Object.keys(c.files).filter((k) => /auto/.test(k)).join(",")})`);
  if (auto) { say(`   auto keys: ${Object.keys(P(auto)).join(", ")}`); const f2 = await restoreOn("Automatic Backup → Restore", auto); const C0 = keep(c.files); await cmp("Automatic Backup → Restore (compared with the phone on Dec 28, after its Monday reset)", f2, C0, null); }
  // ---- 4. Cloud Backup ----
  const K = FB.forApp({ prefix: "leaflitter", app: "Leaflitter" });
  const plug = fakePlugin({ kit: K, now: () => Date.parse("2026-12-20T11:00:00"), filePick: { uri: "content://com.google.android.apps.docs.storage/document/f1", name: "Leaflitter Backup.json" } });
  const d = await NB.boot({ freeColonies: 50, now: "2026-12-20T11:00:00", files: { ...a.files }, ls: lsA, setup: (w) => { w.Capacitor.Plugins.RoomBackup = plug; } });
  await tick(200);
  const CB = d.w.IsoApp.cloud();
  try { if (CB) CB.start(); await tick(100); await d.tab("more"); await tick(60); const row = d.$('[data-app="cloud"]'); if (row) await d.click(row, 120); const dr = d.w.document.querySelector('#sheetbody [data-cb="drive"]'); if (dr) { dr.click(); await tick(800); } else say("cloud: no drive button: " + [...d.w.document.querySelectorAll("#sheetbody .cbk button")].map((b) => b.textContent.trim()).join(" | ")); } catch (e) { say("cloud:", e.message); }
  check(!!plug.file, `Cloud Backup wrote the Drive file (${plug.file ? plug.file.length : 0} bytes; ${d.toast()}; card ${CB ? "set up" : "none"})`);
  if (plug.file) { say(`   cloud keys: ${Object.keys(P(plug.file)).join(", ")}`); const f3 = await restoreOn("Cloud Backup → Restore", plug.file); await cmp("Cloud Backup → Restore", f3); }
  // ---- 5. Export → Bins CSV → Import on a new phone (61e5e108: "Export → import round-trips the Bins CSV") ----
  { const ex = a.card._exportData("bins"); fs.writeFileSync(path.join(OUT, "out", "e1-leaf-bins.csv"), ex.text);
    const g = await NB.boot({ freeColonies: 50, now: "2026-12-21T09:00:00", setup: (w) => { w.TextDecoder = TextDecoder; } });
    await g.w.IsoApp.importBytes(ex.name, new TextEncoder().encode(ex.text)); await tick(200);
    const sb = () => (g.w.document.getElementById("sheetbody") || {}).textContent || "";
    for (let i = 0; i < 5; i++) { const go = [...g.w.document.querySelectorAll("#sheetbody button, #sheet button")].find((b) => (b.id === "imgo" || /^\W*(Next|Import|Add|Continue|Check)/i.test(b.textContent.trim())) && !/Template/.test(b.textContent) && !b.disabled); if (!go) break; go.click(); await tick(300); }
    say(`   Bins CSV → Import: ${g.toast()} · ${sb().replace(/\s+/g, " ").slice(0, 200)}`);
    const A = recs(A0, "tanks").map((x) => ({ s: x.s, ...x.d })), B = recs(g.files, "tanks").map((x) => ({ s: x.s, ...x.d }));
    const F = ["count", "kind", "line", "gen", "parent", "rack", "mistDays", "last_care", "protein", "calcium", "tgt", "guide"];
    const lost = A.map((x) => { const y = B.find((z) => z.s === x.s); if (!y) return `${x.s}: not imported`; const k = F.filter((f) => String(x[f] == null ? "" : x[f]) !== String(y[f] == null ? "" : y[f])); return k.length ? `${x.s}: ${k.map((f) => `${f} ${J(x[f])} -> ${J(y[f])}`).join("; ")}` : ""; }).filter(Boolean);
    check(B.length === A.length && !lost.length, `Bins CSV → Import: every colony back with its count, kind, line and care dates (${B.length}/${A.length})`, lost.join("\n"));
    check(!B.some((x) => x.jobs), `Bins CSV → Import: Your Own Jobs aren't in the spreadsheet (expected; ${A.filter((x) => x.jobs).length} colony had jobs)`); }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "out", "e1-leaf.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(OUT, "out", "e1-leaf.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
