// Bedside clock (bedside-card): a dim red clock on black for a small screen beside the bed (about 790 x 390).
// Asleep: the time, the outside temperature, the next alarm and one line that says All Good or what is wrong.
// A tap wakes it: Good Night, All Off, one room's lights, thermostat up and down, one button of
// your own (extra) or Fan Only. Tapping the temperature opens Heat, AC, Off and the fan times (climate.modes, fan). In the morning hours it shows
// the day's first things instead. A stranger's photo fills it for a minute. Every entity, text and hour is in the dashboard config.
(() => {
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lines = (s) => String(s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
const hm = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`;
const time = (d) => `${hm(d)} ${d.getHours() >= 12 ? "PM" : "AM"}`;
const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// { from: 21, to: 5 } may cross midnight
const within = (w, h) => !!w && (w.from <= w.to ? h >= w.from && h < w.to : h >= w.from || h < w.to);
const CSS = `
:host{display:block}
.r{--ink:#d9cdbd;--soft:#8f8576;--warn:#f0a53a;--btn:#1c1a17;--on:#5a4420;position:relative;box-sizing:border-box;height:calc(100vh - var(--header-height,0px));overflow:hidden;background:#000;color:var(--ink);font-family:Figtree,Roboto,system-ui,sans-serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;cursor:pointer}
.r.night{--ink:#8e1d10;--soft:#661a10;--warn:#c04a12;--btn:#170503;--on:#3d0d06}
.r.night.up{--ink:#d2492f;--soft:#a53a26;--warn:#e8792c}
.in{position:absolute;inset:0;box-sizing:border-box;padding:4vh 3.5vw;display:flex;flex-direction:column}
.clock .in{align-items:center;justify-content:center;gap:1.6vh}
/* sunrise: the screen itself warms up before the alarm, without a sound */
.glow::before{content:"";position:absolute;inset:0;opacity:var(--glow);background:radial-gradient(130% 150% at 50% 115%,#ffc073 0,#f58a3c 38%,#b8431a 72%,#5c1a0a 100%)}
.r.glow{--ink:#ffe3c2;--soft:#e8b48a;--warn:#ffd08a}
.r.glow.high{--ink:#2a0c04;--soft:#4a1a0a;--warn:#2a0c04}
.clk{font-weight:600;white-space:nowrap;line-height:.95;letter-spacing:-.02em;font-size:min(60vh,30vw)}
/* the digits are centered by themselves; AM or PM hangs beside them */
.clock .clk{position:relative;line-height:.84}
.clock .clk small{position:absolute;left:100%;bottom:.42em;line-height:1;font-size:.16em;margin-left:.35em}
.clk small{font-size:.2em;font-weight:500;letter-spacing:0;margin-left:.15em;color:var(--soft)}
.facts{display:flex;gap:5vw;font-size:7.5vh;color:var(--soft)}
.facts span{display:flex;align-items:center;gap:1.2vw}
ha-icon{--mdc-icon-size:1.05em;display:inline-flex;flex:none}
.ok{font-size:6vh;color:var(--soft);max-width:92vw;text-align:center;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ok i{font-style:normal;display:inline-block;max-width:100%}
.ok.bad{color:var(--warn);font-weight:600}
.top{display:flex;align-items:baseline;justify-content:space-between;gap:3vw;height:19vh}
.top .clk{font-size:17vh}
.top .ok{font-size:5.6vh;text-align:right}
.top .many{font-size:4.6vh;line-height:1.2;-webkit-line-clamp:3}
.two{grid-template-columns:repeat(2,1fr)!important}
.grid{flex:1;display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:1fr;gap:2.4vh 1.6vw;min-height:0}
button{font:inherit;line-height:1.1;color:var(--ink);background:var(--btn);border:0;border-radius:3.5vh;font-size:6.6vh;font-weight:600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1vh;padding:1vh 1vw;min-width:0;cursor:pointer;touch-action:manipulation}
button ha-icon{--mdc-icon-size:9vh}
.wide{grid-column:span 2}
button.on{background:var(--on)}
button:active{filter:brightness(1.5)}
button[disabled]{opacity:.35}
button small{font-size:4.8vh;font-weight:500;color:var(--soft)}
.dial{grid-column:span 2;display:grid;grid-template-columns:1fr 1.9fr 1fr;background:var(--btn);border-radius:3.5vh;overflow:hidden}
.dial button{border-radius:0;background:none}
.dial .mid{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;text-align:center}
.dial b{font-size:15vh;line-height:1;font-weight:600}
.dial small{font-size:4.8vh;line-height:1.2;color:var(--soft);white-space:nowrap}
.line{flex:1;display:flex;gap:1.6vw;min-height:0}.line button{flex:1}.line+.line{margin-top:2.4vh}
.done .in{justify-content:center;gap:2.2vh}
.done h1{font-size:13vh;margin:0;font-weight:600}
.done p{margin:0;font-size:8vh;display:flex;gap:1.5vw;align-items:center}
.done p.bad{color:var(--warn);font-weight:600}
.done.next .in{display:grid;grid-template-columns:1fr 43%;column-gap:3vw;align-items:center}
.done.next .now{display:flex;flex-direction:column;gap:2.2vh;min-width:0}
.done.next h1{font-size:12vh}.done.next p{font-size:6.2vh;line-height:1.15}
.done.next .rows h2{margin:0;font-size:6.2vh;font-weight:500;color:var(--soft)}
.done.next .row{font-size:6.2vh}
.done button{align-self:flex-start;flex-direction:row;padding:2.4vh 3vw;font-size:6vh;margin-top:2vh}
.done button ha-icon{--mdc-icon-size:7vh}
.am .in{display:grid;grid-template-columns:42% 1fr;grid-template-rows:1fr auto;column-gap:4vw;align-items:center}
.am .clk{font-size:min(40vh,17vw)}
.am .clk+div{font-size:7vh;color:var(--soft);margin-top:2vh}
.am .ok{grid-column:1/-1}
.slept{grid-column:1/-1;display:flex;align-items:center;gap:1.4vw;font-size:5.2vh;line-height:1.15;color:var(--ink);min-width:0}
.slept ha-icon{--mdc-icon-size:7vh;color:var(--soft)}
.rows{display:flex;flex-direction:column;gap:2.8vh;min-width:0}
.row{display:flex;align-items:center;gap:2vw;min-width:0;font-size:6.6vh;font-weight:600;line-height:1.12}
.row>ha-icon{--mdc-icon-size:9.5vh;color:var(--warn)}
.row b{font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.row div{min-width:0}
.row small{display:block;font-size:4.9vh;font-weight:500;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.who img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.who.night img{filter:brightness(var(--dim,.35))}
.who .say{position:absolute;left:0;right:0;bottom:0;padding:3vh 3vw;font-size:7.5vh;font-weight:600;background:linear-gradient(transparent,#000c 45%);display:flex;justify-content:space-between}
.who .say.more{justify-content:flex-start;gap:2.4vw;align-items:center;padding-bottom:4.6vh;color:#ffe3c2}
.who .acts{position:absolute;right:2vw;bottom:2.4vh;display:flex;gap:1.4vw}
.who .acts button,.live button{flex-direction:row;gap:1vw;padding:2.2vh 1.8vw;font-size:5.4vh;background:#000a;color:#ffe3c2;border:1px solid #fff3}
.who .acts button.on{background:#5a4420}
.who .acts ha-icon{--mdc-icon-size:7vh}
.who .say.more{font-size:5.6vh}
.live{position:fixed;inset:0;z-index:5;background:#000;color:#ffe3c2;font-family:Figtree,Roboto,system-ui,sans-serif;cursor:pointer;overflow:hidden}
.live>img,.live .film{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.live .film{display:flex;align-items:center;justify-content:center}.live .film>*{width:100%}
.live.airing>img{visibility:hidden}
.live .say{position:absolute;left:0;right:0;bottom:0;padding:3vh 3vw;font-size:6.2vh;font-weight:600;background:linear-gradient(transparent,#000c 45%);display:flex;justify-content:space-between;gap:2vw}
.live .say small{font-size:5vh;font-weight:500}
.toast{position:absolute;left:50%;bottom:4vh;transform:translateX(-50%);background:#000;border:1px solid var(--soft);border-radius:3vh;padding:1.5vh 3vw;font-size:5.6vh;white-space:nowrap}`;

class BedsideCard extends HTMLElement {
  setConfig(c) {
    if (!c || !c.templates) throw new Error("bedside-card: templates is needed");
    this._c = c; this._v = {}; this._page = "clock";
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="r"></div>`;
    this._r = this.shadowRoot.querySelector(".r"); this._was = "";
    this._r.addEventListener("click", (e) => { this._tap(e); this._glow(); });
    // the page is not redrawn under a finger, so a press always lands on what was pressed
    this._r.addEventListener("pointerdown", (e) => { this._down = Date.now(); this._press(e); });
    for (const n of ["pointerup", "pointercancel"]) this._r.addEventListener(n, () => { clearTimeout(this._holdT); this._down = 0; setTimeout(() => this._draw(), 60); });
  }
  set hass(h) { const first = !this._h; this._h = h; if (this._film && this._film.card) this._film.card.hass = h; if (first) this._listen(); this._draw(); }
  connectedCallback() { clearInterval(this._t); this._t = setInterval(() => this._tick(), 1000); this._listen(); }
  disconnectedCallback() { this._shut(); clearTimeout(this._holdT); clearInterval(this._t); this._t = null; if (this._fcast) { Promise.resolve(this._fcast).then((f) => f && f()).catch(() => {}); this._fcast = null; } for (const u of this._subs || []) Promise.resolve(u).then((f) => f && f()).catch(() => {}); this._subs = null; }
  getCardSize() { return 6; }
  // false while someone is using it, so the page does not reload under them (wall-frame-card)
  get resting() { return this._page === "clock" && !this._who && !this._film; }
  _now() { return new Date(); }

  _listen() {
    if (this._subs || !this._h || !this._t || !this._h.connection) return;
    this._subs = Object.entries(this._c.templates).map(([k, template]) => this._h.connection.subscribeMessage((m) => {
      if (m.error !== undefined && m.result === undefined) { this._v[k] = undefined; return; }
      this._v[k] = typeof m.result === "string" ? m.result.trim() : m.result;
      if (k === "stranger") this._stranger();
      this._draw();
    }, { type: "render_template", template, report_errors: true }).catch(() => { this._v[k] = undefined; return null; }));
  }
  _on(k) { const v = this._v[k]; return v === true || String(v).toLowerCase() === "true"; }

  // Asleep (its own template) keeps the night look and holds the morning view back; a lit room (night.lit) does not need red
  _isNight(now) { const w = this._c.night || {}, l = w.lit && this._h.states[w.lit]; return this._on("asleep") || (within(this._c.night, now.getHours()) && !(l && l.state === "on")); }
  _isMorning(now) { return within(this._c.morning, now.getHours()) && !this._on("asleep"); }

  _tick() {
    const n = Date.now();
    if (this._down && n - this._down > 8000) this._down = 0;
    if (this._page !== "clock" && n > this._until) { this._page = "clock"; }
    if (this._film) { this._roll(); }
    else if (this._who && n > this._who.until) this._who = null;
    this._glow();
    if (this._toastEnd && n > this._toastEnd) { this._toastEnd = 0; this._note = ""; }
    if (this._isMorning(this._now())) this._calendar(); else if (this._page === "night") this._calendar(this._next());
    this._draw();
  }
  // tap_light: { level: a sensor with the brightness the screen should have (0 to 100), to: 0.1 }: a touch at night makes the screen readable; back on the clock it returns to what the sensor says
  _glow() {
    const c = this._c.tap_light, k = window.kioskSatellite; if (!c || !k || !k.setBrightness || !this._h) return; const l = Number((this._h.states[c.level] || {}).state) / 100, open = this._page !== "clock"; if (!(l > 0) || this._film) { this._lit = this._film ? null : this._lit; return; }
    const want = open && l < c.to ? c.to : l, n = Date.now(); if (!open && !this._lit) return; if (open && l >= c.to && !this._lit) return;
    // Home Assistant sets the brightness itself when the sensor changes, so say it again a moment later
    if (this._lit && this._lit.want === want && this._lit.l === l && (this._lit.again || n < this._lit.at + 2500)) return;
    const again = Boolean(this._lit && this._lit.want === want && this._lit.l === l); this._lit = { want, l, at: again ? this._lit.at : n, again }; Promise.resolve(k.setBrightness(want)).catch(() => {}); if (!open && again) this._lit = null;
  }
  _stay(s = this._c.idle || 20) { this._until = Date.now() + s * 1000; }

  // "seconds|photo path|Where": shown once, and only while it is new, so a page that loads later stays a clock
  async _stranger() {
    const [at, path, where] = String(this._v.stranger || "").split("|"), secs = Number(at);
    if (!secs || !path || at === this._seen || Date.now() / 1000 - secs > 180) return;
    this._seen = at;
    try {
      const s = await this._h.callWS({ type: "auth/sign_path", path: path.split("?")[0], expires: 300 }), img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = s.path; });
      this._who = { src: s.path, where, at: new Date(secs * 1000), until: Date.now() + (this._c.stranger_seconds || 60) * 1000 };
      this._draw();
    } catch (e) { /* no photo: the phone alert has said it */ }
  }

  // Good Night looks at the day that comes: tomorrow, or after midnight the same day
  _next() { const n = this._now(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() + (n.getHours() >= 12 ? 1 : 0)); }
  async _calendar(on = this._now()) {
    const d = day(on);
    if (!this._c.calendars || this._asking || (this._calDay === d && Date.now() - this._calAt < 600000)) return;
    this._asking = true; if (this._calDay !== d) this._events = null;
    const a = new Date(on.getFullYear(), on.getMonth(), on.getDate()), b = new Date(on.getFullYear(), on.getMonth(), on.getDate() + 1);
    const q = `?start=${encodeURIComponent(a.toISOString())}&end=${encodeURIComponent(b.toISOString())}`;
    const got = await Promise.all(this._c.calendars.map((e) => Promise.resolve().then(() => this._h.callApi("GET", `calendars/${e}${q}`)).catch(() => null)));
    this._asking = false; this._calAt = Date.now(); this._calDay = d;
    this._events = got.every((x) => !Array.isArray(x)) ? null : got.flatMap((x) => (Array.isArray(x) ? x : [])).map((e) => {
      const t = e.start && e.start.dateTime, from = e.start && e.start.date, to = e.end && e.end.date;
      if (!t && !(from <= d && d < (to || "9"))) return null; // an all-day event of a neighbouring day
      return { name: e.summary || "Busy", at: t ? new Date(t) : null, end: t && e.end ? new Date(e.end.dateTime) : null };
    }).filter(Boolean);
    this._draw();
  }
  // The coldest hour until 8 in the morning, from the hourly forecast
  _forecast() {
    const f = this._c.tomorrow && this._c.tomorrow.forecast; if (!f || this._fcast || !this._h.connection) return;
    this._fcast = this._h.connection.subscribeMessage((m) => { this._hours = m.forecast || []; this._draw(); }, { type: "weather/subscribe_forecast", entity_id: f, forecast_type: "hourly" }).catch(() => { this._fcast = null; return null; });
  }
  _low() {
    const n = this._now(), d = this._next(), end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8);
    const t = (this._hours || []).filter((h) => { const x = new Date(h.datetime); return x >= n - 3600000 && x <= end; }).map((h) => Number(h.temperature)).filter(Number.isFinite);
    return t.length ? `${Math.round(Math.min(...t))}°` : "";
  }

  // The first thing with a time that is not over; without one, the first all-day event
  _first() {
    if (!this._events) return null;
    const n = this._now(), timed = this._events.filter((e) => e.at && (e.end || e.at) > n).sort((x, y) => x.at - y.at)[0];
    const e = timed || this._events.find((x) => !x.at);
    if (!e && this._page === "night") return { text: "Nothing Planned", sub: "" };
    return e ? { text: e.name, sub: e.at ? (e.at < n ? "Now" : time(e.at)) : "All Day" } : { text: "Nothing Planned", sub: "Calendar" };
  }

  _call(service, data, say, wait) {
    const [d, s] = service.split(".");
    if (wait) { this._note = wait; this._toastEnd = Date.now() + 40000; } // said at once; a script answers only when it is done
    Promise.resolve().then(() => this._h.callService(d, s, data || {})).then(() => say && this._toast(say), () => this._toast("Didn't Work · Try Again"));
  }
  _toast(t) { this._note = t; this._toastEnd = Date.now() + 2500; this._draw(); }

  // The thermostat: taps add up on the page and one temperature is sent when they stop
  _heat() {
    const x = this._c.climate, s = x && this._h.states[x.entity], lim = s && x.limits && x.limits[s.state], set = s && Number(s.attributes.temperature);
    if (this._want !== undefined && (set === this._want || Date.now() > this._wantEnd)) this._want = undefined;
    return { ok: !!lim && !!set && !(x.step_t && !this._on(x.step_t)), lim, set: this._want ?? set };
  }
  _step(by) {
    const h = this._heat(); if (!h.ok) return;
    this._want = Math.min(h.lim[1], Math.max(h.lim[0], Math.round(h.set) + by)); this._wantEnd = Date.now() + 12000;
    clearTimeout(this._send);
    this._send = setTimeout(() => { if (this._want !== undefined) this._call(this._c.climate.service, { temperature: this._want }); }, 900);
  }

  // Holding the room's button sends its own setting (a low light); letting go afterwards is not a tap
  _press(e) {
    clearTimeout(this._holdT); this._held = 0;
    const b = e.composedPath().find((x) => x.dataset && x.dataset.do === "room"), h = ((this._c.lights || {}).room || {}).hold;
    if (!b || !h || this._page !== "panel" || Date.now() - this._opened < 400) return;
    this._holdT = setTimeout(() => { if (!this._down) return; this._held = Date.now(); this._stay(); this._call(h.service, h.data, h.say); }, 550);
  }

  // A camera's video over everything, asked for from the photo. The camera's own timer ends it.
  _cam() { return this._who && (this._c.cams || {})[this._who.where]; }
  _watch() {
    const x = this._cam(), w = this._who; if (!x || !x.entity) return;
    const el = document.createElement("div"); el.className = "live";
    el.innerHTML = `<img alt="" src="${esc(w.src)}"><div class="film"></div><div class="say"><span>${esc(w.where)}</span><small role="status">Waking Up The Camera</small></div>`;
    el.addEventListener("click", () => { if (Date.now() - this._film.asked > 800) this._shut(); });
    this.shadowRoot.appendChild(el); this._film = { el, x, asked: Date.now() }; this._who = null;
    this._call(this._c.cam_service, { cam: x.entity, action: "open" });
    const k = window.kioskSatellite; // brighter while someone is watching, then back to what it was
    if (k && k.getBrightness && this._c.live_brightness) { const f = this._film; Promise.resolve(k.getBrightness()).then((b) => { if (this._film === f && b < this._c.live_brightness) { f.was = b; return k.setBrightness(this._c.live_brightness); } return null; }).catch(() => {}); }
  }
  _airs(root) { for (const e of root.querySelectorAll("*")) { if (e.localName === "video") e.muted = true; if ((e.localName === "video" && e.readyState > 1) || (e.localName === "img" && e.naturalWidth > 0) || (e.shadowRoot && this._airs(e.shadowRoot))) return true; } return false; }
  async _roll() {
    const f = this._film, st = (e) => (this._h.states[e] || {}).state, n = Date.now(), on = st(f.x.entity) === "streaming" && st(f.x.timer) === "active";
    const say = (t) => { const l = f.el.querySelector("small"); if (l.textContent !== t) l.textContent = t; };
    if (!on) {
      if (f.ran) return this._shut(); // it ran and its time is up
      if (n - f.asked > 95000) return this._shut();
      return say(n - f.asked > 85000 ? "Camera Didn't Answer" : "Waking Up The Camera");
    }
    f.ran = f.ran || n;
    if (this._c.live_stills) { if (!f.card && n - f.ran >= 1500) { f.card = {}; this._frames(f); } return say(f.fresh && n - f.fresh < 8000 ? "Live" : "Starting The Video"); }
    if (!f.card && n - f.ran >= 3000) { // asked too soon, the video fails and is only tried again 10 seconds later
      f.card = {};
      try {
        const none = { action: "none" }, make = (await window.loadCardHelpers()).createCardElement; if (this._film !== f) return;
        const c = make({ type: "picture-entity", entity: f.x.entity, camera_view: "live", show_name: false, show_state: false, tap_action: none, hold_action: none, double_tap_action: none });
        c.hass = this._h; f.card = c; f.el.querySelector(".film").replaceChildren(c);
      } catch (e) { return say("No Video"); }
    }
    const airs = !!f.card && this._airs(f.el.querySelector(".film")); f.el.classList.toggle("airing", airs); say(airs ? "Live" : "Starting The Video");
  }
  // For a screen whose chip cannot play the camera's video (live_stills): one fresh picture after another from the running camera
  _frames(f) {
    const next = () => {
      if (this._film !== f) return;
      const a = ((this._h.states[f.x.entity] || {}).attributes || {}).access_token, i = new Image(), t = Date.now(), again = (ms) => setTimeout(next, Math.max(150, ms - (Date.now() - t)));
      i.onload = () => { if (this._film !== f) return; f.fresh = Date.now(); f.el.querySelector("img").src = i.src; again(1000); };
      i.onerror = () => again(2000);
      i.src = `/api/camera_proxy/${f.x.entity}?token=${encodeURIComponent(a || "")}&t=${t}`;
    };
    next();
  }
  _shut() {
    const f = this._film; if (!f) return; this._film = null; f.el.remove(); this._opened = Date.now();
    this._call(this._c.cam_service, { cam: f.x.entity, action: "close" });
    if (f.was !== undefined) Promise.resolve(window.kioskSatellite.setBrightness(f.was)).catch(() => {});
    this._draw();
  }

  _tap(e) {
    this._down = 0;
    const n = Date.now();
    if (this._held) { this._held = 0; return this._draw(); }
    const b = e.composedPath().find((x) => x.dataset && x.dataset.do), what = b && b.dataset.do;
    if (this._who && what === "watch") return this._watch();
    if (this._who && what === "porch") {
      if (this._last && n - this._last < 1500) return; this._last = n; this._who.until = n + 60000;
      this._call(b.classList.contains("on") ? "light.turn_off" : "light.turn_on", { entity_id: this._cam().lights, ...(b.classList.contains("on") ? {} : this._c.cam_light) }); return;
    }
    if (this._who) { this._who = null; this._opened = n; return this._draw(); }
    if (this._page === "clock") { this._page = "panel"; this._opened = n; this._stay(); return this._draw(); }
    if (n - this._opened < 400) return; // the second half of a double tap
    this._stay();
    if (!what) { if (this._page !== "panel" || !e.composedPath().some((x) => x.classList && x.classList.contains("grid"))) this._page = "clock"; return this._draw(); }
    if (what === "up" || what === "down") { this._step(what === "up" ? 1 : -1); return this._draw(); }
    // a button that sends something: quick extra taps on it count once
    if (this._last && n - this._last < 1500) return;
    this._last = n;
    const a = this._c.lights || {};
    if (what === "night" || what === "off") {
      const off = (what === "night" && a.night) || a.off; this._call(off.service, off.data); this._offAt = n; this._page = what === "night" ? "night" : "off"; this._opened = n; this._stay(this._c.tomorrow ? 45 : 30);
      if (what === "night" && this._c.tomorrow) { this._forecast(); this._calendar(this._next()); }
    } else if (what === "back") { this._call(a.back.service, a.back.data, "Putting Them Back"); this._page = "panel"; this._opened = n; }
    else if (what === "room") { // room.on: full light again after a low one, which the bulbs would otherwise remember
      const s = this._h.states[a.room.entity]; if (a.room.on && s && s.state === "off") this._call("light.turn_on", { entity_id: a.room.entity, ...a.room.on }); else this._call("homeassistant.toggle", { entity_id: a.room.entity });
    }
    else if (what === "fan") { this._page = "fan"; this._opened = n; this._sure = null; }
    else if (what === "extra") { const x = this._c.extra; this._call(x.service, x.data, x.say || "Done", x.wait || "Sending"); }
    else if (what.startsWith("mode:")) { // one with "sure" asks first, on the button itself
      const x = this._c.climate.modes[Number(what.slice(5))];
      if (x.sure && this._sure !== x) { this._sure = x; this._opened = n; } else { this._sure = null; clearTimeout(this._send); this._want = undefined; this._call(x.service, x.data, x.say || `Set To ${x.name}`, x.wait || "Sending"); this._page = "panel"; this._opened = n; }
    }
    else if (what.startsWith("fan:")) { clearTimeout(this._send); this._want = undefined; const m = Number(what.slice(4)); this._call(this._c.fan.service, { minutes: m }, m ? "Fan On" : "Fan Stopped", m ? "Starting The Fan" : "Stopping The Fan"); this._page = "panel"; this._opened = n; }
    this._draw();
  }

  _status() {
    if (this._h && this._h.connected === false) return ["No Connection", true];
    if (this._v.wrong === undefined) return ["", false];
    const l = lines(this._v.wrong);
    // asleep: the first two and how many more; awake: all of them
    return l.length ? [(l.length > 2 && this._page === "clock" ? [...l.slice(0, 2), `${l.length - 2} More`] : l).join(" · "), true, l.length > 2] : ["All Good", false];
  }
  _acts(ic) {
    const x = this._cam(); if (!x) return "";
    const lit = (x.lights || []).some((l) => (this._h.states[l] || {}).state === "on"), up = x.entity && this._c.cam_service && !["unavailable", undefined].includes((this._h.states[x.entity] || {}).state);
    return `<div class="acts">${up ? `<button data-do="watch">${ic("mdi:cctv")}Watch Live</button>` : ""}${x.lights ? `<button data-do="porch" class="${lit ? "on" : ""}" aria-pressed="${lit}">${ic(lit ? "mdi:lightbulb" : "mdi:lightbulb-outline")}${esc(x.lights_name || "Lights")}</button>` : ""}</div>`;
  }
  _html(now) {
    const v = this._v, [s, bad, many] = this._status(), ok = `<div class="ok${bad ? " bad" : ""}${many ? " many" : ""}" role="status">${s.split(" · ").map((x) => `<i>${esc(x)}</i>`).join(" · ")}</div>`;
    const clk = `<div class="clk">${hm(now)}<small>${now.getHours() >= 12 ? "PM" : "AM"}</small></div>`, ic = (i) => `<ha-icon icon="${esc(i)}"></ha-icon>`;
    if (this._who) return ["who", `<img alt="" src="${esc(this._who.src)}"><div class="say${this._cam() ? " more" : ""}"><span>${esc(this._who.where)}</span><span>${time(this._who.at)}</span></div>${this._acts(ic)}`];
    if (this._page === "panel") {
      const h = this._heat(), a = this._c.lights || {}, lit = a.room && this._h.states[a.room.entity] && this._h.states[a.room.entity].state === "on", fan = this._on("fan_on"), x = this._c.extra, xs = x && x.entity && (this._h.states[x.entity] || {}).state;
      return ["up", `<div class="in"><div class="top">${clk}${ok}</div><div class="grid">
<button data-do="night"${a.hide_off ? ' class="wide"' : ""}>${ic("mdi:weather-night")}Good Night</button>${a.hide_off ? "" : `<button data-do="off">${ic("mdi:lightbulb-off-outline")}All Off</button>`}
${a.room ? `<button data-do="room" class="${lit ? "on" : ""}" aria-pressed="${!!lit}">${ic(lit ? "mdi:lightbulb" : "mdi:lightbulb-outline")}${esc(a.room.name)}</button>` : ""}
<div class="dial"><button data-do="down" aria-label="Cooler"${h.ok ? "" : " disabled"}>${ic("mdi:minus")}</button><button class="mid" data-do="fan" aria-label="Thermostat Options"><b>${h.ok ? Math.round(h.set) + "°" : esc(v.inside || "–")}</b><small>${esc(v.heat_line || "")}</small></button><button data-do="up" aria-label="Warmer"${h.ok ? "" : " disabled"}>${ic("mdi:plus")}</button></div>
${x ? `<button data-do="extra" class="${xs === "on" ? "on" : ""}"${x.entity && ["unavailable", "unknown", undefined].includes(xs) ? " disabled" : ""}>${ic(x.icon)}${esc(x.name)}</button>` : `<button data-do="fan" class="${fan ? "on" : ""}">${ic("mdi:fan")}Fan Only</button>`}</div></div>`];
    }
    if (this._page === "fan") {
      const run = this._on("fan_on"), x = this._c.climate || {}, st = (this._h.states[x.entity] || {}).state, times = this._c.fan.items.filter((y) => y.minutes || run);
      const modes = (x.modes || []).map((y, i) => `<button data-do="mode:${i}" class="${y.state === st && !run ? "on" : ""}">${ic(y.icon)}${esc(this._sure === y ? y.sure : y.name)}</button>`).join("");
      return ["up", `<div class="in"><div class="top">${clk}<div class="ok">${esc((modes ? v.heat_line : v.fan_line) || "Fan Only")}</div></div>${modes ? `<div class="line">${modes}</div>` : ""}<div class="line">${times.map((y) => `<button data-do="fan:${Number(y.minutes)}">${ic(y.minutes ? "mdi:fan" : "mdi:fan-off")}${esc(y.name)}</button>`).join("")}</div></div>`];
    }
    if (this._page === "night" || this._page === "off") {
      const on = Number(this._page === "night" && v.night_on !== undefined ? v.night_on : v.lights_on) || 0, waiting = on && Date.now() - this._offAt < 12000, l = this._page === "night" ? lines(v.still) : [];
      const head = `<h1>${this._page === "night" ? "Good Night" : "All Off"}</h1><p class="${on && !waiting ? "bad" : ""}">${waiting ? "Turning Lights Off" : on ? `${on} Light${on > 1 ? "s" : ""} Still On` : "Lights Are Off"}</p>
${l.map((x) => `<p class="bad">${esc(x)}</p>`).join("")}${this._page === "night" && !l.length && v.still !== undefined && !waiting ? `<p>${esc(v.all_set || "Everything Is Set")}</p>` : ""}<button data-do="back">${ic("mdi:undo-variant")}Put Them Back</button>`;
      const t = this._page === "night" && this._c.tomorrow; if (!t) return ["up done", `<div class="in">${head}</div>`];
      const first = this._first(), low = this._low(), row = (i, x, y) => (x ? `<div class="row">${ic(i)}<div><b>${esc(x)}</b>${y ? `<small>${esc(y)}</small>` : ""}</div></div>` : "");
      return ["up done next", `<div class="in"><div class="now">${head}</div><div class="rows"><h2>${this._next().toLocaleDateString("en-US", { weekday: "long" })}</h2>${row("mdi:calendar", first && first.text, first && [first.sub, lines(v[t.leave_t]).filter((x) => x.startsWith(`${first.text.slice(0, 40).trim()}|`)).map((x) => x.split("|").pop())[0]].filter(Boolean).join(" · "))}${row("mdi:thermometer-low", low && `Low ${low}`, "Overnight")}${row("mdi:truck", v[t.truck_t], v[t.truck_sub_t])}</div></div>`];
    }
    const glow = Math.min(100, Number(v.glow) || 0);
    if (!glow && this._isMorning(now)) {
      const rows = (this._c.morning.rows || []).map((r) => {
        const x = r.calendar ? this._first() : { text: v[r.text_t], sub: v[r.sub_t] };
        return x && x.text ? `<div class="row">${ic(r.icon_t && v[r.icon_t] ? v[r.icon_t] : r.icon)}<div><b>${esc(x.text)}</b><small>${esc(x.sub || "")}</small></div></div>` : "";
      }).join("");
      return ["am", `<div class="in"><div>${clk}<div>${now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</div></div><div class="rows">${rows}</div>${v.slept ? `<div class="slept">${ic("mdi:weather-night")}<span>${esc(v.slept)}</span></div>${bad ? ok : ""}` : ok}</div>`];
    }
    return [`clock${glow > 0 ? ` glow${glow > 55 ? " high" : ""}` : ""}`, `<div class="in">${clk}<div class="facts">${v.outside ? `<span>${ic("mdi:thermometer")}${esc(v.outside)}</span>` : ""}${v.alarm ? `<span>${ic(/^No /.test(v.alarm) ? "mdi:alarm-off" : "mdi:alarm")}${esc(v.alarm)}</span>` : ""}</div>${ok}</div>`];
  }
  _draw() {
    if (!this._h || !this._r || this._down) return;
    const now = this._now(), [cls, html] = this._html(now), night = this._isNight(now) && !cls.includes("glow") ? " night" : "";
    // The picture moves a few points every minute, so the screen doesn't wear in one place
    const m = now.getHours() * 60 + now.getMinutes(), x = (m % 9) - 4, y = (Math.floor(m / 9) % 7) - 3;
    const all = `${html}${this._note ? `<div class="toast" role="status">${esc(this._note)}</div>` : ""}`, key = `${cls}${night}${this._v.glow || ""}|${x},${y}|${all}`;
    if (key === this._was) return;
    this._was = key; this._r.className = `r ${cls}${night}`; this._r.innerHTML = all;
    this._r.style.setProperty("--glow", Math.min(100, Number(this._v.glow) || 0) / 100);
    this._r.style.setProperty("--dim", this._c.stranger_dim || 0.35);
    const i = this._r.querySelector(".in"); if (i && this.resting) i.style.transform = `translate(${x * 2}px,${y * 2}px)`;
  }
}
if (!customElements.get("bedside-card")) customElements.define("bedside-card", BedsideCard);
})();
