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
const THEMES = new Set(["space", "ocean", "jungle", "dino", "popstar"]);
// Dino theme: volcano, hills, a long-neck and a T. rex, drawn here so nothing has to load.
const DINO_ART =
  `<svg class="art" viewBox="0 0 420 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true">` +
  `<path d="M150 170 L208 62 Q222 54 238 62 L300 170Z" fill="#5b3a2e"/>` +
  `<path d="M208 62 Q222 54 238 62 L246 80 Q238 90 232 78 Q226 104 218 80 Q210 92 202 74Z" fill="#ff7a2f"/>` +
  `<g fill="#f3d9b0" opacity=".55"><circle cx="222" cy="42" r="11"/><circle cx="236" cy="28" r="14"/><circle cx="256" cy="16" r="11"/></g>` +
  `<path d="M0 150 Q90 112 190 150 T420 140 V210 H0Z" fill="#2f6b3a"/>` +
  `<path d="M22 176 Q42 158 60 146 Q80 128 112 134 Q130 136 136 118 Q142 92 146 74 Q150 56 168 56 Q184 57 185 66 Q184 73 170 73 Q163 74 161 88 Q158 118 152 140 Q148 158 140 164 L140 192 H126 L124 168 Q104 174 88 168 L88 192 H74 L70 160 Q48 172 22 176Z" fill="#7ccf6b"/>` +
  `<circle cx="168" cy="63" r="2.6" fill="#12301a"/>` +
  `<g fill="#58ad4d"><circle cx="86" cy="146" r="5"/><circle cx="102" cy="142" r="6"/><circle cx="118" cy="148" r="5"/></g>` +
  `<path d="M404 176 Q380 166 366 146 Q352 128 330 126 Q318 124 318 112 Q318 100 306 94 Q290 86 270 92 Q258 96 260 106 L282 110 L262 114 Q266 124 284 124 Q292 126 292 138 L280 144 L284 149 L295 146 Q298 160 308 166 L304 184 L294 192 H316 L322 170 L338 168 L342 184 L334 192 H356 L354 160 Q378 176 404 176Z" fill="#ff9f43"/>` +
  `<circle cx="292" cy="99" r="3" fill="#3a1d05"/>` +
  `<path d="M264 107 l4 5 l4 -4 l4 5 l4 -3Z" fill="#fff"/>` +
  `<path d="M0 188 Q110 172 220 188 T420 184 V210 H0Z" fill="#1f4d2a"/>` +
  `<g stroke="#3f8d47" stroke-width="5" stroke-linecap="round" fill="none"><path d="M210 200 Q206 178 192 170 M210 200 Q211 176 214 166 M210 200 Q216 180 232 174"/><path d="M400 204 Q396 186 386 180 M400 204 Q402 184 408 178"/></g>` +
  `</svg>`;

