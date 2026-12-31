// Pro after a Free restore or import (Duet R13a #6, E16 #6, Dec 31 2026; test6903): the animals or colonies kept in
// Archived at the free limit are named once Pro is on, so the keeper finds Bring Back All without hunting for it.
//  - Corkbark: with Pro, the Animals tab shows "♻️ 3 Animals Kept In Archived Animals At The Free Limit Can Come Back
//    Now" and Bring Back All 3 (on Free, nothing); one tap brings them back and the card goes.
//  - Leaflitter (Rule 0): a store build whose store check finds Pro after the start (bought, or an offline first start)
//    says "♻️ 2 Colonies Kept In Archived At The Free Limit Can Come Back Now" with Bring Back All, once.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const { seed, animal } = require("./breed-rig.js");
const iso = require("./iso-boot.js");
(async () => {
  const park = (n) => animal(n, { archived: true, archivedWhy: "limit", archivedOn: "2026-12-20" });
  const B = await boot(seed({ animals: [animal("Rex"), park("Taz"), park("Moss"), park("Jinx")], settings: {} }));
  const main = () => B.$("main").textContent.replace(/\s+/g, " ");
  await B.click('[data-act="tab"][data-t="animals"]');
  assert.ok(!B.$(".parkback"), "Free: nothing");
  B.R.db.settings.pro = true; B.R.render();
  assert.ok(/♻️ 3 Animals Kept In Archived Animals At The Free Limit Can Come Back Now With Corkbark Pro\./.test(main()), main());
  await B.click('.parkback [data-act="bringall"]'); await sleep(60);
  assert.strictEqual(B.toast().replace(/^✅ /, ""), "Brought Back 3 Animals");
  assert.ok(!B.$(".parkback"), "gone once they are back");
  assert.strictEqual(B.R.model.active.length, 4);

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
  await add("Zebra", { archived: true, parked: "import" }); await add("Orange Cream", { archived: true, parked: "import" });
  assert.strictEqual(L.w.IsoPro.active, false);
  owned = true;
  await L.w.IsoPro.billing().check(); await L.tick(3800);
  assert.strictEqual(L.w.IsoPro.active, true);
  assert.strictEqual(L.toast(), "♻️ 2 Colonies Kept In Archived At The Free Limit Can Come Back Now", L.toast());
  assert.strictEqual(L.w.document.getElementById("toastact").textContent, "Bring Back All");
  L.w.document.getElementById("toastact").click(); await L.tick(200);
  assert.ok(L.bins().every((x) => !x.d.archived && !x.d.parked), JSON.stringify(L.bins()));
  // (once: a later store answer says nothing more)
  await L.w.IsoPro.billing().check(); await L.tick(3800);
  assert.ok(!/Can Come Back/.test(L.toast()), L.toast());
  console.log("test6903 ok: once Pro is on, the animals and colonies kept in Archived at the free limit are named with Bring Back All");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
