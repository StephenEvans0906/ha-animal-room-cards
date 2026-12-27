// Competing inputs and one size reader (D9, Stephen 27 Dec 2026: "not just fixing the problem in front of us").
// 1. Calculators → Water Change: Change % and Or Amount never both hold a value (typing in one clears the other,
//    ARC.oneOf), and the results say which one they use.
// 2. The "From …" line under Water Volume reads the tank's size with the card's one reader (ARC.tankGal): a tank saved
//    as old text ("90g", "75 gallon (48x18x21)") is never "has no size yet", and a typed volume for a tank with no size
//    says it's the one used. Stocking, sort by size, Share and Journal see the same size.
// 3. Guards: every "Or …" box in the three apps is a registered group (ARC.EITHER) or a listed exception, and no file
//    but the shared reader parses gallons out of size text.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const mk = (id, name, d) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", updated: 1, v: 1, ...d }) });
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const h = await boot({ files: { "fishroom/tanks.json": J([mk("ar", "African River", { size: "90g" }), mk("bg", "Big Show", { size: "75 gallon (48x18x21)" }), mk("nz", "No Size", {})]) } });
  const c = h.card(), M = () => c._model(), T = (id) => M().tanks.find((t) => t.id === id);
  const $ = (id) => c.shadowRoot.getElementById(id);
  const type = async (id, v) => { const el = $(id); assert.ok(el, id); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); await tick(20); };
  c._calcOpen("wc", T("ar").uid); await tick(300);
  assert.strictEqual($("cx_vol").value, "90");
  assert.strictEqual($("cx_from").textContent, "From African River", "a size saved as \"90g\" is a size");
  await type("cx_wcpct", "30");
  assert.ok(/Worked Out From The Change %/.test($("cr_wc").textContent), $("cr_wc").textContent);
  assert.ok(/27 gal/.test($("cr_wc").textContent), "30% of 90");
  await type("cx_wcamt", "9");
  assert.strictEqual($("cx_wcpct").value, "", "typing the Amount clears the Change %");
  assert.ok(/Worked Out From The Amount/.test($("cr_wc").textContent) && /10(\.0)?%/.test($("cr_wc").textContent), $("cr_wc").textContent);
  assert.ok(!/Remove/.test($("cr_wc").textContent), "no answers from the cleared box");
  await type("cx_wcpct", "50");
  assert.strictEqual($("cx_wcamt").value, "", "typing the Change % clears the Amount");
  assert.strictEqual((c._state.calc.v || {}).cx_wcamt, "", "and it's forgotten, not brought back on redraw");
  // the pure sums: both given (an older saved popup) → the % is used and it says so
  const C = h.w.ARC.CALC, vals = { cx_vol: "90", cx_volu: "gal", cx_wcpct: "10", cx_wcamt: "9" };
  const out = C.compute("wc", (id) => vals[id] || "", {}).res.cr_wc;
  assert.ok(/Worked Out From The Change % \(Clear It To Use The Amount\)/.test(out) && !/9 gal Is/.test(out), out);
  // a tank with no size, a volume typed: the line says which is used
  c._calcOpen("wc", T("nz").uid); await tick(300);
  assert.strictEqual($("cx_from").textContent, "No Size has no size yet. 📐 Tank Volume can work it out.");
  await type("cx_vol", "20");
  assert.strictEqual($("cx_from").textContent, "Using The 20 gal Typed Above (No Size Has No Size Saved)");
  c._calcOpen("wc", T("bg").uid); await tick(300);
  assert.strictEqual($("cx_vol").value, "75");
  // every feature reads the same size
  const A = h.w.ARC;
  for (const id of ["ar", "bg"]) {
    const g = A.tankGal(T(id));
    assert.ok(g > 0, id);
    assert.strictEqual(c._spGal(T(id)), g, `stocking ${id}`);
    assert.strictEqual(c._calcVolOf(T(id)).vol, g, `calculators ${id}`);
    assert.strictEqual(c._fitCtx(T(id)).gal, g, `planner ${id}`);
    const sd = c._shareData(T(id), []);
    assert.strictEqual(sd.volume != null ? sd.volume : sd.calcVol, g, `share / journal ${id}`);
    assert.strictEqual(+A.rawTankGal(JSON.parse(h.recs("tanks").find((x) => x.d.id === id).description), T(id).name).toFixed(3), +g.toFixed(3), `importer ${id}`);
  }
  assert.strictEqual(A.tankGal(T("nz")), null);
  h.w.close();

  // ---- guards ----
  const ROOT = path.join(__dirname, "..");
  const files = [];
  for (const dir of ["cards", "app/www", "apps/reptile/www", "apps/isopod/src"]) {
    const p = path.join(ROOT, dir); if (!fs.existsSync(p)) continue;
    for (const f of fs.readdirSync(p)) if (/\.js$/.test(f) && !/^(holiday-art|species-data)/.test(f) && !(dir === "apps/reptile/www" && ["importer.js", "sitter.js", "journal.js"].includes(f))) files.push(path.join(dir, f)); // (not the copies configure.js makes)
  }
  // "Or …" boxes: a label that starts with "Or " (an input's other way) must be a registered group or a known exception
  const OK_OR = new Set(["Or Amount", "Or Size In Inches", "Or After ", "Or Archive As ", "Or Log A Clutch", "Or Move To"]);
  const found = [];
  for (const f of files) { const s = fs.readFileSync(path.join(ROOT, f), "utf8"); for (const m of s.matchAll(/[">]Or [A-Z][A-Za-z ]{2,30}/g)) found.push([f, m[0].slice(1)]); }
  for (const [f, t] of found) assert.ok([...OK_OR].some((k) => t.startsWith(k)), `${f}: "${t}" looks like a competing input: add its boxes to ARC.EITHER (cards/shared.js) and use ARC.oneOf, or list why not here`);
  for (const g of A.EITHER) for (const id of g) assert.ok(files.some((f) => fs.readFileSync(path.join(ROOT, f), "utf8").includes(id)), `EITHER box ${id} exists`);
  // gallons read out of size text: only the shared reader (parseOldSize / stdFoot in animal-room-cards.js), and the
  // importer's fallback for node tests (the app passes it ARC.rawTankGal)
  const SIZE_RE = /\(\?:g\|gal|\(g\|gal|gallons\?\)/;
  const readers = files.filter((f) => SIZE_RE.test(fs.readFileSync(path.join(ROOT, f), "utf8")));
  assert.deepStrictEqual(readers.sort(), ["app/www/importer.js", "cards/animal-room-cards.js"], `a second size reader: ${readers.join(", ")}. Use ARC.tankGal / ARC.rawTankGal`);
  console.log("test3176 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
