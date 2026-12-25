// Budget card for Home Assistant: monthly variable spending against caps.
// Self-contained custom card reading sensor.budget_* states (display only).
(() => {
const PHX_OFFSET_MS = 7 * 3600000;
const STALE_MS = 36 * 3600000;
const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const CATEGORIES = [
  { name: "Groceries", slug: "groceries", icon: "mdi:cart" },
  { name: "Restaurants", slug: "restaurants", icon: "mdi:silverware-fork-knife" },
  { name: "Pets", slug: "pets", icon: "mdi:paw" },
  { name: "Gas", slug: "gas", icon: "mdi:gas-station" },
  { name: "Household", slug: "household", icon: "mdi:home-variant" },
  { name: "Medical", slug: "medical", icon: "mdi:medical-bag" },
  { name: "Auto Maintenance", slug: "auto_maintenance", icon: "mdi:car-wrench" },
  { name: "Shopping", slug: "shopping", icon: "mdi:shopping" },
  { name: "Home Improvement", slug: "home_improvement", icon: "mdi:hammer-wrench" },
  { name: "Entertainment", slug: "entertainment", icon: "mdi:movie-open" },
  { name: "Personal", slug: "personal", icon: "mdi:account" },
  { name: "Gifts", slug: "gifts", icon: "mdi:gift" },
  { name: "Coffee", slug: "coffee", icon: "mdi:coffee" },
  { name: "Electronics", slug: "electronics", icon: "mdi:laptop" },
  { name: "Clothing", slug: "clothing", icon: "mdi:tshirt-crew" },
  { name: "Streaming", slug: "streaming", icon: "mdi:play-box-multiple" },
  { name: "Child Activities", slug: "child_activities", icon: "mdi:human-child" },
  { name: "Cash & ATM", slug: "cash_atm", icon: "mdi:cash-multiple" },
  { name: "Travel", slug: "travel", icon: "mdi:airplane" },
];

const TOTAL_ENTITY = "sensor.budget_variable_total";
const PAYDAY_ENTITY = "sensor.budget_until_payday";
const SNAPSHOT_ENTITY = "sensor.budget_snapshot";
const TX_LIST_ENTITY = "todo.budget_snapshot";
const BRIEF_LIST_ENTITY = "todo.morning_brief";
const REPLIES_LIST_ENTITY = "todo.brief_replies";

const FALLBACK_CATEGORIES = [
  "Groceries",
  "Restaurants & Bars",
  "Pets",
  "Gas",
  "Household",
  "Medical",
  "Auto Maintenance",
  "Shopping",
  "Home Improvement",
  "Entertainment & Recreation",
  "Personal",
  "Gifts",
  "Coffee Shops",
  "Electronics & Tech",
  "Clothing & Shoes",
  "Streaming",
  "Child Activities",
  "Cash & ATM",
  "Travel & Vacation",
];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const fmtMoney = (n) => "$" + Math.round(Math.abs(n)).toLocaleString("en-US");

const fmtCents = (n) => {
  const rounded = Math.round(n * 100) / 100;
  const clean = Math.abs(rounded) < 0.005 ? 0 : rounded;
  const abs = Math.abs(clean).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return clean < 0 ? `+$${abs}` : `$${abs}`;
};

const formatTxDate = (s) => {
  const raw = String(s ?? "").trim();
  const parts = raw.split("-");
  if (parts.length !== 3) return raw;
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (!Number.isFinite(m) || m < 1 || m > 12 || !Number.isFinite(d) || d < 1 || d > 31) {
    return raw;
  }
  return `${MONTHS_SHORT[m - 1]} ${d}`;
};

const parseTxResponse = (res) => {
  const items = res && Array.isArray(res.items) ? res.items : null;
  if (!items) return null;
  const item = items.find(
    (it) => it && typeof it.summary === "string" && it.summary.trim() === "Transactions"
  );
  if (!item || typeof item.description !== "string" || !item.description.trim()) {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(item.description);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.tx)) {
    return null;
  }
  const tx = [];
  for (const row of parsed.tx) {
    if (!Array.isArray(row) || row.length < 4) continue;
    const date = typeof row[0] === "string" ? row[0].trim() : "";
    const merchant = typeof row[1] === "string" ? row[1].trim() : String(row[1] ?? "").trim();
    const amount = Number(row[2]);
    const category = typeof row[3] === "string" ? row[3].trim() : "";
    const id = row.length >= 5 && typeof row[4] === "string" ? row[4].trim() : "";
    if (!Number.isFinite(amount) || !category) continue;
    tx.push({ date, merchant, amount, category, catKey: category.toLowerCase(), id });
  }
  return {
    written: typeof parsed.written === "string" ? parsed.written.trim() : "",
    month: typeof parsed.month === "string" ? parsed.month.trim() : "",
    tx,
  };
};

const parseBriefCategories = (res) => {
  const items = res && Array.isArray(res.items) ? res.items : null;
  if (!items) return FALLBACK_CATEGORIES;
  const item = items.find(
    (it) => it && typeof it.summary === "string" && it.summary.trim() === "Brief"
  );
  if (!item || typeof item.description !== "string" || !item.description.trim()) {
    return FALLBACK_CATEGORIES;
  }
  let parsed;
  try {
    parsed = JSON.parse(item.description);
  } catch {
    return FALLBACK_CATEGORIES;
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.categories)) {
    return FALLBACK_CATEGORIES;
  }
  const cats = parsed.categories
    .filter((c) => typeof c === "string" && c.trim())
    .map((c) => c.trim());
  return cats.length ? cats : FALLBACK_CATEGORIES;
};

