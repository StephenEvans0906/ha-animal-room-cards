// Z2 data-loss fuzzer: seeded, replayable random user actions on the real Siphon app (app shell in jsdom, local mode).
// Every action goes through the screen (taps and typing) where the app has a screen for it; after every step the
// invariants below are checked against what is saved on the phone (the fake Filesystem) and what the card shows.
//
//   REPO=<checkout> node fuzz.js run <seed> <steps>          one session, stops at the first failure, prints the trace
//   REPO=<checkout> node fuzz.js batch <firstSeed> <sessions> <steps>   many sessions, one line per session + summary
//   REPO=<checkout> node fuzz.js replay <trace.json>        replay a saved trace (as `run` saves on failure)
//   REPO=<checkout> node fuzz.js shrink <trace.json>        shrink a failing trace to the shortest one failing the same way
//
// A trace is the list of steps [{a: action, s: seed}]: each action draws its own choices from its own seed, read against
// the state at that point, so steps can be dropped (shrinking) and the rest still replays the same way.
const fs = require("fs");
const path = require("path");
const L = require("./lib.js");
const { tick, J, P } = L;
// jsdom fires no "unhandledrejection" in the page: a rejected promise in the app reaches Node; it is recorded as an error
let CURRENT = null;
process.on("unhandledRejection", (e) => { const m = `unhandled rejection: ${(e && (e.stack || e.message)) || e}`.slice(0, 600); if (CURRENT && CURRENT.h) CURRENT.h.errors.push(m); else console.error(m); });
const OUT = process.env.OUT || path.join(__dirname, "..", "out");
// ZR2 part A: Undo of a Purchase may change supplies (seed 18003). A refused backup of an empty phone ("has nothing in it … Nothing changed.") is accepted whatever the phone holds (seed 15000), and the step then expects nothing changed.
// ZR part A (Z2's copy is fuzz.z2.js): K1-K5 are fixed on 3d9f91f, so their skip rules are off unless KNOWN=1:
// a recurrence is a failure again.
const KNOWN_ON = process.env.KNOWN === "1";

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const DAY = 86400000;
const LIVE = ["added", "birth", "loss", "sale", "count"];
const NAMES = ["Neon", "Neon Tetra", "Guppy", "Cherry Shrimp", "Otocinclus", "Nerite Snail", "Betta", "Amano", "Corydoras", "Guppies", "neon", "Blue Dream Neocaridina", "Pleco", "Ramshorn"];
const TANKS = ["Planted 20", "Shrimp 10", "Betta 5", "QT", "Rack A", "Rack B", "Tank 90g", "planted 20", "Grow Out", "Display"];
const PLANTS = ["Rotala", "Java Fern", "Monte Carlo", "Salvinia", "Java Moss", "Anubias", "rotala"];
const SUPPLIES = ["Prime", "Easy Green", "Filter Floss", "Pellets", "Root Tabs"];

