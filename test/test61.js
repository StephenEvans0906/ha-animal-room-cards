// One copy of the fish rules: on the dashboard the card runs app/www/fishlogic.js and saves with plain todo actions
// (no fish scripts called), reading the lists fresh each time; a save that fails halfway is put back (all or nothing).
// Checked against the phone's own run of the same steps (Store + FishLogic.runScript).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const EIDS = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted", "todo.fish_notes": "notes" };
const rec = (s, d, uid) => ({ uid: uid || `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const TANKS = () => [rec("Alpha", { id: "a", name: "Alpha", group: "Fish", livestock: [{ name: "Neon", count: 10 }] }), rec("Beta", { id: "b", name: "Beta", group: "Fish", livestock: [] })];

// a fake Home Assistant: todo lists with the real actions, live subscriptions, and writes that can be made to fail
function fakeHA(lists) {
  let n = 0;
  const h = { lists, scripts: [], writes: 0, failWrite: null, subs: [] };
  const push = () => { for (const { eid, cb } of h.subs) cb({ items: h.lists[EIDS[eid]].map((x) => ({ ...x })) }); };
  h.hass = {
    services: { script: { fish_log: {}, fish_log_remove: {}, fish_tank_update: {} }, todo: {} }, states: {}, user: { name: "T" }, language: "en", locale: { language: "en" }, themes: {}, config: {},
    connection: {
      subscribeMessage(cb, msg) { h.subs.push({ eid: msg.entity_id, cb }); Promise.resolve().then(() => cb({ items: (h.lists[EIDS[msg.entity_id]] || []).map((x) => ({ ...x })) })); return Promise.resolve(() => {}); },
      async sendMessagePromise(m) {
        if (m.domain === "script") { h.scripts.push(m.service); return { response: { ok: false, error: "script called" } }; }
        if (m.domain === "todo" && m.service === "get_items") { const eid = m.target.entity_id; return { response: { [eid]: { items: h.lists[EIDS[eid]].map((x) => ({ ...x })) } } }; }
        throw new Error(`unexpected ${m.domain}.${m.service}`);
      },
    },
    async callService(domain, service, d) {
      assert.strictEqual(domain, "todo");
      h.writes++;
      if (h.failWrite && h.failWrite(h.writes, service, d)) throw new Error("Connection lost");
      const lost = h.loseReply && h.loseReply(h.writes, service, d);
      const L = h.lists[EIDS[d.entity_id]];
      if (service === "add_item") L.push({ uid: `n${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
      else {
        const i = L.findIndex((x) => x.uid === d.item); if (i < 0) throw new Error("Unable to find to-do list item");
        if (service === "remove_item") L.splice(i, 1);
        else { const it = L[i]; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; }
      }
      h.lists[EIDS[d.entity_id]] = L.slice(); push();
      if (h.during) { const f = h.during; h.during = null; await f(); }
      if (lost) throw new Error("Timed out");
    },
  };
  return h;
}
async function card(h, config = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false, ...config });
  w.document.body.appendChild(c); c.hass = h.hass; await tick(60);
  return c;
}
const tank = (lists, id) => P(lists.tanks.find((x) => P(x.description).id === id).description);
const neon = (t) => (t.livestock.find((x) => x.name === "Neon") || {}).count;
const snap = (lists) => J(Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.map((x) => [x.summary, x.status, x.description]).sort()])));
const phoenixToday = () => new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10);

