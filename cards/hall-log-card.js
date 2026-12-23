// Hall Log card for Home Assistant: Hall Of Fame / Hall Of Shame camera shots.
// Self-contained custom card reading a local_todo list via todo/item/list.
(() => {
const DEFAULT_ENTITY = "todo.ksp_hall_log";
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
const photoSrc = (url) => window.harPrivatePhotos.attr(url, esc);

const imgSrc = (img) => {
  const clean = String(img ?? "").trim().replace(/^\/+/, "");
  return clean ? `/local/cam_look/${clean}` : "";
};

const formatTime = (d) => {
  const h24 = d.getHours();
  const ampm = h24 >= 12 ? "PM" : "AM";
  return `${h24 % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${ampm}`;
};

const formatWhen = (tSec) => {
  if (!tSec) return "";
  const d = new Date(tSec * 1000);
  return `${DAYS_SHORT[d.getDay()]} ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${formatTime(d)}`;
};

// Items seeded without a time: try the date in the summary ("Fame · 8/10 · Wed 12/16/26").
const dateFromSummary = (summary) => {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2})\s*([AP]M))?/i.exec(String(summary || ""));
  if (!m) return { sec: 0, dateOnly: "" };
  const yr = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
  const mo = Number(m[1]) - 1;
  const dy = Number(m[2]);
  if (mo < 0 || mo > 11 || dy < 1 || dy > 31) return { sec: 0, dateOnly: "" };
  if (m[4]) {
    let h = Number(m[4]) % 12;
    if (/p/i.test(m[6])) h += 12;
    return { sec: Math.floor(new Date(yr, mo, dy, h, Number(m[5])).getTime() / 1000), dateOnly: "" };
  }
  const dt = new Date(yr, mo, dy);
  return { sec: 0, dateOnly: `${DAYS_SHORT[dt.getDay()]} ${MONTHS_SHORT[mo]} ${dy}` };
};

const parseShots = (res) => {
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
    const kind = typeof d.kind === "string" ? d.kind.trim().toLowerCase() : "";
    if (kind !== "fame" && kind !== "shame" && kind !== "catch") continue;
    let t = Number(d.t);
    let dateOnly = "";
    if (d.t === undefined || d.t === null || d.t === "" || !Number.isFinite(t) || t <= 0) {
      const f = dateFromSummary(it.summary);
      t = f.sec;
      dateOnly = f.dateOnly;
    }
    const rawScore = Number(d.score);
    out.push({
      t,
      kind,
      score: Number.isFinite(rawScore) ? Math.round(rawScore) : null,
      cam: typeof d.cam === "string" ? d.cam.trim() : "",
      cap: typeof d.cap === "string" ? d.cap.trim() : "",
      img: typeof d.img === "string" ? d.img.trim() : "",
      when: t ? formatWhen(t) : dateOnly,
      idx: 0,
    });
  }
  out.sort((a, b) => b.t - a.t);
  for (let i = 0; i < out.length; i++) out[i].idx = i;
  return out;
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "fame", label: "Hall Of Fame" },
  { key: "shame", label: "Hall Of Shame" },
];

