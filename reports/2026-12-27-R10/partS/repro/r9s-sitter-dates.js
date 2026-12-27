// R9 part S (two readers for one date): the Pet Sitter Sheet's saved trip days (app/www/sitter.js norm → dayOf, R8 #22)
// against the one date reader the cards use (ARC.oldDate, cards/shared.js). One line per shape: what each reads.
// Run: REPO=<checkout> node repro/r9s-sitter-dates.js
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r10wS";
const S = require(path.join(REPO, "app/www/sitter.js"));
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const w = new JSDOM("<!doctype html>", { runScripts: "outside-only" }).window; w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
for (const v of ["2026-12-28", "12/28/2026", "2026/12/28", "2026-12-7", "Dec 28, 2026", "12/28/26", "28 Dec 2026", "28 December 2026", "2026.12.28", "2026-12-28T09:00:00", "December 28th, 2026", "02/30/2026"]) {
  const n = S.norm({ from: v, to: v });
  console.log(`${JSON.stringify(v)} | sitter sheet reads: ${JSON.stringify(n.from)} | ARC.oldDate reads: ${JSON.stringify(w.ARC.oldDate(v))}`);
}
