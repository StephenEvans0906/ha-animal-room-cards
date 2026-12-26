// D2 fuzz engine for Corkbark and Leaflitter (the Siphon fuzzer is the Z2 / ZR2 one, extended: repro/siphon/).
// Seeded and replayable in the same way as Z2: a trace is a list of steps {a: action, s: seed}; each action draws its
// own choices from its own seed against the state at that point, so steps can be dropped (shrinking) and the rest still
// replays. The app module gives boot, the actions (with weights), a snapshot of what the phone saved, and the checks.
//   node <app>/fuzz.js run <seed> <steps>                  one session, stops at the first failure (trace saved)
//   node <app>/fuzz.js batch <firstSeed> <sessions> <steps> many sessions, one line each, and a summary
//   node <app>/fuzz.js replay <trace.json>                 replay a saved trace
//   node <app>/fuzz.js shrink <trace.json>                 the shortest trace failing the same way
//   node <app>/fuzz.js show <seed> <steps>                 a session's whole step log
"use strict";
const fs = require("fs");
const path = require("path");
const J = JSON.stringify, P = JSON.parse;
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
class Skip extends Error {}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const chance = (r, p) => r() < p;
const hash = (s) => { let x = 0; for (let i = 0; i < s.length; i += 3) x = (x * 33 + s.charCodeAt(i)) | 0; return x; };
const safeP = (s) => { try { return P(s || "{}"); } catch (e) { return { _bad: String(s).slice(0, 60) }; } };
function firstDiff(a, b, p = "") {
  if (a === b) return null;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return `${p || "(top)"}: ${String(J(a)).slice(0, 160)} → ${String(J(b)).slice(0, 160)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${p}: array vs object`;
  const ks = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  for (const k of ks) { const d = firstDiff(a[k], b[k], `${p}.${k}`); if (d) return d; }
  return null;
}
let CURRENT = null;
process.on("unhandledRejection", (e) => { const m = `unhandled rejection: ${(e && (e.stack || e.message)) || e}`.slice(0, 600); if (CURRENT && CURRENT.h) CURRENT.h.errors.push(m); else console.error(m); });