const parseQueuedReplies = (res) => {
  const map = new Map();
  const items = res && Array.isArray(res.items) ? res.items : null;
  if (!items) return map;
  for (const it of items) {
    if (!it || it.status !== "needs_action") continue;
    if (typeof it.description !== "string" || !it.description.trim()) continue;
    let parsed;
    try {
      parsed = JSON.parse(it.description);
    } catch {
      continue;
    }
    if (!parsed || typeof parsed !== "object") continue;
    const ref = typeof parsed.ref === "string" ? parsed.ref.trim() : "";
    const kind = typeof parsed.kind === "string" ? parsed.kind.trim() : "";
    if (!ref) continue;
    if (kind === "recat" || kind === "ask_ok") {
      const val = parsed.value != null ? String(parsed.value).trim() : "";
      if (val) map.set(ref, `→ ${val}`);
    } else if (kind === "note") {
      map.set(ref, "→ Described");
    }
  }
  return map;
};

const colorFor = (pct) => (pct > 100 ? "var(--bad)" : pct >= 85 ? "var(--warn)" : "var(--good)");

const isAvail = (st) => {
  if (!st || st.state === undefined || st.state === null) return false;
  const s = String(st.state).trim().toLowerCase();
  return s !== "" && s !== "unavailable" && s !== "unknown";
};

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const phxDate = (ms) => new Date(ms - PHX_OFFSET_MS);

