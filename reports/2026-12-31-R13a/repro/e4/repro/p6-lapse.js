// E4 persona 6: a Pro user whose subscription lapses, on the Play store build (a pretend Google Play), 150 days
// (Aug 1 → Dec 28 2026). Buys Monthly from the Pro sheet at the 6th animal, grows to 9, puts a Govee sensor on one,
// uses the Genetics Calculator, turns on One Per Animal reminders. On day 61 the subscription ends (Play stops listing
// it). Then: what still works, what is hidden, what asks for Pro; a restore of their own backup on a new phone while
// Free; on day 120 they subscribe again: does everything come back as the listing promises ("If Pro ends, nothing is
// deleted or locked")?
// Run: REPO=<checkout> node p6-lapse.js   (writes ../out/p6-lapse.txt)
const { keeper, sleep } = require("./keeper.js");
const { PLAY, playMock } = require("./billing-mock.js");
const { bleMock } = require("./govee-mock.js");
(async () => {
  const play = {}, env = {}, SENS = { "A4:C1:38:00:00:09": { name: "GVH5075_0009", fmt: "H5075" } };
  const ble = bleMock(SENS, env);
  const setup = (w) => { w.Capacitor = w.Capacitor || {}; w.Capacitor.Plugins = Object.assign(w.Capacitor.Plugins || {}, { NativePurchases: playMock(play) }); ble(w); };
  const K = await keeper("p6-lapse", { start: "2026-08-01", hour: 19, build: PLAY, setup });
  const { check, note } = K;
  await sleep(50);
  const names = [["Ziggy", "Ball Python", "Male", "Pastel"], ["Pearl", "Ball Python", "Female", "Clown"], ["Rex", "Bearded Dragon", "Male", ""], ["Kiwi", "Crested Gecko", "Female", ""], ["Bean", "Leopard Gecko", "Male", "Tremper Albino"], ["Olive", "Kenyan Sand Boa", "Female", ""], ["Taz", "Blue Tongue Skink", "Male", ""], ["Moss", "Veiled Chameleon", "Male", ""], ["Jinx", "Hognose Snake", "Female", ""]];
  for (const [n, sp, sx, mo] of names.slice(0, 5)) { const r = await K.addAnimal(n, { a_species: sp, a_morph: mo, a_lastfed: K.addDays(K.date, -2) }, { picks: sx }); if (!r.ok) note("add " + n + ": " + JSON.stringify(r)); }
  check("5 animals on Free", K.model().active.length === 5 && !K.R.Gate.isPro());
  // the 6th → the Pro sheet → Monthly
  await K.tab("animals"); await K.tap("addanimal"); await sleep(80);
  const buyBtns = K.T.$$('#sheethost [data-act="probuy"]').map((b) => `${b.dataset.v || b.dataset.plan}: ${b.textContent.replace(/\s+/g, " ").trim()}`);
  note("Pro sheet buttons: " + buyBtns.join(" | "));
  const mb = K.T.$$('#sheethost [data-act="probuy"]').find((b) => /month/i.test(b.dataset.v || b.dataset.plan || b.textContent));
  if (mb) { await K.click(mb, "probuy monthly", 200); } else K.giveUp("no Monthly button on the Pro sheet");
  note("after Monthly: " + K.lastToasts(2) + " · Pro " + K.R.Gate.isPro());
  check("Monthly bought: Pro", K.R.Gate.isPro(), K.lastToasts(2));
  await K.close();
  for (const [n, sp, sx, mo] of names.slice(5)) { const r = await K.addAnimal(n, { a_species: sp, a_morph: mo, a_lastfed: K.addDays(K.date, -1) }, { picks: sx }); if (!r.ok) note("add " + n + ": " + JSON.stringify(r)); }
  check("9 active with Pro", K.model().active.length === 9, String(K.model().active.length));
  const id = (n) => K.idOf(n), moss = id("Moss");
  // the Govee sensor on Moss
  env["A4:C1:38:00:00:09"] = { c: 25, h: 50 };
  await K.openAnimal(moss); await K.tap("atab", { t: "details" }); await K.tap("gvadd", { id: moss }); await K.tap("gvble", { id: moss }); await sleep(80);
  const row = K.T.$('#sheethost [data-act="gvpick"]'); if (row) await K.click(row, "gvpick"); note("sensor: " + K.toast());
  // One Per Animal reminders, daily reminder on
  await K.more("settings"); await K.tap("remon", { v: "1" }); await K.tap("remeach", { v: "1" }); note("reminders: " + K.lastToasts(2));
  // an archived one (sold)
  await K.tab("money"); await K.tap("sale"); K.fill("m_what", "Olive"); const an = K.T.$("#m_animal"); if (an) { an.value = id("Olive"); an.dispatchEvent(new K.w.Event("change", { bubbles: true })); } K.fill("m_price", "90"); const ar = K.T.$("#m_arch"); if (ar) ar.checked = true; await K.save("sale"); note("sold Olive: " + K.toast());
  let lapsedSeen = false, backupBefore = null, proBack = null;
  for (let d = 1; d <= 150; d++) {
    // day 61: the renewal fails and Play stops listing the subscription
    if (d === 61) { play.purchases = []; note("— the subscription ends (Play no longer lists it) —"); }
    if (d === 120) { note("— they subscribe again (Monthly) —"); }
    await K.day(1, 19, d % 4 === 0 || d === 61);
    if (d === 61) { await sleep(300); var bootToasts = K.T.toasts.slice(0, 8).join(" ⟫ "); }
    // the app open an hour in the evening: the sensor heard
    for (let t = 0; t <= 60; t += 15) { K.T.setNow(K.at(K.date, 19) + t * 60000); env["A4:C1:38:00:00:09"] = { c: 26 - (t / 60), h: 45 + (t / 4) }; await sleep(20); }
    await K.tab("today");
    for (const r of K.model().todayRows.filter((r) => r.kind === "feed")) await K.tap("quickfeed", { id: r.a.id }, "Fed");
    if (d === 61) {
      const ts = bootToasts;
      note("day 61 cold start toasts: " + ts + " · Pro " + K.R.Gate.isPro());
      check("Pro ended: the app says so", /Has Ended/.test(ts), ts);
      lapsedSeen = !K.R.Gate.isPro();
      check("all 8 active animals still listed and loggable", K.model().active.length === 8);
      await K.openAnimal(moss); const ov = K.text(); note("Moss Overview after the lapse: " + ((ov.match(/📡.{0,120}/) || ["(no Govee row)"])[0]));
      await K.tap("atab", { t: "growth" }); const g = K.text(); note("Moss Growth after the lapse: " + (/Includes your Govee sensor/.test(g) ? "Govee points still in the chart" : "the Govee points are gone from the chart") + " · goveeHist kept on the record: " + (K.A(moss).goveeHist || []).length + " points");
      if (!/Includes your Govee sensor/.test(g) && (K.A(moss).goveeHist || []).length) K.confused(`after Pro ends, the ${(K.A(moss).goveeHist || []).length} Govee readings already saved on Moss vanish from the Temperature and Humidity charts (kept on the record, shown again only with Pro), though the listing says "If Pro ends, nothing is deleted or locked"`);
      await K.more("genetics"); note("Genetics after the lapse: " + K.text().slice(0, 120));
      await K.tab("animals"); await K.tap("addanimal"); note("➕ Animal at 8 after the lapse: " + K.sheet().slice(0, 300)); await K.close();
      await K.more("archived"); const un = K.find("unarchive", { id: id("Olive") }); if (un) { await K.tap("unarchive", { id: id("Olive") }); note("Unarchive Olive while Free at 8: " + K.sheet().slice(0, 200)); await K.close(); }
      const plan = K.R.reminderPlan ? K.R.reminderPlan() : null; note("reminders after the lapse: " + JSON.stringify(plan).slice(0, 300) + " · settings.remind " + JSON.stringify(K.R.db.settings.remind));
      await K.more("settings"); note("Settings after the lapse: " + ((K.text().match(/Daily Reminder.{0,300}/) || [""])[0]));
      backupBefore = await K.R.db.exportBackup(new Date(K.at(K.date, 12)));
    }
    if (d === 75) {
      // a new phone while Free: restore their own backup (from day 61)
      K.store = {}; K.w.close(); await K.open(); await sleep(60);
      note("new phone: " + K.model().animals.length + " animals, Pro " + K.R.Gate.isPro());
      K.R.importText(backupBefore); await sleep(40);
      note("restore sheet: " + K.sheet().slice(0, 500));
      await K.save("restore"); await sleep(120);
      note("restored: " + K.toast() + " · active " + K.model().active.length + " · archived " + K.model().animals.filter((a) => a.archived).map((a) => a.name).join(", "));
      check("a Free restore keeps 5 active", K.model().active.length === 5, String(K.model().active.length));
      const arch = K.model().animals.filter((a) => a.archived && a.name !== "Olive").map((a) => a.name);
      note("archived by the restore (not chosen by the keeper): " + arch.join(", "));
    }
    if (d === 120) {
      await K.more("pro"); const b = K.T.$$('#sheethost [data-act="probuy"], [data-act="probuy"]').find((x) => /month/i.test(x.dataset.v || x.textContent)); if (b) await K.click(b, "probuy monthly", 200); await K.close();
      proBack = K.R.Gate.isPro(); note("subscribed again: Pro " + proBack + " · " + K.lastToasts(2));
      const still = K.model().animals.filter((a) => a.archived && a.name !== "Olive").map((a) => a.name);
      note("after Pro is back, still archived: " + still.join(", ") + " · active " + K.model().active.length);
      if (still.length) K.confused(`the restore's sheet said "${"Corkbark Pro brings them back"}", but after buying Pro again ${still.length} animals (${still.join(", ")}) stay in Archived Animals; each has to be brought back by hand`);
      await K.openAnimal(moss); await K.tap("atab", { t: "growth" }); note("Moss Growth with Pro again: " + (/Includes your Govee sensor/.test(K.text()) ? "Govee points back" : "no Govee points") + " · goveeHist " + (K.A(moss).goveeHist || []).length);
    }
  }
  check("no thrown errors", !K.errorsSeen.length, K.errorsSeen.slice(0, 3).join(" | "));
  note("store calls: " + [...new Set(play.calls.map((c) => c.slice(0, 40)))].join(", "));
  K.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
