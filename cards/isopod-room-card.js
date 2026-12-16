// Isopod Room card for Home Assistant: bins from todo.isopods, log to todo.isopod_log, settings in todo.isopod_notes.
// Data per bin is JSON in the todo item's description (care card + status fields).
(() => {
const { esc, parse, todayStr, dnum, addDays, prettyShort, fmtMoney, RoomCardBase, STYLE } = window.ARC;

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
  _canEditLog(l) { return Boolean(l._d && l._d.type === "event"); }
  _editFields() {
    return [
      ["date", "Date"],
      ["qty", "How many", "num"],
      ["price", "Price $", "num"],
      ["what", "What"],
      ["buyer", "Buyer"],
      ["note", "Note"],
    ];
  }
  _summaryFor(d) {
    const monD = prettyShort(d.date) || d.date || "";
    const priceStr = d.price != null && d.price !== "" && +d.price ? ` · $${+(+d.price).toFixed(2)}` : "";
    const head = `${monD} · ${d.species || "General"} · ${d.event || ""}${d.qty ? ` ${d.qty}` : ""}${priceStr}`;
    const tail = [d.what, d.buyer ? `→ ${d.buyer}` : "", d.note].filter(Boolean);
    return [head, ...tail].join(" · ");
  }

  // ---------- parsed model (JSON events first, regex fallback for legacy entries) ----------
  _model() {
    const yr = todayStr().slice(0, 4);
    const bins = this._items(I_BINS).map((b) => ({ ...b, _d: parse(b.description) })).sort((a, b) => a.summary.localeCompare(b.summary));
    const parsed = this._items(I_LOG).map((l, idx) => {
      const j = parse(l.description);
      const item = { ...l, _d: j, _idx: idx };
      if (j.type === "week") return { item, kind: "week", week: j.week, done: j.done || [], missed: j.missed || [] };
      if (j.type === "event") {
        const price = j.price != null && j.price !== "" ? +String(j.price).replace("$", "") || 0 : 0;
        const buyer = (j.buyer || (j.event === "Sold" && !j.what && j.note ? j.note.split(" (")[0] : "") || "").trim();
        return {
          item, kind: "event",
          date: j.date || "",
          sortKey: j.sortKey || (j.date ? dnum(j.date) : idx),
          species: j.species || "",
          event: j.event || "",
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
    });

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
        return this._logVia("isopod_log", d, "sale", I_LOG);
      },
    };
  }

  _editBinHtml(b) {
    const d = b._d;
    return `<div class="overlay" id="ov"><div class="modal small"><div class="mhead"><div class="mtitle">Edit ${esc(b.summary)}</div><button class="x" id="close">✕</button></div>
      <label>Count<input id="ed_count" value="${esc(d.count ?? "")}" placeholder="e.g. 40"></label>
      <label>Added<input id="ed_added" value="${esc(d.added ?? "")}" placeholder="YYYY-MM-DD or text"></label>
      <label>Notes<textarea id="ed_notes" rows="4">${esc(d.notes ?? "")}</textarea></label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave">Save</button></div>
    </div></div>`;
  }
  async _saveBin(b) {
    const r = this.shadowRoot, s = this._state;
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const d = b._d;
    const fields = { count: g("ed_count"), added: g("ed_added"), notes: g("ed_notes") };
    const ch = this._diff({ count: d.count ?? "", added: d.added ?? "", notes: d.notes ?? "" }, fields);
    if (!Object.keys(ch).length) { s.editing = null; this._render(); return; }
    const next = { ...d };
    for (const [k, v] of Object.entries(ch)) {
      if (v === "") delete next[k];
      else next[k] = v;
    }
    try {
      await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(next) });
      this._toast(`✅ Saved: ${b.summary}`);
      s.editing = null;
    } catch (e) {
      this._toast(`⚠️ Not saved: ${e.message || e}`);
    }
    this._render();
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
    const status = nextArchived ? "completed" : "needs_action";
    try {
      await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(next), status });
      this._toast(`✅ ${nextArchived ? "Archived" : "Unarchived"} ${b.summary}`);
      s.open = null;
    } catch (e) {
      this._toast(`⚠️ Not saved: ${e.message || e}`);
    }
    this._render();
  }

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
      this._toast("Every bin is already tended");
      return;
    }
    s.tendingAll = true;
    this._render();
    let count = 0;
    try {
      for (const b of due) {
        const res = await this._tendBin(b.summary, false);
        if (!res.ok) {
          this._toast(`⚠️ Couldn't tend: ${res.error || "unknown error"}`);
          return;
        }
        count++;
      }
      this._toast(`✅ Tended ${count} bin${count === 1 ? "" : "s"}`);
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
    if (!species) { this._toast("Type the species name"); return; }
    if (this._items(I_BINS).some((b) => b.summary.toLowerCase() === species.toLowerCase())) { this._toast(`${species} is already a bin`); return; }
    if (sizeRaw && !/^\d+(\.\d+)?$/.test(sizeRaw)) { this._toast("Starter Size must be a number"); return; }
    if (priceRaw && !/^\d+(\.\d+)?$/.test(priceRaw)) { this._toast("Starter Price must be a number"); return; }
    const data = { species, count };
    if (sizeRaw) data.starterSize = +sizeRaw;
    if (priceRaw) data.starterPrice = +priceRaw;
    s.modal = null; this._render();
    this._toast(`⏳ Adding ${species} and researching its care (about 30 seconds)…`);
    const res = await this._script("isopod_add", data);
    this._toast(res.ok ? `✅ ${res.summary}` : `⚠️ ${res.error}`);
  }

  async _research(name) {
    this._toast(`⏳ Researching ${name} (about 30 seconds)…`);
    const res = await this._script("isopod_research", { species: name });
    this._toast(res.ok ? `✅ ${res.summary}` : `⚠️ ${res.error}`);
  }

  async _logForm(b) {
    const r = this.shadowRoot, s = this._state;
    const name = b.summary;
    const event = r.getElementById("ev").value;
    const val = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const qty = val("qty"), note = val("fnote"), dt = val("fdate");
    if (event === "Count Update" && !qty) { this._toast("Enter the new count"); return; }
    if (qty && !/^\d+$/.test(qty)) { this._toast("Quantity must be a whole number"); return; }
    if (event === "Note" && !note) { this._toast("Type the note first"); return; }
    const payload = { species: name, event };
    if (qty) payload.quantity = +qty;
    if (note) payload.note = note;
    if (dt && dt !== todayStr()) payload.date = dt;
    if (await this._logVia("isopod_log", payload, name, I_LOG)) {
      ["qty", "fnote"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; });
    }
  }

  // ---------- render ----------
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

    const tiles = live.map((b) => {
      const d = b._d;
      const ok = b.status === "completed";
      const addedIso = iAddedIso(d.added);
      const isNew = !d.last_care && !!addedIso && addedIso >= weekStart && addedIso <= weekEnd;
      const care = d.care || {};
      const researching = !d.care;
      const flagBits = [];
      if (this._show("flags") && /twice/i.test(care.mist_schedule || "")) flagBits.push("💧 2×/week");
      if (this._show("count") && d.count) flagBits.push(`About ${esc(d.count)}`);
      if (this._show("flags") && d.mancae) flagBits.push(`👶 ${esc(d.mancae)}`);
      if (this._show("flags") && d.problem) flagBits.push(`⚠️ ${esc(d.problem.split(":")[0])}`);
      const flags = flagBits.join(" · ");
      const diff = researching ? "⏳ Researching care…" : care.error ? "⚠️ Research failed" : esc(care.looks || (care.difficulty || "").split(/[;,.]/)[0]);
      return `<button class="tile ${ok ? "done" : "due"}" data-open="${esc(b.summary)}">
        <div class="temoji">${cute(b.summary)}</div>
        <div class="tname">${esc(b.summary)}</div>
        ${this._show("status") ? `<div class="tstat">${isNew ? "🌱 New" : ok ? "🌿 Tended" : "🕯️ Needs Tending"}</div>` : ""}
        ${this._show("care") ? `<div class="tsub">${diff}</div>` : ""}
        ${flags ? `<div class="tsub">${flags}</div>` : ""}
      </button>`;
    }).join("");

    const lw = weeks[0];
    const lastWk = lw ? ` Last week: ${lw.done.length} of ${lw.done.length + lw.missed.length} tended.` : "";
    const summary = live.length === 0 ? "The Grove Is Empty For Now" : left === 0 ? `All ${live.length} Colonies Tended 🌿` : `${left} Of ${live.length} Colonies Need Tending`;

    const catLine = Object.entries(money.byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `${esc(c)} ${fmtMoney(v)}`).join(" · ");
    const moneyTile = this._moneyTileHtml({ hasSales: money.sales.length > 0, yearIn: money.yearIn, yearSpent: money.yearSpent, catLine });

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
        <button class="primary wide" id="addgo">Add</button></div></div>`;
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
    } else if (b) {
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
        ["Count", d.count ? `~${d.count}` : "—"],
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
          extraHtml: `<button class="link" id="rr">🔄 Research</button>`,
        }),
      });
    }

    this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}</style><ha-card>
      ${this._headHtml({
        titleHtml: esc(this._lbl("title", "🌙 Jennie's Isopod Grove 🍄")),
        summary,
        subDef: `Mondays: mist + feed. Tap a bin for its care notes and to log anything.${lastWk}`,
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
    r.getElementById("tendall")?.addEventListener("click", () => this._tendAll());
    r.getElementById("addbtn")?.addEventListener("click", () => {
      Object.assign(s, { modal: "add", open: null, editing: null, editLog: null });
      this._render();
      setTimeout(() => r.getElementById("newname")?.focus(), 50);
    });
    r.getElementById("addgo")?.addEventListener("click", () => this._add());
    if (!b) return;
    r.getElementById("editbtn")?.addEventListener("click", () => { s.editing = b.summary; this._render(); });
    r.getElementById("edcancel")?.addEventListener("click", () => { s.editing = null; this._render(); });
    r.getElementById("edsave")?.addEventListener("click", () => this._saveBin(b));
    r.getElementById("archbtn")?.addEventListener("click", () => this._archiveBin(b));
    r.getElementById("rr")?.addEventListener("click", () => this._research(b.summary));
    r.getElementById("binsold")?.addEventListener("click", () => {
      Object.assign(s, { modal: "sale", open: null, saleType: "Sold", saleFor: b.summary, saleCat: "Isopods", confirmDel: null, editing: null, editLog: null });
      this._render();
    });
    r.querySelectorAll("[data-q]").forEach((el) => el.addEventListener("click", () => {
      if (el.dataset.q === "Misted & Fed") this._tendBin(b.summary, true);
      else this._logVia("isopod_log", { species: b.summary, event: el.dataset.q }, b.summary, I_LOG);
    }));
    r.getElementById("ev")?.addEventListener("change", (e) => { s.ev = e.target.value; this._render(); });
    r.getElementById("logbtn")?.addEventListener("click", () => this._logForm(b));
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

if (!customElements.get("isopod-room-card")) customElements.define("isopod-room-card", IsopodRoomCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "isopod-room-card", name: "Isopod Room", description: "Jennie's isopod bins" });
})();
