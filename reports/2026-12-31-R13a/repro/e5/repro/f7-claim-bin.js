// E5 finding (BROKEN): a paid claim's 📦 Log Sale fills For Which Bin with the line's Sale Stock bin even when that bin holds
// fewer than the claim (2 × 10 ct from a Sale Stock bin of 9, while the breeding bin holds 60): Save is refused "Only 9 …
// In The Bin". The claim was taken because the line as a whole had them Ready. The 60-bin breeder hit it on day 49.
// Run: REPO=<checkout> node f7-claim-bin.js
const L = require("./lib.js"); const { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Rubber Ducky", count: 60 });
  await L.addColony(a, { name: "Rubber Ducky #2", count: 9 });
  console.log("Sale Stock on #2:", await L.editBin(a, "Rubber Ducky #2", { salestock: true }));
  const ln = a.w.ARC.ISOSELL.lines(a.card(), a.card()._model()).find((x) => x.line === "Rubber Ducky"); console.log(`Available List: ${ln.line} Ready ${ln.ready} (bins ${ln.bins.map((b) => b.summary).join(" + ")})`);
  console.log("claim:", await L.addClaim(a, { line: "Rubber Ducky", who: "Mia", n: 2, price: 30, state: "paid" }));
  const c = L.claims(a)[0];
  const r = await L.claimSale(a, c.id, {});
  console.log("Log Sale form:", JSON.stringify(r.form), "→", r.t);
  console.log(/Only 9/.test(r.t) ? "BAD  the claim's one-tap sale is refused: the form picked the Sale Stock bin of 9 for 20" : "ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
