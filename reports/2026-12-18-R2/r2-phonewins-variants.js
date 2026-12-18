// R2: R1 #1 variants. After an import / Undo Last Import / automatic-backup restore (phone wins), the OK given to
// the plan goes through, including with several Home Assistant-only records, and an HA edit between review and OK
// gives one fresh review (not a silent different plan, and not a review loop).
// Run from the repo root: NODE_PATH=./node_modules node <path>/r2-phonewins-variants.js
const path = require("path"); const ROOT = process.env.SIPHON_ROOT || process.env.REPO || process.cwd();
const FS = require(path.join(ROOT, "app/www/store.js")); const S = require(path.join(ROOT, "app/www/sync.js"));
const J = JSON.stringify, P = JSON.parse, clone = (x) => P(J(x)); let n = 0, fails = 0;
const rec = (id, what, extra = {}) => ({ uid: `u${++n}`, summary: what, status: "needs_action", description: J({ id, type: "note", what, date: "2026-12-01", tankId: "t1", updated: 100, v: 1, ...extra }) });
const tank = (id, name) => ({ uid: `u${++n}`, summary: name, status: "needs_action", description: J({ id, name, updated: 100, v: 1 }) });
const sup = (id, name) => ({ uid: `u${++n}`, summary: name, status: "needs_action", description: J({ id, name, updated: 100, v: 1 }) });
function fakeHA() { const E = S.ENTITY, ha = { lists: {}, n: 0 }; for (const e of Object.values(E)) ha.lists[e] = [];
  ha.conn = { async call(m) { if (m.type === "todo/item/list") return { items: clone(ha.lists[m.entity_id]) };
    const L = ha.lists[m.target.entity_id], d = m.service_data, f = (r) => L.findIndex((x) => x.uid === r);
    if (m.service === "add_item") L.push({ uid: `ha-${++ha.n}`, summary: d.item, status: "needs_action", description: d.description });
    else if (m.service === "update_item") { const i = f(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}) }; }
    else if (m.service === "remove_item") for (const r of d.item) L.splice(f(r), 1); return null; } };
  ha.get = (k) => ha.lists[E[k]]; return ha; }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const backup = J({ format: "fish-room-backup", version: 1, exported: "2026-12-01T00:00:00Z", lists: { tanks: [tank("t1", "Main 40")], log: [rec("l1", "WC"), rec("l2", "Fed")], supplies: [], deleted: [] } });
