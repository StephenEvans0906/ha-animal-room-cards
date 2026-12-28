// D9 step 1, Leaflitter: every field a person types into, with the D9 junk list, through the app's real forms (jsdom).
// For each field and each junk value: what the toast said, what was stored, and anything downstream (tiles, popup, Today,
// due schedule, reminders, widget, CSV, backup round trip) that then shows NaN / undefined / null or loses the value.
// Run: REPO=<checkout> node d9L-fields.js [filter]   → prints one line per try, and writes out/d9L-fields.json
const fs = require("fs");
const path = require("path");
const { app, health, tick, JUNK, show } = require("./lib.js");
const OUT = path.join(__dirname, "..", process.env.OUTDIR || "out");
const only = process.argv[2] || "";

const BASE = () => ({
  tanks: [
    { summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40, updated: 1, v: 1 } },
    { summary: "Zebra", d: { id: "b2", added: "2026-12-01", count: 20, updated: 1, v: 1 } },
  ],
  log: [
    { summary: "Dec 1 · Dairy Cow · Added · ~40", d: { type: "event", id: "e1", date: "2026-12-01", sortKey: 1796108400000, species: "Dairy Cow", event: "Added", qty: "40", updated: 1, v: 1 } },
    { summary: "Dec 20 · General · Bought 10 · $30", d: { type: "event", id: "e2", date: "2026-12-20", sortKey: 1797800000000, species: "Dairy Cow", event: "Bought", qty: "10", price: 30, what: "Starter Culture", cat: "Isopods", order: "open", updated: 1, v: 1 } },
  ],
  supplies: [{ summary: "Leaf Litter", d: { id: "s1", qty: 2, unit: "Bags", low: 1, updated: 1, v: 1 } }],
});

const bin = (a, n) => (a.bin(n) || { d: {} }).d;
const lastLog = (a) => { const l = a.logs(); return l[l.length - 1] || { d: {} }; };
const set = (a, id, v) => { const el = a.$(`#${id}`) || a.w.document.getElementById(id); if (!el) throw new Error(`no #${id}`); el.value = v; el.dispatchEvent(new a.w.Event("input", { bubbles: true })); el.dispatchEvent(new a.w.Event("change", { bubbles: true })); return el.value; };
const clickId = async (a, id, ms = 200) => { const el = a.$(`#${id}`) || a.w.document.getElementById(id); if (!el) throw new Error(`no #${id}`); el.click(); await tick(ms); };

