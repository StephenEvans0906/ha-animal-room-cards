#!/usr/bin/env node
// The simulation harness's driver: one simulated user's phone per session, kept alive in a background process between
// separate calls, so a persona agent can use the app one action at a time from Bash.
//   node scripts/sim/drive.js <session> start <reptile|isopod|siphon> [--seed empty|store|<file.json>] [--flavour android|ios]
//        [--size phone|small|large|WxH] [--text 200] [--dark] [--offline] [--start 2027-01-04T08:00] [--tz Area/City]
//        [--pro free|lifetime|monthly|yearly|sub:<days>] [--notif allow|deny|granted|blocked] [--dpr 2] [--idle 180]
//   node scripts/sim/drive.js <session> <command> [args]      (`help` lists the commands)
//   node scripts/sim/drive.js <session> stop
// Everything for a session (log.txt, log.jsonl, shots/, files/, state/) is in $SIM_DIR/<session>/ (SIM_DIR defaults to
// <os tmpdir>/ha-sim). The manual, with worked examples: docs/playbook/sim-harness.md.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http"), crypto = require("crypto");
const { spawn } = require("child_process");

const SIM_DIR = process.env.SIM_DIR || path.join(os.tmpdir(), "ha-sim");
const HELP = `Commands (one action at a time, like a person; read the screen before you tap):
  text [--all]                 what's on screen: its words, then everything tappable as [N] (--all: the whole page, off-screen too)
  tap <label|@N|css=SEL> [--nth K]   tap a button / row / tab by its words, or [N] from the last \`text\`
  longpress <label|@N>         press and hold
  type <field> <text>          type into a field (its label or placeholder); a dropdown picks that option; a checkbox: on/off
  key <Enter|Escape|Tab|…>     a key on the keyboard
  scroll down|up|top|bottom [screens]
  back                         Android's back button (an iPhone has none: use the screen's own back / close)
  screenshot [name]            a PNG in shots/ (look at it with your image viewer / Read tool)
  wait <seconds>               let time pass with the app open
  advance <3d|5h|30m|1d6h> [--warm]   close the app, let time pass, open it again (--warm: it stays in the background)
  next-day [HH:MM]             close the app, then open it the next day at HH:MM (default 08:00)
  at <YYYY-MM-DDTHH:MM>        close the app, open it again at that time
  open | close | reopen        open the app / close it (swipe it away) / both
  now | status                 the simulated time, day number, Pro state, notifications
  notifications                notifications waiting and those already shown
  tap-notification <id> [action]   tap a shown notification (or one of its buttons, e.g. fed / done)
  notif-perm allow|deny|ask    change the phone's notification setting for the app (as in the phone's Settings)
  pro free|lifetime|monthly|yearly|sub:<days>|cancel|expire|refund|buy:approve|buy:cancel|buy:pending|buy:fail|no-trial
  offline on|off               the phone's network
  dialog accept|dismiss [text] answer an alert / confirm / prompt the app showed
  files                        files the app saved or shared (downloads, backups, exports)
  pick-file <path|name>|--cancel   answer the file picker (or arm it for the next one)
  export-state [name]          the phone's storage to state/<name>.json (harness snapshot)
  restore-state <name|file>    a NEW phone holding that snapshot (phone swap); the old phone is gone
  new-phone                    a new, empty phone with the app freshly installed (then restore through the app itself)
  note <text>                  write down friction / a finding in the log (do this as it happens)
  log [n]                      the last n log lines
  dev-eval <js>                (harness checks only, never as a persona) run JS in the page
  stop                         end the session (closes its browser)`;

function parse(argv) {
  const pos = [], fl = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") { pos.push(...argv.slice(i + 1)); break; }
    if (/^--[a-z]/.test(a)) { const [k, v] = a.slice(2).split(/=(.*)/s); if (v !== undefined) fl[k] = v; else if (i + 1 < argv.length && !/^--/.test(argv[i + 1]) && !["dark", "offline", "warm", "all", "cancel", "full"].includes(k)) fl[k] = argv[++i]; else fl[k] = true; }
    else pos.push(a);
  }
  return { pos, fl };
}
const sessDir = (name) => { if (!/^[\w.-]{1,60}$/.test(name)) throw new Error("session names: letters, digits, . _ - (up to 60)"); return path.join(SIM_DIR, name); };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };

