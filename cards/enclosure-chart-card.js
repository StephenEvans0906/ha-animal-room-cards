// Enclosure Chart card for Home Assistant: compact single-enclosure temperature
// and humidity history with shaded day/night ideal target band.
// Matches Home Assistant's default light and dark themes.
(() => {
const { esc, parse, readSensor, loadHist, histChartHtml } = window.ARC;
const REPTILES_LIST = "todo.reptiles";
const REFRESH_MS = 300000;
const TOGGLE_BTNS = [[24, "24h"], [168, "7d"]];

class EnclosureChartCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    if (this._initialized) {
      this._syncSub();
      this._render();
    }
  }

  getCardSize() { return 4; }

  set hass(hass) {
    const first = !this._initialized;
    this._hass = hass;
    if (first) {
      this._initialized = true;
      this._hrs = 24;
      this._hist = {};
      this._animals = null;
      this._animalsLoaded = false;
      this._lastSensorSnap = null;
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      this._syncSub();
      if (this.isConnected) this._startRefresh();
      this._render();
      return;
    }
    const snap = this._sensorSnap();
    if (snap !== this._lastSensorSnap) {
      this._lastSensorSnap = snap;
      this._render();
    }
  }

  connectedCallback() {
    this._startRefresh();
    if (this._hass) this._syncSub();
  }

  disconnectedCallback() {
    this._stopRefresh();
    this._unsub();
  }

  _animalName() {
    const raw = this._config && typeof this._config.animal === "string" ? this._config.animal.trim() : "";
    return raw;
  }

  _syncSub() {
    if (!this._hass || !this._hass.connection) return;
    if (this._animalName()) {
      if (!this._sub) {
        this._animalsLoaded = false;
        this._sub = this._hass.connection.subscribeMessage(
          (msg) => {
            this._animals = (msg && msg.items) || [];
            this._animalsLoaded = true;
            this._render();
          },
          { type: "todo/item/subscribe", entity_id: REPTILES_LIST }
        );
      }
    } else {
      this._unsub();
    }
  }

  _unsub() {
    if (this._sub) {
      this._sub.then((u) => u && u()).catch(() => {});
      this._sub = null;
    }
  }

  _isVisible() {
    if (!this.isConnected) return false;
    if (typeof document !== "undefined" && document.hidden) return false;
    return true;
  }

  _startRefresh() {
    if (!this._refreshTimer) {
      this._refreshTimer = setInterval(() => {
        if (this._isVisible()) {
          const src = this._resolveSource();
          if (src.status === "ok") this._loadHist(src, { force: true });
        }
      }, REFRESH_MS);
    }
    if (!this._onVis && typeof document !== "undefined") {
      this._onVis = () => {
        if (this._isVisible()) {
          const src = this._resolveSource();
          if (src.status === "ok") this._loadHist(src, { force: false });
        }
      };
      document.addEventListener("visibilitychange", this._onVis);
    }
  }

  _stopRefresh() {
    if (this._refreshTimer) {
      clearInterval(this._refreshTimer);
      this._refreshTimer = null;
    }
    if (this._onVis && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this._onVis);
      this._onVis = null;
    }
  }

  _resolveSource() {
    const cfg = this._config || {};
    const animalName = this._animalName();
    if (animalName) {
      if (!this._animalsLoaded) return { status: "loading", animalName };
      const needle = animalName.toLowerCase();
      const item = (this._animals || []).find(
        (it) => String(it.summary || "").trim().toLowerCase() === needle
      );
      if (!item) return { status: "not_found", animalName };
      const d = parse(item.description);
      return {
        status: "ok",
        name: item.summary,
        haTemp: d.haTemp || "",
        haRh: d.haRh || "",
        tgt: d.tgt && typeof d.tgt === "object" ? d.tgt : null,
      };
    }
    const haTemp = typeof cfg.temp === "string" ? cfg.temp.trim() : "";
    const haRh = typeof cfg.humidity === "string" ? cfg.humidity.trim() : "";
    const name = typeof cfg.name === "string" ? cfg.name.trim() : "";
    const tgt = cfg.tgt && typeof cfg.tgt === "object" ? cfg.tgt : null;
    if (!haTemp && !haRh) return { status: "unconfigured", name };
    return { status: "ok", name, haTemp, haRh, tgt };
  }

  _sensorSnap() {
    const src = this._resolveSource();
    if (src.status !== "ok" || !this._hass || !this._hass.states) return "";
    const t = src.haTemp ? this._hass.states[src.haTemp] : null;
    const h = src.haRh ? this._hass.states[src.haRh] : null;
    return `${src.haTemp}:${t ? `${t.state}|${t.attributes?.unit_of_measurement || ""}` : ""};${src.haRh}:${h ? h.state : ""}`;
  }

  _histKey(src, hrs) {
    return `${src.haTemp || ""}|${src.haRh || ""}|${hrs}`;
  }

  async _loadHist(src, { force = false } = {}) {
    if (!this._hass || !src || src.status !== "ok" || (!src.haTemp && !src.haRh)) return;
    const hrs = this._hrs || 24;
    const key = this._histKey(src, hrs);
    const cur = this._hist[key];
    if (cur && (cur.loading || cur.refreshing)) return;
    if (!force && cur && Date.now() - cur.at < REFRESH_MS) return;
    const prev = cur && !cur.err && (cur.t || cur.h) ? cur : null;
    this._hist[key] = prev ? { ...prev, refreshing: true } : { loading: true, at: Date.now() };
    if (!prev) this._render();
    const res = await loadHist(this._hass, { haTemp: src.haTemp, haRh: src.haRh, hrs });
    this._hist[key] = res;
    this._render();
  }

  _nowHtml(src) {
    const s = readSensor(this._hass, src);
    const cls = (f) => (f === null ? "" : f ? "in" : "out");
    const tVal = s && !isNaN(s.tf)
      ? `${s.tf.toFixed(1)}°F <span class="now-c">(${((s.tf - 32) * 5 / 9).toFixed(1)}°C)</span>`
      : `<span class="muted">—</span>`;
    const hVal = s && !isNaN(s.hv)
      ? `${Math.round(s.hv)}%`
      : `<span class="muted">—</span>`;
    const tCls = s && !isNaN(s.tf) ? cls(s.inT) : "";
    const hCls = s && !isNaN(s.hv) ? cls(s.inH) : "";
    return `<div class="now">${src.haTemp ? `<div class="now-temp ${tCls}">${tVal}</div>` : ""}${src.haRh ? `<div class="now-rh ${hCls}">${hVal}</div>` : ""}</div>`;
  }

  _render() {
    if (!this.shadowRoot) return;
    const cfg = this._config || {};
    const title = typeof cfg.title === "string" ? cfg.title.trim() : "";
    const src = this._resolveSource();
    this._lastSensorSnap = this._sensorSnap();
    const ariaName = title || src.name || cfg.name || cfg.animal || "Enclosure Chart";
    const titleHtml = title ? `<div class="title">${esc(title)}</div>` : "";

    let body = "";
    if (src.status === "loading") {
      body = `<div class="muted small">Loading…</div>`;
    } else if (src.status === "not_found") {
      body = `<div class="note muted">Not found: ${esc(src.animalName)}</div>`;
    } else if (src.status === "unconfigured" || (!src.haTemp && !src.haRh)) {
      body = `<div class="note muted">No sensors configured.</div>`;
    } else {
      const hrs = this._hrs || 24;
      const key = this._histKey(src, hrs);
      const h = this._hist[key];
      if (!h || (!h.loading && !h.refreshing && Date.now() - h.at >= REFRESH_MS)) {
        setTimeout(() => this._loadHist(src), 0);
      }
      body = `${this._nowHtml(src)}${histChartHtml({
        haTemp: src.haTemp,
        haRh: src.haRh,
        tgt: src.tgt,
        hrs,
        hist: h,
        buttons: TOGGLE_BTNS,
      })}`;
    }

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card aria-label="${esc(ariaName)}">${titleHtml}${body}</ha-card>`;
    this.shadowRoot.querySelectorAll("[data-hrs]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = +btn.dataset.hrs;
        if (next && next !== this._hrs) {
          this._hrs = next;
          this._render();
        }
      });
    });
  }
}

const STYLE = `
:host {
  display: block;
}
ha-card {
  padding: 12px 14px;
  color: var(--primary-text-color);
  box-sizing: border-box;
}
.title {
  font-size: 1.05em;
  font-weight: 700;
  margin-bottom: 6px;
  color: var(--primary-text-color);
}
.now {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-bottom: 6px;
}
.now-temp {
  font-size: 1.45em;
  font-weight: 700;
  line-height: 1.2;
}
.now-c {
  font-size: 0.72em;
  font-weight: 500;
  opacity: 0.85;
}
.now-rh {
  font-size: 1.3em;
  font-weight: 700;
  line-height: 1.2;
}
.in {
  color: var(--success-color, #43a047);
}
.out {
  color: var(--warning-color, #ffa000);
}
.muted {
  color: var(--secondary-text-color);
}
.small {
  font-size: 0.82em;
  line-height: 1.35;
}
.bad {
  margin: 6px 0;
  font-weight: 600;
  color: var(--warning-color, #ffa000);
}
.note {
  font-size: 0.9em;
  padding: 4px 0;
}
.seg {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.segb {
  flex: 1;
  min-height: 44px;
  min-width: 44px;
  padding: 8px 12px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 10px;
  background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
  color: var(--primary-text-color);
  font: inherit;
  font-size: 0.9em;
  font-weight: 600;
  cursor: pointer;
  box-sizing: border-box;
  touch-action: manipulation;
}
.segb.on {
  background: var(--primary-color, #03a9f4);
  color: var(--text-primary-color, #fff);
  border-color: var(--primary-color, #03a9f4);
}
.segb:focus-visible {
  outline: 2px solid var(--primary-color, #03a9f4);
  outline-offset: 2px;
}
.hist {
  width: 100%;
  height: 80px;
  display: block;
  margin-top: 4px;
  border-radius: 8px;
  background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
}
`;

if (!customElements.get("enclosure-chart-card")) {
  customElements.define("enclosure-chart-card", EnclosureChartCard);
}
window.customCards = window.customCards || [];
window.customCards.push({
  type: "enclosure-chart-card",
  name: "Enclosure Chart",
  description: "Temperature and humidity history with shaded ideal target band",
});
})();
