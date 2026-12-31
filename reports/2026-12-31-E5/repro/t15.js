const L = require("./lib.js"); const { tick } = L; const fs = require("fs");
(async () => { for (const f of ["l-collector-collection.csv", "l-collector-collection-v2.csv"]) { const a = await L.boot({ now: "2027-01-12T19:00:00" });
 await a.w.IsoApp.importBytes(f, new TextEncoder().encode(fs.readFileSync(require("./simboot.js").REPO + "/test/fixtures/import/" + f, "utf8"))); await tick(150); a.w.document.getElementById("imgo").click(); await tick(1500);
 const un = a.bins().filter((b) => !b.d.guide).map((b) => b.name); console.log(f, a.toast(), "\n unlinked:", un.length, un.slice(0, 40).join(" | ")); }
 process.exit(0); })();