// ---------- the CLI side ----------
async function cli() {
  const [name, cmd, ...rest] = process.argv.slice(2);
  if (!name || name === "help" || name === "--help") { console.log("node scripts/sim/drive.js <session> start <app> [options] | <session> <command>\n\n" + HELP); return; }
  if (cmd === "__daemon") return daemon(name, JSON.parse(rest[0]));
  const dir = sessDir(name), meta = path.join(dir, "session.json");
  if (cmd === "help" || !cmd) { console.log(HELP); return; }
  if (cmd === "start") {
    const { pos, fl } = parse(rest);
    const { ALIAS } = require("./apps.js");
    const app = ALIAS[String(pos[0] || fl.app || "").toLowerCase()];
    if (!app) throw new Error("start <reptile|isopod|siphon> (or corkbark / leaflitter)");
    if (fs.existsSync(meta)) { const m = JSON.parse(fs.readFileSync(meta, "utf8")); if (m.pid && alive(m.pid)) throw new Error(`session ${name} is already running (pid ${m.pid}): stop it first, or use another name`); }
    fs.mkdirSync(dir, { recursive: true }); fs.rmSync(meta, { force: true });
    const seed = fl.seed && !["empty", "store"].includes(fl.seed) ? path.resolve(fl.seed) : fl.seed;
    if (seed && !["empty", "store"].includes(seed) && !fs.existsSync(seed)) throw new Error("no seed file " + seed);
    const o = { app, seed: seed || "empty", flavour: fl.flavour || fl.platform || "android", size: fl.size, text: fl.text, dark: !!fl.dark, offline: !!fl.offline, start: fl.start, tz: fl.tz, pro: fl.pro, notif: fl.notif, dpr: fl.dpr, idle: fl.idle };
    if (!["android", "ios"].includes(o.flavour)) throw new Error("--flavour android|ios");
    const out = fs.openSync(path.join(dir, "daemon.log"), "a");
    const child = spawn(process.execPath, [__filename, name, "__daemon", JSON.stringify(o)], { detached: true, stdio: ["ignore", out, out], env: { ...process.env, SIM_DIR } });
    child.unref();
    const t0 = Date.now();
    while (Date.now() - t0 < 180e3) {
      await new Promise((r) => setTimeout(r, 300));
      if (fs.existsSync(meta)) { const m = JSON.parse(fs.readFileSync(meta, "utf8")); if (m.ready) { console.log(m.started); console.log(`session ${name}: pid ${m.pid}, port ${m.port}, files in ${dir}`); return; } if (m.error) throw new Error("start failed: " + m.error); }
      if (!alive(child.pid)) throw new Error("the session's process ended while starting:\n" + tail(path.join(dir, "daemon.log"), 30));
    }
    throw new Error("the session didn't start in 3 minutes (see " + path.join(dir, "daemon.log") + ")");
  }
  if (!fs.existsSync(meta)) throw new Error(`no session ${name} (start it: node scripts/sim/drive.js ${name} start <app> …)`);
  const m = JSON.parse(fs.readFileSync(meta, "utf8"));
  if (!m.pid || !alive(m.pid)) throw new Error(`session ${name} isn't running any more (its log: ${path.join(dir, "log.txt")}); start it again`);
  const { pos, fl } = parse(rest);
  const res = await post(m.port, { token: m.token, cmd, pos, fl });
  process.stdout.write(res.out.endsWith("\n") ? res.out : res.out + "\n");
  if (!res.ok) process.exitCode = 1;
  if (cmd === "stop") { const t0 = Date.now(); while (alive(m.pid) && Date.now() - t0 < 30e3) await new Promise((r) => setTimeout(r, 200)); if (alive(m.pid)) console.log(`(pid ${m.pid} is still closing)`); }
}
const tail = (f, n) => { try { return fs.readFileSync(f, "utf8").split("\n").slice(-n).join("\n"); } catch (e) { return ""; } };
function post(port, body) {
  return new Promise((res, rej) => {
    const data = JSON.stringify(body);
    const q = http.request({ host: "127.0.0.1", port, method: "POST", path: "/", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data) }, timeout: 600e3 }, (r) => {
      let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => { try { res(JSON.parse(b)); } catch (e) { rej(new Error("bad answer from the session: " + b.slice(0, 200))); } });
    });
    q.on("error", rej); q.end(data);
  });
}

