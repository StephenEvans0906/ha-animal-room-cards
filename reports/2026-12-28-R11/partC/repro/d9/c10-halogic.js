// D9 part C: app/www/reptilelogic.js (the JavaScript copy of Home Assistant's script.reptile_log / reptile_update that
// Corkbark writes through, and that test210 keeps in step with the live scripts) fed what a voice or chat request can
// pass: text in number fields, other date shapes, sex / feeding words. Prints what each would store.
// Run: REPO=<checkout> node c10-halogic.js   (output out/c10-halogic.txt)
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r11wC");
const L = require(path.join(REPO, "app/www/reptilelogic.js"));
const lists = { "todo.reptiles": [{ uid: "a1", summary: "Rex", description: JSON.stringify({ id: "rex", name: "Rex" }) }], "todo.reptile_freezer": [{ uid: "f1", summary: "Small Rat", description: JSON.stringify({ id: "small_rat", name: "Small Rat" }) }] };
const out = [];
const tries = [
  { type: "weight", animal: "Rex", grams: "75g" }, { type: "weight", animal: "Rex", grams: "1,5" }, { type: "weight", animal: "Rex", grams: "-3" }, { type: "weight", animal: "Rex", grams: "½" },
  { type: "feed", animal: "Rex", grams: "40", date: "12/26" }, { type: "feed", animal: "Rex", date: "2026-12-26T08:00" }, { type: "sale", what: "Hatchling", price: "$100", count: "a few" },
  { type: "freezer", item: "small_rat", kind: "buy", qty: "10 bags", price: "20,50" }, { type: "shed", animal: "Rex", quality: "in sections" },
];
for (const x of tries) { const r = L.log(lists, x, Date.parse("2026-12-24T15:00:00Z")); out.push(`log ${JSON.stringify(x)} → ${r.result.ok ? "ok" : "refused " + r.result.error} · stores ${r.adds[0] ? r.adds[0].description : "-"}`); }
for (const ch of [{ feedDays: "every 10 days" }, { sex: "F" }, { tgt: { tDay: "84-88" } }, { feedDays: -3 }, { acquired: "12/26/2025" }]) { const r = L.update(lists, { animal: "Rex", changes: ch }, Date.parse("2026-12-24T15:00:00Z")); out.push(`update ${JSON.stringify(ch)} → ${r.result.ok ? "ok" : "refused"} · stores ${r.updates[0] ? r.updates[0].description : "-"}`); }
fs.mkdirSync(path.join(__dirname, "..", "..", "out", "d9"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c10-halogic.txt"), out.join("\n") + "\n"); console.log(out.join("\n"));
