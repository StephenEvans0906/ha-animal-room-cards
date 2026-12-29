// Corkbark's freezer (test4601): the Reptile Room card's buying rules in the app, on made-up sample feeders.
//   - Old: the oldest purchase still in the freezer (first in, first out; the newest buys cover the count) past 270 days.
//   - An online order counts from when it arrived; a mail-order size is low under 5 weeks (a shop size under 2).
//   - What To Buy (rmodel.js shoppingOf): the Shop Run (shop sizes at Warn At or short within 3 weeks, with how many),
//     Order Or Bridge (a mail-order size short before an order could arrive: order a bag, or bridge from the shop) and
//     Order Soon (short within 5 weeks); sizes set No Longer Used never; a feeder already pulled for the coming feed counts.
//   - The app: Bought From / Shop Or Seller / Bag Size on a feeder's Edit (untouched: No Changes), What To Buy on the Freezer
//     screen with Bought (its sheet starts at the number to buy), the Shop Run / Order Or Bridge line on Today's Freezer card,
//     the Old flag; on the phone no Pulled button (Fed takes one out), and a feed sheet doesn't take a second one out.
const assert = require("assert");
const M = require("../apps/reptile/www/rmodel.js");
const { boot } = require("./reptile-app-rig");
const item = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: JSON.stringify(d) });
let k = 0;
const lg = (d) => { k++; const t = Date.parse(d.date + "T12:00:00Z") + k; return item("l" + k, "x", { id: "e" + k, sortKey: t, ts: t, ...d }); };
const TODAY = "2026-12-24";
const fz = (id, d = {}) => item("f-" + id, id, { id, name: id, ...d });
const snake = (id, d) => item("a-" + id, id, { id, species: "Ball Python", feedDays: 7, ...d });

