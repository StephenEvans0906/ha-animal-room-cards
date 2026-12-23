// Agenda card for Home Assistant: upcoming events list across configured calendars.
// Self-contained custom card; no hardcoded entities.
(() => {
const DAYS_FULL = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DAY_MS = 86400000;
const REFRESH_MS = 5 * 60 * 1000;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const safeColor = (c) => {
  const s = String(c ?? "").replace(/[;"'<>\\\r\n{}()]/g, "").trim();
  return s || "#6aa9e8";
};

const dateKeyOf = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const parseLocalDateOnly = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) return dt;
  return null;
};

const dayDiff = (fromDate, toDate) => {
  const a = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const b = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((b - a) / DAY_MS);
};

const formatTime = (dt) => {
  const h24 = dt.getHours();
  const m = dt.getMinutes();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const cleanDescription = (raw) => {
  if (!raw) return "";
  let s = String(raw)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<\/?[a-zA-Z][^>]*>/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (s.length > 300) {
    s = s.slice(0, 299).trimEnd() + "…";
  }
  return s;
};

const parseSummary = (rawSummary, allDay, endDt) => {
  let title = String(rawSummary ?? "").trim();
  let tag = "";

  const courseM = /\s*\[([^\]]*\S[^\]]*)\]\s*$/.exec(title);
  if (courseM) {
    tag = courseM[1].trim().split(/\s+/)[0] || "";
    title = title.slice(0, courseM.index).trim();
  }

  let isDue = false;
  const dueM = /^due:\s*/i.exec(title);
  if (dueM) {
    isDue = true;
    title = title.slice(dueM[0].length).trim();
  }

  if (!tag && !allDay && endDt) {
    tag = `\u2013 ${formatTime(endDt)}`;
  }

  return { title, tag, isDue };
};

// All-day events this many days or longer go on one line in the Ongoing card instead of repeating every day.
const LONG_EVENT_DAYS = 4;

const shortDate = (d) => `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;

// "Ann - Winter Break" and "Ben - Winter Break" on the same dates become one line tagged with both names.
const mergeOngoing = (list) => {
  const groups = new Map();
  for (const ev of list) {
    const m = /^([^-\u2013]{1,24}?)\s+[-\u2013]\s+(.+)$/.exec(ev.title);
    const base = m ? m[2].trim() : ev.title;
    const k = `${base.toLowerCase()}|${ev.startIdx <= 0 ? "now" : ev.startIdx}|${ev.endIdx}`;
    const g = groups.get(k);
    if (g) g.items.push({ ev, base, name: m ? m[1].trim() : "" });
    else groups.set(k, { items: [{ ev, base, name: m ? m[1].trim() : "" }] });
  }
  return [...groups.values()].map(({ items }) => {
    const first = items[0].ev;
    if (items.length < 2 || !items.every((x) => x.name)) return items.map((x) => x.ev);
    const names = [...new Set(items.map((x) => x.name))];
    const join = (f) => [...new Set(items.map((x) => x.ev[f]).filter(Boolean))].join("\n");
    return [{ ...first, title: `${items[0].base} \u00b7 ${names.join(", ")}`, loc: join("loc"), desc: join("desc") }];
  }).flat();
};

class AgendaCard extends HTMLElement {
  constructor() {
    super();
    this._config = null;
    this._title = "Calendar";
    this._days = 14;
    this._calendars = [];
    this._hass = null;

    this._domReady = false;
    this._wrapEl = null;

    this._refreshTimer = null;
    this._loadSeq = 0;
    this._loadStarted = false;
    this._loading = false;
    this._hasLoaded = false;
    this._allFailed = false;
    this._loadedDateKey = null;

    this._calData = [];
    this._dataVersion = 0;
    this._hidden = new Set();
    this._expanded = new Set();
    this._lastSig = null;
  }

  static getStubConfig() {
    return { title: "Calendar", days: 14, calendars: [] };
  }

  getCardSize() {
    return 10;
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.calendars) || config.calendars.length === 0) {
      throw new Error("agenda-card: config.calendars must be a non-empty array");
    }
    this._config = config;
    this._title = config.title ? String(config.title) : "Calendar";
    const rawDays = config.days !== undefined && config.days !== null ? Number(config.days) : 14;
    const clampedDays = Number.isFinite(rawDays) && rawDays >= 1 ? Math.floor(rawDays) : 14;
    this._days = Math.min(60, clampedDays);
    this._calendars = config.calendars.map((c) => ({
      entity: String((c && c.entity) || "").trim(),
      name: String((c && c.name) || (c && c.entity) || "").trim(),
      color: safeColor(c && c.color),
    }));

    this._loadStarted = false;
    this._loading = false;
    this._hasLoaded = false;
    this._allFailed = false;
    this._loadedDateKey = null;
    this._calData = this._calendars.map(() => []);
    this._hidden = new Set();
    this._expanded = new Set();
    this._dataVersion++;
    this._lastSig = null;

    if (this._hass) {
      this._load();
      this._syncTimer();
    } else if (this._domReady) {
      this._requestRender(true);
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) {
      this._initShadow();
    }
    if (!this._config) return;

    const todayKey = dateKeyOf(new Date(Date.now()));
    if (!this._loadStarted || (this._loadedDateKey && this._loadedDateKey !== todayKey)) {
      this._load();
    } else {
      this._requestRender(false);
    }
    this._syncTimer();
  }

  connectedCallback() {
    if (!this.shadowRoot) {
      this._initShadow();
    }
    this._syncTimer();
    if (this._hass && this._config) {
      const todayKey = dateKeyOf(new Date(Date.now()));
      if (!this._loadStarted || (this._loadedDateKey && this._loadedDateKey !== todayKey)) {
        this._load();
      } else {
        this._requestRender(false);
      }
    }
  }

  disconnectedCallback() {
    this._clearTimer();
  }

  _syncTimer() {
    if (this.isConnected && this._config) {
      if (!this._refreshTimer) {
        this._refreshTimer = setInterval(() => {
          if (this._hass && this._config) {
            this._load();
          }
        }, REFRESH_MS);
      }
    } else {
      this._clearTimer();
    }
  }

  _clearTimer() {
    if (this._refreshTimer) {
      clearInterval(this._refreshTimer);
      this._refreshTimer = null;
    }
  }

  async _load() {
    const hass = this._hass;
    if (!hass || !this._config) return;

    const seq = ++this._loadSeq;
    const now = new Date(Date.now());
    const todayKey = dateKeyOf(now);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + this._days, 0, 0, 0, 0);
    const startISO = start.toISOString();
    const endISO = end.toISOString();

    this._loadStarted = true;
    this._loadedDateKey = todayKey;
    if (!this._hasLoaded) {
      this._loading = true;
      this._requestRender(false);
    }

    const calendars = this._calendars;
    const results = await Promise.all(
      calendars.map(async (cal) => {
        if (!cal.entity || typeof hass.callApi !== "function") {
          return { ok: false, events: [] };
        }
        const path =
          "calendars/" +
          cal.entity +
          "?start=" +
          encodeURIComponent(startISO) +
          "&end=" +
          encodeURIComponent(endISO);
        try {
          const res = await hass.callApi("GET", path);
          return { ok: true, events: Array.isArray(res) ? res : [] };
        } catch (e) {
          return { ok: false, events: [] };
        }
      })
    );

    if (seq !== this._loadSeq) return;

    const okCount = results.filter((r) => r.ok).length;
    this._loading = false;
    this._hasLoaded = true;
    this._allFailed = okCount === 0;
    this._calData = results.map((r) => (r.ok ? r.events : []));
    this._dataVersion++;
    this._requestRender(false);
  }

  _initShadow() {
    if (this.shadowRoot) return;
    const sr = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    this._wrapEl = document.createElement("div");
    this._wrapEl.className = "wrap";
    sr.appendChild(style);
    sr.appendChild(this._wrapEl);

    sr.addEventListener("click", (e) => this._onClick(e));
    sr.addEventListener("keydown", (e) => this._onKeyDown(e));

    this._domReady = true;
  }

  _onClick(e) {
    const jump = e.target && e.target.closest ? e.target.closest("[data-jump]") : null;
    if (jump) {
      this._jumpTo(jump.dataset.jump);
      return;
    }
    const chip = e.target && e.target.closest ? e.target.closest("[data-cal]") : null;
    if (chip) {
      this._toggleCalendar(Number(chip.dataset.cal));
      return;
    }
    const row = e.target && e.target.closest ? e.target.closest("[data-row]") : null;
    if (row) {
      this._toggleRow(row.dataset.row);
    }
  }

  _onKeyDown(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const jump = e.target && e.target.closest ? e.target.closest("[data-jump]") : null;
    if (jump) {
      e.preventDefault();
      this._jumpTo(jump.dataset.jump);
      return;
    }
    const chip = e.target && e.target.closest ? e.target.closest("[data-cal]") : null;
    if (chip) {
      e.preventDefault();
      this._toggleCalendar(Number(chip.dataset.cal));
      return;
    }
    const row = e.target && e.target.closest ? e.target.closest("[data-row]") : null;
    if (row) {
      e.preventDefault();
      this._toggleRow(row.dataset.row);
    }
  }

  _toggleCalendar(idx) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= this._calendars.length) return;
    if (this._hidden.has(idx)) this._hidden.delete(idx);
    else this._hidden.add(idx);
    this._requestRender(false);
  }

  _toggleRow(key) {
    if (!key) return;
    if (this._expanded.has(key)) this._expanded.delete(key);
    else this._expanded.add(key);
    this._requestRender(false);
  }

  _computeSig() {
    const now = new Date(Date.now());
    const hiddenStr = [...this._hidden].sort((a, b) => a - b).join(",");
    const expandedStr = [...this._expanded].sort().join("\x1e");
    return [
      `D:${dateKeyOf(now)}`,
      `V:${this._dataVersion}`,
      `L:${this._loading && !this._hasLoaded ? 1 : 0}`,
      `F:${this._allFailed ? 1 : 0}`,
      `H:${hiddenStr}`,
      `E:${expandedStr}`,
    ].join("\x1f");
  }

  _requestRender(force) {
    if (!this._config || !this._domReady) return;
    const sig = this._computeSig();
    if (!force && sig === this._lastSig) return;
    this._lastSig = sig;
    this._render();
  }

  _buildModel(now) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const nowMs = now.getTime();
    const days = this._days;
    const calCounts = this._calendars.map(() => 0);
    const dayBuckets = Array.from({ length: days }, () => ({ allDay: [], timed: [] }));
    const long = [];

    for (let ci = 0; ci < this._calendars.length; ci++) {
      const cal = this._calendars[ci];
      const events = this._calData[ci] || [];
      const isHidden = this._hidden.has(ci);

      for (let ei = 0; ei < events.length; ei++) {
        const ev = events[ei];
        if (!ev || typeof ev !== "object" || !ev.start) continue;

        const isAllDay = Boolean(ev.start.date && !ev.start.dateTime);
        const loc = String(ev.location ?? "").trim();
        const desc = cleanDescription(ev.description);

        if (isAllDay) {
          const startDate = parseLocalDateOnly(ev.start.date);
          if (!startDate) continue;
          const endDate = ev.end && ev.end.date ? parseLocalDateOnly(ev.end.date) : null;
          const startIdx = dayDiff(today, startDate);
          let endIdx = endDate ? dayDiff(today, endDate) : startIdx + 1;
          if (endIdx <= startIdx) endIdx = startIdx + 1;

          const from = Math.max(0, startIdx);
          const to = Math.min(days, endIdx);
          if (from >= to) continue;

          calCounts[ci]++;
          if (isHidden) continue;

          const parsed = parseSummary(ev.summary, true, null);
          if (!parsed.isDue && endIdx - startIdx >= LONG_EVENT_DAYS) {
            const last = new Date(today.getFullYear(), today.getMonth(), today.getDate() + endIdx - 1);
            long.push({
              key: `${ci}:long:${ei}`,
              color: cal.color,
              when: startIdx > 0 ? `From ${shortDate(startDate)}` : `Thru ${shortDate(last)}`,
              title: parsed.title,
              tag: parsed.tag || (startIdx > 0 ? `Thru ${shortDate(last)}` : ""),
              past: false,
              loc,
              desc,
              startIdx,
              endIdx,
            });
            continue;
          }
          const when = parsed.isDue ? "Due" : "All Day";
          for (let d = from; d < to; d++) {
            dayBuckets[d].allDay.push({
              key: `${ci}:${d}:${ei}`,
              color: cal.color,
              when,
              title: parsed.title,
              tag: parsed.tag,
              past: false,
              loc,
              desc,
            });
          }
        } else if (ev.start.dateTime) {
          const startDt = new Date(ev.start.dateTime);
          if (isNaN(startDt.getTime())) continue;
          const endDt = ev.end && ev.end.dateTime ? new Date(ev.end.dateTime) : null;
          const validEndDt = endDt && !isNaN(endDt.getTime()) ? endDt : null;

          const startDay = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate());
          const dayIdx = dayDiff(today, startDay);
          if (dayIdx < 0 || dayIdx >= days) continue;

          calCounts[ci]++;
          if (isHidden) continue;

          const parsed = parseSummary(ev.summary, false, validEndDt);
          const endMs = validEndDt ? validEndDt.getTime() : startDt.getTime();
          const past = dayIdx === 0 && endMs <= nowMs;

          dayBuckets[dayIdx].timed.push({
            key: `${ci}:${dayIdx}:${ei}`,
            color: cal.color,
            when: formatTime(startDt),
            title: parsed.title,
            tag: parsed.tag,
            startMs: startDt.getTime(),
            past,
            loc,
            desc,
          });
        }
      }
    }

    for (const b of dayBuckets) {
      b.allDay.sort((a, z) =>
        a.title.localeCompare(z.title, undefined, { sensitivity: "base" }) ||
        a.title.localeCompare(z.title)
      );
      b.timed.sort((a, z) =>
        a.startMs !== z.startMs
          ? a.startMs - z.startMs
          : a.title.localeCompare(z.title, undefined, { sensitivity: "base" })
      );
    }

    // The same event on two calendars (a payday on House and Personal) is one row.
    for (const b of dayBuckets) {
      for (const k of ["allDay", "timed"]) {
        const seen = new Map();
        b[k] = b[k].filter((ev) => {
          const id = `${ev.when}|${ev.title.trim().toLowerCase()}`;
          const first = seen.get(id);
          if (!first) { seen.set(id, ev); return true; }
          if (!first.loc) first.loc = ev.loc;
          if (!first.desc) first.desc = ev.desc;
          if (!first.tag) first.tag = ev.tag;
          return false;
        });
      }
    }

    long.sort((a, z) => a.startIdx - z.startIdx || a.endIdx - z.endIdx || a.title.localeCompare(z.title));
    return { today, calCounts, dayBuckets, ongoing: mergeOngoing(long) };
  }

  // Two weeks at a glance; tapping a day with something on it scrolls to that day's card.
  _renderStrip(today, dayBuckets) {
    if (!this._hasLoaded || this._allFailed) return "";
    const cells = [];
    for (let d = 0; d < Math.min(14, dayBuckets.length); d++) {
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
      const rows = [...dayBuckets[d].allDay, ...dayBuckets[d].timed];
      const dots = rows.slice(0, 3).map((ev) => `<i style="background:${ev.color}"></i>`).join("");
      const label = `${DAYS_FULL[dt.getDay()]}, ${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}, ${rows.length} ${rows.length === 1 ? "Event" : "Events"}`;
      const act = rows.length ? ` data-jump="${d}" role="button" tabindex="0"` : "";
      cells.push(`<div class="sd${d === 0 ? " now" : ""}${rows.length ? " has" : ""}"${act} aria-label="${esc(label)}"><span>${DAYS_FULL[dt.getDay()].slice(0, 3)}</span><b class="num">${dt.getDate()}</b><em>${dots}</em></div>`);
    }
    return `<div class="strip">${cells.join("")}</div>`;
  }

  _jumpTo(d) {
    const el = this.shadowRoot.querySelector(`[data-day-idx="${Number(d)}"]`);
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  _renderRow(ev) {
    const hasDetail = Boolean(ev.loc || ev.desc);
    const isExpanded = hasDetail && this._expanded.has(ev.key);
    const attrs = hasDetail
      ? ` data-row="${esc(ev.key)}" role="button" tabindex="0" aria-expanded="${isExpanded ? "true" : "false"}"`
      : "";
    const tagHtml = ev.tag ? `<span class="tag num">${esc(ev.tag)}</span>` : "";

    let detailHtml = "";
    if (isExpanded) {
      const locHtml = ev.loc ? `<div class="loc">${esc(ev.loc)}</div>` : "";
      const descHtml = ev.desc ? `<div class="desc">${esc(ev.desc)}</div>` : "";
      detailHtml = `<div class="detail">${locHtml}${descHtml}</div>`;
    }

    return (
      `<div class="ev${ev.past ? " past" : ""}${hasDetail ? " tap" : ""}${isExpanded ? " open" : ""}"${attrs}>` +
      `<div class="li">` +
      `<span class="bar" style="background:${ev.color}"></span>` +
      `<span class="when num">${esc(ev.when)}</span>` +
      `<span class="what">${esc(ev.title)}</span>` +
      tagHtml +
      `</div>` +
      detailHtml +
      `</div>`
    );
  }

  _render() {
    if (!this._wrapEl || !this._config) return;
    const now = new Date(Date.now());
    const bigDate = `${DAYS_FULL[now.getDay()]}, ${MONTHS_SHORT[now.getMonth()]} ${now.getDate()}`;
    const { today, calCounts, dayBuckets, ongoing } = this._buildModel(now);

    const chipsHtml = this._calendars
      .map((cal, idx) => {
        const hidden = this._hidden.has(idx);
        return (
          `<span class="chip${hidden ? " off" : ""}" data-cal="${idx}" role="button" tabindex="0" aria-pressed="${hidden ? "false" : "true"}">` +
          `<span class="dot" style="--c:${cal.color}"></span>` +
          `<b>${esc(cal.name)}</b>` +
          `<span class="num">${calCounts[idx]}</span>` +
          `</span>`
        );
      })
      .join("");

    const heroHtml =
      `<section class="card hero">` +
      `<div class="eyebrow">${esc(this._title)}</div>` +
      `<div class="big">${esc(bigDate)}</div>` +
      `<div class="meta">${chipsHtml}</div>` +
      this._renderStrip(today, dayBuckets) +
      `</section>`;

    let bodyHtml = "";
    if (this._loading && !this._hasLoaded) {
      bodyHtml =
        `<section class="card state">` +
        `<div class="li muted"><span class="what">Loading\u2026</span></div>` +
        `</section>`;
    } else if (this._allFailed) {
      bodyHtml =
        `<section class="card state">` +
        `<div class="li muted"><span class="what">Couldn't Load The Calendar</span></div>` +
        `</section>`;
    } else {
      const cards = [];
      if (ongoing.length) {
        cards.push(
          `<section class="card ongoing">` +
          `<h2>Ongoing</h2>` +
          `<div class="rows">${ongoing.map((ev) => this._renderRow(ev)).join("")}</div>` +
          `</section>`
        );
      }
      for (let d = 0; d < this._days; d++) {
        const bucket = dayBuckets[d];
        const rows = [...bucket.allDay, ...bucket.timed];
        if (d > 0 && rows.length === 0) continue;

        const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
        const heading = d === 0 ? "Today" : d === 1 ? "Tomorrow" : DAYS_FULL[dt.getDay()];
        const more = `${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}`;
        const contentHtml = rows.length
          ? rows.map((ev) => this._renderRow(ev)).join("")
          : `<div class="li muted"><span class="what">Nothing Scheduled</span></div>`;

        cards.push(
          `<section class="card day" data-day-idx="${d}">` +
          `<h2>${esc(heading)}<span class="more">${esc(more)}</span></h2>` +
          `<div class="rows">${contentHtml}</div>` +
          `</section>`
        );
      }
      bodyHtml = `<div class="days">${cards.join("")}</div>`;
    }

    this._wrapEl.innerHTML = heroHtml + bodyHtml;
  }
}

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
  background: #0e1113;
  min-height: 100%;
  --bg: #0e1113;
  --surface: #161a1e;
  --line: #232a30;
  --text: #e9edf0;
  --muted: #8995a0;
  --good: #62bb7e;
  --warn: #e9a94b;
  --bad: #e86a62;
  --on: #f0c15a;
  --info: #6aa9e8;
  --font: 'Manrope', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color-scheme: dark;
  color: var(--text);
  font-family: var(--font);
  -webkit-font-smoothing: antialiased;
}
*, *::before, *::after { box-sizing: border-box; }
.wrap {
  max-width: 1040px;
  margin: 0 auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.num { font-variant-numeric: tabular-nums; }
.card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
h2 {
  margin: 0;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: .1em;
  text-transform: uppercase;
  color: var(--muted);
  display: flex;
  align-items: center;
  gap: 8px;
}
h2 .more {
  margin-left: auto;
  font-size: 12px;
  letter-spacing: 0;
  text-transform: none;
  font-weight: 700;
  color: var(--muted);
}
/* hero */
.hero {
  padding: 22px;
  border-radius: 24px;
  background: radial-gradient(120% 140% at 0% 0%, #1b2228 0%, var(--surface) 55%);
  gap: 14px;
}
.eyebrow {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .1em;
  text-transform: uppercase;
  color: var(--muted);
}
.big {
  font-size: clamp(30px, 7vw, 44px);
  line-height: 1.02;
  font-weight: 800;
  letter-spacing: -.03em;
}
.meta { display: flex; gap: 8px; flex-wrap: wrap; }
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  padding: 5px 11px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #12161a;
  max-width: 100%;
  min-width: 0;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  transition: opacity .15s ease;
}
.chip b { color: var(--text); font-weight: 700; }
.chip.off { opacity: .4; }
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c, var(--info));
  flex: none;
}
/* two-week strip */
.strip { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.sd { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 7px 0 6px; border-radius: 12px; border: 1px solid transparent; color: var(--muted); }
.sd span { font-size: 11px; font-weight: 700; }
.sd b { font-size: 16px; font-weight: 700; }
.sd em { display: flex; gap: 3px; height: 6px; }
.sd i { width: 6px; height: 6px; border-radius: 50%; }
.sd.has { background: #12161a; border-color: var(--line); cursor: pointer; }
.sd.has b, .sd.now b { color: var(--text); }
.sd.now { border-color: var(--info); }
@media (min-width: 720px) { .strip { grid-template-columns: repeat(14, minmax(0, 1fr)); } }
/* days grid */
.days {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
  align-items: start;
}
@media (min-width: 720px) {
  .days {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.ongoing { grid-column: 1 / -1; }
/* rows */
.rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ev {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.ev.past { opacity: .5; }
.ev.tap {
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
}
.li {
  display: flex;
  gap: 10px;
  align-items: stretch;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  padding: 2px 0;
  min-width: 0;
}
.li .bar {
  width: 4px;
  flex: none;
  border-radius: 2px;
  align-self: stretch;
  min-height: 18px;
}
.li .when {
  width: 72px;
  flex: none;
  font-size: 12px;
  line-height: 1.55;
  color: var(--muted);
  font-weight: 700;
  white-space: nowrap;
}
.li .what {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow-wrap: anywhere;
}
.li.muted .what { color: var(--muted); }
.li .tag {
  margin-left: auto;
  flex: 0 0 auto;
  max-width: 40%;
  text-align: right;
  font-size: 12px;
  line-height: 1.55;
  color: var(--muted);
  font-weight: 700;
  white-space: nowrap;
}
.detail {
  padding: 4px 0 2px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--muted);
  min-width: 0;
}
.detail .loc {
  font-weight: 700;
  overflow-wrap: anywhere;
}
.detail .desc {
  font-weight: 500;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
[data-cal]:focus-visible,
[data-row]:focus-visible {
  outline: 2px solid var(--info);
  outline-offset: 2px;
  border-radius: 8px;
}
`;

if (!customElements.get("agenda-card")) customElements.define("agenda-card", AgendaCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "agenda-card",
  name: "Agenda",
  description: "Upcoming events list across Home Assistant calendars",
});
})();
