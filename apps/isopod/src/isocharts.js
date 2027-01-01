// Leaflitter charts, Breeder Money, Could Split Soon and Share Colony (app only; the dashboard card never loads this file).
// - Colony Size on a colony page: a step chart of the count over time from its log (Added with a count, Count Updates,
//   arrivals, splits, sales, trades and losses), each event marked. It follows IsopodLogic's own count steps, so it says what
//   the count rules say; a Count Update dated before the bin was added is left out (it doesn't replace the bin's count).
//   In the app it takes the place of the card's small Colony Size line (the dashboard keeps that one).
// - Room Over Time (Colonies): every colony added up, and springtail cultures on their own chart.
// - Breeder Money (Money): money in vs out per species / morph (the bin name without its number or line), profit, animals
//   sold, average price; a year at a time or All Time. Only from logged sales and purchases.
// - Could Split Soon: a calm chip on a colony page when its count has at least doubled over its own last few months and is
//   big enough to split. Only from the colony's own counts, never from the guide; hidden when there are too few counts.
// - Share Colony: a Square or Story image (photo whole, never cropped), as Siphon's Share Tank does it: a display list drawn
//   to a canvas (PNG) or written out as SVG (preview and tests).
// Drawn by isolayout.js (sheets) and through the card's Colony Size block; saves nothing to the colony lists.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOCHARTS) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const xml = esc;
  const L = () => W.IsopodLogic || {};
  const I_LOG = "todo.isopod_log";
  const DAY = 864e5;
  const dnum = (s) => Date.parse(`${s}T00:00:00Z`);
  // (R8: a day the month doesn't have, "2026-02-30", is no date: never rolled on to Mar 2)
  const realDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(dnum(s)) && new Date(dnum(s)).toISOString().slice(0, 10) === s;
  const addDays = (s, n) => new Date(dnum(s) + n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const today = () => (ARC.todayStr ? ARC.todayStr() : new Date().toISOString().slice(0, 10));
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monYr = (s) => (realDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : "");
  const dayTxt = (s) => (realDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}${s.slice(0, 4) !== today().slice(0, 4) ? `, ${s.slice(0, 4)}` : ""}` : "");
  const fmtN = (n) => Math.round(n).toLocaleString("en-US");
  const about = (n) => `About ${fmtN(n)}`;
  const money = (v) => (ARC.fmtMoney ? ARC.fmtMoney(v) : `$${(+v || 0).toFixed(2)}`);
  const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${money(Math.abs(v))}`;
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const B = () => ARC.ISOBREED || null;
  const speciesOf = (name) => (B() ? B().speciesOf(name) : String(name || "").replace(/\s*#\d+$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim());
  const plural = (n, one, many) => `${fmtN(n)} ${n === 1 ? one : many || `${one}s`}`;

  // ---------- the count over time ----------
  // what each log event is on the chart
  const KIND = { Added: "count", "Count Update": "count", Sold: "sale", Traded: "sale", Loss: "loss", Split: "split", "Split In": "splitin", Arrived: "arrive", Bought: "arrive" };
  // (a split between your own colonies is a move, not an arrival: the new bin's Split In is marked Split In, and Room Over
  // Time marks the split once, as the parent's Split Out; it showed every split as an Arrival, l-beginner)
  const MARK = {
    count: { word: "Count", color: "#efe6d0" },
    arrive: { word: "Arrival", color: "#b9eaa0" },
    sale: { word: "Sale Or Rehome", color: "#e3c06a" },
    loss: { word: "Loss", color: "#e07a5f" },
    split: { word: "Split Out", color: "#8fb8de" },
    splitin: { word: "Split In", color: "#8fb8de" },
  };
  // one colony: {pts: [{date, n}] (the count after each day's entries, ending today), marks: [{date, kind, n, delta, event, qty}], cur}
  // ents: IsopodLogic.IsoLogic.ents(items, name) (oldest first); bd: the bin's own record
  function series(ents, bd, t = today()) {
    const Lg = L(), added = Lg.careIso ? Lg.careIso(bd && bd.added) : "";
    const pts = [], marks = [];
    let c = { n: null, text: "" };
    // (R6: dates read the card model's one way, careIso: an entry dated "12/20/2026" is Dec 20 here too; in date order)
    const iso = (v) => (Lg.careIso ? Lg.careIso(v) : realDate(v) ? v : "");
    const list = (ents || []).map((x, i) => ({ d: { ...(x.d || x), date: iso((x.d || x).date) }, i })).sort((a, b) => (a.d.date < b.d.date ? -1 : a.d.date > b.d.date ? 1 : a.i - b.i));
    for (const x of list) {
      const d = x.d, kind = KIND[d.event];
      if (!kind || !realDate(d.date) || d.date > t) continue;
      // the backdated rule (IsopodLogic's preAdded): a Count Update dated before the bin was added isn't this bin's count
      if (d.event === "Count Update" && added && d.date < added) continue;
      const before = c.n;
      if (d.event === "Added") { const q = Lg.countParse ? Lg.countParse(d.qty) : { n: null }; if (q.n == null) continue; c = { n: q.n, text: "" }; }
      else c = Lg.IsoLogic ? Lg.IsoLogic.step(c, d) : c;
      if (c.n == null) continue;
      if (kind !== "count" && before === c.n && before != null) { /* an entry that moved nothing (no How Many) is still marked */ }
      const last = pts[pts.length - 1];
      if (last && last.date === d.date) last.n = c.n; else pts.push({ date: d.date, n: c.n });
      const q = String(d.qty ?? "").trim() === "" ? null : Lg.qtyOf ? Lg.qtyOf(d.qty) : null; // (one quantity reader: "1,000" is 1000)
      marks.push({ date: d.date, kind, n: c.n, delta: before == null ? null : c.n - before, event: d.event, qty: q });
    }
    const bc = Lg.binCount ? Lg.binCount(bd || {}) : { n: null };
    const cur = bc.n != null ? bc.n : pts.length ? pts[pts.length - 1].n : null;
    // the line runs on to today at the count the bin has now
    if (pts.length && cur != null) { const last = pts[pts.length - 1]; if (last.date < t) pts.push({ date: t, n: cur, now: true }); else last.n = cur; }
    return { pts, marks, cur };
  }
  // the count on a day (the last point on or before it), or null before the first
  const at = (pts, date) => { let v = null; for (const p of pts) { if (p.date <= date) v = p.n; else break; } return v; };
  // several colonies added up: one point per day any of them changed (a colony counts 0 before its first number)
  function sum(list, t = today()) {
    const days = [...new Set(list.flatMap((s) => s.pts.map((p) => p.date)))].sort();
    const pts = days.map((date) => ({ date, n: list.reduce((a, s) => a + (at(s.pts, date) || 0), 0) }));
    const by = new Map();
    for (const s of list) for (const m of s.marks) {
      if (m.kind === "count") continue; // (a room-wide chart marks what came in and went out; counts are the line itself)
      if (m.kind === "splitin") continue; // (the parent's Split Out marks the move; nothing came into the room)
      const k = `${m.date}|${m.kind}`, x = by.get(k) || { date: m.date, kind: m.kind, qty: 0, n: 0, events: 0 };
      x.qty += m.qty || 0; x.events++; by.set(k, x);
    }
    const marks = [...by.values()].map((m) => ({ ...m, n: at(pts, m.date) || 0 })).sort((a, b) => a.date.localeCompare(b.date));
    return { pts, marks, cur: pts.length ? pts[pts.length - 1].n : null, t };
  }
  function binSeries(card, b, t = today()) {
    const Lg = L();
    const ents = Lg.IsoLogic ? Lg.IsoLogic.ents(card._items(I_LOG), b.summary) : [];
    return series(ents, b._d || parse(b.description), t);
  }
  function room(card, t = today()) {
    const live = card._model().bins.filter((b) => !b._d.archived);
    const iso = [], spring = [];
    for (const b of live) { const s = binSeries(card, b, t); if (!s.pts.length) continue; (b._d.kind === "springtail" ? spring : iso).push(s); }
    return { iso: iso.length ? sum(iso, t) : null, spring: spring.length ? sum(spring, t) : null, nIso: iso.length, nSpring: spring.length };
  }

  // ---------- Could Split Soon ----------
  // the colony's newest count against its own level about 3 months before it: at least doubled, and big enough to split.
  // Hidden with too little to go on: fewer than 2 counts, under a month between them, or the newest count over 3 months old.
  const SPLIT = { days: 90, minSpan: 30, stale: 90, grow: 2, minBase: 10, min: 100, minSpring: 300 };
  function splitHint(sr, t = today(), springtail = false) {
    const counts = (sr && sr.marks || []).filter((m) => m.kind === "count");
    if (counts.length < 2) return null;
    const last = counts[counts.length - 1];
    if (daysBetween(last.date, t) > SPLIT.stale) return null;
    const from = [addDays(last.date, -SPLIT.days), counts[0].date].sort().pop();
    if (daysBetween(from, last.date) < SPLIT.minSpan) return null;
    const base = at(sr.pts, from), now = sr.cur != null ? sr.cur : last.n;
    if (base == null || base < SPLIT.minBase || now < base * SPLIT.grow || now < (springtail ? SPLIT.minSpring : SPLIT.min)) return null;
    const since = sr.pts.filter((p) => p.date <= from).pop().date; // (the day that level was logged)
    return { from: since, base, now, why: `Up from about ${fmtN(base)} to about ${fmtN(now)} since ${dayTxt(since)}` };
  }

  // ---------- the chart (SVG) ----------
  function shape(kind, x, y, r) {
    const c = MARK[kind].color;
    if (kind === "arrive") return `<polygon points="${x},${y - r} ${x + r},${y + r * 0.8} ${x - r},${y + r * 0.8}" fill="${c}"/>`;
    if (kind === "loss") return `<polygon points="${x},${y + r} ${x + r},${y - r * 0.8} ${x - r},${y - r * 0.8}" fill="${c}"/>`;
    if (kind === "split" || kind === "splitin") return `<polygon points="${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}" fill="${c}"/>`;
    if (kind === "sale") return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
    return `<circle cx="${x}" cy="${y}" r="${r * 0.7}" fill="#140b06" stroke="${c}" stroke-width="2"/>`;
  }
  const markTitle = (m) => {
    const what = m.events != null
      ? `${MARK[m.kind].word}${m.qty ? `: ${fmtN(m.qty)}` : ""}${m.events > 1 ? ` (${m.events} Entries)` : ""}`
      : `${m.event === "Added" ? "Added" : m.event}${m.kind !== "count" && m.qty ? ` ${fmtN(m.qty)}` : ""}`;
    return `${dayTxt(m.date)} · ${what} · ${about(m.n)}`;
  };
  function chartHtml(sr, { title = "Colony Size", id = "isoch" } = {}) {
    if (!sr || sr.pts.length < 2) return "";
    const Wd = 340, H = 150, pl = 8, pr = 8, pt = 22, pb = 22;
    const t0 = dnum(sr.pts[0].date), t1 = Math.max(dnum(sr.pts[sr.pts.length - 1].date), t0 + DAY);
    const hi = Math.max(1, ...sr.pts.map((p) => p.n)) * 1.08;
    const X = (d) => +(pl + ((dnum(d) - t0) / (t1 - t0)) * (Wd - pl - pr)).toFixed(1), Y = (n) => +(H - pb - (n / hi) * (H - pt - pb)).toFixed(1);
    let d = `M${X(sr.pts[0].date)},${Y(sr.pts[0].n)}`;
    for (let i = 1; i < sr.pts.length; i++) d += ` H${X(sr.pts[i].date)} V${Y(sr.pts[i].n)}`;
    const area = `${d} V${H - pb} H${X(sr.pts[0].date)} Z`;
    const marks = sr.marks.map((m) => `<g data-mark="${m.kind}">${shape(m.kind, X(m.date), Y(m.n), 5)}<title>${xml(markTitle(m))}</title></g>`).join("");
    const first = sr.pts[0], last = sr.pts[sr.pts.length - 1];
    const kinds = Object.keys(MARK).filter((k) => sr.marks.some((m) => m.kind === k));
    const label = `${title}: ${about(first.n)} On ${dayTxt(first.date)}, ${about(last.n)} Now · ${sr.marks.length} ${sr.marks.length === 1 ? "Event" : "Events"} Marked`;
    const svg = `<svg class="isoch-svg" id="${id}" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${xml(label)}">
      <line x1="${pl}" y1="${H - pb}" x2="${Wd - pr}" y2="${H - pb}" stroke="#4a3423"/>
      <line x1="${pl}" y1="${Y(hi / 1.08)}" x2="${Wd - pr}" y2="${Y(hi / 1.08)}" stroke="#4a3423" stroke-dasharray="3 4"/>
      <text x="${pl}" y="${Y(hi / 1.08) - 6}" fill="#b8ac98" font-size="11">${xml(fmtN(hi / 1.08))}</text>
      <path d="${area}" fill="#b9eaa0" fill-opacity=".12"/>
      <path d="${d}" fill="none" stroke="#b9eaa0" stroke-width="2.4" stroke-linejoin="round"/>
      ${marks}
      <text x="${pl}" y="${H - 6}" fill="#b8ac98" font-size="11">${xml(dayTxt(first.date))}</text>
      <text x="${Wd - pr}" y="${H - 6}" fill="#b8ac98" font-size="11" text-anchor="end">Today</text>
    </svg>`;
    const legend = kinds.length ? `<div class="isoch-legend" aria-hidden="true">${kinds.map((k) => `<span><svg viewBox="-7 -7 14 14" width="14" height="14">${shape(k, 0, 0, 5)}</svg>${esc(MARK[k].word)}</span>`).join("")}</div>` : "";
    return `<div class="isoch">${svg}${legend}</div>`;
  }
  const changeLine = (sr) => { const a = sr.pts[0], b = sr.pts[sr.pts.length - 1]; return `${about(a.n)} → ${about(b.n)} Since ${dayTxt(a.date)}`; };

  // the colony page block (in the app, in place of the card's Colony Size line): chart, Could Split Soon, Share Colony
  function binHtml(card, b) {
    const sr = binSeries(card, b), d = b._d || {};
    const hint = d.archived ? null : splitHint(sr, today(), d.kind === "springtail");
    const share = `<button class="link small" id="isochshare">📸 Share Colony</button>`;
    const chip = hint ? `<div class="iso-chips isoch-hint"><span class="isoch-chip" role="note">🌱 Could Split Soon<small>${esc(hint.why)}</small></span></div>` : "";
    const wait = ARC.ISOSELL ? ARC.ISOSELL.chipHtml(card, b) : ""; // "⏳ 2 Waiting" (the Buyer Book's waitlist), after Could Split Soon
    if (sr.pts.length < 2) return `${card._sect("Colony Size", { right: share })}<div class="muted small">Log a Count Update now and then to see this colony grow.</div>${chip}${wait}`;
    return `${card._sect("Colony Size", { sub: esc(changeLine(sr)), right: share })}${chartHtml(sr, { id: "isochbin" })}${chip}${wait}`;
  }
  // Colonies: the Room Over Time row, once a colony has a count
  function roomRowHtml(card, c) {
    if (!c.live.some((b) => L().binCount && L().binCount(b._d).n != null)) return "";
    // (one line for a few colonies: on a 360 × 780 phone the 3-row list ended under + Log, l-casual)
    const few = c.live.length <= 5;
    return `<button class="iso-row iso-more isoch-row${few ? " few" : ""}" id="isochroom"><span aria-hidden="true">📈</span><span class="nm">Room Over Time<small>All your colonies added up, and springtail cultures</small></span><span class="chev" aria-hidden="true">›</span></button>`;
  }
  // Money: the Breeder Money row, and the Sales Log (Buyer Book, Available List) once something was sold: a seller looks for
  // them on Money, not only under Colonies ⋯ Colony Tools
  function moneyRowHtml(card, c) {
    const sold = !!(c && c.money && c.money.sales && c.money.sales.length);
    return `<div class="iso-card iso-more">${sold ? `<button class="isoch-link" data-isotool="sales"><span aria-hidden="true">🧾</span><span class="isoch-nm">Sales Log<small>Every sale with buyers, the Buyer Book and your Available List</small></span><span class="chev" aria-hidden="true">›</span></button>` : ""}<button class="isoch-link" id="isochmoney"><span aria-hidden="true">🪲</span><span class="isoch-nm">Breeder Money<small>Money in and out, profit and average price per species</small></span><span class="chev" aria-hidden="true">›</span></button></div>`;
  }

  // ---------- Breeder Money ----------
  // → {years, rows: [{key, in, out, buys, fees, refunds, profit, sold, paidQty, paidIn, avg, sales, trades}], total, sales (count)}
  // (a DOA refund is its own figure, counted on the day it was reported, as Money and the Sales Log count it)
  function breeder(m, yr = "all", bins = null) {
    const inYr = (e) => yr === "all" || String(e.date || "").startsWith(yr);
    const all = [...(m.sales || []), ...(m.spends || [])];
    const years = [...new Set(all.map((e) => String(e.date || "").slice(0, 4)).filter((y) => /^\d{4}$/.test(y)))].sort().reverse();
    // ("One line", Duet E19 #6: bins the app's line check calls one morph, "Dairy Cow Main" and "Dairy Cow Backup", are one row)
    const S = W.ARC && W.ARC.ISOSELL, gs = S && S.groupsOf ? S.groupsOf((bins || m.bins || []).filter((b) => !(b._d && b._d.mixed === true)), true) : [];
    const rowOf = new Map(); for (const g of gs) for (const b of g.bins) rowOf.set(b.summary, g.line);
    const keyOf = (e, sale) => (e.noTank ? (sale ? "General" : "Supplies And General") : rowOf.get(e.entity) || speciesOf(e.entity));
    const by = new Map();
    const row = (k) => { if (!by.has(k)) by.set(k, { key: k, in: 0, buys: 0, fees: 0, refunds: 0, postage: 0, sold: 0, paidQty: 0, paidIn: 0, sales: 0, trades: 0 }); return by.get(k); };
    for (const e of (m.sales || []).filter(inYr)) {
      const r = row(keyOf(e, true)), p = +e.price || 0, q = +e.qty || 0;
      r.in += p; r.fees += +e.fee || 0; r.postage += +e.postage || 0; // (Pro shipping: Shipping Charged is in the price)
      if (e.isTrade) { r.trades++; continue; }
      r.sales++; r.sold += q;
      if (p > 0 && q > 0) { r.paidQty += q; r.paidIn += Math.max(0, p - (+e.shipIn > 0 ? +e.shipIn : 0)); } // (Avg is per animal: not the Shipping Charged, Duet E19 #3)
    }
    for (const e of (m.spends || []).filter(inYr)) { if (e.refund) row(keyOf(e, true)).refunds += +e.price || 0; else row(keyOf(e, false)).buys += +e.price || 0; }
    const c2 = (v) => Math.round(v * 100) / 100;
    const fin = (r) => ({ ...r, fees: c2(r.fees), refunds: c2(r.refunds), postage: c2(r.postage), out: c2(r.buys + r.fees + r.refunds + r.postage), profit: c2(r.in - r.buys - r.fees - r.refunds - r.postage), avg: r.paidQty ? r.paidIn / r.paidQty : null });
    const rows = [...by.values()].map(fin).sort((a, b) => (b.in + b.buys) - (a.in + a.buys) || a.key.localeCompare(b.key));
    const total = fin(rows.reduce((t, r) => { for (const k of ["in", "buys", "fees", "refunds", "postage", "sold", "paidQty", "paidIn", "sales", "trades"]) t[k] += r[k]; return t; }, { key: "All", in: 0, buys: 0, fees: 0, refunds: 0, postage: 0, sold: 0, paidQty: 0, paidIn: 0, sales: 0, trades: 0 }));
    const anySale = (m.sales || []).some((e) => !e.isTrade);
    return { years, rows, total, anySale };
  }
  function moneyHtml(card) {
    const s = card._state, m = card._model().money || { sales: [], spends: [] };
    const bins = card._model().bins;
    let x = breeder(m, "all", bins);
    if (!x.anySale) return sheet("Breeder Money", `<div class="iso-empty"><div class="big" aria-hidden="true">🪲</div><h2>Log A Sale To See Your Breeder Money</h2><p>Once you log what you sell and buy, this shows money in and out, profit and average price for each species.</p><div class="iso-btns"><button class="iso-btn gold" id="isochsale">💵 Log A Sale</button></div></div>`);
    const yr = s.isoChYr === "all" || x.years.includes(s.isoChYr) ? s.isoChYr : x.years[0] || "all";
    if (yr !== "all") x = { ...breeder(m, yr, bins), years: x.years };
    const chips = `<div class="iso-chips" role="group" aria-label="Year">${[...x.years, "all"].map((y) => `<button data-isochyr="${y}" class="${y === yr ? "on" : ""}" aria-pressed="${y === yr}">${y === "all" ? "All Time" : y}</button>`).join("")}</div>`;
    const t = x.total;
    const stats = `<div class="iso-stats isoch-stats">
      <div><b class="pos">${esc(money(t.in))}</b><span>Money In</span></div>
      <div><b>${esc(money(t.out))}</b><span>Money Out</span></div>
      <div><b class="${t.profit >= 0 ? "pos" : "neg"}">${esc(signed(t.profit))}</b><span>Profit</span></div>
      <div><b>${fmtN(t.sold)}</b><span>Sold</span></div>
    </div>`;
    const rows = x.rows.length ? x.rows.map((r) => `<div class="isoch-mrow"><div class="isoch-mh"><b>${esc(r.key)}</b><b class="${r.profit >= 0 ? "pos" : "neg"}">${esc(signed(r.profit))}</b></div>
      <div class="isoch-mg"><span>In <b class="pos">${esc(money(r.in))}</b></span><span>Out <b>${esc(money(r.out))}</b></span><span>Sold <b>${fmtN(r.sold)}</b></span><span>Avg <b>${r.avg == null ? "—" : esc(money(r.avg))}</b></span></div>
      <small>${esc([r.sales ? plural(r.sales, "Sale") : "", r.trades ? plural(r.trades, "Trade") : "", r.fees ? `Fees ${money(r.fees)}` : "", r.refunds ? `Refunds ${money(r.refunds)}` : "", r.postage ? `Postage ${money(r.postage)}` : ""].filter(Boolean).join(" · ") || "Purchases Only")}</small></div>`).join("")
      : `<div class="muted">Nothing Logged In ${esc(yr)}</div>`;
    const note = `<div class="muted small" style="margin-top:10px">Out is purchases, sale fees, postage and DOA refunds. Avg is per animal, from paid sales with How Many. Trades and gifts aren't counted as sold.</div>`;
    return sheet("Breeder Money", `${chips}${stats}<div class="sect2">${yr === "all" ? "By Species, All Time" : `By Species In ${esc(yr)}`}</div>${rows}${note}`);
  }

  // ---------- Room Over Time ----------
  function roomHtml(card) {
    const r = room(card);
    const block = (sr, title, n, unit) => (sr && sr.pts.length >= 2 ? `<div class="sect2">${esc(title)}<span class="muted small">${esc(`${plural(n, unit, unit === "Colony" ? "Colonies" : "")} · ${changeLine(sr)}`)}</span></div>${chartHtml(sr, { title, id: `isochroom-${unit.toLowerCase()}` })}` : sr ? `<div class="sect2">${esc(title)}</div><div class="muted small">${esc(`${about(sr.cur)} Now`)}. More counts over time draw the chart.</div>` : "");
    const body = (r.iso || r.spring) ? `${block(r.iso, "All Colonies", r.nIso, "Colony")}${block(r.spring, "Springtail Cultures", r.nSpring, "Culture")}<div class="muted small" style="margin-top:10px">From each active colony's counts, arrivals, sales and losses in the log.</div>`
      : `<div class="iso-empty"><div class="big" aria-hidden="true">📈</div><h2>No Counts Yet</h2><p>Log a Count Update on a colony and the room's size over time shows here.</p></div>`;
    return sheet("Room Over Time", body);
  }

  // ---------- Share Colony: the image ----------
  const FONT = `Inter, Roboto, "Segoe UI", "Helvetica Neue", Arial, "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  const SERIF = `Georgia, "Times New Roman", serif`;
  const LAYOUTS = { square: { w: 1080, h: 1080, name: "Square", hint: "Instagram · Facebook" }, story: { w: 1080, h: 1920, name: "Story", hint: "Stories · Reels" } };
  const TH = { bg: "#140b06", bg2: "#4a3020", card: "#2e1f14", line: "#4a3423", text: "#efe6d0", muted: "#b8ac98", accent: "#b9eaa0", amber: "#e3a857" };
  const str = (x) => (x == null ? "" : String(x)).replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  // a rough text width (both outputs use it, so the SVG preview and the PNG lay out the same)
  const textW = (s, size, bold) => [...String(s)].reduce((a, ch) => a + (/[\u{1F000}-\u{1FFFF}\u2600-\u27BF]/u.test(ch) ? 1.15 : /[A-Z0-9#@MW]/.test(ch) ? 0.66 : /[il.,'|: ]/.test(ch) ? 0.3 : 0.54), 0) * size * (bold ? 1.04 : 1);
  const fit = (s, max, size, min, bold) => {
    let z = size; while (z > min && textW(s, z, bold) > max) z -= 2;
    let t = s; if (textW(t, z, bold) > max) { while (t.length > 1 && textW(`${t}…`, z, bold) > max) t = t.slice(0, -1); t = `${t.trimEnd()}…`; }
    return { s: t, size: z };
  };
  const ageText = (from, t = today(), short = false) => {
    if (!realDate(from) || from > t) return "";
    const d = daysBetween(from, t), mo = (+t.slice(0, 4) - +from.slice(0, 4)) * 12 + (+t.slice(5, 7) - +from.slice(5, 7)) - (+t.slice(8, 10) < Math.min(+from.slice(8, 10), new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate()) ? 1 : 0); // (Feb 29 → Feb 28: Stephen, Jan 1 2027)
    if (short && mo >= 1) { const y = Math.floor(mo / 12), r = mo % 12; return [y ? `${y} Yr` : "", r ? `${r} Mo` : ""].filter(Boolean).join(" "); }
    if (mo >= 12) { const y = Math.floor(mo / 12), r = mo % 12; return `${y} ${y === 1 ? "Year" : "Years"}${r ? ` ${r} ${r === 1 ? "Month" : "Months"}` : ""}`; }
    if (mo >= 1) return `${mo} ${mo === 1 ? "Month" : "Months"}`;
    const w = Math.floor(d / 7); return w >= 1 ? `${w} ${w === 1 ? "Week" : "Weeks"}` : d >= 1 ? `${d} ${d === 1 ? "Day" : "Days"}` : "New Today";
  };
  // the plain facts for one colony (the sheet builds them from the bin; tests pass their own)
  function facts(card, b) {
    const d = b._d || parse(b.description), G = ARC.ISOGUIDE, e = G && G.ready && d.guide ? G.byId(d.guide) : null, sp = e && e.of ? G.byId(e.of) : null;
    const Lg = L(), started = Lg.careIso ? Lg.careIso(d.added) : "";
    const ents = Lg.IsoLogic ? Lg.IsoLogic.ents(card._items(I_LOG), b.summary) : [];
    const mancae = ents.map((x) => x.d).filter((x) => x.event === "Mancae Spotted" && realDate(x.date)).map((x) => x.date).sort()[0] || (Lg.careIso ? Lg.careIso(d.mancae) : "");
    const species = e ? (sp ? `${sp.n} · ${e.n}` : e.n) : str(d.care && d.care.name) || "";
    const sci = e ? str(e.sci || (sp && sp.sci) || "") : "";
    const c = Lg.binCount ? Lg.binCount(d) : { n: null, text: "" };
    return { name: str(b.summary), species: species && species.toLowerCase() !== str(b.summary).toLowerCase() ? species : "", sci, count: c.n, countText: c.n == null ? str(c.text) : "", started, bred: mancae && realDate(mancae) ? mancae : "", springtail: d.kind === "springtail" };
  }
  // the display list: {w, h, layout, ops: [rect | text | image | circle]}
  function build(F, opts = {}) {
    const lay = LAYOUTS[opts.layout] ? opts.layout : "square", L0 = LAYOUTS[lay], Wd = L0.w, H = L0.h, story = lay === "story", ops = [];
    const t = opts.today || today();
    ops.push({ k: "rect", x: 0, y: 0, w: Wd, h: H, fill: { lin: [0, 0, Wd * 0.6, H], stops: [[0, TH.bg2], [0.55, "#24150c"], [1, TH.bg]] } });
    // the photo: the whole photo, letterboxed on a blurred, darkened copy of itself (only the backdrop is cropped)
    const pad = 60, px = pad, py = story ? 150 : pad, pw = Wd - 2 * pad, ph = story ? 880 : 530;
    if (F.photo) {
      ops.push({ k: "rect", x: px, y: py, w: pw, h: ph, r: 36, fill: TH.card });
      ops.push({ k: "image", src: "photo", fit: "cover", x: px, y: py, w: pw, h: ph, r: 36, blur: 28, dim: 0.45 });
      const iw = +F.photoW || 4, ih = +F.photoH || 3, k = Math.min(pw / iw, ph / ih), w = Math.round(iw * k), h = Math.round(ih * k);
      ops.push({ k: "image", src: "photo", fit: "whole", x: px + Math.round((pw - w) / 2), y: py + Math.round((ph - h) / 2), w, h, r: 0 });
    } else {
      ops.push({ k: "rect", x: px, y: py, w: pw, h: ph, r: 36, fill: { lin: [px, py, px + pw, py + ph], stops: [[0, "#3a2818"], [1, "#22160d"]] }, stroke: TH.line, salpha: 1, lw: 3 });
      ops.push({ k: "text", s: F.springtail ? "🌀" : "🪲", x: Wd / 2, y: py + ph / 2 + 70, size: 200, align: "center", color: TH.text });
    }
    // a little badge on the photo
    const badge = F.springtail ? "🌀 My Culture" : "🌿 My Colony";
    ops.push({ k: "rect", x: px + 24, y: py + 24, w: Math.round(textW(badge, 34, true) + 48), h: 64, r: 32, fill: "#140b06", alpha: 0.78 });
    ops.push({ k: "text", s: badge, x: px + 48, y: py + 68, size: 34, weight: 700, color: TH.accent });
    // name and species
    let y = py + ph + (story ? 120 : 92);
    const nm = fit(F.name || "My Colony", Wd - 2 * pad, story ? 92 : 76, 44, true);
    ops.push({ k: "text", s: nm.s, x: pad, y, size: nm.size, weight: 700, color: TH.text, font: "serif" });
    if (F.species) { y += story ? 66 : 56; const sp = fit(F.species, Wd - 2 * pad, story ? 46 : 38, 26); ops.push({ k: "text", s: sp.s, x: pad, y, size: sp.size, color: TH.accent, weight: 600 }); }
    if (F.sci) { y += story ? 52 : 44; const sc = fit(F.sci, Wd - 2 * pad, story ? 36 : 30, 22); ops.push({ k: "text", s: sc.s, x: pad, y, size: sc.size, color: TH.muted, italic: true }); }
    // the stats
    const stats = [];
    if (opts.showCount !== false && (F.count != null || F.countText)) stats.push([F.count != null ? about(F.count) : F.countText, F.springtail ? "Springtails" : "Isopods"]);
    if (str(opts.size)) stats.push([str(opts.size), "Bin Size"]);
    if (F.started) stats.push([ageText(F.started, t, !story && stats.length >= 2 && !!F.bred) || monYr(F.started), `Since ${monYr(F.started)}`]);
    if (F.bred) stats.push([monYr(F.bred), "Bred Since"]);
    const show = stats.slice(0, 4);
    if (show.length) {
      y += story ? 70 : 40;
      const cols = story ? Math.min(2, show.length) : show.length, gap = 20, bw = (Wd - 2 * pad - gap * (cols - 1)) / cols, bh = story ? 170 : 150;
      show.forEach(([v, k], i) => {
        const cx = pad + (i % cols) * (bw + gap), cy = y + Math.floor(i / cols) * (bh + gap);
        ops.push({ k: "rect", x: Math.round(cx), y: cy, w: Math.round(bw), h: bh, r: 26, fill: TH.card, alpha: 0.92, stroke: TH.line, salpha: 1, lw: 2 });
        const vs = fit(v, bw - 36, story ? 58 : cols >= 4 ? 40 : 48, 24, true);
        ops.push({ k: "text", s: vs.s, x: Math.round(cx + bw / 2), y: cy + bh / 2 + 6, size: vs.size, weight: 700, color: TH.text, align: "center" });
        const ks = fit(k, bw - 30, story ? 32 : 26, 18);
        ops.push({ k: "text", s: ks.s, x: Math.round(cx + bw / 2), y: cy + bh / 2 + (story ? 56 : 46), size: ks.size, color: TH.muted, align: "center" });
      });
    }
    // Leaflitter's mark, bottom right (bottom centre on a Story)
    const mark = "🍂 Made With Leaflitter";
    ops.push({ k: "text", s: mark, x: story ? Wd / 2 : Wd - pad, y: H - (story ? 80 : 44), size: story ? 38 : 30, weight: 700, color: TH.accent, align: story ? "center" : "right" });
    return { w: Wd, h: H, layout: lay, ops, facts: F };
  }
  function svg(list, photo) {
    const defs = [], body = []; let n = 0;
    const paint = (f) => { if (!f || typeof f === "string") return f; const id = `g${n++}`; defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f.lin[0]}" y1="${f.lin[1]}" x2="${f.lin[2]}" y2="${f.lin[3]}">${f.stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`); return `url(#${id})`; };
    for (const o of list.ops) {
      if (o.k === "rect") body.push(`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"${o.r ? ` rx="${o.r}"` : ""} fill="${paint(o.fill)}"${o.alpha != null ? ` fill-opacity="${o.alpha}"` : ""}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.lw || 1}"` : ""}/>`);
      else if (o.k === "image") {
        if (!photo) continue;
        if (o.fit === "cover") { const id = `f${n++}`, cp = `c${n++}`; defs.push(`<filter id="${id}"><feGaussianBlur stdDeviation="${o.blur}"/><feComponentTransfer><feFuncR type="linear" slope="${o.dim}"/><feFuncG type="linear" slope="${o.dim}"/><feFuncB type="linear" slope="${o.dim}"/></feComponentTransfer></filter><clipPath id="${cp}"><rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="${o.r || 0}"/></clipPath>`); body.push(`<image data-fit="cover" href="${xml(photo)}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" preserveAspectRatio="xMidYMid slice" filter="url(#${id})" clip-path="url(#${cp})"/>`); }
        else body.push(`<image data-fit="whole" href="${xml(photo)}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" preserveAspectRatio="xMidYMid meet"/>`);
      } else if (o.k === "text") body.push(`<text x="${o.x}" y="${o.y}" font-family="${xml(o.font === "serif" ? SERIF : FONT)}" font-size="${o.size}" font-weight="${o.weight || 400}"${o.italic ? ` font-style="italic"` : ""} fill="${o.color}"${o.align === "right" ? ` text-anchor="end"` : o.align === "center" ? ` text-anchor="middle"` : ""}>${xml(o.s)}</text>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${list.w}" height="${list.h}" viewBox="0 0 ${list.w} ${list.h}"><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
  }
  const grad = (c, f) => { if (!f || typeof f === "string") return f; const g = c.createLinearGradient(...f.lin); f.stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const rr = (c, x, y, w, h, r) => { c.beginPath(); if (!r) { c.rect(x, y, w, h); return; } r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  function draw(c, list, im) {
    for (const o of list.ops) {
      c.save();
      if (o.k === "rect") { c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.fillStyle = grad(c, o.fill); rr(c, o.x, o.y, o.w, o.h, o.r); c.fill(); if (o.stroke) { c.globalAlpha = 1; c.strokeStyle = o.stroke; c.lineWidth = o.lw || 1; c.stroke(); } }
      else if (o.k === "image" && im && im.width) {
        rr(c, o.x, o.y, o.w, o.h, o.r); c.clip();
        if (o.fit === "cover") {
          const g = (o.blur || 0) * 2, bw = o.w + 2 * g, bh = o.h + 2 * g, s = Math.max(bw / im.width, bh / im.height), sw = bw / s, sh = bh / s;
          if ("filter" in c) c.filter = `blur(${o.blur || 0}px) brightness(${o.dim})`; else c.globalAlpha = o.dim;
          c.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, o.x - g, o.y - g, bw, bh);
        } else c.drawImage(im, 0, 0, im.width, im.height, o.x, o.y, o.w, o.h); // the whole photo, never cropped
      } else if (o.k === "text") {
        c.font = `${o.italic ? "italic " : ""}${o.weight || 400} ${o.size}px ${o.font === "serif" ? SERIF : FONT}`; c.fillStyle = o.color; c.textAlign = o.align || "left"; c.textBaseline = "alphabetic"; c.fillText(o.s, o.x, o.y);
      }
      c.restore();
    }
  }
  // (a photo that never loads is left out after a moment, so Share can't hang)
  const loadImg = (src) => (src ? new Promise((res) => { const im = new Image(); const tm = setTimeout(() => res(null), 4000); im.onload = () => { clearTimeout(tm); res(im); }; im.onerror = () => { clearTimeout(tm); res(null); }; im.src = src; }) : Promise.resolve(null));
  // the full-size PNG: {base64, dataUrl, name}
  async function png(F, opts) {
    const im = F.photo ? await loadImg(F.photo) : null;
    const list = build(im ? { ...F, photoW: im.naturalWidth || im.width, photoH: im.naturalHeight || im.height } : { ...F, photo: null }, opts);
    const canvas = document.createElement("canvas"); canvas.width = list.w; canvas.height = list.h;
    const c = canvas.getContext && canvas.getContext("2d");
    if (!c) throw new Error("This Phone Can't Draw The Image");
    draw(c, list, im);
    const dataUrl = canvas.toDataURL("image/png");
    if (!/^data:image\/png;base64,/.test(dataUrl)) throw new Error("The Image Came Out Empty");
    const slug = str(F.name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "colony";
    return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(",") + 1), name: `leaflitter-${slug}-${list.layout}.png` };
  }
  // where the image goes: the phone's share sheet, or a download in a browser. → what to say
  async function sendPng(img, title) {
    const P = W.Capacitor && W.Capacitor.Plugins, native = !!(W.Capacitor && W.Capacitor.isNativePlatform && W.Capacitor.isNativePlatform());
    if (native && P && P.Filesystem && P.Share) {
      const w = await P.Filesystem.writeFile({ path: `share/${img.name}`, data: img.base64, directory: "CACHE", recursive: true });
      try { await P.Share.share({ title, files: [w.uri], dialogTitle: "Share Colony" }); } catch (e) { if (/cancel/i.test(String((e && e.message) || e))) return "Not Shared"; throw e; }
      return `✅ Shared ${title}`;
    }
    const a = document.createElement("a"); a.href = img.dataUrl; a.download = img.name; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove();
    return `✅ Downloaded ${img.name}`;
  }

  // ---------- Share Colony: the sheet ----------
  const LS = () => { try { return W.localStorage; } catch (e) { return null; } };
  const prefKey = (b) => `isopod/share/${(b._d && b._d.id) || b.summary}`;
  const prefs = (b) => { try { const j = JSON.parse((LS() && LS().getItem(prefKey(b))) || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const savePrefs = (b, p) => { try { LS() && LS().setItem(prefKey(b), JSON.stringify(p)); } catch (e) { /* no storage: kept while open */ } };
  const shareBin = (card) => card._model().bins.find((b) => b.summary === (card._state.isoChShare || {}).bin) || null;
  function shareOpts(card, b) { const p = { layout: "square", showCount: true, size: "", ...prefs(b), ...((card._state.isoChShare || {}).o || {}) }; return { layout: LAYOUTS[p.layout] ? p.layout : "square", showCount: p.showCount !== false, size: str(p.size).slice(0, 24) }; }
  function shareHtml(card) {
    const b = shareBin(card); if (!b) return sheet("Share Colony", `<div class="note">⚠️ That Colony Isn't Here Any More</div>`);
    const s = card._state, sh = s.isoChShare, o = shareOpts(card, b), F = { ...facts(card, b), photo: sh.photo || null, photoW: sh.photoW, photoH: sh.photoH };
    const list = build(F, o), pic = svg(list, F.photo);
    const seg = Object.entries(LAYOUTS).map(([k, l]) => `<button class="segb ${k === o.layout ? "on" : ""}" data-isochlay="${k}" aria-pressed="${k === o.layout}">${esc(l.name)}<small>${esc(l.hint)}</small></button>`).join("");
    const hasCount = F.count != null || !!F.countText;
    return sheet("Share Colony", `<div class="isoch-prev ${o.layout}"><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(pic)}" alt="${esc(`Preview: ${F.name}`)}"></div>
      ${sh.reading ? `<div class="muted small">Getting your photo…</div>` : F.photo ? "" : `<div class="muted small">No photo yet: add one on the colony page and it shows here, whole.</div>`}
      <div class="isoch-seg" role="group" aria-label="Layout">${seg}</div>
      ${hasCount ? `<label class="isoch-tog"><input type="checkbox" id="isochcount" ${o.showCount ? "checked" : ""}> Show Count</label>` : ""}
      <label class="isoch-size">Bin Size<input id="isochsize" type="text" maxlength="24" value="${esc(o.size)}" placeholder="Like 32 qt Or 10 gal" autocomplete="off"></label>
      <div class="iso-btns"><button class="iso-btn gold" id="isochgo" ${sh.busy ? "disabled" : ""}>📤 Share Image</button></div>`, "isochsh");
  }
  async function shareGo(card) {
    const s = card._state, b = shareBin(card);
    if (!b || !s.isoChShare || s.isoChShare.busy) return;
    const o = shareOpts(card, b), sh = s.isoChShare;
    sh.busy = true; card._render();
    let msg;
    try { const img = await png({ ...facts(card, b), photo: sh.photo || null }, o); msg = await sendPng(img, b.summary); }
    catch (e) { msg = `⚠️ Couldn't Share The Image: ${(e && e.message) || e}`; }
    sh.busy = false;
    if (s.isoChShare === sh) card._render();
    card._toast(msg);
  }
  async function readPhoto(card, b) {
    const s = card._state, sh = s.isoChShare, P = ARC.photos, key = card._binKey ? card._binKey(b) : "";
    if (!P || !P.available || !P.available() || !key) return;
    sh.reading = true;
    try {
      const list = await P.list(key), cov = P.cover ? P.cover(list) : list && list[0], data = cov && cov.data; // the colony's cover (Set As Cover's pick, else its newest photo)
      if (data && s.isoChShare === sh) { const im = await loadImg(data); sh.photo = data; if (im) { sh.photoW = im.naturalWidth || im.width; sh.photoH = im.naturalHeight || im.height; } }
    } catch (e) { /* drawn without it */ }
    sh.reading = false;
    if (s.isoChShare === sh) card._render();
  }

  // ---------- sheets and wiring (isolayout.js draws sheetHtml and calls bind / close) ----------
  const sheet = (title, body, id = "isoch") => `<div class="overlay iso-sheet" id="isochov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="${id}t"><div class="mhead"><div class="mtitle" id="${id}t" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><button class="x" id="isochx" aria-label="Close">✕</button></div>${body}</div></div>`;
  const css = `
.isoch { margin: 4px 0 6px; }
.isoch-svg { display: block; width: 100%; height: auto; max-height: 220px; }
.isoch-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: .82em; color: var(--w-soft); margin-top: 2px; }
.isoch-legend span { display: inline-flex; align-items: center; gap: 5px; }
.isoch-hint { margin: 8px 0 4px; }
.isoch-chip { display: inline-flex; flex-direction: column; gap: 1px; border: 1px solid var(--w-leaf); border-radius: 14px; padding: 8px 12px; color: var(--w-leaf); font-weight: 700; min-height: 48px; box-sizing: border-box; justify-content: center; max-width: 100%; }
.isoch-chip small { color: var(--w-soft); font-weight: 400; font-size: .86em; overflow-wrap: anywhere; }
.isoch-row { display: flex; align-items: center; gap: 10px; min-height: 48px; } .isoch-row.few { padding-top: 4px; padding-bottom: 4px; } .isoch-row.few small { display: none; }
.isoch-row { width: 100%; background: none; border: 0; border-top: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; margin: 0 0 10px; padding: 8px 12px; border-radius: 14px; background: linear-gradient(160deg, var(--iso-card), var(--iso-card2)); border: 1px solid var(--iso-line); }
.isoch-link { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 8px 0; background: none; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.isoch-link + .isoch-link { border-top: 1px solid var(--iso-line); }
.isoch-nm { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; } .isoch-nm small { display: block; color: var(--w-soft); font-size: .88em; }
.isoch-stats b.pos, .isoch-mrow .pos { color: var(--w-leaf); } .isoch-stats b.neg, .isoch-mrow .neg { color: #e07a5f; }
.isoch-mrow { border-top: 1px solid var(--iso-line); padding: 10px 0; }
.isoch-mrow:first-of-type { border-top: 0; }
.isoch-mh { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.isoch-mg { display: flex; flex-wrap: wrap; gap: 2px 16px; color: var(--w-soft); font-size: .92em; margin-top: 2px; }
.isoch-mg b { color: var(--w-parch); }
.isoch-mrow small { display: block; color: var(--w-soft); font-size: .84em; }
.isoch-prev { display: flex; justify-content: center; margin: 4px 0 10px; }
.isoch-prev img { width: 100%; max-width: 360px; height: auto; border-radius: 12px; border: 1px solid var(--iso-line); }
.isoch-prev.story img { max-width: 220px; }
.isoch-seg { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
.isoch-seg .segb { flex: 1 1 120px; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 12px; border: 1px solid var(--iso-line); background: rgba(74,48,32,.55); color: var(--w-parch); font: inherit; font-weight: 700; padding: 4px 10px; }
.isoch-seg .segb small { font-weight: 400; color: var(--w-soft); font-size: .8em; }
.isoch-seg .segb.on { border-color: var(--w-leaf); color: var(--w-leaf); }
.isoch-tog { display: flex; align-items: center; gap: 10px; min-height: 48px; }
.isoch-tog input { width: 24px; height: 24px; }
.isoch-size { display: block; margin: 4px 0 8px; }
.isoch-size input { display: block; width: 100%; box-sizing: border-box; min-height: 48px; margin-top: 4px; }
`;
  function sheetHtml(card) {
    const t = card._state.isoChart;
    try {
      if (t === "money") return moneyHtml(card);
      if (t === "room") return roomHtml(card);
      if (t === "share") return shareHtml(card);
    } catch (e) { return sheet("Charts", `<div class="note">⚠️ Can't Show This: ${esc((e && e.message) || e)}</div>`); }
    return "";
  }
  function open(card, what, extra = {}) {
    const s = card._state;
    Object.assign(s, { isoChart: what, isoChFrom: null, isoSheet: false, isoTool: null, modal: null, editing: null, editLog: null, confirmDel: null }, extra);
    card._render();
    setTimeout(() => { const el = card.shadowRoot.querySelector("#isochov .mtitle"); if (el) el.focus(); }, 30);
  }
  // closing a sheet: back to the colony page it was opened from (Share Colony), else to the page under it
  function close(card) {
    const s = card._state, from = s.isoChFrom;
    s.isoChart = null; s.isoChShare = null; s.isoChFrom = null;
    if (from) s.open = from;
    card._render();
  }
  function bind(card) {
    const r = card.shadowRoot, s = card._state;
    r.getElementById("isochroom")?.addEventListener("click", () => open(card, "room"));
    r.getElementById("isochmoney")?.addEventListener("click", () => open(card, "money"));
    r.getElementById("isochshare")?.addEventListener("click", () => {
      const b = card._model().bins.find((x) => x.summary === s.open); if (!b) return;
      open(card, "share", { isoChFrom: b.summary, open: null, isoChShare: { bin: b.summary, o: {}, photo: null } });
      readPhoto(card, b);
    });
    if (!s.isoChart) return;
    r.getElementById("isochx")?.addEventListener("click", () => close(card));
    r.getElementById("isochov")?.addEventListener("click", (e) => { if (e.target.id === "isochov") close(card); });
    r.querySelectorAll("[data-isochyr]").forEach((el) => el.addEventListener("click", () => { s.isoChYr = el.dataset.isochyr; card._render(); }));
    r.getElementById("isochsale")?.addEventListener("click", () => { Object.assign(s, { isoChart: null, modal: "sale", saleType: "Sold", saleFor: card._soleFor(), saleCat: null, saleWhat: null }); card._render(); });
    const b = s.isoChart === "share" ? shareBin(card) : null;
    if (b) {
      const set = (k, v) => { s.isoChShare.o = { ...shareOpts(card, b), [k]: v }; savePrefs(b, s.isoChShare.o); };
      r.querySelectorAll("[data-isochlay]").forEach((el) => el.addEventListener("click", () => { set("layout", el.dataset.isochlay); card._render(); }));
      r.getElementById("isochcount")?.addEventListener("change", (e) => { set("showCount", !!e.target.checked); card._render(); card._toast(e.target.checked ? "Count Shown On The Image" : "Count Hidden On The Image"); });
      // (the size box redraws the preview when it's left, so typing keeps its focus)
      r.getElementById("isochsize")?.addEventListener("change", (e) => { set("size", str(e.target.value).slice(0, 24)); card._render(); });
      // (kept as it's typed, so Back or ✕ before leaving the box keeps it too: Duet E13 #4)
      r.getElementById("isochsize")?.addEventListener("input", (e) => set("size", str(e.target.value).slice(0, 24)));
      r.getElementById("isochgo")?.addEventListener("click", () => { const el = r.getElementById("isochsize"); if (el && str(el.value) !== shareOpts(card, b).size) set("size", str(el.value).slice(0, 24)); shareGo(card); });
    }
  }

  ARC.ISOCHARTS = { css, ageText, series, sum, at, room, binSeries, splitHint, SPLIT, chartHtml, binHtml, roomRowHtml, moneyRowHtml, breeder, facts, build, svg, draw, png, sendPng, ageText, LAYOUTS, sheetHtml, bind, open, close, MARK };

  // the colony page: in the app, Colony Size is this chart (with Could Split Soon and Share Colony); the dashboard keeps its own
  const patch = () => {
    const C = W.customElements && W.customElements.get && W.customElements.get("isopod-room-card");
    if (!C || C.prototype._isoChPatched) return !!C;
    const orig = C.prototype._growthHtml;
    C.prototype._growthHtml = function (b) {
      if (this._config && this._config.layout === "app") { try { return binHtml(this, b); } catch (e) { return orig ? orig.call(this, b) : ""; } }
      return orig ? orig.call(this, b) : "";
    };
    C.prototype._isoChPatched = true;
    return true;
  };
  if (!patch() && W.customElements && W.customElements.whenDefined) W.customElements.whenDefined("isopod-room-card").then(patch);
})();
