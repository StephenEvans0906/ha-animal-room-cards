// Z1 regression repro: a Loss logged with no count, then edited to count 2 in Edit Entry, is saved but never counted.
// Run: REPO=<checkout> node repro/edit-countless-loss.js   (needs jsdom: NODE_PATH=<checkout>/node_modules)
// Reuses the boot code of reports/2026-12-18-F/duet-F-walk.js (copied to run/2026-12-18-F/). Exit 1 = FAIL.
const fs = require("fs"), path = require("path");
process.env.REPO = process.env.REPO || "/root/w/zr2wA";
const walk = process.env.F_WALK || path.join(__dirname, "../run/2026-12-18-F/duet-F-walk.js");
const src = fs.readFileSync(walk, "utf8");
eval(src.slice(0, src.indexOf("// ---- census of words on screen ----")) + `;(async () => {
  const h = await boot();
  click(h, "firsttank"); await tick();
  click(h, "wcq7"); set(h, "ed_name", "Living Room 40"); click(h, "edsave"); await tick(300);
  openTank(h, "Living Room 40"); await tick();
  pickEv(h, "added"); await tick(); const sel = h.$("f_what_sel"); if (sel) { set(h, "f_what_sel", "__other__", "change"); await tick(); }
  set(h, "f_what", "Neon Tetra"); set(h, "f_count", "12"); click(h, "logbtn"); await tick(400);
  pickEv(h, "loss"); await tick(); click(h, "logbtn"); await tick(400);           // Loss with no count: "Count Not Changed"
  const toast1 = h.toasts[h.toasts.length - 1];
  const lb = [...h.R().querySelectorAll("[data-editlog]")].find((e) => /Loss/.test((e.closest("div") || e).textContent));
  lb.click(); await tick(); set(h, "le_count", "2"); click(h, "lesave"); await tick(1500);
  const toast2 = h.toasts[h.toasts.length - 1];
  const T = JSON.parse(h.files["fishroom/tanks.json"]).map((x) => JSON.parse(x.description));
  const L = JSON.parse(h.files["fishroom/log.json"]).map((x) => JSON.parse(x.description)).filter((d) => d.type === "loss");
  const n = T[0].livestock[0].count;
  console.log("log toast:", toast1); console.log("edit toast:", toast2);
  console.log("edited Loss as stored:", JSON.stringify(L[0]));
  console.log("Neon Tetra count:", n, "(expected 10 = Added 12 - Loss 2)");
  // a full recount from the log (what the app runs after a sync or at start) gives the same number
  const FL = require(path.join(process.env.REPO, "app/www/fishlogic.js"));
  const lists = { tanks: JSON.parse(h.files["fishroom/tanks.json"]), log: JSON.parse(h.files["fishroom/log.json"]), supplies: [], deleted: [] };
  const rc = FL.fishRecount(lists, {}, {}); const ops = rc.ops || [];
  const up = ops.filter((o) => o.list === "tanks" && o.op === "update").map((o) => JSON.parse(o.description).livestock);
  console.log("fish_recount:", rc.result && rc.result.ok, "changes:", up.length ? JSON.stringify(up[0].map((x) => [x.name, x.count])) : "none (row stays " + n + ")");
  console.log(n === 10 ? "PASS" : "FAIL: the edited Loss is not counted (row count != baseline + replay)");
  process.exit(n === 10 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });`);
