// R7 part U (2): one schedule typed as text, read by each app's reader. Siphon's cleanTank (oldDays, cards/animal-room-cards.js),
// Corkbark care (rmodel.js readDays), Corkbark gear Every (rmodel.js num, and the Reptiles card's copy RR.num), Leaflitter
// (isopodlogic.js everyOf, then schedEvery's default). Run: REPO=<checkout> node sched-text.js
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r10wU");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const RM = require(path.join(REPO, "apps/reptile/www/rmodel.js"));
const IL = require(path.join(REPO, "app/www/isopodlogic.js"));
// Siphon: the card's model on a tank whose gear piece has every = the text (cleanTank reads it)
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
const w = dom.window; w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
const src = fs.readFileSync(path.join(REPO, "cards/animal-room-cards.js"), "utf8");
const lines = src.split("\n"), a0 = lines.findIndex((l) => l.startsWith("const OLD_NUM")), a1 = lines.findIndex((l, i) => i > a0 && l.startsWith("// a number with a unit"));
w.eval(lines.slice(a0, a1).join("\n") + "\n;window.__oldDays = oldDays;"); // (the reader itself, lines OLD_NUM .. oldDays)
const T = ["2 weeks", "3 weeks", "weekly", "biweekly", "monthly", "6 months", "every 10 days", "10 days", "3d", "10-14", "every other day", "quarterly", "1,5"];
const show = (v) => (v == null ? "—" : String(v));
console.log(`# one schedule text, read by each app; ${REPO}`);
console.log("text | Siphon (gear/water) | Corkbark care | Corkbark gear Every (app and card) | Leaflitter protein (bin) | Leaflitter top-up (bin)");
for (const t of T) {
  const sip = w.__oldDays(t), care = RM.readDays(t), gear = RM.readDays(t); // (R8: gear Replace Every is read with readDays now, rmodel.js:472 and the card's RR.readDays)
  const lp = IL.schedEvery({ every: { protein: t } }, "protein"), lt = IL.schedEvery({ every: { topup: t } }, "topup"), own = IL.everyOf({ every: { protein: t } }, "protein");
  console.log(`${JSON.stringify(t)} | ${show(sip)} | ${show(care)} | ${show(gear > 0 ? gear : null)} | ${lp}${own == null ? " (not read: default)" : ""} | ${lt || "none"}${own == null ? " (not read)" : ""}`);
}
process.exit(0);
