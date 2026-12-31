// E12 Corkbark's daily reminder (LocalNotifications mocked: c-lib.js): the right animals at the right time, Away Dates,
// archived / deleted animals, One Per Animal, permissions refused and later turned off, a tap and the buttons from a warm
// and a cold start.
//   TZ=America/Phoenix REPO=<checkout> node c-rem.js
const { cork } = require("./c-lib");
const log = (...a) => console.log(...a);
const ok = (c, m, x = "") => { log(`${c ? "✓" : "✗"} ${m}${x ? ` | ${x}` : ""}`); return c; };
const remOn = async (t) => { await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(120); };
const idOf = (t, n) => { const a = t.R.model.active.concat(t.R.model.archived).find((x) => x.name === n); return a ? a.id : null; };
const openAnimal = async (t, n) => { await t.click('[data-act="tab"][data-t="animals"]'); await t.click(t.$$('[data-act="animal"]').find((b) => b.textContent.includes(n))); };
const details = async (t) => { const b = t.$$('[data-act="atab"]').find((x) => /details/i.test(x.dataset.v || x.textContent)); if (b) await t.click(b); };
(async () => {
  // ---- 1: three snakes, Away Dates, archive and remove ----
  {
    const t = await cork("2027-01-04T06:00:00");
    await t.addAnimal("Ash", { a_feed: "7", a_lastfed: "2026-12-30" }); // due Jan 6
    await t.addAnimal("Bo", { a_feed: "10", a_lastfed: "2026-12-31" }); // due Jan 10
    await t.addAnimal("Cy", { a_feed: "3", a_lastfed: "2027-01-03" }); // due Jan 6, every 3
    await remOn(t);
    log("#### 1. Corkbark: plan on Mon Jan 4, 6 AM (8 AM reminders)\n  " + t.pend().join("\n  "));
    ok(t.ln.list().every((n) => /T08:00$/.test(n.extra.wall) && new Date(n.schedule.at).getHours() === 8), "every reminder at 8 AM local");
    ok(t.ln.list()[0] && t.ln.list()[0].extra.wall.startsWith("2027-01-06"), "nothing Jan 4-5 (nothing due), first on Jan 6");
    // Away Dates: Leave Jan 8, Back Jan 12 (away Jan 8-11)
    t.R.db.settings.sitter = { from: "2027-01-08", to: "2027-01-12" }; t.R.refresh(); await t.R.scheduleReminders();
    log("  with Away Dates Leave Jan 8, Back Jan 12:\n  " + t.pend().join("\n  "));
    const trip = t.ln.list().filter((n) => n.extra.wall >= "2027-01-08" && n.extra.wall < "2027-01-12");
    ok(!trip.length, "no reminder on a trip day (Jan 8-11)", trip.map((n) => `${n.extra.wall} ${n.title}: ${n.body}`).join(" ‖ "));
    const back = t.ln.list().find((n) => n.extra.wall.startsWith("2027-01-12"));
    ok(back && /Ash|Bo|Cy/.test(back.body), "the Back day names what came due on the trip", back && back.body);
    t.R.db.settings.sitter = null; t.R.refresh(); await t.R.scheduleReminders();
    // archive Bo
    await openAnimal(t, "Bo"); await details(t);
    const ar = () => t.$(`[data-act="archive"][data-id="${idOf(t, "Bo")}"]`);
    if (ar()) { await t.click(ar()); await t.click(ar()); }
    await t.sleep(150);
    ok(t.R.model.archived.some((a) => a.name === "Bo"), "Bo archived through 🗃️ Archive");
    ok(!t.ln.list().some((n) => /\bBo\b/.test(n.body + n.title)), "nothing planned for archived Bo", t.pend().filter((l) => /\bBo\b/.test(l)).join(" ‖ "));
    // and Cy taken off the phone (🗑️ Delete Animal, tapped twice)
    await openAnimal(t, "Cy"); await details(t);
    const cyId = idOf(t, "Cy"), dl = () => t.$(`[data-act="delanimal"][data-id="${cyId}"]`);
    if (dl()) { await t.click(dl()); await t.click(dl()); }
    await t.sleep(150);
    ok(!t.R.model.active.some((a) => a.name === "Cy"), "Cy gone from the phone");
    ok(!t.ln.list().some((n) => /\bCy\b/.test(n.body + n.title)), "nothing planned for Cy", t.pend().filter((l) => /\bCy\b/.test(l)).join(" ‖ "));
    // notifications turned off in the phone's settings after reminders were on
    t.ln.perm = "denied"; t.R.refresh(); t.R.render(); await t.R.scheduleReminders();
    await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
    const card = t.$$(".card").find((c) => /Daily Reminder/.test(c.textContent));
    const words = card ? card.textContent.replace(/\s+/g, " ").trim() : "?";
    log(`  notifications turned off in Android Settings; Settings › Daily Reminder reads: "${words.slice(0, 260)}"; reminders still handed to the plugin while blocked: ${t.ln.blocked || 0} times`);
    ok(/blocked|allow notifications|turned off for|notifications are off/i.test(words), "Corkbark says notifications are blocked (Siphon does)");
    t.w.close();
  }
  // ---- 2: refused when turning on, then allowed later ----
  {
    const t = await cork("2027-01-04T06:00:00", { perm: "prompt", answer: "denied" });
    await t.addAnimal("Ash", { a_feed: "7", a_lastfed: "2026-12-30" });
    await remOn(t);
    log(`\n#### 2. refused at Turn On: toast "${t.toast()}"; remind ${JSON.stringify(t.R.db.settings.remind || null)}; pending ${t.ln.list().length}`);
    t.ln.perm = "granted";
    t.R.refresh(); t.R.render(); await t.R.scheduleReminders();
    ok(!t.ln.list().length, "nothing set by itself once allowed in Settings (the keeper taps On again)");
    await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(120);
    ok(t.ln.list().length > 0, `allowed, then On: set (${t.toast()})`);
    t.w.close();
  }
  // ---- 3: One Per Animal, the buttons and a tap, warm and cold ----
  {
    const t = await cork("2027-01-06T06:00:00");
    await t.addAnimal("Ash", { a_feed: "7", a_lastfed: "2026-12-30" });
    await t.addAnimal("Bo", { a_feed: "7", a_lastfed: "2026-12-30" });
    await remOn(t); await t.click('[data-act="remeach"][data-v="1"]'); await t.sleep(120);
    log("\n#### 3. One Per Animal, Wed Jan 6:\n  " + t.pend().slice(0, 4).join("\n  "));
    const ash = t.ln.list().find((n) => n.extra.animal === idOf(t, "Ash") && n.extra.wall.startsWith("2027-01-06"));
    const boNote = JSON.parse(JSON.stringify(t.ln.list().find((n) => n.extra.animal === idOf(t, "Bo") && n.extra.wall.startsWith("2027-01-06"))));
    t.setNow(new Date("2027-01-06T08:05:00").getTime()); t.R.refresh(); t.R.render();
    const n0 = t.R.model.logs.length;
    await t.ln.tap(ash, "fed"); await t.sleep(300);
    ok(t.R.model.logs.length === n0 + 1, `warm: Fed on Ash's reminder logs one feed (${t.toast()})`);
    await t.ln.tap(ash, "fed"); await t.sleep(300);
    ok(t.R.model.logs.length === n0 + 1, "the same press handed over again logs nothing");
    await t.ln.tap(ash, "tap"); await t.sleep(150);
    ok(t.ui().tab === "animals" && t.ui().animal === idOf(t, "Ash"), `warm: a tap opens Ash's page (tab ${t.ui().tab})`);
    const sum = t.ln.list().find((n) => n.groupSummary);
    if (sum) { await t.ln.tap(sum, "tap"); await t.sleep(150); ok(t.ui().tab === "today", `warm: a tap on the day's summary opens Today (tab ${t.ui().tab})`); }
    const saved = t.dump(); t.w.close();
    // cold start: Bo's Fed pressed with Corkbark closed; the plugin hands it over once the listener is added
    const c = await cork("2027-01-06T08:10:00", { store: saved, cold: { actionId: "fed", notification: boNote } });
    await c.sleep(500);
    const fedBo = c.R.model.logs.filter((l) => l.d.type === "feed" && l.d.animalId === idOf(c, "Bo") && l.d.date === "2027-01-06").length;
    log("  feeds now: " + JSON.stringify(c.R.model.logs.filter((l) => l.d.type === "feed").map((l) => [l.d.date, Object.keys(l.d).join("/"), l.summary || l.name])));
    ok(fedBo === 1, `cold start: Bo's Fed logs one feed (${c.toast()}; tab ${c.ui().tab})`);
    c.w.close();
    const c2 = await cork("2027-01-06T08:12:00", { store: saved, cold: { actionId: "tap", notification: boNote } }); await c2.sleep(500);
    ok(c2.ui().tab === "animals" && c2.ui().animal === idOf(c2, "Bo"), `cold start: a tap opens Bo's page (tab ${c2.ui().tab})`);
    c2.w.close();
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
