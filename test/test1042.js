// Leaflitter careless-user round 1 fixes (app only; the dashboard is unchanged):
// 1. a colony never misted comes due after the Monday after it was added (the app's stand-in for Home Assistant's reset)
// 2. Split's Into starts on ➕ New Bin, and typing a new name picks it
// 3. a double tap on Today's Done logs one colony, not the next one that moves under the finger
// 4. a double tap on a sheet's Save that lands on the bottom bar doesn't change tab (the toast and Undo stay)
// 5. Money's Latest is newest first within a day
// 6. leaving a colony popup with a typed note by a tab says Discarded Changes
// 7. 48 px on the card's small buttons in the app, and room under the Log button
const { boot, tick, check, done, read } = require("./iso-boot");
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
(async () => {
  // 1. added Thu Dec 24, never misted: tended this week; due from Mon Dec 28
  const a = await boot();
  await run(a, "isopod_add", { species: "Dairy Cow", count: "30" }); await run(a, "isopod_add", { species: "Zebra", count: "10" });
  await run(a, "isopod_log", { species: "Zebra", event: "Misted & Fed" }); await tick(200);
  check(a.bins().every((b) => b.status === "completed"), "new colonies start checked off (as the HA script)");
  await a.w.IsoApp.weeklyReset(); await tick(100);
  check(a.bins().find((b) => b.name === "Dairy Cow").status === "completed", "still this week: not reset");
  const f0 = JSON.stringify(a.files), copy = () => JSON.parse(f0);
  const b = await boot({ files: copy(), now: "2026-12-28T09:00:00" }); await tick(300);
  check(b.bins().find((x) => x.name === "Dairy Cow").status === "needs_action", "the next Monday: the never-misted colony is due");
  check(b.bins().find((x) => x.name === "Zebra").status === "completed", "a misted colony follows its schedule (not reset)");
  await b.tab("today");
  check(!!b.$('[data-tjob="mist"][data-bin="Dairy Cow"]') && !b.$('[data-tjob="mist"][data-bin="Zebra"]'), "Today lists it for misting");
  const c = await boot({ files: copy(), now: "2027-02-15T09:00:00" }); await tick(300);
  await c.tab("today");
  check(!!c.$('[data-tjob="mist"][data-bin="Dairy Cow"]') && !c.$("#tendall").disabled, "53 days later it's due and Tend All works");

  // 2. Split defaults to ➕ New Bin
  const d = await boot(); await d.w.IsoApp.samples(); await tick(300);
  await d.click('[data-open="Dairy Cow"]');
  d.type("#ev", "Split"); await tick(80);
  check(d.$("#fsplit").value === "\u0001new", "Split's Into starts on ➕ New Bin");
  d.type("#qty", "5"); d.type("#fsplitnew", "dairy cow b"); d.$("#fsplitnew").dispatchEvent(new d.w.Event("input", { bubbles: true }));
  await d.click("#logbtn", 600);
  const names = d.bins().map((x) => x.name);
  check(names.includes("Dairy Cow B") && d.bins().find((x) => x.name === "Rubber Ducky").d.count == 24, `the typed new bin gets the 5, not another colony (${d.toast()})`);
  // choosing a colony is kept over a redraw
  d.type("#ev", "Split"); await tick(80);
  // (importfix: Into offers only bins of the same species and line, so the pick is a second Dairy Cow bin)
  await run(d, "isopod_add", { species: "Dairy Cow #5", count: "10", guide: d.bins().find((x) => x.name === "Dairy Cow").d.guide }); await tick(200);
  d.type("#ev", "Split"); await tick(80);
  d.$("#fsplit").value = "Dairy Cow #5"; d.$("#fsplit").dispatchEvent(new d.w.Event("change", { bubbles: true }));
  d.card._render(); await tick(40);
  check(d.$("#fsplit").value === "Dairy Cow #5", `a colony picked under Into stays picked (${[...d.$("#fsplit").options].map((o) => o.value).join("|")})`);
  await d.back();

  // 3. double tap on Today's Done (guards on, as on a phone)
  const e = await boot({ guards: true }); await e.w.IsoApp.samples(); await tick(300);
  for (const n of ["Dairy Cow", "Powder Orange", "Rubber Ducky"]) await run(e, "isopod_log", { species: n, event: "Misted & Fed", date: "2026-12-10" });
  await tick(200); await e.tab("today");
  // (Today's Tending Round: a bin's Misted + Fed toggle; a double tap mustn't log the next bin's, nor take this one back)
  const OPEN = '[data-tjob="mist"][aria-pressed="false"]';
  const first = e.$(OPEN), firstName = first.dataset.bin;
  first.click(); await tick(5); const second = e.$(OPEN); second.click(); first.click(); await tick(500);
  const tended = e.lists().log.map((x) => JSON.parse(x.description)).filter((x) => x.event === "Misted & Fed" && x.date === "2026-12-24");
  check(tended.length === 1 && tended[0].species === firstName, `one Done for a double tap (${tended.map((x) => x.species).join(", ")})`);
  await tick(1000); e.$(OPEN).click(); await tick(500);
  check(e.lists().log.map((x) => JSON.parse(x.description)).filter((x) => x.event === "Misted & Fed" && x.date === "2026-12-24").length === 2, "a tap a second later is its own Done");

  // 4. a Save tap that lands on the bottom bar
  await tick(700); await e.tab("colonies"); await tick(700);
  await e.click("#addbtn"); e.type("#newname", "Orange Cream");
  e.$("#addgo").click(); await tick(10);
  e.$('.iso-nav [data-tab="log"]').click(); await tick(400);
  check(e.$(".iso-app").dataset.page === "colonies" && /Orange Cream/.test(e.toast()), `the tab tap right after Save is ignored, the toast stays (${e.toast()})`);
  await tick(700); await e.tab("log");
  check(e.$(".iso-app").dataset.page === "log", "a later tab tap works");

  // 5. Money's Latest: newest first within a day
  const m = await boot();
  await run(m, "isopod_add", { species: "Zebra", count: "50" });
  for (let i = 1; i <= 10; i++) await run(m, "isopod_log", { species: "Zebra", event: "Sold", quantity: "1", price: String(i), buyer: `Buyer ${i}`, cat: "Isopods" });
  await tick(200); await m.tab("money");
  // (the shared kit's Money: Latest is the month's 4 newest, as kit rows)
  const lh = m.$$(".iso-money h2.k-sect").find((h) => h.textContent === "Latest"), lg = lh && lh.nextElementSibling;
  const latest = lg ? [...lg.querySelectorAll(".k-row")].map((x) => x.textContent) : [];
  check(/Buyer 10/.test(latest[0]) && latest.length === 4 && !latest.some((t) => /Buyer [1-6]\b/.test(t)), `Latest: the 4 newest, newest first (${latest[0]})`);

  // 6. typed note, then a tab
  await m.tab("colonies"); await m.click('[data-open="Zebra"]');
  m.type("#ev", "Note"); await tick(60);
  m.type("#fnote", "Molting a lot"); await m.tab("today");
  check(/Discarded Changes/.test(m.toast()), `a typed note left by a tab says so (${m.toast()})`);

  // 7. CSS
  const css = read("apps/isopod/src/isolayout.js");
  check(/\.qb, \.modal button\.link, \.lbtns button[^{]*\{ min-height: 48px/.test(css) && /\.lbtns button \{ min-width: 48px/.test(css), "48 px on the card's quick buttons, links and log row buttons");
  check(/\[data-page=colonies\] \{ padding-bottom: max\(calc\(var\(--ib, 0px\) \+ 160px\), var\(--k-toastclear, 0px\)\)/.test(css), "room under the Log button for the last tile");
  done("test1042");
})().catch((e) => { console.error(e); process.exit(1); });
