// test3644 (R10 backlog 11): Day / Night Temps text read the same in Corkbark (rmodel.js readTemp) and on the Reptiles card
// (RR.readTemp): an unmarked range up to 38 is Celsius even when °F is written beside it ("24-27 (75-80°F)" is 75-81°F,
// not 24-27°F), and an unmarked "30-36" / "32-38" (a basking range) is °C; "39-46" (a hibernation fridge), "84-88" and a
// range that says °F stay °F.
const assert = require("assert");
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const M = require(path.join(root, "apps/reptile/www/rmodel.js"));
const J = JSON.stringify;
const src = fs.readFileSync(path.join(root, "cards/reptile-room-card.js"), "utf8");
const block = src.slice(src.indexOf("const RR = (() => {"), src.indexOf("// text that is only another record's junk"));
const ctx = { realDate: M.realDate }; vm.createContext(ctx); vm.runInContext(block + "\nthis.RR = RR;", ctx);
const T = {
  "24-27 (75-80°F)": [75, 81], "30-36": [86, 97], "32-38": [90, 100], "36-38": [97, 100], "26-32": [79, 90],
  "39-46": [39, 46], "40-45": [40, 45], "84-88": [84, 88], "84-88°F (29-31°C)": [84, 88], "29-31°C (84-88°F)": [84, 88],
  "85-90 (basking 95-100°F)": [85, 90], "75-80 day / 70 night": [75, 80], "28-30°C": [82, 86], "30-36°F": [30, 36],
};
for (const [t, want] of Object.entries(T)) {
  assert.strictEqual(J(M.readTemp(t)), J(want), `Corkbark ${t}: ${J(M.readTemp(t))}`);
  assert.strictEqual(J(ctx.RR.readTemp(t)), J(want), `card ${t}: ${J(ctx.RR.readTemp(t))}`);
}
console.log("test3644 ok: unmarked Celsius temps read as Celsius in Corkbark and the card");