class HallLogCard extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._entity = DEFAULT_ENTITY;
    this._hass = null;
    this._fetched = false;
    this._entityState = undefined;
    this._reqId = 0;
    this._state = "loading";
    this._shots = [];
    this._filter = "all";
    this._openIdx = null;
    this._failedImgs = new Set();
    this._onWinKey = (e) => {
      if (e.key === "Escape" && this._openIdx !== null) {
        e.preventDefault();
        this._closeOverlay();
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
    this._config = config || {};
    const next = (this._config.entity && String(this._config.entity).trim()) || DEFAULT_ENTITY;
    const changed = next !== this._entity;
    this._entity = next;
    if (changed) {
      this._fetched = false;
      this._entityState = undefined;
    }
    if (this._hass) {
      if (!this._fetched) this._fetch();
      else this._render();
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
        const box = t.parentElement;
        if (box) box.innerHTML = `<span class="ph">Photo Unavailable</span>`;
      },
      true
    );
    this.shadowRoot.addEventListener("click", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("[data-filter],[data-open],[data-close]") : null;
      if (!el) return;
      if (el.hasAttribute("data-filter")) {
        this._filter = el.getAttribute("data-filter");
        this._render();
      } else if (el.hasAttribute("data-open")) {
        this._openIdx = Number(el.getAttribute("data-open"));
        window.addEventListener("keydown", this._onWinKey);
        this._render();
      } else if (el.hasAttribute("data-close")) {
        this._closeOverlay();
      }
    });
  }

  _closeOverlay() {
    this._openIdx = null;
    window.removeEventListener("keydown", this._onWinKey);
    this._render();
  }

  _currentEntityState() {
    const st = this._hass && this._hass.states && this._hass.states[this._entity];
    return st && st.state !== undefined && st.state !== null ? String(st.state) : "";
  }

  _fetch() {
    this._fetched = true;
    this._entityState = this._currentEntityState();
    const reqId = ++this._reqId;
    if (!this._hass || typeof this._hass.callWS !== "function") {
      this._shots = [];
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
        this._shots = parseShots(res);
        this._state = "ready";
        if (this._openIdx !== null && !this._shots[this._openIdx]) this._closeOverlay();
        else this._render();
      })
      .catch(() => {
        if (reqId !== this._reqId) return;
        this._shots = [];
        this._state = "error";
        this._render();
      });
  }

  set hass(hass) {
    this._hass = hass;
    this._ensureShadow();
    if (!this._fetched || this._currentEntityState() !== this._entityState) this._fetch();
  }

  _photo(s, cls) {
    const url = s.img && !this._failedImgs.has(s.img) ? imgSrc(s.img) : "";
    return url
      ? `<img class="${cls}" ${photoSrc(url)} alt="${esc(s.cap || "Hall Log Shot")}" loading="lazy" data-img-key="${esc(s.img)}" />`
      : `<span class="ph">Photo Unavailable</span>`;
  }

  _meta(s) {
    return [s.cam, s.when].filter(Boolean).join(" · ");
  }

  _badge(s) {
    const icon = s.kind === "fame" ? "🏆" : s.kind === "catch" ? "🐠" : "🗑️";
    const score = s.score === null ? "" : ` ${esc(s.score)}/10`;
    return `<span class="badge ${esc(s.kind)}">${icon}${score}</span>`;
  }

  _render() {
    if (!this.shadowRoot) return;
    const shots = this._shots;
    const fame = shots.filter((s) => s.kind === "fame").length;
    const shame = shots.filter((s) => s.kind === "shame").length;
    // title option: a gallery of one kind of shot (for example Catch Of The Day) drops the Fame / Shame chips
    const catchMode = this._config.mode === "catch";
    const title = (this._config.title && String(this._config.title).trim()) || (catchMode ? "Catch Of The Day" : "Hall Log");
    let body;
    if (this._state === "loading") {
      body = `<div class="empty">Loading…</div>`;
    } else if (this._state === "error") {
      body = `<div class="empty">Couldn't Load ${esc(title)}</div>`;
    } else if (!shots.length) {
      body = `<div class="empty">${catchMode ? "No Catches Yet" : "No Hall Log Shots Yet"}</div>`;
    } else {
      const shown = shots.filter((s) => this._filter === "all" || s.kind === this._filter);
      if (this._config.embedded === true && (shown.length % 2 || shown.length % 4 === 1)) {
        // The large first spot goes to the best shot; the rest stay newest first.
        const top = shown.reduce((a, s) => ((s.score ?? -1) > (a.score ?? -1) ? s : a), shown[0]);
        shown.splice(shown.indexOf(top), 1);
        shown.unshift(top);
      }
      body = shown.length
        ? `<div class="grid${this._config.embedded === true ? `${shown.length % 2 ? " odd" : ""}${shown.length % 4 === 1 ? " lead4" : ""}` : ""}">${shown
            .map(
              (s) =>
                `<div class="tile" role="button" tabindex="0" data-open="${s.idx}">` +
                `<div class="thumb">${this._photo(s, "thumb-img")}${this._badge(s)}</div>` +
                `<div class="info"><div class="cap">${esc(s.cap)}</div><div class="meta">${esc(this._meta(s))}</div></div>` +
                `</div>`
            )
            .join("")}</div>`
        : `<div class="empty">${catchMode ? "No Catches Yet" : "No Hall Log Shots Yet"}</div>`;
    }
    const embedded = this._config.embedded === true;
    const chips = catchMode ? "" : FILTERS.map(
      (f) =>
        `<button type="button" class="chip${this._filter === f.key ? " on" : ""}" data-filter="${f.key}">${esc(f.label)}</button>`
    ).join("");
    const head =
      `<div class="head${embedded ? " flat" : ""}"><div class="title">${esc(title)}</div>` +
      `<div class="sub num">${catchMode ? `${shots.length} ${shots.length === 1 ? "Catch" : "Catches"}` : `${fame} Fame · ${shame} Shame`}</div></div>`;
    let overlay = "";
    const o = this._openIdx !== null ? shots[this._openIdx] : null;
    if (o) {
      overlay =
        `<div class="overlay" data-close="1" role="dialog" aria-modal="true">` +
        `<div class="ov-card"><button type="button" class="ov-close" data-close="1" aria-label="Close">✕ Close</button>` +
        `<div class="ov-photo">${this._photo(o, "ov-img")}</div>` +
        `<div class="ov-info">${this._badge(o)}<div class="ov-cap">${esc(o.cap)}</div>` +
        `<div class="meta">${esc(o.cam)}</div><div class="meta">${esc(o.when)}</div></div></div></div>`;
    }
    this.shadowRoot.innerHTML =
      `<style>${STYLE}</style><div class="wrap">${head}${chips ? `<div class="chips">${chips}</div>` : ""}${body}</div>${overlay}`;
  }
}

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
  background: transparent;
  --surface: var(--ha-card-background, var(--card-background-color, #fff));
  --surface-alt: var(--secondary-background-color, #f3f4f5);
  --line: var(--divider-color, #e0e0e0);
  --text: var(--primary-text-color, #1c1c1c);
  --muted: var(--secondary-text-color, #6b7178);
  --good: var(--success-color, #43a047);
  --bad: #e86a62;
  color: var(--text);
  font-family: inherit;
  -webkit-font-smoothing: antialiased;
}
*, *::before, *::after { box-sizing: border-box; }
.wrap { display: flex; flex-direction: column; gap: 14px; }
.num { font-variant-numeric: tabular-nums; }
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
.head {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
}
.title { font-size: 20px; font-weight: 800; color: var(--text); }
.sub { font-size: 13px; font-weight: 600; color: var(--muted); }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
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
.chip.on { color: var(--text); background: var(--surface-alt); border-color: color-mix(in srgb, var(--muted) 45%, var(--line)); }
.chip:focus-visible, .tile:focus-visible { outline: 2px solid var(--muted); }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (min-width: 800px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
/* embedded: the page's own small heading, and a large first photo when that fills the grid evenly */
.head.flat { flex-direction: row; align-items: baseline; justify-content: space-between; padding: 0; border: 0; background: none; }
.head.flat .title { font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
.head.flat .sub { font-size: 12px; font-weight: 700; }
@media (max-width: 799px) { .grid.odd .tile:first-child { grid-column: 1 / -1; } }
@media (min-width: 800px) { .grid.lead4 .tile:first-child { grid-column: span 2; grid-row: span 2; } .grid.lead4 .tile:first-child .thumb { flex: 1; } }
.tile {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  cursor: pointer;
}
.thumb {
  position: relative;
  aspect-ratio: 4 / 3;
  background: var(--surface-alt);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.thumb-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ph { color: var(--muted); font-size: 12px; font-weight: 600; text-align: center; padding: 8px; }
.badge {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 3px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--surface) 88%, transparent);
  border: 1px solid var(--line);
  font-size: 12px;
  font-weight: 800;
  color: var(--text);
}
.badge.fame { color: var(--good); }
.badge.shame { color: var(--bad); }
.info { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 4px; }
.cap { font-size: 13px; font-weight: 600; color: var(--text); overflow-wrap: anywhere; }
.meta { font-size: 12px; color: var(--muted); }
.overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  overflow-y: auto;
}
.ov-card {
  position: relative;
  width: 100%;
  max-width: 900px;
  max-height: 100%;
  overflow-y: auto;
  background: var(--surface);
  border-radius: 18px;
  border: 1px solid var(--line);
}
.ov-close {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.ov-photo { background: var(--surface-alt); display: flex; justify-content: center; min-height: 80px; }
.ov-img { width: 100%; max-height: 70vh; object-fit: contain; display: block; }
.ov-info { padding: 14px 16px 18px; display: flex; flex-direction: column; gap: 6px; }
.ov-info .badge { position: static; align-self: flex-start; }
.ov-cap { font-size: 15px; font-weight: 600; color: var(--text); overflow-wrap: anywhere; }
`;

if (!customElements.get("hall-log-card")) customElements.define("hall-log-card", HallLogCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "hall-log-card",
  name: "Hall Log",
  description: "Hall Of Fame and Hall Of Shame camera shots",
});
})();
