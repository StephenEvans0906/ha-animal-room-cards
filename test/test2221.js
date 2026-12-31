// Leaflitter shipping on a sale (cards/isopod-room-card.js _shipHtml / _shipRead / _logWith, the shared Sale form's
// extraHtml) and a sale's page in the Sales Log (apps/isopod/src/isosell.js): the collapsed "📦 Shipped" row adds nothing
// when it's left shut; opened, the sale carries `ship` {date, pack, carrier, track} and its one toast's Undo takes the
// whole sale back. A sale's page adds or changes shipping later, and Buyer Reports DOA saves `doa` {date, n, refund, note}:
// a refund is its own Refunds row in Money (Spent, test5971), so the net is right, and Undo puts the entry back as it was.
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const C = a.card, s = C._state;
  await C._script("isopod_add", { species: "Rubber Ducky", count: "80" }); await tick(80);
  const log = () => a.lists().log.map((x) => JSON.parse(x.description)).filter((d) => d.event === "Sold");
  const openSale = async () => { await a.tab("money"); await a.click("#saleopen"); check(s.modal === "sale" && !!a.$("#sship"), "the Sale form has the 📦 Shipped row"); };
  // 1. shut: nothing extra
  await openSale();
  check(!a.$("#sship").open, "the Shipped row starts shut (0 taps when not shipped)");
  const sum = a.$("#sship summary"); check(sum && /📦 Shipped/.test(sum.textContent), "its title says 📦 Shipped");
  a.type("#sfor", "Rubber Ducky"); a.type("#sqty", "10"); a.type("#sprice", "60"); a.type("#sbuyer", "Sam");
  await a.click("#ssave", 300);
  check(log().length === 1 && !log()[0].ship, "a sale with the row shut has no ship");
  check(/Logged/.test(a.toast()), `toast: ${a.toast()}`);
  // 2. open: shipped with a heat pack by USPS
  await openSale();
  a.$("#sship").open = true; a.$("#sship").dispatchEvent(new a.w.Event("toggle"));
  a.type("#sfor", "Rubber Ducky"); a.type("#sqty", "10"); a.type("#sprice", "60"); a.type("#sbuyer", "Jo");
  a.type("#sh_pack", "heat"); a.type("#sh_car", "USPS"); a.type("#sh_trk", "9400 1000 0000 0000 0000 00");
  await a.click("#ssave", 500);
  let e = log().find((x) => x.buyer === "Jo");
  check(e && e.ship && e.ship.pack === "heat" && e.ship.carrier === "USPS" && e.ship.track === "9400100000000000000000" && e.ship.date === "2026-12-24", `the sale carries its shipping (${JSON.stringify(e && e.ship)})`);
  check(/📦 Shipped Dec 24 · Heat Pack · USPS/.test(a.toast()) && /Count Now 60/.test(a.toast()), `one toast says both: ${a.toast()}`);
  check(!s.modal, "the form closes");
  // Undo takes the whole sale back (count too)
  a.w.document.getElementById("toastact").click(); await tick(800);
  check(!log().some((x) => x.buyer === "Jo") && a.bins()[0].d.count == 70, `Undo: the sale and its shipping go, the count is back (${a.bins()[0].d.count}; ${a.toast()})`);
  // 3. a ship date too far ahead is refused
  await openSale(); a.$("#sship").open = true;
  a.type("#sfor", "Rubber Ducky"); a.type("#sqty", "5"); a.type("#sprice", "30"); a.type("#sh_date", "2027-03-01");
  await a.click("#ssave", 200);
  check(/30 Days Ahead/.test(a.toast()) && log().length === 1, "a ship date months ahead is refused");
  a.type("#sh_date", "2026-12-26"); a.type("#sh_pack", "cold"); a.type("#sh_car", ""); a.type("#sbuyer", "Kim"); // (the carrier box starts with the last one: test5974)
  // the row keeps what's typed over a redraw (Sold → Traded → Sold)
  a.type("#stype", "Traded"); await tick(80); a.type("#stype", "Sold"); await tick(80);
  check(a.$("#sship").open && a.$("#sh_pack").value === "cold" && a.$("#sh_date").value === "2026-12-26", "the Shipped row keeps its boxes over a redraw");
  a.type("#sfor", "Rubber Ducky"); a.type("#sqty", "5"); a.type("#sprice", "30"); a.type("#sbuyer", "Kim");
  await a.click("#ssave", 500);
  e = log().find((x) => x.buyer === "Kim"); check(e && e.ship && e.ship.pack === "cold" && e.ship.date === "2026-12-26" && !e.ship.carrier, `cold pack, no carrier (${JSON.stringify(e && e.ship)})`);

  // 4. the Sales Log: the shipped sale has 📦; its page shows the shipping; Add Shipping to the first one
  await a.tab("colonies"); await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]');
  const rows = a.$$("#isotoolov [data-isosale]");
  check(rows.some((r) => /Kim/.test(r.textContent) && /📦/.test(r.textContent)) && rows.some((r) => /Sam/.test(r.textContent) && !/📦/.test(r.textContent)), "📦 on the shipped sale only");
  await a.click(rows.find((r) => /Sam/.test(r.textContent)));
  check(s.isoTool === "saled" && /Not marked as shipped/.test(a.$("#isotoolov").textContent), "a sale's page: not shipped yet");
  await a.click('[data-isosaleform="ship"]');
  a.type("#sd_car", "FedEx"); a.type("#sd_trk", "7777 8888"); await a.click("#sd_shipgo", 300);
  e = log().find((x) => x.buyer === "Sam");
  check(e.ship && e.ship.carrier === "FedEx" && e.ship.track === "77778888" && /Saved: 📦 Shipped/.test(a.toast()), `shipping added later (${a.toast()})`);
  check(/FedEx[\s\S]*77778888/.test(a.$("#isotoolov").textContent) && !!a.$("#sd_trkcopy"), "the page shows it, with Copy Tracking");
  a.w.document.getElementById("toastact").click(); await tick(300);
  check(!log().find((x) => x.buyer === "Sam").ship, "Undo takes the shipping off again");
  // 5. Buyer Reports DOA: 3 of 10 dead, $18 refund
  const moneyNet = () => { const m = C._model().money; const In = m.sales.reduce((t, x) => t + (+x.price || 0), 0), fees = m.sales.reduce((t, x) => t + (+x.fee || 0), 0), out = m.spends.reduce((t, x) => t + (+x.price || 0), 0); return In - fees - out; };
  const before = moneyNet();
  await a.click('[data-isosaleform="doa"]');
  check(a.$("#sd_dead").value === "" && /10/.test(a.$("#sd_dead").placeholder), "How Many Dead starts empty, the sale's count as a hint (R7)");
  a.type("#sd_dead", "11"); await a.click("#sd_doago", 100); check(/Only 10 Were In This Sale/.test(a.toast()), "more dead than sold is refused");
  a.type("#sd_dead", "3"); a.type("#sd_ref", "80"); await a.click("#sd_doago", 100); check(/Can't Be More Than The Sale/.test(a.toast()), "a refund over the sale is refused");
  a.type("#sd_ref", "18"); a.type("#sd_dnote", "Photo sent, cold box"); await a.click("#sd_doago", 300);
  e = log().find((x) => x.buyer === "Sam");
  check(e.doa && e.doa.n === 3 && e.doa.refund === 18 && e.doa.note === "Photo sent, cold box" && e.doa.date === "2026-12-24", `doa saved (${JSON.stringify(e.doa)})`);
  check(/DOA Report Saved: 3 Arrived Dead · \$18(\.00)? Refund In Money/.test(a.toast()), `toast: ${a.toast()}`);
  check(Math.abs(moneyNet() - (before - 18)) < 0.001, `Money's net drops by the refund (${before} → ${moneyNet()})`);
  check(/Arrived Dead[\s\S]*3 Of 10[\s\S]*Refunded[\s\S]*\$18/.test(a.$("#isotoolov").textContent), "the page shows the report");
  a.w.document.getElementById("toastact").click(); await tick(300);
  check(!log().find((x) => x.buyer === "Sam").doa && Math.abs(moneyNet() - before) < 0.001, "Undo takes the report and refund back");
  await a.click('[data-isosaleform="doa"]'); a.type("#sd_dead", "0"); await a.click("#sd_doago", 300);
  check(log().find((x) => x.buyer === "Sam").doa.n === 0, "0 dead (all alive, a claim checked) is fine");
  await a.click("#sd_doadel", 300);
  check(!log().find((x) => x.buyer === "Sam").doa && /DOA Report Removed/.test(a.toast()), "Remove DOA Report");
  // Back to the Sales Log
  await a.back(); check(s.isoTool === "sales", "Back from a sale's page: the Sales Log");
  // 6. Edit Entry keeps ship (it only drops boxes a kind doesn't have)
  const it = a.lists().log.find((x) => JSON.parse(x.description).buyer === "Kim");
  const d0 = JSON.parse(it.description); C._isoStrip(d0);
  check(d0.ship && d0.ship.pack === "cold", "Edit Entry's tidy-up keeps a sale's ship");
  done("test2221");
})().catch((e) => { console.error(e); process.exit(1); });
