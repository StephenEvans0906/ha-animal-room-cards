// Z4 step 1: make realistic local data and a Full Backup with an OLDER build, the way a person would.
// Boots build N's real phone app shell (index.html + its eight scripts, from OUT/b<N> or `git show`) on an empty phone in
// local mode, then through its own buttons: adds 4 tanks (livestock, gear, a dose; build 82: a free-text Plants note;
// 83+: plants in Edit Tank's Plants section), logs ~2 weeks of ordinary things (feeds, dose, test, WC, filter clean, trim,
// loss, birth, sale with buyer, Move out of quarantine, purchase, supply), changes counts in Edit Tank (a number, a "lots",
// a rename), backdates one entry with Edit Entry, deletes one, archives a tank; 83+: photos (tank, row, plant), a
// treatment course, a quarantine tank. Then ⬇️ Export → Full Backup → Share.
// Writes OUT/out/state-b<N>.json (the phone's files + its photo store, i.e. the "local data") and OUT/out/backup-b<N>.json.
// Run: REPO=<checkout> node OUT/repro/make.js 82|83|84|85
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { act, set, click, clickSel, openTank, tick, say, P, J } = L;
const N = process.argv[2] === "new" ? "new" : Number(process.argv[2] || 82);

const NOTE_PLANTED = `Background plants:
1. Rotala rotundifolia (from the club auction)
2. Ludwigia sp. 'Super Red'
Mid: Cryptocoryne wendtii (brown), Java fern (Windelov) on the trunk
Front: Monte Carlo carpet
Floating: salvinia`;
const NOTE_SHRIMP = `Java moss, Subwassertang
Marimo balls x4`;

