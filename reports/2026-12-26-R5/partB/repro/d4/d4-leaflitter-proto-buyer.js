// D4: a Leaflitter sale whose buyer (or species) is "__proto__" or "constructor" (typed, or in a restored backup): the
// Sales Log's Top Buyers and By Species.
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r5wB";
const B = require(path.join(REPO, "test/iso-boot.js"));
const { tick } = B;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  for (const [buyer, sp] of [["__proto__", "Rubber Ducky"], ["Constructor", "Rubber Ducky"], ["Sam", "constructor"], ["Sam", "__proto__"]]) {
    const a = await B.boot(); await tick(150);
    const C = a.card; const errs = [];
    a.w.addEventListener("error", (e) => errs.push(String(e.message)));
    const oe = a.w.console.error; a.w.console.error = (...x) => { errs.push(x.map(String).join(" ").slice(0, 200)); };
    await C._script("isopod_add", { species: "Rubber Ducky", count: "60" });
    const r1 = await C._script("isopod_log", { species: sp, event: "Sold", quantity: "5", price: "30", buyer });
    let txt = "";
    try { await a.click('[data-isotool="tools"]'); await a.click('#isotoolov [data-isotool="sales"]'); txt = a.$("#isotoolov") ? a.$("#isotoolov").textContent.replace(/\s+/g, " ").slice(0, 260) : "(no Sales Log)"; } catch (e) { txt = `THREW ${e.message}`; }
    say(`buyer "${buyer}", species "${sp}": log ${r1 && r1.ok ? "ok" : JSON.stringify(r1)}; Sales Log: "${txt}"; errors ${JSON.stringify(errs.slice(0, 3))}; Object.prototype keys ${JSON.stringify(Object.keys(a.w.Object.prototype))}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-leaflitter-proto-buyer.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
