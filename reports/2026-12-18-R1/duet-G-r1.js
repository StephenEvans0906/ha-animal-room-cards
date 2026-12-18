// Duet G: dashboard card versus app parity. Run from the repo root (needs jsdom): node reports/2026-12-18-G/duet-G.js
// Two copies of the real fish-room-card get the same taps from the same starting data:
//   APP  - the phone app's way: hass.local (app/www/localhass.js over store.js), phone dates.
//   DASH - the Home Assistant dashboard's way: window.FishLogic + plain todo actions to a fake Home Assistant
//          (todo/item/subscribe, todo.get_items, add_item/update_item/remove_item), Phoenix dates (-420).
// After every step the lists written, the toast, and what the card shows are compared. Part 2 cuts the dashboard's
// todo writes at every point of each save ("before": refused; "after": done but the reply is lost).
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = process.cwd();
process.env.TZ = process.env.TZ || "America/Phoenix";
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const clone = (x) => P(J(x));
const results = []; let fails = 0;
const ok = (name, cond, detail = "") => { results.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `\n        ${detail}`}`); if (!cond) fails++; };
const AT = Date.UTC(2026, 11, 18, 19, 0); // Fri Dec 18 2026, 12:00 in Phoenix
const ENT = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };

const SEED = () => ({
  tanks: [
    rec("Main 40", { id: "t1", name: "Main 40", group: "Fish", wcDays: 7, started: "2026-06-01", livestock: [{ name: "Neon Tetra", count: 10 }, { name: "Corydoras", count: 6 }] }),
    rec("QT 10", { id: "t2", name: "QT 10", group: "Fish", wcDays: 7, started: "2026-06-01", livestock: [] }),
  ],
  log: [rec("Main 40 · Added Neon Tetra ×10", { id: "l0", tankId: "t1", type: "added", what: "Neon Tetra", count: 10, date: "2026-06-01", sortKey: Date.UTC(2026, 5, 1, 19) })],
  supplies: [], deleted: [],
});

function fakeHA(lists) {
  const ha = { lists: {}, n: 0, calls: [], failAt: null, failMode: "before", failRead: false, writes: 0, subs: {} };
  for (const [n, eid] of Object.entries(ENT)) ha.lists[eid] = clone(lists[n] || []);
  ha.lists["todo.fish_notes"] = [];
  const push = (eid) => (ha.subs[eid] || []).forEach((cb) => cb({ items: clone(ha.lists[eid]) }));
  const apply = (s, d) => {
    const L = ha.lists[d.entity_id]; if (!L) throw new Error(`Entity ${d.entity_id} not found`);
    const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
    if (s === "add_item") L.push({ uid: `ha-${++ha.n}`, summary: d.item, status: "needs_action", description: d.description == null ? "" : d.description });
    else if (s === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
    else if (s === "remove_item") { for (const r of [].concat(d.item)) L.splice(find(r), 1); }
    else throw new Error(`todo.${s} unknown`);
    setTimeout(() => push(d.entity_id), 0);
  };
  ha.hass = {
    connection: {
      subscribeMessage: (cb, m) => { (ha.subs[m.entity_id] = ha.subs[m.entity_id] || []).push(cb); setTimeout(() => cb({ items: clone(ha.lists[m.entity_id] || []) }), 0); return Promise.resolve(() => {}); },
      sendMessagePromise: async (m) => {
        if (m.type === "call_service" && m.domain === "todo" && m.service === "get_items") {
          if (ha.failRead || ha.down) throw new Error("Connection lost");
          const eid = m.target.entity_id; return { response: { [eid]: { items: clone(ha.lists[eid] || []) } } };
        }
        throw new Error(`not in this fake: ${J(m).slice(0, 120)}`);
      },
    },
    callService: async (dom, s, d) => {
      if (dom !== "todo") throw new Error(`not in this fake: ${dom}.${s}`);
      ha.calls.push({ s, d }); ha.writes++;
      if (ha.down) throw new Error("Connection lost");
      const fail = ha.failAt != null && ha.writes >= ha.failAt && !ha.failedOnce;
      if (fail && ha.failMode === "down") { ha.down = true; throw new Error("Connection lost"); }
      if (fail && ha.failMode === "landed-then-down") { apply(s, d); ha.down = true; throw new Error("Connection lost"); }
      if (fail) { ha.failedOnce = true; if (ha.failMode === "before") throw new Error("Connection lost"); apply(s, d); throw new Error("Connection lost"); }
      apply(s, d); return {};
    },
    services: { todo: { add_item: {}, update_item: {}, remove_item: {}, get_items: {} } }, states: {}, user: { name: "Test" }, themes: { darkMode: false }, language: "en", locale: { language: "en" },
  };
  ha.view = () => Object.fromEntries(Object.entries(ENT).map(([n, eid]) => [n, clone(ha.lists[eid])]));
  return ha;
}

async function boot(kind, lists) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date; const shift = AT - RD.now(); let drift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift + drift); } static now() { return RD.now() + shift + drift; } };
  if (kind === "app") { w.ARC_DEVICE_DATES = true; w.SiphonPro = { active: true }; }
  const files = kind === "app" ? ["cards/shared.js", "cards/animal-room-cards.js"] : ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"];
  for (const f of files) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const h = { kind, w, toasts: [] };
  if (kind === "app") {
    const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
    const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
    const FishLogic = require(path.join(ROOT, "app/www/fishlogic.js"));
    const st = await new Store(memoryBackend({})).load();
    for (const n of Object.keys(ENT)) { st.lists[n] = clone(lists[n] || []); await st.saveList(n); }
    const logic = { ...FishLogic, runScript: (s, svc, d, o) => FishLogic.runScript(s, svc, d, { ...(o || {}), now: w.Date.now() }) };
    h.st = st; h.hass = LocalHass.createLocalHass(st, logic).hass;
    h.view = () => Object.fromEntries(Object.keys(ENT).map((n) => [n, clone(st.lists[n])]));
  } else {
    h.ha = fakeHA(lists); h.hass = h.ha.hass; h.view = h.ha.view;
  }
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ...(kind === "app" ? { pro_gate: true, free_tanks: 5 } : {}) });
  card.addEventListener("hass-notification", (e) => h.toasts.push(e.detail.message));
  w.document.body.appendChild(card); card.hass = h.hass;
  await tick(80);
  h.card = card; h.R = card.shadowRoot; h.$ = (id) => h.R.getElementById(id);
  return h;
}

// ---- comparing what was written ----
// ids are made fresh by each save, uids by each store: map both to their place, drop write stamps, keep sortKey order only.
function norm(view) {
  const out = {}; const idmap = new Map(); let n = 0;
  const idOf = (x) => { if (!idmap.has(x)) idmap.set(x, `#${++n}`); return idmap.get(x); };
  for (const name of Object.keys(ENT)) for (const it of view[name]) { const d = P(it.description || "{}"); if (d && d.id != null) idOf(String(d.id)); }
  const fix = (v, k) => {
    if (Array.isArray(v)) return v.map((x) => fix(x));
    if (v && typeof v === "object") { const o = {}; for (const kk of Object.keys(v).sort()) { if (kk === "source") { o[kk] = "<app|ha>"; continue; } if (["updated", "ts", "made", "at", "deleted"].includes(kk) && typeof v[kk] === "number") { o[kk] = "<time>"; continue; } o[kk] = fix(v[kk], kk); } return o; }
    if (typeof v === "string" && idmap.has(v)) return idmap.get(v);
    return v;
  };
  for (const name of Object.keys(ENT)) {
    const rows = view[name].map((it) => ({ summary: name === "deleted" ? String(it.summary).replace(/^(app|ha)-\d+/, "<app|ha>-<time>") : it.summary, status: it.status, d: fix(P(it.description || "{}")) }));
    if (name === "log") { const order = [...rows].sort((a, b) => (a.d.sortKey || 0) - (b.d.sortKey || 0)); order.forEach((r, i) => { r.d.sortKey = `rank${i}`; }); }
    out[name] = rows.sort((a, b) => String(a.d.id).localeCompare(String(b.d.id)));
  }
  return out;
}
function firstDiff(a, b, p = "") {
  if (J(a) === J(b)) return null;
  if (a && b && typeof a === "object" && typeof b === "object") {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDiff(a[k], b[k], `${p}.${k}`); if (d) return d; }
  }
  return `${p}: app ${J(a)} | dashboard ${J(b)}`;
}
const screen = (h) => [...h.R.querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).join(" || ");
const popup = (h) => (h.R.querySelector(".modal") ? h.R.querySelector(".modal").textContent.replace(/\s+/g, " ").trim() : "");

