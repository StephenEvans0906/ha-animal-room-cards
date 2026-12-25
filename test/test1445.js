// Vet Sheet, a sparse animal and the app (test1445): an animal with only a name makes a clean one-page sheet (no empty
// tables, no "undefined" / "NaN" / "null", the Questions box still there); in the app it opens from Details for free
// (Corkbark Free, even at the free limit), shows a preview, Last 6 / 12 Months and Photo are kept on the phone, Share PDF
// hands over a real PDF with a toast, Share As Image says so when the phone can't draw it, an archived animal's sheet
// still opens.
const assert = require("assert");
const fs = require("fs"), path = require("path");
global.window = {};
new Function("window", fs.readFileSync(path.join(__dirname, "../cards/journal.js"), "utf8"))(global.window);
const V = require("../apps/reptile/www/rvet.js");
const M = require("../apps/reptile/www/rmodel.js");
const J = global.window.ARC.journal;
const { boot } = require("./reptile-app-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const texts = (d) => d.pages.flatMap((p) => p.ops.filter((o) => o.t === "text").map((o) => J.unwin(o.s)));

// sparse: only a name (an "Other" animal with feeding not tracked)
{
  const m = M.build({ animals: [{ uid: "a", summary: "Mystery", description: JSON.stringify({ id: "mystery", feedMode: "none", trackWeight: false }) }], log: [] }, { today: "2026-12-24" });
  const F = V.facts(m.animals[0], { today: "2026-12-24", months: 12 }), doc = V.build(F), all = texts(doc).join(" | ");
  assert.strictEqual(doc.pages.length, 1, "one page");
  assert.ok(/Mystery/.test(all) && /Questions For The Vet/.test(all) && /Made With \| Corkbark/.test(all) && /Feeding \| Not Tracked/.test(all), all);
  assert.ok(!/undefined|NaN|null|\[object/.test(all), "no stray values: " + all);
  for (const h of ["Weight", "Sheds", "Health", "Waste", "Enclosure", "Notes", "Photos"]) assert.ok(!texts(doc).includes(h), `no empty ${h} section`);
  assert.ok(!Object.keys(doc.images).length);
  // a lizard with one weighing and nothing else: the Weight part says so plainly
  const m2 = M.build({ animals: [{ uid: "b", summary: "Spike", description: JSON.stringify({ id: "spike", species: "Leopard Gecko" }) }], log: [{ uid: "l", summary: "w", description: JSON.stringify({ animalId: "spike", type: "weight", grams: 60, date: "2025-01-01", sortKey: 1 }) }] }, { today: "2026-12-24" });
  const all2 = texts(V.build(V.facts(m2.animals[0], { today: "2026-12-24", months: 6 }))).join(" | ");
  assert.ok(/Current Weight \| 60 g \(2\.12 oz\), Jan 1, 2025/.test(all2) && /No weights logged in this time\./.test(all2) && /Last Shed \| Not Logged/.test(all2) && /Feeds Logged \| 0/.test(all2), all2);
  assert.ok(!/undefined|NaN|null/.test(all2));
  // a PNG photo (not JPEG) is left out rather than breaking the sheet
  const d3 = V.build(V.facts(m.animals[0], { today: "2026-12-24", photos: ["data:image/png;base64,iVBORw0KGgo="] }));
  assert.ok(!Object.keys(d3.images).length && d3.pages.length === 1);
}

(async () => {
  const photo = "data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "../store/photos/1-betta-planted.jpg")).toString("base64");
  const animals = ["Noodle", "Pickle", "Bean", "Mango", "Kiwi"].map((n, i) => ({ uid: "a" + i, summary: n, description: JSON.stringify({ id: n.toLowerCase(), species: "Corn Snake", feedDays: 7 }) }));
  const store = { "reptileroom/animals.json": JSON.stringify(animals), "reptileroom/photo-noodle.txt": photo };
  const r = await boot(store, Date.parse("2026-12-24T15:00:00"), (w) => { w.__vetLoader = async () => { w.eval(fs.readFileSync(path.join(WWW, "journal.js"), "utf8")); w.eval(fs.readFileSync(path.join(WWW, "rvet.js"), "utf8")); }; });
  const { $, $$, click, toast, R, w } = r;
  assert.strictEqual(R.Gate.isPro(), false); assert.strictEqual(R.Gate.canAddActive(R.model), false, "at the free limit");
  await click('[data-act="animal"][data-id="noodle"]');
  await click('[data-act="atab"][data-t="details"]');
  await click('[data-act="vetopen"]'); await r.sleep(60);
  assert.ok(/Noodle: Vet Sheet/.test($("#shtitle").textContent), "the Vet Sheet opens for free, not the Pro sheet");
  assert.ok($(".vetprev svg") && /Noodle/.test($(".vetprev svg").textContent) && $(".vetprev svg image"), "a preview with the photo");
  assert.ok($('[data-act="vetmon"][data-v="12"][aria-pressed="true"]') && $('[data-act="vetph"][data-v="1"][aria-pressed="true"]'));
  $$("#sheethost button, #sheethost h2, #sheethost label").forEach((el) => { const t = (el.getAttribute("aria-label") || el.textContent).trim(); if (!el.closest(".vetprev")) assert.ok(!t.split(/\s+/).some((x) => /^[a-z]/.test(x) && !/^(of|in|to|and|the|for|as)$/.test(x)), "Title Case: " + t); });
  // choices kept on this phone
  await click('[data-act="vetmon"][data-v="6"]'); await click('[data-act="vetph"][data-v="0"]');
  assert.deepStrictEqual(JSON.parse(w.localStorage.getItem("corkbark/pref.vet")), { months: 6, photo: false });
  assert.ok(!$(".vetprev svg image") && /Last 6 Months/.test($(".vetprev svg").textContent));
  // Share PDF: a real PDF, the toast
  await click('[data-act="vetpdf"]'); await r.sleep(40);
  assert.strictEqual(toast(), "✅ Noodle's Vet Sheet Saved");
  const dl = w.__lastDownload; assert.strictEqual(dl.name, "corkbark-vet-sheet-noodle-2026-12-24.pdf"); assert.strictEqual(dl.mime, "application/pdf");
  const bin = Buffer.from(dl.base64, "base64").toString("latin1");
  assert.ok(bin.startsWith("%PDF-1.4") && /\/Creator \(Corkbark\)/.test(bin) && !/\/Subtype \/Image/.test(bin), "the PDF, no photo when left out");
  // Share As Image: jsdom can't draw on a canvas, so the toast points to the PDF
  w.HTMLCanvasElement.prototype.getContext = () => null;
  await click('[data-act="vetimg"]'); await r.sleep(40);
  assert.strictEqual(toast(), "⚠️ Couldn't Make The Image: Share The PDF Instead");
  // the phone's share sheet (Capacitor): written as base64 to the cache, then shared
  const calls = [];
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async writeFile(o) { calls.push(["write", o.path, o.directory, o.encoding, o.data.slice(0, 8)]); return { uri: "file:///cache/" + o.path }; } }, Share: { async share(o) { calls.push(["share", o.title, o.files[0]]); } } } };
  await click('[data-act="vetpdf"]'); await r.sleep(40);
  assert.strictEqual(toast(), "✅ Noodle's Vet Sheet Ready: Pick Where To Send It");
  assert.strictEqual(calls.length, 2);
  assert.ok(calls[0][0] === "write" && calls[0][1] === "corkbark-vet-sheet-noodle-2026-12-24.pdf" && calls[0][2] === "CACHE" && calls[0][3] === undefined && calls[0][4] === "JVBERi0x", "written as base64 (no utf8 encoding)");
  assert.ok(calls[1][0] === "share" && calls[1][1] === "Noodle Vet Sheet" && calls[1][2] === "file:///cache/corkbark-vet-sheet-noodle-2026-12-24.pdf");
  w.Capacitor.Plugins.Share.share = async () => { throw new Error("Share canceled"); };
  await click('[data-act="vetpdf"]'); await r.sleep(40);
  assert.strictEqual(toast(), "Vet Sheet Not Shared");
  delete w.Capacitor;
  // reopening keeps the choices; an archived animal's sheet still opens
  await click('[data-act="close"]');
  await click('[data-act="vetopen"]'); await r.sleep(40);
  assert.ok($('[data-act="vetmon"][data-v="6"][aria-pressed="true"]') && $('[data-act="vetph"][data-v="0"][aria-pressed="true"]'));
  await click('[data-act="close"]');
  await click('[data-act="archive"]'); await click('[data-act="archive"]');
  assert.ok(/Archived Noodle/.test(toast()));
  await click('[data-act="vetopen"]'); await r.sleep(40);
  assert.ok(/Noodle: Vet Sheet/.test($("#shtitle").textContent));
  console.log("test1445 ok: a sparse Vet Sheet is clean; the app's Vet Sheet is free, kept choices, PDF shared, image fallback");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
