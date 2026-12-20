// Z3 sync chaos: random sessions with two or three devices against one fake Home Assistant, settled and checked.
//   REPO=<checkout> node z3.js [sessions] [scenario|all] [firstSeed] [steps]
//   TRACE=1 ... prints one session step by step.
// Scenarios (see SCEN): pair (phone + dashboard), two (two phones), three (two phones + dashboard), skew, cut, kill,
// lists (lists emptied / deleted in HA, phone files lost), race (devices act in the middle of another's sync),
// late (HA finishes a timed-out call later), chaos (all of it), big (5,000-entry log).
const L = require("./z3lib.js");
const { S, FS, FL, J, P, clone, REAL, rng, makeHA, idOf, proj, diff, LISTS, ALL, EID } = L;
const { Phone, Dash, OWED_FILE } = require("./devices.js");
const DAY = 864e5;

const SCEN = {
  pair:  { phones: 1, dash: 1, skew: 0, cut: 0, kill: 0, lists: 0, race: 0, late: 0, offline: 0.25 },
  two:   { phones: 2, dash: 0, skew: 0, cut: 0, kill: 0, lists: 0, race: 0, late: 0, offline: 0.25 },
  three: { phones: 2, dash: 1, skew: 0, cut: 0, kill: 0, lists: 0, race: 0, late: 0, offline: 0.25 },
  skew:  { phones: 2, dash: 1, skew: 600000, cut: 0, kill: 0, lists: 0, race: 0, late: 0, offline: 0.25 },
  cut:   { phones: 2, dash: 1, skew: 0, cut: 0.4, kill: 0, lists: 0, race: 0, late: 0, offline: 0.25 },
  kill:  { phones: 2, dash: 1, skew: 0, cut: 0, kill: 0.2, lists: 0, race: 0, late: 0, offline: 0.25 },
  lists: { phones: 2, dash: 1, skew: 0, cut: 0, kill: 0, lists: 0.04, race: 0, late: 0, offline: 0.25 },
  race:  { phones: 2, dash: 1, skew: 0, cut: 0, kill: 0, lists: 0, race: 0.08, late: 0, offline: 0.1 },
  late:  { phones: 2, dash: 1, skew: 0, cut: 0.3, kill: 0, lists: 0, race: 0, late: 1, offline: 0.25 },
  chaos: { phones: 2, dash: 1, skew: 600000, cut: 0.25, kill: 0.1, lists: 0.02, race: 0.04, late: 0, offline: 0.25 },
  imports: { phones: 2, dash: 1, skew: 0, cut: 0.1, kill: 0.05, lists: 0, race: 0, late: 0, offline: 0.25, imports: 0.008 },
  // ZR: build 87 reads the 4 lists again before writing, so a fault index of 6+ now lands on that re-read instead of a
  // write. cutw / latew move those faults 4 calls later, so they hit the plan's writes as often as in Z3.
  cutw:  { phones: 2, dash: 1, skew: 0, cut: 0.4, kill: 0, lists: 0, race: 0, late: 0, offline: 0.25, shift: 1 },
  latew: { phones: 2, dash: 1, skew: 0, cut: 0.3, kill: 0, lists: 0, race: 0, late: 1, offline: 0.25, shift: 1 },
  big:   { phones: 2, dash: 1, skew: 300000, cut: 0.2, kill: 0.08, lists: 0.01, race: 0.02, late: 0, offline: 0.25, big: 5000 },
};

const NAMES = ["Neon", "Guppy", "Cherry Shrimp", "Otocinclus", "Platy"];
const GEAR = [{ name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }, { name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }];

