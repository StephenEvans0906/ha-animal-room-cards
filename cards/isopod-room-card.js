// Isopod Room card for Home Assistant: bins from todo.isopods, log to todo.isopod_log, settings in todo.isopod_notes.
// Data per bin is JSON in the todo item's description (care card + status fields).
(() => {
const { esc, parse, todayStr, dnum, addDays, prettyShort, fmtMoney, readNum, readDate, RoomCardBase, STYLE } = window.ARC;

const I_BINS = "todo.isopods";
const I_LOG = "todo.isopod_log";
const I_NOTES = "todo.isopod_notes";
const I_BUY_CATS = ["Isopods", "Supplies", "Food", "Substrate", "Enclosure", "Other"];
const I_SALE_CATS = ["Isopods", "Other"];
const EVENTS = ["Count Update", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Split", "Loss", "Note"];
// [quantity placeholder, note placeholder]
const FIELDS = {
  "Count Update": ["New count", "Note (optional)"],
  "Mancae Spotted": ["", "Note (optional)"],
  "Mold / Mites": ["", "What you saw / what you did"],
  "Problem Cleared": ["", "Note (optional)"],
  "Split": ["", "Split into (optional)"],
  "Loss": ["How many (optional)", "Cause, if known"],
  "Note": ["", "Note"],
};
// every event the script takes, and the boxes Edit Entry shows for each
const I_ALL_EVENTS = ["Misted & Fed", "Protein", "Calcium", "Count Update", "Sold", "Bought", "Traded", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Split", "Loss", "Note"];
const I_MONEY_EV = ["Sold", "Bought", "Traded"];
const I_EV_FIELDS = {
  "Misted & Fed": ["note"], Protein: ["note"], Calcium: ["note"], "Mancae Spotted": ["note"], "Problem Cleared": ["note"],
  "Mold / Mites": ["note"], "Count Update": ["qty", "note"], Loss: ["qty", "note"], Split: ["note"], Note: ["note"],
  Sold: ["qty", "price", "what", "cat", "buyer", "note"], Traded: ["qty", "what", "cat", "buyer", "note"], Bought: ["qty", "price", "what", "cat", "note"],
};
const I_EV_LBL = { qty: "How Many", price: "Price $", what: "What", cat: "Category", buyer: "Buyer", note: "Note" };
const I_EV_REQ = { "Count Update": ["qty"], Sold: ["price"], Bought: ["price"], Note: ["note"] };
const CARE = [
  ["temperature", "🌡️", "Temperature"],
  ["mist_schedule", "🗓️", "Misting Schedule"],
  ["moisture", "💧", "Moisture"],
  ["ventilation", "🌬️", "Ventilation"],
  ["substrate", "🪵", "Substrate"],
  ["diet", "🥕", "Diet"],
  ["protein_calcium", "🍤", "Protein & Calcium"],
  ["watch_out", "⚠️", "Watch Out"],
];
const CUTE = ["🍄", "🌿", "🌙", "🔮", "🪨", "🕯️", "🪲", "🍂", "🌱", "🪵", "🌘", "🪴"];
// A colony count as typed: "40", "~40", "About 40", "1,500", "1.5k", "20-30" (→ 25), "25 to 34"; anything else ("lots") has no
// number. → {n: whole number or null, text: what was typed when it wasn't a plain number}. script.isopod_log reads counts the
// same way (keep the two in step).
const countParse = (v) => {
  if (typeof v === "number") return isFinite(v) ? { n: Math.max(0, Math.round(v)), text: "" } : { n: null, text: "" };
  const raw = String(v == null ? "" : v).trim();
  if (!raw) return { n: null, text: "" };
  const t = raw.toLowerCase().replace(/,/g, "").replace(/^(~|≈|about\s*|approx\.?\s*|\+)/, "").replace(/\+$/, "").trim();
  let n = null;
  if (/^\d+$/.test(t)) n = +t;
  else if (/^\d+(\.\d+)?k$/.test(t)) n = Math.round(parseFloat(t) * 1000);
  else { const m = t.match(/^(\d+)\s*(?:-|–|to)\s*(\d+)$/); if (m) n = Math.round((+m[1] + +m[2]) / 2); }
  return { n, text: n != null && /^[\d,]+$/.test(raw) ? "" : raw };
};
// a bin's count: the number (count) and, when it was typed as a range or text, that text (countNote)
const binCount = (d) => {
  const c = countParse(d && d.count), note = d && d.countNote != null ? String(d.countNote).trim() : "";
  return { n: c.n, text: note || c.text };
};
// the count as the Edit Bin box shows it (what was typed, when it was a range or text)
const countBox = (d) => (d && d.countNote != null && String(d.countNote).trim() !== "" ? String(d.countNote) : d && d.count != null ? String(d.count) : "");
const fmtCount = (n) => Number(n).toLocaleString("en-US");
// "Count" as shown: "25 (20-30)", "1,500", "Not Counted (lots)", or "" when there is none
const countText = (d) => { const c = binCount(d); return c.n != null ? `${fmtCount(c.n)}${c.text && c.text !== String(c.n) ? ` (${c.text})` : ""}` : c.text ? `Not Counted (${c.text})` : ""; };
// "last_care" is YYYY-MM-DD or "Dec 10" (script.isopod_log, no year: this year, or last year when that would be in the future)
const careIso = (v) => {
  const t = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2})(?:,? (\d{4}))?$/);
  if (!m) return "";
  const mo = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[1].toLowerCase());
  if (mo < 0) return "";
  const today = todayStr(), md = `${String(mo + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const y = m[3] || (`${today.slice(0, 4)}-${md}` > today ? String(+today.slice(0, 4) - 1) : today.slice(0, 4));
  return `${y}-${md}`;
};
// "added" is YYYY-MM-DD (edit form) or "Dec 10, 2026" (script.isopod_add); returns YYYY-MM-DD or "".
const iAddedIso = (v) => {
  const t = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/);
  if (!m) return "";
  const mo = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[1].toLowerCase());
  return mo < 0 ? "" : `${m[3]}-${String(mo + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
};
const cute = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return CUTE[h % CUTE.length]; };

class IsopodRoomCard extends RoomCardBase {
  constructor() {
    super();
    this.LISTS = [I_BINS, I_LOG, I_NOTES];
    this.SETTINGS_LIST = I_NOTES;
    this.PAGE = "isopod";
    this.ACCENTS = { moss: "#7a9a5b", amber: "#c9973f", plum: "#8e5f86", rust: "#b4643c", gold: "#c8a951" };
    this.THEME = I_THEME;
  }
  getCardSize() { return 8; }

  _accentCss(a) {
    return `:host { --t-accent: ${a}; --w-gold: ${a}; } button.primary { background: ${a}; color: #161f14; border-color: ${a}; } .sect, .sect2 { color: ${a}; } .qb:active, .segb.on { background: ${a}; border-color: ${a}; color: #161f14; } .logedit { border-color: ${a}; }`;
  }

  // ---------- log editing ----------
  // only JSON entries can be edited (an old summary-only line would be replaced by a near-empty record)
  _canEditLog(l) { const d = (l && (l._d || parse(l.description))) || {}; return d.type === "event"; }
  // the event the open Edit Entry shows now (its Event box), else the saved one
  _editEvent(d) {
    const le = this._state.leEv, el = this.shadowRoot && this.shadowRoot.getElementById("le_event");
    return le && el && le.uid === this._state.editLog && el.value === le.v && I_EV_FIELDS[le.v] ? le.v : d.event;
  }
  _editFields(d) {
    const ev = this._editEvent(d || {});
    const f = [["date", "Date"], ["event", "Event", "select"], ["species", "Bin", "select"]];
    (I_EV_FIELDS[ev] || I_EV_FIELDS.Note).forEach((k) => f.push([k, I_EV_LBL[k] || k, k === "qty" || k === "price" ? "num" : k === "cat" ? "select" : ""]));
    return f;
  }
  _editOptions(k, d) {
    if (k === "event") return I_ALL_EVENTS.concat(I_ALL_EVENTS.includes(d.event) || !d.event ? [] : [d.event]).map((e) => [e, e]);
    if (k === "species") {
      const names = this._items(I_BINS).map((b) => String(b.summary || "")).filter(Boolean).sort((a, b) => a.localeCompare(b));
      if (d.species && !names.includes(d.species)) names.unshift(d.species);
      return (I_MONEY_EV.includes(this._editEvent(d)) || !d.species ? [["", "General (No Bin)"]] : []).concat(names.map((n) => [n, n]));
    }
    if (k === "cat") {
      const cats = this._editEvent(d) === "Bought" ? I_BUY_CATS : I_SALE_CATS;
      return [["", "None"]].concat(cats.concat(d.cat && !cats.includes(d.cat) ? [d.cat] : []).map((c) => [c, c]));
    }
    return [];
  }
  _editShown(k, d) { return d[k] ?? ""; }
  // Edit Entry: values an entry of that event can't lose
  _editRequired(d) { return I_EV_REQ[d.event] || []; }
  _editCheck(d, old) {
    const has = (k) => d[k] != null && String(d[k]).trim() !== "";
    if (!d.species && !I_MONEY_EV.includes(d.event)) return `⚠️ Pick A Bin For ${d.event}`;
    // a changed event must have what that event needs (a Count Update its count, a sale its price)
    const miss = (I_EV_REQ[d.event] || []).find((k) => !has(k));
    if (miss && d.event !== old.event) return `⚠️ ${I_EV_LBL[miss] || miss} Can't Be Empty For ${d.event}`;
    return "";
  }
  async _saveLogEdit() {
    const s = this._state, it = this._items(s.editLogEid).find((x) => x.uid === s.editLog);
    if (it && !this._canEditLog(it)) { this._toast("⚠️ This Old Entry Can't Be Edited. Delete It And Log It Again."); s.editLog = null; this._render(); return; }
    // the boxes an event doesn't have are dropped (a misting with a price left over from a sale)
    return super._saveLogEdit();
  }
  async _commitEdit(eid, it, old, d, summary) {
    const keep = new Set(["type", "id", "date", "sortKey", "species", "event", ...(I_EV_FIELDS[d.event] || I_EV_FIELDS.Note)]);
    Object.keys(d).forEach((k) => { if (!keep.has(k) && ["qty", "price", "what", "cat", "buyer", "note"].includes(k)) delete d[k]; });
    return super._commitEdit(eid, it, old, d, summary);
  }
  // Money's drill-down offers Edit only on entries that can be edited
  _moneyEntryHtml(x, eid, entityLabel, sales) {
    const html = super._moneyEntryHtml(x, eid, entityLabel, sales);
    return x && x.e && x.e.item && !this._canEditLog(x.e.item) ? html.replace(/<button class="primary alt" id="mentryedit"[^>]*>✏️ Edit<\/button>/, "") : html;
  }
  _summaryFor(d) {
    const monD = prettyShort(d.date) || d.date || "";
    const priceStr = d.price != null && d.price !== "" && +d.price ? ` · $${+(+d.price).toFixed(2)}` : "";
    const head = `${monD} · ${d.species || "General"} · ${d.event || ""}${d.qty ? ` ${d.qty}` : ""}${priceStr}`;
    const tail = [d.what, d.buyer ? `→ ${d.buyer}` : "", d.note].filter(Boolean);
    return [head, ...tail].join(" · ");
  }

  // ---------- guards (as on the Fish card) ----------
  // typed numbers and dates follow ARC.readNum / ARC.readDate in every form; a refusal always starts with ⚠️
  _rules() { return true; }
  _refuse(message) { this._toast(String(message).startsWith("⚠️") ? message : `⚠️ ${message}`); }
  _numKind(k) { return { qty: "count", price: "money" }[k] || "value"; }
  // Edit Entry: a Count Update's count may be a range or 1.5k, as in the Log form
  _editNum(v, k, label) {
    const ev = this.shadowRoot && this.shadowRoot.getElementById("le_event");
    if (k === "qty" && ev && ev.value === "Count Update") {
      const c = countParse(v);
      if (c.n == null) return { err: "⚠️ Count Must Be A Number, A Range Like 20-30, Or 1.5k" };
      if (c.n > 100000) return { err: "⚠️ Count Must Be 0 To 100,000" };
      return { v: c.text ? v : c.n };
    }
    return super._editNum(v, k, label);
  }
  _numLabel(k, label) { return { qty: "How Many", price: "Price" }[k] || label; }
  // selling, trading or losing more than a counted bin holds is refused (a bin that isn't counted is fine)
  _overCount(name, qty) {
    const b = name ? this._items(I_BINS).find((x) => x.summary === name) : null, c = b ? binCount(parse(b.description)) : { n: null };
    return c.n != null && qty != null && qty > c.n ? `⚠️ Only ${fmtCount(c.n)} ${name} In The Bin` : "";
  }
  // what the entry does to the bin's count, for the toast
  _countNote(name, event, qty) {
    const b = name ? this._items(I_BINS).find((x) => x.summary === name) : null; if (!b) return "";
    const c = binCount(parse(b.description));
    if (event === "Count Update") { const q = countParse(qty); return q.n != null ? ` · Count Now ${fmtCount(q.n)}` : ""; }
    if (!["Sold", "Traded", "Loss"].includes(event) || !(qty > 0)) return "";
    return c.n != null ? ` · Count Now ${fmtCount(Math.max(0, c.n - qty))}` : " · Count Not Changed (Not Counted Yet)";
  }
  // a quick button (or Log) tapped again within 1.5 s of its own save is a double tap: the toast already confirmed it.
  // sig (Log): what the form holds; a form filled in again after the save is a new entry, not a double tap.
  _once(key, fn, sig) {
    return async () => {
      const L = this._lastTap;
      if (this._tapTrusted && L && L.k === key && L.warned && Date.now() - L.warned < 500 && (!sig || L.sig === sig())) return;
      if (L && L.k === key && !L.warned && Date.now() - L.at < 1500 && (!sig || L.sig === sig())) {
        this._lastTap = { k: key, warned: Date.now(), sig: L.sig }; const U = this._lastUndo;
        if (U && U.at >= L.at - 5000) super._toastUndo(`Already Saved: ${U.m.replace(/^✅ /, "")}. Tap Again To Save Another`, U.eid, U.id, U.more);
        else this._toast("Just Saved That. Tap Again To Save Another");
        return;
      }
      if (await fn()) this._lastTap = { k: key, at: Date.now(), sig: sig ? sig() : null };
    };
  }
  _toastUndo(message, eid, id, more) { this._lastUndo = { m: message, eid, id, more, at: Date.now() }; super._toastUndo(message, eid, id, more); }
  _undo(...a) { this._lastTap = null; this._lastUndo = null; return super._undo(...a); }
  // a quick log disables the popup's buttons in place (no whole redraw before the save)
  _busyMark() {
    const ov = this.shadowRoot && this.shadowRoot.getElementById("ov");
    if (!ov || !this._state.open) return false;
    ov.querySelectorAll(".quick .qb, #logbtn").forEach((b) => { b.disabled = true; });
    return true;
  }
  // Edit Entry, Edit Bin, Add Species, Purchase, Sale and a typed Log form: a tap outside, ✕, or Back doesn't throw away
  // what was typed; a second one within 5 seconds does
  _formKey() {
    const s = this._state, r = this.shadowRoot;
    if (s.editLog) return `le:${s.editLog}`;
    if (s.modal === "add" || s.modal === "buy" || s.modal === "sale") return s.modal;
    if (s.modal) return null;
    if (s.editing) return `ed:${s.editing}`;
    if (s.open && r.getElementById("fnote")) return `bin:${s.open}`;
    return null;
  }
  _edSig() {
    const r = this.shadowRoot, m = r.querySelector(".modal"); if (!m) return "";
    if (String(this._edKey || "").startsWith("bin:")) return ["qty", "fnote"].map((id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "")).filter(Boolean).join("\u0001");
    return JSON.stringify([...m.querySelectorAll("input, textarea, select")].map((el) => (el.type === "checkbox" ? el.checked : el.value)));
  }
  _edPut() {
    const was = this._edKey;
    this._edKey = this._formKey();
    if (this._edKey !== was) { this._edClean = this._edKey ? (this._edKey.startsWith("bin:") ? "" : this._edSig()) : null; this._discardAt = 0; }
  }
  _backdropClose(how) {
    if (!this._edKey || this._edSig() === this._edClean) return true;
    if (this._tapTrusted && this._discardAt && Date.now() - this._discardAt < 500) return false; // the second half of a double tap
    if (this._discardAt && Date.now() - this._discardAt < 5000) { this._discardAt = 0; this._toast("Discarded Changes"); return true; }
    this._discardAt = Date.now();
    this._toast(how === "outside" ? "⚠️ Not Saved Yet. Tap Outside Again To Discard" : "⚠️ Not Saved Yet. Tap Again To Discard");
    return false;
  }
  _cancelOk() {
    if (this._viaBack) return this._backdropClose("x");
    if (this._edKey && this._edSig() !== this._edClean) this._toast("Discarded Changes");
    return true;
  }
  // ✕ on Edit Bin or Edit Entry goes back to the popup it was opened from
  _closeTo() {
    const s = this._state;
    if (s.editLog && ((s.open && !s.modal) || s.modal === "money")) { s.editLog = null; this._render(); return true; }
    if (s.editing && !s.modal) { s.editing = null; this._render(); return true; }
    return false;
  }
  _viewKey() { const s = this._state; return [s.open, s.modal, s.editing].map((x) => x || "").join("|"); }

  // ---------- parsed model (JSON events first, regex fallback for legacy entries) ----------
  _model() {
    const yr = todayStr().slice(0, 4);
    const bins = this._items(I_BINS).filter((b) => b && typeof b === "object").map((b) => ({ ...b, summary: String(b.summary ?? ""), _d: parse(b.description) })).sort((a, b) => a.summary.localeCompare(b.summary));
    const parsed = this._items(I_LOG).filter((l) => l && typeof l === "object").map((l, idx) => { try { return this._parseLog(l, idx, yr); } catch (e) { return { item: { ...l, _idx: idx }, kind: "legacy", date: "", sortKey: idx }; } });
    return this._modelRest(bins, parsed, yr);
  }
  _parseLog(l, idx, yr) {
      const j = parse(l.description);
      const item = { ...l, _d: j, _idx: idx };
      if (j.type === "week") return { item, kind: "week", week: String(j.week || ""), done: Array.isArray(j.done) ? j.done : [], missed: Array.isArray(j.missed) ? j.missed : [] };
      if (j.type === "event") {
        const price = j.price != null && j.price !== "" ? +String(j.price).replace("$", "") || 0 : 0;
        const buyer = (j.buyer || (j.event === "Sold" && !j.what && j.note ? String(j.note).split(" (")[0] : "") || "").trim();
        return {
          item, kind: "event",
          date: j.date || "",
          sortKey: j.sortKey || (j.date ? dnum(j.date) : idx),
          species: String(j.species || ""),
          event: String(j.event || ""),
          qty: parseInt(j.qty, 10) || 0,
          price,
          what: j.what || "",
          cat: j.cat || "",
          buyer,
          note: j.note || "",
        };
      }
      if (/^Week of\b/i.test(l.summary || "")) return { item, kind: "week-legacy" };
      const m = /^(\w{3} \d{1,2}) · (.+?) · (Sold|Bought|Traded)(?: ~?(\d+))?(?: · \$([\d.]+))?(?: · (.*))?$/.exec(l.summary || "");
      if (m) {
        const dt = new Date(`${m[1]}, ${yr} 12:00:00Z`);
        const date = isNaN(dt) ? "" : dt.toISOString().slice(0, 10);
        const note = m[6] || "";
        return {
          item, kind: "legacy-money",
          date,
          sortKey: date ? dnum(date) + idx : idx,
          species: m[2] === "General" ? "" : m[2],
          event: m[3],
          qty: +m[4] || 0,
          price: +m[5] || 0,
          what: "",
          cat: "",
          buyer: m[3] === "Sold" ? note.split(" (")[0].trim() : "",
          note,
        };
      }
      return { item, kind: "legacy", date: "", sortKey: idx };
  }
  _modelRest(bins, parsed, yr) {
    const weeks = parsed.filter((p) => p.kind === "week").sort((x, y) => (x.week < y.week ? 1 : -1));
    const moneyEvs = parsed.filter((p) => (p.kind === "event" || p.kind === "legacy-money") && ["Sold", "Traded", "Bought"].includes(p.event));
    const moneySales = moneyEvs.filter((e) => e.event === "Sold" || e.event === "Traded").map((e) => ({
      item: e.item,
      date: e.date,
      sortKey: e.sortKey,
      price: e.price,
      qty: e.qty,
      entity: e.species || "General",
      buyer: e.buyer,
      cat: e.cat || "Isopods",
      what: e.what,
      isTrade: e.event === "Traded",
    }));
    const moneySpends = moneyEvs.filter((e) => e.event === "Bought" && e.price > 0).map((e) => ({
      item: e.item,
      date: e.date,
      sortKey: e.sortKey,
      price: e.price,
      entity: e.species || "General",
      cat: e.cat || (e.species ? "Isopods" : "Other"),
      what: e.what,
    }));
    const sumYr = (arr) => arr.filter((e) => (e.date || "").startsWith(yr)).reduce((s, e) => s + (+e.price || 0), 0);
    const byCat = {};
    const catSrc = moneySales.length ? moneySales : moneySpends;
    catSrc.filter((e) => (e.date || "").startsWith(yr)).forEach((e) => { const c = e.cat || "Other"; byCat[c] = (byCat[c] || 0) + (+e.price || 0); });
    return { bins, parsed, weeks, money: { sales: moneySales, spends: moneySpends, yearIn: sumYr(moneySales), yearSpent: sumYr(moneySpends), byCat } };
  }

  _weeksHtml(b, weeks) {
    const name = b.summary;
    const recent = weeks.slice(0, 8);
    const cell = (label, ok, cur) => `<span class="wkc ${ok === true ? "y" : ok === false ? "n" : "u"}"><b>${ok === true ? "✓" : ok === false ? "✗" : cur ? "…" : "·"}</b><small>${esc(label)}</small></span>`;
    const cells = [cell("This wk", b.status === "completed" ? true : null, true)].concat(recent.map((w) => cell(prettyShort(w.week), w.done.includes(name) ? true : w.missed.includes(name) ? false : null)));
    const tended = recent.filter((w) => w.done.includes(name)).length, counted = recent.filter((w) => w.done.includes(name) || w.missed.includes(name)).length;
    return `${this._sect("Weekly Tending")}<div class="wk">${cells.join("")}</div>
      <div class="muted">${counted ? `Tended ${tended} of the last ${counted} week${counted === 1 ? "" : "s"}.` : "History fills in each Monday when the checklist resets."}</div>`;
  }

  _purchaseCfg(live) {
    return {
      cats: I_BUY_CATS,
      forLabel: "Bin",
      forItems: live.map((b) => [b.summary, b.summary]),
      showQty: true,
      whatPh: "e.g. Cork bark, sphagnum moss, starter culture",
      onSubmit: async ({ what, price, cat, forVal, qty, note, date }) => {
        const d = { event: "Bought", species: forVal || "", what, price, cat };
        if (qty != null) d.quantity = qty;
        if (note) d.note = note;
        if (date && date !== todayStr()) d.date = date;
        return this._logVia("isopod_log", d, "buy", I_LOG);
      },
    };
  }
  _saleCfg(live) {
    return {
      hasTrade: true,
      cats: I_SALE_CATS,
      forLabel: "Bin",
      forItems: live.map((b) => [b.summary, b.summary]),
      whatPh: "e.g. 10ct starter cup",
      onSubmit: async ({ isTrade, what, qty, price, buyer, cat, forVal, note, date }) => {
        const d = { event: isTrade ? "Traded" : "Sold", species: forVal || "", cat };
        if (what) d.what = what;
        if (qty != null) d.quantity = qty;
        if (price != null) d.price = price;
        if (buyer) d.buyer = buyer;
        if (note) d.note = note;
        if (date && date !== todayStr()) d.date = date;
        const over = forVal && qty ? this._overCount(forVal, qty) : ""; if (over) { this._refuse(over); return false; }
        return this._logVia("isopod_log", d, "sale", I_LOG, forVal ? this._countNote(forVal, d.event, qty) : "");
      },
    };
  }

  _editBinHtml(b) {
    const d = b._d;
    return `<div class="overlay" id="ov"><div class="modal small"><div class="mhead"><div class="mtitle">Edit ${esc(b.summary)}</div><button class="x" id="close">✕</button></div>
      <label>Count<input id="ed_count" value="${esc(countBox(d))}" placeholder="40, 20-30 Or 1.5k"></label>
      <label>Added<input id="ed_added" value="${esc(d.added ?? "")}" placeholder="YYYY-MM-DD or text"></label>
      <label>Notes<textarea id="ed_notes" rows="4">${esc(d.notes ?? "")}</textarea></label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave" ${this._state.busy === "bin" ? "disabled" : ""}>Save</button></div>
    </div></div>`;
  }
  async _saveBin(b) {
    const r = this.shadowRoot, s = this._state;
    if (s.busy === "bin") return; // a second tap while the first save runs
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    // the bin as it was when Edit opened: only what was changed in the form is saved, onto the bin as it is now, so a
    // sale or count logged meanwhile (voice, another phone) is never written back over
    const base = s.edBase && s.edBase.uid === b.uid ? parse(s.edBase.desc) : b._d;
    const cur = parse((this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description);
    const keys = ["count", "added", "notes"];
    const fields = Object.fromEntries(keys.map((k) => [k, g(`ed_${k}`)]));
    const shown = (d, k) => (k === "count" ? countBox(d) : d[k] ?? "");
    const ch = this._diff(Object.fromEntries(keys.map((k) => [k, shown(base, k)])), fields);
    if (!Object.keys(ch).length) { this._toast("No Changes"); s.editing = null; s.edBase = null; this._render(); return; }
    const moved = Object.keys(ch).filter((k) => String(shown(cur, k)) !== String(shown(base, k)));
    if (moved.length) { this._toast(`⚠️ This Bin Changed While You Were Editing (${moved.map((k) => ({ count: "Count", added: "Added", notes: "Notes" }[k])).join(", ")}). Close And Reopen Edit.`); return; }
    if (ch.added && /^\d{4}-/.test(ch.added) && !this._okDate(ch.added, { label: "Added Date" })) return;
    // a new count is logged as a Count Update (so the log explains the number); a cleared count is just removed
    let logCount = null;
    if (ch.count != null && ch.count !== "") {
      const c = countParse(ch.count);
      if (c.n != null && c.n > 100000) { this._refuse("Count Must Be 0 To 100,000"); return; }
      logCount = c.n != null && !c.text ? c.n : ch.count;
      delete ch.count;
    }
    const next = { ...cur };
    for (const [k, v] of Object.entries(ch)) {
      if (v === "") { delete next[k]; if (k === "count") delete next.countNote; }
      else next[k] = v;
    }
    s.busy = "bin";
    let msg = "";
    try {
      if (Object.keys(ch).length) await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(next) });
      if (logCount != null) {
        const was = countText(cur);
        const res = await this._script("isopod_log", { species: b.summary, event: "Count Update", quantity: logCount, note: was ? `Changed in Edit Bin (was ${was})` : "Set in Edit Bin" });
        msg = res.ok ? ` · Count Logged${this._countNote(b.summary, "Count Update", logCount)}` : ` · ⚠️ Count Not Saved: ${res.error || "unknown error"}`;
        if (!res.ok && !Object.keys(ch).length) { this._toast(`⚠️ Count Not Saved: ${res.error || "unknown error"}`); return; }
      }
      this._toast(`✅ Saved: ${b.summary}${msg}`);
      s.editing = null; s.edBase = null;
    } catch (e) {
      this._toast(`⚠️ Not Saved: ${e.message || e}`);
    } finally { s.busy = null; this._render(); }
  }

  async _archiveBin(b) {
    const s = this._state, d = b._d;
    if (!d.archived && s.confirmArch !== b.summary) {
      s.confirmArch = b.summary; this._render();
      this._armFor("arch", () => s.confirmArch === b.summary, () => { s.confirmArch = null; const x = this.shadowRoot.getElementById("archbtn"); if (x) x.textContent = "🗄️ Archive"; });
      return;
    }
    if (!d.archived && this._armFresh("arch")) return; // the second half of a double tap is not the confirm
    s.confirmArch = null;
    const nextArchived = !d.archived;
    const next = { ...d, archived: nextArchived };
    // archiving checks the bin off (so it isn't counted as due); unarchiving puts back what its last tending says
    const status = nextArchived ? "completed" : (careIso(d.last_care) >= this._weekStart() ? "completed" : "needs_action");
    try {
      await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(next), status });
      this._toast(`✅ ${nextArchived ? "Archived" : "Unarchived"} ${b.summary}`);
      s.open = null;
    } catch (e) {
      this._toast(`⚠️ Not saved: ${e.message || e}`);
    }
    this._render();
  }

  _weekStart() { const t = todayStr(); return addDays(t, -((new Date(dnum(t)).getUTCDay() + 6) % 7)); }
  _tendBin(species, toast = true) {
    const data = { species, event: "Misted & Fed" };
    return toast ? this._logVia("isopod_log", data, species, I_LOG) : this._script("isopod_log", data);
  }
  async _tendAll() {
    const s = this._state;
    if (s.tendingAll) return;
    const { bins } = this._model();
    const due = bins.filter((b) => !b._d.archived && b.status !== "completed");
    if (!due.length) {
      this._toast("Every Bin Is Already Tended");
      return;
    }
    s.tendingAll = true;
    this._render();
    let count = 0;
    try {
      for (const b of due) {
        const res = await this._tendBin(b.summary, false);
        if (!res.ok) {
          this._toast(`⚠️ Couldn't Tend ${b.summary}: ${res.error || "unknown error"}${count ? ` (${count} Tended Before It)` : ""}`);
          return false;
        }
        count++;
      }
      this._toast(`✅ Tended ${count} Bin${count === 1 ? "" : "s"}`);
      return true;
    } finally {
      s.tendingAll = false;
      this._render();
    }
  }

  async _add() {
    const r = this.shadowRoot, s = this._state;
    const species = r.getElementById("newname").value.trim();
    const count = r.getElementById("newcount").value.trim();
    const sizeRaw = r.getElementById("newsize") ? r.getElementById("newsize").value.trim() : "";
    const priceRaw = r.getElementById("newprice") ? r.getElementById("newprice").value.trim().replace(/^\$/, "") : "";
    if (s.adding) return; // a second tap while it is adding
    if (!species) { this._toast("⚠️ Type The Species Name"); return; }
    if (this._items(I_BINS).some((b) => String(b.summary || "").toLowerCase() === species.toLowerCase())) { this._toast(`⚠️ ${species} Is Already A Bin`); return; }
    const sz = readNum(sizeRaw, "count", "Starter Size"); if (sz.err) { this._toast(sz.err); return; }
    const pr = readNum(priceRaw, "money", "Starter Price"); if (pr.err) { this._toast(pr.err); return; }
    if (countParse(count).n > 100000) { this._refuse("Rough Count Must Be 0 To 100,000"); return; }
    const data = { species, count };
    if (sz.v != null) data.starterSize = sz.v;
    if (pr.v != null) data.starterPrice = pr.v;
    // the form stays open (and keeps what was typed) until Home Assistant answers; a failure leaves it there to fix
    s.adding = true; this._render();
    this._toast(`⏳ Adding ${species}…`);
    let res; try { res = await this._script("isopod_add", data); } finally { s.adding = false; }
    if (res.ok) { if (s.modal === "add") s.modal = null; this._edKey = null; }
    this._toast(res.ok ? `✅ ${res.summary}` : `⚠️ Not Added: ${res.error}`);
    this._render();
    return res.ok;
  }

  async _research(name) {
    const s = this._state;
    if (s.researching) { this._toast(`⏳ Already Researching ${s.researching}`); return false; }
    s.researching = name; this._render();
    this._toast(`⏳ Researching ${name} (about 30 seconds)…`);
    let res; try { res = await this._script("isopod_research", { species: name }); } finally { s.researching = null; }
    this._toast(res.ok ? `✅ ${res.summary}` : `⚠️ Research Failed: ${res.error}`);
    this._render();
    return res.ok;
  }

  async _logForm(b) {
    const r = this.shadowRoot, s = this._state;
    const name = b.summary;
    const event = r.getElementById("ev").value;
    const val = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const qty = val("qty"), note = val("fnote"), dt = val("fdate");
    if (event === "Count Update" && !qty) { this._refuse("Enter The New Count"); return false; }
    if (!this._okDate(dt, { required: true })) return false;
    let q = null;
    if (qty && event === "Count Update") {
      // a count may be a range or 1.5k (saved as typed, read as its number); plain text has no number to count by
      const c = countParse(qty);
      if (c.n == null) { this._refuse("Count Must Be A Number, A Range Like 20-30, Or 1.5k"); return false; }
      if (c.n > 100000) { this._refuse("Count Must Be 0 To 100,000"); return false; }
      q = c.text ? qty : c.n;
    } else if (qty) {
      const x = readNum(qty, "count", "How Many"); if (x.err) { this._toast(x.err); return false; }
      q = x.v;
      const over = event === "Loss" ? this._overCount(name, q) : ""; if (over) { this._refuse(over); return false; }
    }
    if (event === "Note" && !note) { this._refuse("Type The Note First"); return false; }
    const payload = { species: name, event };
    if (q != null) payload.quantity = q;
    if (note) payload.note = note;
    if (dt && dt !== todayStr()) payload.date = dt;
    const ok = await this._logVia("isopod_log", payload, name, I_LOG, this._countNote(name, event, q));
    if (ok) ["qty", "fnote"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; });
    return ok;
  }

  // ---------- render ----------
  _tileHtml(b, weekStart, weekEnd) {
    const d = b._d;
    const ok = b.status === "completed";
    const addedIso = iAddedIso(d.added);
    const isNew = !d.last_care && !!addedIso && addedIso >= weekStart && addedIso <= weekEnd;
    const care = d.care || {};
    const researching = !d.care;
    const flagBits = [];
    if (this._show("flags") && /twice/i.test(care.mist_schedule || "")) flagBits.push("💧 2×/week");
    const bc = binCount(d);
    if (this._show("count") && bc.n != null) flagBits.push(`About ${esc(fmtCount(bc.n))}`);
    else if (this._show("count") && bc.text) flagBits.push("Not Counted");
    if (this._show("flags") && d.mancae) flagBits.push(`👶 ${esc(d.mancae)}`);
    if (this._show("flags") && d.problem) flagBits.push(`⚠️ ${esc(String(d.problem).split(":")[0])}`);
    const flags = flagBits.join(" · ");
    const diff = researching ? "⏳ Researching care…" : care.error ? "⚠️ Research failed" : esc(care.looks || String(care.difficulty || "").split(/[;,.]/)[0]);
    return `<button class="tile ${ok ? "done" : "due"}" data-open="${esc(b.summary)}">
      <div class="temoji">${cute(b.summary)}</div>
      <div class="tname">${esc(b.summary)}</div>
      ${this._show("status") ? `<div class="tstat">${isNew ? "🌱 New" : ok ? "🌿 Tended" : "🕯️ Needs Tending"}</div>` : ""}
      ${this._show("care") ? `<div class="tsub">${diff}</div>` : ""}
      ${flags ? `<div class="tsub">${flags}</div>` : ""}
    </button>`;
  }

  _render() {
    if (!this.shadowRoot) return;
    const snap = this._snapshot();
    const s = this._state;
    const { bins, parsed, weeks, money } = this._model();
    const live = bins
      .filter((b) => !b._d.archived)
      .sort((a, b) => (a.status === "completed") - (b.status === "completed") || a.summary.localeCompare(b.summary));
    const archived = bins.filter((b) => b._d.archived);
    const done = live.filter((b) => b.status === "completed").length;
    const left = live.length - done;
    const today = todayStr();
    const weekStart = addDays(today, -((new Date(dnum(today)).getUTCDay() + 6) % 7));
    const weekEnd = addDays(weekStart, 6);

    // one bin that can't be drawn shows a small tile of its own instead of blanking the page
    const tiles = live.map((b) => { try { return this._tileHtml(b, weekStart, weekEnd); } catch (e) { return `<button class="tile due" data-open="${esc(b.summary)}"><div class="tname">${esc(b.summary)}</div><div class="tsub">⚠️ Can't Show This Bin</div></button>`; } }).join("");

    const lw = weeks[0];
    const lastWk = lw ? ` Last week: ${lw.done.length} of ${lw.done.length + lw.missed.length} tended.` : "";
    const summary = live.length === 0 ? "The Grove Is Empty For Now" : left === 0 ? `All ${live.length} Colonies Tended 🌿` : `${left} Of ${live.length} Colonies Need Tending`;

    const moneyTile = this._moneyTileHtml({ sales: money.sales, spends: money.spends });

    const buyCfg = this._purchaseCfg(live);
    const saleCfg = this._saleCfg(live);

    let modal = "";
    const b = s.open && bins.find((x) => x.summary === s.open);
    if (s.modal === "add") {
      modal = `<div class="overlay" id="ov"><div class="modal small">
        <div class="mhead"><div class="mtitle">Add a Species</div><button class="x" id="close">✕</button></div>
        <label>Species (as you label the bin)<input id="newname" placeholder="e.g. Rubber Ducky"></label>
        <label>Rough Count (optional)<input id="newcount" placeholder="e.g. 20"></label>
        <div class="row2"><label>Starter Size<input id="newsize" inputmode="decimal" placeholder="optional"></label><label>Starter Price ($)<input id="newprice" inputmode="decimal" placeholder="optional"></label></div>
        <div class="muted">Care research runs automatically and shows up on the bin in about 30 seconds.</div>
        <button class="primary wide" id="addgo" ${s.adding ? "disabled" : ""}>${s.adding ? "⏳ Adding…" : "Add"}</button></div></div>`;
    } else if (s.modal === "buy") {
      modal = this._purchaseModalHtml(buyCfg);
    } else if (s.modal === "sale") {
      modal = this._saleModalHtml(saleCfg);
    } else if (s.modal === "money") {
      modal = this._moneyModalHtml({
        logEid: I_LOG,
        entityLabel: "Species",
        sales: money.sales,
        spends: money.spends,
      });
    } else if (b && s.editing === b.summary) {
      modal = this._editBinHtml(b);
    } else if (b) { try {
      const d = b._d, care = d.care || {}, name = b.summary;
      const busy = s.busy === name;
      const hasProblem = Boolean(String(d.problem || "").trim());
      const evOpts = EVENTS.filter((e) => e !== "Problem Cleared" || hasProblem);
      const ev = evOpts.includes(s.ev) ? s.ev : evOpts[0];
      const [qp, np] = FIELDS[ev] || FIELDS["Note"];
      const alerts = [];
      if (d.problem) alerts.push(d.problem);
      if (care.error) alerts.push(care.error);
      const quickHtml = `<div class="quick two">
        <button class="qb ${b.status === "completed" ? "on" : ""}" data-q="Misted & Fed" ${busy ? "disabled" : ""}>💧 Misted + Fed</button>
        <button class="qb" data-q="Protein" ${busy ? "disabled" : ""}>🍤 Protein</button>
        <button class="qb" data-q="Calcium" ${busy ? "disabled" : ""}>🦴 Calcium</button>
        <button class="qb" id="binsold" ${busy ? "disabled" : ""}>💵 Sale</button>
      </div>`;
      const statusHtml = [
        ["Count", countText(d) || "—"],
        ["Misted + Fed", b.status === "completed" ? `✅ This week${d.last_care ? ` (${d.last_care})` : ""}` : `⏳ Not yet${d.last_care ? ` · last ${d.last_care}` : ""}`],
        ["Protein", d.protein || "—"],
        ["Calcium", d.calcium || "—"],
        ["Mancae Seen", d.mancae || "—"],
        ["Problem", d.problem || "None logged"],
        ["Added", d.added || "—"],
      ].map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("");
      let careHtml;
      if (!d.care) careHtml = `<div class="note">⏳ Researching care… this fills in by itself in about 30 seconds.</div>`;
      else if (care.error) careHtml = `<div class="note">⚠️ ${esc(care.error)}</div>`;
      else careHtml = `
        <div class="sci">${esc(care.name)}</div>
        ${care.looks ? `<div class="looks">${esc(care.looks)}</div>` : ""}
        <div class="muted">${esc(care.difficulty)}</div>
        ${CARE.map(([k, i, t]) => care[k] ? `<div class="care"><div class="ct">${i} ${t}</div><div>${esc(care[k])}</div></div>` : "").join("")}
        <div class="muted small">Confidence: ${esc(care.confidence)}<br>Sources: ${esc(Array.isArray(care.sources) ? care.sources.join(", ") : care.sources)}${d.researched ? ` · Researched ${esc(d.researched)}` : ""}</div>`;
      const blocksHtml = `${this._weeksHtml(b, weeks)}${this._sect("Care Card")}${careHtml}`;
      const logFormHtml = `<select id="ev">${evOpts.map((e) => `<option value="${esc(e)}" ${e === ev ? "selected" : ""}>${esc(e)}</option>`).join("")}</select>
        ${qp ? `<input id="qty" inputmode="numeric" placeholder="${esc(qp)}">` : ""}
        <input id="fnote" placeholder="${esc(np)}">
        <input id="fdate" type="date" value="${todayStr()}">
        <button class="primary wide" id="logbtn" ${busy ? "disabled" : ""}>Log</button>`;
      const recent = parsed
        .filter((p) => p.kind !== "week" && p.kind !== "week-legacy" && (p.kind === "event" ? p.species === name : (p.item.summary || "").includes(` · ${name} · `)))
        .sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0) || y.item._idx - x.item._idx)
        .slice(0, 12)
        .map((p) => p.item);
      const detailRows = [
        ["Added", d.added],
        ["Researched", d.researched],
        ["Starter size", d.starterSize],
        ["Starter price", d.starterPrice != null && d.starterPrice !== "" ? fmtMoney(d.starterPrice) : ""],
      ].filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("");
      const detailsHtml = `${detailRows}${d.notes ? `<div class="notes">${esc(d.notes)}</div>` : (!detailRows ? `<div class="muted small">No notes yet. ✏️ Edit to add.</div>` : "")}`;
      modal = this._itemModalHtml({
        titleHtml: `${cute(name)} ${esc(name)}`,
        subtitle: [care.name, care.difficulty].filter(Boolean).join(" · "),
        alerts,
        quickHtml,
        statusHtml,
        blocksHtml,
        logFormHtml,
        recentHtml: this._logList(I_LOG, recent, [` · ${name}`]),
        detailsTitle: "Details & Notes",
        detailsHtml,
        footerHtml: this._itemFooterHtml({
          archived: Boolean(d.archived),
          confirmKey: name,
          extraHtml: `<button class="link" id="rr" ${s.researching ? "disabled" : ""}>${s.researching === name ? "⏳ Researching…" : "🔄 Research"}</button>`,
        }),
      });
    } catch (e) {
      // one odd bin record can't take the page down: its popup says so and can still be closed
      modal = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1">${esc(b.summary)}</div><button class="x" id="close" aria-label="Close">✕</button></div><div class="note">⚠️ Can't Show This Bin</div></div></div>`;
    } }

    this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}</style><ha-card>
      ${this._headHtml({
        titleHtml: esc(this._lbl("title", "🌙 Jennie's Isopod Grove 🍄")),
        summary,
        subDef: `Mondays: mist + feed.${lastWk}`,
        extraBtn: `<button class="primary alt" id="tendall" ${s.tendingAll ? "disabled" : ""}>${esc(this._lbl("tendall", "💧 Tend All"))}</button><button class="primary alt" id="addbtn">${esc(this._lbl("add", "🌱 Species"))}</button>`,
      })}
      ${this._askHtml("Log or ask anything…")}
      ${this._sections([
        ["bins", `<div class="grid">${tiles}</div>`],
        ["money", moneyTile],
        ["archived", this._archivedHtml(archived.map((x) => ({ key: x.summary, name: x.summary })))],
      ])}
      ${this._undoHtml()}
    </ha-card>${modal}`;
    this._restore(snap);
    this._edPut();
    this._bind(b, buyCfg, saleCfg);
  }

  _bind(b, buyCfg, saleCfg) {
    const r = this.shadowRoot, s = this._state;
    this._bindCommon("isopod_assistant");
    this._bindPurchase(buyCfg);
    this._bindSale(saleCfg);
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", () => {
      Object.assign(s, { open: el.dataset.open, modal: null, ev: EVENTS[0], confirmDel: null, editing: null, confirmArch: null, editLog: null });
      this._render();
    }));
    r.getElementById("tendall")?.addEventListener("click", this._once("tendall", () => this._tendAll()));
    // Edit Entry: another event shows that event's boxes (drawn again; the boxes both have keep what was typed)
    r.getElementById("le_event")?.addEventListener("change", (e) => { s.leEv = { uid: s.editLog, v: e.target.value }; this._render(); });
    r.getElementById("addbtn")?.addEventListener("click", () => {
      Object.assign(s, { modal: "add", open: null, editing: null, editLog: null });
      this._render();
      setTimeout(() => r.getElementById("newname")?.focus(), 50);
    });
    r.getElementById("addgo")?.addEventListener("click", this._once("add", () => this._add(), () => (r.getElementById("newname") ? r.getElementById("newname").value.trim() : "")));
    if (!b) return;
    // Edit remembers the bin as it was when it opened (see _saveBin)
    r.getElementById("editbtn")?.addEventListener("click", () => { s.editing = b.summary; s.edBase = { uid: b.uid, desc: (this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description || "{}" }; this._render(); });
    r.getElementById("edcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.editing = null; s.edBase = null; this._render(); });
    r.getElementById("edsave")?.addEventListener("click", () => this._saveBin(b));
    r.getElementById("archbtn")?.addEventListener("click", () => this._archiveBin(b));
    r.getElementById("rr")?.addEventListener("click", this._once("rr", () => this._research(b.summary)));
    r.getElementById("binsold")?.addEventListener("click", () => {
      Object.assign(s, { modal: "sale", open: null, saleType: "Sold", saleFor: b.summary, saleCat: "Isopods", confirmDel: null, editing: null, editLog: null });
      this._render();
    });
    r.querySelectorAll("[data-q]").forEach((el) => el.addEventListener("click", this._once(`q:${b.summary}:${el.dataset.q}`, () => (el.dataset.q === "Misted & Fed" ? this._tendBin(b.summary, true) : this._logVia("isopod_log", { species: b.summary, event: el.dataset.q }, b.summary, I_LOG)))));
    // a new kind of entry starts clean (only the date is kept)
    r.getElementById("ev")?.addEventListener("change", (e) => { s.ev = e.target.value; this._skipIds = /^(qty|fnote)$/; this._render(); });
    const logSig = () => ["ev", "qty", "fnote", "fdate"].map((id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "")).join("\u0001");
    r.getElementById("logbtn")?.addEventListener("click", this._once(`log:${b.summary}`, () => this._logForm(b), logSig));
  }
}

/* ---- earthy / witchy theme (moss, parchment, gold) ---- */
const I_THEME = `
:host { --w-bg1: #1b241d; --w-moss: #3f5a3a; --w-leaf: #8fae6b; --w-gold: #c9a45c; --w-parch: #efe6d0; --w-ink: #e9e2cf; --w-soft: #b3ab94; --w-terra: #b8643f; --t-accent: var(--w-gold); font-family: system-ui, sans-serif; }
ha-card { background: radial-gradient(ellipse at top left, #2f4029 0%, var(--w-bg1) 55%), var(--w-bg1); color: var(--w-ink); border-radius: 18px; border: 1px solid #4b5f40; box-shadow: inset 0 0 40px rgba(0,0,0,.35); padding: 20px; }
.head { align-items: center; }
.title { font-family: "Cormorant Garamond", "Cinzel", Georgia, "Times New Roman", serif; font-size: 1.7em; font-weight: 600; color: var(--w-gold); letter-spacing: .03em; margin-bottom: 4px; }
.big { font-family: Georgia, serif; color: var(--w-parch); font-weight: 500; font-style: italic; font-size: 1.3em; }
.muted, .tsub, .kv span:first-child { color: var(--w-soft); }
.grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
.tile { background: linear-gradient(160deg, #2e3b29, #232d20); color: var(--w-ink); border: 1px solid #4b5f40; border-radius: 14px; padding: 12px 14px; box-shadow: 0 2px 8px rgba(0,0,0,.35); transition: transform .12s ease; }
.tile:active { transform: scale(.97); }
.tile.done { border: 1px solid var(--w-leaf); border-left: 4px solid var(--w-leaf); }
.tile.due { border: 1px solid #7a5a3a; border-left: 4px solid var(--w-terra); }
.temoji { font-size: 1.6em; line-height: 1; margin-bottom: 4px; filter: saturate(.85); }
.tname { font-family: Georgia, serif; color: var(--w-parch); font-weight: 600; }
button.primary { background: var(--w-moss); color: var(--w-parch); border: 1px solid var(--w-gold); border-radius: 10px; padding: 10px 16px; box-shadow: 0 2px 8px rgba(0,0,0,.35); }
button.primary.alt { background: rgba(63,90,58,.28); color: var(--w-parch); border: 1px solid #5c6e4e; box-shadow: none; }
button.primary:disabled { opacity: .6; }
.overlay { background: rgba(10,14,10,.6); backdrop-filter: blur(2px); }
.modal { background: linear-gradient(170deg, #263222, #1b241d); color: var(--w-ink); border-radius: 18px; border: 1px solid var(--w-gold); }
.mtitle { font-family: "Cormorant Garamond", Georgia, serif; color: var(--w-gold); font-weight: 600; font-size: 1.5em; }
.msub { color: var(--w-soft); font-style: italic; }
.x { color: var(--w-soft); }
.qb { background: #2e3b29; color: var(--w-parch); border: 1px solid #4b5f40; border-radius: 12px; }
.qb.on { border-color: var(--w-leaf); background: #33452b; }
.sect { font-family: Georgia, serif; color: var(--w-gold); letter-spacing: .12em; }
.sect2 { font-family: Georgia, serif; color: var(--w-gold); border-bottom: 1px solid #36452f; padding-bottom: 6px; font-weight: 600; }
.kv { border-bottom: 1px solid #36452f; }
.care { background: var(--w-parch); color: #3a3226; border-radius: 10px; padding: 10px 12px; border: 1px solid #d6c7a1; box-shadow: inset 0 0 12px rgba(120,90,40,.15); margin-top: 10px; }
.ct { font-family: Georgia, serif; color: #6b4a1f; font-weight: 600; margin-bottom: 2px; }
.sci { font-family: Georgia, serif; font-style: italic; color: var(--w-leaf); font-weight: 600; }
.looks { color: var(--w-parch); margin-top: 2px; }
.note, .notes, .answer { background: #2a3626; border: 1px solid #5a6e48; border-radius: 12px; color: var(--w-ink); }
.note { padding: 10px; }
select, input, textarea, .ask textarea { color-scheme: dark; background: #1f291c; color: var(--w-parch); border: 1px solid #4b5f40; border-radius: 10px; }
select:focus, input:focus, textarea:focus, .ask textarea:focus { outline: none; border-color: var(--w-gold); }
.logline { border-bottom: 1px solid #36452f; }
.link { color: var(--w-gold); }
.link.danger { color: #d9825b; }
.good, .pos { color: var(--w-leaf); }
.bad, .banner { color: #e2a45c; }
.banner { background: rgba(184,100,63,.22); border: 1px solid rgba(184,100,63,.45); }
.neg { color: #d9825b; }
.badge { background: #2e3b29; color: var(--w-gold); border: 1px solid #4b5f40; }
.badge.warn { background: rgba(184,100,63,.22); color: #e2a45c; }
.logedit { border-color: var(--w-gold); }
button.money, .money { background: linear-gradient(160deg, #2b3826, #202a1e); border: 1px solid #4b5f40; color: var(--w-ink); margin-top: 10px; }
.money .big { color: var(--w-parch); font-style: normal; }
.wk { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.wkc { display: flex; flex-direction: column; align-items: center; min-width: 44px; padding: 4px 2px; border-radius: 10px; border: 1px solid #4b5f40; background: #222c1f; }
.wkc b { font-size: 1.1em; }
.wkc small { font-size: .7em; color: var(--w-soft); }
.wkc.y { border-color: var(--w-leaf); color: var(--w-leaf); }
.wkc.n { border-color: var(--w-terra); color: #d9825b; }
`;

// the count rule, for tests (kept in step with script.isopod_log)
IsopodRoomCard.countParse = countParse;
if (!customElements.get("isopod-room-card")) customElements.define("isopod-room-card", IsopodRoomCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "isopod-room-card", name: "Isopod Room", description: "Jennie's isopod bins" });
})();
