// E5 timings at a breeder's scale: 60 bins and a log of N entries (the mix a 60-bin breeder's year makes: Misted & Fed and
// Looks Fine weekly per bin, protein, counts, sales), seeded as the phone's files, then the real app booted and timed.
// Run alone (the machine is shared): REPO=<checkout> node scale.js [N...]
const L = require("./lib.js"); const { tick } = L;
const LINES = ["Dairy Cow", "Rubber Ducky", "Powder Orange", "Zebra", "Magic Potion", "Panda King", "Spanish Orange", "Orange Cream", "Dairy Cow (Line B)", "Lemon Blue"];
const GUIDE = { "Dairy Cow": "laevis-dairy-cow", "Rubber Ducky": "cubaris-rubber-ducky", "Powder Orange": "pruinosus-powder-orange", Zebra: "armadillidium-maculatum" };
function state(N, end = "2027-12-28") {
  const bins = [], log = []; let uid = 0;
  for (let i = 0; i < 60; i++) { const ln = LINES[i % LINES.length], name = `${ln} #${Math.floor(i / LINES.length) + 1}`; bins.push({ uid: `b${i}`, summary: name, status: "needs_action", description: JSON.stringify({ id: `bin-${i}`, added: "2027-01-01", count: 40 + (i % 30), last_care: "2027-12-20", protein: "2027-12-15", topup: "2027-12-01", rack: `Rack ${1 + (i % 4)}`, ...(GUIDE[ln.replace(/ \(.*/, "")] ? { guide: GUIDE[ln.replace(/ \(.*/, "")] } : {}), ...(i % 6 === 5 ? { saleStock: true } : {}), updated: 1, v: 1 }) }); }
  const t0 = Date.parse("2027-01-02T12:00:00Z"), t1 = Date.parse(`${end}T12:00:00Z`);
  const kinds = [["Misted & Fed", 40], ["Note", 40], ["Protein", 10], ["Count Update", 6], ["Sold", 3], ["Litter / Substrate Top-Up", 1]];
  const tot = kinds.reduce((a, k) => a + k[1], 0);
  for (let j = 0; j < N; j++) {
    const t = t0 + Math.floor(((t1 - t0) * j) / N), date = new Date(t).toISOString().slice(0, 10), b = bins[j % 60].summary;
    let r = (j * 7919) % tot, ev = kinds[0][0]; for (const [k, w] of kinds) { if (r < w) { ev = k; break; } r -= w; }
    const d = { type: "event", id: `e${j}`, date, sortKey: t + j, species: b, event: ev, updated: t, v: 1, ...(ev === "Note" ? { note: "Looks Fine" } : {}), ...(ev === "Count Update" ? { qty: 50 + (j % 40) } : {}), ...(ev === "Sold" ? { qty: 10, price: 35, cat: "Isopods", buyer: ["Priya", "Jordan", "Mia"][j % 3], platform: "Facebook" } : {}), fx: { bin: b, at: t } };
    log.push({ uid: `l${uid++}`, summary: `${date} · ${b} · ${ev}`, status: "needs_action", description: JSON.stringify(d) });
  }
  return { "fishroom/tanks.json": JSON.stringify(bins), "fishroom/log.json": JSON.stringify(log), "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]" };
}
const ms = (t) => Math.round(performance.now() - t);
(async () => {
  const Ns = process.argv.slice(2).map(Number).filter(Boolean); const list = Ns.length ? Ns : [1000, 4000, 8000, 16000];
  const rows = [];
  for (const N of list) {
    const files = state(N); const kb = Math.round(files["fishroom/log.json"].length / 1024);
    let t = performance.now(); const a = await L.boot({ files, now: "2027-12-28T19:00:00" }); const boot = ms(t);
    const r = { N, logKB: kb, boot };
    for (const tb of ["colonies", "today", "log", "money", "more"]) { await L.closeAll(a); const el = a.$(`.iso-nav [data-tab="${tb}"]`); t = performance.now(); el.click(); r[tb] = ms(t); await tick(20); }
    await L.closeAll(a); await a.tab("colonies"); const tile = a.$$("[data-open]").find((x) => x.dataset.open === "Dairy Cow #1"); t = performance.now(); tile.click(); r.colony = ms(t); await tick(20);
    // a Count Update save, from the tap on Log to the toast
    a.put("#ev", "Count Update"); await tick(30); a.put("#qty", "77"); t = performance.now(); a.$("#logbtn").click(); for (let i = 0; i < 400 && !/Count Now/.test(a.toast()); i++) await tick(5); r.countSave = ms(t);
    // a Split into a new bin
    await L.open(a, "Zebra #1"); a.put("#ev", "Split"); await tick(30); a.put("#qty", "5"); a.put("#fsplit", [...a.$("#fsplit").options].slice(-1)[0].value); await tick(30); t = performance.now(); a.$("#logbtn").click(); for (let i = 0; i < 2000 && !/Split 5/.test(a.toast()); i++) await tick(5); r.splitSave = ms(t); r.splitToast = a.toast().slice(0, 60);
    // one chip on Today's round (By Bin), from the tap to its toast: the bin-by-bin round is 2 taps a bin
    await L.today(a); const vb = a.$('[data-tview="bin"]'); if (vb) { vb.click(); await tick(40); }
    for (const k of [1, 2, 3]) { const c = L.chips(a).find((x) => !x.done); if (!c) break; t = performance.now(); c.el.click(); for (let i = 0; i < 2000 && !L.chips(a).some((x) => x.bin === c.bin && x.k === c.k && x.done); i++) await tick(5); r[`chip${k}`] = ms(t); await tick(60); }
    // Log All Due over 60 bins
    await L.today(a); const b = a.$("#tendall"); r.dueN = (b.textContent.match(/\((\d+)\)/) || [])[1]; t = performance.now(); b.click(); for (let i = 0; i < 2000 && !/Tended/.test(a.toast()); i++) await tick(5); r.logAllDue = ms(t);
    rows.push(r); console.log(JSON.stringify(r)); try { a.w.close(); } catch (e) {}
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", "out", "scale.json"), JSON.stringify(rows, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