const formatPhxTime = (d) => {
  const h24 = d.getUTCHours();
  const m = d.getUTCMinutes();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const formatPhxDateTime = (ms) => {
  const d = phxDate(ms);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}, ${formatPhxTime(d)}`;
};

const snapshotChip = (st, nowMs, nowPhx) => {
  if (!isAvail(st)) return null;
  const snapMs = Date.parse(String(st.state).trim());
  if (!Number.isFinite(snapMs)) return null;
  const snapPhx = phxDate(snapMs);
  const sameDay =
    snapPhx.getUTCFullYear() === nowPhx.getUTCFullYear() &&
    snapPhx.getUTCMonth() === nowPhx.getUTCMonth() &&
    snapPhx.getUTCDate() === nowPhx.getUTCDate();
  const timeStr = formatPhxTime(snapPhx);
  const stale = (nowMs - snapMs) > STALE_MS;
  const datePart = sameDay
    ? timeStr
    : `${MONTHS_SHORT[snapPhx.getUTCMonth()]} ${snapPhx.getUTCDate()}, ${timeStr}`;
  return {
    label: stale ? `Stale · Updated ${datePart}` : `Updated ${datePart}`,
    stale,
  };
};

class BudgetCard extends HTMLElement {
  constructor() {
    super();
    this._openCat = null;
    this._txFetched = false;
    this._txSnapState = undefined;
    this._txState = "idle";
    this._txData = null;
    this._txReqId = 0;
    this._briefCats = FALLBACK_CATEGORIES;
    this._queuedRemote = new Map();
    this._queuedSession = new Map();
    this._editTxId = null;
    this._editNote = "";
    this._editBusy = false;
    this._toastMsg = "";
    this._toastErr = false;
    this._toastTimer = null;
    this._onWinKey = (e) => {
      if (e.key === "Escape" && this._openCat) {
        e.preventDefault();
        this._closeModal();
      }
    };
  }

  disconnectedCallback() {
    window.removeEventListener("keydown", this._onWinKey);
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = config || {};
    if (this._hass) {
      this._lastSig = null;
      this._render();
    }
  }

  getCardSize() {
    return 12;
  }

  _ensureShadow() {
    if (this.shadowRoot) return;
    this.attachShadow({ mode: "open" });
    this.shadowRoot.addEventListener("input", (e) => {
      const t = e.target;
      if (t && t.classList && t.classList.contains("ed-input")) {
        this._editNote = t.value;
      }
    });
    this.shadowRoot.addEventListener("click", (e) => {
      const t = e.target;
      if (!t || typeof t.closest !== "function") return;
      if (t.classList.contains("modal-bg") || t.closest("[data-close]")) {
        this._closeModal();
        return;
      }
      const editBtn = t.closest(".tx-edit");
      if (editBtn) {
        if (this._editBusy) return;
        const id = editBtn.getAttribute("data-tx-id");
        if (!id) return;
        if (this._editTxId === id) {
          this._editTxId = null;
          this._editNote = "";
        } else {
          this._editTxId = id;
          this._editNote = "";
        }
        this._render();
        return;
      }
      const recatBtn = t.closest("[data-recat]");
      if (recatBtn) {
        const cat = recatBtn.getAttribute("data-recat");
        if (cat) this._submitRecat(cat);
        return;
      }
      if (t.closest("[data-send-note]")) {
        this._submitNote();
        return;
      }
      if (t.closest("[data-cancel-edit]")) {
        if (this._editBusy) return;
        this._editTxId = null;
        this._editNote = "";
        this._render();
        return;
      }
      const bar = t.closest("[data-cat]");
      if (bar) {
        const cat = bar.getAttribute("data-cat");
        if (cat) this._openModal(cat);
      }
    });
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._openCat) {
        e.preventDefault();
        this._closeModal();
        return;
      }
      const t = e.target;
      if (!t || typeof t.closest !== "function") return;
      if (t.classList && t.classList.contains("ed-input")) {
        if (e.key === "Enter") {
          e.preventDefault();
          this._submitNote();
        }
        return;
      }
      if (e.key !== "Enter" && e.key !== " ") return;
      const bar = t.closest("[data-cat]");
      if (bar) {
        e.preventDefault();
        const cat = bar.getAttribute("data-cat");
        if (cat) this._openModal(cat);
      }
    });
  }

  _isEditorInputFocused() {
    const active = this.shadowRoot && this.shadowRoot.activeElement;
    return Boolean(active && active.classList && active.classList.contains("ed-input"));
  }

  _getQueuedText(id) {
    if (!id) return "";
    return this._queuedSession.get(id) || this._queuedRemote.get(id) || "";
  }

  _findTxById(id) {
    if (!id || !this._txData || !Array.isArray(this._txData.tx)) return null;
    return this._txData.tx.find((r) => r.id === id) || null;
  }

  _showToast(msg, isErr = false) {
    this._toastMsg = String(msg || "");
    this._toastErr = Boolean(isErr);
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    const el = this.shadowRoot && this.shadowRoot.querySelector(".toast");
    if (el) {
      el.textContent = this._toastMsg;
      el.classList.toggle("show", Boolean(this._toastMsg));
      el.classList.toggle("err", this._toastErr);
    }
    if (this._toastMsg) {
      this._toastTimer = setTimeout(() => {
        this._toastTimer = null;
        this._toastMsg = "";
        this._toastErr = false;
        const t = this.shadowRoot && this.shadowRoot.querySelector(".toast");
        if (t) {
          t.textContent = "";
          t.classList.remove("show", "err");
        }
      }, 4000);
    }
  }

  async _sendBriefReply(serviceData) {
    const conn = this._hass && this._hass.connection;
    if (!conn || typeof conn.sendMessagePromise !== "function") {
      throw new Error("Not connected");
    }
    const res = await conn.sendMessagePromise({
      type: "call_service",
      domain: "script",
      service: "brief_reply",
      service_data: serviceData,
      return_response: true,
    });
    const resp = res && res.response;
    if (!resp || resp.ok !== true) {
      throw new Error((resp && resp.error) || "Request failed");
    }
    return resp;
  }

  async _submitRecat(category) {
    if (this._editBusy || !this._editTxId) return;
    const row = this._findTxById(this._editTxId);
    if (!row) return;
    const merchant = row.merchant || "Unknown";
    const money = fmtCents(row.amount);
    const id = row.id;
    this._editBusy = true;
    this._render();
    try {
      await this._sendBriefReply({
        kind: "recat",
        ref: id,
        value: category,
        label: `${merchant} ${money} → ${category}`,
      });
      this._queuedSession.set(id, `→ ${category}`);
      this._editTxId = null;
      this._editNote = "";
      this._editBusy = false;
      this._render();
      this._showToast(`Queued: ${merchant} → ${category}`, false);
    } catch (err) {
      const msg = (err && err.message) || String(err || "Unknown error");
      this._editBusy = false;
      this._render();
      this._showToast(`Couldn't Queue That: ${msg}`, true);
    }
  }

  async _submitNote() {
    if (this._editBusy || !this._editTxId) return;
    const inp = this.shadowRoot && this.shadowRoot.querySelector(".ed-input");
    const raw = inp ? inp.value : this._editNote;
    this._editNote = raw;
    const text = String(raw || "").trim();
    if (!text) {
      this._showToast("Type What It Was First", true);
      return;
    }
    const row = this._findTxById(this._editTxId);
    if (!row) return;
    const merchant = row.merchant || "Unknown";
    const money = fmtCents(row.amount);
    const date = row.date || "";
    const id = row.id;
    this._editBusy = true;
    this._render();
    try {
      await this._sendBriefReply({
        kind: "note",
        ref: id,
        value: `About this charge: "${merchant} ${money} on ${date}". Stephen says it was: ${text}. Pick the best category for it, apply it, and tell him which one you chose.`,
        label: `${merchant} ${money} → "${text}"`,
      });
      this._queuedSession.set(id, "→ Described");
      this._editTxId = null;
      this._editNote = "";
      this._editBusy = false;
      this._render();
      this._showToast(`Queued: ${merchant}`, false);
    } catch (err) {
      const msg = (err && err.message) || String(err || "Unknown error");
      this._editBusy = false;
      this._render();
      this._showToast(`Couldn't Queue That: ${msg}`, true);
    }
  }

  _currentSnapState() {
    const st = this._hass && this._hass.states && this._hass.states[SNAPSHOT_ENTITY];
    return st && st.state !== undefined && st.state !== null ? String(st.state) : "";
  }

  _openModal(catName) {
    this._openCat = catName;
    window.removeEventListener("keydown", this._onWinKey);
    window.addEventListener("keydown", this._onWinKey);
    const curSnap = this._currentSnapState();
    if (!this._txFetched || curSnap !== this._txSnapState || this._txState === "error") {
      this._fetchTx();
    } else {
      this._render();
    }
  }

  _closeModal() {
    if (!this._openCat) return;
    this._openCat = null;
    this._editTxId = null;
    this._editNote = "";
    this._editBusy = false;
    window.removeEventListener("keydown", this._onWinKey);
    this._render();
  }

  _fetchTx() {
    const snapState = this._currentSnapState();
    this._txFetched = true;
    this._txSnapState = snapState;
    const reqId = ++this._txReqId;
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._txData = null;
      this._txState = "error";
      if (this._openCat && !this._isEditorInputFocused()) this._render();
      return;
    }
    this._txState = "loading";
    if (this._openCat && !this._isEditorInputFocused()) this._render();
    const txP = Promise.resolve().then(() =>
      this._hass.callWS({ type: "todo/item/list", entity_id: TX_LIST_ENTITY })
    );
    const briefP = Promise.resolve()
      .then(() => this._hass.callWS({ type: "todo/item/list", entity_id: BRIEF_LIST_ENTITY }))
      .catch(() => null);
    const repliesP = Promise.resolve()
      .then(() => this._hass.callWS({ type: "todo/item/list", entity_id: REPLIES_LIST_ENTITY }))
      .catch(() => null);
    Promise.all([txP, briefP, repliesP])
      .then(([txRes, briefRes, repliesRes]) => {
        if (reqId !== this._txReqId) return;
        this._txData = parseTxResponse(txRes);
        this._briefCats = parseBriefCategories(briefRes);
        this._queuedRemote = parseQueuedReplies(repliesRes);
        this._txState = "ready";
        if (this._openCat && !this._isEditorInputFocused()) this._render();
      })
      .catch(() => {
        if (reqId !== this._txReqId) return;
        this._txData = null;
        this._txState = "error";
        if (this._openCat && !this._isEditorInputFocused()) this._render();
      });
  }

  set hass(hass) {
    const firstHass = !this._hass;
    this._hass = hass;
    this._ensureShadow();
    // Optional config `open: "<category>"` shows that category's list on load (screenshots, deep links).
    if (firstHass && this._config && this._config.open && !this._openCat) setTimeout(() => { if (this._config.open_edit) this._editTxId = String(this._config.open_edit); this._openModal(String(this._config.open)); }, 0);
    if (this._isEditorInputFocused()) return;
    const curSnap = this._currentSnapState();
    const snapChanged = this._txFetched && curSnap !== this._txSnapState;
    const sig = this._stateSig(hass);
    if (snapChanged) {
      this._lastSig = sig;
      this._fetchTx();
      if (!this._openCat) this._render();
      return;
    }
    if (sig === this._lastSig) return;
    this._lastSig = sig;
    this._render();
  }

  _stateSig(hass) {
    const states = (hass && hass.states) || {};
    const nowMs = Date.now();
    const nowPhx = phxDate(nowMs);
    const dayKey = `${nowPhx.getUTCFullYear()}-${nowPhx.getUTCMonth()}-${nowPhx.getUTCDate()}`;
    const snapSt = states[SNAPSHOT_ENTITY];
    const snapRaw = snapSt && snapSt.state !== undefined && snapSt.state !== null ? String(snapSt.state) : "";
    const snap = snapshotChip(snapSt, nowMs, nowPhx);
    const parts = [dayKey, snapRaw, snap ? `${snap.stale ? 1 : 0}:${snap.label}` : ""];
    parts.push("B:" + staleBanks(snapSt).map((b) => b.text).join(","));

    parts.push("P:" + (paydayChip(states[PAYDAY_ENTITY], nowPhx, this._config) || ""));

    const tot = states[TOTAL_ENTITY];
    if (isAvail(tot)) {
      const a = tot.attributes || {};
      parts.push(`T:${tot.state}|${a.spent ?? ""}|${a.cap ?? ""}|${a.left ?? ""}`);
    } else {
      parts.push("T:");
    }

    for (const cat of CATEGORIES) {
      const st = states[`sensor.budget_${cat.slug}`];
      if (!isAvail(st)) {
        parts.push("");
        continue;
      }
      const a = st.attributes || {};
      parts.push(`${st.state}|${a.spent ?? ""}|${a.cap ?? ""}|${a.left ?? ""}|${a.status ?? ""}`);
    }
    return parts.join(";");
  }

  _renderCard(c) {
    const col = c.over ? "var(--bad)" : colorFor(c.pct);
    const width = Math.min(100, Math.max(0, c.pct));
    return (
      `<div class="card${c.over ? " over" : ""}" style="--c:${col}" role="button" tabindex="0" data-cat="${esc(c.name)}">` +
      `<div class="row">` +
      `<div class="ico"><ha-icon icon="${esc(c.icon)}"></ha-icon></div>` +
      `<div class="name">${esc(c.name)}</div>` +
      `<div class="amt num"><b>${esc(fmtMoney(c.left))}</b><span>${c.over ? "Over" : "Left"}</span></div>` +
      `<span class="chev" aria-hidden="true">›</span>` +
      `</div>` +
      `<div class="track"><div class="fill" style="width:${width}%${c.over ? `;background:linear-gradient(90deg, var(--muted) ${(10000 / c.pct).toFixed(1)}%, var(--surface) 0 calc(${(10000 / c.pct).toFixed(1)}% + 3px), var(--bad) 0)` : ""}"></div></div>` +
      `<div class="foot num"><span>${esc(fmtMoney(c.spent))} spent</span><span>of ${esc(fmtMoney(c.cap))}</span></div>` +
      `</div>`
    );
  }

  _renderMini(c) {
    return (
      `<div class="mini" role="button" tabindex="0" data-cat="${esc(c.name)}">` +
      `<div class="ico"><ha-icon icon="${esc(c.icon)}"></ha-icon></div>` +
      `<div class="t num"><b>${esc(c.name)}</b><span>${esc(fmtMoney(c.cap))} Cap</span></div>` +
      `<span class="chev" aria-hidden="true">›</span>` +
      `</div>`
    );
  }

  _renderModal(items, states) {
    if (!this._openCat) return "";
    const targetKey = this._openCat.trim().toLowerCase();
    const cat = items.find((c) => c.name.trim().toLowerCase() === targetKey);
    const title = cat ? cat.name : this._openCat;

    let rows = [];
    if (this._txState === "ready" && this._txData) {
      rows = this._txData.tx
        .filter((r) => r.catKey === targetKey)
        .slice()
        .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
    }

    let subtitle = "";
    if (cat) {
      subtitle = `${fmtMoney(cat.spent)} Of ${fmtMoney(cat.cap)}`;
      if (this._txState === "ready" && this._txData) {
        subtitle += ` · ${rows.length} ${rows.length === 1 ? "Transaction" : "Transactions"}`;
      }
    }

    const snapSt = states[SNAPSHOT_ENTITY];
    const snapWrittenRaw =
      (snapSt && snapSt.attributes && snapSt.attributes.data && snapSt.attributes.data.written) ||
      (snapSt && snapSt.attributes && snapSt.attributes.written) ||
      (isAvail(snapSt) ? String(snapSt.state).trim() : "");
    const snapMs = snapWrittenRaw ? Date.parse(snapWrittenRaw) : NaN;
    const txWrittenRaw = this._txData && this._txData.written ? this._txData.written : "";
    const txMs = txWrittenRaw ? Date.parse(txWrittenRaw) : NaN;

    let staleNote = "";
    if (this._txState === "ready" && this._txData) {
      if (!Number.isFinite(txMs)) {
        staleNote = "Transaction list date unavailable; totals above may reflect a newer snapshot.";
      } else if (Number.isFinite(snapMs) && txMs < snapMs) {
        staleNote = `Transaction list from ${formatPhxDateTime(txMs)}; totals above reflect a newer snapshot.`;
      }
    }

    let bodyHtml = "";
    let footHtml = "";
    if (this._txState === "loading") {
      bodyHtml = `<div class="m-empty">Loading…</div>`;
    } else if (this._txState === "error") {
      bodyHtml = `<div class="m-empty">Couldn't Load Transactions</div>`;
    } else if (!this._txData) {
      bodyHtml = `<div class="m-empty">No Transaction List Yet. It Arrives With The Next Morning Brief.</div>`;
    } else if (rows.length === 0) {
      bodyHtml = `<div class="m-empty">No Transactions This Month</div>`;
      if (staleNote) {
        footHtml = `<div class="m-foot"><div class="m-note">${esc(staleNote)}</div></div>`;
      }
    } else {
      const sum = Math.round(rows.reduce((acc, r) => acc + r.amount, 0) * 100) / 100;
      let hasQueued = false;
      const disabled = this._editBusy ? " disabled" : "";
      const listHtml = rows
        .map((r) => {
          const queuedText = r.id ? this._getQueuedText(r.id) : "";
          if (queuedText) hasQueued = true;
          const isEditing = Boolean(r.id && !queuedText && this._editTxId === r.id);
          let actionHtml = "";
          if (queuedText) {
            actionHtml = ` <span class="tx-queued">Queued ${esc(queuedText)}</span>`;
          } else if (r.id) {
            actionHtml = ` <button type="button" class="tx-edit" data-tx-id="${esc(r.id)}" aria-label="Recategorize" aria-expanded="${isEditing ? "true" : "false"}">✏️</button>`;
          }
          let editorHtml = "";
          if (isEditing) {
            // Budget categories first (Monarch's names), then every other category; the row's own category is left out.
            const SHORT_TO_MONARCH = { restaurants: "restaurants & bars", entertainment: "entertainment & recreation", coffee: "coffee shops", electronics: "electronics & tech", clothing: "clothing & shoes", travel: "travel & vacation" };
            const BUDGET_FIRST = ["groceries", "restaurants & bars", "pets", "gas", "household", "medical", "auto maintenance", "shopping", "home improvement", "entertainment & recreation", "personal", "gifts", "coffee shops", "electronics & tech", "clothing & shoes", "streaming", "child activities", "cash & atm", "travel & vacation"];
            const ownKey = SHORT_TO_MONARCH[r.catKey] || r.catKey;
            const rank = (c) => { const i = BUDGET_FIRST.indexOf(c.trim().toLowerCase()); return i === -1 ? 999 : i; };
            const choices = this._briefCats
              .filter((c) => { const k = c.trim().toLowerCase(); return k !== r.catKey && k !== ownKey; })
              .map((c, i) => ({ c, i }))
              .sort((x, y) => rank(x.c) - rank(y.c) || x.i - y.i)
              .map((x) => x.c);
            const catBtns = choices
              .map(
                (c) =>
                  `<button type="button" class="ed-cat" data-recat="${esc(c)}"${disabled}>${esc(c)}</button>`
              )
              .join("");
            editorHtml =
              `<div class="tx-editor" data-editor-id="${esc(r.id)}">` +
              `<div class="ed-lbl">Not Sure? Say What It Was</div>` +
              `<div class="ed-note-row">` +
              `<input type="text" class="ed-input" maxlength="200" placeholder="House plant, birthday gift…" value="${esc(this._editNote)}"${disabled} />` +
              `<button type="button" class="ed-send" data-send-note${disabled}>Send</button>` +
              `</div>` +
              `<div class="ed-lbl">Or Move To</div>` +
              `<div class="ed-cats">${catBtns}</div>` +
              `<div class="ed-foot">` +
              `<button type="button" class="ed-cancel" data-cancel-edit${disabled}>Cancel</button>` +
              `</div>` +
              `</div>`;
          }
          return (
            `<div class="tx-item">` +
            `<div class="tx-row">` +
            `<span class="tx-date num">${esc(formatTxDate(r.date))}</span> ` +
            `<span class="tx-merch" title="${esc(r.merchant)}">${esc(r.merchant || "Unknown")}</span> ` +
            `<span class="tx-amt num${r.amount < 0 ? " refund" : ""}">${esc(fmtCents(r.amount))}</span>` +
            actionHtml +
            `</div>` +
            editorHtml +
            `</div>`
          );
        })
        .join("");
      bodyHtml = `<div class="tx-list">${listHtml}</div>`;
      footHtml =
        `<div class="m-foot">` +
        `<div class="m-foot-row num"><span>Listed Total</span> <b>${esc(fmtCents(sum))}</b></div>` +
        (hasQueued
          ? `<div class="m-queued-note">Changes Apply At Noon, 8 PM Or The Next Morning. Bars Update The Next Morning.</div>`
          : "") +
        (staleNote ? `<div class="m-note">${esc(staleNote)}</div>` : "") +
        `</div>`;
    }

    return (
      `<div class="modal-bg" role="dialog" aria-modal="true" aria-labelledby="tx-title">` +
      `<div class="modal">` +
      `<div class="m-head">` +
      `<div class="m-titles">` +
      `<h3 id="tx-title" class="m-title">${esc(title)}</h3>` +
      (subtitle ? ` <div class="m-sub num">${esc(subtitle)}</div>` : "") +
      `</div>` +
      `<button type="button" class="m-close" data-close aria-label="Close">✕</button>` +
      `</div>` +
      `<div class="m-body">${bodyHtml}</div>` +
      footHtml +
      `</div>` +
      `</div>`
    );
  }

  _render() {
    if (!this.shadowRoot) return;
    const states = (this._hass && this._hass.states) || {};

    const items = [];
    for (const cat of CATEGORIES) {
      const st = states[`sensor.budget_${cat.slug}`];
      if (!isAvail(st)) continue;
      const a = st.attributes || {};
      const spent = toNum(a.spent);
      const cap = toNum(a.cap);
      const left = (a.left !== undefined && a.left !== null && Number.isFinite(Number(a.left)))
        ? Number(a.left)
        : (cap - spent);
      const pct = cap > 0 ? (spent / cap) * 100 : 0;
      items.push({
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon,
        spent,
        cap,
        left,
        pct,
        over: spent > cap,
      });
    }

    if (!items.length) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="wrap"><div class="empty">No budget data yet</div></div>`;
      return;
    }

    const over = items
      .filter((c) => c.spent > c.cap)
      .sort((a, b) => (b.spent - b.cap) - (a.spent - a.cap));
    const within = items
      .filter((c) => c.spent <= c.cap && c.spent > 0)
      .sort((a, b) => b.pct - a.pct);
    const unused = items.filter((c) => c.spent <= 0);

    let totalSpent = 0;
    let totalCap = 0;
    let totalLeft = 0;
    let totalPct = 0;

    const totSt = states[TOTAL_ENTITY];
    if (isAvail(totSt)) {
      const a = totSt.attributes || {};
      totalSpent = toNum(a.spent);
      totalCap = toNum(a.cap);
      totalLeft = (a.left !== undefined && a.left !== null && Number.isFinite(Number(a.left)))
        ? Number(a.left)
        : (totalCap - totalSpent);
      const rawPct = Number(totSt.state);
      totalPct = Number.isFinite(rawPct)
        ? Math.round(rawPct)
        : (totalCap > 0 ? Math.round((totalSpent / totalCap) * 100) : 0);
    } else {
      for (const c of items) {
        totalSpent += c.spent;
        totalCap += c.cap;
      }
      totalLeft = totalCap - totalSpent;
      totalPct = totalCap > 0 ? Math.round((totalSpent / totalCap) * 100) : 0;
    }

    const totalOver = totalLeft < 0;
    const nowMs = Date.now();
    const nowPhx = phxDate(nowMs);
    const y = nowPhx.getUTCFullYear();
    const m = nowPhx.getUTCMonth();
    const day = nowPhx.getUTCDate();
    const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const daysLeft = Math.max(0, daysInMonth - day);
    // The numbers belong to the snapshot's own month: on the 1st, before the first update, they are still last month's.
    const snapData = states[SNAPSHOT_ENTITY] && states[SNAPSHOT_ENTITY].attributes && states[SNAPSHOT_ENTITY].attributes.data;
    const sm = /^(\d{4})-(\d{2})$/.exec((snapData && snapData.month) || "");
    const past = Boolean(sm) && (Number(sm[1]) < y || (Number(sm[1]) === y && Number(sm[2]) - 1 < m));
    const daysLeftLabel = past ? "Month Ended" : `${daysLeft} ${daysLeft === 1 ? "Day" : "Days"} Left`;
    const monthName = MONTHS_FULL[past ? Number(sm[2]) - 1 : m];
    const snap = snapshotChip(states[SNAPSHOT_ENTITY], nowMs, nowPhx);

    const R = 62;
    const C = 2 * Math.PI * R;
    const ringCol = totalOver ? "var(--bad)" : colorFor(totalPct);
    const arcLen = C * Math.min(Math.max(totalPct, 0), 100) / 100;
    const arcSvg = totalPct > 0
      ? `<circle cx="74" cy="74" r="${R}" fill="none" stroke="${ringCol}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${arcLen} ${C}"></circle>`
      : "";

    const chips = [
      `<span class="chip"><ha-icon icon="mdi:calendar-month-outline"></ha-icon>${esc(daysLeftLabel)}</span>`,
    ];
    if (snap) {
      chips.push(
        `<span class="chip${snap.stale ? " warn" : ""}"><ha-icon icon="mdi:clock-outline"></ha-icon>${esc(snap.label)}</span>`
      );
    }
    for (const b of staleBanks(states[SNAPSHOT_ENTITY])) {
      chips.push(`<span class="chip warn"><ha-icon icon="mdi:bank-off-outline"></ha-icon>${esc(b.text)}</span>`);
    }
    const pay = paydayChip(states[PAYDAY_ENTITY], nowPhx, this._config);
    if (pay) {
      const neg = Number(states[PAYDAY_ENTITY].state) < 0;
      chips.push(`<span class="chip${neg ? " warn" : ""}"><ha-icon icon="mdi:cash-clock"></ha-icon>${esc(pay)}</span>`);
    }

    let html =
      `<section class="hero">` +
      `<div class="ring">` +
      `<svg viewBox="0 0 148 148" aria-hidden="true">` +
      `<circle cx="74" cy="74" r="${R}" fill="none" stroke="var(--track)" stroke-width="12"></circle>` +
      arcSvg +
      `</svg>` +
      `<div class="pct num"><b>${esc(totalPct)}%</b><span>Used</span></div>` +
      `</div>` +
      `<div class="hero-main">` +
      `<div class="eyebrow">Category Caps · ${esc(monthName)}</div>` +
      `<div class="big num${totalOver ? " over" : ""}">${esc(fmtMoney(totalLeft))} <span class="big-unit">${totalOver ? "Over" : "Left"}</span></div>` +
      `<div class="sub num"><b>${esc(fmtMoney(totalSpent))}</b> spent of ${esc(fmtMoney(totalCap))} in caps</div>` +
      `<div class="meta">${chips.join("")}</div>` +
      `</div>` +
      `</section>`;

    if (over.length > 0) {
      const overTot = over.reduce((acc, c) => acc + (c.spent - c.cap), 0);
      html +=
        `<section class="group" data-group="over">` +
        `<div class="ghead"><h2>Over Cap</h2><span class="count">${over.length}</span><span class="tot bad num">${esc(fmtMoney(overTot))} over</span></div>` +
        `<div class="grid">${over.map((c) => this._renderCard(c)).join("")}</div>` +
        `</section>`;
    }

    if (within.length > 0) {
      const withinLeft = within.reduce((acc, c) => acc + (c.cap - c.spent), 0);
      html +=
        `<section class="group" data-group="within">` +
        `<div class="ghead"><h2>Within Cap</h2><span class="count">${within.length}</span><span class="tot good num">${esc(fmtMoney(withinLeft))} left</span></div>` +
        `<div class="grid">${within.map((c) => this._renderCard(c)).join("")}</div>` +
        `</section>`;
    }

    if (unused.length > 0) {
      html +=
        `<section class="group" data-group="unused">` +
        `<div class="ghead"><h2>Not Used Yet</h2><span class="count">${unused.length}</span><span class="tot mut">No spending this month</span></div>` +
        `<div class="chips">${unused.map((c) => this._renderMini(c)).join("")}</div>` +
        `</section>`;
    }

    const toastHtml =
      `<div class="toast${this._toastMsg ? " show" : ""}${this._toastErr ? " err" : ""}" role="status" aria-live="polite">${esc(this._toastMsg)}</div>`;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="wrap">${html}</div>${this._renderModal(items, states)}${toastHtml}`;
  }
}

