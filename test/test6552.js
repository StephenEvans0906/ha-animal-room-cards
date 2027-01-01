// test6552 (Duet campaign 4, E5 #4, #7, #8 and #11): a paid claim's 📦 Log Sale picks a bin of the line that holds the
// claim (the Sale Stock bin only when it does); its Total Received follows Shipping Charged while it is still the claim's
// price (a total the keeper typed stays); Edit Bin's rename into another line ("Dairy Cow (Line C)" → "Dairy Cow (Line A)
// #9") is refused (lines never mix, Stephen Dec 31: test6760); one into another species says so and needs a second Save (a rename that keeps the line, or a plain "Colony X", doesn't);
// Add A Colony with an archived colony's name says where it is.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  // #4: the Sale Stock bin holds 9, the claim is 20
  await L.addColony(a, { name: "Rubber Ducky", count: 60 });
  await L.addColony(a, { name: "Rubber Ducky #2", count: 9 });
  await L.editBin(a, "Rubber Ducky #2", { salestock: true });
  await L.addClaim(a, { line: "Rubber Ducky", who: "Mia", n: 2, price: 30, state: "paid" });
  const c1 = L.claims(a).find((x) => x.name === "Mia");
  const r1 = await L.claimSale(a, c1.id, {});
  check(r1.form.bin === "Rubber Ducky" && r1.form.qty === "20", `Log Sale picks the bin that holds 20 (${JSON.stringify(r1.form)})`);
  check(/Sold 20/.test(r1.t) && /Mia's Claim Closed/.test(r1.t), `and Save logs it (${r1.t})`);
  // a claim the Sale Stock bin does hold still sells from it
  await L.addClaim(a, { line: "Rubber Ducky", who: "Jo", n: 1, size: 5, price: 15, state: "paid" });
  const c2 = L.claims(a).find((x) => x.name === "Jo");
  const r2 = await L.claimSale(a, c2.id, {});
  check(r2.form.bin === "Rubber Ducky #2", `a claim of 5 sells from the Sale Stock bin (${JSON.stringify(r2.form)})`);
  // #7: shipping on a claim's sale
  await L.addColony(a, { name: "Zebra", count: 80 });
  await L.addClaim(a, { line: "Zebra", who: "Alex", n: 2, price: 30, state: "paid" });
  const c3 = L.claims(a).find((x) => x.name === "Alex");
  await L.claimsSheet(a, null); a.$(`[data-clsale="${c3.id}"]`).click(); await tick(150);
  check(a.$("#sprice").value === "60", `the claim fills Total Received with $60 (${a.$("#sprice").value})`);
  a.put("#sh_in", "10"); await tick(30);
  check(a.$("#sprice").value === "70", `Shipping Charged 10 → Total Received $70 (${a.$("#sprice").value})`);
  a.put("#sh_in", "12.5"); await tick(30);
  check(a.$("#sprice").value === "72.5", `changed to 12.50 → $72.50 (${a.$("#sprice").value})`);
  a.put("#sh_in", "10"); a.put("#sh_post", "8.50"); await tick(30);
  await a.click("#ssave", 400);
  const mo = a.card()._model().money, T = a.w.ARC.MONEY.totals(mo.sales, mo.spends, { k: "all", a: "" });
  check(/\$70/.test(a.toast()) && T.shipIn === 10, `saved as $70 with $10 shipping (${a.toast()})`);
  // a total the keeper typed stays
  await L.addClaim(a, { line: "Zebra", who: "Sam", n: 1, price: 30, state: "paid" });
  const c4 = L.claims(a).find((x) => x.name === "Sam");
  await L.claimsSheet(a, null); a.$(`[data-clsale="${c4.id}"]`).click(); await tick(150);
  a.put("#sprice", "45"); a.put("#sh_in", "10"); await tick(30);
  check(a.$("#sprice").value === "45", `a typed Total Received stays (${a.$("#sprice").value})`);
  await L.closeAll(a);
  // #8: a rename into another line is refused
  await L.addColony(a, { name: "Dairy Cow (Line A)", count: 60 });
  await L.addColony(a, { name: "Dairy Cow (Line C)", count: 40 });
  const t1 = await L.editBin(a, "Dairy Cow (Line C)", { name: "Dairy Cow (Line A) #9" });
  check(/Lines Never Mix: Dairy Cow \(Line C\) Is Line C And Can't Become Line A/.test(t1) && a.bins().some((b) => b.name === "Dairy Cow (Line C)"), `the first Save refuses it (lines never mix: Stephen, Dec 31) (${t1})`);
  await L.open(a, "Dairy Cow (Line C)"); a.$("#editbtn").click(); await tick(100); a.put("#ed_name", "Dairy Cow (Line A) #9");
  await a.click("#edsave", 300); await a.click("#edsave", 300); const t2 = a.toast(); await L.closeAll(a);
  check(/Lines Never Mix/.test(t2) && a.bins().some((b) => b.name === "Dairy Cow (Line C)") && !a.bins().some((b) => b.name === "Dairy Cow (Line A) #9"), `and so does a second Save (${t2})`);
  const t3 = await L.editBin(a, "Dairy Cow (Line A)", { name: "Dairy Cow Breeders (Line A)" });
  check(/Renamed From/.test(t3), `a rename in the same line goes at once (${t3})`);
  const t4 = await L.editBin(a, "Zebra", { name: "Rubber Ducky #5" });
  check(/Another Line Or Morph\? This makes Zebra Rubber Ducky/.test(t4), `a rename into another species asks too (${t4})`);
  const t5 = await L.editBin(a, "Zebra", { name: "Colony X" });
  check(/Renamed From Zebra/.test(t5), `a plain name (Colony X) goes at once (${t5})`);
  // #11: Add A Colony with an archived colony's name
  const cx = a.lists().tanks.find((x) => x.summary === "Colony X");
  await a.w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: cx.uid, status: "completed", description: JSON.stringify({ ...JSON.parse(cx.description), archived: true }) }]); a.w.IsoApp.local.notify(); await tick(120);
  const t6 = await L.addColony(a, { name: "Colony X", count: 10 });
  check(/Colony X Is Already A Bin In Archived: Open It There To Unarchive/.test(t6), `the archived one is named (${t6})`);
  const t7 = await L.addColony(a, { name: "Rubber Ducky", count: 10 });
  check(/Rubber Ducky Is Already A Bin$/.test(t7), `an active one as before (${t7})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6552");
})().catch((e) => { console.error(e); process.exit(1); });