// ---------- the session's own process: the browser, the phone, the commands ----------
async function daemon(name, o) {
  const dir = sessDir(name), meta = path.join(dir, "session.json");
  const { Session } = require("./session.js");
  const { chromium } = require("playwright");
  const token = crypto.randomBytes(16).toString("hex");
  let browser, s, srv, idleT, stopping = false;
  const write = (x) => fs.writeFileSync(meta, JSON.stringify({ pid: process.pid, token, ...x }, null, 1));
  const stop = async (why) => {
    if (stopping) return; stopping = true;
    try { if (s) { s.log("stop", why); try { const d = await s.dump(); fs.writeFileSync(path.join(dir, "state", "last.json"), JSON.stringify(d)); } catch (e) {} } } catch (e) {}
    try { if (browser) await browser.close(); } catch (e) {}
    try { if (s && s.build) s.build.close(); } catch (e) {}
    try { if (srv) srv.close(); } catch (e) {}
    try { const m = JSON.parse(fs.readFileSync(meta, "utf8")); write({ ...m, pid: 0, ready: false, stopped: why }); } catch (e) {}
    process.exit(0);
  };
  const idleMin = +o.idle || 180;
  const poke = () => { clearTimeout(idleT); idleT = setTimeout(() => stop(`idle for ${idleMin} minutes`), idleMin * 60e3); };
  process.on("uncaughtException", (e) => { console.error("uncaught:", e); try { if (s) s.log("error", "harness: " + (e && e.message)); } catch (x) {} });
  process.on("unhandledRejection", (e) => { console.error("unhandled:", e); });
  process.on("SIGTERM", () => stop("SIGTERM")); process.on("SIGINT", () => stop("SIGINT"));
  try {
    browser = await chromium.launch();
    s = new Session(name, dir, o);
    const started = await s.start(browser);
    let chain = Promise.resolve();
    srv = http.createServer((q, r) => {
      let b = ""; q.on("data", (c) => (b += c));
      q.on("end", () => {
        let body; try { body = JSON.parse(b); } catch (e) { r.writeHead(400); return r.end(); }
        if (body.token !== token) { r.writeHead(403); return r.end(); }
        poke();
        chain = chain.then(async () => {
          let out, ok = true;
          try { out = await run(s, body, dir, stop); } catch (e) { ok = false; out = "⚠️ " + (e && e.message ? e.message.split("\n").slice(0, 4).join("\n") : String(e)); s.log("error", `${body.cmd} ${(body.pos || []).join(" ")}: ${out}`); }
          r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify({ ok, out }));
          if (body.cmd === "stop") setTimeout(() => stop("stop command"), 50);
        });
      });
    });
    await new Promise((res) => srv.listen(0, "127.0.0.1", res));
    write({ port: srv.address().port, ready: true, started, app: o.app, dir });
    poke();
  } catch (e) {
    console.error(e);
    write({ error: (e && e.message ? e.message : String(e)).split("\n").slice(0, 6).join(" ") });
    try { if (browser) await browser.close(); } catch (x) {}
    try { if (s && s.build) s.build.close(); } catch (x) {}
    process.exit(1);
  }
}

// ---------- the commands ----------
const PG = require("./page.js");
const DAYMS = 864e5;
function durMs(s) {
  const m = /^(?:(\d+(?:\.\d+)?)d)?(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m)?$/.exec(String(s || "")); if (!m || !s) throw new Error("a duration like 1d, 3d, 6h, 30m or 1d12h");
  return (+(m[1] || 0)) * DAYMS + (+(m[2] || 0)) * 36e5 + (+(m[3] || 0)) * 6e4;
}
const head = (s) => `[day ${s.dayNo()} · ${s.when()}]`;