// ---- the fields: [area, label, id, how to open, extra fills, how to save, what was stored] ----
const editBin = (id, read) => ({ open: async (a) => { await a.open("Dairy Cow"); await a.click("#editbtn", 100); }, pre: id === "ed_qdays" ? (a) => { a.$("#ed_q").checked = true; } : null, save: (a) => clickId(a, "edsave", 250), read: read || ((a) => bin(a, "Dairy Cow")[id.replace(/^ed_/, "")]) });
const logEv = (ev, id, read) => ({ open: async (a) => { await a.open("Dairy Cow"); set(a, "ev", ev); await tick(60); }, save: (a) => clickId(a, "logbtn", 300), read: read || ((a) => ({ entry: lastLog(a).d, count: bin(a, "Dairy Cow").count })) });
const FIELDS = [
  // Add Species
  ...[["newname", "Name"], ["newcount", "Rough Count"], ["newsize", "Starter Size"], ["newprice", "Starter Price"]].map(([id, label]) => ({ area: "Add Species", label, id,
    open: async (a) => { await a.closeAll(); await a.click("#addbtn", 100); if (id !== "newname") set(a, "newname", "Rubber Ducky"); },
    save: (a) => clickId(a, "addgo", 400),
    read: (a) => { const nb = a.bins().filter((x) => !["Dairy Cow", "Zebra"].includes(x.name)); return nb.map((x) => ({ name: x.name, count: x.d.count, countNote: x.d.countNote, starterSize: x.d.starterSize, starterPrice: x.d.starterPrice })); } })),
  // Edit Bin
  { area: "Edit Bin", label: "Name", id: "ed_name", ...editBin("ed_name", (a) => a.bins().map((x) => x.name)) },
  { area: "Edit Bin", label: "Count", id: "ed_count", ...editBin("ed_count", (a) => { const d = bin(a, "Dairy Cow"); return { count: d.count, countNote: d.countNote, shown: a.L.binCount ? a.L.binCount(d) : null }; }) },
  { area: "Edit Bin", label: "Added", id: "ed_added", ...editBin("ed_added") },
  { area: "Edit Bin", label: "Starter Size", id: "ed_starterSize", ...editBin("ed_starterSize") },
  { area: "Edit Bin", label: "Starter Price", id: "ed_starterPrice", ...editBin("ed_starterPrice") },
  { area: "Edit Bin", label: "Notes", id: "ed_notes", ...editBin("ed_notes") },
  { area: "Edit Bin", label: "Quarantine Days", id: "ed_qdays", ...editBin("ed_qdays", (a) => bin(a, "Dairy Cow").quarantine) },
  { area: "Edit Bin", label: "Line", id: "ed_line", ...editBin("ed_line") },
  { area: "Edit Bin", label: "Generation", id: "ed_gen", ...editBin("ed_gen") },
  { area: "Edit Bin", label: "From (Breeder)", id: "ed_lineFrom", ...editBin("ed_lineFrom") },
  { area: "Edit Bin", label: "Selected For", id: "ed_selFor", ...editBin("ed_selFor") },
  ...["mist", "protein", "calcium", "topup"].map((k) => ({ area: "Edit Bin", label: `${k} Every`, id: `ev_${k}`, ...editBin(`ev_${k}`, (a) => (bin(a, "Dairy Cow").every || {})[k]) })),
  { area: "Edit Bin", label: "Temp Low (Guide Target)", id: "gt_lo", ...editBin("gt_lo", (a) => bin(a, "Dairy Cow").tgt) },
  { area: "Edit Bin", label: "Temp High (Guide Target)", id: "gt_hi", ...editBin("gt_hi", (a) => bin(a, "Dairy Cow").tgt) },
  // Log Something on a bin
  { area: "Log", label: "Count Update: New Count", id: "qty", ...logEv("Count Update", "qty") },
  { area: "Log", label: "Treatment: Days", id: "qty", ...logEv("Treatment", "qty") },
  { area: "Log", label: "Split: How Many", id: "qty", ...logEv("Split", "qty"), pre: (a) => { set(a, "fsplit", "\u0001new"); } },
  { area: "Log", label: "Split: New Bin Name", id: "fsplitnew", ...logEv("Split", "fsplitnew", (a) => ({ bins: a.bins().map((x) => x.name), entry: lastLog(a).d.event })), pre: (a) => { set(a, "qty", "5"); set(a, "fsplit", "\u0001new"); } },
  { area: "Log", label: "Selected: How Many Kept", id: "qty", ...logEv("Selected", "qty") },
  { area: "Log", label: "Loss: How Many", id: "qty", ...logEv("Loss", "qty") },
  { area: "Log", label: "Protein: What Was Fed", id: "ffood", ...logEv("Protein", "ffood") },
  { area: "Log", label: "Note", id: "fnote", ...logEv("Note", "fnote") },
  // Purchase and Sale (Money)
  ...[["bwhat", "What"], ["bprice", "Price"], ["bqty", "How Many"], ["bseller", "From"], ["bplatform", "Platform"], ["bnote", "Note"]].map(([id, label]) => ({ area: "Purchase", label, id,
    open: async (a) => { await a.closeAll(); await a.tab("money"); await a.click("#buyopen", 100); if (id !== "bwhat") set(a, "bwhat", "Starter Culture"); if (id !== "bprice") set(a, "bprice", "25"); if (id !== "bqty") set(a, "bqty", "10"); set(a, "bcat", "Isopods"); set(a, "bfor", "Dairy Cow"); await tick(40); },
    save: (a) => clickId(a, "bsave", 300), read: (a) => ({ entry: lastLog(a).d, count: bin(a, "Dairy Cow").count }) })),
  ...[["swhat", "What"], ["sqty", "How Many"], ["sprice", "Price"], ["sbuyer", "Buyer"], ["splatform", "Platform"], ["sfee", "Fees"], ["snote", "Note"]].map(([id, label]) => ({ area: "Sale", label, id,
    open: async (a) => { await a.closeAll(); await a.tab("money"); await a.click("#saleopen", 100); set(a, "sfor", "Dairy Cow"); await tick(40); if (id !== "swhat") set(a, "swhat", "10ct Starter"); if (id !== "sqty") set(a, "sqty", "10"); if (id !== "sprice") set(a, "sprice", "35"); await tick(40); },
    save: async (a) => { await clickId(a, "ssave", 300); if (/Tap Save Again/.test(a.toast())) await clickId(a, "ssave", 300); }, read: (a) => ({ entry: lastLog(a).d, count: bin(a, "Dairy Cow").count }) })),
  // Supplies
  ...[["su_name", "Name"], ["su_qty", "On Hand"], ["su_unit", "Unit"], ["su_low", "Low At"], ["su_note", "Note"]].map(([id, label]) => ({ area: "Supply", label, id,
    open: async (a) => { await a.closeAll(); await a.tab("more"); await a.click("#supadd", 100); if (id !== "su_name") set(a, "su_name", "Moss"); },
    save: (a) => clickId(a, "susave", 300), read: (a) => a.lists().supplies.map((x) => ({ name: x.summary, ...JSON.parse(x.description) })).filter((x) => x.id !== "s1").map((x) => ({ name: x.name, qty: x.qty, unit: x.unit, low: x.low, note: x.note })) })),
  // Arrived (an online order)
  ...[["oalive", "Arrived Alive"], ["odoa", "Dead On Arrival"]].map(([id, label]) => ({ area: "Arrived", label, id,
    open: async (a) => { await a.closeAll(); await a.card._arrivedOpen ? 0 : 0; await a.tab("money"); const b = a.$$("button").find((x) => /Arrived/.test(x.getAttribute("aria-label") || x.textContent)); if (!b) { await a.click("#moneyopen", 120); const c = a.$$("button").find((x) => /On Order/.test(x.textContent)); if (c) await a.click(c, 120); } const d = a.$$("button").find((x) => /^Arrived/.test(x.getAttribute("aria-label") || "")); if (!d) throw new Error("no Arrived button"); await a.click(d, 120); if (id !== "oalive") set(a, "oalive", "10"); },
    save: (a) => clickId(a, "oarrsave", 300), read: (a) => ({ entry: lastLog(a).d.event + " " + show(lastLog(a).d.qty), count: bin(a, "Dairy Cow").count }) })),
  // Room temperature (the app's own sheet)
  ...[["rt_t", "Temperature"], ["rt_h", "Humidity"]].map(([id, label]) => ({ area: "Room Reading", label, id,
    open: async (a) => { await a.closeAll(); a.w.IsoRoom.open(a.card); await tick(80); if (id !== "rt_t") set(a, "rt_t", "75"); },
    save: (a) => clickId(a, "rt_save", 200), read: (a) => (a.w.IsoRoom.latest() || null) })),
  // Buyer Book
  { area: "Buyer Book", label: "Name", id: "bb_new", open: async (a) => { await a.closeAll(); a.w.ARC.ISOBREED.open(a.card, "buyers"); await tick(120); }, save: (a) => clickId(a, "bb_add", 250), read: (a) => Object.values((a.w.ARC.ISOSELL.book().b) || {}).map((x) => x.name) },
  { area: "Buyer Book", label: "Waiting For", id: "bb_newwant", open: async (a) => { await a.closeAll(); a.w.ARC.ISOBREED.open(a.card, "buyers"); await tick(120); set(a, "bb_new", "Kim"); }, save: (a) => clickId(a, "bb_add", 250), read: (a) => Object.values((a.w.ARC.ISOSELL.book().b) || {}).map((x) => ({ name: x.name, wants: (x.wants || []).map((w) => w.what) })) },
  { area: "Buyer Book", label: "Waitlist How Many", id: "bb_n", open: async (a) => { await a.closeAll(); a.w.ARC.ISOBREED.open(a.card, "buyers"); await tick(120); set(a, "bb_new", "Kim"); await clickId(a, "bb_add", 250); set(a, "bb_what", "Dairy Cow"); }, save: (a) => clickId(a, "bb_want", 250), read: (a) => Object.values((a.w.ARC.ISOSELL.book().b) || {}).map((x) => (x.wants || []).map((w) => ({ what: w.what, n: w.n }))) },
];

