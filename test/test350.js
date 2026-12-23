// Share Tank engine (cards/share-card.js, window.ARC.shareCard): content from a sample tank, layout sizes, every toggle,
// truncation of long names and huge stock lists ("+N More"), emoji / accents kept, user text XML-escaped in the SVG,
// and never a water value or a health verdict. Runs in Node with the engine's own text-width estimate.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const FX = require("./share-fixtures.js");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const window = {};
new Function("window", read("cards/share-card.js"))(window);
const SC = window.ARC.shareCard;
const texts = (list) => list.ops.filter((o) => o.k === "text").map((o) => o.s);
const all = (list) => texts(list).join(" | ");
const ALL_ON = { photo: true, size: true, age: true, style: true, stock: true, plants: true, gear: true, days: true, species: true, born: true, wcs: true };

// 1. layouts are the sizes the sites want; every sample fits every layout and theme, and nothing is drawn off the image
{
  assert.deepStrictEqual(Object.fromEntries(Object.entries(SC.LAYOUTS).map(([k, v]) => [k, [v.w, v.h]])), { square: [1080, 1080], story: [1080, 1920], wide: [1200, 630] }, "Square 1080², Story 1080×1920, Landscape 1200×630");
  assert.deepStrictEqual(Object.keys(SC.THEMES), ["deep", "light", "planted", "reef"], "four colour themes");
  assert.strictEqual(SC.THEMES.deep.bg, "#0F1E26"); assert.strictEqual(SC.THEMES.deep.accent, "#6FD3C5");
  for (const layout of Object.keys(SC.LAYOUTS)) for (const theme of Object.keys(SC.THEMES)) for (const name of ["planted", "shrimp", "huge", "bare"]) {
    const list = SC.build({ ...FX[name], photo: "data:image/png;base64,AAAA" }, { layout, theme, show: ALL_ON });
    const at = `${name} ${layout} ${theme}`;
    assert.strictEqual(list.w, SC.LAYOUTS[layout].w, at); assert.strictEqual(list.h, SC.LAYOUTS[layout].h, at);
    assert.ok(list.fits, `${at}: everything fits`);
    for (const o of list.ops.filter((x) => x.k === "text")) {
      const w = SC.approx(o.s, o.size, o.weight) + (o.ls || 0) * ([...o.s].length - 1);
      const left = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
      assert.ok(left >= 20 && left + w <= list.w - 20 + 2, `${at}: "${o.s}" inside the image (${Math.round(left)}..${Math.round(left + w)})`);
      assert.ok(o.y - o.size * 0.8 >= 0 && o.y <= list.h - 10, `${at}: "${o.s}" inside the image vertically (y ${o.y})`);
      assert.ok(o.size >= 13, `${at}: readable size ${o.size} for "${o.s}"`);
    }
  }
}

