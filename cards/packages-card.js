// Packages card for Home Assistant: compact incoming-package tracker backed by
// todo.packages. Matches Home Assistant's default light and dark themes.
(() => {
const DEFAULT_ENTITY = "todo.packages";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 86400000;
const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE_PX = 10;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const KNOWN_KEYS = new Set([
  "status",
  "seller",
  "shipper",
  "order",
  "tracking",
  "carrier",
  "eta",
  "live",
  "suggest",
  "updated",
]);

const parseDescription = (desc) => {
  const out = {};
  if (!desc || typeof desc !== "string") return out;
  const lines = desc.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = /^([A-Za-z][A-Za-z0-9 _-]*?)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].trim().toLowerCase();
    if (!KNOWN_KEYS.has(key)) continue;
    out[key] = m[2].trim();
  }
  return out;
};

const parseLive = (val) => {
  const s = String(val ?? "").trim().toLowerCase();
  if (!s) return false;
  return !/^(?:no|false|0|off|none)$/i.test(s);
};

const parseSuggest = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  const idx = raw.indexOf("|");
  if (idx === -1) return null;
  const uid = raw.slice(0, idx).trim();
  const name = raw.slice(idx + 1).trim();
  if (!uid || !name) return null;
  return { uid, name };
};

const parseLocalDate = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]);
    const d = Number(dateOnly[3]);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) return dt;
    return null;
  }
  const spaceDt = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (spaceDt) {
    const y = Number(spaceDt[1]);
    const m = Number(spaceDt[2]);
    const d = Number(spaceDt[3]);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) return dt;
    return null;
  }
  const dt = new Date(s);
  if (isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
};

const localToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

const dayDiff = (fromDate, toDate) => {
  const a = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const b = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((b - a) / DAY_MS);
};

const normalizeStatus = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return { key: "ordered", label: "Ordered", cls: "status-ordered" };
  if (/\bdelivered\b/i.test(s)) {
    return { key: "delivered", label: "Delivered", cls: "status-delivered" };
  }
  if (/\bout\s+for\s+delivery\b/i.test(s)) {
    return { key: "out_for_delivery", label: "Out for Delivery", cls: "status-out" };
  }
  if (/\b(?:exception|problem|delay(?:ed|s)?|failed|undeliverable|return(?:ed|ing|s)?|held|lost|damaged)\b/i.test(s)) {
    return { key: "problem", label: "Problem", cls: "status-problem" };
  }
  if (/\b(?:shipped|in\s+transit|transit|label|picked\s+up|accepted|departed|arrived)\b/i.test(s)) {
    return { key: "shipped", label: "Shipped", cls: "status-shipped" };
  }
  return { key: "ordered", label: "Ordered", cls: "status-ordered" };
};

const inferCarrier = (carrierRaw, trackingRaw) => {
  const c = String(carrierRaw || "").trim();
  if (c) {
    if (/\busps\b|u\.?s\.?\s*postal/i.test(c)) return "usps";
    if (/\bups\b|united\s+parcel/i.test(c)) return "ups";
    if (/fed\s*ex|federal\s+express/i.test(c)) return "fedex";
    if (/\bdhl\b/i.test(c)) return "dhl";
    if (/amazon|amzl/i.test(c)) return "amazon";
  }
  const compact = String(trackingRaw || "").replace(/[\s-]+/g, "");
  if (compact) {
    if (/^1Z[0-9A-Z]+$/i.test(compact)) return "ups";
    if (/^(?:92|93|94|95)\d{18,22}$/.test(compact)) return "usps";
    if (/^(?:\d{12}|\d{15})$/.test(compact)) return "fedex";
  }
  return "";
};

const trackingUrlFor = (meta) => {
  const tracking = String(meta.tracking || "").trim();
  const order = String(meta.order || "").trim();
  const carrier = inferCarrier(meta.carrier, tracking);
  if (tracking) {
    const enc = encodeURIComponent(tracking);
    if (carrier === "usps") return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${enc}`;
    if (carrier === "ups") return `https://www.ups.com/track?tracknum=${enc}`;
    if (carrier === "fedex") return `https://www.fedex.com/fedextrack/?trknbr=${enc}`;
    if (carrier === "dhl") return `https://www.dhl.com/us-en/home/tracking/tracking-express.html?submit=1&tracking-id=${enc}`;
  }
  const isAmazon = carrier === "amazon" || /amazon/i.test(String(meta.seller || ""));
  if (isAmazon && order) {
    return `https://www.amazon.com/gp/your-account/order-details?orderID=${encodeURIComponent(order)}`;
  }
  return null;
};