// "$412 Until Payday Fri, Jan 8": cash minus the payments due by then. Hidden once payday has passed.
const paydayChip = (st, nowPhx, cfg) => {
  if (!isAvail(st) || !Number.isFinite(Number(st.state))) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String((st.attributes || {}).payday || ""));
  if (!m) return "";
  const day = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (day < Date.UTC(nowPhx.getUTCFullYear(), nowPhx.getUTCMonth(), nowPhx.getUTCDate())) return "";
  const n = Number(st.state);
  // `payday_weekday: 5` says paydays are Fridays: any other day is one a holiday moved up
  const early = cfg && cfg.payday_weekday !== undefined && new Date(day).getUTCDay() !== Number(cfg.payday_weekday);
  const when = new Date(day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  return `${fmtMoney(Math.abs(n))} ${n < 0 ? "Short Before" : "Until"} ${early ? "Early " : ""}Payday ${when}`;
};

const staleBanks = (snapSt) => {
  const d = snapSt && snapSt.attributes && snapSt.attributes.data;
  const list = d && Array.isArray(d.stale) ? d.stale : [];
  return list
    .filter((b) => b && b.n)
    .map((b) => {
      const h = Number(b.h);
      const label = h >= 999 ? "Needs Reconnect" : h >= 48 ? `${Math.floor(h / 24)} Days Behind` : `${Math.round(h)} Hours Behind`;
      return { text: `${b.n} ${label}` };
    });
};

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
  min-height: 100%;
  background: #0e1113;
  --surface: #161a1e;
  --surface-alt: #12161a;
  --surface-mini: #13171a;
  --hero-glow: #1b2228;
  --line: #232a30;
  --line-over: #3a2523;
  --track: #242c33;
  --text: #e9edf0;
  --muted: #8995a0;
  --mini-ico: #6f7b86;
  --good: #62bb7e;
  --warn: #e9a94b;
  --bad: #e86a62;
  --font: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  font-family: var(--font);
  -webkit-font-smoothing: antialiased;
}
*, *::before, *::after {
  box-sizing: border-box;
}
.wrap {
  display: flex;
  flex-direction: column;
  gap: 26px;
  max-width: 1040px;
  margin: 0 auto;
  padding: 16px;
  color: var(--text);
  font-family: var(--font);
}
.num {
  font-variant-numeric: tabular-nums;
}
.empty {
  padding: 28px 16px;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
}

