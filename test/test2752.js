// Leaflitter names that are also built-in words, and the sale toasts (Duet D2 L1, D4 #9, D7 #8, D2 L2, D2 L3, D2 L5):
// a colony named "__proto__" no longer stops the widget update; buyers named "__proto__" or "Constructor" show in the Sales
// Log's Top Buyers and open their page; a sale's save toast (Sale form, with or without 📦 Shipped) leaves out the buyer and
// the note; a trade with no How Many says no "Count Now"; a DOA refund on a sale with no price says it counts as Spent; a
// What Was Fed chip shows the box's food after a redraw.
const { boot, tick, check, done } = require("./iso-boot");
const J = JSON.stringify;
(async () => {
  // 1. a colony called __proto__ with care due: the widget still updates
  const old = { uid: "u-p", summary: "__proto__", status: "needs_action", description: J({ id: "bin-p", added: "2026-12-01", last_care: "2026-12-10", count: "40", v: 1 }) };
  const a = await boot({ files: { "fishroom/tanks.json": J([old]), "fishroom/log.json": "[]" } });
  const errs = []; a.w.addEventListener("error", (e) => errs.push(String(e.message || e.error)));
  const C = a.card;
  const n0 = a.widget.length;
  await C._script("isopod_add", { species: "Zebra", count: "20" }); await tick(700);
  const wj = a.widget[a.widget.length - 1];
  check(a.widget.length > n0 && errs.length === 0, `the widget updates after a change (${errs.join("; ") || "no errors"})`);
  check(wj && J(wj).includes("__proto__") && !Object.prototype.kinds, "it lists the __proto__ colony, and nothing lands on Object.prototype");

  // 2. buyers called __proto__ and Constructor
  for (const buyer of ["__proto__", "Constructor"]) await C._script("isopod_log", { species: "Zebra", event: "Sold", quantity: "1", price: "5", buyer });
  await tick(100);
  await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]');
  const txt = a.$("#isotoolov").textContent;
  check(!/Can't Show This/.test(txt) && /Top Buyers/.test(txt) && /__proto__1 Entry/.test(txt) && /Constructor1 Entry/.test(txt) && !/NaN|Object/.test(txt), "Top Buyers shows both, with their own counts");
  const row = a.$$("#isotoolov [data-isobuyer]").find((x) => /Constructor/.test(x.textContent));
  await a.click(row, 100);
  check(!/Isn't Here Any More/.test(a.toast()) && /Constructor/.test(a.$("#isotoolov").textContent), `Constructor's page opens (${a.toast()})`);

  // 3. the Sale form's toasts
  const b = await boot();
  const s = b.card._state;
  await b.card._script("isopod_add", { species: "Rubber Ducky", count: "80" });
  await b.card._script("isopod_add", { species: "Dairy Cow", count: "20-30" }); await tick(80);
  const sale = async (fill) => { await b.tab("money"); await b.click("#saleopen"); fill(); await b.click("#ssave", 500); return b.toast(); };
  let t = await sale(() => { b.type("#sfor", "Rubber Ducky"); b.type("#sqty", "10"); b.type("#sprice", "60"); b.type("#sbuyer", "Zq Buyer"); b.type("#snote", "zq friend price"); });
  check(/Logged: Dec 24 · Rubber Ducky · Sold 10 · \$60/.test(t) && !/Zq/i.test(t) && /Count Now 70/.test(t), `the sale's toast: no buyer, no note (${t})`);
  check(b.lists().log.some((x) => /Zq Buyer/.test(x.summary) && JSON.parse(x.description).note === "zq friend price"), "the entry itself still has the buyer and the note");
  t = await sale(() => { b.$("#sship").open = true; b.$("#sship").dispatchEvent(new b.w.Event("toggle")); b.type("#sfor", "Rubber Ducky"); b.type("#sqty", "5"); b.type("#sprice", "30"); b.type("#sbuyer", "Zq Other"); b.type("#snote", "zq note two"); b.type("#sh_car", "USPS"); });
  check(/Sold 5 · \$30 · 📦 Shipped Dec 24/.test(t) && !/Zq/i.test(t), `a shipped sale's toast: no buyer, no note (${t})`);
  // a trade with no How Many from a bin counted "20-30": nothing left it, so no Count Now
  t = await sale(() => { b.type("#stype", "Traded"); b.type("#sfor", "Dairy Cow"); });
  check(/Logged: Dec 24 · Dairy Cow · Traded/.test(t) && !/Count Now/.test(t), `a trade with no How Many: no Count Now (${t})`);
  // its DOA with a refund: kept, and said plainly
  await b.tab("colonies"); await b.click('[data-isotool="tools"]'); await b.click('#isotoolov [data-isotool="sales"]');
  await b.click(b.$$("#isotoolov [data-isosale]").find((r) => /Dairy Cow/.test(r.textContent)));
  await b.click('[data-isosaleform="doa"]');
  b.type("#sd_dead", "2"); b.type("#sd_ref", "18"); await b.click("#sd_doago", 200);
  check(/DOA Report Saved: 2 Arrived Dead · \$18(\.00)? Refund Counts As Spent In Money: No Price Was Logged/.test(b.toast()), `a refund on a trade says it counts as Spent (${b.toast()})`);
  check(s.isoTool === "saled", "the sale's page stays open");

  // 4. What Was Fed: after a redraw the chips show what the box holds
  const c = await boot();
  await c.card._script("isopod_add", { species: "Rubber Ducky", count: "40" }); await tick(80);
  await c.tab("colonies"); await c.click('[data-open="Rubber Ducky"]');
  c.type("#ev", "Protein"); await tick(80);
  const chip = (f) => c.$$("[data-ffood]").find((x) => x.dataset.ffood === f);
  const other = c.$$("[data-ffood]").find((x) => !x.classList.contains("on"));
  check(!!other, "a food chip that isn't picked");
  const food = other.dataset.ffood;
  await c.click(other, 60);
  check(c.$("#ffood").value === food && chip(food).classList.contains("on"), `tapped: ${food} picked, in the box`);
  c.card._render(); await tick(60);
  check(c.$("#ffood").value === food && chip(food).classList.contains("on") && chip(food).getAttribute("aria-pressed") === "true", "after a redraw the chip still shows picked");
  await c.click(chip(food), 60);
  check(c.$("#ffood").value === "" && !chip(food).classList.contains("on"), "a tap then lets it go (as it shows)");
  done("test2752");
})().catch((e) => { console.error(e); process.exit(1); });
