// Redesign B (test511): the app's bottom bar and More. With card/applayout.js loaded the card is drawn in the app layout
// (layout: "app"); the bottom bar has Tanks / Today / Money / More as tabs (role tab, aria-selected, one in the Tab order,
// arrow keys move); Tanks is first and the app opens on it (Stephen, 2026-12-23); the Today tab's label says how many
// tasks are due; a widget or reminder "today" note opens Today; tapping a tab shows its page; More
// lists the settings screens and each shows only its own cards (all of Phone Data's cards are on one of them); the owner's
// Home Assistant row stays hidden until unlocked. Without applayout.js the app is drawn as before.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
(async () => {
  const h = await boot(); await seed(h);
  const { $, R, w } = h;
  assert.ok(w.document.body.classList.contains("app"), "body.app");
  assert.strictEqual(R("ha-card").className, "app", "the card draws the app layout");
  const tabs = [...$("appnav").querySelectorAll('[role="tab"]')];
  assert.deepStrictEqual(tabs.map((b) => h.sq(b.textContent).replace(/\d+$/, "").trim()), ["Tanks", "Today", "Log", "Money", "More"]); // (the shared app kit's 5 tabs: test3414)
  assert.deepStrictEqual(tabs.map((b) => b.getAttribute("aria-selected")), ["true", "false", "false", "false", "false"], "Tanks first, and open");
  assert.ok(R("#tanks") && R("#apptitle").firstChild.textContent === "Siphon" && R("#apptitle").textContent === "Siphon: Tanks" && R(".k-bar svg.mark.k-bar-logo[aria-hidden=true]"), "the app opens on Tanks, under the Siphon mark and the kit's title (a screen reader hears Siphon: Tanks)");
  assert.deepStrictEqual(tabs.map((b) => b.tabIndex), [0, -1, -1, -1, -1], "one tab in the Tab order");
  tabs.forEach((b) => assert.ok(b.querySelector("svg[aria-hidden=true]"), "line icon, hidden from screen readers"));
  const due = h.card().widgetRows().length;
  assert.ok(due > 0 && $("nav_today").getAttribute("aria-label") === `Today, ${due} Due`, "the Today tab says how many are due");
  assert.strictEqual($("navdue").textContent, String(due));
  assert.ok(h.RA("[data-open]").length === 3, "three tanks (cards with a photo, rows without)");
  await h.tap($("nav_today"));
  assert.strictEqual($("nav_today").getAttribute("aria-selected"), "true");
  assert.ok(R("#today") && R("#apptitle").textContent === "Today", "Today's page");
  // arrow keys move between tabs
  $("nav_today").dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await h.tick(60);
  assert.strictEqual($("nav_log").getAttribute("aria-selected"), "true", "→ Log");
  assert.ok(R("#applog") && R("#apptitle").textContent === "Log", "the room's Log is the tab's page");
  $("nav_log").dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await h.tick(60);
  assert.strictEqual($("nav_money").getAttribute("aria-selected"), "true", "→ Money");
  assert.ok(R("#ov.apptab") && R(".mmodal"), "Money is the tab's page");
  // More
  await h.tap($("nav_more"));
  assert.ok(!$("dataview").classList.contains("hidden") && $("cardview").classList.contains("hidden"), "More shows Phone Data");
  assert.strictEqual($("datatitle").textContent, "More");
  const rows = [...$("morehome").querySelectorAll("[data-more]")].map((b) => b.dataset.more);
  for (const k of ["pro", "backup", "import", "journal", "calc", "tips", "help", "about"]) assert.ok(rows.includes(k), `More has ${k}`);
  assert.ok(!rows.includes("units"), "no Units & Display: US units only, nothing to choose");
  assert.ok(!rows.includes("sync"), "no Home Assistant row until unlocked");
  // every Phone Data card is on one screen
  const groups = new Set(rows.concat(["reminders", "sync"]));
  [...$("dataview").querySelectorAll(":scope > section")].filter((sct) => !sct.classList.contains("hidden")).forEach((sct) => assert.ok(groups.has(sct.dataset.grp), `#${sct.id} belongs to a More screen (${sct.dataset.grp})`)); // (Units' cards are hidden: nothing to choose)
  await h.tap($("morehome").querySelector('[data-more="backup"]'));
  assert.strictEqual($("dataview").getAttribute("data-grp"), "backup");
  assert.strictEqual($("datatitle").textContent, "Backup & Restore");
  assert.ok(!$("moreback").classList.contains("hidden") && $("moreback").getAttribute("aria-label") === "Back");
  assert.ok(!$("moreexport").classList.contains("hidden"), "Export A Backup File on Backup & Restore");
  // Export A Backup File opens the card's Export
  await h.tap($("moreexport"));
  assert.ok(!$("cardview").classList.contains("hidden") && h.card()._state.modal === "export", "the Export page");
  assert.strictEqual($("nav_tanks").getAttribute("aria-selected"), "true");
  // the Today widget's header, Next Up or a reminder leave a "today" note: Siphon opens on Today
  const wt = await boot({ widgetOpen: JSON.stringify({ today: true }) }); await wt.tick(900);
  assert.strictEqual(wt.$("nav_today").getAttribute("aria-selected"), "true", "the today note opens Today");
  // without applayout.js: the app as it was
  const old = await boot({ layout: false });
  assert.ok(!old.w.document.body.classList.contains("app") && old.$("appnav").classList.contains("hidden"), "no bottom bar");
  assert.ok(!old.R("ha-card").classList.contains("app"), "the one-page layout");
  console.log("test511 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