// 2. the sample tank's content: name big, size, dimensions, since, style, stock biggest first, totals, plants, stats
{
  const F = SC.facts(FX.planted, ALL_ON);
  assert.strictEqual(F.name, "The Jungle");
  assert.deepStrictEqual(F.kicker, ["Planted", "Freshwater"], "style words");
  assert.deepStrictEqual(F.sub, ["29 Gallons", "30 × 12 × 18 in", "Since November 2025"], "size, dimensions, since");
  assert.deepStrictEqual(F.stats.map((x) => `${x.v} ${x.l}`), ["412 Days Running", "5 Species", "14 Born Here", "52 Water Changes"], "fun stats");
  assert.deepStrictEqual(F.stock.items.map((x) => `${x.count} ${x.name}`), ["12 Neon Tetras", "8 Harlequin Rasboras", "6 Panda Corydoras", "3 Otocinclus", "2 Nerite Snails"], "biggest first, a row at 0 (Betta) left out, names in plural");
  assert.strictEqual(F.stock.total, "31 Animals", "total (snails make it Animals; Species is a stat)");
  assert.deepStrictEqual(F.plants, FX.planted.plants, "plants as chips");
  assert.deepStrictEqual(F.gear.map((g) => `${g.label}: ${g.name}`), ["Light: Chihiros WRGB II", "Filter: Fluval 307", ": Pressurized CO2"], "equipment highlights (no label that repeats the name)");
  assert.ok(!SC.facts({ name: "A", livestock: [{ name: "Axolotl", count: 1 }] }, ALL_ON).stats.some((x) => x.k === "species"), "1 species isn't a stat");
  const fishOnly = SC.facts({ ...FX.planted, livestock: FX.planted.livestock.filter((x) => !/Snail/.test(x.name)) }, { ...ALL_ON, species: false });
  assert.strictEqual(fishOnly.stock.total, "29 Fish", "all fish: \"29 Fish\" (Species Count off hides the species number everywhere)");
  assert.ok(!/Species/.test(JSON.stringify(fishOnly)), "Species Count off: no species anywhere");
  const svg = SC.svg(SC.build(FX.planted, { layout: "square", theme: "deep", show: ALL_ON }));
  for (const s of ["The Jungle", "29 Gallons", "Since November 2025", "412", "RUNNING", "Neon Tetras", "Java Fern", "Made With Siphon", "PLANTED", "31 ANIMALS"]) assert.ok(svg.includes(s), `square SVG shows ${s}`);
  // age wording: "Since <Month Year>" (Days Running off hides the number of days everywhere); started today; no start date
  assert.ok(SC.facts(FX.planted, { days: false }).sub.includes("Since November 2025") && !/412/.test(JSON.stringify(SC.facts(FX.planted, { days: false }))));
  assert.ok(SC.facts({ ...FX.planted, started: "2026-12-23" }, {}).sub.includes("Started Today"));
  assert.ok(!SC.facts({ ...FX.planted, started: "" }, {}).stats.some((x) => x.k === "days"), "no start date: no days stat");
  assert.ok(!SC.facts({ ...FX.planted, started: "2027-01-01" }, {}).stats.some((x) => x.k === "days"), "a future start: no days stat");
  // size: litres as typed, a size worked out from dimensions marked ≈, one gallon
  assert.strictEqual(SC.facts({ name: "A", volume: 110, volumeUnit: "L" }, {}).sub[0], "110 Liters");
  assert.strictEqual(SC.facts({ name: "A", calcVol: 19.94 }, {}).sub[0], "≈20 Gallons");
  assert.strictEqual(SC.facts({ name: "A", volume: 1 }, {}).sub[0], "1 Gallon");
  assert.strictEqual(SC.facts({ name: "A", volume: 2.5 }, {}).sub[0], "2.5 Gallons");
}

// 3. a shrimp colony: its estimate as the hero stat ("~340 Blue Dream Shrimp"), the total counts it
{
  const F = SC.facts(FX.shrimp, ALL_ON);
  assert.deepStrictEqual(F.stats[0], { k: "colony", v: "~340", l: "Blue Dream Shrimp" }, "colony estimate first");
  assert.deepStrictEqual(F.stock.items.map((x) => `${x.count} ${x.name}`), ["9 Ramshorn Snails"], "the colony isn't listed twice");
  assert.strictEqual(F.stock.total, "349 Animals");
  assert.ok(F.kicker.includes("Shrimp Tank"));
  const noEst = SC.facts({ ...FX.shrimp, est: null, line: "" }, ALL_ON);
  assert.deepStrictEqual(noEst.stats[0], { k: "colony", v: "120", l: "Blue Dream Shrimp" }, "no estimate: the counted number, no ~");
  // not-shrimp animals in a shrimp tank (the card's NOT_SHRIMP list): counted in the total, never as shrimp
  const mixed = SC.facts({ group: "Shrimp", name: "S", est: 80, livestock: [{ name: "Cherry", count: 50 }, { name: "Ramshorn", count: 20 }] }, ALL_ON);
  assert.strictEqual(mixed.stats[0].v, "~80"); assert.strictEqual(mixed.stock.total, "100 Animals", "80 shrimp + 20 ramshorns");
  const gup = SC.facts({ group: "Shrimp", name: "S", est: 80, livestock: [{ name: "Guppy", count: 5 }, { name: "Cherry Shrimp", count: 20 }] }, ALL_ON);
  assert.strictEqual(gup.stock.total, "85 Animals", "guppies counted, not called shrimp");
  const two = SC.facts({ ...FX.shrimp, line: "", livestock: [{ name: "Blue Dream", count: 50 }, { name: "Orange Sakura", count: 30 }] }, ALL_ON);
  assert.strictEqual(two.stats[0].l, "Shrimp", "two kinds: just Shrimp");
  assert.strictEqual(two.stock.items.length, 2, "two kinds are both listed");
}