(async () => {
  const rows = [];
  const a = await app();
  for (const f of FIELDS) {
    if (only && !`${f.area} ${f.label} ${f.id}`.toLowerCase().includes(only.toLowerCase())) continue;
    const junk = f.junk || JUNK;
    for (const v of junk) {
      let toast = "", stored = null, typed = null, err = "", hp = [];
      try {
        await a.seed(BASE());
        if (a.A.buyersSave) await a.A.buyersSave({ v: 1, b: {} });
        if (a.A.roomSave) await a.A.roomSave({ v: 1, readings: [] });
        await f.open(a); if (f.pre) f.pre(a);
        const before = JSON.stringify([a.lists(), a.w.IsoRoom && a.w.IsoRoom.load(), a.w.ARC.ISOSELL && a.w.ARC.ISOSELL.book()]);
        typed = set(a, f.id, v); await tick(30);
        await f.save(a);
        toast = a.toast();
        stored = f.read(a);
        const after = JSON.stringify([a.lists(), a.w.IsoRoom && a.w.IsoRoom.load(), a.w.ARC.ISOSELL && a.w.ARC.ISOSELL.book()]);
        if (after !== before && !/^⚠️/.test(toast)) hp = await health(a, { names: ["Dairy Cow"] });
        else if (after !== before) hp = ["(saved although the toast warned)", ...(await health(a, { names: ["Dairy Cow"] }))];
      } catch (e) { err = e.message; }
      const r = { area: f.area, label: f.label, id: f.id, junk: v, typed, toast, stored, err, health: hp };
      rows.push(r);
      console.log(`${f.area} · ${f.label} · ${show(v)}${typed !== v && typed != null ? ` (box took ${show(typed)})` : ""} → ${err ? `ERROR ${err}` : `toast ${show(toast)} · stored ${show(stored)}`}${hp.length ? ` · DOWNSTREAM ${hp.join(" | ")}` : ""}`);
    }
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `d9L-fields${only ? "-" + only.replace(/\W+/g, "_") : ""}.json`), JSON.stringify(rows, null, 1));
  process.exit(0);
})();
