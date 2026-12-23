// Wildlife Log card for Home Assistant: wildlife sightings logged from cameras.
// Self-contained custom card reading a local_todo list via todo/item/list.
(() => {
const DEFAULT_ENTITY = "todo.wildlife_log";
const DAY_MS = 86400000;
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const TOD_BUCKETS = ["Night", "Morning", "Midday", "Afternoon", "Evening"];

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

const titleCase = (s) =>
  String(s ?? "")
    .trim()
    .replace(/(^|[\s\-/])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());

const imgSrc = (img) => {
  const clean = String(img ?? "").trim().replace(/^\/+/, "");
  return clean ? `/local/cam_look/${clean}` : "";
};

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

const formatMonDay = (tSec) => {
  const d = new Date(tSec * 1000);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
};

const formatRelDateTime = (tSec, nowDate) => {
  const d = new Date(tSec * 1000);
  const diff = dayDiff(d, nowDate);
  const timeStr = formatTime(d);
  if (diff === 0) return `Today ${timeStr}`;
  if (diff === 1) return `Yesterday ${timeStr}`;
  return `${DAYS_SHORT[d.getDay()]} ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()} ${timeStr}`;
};

const todBucket = (tSec) => {
  const h = new Date(tSec * 1000).getHours();
  if (h >= 5 && h < 11) return "Morning";
  if (h >= 11 && h < 15) return "Midday";
  if (h >= 15 && h < 18) return "Afternoon";
  if (h >= 18 && h < 21) return "Evening";
  return "Night";
};

const parseSightings = (res) => {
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
    if (d.t === undefined || d.t === null || d.t === "") continue;
    const t = Number(d.t);
    if (!Number.isFinite(t)) continue;
    if (typeof d.sp !== "string") continue;
    const sp = d.sp.trim().toLowerCase();
    if (!sp) continue;
    const rawN = Number(d.n);
    const n = Number.isFinite(rawN) && rawN >= 1 ? Math.round(rawN) : 1;
    const cam = typeof d.cam === "string" ? d.cam.trim() : "";
    const cap = typeof d.cap === "string" ? d.cap.trim() : "";
    const img = typeof d.img === "string" ? d.img.trim() : "";
    const concern = Boolean(d.concern);
    out.push({
      t,
      sp,
      title: titleCase(sp),
      n,
      cam,
      cap,
      img,
      concern,
      tod: todBucket(t),
      idx: 0,
    });
  }
  out.sort((a, b) => b.t - a.t);
  for (let i = 0; i < out.length; i++) out[i].idx = i;
  return out;
};

const summarizeSpecies = (sightings) => {
  const bySp = new Map();
  for (const s of sightings) {
    let g = bySp.get(s.sp);
    if (!g) {
      g = {
        sp: s.sp,
        title: s.title,
        count: 0,
        animals: 0,
        latestT: s.t,
        firstT: s.t,
        todCounts: new Map(),
        camCounts: new Map(),
        rows: [],
      };
      bySp.set(s.sp, g);
    }
    g.count += 1;
    g.animals += s.n;
    if (s.t > g.latestT) g.latestT = s.t;
    if (s.t < g.firstT) g.firstT = s.t;
    g.rows.push(s);

    const td = g.todCounts.get(s.tod);
    if (!td) {
      g.todCounts.set(s.tod, { name: s.tod, count: 1, latestT: s.t });
    } else {
      td.count += 1;
      if (s.t > td.latestT) td.latestT = s.t;
    }

    if (s.cam) {
      const cm = g.camCounts.get(s.cam);
      if (!cm) {
        g.camCounts.set(s.cam, { name: s.cam, count: 1, latestT: s.t });
      } else {
        cm.count += 1;
        if (s.t > cm.latestT) cm.latestT = s.t;
      }
    }
  }

  const pickTop = (map) => {
    let best = null;
    for (const entry of map.values()) {
      if (
        !best ||
        entry.count > best.count ||
        (entry.count === best.count && entry.latestT > best.latestT)
      ) {
        best = entry;
      }
    }
    return best ? best.name : "";
  };

  const list = [];
  for (const g of bySp.values()) {
    g.topTod = pickTop(g.todCounts);
    g.topCam = pickTop(g.camCounts);
    list.push(g);
  }
  list.sort((a, b) => (b.count - a.count) || (b.latestT - a.latestT) || a.sp.localeCompare(b.sp));
  return list;
};

class WildlifeLogCard extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._entity = DEFAULT_ENTITY;
    this._hass = null;
    this._fetched = false;
    this._entityState = undefined;
    this._state = "idle";
    this._sightings = [];
    this._reqId = 0;
    this._visibleCount = 10;
    this._openSpecies = null;
    this._openPhotoIdx = null;
    this._didAutoOpen = false;
    this._failedImgs = new Set();
    this._toastMsg = "";
    this._toastErr = false;
    this._toastTimer = null;
    this._onWinKey = (e) => {
      if (e.key === "Escape" && (this._openPhotoIdx !== null || this._openSpecies)) {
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
    return { entity: DEFAULT_ENTITY };
  }

  setConfig(config) {
    this._config = config || {};
    const nextEntity =
      (this._config.entity && String(this._config.entity).trim()) || DEFAULT_ENTITY;
    const entityChanged = nextEntity !== this._entity;
    this._entity = nextEntity;
    if (entityChanged) {
      this._fetched = false;
      this._entityState = undefined;
      this._didAutoOpen = false;
    }
    if (this._hass) {
      if (!this._fetched) {
        this._fetch();
      } else {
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
        const box = t.closest && t.closest(".thumb");
        if (box) {
          box.innerHTML = `<span class="thumb-ph" aria-hidden="true">🐾</span>`;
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
      if (t.closest("[data-show-more]")) {
        this._visibleCount += 20;
        this._render();
        return;
      }
      const photoRow = t.closest("[data-photo-idx]");
      if (photoRow) {
        const idx = Number(photoRow.getAttribute("data-photo-idx"));
        if (Number.isInteger(idx) && this._sightings[idx] && this._sightings[idx].img) {
          this._openPhoto(idx);
        }
        return;
      }
      const spRow = t.closest("[data-sp]");
      if (spRow) {
        const sp = spRow.getAttribute("data-sp");
        if (sp) this._openSpeciesModal(sp);
      }
    });

    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && (this._openPhotoIdx !== null || this._openSpecies)) {
        e.preventDefault();
        this._closeModal();
        return;
      }
      if (e.key !== "Enter" && e.key !== " ") return;
      const t = e.target;
      if (!t || typeof t.closest !== "function") return;
      const photoRow = t.closest("[data-photo-idx]");
      if (photoRow) {
        e.preventDefault();
        const idx = Number(photoRow.getAttribute("data-photo-idx"));
        if (Number.isInteger(idx) && this._sightings[idx] && this._sightings[idx].img) {
          this._openPhoto(idx);
        }
        return;
      }
      const spRow = t.closest("[data-sp]");
      if (spRow) {
        e.preventDefault();
        const sp = spRow.getAttribute("data-sp");
        if (sp) this._openSpeciesModal(sp);
      }
    });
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

  _currentEntityState() {
    const st = this._hass && this._hass.states && this._hass.states[this._entity];
    return st && st.state !== undefined && st.state !== null ? String(st.state) : "";
  }

  _syncKeyListener() {
    window.removeEventListener("keydown", this._onWinKey);
    if (this._openPhotoIdx !== null || this._openSpecies) {
      window.addEventListener("keydown", this._onWinKey);
    }
  }

  _openSpeciesModal(sp) {
    this._openSpecies = String(sp || "").trim().toLowerCase();
    this._openPhotoIdx = null;
    this._syncKeyListener();
    this._render();
  }

  _openPhoto(idx) {
    this._openPhotoIdx = idx;
    this._syncKeyListener();
    this._render();
  }

  _closeModal() {
    if (this._openPhotoIdx !== null) {
      this._openPhotoIdx = null;
      this._syncKeyListener();
      this._render();
      return;
    }
    if (this._openSpecies) {
      this._openSpecies = null;
      this._syncKeyListener();
      this._render();
    }
  }

  _fetch() {
    const entState = this._currentEntityState();
    this._fetched = true;
    this._entityState = entState;
    const reqId = ++this._reqId;
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._sightings = [];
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
        this._sightings = parseSightings(res);
        this._state = "ready";
        if (this._openPhotoIdx !== null && !this._sightings[this._openPhotoIdx]) {
          this._openPhotoIdx = null;
        }
        if (!this._didAutoOpen && this._config && this._config.open) {
          this._didAutoOpen = true;
          const target = String(this._config.open).trim().toLowerCase();
          if (target) {
            this._openSpecies = target;
            this._syncKeyListener();
          }
        }
        this._render();
      })
      .catch(() => {
        if (reqId !== this._reqId) return;
        this._sightings = [];
        this._state = "error";
        this._render();
      });
  }

  set hass(hass) {
    this._hass = hass;
    this._ensureShadow();
    const curState = this._currentEntityState();
    if (!this._fetched || curState !== this._entityState) {
      this._fetch();
    }
  }

  _renderSightingRow(s, nowDate) {
    const url = s.img && !this._failedImgs.has(s.img) ? imgSrc(s.img) : "";
    const thumbHtml = url
      ? `<img class="thumb-img" ${photoSrc(url)} alt="${esc(s.title)}" loading="lazy" data-img-key="${esc(s.img)}" />`
      : `<span class="thumb-ph" aria-hidden="true">🐾</span>`;
    const headLabel =
      `${s.concern ? "⚠️ " : ""}${s.n > 1 ? `${s.n} ` : ""}${s.title}`;
    const when = formatRelDateTime(s.t, nowDate);
    const meta = s.cam ? `${s.cam} · ${when}` : when;
    const hasPhoto = Boolean(s.img);
    const attrs = hasPhoto
      ? ` role="button" tabindex="0" data-photo-idx="${s.idx}"`
      : "";
    return (
      `<div class="s-row${hasPhoto ? " has-photo" : ""}${s.concern ? " concern" : ""}"${attrs}>` +
      `<div class="thumb">${thumbHtml}</div>` +
      `<div class="s-main">` +
      `<div class="s-title">${esc(headLabel)}</div>` +
      (s.cap ? `<div class="s-cap">${esc(s.cap)}</div>` : "") +
      `<div class="s-meta num">${esc(meta)}</div>` +
      `</div>` +
      `</div>`
    );
  }

  _renderModal(speciesList, nowDate) {
    if (this._openPhotoIdx !== null) {
      const s = this._sightings[this._openPhotoIdx];
      if (!s) return "";
      const headLabel =
        `${s.concern ? "⚠️ " : ""}${s.n > 1 ? `${s.n} ` : ""}${s.title}`;
      const when = formatRelDateTime(s.t, nowDate);
      const meta = s.cam ? `${s.cam} · ${when}` : when;
      const url = imgSrc(s.img);
      return (
        `<div class="modal-bg" role="dialog" aria-modal="true" aria-labelledby="wl-modal-title">` +
        `<div class="modal photo-modal">` +
        `<div class="m-head">` +
        `<div class="m-titles">` +
        `<h3 id="wl-modal-title" class="m-title">${esc(headLabel)}</h3>` +
        `</div>` +
        `<button type="button" class="m-close" data-close aria-label="Close">✕</button>` +
        `</div>` +
        `<div class="m-body photo-body">` +
        `<img class="photo-img" ${photoSrc(url)} alt="${esc(s.cap || s.title)}" />` +
        (s.cap ? `<div class="photo-cap">${esc(s.cap)}</div>` : "") +
        `<div class="photo-meta num">${esc(meta)}</div>` +
        `</div>` +
        `<div class="m-foot photo-foot">` +
        `<button type="button" class="m-btn" data-close>Close</button>` +
        `</div>` +
        `</div>` +
        `</div>`
      );
    }

    if (this._openSpecies) {
      const group = speciesList.find((g) => g.sp === this._openSpecies);
      const title = group ? group.title : titleCase(this._openSpecies);
      const subtitle = group
        ? `${plural(group.count, "Sighting", "Sightings")} · ${plural(group.animals, "Animal", "Animals")} · First ${formatMonDay(group.firstT)}`
        : "0 Sightings";
      const bodyHtml = group && group.rows.length
        ? `<div class="m-list">${group.rows.map((s) => this._renderSightingRow(s, nowDate)).join("")}</div>`
        : `<div class="m-empty">No Sightings Logged Yet</div>`;
      return (
        `<div class="modal-bg" role="dialog" aria-modal="true" aria-labelledby="wl-modal-title">` +
        `<div class="modal species-modal">` +
        `<div class="m-head">` +
        `<div class="m-titles">` +
        `<h3 id="wl-modal-title" class="m-title">${esc(title)}</h3>` +
        `<div class="m-sub num">${esc(subtitle)}</div>` +
        `</div>` +
        `<button type="button" class="m-close" data-close aria-label="Close">✕</button>` +
        `</div>` +
        `<div class="m-body">${bodyHtml}</div>` +
        `</div>` +
        `</div>`
      );
    }

    return "";
  }

  _render() {
    if (!this.shadowRoot) return;
    const toastHtml =
      `<div class="toast${this._toastMsg ? " show" : ""}${this._toastErr ? " err" : ""}" role="status" aria-live="polite">${esc(this._toastMsg)}</div>`;

    if (this._state === "loading" || this._state === "idle") {
      this.shadowRoot.innerHTML =
        `<style>${STYLE}</style>` +
        `<div class="wrap">` +
        `<div class="head"><h1 class="title">Wildlife Log</h1></div>` +
        `<div class="empty">Loading…</div>` +
        `</div>${toastHtml}`;
      return;
    }

    if (this._state === "error") {
      this.shadowRoot.innerHTML =
        `<style>${STYLE}</style>` +
        `<div class="wrap">` +
        `<div class="head"><h1 class="title">Wildlife Log</h1></div>` +
        `<div class="empty">Couldn't Load Wildlife Log</div>` +
        `</div>${toastHtml}`;
      return;
    }

    const sightings = this._sightings;
    if (!sightings.length) {
      this.shadowRoot.innerHTML =
        `<style>${STYLE}</style>` +
        `<div class="wrap">` +
        `<div class="head"><h1 class="title">Wildlife Log</h1></div>` +
        `<div class="empty">No Sightings Logged Yet</div>` +
        `</div>${toastHtml}`;
      return;
    }

    const nowDate = new Date(Date.now());
    const speciesList = summarizeSpecies(sightings);
    const earliestT = sightings[sightings.length - 1].t;
    const statsLine =
      `${plural(sightings.length, "Sighting", "Sightings")} · ` +
      (this._config && this._config.embedded === true && speciesList.length < 2 ? "" : `${speciesList.length} Species · `) +
      `Since ${formatMonDay(earliestT)}`;

    const maxSpCount = speciesList[0].count || 1;
    const speciesHtml = speciesList
      .map((g) => {
        const lastStr = `Last ${formatRelDateTime(g.latestT, nowDate)}`;
        const line2 =
          g.animals !== g.count
            ? `${plural(g.animals, "Animal", "Animals")} · ${lastStr}`
            : lastStr;
        const line3 =
          g.count >= 2
            ? `Mostly ${g.topTod}${g.topCam ? ` · ${g.topCam}` : ""}`
            : "";
        const widthPct = Math.round((g.count / maxSpCount) * 1000) / 10;
        return (
          `<div class="sp-row" role="button" tabindex="0" data-sp="${esc(g.sp)}">` +
          `<div class="sp-top">` +
          `<div class="sp-name">${esc(g.title)}</div>` +
          `<div class="sp-cnt num">${g.count}</div>` +
          `<span class="chev" aria-hidden="true">›</span>` +
          `</div>` +
          `<div class="sp-meta num">${esc(line2)}</div>` +
          (line3 ? `<div class="sp-sub">${esc(line3)}</div>` : "") +
          `<div class="sp-track"><div class="sp-fill" style="width:${widthPct}%"></div></div>` +
          `</div>`
        );
      })
      .join("");

    let todHtml = "";
    if (sightings.length >= 3) {
      const todCounts = {};
      for (const b of TOD_BUCKETS) todCounts[b] = 0;
      for (const s of sightings) todCounts[s.tod] = (todCounts[s.tod] || 0) + 1;
      const maxTod = Math.max(1, ...TOD_BUCKETS.map((b) => todCounts[b]));
      const colsHtml = TOD_BUCKETS.map((b) => {
        const c = todCounts[b];
        const pct = c > 0 ? Math.round((c / maxTod) * 100) : 0;
        return (
          `<div class="tod-col" data-tod="${esc(b)}">` +
          `<div class="tod-cnt num">${c}</div>` +
          `<div class="tod-bar-wrap"><div class="tod-bar${c > 0 ? " nz" : ""}" style="height:${pct}%"></div></div>` +
          `<div class="tod-lbl">${esc(b)}</div>` +
          `</div>`
        );
      }).join("");
      todHtml =
        `<section class="group" data-group="tod">` +
        `<div class="ghead"><h2>By Time Of Day</h2></div>` +
        `<div class="tod-card"><div class="tod-grid">${colsHtml}</div></div>` +
        `</section>`;
    }

    const shown = sightings.slice(0, this._visibleCount);
    const recentRowsHtml = shown.map((s) => this._renderSightingRow(s, nowDate)).join("");
    const moreHtml =
      sightings.length > this._visibleCount
        ? `<button type="button" class="more-btn" data-show-more>Show More</button>`
        : "";

    const embedded = this._config && this._config.embedded === true;
    const oneKind = embedded && speciesList.length < 2; // one species: the sighting row already says it all
    const html =
      `<div class="head${embedded ? " flat" : ""}">` +
      `<h1 class="title">Wildlife Log</h1>` +
      `<div class="stats num">${esc(statsLine)}</div>` +
      `</div>` +
      (oneKind ? "" : `<section class="group" data-group="species">` +
      `<div class="ghead"><h2>By Species</h2></div>` +
      `<div class="sp-list">${speciesHtml}</div>` +
      `</section>`) +
      todHtml +
      `<section class="group" data-group="recent">` +
      (oneKind ? "" : `<div class="ghead"><h2>Recent Sightings</h2></div>`) +
      `<div class="s-list">${recentRowsHtml}</div>` +
      moreHtml +
      `</section>`;

    this.shadowRoot.innerHTML =
      `<style>${STYLE}</style>` +
      `<div class="wrap">${html}</div>` +
      `${this._renderModal(speciesList, nowDate)}${toastHtml}`;
  }
}

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
  background: transparent;
  --surface: var(--ha-card-background, var(--card-background-color, #fff));
  --surface-alt: var(--secondary-background-color, #f3f4f5);
  --surface-mini: var(--secondary-background-color, #f3f4f5);
  --hero-glow: var(--secondary-background-color, #f3f4f5);
  --line: var(--divider-color, #e0e0e0);
  --track: var(--divider-color, #e0e0e0);
  --text: var(--primary-text-color, #1c1c1c);
  --muted: var(--secondary-text-color, #6b7178);
  --good: var(--success-color, #43a047);
  --warn: var(--warning-color, #e9a94b);
  --bad: #e86a62;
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
.empty {
  padding: 28px 16px;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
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

/* sections */
.group {
  display: flex;
  flex-direction: column;
  gap: 10px;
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

/* by species */
.sp-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}
@media (min-width: 720px) {
  .sp-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.sp-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px 12px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--surface);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.sp-row:hover {
  border-color: color-mix(in srgb, var(--muted) 45%, var(--line));
  background: var(--hero-glow);
}
.sp-row:focus-visible {
  outline: 2px solid var(--muted);
  outline-offset: 2px;
}
.sp-top {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.sp-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
  min-width: 0;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sp-cnt {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
  line-height: 1;
  flex: none;
}
.chev {
  color: var(--muted);
  font-size: 18px;
  line-height: 1;
  font-weight: 600;
  opacity: 0.7;
  flex: none;
}
.sp-meta, .sp-sub {
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
  line-height: 1.3;
}
.sp-track {
  margin-top: 6px;
  height: 5px;
  border-radius: 999px;
  background: var(--track);
  overflow: hidden;
}
.sp-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--good);
}

/* by time of day */
.tod-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px 12px 14px;
}
.tod-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  align-items: end;
}
.tod-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.tod-cnt {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}
.tod-bar-wrap {
  width: 100%;
  max-width: 36px;
  height: 60px;
  border-radius: 8px;
  background: var(--track);
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}
.tod-bar {
  width: 100%;
  background: var(--good);
  border-radius: 6px;
}
.tod-bar.nz {
  min-height: 3px;
}
.tod-lbl {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  text-align: center;
  white-space: nowrap;
}

/* sightings list */
.s-list {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  overflow: hidden;
}
.s-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line);
}
.s-row:last-child {
  border-bottom: none;
}
.s-row.has-photo {
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.s-row.has-photo:hover {
  background: var(--hero-glow);
}
.s-row.has-photo:focus-visible {
  outline: 2px solid var(--muted);
  outline-offset: -2px;
}
.thumb {
  width: 56px;
  height: 56px;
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
  font-size: 24px;
  line-height: 1;
  opacity: 0.75;
}
.s-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.s-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.25;
}
.s-row.concern .s-title {
  color: var(--warn);
}
.s-cap {
  font-size: 13px;
  color: var(--text);
  opacity: 0.9;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.s-meta {
  font-size: 12px;
  font-weight: 500;
  color: var(--muted);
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
  max-width: 540px;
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
.modal.photo-modal {
  max-width: 640px;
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
  padding: 4px 0;
  flex: 1 1 auto;
}
.m-list .s-row {
  padding-left: 20px;
  padding-right: 20px;
}
.m-empty {
  padding: 28px 20px;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
  font-weight: 500;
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
.photo-cap {
  font-size: 14px;
  color: var(--text);
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.photo-meta {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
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

/* toast */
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
.head.flat { flex-direction: row; align-items: baseline; justify-content: space-between; padding: 0; border: 0; background: none; }
.head.flat .title { font-size: 12px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
.head.flat .stats { font-size: 12px; font-weight: 700; }
`;

if (!customElements.get("wildlife-log-card")) customElements.define("wildlife-log-card", WildlifeLogCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "wildlife-log-card",
  name: "Wildlife Log",
  description: "Wildlife sightings log from camera captures",
});
})();
