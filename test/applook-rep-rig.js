// Rig for Corkbark on the dashboard (test4300+, docs/design/applook/rep/capture.js): build/applook-rep.json put together the
// way dist/app-look.js will hold it, realistic Reptile Room lists in Home Assistant's shape (Corkbark's own review
// collection, docs/design/corkbark-polish/capture.js, made by ReptileLogic and given Home Assistant uids), and a stand-in
// Home Assistant that keeps the five todo lists, answers todo/item/list and todo/item/subscribe, and records every
// todo service call (call_service over the websocket, as hass.connection.sendMessagePromise sends it).
const fs = require("fs"), path = require("path");
process.env.TZ = process.env.TZ || "America/Phoenix"; // (Stephen's clock: the dates the screens show)
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// build/applook-rep.json → one script. A string is a file, added as it is; {css, into} is a style sheet, added as a
// string set on window.<into> (e.g. CorkbarkDash.css). The files between applook-rep-open.js and applook-rep-close.js
// stay together, in order (they become one function).
function bundle() {
  const list = JSON.parse(read("build/applook-rep.json"));
  return list.map((e) => {
    if (typeof e === "string") return `// ---- ${e}\n${read(e)}`;
    const [obj, key] = e.into.split(".");
    return `// ---- ${e.css}\n(window.${obj} = window.${obj} || {}).${key} = ${JSON.stringify(read(e.css))};`;
  }).join("\n;\n");
}

// Corkbark's review collection, made by its own rules, as Home Assistant would hold it (now: the clock to make it at)
function fixtures(nowMs = Date.parse("2026-12-24T17:00:00Z")) {
  const { JSDOM } = require("jsdom");
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.Date.now = () => nowMs;
  w.eval(read("app/www/reptilelogic.js")); w.eval(read("apps/reptile/www/rmodel.js")); w.eval(read("apps/reptile/www/rstore.js"));
  const C = require("../docs/design/corkbark-polish/capture.js");
  return w.ReptileStore.open(w.ReptileStore.localBackend(w.localStorage)).then(async (db) => {
    w.__reptile = { db }; w.__seedAnimals = C.ANIMALS;
    // (its add() stamps start a year back, before the animals' Acquired dates: they start just before now here)
    await w.eval(`(${C.seed.toString().replace("NOWMS - 400 * 864e5", "NOWMS - 100000")})()`);
    let n = 7000;
    const out = {};
    for (const [l, eid] of Object.entries({ animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" }))
      out[eid] = db.lists[l].map((it) => ({ uid: `01JH${(n++).toString(36).toUpperCase()}`, summary: it.summary, status: it.status || "needs_action", description: it.description }));
    // two supplies, so the Supplies screen has something (the review collection has none)
    out["todo.reptile_supplies"].push({ uid: "01JHSUP1", summary: "Calcium With D3", status: "needs_action", description: JSON.stringify({ id: "calcium_d3", name: "Calcium With D3", level: "low", updated: nowMs - 864e5 * 3, v: 1 }) });
    out["todo.reptile_supplies"].push({ uid: "01JHSUP2", summary: "Bioactive Substrate", status: "needs_action", description: JSON.stringify({ id: "substrate", name: "Bioactive Substrate", level: "ok", updated: nowMs - 864e5 * 12, v: 1 }) });
    dom.window.close();
    return out;
  });
}

// the stand-in Home Assistant: hass.connection.sendMessagePromise / subscribeMessage over the lists in `data`
function fakeHass(data, opts = {}) {
  const lists = {}; for (const eid of ["todo.reptiles", "todo.reptile_log", "todo.reptile_freezer", "todo.reptile_supplies", "todo.reptile_deleted", "todo.reptile_briefing"]) lists[eid] = (data[eid] || []).map((x) => ({ ...x }));
  const subs = {}, calls = [], fail = { next: null, always: null };
  let uidN = 1;
  const items = (eid) => lists[eid].map((x) => ({ ...x }));
  const push = (eid) => (subs[eid] || []).forEach((cb) => cb({ items: items(eid) }));
  const states = () => Object.fromEntries(Object.keys(lists).map((eid) => [eid, { entity_id: eid, state: String(lists[eid].filter((x) => x.status !== "completed").length), attributes: {} }]));
  const err = (message) => Object.assign(new Error(message), { code: "home_assistant_error" });
  const send = async (msg) => {
    if (msg.type === "todo/item/list") { if (!lists[msg.entity_id]) throw err(`Entity ${msg.entity_id} not found`); return { items: items(msg.entity_id) }; }
    if (msg.type === "call_service" && msg.domain === "todo") {
      calls.push(JSON.parse(JSON.stringify(msg)));
      const f = fail.next || fail.always; fail.next = null;
      if (f) throw err(f);
      const eid = msg.target.entity_id, L = lists[eid], d = msg.service_data || {};
      if (!L) throw err(`Entity ${eid} not found`);
      if (msg.service === "add_item") L.push({ uid: `new-${uidN++}`, summary: d.item, status: "needs_action", description: d.description == null ? "" : d.description });
      else if (msg.service === "update_item") {
        const it = L.find((x) => x.uid === d.item || x.summary === d.item); if (!it) throw err(`Unable to find to-do list item: ${d.item}`);
        if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status;
      } else if (msg.service === "remove_item") {
        const want = [].concat(d.item); for (const u of want) { const i = L.findIndex((x) => x.uid === u || x.summary === u); if (i < 0) throw err(`Unable to find to-do list item: ${u}`); L.splice(i, 1); }
      } else throw err(`Unknown service todo.${msg.service}`);
      setTimeout(() => push(eid), 0);
      hass.states = states();
      return null;
    }
    throw err(`Unknown command ${msg.type}`);
  };
  const hass = {
    states: states(), user: { name: "Keeper" }, language: "en", themes: {}, local: false,
    connection: {
      sendMessagePromise: send,
      subscribeMessage: (cb, msg) => { (subs[msg.entity_id] = subs[msg.entity_id] || []).push(cb); setTimeout(() => { if (lists[msg.entity_id]) cb({ items: items(msg.entity_id) }); }, 0); return Promise.resolve(() => { subs[msg.entity_id] = (subs[msg.entity_id] || []).filter((x) => x !== cb); }); },
    },
    callWS: send,
    callService: async (domain, service, service_data, target) => send({ type: "call_service", domain, service, service_data, target }),
  };
  return { hass, lists, calls, fail, push, items };
}

module.exports = { bundle, fixtures, fakeHass, ROOT, read };