// 4. every toggle takes its part off the image
{
  const base = { layout: "square", theme: "deep" };
  // (with everything on, a square drops Equipment before the photo gets too small: it is checked with Plants off)
  const roomy = (k) => (k === "gear" ? { ...ALL_ON, plants: false } : ALL_ON);
  const onOf = (k) => all(SC.build(FX.planted, { ...base, show: roomy(k) }));
  const off = (k) => all(SC.build(FX.planted, { ...base, show: { ...roomy(k), [k]: false } }));
  const gone = { size: ["29 Gallons", "30 × 12 × 18 in"], age: ["Since November 2025"], style: ["PLANTED"], stock: ["Neon Tetras", "LIVESTOCK", "31 ANIMALS"], plants: ["Java Fern", "PLANTS"], gear: ["Fluval 307", "EQUIPMENT"], days: ["RUNNING"], species: ["SPECIES"], born: ["BORN"], wcs: ["CHANGES"] };
  for (const [k, words] of Object.entries(gone)) for (const w of words) { assert.ok(onOf(k).includes(w), `on: ${w}`); assert.ok(!off(k).includes(w), `${k} off: no ${w}`); }
  assert.ok(!all(SC.build(FX.planted, { ...base, mark: false })).includes("Made With Siphon"), "mark off");
  // photo: the photo when there is one and it's on, else the drawn scene with the group's icon
  const withP = SC.build({ ...FX.planted, photo: "data:image/jpeg;base64,AAAA" }, { ...base, show: ALL_ON });
  assert.ok(withP.ops.some((o) => o.k === "image"), "photo drawn");
  const noP = SC.build({ ...FX.planted, photo: "data:image/jpeg;base64,AAAA" }, { ...base, show: { ...ALL_ON, photo: false } });
  assert.ok(!noP.ops.some((o) => o.k === "image") && noP.ops.some((o) => o.k === "poly"), "photo off: the drawn scene");
  assert.ok(!SC.build({ ...FX.planted, photo: "javascript:alert(1)" }, base).ops.some((o) => o.k === "image"), "only data:image photos");
  assert.strictEqual(SC.facts(FX.shrimp, {}).icon, "shrimp"); assert.strictEqual(SC.facts(FX.planted, {}).icon, "fish");
  assert.strictEqual(SC.facts({ name: "A", group: "Amphibian", livestock: [{ name: "Axolotl", count: 1 }] }, {}).icon, "frog");
  assert.strictEqual(SC.facts({ name: "A", group: "Other", plants: ["Java Fern"] }, {}).icon, "leaf");
  // nothing to show still makes a designed card: name, scene, mark
  const bare = SC.build(FX.bare, base);
  assert.deepStrictEqual(texts(bare), ["Q", "Made With Siphon"], "a bare tank: its name and the mark");
}

// 5. long names and huge lists: auto-fit, cut with "…", "+N More"
{
  for (const layout of Object.keys(SC.LAYOUTS)) {
    const list = SC.build(FX.huge, { layout, theme: "deep", show: ALL_ON }), t = texts(list);
    assert.ok(t.some((s) => /^\+\d+ More$/.test(s)), `${layout}: the stock list ends "+N More"`);
    const title = list.ops.filter((o) => o.k === "text" && o.weight === 800 && o.color === SC.THEMES.deep.text);
    assert.ok(title.length >= 1 && title.length <= 3 && title[title.length - 1].s.endsWith("…"), `${layout}: the long name is cut with …`);
    const lastWords = title[title.length - 1].s.slice(0, -1).split(" "), nameWords = FX.huge.name.split(" ");
    assert.ok(nameWords.includes(lastWords[lastWords.length - 1]), `${layout}: cut at a whole word ("${title[title.length - 1].s}")`);
    assert.ok(t.join(" ").includes("Señor Peña"), `${layout}: accents kept`);
    // every stock item shown + the More count = all of them
    const more = t.map((s) => /^\+(\d+) More$/.exec(s)).filter(Boolean).map((m) => +m[1]);
    const y0 = list.ops.find((o) => o.s === "LIVESTOCK").y, y1 = list.ops.find((o) => /^\+\d+ More$/.test(o.s || "")).y;
    const shownStock = list.ops.filter((o) => o.k === "text" && o.weight === 800 && /^\d[\d,]*$/.test(o.s) && o.y > y0 && o.y <= y1 + 1).length;
    assert.ok(more.length >= 1 && shownStock + more[0] === FX.huge.livestock.length, `${layout}: shown ${shownStock} + ${more[0]} more = ${FX.huge.livestock.length}`);
  }
  const emoji = SC.build({ ...FX.planted, name: "Nemo's Reef 🐠✨" }, { layout: "square", theme: "reef" });
  assert.ok(texts(emoji).includes("Nemo's Reef 🐠✨"), "emoji kept whole");
  const one = SC.build({ ...FX.planted, name: "Supercalifragilisticexpialidociousaquariumnameforthewholeworld" }, { layout: "wide", theme: "deep" });
  assert.ok(texts(one).some((s) => s.endsWith("…")), "one endless word is cut");
  assert.strictEqual(SC.build({ ...FX.planted, name: "   " }, { layout: "square" }).facts.name, "My Tank", "a blank name");
}

