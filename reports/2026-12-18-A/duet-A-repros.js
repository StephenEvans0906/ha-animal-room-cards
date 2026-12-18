// Duet item A: one small fixed case for each finding. Run from the repo root:
//   NODE_PATH=./node_modules node reports/2026-12-18-A/duet-A-repros.js
// Each case prints EXPECTED and ACTUAL; "FAILS" means the sync did what the finding describes.
const path = require("path");
const ROOT = process.env.SIPHON_ROOT || process.cwd();
const S = require(path.join(ROOT, "app/www/sync.js"));
const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
const J = JSON.stringify, clone = (x) => JSON.parse(J(x));

function fakeHA() {
  const ha = { lists: {}, n: 0 };
  for (const eid of Object.values(S.ENTITY)) ha.lists[eid] = [];
  ha.conn = { async call(m) {
    if (m.type === "todo/item/list") return { items: clone(ha.lists[m.entity_id]) };
    const L = ha.lists[m.target.entity_id], d = m.service_data, find = (u) => L.findIndex((x) => x.uid === u);
    if (m.service === "add_item") L.push({ uid: `ha-${++ha.n}`, summary: d.item, status: "needs_action", description: d.description });
    else if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
    else if (m.service === "remove_item") for (const u of d.item) L.splice(find(u), 1);
    return null;
  } };
  ha.L = (list) => ha.lists[S.ENTITY[list]];
  return ha;
}
const rec = (summary, d) => ({ summary, status: "needs_action", description: J({ v: 1, ...d }) });
const mark = (list, id, at) => rec(id, { id, list, deleted: at, summary: id });
const ids = (arr) => arr.map((x) => JSON.parse(x.description).id).sort().join(",") || "(none)";
async function pair() {
  const ha = fakeHA(), files = {};
  const st = await new Store(memoryBackend(files)).load();
  return { ha, files, st };
}
// first sync (it always asks first), approved
async function firstSync(ha, st) { const r = await S.runSync({ conn: ha.conn, store: st, review: true, now: 1e12 }); return S.runSync({ conn: ha.conn, store: st, review: false, approved: r.sig, now: 1e12 }); }
// the phone loses one list's files (both copies) and the app starts again
async function loseList(files, st, list) { delete files[`${list}.json`]; delete files[`${list}.json.new`]; return new Store(st.backend).load(); }
const show = (name, expected, actual, fails) => console.log(`\n${fails ? "FAILS" : "ok   "} ${name}\n  expected: ${expected}\n  actual:   ${actual}`);

