// test1339: Corkbark's Before & After (rapp.js + ReptileStore.PT): needs 2+ photos; opens on the oldest and the newest;
// picking puts the older one first ("Before"); both shown whole with their dates, ages and "X Months Apart"; Share draws
// a 1080 × 1350 PNG with both photos whole (source rects = the whole image, letterboxed inside their boxes on a dark
// fill), the name, species, dates, "X Months Apart" and "Made With Corkbark" (no health or verdict words), and shares
// or saves it with a toast either way.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const S = require("../apps/reptile/www/rstore.js"), PT = S.PT;
const IMG = (c) => `data:image/jpeg;base64,${c}AAAA`;
const NOW = Date.parse("2026-12-24T15:00:00");
const near = (a, b) => Math.abs(a - b) < 1e-6;
(async () => {
  // ---- the pure parts: pick, apart, layout ----
  const list = [{ at: 30 }, { at: 10 }, { at: 20 }];
  assert.deepStrictEqual(PT.defaultPair(list), [10, 30], "oldest and newest");
  assert.strictEqual(PT.defaultPair([{ at: 1 }]), null, "needs two");
  assert.deepStrictEqual(PT.pair(list, 30, 20).map((e) => e.at), [20, 30], "older first");
  assert.strictEqual(PT.pair(list, 20, 20), null, "not the same photo twice");
  assert.strictEqual(PT.pair(list, 20, 99), null);
  for (const [a, b] of [[[1600, 1200], [900, 1600]], [[1200, 1600], [1600, 400]], [[500, 500], [1, 2000]]]) {
    const L = PT.shareLayout([{ w: a[0], h: a[1] }, { w: b[0], h: b[1] }], { name: "Noodle", species: "Ball Python", dates: ["Mar 4, 2026", "Nov 20, 2026"], ages: ["Owned 6 Months", ""], apart: "8 Months Apart", brand: "Corkbark" });
    assert.strictEqual(L.w, 1080); assert.strictEqual(L.h, 1350);
    assert.deepStrictEqual(L.ops[0], { op: "fill", x: 0, y: 0, w: 1080, h: 1350, color: "#06140a" }, "a dark fill first");
    const ims = L.ops.filter((o) => o.op === "image");
    assert.strictEqual(ims.length, 2);
    ims.forEach((o, i) => {
      const [w, h] = i ? b : a, box = L.boxes[i];
      assert.deepStrictEqual([o.sx, o.sy, o.sw, o.sh], [0, 0, w, h], "the whole image is the source (never cropped)");
      assert.ok(near(o.dw / o.dh, w / h), "aspect kept");
      assert.ok(o.dx >= box.x - 1e-6 && o.dy >= box.y - 1e-6 && o.dx + o.dw <= box.x + box.w + 1e-6 && o.dy + o.dh <= box.y + box.h + 1e-6, "inside its box");
      assert.ok(near(o.dw, box.w) || near(o.dh, box.h), "as big as fits (letterboxed)");
    });
    assert.ok(L.boxes[0].x + L.boxes[0].w <= L.boxes[1].x, "side by side");
    const texts = L.ops.filter((o) => o.text).map((o) => o.text);
    for (const x of ["Noodle", "Ball Python", "Before", "After", "Mar 4, 2026", "Nov 20, 2026", "Owned 6 Months", "8 Months Apart", "Made With Corkbark"]) assert.ok(texts.includes(x), x);
    assert.ok(!texts.some((x) => /health|healthy|sick|thin|fat|underweight|overweight|good|bad|better|worse/i.test(x)), "no health or verdict words");
    L.ops.filter((o) => o.text).forEach((o) => assert.ok(o.y > 0 && o.y < 1350));
  }

  // ---- in the app ----
  const t = await boot({}, NOW);
  await t.addAnimal("Noodle", { a_species: "ball python", a_acq: "2025-09-01" });
  await t.click('[data-act="animal"][data-id="noodle"]'); await t.click('[data-act="atab"][data-t="photos"]'); await sleep(40);
  assert.ok(/No Photos Yet/.test(t.$("main").textContent)); assert.ok(!t.$('[data-act="phcompare"]'), "no Compare with no photos");
  for (const [d, c] of [["2026-03-04T09:00:00", "A"], ["2026-06-10T09:00:00", "B"], ["2026-11-20T09:00:00", "C"]]) { t.setNow(Date.parse(d)); await t.R.addPhotoUrl("noodle", IMG(c)); await sleep(20); }
  t.setNow(NOW);
  const cmp = t.$('[data-act="phcompare"]'); assert.ok(cmp && /Before & After/.test(cmp.textContent));
  await t.click(cmp); await sleep(40);
  assert.ok(/Before & After/.test(t.$("#shtitle").textContent));
  const cells = () => t.$$(".ba .bacell");
  assert.deepStrictEqual(cells().map((c) => c.querySelector("img").getAttribute("src")), [IMG("A"), IMG("C")], "oldest and newest");
  assert.ok(/Mar 4, 2026/.test(cells()[0].textContent) && /Owned 6 Months/.test(cells()[0].textContent), cells()[0].textContent);
  assert.ok(/Nov 20, 2026/.test(cells()[1].textContent) && /Owned 1 Yr 2 Mo/.test(cells()[1].textContent), cells()[1].textContent);
  assert.strictEqual(t.$(".apart").textContent, "8 Months Apart");
  // pick: After = Jun 10 → 3 Months Apart; Before = Nov 20 (newer than After) → swapped so the older is Before
  await t.click(`[data-act="phpick"][data-w="b"][data-at="${Date.parse("2026-06-10T09:00:00")}"]`);
  assert.strictEqual(t.$(".apart").textContent, "3 Months Apart");
  await t.click(`[data-act="phpick"][data-w="a"][data-at="${Date.parse("2026-11-20T09:00:00")}"]`);
  assert.deepStrictEqual(cells().map((c) => c.querySelector("img").getAttribute("src")), [IMG("B"), IMG("C")], "older first");
  assert.strictEqual(t.$(".apart").textContent, "5 Months Apart");
  // picking the same photo for both swaps them, never one photo twice
  await t.click(`[data-act="phpick"][data-w="a"][data-at="${Date.parse("2026-11-20T09:00:00")}"]`);
  assert.strictEqual(new Set(cells().map((c) => c.querySelector("img").getAttribute("src"))).size, 2);
  assert.ok(t.$$(".thumbs button").every((b) => b.querySelector("img")), "picks are pictures (whole: object-fit contain)");

  // ---- Share: no canvas (as in jsdom) → a toast that says so ----
  t.w.HTMLCanvasElement.prototype.getContext = () => null;
  await t.click('[data-act="phshare"]'); await sleep(60);
  assert.strictEqual(t.toast(), "⚠️ Couldn't Make The Picture");
  // with a canvas (stubbed) and images that load: drawn whole, saved, toast
  const calls = [];
  t.w.HTMLCanvasElement.prototype.getContext = function () { return { set font(v) { calls.push(["font", v]); }, get font() { return ""; }, fillRect: (...a) => calls.push(["fillRect", ...a]), beginPath() {}, rect() {}, roundRect() {}, fill: () => calls.push(["fill"]), drawImage: (...a) => calls.push(["drawImage", ...a]), measureText: (s) => ({ width: s.length * 20 }), fillText: (s) => calls.push(["fillText", s]) }; };
  t.w.HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,UE5H";
  t.w.Image = class { set src(v) { this._s = v; this.naturalWidth = v === IMG("B") ? 1600 : 1200; this.naturalHeight = v === IMG("B") ? 1200 : 1600; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } };
  await t.click('[data-act="phshare"]'); await sleep(80);
  assert.strictEqual(t.toast(), "✅ Before & After Picture Saved");
  assert.ok(/^corkbark-noodle-before-after\.png$/.test(t.w.__lastDownload.name), t.w.__lastDownload.name);
  assert.strictEqual(t.w.__lastDownload.dataUrl, "data:image/png;base64,UE5H");
  const draws = calls.filter((c) => c[0] === "drawImage");
  assert.strictEqual(draws.length, 2);
  assert.deepStrictEqual(draws.map((c) => c.slice(2, 6)), [[0, 0, 1600, 1200], [0, 0, 1200, 1600]], "both whole");
  const words = calls.filter((c) => c[0] === "fillText").map((c) => c[1]);
  for (const x of ["Noodle", "Ball Python", "Jun 10, 2026", "Nov 20, 2026", "5 Months Apart", "Made With Corkbark"]) assert.ok(words.includes(x), x);
  // on a phone: the share sheet
  const shared = [];
  t.w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { writeFile: async (o) => { shared.push(o); return { uri: "file://x.png" }; } }, Share: { share: async (o) => shared.push(o) } } };
  await t.click('[data-act="phshare"]'); await sleep(80);
  assert.strictEqual(t.toast(), "✅ Before & After Ready: Pick Where To Send It");
  assert.strictEqual(shared[0].data, "UE5H", "base64 PNG written"); assert.ok(!shared[0].encoding);
  t.w.Capacitor.Plugins.Share.share = async () => { throw new Error("Share canceled"); };
  await t.click('[data-act="phshare"]'); await sleep(80);
  assert.strictEqual(t.toast(), "Picture Not Shared");
  console.log("test1339 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