// Pop star theme: a dancer on his toes in a fedora and one sparkly glove, on a light-up floor.
const POP_ART =
  `<svg class="art" viewBox="0 0 420 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true">` +
  `<path d="M210 -10 L110 160 H310Z" fill="#fff" opacity=".30"/><path d="M40 -10 L0 150 H100Z" fill="#ff5fa2" opacity=".22"/><path d="M380 -10 L320 150 H420Z" fill="#5ad1ff" opacity=".22"/>` +
  `<ellipse cx="210" cy="104" rx="66" ry="72" fill="#fff" opacity=".28"/>` +
  `<g stroke="#120b22" stroke-width="2.5"><path d="M-10 152 L34 152 L-8 166 L-62 166Z" fill="#7dff9b" opacity="0.95"/><path d="M34 152 L78 152 L46 166 L-8 166Z" fill="#ffd23f" opacity="0.5"/><path d="M78 152 L122 152 L101 166 L46 166Z" fill="#5ad1ff" opacity="0.95"/><path d="M122 152 L166 152 L156 166 L101 166Z" fill="#7dff9b" opacity="0.5"/><path d="M166 152 L210 152 L210 166 L156 166Z" fill="#ffd23f" opacity="0.95"/><path d="M210 152 L254 152 L264 166 L210 166Z" fill="#5ad1ff" opacity="0.5"/><path d="M254 152 L298 152 L319 166 L264 166Z" fill="#7dff9b" opacity="0.95"/><path d="M298 152 L342 152 L374 166 L319 166Z" fill="#ffd23f" opacity="0.5"/><path d="M342 152 L386 152 L428 166 L374 166Z" fill="#5ad1ff" opacity="0.95"/><path d="M386 152 L430 152 L482 166 L428 166Z" fill="#7dff9b" opacity="0.5"/><path d="M-62 166 L-8 166 L-62 184 L-130 184Z" fill="#ff5fa2" opacity="0.5"/><path d="M-8 166 L46 166 L6 184 L-62 184Z" fill="#a76bff" opacity="0.95"/><path d="M46 166 L101 166 L74 184 L6 184Z" fill="#ff8a3a" opacity="0.5"/><path d="M101 166 L156 166 L142 184 L74 184Z" fill="#ff5fa2" opacity="0.95"/><path d="M156 166 L210 166 L210 184 L142 184Z" fill="#a76bff" opacity="0.5"/><path d="M210 166 L264 166 L278 184 L210 184Z" fill="#ff8a3a" opacity="0.95"/><path d="M264 166 L319 166 L346 184 L278 184Z" fill="#ff5fa2" opacity="0.5"/><path d="M319 166 L374 166 L414 184 L346 184Z" fill="#a76bff" opacity="0.95"/><path d="M374 166 L428 166 L482 184 L414 184Z" fill="#ff8a3a" opacity="0.5"/><path d="M428 166 L482 166 L550 184 L482 184Z" fill="#ff5fa2" opacity="0.95"/><path d="M-130 184 L-62 184 L-140 210 L-228 210Z" fill="#7dff9b" opacity="0.95"/><path d="M-62 184 L6 184 L-52 210 L-140 210Z" fill="#ffd23f" opacity="0.5"/><path d="M6 184 L74 184 L35 210 L-52 210Z" fill="#5ad1ff" opacity="0.95"/><path d="M74 184 L142 184 L122 210 L35 210Z" fill="#7dff9b" opacity="0.5"/><path d="M142 184 L210 184 L210 210 L122 210Z" fill="#ffd23f" opacity="0.95"/><path d="M210 184 L278 184 L298 210 L210 210Z" fill="#5ad1ff" opacity="0.5"/><path d="M278 184 L346 184 L385 210 L298 210Z" fill="#7dff9b" opacity="0.95"/><path d="M346 184 L414 184 L472 210 L385 210Z" fill="#ffd23f" opacity="0.5"/><path d="M414 184 L482 184 L560 210 L472 210Z" fill="#5ad1ff" opacity="0.95"/><path d="M482 184 L550 184 L648 210 L560 210Z" fill="#7dff9b" opacity="0.5"/></g>` +
  `<ellipse cx="212" cy="176" rx="52" ry="8" fill="#fff" opacity=".55"/>` +
  `<g fill="none" stroke="#0c0a12" stroke-linecap="round" stroke-linejoin="round">` +
  `<path d="M205 112 L190 138 L199 160" stroke-width="13"/><path d="M216 112 L240 134 L232 160" stroke-width="13"/>` +
  `<path d="M226 74 L250 62 L231 42" stroke-width="10"/><path d="M200 74 L176 90 L152 78" stroke-width="10"/></g>` +
  `<g stroke="#fff" stroke-width="8"><path d="M199 160 L200 167"/><path d="M232 160 L231 167"/></g>` +
  `<path d="M194 166 L206 166 L203 180 L195 178Z" fill="#0c0a12"/><path d="M225 166 L237 166 L236 178 L228 180Z" fill="#0c0a12"/>` +
  `<path d="M194 68 Q212 60 231 68 L225 118 H198Z" fill="#0c0a12"/><path d="M206 66 L218 66 L212 96Z" fill="#fff"/><path d="M211 68 H214 L215 90 L212 95 L209 90Z" fill="#0c0a12"/>` +
  `<path d="M198 111 H225 L224 117 H199Z" fill="#ffd23f"/>` +
  `<ellipse cx="212" cy="50" rx="11" ry="13" fill="#0c0a12"/><path d="M203 55 Q198 64 203 70 L208 62Z" fill="#0c0a12"/>` +
  `<g transform="rotate(-13 212 42)"><path d="M196 42 Q197 23 206 25 Q212 29 218 25 Q227 23 228 42Z" fill="#0c0a12"/><rect x="196" y="36" width="32" height="5" fill="#fff"/><ellipse cx="211" cy="43" rx="25" ry="4.6" fill="#0c0a12"/></g>` +
  `<circle cx="150" cy="77" r="7.5" fill="#fff"/><path d="M147 72 L141 63 M150 70 L148 60 M144 76 L135 71" stroke="#fff" stroke-width="4" stroke-linecap="round"/>` +
  `<path d="M131 45 L133.4 53.6 L142 56 L133.4 58.4 L131 67 L128.6 58.4 L120 56 L128.6 53.6Z" fill="#fff"/><path d="M158 52 L159.3 56.7 L164 58 L159.3 59.3 L158 64 L156.7 59.3 L152 58 L156.7 56.7Z" fill="#fff"/><path d="M60 39 L61.5 44.5 L67 46 L61.5 47.5 L60 53 L58.5 47.5 L53 46 L58.5 44.5Z" fill="#fff"/><path d="M352 31 L354.0 38.0 L361 40 L354.0 42.0 L352 49 L350.0 42.0 L343 40 L350.0 38.0Z" fill="#fff"/><path d="M318 79 L319.1 82.9 L323 84 L319.1 85.1 L318 89 L316.9 85.1 L313 84 L316.9 82.9Z" fill="#fff"/><path d="M96 87 L97.1 90.9 L101 92 L97.1 93.1 L96 97 L94.9 93.1 L91 92 L94.9 90.9Z" fill="#fff"/>` +
  `</svg>`;