const carrierChipText = (meta) => {
  const carrier = String(meta.carrier || "").trim();
  const seller = String(meta.seller || "").trim();
  const shipper = String(meta.shipper || "").trim();
  const base = carrier || seller;
  const tracking = String(meta.tracking || "").trim();
  const last4 = tracking ? tracking.slice(-4) : "";
  let main = "";
  if (base && last4) main = `${base} ···${last4}`;
  else if (base) main = base;
  else if (last4) main = `···${last4}`;
  if (!seller && shipper) {
    return main ? `${main} · from ${shipper}` : `from ${shipper}`;
  }
  return main;
};

const linkTargetSub = (meta, carrierChip) => {
  const seller = String(meta.seller || "").trim();
  const carrier = String(meta.carrier || "").trim();
  if (seller && carrier) {
    return carrierChip ? `${seller} · ${carrierChip}` : `${seller} · ${carrier}`;
  }
  return carrierChip || seller || "";
};

const dayChipFor = (etaDate, today, isDelivered) => {
  if (!etaDate) return null;
  const diff = dayDiff(today, etaDate);
  if (diff < 0) {
    if (!isDelivered) return { label: `Late · ${DAYS[etaDate.getDay()]}`, late: true };
    return { label: `${MONTHS[etaDate.getMonth()]} ${etaDate.getDate()}`, late: false };
  }
  if (diff === 0) return { label: "Today", late: false };
  if (diff === 1) return { label: "Tomorrow", late: false };
  if (diff <= 6) return { label: DAYS[etaDate.getDay()], late: false };
  return { label: `${MONTHS[etaDate.getMonth()]} ${etaDate.getDate()}`, late: false };
};

class PackagesCard extends HTMLElement {
  setConfig(config) {
    const prevEntity = this._entity();
    this._config = config || {};
    if (this._hass) {
      if (prevEntity !== this._entity()) {
        this._unsubscribe();
        this._lastStateSig = this._stateSig(this._hass);
        this._items = [];
        this._activeUid = null;
        this._activeMode = null;
        this._editOriginal = "";
        this._editDraft = "";
        this._savingUid = null;
        this._linkingUid = null;
        this._suppressClickUid = null;
        this._subscribe();
        this._loadItems();
      }
      this._render();
    }
  }

  getCardSize() {
    return Math.max(2, Math.min(8, (this._visibleCount || 0) + 1));
  }

  _entity() {
    return (this._config && this._config.entity) || DEFAULT_ENTITY;
  }

  _title() {
    return (this._config && typeof this._config.title === "string") ? this._config.title.trim() : "";
  }

  _stateSig(hass) {
    const st = hass && hass.states && hass.states[this._entity()];
    if (!st) return "";
    return `${st.state ?? ""}|${st.last_updated ?? ""}|${st.last_changed ?? ""}`;
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    const sig = this._stateSig(hass);
    if (first) {
      this._lastStateSig = sig;
      this._init();
    } else if (sig !== this._lastStateSig) {
      this._lastStateSig = sig;
      this._loadItems();
    }
  }

  connectedCallback() {
    this._bindDocKey();
    if (this._hass && !this._sub) this._subscribe();
  }

  disconnectedCallback() {
    this._unsubscribe();
    this._clearLongPress();
    this._unbindDocKey();
  }

  _bindDocKey() {
    if (this._docKeyBound || !this._onKeyDown) return;
    const doc = this.ownerDocument || document;
    if (doc && typeof doc.addEventListener === "function") {
      doc.addEventListener("keydown", this._onKeyDown);
      this._docKeyBound = true;
    }
  }

  _unbindDocKey() {
    if (!this._docKeyBound || !this._onKeyDown) return;
    const doc = this.ownerDocument || document;
    if (doc && typeof doc.removeEventListener === "function") {
      doc.removeEventListener("keydown", this._onKeyDown);
    }
    this._docKeyBound = false;
  }