// ---------------------------------------------------------------- the session
class Session {
  constructor(seed, opts = {}) {
    this.seed = seed; this.opts = opts;
    this.env = { files: {}, idb: L.fakeIndexedDB(), now: Date.UTC(2026, 4, 1, 16, 0, 0) + (seed % 1000) * 60000, pro: true };
    this.trace = []; this.fail = null; this.stats = {}; this.notes = [];
    this.exports = []; // backups exported through the screen: {text, lists}
    this.textRids = new Set(); this.blankRids = new Set(); this.taintRid = new Set(); this.taintTank = new Set(); // rows the fuzzer gave a text count ("lots"): only checked for sanity
    this.photoN = 0;
  }
  async start() { this.h = await L.boot(this.env); this.hook(); this.lastSnap = this.snap(); this.errN = 0; this.netN = this.h.net.length; }
  hook() {
    if (!process.env.FUZZ_DEBUG) return;
    const c = this.h.card(), S = this;
    const o = c._script.bind(c); c._script = async (sv, d) => { const r = await o(sv, d); console.log(`      [script ${sv}] ${J(d).slice(0, 600)} → ${J(r).slice(0, 300)}`); return r; };
    const hs = c._hass, oc = hs.callService.bind(hs); hs.callService = async (...a) => { console.log(`      [callService ${a[1]}] ${J(a[2]).slice(0, 400)}`); return oc(...a); };
  }
  // ---------- what the phone has saved
  snap() {
    const out = {};
    for (const n of ["tanks", "log", "supplies", "deleted"]) {
      let arr = [];
      try { arr = P(this.env.files[`fishroom/${n}.json`] || "[]"); } catch (e) { arr = [{ broken: String(e) }]; }
      out[n] = arr;
      out[n + "ById"] = new Map(arr.map((x) => { let d = {}; try { d = P(x.description || "{}"); } catch (e) { d = { _bad: x.description }; } return [String(d.id != null ? d.id : `uid:${x.uid}`), { it: x, d }]; }));
    }
    return out;
  }
  // ---------- screen helpers
  get R() { return this.h.R(); }
  q(sel) { return this.R.querySelector(sel); }
  qa(sel) { return [...this.R.querySelectorAll(sel)]; }
  domSig() { const a = this.R.innerHTML, d = this.h.w.document.body.innerHTML; return `${a.length}:${hash(a)}:${d.length}:${hash(d)}`; }
  async settle() {
    let last = "", same = 0;
    for (let i = 0; i < 80; i++) {
      await tick(i < 3 ? 0 : 4);
      const c = this.h.card(), busy = c && c._state && c._state.busy;
      const s = `${this.fileSig()}|${busy}`;
      if (s === last && !busy) { if (++same >= 3) return; } else same = 0;
      last = s;
    }
  }
  fileSig() { let n = 0, s = 0; for (const [k, v] of Object.entries(this.env.files)) { n++; s = (s * 31 + String(v).length + k.length) | 0; } return `${n}:${s}`; }
  // a user tap: must show a toast, open/close/change something on screen, or the step records it as silent
  async tap(el, label, { quiet = false } = {}) {
    if (!el) throw new Skip(`no ${label}`);
    const t0 = this.h.toasts.length, d0 = this.domSig();
    this.env.now += 700; // a person's taps are at least this far apart (no double-tap guards hit)
    el.click();
    await this.settle();
    const ok = this.h.toasts.length > t0 || this.domSig() !== d0;
    if (!ok && !quiet) this.silent.push(label);
    return this.h.toasts.slice(t0);
  }
  fill(el, v, label) {
    if (!el) throw new Skip(`no field ${label}`);
    el.value = v; el.dispatchEvent(new this.h.w.Event("input", { bubbles: true })); el.dispatchEvent(new this.h.w.Event("change", { bubbles: true }));
  }
  pickOpt(sel, val) { if (!sel) throw new Skip("no select"); sel.value = val; sel.dispatchEvent(new this.h.w.Event("change", { bubbles: true })); }
  lastToast() { return this.h.toasts[this.h.toasts.length - 1] || ""; }
  async home() {
    // D2: the app layout. Close the photo viewer, the import sheet, Away Dates, a ⋮ menu, the Log sheet and any popup
    // (twice when it guards typed text), and go to the bottom bar's Tanks
    const doc = this.h.w.document;
    for (let i = 0; i < 10; i++) {
      const pv = this.R.querySelector('#phv [data-pv="close"]'); if (pv) { await this.tap(pv, "photo close", { quiet: true }); continue; }
      const SI = this.h.w.SiphonSheetImport; if (SI && SI.isOpen()) { SI.back(); await this.settle(); continue; }
      const aw = doc.querySelector("#awayov [data-awclose]"); if (aw) { this.env.now += 600; await this.tap(aw, "away close", { quiet: true }); continue; }
      const ps = this.h.$a("prosheet"); if (ps && !ps.classList.contains("hidden")) { const pc = this.h.$a("proclose") || ps.querySelector("button"); if (pc) { await this.tap(pc, "pro close", { quiet: true }); continue; } }
      const mc = this.R.getElementById("menuclose"); if (mc) { await this.tap(mc, "menu close", { quiet: true }); continue; }
      const sc = this.R.getElementById("sheetclose"); if (sc) { await this.tap(sc, "sheet close", { quiet: true }); continue; }
      const x = this.R.getElementById("close"); if (x && this.R.getElementById("ov")) { this.env.now += 600; await this.tap(x, "close", { quiet: true }); continue; }
      break;
    }
    const c = this.h.card();
    if (c && c._state && ((c._state.appTab || "tanks") !== "tanks" || c._state.modal)) { const nb = this.h.$a("nav_tanks"); if (nb) await this.tap(nb, "nav tanks", { quiet: true }); }
    const dv = this.h.$a("dataview"); if (dv && !dv.classList.contains("hidden")) { const nb = this.h.$a("nav_tanks"); if (nb) await this.tap(nb, "nav tanks", { quiet: true }); }
    // (R5) back to every tank: a Supplies (or group) chip picked in the Tanks filter row hides the tanks
    { const all = this.R.querySelector('[data-appgroup="all"]'); if (all && all.getAttribute("aria-pressed") !== "true") await this.tap(all, "all chip", { quiet: true }); }
  }
  tiles() { return this.qa("[data-open]").filter((b) => !b.closest(".modal")); }
  card() { return this.h.card(); }
  tankRecs() { return this.lastSnap.tanks.map((x) => ({ uid: x.uid, summary: x.summary, ...P(x.description) })); }
  liveTanks() { return this.tankRecs().filter((t) => !t.archived && !t.planned); }
  async openTank(r, filt = (t) => !t.archived) {
    await this.home();
    const ts = this.tankRecs().filter(filt);
    if (!ts.length) { if (this.inFallback) throw new Skip("no tank"); this.inFallback = true; try { await A.addTank(this, r); } finally { this.inFallback = false; } throw new Skip("no tank (added one)"); }
    const t = ts[Math.floor(r() * ts.length)];
    let b = this.tiles().find((x) => x.dataset.open === t.uid);
    if (!b) { // archived ones are listed lower down, also as [data-open]
      b = this.qa("[data-open]").find((x) => x.dataset.open === t.uid);
    }
    if (!b) throw new Skip(`tank ${t.name} not on screen`);
    await this.tap(b, `open ${t.name}`);
    if (!this.R.getElementById("ov")) throw new Skip("tank popup didn't open");
    return t;
  }
}
class Skip extends Error {}
const hash = (s) => { let x = 0; for (let i = 0; i < s.length; i += 7) x = (x * 33 + s.charCodeAt(i)) | 0; return x; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const chance = (r, p) => r() < p;
const dateBack = (S, n) => { const d = new Date(S.env.now - n * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const countText = (r) => (chance(r, 0.06) ? pick(r, ["abc", "-3", "2.5", "1e3", " 7 ", "100001", "0"]) : String(Math.floor(r() * (chance(r, 0.2) ? 40 : 12))));
const nameText = (r, pool = NAMES) => (chance(r, 0.04) ? pick(r, ["  Neon  ", "Neon\u200b", "🐟", "O'Brien \"Fish\"", "<b>x</b>", "a,b", "Ünïcødé Ψ", "x".repeat(80)]) : pick(r, pool));

// ---------------------------------------------------------------- actions
// each: async (S, r) => void. S.intent is filled with what the action may change, for the data-loss check.
const A = {};
A.addTank = async (S, r) => {
  await S.home();
  const live = S.tankRecs().filter((t) => !t.archived).length;
  if (live >= 7) throw new Skip("enough tanks");
  const b = S.R.getElementById("firsttank") || S.R.getElementById("addtankbtn");
  await S.tap(b, "add tank");
  if (!S.R.getElementById("ed_name")) throw new Skip("no add form (limit?)");
  S.fill(S.R.getElementById("ed_name"), nameText(r, TANKS) + (chance(r, 0.5) ? ` ${Math.floor(r() * 99)}` : ""), "name");
  if (chance(r, 0.3)) S.pickOpt(S.R.getElementById("ed_group"), pick(r, ["Fish", "Shrimp", "Invert", "Other"]));
  if (chance(r, 0.5)) S.fill(S.R.getElementById("ed_wcDays"), pick(r, ["7", "14", "", "0", "x", "7", "10"]), "wc");
  if (chance(r, 0.25)) { const q = S.R.getElementById("ed_quarantine"); if (q) { q.checked = true; q.dispatchEvent(new S.h.w.Event("change", { bubbles: true })); S.fill(S.R.getElementById("ed_qDays"), pick(r, ["", "14", "3"]), "qdays"); } }
  const n = Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    await S.tap(S.q('[data-addrow="ls"]'), "add livestock row");
    const row = S.qa("#rows_ls .erow").pop();
    S.fill(row.querySelector(".r-name"), nameText(r), "row name");
    S.fill(row.querySelector(".r-count"), chance(r, 0.15) ? "" : chance(r, 0.5) ? countText(r) : String(Math.floor(r() * 30)), "row count");
    if (chance(r, 0.3)) S.fill(row.querySelector(".r-paid"), pick(r, ["10", "4.99", "x", "", "25", "3"]), "paid");
  }
  if (chance(r, 0.25)) { await S.tap(S.q('[data-addrow="gear"]'), "add equipment"); const row = S.qa("#rows_gear .erow").pop(); S.fill(row.querySelector(".r-name"), pick(r, ["FX4", "Sponge Filter", "fx4"]), "gear name"); }
  if (chance(r, 0.25)) { await S.tap(S.q('[data-addrow="dose"]'), "add dose"); const row = S.qa("#rows_dose .erow").pop(); S.fill(row.querySelector(".r-name"), pick(r, ["Easy Green", "Prime"]), "dose name"); S.fill(row.querySelector(".r-amt"), pick(r, ["2", ""]), "amt"); }
  for (let i = 0, n = chance(r, 0.5) ? 1 + Math.floor(r() * 3) : 0; i < n; i++) await addPlant(S, r);
  S.intent = { tanks: "new", newLog: true };
  await S.tap(S.R.getElementById("edsave"), "save tank");
  await dym(S, r);
};
async function addPlant(S, r) {
  const b = S.R.getElementById("pl_add"); if (!b) return;
  await S.tap(b, "add plant");
  S.fill(S.R.getElementById("pl_name"), nameText(r, PLANTS), "plant name");
  for (const c of ["fl", "fc", "fr", "ml", "mc", "mr", "bl", "bc", "br"]) if (chance(r, 0.25)) await S.tap(S.q(`[data-plcell="${c}"]`), "plant cell");
  if (chance(r, 0.3)) await S.tap(S.q(`[data-pltag="${pick(r, ["wood", "rock", "floating", "emersed"])}"]`), "plant tag");
  await S.tap(S.R.getElementById("pl_done"), "plant done");
}
// "Did You Mean …?" after a typed name: yes or no
async function dym(S, r) {
  const y = S.R.getElementById("dym_yes"), n = S.R.getElementById("dym_no");
  if (!y && !n) return;
  await S.tap(chance(r, 0.5) && y ? y : n || y, "did you mean");
  await dym(S, r);
}
// the Log form on a tank: livestock entries
A.logLivestock = async (S, r) => {
  const t = await S.openTank(r, (x) => !x.archived);
  const ev = pick(r, ["loss", "sale", "added", "birth", "count", "added", "count", "loss"]);
  S.pickOpt(S.R.getElementById("ev"), ev); await S.settle();
  const sel = S.R.getElementById("f_what_sel");
  const names = t.livestock ? t.livestock.map((x) => x.name) : [];
  if (sel && names.length && chance(r, 0.8)) S.pickOpt(sel, pick(r, names));
  else if (sel) { S.pickOpt(sel, "__other__"); await S.settle(); }
  const w = S.R.getElementById("f_what"); if (w && (!sel || sel.value === "__other__")) S.fill(w, nameText(r), "what");
  if (S.R.getElementById("f_count")) S.fill(S.R.getElementById("f_count"), countText(r), "count");
  if (ev === "sale" && S.R.getElementById("f_price")) S.fill(S.R.getElementById("f_price"), pick(r, ["5", "12.50", "0", ""]), "price");
  if (chance(r, 0.3)) S.fill(S.R.getElementById("fdate"), chance(r, 0.9) ? dateBack(S, Math.floor(r() * 30)) : pick(r, [dateBack(S, -3), "2026-02-30", "1989-01-01"]), "date");
  if (chance(r, 0.2)) S.fill(S.R.getElementById("fnote"), "note " + Math.floor(r() * 100), "note");
  S.intent = { tanks: [t.id], newLog: true };
  await S.tap(S.R.getElementById("logbtn"), "log");
  await dym(S, r);
};
// the quick buttons and the other log types
A.logOther = async (S, r) => {
  const t = await S.openTank(r, (x) => !x.archived);
  S.intent = { tanks: [t.id], newLog: true };
  const quick = S.qa(".modal [data-wc], .modal [data-feed], .modal [data-gear], .modal [data-molt], .modal [data-dose], .modal [data-ft]");
  if (quick.length && chance(r, 0.5)) { await S.tap(pick(r, quick), "quick button"); return; }
  const ev = pick(r, ["wc", "test", "feed", "berried", "molt", "filter", "dose", "note", "expense", "trim"]);
  S.pickOpt(S.R.getElementById("ev"), ev); await S.settle();
  const f = (id, v) => { const el = S.R.getElementById(id); if (el) S.fill(el, v, id); };
  f("f_pct", pick(r, ["20", "50", "0", "101", "x"])); f("f_count", countText(r)); f("f_amount", pick(r, ["2", "0.5", ""]));
  f("f_price", pick(r, ["9.99", "30", "", "1.234"]));
  const w = S.R.getElementById("f_what_sel"); if (w) { const o = [...w.options].map((x) => x.value).filter(Boolean); if (o.length) S.pickOpt(w, pick(r, o)); await S.settle(); }
  f("f_what", pick(r, ["Prime", "Pellets", "FX4 Impeller", "Pluto", "", "Rotala"]));
  for (const el of S.qa(".modal [id^=f_p_]")) if (chance(r, 0.6)) S.fill(el, pick(r, ["7.2", "0", "40", "x", "78"]), "test value");
  if (ev === "trim") for (const el of S.qa(".modal [data-trimpl]")) if (chance(r, 0.5)) await S.tap(el, "trim plant");
  if (ev === "note" || chance(r, 0.2)) f("fnote", pick(r, ["looks good", "cloudy", ""]));
  if (chance(r, 0.2)) f("fdate", dateBack(S, Math.floor(r() * 20)));
  await S.tap(S.R.getElementById("logbtn"), "log");
  await dym(S, r);
};
A.treat = async (S, r) => {
  const t = await S.openTank(r, (x) => !x.archived);
  S.intent = { tanks: [t.id], newLog: true };
  const run = S.qa(".modal [data-tdose], .modal [data-tend]");
  if (run.length && chance(r, 0.6)) { await S.tap(pick(r, run), "treatment button"); return; }
  const b = S.q(".modal [data-treat]"); if (b) await S.tap(b, "treat"); else { S.pickOpt(S.R.getElementById("ev"), "treat"); await S.settle(); }
  S.fill(S.R.getElementById("f_what"), pick(r, ["Paraguard", "Ich-X", ""]), "medicine");
  S.fill(S.R.getElementById("f_days"), pick(r, ["7", "3", "0", "", "x"]), "days");
  if (S.R.getElementById("f_amount")) S.fill(S.R.getElementById("f_amount"), pick(r, ["5", ""]), "amount");
  const d = S.R.getElementById("f_tdosed"); if (d && chance(r, 0.5)) { d.checked = true; d.dispatchEvent(new S.h.w.Event("change", { bubbles: true })); }
  await S.tap(S.R.getElementById("logbtn"), "log treatment");
};
A.move = async (S, r) => {
  const t = await S.openTank(r, (x) => !x.archived && (x.livestock || []).length);
  await S.tap(S.R.getElementById("movebtn"), "move");
  if (!S.R.getElementById("mv_dest")) return; // refused with a toast
  const dest = S.R.getElementById("mv_dest"), wh = S.R.getElementById("mv_what");
  const dests = [...dest.options].map((o) => o.value).filter(Boolean), whats = [...wh.options].map((o) => o.value).filter(Boolean);
  if (dests.length) S.pickOpt(dest, pick(r, dests));
  if (whats.length) S.pickOpt(wh, pick(r, whats));
  S.fill(S.R.getElementById("mv_count"), countText(r), "move count");
  if (chance(r, 0.25)) S.fill(S.R.getElementById("mv_date"), dateBack(S, Math.floor(r() * 15)), "move date");
  S.intent = { tanks: [t.id, dest.value], newLog: true };
  await S.tap(S.R.getElementById("mvsave"), "move save");
  if (S.R.getElementById("mvsave") && /Move Anyway/.test(S.R.getElementById("mvsave").textContent) && chance(r, 0.7)) await S.tap(S.R.getElementById("mvsave"), "move anyway");
};
// Edit Entry from a tank's Recent list
A.editEntry = async (S, r) => {
  const t = await S.openTank(r, () => true);
  const eds = S.qa(".modal [data-editlog]");
  if (!eds.length) throw new Skip("nothing to edit");
  const b = pick(r, eds), uid = b.dataset.editlog;
  const it = S.lastSnap.log.find((x) => x.uid === uid), d = it ? P(it.description) : {};
  await S.tap(b, "edit entry");
  const f = (k, v) => { const el = S.R.getElementById(`le_${k}`); if (el) S.fill(el, v, k); };
  const n = 1 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const k = pick(r, ["count", "date", "type", "what", "tankId", "note", "price", "pct", "count", "date"]);
    if (k === "count") f("count", countText(r));
    else if (k === "date") f("date", chance(r, 0.9) ? dateBack(S, Math.floor(r() * 40)) : pick(r, ["2026-02-30", dateBack(S, -2), ""]));
    else if (k === "type") { const el = S.R.getElementById("le_type"); if (el) { S.pickOpt(el, pick(r, ["loss", "sale", "added", "birth", "count", "note", "wc"])); await S.settle(); } }
    else if (k === "what") f("what", chance(r, 0.6) ? pick(r, (S.tankRecs().find((x) => x.id === d.tankId) || { livestock: [] }).livestock.map((x) => x.name).concat(["Neon"])) : nameText(r));
    else if (k === "tankId") { const el = S.R.getElementById("le_tankId"); if (el) S.pickOpt(el, pick(r, [...el.options].map((o) => o.value))); }
    else f(k, k === "note" ? "edited" : pick(r, ["10", "3", "x", ""]));
  }
  const el = S.R.getElementById("le_tankId");
  S.intent = { tanks: [d.tankId, el ? el.value : d.tankId, d.move ? d.moveTank : null, d.fx && d.fx.tank].filter((x) => x != null), editLog: d.id, newLog: false };
  await S.tap(S.R.getElementById("lesave"), "save edit");
};
A.deleteEntry = async (S, r) => {
  const t = await S.openTank(r, () => true);
  const dels = S.qa(".modal [data-del]");
  if (!dels.length) throw new Skip("nothing to delete");
  const b = pick(r, dels), uid = b.dataset.del;
  const it = S.lastSnap.log.find((x) => x.uid === uid), d = it ? P(it.description) : {};
  await S.tap(b, "delete (arm)");
  const b2 = S.qa(".modal [data-del]").find((x) => x.dataset.del === uid);
  // the other half (as FishLogic.movePartner: same tanks, animal, count and date; the nearest in time)
  const partner = d.move ? [...S.lastSnap.logById.values()].filter((x) => x.d.move && x.d.move !== d.move && x.d.moveTank === d.tankId && x.d.tankId === d.moveTank && String(x.d.what).toLowerCase() === String(d.what).toLowerCase() && x.d.count === d.count && x.d.date === d.date).sort((p, q) => Math.abs(p.d.ts - d.ts) - Math.abs(q.d.ts - d.ts))[0] : null;
  S.intent = { tanks: [d.tankId, d.fx && d.fx.tank, partner && partner.d.tankId].filter(Boolean), removeLog: [d.id, partner && partner.d.id].filter(Boolean) };
  await S.tap(b2, "delete (confirm)");
};
// Undo on the last toast (only offered right after a save)
A.undo = async (S, r) => {
  const b = S.h.$a("toastact"), tt = S.h.$a("toast");
  if (!b || b.classList.contains("hidden") || tt.classList.contains("hidden") || !S.lastNew || !S.lastNew.length) throw new Skip("no undo");
  const ids = S.lastNew.slice();
  const tk = ids.map((id) => S.lastSnap.logById.get(id)).filter(Boolean).flatMap((x) => [x.d.tankId, x.d.fx && x.d.fx.tank]).filter(Boolean);
  // ZR2 (seed 18003): undoing a Purchase rightly takes its "Supplies +N" back, so supplies may change then
  const sup = ids.map((id) => S.lastSnap.logById.get(id)).filter(Boolean).some((x) => ["expense", "purchase"].includes(x.d.type));
  S.intent = { tanks: tk, removeLog: ids, ...(sup ? { supplies: true } : {}) };
  await S.tap(b, "undo");
};
A.editTank = async (S, r) => {
  const t = await S.openTank(r, () => true);
  await S.tap(S.R.getElementById("editbtn"), "edit tank");
  if (!S.R.getElementById("rows_ls")) throw new Skip("no edit form");
  const rows = S.qa("#rows_ls .erow");
  const k = Math.floor(r() * 6);
  if (k === 0 && chance(r, 0.6)) S.fill(S.R.getElementById("ed_name"), nameText(r, TANKS) + (chance(r, 0.5) ? "" : ` ${Math.floor(r() * 9)}`), "tank name");
  for (const row of rows) {
    const x = r();
    if (x < 0.12) S.fill(row.querySelector(".r-name"), nameText(r), "rename row");
    else if (x < 0.3) S.fill(row.querySelector(".r-count"), chance(r, 0.15) ? pick(r, ["lots", "", "a few"]) : countText(r), "row count");
    else if (x < 0.36) await S.tap(row.querySelector("[data-rx]"), "remove row");
  }
  if (chance(r, 0.3)) { await S.tap(S.q('[data-addrow="ls"]'), "add row"); const row = S.qa("#rows_ls .erow").pop(); S.fill(row.querySelector(".r-name"), nameText(r), "new row"); S.fill(row.querySelector(".r-count"), chance(r, 0.2) ? "" : countText(r), "new count"); }
  if (chance(r, 0.25)) await addPlant(S, r);
  if (chance(r, 0.25)) { const pr = S.qa("#rows_pl .plrow"); if (pr.length) { await S.tap(pick(r, pr), "plant row"); const rm = S.R.getElementById("pl_rm"); if (rm && chance(r, 0.6)) await S.tap(rm, "remove plant"); else if (S.R.getElementById("pl_done")) await S.tap(S.R.getElementById("pl_done"), "plant done"); } }
  if (chance(r, 0.1)) { const q = S.R.getElementById("ed_quarantine"); if (q) { q.checked = !q.checked; q.dispatchEvent(new S.h.w.Event("change", { bubbles: true })); } }
  if (chance(r, 0.15)) S.fill(S.R.getElementById("ed_wcDays"), pick(r, ["7", "", "3"]), "wc days");
  // which rows had text typed: their numbers aren't checked against the log (text rules) after this
  const typed = S.qa("#rows_ls .erow").map((row) => ({ orig: row.dataset.orig, name: row.querySelector(".r-name").value, c: row.querySelector(".r-count").value }));
  S.intent = { tanks: [t.id], newLog: true, editTank: t.id, typed };
  await S.tap(S.R.getElementById("edsave"), "save tank edit");
  await dym(S, r);
};
A.archive = async (S, r) => {
  const t = await S.openTank(r, () => true);
  S.intent = { tanks: [t.id] };
  if (t.archived) { const b = S.R.getElementById("archbtn") || S.qa(".modal button").find((x) => /Unarchive|Bring Back|Restore/i.test(x.textContent)); if (!b) throw new Skip("no unarchive"); await S.tap(b, "unarchive"); return; }
  if (S.R.getElementById("archbtn")) await S.tap(S.R.getElementById("archbtn"), "archive (arm)"); else await NEW.menuItem(S, "tpmenu", "#archbtn", "archive (⋮ arm)");
  if (S.R.getElementById("archbtn")) await S.tap(S.R.getElementById("archbtn"), "archive (confirm)"); else await NEW.menuItem(S, "tpmenu", "#archbtn", "archive (⋮ confirm)");
};
A.supply = async (S, r) => {
  await S.home();
    { const sc = S.R.querySelector('[data-appgroup="supplies"]'); if (sc && sc.getAttribute("aria-pressed") !== "true") await S.tap(sc, "supplies chip", { quiet: true }); } // (R5: since 0cc597f Supplies sit behind the Tanks filter row's Supplies chip)
  const sups = S.qa("[data-supopen]");
  const x = r();
  if (x < 0.35 || !sups.length) {
    await S.tap(S.R.getElementById("supadd") || S.R.querySelector('[data-onbfix="supply"]'), "add supply"); // (R5: an empty Supplies has only ➕ Add A Supply)
    S.fill(S.R.getElementById("sp_name"), nameText(r, SUPPLIES), "supply name");
    S.fill(S.R.getElementById("sp_qty"), pick(r, ["1", "2.5", "0", "", "x", "-1"]), "qty");
    if (chance(r, 0.4)) S.fill(S.R.getElementById("sp_low"), pick(r, ["1", ""]), "low");
    S.intent = { supplies: true };
    await S.tap(S.R.getElementById("spsave"), "save supply");
  } else if (x < 0.75) {
    const bs = S.qa("[data-supinc], [data-supdec]"); if (!bs.length) throw new Skip("no +/-");
    S.intent = { supplies: true };
    const b = pick(r, bs), n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) { const again = S.qa(`[data-${b.dataset.supinc ? "supinc" : "supdec"}="${b.dataset.supinc || b.dataset.supdec}"]`)[0]; await S.tap(again, "supply +/-"); }
    await S.card()._supQ; await S.settle();
  } else {
    const b = pick(r, sups); await S.tap(b, "open supply");
    S.intent = { supplies: true, removeSupply: true };
    if (chance(r, 0.4)) { const d = S.R.getElementById("spdel"); await S.tap(d, "delete supply (arm)"); if (S.R.getElementById("spdel")) await S.tap(S.R.getElementById("spdel"), "delete supply (confirm)"); }
    else { S.fill(S.R.getElementById("sp_qty"), pick(r, ["3", "0", "x"]), "qty"); await S.tap(S.R.getElementById("spsave"), "save supply"); }
  }
};
A.purchase = async (S, r) => {
  await S.home();
  if (S.R.getElementById("buyopen")) await S.tap(S.R.getElementById("buyopen"), "purchase"); else await NEW.menuItem(S, "appmenu", "#buyopen", "purchase (⋮)");
  const f = S.R.getElementById("bfor"); let tk = null;
  if (f && f.options.length) { S.pickOpt(f, pick(r, [...f.options].map((o) => o.value))); tk = f.value; await S.settle(); }
  // for a tank with livestock, What is a list of its animals (a purchase of animals adds to that row) plus a new kind
  const ws = S.R.getElementById("bwhat_sel");
  if (ws) { const o = [...ws.options].map((x) => x.value).filter(Boolean); if (o.length) { S.pickOpt(ws, pick(r, o)); await S.settle(); } }
  const w = S.R.getElementById("bwhat");
  if (w) S.fill(w, pick(r, SUPPLIES.concat(["Heater", "Shrimp food", "", "Neon", "Amano"])), "bought");
  S.fill(S.R.getElementById("bprice"), pick(r, ["12.99", "5", "0", "", "x", "30"]), "price");
  if (S.R.getElementById("bqty")) S.fill(S.R.getElementById("bqty"), pick(r, ["1", "2", "", "6"]), "qty");
  const bs = S.R.getElementById("bsup"); if (bs && chance(r, 0.3)) { bs.checked = !bs.checked; bs.dispatchEvent(new S.h.w.Event("change", { bubbles: true })); }
  if (chance(r, 0.2) && S.R.getElementById("bdate")) S.fill(S.R.getElementById("bdate"), dateBack(S, Math.floor(r() * 30)), "date");
  const tankId = tk ? (S.tankRecs().find((x) => x.id === tk || x.uid === tk) || {}).id || tk : null;
  S.intent = { tanks: tankId ? [tankId] : [], newLog: true, supplies: true };
  await S.tap(S.R.getElementById("bsave"), "save purchase");
  await dym(S, r);
};
A.sale = async (S, r) => {
  await S.home();
  if (S.R.getElementById("saleopen")) await S.tap(S.R.getElementById("saleopen"), "sale"); else await NEW.menuItem(S, "appmenu", "#saleopen", "sale (⋮)");
  const f = S.R.getElementById("sfor"); let tk = null;
  if (f && f.options.length) { S.pickOpt(f, pick(r, [...f.options].map((o) => o.value))); tk = f.value; await S.settle(); }
  const ws = S.R.getElementById("swhat_sel");
  if (ws && ws.options.length && chance(r, 0.8)) { S.pickOpt(ws, pick(r, [...ws.options].map((o) => o.value))); await S.settle(); }
  const w = S.R.getElementById("swhat"); if (w && (!ws || ws.value === "__other__" || !ws.value)) S.fill(w, nameText(r), "sold what");
  if (S.R.getElementById("sqty")) S.fill(S.R.getElementById("sqty"), countText(r), "qty");
  S.fill(S.R.getElementById("sprice"), pick(r, ["20", "5.5", "0", "", "x"]), "price");
  if (chance(r, 0.3)) S.fill(S.R.getElementById("sbuyer"), "Club", "buyer");
  if (chance(r, 0.2)) S.fill(S.R.getElementById("sdate"), dateBack(S, Math.floor(r() * 30)), "date");
  const tankId = tk ? (S.tankRecs().find((x) => x.id === tk || x.uid === tk) || {}).id || tk : null;
  S.intent = { tanks: tankId ? [tankId] : [], newLog: true };
  await S.tap(S.R.getElementById("ssave"), "save sale");
  await dym(S, r);
};
A.photo = async (S, r) => {
  const t = await S.openTank(r, () => true);
  const x = r();
  if (x < 0.7) {
    const bs = S.qa(".modal .phbtn[data-photo]"); if (!bs.length) throw new Skip("no photo button");
    S.h.w.ARC.photos.resize = async () => L.IMG(`${S.seed}-${++S.photoN}`);
    const b = pick(r, bs);
    S.intent = { tanks: [t.id], photoAdd: true };
    await S.tap(b, "photo");
    const inp = [...S.h.w.document.querySelectorAll('input[type="file"]')].pop();
    if (!inp) { S.silent.push("photo picker didn't open"); return; }
    const file = new S.h.w.File(["x"], "pic.jpg", { type: "image/jpeg" });
    Object.defineProperty(inp, "files", { value: [file], configurable: true });
    const t0 = S.h.toasts.length, d0 = S.domSig();
    inp.dispatchEvent(new S.h.w.Event("change")); await tick(30); await S.settle();
    if (!(S.h.toasts.length > t0 || S.domSig() !== d0)) S.silent.push("photo picked");
  } else {
    const th = S.qa(".modal [data-thumb]").filter((x) => x.querySelector("img")); if (!th.length) throw new Skip("no photo");
    await S.tap(pick(r, th), "open photo");
    const del = S.R.querySelector('#phv [data-pv="del"]'); if (!del) throw new Skip("no viewer");
    S.intent = { tanks: [t.id], photoDel: 1 };
    await S.tap(del, "photo delete (arm)");
    const d2 = S.R.querySelector('#phv [data-pv="del"]'); if (d2) await S.tap(d2, "photo delete (confirm)");
  }
};
A.plants = async (S, r) => {
  const t = await S.openTank(r, (x) => !x.archived);
  S.intent = { tanks: [t.id], newLog: true };
  const rs = S.qa(".modal [data-plrestore]");
  if (rs.length && chance(r, 0.5)) { await S.tap(pick(r, rs), "restore plant"); return; }
  const tf = S.q(".modal [data-trimform]");
  if (!tf) throw new Skip("no plants");
  await S.tap(tf, "trim form");
  for (const el of S.qa(".modal [data-trimpl]")) if (chance(r, 0.5)) await S.tap(el, "trim pick");
  await S.tap(S.R.getElementById("logbtn"), "log trim");
};
A.rackwc = async (S, r) => {
  await S.home();
  const b = S.R.getElementById("rackwc"); if (!b) throw new Skip("no rack");
  await S.tap(b, "rack wc");
  S.fill(S.R.getElementById("rwc_pct"), pick(r, ["20", "x", "50"]), "pct");
  S.intent = { tanks: S.tankRecs().map((x) => x.id), newLog: true };
  await S.tap(S.R.getElementById("rwcsave"), "rack wc save");
};
A.search = async (S, r) => {
  await S.home();
  await S.tap(S.R.getElementById("searchbtn"), "search");
  S.fill(S.R.getElementById("sq"), pick(r, ["neon", "wc", "prime", "a", "sale", "🐟"]), "search");
  await S.settle();
  const hits = S.qa("#sres button");
  if (hits.length) await S.tap(pick(r, hits), "search hit");
};
A.money = async (S, r) => {
  await S.home();
  await S.tap(S.R.getElementById("moneyopen"), "money");
  const dels = S.qa(".modal [data-del]");
  if (dels.length && chance(r, 0.4)) {
    const b = pick(r, dels), uid = b.dataset.del, it = S.lastSnap.log.find((x) => x.uid === uid), d = it ? P(it.description) : {};
    S.intent = { tanks: [d.tankId, d.fx && d.fx.tank].filter(Boolean), removeLog: [d.id] };
    await S.tap(b, "money delete (arm)");
    await S.tap(S.qa(".modal [data-del]").find((x) => x.dataset.del === uid), "money delete (confirm)");
  }
};
A.day = async (S, r) => {
  await S.home();
  S.env.now += Math.floor(1 + r() * 3) * DAY + Math.floor(r() * 6) * 3600000;
  S.h.w.document.dispatchEvent(new S.h.w.Event("visibilitychange"));
  await S.settle();
};
// export (Backup with photos) from the card's Export popup, read back from the file it saved; then sometimes import it
A.export = async (S, r) => {
  await S.home();
  if (S.R.getElementById("exportopen") || S.R.getElementById("moneyexport")) await S.tap(S.R.getElementById("exportopen") || S.R.getElementById("moneyexport"), "export"); else await NEW.menuItem(S, "appmenu", "#exportopen", "export (⋮)");
  const before = Object.keys(S.env.files).filter((k) => k.startsWith("exports/"));
  await S.tap(S.R.getElementById("ex_json"), "backup file");
  const made = Object.keys(S.env.files).filter((k) => k.startsWith("exports/") && (!before.includes(k) || true)).sort();
  const name = made.filter((k) => /\.json$/.test(k)).pop();
  if (!name) { S.bad("export", `no backup file written (toast: ${S.lastToast()})`); return; }
  const text = S.env.files[name];
  delete S.env.files[name]; // keep the fake phone small
  S.exports.push({ text, at: S.trace.length, lists: listsOf(S.snap()), photos: await photoList(S) });
  if (S.exports.length > 4) S.exports.shift();
};
// Phone Data: import a backup made earlier (Replace Everything), checked against what the backup holds
A.importBack = async (S, r) => {
  if (!S.exports.length) throw new Skip("no backup yet");
  const ex = chance(r, 0.6) ? S.exports[S.exports.length - 1] : pick(r, S.exports);
  S.emptyRefused = false;
  await importText(S, r, ex.text);
  S.intent = { wholesale: true };
  if (S.emptyRefused) { S.expectLists = { lists: S.preImport, why: "a refused empty backup changes nothing" }; return; }
  S.expectLists = { lists: ex.lists, why: "Replace Everything with an earlier backup" };
  S.expectPhotosAtLeast = ex.photos.length;
};
// a backup from a newer build: every record carries a field this build doesn't know (zKeep); it must survive every edit
A.importNew = async (S, r) => {
  if (!S.exports.length) throw new Skip("no backup yet");
  const ex = S.exports[S.exports.length - 1];
  let b; try { b = P(ex.text); } catch (e) { S.bad("export", `the backup isn't JSON: ${e}`); return; }
  let n = 0;
  const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") { if (typeof o.description === "string" && o.description.startsWith("{")) { const d = P(o.description); d.zKeep = `z${++n}`; o.description = J(d); } else Object.values(o).forEach(walk); } };
  walk(b);
  if (!n) throw new Skip("backup has no records");
  const text = J(b);
  await importText(S, r, text);
  S.intent = { wholesale: true };
  S.expectZ = true;
};
A.undoImport = async (S, r) => {
  await S.home();
  await openData(S);
  const b = S.h.$a("restore");
  if (!b || b.classList.contains("hidden") || !/Undo Last Import/.test(b.textContent)) { await S.home(); throw new Skip("no undo import"); }
  S.intent = { wholesale: true };
  S.expectLists = S.preImport ? { lists: S.preImport, why: "Undo Last Import puts back the phone as before the import" } : null;
  await S.tap(b, "undo import (arm)");
  S.env.now += 800; await tick(520); // (the second tap counts after half a second of real time: performance.now)
  await S.tap(S.h.$a("restore"), "undo import (confirm)");
  await S.home();
};
// export, Replace Everything with that same backup, and check the model is the same (the round trip)
A.roundTrip = async (S, r) => {
  await A.export(S, r);
  if (S.fail) return;
  const ex = S.exports[S.exports.length - 1];
  const modelBefore = modelOf(S);
  await importText(S, r, ex.text);
  S.intent = { wholesale: true };
  S.expectLists = { lists: ex.lists, why: "export → import round trip" };
  S.expectModel = { model: modelBefore, why: "export → import round trip (the card's model)" };
  S.expectPhotosAtLeast = ex.photos.length;
};
// Phone Data: the old dashboard-style button, or (the app layout) More → Backup & Restore
async function openData(S) {
  const d = S.h.$a("dataopen");
  if (d && !d.closest(".hidden") && !d.classList.contains("hidden")) { await S.tap(d, "phone data"); return; }
  await S.tap(S.h.$a("nav_more"), "nav more", { quiet: true });
  const b = S.h.w.document.querySelector('#morehome [data-more="backup"]'); if (b) await S.tap(b, "backup & restore", { quiet: true });
}
async function importText(S, r, text) {
  await S.home();
  // (app.js replaceEverything: when the phone is exactly what the last import made, nothing changed since, the copy from
  // before that import is kept for Undo Last Import, so an import twice in a row undoes to before the first)
  const cur = listsOf(S.snap());
  if (!(S.lastImportResult && J(S.lastImportResult) === J(cur) && S.preImport)) S.preImport = cur;
  await openData(S);
  if (chance(r, 0.5)) {
    await S.tap(S.h.$a("pasteopen"), "paste a backup");
    S.fill(S.h.$a("pastetext"), text, "pasted");
    await S.tap(S.h.$a("pastego"), "check paste");
  } else {
    const inp = S.h.$a("file");
    Object.defineProperty(inp, "files", { value: [new S.h.w.File([text], "siphon-backup.json", { type: "application/json" })], configurable: true });
    inp.dispatchEvent(new S.h.w.Event("change"));
    for (let i = 0; i < 40 && S.h.$a("preview").classList.contains("hidden"); i++) await tick(5);
  }
  // ZR: a backup of an empty phone is refused ("has nothing in it"), and nothing changes: that's fine (seed 11006)
  // ZR2: the same for a backup of an empty phone imported onto a phone with data (seed 15000): refused, nothing changes
  if (S.h.$a("preview").classList.contains("hidden") && /has nothing in it/.test(S.h.$a("msg").textContent) && (() => { try { const b = P(text), l = b.lists || b; return !["tanks", "log", "supplies"].some((k) => Array.isArray(l[k]) && l[k].length); } catch (e) { return false; } })()) { S.expectModel = null; S.expectPhotosAtLeast = 0; S.emptyRefused = true; S.note && S.note("empty backup refused"); return; }
  if (S.h.$a("preview").classList.contains("hidden")) { S.bad("import", `backup not accepted: ${S.h.$a("msg").textContent}`); return; }
  await S.tap(S.h.$a("pgo"), "Replace Everything");
  for (let i = 0; i < 100 && S.h.$a("pgo").disabled; i++) await tick(5);
  await S.settle();
  const msg = S.h.$a("msg").textContent;
  if (!/✅ Imported/.test(msg)) S.bad("import", `import didn't say it worked: ${msg}`);
  await S.home();
}
A.restart = async (S, r) => {
  await S.home();
  const before = S.snap(), m0 = modelOf(S);
  S.h.close();
  S.h = await L.boot(S.env); S.hook();
  S.errN = 0; S.netN = S.h.net.length;
  await S.settle();
  S.intent = { none: true };
  S.expectLists = { lists: listsOf(before), why: "after closing and opening the app" };
  S.expectModel = { model: m0, why: "after closing and opening the app (the card's model)" };
};

const WEIGHTS = { addTank: 4, logLivestock: 16, logOther: 6, treat: 2, move: 6, editEntry: 7, deleteEntry: 5, undo: 6, editTank: 6, archive: 1.5, supply: 3, purchase: 2, sale: 3, photo: 0, plants: 1.5, rackwc: 0.5, search: 1, money: 0, day: 2, export: 0.5, importBack: 0.5, importNew: 0.4, undoImport: 0.6, roundTrip: 0.5, restart: 0.6 };
// D2: the new actions and invariants (newacts.js); photos are left out (the Photo Timeline / photokeeper flow is D1's)
const NEW = { A, WEIGHTS, Skip, pick, chance, dateBack, tick, J, P, DAY, dym: (S, r) => dym(S, r), listsOf: (x) => listsOf(x), firstDiff: (a, b) => firstDiff(a, b) };
require("./newacts.js")(NEW);

// ---------------------------------------------------------------- the model, for comparisons
function listsOf(snap) {
  const out = {};
  for (const n of ["tanks", "log", "supplies"]) out[n] = snap[n].map((x) => ({ summary: x.summary, status: x.status || "needs_action", d: safeP(x.description) })).sort((a, b) => String(a.d.id).localeCompare(String(b.d.id)));
  return out;
}
const safeP = (s) => { try { return P(s || "{}"); } catch (e) { return { _bad: s }; } };
function modelOf(S) {
  const c = S.card(); if (!c || !c._model) return null;
  try { return JSON.parse(JSON.stringify(c._model(), (k, v) => (k === "uid" || typeof v === "function" ? undefined : v))); } catch (e) { return { err: String(e) }; }
}
// a photo is the same photo when its time and picture are (a Move takes a row's photos along: the key changes)
async function photoList(S) { try { return (await S.h.w.ARC.photos.all()).map((p) => `${p.at}|${String(p.data).length}|${hash(String(p.data))}`); } catch (e) { return []; } }
function firstDiff(a, b, p = "") {
  if (a === b) return null;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return `${p || "(top)"}: ${String(J(a)).slice(0, 160)} → ${String(J(b)).slice(0, 160)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${p}: array vs object`;
  const ks = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  for (const k of ks) { const d = firstDiff(a[k], b[k], `${p}.${k}`); if (d) return d; }
  return null;
}

// ---------------------------------------------------------------- invariants
const replay = (es, start = null) => { let n = start; for (const e of es) { const c = Number(e.count) || 0; n = e.type === "count" ? c : e.type === "added" ? (n ?? 0) + c : n == null ? null : e.type === "birth" ? n + c : Math.max(0, n - c); } return n; };
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
function check(S, before, after) {
  const fails = [];
  const F = (inv, msg) => fails.push({ inv, msg });
  const h = S.h;
  // no thrown error
  const errs = h.errors.slice(S.errN); S.errN = h.errors.length;
  for (const e of errs) F("error", e);
  // nothing written to Home Assistant (local mode: no network at all but the app's own build.json)
  const net = h.net.slice(S.netN).filter((x) => x !== "fetch build.json"); S.netN = h.net.length;
  for (const n of net) F("network", n);
  for (const k of Object.keys(S.env.files)) if (/auth|token/i.test(k) && S.env.files[k]) F("network", `file ${k} written in local mode`);
  // every tap toasted or changed the screen
  for (const s of S.silent) F("silent-tap", `tap "${s}" showed nothing`);
  // a tile or row the card couldn't draw
  const cant = S.R.textContent.match(/Can't Show This One/g); if (cant) F("render", `${cant.length} tile(s) show "Can't Show This One"`);
  // the card shows what is saved: its lists equal the saved lists
  const c = S.card();
  for (const [eid, n] of [["todo.fish_tanks", "tanks"], ["todo.fish_log", "log"], ["todo.fish_supplies", "supplies"]]) {
    const shown = (c._data && c._data[eid]) || [];
    const saved = after[n];
    const a = J(shown.map((x) => [x.uid, x.summary, x.description]).sort()), b = J(saved.map((x) => [x.uid, x.summary, x.description]).sort());
    if (a !== b) F("shown-vs-saved", `${n}: the card shows ${shown.length} records, the phone saved ${saved.length} (first difference: ${firstDiff(shown.map((x) => x.description).sort(), saved.map((x) => x.description).sort())})`);
  }
  // K2 (repro-note-delete-row.js / repro-note-delete-count.js): an entry edited from a livestock type into another type keeps
  // its old undo data; deleting it then changes or removes the row it once counted on. That row isn't checked after.
  if (KNOWN_ON) for (const [id, x] of before.logById) if (!after.logById.has(id) && !LIVE.includes(x.d.type) && x.d.fx && (x.d.fx.row || x.d.fx.made)) { S.taintTank.add(String(x.d.fx.tank || x.d.tankId)); S.known["K2-trigger (deleted ex-livestock entry)"] = (S.known["K2-trigger (deleted ex-livestock entry)"] || 0) + 1; }
  // counts: never negative or NaN; each row's number = the replay of its log entries (no baseline: all rows here are new)
  const tanks = [...after.tanksById.values()].map((x) => x.d);
  const logs = after.log.map((x, i) => ({ ...safeP(x.description), _i: i }));
  for (const t of tanks) {
    const ls = Array.isArray(t.livestock) ? t.livestock : [];
    const rids = new Set();
    for (const x of ls) {
      const where = `${t.name} / ${x.name}`;
      if (x.count != null && x.count !== "") {
        if (typeof x.count === "number") { if (!Number.isFinite(x.count) || x.count < 0 || !Number.isInteger(x.count)) F("count", `${where} = ${x.count}`); }
        else if (typeof x.count === "string") { if (!/[a-z]/i.test(x.count) && Number.isNaN(+x.count)) F("count", `${where} = "${x.count}"`); }
        else F("count", `${where} has a count of type ${typeof x.count}`);
      }
      const b = x.base; if (!b || !b.rid) continue;
      if (rids.has(b.rid)) F("rid", `${where}: two rows share row id ${b.rid}`);
      rids.add(b.rid);
      if (b.off != null || (Array.isArray(b.ids) && b.ids.length) || (b.n != null && b.n !== 0)) S.note(`row ${where} has an old-style base ${J(b)}`);
      // K4 (repro-floating-count.js): the row claims (base.own) an entry that isn't its own (no row id, or another row's)
      const own = new Set((b.own || []).map(String));
      if (KNOWN_ON && logs.some((e) => own.has(String(e.id)) && e.rid !== b.rid)) { if (!S.taintRid.has(b.rid)) S.known["K4-claims-floating-entry"] = (S.known["K4-claims-floating-entry"] || 0) + 1; S.taintRid.add(b.rid); }
      // K3 (repro-gone-edit-count.js): an entry the row claims (its row id) that the row's base.not leaves out
      const nots = new Set((b.not || []).map(String)), claimedOut = logs.filter((e) => e.rid === b.rid && e.tankId === t.id && LIVE.includes(e.type) && nots.has(String(e.id)));
      if (KNOWN_ON && claimedOut.length) { if (!S.taintRid.has(b.rid)) S.known["K3-claimed-not-counted"] = (S.known["K3-claimed-not-counted"] || 0) + 1; S.taintRid.add(b.rid); }
      if (S.textRids.has(b.rid) || S.taintRid.has(b.rid) || S.taintTank.has(String(t.id)) || typeof x.count === "string" || b.text != null) continue;
      if (S.blankRids.has(b.rid)) { if (x.count == null || x.count === "") continue; S.blankRids.delete(b.rid); }
      const gone = new Set((Array.isArray(t.gone) ? t.gone : []).flatMap((g) => (g && typeof g === "object" ? [].concat(g.ids || [], g.id || []) : [g])).map(String));
      const es = logs.filter((e) => e.tankId === t.id && e.rid === b.rid && LIVE.includes(e.type) && !gone.has(String(e.id))).sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : (Number(p.ts) || 0) - (Number(q.ts) || 0) || p._i - q._i));
      const want = replay(es, b.made ? 0 : b.n != null ? +b.n : null), have = x.count === "" || x.count == null ? null : +x.count;
      if (want !== have && !(want === 0 && have == null && !es.length)) F("replay", `${where}: shows ${J(x.count)}, its ${es.length} log entries replay to ${J(want)} [${es.map((e) => `${e.date} ${e.type} ${e.count}`).join(", ")}]`);
    }
    // entries of a row that is neither on the tank nor recorded as removed
    const goneRids = new Set((Array.isArray(t.gone) ? t.gone : []).map((g) => (g && typeof g === "object" ? g.rid || g.id : g)).map(String));
    const orphan = logs.filter((e) => e.tankId === t.id && !S.taintTank.has(String(t.id)) && (e.type === "added" || e.type === "count") && e.rid && !S.taintRid.has(e.rid) && !rids.has(e.rid) && !goneRids.has(String(e.rid)));
    const byRid = {}; for (const e of orphan) (byRid[e.rid] = byRid[e.rid] || []).push(e);
    for (const [rid, es] of Object.entries(byRid)) F("orphan", `${t.name}: ${es.length} entries (${es.map((e) => `${e.date} ${e.type} ${e.what} ${e.count}`).join(", ")}) belong to row ${rid}, which is not on the tank and not recorded as removed`);
  }
  // both halves of every move, or neither
  for (const e of logs) {
    if (e.move !== "out" && e.move !== "in") continue;
    const p = logs.filter((o) => o !== e && o.move === (e.move === "out" ? "in" : "out") && o.moveTank === e.tankId && o.tankId === e.moveTank && String(o.what).trim().toLowerCase() === String(e.what).trim().toLowerCase());
    const exact = p.filter((o) => o.count === e.count && o.date === e.date);
    if (!p.length) F("move", `move ${e.move} ${e.date} ${e.what} ×${e.count} (${e.id}) has no other half`);
    else if (!exact.length) F("move", `move ${e.move} ${e.date} ${e.what} ×${e.count} (${e.id}): the other half differs: ${p.map((o) => `${o.date} ×${o.count}`).join(", ")}`);
  }
  // supplies: amounts never negative or NaN
  for (const { d, it } of after.suppliesById.values()) if (d.qty != null && d.qty !== "" && !(isNum(+d.qty) && +d.qty >= 0)) F("count", `supply ${it.summary} qty ${J(d.qty)}`);
  // ---- data loss: what changed that the step didn't ask for
  const I = S.intent || {};
  if (I.wholesale || I.none) { /* checked against the expected lists below */ }
  else {
    const scope = new Set((I.tanks === "new" ? [] : I.tanks || []).map(String));
    for (const [id, x] of before.tanksById) {
      const y = after.tanksById.get(id);
      if (!y) { F("lost", `tank ${x.d.name} (${id}) is gone`); continue; }
      if (!scope.has(id) && J(strip(x.d)) !== J(strip(y.d))) F("side-effect", `tank ${x.d.name} changed though the step was about ${[...scope].join(", ") || "no tank"}: ${firstDiff(strip(x.d), strip(y.d))}`);
      for (const k of Object.keys(x.d)) if (!(k in y.d) && (!(I.editTank === id) || k === "zKeep") && !["planned", "quarantine"].includes(k) && !(S.dropOk || []).includes(k)) F("lost-field", `tank ${x.d.name} lost field ${k} (${J(x.d[k]).slice(0, 80)})`);
      if (x.d.zKeep != null && y.d.zKeep !== x.d.zKeep) F("lost-field", `tank ${x.d.name} lost its unknown field zKeep (from a newer build's backup) after ${S.cur}`);
      // plants: a plant is never dropped (removed ones are kept with gone)
      const pa = (x.d.plants2 || []).map((p) => p.id), pb = new Set((y.d.plants2 || []).flatMap((p) => [p.id].concat(p.ids || [])));
      for (const pid of pa) if (!pb.has(pid)) F("lost", `tank ${x.d.name}: plant ${pid} is gone`);
      // a livestock row disappears only in Edit Tank (removed), or when its last entry went (a row its entries made)
      const ra = (x.d.livestock || []).filter((q) => q.base && q.base.rid), rb = new Set((y.d.livestock || []).map((q) => q.base && q.base.rid).filter(Boolean));
      for (const q of ra) if (!rb.has(q.base.rid) && I.editTank !== id && !(I.removeLog && I.removeLog.length) && !(I.editLog)) F("lost", `tank ${x.d.name}: row ${q.name} (${q.base.rid}) is gone after ${S.cur}`);
    }
    const rm = new Set((I.removeLog || []).map(String));
    for (const [id, x] of before.logById) {
      const y = after.logById.get(id);
      if (!y) { if (!rm.has(id)) F("lost", `log entry ${x.it.summary} (${id}) is gone after ${S.cur}`); continue; }
      const inScope = scope.has(String(x.d.tankId)) || scope.has(String(y.d.tankId)) || (x.d.fx && scope.has(String(x.d.fx.tank))) || String(I.editLog) === id;
      if (!inScope && J(stripE(x.d)) !== J(stripE(y.d))) F("side-effect", `log entry ${x.it.summary} changed though the step was about ${[...scope].join(", ")}: ${firstDiff(stripE(x.d), stripE(y.d))}`);
      for (const k of Object.keys(x.d)) if (!(k in y.d) && (String(I.editLog) !== id || k === "zKeep") && !["fx", "rid", "note"].includes(k) && !(x.d.type === "health" && ["outcome", "closed"].includes(k))) F("lost-field", `log entry ${x.it.summary} lost field ${k} after ${S.cur}`);
    }
    for (const id of rm) if (!S.skipped && after.logById.has(id) && before.logById.has(id) && !/refus|⚠️|Not/.test(S.stepToasts.join(" "))) S.note(`asked to remove ${id} but it is still there (toast: ${S.stepToasts.join(" | ")})`);
    if (!I.newLog) for (const [id, y] of after.logById) if (!before.logById.has(id)) F("side-effect", `a new log entry ${y.it.summary} appeared after ${S.cur}`);
    for (const [id, y] of after.logById) if (!before.logById.has(id) && I.newLog && I.tanks !== "new" && y.d.tankId != null && !scope.has(String(y.d.tankId))) F("side-effect", `a new log entry ${y.it.summary} is on another tank than the step's (${[...scope].join(", ")})`);
    for (const [id, x] of before.suppliesById) { const y = after.suppliesById.get(id); if (y && x.d.zKeep != null && y.d.zKeep !== x.d.zKeep) F("lost-field", `supply ${x.it.summary} lost its unknown field zKeep after ${S.cur}`); if (!y && !I.removeSupply) F("lost", `supply ${x.it.summary} is gone after ${S.cur}`); else if (y && !I.supplies && J(strip(x.d)) !== J(strip(y.d))) F("side-effect", `supply ${x.it.summary} changed after ${S.cur}`); }
    if (I.tanks !== "new") for (const [id, y] of after.tanksById) if (!before.tanksById.has(id)) F("side-effect", `a new tank ${y.d.name} appeared after ${S.cur}`);
  }
  // deletion records: a record that is still there is never marked deleted
  const del = new Set([...after.deletedById.keys()]);
  for (const n of ["tanks", "log", "supplies"]) for (const [id, x] of after[n + "ById"]) if (del.has(id)) { const m = after.deletedById.get(id).d; if (m.list === n || (m.list === "tanks" && n === "tanks")) { if (!S.markerOk.has(id)) F("marker", `${n} record ${x.it.summary} (${id}) is on the phone and also has a deletion record (sync would delete it)`); } }
  if (S.expectZ) for (const n of ["tanks", "log", "supplies"]) { const miss = [...after[n + "ById"].values()].filter((x) => x.d.zKeep == null); if (miss.length) F("lost-field", `import of a newer build's backup dropped an unknown field on ${miss.length} ${n} record(s), e.g. ${miss[0].it.summary}`); }
  // whole-list expectations (import, undo import, restart)
  if (S.expectLists) {
    const now = listsOf(after);
    for (const n of ["tanks", "log", "supplies"]) {
      const a = S.expectLists.lists[n], b = now[n];
      const d = firstDiff(a.map((x) => ({ ...x, d: stripI(x.d) })), b.map((x) => ({ ...x, d: stripI(x.d) })));
      if (d) F("roundtrip", `${S.expectLists.why}: ${n} differ (${a.length} expected, ${b.length} now): ${d}`);
    }
  }
  if (S.expectModel && S.expectModel.model) {
    const m1 = modelOf(S), d = firstDiff(S.expectModel.model, m1);
    if (d) F("roundtrip", `${S.expectModel.why}: ${d}`);
  }
  NEW.newCheck(S, before, after, F);
  return fails;
}
// fields a recount or a save may restamp
const strip = (d) => { const o = { ...d }; delete o.updated; return o; };
const stripE = (d) => { const o = { ...d }; delete o.updated; return o; };
const stripI = (d) => d;