(async () => {
  const read = L.buildReader(N);
  L.setClock("2026-12-01T09:00:00");
  const h = await L.boot({ read, files: {}, label: `build ${N}` });
  const hasPhotos = !!(h.w.ARC && h.w.ARC.photos);
  const hasPl2 = /plants2/.test(read("cards/animal-room-cards.js"));
  say(`build ${N} (${L.BUILDS[N] || "REPO"}) photos=${hasPhotos} plants2=${hasPl2}`);
  const miss = [];
  const tryAct = async (name, fn, o) => { const r = await act(h, name, fn, o); if (r.err) miss.push(`${name}: ${r.err.message}`); return r; };
  const closeAll = async () => { for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(); } };
  const open = async (tank) => { await closeAll(); openTank(h, tank); await tick(); };
  const addRow = async (kind, vals) => { clickSel(h, `[data-addrow="${kind}"]`); await tick(20); const row = [...h.R().querySelectorAll(`#rows_${kind} .erow`)].pop(); for (const [cls, v] of Object.entries(vals)) { const el = row.querySelector("." + cls); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); } };
  const addPlant = async (name, cells, tags = []) => {
    click(h, "pl_add"); await tick(30);
    set(h, "pl_name", name);
    for (const c of cells) { clickSel(h, `[data-plcell="${c}"]`); await tick(10); }
    for (const t of tags) { clickSel(h, `[data-pltag="${t}"]`); await tick(10); }
    click(h, "pl_done"); await tick(30);
  };

  const addTank = async (name, { plants, plants2, livestock = [], gear = [], doses = [], wcDays, quarantine }) => {
    await tryAct(`Add tank ${name}`, async () => {
      click(h, h.$("firsttank") ? "firsttank" : "addtankbtn"); await tick();
      if (h.$("wcq7")) click(h, "wcq7");
      set(h, "ed_name", name);
      if (wcDays != null && h.$("ed_wcDays")) set(h, "ed_wcDays", String(wcDays));
      for (const [n, c] of livestock) await addRow("ls", { "r-name": n, "r-count": String(c) });
      for (const [n, every] of gear) await addRow("gear", { "r-name": n, "r-every": String(every) });
      for (const [what, amt] of doses) await addRow("dose", { "r-name": what, "r-amt": String(amt) });
      if (plants && h.$("ed_plants")) set(h, "ed_plants", plants);
      if (plants2 && h.$("pl_add")) for (const p of plants2) await addPlant(...p);
      if (quarantine && h.$("ed_quarantine")) { h.$("ed_quarantine").checked = true; h.$("ed_quarantine").dispatchEvent(new h.w.Event("change", { bubbles: true })); if (h.$("ed_qDays")) set(h, "ed_qDays", "21"); }
      click(h, "edsave");
    }, { wait: 400 });
  };
  await addTank("Planted 40", { plants: NOTE_PLANTED, plants2: [["Rotala rotundifolia", ["bl", "bc"]], ["Java Fern", ["ml"], ["wood"]], ["Salvinia", [], ["floating"]]], livestock: [["Neon Tetra", 12], ["Otocinclus", 3]], gear: [["Sponge Filter", 30]], doses: [["Easy Green", 2]], wcDays: 7 });
  await addTank("Shrimp 10", { plants: NOTE_SHRIMP, plants2: [["Java Moss", ["fc"], ["wood"]]], livestock: [["Cherry Shrimp", 20], ["Nerite Snail", 2]], wcDays: 14 });
  await addTank("Quarantine 5", { livestock: [["Harlequin Rasbora", 8]], wcDays: 3, quarantine: true });
  await addTank("Old 20", { livestock: [["Zebra Danio", 5]], wcDays: 7 });

  const logIn = async (tank, name, fn) => { await open(tank); await tryAct(`${tank}: ${name}`, fn, { wait: 300 }); await closeAll(); };
  const form = async (ev, f = {}) => {
    set(h, "ev", ev, "change"); await tick();
    if (f.what != null && (h.$("f_what_sel") || h.$("f_what"))) { if (h.$("f_what_sel")) { const ok = [...h.$("f_what_sel").options].some((o) => o.value === f.what); set(h, "f_what_sel", ok ? f.what : "__other__", "change"); await tick(); if (!ok) set(h, "f_what", f.what); } else set(h, "f_what", f.what); }
    for (const k of ["count", "price", "buyer", "pct", "amount", "days"]) if (f[k] != null && h.$("f_" + k)) set(h, "f_" + k, String(f[k]));
    if (f.note && h.$("fnote")) set(h, "fnote", f.note);
    if (f.date && h.$("fdate")) set(h, "fdate", f.date);
    click(h, "logbtn");
  };
  const days = ["2026-12-02", "2026-12-04", "2026-12-06", "2026-12-08", "2026-12-10", "2026-12-12"];
  for (const [i, day] of days.entries()) {
    L.setClock(`${day}T08:30:00`);
    await logIn("Planted 40", "🍽️ Fed", () => clickSel(h, "[data-feed]"));
    await logIn("Shrimp 10", "🍽️ Fed", () => clickSel(h, "[data-feed]"));
    if (i % 2 === 1) await logIn("Planted 40", "🧪 Easy Green", () => clickSel(h, "[data-dose]"));
  }
  L.setClock("2026-12-06T18:00:00");
  await logIn("Planted 40", "📊 Test (nitrate 20, pH 6.8)", async () => { clickSel(h, "[data-test]"); await tick(); if (h.$("f_p_no3")) set(h, "f_p_no3", "20"); if (h.$("f_p_ph")) set(h, "f_p_ph", "6.8"); click(h, "logbtn"); });
  await logIn("Planted 40", "💧 30% WC", () => clickSel(h, '[data-wc="30"]'));
  await logIn("Planted 40", "🧽 Filter (all)", () => clickSel(h, '[data-ft="filter"]'));
  await logIn("Planted 40", "✂️ Trim Rotala", async () => {
    const tf = h.R().querySelector("[data-trimform]");
    if (tf) { tf.click(); await tick(); const b = [...h.R().querySelectorAll("[data-trimpl]")].find((x) => /Rotala/.test(x.textContent)); if (b) { b.click(); await tick(); } if (h.$("fnote")) set(h, "fnote", "20 stems to the club"); click(h, "logbtn"); }
    else await form("trim", { what: "Rotala", note: "20 stems to the club" });
  });
  await logIn("Planted 40", "Loss: 1 Neon Tetra", () => form("loss", { what: "Neon Tetra", count: 1 }));
  L.setClock("2026-12-08T19:00:00");
  await logIn("Shrimp 10", "Birth: 15 Cherry Shrimp", () => form("birth", { what: "Cherry Shrimp", count: 15 }));
  await logIn("Shrimp 10", "Sale: 5 Cherry Shrimp to Club, $15", () => form("sale", { what: "Cherry Shrimp", count: 5, price: 15, buyer: "Club" }));
  if (hasPhotos) await logIn("Quarantine 5", "💊 Treatment Paraguard 7 days", async () => { clickSel(h, "[data-treat]"); await tick(); await form("treat", { what: "Paraguard", days: 7, amount: 5, date: "2026-12-08" }); });
  L.setClock("2026-12-10T19:00:00");
  await open("Quarantine 5");
  await tryAct("Quarantine 5: ↪️ Move 4 Harlequin Rasbora → Planted 40", async () => {
    click(h, "movebtn"); await tick();
    const dest = [...h.$("mv_dest").options].find((x) => /Planted/.test(x.textContent)); set(h, "mv_dest", dest.value, "change"); await tick();
    const what = h.$("mv_what") && [...h.$("mv_what").options].find((x) => /Rasbora/.test(x.textContent)); if (what) set(h, "mv_what", what.value, "change"); await tick();
    set(h, "mv_count", "4"); const t0 = h.toasts.length; click(h, "mvsave"); await tick(300);
    if (h.toasts.slice(t0).some((x) => /Move Anyway/.test(x)) && h.$("mvsave")) click(h, "mvsave"); // the quarantine warning: tap again
  }, { wait: 400 });
  await closeAll();
  await tryAct("Purchase: Seachem Flourish $12.99", async () => { click(h, "buyopen"); await tick(); if (h.$("bwhat_sel")) { set(h, "bwhat_sel", "__other__", "change"); await tick(); } set(h, "bwhat", "Seachem Flourish"); set(h, "bprice", "12.99"); click(h, "bsave"); }, { wait: 400 });
  await closeAll();
  await tryAct("Supply: Seachem Prime, 1, low at 1", async () => { click(h, "supadd"); await tick(); set(h, "sp_name", "Seachem Prime"); set(h, "sp_qty", "1"); set(h, "sp_low", "1"); click(h, "spsave"); }, { wait: 400 });
  await closeAll();

  // Edit Tank: Otocinclus 3 → 5, Cherry Shrimp → "lots", Nerite Snail → Nerite (rename)
  L.setClock("2026-12-11T20:00:00");
  const editRows = async (tank, fn) => { await open(tank); await tryAct(`${tank}: ✏️ Edit Tank`, async () => { click(h, "editbtn"); await tick(); await fn(); click(h, "edsave"); }, { wait: 400 }); await closeAll(); };
  const rowEl = (name) => [...h.R().querySelectorAll("#rows_ls .erow")].find((r) => r.querySelector(".r-name").value === name);
  const setRow = (name, cls, v) => { const el = rowEl(name).querySelector("." + cls); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); };
  await editRows("Planted 40", () => setRow("Otocinclus", "r-count", "5"));
  await editRows("Shrimp 10", () => setRow("Nerite Snail", "r-name", "Nerite"));
  await editRows("Shrimp 10", () => setRow("Cherry Shrimp", "r-count", "lots")); // refused by some builds (whole numbers only)

  // Edit Entry: backdate the Neon Loss one day; delete one feed (tap ✕ twice)
  await open("Planted 40");
  await tryAct("Planted 40: Edit Entry: Loss → 2026-12-05", async () => {
    const e = [...h.R().querySelectorAll("[data-editlog]")].find((b) => /Loss/.test(b.closest(".logline").textContent)); e.click(); await tick();
    set(h, "le_date", "2026-12-05"); click(h, "lesave");
  }, { wait: 400 });
  await closeAll(); await open("Planted 40");
  await tryAct("Planted 40: delete a Fed entry", async () => {
    const d = () => [...h.R().querySelectorAll("[data-del]")].find((b) => /Fed/.test(b.closest(".logline").textContent));
    const b = d(); const uid = b.dataset.del; b.click(); await tick(1100);
    [...h.R().querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid).click();
  }, { wait: 400 });
  await closeAll();

  // photos (83+): tank banner, Neon row, Rotala from its Tank Map history
  if (hasPhotos) {
    await open("Planted 40");
    const tb = h.R().querySelector(".phbtn[data-photo^='tank:']");
    if (tb) { h.nextPhoto = L.fileOf(h, `b${N}-planted40.jpg`); await tryAct("📷 tank photo", () => tb.click(), { wait: 300 }); }
    const nb = [...h.R().querySelectorAll(".phbtn[data-photo^='row:']")].find((b) => /Neon/.test(b.getAttribute("aria-label")));
    if (nb) { h.nextPhoto = L.fileOf(h, `b${N}-neon.jpg`); await tryAct("📷 Neon row photo", () => nb.click(), { wait: 300 }); }
    const pt = [...h.R().querySelectorAll("[data-plhist]")].find((b) => /Rotala/.test(b.textContent));
    if (pt) { pt.click(); await tick(); const pb = h.R().querySelector(".plhist .phbtn"); if (pb) { h.nextPhoto = L.fileOf(h, `b${N}-rotala.jpg`); await tryAct("📷 Rotala photo", () => pb.click(), { wait: 300 }); } }
    await closeAll();
  }
  // archive Old 20 (tap twice)
  await open("Old 20");
  await tryAct("Old 20: 🗄️ Archive (twice)", async () => { click(h, "archbtn"); await tick(1100); click(h, "archbtn"); }, { wait: 400 });
  await closeAll();

  // Export → Full Backup → Share
  L.setClock("2026-12-12T21:00:00");
  await act(h, "⬇️ Export", () => click(h, h.$("exportopen") ? "exportopen" : "moneyopen"), { expectToast: false });
  if (!h.$("ex_json") && h.$("moneyexport")) { click(h, "moneyexport"); await tick(); }
  await act(h, "Full Backup → Share", () => click(h, "ex_json"), { wait: 500 });
  const name = Object.keys(h.files).filter((k) => /^exports\/siphon-backup-.*\.json$/.test(k)).pop();
  if (!name) throw new Error("no backup file was written");
  const outDir = path.join(L.OUT, "out"); fs.mkdirSync(outDir, { recursive: true });
  const bk = h.files[name];
  fs.writeFileSync(path.join(outDir, `backup-b${N}.json`), bk);
  await closeAll();
  // the local data: the phone's files (without the export) and its photo store
  const files = {}; for (const [k, v] of Object.entries(h.files)) if (!k.startsWith("exports/")) files[k] = v;
  const state = { build: N, commit: L.BUILDS[N], files, idb: L.clone(h.idbs) };
  fs.writeFileSync(path.join(outDir, `state-b${N}.json`), J(state));
  const doc = P(bk);
  say(`\nbackup ${name}: ${(bk.length / 1024).toFixed(1)} KB, version=${doc.version}, ${doc.lists.tanks.length} tanks, ${doc.lists.log.length} log, ${doc.lists.supplies.length} supplies, ${doc.lists.deleted.length} deleted, photos=${(doc.photos || []).length}`);
  for (const t of L.tanks(h)) say(`  ${t.summary}${t.archived ? " (archived)" : ""}: ${J((t.livestock || []).map((r) => [r.name, r.count]))} plants2=${Array.isArray(t.plants2) ? t.plants2.map((p) => p.name).join("/") : "-"} note=${t.plants ? "yes" : "no"} quar=${!!t.quarantine}`);
  say(`  log types: ${J(L.logs(h).reduce((m, l) => ((m[l.type] = (m[l.type] || 0) + 1), m), {}))}`);
  say(`  steps that didn't run: ${miss.length ? "\n    " + miss.join("\n    ") : "none"}`);
  if (h.errors.length) say("page errors:", h.errors.join(" | "));
  fs.writeFileSync(path.join(outDir, `make-b${N}.txt`), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
