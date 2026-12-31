// E12 Leaflitter's nightly reminder (LocalNotifications mocked: l-boot.js): the right colonies at the right time, an
// archived colony, One Per Colony with its buttons and a tap from a warm and a cold start, notifications turned off after
// reminders were on, a restore with notifications blocked. E2 #1 (dueByDay) is looked at for how far it reaches.
//   TZ=America/Phoenix REPO=<checkout> node l-rem.js
const L = require("./l-boot");
const J = JSON.stringify;
const log = (...a) => console.log(...a);
const ok = (c, m, x = "") => { log(`${c ? "✓" : "✗"} ${m}${x ? ` | ${x}` : ""}`); return c; };
const bin = (name, last, every, extra = {}) => ({ uid: `u-${name}`, summary: name, status: "needs_action", description: J({ id: `bin-${name}`, added: "2024-02-29", last_care: last, protein: "2027-01-02", calcium: "2026-12-30", topup: "2026-12-20", count: 20, v: 1, every: { mist: every, protein: 7, calcium: 14, topup: 60 }, ...extra }) });
const LS = { "isopod/remind": "on", "isopod/remindAt": "19:30" };
const show = (h) => h.lf().map((n) => `${n.extra.wall.replace("T", " ")} ${n.title} | ${n.body}${n.actionTypeId ? ` [${n.actionTypeId}]` : ""}${n.extra.bin ? ` bin=${n.extra.bin}` : ""}${n.groupSummary ? " (summary)" : ""}`);
(async () => {
  const files0 = () => ({ "fishroom/tanks.json": J([bin("Rubber Ducky", "2027-01-03", 2), bin("Zebra", "2027-01-04", 3), bin("Old Line", "2026-12-01", 2, { archived: true })]), "fishroom/log.json": "[]" });
  // ---- 1: the plan, an archived colony ----
  {
    const files = files0();
    const h = await L.boot({ files, now: "2027-01-04T10:00:00", ls: LS }); await h.tick(1500);
    log("#### 1. Leaflitter: plan on Mon Jan 4, 10 AM (7:30 PM reminders)\n  " + show(h).join("\n  "));
    ok(h.lf().every((n) => new Date(n.schedule.at).getHours() === 19 && new Date(n.schedule.at).getMinutes() === 30), "every reminder at 7:30 PM local");
    ok(!h.lf().some((n) => /Old Line/.test(n.title + n.body)), "nothing for the archived colony");
    // E2 #1, the reach: a colony whose misting comes due tomorrow, never done
    const p = h.w.IsoApp.remPlan(), jan5 = p.find((n) => n.extra.day === "2027-01-05"), jan7 = p.find((n) => n.extra.day === "2027-01-07"), jan8 = p.find((n) => n.extra.day === "2027-01-08");
    log(`  E2 #1 reach: Rubber Ducky's misting comes due Jan 5; reminders Jan 5 "${jan5 && jan5.body}", Jan 7 "${jan7 && jan7.body}", Jan 8 "${jan8 && jan8.body}"`);
    // notifications turned off in the phone's settings after reminders were on
    h.lnState.perm = "denied"; h.resumes.forEach(([ev, fn]) => { if (ev === "resume") fn(); }); await h.tick(800);
    const row = h.w.IsoApp.info().reminders; await h.w.IsoApp.action("reminders"); await h.tick(300);
    const sh = h.sheet();
    log(`  notifications turned off in Android Settings, back in Leaflitter; More › Daily Reminder row: "${row}"; the sheet: "${sh.replace(/\s+/g, " ").slice(0, 300)}"; handed to the plugin while blocked: ${h.lnState.blocked}`);
    ok(/blocked|allow notifications|notifications are off/i.test(sh + row), "Leaflitter says notifications are blocked (Siphon does)");
  }
  // ---- 2: One Per Colony: Misted + Fed warm and cold, a tap ----
  {
    const files = files0();
    const h = await L.boot({ files, now: "2027-01-05T10:00:00", ls: { ...LS, "isopod/remEach": "1" } }); await h.tick(1500);
    log("\n#### 2. One Per Colony, Tue Jan 5:\n  " + show(h).filter((l) => l.startsWith("2027-01-05")).join("\n  "));
    const rd = h.lf().find((n) => n.extra.day === "2027-01-05" && n.extra.bin === "Rubber Ducky");
    const keepLs = {}; for (let i = 0; i < h.w.localStorage.length; i++) { const k = h.w.localStorage.key(i); keepLs[k] = h.w.localStorage.getItem(k); }
    h.setNow("2027-01-05T19:35:00"); await h.tick(200);
    const n0 = h.logs().length;
    await h.lnTap(rd, "tend"); await h.tick(900);
    ok(h.logs().length === n0 + 1, `warm: Misted + Fed on Rubber Ducky's reminder logs it once (${h.toast()})`);
    await h.lnTap(rd, "tend"); await h.tick(900);
    ok(h.logs().length === n0 + 1, "the same press handed over again logs nothing");
    await h.lnTap(rd, "tap"); await h.tick(400);
    const st = h.card()._state; ok(st.open || /Rubber Ducky/.test(h.text().slice(0, 300)), `warm: a tap opens Rubber Ducky (open ${st.open}, tab ${st.tab})`);
    const sum = h.lf().find((n) => n.groupSummary); if (sum) { await h.lnTap(sum, "tap"); await h.tick(400); ok(h.card()._state.tab === "today", `warm: a tap on the summary opens Today (tab ${h.card()._state.tab})`); }
    // cold start: Zebra's Done / Misted + Fed pressed with Leaflitter closed
    const zb = JSON.parse(J(h.lf().find((n) => n.extra.bin === "Zebra" && n.actionTypeId) || h.lf().find((n) => n.extra.bin === "Zebra")));
    const act = zb.actionTypeId === "lf-mist" ? "tend" : "done";
    const files2 = JSON.parse(J(h.files));
    const c = await L.boot({ files: files2, now: `${zb.extra.day}T19:40:00`, ls: keepLs, cold: { actionId: act, notification: zb } }); await c.tick(2500);
    const zl = c.logs().filter((l) => /Zebra/.test(l.summary) && (l.d.date || "") === zb.extra.day);
    ok(zl.length === 1, `cold start: ${act} on Zebra's ${zb.extra.day} reminder logs once (${c.toast()}; open ${c.card()._state.open})`, J(zl.map((l) => l.summary)));
    const c2 = await L.boot({ files: JSON.parse(J(h.files)), now: `${zb.extra.day}T19:41:00`, ls: keepLs, cold: { actionId: "tap", notification: zb } }); await c2.tick(2500);
    ok(!!c2.card()._state.open, `cold start: a tap opens Zebra (open ${c2.card()._state.open}, tab ${c2.card()._state.tab})`);
  }
  // ---- 3: a restore on a phone that blocks notifications ----
  {
    const h = await L.boot({ files: files0(), now: "2027-01-05T10:00:00", ls: LS }); await h.tick(1200);
    const doc = h.w.IsoApp.backupDoc ? h.w.IsoApp.backupDoc() : null;
    const n = await L.boot({ files: { "fishroom/tanks.json": "[]", "fishroom/log.json": "[]" }, now: "2027-01-05T10:05:00", notify: "denied" }); await n.tick(1000);
    const r = doc && n.w.IsoApp.readBackup ? await n.w.IsoApp.readBackup(J(doc)) : null;
    log(`\n#### 3. restore on a new phone that blocks notifications: backup remind ${J(doc && doc.remind)}; read ok ${r && r.ok}`);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
