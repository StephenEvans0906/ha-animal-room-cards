// D5: a new arrival's first feeding. The New Arrival Checklist gives a day for it ("First Feeding After 7 Days",
// "Offer Food On Day 2–3"); Today and the feeding schedule go by acquired + Feeds Every instead, so on the checklist's
// day Today says "All Caught Up" (and the Pet Sitter Sheet / reminders follow Today).
// Run: REPO=<checkout> node d5-firstfeed.js   (writes ../out/d5-firstfeed.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-firstfeed");
const day = (d) => Date.parse(d + "T15:00:00");
(async () => {
  const T = await boot({ now: day("2026-12-24") });
  const { R } = T;
  for (const [name, gid] of [["Noodle", "ball-python"], ["Pancake", "leopard-gecko"]]) {
    await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", name); T.fill("a_species", gid.replace("-", " ")); await sleep(60);
    await T.click(`#sheethost [data-act="guse"][data-id="${gid}"]`); await T.click('#sheethost [data-act="save"]', 60);
    await T.click("#toastgo", 60); // Arrival Checklist → started
  }
  for (const id of ["noodle", "pancake"]) {
    const a = R.model.byId[id], st = a.arrival.steps.find((s) => s.k === "feed");
    const stepDay = new Date(Date.parse("2026-12-24T12:00:00") + st.day * 864e5).toISOString().slice(0, 10);
    T.setNow(day(stepDay)); R.refresh(); R.render(); await T.tab("today");
    const rows = T.$$(".trow").map((x) => x.textContent.replace(/\s+/g, " "));
    note(`${a.name}: checklist "${st.t}" (day ${st.day} = ${stepDay}); feeding every ${a.feedDays} days, first due ${R.model.byId[id].due}; Today on ${stepDay}: ${rows.join(" | ") || T.text("main").slice(0, 80)}`);
    check(`${a.name}: on the checklist's feeding day Today lists a feed (or the checklist step) for it`, rows.some((r) => new RegExp(a.name).test(r) && /Feed|Offer Food|First Feeding/.test(r) && !/Next Feed/.test(r)), rows.filter((r) => new RegExp(a.name).test(r)).join(" | ") || "nothing for it");
    T.setNow(day("2026-12-24")); R.refresh(); R.render();
  }
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
