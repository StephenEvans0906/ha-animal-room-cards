// One simulated user's phone: a real Chromium page running Corkbark, Leaflitter or Siphon, a clock the persona moves day
// by day, the phone's storage kept across app restarts, and a log of everything. scripts/sim/drive.js runs one of these
// per session in a background process; docs/playbook/sim-harness.md is the manual.
"use strict";
const fs = require("fs"), path = require("path");
const { ADAPTERS, NAMES, IOS_INSETS, products, seed: seedApp } = require("./apps.js");
const PG = require("./page.js");

const DAY = 864e5;
const SIZES = { phone: { width: 390, height: 844 }, small: { width: 360, height: 780 }, large: { width: 430, height: 932 } };
const pad = (n) => String(n).padStart(2, "0");

class Session {
  constructor(name, dir, o) {
    this.name = name; this.dir = dir; this.o = o;
    this.app = o.app; this.flavour = o.flavour || "android";
    this.view = typeof o.size === "object" ? o.size : SIZES[o.size || "phone"] || (() => { const m = /^(\d+)x(\d+)$/.exec(o.size); if (!m) throw new Error("--size phone|small|large|WxH"); return { width: +m[1], height: +m[2] }; })();
    this.tz = o.tz || ADAPTERS[this.app].tz;
    this.prod = products(this.app);
    this.shotN = 0; this.files = {}; this.toastSeen = []; this.errors = []; this.dialog = null; this.chooser = null; this.nextFile = null;
    this.notifs = new Map(); this.shown = []; this.notifLast = 0; this.perm = { allow: "prompt", granted: "granted", deny: "prompt", blocked: "denied" }[o.notif || "allow"]; this.permAnswer = o.notif === "deny" ? "denied" : "granted";
    this.ent = { kind: "none" }; this.buyMode = "approve"; this.trial = true; this.closed = true; this.offline = !!o.offline;
    for (const d of ["shots", "files", "state"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
    this.logTxt = path.join(dir, "log.txt"); this.logJson = path.join(dir, "log.jsonl");
  }

  // ---------- the log ----------
  simNow() { return this.clockMs; }
  dayNo(ms = this.clockNow()) { const d = (t) => Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: this.tz }) + "T00:00:00Z"); return Math.round((d(ms) - d(this.startMs)) / DAY) + 1; }
  when(ms = this.clockNow()) {
    return new Date(ms).toLocaleString("en-US", { timeZone: this.tz, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  }
  log(kind, text, extra = {}) {
    const e = { at: new Date().toISOString(), sim: new Date(this.startMs ? this.clockNow() : Date.now()).toISOString(), day: this.startMs ? this.dayNo() : 0, kind, text, ...extra };
    fs.appendFileSync(this.logJson, JSON.stringify(e) + "\n");
    fs.appendFileSync(this.logTxt, `[day ${e.day} ${this.startMs ? this.when() : ""}] ${kind.toUpperCase()}: ${text}\n`);
  }

  // ---------- the phone ----------
  async start(browser) {
    this.browser = browser;
    this.clockSetAt = Date.now(); this.startMs = this.clockMs = parseLocal(this.o.start || (this.o.seed === "store" ? "2026-12-20T10:00" : "2027-01-04T08:00"), this.tz);
    this.build = await ADAPTERS[this.app].build(this.flavour);
    this.setPro(this.o.pro || "free", true);
    this.log("start", `${NAMES[this.app]} (${this.flavour}, ${this.view.width}x${this.view.height}${this.o.text ? ", text " + this.o.text + "%" : ""}${this.o.dark ? ", dark mode" : ", light mode"}${this.offline ? ", offline" : ""}) from ${this.o.seed || "empty"}, ${this.when()}, ${this.entWords()}`);
    await this.newPhone({ seed: this.o.seed || "empty" });
    return this.status();
  }

  // a phone with the app installed: "empty" (first run), "store" (the store-shot collection), a seed file, or a state dump
  async newPhone({ seed = "empty", state = null } = {}) {
    if (this.ctx) { try { await this.ctx.close(); } catch (e) {} }
    this.ctx = null; this.page = null; this.closed = true; this.files = state && state.files ? { ...state.files } : {};
    const A = ADAPTERS[this.app], over = { colorScheme: this.o.dark ? "dark" : "light", locale: "en-US", timezoneId: this.tz, isMobile: true, hasTouch: true, acceptDownloads: true };
    const b = this.browser, proxy = { newContext: (o) => b.newContext({ ...o, ...over, viewport: this.view, deviceScaleFactor: +this.o.dpr || 2 }) };
    const h = await A.open(proxy, this.build.url, { view: this.view, dpr: +this.o.dpr || 2, flavour: this.flavour, start: seed, preInit: `(${PG.simPre.toString()})()` });
    const ctx = (this.ctx = h.ctx || h.page.context()); let page = h.page;
    page.on("pageerror", () => {}); // (openApp's own listeners stay; ours are wired below)
    // the clock: from here on it runs from the simulated time (Playwright's clock, kept across reloads and new pages)
    this.clockMs = this.clockNow(); this.clockSetAt = Date.now();
    try { await ctx.clock.install({ time: new Date(this.clockMs) }); } catch (e) {}
    await ctx.clock.resume(); await ctx.clock.setSystemTime(new Date(this.clockMs));
    const origin = new URL(this.build.url).origin;
    await ctx.route(origin + "/__sim_blank", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>sim</title>" }));
    if (this.app === "siphon") {
      // a store build (store-shots.js serves a test build, which is Pro for everyone)
      await ctx.route(origin + "/build.json*", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ number: 1, commit: "", date: new Date(this.startMs).toISOString().slice(0, 10), store: this.flavour === "ios" ? "ios" : "play", proForAll: false }) }));
      if (seed === "store") this.files = await page.evaluate(() => ({ ...window.__files }));
    }
    // offline: nothing leaves the phone (the app's own files are on the phone, so they still load)
    await ctx.route((u) => !u.href.startsWith(origin) && /^https?:/.test(u.href), (r) => { if (this.offline) return r.abort("internetdisconnected"); this.log("net", "request to " + new URL(r.request().url()).host); return r.continue(); });
    let res = null;
    if (seed !== "store") {
      await page.goto(origin + "/__sim_blank"); await page.evaluate(PG.simWipe);
      if (state) await page.evaluate(PG.simRestore, state.storage);
      else if (seed !== "empty") {
        const data = typeof seed === "string" ? JSON.parse(fs.readFileSync(seed, "utf8")) : seed;
        await page.goto(this.build.url); await A.ready(page); await page.waitForTimeout(800);
        res = await seedApp(this.app, page, data);
        await page.waitForTimeout(500);
        if (this.app === "siphon") this.files = await page.evaluate(() => ({ ...window.__files }));
        if (data.pro) this.setPro(data.pro, true);
        this.log("seed", `${path.basename(String(seed))}: ${JSON.stringify(res).slice(0, 400)}`);
        await page.goto(origin + "/__sim_blank");
      }
    }
    await ctx.exposeBinding("__sim", (src, op, arg) => this.plugin(op, arg));
    await ctx.addInitScript(PG.simPost, { app: this.app, platform: this.flavour === "ios" ? "ios" : "android", insets: this.flavour === "ios" ? IOS_INSETS : null, textPct: +this.o.text || 100, offline: this.offline, products: this.prod.ids, prices: this.prod.prices });
    await page.close().catch(() => {});
    this.notifs.clear();
    if (state && state.notifs) for (const n of state.notifs) this.notifs.set(String(n.id), n);
    await this.openApp("first open");
    return res;
  }

  wire(page) {
    page.on("console", (m) => { if (m.type() === "error") { const t = m.text(); if (!/favicon|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(t)) this.errors.push("console: " + t.slice(0, 300)); } });
    page.on("pageerror", (e) => this.errors.push("page error: " + String(e.message).slice(0, 300)));
    page.on("dialog", (d) => { this.dialog = d; this.log("dialog", `${d.type()}: ${d.message()}`); });
    page.on("download", async (d) => { const f = path.join(this.dir, "files", safe(d.suggestedFilename())); await d.saveAs(f).catch(() => {}); this.log("file", `downloaded ${f}`); this.pendingOut = (this.pendingOut || []).concat("📥 saved to the phone's Downloads: " + f); });
    page.on("filechooser", async (fc) => {
      if (this.nextFile) { const f = this.nextFile; this.nextFile = null; await fc.setFiles(f); this.log("file", "picked " + f); this.pendingOut = (this.pendingOut || []).concat("📂 the file picker opened and you picked " + f); }
      else { this.chooser = fc; this.log("file", "file picker open"); this.pendingOut = (this.pendingOut || []).concat("📂 THE FILE PICKER IS OPEN: answer with `pick-file <path>` (files you have: `files`) or `pick-file --cancel`"); }
    });
  }

  async openApp(why) {
    if (this.page && !this.closed) return;
    this.page = await this.ctx.newPage(); this.wire(this.page); this.closed = false;
    await this.page.goto(this.build.url);
    await this.page.evaluate((off) => { window.__simOffline = off; }, this.offline).catch(() => {});
    await ADAPTERS[this.app].ready(this.page).catch((e) => this.errors.push("the app didn't finish starting: " + e.message.split("\n")[0]));
    await this.page.waitForTimeout(900);
    this.log("open", why);
    // a notification tapped while the app was closed: handed over once its listener is there, as the plugin does
    if (this.tapQueue) { const ev = this.tapQueue; this.tapQueue = null; await this.page.waitForTimeout(400); const n = await this.page.evaluate((ev) => window.__simFire("LocalNotifications:localNotificationActionPerformed", ev), ev); this.log("notification", `tap handed to the app (${n} listener${n === 1 ? "" : "s"})`); await this.page.waitForTimeout(600); }
  }
  async closeApp(why) {
    if (!this.page || this.closed) return;
    await this.page.close().catch(() => {}); this.closed = true; this.page = null;
    this.log("close", why);
  }
  async need() { if (this.closed) throw new Error("the app is closed: `open` it first (or `advance`, which opens it the next day)"); }

  // ---------- what the plugins ask (window.__sim from page.js) ----------
  async plugin(op, a) {
    const now = this.clockNow();
    switch (op) {
      case "exit": this.log("close", "the back button left the app (Android closes it)"); setTimeout(() => this.closeApp("exited").catch(() => {}), 50); return null;
      case "plugin": this.log("plugin", a); return null;
      case "trialOk": return this.trial;
      case "purchases": return this.purchases(a, now);
      case "buy": return this.buy(a, now);
      case "notifPerm":
        if (a === "request" && this.perm === "prompt") { this.perm = this.permAnswer; this.log("system", `the phone asked "Allow ${NAMES[this.app]} to send notifications?" and you answered ${this.perm === "granted" ? "Allow" : "Don't Allow"}`); this.pendingOut = (this.pendingOut || []).concat(`🔔 system dialog: "Allow ${NAMES[this.app]} to send notifications?" → ${this.perm === "granted" ? "Allow" : "Don't Allow"}`); }
        return this.perm;
      case "notifSchedule": for (const n of a || []) this.notifs.set(String(n.id), { id: n.id, title: n.title || "", body: n.body || "", at: atOf(n.schedule, now), every: n.schedule && (n.schedule.every || n.schedule.on) ? JSON.stringify(n.schedule.every || n.schedule.on) : "", extra: n.extra || null, actions: n.actionTypeId || "" });
        this.log("notification", `scheduled ${a.length}: ${this.nextNotifWords()}`); return null;
      case "notifCancel": for (const id of a || []) this.notifs.delete(String(id)); return null;
      case "notifPending": return [...this.notifs.values()].filter((n) => n.at > now).map((n) => ({ id: n.id, title: n.title, body: n.body, schedule: { at: new Date(n.at).toISOString() }, extra: n.extra }));
      case "remSet": {
        let plan = {}; try { plan = JSON.parse(a || "{}"); } catch (e) {}
        for (const k of [...this.notifs.keys()]) if (k.startsWith("rem-")) this.notifs.delete(k);
        for (const d of plan.days || []) if (d.remind) this.notifs.set("rem-" + d.date, { id: "rem-" + d.date, title: d.title || "Siphon", body: (d.lines || []).join(" · "), at: +d.at, tasks: (d.tasks || []).map((t) => t.label || t.text || t.name || t.title || "").filter(Boolean).slice(0, 8) });
        const next = [...this.notifs.values()].filter((n) => String(n.id).startsWith("rem-") && n.at > now).map((n) => n.at).sort((x, y) => x - y)[0] || 0;
        this.log("notification", `Siphon reminder plan: ${(plan.days || []).filter((d) => d.remind).length} days; ${this.nextNotifWords()}`);
        return { next };
      }
      case "remStatus": return { enabled: this.perm === "granted", next: [...this.notifs.values()].filter((n) => String(n.id).startsWith("rem-") && n.at > now).map((n) => n.at).sort((x, y) => x - y)[0] || 0 };
      case "remTest": this.show({ id: "test", title: "Siphon", body: "Test reminder", at: now }); return null;
      case "share": {
        const saved = [];
        for (const f of a.files || []) if (f.data != null) { const p = path.join(this.dir, "files", safe(path.basename(f.path))); writeData(p, f.data); saved.push(p); }
        if (!a.files.length && (a.text || a.url)) { const p = path.join(this.dir, "files", `shared-${Date.now()}.txt`); fs.writeFileSync(p, [a.title, a.text, a.url].filter(Boolean).join("\n")); saved.push(p); }
        this.log("share", `share sheet: "${a.title}" ${saved.join(", ")}`);
        this.pendingOut = (this.pendingOut || []).concat(`📤 the share sheet opened ("${a.title || a.text.slice(0, 40)}"); the harness kept it as ${saved.join(", ") || "(nothing readable)"}`);
        return null;
      }
      case "fsWrite": this.files[a.path] = a.data; return null;
      case "fsRead": return a in this.files ? this.files[a] : null;
      case "fsDelete": delete this.files[a]; return null;
      case "fsList": return Object.keys(this.files).filter((k) => k.startsWith(a)).map((k) => k.slice(a.length)).filter((k) => !k.includes("/"));
      default: return null;
    }
  }
  clockNow() { return this.clockMs + (Date.now() - (this.clockSetAt || Date.now())); }

  // ---------- Pro (the store's answer) ----------
  // free | lifetime | monthly | yearly | sub:<days> (a subscription cancelled, ending in <days> days) | expire | refund
  setPro(v, quiet = false) {
    const now = this.clockNow(); const m = /^sub:(\d+(?:\.\d+)?)$/.exec(v);
    if (v === "free" || v === "none" || v === "refund") this.ent = { kind: "none" };
    else if (v === "lifetime") this.ent = { kind: "lifetime", since: now };
    else if (v === "monthly" || v === "yearly") this.ent = { kind: "sub", plan: v, since: now, expires: now + (v === "yearly" ? 365 : 30) * DAY, willCancel: false };
    else if (m) this.ent = { kind: "sub", plan: "monthly", since: now - DAY, expires: now + +m[1] * DAY, willCancel: true };
    else if (v === "expire") { if (this.ent.kind === "sub") this.ent.expires = now - 1000; else this.ent = { kind: "none" }; }
    else if (v === "cancel") { if (this.ent.kind === "sub") this.ent.willCancel = true; }
    else if (/^buy:(approve|cancel|pending|fail)$/.test(v)) this.buyMode = v.slice(4);
    else if (v === "no-trial") this.trial = false;
    else throw new Error("pro free|lifetime|monthly|yearly|sub:<days>|cancel|expire|refund|buy:approve|buy:cancel|buy:pending|buy:fail|no-trial");
    if (!quiet) this.log("store", "Pro is now: " + this.entWords());
  }
  entWords() {
    const e = this.ent; if (e.kind === "none") return "the store says nothing is bought (Free)"; if (e.kind === "lifetime") return "the store says Lifetime Pro is owned";
    const left = (e.expires - this.clockNow()) / DAY;
    return left <= 0 ? `the ${e.plan} subscription has ended (Free)` : `a ${e.plan} subscription, ${e.willCancel ? "cancelled, ending" : "renewing"} ${this.when(e.expires)} (${left.toFixed(1)} days)`;
  }
  purchases({ productType, platform }, now) {
    const e = this.ent, ios = platform === "ios", ids = this.prod.ids, out = [];
    if (e.kind === "sub" && now >= e.expires && !e.willCancel) while (now >= e.expires) e.expires += (e.plan === "yearly" ? 365 : 30) * DAY; // (renewed)
    const base = { transactionId: "sim-" + (e.since || 1), purchaseToken: "sim-token-" + (e.since || 1), purchaseDate: new Date(e.since || now).toISOString(), isAcknowledged: true, ...(ios ? {} : { purchaseState: "1" }) };
    if (e.kind === "lifetime" && (ios || productType !== "subs")) out.push({ ...base, productIdentifier: ids.lifetime });
    if (e.kind === "sub" && now < e.expires && (ios || productType === "subs"))
      out.push({ ...base, productIdentifier: ios ? (e.plan === "yearly" ? ids.iosYearly : ids.iosMonthly) : ids.sub, ...(ios ? {} : { planIdentifier: e.plan }), expirationDate: new Date(e.expires).toISOString(), isActive: true, willCancel: !!e.willCancel, isTrialPeriod: false });
    return out;
  }
  buy(a, now) {
    const ids = this.prod.ids, id = a.productIdentifier;
    const plan = id === ids.lifetime ? "lifetime" : id === ids.iosYearly || a.planIdentifier === "yearly" ? "yearly" : "monthly";
    this.log("store", `the store's purchase sheet for ${plan} (${id}${a.planIdentifier ? " / " + a.planIdentifier : ""}${a.offerToken === "sim-yt" ? ", 7-day trial" : ""}): ${this.buyMode}`);
    this.pendingOut = (this.pendingOut || []).concat(`🛒 the ${this.flavour === "ios" ? "App Store" : "Google Play"} purchase sheet opened for ${plan}; the harness answered "${this.buyMode}" (change with \`pro buy:cancel\` etc.)`);
    if (this.buyMode === "cancel") return { error: { code: "USER_CANCELED", message: "User cancelled" } };
    if (this.buyMode === "fail") return { error: { code: "SERVICE_UNAVAILABLE", message: "Billing service unavailable" } };
    if (this.buyMode === "pending") return { error: { code: "PENDING", message: "Purchase pending" } };
    this.setPro(plan, true); this.ent.since = now;
    if (plan !== "lifetime") { this.ent.expires = now + (a.offerToken === "sim-yt" ? 7 : plan === "yearly" ? 365 : 30) * DAY; this.trial = false; }
    this.log("store", "bought: " + this.entWords());
    const p = this.purchases({ productType: plan === "lifetime" ? "inapp" : "subs", platform: a.platform }, now)[0];
    return { ...p, isAcknowledged: false };
  }

  // ---------- notifications ----------
  nextNotifWords() {
    const now = this.clockNow(), list = [...this.notifs.values()].filter((n) => n.at > now).sort((a, b) => a.at - b.at);
    return list.length ? `${list.length} waiting, next ${this.when(list[0].at)}: "${list[0].title}${list[0].body ? " — " + list[0].body.slice(0, 80) : ""}"` : "none waiting";
  }
  show(n) { const line = `🔔 ${this.when(n.at)}  [${n.id}] ${n.title}${n.body ? " — " + n.body : ""}${n.tasks && n.tasks.length ? "  (tasks: " + n.tasks.join("; ") + ")" : ""}`; this.shown.push({ ...n, line }); this.log("notification", "shown on the phone: " + line); return line; }
  // the ones that came due between two times (each at most once; repeating ones once a day)
  deliver(from, to) {
    const out = [];
    if (this.perm !== "granted") return out;
    for (const n of [...this.notifs.values()].sort((a, b) => a.at - b.at)) {
      let at = n.at;
      while (at > from && at <= to) { out.push(this.show({ ...n, at })); if (!n.every) break; at += DAY; }
      if (n.every && at <= to) { while (at <= to) at += DAY; n.at = at; }
    }
    return out;
  }

  // ---------- time ----------
  async setClock(ms, how) {
    this.clockMs = ms; this.clockSetAt = Date.now();
    if (how === "jump") await this.ctx.clock.setSystemTime(new Date(ms));
  }
  async syncClock() { if (this.page && !this.closed) { this.clockMs = await this.page.evaluate(() => Date.now()); this.clockSetAt = Date.now(); } }
  // advance: the app is closed (as a person puts the phone away), time moves on, then it's opened again (cold start).
  // warm: the app stays in the background and comes back (resume), timers firing once
  async advance(ms, { warm = false, open = true } = {}) {
    await this.syncClock();
    const from = this.clockNow(), to = from + ms;
    let shown;
    if (warm && this.page && !this.closed) {
      await this.page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); window.__simFire("App:pause", {}); window.__simFire("App:appStateChange", { isActive: false }); });
      await this.ctx.clock.fastForward(ms); this.clockMs = to; this.clockSetAt = Date.now();
      shown = this.deliver(from, to);
      await this.page.evaluate(() => { window.__simFire("App:resume", {}); window.__simFire("App:appStateChange", { isActive: true }); document.dispatchEvent(new Event("visibilitychange")); });
      await this.page.waitForTimeout(900);
      this.log("time", `+${dur(ms)} with the app in the background, now ${this.when()}`);
    } else {
      await this.closeApp("put the phone away");
      await this.setClock(to, "jump");
      shown = this.deliver(from, to);
      this.log("time", `+${dur(ms)}, now ${this.when()}`);
      if (open) await this.openApp("opened the app");
    }
    return shown;
  }

  // ---------- storage out and in ----------
  async dump() {
    let page = this.page, tmp = false;
    if (!page || this.closed) { page = await this.ctx.newPage(); tmp = true; await page.goto(new URL(this.build.url).origin + "/__sim_blank"); }
    const storage = await page.evaluate(PG.simDump);
    if (tmp) await page.close();
    return { app: this.app, flavour: this.flavour, sim: new Date(this.clockNow()).toISOString(), storage, files: this.files, notifs: [...this.notifs.values()], ent: this.ent };
  }

  status() {
    return `${this.name}: ${NAMES[this.app]} ${this.flavour} ${this.view.width}x${this.view.height}, day ${this.dayNo()} — ${this.when()}; app ${this.closed ? "closed" : "open"}; ${this.entWords()}; notifications ${this.perm}; ${this.nextNotifWords()}${this.offline ? "; OFFLINE" : ""}`;
  }
}

