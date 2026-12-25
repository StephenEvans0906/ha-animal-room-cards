// Corkbark Power Outage and the new data in backups (test2147): More → Power Outage shows what to do now, if it lasts,
// by the kinds of animals kept (no frog advice without frogs), and when it's back, all in °F; one tap notes the outage on
// every active animal (Undo). For Sale, the archive reason, shipping, imported and handed-over entries all come back from
// a backup file (Undo Restore puts the phone back), and a backup made before these features still restores.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, ANIMALS, animal, entry } = require("./breed-rig.js");
const N = (x) => JSON.parse(JSON.stringify(x)); // (values from the app's window: plain again for deepStrictEqual)
(async () => {
  const T = await boot(seed({ animals: ANIMALS().concat([animal("Kiwi", { species: "White's Tree Frog", group: "amphibian" })]), settings: { pro: true } }));
  const { $, click, toast, R } = T;
  await click('[data-act="tab"][data-t="more"]');
  assert.ok(/🔦Power OutageWhat to do when the heat goes off/.test($("main").textContent));
  await click('[data-act="more:outage"]');
  const t = $("main").textContent;
  assert.strictEqual($("#ptitle").textContent, "Power Outage");
  assert.ok(/Right Away/.test(t) && /If It Lasts Hours/.test(t) && /When It's Back/.test(t));
  assert.ok(/Snakes And Lizards/.test(t) && /Frogs And Salamanders/.test(t) && !/Turtles And Tortoises/.test(t), "only the kinds kept");
  assert.ok(/65°F/.test(t) && !/°C/.test(t));
  await click('[data-act="outagelog"]');
  assert.strictEqual(toast(), "✅ Outage Noted On 4 Animals");
  const notes = R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.type === "note");
  assert.deepStrictEqual(N(notes.map((d) => [d.note, d.date])), Array(4).fill(["Power Outage", "2026-12-24"]));
  assert.strictEqual($("#ptitle").textContent, "Power Outage", "stays on the page");
  await click("#toastact"); await sleep(30);
  assert.strictEqual(R.db.lists.log.length, 0, "Undo");
  // ---- the new fields round-trip through a backup
  const set = (id, ch) => { const it = R.db.lists.animals.find((x) => JSON.parse(x.description).id === id); it.description = JSON.stringify({ ...JSON.parse(it.description), ...ch }); };
  set("pumpkin", { forSale: { since: "2026-12-20", price: 250, note: "Eats F/T" } });
  set("rex", { archived: true, archivedWhy: "sold", archivedOn: "2026-12-21" });
  set("kiwi", { damName: "Old Girl", sireName: "Big Guy", source: "Hand-Over Records" });
  R.db.lists.log.push(entry("sale", { id: "app-s", type: "sale", date: "2026-12-21", animalId: "rex", price: 300, cat: "Animal", what: "Rex", ship: { date: "2026-12-21", carrier: "UPS", track: "1Z", arrived: "ok" } }));
  R.db.lists.log.push(entry("imp", { id: "app-i", type: "weight", date: "2026-12-01", animalId: "ruby", grams: 60, source: "import", importKey: "im-abc" }));
  await R.db.save(); R.refresh(); R.render();
  const backup = await R.db.exportBackup(new Date());
  // wipe the phone's version of those, then restore
  set("pumpkin", { forSale: null }); set("rex", { archived: false, archivedWhy: null }); R.db.lists.log = []; await R.db.save(); R.refresh();
  R.importText(backup); await sleep(20);
  assert.strictEqual($("#shtitle").textContent, "Restore This Backup?");
  await click('[data-act="save"]'); await sleep(60);
  assert.ok(/Restored 4 Animals And 2 Log Entries/.test(toast()), toast());
  const rec = (id) => JSON.parse(R.db.lists.animals.find((x) => JSON.parse(x.description).id === id).description);
  assert.deepStrictEqual(rec("pumpkin").forSale, { since: "2026-12-20", price: 250, note: "Eats F/T" });
  assert.deepStrictEqual([rec("rex").archivedWhy, rec("rex").archivedOn], ["sold", "2026-12-21"]);
  assert.deepStrictEqual([rec("kiwi").damName, rec("kiwi").sireName], ["Old Girl", "Big Guy"]);
  const logs = N(R.db.lists.log.map((x) => JSON.parse(x.description)));
  assert.deepStrictEqual(logs.find((d) => d.type === "sale").ship, { date: "2026-12-21", carrier: "UPS", track: "1Z", arrived: "ok" });
  assert.strictEqual(logs.find((d) => d.type === "weight").importKey, "im-abc");
  // the screens read them back
  await click('[data-act="tab"][data-t="animals"]');
  assert.ok(/🏷️ For Sale 1/.test($(".fchips").textContent));
  // Undo Restore: the phone as it was
  await click("#toastact"); await sleep(60);
  assert.strictEqual(R.db.lists.log.length, 0); assert.strictEqual(rec("pumpkin").forSale, null);
  // ---- a backup from before these features restores as before
  const old = JSON.parse(backup);
  old.lists.animals = old.lists.animals.map((it) => { const d = JSON.parse(it.description); ["forSale", "archivedWhy", "archivedOn", "damName", "sireName"].forEach((k) => delete d[k]); return { ...it, description: JSON.stringify(d) }; });
  old.lists.log = [];
  R.importText(JSON.stringify(old)); await sleep(20); await click('[data-act="save"]'); await sleep(60);
  assert.ok(/Restored 4 Animals And 0 Log Entries/.test(toast()), toast());
  await click('[data-act="tab"][data-t="animals"]');
  assert.ok(!$(".fchips") || !/For Sale/.test($(".fchips").textContent));
  console.log("test2147 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
