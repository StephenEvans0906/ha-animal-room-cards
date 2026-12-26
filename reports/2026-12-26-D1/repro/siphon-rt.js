// D1 Siphon round trips with every Dec 25 field: Full Backup -> Restore -> Undo Last Import (the real app's screens),
// in-place downgrade to the previous release (8546da2) with the edits a person makes there and back, a backup taken
// through the previous release and back, and the previous release's own data opened in this build.
//   REPO=<this build> node siphon-rt.js     (the previous release is read from OUT/old or `git show 8546da2:`)
const S = require("./sip.js");
const { J, P, tick } = S;
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const findings = [];
const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { findings.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const NEW = S.newReader(), OLD = S.oldReader();
const strip = { ignore: [] };
async function backupOf(h) { const f = h.card()._exportData("json"); const g = await h.card()._backupWithPhotos(f); return g.text; }
async function restore(h, text) {
  S.pickBackupFile(h, "backup.json", text); await tick(300);
  const go = h.$a("pgo"); if (!go || go.classList.contains("hidden") || h.$a("preview").classList.contains("hidden")) throw new Error(`no preview: ${(h.$a("msg") || {}).textContent}`);
  go.click(); await tick(900);
  return (h.$a("msg") || {}).textContent;
}
async function undoImport(h) {
  const b = h.$a("restore"); if (!b || b.classList.contains("hidden")) throw new Error("no Undo Last Import button");
  const label = b.textContent; b.click(); await tick(650); b.click(); await tick(900);
  return { label, msg: (h.$a("msg") || {}).textContent };
}
const filesOf = (h) => { const o = {}; for (const k of ["tanks", "log", "supplies", "deleted"]) o[`fishroom/${k}.json`] = h.files[`fishroom/${k}.json`]; return o; };
const carry = (h, keep = []) => { const o = {}; for (const [k, v] of Object.entries(h.files)) if (k.startsWith("fishroom/") && !/sync-state|before-|journal/.test(k)) o[k] = v; return o; };

(async () => {
  S.setClock("2026-12-20T10:00:00");
  // ---------------- 1. Full Backup -> Restore -> Undo Last Import ----------------
  say("\n## 1. Full Backup -> Restore -> Undo Last Import (this build)");
  const A = await S.boot({ read: NEW, label: "A" });
  await S.makeNew(A);
  const aSeen = J(S.seen(A));
  const bk = await backupOf(A);
  const doc = P(bk);
  say(`backup: ${doc.lists.tanks.length} tanks, ${doc.lists.log.length} log, ${doc.lists.supplies.length} supplies, sitter ${!!doc.sitter}`);
  const B = await S.boot({ read: NEW, label: "B" });
  await S.makeNew(B, { prefix: "B " });
  const bFiles0 = filesOf(B), bSeen = J(S.seen(B));
  say("restore:", await restore(B, bk));
  let d = S.diff(A.files, B.files);
  check(!d.length, "restored phone has every record of the backup unchanged (new fields included)", d.slice(0, 8).join("\n"));
  await B.card()._render(); await tick(80);
  check(J(S.seen(B)) === aSeen, "restored phone works it out the same (Today status, mL Left + auto doses, seasons, open cases, shop, room gear)", `${aSeen}\n${J(S.seen(B))}`);
  const u = await undoImport(B);
  say(`undo (${u.label}):`, u.msg);
  d = S.diff(bFiles0, B.files);
  check(!d.length, "Undo Last Import puts the phone's own records (with their new fields) back exactly", d.slice(0, 8).join("\n"));
  await B.card()._render(); await tick(80);
  check(J(S.seen(B)) === bSeen, "after Undo the phone works it out as before", `${bSeen}\n${J(S.seen(B))}`);
  // restore twice in a row, then undo: back to B's own data, not the first restore's
  await restore(B, bk); await restore(B, bk); await undoImport(B);
  d = S.diff(bFiles0, B.files);
  check(!d.length, "restore twice then Undo: the phone's own data comes back", d.slice(0, 4).join("\n"));
  // the Full Log CSV (Time column) and the importer: a test's time of day survives export -> import
  say("\n## 1b. Full Log CSV -> importer (Time column)");
  try {
    const csv = A.card()._exportData("log");
    const head = csv.text.replace(/^\uFEFF/, "").split(/\r?\n/)[0];
    say("Full Log CSV heading:", head);
    check(/Time/.test(head), "the Full Log CSV has a Time column (a test has a time)");
    const lines = csv.text.split(/\r?\n/).filter((l) => /Test/.test(l));
    say("test lines:", lines.slice(0, 4).join(" | "));
    const I = A.w.SiphonImporter || A.w.ARC.importer || A.w.FishImporter;
    say("importer global:", Object.keys(A.w).filter((k) => /import/i.test(k)).join(","));
  } catch (e) { say("CSV step error:", e.message); }

  // ---------------- 2. In place: this build's files under the previous release, edited there, and back ----------------
  say("\n## 2. This build's data opened in the previous release (8546da2), edited there, then this build again");
  const before = carry(A);
  const O = await S.boot({ read: OLD, label: "old", files: { ...before } });
  check(!O.errors.length, "the previous release starts on this build's files with no error", O.errors.join("\n"));
  const oFiles0 = filesOf(O);
  d = S.diff(before, O.files);
  check(!d.length, "starting the previous release rewrites no record", d.slice(0, 6).join("\n"));
  const reefId = S.byId(O.files).tanks; const rid = Object.keys(reefId).find((k) => reefId[k].summary === "Reef 40"), pid = Object.keys(reefId).find((k) => reefId[k].summary === "Patio Pond"), nid = Object.keys(reefId).find((k) => reefId[k].summary === "New 20");
  // what a person does there: Edit Tank (schedule), log a feed, a test, a loss, a dose; edit entries that carry new fields;
  // the gear and shop records show as supplies: + on each
  const oc = (svc, data) => S.call(O, svc, data);
  const steps = [];
  const step = async (name, fn) => { try { await fn(); steps.push(`ok ${name}`); } catch (e) { steps.push(`ERR ${name}: ${e.message}`); } };
  await step("Edit Tank Reef 40 (wcDays 7 -> 5)", () => oc("fish_tank_update", { tank: rid, changes: { wcDays: 5 } }));
  await step("Edit Tank Patio Pond (feedDays 1 -> 2)", () => oc("fish_tank_update", { tank: pid, changes: { feedDays: 2 } }));
  await step("Feed Reef 40", () => oc("fish_log", { tank: rid, type: "feed", what: "Pellets", date: "2026-12-20" }));
  await step("Water change New 20", () => oc("fish_log", { tank: nid, type: "wc", pct: 25, date: "2026-12-20" }));
  await step("Loss Reef 40 (old Loss form, no cause)", () => oc("fish_log", { tank: rid, type: "loss", what: "Clownfish", count: 1, date: "2026-12-20" }));
  const L0 = S.byId(O.files).log, idOf = (f) => Object.keys(L0).find((k) => f(L0[k].d));
  const timed = idOf((x) => x.type === "test" && x.time === "19:30"), lossC = idOf((x) => x.type === "loss" && x.cause === "jumped"), hcase = idOf((x) => x.type === "health" && !x.outcome);
  await step("Edit Entry (old): note on the 7:30 PM test", () => oc("fish_edit", { id: timed, changes: { note: "after lights out" } }));
  await step("Edit Entry (old): count on the Jumped loss 1 -> 1, note", () => oc("fish_edit", { id: lossC, changes: { note: "found on floor" } }));
  await step("Edit Entry (old): note on the open health case", () => oc("fish_edit", { id: hcase, changes: { note: "two fish scratching, better today" } }));
  // + on the two records the old build shows as supplies (the room gear and a shop item)
  const sup = S.byId(O.files).supplies;
  const uidOf = (nm) => (S.listOf(O, "supplies").find((x) => x.summary === nm) || {}).uid;
  for (const nm of ["RO/DI Cartridges", "Filter Floss"]) await step(`+ on supply "${nm}" (old Supplies list)`, async () => { await O.card()._supBump(uidOf(nm), 1); await tick(80); });
  say(steps.join("\n"));
  check(!O.errors.length, "no error in the previous release while editing", O.errors.join("\n"));
  const afterOld = carry(O);
  // what the previous release changed in the new fields
  const nd = S.newDiff(before, afterOld);
  say("new fields changed by the previous release:\n  " + (nd.join("\n  ") || "(none)"));
  // back to this build
  const N2 = await S.boot({ read: NEW, label: "new again", files: { ...afterOld } });
  check(!N2.errors.length, "this build starts again on the files the previous release wrote", N2.errors.join("\n"));
  const nd2 = S.newDiff(before, N2.files);
  const lost = nd2.filter((x) => !/note|"what"|sortKey|"date"/.test(x));
  say("new fields, this build again vs before the downgrade:\n  " + (nd2.join("\n  ") || "(none)"));
  const t0 = S.byId(before), t1 = S.byId(N2.files);
  for (const [id, r] of Object.entries(t0.tanks)) for (const k of ["away", "cycling", "autoDoses", "seasons"]) if (r.d[k] !== undefined) check(J(r.d[k]) === J((t1.tanks[id] || { d: {} }).d[k]), `tank ${r.summary}: ${k} kept through the previous release`, `${J(r.d[k])}\n-> ${J((t1.tanks[id] || { d: {} }).d[k])}`);
  for (const [id, r] of Object.entries(t0.log)) for (const k of ["time", "cause", "symptoms", "outcome", "closed", "health", "roomGear"]) if (r.d[k] !== undefined) check(J(r.d[k]) === J((t1.log[id] || { d: {} }).d[k]), `log ${r.summary}: ${k} kept`, `${J(r.d[k])} -> ${J((t1.log[id] || { d: {} }).d[k])}`);
  for (const [id, r] of Object.entries(t0.supplies)) for (const k of ["shop", "got", "kind", "gk", "every", "everyU", "gal", "last", "done", "buyId", "price", "warranty"]) if (r.d[k] !== undefined) check(J(r.d[k]) === J((t1.supplies[id] || { d: {} }).d[k]), `supply ${r.summary}: ${k} kept`, `${J(r.d[k])} -> ${J((t1.supplies[id] || { d: {} }).d[k])}`);
  // the timed test still sorts at 7:30 PM after the old edit
  const tt = t1.log[timed] && t1.log[timed].d;
  check(tt && tt.time === "19:30" && tt.sortKey === t0.log[timed].d.sortKey, "the 7:30 PM test keeps its time and its place after an Edit Entry in the previous release", tt && J({ time: tt.time, sortKey: tt.sortKey, was: t0.log[timed].d.sortKey }));
  await N2.card()._render(); await tick(60);
  const s2 = S.seen(N2);
  say("this build again sees:", J(s2));
  check(J(s2.shop) === J(S.seen(A).shop), "the Shopping List is the same after the previous release's + tap", `${J(S.seen(A).shop)} -> ${J(s2.shop)}`);
  check(J(s2.gear) === J(S.seen(A).gear), "Room Equipment is the same after the previous release's + tap", `${J(S.seen(A).gear)} -> ${J(s2.gear)}`);
  const rgRec = Object.values(t1.supplies).find((r) => r.d.kind === "gear"), shRec = Object.values(t1.supplies).find((r) => r.summary === "Filter Floss");
  say("room gear record after:", J(rgRec && rgRec.d)); say("shop record after:", J(shRec && shRec.d));
  // the open health case's note edit and the reef's Today in this build
  // ---------------- 3. A backup through the previous release ----------------
  say("\n## 3. This build's Full Backup restored in the previous release, its Full Backup restored here");
  const O2 = await S.boot({ read: OLD, label: "old2" });
  let msg = "";
  try { msg = await restore(O2, bk); } catch (e) { msg = "ERR " + e.message; }
  say("old restore:", msg);
  d = S.diff(A.files, O2.files);
  check(!d.length, "the previous release restores this build's backup with every record unchanged", d.slice(0, 6).join("\n"));
  const oldBk = await backupOf(O2);
  const N3 = await S.boot({ read: NEW, label: "new3" });
  say("new restore:", await restore(N3, oldBk));
  d = S.diff(A.files, N3.files);
  check(!d.length, "and back here from the previous release's backup: every record (new fields) unchanged", d.slice(0, 6).join("\n"));
  const sitterA = P(bk).sitter, sitterB = P(oldBk).sitter;
  check(J(sitterA) === J(sitterB), "the Pet Sitter Sheet settings in the backup survive the previous release", `${J(sitterA)}\n${J(sitterB)}`);
  // ---------------- 4. The previous release's own data opened here ----------------
  say("\n## 4. The previous release's own data (made there), opened in this build");
  const OM = await S.boot({ read: OLD, label: "oldmake" });
  const oc2 = (svc, data) => S.call(OM, svc, data);
  await oc2("fish_tank_update", { add: true, tank: "Old 55", changes: { group: "Fish", started: "2025-02-01", size: "55 gal", volume: 55, volumeUnit: "gal", wcDays: 7, feedDays: 1, livestock: [], equipmentList: [{ name: "FX4", kind: "canister", every: 30 }] } });
  const oid = S.byId(OM.files).tanks; const old55 = Object.keys(oid)[0];
  for (const [i, x] of [["2026-12-01", { type: "added", what: "Neon Tetra", count: 20, extra: { cat: "Fish" } }], ["2026-12-05", { type: "loss", what: "Neon Tetra", count: 2 }], ["2026-12-10", { type: "test", extra: { p_temp: 78, p_ph: 7 } }], ["2026-12-10", { type: "test", extra: { p_temp: 79 } }], ["2026-12-12", { type: "treatment", what: "Ich-X", note: "white spots" }], ["2026-12-14", { type: "filter", what: "FX4" }], ["2026-12-15", { type: "dose", what: "Prime", extra: { amount: 5, unit: "mL" } }], ["2026-12-16", { type: "sale", what: "Neon Tetra", count: 3, price: 9 }]].entries()) await oc2("fish_log", { tank: old55, date: x[0], ...x[1] });
  await OM.card()._hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: "Prime", description: J({ id: "s-prime", name: "Prime", size: 250, sizeU: "mL", ml0: 250, mlAt: Date.parse("2026-12-01T09:00:00"), mlDay: "2026-12-01" }) });
  await tick(60);
  const oldFiles = carry(OM);
  await OM.card()._render(); await tick(50);
  const oSeen = S.seen(OM);
  const N4 = await S.boot({ read: NEW, label: "new4", files: { ...oldFiles } });
  await N4.card()._render(); await tick(80);
  d = S.diff(oldFiles, N4.files);
  check(!d.length, "this build starts on the previous release's files and rewrites no record", d.slice(0, 6).join("\n"));
  const nSeen = S.seen(N4);
  say("old sees:", J(oSeen)); say("new sees:", J(nSeen));
  check(J(oSeen.supplies) === J(nSeen.supplies), "Prime mL Left the same (nothing double counted)");
  check(J(S.numbers(P(oldFiles["fishroom/tanks.json"]))) === J(S.numbers(P(N4.files["fishroom/tanks.json"]))), "livestock numbers the same");
  const prompts = N4.dialogs.concat(N4.toasts.filter((x) => /\?/.test(x)));
  check(!prompts.length, "no prompt on the first start of this build", prompts.join("\n"));
  const m4 = N4.card()._model().tanks[0];
  say("Old 55 in this build:", J({ status: m4.status, open: N4.card()._hlOpen(m4).length, away: N4.card()._awayRanges ? N4.card()._awayRanges(m4) : null }));
  check(N4.card()._hlOpen(m4).length === 0, "an old Treatment entry doesn't show as an open Health case");
  say("\nFINDINGS:\n" + (findings.join("\n") || "(none)"));
  require("fs").writeFileSync(require("path").join(S.OUT, "out", "siphon-rt.txt"), out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