/* hero */
.hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px 32px;
  padding: 28px 32px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: radial-gradient(120% 140% at 0% 0%, var(--hero-glow) 0%, var(--surface) 55%);
}
.ring {
  position: relative;
  width: 148px;
  height: 148px;
  flex: none;
}
.ring svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.ring .pct {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.ring .pct b {
  font-size: 34px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
}
.ring .pct span {
  font-size: 11px;
  color: var(--muted);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.hero-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1 1 240px;
}
.eyebrow {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}
.big {
  font-size: clamp(40px, 8vw, 56px);
  white-space: nowrap;
  line-height: 1;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--text);
}
.big.over {
  color: var(--bad);
}
.big-unit {
  font-size: 22px;
  font-weight: 700;
  color: var(--muted);
  letter-spacing: 0;
}
.big.over .big-unit {
  color: var(--bad);
}
.sub {
  font-size: 15px;
  color: var(--muted);
  font-weight: 500;
}
.sub b {
  color: var(--text);
  font-weight: 700;
}
.meta {
  margin-top: 8px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  padding: 5px 11px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-alt);
}
.chip.warn {
  color: var(--warn);
  border-color: color-mix(in srgb, var(--warn) 35%, var(--line));
}
.chip ha-icon {
  --mdc-icon-size: 14px;
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.chip ha-icon.bad-ico {
  color: var(--bad);
}

@media (max-width: 560px) {
  .hero { flex-wrap: nowrap; gap: 16px; padding: 20px 16px; }
  .ring { width: 104px; height: 104px; }
  .ring .pct b { font-size: 25px; }
  .ring .pct span { font-size: 10px; }
  .hero-main { flex: 1 1 0; }
  .big { font-size: 38px; }
  .big-unit { font-size: 17px; }
  .meta { gap: 6px; }
}

/* groups */
.group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ghead {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 0 4px;
}
.ghead h2 {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text);
}
.ghead .count {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}
.ghead .tot {
  margin-left: auto;
  font-size: 13px;
  font-weight: 700;
}
.tot.bad {
  color: var(--bad);
}
.tot.good {
  color: var(--good);
}
.tot.mut {
  color: var(--muted);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 12px;
}

