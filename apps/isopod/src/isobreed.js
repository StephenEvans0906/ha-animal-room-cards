// Leaflitter breeder tools (app only; the dashboard card never loads this): Add Several Bins, Split Into New Bins, Cull Or
// Sell Out, and the Sales Log. Drawn by isolayout.js as bottom sheets in the card's own popup style. Every save goes through
// the card's scripts (isopod_add, isopod_log) and its Undo, recount and Pro gate, so there are no rules of their own here:
// a split is the card's Split (two entries tied by `pair`), a cull is a Loss, a sale a Sold, a gift a Traded.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOBREED) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I_LOG = "todo.isopod_log", I_BINS = "todo.isopods";
  const MAX_BINS = 50, MAX_SPLIT = 20;
  const L = () => W.IsopodLogic || {};
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const pro = () => W.IsoPro || null;
  const SELL = () => ARC.ISOSELL || null; // (isosell.js: Buyer Book, Waitlist, sale details, Available List)
  const fmtN = (n) => Number(n).toLocaleString("en-US");
  const pretty = (d) => (ARC.prettyShort ? ARC.prettyShort(d) : d);
  const money = (v) => (ARC.fmtMoney ? ARC.fmtMoney(v) : `$${(+v || 0).toFixed(2)}`);
  // a bin name typed loosely: trimmed, one space between words, each word's first letter a capital (the card does the same)
  const titleName = (s) => String(s || "").trim().replace(/\s+/g, " ").replace(/(^|[\s(])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
  // "Dairy Cow (Line B) #3" → "Dairy Cow (Line B)": the name a numbered set of bins shares
  const baseOf = (name) => String(name || "").replace(/\s*#\d+$/, "").trim();
  // the species a bin belongs to, for grouping: the name without its number and without a "(Line …)" part
  const speciesOf = (name) => baseOf(name).replace(/\s*\([^)]*\)\s*$/, "").trim() || String(name || "");
  const countOf = (b) => { try { return L().binCount ? L().binCount(b._d || parse(b.description)) : { n: null, text: "" }; } catch (e) { return { n: null, text: "" }; } };
  const wholeNum = (t) => (L().wholeNum ? L().wholeNum(t) : /^\d+$/.test(String(t).trim()) ? +String(t).trim() : NaN); // (the shared reader)
  // the next free numbers for "base #n": after the highest number already used, never reusing a name (archived ones too)
  function nextNames(card, base, n) {
    const all = card._items(I_BINS).map((x) => String(x.summary || ""));
    const taken = new Set(all.map((x) => x.toLowerCase()));
    const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*#(\\d+)$`, "i");
    let hi = 0; for (const x of all) { const m = re.exec(x); if (m) hi = Math.max(hi, +m[1]); }
    if (!hi && taken.has(base.toLowerCase())) hi = 1; // "Dairy Cow" already there: the new ones are #2, #3…
    const out = []; for (let i = hi + 1; out.length < n; i++) { const nm = `${base} #${i}`; if (!taken.has(nm.toLowerCase())) out.push(nm); }
    return out;
  }
  // the new bins' names: the one typed (several: "Name #1", "Name #2"…), else the next free numbers of the source's name
  function splitNames(card, from, typed, n) {
    const t = titleName(typed);
    if (!t) return nextNames(card, baseOf(from), n);
    return n === 1 ? [t] : nextNames(card, baseOf(t), n);
  }
  // a new bin made a springtail culture (Add Several Bins with Kind Springtails, or a split of a culture): its kind, and the
  // care card of the culture it came from (or of any culture already here). Returns "" or why it couldn't.
  async function makeKind(card, name, fromBin) {
    try {
      const items = (await card._fresh(I_BINS)) || card._items(I_BINS), it = items.find((x) => x.summary === name);
      if (!it) return `${name} Not Found`;
      const src = fromBin || card._model().bins.find((b) => b._d.kind === "springtail" && b._d.care && typeof b._d.care === "object");
      const d = { ...parse(it.description), kind: "springtail" };
      if (src && src._d && src._d.care && typeof src._d.care === "object") d.care = { ...src._d.care };
      await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: it.uid, description: JSON.stringify(card._stamp(I_BINS, d)) });
      return "";
    } catch (e) { return `${name} Isn't Marked As Springtails (${e.message || e})`; }
  }
  const head = (id, title) => `<div class="mhead"><div class="mtitle" id="${id}t" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><button class="x" data-isotool="" aria-label="Close">✕</button></div>`;
  const wrap = (id, title, body) => `<div class="overlay iso-sheet" id="isotoolov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="${id}t">${head(id, title)}${body}</div></div>`;
  // the app keeps the data (Leaflitter): several adds and entries go in one journalled save (isopod_batch)
  const oneSave = (card) => !!(card._hass && card._hass.local && card._hasScript && card._hasScript("isopod_batch"));
  const liveBins = (card) => card._model().bins.filter((b) => !b._d.archived);
  const binOpts = (card, sel) => liveBins(card).map((b) => { const c = countOf(b); return `<option value="${esc(b.summary)}" ${b.summary === sel ? "selected" : ""}>${esc(b.summary)}${c.n != null ? ` (${fmtN(c.n)})` : ""}</option>`; }).join("");

  // ---------- the Colony Tools menu (Colonies' ⋯ button) ----------
  function toolsHtml(card) {
    const s = card._state, n = liveBins(card).length, list = s.isoView === "list";
    // (with the shared app kit: kit rows in one group, as Corkbark's ⋮ More Options)
    const K = window.APPKIT;
    if (K) {
      const krow = (attrs, icon, title, sub, dis) => `<button class="iso-tool k-row" ${attrs} ${dis ? "disabled" : ""}><span class="k-row-av" aria-hidden="true">${icon}</span><span class="k-row-main"><span class="k-row-t">${esc(title)}</span><span class="k-row-sub">${esc(sub)}</span></span><span class="k-chev" aria-hidden="true">${K.icon("chev", 20)}</span></button>`;
      return wrap("isotools", "Colony Tools", `<div class="iso-more k-group">${krow('data-isotool="bulk"', "📦", "Add Several Bins", "A new species or line in numbered bins, all at once")}${krow('data-isotool="split"', "✂️", "Split Into New Bins", n ? "Move part of a colony into one or more new bins" : "Add a colony first", !n)}${krow('data-isotool="cull"', "🧮", "Cull Or Sell Out", n ? "Take some or all out of a colony: sold, culled, given away or lost" : "Add a colony first", !n)}${krow('data-isotool="sales"', "🧾", "Sales Log", "Every sale and trade, with totals and top buyers")}${krow('id="isoview"', list ? "▦" : "☰", list ? "Show As Photo Cards" : "Show As A List", list ? "Big cards with each colony's photo" : "A compact list grouped by species, for big collections")}</div>`);
    }
    const row = (tool, icon, title, sub, dis) => `<button class="iso-row iso-tool" data-isotool="${tool}" ${dis ? "disabled" : ""}><span aria-hidden="true">${icon}</span><span class="nm">${esc(title)}<small>${esc(sub)}</small></span><span class="chev" aria-hidden="true">›</span></button>`;
    return wrap("isotools", "Colony Tools", `<div class="iso-more">
      ${row("bulk", "📦", "Add Several Bins", "A new species or line in numbered bins, all at once")}
      ${row("split", "✂️", "Split Into New Bins", n ? "Move part of a colony into one or more new bins" : "Add a colony first", !n)}
      ${row("cull", "🧮", "Cull Or Sell Out", n ? "Take some or all out of a colony: sold, culled, given away or lost" : "Add a colony first", !n)}
      ${row("sales", "🧾", "Sales Log", "Every sale and trade, with totals and top buyers")}
      <button class="iso-row iso-tool" id="isoview"><span aria-hidden="true">${list ? "▦" : "☰"}</span><span class="nm">${list ? "Show As Photo Cards" : "Show As A List"}<small>${list ? "Big cards with each colony's photo" : "A compact list grouped by species, for big collections"}</small></span><span class="chev" aria-hidden="true">›</span></button>
    </div>`);
  }

  // ---------- Add Several Bins ----------
  function bulkHtml(card) {
    const f = card._state.isoBulk || {};
    const species = [...new Set(card._items(I_BINS).map((x) => speciesOf(x.summary)))].sort();
    const base = titleName(f.sp || "") + (titleName(f.line || "") ? ` (${titleName(f.line)})` : "");
    const n = wholeNum(f.n || "");
    const names = base && n >= 1 && n <= MAX_BINS ? nextNames(card, base, n) : [];
    const prev = names.length ? `Adds ${names.length === 1 ? names[0] : `${names[0]} To ${names[names.length - 1]}`}` : "Type a species and how many bins.";
    return wrap("isobulk", "Add Several Bins", `
      <label>Kind<select id="bk_kind"><option value="">Isopods</option><option value="springtail" ${f.kind === "springtail" ? "selected" : ""}>Springtails (Culture)</option></select></label>
      <label>Species<input id="bk_sp" maxlength="60" list="bk_spl" placeholder="Dairy Cow" value="${esc(f.sp || "")}"></label>
      <datalist id="bk_spl">${species.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
      <label>Morph Or Line (Optional)<input id="bk_line" maxlength="40" placeholder="Line B, F2, High White" value="${esc(f.line || "")}"></label>
      <div class="row2"><label>How Many Bins<input id="bk_n" inputmode="numeric" placeholder="2 To ${MAX_BINS}" value="${esc(f.n || "")}"></label><label>Rough Count Each (Optional)<input id="bk_c" placeholder="20 Or 20-30" value="${esc(f.c || "")}"></label></div>
      <div class="muted" id="bk_prev" style="margin:4px 0 10px">${esc(prev)}</div>${(() => { const P = pro(); if (!P || P.active || !Number.isFinite(P.limit)) return ""; const left = Math.max(0, P.limit - P.activeCount()); return `<div class="muted" id="bk_free" style="margin:-4px 0 10px"${f.kind === "springtail" ? " hidden" : ""}>${left ? `The free version has room for ${left} more ${left === 1 ? "colony" : "colonies"}.` : `The free version keeps ${P.limit} active colonies: archive one, or get Pro for unlimited.`}</div>`; })()}
      <button class="primary wide" id="bk_go" ${card._state.isoBusy ? "disabled" : ""}>${card._state.isoBusy ? "⏳ Adding…" : "Add Bins"}</button>`);
  }
  async function bulkSave(card) {
    const s = card._state, r = card.shadowRoot, g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    if (s.isoBusy) return;
    const sp = titleName(g("bk_sp")), line = titleName(g("bk_line")), nT = g("bk_n"), cT = g("bk_c");
    const kind = g("bk_kind");
    s.isoBulk = { sp: g("bk_sp"), line: g("bk_line"), n: nT, c: cT, kind };
    if (!sp) { card._refuse("Type The Species First"); return; }
    if (/[·]/.test(sp + line)) { card._refuse("Leave Out The · In Names"); return; }
    // one line per bin (Keep Lines Pure): "Line A x Line B" in the Line box, or a cross in the species name, is refused
    if ((L().twoLines && line && L().twoLines(line)) || (L().twoNames && L().twoNames(sp))) { card._refuse("⚠️ One Line Per Bin: Lines stay pure, so give each line its own bin."); return; }
    const n = wholeNum(nT);
    if (!(n >= 1 && n <= MAX_BINS)) { card._refuse(`How Many Bins Must Be A Whole Number From 1 To ${MAX_BINS}`); return; }
    if (cT) {
      const q = L().countParse ? L().countParse(cT) : { n: null };
      if (/^\s*-/.test(cT) || (q.n != null && q.n < 0)) { card._refuse("Rough Count Can't Be Negative"); return; }
      if (L().badComma && L().badComma(cT)) { card._refuse("Rough Count: Use A Period For Decimals (3.5)"); return; }
      // a set of bins is counted in numbers: 20, ~20, 20-30 or 1.5k (whole, up to 100,000)
      if (q.n == null || !Number.isInteger(q.n) || q.n > 100000) { card._refuse("Rough Count Must Be A Whole Number From 0 To 100,000 (Like 20, 20-30 Or 1.5k)"); return; }
    }
    const P = pro();
    if (P && kind !== "springtail" && !P.canAdd(n)) { const left = Math.max(0, P.limit - P.activeCount()); (P.refuse || card._refuse.bind(card))(left ? `The Free Version Keeps ${P.limit} Active Colonies: Room For ${left} More` : `The Free Version Keeps ${P.limit} Active Colonies: Archive One, Or Get Pro For Unlimited`); return; } // (springtail cultures never count toward Free: Duet E9 #1)
    const base = sp + (line ? ` (${line})` : ""), names = nextNames(card, base, n), made = [];
    // the species guide's care for every new bin, when it's sure of the species (as Add Species does)
    const G = W.ARC && W.ARC.ISOGUIDE, gd = kind !== "springtail" && G && G.bulkData ? G.bulkData(sp, line) : {};
    s.isoBusy = true; card._render();
    let err = "";
    try {
      // the app: every bin in ONE save (isopod_batch, journalled: an app closed part-way keeps all of them or none)
      if (kind !== "springtail" && names.length > 1 && oneSave(card)) {
        const r = await card._script("isopod_batch", { calls: names.map((nm) => ({ service: "isopod_add", data: { species: nm, ...(cT ? { count: cT } : {}), ...gd } })) });
        const res = r && Array.isArray(r.results) ? r.results : [];
        for (let i = 0; i < names.length; i++) { const x = res[i]; if (x && x.ok) made.push(names[i]); else if (!err) err = (x && x.error) || (r && r.error) || "Not Saved"; }
      } else for (const nm of names) {
        const res = await card._script("isopod_add", { species: nm, ...(cT ? { count: cT } : {}), ...gd }); if (!res.ok) { err = res.error || "Not Saved"; break; }
        made.push(nm);
        if (kind === "springtail") { const k = await makeKind(card, nm, null); if (k) { err = k; break; } }
      }
    } finally { s.isoBusy = false; }
    if (!made.length) { card._toast(`⚠️ No Bins Added: ${err}`); card._render(); return; }
    Object.assign(s, { isoTool: null, isoBulk: null });
    const what = made.length === 1 ? made[0] : `${made[0]} To ${made[made.length - 1].replace(/^.*(#\d+)$/, "$1")}`;
    const ge = gd.guide && G.byId(gd.guide);
    const msg = `✅ Added ${made.length} ${made.length === 1 ? "Bin" : "Bins"}: ${what}${ge ? ` · Care From The Guide: ${ge.n}` : ""}${err ? ` · ⚠️ Stopped: ${err}` : ""}`;
    card.__isoLblMade = made.slice(); // (isolabel.js adds Print Labels to this toast)
    try { card._toastAct(msg, async () => {
      let gone = 0; for (const nm of made) { if (await card._undoAdd(nm, true)) gone++; }
      card._toast(gone === made.length ? `↩️ Undone: ${gone} ${gone === 1 ? "Bin" : "Bins"} Removed` : `↩️ Undone: ${gone} Of ${made.length} Removed · The Rest Have Entries Now (Archive Them Instead)`);
    }); } finally { card.__isoLblMade = null; }
    card._render();
  }

  // ---------- Split Into New Bins ----------
  function splitHtml(card) {
    const s = card._state, f = s.isoSplit || {};
    const live = liveBins(card), from = live.find((b) => b.summary === f.from) || live[0];
    if (!from) return wrap("isosplit", "Split Into New Bins", `<div class="muted">Add a colony first.</div>`);
    const c = countOf(from), n = wholeNum(f.n || "1"), each = wholeNum(f.each || "");
    const names = n >= 1 && n <= MAX_SPLIT ? splitNames(card, from.summary, f.name, n) : [], auto = nextNames(card, baseOf(from.summary), 1)[0];
    const rack = f.rack != null ? f.rack : String(from._d.rack || "");
    let prev = names.length ? `New: ${names.join(", ")}` : `Pick 1 To ${MAX_SPLIT} new bins.`;
    if (names.length && each > 0) prev += c.n != null ? ` · ${from.summary} Keeps ${fmtN(Math.max(0, c.n - each * n))}` : "";
    return wrap("isosplit", "Split Into New Bins", `
      <label>From<select id="sp_from">${binOpts(card, from.summary)}</select></label>
      <div class="muted" style="margin:-2px 0 8px">${c.n != null ? `About ${fmtN(c.n)} In ${esc(from.summary)} Now` : `${esc(from.summary)} Isn't Counted Yet: Log A Count Update First, Or Split Anyway`}</div>
      <div class="row2"><label>New Bins<input id="sp_n" inputmode="numeric" placeholder="1 To ${MAX_SPLIT}" value="${esc(f.n || "1")}"></label><label>How Many In Each<input id="sp_each" inputmode="numeric" placeholder="20" value="${esc(f.each || "")}"></label></div>
      <label>New Bin Name (Optional)<input id="sp_name" maxlength="80" placeholder="Blank: ${esc(auto)}" value="${esc(f.name || "")}"></label>
      <label>Rack Or Shelf<input id="sp_rack" maxlength="40" placeholder="Optional: Rack A, Shelf 2" value="${esc(rack)}"></label>
      <div class="muted small" style="margin:-2px 0 8px">The new ${n > 1 ? "bins keep" : "bin keeps"} ${esc(from.summary)}'s line, source and notes, one generation on.</div>
      <label>Note (Optional)<input id="sp_note" maxlength="120" placeholder="Best Breeders, Line B" value="${esc(f.note || "")}"></label>
      <div class="muted" id="sp_prev" style="margin:4px 0 10px;overflow-wrap:anywhere">${esc(prev)}</div>
      <button class="primary wide" id="sp_go" ${s.isoBusy ? "disabled" : ""}>${s.isoBusy ? "⏳ Splitting…" : "Split"}</button>`);
  }
  async function splitSave(card) {
    const s = card._state, r = card.shadowRoot, g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    if (s.isoBusy) return;
    const from = g("sp_from"), nT = g("sp_n"), eT = g("sp_each"), note = g("sp_note"), nmT = g("sp_name"), rack = g("sp_rack");
    s.isoSplit = { from, n: nT, each: eT, note, name: nmT, rack };
    const b = liveBins(card).find((x) => x.summary === from);
    if (!b) { card._refuse("Pick The Colony To Split"); return; }
    const n = wholeNum(nT), each = wholeNum(eT);
    if (!(n >= 1 && n <= MAX_SPLIT)) { card._refuse(`New Bins Must Be A Whole Number From 1 To ${MAX_SPLIT}`); return; }
    if (!(each > 0)) { card._refuse("Enter How Many Go In Each New Bin"); return; }
    const c = countOf(b);
    if (c.n != null && each * n > c.n) { card._refuse(`Only ${fmtN(c.n)} In ${from}: ${n} × ${fmtN(each)} Is ${fmtN(each * n)}`); return; }
    const P = pro();
    if (P && b._d.kind !== "springtail" && !P.canAdd(n)) { const left = Math.max(0, P.limit - P.activeCount()); (P.refuse || card._refuse.bind(card))(left ? `The Free Version Keeps ${P.limit} Active Colonies: Room For ${left} More` : `The Free Version Keeps ${P.limit} Active Colonies: Archive One, Or Get Pro For Unlimited`); return; }
    const names = splitNames(card, from, nmT, n), ids = [], made = [];
    // a name typed: the card's own checks (a name it takes, not a bin already, and Keep Lines Pure: the source's species)
    if (nmT) {
      const Lg = L(), bad = names.map((nm) => (Lg.binNameErr && Lg.binNameErr(nm)) || (b._d.mixed !== true && Lg.twoNames && Lg.twoNames(nm) ? "A Bin Holds One Line: Give Each Line Or Species Its Own Bin" : "")).find(Boolean);
      if (bad) { card._refuse(bad); return; }
      const taken = names.find((nm) => card._items(I_BINS).some((y) => String(y.summary || "").toLowerCase() === nm.toLowerCase()));
      if (taken) { card._refuse(`${taken} Is Already A Bin: Pick Another Name`); return; }
      const nc = card._splitNameCheck && !(L().isMixed && L().isMixed(b._d)) ? card._splitNameCheck(b, names[0]) : "";
      if (nc) { card._refuse(nc); return; }
    }
    s.isoBusy = true; card._render();
    let err = "";
    try {
      // the app: every new bin and both entries of each split in ONE save (isopod_batch, journalled: an app closed part-way
      // keeps the whole split or none of it, never bins without their entries)
      if (b._d.kind !== "springtail" && oneSave(card)) {
        const G = W.ARC && W.ARC.ISOGUIDE, calls = [], t0 = Date.now().toString(36);
        names.forEach((nm, i) => {
          const pair = `split-${t0}-${i + 1}`;
          calls.push({ service: "isopod_add", data: { species: nm, ...(G && G.inherit ? G.inherit(card, from) : {}) } },
            { service: "isopod_log", data: { species: from, event: "Split", quantity: each, pair, note: `To ${nm}${note ? ` · ${note}` : ""}` } },
            { service: "isopod_log", data: { species: nm, event: "Split In", quantity: each, pair, note: `From ${from}${note ? ` · ${note}` : ""}` } });
        });
        const r = await card._script("isopod_batch", { calls, all: true });
        const res = r && Array.isArray(r.results) ? r.results : [];
        // (all: one call that fails and nothing is saved, so a part-split never happens)
        if (res.length === calls.length && res.every((x) => x && x.ok)) names.forEach((nm, i) => { made.push(nm); ids.push(res[i * 3 + 1].id, res[i * 3 + 2].id); });
        else err = ((res.find((x) => x && !x.ok) || {}).error) || (r && r.error) || "Nothing Saved";
        if (made.length && card._setLineage) for (const nm of made) await card._setLineage(nm, from, { rack });
      } else for (const nm of names) {
        const G = W.ARC && W.ARC.ISOGUIDE;
        const ar = await card._script("isopod_add", { species: nm, ...(G && G.inherit ? G.inherit(card, from) : {}) });
        if (!ar.ok) { err = ar.error; break; }
        made.push(nm);
        if (b._d.kind === "springtail") { const k = await makeKind(card, nm, b); if (k) { err = k; break; } }
        const pair = `split-${Date.now().toString(36)}-${made.length}`;
        const r1 = await card._script("isopod_log", { species: from, event: "Split", quantity: each, pair, note: `To ${nm}${note ? ` · ${note}` : ""}` });
        if (!r1.ok) { err = r1.error; await card._undoAdd(nm, true); made.pop(); break; }
        const r2 = await card._script("isopod_log", { species: nm, event: "Split In", quantity: each, pair, note: `From ${from}${note ? ` · ${note}` : ""}` });
        if (!r2.ok) { err = r2.error; await card._undoQuiet(I_LOG, r1.id); await card._undoAdd(nm, true); made.pop(); break; }
        ids.push(r1.id, r2.id);
        if (card._setLineage) await card._setLineage(nm, from, { rack }); // the new bin's Line row: split from this one, same line
      }
    } finally { s.isoBusy = false; }
    if (!made.length) { card._toast(`⚠️ Not Split: ${err || "Nothing Saved"}`); card._render(); return; }
    Object.assign(s, { isoTool: null, isoSplit: null });
    const now = countOf({ _d: parse(((await card._fresh(I_BINS)) || card._items(I_BINS)).find((x) => x.summary === from)?.description) });
    const msg = `✅ Split ${fmtN(each * made.length)} From ${from} Into ${made.length === 1 ? made[0] : `${made.length} New Bins`}${now.n != null ? ` · ${from} Now ${fmtN(now.n)}` : ""}${err ? ` · ⚠️ Stopped: ${err}` : ""}`;
    card._toastUndo(msg, I_LOG, ids, async () => { let gone = 0; for (const nm of made) if (await card._undoAdd(nm, true)) gone++; return gone ? ` · ${gone} New ${gone === 1 ? "Bin" : "Bins"} Removed` : ""; });
    card._render();
  }

  // ---------- Cull Or Sell Out ----------
  const WHY = [["Sold", "💵", "Sold"], ["Culled", "✂️", "Culled"], ["Gave Away", "🎁", "Gave Away"], ["Died", "🥀", "Died"]];
  function cullHtml(card) {
    const s = card._state, f = s.isoCull || {};
    const live = liveBins(card), b = live.find((x) => x.summary === f.bin) || live[0];
    if (!b) return wrap("isocull", "Cull Or Sell Out", `<div class="muted">Add a colony first.</div>`);
    const c = countOf(b), why = WHY.some((w) => w[0] === f.why) ? f.why : "Sold";
    const all = c.n != null && String(f.qty || "") === String(c.n);
    return wrap("isocull", "Cull Or Sell Out", `
      <label>Colony<select id="cu_bin">${binOpts(card, b.summary)}</select></label>
      <div class="muted" style="margin:-2px 0 8px">${c.n != null ? `About ${fmtN(c.n)} In ${esc(b.summary)} Now` : `${esc(b.summary)} Isn't Counted Yet, So Its Count Won't Change`}</div>
      <div class="iso-chips" role="radiogroup" aria-label="What Happened">${WHY.map(([k, ic, t]) => `<button role="radio" aria-checked="${k === why}" class="${k === why ? "on" : ""}" data-cuwhy="${k}">${ic} ${t}</button>`).join("")}</div>
      <div class="row2" style="margin-top:8px"><label>How Many<input id="cu_qty" inputmode="numeric" placeholder="10" value="${esc(f.qty || "")}"></label>${c.n != null ? `<button class="k-btn sec iso-btn" id="cu_all" style="align-self:end">All ${fmtN(c.n)}</button>` : "<span></span>"}</div>
      ${why === "Sold" ? `<div class="row2"><label>Total Price $ (Optional)<input id="cu_price" inputmode="decimal" placeholder="35" value="${esc(f.price || "")}"></label><label>Buyer (Optional)<input id="cu_who" maxlength="60" placeholder="Local Expo" value="${esc(f.who || "")}"></label></div><div class="muted small" id="cu_each" aria-live="polite">${esc(cullEach(f.qty, f.price))}</div>` : ""}
      ${why === "Gave Away" ? `<label>To (Optional)<input id="cu_who" maxlength="60" placeholder="A Friend" value="${esc(f.who || "")}"></label>` : ""}
      <label>Note (Optional)<input id="cu_note" maxlength="120" placeholder="${why === "Culled" ? "Off-Color, Small" : "Optional"}" value="${esc(f.note || "")}"></label>
      ${c.n != null ? `<label class="iso-check"><input type="checkbox" id="cu_arch" ${f.arch != null ? (f.arch ? "checked" : "") : all ? "checked" : ""}> Archive ${esc(b.summary)} When It's Empty</label>` : ""}
      <button class="primary wide" id="cu_go" ${s.isoBusy ? "disabled" : ""}>${s.isoBusy ? "⏳ Saving…" : "Save"}</button>`);
  }
  // the Sale form's "= $x each" under the total (R6: the price is the total for all of them, as on the Sale form)
  function cullEach(qty, price) {
    const q = wholeNum(qty || ""), p = String(price || "").trim(), m = L().moneyNum ? L().moneyNum(p) : p;
    if (!(q > 1) || p === "" || (L().moneyErr && L().moneyErr(p, "Price")) || !/^\d+(\.\d{1,2})?$/.test(m)) return "";
    return +m === 0 ? "Free" : `= ${money(Math.round((+m / q) * 100) / 100)} each`;
  }
  function cullKeep(card) {
    const s = card._state, r = card.shadowRoot, g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : undefined);
    const a = r.getElementById("cu_arch");
    s.isoCull = { ...(s.isoCull || {}), bin: g("cu_bin"), qty: g("cu_qty"), price: g("cu_price"), who: g("cu_who"), note: g("cu_note"), arch: a ? a.checked : undefined };
  }
  async function cullSave(card) {
    const s = card._state;
    if (s.isoBusy) return;
    cullKeep(card);
    const f = s.isoCull;
    let why = WHY.some((w) => w[0] === f.why) ? f.why : "Sold";
    // a $0 sale stays a Sold of $0 (Free), as the Sale form saves it: Money and the Buyer Book count it the same way (R6;
    // isopod_log keeps a $0 price since D9)
    const freeSale = why === "Sold" && !!f.price && /^\$?\s*0+(\.0+)?$/.test(String(f.price).trim());
    const b = liveBins(card).find((x) => x.summary === f.bin);
    if (!b) { card._refuse("Pick The Colony"); return; }
    const q = wholeNum(f.qty || "");
    if (!(q > 0)) { card._refuse("Enter How Many (A Whole Number)"); return; }
    const c = countOf(b);
    if (c.n != null && q > c.n) { card._refuse(`Only ${fmtN(c.n)} In ${b.summary}`); return; }
    let price = "";
    // (the shared money rule: "1,250" is thousands, "1,5" is refused, never read as 15)
    if (why === "Sold" && f.price) { const e = L().moneyErr ? L().moneyErr(f.price, "Price") : ""; if (e && !/Must Be A Number$/.test(e)) { card._refuse(e); return; } const p = L().moneyNum(f.price); if (!/^\d+(\.\d{1,2})?$/.test(p)) { card._refuse("Price Must Be An Amount Like 35 Or 12.50"); return; } price = p; }
    const note = [why === "Culled" ? "Culled" : why === "Died" ? "" : "", f.note || ""].filter(Boolean).join(" · ");
    const data = why === "Sold" ? { species: b.summary, event: "Sold", quantity: q, cat: "Isopods", ...(price ? { price } : {}), ...(f.who ? { buyer: f.who } : {}), ...(f.note ? { note: f.note } : {}) }
      : why === "Gave Away" ? { species: b.summary, event: "Traded", quantity: q, cat: "Isopods", ...(f.who ? { buyer: f.who } : {}), note: ["Gave Away", f.note || ""].filter(Boolean).join(" · ") }
      : { species: b.summary, event: "Loss", quantity: q, ...(note ? { note } : {}) };
    const pre = { ...b._d }, t0 = Date.now();
    s.isoBusy = true; card._render();
    let res, fix = {}, archived = false, archErr = "";
    try {
      res = await card._script("isopod_log", data);
      if (res.ok && res.id) fix = (await card._fixAfter(b.summary, res.id, pre, t0)) || {};
      const nowIt = res.ok ? ((await card._fresh(I_BINS)) || card._items(I_BINS)).find((x) => x.summary === b.summary) : null;
      const nowC = nowIt ? countOf({ _d: parse(nowIt.description) }) : { n: null };
      s.isoCullWas = nowIt ? nowIt.status : null;
      if (res.ok && f.arch && nowIt && nowC.n === 0) {
        try {
          const d = parse(nowIt.description);
          await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: nowIt.uid, description: JSON.stringify(card._stamp(I_BINS, { ...d, archived: true })), status: "completed" });
          archived = true;
        } catch (e) { archErr = e.message || String(e); }
      }
      s.isoCullNow = nowC.n;
    } finally { s.isoBusy = false; }
    if (!res.ok) { card._toast(card._failTxt ? card._failTxt(res.error) : `⚠️ Not Saved: ${res.error}`); card._render(); return; }
    Object.assign(s, { isoTool: null, isoCull: null });
    const verb = { Sold: "Sold", Culled: "Culled", "Gave Away": "Gave Away", Died: "Logged Loss Of" }[why];
    const now = s.isoCullNow;
    const msg = `✅ ${verb} ${fmtN(q)} ${b.summary}${why === "Sold" && price && !freeSale ? ` · ${money(+price)}` : ""}${freeSale ? " · $0 (Free)" : ""}${now != null ? ` · Count Now ${fmtN(now)}` : " · Count Not Changed (Not Counted Yet)"}${archived ? " · Archived" : ""}${archErr ? ` · ⚠️ Not Archived: ${archErr}` : ""}${fix.err ? ` · ⚠️ ${fix.err}` : ""}`;
    const wasStatus = s.isoCullWas || "completed";
    card._toastUndo(msg, I_LOG, res.id, archived ? async () => {
      try {
        const it = ((await card._fresh(I_BINS)) || card._items(I_BINS)).find((x) => x.summary === b.summary);
        if (!it) return "";
        const d = parse(it.description); delete d.archived;
        await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: it.uid, description: JSON.stringify(card._stamp(I_BINS, d)), status: wasStatus });
        return ` · ${b.summary} Unarchived`;
      } catch (e) { return ` · ⚠️ Still Archived: ${e.message || e}`; }
    } : undefined);
    card._render();
  }

  // ---------- Sales Log ----------
  function salesRows(c) {
    return c.parsed.filter((p) => (p.kind === "event" || p.kind === "legacy-money") && (p.event === "Sold" || p.event === "Traded"))
      .sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")) || (y.sortKey || 0) - (x.sortKey || 0));
  }
  function salesHtml(card, c) {
    const s = card._state, all = salesRows(c);
    const years = [...new Set(all.map((p) => String(p.date || "").slice(0, 4)).filter((y) => /^\d{4}$/.test(y)))].sort().reverse();
    const yr = years.includes(s.isoSalesYr) ? s.isoSalesYr : s.isoSalesYr === "all" ? "all" : years[0] || "all";
    const rows = yr === "all" ? all : all.filter((p) => String(p.date || "").startsWith(yr));
    // sold = sales only (a trade or gift is counted on its own line)
    const sales = rows.filter((p) => p.event === "Sold"), trades = rows.filter((p) => p.event === "Traded");
    const sold = sales.reduce((a, p) => a + (p.qty || 0), 0), traded = trades.reduce((a, p) => a + (p.qty || 0), 0), paid = sales.filter((p) => !p.noPrice);
    const takeIn = paid.reduce((a, p) => a + (+p.price || 0), 0), paidQty = paid.reduce((a, p) => a + (p.qty || 0), 0);
    const fees = Math.round(rows.reduce((a, p) => a + (+p.fee || 0), 0) * 100) / 100;
    // DOA refunds: their own figure, on the day each was reported (as Money and Breeder Money count them)
    const refOf = (p) => { const d = (p.item && p.item._d && p.item._d.doa) || null, v = d && typeof d === "object" && L().priceOf ? L().priceOf(d.refund) : 0; return v > 0 ? { v, date: (L().careIso && L().careIso(d.date)) || p.date || "" } : null; };
    const refunds = Math.round(all.reduce((a, p) => { const x = refOf(p); return a + (x && (yr === "all" || String(x.date).startsWith(yr)) ? x.v : 0); }, 0) * 100) / 100;
    const by = Object.create(null); rows.forEach((p) => { const k = String(p.buyer || "").trim(); if (!k) return; const key = k.toLowerCase(); const x = (by[key] = by[key] || { name: k, n: 0, amt: 0, qty: 0 }); if (x.name === x.name.toLowerCase() && k !== k.toLowerCase()) x.name = k; x.n++; x.amt += +p.price || 0; x.qty += p.qty || 0; });
    const top = Object.values(by).sort((a, b) => b.amt - a.amt || b.n - a.n).slice(0, 3);
    const bySp = Object.create(null); sales.forEach((p) => { const k = speciesOf(p.species || p.what || "General"); const x = (bySp[k] = bySp[k] || { name: k, qty: 0, amt: 0 }); x.qty += p.qty || 0; x.amt += +p.price || 0; });
    const topSp = Object.values(bySp).sort((a, b) => b.qty - a.qty).slice(0, 3);
    const n = Math.max(30, +s.isoSalesN || 30);
    const chips = years.length > 1 || (years.length && all.some((p) => !p.date)) ? `<div class="iso-chips" style="margin-bottom:10px">${[...years, "all"].map((y) => `<button data-isosyr="${y}" class="${y === yr ? "on" : ""}" aria-pressed="${y === yr}">${y === "all" ? "All Time" : y}</button>`).join("")}</div>` : "";
    const body = !all.length ? `<div class="iso-empty"><div class="big" aria-hidden="true">🧾</div><h2>No Sales Yet</h2><p>Sales and trades you log (from a colony, Money or Cull Or Sell Out) show here with buyers and totals.</p></div>${SELL() ? SELL().buttonsHtml() + SELL().salesExtraHtml(card) : ""}`
      : `${chips}<div class="iso-stats">
          <div><b>${fmtN(sales.length)}</b><span>${sales.length === 1 ? "Sale" : "Sales"}</span></div>
          <div><b>${fmtN(sold)}</b><span>Sold</span></div>
          <div><b class="pos">${esc(money(takeIn))}</b><span>Taken In</span></div>
          <div><b>${paidQty ? esc(money(takeIn / paidQty)) : "—"}</b><span>Avg Each</span></div>
        </div>
        ${trades.length ? `<div class="muted" style="margin:-4px 0 8px">Also ${trades.length} ${trades.length === 1 ? "Trade Or Gift" : "Trades Or Gifts"}${traded ? ` (${fmtN(traded)} Isopods)` : ""}, Not Counted As Sold</div>` : ""}
        ${fees || refunds ? `<div class="muted" style="margin:-4px 0 8px">${esc([fees ? `Fees ${money(fees)}` : "", refunds ? `Refunds ${money(refunds)}` : "", `Kept ${money(Math.round((takeIn - fees - refunds) * 100) / 100)}`].filter(Boolean).join(" · "))}</div>` : ""}
        ${SELL() ? SELL().buttonsHtml() : ""}${SELL() ? SELL().salesExtraHtml(card) : ""}
        ${top.length ? `<div class="sect2">Top Buyers</div>${top.map((x) => SELL() ? `<button class="iso-row isosell-row" data-isobuyer="${esc(SELL().keyOf(x.name))}"><span class="nm">${esc(x.name)}<small>${x.n} ${x.n === 1 ? "Entry" : "Entries"}${x.qty ? ` · ${fmtN(x.qty)} Isopods` : ""}</small></span><b class="pos">${esc(money(x.amt))}</b></button>` : `<div class="iso-row"><span class="nm">${esc(x.name)}<small>${x.n} ${x.n === 1 ? "Entry" : "Entries"}${x.qty ? ` · ${fmtN(x.qty)} Isopods` : ""}</small></span><b class="pos">${esc(money(x.amt))}</b></div>`).join("")}` : ""}
        ${topSp.length > 1 ? `<div class="sect2">Best Sellers</div>${topSp.map((x) => `<div class="iso-row"><span class="nm">${esc(x.name)}</span><b>${fmtN(x.qty)} Sold</b></div>`).join("")}` : ""}
        <div class="sect2">${yr === "all" ? "All Sales" : `Sales In ${yr}`}</div>
        ${rows.slice(0, n).map((p) => SELL() && p.item && p.item.uid ? SELL().saleRowHtml(p) : `<div class="iso-row"><span class="nm">${esc(p.species || p.what || "General")}${p.event === "Traded" ? " · Trade" : ""}<small>${esc([p.date ? (ARC.prettyIn ? ARC.prettyIn(p.date) : pretty(p.date)) : "", p.qty ? `${fmtN(p.qty)} ${p.event === "Traded" ? "Traded" : "Sold"}` : "", p.buyer ? `To ${p.buyer}` : ""].filter(Boolean).join(" · "))}</small></span><b class="${p.noPrice ? "" : "pos"}">${p.event === "Traded" && !(+p.price) ? "Trade" : p.noPrice ? "No Price" : !(+p.price) ? "Free" : esc(money(+p.price || 0))}</b></div>`).join("")}
        ${rows.length > n ? `<button class="k-btn sec iso-btn wide" id="isosalesmore">Show More (${rows.length - n} Older)</button>` : ""}
        <div class="iso-btns" style="margin-top:12px"><button class="k-btn sec iso-btn" id="isosalescsv">⬇️ Export Money CSV</button><button class="k-btn sec iso-btn" id="isosalesmoney">💰 Open Money</button></div>`;
    return wrap("isosales", "Sales Log", body);
  }

  // ---------- drawing and wiring ----------
  function sheetHtml(card, c) {
    const t = card._state.isoTool;
    try {
      if (t === "tools") return toolsHtml(card);
      if (t === "bulk") return bulkHtml(card);
      if (t === "split") return splitHtml(card);
      if (t === "cull") return cullHtml(card);
      if (t === "sales") return salesHtml(card, c);
      if (SELL() && SELL().has(t)) return SELL().html(card, c, t);
    } catch (e) { return wrap("isoerr", "Colony Tools", `<div class="note">⚠️ Can't Show This: ${esc((e && e.message) || e)}</div>`); }
    return "";
  }
  function open(card, tool, extra = {}) {
    const s = card._state;
    const from = s.isoTool, form = { bulk: "isoBulk", split: "isoSplit", cull: "isoCull" }[tool];
    Object.assign(s, { isoTool: tool, isoToolFrom: from === "tools" && tool !== "tools" ? "tools" : null, isoSheet: false, open: null, modal: null, editing: null, editLog: null, confirmDel: null }, form ? { [form]: null } : {}, extra);
    card._render();
    setTimeout(() => { const el = card.shadowRoot.querySelector("#isotoolov .mtitle"); if (el) el.focus(); }, 30);
  }
  // typed boxes are kept while the sheet redraws (the preview line follows what's typed)
  function bind(card) {
    const r = card.shadowRoot, s = card._state;
    if (!s.isoTool) return;
    const close = () => { s.isoTool = null; card._render(); };
    r.querySelectorAll("#isotoolov [data-isotool]").forEach((el) => el.addEventListener("click", () => { const t = el.dataset.isotool; if (!t) return close(); open(card, t); }));
    r.getElementById("isotoolov")?.addEventListener("click", (e) => { if (e.target.id === "isotoolov") close(); });
    r.getElementById("isoview")?.addEventListener("click", () => { s.isoView = s.isoView === "list" ? "tiles" : "list"; try { W.localStorage.setItem("isopod/view", s.isoView); } catch (e) { /* no storage */ } s.isoTool = null; card._render(); card._toast(s.isoView === "list" ? "☰ Showing Colonies As A List" : "▦ Showing Colonies As Tiles"); });
    // live previews: only the preview line changes, so typing never loses focus
    const prevBulk = () => {
      const g = (id) => (r.getElementById(id) ? r.getElementById(id).value : "");
      s.isoBulk = { sp: g("bk_sp"), line: g("bk_line"), n: g("bk_n"), c: g("bk_c"), kind: g("bk_kind") };
      const base = titleName(s.isoBulk.sp) + (titleName(s.isoBulk.line) ? ` (${titleName(s.isoBulk.line)})` : ""), n = wholeNum(s.isoBulk.n);
      const names = base && n >= 1 && n <= MAX_BINS ? nextNames(card, base, n) : [];
      const fr = r.getElementById("bk_free"); if (fr) fr.hidden = s.isoBulk.kind === "springtail"; // (cultures don't count toward Free)
      const el = r.getElementById("bk_prev"); if (el) el.textContent = names.length ? `Adds ${names.length === 1 ? names[0] : `${names[0]} To ${names[names.length - 1]}`}` : n > MAX_BINS ? `Up To ${MAX_BINS} Bins At Once` : "Type a species and how many bins.";
    };
    ["bk_sp", "bk_line", "bk_n", "bk_c", "bk_kind"].forEach((id) => { r.getElementById(id)?.addEventListener("input", prevBulk); if (id === "bk_kind") r.getElementById(id)?.addEventListener("change", prevBulk); });
    r.getElementById("bk_go")?.addEventListener("click", () => bulkSave(card));
    const prevSplit = () => {
      const g = (id) => (r.getElementById(id) ? r.getElementById(id).value : "");
      s.isoSplit = { from: g("sp_from"), n: g("sp_n"), each: g("sp_each"), note: g("sp_note"), name: g("sp_name"), rack: g("sp_rack") };
      const b = liveBins(card).find((x) => x.summary === s.isoSplit.from), n = wholeNum(s.isoSplit.n), each = wholeNum(s.isoSplit.each);
      const names = b && n >= 1 && n <= MAX_SPLIT ? splitNames(card, b.summary, s.isoSplit.name, n) : [], c = b ? countOf(b) : { n: null };
      const el = r.getElementById("sp_prev"); if (el) el.textContent = names.length ? `New: ${names.join(", ")}${each > 0 && c.n != null ? ` · ${b.summary} Keeps ${fmtN(Math.max(0, c.n - each * n))}` : ""}` : `Pick 1 To ${MAX_SPLIT} new bins.`;
    };
    ["sp_n", "sp_each", "sp_note", "sp_name", "sp_rack"].forEach((id) => r.getElementById(id)?.addEventListener("input", prevSplit));
    // (another colony picked: its rack comes into the box, and the name starts over)
    r.getElementById("sp_from")?.addEventListener("change", () => { prevSplit(); s.isoSplit.rack = null; s.isoSplit.name = ""; card._render(); });
    r.getElementById("sp_go")?.addEventListener("click", () => splitSave(card));
    r.querySelectorAll("[data-cuwhy]").forEach((el) => el.addEventListener("click", () => { cullKeep(card); s.isoCull.why = el.dataset.cuwhy; card._render(); }));
    // (the card keeps typed boxes over a redraw, so a value set here is put in the box after it)
    const setQty = (v) => { const el = card.shadowRoot.getElementById("cu_qty"); if (el) el.value = v; const a = card.shadowRoot.getElementById("cu_arch"); if (a) a.checked = !!s.isoCull.arch; };
    r.getElementById("cu_bin")?.addEventListener("change", () => { cullKeep(card); s.isoCull.qty = ""; s.isoCull.arch = undefined; card._render(); setQty(""); });
    r.getElementById("cu_all")?.addEventListener("click", () => { cullKeep(card); const b = liveBins(card).find((x) => x.summary === s.isoCull.bin); const c = b ? countOf(b) : { n: null }; if (c.n != null) { s.isoCull.qty = String(c.n); s.isoCull.arch = true; } card._render(); setQty(s.isoCull.qty || ""); });
    ["cu_qty", "cu_price", "cu_who", "cu_note"].forEach((id) => r.getElementById(id)?.addEventListener("input", () => { cullKeep(card); const e = r.getElementById("cu_each"); if (e) e.textContent = cullEach(s.isoCull.qty, s.isoCull.price); }));
    r.getElementById("cu_arch")?.addEventListener("change", () => cullKeep(card));
    r.getElementById("cu_go")?.addEventListener("click", () => cullSave(card));
    r.querySelectorAll("[data-isosyr]").forEach((el) => el.addEventListener("click", () => { s.isoSalesYr = el.dataset.isosyr; s.isoSalesN = 30; card._render(); }));
    r.getElementById("isosalesmore")?.addEventListener("click", () => { s.isoSalesN = Math.max(30, +s.isoSalesN || 30) + 30; card._render(); });
    r.getElementById("isosalescsv")?.addEventListener("click", () => card._exDownload("money"));
    r.getElementById("isosalesmoney")?.addEventListener("click", () => { Object.assign(s, { isoTool: null, modal: "money" }, card._moneyOpenState ? card._moneyOpenState() : {}); card._render(); });
  }
  // what the user typed in a tool sheet (Back or a tab change asks nothing: these are short forms, and the toast says so)
  function typed(card) {
    const s = card._state, t = s.isoTool;
    if (SELL() && SELL().has(t)) return SELL().typed(card);
    const f = t === "bulk" ? s.isoBulk : t === "split" ? s.isoSplit : t === "cull" ? s.isoCull : null;
    if (!f) return false;
    return Object.entries(f).some(([k, v]) => !["from", "bin", "why", "arch", "n", "rack"].includes(k) && v != null && String(v).trim() !== "");
  }

  ARC.ISOBREED = { sheetHtml, bind, open, typed, nextNames, baseOf, speciesOf, titleName, salesRows, countOf, MAX_BINS, MAX_SPLIT };
})();
