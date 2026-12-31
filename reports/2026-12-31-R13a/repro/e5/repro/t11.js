const L = require("./lib.js"); const { tick, vis } = L;
const S = require("fs");
(async () => {
  // a 60-bin grove: time one Split into a new bin, watching what happens
  const src = S.readFileSync(__dirname + "/scale.js", "utf8"); const m = new Function("require", "module", src.replace(/\(async \(\) => \{[^]*$/, "module.exports = state;")); const mod = {}; m(require, mod); const files = mod.exports(1000);
  const a = await L.boot({ files, now: "2027-12-28T19:00:00" });
  await L.open(a, "Zebra #1"); a.put("#ev", "Split"); await tick(30); a.put("#qty", "5"); const opts = [...a.$("#fsplit").options].map((o) => o.value); console.log("into:", opts); a.put("#fsplit", opts.slice(-1)[0]); await tick(30);
  const t = performance.now(); a.$("#logbtn").click(); for (let i = 0; i < 60; i++) { await tick(250); const tt = a.toast(); if (tt) { console.log(Math.round(performance.now() - t), "ms:", tt); break; } }
  console.log("bins:", a.bins().length, a.bins().filter((b) => /Zebra/.test(b.name)).map((b) => `${b.name}=${b.d.count}`).join(", "));
  process.exit(0);
})();