/* cards */
.card {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}
.card.over {
  border-color: var(--line-over);
}
.card.over::before {
  content: "";
  position: absolute;
  left: 0;
  top: 14px;
  bottom: 14px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--bad);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ico {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  flex: none;
  background: color-mix(in srgb, var(--c) 14%, transparent);
  color: var(--c);
}
.ico ha-icon {
  --mdc-icon-size: 20px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.name {
  font-size: 15px;
  font-weight: 700;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
}
.amt {
  margin-left: auto;
  text-align: right;
  line-height: 1.05;
  flex: none;
}
.amt b {
  display: block;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
}
.amt span {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}
.card.over .amt b,
.card.over .amt span {
  color: var(--bad);
}
.track {
  height: 7px;
  border-radius: 999px;
  background: var(--track);
  overflow: hidden;
}
.fill {
  height: 100%;
  border-radius: 999px;
  background: var(--c);
}
.foot {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}

/* not used */
.chips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
}
.mini {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface-mini);
}
.mini .ico {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  --c: var(--mini-ico);
}
.mini .ico ha-icon {
  --mdc-icon-size: 16px;
  width: 16px;
  height: 16px;
}
.mini .t {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.15;
}
.mini .t b {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
}
.mini .t span {
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
}
.card, .mini {
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.card:hover, .mini:hover {
  border-color: color-mix(in srgb, var(--muted) 45%, var(--line));
  background: var(--hero-glow);
}
.card:focus-visible, .mini:focus-visible {
  outline: 2px solid var(--muted);
  outline-offset: 2px;
}
.chev {
  color: var(--muted);
  font-size: 18px;
  line-height: 1;
  font-weight: 600;
  opacity: 0.7;
  flex: none;
  margin-left: 2px;
}
.mini .chev {
  margin-left: auto;
  font-size: 16px;
}

/* modal */
.modal-bg {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(8, 11, 14, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal {
  width: 100%;
  max-width: 520px;
  max-height: min(82vh, 640px);
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
  color: var(--text);
}
.m-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--line);
}
.m-titles {
  min-width: 0;
  flex: 1;
}
.m-title {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  color: var(--text);
  letter-spacing: -0.01em;
}
.m-sub {
  margin-top: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
}
.m-close {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--surface-alt);
  color: var(--muted);
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  flex: none;
}
.m-close:hover {
  color: var(--text);
  border-color: color-mix(in srgb, var(--muted) 45%, var(--line));
}
.m-body {
  overflow-y: auto;
  padding: 8px 20px;
  flex: 1 1 auto;
}
.m-empty {
  padding: 28px 4px;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
  font-weight: 500;
}
.tx-list {
  display: flex;
  flex-direction: column;
}
.tx-item {
  border-bottom: 1px solid var(--line);
}
.tx-item:last-child {
  border-bottom: none;
}
.tx-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  font-size: 14px;
}
.tx-date {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  width: 50px;
  flex: none;
}
.tx-merch {
  color: var(--text);
  font-weight: 600;
  min-width: 0;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tx-amt {
  color: var(--text);
  font-weight: 700;
  flex: none;
  text-align: right;
}
.tx-amt.refund {
  color: var(--good);
}
.tx-edit {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--surface-alt);
  color: var(--text);
  min-width: 36px;
  min-height: 36px;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: inline-grid;
  place-items: center;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  flex: none;
}
.tx-edit:hover {
  border-color: color-mix(in srgb, var(--muted) 45%, var(--line));
  background: var(--hero-glow);
}
.tx-edit[aria-expanded="true"] {
  border-color: color-mix(in srgb, var(--warn) 55%, var(--line));
  background: var(--hero-glow);
}
.tx-queued {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  font-weight: 700;
  color: var(--warn);
  background: color-mix(in srgb, var(--warn) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--warn) 35%, var(--line));
  border-radius: 999px;
  padding: 4px 10px;
  white-space: nowrap;
  flex: none;
  max-width: 170px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tx-editor {
  margin: 2px 0 12px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface-alt);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ed-lbl {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}
