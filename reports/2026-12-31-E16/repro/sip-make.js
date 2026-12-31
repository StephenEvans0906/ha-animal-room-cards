// D9 part U, Siphon: make realistic data in an OLD build (the first store release) through its own screens, as a person
// would on Dec 10-20: five tanks (a 75 gal with no dimensions, a 40 Breeder with dimensions, a "20 Long" by name, a metric
// nano, a quarantine 10), livestock, gear with schedules, a dose, feeding, about ten days of logs (feeds, water changes,
// tests, filter clean, dose, loss, birth, a sale with a buyer, a purchase), a supply, an Edit Tank count change, a photo.
// Used by sip-upgrade.js and sip-twophones.js. Every step's toast is printed; a step the old build can't do is listed.
const L = require("./sip-lib.js");
const { act, set, click, clickSel, openTank, tick } = L;

async function makeOld(h, { say = console.log, photos = true } = {}) {
  const miss = [];
  const tryAct = async (name, fn, o) => { const r = await act(h, name, fn, o); if (r.err) miss.push(`${name}: ${r.err.message}`); return r; };
  const closeAll = async () => { for (let i = 0; i < 4 && (h.$("close") || h.$("tpclose")); i++) { (h.$("close") || h.$("tpclose")).click(); await tick(); } h.card()._state.open = null; h.card()._state.modal = null; await h.card()._render(); await tick(30); };
  const open = async (tank) => { await closeAll(); openTank(h, tank); await tick(80); };
  const addRow = async (kind, vals) => { clickSel(h, `[data-addrow="${kind}"]`); await tick(20); const row = [...h.R().querySelectorAll(`#rows_${kind} .erow`)].pop(); for (const [cls, v] of Object.entries(vals)) { const el = row.querySelector("." + cls); if (!el) throw new Error(`no .${cls} in ${kind} row`); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); } };
  const addTank = async (name, o) => {
    await tryAct(`Add Tank ${name}`, async () => {
      click(h, h.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(120);
      if (h.$("wcq7")) click(h, "wcq7");
      set(h, "ed_name", name);
      if (o.volume != null) set(h, "ed_volume", String(o.volume));
      if (o.unit && h.$("ed_volumeUnit")) set(h, "ed_volumeUnit", o.unit, "change");
      if (o.dims) { set(h, "ed_dimL", String(o.dims[0])); set(h, "ed_dimW", String(o.dims[1])); set(h, "ed_dimH", String(o.dims[2])); }
      for (const k of ["wcDays", "testDays", "feedDays"]) if (o[k] != null && h.$("ed_" + k)) set(h, "ed_" + k, String(o[k]));
      if (o.preset && h.$("ed_waterPreset")) set(h, "ed_waterPreset", o.preset, "change");
      for (const [n, c] of o.livestock || []) await addRow("ls", { "r-name": n, "r-count": String(c) });
      for (const [n, every] of o.gear || []) await addRow("gear", { "r-name": n, "r-every": String(every) });
      for (const [what, amt] of o.doses || []) await addRow("dose", { "r-name": what, "r-amt": String(amt) });
      if (o.quarantine && h.$("ed_quarantine")) { h.$("ed_quarantine").checked = true; h.$("ed_quarantine").dispatchEvent(new h.w.Event("change", { bubbles: true })); if (h.$("ed_qDays")) set(h, "ed_qDays", "21"); }
      click(h, "edsave");
    }, { wait: 450 });
    await closeAll();
  };
  L.setClock("2026-12-10T09:00:00");
  await addTank("Community 75", { volume: 75, wcDays: 7, testDays: 14, feedDays: 1, preset: "tropical", livestock: [["Neon Tetra", 20], ["Panda Cory", 6]], gear: [["Canister Filter", 30]], doses: [["Easy Green", 2]] });
  await addTank("Planted 40 Breeder", { volume: 40, dims: [36, 18, 16], wcDays: 7, feedDays: 1, livestock: [["Harlequin Rasbora", 12]], gear: [["Sponge Filter", 14]] });
  await addTank("20 Long Shrimp", { volume: 20, wcDays: 10, livestock: [["Cherry Shrimp", 30], ["Nerite Snail", 2]] });
  await addTank("Nano 12", { volume: 12, wcDays: 7, livestock: [["Betta", 1]] }); // (1.0.8 has gallons only: a 12 gal is no standard size)
  await addTank("Quarantine 10", { volume: 10, wcDays: 3, livestock: [["Otocinclus", 4]], quarantine: true });

  const form = async (ev, f = {}) => {
    set(h, "ev", ev, "change"); await tick();
    if (f.what != null && (h.$("f_what_sel") || h.$("f_what"))) { if (h.$("f_what_sel")) { const ok = [...h.$("f_what_sel").options].some((o) => o.value === f.what); set(h, "f_what_sel", ok ? f.what : "__other__", "change"); await tick(); if (!ok) set(h, "f_what", f.what); } else set(h, "f_what", f.what); }
    for (const k of ["count", "price", "buyer", "pct", "amount", "days"]) if (f[k] != null && h.$("f_" + k)) set(h, "f_" + k, String(f[k]));
    if (f.note && h.$("fnote")) set(h, "fnote", f.note);
    click(h, "logbtn");
  };
  const logIn = async (tank, name, fn) => { await open(tank); await tryAct(`${tank}: ${name}`, fn, { wait: 300 }); await closeAll(); };
  const logForm = async (tank, name, ev, f) => { await open(tank); await tryAct(`${tank}: ${name}`, async () => { const b = h.R().querySelector("[data-logform], #logopen, [data-logsheet]"); if (b && !h.$("ev")) { b.click(); await tick(60); } await form(ev, f); }, { wait: 300 }); await closeAll(); };
  for (const day of ["2026-12-11", "2026-12-13", "2026-12-15", "2026-12-17", "2026-12-19"]) {
    L.setClock(`${day}T08:30:00`);
    await logIn("Community 75", "🍽️ Fed", () => clickSel(h, "[data-feed]"));
    await logIn("Planted 40 Breeder", "🍽️ Fed", () => clickSel(h, "[data-feed]"));
  }
  L.setClock("2026-12-13T18:00:00");
  await logIn("Community 75", "💧 30% Water Change", () => clickSel(h, '[data-wc="30"]'));
  await logIn("Community 75", "🧪 Easy Green", () => clickSel(h, "[data-dose]"));
  await logIn("Community 75", "📊 Test (nitrate 20, pH 6.8)", async () => { clickSel(h, "[data-test]"); await tick(80); if (h.$("f_p_no3")) set(h, "f_p_no3", "20"); if (h.$("f_p_ph")) set(h, "f_p_ph", "6.8"); click(h, "logbtn"); });
  await logIn("Planted 40 Breeder", "💧 50% Water Change", () => clickSel(h, '[data-wc="50"]'));
  await logIn("Planted 40 Breeder", "🧽 Filter", () => clickSel(h, '[data-ft="filter"]'));
  L.setClock("2026-12-15T19:00:00");
  await logIn("20 Long Shrimp", "💧 10% Water Change", () => clickSel(h, '[data-wc="10"]'));
  await logForm("20 Long Shrimp", "Birth: 15 Cherry Shrimp", "birth", { what: "Cherry Shrimp", count: 15 });
  await logForm("20 Long Shrimp", "Sale: 10 Cherry Shrimp to Club, $25", "sale", { what: "Cherry Shrimp", count: 10, price: 25, buyer: "Club" });
  await logForm("Community 75", "Loss: 1 Neon Tetra", "loss", { what: "Neon Tetra", count: 1 });
  await logIn("Nano 12", "💧 30% Water Change", () => clickSel(h, '[data-wc="30"]'));
  await logIn("Quarantine 10", "💧 30% Water Change", () => clickSel(h, '[data-wc="30"]'));
  L.setClock("2026-12-16T12:00:00");
  await closeAll();
  await tryAct("Purchase: Seachem Prime $12.99", async () => { const c = h.card(); Object.assign(c._state, { modal: "buy", bcat: null, bfor: c._soleFor ? c._soleFor() : null, bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false, open: null, editing: null, editLog: null, confirmDel: null }); await c._render(); await tick(120); /* = the Money tab Purchase, openBuy in shared.js */ if (h.$("bwhat_sel")) { set(h, "bwhat_sel", "__other__", "change"); await tick(); } set(h, "bwhat", "Seachem Prime"); set(h, "bprice", "12.99"); click(h, "bsave"); }, { wait: 450 });
  await closeAll();
  await tryAct("Supply: Seachem Prime, 1 bottle, low at 1", async () => { const b = h.$("supadd"); if (!b) throw new Error("no supadd"); b.click(); await tick(120); set(h, "sp_name", "Seachem Prime"); set(h, "sp_qty", "1"); if (h.$("sp_low")) set(h, "sp_low", "1"); click(h, "spsave"); }, { wait: 450 });
  await closeAll();
  // Edit Tank: Panda Cory 6 -> 7
  L.setClock("2026-12-17T20:00:00");
  await open("Community 75");
  await tryAct("Community 75: ✏️ Edit Tank, Panda Cory 6 → 7", async () => { click(h, "editbtn"); await tick(120); const row = [...h.R().querySelectorAll("#rows_ls .erow")].find((r) => r.querySelector(".r-name").value === "Panda Cory"); const el = row.querySelector(".r-count"); el.value = "7"; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); click(h, "edsave"); }, { wait: 450 });
  await closeAll();
  if (photos && h.w.ARC && h.w.ARC.photos) {
    await open("Community 75");
    const tb = h.R().querySelector(".phbtn[data-photo^='tank:'], [data-photo^='tank:']");
    if (tb) { h.nextPhoto = L.fileOf(h, `old-community75.jpg`); await tryAct("📷 tank photo", () => tb.click(), { wait: 400 }); } else miss.push("no tank photo button");
    await closeAll();
  }
  L.setClock("2026-12-20T09:00:00");
  return miss;
}

// what a person sees for each tank, from the card's own model (the numbers and dates both builds work out)
function seen(h) {
  const c = h.card(), m = c._model();
  return m.tanks.map((t) => ({ name: t.name, size: t.size, volume: t.volume, unit: t.volumeUnit, nextWc: t.nextWc, test: t.testInfo && t.testInfo.next, feed: t.nextFeed,
    gear: (t.gear || []).map((g) => `${g.name}:${g.next}`).join(","), doses: (t.doseAll || t.doses || []).map((d) => `${d.what}${d.next ? ":" + d.next : ""}`).join(","),
    livestock: (t.livestock || []).map((r) => `${r.name}=${r.count}`).join(","), status: t.statusText }));
}
module.exports = { makeOld, seen };
