// E16 Siphon: two phones (both main) and the dashboard card on one Home Assistant (lib.js fakeHA: the todo lists in memory),
// each phone through its own 🔄 Sync Now (and Sync on its plan when it asks), the dashboard through its own buttons.
//   1. Between syncs: A logs a water change and sets Community 75 Water Change Every 7 → 5; B logs a feed on the same tank
//      and changes Panda Cory 7 → 9 in Edit Tank; the dashboard logs a water change on 20 Long. Then A, B, A sync. All of it
//      must be on both phones, Home Assistant and the dashboard.
//   2. Clocks differ: B's clock is 2 hours behind. A sets Nano 12 Water Change Every → 5 at 10:00; B, half an hour later,
//      sets it → 10 (both between syncs). Which one stays?
//   3. A restore on a linked phone: B restores a backup from yesterday (made on B), after A logged two entries and synced.
//      What does B's next sync say, and what happens to A's two entries on Home Assistant and on A?
//   REPO=<checkout> node sip-ha.js   (output OUT/out/sip-ha.txt)
const path = require("path"), fs = require("fs");
const L = require("./sip-lib.js"), M = require("./sip-make.js");
const { J, P, tick } = L;
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + String(extra).split("\n").join("\n      ")); } return ok; };
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { s: x.summary, d }; });
const tank = (files, name) => (recs(files, "tanks").find((x) => x.s === name) || {}).d || {};
const haFiles = (ha) => ({ "fishroom/tanks.json": J(ha.lists.tanks), "fishroom/log.json": J(ha.lists.log), "fishroom/supplies.json": J(ha.lists.supplies) });
const logIds = (files) => recs(files, "log").map((x) => x.d.id).sort();
const keep = (h) => { const o = {}; for (const [k, v] of Object.entries(h.files)) if (k.startsWith("fishroom/")) o[k] = v; return o; };
const closeAll = async (h) => { const c = h.card(); Object.assign(c._state, { open: null, modal: null, editing: null, editLog: null }); await c._render(); await tick(40); };
async function syncNow(h, who) {
  const t0 = h.toasts.length;
  h.$a("ha_check").click(); await tick(300); await h.idle(20000);
  let asked = "";
  if (!h.$a("sync_plan").classList.contains("hidden")) { asked = (h.$a("sp_text") || {}).textContent || ""; h.$a("sp_go").click(); await tick(300); await h.idle(20000); }
  const said = `${(h.$a("ha_detail") || {}).textContent || ""}`.replace(/\s+/g, " ").trim();
  say(`  ⇄ ${who} Sync Now${asked ? ` (asked first: "${asked.replace(/\s+/g, " ").trim().slice(0, 400)}")` : ""}: ${said.slice(0, 200)}${h.toasts.slice(t0).length ? ` | toasts: ${h.toasts.slice(t0).join(" | ").slice(0, 200)}` : ""}`);
  return { said, asked };
}
const owner = { "fishroom/owner.json": J({ unlocked: true }) };
const wc = async (h, name, sel = '[data-wc="30"]') => { await closeAll(h); L.openTank(h, name); await tick(100); const r = await L.act(h, `${h.label}: ${name} ${sel}`, () => L.clickSel(h, sel), { wait: 350 }); await closeAll(h); return r; };
const editTank = async (h, name, fn, label) => { await closeAll(h); L.openTank(h, name); await tick(100); const r = await L.act(h, `${h.label}: ${name} Edit Tank: ${label}`, async () => { L.click(h, "editbtn"); await tick(150); await fn(); L.click(h, "edsave"); }, { wait: 500 }); await closeAll(h); return r; };
const setRow = (h, nm, v) => { const row = [...h.R().querySelectorAll("#rows_ls .erow")].find((r) => r.querySelector(".r-name").value === nm); const el = row.querySelector(".r-count"); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); };
const panda = (files) => ((tank(files, "Community 75").livestock || []).find((r) => r.name === "Panda Cory") || {}).count;
(async () => {
  say(`Commit: ${require("child_process").execFileSync("git", ["-C", L.REPO, "rev-parse", "--short=8", "HEAD"]).toString().trim()}  TZ=${process.env.TZ}`);
  const ha = L.fakeHA();
  let A = await L.boot({ read: L.newReader(), label: "A", ha, files: { ...owner } });
  const miss = await M.makeOld(A, { say: () => {} });
  say(`A made its data (${recs(A.files, "tanks").length} tanks, ${recs(A.files, "log").length} log${miss.length ? `; skipped: ${miss.join("; ")}` : ""})`);
  L.setClock("2026-12-20T09:00:00");
  await syncNow(A, "A");
  let B = await L.boot({ read: L.newReader(), label: "B", ha, files: { ...owner } });
  await syncNow(B, "B");
  check(logIds(B.files).length === logIds(A.files).length && J(logIds(B.files)) === J(logIds(A.files)), `B got A's data (${recs(B.files, "tanks").length} tanks, ${logIds(B.files).length} log)`);
  const D = await L.dashboard(L.newReader(), ha);

  say(`\n#### 1. Between syncs, both phones and the dashboard change things`);
  L.setClock("2026-12-20T10:00:00");
  ha.offline = true;
  await wc(A, "Community 75");
  await editTank(A, "Community 75", async () => L.set(A, "ed_wcDays", "5"), "Water Change Every 7 → 5");
  L.setClock("2026-12-20T10:10:00");
  await wc(B, "Community 75", "[data-feed]");
  await editTank(B, "Community 75", async () => setRow(B, "Panda Cory", "9"), "Panda Cory 7 → 9");
  ha.offline = false;
  L.setClock("2026-12-20T10:20:00");
  { Object.assign(D.c._state, { open: null, modal: null }); await D.c._render(); await tick(60); const b = [...D.R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes("20 Long")); if (b) { b.click(); await tick(120); const w = D.R.querySelector('[data-wc="10"]') || D.R.querySelector("[data-wc]"); if (w) { w.click(); await tick(400); } } say(`   dashboard: logged a water change on 20 Long (${D.toasts.slice(-1)})`); }
  L.setClock("2026-12-20T10:30:00");
  await syncNow(A, "A"); await syncNow(B, "B"); await syncNow(A, "A");
  const all = [A.files, B.files, haFiles(ha)];
  check(new Set(all.map((f) => J(logIds(f)))).size === 1, `A, B and Home Assistant hold the same log (${all.map((f) => logIds(f).length).join(" / ")})`);
  const c75 = all.map((f) => `wcDays ${tank(f, "Community 75").wcDays} Panda ${panda(f)}`);
  say(`   Community 75 on A / B / HA: ${c75.join(" | ")}`);
  check(c75.every((x) => x === "wcDays 5 Panda 9"), "both phones' Edit Tank changes stay (Water Change Every 5 and Panda Cory 9) everywhere");
  const wcs = recs(haFiles(ha), "log").filter((x) => x.d.date === "2026-12-20").map((x) => `${tank(haFiles(ha), "x").id ? "" : ""}${x.s}`);
  say(`   Dec 20 log on HA: ${wcs.join(" | ")}`);
  check(wcs.length >= 3, "A's water change, B's feed and the dashboard's water change are all there");

  say(`\n#### 2. B's clock is 2 hours behind`);
  B = await L.boot({ read: L.newReader(), label: "B(-2h)", ha, files: keep(B), ls: B.lsDump(), idb: B.idbs, skew: -2 * 3600000, perm: "granted" });
  L.setClock("2026-12-20T12:00:00");
  await syncNow(B, "B(-2h)");
  ha.offline = true;
  await editTank(A, "Nano 12", async () => L.set(A, "ed_wcDays", "5"), "Water Change Every → 5 (12:00 real)");
  L.setClock("2026-12-20T12:30:00");
  await editTank(B, "Nano 12", async () => L.set(B, "ed_wcDays", "10"), "Water Change Every → 10 (12:30 real, B's clock says 10:30)");
  ha.offline = false;
  L.setClock("2026-12-20T12:40:00");
  await syncNow(A, "A"); await syncNow(B, "B(-2h)"); await syncNow(A, "A");
  const n12 = [A.files, B.files, haFiles(ha)].map((f) => tank(f, "Nano 12").wcDays);
  say(`   Nano 12 Water Change Every on A / B / HA: ${n12.join(" / ")}`);
  check(n12.every((x) => +x === 10), "the later change (B's 10, made half an hour after A's) stays", `A's earlier 5 won: B's clock stamped its change 10:30 (KNOWN_ISSUES "Clocks that disagree" says "minutes off ... a same-minute edit"; here 2 hours off loses an edit made 30 minutes later)`);

  say(`\n#### 3. A restore on a linked phone`);
  L.setClock("2026-12-20T13:00:00");
  await syncNow(B, "B(-2h)");
  const lists = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) lists[n] = P(B.files[`fishroom/${n}.json`] || "[]");
  const backup = J({ format: "fish-room-backup", version: 1, exported: new Date(Date.parse("2026-12-20T13:00:00")).toISOString(), lists: { ...lists, notes: [] } });
  L.setClock("2026-12-21T09:00:00");
  await wc(A, "Nano 12"); await wc(A, "Planted 40 Breeder", '[data-wc="50"]');
  await syncNow(A, "A");
  const aNew = logIds(A.files).filter((id) => !lists.log.some((it) => P(it.description).id === id));
  say(`   A logged ${aNew.length} entries on Dec 21 and synced; HA has ${logIds(haFiles(ha)).length} log`);
  // B restores yesterday's backup (More → Phone Data → Restore A Backup → Import File)
  L.setClock("2026-12-21T10:00:00");
  B.$a("dataopen") && B.$a("dataopen").click(); await tick(100);
  L.pickBackupFile(B, "siphon-backup.json", backup); await tick(500);
  say(`   B's preview: "${B.$a("pgo").textContent}: ${B.$a("p_detail").textContent}"`);
  B.$a("pgo").click(); await tick(1500);
  say(`   B says: "${((B.$a("msg") || {}).textContent || "").slice(0, 200)}"`);
  const aT0 = A.toasts.length, aLog0 = logIds(A.files).length;
  const s3 = await syncNow(B, "B(-2h)");
  await tick(1500);
  say(`   while B synced, A (not touched) went from ${aLog0} to ${logIds(A.files).length} log entries; A's toasts: ${A.toasts.slice(aT0).join(" | ") || "(none)"}; A's sync line: "${((A.$a("ha_detail") || {}).textContent || "").replace(/\s+/g, " ").trim().slice(0, 160)}"`);
  const haHas = aNew.filter((id) => logIds(haFiles(ha)).includes(id)).length;
  const aBefore = logIds(A.files).length;
  const sA = await syncNow(A, "A");
  const snap = A.files["fishroom/before-last-sync.json"] || "";
  let snapHas = 0; try { const sj = P(snap); const sl = (sj.phone || sj.lists || sj).log || []; snapHas = aNew.filter((id) => sl.some((it) => P(it.description).id === id)).length; } catch (e) {}
  say(`   A's log: ${aBefore} before its sync, ${logIds(A.files).length} after; A's sync line: "${sA.said.slice(0, 160)}"; Undo Last Sync copy on A holds ${snapHas} of the ${aNew.length} (${snap ? snap.length + " bytes" : "no copy"}); A's restore button: "${(A.$a("restore") || {}).textContent || "?"}"`);
  check(!/nothing to change/.test(sA.said) || logIds(A.files).length === aBefore, "A's sync line says when it removed entries from A", `it says "nothing to change" while ${aBefore - logIds(A.files).length} entries went`);
  const aHas = aNew.filter((id) => logIds(A.files).includes(id)).length;
  say(`   after B's sync: Home Assistant keeps ${haHas} of A's ${aNew.length} new entries; after A's next sync, A keeps ${aHas}`);
  check(/A's|another|other phone|Home Assistant/.test(s3.asked) && /remove|delete|lost/i.test(s3.asked), "B's sync asks first and says entries other devices made will be removed", `asked: "${s3.asked.slice(0, 300)}"`);
  check(aHas === aNew.length, "A's entries made after B's backup are not removed from A", `A lost ${aNew.length - aHas} of ${aNew.length}`);
  out.push(`\n${fails.length} FAIL`);
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/sip-ha.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); out.push("CRASH " + (e && e.stack)); fs.writeFileSync(path.join(__dirname, "../out/sip-ha.txt"), out.join("\n") + "\n"); process.exit(1); });
