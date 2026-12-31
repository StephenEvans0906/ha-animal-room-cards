// E11 Leaflitter data: LINES lines × GENS generations = colonies (30 × 10 = 300), each generation split from the one before
// (bin.parent, line, gen F1…F10, as the card's _setLineage writes them) with the matching Split / Split In pair and Added in
// the log (the shapes a real split writes, copied from one made in the app); then each colony's care from its start to
// 2026-12-30: Misted & Fed every CARE days, Protein monthly, a Count Update every 2 months, a sale now and then (Sale Stock
// bins), Selected yearly, notes. Every 5th line is a springtail culture. Cached in the temp folder.
const fs = require("fs"), path = require("path"), os = require("os"), crypto = require("crypto");
const J = JSON.stringify;
const END = Date.parse("2026-12-30T19:00:00Z"), DAY = 864e5;
const SPECIES = [["Dairy Cow", "laevis-dairy-cow"], ["Rubber Ducky", "cubaris-rubber-ducky"], ["Powder Orange", "pruinosus-powder-orange"], ["Zebra", "armadillidium-maculatum"], ["Magic Potion", null], ["Panda King", null], ["Spanish Orange", null], ["Orange Cream", null], ["Lemon Blue", null], ["Clown", null]];
const CARE = { difficulty: "Beginner; fast breeding", temperature: "About 60-85°F.", mist_schedule: "Weekly: rewet the damp half when it starts to dry.", moisture: "Half damp, half dry.", ventilation: "High: plenty of air holes or a mesh panel; stale, wet air harms them.", substrate: "Coco fiber or topsoil with rotting hardwood and plenty of leaf litter.", diet: "Leaf litter as the base; big appetites, so add vegetables and protein often.", protein_calcium: "Protein every week (fish flakes, dried shrimp, insects); calcium (cuttlebone, limestone) always in.", confidence: "Built-in guide (some values approximate)" };
function build({ lines = 30, gens = 10, care = 14, seed = 3 } = {}) {
  let r = seed; const R = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const bins = [], log = []; let n = 0;
  const ds = (t) => new Date(t).toISOString().slice(0, 10);
  const add = (bin, ev, t, extra = {}, sumTail = "") => { n++; const date = ds(t), st = t + n; const d = { type: "event", id: `app-${st}`, date, sortKey: st, species: bin, event: ev, updated: st, v: 1, ...extra }; log.push({ uid: `l${n}`, summary: `${date} · ${bin} · ${ev}${sumTail}`, status: "needs_action", description: J(d) }); };
  for (let L = 0; L < lines; L++) {
    const [sp, guide] = SPECIES[L % SPECIES.length], letter = String.fromCharCode(65 + Math.floor(L / SPECIES.length)), spring = L % 5 === 4;
    const base = spring ? `Springtails ${letter}${L}` : `${sp} ${letter}`;
    let t = Date.parse("2022-01-10T19:00:00Z") + L * 3 * DAY, parent = null, count = 60;
    for (let g = 1; g <= gens; g++) {
      const name = `${base}-${g}`;
      const d = { id: `bin-${L}-${g}`, added: ds(t), count: 40 + ((g * 7 + L) % 50), ...(spring ? { kind: "springtail" } : { line: `Line ${letter}`, gen: `F${g}`, ...(g === 1 ? { lineFrom: "Bug Co" } : {}), selFor: g > 3 ? "High White" : undefined }), ...(guide && !spring ? { guide, tgt: { moist: "medium", t: [60, 85] }, care: { name: sp, guide, ...CARE } } : {}), ...(parent ? { parent } : {}), rack: `Rack ${1 + (L % 6)}`, ...(g % 3 === 0 ? { saleStock: true } : {}), updated: 1, v: 1 };
      if (d.selFor === undefined) delete d.selFor;
      bins.push({ uid: `b${L}-${g}`, summary: name, status: "needs_action", d });
      if (!parent) add(name, "Added", t, { qty: String(count) }, ` · ~${count}`);
      else { const pair = `split-${L}-${g}`, q = 10 + Math.floor(R() * 20); add(parent, "Split", t, { qty: q, note: `To ${name}`, pair, fx: { bin: parent, at: t, count: "", countNote: "" } }, ` ${q} · To ${name}`); add(name, "Added", t + 1); add(name, "Split In", t + 2, { qty: q, note: `From ${parent}`, pair, fx: { bin: name, at: t + 2, count: "", countNote: "" } }, ` ${q} · From ${parent}`); }
      // its care to the end
      for (let c = t + care * DAY, k = 0; c < END; c += care * DAY, k++) {
        add(name, "Misted & Fed", c);
        if (k % 2 === 1 && !spring) add(name, "Protein", c + 3600e3);
        if (k % 4 === 3) { const q = 40 + Math.floor(R() * 120); add(name, "Count Update", c + 7200e3, { qty: q, fx: { bin: name, at: c } }, ` · ${q}`); }
        if (d.saleStock && k % 9 === 5) add(name, "Sold", c + 9000e3, { qty: 10, price: 35, cat: spring ? "Springtails" : "Isopods", buyer: ["Priya", "Jordan", "Mia"][k % 3], platform: "Facebook", fx: { bin: name, at: c } }, " 10 · $35");
        if (k % 26 === 13 && !spring) add(name, "Selected", c + 4000e3, { qty: 20, note: "Kept the whitest" }, " 20");
        if (k % 13 === 7) add(name, "Note", c + 5000e3, { note: "Looks fine, mancae under the bark" });
      }
      parent = name; t += 110 * DAY;
    }
  }
  const items = bins.map((b) => ({ uid: b.uid, summary: b.summary, status: "needs_action", description: J(b.d) }));
  return { bins: items, log };
}
function data(opts = {}) {
  const f = path.join(os.tmpdir(), `e11-leaf-${crypto.createHash("md5").update(J(opts) + fs.readFileSync(__filename, "utf8")).digest("hex").slice(0, 10)}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const d = build(opts); fs.writeFileSync(f, J(d)); return d;
}
const files = (d) => ({ "fishroom/tanks.json": J(d.bins), "fishroom/log.json": J(d.log), "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" });
module.exports = { data, files, build, END };
if (require.main === module) { const o = { lines: +(process.argv[2] || 30), gens: +(process.argv[3] || 10), care: +(process.argv[4] || 14) }; const d = data(o); const f = files(d); const by = {}; d.log.forEach((x) => { const k = JSON.parse(x.description).event; by[k] = (by[k] || 0) + 1; }); console.log(`${d.bins.length} colonies, ${d.log.length} entries, log.json ${(f["fishroom/log.json"].length / 1048576).toFixed(1)} MB, tanks.json ${(f["fishroom/tanks.json"].length / 1048576).toFixed(2)} MB`, J(by)); }
