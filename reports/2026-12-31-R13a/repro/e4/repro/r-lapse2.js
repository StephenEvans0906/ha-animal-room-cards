// E4 repro: when Corkbark Pro ends (Play build, a pretend Google Play; see billing-mock.js).
//  A. The Govee readings already saved on an animal vanish from its Temperature and Humidity charts (they stay on the
//     record and come back with Pro), against the listing's "If Pro ends, nothing is deleted or locked".
//  B. A restore while Free parks every active animal past the 5th in Archived Animals (by list order, not the keeper's
//     choice); the sheet says "Corkbark Pro brings them back", but buying Pro again leaves them archived.
// Run: REPO=<checkout> node r-lapse.js   (prints ✓ / ✗ lines; writes ../out/r-lapse.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const { PLAY, playMock } = require("./billing-mock.js");
const { bleMock } = require("./govee-mock.js");
const out = [], ok = (c, s) => { out.push(`${c ? "✓" : "✗"} ${s}`); };
(async () => {
  const play = { purchases: [{ productIdentifier: "reptile_pro_sub", planIdentifier: "monthly", purchaseState: "1", purchaseToken: "t0", isAcknowledged: true }] };
  const env = {}, SENS = { "A4:C1:38:00:00:09": { name: "GVH5075_0009", fmt: "H5075" } };
  const ble = bleMock(SENS, env);
  const setup = (w) => { w.Capacitor = w.Capacitor || {}; w.Capacitor.Plugins = Object.assign(w.Capacitor.Plugins || {}, { NativePurchases: playMock(play) }); ble(w); };
  let K = await keeper("r-lapse-run", { start: "2026-09-01", hour: 19, build: PLAY, setup });
  await sleep(80);
  out.push(`Pro at the start (a Monthly subscription Play lists): ${K.R.Gate.isPro()}`);
  const names = ["Ziggy", "Pearl", "Rex", "Kiwi", "Bean", "Taz", "Moss", "Jinx"];
  for (const n of names) await K.addAnimal(n, { a_species: n === "Moss" ? "Veiled Chameleon" : "Corn Snake" });
  const moss = K.idOf("Moss");
  env["A4:C1:38:00:00:09"] = { c: 25, h: 50 };
  await K.openAnimal(moss); await K.tap("atab", { t: "details" }); await K.tap("gvadd", { id: moss }); await K.tap("gvble", { id: moss }); await sleep(60);
  await K.click(K.T.$('#sheethost [data-act="gvpick"]'), "gvpick");
  // three evenings with Moss's page open: points for the charts
  for (const d of ["2026-09-02", "2026-09-03", "2026-09-04"]) { await K.openAnimal(moss); for (let t = 0; t <= 90; t += 15) { K.T.setNow(K.at(d, 19) + t * 60000); env["A4:C1:38:00:00:09"] = { c: 24 + t / 90, h: 50 + t / 6 }; await sleep(25); } }
  await sleep(60);
  await K.openAnimal(moss); await K.tap("atab", { t: "growth" });
  const g0 = K.text(); out.push(`A. with Pro: Moss has ${(K.A(moss).goveeHist || []).length} sensor points; Growth ${/Includes your Govee sensor/.test(g0) ? "shows them" : "doesn't show them"}`);
  const backup = await K.R.db.exportBackup(new Date(K.at("2026-09-04", 21)));
  // the subscription ends
  play.purchases = [];
  await K.day(34, 19, true); /* R13a: K.day keeps the keeper clock on Oct 5 across the cold start (the original reopened on Sep 1) */ await sleep(150);
  out.push(`A. after the lapse: Pro ${K.R.Gate.isPro()} · ${K.T.toasts.filter((t) => /Ended/.test(t)).join("")}`);
  await K.openAnimal(moss); await K.tap("atab", { t: "growth" });
  const g1 = K.text();
  out.push(`A. Moss still has ${(K.A(moss).goveeHist || []).length} sensor points on the record; Growth ${/Includes your Govee sensor/.test(g1) ? "shows them" : "shows none of them"}: ${g1.slice(g1.indexOf("Temperature"), g1.indexOf("Temperature") + 120) || "(no Temperature chart)"}`);
  ok(/Includes your Govee sensor/.test(g1), "A. readings already saved stay in the charts when Pro ends (\"nothing is deleted or locked\")");
  // B: a new phone, Free, restores the backup of 8 animals
  K.store = {}; K.w.close(); await K.open(); await sleep(100);
  K.R.importText(backup); await sleep(40);
  const rs = K.sheet(); out.push(`B. restore sheet: ${rs.slice(0, 330)}`);
  await K.save("restore"); await sleep(150);
  const parked = K.model().animals.filter((a) => a.archived).map((a) => a.name);
  out.push(`B. ${K.toast()} · parked in Archived: ${parked.join(", ")}`);
  // buy Pro again
  await K.more("pro"); const b = K.T.$$('[data-act="probuy"]').find((x) => /month/i.test(x.dataset.v || x.textContent)); if (b) await K.click(b, "probuy", 250); await K.close();
  out.push(`B. bought Monthly again: Pro ${K.R.Gate.isPro()} · ${K.lastToasts(1)}`);
  const still = K.model().animals.filter((a) => a.archived).map((a) => a.name);
  ok(K.R.Gate.isPro() && !still.length, `B. "Corkbark Pro brings them back": with Pro again the parked animals are active (still archived: ${still.join(", ") || "none"})`);
  await K.more("archived"); out.push(`B. Archived Animals screen: ${K.text().slice(0, 240)}`);
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "r-lapse2.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