async function session(scName, seed, steps = 120) {
  const C = SCEN[scName], R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)], ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const out = { scName, seed, viol: [], known: [], design: [], notes: {}, syncs: 0, reviews: 0, lostReviews: 0, phoneWinsReviews: 0, kills: 0, restarts: 0, followUps: 0, recountFails: 0, recountNotes: [], offlineTries: 0, syncErrors: {}, leftAfter: 0, actions: 0, actionsOk: 0, races: 0, lateApplied: 0, wipes: 0, listDeletes: 0, fileLoss: 0, imports: 0, slow: { sync: 0, act: 0 }, haCopyChecks: 0, snapChecks: 0 };
  const note = (k) => { out.notes[k] = (out.notes[k] || 0) + 1; };
  const bad = (kind, msg, extra) => { if (!out.viol.some((v) => v.kind === kind && v.msg === msg)) out.viol.push({ kind, msg, ...(extra || {}) }); };
  const trace = []; const T = (m) => { if (process.env.TRACE) trace.push(`${((REAL.t - T0) / 1000).toFixed(0)}s ${m}`); };
  REAL.t = Date.UTC(2026, 11, 1, 17) + seed * 1000; const T0 = REAL.t;
  const ha = makeHA();
  const skewOf = () => (C.skew ? Math.round((R() * 2 - 1) * C.skew) : 0);
  const phones = []; for (let i = 0; i < C.phones; i++) phones.push(await new Phone(i ? "phone2" : "phone", ha, R, skewOf(), out).start());
  const dash = C.dash ? new Dash("dash", ha, R, skewOf(), out) : null;
  const devs = [...phones, ...(dash ? [dash] : [])];
  const skewByDev = Object.fromEntries(devs.map((d) => [d.name, d.skew]));
  skewByDev["ha-admin"] = 0;

  // ---------- ledger: every change a person made, record by record, in real time ----------
  const ledger = new Map(); let seq = 0;
  const ev = (list, id, e) => { const k = `${list}:${id}`; if (!ledger.has(k)) ledger.set(k, []); ledger.get(k).push({ t: REAL.t, seq: ++seq, ...e }); };
  let inRace = false;
  const record = (dev, before, after, flags = {}) => { if (inRace) flags = { ...flags, inRace: true }; for (const d of diff(before, after)) ev(d.list, d.id, { dev, kind: d.kind, proj: d.proj, projChanged: d.projChanged, fields: d.fields, ...flags }); };

  // ---------- checks made while it runs ----------
  const checks = {
    // a sync about to remove records from Home Assistant: its copy of them must be saved first (before-ha-change.json)
    onCall(ph, m) {
      if (m.type !== "call_service" || m.service !== "remove_item") return;
      const list = L.NAME_OF[m.target && m.target.entity_id]; if (!list || list === "deleted") return;
      out.haCopyChecks++;
      const copy = ph.readJson(S.HA_COPY_FILE), items = copy && copy.ha && copy.ha[list];
      const now = ha.lists[EID[list]];
      for (const u of m.service_data.item) {
        const it = now.find((x) => x.uid === u); if (!it) continue;
        if (!items || !items.some((x) => x.uid === u && x.description === it.description)) bad("no-ha-copy", `${ph.name} removed ${list} ${idOf(it)} from HA without it in before-ha-change.json`);
      }
    },
    // a sync that changed or removed phone records: the copy before it (before-last-sync.json) must hold them
    afterSync(ph, r, pre, approved) {
      if (!r || r.status !== "done" || !r.plan) return;
      if (process.env.TRACE && r.left && r.left.some((x) => /deleted/.test(x))) {
        const k = (items) => new Set(items.map((it) => { const d = P(it.description) || {}; return `${d.list}:${d.id}`; }));
        const a = k(ph.lists().deleted), b = k(ha.view().deleted);
        T(`  LEFT deleted: phone-only ${[...a].filter((x) => !b.has(x)).join(",")} HA-only ${[...b].filter((x) => !a.has(x)).join(",")}`);
        for (const o of r.plan.haOps.concat(r.plan.phoneOps).filter((o) => o.list === "deleted")) T(`    plan ${r.plan.haOps.includes(o) ? "HA" : "phone"} ${o.op} deleted ${o.description ? (P(o.description) || {}).list + ":" + (P(o.description) || {}).id : o.uid}`);
      }
      for (const [side, ops] of [["phone", r.plan.phoneOps], ["HA", r.plan.haOps]]) for (const l of LISTS) { const n = ops.filter((o) => o.op === "remove" && o.list === l && !o.marked).length; if (n > 5 && !approved) bad("silent-mass-removal", `${ph.name} sync removed ${n} ${l} from ${side} with no deletion records and no review`); }
      const rm = r.plan.phoneOps.filter((o) => o.op !== "add" && o.list !== "deleted");
      if (!rm.length) return;
      out.snapChecks++;
      const snap = ph.readJson(S.SNAPSHOT_FILE);
      for (const o of rm) {
        const old = pre[o.list].find((x) => x.uid === o.uid); if (!old) continue;
        if (!snap || !snap.phone || !snap.phone[o.list].some((x) => x.uid === o.uid && x.description === old.description)) bad("no-snapshot", `${ph.name} sync changed ${o.list} ${idOf(old)} without it in before-last-sync.json`);
      }
    },
  };
  // a delete cut off between its two saves (remove, then the marker) leaves no marker: noted, so the ledger knows
  // ---------- what a device shows ----------
  const view = (dev) => { const ls = dev.lists(); return { tanks: ls.tanks.map((x) => ({ it: x, d: P(x.description) || {} })), log: ls.log.map((x) => ({ it: x, d: P(x.description) || {} })), supplies: ls.supplies.map((x) => ({ it: x, d: P(x.description) || {} })) }; };
  const today = (dev, off = 0) => FL.localDate(REAL.t + dev.skew - off * DAY, dev instanceof Dash ? -420 : undefined);

  // ---------- one action a person takes on a device ----------
  let nSup = 0, nTank = 0;
  async function act(dev, forced) {
    const V = view(dev), live = V.tanks.filter((t) => !t.d.archived);
    const r = R();
    let service = null, data = null, todo = null;
    const kind = forced || (r < 0.32 ? "live" : r < 0.47 ? "other" : r < 0.56 ? "edit" : r < 0.65 ? "del" : r < 0.69 ? "move" : r < 0.77 ? "tank" : r < 0.79 ? "rows" : r < 0.81 ? "addtank" : "sup");
    const tk = live.length ? pick(live) : null;
    if ((kind === "live" || kind === "other" || kind === "move" || kind === "tank" || kind === "rows") && !tk) return act(dev, "addtank");
    if (kind === "live") {
      const rows = (tk.d.livestock || []).map((x) => x.name);
      const type = pick(["added", "added", "loss", "sale", "count", "birth"]);
      const what = rows.length && R() < 0.85 ? pick(rows) : pick(NAMES);
      service = "fish_log"; data = { tank: tk.d.id, type, what, count: type === "count" ? ri(0, 20) : ri(1, 5), date: today(dev, R() < 0.7 ? 0 : ri(1, 6)), ...(R() < 0.3 ? { note: `n${seq}` } : {}) };
    } else if (kind === "other") {
      const type = pick(["wc", "feed", "test", "note", "dose", "filter"]);
      service = "fish_log"; data = { tank: tk.d.id, type, date: today(dev, R() < 0.8 ? 0 : ri(1, 4)), ...(type === "wc" ? { pct: ri(10, 50) } : type === "filter" ? { what: pick(GEAR).name } : type === "test" ? { extra: { p_ph: 6.5 + R() } } : type === "dose" ? { what: "Prime", extra: { amount: ri(1, 5), unit: "ml" } } : { note: `note ${seq}` }) };
    } else if (kind === "edit" || kind === "del") {
      const es = V.log.filter((e) => e.d.id); if (!es.length) return act(dev, "live");
      const e = pick(es);
      if (kind === "del") { service = "fish_log_remove"; data = { id: e.d.id }; }
      else {
        const livestock = ["added", "loss", "sale", "count", "birth"].includes(e.d.type);
        const ch = livestock && R() < 0.6 ? (R() < 0.5 ? { count: ri(0, 8) } : { date: today(dev, ri(0, 6)) }) : { note: `edit ${seq}` };
        service = "fish_edit"; data = { id: e.d.id, changes: ch };
      }
    } else if (kind === "move") {
      const other = live.filter((t) => t !== tk); const rows = (tk.d.livestock || []).filter((x) => Number(x.count) > 0);
      if (!other.length || !rows.length) return act(dev, "live");
      service = "fish_move"; data = { from: tk.d.id, to: pick(other).d.id, what: pick(rows).name, count: 1, date: today(dev) };
    } else if (kind === "tank") {
      const x = R(); let ch;
      if (x < 0.45) ch = { wcDays: ri(3, 21) };
      else if (x < 0.7) ch = { food: pick(["flakes", "pellets", "frozen", "repashy"]) };
      else if (x < 0.85) ch = { archived: !tk.d.archived };
      else ch = { name: `${tk.d.name.split(" ~")[0]} ~${ri(1, 9)}` };
      service = "fish_tank_update"; data = { tank: tk.d.id, changes: ch };
    } else if (kind === "rows") {
      // Edit Tank's livestock rows as the card sends them: rows keep their base; a row renamed carries renamedFrom; new rows fresh
      const ls = (tk.d.livestock || []).map((x) => (({ renamedFrom, fresh, ...k }) => k)(x));
      const y = R();
      if (y < 0.4 && ls.length) { const i = ri(0, ls.length - 1); ls.splice(i, 1); }
      else if (y < 0.7 && ls.length) { const i = ri(0, ls.length - 1), nm = pick(NAMES); if (!ls.some((q) => q.name === nm)) ls[i] = { ...ls[i], name: nm, renamedFrom: ls[i].name }; }
      else { const nm = pick(NAMES); if (!ls.some((q) => q.name === nm)) ls.push({ name: nm, count: null, fresh: true }); }
      service = "fish_tank_update"; data = { tank: tk.d.id, changes: { livestock: ls } };
    } else if (kind === "addtank") {
      if (live.length >= 4) return act(dev, "live");
      const nm = `${dev.name === "dash" ? "D" : dev.name === "phone" ? "P" : "Q"}${++nTank} Tank`;
      service = "fish_tank_update"; data = { tank: nm, add: true, changes: { group: "Fish", wcDays: 7, volume: 20, equipmentList: clone(GEAR) } };
    } else { // supplies: add / + or − / edit / delete (the card writes these with plain todo calls, stamped)
      const sups = V.supplies.filter((s) => s.d.id), y = R();
      if (!sups.length || y < 0.3) { const name = `Supply ${dev.name[0]}${++nSup}`; todo = [["add_item", { entity_id: EID.supplies, item: name, description: J({ id: `sup-${Date.now() + dev.skew}-${nSup}`, qty: ri(1, 5), unit: "bottles", updated: REAL.t + dev.skew, v: 1 }) }]]; }
      else {
        const s = pick(sups);
        if (y < 0.8) { const d = { ...s.d, qty: Math.max(0, (Number(s.d.qty) || 0) + pick([-1, 1, 2])), updated: REAL.t + dev.skew, v: 1 }; todo = [["update_item", { entity_id: EID.supplies, item: s.it.uid, ...(R() < 0.2 ? { rename: `${s.it.summary.split(" *")[0]} *${ri(1, 9)}` } : {}), description: J(d) }]]; }
        else todo = [["remove_item", { entity_id: EID.supplies, item: s.it.uid }], ["add_item", { entity_id: EID.deleted, item: String(s.d.id), description: J({ id: s.d.id, list: "supplies", deleted: REAL.t + dev.skew, summary: s.it.summary, v: 1 }) }]];
      }
    }
    // run it, with a possible kill on a phone, and check it saved all or nothing
    out.actions++;
    const before = clone(dev.lists());
    const isPhone = dev instanceof Phone;
    if (isPhone && C.kill && R() < C.kill) { dev.backend.budget = ri(0, 4); dev.backend.torn = R() < 0.5; }
    if (dash && dev === dash && C.cut && R() < C.cut * 0.5) dash.fault = { at: ri(1, 10), mode: pick(["before", "after", "error", "error"]) }; // the dashboard's socket has no call timeout
    const raceBefore = out.races, op0 = ha.opsLog.length;
    const t0 = Date.now ? process.hrtime.bigint() : 0n;
    let res, flags = {};
    if (service) res = await dev.script(service, data);
    else {
      // supplies: one save per call; a delete is two (remove, then the marker), as the card does it
      const rs = [];
      for (const [s, d] of todo) { const x = await dev.todo(s, d); rs.push(x); if (!x.ok) break; if (isPhone && dev.backend.dead) break; }
      res = rs[0].ok ? { ok: true } : rs[0];
      if (todo.length === 2 && rs[0].ok && !(rs[1] && rs[1].ok)) { flags.noMarker = true; flags.told = !!rs[1]; } // removed, marker not saved
    }
    const ms = Number(process.hrtime.bigint() - t0) / 1e6; if (ms > out.slow.act) out.slow.act = ms;
    if (isPhone) {
      dev.backend.budget = Infinity;
      if (dev.backend.dead) { await dev.restart({ sync: false }); res = { ok: false, error: "killed", killed: true }; }
    }
    const after = clone(dev.lists());
    const ch = diff(before, after);
    T(`${dev.name} ${service || todo.map((x) => x[0]).join("+")} ${J(data || {}).slice(0, 140)} -> ${res.ok ? "ok" : res.error}${ch.length ? ` [${ch.map((c) => c.kind + ":" + c.list + ":" + c.id).join(",")}]` : ""}`);
    if (res.ok) out.actionsOk++;
    // all or nothing (no other device wrote in between: only when no race ran inside it)
    if (out.races === raceBefore && !res.killed) {
      if (!res.ok && ch.length && !flags.noMarker) {
        if (/Part of it was saved|May Not Have Saved/.test(res.error || "")) note(`dash said part saved/may not have saved`);
        else bad("said-not-saved-but-saved", `${dev.name} ${service || "todo"} said "${(res.error || "").slice(0, 80)}" but changed ${ch.length} records`, { seed });
      }
    }
    if (ch.length) {
      if (dev === dash && out.races !== raceBefore) { // others wrote during this save: only the records this save wrote are its own
        const mine = new Set(ha.opsLog.slice(op0).filter((o) => o.who === dash.name).map((o) => `${o.list}:${o.id}`));
        const keep = (ls) => Object.fromEntries(Object.entries(ls).map(([l, a]) => [l, a.filter((it) => mine.has(`${l}:${idOf(it)}`))]));
        record(dev.name, keep(before), keep(after), flags);
        // ZR: a record this save removed that another device's sync put back inside the save is still this save's delete
        const lastOp = new Map(); for (const o of ha.opsLog.slice(op0)) if (o.who === dash.name && LISTS.includes(o.list) && o.id) lastOp.set(`${o.list}:${o.id}`, o.op);
        const dels = new Set(diff(keep(before), keep(after)).filter((d) => d.kind === "del").map((d) => `${d.list}:${d.id}`));
        for (const [k, op] of lastOp) if (op === "remove_item" && !dels.has(k)) { const i = k.indexOf(":"); ev(k.slice(0, i), k.slice(i + 1), { dev: dev.name, kind: "del", ...flags, inRace: true }); }
      } else record(dev.name, before, after, flags);
    }
    if (isPhone && ch.length) dev.dirty = true;
    if (process.env.DUMPROWS) for (const [w, ls] of [["HA", ha.view()], ...phones.map((p) => [p.name, p.lists()])]) { const it = ls.tanks.find((x) => (P(x.description) || {}).id === process.env.DUMPROWS); if (it) T(`  ROWS ${w}: ${(P(it.description).livestock || []).map((x) => `${x.name}[${x.base && x.base.rid}]`).join(", ")}`); }
    return res;
  }

  // ---------- chaos on Home Assistant's side ----------
  const missing = new Map(); // eid -> steps until it is made again (empty)
  function wipeList(list) { // someone empties the list in Home Assistant (outside the card: no deletion records)
    const eid = EID[list], before = clone(ha.view());
    if (!ha.lists[eid].length) return;
    ha.lists[eid] = []; out.wipes++;
    record("ha-admin", before, ha.view(), { wipe: true });
    T(`HA: ${list} emptied`);
  }
  function deleteList(list) { // the list (entity) is deleted; it is made again empty a few steps later
    const eid = EID[list], before = clone(ha.view());
    ha.missing.add(eid); missing.set(eid, ri(2, 10)); out.listDeletes++;
    ha.lists[eid] = [];
    record("ha-admin", before, ha.view(), { wipe: true });
    T(`HA: ${list} deleted`);
  }
  async function loseFiles(ph) { // the phone loses one list's files (both copies)
    const list = pick(["tanks", "log", "supplies"]);
    delete ph.files[`${list}.json`]; delete ph.files[`${list}.json.new`]; out.fileLoss++;
    const before = clone(ph.lists());
    await ph.restart({ sync: false });
    record(`${ph.name}-disk`, before, ph.lists(), { lostFiles: true });
    T(`${ph.name}: lost ${list} files`);
  }
  // Replace Everything on a phone with a backup it exported earlier (app.js replaceEverything, lines 219-236)
  const backups = new Map(), importWindows = [];
  async function importBackup(ph) {
    const b = backups.get(ph.name); if (!b) { backups.set(ph.name, clone(ph.lists())); return; }
    const parsed = FS.parseBackup(J({ format: FS.BACKUP_FORMAT, version: FS.BACKUP_VERSION, exported: new Date().toISOString(), lists: b }));
    if (!parsed.ok) { note("backup didn't parse: " + parsed.error); return; }
    const before = clone(ph.lists());
    await L.as(ph, async () => ph.local.run(async () => {
      await ph.store.backend.write(S.IMPORT_FILE, ph.store.isEmpty() ? "" : JSON.stringify({ at: Date.now(), phone: ph.store.lists, why: "import" }));
      await ph.store.importBackup(parsed);
      await ph.store.backend.write(S.STATE_FILE, JSON.stringify({ phoneWins: true, at: Date.now() }));
      await ph.store.backend.write(OWED_FILE, "");
      await ph.store.load();
    }));
    ph.importCopy = ph.files[S.IMPORT_FILE]; ph.importAt = REAL.t; ph.importSynced = null; out.imports++;
    record(ph.name, before, ph.lists(), { imported: true });
    backups.delete(ph.name);
    ph.dirty = true; ph.waiting = false;
    T(`${ph.name}: Replace Everything with an older backup`);
  }

  // ---------- one device acts in the middle of another's sync ----------
  let depth = 0, settling = false;
  ha.hook = async (who, m, c) => {
    if (settling || depth || !C.race || R() >= C.race) return;
    depth++; out.races++; inRace = true;
    try {
      const others = devs.filter((d) => d.name !== who);
      const d = pick(others);
      if (d instanceof Phone && R() < 0.5 && d.online && !d.busy) { T(`  race: ${d.name} syncs inside ${who}'s call ${c.k}`); await d.haSync({ checks }); if (d.dead) await d.restart({ sync: false }); }
      else if (d instanceof Phone) { T(`  race: ${d.name} card action inside ${who}'s call ${c.k}`); await act(d); }
      else { T(`  race: dashboard saves inside ${who}'s call ${c.k}`); await act(d); }
    } finally { depth--; inRace = false; }
  };

  async function phoneSync(ph, opts = {}) {
    if (!settling) {
      if (C.cut && R() < C.cut) ph.fault = { at: ((a) => (C.shift && a >= 6 ? a + 4 : a))(ri(1, 14)), mode: pick(["before", "after", "timeout", "error"]), eff: C.late ? pick(["none", "now", "late", "late"]) : pick(["none", "now"]) };
      if (C.kill && R() < C.kill) { ph.backend.budget = ri(0, 8); ph.backend.torn = R() < 0.5; }
    }
    const t0 = process.hrtime.bigint();
    if (process.env.DBGT) { const id = process.env.DBGT, g = (ls) => { const it = (ls.tanks || []).find((y) => (P(y.description) || {}).id === id); const t = it && P(it.description); return t ? J({ eq: t.equipmentList, fat: t.fat, upd: t.updated }) : "none"; }; const st = P(ph.files[S.STATE_FILE]) || {}; const b = st.base && st.base.lists && st.base.lists.tanks && st.base.lists.tanks[id]; T(`DBGT ${ph.name} before sync: phone ${g(ph.lists())} | HA ${g(ha.view())} | base ${b ? J((JSON.parse(b)[2] || {}).equipmentList) : "none"} phoneWins=${st.phoneWins}`); }
    const x = await ph.haSync({ ...opts, checks });
    const ms = Number(process.hrtime.bigint() - t0) / 1e6; if (ms > out.slow.sync) out.slow.sync = ms;
    ph.backend.budget = Infinity;
    T(`${ph.name} sync${opts.approve ? " (OK)" : ""}: ${x.status}${x.r && x.r.plan ? ` toHA=${x.r.plan.haOps.length} toPhone=${x.r.plan.phoneOps.length}${x.r.left && x.r.left.length ? " LEFT=" + x.r.left.join("+") : ""}${x.r.lost ? " LOST" : ""}${x.r.phoneWins ? " PHONEWINS" : ""}` : ""}${x.err ? " " + x.err : ""}`);
    if (process.env.TRACE && x.r && x.r.plan) for (const [side, ops] of [["HA", x.r.plan.haOps], ["phone", x.r.plan.phoneOps]]) for (const o of ops) T(`    ${side} ${o.op} ${o.list} ${o.description ? (P(o.description) || {}).id : o.uid}${o.marked ? " (marked)" : ""}`);
    if (x.status === "done") ph.dirty = false;
    if (x.status === "done" && ph.importAt && !ph.importSynced) { ph.importSynced = REAL.t; importWindows.push([ph.importAt, REAL.t]); }
    if (ph.dead) { await ph.restart(); T(`${ph.name} restarted`); }
    return x;
  }

  // ---------- start: phone 1 has data, first sync (approved); then the other devices join ----------
  const p1 = phones[0];
  await act(p1, "addtank"); await act(p1, "addtank");
  for (const t of view(p1).tanks) for (const nm of ["Neon", "Guppy"]) await p1.script("fish_log", { tank: t.d.id, type: "added", what: nm, count: ri(3, 12), as_new: true, date: today(p1, 20) });
  if (C.big) await bigLog(p1, C.big, R);
  for (let i = 0; i < 6; i++) await act(p1, pick(["live", "other", "sup", "sup"]));
  ledger.clear(); // the starting data isn't part of the test: only its sync
  const seedLedger = () => { for (const l of LISTS) for (const it of p1.lists()[l]) { const id = idOf(it); if (id) ev(l, id, { dev: "start", kind: "put", proj: proj(l, it), projChanged: true, ...(l === "tanks" ? { fields: L.tankFields(it) } : {}) }); } };
  seedLedger();
  settling = true;
  for (const ph of phones) { const a = await phoneSync(ph); if (a.status === "review") await phoneSync(ph, { approve: true, manual: true }); }
  settling = false;
  backups.set(p1.name, clone(p1.lists()));

  // ---------- the random part ----------
  for (let step = 0; step < steps; step++) {
    REAL.t += R() < 0.6 ? ri(2, 90) * 1000 : ri(2, 40) * 60000;
    if (ha.late.length && R() < 0.6) { const n = ha.flushLate(); out.lateApplied += n; T(`HA finished ${n} timed-out calls late`); }
    for (const [eid, k] of [...missing]) { if (k <= 1) { ha.missing.delete(eid); missing.delete(eid); T(`HA: ${L.NAME_OF[eid]} made again (empty)`); } else missing.set(eid, k - 1); }
    const x = R();
    if (x < 0.42) await act(pick(devs));
    else if (x < 0.72) { const ph = pick(phones); if (ph.dirty || R() < 0.4) await phoneSync(ph); }
    else if (x < 0.8) { const ph = pick(phones); if (C.offline && R() < C.offline * 2) { ph.online = !ph.online; T(`${ph.name} ${ph.online ? "online" : "offline"}`); } }
    else if (x < 0.87) { const ph = pick(phones); if (ph.waiting) { if (R() < 0.85) await phoneSync(ph, { approve: true, manual: true }); else { ph.waiting = false; T(`${ph.name}: Not Now on the plan`); } } }
    else if (x < 0.9) { const ph = pick(phones); await ph.restart(); T(`${ph.name} app restarted`); if (ph.dead) await ph.restart(); }
    else if (x < 0.93 && C.lists) { const y = R(), list = pick(["tanks", "log", "log", "supplies", "deleted"]); if (y < C.lists * 8) wipeList(list); else if (y < C.lists * 12 && !missing.size && list !== "deleted") deleteList(list); else if (y < C.lists * 16) await loseFiles(pick(phones)); }
    else if (x < 0.93 + (C.imports || 0)) { if (C.imports) await importBackup(pick(phones)); }
    else if (x < 1) { const ph = pick(phones); if (ph.dirty) await phoneSync(ph); }
  }

  if (process.env.DEBUGID) { const id = process.env.DEBUGID; for (const [w, ls] of [["HA", ha.view()], ...phones.map((p) => [p.name, p.lists()])]) for (const l of ALL) for (const it of ls[l]) if ((it.description || "").includes(id)) T(`DEBUG ${w} ${l} ${it.uid} ${it.summary} ${it.description}`); for (const p of phones) { const st = P(p.files[S.STATE_FILE]); T(`DEBUG ${p.name} base: ${st && st.base ? st.base.lists.supplies[id] : "none"} marker@base ${st && st.base ? st.base.markers["supplies:" + id] : ""}`); } }
  if (process.env.SAVEFIX) require("fs").writeFileSync(process.env.SAVEFIX, J({ ha: ha.lists, phones: phones.map((p) => ({ name: p.name, skew: p.skew, files: p.files })), t: REAL.t }));
  // ---------- ZR: equal timestamps: two sides hold different versions of one record with the same `updated` ----------
  { const seen = new Map(); out.tie = 0;
    for (const ls of [ha.view(), ...phones.map((p) => p.lists())]) for (const l of LISTS) for (const it of ls[l]) { const d = P(it.description) || {}; if (!d.id || d.updated == null) continue; const k = `${l}:${d.id}:${d.updated}`, c = J(d) + "|" + it.summary; if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(c); }
    for (const v of seen.values()) if (v.size > 1) out.tie++; }
  // ---------- settle: everything online, nothing failing; syncs (OK on every plan) until nothing changes ----------
  settling = true;
  const n1 = ha.flushLate(); out.lateApplied += n1; if (n1) T(`HA finished ${n1} timed-out calls late (settle)`);
  for (const eid of [...missing.keys()]) { ha.missing.delete(eid); missing.delete(eid); }
  for (const ph of phones) { ph.online = true; ph.fault = null; ph.backend.budget = Infinity; if (ph.dead) await ph.restart({ sync: false }); }
  if (dash) dash.fault = null;
  let quiet = 0, rounds = 0;
  while (quiet < 2 && rounds < 12) {
    rounds++;
    const w0 = J(ha.view()), p0 = phones.map((p) => J(p.lists()));
    for (const ph of phones) {
      let a = await phoneSync(ph, { manual: true });
      if (a.status === "review") a = await phoneSync(ph, { approve: true, manual: true });
      if (a.status === "review") a = await phoneSync(ph, { approve: true, manual: true });
      if (a.status !== "done") bad("settle-sync-failed", `${ph.name} settle sync ended ${a.status} ${a.err || ""}`);
    }
    if (process.env.DUMPTANK) T(`DUMP ${J((P((ha.view().tanks.find((x) => (x.description || "").includes('"id":"' + process.env.DUMPTANK + '"')) || {}).description) || {}))}`);
    const same = J(ha.view()) === w0 && phones.every((p, i) => J(p.lists()) === p0[i]) && phones.every((p) => !p.dirty);
    quiet = same ? quiet + 1 : 0;
  }
  if (quiet < 2) bad("no-settle", `still changing after ${rounds} rounds of syncs`);
  out.settleRounds = rounds; // ZR: 2 = nothing to do, 3 = one round settled it, 4+ = more than one sync round needed
  out.rounds = rounds;

  // ---------- checks ----------
  const H = ha.view();
  for (const ph of phones) {
    const d = S.differences(ph.lists(), H);
    if (d.length) bad("devices-differ", `${ph.name} differs from HA after settle: ${d.join(", ")}`);
    if (ph.files[OWED_FILE]) bad("recount-owed-left", `${ph.name} still owes a recount after settle`);
    if (ph.store.lost && Object.keys(ph.store.lost).length) bad("lost-not-cleared", `${ph.name} lost flags left: ${Object.keys(ph.store.lost)}`);
    if (ph.importCopy != null && ph.files[S.IMPORT_FILE] !== ph.importCopy) bad("import-copy-changed", `${ph.name} before-import.json changed after the import`);
  }
  // duplicates: no id twice in a list, no two tanks or rows with one name, no two rows with one id
  for (const [who, ls] of [["HA", H], ...phones.map((p) => [p.name, p.lists()])]) {
    for (const l of LISTS) {
      const ids = ls[l].map(idOf).filter(Boolean), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
      if (dup.length) bad("dup-id", `${who} has ${l} ${[...new Set(dup)].slice(0, 3).join(",")} twice`);
      const uids = ls[l].map((x) => x.uid), du = uids.filter((x, i) => uids.indexOf(x) !== i); if (du.length) bad("dup-uid", `${who} ${l} uid twice`);
    }
    const tn = ls.tanks.map((x) => String((P(x.description) || {}).name || x.summary).trim().toLowerCase());
    if (new Set(tn).size !== tn.length) bad("dup-tank-name", `${who} has two tanks named ${tn.find((x, i) => tn.indexOf(x) !== i)}`);
    for (const it of ls.tanks) {
      const t = P(it.description) || {}, rows = (t.livestock || []).filter((x) => x && typeof x === "object");
      const nm = rows.map((x) => String(x.name).toLowerCase()), rid = rows.map((x) => x.base && x.base.rid).filter(Boolean);
      if (new Set(nm).size !== nm.length) bad("dup-row", `${who} ${t.name}: two rows named ${nm.find((x, i) => nm.indexOf(x) !== i)}`);
      if (new Set(rid).size !== rid.length) bad("dup-rid", `${who} ${t.name}: two rows share an id`);
      for (const x of rows) if (typeof x.count === "number" && !(Number.isFinite(x.count) && x.count >= 0)) bad("bad-count", `${who} ${t.name} ${x.name} = ${x.count}`);
    }
    // the same entry twice under two ids (a save made twice): same type, tank, what, count, date, note and logged within 2 s
    // a record no person made (sync copies keep the id: a new id can only come from a person's save)
    for (const l of LISTS) for (const it of ls[l]) { const id = idOf(it); if (id && !ledger.has(`${l}:${id}`)) bad("unknown-record", `${who} has ${l} ${id} that no device's save made`); }
  }
  // counts: every row equals its log (a recount now changes nothing)
  const rc = FL.fishRecount(H, { rows: [], gone: {}, goneAt: {} }, { now: REAL.t });
  if (rc.ops.length && process.env.SAVESTATE) require("fs").writeFileSync(process.env.SAVESTATE, J(H));
  if (rc.ops.length) bad("counts-off", `after settle a recount still changes ${rc.result.changed.join(", ")}: ${rc.result.notes.join(" · ").slice(0, 200)}`);
  // nothing lost: each record is as its last change in real time left it
  const present = L.viewOf(H);
  for (const [k, evs] of ledger) {
    const [list, id] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
    const es = evs.filter((e) => list !== "tanks" || e.kind === "del" || e.projChanged).sort((a, b) => a.t - b.t || a.seq - b.seq);
    if (!es.length) continue;
    const last = es[es.length - 1], it = present[list].get(id);
    let what = null, win = null;
    if (last.kind === "put" && !it) { what = "lost"; win = [...es].reverse().find((e) => e.kind === "del"); }
    else if (last.kind === "del" && it) { what = "came-back"; win = [...es].reverse().find((e) => e.kind === "put" && e.proj === proj(list, it)) || [...es].reverse().find((e) => e.kind === "put"); }
    else if (last.kind === "put" && proj(list, it) !== last.proj) { what = "stale"; win = [...es].reverse().find((e) => e.kind === "put" && e.proj === proj(list, it)); }
    // ZR: a tank is judged setting by setting (build 87 joins tanks per setting): each setting as the last change to it left it
    if (what === "stale" && list === "tanks" && !process.env.WHOLE_TANK) {
      const exp = {}; for (const e of es) if (e.kind === "put" && e.fields) Object.assign(exp, e.fields);
      const fin = L.tankFields(it);
      // a gear's last-cleaned date is worked out from the log: the latest Filter Clean left for it on this tank is right too
      // (two devices each logged one; deleting one on a device that hadn't seen the other puts back the older date there)
      const cleanedFromLog = (k) => { const m = /^gear:(.*):last$/.exec(k); if (!m) return false; const ds = H.log.map((x) => P(x.description) || {}).filter((d) => d.type === "filter" && d.tankId === id && d.fx && d.fx.gear && Object.prototype.hasOwnProperty.call(d.fx.gear, m[1])).map((d) => d.date).sort(); return ds.length > 0 && fin[k] === J(ds[ds.length - 1]); };
      const off = Object.keys(exp).filter((k) => (k in fin ? fin[k] : "∅") !== exp[k] && !cleanedFromLog(k));
      if (process.env.DEBUGF) console.log("DEBUGF", id, J(es.filter((e) => e.fields).map((e) => [e.dev, ((e.t - T0) / 1000) | 0, e.fields])), "FINAL", J(fin));
      if (!off.length) { out.fieldJoined = (out.fieldJoined || 0) + 1; continue; }
      const lastF = [...es].reverse().find((e) => e.kind === "put" && e.fields && off.some((k) => k in e.fields));
      win = [...es].reverse().find((e) => e.kind === "put" && e.fields && off.every((k) => (k in e.fields) && e.fields[k] === (k in fin ? fin[k] : "∅"))) || null;
      const m = `tanks ${id} setting lost: ${off.map((k) => `${k} = ${(k in fin ? fin[k] : "∅").slice(0, 40)} (expected ${String(exp[k]).slice(0, 40)})`).join("; ")}; last change by ${lastF.dev} at ${((lastF.t - T0) / 1000) | 0}s${win ? `, kept ${win.dev} at ${((win.t - T0) / 1000) | 0}s` : ""}`;
      // a tank list emptied or deleted in Home Assistant after the change: what only HA had is gone (by design, as for any record)
      if (evs.some((e) => e.wipe && e.t >= lastF.t)) { out.design.push({ cls: "design: list emptied in HA after the change (tanks)", m }); continue; }
      const cls = (lastF.inRace || (win && win.inRace)) && !/^known|^design/.test(classify(list, what, lastF, win, evs, it)) ? "race-overwrite" : classify(list, what, lastF, win, evs, it);
      if (cls.startsWith("known")) out.known.push({ cls, m }); else if (cls.startsWith("design")) out.design.push({ cls, m }); else bad(cls, m, { seed });
      continue;
    }
    if (!what) continue;
    const m = `${list} ${id} ${what}: last ${last.kind} by ${last.dev} at ${((last.t - T0) / 1000) | 0}s${win ? `, kept ${win.kind} by ${win.dev} at ${((win.t - T0) / 1000) | 0}s` : ", no matching change"}`;
    const cls = classify(list, what, last, win, evs, it);
    if (cls.startsWith("known")) out.known.push({ cls, m }); else if (cls.startsWith("design")) out.design.push({ cls, m }); else bad(cls, m, { seed });
  }
  function classify(list, what, last, win, evs, it) {
    const gap = win ? Math.abs(last.t - win.t) : Infinity, sk = win ? Math.abs((skewByDev[last.dev] || 0) - (skewByDev[win.dev] || 0)) : 0;
    if (win && win.dev !== last.dev && gap <= sk + 3000 && sk > 0) return "known: clocks disagree (KNOWN_ISSUES)";
    if (last.wipe && what === "came-back") return "design: list emptied in HA, a device had edited it since its last sync (drop wins unless edited since)";
    if (win && win.wipe && !evs.some((e) => e.kind === "del" && !e.wipe && e.t < last.t)) return "wipe-lost"; // a device's later change lost to an emptied list
    if (last.noMarker && what === "came-back") return last.told ? "known-told: delete's marker didn't save (toast said so)" : "marker-lost-on-kill";
    if (last.lostFiles) return "design: phone files lost (copied back from HA)";
    if (last.imported || (win && win.imported) || importWindows.some(([a, b]) => last.t <= b) || (importWindows.length && evs.some((e) => e.imported))) return "design: Replace Everything with an older backup replaces what other devices had (the review says so)";
    if (list === "tanks" && what === "stale") return "tank-edit-lost";
    if (last.inRace && what !== "lost") return "race-overwrite";
    if (what === "lost" && (last.inRace || (win && win.inRace))) return "race-lost"; // ZR: a save inside another device's sync (finding 4)
    if (what === "lost" && evs.some((e) => e.kind === "del" && !e.wipe && e.dev !== last.dev && e.t < last.t)) return "edit-after-delete-lost";
    if (what === "stale" && win && win.t < last.t && evs.some((e) => e.inRace)) return "race-overwrite";
    return `data-${what}`;
  }
  if (process.env.TRACE) out.trace = trace;
  return out;
}

