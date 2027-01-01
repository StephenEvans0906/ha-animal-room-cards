// Pro after a Free restore or import (Duet R13a #6, E16 #6, Dec 31 2026; test6903). Stephen, Jan 1 2027: when Pro turns
// on, the animals or colonies kept in Archived at the free limit come back BY THEMSELVES, in one save, with a toast naming
// the count and Undo (this replaced the "♻️ … Can Come Back Now" prompt and its Bring Back All card / toast button).
//  - Corkbark: Pro turns on (the test build's switch here) → "♻️ Corkbark Pro: Brought Back 3 Animals From Archived"; an
//    animal the keeper archived (Sold) stays archived; the Animals tab has no prompt card; Undo puts the three back.
//  - Leaflitter (Rule 0): a store build whose store check finds Pro after the start (bought, or an offline first start)
//    → "♻️ Leaflitter Pro: Brought Back 2 Colonies From Archived", once; a colony archived by hand stays.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal } = require("./breed-rig.js");
const iso = require("./iso-boot.js");
(async () => {
  const park = (n) => animal(n, { archived: true, archivedWhy: "limit", archivedOn: "2026-12-20" });
  const B = await boot(seed({ animals: [animal("Rex"), park("Taz"), park("Moss"), park("Jinx"), animal("Old Sold", { archived: true, archivedWhy: "sold", archivedOn: "2026-06-01" })], settings: {} }));
  const main = () => B.$("main").textContent.replace(/\s+/g, " ");
  await B.click('[data-act="tab"][data-t="animals"]');
  assert.ok(!B.$(".parkback") && B.R.model.archived.length === 4, "Free: nothing brought back");
  let saves = 0; const save0 = B.R.db.save.bind(B.R.db); B.R.db.save = (...x) => { saves++; return save0(...x); };
  B.R.db.settings.pro = true; B.R.render();
  for (let i = 0; i < 50 && B.R.model.archived.length > 1; i++) await sleep(20);
  assert.strictEqual(B.toast().replace(/\s+/g, " "), "♻️ Corkbark Pro: Brought Back 3 Animals From Archived");
  assert.strictEqual(B.$("#toastact") && B.$("#toastact").textContent.trim(), "Undo");
  assert.strictEqual(B.R.model.active.length, 4);
  assert.strictEqual(JSON.stringify(B.R.model.archived.map((a) => [a.name, a.archivedWhy])), JSON.stringify([["Old Sold", "sold"]]), "an animal the keeper archived stays archived");
  assert.ok(!B.$(".parkback") && !/Can Come Back Now/.test(main()), "no prompt card: " + main());
  assert.strictEqual(saves, 1, "all three in one save");
  await B.click("#toastact"); await sleep(60);
  assert.strictEqual(B.R.model.archived.length, 4, "Undo puts them back in Archived");
  // (Pro was already on: nothing happens again by itself; Bring Back All on Archived is still there for them)
  B.R.render(); await sleep(60);
  assert.strictEqual(B.R.model.archived.length, 4, "once: not again while Pro stays on");
  await B.click('[data-act="tab"][data-t="more"]'); await B.click('[data-act="more:archived"]');
  await B.click('main [data-act="bringall"]'); await sleep(60);
  assert.strictEqual(B.toast().replace(/^✅ /, ""), "Brought Back 3 Animals", "the manual Bring Back All for anything left");

  // ---- Leaflitter: the store finds Pro after the start ----
  let owned = false;
  const store = {
    async getProducts() { return { products: [] }; },
    async getPurchases() { if (!owned) throw new Error("offline"); return { purchases: [{ productIdentifier: "isopod_pro", purchaseState: "1", isAcknowledged: true, purchaseToken: "t" }] }; },
    async addListener() { return { remove() {} }; }, async acknowledgePurchase() { return {}; },
  };
  const L = await iso.boot({ test: false, proOnSale: true, store, build: { store: "play" }, freeColonies: 2 });
  await L.tick(100);
  const add = async (name, extra) => L.w.IsoApp.store.applyOps([{ op: "add", list: "tanks", summary: name, description: JSON.stringify({ id: name.toLowerCase(), species: name, ...extra }) }]);
  await add("Zebra", { archived: true, parked: "import" }); await add("Orange Cream", { archived: true, parked: "limit" }); await add("Dairy Cow", { archived: true });
  assert.strictEqual(L.w.IsoPro.active, false);
  owned = true;
  await L.w.IsoPro.billing().check(); await L.tick(3800);
  assert.strictEqual(L.w.IsoPro.active, true);
  assert.strictEqual(L.toast(), "♻️ Leaflitter Pro: Brought Back 2 Colonies From Archived", L.toast());
  assert.strictEqual(L.w.document.getElementById("toastact").textContent, "Undo");
  const by = (n) => L.bins().find((x) => x.name === n);
  assert.ok(!by("Zebra").d.archived && !by("Zebra").d.parked && !by("Orange Cream").d.archived && !by("Orange Cream").d.parked, JSON.stringify(L.bins()));
  assert.ok(by("Dairy Cow").d.archived, "a colony archived by hand stays archived");
  // (once: a later store answer does nothing more)
  await L.w.IsoPro.billing().check(); await L.tick(3800);
  assert.ok(!/Brought Back/.test(L.toast()) || L.toast() === "♻️ Leaflitter Pro: Brought Back 2 Colonies From Archived", L.toast());
  console.log("test6903 ok: once Pro is on, the animals and colonies kept in Archived at the free limit come back by themselves, with Undo");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
