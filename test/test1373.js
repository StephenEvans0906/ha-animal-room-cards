// Stocking Planner (test1373, the app): Tanks ⋮ → Plan A Tank opens the planner; New Plan, a name, a size, water and
// species from the guide's search (a group of the guide's size), − / + / ✕ (with Undo), a live summary (Will It Fit?,
// Shared Water, Group Sizes, Good Additions, Plant Ideas when planted), Save Plan (toast), the list, Back saves first,
// Duplicate, Delete (tap twice, Undo puts it back). Siphon Free keeps one plan: a second asks for Siphon Pro.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const EXTRA = ["app/www/plant-data.js", "app/www/plants.js", "app/www/guide.js", "app/www/planner.js"];
const J = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };

(async () => {
  const h = await boot({ extra: EXTRA, pro: false });
  ok(await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", volume: 20 } })); await h.tick(150);
  const body = () => h.sq(h.R(".plnbody").textContent);
  const type = async (sel, v, ev = "input") => { const el = h.R(sel); el.value = v; el.dispatchEvent(new h.w.Event(ev)); await h.tick(); };
  const pros = []; h.w.document.addEventListener("siphon-pro", (e) => pros.push(e.detail && e.detail.why));
  await h.tap("#appmenu");
  const items = h.RA(".amenu [role=menuitem]").map((b) => h.sq(b.textContent));
  assert.ok(items.indexOf("Plan A Tank") === items.indexOf("Species & Plant Guide") + 1, "Plan A Tank after the guide: " + items);
  await h.tap("#plnopen");
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Stocking Planner");
  assert.ok(/No plans yet\./.test(body()));
  await h.tap("#plnnew");
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "New Plan");
  await type("#plnname", "Living Room");
  await type("#plndl", "30", "change"); await type("#plndw", "12", "change"); await type("#plndh", "18", "change");
  assert.ok(/Using About 28\.1 gal From Its Size\./.test(body()), body());
  await type("#plnq", "neon tet");
  await h.tap('#plnres [data-plnadd="neon-tetra"]');
  assert.strictEqual(h.toast(), "✅ Added To Plan: 6 Neon Tetras", "a group of the guide's size");
  await type("#plnq", "pygmy cory"); await h.tap('#plnres [data-plnadd="pygmy-cory"]');
  await h.tap('[data-plnadd="pygmy-cory"]').catch(() => {});
  // the summary
  assert.ok(/Will It Fit\?/.test(body()) && /Looks Good Together/.test(body()), body());
  assert.ok(h.R(".plncrowd") && /Stocking\d+%/.test(h.sq(h.R(".plncrowd").textContent)), "crowding %");
  const temp = h.RA(".plnwater .sptg").map((x) => h.sq(x.textContent)).find((x) => x.startsWith("Temp"));
  assert.ok(/^Temp\d+–\d+°F/.test(temp) && /Shared by all 2/.test(temp), temp);
  assert.ok(h.RA(".plnwater .sptg").some((x) => /^KHAbout /.test(h.sq(x.textContent))), "About on an approximate value");
  assert.ok(/Group Sizes/.test(body()) && /Neon Tetra✓ 6 Of 6\+/.test(body()), "group size");
  assert.ok(h.RA("#plnsum [data-plnadd]").length >= 3, "Good Additions");
  // − / + and a group too small
  for (let i = 0; i < 3; i++) await h.tap('[data-plnminus="0"]');
  assert.strictEqual(h.sq(h.R(".plnc").textContent), "3");
  assert.ok(/Neon Tetras do best in a group of 6\+; this plan has 3\./.test(body()), body());
  assert.ok(/3 Of 6\+Needs 6\+/.test(body()));
  for (let i = 0; i < 5; i++) await h.tap('[data-plnplus="0"]');
  assert.strictEqual(h.sq(h.R(".plnc").textContent), "8");
  // planted: plant ideas
  await h.tap("#plnplanted");
  assert.ok(/Plant Ideas/.test(body()) && h.RA(".plnplant").length === 6, "plant ideas");
  // ✕ with Undo
  await h.tap('[data-plnrm="1"]');
  assert.strictEqual(h.toast(), "✅ Removed From Plan: Pygmy Cory");
  h.$("toastact").click(); await h.tick();
  assert.strictEqual(h.toast(), "↩️ Undone: Species Back");
  assert.strictEqual(h.RA(".plnrow").length, 2);
  // a conflict: an angelfish eats neon tetras
  await h.tap("#plnsum [data-plnadd]"); // (a Good Addition)
  await type("#plnq", "angelfish"); await h.tap('#plnres [data-plnadd="angelfish"]');
  assert.ok(/Conflicts To Check/.test(body()) && h.RA(".plngrp .warnc").some((x) => /^Angelfish may eat .*Neon Tetras/.test(h.sq(x.textContent))), body());
  await h.tap('[data-plnrm="3"]');
  // nothing saved until Save Plan
  J(h.w.ARC.PLANS.all(), []);
  await h.tap("#plnsave");
  assert.strictEqual(h.toast(), "✅ Plan Saved: Living Room");
  let saved = h.w.ARC.PLANS.all(); assert.strictEqual(saved.length, 1);
  J(saved[0].dims, { l: 30, w: 12, h: 18 }); assert.strictEqual(saved[0].planted, true); assert.strictEqual(saved[0].rows[0].count, 8);
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Living Room");
  // Back saves a change first, then the list
  await h.tap('[data-plnplus="0"]');
  assert.strictEqual(await h.back(), true);
  assert.strictEqual(h.toast(), "✅ Plan Saved: Living Room");
  assert.strictEqual(h.w.ARC.PLANS.all()[0].rows[0].count, 9);
  assert.ok(h.R('[data-plnopen]') && /Living Room28\.1 Gal · Freshwater · 3 Species/.test(body()), body());
  // Siphon Free: a second plan asks for Siphon Pro
  assert.ok(/New Plan · Siphon Pro/.test(body()));
  await h.tap("#plnnew");
  assert.ok(/Siphon Free Keeps 1 Plan/.test(h.toast()) && pros.includes("plans"), "Pro asked");
  assert.strictEqual(h.R(".plnbody").dataset.plnv, "list", "still the list");
  assert.ok(!h.$("prosheet").classList.contains("hidden"), "the Siphon Pro sheet is open");
  assert.strictEqual(await h.back(), true); assert.ok(h.$("prosheet").classList.contains("hidden"), "Back closes it first");
  // Siphon Pro: Duplicate, Delete with Undo
  h.w.SiphonPro.active = true; await h.render();
  await h.tap('[data-plnopen]');
  await h.tap("#plndup");
  assert.strictEqual(h.toast(), "✅ Plan Duplicated: Living Room Copy");
  assert.strictEqual(h.w.ARC.PLANS.all().length, 2);
  assert.strictEqual(h.sq(h.R("#mtitle").textContent), "Living Room Copy");
  await h.tap("#plndel");
  assert.strictEqual(h.sq(h.R("#plndel").textContent), "Tap Again To Delete");
  assert.strictEqual(h.w.ARC.PLANS.all().length, 2, "not yet");
  await h.tap("#plndel");
  assert.strictEqual(h.toast(), "🗑️ Plan Deleted: Living Room Copy");
  J(h.w.ARC.PLANS.all().map((p) => p.name), ["Living Room"]);
  assert.strictEqual(h.R(".plnbody").dataset.plnv, "list");
  h.$("toastact").click(); await h.tick();
  assert.strictEqual(h.toast(), "↩️ Undone: Living Room Copy Back");
  J(h.w.ARC.PLANS.all().map((p) => p.name), ["Living Room", "Living Room Copy"]);
  // Back from the list closes it
  assert.strictEqual(await h.back(), true); await h.tick();
  assert.notStrictEqual(h.card()._state.modal, "planner");
  // every tap target is at least 48px tall (CSS rules)
  const css = h.w.ARC.PLANNER.CSS; assert.ok(/\.plnb \{[^}]*min-width: 48px; min-height: 48px/.test(css) && /\.lf input \{ min-height: 48px/.test(css));
  console.log("test1373 ok");
  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
