// E10 (Corkbark, Import A Spreadsheet, new since R12): hostile cells, file names and headings; encodings (UTF-8 BOM,
// UTF-16 LE / BE with and without BOM, Latin-1, Windows-1252, mixed line endings, quoted newlines, semicolons, tabs);
// the Animals CSV export → import round trip with text that starts like a formula; a 50 MB file; a truncated .xlsx; a
// backup and a Siphon file picked here.
// REPO=<checkout> node c-import.js
const fs = require("fs"), path = require("path");
const L = require("./cork-lib.js");
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const enc = new TextEncoder();
const q = (c) => (/[",\n\r;]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : String(c));
const csv = (rows, sep = ",", nl = "\r\n") => rows.map((r) => r.map(q).join(sep)).join(nl) + nl;
const sheetText = (T) => { const e = T.w.document.getElementById("sheethost"); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; };
async function imp(T, name, bytes, { save = true } = {}) {
  const t0 = Date.now(), m0 = process.memoryUsage().heapUsed;
  await T.R.addFileBytes(name, bytes); await L.sleep(120);
  const t1 = Date.now(), pre = sheetText(T), hits = H.scan(T.w.document, `preview of ${name.slice(0, 40)}`);
  let toast = T.toast();
  if (save && T.$('#sheethost [data-act="save"]')) { T.$('#sheethost [data-act="save"]').click(); await L.sleep(200); toast = T.toast(); }
  return { pre, hits, toast, readMs: t1 - t0, saveMs: Date.now() - t1, heapMB: Math.round((process.memoryUsage().heapUsed - m0) / 1048576) };
}
const fresh = async () => { const T = await L.boot({ now: Date.parse("2026-12-24T15:00:00") }); T.R.db.settings.pro = true; return T; };
const animals = (T) => T.R.db.lists.animals.map((it) => ({ summary: it.summary, ...JSON.parse(it.description) }));
(async () => {
  // ---- 1. hostile cells, headings and file name ----
  {
    const T = await fresh();
    const head = ["Name", "Species", "Morph", "Hets", "Sex", "Enclosure", "Breeder", "Notes", H.XSS[1]];
    const rows = [head];
    const pays = [H.XSS[0], H.XSS[2], H.XSS[3], H.XSS[4], H.XSS[7], H.XSS[8], H.AMP, H.EMOJI, H.RTL, H.BIDI, H.ZW];
    pays.forEach((p, i) => rows.push([`Animal ${i} ${p}`, `Ball Python ${p}`, p, p, "F", p, p, `line one, "quoted"\nline two ${p}`, p]));
    rows.push([H.LONG(5000), "Corn Snake", H.LONG(5000), "", "M", "", "", H.LONG(5000), ""]);
    const r = await imp(T, `${H.XSS[0]}.csv`, enc.encode(csv(rows)));
    say(`1. hostile cells: preview markup ${r.hits.length}; toast "${r.toast.slice(0, 200)}"`);
    r.hits.forEach((h) => say(`   MARKUP ${h.where}: ${h.what}`));
    const A = animals(T);
    say(`   ${A.length} animals in; names: ${A.map((a) => JSON.stringify(a.summary.slice(0, 50))).join(" | ")}`);
    const long = A.find((a) => /^Longx/.test(a.summary)); say(`   the 5,000-character name kept ${long ? long.summary.length : "-"} characters, morph ${long ? String(long.morph || "").length : "-"}, notes ${long ? String(long.notes || "").length : "-"}`);
    const n0 = A.find((a) => /^Animal 6/.test(a.summary)); say(`   & < > " ' came through as typed: ${n0 ? JSON.stringify([n0.summary, n0.morph, n0.notes]) : "-"}`);
    // every screen of every imported animal
    let hits = 0;
    for (const t of ["animals", "today", "log", "money", "more"]) { await L.act(T, "tab", { t }); hits += H.scan(T.w.document, t).length; }
    for (const a of A) for (const at of ["overview", "growth", "details", "log"]) { await L.act(T, "tab", { t: "animals" }); await L.act(T, "animal", { id: a.id }); await L.act(T, "atab", { t: at }); const h = H.scan(T.w.document, `${a.id} ${at}`); h.forEach((x) => say(`   MARKUP ${x.where}: ${x.what}`)); hits += h.length; }
    say(`   after the import: markup on the screens ${hits}`);
    const tx = H.allText(T.w.document); if (H.doubleEsc(tx)) say(`   DOUBLE-ESCAPED somewhere: ${tx.match(/.{0,30}&(amp|lt|gt|quot|#39);.{0,20}/)[0]}`);
    // the animals CSV export of these, then imported into a fresh phone: the same?
    const ex = T.R.csvOf("animals"), exl = T.R.csvOf("log");
    fs.writeFileSync(path.join(__dirname, "../out/c-import-hostile-export.csv"), ex.slice(0, 200000));
    const T2 = await fresh();
    const r2 = await imp(T2, "corkbark-animals.csv", enc.encode(ex));
    const B = animals(T2);
    const diffs = [];
    for (const a of A) { const b = B.find((x) => x.summary === a.summary); if (!b) { diffs.push(`${a.summary.slice(0, 30)}: missing`); continue; } for (const k of ["morph", "hets", "notes", "enclosure", "source"]) if (String(a[k] || "") !== String(b[k] || "")) diffs.push(`${a.summary.slice(0, 24)} ${k}: ${JSON.stringify(String(a[k] || "").slice(0, 40))} → ${JSON.stringify(String(b[k] || "").slice(0, 40))}`); }
    say(`   export → import on a new phone: "${r2.toast.slice(0, 120)}"; ${diffs.length} differences${diffs.length ? ": " + diffs.slice(0, 12).join(" · ") : ""}`);
  }
  // ---- 2. text that starts like a formula: = + - @ (the export puts ' in front; does the import take it off?) ----
  {
    const T = await fresh();
    const rows = [["Name", "Species", "Morph", "Hets", "Notes", "Enclosure", "Breeder"], ["Mango", "Leopard Gecko", "+ Tremper", "-", "- eats well\n- shed 12/1", "=PVC 4x2", "@geckoguy"], ["Noodle", "Ball Python", "-Pastel", "+50% Het Clown", "+1 lb since spring", "", ""]];
    await imp(T, "formula.csv", enc.encode(csv(rows)));
    const A = animals(T);
    const ex = T.R.csvOf("animals");
    const T2 = await fresh(); await imp(T2, "corkbark-animals.csv", enc.encode(ex));
    const B = animals(T2);
    const T3 = await fresh(); await imp(T3, "again.csv", enc.encode(T2.R.csvOf("animals")));
    const C = animals(T3);
    for (const k of ["morph", "hets", "notes", "enclosure", "source"]) for (const nm of ["Mango", "Noodle"]) { const a = A.find((x) => x.summary === nm) || {}, b = B.find((x) => x.summary === nm) || {}, c = C.find((x) => x.summary === nm) || {}; if (a[k] != null || b[k] != null) say(`2. ${nm} ${k}: typed ${JSON.stringify(a[k])} → after 1 round trip ${JSON.stringify(b[k])} → after 2 ${JSON.stringify(c[k])}`); }
    fs.writeFileSync(path.join(__dirname, "../out/c-import-formula-export.csv"), ex);
  }
  // ---- 3. encodings and line endings: the same two animals ----
  {
    const base = [["Name", "Species", "Morph", "Notes"], ["Pépé", "Leopard Gecko", "Mack Snow", "Café — “smart quotes” ½ °F"], ["Zoë", "Ball Python", "Piñata", "line 1\nline 2"]];
    const text = csv(base);
    const want = (A) => { const p = A.find((a) => /^P/.test(a.summary)), z = A.find((a) => /^Zo/.test(a.summary)); return p && z && p.summary === "Pépé" && z.summary === "Zoë" && z.morph === "Piñata" && /Café — “smart quotes” ½ °F/.test(p.notes || "") && /line 1\nline 2/.test(z.notes || ""); };
    const u16 = (s, be) => { const b = Buffer.from(s, "utf16le"); if (be) for (let i = 0; i < b.length; i += 2) { const x = b[i]; b[i] = b[i + 1]; b[i + 1] = x; } return b; };
    const latin1 = (s) => Buffer.from(s.replace(/[—“”]/g, (c) => ({ "—": "-", "“": '"', "”": '"' }[c])), "latin1");
    const cp1252 = (s) => { const map = { "—": 0x97, "“": 0x93, "”": 0x94 }; return Buffer.from([...s].map((c) => (map[c] != null ? map[c] : c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))); };
    const variants = [
      ["UTF-8", enc.encode(text)], ["UTF-8 BOM", enc.encode("\uFEFF" + text)],
      ["UTF-16 LE BOM", Buffer.concat([Buffer.from([0xff, 0xfe]), u16(text)])], ["UTF-16 BE BOM", Buffer.concat([Buffer.from([0xfe, 0xff]), u16(text, true)])],
      ["UTF-16 LE no BOM", u16(text)], ["Latin-1 (ISO-8859-1)", latin1(text)], ["Windows-1252", cp1252(text)],
      ["LF only", enc.encode(csv(base, ",", "\n"))], ["CR only (old Mac)", enc.encode(csv(base, ",", "\r"))], ["mixed CRLF / LF / CR", enc.encode(csv(base).replace("\r\n", "\n").replace(/\r\n(?=Zo)/, "\r"))],
      ["semicolons", enc.encode(csv(base, ";"))], ["tabs (.tsv)", enc.encode(base.map((r) => r.map((c) => (/[\t\n"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join("\t")).join("\r\n"))],
      ["no final newline, trailing commas", enc.encode(csv(base).trim().split("\r\n").map((l) => l + ",,").join("\r\n"))],
      ["NUL bytes inside", enc.encode(text.replace("Mack Snow", "Mack\u0000Snow"))],
    ];
    for (const [label, bytes] of variants) {
      const T = await fresh();
      const r = await imp(T, label.includes("tsv") ? "a.tsv" : "a.csv", bytes);
      const A = animals(T);
      // (Latin-1 has no — or “ ”: that file was written with - and " in their place, so those are what should come back)
      const ok = label.startsWith("Latin-1") ? want(A.map((a) => ({ ...a, notes: String(a.notes || "").replace('Café - "smart quotes"', "Café — “smart quotes”") }))) : want(A);
      say(`3. ${label}: ${ok ? "ok" : "DIFFERENT"} · ${A.length} animals ${JSON.stringify(A.map((a) => [a.summary, a.morph, (a.notes || "").slice(0, 40)]))} · "${r.toast.slice(0, 90)}"`);
    }
  }
  // ---- 4. big files: 50 MB (accepted: the picker refuses over 60 MB), a 61 MB through the picker ----
  {
    const T = await fresh();
    const row = "Gecko ROWNUM,Leopard Gecko,Normal,F,2026-01-01,\"a note, with a comma\"\r\n";
    const head = "Name,Species,Morph,Sex,Acquired,Notes\r\n";
    const n = Math.floor((50 * 1048576) / row.length);
    let s = head; const parts = [head]; for (let i = 0; i < n; i++) parts.push(row.replace("ROWNUM", i)); s = parts.join("");
    say(`4. a 50 MB animals file (${n.toLocaleString()} rows, ${(s.length / 1048576).toFixed(1)} MB)`);
    const t0 = Date.now();
    const r = await Promise.race([imp(T, "big.csv", enc.encode(s), { save: false }), L.sleep(240000).then(() => null)]);
    say(r ? `   read + preview ${r.readMs} ms, heap +${r.heapMB} MB; preview: "${r.pre.slice(0, 200)}"` : `   still reading after 240 s (${Date.now() - t0} ms)`);
    // the picker: a 61 MB file is refused before it's read
    const T2 = await fresh();
    await L.act(T2, "tab", { t: "more" }); await L.act(T2, "more:backup"); await L.sleep(40);
    const inp = T2.w.document.getElementById("backupfile");
    if (inp) {
      const big = new T2.w.File([new Uint8Array(61 * 1048576)], "huge.csv", { type: "text/csv" });
      const b = T2.$$('#app [data-act="addfile"]')[0]; if (b) { b.click(); await L.sleep(20); }
      Object.defineProperty(inp, "files", { value: [big], configurable: true }); inp.onchange && inp.onchange(); await L.sleep(60);
      say(`   a 61 MB file through Add From A File: "${T2.toast()}"`);
    } else say("   (no file input found)");
  }
  // ---- 5. broken files ----
  {
    const T = await fresh();
    const zip = fs.existsSync(path.join(L.REPO, "test/fixtures/import")) ? fs.readdirSync(path.join(L.REPO, "test/fixtures/import")).find((f) => /\.xlsx$/.test(f)) : null;
    const xbytes = zip ? fs.readFileSync(path.join(L.REPO, "test/fixtures/import", zip)) : null;
    const cases = [
      ["empty.csv", new Uint8Array(0)], ["bom-only.csv", enc.encode("\uFEFF")], ["binary.csv", Uint8Array.from({ length: 4096 }, (_, i) => (i * 37) & 255)],
      ["headings-only.csv", enc.encode("Name,Species\r\n")], ["one-quote.csv", enc.encode('Name,Notes\r\nMango,"never closed\r\nNoodle,x\r\n')],
      ["truncated.xlsx", xbytes ? xbytes.slice(0, Math.floor(xbytes.length / 2)) : enc.encode("PK\x03\x04")], ["not-a-zip.xlsx", enc.encode("PK this is not a zip")],
      ["backup.json", enc.encode(JSON.stringify({ format: "reptile-room-backup", version: 1, lists: { animals: [] } }))],
      ["siphon-backup.json", enc.encode(JSON.stringify({ format: "fish-room-backup", version: 1, lists: { tanks: [] } }))],
      ["truncated.json", enc.encode('{"format":"reptile-room-backup","version":1,"lists":{"animals":[{"uid":"a","summ')],
      ["array.json", enc.encode('[{"name":"Mango"}]')],
    ];
    for (const [nm, b] of cases) {
      const T1 = await fresh(); let r; try { r = await imp(T1, nm, b, { save: false }); } catch (e) { r = { toast: "THREW " + e.message, pre: "", hits: [] }; }
      say(`5. ${nm}: toast "${r.toast.slice(0, 120)}" · sheet "${r.pre.slice(0, 120)}" · errors ${T1.errors.length}${T1.errors.length ? " " + T1.errors[0].slice(0, 120) : ""}`);
    }
  }
  fs.writeFileSync(path.join(__dirname, "../out/c-import.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "../out/c-import.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(2); });
