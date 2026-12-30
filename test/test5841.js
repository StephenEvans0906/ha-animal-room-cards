// test5841 (Leaflitter, Dec 30 2026): a waitlist that works. Someone waiting for a line shows on the colony's Overview
// (not only under Growth), on its Colonies row and on its Available List line; the Sale form suggests Buyer Book names and
// fills How Many and Total from the line's Available List starter (a typed box is kept); a sale to a waiting buyer offers
// Remove From Waitlist on its toast (one tap, with Undo); Add and Edit Bin say "What I Paid $", not "Starter Price".
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const C = a.card, s = C._state, doc = a.w.document;
  await C._script("isopod_add", { species: "Rubber Ducky", count: "80" });
  await C._script("isopod_add", { species: "Zebra", count: "40" }); await tick(80);
  // the line's Available List starter: 10 ct at $35 (kept on the bin as `sell`, as the Available List keeps it)
  const it = a.lists().tanks.find((x) => x.summary === "Rubber Ducky");
  await C._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), sell: { size: 10, price: 35 } }) });
  await a.w.IsoApp.buyersSave({ v: 1, b: { sam: { name: "Sam", wants: [{ id: "w1", what: "Rubber Ducky", n: 10, at: "2026-12-20" }] }, ana: { name: "Ana", note: "Pays fast", wants: [] } } });
  C._render(); await tick(80);
  // 1. the Colonies row
  const row = a.$$(".iso-app [data-open]").find((el) => /Rubber Ducky/.test(el.textContent));
  check(row && /⏳\s1\sWaiting/.test(row.textContent), `the colony's row says who's waiting (${row && row.textContent.replace(/\s+/g, " ")})`);
  check(!/Waiting/.test(a.$$(".iso-app [data-open]").find((el) => /Zebra/.test(el.textContent)).textContent), "a colony nobody waits for says nothing");
  // 2. the colony page's Overview (it was only on Growth)
  await a.click(row, 120);
  const ov = a.$("#kdp-overview"), chip = a.$("#isowaitchip2");
  check(ov && chip && ov.contains(chip) && !ov.hidden && /⏳ 1 Waiting/.test(chip.textContent) && /Sam \(10\)/.test(chip.textContent), "Overview shows ⏳ 1 Waiting: Sam (10)");
  await a.click(chip, 120);
  check(s.isoTool === "buyers" && /Waiting For Rubber Ducky/.test(a.$("#isotoolov").textContent) && /Sam/.test(a.$("#isotoolov").textContent), "the chip opens that line's waitlist");
  await a.back(); await a.back(); await tick(60);
  Object.assign(s, { open: null, isoTool: null }); C._render(); await tick(40);
  // 3. the Available List line
  await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]'); await a.click("#isoavailopen", 120);
  const line = a.$$("#isotoolov .isosell-av").find((el) => /Rubber Ducky/.test(el.textContent));
  check(line && /⏳ 1 Waiting: Sam \(10\)/.test(line.textContent), `the Available List line says who's waiting (${line && line.textContent.replace(/\s+/g, " ").slice(0, 120)})`);
  Object.assign(s, { isoTool: null, isoSellStack: null, isoAvail: null }); C._render(); await tick(40);
  // 4. the Sale form: Buyer Book names, and the starter filled in from the Available List
  await a.tab("money"); await a.click("#saleopen");
  const names = [...a.$$("#sbuyer_l option")].map((o) => o.value);
  check(a.$("#sbuyer").getAttribute("list") === "sbuyer_l" && names[0] === "Sam" && names.includes("Ana"), `Buyer suggests the Buyer Book, waiting buyers first (${names.join(", ")})`);
  check(a.$("#sqty").value === "" && a.$("#sprice").value === "", "no bin picked: nothing filled in");
  a.type("#sfor", "Rubber Ducky"); await tick(30);
  check(a.$("#sqty").value === "10" && a.$("#sprice").value === "35" && /From The Available List: 10 ct · \$35/.test(a.$("#sprefill").textContent), "picking the bin fills 10 ct at $35, and says where from");
  a.type("#sqty", "20"); a.type("#sfor", "Zebra"); await tick(30);
  check(a.$("#sqty").value === "20" && a.$("#sprice").value === "" && a.$("#sprefill").textContent === "", "another bin: a typed How Many is kept; the filled-in price goes");
  a.type("#sfor", "Rubber Ducky"); a.type("#sqty", "10"); a.type("#sbuyer", "sam");
  await a.click("#ssave", 400);
  const sold = a.lists().log.map((x) => JSON.parse(x.description)).find((d) => d.event === "Sold");
  check(sold && sold.price === 35 && sold.qty === 10 && sold.buyer === "sam", `the sale saved as filled in (${JSON.stringify(sold)})`);
  // 5. the toast offers Remove From Waitlist, beside the sale's Undo
  const act2 = doc.getElementById("toastact2");
  check(/Logged/.test(a.toast()) && /⏳ Sam Was Waiting For Rubber Ducky/.test(a.toast()) && !act2.classList.contains("hidden") && act2.textContent === "Remove From Waitlist" && doc.getElementById("toastact").textContent === "Undo", `toast: ${a.toast()}`);
  check(a.w.IsoApp.buyersLoad().b.sam.wants.length === 1, "nothing removed without the tap");
  act2.click(); await tick(150);
  const wn = () => ((a.w.IsoApp.buyersLoad().b.sam || {}).wants || []).length;
  check(wn() === 0 && /Removed Sam From The Rubber Ducky Waitlist/.test(a.toast()) && doc.getElementById("toastact").textContent === "Undo", `one tap removes them, with Undo (${a.toast()})`);
  doc.getElementById("toastact").click(); await tick(150);
  check(wn() === 1 && /Undone/.test(a.toast()), "Undo puts them back");
  // a sale to someone not waiting: no offer
  await a.click("#saleopen"); a.type("#sfor", "Rubber Ducky"); a.type("#sbuyer", "Ana"); await a.click("#ssave", 400);
  check(/Logged/.test(a.toast()) && doc.getElementById("toastact2").classList.contains("hidden"), "a buyer who isn't waiting: no Remove From Waitlist");
  // 6. What I Paid, not Starter Price
  await a.tab("colonies"); await a.click("#addbtn", 60);
  check(/What I Paid \$/.test(a.$(".modal").textContent) && !/Starter Price/.test(a.$(".modal").textContent), "Add says What I Paid $");
  done("test5841");
})().catch((e) => { console.error(e); process.exit(1); });
