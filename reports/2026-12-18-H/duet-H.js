// Duet H: scale and performance. Run from the repo root (needs jsdom): node --expose-gc reports/2026-12-18-H/duet-H.js
// Builds 50 tanks, 20,000 log entries (made by the real fish_log rules, ~3 years per tank) and 500 supplies, then times:
// app start, render, logging an entry, Money, sync planning, recount, memory, and the dashboard card on a fake Home Assistant.
// Times are jsdom on this machine; "×4" is the stand-in for a mid-range phone with the CPU throttled 4 times.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = process.cwd();
process.env.TZ = process.env.TZ || "America/Phoenix";
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const FL = require(path.join(ROOT, "app/www/fishlogic.js"));
const Sync = require(path.join(ROOT, "app/www/sync.js"));
const AT = Date.UTC(2026, 11, 18, 19, 0);
const LIMIT = 300;
const rows = [];
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function report(name, ms, note = "") { const x4 = ms * 4; rows.push({ name, ms, x4, note }); console.log(`${x4 > LIMIT ? "SLOW" : "ok  "}  ${name.padEnd(58)} ${ms.toFixed(1).padStart(8)} ms   ×4 ≈ ${x4.toFixed(0).padStart(6)} ms ${note}`); }
async function timeIt(n, fn) { const out = []; for (let i = 0; i < n; i++) { const t = performance.now(); await fn(i); out.push(performance.now() - t); } return med(out); }