(async () => {
  // 1. The phone loses its supplies list, the person adds one supply before the next sync:
  //    the "missing data" guard (sync.js:226) doesn't fire, and the sync plans to delete Home Assistant's copies.
  {
    const { ha, files, st: st0 } = await pair();
    for (const n of [1, 2, 3]) ha.L("supplies").push({ uid: `ha-s${n}`, ...rec(`Supply ${n}`, { id: `s${n}`, name: `Supply ${n}`, updated: 1000 + n }) });
    await firstSync(ha, st0);
    const st = await loseList(files, st0, "supplies");
    await st.applyOps([{ op: "add", list: "supplies", ...rec("New Food", { id: "s9", name: "New Food", updated: 2000 }) }]);
    const r = await S.runSync({ conn: ha.conn, store: st, review: true, now: 2e12 });
    const removes = r.plan.haOps.filter((o) => o.op === "remove").length;
    console.log(`\n  review shown: ${r.status === "review"}, flagged as missing phone data: ${r.lost}, plan removes ${removes} supplies from Home Assistant`);
    delete files[S.SNAPSHOT_FILE];
    const r2 = await S.runSync({ conn: ha.conn, store: st, review: false, approved: r.sig, now: 2e12 });
    show("1. phone loses its supplies list, one supply added before the sync, OK pressed",
      "Supply 1-3 copied back to the phone (the review says data is missing)",
      `Home Assistant supplies now ${ids(ha.L("supplies"))}; phone ${ids(st.lists.supplies)}; copy saved before the sync: ${files[S.SNAPSHOT_FILE] ? "yes" : "no"}`,
      ids(ha.L("supplies")) === "s9");
  }
  // 2. Same with a list that held one record: no review at all.
  {
    const { ha, files, st: st0 } = await pair();
    ha.L("supplies").push({ uid: "ha-s1", ...rec("Prime", { id: "s1", name: "Prime", updated: 1001 }) });
    await firstSync(ha, st0);
    const st = await loseList(files, st0, "supplies");
    await st.applyOps([{ op: "add", list: "supplies", ...rec("New Food", { id: "s9", name: "New Food", updated: 2000 }) }]);
    const r = await S.runSync({ conn: ha.conn, store: st, review: true, now: 2e12 });
    show("2. phone loses a one-record supplies list, one supply added, ordinary sync",
      "Prime copied back, or the sync stops and asks",
      `status ${r.status}; Home Assistant supplies now ${ids(ha.L("supplies"))}`,
      r.status === "done" && ids(ha.L("supplies")) === "s9");
  }
  // 3. Guard missed with no add at all: every record in the lost list has an older deletion marker
  //    (it was deleted on the phone, then edited in Home Assistant and came back).
  {
    const { ha, files, st: st0 } = await pair();
    ha.L("log").push({ uid: "ha-l1", ...rec("Water Change", { id: "l1", tankId: "t1", type: "wc", date: "2026-12-18", updated: 100 }) });
    await firstSync(ha, st0);
    const it = st0.lists.log[0];
    await st0.applyOps([{ op: "remove", list: "log", uid: it.uid }]);
    await st0.applyOps([{ op: "add", list: "deleted", ...mark("log", "l1", 200) }]);
    ha.L("log")[0].description = J({ v: 1, id: "l1", tankId: "t1", type: "wc", date: "2026-12-18", note: "edited after the delete", updated: 300 });
    await S.runSync({ conn: ha.conn, store: st0, review: true, now: 1e12 + 1 });
    const back = ids(st0.lists.log);
    const st = await loseList(files, st0, "log");
    const r = await S.runSync({ conn: ha.conn, store: st, review: true, now: 1e12 + 2 });
    show("3. record came back after a delete, then the phone loses its log list",
      "Water Change copied back to the phone",
      `came back first: ${back}; then status ${r.status}, lost flagged: ${!!r.lost}; Home Assistant log now ${ids(ha.L("log"))}`,
      r.status === "done" && ids(ha.L("log")) === "(none)");
  }
  // 4. Clock skew: the phone's clock runs 10 minutes fast. The phone deletes a log entry; 5 minutes later
  //    someone edits it in Home Assistant. The later edit loses (sync.js:116 compares the two clocks' stamps).
  {
    const { ha, st } = await pair();
    const T = 1765000000000;
    ha.L("log").push({ uid: "ha-l1", ...rec("Feed", { id: "l1", tankId: "t1", type: "feed", date: "2026-12-18", updated: T - 60000 }) });
    await firstSync(ha, st);
    await st.applyOps([{ op: "remove", list: "log", uid: st.lists.log[0].uid }]);
    await st.applyOps([{ op: "add", list: "deleted", ...mark("log", "l1", T + 600000) }]); // real time T, phone clock +10 min
    ha.L("log")[0].description = J({ v: 1, id: "l1", tankId: "t1", type: "feed", date: "2026-12-18", note: "edited 5 min later", updated: T + 300000 }); // real T+5 min, HA clock right
    await S.runSync({ conn: ha.conn, store: st, review: true, now: T + 900000 });
    show("4. edit made 5 minutes after a delete, phone clock 10 minutes fast",
      "the edit wins: Feed is on both sides",
      `Home Assistant log ${ids(ha.L("log"))}; phone log ${ids(st.lists.log)}`,
      ids(ha.L("log")) === "(none)");
  }
  // 5. The app is stopped between the delete's two saves (remove, then the deletion marker; shared.js:346-347).
  //    Home Assistant had an older edit: the deleted entry comes back with nothing said.
  {
    const { ha, st } = await pair();
    ha.L("log").push({ uid: "ha-l1", ...rec("Dose", { id: "l1", tankId: "t1", type: "dose", date: "2026-12-18", updated: 100 }) });
    ha.L("log").push({ uid: "ha-l2", ...rec("Feed", { id: "l2", tankId: "t1", type: "feed", date: "2026-12-18", updated: 100 }) });
    await firstSync(ha, st);
    ha.L("log")[0].description = J({ v: 1, id: "l1", tankId: "t1", type: "dose", date: "2026-12-18", note: "edited in HA first", updated: 200 });
    await st.applyOps([{ op: "remove", list: "log", uid: st.lists.log.find((x) => x.summary === "Dose").uid }]); // saved; the marker save never happens
    const r = await S.runSync({ conn: ha.conn, store: st, review: true, now: 1e12 + 5 });
    show("5. app stopped between the remove and the marker save, HA edited the entry earlier",
      "the delete (the last change) wins, or the person is told the delete didn't finish",
      `status ${r.status}, ops ${J(r.plan.phoneOps.map(o=>o.op))}; phone log ${ids(st.lists.log)}; notes: ${r.plan.notes.join("; ") || "none"}`,
      ids(st.lists.log) === "l1,l2");
  }
  process.exit(0);
})();
