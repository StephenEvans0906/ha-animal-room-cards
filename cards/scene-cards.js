// Scene cards: a Home page under a desert sky (scene-home-card) and a truck seen from above (truck-xray-card).
// Built on home-card (templates, taps, confirms and data come from it) and shipped as its own file, dist/scene-cards.js,
// so it does not count against the main bundle. All entities, names and texts come from the dashboard config.
(() => {
const FONT = "https://cdn.jsdelivr.net/npm/@fontsource-variable/figtree@5.2.10/files/figtree-latin-wght-normal.woff2";
try {
  if (typeof FontFace === "function" && document.fonts && ![...document.fonts].some((f) => f.family === "Figtree")) {
    const f = new FontFace("Figtree", `url(${FONT})`, { weight: "300 900", display: "swap" });
    document.fonts.add(f);
    f.load().catch(() => {});
  }
} catch (e) {}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clock = (ms) => {
  const d = new Date(ms), h = d.getHours(), m = d.getMinutes();
  return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h >= 12 ? "PM" : "AM"}`;
};

// Morning, day, evening or night from the sun's real height, so it follows the seasons.
const timeOfDay = (sun, now = new Date()) => {
  const el = sun && sun.attributes ? Number(sun.attributes.elevation) : NaN;
  const am = now.getHours() < 12;
  if (Number.isFinite(el)) return el > 14 ? "day" : el > -8 ? (am ? "morning" : "evening") : "night";
  const h = now.getHours();
  return h < 6 || h >= 20 ? "night" : h < 9 ? "morning" : h < 17 ? "day" : "evening";
};

const saguaro = (x, y, k) => `<path transform="translate(${x} ${y})scale(${k})" d="M0 0V-92a9 9 0 0 1 18 0V0ZM-24-66a7 7 0 0 1 14 0v16H2v14H-14a10 10 0 0 1-10-10ZM42-78a7 7 0 0 0-14 0v22H16v14h16a10 10 0 0 0 10-10Z" fill="var(--near)"/>`;
const cloud = (x, y, k) => `<path transform="translate(${x} ${y})scale(${k})" d="M20 40a20 20 0 0 1 4-39 30 30 0 0 1 56-6 24 24 0 0 1 34 22 12 12 0 0 1-4 23Z"/>`;
// kind: weather state; win: which windows are lit; car: truck at home; xmas: lights along the roof
const desert = ({ kind = "", win = [], car = false, xmas = false }) => {
  const wet = /rain|pour|lightning|hail/.test(kind), snow = /snow/.test(kind), grey = wet || snow || /^cloudy|fog/.test(kind), some = grey || /partly|windy/.test(kind);
  const stars = [[210, 150], [290, 215], [355, 160], [430, 225], [520, 170], [600, 205], [120, 190], [690, 150], [480, 140], [250, 260], [330, 250], [400, 130]];
  const glass = [[296, 34], [342, 34], [436, 34]];
  return `<svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--s1)"/><stop offset=".85" stop-color="var(--s2)"/></linearGradient></defs>` +
    `<rect width="800" height="520" fill="url(#sky)"/>${grey ? "" : `<g class="stars" fill="#fff">${stars.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.4 + (i % 3) * 0.7}"/>`).join("")}</g>`}` +
    `${grey ? "" : `<circle cx="545" cy="255" r="34" fill="var(--orb)"/>`}` +
    `${some ? `<g class="clouds" fill="var(--cloud)">${cloud(480, 236, 1.1)}${cloud(230, 214, 0.9)}${grey ? cloud(350, 190, 1.5) + cloud(110, 232, 1.2) + cloud(590, 190, 1.3) : ""}</g>` : ""}` +
    `<path d="M0 390 90 330 150 345 230 275 262 290 300 240 338 236 352 262 400 250 440 285 500 280 560 325 640 310 720 350 800 335V520H0Z" fill="var(--far)"/><path d="M0 420 110 372 190 392 290 352 380 380 470 356 570 388 690 362 800 396V520H0Z" fill="var(--mid)"/><path d="M0 440Q200 412 400 428T800 432V520H0Z" fill="var(--near)"/>` +
    saguaro(175, 446, 0.8) + saguaro(640, 440, 0.62) +
    `<path d="M270 384 296 354H476L500 384Z" fill="#8a4a3c"/><path d="M282 384H490V438H282Z" fill="#c98f6c"/><path d="M490 392H590V398H490ZM582 398h6v42h-6Z" fill="#7b4a3b"/>` +
    glass.map(([x, w], i) => `<path class="win" d="M${x} 396h${w}v24h-${w}Z" fill="${win[i] ? "#ffcf70" : "#3a3550"}"/>`).join("") + `<path d="M392 394h28v44h-28Z" fill="#5b3a35"/>` +
    (car ? `<g class="car"><path d="M502 432v-12h28l6-15h20l9 15h13v12Z" fill="#59657f"/><circle cx="516" cy="433" r="7" fill="#111"/><circle cx="564" cy="433" r="7" fill="#111"/></g>` : "") +
    (xmas ? `<g class="xmas">${[...Array(15)].map((_, i) => `<circle cx="${277 + i * 15.5}" cy="${387 + (i % 2) * 3}" r="3" fill="${["#ff5b4d", "#7fdca4", "#ffd34d", "#6fc0ff"][i % 4]}"/>`).join("")}</g>` : "") +
    (wet || snow ? `<g class="${snow ? "snow" : "rain"}" stroke="#fff" stroke-linecap="round" stroke-width="${snow ? 4 : 1.6}" opacity=".55">${[...Array(46)].map((_, i) => `<path d="M${(i * 137) % 800} ${(i * 83) % 420}${snow ? "h.1" : "l-5 18"}"/>`).join("")}</g>` : "") + `</svg>`;
};

const STYLE = `
:host { --s1:#1b1440; --s2:#e2705a; --orb:#ffd9a0; --cloud:#8d5a7c; --far:#7d4a72; --mid:#4b2c56; --near:#24183a; --bg:#1a1230; --surface:#2a1e47; --in:#392a5c; --line:#392a5c; --text:#fff4ea; --muted:#c9b6d3; --acc:#ff9d5c; --good:#7fdca4; --warn:#ffb35c; --bad:#ff7d72; --on:#ffcf70; --info:#8fc2ff; --stageink:#fff;
  --font:Figtree,system-ui,-apple-system,Roboto,sans-serif; background:var(--bg); color-scheme:dark; transition:background 1s; }
:host([data-t=morning]) { --s1:#7fb4d8; --s2:#ffd3a8; --orb:#fff3d0; --cloud:#fff1e6; --far:#c79aa0; --mid:#94697b; --near:#5c4152; --bg:#fff1e3; --surface:#fff; --in:#fbe3cd; --line:#f6dcc4; --text:#35202b; --muted:#79596a; --acc:#b8450f; --good:#1d7f4c; --warn:#a85a00; --bad:#c2372c; --on:#ffc24a; --info:#2464a8; --stageink:#35202b; color-scheme:light; }
:host([data-t=day]) { --s1:#4ba0de; --s2:#cdecf8; --orb:#fffbe0; --cloud:#fff; --far:#a88f8d; --mid:#8a6552; --near:#b98a5e; --bg:#e4f3fa; --surface:#fff; --in:#d3eaf5; --line:#cfe5f0; --text:#0e2c3d; --muted:#476676; --acc:#a84a10; --good:#16754a; --warn:#a05a00; --bad:#bd3228; --on:#ffc53d; --info:#1d5fa3; --stageink:#0e2c3d; color-scheme:light; }
:host([data-t=night]) { --s1:#060b24; --s2:#23366b; --orb:#eef2ff; --cloud:#33447c; --far:#26386a; --mid:#18254c; --near:#0c1430; --bg:#090f26; --surface:#152044; --in:#22305c; --line:#22305c; --text:#edf1ff; --muted:#a5b2d8; --acc:#8fb8ff; --warn:#ffc27a; --bad:#ff8d84; --on:#ffd27a; }
.stage { position:relative; height:clamp(390px,54vh,470px); overflow:hidden; }
.stage > svg { position:absolute; inset:0; width:100%; height:100%; }
.stars { opacity:0; } :host([data-t=night]) .stars { opacity:1; } :host([data-t=evening]) .stars { opacity:.5; }
.stage .hero { position:relative; max-width:1040px; margin:0 auto; padding:22px 20px; background:none; border:0; border-radius:0; color:var(--stageink); gap:14px; }
.stage .wx { text-align:right; flex:none; color:inherit; } .stage .wx b { display:block; font-size:40px; font-weight:800; line-height:1; color:inherit; } .stage .wx span { display:block; margin-top:6px; font-size:14px; font-weight:600; color:inherit; }
.day { font-size:15px; font-weight:600; margin-bottom:4px; }
.stage h1 { margin:0; font-size:clamp(30px,8vw,48px); line-height:1.05; font-weight:800; letter-spacing:-.02em; text-wrap:balance; overflow-wrap:anywhere; }
.stage .htop > div:first-child { flex:1; min-width:0; }
.stage .chip { background:color-mix(in srgb,var(--bg) 72%,transparent); border:0; color:var(--text); font-size:13px; padding:7px 12px; } .stage .chip b { color:var(--text); }
.wrap.under { margin-top:-46px; position:relative; gap:20px; padding-bottom:22px; }
.ask-host { order:5; --card-background-color:var(--surface); --ha-card-background:var(--surface); --ha-card-border-radius:26px; --divider-color:var(--line); --primary-color:var(--acc); --text-primary-color:var(--bg); --secondary-background-color:var(--in); --primary-text-color:var(--text); --secondary-text-color:var(--muted); }
.card { border:0; border-radius:26px; padding:20px; }
.card:has(> .embed), .card:has(> .plan) { background:none; padding:0; }
h2 { font-size:20px; font-weight:700; letter-spacing:0; text-transform:none; color:var(--text); } h2 .more { font-size:14px; font-weight:600; }
.chip { background:var(--in); border:0; font-size:13px; padding:8px 13px; } .btn, .t { background:var(--in); border:0; border-radius:18px; } .btn.active { color:var(--acc); } .track { background:var(--in); }
.st, .stat { background:var(--in); border:0; }
.nw { display:flex; gap:14px; align-items:center; min-height:56px; border-top:1px solid var(--line); padding:8px 0; } .nw:first-of-type { border:0; } .nw[data-act] { cursor:pointer; }
.nw > b { flex:none; width:74px; color:var(--acc); font-size:18px; font-weight:800; line-height:1.15; overflow-wrap:anywhere; } .nw ha-icon { --mdc-icon-size:26px; color:var(--warn); }
.nw div { flex:1; min-width:0; font-weight:700; } .nw small { display:block; font-size:14px; font-weight:600; color:var(--muted); }
.quiet { color:var(--muted); font-weight:600; padding:6px 0; } .morebtn { min-height:44px; display:flex; align-items:center; font-weight:700; color:var(--acc); cursor:pointer; }
.plan { display:grid; gap:5px; grid-template-columns:repeat(6,minmax(0,1fr)); grid-auto-rows:92px; background:var(--in); padding:5px; border-radius:26px; }
.rm { border-radius:21px; background:var(--surface); padding:12px 13px; font-weight:700; line-height:1.2; display:flex; flex-direction:column; justify-content:space-between; cursor:pointer; user-select:none; -webkit-tap-highlight-color:transparent; }
.rm small { font-size:14px; font-weight:600; color:var(--muted); } .rm.lit { background:radial-gradient(circle at 50% 38%,color-mix(in srgb,var(--c) 38%,#fff),var(--c)); color:var(--ci); } .rm.lit small { color:inherit; opacity:.8; }
.dock { order:6; grid-column:1/-1; position:sticky; bottom:12px; z-index:4; justify-self:center; width:min(430px,100%); display:flex; padding:6px; border-radius:24px; background:var(--text); color:var(--bg); box-shadow:0 10px 30px #0006; }
.dock button { flex:1; min-width:0; min-height:54px; border:0; border-radius:18px; background:none; color:inherit; font:700 13px var(--font); display:grid; place-items:center; align-content:center; gap:2px; padding:0; cursor:pointer; } .dock button[aria-current] { background:var(--acc); color:var(--bg); } .dock ha-icon { --mdc-icon-size:23px; }
:focus-visible { outline:3px solid var(--acc); outline-offset:2px; }
.embed, .pkg-expand { --secondary-background-color:var(--in); --primary-color:var(--acc); --card-background-color:var(--surface); --ha-card-background:var(--surface); --primary-text-color:var(--text); --secondary-text-color:var(--muted); --divider-color:var(--line); --text-primary-color:var(--bg); }
.mbtn { min-height:46px; font-size:15px; } .mbtn.cancel { background:var(--in); color:var(--text); } .mbtn.confirm { background:var(--acc); border-color:var(--acc); color:var(--bg); }
.card.xray { background:none; padding:6px 0 0; } @media (min-width:720px) { .tall { grid-row:span var(--rows,1); } }
.xh { text-align:center; } .xh b { display:block; font-size:clamp(72px,21vw,112px); line-height:.9; font-weight:800; letter-spacing:-.04em; } .xh span { font-size:17px; font-weight:700; } .xh span + span::before { content:" · "; }
.xr { position:relative; max-width:430px; width:100%; margin:4px auto 0; } .xr > svg { width:54%; display:block; margin:auto; }
.xs { position:absolute; width:24%; } .xs.tl { left:0; top:1%; } .xs.tr { right:0; top:1%; } .xs.ml { left:0; top:44%; } .xs.mr { right:0; top:44%; }
.xs.btn { background:var(--acc); color:var(--bg); min-height:62px; font-size:14px; cursor:pointer; } .xs.btn ha-icon { color:inherit; } .xs.btn.active { background:var(--on); color:#3d2700; }
.tp { position:absolute; width:25%; font-size:19px; font-weight:800; line-height:1.15; cursor:pointer; min-height:44px; } .tp small { display:block; font-size:14px; font-weight:600; color:var(--muted); }
.tp.fl { left:0; top:18%; } .tp.fr { right:0; top:18%; text-align:right; } .tp.rl { left:0; top:74%; } .tp.rr { right:0; top:74%; text-align:right; }
.tp.red { color:var(--bad); } .tp.amber { color:var(--warn); }
.next { animation:pulse 1.4s ease-in-out infinite alternate; } @keyframes pulse { from { opacity:.25; } }
.tlw { position:relative; } .tbar { position:relative; height:56px; border-radius:16px; overflow:hidden; background:var(--in); } .tbar i { position:absolute; top:0; bottom:0; display:grid; place-items:center; font-style:normal; font-weight:700; font-size:14px; color:var(--bg); white-space:nowrap; overflow:hidden; }
.tbar .peak { background:var(--bad); } .tbar .cheap { background:color-mix(in srgb,var(--good) 30%,var(--in)); color:var(--text); } .tbar .chg { background:var(--good); top:28px; border-radius:10px 10px 0 0; } .tbar .peak, .tbar .cheap { bottom:28px; }
.nowm { position:absolute; top:-5px; bottom:-5px; width:4px; border-radius:4px; background:var(--text); } .tk { position:relative; height:22px; margin-top:6px; font-size:13px; font-weight:600; color:var(--muted); } .tk span { position:absolute; translate:-50% 0; white-space:nowrap; }
.rdy { font-weight:700; }
.rain { animation:fall .7s linear infinite; } .snow { animation:fall 6s linear infinite; } @keyframes fall { from { transform:translateY(-18px); } to { transform:translateY(18px); } }
@media (prefers-reduced-motion:reduce) { .next, .rain, .snow { animation:none; } }
`;

const define = (Base) => {
  // Shared look: colors by time of day, a bottom bar, and the Now, room plan and charging timeline sections.
  class SceneCard extends Base {
    setConfig(config) {
      super.setConfig(config);
      this._entities = [...new Set([...this._entities, "sun.sun", ...(((config.scene || {}).windows) || []), (config.scene || {}).car].filter(Boolean))];
    }

    _initShadow() {
      super._initShadow();
      const s = document.createElement("style");
      s.textContent = STYLE;
      this.shadowRoot.insertBefore(s, this._wrapEl);
    }

    _buildStructure() {
      super._buildStructure();
      if (!this._wrapEl || !this._config) return;
      if (this._stageEl) this._stageEl.remove();
      this._stageEl = null;
      this._skyKey = "";
      if (this._config.scene && this._heroEl) {
        this._stageEl = document.createElement("div");
        this._stageEl.className = "stage";
        this._stageEl.appendChild(this._heroEl);
        this.shadowRoot.insertBefore(this._stageEl, this._wrapEl);
      }
      this._wrapEl.classList.toggle("under", Boolean(this._stageEl));
      this._config.sections.forEach((sec, i) => {
        const el = sec && this._sectionHosts[i] && this._sectionHosts[i].el;
        if (el && sec.xray) el.classList.add("xray");
        if (el && sec.rowspan) { el.classList.add("tall"); el.style.setProperty("--rows", Number(sec.rowspan) || 1); }
      });
      if (Array.isArray(this._config.dock)) {
        const nav = document.createElement("nav");
        nav.className = "dock";
        nav.setAttribute("aria-label", "Pages");
        for (const it of this._config.dock) {
          const b = document.createElement("button");
          b.type = "button";
          b.innerHTML = `<ha-icon icon="${esc(it.icon)}"></ha-icon><span>${esc(it.name)}</span>`;
          if (it.current) b.setAttribute("aria-current", "page");
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            if (it.menu) this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
            else if (it.current) this.scrollIntoView({ block: "start", behavior: "smooth" });
            else this._runTap({ action: "navigate", path: it.path });
          });
          nav.appendChild(b);
        }
        this._wrapEl.appendChild(nav);
      }
    }

    _st(id) { return (this._hass && this._hass.states && this._hass.states[id]) || null; }

    _render() {
      this.dataset.t = this._config.time || timeOfDay(this._st("sun.sun"), new Date(Date.now()));
      super._render();
      const sc = this._config && this._config.scene;
      if (!sc || !this._stageEl) return;
      const wx = this._st((this._config.hero || {}).weather), d = new Date(Date.now());
      const o = {
        kind: (wx && wx.state) || "",
        win: (sc.windows || []).map((e) => (this._st(e) || {}).state === "on"),
        car: (this._st(sc.car) || {}).state === "home",
        xmas: d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() === 1),
      };
      const key = JSON.stringify(o);
      if (key === this._skyKey) return;
      this._skyKey = key;
      const old = this._stageEl.querySelector("svg");
      if (old) old.remove();
      this._stageEl.insertAdjacentHTML("afterbegin", desert(o));
    }

    _attention() {
      const h = (this._config && this._config.hero) || {};
      return (h.attention_t ? this._tv(h.attention_t) : "").split(/\r?\n/).map((l) => l.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim().replace(/^[^A-Za-z0-9]+/, "")).filter((l) => l && !/^nothing needs attention\.?$/i.test(l));
    }

    _renderHero() {
      if (!this._heroEl || !this._config.scene) return super._renderHero();
      const h = this._config.hero, items = this._attention(), now = new Date(Date.now());
      const wx = this._st(h.weather), temp = wx && wx.attributes ? Number(wx.attributes.temperature) : NaN;
      const word = wx ? String(wx.state).replace("clear-night", "clear").replace("partlycloudy", "partly cloudy").replace("lightning-rainy", "thunderstorms").replace("-variant", "").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "";
      const people = (h.people || []).filter((p) => this._isShown(p)).map((p) => {
        const tap = p.tap ? { ...p.tap, entity: p.tap.entity || p.entity } : null;
        return `<span class="chip"${this._regAction(tap)}><span class="dot" style="--c:${(this._st(p.entity) || {}).state === "home" ? "var(--good)" : "var(--muted)"}"></span><b>${esc(p.name)}</b> ${esc(this._tv(p.text_t))}</span>`;
      });
      const chips = (h.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
      const title = !items.length ? "All Good" : items.length === 1 ? items[0] : `${items.length} Things Need You`;
      this._heroEl.innerHTML = `<div class="htop"><div><div class="day">${esc(now.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }))}</div><h1>${esc(title)}</h1></div>` +
        (wx ? `<div class="wx num"${this._regAction({ action: "more-info", entity: h.weather })}><b>${Number.isFinite(temp) ? Math.round(temp) + "°" : ""}</b><span>${esc(word)}</span></div>` : "") + `</div><div class="meta">${people.concat(chips).join("")}</div>`;
    }

    _renderRows(sec) {
      if (sec.timeline) return this._timeline(sec);
      if (!sec.now) return super._renderRows(sec);
      const row = (big, title, sub, act) => `<div class="nw"${act}>${big}<div>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;
      const att = this._attention(), out = [];
      if (att.length > 1) for (const a of att) if (!sec.skip || !a.includes(sec.skip)) out.push(row(`<b><ha-icon icon="mdi:alert-circle-outline"></ha-icon></b>`, a, "", ""));
      for (const r of sec.rows || []) {
        if (!this._isShown(r)) continue;
        if (r.lines_t) {
          for (const l of this._tv(r.lines_t).split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) {
            const [big, title, sub, path] = l.split("|").map((x) => x.trim());
            out.push(row(`<b>${esc(big)}</b>`, title, sub, path ? this._regAction({ action: "navigate", path }) : ""));
          }
        } else {
          out.push(row(`<b>${esc(r.big_t ? this._tv(r.big_t) : r.big)}</b>`, r.text_t ? this._tv(r.text_t) : r.text, r.sub_t ? this._tv(r.sub_t) : r.sub, this._regAction(r.tap)));
        }
      }
      const max = sec.max || 5, all = this._nowOpen || out.length <= max + 1;
      const more = out.length > max + 1 ? `<div class="morebtn"${this._regAction(null, null, () => { this._nowOpen = !this._nowOpen; this._requestRender(true); })}>${all ? "Show Less" : `+${out.length - max} More`}</div>` : "";
      const title = sec.title || { morning: "This Morning", day: "Right Now", evening: "This Evening", night: "Tonight" }[this.dataset.t];
      return `<h2>${esc(title)}</h2>${out.length ? `<div>${(all ? out : out.slice(0, max)).join("")}${more}</div>` : `<div class="quiet">Nothing Needs Doing</div>`}`;
    }

    _renderTiles(sec) {
      if (!sec.plan) return super._renderTiles(sec);
      const rooms = (sec.items || []).filter((i) => this._isShown(i)).map((i) => {
        const st = i.entity ? this._st(i.entity) : null, gone = i.entity && (!st || st.state === "unavailable");
        const on = i.on_t ? this._truthy(i.on_t) : Boolean(st && st.state === "on");
        const a = (st && st.attributes) || {}, br = Number(a.brightness);
        const sub = i.state_t ? this._tv(i.state_t) : gone ? "Offline" : !on ? "Off" : br > 0 ? `${Math.max(1, Math.round((br / 255) * 100))}%` : "On";
        const rgb = a.color_mode && !/color_temp|white/.test(a.color_mode) && Array.isArray(a.rgb_color) && a.rgb_color.length >= 3 ? a.rgb_color.slice(0, 3).map((n) => Math.max(0, Math.min(255, Number(n) || 0))) : null;
        const dark = rgb && rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 < 120;
        const style = `grid-column:span ${Number(i.w) || 2};grid-row:span ${Number(i.h) || 1}${on ? `;--c:${rgb ? `rgb(${rgb.join(",")})` : "var(--on)"};--ci:${dark ? "#fff;--on:#0000" : "#3d2700"}` : ""}`;
        const bg = on && dark ? `;background:rgb(${rgb.join(",")})` : "";
        return `<div class="rm${on ? " lit" : ""}" style="${style}${bg}"${this._regAction(i.tap, i.hold)}>${esc(i.name)}<small>${esc(sub)}</small></div>`;
      });
      return this._sectionHeader(sec) + `<div class="plan">${rooms.join("")}</div>`;
    }

    // plan_t: "state|start|end|limit" and bands_t: "peak,start,end;cheap,start,end", times in epoch seconds.
    _timeline(sec) {
      const [state, a, b, limit] = this._tv(sec.plan_t).split("|").map((x) => x.trim());
      const t0 = Date.now() - 3600000, span = (sec.hours || 16) * 3600000, t1 = t0 + span;
      const pos = (ms) => Math.max(0, Math.min(100, ((ms - t0) / span) * 100));
      const bar = (cls, s, e, text) => { const l = pos(s), w = pos(e) - l; return w > 0.4 ? `<i class="${cls}" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%">${w > 22 ? esc(text) : ""}</i>` : ""; };
      const bands = this._tv(sec.bands_t).split(";").map((x) => x.split(",")).filter((x) => x.length === 3).map(([k, s, e]) => bar(k === "peak" ? "peak" : "cheap", s * 1000, e * 1000, k === "peak" ? "Peak Price" : "Cheapest")).join("");
      const s = Number(a) * 1000, e = Number(b) * 1000, has = s > 0 && e > s, day = (ms) => (new Date(ms).toDateString() === new Date(Date.now()).toDateString() ? "" : new Date(ms).getHours() < 12 && ms - Date.now() < 86400000 ? "" : " Tomorrow");
      const title = { charging: "Charging Now", waiting: has ? `Charging Starts At ${clock(s)}${day(s)}` : "Waiting To Charge", done: "Charged To The Limit", unplugged: "Not Plugged In", paused: "Charging Is Paused" }[state] || "Charging";
      const step = span / 4, first = Math.ceil(t0 / 3600000) * 3600000, ticks = [];
      for (let i = 0; i < 4; i++) { const m = first + i * step; ticks.push(`<span style="left:${Math.max(7, pos(m)).toFixed(1)}%">${clock(m)}</span>`); }
      const sub = state === "unplugged" ? "Plug in to charge" : has ? `Ready About ${clock(e)} · ${esc(limit)}% Limit` : limit ? `${esc(limit)}% Limit` : "";
      return `<h2>${esc(title)}</h2><div class="tlw"><div class="tbar">${bands}${has ? bar("chg", Math.max(s, t0), e, `To ${limit}%`) : ""}</div><div class="nowm" style="left:${pos(Date.now()).toFixed(2)}%"></div></div><div class="tk">${ticks.join("")}</div>${sub ? `<div class="rdy">${sub}</div>` : ""}`;
    }

    // Truck from above: the battery fills between the axles, tires and buttons sit where they are on the truck.
    _renderTruck(sec) {
      if (!sec.xray) return super._renderTruck(sec);
      const raw = this._tv(sec.pct_t), pct = Math.max(0, Math.min(100, Number(raw) || 0));
      const col = { red: "var(--bad)", amber: "var(--on)" }[this._tv(sec.color_t).toLowerCase()] || "var(--good)";
      const full = Math.round(pct / 10), chg = this._truthy(sec.charging_t);
      const tone = {};
      const tires = (sec.tires || []).map((t) => {
        const [v, more] = this._tv(t.state_t).split(" · "), c = this._tv(t.tone_t).toLowerCase();
        tone[t.slot] = { red: "var(--bad)", amber: "var(--warn)" }[c];
        return `<div class="tp ${esc(t.slot)} ${esc(c)}"${this._regAction(t.tap)}>${esc(v)}<small>${esc(more || t.name)}</small></div>`;
      }).join("");
      const used = new Set();
      const btns = (sec.buttons || []).filter((b) => this._isShown(b) && !used.has(b.slot) && used.add(b.slot)).map((b) => `<div class="btn xs ${esc(b.slot)}${b.active_t && this._truthy(b.active_t) ? " active" : ""}"${this._regAction(b.tap, b.hold)}><ha-icon icon="${esc(b.icon)}"></ha-icon><span>${esc(b.text_t ? this._tv(b.text_t) : b.name)}</span></div>`).join("");
      const wheel = (k, x, y) => `<rect x="${x}" y="${y}" width="34" height="82" rx="12" fill="#11141c"${tone[k] ? ` stroke="${tone[k]}" stroke-width="5"` : ""}/>`;
      const chips = (sec.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
      return `<div class="xh"><b class="num">${raw === "" ? "–" : Math.round(pct)}%</b>${this._tv(sec.line_t).split(" · ").filter(Boolean).map((p) => `<span>${esc(p)}</span>`).join("")}</div><div class="xr"><svg viewBox="0 0 230 520" role="img" aria-label="Battery ${Math.round(pct)}%">` +
        wheel("fl", 4, 80) + wheel("fr", 192, 80) + wheel("rl", 4, 372) + wheel("rr", 192, 372) +
        `<rect x="22" y="8" width="186" height="504" rx="42" fill="#39425a"/><path d="M36 20Q115-2 194 20L186 34Q115 18 44 34Z" fill="${this._truthy(sec.running_t) ? "#fff7c8" : "#aeb8cf"}"/><path d="M70 60Q115 48 160 60L166 124Q115 108 64 124Z" fill="#424c67"/><path d="M44 142Q115 112 186 142L174 186Q115 168 56 186Z" fill="#141a2b"/><path d="M56 196H174V300H56Z" fill="#4b5674"/><path d="M34 324H196V494Q115 502 34 494Z" fill="#232a3f"/><path d="M12 146h14v16H12ZM204 146h14v16h-14Z" fill="#2c3448"/><path d="M36 494h22v9H36ZM172 494h22v9h-22Z" fill="#ff5b4d"/>` +
        [...Array(10)].map((_, i) => `<rect class="${i === full && chg ? "next" : "cell"}" x="66" y="${420 - i * 25}" width="98" height="20" rx="5" fill="${i < full || (i === full && chg) ? col : "#0b0f1a"}"${i >= full && !(i === full && chg) ? ` fill-opacity=".55"` : ""}/>`).join("") +
        `</svg>${btns}${tires}</div>${chips.length ? `<div class="meta" style="justify-content:center">${chips.join("")}</div>` : ""}`;
    }
  }
  if (!customElements.get("scene-home-card")) customElements.define("scene-home-card", SceneCard);
  if (!customElements.get("truck-xray-card")) customElements.define("truck-xray-card", class extends SceneCard {});
};

