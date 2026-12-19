// R6: J's Shrimp Rack 1 / Cherry Shrimp ("lots", 29 old entries, no longer frozen). Which Sales does the app take while the
// row shows "lots"? Run: node r6-jlots.js   (REPO env; needs ../repro/out/old-phone-files.json from build-old.js)
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/c2-J";
process.env.TZ = "America/Phoenix";
const L = require(path.join(REPO, "app/www/fishlogic.js"));
const R = require("../new/rlib.js");
const out = [];
const row = (lists, tid, name) => JSON.parse(lists.tanks.find((x) => JSON.parse(x.description).id === tid).description).livestock.find((x) => x.name === name) || {};
const files = JSON.parse(fs.readFileSync(path.join(__dirname, "../repro/out/old-phone-files.json"), "utf8"));
const J0 = { tanks: JSON.parse(files["tanks.json"]), log: JSON.parse(files["log.json"]), supplies: JSON.parse(files["supplies.json"]), deleted: JSON.parse(files["deleted.json"]) };
let T0 = Date.now() + 60000; const goNow = (lists, fn, args) => { const l = R.clone(lists); const r = fn(l, args, { now: (T0 += 1000), tz: R.TZ }); if (r.result.ok) R.apply(l, r.ops); return { lists: l, r }; };
const t = JSON.parse(J0.tanks.find((x) => x.summary === "Shrimp Rack 1").description).id, W = { tank: t, what: "Cherry Shrimp" };
out.push(`J Shrimp Rack 1 / Cherry Shrimp shows ${JSON.stringify(row(J0, t, "Cherry Shrimp").count)}`);
for (const n of [5, 10, 20, 30, 50, 100]) {
  const g = goNow(J0, L.fishLog, { ...W, type: "sale", count: n, price: 1 });
  out.push(`  Sale ${n} today: ${g.r.result.ok ? "saved, shows " + JSON.stringify(row(g.lists, t, "Cherry Shrimp").count) : "REFUSED " + g.r.result.error}`);
}
const g = goNow(J0, L.fishLog, { ...W, type: "added", count: 1 }); const b = row(g.lists, t, "Cherry Shrimp").base;
out.push(`  base after a first touch: n ${b.n}, ids ${JSON.stringify(b.ids)}, textAt ${b.textAt}, off ${JSON.stringify(b.off)}`);
const g2 = goNow(J0, L.fishLog, { ...W, type: "loss", count: 1 }); out.push(`  Loss 1 today: ${g2.r.result.ok ? "saved, shows " + JSON.stringify(row(g2.lists, t, "Cherry Shrimp").count) : "REFUSED " + g2.r.result.error}`);
console.log(out.join("\n")); fs.writeFileSync(path.join(__dirname, "out/r6-jlots.txt"), out.join("\n") + "\n");
// a Move of 50 out of the "lots" row to Shrimp Rack 2
{ const t2 = JSON.parse(J0.tanks.find((x) => x.summary === "Shrimp Rack 2").description).id;
  const g = goNow(J0, L.fishMove, { from: t, to: t2, what: "Cherry Shrimp", count: 50 });
  const line = `  Move 50 to Shrimp Rack 2: ${g.r.result.ok ? "saved, shows " + JSON.stringify(row(g.lists, t, "Cherry Shrimp").count) : "REFUSED " + g.r.result.error}`;
  console.log(line); fs.appendFileSync(path.join(__dirname, "out/r6-jlots.txt"), line + "\n"); }
