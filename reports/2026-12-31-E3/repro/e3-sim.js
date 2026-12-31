// E3: simulated Siphon keepers, day by day, through the real app in jsdom (e3-boot.js). One persona per run:
//   REPO=<checkout> node e3-sim.js <persona> [days]      personas: see PERSONAS at the bottom
// Each simulated day the keeper opens the app (a cold start, or back from the background), does what that person would do
// by tapping the screen (+ Log, quick menus, Today, the forms, Undo, Edit, Delete, More), and the run checks what the app
// says against what the keeper did. Output: OUT/out/sim-<persona>.txt (the day-by-day log, every ✗, timings) and
// OUT/out/sim-<persona>.json (timings and findings).
const fs = require("fs"), path = require("path");
const B = require("./e3-boot");
const ND = B.ND;
const OUT = process.env.OUT || path.join(__dirname, "..", "out");
fs.mkdirSync(OUT, { recursive: true });

// ---------- a seeded random, so a run repeats exactly ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); return ymd(new ND(y, m - 1, d + n, 12)); };
const dow = (s) => { const [y, m, d] = s.split("-").map(Number); return new ND(y, m - 1, d, 12).getDay(); };
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

class Sim {
  constructor(name, cfg) {
    this.name = name; this.cfg = cfg; this.r = rng(cfg.seed || 7);
    this.phone = { build: cfg.build, store: cfg.store || { sub: null, lifetime: false }, version: cfg.version || "1.0.12", versions: cfg.versions, notif: cfg.notif, tipsSeen: cfg.tipsSeen };
    this.h = null; this.lines = []; this.fails = []; this.stuck = []; this.notes = []; this.timings = {}; this.day = null; this.errSeen = 0;
    this.model = { tanks: {}, money: { in: 0, spent: 0 } }; // what the keeper knows is true
  }
  log(s) { const l = `${this.day || "----"} ${s}`; this.lines.push(l); if (process.env.VERBOSE) console.log(l); }
  ok(c, msg, extra = "") { this.log(`${c ? "✓" : "✗"} ${msg}${extra ? ` | ${extra}` : ""}`); if (!c) this.fails.push({ day: this.day, msg, extra: String(extra).slice(0, 600) }); return c; }
  give(msg, extra = "") { this.log(`✋ GIVE-UP? ${msg}${extra ? ` | ${extra}` : ""}`); this.stuck.push({ day: this.day, msg, extra: String(extra).slice(0, 600) }); }
  note(msg, extra = "") { this.log(`ℹ ${msg}${extra ? ` | ${extra}` : ""}`); this.notes.push({ day: this.day, msg, extra: String(extra).slice(0, 600) }); }
  time(k, ms) { (this.timings[k] = this.timings[k] || []).push([this.day, Math.round(ms)]); }
  rand() { return this.r(); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  // ---------- the app ----------
  async open(at, cold) {
    B.setNow(`${this.day}T${at}:00`);
    if (this.h && !cold) { const t = ND.now(); await this.h.resume(450); this.time("resume", ND.now() - t); }
    else { if (this.h) await this.h.close(); this.h = await B.boot(this.phone); this.time("coldStart", this.h.bootMs); }
    await this.h.tick(60);
    await this.interrupts();
    this.errCheck("open");
  }
  async away() { if (this.h) this.h.pause(); }
  async quit() { if (this.h) { await this.h.close(); this.h = null; } }
  errCheck(where) { const e = this.phone.errors || []; if (e.length > this.errSeen) { this.ok(false, `no error (${where})`, e.slice(this.errSeen).join(" ‖ ")); this.errSeen = e.length; } }
  at(t) { B.setNow(`${this.day}T${t}:00`); }
  get H() { return this.h; }
  screen() { return this.h.screen(); }
  toast() { return this.h.sq(this.h.toast()); }
  btn(name) { return this.h.byName(name); }
  async tapEl(el, ms = 80, label = "") { const t = ND.now(); el.click(); const dt = ND.now() - t; await this.h.tick(ms); if (label) this.time(label, dt); return dt; }
  async tapName(name, ms = 100, label = "") { const b = this.btn(name); if (!b) return false; await this.tapEl(b, ms, label); return true; }
  async tapSel(sel, ms = 100, label = "") { const e = this.h.R(sel) || this.h.w.document.querySelector(sel); if (!e || this.h.hidden(e)) return false; await this.tapEl(e, ms, label); return true; }
  set(id, v) { const h = this.h, e = h.R("#" + id) || h.$(id); if (!e) return false; if (e.tagName === "SELECT") { if (![...e.options].some((o) => o.value === v)) return false; e.value = v; e.dispatchEvent(new h.w.Event("change", { bubbles: true })); } else if (e.type === "checkbox") { e.checked = !!v; e.dispatchEvent(new h.w.Event("change", { bubbles: true })); } else h.type(e, v); return true; }
  nlog() { return this.h.list("log").length; }
  async tab(k) { await this.tapSel(`#nav_${k}`, 150, `tab:${k}`); }
  // what pops up by itself (Quick Tips, What's New, the update banner): a person reads it and closes it
  async interrupts() {
    const h = this.h; if (!h) return;
    const tips = h.$("tips");
    if (tips && !h.hidden(tips)) { if (!this.tipsDay) { this.tipsDay = this.day; this.note("Quick Tips opened by itself", h.vis(tips).slice(0, 160)); } const k = h.$("tipskip"); if (k) await this.tapEl(k, 120); }
    const wn = h.w.document.getElementById("au_card");
    if (wn) { this.note("What's New card", h.vis(wn).slice(0, 300)); const g = wn.querySelector("[data-au=gotit]"); if (g) await this.tapEl(g, 120); }
    const ban = h.w.document.getElementById("au_banner");
    if (ban && !this.bannerSeen) { this.bannerSeen = this.day; this.note("update banner", h.vis(ban)); }
    const ps = h.$("prosheet");
    if (ps && !h.hidden(ps) && !this.keepPro) { this.note("Pro sheet open", h.vis(ps).slice(0, 200)); const x = h.$("proclose") || h.w.document.querySelector("#prosheet [aria-label=Close]"); if (x) await this.tapEl(x, 120); }
  }
  // close every sheet / page back to the Tanks list
  async home() {
    await this.interrupts(); const h = this.h; for (let i = 0; i < 6; i++) { const x = ["#sheetclose", "#close"].map((s) => h.R(s)).find((e) => e && !h.hidden(e)); if (!x) break; await this.tapEl(x, 80); if (h.byName(/^(Discard|Leave Without Saving|Close Anyway)/)) await this.tapName(/^(Discard|Leave Without Saving|Close Anyway)/, 80); } await this.tab("tanks"); }
  tankRow(name) { return this.h.RA("[data-open]").find((b) => !this.h.hidden(b) && this.h.nameOf(b).startsWith(name + ",")); }
  async openTank(name) {
    const h = this.h;
    if (h.R("#tpfab") && h.nameOf(h.R("#tpfab")) === `Log Something For ${name}`) return true;
    await this.home();
    let row = this.tankRow(name);
    if (!row) { // maybe in another group chip, or archived / paused
      const all = h.R("[data-appgroup=all]"); if (all) { await this.tapEl(all, 80); row = this.tankRow(name); }
    }
    if (!row) { const st = h.card()._state; this.give(`can't find tank ${name} on the Tanks list`, `tab ${st.tab || st.appTab} modal ${st.modal} open ${st.open} nav inert ${!!h.$("nav_tanks").closest("[inert]")} (${(() => { const x = h.$("nav_tanks").closest("[inert]"); return x ? x.id || x.className : ""; })()}) open dialogs: ${[...h.w.document.querySelectorAll("[role=dialog],[role=alertdialog],.sheet:not(.hidden),.au_dim")].filter((e) => !h.hidden(e)).map((e) => (e.id || e.className) + ":" + h.vis(e).slice(0, 120)).join(" ‖ ")} · ${h.RA("[data-open]").map((b) => h.nameOf(b)).join(" ‖ ")} · ${h.sq(h.screen()).slice(0, 300)}`); return false; }
    const dt = await this.tapEl(row, 150, "openTank");
    return !!h.R("#tpfab");
  }
  // ---------- adding tanks ----------
  async addTankGuide({ name, kind, vol, wc }) {
    const h = this.h;
    if (!(await this.tapSel("#guidestart", 200))) return false;
    if (name) h.type(h.R("#gd_name"), name); await this.tapSel("#gdnext", 150);
    if (kind) await this.tapSel(`[data-gdkind=${kind}]`, 80); await this.tapSel("#gdnext", 150);
    if (vol) { if (!(await this.tapSel(`[data-gdvol='${vol}']`, 60))) { this.set("gd_vol", String(vol)); } }
    if (wc != null) await this.tapSel(`[data-gdwc='${wc}']`, 60);
    const t = ND.now(); await this.tapSel("#gdnext", 0); this.time("guideCreate", ND.now() - t); await h.tick(400);
    const done = h.R("#gdfinish"); const card = h.sq(h.vis(h.R("#ov") || h.root())).slice(0, 300);
    if (done) await this.tapEl(done, 200);
    return card;
  }
  async addTankForm(spec) {
    const h = this.h;
    await this.home();
    const t0 = ND.now();
    if (!(await this.tapSel("#addtankbtn", 200) || await this.tapSel("#firsttank", 200))) { this.give("no Add A Tank button"); return { ok: false }; }
    this.time("addTankOpen", ND.now() - t0);
    if (!h.R("#ed_name")) { return { ok: false, screen: h.sq(h.screen()).slice(0, 600) }; }
    this.set("ed_name", spec.name);
    if (spec.group) this.set("ed_group", spec.group);
    if (spec.vol) this.set("ed_volume", String(spec.vol));
    if (spec.wc != null) this.set("ed_wcDays", String(spec.wc));
    if (spec.feed != null) this.set("ed_feedDays", String(spec.feed));
    if (spec.test != null) this.set("ed_testDays", String(spec.test));
    if (spec.top != null) this.set("ed_topDays", String(spec.top));
    if (spec.food) this.set("ed_food", spec.food);
    if (spec.started) this.set("ed_started", spec.started);
    if (spec.preset && !this.set("ed_waterPreset", spec.preset)) this.note(`Add Tank: no water preset ${spec.preset}`);
    if (spec.planned) { const c = h.R("#ed_planned"); if (c && !c.checked) await this.tapEl(c, 60); }
    if (spec.cycling) { const c = h.R("#ed_cycling"); if (c && !c.checked) await this.tapEl(c, 60); }
    if (spec.stock) this.set("ed_stock", spec.stock);
    const n0 = h.list("tanks").length, t = ND.now();
    await this.tapSel("#edsave", 0); this.time("addTankSave", ND.now() - t); await h.tick(400);
    const toast = this.toast(), ok = h.list("tanks").length === n0 + 1;
    if (ok) this.model.tanks[spec.name] = this.model.tanks[spec.name] || { ls: {}, ...spec };
    return { ok, toast, screen: ok ? "" : h.sq(h.screen()).slice(0, 500) };
  }
  // ---------- logging ----------
  // + Log on the tank page (Log Something For <tank>), then the kind, then the form's boxes, then Log
  async logKind(tank, kind, fields = {}, { save = true, label } = {}) {
    const h = this.h;
    if (!(await this.openTank(tank))) return { ok: false };
    if (!(await this.tapSel("#tpfab", 150))) { this.give(`no Log Something on ${tank}`); return { ok: false }; }
    if (!(await this.tapSel(`[data-logkind=${kind}]`, 150))) { this.give(`no ${kind} in Log Something`, h.dump().map((b) => b.name).join(" ; ").slice(0, 400)); return { ok: false }; }
    for (const [k, v] of Object.entries(fields)) {
      // a name box with a pick list beside it (What: the tank's rows, or Other…): pick the row when it's there, else Other and type
      const sel = h.R(`#${k}_sel`);
      if (sel && !h.hidden(sel)) { const o = [...sel.options].find((x) => x.value.toLowerCase() === String(v).toLowerCase() || x.textContent.trim().toLowerCase() === String(v).toLowerCase()); if (o) { this.set(`${k}_sel`, o.value); continue; } this.set(`${k}_sel`, "__other__"); await h.tick(30); }
      if (!this.set(k, v)) this.note(`form ${kind}: no box ${k} (or no option ${v})`);
    }
    if (!save) return { ok: true };
    const btn = ["#logbtn", "#ssave", "#bsave", "#psave"].map((s) => h.R(s)).find((e) => e && !h.hidden(e));
    if (!btn) { this.give(`no Save on ${kind} form`); return { ok: false }; }
    const n0 = this.nlog(), t = ND.now(); btn.click(); const dt = ND.now() - t; this.time(label || `log:${kind}`, dt);
    await h.tick(350);
    const toast = this.toast(), n1 = this.nlog();
    const warn = h.sq(h.RA(".err, .bad, [role=alert], .warnmsg, .fwarn, .lwarn").filter((e) => !h.hidden(e)).map((e) => e.textContent).join(" / "));
    this.errCheck(`log ${kind}`);
    return { ok: n1 > n0, added: n1 - n0, toast, warn, ms: dt };
  }
  // the tank page's quick tiles: Water Change › 10 / 30 / 50%, Fed, Top Off, Dosed
  async quickWc(tank, pct) {
    const h = this.h;
    if (!(await this.openTank(tank))) return { ok: false };
    if (!(await this.tapSel("[data-kqm='kqm-t-wc']", 120))) { this.give(`no Water Change tile on ${tank}`); return { ok: false }; }
    const n0 = this.nlog();
    const b = h.R(`[data-wc='${pct}']`);
    if (!b) { // other amount
      await this.tapSel("[data-kqm='kqm-t-wc'] ~ * [data-tlog=wc], [data-tlog=wc]", 120);
      this.set("f_pct", String(pct)); await this.tapSel("#logbtn", 300);
    } else { const t = ND.now(); b.click(); this.time("quick:wc", ND.now() - t); await h.tick(300); }
    this.errCheck("quick wc");
    return { ok: this.nlog() === n0 + 1, toast: this.toast() };
  }
  async quickFeed(tank) {
    const h = this.h;
    if (!(await this.openTank(tank))) return { ok: false };
    const n0 = this.nlog(); const b = h.R("[data-feed='1']");
    if (!b) { this.give(`no Fed tile on ${tank}`); return { ok: false }; }
    const t = ND.now(); b.click(); this.time("quick:feed", ND.now() - t); await h.tick(250);
    // a food menu instead of a log
    if (this.nlog() === n0) { const f = h.RA("[data-feedwhat], [data-qfood], [data-feedpick]").find((e) => !h.hidden(e)); if (f) { await this.tapEl(f, 250); } }
    this.errCheck("quick feed");
    return { ok: this.nlog() === n0 + 1, toast: this.toast() };
  }
  async undo() {
    const h = this.h, u = h.$("toastact");
    if (!u || h.hidden(u) || !/Undo/.test(h.nameOf(u))) return { ok: false, why: `no Undo on the toast (toast "${this.toast()}")` };
    const n0 = this.nlog(); const t = ND.now(); u.click(); this.time("undo", ND.now() - t); await h.tick(400);
    return { ok: this.nlog() < n0, n: n0 - this.nlog(), toast: this.toast() };
  }
  // Today: the rows and their Log All / Done buttons (Siphon Pro logs from Today; Free opens the tank)
  async today() { await this.tab("today"); return this.h.sq(this.h.screen()); }
  // the part of Today above Upcoming (what's due now)
  async dueNow() { const t = await this.today(); const i = t.indexOf("Upcoming"); return i >= 0 ? t.slice(0, i) : t; }
  todayButtons() { return this.h.dump().filter((b) => /^Log All:|^Done:|^Tap Again To Log/.test(b.name) || /todaygcheck|todaycheck/.test(b.data)); }
  async logAllToday() {
    const h = this.h; const before = this.nlog(); let groups = 0;
    await this.today();
    for (let i = 0; i < 30; i++) {
      const b = h.RA("[data-todaygcheck], [data-todaycheck]").find((e) => !h.hidden(e) && !/Tap Again/.test(h.nameOf(e)) && !e.disabled);
      if (!b) break;
      const nm = h.nameOf(b);
      await this.tapEl(b, 420); // first tap arms (a second tap within 350 ms is the rest of a double tap)
      const again = h.RA("[data-todaygcheck], [data-todaycheck]").find((e) => !h.hidden(e) && /Tap Again/.test(h.nameOf(e)));
      const t = ND.now(); if (again) again.click(); else b.click(); this.time("today:logAll", ND.now() - t); await h.tick(450);
      groups++;
      if (this.nlog() === before && i > 2) { this.note("Today: Log All taps saved nothing", nm); break; }
    }
    this.errCheck("today log all");
    return { groups, added: this.nlog() - before, toast: this.toast() };
  }
  async editLatest(fn) { // Log tab › ✏️ on the newest entry
    const h = this.h; await this.tab("log");
    const e = h.R("[data-editlog]"); if (!e) { this.give("no ✏️ on the Log tab"); return { ok: false }; }
    await this.tapEl(e, 200);
    await fn(h);
    const sv = h.RA("#le_save, #lesave, [data-lesave], #editsave").find((x) => !h.hidden(x)) || h.byName(/^Save/);
    if (!sv) { this.give("Edit Entry has no Save", h.dump().map((b) => b.name).join(" ; ").slice(0, 300)); return { ok: false }; }
    await this.tapEl(sv, 350, "editSave");
    return { ok: true, toast: this.toast() };
  }
  async deleteLatest() {
    const h = this.h; await this.tab("log");
    const d = h.R("[data-del]"); if (!d) return { ok: false };
    const n0 = this.nlog(); await this.tapEl(d, 120); const d2 = h.R("[data-del]"); await this.tapEl(d2 || d, 350, "delete");
    return { ok: this.nlog() === n0 - 1, toast: this.toast() };
  }
  // More › Phone Reminders
  async reminders(on, time) {
    const h = this.h; await this.tab("more");
    const card = h.$("remcard"); if (!card || h.hidden(card)) { const b = h.byName(/Phone Reminders|Reminders/); if (b) await this.tapEl(b, 150); }
    if (time) { const t = h.$("remtime"); if (t) { t.value = time; t.dispatchEvent(new h.w.Event("change", { bubbles: true })); await h.tick(150); } }
    const tg = h.$("remtoggle"); if (!tg) { this.give("no Phone Reminders switch in More"); return { ok: false }; }
    const isOn = /Turn Off/.test(tg.textContent);
    if (isOn !== on) { await this.tapEl(tg, 400); }
    await h.tick(200);
    return { ok: /Turn Off/.test(h.$("remtoggle").textContent) === on, toast: this.toast(), status: h.sq(h.$("remstatus").textContent) };
  }
  lastPlan() { const p = this.phone.plans; return p.length ? p[p.length - 1].plan : null; }
  model0() { return this.h.card()._model(); }
  tankModel(name) { return this.model0().tanks.find((t) => t.name === name); }
  lsCount(tank, what) { const t = this.tankModel(tank); const r = t && (t.livestock || []).find((x) => x.name.toLowerCase() === what.toLowerCase()); return r ? r.count : null; }
  sizes() { const f = this.phone.files; return Object.fromEntries(Object.keys(f).filter((k) => /^fishroom\/(tanks|log)\.json$/.test(k)).map((k) => [k.replace(/^fishroom\//, ""), f[k].length])); }
  // ---------- the run ----------
  async run(days) {
    const cfg = this.cfg, start = cfg.start;
    this.log(`# persona ${this.name}: ${cfg.who}`);
    for (let i = 0; i < days; i++) {
      this.day = addDays(start, i); this.i = i;
      try { await cfg.daily(this, i); } catch (e) { this.ok(false, "the day ran to the end", (e && e.stack || String(e)).slice(0, 500)); try { await this.quit(); } catch (e2) {} }
      if (this.h) { this.errCheck("end of day"); await this.away(); }
      if (global.gc && i % 20 === 0) global.gc();
      if (i % 15 === 14) try { fs.writeFileSync(path.join(OUT, `sim-${this.name}.txt`), this.lines.join("\n") + `\n(running: day ${i + 1} of ${days})\n`); } catch (e) {}
    }
    if (cfg.end) { try { await cfg.end(this); } catch (e) { this.ok(false, "end checks ran", (e && e.stack || String(e)).slice(0, 500)); } }
    await this.quit();
  }
  report() {
    const tsum = Object.fromEntries(Object.entries(this.timings).map(([k, v]) => { const ms = v.map((x) => x[1]); const s = [...ms].sort((a, b) => a - b); const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; const first = ms.slice(0, Math.max(1, Math.floor(ms.length / 5))), lastq = ms.slice(-Math.max(1, Math.floor(ms.length / 5))); const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length); return [k, { n: ms.length, median: q(0.5), p90: q(0.9), max: s[s.length - 1], firstFifthAvg: avg(first), lastFifthAvg: avg(lastq) }]; }));
    return { persona: this.name, who: this.cfg.who, fails: this.fails, stuck: this.stuck, notes: this.notes, timings: tsum, sizes: this.phone.files ? this.sizes() : {} };
  }
}

module.exports = { Sim, addDays, dow, DOW, ymd, OUT };

if (require.main === module) {
  const P = require("./e3-personas");
  const name = process.argv[2], days = +process.argv[3] || 0;
  if (!P[name]) { console.error("personas:", Object.keys(P).join(", ")); process.exit(2); }
  (async () => {
    const cfg = P[name], sim = new Sim(name, cfg), t0 = ND.now();
    await sim.run(days || cfg.days);
    const rep = sim.report(); rep.wallMs = ND.now() - t0;
    fs.writeFileSync(path.join(OUT, `sim-${name}.txt`), sim.lines.join("\n") + `\n\n## timings (ms)\n${JSON.stringify(rep.timings, null, 1)}\n## sizes\n${JSON.stringify(rep.sizes)}\n## wall ${rep.wallMs} ms\n`);
    fs.writeFileSync(path.join(OUT, `sim-${name}.json`), JSON.stringify(rep, null, 1));
    console.log(`${name}: ${sim.fails.length} ✗, ${sim.stuck.length} give-ups, ${sim.notes.length} notes, wall ${Math.round(rep.wallMs / 1000)} s`);
    for (const f of sim.fails.slice(0, 40)) console.log(`  ✗ ${f.day} ${f.msg} | ${f.extra.slice(0, 300)}`);
    for (const f of sim.stuck.slice(0, 20)) console.log(`  ✋ ${f.day} ${f.msg} | ${f.extra.slice(0, 200)}`);
    for (const f of sim.notes.slice(0, 40)) console.log(`  ℹ ${f.day} ${f.msg} | ${f.extra.slice(0, 300)}`);
    process.exit(0);
  })().catch((e) => { console.error(e); process.exit(1); });
}