// Cameras you swipe sideways. Pictures are swapped in place, so an update never moves the swipe.
class SwipeCams extends HTMLElement {
  setConfig(c) {
    if (!c || !Array.isArray(c.items)) throw new Error("swipe-cams-card: items must be an array");
    this._c = c;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>:host{display:block}.s{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;border-radius:26px}.s::-webkit-scrollbar{display:none}
button{flex:0 0 90%;scroll-snap-align:start;position:relative;aspect-ratio:16/10;border:0;padding:0;border-radius:26px;overflow:hidden;background:var(--in,#222);color:#fff;font:700 16px var(--font,sans-serif);cursor:pointer}button:only-child{flex-basis:100%}@media(min-width:720px){button{flex-basis:100%}}
img{width:100%;height:100%;object-fit:cover;display:block}img[hidden]{display:none}span{position:absolute;inset:auto 0 0;padding:34px 18px 14px;text-align:left;background:linear-gradient(transparent,#000a)}
.d{display:flex;justify-content:center;gap:2px;margin-top:4px}.d i{width:8px;height:8px;margin:6px 4px;border-radius:9px;background:var(--muted,#888);opacity:.4;transition:width .2s}.d i.on{width:22px;opacity:1;background:var(--acc,#fff)}:focus-visible{outline:3px solid var(--acc,#fff);outline-offset:-3px}</style><div class="s" role="group" aria-label="Cameras">${c.items.map((i, n) => `<button type="button" data-n="${n}"><img alt="" hidden><span></span></button>`).join("")}</div><div class="d" aria-hidden="true">${c.items.map((_, n) => `<i class="${n ? "" : "on"}"></i>`).join("")}</div>`;
    const s = this.shadowRoot.querySelector(".s"), dots = [...this.shadowRoot.querySelectorAll(".d i")];
    s.addEventListener("scroll", () => { const w = s.firstElementChild ? s.firstElementChild.offsetWidth + 10 : 1, end = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4; const at = end ? dots.length - 1 : Math.round(s.scrollLeft / w); dots.forEach((d, i) => d.classList.toggle("on", i === at)); }, { passive: true });
    s.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: c.items[b.dataset.n].entity }, bubbles: true, composed: true })); });
    s.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; const b = d && e.target.closest("button"); const n = b && (d > 0 ? b.nextElementSibling : b.previousElementSibling); if (n) { e.preventDefault(); n.focus(); n.scrollIntoView({ inline: "start", block: "nearest", behavior: "smooth" }); } });
    if (this._h) this._sync();
  }
  set hass(h) { this._h = h; this._sync(); }
  connectedCallback() { this._timer = this._timer || setInterval(() => this._sync(), 10000); }
  disconnectedCallback() { clearInterval(this._timer); this._timer = null; }
  _sync() {
    if (!this._c || !this._h || !this.shadowRoot) return;
    const tick = Math.floor(Date.now() / 10000);
    this.shadowRoot.querySelectorAll("button").forEach((b, n) => {
      const it = this._c.items[n], st = (this._h.states || {})[it.entity], pic = st && st.state !== "unavailable" && st.attributes && st.attributes.entity_picture;
      const img = b.querySelector("img"), label = pic ? it.name : `${it.name} · Offline`, cap = b.querySelector("span");
      if (cap.textContent !== label) cap.textContent = label;
      if (!pic) { img.hidden = true; b._key = ""; return; }
      const key = `${pic}|${tick}`;
      if (b._key === key) return;
      b._key = key;
      const pre = new Image();
      pre.onload = () => { if (b._key === key || img.hidden) { img.src = pre.src; img.hidden = false; } };
      pre.src = `${pic}${pic.includes("?") ? "&" : "?"}t=${tick}`;
    });
  }
  getCardSize() { return 4; }
}
if (!customElements.get("swipe-cams-card")) customElements.define("swipe-cams-card", SwipeCams);