// after anything the person does: what showed up (toasts, sheets, dialogs, errors, files, notifications)
async function after(s, lines, { settle = 700 } = {}) {
  if (s.page && !s.closed) {
    await s.page.waitForTimeout(settle).catch(() => {});
    const t = await s.page.evaluate(() => { const t = window.__simToasts || []; window.__simToasts = []; return t; }).catch(() => []);
    for (const x of t) { lines.push("💬 toast: " + x); s.log("toast", x); }
  }
  for (const x of s.pendingOut || []) lines.push(x); s.pendingOut = [];
  if (s.dialog) lines.push(`❗ A ${s.dialog.type()} IS OPEN: "${s.dialog.message()}" — answer with \`dialog accept\` or \`dialog dismiss\``);
  for (const e of s.errors) { lines.push("🐞 " + e); s.log("console", e); } s.errors = [];
  if (s.page && !s.closed) {
    const sc = await s.page.evaluate(PG.simScan, {}).catch(() => null);
    if (sc) {
      const before = new Set(s.lastLines || []), fresh = sc.lines.filter((l) => !before.has(l));
      lines.push("screen now: " + sc.lines.slice(0, 3).join(" / ").slice(0, 160) + (sc.lines.length > 3 ? " …" : ""));
      if (s.lastLines && fresh.length && fresh.length < sc.lines.length) lines.push("new on screen: " + fresh.slice(0, 8).join(" / ").slice(0, 300) + (fresh.length > 8 ? ` … (+${fresh.length - 8})` : ""));
      s.lastLines = sc.lines;
    }
  } else lines.push("(the app is closed)");
  return lines.join("\n");
}
function fmtScan(sc, s) {
  const out = [`${head(s)} ${s.view.width}x${s.view.height}${sc.scroll.max > 0 ? ` · scrolled ${sc.scroll.top}/${sc.scroll.max}px` : ""}`, "── screen ──"];
  out.push(...sc.lines);
  out.push("── tappable ──");
  if (sc.above) out.push(`(${sc.above} more above: scroll up)`);
  for (const t of sc.taps) out.push(`[${t.ref}] ${t.tag} "${t.label}"${t.state ? " " + t.state : ""}${t.id ? " #" + t.id : ""}${t.off ? " (" + t.off + ")" : ""}`);
  if (sc.below) out.push(`(${sc.below} more below: scroll down)`);
  return out.join("\n");
}

async function target(s, q, kind, nth) {
  if (/^css=/.test(q)) { const loc = s.page.locator(q.slice(4)).first(); if (!(await loc.count())) throw new Error("nothing matches " + q); return { loc, info: { how: "css", label: q } }; }
  const info = await s.page.evaluate(PG.simFind, { q, kind, nth: +nth || 0 });
  if (!info.ok) throw new Error(info.why);
  return { loc: s.page.locator('[data-sim-target="1"]').first(), info };
}
async function clickish(s, loc, fn) {
  // (a dialog the tap opens stops Playwright's click from returning: race it)
  const pg = s.page; let f, t;
  const d = new Promise((r) => { f = () => r("dialog"); pg.once("dialog", f); t = setTimeout(r, 6000); });
  try { await Promise.race([fn(loc), d]); } finally { clearTimeout(t); pg.off("dialog", f); }
}

