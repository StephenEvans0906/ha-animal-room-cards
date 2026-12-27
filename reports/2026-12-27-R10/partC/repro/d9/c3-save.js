// D9 part C, step 3: each old-shape record (oldseed.js) opened in its Edit screen and saved without changes, then
// again with one change (Notes on an animal, Note on an entry, the low mark on a feeder, the name of a supply).
// Prints every field that changed or went away. Run: REPO=<checkout> node c3-save.js   (output out/c3-save.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const S = require("./oldseed.js");
const { act, seedStore, snap, diff, sherr, sheetOpen, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const store = () => seedStore({ animals: S.ANIMALS(), log: S.LOG(), freezer: S.FREEZER(), supplies: S.SUPPLIES(), settings: S.SETTINGS() });
const IGN = new Set(["updated", "v"]);
function fieldDiff(b, a) {
  const out = [];
  if (!b || !a) return [b ? "record REMOVED" : "record ADDED"];
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (IGN.has(k)) continue;
    if (!(k in a)) out.push(`${k}: ${JSON.stringify(b[k])} → (gone)`);
    else if (!(k in b)) out.push(`${k}: (new) ${JSON.stringify(a[k])}`);
    else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.push(`${k}: ${JSON.stringify(b[k])} → ${JSON.stringify(a[k])}`);
  }
  return out;
}
async function saveVia(T, open, change) {
  await act(T, "close"); await act(T, open[0], open[1], 80);
  if (!sheetOpen(T)) return { err: `sheet didn't open: ${T.sheet().slice(0, 120)}` };
  const shown = {}; T.$$("#sheethost input, #sheethost textarea, #sheethost select").forEach((e) => { if (e.id && e.type !== "hidden") shown[e.id] = e.type === "checkbox" ? e.checked : e.value; });
  const pressed = T.$$('#sheethost [aria-pressed="true"]').map((b) => `${b.dataset.act}=${b.dataset.v}`);
  if (change) change(T);
  const s0 = snap(T); T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  return { err: sherr(T), closed: !sheetOpen(T), toast: T.toast(), ch: diff(s0, snap(T)), shown, pressed };
}
(async () => {
  const T = await L.boot({ store: store() });
  const report = (label, r) => {
    if (r.err && !r.ch) { say(`${label}: ${r.err}`); return; }
    say(`${label}: ${r.err ? "REFUSED " + r.err : r.closed ? "saved" : "sheet still open"}${r.toast ? " · toast " + r.toast : ""}`);
    for (const c of r.ch || []) { const d = fieldDiff(c.before, c.after); say(`   ${c.list} ${c.summary}: ${d.length ? d.join(" · ") : "(only updated / v)"}`); }
    if (!(r.ch || []).length) say("   nothing written");
  };
  say("== Edit Animal, saved without changes");
  for (const a of T.R.model.animals) {
    const r = await saveVia(T, ["editanimal", { id: String(a.id) }]);
    report(`${a.name}`, r);
    if (r.shown) say(`   the form showed: ${JSON.stringify(Object.fromEntries(Object.entries(r.shown).filter(([k, v]) => v !== "" && v !== false && !/^a_own_n[1-9]/.test(k)))).slice(0, 700)} · chips ${r.pressed.join(" ")}`);
  }
  say("\n== Edit Animal, one change (Notes)");
  const T2 = await L.boot({ store: store() });
  for (const a of T2.R.model.animals) report(`${a.name}`, await saveVia(T2, ["editanimal", { id: String(a.id) }], (X) => { X.fill("a_notes", (X.$("#a_notes").value + " Checked.").trim()); }));
  say("\n== Betty, the Quarantine Days box fixed to 60 (the only box the save asked about), saved");
  const T2b = await L.boot({ store: store() });
  report("Betty (Quarantine Days 60)", await saveVia(T2b, ["editanimal", { id: "uid:o-betty" }], (X) => X.fill("a_qdays", "60")));
  say("\n== Edit Entry, saved without changes");
  const T3 = await L.boot({ store: store() });
  for (const it of T3.R.db.lists.log.slice()) report(`${it.summary}`, await saveVia(T3, ["editlog", { uid: it.uid }]));
  say("\n== Edit Entry, one change (Note)");
  const T4 = await L.boot({ store: store() });
  for (const it of T4.R.db.lists.log.slice()) report(`${it.summary}`, await saveVia(T4, ["editlog", { uid: it.uid }], (X) => X.fill("e_note", "Checked")));
  say("\n== Feeder sizes and supplies, saved without changes, then one change");
  const T5 = await L.boot({ store: store() });
  for (const f of T5.R.model.allFreezer) { report(`Feeder ${f.name}`, await saveVia(T5, ["fzedit", { id: f.id }])); report(`Feeder ${f.name} (Warn At 3)`, await saveVia(T5, ["fzedit", { id: f.id }], (X) => X.fill("z_low", "3"))); }
  for (const x of T5.R.model.supplies) { report(`Supply ${x.name}`, await saveVia(T5, ["supedit", { id: x.id }])); report(`Supply ${x.name} (renamed)`, await saveVia(T5, ["supedit", { id: x.id }], (X) => X.fill("u_name", x.name + " 2"))); }
  say("\n== Settings: payday sheet saved as shown, vet contact saved as shown");
  const st0 = JSON.stringify(T5.R.db.settings);
  await act(T5, "tab", { t: "more" }); await act(T5, "more:settings");
  say(`   Settings screen: ${T5.text("main").slice(0, 600)}`);
  const pay = T5.w.document.getElementById("s_pay"), pe = T5.w.document.getElementById("s_payevery");
  say(`   payday box shows ${JSON.stringify(pay && pay.value)} (stored "12/19/2026"), Paid Every shows ${JSON.stringify(pe && pe.value)}`);
  if (pay) { await act(T5, "paysave"); say(`   Save payday as shown → ${T5.toast()} · settings.payday now ${JSON.stringify(T5.R.db.settings.payday)}`); }
  const r = await saveVia(T5, ["vetinfo", { id: "loki" }]); say(`   vet contact as shown → ${r.toast} · ${JSON.stringify(T5.R.db.settings.sitter && T5.R.db.settings.sitter.vet)}`);
  say(`   settings changed: ${st0 !== JSON.stringify(T5.R.db.settings)} → ${JSON.stringify(T5.R.db.settings).slice(0, 400)}`);
  say(`\nerrors: ${JSON.stringify([T, T2, T3, T4, T5].flatMap((x) => x.errors)).slice(0, 500)}`);
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c3-save.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c3-save.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
