// Room Sensors card for Home Assistant: animal room temperature, humidity, and battery
// overview with warm terrarium theme and 24h / 7d SVG multi-line history charts.
// Self-contained custom card; no hardcoded entities.
(() => {
const REFRESH_MS = 5 * 60 * 1000;
const MAX_POINTS = 300;
const RANGE_BTNS = [[24, "24h"], [168, "7d"]];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PALETTE = [
  "#e39b3f",
  "#93b46c",
  "#6f9bd1",
  "#dc664d",
  "#c79be0",
  "#dcbc82",
  "#5cc4c0",
  "#e889a8",
];
const PALETTE_KEYS = new Set(["ink", "soft", "line", "accent", "sand", "ok", "warn", "late"]);
const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const sendWS = (hass, msg) => {
  if (hass && hass.connection && typeof hass.connection.sendMessagePromise === "function") {
    return hass.connection.sendMessagePromise(msg);
  }
  if (hass && typeof hass.callWS === "function") {
    return hass.callWS(msg);
  }
  return Promise.reject(new Error("No websocket connection"));
};

const readTempF = (hass, entityId) => {
  if (!entityId || !hass || !hass.states) return NaN;
  const st = hass.states[entityId];
  if (!st) return NaN;
  const v = parseFloat(st.state);
  if (isNaN(v)) return NaN;
  const unit = st.attributes && st.attributes.unit_of_measurement;
  return unit === "°C" ? (v * 9) / 5 + 32 : v;
};

const readNum = (hass, entityId) => {
  if (!entityId || !hass || !hass.states) return NaN;
  const st = hass.states[entityId];
  if (!st) return NaN;
  const v = parseFloat(st.state);
  return isNaN(v) ? NaN : v;
};

const parseHistorySeries = (arr, isC) => {
  if (!Array.isArray(arr)) return [];
  const pts = [];
  for (let i = 0; i < arr.length; i++) {
    const p = arr[i];
    if (!p) continue;
    let ts = ((p.lu ?? p.lc) || 0) * 1000;
    if (!ts && (p.last_updated || p.last_changed)) {
      ts = Date.parse(p.last_updated || p.last_changed);
    }
    const raw = p.s !== undefined ? p.s : p.state;
    let val = parseFloat(raw);
    if (!ts || isNaN(ts) || isNaN(val)) continue;
    if (isC) val = (val * 9) / 5 + 32;
    pts.push([ts, val]);
  }
  if (pts.length > 1) {
    let sorted = true;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i][0] < pts[i - 1][0]) { sorted = false; break; }
    }
    if (!sorted) pts.sort((a, b) => a[0] - b[0]);
  }
  return pts;
};

const downsample = (pts, maxPts = MAX_POINTS) => {
  if (!pts || pts.length <= maxPts) return pts || [];
  const n = pts.length;
  const buckets = Math.max(1, Math.floor((maxPts - 2) / 2));
  const out = [pts[0]];
  const innerStart = 1;
  const innerCount = n - 2;
  for (let b = 0; b < buckets; b++) {
    const s = innerStart + Math.floor((b * innerCount) / buckets);
    const e = innerStart + Math.floor(((b + 1) * innerCount) / buckets);
    if (s >= e) continue;
    let minP = pts[s];
    let maxP = pts[s];
    let minI = s;
    let maxI = s;
    for (let i = s + 1; i < e; i++) {
      if (pts[i][1] < minP[1]) { minP = pts[i]; minI = i; }
      if (pts[i][1] > maxP[1]) { maxP = pts[i]; maxI = i; }
    }
    if (minI === maxI) {
      out.push(minP);
    } else if (minI < maxI) {
      out.push(minP, maxP);
    } else {
      out.push(maxP, minP);
    }
  }
  out.push(pts[n - 1]);
  return out;
};

const clipToWindow = (pts, t0, t1) => {
  if (!pts || !pts.length) return [];
  const inWin = [];
  let before = null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p[0] < t0) before = p;
    else if (p[0] <= t1) inWin.push(p);
  }
  if (before) {
    inWin.unshift([t0, before[1]]);
  }
  if (inWin.length === 1) {
    inWin.push([t1, inWin[0][1]]);
  }
  return inWin;
};

