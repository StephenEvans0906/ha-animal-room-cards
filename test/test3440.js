// R9 finding 14 (test3440), Siphon sync / Restore and the card's log reader: text the card reads is kept only within the
// range a plain number keeps ("150%", "-30%", "-$5", "$20,000,000", "-3 fish", "5000 days" are dropped as 150, -30, -5,
// 20000000, -3 and 5000 are); text in range ("30%", "$12.50", "5 fish", "2 weeks") is still kept as stored (R8).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) dom.window.eval(fs.readFileSync(path.join(__dirname, "..", f), "utf8"));
global.window = dom.window;
const FS = require("../app/www/store.js");
const item = (d) => ({ uid: "u1", summary: "x", status: "needs_action", description: J(d) });
const clean = (list, d) => JSON.parse(FS.cleanItem(list, item(d)).description);

for (const [pct, keep] of [["150%", false], ["-30%", false], ["100.5%", false], ["30%", true], ["100%", true]]) {
  const d = clean("log", { id: "w", type: "wc", date: "2026-12-05", pct });
  assert.strictEqual("pct" in d, keep, `pct ${pct}: ${J(d)}`);
}
for (const [price, keep] of [["-$5", false], ["$20,000,000", false], ["$12.50", true], ["$1,250.50", true]]) {
  const d = clean("log", { id: "s", type: "sale", date: "2026-12-05", price });
  assert.strictEqual("price" in d, keep, `price ${price}: ${J(d)}`);
}
for (const [count, keep] of [["-3 fish", false], ["2,000,000 fish", false], ["5 fish", true]]) {
  const d = clean("log", { id: "c", type: "sale", date: "2026-12-05", count });
  assert.strictEqual("count" in d, keep, `count ${count}: ${J(d)}`);
}
const t = clean("tanks", { id: "a", name: "A", wcDays: "600 weeks", feedDays: "daily", equipmentList: [{ name: "HOB", every: "5000 days" }, { name: "Sponge", every: "2 weeks" }] });
assert.ok(!("wcDays" in t), "600 weeks is over 3,650 days: " + J(t));
assert.strictEqual(t.feedDays, "daily");
assert.ok(!("every" in t.equipmentList[0]) && t.equipmentList[1].every === "2 weeks", J(t.equipmentList));

// the card's own reader holds a log entry to the same ranges (a "-$5" sale is no price, never Money In minus $5)
const card = fs.readFileSync(path.join(__dirname, "..", "cards/animal-room-cards.js"), "utf8");
assert.ok(/LOG_RANGE = \{ count: \[0, 1e6\], pct: \[0, 100\], price: \[0, 1e7\]/.test(card), "cleanLog has the sync's ranges");
console.log("test3440: the sync keeps text values only within the plain numbers' ranges");
