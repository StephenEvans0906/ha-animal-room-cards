// Isopod Phase I9 (test258): app/www/isopodlogic.js. isoLog is a JavaScript copy of script.isopod_log: each case below is what
// Home Assistant's script did with a throwaway bin on 2026-12-23 (recorded live), and isoLog must give the same entry, bin
// and tended check (2b was recorded later, see there). Also: the module loads in Node and in the bundle, and the card uses it (one copy of the rules).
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
const steps = (start, list, status = "needs_action", more = {}) => {
  let b = bin(start, status), out = [];
  for (const [input, now] of list) { const r = L.isoLog(b, { species: "Zz", ...input }, { now, today: TODAY, ...more }); b = bin(r.next, r.status); out.push(r); }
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
  // (since Duet R5: an Arrived needs its open order on the bin, a Split In its Split on a bin of the same species and line)
  const ord = { description: J({ type: "event", id: "order-1", species: "Zz", event: "Bought", qty: 8, order: "open" }) };
  const half = { description: J({ type: "event", id: "s1", species: "Zz #1", event: "Split", qty: 5, pair: "p-test" }) };
  const [a, b] = steps({ count: 20 }, [[{ event: "Split", quantity: "5", pair: "p-test" }, 1], [{ event: "Arrived", quantity: "8", pair: "order-1" }, 2]], "needs_action", { log: [ord] });
  assert.strictEqual(a.next.count, 15); assert.strictEqual(a.entry.pair, "p-test"); assert.strictEqual(b.next.count, 23);
  const [c] = steps({}, [[{ event: "Split In", quantity: "5", pair: "p-test" }, 4]], "needs_action", { log: [half], bins: [{ summary: "Zz #1", description: "{}" }] }); assert.strictEqual(c.next.count, 5);
  const [t] = steps({}, [[{ event: "Litter / Substrate Top-Up" }, 5]]); assert.strictEqual(t.next.topup, TODAY);
}
// 2b. a Count Update dated before the bin's added date is logged and leaves the count alone (recorded 2026-12-24 from the script
// itself, run in a separate Home Assistant with a made-up bin). null: the script didn't write to the bin.
{
  const rec = [
    ["before added", {"count": 40, "countNote": "35-45", "added": "Dec 9, 2026"}, {"event": "Count Update", "quantity": "12", "date": "2026-12-08"},
      "Dec 8 · Zz · Count Update 12", {"type": "event", "id": "ha-1797973200000", "date": "2026-12-08", "sortKey": 1796763600000, "species": "Zz", "event": "Count Update", "qty": 12, "fx": {"bin": "Zz", "at": 1797973200000, "count": 40, "countNote": "35-45"}, "updated": 1797973200000, "v": 1},
      null],
    ["range, ISO added", {"count": 40, "added": "2026-12-09"}, {"event": "Count Update", "quantity": "20-30", "date": "2025-12-31"},
      "Dec 31 · Zz · Count Update 20-30", {"type": "event", "id": "ha-1797973200000", "date": "2025-12-31", "sortKey": 1767214800000, "species": "Zz", "event": "Count Update", "qty": "20-30", "fx": {"bin": "Zz", "at": 1797973200000, "count": 40, "countNote": ""}, "updated": 1797973200000, "v": 1},
      null],
    ["uncounted bin", {"added": "Dec 11, 2026"}, {"event": "Count Update", "quantity": "12", "date": "2026-12-10"},
      "Dec 10 · Zz · Count Update 12", {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": 12, "fx": {"bin": "Zz", "at": 1797973200000, "count": "", "countNote": ""}, "updated": 1797973200000, "v": 1},
      null],
    ["on the added day", {"count": 40, "countNote": "35-45", "added": "Dec 9, 2026"}, {"event": "Count Update", "quantity": "12", "date": "2026-12-09"},
      "Dec 9 · Zz · Count Update 12", {"type": "event", "id": "ha-1797973200000", "date": "2026-12-09", "sortKey": 1796850000000, "species": "Zz", "event": "Count Update", "qty": 12, "fx": {"bin": "Zz", "at": 1797973200000, "count": 40, "countNote": "35-45"}, "updated": 1797973200000, "v": 1},
      {"count": 12, "added": "Dec 9, 2026", "updated": 1797973200000, "v": 1}],
    ["after added", {"count": 40, "added": "Dec 9, 2026"}, {"event": "Count Update", "quantity": "12"},
      "Dec 22 · Zz · Count Update 12", {"type": "event", "id": "ha-1797973200000", "date": "2026-12-22", "sortKey": 1797973200000, "species": "Zz", "event": "Count Update", "qty": 12, "fx": {"bin": "Zz", "at": 1797973200000, "count": 40, "countNote": ""}, "updated": 1797973200000, "v": 1},
      {"count": 12, "added": "Dec 9, 2026", "updated": 1797973200000, "v": 1}],
    ["no added date", {"count": 40}, {"event": "Count Update", "quantity": "12", "date": "2020-01-01"},
      "Jan 1 · Zz · Count Update 12", {"type": "event", "id": "ha-1797973200000", "date": "2020-01-01", "sortKey": 1577912400000, "species": "Zz", "event": "Count Update", "qty": 12, "fx": {"bin": "Zz", "at": 1797973200000, "count": 40, "countNote": ""}, "updated": 1797973200000, "v": 1},
      {"count": 12, "updated": 1797973200000, "v": 1}],
    ["loss before added", {"count": 40, "added": "Dec 9, 2026"}, {"event": "Loss", "quantity": "3", "date": "2026-12-08"},
      "Dec 8 · Zz · Loss 3", {"type": "event", "id": "ha-1797973200000", "date": "2026-12-08", "sortKey": 1796763600000, "species": "Zz", "event": "Loss", "qty": 3, "fx": {"bin": "Zz", "at": 1797973200000, "count": 40, "countNote": ""}, "updated": 1797973200000, "v": 1},
      {"count": 37, "added": "Dec 9, 2026", "updated": 1797973200000, "v": 1}],
  ];
  for (const [name, start, input, summary, entry, after] of rec) {
    const r = L.isoLog(bin(start), { species: "Zz", ...input }, { now: 1797973200000, today: TODAY });
    assert.strictEqual(r.summary, summary, name);
    assert.deepStrictEqual(r.entry, entry, name);
    assert.deepStrictEqual(r.next, after || start, name);
  }
  // the card's recount after a save, an edit or a delete keeps to the same rule
  const it = (id, date, qty, o) => ({ it: {}, d: { type: "event", id, species: "Zz", event: "Count Update", qty, date, sortKey: Date.parse(`${date}T19:00:00Z`), fx: { bin: "Zz", at: 5e12 }, ...o } });
  const item = { ...bin({ id: "b", count: 40, added: "Dec 9, 2026" }), summary: "Zz" }, early = it("e", "2026-12-08", 12), t0 = Date.parse("2026-12-22T19:00:00Z");
  const saved = L.IsoLogic.fix(item, [early], { added: [early.d], pre: { count: 40, added: "Dec 9, 2026" }, t0 }).next;
  assert.strictEqual(saved.count, 40, "saving it");
  assert.strictEqual(L.IsoLogic.fix(item, [], { removed: [early.d], t0 }).next.count, 40, "deleting it");
  const moved = it("e", "2026-12-10", 12);
  assert.strictEqual(L.IsoLogic.fix(item, [moved], { removed: [early.d], added: [moved.d], pre: { count: 40 }, t0 }).next.count, 12, "its date corrected to after the bin was added: it counts");
  const loss = it("l", "2026-12-11", 3, { event: "Loss" });
  assert.strictEqual(L.IsoLogic.fix(item, [early, loss], { added: [loss.d], pre: { count: 40 }, t0 }).next.count, 37, "a later entry doesn't bring it back");
}
// 2c. a backdated Count Update keeps the bin's later entries on top and saves the typed count as countBase; a Split, Split In or
// Arrived with no pair is refused (recorded 2026-12-25 from the script itself, run in a separate Home Assistant with a made-up
// bin and log). null: the script didn't write to the bin.
{
  const rec = [
    ["split", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "120", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Split-2026-12-15-12", "date": "2026-12-15", "sortKey": 1797361200000, "species": "Zz", "event": "Split", "updated": 1, "v": 1, "qty": 10, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}, "pair": "p"}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": 120, "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 110, "added": "Dec 1, 2026", "countBase": {"n": 120, "text": "", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
    ["all kinds", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "20-30", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Arrived-2026-12-14-12", "date": "2026-12-14", "sortKey": 1797274800000, "species": "Zz", "event": "Arrived", "updated": 1, "v": 1, "qty": 8, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}, "pair": "o"}, {"type": "event", "id": "ha-Sold-2026-12-11-12", "date": "2026-12-11", "sortKey": 1797015600000, "species": "Zz", "event": "Sold", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1}}, {"type": "event", "id": "ha-Traded-2026-12-12-12", "date": "2026-12-12", "sortKey": 1797102000000, "species": "Zz", "event": "Traded", "updated": 1, "v": 1, "qty": 2, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Loss-2026-12-13-12", "date": "2026-12-13", "sortKey": 1797188400000, "species": "Zz", "event": "Loss", "updated": 1, "v": 1, "qty": 1, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Split-2026-12-15-12", "date": "2026-12-15", "sortKey": 1797361200000, "species": "Zz", "event": "Split", "updated": 1, "v": 1, "qty": 4, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Split In-2026-12-16-12", "date": "2026-12-16", "sortKey": 1797447600000, "species": "Zz", "event": "Split In", "updated": 1, "v": 1, "qty": 6, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Bought-2026-12-17-12", "date": "2026-12-17", "sortKey": 1797534000000, "species": "Zz", "event": "Bought", "updated": 1, "v": 1, "qty": 3, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": "20-30", "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 30, "added": "Dec 1, 2026", "countBase": {"n": 25, "text": "", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
    ["uncounted ones ignored", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "120", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Bought-2026-12-11-12", "date": "2026-12-11", "sortKey": 1797015600000, "species": "Zz", "event": "Bought", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}, "noCount": true}, {"type": "event", "id": "ha-Bought-2026-12-12-12", "date": "2026-12-12", "sortKey": 1797102000000, "species": "Zz", "event": "Bought", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1}}, {"type": "event", "id": "ha-Split-2026-12-13-12", "date": "2026-12-13", "sortKey": 1797188400000, "species": "Zz", "event": "Split", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1}}, {"type": "event", "id": "ha-Split In-2026-12-13-13", "date": "2026-12-13", "sortKey": 1797192000000, "species": "Zz", "event": "Split In", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1}}, {"type": "event", "id": "ha-Arrived-2026-12-14-12", "date": "2026-12-14", "sortKey": 1797274800000, "species": "Zz", "event": "Arrived", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1}}, {"type": "event", "id": "ha-Note-2026-12-14-12", "date": "2026-12-14", "sortKey": 1797274800000, "species": "Zz", "event": "Note", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": 120, "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 120, "added": "Dec 1, 2026", "countBase": {"n": 120, "text": "", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
    ["floor order", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "5", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Split In-2026-12-13-12", "date": "2026-12-13", "sortKey": 1797188400000, "species": "Zz", "event": "Split In", "updated": 1, "v": 1, "qty": 10, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Sold-2026-12-12-12", "date": "2026-12-12", "sortKey": 1797102000000, "species": "Zz", "event": "Sold", "updated": 1, "v": 1, "qty": 8, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": 5, "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 10, "added": "Dec 1, 2026", "countBase": {"n": 5, "text": "", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
    ["later count wins", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "120", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Loss-2026-12-11-12", "date": "2026-12-11", "sortKey": 1797015600000, "species": "Zz", "event": "Loss", "updated": 1, "v": 1, "qty": 3, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Count Update-2026-12-12-12", "date": "2026-12-12", "sortKey": 1797102000000, "species": "Zz", "event": "Count Update", "updated": 1, "v": 1, "qty": "60-70", "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Sold-2026-12-13-12", "date": "2026-12-13", "sortKey": 1797188400000, "species": "Zz", "event": "Sold", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": 120, "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 60, "added": "Dec 1, 2026", "countBase": {"n": 120, "text": "", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
    ["same day later", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "120", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Sold-2026-12-10-18", "date": "2026-12-10", "sortKey": 1796950800000, "species": "Zz", "event": "Sold", "updated": 1, "v": 1, "qty": 7, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": 120, "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 113, "added": "Dec 1, 2026", "countBase": {"n": 120, "text": "", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
    ["text then in", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "lots", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Split In-2026-12-12-12", "date": "2026-12-12", "sortKey": 1797102000000, "species": "Zz", "event": "Split In", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": "lots", "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 5, "added": "Dec 1, 2026", "countBase": {"n": null, "text": "lots", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
    ["before added", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "120", "date": "2026-11-20"},
      [{"type": "event", "id": "ha-Sold-2026-12-12-12", "date": "2026-12-12", "sortKey": 1797102000000, "species": "Zz", "event": "Sold", "updated": 1, "v": 1, "qty": 5, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-11-20", "sortKey": 1795208400000, "species": "Zz", "event": "Count Update", "qty": 120, "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, null],
    ["no log", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026"}, {"event": "Count Update", "quantity": "20-30", "date": "2026-12-10"},
      [],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": "20-30", "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 25, "added": "Dec 1, 2026", "countNote": "20-30", "updated": 1797973200000, "v": 1}],
    ["old base", {"count": 130, "countNote": "~130", "added": "Dec 1, 2026", "countBase": {"n": 1, "text": "", "at": 1797793200000, "seen": ["x"]}}, {"event": "Count Update", "quantity": "1.5k", "date": "2026-12-10"},
      [{"type": "event", "id": "ha-Sold-2026-12-12-12", "date": "2026-12-12", "sortKey": 1797102000000, "species": "Zz", "event": "Sold", "updated": 1, "v": 1, "qty": "x", "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}, {"type": "event", "id": "ha-Sold-2026-12-12-13", "date": "2026-12-12", "sortKey": 1797105600000, "species": "Zz", "event": "Sold", "updated": 1, "v": 1, "qty": 4, "fx": {"bin": "Zz", "at": 1, "count": 9, "countNote": ""}}],
      {"type": "event", "id": "ha-1797973200000", "date": "2026-12-10", "sortKey": 1796936400000, "species": "Zz", "event": "Count Update", "qty": "1.5k", "fx": {"bin": "Zz", "at": 1797973200000, "count": 130, "countNote": "~130"}, "updated": 1797973200000, "v": 1}, {"count": 1496, "added": "Dec 1, 2026", "countBase": {"n": 1500, "text": "", "at": 1796936400000, "seen": ["ha-1797973200000"]}, "updated": 1797973200000, "v": 1}],
  ];
  for (const [name, start, input, log, entry, after] of rec) {
    const r = L.isoLog(bin(start), { species: "Zz", ...input }, { now: 1797973200000, today: TODAY, log: log.map((d) => ({ description: J(d) })) });
    assert.deepStrictEqual(r.entry, entry, name);
    assert.deepStrictEqual(r.next, after || start, name);
  }
  const split = "A split is made in the app or on the dashboard, where the line check runs: open the colony and use Split";
  for (const [event, error] of [["Split", split], ["Split In", split], ["Arrived", "An Arrived needs its order: mark the order Arrived on the colony"]])
    assert.deepStrictEqual(L.isoLog(bin({ count: 130 }), { species: "Zz", event, quantity: "5", pair: "  " }, { now: 1797973200000, today: TODAY }), { ok: false, error });
}
// 2d. Keep Lines Pure and Mixed Bin (Duet R5): what script.isopod_log and script.isopod_add themselves answer to the cases of
// test3001 and test3007 (recorded 2026-12-26 in a separate Home Assistant; the same cases, with throwaway names, gave the same
// results on the live scripts). [bins and log, input, error or null, the bin's count after (null: the bin wasn't written to)]
{
  const S = require("../apps/isopod/src/isoscripts.js");
  const sets = [
    [[["Dairy Cow #1", {"id": "b1", "count": 100, "guide": "laevis-dairy-cow", "care": {"name": "Dairy Cow (Porcellio laevis)"}}], ["Dairy Cow #2", {"id": "b2", "count": 50, "guide": "laevis-dairy-cow", "care": {"name": "Dairy Cow (Porcellio laevis)"}}], ["Rubber Ducky", {"id": "b3", "count": 20, "guide": "cubaris-rubber-ducky"}], ["Kim", {"id": "b4", "count": 40}], ["Zebra", {"id": "b5", "count": ""}], ["Colony 3", {"id": "b6", "count": ""}]], [{"type": "event", "id": "s-dc", "species": "Dairy Cow #1", "event": "Split", "qty": 5, "pair": "p-dc"}, {"type": "event", "id": "s-kim", "species": "Kim", "event": "Split", "qty": 5, "pair": "p-kim"}, {"type": "event", "id": "s-kim2", "species": "Kim", "event": "Split", "qty": 5, "pair": "p-kim2"}, {"type": "event", "id": "ord", "species": "Rubber Ducky", "event": "Bought", "qty": 7, "order": "open", "what": "Rubber Ducky"}, {"type": "event", "id": "ord2", "species": "Rubber Ducky", "event": "Bought", "qty": 7, "order": "arrived"}, {"type": "event", "id": "a-zebra", "species": "Zebra", "event": "Added"}]],
    [[["Dairy Cow #1", {"id": "b1", "count": 100, "guide": "laevis-dairy-cow", "care": {"name": "Dairy Cow (Porcellio laevis)"}}], ["Dairy Cow #2", {"id": "b2", "count": 50, "guide": "laevis-dairy-cow", "care": {"name": "Dairy Cow (Porcellio laevis)"}}], ["Rubber Ducky", {"id": "b3", "count": 20, "guide": "cubaris-rubber-ducky"}], ["Kim", {"id": "b4", "count": 40}], ["Zebra", {"id": "b5", "count": ""}], ["Colony 3", {"id": "b6", "count": ""}]], [{"type": "event", "id": "s-dc", "species": "Dairy Cow #1", "event": "Split", "qty": 5, "pair": "p-dc"}, {"type": "event", "id": "s-kim", "species": "Kim", "event": "Split", "qty": 5, "pair": "p-kim"}, {"type": "event", "id": "s-kim2", "species": "Kim", "event": "Split", "qty": 5, "pair": "p-kim2"}, {"type": "event", "id": "ord", "species": "Rubber Ducky", "event": "Bought", "qty": 7, "order": "open", "what": "Rubber Ducky"}, {"type": "event", "id": "ord2", "species": "Rubber Ducky", "event": "Bought", "qty": 7, "order": "arrived"}, {"type": "event", "id": "a-zebra", "species": "Zebra", "event": "Added"}, {"type": "event", "id": "app-1798000000000", "date": "2026-12-26", "sortKey": 1798345600000, "species": "Dairy Cow #2", "event": "Split In", "qty": 5, "pair": "p-dc", "fx": {"bin": "Dairy Cow #2", "at": 1798000000000, "count": 50, "countNote": ""}, "updated": 1798000000000, "v": 1}]],
    [[["Dairy Cow #1", {"id": "b1", "count": 100, "guide": "laevis-dairy-cow", "care": {"name": "Dairy Cow (Porcellio laevis)"}}], ["Dairy Cow #2", {"id": "b2", "count": 50, "guide": "laevis-dairy-cow", "care": {"name": "Dairy Cow (Porcellio laevis)"}, "line": "Line A"}], ["Rubber Ducky", {"id": "b3", "count": 20, "guide": "cubaris-rubber-ducky"}], ["Kim", {"id": "b4", "count": 40}], ["Zebra", {"id": "b5", "count": ""}], ["Colony 3", {"id": "b6", "count": ""}]], [{"type": "event", "id": "s-dc", "species": "Dairy Cow #1", "event": "Split", "qty": 5, "pair": "p-dc"}, {"type": "event", "id": "s-kim", "species": "Kim", "event": "Split", "qty": 5, "pair": "p-kim"}, {"type": "event", "id": "s-kim2", "species": "Kim", "event": "Split", "qty": 5, "pair": "p-kim2"}, {"type": "event", "id": "ord", "species": "Rubber Ducky", "event": "Bought", "qty": 7, "order": "open", "what": "Rubber Ducky"}, {"type": "event", "id": "ord2", "species": "Rubber Ducky", "event": "Bought", "qty": 7, "order": "arrived"}, {"type": "event", "id": "a-zebra", "species": "Zebra", "event": "Added"}]],
    [[["Dairy Cow", {"id": "b1", "count": 100, "guide": "laevis-dairy-cow"}], ["Rubber Ducky", {"id": "b2", "count": 20, "guide": "cubaris-rubber-ducky"}], ["Mutt Bin", {"id": "b3", "count": 10, "mixed": true}], ["Cleanup Crew", {"id": "b4", "count": 5, "mixed": true}], ["Kim", {"id": "b5", "count": 30}]], [{"type": "event", "id": "s1", "species": "Dairy Cow", "event": "Split", "qty": 5, "pair": "p1"}, {"type": "event", "id": "s2", "species": "Rubber Ducky", "event": "Split", "qty": 3, "pair": "p2"}, {"type": "event", "id": "s3", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p3"}, {"type": "event", "id": "s4", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p4"}]],
    [[["Dairy Cow", {"id": "b1", "count": 100, "guide": "laevis-dairy-cow"}], ["Rubber Ducky", {"id": "b2", "count": 20, "guide": "cubaris-rubber-ducky"}], ["Mutt Bin", {"id": "b3", "count": 10, "mixed": true}], ["Cleanup Crew", {"id": "b4", "count": 5, "mixed": true}], ["Kim", {"id": "b5", "count": 30}]], [{"type": "event", "id": "s1", "species": "Dairy Cow", "event": "Split", "qty": 5, "pair": "p1"}, {"type": "event", "id": "s2", "species": "Rubber Ducky", "event": "Split", "qty": 3, "pair": "p2"}, {"type": "event", "id": "s3", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p3"}, {"type": "event", "id": "s4", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p4"}, {"type": "event", "id": "app-1798000000000", "date": "2026-12-26", "sortKey": 1798345600000, "species": "Mutt Bin", "event": "Split In", "qty": 5, "pair": "p1", "fx": {"bin": "Mutt Bin", "at": 1798000000000, "count": 10, "countNote": ""}, "updated": 1798000000000, "v": 1}]],
    [[["Dairy Cow", {"id": "b1", "count": 100, "guide": "laevis-dairy-cow"}], ["Rubber Ducky", {"id": "b2", "count": 20, "guide": "cubaris-rubber-ducky"}], ["Mutt Bin", {"id": "b3", "count": 10, "mixed": true}], ["Cleanup Crew", {"id": "b4", "count": 5, "mixed": true}], ["Kim", {"id": "b5", "count": 30}], ["Mutt Bin #2", {"id": "b6", "count": ""}]], [{"type": "event", "id": "s1", "species": "Dairy Cow", "event": "Split", "qty": 5, "pair": "p1"}, {"type": "event", "id": "s2", "species": "Rubber Ducky", "event": "Split", "qty": 3, "pair": "p2"}, {"type": "event", "id": "s3", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p3"}, {"type": "event", "id": "s4", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p4"}]],
    [[["Dairy Cow", {"id": "b1", "count": 100, "guide": "laevis-dairy-cow"}], ["Rubber Ducky", {"id": "b2", "count": 20, "guide": "cubaris-rubber-ducky"}], ["Mutt Bin", {"id": "b3", "count": 10, "mixed": true}], ["Cleanup Crew", {"id": "b4", "count": 5, "mixed": true}], ["Kim", {"id": "b5", "count": 30}], ["Mutt Bin #2", {"id": "b6", "count": "", "mixed": true}]], [{"type": "event", "id": "s1", "species": "Dairy Cow", "event": "Split", "qty": 5, "pair": "p1"}, {"type": "event", "id": "s2", "species": "Rubber Ducky", "event": "Split", "qty": 3, "pair": "p2"}, {"type": "event", "id": "s3", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p3"}, {"type": "event", "id": "s4", "species": "Mutt Bin", "event": "Split", "qty": 2, "pair": "p4"}]],
  ];
  const rec = [
    [0, {"species": "Rubber Ducky", "event": "Split In", "quantity": "5", "note": "From Dairy Cow #1", "pair": "made-up-1"}, "A Split In comes only with its Split: open the other colony and use Split", null],
    [0, {"species": "Rubber Ducky", "event": "Split In", "quantity": "5", "pair": "p-dc"}, "Dairy Cow #1 and Rubber Ducky aren't the same species and line, so one can't be split into the other", null],
    [0, {"species": "Zebra", "event": "Split In", "quantity": "5", "pair": "p-kim"}, "Kim and Zebra aren't the same species and line, so one can't be split into the other", null],
    [0, {"species": "Dairy Cow #2", "event": "Split In", "quantity": "4", "pair": "p-dc"}, "A Split In moves as many as its Split (5)", null],
    [0, {"species": "Dairy Cow #2", "event": "Split In", "quantity": "5", "pair": "p-dc"}, null, 55],
    [1, {"species": "Dairy Cow #2", "event": "Split In", "quantity": "5", "pair": "p-dc"}, "That split is already counted in", null],
    [1, {"species": "Colony 3", "event": "Split In", "quantity": "5", "pair": "p-kim2"}, null, 5],
    [2, {"species": "Dairy Cow #2", "event": "Split In", "quantity": "5", "pair": "p-dc"}, "Dairy Cow #1 and Dairy Cow #2 aren't the same species and line, so one can't be split into the other", null],
    [0, {"species": "Rubber Ducky", "event": "Arrived", "quantity": "7", "what": "Dairy Cow", "pair": "no-such-order"}, "An Arrived needs an open order on this colony: mark the order Arrived on the colony", null],
    [0, {"species": "Dairy Cow #1", "event": "Arrived", "quantity": "7", "pair": "ord"}, "An Arrived needs an open order on this colony: mark the order Arrived on the colony", null],
    [0, {"species": "Rubber Ducky", "event": "Arrived", "quantity": "7", "pair": "ord2"}, "An Arrived needs an open order on this colony: mark the order Arrived on the colony", null],
    [0, {"species": "Rubber Ducky", "event": "Arrived", "quantity": "7", "pair": "ord"}, null, 27],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "10", "what": "Rubber Ducky", "cat": "Isopods"}, "Rubber Ducky isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Orange Dairy Cow", "cat": "Isopods"}, "Orange Dairy Cow isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Dairy Cow F2", "cat": "Isopods"}, "Dairy Cow F2 isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Cubaris", "cat": "Isopods"}, "Cubaris isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Panda King", "cat": "Isopods"}, "Panda King isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "rubber duckies", "cat": "Isopods"}, "rubber duckies isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Dairy Cow Line B", "cat": "Isopods"}, "Dairy Cow Line B isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Kim", "cat": "Isopods"}, "Kim isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Cubaris", "cat": ""}, "Cubaris isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "what": "Cubaris", "cat": "Isopods", "order": "open"}, "Cubaris isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin", null],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Dairy Cow", "cat": "Isopods", "price": "5"}, null, 103],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Dairy Cows", "cat": "Isopods", "price": "5"}, null, 103],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Starter Culture", "cat": "Isopods", "price": "5"}, null, 103],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Culture", "cat": "Isopods", "price": "5"}, null, 103],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Isopods", "cat": "Isopods", "price": "5"}, null, 103],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "Restock", "cat": "Isopods", "price": "5"}, null, 103],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "quantity": "3", "what": "", "cat": "Isopods", "price": "5"}, null, 103],
    [0, {"species": "Dairy Cow #1", "event": "Bought", "what": "Cork Bark", "cat": "Supplies", "price": "5"}, null, null],
    [2, {"species": "Dairy Cow #2", "event": "Bought", "quantity": "3", "what": "Dairy Cow", "cat": "Isopods"}, "Dairy Cow #2 is Line A, and Dairy Cow doesn't say that line: write the line in what, or add it as its own bin", null],
    [2, {"species": "Dairy Cow #2", "event": "Bought", "quantity": "3", "what": "Dairy Cow Line A", "cat": "Isopods"}, null, 53],
    [3, {"species": "Mutt Bin", "event": "Bought", "quantity": "3", "what": "Rubber Ducky", "cat": "Isopods"}, null, 13],
    [3, {"species": "Mutt Bin", "event": "Bought", "quantity": "3", "what": "Cubaris", "cat": "Isopods"}, null, 13],
    [3, {"species": "Mutt Bin", "event": "Bought", "quantity": "3", "what": "Orange Dairy Cow", "cat": "Isopods"}, null, 13],
    [3, {"species": "Mutt Bin", "event": "Bought", "quantity": "3", "what": "Dairy Cow Line B", "cat": "Isopods"}, null, 13],
    [3, {"species": "Mutt Bin", "event": "Bought", "quantity": "3", "what": "Panda King", "cat": "Isopods"}, null, 13],
    [3, {"species": "Mutt Bin", "event": "Split In", "quantity": "5", "pair": "p1"}, null, 15],
    [4, {"species": "Mutt Bin", "event": "Split In", "quantity": "3", "pair": "p2"}, null, 13],
    [4, {"species": "Mutt Bin", "event": "Split In", "quantity": "5", "pair": "made-up"}, "A Split In comes only with its Split: open the other colony and use Split", null],
    [4, {"species": "Mutt Bin", "event": "Split In", "quantity": "5", "pair": "p1"}, "That split is already counted in", null],
    [3, {"species": "Kim", "event": "Split In", "quantity": "2", "pair": "p3"}, "Mutt Bin is a Mixed Bin, so its animals go only into another Mixed Bin", null],
    [3, {"species": "Dairy Cow", "event": "Split In", "quantity": "2", "pair": "p3"}, "Mutt Bin is a Mixed Bin, so its animals go only into another Mixed Bin", null],
    [3, {"species": "Cleanup Crew", "event": "Split In", "quantity": "2", "pair": "p3"}, null, 7],
    [5, {"species": "Mutt Bin #2", "event": "Split In", "quantity": "2", "pair": "p4"}, "Mutt Bin is a Mixed Bin, so its animals go only into another Mixed Bin", null],
    [6, {"species": "Mutt Bin #2", "event": "Split In", "quantity": "2", "pair": "p4"}, null, 2],
  ];
  for (const [i, input, error, count] of rec) {
    const bins = sets[i][0].map(([summary, d]) => ({ summary, status: "needs_action", description: J(d) })), log = sets[i][1].map((d) => ({ description: J(d) }));
    const b = bins.find((x) => x.summary === input.species), r = L.isoLog(b, input, { now: 1798318800000, today: "2026-12-26", log, bins }), name = J(input);
    if (error) { assert.deepStrictEqual(r, { ok: false, error }, name); continue; }
    assert.ok(r.ok, name);
    if (count == null) assert.strictEqual(J(r.next), b.description, name); else assert.strictEqual(r.next.count, count, name);
  }
  // [input, error or null, saved as a Mixed Bin]
  const adds = [
    [{"species": "Dairy Cow (Line A x Line B)"}, "A bin holds one line: give each line or species its own bin.", false],
    [{"species": "Rubber Ducky / Dairy Cow"}, "A bin holds one line: give each line or species its own bin.", false],
    [{"species": "Mixed Isopods"}, "A bin holds one line: give each line or species its own bin.", false],
    [{"species": "Cubaris Mix"}, "A bin holds one line: give each line or species its own bin.", false],
    [{"species": "Line A; Line B"}, "A bin holds one line: give each line or species its own bin.", false],
    [{"species": "T+ Albino"}, null, false],
    [{"species": "Colony 3 (2)"}, null, false],
    [{"species": "Mixed Isopods", "mixed": true}, null, true],
    [{"species": "Rubber Ducky / Dairy Cow", "mixed": "true"}, null, true],
    [{"species": "Mixed Isopods"}, "A bin holds one line: give each line or species its own bin.", false],
    [{"species": "Zebra"}, null, false],
  ];
  for (const [input, error, mixed] of adds) {
    const r = S.isopodAdd({ tanks: [], log: [] }, input, { now: 1798318800000, today: "2026-12-26" });
    assert.strictEqual(r.result.error || null, error, J(input)); assert.strictEqual(r.result.ok, !error, J(input));
    if (!error) assert.strictEqual(JSON.parse(r.ops[0].description).mixed === true, mixed, J(input));
  }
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
