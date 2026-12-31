// quick: 3 days of the breeder to shake out harness bugs
require("./p-breeder.js").run(3).then((o) => { console.log(JSON.stringify(o.findings, null, 1), o.stepFails); process.exit(0); });
