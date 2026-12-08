// Morning Brief card for Home Assistant: dashboard of tiles backed by
// todo.morning_brief ("Brief" + "Weekly") and todo.brief_replies,
// sending replies via script.brief_reply. Matches HA's default theme.
(() => {
const DEFAULT_BRIEF = "todo.morning_brief";
const DEFAULT_REPLIES = "todo.brief_replies";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EIGHT_DAYS_MS = 8 * 24 * 60 * 60 * 1000;
const MINOR_WORDS = new Set(["a", "an", "and", "as", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"]);
const MAX_COLLAPSED_LINES = 5;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" && !Array.isArray(j) ? j : {}; } catch (e) { return {}; } };

const toTitleCase = (str) => {
  const s = String(str || "").trim();
  if (!s) return "";
  const words = s.split(/\s+/);
  return words.map((w, i) => {
    if (i > 0 && i < words.length - 1 && MINOR_WORDS.has(w.toLowerCase())) return w.toLowerCase();
    if (/^[A-Z0-9]{2,}$/.test(w)) return w;
    if (/^[a-z]/.test(w)) return w[0].toUpperCase() + w.slice(1);
    return w;
  }).join(" ");
};

const parseDate = (s) => {
  if (!s || typeof s !== "string") return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const fmtTime = (d) => {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ap = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
};

const fmtDayTime = (d) => `${DAYS[d.getDay()]} ${fmtTime(d)}`;
const fmtDayMonthDate = (d) => `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`;
const fmtFullBannerDate = (d) => `${FULL_DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
const sameLocalDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const lastFiveAm = (now = new Date()) => {
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 5, 0, 0, 0);
  if (now.getTime() < cutoff.getTime()) cutoff.setDate(cutoff.getDate() - 1);
  return cutoff;
};

const normKey = (s) => String((s && (s.key || s.title)) || "").trim().toLowerCase();

const tapPriority = (s) => {
  const vals = [s && s.key, s && s.title].map((v) => String(v || "").trim().toLowerCase());
  for (const v of vals) { if (v === "ask" || v === "ask me" || v === "ask_me") return 0; }
  for (const v of vals) { if (v === "due") return 1; }
  for (const v of vals) { if (v === "stale") return 2; }
  for (const v of vals) { if (v === "suggestion" || v === "suggestions") return 3; }
  return -1;
};

const isHandlingSec = (s) => {
  const k = normKey(s);
  return k === "handling" || k === "no handling" || k === "no_handling";
};

const shortText = (text) => {
  const s = String(text || "");
  const seps = [" — ", " – ", " · ", " ("];
  let cut = s.length;
  for (const sep of seps) {
    const idx = s.indexOf(sep);
    if (idx !== -1 && idx < cut) cut = idx;
  }
  let out = s.slice(0, cut).trim();
  if (out.length > 50) out = out.slice(0, 49).trimEnd() + "…";
  return out;
};

const isLineDone = (line) => {
  if (!line) return false;
  if (line.done === true) return true;
  return typeof line.done === "string" && line.done.trim().length > 0;
};

const doneChipText = (line) => {
  if (line.done === true) return "✓ Done";
  const s = String(line.done || "").trim();
  if (/^✓\s/.test(s)) return s;
  if (s.startsWith("✓")) return `✓ ${s.slice(1).trim()}`;
  return `✓ ${s}`;
};

const cleanLines = (s) =>
  s && Array.isArray(s.lines)
    ? s.lines.filter((l) => l && typeof l === "object" && typeof l.text === "string" && l.text.length > 0)
    : [];

const cleanStats = (s) => {
  if (!s || !Array.isArray(s.stats)) return [];
  const out = [];
  for (const st of s.stats) {
    if (!st || typeof st !== "object") continue;
    const label = typeof st.label === "string" ? st.label.trim() : "";
    const value = st.value !== undefined && st.value !== null ? String(st.value).trim() : "";
    if (!label && !value) continue;
    out.push({ label, value });
    if (out.length >= 3) break;
  }
  return out;
};

const cleanActions = (line) =>
  Array.isArray(line.actions)
    ? line.actions.filter((a) => a && typeof a === "object" && typeof a.kind === "string" && typeof a.label === "string")
    : [];

const weatherIconFor = (text) => {
  const t = String(text || "");
  if (/storm|thunder/i.test(t)) return "mdi:weather-lightning";
  if (/rain|shower/i.test(t)) return "mdi:weather-rainy";
  if (/partly/i.test(t)) return "mdi:weather-partly-cloudy";
  if (/sunny|clear/i.test(t)) return "mdi:weather-sunny";
  if (/cloud/i.test(t)) return "mdi:weather-cloudy";
  if (/wind/i.test(t)) return "mdi:weather-windy";
  return "mdi:weather-partly-cloudy";
};

const extractWeatherInfo = (sec) => {
  if (!sec) return null;
  const lines = cleanLines(sec);
  const stats = cleanStats(sec);
  if (!lines.length && !stats.length) return null;

  const firstText = lines.length ? lines[0].text : "";
  const combined = [firstText, ...stats.map((st) => `${st.label} ${st.value}`)].join(" ");
  const icon = weatherIconFor(combined);

  let high = "";
  let low = "";
  for (const st of stats) {
    if (!high && /high/i.test(st.label)) high = st.value;
    else if (!low && /low/i.test(st.label)) low = st.value;
  }

  const tempVal = "(-?\\d+(?:\\.\\d+)?\\s*°?\\s*[FC]?(?:\\s*\\([^)]*\\))?)";
  if (!high && firstText) {
    const m = new RegExp(`\\bhigh[:\\s]+${tempVal}`, "i").exec(firstText);
    if (m) high = m[1].trim();
  }
  if (!low && firstText) {
    const m = new RegExp(`\\blow[:\\s]+${tempVal}`, "i").exec(firstText);
    if (m) low = m[1].trim();
  }

  return { icon, high, low, firstText };
};

const LEAD_TIME_RE = /^((?:\d{1,2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?\s*[–—-]\s*(?:\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?))|(?:\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?))(?:\s*[—–·:-]\s*|\s+)(.+)$/i;

const parseTimelineLine = (line) => {
  if (typeof line.time === "string" && line.time.trim()) {
    return { time: line.time.trim(), bodyText: line.text };
  }
  const m = LEAD_TIME_RE.exec(line.text);
  if (m) {
    return { time: m[1].trim(), bodyText: m[2].trim() };
  }
  return { time: "", bodyText: line.text };
};

const parseLeaveChip = (text) => {
  const m = /\bleave\s+by\s+(\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?)/i.exec(String(text || ""));
  if (m) return `Leave by ${m[1].trim()}`;
  return String(text || "").trim();
};

const PKG_STATUS_MAP = {
  out_for_delivery: { key: "out_for_delivery", label: "Out for Delivery", cls: "pkg-primary" },
  in_transit: { key: "in_transit", label: "In Transit", cls: "pkg-secondary" },
  awaiting_tracking: { key: "awaiting_tracking", label: "Awaiting Tracking", cls: "pkg-secondary" },
  delivered: { key: "delivered", label: "Delivered", cls: "pkg-success" },
};

const resolvePkgStatus = (line) => {
  if (typeof line.status === "string" && line.status.trim()) {
    const k = line.status.trim().toLowerCase();
    if (PKG_STATUS_MAP[k]) return PKG_STATUS_MAP[k];
  }
  const t = String(line.text || "");
  if (/\bout\s+for\s+delivery\b/i.test(t)) return PKG_STATUS_MAP.out_for_delivery;
  if (/\bdelivered\b/i.test(t)) return PKG_STATUS_MAP.delivered;
  if (/\bin\s+transit\b/i.test(t)) return PKG_STATUS_MAP.in_transit;
  if (/\b(?:awaiting\s+tracking|awaiting\s+pickup|shipped)\b/i.test(t)) return PKG_STATUS_MAP.awaiting_tracking;
  return null;
};

const resolvePkgBadges = (line) => {
  if (typeof line.badge === "string" && line.badge.trim()) {
    const b = line.badge.trim().toLowerCase();
    if (b === "live") return [{ key: "live", label: "Live" }];
    if (b === "frozen") return [{ key: "frozen", label: "Frozen" }];
  }
  const t = String(line.text || "");
  const out = [];
  if (/\blive\b/i.test(t)) out.push({ key: "live", label: "Live" });
  if (/\bfrozen\b/i.test(t)) out.push({ key: "frozen", label: "Frozen" });
  return out;
};

const splitOutsideParens = (text) => {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of String(text || "")) {
    if (ch === "(") { depth++; cur += ch; }
    else if (ch === ")") { depth = Math.max(0, depth - 1); cur += ch; }
    else if (ch === "," && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
};

const timeToMinutes = (str) => {
  const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?/i.exec(str);
  if (!m) return Infinity;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = m[3].toLowerCase();
  if (h === 12) h = ap === "a" ? 0 : 12;
  else if (ap === "p") h += 12;
  return h * 60 + min;
};

const deriveAnimalStats = (handlingSec, animalsSec, enclosuresSec) => {
  const explicit = [
    ...cleanStats(handlingSec),
    ...cleanStats(animalsSec),
    ...cleanStats(enclosuresSec),
  ].slice(0, 3);
  if (explicit.length) return explicit;

  const derived = [];
  const hLines = cleanLines(handlingSec);
  if (hLines.length) {
    let count = 0;
    let earliestMin = Infinity;
    let earliestLabel = "";
    for (const l of hLines) {
      const stripped = l.text.replace(/^(?:no\s+handling|skip)\s*:\s*/i, "").trim();
      if (!/^(?:none|no\s+one|nobody|all\s+clear|nothing)\b/i.test(stripped)) {
        count += splitOutsideParens(stripped).length;
      }
      const re = /\b(\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?)(?![a-z])/gi;
      let m;
      while ((m = re.exec(l.text)) !== null) {
        const mins = timeToMinutes(m[1]);
        if (mins < earliestMin) {
          earliestMin = mins;
          earliestLabel = m[1].trim().replace(/\s+/g, " ");
        }
      }
    }
    derived.push({ label: "No Handling", value: String(count) });
    if (earliestLabel) derived.push({ label: "Next OK", value: earliestLabel });
  }

  const eLines = cleanLines(enclosuresSec);
  if (eLines.length) {
    const off = eLines.filter((l) => l.flag === "warn" || l.flag === "urgent").length;
    derived.push({ label: "Off Target", value: String(off) });
  }

  return derived.slice(0, 3);
};

const deriveHomeStats = (truckSec, otherSecs) => {
  const stats = cleanStats(truckSec);
  if (!stats.length && truckSec) {
    const text = cleanLines(truckSec).map((l) => l.text).join(" ");
    const bat = /\b(\d{1,3}%)/.exec(text);
    if (bat) stats.push({ label: "Battery", value: bat[1] });
    const rng = /\b(\d+(?:\.\d+)?)\s*mi\b/i.exec(text);
    if (rng) {
      const mi = Number(rng[1]);
      const km = Math.round(mi * 1.60934);
      stats.push({ label: "Range", value: `${rng[1]} mi (${km} km)` });
    }
  }
  for (const s of otherSecs) {
    if (stats.length >= 3) break;
    for (const st of cleanStats(s)) {
      if (stats.length >= 3) break;
      stats.push(st);
    }
  }
  return stats.slice(0, 3);
};

const edgeClassForLines = (lines) => {
  let hasWarn = false;
  for (const l of lines) {
    if (!l) continue;
    if (l.flag === "urgent") return "edge-urgent";
    if (l.flag === "warn") hasWarn = true;
  }
  return hasWarn ? "edge-warn" : "edge-accent";
};

const parseBrief = (item) => {
  if (!item || typeof item.description !== "string" || !item.description.trim()) return null;
  try {
    const j = JSON.parse(item.description);
    if (!j || typeof j !== "object" || Array.isArray(j)) return null;
    if (j.v == null && !("written" in j) && !Array.isArray(j.sections) && typeof j.shape !== "string") return null;
    return {
      v: j.v,
      written: typeof j.written === "string" ? j.written : null,
      updated: typeof j.updated === "string" ? j.updated : null,
      shape: typeof j.shape === "string" ? j.shape : "",
      categories: Array.isArray(j.categories) ? j.categories.filter((c) => typeof c === "string" && c.trim()) : [],
      sections: Array.isArray(j.sections) ? j.sections.filter((s) => s && typeof s === "object") : [],
    };
  } catch (e) {
    return null;
  }
};

class MorningBriefCard extends HTMLElement {
  setConfig(config) {
    const prevBrief = this._briefEntity();
    const prevReplies = this._repliesEntity();
    this._config = config || {};
    if (this._subs && (prevBrief !== this._briefEntity() || prevReplies !== this._repliesEntity())) {
      this._unsubscribe();
      this._subscribe();
    }
  }

  getCardSize() { return 6; }
  getGridOptions() { return { columns: "full" }; }

  _briefEntity() { return (this._config && this._config.brief_entity) || DEFAULT_BRIEF; }
  _repliesEntity() { return (this._config && this._config.replies_entity) || DEFAULT_REPLIES; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._init();
  }

  connectedCallback() { if (this._hass && !this._subs) this._subscribe(); }
  disconnectedCallback() {
    this._unsubscribe();
    if (this._highlightTimer) {
      clearTimeout(this._highlightTimer);
      this._highlightTimer = null;
    }
  }

  _init() {
    this._briefItems = [];
    this._replyItems = [];
    this._queued = new Set();
    this._busy = {};
    this._recatOpen = null;
    this._noteBusy = false;
    this._noteDraft = "";
    this._weeklyExpanded = null;
    this._purchasesExpanded = false;
    this._expandedTiles = new Set();
    this._highlightKey = null;
    this._highlightTimer = null;
    this.attachShadow({ mode: "open" });
    this._subscribe();
    this._render();
  }

  _subscribe() {
    if (!this._hass || !this._hass.connection || this._subs) return;
    const c = this._hass.connection;
    this._subs = [
      c.subscribeMessage((m) => {
        this._briefItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._briefEntity() }),
      c.subscribeMessage((m) => {
        this._replyItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._repliesEntity() }),
    ];
  }

  _unsubscribe() {
    (this._subs || []).forEach((p) => Promise.resolve(p).then((u) => typeof u === "function" && u()).catch(() => {}));
    this._subs = null;
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 4000 }, bubbles: true, composed: true }));
  }

  _openReplyRefs() {
    const refs = new Set();
    for (const it of this._replyItems || []) {
      if (!it || it.status !== "needs_action") continue;
      const j = parse(it.description);
      if (typeof j.ref === "string" && j.ref) refs.add(j.ref);
    }
    return refs;
  }

  async _sendReply(kind, ref, value, label) {
    try {
      const res = await this._hass.connection.sendMessagePromise({
        type: "call_service",
        domain: "script",
        service: "brief_reply",
        service_data: { kind, ref, value, label },
        return_response: true,
      });
      const out = res && res.response;
      if (!out || out.ok !== true) {
        const err = (out && out.error) || "Unknown error";
        this._toast(`⚠️ Couldn't queue that: ${err}`);
        return false;
      }
      this._toast(`✓ Queued: ${label}`);
      return true;
    } catch (e) {
      this._toast(`⚠️ Couldn't queue that: ${(e && e.message) || e}`);
      return false;
    }
  }

  async _onAction(entry, action) {
    const key = entry.key;
    if (this._busy[key]) return;
    if (action.kind === "recat") {
      this._recatOpen = this._recatOpen === key ? null : key;
      this._render();
      return;
    }
    const ref = entry.id || "";
    const value = action.value !== undefined && action.value !== null ? String(action.value) : "";
    const label = `${shortText(entry.text)} · ${action.label}`;
    this._busy[key] = true;
    this._render();
    const ok = await this._sendReply(action.kind, ref, value, label);
    delete this._busy[key];
    if (ok) {
      this._queued.add(key);
      if (this._recatOpen === key) this._recatOpen = null;
    }
    this._render();
  }

  async _onRecatPick(entry, category) {
    const key = entry.key;
    if (this._busy[key]) return;
    const ref = entry.id || "";
    const label = `${shortText(entry.text)} → ${category}`;
    this._busy[key] = true;
    this._render();
    const ok = await this._sendReply("recat", ref, category, label);
    delete this._busy[key];
    if (ok) {
      this._queued.add(key);
      if (this._recatOpen === key) this._recatOpen = null;
    }
    this._render();
  }

  async _onNoteSend() {
    if (this._noteBusy) return;
    const input = this.shadowRoot && this.shadowRoot.getElementById("note-input");
    const text = input ? input.value.trim() : "";
    if (!text) {
      this._toast("Type something first");
      return;
    }
    const label = text.length > 120 ? text.slice(0, 119).trimEnd() + "…" : text;
    this._noteBusy = true;
    this._noteDraft = text;
    this._render();
    const ok = await this._sendReply("note", "", text, label);
    if (ok) {
      this._noteDraft = "";
      const cur = this.shadowRoot && this.shadowRoot.getElementById("note-input");
      if (cur) cur.value = "";
    }
    this._noteBusy = false;
    this._render();
  }

  _jumpToFirstOpen(openTargets) {
    if (!openTargets || !openTargets.length) return;
    const target = openTargets[0];
    let needRender = false;
    if (target.weekly && this._weeklyExpanded !== true) {
      this._weeklyExpanded = true;
      needRender = true;
    }
    if (target.purchases && !this._purchasesExpanded) {
      this._purchasesExpanded = true;
      needRender = true;
    }
    if (target.tileId && !this._expandedTiles.has(target.tileId)) {
      const existing = this.shadowRoot && [...this.shadowRoot.querySelectorAll("[data-line-key]")].find((n) => n.dataset.lineKey === target.key);
      if (!existing) {
        this._expandedTiles.add(target.tileId);
        needRender = true;
      }
    }

    this._highlightKey = target.key;
    if (this._highlightTimer) {
      clearTimeout(this._highlightTimer);
      this._highlightTimer = null;
    }
    if (needRender) this._render();

    const r = this.shadowRoot;
    if (!r) return;
    const el = [...r.querySelectorAll("[data-line-key]")].find((n) => n.dataset.lineKey === target.key);
    if (el) {
      if (!needRender) el.classList.add("highlight");
      if (typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      this._highlightTimer = setTimeout(() => {
        this._highlightKey = null;
        this._highlightTimer = null;
        if (el && el.classList) el.classList.remove("highlight");
      }, 1500);
    }
  }

  _prepareLine(line, { prefix, secIdx, lineIdx, categories, openRefs, entries, targetMeta }) {
    const id = typeof line.id === "string" ? line.id : "";
    const key = id ? `${prefix}${id}` : `${prefix}_s${secIdx}_l${lineIdx}`;
    const actions = cleanActions(line);
    const entry = { key, id, text: line.text, actions, categories };
    entries.set(key, entry);

    const isDone = isLineDone(line);
    const isQueued = !isDone && (this._queued.has(key) || (id && openRefs.has(id)));
    const isOpen = !isDone && !isQueued && actions.length > 0;
    const busy = !!this._busy[key];

    return { line, id, key, actions, entry, isDone, isQueued, isOpen, busy, categories, targetMeta };
  }

  _renderPickerHtml(info) {
    if (this._recatOpen !== info.key) return "";
    const catBtns = info.categories.length
      ? info.categories.map((cat, ci) =>
          `<button class="act pick-btn" type="button" data-pick-key="${esc(info.key)}" data-cat-idx="${ci}" ${info.busy ? "disabled" : ""}>${esc(cat)}</button>`
        ).join("")
      : `<div class="muted">No categories configured.</div>`;
    return `<div class="picker" data-picker-for="${esc(info.key)}"><div class="picker-label">Choose Category</div>${catBtns}<button class="act cancel-btn" type="button" data-pick-cancel="${esc(info.key)}" ${info.busy ? "disabled" : ""}>Cancel</button></div>`;
  }

  _renderStatusAndActions(info, opts = {}) {
    let chipHtml = "";
    let actionsHtml = "";
    let pickerHtml = "";

    if (info.isDone) {
      chipHtml = `<span class="chip done">${esc(doneChipText(info.line))}</span>`;
    } else if (info.isQueued) {
      chipHtml = `<span class="chip queued">✓ Queued</span>`;
    } else if (info.actions.length) {
      if (opts.purchaseMode) {
        const recatIdx = info.actions.findIndex((a) => a.kind === "recat");
        const otherBtns = info.actions
          .map((a, ai) => ({ a, ai }))
          .filter(({ a }) => a.kind !== "recat")
          .map(({ a, ai }) =>
            `<button class="act" type="button" data-line-key="${esc(info.key)}" data-act-idx="${ai}" data-kind="${esc(a.kind)}" ${info.busy ? "disabled" : ""}>${esc(a.label)}</button>`
          ).join("");
        const recatBtn = recatIdx !== -1
          ? `<button class="act icon-act" type="button" aria-label="Recategorize" title="Recategorize" data-line-key="${esc(info.key)}" data-act-idx="${recatIdx}" data-kind="recat" ${info.busy ? "disabled" : ""}>✏️</button>`
          : "";
        actionsHtml = `<div class="purchase-acts">${recatBtn}${otherBtns}</div>`;
      } else {
        actionsHtml = `<div class="actions">${info.actions.map((a, ai) =>
          `<button class="act" type="button" data-line-key="${esc(info.key)}" data-act-idx="${ai}" data-kind="${esc(a.kind)}" ${info.busy ? "disabled" : ""}>${esc(a.label)}</button>`
        ).join("")}</div>`;
      }
      pickerHtml = this._renderPickerHtml(info);
    }

    return { chipHtml, actionsHtml, pickerHtml };
  }

  _lineClasses(info, extra = "") {
    const flagCls = info.line.flag === "urgent" ? " urgent" : info.line.flag === "warn" ? " warn" : "";
    const hlCls = this._highlightKey === info.key ? " highlight" : "";
    const ex = extra ? ` ${extra}` : "";
    return `line${flagCls}${hlCls}${ex}`;
  }

  _renderStandardLine(info, opts = {}) {
    const { chipHtml, actionsHtml, pickerHtml } = this._renderStatusAndActions(info, opts);
    const displayText = opts.displayText !== undefined ? opts.displayText : info.line.text;
    const prefixHtml = opts.prefixHtml || "";
    const suffixChips = opts.suffixHtml || "";
    const cls = this._lineClasses(info, opts.extraClass || "");

    if (opts.purchaseMode) {
      return `<div class="${cls}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}"><div class="purchase-main"><span class="ltext">${esc(displayText)}</span>${chipHtml}${actionsHtml}</div>${pickerHtml}</div>`;
    }
    return `<div class="${cls}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}"><div class="lrow">${prefixHtml}<span class="ltext">${esc(displayText)}</span>${suffixChips}${chipHtml}</div>${actionsHtml}${pickerHtml}</div>`;
  }

  _selectVisibleIndices(items, tileId) {
    const total = items.length;
    if (total <= MAX_COLLAPSED_LINES) {
      return { visibleSet: null, collapsed: false, canCollapse: false, total };
    }
    const openCount = items.filter((it) => it.isOpen).length;
    const canCollapse = openCount < total;
    if (!canCollapse) {
      return { visibleSet: null, collapsed: false, canCollapse: false, total };
    }
    const expanded = this._expandedTiles.has(tileId);
    if (expanded) {
      return { visibleSet: null, collapsed: false, canCollapse: true, total };
    }
    const visibleSet = new Set();
    items.forEach((it, idx) => { if (it.isOpen) visibleSet.add(idx); });
    for (let i = 0; i < total && visibleSet.size < MAX_COLLAPSED_LINES; i++) {
      visibleSet.add(i);
    }
    return { visibleSet, collapsed: true, canCollapse: true, total };
  }

  _renderToggleBtn(tileId, vis) {
    if (!vis.canCollapse) return "";
    const label = vis.collapsed ? `Show All (${vis.total})` : "Show Less";
    return `<button class="show-toggle" type="button" data-tile-toggle="${esc(tileId)}" aria-expanded="${vis.collapsed ? "false" : "true"}">${esc(label)}</button>`;
  }

  _renderStatsHtml(stats) {
    if (!stats || !stats.length) return "";
    return `<div class="stats-row">${stats.slice(0, 3).map((st) =>
      `<div class="stat"><div class="stat-val">${esc(st.value)}</div><div class="stat-lbl">${esc(st.label)}</div></div>`
    ).join("")}</div>`;
  }

  _renderTileShell({ tileId, icon, title, rightMeta = "", edgeCls = "edge-accent", stats = [], bodyHtml = "", extraCls = "", footerHtml = "" }) {
    const cls = `tile ${edgeCls}${extraCls ? ` ${extraCls}` : ""}`;
    const metaHtml = rightMeta ? `<span class="tile-meta">${rightMeta}</span>` : "";
    return `<section class="${cls}" data-tile="${esc(tileId)}">
      <div class="tile-head">
        <div class="tile-head-left">
          <ha-icon class="tile-icon" icon="${esc(icon)}"></ha-icon>
          <h2 class="tile-title">${esc(title)}</h2>
        </div>
        ${metaHtml}
      </div>
      ${this._renderStatsHtml(stats)}
      <div class="tile-body">${bodyHtml}</div>
      ${footerHtml}
    </section>`;
  }

  _renderWeekly(weekly, brief, now, openRefs, entries, openTargets) {
    const weeklyWrittenDate = weekly ? parseDate(weekly.written) : null;
    const weeklyUpdatedDate = weekly ? parseDate(weekly.updated) : null;
    const showWeekly = !!(weekly && weeklyWrittenDate && (now.getTime() - weeklyWrittenDate.getTime()) <= EIGHT_DAYS_MS);
    if (!showWeekly) return { show: false, prominent: false, expanded: false, html: "" };

    const weeklyProminent = now.getDay() === 0 || sameLocalDay(weeklyWrittenDate, now);
    const weeklyExpanded = weeklyProminent ? true : this._weeklyExpanded === true;
    const weeklyCats = weekly.categories.length ? weekly.categories : (brief ? brief.categories : []);

    const secData = weekly.sections
      .map((s, origIdx) => ({ s, origIdx, lines: cleanLines(s), stats: cleanStats(s) }))
      .filter((x) => x.lines.length > 0);

    let openCount = 0;
    const allLines = [];
    const sectionsHtml = secData.map(({ s, origIdx, lines, stats }) => {
      const subTitle = toTitleCase(s.title || s.key || "");
      const linesHtml = lines.map((line, li) => {
        allLines.push(line);
        const info = this._prepareLine(line, {
          prefix: "w:",
          secIdx: origIdx,
          lineIdx: li,
          categories: weeklyCats,
          openRefs,
          entries,
        });
        if (info.isOpen) {
          openCount++;
          openTargets.push({ key: info.key, id: info.id, weekly: true, purchases: false, tileId: null });
        }
        return this._renderStandardLine(info);
      }).join("");

      return `<div class="sub-sec" data-sec-key="${esc(s.key || "")}">
        <div class="sub-title">${esc(subTitle)}</div>
        ${this._renderStatsHtml(stats)}
        <div class="lines">${linesHtml}</div>
      </div>`;
    }).join("");

    const edgeCls = edgeClassForLines(allLines);
    const writtenLabel = `Written ${fmtDayMonthDate(weeklyWrittenDate)}`;
    const pos = weeklyProminent ? "above" : "below";

    if (weeklyExpanded) {
      const metaParts = [writtenLabel];
      if (weeklyUpdatedDate) metaParts.push(`updated ${fmtTime(weeklyUpdatedDate)}`);
      const collapseBtn = !weeklyProminent
        ? `<button class="act weekly-collapse" type="button" data-weekly-toggle aria-expanded="true">Collapse</button>`
        : "";
      const html = `<section class="tile tile-full weekly-block expanded ${edgeCls}" data-tile="weekly" data-weekly-pos="${pos}">
        <div class="weekly-head">
          <div class="weekly-head-main">
            <div class="weekly-head-row">
              <ha-icon class="tile-icon" icon="mdi:calendar-week"></ha-icon>
              <span class="weekly-title">This Week</span>
              <span class="meta">${esc(metaParts.join(" · "))}</span>
            </div>
            ${weekly.shape ? `<div class="shape">${esc(weekly.shape)}</div>` : ""}
          </div>
          ${collapseBtn}
        </div>
        <div class="tile-body">${sectionsHtml}</div>
      </section>`;
      return { show: true, prominent: weeklyProminent, expanded: true, html };
    }

    const openLabel = openCount > 0 ? `${openCount} open` : "Nothing open";
    const html = `<section class="tile tile-full weekly-block collapsed ${edgeCls}" data-tile="weekly" data-weekly-pos="below">
      <button class="weekly-toggle" type="button" data-weekly-toggle aria-expanded="false">
        <ha-icon class="tile-icon" icon="mdi:calendar-week"></ha-icon>
        <span class="weekly-title">This Week</span>
        <span class="weekly-sep" aria-hidden="true">·</span>
        <span class="meta">${esc(writtenLabel)}</span>
        <span class="weekly-sep" aria-hidden="true">·</span>
        <span class="weekly-open${openCount === 0 ? " none" : ""}">${esc(openLabel)}</span>
      </button>
    </section>`;
    return { show: true, prominent: false, expanded: false, html };
  }

  _renderDailyTiles(brief, openRefs, entries, openTargets) {
    const tagged = brief.sections.map((s, origIdx) => ({ s, origIdx, key: normKey(s), lines: cleanLines(s), stats: cleanStats(s) }));

    let weatherSec = null;
    const tapSecs = [];
    let todaySec = null;
    let leaveSec = null;
    let moneySec = null;
    let purchasesSec = null;
    let mailSec = null;
    let handlingSec = null;
    let animalsSec = null;
    let enclosuresSec = null;
    const homeMap = { overnight: null, kitty: null, truck: null, peak: null, ha: null };
    let schoolSec = null;
    let needsSec = null;
    let headsSec = null;
    let inboxSec = null;
    let appliedSec = null;
    const otherSecs = [];

    for (const item of tagged) {
      const k = item.key;
      const tp = tapPriority(item.s);
      if (k === "weather") { if (!weatherSec) weatherSec = item; }
      else if (tp >= 0) { tapSecs.push({ ...item, pri: tp }); }
      else if (k === "today") { if (!todaySec) todaySec = item; }
      else if (k === "leave") { if (!leaveSec) leaveSec = item; }
      else if (k === "money") { if (!moneySec) moneySec = item; }
      else if (k === "purchases") { if (!purchasesSec) purchasesSec = item; }
      else if (k === "mail") { if (!mailSec) mailSec = item; }
      else if (isHandlingSec(item.s)) { if (!handlingSec) handlingSec = item; }
      else if (k === "animals") { if (!animalsSec) animalsSec = item; }
      else if (k === "enclosures") { if (!enclosuresSec) enclosuresSec = item; }
      else if (k in homeMap) { if (!homeMap[k]) homeMap[k] = item; }
      else if (k === "school") { if (!schoolSec) schoolSec = item; }
      else if (k === "needs") { if (!needsSec) needsSec = item; }
      else if (k === "heads") { if (!headsSec) headsSec = item; }
      else if (k === "inbox") { if (!inboxSec) inboxSec = item; }
      else if (k === "applied") { if (!appliedSec) appliedSec = item; }
      else if (item.lines.length > 0 || item.stats.length > 0) { otherSecs.push(item); }
    }

    const tilesHtml = [];
    const cats = brief.categories;

    // 1. Needs a Tap (full width, never collapses; hidden if all lines are done or empty)
    tapSecs.sort((a, b) => a.pri - b.pri || a.origIdx - b.origIdx);
    const nonEmptyTap = tapSecs.filter((x) => x.lines.length > 0);
    const hasNotDoneTap = nonEmptyTap.some((x) => x.lines.some((l) => !isLineDone(l)));
    if (hasNotDoneTap) {
      const tapLines = [];
      const tapBody = nonEmptyTap.map((sec) => {
        const subTitle = toTitleCase(sec.s.title || sec.s.key || "");
        const cardsHtml = sec.lines.map((line, li) => {
          tapLines.push(line);
          const info = this._prepareLine(line, { prefix: "", secIdx: sec.origIdx, lineIdx: li, categories: cats, openRefs, entries });
          if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId: null });
          return this._renderStandardLine(info, { extraClass: "action-card" });
        }).join("");
        return `<div class="sub-sec" data-sec-key="${esc(sec.s.key || "")}">
          <div class="sub-title">${esc(subTitle)}</div>
          <div class="action-cards">${cardsHtml}</div>
        </div>`;
      }).join("");

      tilesHtml.push(this._renderTileShell({
        tileId: "needs-a-tap",
        icon: "mdi:gesture-tap",
        title: "Needs a Tap",
        edgeCls: edgeClassForLines(tapLines),
        bodyHtml: tapBody,
        extraCls: "tile-full",
      }));
    }

    // 2. Today (+ Leave)
    const todayLines = todaySec ? todaySec.lines : [];
    const leaveLines = leaveSec ? leaveSec.lines : [];
    const todayStats = [...(todaySec ? todaySec.stats : []), ...(leaveSec ? leaveSec.stats : [])].slice(0, 3);
    if (todayLines.length || leaveLines.length || todayStats.length) {
      const tileId = "today";
      const leaveHtml = leaveLines.map((line, li) => {
        const info = this._prepareLine(line, { prefix: "", secIdx: leaveSec.origIdx, lineIdx: li, categories: cats, openRefs, entries });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        const chipLabel = parseLeaveChip(line.text);
        const { chipHtml, actionsHtml, pickerHtml } = this._renderStatusAndActions(info);
        const subHtml = chipLabel !== line.text.trim() ? `<div class="leave-sub">${esc(line.text)}</div>` : "";
        return `<div class="${this._lineClasses(info, "leave-box")}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}">
          <div class="leave-top"><span class="leave-chip">${esc(chipLabel)}</span>${chipHtml}</div>
          ${subHtml}${actionsHtml}${pickerHtml}
        </div>`;
      }).join("");

      const parsedToday = todayLines.map((line, li) => {
        const parsed = parseTimelineLine(line);
        const info = this._prepareLine(line, { prefix: "", secIdx: todaySec.origIdx, lineIdx: li, categories: cats, openRefs, entries });
        return { info, ...parsed };
      });
      const untimed = parsedToday.filter((x) => !x.time);
      const timed = parsedToday.filter((x) => !!x.time);
      const orderedToday = [...untimed, ...timed];

      orderedToday.forEach(({ info }) => {
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
      });

      const vis = this._selectVisibleIndices(orderedToday.map((x) => x.info), tileId);
      const tlHtml = orderedToday.map((item, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        const { info, time, bodyText } = item;
        const { chipHtml, actionsHtml, pickerHtml } = this._renderStatusAndActions(info);
        if (!time) {
          return `<div class="${this._lineClasses(info, "tl-row untimed")}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}">
            <div class="lrow"><span class="ltext">${esc(bodyText)}</span>${chipHtml}</div>
            ${actionsHtml}${pickerHtml}
          </div>`;
        }
        return `<div class="${this._lineClasses(info, "tl-row timed")}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}">
          <div class="tl-time">${esc(time)}</div>
          <div class="tl-body">
            <div class="lrow"><span class="ltext">${esc(bodyText)}</span>${chipHtml}</div>
            ${actionsHtml}${pickerHtml}
          </div>
        </div>`;
      }).join("");

      const bodyHtml = `${leaveHtml}${tlHtml ? `<div class="timeline">${tlHtml}</div>` : ""}`;
      tilesHtml.push(this._renderTileShell({
        tileId,
        icon: "mdi:calendar-clock",
        title: "Today",
        edgeCls: edgeClassForLines([...leaveLines, ...todayLines]),
        stats: todayStats,
        bodyHtml,
        footerHtml: this._renderToggleBtn(tileId, vis),
      }));
    }

    // 3. Money (+ Yesterday's Purchases)
    const moneyAll = moneySec ? moneySec.lines : [];
    const moneyRegular = [];
    const moneyRecat = [];
    moneyAll.forEach((line, li) => {
      const hasRecat = cleanActions(line).some((a) => a.kind === "recat");
      if (hasRecat) moneyRecat.push({ line, secIdx: moneySec.origIdx, lineIdx: li });
      else moneyRegular.push({ line, secIdx: moneySec.origIdx, lineIdx: li });
    });
    const purchaseItems = [
      ...(purchasesSec ? purchasesSec.lines.map((line, li) => ({ line, secIdx: purchasesSec.origIdx, lineIdx: li })) : []),
      ...moneyRecat,
    ];
    const moneyStats = [...(moneySec ? moneySec.stats : []), ...(purchasesSec ? purchasesSec.stats : [])].slice(0, 3);
    if (moneyRegular.length || purchaseItems.length || moneyStats.length) {
      const tileId = "money";
      const regInfos = moneyRegular.map((item) => {
        const info = this._prepareLine(item.line, { prefix: "", secIdx: item.secIdx, lineIdx: item.lineIdx, categories: cats, openRefs, entries });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        return info;
      });
      const vis = this._selectVisibleIndices(regInfos, tileId);
      const regHtml = regInfos.map((info, idx) =>
        vis.visibleSet && !vis.visibleSet.has(idx) ? "" : this._renderStandardLine(info)
      ).join("");

      const purchInfos = purchaseItems.map((item) => {
        const info = this._prepareLine(item.line, { prefix: "", secIdx: item.secIdx, lineIdx: item.lineIdx, categories: cats, openRefs, entries });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: true, tileId: null });
        return info;
      });

      let purchasesHtml = "";
      if (purchInfos.length) {
        const expanded = this._purchasesExpanded === true;
        const rowsHtml = expanded
          ? `<div class="purchases-list">${purchInfos.map((info) => this._renderStandardLine(info, { purchaseMode: true, extraClass: "purchase-row" })).join("")}</div>`
          : "";
        purchasesHtml = `<div class="purchases-wrap">
          <button class="purchases-toggle" type="button" data-purchases-toggle aria-expanded="${expanded ? "true" : "false"}">
            <span class="purchases-label">Yesterday's Purchases</span>
            <span class="count-pill">${purchInfos.length}</span>
            <ha-icon class="chev-icon" icon="${expanded ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon>
          </button>
          ${rowsHtml}
        </div>`;
      }

      const bodyHtml = `${regHtml ? `<div class="lines">${regHtml}</div>` : ""}${this._renderToggleBtn(tileId, vis)}${purchasesHtml}`;
      tilesHtml.push(this._renderTileShell({
        tileId,
        icon: "mdi:cash-multiple",
        title: "Money",
        edgeCls: edgeClassForLines([...moneyAll, ...(purchasesSec ? purchasesSec.lines : [])]),
        stats: moneyStats,
        bodyHtml,
      }));
    }

    // 4. Mail & Packages
    if (mailSec && (mailSec.lines.length || mailSec.stats.length)) {
      const tileId = "mail";
      const infos = mailSec.lines.map((line, li) => {
        const info = this._prepareLine(line, { prefix: "", secIdx: mailSec.origIdx, lineIdx: li, categories: cats, openRefs, entries });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        return info;
      });
      const vis = this._selectVisibleIndices(infos, tileId);
      const linesHtml = infos.map((info, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        const status = resolvePkgStatus(info.line);
        const badges = resolvePkgBadges(info.line);
        const chips = [];
        if (status) chips.push(`<span class="pkg-chip ${status.cls}" data-pkg-status="${esc(status.key)}">${esc(status.label)}</span>`);
        for (const b of badges) {
          chips.push(`<span class="pkg-badge badge-${esc(b.key)}" data-pkg-badge="${esc(b.key)}">${esc(b.label)}</span>`);
        }
        const suffixHtml = chips.length ? `<span class="pkg-tags">${chips.join("")}</span>` : "";
        return this._renderStandardLine(info, { suffixHtml, extraClass: status ? "pkg-line" : "" });
      }).join("");

      tilesHtml.push(this._renderTileShell({
        tileId,
        icon: "mdi:package-variant-closed",
        title: "Mail & Packages",
        edgeCls: edgeClassForLines(mailSec.lines),
        stats: mailSec.stats,
        bodyHtml: `<div class="lines">${linesHtml}</div>`,
        footerHtml: this._renderToggleBtn(tileId, vis),
      }));
    }

    // 5. Animals (handling + animals + enclosures)
    const animalGroups = [
      { sec: handlingSec, label: "No Handling" },
      { sec: animalsSec, label: "Animals" },
      { sec: enclosuresSec, label: "Enclosures" },
    ].filter((g) => g.sec && g.sec.lines.length > 0);
    const animalStats = deriveAnimalStats(handlingSec && handlingSec.s, animalsSec && animalsSec.s, enclosuresSec && enclosuresSec.s);
    if (animalGroups.length || animalStats.length) {
      const tileId = "animals";
      const flat = [];
      for (const g of animalGroups) {
        g.sec.lines.forEach((line, li) => {
          const info = this._prepareLine(line, { prefix: "", secIdx: g.sec.origIdx, lineIdx: li, categories: cats, openRefs, entries });
          if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
          flat.push({ group: g.label, secKey: g.sec.s.key || "", info });
        });
      }
      const vis = this._selectVisibleIndices(flat.map((x) => x.info), tileId);
      const byGroup = new Map();
      flat.forEach((item, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return;
        if (!byGroup.has(item.group)) byGroup.set(item.group, { secKey: item.secKey, rows: [] });
        byGroup.get(item.group).rows.push(this._renderStandardLine(item.info));
      });
      const bodyHtml = [...byGroup.entries()].map(([label, { secKey, rows }]) =>
        `<div class="sub-sec" data-sec-key="${esc(secKey)}"><div class="sub-title">${esc(label)}</div><div class="lines">${rows.join("")}</div></div>`
      ).join("");

      tilesHtml.push(this._renderTileShell({
        tileId,
        icon: "mdi:snake",
        title: "Animals",
        edgeCls: edgeClassForLines(flat.map((x) => x.info.line)),
        stats: animalStats,
        bodyHtml,
        footerHtml: this._renderToggleBtn(tileId, vis),
      }));
    }

    // 6. Home (overnight, kitty, truck, peak, ha)
    const homeOrder = [
      { key: "overnight", fallback: "Overnight" },
      { key: "kitty", fallback: "Kitty" },
      { key: "truck", fallback: "Truck" },
      { key: "peak", fallback: "Peak" },
      { key: "ha", fallback: "HA" },
    ];
    const homeEntries = homeOrder
      .map((h) => ({ ...h, item: homeMap[h.key] }))
      .filter((h) => h.item && h.item.lines.length > 0);
    const homeStats = deriveHomeStats(
      homeMap.truck && homeMap.truck.s,
      homeOrder.filter((h) => h.key !== "truck").map((h) => homeMap[h.key] && homeMap[h.key].s).filter(Boolean)
    );
    if (homeEntries.length || homeStats.length) {
      const tileId = "home";
      const flat = [];
      for (const h of homeEntries) {
        const rowLabel = h.item.s.title ? toTitleCase(h.item.s.title) : h.fallback;
        h.item.lines.forEach((line, li) => {
          const info = this._prepareLine(line, { prefix: "", secIdx: h.item.origIdx, lineIdx: li, categories: cats, openRefs, entries });
          if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
          flat.push({ label: rowLabel, secKey: h.key, info });
        });
      }
      const vis = this._selectVisibleIndices(flat.map((x) => x.info), tileId);
      const rowsHtml = flat.map((row, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        const prefixHtml = `<span class="home-label">${esc(row.label)}</span>`;
        return this._renderStandardLine(row.info, { prefixHtml, extraClass: "home-row" });
      }).join("");

      tilesHtml.push(this._renderTileShell({
        tileId,
        icon: "mdi:home",
        title: "Home",
        edgeCls: edgeClassForLines(flat.map((x) => x.info.line)),
        stats: homeStats,
        bodyHtml: `<div class="home-rows">${rowsHtml}</div>`,
        footerHtml: this._renderToggleBtn(tileId, vis),
      }));
    }

    // Helper for generic/remaining single-section tiles
    const renderSimpleTile = (item, { tileId, icon, defaultTitle, compact = false }) => {
      if (!item || (!item.lines.length && !item.stats.length)) return;
      const infos = item.lines.map((line, li) => {
        const info = this._prepareLine(line, { prefix: "", secIdx: item.origIdx, lineIdx: li, categories: cats, openRefs, entries });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        return info;
      });
      const vis = this._selectVisibleIndices(infos, tileId);
      const linesHtml = infos.map((info, idx) =>
        vis.visibleSet && !vis.visibleSet.has(idx) ? "" : this._renderStandardLine(info)
      ).join("");
      const title = toTitleCase(item.s.title || defaultTitle || item.s.key || "");
      tilesHtml.push(this._renderTileShell({
        tileId,
        icon,
        title,
        edgeCls: edgeClassForLines(item.lines),
        stats: item.stats,
        bodyHtml: `<div class="lines">${linesHtml}</div>`,
        extraCls: compact ? "tile-compact" : "",
        footerHtml: this._renderToggleBtn(tileId, vis),
      }));
    };

    // 7. School, Needs You, Heads Up, unknown sections, LAST Inbox
    renderSimpleTile(schoolSec, { tileId: "school", icon: "mdi:school", defaultTitle: "School" });
    renderSimpleTile(needsSec, { tileId: "needs", icon: "mdi:account-alert", defaultTitle: "Needs You" });
    renderSimpleTile(headsSec, { tileId: "heads", icon: "mdi:alert-circle-outline", defaultTitle: "Heads Up" });
    otherSecs.forEach((item, idx) => {
      const tid = `sec-${item.key || idx}`;
      renderSimpleTile(item, { tileId: tid, icon: "mdi:text-box-outline", defaultTitle: item.s.key || "Notes" });
    });
    renderSimpleTile(inboxSec, { tileId: "inbox", icon: "mdi:inbox", defaultTitle: "Inbox", compact: true });

    // 8. Applied footer (not a tile)
    let appliedHtml = "";
    if (appliedSec && appliedSec.lines.length) {
      const label = toTitleCase(appliedSec.s.title || "Applied from the Page");
      const itemsHtml = appliedSec.lines.map((l) => `<div class="applied-line">${esc(l.text)}</div>`).join("");
      appliedHtml = `<footer class="applied-footer" data-sec-key="applied"><div class="applied-title">${esc(label)}</div>${itemsHtml}</footer>`;
    }

    return { weatherSec, tilesHtml, appliedHtml };
  }

  _render() {
    if (!this.shadowRoot) return;
    const oldInput = this.shadowRoot.getElementById("note-input");
    if (oldInput && !this._noteBusy) this._noteDraft = oldInput.value;

    const now = new Date();
    const items = this._briefItems || [];
    const briefItem = items.find((it) => it && it.summary === "Brief");
    const weeklyItem = items.find((it) => it && it.summary === "Weekly");
    const brief = parseBrief(briefItem);
    const weekly = parseBrief(weeklyItem);

    const weeklyWrittenDate = weekly ? parseDate(weekly.written) : null;
    const showWeekly = !!(weekly && weeklyWrittenDate && (now.getTime() - weeklyWrittenDate.getTime()) <= EIGHT_DAYS_MS);

    if (!brief && !showWeekly) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card><div class="brief-root"><div class="empty">No brief yet.</div></div></ha-card>`;
      return;
    }

    const openRefs = this._openReplyRefs();
    const entries = new Map();
    const dailyOpenTargets = [];
    const weeklyOpenTargets = [];

    let staleHtml = "";
    let writtenDate = null;
    let updatedDate = null;
    let dailyRendered = { weatherSec: null, tilesHtml: [], appliedHtml: "" };

    if (brief) {
      writtenDate = parseDate(brief.written);
      updatedDate = parseDate(brief.updated);
      const cutoff = lastFiveAm(now);
      const stale = !writtenDate || writtenDate.getTime() < cutoff.getTime();
      const staleSub = writtenDate ? `Last written ${fmtDayTime(writtenDate)}.` : "It has never run.";
      staleHtml = stale
        ? `<div class="stale-banner" role="alert"><div class="stale-title">The Morning Brief Didn't Run Today</div><div class="stale-sub">${esc(staleSub)}</div></div>`
        : "";
      dailyRendered = this._renderDailyTiles(brief, openRefs, entries, dailyOpenTargets);
    }

    const weeklyRes = this._renderWeekly(weekly, brief, now, openRefs, entries, weeklyOpenTargets);
    const allOpenTargets = weeklyRes.show && weeklyRes.prominent
      ? [...weeklyOpenTargets, ...dailyOpenTargets]
      : [...dailyOpenTargets, ...weeklyOpenTargets];

    let bannerHtml = "";
    if (brief) {
      const dateStr = fmtFullBannerDate(now);
      const metaParts = [];
      if (writtenDate) metaParts.push(`Written ${fmtTime(writtenDate)}`);
      if (updatedDate) metaParts.push(`updated ${fmtTime(updatedDate)}`);

      const wInfo = extractWeatherInfo(dailyRendered.weatherSec && dailyRendered.weatherSec.s);
      let weatherHtml = "";
      if (wInfo) {
        const tempParts = [];
        if (wInfo.high) tempParts.push(`High ${wInfo.high}`);
        if (wInfo.low) tempParts.push(`Low ${wInfo.low}`);
        const chipLabel = tempParts.join(" · ");
        weatherHtml = `<div class="weather-wrap">
          <div class="weather-chip">
            <ha-icon class="weather-icon" icon="${esc(wInfo.icon)}"></ha-icon>
            ${chipLabel ? `<span class="weather-temps">${esc(chipLabel)}</span>` : ""}
          </div>
          ${wInfo.firstText ? `<div class="weather-sub">${esc(wInfo.firstText)}</div>` : ""}
        </div>`;
      }

      const openTotal = allOpenTargets.length;
      const answerHtml = openTotal > 0
        ? `<button class="answer-badge" type="button" data-jump-open>${openTotal} to answer</button>`
        : `<span class="chip all-answered">All answered</span>`;

      bannerHtml = `<header class="banner">
        <div class="banner-top">
          <div class="banner-main">
            <div class="banner-date">${esc(dateStr)}</div>
            ${brief.shape ? `<div class="shape">${esc(brief.shape)}</div>` : ""}
          </div>
          ${weatherHtml}
        </div>
        <div class="banner-foot">
          ${metaParts.length ? `<div class="meta">${esc(metaParts.join(" · "))}</div>` : `<div class="meta"></div>`}
          ${answerHtml}
        </div>
      </header>`;
    }

    const dailyGridHtml = brief
      ? (dailyRendered.tilesHtml.length ? `<div class="grid">${dailyRendered.tilesHtml.join("")}</div>` : "")
      : `<div class="empty">No brief yet.</div>`;

    const noteHtml = `<div class="note-box">
      <div class="note-title">Something Else…</div>
      <div class="note-row">
        <input id="note-input" type="text" placeholder="Tell Claude something about today…" ${this._noteBusy ? "disabled" : ""}>
        <button id="note-send" class="act primary" type="button" ${this._noteBusy ? "disabled" : ""}>Send</button>
      </div>
    </div>`;

    const parts = [staleHtml, bannerHtml];
    if (weeklyRes.show && weeklyRes.prominent) {
      parts.push(weeklyRes.html, dailyGridHtml);
    } else {
      parts.push(dailyGridHtml, weeklyRes.show ? weeklyRes.html : "");
    }
    parts.push(dailyRendered.appliedHtml, noteHtml);

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card><div class="brief-root">${parts.join("")}</div></ha-card>`;

    const r = this.shadowRoot;
    const noteInput = r.getElementById("note-input");
    if (noteInput) {
      noteInput.value = this._noteDraft || "";
      noteInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this._onNoteSend();
        }
      });
    }
    const noteSend = r.getElementById("note-send");
    if (noteSend) noteSend.addEventListener("click", () => this._onNoteSend());

    const jumpBtn = r.querySelector("[data-jump-open]");
    if (jumpBtn) {
      jumpBtn.addEventListener("click", () => this._jumpToFirstOpen(allOpenTargets));
    }

    r.querySelectorAll("[data-weekly-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._weeklyExpanded = !weeklyRes.expanded;
        this._render();
      });
    });

    r.querySelectorAll("[data-purchases-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._purchasesExpanded = !this._purchasesExpanded;
        this._render();
      });
    });

    r.querySelectorAll("[data-tile-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.tileToggle;
        if (this._expandedTiles.has(tid)) this._expandedTiles.delete(tid);
        else this._expandedTiles.add(tid);
        this._render();
      });
    });

    r.querySelectorAll("[data-act-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = entries.get(btn.dataset.lineKey);
        const action = entry && entry.actions[Number(btn.dataset.actIdx)];
        if (entry && action) this._onAction(entry, action);
      });
    });

    r.querySelectorAll("[data-cat-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = entries.get(btn.dataset.pickKey);
        const cat = entry && entry.categories[Number(btn.dataset.catIdx)];
        if (entry && cat !== undefined) this._onRecatPick(entry, cat);
      });
    });

    r.querySelectorAll("[data-pick-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._recatOpen = null;
        this._render();
      });
    });
  }
}

const STYLE = `
:host {
  display: block;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
ha-card {
  display: block;
  padding: 16px;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  border-radius: var(--ha-card-border-radius, 12px);
}
.brief-root {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.empty {
  color: var(--secondary-text-color, #727272);
  font-size: 0.95em;
  padding: 8px 0;
}
.stale-banner {
  border: 2px solid var(--error-color, #db4437);
  border-radius: var(--ha-card-border-radius, 12px);
  padding: 12px 14px;
  background: var(--secondary-background-color, #f5f5f5);
}
.stale-title {
  font-weight: 700;
  color: var(--error-color, #db4437);
}
.stale-sub {
  font-size: 0.9em;
  color: var(--primary-text-color, #212121);
  margin-top: 4px;
}

/* Top Banner */
.banner {
  background: var(--secondary-background-color, #f5f5f5);
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: var(--ha-card-border-radius, 12px);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.banner-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}
.banner-main {
  flex: 1 1 240px;
  min-width: 0;
}
.banner-date {
  font-size: 1.3em;
  font-weight: 700;
  line-height: 1.25;
  color: var(--primary-text-color, #212121);
}
.shape {
  font-size: 0.95em;
  font-weight: 500;
  line-height: 1.45;
  margin-top: 4px;
  color: var(--primary-text-color, #212121);
  overflow-wrap: anywhere;
}
.weather-wrap {
  flex: 0 1 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  max-width: 100%;
}
@container (min-width: 600px) {
  .weather-wrap {
    align-items: flex-end;
    text-align: right;
  }
}
.weather-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  font-size: 0.9em;
  font-weight: 600;
  color: var(--primary-text-color, #212121);
}
.weather-icon {
  --mdc-icon-size: 20px;
  color: var(--primary-color, #03a9f4);
  flex: 0 0 auto;
}
.weather-sub {
  font-size: 0.8em;
  color: var(--secondary-text-color, #727272);
  overflow-wrap: anywhere;
}
.banner-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
}
.meta {
  font-size: 0.82em;
  color: var(--secondary-text-color, #727272);
}
.answer-badge {
  min-height: 44px;
  min-width: 44px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--primary-color, #03a9f4);
  background: var(--primary-color, #03a9f4);
  color: #fff;
  font: inherit;
  font-size: 0.85em;
  font-weight: 600;
  cursor: pointer;
}
.chip.all-answered {
  border-color: var(--success-color, #43a047);
  color: var(--success-color, #43a047);
}

/* Grid & Tiles */
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
@container (min-width: 600px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.tile {
  background: var(--secondary-background-color, #f5f5f5);
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-left: 4px solid var(--primary-color, #03a9f4);
  border-radius: var(--ha-card-border-radius, 12px);
  padding: 14px;
  min-width: 0;
  box-sizing: border-box;
}
.tile.edge-urgent {
  border-left-color: var(--error-color, #db4437);
}
.tile.edge-warn {
  border-left-color: var(--warning-color, #ffa000);
}
.tile.edge-accent {
  border-left-color: var(--primary-color, #03a9f4);
}
.tile-full {
  grid-column: 1 / -1;
}
.tile-compact {
  padding: 12px 14px;
}
.tile-compact .line {
  font-size: 0.85em;
  padding: 2px 0;
}
.tile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.tile-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tile-icon {
  --mdc-icon-size: 20px;
  color: var(--secondary-text-color, #727272);
  flex: 0 0 auto;
}
.tile.edge-urgent .tile-icon {
  color: var(--error-color, #db4437);
}
.tile.edge-warn .tile-icon {
  color: var(--warning-color, #ffa000);
}
.tile-title {
  margin: 0;
  font-size: 1em;
  font-weight: 700;
  color: var(--primary-text-color, #212121);
  overflow-wrap: anywhere;
}
.tile-meta {
  font-size: 0.82em;
  color: var(--secondary-text-color, #727272);
  flex: 0 0 auto;
}

/* Stats Row */
.stats-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.stat {
  flex: 1 1 auto;
  min-width: 84px;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 10px;
  padding: 8px 10px;
}
.stat-val {
  font-size: 1.35em;
  font-weight: 700;
  line-height: 1.2;
  color: var(--primary-text-color, #212121);
  white-space: nowrap;
}
.stat-lbl {
  font-size: 0.78em;
  color: var(--secondary-text-color, #727272);
  margin-top: 2px;
  overflow-wrap: anywhere;
}

/* Sub-sections & Lines */
.sub-sec + .sub-sec {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
}
.sub-title {
  font-size: 0.8em;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--secondary-text-color, #727272);
  margin-bottom: 8px;
}
.lines {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.line {
  font-size: 0.9em;
  line-height: 1.45;
  padding: 4px 0;
  border-radius: 6px;
  transition: box-shadow 0.25s ease, background-color 0.25s ease;
}
.line.urgent {
  border-left: 3px solid var(--error-color, #db4437);
  padding-left: 8px;
}
.line.urgent .ltext {
  color: var(--error-color, #db4437);
}
.line.warn {
  border-left: 3px solid var(--warning-color, #ffa000);
  padding-left: 8px;
}
.line.warn .ltext {
  color: var(--warning-color, #ffa000);
}
.line.highlight {
  box-shadow: 0 0 0 2px var(--primary-color, #03a9f4);
  background: var(--ha-card-background, var(--card-background-color, #fff));
  padding: 6px 8px;
}
.lrow {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.ltext {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

/* Needs a Tap action cards */
.action-cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}
@container (min-width: 600px) {
  .action-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.action-card {
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 10px;
  padding: 10px 12px;
}
.action-card.urgent {
  border-left: 3px solid var(--error-color, #db4437);
  padding-left: 10px;
}
.action-card.warn {
  border-left: 3px solid var(--warning-color, #ffa000);
  padding-left: 10px;
}

/* Today: Leave & Timeline */
.leave-box {
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border: 1px solid var(--primary-color, #03a9f4);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 10px;
}
.leave-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.leave-chip {
  display: inline-block;
  font-size: 0.92em;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--primary-color, #03a9f4);
  color: #fff;
}
.leave-sub {
  font-size: 0.82em;
  color: var(--secondary-text-color, #727272);
  margin-top: 6px;
  overflow-wrap: anywhere;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tl-row.timed {
  display: grid;
  grid-template-columns: minmax(76px, auto) minmax(0, 1fr);
  gap: 10px;
  align-items: baseline;
}
.tl-time {
  font-size: 0.85em;
  font-weight: 600;
  color: var(--secondary-text-color, #727272);
  white-space: nowrap;
}
.tl-body {
  min-width: 0;
  border-left: 2px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  padding-left: 10px;
}

/* Money: Yesterday's Purchases */
.purchases-wrap {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
}
.purchases-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  min-width: 44px;
  padding: 8px 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 8px;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  font: inherit;
  font-size: 0.9em;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
}
.purchases-label {
  flex: 1 1 auto;
}
.count-pill {
  display: inline-block;
  font-size: 0.82em;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--secondary-background-color, #f5f5f5);
  color: var(--secondary-text-color, #727272);
}
.chev-icon {
  --mdc-icon-size: 18px;
  color: var(--secondary-text-color, #727272);
}
.purchases-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}
.purchase-row {
  background: var(--ha-card-background, var(--card-background-color, #fff));
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 8px;
  padding: 6px 10px;
}
.purchase-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.purchase-acts {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.icon-act {
  padding: 6px 10px;
  min-width: 44px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* Mail & Packages chips */
.pkg-tags {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.pkg-chip, .pkg-badge {
  display: inline-block;
  font-size: 0.78em;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;
}
.pkg-chip.pkg-primary {
  background: var(--primary-color, #03a9f4);
  color: #fff;
}
.pkg-chip.pkg-secondary {
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  color: var(--secondary-text-color, #727272);
  background: var(--ha-card-background, var(--card-background-color, #fff));
}
.pkg-chip.pkg-success {
  border: 1px solid var(--success-color, #43a047);
  color: var(--success-color, #43a047);
  background: var(--ha-card-background, var(--card-background-color, #fff));
}
.pkg-badge.badge-live {
  border: 1px solid var(--warning-color, #ffa000);
  color: var(--warning-color, #ffa000);
  background: var(--ha-card-background, var(--card-background-color, #fff));
}
.pkg-badge.badge-frozen {
  border: 1px solid var(--primary-color, #03a9f4);
  color: var(--primary-color, #03a9f4);
  background: var(--ha-card-background, var(--card-background-color, #fff));
}

/* Home compact rows */
.home-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.home-row .lrow {
  align-items: baseline;
}
.home-label {
  flex: 0 0 auto;
  font-size: 0.8em;
  font-weight: 700;
  color: var(--secondary-text-color, #727272);
  min-width: 72px;
}

/* Chips, Buttons, Picker */
.chip {
  display: inline-block;
  font-size: 0.8em;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--success-color, #43a047);
  color: var(--success-color, #43a047);
  white-space: nowrap;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.act {
  min-height: 44px;
  min-width: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  font: inherit;
  font-size: 0.88em;
  font-weight: 500;
  cursor: pointer;
}
.act.primary {
  background: var(--primary-color, #03a9f4);
  border-color: var(--primary-color, #03a9f4);
  color: #fff;
}
.act.cancel-btn {
  color: var(--secondary-text-color, #727272);
}
.act:disabled {
  opacity: 0.5;
  cursor: default;
}
.show-toggle {
  margin-top: 10px;
  min-height: 44px;
  min-width: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-color, #03a9f4);
  font: inherit;
  font-size: 0.88em;
  font-weight: 600;
  cursor: pointer;
}
.picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  padding: 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 8px;
  background: var(--secondary-background-color, #f5f5f5);
}
.picker-label {
  flex: 1 0 100%;
  font-size: 0.82em;
  font-weight: 600;
  color: var(--secondary-text-color, #727272);
}
.muted {
  color: var(--secondary-text-color, #727272);
  font-size: 0.88em;
}

/* Weekly Tile */
.weekly-block.collapsed {
  padding: 0;
}
.weekly-toggle {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  min-width: 44px;
  padding: 10px 14px;
  border: 0;
  border-radius: var(--ha-card-border-radius, 12px);
  background: transparent;
  color: var(--primary-text-color, #212121);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.weekly-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.weekly-head-main {
  flex: 1 1 auto;
  min-width: 0;
}
.weekly-head-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.weekly-title {
  font-weight: 700;
  font-size: 1em;
}
.weekly-sep {
  color: var(--secondary-text-color, #727272);
}
.weekly-open {
  font-size: 0.9em;
  font-weight: 500;
  color: var(--primary-color, #03a9f4);
}
.weekly-open.none {
  color: var(--secondary-text-color, #727272);
  font-weight: 400;
}
.weekly-collapse {
  flex: 0 0 auto;
}

/* Applied Footer */
.applied-footer {
  padding: 8px 4px 0;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  color: var(--secondary-text-color, #727272);
  font-size: 0.82em;
}
.applied-title {
  font-weight: 600;
  margin-bottom: 4px;
}
.applied-line {
  line-height: 1.4;
  overflow-wrap: anywhere;
}

/* Note Box */
.note-box {
  padding-top: 12px;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
}
.note-title {
  font-size: 0.9em;
  font-weight: 600;
  color: var(--secondary-text-color, #727272);
  margin-bottom: 8px;
}
.note-row {
  display: flex;
  gap: 8px;
  align-items: stretch;
}
.note-row input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--secondary-background-color, #f5f5f5);
  color: var(--primary-text-color, #212121);
  font: inherit;
}
`;

if (!customElements.get("morning-brief-card")) customElements.define("morning-brief-card", MorningBriefCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "morning-brief-card", name: "Morning Brief", description: "Daily morning brief dashboard with quick replies" });
})();