async function setup() {
  const ha = fakeHA(), files = {}; const store = await new FS.Store(FS.memoryBackend(files)).load();
  await store.importBackup(FS.parseBackup(backup)); await store.load();
  let r = await S.runSync({ conn: ha.conn, store, review: true }); if (r.status === "review") r = await S.runSync({ conn: ha.conn, store, review: false, approved: r.sig });
  return { ha, files, store };
}
// what app.js replaceEverything does (Replace Everything and Restore Automatic Backup)
async function appImport(store, text) {
  await store.backend.write(S.IMPORT_FILE, store.isEmpty() ? "" : J({ at: Date.now(), phone: store.lists, why: "import" }));
  await store.importBackup(FS.parseBackup(text)); await store.backend.write(S.STATE_FILE, J({ phoneWins: true, at: Date.now() })); await store.load();
}
// what app.js Undo Last Import does
async function appUndoImport(store) {
  const snap = P((await store.backend.read(S.IMPORT_FILE)) || "null");
  await store.restoreLists(snap.phone); await store.backend.write(S.STATE_FILE, J({ phoneWins: true, at: Date.now() })); await store.backend.write(S.IMPORT_FILE, ""); await store.load();
}
// the app: review shown, a short wait, OK; repeat while the OK comes back as a new review
async function okLoop(ha, store, between) {
  let shown = await S.runSync({ conn: ha.conn, store, review: true }); const reviews = [shown.status === "review" ? S.describeLists(shown.counts.byList.toHA) : shown.status];
  for (let i = 1; i <= 5; i++) {
    await wait(50); if (between && i === 1) await between();
    const ok = await S.runSync({ conn: ha.conn, store, review: false, approved: shown.sig });
    if (ok.status !== "review") return { taps: i, status: ok.status, reviews };
    reviews.push(S.describeLists(ok.counts.byList.toHA)); shown = ok;
  }
  return { taps: 5, status: "still review", reviews };
}
const ids = (L) => L.map((x) => P(x.description).id).sort();
const same = (ha, store) => ["tanks", "log", "supplies"].every((l) => J(ids(ha.get(l))) === J(ids(store.lists[l])));
function check(name, cond, detail) { console.log(`${cond ? "ok  " : "FAIL"}  ${name}\n      ${detail}`); if (!cond) fails++; }
(async () => {
  { // V1 several HA-only records on three lists
    const { ha, store } = await setup();
    ha.get("log").push(rec("l9", "Dash 1", { updated: Date.now() - 9000 }), rec("l10", "Dash 2", { updated: Date.now() - 8000 }), rec("l11", "Dash 3", { updated: Date.now() - 7000 }));
    ha.get("tanks").push(tank("t9", "Dash Tank")); ha.get("supplies").push(sup("s9", "Dash Food"));
    await appImport(store, backup);
    const r = await okLoop(ha, store);
    check("V1 import, 5 Home Assistant-only records on three lists: one OK applies", r.status === "done" && r.taps === 1 && same(ha, store), `${r.taps} tap(s), ${r.status}; plan: ${r.reviews[0]}; HA markers ${ha.get("deleted").length}; sides match ${same(ha, store)}`);
  }
  { // V2 HA edit between the review and the OK
    const { ha, store } = await setup();
    ha.get("log").push(rec("l9", "Dash 1", { updated: Date.now() - 9000 }));
    await appImport(store, backup);
    const r = await okLoop(ha, store, async () => { ha.get("log").push(rec("l12", "Dash late", { updated: Date.now() })); });
    check("V2 import, Home Assistant adds a record between review and OK: one new review, then the second OK applies", r.status === "done" && r.taps === 2 && r.reviews.length === 2 && same(ha, store), `${r.taps} tap(s), ${r.status}; reviews: ${J(r.reviews)}; sides match ${same(ha, store)}`);
  }
  { // V2b HA edits an existing record between review and OK
    const { ha, store } = await setup();
    ha.get("log").push(rec("l9", "Dash 1", { updated: Date.now() - 9000 }));
    await appImport(store, backup);
    const r = await okLoop(ha, store, async () => { const L = ha.get("log"), i = L.findIndex((x) => P(x.description).id === "l1"); L[i] = { ...L[i], summary: "WC edited", description: J({ ...P(L[i].description), what: "WC edited", updated: Date.now() }) }; });
    const l1 = P(ha.get("log").find((x) => P(x.description).id === "l1").description).what;
    check("V2b import, Home Assistant edits a record between review and OK: new review, phone's copy wins after OK", r.status === "done" && r.taps <= 2 && l1 === "WC" && same(ha, store), `${r.taps} tap(s), ${r.status}; reviews: ${J(r.reviews)}; HA l1 now "${l1}"`);
  }
  { // V3 Undo Last Import, with a Home Assistant-only record
    const { ha, store } = await setup();
    await appImport(store, J({ ...P(backup), lists: { ...P(backup).lists, log: [rec("l1", "WC")] } }));
    let r = await okLoop(ha, store);
    ha.get("log").push(rec("l13", "Dash after import", { updated: Date.now() }));
    await appUndoImport(store);
    r = await okLoop(ha, store);
    check("V3 Undo Last Import with a Home Assistant-only record: one OK applies", r.status === "done" && r.taps === 1 && same(ha, store), `${r.taps} tap(s), ${r.status}; plan: ${r.reviews[0]}; phone log ${J(ids(store.lists.log))}, HA log ${J(ids(ha.get("log")))}`);
  }
  { // V4 Restore Automatic Backup (same replaceEverything path, auto-backup document)
    const { ha, store } = await setup();
    const auto = J({ format: FS.BACKUP_FORMAT, version: FS.BACKUP_VERSION, exported: new Date().toISOString(), lists: { tanks: store.lists.tanks, log: store.lists.log, supplies: store.lists.supplies, notes: [], deleted: store.lists.deleted } });
    ha.get("log").push(rec("l14", "Dash since backup", { updated: Date.now() - 1000 }), rec("l15", "Dash 2", { updated: Date.now() - 500 }));
    await appImport(store, auto);
    const r = await okLoop(ha, store);
    check("V4 Restore Automatic Backup with 2 Home Assistant-only records: one OK applies", r.status === "done" && r.taps === 1 && same(ha, store), `${r.taps} tap(s), ${r.status}; plan: ${r.reviews[0]}`);
  }
  { // V5 the plan stays the same across several reviews before the OK (app re-checks every 2 minutes)
    const { ha, store } = await setup();
    ha.get("log").push(rec("l9", "Dash 1", { updated: Date.now() - 9000 }));
    await appImport(store, backup);
    const a = await S.runSync({ conn: ha.conn, store, review: true }); await wait(30);
    const b = await S.runSync({ conn: ha.conn, store, review: true }); await wait(30);
    const c = await S.runSync({ conn: ha.conn, store, review: false, approved: a.sig });
    check("V5 two reviews 60 ms apart give the same plan; the first one's OK applies", a.sig === b.sig && c.status === "done", `sig same ${a.sig === b.sig}; OK -> ${c.status}`);
  }
  { // V6 after the phone-wins sync, the next normal sync has nothing to do and the marker doesn't bring anything back
    const { ha, store } = await setup();
    ha.get("log").push(rec("l9", "Dash 1", { updated: Date.now() + 60000 })); // dashboard clock a minute ahead
    await appImport(store, backup);
    await okLoop(ha, store);
    const r = await S.runSync({ conn: ha.conn, store, review: true });
    check("V6 next sync after the phone-wins OK is empty (marker dated at the import, record dated later)", r.status !== "review" && !ids(ha.get("log")).includes("l9") && !ids(store.lists.log).includes("l9"), `next sync: ${r.status}; l9 on HA ${ids(ha.get("log")).includes("l9")}, on phone ${ids(store.lists.log).includes("l9")}`);
  }
  console.log(fails ? `\n${fails} fail` : "\nall ok");
})();
