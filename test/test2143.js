// Corkbark selling (test2143): Share → For Sale saves a price and a note on the animal (Undo), the animal page and its
// card say "For Sale: $250", the Animals screen gets a For Sale chip listing them with Share The For Sale List (text),
// the For Sale picture has the price tile; Log The Sale opens the Sale sheet filled in, with "Archive Pumpkin As Sold"
// checked for an animal that was for sale (unchecked otherwise) and optional shipping (Shipped On, carrier, tracking,
// Arrived OK / DOA), shown in the log line and editable later; Archive's second tap can carry a reason (Sold, Rehomed,
// Passed Away, Escaped), shown under Archived Animals, and Bring Back clears it.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, ANIMALS } = require("./breed-rig.js");
(async () => {
  const T = await boot(seed({ animals: ANIMALS(), settings: { pro: true } }));
  const { w, $, $$, click, fill, toast, R } = T;
  const rec = (id) => JSON.parse(R.db.lists.animals.find((x) => JSON.parse(x.description).id === id).description);
  const sheet = () => $("#sheethost").textContent;
  await click('[data-act="animal"][data-id="pumpkin"]');
  await click('[data-act="sharea"]');
  assert.ok(/More Ways To Share🏷️ For Sale📦 Hand Over Records🔖 Print Label/.test(sheet()), "the agreed order");
  await click('[data-act="forsale"]');
  assert.strictEqual($("#shtitle").textContent, "For Sale: Pumpkin");
  assert.ok(/Ball Python · Pastel · Female/.test(sheet()));
  assert.ok(!$('[data-act="fsoff"]') && !$('[data-act="fssold"]'), "not for sale yet: no Take Off / Log The Sale");
  fill("fs_price", "abc"); await click('[data-act="save"]');
  assert.strictEqual($("#sherr").textContent, "⚠️ Price: Enter A Number");
  fill("fs_price", "250"); fill("fs_note", "Eating Frozen / Thawed Rats"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Pumpkin Is For Sale: $250");
  assert.deepStrictEqual(rec("pumpkin").forSale, { since: "2026-12-24", price: 250, note: "Eating Frozen / Thawed Rats" });
  assert.strictEqual($(".fsline").textContent, "🏷️ For Sale: $250");
  // Undo, then again with no price
  await click("#toastact"); await sleep(30);
  assert.strictEqual(rec("pumpkin").forSale, undefined); assert.ok(!$(".fsline"));
  await click('[data-act="sharea"]'); await click('[data-act="forsale"]'); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Pumpkin Is For Sale");
  await click(".fsline"); fill("fs_price", "250"); await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Pumpkin Is For Sale: $250"); assert.strictEqual(rec("pumpkin").forSale.since, "2026-12-24");
  // the picture: price first
  await click(".fsline"); await click('[data-act="fspic"]'); await sleep(40);
  assert.strictEqual(toast(), "✅ For Sale Picture Saved");
  assert.strictEqual(JSON.stringify(w.__lastShare.facts.tiles[0]), JSON.stringify({ k: "price", label: "For Sale", value: "$250" }));
  assert.ok(/for-sale-pumpkin/.test(w.__lastShare.name));
  // the Animals screen: a chip and the list
  await click('[data-act="tab"][data-t="animals"]');
  assert.ok(/🏷️ For Sale \$250/.test($('[data-act="animal"][data-id="pumpkin"]').textContent));
  assert.ok(/🏷️ For Sale 1/.test($(".fchips").textContent), $(".fchips").textContent);
  await click('[data-act="agroup"][data-g="sale"]');
  assert.deepStrictEqual($$("main .acard").map((b) => b.dataset.id), ["pumpkin"]);
  await click('[data-act="salelist"]'); await sleep(20);
  assert.strictEqual(toast(), "✅ For Sale List Copied (1)");
  assert.strictEqual(w.__lastShareText, "For Sale (Dec 24, 2026)\n\n• Pumpkin · Ball Python · Pastel · Female · $250");
  // ---- Log The Sale: filled in, archive checked, shipping
  await click('[data-act="animal"][data-id="pumpkin"]'); await click(".fsline"); await click('[data-act="fssold"]');
  assert.strictEqual($("#shtitle").textContent, "Log A Sale");
  assert.deepStrictEqual([$("#m_what").value, $("#m_price").value, $("#m_animal").value, $("#m_arch").checked], ["Pumpkin", "250", "pumpkin", true]);
  assert.ok($("#m_ship").classList.contains("hidden"), "shipping hidden until asked for");
  // another animal: not for sale, so unchecked; General: no box
  const sel = $("#m_animal"); sel.value = "rex"; sel.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.strictEqual($("#m_arch").checked, false); assert.ok(/Archive Rex As Sold/.test(sheet()));
  sel.value = ""; sel.dispatchEvent(new w.Event("change", { bubbles: true })); assert.ok(!$("#m_arch"));
  sel.value = "pumpkin"; sel.dispatchEvent(new w.Event("change", { bubbles: true })); assert.ok($("#m_arch").checked);
  await click('[data-act="shipshow"]');
  assert.ok(!$("#m_ship").classList.contains("hidden") && $("#m_shipbtn").classList.contains("hidden"));
  assert.strictEqual($("#m_shipdate").value, "2026-12-24", "today filled in");
  fill("m_shipdate", "2027-01-02"); await click('[data-act="save"]');
  assert.strictEqual($("#sherr").textContent, "⚠️ Shipped On: Can't Be In The Future");
  fill("m_shipdate", "2026-12-22"); $("#m_carrier").value = "UPS"; fill("m_track", "1Z999"); fill("m_buyer", "Jo");
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Sale Logged: Pumpkin $250 · Pumpkin Archived As Sold");
  const sale = R.db.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.type === "sale");
  assert.deepStrictEqual(sale.ship, { date: "2026-12-22", carrier: "UPS", track: "1Z999" });
  let p = rec("pumpkin");
  assert.deepStrictEqual([p.archived, p.archivedWhy, p.archivedOn, p.forSale], [true, "sold", "2026-12-24", null]);
  // the log line, then Arrived OK added later in Edit Entry
  await click('[data-act="tab"][data-t="money"]');
  assert.ok(/Shipped UPS Dec 22/.test($("main").textContent), $("main").textContent.slice(0, 400));
  const shipRow = $$(".lrow").find((r) => /Shipped UPS/.test(r.textContent)); // (the shared kit's Latest: the row itself opens Edit)
  await click(shipRow.matches('[data-act="editlog"]') ? shipRow : shipRow.querySelector('[data-act="editlog"]'));
  assert.ok(!$("#e_ship").classList.contains("hidden"), "shipping shown when saved");
  await click('[data-act="pickship"][data-v="ok"]'); await click('[data-act="save"]');
  assert.deepStrictEqual(R.db.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.type === "sale").ship, { date: "2026-12-22", carrier: "UPS", track: "1Z999", arrived: "ok" });
  assert.ok(/Shipped UPS Dec 22 · Arrived OK/.test($("main").textContent));
  // Undo of the sale takes the archive back too (one change)
  // ---- Archived Animals shows why; Bring Back clears it
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:archived"]');
  assert.ok(/PumpkinBall Python · Sold Today/.test($("main").textContent), $("main").textContent);
  await click('[data-act="unarchive"][data-id="pumpkin"]');
  p = rec("pumpkin"); assert.deepStrictEqual([p.archived, p.archivedWhy, p.archivedOn], [false, null, null]);
  // ---- Archive with a reason (second tap is a chip), or plain
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"][data-id="rex"]'); await click('[data-act="atab"][data-t="details"]');
  assert.ok(!$('[data-act="archwhy"]'), "reasons only once armed");
  await click('main [data-act="archive"]');
  assert.deepStrictEqual($$('[data-act="archwhy"]').map((b) => b.textContent), ["Sold", "Rehomed", "Passed Away", "Escaped"]);
  await click('[data-act="archwhy"][data-v="rehomed"]');
  assert.strictEqual(toast(), "✅ Archived Rex: Rehomed");
  assert.deepStrictEqual([rec("rex").archived, rec("rex").archivedWhy], [true, "rehomed"]);
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"][data-id="ruby"]'); await click('[data-act="atab"][data-t="details"]');
  await click('main [data-act="archive"]'); await click('main [data-act="archive"]');
  assert.strictEqual(toast(), "✅ Archived Ruby");
  assert.deepStrictEqual([rec("ruby").archived, rec("ruby").archivedWhy, rec("ruby").archivedOn], [true, undefined, "2026-12-24"]);
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:archived"]');
  assert.ok(/RexBall Python · Rehomed Today/.test($("main").textContent) && /RubyLeopard Gecko · Today/.test($("main").textContent), $("main").textContent);
  console.log("test2143 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