const niceYRange = (lo, hi, kind) => {
  if (!isFinite(lo) || !isFinite(hi)) {
    return kind === "humidity"
      ? { min: 0, max: 100, step: 25, ticks: [0, 25, 50, 75, 100] }
      : { min: 60, max: 90, step: 10, ticks: [60, 70, 80, 90] };
  }
  if (lo === hi) {
    lo -= 2;
    hi += 2;
  }
  const span = hi - lo;
  const rawStep = span / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 2.5) niceNorm = 2.5;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;
  const step = niceNorm * mag;
  let min = Math.floor(lo / step) * step;
  let max = Math.ceil(hi / step) * step;
  if (kind === "humidity") {
    if (lo >= 0 && min < 0) min = 0;
    if (hi <= 100 && max > 100) max = 100;
  }
  if (max <= min) max = min + step;
  const ticks = [];
  for (let v = min; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  return { min, max, step, ticks };
};

const fmtHour = (ms) => {
  const d = new Date(ms);
  const h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12} ${ampm}`;
};

const buildXTicks = (t0, t1, hrs) => {
  const ticks = [];
  if (hrs <= 24) {
    const d = new Date(t0);
    d.setMinutes(0, 0, 0);
    if (d.getTime() < t0) d.setHours(d.getHours() + 1);
    let ts = d.getTime();
    while (ts <= t1) {
      ticks.push({ ts, label: fmtHour(ts) });
      ts += 6 * 3600000;
    }
    return ticks;
  }
  const d = new Date(t0);
  d.setHours(0, 0, 0, 0);
  if (d.getTime() < t0) d.setDate(d.getDate() + 1);
  const days = [];
  while (d.getTime() <= t1) {
    days.push(d.getTime());
    d.setDate(d.getDate() + 1);
  }
  for (let i = 0; i < days.length; i += 2) {
    const ts = days[i];
    ticks.push({ ts, label: DAYS_SHORT[new Date(ts).getDay()] });
  }
  return ticks;
};

class RoomSensorsCard extends HTMLElement {
  constructor() {
    super();
    this._config = null;
    this._hass = null;
    this._initialized = false;
    this._hrs = 24;
    this._hidden = { temp: new Set(), humidity: new Set() };
    this._histState = { status: "idle", hrs: 24, t0: 0, t1: 0, temp: {}, humidity: {} };
    this._fetchSeq = 0;
    this._lastSig = null;
    this._refreshTimer = null;
    this._onClick = this._onClick.bind(this);
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.sensors) || config.sensors.length === 0) {
      throw new Error("room-sensors-card: sensors must be a non-empty array");
    }
    const sensors = config.sensors.map((s) => ({
      name: String((s && s.name) || "").trim() || "Sensor",
      temp: typeof (s && s.temp) === "string" ? s.temp.trim() : "",
      humidity: typeof (s && s.humidity) === "string" ? s.humidity.trim() : "",
      battery: typeof (s && s.battery) === "string" ? s.battery.trim() : "",
      path: typeof (s && s.path) === "string" ? s.path.trim() : "",
      room: Boolean(s && s.room),
    }));
    const back = config.back && typeof config.back === "object" && typeof config.back.path === "string" && config.back.path.trim()
      ? { label: String(config.back.label || "Back").trim(), path: config.back.path.trim() }
      : null;
    const alert = config.alert && typeof config.alert === "object"
      ? {
          entity: typeof config.alert.entity === "string" ? config.alert.entity.trim() : "",
          label: String(config.alert.label || "Alerts").trim(),
          note: typeof config.alert.note === "string" ? config.alert.note.trim() : "",
        }
      : null;
    const colors = {};
    if (config.colors && typeof config.colors === "object") {
      for (const [k, v] of Object.entries(config.colors)) {
        if (PALETTE_KEYS.has(k) && typeof v === "string" && HEX_RE.test(v.trim())) {
          colors[k] = v.trim();
        }
      }
    }
    this._config = {
      title: typeof config.title === "string" && config.title.trim() ? config.title.trim() : "Room Sensors",
      back,
      alert,
      sensors,
      colors,
    };
    if (this._initialized) {
      this._hidden = { temp: new Set(), humidity: new Set() };
      this._lastSig = this._hass ? this._stateSignature(this._hass) : null;
      this._updateStyle();
      this._renderLive();
      this._renderRange();
      this._renderCharts();
      if (this._hass) this._fetchHistory();
    }
  }

  getCardSize() {
    return 12;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._initialized) {
      this._initialized = true;
      this._ensureDom();
      this._lastSig = this._stateSignature(hass);
      this._renderLive();
      this._renderRange();
      this._renderCharts();
      if (this.isConnected) this._startTimer();
      this._fetchHistory();
      return;
    }
    const sig = this._stateSignature(hass);
    if (sig !== this._lastSig) {
      this._lastSig = sig;
      this._renderLive();
      this._updateLegendLatest();
    }
  }

  connectedCallback() {
    if (this._initialized) this._startTimer();
  }

  disconnectedCallback() {
    this._stopTimer();
  }

  _startTimer() {
    if (this._refreshTimer) return;
    this._refreshTimer = setInterval(() => {
      if (!this.isConnected || !this._hass || !this._config) return;
      if (typeof document !== "undefined" && document.hidden) return;
      this._fetchHistory({ background: true });
    }, REFRESH_MS);
  }

  _stopTimer() {
    if (this._refreshTimer) {
      clearInterval(this._refreshTimer);
      this._refreshTimer = null;
    }
  }

  _colorOverrideCss() {
    const colors = (this._config && this._config.colors) || {};
    const entries = Object.entries(colors);
    if (!entries.length) return "";
    return `:host { ${entries.map(([k, v]) => `--t-${k}: ${v};`).join(" ")} }`;
  }

  _ensureDom() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", this._onClick);
    }
    this.shadowRoot.innerHTML =
      `<style id="card-style">${STYLE}${this._colorOverrideCss()}</style>` +
      `<ha-card>` +
      `<div id="head-slot"></div>` +
      `<div id="tiles-slot"></div>` +
      `<div id="range-slot"></div>` +
      `<div id="charts-slot"></div>` +
      `</ha-card>`;
  }

  _updateStyle() {
    const st = this.shadowRoot && this.shadowRoot.getElementById("card-style");
    if (st) st.textContent = `${STYLE}${this._colorOverrideCss()}`;
  }

  _stateSignature(hass) {
    if (!this._config || !hass || !hass.states) return "";
    const parts = [];
    const a = this._config.alert;
    if (a && a.entity) {
      const st = hass.states[a.entity];
      parts.push(`a:${st ? st.state : ""}`);
    }
    for (let i = 0; i < this._config.sensors.length; i++) {
      const s = this._config.sensors[i];
      const ts = s.temp ? hass.states[s.temp] : null;
      const hs = s.humidity ? hass.states[s.humidity] : null;
      const bs = s.battery ? hass.states[s.battery] : null;
      parts.push(
        `${i}:` +
        `${ts ? `${ts.state}|${(ts.attributes && ts.attributes.unit_of_measurement) || ""}` : ""};` +
        `${hs ? hs.state : ""};` +
        `${bs ? `${bs.state}|${bs.attributes && bs.attributes.battery_low === true ? "1" : "0"}` : ""}`
      );
    }
    return parts.join("||");
  }

  async _fetchHistory({ background = false } = {}) {
    if (!this._hass || !this._config) return;
    const hrs = this._hrs;
    const seq = ++this._fetchSeq;
    const idSet = new Set();
    for (const s of this._config.sensors) {
      if (s.temp) idSet.add(s.temp);
      if (s.humidity) idSet.add(s.humidity);
    }
    const ids = [...idSet];
    const now = Date.now();
    if (!ids.length) {
      this._histState = { status: "ok", hrs, t0: now - hrs * 3600000, t1: now, temp: {}, humidity: {} };
      this._renderCharts();
      return;
    }
    if (!background || this._histState.status !== "ok" || this._histState.hrs !== hrs) {
      this._histState = { status: "loading", hrs, t0: now - hrs * 3600000, t1: now, temp: {}, humidity: {} };
      this._renderCharts();
    }
    try {
      const startIso = new Date(now - hrs * 3600000).toISOString();
      const res = await sendWS(this._hass, {
        type: "history/history_during_period",
        start_time: startIso,
        entity_ids: ids,
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      if (seq !== this._fetchSeq) return;
      const temp = {};
      const humidity = {};
      const t1 = Math.max(now, Date.now());
      const t0 = now - hrs * 3600000;
      for (let i = 0; i < this._config.sensors.length; i++) {
        const s = this._config.sensors[i];
        if (s.temp) {
          const st = this._hass && this._hass.states && this._hass.states[s.temp];
          const isC = Boolean(st && st.attributes && st.attributes.unit_of_measurement === "°C");
          const rawPts = parseHistorySeries(res && res[s.temp], isC);
          temp[i] = downsample(clipToWindow(rawPts, t0, t1), MAX_POINTS);
        }
        if (s.humidity) {
          const rawPts = parseHistorySeries(res && res[s.humidity], false);
          humidity[i] = downsample(clipToWindow(rawPts, t0, t1), MAX_POINTS);
        }
      }
      this._histState = { status: "ok", hrs, t0, t1, temp, humidity };
      this._renderCharts();
    } catch (err) {
      if (seq !== this._fetchSeq) return;
      this._histState = { status: "error", hrs, err: err && err.message ? err.message : String(err), temp: {}, humidity: {} };
      this._renderCharts();
    }
  }

  _onClick(e) {
    const target = e.target && e.target.closest ? e.target : null;
    if (!target) return;

    const navEl = target.closest("[data-nav]");
    if (navEl) {
      const path = navEl.dataset.nav;
      if (path) {
        history.pushState(null, "", path);
        window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true }));
      }
      return;
    }

    const moreEl = target.closest("[data-moreinfo]");
    if (moreEl) {
      const entityId = moreEl.dataset.moreinfo;
      if (entityId) {
        this.dispatchEvent(
          new CustomEvent("hass-more-info", {
            detail: { entityId },
            bubbles: true,
            composed: true,
          })
        );
      }
      return;
    }

    const hrsEl = target.closest("[data-hrs]");
    if (hrsEl) {
      const next = Number(hrsEl.dataset.hrs);
      if (next && next !== this._hrs) {
        this._hrs = next;
        this._renderRange();
        this._fetchHistory();
      }
      return;
    }

    const legEl = target.closest("[data-chart][data-idx]");
    if (legEl) {
      const kind = legEl.dataset.chart;
      const idx = Number(legEl.dataset.idx);
      const set = this._hidden[kind];
      if (set && !isNaN(idx)) {
        if (set.has(idx)) set.delete(idx);
        else set.add(idx);
        this._renderCharts();
      }
    }
  }

  _renderLive() {
    if (!this.shadowRoot || !this._config) return;
    const headSlot = this.shadowRoot.getElementById("head-slot");
    const tilesSlot = this.shadowRoot.getElementById("tiles-slot");
    if (headSlot) headSlot.innerHTML = this._headerHtml();
    if (tilesSlot) tilesSlot.innerHTML = this._tilesHtml();
  }

  _renderRange() {
    if (!this.shadowRoot || !this._config) return;
    const slot = this.shadowRoot.getElementById("range-slot");
    if (!slot) return;
    slot.innerHTML =
      `<div class="range-bar">` +
      `<div class="seg" role="group" aria-label="History Range">` +
      RANGE_BTNS.map(([hrs, label]) => {
        const on = this._hrs === hrs;
        return `<button type="button" class="segb ${on ? "on" : ""}" data-hrs="${hrs}" aria-pressed="${on ? "true" : "false"}">${esc(label)}</button>`;
      }).join("") +
      `</div>` +
      `</div>`;
  }

  _renderCharts() {
    if (!this.shadowRoot || !this._config) return;
    const slot = this.shadowRoot.getElementById("charts-slot");
    if (!slot) return;
    slot.innerHTML =
      `<div class="charts">` +
      this._chartPanelHtml("temp", "Temperature") +
      this._chartPanelHtml("humidity", "Humidity") +
      `</div>`;
  }

  _updateLegendLatest() {
    if (!this.shadowRoot || !this._config) return;
    const els = this.shadowRoot.querySelectorAll(".leg-item[data-chart][data-idx]");
    els.forEach((el) => {
      const kind = el.dataset.chart;
      const idx = Number(el.dataset.idx);
      const valEl = el.querySelector(".leg-val");
      if (valEl && this._config.sensors[idx]) {
        valEl.textContent = this._latestValueText(kind, idx);
      }
    });
  }

  _headerHtml() {
    const cfg = this._config;
    const roomSensor = cfg.sensors.find((s) => s.room);
    let bigLine = "";
    if (roomSensor) {
      const tf = readTempF(this._hass, roomSensor.temp);
      const hv = readNum(this._hass, roomSensor.humidity);
      const bits = [];
      if (!isNaN(tf)) bits.push(`${tf.toFixed(1)}°F`);
      if (!isNaN(hv)) bits.push(`${Math.round(hv)}%`);
      if (bits.length) {
        bigLine = `<div class="big">${esc(bits.join(" · "))}</div>`;
      }
    }
    const noteLine = cfg.alert && cfg.alert.note
      ? `<div class="muted">${esc(cfg.alert.note)}</div>`
      : "";

    const rightBtns = [];
    if (cfg.back) {
      rightBtns.push(
        `<button type="button" class="primary alt backbtn" data-nav="${esc(cfg.back.path)}">‹ ${esc(cfg.back.label)}</button>`
      );
    }
    if (cfg.alert && cfg.alert.entity) {
      const st = this._hass && this._hass.states && this._hass.states[cfg.alert.entity];
      const isOn = Boolean(st && st.state === "on");
      rightBtns.push(
        `<button type="button" class="alertchip ${isOn ? "on" : "off"}" data-moreinfo="${esc(cfg.alert.entity)}">` +
        `<span class="dot ${isOn ? "on" : "off"}" aria-hidden="true"></span>` +
        `<span>${esc(cfg.alert.label)} ${isOn ? "On" : "Off"}</span>` +
        `</button>`
      );
    }

    return (
      `<div class="head">` +
      `<div class="hleft"><div class="title">${esc(cfg.title)}</div>${bigLine}${noteLine}</div>` +
      (rightBtns.length ? `<div class="hbtns">${rightBtns.join("")}</div>` : "") +
      `</div>`
    );
  }

  _tilesHtml() {
    const tiles = this._config.sensors.map((s) => {
      const tf = readTempF(this._hass, s.temp);
      const hv = readNum(this._hass, s.humidity);
      const tempOffline = Boolean(s.temp) && isNaN(tf);

      let readingHtml = "";
      if (tempOffline) {
        readingHtml = `<span class="offline">Offline</span>`;
        if (!isNaN(hv)) readingHtml += ` <span class="trh">${Math.round(hv)}%</span>`;
      } else {
        const parts = [];
        if (!isNaN(tf)) parts.push(`<span class="ttemp">${tf.toFixed(1)}°F</span>`);
        if (!isNaN(hv)) parts.push(`<span class="trh">${Math.round(hv)}%</span>`);
        readingHtml = parts.join(" ");
      }

      let battHtml = "";
      if (s.battery) {
        const bst = this._hass && this._hass.states && this._hass.states[s.battery];
        const bVal = bst ? parseFloat(bst.state) : NaN;
        const bLowAttr = Boolean(bst && bst.attributes && bst.attributes.battery_low === true);
        if (!isNaN(bVal)) {
          let cls = "tbatt";
          if (bLowAttr || bVal < 15) cls += " batt-low";
          else if (bVal < 30) cls += " batt-warn";
          battHtml = `<div class="${cls}">Battery ${Math.round(bVal)}%</div>`;
        } else {
          battHtml = `<div class="tbatt batt-none">Battery No Data</div>`;
        }
      }

      const actionAttr = s.path
        ? `data-nav="${esc(s.path)}"`
        : s.temp
          ? `data-moreinfo="${esc(s.temp)}"`
          : s.humidity
            ? `data-moreinfo="${esc(s.humidity)}"`
            : "";

      return (
        `<button type="button" class="tile" ${actionAttr}>` +
        `<div class="tname">${esc(s.name)}</div>` +
        `<div class="tread">${readingHtml || `<span class="muted">—</span>`}</div>` +
        battHtml +
        `</button>`
      );
    }).join("");

    return `<div class="sect2"><span>Right Now</span></div><div class="grid">${tiles}</div>`;
  }

  _latestValueText(kind, idx) {
    const s = this._config.sensors[idx];
    if (!s) return "—";
    if (kind === "temp") {
      const live = readTempF(this._hass, s.temp);
      if (!isNaN(live)) return `${live.toFixed(1)}°F`;
      const pts = this._histState.temp && this._histState.temp[idx];
      if (pts && pts.length) return `${pts[pts.length - 1][1].toFixed(1)}°F`;
      return "—";
    }
    const live = readNum(this._hass, s.humidity);
    if (!isNaN(live)) return `${Math.round(live)}%`;
    const pts = this._histState.humidity && this._histState.humidity[idx];
    if (pts && pts.length) return `${Math.round(pts[pts.length - 1][1])}%`;
    return "—";
  }

  _chartPanelHtml(kind, heading) {
    const hs = this._histState;
    const sensors = this._config.sensors;
    const configured = [];
    for (let i = 0; i < sensors.length; i++) {
      if (sensors[i][kind]) configured.push({ idx: i, sensor: sensors[i], color: PALETTE[i % PALETTE.length] });
    }

    let bodyHtml = "";
    if (hs.status === "idle" || hs.status === "loading") {
      bodyHtml = `<div class="chart-state muted">Loading…</div>`;
    } else if (hs.status === "error") {
      bodyHtml = `<div class="chart-state bad">Couldn't Load History</div>`;
    } else {
      const seriesMap = hs[kind] || {};
      const hidden = this._hidden[kind];
      const allWithData = configured.filter((c) => seriesMap[c.idx] && seriesMap[c.idx].length > 0);
      if (!allWithData.length) {
        bodyHtml = `<div class="chart-state muted">No History Yet</div>`;
      } else {
        const visible = allWithData.filter((c) => !hidden.has(c.idx));
        const rangeSource = visible.length ? visible : allWithData;
        let lo = Infinity;
        let hi = -Infinity;
        for (const c of rangeSource) {
          const pts = seriesMap[c.idx];
          for (let j = 0; j < pts.length; j++) {
            const v = pts[j][1];
            if (v < lo) lo = v;
            if (v > hi) hi = v;
          }
        }
        const yRange = niceYRange(lo, hi, kind);
        const W = 460;
        const H = 220;
        const padL = 46;
        const padR = 12;
        const padT = 14;
        const padB = 28;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;
        const t0 = hs.t0;
        const t1 = hs.t1 > t0 ? hs.t1 : t0 + 1;
        const px = (t) => padL + ((t - t0) / (t1 - t0)) * plotW;
        const py = (v) => padT + plotH - ((v - yRange.min) / (yRange.max - yRange.min)) * plotH;

        const yGrid = yRange.ticks.map((v) => {
          const y = py(v).toFixed(1);
          const lbl = kind === "temp"
            ? `${Number.isInteger(v) ? v : v.toFixed(1)}°F`
            : `${Math.round(v)}%`;
          return (
            `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" class="grid-line"/>` +
            `<text x="${padL - 6}" y="${y}" text-anchor="end" dominant-baseline="middle" class="axis-lbl">${esc(lbl)}</text>`
          );
        }).join("");

        const xTicks = buildXTicks(t0, t1, hs.hrs);
        const xGrid = xTicks.map((tk) => {
          const xNum = px(tk.ts);
          const x = xNum.toFixed(1);
          let anchor = "middle";
          if (xNum < padL + 22) anchor = "start";
          else if (xNum > W - padR - 22) anchor = "end";
          return (
            `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" class="grid-line-v"/>` +
            `<text x="${x}" y="${H - 8}" text-anchor="${anchor}" class="axis-lbl">${esc(tk.label)}</text>`
          );
        }).join("");

        const paths = visible.map((c) => {
          const pts = seriesMap[c.idx];
          const d = pts
            .map((p, k) => `${k === 0 ? "M" : "L"}${px(p[0]).toFixed(1)} ${py(p[1]).toFixed(1)}`)
            .join(" ");
          return `<path class="series-line" data-sensor="${c.idx}" d="${d}" fill="none" stroke="${c.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
        }).join("");

        bodyHtml =
          `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(heading)} Chart">` +
          yGrid +
          xGrid +
          paths +
          `</svg>`;
      }
    }

    const legendHtml = configured.length
      ? `<div class="legend">${configured.map((c) => {
          const isOff = this._hidden[kind].has(c.idx);
          const latest = this._latestValueText(kind, c.idx);
          return (
            `<button type="button" class="leg-item ${isOff ? "off" : ""}" data-chart="${kind}" data-idx="${c.idx}" aria-pressed="${isOff ? "false" : "true"}">` +
            `<span class="leg-dot" style="background:${c.color}" aria-hidden="true"></span>` +
            `<span class="leg-name">${esc(c.sensor.name)}</span>` +
            `<span class="leg-val">${esc(latest)}</span>` +
            `</button>`
          );
        }).join("")}</div>`
      : "";

    return (
      `<section class="panel" data-chart-panel="${kind}">` +
      `<div class="sect2 panel-head"><span>${esc(heading)}</span></div>` +
      bodyHtml +
      legendHtml +
      `</section>`
    );
  }
}

