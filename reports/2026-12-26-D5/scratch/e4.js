const { boot } = require("../repro/lib.js");
(async () => {
  const T = await boot({});
  await T.click('[data-act="addanimal"]');
  T.fill("a_name", "Noodle"); T.fill("a_species", "ball python"); await T.sleep(100);
  await T.click('#sheethost [data-act="guse"]');
  await T.click('[data-act="save"]', 100);
  for (const d of ["2026-12-25","2026-12-31","2027-01-14","2027-01-20"]) { T.setNow(Date.parse(d+"T15:00:00")); T.R.refresh(); T.R.render(); await T.tab("today"); console.log(d, "TODAY:", T.text().slice(0,400)); }
  await T.tab("log"); console.log("LOG:", T.text().slice(0,600));
  await T.tab("money"); console.log("MONEY:", T.text().slice(0,600));
  await T.tab("more"); console.log("MORE:", T.text().slice(0,1600));
  process.exit(0);
})();
