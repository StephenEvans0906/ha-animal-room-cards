// E5 world: the simulated keeper's own record (what the counts must be, which line each bin is), checks after every day,
// timings and the findings list. A persona drives the app through lib.js and tells the world what it did.
const L = require("./lib.js");
const fs = require("fs"), path = require("path");
const OUT = process.env.OUT || path.join(__dirname, "..", "out");
function rng(seed) { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const iso = (d) => d.toISOString().slice(0, 10);
const addD = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
class World {
  constructor(name, { start = "2027-01-01", pro = true, seed = 1 } = {}) { this.name = name; this.start = start; this.pro = pro; this.r = rng(seed); this.model = new Map(); this.find = []; this.notes = []; this.times = {}; this.day = 0; this.date = start; this.files = {}; this.a = null; this.ls = null; this.gaveUp = []; this.confused = []; this.log = []; }
  rand() { return this.r(); } chance(p) { return this.r() < p; } pick(arr) { return arr[Math.floor(this.r() * arr.length)]; } int(lo, hi) { return lo + Math.floor(this.r() * (hi - lo + 1)); }
  async act(label, fn) { try { return await fn(); } catch (e) { this.say(`STEP FAILED ${label}: ${e.message}`); (this.stepFails = this.stepFails || []).push(`D${this.day} ${label}: ${e.message}`); try { await L.closeAll(this.a); } catch (e2) {} return null; } }
  screen(label) { this.say(`SCREEN ${label}: ${L.vis(this.a).slice(0, 1500)} || SHEET: ${this.a.sheet().slice(0, 600)}`); }
  say(m) { this.log.push(`D${this.day} ${this.date}: ${m}`); }
  finding(label, title, detail) { const key = `${label}|${title}`; const f = this.find.find((x) => x.key === key); if (f) { f.n++; if (f.days.length < 6) f.days.push(this.day); return; } this.find.push({ key, label, title, detail, n: 1, days: [this.day], first: this.date }); this.say(`FINDING ${label}: ${title} :: ${String(detail).slice(0, 400)}`); }
  confuse(m) { if (!this.confused.includes(m)) { this.confused.push(m); this.say("CONFUSED: " + m); } }
  giveUp(m) { this.gaveUp.push(`D${this.day}: ${m}`); this.say("WOULD GIVE UP: " + m); }
  async time(k, fn) { const t = Date.now(); try { return await fn(); } finally { const ms = Date.now() - t; (this.times[k] = this.times[k] || []).push([this.day, ms]); } }
  // the phone opened on a day (cold start, files kept), at an hour
  async openDay(day, hour = "19:30") { this.day = day; this.date = addD(this.start, day); const ls = this.a ? Object.fromEntries(Object.entries(this.a.w.localStorage).filter(([k]) => typeof k === "string")) : this.ls; const lsNow = this.lsOf(); if (this.a) { try { this.a.w.close(); } catch (e) {} } this.a = await this.time("boot", () => L.boot({ files: this.files, now: `${this.date}T${hour}:00`, pro: this.pro, ls: lsNow })); this.a.errs.length = 0; return this.a; }
  lsOf() { if (!this.a) return this.ls; const o = {}; const s = this.a.w.localStorage; for (let i = 0; i < s.length; i++) { const k = s.key(i); o[k] = s.getItem(k); } if (!this.pro) o["isopod/previewFree"] = "1"; else delete o["isopod/previewFree"]; return o; }
  // how long the app itself takes to draw each tab and one colony (the click is synchronous: render + bind), in ms
  async renderMs(colony) {
    const a = this.a, out = {};
    for (const t of ["colonies", "today", "log", "money", "more"]) { await L.closeAll(a); const el = a.$(`.iso-nav [data-tab="${t}"]`); const t0 = performance.now(); el.click(); out[t] = Math.round(performance.now() - t0); await L.tick(30); }
    if (colony) { await L.closeAll(a); await a.tab("colonies"); const el = a.$$("[data-open]").find((x) => x.dataset.open === colony); if (el) { const t0 = performance.now(); el.click(); out.colony = Math.round(performance.now() - t0); await L.tick(30); } }
    await L.closeAll(a);
    for (const [k, v] of Object.entries(out)) (this.times["draw:" + k] = this.times["draw:" + k] || []).push([this.day, v]);
    return out;
  }
  // the keeper's own book
  addBin(name, line, count, extra = {}) { this.model.set(name, { line, count: count === "" || count == null ? null : +count, ...extra }); }
  adj(name, d) { const m = this.model.get(name); if (m && m.count != null) m.count += d; }
  setCount(name, n) { const m = this.model.get(name); if (m) m.count = n; }
  appCount(name) { const b = this.a.bins().find((x) => x.name === name); if (!b) return undefined; const c = this.a.w.IsopodLogic.binCount(b.d); return c.n; }
  // after every day: every count, lines never mixed, no script errors
  checkDay() {
    const a = this.a, bins = a.bins(), LG = a.w.IsopodLogic;
    for (const [name, m] of this.model) {
      if (m.gone) continue;
      const b = bins.find((x) => x.name === name);
      if (!b) { this.finding("DATA", `A colony the keeper has is missing from the app`, `${name}`); continue; }
      if (m.count != null) { const n = LG.binCount(b.d).n; if (n !== m.count) { this.finding("DATA", `Count differs from what the keeper logged`, `${name}: app ${n} (stored ${JSON.stringify(b.d.count)}), keeper's book ${m.count}`); m.count = n; } }
    }
    const li = a.w.IsoApp.lineIssues(a.lists().tanks, a.lists().log);
    for (const x of li) this.finding("DATA", "The app's own line check finds a mixed line", JSON.stringify(x));
    // my own: every split pair and every counted purchase stays within one line of the keeper's book
    const ev = a.logs().map((x) => x.d).filter((d) => d.type === "event");
    const halves = new Map(); for (const e of ev) if (e.pair && (e.event === "Split" || e.event === "Split In")) halves.set(`${e.pair}|${e.event}`, e.species);
    for (const [k, from] of halves) { if (!k.endsWith("|Split")) continue; const to = halves.get(k.replace(/\|Split$/, "|Split In")); const mf = this.model.get(from), mt = this.model.get(to); if (mf && mt && !mt.mixed && mf.line !== mt.line) this.finding("DATA", "Animals of one line went into another line's bin (split)", `${from} (${mf.line}) → ${to} (${mt.line})`); }
    for (const e of ev) if ((e.event === "Bought" && e.fx && e.fx.count != null) || e.event === "Arrived") { const mt = this.model.get(e.species); if (mt && e.whatLine && mt.line !== e.whatLine) this.finding("DATA", "A purchase of another line was counted into a bin", `${e.what} → ${e.species}`); }
    for (const e of a.errs) this.finding("BROKEN", "Script error on screen", e);
    a.errs.length = 0;
  }
  save() {
    fs.mkdirSync(OUT, { recursive: true });
    const tsum = Object.fromEntries(Object.entries(this.times).map(([k, v]) => { const ms = v.map((x) => x[1]).sort((p, q) => p - q); const first = v.slice(0, Math.max(1, Math.floor(v.length / 10))).map((x) => x[1]); const last = v.slice(-Math.max(1, Math.floor(v.length / 10))).map((x) => x[1]); const avg = (z) => Math.round(z.reduce((p, q) => p + q, 0) / z.length); return [k, { n: v.length, p50: ms[Math.floor(ms.length / 2)], max: ms[ms.length - 1], maxDay: v.reduce((p, q) => (q[1] > p[1] ? q : p))[0], firstTenth: avg(first), lastTenth: avg(last) }]; }));
    const a = this.a, sum = a ? { bins: a.bins().length, live: a.bins().filter((b) => !b.d.archived).length, log: a.lists().log.length, filesKB: Math.round(Object.values(this.files).reduce((p, q) => p + String(q).length, 0) / 1024), perFileKB: Object.fromEntries(Object.entries(this.files).map(([k, v]) => [k, Math.round(String(v).length / 102.4) / 10])) } : {};
    const o = { stepFails: this.stepFails || [], persona: this.name, days: this.day, end: this.date, summary: sum, findings: this.find.map(({ key, ...f }) => f), confused: this.confused, gaveUp: this.gaveUp, notes: this.notes, timings: tsum };
    fs.writeFileSync(path.join(OUT, `${this.name}.json`), JSON.stringify(o, null, 1));
    fs.writeFileSync(path.join(OUT, `${this.name}.log`), this.log.join("\n"));
    return o;
  }
}
module.exports = { World, rng, addD, iso, L };