// ---------- data ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function build() {
  const R = rng(7), pick = (a) => a[Math.floor(R() * a.length)];
  const SPECIES = ["Neon Tetra", "Cherry Shrimp", "Corydoras", "Guppy", "Otocinclus", "Amano Shrimp", "Endler", "Ember Tetra", "Nerite Snail", "Kuhli Loach"];
  const apply = (lists, ops) => { for (const o of ops) { const L = lists[o.list]; if (o.op === "add") L.push({ uid: `u${++uidN}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const i = L.findIndex((x) => x.uid === o.uid); L[i] = { ...L[i], ...(o.rename != null ? { summary: o.rename } : {}), ...(o.description != null ? { description: o.description } : {}) }; } else if (o.op === "remove") { const i = L.findIndex((x) => x.uid === o.uid); L.splice(i, 1); } } };
  let uidN = 0;
  const all = { tanks: [], log: [], supplies: [], deleted: [] };
  const day0 = Date.UTC(2024, 0, 1) / 864e5, days = Math.floor(AT / 864e5) - day0;
  for (let t = 0; t < 50; t++) {
    const id = `t${t + 1}`, name = `Tank ${String(t + 1).padStart(2, "0")}`;
    const sp = [...new Set([pick(SPECIES), pick(SPECIES), pick(SPECIES)])];
    const lists = { tanks: [{ uid: `ut${t}`, summary: name, status: "needs_action", description: J({ id, name, group: sp.some((s) => /Shrimp/.test(s)) ? "Shrimp" : "Fish", wcDays: 7, started: "2024-01-01", livestock: [], equipmentList: [{ name: "Filter", every: 30 }], waterParams: [{ k: "temp", lo: 74, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.5 }], updated: 1, v: 1 }) }], log: [], supplies: [], deleted: [] };
    const run = (args, date) => { const { result, ops } = FL.SCRIPTS.fish_log(lists, { tank: id, ...args, date }, { now: AT, tz: -420, source: "app" }); if (result.ok) apply(lists, ops); return result.ok; };
    const dates = Array.from({ length: 400 }, (_, i) => new Date((day0 + Math.floor((i * days) / 400)) * 864e5).toISOString().slice(0, 10));
    for (const s of sp) run({ type: "added", what: s, count: 20 + Math.floor(R() * 30), price: 20 }, dates[0]);
    for (let i = sp.length; i < 400; i++) {
      const r = R(), d = dates[i], s = pick(sp);
      if (r < 0.28) run({ type: "wc", pct: pick([20, 30, 50]) }, d);
      else if (r < 0.46) run({ type: "test", p_temp: 76 + Math.round(R() * 6), p_ph: 6.6 + Math.round(R() * 10) / 10 }, d);
      else if (r < 0.62) run({ type: "feed" }, d);
      else if (r < 0.68) run({ type: "loss", what: s, count: 1 }, d) || run({ type: "added", what: s, count: 10, price: 15 }, d);
      else if (r < 0.74) run({ type: "birth", what: s, count: 1 + Math.floor(R() * 5) }, d);
      else if (r < 0.80) run({ type: "sale", what: s, count: 2, price: 6 + Math.floor(R() * 20) }, d) || run({ type: "wc", pct: 25 }, d);
      else if (r < 0.87) run({ type: "expense", what: pick(["Food", "Filter Media", "Test Kit", "Plants", "Dechlorinator"]), price: 5 + Math.floor(R() * 40) }, d);
      else if (r < 0.93) run({ type: "dose", what: "Ferts" }, d);
      else if (r < 0.97) run({ type: "filter" }, d);
      else run({ type: "count", what: s, count: 10 + Math.floor(R() * 40) }, d);
    }
    // each tank was built on its own lists, so entry ids repeat across tanks; make them unique as real use would
    for (const it of lists.log) { const d = P(it.description); d.id = `${d.id}-${id}`; it.description = J(d); }
    all.tanks.push(...lists.tanks); all.log.push(...lists.log);
  }
  for (let i = 0; i < 500; i++) all.supplies.push({ uid: `us${i}`, summary: `Supply ${i + 1}`, status: "needs_action", description: J({ id: `sup-${i + 1}`, qty: 1 + (i % 9), unit: pick(["bottle", "bag", "pack"]), low: 2, ...(i % 4 ? {} : { expires: "2027-06-01" }), updated: 1, v: 1 }) });
  return all;
}

// ---------- the app page (as test/test66.js boots it) ----------
async function bootApp(data) {
  const files = {}; for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = J(data[k]);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const RD = w.Date, shift = AT - RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return {}; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; }, async readdir() { return { files: [] }; }, async mkdir() {}, async rename({ from, to }) { files[to] = files[from]; delete files[from]; } }, App: { addListener() {} }, Preferences: { async get() { return { value: null }; }, async set() {} } } };
  w.ARC_DEVICE_DATES = true;
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const t0 = performance.now();
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  const card = () => w.document.querySelector("fish-room-card");
  while (!(card() && card().shadowRoot && card().shadowRoot.querySelectorAll("[data-open]").length >= 50)) { await tick(1); if (performance.now() - t0 > 60000) throw new Error("app never showed 50 tanks"); }
  const start = performance.now() - t0;
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  return { w, files, toasts, start, card: card(), R: card().shadowRoot };
}

// ---------- the dashboard card on a fake Home Assistant ----------
function fakeHA(data, pushDelay = 0) {
  const ENT = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  const ha = { lists: { "todo.fish_notes": [] }, subs: {}, n: 0, writes: 0, reads: 0 };
  for (const [k, e] of Object.entries(ENT)) ha.lists[e] = data[k].map((x) => ({ ...x }));
  const push = (eid) => (ha.subs[eid] || []).forEach((cb) => cb({ items: ha.lists[eid].map((x) => ({ ...x })) }));
  ha.hass = {
    connection: {
      subscribeMessage: (cb, m) => { (ha.subs[m.entity_id] = ha.subs[m.entity_id] || []).push(cb); setTimeout(() => cb({ items: ha.lists[m.entity_id].map((x) => ({ ...x })) }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => { ha.reads++; const e = m.target.entity_id; return { response: { [e]: { items: P(J(ha.lists[e])) } } }; },
    },
    callService: async (dom, s, d) => {
      ha.writes++; const L = ha.lists[d.entity_id];
      if (s === "add_item") L.push({ uid: `ha-${++ha.n}`, summary: d.item, status: "needs_action", description: d.description || "" });
      else if (s === "update_item") { const i = L.findIndex((x) => x.uid === d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
      else if (s === "remove_item") { for (const r of [].concat(d.item)) L.splice(L.findIndex((x) => x.uid === r), 1); }
      setTimeout(() => push(d.entity_id), pushDelay); return {};
    },
    services: {}, states: {}, user: { name: "T" }, themes: {}, language: "en", locale: { language: "en" },
  };
  return ha;
}
async function bootDash(data) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, shift = AT - RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  w.eval(read("dist/ha-animal-room-cards.js"));
  const ha = fakeHA(data);
  const toasts = [];
  const card = w.document.createElement("fish-room-card"); card.setConfig({ type: "custom:fish-room-card" });
  card.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const renders = []; const orig = card._render.bind(card); card._render = (...a) => { const t = performance.now(); const r = orig(...a); renders.push(performance.now() - t); return r; };
  const t0 = performance.now();
  w.document.body.appendChild(card); card.hass = ha.hass;
  while (card.shadowRoot.querySelectorAll("[data-open]").length < 50) { await tick(1); if (performance.now() - t0 > 60000) throw new Error("dashboard never showed 50 tanks"); }
  return { w, ha, card, R: card.shadowRoot, toasts, renders, start: performance.now() - t0 };
}

const inspector = require("inspector");
const sess = new inspector.Session(); sess.connect();
const post = (m, p) => new Promise((res, rej) => sess.post(m, p || {}, (e, r) => (e ? rej(e) : res(r))));
const profs = [];
async function profile(name, fn) {
  if (!process.env.PROF) return;
  await post("Profiler.enable"); await post("Profiler.setSamplingInterval", { interval: 200 }); await post("Profiler.start");
  await fn();
  const { profile: pr } = await post("Profiler.stop");
  const self = new Map(); const dt = {}; const ids = pr.samples; const deltas = pr.timeDeltas;
  const byId = new Map(pr.nodes.map((n) => [n.id, n]));
  ids.forEach((id, i) => { dt[id] = (dt[id] || 0) + (deltas[i] || 0); });
  for (const [id, us] of Object.entries(dt)) { const n = byId.get(+id); const cf = n.callFrame; const where = cf.url ? `${cf.functionName || "(anon)"} ${String(cf.url).replace(/^.*\//, "") || "eval"}:${cf.lineNumber + 1}` : `${cf.functionName || cf.url || "(native)"}`; self.set(where, (self.get(where) || 0) + us); }
  // inclusive time per app function (time spent in it and what it calls), from the sampled stacks
  const parent = new Map(); for (const n of pr.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const nameOf = (n) => { const cf = n.callFrame; return cf.functionName && !/node_modules|^node:|duet-H/.test(cf.url) && !/^(post|processTicksAndRejections|listOnTimeout|processTimers)$/.test(cf.functionName) ? `${cf.functionName}:${cf.lineNumber + 1}` : null; };
  const incl = new Map(); let tot = 0;
  for (const [id, us] of Object.entries(dt)) { tot += us; const seen = new Set(); for (let x = +id; x != null; x = parent.get(x)) { const k = nameOf(byId.get(x)); if (k && !seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + us); } } }
  const topI = [...incl.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${(100 * v / tot).toFixed(0)}% ${k}`);
  console.log(`      inclusive "${name}": ${topI.join(" | ")}`);
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${(100 * v / total).toFixed(0)}% ${k}`);
  console.log(`      profile of "${name}": ${top.join(" | ")}`);
}

(async () => {
  const gc = global.gc || (() => {});
  let t = performance.now();
  const data = build();
  const sizes = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, J(v).length]));
  console.log(`Data: ${data.tanks.length} tanks, ${data.log.length} log entries, ${data.supplies.length} supplies (built in ${((performance.now() - t) / 1000).toFixed(1)} s). Files: ${Object.entries(sizes).map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)} MB`).join(", ")}`);
  console.log(`Machine: ${require("os").cpus()[0].model}, ${require("os").cpus().length} cores, Node ${process.version}, TZ ${process.env.TZ}\n`);

  // ---- app start and memory ----
  gc(); const heap0 = process.memoryUsage().heapUsed;
  if (process.env.PROF) { await profile("app start", async () => { const a = await bootApp(data); a.w.close(); }); }
  const starts = []; let app;
  for (let i = 0; i < 3; i++) { app = await bootApp(data); starts.push(app.start); if (i < 2) app.w.close(); }
  report("App start: scripts run → 50 tank tiles on screen", med(starts), `(runs ${starts.map((x) => x.toFixed(0)).join(", ")})`);
  await tick(500); gc();
  const heap1 = process.memoryUsage().heapUsed;
  console.log(`      memory: JS heap grows ${((heap1 - heap0) / 1e6).toFixed(0)} MB with the app open on this data (whole page incl. jsdom)`);
  const card = app.card;

  // ---- render and model ----
  await profile("main render", () => { for (let i = 0; i < 5; i++) card._render(); });
  report("Main page render (_render, whole card)", await timeIt(9, () => card._render()));
  report("  of which the model (_model: every tank's status)", await timeIt(9, () => card._model()));
  report("Due schedule for reminders (dueSchedule(14))", await timeIt(5, () => card.dueSchedule(14)));
  // ---- open a tank ----
  const openT = async () => { [...app.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Tank 25")).click(); };
  await profile("open a tank", async () => { for (let i = 0; i < 3; i++) { await openT(); app.R.getElementById("close").click(); } });
  report("Open and close a tank popup (Tank 25, ~400 entries)", await timeIt(5, async () => { await openT(); app.R.getElementById("close").click(); }));
  // ---- logging ----
  await profile("log an entry", async () => { app.card._lastTap = null; await openT(); await tick(5); const n0 = app.toasts.length; app.R.querySelector('[data-wc="30"]').click(); while (app.toasts.length === n0) await tick(0); await tick(50); if (app.R.getElementById("close")) app.R.getElementById("close").click(); });
  const logT = []; for (let i = 0; i < 5; i++) {
    await openT(); await tick(5); const n0 = app.toasts.length;
    app.card._lastTap = null; // each tap is a new save, not the double-tap guard (taps here come <1.5 s apart)
    const t0 = performance.now(); app.R.querySelector('[data-wc="30"]').click();
    while (app.toasts.length === n0) { await tick(0); if (performance.now() - t0 > 20000) break; }
    logT.push(performance.now() - t0); await tick(50); if (app.R.getElementById("close")) app.R.getElementById("close").click(); await tick(20);
  }
  report("Log an entry (💧 30% tap → toast, includes the phone save)", med(logT), `(${app.toasts.slice(-1)[0]})`);
  {
    // where the time goes in one log: renders, model builds, and what is written to the phone's storage
    const FS = app.w.Capacitor.Plugins.Filesystem, ow = FS.writeFile, card = app.card, oR = card._render, oM = card._model;
    const wr = []; const rs = []; const ms = [];
    FS.writeFile = async (o) => { const t = performance.now(); const r = await ow(o); wr.push([o.path, (o.data || "").length, performance.now() - t]); return r; };
    card._render = function (...a) { const t = performance.now(); const r = oR.apply(this, a); rs.push(performance.now() - t); return r; };
    card._model = function (...a) { const t = performance.now(); const r = oM.apply(this, a); ms.push(performance.now() - t); return r; };
    await openT(); await tick(5); wr.length = 0; rs.length = 0; ms.length = 0; card._lastTap = null; const n0 = app.toasts.length;
    const t0 = performance.now(); app.R.querySelector('[data-wc="20"]').click();
    while (app.toasts.length === n0) await tick(0);
    const tt = performance.now() - t0; await tick(300);
    FS.writeFile = ow; card._render = oR; card._model = oM;
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    console.log(`      one log, broken down: ${tt.toFixed(0)} ms to toast; ${rs.length} whole-card renders (${sum(rs).toFixed(0)} ms, of which ${ms.length} model builds ${sum(ms).toFixed(0)} ms); ${wr.length} file writes, ${(sum(wr.map((x) => x[1])) / 1e6).toFixed(1)} MB: ${wr.map((x) => `${x[0].replace(/^fishroom\//, "")} ${(x[1] / 1e6).toFixed(2)} MB`).join(", ")}`);
    if (app.R.getElementById("close")) app.R.getElementById("close").click(); await tick(20);
  }
  {
    // a second tap while the first save is still running (slow phone): does it make a second entry?
    const before = app.card._items("todo.fish_log").length; await openT(); await tick(5); app.card._lastTap = null; const n0 = app.toasts.length;
    app.R.querySelector('[data-wc="50"]').click(); await tick(1);
    const b2 = app.R.querySelector('[data-wc="50"]'); const dis = b2 && b2.disabled; if (b2) b2.click();
    while (app.toasts.length === n0) await tick(0); await tick(3000);
    console.log(`      second tap during the save: button ${dis ? "disabled" : "enabled"}; entries added ${app.card._items("todo.fish_log").length - before}; toasts: ${app.toasts.slice(n0).join(" / ")}`);
    if (app.R.getElementById("close")) app.R.getElementById("close").click(); await tick(20);
  }
  const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
  const st = await new Store(memoryBackend({})).load(); for (const k of Object.keys(data)) { st.lists[k] = P(J(data[k])); }
  report("  the fish_log rules alone (one Water Change)", await timeIt(7, () => FL.SCRIPTS.fish_log(st.lists, { tank: "t25", type: "wc", pct: 30 }, { now: AT, source: "app" })));
  report("  the fish_log rules alone (a Loss backdated 1 year)", await timeIt(5, () => FL.SCRIPTS.fish_log(st.lists, { tank: "t25", type: "loss", what: P(st.lists.tanks[24].description).livestock[0].name, count: 1, date: "2025-12-18" }, { now: AT, source: "app" })));
  report("  the phone save of the log list (store.saveList)", await timeIt(5, () => st.saveList("log")));
  // ---- money ----
  await profile("money", async () => { for (let i = 0; i < 3; i++) { app.R.getElementById("moneyopen").click(); app.R.getElementById("close").click(); } });
  report("Open and close Money", await timeIt(5, async () => { app.R.getElementById("moneyopen").click(); app.R.getElementById("close").click(); }));
  // ---- recount ----
  await profile("recount", () => { for (let i = 0; i < 3; i++) FL.SCRIPTS.fish_recount(st.lists, {}, { now: AT }); });
  report("Recount after a sync (fish_recount, all tanks)", await timeIt(5, () => FL.SCRIPTS.fish_recount(st.lists, {}, { now: AT })));
  // ---- sync planning ----
  const ha = P(J(data)); const R = rng(3);
  for (let i = 0; i < 200; i++) { const it = ha.log[Math.floor(R() * ha.log.length)]; const d = P(it.description); d.note = `changed ${i}`; d.updated = AT + i; it.description = J(d); }
  const base = Sync.baseOf(data);
  let plan;
  report("Sync planning (planSync, 200 entries edited in Home Assistant)", await timeIt(5, () => { plan = Sync.planSync({ phone: data, ha, base, now: AT }); }), `(plan: ${J(plan && plan.counts && { toHA: plan.counts.toHA, toPhone: plan.counts.toPhone })})`);
  report("Sync: baseOf (the 'last sync' snapshot saved after each sync)", await timeIt(5, () => Sync.baseOf(data)));
  app.w.close();

  // ---- dashboard ----
  gc(); const dh0 = process.memoryUsage().heapUsed;
  const dash = await bootDash(data);
  report("Dashboard: card added → 50 tiles (4 todo pushes)", dash.start, `(renders while loading: ${dash.renders.length}, longest ${Math.max(...dash.renders).toFixed(0)} ms)`);
  gc(); console.log(`      memory: JS heap grows ${((process.memoryUsage().heapUsed - dh0) / 1e6).toFixed(0)} MB with the dashboard card open`);
  report("Dashboard: re-render (_render)", await timeIt(7, () => dash.card._render()));
  const dl = []; for (let i = 0; i < 3; i++) {
    [...dash.R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes("Tank 25")).click(); await tick(5);
    const n0 = dash.toasts.length, r0 = dash.ha.reads, w0 = dash.ha.writes, rr0 = dash.renders.length; const t0 = performance.now();
    dash.R.querySelector('[data-wc="30"]').click();
    while (dash.toasts.length === n0) { await tick(0); if (performance.now() - t0 > 30000) break; }
    dl.push(performance.now() - t0); await tick(100);
    if (i === 2) console.log(`      dashboard save: ${dash.ha.reads - r0} list reads, ${dash.ha.writes - w0} writes, ${dash.renders.length - rr0} renders`);
    if (dash.R.getElementById("close")) dash.R.getElementById("close").click(); await tick(20);
  }
  report("Dashboard: log an entry (💧 tap → toast)", med(dl), `(${dash.toasts.slice(-1)[0]})`);
  const lists4 = { tanks: dash.ha.lists["todo.fish_tanks"], log: dash.ha.lists["todo.fish_log"], supplies: dash.ha.lists["todo.fish_supplies"], deleted: dash.ha.lists["todo.fish_deleted"] };
  report("  of which reading the 4 lists (get_items, JSON copy)", await timeIt(5, () => Promise.all(Object.keys(lists4).map((k) => dash.card._fishRead(`todo.fish_${k}`)))));
  report("Dashboard: open and close Money", await timeIt(5, async () => { dash.R.getElementById("moneyopen").click(); dash.R.getElementById("close").click(); }));

  console.log(`\nOver ${LIMIT} ms at ×4: ${rows.filter((r) => r.x4 > LIMIT).map((r) => r.name.trim()).join("; ") || "none"}`);
  fs.writeFileSync(path.join(__dirname, "timings.json"), J(rows, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
