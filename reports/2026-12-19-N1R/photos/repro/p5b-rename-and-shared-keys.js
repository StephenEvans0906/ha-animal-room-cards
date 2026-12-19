// N1R copy: the page also has FishLogic loaded (shared.js, fishlogic.js, cards: the dashboard bundle order and the app).
// Row photos and renames (fish_tank_update with renamedFrom, as Edit Tank sends):
// - a row with base.rid: the photo follows the rename (expected)
// - a row from before row ids (no base): the photo key is name-based until the row gets an id
// Also: two emoji-only rows on one tank share the same fallback key "row:<tank>:r-<tank>-", so one row's photo shows on the other.
// Also: a tank rename keeps tank photos; a plant rename keeps plant photos (keyed by ids).
const { J, tick, rec, IMG, boot2 } = require("./h2.js");
(async () => {
  for (const withBase of [true, false]) {
    const row = withBase ? { name: "Neon", count: 7, base: { rid: "r-ta-neon", n: 7, ids: [] } } : { name: "Neon", count: 7 };
    const h = await boot2({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [row] })] });
    h.w.ARC.photos.resize = async () => IMG("neon");
    await h.open("Main 40");
    const k1 = h.R.querySelector('#ov .phbtn[data-photo^="row:ta:"]').dataset.photo;
    await h.card._phSave(k1, { type: "image/jpeg" }); await tick(60);
    const ls = JSON.parse(h.st.lists.tanks[0].description).livestock.map((r) => ({ ...r, name: "Neon Prime", renamedFrom: "Neon" }));
    const res = await h.card._script("fish_tank_update", { tank: "ta", changes: { livestock: ls, name: "Main 40 Renamed" } }); await tick(150);
    const k2 = h.R.querySelector('#ov .phbtn[data-photo^="row:ta:"]').dataset.photo; await tick(80);
    console.log(J({ rowHadBase: withBase, saved: res && res.ok, keyBefore: k1, keyAfter: k2, rowThumbAfterRename: !!h.R.querySelector(`#ov [data-thumb="${k2}"] img`) }));
  }
  {
    const h = await boot2({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "🐟", count: 3 }, { name: "🦐", count: 9 }] })] });
    h.w.ARC.photos.resize = async () => IMG("fish");
    await h.open("Main 40");
    const btns = [...h.R.querySelectorAll('#ov .phbtn[data-photo^="row:ta:"]')].map((b) => b.dataset.photo);
    await h.card._phSave(btns[0], { type: "image/jpeg" }); await tick(80);
    const thumbs = [...h.R.querySelectorAll('#ov [data-thumb^="row:ta:"]')].map((x) => !!x.querySelector("img"));
    console.log(J({ emojiRowKeys: btns, rowsShowingThePhotoOfRow1: thumbs }));
  }
})().catch((e) => { console.error(e); process.exit(1); });
