// Leaflitter Breeder Money (test1351): the empty state before any sale, then per species / morph money in (sales) vs out
// (purchases, starter cultures and sale fees), profit, animals sold, average price per animal (paid sales with How Many;
// trades and $0 gifts left out), a year at a time or All Time, and supplies with no colony on their own row.
const { boot, check, done } = require("./iso-boot.js");
const { seed } = require("./test1350.js");

(async () => {
  const t = await boot();
  const { w } = t, X = w.ARC.ISOCHARTS;
  await seed(t, [["isopod_add", { species: "Dairy Cow", count: "50", starterPrice: "40" }, "2025-03-01"]]);
  await t.tab("money");
  check(!!t.$("#isochmoney"), "Money has Breeder Money");
  await t.click("#isochmoney");
  check(/Log A Sale To See Your Breeder Money/.test(t.$("#isochov").textContent), "no sale yet: the empty state");
  await t.click("#isochsale");
  check(!t.$("#isochov") && !!t.$("#ov") && t.card._state.modal === "sale", "its button opens the Sale form");
  await t.click("#close");
  await seed(t, [
    ["isopod_add", { species: "Dairy Cow #2", count: "30" }, "2025-06-01"],
    ["isopod_add", { species: "Rubber Ducky", count: "20" }, "2026-01-10"],
    ["isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "10", price: "50", buyer: "Ann" }, "2025-09-01"],
    ["isopod_log", { species: "Dairy Cow #2", event: "Sold", quantity: "10", price: "70", buyer: "Bo", fee: "7" }, "2026-02-01"],
    ["isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "5", price: "0", buyer: "Cy" }, "2026-03-01"],
    ["isopod_log", { species: "Dairy Cow", event: "Traded", quantity: "4", buyer: "Di" }, "2026-03-02"],
    ["isopod_log", { species: "Rubber Ducky", event: "Bought", quantity: "10", price: "120" }, "2026-01-10"],
    ["isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "2", price: "60" }, "2026-11-01"],
    ["isopod_log", { species: "", event: "Bought", what: "Leaf Litter", price: "15", cat: "Supplies" }, "2026-04-01"],
  ]);
  const m = t.card._model().money;
  const all = X.breeder(m, "all"), row = (x, k) => x.rows.find((r) => r.key === k) || {};
  const dc = row(all, "Dairy Cow");
  check(dc.in === 120 && dc.buys === 40 && dc.fees === 7 && dc.out === 47 && dc.profit === 73, `Dairy Cow (both bins) all time: in ${dc.in} out ${dc.out} profit ${dc.profit}`);
  // (since D9 #32 a $0 sale keeps its 0: a Free sale, counted as sold, not under Need A Look; the average is from paid sales only)
  check(dc.sold === 25 && dc.sales === 3 && dc.trades === 1, `sold 25 in 3 sales (one of them Free), the trade apart (${dc.sold}, ${dc.sales}, ${dc.trades})`);
  check(Math.abs(dc.avg - 6) < 1e-9, `avg per animal from paid sales only: ${dc.avg}`);
  const rd = row(all, "Rubber Ducky");
  check(rd.in === 60 && rd.out === 120 && rd.profit === -60 && Math.abs(rd.avg - 30) < 1e-9, "a species still in the red");
  check(row(all, "Supplies And General").out === 15, "supplies with no colony on their own row");
  check(all.total.in === 180 && all.total.out === 182 && all.total.profit === -2 && all.total.sold === 27, `totals: ${JSON.stringify([all.total.in, all.total.out, all.total.profit, all.total.sold])}`);
  const y25 = X.breeder(m, "2025"), dc25 = row(y25, "Dairy Cow");
  check(dc25.in === 50 && dc25.out === 40 && dc25.profit === 10 && dc25.sold === 10 && !row(y25, "Rubber Ducky").key, "a year: only that year's entries");
  check(JSON.stringify(all.years) === '["2026","2025"]', "years with data, newest first");
  // the sheet
  await t.click("#isochmoney");
  const ov = () => t.$("#isochov").textContent;
  check(/By Species In 2026/.test(ov()) && t.$('[data-isochyr="2026"]').classList.contains("on"), "opens on the newest year");
  check(/Rubber Ducky/.test(ov()) && /Rubber Ducky−\$60(?![\d.])/.test(ov()), "a loss shown with a minus");
  await t.click('[data-isochyr="all"]');
  check(/By Species, All Time/.test(ov()) && /\$180Money In/.test(ov()) && /Avg \$6(?![\d.])/.test(ov()), "All Time");
  check(t.$$("#isochov button").every((b) => !/[a-z]/.test((b.textContent.trim().match(/\b\w/g) || []).join(""))), "Title Case buttons");
  await t.back();
  check(!t.$("#isochov"), "Back closes it");
  done("test1351");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