(async () => {
  // the same steps on the dashboard and on the phone give the same tanks and log
  const steps = [["fish_log", { tank: "a", type: "loss", what: "Neon", count: 3 }], ["fish_log", { tank: "a", type: "sale", what: "Neon", count: 2, price: 5 }],
    ["fish_log", { tank: "b", type: "added", what: "Guppy", count: 4, as_new: true }], ["fish_move", { from: "a", to: "b", what: "Neon", count: 1 }],
    ["fish_tank_update", { tank: "b", changes: { wcDays: 0 } }]];
  const h = fakeHA({ tanks: TANKS(), log: [], supplies: [], deleted: [], notes: [] });
  const c = await card(h);
  const st = await new Store(memoryBackend({})).load(); st.lists.tanks = TANKS(); await st.saveList("tanks");
  for (const [svc, d] of steps) {
    const r1 = await c._script(svc, d), r2 = await FishLogic.runScript(st, svc, d, { tz: -420, source: "ha" }); // the same Phoenix day as the dashboard
    assert.ok(r1.ok, J(r1)); assert.strictEqual(r1.summary, r2.summary);
  }
  assert.deepStrictEqual(h.scripts, [], "no fish script called");
  // (row ids are made from the clock, so they differ between the two runs)
  const noRid = (ls) => ls.map((x) => (x.base ? { ...x, base: { ...x.base, rid: "-" } } : x));
  assert.deepStrictEqual(["a", "b"].map((id) => noRid(tank(h.lists, id).livestock)), ["a", "b"].map((id) => noRid(tank(st.lists, id).livestock)));
  assert.strictEqual(neon(tank(h.lists, "a")), 4);
  const logs = h.lists.log.map((x) => P(x.description));
  assert.deepStrictEqual(logs.map((e) => e.type).sort(), st.lists.log.map((x) => P(x.description).type).sort());
  assert.ok(logs.every((e) => e.source === "ha" && e.date === phoenixToday()), "dashboard entries: source ha, Phoenix date");
  // delete the Loss (as the card's delete does): the tank gets the 3 back, a deletion record is left
  const loss = logs.find((e) => e.type === "loss" && !/Moved/.test(e.note || ""));
  const r = await c._script("fish_log_remove", { id: loss.id }); assert.ok(r.ok, J(r));
  assert.strictEqual(neon(tank(h.lists, "a")), 7); assert.ok(h.lists.deleted.some((x) => x.summary === loss.id));
  assert.ok(c._hasScript("fish_move"), "fish_move offered on the dashboard");

  // a save that fails halfway is put back: nothing changed, and it says so
  for (const at of [1, 2]) {
    const before = snap(h.lists), w0 = h.writes;
    h.failWrite = (n) => n === w0 + at;
    const x = await c._script("fish_log", { tank: "a", type: "loss", what: "Neon", count: 1 });
    h.failWrite = null;
    assert.ok(!x.ok && /Connection lost\. Nothing changed\.$/.test(x.error), J(x));
    assert.strictEqual(snap(h.lists), before, `write ${at} failing leaves the lists as they were`);
  }
  // a delete (remove + marker + tank) failing on its last write is put back too
  {
    const e = h.lists.log.map((x) => P(x.description)).find((d) => d.type === "sale");
    const ops = FishLogic.fishLogRemove(h.lists, { id: e.id }, {}).ops.length;
    const before = snap(h.lists), w0 = h.writes;
    h.failWrite = (n) => n === w0 + ops;
    const x = await c._script("fish_log_remove", { id: e.id }); h.failWrite = null;
    assert.ok(!x.ok, J(x));
    // the removed entry comes back under a new uid: same records otherwise
    assert.strictEqual(snap(h.lists), before);
  }
  // when putting it back fails too, it says part was saved
  {
    const w0 = h.writes;
    h.failWrite = (n) => n >= w0 + 2;
    const x = await c._script("fish_log", { tank: "a", type: "loss", what: "Neon", count: 1 }); h.failWrite = null;
    assert.ok(!x.ok && /Part of it was saved/.test(x.error), J(x));
  }
  // saves run one at a time, each on fresh lists: two quick Losses both count
  {
    const before = neon(tank(h.lists, "b"));
    const [a1, a2] = await Promise.all([c._script("fish_log", { tank: "b", type: "loss", what: "Guppy", count: 1 }), c._script("fish_log", { tank: "b", type: "loss", what: "Guppy", count: 1 })]);
    assert.ok(a1.ok && a2.ok);
    assert.strictEqual(tank(h.lists, "b").livestock.find((x) => x.name === "Guppy").count, 2);
    void before;
  }
  // a write Home Assistant made but whose reply was lost is put back too
  {
    const before = snap(h.lists), w0 = h.writes;
    h.loseReply = (n) => n === w0 + 1; // the first write (the stored number may already match the log after the half-saved step above)
    const x = await c._script("fish_log", { tank: "a", type: "loss", what: "Neon", count: 1 }); h.loseReply = null;
    assert.ok(!x.ok && /Nothing changed/.test(x.error), J(x)); assert.strictEqual(snap(h.lists), before, "lost reply: put back");
    assert.ok(P(h.lists.log.at(-1).description).id.startsWith("ha-"), "dashboard ids start ha- as the script's do");
  }
  // a completed entry that is put back stays completed; a tank changed meanwhile by someone else is not written over
  {
    const e = h.lists.log.find((x) => P(x.description).type === "added"); e.status = "completed";
    const id = P(e.description).id, ops = FishLogic.fishLogRemove(h.lists, { id }, {}).ops.length, w0 = h.writes;
    h.failWrite = (n) => n === w0 + ops;
    const x = await c._script("fish_log_remove", { id }); h.failWrite = null;
    assert.ok(!x.ok); assert.strictEqual(h.lists.log.find((y) => P(y.description).id === id).status, "completed");
    assert.ok((await c._script("fish_log", { tank: "a", type: "count", what: "Neon", count: 20 })).ok); // the row back in step with its log after the half-saved steps above
    const w1 = h.writes;
    h.during = async () => { const t = h.lists.tanks.find((y) => P(y.description).id === "a"); t.description = J({ ...P(t.description), note: "voice edit" }); };
    h.failWrite = (n) => n === w1 + 2;
    const y = await c._script("fish_log", { tank: "a", type: "loss", what: "Neon", count: 1 }); h.failWrite = null;
    assert.ok(!y.ok && /Part of it was saved/.test(y.error), J(y)); assert.strictEqual(tank(h.lists, "a").note, "voice edit");
  }
  // use_scripts: true goes back to the Home Assistant scripts
  {
    const h2 = fakeHA({ tanks: TANKS(), log: [], supplies: [], deleted: [], notes: [] });
    const c2 = await card(h2, { use_scripts: true });
    await c2._script("fish_log", { tank: "a", type: "wc", pct: 20 });
    assert.deepStrictEqual(h2.scripts, ["fish_log"]);
  }
  // Phoenix dates whatever this computer's zone: 11:30 pm Phoenix is still that day
  {
    const t = Date.UTC(2026, 11, 17, 6, 30); // Dec 16, 23:30 in Phoenix
    const o = FishLogic.fishLog({ tanks: TANKS(), log: [] }, { tank: "a", type: "wc", pct: 10 }, { now: t, tz: -420 });
    const e = P(o.ops.find((x) => x.list === "log").description);
    assert.strictEqual(e.date, "2026-12-16"); assert.strictEqual(e.sortKey, Date.UTC(2026, 11, 16) + 7 * 3600000 + (23 * 60 + 30) * 60000);
  }
  // a page with a stray global `module` still gets window.FishLogic
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    dom.window.eval("var module = { exports: {} };"); dom.window.eval(read("app/www/fishlogic.js"));
    assert.ok(dom.window.FishLogic && dom.window.FishLogic.SCRIPTS.fish_log);
  }
  console.log("test61 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
