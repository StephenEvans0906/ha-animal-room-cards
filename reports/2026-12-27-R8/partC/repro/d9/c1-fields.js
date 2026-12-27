// D9 part C, step 1: every field a person can type or pick in Corkbark (apps/reptile), each fed junk through the real
// sheets (open the sheet by its own data-act, type into the box, tap Save). For each try: the sheet's error (or toast),
// whether the sheet closed, and what was stored. Output: out/c1-fields.txt (one line per try) and out/c1-fields.json.
// Run: REPO=<checkout> node c1-fields.js
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, act, snap, diff, sherr, sheetOpen, sleep } = L;
const NUM = ["abc", "75g", "1,5", "½", "-3", "0", "99999999", "🐍", "   ", "12/26", "4\n5", "0x10", "1e3", "1 5"];
const TEXT = ["🐍🦎", "   ", "line1\nline2", "<b>x</b>", "x".repeat(3000)];
const DATE = ["12/26", "2026-02-30", "2099-01-01", "1900-01-01", "2026-12-20"];
const today = "2026-12-24";
let N = 0;
const base = () => seedStore({
  animals: [
    item("Rex", { id: "rex", name: "Rex", species: "Ball Python", group: "snake", sex: "Male", stage: "adult", feedDays: 7, acquired: "2025-01-01", freezerItem: "small_rat", updated: 1, v: 1 }, "u-rex"),
    item("Ruby", { id: "ruby", name: "Ruby", species: "Leopard Gecko", group: "lizard", sex: "Female", stage: "adult", feedDays: 3, acquired: "2025-01-01", updated: 1, v: 1 }, "u-ruby"),
  ],
  freezer: [item("Small Rat", { id: "small_rat", name: "Small Rat", low: 2, grams: 40, updated: 1, v: 1 }, "u-fz")],
  log: [
    item("2026-12-01 · Freezer · Bought 10 · Small Rat", { id: "l-buy", type: "freezer", item: "small_rat", kind: "buy", qty: 10, price: 20, date: "2026-12-01", sortKey: Date.parse("2026-12-01T12:00:00Z"), ts: 1 }, "u-lbuy"),
    item("2026-12-10 · Rex · Weighed · 1500 g", { id: "l-w", animalId: "rex", type: "weight", grams: 1500, date: "2026-12-10", sortKey: Date.parse("2026-12-10T12:00:00Z"), ts: 2 }, "u-lw"),
    item("2026-12-11 · Rex · Fed · Small Rat", { id: "l-f", animalId: "rex", type: "feed", prey: "Small Rat", preyG: 40, freezerItem: "small_rat", date: "2026-12-11", sortKey: Date.parse("2026-12-11T12:00:00Z"), ts: 3 }, "u-lf"),
    item("2026-12-12 · General · Sale · Hatchling", { id: "l-s", type: "sale", what: "Hatchling", price: 100, count: 1, cat: "Animal", buyer: "Sam", date: "2026-12-12", sortKey: Date.parse("2026-12-12T12:00:00Z"), ts: 4 }, "u-ls"),
    item("2026-12-13 · Rex · Medication · Baytril", { id: "l-m", animalId: "rex", type: "med", what: "Baytril", doseMl: 0.2, date: "2026-12-13", sortKey: Date.parse("2026-12-13T12:00:00Z"), ts: 5 }, "u-lm"),
    item("2026-12-14 · Rex · Temp / Humidity", { id: "l-r", animalId: "rex", type: "reading", tempF: 88, rh: 60, night: false, date: "2026-12-14", sortKey: Date.parse("2026-12-14T12:00:00Z"), ts: 6 }, "u-lr"),
  ],
  settings: { pro: true },
});
const tap = async (T, sel) => { const b = T.$(`#sheethost ${sel}`); if (b) { b.click(); await sleep(30); } };
// cases: [group, label, open [act, data], field id, junk set, prep(T, n), getter(changes) → stored value]
const nm = () => `Tst${++N}`;
const anim = (changes) => { const c = changes.find((x) => x.list === "animals"); return c ? c.after : null; };
const logRec = (changes) => { const c = changes.find((x) => x.list === "log"); return c ? c.after : null; };
const fzRec = (changes) => { const c = changes.find((x) => x.list === "freezer"); return c ? c.after : null; };
const supRec = (changes) => { const c = changes.find((x) => x.list === "supplies"); return c ? c.after : null; };
const k = (o, p) => { if (!o) return undefined; let v = o; for (const s of p.split(".")) { if (v == null) return undefined; v = v[s]; } return v; };
const addA = (f, set, pathKey, extra) => ["Add An Animal", f, ["addanimal", {}], f, set, async (T) => { if (f !== "a_name") T.fill("a_name", nm()); if (extra) await extra(T); }, (c) => k(anim(c), pathKey)];
const editA = (f, set, pathKey, extra) => ["Edit Animal (Rex)", f, ["editanimal", { id: "rex" }], f, set, async (T) => { if (extra) await extra(T); }, (c) => k(anim(c), pathKey)];
const logK = (kind, f, set, pathKey, extra, who = "rex") => [`Log ${kind}`, f, ["log", { kind, id: who }], f, set, async (T) => { if (extra) await extra(T); }, (c) => k(logRec(c), pathKey)];
const elog = (uid, f, set, pathKey) => [`Edit Entry (${uid})`, f, ["editlog", { uid }], f, set, null, (c) => k(logRec(c), pathKey)];
const CASES = [
  addA("a_name", TEXT, "name"), addA("a_species", TEXT, "species"), addA("a_feed", NUM, "feedDays"), addA("a_prey", TEXT, "prey"),
  addA("a_morph", TEXT, "morph"), addA("a_enc", TEXT, "enclosure"), addA("a_src", TEXT, "source"), addA("a_notes", TEXT, "notes"),
  addA("a_paid", NUM, "__paid"), addA("a_acq", DATE, "acquired"), addA("a_hatch", DATE, "hatched"),
  addA("a_care_mist", NUM, "care.mist"), addA("a_care_soak", NUM, "care.soak"),
  addA("a_own_e0", NUM, "careOwn.0.every", async (T) => T.fill("a_own_n0", "Outdoor Time")), addA("a_own_n0", TEXT, "careOwn.0.name", async (T) => T.fill("a_own_e0", "7")),
  addA("a_t_tDay_0", NUM, "tgt.tDay", async (T) => T.fill("a_t_tDay_1", "90")), addA("a_t_rhDay_1", NUM, "tgt.rhDay", async (T) => T.fill("a_t_rhDay_0", "50")),
  addA("a_t_bask_0", NUM, "tgt.bask", async (T) => T.fill("a_t_bask_1", "95")), addA("a_t_water_0", NUM, "tgt.water", async (T) => T.fill("a_t_water_1", "80")),
  addA("a_pp_0", NUM, "preyPct", async (T) => T.fill("a_pp_1", "15")),
  addA("a_gevery0", NUM, "gear.0.every", async (T) => T.fill("a_gear0", "UVB Bulb")), addA("a_gear0", TEXT, "gear.0.name", async (T) => T.fill("a_gevery0", "180")),
  addA("a_qdays", NUM, "qDays", async (T) => T.fill("a_qsince", "2026-12-01")), addA("a_qsince", DATE, "qSince"),
  editA("a_feed", NUM, "feedDays"), editA("a_name", TEXT, "name"), editA("a_notes", TEXT, "notes"), editA("a_acq", DATE, "acquired"), editA("a_t_tNight_0", NUM, "tgt.tNight", async (T) => T.fill("a_t_tNight_1", "80")),
  logK("feed", "f_preyg", NUM, "preyG"), logK("feed", "f_prey", TEXT, "prey"), logK("feed", "f_date", DATE, "date"), logK("feed", "f_note", TEXT, "note"),
  logK("feed", "f_cnt", NUM, "count", null, "ruby"),
  logK("weight", "f_g", NUM, "grams"), logK("weight", "f_len", NUM, "lengthIn", async (T) => T.fill("f_g", "1600")),
  logK("reading", "f_tf", NUM, "tempF"), logK("reading", "f_rh", NUM, "rh"),
  logK("med", "f_dose", NUM, "doseMl", async (T) => T.fill("f_what", "Baytril")), logK("med", "f_days", NUM, "days", async (T) => T.fill("f_what", "Baytril")), logK("med", "f_what", TEXT, "what"),
  logK("vet", "f_para", TEXT, "parasite", async (T) => tap(T, '[data-act="pickfecal"][data-v="pos"]')),
  logK("pair", "f_what", TEXT, "what"),
  ["Purchase", "m_price", ["purchase", {}], "m_price", NUM, async (T) => T.fill("m_what", "Hide"), (c) => k(logRec(c), "price")],
  ["Purchase", "m_count", ["purchase", {}], "m_count", NUM, async (T) => { T.fill("m_what", "Hide"); T.fill("m_price", "5"); }, (c) => k(logRec(c), "count")],
  ["Purchase", "m_what", ["purchase", {}], "m_what", TEXT, async (T) => T.fill("m_price", "5"), (c) => k(logRec(c), "what")],
  ["Purchase", "m_date", ["purchase", {}], "m_date", DATE, async (T) => { T.fill("m_what", "Hide"); T.fill("m_price", "5"); }, (c) => k(logRec(c), "date")],
  ["Sale", "m_fee", ["sale", {}], "m_fee", NUM, async (T) => { T.fill("m_what", "Hatchling"); T.fill("m_price", "100"); }, (c) => k(logRec(c), "fee")],
  ["Sale", "m_buyer", ["sale", {}], "m_buyer", TEXT, async (T) => { T.fill("m_what", "Hatchling"); T.fill("m_price", "100"); }, (c) => k(logRec(c), "buyer")],
  ["Sale", "m_track", ["sale", {}], "m_track", TEXT, async (T) => { T.fill("m_what", "Hatchling"); T.fill("m_price", "100"); await tap(T, '[data-act="shipshow"]'); }, (c) => k(logRec(c), "ship.track")],
  ["Add Feeder Size", "z_name", ["fzadd", {}], "z_name", TEXT, null, (c) => k(fzRec(c), "name")],
  ["Add Feeder Size", "z_low", ["fzadd", {}], "z_low", NUM, async (T) => T.fill("z_name", nm()), (c) => k(fzRec(c), "low")],
  ["Add Feeder Size", "z_qty", ["fzadd", {}], "z_qty", NUM, async (T) => T.fill("z_name", nm()), (c) => k(logRec(c), "qty")],
  ["Add Feeder Size", "z_grams", ["fzadd", {}], "z_grams", NUM, async (T) => T.fill("z_name", nm()), (c) => k(fzRec(c), "grams")],
  ["Bought (Freezer)", "z_qty", ["fzbuy", { id: "small_rat" }], "z_qty", NUM, null, (c) => k(logRec(c), "qty")],
  ["Bought (Freezer)", "z_price", ["fzbuy", { id: "small_rat" }], "z_price", NUM, async (T) => T.fill("z_qty", "5"), (c) => k(logRec(c), "price")],
  ["Recount (Freezer)", "z_qty", ["fzcount", { id: "small_rat" }], "z_qty", NUM, null, (c) => k(logRec(c), "qty")],
  ["Add Supply", "u_name", ["supadd", {}], "u_name", TEXT, null, (c) => k(supRec(c), "name")],
  ["Add Supply", "u_exp", ["supadd", {}], "u_exp", DATE, async (T) => T.fill("u_name", nm()), (c) => k(supRec(c), "expires")],
  elog("u-lw", "e_g", NUM, "grams"), elog("u-lw", "e_date", DATE, "date"), elog("u-lf", "e_preyg", NUM, "preyG"), elog("u-ls", "e_price", NUM, "price"),
  elog("u-ls", "e_count", NUM, "count"), elog("u-ls", "e_fee", NUM, "fee"), elog("u-lbuy", "e_qty", NUM, "qty"), elog("u-lm", "e_dose", NUM, "doseMl"), elog("u-lr", "e_tf", NUM, "tempF"), elog("u-lr", "e_rh", NUM, "rh"), elog("u-lw", "e_note", TEXT, "note"),
  ["Add Bulb (UVB)", "b_mon", ["bulbadd", { id: "rex" }], "b_mon", NUM, async (T) => T.fill("b_date", "2026-12-01"), (c) => JSON.stringify(k(anim(c), "bulbs"))],
  ["Add Bulb (UVB)", "b_str", ["bulbadd", { id: "rex" }], "b_str", TEXT, async (T) => T.fill("b_date", "2026-12-01"), (c) => k(anim(c), "bulbs.0.strength")],
  ["Start Brumation", "b_note", ["brumstart", { id: "rex" }], "b_note", TEXT, async (T) => T.fill(T.$("#b_start") ? "b_start" : "b_end", "2026-12-21"), (c) => k(logRec(c), "note")],
  ["Vet Contact", "v_phone", ["vetinfo", { id: "rex" }], "v_phone", TEXT.concat(["abc", "555-0100 ext 2"]), null, null],
  ["Vet Contact", "v_name", ["vetinfo", { id: "rex" }], "v_name", TEXT, null, null],
  ["For Sale", "fs_price", ["forsale", { id: "rex" }], "fs_price", NUM, null, (c) => k(anim(c), "forSale.price")],
  ["For Sale", "fs_note", ["forsale", { id: "rex" }], "fs_note", TEXT, null, (c) => k(anim(c), "forSale.note")],
  ["Add Culture", "cf_restart", ["cfadd", {}], "cf_restart", NUM, null, null],
  ["Add Culture", "cf_care", ["cfadd", {}], "cf_care", NUM, null, null],
  ["Add Culture", "cf_name", ["cfadd", {}], "cf_name", TEXT, null, null],
  ["Log Clutch", "b_count", ["brclutchnew", { id: "ruby" }], "b_count", NUM, null, (c) => k(logRec(c), "count")],
  ["Log Clutch", "b_incf", ["brclutchnew", { id: "ruby" }], "b_incf", NUM, async (T) => T.fill("b_count", "2"), (c) => k(logRec(c), "incF")],
  ["Log Clutch", "b_incrh", ["brclutchnew", { id: "ruby" }], "b_incrh", NUM, async (T) => T.fill("b_count", "2"), (c) => k(logRec(c), "incRh")],
  ["Log Clutch", "b_good", ["brclutchnew", { id: "ruby" }], "b_good", NUM, async (T) => T.fill("b_count", "2"), (c) => k(logRec(c), "good")],
];
const short = (v) => { const s = v === undefined ? "(not saved)" : JSON.stringify(v); return s.length > 70 ? s.slice(0, 60) + `…(${s.length})` : s; };
(async () => {
  const lines = [], rows = [];
  for (const [group, label, [a, data], fid, set, prep, get] of CASES) {
    const T = await L.boot({ store: base() }); process.stderr.write(`${group} ${label}\n`);
    for (const junk of set) {
      await act(T, "close"); await act(T, a, data, 60);
      if (!sheetOpen(T)) { lines.push(`${group} ${label}: sheet didn't open (${T.sheet().slice(0, 80)})`); break; }
      const settings0 = JSON.stringify(T.R.db.settings);
      if (prep) { try { await prep(T); } catch (e) { lines.push(`${group} ${label} ${JSON.stringify(junk)}: prep failed ${e.message}`); continue; } }
      const el = T.w.document.getElementById(fid);
      if (!el) { lines.push(`${group} ${label}: no field ${fid}`); break; }
      el.value = junk; el.dispatchEvent(new T.w.Event("input", { bubbles: true }));
      const shown = el.value;
      const s0 = snap(T), t0 = T.toasts.length;
      const sv = T.$('#sheethost [data-act="save"]'); if (!sv) { lines.push(`${group} ${label} ${JSON.stringify(junk)}: no Save button after prep (${T.sheet().slice(0, 100)})`); continue; }
      sv.click(); await sleep(60);
      const err = sherr(T), closed = !sheetOpen(T), ch = diff(s0, snap(T));
      let stored = get ? get(ch) : undefined;
      if (!get) { const st = JSON.stringify(T.R.db.settings); stored = st === settings0 ? undefined : JSON.parse(st); if (stored) stored = fid.startsWith("v_") ? stored.sitter && stored.sitter.vet : stored.cultures && stored.cultures.slice(-1)[0] && { name: stored.cultures.slice(-1)[0].name, restart: stored.cultures.slice(-1)[0].restart, care: stored.cultures.slice(-1)[0].care }; }
      const toast = T.toasts.slice(t0).join(" | ");
      const r = { group, field: label, junk, shown, err, toast, closed, stored };
      rows.push(r);
      lines.push(`${group} · ${label} · ${JSON.stringify(junk.length > 20 ? junk.slice(0, 12) + "…" : junk)} (box: ${JSON.stringify(shown.length > 20 ? shown.slice(0, 12) + "…" : shown)}) → ${err ? "REFUSED " + err : closed ? "SAVED" : "OPEN"}${toast ? " · toast " + toast.slice(0, 90) : ""} · stored ${short(stored)}`);
    }
    if (T.errors.length) lines.push(`   errors: ${T.errors.slice(0, 3).join(" / ").slice(0, 300)}`);
  }
  const out = path.join(__dirname, "..", "..", "out", "d9"); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "c1-fields.txt"), lines.join("\n") + "\n");
  fs.writeFileSync(path.join(out, "c1-fields.json"), JSON.stringify(rows.map((r) => ({ ...r, stored: short(r.stored) }))));
  console.log(lines.length + " lines");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
