// Kid Lights card for Home Assistant: one bedroom light as a big, friendly remote.
// Self-contained, config-driven (name, entity, theme, party script, scenes); no hardcoded entities.
(() => {
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const COLORS = [
  { name: "Red", rgb: [255, 40, 30] },
  { name: "Orange", rgb: [255, 120, 0] },
  { name: "Yellow", rgb: [255, 200, 30] },
  { name: "Green", rgb: [40, 220, 80] },
  { name: "Teal", rgb: [0, 210, 200] },
  { name: "Blue", rgb: [30, 100, 255] },
  { name: "Purple", rgb: [150, 60, 255] },
  { name: "Pink", rgb: [255, 70, 170] },
];
const THEMES = new Set(["space", "ocean", "jungle"]);
const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? c : "#6aa9e8");

class KidLightsCard extends HTMLElement {
  static getStubConfig() {
    return { name: "My", entity: "light.bedroom", theme: "space", scenes: [] };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("kid-lights-card needs an entity");
    this._config = config;
    this._built = false;
    if (this._hass) this._update();
  }

  getCardSize() {
    return 8;
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 3000 }, bubbles: true, composed: true }));
  }

  _call(service, data, okMsg) {
    const [domain, name] = String(service).split(".");
    return Promise.resolve()
      .then(() => this._hass.callService(domain, name, data || {}))
      .then(() => { if (okMsg) this._toast(okMsg); })
      .catch((err) => this._toast("Failed: " + ((err && err.message) || err || "Unknown error")));
  }

  // A picked color or brightness has to end the Party show first, or the show paints over it.
  _light(data, okMsg) {
    const party = this._config.party;
    const st = party && this._hass.states[party];
    const stop = st && st.state === "on"
      ? this._call("script.turn_off", { entity_id: party })
      : Promise.resolve();
    return stop.then(() => this._call("light.turn_on", { entity_id: this._config.entity, ...data }, okMsg));
  }

  _togglePower() {
    const st = this._hass.states[this._config.entity];
    const party = this._config.party;
    if (st && st.state === "on") {
      const pst = party && this._hass.states[party];
      const stop = pst && pst.state === "on" ? this._call("script.turn_off", { entity_id: party }) : Promise.resolve();
      return stop.then(() => this._call("light.turn_off", { entity_id: this._config.entity }, "Lights Off"));
    }
    return this._call("light.turn_on", { entity_id: this._config.entity }, "Lights On");
  }

  _build() {
    const c = this._config;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => {
        const t = e.target && e.target.closest ? e.target.closest("[data-power],[data-scene],[data-color]") : null;
        if (!t || !this._hass) return;
        if (t.hasAttribute("data-power")) this._togglePower();
        else if (t.hasAttribute("data-scene")) {
          const s = (this._config.scenes || [])[Number(t.getAttribute("data-scene"))];
          if (s && s.service) this._call(s.service, {}, s.name);
        } else {
          const col = COLORS[Number(t.getAttribute("data-color"))];
          if (col) this._light({ rgb_color: col.rgb }, col.name);
        }
      });
      this.shadowRoot.addEventListener("input", (e) => {
        if (!e.target || !e.target.hasAttribute("data-bri")) return;
        this._dragging = true;
        this._pct.textContent = `${e.target.value}%`;
        e.target.style.setProperty("--v", `${e.target.value}%`);
      });
      this.shadowRoot.addEventListener("change", (e) => {
        if (!e.target || !e.target.hasAttribute("data-bri")) return;
        this._dragging = false;
        this._light({ brightness_pct: Number(e.target.value) }, `Brightness ${e.target.value}%`);
      });
    }
    const theme = THEMES.has(c.theme) ? c.theme : "space";
    const scenes = (c.scenes || [])
      .map((s, i) =>
        `<button type="button" class="scene" data-scene="${i}" style="--c:${safeColor(s.color)}">` +
        `<ha-icon icon="${esc(s.icon || "mdi:lightbulb")}"></ha-icon><b>${esc(s.name || "")}</b></button>`)
      .join("");
    const colors = COLORS
      .map((col, i) => `<button type="button" class="sw" data-color="${i}" aria-label="${col.name}" style="--c:rgb(${col.rgb.join(",")})"></button>`)
      .join("");
    this.shadowRoot.innerHTML =
      `<style>${STYLE}</style><div class="page ${theme}"><div class="wrap">` +
      `<div class="top"><h1>${esc(c.name || "My")}<span>Room</span></h1>` +
      `<button type="button" class="orb" data-power aria-label="Lights On Or Off"><ha-icon icon="mdi:power"></ha-icon></button></div>` +
      `<div class="status" role="status"></div>` +
      `<div class="scenes">${scenes}</div>` +
      `<section><h2>Pick A Color</h2><div class="sws">${colors}</div></section>` +
      `<section><h2>Brightness<span class="pct"></span></h2><input type="range" min="1" max="100" step="1" data-bri aria-label="Brightness"></section>` +
      `</div></div>`;
    this._page = this.shadowRoot.querySelector(".page");
    this._status = this.shadowRoot.querySelector(".status");
    this._pct = this.shadowRoot.querySelector(".pct");
    this._slider = this.shadowRoot.querySelector("[data-bri]");
    this._built = true;
  }

  // Only patches values after the first build, so an update never yanks the slider mid-drag.
  _update() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const st = this._hass.states[this._config.entity];
    const pst = this._config.party && this._hass.states[this._config.party];
    const missing = !st || st.state === "unavailable" || st.state === "unknown";
    const on = Boolean(st && st.state === "on");
    const party = Boolean(pst && pst.state === "on");
    const a = (st && st.attributes) || {};
    const bri = on && Number.isFinite(Number(a.brightness)) && a.brightness !== null
      ? Math.max(1, Math.round((Number(a.brightness) / 255) * 100)) : 0;
    const rgb = Array.isArray(a.rgb_color) && a.rgb_color.length === 3 ? a.rgb_color.map((n) => Number(n) || 0) : [255, 190, 110];
    this._page.classList.toggle("on", on);
    this._page.classList.toggle("party", party);
    this._page.style.setProperty("--glow", `rgb(${rgb.join(",")})`);
    this._status.textContent = missing ? "Lights Not Connected" : party ? "Party Time!" : on ? `Lights On · ${bri}%` : "Lights Off";
    if (!this._dragging) {
      this._pct.textContent = on ? `${bri}%` : "Off";
      this._slider.value = String(bri || 1);
      this._slider.style.setProperty("--v", `${bri}%`);
    }
  }
}

