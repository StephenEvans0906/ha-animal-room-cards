// D4: which one damaged record makes a whole Corkbark restore fail with "Not Saved: Invalid time value"? Each backup has
// one good animal plus one odd record.
const path = require("path"), fs = require("fs");
const { boot, sleep } = require("./corkbark-rig.js");
const { seed, animal } = require("./corkbark-seed.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const item = (summary, d) => ({ uid: `u-${Math.random().toString(36).slice(2)}`, summary, status: "needs_action", description: typeof d === "string" ? d : JSON.stringify(d) });
const ok = item("Ok", { id: "ok", name: "Ok", species: "Ball Python", group: "snake" });
const odd = {
  "animal with broken JSON": { animals: [ok, item("Rex", "{broken")] },
  "animal whose JSON is an array": { animals: [ok, item("Ghost", "[1,2]")] },
  "animal whose JSON is a number": { animals: [ok, item("Num", "5")] },
  "log entry dated \"not a date\"": { animals: [ok], log: [item("x", { id: "l1", type: "feed", date: "not a date", animalId: "ok" })] },
  "log entry dated 2026-13-45": { animals: [ok], log: [item("x", { id: "l1", type: "feed", date: "2026-13-45", animalId: "ok" })] },
  "log entry with type 7": { animals: [ok], log: [item("y", { id: "l2", type: 7, date: "2026-12-01", animalId: "ok" })] },
  "weight of \"<b>\" grams": { animals: [ok], log: [item("z", { id: "l3", type: "weight", date: "2026-12-02", animalId: "ok", grams: "<b>" })] },
  "freezer qty \"lots\"": { animals: [ok], freezer: [item("Rats", { id: "f", qty: "lots" })] },
  "animal hatched \"someday\"": { animals: [item("Ok", { id: "ok", name: "Ok", hatched: "someday", acquired: "2026-02-30" })] },
};
(async () => {
  for (const [label, lists] of Object.entries(odd)) {
    const T = await boot(seed({ animals: [animal("Mine", { species: "Corn Snake", group: "snake" })], settings: {} }), undefined, (w) => { w.TextDecoder = TextDecoder; });
    T.R.importText(JSON.stringify({ format: "reptile-room-backup", version: 1, settings: {}, lists }));
    await sleep(40);
    const title = T.$("#shtitle") ? T.$("#shtitle").textContent : "(no sheet)";
    let after = "";
    if (T.$('[data-act="save"]')) { await T.click('[data-act="save"]'); await sleep(80); after = T.toast(); }
    say(`${label.padEnd(36)} "${title}" ${T.$("#sheethost") ? T.$("#sheethost").textContent.replace(/\s+/g, " ").slice(title.length, title.length + 70) : ""} → "${after || T.toast()}"; animals now ${JSON.stringify(T.R.model.animals.map((a) => a.id))}`);
  }
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-corkbark-restore-one.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
