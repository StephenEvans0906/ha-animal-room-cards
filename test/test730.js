// Closed-test update 1 (docs/launch/update1.md), part 1: Share Tank names the water right (a reef or brackish tank, also one
// set up from its species with preset "custom", was always "Freshwater": the card never passed the water on); wording that
// named places the app no longer has ("Backup & Phone Data", "tap Export, then Share"); Edit Tank toasts say a choice
// saves with the tank (it isn't saved yet); Today's screen-reader line says "1 Day Overdue"; re-picking the current sort
// still confirms with a toast.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const { boot, rec } = require("./plant-boot.js");

// 1. the image engine: the card's `water`, an older caller's preset, or Freshwater
{
  const window = {};
  new Function("window", read("cards/share-card.js"))(window);
  const SC = window.ARC.shareCard;
  const on = { style: true };
  const base = { name: "T", group: "Fish", livestock: [], plants: [], gear: [], today: "2026-12-24" };
  assert.deepStrictEqual(SC.facts({ ...base, water: "salt" }, on).kicker, ["Saltwater"]);
  assert.deepStrictEqual(SC.facts({ ...base, water: "brackish" }, on).kicker, ["Brackish"]);
  assert.deepStrictEqual(SC.facts({ ...base, waterPreset: "marine" }, on).kicker, ["Saltwater"], "older callers: the preset");
  assert.deepStrictEqual(SC.facts({ ...base, water: "" }, on).kicker, ["Freshwater"]);
  assert.deepStrictEqual(SC.facts({ ...base, group: "Shrimp", water: "salt" }, on).kicker, ["Shrimp Tank"], "only a Fish tank says its water");
}

// 2. the card hands the water to Share Tank: preset, salinity target, else its species; nothing else about the water
(async () => {
  const tanks = [
    rec("Reef", { id: "reef", name: "Reef", group: "Fish", waterPreset: "marine", livestock: [] }),
    rec("Brack", { id: "brack", name: "Brack", group: "Fish", waterPreset: "brackish", livestock: [] }),
    rec("Custom Salt", { id: "cs", name: "Custom Salt", group: "Fish", waterPreset: "custom", waterParams: [{ k: "temp", lo: 76, hi: 80 }, { k: "sg", lo: 1.023, hi: 1.026 }], livestock: [] }),
    rec("Species Salt", { id: "ss", name: "Species Salt", group: "Fish", waterPreset: "custom", waterParams: [{ k: "temp", lo: 76, hi: 80 }], livestock: [{ name: "Niger Triggerfish", count: 1, species: "niger-triggerfish" }] }),
    rec("Community", { id: "co", name: "Community", group: "Fish", waterPreset: "tropical", livestock: [{ name: "Neon Tetra", count: 10 }] }),
  ];
  const h = await boot({ tanks });
  const byId = h.card._model().tanksById;
  const water = (id) => h.card._shareData(byId[id], []).water;
  assert.strictEqual(water("reef"), "salt");
  assert.strictEqual(water("brack"), "brackish");
  assert.strictEqual(water("cs"), "salt", "a custom tank with a salinity target");
  assert.strictEqual(water("ss"), "salt", "a custom tank set up from saltwater species");
  assert.strictEqual(water("co"), "", "freshwater");
  const d = h.card._shareData(byId.cs, []);
  assert.ok(!("waterParams" in d) && !Object.keys(d).some((k) => /^p_|latest|outRange/.test(k)), "no water values handed to the image");

  // 3. wording: no dead places; the restore hint names where Export is now
  const www = ["app/www/app.js", "app/www/drivebackup.js", "app/www/index.html"].map(read).join("\n");
  assert.ok(!/Choose (it again|another) in Backup & Phone Data|In Backup & Phone Data/.test(www), "Cloud Backup toasts point at More → Backup & Restore");
  assert.ok(!www.includes("tap Export, then Share"), "restore hint");
  assert.ok(read("app/www/index.html").includes("tap Export in More → Backup &amp; Restore"));
  assert.ok(!www.includes("goes straight to the developer"), "feedback opens the email app");
  const arc = read("cards/animal-room-cards.js");
  assert.ok(!arc.includes("Saved With The Tank") && arc.includes("· Saves With The Tank"), "Edit Tank: saves with the tank");

  // 4. Today: "1 Day Overdue" for a screen reader; the sort sheet confirms a re-pick
  const al = read("cards/applayout.js");
  assert.ok(al.includes('${r.late} ${r.late === 1 ? "Day" : "Days"} Overdue'), "1 Day / 2 Days");
  assert.ok(/if \(pref\.mode === k\) \{ card\._toast\(/.test(al), "re-picking the current sort shows its toast");
  console.log("test730 ok");
})().catch((e) => { console.error(e); process.exit(1); });