// How much a meter moved each day (long-term statistics), as bars.
class StatBars extends HTMLElement {
  setConfig(c) {
    if (!c || !c.entity) throw new Error("stat-bars-card: entity is required");
    this._c = c;
    this._rows = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._draw();
  }
  set hass(h) { this._h = h; if (!this._at || Date.now() - this._at > 1800000) this._load(); }
  async _load() {
    if (!this._h || !this._c) return;
    this._at = Date.now();
    const days = this._c.days || 14, d = new Date();
    const from = new Date(d.getFullYear(), d.getMonth(), d.getDate() - days + 1);
    try {
      const r = await this._h.callWS({ type: "recorder/statistics_during_period", start_time: from.toISOString(), statistic_ids: [this._c.entity], period: "day", types: ["change"] });
      const got = new Map(((r && r[this._c.entity]) || []).map((x) => [new Date(x.start).toDateString(), Math.max(0, Number(x.change) || 0)]));
      this._rows = [...Array(days)].map((_, i) => { const t = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i); return [t, got.get(t.toDateString()) || 0]; });
      this._err = false;
    } catch (e) { this._err = !this._rows; }
    this._draw();
  }
  _draw() {
    const c = this._c, r = this._rows || [], max = Math.max(1, ...r.map((x) => x[1])), top = r.reduce((a, b) => (b[1] > (a ? a[1] : 0) ? b : a), null);
    const n = (v) => Math.round(v).toLocaleString("en-US"), u = c.unit || "";
    const text = this._err ? "Couldn't Load This" : !this._rows ? "Loading…" : !top ? "Nothing Yet" : `Longest: ${n(top[1])} ${u} · ${top[0].toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`;
    this.shadowRoot.innerHTML = `<style>:host{display:block;background:var(--surface);border-radius:26px;padding:20px;color:var(--text);font-family:var(--font)}h2{margin:0;font-size:20px;font-weight:700}.b{display:flex;gap:4px;height:120px;margin:16px 0 6px}.b div{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;text-align:center;font-size:13px;font-weight:600;color:var(--muted)}.b i{display:block;background:var(--acc);border-radius:5px 5px 0 0;min-height:3px;opacity:.55;margin-bottom:4px}.b .top i{opacity:1}p{margin:0;font-size:14px;font-weight:600;color:var(--muted)}</style><h2>${esc(c.title)}</h2><div class="b" role="img" aria-label="${esc(text)}">${r.map((x) => `<div class="${x === top ? "top" : ""}" title="${n(x[1])} ${esc(u)}"><i style="height:${((x[1] / max) * 92).toFixed(1)}px"></i>${"SMTWTFS"[x[0].getDay()]}</div>`).join("")}</div><p>${esc(text)}</p>`;
  }
  getCardSize() { return 3; }
}
if (!customElements.get("stat-bars-card")) customElements.define("stat-bars-card", StatBars);

window.SceneCards = { timeOfDay, desert };
const Home = customElements.get("home-card");
if (Home) define(Home);
else if (customElements.whenDefined) customElements.whenDefined("home-card").then(() => define(customElements.get("home-card")));
})();
