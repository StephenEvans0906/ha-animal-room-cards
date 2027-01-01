// E17 part E: Siphon's Home Assistant link both ways at scale, through the real app (E16's boot: index.html's scripts, the
// app's own haSync / FishSync.runSync over a fake WebSocket), with two phones and the dashboard Fish Room card, and a
// Home Assistant that restarts mid-sync, is slow, offline, or stops answering.
//   0. data: 30 tanks, ~3,000 log entries, made with FishLogic (the app's own rules), on phone A
//   1. A's first sync to an empty Home Assistant (timed; writes counted); B's first sync; the dashboard opens; a no-change sync
//   2. HA restarts part way through a sync of 60 entries logged offline on A: what A says; the next sync; duplicates?
//   3. slow HA (300 ms a reply): A logs a water change while its sync is running (the tap must still confirm)
//   4. offline HA: A and B log offline, each syncs (what they say), HA comes back, A, B, A sync, all the same
//   5. HA that stops answering mid-sync (the 25 s call limit): what A says, and the next sync
// REPO=<checkout> node repro/sync-scale.js   (about 5-10 minutes; output OUT/out/sync-scale.txt)
process.env.TZ = "America/Phoenix";
const path = require("path"), fs = require("fs");
const L = require("./sip-lib.js");
const { J, P, tick } = L;
const REPO = L.REPO;
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say("      " + String(extra).split("\n").join("\n      ")); } return ok; };
const owner = { "fishroom/owner.json": J({ unlocked: true }) };
const flush = () => fs.writeFileSync(path.join(__dirname, "../out/sync-scale.txt"), out.join("\n") + `\n\n${fails.length} FAIL\n`);