// ---- taps ----
const set = (h, id, v, ev = "input") => { const el = h.$(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id) => { const el = h.$(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const openTank = (h, name) => { if (h.$("ov")) click(h, "close"); const b = [...h.R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const closeAll = async (h) => { for (let i = 0; i < 3 && h.$("close"); i++) { h.$("close").click(); await tick(); } };
const logForm = async (h, tank, ev, fields, date) => { openTank(h, tank); await tick(); set(h, "ev", ev, "change"); await tick(); for (const [k, v] of Object.entries(fields)) {
    if (k === "f_what" && h.$("f_what_sel")) { const has = [...h.$("f_what_sel").options].some((o) => o.value === v); set(h, "f_what_sel", has ? v : "__other__", "change"); await tick(); if (has) continue; }
    set(h, k, v);
  }
  if (date) set(h, "fdate", date); click(h, "logbtn"); };
const editEntry = async (h, tank, match, fields) => {
  openTank(h, tank); await tick();
  const b = [...h.R.querySelectorAll("[data-editlog]")].find((e) => match.test((e.closest(".lrow, .logrow, li, div") || e).textContent)); if (!b) throw new Error("entry not found");
  b.click(); await tick(); for (const [k, v] of Object.entries(fields)) set(h, k, v); click(h, "lesave");
};
const delEntry = async (h, tank, match) => {
  openTank(h, tank); await tick();
  const row = (e) => (e.closest(".lrow, .logrow, li, div") || e).textContent;
  let b = [...h.R.querySelectorAll("[data-del]")].find((e) => match.test(row(e))); if (!b) throw new Error("delete button not found");
  b.click(); await tick(500);
  b = [...h.R.querySelectorAll("[data-del]")].find((e) => match.test(row(e))) || b; b.click();
};
const editTank = async (h, tank, fn) => { openTank(h, tank); await tick(); click(h, "editbtn"); await tick(); await fn(); click(h, "edsave"); };
const lsRow = (h, name) => [...h.R.querySelectorAll('.erow[data-row="ls"]')].find((r) => r.querySelector(".r-name") && r.querySelector(".r-name").value === name);

const STEPS = [
  ["Quick 💧 30% WC", async (h) => { openTank(h, "Main 40"); await tick(); h.R.querySelector('[data-wc="30"]').click(); }],
  ["Log Loss: Neon Tetra ×1", (h) => logForm(h, "Main 40", "loss", { f_what: "Neon Tetra", f_count: "1" })],
  ["Log Loss with no count (refusal)", (h) => logForm(h, "Main 40", "loss", { f_what: "Neon Tetra", f_count: "" })],
  ["Log Loss of 50 Corydoras (more than there are)", (h) => logForm(h, "Main 40", "loss", { f_what: "Corydoras", f_count: "50" })],
  ["Log Added: Cherry Shrimp ×5, $20", (h) => logForm(h, "Main 40", "added", { f_what: "Cherry Shrimp", f_count: "5", f_price: "20" })],
  ["Log Test: pH 7.2", async (h) => { openTank(h, "Main 40"); await tick(); set(h, "ev", "test", "change"); await tick(); const i = [...h.R.querySelectorAll("input")].find((x) => /ph/i.test(x.id)); i.value = "7.2"; i.dispatchEvent(new h.w.Event("input", { bubbles: true })); click(h, "logbtn"); }],
  ["Log Birth backdated 3 days: Corydoras ×4", (h) => logForm(h, "Main 40", "birth", { f_what: "Corydoras", f_count: "4" }, "2026-12-15")],
  ["Log Count: Neon Tetra = 7", (h) => logForm(h, "Main 40", "count", { f_what: "Neon Tetra", f_count: "7" })],
  ["Sale from the header: 2 Neon Tetra for $6", async (h) => { await closeAll(h); click(h, "saleopen"); await tick();
    const t = [...h.$("sfor").options].find((x) => /Main 40/.test(x.textContent)); set(h, "sfor", t.value, "change"); await tick();
    if (h.$("swhat_sel")) { const o = [...h.$("swhat_sel").options].find((x) => /Neon/.test(x.textContent)); set(h, "swhat_sel", o.value, "change"); await tick(); } else set(h, "swhat", "Neon Tetra");
    set(h, "sqty", "2"); set(h, "sprice", "6"); click(h, "ssave"); }],
  ["Purchase from the header: Filter Media $15.50", async (h) => { await closeAll(h); click(h, "buyopen"); await tick(); if (h.$("bwhat_sel")) { set(h, "bwhat_sel", "__other__", "change"); await tick(); } set(h, "bwhat", "Filter Media"); set(h, "bprice", "15.50"); click(h, "bsave"); }],
  ["Move 2 Corydoras to QT 10", async (h) => { openTank(h, "Main 40"); await tick(); click(h, "movebtn"); await tick();
    const d = [...h.$("mv_dest").options].find((x) => /QT 10/.test(x.textContent)); set(h, "mv_dest", d.value, "change"); await tick();
    const wt = [...h.$("mv_what").options].find((x) => /Corydoras/.test(x.textContent)); set(h, "mv_what", wt.value, "change"); await tick(); set(h, "mv_count", "2"); click(h, "mvsave"); }],
  ["Edit Entry: the Loss count 1 → 2", (h) => editEntry(h, "Main 40", /Loss/, { le_count: "2" })],
  ["Edit Tank: WC every 10 days, Corydoras count by hand 8 → 9", (h) => editTank(h, "Main 40", async () => { set(h, "ed_wcDays", "10"); const r = lsRow(h, "Corydoras"); r.querySelector(".r-count").value = "9"; r.querySelector(".r-count").dispatchEvent(new h.w.Event("input", { bubbles: true })); })],
  ["Delete the Birth entry (two taps)", (h) => delEntry(h, "Main 40", /Birth/)],
  ["Edit Tank: rename Main 40 → Main 40 Gal", (h) => editTank(h, "Main 40", async () => set(h, "ed_name", "Main 40 Gal"))],
  ["Log WC on the renamed tank", async (h) => { openTank(h, "Main 40 Gal"); await tick(); h.R.querySelector('[data-wc="20"]').click(); }],
  ["Edit Tank: rename to QT 10 (taken, refusal)", (h) => editTank(h, "Main 40 Gal", async () => set(h, "ed_name", "QT 10"))],
  ["Delete the Move-out entry (two taps)", (h) => delEntry(h, "Main 40 Gal", /Moved to/)],
  ["Archive QT 10 (two taps)", async (h) => { openTank(h, "QT 10"); await tick(); await tick(); click(h, "archbtn"); await tick(500); click(h, "archbtn"); }],
];

(async () => {
  console.log(`TZ=${process.env.TZ}, clock ${new Date(AT).toISOString()}`);
  // ---------- part 1: same taps, both ways ----------
  const app = await boot("app", SEED()), dash = await boot("dash", SEED());
  ok("start: both cards show the same tanks", screen(app) === screen(dash), `${screen(app)}\n        ${screen(dash)}`);
  for (const [name, fn] of STEPS) {
    const ta = app.toasts.length, td = dash.toasts.length;
    let ea = null, ed = null;
    try { await fn(app); } catch (e) { ea = e.message; }
    try { await fn(dash); } catch (e) { ed = e.message; }
    await tick(1600); // the dashboard waits up to ~1.2 s for Home Assistant's push before its toast
    const sa = app.toasts.slice(ta), sd = dash.toasts.slice(td);
    results.push(`INFO  ${name}\n        app toast:  ${J(sa)}${ea ? ` (tap error: ${ea})` : ""}\n        dash toast: ${J(sd)}${ed ? ` (tap error: ${ed})` : ""}`);
    ok(`${name}: same toast`, J(sa) === J(sd), `app ${J(sa)} | dashboard ${J(sd)}`);
    ok(`${name}: same lists written`, !firstDiff(norm(app.view()), norm(dash.view())), firstDiff(norm(app.view()), norm(dash.view())));
    ok(`${name}: same tiles`, screen(app) === screen(dash), `app:  ${screen(app)}\n        dash: ${screen(dash)}`);
    ok(`${name}: same popup`, popup(app) === popup(dash), (() => { const a = popup(app), b = popup(dash); let i = 0; while (i < a.length && a[i] === b[i]) i++; return `app …${a.slice(Math.max(0, i - 60), i + 80)}\n        dash …${b.slice(Math.max(0, i - 60), i + 80)}`; })());
    await closeAll(app); await closeAll(dash);
  }
  const fin = norm(app.view());
  results.push(`INFO  end state: ${fin.tanks.map((t) => `${t.summary} ${J((t.d.livestock || []).map((x) => [x.name, x.count]))}${t.d.archived ? " archived" : ""}`).join("; ")}; ${fin.log.length} log entries, ${fin.deleted.length} deletion markers`);

  // ---------- part 2: the dashboard's writes cut at every point of a save ----------
  const FL = dash.w.FishLogic;
  const cases = [
    ["fish_log", { tank: "t1", type: "loss", what: "Neon Tetra", count: 1 }],
    ["fish_log", { tank: "t1", type: "sale", what: "Neon Tetra", count: 2, price: 6 }],
    ["fish_move", { from: "t1", to: "t2", what: "Corydoras", count: 2 }],
    ["fish_tank_update", { tank: "t1", changes: { name: "Main 50", wcDays: 5 } }],
    ["fish_log_remove", { id: "l0" }],
  ];
  for (const [svc, data] of cases) {
    const base = SEED();
    // how many todo writes the save makes
    const probe = fakeHA(base); const lists0 = Object.fromEntries(Object.entries(ENT).map(([n, e]) => [n, probe.lists[e]]));
    const { ops } = FL.SCRIPTS[svc](lists0, data, { now: AT, tz: -420, source: "ha" });
    results.push(`INFO  ${svc} ${J(data)}: ${ops.length} writes (${ops.map((o) => `${o.op} ${o.list}`).join(", ")})`);
    for (const mode of ["before", "after"]) for (let k = 1; k <= ops.length; k++) {
      const h = await boot("dash", base); await tick(50);
      const before = norm(h.view());
      h.ha.failAt = k; h.ha.failMode = mode; h.ha.writes = 0;
      const res = await h.card._script(svc, data); await tick(80);
      const after = norm(h.view());
      const tag = `cut ${svc} at write ${k}/${ops.length} (${mode === "before" ? "refused" : "done, reply lost"})`;
      ok(`${tag}: lists as before`, !firstDiff(before, after), firstDiff(before, after));
      ok(`${tag}: says "Nothing changed."`, res && res.ok === false && /Nothing changed\.$/.test(res.error || ""), J(res));
    }
    // the read fails: nothing is written
    const h = await boot("dash", base); h.ha.failRead = true; h.ha.writes = 0;
    const res = await h.card._script(svc, data);
    ok(`${svc}: lists can't be read → no writes, "Nothing changed."`, h.ha.writes === 0 && res && res.ok === false && /Nothing changed\./.test(res.error), J(res));
  }
  // the connection drops for good at write k (Home Assistant restarts, Wi-Fi gone): reads and writes all fail from there
  for (const [svc, data] of [cases[0], cases[2]]) {
    const base = SEED(); const probe = fakeHA(base); const lists0 = Object.fromEntries(Object.entries(ENT).map(([n, e]) => [n, probe.lists[e]]));
    const n = FL.SCRIPTS[svc](lists0, data, { now: AT, tz: -420, source: "ha" }).ops.length;
    for (let k = 1; k <= n; k++) {
      const h = await boot("dash", base); await tick(50);
      const before = norm(h.view()); h.ha.failAt = k; h.ha.failMode = "down"; h.ha.writes = 0;
      const res = await h.card._script(svc, data); await tick(80);
      const changed = !!firstDiff(before, norm(h.view()));
      results.push(`INFO  connection gone from write ${k}/${n} of ${svc}: ${changed ? "part saved" : "nothing saved"}; says ${J(res.error)}`);
      ok(`connection gone from write ${k}/${n} of ${svc}: the message matches what happened`, changed ? /Part of it was saved/.test(res.error) : /Nothing changed/.test(res.error), `${changed ? "part saved" : "nothing saved"}, says ${J(res.error)}`);
    }
  }
  {
    const base = SEED(); const h = await boot("dash", base); await tick(50);
    const before = norm(h.view()); h.ha.failAt = 1; h.ha.failMode = "landed-then-down"; h.ha.writes = 0;
    const res = await h.card._script("fish_log", cases[0][1]); await tick(80);
    results.push(`INFO  first write lands, then the connection is gone (reply lost): ${firstDiff(before, norm(h.view())) ? "part saved" : "nothing saved"}; says ${J(res.error)}`);
  }
  // how long the dashboard's Edit Entry and Delete wait before the toast, when no count changes
  for (const kind of ["app", "dash"]) {
    const h = await boot(kind, SEED());
    await logForm(h, "Main 40", "loss", { f_what: "Neon Tetra", f_count: "1" }); await tick(400);
    await logForm(h, "Main 40", "count", { f_what: "Neon Tetra", f_count: "8" }); await tick(400); await closeAll(h);
    const t0 = Date.now(), n0 = h.toasts.length;
    await editEntry(h, "Main 40", /Loss/, { le_note: "edited" , le_count: "2" });
    while (h.toasts.length === n0 && Date.now() - t0 < 5000) await tick(10);
    results.push(`INFO  ${kind}: Edit Entry (Loss 1 → 2, a later Count keeps the number): toast after ${Date.now() - t0} ms: ${J(h.toasts.slice(n0))}`);
  }

  // what the person sees when a dashboard save is cut: the toast from the Log form
  {
    const h = await boot("dash", SEED()); h.ha.failAt = 2; h.ha.failMode = "after"; h.ha.writes = 0;
    await logForm(h, "Main 40", "loss", { f_what: "Neon Tetra", f_count: "1" }); await tick(700);
    results.push(`INFO  Log form, dashboard write cut (reply lost): toast ${J(h.toasts)}; Log form still open: ${!!h.$("logbtn")}`);
    ok(`Log form, cut save: a toast says it failed and that nothing changed`, h.toasts.some((t) => /Nothing changed/.test(t)), J(h.toasts));
  }
  // R1 re-check: the Log form when the connection is gone from the first write (the new 'It May Not Have Saved' wording)
  for (const [ev, vals] of [["loss", { f_what: "Neon Tetra", f_count: "1" }], ["birth", { f_what: "Neon Tetra", f_count: "2" }]]) {
    const h = await boot("dash", SEED()); h.ha.failAt = 1; h.ha.failMode = "down"; h.ha.writes = 0;
    await logForm(h, "Main 40", ev, vals || {});
    await tick(900);
    results.push(`INFO  R1: Log form (${ev}), connection gone from write 1: toast ${J(h.toasts)}`);
    ok(`R1: Log form, connection gone from write 1: the toast says "Not Saved" once`, h.toasts.length && h.toasts.every((t) => (t.match(/Not Saved/g) || []).length <= 1), J(h.toasts));
  }

  console.log(results.join("\n"));
  console.log(`\n${results.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
