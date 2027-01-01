// test6950 (Duet E19 #1, Stephen Jan 1 2027: "a blocker"): Edit Bin's rename takes the bin's claims, holds, paid claims and
// Waitlist wants to the new name, in the rename's one save (isohass.js todo.batch + isoapp.js buyers.move.json). A paid
// claim can then be logged as sold from the renamed bin; Ready keeps the claimed starters off; the colony page shows the
// claim chip and the ⏳ Waiting chip. A rename that leaves the old line with another bin ("Dairy Cow #2" → "Dairy Cow
// Spare", another "Dairy Cow" bin keeps the line) moves nothing. An app stopped after the lists were saved but before the
// Buyer Book was moves them at its next start.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ now: "2027-01-08T19:00:00" });
  const S = a.w.ARC.ISOSELL, card = () => a.card(), c = () => ({ parsed: card()._model().parsed });
  await L.addColony(a, { name: "Rubber Duckie", count: 200 });
  await L.addColony(a, { name: "Dairy Cow", count: 150 });
  await L.addColony(a, { name: "Dairy Cow #2", count: 40 });
  await L.addClaim(a, { line: "Rubber Duckie", who: "Ann", n: 2, price: 30 });
  await L.addClaim(a, { line: "Rubber Duckie", who: "Bo", n: 3, price: 30, state: "held" });
  await L.addClaim(a, { line: "Rubber Duckie", who: "Cy", n: 1, price: 30, state: "paid" });
  await L.addClaim(a, { line: "Dairy Cow", who: "Dee", n: 1, price: 20 });
  // Fay waits for 2 Rubber Duckie (Buyer Book › Waiting For)
  const bk = S.book(); bk.b.fay = { name: "Fay", wants: [{ id: "wfay", what: "Rubber Duckie", n: 2, at: "2027-01-05" }] };
  await a.w.IsoApp.buyersSave(bk);
  const before = S.lines(card(), c()).find((x) => x.line === "Rubber Duckie");
  check(before && before.claims.length === 3, `setup: 3 claims on Rubber Duckie (${before && before.claims.length})`);
  const preBook = JSON.stringify(S.book());
  // the rename (the first Save asks, the second renames)
  await L.open(a, "Rubber Duckie"); a.$("#editbtn").click(); await tick(120); a.put("#ed_name", "Rubber Ducky");
  await a.click("#edsave", 400); await a.click("#edsave", 600); const t = a.toast(); await L.closeAll(a);
  check(/Renamed From Rubber Duckie/.test(t) && /Claims And Waitlist Moved Too \(4\)/.test(t), `the toast says the claims and the wait moved (${t})`);
  const cl = S.claimsAll();
  check(cl.filter((x) => x.what === "Rubber Ducky").length === 3 && !cl.some((x) => x.what === "Rubber Duckie"), `every claim names Rubber Ducky (${JSON.stringify(cl.map((x) => [x.name, x.what]))})`);
  check(S.book().b.fay.wants[0].what === "Rubber Ducky", `Fay's wait follows (${S.book().b.fay.wants[0].what})`);
  const after = S.lines(card(), c()).find((x) => x.line === "Rubber Ducky");
  check(after && after.claims.length === 3 && after.ready === before.ready, `Ready keeps the 6 claimed starters off (${before.ready} → ${after && after.ready})`);
  await L.open(a, "Rubber Ducky");
  check(!!a.$("#isoclaimchip"), "the renamed colony shows its 🔖 claims chip");
  check(!!a.$("#isowaitchip"), "the renamed colony shows its ⏳ Waiting chip");
  // the paid claim › 📦 Log Sale › Save: sold from the renamed bin, and the claim closes
  const cy = cl.find((x) => x.name === "Cy");
  const r = await L.claimSale(a, cy.id);
  check(r.form.bin === "Rubber Ducky", `Cy's paid claim opens the Sale form on Rubber Ducky (${r.form.bin})`);
  const sold = card()._model().money.sales.find((e) => e.buyer === "Cy");
  check(!!sold && sold.entity === "Rubber Ducky" && !S.claimsAll().some((x) => x.name === "Cy"), `the paid claim is logged as sold and closed (${r.t})`);
  // a rename that leaves the line with another bin moves nothing
  await L.open(a, "Dairy Cow #2"); a.$("#editbtn").click(); await tick(120); a.put("#ed_name", "Dairy Cow Spare");
  await a.click("#edsave", 400); if (a.$("#edsave")) await a.click("#edsave", 600); const t2 = a.toast(); await L.closeAll(a);
  check(!/Claims And Waitlist Moved/.test(t2) && S.claimsAll().find((x) => x.name === "Dee").what === "Dairy Cow", `Dee's claim stays on Dairy Cow, still kept by the Dairy Cow bin (${t2})`);
  // renameMove on its own: run twice, the second moves nothing
  const once = S.renameMove(JSON.parse(preBook), a.w.IsoApp.store.lists.tanks, "Rubber Duckie", "Rubber Ducky");
  check(once && once.n >= 4 && !S.renameMove(once.book, a.w.IsoApp.store.lists.tanks, "Rubber Duckie", "Rubber Ducky"), "renameMove is safe to run twice");
  // an app stopped after the lists were saved, before the Buyer Book: the next start moves them
  const files = { ...a.files };
  const bkKey = Object.keys(files).find((k) => /(^|\/)buyers\.json$/.test(k)); const mvKey = bkKey.replace(/buyers\.json$/, "buyers.move.json");
  files[bkKey] = preBook; files[bkKey.replace(/buyers\.json$/, "buyers.json.new")] = preBook; files[mvKey] = JSON.stringify({ from: "Rubber Duckie", to: "Rubber Ducky" });
  const b2 = await L.boot({ now: "2027-01-08T20:00:00", files }); await tick(200);
  const cl2 = b2.w.ARC.ISOSELL.claimsAll();
  check(cl2.some((x) => x.name === "Ann" && x.what === "Rubber Ducky") && b2.w.ARC.ISOSELL.book().b.fay.wants[0].what === "Rubber Ducky", `a restart finishes the move (${JSON.stringify(cl2.map((x) => [x.name, x.what]))})`);
  check(!b2.files[mvKey], "the move's mark is cleared");
  check(!a.errs.length && !b2.errs.length, `no script errors (${[...a.errs, ...b2.errs].slice(0, 2).join(" | ")})`);
  done("test6950");
})().catch((e) => { console.error(e); process.exit(1); });
