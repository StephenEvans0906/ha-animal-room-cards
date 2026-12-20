// ZR part C: Z5 finding 1 leftover. A record whose id is "constructor" (a tank named "Constructor") is never kept in the
// sync memory (base), because baseOf checks `!(id in out[list])` on a plain {} (app/www/sync.js:415). Since the
// field-by-field merge (0ed0b29), that matters: an edit made on the other device to a different field is lost for that
// tank only. Run: REPO=<checkout> node zr-constructor-id.js   (any folder)
const path = require("path");
const REPO = process.env.REPO || "/root/w/zr2wB";
const FishStore = require(path.join(REPO, "app/www/store.js")), FishSync = require(path.join(REPO, "app/www/sync.js"));
const J = JSON.stringify, P = JSON.parse;
(async () => {
  const ha = { tanks: [], log: [], supplies: [], deleted: [] };
  const listOf = (eid) => Object.entries(FishSync.ENTITY).find(([, e]) => e === eid)[0];
  let n = 0;
  const conn = { async call(m) {
    if (m.type === "todo/item/list") return { items: ha[listOf(m.entity_id)].map((x) => ({ ...x })) };
    if (m.type === "call_service") {
      const l = listOf(m.target.entity_id), d = m.service_data;
      if (m.service === "add_item") ha[l].push({ uid: "h" + ++n, summary: d.item, status: "needs_action", description: d.description });
      else if (m.service === "update_item") { const i = ha[l].findIndex((x) => x.uid === d.item); if (i >= 0) ha[l][i] = { ...ha[l][i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
      else if (m.service === "remove_item") ha[l] = ha[l].filter((x) => ![].concat(d.item).includes(x.uid));
    }
    return {};
  } };
  const mem = {}; const store = new FishStore.Store(FishStore.memoryBackend(mem)); await store.load();
  const mk = (id, name) => ({ summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], updated: Date.now() - 120000, v: 1 }) });
  await store.applyOps([{ op: "add", list: "tanks", ...mk("constructor", "Constructor") }, { op: "add", list: "tanks", ...mk("plain", "Plain") }]);
  await FishSync.runSync({ conn, store, review: false });
  const st = P(mem[FishSync.STATE_FILE]);
  console.log("sync memory keeps tank ids:", J(Object.keys(st.base.lists.tanks)), "(expected both: constructor, plain)");
  // HA (older) changes the notes; the phone (newer) changes the water-change days. Both should be kept.
  for (const id of ["constructor", "plain"]) {
    const hi = ha.tanks.find((x) => P(x.description).id === id); const d = P(hi.description); d.notes = "edited in HA"; d.updated = Date.now() - 60000; hi.description = J(d);
    const it = store.lists.tanks.find((x) => P(x.description).id === id); const e = P(it.description); e.wcDays = 3; e.updated = Date.now();
    await store.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: J(e) }]);
  }
  await FishSync.runSync({ conn, store, review: false });
  for (const id of ["plain", "constructor"]) {
    const p = P(store.lists.tanks.find((x) => P(x.description).id === id).description);
    const kept = p.wcDays === 3 && p.notes === "edited in HA";
    console.log(`${kept ? "OK  " : "LOST"} ${id.padEnd(12)} phone after sync: wcDays ${p.wcDays}, notes ${J(p.notes)}${kept ? "" : "  ← HA's notes edit was dropped"}`);
  }
})().catch((e) => { console.error(e); process.exit(2); });
