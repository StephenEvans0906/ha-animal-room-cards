// Shortcuts (test880): Android's long-press shortcuts, iPhone quick actions and Siri leave the widget's open note as
// {shortcut: "wc" | "feed" | "test" | "today", tank?}; app.js shortcutGo hands it to card.shortcutOpen. The tank: the
// one named, else the only one, else the one with that task most overdue, else the Log sheet asks. A form opened this
// way saves like any other (toast with Undo). Unknown kinds and bad tank ids are refused with a toast, never guessed at.
// Logging without opening Siphon (Siri's Mark Done) is Siphon Pro, queued like a widget tap: "Logged From Siri".
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { R, w, card } = h;
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(String(e.detail && e.detail.message)), true);
  const tanks = card()._model().tanks, byName = (n) => tanks.find((t) => t.name === n);
  const go = async (o) => { const r = w.SiphonShortcutGo(o); await h.tick(80); return r; };
  const reset = async () => { Object.assign(card()._state, { open: null, modal: null, logSheet: false, ev: null }); await h.render(); toasts.length = 0; };
  assert.strictEqual(typeof w.SiphonShortcutGo, "function", "the app has one shortcut handler");

  // Log Water Change, no tank named: the most overdue water change (Murder Bowl, 9 days late) on its Water Change form
  let r = await go({ shortcut: "wc" });
  assert.ok(r.ok && r.how === "form" && r.tank === byName("Murder Bowl").id, `most-due tank: ${JSON.stringify(r)}`);
  assert.ok(card()._state.open === byName("Murder Bowl").uid && card()._state.ttab === "log" && R("#ev") && R("#ev").value === "wc", "its Water Change form");
  // saving it logs once, with the usual toast
  const n0 = h.list("log").length;
  const pct = R("#f_pct"); if (pct && !pct.value) { pct.value = "30"; pct.dispatchEvent(new w.Event("input", { bubbles: true })); }
  R("#logbtn").click(); await h.tick(150);
  assert.strictEqual(h.list("log").length, n0 + 1, `one entry saved (${toasts.join(" | ")})`);
  const got = h.recs("log").map((x) => x.d).find((d) => d.type === "wc" && d.tankId === byName("Murder Bowl").id && d.date === "2026-12-20");
  assert.ok(got, "a water change for Murder Bowl today");
  assert.ok(toasts.some((m) => /✅/.test(m)), `confirmed with a toast: ${toasts.join(" | ")}`);

  // a tank named (Siri's tank): that tank, even when another is more overdue
  await reset();
  r = await go({ shortcut: "wc", tank: byName("Lotl Lounge").id });
  assert.ok(r.ok && r.tank === byName("Lotl Lounge").id && card()._state.open === byName("Lotl Lounge").uid && R("#ev").value === "wc", "the named tank");

  // Log Feeding: the tank whose feeding is due
  await reset();
  r = await go({ shortcut: "feed" });
  assert.ok(r.ok && r.how === "form" && r.tank === byName("Black Rose").id && R("#ev").value === "feed", `feeding due: ${JSON.stringify(r)}`);

  // nothing of that kind due on several tanks: the Log sheet asks which tank, the kind's button there
  await reset();
  const testRows = card().widgetRows().filter((x) => x.kind === "test");
  r = await go({ shortcut: "test" });
  if (!testRows.length) {
    assert.ok(r.ok && r.how === "sheet" && card()._state.logSheet && R("#sheetov") && R('[data-logkind="test"]'), `the Log sheet: ${JSON.stringify(r)}`);
    await h.tap('[data-logkind="test"]');
    assert.ok(!R("#sheetov") && card()._state.ttab === "log" && R("#ev").value === "test", "then the Water Test form");
  } else assert.ok(r.ok && r.how === "form" && R("#ev").value === "test", "the tank whose test is due");

  // a tank that's gone: said so, then picked as if none was named
  await reset();
  r = await go({ shortcut: "wc", tank: "no-such-tank" });
  assert.ok(toasts.some((m) => /That Tank Is Gone Or Archived/.test(m)), `gone tank said: ${toasts.join(" | ")}`);
  const top = card().widgetRows().filter((x) => x.kind === "wc").sort((a, b) => b.late - a.late)[0];
  assert.ok(r.ok && top && r.tank === top.tank, `then the most overdue (${top && top.sub}, Murder Bowl was just logged)`);

  // a bad tank id (not a plain id) is never passed on
  await reset();
  r = await go({ shortcut: "wc", tank: "<img src=x onerror=alert(1)>" });
  assert.ok(r.ok && !toasts.some((m) => /Gone/.test(m)), "an odd id is dropped, not looked up");

  // an unknown kind: refused with a toast, nothing opens
  await reset();
  r = await go({ shortcut: "sale" });
  assert.ok(!r.ok && !card()._state.open && !card()._state.logSheet, "nothing opens");
  assert.ok(toasts.some((m) => /⚠️ Siphon Doesn.t Know That Shortcut/.test(m)), `refused with a toast: ${toasts.join(" | ")}`);
  await reset();
  r = await go({ shortcut: "__proto__" });
  assert.ok(!r.ok, "not a key of the table");

  // Today
  await reset();
  r = await go({ shortcut: "today" });
  assert.ok(r.ok && h.$("nav_today").getAttribute("aria-selected") === "true" && R("#today"), "Today opens");
  await h.tap(h.$("nav_tanks"));

  // the real path: the note through the widget's takeQueue (what Android's ShortcutOpenActivity and iPhone's Goto leave)
  await reset();
  const SW = w.Capacitor.Plugins.SiphonWidget;
  let note = JSON.stringify({ shortcut: "wc", tank: byName("Black Rose").id });
  SW.takeQueue = async () => { const o = note; note = ""; return { queue: "[]", open: o }; };
  await w.SiphonWidgetTake(); await h.tick(120);
  assert.ok(card()._state.open === byName("Black Rose").uid && R("#ev").value === "wc", "takeQueue's shortcut note opens the form");
  assert.ok(!R(".pro-sheet, #prosheet"), "and nothing else (no Siphon Pro sheet, no other tank)");

  // Siri's Mark Done (Siphon Pro, iPhone): rows queued with from "siri" are logged once, "Logged From Siri"
  await reset();
  const row = card().widgetRows().find((x) => x.kind === "wc");
  assert.ok(row, "a water change still due");
  let q = JSON.stringify([{ key: row.key, row, at: Date.now(), date: "2026-12-20", from: "siri" }]);
  SW.takeQueue = async () => { const o = q; q = "[]"; return { queue: o, open: "" }; };
  const n1 = h.list("log").length;
  await w.SiphonWidgetTake(); await h.tick(150);
  assert.strictEqual(h.list("log").length, n1 + 1, "logged once");
  assert.ok(toasts.some((m) => /✅ Logged From Siri: /.test(m)), `toast says Siri: ${toasts.join(" | ")}`);
  // a widget tap still says Widget
  await reset();
  const row2 = card().widgetRows().find((x) => x.kind === "feed") || card().widgetRows()[0];
  q = JSON.stringify([{ key: row2.key, row: row2, at: Date.now(), date: "2026-12-20" }]);
  await w.SiphonWidgetTake(); await h.tick(150);
  assert.ok(toasts.some((m) => /Logged From Widget: /.test(m)), `widget toast unchanged: ${toasts.join(" | ")}`);

  // Siphon Free: opening a form from a shortcut is free (the save is the in-app one); a paused tank says why
  await reset();
  w.SiphonPro.active = false; await h.render();
  r = await go({ shortcut: "wc", tank: byName("Black Rose").id });
  assert.ok(r.ok && R("#ev") && R("#ev").value === "wc", "Free: the form opens");
  await reset();
  const pr = await h.send("fish_tank_update", { tank: "Lotl Lounge", changes: { paused: true } });
  await h.render();
  const lotl = card()._model().tanks.find((t) => t.name === "Lotl Lounge");
  assert.ok(pr && pr.ok !== false && lotl && lotl.paused === true, "Lotl Lounge paused");
  r = await go({ shortcut: "wc", tank: lotl.id });
  assert.ok(!r.ok && card()._state.modal === "pausedinfo", "a paused tank: the paused note, no form");
  w.SiphonPro.active = true;
  console.log("test880 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
