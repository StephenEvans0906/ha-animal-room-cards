// Isopod app (test955): phone reminders. Off until turned on in More → Daily Reminder (asks for notification permission;
// blocked says how to allow it); then one reminder on each of the next 14 days that has something due, at the chosen time,
// naming the colonies; redone after every change; turned off, none are left. Also: the phone layout's rules (safe-area
// insets, 48 px tap targets, more columns on a Fold) and Title Case on the app's own buttons and headings.
const { boot, check, done, tick, read } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  await a.w.IsoApp.samples(); await tick(1200);
  check(a.pending.size === 0, "reminders off at first: none scheduled");
  await a.tab("more");
  check(/Daily Reminder/.test(a.$('[data-app="reminders"]').textContent) && /Off/.test(a.$('[data-app="reminders"]').textContent), "More shows Daily Reminder: Off");
  await a.click('[data-app="reminders"]');
  const d = a.w.document;
  check(d.getElementById("remtog").textContent === "Turn Reminders On" && /Reminders are off/.test(d.getElementById("remnext").textContent), "sheet: off");
  d.getElementById("remtog").click(); await tick(200);
  check(/Reminders On: 9:00 AM/.test(a.toast()), "turned on, says when");
  const list = [...a.pending.values()].sort((x, y) => x.schedule.at - y.schedule.at);
  check(list.length >= 1 && list.length <= 60 && list.every((n) => n.schedule.at.getHours() === 9 && n.schedule.at.getTime() > a.w.Date.now()), "reminders at 9:00 AM, in the future, within the 60-reminder budget (one per colony a day)");
  // (one per colony a day since the per-item reminders, 0fd2a763: "🪲 Dairy Cow: 1 Job Today" / "Misting: Dairy Cow", under
  // Android's "Leaflitter · 3 Colonies To Tend"; a day past the budget gets one "🪲 3 Colonies To Tend Today")
  const per = list.filter((n) => !n.groupSummary && !(n.extra && n.extra.nudge)), who = (n) => (n.title.match(/^🪲 (.+): \d+ Jobs? Today$/) || [])[1];
  // (since 1.0.4 one a day by default, test5952: "🪲 3 Colonies To Tend: Misting 3 · …" / "Misting: Dairy Cow, …")
  check(per.length && per.every((n) => (who(n) && n.body.includes(`: ${who(n)}`)) || /^🪲 \d+ Colon(y|ies) To Tend( Today|: )/.test(n.title)) && per.some((n) => /Misting: /.test(n.body)), "each names what's due");
  // a change redoes them: a misting logged today moves that colony's next reminder
  const before = JSON.stringify(list.map((n) => [n.id, n.body]));
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Misted & Fed", date: "2026-12-12" } });
  await tick(1300);
  check(JSON.stringify([...a.pending.values()].sort((x, y) => x.schedule.at - y.schedule.at).map((n) => [n.id, n.body])) !== before, "reminders redone after a change");
  // time change
  await a.click('[data-app="reminders"]');
  const sel = d.getElementById("remtime"); sel.value = "19:00"; sel.dispatchEvent(new a.w.Event("change")); await tick(200);
  check([...a.pending.values()].every((n) => n.schedule.at.getHours() === 19) && /7:00 PM/.test(a.toast()), "time changed to 7:00 PM");
  d.getElementById("remtog").click(); await tick(200);
  check(a.pending.size === 0 && /Reminders Off/.test(a.toast()), "turned off: none left");

  const b = await boot({ notify: "denied" });
  await b.tab("more"); await b.click('[data-app="reminders"]');
  b.w.document.getElementById("remtog").click(); await tick(200);
  check(/Blocked: Allow Notifications/.test(b.toast()) && b.pending.size === 0, "blocked notifications: says how to allow them");

  // layout rules
  const css = read("apps/isopod/src/isolayout.js");
  check(/var\(--it/.test(css) && /var\(--ib/.test(css) && /var\(--il/.test(css) && /var\(--ir/.test(css), "safe-area insets on every side");
  check(/\.iso-nav button[^}]*min-height: 60px/.test(css) && /\.iso-bar \.ib[^}]*min-height: 48px/.test(css) && /\.iso-fab[^}]*min-height: 56px/.test(css), "tap targets 48 px or more");
  check(/@media \(min-width: 600px\)[^}]*repeat\(3/.test(css) && /@media \(min-width: 900px\)[^}]*repeat\(4/.test(css), "more columns on wide screens (Fold open, tablets)");
  // Title Case on the app's own buttons, tabs and headings
  const c = await boot(); await c.w.IsoApp.samples(); await tick(300);
  const bad = [];
  for (const t of ["colonies", "today", "log", "money", "more"]) {
    await c.tab(t);
    for (const el of c.$$(".iso-bar h1, .iso-bar .ib, .iso-nav .tl, .iso-card h2, .iso-btn, .iso-row .go, .iso-empty h2, .iso-more .nm")) {
      const txt = (el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : el.childNodes[0] ? el.childNodes[0].textContent : el.textContent).replace(/[^\p{L}\p{N} /+()'’-]/gu, "").trim();
      const words = txt.split(/\s+/).filter((w) => /^\p{L}/u.test(w) && !/^(of|a|an|the|and|or|to|in|on|for|at|by|from|with|as)$/.test(w));
      if (words.some((w) => w[0] !== w[0].toUpperCase())) bad.push(`${t}: ${txt}`);
    }
  }
  check(!bad.length, `Title Case on the app's labels${bad.length ? `: ${bad.slice(0, 6).join(" | ")}` : ""}`);
  done("test955");
})().catch((e) => { console.error(e); process.exit(1); });
