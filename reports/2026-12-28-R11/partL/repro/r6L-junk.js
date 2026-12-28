// R6 part L, classes "junk that gets through" and "two readers for one value" in Leaflitter:
//  1. Restore From A Backup with a hand-made file holding junk a form refuses: what is stored, and what the screens make of it
//  2. script.isopod_add's JS copy with care targets (tgt), guide and care the forms would never write
//  3. one colony's temperature target read by the room check, the colony popup ("Care Targets"), Edit Bin and the Pet
//     Sitter Sheet
//  4. the Available List: Copy with nothing typed, two bins of one line with their own prices, a Ready over what the bins hold
// Run: REPO=<checkout> node r6L-junk.js   → out/r6L-junk.txt
const { app, tick, show, health } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const P = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const rec = (summary, d, status) => ({ summary, status: status || "needs_action", description: JSON.stringify(d) });

(async () => {
  const a = await app();
  a.w.navigator.clipboard = { copied: [], async writeText(t) { this.copied.push(t); } };
  const W = a.w;
  // ---------- 1. restore junk ----------
  const doc = {
    format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z",
    lists: {
      bins: [
        rec("Junk Count", { id: "j1", added: "2026-12-01", count: -40, starterPrice: 5000000, starterSize: -10, every: { mist: 99999, protein: -3 } }),
        rec("Junk Temps", { id: "j2", added: "2026-12-01", count: 30, tgt: { moist: "soaking", t: [150, 200] } }),
        rec("Junk Dates", { id: "j3", added: "2099-01-01", count: 30, last_care: "2099-01-01", protein: "not a date", quarantine: { since: "2099-01-01", days: 99999 } }),
        rec("Junk Line", { id: "j4", added: "2026-12-01", count: 30, line: "A x B", gen: "F1/F2", kind: "beetle", mixed: "yes" }),
        rec("Junk Sell", { id: "j5", added: "2026-12-01", count: 200, sell: { size: "abc", price: -12 } }),
      ],
      log: [
        rec("Dec 20 · Junk Count · Sold 999999999 · $-5", { type: "event", id: "jl1", date: "2026-12-20", species: "Junk Count", event: "Sold", qty: "999999999", price: "-5", fee: "-3", buyer: "Kim" }),
        rec("Dec 21 · Junk Temps · Sold 5 · $5000000", { type: "event", id: "jl2", date: "2026-12-21", species: "Junk Temps", event: "Sold", qty: 5, price: 5000000 }),
        rec("Jan 1 · Junk Dates · Protein", { type: "event", id: "jl3", date: "2099-01-01", species: "Junk Dates", event: "Protein" }),
        rec("Dec 22 · Junk Line · Count Update abc", { type: "event", id: "jl4", date: "2026-12-22", species: "Junk Line", event: "Count Update", qty: "abc" }),
        rec("Dec 22 · Junk Line · Treatment 99999 days", { type: "event", id: "jl5", date: "2026-12-22", species: "Junk Line", event: "Treatment", qty: 99999 }),
        rec("Dec 23 · Junk Line · Bought · Zebra", { type: "event", id: "jl6", date: "2026-12-23", species: "Junk Line", event: "Bought", qty: 5, price: 10, what: "Orange Dairy Cow" }),
      ],
      supplies: [rec("Junk Supply", { id: "js1", qty: -4, low: "lots", expires: "2026-02-30" })],
      deleted: [], notes: [],
    },
    room: { readings: [{ at: Date.parse("2026-12-24T08:00:00Z"), t: 300, h: 250 }, { at: Date.parse("2026-12-24T09:00:00Z"), t: 74 }] },
    buyers: { b: { kim: { name: "Kim", wants: [{ id: "w1", what: "Zebra", n: -5, at: "2026-12-01" }, { id: "w2", what: "", n: 999999999, at: "garbage" }], note: 5 } } },
    maint: { days: [9, "x", 1], mode: "sideways" },
    remind: { on: true, at: "25:99" },
    sitter: { owner: { name: 5, phone: "x".repeat(500) }, notes: "y".repeat(5000) },
  };
  const r = a.A.readBackup(JSON.stringify(doc));
  say(`1. readBackup of the junk file: ok ${r.ok}${r.ok ? ` · skipped ${show(r.parsed.skipped)} · warn ${show(r.warn)}` : ` · ${r.error}`}`);
  if (r.ok) {
    await a.A.restore(JSON.stringify(doc)); await tick(80);
    say(`   sheet: ${show(txt(W.document.getElementById("sheetbody")).slice(0, 300))}`);
    const go = W.document.getElementById("rgo"); if (go) { go.click(); await tick(400); }
    say(`   toast: ${show(a.toast())}`);
    for (const b of a.bins()) say(`   bin ${b.name}: ${show(b.d)}`);
    for (const x of a.lists().log) say(`   log ${show(x.summary)}: ${show(P(x))}`);
    for (const x of a.lists().supplies) say(`   supply ${show(x.summary)}: ${show(P(x))}`);
    const m = a.card._model();
    say(`   Money: In ${show(m.money.sales.map((e) => [e.entity, e.price, e.qty, e.fee]))} · Spent ${show(m.money.spends.map((e) => [e.entity, e.price]))} · Need A Look ${show(m.money.unpriced.map((e) => e.entity))}`);
    await a.tab("colonies");
    for (const n of ["Junk Count", "Junk Temps", "Junk Dates"]) { const t = a.$$("[data-open]").find((x) => x.dataset.open === n); say(`   tile ${n}: ${show(txt(t))}`); }
    try { say(`   room check against the restored readings: ${show(W.IsoRoom && W.IsoRoom.verdict ? W.IsoRoom.verdict(a.card._model().bins, 74) : "n/a")} · room store ${show((W.IsoRoom && W.IsoRoom.load ? W.IsoRoom.load() : null))}`); } catch (e) { say(`   room: ${e.message}`); }
    try { say(`   Maintenance Days now ${show(W.localStorage.getItem("isopod/maint"))} · reminder at ${show(W.localStorage.getItem("isopod/remindAt"))}`); } catch (e) { /* */ }
    try { const due = a.card.dueSchedule(14); say(`   due schedule (first 6): ${show(due.slice ? due.slice(0, 6) : due)}`); } catch (e) { say(`   due schedule threw: ${e.message}`); }
    const h = await health(a, { skipBackup: true }); say(`   health scan: ${h.length ? h.join(" | ") : "no NaN / undefined / null"}`);
    await a.tab("today"); say(`   Today: ${show(txt(a.sr()).replace(/ha-card.*?}\s*/g, "").slice(0, 400))}`);
  }
  // ---------- 2. isopod_add with what the forms would never write ----------
  await a.seed({ tanks: [], log: [], supplies: [] });
  for (const [label, data] of [
    ["tgt t [150, 200]", { species: "Voice Hot", count: "30", tgt: { t: [150, 200] } }],
    ["tgt moist Humid, t text", { species: "Voice Text", count: "30", tgt: { moist: "Humid", t: "70-80" } }],
    ["tgt t ['abc', 80]", { species: "Voice Abc", count: "30", tgt: { t: ["abc", 80] } }],
    ["guide not in the guide", { species: "Voice Guide", count: "30", guide: "no-such-entry" }],
    ["care as a string", { species: "Voice Care", count: "30", care: "keep it damp" }],
  ]) {
    const res = await W.IsoScripts.runScript(a.A.store, "isopod_add", data); a.A.local.notify(); await tick(120);
    const b = a.bins().find((x) => x.name === data.species);
    let rng = null; try { rng = W.IsoRoom.range({ _d: b ? b.d : {} }); } catch (e) { rng = e.message; }
    say(`2. isopod_add ${label} → ${show(res.ok ? "ok" : res.error)} · stored ${show(b && { tgt: b.d.tgt, guide: b.d.guide, care: b.d.care })} · room range ${show(rng)}`);
    if (b) {
      await a.open(b.name); await a.click("#editbtn", 120); const before = JSON.stringify(a.bins().find((x) => x.name === b.name).d);
      await a.click("#edsave", 300); const after = JSON.stringify((a.bins().find((x) => x.name === b.name) || {}).d);
      say(`   Edit Bin, Save with no change → ${show(a.toast())}${before === after ? " (kept)" : ` CHANGED ${before} → ${after}`}`);
      await a.closeAll();
    }
  }
  // ---------- 3. one temperature target, four readers ----------
  const T = [
    ["Tgt Array", { id: "t1", added: "2026-12-01", count: 30, tgt: { moist: "humid", t: [70, 80] } }],
    ["Tgt String", { id: "t2", added: "2026-12-01", count: 30, tgt: { moist: "humid", t: "70-80" } }],
    ["Care Only", { id: "t3", added: "2026-12-01", count: 30, care: { name: "Porcellio laevis", temperature: "72-80°F is ideal." } }],
    ["Tgt Blank Low", { id: "t4", added: "2026-12-01", count: 30, tgt: { t: ["", 80] } }],
    ["Tgt Reversed", { id: "t5", added: "2026-12-01", count: 30, tgt: { t: [80, 70] } }],
  ];
  await a.seed({ tanks: T.map(([summary, d]) => ({ summary, d })), log: [], supplies: [] });
  for (const [name] of T) {
    const b = a.card._model().bins.find((x) => x.summary === name);
    const room = W.IsoRoom.range(b);
    await a.open(name);
    const ctRow = a.$$(".modal .kv").map(txt).find((t) => /^Care Targets/.test(t)), ct = ctRow ? ctRow.replace(/^Care Targets/, "") : null;
    await a.click("#editbtn", 120);
    const ed = { lo: (a.$("#gt_lo") || {}).value, hi: (a.$("#gt_hi") || {}).value, phLo: (a.$("#gt_lo") || {}).placeholder, phHi: (a.$("#gt_hi") || {}).placeholder, from: txt(a.$("#gt_from")) };
    await a.closeAll();
    let sit = null; try { const it = await W.IsoSitter.item(b, { from: "2026-12-26", to: "2027-01-02", photo: false }); sit = it && it.temp; } catch (e) { sit = `threw ${e.message}`; }
    say(`3. ${name} ${show(b._d.tgt || b._d.care.temperature)}: room check ${show(room)} · popup "Care Targets" ${show(ct == null ? "(no row)" : ct)} · Edit Bin boxes ${show(ed)} · Pet Sitter Sheet temp ${show(sit)}`);
  }
  // ---------- 4. the Available List ----------
  const AV = { tanks: [
    { summary: "Dairy Cow", d: { id: "a1", added: "2026-12-01", count: 100 } },
    { summary: "Zebra", d: { id: "a2", added: "2026-12-01", count: 60, sell: { size: 10, price: 15 } } },
    { summary: "Zebra #2", d: { id: "a3", added: "2026-12-01", count: 60, sell: { size: 20, price: 30 } } },
  ], log: [], supplies: [] };
  const SELL = W.ARC.ISOSELL;
  const openAv = async () => { await a.closeAll(); SELL.go(a.card, "avail", {}); await tick(200); };
  const copy = async () => { const b = a.$("#isoavcopy") || a.$$("button").find((x) => /Copy As Text/.test(x.textContent)); await a.click(b, 400); return a.toast(); };
  await a.seed(AV); await openAv();
  const s0 = a.bins().map((b) => [b.name, b.d.sell, b.d.updated]);
  const t1 = await copy();
  say(`4a. Available List opened, nothing typed, Copy → ${show(t1)}\n    copied ${show(W.navigator.clipboard.copied.slice(-1)[0])}\n    bins' sell before ${show(s0)}\n    after ${show(a.bins().map((b) => [b.name, b.d.sell, b.d.updated]))}`);
  // type a Ready over what the bins hold
  await a.seed(AV); await openAv();
  const rows = a.$$("[data-avready]"); const zi = SELL.rowsNow(a.card, a.card._model()).findIndex((x) => x.line === "Dairy Cow");
  a.type(rows[zi], "500"); await tick(80);
  const t2 = await copy();
  say(`4b. Dairy Cow (100 counted, ${SELL.rowsNow(a.card, a.card._model())[zi] ? "" : "?"}) Ready typed 500, Copy → ${show(t2)} · copied ${show(W.navigator.clipboard.copied.slice(-1)[0])}`);
  // Ready typed, then Starter Size changed: is the typed Ready cleared, as the code's comment says?
  await a.seed(AV); await openAv();
  a.type(a.$$("[data-avready]")[zi], "3"); await tick(60); a.type(a.$$("[data-avsize]")[zi], "20"); await tick(80);
  say(`4c. Dairy Cow Ready typed 3, then Starter Size 20: Ready box now ${show(a.$$("[data-avready]")[zi].value)} · list line ${show((SELL.availText(a.card, a.card._model()).split("\n").find((l) => /Dairy Cow/.test(l))) || "(none)")}`);
  // Starter Size bigger than the colony can spare
  await a.seed(AV); await openAv();
  a.type(a.$$("[data-avsize]")[zi], "200"); await tick(80);
  const t4 = await copy();
  say(`4d. Dairy Cow Starter Size 200 (100 counted): Ready box ${show(a.$$("[data-avready]")[zi] && a.$$("[data-avready]")[zi].value)} · Copy → ${show(t4)} · copied ${show(W.navigator.clipboard.copied.slice(-1)[0])} · sell kept ${show(a.bins().find((b) => b.name === "Dairy Cow").d.sell)}`);
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "r6L-junk.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