.ed-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ed-cat {
  appearance: none;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--text);
  border-radius: 999px;
  padding: 6px 11px;
  font-size: 12px;
  font-weight: 600;
  font-family: var(--font);
  cursor: pointer;
}
.ed-cat:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--good) 50%, var(--line));
  background: var(--hero-glow);
}
.ed-note-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.ed-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 36px;
  padding: 0 11px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);
  font-size: 13px;
  font-family: var(--font);
}
.ed-input::placeholder {
  color: var(--muted);
}
.ed-input:focus {
  outline: none;
  border-color: color-mix(in srgb, var(--good) 55%, var(--line));
}
.ed-send, .ed-cancel {
  appearance: none;
  border: 1px solid var(--line);
  border-radius: 10px;
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 700;
  font-family: var(--font);
  cursor: pointer;
  flex: none;
}
.ed-send {
  background: color-mix(in srgb, var(--good) 18%, var(--surface));
  border-color: color-mix(in srgb, var(--good) 45%, var(--line));
  color: var(--text);
}
.ed-send:hover:not(:disabled) {
  background: color-mix(in srgb, var(--good) 28%, var(--surface));
}
.ed-cancel {
  background: transparent;
  color: var(--muted);
}
.ed-cancel:hover:not(:disabled) {
  color: var(--text);
  border-color: color-mix(in srgb, var(--muted) 45%, var(--line));
}
.ed-foot {
  display: flex;
  justify-content: flex-end;
}
.ed-cat:disabled, .ed-send:disabled, .ed-cancel:disabled, .ed-input:disabled {
  opacity: 0.5;
  cursor: default;
}
.m-foot {
  padding: 12px 20px 16px;
  border-top: 1px solid var(--line);
  background: var(--surface-alt);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.m-foot-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.m-foot-row span {
  color: var(--muted);
  font-weight: 600;
}
.m-note, .m-queued-note {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.35;
}
.toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%) translateY(12px);
  z-index: 1001;
  max-width: min(92vw, 440px);
  padding: 10px 16px;
  border-radius: 999px;
  background: var(--hero-glow);
  border: 1px solid color-mix(in srgb, var(--good) 45%, var(--line));
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease;
  text-align: center;
}
.toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
.toast.err {
  border-color: color-mix(in srgb, var(--bad) 55%, var(--line));
  color: var(--bad);
}
`;

if (!customElements.get("budget-card")) customElements.define("budget-card", BudgetCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "budget-card",
  name: "Budget",
  description: "Monthly variable spending against caps",
});
})();
