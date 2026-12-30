#!/usr/bin/env node
// The harness's own proof (not a persona): every app from empty and from a seeded collection, 5 simulated days each, all
// six sessions at once, driven only through scripts/sim/drive.js as a persona would. Checks that the day moves on, that
// due dates move with it, that storage lasts across app restarts, notifications, Pro running out, a phone swap through
// the app's own backup (Corkbark) and through a harness snapshot (Leaflitter), the phone variants, and that the
// sessions don't touch each other. Writes nothing in the repo: everything is under $SIM_DIR/smoke-*.
//   SIM_DIR=/some/tmp/dir node scripts/sim/smoke.js            (about 4-6 minutes)
"use strict";
const { execFile } = require("child_process");
const fs = require("fs"), path = require("path");
const DRIVE = path.join(__dirname, "drive.js"), SEEDS = path.join(__dirname, "seeds");
const SIM_DIR = require("./drive.js").SIM_DIR;

const sh = (sess, ...args) => new Promise((res) => execFile(process.execPath, [DRIVE, sess, ...args], { env: { ...process.env, SIM_DIR }, maxBuffer: 1 << 24, timeout: 600e3 }, (e, out, err) => res({ ok: !e, out: String(out) + String(err) })));
const fails = [], notes = [];
const check = (sess, ok, what) => { (ok ? notes : fails).push(`${ok ? "ok  " : "FAIL"} ${sess}: ${what}`); };
const must = async (sess, ...a) => { const r = await sh(sess, ...a); if (!r.ok) throw new Error(`${sess} ${a.join(" ")}:\n${r.out}`); return r.out; };
const evalJ = async (sess, js) => JSON.parse(await must(sess, "dev-eval", js));