// 6. user text is text: XML-escaped in the SVG, never markup
{
  const evil = { ...FX.planted, name: `<script>alert(1)</script> & "Tank" 'x'`, livestock: [{ name: "<img src=x onerror=alert(1)>", count: 3 }], plants: ["</text><svg onload=alert(1)>"] };
  const svg = SC.svg(SC.build(evil, { layout: "square", theme: "deep", show: ALL_ON }));
  assert.ok(!/<script|<img|<svg onload|onerror=alert\(1\)>/.test(svg.replace(/^<svg xmlns[^>]*>/, "")), "no injected markup");
  assert.ok(svg.includes("&lt;script&gt;") && svg.includes("&amp;") && svg.includes("&quot;Tank&quot;"), "escaped as text");
  assert.ok(!/[\u0000-\u0008]/.test(SC.facts({ name: "A\u0000B\u0007" }, {}).name), "control characters dropped");
}

// 7. never a water value or a verdict, whatever the data carries
{
  const wet = { ...FX.planted, waterParams: [{ k: "no3", lo: 0, hi: 20 }], p_no3: 40, p_ph: 6.8, latest: { no3: { v: 40 } }, outRange: [{ v: 40 }], health: { text: "Basically Gone" }, statusText: "WC Overdue 9d", note: "Nitrate Steady" };
  for (const layout of Object.keys(SC.LAYOUTS)) {
    const svg = SC.svg(SC.build(wet, { layout, theme: "deep", show: ALL_ON }));
    for (const bad of [/ppm/i, /\bpH\b/, /nitrate|nitrite|ammonia|\bNO3\b|\bKH\b|\bGH\b|\bTDS\b/i, /steady|healthy|overdue|basically gone|stalled|thriving|target/i, /°F|°C/]) assert.ok(!bad.test(svg), `${layout}: no ${bad}`);
  }
  assert.ok(!/water|test|param/i.test(Object.keys(SC.facts(wet, ALL_ON)).join(" ")), "facts carry no water fields");
}

// 8. plurals on the image only; names that don't take an s stay as typed
{
  const p = (n) => SC.plural(n, 5);
  assert.deepStrictEqual(["Neon Tetra", "Kuhli Loach", "Molly", "Guppy", "Cherry Shrimp", "Otocinclus", "Pencilfish", "Panda Corydoras", "Apistogramma Agassizii", "Bichir (Fettuccine)", "CRS", "Café Cory", "Danio", "Amano Shrimp", "Koi"].map(p),
    ["Neon Tetras", "Kuhli Loaches", "Mollies", "Guppies", "Cherry Shrimp", "Otocinclus", "Pencilfish", "Panda Corydoras", "Apistogramma Agassizii", "Bichir (Fettuccine)", "CRS", "Café Cories", "Danios", "Amano Shrimp", "Koi"]);
  assert.strictEqual(SC.plural("Neon Tetra", 1), "Neon Tetra", "one stays singular");
}

