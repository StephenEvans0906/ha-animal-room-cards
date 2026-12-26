const { boot } = require("../repro/lib.js");
(async () => {
  const T = await boot({});
  console.log("FIRST:", T.text()); console.log(T.acts().join("\n"));
  await T.click('[data-act="addanimal"]');
  console.log("SHEET:", T.sheet()); console.log(T.acts("#sheethost").join("\n"));
  console.log([...T.$$("#sheethost input, #sheethost select, #sheethost textarea")].map(e=>e.id+"("+e.type+")").join(" "));
  console.log("errors", T.errors);
})();
