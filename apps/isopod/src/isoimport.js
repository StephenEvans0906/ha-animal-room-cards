// Leaflitter: Import Colonies From A Spreadsheet (window.IsoImport; pure, so node tests can run it: test5843).
// More → Your Data → 📥 Import From A Spreadsheet reads another app's (or a keeper's own) CSV or .xlsx list of colonies.
// The file reading and the number and date readers are Siphon's (app/www/importer.js, window.SiphonImport, copied into
// www/lib by scripts/build.js), the same pattern Corkbark's importer uses (apps/reptile/www/rimport.js): analyze → plan.
// The columns here are a keeper's: Name, Species, Morph, Line, Count, Rack, Added and the tending dates (Misted & Fed,
// Protein, Calcium, Mancae Spotted, Top-Up), Starter Size, What I Paid and Notes. The colonies are added through
// isopod_add (IsoScripts, the rules Add Species uses), so what the form refuses is refused (and named) here too.
// A colony already on the phone (the same name) is skipped, so the same file imported twice adds nothing the second time.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.IsoImport = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const str = (x) => (x == null ? "" : String(x));
  const fmtN = (n) => Number(n).toLocaleString("en-US");
  const plural = (n, one, many) => `${fmtN(n)} ${n === 1 ? one : many || one + "s"}`;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const md = (d) => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}`;
  const title = (x) => str(x).trim().replace(/\s+/g, " ").replace(/(^|[\s(-])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());

  // the columns a keeper's colony list can have: heading words (lowercase, units and punctuation taken off) → what it is
  const SYN = [
    ["name", ["name", "colony", "colony name", "bin", "bin name", "tub", "tub name", "culture", "culture name"]],
    ["species", ["species", "species name", "isopod", "isopods", "scientific name", "latin name", "common name", "kind", "type", "genus species"]],
    ["morph", ["morph", "morphs", "variety", "color", "colour", "form", "locality", "strain"]],
    ["line", ["line", "line name", "bloodline", "lineage", "group"]],
    ["count", ["count", "rough count", "how many", "qty", "quantity", "number", "population", "pop", "size of colony", "colony size", "estimate", "est count", "estimated count", "headcount", "head count"]],
    ["rack", ["rack", "shelf", "location", "spot", "position", "rack shelf", "rack position", "shelf position", "room", "where", "rack spot"]],
    ["added", ["added", "date added", "added on", "started", "start date", "date started", "started on", "acquired", "date acquired", "acquired on", "purchased", "purchase date", "date purchased", "bought", "date", "set up", "setup", "setup date", "established", "since"]],
    ["last_care", ["misted fed", "misted & fed", "misted and fed", "last misted", "last fed", "fed", "misted", "last care", "last tended", "tended", "last watered", "watered"]],
    ["protein", ["protein", "last protein", "protein date", "protein fed"]],
    ["calcium", ["calcium", "last calcium", "calcium date", "cuttlebone"]],
    ["mancae", ["mancae", "mancae spotted", "babies", "babies spotted", "last mancae", "first mancae"]],
    ["topup", ["top up", "topup", "top-up", "last top up", "litter top up", "substrate top up", "litter", "last litter"]],
    ["starterSize", ["starter size", "starter", "started with", "starting count", "start count", "bought count", "how many bought"]],
    ["starterPrice", ["what i paid", "starter price", "paid", "price paid", "cost", "price", "purchase price", "amount paid", "spent"]],
    ["notes", ["notes", "note", "comments", "comment", "remarks", "details", "description", "memo"]],
  ];
  const LABEL = { name: "Name", species: "Species", morph: "Morph", line: "Line", count: "Count", rack: "Rack", added: "Added", last_care: "Misted & Fed", protein: "Protein", calcium: "Calcium", mancae: "Mancae Spotted", topup: "Top-Up", starterSize: "Starter Size", starterPrice: "What I Paid", notes: "Notes" };
  const DATES = ["added", "last_care", "protein", "calcium", "mancae", "topup"];
  const clean = (h) => str(h).toLowerCase().replace(/[_.]+/g, " ").replace(/\([^)]*\)|\[[^\]]*\]|[%#:*?$]/g, " ").replace(/\s+/g, " ").trim();
  function heading(h) {
    const c = clean(h);
    if (!c) return null;
    for (const [to, words] of SYN) if (words.includes(c)) return to;
    const c2 = c.replace(/-/g, " ").replace(/\s+/g, " ");
    for (const [to, words] of SYN) if (words.includes(c2)) return to;
    // "Colony Name (Tub)", "Last Misted Date", "Date Of Purchase": a known word at either end
    for (const [to, words] of SYN) if (words.some((w) => w.length > 3 && (c2.startsWith(w + " ") || c2.endsWith(" " + w)))) return to;
    return null;
  }

  // one sheet → {ok, cols, rows, order, askOrder, used, unused} or {ok: false, error}. X: SiphonImport
  function analyze(sheet, X) {
    const rows = (sheet && sheet.rows) || [];
    if (!rows.length) return { ok: false, error: "That File Is Empty" };
    // the heading row: among the first 15, the one with the most headings we know
    let h = 0, best = -1;
    for (let i = 0; i < Math.min(15, rows.length); i++) { const n = (rows[i] || []).filter((c) => heading(c)).length; if (n > best) { best = n; h = i; } }
    const head = rows[h] || [], kept = rows.map((r, i) => [r, i]).slice(h + 1).filter(([r]) => (r || []).some((c) => str(c).trim())), data = kept.map((x) => x[0]);
    const cols = head.map((c, i) => ({ i, heading: str(c).trim(), to: heading(c) })).filter((c) => c.heading);
    // only the first column of each kind is used
    const seen = new Set();
    cols.forEach((c) => { if (c.to && seen.has(c.to)) c.to = null; else if (c.to) seen.add(c.to); });
    const has = (k) => cols.some((c) => c.to === k);
    // a "Type" column of Isopods / Springtails with a Species column too is the kind, not the species
    if (!has("name") && !has("species") && !has("morph")) return { ok: false, error: "Couldn't Find Colony Names In This File: The First Row Should Name The Columns (Name Or Species, Count, Rack, Added…)" };
    if (!data.length) return { ok: false, error: "This File Has Headings But No Colonies Under Them" };
    const cells = []; cols.filter((c) => DATES.includes(c.to)).forEach((c) => data.slice(0, 2000).forEach((r) => { const v = str(r[c.i]).trim(); if (v) cells.push(v); }));
    const order = X.dateOrder(cells);
    return { ok: true, cols, rows: data, rowNos: kept.map((x) => x[1] + 1), header: h, order: order.order, askOrder: !!order.ask, used: cols.filter((c) => c.to).map((c) => c.heading), unused: cols.filter((c) => !c.to).map((c) => c.heading) };
  }

  // the analysis → the colonies that would be added. ctx: {X (SiphonImport), L (IsopodLogic), existing (the bins, as todo
  // items), order ("mdy" | "dmy"), today (YYYY-MM-DD)}
  function plan(an, ctx) {
    const X = ctx.X, L = ctx.L, today = ctx.today, order = ctx.order || an.order;
    const col = (k) => an.cols.find((c) => c.to === k);
    const cell = (r, k) => { const c = col(k); return c ? str(r[c.i]).trim() : ""; };
    const have = new Set((ctx.existing || []).map((it) => str(it.summary).trim().toLowerCase()));
    const out = { colonies: [], dupes: 0, dupeNames: [], bad: [], badMore: 0 };
    const rowNo = (i) => (an.rowNos ? an.rowNos[i] : an.header + i + 2); // (the spreadsheet's own row number)
    const addBad = (row, why) => { if (out.bad.length < 50) out.bad.push(`Row ${row}: ${why}`); else out.badMore++; };
    const taken = new Set();
    an.rows.forEach((r, i) => {
      const rn = rowNo(i), said = (k) => `${LABEL[k]} ${cell(r, k).slice(0, 24)}`;
      const sp = title(cell(r, "species")), mo = title(cell(r, "morph"));
      // the colony's name: its Name; else the morph ("Dairy Cow"), else the species
      let nm = title(cell(r, "name") || mo || sp).slice(0, 80).trim();
      if (!nm) { addBad(rn, "No Name, Species Or Morph"); return; }
      if (L && L.binNameErr && L.binNameErr(nm)) { addBad(rn, `${nm}: ${L.binNameErr(nm)}`); return; }
      if (have.has(nm.toLowerCase())) { out.dupes++; if (out.dupeNames.length < 6) out.dupeNames.push(nm); return; }
      // two rows with one name (two tubs of Dairy Cow): the second is Dairy Cow #2, as Add Several Bins names them
      if (taken.has(nm.toLowerCase())) { let k = 2; while (taken.has(`${nm} #${k}`.toLowerCase()) || have.has(`${nm} #${k}`.toLowerCase())) k++; nm = `${nm} #${k}`; }
      const mixed = /\b(mixed|mix|cleanup crew|clean up crew|cuc)\b/i.test(`${nm} ${sp}`);
      if (!mixed && L && L.twoNames && L.twoNames(nm)) { addBad(rn, `${nm}: A Bin Holds One Line (Give Each Line Or Species Its Own Row)`); return; }
      const c = { name: nm, row: rn, data: { species: nm }, set: {} };
      if (mixed) c.data.mixed = true;
      if (sp && sp.toLowerCase() !== nm.toLowerCase()) c.species = sp;
      if (mo && mo.toLowerCase() !== nm.toLowerCase()) c.morph = mo;
      // Count: as Add Species reads it ("~40", "20-30", "1.5k"); one it can't read is left out and named
      const cnt = cell(r, "count");
      if (cnt) {
        const p = L ? L.countParse(cnt) : { n: +cnt };
        if (p.n == null || p.n > 100000 || /^\s*-/.test(cnt) || (L && L.badComma && L.badComma(cnt))) addBad(rn, `${said("count")} Not Read: Not Used`);
        else c.data.count = cnt.replace(/\s+/g, " ").slice(0, 40);
      }
      for (const [k, kind] of [["starterSize", "whole"], ["starterPrice", "money"]]) {
        let v = cell(r, k); if (!v) continue;
        if (kind === "money") v = v.replace(/^\s*(us)?\$\s*/i, "").replace(/\s*(usd|dollars?)$/i, "");
        const e = L ? (kind === "money" ? L.moneyErr(v, LABEL[k]) : L.wholeErr(v, LABEL[k])) : "";
        if (e) addBad(rn, `${said(k)} Not Read: Not Used`); else c.data[k] = v;
      }
      // the dates: Added, and the last of each tending kind; one in the future, or not a date, is named and left out
      for (const k of DATES) {
        const raw = cell(r, k); if (!raw) continue;
        const d = X.readDate(raw, order);
        if (!d) { addBad(rn, `${said(k)} Isn't A Date: Not Used`); continue; }
        if (d.date > today) { addBad(rn, `${said(k)} Is In The Future: Not Used`); continue; }
        if (d.date < "1990-01-01") { addBad(rn, `${said(k)} Is Too Long Ago: Not Used`); continue; }
        if (k === "added") c.added = d.date; else c.set[k] = d.date;
      }
      const line = title(cell(r, "line"));
      if (line && !mixed) { if (L && L.twoLines && L.twoLines(line)) addBad(rn, `${said("line")}: A Bin Holds One Line: Not Used`); else c.set.line = line.slice(0, 60); }
      // Notes: the file's notes, with the rack (and a species or morph that isn't in the name) kept with them
      const rack = cell(r, "rack").replace(/\s+/g, " ").slice(0, 40);
      if (rack) { c.rack = rack; c.set.rack = rack; } // (and the Rack Or Shelf the Tending Round walks by, isotend.js)
      const extra = [rack ? `Rack: ${rack}` : "", c.species && !nm.toLowerCase().includes(c.species.toLowerCase()) ? `Species: ${c.species}` : "", c.morph && !nm.toLowerCase().includes(c.morph.toLowerCase()) ? `Morph: ${c.morph}` : ""].filter(Boolean);
      const notes = [extra.join(" · "), cell(r, "notes")].filter(Boolean).join("\n");
      if (notes) { if (notes.length > 2000) addBad(rn, "Notes Are Longer Than 2,000 Characters: Cut To Fit"); c.set.notes = notes.slice(0, 2000); }
      taken.add(nm.toLowerCase());
      out.colonies.push(c);
    });
    return out;
  }
  // what the guide is asked to match a colony to: "Porcellio Laevis Dairy Cow", then its name
  const guideAsks = (c) => [c.species && c.morph ? `${c.species} ${c.morph}` : "", c.morph ? `${c.morph}` : "", c.name, c.species || ""].filter(Boolean);

  // the template "Download A Template" gives
  const TEMPLATE_HEAD = ["Name", "Species", "Count", "Rack", "Added", "Misted & Fed", "What I Paid", "Notes"];
  function template(today) {
    const t = str(today) || "2026-12-01", us = (d) => `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}`;
    const rows = [TEMPLATE_HEAD, ["Dairy Cow", "Porcellio laevis", "60", "Rack A · Shelf 1", us(t), us(t), "35", "From the winter show"], ["Rubber Ducky", "Cubaris sp.", "~24", "Rack A · Shelf 2", us(t), "", "60", ""]];
    return "\uFEFF" + rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n") + "\r\n";
  }

  return { SYN, LABEL, DATES, heading, analyze, plan, guideAsks, template, plural, md };
});
