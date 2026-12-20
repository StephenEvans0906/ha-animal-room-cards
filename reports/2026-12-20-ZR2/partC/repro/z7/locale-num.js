// Comma decimals and other locale number shapes through ARC.readNum (every fish form reads numbers through it)
const path = require("path"), fs = require("fs");
const REPO = process.env.REPO || "/root/w/zr2wC";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" }).window;
w.eval(fs.readFileSync(path.join(REPO, "cards/shared.js"), "utf8"));
const R = w.ARC.readNum;
const cases = [["7,5", "value"], ["0,25", "amount"], ["0,250", "amount"], ["1,250", "amount"], ["2,500", "amount"], ["12,500", "money"], ["1.250,50", "money"], ["1 250", "money"], ["1 250,50", "money"], ["26,7", "value"], ["7٫5", "value"], ["٧", "count"], ["７", "count"], ["1,5", "money"], ["0,5", "amount"], ["3,000", "amount"], ["1.000", "count"], ["5,", "value"], [",5", "value"], ["1e3", "value"], ["Infinity", "value"], ["0x10", "count"], ["1_000", "count"]];
for (const [t, k] of cases) console.log(`${JSON.stringify(t).padEnd(12)} as ${k.padEnd(7)} → ${JSON.stringify(R(t, k, "X"))}`);
