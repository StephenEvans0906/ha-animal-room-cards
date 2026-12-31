// E1, Siphon: Your Own Jobs made on each store build that has them (iPhone 1.0.2 / 1.0.3, Play 1.0.10: every N days and
// Just Once; iPhone 1.0.4 / 1.0.5, Play 1.0.12: also On These Days), with Log All, a Loss, a Done for a job and the
// reminder settings, through that build's own scripts. Then main opens the same phone: nothing rewritten, the same job
// reminders, Edit Tank Save with no changes writes nothing, and the old build's Full Backup restores into main unchanged.
// And the other way (a main backup restored on a phone still on that build, edited there, backed up, restored in main):
// On These Days must survive the older build.
//   REPO=<main checkout> OLD=<old checkout> TAG=<name> node e1-sip-jobs-upgrade.js → OUT/out/e1-sip-jobs-<TAG>.txt
const path = require("path"), fs = require("fs");
const L = require("./lib.js");
const { J, P, tick } = L;
const OLD = path.resolve(process.env.OLD || path.join(L.OUT, "builds/sip-ios104")), TAG = process.env.TAG || path.basename(OLD), IOS = /ios/.test(TAG);
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").slice(0, 10).map((x) => "      " + x).join("\n")); } };
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { s: x.summary, st: x.status, d }; });
const key = (n, x) => (x.d.id != null ? String(x.d.id) : `${n}:${x.s}`);
function diff(a, b) { const r = []; for (const n of ["tanks", "log", "supplies"]) { const A = recs(a, n), mb = new Map(recs(b, n).map((x) => [key(n, x), x])); for (const x of A) { const y = mb.get(key(n, x)); if (!y) r.push(`${n} ${x.s} gone`); else if (J(x) !== J(y)) r.push(`${n} ${x.s}: ${J(x).slice(0, 400)}\n   -> ${J(y).slice(0, 400)}`); mb.delete(key(n, x)); } for (const y of mb.values()) r.push(`${n} new: ${y.s}`); } return r; }
const due = (h) => { const keep = L.clock.at; L.setClock("2026-12-20T12:00:00"); try { return h.card().dueSchedule(14).map((x) => `${x.date}:${(x.named || []).filter((n) => /Glass|CO2|Plants|Moss|Bug/.test(n)).join("+")}`).filter((x) => !/:$/.test(x)).join(" "); } catch (e) { return "ERR " + e.message; } finally { L.clock.at = keep; } };
const oldRead = L.dirReader(OLD), newRead = L.newReader();
const hasDays = /weekdays/.test(oldRead("app/www/carejobs.js"));
async function seed(h) {
  const s = (svc, data) => h.card()._script(svc, data);
  const ok = (r, what) => { if (!r || r.ok === false) throw new Error(`${what}: ${J(r)}`); return r; };
  ok(await s("fish_tank_update", { add: true, tank: "Planted 40", changes: { group: "Fish", started: "2025-03-15", size: "40 gal", wcDays: 7, feedDays: 1, livestock: [] } }), "tank 1");
  ok(await s("fish_tank_update", { add: true, tank: "Shrimp 10", changes: { group: "Invert", size: "10 gal", wcDays: 10, livestock: [] } }), "tank 2");
  const id = (n) => recs(h.files, "tanks").find((x) => x.s === n).d.id;
  const jobs = [{ id: "j-co2", name: "Refill CO2", every: 2, unit: "m", start: "2026-12-01", note: "Paintball tank" }, { id: "j-once", name: "Order Plants", once: true, start: "2026-12-28" }, { id: "j-glass", name: "Clean Glass", every: 2, unit: "d", start: "2026-12-14", ...(hasDays ? { weekdays: [1, 3, 5] } : {}) }];
  ok(await s("fish_tank_update", { tank: id("Planted 40"), changes: { jobs } }), "jobs");
  ok(await s("fish_tank_update", { tank: id("Shrimp 10"), changes: { jobs: [{ id: "j-moss", name: "Rinse Moss", every: 1, unit: "w", start: "2026-12-10", ...(hasDays ? { weekdays: [2] } : {}) }] } }), "jobs 2");
  for (const [t, a] of [["Planted 40", { type: "added", what: "Ember Tetras", count: 12, date: "2026-11-01" }], ["Planted 40", { type: "loss", what: "Ember Tetras", count: 1, date: "2026-12-19", extra: { cause: "unknown" } }], ["Planted 40", { type: "note", what: "Clean Glass", date: "2026-12-18", extra: { job: "j-glass" } }]]) ok(await s("fish_log", { tank: id(t), ...a }), a.type);
  const b = await s("fish_batch", { calls: [{ service: "fish_log", data: { tank: id("Planted 40"), type: "feed", date: "2026-12-20" } }, { service: "fish_log", data: { tank: id("Shrimp 10"), type: "feed", date: "2026-12-20" } }] }).catch((e) => ({ ok: false, error: e.message }));
  say(`   Log All (fish_batch) on the old build: ${b && b.ok !== false ? "saved" : `not there (${J(b).slice(0, 80)}), logged one by one`}`);
  if (!b || b.ok === false) for (const t of ["Planted 40", "Shrimp 10"]) ok(await s("fish_log", { tank: id(t), type: "feed", date: "2026-12-20" }), "feed");
  h.w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "07:30" }));
  await tick(200);
}
(async () => {
  say(`# E1 Siphon jobs: ${TAG} (${fs.existsSync(path.join(OLD, "COMMIT")) ? fs.readFileSync(path.join(OLD, "COMMIT"), "utf8").trim() : "?"}) → main; On These Days in this build: ${hasDays}`);
  L.setClock("2026-12-20T09:00:00");
  const o = await L.boot({ read: oldRead, label: `old ${TAG}`, ios: IOS });
  await seed(o);
  check(!o.errors.length, "no page error on the old build", o.errors.join("\n"));
  const oDue = due(o);
  const full = o.card()._exportData("json").text;
  const files = {}; for (const [k, v] of Object.entries(o.files)) if (!k.startsWith("exports/")) files[k] = v;
  const before = { ...files }, ls = o.lsDump();
  // ---- main opens the same phone ----
  L.setClock("2026-12-20T10:00:00");
  const n = await L.boot({ read: newRead, label: `main ${TAG}`, files, ls, idb: L.clone(o.idbs), ios: IOS });
  await n.card()._render(); await tick(100);
  check(!n.errors.length, "main starts with no page error", n.errors.join("\n"));
  const d1 = diff(before, n.files);
  check(!d1.length, "main rewrites no record just by starting", d1.join("\n"));
  check(due(n) === oDue, `main lists the same job reminders as the old build`, `${oDue}\n   -> ${due(n)}`);
  check(JSON.parse(n.w.localStorage.getItem("fishroom/pref.reminders") || "{}").on === true, "the daily reminder is still on in main");
  L.openTank(n, "Planted 40"); await tick(120);
  try { L.click(n, "editbtn"); } catch (e) { const c = n.card(); Object.assign(c._state, { editing: P(n.files["fishroom/tanks.json"]).find((x) => x.summary === "Planted 40").uid }); await c._render(); }
  await tick(150);
  const pre = { ...n.files }; const r = await L.act(n, "Edit Tank Planted 40: Save with no changes", () => L.click(n, "edsave"), { wait: 500 });
  check(!diff(pre, n.files).length && pre["fishroom/tanks.json"] === n.files["fishroom/tanks.json"], `main's Edit Tank Save with nothing changed writes nothing (${r.said.join(" | ")})`, diff(pre, n.files).join("\n"));
  // the old build's Full Backup into main (a new phone)
  const f = await L.boot({ read: newRead, label: `main restore ${TAG}`, ios: IOS });
  L.pickBackupFile(f, "b.json", full); await tick(400); const go = f.$a("pgo"); if (go) go.click(); await tick(1200);
  const d2 = diff(before, f.files);
  check(!d2.length, "the old build's Full Backup restores into main with every job and entry", d2.join("\n"));
  // ---- the other way: main's data with On These Days on a phone still on this build ----
  if (!hasDays && /fish_tank_update/.test(oldRead("app/www/localhass.js") + oldRead("app/www/fishlogic.js"))) {
    const m = await L.boot({ read: newRead, label: "main phone" }); await tick(50);
    const s = (svc, data) => m.card()._script(svc, data);
    await s("fish_tank_update", { add: true, tank: "Reef 20", changes: { size: "20 gal", wcDays: 7, livestock: [] } });
    const rid = recs(m.files, "tanks").find((x) => x.s === "Reef 20").d.id;
    await s("fish_tank_update", { tank: rid, changes: { jobs: [{ id: "j-days", name: "Dose Trace", every: 2, unit: "d", start: "2026-12-14", weekdays: [1, 4] }] } });
    const mainBk = m.card()._exportData("json").text;
    const op = await L.boot({ read: oldRead, label: `old ${TAG} phone`, ios: IOS });
    L.pickBackupFile(op, "b.json", mainBk); await tick(400); const g2 = op.$a("pgo"); if (g2) g2.click(); await tick(1200);
    // the old phone edits the tank (Edit Tank: a new water change interval), logs the job's Done, then backs up
    const rid2 = recs(op.files, "tanks").find((x) => x.s === "Reef 20").d.id;
    await op.card()._script("fish_tank_update", { tank: rid2, changes: { wcDays: 10 } });
    await op.card()._script("fish_log", { tank: rid2, type: "note", what: "Dose Trace", date: "2026-12-17", extra: { job: "j-days" } });
    const jobOld = (recs(op.files, "tanks").find((x) => x.s === "Reef 20").d.jobs || [])[0] || {};
    say(`   ${TAG} reads main's On These Days job as: ${J(jobOld)}; its due text: ${(() => { try { return op.card().dueSchedule(10).filter((x) => (x.named || []).some((y) => /Dose Trace/.test(y))).map((x) => x.date).join(","); } catch (e) { return e.message; } })()}`);
    check(J(jobOld.weekdays) === "[1,4]", `${TAG} keeps On These Days on the job when it saves the tank (as carejobs.js promises: "an older build reads it as every N days")`, J(jobOld));
    const back = op.card()._exportData("json").text;
    const z = await L.boot({ read: newRead, label: "main again" });
    L.pickBackupFile(z, "b.json", back); await tick(400); const g3 = z.$a("pgo"); if (g3) g3.click(); await tick(1200);
    const jz = (recs(z.files, "tanks").find((x) => x.s === "Reef 20").d.jobs || [])[0] || {};
    check(J(jz.weekdays) === "[1,4]" && recs(z.files, "tanks").find((x) => x.s === "Reef 20").d.wcDays === 10, `back in main: On These Days and the old phone's edit both there (${J(jz)})`);
  }
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(L.OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(L.OUT, "out", `e1-sip-jobs-${TAG}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(L.OUT, "out", `e1-sip-jobs-${TAG}.txt`), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(1); });
