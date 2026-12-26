// R5 part E: loads the three apps' Maintenance Days rule, each from its own source in REPO (default /root/w/r5wE):
// Siphon window.ARC.MAINT (cards/shared.js + cards/animal-room-cards.js in jsdom), Corkbark apps/reptile/www/rmodel.js,
// Leaflitter app/www/isopodlogic.js. Nothing is written to REPO.
const fs = require("fs");
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wE";
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
function load() {
  const { JSDOM } = require(path.join(ROOT, "node_modules/jsdom"));
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/calculators.js", "cards/applayout.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  const S = w.ARC.MAINT;
  const C = require(path.join(ROOT, "apps/reptile/www/rmodel.js"));
  const L = require(path.join(ROOT, "app/www/isopodlogic.js"));
  return {
    w,
    apps: {
      siphon: { snap: (d, s, c) => w.ARC.maintSnap(d, s, c), gap: S.gap, clean: S.clean, on: S.on, label: S.txt },
      corkbark: { snap: C.maintSnap, gap: C.maintGap, clean: C.maintClean, on: (s) => !!C.maintOf({ maint: s }), label: C.maintLabel },
      leaflitter: { snap: L.maintSnap, gap: L.maintGap, clean: L.maintNorm, on: L.maintOn, label: L.maintLabel },
    },
  };
}
const DAY = 864e5;
const dnum = (s) => Date.parse(s + "T00:00:00Z");
const dstr = (n) => new Date(n).toISOString().slice(0, 10);
const addDays = (s, n) => dstr(dnum(s) + n * DAY);
const between = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
const iso = (s) => new Date(dnum(s)).getUTCDay() || 7;
module.exports = { load, ROOT, read, dnum, dstr, addDays, between, iso, DAY };
