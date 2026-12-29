// D8 flow fixes in Siphon (test2851):
// #3 the tank page's quick buttons: the everyday row first, Fed leading it, then Water Change, then Top Off.
// #5 Tanks shows tanks: the filter row's last chip, Supplies, shows Supplies (Shopping List) and Room Equipment in place
//    of the tank list; nothing about them at the end of the tank list, and no-tank purchases and sales only on Money.
//    With nothing tracked, the empty state's Add A Supply is the one add button.
// #9 an empty Money is one empty state with Log A Purchase and Log A Sale (no $0 totals, chart or tabs).
// #11 the Money tab puts focus on its own title, not the inert card's.
// #12 a heading with buttons beside it is its words only; ⓘ on Livestock names its text only while it is shown.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot.js");
(async () => {
  const h = await boot({ pro: false }); await seed(h);
  const sq = h.sq;
  // #9 / #11: Money with nothing logged
  h.$("nav_money").click(); await tick(300);
  const ov = () => h.R("#ov");
  assert.ok(/No Money Logged Yet/.test(ov().textContent), "Money's empty state");
  assert.ok(h.R("#moneyfirst") && h.R("#moneyfirstsale"), "with Log A Purchase and Log A Sale");
  assert.ok(!ov().querySelector(".msum, [data-mper], .mtabsc, [role=tabpanel]") && !/Nothing Logged In/.test(ov().textContent), "no $0 totals, period, tabs or second message");
  const a = h.root().activeElement;
  assert.ok(a && a.id === "mtitle" && !a.closest("[inert]"), `focus on Money's own title (${a && a.id})`);
  await h.tap("#moneyfirstsale", 150);
  assert.strictEqual(h.card()._state.modal, "sale", "Log A Sale opens Sale");
  h.card()._state.modal = null; h.card()._state.appTab = "tanks"; await h.render();
  // a purchase with no tank: on Money, not under the tanks
  assert.ok((await h.send("fish_log", { type: "expense", what: "Test Kit", price: 30, cat: "Supplies" })).ok); await tick(80);
  h.$("nav_tanks").click(); await tick(200);
  const page = () => sq(h.R("#tanks").textContent);
  assert.ok(!h.R("#supadd") && !h.R("#shopopen") && !/General Purchases & Sales/.test(page()), "no Supplies section or money entries on the tank list");
  const chip = h.R('[data-appgroup="supplies"]');
  assert.ok(chip && chip.closest(".filters") && /Supplies/.test(chip.textContent), "a Supplies chip in the filter row");
  assert.strictEqual(chip.getAttribute("aria-pressed"), "false");
  await h.tap(chip, 150);
  assert.ok(h.R("#supview") && !h.R("[data-open]"), "Supplies shows in place of the tanks");
  assert.strictEqual(h.R('[data-appgroup="supplies"]').getAttribute("aria-pressed"), "true");
  assert.ok(h.R('[data-onbfix="supply"]') && !h.R("#supadd"), "nothing tracked: one add button (Add A Supply)");
  // #12: the Supplies heading is its words only
  const hd = [...h.R("#supview").querySelectorAll('[role="heading"]')].map((x) => sq(x.textContent));
  assert.ok(hd.includes("Supplies"), `heading words only (${hd.join(" | ")})`);
  assert.ok(![...h.root().querySelectorAll('[role="heading"]')].some((x) => x.querySelector("button")), "no heading holds a button");
  await h.tap('[data-appgroup="all"]', 150);
  assert.ok(h.R("[data-open]") && !h.R("#supview"), "All brings the tanks back");
  // one group only: the first chip says Tanks
  assert.ok(/Tanks|All/.test(h.R('[data-appgroup="all"]').textContent));
  // #3: Fed leads the quick buttons
  await h.tap(h.RA("[data-open]").find((b) => /Black Rose/.test(b.textContent)), 150);
  // (R12, Dec 29 2026: one tile per job, at most 6, what's due first, then what the tank logs most; Water Change's and Top
  // Off's amounts in their tile's menu; test5100 checks the order in a browser)
  const qb = h.RA(".k-pills > button").map((b) => b.dataset.qjob || (b.dataset.feed ? "fed" : b.dataset.tlog === "more" ? "more" : "other"));
  assert.ok(qb.length <= 6 && qb.includes("wc") && !h.RA(".k-pills [data-wc]").length, `one Water Change tile, at most 6 (${qb.join(",")})`);
  assert.ok(qb.length < 6 || qb[5] === "more" || !h.R(".k-qhide"), `More last when jobs are left out (${qb.join(",")})`);
  // #12: ⓘ on Livestock
  await h.tap('[data-ttab="livestock"]', 150);
  const inf = h.R("#lsinfo");
  if (inf) {
    assert.ok(!inf.hasAttribute("aria-controls") || h.root().getElementById(inf.getAttribute("aria-controls")), "ⓘ never names a missing id");
    await h.tap(inf, 150);
    const inf2 = h.R("#lsinfo");
    assert.ok(inf2.getAttribute("aria-expanded") === "true" && h.root().getElementById(inf2.getAttribute("aria-controls")), "open: it names the shown text");
  }
  console.log("test2851 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
