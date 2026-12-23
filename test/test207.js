// Reptile R7: photos (device-local). Animal banner + 📷 in the popup, tile thumbnail, photos on shed and weight
// entries, the viewer with tap-twice delete, keys by id (a rename keeps them), deleting an entry deletes its photos.
// IndexedDB isn't in jsdom: ARC.photos is replaced by an in-memory store with the same calls.
const assert = require("assert");
const R = require("./reptile-rig.js");
const IMG = "data:image/jpeg;base64,/9j/AAAA";
(async () => {
  const seed = R.SEED();
  seed["todo.reptile_log"].push({ uid: "sh1", summary: "2026-12-10 · Snakey · Shed · clean", description: { id: "sh1id", animalId: "gtp", type: "shed", date: "2026-12-10", quality: "clean", sortKey: Date.parse("2026-12-10T08:00:00-07:00") } });
  const h = R.make(seed);
  // the in-memory photo store
  const store = []; let nid = 1;
  const P = h.w.ARC.photos;
  Object.assign(P, {
    available: () => true, validData: (d) => typeof d === "string" && d.startsWith("data:image/"), rev: 0, MAX_PER_KEY: 12,
    list: async (k) => store.filter((x) => x.key === k).sort((a, b) => b.at - a.at),
    add: async (k, data) => { store.push({ id: nid++, key: k, data, at: Date.now() + nid }); },
    remove: async (id) => { const i = store.findIndex((x) => x.id === id); if (i >= 0) store.splice(i, 1); },
    removeMany: async (ids) => { ids.forEach((id) => { const i = store.findIndex((x) => x.id === id); if (i >= 0) store.splice(i, 1); }); return ids.length; },
    resize: async () => IMG,
  });
  await h.ready();
  await h.click("[data-open='a1']");
  assert.ok(h.q(".phbtn[data-photo='animal:gtp']"), "📷 Photo in the animal popup");
  assert.ok(h.q("[data-thumb='animal:gtp'].phbanner"), "banner place");
  // a photo saved for the animal shows as the banner and on the tile
  await h.card._phSave("animal:gtp", {}); await h.tick(30);
  assert.ok(/Photo Saved/.test(h.last()), h.last());
  assert.ok(h.q("[data-thumb='animal:gtp'].phbanner img"), "banner shows the photo");
  await h.click("#close"); await h.tick(30);
  assert.ok(h.q(".tile [data-thumb='animal:gtp'] img"), "tile thumbnail");
  // photos on shed and weight entries
  await h.click("[data-open='a1']");
  assert.ok(h.q(".phbtn[data-photo='entry:sh1id']"), "📷 on a shed");
  assert.ok(h.q(".phbtn[data-photo='entry:e2']"), "📷 on a weight");
  await h.card._phSave("entry:sh1id", {}); await h.card._phSave("entry:sh1id", {}); await h.tick(30);
  // the viewer: two photos, delete is tap twice
  await h.card._phOpen("entry:sh1id"); await h.tick();
  const pv = () => h.card.shadowRoot.getElementById("phv");
  assert.ok(pv() && /1 \/ 2/.test(pv().textContent), "viewer shows 1 / 2");
  pv().querySelector("[data-pv='del']").click(); await h.tick();
  assert.ok(/Tap Again To Delete/.test(pv().textContent));
  pv().querySelector("[data-pv='del']").click(); await h.tick(30);
  assert.strictEqual(store.filter((x) => x.key === "entry:sh1id").length, 1, "one deleted");
  assert.ok(/Photo Deleted/.test(h.last()));
  pv().querySelector("[data-pv='close']").click(); await h.tick();
  assert.ok(!pv(), "viewer closed");
  // a rename keeps the photos (keys use the animal's id)
  await h.click("#editbtn"); h.set("ed_name", "Snakey Sue"); await h.click("#edsave", 30);
  assert.ok(h.animal("Snakey Sue")); h.card._render(); await h.tick(30);
  assert.ok(h.q("[data-thumb='animal:gtp'].phbanner img"), "the banner is still there after the rename");
  // deleting the shed entry deletes its photos
  await h.click("[data-del='sh1']"); await h.click("[data-del='sh1']", 40);
  assert.strictEqual(store.filter((x) => x.key === "entry:sh1id").length, 0, "the entry's photos went with it");
  assert.ok(/Its Photo Deleted Too/.test(h.last()), h.last());
  console.log("test207 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