// one session's five days. watch: a regexp on the screen text (of the tab `tab`) whose number should grow by a day a day
async function fiveDays({ sess, app, seed, watch, tab, extra }) {
  await sh(sess, "stop");
  const t0 = Date.now();
  await must(sess, "start", app, "--seed", seed, ...(extra || []));
  check(sess, true, `started in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const first = await must(sess, "text");
  check(sess, first.split("\n").length > 5, `day 1 screen has words (${first.split("\n")[2] || ""} …)`);
  await sh(sess, "tap", "Skip"); // (Siphon's Quick Tips, where they show)
  let base = null;
  const read = async () => { if (tab) await sh(sess, "tap", tab); const t = await must(sess, "text", "--all"); return new Map([...t.matchAll(new RegExp(watch.source, "g"))].map((m) => [m[1].trim(), +m[2]])); };
  if (watch) { const m = await read(); const [who, n] = [...m][0] || []; base = who ? { who, n } : null; check(sess, !!base, `day 1: found a due item to follow ${base ? `(${base.who}: ${base.n}d)` : ""}`); }
  const clock = [];
  for (let d = 1; d <= 5; d++) {
    await must(sess, "screenshot", "day" + d);
    clock.push(await evalJ(sess, "new Date().toLocaleDateString('en-CA')"));
    if (d < 5) await must(sess, "next-day", d % 2 ? "19:30" : "08:00");
  }
  const st = await must(sess, "status");
  check(sess, /day 5 —/.test(st), "day 5 reached: " + st.split(";")[0]);
  const days = clock.map((c) => Date.parse(c + "T00:00:00Z") / 864e5);
  check(sess, days.every((x, i) => i === 0 || x - days[i - 1] === 1), "the app's own calendar moved one day each day: " + clock.join(" "));
  if (watch && base) {
    const n = (await read()).get(base.who);
    check(sess, n === base.n + 4, `due date moved with the clock: ${base.who} ${base.n}d overdue on day 1 → ${n}d on day 5 (expected ${base.n + 4})`);
  }
  const shots = fs.readdirSync(path.join(SIM_DIR, sess, "shots")).length;
  check(sess, shots >= 5, `${shots} screenshots in ${path.join(SIM_DIR, sess, "shots")}`);
  const log = fs.readFileSync(path.join(SIM_DIR, sess, "log.txt"), "utf8");
  const errs = log.split("\n").filter((l) => /\] (CONSOLE|ERROR):/.test(l));
  check(sess, true, `${log.split("\n").length - 1} log lines, ${errs.length} console/harness errors${errs.length ? ": " + errs.slice(0, 3).join(" | ").slice(0, 300) : ""}`);
}

async function main() {
  fs.mkdirSync(SIM_DIR, { recursive: true });
  const T0 = Date.now();
  // the six sessions, all at once
  const jobs = [
    { sess: "smoke-reptile-empty", app: "reptile", seed: "empty" },
    { sess: "smoke-reptile-15", app: "reptile", seed: path.join(SEEDS, "reptile-15.json"), extra: ["--pro", "lifetime", "--notif", "allow"], tab: "Today", watch: /\[\d+\] button "([^"\n]+?) Feed Overdue (\d+)d/ },
    { sess: "smoke-isopod-empty", app: "isopod", seed: "empty" },
    { sess: "smoke-isopod-25", app: "isopod", seed: path.join(SEEDS, "isopod-25.json"), extra: ["--pro", "monthly"], tab: "Today", watch: /\[\d+\] button "([^"\n]+?) Protein Overdue (\d+)d"/ },
    { sess: "smoke-siphon-empty", app: "siphon", seed: "empty" },
    { sess: "smoke-siphon-6", app: "siphon", seed: path.join(SEEDS, "siphon-6.json"), watch: /\[\d+\] button "([^",\n]+), \d+ gal, Water Change Overdue (\d+)d"/ },
  ];
  await Promise.all(jobs.map((j) => fiveDays(j).catch((e) => fails.push(`FAIL ${j.sess}: ${e.message.slice(0, 600)}`))));
  const meta = jobs.map((j) => { try { return JSON.parse(fs.readFileSync(path.join(SIM_DIR, j.sess, "session.json"), "utf8")); } catch (e) { return {}; } });
  const ports = meta.map((m) => m.port), pids = meta.map((m) => m.pid);
  check("all", new Set(ports).size === jobs.length && new Set(pids).size === jobs.length, `six sessions ran at once on their own ports ${ports.join(", ")} and processes ${pids.join(", ")}`);

  // the sessions kept apart: the empty Corkbark still has no animals although the seeded one beside it has 15
  const empty = await evalJ("smoke-reptile-empty", "window.__reptile.db.lists.animals.length");
  const full = await evalJ("smoke-reptile-15", "window.__reptile.db.lists.animals.length");
  check("all", empty === 0 && full === 15, `same app, two phones: the empty Corkbark has ${empty} animals, the seeded one ${full}`);

  // Corkbark: notifications came while the app was closed; one tapped (Fed); then a phone swap through the app's own backup
  {
    const s = "smoke-reptile-15";
    const n = await must(s, "notifications");
    check(s, /shown so far \(0/.test(n) === true, "no reminders shown before turning Daily Reminder on (they're off by default)");
    await must(s, "tap", "@" + (await refOf(s, "More", true)));
    await must(s, "tap", "Settings");
    await must(s, "tap", "@" + (await refOf(s, "On", false, true)));
    await must(s, "next-day", "09:00");
    const n2 = await must(s, "notifications");
    const m = /\[(\d+)\] (\w+): 1 Thing Due Today/.exec(n2.split("shown so far")[1] || "");
    check(s, !!m, `reminders showed at 8 AM while the app was closed${m ? ` (e.g. "${m[2]}: 1 Thing Due Today")` : ""}`);
    if (m) { const r = await must(s, "tap-notification", m[1], "fed"); check(s, /Logged: \w+ Fed/.test(r), "tapping a reminder's Fed button logged the feed: " + (/(Logged: [^\n]*)/.exec(r) || [""])[0]); }
    await must(s, "tap", "@" + (await refOf(s, "More", true)));
    await must(s, "tap", "Backup & Restore");
    const b = await must(s, "tap", "Save Backup File");
    const f = (/saved to the phone's Downloads: (\S+)/.exec(b) || [])[1];
    check(s, !!f && fs.existsSync(f), "Save Backup File landed in files/: " + f);
    await must(s, "new-phone");
    const a0 = await evalJ(s, "window.__reptile.db.lists.animals.length");
    await must(s, "tap", "Restore From A Backup");
    await must(s, "tap", "Restore From A File");
    await must(s, "pick-file", f);
    await must(s, "tap", "@" + (await refOf(s, "Restore", false, true)));
    const a1 = await evalJ(s, "window.__reptile.db.lists.animals.length");
    check(s, a0 === 0 && a1 === 15, `phone swap through the app's backup: the new phone had ${a0} animals, after Restore ${a1}`);
  }
  // Leaflitter: storage lasts across close/reopen; a harness snapshot carried to a new phone
  {
    const s = "smoke-isopod-25";
    const k = "Object.keys(localStorage).length";
    const before = await evalJ(s, k);
    await must(s, "reopen");
    check(s, (await evalJ(s, k)) === before, `storage kept across close and reopen (${before} keys)`);
    await must(s, "export-state", "swap");
    await must(s, "restore-state", "swap");
    const txt = await must(s, "text");
    check(s, /\b25\b/.test(txt.split("── tappable")[0]), "restore-state: the new phone shows 25 colonies");
  }
  // Siphon: Pro (6 tanks) running out: a subscription cancelled, ending in 2 days
  {
    const s = "smoke-siphon-6";
    await must(s, "pro", "sub:2");
    await must(s, "reopen");
    const on = await evalJ(s, "window.SiphonPro.active");
    const r = await must(s, "advance", "3d");
    const off = await evalJ(s, "window.SiphonPro.active");
    check(s, on === true && off === false, `Pro ran out with the clock: Pro ${on} → ${off}; the app said: ${(/toast: ([^\n]*Pro[^\n]*)/.exec(r) || ["", "(no toast)"])[1].slice(0, 120)}`);
  }
  // the phone variants: an iPhone build, large screen, 200% text, dark, offline (Siphon) and a small Android (Leaflitter)
  {
    const s = "smoke-variant-ios";
    await sh(s, "stop");
    await must(s, "start", "siphon", "--flavour", "ios", "--size", "large", "--text", "200", "--dark", "--offline", "--seed", path.join(SEEDS, "siphon-betta.json"));
    const v = await evalJ(s, "({ p: Capacitor.getPlatform(), ios: !!window.SiphonIOS, w: innerWidth, h: innerHeight, fs: getComputedStyle(document.documentElement).fontSize, dark: matchMedia('(prefers-color-scheme: dark)').matches, online: navigator.onLine, pro: SiphonPro.reason })");
    check(s, v.p === "ios" && v.ios && v.w === 430 && v.fs === "32px" && v.dark && v.online === false && v.pro !== "test", "iPhone build " + JSON.stringify(v));
    await must(s, "screenshot", "ios-large-200");
    const back = await sh(s, "back");
    check(s, /no back button/.test(back.out), "an iPhone has no back button (said so)");
    await must(s, "stop");
    const s2 = "smoke-variant-small";
    await sh(s2, "stop");
    await must(s2, "start", "isopod", "--size", "small", "--seed", path.join(SEEDS, "isopod-1.json"));
    const w = await evalJ(s2, "[innerWidth, innerHeight, Capacitor.getPlatform()]");
    check(s2, w[0] === 360 && w[1] === 780 && w[2] === "android", "small Android " + JSON.stringify(w));
    const bk = await must(s2, "back");
    check(s2, /back button/.test(bk), "Android back button handled");
    await must(s2, "screenshot", "small");
    await must(s2, "stop");
  }
  for (const j of jobs) await sh(j.sess, "stop");
  console.log(notes.concat(fails).join("\n"));
  console.log(`\n${fails.length ? fails.length + " FAILED" : "all passed"} (${((Date.now() - T0) / 1000).toFixed(0)} s); everything is in ${SIM_DIR}/smoke-*`);
  process.exit(fails.length ? 1 : 0);
}
// the [N] of a tappable thing by its exact label (last: the last one, e.g. the bottom nav's More; all: the whole page)
async function refOf(sess, label, last = false, all = false) {
  const t = await must(sess, "text", ...(all ? ["--all"] : []));
  const refs = [...t.matchAll(/^\[(\d+)\] \S+ "([^"]*)"/gm)].filter((m) => m[2] === label).map((m) => m[1]);
  if (!refs.length) throw new Error(`${sess}: no "${label}" on screen:\n${t.slice(0, 1500)}`);
  return last ? refs[refs.length - 1] : refs[0];
}
main().catch((e) => { console.error(e); process.exit(1); });