// ---------------------------------------------------------------- running
Session.prototype.note = function (s) { if (this.notes.length < 200 && !this.notes.includes(s)) this.notes.push(s); };
Session.prototype.bad = function (inv, msg) { (this.extraFails = this.extraFails || []).push({ inv, msg }); };
async function step(S, a, s) {
  // D2: fields a step may take away: a trip, pump lines, seasons (their own screens' Delete / Clear, and Undo of a save)
  S.dropOk = { away: ["away"], autodose: ["autoDoses"], season: ["seasons"], undo: ["away", "autoDoses", "seasons", "cycling", "health", "waterParams", "fat"], deleteEntry: ["health"] }[a] || [];
  S.cur = a; S.silent = []; S.intent = null; S.expectZ = false; S.expectLists = null; S.expectModel = null; S.expectPhotosAtLeast = null; S.extraFails = [];
  S.markerOk = S.markerOk || new Set();
  S.env.now += 2000 + (s % 3000);
  const before = S.snap();
  const p0 = (S.photoCheck ? await photoList(S) : null);
  const t0 = S.h.toasts.length;
  let skipped = false, harnessErr = null;
  S.skipped = false; S.before = before;
  try { await A[a](S, mulberry(s)); } catch (e) { if (e instanceof Skip) skipped = S.skipped = e.message; else harnessErr = e; }
  await S.settle();
  S.stepToasts = S.h.toasts.slice(t0);
  const after = S.snap();
  // rows given a text count ("lots") or a cleared count box in Edit Tank: their number isn't the log's replay (text
  // rules), or is blank until the next entry (finding: a cleared count is not logged); a later entry ends the blank
  if (S.intent && S.intent.editTank && S.intent.typed) {
    const t = [...after.tanksById.values()].map((x) => x.d).find((x) => x.id === S.intent.editTank);
    for (const ty of S.intent.typed) {
      const row = t && (t.livestock || []).find((x) => x.name === ty.name.trim() || (ty.orig && x.name === ty.orig));
      const rid = row && row.base && row.base.rid;
      if (!rid) continue;
      if (/[a-z]/i.test(ty.c)) S.textRids.add(rid);
      else if (ty.c.trim() === "" && row.count == null) S.blankRids.add(rid);
    }
  }
  if (S.intent && S.intent.wholesale) for (const { d } of after.tanksById.values()) for (const x of d.livestock || []) if (x.base && x.base.rid && (x.count == null || x.count === "")) S.blankRids.add(x.base.rid);
  const fails = check(S, before, after).concat(S.extraFails);
  if (harnessErr) fails.push({ inv: "harness", msg: String(harnessErr.stack || harnessErr).slice(0, 400) });
  if (S.photoCheck) {
    const p1 = await photoList(S);
    const lostP = p0.filter((k) => !p1.includes(k));
    const okDel = (S.intent && S.intent.photoDel) || 0;
    if (lostP.length > okDel) fails.push({ inv: "lost", msg: `${lostP.length} photo(s) gone after ${a}: ${lostP.slice(0, 3).join(", ")}` });
    if (S.expectPhotosAtLeast != null && p1.length < S.expectPhotosAtLeast) fails.push({ inv: "roundtrip", msg: `the backup had ${S.expectPhotosAtLeast} photos, the phone has ${p1.length} after the import` });
  }
  // what the step logged (for Undo)
  const nw = [...after.logById.keys()].filter((id) => !before.logById.has(id));
  if (nw.length) S.lastNew = nw; else if (!skipped && a !== "day" && a !== "search") S.lastNew = null;
  if (a === "undoImport" || a === "importBack" || a === "roundTrip") S.lastNew = null;
  if ((a === "importBack" || a === "roundTrip" || a === "importNew") && !skipped) S.lastImportResult = listsOf(after); else if (!(S.lastImportResult && J(S.lastImportResult) === J(listsOf(after)))) S.lastImportResult = null;
  S.lastSnap = after;
  S.stats[a] = S.stats[a] || { n: 0, skip: 0, toasts: 0 };
  S.stats[a].n++; if (skipped) { S.stats[a].skip++; const sk = (S.skips = S.skips || {}); sk[`${a}: ${skipped}`] = (sk[`${a}: ${skipped}`] || 0) + 1; } S.stats[a].toasts += S.stepToasts.length;
  S.log.push(`${S.trace.length - 1} ${a}${skipped ? ` (skipped: ${skipped})` : ""}${S.stepToasts.length ? " → " + S.stepToasts.map((x) => x.slice(0, 110)).join(" | ") : ""}`);
  return fails;
}
function pickAction(r) {
  const tot = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  let x = r() * tot;
  for (const [k, w] of Object.entries(WEIGHTS)) { x -= w; if (x < 0) return k; }
  return "logLivestock";
}
// findings already written up: counted, and the session goes on (their repro scripts are in repro/)
const KNOWN = [
  // repro-addtank-wrongtank.js: a new tank's starting livestock is logged on an older tank whose id is the new name
  { id: "K1-addtank-wrong-tank", test: (f, a, S) => a === "addTank" && f.inv === "side-effect" && S.cur === "addTank" },
  // repro-type-back.js: an entry changed from a non-livestock type back into Added / Count counts on a row that is gone
  { id: "K5-type-back-row-gone", test: (f, a, S) => { if (f.inv !== "orphan" || !(S.intent && S.intent.editLog)) return false; const x = S.before.logById.get(String(S.intent.editLog)), y = S.lastSnap && S.lastSnap.logById.get(String(S.intent.editLog)); if (x && !LIVE.includes(x.d.type) && y && LIVE.includes(y.d.type)) { S.taintTank.add(String(y.d.tankId)); return true; } return false; } },
  // repro-note-delete-row.js: deleting an entry that was edited from Added into another type removes the row it once made
  { id: "K2-deleted-ex-added-removes-row", test: (f, a, S) => f.inv === "orphan" && ((S.intent && S.intent.removeLog) || []).some((id) => { const x = S.before.logById.get(String(id)); return x && !LIVE.includes(x.d.type) && x.d.fx && x.d.fx.made; }) },
];
async function runTrace(seed, trace, opts = {}) {
  const { photoCheck = true } = opts;
  const S = new Session(seed); S.known = {}; CURRENT = S;
  S.photoCheck = photoCheck; S.log = [];
  await S.start();
  for (let i = 0; i < trace.length; i++) {
    const { a, s } = trace[i];
    S.trace.push({ a, s }); if (process.env.FUZZ_DEBUG) console.log(`STEP ${i} ${a}`);
    const all = await step(S, a, s);
    const fails = opts.keepKnown || !KNOWN_ON ? all : all.filter((f) => { const k = KNOWN.find((x) => x.test(f, a, S)); if (k) { S.known[k.id] = (S.known[k.id] || 0) + 1; return false; } return true; });
    if (fails.length) { S.fail = { step: i, action: a, fails }; break; }
  }
  if (!opts.keepOpen) S.h.close();
  return S;
}
async function runSeed(seed, steps, opts = {}) {
  const r = mulberry(seed * 7919 + 13);
  const trace = [];
  for (let i = 0; i < steps; i++) trace.push({ a: pickAction(r), s: Math.floor(r() * 2 ** 31) });
  // every 100 steps: a restart and an export → import round trip
  for (let i = 99; i < steps; i += 100) { trace[i] = { a: "roundTrip", s: trace[i].s }; if (i - 50 > 0) trace[i - 50] = { a: "restart", s: trace[i - 50].s }; }
  return { S: await runTrace(seed, trace, opts), trace };
}
const sig = (f) => f && `${f.fails[0].inv}/${f.action}`;
async function shrink(seed, trace, want, opts = {}) {
  // delta debugging on the step list: drop chunks while the same invariant still fails
  let cur = trace.slice(0, (await runTrace(seed, trace, opts)).fail.step + 1), n = 2, runs = 0;
  const fails = async (t) => { runs++; const S = await runTrace(seed, t, opts); return S.fail && sig(S.fail) === want ? S : null; };
  while (cur.length >= 2 && runs < 400) {
    const size = Math.ceil(cur.length / n); let changed = false;
    for (let i = 0; i < cur.length; i += size) {
      const cand = cur.slice(0, i).concat(cur.slice(i + size));
      const S = cand.length ? await fails(cand) : null;
      if (S) { cur = cand.slice(0, S.fail.step + 1); n = Math.max(n - 1, 2); changed = true; break; }
    }
    if (!changed) { if (size === 1) break; n = Math.min(cur.length, n * 2); }
  }
  return { trace: cur, runs };
}

