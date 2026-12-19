// Z4 step 9: Phone Reminders across the upgrade. Build N (a test build: Pro) on its own data turns Phone Reminders on
// (9:00); this build then starts on the same files and the same WebView localStorage (where the setting lives).
// Expected: reminders stay on, the old notifications are replaced (not doubled), the button and status still read right.
// Run: REPO=<checkout> node OUT/repro/reminders.js 83|82
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { click, tick, say, P, J, text, clone } = L;
const { problems, flag, prompts } = require("./z4");
const N = Number(process.argv[2] || 83);
(async () => {
  const ST = P(fs.readFileSync(path.join(L.OUT, "out", `state-b${N}.json`), "utf8"));
  L.setClock("2026-12-13T07:00:00");
  const bj = (n) => ({ number: n, commit: "0000000", date: "2026-12-19" });
  const files = clone(ST.files);
  const o = await L.boot({ read: L.buildReader(N), files, idb: clone(ST.idb), label: `b${N}`, buildJson: bj(N) });
  click(o, "dataopen", o.w.document); await tick(300);
  click(o, "remtoggle", o.w.document); await tick(3000);
  say(`build ${N}: ${text(o.$a("remtoggle"))} | ${text(o.$a("remstatus"))} | scheduled ${o.notif.scheduled.length}: ${J(o.notif.scheduled.map((n) => `${n.id}@${new Date(n.schedule.at).toISOString().slice(5, 16)} ${n.body}`).slice(0, 4))}`);
  const ls = o.lsDump();
  const pend0 = [...o.notif.pending.values()];
  say(`  build ${N} leaves ${pend0.length} pending (Android keeps them across an app update)`);
  // this build on the same phone; the plugin starts with build N's pending notifications
  const h = await L.boot({ read: L.buildReader("new"), files, idb: o.idbs, label: "new", ls, buildJson: bj(86), pending: pend0 });
  await tick(3500);
  click(h, "dataopen", h.w.document); await tick(300);
  const now = [...h.notif.pending.values()];
  say(`this build: ${text(h.$a("remtoggle"))} | ${text(h.$a("remstatus"))}`);
  say(`  pending now ${now.length}: ${J(now.map((n) => `${n.id}@${new Date(n.schedule.at).toISOString().slice(5, 16)} ${n.body}`).slice(0, 4))}`);
  const stale = now.filter((n) => pend0.includes(n)); say(`  build ${N}'s own notifications still pending: ${stale.length}; ids doubled: ${now.length - new Set(now.map((n) => n.id)).size}`);
  if (!/Turn Off/.test(text(h.$a("remtoggle")))) flag("BROKEN", "reminders were turned off by the upgrade");
  if (stale.length) flag("CHECK", `${stale.length} of build ${N}'s notifications left in place (old wording)`);
  say(`  prompts ${J(prompts(h, "rem"))} errors ${J(h.errors)}`);
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", `reminders-b${N}.txt`), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