// "2027-01-04T08:00" in the session's time zone, as ms
function parseLocal(s, tz) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?$/.exec(s); if (!m) throw new Error(`--start ${s}: use YYYY-MM-DD or YYYY-MM-DDTHH:MM`);
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 8), +(m[5] || 0));
  const off = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(t).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t; };
  return guess - off(guess - off(guess));
}
const atOf = (s, now) => (s && s.at ? +new Date(s.at) : now + 60e3);
const dur = (ms) => (ms % DAY === 0 ? `${ms / DAY} day${ms === DAY ? "" : "s"}` : ms % 36e5 === 0 ? `${ms / 36e5} h` : `${Math.round(ms / 6e4)} min`);
const safe = (n) => String(n || "file").replace(/[^\w.@+-]+/g, "_").slice(0, 120);
function writeData(p, data) {
  const s = String(data);
  if (/^data:[^;]+;base64,/.test(s)) fs.writeFileSync(p, Buffer.from(s.split(",")[1], "base64"));
  else if (/\.(png|jpe?g|pdf|zip)$/i.test(p) && /^[A-Za-z0-9+/=\s]+$/.test(s.slice(0, 200))) fs.writeFileSync(p, Buffer.from(s, "base64"));
  else fs.writeFileSync(p, s);
}

module.exports = { Session, SIZES, parseLocal, pad, DAY, dur };
