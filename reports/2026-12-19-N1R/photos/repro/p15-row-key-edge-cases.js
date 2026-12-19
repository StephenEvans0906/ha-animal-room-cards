// N1R: row photo keys for rows from before row ids, first touched in other ways: an Edit Tank save that changes the
// number, a row whose plain id is already gone (-2), and two rows whose names give the same plain id.
const { J, tick, rec, IMG2, boot2 } = require("./h2.js");
const keysOn = (h) => [...h.R.querySelectorAll('#ov .phbtn[data-photo^="row:ta:"]')].map((b) => b.dataset.photo);
const shown = (h, k) => !!h.R.querySelector(`#ov [data-thumb="${k}"] img`);
(async () => {
  const run = async (label, tank, touch) => {
    const h = await boot2({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, ...tank })] });
    await h.open("Main 40");
    const k1 = keysOn(h); for (const k of [...new Set(k1)]) { h.w.ARC.photos.resize = async () => IMG2(k); await h.card._phSave(k, { type: "image/jpeg" }); } await tick(80); const shownBefore = k1.map((k) => shown(h, k));
    const r = await touch(h); await tick(150);
    const t = JSON.parse(h.st.lists.tanks[0].description);
    await tick(60); const k2 = keysOn(h); await tick(100);
    console.log(label, J({ ok: r && r.ok, keysBefore: k1, shownBefore, rids: t.livestock.map((x) => x.base && x.base.rid), keysAfter: k2, shownAfter: k2.map((k) => shown(h, k)), samePhotoOnBothRows: k1.length === 2 && k1[0] === k1[1] }));
  };
  await run("Edit Tank number change:", { livestock: [{ name: "Neon Tetras", count: 6 }, { name: "🐟", count: 2 }] },
    (h) => h.card._script("fish_tank_update", { tank: "ta", changes: { livestock: [{ name: "Neon Tetras", count: 9 }, { name: "🐟", count: 3 }] } }));
  await run("plain id already gone:", { gone: ["r-ta-neon"], livestock: [{ name: "Neon", count: 6 }] },
    (h) => h.card._script("fish_log", { tank: "ta", type: "added", what: "Neon", count: 1 }));
  await run("two names, one plain id (second touched first):", { livestock: [{ name: "Neon Tetra", count: 6 }, { name: "Neon-Tetra", count: 2 }] },
    (h) => h.card._script("fish_log", { tank: "ta", type: "added", what: "Neon-Tetra", count: 1 }));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
