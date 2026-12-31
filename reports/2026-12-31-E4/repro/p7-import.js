// E4 persona 7: a keeper moving 120 animals in from another app's spreadsheets, Pro (test build switch), then 90 days
// (Oct 1 → Dec 29 2026). File 1: 120 animals the way a tracker exports them (mixed date shapes, a few blank species,
// two rows with the same name, weights with units, "every 7 days"). File 2: about 3,600 feeds, sheds and weights for
// them over a year. Both imported through Import A Spreadsheet, then each one imported again (nothing should double).
// Then 90 days of feeding nights with Done For All, timings as it goes, and a search.
// Run: REPO=<checkout> node p7-import.js   (writes ../out/p7-import.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const SP = ["Ball Python", "Corn Snake", "Leopard Gecko", "Crested Gecko", "Kenyan Sand Boa", "Western Hognose", "Bearded Dragon", "Gargoyle Gecko", "California Kingsnake", "Children's Python"];
const MORPH = ["Normal", "Pastel", "Amel", "Tremper Albino", "Harlequin", "Anery", "Snow", "Lilly White", "Banana", "Clown"];
const dshape = (iso, i) => { const [y, m, d] = iso.split("-"); return i % 4 === 0 ? `${+m}/${+d}/${y}` : i % 4 === 1 ? iso : i % 4 === 2 ? `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m - 1]} ${+d}, ${y}` : `${y}/${m}/${d}`; };
const iso = (t) => new Date(t).toISOString().slice(0, 10);
(async () => {
  const OUTD = path.join(__dirname, "..", "out");
  // ---------- the files ----------
  const rows = [["Animal Name", "Species", "Morph", "Sex", "Hatch Date", "Acquired", "Weight", "Last Fed", "Feeding Interval", "Enclosure", "Notes"]];
  const animals = [];
  for (let i = 0; i < 120; i++) {
    const sp = SP[i % SP.length];
    const name = i === 37 || i === 38 ? "Unnamed" : `${sp.split(" ")[0]} ${String(i + 1).padStart(3, "0")}`;
    const w = sp === "Ball Python" ? 800 + Math.round(rnd() * 1200) : sp === "Bearded Dragon" ? 350 + Math.round(rnd() * 150) : 40 + Math.round(rnd() * 300);
    const every = sp === "Ball Python" ? 10 : /Gecko/.test(sp) ? 3 : 7;
    const lf = iso(Date.parse("2026-09-30") - Math.round(rnd() * 9) * 86400000);
    animals.push({ name, sp, every });
    rows.push([name, i % 41 === 5 ? "" : sp, MORPH[i % MORPH.length], i % 3 ? "M" : "F", dshape(iso(Date.parse("2023-05-01") + i * 86400000 * 5), i), "2025-01-15", i % 5 === 0 ? `${(w / 28.35).toFixed(1)} oz` : `${w}g`, dshape(lf, i + 1), `every ${every} days`, `Rack ${1 + (i % 6)} Tub ${i % 20}`, i % 17 === 0 ? 'Bites, "handle with gloves", watch, ok' : ""]);
  }
  const csv = (r) => r.map((row) => row.map((c) => /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c)).join(",")).join("\n") + "\n";
  const f1 = csv(rows);
  const lrows = [["Date", "Animal", "Event", "Prey", "Weight (g)", "Notes"]];
  for (const [i, a] of animals.entries()) {
    if (a.name === "Unnamed") continue;
    for (let t = Date.parse("2025-10-01"); t < Date.parse("2026-09-25"); t += a.every * 86400000) { lrows.push([iso(t), a.name, rnd() < 0.08 ? "Refused" : "Fed", a.sp === "Ball Python" ? "Small Rat" : /Gecko|Dragon/.test(a.sp) ? "Crickets" : "Small Mouse", "", ""]); }
    for (let t = Date.parse("2025-10-20"); t < Date.parse("2026-09-25"); t += 45 * 86400000) lrows.push([iso(t), a.name, "Shed", "", "", ""]);
    for (let t = Date.parse("2025-10-05"); t < Date.parse("2026-09-25"); t += 30 * 86400000) lrows.push([iso(t), a.name, "Weight", "", String(100 + i), ""]);
  }
  const f2 = csv(lrows);
  fs.writeFileSync(path.join(OUTD, "p7-animals.csv"), f1); fs.writeFileSync(path.join(OUTD, "p7-log-sample.csv"), csv(lrows.slice(0, 200)));
  const K = await keeper("p7-import", { start: "2026-10-01", hour: 18, store: { "reptileroom/settings.json": JSON.stringify({ pro: true }) } });
  const { check, note } = K;
  note(`file 1: 120 animals (${(f1.length / 1024).toFixed(0)} KB); file 2: ${lrows.length - 1} rows (${(f2.length / 1024).toFixed(0)} KB)`);
  const imp = async (name, text, label) => {
    const t0 = Date.now();
    await K.R.addFileBytes(name, new TextEncoder().encode(text)); await sleep(200);
    const sheet = K.sheet(); const tRead = Date.now() - t0;
    const t1 = Date.now(); await K.save(label); await sleep(300); const tSave = Date.now() - t1;
    return { sheet, toast: K.toast(), err: K.sherr(), tRead, tSave };
  };
  const r1 = await imp("animals.csv", f1, "import animals");
  note(`import 1 sheet: ${r1.sheet.slice(0, 700)}`);
  note(`import 1: ${r1.toast} ${r1.err} (read+preview ${r1.tRead} ms, save ${r1.tSave} ms wall)`);
  const act = K.model().active;
  check("120 animals in (the two 'Unnamed' kept apart)", K.model().animals.length === 120, String(K.model().animals.length));
  note("the two Unnamed rows became: " + K.model().animals.filter((a) => /^Unnamed/.test(a.name)).map((a) => a.name).join(", "));
  const oz = K.model().animals.filter((a, i) => a.lastW).slice(0, 3).map((a) => `${a.name} ${a.lastW.g} g`); note("weights read: " + oz.join(", "));
  const noSp = K.model().animals.filter((a) => !a.species).map((a) => a.name); note("blank species: " + noSp.join(", ") + " · groups " + JSON.stringify(K.model().animals.filter((a) => !a.species).map((a) => a.group)));
  const notes = K.model().animals.find((a) => /gloves/.test(a.notes || "")); check("a note with quotes and commas comes through whole", notes && notes.notes === 'Bites, "handle with gloves", watch, ok', notes && notes.notes);
  const fedDates = K.model().animals.slice(0, 8).map((a) => `${a.name}: ${a.lastFeed ? a.lastFeed.d.date : "none"} every ${a.feedDays}`); note("last fed / interval: " + fedDates.join(" · "));
  check("every animal has its interval", K.model().animals.every((a) => a.feedDays > 0), K.model().animals.filter((a) => !(a.feedDays > 0)).map((a) => a.name).join(","));
  const r2 = await imp("history.csv", f2, "import log");
  note(`import 2 sheet: ${r2.sheet.slice(0, 600)}`);
  note(`import 2: ${r2.toast} ${r2.err} (read+preview ${r2.tRead} ms, save ${r2.tSave} ms wall) · log now ${K.allLogs().length}`);
  const n2 = K.allLogs().length;
  check("history rows in", n2 > 3000, String(n2));
  // again: nothing doubles
  const r3 = await imp("animals.csv", f1, "import animals again"); note(`animals again: ${r3.toast} ${r3.err} · ${r3.sheet.slice(0, 200)}`); await K.close();
  const r4 = await imp("history.csv", f2, "import log again"); note(`history again: ${r4.toast} ${r4.err} · ${r4.sheet.slice(0, 200)}`); await K.close();
  check("importing both again adds nothing", K.model().animals.length === 120 && K.allLogs().length === n2, `${K.model().animals.length} animals, ${K.allLogs().length} entries`);
  // the first look
  for (const t of ["animals", "today", "log", "money"]) { await K.tab(t); note(`${t}: ${K.timeRender(t + " after import").toFixed(0)} ms render`); }
  await K.tab("today"); note("Today after the import: " + K.text().slice(0, 400));
  await K.reopen(); note("cold start with 120 animals + " + n2 + " entries: " + K.times["cold start"].slice(-1)[0].toFixed(0) + " ms");
  // 90 days: Done For All every evening
  let bulkMs = [];
  for (let d = 1; d <= 90; d++) {
    await K.day(1, 18, d % 15 === 0);
    await K.tab("today");
    if (K.find("bulk", { k: "feed" })) { const t0 = Date.now(); await K.tap("bulk", { k: "feed" }, "open Done For All feed"); await K.save("Done For All feed"); bulkMs.push(Date.now() - t0); }
    if (d % 30 === 0) {
      await K.tap("search"); const sb = K.T.$("#sheethost input, #searchq, input[type=search]");
      if (sb) { const t0 = Date.now(); K.fill(sb.id, "Pastel"); await sleep(50); note(`search "Pastel" day ${d}: ${Date.now() - t0} ms, ${K.T.$$("#sheethost [data-act]").length} results`); await K.close(); }
      for (const t of ["animals", "today", "log"]) { await K.tab(t); K.timeRender(t + " (with history)"); }
      note(`day ${d}: ${K.allLogs().length} entries; storage ${(JSON.stringify(K.dump()).length / 1e6).toFixed(1)} M chars`);
    }
  }
  note("Done For All (open + save) wall ms: " + bulkMs.filter((_, i) => i % 15 === 0).join(", "));
  check("no thrown errors", !K.errorsSeen.length, K.errorsSeen.slice(0, 3).join(" | "));
  K.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