function make(app) {
  const OUT = process.env.OUT || path.join(__dirname, "..", "out", app.name);
  class Session {
    constructor(seed) { this.seed = seed; this.env = app.env(seed); this.trace = []; this.fail = null; this.stats = {}; this.notes = []; this.log = []; this.exports = []; this.known = {}; }
    async start() { this.h = await app.boot(this.env); this.errN = 0; this.lastSnap = app.snap(this); }
    note(s) { if (this.notes.length < 200 && !this.notes.includes(s)) this.notes.push(s); }
    bad(inv, msg) { this.extraFails.push({ inv, msg }); }
    domSig() { const a = app.domText(this); return `${a.length}:${hash(a)}`; }
    async settle() { let last = "", same = 0; for (let i = 0; i < 60; i++) { await tick(i < 3 ? 0 : 4); const s = app.busySig(this); if (s === last) { if (++same >= 3) return; } else same = 0; last = s; } }
    // a user tap: it must show a toast or change the screen, or the step records it as silent
    async tap(el, label, { quiet = false } = {}) {
      if (!el) throw new Skip(`no ${label}`);
      const t0 = this.h.toasts.length, d0 = this.domSig();
      this.env.now += 700; await tick(app.tapGap || 0);
      el.click(); if (app.afterTap) await tick(app.afterTap(label) || 0); await this.settle();
      const ok = this.h.toasts.length > t0 || this.domSig() !== d0 || (app.responded && app.responded(this, el, label));
      if (!ok && !quiet) this.silent.push(label);
      this.taps.push(label);
      return this.h.toasts.slice(t0);
    }
    // (a person can't type past a box's maxlength; jsdom doesn't stop a script, so the fuzzer cuts the text itself)
    fill(el, v, label) { if (!el) throw new Skip(`no field ${label}`); const w = this.h.w; if (el.type === "checkbox") el.checked = !!v; else el.value = typeof v === "string" && el.maxLength > 0 ? v.slice(0, el.maxLength) : v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); }
    lastToast() { return this.h.toasts[this.h.toasts.length - 1] || ""; }
  }
  async function step(S, a, s) {
    S.cur = a; S.silent = []; S.taps = []; S.intent = {}; S.extraFails = []; S.expect = null;
    S.env.now += 2000 + (s % 3000);
    const before = app.snap(S);
    const t0 = S.h.toasts.length;
    let skipped = false, harnessErr = null;
    try { await app.A[a](S, mulberry(s)); } catch (e) { if (e instanceof Skip) skipped = e.message; else harnessErr = e; }
    await S.settle();
    S.stepToasts = S.h.toasts.slice(t0);
    const after = app.snap(S);
    const fails = [];
    const F = (inv, msg) => fails.push({ inv, msg });
    const errs = S.h.errors.slice(S.errN); S.errN = S.h.errors.length;
    for (const e of errs) F("error", e);
    for (const x of S.silent) F("silent-tap", `tap "${x}" showed nothing`);
    try { app.check(S, before, after, F); } catch (e) { F("harness", `check threw: ${e.stack || e}`.slice(0, 500)); }
    fails.push(...S.extraFails);
    if (harnessErr) F("harness", String(harnessErr.stack || harnessErr).slice(0, 500));
    S.lastSnap = after;
    S.stats[a] = S.stats[a] || { n: 0, skip: 0 };
    S.stats[a].n++; if (skipped) { S.stats[a].skip++; const sk = (S.skips = S.skips || {}); sk[`${a}: ${skipped}`] = (sk[`${a}: ${skipped}`] || 0) + 1; }
    S.log.push(`${S.trace.length - 1} ${a}${skipped ? ` (skipped: ${skipped})` : ""}${S.taps.length ? ` [${S.taps.slice(0, 8).join(", ")}]` : ""}${S.stepToasts.length ? " → " + S.stepToasts.map((x) => x.slice(0, 110)).join(" | ") : ""}`);
    return fails;
  }
  function pickAction(r) {
    const W = app.WEIGHTS, tot = Object.values(W).reduce((a, b) => a + b, 0);
    let x = r() * tot; for (const [k, w] of Object.entries(W)) { x -= w; if (x < 0) return k; }
    return Object.keys(W)[0];
  }
  async function runTrace(seed, trace, opts = {}) {
    const S = new Session(seed); CURRENT = S;
    await S.start();
    for (let i = 0; i < trace.length; i++) {
      const { a, s } = trace[i];
      S.trace.push({ a, s }); if (process.env.FUZZ_DEBUG) console.log(`STEP ${i} ${a}`);
      const fails = await step(S, a, s);
      if (fails.length) { S.fail = { step: i, action: a, fails }; break; }
    }
    if (!opts.keepOpen) S.h.close();
    return S;
  }
  function traceOf(seed, steps) {
    const r = mulberry(seed * 7919 + 13), trace = [];
    for (let i = 0; i < steps; i++) trace.push({ a: pickAction(r), s: Math.floor(r() * 2 ** 31) });
    for (let i = 99; i < steps; i += 100) { trace[i] = { a: "roundTrip", s: trace[i].s }; if (i - 50 > 0) trace[i - 50] = { a: "restart", s: trace[i - 50].s }; }
    return trace;
  }
  const sig = (f) => f && `${f.fails[0].inv}/${f.action}`;
  async function shrink(seed, trace, want) {
    let cur = trace.slice(0, (await runTrace(seed, trace)).fail.step + 1), n = 2, runs = 0;
    const fails = async (t) => { runs++; const S = await runTrace(seed, t); return S.fail && sig(S.fail) === want ? S : null; };
    while (cur.length >= 2 && runs < 300) {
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
  function report(S, seed, ms) {
    console.log(`seed ${seed}: ${S.trace.length} steps${ms ? `, ${(ms / 1000).toFixed(1)} s` : ""}: ${S.fail ? "FAIL" : "ok"}`);
    if (S.fail) for (const f of S.fail.fails) console.log(`  [${f.inv}] step ${S.fail.step} (${S.fail.action}): ${f.msg}`);
    if (S.notes.length) console.log(`  notes:\n   - ${S.notes.join("\n   - ")}`);
    if (S.skips) console.log(`  skips: ${J(S.skips)}`);
    console.log(`  actions: ${Object.entries(S.stats).map(([k, v]) => `${k} ${v.n - v.skip}/${v.n}`).join(", ")}`);
  }
  const STATS = {}, KNOWN = {};
  async function main() {
    const [cmd, ...a] = process.argv.slice(2);
    fs.mkdirSync(OUT, { recursive: true });
    if (cmd === "run" || cmd === "show") {
      const seed = +a[0], steps = +a[1] || 300, t = Date.now(), trace = traceOf(seed, steps);
      const S = await runTrace(seed, trace);
      report(S, seed, Date.now() - t);
      if (S.fail) { const f = path.join(OUT, `fail-${seed}.json`); fs.writeFileSync(f, J({ seed, trace: trace.slice(0, S.fail.step + 1), fail: S.fail })); console.log(`trace saved: ${f}`); }
      for (const l of cmd === "show" ? S.log : S.log.slice(-25)) console.log("   ", l);
    } else if (cmd === "batch") {
      const first = +a[0], n = +a[1], steps = +a[2] || 300; let total = 0; const byInv = {}; const t0 = Date.now();
      for (let k = 0; k < n; k++) {
        const seed = first + k, t = Date.now(), trace = traceOf(seed, steps);
        const S = await runTrace(seed, trace);
        const done = S.fail ? S.fail.step + 1 : steps; total += done;
        console.log(`seed ${seed}: ${done} steps, ${((Date.now() - t) / 1000).toFixed(0)} s, ${S.fail ? `FAIL step ${S.fail.step} ${S.fail.action}: [${S.fail.fails.map((f) => f.inv).join(",")}] ${S.fail.fails[0].msg.slice(0, 300)}` : "ok"}`);
        if (S.fail) { (byInv[sig(S.fail)] = byInv[sig(S.fail)] || []).push(seed); fs.writeFileSync(path.join(OUT, `fail-${seed}.json`), J({ seed, trace: trace.slice(0, S.fail.step + 1), fail: S.fail, tail: S.log.slice(-15) })); }
        if (S.notes.length) console.log(`   notes: ${S.notes.slice(0, 6).join(" ;; ")}`);
        if (Object.keys(S.known).length) { console.log(`   known: ${J(S.known)}`); for (const [k, v] of Object.entries(S.known)) KNOWN[k] = (KNOWN[k] || 0) + v; }
        for (const [k, v] of Object.entries(S.stats)) { const x = (STATS[k] = STATS[k] || { n: 0, skip: 0 }); x.n += v.n; x.skip += v.skip; }
      }
      console.log(`TOTAL ${total} steps in ${n} sessions, ${((Date.now() - t0) / 1000).toFixed(0)} s; failures by invariant: ${J(byInv)}`);
      console.log(`known findings hit: ${J(KNOWN)}`);
      console.log(`actions (done/tried): ${Object.entries(STATS).map(([k, v]) => `${k} ${v.n - v.skip}/${v.n}`).join(", ")}`);
    } else if (cmd === "replay") {
      const x = P(fs.readFileSync(a[0], "utf8")); const S = await runTrace(x.seed, x.trace);
      report(S, x.seed, 0); for (const l of S.log) console.log("   ", l);
    } else if (cmd === "shrink") {
      const x = P(fs.readFileSync(a[0], "utf8")); const want = sig(x.fail);
      const { trace, runs } = await shrink(x.seed, x.trace, want); const S = await runTrace(x.seed, trace);
      console.log(`shrunk ${x.trace.length} → ${trace.length} steps in ${runs} runs`); report(S, x.seed, 0); for (const l of S.log) console.log("   ", l);
      const f = a[0].replace(/\.json$/, "-min.json"); fs.writeFileSync(f, J({ seed: x.seed, trace, fail: S.fail })); console.log(`saved ${f}`);
    }
    process.exit(0);
  }
  return { Session, step, runTrace, traceOf, shrink, main, OUT };
}
module.exports = { make, Skip, pick, chance, mulberry, tick, J, P, safeP, firstDiff, hash };