async function main() {
  const [cmd, ...a] = process.argv.slice(2);
  fs.mkdirSync(OUT, { recursive: true });
  if (cmd === "run") {
    const seed = +a[0], steps = +a[1] || 500;
    const t = Date.now();
    const { S, trace } = await runSeed(seed, steps);
    report(S, seed, Date.now() - t);
    if (S.fail) { const f = path.join(OUT, `fail-${seed}.json`); fs.writeFileSync(f, J({ seed, trace: trace.slice(0, S.fail.step + 1), fail: S.fail })); console.log(`trace saved: ${f}`); }
    for (const l of S.log.slice(-25)) console.log("   ", l);
  } else if (cmd === "batch") {
    const first = +a[0], n = +a[1], steps = +a[2] || 500;
    let total = 0; const byInv = {};
    const t0 = Date.now();
    for (let k = 0; k < n; k++) {
      const seed = first + k, t = Date.now();
      const { S, trace } = await runSeed(seed, steps);
      const done = S.fail ? S.fail.step + 1 : steps; total += done;
      const line = S.fail ? `FAIL step ${S.fail.step} ${S.fail.action}: [${S.fail.fails.map((f) => f.inv).join(",")}] ${S.fail.fails[0].msg.slice(0, 300)}` : "ok";
      console.log(`seed ${seed}: ${done} steps, ${((Date.now() - t) / 1000).toFixed(0)} s, ${line}`);
      if (S.fail) { (byInv[sig(S.fail)] = byInv[sig(S.fail)] || []).push(seed); fs.writeFileSync(path.join(OUT, `fail-${seed}.json`), J({ seed, trace: trace.slice(0, S.fail.step + 1), fail: S.fail, tail: S.log.slice(-15) })); }
      if (S.notes.length) console.log(`   notes: ${S.notes.slice(0, 5).join(" ;; ")}`);
      if (Object.keys(S.known).length) console.log(`   known: ${J(S.known)}`);
      statsAdd(S.stats);
    }
    console.log(`TOTAL ${total} steps in ${n} sessions, ${((Date.now() - t0) / 1000).toFixed(0)} s; failures by invariant: ${J(byInv)}`);
    console.log(`actions: ${J(STATS)}`);
  } else if (cmd === "replay") {
    const x = P(fs.readFileSync(a[0], "utf8"));
    const S = await runTrace(x.seed, x.trace);
    report(S, x.seed, 0);
    for (const l of S.log) console.log("   ", l);
  } else if (cmd === "shrink") {
    const x = P(fs.readFileSync(a[0], "utf8"));
    const want = sig(x.fail);
    const { trace, runs } = await shrink(x.seed, x.trace, want);
    const S = await runTrace(x.seed, trace);
    console.log(`shrunk ${x.trace.length} → ${trace.length} steps in ${runs} runs`);
    report(S, x.seed, 0);
    for (const l of S.log) console.log("   ", l);
    const f = a[0].replace(/\.json$/, "-min.json"); fs.writeFileSync(f, J({ seed: x.seed, trace, fail: S.fail })); console.log(`saved ${f}`);
  }
  process.exit(0);
}
const STATS = {};
function statsAdd(st) { for (const [k, v] of Object.entries(st)) { const s = (STATS[k] = STATS[k] || { n: 0, skip: 0 }); s.n += v.n; s.skip += v.skip; } }
function report(S, seed, ms) {
  console.log(`seed ${seed}: ${S.trace.length} steps${ms ? `, ${(ms / 1000).toFixed(1)} s` : ""}: ${S.fail ? "FAIL" : "ok"}`);
  if (S.fail) for (const f of S.fail.fails) console.log(`  [${f.inv}] step ${S.fail.step} (${S.fail.action}): ${f.msg}`);
  if (S.notes.length) console.log(`  notes:\n   - ${S.notes.join("\n   - ")}`);
  if (S.skips) console.log(`  skips: ${J(S.skips)}`);
  console.log(`  actions: ${Object.entries(S.stats).map(([k, v]) => `${k} ${v.n - v.skip}/${v.n}`).join(", ")}`);
}
if (require.main === module && process.argv[2] !== "show") main().catch((e) => { console.error(e); process.exit(2); });
module.exports = { runTrace, runSeed, shrink, A, Session, NEW };
// D2: print a whole session's step log (which toasts each step got): node fuzz.js show <seed> <steps>
if (require.main === module && process.argv[2] === "show") (async () => { const { S } = await runSeed(+process.argv[3], +process.argv[4] || 100); report(S, +process.argv[3], 0); for (const l of S.log) console.log("   ", l); process.exit(0); })();