const STYLE = `
:host { display: block; min-height: 100%; background: #0b0e1a; color: #fff; color-scheme: dark;
  font-family: 'Manrope', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
*, *::before, *::after { box-sizing: border-box; }
.page { min-height: 100vh; position: relative; overflow: hidden; }
.space { background: linear-gradient(180deg, #0d1030 0%, #2a1a5e 60%, #4a2478 100%); }
.ocean { background: linear-gradient(180deg, #04263c 0%, #065a73 60%, #0b8a8f 100%); }
.jungle { background: linear-gradient(180deg, #08261a 0%, #12512f 60%, #2f7a35 100%); }
.page::before { content: ""; position: absolute; inset: 0; pointer-events: none; }
.space::before { opacity: .8; background-size: 210px 190px;
  background-image: radial-gradient(circle at 24px 30px, #fff 1.6px, transparent 2.2px), radial-gradient(circle at 130px 70px, #bcd0ff 1.2px, transparent 1.8px),
  radial-gradient(circle at 78px 128px, #ffe9a8 1.8px, transparent 2.4px), radial-gradient(circle at 184px 158px, #fff 1px, transparent 1.6px); }
.ocean::before { opacity: .35; background-size: 170px 210px;
  background-image: radial-gradient(circle at 30px 40px, transparent 7px, #bdf6ff 8px, transparent 9.5px), radial-gradient(circle at 120px 100px, transparent 12px, #bdf6ff 13px, transparent 14.5px),
  radial-gradient(circle at 66px 170px, transparent 4px, #bdf6ff 5px, transparent 6.5px); }
.jungle::before { opacity: .22; background-size: 120px 120px;
  background-image: radial-gradient(ellipse 34px 12px at 30px 30px, #b9f08a 98%, transparent), radial-gradient(ellipse 12px 34px at 90px 80px, #b9f08a 98%, transparent); }
.wrap { position: relative; max-width: 760px; margin: 0 auto; padding: 24px 18px 32px; display: flex; flex-direction: column; gap: 20px; }
.top { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
h1 { margin: 0; font-size: clamp(38px, 11vw, 60px); line-height: .95; font-weight: 900; letter-spacing: -.03em; min-width: 0; overflow-wrap: anywhere; }
h1 span { display: block; font-size: .5em; font-weight: 700; letter-spacing: 0; opacity: .75; margin-top: 6px; }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
button:focus-visible, input:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
button:active { transform: scale(.95); }
.orb { width: 104px; height: 104px; flex: none; border-radius: 50%; border: 3px solid rgba(255,255,255,.35); background: rgba(0,0,0,.3); display: grid; place-items: center; transition: box-shadow .3s, background .3s; }
.orb ha-icon { --mdc-icon-size: 46px; width: 46px; height: 46px; display: inline-flex; }
.on .orb { background: var(--glow); border-color: #fff; color: #1a1a1a; box-shadow: 0 0 48px 8px var(--glow); }
.status { font-size: 18px; font-weight: 700; opacity: .9; margin-top: -8px; }
.scenes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.scene { min-height: 124px; border: 0; border-radius: 26px; padding: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
  color: #1a1405; background: linear-gradient(160deg, color-mix(in srgb, var(--c) 80%, #fff), var(--c)); box-shadow: 0 8px 22px rgba(0,0,0,.3), inset 0 -5px 0 rgba(0,0,0,.16); }
.scene ha-icon { --mdc-icon-size: 46px; width: 46px; height: 46px; display: inline-flex; }
.scene b { font-size: 19px; font-weight: 800; }
section { background: rgba(0,0,0,.28); border-radius: 26px; padding: 18px; }
h2 { margin: 0 0 14px; font-size: 18px; font-weight: 800; display: flex; justify-content: space-between; }
.sws { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; justify-items: center; }
.sw { width: 60px; height: 60px; border-radius: 50%; border: 3px solid rgba(255,255,255,.85); background: var(--c); box-shadow: 0 5px 14px rgba(0,0,0,.35); }
input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 44px; margin: 0; border-radius: 22px; cursor: pointer;
  background: linear-gradient(90deg, #ffd66b var(--v, 0%), rgba(255,255,255,.18) var(--v, 0%)); }
input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 44px; height: 44px; border-radius: 50%; background: #fff; border: 0; box-shadow: 0 3px 10px rgba(0,0,0,.4); }
input[type=range]::-moz-range-thumb { width: 44px; height: 44px; border-radius: 50%; background: #fff; border: 0; }
@media (min-width: 640px) { .scenes { grid-template-columns: repeat(4, minmax(0, 1fr)); } .sws { grid-template-columns: repeat(8, minmax(0, 1fr)); } }
`;

if (!customElements.get("kid-lights-card")) customElements.define("kid-lights-card", KidLightsCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "kid-lights-card", name: "Kid Lights", description: "A big, colorful remote for one bedroom light" });
})();
