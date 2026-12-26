const { boot } = require("../repro/lib.js");
(async () => {
  const T = await boot({});
  await T.click('[data-act="addanimal"]');
  T.fill("a_name", "Noodle"); T.fill("a_species", "ball python"); await T.sleep(100);
  await T.click('#sheethost [data-act="guse"]');
  await T.click('[data-act="save"]', 100);
  await T.click('#toastgo', 100);
  console.log("PAGE:", T.text()); console.log(T.acts().join("\n"));
  const id = T.R.model.animals[0].id;
  console.log("MODEL", JSON.stringify(T.R.model.byId[id], (k,v)=> k==="logs"?undefined:v).slice(0,1500));
  process.exit(0);
})();
