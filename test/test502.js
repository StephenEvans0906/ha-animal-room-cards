// Wording Sweep (test502): the tank group "Invert" and the Money category "Inverts" read "Invertebrates" wherever a
// person sees them (the main page heading, Edit Tank's Group, the Category pickers and Money's breakdown); the
// stored values stay "Invert" / "Inverts".
const assert = require("assert");
const { boot, rec, tick, P } = require("./wording-boot.js");
(async () => {
  const h = await boot({ tanks: [rec("Lobster 40", { id: "lb", name: "Lobster 40", group: "Invert", wcDays: 7, livestock: [{ name: "Blue Crayfish", count: 2 }] })],
    log: [rec("Sold", { id: "s1", type: "sale", tankId: "lb", what: "Blue Crayfish", count: 1, price: 20, cat: "Inverts", date: "2026-12-01", sortKey: 1 })] });
  const heads = [...h.R.querySelectorAll(".sect2")].map((x) => x.textContent.trim());
  assert.ok(heads.some((x) => /^Invertebrates/.test(x)) && !heads.some((x) => /^Inverts?\b/.test(x)), "main page heading: " + JSON.stringify(heads));
  // Edit Tank: the option reads Invertebrates, its value stays Invert; saving keeps "Invert"
  await h.open("Lobster 40");
  const editBtn = [...h.R.querySelectorAll("button")].find((b) => /Edit/.test(b.textContent) && !/Entry/.test(b.textContent)); editBtn.click(); await tick(80);
  const opt = [...h.$("ed_group").options].find((o) => o.selected);
  assert.strictEqual(opt.value, "Invert"); assert.strictEqual(opt.textContent, "Invertebrates");
  h.$("edsave").click(); await tick(120);
  assert.strictEqual(h.tankByName("Lobster 40").group, "Invert", "stored group unchanged");
  // Log Something → Sale: the category line and picker
  await h.open("Lobster 40"); h.set("ev", "sale", "change"); await tick();
  assert.ok(/Category: Invertebrates/.test(h.R.querySelector(".catline").textContent), h.R.querySelector(".catline").textContent);
  h.$("f_catchg").click(); await tick();
  const fc = h.$("f_cat"); const o2 = [...fc.options].find((o) => o.value === "Inverts");
  assert.ok(o2 && o2.textContent === "Invertebrates", "picker shows Invertebrates for the stored Inverts");
  // Money's breakdown by category
  const M = h.w.ARC.MONEY;
  const rows = M.breakdown([{ price: 20, cat: "Inverts", date: "2026-12-01" }], [], { k: "all" }, "cat");
  assert.ok(rows.length && rows[0].name === "Invertebrates" && rows[0].key === "Inverts", JSON.stringify(rows));
  assert.strictEqual(h.w.ARC.showLabel("Fish"), "Fish");
  console.log("test502 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
