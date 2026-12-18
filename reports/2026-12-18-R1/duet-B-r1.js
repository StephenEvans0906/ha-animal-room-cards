// Duet item B: backup, restore and import.
// Run from the repo root:  NODE_PATH=./node_modules node reports/2026-12-18-B/duet-B.js
// Part 1 uses store.js / sync.js directly; part 2 boots the real app page (index.html + app.js) in jsdom, as test69 does.
const path = require("path");
const fs = require("fs");
const ROOT = process.env.SIPHON_ROOT || process.cwd();
const FS = require(path.join(ROOT, "app/www/store.js"));
const S = require(path.join(ROOT, "app/www/sync.js"));
const { JSDOM } = require("jsdom");
const J = JSON.stringify, P = JSON.parse, clone = (x) => P(J(x));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const out = [];
const say = (tag, msg) => { out.push(`${tag} ${msg}`); console.log(`${tag} ${msg}`); };

let uidN = 0;
const tank = (id, name, upd = 1, extra = {}) => ({ uid: `u${++uidN}`, summary: name, status: "needs_action", description: J({ id, name, updated: upd, v: 1, ...extra }) });
const logE = (id, what, date = "2026-11-01", upd = 1, extra = {}) => ({ uid: `u${++uidN}`, summary: what, status: "needs_action", description: J({ id, type: "note", what, date, tankId: "t1", updated: upd, v: 1, ...extra }) });
const sup = (id, name, upd = 1) => ({ uid: `u${++uidN}`, summary: name, status: "needs_action", description: J({ id, name, updated: upd, v: 1 }) });
const marker = (list, id, at) => ({ uid: `u${++uidN}`, summary: `${list} ${id}`, status: "needs_action", description: J({ id, list, deleted: at }) });
const backupOf = (lists, extra = {}) => J({ format: "fish-room-backup", version: 1, exported: "2026-11-01T12:00:00.000Z", lists, ...extra }, null, 2);
const idsOf = (items) => items.map((x) => P(x.description).id).sort();

