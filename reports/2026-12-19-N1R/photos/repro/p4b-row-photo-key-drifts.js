// N1R copy: the page also has FishLogic loaded (shared.js, fishlogic.js, cards: the dashboard bundle order and the app).
// A livestock row from before row ids (no base.rid; every tank from an older build) gets its 📷 key from the card's
// _phRid fallback, which uses the card's nameKey (plurals taken off; emoji kept raw). The first time the row is touched
// (any Added / Count / Edit Tank save), fishlogic gives it base.rid from its own stableRid (plain lower case; emoji -> code
// points). The two differ, so the photo key changes and the photo disappears from the row (still stored, still in backups,
// but nothing shows it and nothing can delete it).
// Also: a row removed in Edit Tank leaves its photos stored with no way to see or delete them.
const { J, tick, rec, IMG, boot2 } = require("./h2.js");
(async () => {
  for (const name of ["Neon Tetras", "Cherry Shrimp", "🐟", "Otocinclus"]) {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name, count: 6 }] })] };
    const h = await boot2(lists);
    const PH = h.w.ARC.photos; PH.resize = async () => IMG(name);
    await h.open("Main 40");
    const key1 = h.R.querySelector('#ov .phbtn[data-photo^="row:ta:"]').dataset.photo;
    await h.card._phSave(key1, { type: "image/jpeg" }); await tick(60);
    const shown1 = !!h.R.querySelector(`#ov [data-thumb="${key1}"] img`);
    // touch the row once: log an Added of 1 (as the Log Something form does)
    const res = await h.card._script("fish_log", { tank: "ta", type: "added", what: name, count: 1 });
    await tick(150);
    const t = JSON.parse(h.st.lists.tanks[0].description);
    const key2 = h.R.querySelector('#ov .phbtn[data-photo^="row:ta:"]').dataset.photo;
    await tick(80);
    const shown2 = !!h.R.querySelector(`#ov [data-thumb="${key2}"] img`);
    console.log(J({ name, logged: res && res.ok, keyBefore: key1, baseRid: t.livestock[0].base && t.livestock[0].base.rid, keyAfter: key2, thumbBefore: shown1, thumbAfter: shown2, stillStoredUnderOldKey: (await PH.list(key1)).length }));
  }
  // removed row: photo stays stored, unreachable
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 4, base: { rid: "r-ta-guppy", n: 4, ids: [] } }, { name: "Molly", count: 2, base: { rid: "r-ta-molly", n: 2, ids: [] } }] })] };
    const h = await boot2(lists); h.w.ARC.photos.resize = async () => IMG("guppy");
    await h.card._phSave("row:ta:r-ta-guppy", { type: "image/jpeg" });
    const res = await h.card._script("fish_tank_update", { tank: "ta", changes: { livestock: [JSON.parse(h.st.lists.tanks[0].description).livestock[1]] } });
    await tick(120); await h.open("Main 40"); await tick(60);
    const keys = [...h.R.querySelectorAll("#ov [data-thumb]")].map((x) => x.dataset.thumb);
    const all = await h.w.ARC.photos.all();
    console.log(J({ removedRow: "Guppy", saved: res && res.ok, thumbsOnPopup: keys, photosStillStored: all.map((x) => x.key) }));
    // a new row with the old name gets a new id: the old photo doesn't come back to it
    await h.card._script("fish_log", { tank: "ta", type: "added", what: "Guppy", count: 3, as_new: true }); await tick(150);
    const t = JSON.parse(h.st.lists.tanks[0].description);
    console.log(J({ readded: t.livestock.map((x) => [x.name, x.base && x.base.rid]) }));
  }
})().catch((e) => { console.error(e); process.exit(1); });