// ---------- a 5,000-entry log (fast: plain entries written straight to the phone, a few hundred livestock via fish_log) ----------
async function bigLog(ph, n, R) {
  const tanks = ph.lists().tanks.map((x) => P(x.description));
  const items = [];
  const t0 = Date.UTC(2023, 0, 1);
  for (let i = 0; i < n; i++) {
    const t = tanks[i % tanks.length], date = FL.localDate(t0 + Math.floor((i / n) * 1400) * DAY);
    const type = ["wc", "feed", "test", "note", "dose"][i % 5];
    const d = { id: `big-${i}`, type, date, tankId: t.id, sortKey: FL.sortKeyFor ? FL.sortKeyFor(date, i) : i, ...(type === "wc" ? { pct: 20 } : type === "test" ? { p_ph: 7 } : type === "dose" ? { what: "Prime", amount: 2, unit: "ml" } : { note: `old ${i}` }), fx: { tank: t.id }, updated: t0 + i * 1000, v: 1 };
    items.push({ summary: `${date} · ${type} · ${t.name}`, status: "needs_action", description: J(d) });
  }
  await ph.store.applyOps(items.map((it) => ({ op: "add", list: "log", ...it })));
  for (let i = 0; i < 150; i++) { const t = tanks[i % tanks.length]; await ph.script("fish_log", { tank: t.id, type: ["added", "loss", "count", "birth"][i % 4], what: ["Neon", "Guppy"][i % 2], count: 1 + (i % 4), date: FL.localDate(Date.UTC(2026, 6, 1) + i * DAY / 2) }); }
}

