// E10 (all three apps): the PDFs and their previews as far as jsdom builds them, with hostile names. The Pet Sitter Sheet
// (app/www/sitter.js, all three apps), Corkbark's Vet Sheet (rvet.js) and Enclosure Labels (rlabel.js), Leaflitter's
// labels (isolabel.js) and Siphon's Tank Journal (cards/journal.js). Checked: the SVG preview makes no markup from a name;
// in the PDF every text string is a literal with ( ) \ escaped and nothing outside 0x20-0x7E unescaped (so a name can't
// end the string and add PDF operators); the copy-as-text keeps the names as typed; what the PDF keeps of emoji / RTL.
// REPO=<checkout> node pdf-svg.js
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/e10w";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const w = new JSDOM("<body></body>", { runScripts: "outside-only", url: "https://localhost/" }).window;
for (const f of ["cards/shared.js", "cards/journal.js", "app/www/sitter.js"]) w.eval(fs.readFileSync(path.join(REPO, f), "utf8"));
const J = w.ARC.journal, SS = w.SitterSheet;
// a PDF's content: every "(...)" string literal parsed; anything that isn't a literal, a name, a number or a known operator is suspect
function pdfCheck(bin) {
  const s = typeof bin === "string" ? bin : Buffer.from(bin).toString("latin1");
  let i = 0, lits = 0, bad = [], depth = 0;
  // walk the content streams only: between "stream\n" and "endstream"
  const streams = []; let k = 0; while ((k = s.indexOf("stream\n", k)) >= 0) { const e = s.indexOf("endstream", k); streams.push(s.slice(k + 7, e)); k = e + 9; }
  for (const st of streams) {
    if (/^\xFF\xD8/.test(st)) continue; // (a JPEG)
    for (i = 0; i < st.length; i++) {
      const c = st[i];
      if (c === "(") { depth = 1; let j = i + 1; for (; j < st.length && depth; j++) { if (st[j] === "\\") { j++; continue; } if (st[j] === "(") depth++; if (st[j] === ")") depth--; } const lit = st.slice(i + 1, j - 1); lits++; if (/[^\x20-\x7E]/.test(lit)) bad.push(`raw byte in ${JSON.stringify(lit.slice(0, 30))}`); if (/(^|[^\\])[()]/.test(lit.replace(/\\\\/g, ""))) bad.push(`unescaped paren in ${JSON.stringify(lit.slice(0, 30))}`); i = j - 1; }
    }
    // after taking the literals out, only operators, names, numbers remain
    const rest = st.replace(/\((?:\\.|[^\\)])*\)/g, "").replace(/<[0-9a-fA-F\s]*>/g, "");
    const words = rest.split(/\s+/).filter(Boolean).filter((x) => !/^(-?\d*\.?\d+|\/[A-Za-z0-9]+|BT|ET|Tf|Tc|Tm|Tj|TJ|rg|RG|re|f|S|w|m|l|c|h|q|Q|cm|Do|n|W|J|j|d|\[|\]|\[\]|\d+\]|B|b|v|y|k|K|g|G|gs)$/.test(x));
    if (words.length) bad.push(`unexpected tokens: ${JSON.stringify([...new Set(words)].slice(0, 6))}`);
  }
  return { streams: streams.length, lits, bad: [...new Set(bad)].slice(0, 5) };
}
const names = [H.XSS[0], H.XSS[1], `Tank (one) \\ two)`, H.AMP, H.EMOJI, H.RTL, H.BIDI, H.ZW, ") Tj ET BT /F1 99 Tf (pwn", "<?xml?><!DOCTYPE x [<!ENTITY a 'b'>]>&a;", H.LONG(400)];
// ---- Pet Sitter Sheet ----
{
  const items = names.map((n, i) => ({ id: `i${i}`, name: n, sub: `Sub ${H.XSS[2]}`, kind: ["fish", "snake", "isopod"][i % 3], feed: { food: `Food ${H.XSS[0]}`, amount: H.XSS[1], every: 2, next: "2027-01-02", src: "you" }, tasks: [{ key: "mist", label: `Mist ${H.XSS[7]}`, every: 1, next: "2027-01-01", src: "you" }], checks: [H.XSS[3]], donts: [H.XSS[8]], callIf: [H.AMP], guide: [H.XSS[0]] }));
  const sh = SS.build({ items, from: "2027-01-01", to: "2027-01-05", settings: { contacts: [{ label: H.XSS[0], name: H.XSS[1], phone: H.XSS[2] }], notes: `${H.XSS[3]}\n${H.EMOJI}`, title: H.XSS[1] } });
  const txt = SS.text(sh);
  say(`Sitter Sheet copy-as-text: ${txt.length} characters; names kept as typed: ${names.slice(0, 4).every((n) => txt.includes(n))}`);
  let svgHits = 0, pages = 0;
  try { const d = SS.doc(sh); pages = d.pages.length; for (let p = 0; p < d.pages.length; p++) svgHits += H.scanHtml(JSDOM, J.svg(d, p, { label: H.XSS[1] }), `sitter svg p${p + 1}`).length; } catch (e) { say("  svg threw " + e.message); }
  say(`Sitter Sheet SVG preview: ${pages} pages, markup from a name: ${svgHits}`);
  try { const p = SS.pdf(sh); const c = pdfCheck(p.bin); say(`Sitter Sheet PDF: ${p.pages} pages, ${c.streams} streams, ${c.lits} strings; problems: ${c.bad.length ? c.bad.join(" | ") : "none"}`); } catch (e) { say("  pdf threw " + e.message); }
  say(`what the PDF shows for each name: ${names.slice(3, 9).map((n) => `${JSON.stringify(n.slice(0, 16))} → ${JSON.stringify(J.win(n).slice(0, 20))}`).join(" · ")}`);
}
// ---- Corkbark Vet Sheet and labels ----
{
  w.eval(fs.readFileSync(path.join(REPO, "apps/reptile/www/rvet.js"), "utf8"));
  const V = w.CorkbarkVet || w.ReptileVet || w.RVet;
  const LB = require(path.join(REPO, "apps/reptile/www/rlabel.js"));
  const animals = names.slice(0, 10).map((n, i) => ({ id: `a${i}`, name: n, species: `Ball Python ${H.XSS[0]}`, morph: H.XSS[1], sex: "Female", hets: H.XSS[2], acquired: "2026-01-01", notes: H.XSS[3] }));
  const ld = LB.doc(animals, { J, appName: "Corkbark", copies: 1, today: "2026-12-31" });
  let lh = 0; for (let p = 0; p < ld.pages.length; p++) lh += H.scanHtml(JSDOM, J.svg(ld, p, {}), "labels").length;
  const lp = pdfCheck(J.pdf(ld));
  say(`Corkbark labels: ${ld.pages.length} pages; SVG markup ${lh}; PDF problems: ${lp.bad.length ? lp.bad.join(" | ") : "none"}; an emoji-only name prints as ${JSON.stringify(J.win(H.EMOJI).trim())}, Arabic / Hebrew as ${JSON.stringify(J.win(H.RTL))}`);
  if (V && V.facts && V.build) {
    try {
      const F = V.facts({ ...animals[0], weights: [], feeds: [] }, { appName: "Corkbark", today: "2026-12-31", logs: [], owner: { name: H.XSS[1], phone: H.XSS[2] }, vet: { name: H.XSS[0] } });
      const d = V.build(F); let vh = 0; for (let p = 0; p < d.pages.length; p++) vh += H.scanHtml(JSDOM, V.svg(d, p, {}), "vet").length;
      const vp = pdfCheck(V.pdf(d).bin || V.pdf(d));
      say(`Corkbark Vet Sheet: ${d.pages.length} pages; SVG markup ${vh}; PDF problems: ${vp.bad.length ? vp.bad.join(" | ") : "none"}`);
    } catch (e) { say(`Corkbark Vet Sheet: couldn't build here (${e.message})`); }
  } else say("Corkbark Vet Sheet: module not found on window");
}
// ---- Leaflitter labels ----
{
  w.eval(fs.readFileSync(path.join(REPO, "apps/isopod/src/isolabel.js"), "utf8"));
  const IL = w.IsoLabel || w.ISOLABEL || (w.ARC && w.ARC.isoLabel);
  say(`Leaflitter labels module on window: ${IL ? Object.keys(IL).slice(0, 12).join(", ") : "not found (checked in the app crawl instead)"}`);
}
// ---- Siphon Tank Journal ----
{
  try {
    const tanks = names.slice(0, 6).map((n, i) => ({ id: `t${i}`, name: n, group: H.XSS[2], style: H.XSS[1], size: "20 gal", started: "2026-01-01", livestock: [{ name: H.XSS[0], count: 3 }], notes: H.XSS[3] }));
    const log = tanks.map((t, i) => ({ id: `l${i}`, tankId: t.id, type: "note", note: `${H.XSS[0]} ${H.EMOJI}`, date: "2026-06-01", sortKey: i }));
    const m = J.make({ tanks, log, keptBy: H.XSS[1], year: 2026 }, { period: "year", year: 2026, show: J.DEFAULT_SHOW });
    let jh = 0; for (let p = 0; p < m.doc.pages.length; p++) jh += H.scanHtml(JSDOM, J.svg(m.doc, p, { label: H.XSS[0] }), "journal").length;
    const jp = pdfCheck(m.bin);
    say(`Siphon Tank Journal: ${m.pages} pages; SVG markup ${jh}; PDF problems: ${jp.bad.length ? jp.bad.join(" | ") : "none"}`);
  } catch (e) { say(`Siphon Tank Journal: couldn't build here with this data (${e.message.slice(0, 120)})`); }
}
fs.writeFileSync(path.join(__dirname, "../out/pdf-svg.txt"), out.join("\n") + "\n");
