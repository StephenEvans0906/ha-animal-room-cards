// E10 (Leaflitter, Import From A Spreadsheet with lineage and Undo Last Import, new since R12): hostile cells, headings and
// file names; names cut at 80 characters (emoji at the cut); duplicate names; text that starts like a formula through
// the Bins export → import; encodings and line endings; a 25 MB and a 31 MB file; broken files; lines never mixed.
// REPO=<checkout> node l-import.js
const fs = require("fs"), path = require("path");
const B = require("./leaf-boot.js");
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const enc = new TextEncoder();
const q = (c) => (/[",\n\r;]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : String(c));
const csv = (rows, sep = ",", nl = "\r\n") => rows.map((r) => r.map(q).join(sep)).join(nl) + nl;
const fresh = () => B.boot({ now: "2026-12-31T09:00:00", pro: true });
async function imp(a, name, bytes, { save = true } = {}) {
  const t0 = Date.now(), m0 = process.memoryUsage().heapUsed;
  await a.w.IsoApp.importBytes(name, bytes); await B.tick(80);
  const t1 = Date.now(), pre = a.sheet().replace(/\s+/g, " ").trim(), hits = H.scan(a.w.document, `preview ${name.slice(0, 30)}`);
  let toast = a.toast();
  const go = a.w.document.getElementById("imgo");
  if (save && go && !go.disabled) { go.click(); await B.tick(250); toast = a.toast(); }
  return { pre, hits, toast, readMs: t1 - t0, heapMB: Math.round((process.memoryUsage().heapUsed - m0) / 1048576) };
}
(async () => {
  // ---- 1. hostile cells ----
  {
    const a = await fresh();
    const pays = [H.XSS[0], H.XSS[2], H.XSS[3], H.XSS[4], H.XSS[7], H.XSS[8], H.AMP, H.EMOJI, H.RTL, H.BIDI, H.ZW];
    const rows = [["Name", "Species", "Line", "Generation", "From", "Rack", "Shelf", "Count", "Notes", "Problem", "Selected For", H.XSS[1]]];
    pays.forEach((p, i) => rows.push([`Colony ${i} ${p}`, "Porcellio laevis", `Line ${p}`, `F2 ${p}`, p, `R${p}`, `S${p}`, "~40", `n1, "q"\nn2 ${p}`, p, p, p]));
    const r = await imp(a, `${H.XSS[0]}.csv`, enc.encode(csv(rows)));
    say(`1. hostile cells: preview markup ${r.hits.length}; toast "${r.toast.slice(0, 200)}"`);
    r.hits.forEach((h) => say(`   MARKUP ${h.where}: ${h.what}`));
    say(`   bins: ${a.bins().map((b) => JSON.stringify(b.name.slice(0, 45))).join(" | ")}`);
    // every screen, and each bin's page
    let hits = 0;
    for (const t of ["today", "colonies", "money", "more", "log"]) { try { await a.tab(t); } catch (e) { continue; } const h = H.scan(a.w.document, `tab ${t}`); h.forEach((x) => say(`   MARKUP ${x.where}: ${x.what}`)); hits += h.length; }
    await a.tab("colonies");
    const tiles = a.$$("[data-open], [data-bin], .bin, .tile").slice(0, 30);
    for (const el of tiles) { try { el.click(); await B.tick(60); } catch (e) {} const h = H.scan(a.w.document, "bin page"); h.forEach((x) => say(`   MARKUP ${x.where}: ${x.what}`)); hits += h.length; await a.back(); }
    say(`   screens after the import: ${hits} markup (${tiles.length} bin pages opened)`);
    const ex = a.card()._exportData("bins").text;
    fs.writeFileSync(path.join(__dirname, "../out/l-import-hostile-export.csv"), ex);
    const a2 = await fresh(); const r2 = await imp(a2, "isopods-bins.csv", enc.encode("\uFEFF" + ex));
    const diffs = [];
    for (const b of a.bins()) { const c = a2.bins().find((x) => x.name === b.name); if (!c) { diffs.push(`${b.name.slice(0, 30)}: missing`); continue; } for (const k of ["line", "gen", "lineFrom", "rack", "notes", "problem", "selFor"]) if (String(b.d[k] || "") !== String(c.d[k] || "")) diffs.push(`${b.name.slice(0, 20)} ${k}: ${JSON.stringify(String(b.d[k] || "").slice(0, 40))} → ${JSON.stringify(String(c.d[k] || "").slice(0, 40))}`); }
    say(`   Bins export → import on a new phone: "${r2.toast.slice(0, 120)}"; ${diffs.length} differences${diffs.length ? ": " + diffs.slice(0, 14).join(" · ") : ""}`);
  }
  // ---- 2. formula-looking text: the export's ' guard, imported back ----
  {
    const a = await fresh();
    await imp(a, "f.csv", enc.encode(csv([["Name", "Species", "Line", "From", "Notes", "Count"], ["Dairy Cow", "Porcellio laevis", "+Line A", "@bugco", "- 3 gravid\n- springs", "+50"], ["Rubber Ducky", "Cubaris sp.", "", "=Shop", "-", "~24"]])));
    const A = a.bins();
    const ex = a.card()._exportData("bins").text;
    const a2 = await fresh(); await imp(a2, "isopods-bins.csv", enc.encode("\uFEFF" + ex));
    for (const b of A) { const c = a2.bins().find((x) => x.name === b.name) || { d: {} }; for (const k of ["line", "lineFrom", "notes", "count"]) if (b.d[k] != null || c.d[k] != null) say(`2. ${b.name} ${k}: typed ${JSON.stringify(b.d[k])} → after a round trip ${JSON.stringify(c.d[k])}`); }
    fs.writeFileSync(path.join(__dirname, "../out/l-import-formula-export.csv"), ex);
  }
  // ---- 3. names at the 80-character cut, with an emoji across it; the backup → restore of that name ----
  {
    const a = await fresh();
    const nm = "Dairy Cow " + "x".repeat(69) + "🦎 Tail";
    const r = await imp(a, "cut.csv", enc.encode(csv([["Name", "Species", "Notes"], [nm, "Porcellio laevis", "cut here"], ["Zebra " + "y".repeat(73) + "👨‍👩‍👧 end", "Armadillidium maculatum", ""]])));
    const bins = a.bins();
    for (const b of bins) { const last = b.name.charCodeAt(b.name.length - 1); say(`3. imported name (${b.name.length} code units) ends ${JSON.stringify(b.name.slice(-4))}${last >= 0xd800 && last <= 0xdbff ? " · ENDS IN HALF AN EMOJI (a lone surrogate)" : ""}`); }
    say(`   toast "${r.toast.slice(0, 120)}" · preview says: ${(r.pre.match(/Cut To Fit[^⚠️]*/) || [""])[0].slice(0, 160)}`);
    // log something on it, back up (the file is UTF-8 bytes) and restore on a new phone
    const docText = JSON.stringify(a.w.IsoApp.backupDoc());
    const bytes = enc.encode(docText), back = new TextDecoder().decode(bytes);
    const a2 = await fresh();
    const rb = a2.w.IsoApp.readBackup(back);
    say(`   backup text → UTF-8 file → read back: ${rb.ok ? "ok" : rb.error}; names now ${JSON.stringify((rb.lists || rb.parsed || {}).tanks ? (rb.lists || rb.parsed).tanks.map((t) => t.summary.slice(-4)) : Object.keys(rb))}`);
  }
  // ---- 4. duplicate names in the file and on the phone ----
  {
    const a = await fresh();
    await imp(a, "one.csv", enc.encode(csv([["Name", "Species"], ["Dairy Cow #2", "Porcellio laevis"]])));
    const r = await imp(a, "dupes.csv", enc.encode(csv([["Name", "Species", "Line"], ["Dairy Cow", "Porcellio laevis", "Line A"], ["dairy cow", "Porcellio laevis", "Line B"], ["DAIRY COW", "Porcellio laevis", "Line C"], ["Dairy  Cow", "Porcellio laevis", ""], ["Dairy Cow\u200B", "Porcellio laevis", ""], ["Dairy Cow #2", "Porcellio laevis", ""]])));
    say(`4. duplicates: preview "${r.pre.slice(0, 260)}" · toast "${r.toast.slice(0, 160)}"`);
    say(`   bins: ${a.bins().map((b) => `${JSON.stringify(b.name)} (line ${b.d.line || "-"})`).join(", ")}`);
  }
  // ---- 5. lines never mix (owner rule): rows that name two lines or species ----
  {
    const a = await fresh();
    const r = await imp(a, "mix.csv", enc.encode(csv([["Name", "Species", "Line", "Morph"], ["Dairy Cow / Orange Dairy Cow", "Porcellio laevis", "", ""], ["Dairy Cow", "Porcellio laevis", "Line A x Line B", ""], ["Dairy Cow", "Porcellio laevis", "", "Orange"], ["Cubaris", "Porcellio laevis Dairy Cow", "", ""]])));
    say(`5. two lines in a row: preview "${r.pre.slice(0, 400)}" · toast "${r.toast.slice(0, 160)}"`);
    say(`   bins: ${a.bins().map((b) => `${JSON.stringify(b.name)} line ${b.d.line || "-"} guide ${b.d.guide || "-"} morph-note ${/Morph/.test(b.d.notes || "") ? "yes" : "no"}`).join(" · ")}`);
  }
  // ---- 6. encodings ----
  {
    const base = [["Name", "Species", "Notes"], ["Pépé Rubber Ducky", "Cubaris sp.", "Café — “quotes” ½"], ["Zoë Dairy Cow", "Porcellio laevis", "line 1\nline 2"]];
    const text = csv(base);
    const u16 = (s, be) => { const b = Buffer.from(s, "utf16le"); if (be) for (let i = 0; i < b.length; i += 2) { const x = b[i]; b[i] = b[i + 1]; b[i + 1] = x; } return b; };
    const cp1252 = (s) => { const map = { "—": 0x97, "“": 0x93, "”": 0x94 }; return Buffer.from([...s].map((c) => (map[c] != null ? map[c] : c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))); };
    for (const [label, bytes] of [["UTF-8 BOM", enc.encode("\uFEFF" + text)], ["UTF-16 LE BOM", Buffer.concat([Buffer.from([0xff, 0xfe]), u16(text)])], ["UTF-16 BE BOM", Buffer.concat([Buffer.from([0xfe, 0xff]), u16(text, true)])], ["Windows-1252", cp1252(text)], ["CR only", enc.encode(csv(base, ",", "\r"))], ["mixed endings", enc.encode(text.replace("\r\n", "\n"))], ["semicolons", enc.encode(csv(base, ";"))]]) {
      const a = await fresh(); const r = await imp(a, "e.csv", bytes);
      const ok = a.bins().some((b) => b.name === "Pépé Rubber Ducky" && /Café — “quotes” ½/.test(b.d.notes || "")) && a.bins().some((b) => b.name === "Zoë Dairy Cow" && /line 1\nline 2/.test(b.d.notes || ""));
      say(`6. ${label}: ${ok ? "ok" : "DIFFERENT"} ${JSON.stringify(a.bins().map((b) => [b.name, (b.d.notes || "").slice(0, 30)]))} "${r.toast.slice(0, 80)}"`);
    }
  }
  // ---- 7. big files: 25 MB read; a 31 MB file through the picker ----
  {
    const a = await fresh();
    const row = "Bin ROWNUM,Porcellio laevis,~40,Rack 1,Line A,F2,Bug Co,2026-01-01,2026-12-20,35,a note\r\n";
    const p = ["Name,Species,Count,Rack Or Shelf,Line,Generation,From,Added,Misted & Fed,What I Paid,Notes\r\n"]; let sz = 0, i = 0; while (sz < 25 * 1048576) { const l = row.replace("ROWNUM", i++); p.push(l); sz += l.length; }
    const r = await Promise.race([imp(a, "big.csv", enc.encode(p.join("")), { save: false }), B.tick(240000).then(() => null)]);
    say(`7. a 25 MB colony list (${i.toLocaleString()} rows): ${r ? `${r.readMs} ms, heap +${r.heapMB} MB · "${r.pre.slice(0, 160)}"` : "still reading after 240 s"}`);
    const a2 = await fresh();
    await a2.tab("more"); a2.w.IsoApp.action && 0;
    // the picker: importPick makes the input; a 31 MB file
    const pick = a2.w.document.querySelector("[data-act='importsheet'], #imsheetbtn");
    const inp0 = a2.w.document.getElementById("impfile");
    say(`   (picker input present before tapping: ${!!inp0}; tapping the More row)`);
    const row2 = [...a2.sr().querySelectorAll("button, [role=button]"), ...a2.w.document.querySelectorAll("button")].find((b) => /Import From A Spreadsheet/i.test(b.textContent));
    if (row2) { row2.click(); await B.tick(60); }
    const inp = a2.w.document.getElementById("impfile");
    if (inp) { const f = new a2.w.File([new Uint8Array(31 * 1048576)], "huge.csv", { type: "text/csv" }); Object.defineProperty(inp, "files", { value: [f], configurable: true }); inp.dispatchEvent(new a2.w.Event("change")); await B.tick(60); say(`   a 31 MB file picked: "${a2.toast()}"`); }
    else say("   (no Import From A Spreadsheet row found to tap)");
  }
  // ---- 8. broken files ----
  for (const [nm, b] of [["empty.csv", new Uint8Array(0)], ["binary.csv", Uint8Array.from({ length: 4096 }, (_, i) => (i * 37) & 255)], ["headings.csv", enc.encode("Name,Species\r\n")], ["no-names.csv", enc.encode("Count,Notes\r\n40,hi\r\n")], ["truncated.xlsx", enc.encode("PK\x03\x04\x14\x00")], ["leaflitter-backup.json", enc.encode('{"format":"isopod-backup","v":1,"lists":{}}')], ["corkbark-backup.json", enc.encode('{"format":"reptile-room-backup","version":1,"lists":{}}')], ["truncated.json", enc.encode('{"format":"isopod-backup","v":1,"lists":{"bins":[{"summ')]]) {
    const a = await fresh(); const r = await imp(a, nm, b, { save: false });
    say(`8. ${nm}: toast "${r.toast.slice(0, 100)}" · sheet "${r.pre.slice(0, 120)}" · errors ${a.errs.length}`);
  }
  fs.writeFileSync(path.join(__dirname, "../out/l-import.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "../out/l-import.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(2); });
