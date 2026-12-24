// Isopod Phase I9 (test258): app/www/isopodlogic.js. isoLog is a JavaScript copy of script.isopod_log: each case below is what
// Home Assistant's script did with a throwaway bin on 2026-12-23 (recorded live), and isoLog must give the same entry, bin
// and tended check. Also: the module loads in Node and in the bundle, and the card uses it (one copy of the rules).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const L = require("../app/www/isopodlogic.js");
const J = JSON.stringify;
const TODAY = "2026-12-22";
const bin = (d, status = "needs_action") => ({ description: J(d), status });

// 1. a backdated sale with price, fee and platform (recorded entry and bin, exactly)
{
  const r = L.isoLog(bin({ count: "20-30", archived: true, notes: "temporary test record, safe to delete" }),
    { species: "Zz Claude Test Bin", event: "Sold", quantity: "5", price: "12.50", buyer: "Sam", what: "5ct", fee: "1.50", platform: "eBay", date: "2026-12-20" },
    { now: 1798003760588, today: TODAY });
  assert.strictEqual(r.summary, "Dec 20 · Zz Claude Test Bin · Sold 5 · $12.5 · 5ct · → Sam");
  assert.strictEqual(J(r.entry), J({ type: "event", id: "ha-1798003760588", date: "2026-12-20", sortKey: 1797830960588, species: "Zz Claude Test Bin", event: "Sold", qty: 5, price: 12.5, what: "5ct", buyer: "Sam", platform: "eBay", fee: 1.5, fx: { bin: "Zz Claude Test Bin", at: 1798003760588, count: "20-30", countNote: "" }, updated: 1798003760588, v: 1 }));
  assert.strictEqual(J(r.next), J({ count: 20, archived: true, notes: "temporary test record, safe to delete", updated: 1798003760588, v: 1 }));
}
// 2. the other live runs (bin counts and dates after each step)
const steps = (start, list, status = "needs_action") => {
  let b = bin(start, status), out = [];
  for (const [input, now] of list) { const r = L.isoLog(b, { species: "Zz", ...input }, { now, today: TODAY }); b = bin(r.next, r.status); out.push(r); }
  return out;
};
{
  // Count Update "40-50" → 45 with its note; Loss 3 → 42 (note dropped); Count Update "lots" → text
  const [a, b, c] = steps({ count: 20 }, [[{ event: "Count Update", quantity: "40-50" }, 1], [{ event: "Loss", quantity: "3" }, 2], [{ event: "Count Update", quantity: "lots" }, 3]]);
  assert.deepStrictEqual([a.next.count, a.next.countNote], [45, "40-50"]);
  assert.deepStrictEqual([b.next.count, "countNote" in b.next], [42, false]);
  assert.deepStrictEqual([c.next.count, c.next.countNote], ["lots", "lots"]);
  assert.strictEqual(a.entry.qty, "40-50"); assert.strictEqual(b.entry.qty, 3);
}
{
  // a misting dated last week keeps "Dec 20" and the bin due; today's sets 2026-12-22 and checks it off
  const [a, b] = steps({ count: 10, last_care: "Dec 20" }, [[{ event: "Misted & Fed", date: "2026-12-14" }, 1], [{ event: "Misted & Fed" }, 2]]);
  assert.strictEqual(a.next.last_care, "Dec 20"); assert.strictEqual(a.status, "needs_action");
  assert.strictEqual(J(a.entry.fx), J({ bin: "Zz", at: 1, last_care: "Dec 20", status: "needs_action" }));
  assert.strictEqual(b.next.last_care, "2026-12-22"); assert.strictEqual(b.status, "completed");
}
{
  // Bought 5 into the bin → 15 (fx has the count); no_count leaves it (noCount); an open order leaves it
  const [a, b, c] = steps({ count: 10 }, [[{ event: "Bought", quantity: "5", price: "20", cat: "Isopods", seller: "Test Seller", platform: "Facebook" }, 1], [{ event: "Bought", quantity: "7", price: "9", cat: "Isopods", no_count: true }, 2], [{ event: "Bought", quantity: "10", price: "30", cat: "Isopods", order: "open" }, 3]]);
  assert.strictEqual(a.next.count, 15); assert.strictEqual(J(a.entry.fx), J({ bin: "Zz", at: 1, count: 10, countNote: "" }));
  assert.strictEqual(b.next.count, 15); assert.strictEqual(b.entry.noCount, true); assert.ok(!("count" in b.entry.fx));
  assert.strictEqual(c.next.count, 15); assert.strictEqual(c.entry.order, "open");
}
{
  // Split 5 out of 20 → 15; Arrived 8 → 23; Split In 5 into an uncounted bin → 5; a top-up date
  const [a, b] = steps({ count: 20 }, [[{ event: "Split", quantity: "5", pair: "p-test" }, 1], [{ event: "Arrived", quantity: "8" }, 2]]);
  assert.strictEqual(a.next.count, 15); assert.strictEqual(a.entry.pair, "p-test"); assert.strictEqual(b.next.count, 23);
  const [c] = steps({}, [[{ event: "Split In", quantity: "5", pair: "p-test" }, 4]]); assert.strictEqual(c.next.count, 5);
  const [t] = steps({}, [[{ event: "Litter / Substrate Top-Up" }, 5]]); assert.strictEqual(t.next.topup, TODAY);
}
// 3. refusals as the script gives them
assert.strictEqual(J(L.isoLog(null, { species: "Nope", event: "Protein" }, { now: 1, today: TODAY })), J({ ok: false, error: "No bin named Nope" }));
assert.strictEqual(L.isoLog(null, { event: "Protein" }, { now: 1, today: TODAY }).error, "Pick a bin for Protein");
assert.strictEqual(L.isoLog(null, { event: "Bought", price: "40", what: "Moss", cat: "Supplies" }, { now: 1, today: TODAY }).summary, "Dec 22 · General · Bought · $40 · Moss");

// 4. one copy: the bundle carries the module before the card, and the card reads its rules from it
const card = fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8");
assert.ok(/= window\.IsopodLogic;/.test(card) && !/const countParse = /.test(card) && !/const IsoLogic = \{/.test(card), "the card has no copy of its own");
const dist = fs.readFileSync(path.join(__dirname, "../dist/ha-animal-room-cards.js"), "utf8");
const at = dist.search(/root\.IsopodLogic\s*=\s*api/); // the bundle is minified (build/build.js)
assert.ok(at > 0 && at < dist.indexOf("class IsopodRoomCard"), "bundled before the card");
console.log("test258 ok");