  _init() {
    this._items = [];
    this._visibleCount = 0;
    this._loadSeq = 0;
    this._sub = null;
    this._subToken = null;
    this._activeUid = null;
    this._activeMode = null;
    this._editOriginal = "";
    this._editDraft = "";
    this._savingUid = null;
    this._linkingUid = null;
    this._focusRename = false;
    this._lpTimer = null;
    this._lp = null;
    this._suppressClickUid = null;
    this._docKeyBound = false;
    this._onKeyDown = (e) => {
      if (e.key === "Escape" && this._activeUid && !this._savingUid && !this._linkingUid) {
        e.preventDefault();
        this._closeRowMode();
      }
    };
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("keydown", this._onKeyDown);
    }
    if (this.isConnected) this._bindDocKey();
    this._render();
    this._loadItems();
    this._subscribe();
  }

  async _loadItems() {
    const conn = this._hass && this._hass.connection;
    if (!conn || typeof conn.sendMessagePromise !== "function") return;
    const seq = ++this._loadSeq;
    const entityId = this._entity();
    try {
      const res = await conn.sendMessagePromise({ type: "todo/item/list", entity_id: entityId });
      if (seq !== this._loadSeq || entityId !== this._entity()) return;
      this._items = (res && Array.isArray(res.items)) ? res.items : [];
      this._render();
    } catch (e) {
      // Ignore transient load failures; subscription or next state update will retry.
    }
  }

  _subscribe() {
    const conn = this._hass && this._hass.connection;
    if (!conn || typeof conn.subscribeMessage !== "function" || this._sub) return;
    const token = {};
    this._subToken = token;
    const entityId = this._entity();
    this._sub = conn.subscribeMessage(
      (msg) => {
        if (this._subToken !== token || entityId !== this._entity()) return;
        this._loadSeq++;
        this._items = (msg && Array.isArray(msg.items)) ? msg.items : [];
        this._render();
      },
      { type: "todo/item/subscribe", entity_id: entityId }
    );
  }

  _unsubscribe() {
    this._subToken = null;
    const sub = this._sub;
    this._sub = null;
    if (sub) {
      Promise.resolve(sub)
        .then((unsub) => { if (typeof unsub === "function") unsub(); })
        .catch(() => {});
    }
  }

  _toast(message) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", {
        detail: { message, duration: 4000 },
        bubbles: true,
        composed: true,
      })
    );
  }

  _clearLongPress() {
    if (this._lpTimer) {
      clearTimeout(this._lpTimer);
      this._lpTimer = null;
    }
    this._lp = null;
  }

  _openMenu(uid) {
    this._activeUid = uid;
    this._activeMode = "menu";
    this._editOriginal = "";
    this._editDraft = "";
    this._savingUid = null;
    this._focusRename = false;
    this._render();
  }

  _openRename(uid, currentName) {
    this._activeUid = uid;
    this._activeMode = "rename";
    this._editOriginal = String(currentName ?? "");
    this._editDraft = String(currentName ?? "");
    this._savingUid = null;
    this._focusRename = true;
    this._render();
  }

  _openLinkPicker(uid) {
    this._activeUid = uid;
    this._activeMode = "link";
    this._editOriginal = "";
    this._editDraft = "";
    this._savingUid = null;
    this._focusRename = false;
    this._render();
  }

  _closeRowMode() {
    if (!this._activeUid && !this._activeMode) return;
    this._activeUid = null;
    this._activeMode = null;
    this._editOriginal = "";
    this._editDraft = "";
    this._savingUid = null;
    this._suppressClickUid = null;
    this._focusRename = false;
    this._render();
  }

  async _saveRename(uid) {
    if (this._savingUid) return;
    const input = this.shadowRoot && this.shadowRoot.querySelector(".rename-input");
    const raw = input ? input.value : this._editDraft;
    const nextName = String(raw ?? "").trim();
    if (!nextName) {
      this._toast("Name can't be empty");
      return;
    }
    if (nextName === this._editOriginal.trim()) {
      this._closeRowMode();
      return;
    }
    this._savingUid = uid;
    this._editDraft = nextName;
    this._render();
    try {
      await this._hass.callService("todo", "update_item", {
        entity_id: this._entity(),
        item: uid,
        rename: nextName,
      });
      this._items = (this._items || []).map((it) =>
        it && String(it.uid || it.summary || "") === uid ? { ...it, summary: nextName } : it
      );
      this._toast(`✓ Renamed to ${nextName}`);
      this._closeRowMode();
    } catch (e) {
      this._savingUid = null;
      const err = (e && e.message) ? e.message : String(e || "Unknown error");
      this._toast(`⚠️ Couldn't rename: ${err}`);
      this._render();
    }
  }

  async _linkPackages(fromUid, toUid) {
    if (this._linkingUid || !fromUid || !toUid) return;
    const conn = this._hass && this._hass.connection;
    if (!conn || typeof conn.sendMessagePromise !== "function") {
      this._toast("⚠️ Couldn't link: No connection");
      return;
    }
    this._linkingUid = fromUid;
    this._render();
    try {
      const res = await conn.sendMessagePromise({
        type: "call_service",
        domain: "script",
        service: "package_link",
        service_data: { from_uid: fromUid, to_uid: toUid },
        return_response: true,
      });
      const out = (res && typeof res === "object" && "response" in res) ? res.response : res;
      if (!out || out.ok !== true) {
        const err = (out && out.error) || "Unknown error";
        this._linkingUid = null;
        this._toast(`⚠️ Couldn't link: ${err}`);
        this._render();
        return;
      }
      this._linkingUid = null;
      this._items = (this._items || []).filter(
        (it) => !it || String(it.uid || it.summary || "") !== fromUid
      );
      const summary = out.summary || "Linked packages";
      this._toast(`✓ ${summary}`);
      if (this._activeUid === fromUid) {
        this._closeRowMode();
      } else {
        this._render();
      }
    } catch (e) {
      this._linkingUid = null;
      const err = (e && e.message) ? e.message : String(e || "Unknown error");
      this._toast(`⚠️ Couldn't link: ${err}`);
      this._render();
    }
  }

  _buildRows() {
    const today = localToday();
    const rows = [];
    for (const item of this._items || []) {
      if (!item || typeof item !== "object") continue;
      const isCompleted = item.status === "completed";
      const isActive = item.status === "needs_action";
      if (!isCompleted && !isActive) continue;

      const meta = parseDescription(item.description);
      let deliveredToday = false;
      if (isCompleted) {
        const doneDate = parseLocalDate(meta.updated) || parseLocalDate(item.completed);
        if (!doneDate || dayDiff(today, doneDate) !== 0) continue;
        deliveredToday = true;
      }

      const norm = normalizeStatus(meta.status);
      const status = deliveredToday
        ? { key: "delivered_today", label: "Delivered Today", cls: "status-delivered-today" }
        : norm;
      const isDelivered = deliveredToday || norm.key === "delivered";
      const etaDate = parseLocalDate(meta.eta) || parseLocalDate(item.due);
      const uid = String(item.uid || item.summary || "");
      const name = String(item.summary || "");

      const carrierChip = carrierChipText(meta);

      rows.push({
        uid,
        name,
        deliveredToday,
        statusKey: status.key,
        statusLabel: status.label,
        statusCls: status.cls,
        carrierChip,
        linkSub: linkTargetSub(meta, carrierChip),
        dayChip: dayChipFor(etaDate, today, isDelivered),
        etaMs: etaDate ? etaDate.getTime() : Infinity,
        live: parseLive(meta.live),
        url: trackingUrlFor(meta),
        suggest: parseSuggest(meta.suggest),
      });
    }

    const openUids = new Set(rows.filter((r) => !r.deliveredToday).map((r) => r.uid));
    for (const r of rows) {
      r.matchedSuggest = (
        !r.deliveredToday &&
        /^unknown/i.test(r.name.trim()) &&
        r.suggest &&
        r.suggest.uid !== r.uid &&
        openUids.has(r.suggest.uid)
      ) ? r.suggest : null;
    }

    rows.sort((a, b) => {
      const delDiff = (a.deliveredToday ? 1 : 0) - (b.deliveredToday ? 1 : 0);
      if (delDiff !== 0) return delDiff;
      const outDiff = (a.statusKey === "out_for_delivery" ? 0 : 1) - (b.statusKey === "out_for_delivery" ? 0 : 1);
      if (outDiff !== 0) return outDiff;
      const liveDiff = (a.live ? 0 : 1) - (b.live ? 0 : 1);
      if (liveDiff !== 0) return liveDiff;
      if (a.etaMs !== b.etaMs) return a.etaMs - b.etaMs;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });

    return rows;
  }

  _render() {
    if (!this.shadowRoot) return;

    // Preserve live rename input state across push-triggered re-renders
    const prevInput = this.shadowRoot.querySelector(".rename-input");
    let restoreFocus = this._focusRename;
    let selStart = null;
    let selEnd = null;
    if (prevInput && this._activeUid && this._activeMode === "rename") {
      this._editDraft = prevInput.value;
      if (this.shadowRoot.activeElement === prevInput) {
        restoreFocus = true;
        try {
          selStart = prevInput.selectionStart;
          selEnd = prevInput.selectionEnd;
        } catch (e) {}
      }
    }
    this._focusRename = false;

    const rows = this._buildRows();
    this._visibleCount = rows.length;
    const openRows = rows.filter((r) => !r.deliveredToday);
    const activeCount = openRows.length;
    const rowByUid = new Map(rows.map((r) => [r.uid, r]));

    const title = this._title();
    const headHtml = title
      ? `<div class="card-head"><h2 class="card-title">${esc(title)}</h2>${activeCount > 0 ? `<span class="count-chip">${activeCount} on the way</span>` : ""}</div>`
      : "";

    let bodyHtml = "";
    if (!rows.length) {
      bodyHtml = `<div class="empty"><ha-icon class="empty-icon" icon="mdi:package-variant"></ha-icon><span>No Packages on the Way</span></div>`;
    } else {
      bodyHtml = `<div class="pkg-list">${rows.map((r) => {
        if (this._activeUid === r.uid && this._activeMode === "rename") {
          const saving = this._savingUid === r.uid;
          return `<div class="pkg-rename" data-uid="${esc(r.uid)}"><input class="rename-input" type="text" value="${esc(this._editDraft)}" aria-label="Rename Package" ${saving ? "disabled" : ""}><div class="rename-actions"><button class="rename-btn save" type="button" data-rename-save="${esc(r.uid)}" ${saving ? "disabled" : ""}>Save</button><button class="rename-btn cancel" type="button" data-rename-cancel="${esc(r.uid)}" ${saving ? "disabled" : ""}>Cancel</button></div></div>`;
        }
        if (this._activeUid === r.uid && this._activeMode === "menu") {
          return `<div class="pkg-menu" data-uid="${esc(r.uid)}"><span class="pkg-name">${esc(r.name)}</span><div class="menu-actions"><button class="menu-btn primary" type="button" data-menu-rename="${esc(r.uid)}">Rename</button><button class="menu-btn" type="button" data-menu-link="${esc(r.uid)}">Link To…</button><button class="menu-btn cancel" type="button" data-menu-cancel="${esc(r.uid)}">Cancel</button></div></div>`;
        }
        if (this._activeUid === r.uid && this._activeMode === "link") {
          const targets = openRows.filter((t) => t.uid !== r.uid);
          const linking = this._linkingUid === r.uid;
          const targetsHtml = targets.length
            ? targets.map((t) =>
                `<button class="link-opt-btn" type="button" data-link-from="${esc(r.uid)}" data-link-to="${esc(t.uid)}" ${linking ? "disabled" : ""}><span class="link-opt-name">${esc(t.name)}</span>${t.linkSub ? `<span class="link-opt-sub">${esc(t.linkSub)}</span>` : ""}</button>`
              ).join("")
            : `<div class="link-empty">No other open packages to link.</div>`;
          return `<div class="pkg-link-picker" data-uid="${esc(r.uid)}"><div class="link-picker-head">Link “${esc(r.name)}” To</div><div class="link-opt-list">${targetsHtml}</div><div class="link-picker-actions"><button class="menu-btn cancel" type="button" data-link-cancel="${esc(r.uid)}" ${linking ? "disabled" : ""}>Cancel</button></div></div>`;
        }
        const chips = [
          `<span class="chip status-chip ${r.statusCls}">${esc(r.statusLabel)}</span>`,
        ];
        if (r.carrierChip) {
          chips.push(`<span class="chip carrier-chip">${esc(r.carrierChip)}</span>`);
        }
        if (r.dayChip) {
          chips.push(`<span class="chip day-chip${r.dayChip.late ? " late" : ""}">${esc(r.dayChip.label)}</span>`);
        }
        if (r.live) {
          chips.push(`<span class="chip badge-live">LIVE</span>`);
        }
        const cls = [
          "pkg-row",
          r.url ? "has-link" : "no-link",
          r.deliveredToday ? "delivered-today" : "",
        ].filter(Boolean).join(" ");
        const rowHtml = `<button type="button" class="${cls}" data-uid="${esc(r.uid)}"><span class="pkg-name">${esc(r.name)}</span><span class="pkg-chips">${chips.join("")}</span></button>`;
        if (r.matchedSuggest) {
          const linking = this._linkingUid === r.uid;
          return `<div class="pkg-item has-suggest" data-item-uid="${esc(r.uid)}">${rowHtml}<div class="pkg-suggest" data-suggest-for="${esc(r.uid)}"><span class="suggest-text">Maybe: ${esc(r.matchedSuggest.name)}?</span><button type="button" class="suggest-link-btn" data-suggest-link="${esc(r.uid)}" data-suggest-to="${esc(r.matchedSuggest.uid)}" ${linking ? "disabled" : ""}>Link</button></div></div>`;
        }
        return rowHtml;
      }).join("")}</div>`;
    }

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card>${headHtml}${bodyHtml}</ha-card>`;

    // Bind row events
    this.shadowRoot.querySelectorAll(".pkg-row").forEach((btn) => {
      const uid = btn.dataset.uid;
      const pkg = rowByUid.get(uid);
      if (!pkg) return;

      btn.addEventListener("pointerdown", (e) => {
        if (typeof e.button === "number" && e.button !== 0) return;
        this._clearLongPress();
        const x = typeof e.clientX === "number" ? e.clientX : 0;
        const y = typeof e.clientY === "number" ? e.clientY : 0;
        this._lp = { uid, x, y };
        this._lpTimer = setTimeout(() => {
          this._lpTimer = null;
          if (!this._lp || this._lp.uid !== uid) return;
          this._lp = null;
          this._suppressClickUid = uid;
          this._openMenu(uid);
        }, LONG_PRESS_MS);
      });

      btn.addEventListener("pointermove", (e) => {
        if (!this._lpTimer || !this._lp || this._lp.uid !== uid) return;
        const x = typeof e.clientX === "number" ? e.clientX : 0;
        const y = typeof e.clientY === "number" ? e.clientY : 0;
        if (Math.hypot(x - this._lp.x, y - this._lp.y) > MOVE_TOLERANCE_PX) {
          this._clearLongPress();
        }
      });

      const cancelPress = () => this._clearLongPress();
      btn.addEventListener("pointerup", cancelPress);
      btn.addEventListener("pointercancel", cancelPress);
      btn.addEventListener("pointerleave", cancelPress);

      btn.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        this._clearLongPress();
        this._suppressClickUid = uid;
        this._openMenu(uid);
      });

      btn.addEventListener("click", (e) => {
        if (this._suppressClickUid === uid) {
          this._suppressClickUid = null;
          e.preventDefault();
          return;
        }
        this._suppressClickUid = null;
        if (this._activeUid === uid) return;
        if (pkg.url) {
          window.open(pkg.url, "_blank", "noopener");
        } else {
          this._toast("No Tracking Link for This Package");
        }
      });
    });

    // Bind suggestion Link buttons
    this.shadowRoot.querySelectorAll("[data-suggest-link]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        this._linkPackages(btn.dataset.suggestLink, btn.dataset.suggestTo);
      });
    });

    // Bind inline action bar events
    if (this._activeUid && this._activeMode === "menu") {
      const uid = this._activeUid;
      const pkg = rowByUid.get(uid);
      const renameBtn = this.shadowRoot.querySelector("[data-menu-rename]");
      const linkBtn = this.shadowRoot.querySelector("[data-menu-link]");
      const cancelBtn = this.shadowRoot.querySelector("[data-menu-cancel]");
      if (renameBtn && pkg) renameBtn.addEventListener("click", () => this._openRename(uid, pkg.name));
      if (linkBtn) linkBtn.addEventListener("click", () => this._openLinkPicker(uid));
      if (cancelBtn) cancelBtn.addEventListener("click", () => this._closeRowMode());
    }

    // Bind inline link picker events
    if (this._activeUid && this._activeMode === "link") {
      this.shadowRoot.querySelectorAll("[data-link-to]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._linkPackages(btn.dataset.linkFrom, btn.dataset.linkTo);
        });
      });
      const cancelBtn = this.shadowRoot.querySelector("[data-link-cancel]");
      if (cancelBtn) cancelBtn.addEventListener("click", () => this._closeRowMode());
    }

    // Bind inline rename events
    const renameInput = this.shadowRoot.querySelector(".rename-input");
    if (renameInput && this._activeUid && this._activeMode === "rename") {
      const editUid = this._activeUid;
      renameInput.addEventListener("input", () => {
        this._editDraft = renameInput.value;
      });
      renameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this._saveRename(editUid);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          this._closeRowMode();
        }
      });
      const saveBtn = this.shadowRoot.querySelector("[data-rename-save]");
      const cancelBtn = this.shadowRoot.querySelector("[data-rename-cancel]");
      if (saveBtn) saveBtn.addEventListener("click", () => this._saveRename(editUid));
      if (cancelBtn) cancelBtn.addEventListener("click", () => this._closeRowMode());

      if (restoreFocus && !renameInput.disabled) {
        renameInput.focus();
        try {
          if (selStart !== null && selEnd !== null) {
            renameInput.setSelectionRange(selStart, selEnd);
          } else {
            const len = renameInput.value.length;
            renameInput.setSelectionRange(len, len);
          }
        } catch (e) {}
      }
    }
  }
}

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
}
ha-card {
  display: block;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  border-radius: var(--ha-card-border-radius, 12px);
  padding: 12px 14px;
  box-sizing: border-box;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.card-title {
  margin: 0;
  font-size: 1em;
  font-weight: 700;
  line-height: 1.3;
  color: var(--primary-text-color, #212121);
}
.count-chip {
  display: inline-flex;
  align-items: center;
  font-size: 0.78em;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--secondary-background-color, #f5f5f5);
  color: var(--secondary-text-color, #727272);
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  white-space: nowrap;
}
.pkg-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pkg-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--secondary-background-color, #f5f5f5);
  color: var(--primary-text-color, #212121);
  font: inherit;
  text-align: left;
  box-sizing: border-box;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.pkg-row.has-link {
  cursor: pointer;
}
.pkg-row.has-link:hover {
  border-color: var(--primary-color, #03a9f4);
}
.pkg-row.no-link {
  cursor: default;
}
.pkg-row.delivered-today {
  opacity: 0.65;
  background: transparent;
}
.pkg-row:focus-visible {
  outline: 2px solid var(--primary-color, #03a9f4);
  outline-offset: 2px;
}
.pkg-name {
  display: block;
  width: 100%;
  font-size: 0.94em;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--primary-text-color, #212121);
}
.pkg-row.delivered-today .pkg-name {
  color: var(--secondary-text-color, #727272);
}
.pkg-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  width: 100%;
}
.chip {
  display: inline-flex;
  align-items: center;
  font-size: 0.76em;
  font-weight: 600;
  line-height: 1.25;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;
  border: 1px solid transparent;
}
.chip.status-ordered {
  border-color: var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--secondary-text-color, #727272);
}
.chip.status-shipped {
  border-color: var(--primary-color, #03a9f4);
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-color, #03a9f4);
}
.chip.status-out {
  background: var(--success-color, #2e7d32);
  border-color: var(--success-color, #2e7d32);
  color: #fff;
}
.chip.status-problem {
  background: var(--error-color, #db4437);
  border-color: var(--error-color, #db4437);
  color: #fff;
}
.chip.status-delivered,
.chip.status-delivered-today {
  border-color: var(--divider-color, rgba(0, 0, 0, 0.12));
  background: transparent;
  color: var(--secondary-text-color, #727272);
}
.chip.carrier-chip {
  border-color: var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--secondary-text-color, #727272);
  font-weight: 500;
}
.chip.day-chip {
  border-color: var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
}
.chip.day-chip.late {
  border-color: var(--warning-color, #f57c00);
  color: var(--warning-color, #f57c00);
  font-weight: 700;
}
.chip.badge-live {
  background: var(--error-color, #db4437);
  border-color: var(--error-color, #db4437);
  color: #fff;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.pkg-rename {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--primary-color, #03a9f4);
  background: var(--secondary-background-color, #f5f5f5);
  box-sizing: border-box;
}
.rename-input {
  flex: 1 1 160px;
  min-width: 0;
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  font: inherit;
  box-sizing: border-box;
}
.rename-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}
.rename-btn {
  min-height: 44px;
  min-width: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  font: inherit;
  font-size: 0.88em;
  font-weight: 600;
  cursor: pointer;
}
.rename-btn.save {
  background: var(--primary-color, #03a9f4);
  border-color: var(--primary-color, #03a9f4);
  color: #fff;
}
.rename-btn.cancel {
  color: var(--secondary-text-color, #727272);
}
.rename-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.pkg-item.has-suggest {
  display: flex;
  flex-direction: column;
  border-radius: 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--secondary-background-color, #f5f5f5);
  overflow: hidden;
  transition: border-color 0.15s ease;
}
.pkg-item.has-suggest .pkg-row {
  border: none;
  border-radius: 0;
  background: transparent;
  padding-bottom: 6px;
}
.pkg-item.has-suggest .pkg-row.has-link:hover {
  border-color: transparent;
}
.pkg-suggest {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 10px 8px 12px;
  border-top: 1px dashed var(--divider-color, rgba(0, 0, 0, 0.12));
}
.suggest-text {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.84em;
  color: var(--secondary-text-color, #727272);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.suggest-link-btn {
  flex: 0 0 auto;
  min-height: 44px;
  min-width: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--primary-color, #03a9f4);
  background: var(--primary-color, #03a9f4);
  color: #fff;
  font: inherit;
  font-size: 0.86em;
  font-weight: 600;
  cursor: pointer;
  box-sizing: border-box;
}
.suggest-link-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.pkg-menu,
.pkg-link-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--primary-color, #03a9f4);
  background: var(--secondary-background-color, #f5f5f5);
  box-sizing: border-box;
}
.menu-actions,
.link-picker-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.menu-btn {
  min-height: 44px;
  min-width: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  font: inherit;
  font-size: 0.88em;
  font-weight: 600;
  cursor: pointer;
  box-sizing: border-box;
}
.menu-btn.primary {
  background: var(--primary-color, #03a9f4);
  border-color: var(--primary-color, #03a9f4);
  color: #fff;
}
.menu-btn.cancel {
  color: var(--secondary-text-color, #727272);
}
.menu-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.link-picker-head {
  font-size: 0.86em;
  font-weight: 700;
  color: var(--primary-text-color, #212121);
}
.link-opt-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.link-opt-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 2px;
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
  font: inherit;
  text-align: left;
  cursor: pointer;
  box-sizing: border-box;
}
.link-opt-btn:hover:not(:disabled) {
  border-color: var(--primary-color, #03a9f4);
}
.link-opt-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.link-opt-name {
  display: block;
  width: 100%;
  font-size: 0.9em;
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.link-opt-sub {
  display: block;
  width: 100%;
  font-size: 0.78em;
  color: var(--secondary-text-color, #727272);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.link-empty {
  font-size: 0.86em;
  color: var(--secondary-text-color, #727272);
  padding: 4px 0;
}
.suggest-link-btn:focus-visible,
.menu-btn:focus-visible,
.link-opt-btn:focus-visible {
  outline: 2px solid var(--primary-color, #03a9f4);
  outline-offset: 2px;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px 12px;
  text-align: center;
  color: var(--secondary-text-color, #727272);
  font-size: 0.92em;
}
.empty-icon {
  --mdc-icon-size: 28px;
  opacity: 0.7;
}
`;

if (!customElements.get("packages-card")) customElements.define("packages-card", PackagesCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "packages-card",
  name: "Packages",
  description: "Track incoming packages from a Home Assistant to-do list",
});
})();
