// test78 (Duet R1): after an import (phoneWins), a record that is only on Home Assistant makes every OK fail.
// (Duet R1 finding 1: its repro, kept as a test. The phone-wins plan must be the same each time it is worked out.)
const path = require("path"); const ROOT = path.join(__dirname, "..");
const FS = require(path.join(ROOT, "app/www/store.js")); const S = require(path.join(ROOT, "app/www/sync.js"));
const J = JSON.stringify, P = JSON.parse, clone = (x) => P(J(x)); let n = 0;
const logE = (id, what) => ({ uid: `u${++n}`, summary: what, status: "needs_action", description: J({ id, type: "note", what, date: "2026-12-01", tankId: "t1", updated: 100, v: 1 }) });
const tank = (id, name) => ({ uid: `u${++n}`, summary: name, status: "needs_action", description: J({ id, name, updated: 100, v: 1 }) });
function fakeHA() { const E = S.ENTITY, ha = { lists: {}, n: 0 }; for (const e of Object.values(E)) ha.lists[e] = [];
  ha.conn = { async call(m) { if (m.type === "todo/item/list") return { items: clone(ha.lists[m.entity_id]) };
    const L = ha.lists[m.target.entity_id], d = m.service_data, f = (r) => L.findIndex((x) => x.uid === r);
    if (m.service === "add_item") L.push({ uid: `ha-${++ha.n}`, summary: d.item, status: "needs_action", description: d.description });
    else if (m.service === "update_item") { const i = f(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}) }; }
    else if (m.service === "remove_item") for (const r of d.item) L.splice(f(r), 1); return null; } };
  ha.get = (k) => ha.lists[E[k]]; return ha; }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const ha = fakeHA(), files = {}; const store = await new FS.Store(FS.memoryBackend(files)).load();
  const backup = J({ format: "fish-room-backup", version: 1, exported: "2026-12-01T00:00:00Z", lists: { tanks: [tank("t1", "Main 40")], log: [logE("l1", "WC"), logE("l2", "Fed")], supplies: [], deleted: [] } });
  await store.importBackup(FS.parseBackup(backup)); await store.load();
  let r = await S.runSync({ conn: ha.conn, store, review: true }); if (r.status === "review") r = await S.runSync({ conn: ha.conn, store, review: false, approved: r.sig });
  // a dashboard entry is logged on Home Assistant
  ha.get("log").push({ uid: "ha-x", summary: "Dashboard entry", status: "needs_action", description: J({ id: "l9", type: "note", what: "Dashboard entry", date: "2026-12-18", tankId: "t1", updated: Date.now() - 5000, v: 1 }) });
  // the person imports the backup again (what Replace Everything does now: IMPORT_FILE, importBackup, STATE {phoneWins:true})
  await store.backend.write(S.IMPORT_FILE, J({ at: Date.now(), phone: store.lists, why: "import" }));
  await store.importBackup(FS.parseBackup(backup)); await store.backend.write(S.STATE_FILE, J({ phoneWins: true, at: Date.now() })); await store.load();
  // the app: show the plan, the person reads it for a moment and taps OK; repeat up to 5 times
  let shown = await S.runSync({ conn: ha.conn, store, review: true }); console.log("review shown:", shown.status, S.describeLists(shown.counts.byList.toHA));
  for (let i = 1; i <= 5; i++) {
    await wait(300);
    const ok = await S.runSync({ conn: ha.conn, store, review: false, approved: shown.sig });
    console.log(`OK tap ${i}: ${ok.status}`);
    if (ok.status !== "review") break;
    shown = ok;
  }
  const left = ha.get("log").map((x) => P(x.description).what);
  if (left.includes("Dashboard entry")) { console.log("FAIL test78: every OK was turned into a new review; nothing was applied. HA log: " + J(left)); process.exit(1); }
  console.log("test78 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