// 9. the SVG is well formed and the same ops a canvas draws
{
  const list = SC.build({ ...FX.shrimp, photo: null }, { layout: "story", theme: "planted", show: ALL_ON });
  const svg = SC.svg(list);
  assert.ok(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1080" height="1920"/.test(svg));
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(svg, { contentType: "image/svg+xml" }).window.document;
  assert.ok(!doc.querySelector("parsererror"), "SVG parses");
  assert.strictEqual(doc.querySelectorAll("text").length, list.ops.filter((o) => o.k === "text").length, "one <text> per text op");
}
// 10. the user's photo is never cropped: drawn whole (source rect = the whole image) at its own shape, in every layout,
// for a wide tank shot, a 4:3, a square and a portrait photo; nothing is drawn over it; leftover space is a blurred copy
{
  const calls = [];
  const fakeCtx = () => new Proxy({ drawImage: (...a) => calls.push({ a, filter: fakeCtx.filter }), restore: () => { fakeCtx.filter = "none"; }, filter: "none", measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (t, k) => (k in t ? t[k] : typeof k === "string" && /^(save|restore|beginPath|rect|clip|fill|stroke|moveTo|lineTo|arc|arcTo|ellipse|closePath|translate|scale|fillText|setTransform|clearRect)$/.test(k) ? () => {} : t[k]), set: (t, k, v) => { if (k === "filter") fakeCtx.filter = v; t[k] = v; return true; } });
  global.Path2D = class {};
  for (const [label, iw, ih] of [["wide tank shot", 1958, 768], ["4:3", 1600, 1200], ["square", 1000, 1000], ["portrait", 900, 1600], ["very tall", 600, 1800]]) for (const layout of Object.keys(SC.LAYOUTS)) for (const theme of ["deep", "light"]) {
    const at = `${label} ${layout} ${theme}`;
    const list = SC.build({ ...FX.planted, photo: "data:image/jpeg;base64,AAAA", photoW: iw, photoH: ih }, { layout, theme, show: ALL_ON });
    assert.ok(list.fits, `${at}: fits`);
    calls.length = 0; fakeCtx.filter = "none";
    SC.draw(fakeCtx(), list, { photo: { width: iw, height: ih } });
    const whole = calls.filter((c) => !/blur/.test(c.filter || ""));
    assert.strictEqual(whole.length, 1, `${at}: the photo drawn once`);
    const [, sx, sy, sw, sh, dx, dy, dw, dh] = whole[0].a;
    assert.deepStrictEqual([sx, sy, sw, sh], [0, 0, iw, ih], `${at}: the whole image (no crop)`);
    assert.ok(Math.abs(dw / dh - iw / ih) < 0.02 * (iw / ih), `${at}: its own shape (${dw}x${dh} for ${iw}x${ih})`);
    assert.ok(dx >= 0 && dy >= 0 && dx + dw <= list.w + 0.5 && dy + dh <= list.h + 0.5, `${at}: all of it on the image`);
    assert.ok(dw * dh >= list.w * list.h * 0.1 || dh >= list.h * 0.45, `${at}: a big photo (${Math.round(dw)}x${Math.round(dh)})`);
    // nothing drawn over the photo: no text and no fade inside its rectangle
    const over = list.ops.slice(list.ops.findIndex((o) => o.k === "image" && o.fit === "whole") + 1).filter((o) => o.y != null && o.x != null && o.w !== list.w && !(o.x >= dx + dw || o.x + (o.w || 1) <= dx || (o.k === "text" ? o.y - o.size : o.y) >= dy + dh || (o.k === "text" ? o.y : o.y + o.h) <= dy));
    assert.deepStrictEqual(over.map((o) => o.s || o.k), [], `${at}: nothing over the photo`);
    // the space around it: the blurred copy (only when it doesn't fill the hero)
    const blur = calls.filter((c) => /blur/.test(c.filter || ""));
    const heroFull = layout === "wide" ? Math.abs(dh - list.h) < 1 : Math.abs(dw - list.w) < 1;
    assert.ok(heroFull || blur.length === 1, `${at}: leftover space filled with the blurred copy`);
  }
  // the SVG shows the photo whole too
  const svg = SC.svg(SC.build({ ...FX.planted, photo: "data:image/jpeg;base64,AAAA", photoW: 900, photoH: 1600 }, { layout: "square" }));
  assert.ok(/<image data-fit="whole"[^>]*preserveAspectRatio="xMidYMid meet"/.test(svg) && /<image data-fit="cover"[^>]*filter="url\(#f\d+\)"/.test(svg), "SVG: the whole photo over a blurred copy");
}
console.log("test350 ok");