async function run(s, { cmd, pos, fl }, dir, stop) {
  const L = [];
  const need = async () => { await s.need(); };
  switch (cmd) {
    case "status": case "now": return s.status();
    case "stop": return "stopping " + s.name + " (its log: " + path.join(dir, "log.txt") + ")";
    case "text": case "look": {
      await need();
      const sc = await s.page.evaluate(PG.simScan, { all: !!fl.all });
      s.log("look", `${sc.lines.length} lines, ${sc.taps.length} tappable`); s.lastLines = sc.lines;
      const t = await s.page.evaluate(() => { const t = window.__simToasts || []; window.__simToasts = []; return t; });
      for (const x of t) s.log("toast", x);
      return fmtScan(sc, s) + (t.length ? "\n💬 toasts since last look: " + t.join(" | ") : "");
    }
    case "tap": case "longpress": {
      await need(); const q = pos.join(" "); if (!q) throw new Error(cmd + " <label|@N|css=…>");
      const { loc, info } = await target(s, q, "tap", fl.nth);
      if (info.inView === false) L.push("(it was off screen: scrolled to it first, as a person would)");
      if (info.count > 1) L.push(`(${info.count} things match "${q}": tapped the ${["first", "second", "third"][+fl.nth || 0] || "#" + fl.nth} — use @N from \`text\` to be exact)`);
      await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      if (cmd === "tap") await clickish(s, loc, (l) => l.click({ timeout: 5000 }));
      else { const b = await loc.boundingBox(); if (!b) throw new Error("it isn't on screen"); await s.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await s.page.mouse.down(); await s.page.waitForTimeout(800); await s.page.mouse.up(); }
      s.log(cmd, `"${q}" → ${info.tag || ""} "${info.label}" (${info.how})`);
      L.unshift(`${head(s)} ${cmd === "tap" ? "tapped" : "long-pressed"} "${info.label || q}"`);
      return after(s, L);
    }
    case "type": {
      await need(); const [field, ...words] = pos; const text = words.join(" ");
      if (!field) throw new Error('type "<field label>" "<text>"');
      const { loc, info } = await target(s, field, "field", fl.nth);
      const tag = info.tag || (await loc.evaluate((e) => e.tagName.toLowerCase())), type = info.type || "";
      await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      if (tag === "select") {
        const opts = await loc.evaluate((e) => [...e.options].map((o) => ({ v: o.value, t: o.text.trim() })));
        const n = (x) => x.toLowerCase().replace(/\s+/g, " ").trim(), w = n(text);
        const o = opts.find((x) => n(x.t) === w) || opts.find((x) => n(x.v) === w) || opts.find((x) => n(x.t).startsWith(w)) || opts.find((x) => n(x.t).includes(w));
        if (!o) throw new Error(`"${info.label}" has no option "${text}": it has ${opts.map((x) => x.t).join(" / ")}`);
        await loc.selectOption(o.v); L.push(`${head(s)} picked "${o.t}" in "${info.label}"`);
      } else if (type === "checkbox" || type === "radio") {
        const on = !/^(off|no|false|0|uncheck)$/i.test(text); await loc.setChecked(on, { timeout: 5000 }); L.push(`${head(s)} turned "${info.label}" ${on ? "on" : "off"}`);
      } else {
        await loc.click({ timeout: 5000 }).catch(() => {});
        await loc.fill(text, { timeout: 5000 }); await loc.blur().catch(() => {});
        L.push(`${head(s)} typed "${text}" into "${info.label}"`);
      }
      s.log("type", `"${field}" → "${info.label}" = "${text}"`);
      return after(s, L);
    }
    case "key": { await need(); const k = pos[0] || "Enter"; await s.page.keyboard.press(k); s.log("key", k); return after(s, [`${head(s)} pressed ${k}`]); }
    case "scroll": {
      await need(); const dirn = pos[0] || "down", n = +pos[1] || 1, vh = s.view.height;
      await s.page.mouse.move(s.view.width / 2, vh / 2);
      const dy = dirn === "top" ? -1e5 : dirn === "bottom" ? 1e5 : (dirn === "up" ? -1 : 1) * Math.round(vh * 0.7) * n;
      await s.page.mouse.wheel(0, dy); s.log("scroll", dirn + (n > 1 ? " " + n : ""));
      return after(s, [`${head(s)} scrolled ${dirn}`], { settle: 400 });
    }
    case "back": {
      await need();
      if (s.flavour === "ios") { s.log("back", "tried the back button: an iPhone has none"); return `${head(s)} an iPhone has no back button: use the screen's own back / close / ✕ (if there isn't one, that's a finding: \`note\` it)`; }
      const n = await s.page.evaluate(() => window.__simFire("App:backButton", { canGoBack: history.length > 1 }));
      if (!n) await s.page.goBack().catch(() => {});
      s.log("back", n ? "Android back button" : "Android back (no handler: the WebView went back)");
      return after(s, [`${head(s)} pressed Android's back button`]);
    }
    case "screenshot": case "shot": {
      await need(); const nm = (pos.join("-") || "screen").replace(/[^\w.-]+/g, "-").slice(0, 60);
      const f = path.join(dir, "shots", `${String(++s.shotN).padStart(3, "0")}-day${s.dayNo()}-${nm}.png`);
      await s.page.screenshot({ path: f, fullPage: !!fl.full }); s.log("screenshot", f, { shot: f });
      return `${head(s)} ${f}`;
    }
    case "wait": { await need(); const sec = Math.min(600, +pos[0] || 2); await s.page.waitForTimeout(sec * 1000); s.log("wait", sec + " s"); return after(s, [`${head(s)} waited ${sec} s`]); }
    case "advance": case "next-day": case "at": {
      let ms;
      if (cmd === "advance") ms = durMs(pos[0]);
      else {
        const { parseLocal } = require("./session.js");
        const now = s.clockNow();
        if (cmd === "at") ms = parseLocal(pos[0], s.tz) - now;
        else {
          const hm = /^(\d\d?):(\d\d)$/.exec(pos[0] || "08:00"); if (!hm) throw new Error("next-day [HH:MM]");
          const d = new Date(now + DAYMS), ymd = d.toLocaleDateString("en-CA", { timeZone: s.tz });
          ms = parseLocal(`${ymd}T${hm[1].padStart(2, "0")}:${hm[2]}`, s.tz) - now;
        }
        if (!(ms > 0)) throw new Error("that time has already passed (the clock only goes forward)");
      }
      const shown = await s.advance(ms, { warm: !!fl.warm });
      L.push(`${head(s)} ${fl.warm ? "came back to the app" : "opened the app"} (${require("./session.js").dur(Math.round(ms / 6e4) * 6e4)} later)`);
      if (shown.length) L.push("while you were away, the phone showed:", ...shown); else L.push(s.perm === "granted" ? "(no notifications came while you were away)" : `(notifications are ${s.perm === "denied" ? "blocked" : "not allowed yet"} for this app, so none showed)`);
      return after(s, L, { settle: 300 });
    }
    case "open": if (!s.closed) return `${head(s)} the app is already open`; await s.openApp("opened the app"); return after(s, [`${head(s)} opened the app`]);
    case "close": await s.closeApp("closed the app (swiped away)"); return `${head(s)} closed the app`;
    case "reopen": case "reload": await s.closeApp("closed the app (swiped away)"); await s.openApp("opened the app again"); return after(s, [`${head(s)} closed and reopened the app`]);
    case "notifications": {
      const now = s.clockNow(), wait = [...s.notifs.values()].filter((n) => n.at > now).sort((a, b) => a.at - b.at);
      return [`${head(s)} notifications for this app: ${s.perm}`, `waiting (${wait.length}):`, ...wait.slice(0, 15).map((n) => `  ${s.when(n.at)}  [${n.id}] ${n.title}${n.body ? " — " + n.body : ""}`), `shown so far (${s.shown.length}, newest last):`, ...s.shown.slice(-10).map((n) => "  " + n.line)].join("\n");
    }
    case "tap-notification": {
      const id = pos[0], n = [...s.shown].reverse().find((x) => String(x.id) === String(id));
      if (!n) throw new Error(`no shown notification [${id}] (see \`notifications\`)`);
      const ev = { actionId: pos[1] || "tap", notification: { id: n.id, title: n.title, body: n.body, extra: n.extra || {} } };
      s.log("notification", `tapped [${id}]${pos[1] ? " button " + pos[1] : ""}`);
      if (s.closed) { s.tapQueue = ev; await s.openApp("opened from a notification"); }
      else { await s.page.evaluate((ev) => window.__simFire("LocalNotifications:localNotificationActionPerformed", ev), ev); }
      return after(s, [`${head(s)} tapped the notification "${n.title}"${pos[1] ? " → " + pos[1] : ""}`]);
    }
    case "notif-perm": { const v = pos[0]; s.perm = v === "allow" ? "granted" : v === "deny" ? "denied" : v === "ask" ? "prompt" : (() => { throw new Error("notif-perm allow|deny|ask"); })(); s.log("system", "notifications in the phone's Settings: " + s.perm); return `${head(s)} the phone's notification setting for the app is now: ${s.perm} (the app sees it next time it checks: reopen it)`; }
    case "pro": s.setPro(pos[0] || ""); return `${head(s)} ${s.entWords()}${pos[0] && pos[0].startsWith("buy:") ? `; the next purchase sheet will answer "${s.buyMode}"` : " (the app finds out the next time it asks the store: on opening, or coming back to it)"}`;
    case "offline": {
      s.offline = pos[0] !== "off"; s.log("system", s.offline ? "the phone went offline" : "the phone is online");
      if (s.page && !s.closed) await s.page.evaluate((off) => { window.__simOffline = off; window.dispatchEvent(new Event(off ? "offline" : "online")); }, s.offline);
      return after(s, [`${head(s)} the phone is ${s.offline ? "offline" : "online"}`]);
    }
    case "dialog": {
      if (!s.dialog) throw new Error("no dialog is open");
      const d = s.dialog; s.dialog = null; const yes = pos[0] !== "dismiss";
      if (yes) await d.accept(pos.slice(1).join(" ") || undefined); else await d.dismiss();
      s.log("dialog", yes ? "accepted" : "dismissed");
      return after(s, [`${head(s)} ${yes ? "OK" : "Cancel"} on "${d.message()}"`]);
    }
    case "files": {
      const fd = path.join(dir, "files"), list = fs.readdirSync(fd).map((f) => { const st = fs.statSync(path.join(fd, f)); return `  ${path.join(fd, f)}  (${st.size} bytes)`; });
      return [`files the app saved or shared (${list.length}):`, ...list].join("\n");
    }
    case "pick-file": {
      if (fl.cancel) { if (s.chooser) { s.chooser = null; s.log("file", "closed the file picker"); } return after(s, [`${head(s)} closed the file picker without picking`]); }
      let f = pos.join(" "); if (!f) throw new Error("pick-file <path or name in files/>");
      if (!fs.existsSync(f)) { const g = path.join(dir, "files", f); if (fs.existsSync(g)) f = g; else throw new Error("no file " + f + " (see `files`)"); }
      f = path.resolve(f);
      if (s.chooser) { const c = s.chooser; s.chooser = null; await c.setFiles(f); s.log("file", "picked " + f); return after(s, [`${head(s)} picked ${f}`], { settle: 1200 }); }
      s.nextFile = f; s.log("file", "ready to pick " + f); return `${head(s)} the next file picker will get ${f}`;
    }
    case "export-state": {
      const nm = (pos[0] || `day${s.dayNo()}`).replace(/[^\w.-]+/g, "-"), f = path.join(dir, "state", nm + ".json");
      const d = await s.dump(); fs.writeFileSync(f, JSON.stringify(d)); s.log("state", "exported " + f);
      return `${head(s)} the phone's storage is in ${f} (${Object.keys(d.storage.ls).length} keys, ${d.storage.idb.length} databases, ${Object.keys(d.files).length} app files)`;
    }
    case "restore-state": case "new-phone": {
      let state = null;
      if (cmd === "restore-state") {
        let f = pos[0]; if (!f) throw new Error("restore-state <name|file>");
        if (!fs.existsSync(f)) f = path.join(dir, "state", f.replace(/\.json$/, "") + ".json");
        if (!fs.existsSync(f)) throw new Error("no state " + pos[0]);
        state = JSON.parse(fs.readFileSync(f, "utf8"));
        if (state.app !== s.app) throw new Error(`that state is ${state.app}'s, this session runs ${s.app}`);
      }
      await s.closeApp("the old phone is put away");
      s.log("phone", cmd === "new-phone" ? "a new phone: the app freshly installed, nothing in it" : "a new phone holding " + pos[0]);
      await s.newPhone({ seed: "empty", state });
      return after(s, [`${head(s)} ${cmd === "new-phone" ? "a new phone with the app freshly installed (files/ still has what you saved before)" : "a new phone with the saved storage of " + pos[0]}`]);
    }
    case "note": case "friction": { const t = pos.join(" "); if (!t) throw new Error("note <what happened>"); s.log("friction", t); return `${head(s)} noted`; }
    case "log": return tail(path.join(dir, "log.txt"), +pos[0] || 30);
    case "dev-eval": { await need(); const js = pos.join(" "); s.log("dev-eval", js.slice(0, 200)); const r = await s.page.evaluate(`(async () => { ${/\breturn\b/.test(js) ? js : "return (" + js + ")"} })()`); return JSON.stringify(r, null, 1); }
    case "help": return HELP;
    default: throw new Error(`no command "${cmd}"\n` + HELP);
  }
}

module.exports = { parse, durMs, run, HELP, SIM_DIR };
if (require.main === module) cli().catch((e) => { console.error("⚠️ " + (e && e.message ? e.message : e)); process.exit(1); });