(async () => {
  // ---- Old ----
  const old = (logs, today = TODAY) => M.build({ animals: [], log: logs, freezer: [fz("mice")] }, { today }).freezer[0];
  const buys = [lg({ type: "freezer", item: "mice", kind: "buy", qty: 10, date: "2026-01-10" }), lg({ type: "freezer", item: "mice", kind: "buy", qty: 5, date: "2026-11-01" })];
  const pulls = (n, date = "2026-12-01") => Array.from({ length: n }, () => lg({ type: "freezer", item: "mice", kind: "pull", qty: 1, date }));
  let f = old([...buys, ...pulls(3)]);
  assert.strictEqual(f.count, 12); assert.strictEqual(f.oldest, "2026-01-10", "12 left: the 5 newest and 7 of the January bag");
  assert.ok(f.old && f.oldDays > 270, "a January purchase still in the freezer in December is Old");
  f = old([...buys, ...pulls(11)]);
  assert.strictEqual(f.count, 4); assert.strictEqual(f.oldest, "2026-11-01"); assert.ok(!f.old, "once the January bag is used up: not Old");
  f = old([...buys, lg({ type: "freezer", item: "mice", kind: "count", qty: 3, date: "2026-12-12" })]);
  assert.strictEqual(f.count, 3); assert.ok(!f.old, "a recount of 3: the newest buy covers it");
  assert.ok(!old([lg({ type: "freezer", item: "mice", kind: "buy", qty: 2, date: "2026-03-29" })]).old, "270 days: not yet Old");
  assert.ok(old([lg({ type: "freezer", item: "mice", kind: "buy", qty: 2, date: "2026-03-28" })]).old, "271 days: Old");
  assert.ok(!old([lg({ type: "freezer", item: "mice", kind: "buy", qty: 2, date: "2026-01-01" }), ...pulls(2)]).old, "none left: never Old");
  assert.strictEqual(M.OLD_DAYS, 270);
  // ---- orders, low ----
  f = old([lg({ type: "freezer", item: "mice", kind: "buy", qty: 20, order: "open", date: "2026-12-20" }), lg({ type: "freezer", item: "mice", kind: "buy", qty: 4, date: "2026-12-01" })]);
  assert.strictEqual(f.count, 4, "an open order isn't in the freezer yet");
  f = old([lg({ type: "freezer", item: "mice", kind: "buy", qty: 20, order: "arrived", arrivedKey: Date.parse("2026-12-22T12:00:00Z"), date: "2026-12-10" }), lg({ type: "freezer", item: "mice", kind: "count", qty: 1, date: "2026-12-15" })]);
  assert.strictEqual(f.count, 21, "an order counts from when it arrived (after the recount)");
  const lowOf = (src) => M.build({ animals: [snake("a", { freezerItem: "rats" })], log: [lg({ type: "feed", animalId: "a", date: "2026-12-23" }), lg({ type: "freezer", item: "rats", kind: "count", qty: 4, date: "2026-12-23" })], freezer: [fz("rats", { source: src })] }, { today: TODAY }).freezer[0];
  assert.ok(lowOf("order").low && !lowOf("shop").low, "4 weeks left: low for a mail-order size (5 weeks to order), not for a shop size (2)");

  // ---- What To Buy ----
  const shopIt = (logs, freezer, animals) => M.build({ animals, log: logs, freezer }, { today: TODAY }).shopping;
  // Rex eats a hopper every 7 days, due today: 4 feeds in the next 3 weeks (today, +7, +14, +21); 1 in the freezer
  const rex = snake("rex", { freezerItem: "hop" }), lastFed = lg({ type: "feed", animalId: "rex", date: "2026-12-17" });
  let s = shopIt([lastFed, lg({ type: "freezer", item: "hop", kind: "count", qty: 1, date: "2026-12-17" })], [fz("hop", { name: "Hopper Mouse", plural: "hopper mice", source: "shop", vendor: "Corner Pets" })], [rex]);
  assert.deepStrictEqual(s.shop.map((x) => [x.f.id, x.qty]), [["hop", 3]], "Shop Run: 3 more for the next 3 weeks");
  assert.strictEqual(M.fzQty(s.shop[0].f, 3), "3 Hopper Mice", "the size's own plural"); assert.strictEqual(M.fzQty(s.shop[0].f, 1), "1 Hopper Mouse");
  s = shopIt([lastFed, lg({ type: "freezer", item: "hop", kind: "count", qty: 9, date: "2026-12-17" })], [fz("hop", { source: "shop", low: 10 })], [rex]);
  assert.deepStrictEqual(s.shop.map((x) => x.qty), [2], "at its Warn At (10): enough to be over it");
  s = shopIt([lastFed, lg({ type: "freezer", item: "hop", kind: "count", qty: 4, date: "2026-12-17" })], [fz("hop", {})], [rex]);
  assert.strictEqual(s.shop.length, 0, "enough for 3 weeks: nothing to buy (a size with no Bought From counts as the shop)");
  s = shopIt([lastFed, lg({ type: "freezer", item: "hop", kind: "count", qty: 0, date: "2026-12-17" })], [fz("hop", { source: "shop", unused: true })], [rex]);
  assert.strictEqual(s.shop.length, 0, "a size set No Longer Used is never on it");
  // a pull for the coming feed is already out of the count, so that feed needs none; a feed's own pull isn't one
  const fedNow = lg({ type: "feed", animalId: "rex", date: "2026-12-24" }), ownPull = item("lp", "x", { ...JSON.parse(fedNow.description), id: "p1", type: "freezer", kind: "pull", item: "hop", qty: 1, ts: JSON.parse(fedNow.description).ts + 1, sortKey: JSON.parse(fedNow.description).sortKey + 1 });
  const m0 = M.build({ animals: [rex], log: [lastFed, fedNow, ownPull], freezer: [fz("hop")] }, { today: TODAY });
  assert.ok(!M.pullAhead(JSON.parse(JSON.stringify({ d: M.P(ownPull.description) })), m0.byId.rex), "a feed's own pull (1 ms later) isn't a pull ahead");
  s = shopIt([lastFed, lg({ type: "freezer", item: "hop", kind: "count", qty: 3, date: "2026-12-17" }), lg({ type: "freezer", item: "hop", kind: "pull", qty: 1, animalId: "rex", date: "2026-12-24" })], [fz("hop", { source: "shop" })], [rex]);
  assert.deepStrictEqual(s.shop.map((x) => x.qty), [1], "2 left after pulling one for today's feed: 3 more feeds need 1 more");
  // mail order: Duke eats a small rat every 7 days, due in 2 days; an order arrives in 2 weeks: feeds on +2 and +9
  const duke = snake("duke", { freezerItem: "rat" }), dukeFed = lg({ type: "feed", animalId: "duke", date: "2026-12-19" });
  const ratFz = fz("rat", { name: "Small Rat", source: "order", vendor: "Mail Mice Co", bag: 20 });
  s = shopIt([dukeFed, lg({ type: "freezer", item: "rat", kind: "count", qty: 1, date: "2026-12-19" })], [ratFz], [duke]);
  assert.deepStrictEqual(s.bridge.map((x) => [x.f.id, x.qty, x.bag]), [["rat", 1, 20]], "Order Or Bridge: short 1 before an order could arrive; bags of 20");
  assert.strictEqual(s.shop.length + s.soon.length, 0);
  s = shopIt([dukeFed, lg({ type: "freezer", item: "rat", kind: "count", qty: 3, date: "2026-12-19" })], [ratFz], [duke]);
  assert.deepStrictEqual(s.soon.map((x) => [x.f.id, x.qty]), [["rat", 2]], "Order Soon: lasts until an order arrives, short within 5 weeks");
  s = shopIt([dukeFed, lg({ type: "freezer", item: "rat", kind: "count", qty: 9, date: "2026-12-19" })], [ratFz], [duke]);
  assert.strictEqual(s.bridge.length + s.soon.length, 0, "5 weeks or more: nothing to order");
  // an animal in blue or archived eats nothing coming up
  s = shopIt([dukeFed, lg({ type: "blue", animalId: "duke", date: "2026-12-22" }), lg({ type: "freezer", item: "rat", kind: "count", qty: 0, date: "2026-12-19" })], [ratFz], [duke]);
  assert.strictEqual(s.bridge.length + s.soon.length, 0, "a snake in blue isn't counted");

  // ---- the app (phone) ----
  const t = await boot({}, Date.parse("2026-12-24T15:00:00"));
  const doc = t.w.document, set = (id, v) => { const el = doc.getElementById(id); assert.ok(el, "no field " + id); el.value = v; el.dispatchEvent(new t.w.Event("input", { bubbles: true })); el.dispatchEvent(new t.w.Event("change", { bubbles: true })); };
  await t.addFeeder("Small Rats", 3);
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('[data-act="addanimal"]');
  t.fill("a_name", "Duke"); set("a_species", "Ball Python"); doc.getElementById("a_fz").value = "small_rats"; await t.click('[data-act="save"]');
  // Edit: Bought From, Shop Or Seller, Bag Size
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:freezer"]'); await t.click('[data-act="fzedit"][data-id="small_rats"]');
  assert.ok(t.$("#z_src") && t.$("#z_vendor") && t.$("#z_bag"), "the feeder's Edit has Bought From, Shop Or Seller and Bag Size");
  set("z_src", "order"); set("z_vendor", "Mail Mice Co"); set("z_bag", "20"); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "✅ Saved Small Rats", t.toast());
  const desc = () => M.P(t.R.db.lists.freezer.find((x) => M.P(x.description).id === "small_rats").description);
  assert.ok(desc().source === "order" && desc().vendor === "Mail Mice Co" && desc().bag === 20, JSON.stringify(desc()));
  await t.click('[data-act="fzedit"][data-id="small_rats"]');
  assert.strictEqual(t.$("#z_src").value, "order"); assert.strictEqual(t.$("#z_vendor").value, "Mail Mice Co"); assert.strictEqual(t.$("#z_bag").value, "20");
  await t.click('[data-act="save"]'); assert.strictEqual(t.toast(), "No Changes", "untouched: nothing written");
  assert.ok(/📦 Mail Order · Mail Mice Co · Bags Of 20/.test(t.$("main").textContent), "the size says where it comes from");
  // Old on the Freezer screen: 3 counted, and the only purchase is a bag from February (logged now, dated then)
  await t.click('.frow ~ .chips [data-act="fzbuy"][data-id="small_rats"]'); t.fill("z_qty", "6"); set("z_date", "2026-02-20"); await t.click('[data-act="save"]');
  assert.strictEqual(t.R.model.freezer[0].count, 3, "a purchase dated before the count isn't added to it");
  assert.ok(t.R.model.freezer[0].old, "the February bag is the oldest still in");
  assert.ok(t.$(".oldchip") && t.$(".oldchip").textContent === "Old", "the Old flag");
  assert.ok(/Oldest In The Freezer Bought Feb 20 \(307 Days Ago\): Use These First/.test(t.$("main").textContent), t.$("main").textContent.slice(0, 400));
  // Duke fed today from the freezer (the phone's Fed takes one out), then short: Order Or Bridge
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('[data-act="animal"][data-id="duke"]'); await t.click('.qgrid [data-act="quickfeed"], .k-qmenu [data-act="quickfeed"]');
  assert.ok(/Small Rats Taken From The Freezer \(2 Left\)/.test(t.toast()), t.toast());
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:freezer"]');
  await t.click('[data-act="fzcount"][data-id="small_rats"]'); t.fill("z_qty", "0"); await t.click('[data-act="save"]');
  const b = t.R.model.shopping;
  assert.strictEqual(b.bridge.map((x) => x.f.id).join(), "small_rats", "none left, Duke due before an order could arrive: " + JSON.stringify(b.bridge.map((x) => [x.f.id, x.qty])));
  const card = t.$$(".buycard").find((c) => /Order Or Bridge · Mail Mice Co/.test(c.textContent));
  assert.ok(t.$("main").textContent.includes("What To Buy") && card, "What To Buy on the Freezer screen");
  assert.ok(/Order A Bag Of 20, Or Bridge With \d+ From The Shop/.test(card.textContent), card.textContent);
  await t.click(card.querySelector('[data-act="fzbuy"]'));
  assert.strictEqual(t.$("#z_qty").value, "20", "Bought starts at a bag");
  t.fill("z_qty", "20"); await t.click('[data-act="save"]');
  assert.strictEqual(t.toast(), "✅ Bought 20 Small Rats");
  assert.strictEqual(t.R.model.shopping.bridge.length, 0, "bought: off the list");
  assert.ok(!t.$(".buycard"), "and What To Buy is gone");
  // a shop size short for the Shop Run, shown on Today's Freezer card
  await t.click('[data-act="fzedit"][data-id="small_rats"]'); set("z_src", "shop"); set("z_vendor", "Corner Pets"); set("z_bag", ""); await t.click('[data-act="save"]');
  assert.ok(!("bag" in desc()) && desc().source === "shop", "an emptied Bag Size leaves no field: " + JSON.stringify(desc()));
  await t.click('[data-act="fzcount"][data-id="small_rats"]'); t.fill("z_qty", "1"); await t.click('[data-act="save"]');
  assert.ok(t.R.model.shopping.shop.length === 1, "Shop Run");
  await t.click('[data-act="tab"][data-t="today"]');
  assert.ok(/🏪 Shop Run · Corner Pets: \d+ Small Rats/.test(t.$("main").textContent), "Today's Freezer card has the Shop Run line: " + t.$("main").textContent.slice(-300));
  assert.ok(!t.$('[data-act="pullnow"]'), "the phone has no Pulled button (Fed takes one out)");
  // the phone's feed sheet after a pull for this feed: doesn't take a second one out
  t.R.lock(async () => { t.R.db.lists.log.push(item("lx", "x", { id: "app-pull1", type: "freezer", kind: "pull", item: "small_rats", qty: 1, animalId: "duke", date: "2026-12-26", sortKey: Date.parse("2026-12-26T10:00:00"), ts: Date.parse("2026-12-26T10:00:00") })); t.R.refresh(); });
  await t.sleep(30); t.setNow(Date.parse("2026-12-26T15:00:00")); t.R.refresh(); t.R.render();
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('[data-act="animal"][data-id="duke"]'); await t.click('.qgrid [data-act="log"][data-kind="more"]');
  assert.strictEqual(t.$("#f_pull").checked, false, "already pulled for this feed: Take One Out starts unchecked");
  assert.ok(/One Was Already Pulled For This Feed/.test(t.$("#sheethost").textContent));
  console.log("test4601 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