module.exports = { session, SCEN };

if (require.main === module) {
  (async () => {
    const n = +(process.argv[2] || 20), only = process.argv[3] || "all", first = +(process.argv[4] || 1), steps = +(process.argv[5] || 120);
    const names = only === "all" ? Object.keys(SCEN).filter((x) => x !== "big") : only.split(",");
    for (const sc of names) {
      const tot = { fieldJoined: 0, owedUsed: 0, sessions: 0, clean: 0, viol: {}, known: {}, design: {}, syncs: 0, reviews: 0, lostReviews: 0, kills: 0, races: 0, lateApplied: 0, wipes: 0, listDeletes: 0, fileLoss: 0, followUps: 0, recountFails: 0, actions: 0, actionsOk: 0, imports: 0, haCopyChecks: 0, snapChecks: 0, maxSync: 0, maxAct: 0, rounds: 0, notes: {}, syncErrors: {} };
      const ex = {}; const t0 = process.hrtime.bigint();
      for (let s = first; s < first + n; s++) {
        let o;
        try { o = await session(sc, s, steps); }
        catch (e) { tot.viol.crash = (tot.viol.crash || 0) + 1; (ex.crash = ex.crash || []).push(`seed ${s}: ${e.stack.split("\n").slice(0, 3).join(" | ")}`); continue; }
        tot.sessions++; if (!o.viol.length) tot.clean++;
        tot.hist = tot.hist || {}; tot.hist[o.settleRounds] = (tot.hist[o.settleRounds] || 0) + 1; // ZR
        if (o.settleRounds >= 4) (tot.slowSeeds = tot.slowSeeds || []).push(s);
        if (o.tie) { tot.tieSessions = (tot.tieSessions || 0) + 1; if (o.settleRounds >= 4) (tot.tieSlow = tot.tieSlow || []).push(s); }
        for (const v of o.viol) { tot.viol[v.kind] = (tot.viol[v.kind] || 0) + 1; (ex[v.kind] = ex[v.kind] || []).length < 4 && ex[v.kind].push(`seed ${s}: ${v.msg}`); }
        for (const k of o.known) tot.known[k.cls] = (tot.known[k.cls] || 0) + 1;
        for (const k of o.design) tot.design[k.cls] = (tot.design[k.cls] || 0) + 1;
        for (const k of ["fieldJoined", "owedUsed", "syncs", "reviews", "lostReviews", "kills", "races", "lateApplied", "wipes", "listDeletes", "fileLoss", "followUps", "recountFails", "actions", "actionsOk", "imports", "haCopyChecks", "snapChecks", "rounds"]) tot[k] += o[k] || 0;
        tot.maxSync = Math.max(tot.maxSync, o.slow.sync); tot.maxAct = Math.max(tot.maxAct, o.slow.act);
        for (const [k, v] of Object.entries(o.notes)) tot.notes[k] = (tot.notes[k] || 0) + v;
        for (const [k, v] of Object.entries(o.syncErrors)) tot.syncErrors[k] = (tot.syncErrors[k] || 0) + v;
        if (o.trace) console.log(o.trace.join("\n"));
      }
      tot.maxSync = Math.round(tot.maxSync); tot.maxAct = Math.round(tot.maxAct);
      console.log(`== ${sc}: ${tot.clean}/${tot.sessions} clean (${(Number(process.hrtime.bigint() - t0) / 1e9).toFixed(0)}s) ` + J({ ...tot, notes: undefined, syncErrors: undefined }));
      console.log(`   sync errors seen (expected under faults): ${J(tot.syncErrors)}`);
      if (Object.keys(tot.notes).length) console.log(`   notes: ${J(tot.notes)}`);
      for (const [k, v] of Object.entries(ex)) console.log(`   ${k}:\n     ${v.join("\n     ")}`);
    }
  })();
}
