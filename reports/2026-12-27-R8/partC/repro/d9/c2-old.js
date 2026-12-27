// D9 part C, step 2: Corkbark seeded with the old shapes (oldseed.js), then every place that reads them: the Animals
// list, each animal's tabs, Today, the widget's rows, the reminder plan, the three CSVs, the Pet Sitter Sheet, the Vet
// Sheet, the label, Search, a Full Backup → Restore on another phone, and Hand Over Records → Import on another phone.
// Prints what each shows for the old values, and flags "NaN", "undefined", "null", "Invalid" or a value typed by the
// person that appears nowhere. Run: REPO=<checkout> node c2-old.js   (output out/c2-old.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const S = require("./oldseed.js");
const { act, seedStore, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); };
const bad = (t) => (t.match(/NaN|undefined|\bnull\b|Invalid Date|\[object/g) || []);
const store = () => seedStore({ animals: S.ANIMALS(), log: S.LOG(), freezer: S.FREEZER(), supplies: S.SUPPLIES(), settings: S.SETTINGS() });
(async () => {
  const T = await L.boot({ store: store() });
  say(`boot errors: ${JSON.stringify(T.errors)}`);
  const m = T.R.model;
  say(`model: ${m.animals.length} animals (${m.animals.map((a) => `${a.name}=${a.id}`).join(", ")}), ${m.logs.length} log entries, ${m.freezer.length} feeders, ${m.supplies.length} supplies`);
  // per animal: what the model made of the old values
  for (const a of m.animals) {
    say(`\n== ${a.name} (id ${a.id})`);
    say(`   model: feedMode ${a.feedMode} · feedDays ${JSON.stringify(a.feedDays)} · due ${a.due} · status ${a.status} "${a.statusText}" · sex ${JSON.stringify(a.sex)} · stage ${JSON.stringify(a.stage)} · group ${a.group} · targets ${JSON.stringify(a.targets.map((t) => [t.k, t.min, t.max]))} · preyPct ${JSON.stringify(a.preyPct)} · lastW ${JSON.stringify(a.lastW)} · gear ${JSON.stringify(a.gearList)} · care ${JSON.stringify(a.care)} · qSince ${JSON.stringify(a.qSince)} qDays ${JSON.stringify(a.qDays)} · acquired ${JSON.stringify(a.acquired)} hatched ${JSON.stringify(a.hatched)}`);
    await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: String(a.id) });
    for (const t of ["overview", "growth", "history", "details"]) {
      await act(T, "atab", { t }); const tx = T.text("main");
      say(`   ${t}: ${tx.slice(0, 700)}`);
      if (bad(tx).length) say(`   !! ${t} shows ${JSON.stringify(bad(tx))}`);
    }
  }
  await act(T, "tab", { t: "today" }); const today = T.text("main");
  say(`\n== Today: ${today.slice(0, 1500)}`); if (bad(today).length) say(`   !! Today shows ${JSON.stringify(bad(today))}`);
  await act(T, "tab", { t: "log" }); const logt = T.text("main");
  say(`\n== Log tab: ${logt.slice(0, 1500)}`); if (bad(logt).length) say(`   !! Log shows ${JSON.stringify(bad(logt))}`);
  T.R.render();
  say(`\n== Widget data: ${String(T.w.__widget || "").slice(0, 900)}`);
  for (const k of ["animals", "log", "money"]) { const c = T.R.csvOf(k); say(`\n== CSV ${k}:\n${c.slice(0, 1800)}`); }
  // what the person typed that none of the screens / CSVs show
  const typed = { Loki: ["88-90°F warm hide", "75-78°F", "55-65%", "NERD x local", "Spring 2024", "150"], Betty: ["84-88", "10/15/2026", "2024", "60 days", "12/01/2026", "every 10 days"], Kyle: ["10-15%", "48x24x48 in", "Screen"], Snakey: ["10-14"] };
  const shown = {};
  for (const [nm, vals] of Object.entries(typed)) {
    const a = m.animals.find((x) => x.name === nm); let all = "";
    await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: String(a.id) });
    for (const t of ["overview", "growth", "history", "details"]) { await act(T, "atab", { t }); all += " " + T.text("main"); }
    all += " " + T.R.csvOf("animals");
    shown[nm] = vals.map((v) => `${JSON.stringify(v)}: ${all.includes(v) ? "shown" : "NOT SHOWN ANYWHERE"}`);
    say(`\n== ${nm}: typed values on the animal page / Animals CSV: ${shown[nm].join(" · ")}`);
  }
  // Search
  await act(T, "search"); const q = T.w.document.getElementById("q_text");
  for (const word of ["warm hide", "pied", "Repticon", "Jaguar"]) { if (!q) break; q.value = word; q.dispatchEvent(new T.w.Event("input", { bubbles: true })); await sleep(80); say(`== Search "${word}": ${T.sheet().slice(0, 200)}`); }
  await act(T, "close");
  // Pet Sitter Sheet
  T.R.openSitter(); await sleep(300);
  const st = T.w.document.querySelector(".stwrap, #sitterhost, .sitter, [id^=st]") ? T.w.document.body.textContent.replace(/\s+/g, " ") : "";
  const sttext = T.w.document.getElementById("sttext") ? T.w.document.getElementById("sttext").value || T.w.document.getElementById("sttext").textContent : "";
  const stprev = T.w.document.getElementById("stprev") ? T.w.document.getElementById("stprev").textContent.replace(/\s+/g, " ") : "";
  say(`\n== Pet Sitter Sheet preview: ${(stprev || st).slice(0, 2500)}`); if (bad(stprev).length) say(`   !! sitter shows ${JSON.stringify(bad(stprev))}`);
  say(`   sitter mentions "88-90" / "55-65": ${/88-90|88–90/.test(stprev)} / ${/55-65|55–65/.test(stprev)}; Betty's targets "84" ${/84/.test(stprev)}`);
  const stc = T.w.document.getElementById("stclose"); if (stc) { stc.click(); await sleep(60); }
  // Vet Sheet for Loki and Betty
  for (const id of ["loki", "uid:o-betty"]) {
    await act(T, "vetopen", { id }, 400);
    const v = T.text("#sheethost"); say(`\n== Vet Sheet ${id}: ${v.slice(0, 1800)}`); if (bad(v).length) say(`   !! vet sheet shows ${JSON.stringify(bad(v))}`);
    say(`   vet sheet mentions temps typed on the dashboard: ${/88-90|warm hide/.test(v)}; humidity ${/55-65/.test(v)}`);
    await act(T, "close");
  }
  // Full Backup → Restore on a fresh phone: what each record looks like after
  const text = await T.R.db.exportBackup(new Date(Date.parse("2026-12-24T15:00:00")));
  const info = T.w.ReptileStore.readBackup(text);
  say(`\n== Backup: counts ${JSON.stringify(info.counts)}`);
  const before = Object.fromEntries(Object.keys(T.R.db.lists).map((l) => [l, T.R.db.lists[l].map((x) => [x.uid, x.description])]));
  for (const l of Object.keys(info.lists)) {
    const B = new Map(before[l]);
    for (const it of info.lists[l]) { const d0 = B.get(it.uid); if (d0 && d0 !== it.description) say(`   restore changes ${l} ${it.summary}: ${d0} → ${it.description}`); }
    for (const [uid, d] of before[l]) if (!info.lists[l].some((x) => x.uid === uid)) say(`   !! restore DROPS ${l} ${uid}: ${d}`);
  }
  // restore through the app on another phone
  const T2 = await L.boot({ store: seedStore({ settings: { pro: true } }) });
  await T2.R.importText(text); await sleep(80); say(`   restore sheet: ${T2.sheet().slice(0, 260)}`);
  const sv = T2.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(200); }
  say(`   after restore: ${T2.R.model.animals.length} animals, ${T2.R.model.logs.length} log entries · toast ${T2.toast()}`);
  // Hand Over Records for each animal → Import on a fresh phone: the fields that arrive
  for (const a of m.animals) {
    const it = T.R.db.lists.animals.find((x) => x.uid === a.uid), IM = T.w.CorkbarkImport;
    if (!IM || !IM.makeHandover) { say("   (no CorkbarkImport.makeHandover)"); break; }
    const h = IM.makeHandover(it, T.R.db.lists.log, { names: {}, appName: "Corkbark", made: "2026-12-24T10:00:00Z", photo: "" });
    const T3 = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T3.R.addFileBytes("r.json", new TextEncoder().encode(h)); await sleep(60);
    const sv3 = T3.$('#sheethost [data-act="save"]'); if (sv3) { sv3.click(); await sleep(120); }
    const got = T3.R.db.lists.animals[0] ? JSON.parse(T3.R.db.lists.animals[0].description) : null;
    const src = JSON.parse(it.description);
    const lost = Object.keys(src).filter((k) => got && !(k in got) && !["id", "updated", "v", "name", "price", "source", "freezerItem", "enclosure", "gear", "lineage"].includes(k));
    const changed = Object.keys(src).filter((k) => got && k in got && JSON.stringify(src[k]) !== JSON.stringify(got[k]) && !["id", "updated", "v", "name", "acquired"].includes(k));
    say(`\n== Hand Over ${a.name}: toast ${T3.toast()} · ${T3.R.db.lists.log.length} entries arrived of ${T.R.db.lists.log.filter((x) => JSON.parse(x.description).animalId === JSON.parse(it.description).id || (a.id.startsWith("uid:") && false)).length}`);
    say(`   fields left out on arrival: ${JSON.stringify(lost)} · changed: ${changed.map((k) => `${k}: ${JSON.stringify(src[k])} → ${JSON.stringify(got[k])}`).join("; ")}`);
  }
  say(`\nall errors: ${JSON.stringify(T.errors.concat(T2.errors)).slice(0, 600)}`);
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c2-old.txt"), lines.join("\n") + "\n");
  console.log("done", lines.length);
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c2-old.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
