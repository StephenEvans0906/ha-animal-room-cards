// Leaflitter: Import Colonies From A Spreadsheet (window.IsoImport; pure, so node tests can run it: test5843).
// More → Your Data → 📥 Import From A Spreadsheet reads another app's (or a keeper's own) CSV or .xlsx list of colonies.
// The file reading and the number and date readers are Siphon's (app/www/importer.js, window.SiphonImport, copied into
// www/lib by scripts/build.js), the same pattern Corkbark's importer uses (apps/reptile/www/rimport.js): analyze → plan.
// The columns here are a keeper's: Name, Species (linked to the care guide), Morph, Line, Generation, From / Source, Split
// From, Count, Rack and Shelf (joined into Rack Or Shelf), Added and the tending dates (Misted & Fed, Protein, Calcium,
// Mancae Spotted, Top-Up), Starter Size, What I Paid and Notes, plus every column of the app's own Bins export (test5980:
// export → import → export is the same file). The preview's Columns step lets the keeper send each column to a field, Add
// To Notes or Not Used; a column nothing matches goes into each colony's notes as "Heading: value" (importfix, Dec 30 2026:
// l-collector lost Species, Line, Source and Shelf). "I'm Caught Up" starts each undated schedule today (on when the file
// has no tending dates), so an imported rack isn't all overdue (test5981). The colonies are added through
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
  const cut16 = (s, n) => { s = String(s); if (s.length <= n) return s; const c = s.charCodeAt(n - 1); return s.slice(0, c >= 0xD800 && c <= 0xDBFF ? n - 1 : n); }; // (a cut on a whole character: E10 #8)
  const title = (x) => str(x).replace(/[\u200B\u200C\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]|(?<!\p{Extended_Pictographic}\uFE0F?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu, "").replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim().replace(/(^|[\s(-])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());

  // the columns a keeper's colony list can have: heading words (lowercase, units and punctuation taken off) → what it is.
  // The app's own Bins export (Export → Bins · CSV) uses these headings too, so an export imports back as it was (test5980).
  const SYN = [
    ["name", ["name", "colony", "colony name", "bin", "bin name", "tub", "tub name", "culture", "culture name", "bin id", "bin code", "tub id"]],
    ["kind", ["kind", "isopods or springtails", "bin kind", "colony kind"]],
    ["species", ["species", "species name", "isopod", "isopods", "scientific name", "latin name", "common name", "type", "genus species", "genus", "taxon", "species guide"]],
    ["morph", ["morph", "morphs", "variety", "color", "colour", "form", "locality", "strain"]],
    ["line", ["line", "line name", "bloodline", "lineage", "group"]],
    ["gen", ["generation", "gen", "filial", "f gen", "f generation", "generations"]],
    ["lineFrom", ["from", "source", "breeder", "bought from", "seller", "vendor", "supplier", "shop", "origin", "breeder or shop", "from breeder or shop", "line from", "source breeder"]],
    ["parent", ["parent", "parent bin", "parents", "split from", "mother colony", "from bin", "parent colony"]],
    ["selFor", ["selected for", "selecting for", "selection", "bred for"]],
    ["count", ["count", "count as typed", "rough count", "how many", "qty", "quantity", "number", "population", "pop", "size of colony", "colony size", "estimate", "est count", "estimated count", "headcount", "head count"]],
    ["rack", ["rack", "rack or shelf", "location", "spot", "position", "rack shelf", "rack position", "room", "where", "rack spot", "rack number", "rack no"]],
    ["shelf", ["shelf", "shelf number", "shelf no", "level", "tier", "shelf position"]],
    ["added", ["added", "date added", "added on", "started", "start date", "date started", "started on", "acquired", "date acquired", "acquired on", "purchased", "purchase date", "date purchased", "bought", "date", "set up", "setup", "setup date", "established", "since"]],
    ["last_care", ["misted fed", "misted & fed", "misted and fed", "last misted", "last fed", "fed", "misted", "last care", "last tended", "tended", "last watered", "watered"]],
    ["protein", ["protein", "last protein", "protein date", "protein fed"]],
    ["calcium", ["calcium", "last calcium", "calcium date", "cuttlebone"]],
    ["mancae", ["mancae", "mancae spotted", "mancae seen", "babies", "babies spotted", "last mancae", "first mancae"]],
    ["topup", ["top up", "topup", "top-up", "last top up", "litter top up", "substrate top up", "litter", "last litter"]],
    ["problem", ["problem", "problems", "issue", "issues", "pests"]],
    ["quarantine", ["quarantine since", "quarantine", "quarantined", "in quarantine since", "quarantine start"]],
    ["qdays", ["quarantine days", "quarantine for", "quarantine length"]],
    ["archived", ["archived", "archive", "retired"]],
    ["every_mist", ["misting every", "mist every", "misting every days", "misted & fed every", "misted fed every"]],
    ["every_protein", ["protein every", "protein every days"]],
    ["every_calcium", ["calcium every", "calcium every days"]],
    ["every_topup", ["top up every", "top-up every", "topup every", "litter every"]],
    ["starterSize", ["starter size", "starter", "started with", "starting count", "start count", "bought count", "how many bought"]],
    ["starterPrice", ["what i paid", "starter price", "paid", "price paid", "cost", "price", "purchase price", "amount paid", "spent"]],
    ["notes", ["notes", "note", "comments", "comment", "remarks", "details", "description", "memo"]],
  ];
  // a heading that is exactly this beats another column of the same kind ("Count As Typed" over the export's plain "Count")
  const PREFER = new Set(["count as typed", "rack or shelf"]);
  const LABEL = { name: "Name", kind: "Kind", species: "Species", morph: "Morph", line: "Line", gen: "Generation", lineFrom: "From (Breeder Or Shop)", parent: "Split From", selFor: "Selected For", count: "Count", rack: "Rack Or Shelf", shelf: "Shelf", added: "Added", last_care: "Misted & Fed", protein: "Protein", calcium: "Calcium", mancae: "Mancae Spotted", topup: "Top-Up", problem: "Problem", quarantine: "Quarantine Since", qdays: "Quarantine Days", archived: "Archived", every_mist: "Misting Every (Days)", every_protein: "Protein Every (Days)", every_calcium: "Calcium Every (Days)", every_topup: "Top-Up Every (Days)", starterSize: "Starter Size", starterPrice: "What I Paid", notes: "Notes" };
  // what a column can be in the preview's Columns step: a field, Add To Notes ("Heading: value" lines), or Not Used
  const TARGETS = SYN.map(([k]) => [k, LABEL[k]]).concat([["xnote", "Add To Notes"], ["skip", "Not Used"]]);
  const DATES = ["added", "last_care", "protein", "calcium", "mancae", "topup", "quarantine"];
  const TEND = ["last_care", "protein", "calcium", "topup"];
  const clean = (h) => str(h).toLowerCase().replace(/[_./\\]+/g, " ").replace(/\([^)]*\)|\[[^\]]*\]|[%#:*?$]/g, " ").replace(/\s+/g, " ").trim();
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

  // one sheet → {ok, cols, rows, order, askOrder, used, noted, unused} or {ok: false, error}. X: SiphonImport.
  // map: the Columns step's choices ({column index: field | "xnote" | "skip"}), over the guesses from the headings
  function analyze(sheet, X, map) {
    const rows = (sheet && sheet.rows) || [];
    if (!rows.length) return { ok: false, error: "That File Is Empty" };
    // the heading row: among the first 15, the one with the most headings we know
    let h = 0, best = -1;
    for (let i = 0; i < Math.min(15, rows.length); i++) { const n = (rows[i] || []).filter((c) => heading(c)).length; if (n > best) { best = n; h = i; } }
    const head = rows[h] || [], kept = rows.map((r, i) => [r, i]).slice(h + 1).filter(([r]) => (r || []).some((c) => str(c).trim())), data = kept.map((x) => x[0]);
    const cols = head.map((c, i) => ({ i, heading: str(c).trim(), guess: heading(c) })).filter((c) => c.heading);
    // only one column of each kind is read: the first, or one headed exactly as the app's export says it ("Count As Typed")
    const seen = new Map();
    cols.forEach((c) => {
      if (!c.guess) return;
      const o = seen.get(c.guess);
      if (!o) { seen.set(c.guess, c); return; }
      // (the app's own export carries Count beside Count As Typed: that plain Count is the same number, so it's left out
      // quietly, Not Used, rather than added to every colony's notes)
      if (PREFER.has(clean(c.heading)) && !PREFER.has(clean(o.heading))) { o.guess = null; o.dup = c.guess; seen.set(c.guess, c); } else if (PREFER.has(clean(o.heading))) { c.dup = c.guess; c.guess = null; } else c.guess = null;
    });
    // what nothing matched goes into the notes as "Heading: value" lines, unless the Columns step says Not Used
    cols.forEach((c) => {
      c.samples = data.slice(0, 40).map((r) => str(r[c.i]).trim()).filter(Boolean).slice(0, 3);
      c.to = c.guess || (c.dup ? "skip" : "xnote");
      const m = map && Object.prototype.hasOwnProperty.call(map, c.i) ? map[c.i] : null;
      if (m && TARGETS.some(([k]) => k === m)) c.to = m;
    });
    // a field picked for a second column moves the first one to the notes (as Siphon's Columns step does)
    if (map) { const by = new Map(); cols.filter((c) => map[c.i] === c.to).forEach((c) => by.set(c.to, c)); cols.forEach((c) => { if (!["xnote", "skip"].includes(c.to) && by.has(c.to) && by.get(c.to) !== c) c.to = "xnote"; }); }
    const one = new Set(); cols.forEach((c) => { if (["xnote", "skip"].includes(c.to)) return; if (one.has(c.to)) c.to = "xnote"; else one.add(c.to); });
    const has = (k) => cols.some((c) => c.to === k);
    if (!has("name") && !has("species") && !has("morph")) return { ok: false, error: "Couldn't Find Colony Names In This File: The First Row Should Name The Columns (Name Or Species, Count, Rack, Added…)", cols };
    if (!data.length) return { ok: false, error: "This File Has Headings But No Colonies Under Them" };
    const cells = []; cols.filter((c) => DATES.includes(c.to)).forEach((c) => data.slice(0, 2000).forEach((r) => { const v = str(r[c.i]).trim(); if (v) cells.push(v); }));
    const order = X.dateOrder(cells);
    return { ok: true, cols, rows: data, rowNos: kept.map((x) => x[1] + 1), header: h, order: order.order, askOrder: !!order.ask, tending: cols.some((c) => TEND.includes(c.to)),
      used: cols.filter((c) => !["xnote", "skip"].includes(c.to)).map((c) => c.heading), noted: cols.filter((c) => c.to === "xnote").map((c) => c.heading), unused: cols.filter((c) => c.to === "skip" && !(c.dup && !(map && map[c.i]))).map((c) => c.heading) };
  }
  // "R1", "1" → "Rack 1 · Shelf 1"-style text for Rack Or Shelf (one box: the Tending Round walks by it, isotend.js)
  const rackText = (rack, shelf) => {
    const r = str(rack).replace(/\s+/g, " ").trim(), s = str(shelf).replace(/\s+/g, " ").trim();
    const rr = /^\d+$/.test(r) ? `Rack ${r}` : r, ss = /^\d+$/.test(s) ? `Shelf ${s}` : s;
    return [rr, ss].filter(Boolean).join(" · ");
  };
  // a name that is only a bin code ("R1-S1-1", "T-04"): no word of three letters
  const codeOnly = (s) => /\d/.test(s) && !/\p{L}{3,}/u.test(s);
  const YES = /^(y|yes|true|1|x|✓|archived)$/i;

  // the analysis → the colonies that would be added. ctx: {X (SiphonImport), L (IsopodLogic), existing (the bins, as todo
  // items), order ("mdy" | "dmy"), today (YYYY-MM-DD), caughtUp (the tending a row doesn't date starts today)}
  function plan(an, ctx) {
    const X = ctx.X, L = ctx.L, today = ctx.today, order = ctx.order || an.order;
    const col = (k) => an.cols.find((c) => c.to === k);
    const cell = (r, k) => { const c = col(k); return c ? str(r[c.i]).trim() : ""; };
    const have = new Set((ctx.existing || []).map((it) => str(it.summary).trim().toLowerCase()));
    const haveRec = new Map((ctx.existing || []).map((it) => { let d = {}; try { d = JSON.parse(it.description || "{}") || {}; } catch (e) { /* (not a record) */ } return [str(it.summary).trim().toLowerCase(), d]; }));
    const out = { colonies: [], dupes: 0, dupeNames: [], bad: [], badMore: 0 };
    const rowNo = (i) => (an.rowNos ? an.rowNos[i] : an.header + i + 2); // (the spreadsheet's own row number)
    const addBad = (row, why) => { if (out.bad.length < 50) out.bad.push(`Row ${row}: ${why}`); else out.badMore++; };
    const taken = new Set(), extraCols = an.cols.filter((c) => c.to === "xnote");
    const one = (s) => str(s).replace(/\s+/g, " ").trim();
    an.rows.forEach((r, i) => {
      const rn = rowNo(i), said = (k) => `${LABEL[k]} ${cell(r, k).slice(0, 24)}`;
      // (the species as typed: "Cubaris sp." keeps its lowercase "sp.")
      const kindT = cell(r, "kind"), sp = one(cell(r, "species") || (kindT && !/spring|mix|^isopods?$|^cleanup/i.test(kindT) ? kindT : "")), mo = title(cell(r, "morph"));
      // the colony's name: its Name; else the morph ("Dairy Cow"), else the species. A name that's only a bin code takes the
      // morph or species after it ("R1-S1-1 Rubber Ducky"), so the list says what lives there
      let nm0 = cell(r, "name");
      if (nm0 && codeOnly(nm0) && (mo || sp)) nm0 = `${nm0} ${mo || sp}`;
      let nm = cut16(title(nm0 || mo || sp), 80).trim(); // (never half an emoji: E10 #8)
      if (!nm) { addBad(rn, "No Name, Species Or Morph"); return; }
      if (L && L.binNameErr && L.binNameErr(nm)) { addBad(rn, `${nm}: ${L.binNameErr(nm)}`); return; }
      // (R13a #5: the phone's bin of this name is another species (the guide links the row's Species elsewhere): this
      // one is "Name #2", as a second row of the name is, and that name again next time, so the same file twice adds nothing)
      if (have.has(nm.toLowerCase()) && sp && ctx.G) {
        const rowG = guideFor({ name: nm, species: sp, morph: mo, data: {} }, ctx.G), other = (n) => { const d = haveRec.get(n.toLowerCase()); return !!(rowG && d && d.guide && d.guide !== rowG); };
        if (other(nm)) { const base = nm; let k = 2; while (have.has(`${base} #${k}`.toLowerCase()) ? other(`${base} #${k}`) : taken.has(`${base} #${k}`.toLowerCase())) k++; nm = `${base} #${k}`; if (!have.has(nm.toLowerCase())) out.renamed = (out.renamed || 0) + 1; }
      }
      if (have.has(nm.toLowerCase())) { out.dupes++; if (out.dupeNames.length < 6) out.dupeNames.push(nm); return; }
      // two rows with one name (two tubs of Dairy Cow): the second is Dairy Cow #2, as Add Several Bins names them
      if (taken.has(nm.toLowerCase())) { let k = 2; while (taken.has(`${nm} #${k}`.toLowerCase()) || have.has(`${nm} #${k}`.toLowerCase())) k++; nm = `${nm} #${k}`; }
      const spring = /spring/i.test(kindT);
      const mixed = /mix/i.test(kindT) || /\b(mixed|mix|cleanup crew|clean up crew|cuc)\b/i.test(`${nm} ${sp}`);
      if (!mixed && L && L.twoNames && L.twoNames(nm)) { addBad(rn, `${nm}: A Bin Holds One Line (Give Each Line Or Species Its Own Row)`); return; }
      const c = { name: nm, row: rn, data: { species: nm }, set: {} };
      if (mixed) c.data.mixed = true;
      if (spring) c.data.kind = "springtail";
      if (sp && sp.toLowerCase() !== nm.toLowerCase()) c.species = sp;
      if (mo && mo.toLowerCase() !== nm.toLowerCase()) c.morph = mo;
      // Count: as Add Species reads it ("~40", "20-30", "1.5k"); one it can't read is left out and named
      // (a blank Count As Typed in the app's export means the plain Count beside it is the number)
      const dupC = an.cols.find((c) => c.dup === "count" && c.to === "skip"), cnt = cell(r, "count") || (dupC ? str(r[dupC.i]).trim() : "");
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
        if (k === "added") c.added = d.date; else if (k === "quarantine") c.set.quarantine = { since: d.date, days: 28 }; else c.set[k] = d.date;
      }
      if (c.set.quarantine) { const q = cell(r, "qdays"); if (q) { const n = L && L.wholeNum ? L.wholeNum(q) : +q; if (n >= 1 && n <= 365) c.set.quarantine.days = n; else addBad(rn, `${said("qdays")} Not Read: 28 Days Used`); } }
      // "I'm caught up": the tending this row doesn't date is done today, so its schedule starts today (not overdue)
      if (ctx.caughtUp) for (const k of TEND) if (!c.set[k] && !(spring && (k === "protein" || k === "calcium"))) c.set[k] = today;
      // the colony's own schedules (Edit Bin's "Every" boxes): days, 0 = none
      for (const k of ["mist", "protein", "calcium", "topup"]) {
        const raw = cell(r, `every_${k}`); if (!raw) continue;
        const n = L && L.wholeNum ? L.wholeNum(raw) : +raw;
        if (n >= 0 && n <= 365) { c.set.every = c.set.every || {}; c.set.every[k] = n; } else addBad(rn, `${said(`every_${k}`)} Not Read: Not Used`);
      }
      // its lineage (Edit Bin → Line): Line, Generation, From, Selected For, and the bin it was split from
      const line = title(cell(r, "line"));
      if (line && !mixed) { if (L && L.twoLines && L.twoLines(line)) addBad(rn, `${said("line")}: A Bin Holds One Line: Not Used`); else c.set.line = line.slice(0, 40); }
      const gen = one(cell(r, "gen"));
      if (gen && !mixed) c.set.gen = (/^f\d+$/i.test(gen) ? gen.toUpperCase() : gen).slice(0, 12);
      for (const k of ["lineFrom", "selFor", "parent"]) { const v = one(cell(r, k)); if (v && !(mixed && k !== "parent")) c.set[k] = v.slice(0, k === "parent" ? 80 : 60); }
      const prob = one(cell(r, "problem")); if (prob) c.set.problem = prob.slice(0, 200);
      if (YES.test(cell(r, "archived"))) c.set.archived = true;
      // Rack Or Shelf: the rack, and the shelf after it ("Rack 1 · Shelf 2")
      const rack = rackText(cell(r, "rack"), cell(r, "shelf")).slice(0, 40);
      if (rack) { c.rack = rack; c.set.rack = rack; }
      // Notes: the morph when the name doesn't say it, each column put in the notes ("Heading: value", a line each), then
      // the file's own notes. The species goes there too when the guide doesn't know it (importSave: c.speciesNote)
      const extra = [c.morph && !nm.toLowerCase().includes(c.morph.toLowerCase()) ? `Morph: ${c.morph}` : ""]
        .concat(extraCols.map((x) => { const v = str(r[x.i]).trim(); return v ? `${x.heading}: ${v.replace(/\s+/g, " ")}` : ""; })).filter(Boolean);
      if (c.species) c.speciesNote = `Species: ${c.species}`;
      const notes = extra.concat(cell(r, "notes") ? [str(r[col("notes").i]).replace(/\r\n?/g, "\n").trim()] : []).join("\n");
      if (notes) { if (notes.length > 2000) addBad(rn, "Notes Are Longer Than 2,000 Characters: Cut To Fit"); c.set.notes = cut16(notes, 2000); }
      taken.add(nm.toLowerCase());
      out.colonies.push(c);
    });
    return out;
  }
  // the guide entry a colony is linked to on import (G: the app's species guide, isoguide.js), or null. The Species column
  // first when it names one entry with no morphs under it ("Porcellio laevis Dairy Cow", "Cubaris sp. Rubber Ducky"), else
  // the species and morph, the morph, the name, and last the species alone ("Porcellio laevis" for a bin named Dairy Cow is
  // that morph, not the species)
  function guideFor(c, G) {
    if (!G || !G.match || !G.byId || c.data.mixed || c.data.kind === "springtail") return null;
    const sure = (q) => { if (!q) return null; try { const m = G.match(q); return m && m.id && G.byId(m.id) ? m.id : null; } catch (e) { return null; } };
    const leaf = (id) => !!id && !(G.list || []).some((e) => e.morphOf === id);
    const s0 = sure(c.species);
    if (s0 && leaf(s0)) return s0;
    for (const q of guideAsks(c)) { const id = sure(q); if (id) return id; }
    return s0;
  }
  // what the guide is asked to match a colony to: "Porcellio Laevis Dairy Cow", then its name
  const guideAsks = (c) => [c.species && c.morph ? `${c.species} ${c.morph}` : "", c.morph ? `${c.morph}` : "", c.name.replace(/\s*#\d+$/, ""), c.species || ""].filter(Boolean);

  // the template "Download A Template" gives: the columns the importer reads, lineage included
  const TEMPLATE_HEAD = ["Name", "Species", "Count", "Rack Or Shelf", "Line", "Generation", "From", "Added", "Misted & Fed", "What I Paid", "Notes"];
  function template(today) {
    const t = str(today) || "2026-12-01", us = (d) => `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}`;
    const rows = [TEMPLATE_HEAD, ["Dairy Cow", "Porcellio laevis", "60", "Rack A · Shelf 1", "Line A", "F2", "Bug Co", us(t), us(t), "35", "From the winter show"], ["Rubber Ducky", "Cubaris sp.", "~24", "Rack A · Shelf 2", "", "", "", us(t), "", "60", ""]];
    return "\uFEFF" + rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\r\n") + "\r\n";
  }

  return { SYN, LABEL, TARGETS, DATES, TEND, heading, analyze, plan, guideFor, guideAsks, rackText, template, plural, md };
});
