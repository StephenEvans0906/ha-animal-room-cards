// D9 steps 2 and 3, Leaflitter: the shapes older builds, Home Assistant's scripts (docs/playbook/backups, 2026-12-23) and
// the HA chat wrote, loaded as phone files an older build left. For each old bin: what the app reads (count, dates,
// schedule, targets, money), whether every screen draws (no NaN / undefined), whether a backup keeps it, and Edit → Save
// with no change, then with one change (Notes), keeping everything else exactly as typed.
// Run: REPO=<checkout> node d9L-old.js   → out/d9L-old.txt
const { app, health, tick, show, filesOf } = require("./lib.js");

const { BINS, LOG, SUP } = require("./oldseed.js");
const lines = [];
const say = (s) => { lines.push(s); console.log(s); };

(async () => {
  const lists = { tanks: BINS.map(([summary, d]) => ({ summary, d })), log: LOG, supplies: SUP };
  const a = await app({ files: filesOf(lists), freeColonies: 100 });
  const C = a.card, L = a.L, R = a.w.IsoRoom, m = C._model();
  say(`loaded: ${a.bins().length} of ${BINS.length} bins, ${a.lists().log.length} of ${LOG.length} log, ${a.lists().supplies.length} of ${SUP.length} supplies; problems: ${show(a.A.store.problems)}`);
  await a.tab("colonies");
  const tileText = (n) => { const t = a.$$("[data-open]").find((x) => x.dataset.open === n); return t ? t.textContent.replace(/\s+/g, " ").trim() : "(no tile)"; };
  const sched = C.dueSchedule(40);
  const csvBins = C._exportData("bins").text.split("\n");
  for (const [name, d, want] of BINS) {
    const b = m.bins.find((x) => x.summary === name) || { _d: {} };
    const c = L.binCount ? L.binCount(b._d) : null;
    const got = [];
    got.push(`count read ${show(c && c.n)}${"n" in want ? ` (means ${show(want.n)}${c && c.n === want.n ? "" : " ✗"})` : ""}`);
    if (want.added || /added/i.test(name) || name === "First Card") { const row = csvBins.find((r) => r.startsWith(name) || r.startsWith(`"${name}`)) || ""; got.push(`CSV row ${show(row.slice(0, 120))}`); }
    for (const k of ["last_care", "protein", "calcium", "mancae"]) if (want[k] || (d[k] && !/^\d{4}-\d{2}-\d{2}$/.test(d[k]))) { const r = L.careIso(d[k]); got.push(`${k} ${show(d[k])} read as ${show(r)}${want[k] && r !== want[k] ? " ✗" : ""}`); }
    if (want.added) { const r = a.w.eval(`(${C.constructor.toString().includes("iAddedIso") ? "1" : "0"})`); void r; }
    if (want.mist != null || want.protein != null || d.every !== undefined) { const due = sched.flatMap((x) => x.items.filter((i) => i.bin === name).map((i) => `${x.date}:${i.kind}`)); got.push(`every ${show(d.every)} → due ${show(due.slice(0, 6))}`); }
    if (want.t || d.tgt || d.care) got.push(`room range ${show(R.range(b))}${want.t ? ` (means ${show(want.t)}${JSON.stringify(R.range(b)) === JSON.stringify(want.t) ? "" : " ✗"})` : ""}`);
    if (want.price != null || d.starterPrice != null) { const sp = m.money.spends.filter((e) => e.entity === name).map((e) => e.price); got.push(`starter in Money ${show(sp)}${want.price != null && sp[0] !== want.price ? " ✗" : ""}`); }
    if (want.q) got.push(`quarantine ${show(d.quarantine)} → tile ${show(tileText(name).match(/Quarantine[^·]*/i) ? "shown" : "not shown")}`);
    say(`BIN ${name}: tile ${show(tileText(name).slice(0, 90))} · ${got.join(" · ")}`);
  }
  // the popups' details for the starter fields
  for (const n of ["HA Add Text", "Numbers As Strings", "First Card"]) {
    await a.open(n);
    const det = (a.$(".modal") || a.sr()).textContent.replace(/\s+/g, " ");
    const sp = det.match(/Starter Price[^A-Z]*\$?[\d.,]*/); const ss = det.match(/Starter Size\s*[^A-Z]*/);
    say(`POPUP ${n}: ${show(sp && sp[0])} · ${show(ss && ss[0])} · Added ${show((det.match(/Added\s*[A-Za-z0-9 ,]*/) || [""])[0].slice(0, 30))}`);
    await a.closeAll();
  }
  // log: Money and the Log tab
  const ev = m.parsed.map((p) => `${p.kind}:${p.event || ""}:${p.species || ""}:qty=${show(p.qty)}:price=${show(p.price)}:date=${show(p.date)}`);
  say(`LOG parsed: ${ev.join(" | ")}`);
  say(`MONEY sales ${show(m.money.sales.map((e) => [e.entity, e.qty, e.price]))} spends ${show(m.money.spends.map((e) => [e.entity, e.what, e.price]))} unpriced ${show(m.money.unpriced.map((e) => [e.entity, e.what]))}`);
  // supplies
  await a.tab("more");
  say(`SUPPLIES on screen: ${show(a.$$(".iso-sup, [data-sup]").map((x) => x.textContent.replace(/\s+/g, " ").trim().slice(0, 60)))}`);
  // downstream scan of every screen
  const h = await health(a);
  say(`HEALTH: ${h.length ? h.join("\n   ") : "clean"}`);

  // ---- step 3: Edit → Save with no change, then with one change ----
  for (const [name] of BINS) {
    await a.seed(lists);
    const before = (a.bin(name) || {}).d; if (!before) { say(`SAVE ${name}: bin missing`); continue; }
    let t1 = "", t2 = "", after1 = null, after2 = null;
    try {
      await a.open(name); await a.click("#editbtn", 100);
      const boxes = Object.fromEntries(a.$$(".modal input, .modal textarea").filter((x) => x.id && x.type !== "checkbox").map((x) => [x.id, x.value]));
      await a.click("#edsave", 250); t1 = a.toast(); after1 = (a.bin(name) || {}).d;
      await a.closeAll(); await a.open(name); await a.click("#editbtn", 100);
      a.type("#ed_notes", "checked in D9"); await a.click("#edsave", 300); t2 = a.toast(); after2 = (a.bin(name) || {}).d;
      const diff = (x, y) => [...new Set([...Object.keys(x || {}), ...Object.keys(y || {})])].filter((k) => JSON.stringify((x || {})[k]) !== JSON.stringify((y || {})[k])).map((k) => `${k}: ${show((x || {})[k])} → ${show((y || {})[k])}`);
      const d1 = diff(before, after1), d2 = diff(before, after2).filter((s) => !/^(notes|updated|v|id):/.test(s));
      say(`SAVE ${name}: boxes ${show(boxes).slice(0, 220)}\n   no change → ${show(t1)}${d1.length ? ` CHANGED ${d1.join("; ")}` : " (kept exactly)"}\n   Notes changed → ${show(t2)}${d2.length ? ` ALSO CHANGED ${d2.join("; ")}` : " (everything else kept)"}`);
    } catch (e) { say(`SAVE ${name}: ERROR ${e.message}`); }
    await a.closeAll();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", process.env.OUTDIR || "out", "d9L-old.txt"), lines.join("\n") + "\n");
  process.exit(0);
})();