const ART = { dino: DINO_ART, popstar: POP_ART };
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
      (ART[theme] || "") +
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
.page { min-height: calc(100vh - 56px); position: relative; overflow: hidden; }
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
.dino { background: linear-gradient(180deg, #7a2f1d 0%, #a84c27 45%, #6d6a2c 80%, #3f6b33 100%); }
.dino::before { opacity: .13; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='150' fill='%23ffe2a8'%3E%3Cg transform='translate(34 40) rotate(20)'%3E%3Cellipse cx='0' cy='5' rx='5' ry='6'/%3E%3Cellipse cx='-6' cy='-6' rx='2.4' ry='6' transform='rotate(-24 -6 -6)'/%3E%3Cellipse cx='0' cy='-9' rx='2.4' ry='6.5'/%3E%3Cellipse cx='6' cy='-6' rx='2.4' ry='6' transform='rotate(24 6 -6)'/%3E%3C/g%3E%3Cg transform='translate(78 96) rotate(28)'%3E%3Cellipse cx='0' cy='5' rx='5' ry='6'/%3E%3Cellipse cx='-6' cy='-6' rx='2.4' ry='6' transform='rotate(-24 -6 -6)'/%3E%3Cellipse cx='0' cy='-9' rx='2.4' ry='6.5'/%3E%3Cellipse cx='6' cy='-6' rx='2.4' ry='6' transform='rotate(24 6 -6)'/%3E%3C/g%3E%3Cg transform='translate(128 44) rotate(20)'%3E%3Cellipse cx='0' cy='5' rx='5' ry='6'/%3E%3Cellipse cx='-6' cy='-6' rx='2.4' ry='6' transform='rotate(-24 -6 -6)'/%3E%3Cellipse cx='0' cy='-9' rx='2.4' ry='6.5'/%3E%3Cellipse cx='6' cy='-6' rx='2.4' ry='6' transform='rotate(24 6 -6)'/%3E%3C/g%3E%3Cg transform='translate(166 110) rotate(28)'%3E%3Cellipse cx='0' cy='5' rx='5' ry='6'/%3E%3Cellipse cx='-6' cy='-6' rx='2.4' ry='6' transform='rotate(-24 -6 -6)'/%3E%3Cellipse cx='0' cy='-9' rx='2.4' ry='6.5'/%3E%3Cellipse cx='6' cy='-6' rx='2.4' ry='6' transform='rotate(24 6 -6)'/%3E%3C/g%3E%3C/svg%3E"); background-size: 200px 150px; }
.dino .status, .popstar .status { margin-top: 0; }
.popstar { background: linear-gradient(180deg, #120b22 0%, #2b0f3f 55%, #5a0f2b 100%); }
.popstar::before { opacity: .5; background-size: 90px 90px;
  background-image: radial-gradient(circle at 14px 18px, #fff 1.4px, transparent 2px), radial-gradient(circle at 58px 34px, #ffd23f 1.1px, transparent 1.7px), radial-gradient(circle at 34px 70px, #fff 1px, transparent 1.6px), radial-gradient(circle at 78px 80px, #c9d4ff 1.4px, transparent 2px); }
.popstar .orb { border-color: #ffd23f; background: radial-gradient(circle, rgba(255,255,255,.55) 1.5px, transparent 2px) 0 0 / 11px 11px, #241a33; }
.popstar.on .orb { background: radial-gradient(circle, rgba(255,255,255,.95) 1.8px, transparent 2.4px) 0 0 / 11px 11px, var(--glow); border-color: #fff; }
.popstar section { background: rgba(170, 16, 40, .5); border: 2px solid rgba(255, 210, 63, .55); }
.popstar .art { background: linear-gradient(180deg, #1b1140, #4a1f86); }
.dino .orb { width: 98px; height: 122px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; }
.dino section { background: rgba(50, 18, 6, .5); }
.art { display: block; width: 100%; max-width: 520px; margin: -4px auto 0; aspect-ratio: 2 / 1; border-radius: 26px; background: linear-gradient(180deg, #ffb35c, #ffd98f); box-shadow: 0 8px 22px rgba(0,0,0,.3); }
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
