// E19 part 2b: the Waitlist on a renamed bin, and a claim when the bin's Line box changes (Edit Bin).
// The buyer entry is written with IsoApp.buyersSave (what the Buyer Book's own Save calls) to keep the script short.
// REPO=<checkout> node repro/s2b-wait-line.js   (out: out/s2b-wait-line.txt)
const L = require("./lib.js"); const { tick } = L;
const lines = []; const log = (...a) => { const t = a.join(" "); lines.push(t); console.log(t); };
let bad = 0; const chk = (ok, msg) => { if (!ok) bad++; log(`${ok ? "ok  " : "BAD "} ${msg}`); };
(async () => {
  const a = await L.boot({ now: "2027-01-08T19:00:00" });
  const S = a.w.ARC.ISOSELL, card = () => a.card(), c = () => ({ parsed: card()._model().parsed });
  await L.addColony(a, { name: "Rubber Duckie", count: 200 });
  const bk = S.book(); bk.b.fay = { name: "Fay", wants: [{ id: "w1", what: "Rubber Duckie", n: 2, at: "2027-01-05" }] }; await a.w.IsoApp.buyersSave(bk); await tick(80);
  log("waiting for Rubber Duckie:", S.waitingFor ? JSON.stringify((S.waitingFor(card(), "Rubber Duckie") || []).length) : "(no waitingFor)");
  await L.open(a, "Rubber Duckie"); log("colony page before:", (L.vis(a).match(/⏳[^·]*Waiting/) || ["(no waiting chip)"])[0]);
  await L.open(a, "Rubber Duckie"); a.$("#editbtn").click(); await tick(120); a.put("#ed_name", "Rubber Ducky"); await a.click("#edsave", 400); await a.click("#edsave", 600); log("rename:", a.toast()); await L.closeAll(a);
  await L.open(a, "Rubber Ducky"); const w = (L.vis(a).match(/⏳[^·]*Waiting/) || [""])[0]; log("colony page after:", w || "(no waiting chip)");
  chk(!!w, "Fay's wait follows the renamed bin (⏳ Waiting chip on Rubber Ducky)");
  log("Fay's wants now:", JSON.stringify(S.book().b.fay.wants.map((x) => x.what)));
  // a claim on a line from the Line box
  log("\n== Line box change ==");
  await L.addColony(a, { name: "Dairy Cow", count: 150 });
  await L.open(a, "Dairy Cow"); a.$("#editbtn").click(); await tick(120); const det = a.$("details.lineedit"); if (det) det.open = true; a.put("#ed_line", "A"); await a.click("#edsave", 400); if (a.$("#edsave")) await a.click("#edsave", 400); log("Line A:", a.toast()); await L.closeAll(a);
  log("Available List:", S.lines(card(), c()).map((x) => `${x.line} ready ${x.ready}`).join(" | "));
  log("claim:", await L.addClaim(a, { line: "Dairy Cow (A)", who: "Gus", n: 2, price: 25, state: "paid" }));
  log("claims:", JSON.stringify(L.claims(a).map((x) => [x.name, x.what])));
  await L.open(a, "Dairy Cow"); a.$("#editbtn").click(); await tick(120); a.put("#ed_line", "Line A"); await a.click("#edsave", 400); if (a.$("#edsave")) await a.click("#edsave", 400); log("Line box 'A' → 'Line A' (same line):", a.toast()); await L.closeAll(a);
  const ln = S.lines(card(), c()).find((x) => /Dairy Cow/.test(x.line)); log("line now:", ln.line, "· claims on it:", ln.claims.length);
  chk(ln.claims.length === 1, "\"A\" and \"Line A\" are one line (R9): Gus's paid claim stays on it");
  log("errors:", JSON.stringify(a.errs));
  log(bad ? `${bad} BAD` : "all ok");
  require("fs").writeFileSync(require("path").join(__dirname, "../out/s2b-wait-line.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
