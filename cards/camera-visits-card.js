// Camera Visits card for Home Assistant: grouped visitor log with live "Here Now" banner.
// Self-contained custom card reading a local_todo list via todo/item/list.
(() => {
const DEFAULT_ENTITY = "todo.camera_visits";
const DEFAULT_MAX = 30;
const SHOW_MORE_STEP = 30;
const DAY_MS = 86400000;
const WEEK_SEC = 7 * 86400;
const ACTIVE_WINDOW_SEC = 600;
const LONG_MIN = 30;
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const BANNER_KEYS = ["active", "start", "last", "count", "cams", "desc", "pic"];

const CAM_ICON_SVG =
  `<svg class="thumb-ph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>` +
  `<circle cx="12" cy="13" r="4"/>` +
  `</svg>`;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
const photoSrc = (url) => window.harPrivatePhotos.attr(url, esc);

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const isValidNum = (v) =>
  v !== undefined && v !== null && v !== "" && typeof v !== "boolean" && Number.isFinite(Number(v));

const dayDiff = (fromDate, toDate) => {
  const a = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const b = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((b - a) / DAY_MS);
};

const formatTime = (d) => {
  const h24 = d.getHours();
  const m = d.getMinutes();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const formatTimeRange = (startSec, endSec) => {
  const ds = new Date(startSec * 1000);
  if (!Number.isFinite(endSec) || endSec <= startSec) return formatTime(ds);
  const de = new Date(endSec * 1000);
  const sTime = formatTime(ds);
  const eTime = formatTime(de);
  if (sTime === eTime) return sTime;
  const sAmPm = ds.getHours() >= 12 ? "PM" : "AM";
  const eAmPm = de.getHours() >= 12 ? "PM" : "AM";
  if (sAmPm === eAmPm) {
    const h12 = ds.getHours() % 12 || 12;
    const m = String(ds.getMinutes()).padStart(2, "0");
    return `${h12}:${m} – ${eTime}`;
  }
  return `${sTime} – ${eTime}`;
};

const formatDuration = (mins) => {
  const val = Number(mins);
  if (!Number.isFinite(val) || val < 1) return "Under 1 min";
  const total = Math.round(val);
  if (total < 60) return `${total} min`;
  const hrs = Math.floor(total / 60);
  const rem = total % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
};

const formatDayHeader = (tSec, nowDate) => {
  const d = new Date(tSec * 1000);
  const diff = dayDiff(d, nowDate);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return `${DAYS_SHORT[d.getDay()]} ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
};

const localDayKey = (tSec) => {
  const d = new Date(tSec * 1000);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

const parseEntityTime = (st) => {
  if (!st) return null;
  if (st.attributes && isValidNum(st.attributes.timestamp)) {
    const ts = Number(st.attributes.timestamp);
    if (ts > 0) return ts > 1e12 ? ts / 1000 : ts;
  }
  const raw = st.state !== undefined && st.state !== null ? String(st.state).trim() : "";
  if (!raw || raw === "unknown" || raw === "unavailable") return null;
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) return num > 1e12 ? num / 1000 : num;
  }
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (m) {
    const d = new Date(
      Number(m[1]), Number(m[2]) - 1, Number(m[3]),
      Number(m[4]), Number(m[5]), Number(m[6] || 0)
    );
    const ms = d.getTime();
    return Number.isFinite(ms) ? ms / 1000 : null;
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed / 1000 : null;
};

// A visit with nobody in it: an empty scene, or a broken camera picture. Longer ones always stay.
const PERSON_RE = /\b(m[ae]n|wom[ae]n|person|people|driver|kids?|child(ren)?|boys?|girls?|toddler|worker|someone|figure|neighbor)\b/i;
const EMPTY_RE = /^(an? )?empty\b|\b(nobody|no one|no-one)\b|\b(corrupt\w*|garbled|unreadable)\b|no visible subject/i;
const isEmptyVisit = (v) => v.m <= 2 && EMPTY_RE.test(v.desc) && !PERSON_RE.test(v.desc);

// What the picture showed, from the camera's own description. Anything unclear stays in "Other", never hidden.
const DELIVERY_RE = /\b(deliver\w*|courier|mail ?(man|woman|carrier|truck)|postal|amazon|ups|fedex|usps|dhl|package)\b/i;
const ANIMAL_RE = /\b(cats?|kitty|kitten|dogs?|puppy|birds?|coyotes?|rabbits?|javelinas?|raccoons?|animals?)\b/i;
const kindOf = (v) =>
  DELIVERY_RE.test(v.desc) ? "delivery" : PERSON_RE.test(v.desc) ? "people" : ANIMAL_RE.test(v.desc) ? "animals" : "other";
const KINDS = [
  { key: "all", label: "All" },
  { key: "people", label: "People" },
  { key: "delivery", label: "Deliveries" },
  { key: "animals", label: "Animals" },
  { key: "other", label: "Other" },
];

const parseVisits = (res) => {
  const items = res && Array.isArray(res.items) ? res.items : [];
  const out = [];
  for (const it of items) {
    if (!it || typeof it.description !== "string" || !it.description.trim()) continue;
    let d;
    try {
      d = JSON.parse(it.description);
    } catch {
      continue;
    }
    if (!d || typeof d !== "object" || Array.isArray(d)) continue;
    if (!isValidNum(d.t)) continue;
    const t = Number(d.t);
    const hasE = isValidNum(d.e);
    const hasM = isValidNum(d.m);
    const m = hasM
      ? Math.max(0, Number(d.m))
      : hasE
        ? Math.max(0, (Number(d.e) - t) / 60)
        : 0;
    const e = hasE ? Number(d.e) : t + Math.round(m * 60);
    const rawN = isValidNum(d.n) ? Math.round(Number(d.n)) : 1;
    const n = rawN >= 1 ? rawN : 1;
    const cams = typeof d.cams === "string" ? d.cams.trim() : "";
    const desc = typeof d.desc === "string" ? d.desc.trim() : "";
    const img = typeof d.img === "string" ? d.img.trim() : "";
    out.push({ t, e, m, n, cams, desc, img, idx: 0 });
  }
  out.sort((a, b) => b.t - a.t);
  for (let i = 0; i < out.length; i++) out[i].idx = i;
  return out;
};

class CameraVisitsCard extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._entity = DEFAULT_ENTITY;
    this._max = DEFAULT_MAX;
    this._hass = null;
    this._fetched = false;
    this._entityStateObj = undefined;
    this._lastBannerKey = "";
    this._state = "idle";
    this._visits = [];
    this._reqId = 0;
    this._visibleCount = DEFAULT_MAX;
    this._openModal = null; // null | { kind: "visit", idx } | { kind: "live" }
    this._didAutoOpen = false;
    this._failedImgs = new Set();
    this._onWinKey = (e) => {
      if (e.key === "Escape" && this._openModal) {
        e.preventDefault();
        this._closeModal();
      }
    };
  }

  disconnectedCallback() {
    window.removeEventListener("keydown", this._onWinKey);
  }

  static getStubConfig() {
    return { entity: DEFAULT_ENTITY };
  }

  setConfig(config) {
    const prevOpen = this._config ? this._config.open : undefined;
    this._config = config || {};
    const nextEntity =
      (this._config.entity && String(this._config.entity).trim()) || DEFAULT_ENTITY;
    const rawMax = isValidNum(this._config.max) ? Math.floor(Number(this._config.max)) : DEFAULT_MAX;
    const nextMax = rawMax > 0 ? rawMax : DEFAULT_MAX;
    const entityChanged = nextEntity !== this._entity;
    const maxChanged = nextMax !== this._max;
    this._entity = nextEntity;
    this._max = nextMax;
    if (entityChanged) {
      this._fetched = false;
      this._entityStateObj = undefined;
      this._didAutoOpen = false;
      this._visibleCount = nextMax;
    } else if (maxChanged) {
      this._visibleCount = nextMax;
    }
    if (this._config.open !== prevOpen) {
      this._didAutoOpen = false;
    }
    if (this._hass) {
      if (!this._fetched) {
        this._fetch();
      } else {
        this._lastBannerKey = this._bannerStateKey();
        this._render();
      }
    }
  }

  getCardSize() {
    return 8;
  }

  _ensureShadow() {
    if (this.shadowRoot) return;
    this.attachShadow({ mode: "open" });
    window.harPrivatePhotos.watch(this.shadowRoot, () => this._hass);

    this.shadowRoot.addEventListener(
      "error",
      (e) => {
        const t = e.target;
        if (!t || t.tagName !== "IMG") return;
        const key = t.getAttribute("data-img-key");
        if (key) this._failedImgs.add(key);
        const box = t.closest && t.closest(".thumb, .banner-thumb");
        if (box) {
          box.innerHTML = CAM_ICON_SVG;
        }
      },
      true
    );

    this.shadowRoot.addEventListener("click", (e) => {
      const t = e.target;
      if (!t || typeof t.closest !== "function") return;
      if (t.classList.contains("modal-bg") || t.closest("[data-close]")) {
        this._closeModal();
        return;
      }
      const kindBtn = t.closest("[data-kind]");
      if (kindBtn) {
        this._kind = kindBtn.getAttribute("data-kind");
        this._visibleCount = this._max;
        this._render();
        return;
      }
      if (t.closest("[data-show-empty]")) {
        this._showEmpty = !this._showEmpty;
        this._render();
        return;
      }
      if (t.closest("[data-show-more]")) {
        this._visibleCount += SHOW_MORE_STEP;
        this._render();
        return;
      }
      if (t.closest("[data-open-live]")) {
        this._openLiveModal();
        return;
      }
      const visitRow = t.closest("[data-visit-idx]");
      if (visitRow) {
        const idx = Number(visitRow.getAttribute("data-visit-idx"));
        if (Number.isInteger(idx) && this._visits[idx]) {
          this._openVisitModal(idx);
        }
      }
    });

    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._openModal) {
        e.preventDefault();
        this._closeModal();
        return;
      }
      if (e.key !== "Enter" && e.key !== " ") return;
      const t = e.target;
      if (!t || typeof t.closest !== "function") return;
      if (t.closest("[data-open-live]")) {
        e.preventDefault();
        this._openLiveModal();
        return;
      }
      const visitRow = t.closest("[data-visit-idx]");
      if (visitRow) {
        e.preventDefault();
        const idx = Number(visitRow.getAttribute("data-visit-idx"));
        if (Number.isInteger(idx) && this._visits[idx]) {
          this._openVisitModal(idx);
        }
      }
    });
  }

  _currentEntityStateObj() {
    return this._hass && this._hass.states ? this._hass.states[this._entity] : undefined;
  }

  _stateObj(entityId) {
    if (!entityId || !this._hass || !this._hass.states) return undefined;
    return this._hass.states[entityId];
  }

  _stateText(entityId) {
    const st = this._stateObj(entityId);
    if (!st || st.state === undefined || st.state === null) return "";
    const s = String(st.state).trim();
    return s === "unknown" || s === "unavailable" ? "" : s;
  }

  _bannerStateKey() {
    const parts = [];
    for (const k of BANNER_KEYS) {
      const eid = this._config[k];
      if (!eid) continue;
      const st = this._stateObj(eid);
      const ts = st && st.attributes ? st.attributes.timestamp : "";
      parts.push(`${k}:${st ? st.state : ""}:${ts ?? ""}`);
    }
    return parts.join("|");
  }

  _getLiveBanner(nowSec) {
    if (!this._config.active || !this._config.last) return null;
    const activeVal = this._stateText(this._config.active).toLowerCase();
    if (activeVal !== "on") return null;
    const lastSec = parseEntityTime(this._stateObj(this._config.last));
    if (lastSec === null) return null;
    if (nowSec - lastSec > ACTIVE_WINDOW_SEC) return null;

    const startSec = this._config.start ? parseEntityTime(this._stateObj(this._config.start)) : null;
    const durMins = startSec !== null ? Math.max(0, (nowSec - startSec) / 60) : null;
    const countRaw = this._config.count ? this._stateText(this._config.count) : "";
    const count = isValidNum(countRaw) ? Math.max(0, Math.round(Number(countRaw))) : null;
    const cams = this._config.cams ? this._stateText(this._config.cams) : "";
    const desc = this._config.desc ? this._stateText(this._config.desc) : "";
    const pic = this._config.pic ? this._stateText(this._config.pic) : "";
    return { startSec, lastSec, durMins, count, cams, desc, pic };
  }

  _syncKeyListener() {
    window.removeEventListener("keydown", this._onWinKey);
    if (this._openModal) {
      window.addEventListener("keydown", this._onWinKey);
    }
  }

  _openVisitModal(idx) {
    this._openModal = { kind: "visit", idx };
    this._syncKeyListener();
    this._render();
  }

  _openLiveModal() {
    this._openModal = { kind: "live" };
    this._syncKeyListener();
    this._render();
  }

  _closeModal() {
    if (!this._openModal) return;
    this._openModal = null;
    this._syncKeyListener();
    this._render();
  }

  _fetch() {
    const stateObj = this._currentEntityStateObj();
    this._fetched = true;
    this._entityStateObj = stateObj;
    this._lastBannerKey = this._bannerStateKey();
    const reqId = ++this._reqId;
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._visits = [];
      this._state = "error";
      this._render();
      return;
    }
    this._state = "loading";
    this._render();
    let req;
    try {
      req = Promise.resolve(this._hass.callWS({ type: "todo/item/list", entity_id: this._entity }));
    } catch (e) {
      req = Promise.reject(e);
    }
    req
      .then((res) => {
        if (reqId !== this._reqId) return;
        this._visits = parseVisits(res);
        this._state = "ready";
        if (this._openModal && this._openModal.kind === "visit" && !this._visits[this._openModal.idx]) {
          this._openModal = null;
        }
        if (!this._didAutoOpen && this._config && isValidNum(this._config.open)) {
          this._didAutoOpen = true;
          const targetT = Number(this._config.open);
          const match = this._visits.find((v) => v.t === targetT);
          if (match) {
            this._openModal = { kind: "visit", idx: match.idx };
            this._syncKeyListener();
          }
        }
        this._render();
      })
      .catch(() => {
        if (reqId !== this._reqId) return;
        this._visits = [];
        this._state = "error";
        this._render();
      });
  }

  set hass(hass) {
    this._hass = hass;
    this._ensureShadow();
    const curStateObj = this._currentEntityStateObj();
    if (!this._fetched || curStateObj !== this._entityStateObj) {
      this._fetch();
      return;
    }
    const bannerKey = this._bannerStateKey();
    if (bannerKey !== this._lastBannerKey) {
      this._lastBannerKey = bannerKey;
      this._render();
    }
  }

  _renderBanner(live) {
    if (!live) return "";
    const title = live.cams ? `Here Now · ${live.cams}` : "Here Now";
    const subParts = [];
    if (live.durMins !== null) subParts.push(formatDuration(live.durMins));
    if (live.count !== null) subParts.push(plural(live.count, "Sighting", "Sightings"));
    const subLine = subParts.join(" · ");
    let thumbHtml = "";
    if (live.pic) {
      const inner = !this._failedImgs.has(live.pic)
        ? `<img class="thumb-img" ${photoSrc(live.pic)} alt="${esc(live.cams || "Visitor Here Now")}" data-img-key="${esc(live.pic)}" />`
        : CAM_ICON_SVG;
      thumbHtml = `<div class="banner-thumb" role="button" tabindex="0" data-open-live aria-label="View Current Visitor Photo">${inner}</div>`;
    }
    return (
      `<div class="banner" data-live-banner>` +
      thumbHtml +
      `<div class="banner-main">` +
      `<div class="banner-title">${esc(title)}</div>` +
      (subLine ? `<div class="banner-sub num">${esc(subLine)}</div>` : "") +
      (live.desc ? `<div class="banner-desc">${esc(live.desc)}</div>` : "") +
      `</div>` +
      `</div>`
    );
  }

  _renderVisitRow(v) {
    const hasImg = Boolean(v.img && !this._failedImgs.has(v.img));
    const thumbHtml = hasImg
      ? `<img class="thumb-img" ${photoSrc(v.img)} alt="${esc(v.cams || "Visitor")}" loading="lazy" data-img-key="${esc(v.img)}" />`
      : CAM_ICON_SVG;
    const startStr = formatTime(new Date(v.t * 1000));
    const durPart = v.n === 1 ? "Passing" : formatDuration(v.m);
    const line1 = `${startStr} · ${durPart}`;
    const subParts = [];
    if (v.cams) subParts.push(v.cams);
    if (v.n > 1) subParts.push(`${v.n} Sightings`);
    const line2 = subParts.join(" · ");
    const longPill = v.m >= LONG_MIN ? `<span class="long-pill">Long</span>` : "";

    return (
      `<div class="v-row" role="button" tabindex="0" data-visit-idx="${v.idx}">` +
      `<div class="thumb">${thumbHtml}</div>` +
      `<div class="v-main">` +
      `<div class="v-top">` +
      `<div class="v-head num">${esc(line1)}</div>` +
      longPill +
      `</div>` +
      (line2 ? `<div class="v-sub">${esc(line2)}</div>` : "") +
      (v.desc ? `<div class="v-desc">${esc(v.desc)}</div>` : "") +
      `</div>` +
      `</div>`
    );
  }

  _renderModal(nowDate, live) {
    if (!this._openModal) return "";

    if (this._openModal.kind === "live") {
      if (!live) return "";
      const title = live.cams ? `Here Now · ${live.cams}` : "Here Now";
      const timeParts = [];
      if (live.startSec !== null) {
        timeParts.push(`${formatTime(new Date(live.startSec * 1000))} – Now`);
      }
      if (live.durMins !== null) timeParts.push(formatDuration(live.durMins));
      const timeLine = timeParts.join(" · ");
      const metaParts = [];
      if (live.cams) metaParts.push(live.cams);
      if (live.count !== null) metaParts.push(plural(live.count, "Sighting", "Sightings"));
      const metaLine = metaParts.join(" · ");
      const imgHtml = live.pic
        ? `<img class="photo-img" ${photoSrc(live.pic)} alt="${esc(live.desc || live.cams || "Visitor")}" />`
        : "";
      return (
        `<div class="modal-bg" role="dialog" aria-modal="true" aria-labelledby="cv-modal-title">` +
        `<div class="modal photo-modal">` +
        `<div class="m-head">` +
        `<div class="m-titles">` +
        `<h3 id="cv-modal-title" class="m-title">${esc(title)}</h3>` +
        `</div>` +
        `<button type="button" class="m-close" data-close aria-label="Close">✕</button>` +
        `</div>` +
        `<div class="m-body photo-body">` +
        imgHtml +
        (timeLine ? `<div class="photo-time num">${esc(timeLine)}</div>` : "") +
        (metaLine ? `<div class="photo-meta">${esc(metaLine)}</div>` : "") +
        (live.desc ? `<div class="photo-cap">${esc(live.desc)}</div>` : "") +
        `</div>` +
        `<div class="m-foot photo-foot">` +
        `<button type="button" class="m-btn" data-close>Close</button>` +
        `</div>` +
        `</div>` +
        `</div>`
      );
    }

    if (this._openModal.kind === "visit") {
      const v = this._visits[this._openModal.idx];
      if (!v) return "";
      const dayLbl = formatDayHeader(v.t, nowDate);
      const rangeStr = formatTimeRange(v.t, v.e);
      const durStr = v.n === 1 ? "Passing" : formatDuration(v.m);
      const timeLine = `${rangeStr} · ${durStr}`;
      const metaParts = [];
      if (v.cams) metaParts.push(v.cams);
      metaParts.push(plural(v.n, "Sighting", "Sightings"));
      const metaLine = metaParts.join(" · ");
      const imgHtml = v.img
        ? `<img class="photo-img" ${photoSrc(v.img)} alt="${esc(v.desc || v.cams || "Visitor")}" />`
        : "";
      return (
        `<div class="modal-bg" role="dialog" aria-modal="true" aria-labelledby="cv-modal-title">` +
        `<div class="modal photo-modal">` +
        `<div class="m-head">` +
        `<div class="m-titles">` +
        `<h3 id="cv-modal-title" class="m-title">${esc(dayLbl)}</h3>` +
        `</div>` +
        `<button type="button" class="m-close" data-close aria-label="Close">✕</button>` +
        `</div>` +
        `<div class="m-body photo-body">` +
        imgHtml +
        `<div class="photo-time num">${esc(timeLine)}</div>` +
        `<div class="photo-meta">${esc(metaLine)}</div>` +
        (v.desc ? `<div class="photo-cap">${esc(v.desc)}</div>` : "") +
        `</div>` +
        `<div class="m-foot photo-foot">` +
        `<button type="button" class="m-btn" data-close>Close</button>` +
        `</div>` +
        `</div>` +
        `</div>`
      );
    }

    return "";
  }

  _render() {
    if (!this.shadowRoot) return;
    const nowMs = Date.now();
    const nowSec = nowMs / 1000;
    const nowDate = new Date(nowMs);
    const live = this._getLiveBanner(nowSec);

    if (this._state === "loading" || this._state === "idle") {
      this.shadowRoot.innerHTML =
        `<style>${STYLE}</style>` +
        `<div class="wrap">` +
        `<div class="head${this._config.embedded === true ? " flat" : ""}"><h1 class="title">Visitors</h1></div>` +
        `<div class="empty"><div class="empty-title">Loading…</div></div>` +
        `</div>`;
      return;
    }

    if (this._state === "error") {
      this.shadowRoot.innerHTML =
        `<style>${STYLE}</style>` +
        `<div class="wrap">` +
        `<div class="head${this._config.embedded === true ? " flat" : ""}"><h1 class="title">Visitors</h1></div>` +
        `<div class="empty"><div class="empty-title">Couldn't Load Visitors</div></div>` +
        `</div>`;
      return;
    }

    const emptyCount = this._visits.filter(isEmptyVisit).length;
    const visits = this._showEmpty ? this._visits : this._visits.filter((v) => !isEmptyVisit(v));
    const weekCutoff = nowSec - WEEK_SEC;
    let todayCount = 0;
    let weekCount = 0;
    let maxWeekMin = -1;
    for (const v of visits) {
      if (dayDiff(new Date(v.t * 1000), nowDate) === 0) todayCount += 1;
      if (v.t >= weekCutoff) {
        weekCount += 1;
        if (v.m > maxWeekMin) maxWeekMin = v.m;
      }
    }

    const statsParts = [`${todayCount} Today`, `${weekCount} This Week`];
    if (visits.length > 0 && weekCount > 0) {
      statsParts.push(`Longest ${formatDuration(maxWeekMin)}`);
    }
    const statsLine = statsParts.join(" · ");
    const bannerHtml = this._renderBanner(live);

    const emptyHtml = emptyCount
      ? `<button type="button" class="more-btn" data-show-empty>${this._showEmpty ? "Hide" : "Show"} ${emptyCount} With Nobody In Them</button>`
      : "";

    if (!visits.length) {
      this.shadowRoot.innerHTML =
        `<style>${STYLE}</style>` +
        `<div class="wrap">` +
        `<div class="head${this._config.embedded === true ? " flat" : ""}">` +
        `<h1 class="title">Visitors</h1>` +
        `<div class="stats num">${esc(statsLine)}</div>` +
        `</div>` +
        bannerHtml +
        `<div class="empty">` +
        `<div class="empty-title">No Visitors Logged Yet</div>` +
        `<div class="empty-sub">Each visit shows up here once it ends.</div>` +
        `</div>` +
        emptyHtml +
        `</div>` +
        this._renderModal(nowDate, live);
      return;
    }

    const counts = { all: visits.length };
    for (const v of visits) counts[kindOf(v)] = (counts[kindOf(v)] || 0) + 1;
    const kind = this._kind && counts[this._kind] ? this._kind : "all";
    const kindVisits = kind === "all" ? visits : visits.filter((v) => kindOf(v) === kind);
    const chipsHtml =
      `<div class="kinds">` +
      KINDS.filter((k) => counts[k.key])
        .map((k) => `<button type="button" class="kind${k.key === kind ? " on" : ""}" data-kind="${k.key}" aria-pressed="${k.key === kind}">${k.label} <span class="num">${counts[k.key]}</span></button>`)
        .join("") +
      `</div>`;
    const shown = kindVisits.slice(0, this._visibleCount);
    const groups = [];
    const byDay = new Map();
    for (const v of shown) {
      const k = localDayKey(v.t);
      let g = byDay.get(k);
      if (!g) {
        g = { key: k, label: formatDayHeader(v.t, nowDate), rows: [] };
        byDay.set(k, g);
        groups.push(g);
      }
      g.rows.push(v);
    }

    const groupsHtml = groups
      .map(
        (g) =>
          `<section class="day-group" data-day="${esc(g.key)}">` +
          `<div class="day-head"><h2>${esc(g.label)}</h2></div>` +
          `<div class="v-list">${g.rows.map((v) => this._renderVisitRow(v)).join("")}</div>` +
          `</section>`
      )
      .join("");

    const moreHtml =
      kindVisits.length > this._visibleCount
        ? `<button type="button" class="more-btn" data-show-more>Show More</button>`
        : "";

    this.shadowRoot.innerHTML =
      `<style>${STYLE}</style>` +
      `<div class="wrap">` +
      `<div class="head${this._config.embedded === true ? " flat" : ""}">` +
      `<h1 class="title">Visitors</h1>` +
      `<div class="stats num">${esc(statsLine)}</div>` +
      `</div>` +
      bannerHtml +
      chipsHtml +
      groupsHtml +
      moreHtml +
      emptyHtml +
      `</div>` +
      this._renderModal(nowDate, live);
  }
}

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
  background: transparent;
  --surface: var(--ha-card-background, var(--card-background-color, #fff));
  --surface-alt: var(--secondary-background-color, #f3f4f5);
  --hero-glow: var(--secondary-background-color, #f3f4f5);
  --line: var(--divider-color, #e0e0e0);
  --text: var(--primary-text-color, #1c1c1c);
  --muted: var(--secondary-text-color, #6b7178);
  --accent: var(--primary-color, #03a9f4);
  --warn: var(--warning-color, #e9a94b);
  --font: inherit;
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
  gap: 14px;
  margin: 0;
  padding: 0;
  color: var(--text);
  font-family: var(--font);
}
.num {
  font-variant-numeric: tabular-nums;
}

/* header */
.head {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 18px 20px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
}
.title {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
  line-height: 1.15;
}
.stats {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
}

.head.flat { padding: 0 2px; border: 0; background: none; }
/* happening now banner */
.banner {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-left: 4px solid var(--accent);
  border-radius: 16px;
}
.banner-thumb {
  width: 96px;
  height: 72px;
  aspect-ratio: 4 / 3;
  flex: none;
  border-radius: 10px;
  overflow: hidden;
  background: var(--surface-alt);
  border: 1px solid var(--line);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.banner-thumb:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.banner-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.banner-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.25;
}
.banner-sub {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  line-height: 1.3;
}
.banner-desc {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.35;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* empty state */
.empty {
  padding: 28px 16px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.empty-title {
  color: var(--text);
  font-size: 15px;
  font-weight: 700;
}
.empty-sub {
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
}

/* day groups */
.day-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.day-head {
  padding: 0 4px;
}
.day-head h2 {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}

/* visit list */
.v-list {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  overflow: hidden;
}
.v-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.v-row:last-child {
  border-bottom: none;
}
.v-row:hover {
  background: var(--hero-glow);
}
.v-row:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
.thumb {
  width: 132px;
  height: 99px;
  aspect-ratio: 4 / 3;
  flex: none;
  border-radius: 10px;
  overflow: hidden;
  background: var(--surface-alt);
  border: 1px solid var(--line);
  display: grid;
  place-items: center;
}
.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.thumb-ph {
  width: 24px;
  height: 24px;
  color: var(--muted);
  opacity: 0.65;
}
.v-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.v-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.v-head {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.25;
  min-width: 0;
}
.long-pill {
  flex: none;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--warn) 18%, transparent);
  color: var(--warn);
  border: 1px solid color-mix(in srgb, var(--warn) 45%, transparent);
}
.v-sub {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  opacity: 0.9;
  line-height: 1.3;
}
.v-desc {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.35;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.kinds { display: flex; flex-wrap: wrap; gap: 8px; }
.kind {
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--muted);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.kind.on { color: var(--text); background: var(--surface-alt); border-color: color-mix(in srgb, var(--muted) 45%, var(--line)); }
@media (min-width: 720px) {
  .v-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; background: none; border: 0; border-radius: 0; }
  .v-row, .v-row:last-child { border: 1px solid var(--line); border-radius: 16px; background: var(--surface); }
  .thumb { width: 168px; height: 126px; }
}

.more-btn {
  appearance: none;
  width: 100%;
  min-height: 42px;
  padding: 10px 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  font-family: var(--font);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.more-btn:hover {
  border-color: color-mix(in srgb, var(--muted) 45%, var(--line));
  background: var(--hero-glow);
}

/* modal */
.modal-bg {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal {
  width: 100%;
  max-width: 640px;
  max-height: min(86vh, 720px);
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
  flex: 1 1 auto;
}
.photo-body {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.photo-img {
  width: 100%;
  height: auto;
  max-height: 60vh;
  object-fit: contain;
  display: block;
  border-radius: 12px;
  background: var(--surface-alt);
}
.photo-time {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
}
.photo-meta {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
}
.photo-cap {
  font-size: 14px;
  color: var(--text);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.m-foot {
  padding: 12px 20px 16px;
  border-top: 1px solid var(--line);
  background: var(--surface-alt);
  display: flex;
  justify-content: flex-end;
}
.m-btn {
  appearance: none;
  border: 1px solid var(--line);
  border-radius: 10px;
  height: 36px;
  padding: 0 16px;
  background: var(--surface);
  color: var(--text);
  font-family: var(--font);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.m-btn:hover {
  border-color: color-mix(in srgb, var(--muted) 45%, var(--line));
  background: var(--hero-glow);
}
`;

if (!customElements.get("camera-visits-card")) customElements.define("camera-visits-card", CameraVisitsCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "camera-visits-card",
  name: "Camera Visits",
  description: "Visitor log grouped by day with live activity banner",
});
})();
