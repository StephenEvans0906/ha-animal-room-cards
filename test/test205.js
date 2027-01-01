// Reptile R5: Money parity. Sale Fees + Platform and Purchase From / How Many reach reptile_log (as `extra`, which the
// live script now merges into the entry); For is an animal picker, pre-picked from the animal popup; category memory;
// name suggestions; unpriced entries in Transactions; rich Transactions; By Animal follows the period; the Money
// tile size setting; Edit is blocked on summary-only entries.
const assert = require("assert");
const R = require("./reptile-rig.js");
(async () => {
  const seed = R.SEED();
  seed["todo.reptile_log"].push(
    { uid: "m1", summary: "2026-11-10 · Snakey · Sale · Shed skin · $5 · → Ann", description: { id: "s1", animalId: "gtp", type: "sale", what: "Shed skin", price: 5, buyer: "Ann", cat: "Supplies", date: "2026-11-10", sortKey: Date.parse("2026-11-10T08:00:00-07:00") } },
    { uid: "m2", summary: "2026-12-11 · General · Expense · UVB Bulb · $30", description: { id: "x1", type: "expense", what: "UVB Bulb", price: 30, cat: "Heat / Light", date: "2026-12-11", sortKey: Date.parse("2026-12-11T08:00:00-07:00") } },
    { uid: "m3", summary: "2026-12-12 · General · Expense · Cork Bark", description: { id: "x2", type: "expense", what: "Cork Bark", cat: "Enclosure", date: "2026-12-12", sortKey: Date.parse("2026-12-12T08:00:00-07:00") } },
    { uid: "m4", summary: "2026-10-01 · Gus · Expense · Calcium · $8", description: { id: "x3", animalId: "gus", type: "expense", what: "Calcium", price: 8, cat: "Supplies", date: "2026-10-01", sortKey: Date.parse("2026-10-01T08:00:00-07:00") } },
    { uid: "m5", summary: "2026-09-01 · Old summary-only line", description: "" },
  );
  const h = R.make(seed); await h.ready();
  // Sale with Platform and Fees, opened from the animal popup: For is that animal
  await h.click("[data-open='a1']"); await h.click("#apsale");
  assert.strictEqual(h.$("sfor").value, "Snakey", "For is pre-picked from the animal");
  assert.ok(h.$("sfee") && h.$("splatform"), "Sale has Fees and Platform");
  h.set("swhat", "shed skin"); await h.tick();
  assert.strictEqual(h.$("scat").value, "Supplies", "category follows the last sale of that name");
  h.set("sprice", "12"); h.set("sfee", "1.50"); h.set("splatform", "Facebook"); h.set("sqty", "2");
  await h.click("#ssave", 30);
  const sale = h.logs().pop();
  assert.ok(sale.type === "sale" && sale.fee === 1.5 && sale.platform === "Facebook" && sale.animalId === "gtp" && sale.count === 2, JSON.stringify(sale));
  const sc = h.scriptCalls("reptile_log").pop().data;
  assert.strictEqual(JSON.stringify(sc.extra), JSON.stringify({ platform: "Facebook", fee: 1.5 }));
  // Purchase with From, Platform and How Many; name suggestions offered
  await h.click("#buyopen");
  assert.ok(h.$("bseller") && h.$("bplatform") && h.$("bqty"), "Purchase has From, Platform and How Many");
  assert.ok([...h.qa("#bwhat_l option")].some((o) => o.value === "UVB Bulb"), "names used before are suggested");
  h.set("bwhat", "uvb bulb"); await h.tick();
  assert.strictEqual(h.$("bcat").value, "Heat / Light", "category follows the last purchase of that name");
  h.set("bprice", "32"); h.set("bseller", "Reptile Junction"); h.set("bqty", "2"); await h.click("#bsave", 30);
  const buy = h.logs().pop();
  assert.ok(buy.type === "expense" && buy.seller === "Reptile Junction" && buy.count === 2 && buy.price === 32, JSON.stringify(buy));
  await h.click("#buyopen"); h.set("bwhat", "Mister"); h.set("bprice", "5"); h.set("bqty", "0"); await h.click("#bsave", 30);
  assert.ok(/At Least 1/.test(h.last()), h.last());
  await h.click("#close"); await h.click("#close");
  // Money: unpriced entries in Transactions (no Need A Look line); rich Transactions rows; By Animal follows the period
  await h.click("#moneyopen");
  // (Corkbark's Money wording wins on the Reptiles card, Stephen Jan 1 2027: no Need A Look line; the unpriced Cork Bark is
  // listed in Transactions, as Corkbark lists it)
  assert.ok(!/Needs? A Look/.test(h.modal()), "no Need A Look line: " + h.modal().slice(0, 300));
  await h.click("[data-mtab='txn']");
  assert.ok(/Cork Bark/.test(h.modal()), "the unpriced Cork Bark is in Transactions");
  assert.ok(h.q("[data-mentry]"), "Transactions are Money rows");
  await h.click("[data-mtab='entity']");
  const dec = h.modal();
  assert.ok(/By Animal/.test(dec) && !/covers all years/.test(dec), "By Animal is shown for the period");
  assert.ok(!/Gus[^A-Za-z]/.test(dec.slice(dec.indexOf("By Animal"))), "Gus's October purchase isn't in December's By Animal");
  h.card._setMoneyPer({ k: "all", a: "" }); await h.tick();
  const all = h.modal(); assert.ok(/Gus/.test(all.slice(all.indexOf("By Animal"))), "All Time includes it");
  // Money tile size setting (Auto / Always Big / Always Small), kept on this device
  await h.click("#msettings");
  assert.ok(h.$("moneypref"), "the size setting is in the Money popup (behind ⚙)");
  h.set("moneypref", "small"); await h.tick();
  assert.strictEqual(h.w.localStorage.getItem("arc/reptile-room-card/pref.moneyTile"), "small");
  assert.ok(/Always Small/.test(h.last()));
  // Edit blocked on a summary-only entry
  assert.strictEqual(h.card._canEditLog(h.data["todo.reptile_log"].find((x) => x.uid === "m5")), false);
  assert.strictEqual(h.card._canEditLog(h.data["todo.reptile_log"].find((x) => x.uid === "m2")), true);
  // Edit Entry of a sale offers Platform and Fees, of a purchase From
  assert.ok(h.card._editFields({ type: "sale" }).some((f) => f[0] === "fee") && h.card._editFields({ type: "expense" }).some((f) => f[0] === "seller"));
  console.log("test205 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
