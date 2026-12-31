const { boot, vis, tick } = require("./simboot.js");
(async () => { const a = await boot({});
 console.log("MAIN:", vis(a).slice(0, 1500));
 console.log("DOC:", vis(a, a.w.document.body).slice(0, 1500));
 for (const t of ["today","colonies","log","money","more"]) { await a.tab(t); console.log("\n==", t, vis(a).slice(0, 1200)); }
 process.exit(0); })();
