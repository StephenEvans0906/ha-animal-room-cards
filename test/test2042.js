// Away Dates in the app (test2042): a whole-room trip (Dec 15 – Dec 22, today Dec 20) saved with Undo; while away nothing
// shows Late (status, gear, feeding: Due), Today's rows say "Sitter" and are never Overdue, Today has the "Away Until"
// card; phone reminders pause on trip days (dueSchedule, the reminder tasks for a trip day), the widget's rows today are
// never late. A trip for chosen tanks only touches those. After the trip: overdue days on it don't count, and Today shows
// Welcome Back with what's due until Got It (with Undo). Smart Reminders get the trip's days (card._awayRanges).
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const EXTRA = ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];

(async () => {
  const h = await boot({ extra: EXTRA });
  await seed(h);
  const c = h.card(), A = h.w.ARC.AWAY;
  const tank = (id) => c._model().tanks.find((x) => x.id === id);
  // before: Murder Bowl's water change is 9 days late, Black Rose's 1
  assert.strictEqual(tank("murder-bowl").statusText, "Water Change Overdue 9d");
  assert.ok(c.widgetRows().some((r) => r.late === 9));
  const before = c.dueSchedule(5);
  assert.ok(before.length >= 3 && /Water Change/.test(before[0].text));

  // save a whole-room trip, Undo, save again
  const r1 = await A.save(c, "", { from: "2026-12-15", to: "2026-12-22", room: true, note: "Beach" });
  await h.tick(80);
  assert.ok(r1 && r1.id, "saved");
  assert.strictEqual(h.toast(), "✅ Away Dates Saved: Dec 15 – Dec 22");
  const raws = () => h.recs("tanks").map((x) => x.d);
  assert.ok(raws().every((d) => Array.isArray(d.away) && d.away.length === 1 && d.away[0].room === true && d.away[0].note === "Beach"), "on every tank");
  assert.ok(raws().every((d) => d.fat && d.fat.away > 0), "stamped, so the sync can tell this change");
  await h.tap(h.$("toastact"), 300);
  assert.strictEqual(h.toast(), "↩️ Undone: Trip Removed");
  assert.ok(raws().every((d) => !d.away || !d.away.length), "Undo takes it off every tank");
  assert.strictEqual(tank("murder-bowl").statusText, "Water Change Overdue 9d", "and the model is as before");
  // (Back is the first day home, test2550: Back Dec 23 = away Dec 15-22)
  await A.save(c, "", { from: "2026-12-15", to: "2026-12-23", room: true, note: "Beach" });
  await h.tick(80);

  // away now: nothing Late
  const live = c._model().tanks.filter((t) => !t.archived);
  for (const t of live) {
    assert.notStrictEqual(t.status, "late", `${t.name}: ${t.statusText}`);
    assert.ok(!/Overdue/.test(t.statusText), t.statusText);
    assert.ok(!(t.gear || []).some((g) => g.late), "no gear late");
    assert.notStrictEqual(t.feedStatus, "late");
    assert.ok(t.awayNow && t.awayNow.note === "Beach");
  }
  assert.strictEqual(tank("murder-bowl").statusText, "Water Change Due Today");
  const kit = c.widgetRows(undefined, { kit: true });
  assert.ok(kit.length && kit.every((r) => r.late === 0 && r.sitter && r.extra === "Sitter"), JSON.stringify(kit.map((r) => r.text)));
  assert.ok(c.widgetRows().every((r) => r.late === 0 && r.lateText === "Sitter"), "the widget today: never late");
  // phone reminders pause on trip days (today, Dec 21, Dec 22), back on Dec 23
  const sch = c.dueSchedule(5);
  assert.strictEqual(sch.filter((x) => x.date <= "2026-12-22").length, 0, JSON.stringify(sch));
  assert.ok(sch.some((x) => x.date === "2026-12-23"), "the day back has what's due");
  assert.strictEqual(c.widgetRows("2026-12-21").length, 0, "the reminder's tasks for a trip day: none");
  assert.ok(c.widgetRows("2026-12-21", { kit: true }).every((r) => r.sitter), "Today's Upcoming: Sitter");
  // Smart Reminders are told the trip
  assert.strictEqual(JSON.stringify(c._awayRanges(tank("black-rose"))), '[["2026-12-15","2026-12-22"]]');

  // Today: the trip card, Sitter on rows, never "Overdue"
  c.appTab("today"); await h.render();
  const ban = h.R(".awy.awynow");
  assert.ok(ban, "the away card");
  assert.strictEqual(ban.querySelector("h2").textContent, "✈️ Away · Back Dec 23");
  assert.strictEqual(h.sq(ban.querySelector(".small").textContent), "Whole Room · Beach · Back In 3d");
  assert.ok(!/Overdue/.test(h.R("#today").textContent), "nothing says Overdue");
  assert.ok(h.RA("#today .task:not(.tgroup)").some((x) => /· Sitter/.test(x.textContent)), "a row says Sitter (a group of several tanks opens to rows that do)");
  assert.strictEqual(h.RA(".awy button").map((b) => b.textContent).join("|"), "Edit Away Dates|Pet Sitter Sheet");
  assert.ok(h.RA(".awy button").every((b) => /min-height: 48px/.test(h.R(".apage style").textContent)), "48px buttons");
  await h.tap(h.R("[data-awayopen]"), 80);
  assert.ok(A.isOpen() && h.$("awayov"), "Edit Away Dates opens the screen");
  assert.strictEqual(await h.back(), true); assert.ok(!A.isOpen(), "Back closes it");

  // a chosen-tanks trip: only that tank
  const all = A.tripsOf(c); assert.strictEqual(all.length, 1);
  await A.remove(c, all[0].id); await h.tick(80);
  assert.strictEqual(h.toast(), "✅ Trip Deleted: Dec 15 – Dec 23");
  await A.save(c, "", { from: "2026-12-18", to: "2026-12-21", room: false, ids: ["murder-bowl"] }); await h.tick(80);
  assert.strictEqual(tank("murder-bowl").statusText, "Water Change Due Today");
  assert.strictEqual(tank("black-rose").statusText, "Water Change Overdue 1d", "the other tanks as usual");
  assert.strictEqual(raws().filter((d) => d.away && d.away.length).map((d) => d.id).join(), "murder-bowl");
  assert.ok(c.dueSchedule(1)[0].named.some((l) => /Water Change Due: Black Rose$/.test(l)), "reminders still for Black Rose: " + c.dueSchedule(1)[0].named);
  assert.ok(!c.dueSchedule(1)[0].named.some((l) => /Murder Bowl/.test(l)), "paused for Murder Bowl");
  assert.strictEqual(await A.save(c, "", { from: "2026-12-18", to: "2026-12-21", room: false, ids: [] }), false);
  assert.strictEqual(h.toast(), "⚠️ Not Saved: Pick The Tanks, Or Whole Room");

  // back from a trip (Dec 12 – Dec 18): overdue days on it don't count; Welcome Back on Today
  for (const x of A.tripsOf(c)) await A.remove(c, x.id);
  await A.save(c, "", { from: "2026-12-12", to: "2026-12-19", room: true }); await h.tick(80); // (away Dec 12-18, home Dec 19)
  assert.strictEqual(tank("murder-bowl").statusText, "Water Change Overdue 2d", "due Dec 11: Dec 11 and Dec 19 count, the trip doesn't");
  assert.strictEqual(tank("black-rose").statusText, "Water Change Overdue 1d", "came due on the trip (Dec 19 after): 1 day");
  await h.render();
  const wb = h.R(".awy.awyback");
  assert.ok(wb, "Welcome Back");
  assert.strictEqual(wb.querySelector("h2").textContent, "👋 Welcome Back");
  assert.ok(/^You were away Dec 12 – Dec 18\. \d+ things are due now; the days away don't count as late\.$/.test(h.sq(wb.querySelector(".muted").textContent)), wb.querySelector(".muted").textContent);
  assert.ok(wb.querySelectorAll("li").length >= 2 && /Water Change · Murder Bowl/.test(wb.textContent));
  await h.tap(wb.querySelector("[data-awaygot]"), 80);
  assert.strictEqual(h.toast(), "✅ Welcome Back Hidden");
  assert.ok(!h.R(".awy.awyback"), "hidden");
  await h.tap(h.$("toastact"), 120);
  assert.strictEqual(h.toast(), "↩️ Undone: Welcome Back Shown");
  assert.ok(h.R(".awy.awyback"), "back");
  await h.tap(h.R("[data-awaygot]"), 80);

  // a trip coming soon: a quiet line on Today that opens Away Dates
  await A.save(c, "", { from: "2026-12-27", to: "2026-12-30", room: true }); await h.tick(80); await h.render();
  const soon = h.R(".awy.awysoon button");
  assert.ok(soon && h.sq(soon.textContent) === "✈️ Away Dec 27 – Dec 30 · Whole Room", soon && soon.textContent);
  assert.ok(c.dueSchedule(14).every((x) => x.date < "2026-12-27" || x.date >= "2026-12-30"), "no reminders on those days (Dec 30 is the first day home)");
  console.log("test2042 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
