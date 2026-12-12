// Feeding day is Saturday: ARC.nextSat returns the same day when it is a Saturday, else the next one.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const w = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" }).window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
const ARC = w.ARC || w.eval("window.__ARC || ARC");
assert.strictEqual(typeof ARC.nextSat, "function", "nextSat exported");
assert.strictEqual(ARC.nextFri, undefined, "nextFri is gone");
// Dec 2026: the 12th is a Saturday.
const cases = { "2026-12-12": "2026-12-12", "2026-12-13": "2026-12-19", "2026-12-14": "2026-12-19", "2026-12-18": "2026-12-19", "2026-12-19": "2026-12-19", "2026-12-11": "2026-12-12" };
for (const [from, want] of Object.entries(cases)) assert.strictEqual(ARC.nextSat(from), want, `${from} -> ${want}`);
console.log("test21 ok");
