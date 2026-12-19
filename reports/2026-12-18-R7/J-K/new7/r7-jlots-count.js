// R7: J's Shrimp Rack 1 / Cherry Shrimp ("lots"): Sale 50 today (saved, R6 blocker 1 fixed), then a Count 60, then fix that
// Sale's price or count in Edit Entry. Also a Sale dated last week after the Count.
// Run: node r7-jlots-count.js   (REPO env; needs ../repro/out/old-phone-files.json from build-old.js)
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
const sh = (g) => (g.r.result.ok ? "saved, shows " + JSON.stringify(row(g.lists, t, "Cherry Shrimp").count) : "REFUSED " + g.r.result.error);
let g = goNow(J0, L.fishLog, { ...W, type: "sale", count: 50, price: 100 }); out.push(`Sale 50 ($100) today: ${sh(g)}`);
const sid = JSON.parse(g.lists.log[g.lists.log.length - 1].description).id;
g = goNow(g.lists, L.fishLog, { ...W, type: "count", count: 60 }); out.push(`then Count 60 today: ${sh(g)}`);
out.push(`then Edit Entry: the Sale's price $100 → $120: ${sh(goNow(g.lists, L.fishEdit, { id: sid, changes: { price: 120 } }))}`);
out.push(`then Edit Entry: the Sale 50 → 45: ${sh(goNow(g.lists, L.fishEdit, { id: sid, changes: { count: 45 } }))}`);
const wk = new Date(Date.now() - 7 * 864e5 - 7 * 36e5).toISOString().slice(0, 10);
out.push(`then Sale 50 dated ${wk} (the row showed "lots" then): ${sh(goNow(g.lists, L.fishLog, { ...W, type: "sale", count: 50, price: 1, date: wk }))}`);
console.log(out.join("\n")); fs.writeFileSync(path.join(__dirname, "out/r7-jlots-count.txt"), out.join("\n") + "\n");
