// ZR2 part B: ZR finding 9 (tank id "constructor" not kept in the sync memory), updated for build 88's merge rules.
// The ZR repro saved tanks with no `fat` stamps at all; build 88 says such a never-stamped tank keeps the newer record's
// settings (AGENTS.md), so that repro's "LOST" for both tanks is now by design. Here each tank is tried three ways:
//   stamped:  both edits carry `fat` stamps, as fishlogic writes them      -> both edits must be kept
//   ha-plain: the tank has stamps, HA's edit doesn't touch fat (HA script) -> both edits kept (HA's timed by `updated`)
//   never:    no stamps anywhere (the ZR repro as it was)                   -> the newer record (the phone's) wins: notes lost by design
// Run: REPO=<checkout> node zr2-constructor-id.js   (any folder)
const path = require("path");
const REPO = process.env.REPO || "/root/w/zr2wB";
const FishStore = require(path.join(REPO, "app/www/store.js")), FishSync = require(path.join(REPO, "app/www/sync.js"));
const J = JSON.stringify, P = JSON.parse;
(async () => {
  let bad = 0;
  for (const mode of ["stamped", "ha-plain", "never"]) {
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
    const t0 = Date.now() - 120000;
    const mk = (id, name) => ({ summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], updated: t0, v: 1, ...(mode !== "never" ? { fat: { name: t0, wcDays: t0 } } : {}) }) });
    await store.applyOps([{ op: "add", list: "tanks", ...mk("constructor", "Constructor") }, { op: "add", list: "tanks", ...mk("plain", "Plain") }]);
    await FishSync.runSync({ conn, store, review: false });
    const st = P(mem[FishSync.STATE_FILE]);
    const keys = Object.keys(st.base.lists.tanks);
    for (const id of ["constructor", "plain"]) {
      const hi = ha.tanks.find((x) => P(x.description).id === id); const d = P(hi.description); d.notes = "edited in HA"; d.updated = Date.now() - 60000;
      if (mode === "stamped") d.fat = { ...d.fat, notes: d.updated };
      hi.description = J(d);
      const it = store.lists.tanks.find((x) => P(x.description).id === id); const e = P(it.description); e.wcDays = 3; e.updated = Date.now();
      if (mode !== "never") e.fat = { ...e.fat, wcDays: e.updated };
      await store.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: J(e) }]);
    }
    await FishSync.runSync({ conn, store, review: false });
    for (const id of ["plain", "constructor"]) {
      const p = P(store.lists.tanks.find((x) => P(x.description).id === id).description);
      const h = P(ha.tanks.find((x) => P(x.description).id === id).description);
      const want = mode === "never" ? { wcDays: 3, notes: undefined } : { wcDays: 3, notes: "edited in HA" };
      const ok = p.wcDays === want.wcDays && p.notes === want.notes && h.wcDays === want.wcDays && h.notes === want.notes && keys.includes(id);
      if (!ok) bad++;
      console.log(`${ok ? "ok   " : "FAILS"} ${mode.padEnd(8)} ${id.padEnd(12)} in sync memory: ${keys.includes(id)}; phone wcDays ${p.wcDays} notes ${J(p.notes)}; HA wcDays ${h.wcDays} notes ${J(h.notes)} (expected wcDays ${want.wcDays}, notes ${J(want.notes)})`);
    }
  }
  console.log(bad ? `${bad} FAIL` : "all pass");
})().catch((e) => { console.error(e); process.exit(2); });
