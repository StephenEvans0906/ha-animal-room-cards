// E10 (Leaflitter): colonies with hostile names, lines, racks and notes (through Import From A Spreadsheet), sales with
// hostile buyers, platforms and notes and purchases with hostile sellers (through isopod_log, the voice script's JS copy),
// then every tab and every button on it (and in the sheet it opens) is tapped and the page scanned for markup or text
// escaped twice. Then the Available List text, the Pet Sitter Sheet's text and its preview, and the CSV exports.
// REPO=<checkout> node l-crawl.js
const fs = require("fs"), path = require("path");
const B = require("./leaf-boot.js");
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const enc = new TextEncoder();
const q = (c) => (/[",\n\r]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : String(c));
const csv = (rows) => rows.map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
(async () => {
  const a = await B.boot({ now: "2026-12-31T09:00:00", pro: true });
  const pays = [H.XSS[0], H.XSS[1], H.XSS[7], H.XSS[8], H.AMP, H.EMOJI, H.RTL, H.BIDI];
  const rows = [["Name", "Species", "Line", "From", "Rack", "Count", "Notes", "Problem"]];
  pays.forEach((p, i) => rows.push([`Colony ${i} ${p}`, "Porcellio laevis", `L${i} ${p}`, p, `R ${p}`, "~40", `${p}\n${H.XSS[3]}`, p]));
  await a.w.IsoApp.importBytes("x.csv", enc.encode(csv(rows))); await B.tick(80); a.w.document.getElementById("imgo").click(); await B.tick(300);
  say(`import: "${a.toast().slice(0, 120)}"; ${a.bins().length} bins`);
  const run = async (data) => { const r = await a.w.IsoScripts.runScript(a.w.IsoApp.store, "isopod_log", data); if (!r.ok) say(`  isopod_log ${data.event}: ${r.error}`); return r; };
  for (const b of a.bins().slice(0, 6)) {
    await run({ species: b.name, event: "Sold", quantity: "5", price: "20", buyer: H.XSS[0], platform: H.XSS[1], note: H.XSS[8] });
    await run({ species: b.name, event: "Bought", quantity: "10", price: "15", seller: H.XSS[7], note: H.XSS[2] });
    await run({ species: b.name, event: "Note", note: `${H.XSS[3]} ${H.EMOJI}` });
  }
  a.w.IsoApp.local && a.w.IsoApp.local.notify && a.w.IsoApp.local.notify(); await B.tick(120);
  let hits = 0, taps = 0; const seen = new Set();
  const report = (where) => { const x = H.scan(a.w.document, where); x.forEach((y) => say(`MARKUP ${where}: ${y.what}`)); hits += x.length; const tx = H.allText(a.w.document); const m = tx.match(/.{0,30}&(amp|lt|gt|quot|#39);.{0,30}/); if (m) say(`DOUBLE-ESCAPED ${where}: …${m[0]}…`); };
  const btns = () => [...a.sr().querySelectorAll("button, [role=button], [data-k]"), ...a.w.document.querySelectorAll("#appsheet button, #sheetbody button")].filter((b) => !b.closest(".hidden, [hidden]"));
  const nm = (b) => (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const NOT = /delete|remove|erase|reset|clear|undo|restore|import|buy|subscribe|pro\b|feedback|rate|leave|archive|cull|sign|unlink|share leaflitter|sample/i;
  const tabs = ["today", "colonies", "money", "more"];
  const reset = async (t) => { try { a.w.IsoApp.closeSheet(); } catch (e) {} for (let i = 0; i < 3; i++) await a.back(); try { await a.tab(t); } catch (e) {} await B.tick(40); };
  for (const t of tabs) {
    await reset(t); report(`tab ${t}`);
    const names = [...new Set(btns().map(nm).filter((n) => n && !NOT.test(n)))].slice(0, 60);
    for (const n of names) {
      const k = `${t}>${n.replace(/\d+/g, "#")}`; if (seen.has(k)) continue; seen.add(k);
      await reset(t); const b = btns().find((x) => nm(x) === n); if (!b) continue;
      try { b.click(); } catch (e) {} taps++; await B.tick(60); report(`${t} > ${n}`);
      const inner = [...new Set(btns().map(nm).filter((m) => m && !NOT.test(m) && !names.includes(m)))].slice(0, 12);
      for (const m of inner) {
        const k2 = `${k}>${m.replace(/\d+/g, "#")}`; if (seen.has(k2)) continue; seen.add(k2);
        await reset(t); const b1 = btns().find((x) => nm(x) === n); if (!b1) continue; b1.click(); await B.tick(50);
        const c = btns().find((x) => nm(x) === m); if (!c) continue;
        try { c.click(); } catch (e) {} taps++; await B.tick(60); report(`${t} > ${n} > ${m}`);
      }
    }
  }
  say(`\n${taps} taps; markup ${hits}; errors ${a.errs.length}: ${[...new Set(a.errs.map((e) => String(e).slice(0, 160)))].slice(0, 8).join(" | ")}`);
  // the exports: every CSV cell that starts with = + - @ carries the ' guard; quotes and newlines are quoted
  for (const k of ["bins", "log", "money"]) {
    const x = a.card()._exportData(k); const t = x.text;
    const cells = []; let cur = "", inq = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (inq) { if (ch === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') inq = false; else cur += ch; } else if (ch === '"') inq = true; else if (ch === "," || ch === "\n") { cells.push(cur.replace(/\r$/, "")); cur = ""; } else cur += ch; }
    const bad = cells.filter((c) => /^[=+\-@]/.test(c) && !/^-?\d/.test(c));
    say(`CSV ${k}: ${cells.length} cells; cells starting with = + - @ unguarded: ${bad.length}${bad.length ? " " + JSON.stringify(bad.slice(0, 3)) : ""}; balanced quotes: ${!inq}`);
  }
  fs.writeFileSync(path.join(__dirname, "../out/l-crawl.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "../out/l-crawl.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(2); });
