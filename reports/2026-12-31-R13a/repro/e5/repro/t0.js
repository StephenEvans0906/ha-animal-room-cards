const { boot } = require("./simboot.js");
(async () => { let t = Date.now(); const a = await boot({}); console.log("boot ms", Date.now() - t); console.log(a.sr().textContent.slice(0, 600)); console.log("nav", a.$$(".iso-nav [data-tab]").map((x) => x.dataset.tab)); console.log(a.errs); 
 t = Date.now(); const b = await boot({ files: a.files }); console.log("boot2 ms", Date.now() - t); process.exit(0); })();
