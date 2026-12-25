(() => {
// Year in review: a cat's best shots, visitors, truck and house power for one calendar year.
// Everything personal (names, entities, trips) comes from the dashboard config. Display only.
// Config: store (to-do list, one item per year, JSON), cat { name, log }, visits (to-do list), odometer, power_source, trips [[place, miles]].
if (customElements.get("year-review-card")) return;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const num = (n, d = 0) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const day = (d) => `${DAY[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`;
const KINDS = [["People", "#6aa9e8"], ["Deliveries", "#e9a94b"], ["Animals", "#62bb7e"], ["Other", "#8995a0"]];
const parse = (t) => { try { const o = JSON.parse(t); return o && typeof o === "object" ? o : null; } catch { return null; } };
const most = (list) => {
  const n = new Map();
  for (const k of list) n.set(k, (n.get(k) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0] || null;
};
const photo = (img) => {
  const p = String(img ?? "").trim().replace(/^\/+/, "");
  if (!p || p.includes("..")) return "";
  const url = /^(local|media\/local)\//.test(p) ? "/" + p : "/media/local/cam_look/" + p;
  return window.harPrivatePhotos ? window.harPrivatePhotos.attr(url, esc) : "";
};

class YearReviewCard extends HTMLElement {
  setConfig(c) { this._c = c || {}; this._year = null; this._data = null; if (this._hass) this._load(); }
  getCardSize() { return 12; }
  static getStubConfig() { return { store: "todo.year_in_review" }; }
  set hass(h) {
    const first = !this._hass;
    this._hass = h;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      if (window.harPrivatePhotos) window.harPrivatePhotos.watch(this.shadowRoot, () => this._hass);
      this.shadowRoot.addEventListener("click", (e) => {
        const at = (q) => e.target.closest && e.target.closest(q);
        const b = at("[data-year]"), go = at("[data-go]"), shot = at("[data-shot]"), bars = at(".bars");
        if (b) { this._year = Number(b.dataset.year); this._load(); }
        else if (at(".ov")) this.shadowRoot.querySelector(".ov").remove();
        else if (go) { history.pushState(null, "", go.dataset.go); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
        else if (shot) this._zoom(shot);
        else if (bars) {
          // Bars are thin: the one under the finger counts, however short it is
          const all = [...bars.children], box = bars.getBoundingClientRect();
          const i = box.width ? Math.min(all.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * all.length))) : all.indexOf(e.target);
          if (!all[i]) return;
          all.forEach((x, n) => x.classList.toggle("on", n === i));
          bars.parentNode.querySelector(".pick").textContent = all[i].title;
        }
      });
      this.shadowRoot.addEventListener("keydown", (e) => { const o = this.shadowRoot.querySelector(".ov"); if (e.key === "Escape" && o) o.remove(); });
    }
    if (first || Date.now() - (this._at || 0) > 600000) this._load();
  }
  async _list(id) {
    if (!id) return [];
    try { return (await this._hass.callWS({ type: "todo/item/list", entity_id: id })).items || []; } catch { this._bad = true; return []; }
  }
  async _load() {
    const c = this._c, run = (this._run = (this._run || 0) + 1);
    this._at = Date.now(); this._bad = false;
    const years = (await this._list(c.store)).map((i) => ({ y: Number(i.summary), d: parse(i.description) || {} })).filter((i) => i.y > 2000).sort((a, b) => b.y - a.y);
    const now = new Date(Date.now());
    // January still looks back at the year that just ended.
    const want = this._year || (now.getMonth() === 0 && years.some((i) => i.y === now.getFullYear() - 1) ? now.getFullYear() - 1 : now.getFullYear());
    const start = new Date(want, 0, 1), end = new Date(want + 1, 0, 1);
    const inYear = (t) => t >= start.getTime() / 1000 && t < end.getTime() / 1000;
    const logs = async (id) => (await this._list(id)).map((i) => parse(i.description)).filter((v) => v && inYear(Number(v.t))).sort((a, b) => b.t - a.t);
    const stats = async (id) => {
      if (!id) return [];
      const r = await this._hass.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(), end_time: end.toISOString(), period: "day", statistic_ids: [id], types: ["change"] });
      return ((r && r[id]) || []).map((z) => ({ d: new Date(z.start), v: Number(z.change) || 0 }));
    };
    const power = async () => {
      if (!c.power_source) return [];
      const ids = await this._hass.callWS({ type: "recorder/list_statistic_ids", statistic_type: "sum" });
      const hit = ids.find((i) => i.source === c.power_source && (i.statistics_unit_of_measurement === "kWh" || i.unit_class === "energy"));
      return hit ? stats(hit.statistic_id) : [];
    };
    const safe = (p) => p.catch(() => { this._bad = true; return []; });
    const [cat, visits, miles, kwh] = await Promise.all([logs(c.cat && c.cat.log), logs(c.visits), safe(stats(c.odometer)), safe(power())]);
    if (run !== this._run) return;
    if (this._bad) this._at = Date.now() - 540000; // try again in a minute
    this._data = { year: want, years: years.map((i) => i.y), store: (years.find((i) => i.y === want) || { d: {} }).d, cat, visits, miles, kwh, bad: this._bad };
    this._render();
  }
  _zoom(el) {
    const s = this._shots[Number(el.dataset.shot)]; if (!s) return;
    const o = document.createElement("div");
    o.className = "ov"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "Photo");
    o.innerHTML = `<div><img ${photo(s.img)} alt=""><b>${esc(s.cap)}</b><span>${s.kind === "fame" ? "Fame" : "Shame"} · ${esc(s.score)}/10 · ${esc(day(new Date(s.t * 1000)))}</span><button type="button">Close</button></div>`;
    this.shadowRoot.appendChild(o);
    o.querySelector("button").focus();
  }
  _bars(rows, color) {
    if (rows.length > 62) {
      const m = new Map();
      for (const r of rows) m.set(r.d.getMonth(), (m.get(r.d.getMonth()) || 0) + r.v);
      rows = [...m].map(([k, v]) => ({ d: new Date(this._data.year, k, 1), v, label: MON[k] }));
    }
    const max = Math.max(...rows.map((r) => r.v), 1);
    const tip = (r) => `${r.label || day(r.d)}: ${num(r.v)}`;
    return `<div class="bars" role="img" aria-label="${esc(rows.map(tip).join(", "))}">${rows.map((r) => `<i title="${esc(tip(r))}" style="height:${Math.max(2, (r.v / max) * 100).toFixed(1)}%;background:${r.v === max ? "var(--gold)" : color}"></i>`).join("")}</div>` +
      `<div class="ax"><span>${esc(rows[0].label || day(rows[0].d))}</span><span>${esc(rows[rows.length - 1].label || day(rows[rows.length - 1].d))}</span></div><p class="pick" role="status">Tap A Bar</p>`;
  }
  _render() {
    const { year, years, store, cat, visits, miles, kwh } = this._data, c = this._c, L = c.links || {};
    const to = (k) => (/^\/[a-z]/.test(L[k] || "") ? ` role="link" tabindex="0" data-go="${esc(L[k])}"` : ""), open = (k) => (to(k) ? `<span${to(k)}>Open ›</span>` : "");
    const months = Object.values(store.m || {});
    const sum = (k) => months.reduce((n, m) => n + (Number(m[k]) || 0), 0);
    // best: the day drawn in gold in the bars above
    const fact = (label, text, best, k) => (text ? `<div class="fact${best ? " best" : ""}"${to(k)}><span>${esc(label)}</span><b>${esc(text)}</b></div>` : "");
    const big = (n, unit) => `<div class="n"><b>${esc(n)}</b> <span>${esc(unit)}</span></div>`;
    const total = (rows) => rows.reduce((n, r) => n + r.v, 0);
    const top = (rows) => rows.reduce((a, r) => (!a || r.v > a.v ? r : a), null);
    const since = (rows) => (rows.length ? `Since ${MON[rows[0].d.getMonth()]} ${rows[0].d.getDate()}` : "");
    const parts = [];

    const shots = (this._shots = cat.filter((s) => s.img));
    const best = shots.filter((s) => s.kind === "fame").sort((a, b) => b.score - a.score || b.t - a.t)[0];
    const seen = sum("ksp");
    if (best || seen) {
      const others = shots.filter((s) => s !== best);
      const from = store.ksp_from ? new Date(store.ksp_from + "T12:00:00") : null;
      parts.push(`<section class="cat"><h2>${esc((c.cat && c.cat.name) || "Cat")}${open("cat")}</h2>` +
        (best ? `<figure role="button" tabindex="0" data-shot="${shots.indexOf(best)}"><img ${photo(best.img)} alt="${esc(best.cap)}" loading="lazy"><figcaption><em>Shot Of The Year · ${esc(best.score)}/10</em><b>${esc(best.cap)}</b><span>${esc(day(new Date(best.t * 1000)))}</span></figcaption></figure>` : "") +
        (seen ? big(num(seen), "Sightings") + (from ? `<p>Since ${MON[from.getMonth()]} ${from.getDate()}</p>` : "") : "") +
        (others.length ? `<div class="strip">${others.slice(0, 6).map((s) => `<div role="button" tabindex="0" data-shot="${shots.indexOf(s)}"><img ${photo(s.img)} alt="${esc(s.cap)}" loading="lazy"><em class="${s.kind === "fame" ? "" : "bad"}">${s.kind === "fame" ? "Fame" : "Shame"} · ${esc(s.score)}/10</em><span>${esc(s.cap)}</span></div>`).join("")}</div>` : "") + `</section>`);
    }

    const kinds = [0, 1, 2, 3].map((i) => months.reduce((n, m) => n + (Number(m.v && m.v[i]) || 0), 0));
    const count = kinds.reduce((a, b) => a + b, 0);
    if (count) {
      const dates = visits.map((v) => new Date(v.t * 1000));
      const bd = most(dates.map((d) => day(d))), bc = most(visits.flatMap((v) => String(v.cams || "").split(",").map((x) => x.trim()).filter(Boolean))), bh = most(dates.map((d) => d.getHours()));
      const h = (x) => `${x % 12 || 12} ${x < 12 ? "AM" : "PM"}`;
      const longest = visits.reduce((a, v) => (!a || Number(v.m) > Number(a.m) ? v : a), null);
      const wide = Math.max(...kinds);
      parts.push(`<section><h2>Visitors${open("visits")}</h2>${big(num(count), "Visits")}` +
        `<div class="kinds">${KINDS.map(([n, col], i) => (kinds[i] ? `<div><span>${n}</span><i><u style="width:${(kinds[i] / wide) * 100}%;background:${col}"></u></i><b>${num(kinds[i])}</b></div>` : "")).join("")}</div>` +
        fact("Busiest Day", bd && `${bd[0]} · ${bd[1]}`, false, "visits") + fact("Busiest Hour", bh && `${h(bh[0])} To ${h((bh[0] + 1) % 24)}`, false, "visits") + fact("Busiest Camera", bc && bc[0], false, "visits") +
        fact("Longest Visit", longest && Number(longest.m) > 0 ? `${longest.m >= 60 ? Math.floor(longest.m / 60) + " hr " : ""}${longest.m % 60} min` : "", false, "visits") + `</section>`);
    }

    const mi = total(miles), far = top(miles);
    if (mi > 0) {
      const trip = (c.trips || []).filter((t) => Number(t[1]) <= mi).sort((a, b) => b[1] - a[1])[0];
      const ck = sum("tk"), cost = sum("tc");
      parts.push(`<section><h2>Truck<span${to("truck")}>${esc(since(miles))}${to("truck") ? " ›" : ""}</span></h2>${big(num(mi), "Miles")}` +
        (trip ? `<p>Far enough to reach ${esc(trip[0])} (${num(trip[1])} mi)</p>` : "") + this._bars(miles, "#6aa9e8") +
        fact("Longest Day", far && `${num(far.v)} mi · ${day(far.d)}`, true, "truck") + fact("Home Charging", ck ? `${num(ck)} kWh · $${num(cost, 2)}` : "", false, "truck") + `</section>`);
    }

    const used = total(kwh), hot = top(kwh);
    if (used > 0) {
      parts.push(`<section><h2>House Power<span${to("power")}>${esc(since(kwh))}${to("power") ? " ›" : ""}</span></h2>${big(num(used), "kWh")}` + this._bars(kwh, "#b48ead") +
        fact("Average Day", `${num(used / kwh.length)} kWh`, false, "power") + fact("Biggest Day", hot && `${num(hot.v)} kWh · ${day(hot.d)}`, true, "power") + `</section>`);
    }

    const over = new Date(Date.now()).getFullYear() > year;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="wrap"><header><span>${over ? "The Year In Review" : "The Year So Far"}</span><h1>${year}</h1>` +
      (years.length > 1 ? `<nav>${years.map((y) => `<button type="button" data-year="${y}"${y === year ? ' class="on"' : ""}>${y}</button>`).join("")}</nav>` : "") +
      `</header>${parts.join("") + (this._data.bad ? `<section><p>${parts.length ? "Some Numbers Didn't Load" : "Couldn't Load The Year"} · Trying Again Soon</p></section>` : "") || `<section><p>Nothing Saved For ${year} Yet</p></section>`}</div>`;
  }
}

const STYLE = `
:host { display: block; min-height: 100%; background: #0e1113; color: #e9edf0; --line: #232a30; --muted: #8995a0; --gold: #f0c15a; font-family: 'Manrope', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
* { box-sizing: border-box; }
.wrap { max-width: 1040px; margin: 0 auto; padding: 16px; display: grid; gap: 14px; grid-template-columns: 1fr; align-items: start; }
header { position: relative; overflow: hidden; padding: 30px 22px 22px; border-radius: 22px; border: 1px solid var(--line); text-align: center; background:
  radial-gradient(3px 3px at 12% 28%, var(--gold) 98%, transparent), radial-gradient(4px 4px at 84% 20%, #e86a62 98%, transparent), radial-gradient(3px 3px at 72% 74%, #6aa9e8 98%, transparent), radial-gradient(4px 4px at 22% 80%, #62bb7e 98%, transparent), radial-gradient(3px 3px at 92% 60%, #b48ead 98%, transparent), radial-gradient(3px 3px at 6% 58%, #b48ead 98%, transparent), radial-gradient(3px 3px at 34% 14%, #6aa9e8 98%, transparent), radial-gradient(3px 3px at 62% 10%, var(--gold) 98%, transparent),
  linear-gradient(160deg, #1d2429, #14181b); }
header > span { font-size: 13px; font-weight: 700; color: var(--muted); }
h1 { margin: 0; font-size: clamp(72px, 24vw, 128px); line-height: 1; font-weight: 800; letter-spacing: -.04em; color: var(--gold); font-variant-numeric: tabular-nums; }
nav { display: flex; justify-content: center; gap: 8px; margin-top: 12px; }
button { min-height: 44px; padding: 0 18px; border-radius: 22px; border: 1px solid var(--line); background: none; color: inherit; font: 700 14px/1 inherit; font-family: inherit; }
button.on { background: #2a333b; }
section { min-width: 0; padding: 18px; border-radius: 18px; border: 1px solid var(--line); background: #161a1e; }
h2 { display: flex; justify-content: space-between; gap: 12px; margin: 0 0 10px; font-size: 15px; font-weight: 700; }
h2 span, p { color: var(--muted); font-weight: 600; font-size: 13px; }
p { margin: 2px 0 12px; }
.n b { font-size: 46px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; font-variant-numeric: tabular-nums; }
.n span { font-size: 16px; font-weight: 700; color: var(--muted); }
figure { margin: 0 0 14px; }
img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 12px; background: #0e1113; }
figcaption { display: grid; gap: 3px; margin-top: 10px; }
figcaption b { font-size: 17px; line-height: 1.3; }
figcaption span { font-size: 13px; color: var(--muted); font-weight: 600; }
em { font-style: normal; font-size: 12px; font-weight: 800; color: var(--gold); }
em.bad { color: #e86a62; }
.strip { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; margin-top: 12px; }
.strip div { display: grid; gap: 4px; align-content: start; font-size: 13px; font-weight: 600; line-height: 1.35; }
.strip em { margin-top: 4px; }
.kinds { display: grid; gap: 8px; margin: 12px 0; }
.kinds div { display: grid; grid-template-columns: 84px 1fr 40px; align-items: center; gap: 10px; font-size: 13px; font-weight: 700; }
.kinds i { height: 10px; border-radius: 5px; background: #0e1113; overflow: hidden; }
.kinds u { display: block; height: 100%; border-radius: 5px; }
.kinds b { text-align: right; font-variant-numeric: tabular-nums; }
.bars { display: flex; align-items: flex-end; gap: 2px; height: 96px; margin-top: 12px; }
.bars i { flex: 1; min-width: 0; border-radius: 3px 3px 0 0; }
.ax { display: flex; justify-content: space-between; margin: 6px 0 10px; font-size: 12px; font-weight: 600; color: var(--muted); }
.fact { display: flex; justify-content: space-between; gap: 14px; padding: 9px 0; border-top: 1px solid var(--line); font-size: 14px; }
.fact span { color: var(--muted); font-weight: 600; }
.fact b { text-align: right; } .best b { color: var(--gold); }
[data-go], [data-shot], .bars { cursor: pointer; } .bars i.on { outline: 2px solid currentColor; } .pick { margin: 0 0 8px; min-height: 18px; }
.ov { position: fixed; inset: 0; z-index: 9; display: grid; place-items: center; padding: 16px; background: #000d; color: #fff; } .ov > div { display: grid; gap: 10px; width: min(100%, 900px); } .ov img { aspect-ratio: auto; max-height: 70vh; object-fit: contain; } .ov button { justify-self: center; background: #fff; color: #111; }
@media (min-width: 720px) { .wrap { grid-template-columns: 1fr 1fr; } header { grid-column: 1 / -1; } .cat { grid-row: span 2; } section:nth-of-type(4) { grid-column: 1 / -1; } }
`;
customElements.define("year-review-card", YearReviewCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "year-review-card", name: "Year In Review", description: "A cat's best shots, visitors, truck and house power for one year." });
})();
