// test5842 (Leaflitter Pro, Dec 30 2026): Claims, Holds and Paid on sales. A starter can be Claimed by a buyer, Held until a
// day, Paid, then sold (📦 Log Sale fills in the Sale form; a paid one opens its Shipped row); claimed, held and paid starters
// come off Ready on the Available List until the sale is logged or the claim released. Saving the sale closes the claim and
// its Undo brings it back. Free: every button says (Pro) and the sheet's prompt opens the Pro sheet.
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const C = a.card, s = C._state, doc = a.w.document;
  await C._script("isopod_add", { species: "Rubber Ducky", count: "80" }); await tick(80);
  const it = a.lists().tanks.find((x) => x.summary === "Rubber Ducky");
  await C._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: it.uid, description: JSON.stringify({ ...JSON.parse(it.description), sell: { size: 10, price: 35 } }) });
  C._render(); await tick(60);
  const S = a.w.ARC.ISOSELL, ready = () => S.lines(C, { parsed: C._model().parsed, live: C._model().bins }).find((x) => x.line === "Rubber Ducky").ready;
  const claims = () => S.claimsAll();
  check(ready() === 6, `before: 6 ready at 10 ct (80, keeping 20) (${ready()})`);
  // open Claims And Holds from the Sales Log
  await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]');
  check(/🔖 Claims And Holds/.test(a.$("#isoclaimsopen").textContent) && !/\(Pro\)/.test(a.$("#isoclaimsopen").textContent), "the Sales Log has 🔖 Claims And Holds");
  await a.click("#isoclaimsopen", 80);
  check(s.isoTool === "claims" && /No claims yet/.test(a.$("#isotoolov").textContent) && a.$("#cl_line").value === "Rubber Ducky", "an empty Claims And Holds, the line picked");
  a.type("#cl_who", "Sam"); a.type("#cl_n", "2"); await a.click("#cl_add", 150);
  check(claims().length === 1 && claims()[0].name === "Sam" && claims()[0].n === 2 && claims()[0].size === 10 && claims()[0].price === 35 && claims()[0].state === "claimed", `claimed (${JSON.stringify(claims())})`);
  check(/🔖 Claimed: Sam · 2 × Rubber Ducky/.test(a.toast()) && doc.getElementById("toastact").textContent === "Undo", `toast: ${a.toast()}`);
  check(ready() === 4, `2 claimed come off Ready (${ready()})`);
  // a claim can't take more than the bins can spare
  a.type("#cl_who", "Kim"); a.type("#cl_n", "5"); await a.click("#cl_add", 150);
  check(claims().length === 1 && /Only 4 Ready At 10 ct/.test(a.toast()), `too many is refused (${a.toast()})`);
  a.type("#cl_who", ""); a.type("#cl_n", "1");
  // Held until a day, then Paid
  const id = claims()[0].id;
  await a.click(`[data-clhold="${id}"]`, 60); a.type("#cl_until", "2027-01-04"); await a.click(`[data-clholdgo="${id}"]`, 150);
  check(claims()[0].state === "held" && claims()[0].until === "2027-01-04" && /⏸ Held For Sam Until Jan 4/.test(a.toast()), `held (${a.toast()})`);
  check(/Held Until Jan 4/.test(a.$("#isotoolov").textContent) && /Held/.test(a.$("#isotoolov .sect2").textContent), "the sheet shows it under Held");
  await a.click(`[data-clstate="${id}"][data-st="paid"]`, 150);
  check(claims()[0].state === "paid" && !claims()[0].until && /💵 Paid: Sam · Rubber Ducky/.test(a.toast()), `paid (${a.toast()})`);
  // the Available List and the colony say so
  await a.back(); await a.click("#isoavailopen", 120);
  const line = a.$$("#isotoolov .isosell-av").find((el) => /Rubber Ducky/.test(el.textContent));
  check(/🔖 2 Paid: Off Ready Until Sold/.test(line.textContent) && line.querySelector("[data-avready]").value === "4" && /4 Ready/.test(a.$("#isoavtext").textContent), "the Available List line: 2 Paid, 4 Ready");
  Object.assign(s, { isoTool: null, isoSellStack: null, isoAvail: null }); C._render(); await tick(40);
  await a.click(a.$('[data-open="Rubber Ducky"]'), 120);
  const chip = a.$("#isoclaimchip");
  check(chip && a.$("#kdp-overview").contains(chip) && /🔖 2 Paid/.test(chip.textContent) && /Sam/.test(chip.textContent), "the colony's Overview: 🔖 2 Paid · Sam");
  await a.click(chip, 120);
  check(s.isoTool === "claims" && s.isoClaimLine === "Rubber Ducky", "the chip opens that line's claims");
  // 📦 Log Sale: the Sale form filled in from the claim; Shipped open for a paid one
  await a.click(`[data-clsale="${id}"]`, 120);
  check(s.modal === "sale" && a.$("#sfor").value === "Rubber Ducky" && a.$("#sqty").value === "20" && a.$("#sprice").value === "70" && a.$("#sbuyer").value === "Sam" && a.$("#sship").open && /From Sam's Claim: 2 × 10 ct · Paid/.test(a.$("#sprefill").textContent), "Log Sale fills in the Sale form, Shipped open");
  a.type("#sh_car", "USPS"); await a.click("#ssave", 600);
  const sold = () => a.lists().log.map((x) => JSON.parse(x.description)).filter((d) => d.event === "Sold");
  check(sold().length === 1 && sold()[0].qty === 20 && sold()[0].price === 70 && sold()[0].buyer === "Sam" && sold()[0].ship && sold()[0].ship.carrier === "USPS", "the sale is logged, shipped");
  check(claims().length === 0 && /Sam's Claim Closed/.test(a.toast()) && /📦 Shipped/.test(a.toast()), `the claim closes with the sale (${a.toast()})`);
  check(ready() === 4, `sold: the count is 60, so 4 ready (${ready()})`);
  doc.getElementById("toastact").click(); await tick(900);
  check(sold().length === 0 && claims().length === 1 && claims()[0].state === "paid", `the sale's Undo brings the claim back (${a.toast()})`);
  // Release
  await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]'); await a.click("#isoclaimsopen", 80);
  await a.click(`[data-clx="${id}"]`, 150);
  check(claims().length === 0 && /Released Sam's Claim On Rubber Ducky: Back On Ready/.test(a.toast()) && ready() === 6, `released (${a.toast()})`);
  doc.getElementById("toastact").click(); await tick(150);
  check(claims().length === 1, "Undo puts it back");

  // free: a Pro prompt that opens the Pro sheet
  const f = await boot({ previewFree: true });
  await f.card._script("isopod_add", { species: "Zebra", count: "60" }); await tick(80);
  await f.click('[data-isotool="tools"]'); await f.click('#isotoolov [data-isotool="sales"]');
  check(/Claims And Holds \(Pro\)/.test(f.$("#isoclaimsopen").textContent), "free: the button says (Pro)");
  await f.click("#isoclaimsopen", 80);
  check(/Claims, Holds And Paid Are In Leaflitter Pro/.test(f.$("#isotoolov").textContent) && !f.$("#cl_add"), "free: the sheet is a Pro prompt, no Add form");
  await f.click("#cl_pro", 80);
  check(!f.w.document.getElementById("appsheet").classList.contains("hidden") && /Claims, Holds And Paid Are In Leaflitter Pro/.test(f.w.document.getElementById("sheetbody").textContent) && /\$19\.99/.test(f.w.document.getElementById("sheetbody").textContent), "See Leaflitter Pro opens the Pro sheet");
  // the claims file survives a round trip through the Buyer Book's reader, and junk is put right
  const n = S.norm({ v: 1, b: { sam: { name: "Sam", claims: [{ id: "c1", what: "Zebra", n: "3", size: 10, price: "12.5", state: "weird", until: "soon", extra: { x: 1 } }, { what: "" }] } } });
  const c1 = n.b.sam.claims;
  check(c1.length === 1 && c1[0].n === 3 && c1[0].price === 12.5 && c1[0].state === "claimed" && !c1[0].until && c1[0].extra.x === 1, `norm keeps claims, puts junk right (${JSON.stringify(c1)})`);
  done("test5842");
})().catch((e) => { console.error(e); process.exit(1); });