async function makeData(nT = 30, perT = 100) {
  const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
  const LocalHass = require(path.join(REPO, "app/www/localhass.js"));
  const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
  const st = await new Store(memoryBackend({})).load();
  const local = LocalHass.createLocalHass(st, FishLogic);
  const run = async (service, data) => { const r = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); if (!r || !r.response || r.response.ok === false) throw new Error(`${service}: ${J(r && r.response)}`); return r.response; };
  for (let i = 1; i <= nT; i++) {
    await run("fish_tank_update", { add: true, tank: `Tank ${i}`, changes: { group: "Fish", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, feedDays: 1, started: "2025-01-01", livestock: [] } });
    await run("fish_log", { tank: `Tank ${i}`, type: "added", what: "Neon Tetra", count: 10, date: "2025-01-05", extra: { cat: "Fish" } });
  }
  // the rest of the log: copies of real entries (water changes, feeds, tests) on other days; they don't change counts
  const base = await run("fish_log", { tank: "Tank 1", type: "wc", pct: 30, date: "2025-02-01" });
  const items = st.lists.log.map((x) => ({ ...x }));
  const tanks = st.lists.tanks.map((x) => ({ summary: x.summary, d: P(x.description) }));
  const wc = P(items.find((x) => P(x.description).id === base.id).description);
  const t0 = Date.parse("2025-02-01T09:00:00-07:00"); let n = 0;
  for (const t of tanks) for (let k = 0; k < perT - 1; k++) {
    const day = new Date(t0 + k * 3 * 86400000).toISOString().slice(0, 10), type = ["wc", "feed", "test"][k % 3];
    const d = { ...wc, id: `gen-${++n}`, tank: t.d.uid || t.d.id, type, date: day, sortKey: t0 + k * 3 * 86400000 + 1000 * n, ts: t0 + k * 3 * 86400000 + 1000 * n, updated: t0 + k * 3 * 86400000 + 1000 * n };
    if (type === "feed") { delete d.pct; d.what = "Flakes"; } if (type === "test") { delete d.pct; d.extra = { p_ph: 7, p_no3: 10 }; }
    items.push({ uid: `g${n}`, summary: `${day} · ${t.summary} · ${type}`, status: "needs_action", description: J(d) });
  }
  return { "fishroom/tanks.json": J(st.lists.tanks), "fishroom/log.json": J(items), "fishroom/supplies.json": J(st.lists.supplies), "fishroom/deleted.json": "[]" };
}
async function syncNow(h, who, { ok = true, max = 120000 } = {}) {
  const t0 = Date.now(), w0 = h.ha.writes.length, k0 = h.toasts.length;
  h.$a("ha_check").click(); await tick(300); await h.idle(max);
  let asked = "";
  if (ok && !h.$a("sync_plan").classList.contains("hidden")) { asked = (h.$a("sp_text") || {}).textContent || ""; h.$a("sp_go").click(); await tick(300); await h.idle(max); }
  const said = `${(h.$a("ha_detail") || {}).textContent || ""}`.replace(/\s+/g, " ").trim();
  const status = (h.$a("ha_status") || {}).textContent || "";
  const r = { said, asked, status, line: h.syncline(), ms: Date.now() - t0, writes: h.ha.writes.length - w0, toasts: h.toasts.slice(k0) };
  say(`  ⇄ ${who} Sync Now (${(r.ms / 1000).toFixed(1)} s, ${r.writes} HA writes)${asked ? `\n      asked first: "${asked.replace(/\s+/g, " ").trim().slice(0, 300)}"` : ""}\n      line: ${r.line}\n      status: ${status.slice(0, 200)}\n      detail: ${said.slice(0, 260)}${r.toasts.length ? `\n      toasts: ${r.toasts.join(" | ").slice(0, 300)}` : ""}`);
  return r;
}
const ids = (files) => P(files["fishroom/log.json"] || "[]").map((x) => P(x.description).id);
const haIds = (ha) => ha.lists.log.map((x) => P(x.description).id);
const dups = (a) => { const s = new Set(), d = []; for (const x of a) { if (s.has(x)) d.push(x); s.add(x); } return d; };
const same = (a, b) => J([...a].sort()) === J([...b].sort());
const closeAll = async (h) => { const c = h.card(); Object.assign(c._state, { open: null, modal: null, editing: null, editLog: null }); await c._render(); await tick(40); };
async function wcTap(h, name, sel = '[data-wc="30"]') { await closeAll(h); L.openTank(h, name); await tick(120); const k0 = h.toasts.length; L.clickSel(h, sel); const t0 = Date.now(); let t = null; for (let i = 0; i < 400 && h.toasts.length === k0; i++) await tick(50); t = Date.now() - t0; const said = h.toasts.slice(k0); await closeAll(h); return { said, ms: t }; }
(async () => {
  say(`Commit: ${require("child_process").execFileSync("git", ["-C", REPO, "rev-parse", "--short=8", "HEAD"]).toString().trim()}  TZ=${process.env.TZ}`);
  L.setClock("2026-12-30T09:00:00");
  const g0 = Date.now(); const data = await makeData(); const nLog = P(data["fishroom/log.json"]).length;
  say(`data: 30 tanks, ${nLog} log entries, ${(data["fishroom/log.json"].length / 1e6).toFixed(2)} MB log.json (made in ${((Date.now() - g0) / 1000).toFixed(1)} s)`);
  const ha = L.fakeHA();
  const A = await L.boot({ read: L.newReader(), label: "A", ha, files: { ...owner, ...data } });
  say(`\n#### 1. First syncs at scale`);
  const s1 = await syncNow(A, "A (first, empty HA)");
  check(ha.lists.log.length === nLog && ha.lists.tanks.length === 30, `Home Assistant has A's ${nLog} entries and 30 tanks (has ${ha.lists.log.length} / ${ha.lists.tanks.length})`);
  check(/Synced/.test(s1.line), `A's line says it synced: "${s1.line}"`);
  const B = await L.boot({ read: L.newReader(), label: "B", ha, files: { ...owner } });
  const s2 = await syncNow(B, "B (first, empty phone)");
  check(same(ids(B.files), ids(A.files)), `B has A's ${ids(A.files).length} entries (B ${ids(B.files).length})`);
  const D = await L.dashboard(L.newReader(), ha);
  const tiles = D.R.querySelectorAll("[data-open]").length;
  check(tiles >= 30, `the dashboard card draws the 30 tanks (${tiles} tank buttons)`);
  const s3 = await syncNow(A, "A (nothing changed)");
  check(s3.writes === 0 && /nothing to change/i.test(s3.said), `a no-change sync writes nothing and says so (${s3.writes} writes, ${(s3.ms / 1000).toFixed(1)} s)`);
  flush();

  say(`\n#### 2. Home Assistant restarts part way through a sync`);
  L.setClock("2026-12-30T12:00:00");
  ha.offline = true;
  const tA = L.tanks(A).slice(0, 20).map((t) => t.summary);
  for (const [i, nm] of tA.entries()) { await wcTap(A, nm); await wcTap(A, nm, "[data-feed]"); await wcTap(A, nm, '[data-wc="50"]'); if (i % 5 === 4) await tick(10); }
  const offN = ids(A.files).length - nLog;
  say(`  A logged ${offN} entries while Home Assistant was unreachable; A's line now: ${A.syncline()}`);
  ha.offline = false; ha.restartAfter = 25; ha.restartMs = 4000;
  const s4 = await syncNow(A, "A (HA restarts after 25 replies)", { max: 60000 });
  const onHA = haIds(ha).filter((x) => !ids(data).includes(x)).length;
  say(`  after the cut: Home Assistant holds ${onHA} of A's ${offN} new entries; restarts ${ha.restarts || 0}`);
  check(!/✅/.test(s4.line), `A doesn't say Synced after the cut ("${s4.line}")`);
  check(/Home Assistant|closed|reach/i.test(s4.status + s4.line), `A says what happened ("${s4.status.slice(0, 120)}")`);
  await tick(4500);
  const s5 = await syncNow(A, "A (HA back)");
  check(dups(haIds(ha)).length === 0, `no entry twice on Home Assistant after the restart (${dups(haIds(ha)).length} doubled)`);
  check(same(haIds(ha), ids(A.files)), `Home Assistant and A hold the same entries (${haIds(ha).length} / ${ids(A.files).length})`);
  const s6 = await syncNow(B, "B");
  check(same(ids(B.files), ids(A.files)), `B has them too (${ids(B.files).length})`);
  flush();

  say(`\n#### 3. A slow Home Assistant (300 ms a reply): a tap while a sync runs`);
  L.setClock("2026-12-30T14:00:00");
  ha.offline = true; for (const nm of tA.slice(0, 10)) await wcTap(B, nm, "[data-feed]"); ha.offline = false;
  ha.delay = 300;
  B.$a("ha_check").click(); await tick(1500);
  const busy = /⏳/.test(B.syncline());
  const tap = await wcTap(B, "Tank 25");
  say(`  B tapped 30% on Tank 25 while its sync ran (sync still running then: ${busy}); toast after ${(tap.ms / 1000).toFixed(1)} s: ${tap.said.join(" | ") || "(none)"}`);
  check(tap.said.length > 0 && /✅|Logged/.test(tap.said.join(" ")), "the tap during a slow sync still confirms with a toast");
  check(tap.ms < 4000, `…within a few seconds (${(tap.ms / 1000).toFixed(1)} s)`);
  await B.idle(120000);
  say(`  B's sync ended: line ${B.syncline()} · detail ${((B.$a("ha_detail") || {}).textContent || "").replace(/\s+/g, " ").slice(0, 200)}`);
  ha.delay = 0;
  const s7 = await syncNow(B, "B (after)");
  check(same(haIds(ha), ids(B.files)), `Home Assistant and B the same after it (${haIds(ha).length} / ${ids(B.files).length})`);
  flush();

  say(`\n#### 4. Offline Home Assistant, two phones`);
  L.setClock("2026-12-30T16:00:00");
  ha.offline = true;
  await syncNow(A, "A"); await syncNow(B, "B");
  for (const nm of ["Tank 1", "Tank 2", "Tank 3"]) await wcTap(A, nm, '[data-wc="50"]');
  for (const nm of ["Tank 2", "Tank 4"]) await wcTap(B, nm, "[data-feed]");
  const sA = await syncNow(A, "A (offline)");
  check(/Can't Reach|Not Synced/.test(sA.line), `offline: A's line says it can't reach Home Assistant ("${sA.line}")`);
  ha.offline = false;
  await syncNow(A, "A"); await syncNow(B, "B"); await syncNow(A, "A");
  check(same(haIds(ha), ids(A.files)) && same(ids(A.files), ids(B.files)), `A, B and Home Assistant hold the same ${haIds(ha).length} entries`);
  check(dups(haIds(ha)).length === 0, "no entry twice");
  flush();

  say(`\n#### 5. Home Assistant stops answering mid-sync (the app's 25 s limit; this part takes about 30 s)`);
  L.setClock("2026-12-30T18:00:00");
  ha.offline = true; await wcTap(A, "Tank 5", '[data-wc="50"]'); ha.offline = false;
  ha.hang = true;
  const t5 = Date.now();
  A.$a("ha_check").click(); await tick(500);
  const mid = A.syncline();
  const tap5 = await wcTap(A, "Tank 6");
  say(`  while A's sync waits on a silent Home Assistant: line "${mid}"; a 30% tap on Tank 6 toasted after ${(tap5.ms / 1000).toFixed(1)} s: ${tap5.said.join(" | ") || "(none within 20 s)"}`);
  await A.idle(60000);
  say(`  after ${((Date.now() - t5) / 1000).toFixed(0)} s: line ${A.syncline()} · status ${(A.$a("ha_status") || {}).textContent}`);
  check(!/⏳/.test(A.syncline()) && !/✅/.test(A.syncline()), "A's sync ends and doesn't say Synced");
  check(tap5.said.length > 0, "the tap made while Home Assistant was silent confirmed (or failed) with a toast");
  ha.hang = false;
  await syncNow(A, "A (HA answers again)");
  check(same(haIds(ha), ids(A.files)) && dups(haIds(ha)).length === 0, `Home Assistant and A the same, nothing twice (${haIds(ha).length} / ${ids(A.files).length})`);
  say(`\nerrors: A ${A.errors.length ? A.errors.slice(0, 3).join(" | ") : "none"}; B ${B.errors.length ? B.errors.slice(0, 3).join(" | ") : "none"}; dashboard ${D.errors.length ? D.errors.slice(0, 3).join(" | ") : "none"}`);
  say(`${fails.length} FAIL`);
  flush();
  process.exit(0);
})().catch((e) => { console.error(e); say("CRASH " + (e.stack || e)); flush(); process.exit(1); });
