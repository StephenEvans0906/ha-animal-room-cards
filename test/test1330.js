// test1330: Photo Timeline, the pure parts and the photo store (cards/phototimeline.js, cards/shared.js ARC.photos):
// ages and "apart" texts, newest-first order, Before & After picks, the share image's layout (both photos whole: the
// source rectangle is the whole image, fitted inside its slot), and the store: the app keeps every photo (keepAll, no
// 12-a-key drop) while the dashboard keeps its 12 limit, a new photo is the cover again, Set As Cover / captions, and
// restore carries captions and the cover.
const assert = require("assert");
const { photosWindow, photo, tick, read } = require("./photo-rig.js");

(async () => {
  const { w, P } = photosWindow();
  // ---- pure parts ----
  w.eval(read("cards/phototimeline.js"));
  const T = w.ARC.photoTL;
  const at = (s) => new w.Date(`${s}T12:00:00`).getTime();
  assert.strictEqual(T.ageText("2025-09-10", at("2026-12-24"), "Tank Age"), "Tank Age 1 Yr 3 Mo");
  assert.strictEqual(T.ageText("2026-12-01", at("2026-12-13"), "Tank Age"), "Tank Age 12 Days");
  assert.strictEqual(T.ageText("2026-12-12", at("2026-12-13"), "Age"), "Age 1 Day");
  assert.strictEqual(T.ageText("2026-01-31", at("2026-03-01"), "Colony Age"), "Colony Age 1 Mo");
  assert.strictEqual(T.ageText("2024-12-24", at("2026-12-24"), "Tank Age"), "Tank Age 2 Yr");
  assert.strictEqual(T.ageText("2026-12-30", at("2026-12-24"), "Tank Age"), "", "a photo from before the tank started has no age");
  assert.strictEqual(T.ageText("", at("2026-12-24")), "", "no start, no age");
  assert.strictEqual(T.apartText(at("2026-03-01"), at("2026-07-15")), "4 Months Apart");
  assert.strictEqual(T.apartText(at("2026-07-15"), at("2026-03-01")), "4 Months Apart", "either order");
  assert.strictEqual(T.apartText(at("2026-12-01"), at("2026-12-13")), "12 Days Apart");
  assert.strictEqual(T.apartText(at("2026-12-12"), at("2026-12-13")), "1 Day Apart");
  assert.strictEqual(T.apartText(at("2025-01-10"), at("2026-03-12")), "1 Yr 2 Mo Apart");
  assert.strictEqual(T.apartText(at("2026-02-01"), at("2026-03-01")), "1 Month Apart");
  assert.strictEqual(T.apartText(at("2026-12-13"), at("2026-12-13") + 3600e3), "Same Day");
  assert.strictEqual(T.fmtDate(at("2026-03-04")), "Mar 4, 2026");
  assert.deepStrictEqual(T.order([{ id: 1, at: 5 }, { id: 3, at: 9 }, { id: 2, at: 9 }]).map((x) => x.id), [3, 2, 1], "newest first, ties by id");
  // picks: two at most, a third replaces the oldest pick, a picked one taps off
  let sel = T.pick([], 4); sel = T.pick(sel, 7); assert.deepStrictEqual(sel, [4, 7]);
  sel = T.pick(sel, 9); assert.deepStrictEqual(sel, [7, 9], "a third pick replaces the older pick");
  sel = T.pick(sel, 7); assert.deepStrictEqual(sel, [9], "tapping a picked photo takes it off");
  const pr = T.pair([{ id: 9, at: 50 }, { id: 2, at: 10 }], [9, 2]);
  assert.deepStrictEqual(pr.map((x) => x.id), [2, 9], "before is the older photo whatever the tap order");
  assert.strictEqual(T.pair([{ id: 9, at: 50 }], [9]), null, "one pick is no pair");
  // the share image: both photos whole (whole source rect), aspect kept, inside their slot; no verdict words
  for (const [aw, ah, bw, bh] of [[1280, 960, 720, 1280], [100, 1000, 3000, 200], [800, 800, 800, 800], [1600, 900, 1280, 720]]) {
    const L = T.layout({ name: "Black Rose", sub: "Before & After · 40 gal", brand: "Siphon", apart: "4 Months Apart", a: { w: aw, h: ah, date: "Mar 1, 2026", age: "Tank Age 11 Mo" }, b: { w: bw, h: bh, date: "Jul 15, 2026", age: "Tank Age 1 Yr 3 Mo" } });
    const slots = L.items.filter((x) => x.t === "rect" && x.r === 28);
    const imgs = L.items.filter((x) => x.t === "img" && !x.blur);
    assert.strictEqual(imgs.length, 2, "two photos");
    imgs.forEach((im, i) => {
      const [iw, ih] = i ? [bw, bh] : [aw, ah], s = slots[i];
      assert.deepStrictEqual([im.sx, im.sy, im.sw, im.sh], [0, 0, iw, ih], "the whole photo, never cropped");
      assert.ok(Math.abs(im.w / im.h - iw / ih) < 1e-6, "its own shape");
      assert.ok(im.x >= s.x - 1e-6 && im.y >= s.y - 1e-6 && im.x + im.w <= s.x + s.w + 1e-6 && im.y + im.h <= s.y + s.h + 1e-6, "inside its slot (letterboxed)");
      assert.ok(Math.abs(im.w - s.w) < 1e-6 || Math.abs(im.h - s.h) < 1e-6, "as big as the slot allows");
    });
    const words = L.items.filter((x) => x.t === "text").map((x) => x.s).join(" | ");
    for (const s of ["Black Rose", "Before", "After", "Mar 1, 2026", "Jul 15, 2026", "Tank Age 1 Yr 3 Mo", "4 Months Apart", "Made With Siphon"]) assert.ok(words.includes(s), `${s} on the image`);
    assert.ok(!/healthy|good water|out of range|ammonia|nitrate|\bph\b|ppm/i.test(words), "no water values or verdicts");
  }
  console.log("test1330 part 1 ok (pure parts)");

  // ---- the store ----
  const k = P.tankKey("t1");
  // the dashboard (no timeline): 12 a key, a 13th with dropOldest drops the oldest, as before
  const { P: D } = photosWindow();
  assert.ok(!D.keepAll, "the dashboard doesn't keep everything");
  for (let i = 0; i < 12; i++) { await D.add(k, photo(i + 1)); await tick(2); }
  await D.add(k, photo(40), { dropOldest: true });
  assert.strictEqual((await D.list(k)).length, 12, "dashboard: still 12 at most");
  // the app (timeline loaded): every photo is kept
  assert.strictEqual(P.keepAll, true, "loading the timeline keeps every photo");
  for (let i = 0; i < 14; i++) { await P.add(k, photo(i + 1), { dropOldest: true }); await tick(2); }
  let l = await P.list(k);
  assert.strictEqual(l.length, 14, "no photo dropped past 12");
  assert.strictEqual(P.cover(l).id, l[0].id, "no pick: the newest is the cover");
  // Set As Cover, caption
  const old = l[5];
  const r = await P.setMeta(old.id, { cover: true, cap: "  First   week\n<b>planted</b>  " });
  assert.strictEqual(r.cap, "First week <b>planted</b>", "caption kept as one trimmed line (escaped where drawn)");
  l = await P.list(k);
  assert.strictEqual(P.cover(l).id, old.id, "the picked photo is the cover");
  assert.strictEqual(l.filter((x) => x.cover).length, 1, "one cover a key");
  await P.setMeta(l[2].id, { cover: true });
  l = await P.list(k);
  assert.deepStrictEqual(l.filter((x) => x.cover).map((x) => x.id), [l[2].id], "a new cover takes the flag");
  assert.strictEqual(P.cleanCap("x".repeat(300)).length, P.CAP_LEN, "captions are cut at CAP_LEN");
  await P.setMeta(old.id, { cap: "" });
  assert.ok(!(await P.get(old.id)).cap, "an empty caption removes it");
  // a new photo is the cover again (the old pick stays in the timeline)
  await P.add(k, photo(77));
  l = await P.list(k);
  assert.strictEqual(l.length, 15, "the old photos stay");
  assert.strictEqual(l.filter((x) => x.cover).length, 0, "the pick gives way to the new photo");
  assert.strictEqual(P.cover(l).data, photo(77), "the new photo is the cover");
  // out(): what a backup keeps
  await P.setMeta(l[3].id, { cover: true, cap: "Scape Day" });
  const out = (await P.all()).map(P.out);
  const withCap = out.find((x) => x.cap === "Scape Day");
  assert.ok(withCap && withCap.cover === true && withCap.key === k && typeof withCap.data === "string", "a backup keeps caption and cover");
  assert.ok(out.filter((x) => !x.cap).every((x) => !("cap" in x) && !("cover" in x)), "and nothing extra on the others (old format otherwise)");
  // restore into an empty device: captions and the cover come back
  const { P: N } = photosWindow(); N.keepAll = true;
  assert.strictEqual(await N.restore(out), 15);
  const nl = await N.list(k);
  assert.strictEqual(nl.length, 15);
  assert.strictEqual(N.cover(nl).cap, "Scape Day", "the cover and its caption come back");
  // an old backup (no cap / cover) restores as before
  const { P: O } = photosWindow();
  assert.strictEqual(await O.restore([{ key: k, at: 5, data: photo(1) }, { key: k, at: 9, data: photo(2) }]), 2);
  assert.strictEqual(O.cover(await O.list(k)).at, 9, "old backup: the newest is the cover");
  // a restored cover never takes over a device's own pick
  await O.setMeta((await O.list(k))[1].id, { cover: true });
  await O.restore([{ key: k, at: 20, data: photo(3), cover: true }]);
  const ol = await O.list(k);
  assert.strictEqual(ol.filter((x) => x.cover).length, 1, "still one cover");
  assert.strictEqual(O.cover(ol).at, 5, "the device's own pick stays");
  console.log("test1330 part 2 ok (store)");
  console.log("test1330 ok");
})().catch((e) => { console.error(e); process.exit(1); });
