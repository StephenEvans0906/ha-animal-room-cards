// E4: a simulated keeper's phone for Corkbark, day by day, in jsdom. Built on lib.js (R12 part C's boot, which loads the
// shared kit as the real app does). One phone = one localStorage; reopen() is a cold start from the same storage (the
// app swiped away and opened again), so every day can start the way a real phone does.
//   const K = await keeper("name", { start: "2026-01-05", hour: 8, build, pro, setup })
// Every tap goes through tap(): the real button on screen when there is one (sheet first), else a synthetic tap that is
// noted (a persona that needs a synthetic tap found something it couldn't reach). Timings are kept per label.
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { sleep } = L;
const OUT = path.join(__dirname, "..", "out");
const DAY = 86400000;
const addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const at = (d, h = 8, m = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`);
const hr = () => Number(process.hrtime.bigint() / 1000n) / 1000; // ms
async function keeper(name, opts = {}) {
  let date = opts.start || "2026-01-05", hour = opts.hour || 8;
  const lines = [], fails = [], how = [], times = {}, gaveUp = [], confusing = [], errorsSeen = [];
  let T = null, store = opts.store || {};
  const bootOpts = () => ({ store, now: at(date, hour), build: opts.build || null, setup: opts.setup || null, guide: opts.guide, quota: opts.quota });
  const time = (label, ms) => { (times[label] = times[label] || []).push(ms); };
  const dump = () => { const o = {}; const ls = T.w.localStorage; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); o[k] = ls.getItem(k); } return o; };
  async function open() {
    const t0 = hr(); T = await L.boot(bootOpts()); await sleep(20); time("cold start", hr() - t0);
    T.errors.forEach((e) => errorsSeen.push(`[${date}] start: ${e}`)); T.errors.length = 0;
    return T;
  }
  async function reopen(extraStore) { store = dump(); if (extraStore) Object.assign(store, extraStore); T.w.close(); return open(); }
  await open();
  const K = {
    get T() { return T; }, get R() { return T.R; }, get w() { return T.w; }, get date() { return date; }, get hour() { return hour; },
    lines, fails, how, times, gaveUp, confusing, errorsSeen, addDays, at, dump, reopen, open,
    get store() { return store; }, set store(s) { store = s; },
  };
  K.check = (label, ok, detail = "") => { const l = `${ok ? "ok  " : "FAIL"} [${date}] ${label}${detail ? " :: " + String(detail).slice(0, 400) : ""}`; lines.push(l); if (!ok) fails.push(l); return ok; };
  K.note = (s) => lines.push(`     [${date}] ${s}`);
  K.giveUp = (s) => { gaveUp.push(`[${date}] ${s}`); lines.push(`GIVEUP [${date}] ${s}`); };
  K.confused = (s) => { confusing.push(`[${date}] ${s}`); lines.push(`CONFUSE [${date}] ${s}`); };
  // the clock: a new day (the app stays open: the 60 s timer redraws on a new day) or a cold start (cold: true)
  K.day = async (n = 1, h = 8, cold = false) => {
    date = addDays(date, n); hour = h; T.setNow(at(date, h));
    if (cold) await reopen(); else { const t0 = hr(); T.R.refresh(); T.R.render(); time("day change redraw", hr() - t0); }
    K.collect();
  };
  K.setHour = (h, m = 0) => { hour = h; T.setNow(at(date, h, m)); };
  K.collect = () => { if (T.errors.length) { T.errors.forEach((e) => errorsSeen.push(`[${date}] ${e}`)); T.errors.length = 0; } };
  const sel = (a, data = {}) => `[data-act="${a}"]` + Object.entries(data).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${String(v).replace(/"/g, '\\"')}"]`).join("");
  K.sel = sel;
  K.find = (a, data = {}) => { const s = sel(a, data); const d = T.w.document; return d.querySelector("#sheethost " + s) || d.querySelector("#app " + s) || d.querySelector(s); };
  // tap: label for timings; returns true when it was a real button
  K.tap = async (a, data = {}, label = a, ms = 25) => {
    const el = K.find(a, data);
    const t0 = hr();
    let real = true;
    if (el && !el.disabled) el.click();
    else { real = false; how.push(`[${name} ${date}] ${sel(a, data)}: ${el ? "DISABLED" : "NOT ON SCREEN"} (synthetic tap)`); const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a; Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; }); (T.w.document.getElementById("app") || T.w.document.body).appendChild(b); b.click(); b.remove(); }
    time(label, hr() - t0);
    await sleep(ms); K.collect();
    return real;
  };
  K.click = async (el, label = "click", ms = 25) => { const t0 = hr(); el.click(); time(label, hr() - t0); await sleep(ms); K.collect(); };
  K.fill = (id, v) => { const el = T.w.document.getElementById(id); if (!el) { how.push(`[${name} ${date}] #${id}: NO FIELD`); return false; } if (el.type === "checkbox") el.checked = !!v; else el.value = v; el.dispatchEvent(new T.w.Event("input", { bubbles: true })); el.dispatchEvent(new T.w.Event("change", { bubbles: true })); return true; };
  K.has = (id) => !!T.w.document.getElementById(id);
  K.save = async (label = "save") => { const t0 = hr(); const b = T.w.document.querySelector('#sheethost [data-act="save"]'); if (!b) { how.push(`[${name} ${date}] save: NO SAVE BUTTON (${label})`); return false; } b.click(); time(label, hr() - t0); await sleep(40); K.collect(); return true; };
  K.sheetOpen = () => !!T.w.document.querySelector('#sheethost [data-act="save"]') || !!(T.w.document.getElementById("sheethost") || { children: [] }).children.length;
  K.sherr = () => L.sherr(T);
  K.close = async () => { const b = T.w.document.querySelector('#sheethost [data-act="close"]'); if (b) { b.click(); await sleep(30); } };
  K.toast = () => T.toast();
  K.lastToasts = (n = 3) => T.toasts.slice(-n).join(" ⟫ ");
  K.undo = async () => { const b = T.w.document.getElementById("toastact"); if (b && !b.classList.contains("hidden")) { const t0 = hr(); b.click(); time("undo", hr() - t0); await sleep(60); K.collect(); return true; } return false; };
  K.text = (s) => T.text(s); K.sheet = () => T.sheet();
  K.tab = async (t) => K.tap("tab", { t }, "tab:" + t);
  K.more = async (k) => { await K.tab("more"); return K.tap("more:" + k, {}, "more:" + k); };
  K.openAnimal = async (id) => { await K.tab("animals"); return K.tap("animal", { id }, "open animal"); };
  K.model = () => T.R.model;
  K.A = (id) => T.R.model.byId[id];
  K.recs = () => T.recs(); K.active = () => T.active();
  K.logsOf = (id, type) => (T.R.model.byId[id] ? T.R.model.byId[id].logs : []).filter((l) => !type || l.d.type === type);
  K.allLogs = () => T.R.db.lists.log.map((it) => ({ uid: it.uid, s: it.summary, d: JSON.parse(it.description) }));
  K.fz = () => Object.fromEntries(T.R.model.freezer.map((f) => [f.name, f.count]));
  // render timing of a whole screen
  K.timeRender = (label) => { const t0 = hr(); T.R.render(); const ms = hr() - t0; time("render " + label, ms); return ms; };
  // add an animal through the real Add sheet; fields: {a_species, a_feed, ...}; picks: {pickt, pickst, picks, pickf}
  K.addAnimal = async (nm, fields = {}, picks = {}) => {
    await K.tab("animals");
    await K.tap("addanimal", {}, "open add");
    if (!K.has("a_name")) return { ok: false, sheet: K.sheet().slice(0, 200) };
    K.fill("a_name", nm);
    for (const [k, v] of Object.entries(fields)) { if (k === "a_fzname") { const s = T.w.document.getElementById("a_fz"); const o = s && [...s.options].find((x) => x.textContent.includes(v)); if (o) s.value = o.value; continue; } K.fill(k, v); }
    for (const [k, v] of Object.entries(picks)) await K.tap(k, { v }, "pick");
    await sleep(30);
    const t0 = hr(); await K.save("add animal"); time("add animal (save)", hr() - t0);
    const t = K.toast();
    return { ok: /Added/.test(t), toast: t, err: K.sherr() };
  };
  K.idOf = (nm) => { const a = T.R.model.animals.find((x) => x.name === nm); return a ? a.id : null; };
  // the Log sheet for an animal: kind feed|refuse|shed|weight|care|reading|med|vet|pair|clutch|note
  K.logSheet = async (id, kind, fields = {}, picks = {}) => {
    await K.openAnimal(id);
    const ok = await K.tap("log", { id }, "open log");
    if (kind && K.find("pickk", { v: kind })) await K.tap("pickk", { v: kind }, "pick kind");
    else if (kind) { const cur = T.w.document.querySelector('#sheethost [data-act="pickk"][aria-pressed="true"]'); if (!cur || cur.dataset.v !== kind) return { ok: false, err: `no ${kind} kind in the Log sheet (${[...T.w.document.querySelectorAll('#sheethost [data-act="pickk"]')].map((b) => b.dataset.v).join(",")})` }; }
    for (const [k, v] of Object.entries(picks)) await K.tap(k, { v }, "pick");
    for (const [k, v] of Object.entries(fields)) K.fill(k, v);
    await K.save("log " + kind);
    return { ok: !K.sheetOpen() || !/save/.test(String(T.w.document.querySelector('#sheethost [data-act="save"]') ? "save" : "")), toast: K.toast(), err: K.sherr() };
  };
  K.finish = (extra = "") => {
    K.collect();
    const st = Object.entries(times).map(([k, v]) => { const s = v.slice().sort((a, b) => a - b); const p = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]; return `${k.padEnd(28)} n=${String(v.length).padStart(5)} median=${p(0.5).toFixed(1)}ms p95=${p(0.95).toFixed(1)}ms max=${s[s.length - 1].toFixed(1)}ms`; });
    const howU = [...new Set(how.map((h) => h.replace(/^\[\S+ \S+\] /, "")))];
    const body = [`# ${name}`, ...lines, "", `## Gave up (${gaveUp.length})`, ...gaveUp, "", `## Confusing (${confusing.length})`, ...confusing, "", `## Thrown errors (${errorsSeen.length})`, ...errorsSeen.slice(0, 40), "", `## Synthetic taps / missing fields (${how.length}, ${howU.length} distinct)`, ...howU.slice(0, 60), "", "## Timings", ...st, "", extra, `${fails.length} FAIL / ${lines.filter((l) => /^(ok|FAIL)/.test(l)).length} checks`].join("\n");
    fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + ".txt"), body.length > 900000 ? body.slice(0, 900000) + "\n…cut" : body);
    console.log(body.split("\n").filter((l) => /^(FAIL|GIVEUP|CONFUSE|#)/.test(l) || /checks$/.test(l)).join("\n"));
    console.log(st.join("\n"));
  };
  return K;
}
module.exports = { keeper, addDays, at, DAY, sleep, L };
