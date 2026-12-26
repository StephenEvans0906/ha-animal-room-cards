// Corkbark flow review (batch 4): Today's Done For All buttons sit in one short row behind a "✅ Done For All:" label
// ("Feeding (3)", the full words in aria-label), not a stack of wide buttons above the list; Welcome Back shows one
// chip per kind of job ("Feeding: 3 Animals"), not one per row (the rows below name each animal); the Away card is two
// short lines; Details puts Edit Details first, right under the facts it changes.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const day = (d) => Date.parse(`${d}T15:00:00`);
(async () => {
  const T = await boot({}, day("2026-12-09"));
  const { w, $, $$, click, R } = T;
  for (const n of ["Ada", "Bo", "Cy"]) await T.addAnimal(n, { a_feed: "7", a_acq: "2026-12-04" }); // all due Dec 11
  // due from Acquired, as for animals added before the add day counted (a new add counts from the add day, test2650)
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); delete d.added; delete d.arrival; it.description = JSON.stringify(d); }); R.refresh(); R.render();
  const at = async (d) => { T.setNow(day(d)); R.refresh(); R.render(); await click('[data-act="tab"][data-t="today"]'); };
  // Done For All: one row, short labels, a label in front
  await at("2026-12-11");
  const bar = $(".bulkbar"); assert.ok(bar, $("main").textContent.slice(0, 200));
  assert.strictEqual(bar.querySelector(".bulklbl").textContent, "✅ Done For All:");
  const b = bar.querySelector('[data-act="bulk"][data-k="feed"]');
  assert.strictEqual(b.textContent, "Feeding (3)"); assert.strictEqual(b.getAttribute("aria-label"), "Feeding: Done For All 3");
  assert.ok(b.classList.contains("qb"), "a 48px quick button");
  // Away: two short lines and one button
  R.db.settings.sitter = { v: 1, from: "2026-12-10", to: "2026-12-14" }; await R.db.save();
  await at("2026-12-12");
  const card = $(".awaycard"); assert.ok(card);
  assert.strictEqual(card.querySelector("p").textContent, "From your Pet Sitter Sheet (Dec 10 – Dec 14). Nothing shows as late while you're away, and reminders wait until you're back.");
  assert.strictEqual(card.querySelectorAll("button").length, 1);
  // Welcome Back: one chip for the three feeds
  await at("2026-12-14");
  const wb = $(".awaycard"); assert.ok(/👋 Welcome Back/.test(wb.textContent), wb.textContent);
  const chips = [...wb.querySelectorAll(".chip")].map((c) => c.textContent);
  assert.deepStrictEqual(chips, ["Feeding: 3 Animals"]);
  assert.ok(/3 things came due while you were away/.test(wb.textContent), wb.textContent);
  // Details: Edit Details is the first button
  const a = R.model.active.find((x) => x.name === "Ada");
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${a.id}"]`); await click('[data-act="atab"][data-t="details"]');
  const btns = $$("main .btn.wide"); assert.strictEqual(btns[0].dataset.act, "editanimal", btns.map((x) => x.textContent).join(" | "));
  assert.strictEqual(btns[0].textContent, "✏️ Edit Details");
  assert.strictEqual($$('main [data-act="editanimal"].btn').length, 1, "one Edit Details button on the tab");
  console.log("test2400 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
