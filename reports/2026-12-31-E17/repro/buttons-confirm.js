// E17 part F: every button on the dashboard room cards that calls Home Assistant (a script, or a todo write) must confirm
// success or failure (owner's rule: "Home Assistant buttons/actions that control something should confirm success or
// failure from the start"). For the Fish Room, Reptile Room and Isopod Grove cards, on a pretend Home Assistant, each
// button on the main page and in the first tank / animal / bin popup is tapped once, in three modes:
//   ok      every call works
//   refuse  every script answers {ok: false, error} and every todo write throws (Home Assistant refuses / is restarting)
//   none    every script answers with no response at all (an older script with no response_variable)
// A tap that made a call is "silent" when no toast (hass-notification) came and no ⚠️ / Couldn't / Not Saved text
// appeared on the card within 1.5 s. REPO=<checkout> node repro/buttons-confirm.js → OUT/out/buttons-confirm.txt
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e17w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const NOW = Date.parse("2026-12-31T19:00:00Z");

// a pretend Home Assistant: todo lists in memory, subscriptions pushed after each write; scripts from `scripts` (JS copies)
function fakeHass(lists, scripts, mode) {
  const subs = {}, calls = []; let n = 0;
  const push = (eid) => (subs[eid] || []).forEach((cb) => cb({ items: (lists[eid] || []).map((x) => ({ ...x })) }));
  const write = (s, x) => {
    const L = (lists[x.entity_id] = lists[x.entity_id] || []);
    if (s === "add_item") L.push({ uid: "h" + ++n, summary: x.item, status: "needs_action", description: x.description || "" });
    else { const i = L.findIndex((it) => it.uid === x.item || it.summary === x.item); if (i < 0) throw new Error("Unable to find to-do list item"); if (s === "remove_item") L.splice(i, 1); else { const it = { ...L[i] }; if (x.rename != null) it.summary = x.rename; if (x.description != null) it.description = x.description; if (x.status) it.status = x.status; L[i] = it; } }
    push(x.entity_id);
  };
  const hass = {
    states: {}, user: { name: "Stephen" }, language: "en", locale: { language: "en" }, themes: {}, config: {},
    services: { script: Object.fromEntries(Object.keys(scripts).concat(["fish_log", "fish_log_remove", "fish_tank_update", "isopod_log", "isopod_add", "reptile_log", "reptile_update", "page_settings_update"]).map((k) => [k, {}])), todo: { add_item: {}, update_item: {}, remove_item: {}, get_items: {} } },
    connection: {
      subscribeMessage(cb, msg) { if (msg.type === "todo/item/subscribe") { (subs[msg.entity_id] = subs[msg.entity_id] || []).push(cb); setTimeout(() => cb({ items: (lists[msg.entity_id] || []).map((x) => ({ ...x })) }), 0); } return Promise.resolve(() => {}); },
      async sendMessagePromise(m) {
        if (m.type === "call_service" && m.domain === "todo" && m.service === "get_items") { const eid = (m.target && m.target.entity_id) || (m.service_data && m.service_data.entity_id); return { response: { [eid]: { items: (lists[eid] || []).map((x) => ({ ...x })) } } }; }
        if (m.type === "call_service" && m.domain === "script") {
          calls.push(`script.${m.service}`);
          if (mode === "refuse") return { response: { ok: false, error: "Home Assistant Is Restarting" } };
          if (mode === "none") return { context: { id: "x" } };
          const fn = scripts[m.service]; return { response: fn ? await fn(m.service_data || {}) : { ok: false, error: "No script" } };
        }
        if (m.type === "history/history_during_period") return {};
        return {};
      },
    },
    async callService(d, s, x) {
      if (d === "todo" && s === "get_items") return { response: {} };
      calls.push(`${d}.${s}`);
      if (mode === "refuse") throw new Error("Home Assistant Is Restarting");
      if (d === "todo") write(s, x);
      return undefined; // (Home Assistant's todo writes answer with nothing: "none" is about scripts only)
    },
  };
  return { hass, calls, lists };
}
async function seedFish() {
  const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
  const LH = require(path.join(REPO, "app/www/localhass.js")), FL = require(path.join(REPO, "app/www/fishlogic.js"));
  const st = await new Store(memoryBackend({})).load(), local = LH.createLocalHass(st, FL);
  const run = (service, data) => local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
  await run("fish_tank_update", { add: true, tank: "Main 40", changes: { group: "Fish", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Flakes", livestock: [], equipmentList: [{ name: "Canister", kind: "canister", every: 30 }], doses: [{ what: "Easy Green", amount: 2, unit: "mL" }] } });
  await run("fish_log", { tank: "Main 40", type: "added", what: "Neon Tetra", count: 10, date: "2026-12-01", extra: { cat: "Fish" } });
  await run("fish_log", { tank: "Main 40", type: "wc", pct: 30, date: "2026-12-20" });
  return { "todo.fish_tanks": st.lists.tanks, "todo.fish_log": st.lists.log, "todo.fish_supplies": [{ uid: "s1", summary: "Flakes", status: "needs_action", description: J({ id: "sup1", name: "Flakes", qty: 2 }) }], "todo.fish_deleted": [], "todo.fish_notes": [] };
}
async function seedIso() {
  const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
  global.window = undefined;
  const IL = require(path.join(REPO, "app/www/isopodlogic.js")); globalThis.IsopodLogic = IL;
  const IS = require(path.join(REPO, "apps/isopod/src/isoscripts.js"));
  return { IS };
}
const sit = { "Dairy Cow": 1 };
async function makeCard(kind, mode) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, t0 = RD.now(); w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW + RD.now() - t0); } static now() { return NOW + RD.now() - t0; } };
  const errors = []; w.addEventListener("error", (e) => errors.push(String(e.message)));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  let lists, scripts = {}, tag;
  if (kind === "fish") {
    for (const f of ["cards/shared.js", "app/www/carejobs.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(f));
    lists = JSON.parse(J(await seedFish())); tag = "fish-room-card";
  } else if (kind === "reptile") {
    for (const f of ["cards/shared.js", "app/www/reptilelogic.js", "cards/reptile-room-card.js"]) w.eval(read(f));
    // the JS copies of reptile_log / reptile_update the repo keeps (test/reptile-rig.js) through ReptileLogic's plans
    const it = (s, d) => ({ uid: "r" + s, summary: s, status: "needs_action", description: J(d) });
    lists = { "todo.reptiles": [it("Rex", { id: "rex", species: "Ball Python", feedDays: 7, prey: "Small Mice", freezerItem: "sm", care: { water: 3 }, careSet: { water: "2026-12-20" }, gear: [{ name: "UVB", kind: "uvb", every: 180, last: "2026-07-01" }], tgt: { tDay: [78, 88] } })], "todo.reptile_log": [it("Rex fed", { id: "l1", animalId: "rex", type: "feed", date: "2026-12-19", sortKey: Date.parse("2026-12-19T16:00:00Z"), ts: Date.parse("2026-12-19T16:00:00Z") })], "todo.reptile_freezer": [it("Small Mice", { id: "sm", name: "Small Mice" })], "todo.reptile_briefing": [], "todo.reptile_supplies": [], "todo.reptile_deleted": [] };
    const RL = w.ReptileLogic;
    const viaPlan = (fn) => (data) => { const plan = RL[fn]({ "todo.reptiles": lists["todo.reptiles"], "todo.reptile_freezer": lists["todo.reptile_freezer"] }, data, Date.now()); if (!plan.result.ok) return plan.result; for (const a of plan.adds) lists[a.entity_id].push({ uid: "a" + Math.random(), summary: a.item, status: "needs_action", description: a.description }); for (const u of plan.updates) { const x = lists[u.entity_id].find((i) => i.uid === u.item || i.summary === u.item); if (x) { if (u.rename) x.summary = u.rename; x.description = u.description; } } return plan.result; };
    scripts = { reptile_log: viaPlan("log"), reptile_update: viaPlan("update") };
    tag = "reptile-room-card";
  } else {
    for (const f of ["cards/shared.js", "app/www/carejobs.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js"]) w.eval(read(f));
    w.eval(read("apps/isopod/src/isoscripts.js"));
    const IS = w.IsoScripts;
    const it = (s, d) => ({ uid: "i" + s.replace(/\W/g, ""), summary: s, status: "needs_action", description: J(d) });
    lists = { "todo.isopods": [it("Dairy Cow", { id: "b1", species: "Porcellio laevis", morph: "Dairy Cow", count: 40, mistDays: 3, feedDays: 7, lastMist: "2026-12-26", lastFeed: "2026-12-20", started: "2026-06-01" })], "todo.isopod_log": [], "todo.isopod_supplies": [], "todo.isopod_deleted": [], "todo.isopod_notes": [] };
    const asLists = () => ({ tanks: lists["todo.isopods"], log: lists["todo.isopod_log"], supplies: lists["todo.isopod_supplies"], deleted: lists["todo.isopod_deleted"] });
    const EID = { tanks: "todo.isopods", log: "todo.isopod_log", supplies: "todo.isopod_supplies", deleted: "todo.isopod_deleted" };
    const apply = (ops) => { for (const o of ops || []) { const L = lists[EID[o.list]]; if (o.op === "add") L.push({ uid: "a" + Math.random(), summary: o.summary, status: "needs_action", description: o.description }); else { const i = L.findIndex((x) => x.uid === o.uid); if (i < 0) continue; if (o.op === "remove") L.splice(i, 1); else { if (o.rename != null) L[i].summary = o.rename; if (o.description != null) L[i].description = o.description; } } } };
    for (const k of Object.keys(IS.SCRIPTS || { isopod_log: 1, isopod_add: 1 })) scripts[k] = (data) => { const r = (IS.SCRIPTS ? IS.SCRIPTS[k] : IS[k === "isopod_log" ? "isopodLog" : "isopodAdd"])(asLists(), data, { now: Date.now(), today: "2026-12-31", tz: -420 }); apply(r.ops); return r.result; };
    tag = "isopod-room-card";
  }
  const F = fakeHass(lists, scripts, mode);
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  const c = w.document.createElement(tag); c.setConfig({ type: `custom:${tag}`, ask: false });
  w.document.body.appendChild(c); c.hass = F.hass; await tick(150);
  return { w, c, R: c.shadowRoot, F, toasts, errors };
}
const label = (b) => (b.getAttribute("aria-label") || b.textContent || b.id || "").replace(/\s+/g, " ").trim().slice(0, 40) + (b.id ? ` #${b.id}` : "") + Object.keys(b.dataset).slice(0, 2).map((k) => ` [${k}]`).join("");
const reset = async (h) => { Object.assign(h.c._state, { open: null, modal: null, editing: null, editLog: null }); h.c._render(); await tick(30); };
const toItem = async (h) => { const o = h.R.querySelector("[data-open]"); if (o) { o.click(); await tick(80); } return !!o; };
const bodyText = (h) => (h.R.textContent || "").replace(/\s+/g, " ");
(async () => {
  say(`# E17 F: dashboard buttons that call Home Assistant, ok / refuse / none (${REPO})`);
  const silentAll = [];
  for (const kind of ["fish", "reptile", "isopod"]) {
    for (const screen of ["main", "item"]) {
      const probe = await makeCard(kind, "ok"); await reset(probe); if (screen === "item") await toItem(probe);
      const btns = [...probe.R.querySelectorAll("button:not([disabled])")].map(label);
      say(`\n## ${kind} · ${screen}: ${btns.length} buttons`);
      for (const mode of ["ok", "refuse", "none"]) {
        const h = await makeCard(kind, mode);
        let called = 0; const silent = [], seen = [];
        for (let i = 0; i < btns.length; i++) {
          await reset(h); if (screen === "item") await toItem(h);
          const b = [...h.R.querySelectorAll("button:not([disabled])")].find((x) => label(x) === btns[i]);
          if (!b) continue;
          const c0 = h.F.calls.length, t0 = h.toasts.length, txt0 = bodyText(h);
          try { b.click(); } catch (e) { /* */ }
          await tick(250);
          if (h.F.calls.length === c0) continue;
          for (let k = 0; k < 25 && h.toasts.length === t0; k++) await tick(50);
          called++;
          const txt1 = bodyText(h), msg = h.toasts.slice(t0);
          const inline = /⚠️|Couldn't|Not Saved|Failed|Error/.test(txt1) && !/⚠️|Couldn't|Not Saved|Failed|Error/.test(txt0);
          seen.push(`${btns[i]} → ${[...new Set(h.F.calls.slice(c0))].join(", ")} :: ${J((msg.join(" | ") || (inline ? "(inline message)" : "(nothing)")).slice(0, 110))}`);
          if (!msg.length && !inline) silent.push(`${btns[i]} → ${h.F.calls.slice(c0).join(", ")}`);
          else if (mode !== "ok" && (mode === "refuse" || h.F.calls.slice(c0).some((x) => x.startsWith("script."))) && msg.length && !/⚠️|Couldn't|Not|Fail|Error|Restarting|No response/i.test(msg.join(" "))) silent.push(`${btns[i]} → ${h.F.calls.slice(c0).join(", ")} :: said success: ${J(msg.join(" | ").slice(0, 140))}`);
        }
        say(`  ${mode}: ${called} taps made calls; ${silent.length} without a matching confirmation${silent.length ? "\n    - " + silent.join("\n    - ") : ""}${h.errors.length ? `\n    page errors: ${h.errors.slice(0, 3).join(" | ")}` : ""}`);
        if (mode !== "ok") say(`    taps: ${seen.join("\n          ")}`);
        silent.forEach((x) => silentAll.push(`${kind}/${screen}/${mode}: ${x}`));
      }
    }
  }
  say(`\n${silentAll.length} taps without a matching confirmation`);
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/buttons-confirm.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