const STYLE = `
:host {
  display: block;
  --t-ink: #efe6d6;
  --t-soft: #a9997f;
  --t-line: #3b3228;
  --t-accent: #e39b3f;
  --t-sand: #dcbc82;
  --t-ok: #93b46c;
  --t-warn: #e8a640;
  --t-late: #dc664d;
}
*, *::before, *::after { box-sizing: border-box; }
ha-card {
  display: block;
  max-width: 1040px;
  margin: 0 auto;
  background: radial-gradient(120% 70% at 0% 0%, #33281c 0%, #1c1814 55%, #161310 100%);
  color: var(--t-ink);
  border: 1px solid var(--t-line);
  border-radius: 18px;
  padding: 20px;
  box-shadow: inset 0 1px 0 rgba(255,220,160,.06);
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}
.hleft { min-width: 0; }
.title {
  font-family: Georgia, "Iowan Old Style", "Palatino Linotype", serif;
  font-size: 1.5em;
  font-weight: 600;
  color: var(--t-sand);
  letter-spacing: .01em;
}
.big {
  font-size: 1.25em;
  font-weight: 600;
  color: var(--t-ink);
  margin-top: 4px;
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--t-soft);
  font-size: .9em;
  margin-top: 2px;
}
.hbtns {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
}
@media (max-width: 560px) {
  .head { flex-direction: column; }
  .hbtns { width: 100%; justify-content: flex-start; }
}
button.primary.alt {
  background: rgba(220,188,130,.06);
  color: var(--t-sand);
  border: 1px solid #5a4934;
  border-radius: 10px;
  padding: 8px 14px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
button.primary.alt:active { transform: scale(.98); }
.alertchip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: rgba(220,188,130,.06);
  color: var(--t-ink);
  border: 1px solid var(--t-line);
  border-radius: 999px;
  padding: 8px 13px;
  font: inherit;
  font-size: .9em;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.alertchip.on { border-color: rgba(147,180,108,.45); }
.alertchip.off { border-color: rgba(220,102,77,.45); }
.alertchip:active { transform: scale(.98); }
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex: none;
}
.dot.on { background: var(--t-ok); }
.dot.off { background: var(--t-late); }
.sect2 {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 18px 0 10px;
  font-family: Georgia, serif;
  font-weight: 600;
  font-size: 1.05em;
  color: var(--t-sand);
  border-bottom: 1px solid var(--t-line);
  padding-bottom: 6px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 10px;
}
.tile {
  text-align: left;
  background: linear-gradient(165deg, #2b241c 0%, #201b16 100%);
  border: 1px solid var(--t-line);
  border-radius: 14px;
  padding: 12px 13px;
  color: var(--t-ink);
  box-shadow: 0 3px 12px rgba(0,0,0,.35);
  cursor: pointer;
  font: inherit;
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.tile:active { transform: scale(.98); }
.tname {
  font-family: Georgia, serif;
  font-weight: 600;
  font-size: 1.02em;
  color: #f6ecdb;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.tread {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  font-variant-numeric: tabular-nums;
}
.ttemp {
  font-size: 1.25em;
  font-weight: 700;
  color: var(--t-ink);
}
.trh {
  font-size: .95em;
  font-weight: 600;
  color: var(--t-soft);
}
.offline {
  font-size: 1.05em;
  font-weight: 700;
  color: var(--t-late);
}
.tbatt {
  font-size: .8em;
  color: var(--t-soft);
  font-variant-numeric: tabular-nums;
}
.tbatt.batt-warn { color: var(--t-warn); font-weight: 600; }
.tbatt.batt-low { color: var(--t-late); font-weight: 600; }
.tbatt.batt-none { color: var(--t-soft); opacity: .8; }
.range-bar {
  display: flex;
  justify-content: flex-end;
  margin: 18px 0 12px;
}
.seg {
  display: inline-flex;
  gap: 6px;
}
.segb {
  min-width: 56px;
  border: 1px solid var(--t-line);
  border-radius: 8px;
  padding: 7px 14px;
  background: #221d18;
  color: var(--t-ink);
  font: inherit;
  font-size: .9em;
  font-weight: 600;
  cursor: pointer;
}
.segb.on {
  background: var(--t-accent);
  color: #1d1308;
  border-color: var(--t-accent);
}
.charts {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}
@media (min-width: 720px) {
  .charts { grid-template-columns: 1fr 1fr; }
}
.panel {
  background: linear-gradient(165deg, #2b241c 0%, #201b16 100%);
  border: 1px solid var(--t-line);
  border-radius: 14px;
  padding: 14px 14px 12px;
  box-shadow: 0 3px 12px rgba(0,0,0,.35);
  min-width: 0;
}
.panel-head {
  margin: 0 0 10px;
}
.chart-svg {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 8px;
  background: #1a1612;
}
.grid-line {
  stroke: #302820;
  stroke-width: 1;
}
.grid-line-v {
  stroke: #26201a;
  stroke-width: 1;
}
.axis-lbl {
  fill: var(--t-soft);
  font-size: 10.5px;
  font-family: system-ui, -apple-system, sans-serif;
}
.chart-state {
  min-height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: .92em;
  border-radius: 8px;
  background: #1a1612;
}
.chart-state.bad {
  color: var(--t-late);
  font-weight: 600;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.leg-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255,240,210,.04);
  border: 1px solid var(--t-line);
  border-radius: 999px;
  padding: 4px 10px;
  color: var(--t-ink);
  font: inherit;
  font-size: .82em;
  cursor: pointer;
  max-width: 100%;
}
.leg-item.off {
  opacity: .42;
  text-decoration: line-through;
}
.leg-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}
.leg-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.leg-val {
  color: var(--t-soft);
  font-variant-numeric: tabular-nums;
}
`;

if (!customElements.get("room-sensors-card")) {
  customElements.define("room-sensors-card", RoomSensorsCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "room-sensors-card",
  name: "Room Sensors",
  description: "Animal room temperature, humidity, and battery sensors with history charts",
});
})();