// ---------- fake Home Assistant (as in item A) ----------
function fakeHA() {
  const E = S.ENTITY, ha = { lists: {}, n: 0 };
  for (const eid of Object.values(E)) ha.lists[eid] = [];
  ha.conn = { async call(m) {
    if (m.type === "todo/item/list") return { items: clone(ha.lists[m.entity_id]) };
    if (m.type === "call_service" && m.domain === "todo") {
      const L = ha.lists[m.target.entity_id], d = m.service_data, find = (ref) => { const i = L.findIndex((x) => x.uid === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
      if (m.service === "add_item") L.push({ uid: `ha-${++ha.n}`, summary: d.item, status: "needs_action", description: d.description });
      else if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
      else if (m.service === "remove_item") { for (const r of d.item) L.splice(find(r), 1); }
      return null;
    }
    throw new Error(`Unknown ${m.type}`);
  } };
  ha.set = (name, items) => { ha.lists[E[name]] = clone(items).map((x) => ({ ...x, uid: `ha-${++ha.n}` })); };
  ha.get = (name) => ha.lists[E[name]];
  return ha;
}
const serial = () => { let q = Promise.resolve(); return (fn) => { const p = q.then(fn, fn); q = p.catch(() => {}); return p; }; };
// R1: what app.js does on Replace Everything now (replaceEverything, app.js:213-228), on the same lock
async function appImport(store, parsed, lock) {
  return lock(async () => {
    const oldCopy = await store.backend.read(S.IMPORT_FILE).catch(() => null);
    await store.backend.write(S.IMPORT_FILE, store.isEmpty() ? "" : J({ at: Date.now(), phone: store.lists, why: "import" }));
    let n;
    try { n = await store.importBackup(parsed); } catch (e) { await store.backend.write(S.IMPORT_FILE, oldCopy || ""); throw e; }
    await store.backend.write(S.STATE_FILE, J({ phoneWins: true, at: Date.now() }));
    await store.load();
    return n;
  });
}
// R1: what app.js does on Undo Last Import now (app.js:766-800): prefers the import copy
async function appRestore(store, lock) {
  let snap = P((await store.backend.read(S.IMPORT_FILE)) || "null"), file = S.IMPORT_FILE;
  if (!(snap && snap.phone && snap.at)) { snap = P((await store.backend.read(S.SNAPSHOT_FILE)) || "null"); file = S.SNAPSHOT_FILE; }
  const why = snap && (snap.why === "import" || file === S.IMPORT_FILE) ? "import" : "sync";
  return lock(async () => {
    const n = await store.restoreLists(snap.phone);
    await store.backend.write(S.STATE_FILE, why === "import" ? J({ phoneWins: true, at: Date.now() }) : "");
    if (why === "import") await store.backend.write(file, "");
    return n;
  });
}
const undoCopy = (files) => { const i = P(files[S.IMPORT_FILE] || "null"); if (i && i.phone) return { why: "import", ...i }; const s = P(files[S.SNAPSHOT_FILE] || "null"); return s && s.phone ? { why: s.why || "sync", ...s } : null; };
// one sync the way the app runs it: review first when it asks, then OK (approved = the shown plan)
async function syncOK(ha, store, lock) {
  let r = await S.runSync({ conn: ha.conn, store, lock, review: true });
  const reviewed = r.status === "review" ? r : null;
  if (r.status === "review") r = await S.runSync({ conn: ha.conn, store, lock, review: false, approved: r.sig });
  return { r, reviewed };
}

(async () => {
  // =============== PART 1: the backup file ===============
  say("##", "Part 1: parseBackup on damaged, old and odd files");
  const good = backupOf({ tanks: [tank("t1", "Shrimp Rack"), tank("t2", "Planted 29")], log: Array.from({ length: 20 }, (_, i) => logE(`l${i}`, `Entry ${i}`)), supplies: [sup("s1", "Food")], deleted: [] });
  // every cut point of a real backup: never a crash, never a partial import
  let cutOk = 0, cutWords = new Map();
  for (let i = 1; i < good.length; i++) {
    const r = FS.parseBackup(good.slice(0, i));
    if (r.ok) cutOk++; else cutWords.set(r.error, (cutWords.get(r.error) || 0) + 1);
  }
  say(cutOk ? "FAIL" : "ok", `cut-off backup at all ${good.length - 1} lengths: ${cutOk} accepted; messages: ${[...cutWords].map(([k, v]) => `"${k}" x${v}`).join("; ")}`);
  const cases = [
    ["version 2 (newer app)", backupOf({ tanks: [] }, { version: 2 })],
    ["version \"1\" (text)", backupOf({ tanks: [tank("t1", "A")] }, { version: "1" })],
    ["version 0", backupOf({ tanks: [tank("t1", "A")] }, { version: 0 })],
    ["no version (first backups)", J({ format: "fish-room-backup", lists: { tanks: [tank("t1", "A")], log: [], supplies: [], deleted: [] } })],
    ["only tanks", J({ format: "fish-room-backup", version: 1, lists: { tanks: [tank("t1", "A")] } })],
    ["log is an object", J({ format: "fish-room-backup", version: 1, lists: { tanks: [], log: {} } })],
    ["duplicate ids", backupOf({ tanks: [tank("t1", "A"), tank("t1", "A again")], log: [], supplies: [], deleted: [] })],
    ["log entry with no date", backupOf({ tanks: [tank("t1", "A")], log: [logE("l1", "x", "")], supplies: [], deleted: [] })],
    ["byte-order mark in front", "\uFEFF" + good],
    ["CSV export by mistake", "\uFEFFDate,Tank,Type\n2026-11-01,A,Note\n"],
    ["empty file", ""],
    ["a dashboard backup with notes (Page Settings)", backupOf({ tanks: [tank("t1", "A")], log: [], supplies: [], notes: [{ summary: "Page Settings", status: "needs_action", description: J({ current: { accent: "coral" } }) }], deleted: [] })],
  ];
  for (const [name, text] of cases) {
    const r = FS.parseBackup(text);
    say("..", `${name}: ${r.ok ? `ok, counts ${J(r.counts)}${r.skipped.length ? `, skipped ${J(r.skipped)}` : ""}${r.missing.length ? `, missing ${J(r.missing)}` : ""}` : `refused: "${r.error}"`}`);
  }

  // =============== big backup ===============
  say("##", "Big backup: 5,000 log entries, 40 tanks, 200 supplies");
  const big = { tanks: Array.from({ length: 40 }, (_, i) => tank(`t${i}`, `Tank ${i}`, 1, { livestock: [{ name: "Neos", count: 50 }], waterParams: [{ k: "ph" }] })), log: Array.from({ length: 5000 }, (_, i) => logE(`l${i}`, `Water change ${i}`, `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`, 1, { tankId: `t${i % 40}`, type: i % 3 ? "wc" : "test", pct: 30, note: "x".repeat(40) })), supplies: Array.from({ length: 200 }, (_, i) => sup(`s${i}`, `Supply ${i}`)), deleted: [] };
  const bigText = backupOf(big);
  let t0 = Date.now(); const bp = FS.parseBackup(bigText); const tParse = Date.now() - t0;
  const files = {}; const st = await new FS.Store(FS.memoryBackend(files)).load();
  t0 = Date.now(); await st.importBackup(bp); const tImp = Date.now() - t0;
  say("..", `file ${(bigText.length / 1048576).toFixed(2)} MB; parse ${tParse} ms; import + read-back ${tImp} ms; counts ${J(bp.counts)}`);

  // =============== PART 2: import on a phone linked to Home Assistant ===============
  say("##", "Part 2: import and Undo Last Import on a phone that syncs with Home Assistant (sync.js + the steps app.js takes)");
  // 2a. restore an older backup of the same setup: does the restore survive the next sync?
  {
    const lock = serial(), ha = fakeHA(), files = {}; const store = await new FS.Store(FS.memoryBackend(files)).load();
    // Nov 1: the backup
    const nov = { tanks: [tank("t1", "Shrimp Rack", 100), tank("t2", "Planted 29", 100)], log: [logE("l1", "WC 30%", "2026-10-30", 100), logE("l2", "Fed", "2026-10-31", 100), logE("l3", "Test", "2026-10-31", 100)], supplies: [sup("s1", "Food", 100)], deleted: [] };
    const backup = FS.parseBackup(backupOf(nov));
    await store.importBackup(backup); await store.load();
    await syncOK(ha, store, lock);
    // after the backup: on the dashboard, Planted 29 renamed, entry l2 deleted (marker), l3 edited by mistake (the reason to restore)
    const T = 200;
    ha.get("tanks")[1].description = J({ ...P(ha.get("tanks")[1].description), name: "Planted 29 (old)", updated: T }); ha.get("tanks")[1].summary = "Planted 29 (old)";
    ha.get("log").splice(1, 1); ha.get("deleted").push({ uid: "ha-m1", summary: "log l2", status: "needs_action", description: J({ id: "l2", list: "log", deleted: T }) });
    ha.get("log")[1].description = J({ ...P(ha.get("log")[1].description), what: "WRONG", updated: T });
    await syncOK(ha, store, lock);
    // the person restores the Nov 1 backup on the phone (Replace Everything)
    await appImport(store, FS.parseBackup(backupOf(nov)), lock);
    const afterImport = { log: idsOf(store.lists.log), l3: P(store.lists.log.find((x) => P(x.description).id === "l3").description).what };
    const { r, reviewed } = await syncOK(ha, store, lock);
    const l3 = store.lists.log.find((x) => P(x.description).id === "l3");
    say("..", `2a restore an older backup of the same setup: right after import the phone has log ${J(afterImport.log)}, l3 "${afterImport.l3}". The next sync ${reviewed ? `asked first ("${reviewed.first ? "First sync. This is what it will do:" : "remove more than usual"}"), phone ${S.describeLists(reviewed.counts.byList.toPhone) || "no changes"}, HA ${S.describeLists(reviewed.counts.byList.toHA) || "no changes"}, ${reviewed.counts.conflicts} conflicts` : "did not ask"}. After OK: phone log ${J(idsOf(store.lists.log))}, l3 "${l3 && P(l3.description).what}", tank names ${J(store.lists.tanks.map((x) => x.summary))}.`);
    say(l3 && P(l3.description).what === "WRONG" ? "FINDING" : "ok", `2a the restored entry l3 ${l3 && P(l3.description).what === "WRONG" ? "went back to the edited version from Home Assistant: the restore was undone by the first sync" : "kept the backup's version"}`);
  }
  // 2b. import a backup of different data (another phone, a test file): Undo Last Import after one sync
  {
    const lock = serial(), ha = fakeHA(), files = {}; const store = await new FS.Store(FS.memoryBackend(files)).load();
    const mine = { tanks: [tank("m1", "My Tank", 100)], log: [logE("ml1", "My WC", "2026-11-01", 100), logE("ml2", "My test", "2026-11-02", 100)], supplies: [], deleted: [] };
    await store.importBackup(FS.parseBackup(backupOf(mine))); await store.load();
    await syncOK(ha, store, lock);
    const other = { tanks: [tank("o1", "Friend's Tank", 300), tank("o2", "Friend's Tub", 300)], log: Array.from({ length: 6 }, (_, i) => logE(`ol${i}`, `Friend entry ${i}`, "2026-11-05", 300)), supplies: [sup("os1", "Friend food", 300)], deleted: [] };
    await appImport(store, FS.parseBackup(backupOf(other)), lock);
    const snapBefore = undoCopy(files);
    const { reviewed } = await syncOK(ha, store, lock);
    const snapAfter = undoCopy(files);
    say("..", `2b after importing another phone's backup, the first sync asked: phone ${S.describeLists(reviewed.counts.byList.toPhone) || "no changes"}; HA ${S.describeLists(reviewed.counts.byList.toHA) || "no changes"}. After OK: phone tanks ${J(store.lists.tanks.map((x) => x.summary))}, HA tanks ${J(ha.get("tanks").map((x) => x.summary))}. Undo button: ${snapAfter && snapAfter.phone ? (snapAfter.why === "import" ? "Undo Last Import" : "Undo Last Sync On This Phone") : "gone"} (before the sync: ${snapBefore && snapBefore.why})`);
    if (snapAfter && snapAfter.why === "import") {
      await appRestore(store, lock);
      const mid = store.lists.tanks.map((x) => x.summary);
      const { reviewed: rv2 } = await syncOK(ha, store, lock);
      const end = store.lists.tanks.map((x) => x.summary);
      say(end.some((n) => /Friend/.test(n)) ? "FINDING" : "ok", `2b Undo Last Import after one sync: phone right after undo ${J(mid)}; next sync ${rv2 ? `asked ("First sync"), phone ${S.describeLists(rv2.counts.byList.toPhone) || "no changes"}` : "did not ask"}; after OK phone ${J(end)}, HA ${J(ha.get("tanks").map((x) => x.summary))}`);
    } else say("FINDING", "2b the sync replaced the import's copy: Undo Last Import is gone");
  }
  // 2c. a sync that changes phone records after an import replaces the copy Undo Last Import uses
  {
    const lock = serial(), ha = fakeHA(), files = {}; const store = await new FS.Store(FS.memoryBackend(files)).load();
    const mine = { tanks: [tank("t1", "Shrimp Rack", 100)], log: [logE("l1", "WC", "2026-11-01", 100)], supplies: [], deleted: [] };
    await store.importBackup(FS.parseBackup(backupOf(mine))); await store.load();
    await syncOK(ha, store, lock);
    ha.get("tanks")[0].summary = "Shrimp Rack 2"; ha.get("tanks")[0].description = J({ ...P(ha.get("tanks")[0].description), name: "Shrimp Rack 2", updated: 500 });
    const old = { tanks: [tank("t1", "Shrimp Rack", 100), tank("t9", "Old Tank", 50)], log: [logE("l1", "WC", "2026-11-01", 100)], supplies: [], deleted: [] };
    await appImport(store, FS.parseBackup(backupOf(old)), lock);
    const before = (undoCopy(files) || {}).why;
    await syncOK(ha, store, lock);
    const snap = undoCopy(files);
    say(snap && snap.why === "import" ? "ok" : "FINDING", `2c import, then a sync that changes a phone record: the saved copy was "${before}" and is now "${snap && (snap.why || "sync")}"; the button reads ${snap && snap.why === "import" ? "Undo Last Import" : "Undo Last Sync On This Phone"}, and it ${snap && snap.why !== "import" ? "puts back the imported data, not the phone from before the import (that copy is gone)" : "still undoes the import"}`);
  }
  // 2d. import while a sync is waiting for the lock, and a review that was shown before the import
  {
    const lock = serial(), ha = fakeHA(), files = {}; const store = await new FS.Store(FS.memoryBackend(files)).load();
    await store.importBackup(FS.parseBackup(backupOf({ tanks: [tank("t1", "A", 100), tank("t2", "A2", 100), tank("t3", "A3", 100)], log: [logE("l1", "x", "2026-11-01", 100), logE("l2", "y", "2026-11-01", 100)], supplies: [], deleted: [] }))); await store.load();
    await syncOK(ha, store, lock);
    // a big delete on HA: the sync waits for an OK
    ha.set("tanks", []); ha.set("log", []);
    const shown = await S.runSync({ conn: ha.conn, store, lock, review: true });
    if (shown.status !== "review") throw new Error("2d setup: expected a review");
    const p = S.runSync({ conn: ha.conn, store, lock, review: false, approved: shown.sig }); // the person taps Sync on the old plan...
    await appImport(store, FS.parseBackup(backupOf({ tanks: [tank("t5", "B", 300), tank("t6", "C", 300)], log: [], supplies: [], deleted: [] })), lock); // ...while an import runs
    const r = await p;
    if (process.env.DBG) console.log("2d", r.status, J(r.counts && r.counts.byList), "first", r.first, "HA tanks", J(ha.get("tanks").map((x) => x.summary)), "shown", shown.status, J(shown.counts.byList));
    say(r.status === "review" ? "ok" : "FINDING", `2d (HA's lists emptied, so the sync asked first) import while a sync waits, with an OK given to the plan shown before the import: sync ${r.status}${r.status === "review" ? " (the old OK wasn't used; the new plan is shown)" : ""}; phone tanks ${J(store.lists.tanks.map((x) => x.summary))}`);
  }

  // 2e (R1). phoneWins after an import: what happens to Home Assistant changes made after the import, before the first sync
  {
    const lock = serial(), ha = fakeHA(), files = {}; const store = await new FS.Store(FS.memoryBackend(files)).load();
    const mine = { tanks: [tank("t1", "Shrimp Rack", 100)], log: [logE("l1", "WC", "2026-11-01", 100), logE("l2", "Fed", "2026-11-01", 100), logE("l3", "Test", "2026-11-01", 100)], supplies: [], deleted: [] };
    await store.importBackup(FS.parseBackup(backupOf(mine))); await store.load();
    await syncOK(ha, store, lock);
    await appImport(store, FS.parseBackup(backupOf(mine)), lock); // re-import the same backup (e.g. after a phone reset)
    const now = Date.now() - 1000;
    // after the import, on the dashboard: a new entry, an edit and a delete (with marker)
    ha.get("log").push({ uid: "ha-new", summary: "Dashboard entry", status: "needs_action", description: J({ id: "l9", type: "note", what: "Dashboard entry", date: "2026-12-18", tankId: "t1", updated: now, v: 1 }) });
    const i1 = ha.get("log").findIndex((x) => P(x.description).id === "l1"); ha.get("log")[i1].description = J({ ...P(ha.get("log")[i1].description), what: "WC edited on HA", updated: now });
    const i3 = ha.get("log").findIndex((x) => P(x.description).id === "l3"); ha.get("log").splice(i3, 1); ha.get("deleted").push({ uid: "ha-m3", summary: "log l3", status: "needs_action", description: J({ id: "l3", list: "log", deleted: now }) });
    const { r: r2e, reviewed } = await syncOK(ha, store, lock); const haL1 = J(ha.get("log").map((x) => P(x.description).what)); const r2b = await S.runSync({ conn: ha.conn, store, lock, review: true });
    say("..", `2e status after OK: ${r2e.status} applied ${J(r2e.counts && r2e.counts.byList)} first=${reviewed && reviewed.first} state=${files["fishroom/sync-state.json"] ? files["fishroom/sync-state.json"].slice(0,80) : Object.keys(files).filter(k=>/state/.test(k))}${r2e.error ? " " + r2e.error : ""}; HA log right after OK ${haL1}; a second sync: ${r2b.status} phone ${S.describeLists((r2b.counts||{byList:{}}).byList.toPhone)||"-"} HA ${S.describeLists((r2b.counts||{byList:{}}).byList.toHA)||"-"}`);
    const ph = (id) => { const x = store.lists.log.find((y) => P(y.description).id === id); return x ? P(x.description).what : "(gone)"; };
    const hh = (id) => { const x = ha.get("log").find((y) => P(y.description).id === id); return x ? P(x.description).what : "(gone)"; };
    say("..", `2e phoneWins after an import, then HA changes before the first sync: review ${reviewed ? `shown (phone ${S.describeLists(reviewed.counts.byList.toPhone) || "no changes"}; HA ${S.describeLists(reviewed.counts.byList.toHA) || "no changes"})` : "not shown"}. After OK: new HA entry l9 phone "${ph("l9")}" / HA "${hh("l9")}"; HA edit of l1 phone "${ph("l1")}" / HA "${hh("l1")}"; HA delete of l3 phone "${ph("l3")}" / HA "${hh("l3")}"`);
  }

  // =============== PART 3: the real app page ===============
  say("##", "Part 3: the app page (jsdom): failed imports must change nothing");
  async function boot(files, opt = {}) {
    for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
    const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.fetch = async () => { throw new Error("x"); };
    Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
    const shared = [];
    w.Capacitor = { isNativePlatform: () => true, Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
        async writeFile({ path: p, data }) { if (opt.fail && opt.fail(p, data)) throw new Error("No space left on device"); files[p] = data; return { uri: `file:///${p}` }; },
        async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; }, async rename() {} },
      Share: { async share(o) { shared.push(o); return {}; } }, App: { addListener() {}, async getLaunchUrl() { return null; } }, Browser: {}, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
    w.ARC_DEVICE_DATES = true;
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
    await tick(250);
    return { w, files, shared, $: (id) => w.document.getElementById(id) };
  }
  const phoneFiles = () => ({ "fishroom/tanks.json": J([tank("t1", "Mine", 100)]), "fishroom/log.json": J([logE("l1", "My WC", "2026-11-01", 100)]), "fishroom/sync-state.json": J({ base: { lists: { tanks: { t1: "x" } } }, lastSync: 1 }), "fishroom/before-last-sync.json": J({ at: 1765000000000, phone: { tanks: [tank("t0", "Before last sync", 1)], log: [], supplies: [], deleted: [] }, ha: {} }) });
  const other = backupOf({ tanks: [tank("o1", "Other", 1)], log: [logE("o1l", "Other WC", "2026-11-01", 1)], supplies: [sup("os", "S", 1)], deleted: [] });
  async function tryImport(label, fail) {
    const files = phoneFiles();
    const e = await boot(files, { fail }); const before = clone(files);
    e.$("pasteopen").click(); e.$("pastetext").value = other; e.$("pastego").click(); await tick();
    e.$("pgo").click(); await tick(400);
    const changed = Object.keys({ ...before, ...files }).filter((k) => before[k] !== files[k] && !/journal|meta|\.new$/.test(k));
    const lists = P(files["fishroom/tanks.json"]).map((x) => x.summary);
        say(changed.length ? "FINDING" : "ok", `${label}: message "${e.$("msg").textContent}"; tanks on the phone now ${J(lists)}; files changed: ${J(changed)}; sync memory ${files["fishroom/sync-state.json"] ? "kept" : "cleared"}; Undo copy now ${J((P(files["fishroom/before-last-sync.json"] || "null") || {}).why || "sync")}`);
    // after the app restarts
    const e2 = await boot(files); await tick(200);
    say("..", `${label}, app opened again: restore button "${e2.$("restore").classList.contains("hidden") ? "(hidden)" : e2.$("restore").textContent}"; hint "${e2.$("restore_hint").textContent.slice(0, 90)}…"`);
  }
  await tryImport("3a disk full when the new log list is written", (p, d) => /fishroom\/log\.json/.test(p) && /Other WC/.test(d));
  await tryImport("3b disk full when meta.json is written (after the lists)", (p) => /meta\.json$/.test(p));

  // 3c. the 5,000-entry backup through the page
  {
    const files = {}; const e = await boot(files);
    e.$("pasteopen").click(); e.$("pastetext").value = bigText;
    let t = Date.now(); e.$("pastego").click(); const tCheck = Date.now() - t;
    t = Date.now(); e.$("pgo").click(); for (let i = 0; i < 200 && !/Imported/.test(e.$("msg").textContent); i++) await tick(25); const tGo = Date.now() - t;
    say("..", `3c 5,000-entry backup through the page: Check Backup ${tCheck} ms, Import to message ${tGo} ms; "${e.$("msg").textContent}"`);
  }
  // 3d. Full Backup export in the app: what goes in, and does it import back the same
  {
    const files = phoneFiles(); delete files["fishroom/sync-state.json"]; const e = await boot(files);
    const card = e.w.document.querySelector("fish-room-card");
    const doc = P(card._exportData("json").text);
    const back = FS.parseBackup(J(doc));
    say(back.ok && back.counts.tanks === 1 && back.counts.log === 1 ? "ok" : "FINDING", `3d app Full Backup: lists ${J(Object.keys(doc.lists))}, notes ${doc.lists.notes.length}; parses back ${back.ok ? J(back.counts) : back.error}`);
  }

  // =============== PART 4: automatic backup and sharing ===============
  say("##", "Part 4: automatic backup and Share");
  {
    // main copy cut off mid-write, the .new copy whole: restore uses the .new copy
    const files = phoneFiles(); delete files["fishroom/sync-state.json"]; delete files["fishroom/before-last-sync.json"];
    const auto = backupOf({ tanks: [tank("a1", "Auto Tank", 1)], log: [], supplies: [], deleted: [] }).replace('"exported": "2026-11-01T12:00:00.000Z"', `"exported": "${new Date(Date.now() - 86400000).toISOString()}"`);
    files["fishroom/auto-backup.json"] = auto.slice(0, 60); files["fishroom/auto-backup.json.new"] = auto;
    const e = await boot(files); await tick(150);
    const shown = !e.$("autorestore").classList.contains("hidden");
    e.$("autorestore").click(); await tick(80); e.$("autorestore").click(); await tick(500);
    say(/Auto Tank/.test(files["fishroom/tanks.json"]) ? "ok" : "FINDING", `4a main automatic copy cut off, .new whole: "${e.$("auto_info").textContent}", restore ${shown ? "offered" : "hidden"}; after tap twice: "${e.$("msg").textContent}"`);
    // Share: the person closes the share screen
    e.w.Capacitor.Plugins.Share.share = async () => { throw new Error("Share canceled"); };
    e.$("autoshare").click(); await tick(150);
    say("..", `4b Share Automatic Backup, share screen closed: "${e.$("msg").textContent}"`);
    const card = e.w.document.querySelector("fish-room-card");
    await card._download(card._exportData("json")); await tick(60);
    say("..", `4c Export → Full Backup → Share, share screen closed: toast "${e.$("toasttext").textContent}"`);
  }
  console.log("done");
  process.exit(0);
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
