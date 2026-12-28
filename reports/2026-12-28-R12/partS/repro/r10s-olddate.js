// R10 part S (two readers): R9 made the Pet Sitter Sheet's dayOf (sitter.js) the cards' ARC.oldDate. What does ARC.oldDate
// read in shapes no date box offers, and what does each reader (the sheet, the app's Away Dates, a log entry's date) do with them?
// Run: REPO=<checkout> node repro/r10s-olddate.js
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/r12wS";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const w = new JSDOM("<!doctype html>", { runScripts: "outside-only", url: "https://x.invalid/" }).window;
w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(REPO, "app/www/sitter.js"), "utf8"));
const S = w.SitterSheet || (w.ARC && w.ARC.SITTER) || null;
const J = JSON.stringify;
const out = [`sitter module: ${S ? Object.keys(S).includes("dayOf") : "(not found)"}`];
for (const v of ["Dec 2026", "2026", "12/28", "Dec 28", "28/12/2026", "13/12/2026", "12/13/2026", "2026-12", "12-28-2026", "28.12.2026", "Monday", "today", "2026-12-28 ", " 2026-12-28", "12/28/1999", "12/28/2099", "1/1/70"]) {
  let a = null, b = null; try { a = w.ARC.oldDate(v); } catch (e) { a = "threw"; } try { b = S && S.dayOf ? S.dayOf(v) : "(none)"; } catch (e) { b = "threw"; }
  out.push(`${J(v)} → ARC.oldDate ${J(a)} | sitter dayOf ${J(b)}`);
}
console.log(out.join("\n"));
