// Maintenance Days in the app (test2902): More → Maintenance Days (free) opens the screen; Mon + Fri with Closest saves
// to maintdays.json with "✅ Maintenance Days: Mon, Fri · Closest", and the due dates move; Edit Tank's Keep Exact Date
// (shown only while it's on) keeps a tank exact; a Full Backup carries the setting and a restore brings it back (also
// Off); a trip still wins (a moved date on a trip day is never Late); turning every day off says "✅ Maintenance Days Off".
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
const EXTRA = ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];
const NOW = "2026-12-26T10:00:00"; // a Saturday
(async () => {
  const h = await boot({ extra: EXTRA, now: NOW });
  await seed(h);
  const { w, $ } = h, c = h.card(), R = () => c.shadowRoot;
  const wait = async (fn, what, ms = 3000) => { for (let i = 0; i < ms / 20; i++) { if (fn()) return; await tick(20); } throw new Error(`waited for ${what}`); };
  const tk = (id) => c._model().tanks.find((x) => x.id === id);
  // Black Rose: water change every 7 from Dec 12 → due Dec 19 (late); Lotl Lounge every 7 from Dec 18 → due Fri Dec 25 (late)
  // Murder Bowl: every 10 from Dec 1 → Dec 11. Log fresh ones so the dates are ahead: Lotl Lounge Mon Dec 21 → Mon Dec 28
  await h.send("fish_log", { tank: "Murder Bowl", type: "wc", pct: 30, date: "2026-12-21" }); await tick(80);
  assert.strictEqual(tk("murder-bowl").nextWc, "2026-12-31", "every 10 from Mon Dec 21: Thu Dec 31");
  assert.strictEqual(w.ARC.maintDays || null, null, "off to start");

  // More → Maintenance Days
  await h.tap($("nav_more"));
  const row = $("morehome").querySelector('[data-more="maint"]');
  assert.ok(row && /Maintenance Days/.test(row.textContent) && /Due Dates On The Days You Do Tank Work/.test(row.textContent), row && row.textContent);
  assert.ok(!/PRO/.test(row.textContent), "free");
  row.click(); await tick(120);
  assert.strictEqual(c._state.modal, "maintdays");
  const chips = [...R().querySelectorAll("[data-mdday]")];
  assert.deepStrictEqual(chips.map((b) => b.textContent), ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], "Monday first");
  assert.ok(chips.every((b) => b.getAttribute("aria-pressed") === "false"));
  const modes = [...R().querySelectorAll("[data-mdmode]")];
  assert.deepStrictEqual(modes.map((b) => b.textContent), ["Earlier", "Closest", "Later"]);
  assert.strictEqual(R().querySelector('[data-mdmode="closest"]').getAttribute("aria-pressed"), "true", "Closest by default");
  assert.ok(/Jobs still follow their schedules; their due dates move to these days\./.test(R().querySelector(".modal").textContent));
  // every tap target is at least 48px (the chips' CSS)
  assert.ok(/\.sxchip \{ min-width: 48px; min-height: 48px;/.test(R().querySelector(".modal style").textContent));
  // Save with nothing changed
  R().getElementById("mdsave").click(); await tick(120);
  assert.strictEqual(h.toast(), "No Changes");
  row.click(); await tick(120);
  R().querySelector('[data-mdday="1"]').click(); R().querySelector('[data-mdday="5"]').click();
  R().getElementById("mdsave").click(); await wait(() => h.files["fishroom/maintdays.json"], "saved"); await tick(120);
  assert.strictEqual(h.toast(), "✅ Maintenance Days: Mon, Fri · Closest");
  assert.strictEqual(h.files["fishroom/maintdays.json"], JSON.stringify({ days: [1, 5], mode: "closest" }));
  assert.ok(!c._state.modal, "the screen closed");
  assert.strictEqual(tk("murder-bowl").nextWc, "2027-01-01", "Thu → Fri (closest of Mon Dec 28 / Fri Jan 1, 1 ahead)");
  await h.tap($("nav_more"));
  assert.ok(/Mon, Fri · Closest/.test($("morehome").querySelector('[data-more="maint"]').textContent), "the row says it");

  // Edit Tank: Keep Exact Date
  c._state.open = c._model().tanks.find((x) => x.id === "murder-bowl").uid; c._state.modal = null; c._state.editing = c._state.open; c._render(); await tick(120);
  const ex = R().getElementById("ed_maintExact");
  assert.ok(ex, "Keep Exact Date is shown while Maintenance Days are on");
  assert.ok(/Keep Exact Date/.test(ex.closest("label").textContent));
  ex.checked = true;
  R().getElementById("edsave").click(); await tick(400);
  assert.ok(/^✅ Saved/.test(h.toast()), h.toast());
  assert.strictEqual(h.recs("tanks").find((x) => x.d.id === "murder-bowl").d.maintExact, true, "stored on the tank");
  assert.strictEqual(tk("murder-bowl").nextWc, "2026-12-31", "exact again");
  c._state.editing = c._state.open; c._render(); await tick(120);
  R().getElementById("ed_maintExact").checked = false; R().getElementById("edsave").click(); await tick(400);
  assert.strictEqual(h.recs("tanks").find((x) => x.d.id === "murder-bowl").d.maintExact, false);
  assert.strictEqual(tk("murder-bowl").nextWc, "2027-01-01");
  c._state.open = null; c._state.editing = false; c._render(); await tick();

  // Today, the widget and the reminders use the moved date
  assert.ok(!c.widgetRows("2026-12-31").some((r) => r.kind === "wc" && r.tank === "murder-bowl"), "not on Thu");
  assert.ok(c.widgetRows("2027-01-01").some((r) => r.kind === "wc" && r.tank === "murder-bowl"), "on Fri");
  assert.ok(c.dueSchedule(14).find((d) => d.date === "2027-01-01").named.some((x) => /Water Change Due: .*Murder Bowl/.test(x)));

  // Full Backup carries it; a restore on a phone set to Sat brings back Mon, Fri
  const doc = JSON.parse(c._exportData("json").text);
  assert.strictEqual(JSON.stringify(doc.maint), JSON.stringify({ days: [1, 5], mode: "closest" }), "in the backup");
  const p = w.FishStore.parseBackup(JSON.stringify(doc)); assert.ok(p.ok); assert.strictEqual(JSON.stringify(p.maint), JSON.stringify(doc.maint));
  const h2 = await boot({ extra: EXTRA, now: NOW, files: { "fishroom/maintdays.json": JSON.stringify({ days: [6], mode: "later" }) } });
  assert.strictEqual(JSON.stringify(h2.w.ARC.maintDays), JSON.stringify({ days: [6], mode: "later" }), "loaded at start");
  await h2.tap(h2.$("nav_more")); h2.$("morehome").querySelector('[data-more="backup"]').click(); await tick(80);
  h2.$("pasteopen").click(); h2.$("pastetext").value = JSON.stringify(doc); h2.$("pastego").click(); await tick(120);
  h2.$("pgo").click(); await wait(() => h2.files["fishroom/maintdays.json"] === JSON.stringify({ days: [1, 5], mode: "closest" }), "restored", 4000);
  assert.strictEqual(JSON.stringify(h2.w.ARC.maintDays), JSON.stringify({ days: [1, 5], mode: "closest" }));
  assert.strictEqual(h2.card()._model().tanks.find((x) => x.id === "murder-bowl").nextWc, "2027-01-01", "the restored phone moves the date too");
  // the weekly automatic copy and Cloud Backup use the same extras
  assert.strictEqual(JSON.stringify(w.ARC.fishBackupExtra().maint), JSON.stringify({ days: [1, 5], mode: "closest" }));

  // a trip wins: away Dec 31 – Jan 2 (Back Jan 3): Fri Jan 1 is a trip day, so it's Due (Sitter), never Late, there
  const A = w.ARC.AWAY;
  await A.save(c, "", { from: "2026-12-31", to: "2027-01-03", room: true }); await tick(120);
  const r1 = c.widgetRows("2027-01-02").find((r) => r.kind === "wc" && r.tank === "murder-bowl");
  assert.ok(!r1 || r1.late === 0, "reminders pause on the trip, and nothing is late there");
  const mb = tk("murder-bowl");
  assert.strictEqual(mb.nextWc, "2027-01-01", "the moved date first, then the trip rules");
  assert.strictEqual(c._lateDays(mb, mb.nextWc, "2027-01-02"), 0, "a moved date that falls on a trip is never late on the trip");
  const r2 = c.widgetRows("2027-01-04").find((r) => r.kind === "wc" && r.tank === "murder-bowl");
  assert.strictEqual(r2.late, 1, "after the trip: only the days home count (Jan 3)");

  // every day off: Off
  await h.tap($("nav_more")); $("morehome").querySelector('[data-more="maint"]').click(); await tick(120);
  R().querySelector('[data-mdday="1"]').click(); R().querySelector('[data-mdday="5"]').click();
  R().getElementById("mdsave").click(); await tick(200);
  assert.strictEqual(h.toast(), "✅ Maintenance Days Off");
  assert.strictEqual(w.ARC.maintDays, null);
  assert.strictEqual(tk("murder-bowl").nextWc, "2026-12-31", "back to the schedule's own date");
  // Off goes into the backup too, so a restore turns it off on the other phone
  assert.strictEqual(JSON.stringify(JSON.parse(c._exportData("json").text).maint), JSON.stringify({ days: [], mode: "closest" }));
  c._state.open = c._model().tanks[0].uid; c._state.editing = c._state.open; c._render(); await tick(120);
  assert.ok(!R().getElementById("ed_maintExact"), "Keep Exact Date is hidden while it's off");
  console.log("test2902 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
