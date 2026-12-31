// Money (Stephen, Dec 30 2026): a sale or expense whose Category is Other does not show in Needs A Look; only a blank
// category does (MONEY.needs, cards/shared.js: Siphon, Corkbark's dashboard card, Leaflitter). A record with no category
// that the cards show as "Other" still counts as missing.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
dom.window.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
const M = dom.window.ARC.MONEY;
const P = (x) => JSON.parse(JSON.stringify(x));
const rec = (d) => ({ uid: "u", description: JSON.stringify(d) });
// an entry with Other picked: nothing missing (sale and expense)
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "Other", qty: 1 }, true)), [], "a sale of Other");
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "Other" }, false)), [], "an expense of Other");
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "Other", item: rec({ type: "expense", cat: "Other" }) }, false)), [], "Other stored on the record");
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "Other", item: { _d: { cat: "Other" } } }, false)), [], "Other on a parsed record");
// a blank category still counts
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "" }, false)), ["Category"], "blank");
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "  " }, false)), ["Category"], "spaces");
assert.deepStrictEqual(P(M.needs({ price: 8 }, false)), ["Category"], "none");
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "Other", item: rec({ type: "expense" }) }, false)), ["Category"], "a record with no category, shown as Other");
assert.deepStrictEqual(P(M.needs({ price: 8, cat: "Other", item: { _d: { cat: "" } } }, false)), ["Category"]);
assert.strictEqual(M.needsText(M.needs({ cat: "" }, false)), "Missing: Price · Category");
assert.strictEqual(M.needsText(M.needs({ cat: "Other", item: rec({ cat: "Other" }) }, false)), "Missing: Price");
console.log("test6023 ok: a Category of Other isn't missing");
