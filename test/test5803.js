// Leaflitter Racks And Shelves and Sort Colonies (Dec 30 2026): Edit Bin has an optional Rack Or Shelf; Racks And Shelves
// sets them all in one sheet (one save, Undo puts them back); Sort Colonies: Rack Or Shelf (a heading per rack, in rack
// order), Name, Most Due First, kept on this phone; Today's round follows the racks.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  await a.tab("colonies");
  check(a.$("[data-tsortopen]") && /Name/.test(a.$("[data-tsortopen]").textContent), "Colonies: a Sort button, by Name");
  await a.click("[data-tsortopen]", 100);
  check(a.$("#tsortov") && a.$$("[data-tsort]").map((b) => b.querySelector(".k-row-t").textContent).join("|") === "Rack Or Shelf|Name|Most Due First", "three ways to sort");
  await a.click('[data-tsort="due"]', 100);
  check(/Colonies Sorted By Most Due First/.test(a.toast()) && a.w.localStorage.getItem("isopod/sort") === "due", "Most Due First, kept");
  await a.click("#tsortx", 50);
  const order = a.$$(".iso-app .k-rows [data-open]").map((x) => x.dataset.open);
  check(order.join(",") === "Duck,Zebra,Orange,Cow", `the most overdue first (${order.join(",")})`);
  // Racks And Shelves
  await a.click("[data-tsortopen]", 100); await a.click("#tracksopen", 100);
  check(a.$$("[data-trackin]").length === 4, "a box per colony");
  const box = a.$$("[data-trackin]").find((el) => /Orange/.test(el.getAttribute("aria-label")));
  a.put(box, "  Rack   1 "); await a.click("#trackssave", 600);
  check(/✅ Racks Saved: 1 Bin/.test(a.toast()) && a.bin("Orange").d.rack === "Rack 1", "saved, tidied");
  check(a.w.localStorage.getItem("isopod/sort") === "due", "a sort that was picked stays");
  await a.click("[data-tsortopen]", 100); await a.click('[data-tsort="rack"]', 100); await a.click("#tsortx", 50);
  const heads = a.$$(".iso-app .iso-group h3.k-sect").map((h) => h.firstChild.textContent);
  check(heads.join("|") === "Rack 1|Rack 2|Rack 10", `a heading per rack in order (${heads.join("|")})`);
  await a.tab("today");
  check(a.$$(".iso-tsh h2").map((h) => h.firstChild.textContent).join("|") === "Rack 1|Rack 2|Rack 10", "Today's round goes rack by rack");
  const u = a.w.document.getElementById("toastact");
  // Undo the racks
  await a.tab("colonies"); await a.click("[data-tsortopen]", 100); await a.click("#tracksopen", 100);
  a.put(a.$$("[data-trackin]").find((el) => /Orange/.test(el.getAttribute("aria-label"))), ""); await a.click("#trackssave", 600);
  check(!("rack" in a.bin("Orange").d), "a blank box takes the rack off");
  u.click(); await tick(600);
  check(a.bin("Orange").d.rack === "Rack 1" && /Racks Put Back/.test(a.toast()), "Undo puts it back");
  // a typed box dropped says so
  await a.click("[data-tsortopen]", 100); await a.click("#tracksopen", 100);
  a.put(a.$("[data-trackin]"), "Shelf 9"); await a.click("#trackscancel", 100);
  check(/Discarded Changes/.test(a.toast()) && !a.$("#tracksov"), "Cancel with a box typed: Discarded Changes");
  // Edit Bin's own Rack Or Shelf
  await a.open("Duck"); await a.click("#editbtn", 150);
  check(a.$("#ed_rack") && a.$("#ed_rack").value === "Rack 10", "Edit Bin shows Rack Or Shelf");
  a.put("ed_rack", "Rack 3"); await a.click("#edsave, #saveedit, #ed_save", 500).catch(async () => { const b = [...a.R.querySelectorAll("#ov button")].find((x) => /^Save$/.test(x.textContent.trim())); b.click(); await tick(500); });
  check(a.bin("Duck").d.rack === "Rack 3", `Edit Bin saves it (${a.bin("Duck").d.rack})`);
  done();
})().catch((e) => { console.error(e); process.exit(1); });
