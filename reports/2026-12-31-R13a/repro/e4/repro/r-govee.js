// E4 repro: Govee sensors, as a chameleon keeper meets them (Pro, test build switch; Bluetooth mocked, see govee-mock.js).
//  A. The live row judges a night reading against the DAY targets (the app has no Lights On / Off to set, so rgovee.js
//     rangesAt() always falls back to the day range), while Log It saves it as a night reading.
//  B. After a cold start nothing is heard or saved for the charts until an animal page with a sensor is opened.
//  C. Log It on a reading "Not Heard Lately" (46 hours old) saves it as a reading taken today.
//  D. Picking a sensor that's already on another animal: no word, and both animals then get its readings.
// Run: REPO=<checkout> node r-govee.js   (prints ✓ / ✗ lines; writes ../out/r-govee.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const { bleMock } = require("./govee-mock.js");
const out = [], ok = (c, s) => { out.push(`${c ? "✓" : "✗"} ${s}`); };
(async () => {
  const SENS = { "A4:C1:38:00:00:01": { name: "GVH5075_0001", fmt: "H5075" } }, env = {}, st = {};
  const K = await keeper("r-govee-run", { start: "2026-12-01", hour: 9, setup: bleMock(SENS, env, st), store: { "reptileroom/settings.json": JSON.stringify({ pro: true }) } });
  const F = (f) => ({ c: (f - 32) * 5 / 9 });
  // a veiled chameleon from the care guide, a sensor on her enclosure
  await K.tab("animals"); await K.tap("addanimal"); K.fill("a_name", "Kyle"); K.fill("a_species", "Veiled Chameleon"); await sleep(120);
  await K.click(K.T.$('#a_sugg [data-act="guse"]'), "guse"); await K.save();
  const id = K.idOf("Kyle");
  env["A4:C1:38:00:00:01"] = { ...F(76), h: 45 };
  await K.openAnimal(id); await K.tap("atab", { t: "details" }); await K.tap("gvadd", { id }); await K.tap("gvble", { id }); await sleep(60);
  await K.click(K.T.$('#sheethost [data-act="gvpick"]'), "gvpick");
  const a = K.A(id);
  out.push(`Kyle's targets (from the care guide): ${JSON.stringify(a.tgt)}`);
  // A. 10 PM, after the evening misting: 66 °F, 88 %
  K.setHour(22, 0); env["A4:C1:38:00:00:01"] = { ...F(66), h: 88 };
  await K.openAnimal(id); await sleep(60);
  const row = (K.T.$(".gvrow") || { textContent: "" }).textContent.replace(/\s+/g, " ").trim();
  out.push(`A. 10 PM row: ${row}`);
  ok(!/Too Humid|Day Target/.test(row), "A. at 10 PM, 88 % is judged against the night humidity target (80–100 %), not the day one (40–50 %)");
  await K.tap("gvlog", { id }); const rl = K.logsOf(id, "reading").slice(-1)[0];
  out.push(`A. Log It saved: ${JSON.stringify({ tempF: rl.d.tempF, rh: rl.d.rh, night: rl.d.night })}`);
  await K.tab("today"); const oor = K.text().match(/Out Of Range.{0,160}/); out.push(`A. Today after Log It: ${oor ? oor[0] : "no Out Of Range row"}`);
  out.push("A. (so the same reading is Too Cold · Too Humid on the live row, judged by the day range, and fine once logged, judged as a night reading)");
  await K.tap("animal", { id }); await K.tap("editanimal", { id }); const ed = K.sheet(); await K.close();
  ok(/Lights On|Lights Off|Day Starts|Day Hours/i.test(ed), "A. the Edit form lets the keeper set when day and night are (Lights On / Off)");
  // B. a cold start; the app stays on Today for 2 hours with the sensor advertising
  const h0 = (K.A(id).goveeHist || []).length; await K.reopen(); const s0 = st.scans;
  for (let t = 0; t <= 120; t += 10) { K.T.setNow(K.at(K.date, 22) + t * 60000); env["A4:C1:38:00:00:01"] = { ...F(66), h: 88 - t / 20 }; await K.tab(t % 20 ? "today" : "animals"); await sleep(25); }
  await sleep(80);
  const h1 = (K.A(id).goveeHist || []).length;
  out.push(`B. after a cold start, 2 hours on Today / Animals: Bluetooth scans ${st.scans - s0}, history points ${h0} → ${h1}`);
  ok(st.scans - s0 > 0 && h1 > h0, "B. readings are heard and kept for the charts while the app is open, wherever the keeper is in it");
  await K.openAnimal(id); for (let t = 130; t <= 190; t += 10) { K.T.setNow(K.at(K.date, 22) + t * 60000); await sleep(25); } await sleep(80);
  out.push(`B. …after opening Kyle's page once: scans ${st.scans - s0}, history points ${(K.A(id).goveeHist || []).length}`);
  // C. two days later, the sensor out of range (dead battery): the row and Log It
  delete env["A4:C1:38:00:00:01"];
  K.T.setNow(K.at(K.addDays(K.date, 2), 20)); K.R.refresh(); await K.openAnimal(id); await sleep(40);
  const row2 = (K.T.$(".gvrow") || { textContent: "" }).textContent.replace(/\s+/g, " ").trim();
  out.push(`C. 2 days later: ${row2}`);
  const n0 = K.logsOf(id, "reading").length; await K.tap("gvlog", { id }); const n1 = K.logsOf(id, "reading").length;
  const l2 = K.logsOf(id, "reading").sort((x, y) => y.d.sortKey - x.d.sortKey)[0];
  out.push(`C. Log It: ${K.toast()} · entry ${JSON.stringify({ date: l2.d.date, tempF: l2.d.tempF, rh: l2.d.rh })}`);
  ok(!(n1 > n0 && /Not Heard Lately/.test(row2)), "C. a reading not heard for 40+ hours isn't logged as today's reading (no Log It on a stale reading, or it keeps its own time)");
  // D. a second chameleon picks the same sensor
  await K.tab("animals"); await K.tap("addanimal"); K.fill("a_name", "Luna"); K.fill("a_species", "Veiled Chameleon"); await sleep(100); await K.click(K.T.$('#a_sugg [data-act="guse"]'), "guse"); await K.save();
  const lid = K.idOf("Luna"); env["A4:C1:38:00:00:01"] = { ...F(75), h: 50 };
  await K.openAnimal(lid); await K.tap("atab", { t: "details" }); await K.tap("gvadd", { id: lid }); await K.tap("gvble", { id: lid }); await sleep(60);
  const pick = K.T.$('#sheethost [data-act="gvpick"]'); out.push(`D. Luna's scan lists: ${pick ? pick.textContent.replace(/\s+/g, " ") : "nothing"}`);
  if (pick) await K.click(pick, "gvpick"); out.push(`D. ${K.toast()}`);
  const both = [id, lid].filter((x) => K.A(x).govee && K.A(x).govee.addr === "A4:C1:38:00:00:01").map((x) => K.A(x).name);
  ok(both.length < 2, `D. one sensor isn't silently on two animals (now on: ${both.join(" and ")})`);
  const txt = out.join("\n"); console.log(txt); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r-govee.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
