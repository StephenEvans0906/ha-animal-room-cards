// Leaflitter selling tools (app only; the dashboard card never loads this file), all reached from the Sales Log (Colony
// Tools → Sales Log, or Money): no new tab or button of their own.
// - Buyer Book (free): tap a Top Buyer (or 📒 Buyer Book) for everyone you've sold or traded to: their entries from the
//   log, a note, and what they're waiting for. Names, notes and the waitlist are personal data: kept in buyers.json on this
//   phone and in the backup file (isoapp.js), never synced, never on a share image or in feedback.
// - Waitlist (free): "Waiting For" on a buyer (a line, like "Rubber Ducky", and how many). A colony of that line shows a
//   quiet "⏳ 2 Waiting" chip on its Overview and beside Could Split Soon (isocharts.js binHtml → chipHtml), "⏳ 2 Waiting" on
//   its Colonies row (isolayout.js kBin) and its Available List line; the Sale form suggests Buyer Book names, and a sale
//   to someone waiting offers Remove From Waitlist on its toast (wire, Dec 30 2026).
// - Sale details (free): tap a sale in the Sales Log: its shipping (added on the Sale form's 📦 Shipped row, or here), and
//   Buyer Reports DOA (how many arrived dead, a refund): saved on the sale entry as `ship` / `doa` (synced like any entry);
//   a refund is its own Refunds row in Money on the day it was reported (isopod-room-card.js _modelRest), so the net stays right.
// - Available List (text and Square image both free, like everything but the colony limit): every line with a count, its starter size, price and how many starters
//   are ready (from the live counts; each line keeps one breeding group across its bins, a Sale Stock bin none). Prices typed are kept on the bins (`sell`
//   {price, size}) for next time; the first time, the last sale of the line fills them in.
// Drawn as Colony Tools sheets (isobreed.js sheetHtml / bind call html / bind here).
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  // a comma that is not a thousands separator ("1,5"): refused, never read as 15 (IsopodLogic.badComma, D9)
  const commaBad = (t) => !!(W.IsopodLogic && W.IsopodLogic.badComma && W.IsopodLogic.badComma(t));
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOSELL) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const str = (s) => (typeof s === "string" ? s : typeof s === "number" && isFinite(s) ? String(s) : "").trim(); // (only text and numbers: a deeply nested list as a note once overflowed the stack, Duet D4 #11)
  const I_LOG = "todo.isopod_log", I_BINS = "todo.isopods";
  const B = () => ARC.ISOBREED || {};
  const A = () => W.IsoApp || null;
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const fmtN = (n) => Number(n).toLocaleString("en-US");
  const money = (v) => (ARC.fmtMoney ? ARC.fmtMoney(v) : `$${(+v || 0).toFixed(2)}`);
  const today = () => (ARC.todayStr ? ARC.todayStr() : new Date().toISOString().slice(0, 10));
  const pretty = (d) => (ARC.prettyIn ? ARC.prettyIn(d) : ARC.prettyShort ? ARC.prettyShort(d) : d);
  const short = (d) => (ARC.prettyShort ? ARC.prettyShort(d) : d);
  const keyOf = (name) => str(name).replace(/\s+/g, " ").toLowerCase();
  const lineOf = (name) => (B().baseOf ? B().baseOf(name) : String(name || "").replace(/\s*#\d+$/, "").trim());
  // what a buyer wants, as a line name: the spelling of a line already here ("rubber ducky" → "Rubber Ducky"), else capitalized
  const wantName = (card, t) => { const k = keyOf(lineOf(t)); if (!k) return ""; const hit = card._model().bins.map((b) => lineOf(b.summary)).find((x) => keyOf(x) === k) || card._model().bins.map((b) => (B().speciesOf ? B().speciesOf(b.summary) : "")).find((x) => keyOf(x) === k); return hit || (B().titleName ? B().titleName(lineOf(t)) : lineOf(t)); };
  const MAX_WANTS = 40, MAX_NOTE = 600, KEEP = 20, MAX_CLAIMS = 60;
  const TOOLS = ["buyers", "buyer", "saled", "avail", "claims"];
  // Claims, Holds and Paid (Pro): starters a buyer has claimed, that are held until a day, or paid for and waiting to ship
  const STATES = ["claimed", "held", "paid"], STATE_WORD = { claimed: "Claimed", held: "Held", paid: "Paid" };
  const addDays = (d, n) => (ARC.addDays ? ARC.addDays(d, n) : d);

  // ---------- the Buyer Book file (buyers.json): {v: 1, b: {key: {name, note, wants: [{id, what, n, at}]}}} ----------
  // fields a newer build adds are kept as they are (a plain JSON value, up to 40 of them and 4000 characters each), so
  // saving here never drops the next new field (Duet D1 #7)
  const extras = (r, known) => { const o = {}; let n = 0; for (const k of Object.keys(r)) { if (known.has(k) || k === "__proto__" || n >= 40) continue; let t; try { t = JSON.stringify(r[k]); } catch (e) { continue; } if (t === undefined || t.length > 4000) continue; o[k] = JSON.parse(t); n++; } return o; };
  const KNOWN = new Set(["v", "b"]), KNOWN_E = new Set(["name", "note", "wants", "keep", "claims"]), KNOWN_C = new Set(["id", "what", "n", "size", "price", "state", "until", "at"]);
  const isDay = (t) => /^\d{4}-\d{2}-\d{2}$/.test(String(t || ""));
  const p0date = (d) => (d && isDay(d.date) ? d.date : ""); // (a log entry's own day, when it has one)
  // a claim: {id, what (the Available List line), n (starters), size (ct each), price (each starter), state, until (a hold's
  // last day), at}; anything a newer build adds is kept
  const normClaim = (c) => {
    const o = { ...extras(c, KNOWN_C), id: str(c.id) || `c${Math.random().toString(36).slice(2, 9)}`, what: str(c.what).slice(0, 80), state: STATES.includes(c.state) ? c.state : "claimed", at: isDay(c.at) ? c.at : today() };
    // (a stored number may be text a hand edit or an older build left: "10", "$35.00", "1,000"; test3232)
    const numIn = (v) => (v == null || String(v).trim() === "" ? NaN : Number(String(v).replace(/[\s$,]/g, "")));
    const n = Math.round(numIn(c.n)); o.n = n > 0 && n <= 1000 ? n : 1;
    const z = Math.round(numIn(c.size)); if (z > 0 && z <= 100000) o.size = z;
    const pr = numIn(c.price); if (isFinite(pr) && pr >= 0 && pr <= 100000) o.price = Math.round(pr * 100) / 100;
    if (isDay(c.until)) o.until = c.until;
    return o;
  };
  function norm(x) {
    const src = x && typeof x === "object" && x.b && typeof x.b === "object" && !Array.isArray(x.b) ? x.b : {}, b = Object.create(null);
    for (const [k0, e] of Object.entries(src)) {
      if (!e || typeof e !== "object") continue;
      const name = str(e.name || k0).slice(0, 80), k = keyOf(name); if (!k) continue;
      const wants = (Array.isArray(e.wants) ? e.wants : []).filter((w) => w && typeof w === "object" && str(w.what)).slice(0, MAX_WANTS)
        .map((w) => { const o = { id: str(w.id) || `w${Math.random().toString(36).slice(2, 9)}`, what: str(w.what).slice(0, 80), at: /^\d{4}-\d{2}-\d{2}$/.test(w.at || "") ? w.at : today() }; const n = Math.round(+w.n); if (n > 0 && n <= 100000) o.n = n; return o; });
      const note = str(e.note).slice(0, MAX_NOTE);
      const claims = (Array.isArray(e.claims) ? e.claims : []).filter((c) => c && typeof c === "object" && str(c.what)).slice(0, MAX_CLAIMS).map(normClaim);
      if (!note && !wants.length && !claims.length && !e.keep) continue; // (an empty entry isn't kept)
      b[k] = { ...extras(e, KNOWN_E), name, ...(note ? { note } : {}), wants, ...(claims.length ? { claims } : {}), ...(e.keep ? { keep: true } : {}) };
    }
    return { ...(x && typeof x === "object" && !Array.isArray(x) ? extras(x, KNOWN) : {}), v: 1, b };
  }
  const book = () => norm(A() && A().buyersLoad ? A().buyersLoad() : {});
  async function save(card, next, msg, undoTo) {
    const a = A(); if (!a || !a.buyersSave) { card._toast("⚠️ The Buyer Book Isn't In This Build"); return false; }
    const before = book();
    try { await a.buyersSave(next); }
    catch (e) { card._toast(`⚠️ Not Saved: ${(e && e.message) || e}`); return false; }
    card._render();
    const back = undoTo || before;
    card.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: msg, duration: 12000, action: { text: "Undo", action: async () => { try { await a.buyersSave(back); card._render(); card._toast("↩️ Undone"); } catch (e) { card._toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); } } } }, bubbles: true, composed: true }));
    return true;
  }

  // ---------- who's who: sales from the log, plus the book ----------
  const salesOf = (c) => (B().salesRows ? B().salesRows(c) : []);
  function people(card, c) {
    const by = new Map(), bk = book().b;
    const row = (k, name) => { if (!by.has(k)) by.set(k, { key: k, name, n: 0, amt: 0, qty: 0, last: "", rows: [], wants: [], note: "", undated: 0 }); return by.get(k); };
    for (const p of salesOf(c)) { const nm = str(p.buyer).replace(/\s+/g, " "); if (!nm) continue; const x = row(keyOf(nm), nm); if (x.name === x.name.toLowerCase() && nm !== nm.toLowerCase()) x.name = nm; // (the capitalized spelling, when one was typed)
 x.n++; if (!p.date) x.undated++; x.amt += p.event === "Sold" && !p.noPrice ? +p.price || 0 : 0; x.qty += p.qty || 0; x.rows.push(p); if (String(p.date || "") > x.last) x.last = String(p.date || ""); }
    for (const [k, e] of Object.entries(bk)) { const x = row(k, e.name); if (!x.rows.length || x.name === x.name.toLowerCase()) x.name = e.name; x.wants = e.wants || []; x.note = e.note || "";
      // (Seller sim D3: a Paid claim is money they've paid you, not logged as a sale yet; Log Sale closes the claim, so
      // nothing is counted twice)
      x.claimPaid = Math.round((e.claims || []).filter((c) => c.state === "paid" && c.price != null).reduce((a, c) => a + c.price * (c.n || 1), 0) * 100) / 100; }
    for (const x of by.values()) { x.claimPaid = x.claimPaid || 0; x.amt = Math.round(x.amt * 100) / 100; x.paid = Math.round((x.amt + x.claimPaid) * 100) / 100; }
    return [...by.values()];
  }
  // everyone waiting for a line (a want matches a bin's line, or its species, ignoring case)
  function waitingFor(card, binName) {
    // (R9: "A" and "Line A" are one line here too, as on the Available List)
    const lk = (x) => keyOf(x).replace(/\(line /g, "(");
    const line = keyOf(lineOf(binName)), sp = keyOf(B().speciesOf ? B().speciesOf(binName) : binName), out = [];
    // a want for one Line ("Dairy Cow (Line A)") is that Line's bins only (the Line box joins the name, as on the Available List)
    const bd = (card._model().bins.find((b) => b.summary === binName) || {})._d || {}, ln = String(bd.line || "").trim();
    const lined = ln && !/\([^)]*\)\s*$/.test(lineOf(binName)) ? keyOf(`${lineOf(binName)} (${ln})`) : "";
    // ("One line": a want for the line's name, "Dairy Cow" for Main and Backup, or for another of its bins, is this bin's too)
    const bb = card._model().bins.find((b) => b.summary === binName), gs = bb ? lineGroups(card) : [], g = bb ? gs.find((x) => x.bins.includes(bb)) : null;
    for (const e of Object.values(book().b)) for (const w of e.wants || []) { const k = keyOf(w.what); if (k && (k === line || k === sp || k === keyOf(binName) || (lined && lk(k) === lk(lined)) || (g && groupFor(gs, w.what) === g))) out.push({ name: e.name, ...w }); }
    return out.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  }
  // ---------- claims ----------
  const lkey = (x) => keyOf(x).replace(/\(line /g, "("); // (the Available List's line key: "A" and "Line A" are one line)
  // a bin's Available List line: its name, with its Line box joined on (as lines() makes them)
  const lineOfBin = (b) => { const base = lineOf(b.summary), ln = String((b._d || {}).line || "").trim().replace(/\s+/g, " "); return ln && !/\([^)]*\)\s*$/.test(base) ? `${base} (${ln})` : base; };
  function claimsAll() {
    const out = []; for (const [k, e] of Object.entries(book().b)) for (const c of e.claims || []) out.push({ key: k, name: e.name, ...c });
    return out.sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || String(a.at).localeCompare(String(b.at)) || a.name.localeCompare(b.name));
  }
  // ---------- one line, many bins (Stephen, Dec 31 2026 "One line"; Duet E19 #6): the app's line check (IsopodLogic sameLine)
  // says which bins are one line, so "Dairy Cow Main" and "Dairy Cow Backup" on the guide's Dairy Cow are one Available
  // List line, one claim can draw on both and one Breeder Money row; "Orange Dairy Cow" and Line C stay apart ----------
  // bins: [{summary, _d}] → [{line (its name), bins, keys (every name it answers to)}]; noLine: species rows (Breeder Money)
  function groupsOf(bins, noLine) {
    const LG = W.IsopodLogic || {}, gs = [];
    const kOf = (b) => { if (!LG.binKey) return null; const k = LG.binKey(b.summary, b._d || {}); return noLine ? { ...k, line: "" } : k; };
    const same = (a, b) => { const ka = kOf(a), kb = kOf(b); return ka && kb ? LG.sameLine(ka, kb) : lkey(noLine ? speciesOfB(a.summary) : lineOfBin(a)) === lkey(noLine ? speciesOfB(b.summary) : lineOfBin(b)); };
    for (const b of bins) { const g = gs.find((x) => x.bins.some((y) => same(y, b))); if (g) g.bins.push(b); else gs.push({ bins: [b] }); }
    for (const g of gs) {
      const own = g.bins.map((b) => (noLine ? speciesOfB(b.summary) : lineOfBin(b)));
      let line = own[0];
      if (new Set(own.map(lkey)).size > 1) {
        // the words every name starts with ("Dairy Cow Main" + "Dairy Cow Backup" → "Dairy Cow"), with the Line joined on
        const sp = g.bins.map((b) => speciesOfB(b.summary).split(/\s+/)); let i = 0;
        while (sp.every((w) => i < w.length && w[i].toLowerCase() === sp[0][i].toLowerCase())) i++;
        const ln = noLine ? "" : String((g.bins[0]._d || {}).line || (W.IsopodLogic && W.IsopodLogic.nameLine ? W.IsopodLogic.nameLine(g.bins[0].summary) : "") || "").trim().replace(/\s+/g, " ");
        line = i ? `${sp[0].slice(0, i).join(" ")}${ln ? ` (${ln})` : ""}` : own.slice().sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
      }
      g.line = line; g.keys = new Set([line, ...own].map(lkey));
    }
    return gs;
  }
  const speciesOfB = (n) => (B().speciesOf ? B().speciesOf(n) : lineOf(n).replace(/\s*\([^)]*\)\s*$/, "").trim());
  // the group a claim's or want's line name is on: its own name first, then the line check (a claim made as "Dairy Cow
  // Main" is still on the line once Backup joins it, and a claim on "Dairy Cow" once Backup is archived), or null
  function groupFor(gs, what) {
    const k = lkey(what); if (!k) return null;
    const hit = gs.find((g) => g.keys.has(k)); if (hit) return hit;
    const LG = W.IsopodLogic || {}; if (!LG.binKey) return null;
    return gs.find((g) => g.bins.some((b) => { const d = b._d || {}, kb = LG.binKey(b.summary, d), kw = LG.binKey(String(what), { guide: d.guide, care: d.care, kind: d.kind }); return kb.guide && LG.sameLine(kw, kb); })) || null;
  }
  // the bins that are offered (not archived, not Mixed), grouped, kept for one model
  const liveBins = (card) => card._model().bins.filter((b) => !(b._d && (b._d.archived || b._d.mixed === true)));
  const GCACHE = new WeakMap();
  const lineGroups = (card) => { const bins = card._model().bins; let g = GCACHE.get(bins); if (!g) { g = groupsOf(liveBins(card)); GCACHE.set(bins, g); } return g; };
  const claimsOn = (line, card) => {
    const k = lkey(line);
    if (card) { const gs = lineGroups(card), g = groupFor(gs, line); if (g) return claimsAll().filter((c) => groupFor(gs, c.what) === g); }
    return claimsAll().filter((c) => lkey(c.what) === k);
  };
  // ---------- a renamed bin takes its line's claims, holds, paid claims and Waitlist wants along (Duet E19 #1, Stephen, Jan 1
  // 2027: "a blocker"), when no other bin keeps the old line: tanks = the bins list as saved after the rename (todo items).
  // Safe to run twice (what already moved is on the new line). → {book, n} or null when nothing moves
  function renameMove(bk0, tanks, from, to) {
    const bins = (Array.isArray(tanks) ? tanks : []).map((it) => ({ summary: String(it.summary || ""), _d: parse(it.description) }));
    const rb = bins.find((b) => b.summary === to); if (!rb || !from || from === to) return null;
    const off = (b) => b._d.archived || b._d.mixed === true;
    if (off(rb)) return null;
    const old = { summary: from, _d: rb._d };
    const live = bins.filter((b) => !off(b)), gs = groupsOf(live), g = gs.find((x) => x.bins.includes(rb));
    const ogs = groupsOf(live.map((b) => (b === rb ? old : b))), og = ogs.find((x) => x.bins.includes(old));
    const oldKeys = new Set([lineOfBin(old), lineOf(from), from].map(lkey)), spOld = keyOf(speciesOfB(from));
    const onOld = (what) => oldKeys.has(lkey(what)) || groupFor(ogs, what) === og;
    const bk = norm(bk0); let n = 0;
    for (const e of Object.values(bk.b)) {
      for (const c of e.claims || []) if (onOld(c.what) && !groupFor(gs, c.what)) { c.what = g.line; n++; }
      for (const w of e.wants || []) {
        const k = keyOf(w.what);
        if (!(onOld(w.what) || k === spOld)) continue;
        if (groupFor(gs, w.what) || live.some((b) => keyOf(speciesOfB(b.summary)) === k)) continue; // (another bin keeps it)
        w.what = k === spOld && spOld !== keyOf(lineOf(from)) ? speciesOfB(to) : g.line; n++;
      }
    }
    return n ? { book: bk, n } : null;
  }
  // the line a bin is sold as (its group's name), or its own line
  const lineOfB = (card, b) => { const g = lineGroups(card).find((x) => x.bins.includes(b)); return g ? g.line : lineOfBin(b); };
  const heldOf = (cl, size) => cl.reduce((a, c) => a + (c.n || 1) * (c.size || size), 0); // (animals kept back for claims)
  const claimTxt = (cl) => STATES.map((st) => { const n = cl.filter((c) => c.state === st).reduce((a, c) => a + (c.n || 1), 0); return n ? `${n} ${STATE_WORD[st]}` : ""; }).filter(Boolean).join(" · ");
  const proOn = () => { const P = W.IsoPro; return !P || P.active !== false; };
  // the colony page's chip for claims on its line: "🔖 1 Claimed · 1 Paid"
  function claimChipHtml(card, b) {
    if (!b || (b._d && (b._d.archived || b._d.mixed === true))) return "";
    const ln = lineOfB(card, b), cl = claimsOn(ln, card); if (!cl.length) return "";
    return `<div class="iso-chips isoch-hint"><button class="isoch-chip isosell-chip" id="isoclaimchip" data-isoclaims="${esc(ln)}" aria-label="${esc(`${claimTxt(cl)} On ${ln}: open Claims And Holds`)}">🔖 ${esc(claimTxt(cl))}<small>${esc(whoTxt(cl))}</small></button></div>`;
  }
  // who's waiting for a colony ([] for an archived or Mixed bin: nobody waits for a Mixed bin)
  const waitOf = (card, b) => (!b || (b._d && (b._d.archived || b._d.mixed === true)) ? [] : waitingFor(card, b.summary));
  const whoTxt = (w) => w.slice(0, 3).map((x) => `${x.name}${x.n ? ` (${fmtN(x.n)})` : ""}`).join(", ") + (w.length > 3 ? ` +${w.length - 3}` : "");
  // the colony page's quiet chip: "⏳ 2 Waiting" (on Overview, and beside Could Split Soon on Growth; id tells them apart)
  function chipHtml(card, b, id = "isowaitchip") {
    const w = waitOf(card, b); if (!w.length) return "";
    return `<div class="iso-chips isoch-hint"><button class="isoch-chip isosell-chip" id="${id}" data-isowait="" aria-label="${esc(`${w.length} Waiting For ${lineOf(b.summary)}: open the waitlist`)}">⏳ ${w.length} Waiting<small>${esc(whoTxt(w))}</small></button></div>`;
  }

  // ---------- sheets ----------
  const head = (id, title) => `<div class="mhead"><div class="mtitle" id="${id}t" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><button class="x" data-isosellx="" aria-label="Close">✕</button></div>`;
  const wrap = (id, title, body) => `<div class="overlay iso-sheet" id="isotoolov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="${id}t">${head(id, title)}${body}</div></div>`;
  const saleWord = (p) => (p.event === "Traded" && !(+p.price) ? "Trade" : p.noPrice ? "No Price" : !(+p.price) ? "Free" : money(+p.price || 0));
  const badges = (d) => [d && d.ship ? "📦" : "", d && d.doa ? "☠️ DOA" : ""].filter(Boolean).join(" ");
  const saleRowHtml = (p) => `<button class="iso-row isosell-row" data-isosale="${esc(p.item.uid)}"><span class="nm">${esc(p.species || p.what || "General")}${p.event === "Traded" ? " · Trade" : ""}${badges(p.item._d) ? ` <span class="isosell-b">${esc(badges(p.item._d))}</span>` : ""}<small>${esc([p.date ? pretty(p.date) : "", p.qty ? `${fmtN(p.qty)} ${p.event === "Traded" ? "Traded" : "Sold"}` : "", p.buyer ? `To ${p.buyer}` : ""].filter(Boolean).join(" · "))}</small></span><b class="${p.noPrice ? "" : "pos"}">${esc(saleWord(p))}</b></button>`;

  // the Waitlist block (Buyer Book, and the Sales Log when anyone is waiting)
  function waitlistHtml(card, only) {
    const all = []; for (const [k, e] of Object.entries(book().b)) for (const w of e.wants || []) all.push({ key: k, name: e.name, ...w });
    const list = (only ? all.filter((x) => { const k = keyOf(x.what); return k === keyOf(lineOf(only)) || k === keyOf(B().speciesOf ? B().speciesOf(only) : only) || k === keyOf(only); }) : all).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    if (!list.length) return "";
    // (Seller sim D7: a waitlist entry turns into a claim in one tap: 🔖 Claim opens Add A Claim filled in)
    return `<div class="sect2">Waitlist</div>${list.map((x) => `<div class="isosell-wrow"><button class="iso-row isosell-row" data-isobuyer="${esc(x.key)}"><span class="nm">${esc(x.name)}<small>${esc([`Waiting For ${x.what}`, x.n ? `${fmtN(x.n)} Wanted` : "", `Since ${short(x.at)}`].filter(Boolean).join(" · "))}</small></span><span class="chev" aria-hidden="true">›</span></button>${wantClaimBtn(x.key, x)}</div>`).join("")}`;
  }
  const wantClaimBtn = (key, w) => `<button class="k-btn sec iso-btn isosell-wclaim" data-isowantclaim="${esc(w.id)}" data-wkey="${esc(key)}" aria-label="${esc(`Claim ${w.what} For ${w.name || ""}`.replace(/ For $/, ""))}">🔖 Claim${proOn() ? "" : " (Pro)"}</button>`;
  // the Available List line a want is for (its line, or a line of its species), or null
  function wantLine(card, c, w) {
    const ls = lines(card, c), g = groupFor(lineGroups(card), w.what);
    return (g && ls.find((x) => x.line === g.line)) || ls.find((x) => x.bins.some((b) => keyOf(B().speciesOf ? B().speciesOf(b.summary) : b.summary) === keyOf(w.what))) || null;
  }
  function buyersHtml(card, c) {
    const s = card._state, list = people(card, c).sort((a, b) => String(b.last).localeCompare(String(a.last)) || a.name.localeCompare(b.name));
    const only = s.isoSellBin || "";
    const body = `${only ? "" : `<div class="muted" style="margin:0 0 8px">Everyone you've sold or traded to, with a note and what they're waiting for. Kept on this phone and in your backup file.</div>`}
      ${waitlistHtml(card, only)}
      ${only ? "" : `<div class="sect2">Buyers</div>${list.length ? list.map((x) => `<button class="iso-row isosell-row" data-isobuyer="${esc(x.key)}"><span class="nm">${esc(x.name)}<small>${esc([x.n ? `${x.n} ${x.n === 1 ? "Entry" : "Entries"}` : "No Sales Yet", x.last ? `Last ${short(x.last)}` : "", x.undated ? `${x.undated} Undated` : "", x.wants.length ? `Waiting For ${x.wants.map((w) => w.what).join(", ")}` : ""].filter(Boolean).join(" · "))}</small></span>${x.paid ? `<b class="pos">${esc(money(x.paid))}</b>` : `<span class="chev" aria-hidden="true">›</span>`}</button>`).join("") : `<div class="muted">No buyers yet: sales with a Buyer show here.</div>`}
      <div class="sect2">Add Someone</div>
      <div class="row2"><label>Name<input id="bb_new" maxlength="80" autocomplete="off" placeholder="Who"></label><label>Waiting For (Optional)<input id="bb_newwant" maxlength="80" list="bb_lines" autocomplete="off" placeholder="Rubber Ducky"></label></div>
      ${linesList(card)}
      <button class="k-btn sec iso-btn wide" id="bb_add">➕ Add To Buyer Book</button>`}`;
    return wrap("isobuyers", only ? `Waiting For ${lineOf(only)}` : "Buyer Book", body);
  }
  const linesList = (card) => `<datalist id="bb_lines">${[...new Set(card._model().bins.filter((b) => !b._d.archived).map((b) => lineOf(b.summary)))].sort().map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>`;
  function buyerHtml(card, c) {
    const s = card._state, k = s.isoBuyer, x = people(card, c).find((p) => p.key === k);
    if (!x) return wrap("isobuyer", "Buyer", `<div class="note">⚠️ That Buyer Isn't Here Any More</div>`);
    const spent = x.paid, rows = x.rows;
    const body = `<div class="iso-stats"><div><b>${fmtN(x.n)}</b><span>${x.n === 1 ? "Entry" : "Entries"}</span></div><div><b>${fmtN(x.qty)}</b><span>Isopods</span></div><div><b class="pos">${esc(money(spent))}</b><span>Paid You</span></div></div>
      ${x.claimPaid ? `<div class="muted small" id="bb_claimpaid">${esc(`${money(x.claimPaid)} of that is on Paid claims, not logged as a sale yet.`)}</div>` : ""}
      ${x.undated ? `<div class="muted small">${x.undated === 1 ? "1 entry has" : `${x.undated} entries have`} no readable date, so Money and the Sales Log count ${x.undated === 1 ? "it" : "them"} only under All Time. Fix the date with ✏️ on the Log tab.</div>` : ""}
      ${buyerClaimsHtml(x)}
      <div class="sect2">Waiting For</div>
      ${x.wants.length ? x.wants.map((w) => `<div class="iso-row"><span class="nm">${esc(w.what)}<small>${esc([w.n ? `${fmtN(w.n)} Wanted` : "", `Since ${short(w.at)}`].filter(Boolean).join(" · "))}</small></span><span class="isosell-wbtns">${wantClaimBtn(x.key, { ...w, name: x.name })}<button class="k-btn sec iso-btn" data-isowantx="${esc(w.id)}" aria-label="${esc(`Remove ${w.what} From ${x.name}'s Waitlist`)}">Remove</button></span></div>`).join("") : `<div class="muted small">Nothing yet.</div>`}
      <div class="row2"><label>Line Or Species<input id="bb_what" maxlength="80" list="bb_lines" autocomplete="off" placeholder="Rubber Ducky"></label><label>How Many (Optional)<input id="bb_n" inputmode="numeric" autocomplete="off" placeholder="10"></label></div>
      ${linesList(card)}
      <button class="k-btn sec iso-btn wide" id="bb_want">⏳ Add To Waitlist</button>
      <div class="sect2">Note</div>
      <label class="iso-vh" for="bb_note">Note About ${esc(x.name)}</label><textarea id="bb_note" rows="3" maxlength="${MAX_NOTE}" placeholder="Pays fast, ships to a cold state, prefers Mondays">${esc(x.note)}</textarea>
      <button class="k-btn sec iso-btn wide" id="bb_notesave">💾 Save Note</button>
      <div class="sect2">History</div>
      ${rows.length ? rows.map(saleRowHtml).join("") : `<div class="muted small">No sales or trades to ${esc(x.name)} yet.</div>`}`;
    return wrap("isobuyer", x.name, body);
  }
  // a sale: its facts, shipping and a DOA report
  const saleItem = (card, uid) => card._items(I_LOG).find((x) => x.uid === uid) || null;
  function saledHtml(card, c) {
    const s = card._state, it = saleItem(card, s.isoSaleUid), p = it ? salesOf(c).find((q) => q.item.uid === it.uid) : null;
    if (!it || !p) return wrap("isosaled", "Sale", `<div class="note">⚠️ That Sale Isn't Here Any More</div>`);
    const d = parse(it.description), sh = d.ship, doa = d.doa, f = s.isoSaleForm || "";
    const kv = (k, v) => (v ? `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>` : "");
    const facts = [kv("Date", p.date ? pretty(p.date) : p.badDate && W.IsopodLogic.badDateSay ? W.IsopodLogic.badDateSay(p.badDate) : ""), kv("Bin", p.species || "General"), kv("What", p.what || ""), kv(p.event === "Traded" ? "Traded" : "Sold", p.qty ? fmtN(p.qty) : ""), kv("Total", saleWord(p)), kv(p.event === "Traded" ? "Traded With" : "Buyer", p.buyer || ""), kv("Platform", d.platform || ""), kv("Fees", W.IsopodLogic.priceOf(d.fee) ? money(W.IsopodLogic.priceOf(d.fee)) : "")].join("");
    // (R6: a ship date the date box can't show, "Dec 16", is shown as text and kept; a pack that isn't one of the choices
    // is a choice of its own as saved)
    const shD = sh && sh.date != null ? String(sh.date) : "", oddPack = sh && sh.pack && !["heat", "cold"].includes(sh.pack) ? String(sh.pack) : "";
    const shipBlock = f === "ship" ? `<div class="row2"><label>Ship Date${shD && !/^\d{4}-\d{2}-\d{2}$/.test(shD) ? `<input id="sd_date" value="${esc(shD)}" placeholder="YYYY-MM-DD">` : `<input id="sd_date" type="date" value="${esc(shD || p.date || today())}">`}</label><label>Heat Or Cold Pack<select id="sd_pack"><option value="">No Pack</option><option value="heat" ${sh && sh.pack === "heat" ? "selected" : ""}>🔥 Heat Pack</option><option value="cold" ${sh && sh.pack === "cold" ? "selected" : ""}>❄️ Cold Pack</option>${oddPack ? `<option value="${esc(oddPack)}" selected>${esc(oddPack)} (As Saved)</option>` : ""}</select></label></div>
        <div class="row2"><label>Carrier<input id="sd_car" maxlength="40" autocomplete="off" list="sd_carl" placeholder="USPS, UPS, FedEx" value="${esc((sh && sh.carrier) || "")}"></label><label>Tracking (Optional)<input id="sd_trk" maxlength="60" autocomplete="off" value="${esc((sh && sh.track) || "")}"></label></div>
        <datalist id="sd_carl"><option value="USPS"></option><option value="UPS"></option><option value="FedEx"></option></datalist>
        ${proOn() ? `<div class="row2"><label>Shipping Charged $ (Optional)<input id="sd_in" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(sh && sh.charged ? sh.charged : "")}"></label><label>Postage Paid $ (Optional)<input id="sd_post" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(sh && sh.postage ? sh.postage : "")}"></label></div>` : `<button class="link small" id="sd_shippro" style="min-height:44px">⭐ Shipping Charged And Postage Paid (Pro)</button>`}
        <div class="iso-btns"><button class="k-btn sec iso-btn" data-isosaleform="">Cancel</button><button class="k-btn pri iso-btn gold" id="sd_shipgo">💾 Save Shipping</button></div>`
      : sh ? `${kv("Shipped", sh.date ? pretty(sh.date) : "Yes")}${kv("Pack", sh.pack === "heat" ? "🔥 Heat Pack" : sh.pack === "cold" ? "❄️ Cold Pack" : "No Pack")}${kv("Carrier", sh.carrier || "")}${kv("Tracking", sh.track || "")}${kv("Shipping Charged", W.IsopodLogic.priceOf(sh.charged) > 0 ? money(W.IsopodLogic.priceOf(sh.charged)) : "")}${kv("Postage Paid", W.IsopodLogic.priceOf(sh.postage) > 0 ? money(W.IsopodLogic.priceOf(sh.postage)) : "")}<div class="iso-btns"><button class="k-btn sec iso-btn" data-isosaleform="ship">✏️ Change Shipping</button>${sh.track ? `<button class="k-btn sec iso-btn" id="sd_trkcopy">📋 Copy Tracking</button>` : ""}</div>`
      : `<div class="muted small">Not marked as shipped.</div><div class="iso-btns"><button class="k-btn sec iso-btn" data-isosaleform="ship">📦 Add Shipping</button></div>`;
    const doaBlock = f === "doa" ? `<div class="row2"><label>How Many Arrived Dead<input id="sd_dead" inputmode="numeric" autocomplete="off" placeholder="${p.qty ? `Of ${esc(String(p.qty))}` : "0"}" value="${esc(doa && doa.n != null ? doa.n : "")}"></label><label>Refund $ (Optional)<input id="sd_ref" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(doa && doa.refund ? doa.refund : "")}"></label></div>
        <label>Refunded On<input id="sd_ddate" type="date" value="${esc(doa && isDay(doa.date) ? doa.date : today())}"></label>
        <label>Note (Optional)<input id="sd_dnote" maxlength="200" autocomplete="off" placeholder="Photo sent, box was cold, reshipped" value="${esc((doa && doa.note) || "")}"></label>
        <div class="iso-btns"><button class="k-btn sec iso-btn" data-isosaleform="">Cancel</button><button class="k-btn pri iso-btn gold" id="sd_doago">💾 Save DOA Report</button></div>`
      : doa ? `${kv("Reported", doa.date ? pretty(doa.date) : "")}${kv("Arrived Dead", doa.n != null ? `${fmtN(doa.n)}${p.qty ? ` Of ${fmtN(p.qty)}` : ""}` : "")}${kv("Refunded", W.IsopodLogic.priceOf(doa.refund) ? `${money(W.IsopodLogic.priceOf(doa.refund))} (In Money As A Refund)` : "")}${doa.note ? `<div class="notes">${esc(doa.note)}</div>` : ""}<div class="iso-btns"><button class="k-btn sec iso-btn" data-isosaleform="doa">✏️ Change</button><button class="k-btn sec iso-btn" id="sd_doadel">🗑️ Remove DOA Report</button></div>`
      : `<div class="iso-btns"><button class="k-btn sec iso-btn" data-isosaleform="doa">☠️ Buyer Reports DOA</button></div>`;
    const body = `${facts}<div class="sect2">📦 Shipping</div>${shipBlock}<div class="sect2">Arrival</div>${doaBlock}
      ${p.buyer ? `<div class="iso-btns" style="margin-top:12px"><button class="k-btn sec iso-btn" data-isobuyer="${esc(keyOf(p.buyer))}">📒 ${esc(p.buyer)}'s Page</button></div>` : ""}`;
    return wrap("isosaled", `${p.event === "Traded" ? "Trade" : "Sale"}: ${p.species || p.what || "General"}`, body);
  }

  // ---------- Available List ----------
  // lines with a count: [{line, bins, n, size, price, ready, keep, springtail}]
  function lines(card, c) {
    const by = new Map();
    // one list line per line (Keep Lines Pure, and "One line" for Main / Backup / Tote: groupsOf, the app's line check); a
    // Mixed bin (Cleanup Crew) is never offered
    // (R9: "A" and "Line A" are one line, as the app's line check reads them)
    for (const g of lineGroups(card)) for (const b of g.bins) {
      const d = b._d || {};
      const cn = B().countOf ? B().countOf(b) : { n: null };
      const k = g, x = by.get(k) || { line: g.line, keys: g.keys, bins: [], n: 0, counted: 0, springtail: d.kind === "springtail", sell: null, quarantine: false, quarBad: "" };
      x.bins.push(b); if (cn.n != null) { x.n += cn.n; x.counted++; }
      if (!x.sell && d.sell && typeof d.sell === "object") x.sell = d.sell;
      if (W.IsopodLogic.quarOf(d)) x.quarantine = true; // (one reader: a since of "Dec 20" is in quarantine here as on the tile)
      // (R9: a quarantine saved with a since no reader takes isn't offered until Edit Bin puts it right)
      const qb = W.IsopodLogic.quarBad ? W.IsopodLogic.quarBad(d) : ""; if (qb && !x.quarBad) x.quarBad = `${b.summary}: Quarantine Since ${qb.slice(0, 24)} Isn't A Real Date`;
      by.set(k, x);
    }
    return [...by.values()].filter((x) => x.counted).map((x) => {
      // the price and size the keeper set for the line (a bin's `sell`), else 10 ct and no price ("Ask"): never what one
      // buyer paid, which is between them (Duet D7 #3)
      const LG = W.IsopodLogic, size = (x.sell && LG.qtyOf(x.sell.size)) || 10;
      const price = x.sell && LG.priceOf(x.sell.price) > 0 ? LG.priceOf(x.sell.price) : null;
      // (claimed, held and paid starters are kept back: they come off Ready until the sale is logged or the claim released)
      const claims = claimsOn(x.line, card), keep = Math.max(KEEP, size), ready = spareOf({ bins: x.bins, claims }, size);
      return { line: x.line, keys: x.keys, bins: x.bins, n: x.n, size, price, ready, keep, springtail: x.springtail, quarantine: x.quarantine, quarBad: x.quarBad, claims };
    }).sort((a, b) => b.ready - a.ready || a.line.localeCompare(b.line));
  }
  // everyone waiting for a list line: the waitlists of its bins, each buyer's want once
  const lineWait = (card, x) => { const seen = new Set(), out = []; for (const b of x.bins) for (const w of waitOf(card, b)) if (!seen.has(w.id)) { seen.add(w.id); out.push(w); } return out.sort((a, b) => String(a.at).localeCompare(String(b.at))); };
  // a typed box, read by the shared number rules ("$12" is 12; "1,5", "abc", "-5" and too big are refused: avCheck)
  const AV_BOX = { size: ["Starter Size", "count", 1], price: ["Price", "money", 0], ready: ["Ready", "count", 0] };
  // (R6: a refusal says one range, too small or too big alike: "Starter Size Must Be 1 To 100,000")
  const avRead = (k, v) => {
    const [label, kind, min] = AV_BOX[k], t = String(v == null ? "" : v).trim();
    if (t === "") return { v: null };
    if (commaBad(t)) return { err: `${label}: Use A Period For Decimals (3.5)` };
    const x = ARC.readNum ? ARC.readNum(t, kind, label) : { err: `${label} Must Be A Number` };
    const span = kind === "count" ? `${label} Must Be ${fmtN(min)} To 100,000` : "";
    if (x.err) return { err: span && /Must Be \d[\d,]* To /.test(x.err) ? span : x.err.replace(/^⚠️\s*/, "") };
    return x.v < min ? { err: span || `${label} Must Be At Least ${min}` } : x;
  };
  // → the first box on a line that's turned on and can't be used, as a refusal naming the line and the box; or ""
  function avCheck(card, c) {
    const o = (card._state.isoAvail && card._state.isoAvail.rows) || {};
    for (const x of rowsNow(card, c).filter((r) => r.on)) {
      const t = o[x.line] || {};
      for (const k of ["size", "price", "ready"]) { if (t[k] == null) continue; const e = avRead(k, t[k]).err; if (e) return `${x.line}: ${e}`; }
      // (a typed Ready is the keeper's own, as the sheet says, and may dig into the breeding group; this text goes to buyers,
      // so it is never more starters than the bins hold at this size: Seller sim D13, "Ready Can Be At Most 0")
      const most = mostOf(x, x.size);
      if (x.ready > most) return `${x.line}: Ready Can Be At Most ${fmtN(most)}: The Bins Hold About ${fmtN(animalsOf(x.bins))}${x.claims && x.claims.length ? ", Less Claims" : ""}`;
    }
    return "";
  }
  // how many starters a line's bins can spare at this starter size: the line keeps KEEP (or a starter's worth) to breed once,
  // across all its bins, not in every bin (Stephen, Dec 30 2026: splitting a line into starter bins made its stock vanish);
  // a bin switched to Sale Stock (Edit Bin) keeps nothing back. Ready less the starters claims keep back (each claim at its
  // own size, else this one)
  const spareOf = (x, size) => Math.max(0, readyFor(x.bins, size) - Math.ceil(heldOf(x.claims || [], size) / size));
  const saleStock = (b) => !!(b && b._d && b._d.saleStock === true);
  const animalsOf = (bins) => bins.reduce((a, b) => { const cn = B().countOf ? B().countOf(b) : { n: null }; return a + (cn.n != null && cn.n > 0 ? cn.n : 0); }, 0);
  const readyFor = (bins, size) => {
    const keep = Math.max(KEEP, size), stock = animalsOf(bins.filter(saleStock)), breed = animalsOf(bins.filter((b) => !saleStock(b)));
    return Math.floor((stock + Math.max(0, breed - keep)) / size);
  };
  // the most a typed Ready can be: every counted animal of the line, at this starter size (less what claims keep back)
  const mostOf = (x, size) => Math.max(0, Math.floor(animalsOf(x.bins) / size) - Math.ceil(heldOf(x.claims || [], size) / size));
  // what's typed in the sheet, over the defaults
  function rowsNow(card, c) {
    const s = card._state, o = (s.isoAvail && s.isoAvail.rows) || {};
    return lines(card, c).map((x) => {
      const t = o[x.line] || {}, rd = (k) => avRead(k, t[k]).v;
      const size = t.size != null && t.size !== "" ? rd("size") : x.size, price = t.price != null ? (t.price === "" ? null : rd("price")) : x.price;
      // (Ready follows the Starter Size until the keeper types a Ready of their own: D9, competing boxes)
      const sz0 = size > 0 ? size : x.size, ready = t.ready != null && t.ready !== "" ? rd("ready") : sz0 !== x.size ? spareOf(x, sz0) : x.ready;
      // (a line left off stays off next time, on this phone: Seller sim D2, unticks came back the next day)
      const on = x.quarBad ? false : t.on != null ? !!t.on : x.ready > 0 && !x.quarantine && !avOff().has(lkey(x.line));
      return { ...x, size: size > 0 ? size : x.size, price: price > 0 ? price : null, ready: ready != null && ready >= 0 ? ready : 0, on, typed: t };
    });
  }
  // the lines left off the Available List on this phone (localStorage, line keys)
  const AV_OFF = "isopod/pref.availOff";
  const avOff = () => { try { const v = JSON.parse(W.localStorage.getItem(AV_OFF) || "[]"); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 500) : []); } catch (e) { return new Set(); } };
  const avOffSet = (line, off) => { const z = avOff(), k = lkey(line); if (off) z.add(k); else z.delete(k); try { W.localStorage.setItem(AV_OFF, JSON.stringify([...z])); return true; } catch (e) { return false; } };
  const sizeWord = (x) => (x.springtail ? `${fmtN(x.size)} ct Culture` : `${fmtN(x.size)} ct`);
  const titleOf = (card) => str((card._state.isoAvail || {}).title) || "Available Now";
  function availText(card, c) {
    const rows = rowsNow(card, c).filter((x) => x.on && x.ready > 0);
    if (!rows.length) return "";
    return [`🍂 ${titleOf(card)} · ${short(today())}`, ...rows.map((x) => `${x.line} · ${sizeWord(x)} · ${x.price ? money(x.price) : "Ask"} · ${fmtN(x.ready)} Ready`), "Message me to order."].join("\n");
  }
  // the Square image (1080 × 1080), drawn with Share Colony's display list (isocharts.js svg / draw / sendPng)
  function availList(card, c) {
    const rows = rowsNow(card, c).filter((x) => x.on && x.ready > 0), Wd = 1080, H = 1080, pad = 70, ops = [];
    ops.push({ k: "rect", x: 0, y: 0, w: Wd, h: H, fill: { lin: [0, 0, Wd * 0.6, H], stops: [[0, "#2a1a0f"], [0.55, "#24150c"], [1, "#140b06"]] } });
    ops.push({ k: "text", s: titleOf(card), x: pad, y: 150, size: 84, weight: 700, color: "#efe6d0", font: "serif" });
    ops.push({ k: "text", s: short(today()), x: pad, y: 210, size: 36, color: "#b9eaa0", weight: 600 });
    const max = 7, show = rows.slice(0, max), rh = 96;
    show.forEach((x, i) => {
      const y = 260 + i * (rh + 12);
      ops.push({ k: "rect", x: pad, y, w: Wd - 2 * pad, h: rh, r: 24, fill: "#3a2818", alpha: 0.92, stroke: "#5a4030", salpha: 1, lw: 2 });
      const nm = x.line.length > 26 ? `${x.line.slice(0, 25)}…` : x.line;
      ops.push({ k: "text", s: nm, x: pad + 30, y: y + 46, size: 40, weight: 700, color: "#efe6d0" });
      ops.push({ k: "text", s: `${sizeWord(x)} · ${fmtN(x.ready)} Ready`, x: pad + 30, y: y + 82, size: 28, color: "#c9b9a2" });
      ops.push({ k: "text", s: x.price ? money(x.price) : "Ask", x: Wd - pad - 30, y: y + 62, size: 46, weight: 700, color: "#e3c06a", align: "right" });
    });
    if (rows.length > max) ops.push({ k: "text", s: `+ ${rows.length - max} More: Ask Me`, x: pad, y: 260 + max * (rh + 12) + 40, size: 32, color: "#c9b9a2" });
    ops.push({ k: "text", s: "Message Me To Order", x: pad, y: H - 60, size: 34, weight: 600, color: "#efe6d0" });
    ops.push({ k: "text", s: "🍂 Made With Leaflitter", x: Wd - pad, y: H - 60, size: 30, weight: 700, color: "#b9eaa0", align: "right" });
    return { w: Wd, h: H, layout: "square", ops };
  }
  function availHtml(card, c) {
    const s = card._state, rows = rowsNow(card, c), X = ARC.ISOCHARTS, P = W.IsoPro, pro = true;
    if (!rows.length) return wrap("isoavail", "Available List", `<div class="iso-empty"><div class="big" aria-hidden="true">📣</div><h2>No Counts Yet</h2><p>The list is made from your colonies' counts. Log a Count Update on the colonies you sell from.</p></div>`);
    const text = availText(card, c);
    const rowHtml = (x, i) => `<div class="isosell-av${x.on ? "" : " off"}"><div class="isosell-avh">
        <label class="isosell-on"><input type="checkbox" data-avon="${i}" ${x.on ? "checked" : ""}${x.quarBad ? " disabled" : ""}><span><b>${esc(x.line)}</b><small>${esc([`About ${fmtN(x.n)}${x.bins.length > 1 ? ` In ${x.bins.length} Bins` : ""}`, x.bins.some(saleStock) ? (x.bins.every(saleStock) ? "All Sale Stock" : (() => { const k = x.bins.filter(saleStock).length; return `${k} Sale Stock ${k === 1 ? "Bin" : "Bins"}`; })()) : "", x.quarantine ? "In Quarantine" : "", x.quarBad ? `⚠️ ${x.quarBad}: Fix It In Edit Bin` : ""].filter(Boolean).join(" · "))}</small>${(() => { const w = lineWait(card, x); return w.length ? `<small class="isosell-wait">⏳ ${w.length} Waiting: ${esc(whoTxt(w))}</small>` : ""; })()}${x.claims.length ? `<small class="isosell-wait">🔖 ${esc(claimTxt(x.claims))}: Off Ready Until Sold</small>` : ""}</span></label>
        <button class="link small isosell-clbtn" data-isoclaims="${esc(x.line)}" aria-label="${esc(`Claims And Holds For ${x.line}`)}">🔖 ${x.claims.length ? "Claims" : "Claim"}${proOn() ? "" : " (Pro)"}</button></div>
        <div class="row3"><label>Starter Size<input data-avsize="${i}" inputmode="numeric" autocomplete="off" value="${esc(x.typed.size != null ? x.typed.size : x.size)}"></label><label>Price $<input data-avprice="${i}" inputmode="decimal" autocomplete="off" placeholder="Ask" value="${esc(x.typed.price != null ? x.typed.price : x.price != null ? x.price : "")}"></label><label>Ready<input data-avready="${i}" inputmode="numeric" autocomplete="off" value="${esc(x.typed.ready != null ? x.typed.ready : x.ready)}"></label></div>
      </div>`;
    const prev = X && X.svg ? `<div class="isoch-prev square"><img id="isoavimg" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(X.svg(availList(card, c)))}" alt="Preview Of The Available List Image"></div>` : "";
    const body = `<div class="muted" style="margin:0 0 8px">From your live counts. Each line keeps ${KEEP} (or a starter's worth) to breed across its bins, and a Sale Stock bin keeps none; change any number. Prices you type are kept for next time.</div>
      <label>Title<input id="av_title" maxlength="40" autocomplete="off" value="${esc(titleOf(card))}"></label>
      ${rows.map(rowHtml).join("")}
      <div class="sect2">Preview</div>
      <pre class="isosell-pre" id="isoavtext" aria-live="polite">${esc(text || "Nothing ready to list: turn a line on and give it a Ready number.")}</pre>
      ${prev}
      <div class="iso-btns"><button class="k-btn sec iso-btn" id="av_copy">📋 Copy As Text</button><button class="k-btn pri iso-btn gold" id="av_img" ${(s.isoAvail || {}).busy ? "disabled" : ""}>${(s.isoAvail || {}).busy ? "⏳ Making The Image…" : `📤 Share Square Image${pro ? "" : " (Pro)"}`}</button></div>`;
    return wrap("isoavail", "Available List", body);
  }
  // prices and sizes typed are kept on the bins (`sell`), quietly; → how many bins changed. Only a box the keeper changed
  // from what the sheet showed is kept, and only that field: nothing typed writes nothing, and a second bin of a line keeps
  // its own size and price until one is typed for the line (R6)
  async function keepPrices(card, c) {
    let n = 0;
    const LG = W.IsopodLogic, shown = new Map(lines(card, c).map((x) => [x.line, x]));
    for (const x of rowsNow(card, c).filter((r) => r.on)) {
      const d0 = shown.get(x.line); if (!d0) continue;
      const t = x.typed || {}, sizeCh = t.size != null && String(t.size).trim() !== String(d0.size), priceCh = t.price != null && String(t.price).trim() !== String(d0.price != null ? d0.price : "");
      if (!sizeCh && !priceCh) continue;
      for (const b of x.bins) {
        const cur = (b._d && b._d.sell && typeof b._d.sell === "object") ? b._d.sell : {}, want = { ...cur };
        if (sizeCh) want.size = x.size;
        if (priceCh) { if (x.price) want.price = x.price; else delete want.price; }
        if (LG.qtyOf(cur.size) === LG.qtyOf(want.size) && (LG.priceOf(cur.price) || 0) === (LG.priceOf(want.price) || 0) && ("price" in cur) === ("price" in want)) continue;
        try {
          const items = (await card._fresh(I_BINS)) || card._items(I_BINS), it = items.find((y) => y.uid === b.uid); if (!it) continue;
          await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: it.uid, description: JSON.stringify(card._stamp(I_BINS, { ...parse(it.description), sell: want })) });
          n++;
        } catch (e) { /* kept next time */ }
      }
    }
    return n;
  }
  async function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return; }
    const x = document.createElement("textarea"); x.value = t; document.body.appendChild(x); x.select(); const ok = document.execCommand && document.execCommand("copy"); x.remove(); if (!ok) throw new Error("this phone won't copy");
  }
  async function pngOf(list) {
    const X = ARC.ISOCHARTS, canvas = document.createElement("canvas"); canvas.width = list.w; canvas.height = list.h;
    const ctx = canvas.getContext && canvas.getContext("2d"); if (!ctx) throw new Error("This Phone Can't Draw The Image");
    X.draw(ctx, list, null);
    const dataUrl = canvas.toDataURL("image/png"); if (!/^data:image\/png;base64,/.test(dataUrl)) throw new Error("The Image Came Out Empty");
    return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(",") + 1), name: `leaflitter-available-${today()}.png` };
  }

  // ---------- Claims And Holds (Pro) ----------
  const claimSub = (c, line) => {
    const z = c.size || (line && line.size) || 0, late = c.state === "held" && c.until && c.until < today();
    return [`${fmtN(c.n || 1)} × ${z ? `${fmtN(z)} ct` : "Starter"}`, c.price != null ? `${money(c.price * (c.n || 1))}` : "", `Since ${short(c.at)}`, c.state === "held" && c.until ? (late ? `Hold Ended ${short(c.until)}` : `Held Until ${short(c.until)}`) : ""].filter(Boolean).join(" · ");
  };
  function claimRowHtml(c, ls, pro, s) {
    const line = ls.find((x) => lkey(x.line) === lkey(c.what)), late = c.state === "held" && c.until && c.until < today(), id = esc(c.id);
    const btn = (attr, t, cls = "sec") => `<button class="k-btn ${cls} iso-btn" ${attr}>${t}</button>`;
    const hold = s.isoClaimHold === c.id ? `<div class="row2"><label>Hold Until<input id="cl_until" type="date" value="${esc(c.until || addDays(today(), 7))}"></label><div class="iso-btns" style="align-self:end">${btn('data-isoclaimform=""', "Cancel")}${btn(`data-clholdgo="${id}"`, "⏸ Save Hold", "pri gold")}</div></div>` : "";
    const acts = pro ? [c.state !== "paid" ? btn(`data-clstate="${id}" data-st="paid"`, "💵 Mark Paid") : btn(`data-clstate="${id}" data-st="claimed"`, "Not Paid Yet"), c.state === "claimed" ? btn(`data-clhold="${id}"`, "⏸ Hold") : c.state === "held" ? btn(`data-clhold="${id}"`, "⏸ Change Hold") : "", btn(`data-clsale="${id}"`, "📦 Log Sale", "pri gold"), btn(`data-clx="${id}"`, "Release")].join("")
      : btn(`data-clx="${id}"`, "Release");
    return `<div class="isosell-claim" data-claimrow="${id}"><button class="iso-row isosell-row" data-isobuyer="${esc(c.key)}"><span class="nm">${esc(c.name)} · ${esc(c.what)}<small class="${late ? "warnc" : ""}">${esc(claimSub(c, line))}</small></span><span class="chev" aria-hidden="true">›</span></button>${hold}<div class="iso-btns isosell-cbtns">${acts}</div></div>`;
  }
  function claimsHtml(card, c) {
    const s = card._state, pro = proOn(), only = s.isoClaimLine || "", ls = lines(card, c), gs = lineGroups(card), og = only ? groupFor(gs, only) : null, all = claimsAll().filter((x) => !only || (og ? groupFor(gs, x.what) === og : lkey(x.what) === lkey(only)));
    const promo = pro ? "" : `<div class="iso-card isosell-pro" role="note"><h3>⭐ Claims, Holds And Paid Are In Leaflitter Pro</h3><p>Keep each buyer's claim, hold starters until a day, mark who has paid, and keep those starters off Ready on the Available List until they ship.</p><button class="k-btn pri iso-btn gold" id="cl_pro">⭐ See Leaflitter Pro</button></div>`;
    const groups = STATES.map((st) => { const g = all.filter((x) => x.state === st); return g.length ? `<div class="sect2">${STATE_WORD[st]}</div>${g.map((x) => claimRowHtml(x, ls, pro, s)).join("")}` : ""; }).join("");
    const f = s.isoClaimF || {}, pick = f.line || only || (ls.find((x) => x.ready > 0) || ls[0] || {}).line || "", ln = ls.find((x) => x.line === pick);
    const names = people(card, c).map((x) => x.name).sort((a, b) => a.localeCompare(b));
    const form = !pro ? "" : !ls.length ? `<div class="muted small">Log a Count Update on the colonies you sell from: claims are made from the Available List's lines.</div>` : `<div class="sect2">Add A Claim</div>
      <label>Line<select id="cl_line">${ls.map((x) => `<option value="${esc(x.line)}" ${x.line === pick ? "selected" : ""}>${esc(`${x.line} (${fmtN(x.ready)} Ready At ${fmtN(x.size)} ct)`)}</option>`).join("")}</select></label>
      <label>Buyer<input id="cl_who" maxlength="80" autocomplete="off" list="cl_whol" placeholder="Who Claimed It" value="${esc(f.who || "")}"></label><datalist id="cl_whol">${names.map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>
      <div class="row3 isosell-row3"><label>Starters<input id="cl_n" inputmode="numeric" autocomplete="off" value="${esc(f.n || "1")}"></label><label>Size (ct)<input id="cl_size" inputmode="numeric" autocomplete="off" placeholder="${esc(ln ? String(ln.size) : "10")}" value="${esc(f.size || "")}"></label><label>Price Each $<input id="cl_price" inputmode="decimal" autocomplete="off" placeholder="${esc(ln && ln.price ? String(ln.price) : "Ask")}" value="${esc(f.price || "")}"></label></div>
      <div class="row2"><label>State<select id="cl_state">${STATES.map((st) => `<option value="${st}" ${(f.state || "claimed") === st ? "selected" : ""}>${STATE_WORD[st]}</option>`).join("")}</select></label>${f.state === "held" ? `<label>Hold Until<input id="cl_hold" type="date" value="${esc(f.until || addDays(today(), 7))}"></label>` : ""}</div>
      <button class="k-btn pri iso-btn gold wide" id="cl_add">🔖 Add Claim</button>`;
    const body = `${promo}<div class="muted" style="margin:0 0 8px">Starters a buyer has claimed, that you're holding until a day, or that are paid for and waiting to ship. They stay off Ready on the Available List until you log the sale or release them.</div>
      ${groups || `<div class="muted small">${only ? `No claims on ${esc(only)} yet.` : "No claims yet."}</div>`}${only ? `<div class="iso-btns" style="margin-top:6px"><button class="k-btn sec iso-btn" id="cl_all">Show Every Line</button></div>` : ""}${form}`;
    return wrap("isoclaims", only ? `Claims And Holds: ${only}` : "Claims And Holds", body);
  }
  // Selling at a glance (Today; Seller sim D7/D35: a hold that ended was silent, 3 taps deep): the claims by state, a hold
  // that ended apart, each with its buyer. null when there are none
  function todayRows() {
    const all = claimsAll(); if (!all.length) return null;
    const t = today(), late = (c) => c.state === "held" && c.until && c.until < t;
    const g = { claimed: all.filter((c) => c.state === "claimed"), held: all.filter((c) => c.state === "held" && !late(c)), ended: all.filter(late), paid: all.filter((c) => c.state === "paid") };
    const nOf = (l) => l.reduce((a, c) => a + (c.n || 1), 0);
    const sum = [g.claimed.length ? `${fmtN(nOf(g.claimed))} Claimed` : "", g.held.length ? `${fmtN(nOf(g.held))} Held` : "", g.ended.length ? `${fmtN(nOf(g.ended))} Hold Ended` : "", g.paid.length ? `${fmtN(nOf(g.paid))} Paid To Ship` : ""].filter(Boolean).join(" · ");
    const row = (c, word) => ({ title: `${c.name} · ${c.what}`, sub: word, line: c.what, late: word.startsWith("Hold Ended") });
    const rows = [...g.ended.map((c) => row(c, `Hold Ended ${short(c.until)}`)), ...g.paid.map((c) => row(c, `Paid · ${fmtN(c.n || 1)} × ${c.size ? `${fmtN(c.size)} ct` : "Starter"} · Waiting To Ship`))];
    return { n: all.length, ended: g.ended.length, paid: g.paid.length, sum, rows };
  }
  // the buyer page's claims
  const buyerClaimsHtml = (x) => { const cl = claimsAll().filter((c) => c.key === x.key); return cl.length ? `<div class="sect2">Claims</div>${cl.map((c) => `<button class="iso-row isosell-row" data-isoclaims="${esc(c.what)}"><span class="nm">${esc(c.what)}<small>${esc(claimSub(c))}</small></span><b>${esc(STATE_WORD[c.state])}</b></button>`).join("")}` : ""; };

  // ---------- drawing and wiring ----------
  const has = (t) => TOOLS.includes(t);
  function html(card, c, t) {
    if (t === "buyers") return buyersHtml(card, c);
    if (t === "buyer") return buyerHtml(card, c);
    if (t === "saled") return saledHtml(card, c);
    if (t === "avail") return availHtml(card, c);
    if (t === "claims") return claimsHtml(card, c);
    return "";
  }
  // open one of these sheets over the one showing; ✕ and Back go back the same way (s.isoSellStack: the sheets under it)
  function go(card, t, extra = {}) {
    const s = card._state, o = B().open; if (!o) return;
    const stack = s.isoTool && s.isoTool !== t ? [...(has(s.isoTool) ? s.isoSellStack || [] : []), { t: s.isoTool, buyer: s.isoBuyer, sale: s.isoSaleUid, line: s.isoClaimLine }].slice(-8) : s.isoSellStack || [];
    o(card, t, { isoSellStack: stack, isoSaleForm: "", isoClaimHold: null, ...extra });
  }
  // ✕ and Android Back: the sheet under it (the colony page, for its waitlist chip); true when it was one of these
  function back(card) {
    const s = card._state; if (!has(s.isoTool)) return false;
    const stack = [...(s.isoSellStack || [])], prev = stack.pop();
    if (prev) { B().open(card, prev.t, { isoSellStack: stack, isoSaleForm: "", isoBuyer: prev.buyer, isoSaleUid: prev.sale, isoClaimLine: prev.line, isoClaimHold: null }); return true; }
    const bin = s.isoSellBin;
    Object.assign(s, { isoTool: null, isoSellBin: null, isoSellStack: null, isoAvail: null, isoClaimLine: null, isoClaimF: null, isoClaimHold: null, open: bin && card._model().bins.some((b) => b.summary === bin) ? bin : null });
    card._render();
    return true;
  }
  function typed(card) {
    const r = card.shadowRoot; if (!has(card._state.isoTool)) return false;
    return ["bb_new", "bb_newwant", "bb_what", "bb_n", "sd_car", "sd_trk", "sd_in", "sd_post", "sd_dead", "sd_ref", "sd_ddate", "sd_dnote", "cl_who", "cl_size", "cl_price"].some((id) => { const el = r.getElementById(id); return el && el.value.trim() !== "" && el.value !== el.defaultValue; }) || (() => { const el = r.getElementById("bb_note"); return !!el && el.value !== el.defaultValue; })();
  }
  async function patch(card, uid, ch, msg) {
    const it = saleItem(card, uid); if (!it) { card._toast("⚠️ That Sale Isn't Here Any More"); return false; }
    const before = parse(it.description), id = before.id;
    try { await card._patchEntry(id, ch); }
    catch (e) { card._toast(`⚠️ Not Saved: ${(e && e.message) || e}`); return false; }
    card._state.isoSaleForm = ""; card._render();
    const was = {}; for (const k of Object.keys(ch)) was[k] = before[k] == null ? null : before[k];
    card.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: msg, duration: 12000, action: { text: "Undo", action: async () => { try { await card._patchEntry(id, was); card._render(); card._toast("↩️ Undone"); } catch (e) { card._toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); } } } }, bubbles: true, composed: true }));
    return true;
  }
  function bind(card) {
    const r = card.shadowRoot, s = card._state;
    // from anywhere (Sales Log rows, Top Buyers, the colony's waitlist chip)
    r.querySelectorAll("[data-isobuyer]").forEach((el) => el.addEventListener("click", () => go(card, "buyer", { isoBuyer: el.dataset.isobuyer })));
    r.querySelectorAll("[data-isosale]").forEach((el) => el.addEventListener("click", () => go(card, "saled", { isoSaleUid: el.dataset.isosale })));
    r.getElementById("isobuyersopen")?.addEventListener("click", () => go(card, "buyers", { isoSellBin: null }));
    r.getElementById("isoavailopen")?.addEventListener("click", () => go(card, "avail", { isoAvail: null }));
    // the colony page's Overview gets the waitlist chip too (it was only under Growth: a seller didn't see it)
    const ov = s.open && !s.modal ? r.querySelector("#ov #kdp-overview") : null;
    if (ov && !r.getElementById("isowaitchip2") && !r.getElementById("isoclaimchip")) { const bin = card._model().bins.find((x) => x.summary === s.open), h = chipHtml(card, bin, "isowaitchip2") + claimChipHtml(card, bin); if (h) { const box = document.createElement("div"); box.innerHTML = h; [...box.children].reverse().forEach((el) => ov.prepend(el)); } }
    r.querySelectorAll("[data-isowait]").forEach((el) => el.addEventListener("click", () => { const bin = s.open; if (!bin) return; Object.assign(s, { open: null }); B().open(card, "buyers", { isoSellBin: bin, isoSellStack: [] }); }));
    // Claims And Holds: from the Sales Log, an Available List line, a buyer's page or the colony's chip
    r.getElementById("isoclaimsopen")?.addEventListener("click", () => go(card, "claims", { isoClaimLine: null, isoClaimF: null }));
    r.querySelectorAll("[data-isoclaims]").forEach((el) => el.addEventListener("click", () => {
      if (s.open && !has(s.isoTool)) { const bin = s.open; Object.assign(s, { open: null }); B().open(card, "claims", { isoSellBin: bin, isoSellStack: [], isoClaimLine: el.dataset.isoclaims, isoClaimF: null, isoClaimHold: null }); return; }
      go(card, "claims", { isoClaimLine: el.dataset.isoclaims, isoClaimF: null });
    }));
    if (!has(s.isoTool)) return;
    r.querySelectorAll("[data-isosellx]").forEach((el) => el.addEventListener("click", () => back(card)));
    // Buyer Book
    r.getElementById("bb_add")?.addEventListener("click", async () => {
      const g = (id) => str((r.getElementById(id) || {}).value), name = (B().titleName ? B().titleName(g("bb_new")) : g("bb_new")).slice(0, 80), want = g("bb_newwant");
      if (!name) { card._refuse("Type A Name First"); return; }
      const bk = book(), k = keyOf(name), cur = bk.b[k] || { name, wants: [] };
      cur.keep = true; const wn = want ? wantName(card, want) : ""; if (wn) cur.wants = [...(cur.wants || []), { id: `w${Date.now().toString(36)}`, what: wn, at: today() }];
      bk.b[k] = cur;
      if (await save(card, bk, `✅ Added ${name} To The Buyer Book${want ? ` · Waiting For ${wantName(card, want)}` : ""}`)) go(card, "buyer", { isoBuyer: k });
    });
    r.getElementById("bb_want")?.addEventListener("click", async () => {
      const g = (id) => str((r.getElementById(id) || {}).value), what = wantName(card, g("bb_what")), nT = g("bb_n");
      if (!what) { card._refuse("Type The Line Or Species They Want"); return; }
      if (nT && commaBad(nT)) { card._refuse("How Many: Use A Period For Decimals (3.5)"); return; }
      const n = nT ? W.IsopodLogic.wholeNum(nT) : 0; if (nT && !(n > 0 && n <= 100000)) { card._refuse("How Many Must Be A Whole Number From 1 To 100,000"); return; }
      const x = people(card, c0(card)).find((p) => p.key === s.isoBuyer); if (!x) return;
      const bk = book(), cur = bk.b[x.key] || { name: x.name, wants: [] };
      if ((cur.wants || []).length >= MAX_WANTS) { card._refuse(`Up To ${MAX_WANTS} On One Buyer's Waitlist`); return; }
      cur.wants = [...(cur.wants || []), { id: `w${Date.now().toString(36)}`, what, ...(n ? { n } : {}), at: today() }]; bk.b[x.key] = cur;
      await save(card, bk, `⏳ ${x.name} Is Waiting For ${what}${n ? ` (${fmtN(n)})` : ""}`);
    });
    r.querySelectorAll("[data-isowantx]").forEach((el) => el.addEventListener("click", async () => {
      const bk = book(), cur = bk.b[s.isoBuyer]; if (!cur) return;
      const w = (cur.wants || []).find((x) => x.id === el.dataset.isowantx); if (!w) return;
      cur.wants = cur.wants.filter((x) => x.id !== w.id);
      await save(card, bk, `✅ Removed ${w.what} From ${cur.name}'s Waitlist`);
    }));
    r.getElementById("bb_notesave")?.addEventListener("click", async () => {
      const note = str((r.getElementById("bb_note") || {}).value).slice(0, MAX_NOTE);
      const x = people(card, c0(card)).find((p) => p.key === s.isoBuyer); if (!x) return;
      const bk = book(), cur = bk.b[x.key] || { name: x.name, wants: [] };
      if (note === str(cur.note)) { card._toast("No Changes"); return; }
      cur.note = note; bk.b[x.key] = cur;
      await save(card, bk, note ? `✅ Note Saved For ${x.name}` : `✅ Note Cleared For ${x.name}`);
    });
    // a waitlist entry → Add A Claim, filled in (the line, the buyer); adding it takes them off that waitlist
    r.querySelectorAll("[data-isowantclaim]").forEach((el) => el.addEventListener("click", () => {
      if (!proOn()) { showPro(); return; }
      const e = book().b[el.dataset.wkey], w = e && (e.wants || []).find((x) => x.id === el.dataset.isowantclaim);
      if (!w) { card._toast("⚠️ That Waitlist Entry Isn't Here Any More"); return; }
      const ln = wantLine(card, c0(card), w);
      if (!ln) { card._refuse(`No Counted Bin Of ${w.what} To Claim From: Log A Count Update First`); return; }
      go(card, "claims", { isoClaimLine: ln.line, isoClaimF: { line: ln.line, who: e.name, n: "1", want: { key: el.dataset.wkey, id: w.id } } });
      r.getElementById("cl_n")?.focus();
    }));
    // a sale: shipping and DOA
    r.querySelectorAll("[data-isosaleform]").forEach((el) => el.addEventListener("click", () => { s.isoSaleForm = el.dataset.isosaleform; card._render(); }));
    r.getElementById("sd_shipgo")?.addEventListener("click", () => {
      const it = saleItem(card, s.isoSaleUid), was = it ? parse(it.description).ship : null, w = was && typeof was === "object" ? was : null;
      // a box left as it was drawn keeps what was stored (R6: "Dec 16", a pack "Heat", "9400 1000 0000" with its spaces)
      const el = (id) => r.getElementById(id), keep = (id, k) => !!w && w[k] != null && !!el(id) && (el(id).value === el(id).defaultValue || el(id).value === String(w[k])) && str(el(id).value) === str(w[k]);
      // (a shipping record saved with no date keeps none while the box is left as drawn)
      const dateAsWas = keep("sd_date", "date") || (!!w && w.date == null && !!el("sd_date") && el("sd_date").value === el("sd_date").defaultValue);
      const g = (id) => str((el(id) || {}).value), date = dateAsWas ? w.date : g("sd_date") || today();
      if (!dateAsWas && !/^\d{4}-\d{2}-\d{2}$/.test(date)) { card._refuse("Ship Date Isn't A Real Date"); return; }
      const pk = g("sd_pack"), ship = { ...(w || {}), date, pack: w && pk === String(w.pack || "") ? w.pack : ["heat", "cold"].includes(pk) ? pk : "" }, car = keep("sd_car", "carrier") ? w.carrier : g("sd_car").slice(0, 40), trk = keep("sd_trk", "track") ? w.track : g("sd_trk").replace(/\s+/g, "").slice(0, 60);
      if (car) ship.carrier = car; else delete ship.carrier; if (trk) ship.track = trk; else delete ship.track;
      // (Pro: Shipping Charged and Postage Paid; a cleared box takes it off)
      if (proOn() && el("sd_in")) {
        const sm = card._shipMoney ? card._shipMoney("sd_in", "sd_post", it ? W.IsopodLogic.priceOf(parse(it.description).price) : null) : {};
        if (sm.err) { card._refuse(sm.err); return; }
        for (const k of ["charged", "postage"]) { if (sm[k]) ship[k] = sm[k]; else delete ship[k]; }
      }
      if (ship.pack === undefined) delete ship.pack; if (ship.date === undefined) delete ship.date;
      if (w && JSON.stringify(ship) === JSON.stringify(w)) { s.isoSaleForm = ""; card._render(); card._toast("No Changes"); return; }
      patch(card, s.isoSaleUid, { ship }, `✅ Saved: ${card._shipTxt ? card._shipTxt(ship) : "Shipping"}`);
    });
    r.getElementById("sd_shippro")?.addEventListener("click", () => { const P = W.IsoPro; if (P && P.show) P.show("Shipping Charged And Postage Paid Are In Leaflitter Pro"); });
    r.getElementById("sd_trkcopy")?.addEventListener("click", async () => { const it = saleItem(card, s.isoSaleUid), d = it ? parse(it.description) : {}; try { await copyText(String((d.ship && d.ship.track) || "")); card._toast("✅ Tracking Number Copied"); } catch (e) { card._toast(`⚠️ Couldn't Copy: ${(e && e.message) || e}`); } });
    r.getElementById("sd_doago")?.addEventListener("click", () => {
      const it = saleItem(card, s.isoSaleUid), d = it ? parse(it.description) : {}, g = (id) => str((r.getElementById(id) || {}).value);
      if (commaBad(g("sd_dead"))) { card._refuse("Arrived Dead: Use A Period For Decimals (3.5)"); return; }
      const LG = W.IsopodLogic, dT = g("sd_dead"), n = dT === "" ? null : LG.wholeNum(dT), dq = LG.qtyOf(d.qty), dp = LG.priceOf(d.price) || 0;
      const refE = g("sd_ref") && W.IsopodLogic && W.IsopodLogic.moneyErr ? W.IsopodLogic.moneyErr(g("sd_ref"), "Refund") : ""; if (refE) { card._refuse(refE); return; }
      const refT = LG.moneyNum(g("sd_ref")), ref = refT === "" ? 0 : +refT;
      if (dT !== "" && !(n >= 0)) { card._refuse("Arrived Dead Must Be A Whole Number"); return; }
      if (n == null || !(n >= 0)) { card._refuse("Type How Many Arrived Dead (0 If None)"); return; }
      if (dq != null && n > dq) { card._refuse(`Only ${fmtN(dq)} Were In This Sale`); return; }
      if (!(ref >= 0) || !isFinite(ref)) { card._refuse("Refund Must Be A Number"); return; }
      if (ref > dp && dp > 0) { card._refuse(`The Refund Can't Be More Than The Sale (${money(dp)})`); return; }
      // (R6: changing a report keeps the day it was reported, and a save with nothing changed writes nothing)
      const w = d.doa && typeof d.doa === "object" ? d.doa : null, noteEl = r.getElementById("sd_dnote");
      const note = w && w.note != null && noteEl && (noteEl.value === noteEl.defaultValue || noteEl.value === String(w.note)) ? w.note : g("sd_dnote").slice(0, 200);
      const refW = w ? LG.priceOf(w.refund) || 0 : 0;
      // (Duet E19 #5: the day it was refunded is a box, today at first, so a refund paid Dec 30 and typed Jan 2 counts in the
      // year it was paid; a report being changed keeps its day unless the box is changed)
      const dd = g("sd_ddate"), ddEl = r.getElementById("sd_ddate");
      if (ddEl && dd && card._okDate && !card._okDate(dd, { label: "Refunded On" })) return;
      if (ddEl && dd && p0date(d) && dd < p0date(d)) { card._refuse(`Refunded On Can't Be Before The Sale (${short(p0date(d))})`); return; }
      const dDay = ddEl && dd && !(w && w.date && ddEl.value === ddEl.defaultValue) ? dd : (w && w.date) || dd || today();
      const doa = { ...(w || {}), date: dDay, n, ...(note ? { note } : {}) };
      if (ref > 0) doa.refund = Math.round(ref * 100) / 100; else delete doa.refund;
      if (!note) delete doa.note;
      if (w && LG.qtyOf(w.n) === n && refW === (doa.refund || 0) && String(w.note ?? "") === String(doa.note ?? "") && String(w.date ?? "") === String(doa.date ?? "")) { s.isoSaleForm = ""; card._render(); card._toast("No Changes"); return; }
      // (a trade, a gift or a sale with no price has nothing to check a refund against: it may be real, so it's kept, and the
      // toast says plainly that it counts as Spent, Duet D2 L2)
      const refTxt = ref > 0 ? (dp > 0 ? ` · ${money(ref)} Refund In Money` : ` · ${money(ref)} Refund Counts As Spent In Money: No Price Was Logged`) : "";
      patch(card, s.isoSaleUid, { doa }, `☠️ DOA Report Saved: ${fmtN(n)} Arrived Dead${refTxt}`);
    });
    r.getElementById("sd_doadel")?.addEventListener("click", () => patch(card, s.isoSaleUid, { doa: null }, "✅ DOA Report Removed"));
    const c = c0(card);
    if (s.isoTool === "claims") bindClaims(card, r, s, c);
    // Available List: typing changes the preview only (no redraw while typing)
    // a Ready the keeper typed is theirs; typing a new Starter Size clears it, so Ready is worked out again (and shown)
    const typedR = new Set((s.isoAvail && s.isoAvail.readyTyped) || []);
    const keepAv = () => {
      const rows = lines(card, c), o = Object.create(null);
      rows.forEach((x, i) => { const v = (sel) => (r.querySelector(sel) ? r.querySelector(sel).value : null); const on = r.querySelector(`[data-avon="${i}"]`); o[x.line] = { on: on ? on.checked : undefined, size: v(`[data-avsize="${i}"]`), price: v(`[data-avprice="${i}"]`), ready: typedR.has(x.line) ? v(`[data-avready="${i}"]`) : undefined }; });
      s.isoAvail = { ...(s.isoAvail || {}), rows: o, readyTyped: [...typedR], title: (r.getElementById("av_title") || {}).value };
      const pre = r.getElementById("isoavtext"); if (pre) pre.textContent = availText(card, c) || "Nothing ready to list: turn a line on and give it a Ready number.";
    };
    if (s.isoTool === "avail") {
      r.querySelectorAll("[data-avready]").forEach((el) => el.addEventListener("input", () => { const x = lines(card, c)[+el.dataset.avready]; if (x) typedR.add(x.line); }));
      r.querySelectorAll("[data-avsize]").forEach((el) => el.addEventListener("input", () => {
        const i = +el.dataset.avsize, x = lines(card, c)[i]; if (!x) return; typedR.delete(x.line); keepAv();
        const rb = r.querySelector(`[data-avready="${i}"]`), now = rowsNow(card, c)[i]; if (rb && now) rb.value = String(now.ready);
      }));
      r.querySelectorAll("[data-avsize], [data-avprice], [data-avready], #av_title").forEach((el) => { el.addEventListener("input", keepAv); el.addEventListener("change", () => { keepAv(); card._render(); }); });
      r.querySelectorAll("[data-avon]").forEach((el) => el.addEventListener("change", () => {
        const x = lines(card, c)[+el.dataset.avon]; keepAv();
        if (x && !avOffSet(x.line, !el.checked)) card._toast("⚠️ Couldn't Keep That Choice On This Phone");
        card._render();
      }));
      r.getElementById("av_copy")?.addEventListener("click", async () => {
        keepAv(); const bad = avCheck(card, c); if (bad) { card._refuse(bad); return; }
        const t = availText(card, c);
        if (!t) { card._refuse("Nothing Is Ready To List"); return; }
        try { await copyText(t); } catch (e) { card._toast(`⚠️ Couldn't Copy: ${(e && e.message) || e}`); return; }
        const n = await keepPrices(card, c), k = t.split("\n").length - 2;
        card._toast(`✅ Copied The Available List (${k} ${k === 1 ? "Line" : "Lines"})${n ? " · Prices Kept For Next Time" : ""}`);
      });
      r.getElementById("av_img")?.addEventListener("click", async () => {
        keepAv(); const bad = avCheck(card, c); if (bad) { card._refuse(bad); return; }
        if (!availText(card, c)) { card._refuse("Nothing Is Ready To List"); return; }
        const X = ARC.ISOCHARTS; if (!X || !X.draw || !X.sendPng) { card._toast("⚠️ Images Can't Be Made In This Build"); return; }
        const st = s.isoAvail; st.busy = true; card._render();
        let msg; try { const img = await pngOf(availList(card, c)); msg = await X.sendPng(img, "Available List"); const n = await keepPrices(card, c); if (n && /^✅/.test(msg)) msg += " · Prices Kept For Next Time"; }
        catch (e) { msg = `⚠️ Couldn't Share The Image: ${(e && e.message) || e}`; }
        st.busy = false; if (s.isoAvail === st) card._render(); card._toast(msg);
      });
    }
  }
  // ---------- the Sale form (the card's shared form): Buyer Book names, and the waitlist after a sale ----------
  // A sale to someone waiting for that colony's line adds "Remove From Waitlist" to the sale's toast (beside its Undo): one
  // tap takes them off, with its own Undo. Nothing is removed without that tap.
  function wire(c) {
    if (c.__isoSellWired) return; c.__isoSellWired = true;
    const sc = c._saleCfg;
    if (typeof sc === "function") c._saleCfg = function (...a) {
      const cfg = sc.apply(this, a), card = this, os = cfg.onSubmit;
      cfg.buyerNames = () => { const all = people(card, c0(card)); return all.sort((x, y) => (y.wants.length - x.wants.length) || String(y.last).localeCompare(String(x.last)) || x.name.localeCompare(y.name)).map((x) => x.name); };
      cfg.onSubmit = async (o) => {
        const k = keyOf(o && o.buyer), w = k && o.forVal ? waitOf(card, card._model().bins.find((b) => b.summary === o.forVal)).filter((x) => keyOf(x.name) === k) : [];
        card.__sellWait = w.length ? { key: k, name: w[0].name, what: w[0].what, ids: w.map((x) => x.id) } : null;
        // a sale from a claim (📦 Log Sale) closes it, unless the bin was changed
        const pre = card._state.salePre, cm = pre && pre.claim && (pre.for || "") === ((o && o.forVal) || "") ? pre.claim : null;
        const cobj = cm ? claimsAll().find((x) => x.id === cm.id) : null;
        card.__sellClaim = cobj ? { key: cobj.key, name: cobj.name, claim: (({ key, name, ...rest }) => rest)(cobj) } : null;
        let ok; try { ok = await os(o); } finally { card.__sellWait = null; }
        const sc0 = card.__sellClaim; card.__sellClaim = null;
        if (ok && sc0) { const bk = book(), e = bk.b[sc0.key]; if (e && e.claims) { e.claims = e.claims.filter((x) => x.id !== sc0.claim.id); try { await A().buyersSave(bk); } catch (er) { card._toast(`⚠️ The Claim Wasn't Closed: ${(er && er.message) || er}`); } card._render(); } }
        return ok;
      };
      return cfg;
    };
    const de = c.dispatchEvent;
    c.dispatchEvent = function (ev) {
      const sw = this.__sellWait, d = ev && ev.type === "hass-notification" ? ev.detail : null;
      const ok = d && typeof d === "object" && /^✅ Logged/.test(String(d.message || ""));
      if (sw && ok && !d.action2) {
        this.__sellWait = null; const card = this;
        d.message = `${d.message} · ⏳ ${sw.name} Was Waiting For ${sw.what}`; d.duration = Math.max(+d.duration || 0, 20000);
        d.action2 = { text: "Remove From Waitlist", action: () => offList(card, sw) };
      }
      const sc = this.__sellClaim;
      if (sc && ok && !sc.told) {
        sc.told = true; const card = this, a0 = d.action && d.action.action;
        d.message = `${d.message} · 🔖 ${sc.name}'s Claim Closed`;
        // the sale's Undo brings the claim back too
        if (a0) d.action.action = async () => { const r = await a0(); if (r !== false) { const bk = book(), e = bk.b[sc.key] || { name: sc.name, wants: [] }; if (!(e.claims || []).some((x) => x.id === sc.claim.id)) { e.claims = [...(e.claims || []), sc.claim]; bk.b[sc.key] = e; try { await A().buyersSave(bk); } catch (er) { /* the toast said Undone; the claim can be added again */ } card._render(); } } return r; };
      }
      return de.call(this, ev);
    };
  }
  async function offList(card, sw) {
    const bk = book(), cur = bk.b[sw.key]; const ids = new Set(sw.ids);
    if (!cur || !(cur.wants || []).some((x) => ids.has(x.id))) { card._toast(`${sw.name} Isn't On That Waitlist Any More`); return false; }
    cur.wants = cur.wants.filter((x) => !ids.has(x.id));
    return save(card, bk, `✅ Removed ${sw.name} From The ${sw.what} Waitlist`);
  }
  const showPro = () => { const P = W.IsoPro; if (P && P.show) P.show("Claims, Holds And Paid Are In Leaflitter Pro"); else if (A() && A().action) A().action("pro"); };
  // change one claim: fn(claim) → the claim as it should be, or null to remove it; one toast with Undo (save)
  async function claimSet(card, id, fn, msg) {
    const bk = book(); let hit = null;
    for (const e of Object.values(bk.b)) { const i = (e.claims || []).findIndex((x) => x.id === id); if (i >= 0) { hit = { e, i }; break; } }
    if (!hit) { card._toast("⚠️ That Claim Isn't Here Any More"); return false; }
    const was = { ...hit.e.claims[hit.i] }, next = fn({ ...was });
    if (next && JSON.stringify(next) === JSON.stringify(was)) { card._state.isoClaimHold = null; card._render(); card._toast("No Changes"); return false; }
    if (next) hit.e.claims[hit.i] = next; else hit.e.claims.splice(hit.i, 1);
    card._state.isoClaimHold = null;
    return save(card, bk, msg(was, next, hit.e.name));
  }
  function bindClaims(card, r, s, c) {
    const g = (id) => str((r.getElementById(id) || {}).value);
    r.getElementById("cl_pro")?.addEventListener("click", showPro);
    r.getElementById("cl_all")?.addEventListener("click", () => { s.isoClaimLine = null; card._render(); });
    // what's typed in Add A Claim is kept over a redraw
    const keepF = () => { s.isoClaimF = { line: g("cl_line"), who: g("cl_who"), n: g("cl_n"), size: g("cl_size"), price: g("cl_price"), state: g("cl_state"), until: g("cl_hold"), ...(s.isoClaimF && s.isoClaimF.want ? { want: s.isoClaimF.want } : {}) }; };
    r.querySelectorAll("#cl_who, #cl_n, #cl_size, #cl_price, #cl_hold").forEach((el) => el.addEventListener("input", keepF));
    r.querySelectorAll("#cl_line, #cl_state").forEach((el) => el.addEventListener("change", () => { keepF(); card._render(); }));
    r.getElementById("cl_add")?.addEventListener("click", async () => {
      if (!proOn()) { showPro(); return; }
      keepF();
      const LG = W.IsopodLogic, ln = lines(card, c).find((x) => x.line === g("cl_line"));
      if (!ln) { card._refuse("Pick A Line"); return; }
      const whoT = g("cl_who"); if (!whoT) { card._refuse("Type Who Claimed It"); return; }
      const known = people(card, c).find((p) => p.key === keyOf(whoT)), nm = known ? known.name : (B().titleName ? B().titleName(whoT) : whoT).slice(0, 80);
      for (const [id, label] of [["cl_n", "Starters"], ["cl_size", "Size"], ["cl_price", "Price Each"]]) if (g(id) && commaBad(g(id))) { card._refuse(`${label}: Use A Period For Decimals (3.5)`); return; }
      const n = LG.wholeNum(g("cl_n") || "1"); if (!(n >= 1 && n <= 1000)) { card._refuse("Starters Must Be A Whole Number From 1 To 1,000"); return; }
      const size = g("cl_size") ? LG.wholeNum(g("cl_size")) : ln.size; if (!(size >= 1 && size <= 100000)) { card._refuse("Size Must Be A Whole Number From 1 To 100,000"); return; }
      const pe = g("cl_price") && LG.moneyErr ? LG.moneyErr(g("cl_price"), "Price Each") : ""; if (pe) { card._refuse(pe.replace(/^⚠️\s*/, "")); return; }
      const price = g("cl_price") ? +LG.moneyNum(g("cl_price")) : ln.price;
      const state = STATES.includes(g("cl_state")) ? g("cl_state") : "claimed", until = state === "held" ? g("cl_hold") || addDays(today(), 7) : "";
      if (state === "held" && !(isDay(until) && (!LG.careIso || LG.careIso(until) === until))) { card._refuse("Hold Until Isn't A Real Date"); return; }
      const room = spareOf(ln, size); if (n > room) { card._refuse(`Only ${fmtN(room)} Ready At ${fmtN(size)} ct: A Claim Can't Take More Than The Bins Can Spare`); return; }
      const bk = book(), k = keyOf(nm), cur = bk.b[k] || { name: nm, wants: [], keep: true };
      if ((cur.claims || []).length >= MAX_CLAIMS) { card._refuse(`Up To ${MAX_CLAIMS} Claims For One Buyer`); return; }
      cur.claims = [...(cur.claims || []), { id: `c${Date.now().toString(36)}`, what: ln.line, n, size, ...(price != null && isFinite(price) ? { price } : {}), state, ...(until ? { until } : {}), at: today() }];
      // (from a waitlist entry: that want comes off the waitlist with the claim, said in the toast; Undo puts both back)
      const wf = s.isoClaimF && s.isoClaimF.want, wOff = wf && wf.key === k && (cur.wants || []).some((x) => x.id === wf.id);
      if (wOff) cur.wants = cur.wants.filter((x) => x.id !== wf.id);
      bk.b[k] = cur; s.isoClaimF = null;
      const what = `${fmtN(n)} × ${ln.line}`;
      await save(card, bk, (wOff ? (m) => `${m} · Off The Waitlist` : (m) => m)(state === "held" ? `⏸ Held For ${nm} Until ${short(until)}: ${what}` : state === "paid" ? `💵 Paid: ${nm} · ${what}` : `🔖 Claimed: ${nm} · ${what}`));
    });
    r.querySelectorAll("[data-clstate]").forEach((el) => el.addEventListener("click", () => {
      if (!proOn()) { showPro(); return; }
      const st = el.dataset.st;
      claimSet(card, el.dataset.clstate, (x) => { x.state = st; if (st !== "held") delete x.until; return x; }, (w, x, nm) => (st === "paid" ? `💵 Paid: ${nm} · ${w.what}` : `🔖 Not Paid Yet: ${nm} · ${w.what}`));
    }));
    r.querySelectorAll("[data-clhold]").forEach((el) => el.addEventListener("click", () => { if (!proOn()) { showPro(); return; } s.isoClaimHold = el.dataset.clhold; card._render(); r.getElementById("cl_until")?.focus(); }));
    r.querySelectorAll("[data-isoclaimform]").forEach((el) => el.addEventListener("click", () => { s.isoClaimHold = null; card._render(); }));
    r.querySelectorAll("[data-clholdgo]").forEach((el) => el.addEventListener("click", () => {
      const d = g("cl_until"), LG = W.IsopodLogic;
      if (!(isDay(d) && (!LG.careIso || LG.careIso(d) === d))) { card._refuse("Hold Until Isn't A Real Date"); return; }
      claimSet(card, el.dataset.clholdgo, (x) => { x.state = "held"; x.until = d; return x; }, (w, x, nm) => `⏸ Held For ${nm} Until ${short(d)}: ${w.what}`);
    }));
    r.querySelectorAll("[data-clx]").forEach((el) => el.addEventListener("click", () => claimSet(card, el.dataset.clx, () => null, (w, x, nm) => `✅ Released ${nm}'s Claim On ${w.what}: Back On Ready`)));
    // 📦 Log Sale: the Sale form, filled in from the claim (the line's fullest bin, How Many, the total, the buyer; a paid
    // claim opens its Shipped row). Saving it closes the claim; the sale's Undo brings the claim back.
    r.querySelectorAll("[data-clsale]").forEach((el) => el.addEventListener("click", () => {
      if (!proOn()) { showPro(); return; }
      const cl = claimsAll().find((x) => x.id === el.dataset.clsale); if (!cl) { card._toast("⚠️ That Claim Isn't Here Any More"); return; }
      const cg = groupFor(lineGroups(card), cl.what), ln = cg ? lines(card, c).find((x) => x.line === cg.line) : null;
      const cnt = (b) => (B().countOf ? B().countOf(b).n : 0) || 0;
      const bins = (ln ? ln.bins : card._model().bins.filter((b) => !b._d.archived && lkey(lineOfBin(b)) === lkey(cl.what))).slice().sort((a, b) => saleStock(b) - saleStock(a) || cnt(b) - cnt(a)); // (a Sale Stock bin first: it is what's for sale)
      if (!bins.length) { card._refuse(`${cl.what} Has No Active Bin To Sell From`); return; }
      // (E5: a bin that holds the claim; the Sale Stock bin first only when it does, else the fullest bin of the line)
      const size = cl.size || (ln && ln.size) || 0, need = size ? cl.n * size : 0;
      const bin = (need ? bins.find((b) => cnt(b) >= need) || bins.slice().sort((a, b) => cnt(b) - cnt(a))[0] : bins[0]).summary;
      Object.assign(s, { isoTool: null, isoSellStack: null, isoSellBin: null, isoAvail: null, isoClaimLine: null, isoClaimF: null, isoClaimHold: null, open: null, modal: "sale", saleType: "Sold", saleFor: bin, saleCat: null, saleWhat: null,
        saleShip: cl.state === "paid" ? { open: true } : null,
        salePre: { for: bin, qty: size ? cl.n * size : "", price: cl.price != null ? Math.round(cl.price * cl.n * 100) / 100 : "", buyer: cl.name, say: `From ${cl.name}'s Claim: ${fmtN(cl.n)} × ${size ? `${fmtN(size)} ct` : "Starter"}${cl.state === "paid" ? " · Paid" : ""}`, claim: { key: cl.key, id: cl.id } } });
      card._render();
    }));
  }
  // the model's parsed log, as the Sales Log reads it
  const c0 = (card) => { const m = card._model(); return { parsed: m.parsed, live: m.bins.filter((b) => !b._d.archived) }; };
  // the Sales Log's extra parts (isobreed.js salesHtml)
  function salesExtraHtml(card) { return waitlistHtml(card, ""); }
  const buttonsHtml = () => `<div class="iso-btns" style="margin:4px 0 10px"><button class="k-btn sec iso-btn" id="isobuyersopen">📒 Buyer Book</button><button class="k-btn sec iso-btn" id="isoavailopen">📣 Available List</button><button class="k-btn sec iso-btn" id="isoclaimsopen">🔖 Claims And Holds${proOn() ? "" : " (Pro)"}</button></div>`;
  const css = `
.isosell-row { width: 100%; background: none; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 48px; }
.isosell-b { font-size: .8em; color: var(--w-soft); font-weight: 400; }
.isosell-chip { font: inherit; background: none; cursor: pointer; text-align: left; margin-left: 6px; }
.isosell-av { border-top: 1px solid var(--iso-line); padding: 8px 0; }
/* a line left off shows only its name: its boxes come back when it is ticked (25 bins stay one short list) */
.isosell-av.off .row3 { display: none; }
.isosell-on { display: flex; align-items: center; gap: 10px; min-height: 48px; }
.isosell-on input { width: 24px; height: 24px; flex: 0 0 auto; }
.isosell-on span { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; } .isosell-on small { color: var(--w-soft); } .isosell-on small.isosell-wait { color: var(--k-accent, #b9eaa0); }
.isosell-av .row3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.isosell-av .row3 input { width: 100%; box-sizing: border-box; min-height: 48px; }
.isosell-claim { border-top: 1px solid var(--iso-line); padding: 4px 0 8px; } .isosell-claim > .iso-row { border-top: 0; }
.isosell-cbtns { display: flex; flex-wrap: wrap; gap: 6px; } .isosell-cbtns .iso-btn { flex: 1 1 auto; min-height: 44px; }
.isosell-avh { display: flex; align-items: flex-start; gap: 6px; } .isosell-avh .isosell-on { flex: 1 1 auto; min-width: 0; }
.isosell-clbtn { min-height: 44px; flex: 0 0 auto; white-space: nowrap; }
.isosell-row3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .isosell-row3 input { width: 100%; box-sizing: border-box; }
.isosell-wrow { display: flex; align-items: center; gap: 6px; border-top: 1px solid var(--iso-line); } .isosell-wrow > .iso-row { flex: 1 1 auto; min-width: 0; border-top: 0; }
.isosell-wclaim { flex: 0 0 auto; min-height: 44px; white-space: nowrap; } .isosell-wbtns { display: flex; gap: 6px; flex: 0 0 auto; }
.isosell-pro { margin: 0 0 10px; } .isosell-pro h3 { margin: 0 0 6px; }
.isosell-pre { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: .92em; background: rgba(74,48,32,.45); border: 1px solid var(--iso-line); border-radius: 12px; padding: 10px; margin: 4px 0 10px; }
`;

  ARC.ISOSELL = { norm, book, groupsOf, groupFor, renameMove, people, waitingFor, waitOf, chipHtml, wire, offList, claimsAll, claimsOn, claimChipHtml, spareOf, readyFor, todayRows, has, html, bind, back, typed, go, lines, rowsNow, availText, availList, salesExtraHtml, buttonsHtml, saleRowHtml, keyOf, css, KEEP };
})();
