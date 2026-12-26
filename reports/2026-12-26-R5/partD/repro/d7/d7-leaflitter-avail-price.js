// D7: Leaflitter's Available List takes each line's starter price from the line's LAST SALE (what one buyer paid), the
// first time it's opened. A friend's discount or a $0 gift becomes the public asking price unless it's changed by hand.
// Run: REPO=<checkout> node d7-leaflitter-avail-price.js
const path = require("path"); const REPO = process.env.REPO || "/root/w/r5wD";
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
(async () => {
  const a = await boot(); const C = a.card, SELL = a.w.ARC.ISOSELL;
  for (const [sp, n] of [["Rubber Ducky", 80], ["Dairy Cow", 60], ["Zebra", 70]]) await C._script("isopod_add", { species: sp, count: String(n) });
  await C._script("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "10", price: "60", buyer: "Market Buyer" });
  await C._script("isopod_log", { species: "Rubber Ducky", event: "Sold", quantity: "10", price: "15", buyer: "My Friend", note: "friend price" });
  await C._script("isopod_log", { species: "Dairy Cow", event: "Sold", quantity: "10", price: "0", buyer: "Nephew", note: "gift" });
  await C._script("isopod_log", { species: "Zebra", event: "Sold", quantity: "1", price: "250", buyer: "Bulk Shop", note: "whole colony deal" });
  await tick(100);
  await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]'); await a.click("#isoavailopen");
  console.log("Available List preview, as it would be posted:\n" + (a.$("#isoavtext") ? a.$("#isoavtext").textContent : "(not open)"));
  process.exit(0);
})();
