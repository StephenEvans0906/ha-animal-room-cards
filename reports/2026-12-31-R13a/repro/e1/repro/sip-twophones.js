// D9 part U step 5, Siphon: two phones on the owner's Home Assistant lists, one on the first store release (Play 1.0.8,
// e2ac8b8, as the owner's build with the Home Assistant link shown) and one on main. Each phone is the real app; each sync
// is the app's own 🔄 Sync Now (and its Sync button when it shows a plan), against one Home Assistant held in memory.
//   1. the old phone makes its data (sip-make.js) and syncs; the main phone starts empty and syncs (gets it all)
//   2. main writes the new things: inch Top Offs (by dimensions and by standard footprint), Top Off Every, a trip, Automatic
//      Doses, Seasonal Schedules, Cycling, a timed water test, a Loss with a cause, a Health case, Room Equipment, a
//      Shopping List item, Maintenance Days (phone only); syncs
//   3. the old phone syncs (gets them), shows them, then does ordinary things on those very records: Edit Tank saves,
//      Edit Entry on a Top Off and on the Health case, edits the Room Equipment and Shopping List records in Supplies, logs
//      a water change and a loss; syncs
//   4. main syncs: every new field must still be there, and main must work on what the old phone wrote
//   REPO=<main> OLD=<old checkout, default OUT/old-sp> node sip-twophones.js     (output OUT/out/sip-twophones.txt)
const path = require("path"), fs = require("fs");
const L = require("./lib.js"), M = require("./sip-make.js");
const { J, P, tick } = L;
const OLD = path.resolve(process.env.OLD || path.join(L.OUT, "old-sp"));
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const fails = []; const check = (ok, msg, extra) => { say(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) { fails.push(msg); if (extra) say(String(extra).split("\n").map((x) => "      " + x).join("\n")); } };
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => { let d = {}; try { d = P(x.description); } catch (e) {} return { uid: x.uid, s: x.summary, st: x.status, d }; });
const tank = (files, name) => (recs(files, "tanks").find((x) => x.s === name) || {}).d;
const keep = (h) => { const o = {}; for (const [k, v] of Object.entries(h.files)) if (k.startsWith("fishroom/")) o[k] = v; return o; };
async function call(h, service, data) { const r = await h.card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); await tick(40); const res = r && r.response; if (!res || res.ok === false) throw new Error(`${service}: ${J(res)}`); return res; }
const closeAll = async (h) => { const c = h.card(); Object.assign(c._state, { open: null, modal: null, editing: null, editLog: null }); await c._render(); await tick(40); };
// the app's own Sync Now; Sync on its plan when it asks; returns what it says
async function syncNow(h, who) {
  const t0 = h.toasts.length;
  h.$a("ha_check").click(); await tick(300); await h.idle(20000);
  let asked = "";
  if (!h.$a("sync_plan").classList.contains("hidden")) { asked = (h.$a("sp_text") || {}).textContent || ""; h.$a("sp_go").click(); await tick(300); await h.idle(20000); }
  const said = `${(h.$a("ha_detail") || {}).textContent || ""}`.replace(/\s+/g, " ").trim();
  say(`  ⇄ ${who} Sync Now${asked ? ` (asked first: ${asked.replace(/\s+/g, " ").slice(0, 160)})` : ""}: ${said.slice(0, 260)}${h.toasts.slice(t0).length ? ` | toasts: ${h.toasts.slice(t0).join(" | ").slice(0, 200)}` : ""}`);
  return said;
}
const owner = { "fishroom/owner.json": J({ unlocked: true }) };
(async () => {
  const ha = L.fakeHA();
  say(`# Step 5 Siphon: old phone ${OLD} (${(require("fs").existsSync(require("path").join(OLD, "COMMIT")) ? require("fs").readFileSync(require("path").join(OLD, "COMMIT"), "utf8") : "?").trim()}) and main phone ${L.REPO}, one Home Assistant`);
  // ---- 1 ----
  let O = await L.boot({ read: L.dirReader(OLD), label: "old", ha, files: { ...owner } });
  const miss = await M.makeOld(O, { say });
  check(!miss.length, "the old phone made its data", miss.join("\n"));
  L.setClock("2026-12-20T09:00:00");
  await syncNow(O, "old");
  check(ha.lists.tanks.length === 5, `Home Assistant has the old phone's 5 tanks (${ha.lists.tanks.length}), ${ha.lists.log.length} log, ${ha.lists.supplies.length} supplies`);
  let N = await L.boot({ read: L.newReader(), label: "main", ha, files: { ...owner } });
  await syncNow(N, "main");
  check(recs(N.files, "tanks").length === 5 && recs(N.files, "log").length === recs(O.files, "log").length, `the main phone got everything (${recs(N.files, "tanks").length} tanks, ${recs(N.files, "log").length} log)`);
  check(!N.errors.length && !O.errors.length, "no page errors so far", [...O.errors, ...N.errors].join("\n"));

  // ---- 2. main writes the new things ----
  L.setClock("2026-12-20T10:00:00");
  const id = (n) => tank(N.files, n).id;
  const top = async (name, sel) => { await closeAll(N); L.openTank(N, name); await tick(100); return L.act(N, `main: ${name} ${sel}`, () => L.clickSel(N, sel), { wait: 350 }); };
  await top("Community 75", '[data-topin="1"]');
  await top("Planted 40 Breeder", '[data-topin="0.5"]');
  await top("Nano 12", '[data-top="2"]');
  await closeAll(N);
  // Edit Tank: Top Off Every 7 days on Community 75 (its own form)
  L.openTank(N, "Community 75"); await tick(100); L.click(N, "editbtn"); await tick(150);
  if (N.$("ed_topDays")) { L.set(N, "ed_topDays", "7"); await L.act(N, "main: Community 75 Edit Tank → Top Off Every 7", () => L.click(N, "edsave"), { wait: 450 }); } else say("main: no Top Off Every box");
  await closeAll(N);
  await N.w.ARC.AWAY.save(N.card(), "", { from: "2026-12-28", to: "2027-01-02", note: "Flagstaff", room: true }); await tick(80);
  await call(N, "fish_tank_update", { tank: id("Community 75"), changes: { autoDoses: [{ id: "ad1", sid: "ad1", what: "Easy Green", ml: 2, per: 1, wd: null, from: "2026-12-15" }] } });
  await call(N, "fish_tank_update", { tank: id("20 Long Shrimp"), changes: { seasons: { wc: { on: [3, 4, 5, 6, 7, 8, 9, 10] } } } });
  await call(N, "fish_tank_update", { tank: id("Nano 12"), changes: { cycling: { on: true, since: "2026-12-18" } } });
  await call(N, "fish_log", { tank: id("Community 75"), type: "test", date: "2026-12-20", extra: { p_no3: 15, p_ph: 6.9, time: "07:45" } });
  await call(N, "fish_log", { tank: id("Community 75"), type: "loss", what: "Neon Tetra", count: 1, date: "2026-12-19", extra: { cause: "jumped" } });
  await call(N, "fish_log", { tank: id("Quarantine 10"), type: "health", what: "Otocinclus", note: "not eating", date: "2026-12-19", extra: { symptoms: ["Not Eating"] } });
  await N.card()._shopAdd("Filter Floss"); await tick(60);
  N.card()._rgOpen(); await tick(80);
  for (const [i, v] of [["rg_name", "RO/DI Cartridges"], ["rg_every", "6"], ["rg_last", "2026-06-20"], ["rg_note", "5-stage"]]) N.R().getElementById(i).value = v;
  await L.act(N, "main: Room Equipment RO/DI Cartridges", () => N.R().getElementById("rgsave").click(), { wait: 250 });
  await closeAll(N);
  N.card()._mdOpen(); await tick(80); N.R().querySelector('[data-mdday="6"]').click(); await L.act(N, "main: Maintenance Days Sat", () => L.click(N, "mdsave"), { wait: 350 });
  await closeAll(N);
  const NEW = () => {
    const f = keep(N);
    const c75 = tank(f, "Community 75"), n12 = tank(f, "Nano 12"), s20 = tank(f, "20 Long Shrimp"), log = recs(f, "log").map((x) => x.d), sup = recs(f, "supplies").map((x) => x.d);
    return { topDays: c75.topDays, away: (c75.away || []).map((x) => x.note).join(","), autoDoses: (c75.autoDoses || []).map((x) => `${x.what} ${x.ml}`).join(","), seasons: J(s20.seasons), cycling: J(n12.cycling),
      tops: log.filter((x) => x.type === "topoff").map((x) => `${x.in != null ? x.in + "in/" : ""}${x.gal}gal${x.std ? "/" + x.std : ""}`).sort().join(","), time: log.filter((x) => x.time).map((x) => x.time).join(","), cause: log.filter((x) => x.cause).map((x) => x.cause).join(","),
      health: log.filter((x) => x.type === "health").map((x) => `${x.what}:${J(x.symptoms)}:${x.outcome || "open"}`).join(","), gear: recs(f, "supplies").filter((x) => x.d.kind === "gear").map(({ s: nm, d: x }) => `${nm}:${x.gk}:${x.every}${x.everyU}:${x.last}:${x.note}`).join(","), shop: recs(f, "supplies").filter((x) => x.d.shop).map((x) => `${x.s}${x.d.got ? " ✓" : ""}`).join(","), shopSeen: N.card()._shopItems ? N.card()._shopItems().filter((x) => !x.sup).map((x) => x.name).join(",") : "" };
  };
  const want = NEW(); say("main's new things:", J(want));
  await syncNow(N, "main");
  const haNew = (() => { const f = { "fishroom/tanks.json": J(ha.lists.tanks), "fishroom/log.json": J(ha.lists.log), "fishroom/supplies.json": J(ha.lists.supplies) }; const save = N.files; N.files = f; const r = NEW(); N.files = save; return r; })();
  check(J(haNew) === J(want), "Home Assistant holds every new thing as main wrote it", `${J(want)}\n   -> ${J(haNew)}`);

  // ---- 3. the old phone ----
  L.setClock("2026-12-20T11:00:00");
  O = await L.boot({ read: L.dirReader(OLD), label: "old", ha, files: keep(O), ls: O.lsDump(), idb: O.idbs });
  await syncNow(O, "old");
  const oRecv = keep(O);
  const swap = (f) => { const save = N.files; N.files = f; const r = NEW(); N.files = save; return r; };
  check(J(swap(oRecv)) === J(want), "the old phone holds every new thing as it came (nothing dropped on the way in)", `${J(want)}\n   -> ${J(swap(oRecv))}`);
  await O.card()._render(); await tick(80);
  check(!O.errors.length, "the old phone shows the new records with no page error", O.errors.join("\n"));
  const os = M.seen(O); say("old phone sees:", J(os.map((x) => [x.name, x.status, x.livestock])));
  // what the old phone makes of a Top Off and a Health case: does it count as a water change? is it listed?
  L.openTank(O, "Community 75"); await tick(120);
  const oldLog = L.text(O.R().querySelector(".modal") || O.R()).slice(0, 2000);
  say("old phone, Community 75 page (start):", oldLog.slice(0, 600));
  check(os.find((x) => x.name === "Community 75").nextWc === "2026-12-20", `the old phone doesn't count main's Top Off as a water change (water change still due ${os.find((x) => x.name === "Community 75").nextWc})`);
  await closeAll(O);
  // ordinary edits on the very records main wrote to
  const editTank = async (name, fn, label) => { await closeAll(O); L.openTank(O, name); await tick(100); return L.act(O, `old: ${name} Edit Tank: ${label}`, async () => { L.click(O, "editbtn"); await tick(150); await fn(); L.click(O, "edsave"); }, { wait: 500 }); };
  await editTank("Community 75", async () => { const row = [...O.R().querySelectorAll("#rows_ls .erow")].find((r) => r.querySelector(".r-name").value === "Panda Cory"); const el = row.querySelector(".r-count"); el.value = "8"; el.dispatchEvent(new O.w.Event("input", { bubbles: true })); }, "Panda Cory 7 → 8");
  await editTank("Nano 12", async () => L.set(O, "ed_wcDays", "5"), "Water Change Every 7 → 5");
  await editTank("20 Long Shrimp", async () => {}, "Save with no changes");
  // Edit Entry on main's Top Off and on the Health case (the old phone's ✏️ on its log rows)
  const editEntry = async (name, re, label, fn) => {
    await closeAll(O); L.openTank(O, name); await tick(120);
    const b = [...O.R().querySelectorAll("[data-editlog]")].find((x) => re.test((x.closest(".logline") || x.parentElement).textContent));
    if (!b) { say(`old: ${name}: no ✏️ on a ${label} row (the old build doesn't list it)`); return null; }
    return L.act(O, `old: ${name} Edit Entry on the ${label}`, async () => { b.click(); await tick(120); await fn(); L.click(O, "lesave"); }, { wait: 450 });
  };
  await editEntry("Community 75", /Top Off|topoff/i, "Top Off", async () => { if (O.$("le_note")) L.set(O, "le_note", "old phone note"); });
  await editEntry("Quarantine 10", /Health|Not Eating|health/i, "Health case", async () => { if (O.$("le_note")) L.set(O, "le_note", "not eating, old phone note"); });
  // Supplies: the Room Equipment record and the Shopping List item, as the old Supplies list shows them
  await closeAll(O);
  const supRows = O.card()._model().supplies.map((x) => x.name); say("old phone's Supplies list:", J(supRows));
  for (const name of ["RO/DI Cartridges", "Filter Floss"]) {
    const s = O.card()._model().supplies.find((x) => x.name === name);
    if (!s) { say(`old: ${name} isn't in its Supplies`); continue; }
    await L.act(O, `old: Supplies → ${name} → Qty 2 → Save`, async () => { Object.assign(O.card()._state, { modal: "supply", supEdit: s.uid, open: null }); await O.card()._render(); await tick(100); const b = O.R().querySelector(`[data-supopen="${s.uid}"]`); if (b) { b.click(); await tick(100); } if (!O.$("sp_qty")) throw new Error("no supply form"); L.set(O, "sp_qty", "2"); L.click(O, "spsave"); }, { wait: 450 });
    await closeAll(O);
  }
  // ordinary logs
  L.openTank(O, "Community 75"); await tick(100); await L.act(O, "old: Community 75 💧 30% Water Change", () => L.clickSel(O, '[data-wc="30"]'), { wait: 350 }); await closeAll(O);
  L.openTank(O, "Nano 12"); await tick(100); await L.act(O, "old: Nano 12 🍽️ Fed", () => L.clickSel(O, "[data-feed]"), { wait: 350 }); await closeAll(O);
  check(!O.errors.length, "no page error on the old phone", O.errors.join("\n"));
  const oWrote = keep(O);
  say("after the old phone's edits, the new things on it:", J(swap(oWrote)));
  L.setClock("2026-12-20T11:30:00");
  await syncNow(O, "old");

  // ---- 4. main again ----
  L.setClock("2026-12-20T12:00:00");
  N = await L.boot({ read: L.newReader(), label: "main", ha, files: keep(N), ls: N.lsDump(), idb: N.idbs });
  await syncNow(N, "main");
  await syncNow(O, "old"); await syncNow(N, "main");
  const got = NEW();
  for (const k of Object.keys(want)) check(J(got[k]) === J(want[k]), `main still has ${k} after the old phone's edits and syncs (${J(got[k]).slice(0, 140)})`, `${J(want[k])}\n   -> ${J(got[k])}`);
  const c75 = tank(keep(N), "Community 75"), n12 = tank(keep(N), "Nano 12");
  check((c75.livestock || []).some((r) => r.name === "Panda Cory" && r.count === 8) && n12.wcDays === 5, `main has the old phone's edits too (Panda Cory ${J((c75.livestock || []).find((r) => r.name === "Panda Cory"))}, Nano 12 every ${n12.wcDays})`);
  const wcs = recs(keep(N), "log").map((x) => x.d).filter((x) => x.type === "wc" && x.date === "2026-12-20");
  check(wcs.length === 1, `main has the old phone's water change (${wcs.length})`);
  await N.card()._render(); await tick(80);
  const end = keep(N);
  for (const r of recs(end, "supplies")) say(`  supply ${r.s}: ${J(r.d)}`);
  for (const r of recs(end, "log").filter((x) => ["topoff", "health"].includes(x.d.type))) say(`  log ${r.s}: ${J(r.d)}`);
  say("main's Shopping List:", J(N.card()._shopItems().map((x) => [x.name, !!x.got, !!x.sup])), "| Room Equipment:", J(N.card()._rgList().map((x) => [x.name, x.last, x.every, x.everyU])), "| Supplies:", J(N.card()._model().supplies.map((x) => x.name)));
  const ns = M.seen(N); say("main sees:", J(ns.map((x) => [x.name, x.status, x.nextWc])));
  check(!N.errors.length && !O.errors.length, "no page error on either phone at the end", [...O.errors, ...N.errors].join("\n"));
  // the phones agree with each other and with Home Assistant
  const flat = (f) => ["tanks", "log", "supplies"].map((n) => recs(f, n).map((x) => J([x.s, x.st, x.d])).sort().join("\n")).join("\n--\n");
  check(flat(keep(N)) === flat(keep(O)), "both phones hold the same records at the end");
  // ---- B. at the same time: both phones in sync, then both change the same records before either syncs ----
  //   main: closes the Health case as Recovered and marks the RO/DI cartridges ✓ Replaced (Room Equipment)
  //   old (a minute later): Edit Entry on the same Health case (a note); Supplies → RO/DI Cartridges → Qty 3
  //   then main syncs first, the old phone second (the order that lets the older engine decide last)
  L.setClock("2026-12-21T09:00:00");
  N = await L.boot({ read: L.newReader(), label: "main", ha, files: keep(N), ls: N.lsDump(), idb: N.idbs });
  const caseId = recs(keep(N), "log").map((x) => x.d).find((x) => x.type === "health").id;
  await N.card()._hlClose(caseId, "recovered", "2026-12-21", true); await tick(80);
  const rgN = N.card()._rgList().find((x) => x.name === "RO/DI Cartridges"); await N.card()._rgDone(rgN.uid); await tick(120);
  const wantB = { outcome: (recs(keep(N), "log").find((x) => x.d.id === caseId) || {}).d.outcome, last: (recs(keep(N), "supplies").find((x) => x.s === "RO/DI Cartridges") || {}).d.last };
  say("B: main closed the case and replaced the cartridges:", J(wantB));
  L.setClock("2026-12-21T09:01:00");
  O = await L.boot({ read: L.dirReader(OLD), label: "old", ha, files: keep(O), ls: O.lsDump(), idb: O.idbs });
  await editEntry("Quarantine 10", /Health|Not Eating|health/i, "Health case (B)", async () => { if (O.$("le_note")) L.set(O, "le_note", "B: old phone note"); });
  await closeAll(O);
  { const s0 = O.card()._model().supplies.find((x) => x.name === "RO/DI Cartridges"); if (s0) await L.act(O, "old: Supplies → RO/DI Cartridges → Qty 3", async () => { Object.assign(O.card()._state, { modal: "supply", supEdit: s0.uid, open: null }); await O.card()._render(); await tick(100); L.set(O, "sp_qty", "3"); L.click(O, "spsave"); }, { wait: 450 }); }
  await closeAll(O);
  L.setClock("2026-12-21T09:05:00");
  await syncNow(N, "main"); await syncNow(O, "old"); await syncNow(N, "main"); await syncNow(O, "old");
  const hc = (recs(keep(N), "log").find((x) => x.d.id === caseId) || {}).d || {}, rg = (recs(keep(N), "supplies").find((x) => x.s === "RO/DI Cartridges") || {}).d || {};
  say("B after the syncs, on main:", J({ case: { outcome: hc.outcome, closed: hc.closed, note: hc.note }, rodi: { last: rg.last, done: (rg.done || []).length, qty: rg.qty } }));
  check(hc.outcome === wantB.outcome && /B: old phone note/.test(hc.note || ""), "B: the case stays Recovered (main) with the old phone's note", J(hc));
  check(rg.last === wantB.last && (rg.done || []).length >= 1, "B: the cartridges stay ✓ Replaced (main) after the old phone's Qty edit", J(rg));
  check(!N.errors.length && !O.errors.length, "B: no page error", [...O.errors, ...N.errors].join("\n"));
  say("\nFAILS:\n" + (fails.join("\n") || "(none)"));
  fs.mkdirSync(path.join(L.OUT, "out"), { recursive: true });
  fs.writeFileSync(path.join(L.OUT, "out", `sip-twophones-${path.basename(OLD)}.txt`), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(L.OUT, "out", `sip-twophones-${path.basename(OLD)}.txt`), out.join("\n") + "\nCRASH " + (e && e.stack) + "\n"); process.exit(1); });
