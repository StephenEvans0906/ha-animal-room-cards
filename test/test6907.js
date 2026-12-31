// The kit's Money tiles (apps/shared/appkit.js, Corkbark and Leaflitter): a past month with nothing logged says its own
// name under Net, never "This Month"; this month still says This Month (Duet E15 #5, Dec 31 2026; test6907).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
dom.window.eval(fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8"));
const MK = dom.window.APPKIT.money;
const E = [{ date: "2026-06-10", in: true, amt: 120 }];
const net = (ym, today) => { const box = dom.window.document.createElement("div"); box.innerHTML = MK.tiles(E, ym, today); return [...box.querySelectorAll(".k-stat-s")].map((e) => e.textContent)[2]; };
assert.strictEqual(net("2026-07", "2026-12-31"), "July 2026", "a past month, nothing logged");
assert.strictEqual(net("2026-12", "2026-12-31"), "This Month", "this month, nothing logged");
assert.ok(!/This Month/.test(net("2026-06", "2026-12-31")), net("2026-06", "2026-12-31"));
for (const f of ["apps/reptile/www/rapp.js", "apps/isopod/src/isolayout.js"]) assert.ok(/MK\.tiles\(E, ym, today/.test(fs.readFileSync(path.join(__dirname, "..", f), "utf8")), `${f} passes today`);
console.log("test6907 ok: a past month's Net says its own name, never This Month");
