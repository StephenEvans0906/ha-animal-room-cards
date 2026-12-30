// Home card for Home Assistant: config-driven Home page dashboard.
// Self-contained custom card; all entities and templates come from config.
(() => {
const DAYS_FULL = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_INIT = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DAY_MS = 86400000;
const HOLD_MS = 500;
const MOVE_TOLERANCE_PX = 10;
const CAM_REFRESH_MS = 10000;
const CHART_REFRESH_MS = 10 * 60 * 1000;

const DOT_COLORS = {
  green: "var(--good)",
  amber: "var(--warn)",
  red: "var(--bad)",
  blue: "var(--info)",
  grey: "#56616b",
  gray: "#56616b",
};

const BAR_COLORS = {
  green: "var(--good)",
  amber: "var(--warn)",
  red: "var(--bad)",
};

const TILE_TONES = new Set(["green", "amber", "red", "gray"]);

const CHART_COLORS = {
  green: "var(--good)",
  amber: "var(--warn)",
  red: "var(--bad)",
  blue: "var(--info)",
  purple: "var(--purple)",
  gray: "var(--muted)",
};

const CHART_COLOR_CYCLE = ["blue", "green", "amber", "red"];

const WEATHER_ICONS = {
  "clear-night": "mdi:weather-night",
  cloudy: "mdi:weather-cloudy",
  exceptional: "mdi:alert-circle-outline",
  fog: "mdi:weather-fog",
  hail: "mdi:weather-hail",
  lightning: "mdi:weather-lightning",
  "lightning-rainy": "mdi:weather-lightning-rainy",
  partlycloudy: "mdi:weather-partly-cloudy",
  pouring: "mdi:weather-pouring",
  rainy: "mdi:weather-rainy",
  snowy: "mdi:weather-snowy",
  "snowy-rainy": "mdi:weather-snowy-rainy",
  sunny: "mdi:weather-sunny",
  windy: "mdi:weather-windy",
  "windy-variant": "mdi:weather-windy-variant",
};

const KNOWN_SECTIONS = new Set([
  "stats",
  "vehicle",
  "tiles", "truck", "agenda", "packages", "cameras", "weather", "animals", "rows", "chips", "chart", "daybars", "photos", "card", "todo",
]);

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const escCssUrl = (url) => esc(String(url ?? "").replace(/["'()\\\r\n]/g, ""));

const WEATHER_WORDS = { partlycloudy: "partly cloudy", "clear-night": "clear", "lightning-rainy": "thunderstorms", "snowy-rainy": "sleet", "windy-variant": "windy", exceptional: "severe" };
const titleCaseState = (raw) =>
  String(WEATHER_WORDS[String(raw ?? "")] || (raw ?? ""))
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const cleanAttentionLine = (line) =>
  String(line ?? "")
    .replace(/\*\*/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();

const parseLocalDate = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) return dt;
    return null;
  }
  const sp = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (sp) {
    const y = Number(sp[1]);
    const mo = Number(sp[2]);
    const d = Number(sp[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) return dt;
    return null;
  }
  const dt = new Date(s);
  if (isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
};

const dayDiff = (fromDate, toDate) => {
  const a = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const b = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((b - a) / DAY_MS);
};

const parsePkgDesc = (desc) => {
  let live = false;
  let carrier = "";
  if (typeof desc === "string") {
    for (const raw of desc.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (/^live:/i.test(line)) live = true;
      const cm = /^carrier:\s*(.*)$/i.exec(line);
      if (cm) carrier = cm[1].trim();
    }
  }
  return { live, carrier };
};

const isActionable = (tap) =>
  Boolean(tap && typeof tap === "object" && tap.action && tap.action !== "none");

const withFallbackEntity = (tap, entity) => {
  if (!isActionable(tap)) return null;
  if (entity && !tap.entity) return { ...tap, entity };
  return tap;
};

const fmtChartTime = (ms, hours) => {
  const d = new Date(ms);
  const h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  const timeStr = `${h12} ${ampm}`;
  return hours > 24 ? `${DAYS_SHORT[d.getDay()]} ${timeStr}` : timeStr;
};

const fmtChartVal = (val, unit) => {
  if (!Number.isFinite(val)) return "—";
  const fixed = val.toFixed(1);
  let numStr = fixed.endsWith(".0") ? fixed.slice(0, -2) : fixed;
  if (numStr === "-0") numStr = "0";
  return unit ? `${numStr}${/^[%°]/.test(unit) ? "" : " "}${unit}` : numStr;
};

const parseChartSeries = (arr, t0, t1) => {
  if (!Array.isArray(arr) || !arr.length) return [];
  const raw = [];
  for (let i = 0; i < arr.length; i++) {
    const p = arr[i];
    if (!p || typeof p !== "object") continue;
    const rawTs = p.lu !== undefined && p.lu !== null ? p.lu : p.lc;
    if (rawTs === undefined || rawTs === null || rawTs === "") continue;
    const tsSec = Number(rawTs);
    if (!Number.isFinite(tsSec) || tsSec <= 0) continue;
    const rawVal = p.s !== undefined ? p.s : p.state;
    if (rawVal === null || rawVal === undefined || typeof rawVal === "boolean") continue;
    const strVal = String(rawVal).trim();
    if (!strVal) continue;
    const val = Number(strVal);
    if (!Number.isFinite(val)) continue;
    raw.push([tsSec * 1000, val]);
  }
  if (!raw.length) return [];
  if (raw.length > 1) {
    let sorted = true;
    for (let i = 1; i < raw.length; i++) {
      if (raw[i][0] < raw[i - 1][0]) { sorted = false; break; }
    }
    if (!sorted) raw.sort((a, b) => a[0] - b[0]);
  }
  const pts = [];
  let before = null;
  for (let i = 0; i < raw.length; i++) {
    const pt = raw[i];
    if (pt[0] < t0) before = pt;
    else if (pt[0] <= t1) pts.push(pt);
  }
  if (before && (!pts.length || pts[0][0] > t0)) {
    pts.unshift([t0, before[1]]);
  }
  return pts;
};

// minMs: a stay shorter than this is passing by and does not count
const dayHours = (list, states, startMs, nowMs, minMs = 0) => {
  if (!Number.isFinite(startMs) || !Number.isFinite(nowMs) || nowMs < startMs) return [];
  const startDt = new Date(startMs);
  const startDay = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate());
  const endDt = new Date(nowMs);
  const endDay = new Date(endDt.getFullYear(), endDt.getMonth(), endDt.getDate());
  const days = dayDiff(startDay, endDay) + 1;
  if (days <= 0) return [];

  const totals = new Array(days).fill(0);
  const stateSet = new Set(Array.isArray(states) ? states.filter((s) => typeof s === "string") : []);
  if (!Array.isArray(list) || !list.length || !stateSet.size) return totals;

  const raw = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p || typeof p !== "object") continue;
    const rawTs = p.lu !== undefined && p.lu !== null ? p.lu : p.lc;
    if (rawTs === undefined || rawTs === null || rawTs === "") continue;
    const tsSec = Number(rawTs);
    if (!Number.isFinite(tsSec)) continue;
    const rawState = p.s !== undefined ? p.s : p.state;
    if (rawState === null || rawState === undefined) continue;
    raw.push([tsSec * 1000, String(rawState)]);
  }
  if (!raw.length) return totals;

  if (raw.length > 1) {
    let sorted = true;
    for (let i = 1; i < raw.length; i++) {
      if (raw[i][0] < raw[i - 1][0]) { sorted = false; break; }
    }
    if (!sorted) raw.sort((a, b) => a[0] - b[0]);
  }

  const bounds = new Array(days + 1);
  const y0 = startDay.getFullYear();
  const m0 = startDay.getMonth();
  const d0 = startDay.getDate();
  for (let i = 0; i <= days; i++) {
    bounds[i] = new Date(y0, m0, d0 + i, 0, 0, 0, 0).getTime();
  }

  for (let i = 0; i < raw.length; i++) {
    const state = raw[i][1];
    if (!stateSet.has(state)) continue;
    const from = raw[i][0];
    // The same state reported again is still the same stay
    while (i + 1 < raw.length && raw[i + 1][1] === state) i++;
    const segStart = Math.max(startMs, from);
    const nextTs = i + 1 < raw.length ? raw[i + 1][0] : nowMs;
    if (Math.min(nowMs, nextTs) - from < minMs) continue;
    const segEnd = Math.min(nowMs, nextTs);
    if (segEnd <= segStart) continue;
    for (let d = 0; d < days; d++) {
      if (bounds[d + 1] <= segStart) continue;
      if (bounds[d] >= segEnd) break;
      const lo = Math.max(segStart, bounds[d]);
      const hi = Math.min(segEnd, bounds[d + 1]);
      if (hi > lo) totals[d] += (hi - lo) / 3600000;
    }
  }

  return totals;
};

const collectEntities = (config) => {
  const set = new Set();
  const add = (e) => {
    if (typeof e === "string" && e.trim()) set.add(e.trim());
  };
  const hero = config && typeof config.hero === "object" ? config.hero : null;
  if (hero) {
    add(hero.weather);
    for (const p of hero.people || []) if (p) add(p.entity);
  }
  for (const sec of (config && config.sections) || []) {
    if (!sec || typeof sec !== "object") continue;
    if (sec.type === "tiles") {
      for (const it of sec.items || []) if (it) add(it.entity);
    } else if (sec.type === "packages" || sec.type === "todo") {
      add(sec.entity);
    } else if (sec.type === "cameras" || sec.type === "photos") {
      for (const it of sec.items || []) if (it) add(it.entity);
    } else if (sec.type === "weather") {
      add(sec.entity);
    }
  }
  return [...set];
};

// The typical (time-weighted median) reading in each of 56 slots: a reading that lasts seconds can't draw a spike.
const smoothPts = (pts, t0, t1) => {
  if (!pts || pts.length < 2 || !(t1 > t0)) return pts || [];
  const step = (t1 - t0) / 56;
  const out = [];
  for (let i = 0; i < 56; i++) {
    const a = t0 + i * step;
    const b = a + step;
    const segs = [];
    for (let k = 0; k < pts.length; k++) {
      const s = Math.max(a, pts[k][0]);
      const e = Math.min(b, k + 1 < pts.length ? pts[k + 1][0] : t1);
      if (e > s) segs.push([pts[k][1], e - s]);
    }
    if (!segs.length) continue;
    segs.sort((x, y) => x[0] - y[0]);
    let left = segs.reduce((n, s) => n + s[1], 0) / 2;
    let v = segs[segs.length - 1][0];
    for (const s of segs) { left -= s[1]; if (left <= 0) { v = s[0]; break; } }
    out.push([(a + b) / 2, v]);
  }
  return out.length ? out : pts;
};

// Optional look `theme: terrarium`: a planted scene on top. Its plant grows a leaf for every finished to-do and
// blooms when the list is done. Tap the animals: isopods roll into a ball, frogs hop, the chameleon catches a fly and changes color.
const frond = (x0, y0, cx, cy, x1, y1, len, fill) => {
  let d = "";
  for (let i = 2; i <= 17; i++) {
    const t = i / 17, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const a = Math.atan2(2 * u * (cy - y0) + 2 * t * (y1 - cy), 2 * u * (cx - x0) + 2 * t * (x1 - cx));
    const L = len * Math.pow(Math.sin(Math.PI * (0.16 + 0.8 * t)), 0.8);
    for (const side of [-1, 1]) {
      const b = a + side * 1.05, n = b + Math.PI / 2, w = L * 0.17;
      const ex = x + Math.cos(b) * L, ey = y + Math.sin(b) * L, mx = x + Math.cos(b) * L * 0.45, my = y + Math.sin(b) * L * 0.45;
      d += `M${x.toFixed(1)} ${y.toFixed(1)}Q${(mx + Math.cos(n) * w).toFixed(1)} ${(my + Math.sin(n) * w).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}Q${(mx - Math.cos(n) * w).toFixed(1)} ${(my - Math.sin(n) * w).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }
  return `<path d="${d}" fill="${fill}"/><path d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="${fill}" stroke-width="1.6"/>`;
};
const MONSTERA = "M0 0C-14 -20 -46 -16 -50 -44L-26 -44L-53 -56C-54 -70 -48 -82 -40 -90L-19 -66L-31 -98C-20 -110 -8 -114 0 -124C8 -114 20 -110 31 -98L19 -66L40 -90C48 -82 54 -70 53 -56L26 -44L50 -44C46 -16 14 -20 0 0Z";
const monstera = (x, y, rot, k, fill, rib, cls = "") =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><g class="${cls}"><path d="${MONSTERA}" fill="${fill}"/><path d="M0 0V-112M0 -30L-34 -34M0 -30L34 -34M0 -56L-36 -70M0 -56L36 -70M0 -80L-20 -94M0 -80L20 -94" stroke="${rib}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></g>`;
const isopod = (cls, y, k, body, seam, spots, blush) =>
  `<g class="iso ${cls}" data-pet="curled"><g transform="translate(0 ${y}) scale(${k})"><rect x="-22" y="-26" width="44" height="36" fill="transparent"/>` +
  `<g class="walk"><path class="legs" d="M-9 -1L-11 4M-5 -1L-6 4M-1 -1L-1 4M3 -1L4 4M7 -1L9 4" stroke="${seam}" stroke-width="1.3" stroke-linecap="round"/>` +
  `<path d="M13 -4Q18 -9 21 -6M13 -3Q19 -4 21 -1M-14 -1L-18 1" stroke="${seam}" stroke-width="1.1" fill="none" stroke-linecap="round"/>` +
  `<path d="M-15 0C-15 -13 -6 -13 0 -13S15 -11 15 -1Q15 0 13 0Z" fill="${body}"/>${blush ? `<path d="M-15 0C-15 -4 -14 -7 -12 -9C-10 -4 8 -3 12 -9C15 -6 15 -3 15 -1Q15 0 13 0Z" fill="${blush}" opacity=".8"/><path d="M-9 -11C-4 -13.6 5 -13.6 9 -11C4 -10 -4 -10 -9 -11Z" fill="${blush}" opacity=".45"/>` : ""}${spots ? `<g fill="${spots}"><circle cx="-6" cy="-7" r="2"/><circle cx="1" cy="-10" r="1.7"/><circle cx="6" cy="-5" r="2.1"/><circle cx="-1" cy="-4" r="1.3"/></g>` : ""}` +
  `<path d="M-10 0Q-11 -7 -8 -11.5M-5.5 0Q-6.5 -8 -3.5 -12.7M-1 0Q-2 -8 1 -13M3.5 0Q3 -8 5.5 -12.3M8 0Q8 -6 9.5 -10" stroke="${seam}" stroke-width="1" fill="none"/><circle cx="12" cy="-4.5" r="1.1" fill="#14110d"/></g>` +
  `<g class="ball"><circle cy="-8" r="9" fill="${body}"/>${blush ? `<circle cy="-8" r="7.4" fill="none" stroke="${blush}" stroke-width="3.2" opacity=".7"/>` : ""}${spots ? `<g fill="${spots}"><circle cx="-3" cy="-11" r="2"/><circle cx="4" cy="-7" r="2"/></g>` : ""}<path d="M0 -8L-9 -8M0 -8L-6 -15M0 -8L1 -17M0 -8L7 -14M0 -8L9 -7M0 -8L5 0" stroke="${seam}" stroke-width="1"/><circle cy="-8" r="2.2" fill="${seam}"/></g></g></g>`;
const frog = (x, y, k, skin, belly, eye, pupil, feet, side, spots) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><g class="frog" data-pet="hop"><rect x="-24" y="-30" width="48" height="36" fill="transparent"/>` +
  `<ellipse cx="-14" cy="-5" rx="7" ry="5.5" fill="${side}"/><ellipse cx="14" cy="-5" rx="7" ry="5.5" fill="${side}"/><path d="M-20 -4Q-17 -13 -9 -10L-8 0H-17ZM20 -4Q17 -13 9 -10L8 0H17Z" fill="${skin}"/>` +
  `<ellipse cy="-7" rx="12" ry="9" fill="${skin}"/><ellipse cy="-4" rx="8" ry="6" fill="${belly}"/><path d="M-15 -14C-15 -22 15 -22 15 -14C15 -7 -15 -7 -15 -14Z" fill="${skin}"/>` +
  `${spots ? `<g fill="${spots}"><circle cx="-5" cy="-17" r="1.8"/><circle cx="3" cy="-18" r="1.5"/><circle cx="7" cy="-14" r="1.7"/><circle cx="-16" cy="-6" r="1.8"/><circle cx="16" cy="-6" r="1.7"/></g>` : ""}` +
  `<path d="M-6 -5L-9 1M6 -5L9 1" stroke="${skin}" stroke-width="3.6" stroke-linecap="round"/><path d="M-9 0L-13 2M-9 0L-9 3M-9 0L-5.5 2M9 0L13 2M9 0L9 3M9 0L5.5 2M-17 0L-21 2M17 0L21 2" stroke="${feet}" stroke-width="2" stroke-linecap="round"/>` +
  `<g class="eyes"><circle cx="-9" cy="-20" r="5.4" fill="${skin}"/><circle cx="9" cy="-20" r="5.4" fill="${skin}"/><circle cx="-9.5" cy="-20" r="4.3" fill="${eye}"/><circle cx="9.5" cy="-20" r="4.3" fill="${eye}"/><ellipse cx="-9.5" cy="-20" rx="1.3" ry="3.2" fill="${pupil}"/><ellipse cx="9.5" cy="-20" rx="1.3" ry="3.2" fill="${pupil}"/></g>` +
  `<path d="M-9 -12Q0 -7.5 9 -12" stroke="#17301f" stroke-width="1.1" fill="none" stroke-linecap="round"/><g data-h="${spots ? "frog2" : "frog"}" transform="translate(1 -25.5) rotate(4) scale(.6)"></g></g></g>`;
// Holiday parts go in the data-h slots (cards/scene-holidays.js, cards/holiday-art.js).
const CHAMELEON =
  `<path d="M-10 128Q70 126 120 116T206 104" stroke="#5b3f28" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M204 104Q212 92 222 96Q218 108 204 104Z" fill="#4e9c58"/>` +
  `<g transform="translate(128 112) rotate(-8)"><g class="cham" data-pet="zap"><rect x="-50" y="-42" width="96" height="58" fill="transparent"/>` +
  `<g class="tongue"><path d="M40 -15H101" stroke="#f08a93" stroke-width="2.4" stroke-linecap="round"/><circle cx="102" cy="-15" r="3.6" fill="#f08a93"/></g>` +
  `<path d="M-20 -10C-40 -11 -48 4 -39 12C-31 18 -22 11 -26 5C-29 1 -35 4 -33 8" stroke="#79bf3a" stroke-width="5" fill="none" stroke-linecap="round"/>` +
  `<path d="M-13 -8L-18 -1L-13 3M-7 -6L-6 3M11 -8L8 -1L13 3M16 -9L20 2" stroke="#68a932" stroke-width="4.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M-25 -8C-26 -24 -8 -33 9 -27C14 -38 27 -38 32 -28L42 -17C42 -11 32 -8 21 -10C12 -3 -12 -1 -25 -8Z" fill="#8ed043"/><path d="M-22 -18L-20 -23L-16 -22L-13 -27L-9 -26L-5 -30L-1 -28L4 -30L7 -27" stroke="#5e9a2d" stroke-width="2" fill="none" stroke-linejoin="round"/>` +
  `<path d="M-15 -23Q-11 -13 -15 -6M-5 -28Q0 -15 -4 -4M5 -27Q10 -16 6 -6" stroke="#2fa7a0" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/><path d="M-20 -13Q0 -16 17 -13" stroke="#f4e27a" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".9"/>` +
  `<g fill="#e3cda0" stroke="#6b5233" stroke-width=".7" stroke-linejoin="round"><path d="M31 -30Q42 -32 53 -42Q46 -29 33 -26Z"/><path d="M35 -27Q48 -28 61 -36Q51 -23 37 -22.5Z"/><path d="M39 -20.5Q52 -20 65 -26Q54 -15.5 41 -16Z"/></g>` +
  `<path d="M42 -16Q32 -13 23 -15" stroke="#3f6d1f" stroke-width="1.2" fill="none"/><circle cx="26" cy="-23" r="6" fill="#b8e272"/><circle cx="26" cy="-23" r="3.6" fill="#8ed043"/><circle class="look" cx="27.5" cy="-23" r="1.9" fill="#14210f"/><g data-h="cham" transform="translate(18 -33) rotate(-6) scale(.62)"></g></g></g>` +
  `<g class="fly"><circle cx="228" cy="86" r="2.2" fill="#20271c"/><ellipse cx="226" cy="83" rx="2.8" ry="1.5" fill="#e9f3e2" opacity=".85"/><ellipse cx="230.5" cy="83" rx="2.8" ry="1.5" fill="#e9f3e2" opacity=".85"/></g>`;
// Drawn over the near hill and the holiday ground pieces, under the animals; same place as .plant.
const POT = `<g class="pot" transform="translate(40 4)"><ellipse cx="200" cy="186" rx="19" ry="3" fill="#1c2b17" opacity=".45"/><path d="M182 166H218L213 186H187Z" fill="#c8714a"/><rect x="179" y="162" width="42" height="7" rx="2" fill="#dd8759"/></g>`;
const TERRARIUM = () =>
  `<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d4736"/><stop offset=".62" stop-color="#5d8f61"/><stop offset="1" stop-color="#b9c77c"/></linearGradient><radialGradient id="sun" cx=".64" cy=".3" r=".55"><stop offset="0" stop-color="#f6eeb4" stop-opacity=".75"/><stop offset="1" stop-color="#f6eeb4" stop-opacity="0"/></radialGradient></defs>` +
  `<rect width="400" height="200" fill="url(#sky)"/><rect width="400" height="200" fill="url(#sun)"/><g data-h="back"></g>` +
  `<g opacity=".55">${frond(120, 180, 96, 90, 40, 62, 30, "#3c7650")}${frond(128, 180, 140, 84, 178, 48, 28, "#3c7650")}${frond(292, 180, 270, 100, 232, 78, 26, "#3c7650")}${frond(300, 180, 316, 88, 366, 60, 32, "#3c7650")}</g>` +
  `<path d="M0 168Q60 140 130 160T270 156T400 160V200H0Z" fill="#2f5a34"/>` +
  frond(338, 172, 330, 104, 288, 82, 26, "#2f7a45") + frond(344, 172, 360, 104, 398, 96, 28, "#37884d") + frond(341, 172, 346, 96, 344, 58, 24, "#3f9656") +
  `<g data-h="ferns"></g>` +
  `<g class="plant" transform="translate(40 4)"></g>` +
  `<path d="M0 178Q50 160 104 174T220 172T322 174T400 168V200H0Z" fill="#3f7a3a"/><g fill="#5c9a48"><ellipse cx="42" cy="176" rx="34" ry="9"/><ellipse cx="258" cy="178" rx="42" ry="9"/><ellipse cx="376" cy="176" rx="30" ry="9"/></g>` +
  `<g><path d="M268 178Q300 168 352 174Q360 182 352 189Q306 186 268 190Z" fill="#6f4c31"/><ellipse cx="268" cy="184" rx="5" ry="6.5" fill="#b98d5e"/><ellipse cx="268" cy="184" rx="2.6" ry="3.6" fill="#8c6440"/><path d="M284 180Q312 174 344 179M290 185Q316 181 340 184" stroke="#56391f" stroke-width="1.3" fill="none"/></g>` +
  `<g><path d="M66 180V166M78 181V172" stroke="#f3e6cd" stroke-width="4" stroke-linecap="round"/><path d="M55 167Q66 151 77 167Z" fill="#d9634c"/><path d="M71 173Q78 163 85 173Z" fill="#d9634c"/><g fill="#fbeee0"><circle cx="62" cy="163" r="1.6"/><circle cx="68" cy="159" r="1.7"/><circle cx="72" cy="164" r="1.2"/><circle cx="78" cy="169" r="1.2"/></g></g>` +
  CHAMELEON + `<g data-h="branch"></g><g data-h="ground"></g>` + POT + frog(322, 176, 1.05, "#62c04c", "#f4f2dc", "#e0392f", "#1b0b08", "#f08c2e", "#3f7fd0") + frog(104, 183, 0.72, "#2f7fe0", "#1f5fb8", "#0f1626", "#cfe3ff", "#1d58ad", "#2f7fe0", "#101c33") +
  `<path d="M0 190Q100 182 200 189T400 187V200H0Z" fill="#3b2a1c"/>` +
  isopod("i1", 189, 1.25, "#fdf1e8", "#c9707e", "", "#f0929f") + isopod("i2", 192, 1.2, "#efe9dc", "#8b8375", "#2b2723") + isopod("i3", 195, 0.85, "#fdf1e8", "#c9707e", "", "#f0929f") +
  monstera(-4, 66, 118, 0.86, "#1f5a39", "#3f8658", "sway") + monstera(26, -10, 158, 0.72, "#28704a", "#4f9a6c", "sway") + monstera(404, 44, -112, 0.8, "#1f5a39", "#3f8658", "sway") + monstera(372, -12, -166, 0.6, "#28704a", "#4f9a6c", "sway") + `<g data-h="front"></g></svg>`;
const PLANT_LEAVES = [[-46, 0.3, -26], [42, 0.32, -34], [-22, 0.36, -52], [58, 0.28, -20], [16, 0.38, -62], [-66, 0.26, -16]];
const plantSvg = (done, open) => {
  const n = Math.min(PLANT_LEAVES.length, done), h = 26 + n * 4;
  const leaves = PLANT_LEAVES.slice(0, n).map(([rot, k, up]) => `<path d="M200 168Q200 ${168 + up / 2} ${200 + rot / 3.2} ${168 + up}" stroke="#2f7a45" stroke-width="2.6" fill="none"/>` + monstera(200 + rot / 3.2, 168 + up, rot, k, "#49a862", "#8fd693", "leaf")).join("");
  const sprout = n ? "" : `<path d="M200 170V148" stroke="#5fb56f" stroke-width="3" stroke-linecap="round"/><path d="M200 150Q184 150 182 136Q198 135 200 150ZM200 152Q214 150 217 139Q203 137 200 152Z" fill="#7fce80"/>`;
  const bloom = done && !open ? `<g class="leaf" transform="translate(200 ${168 - h - 34})"><path d="M0 ${h + 34}Q-5 ${(h + 34) / 2} 0 4" fill="none" stroke="#2f7a45" stroke-width="2.6"/><g fill="#f7b7c8">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-9" rx="6" ry="9" transform="rotate(${a})"/>`).join("")}</g><circle r="4.5" fill="#f6d365"/></g>` : "";
  return leaves + sprout + bloom;
};

// Sun tasks first, then moon tasks, then the rest (the sort is stable).
const dayPart = (it) => {
  const t = String((it && it.summary) || "").trim();
  return t.startsWith("\u2600") ? 0 : t.startsWith("\u{1F319}") ? 1 : 2;
};

// Drops a date from the END of a row's text when it repeats the date shown at the right. Only "on <date>",
// "(<date>)" and "- <date>" forms, and only when what is left still reads right; otherwise the text stays.
const END_DATE = /(\s+on\s+|\s*\(\s*(?:on\s+)?|\s+[-\u2013\u2014\u00b7|]\s*)(?:(sun|mon|tue(?:s)?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?\.?,?\s+)?(?:(\d{1,2})\/(\d{1,2})|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?)(\s*\))?\s*\.?\s*$/i;
const DANGLING = /(?:\b(?:is|are|was|be|been|due|held|moved|starts?|begins?|resumes?|returns?|ends?|closes?|opens?|until|from|to|and|or|not|but|only|again|early|back|rescheduled|scheduled|postponed)|[-\u2013\u2014:,&\/(]|\d|\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|satur|sun)(?:day)?)$/i;
const dropRowDate = (text, y, m, d) => {
  const t = String(text ?? "");
  const x = END_DATE.exec(t);
  if (!x) return t;
  const [, lead, wd, mm, dd, mon, monDay, close] = x;
  if (lead.includes("(") !== Boolean(close)) return t;
  const month = mm ? Number(mm) : MONTHS_SHORT.findIndex((n) => n.toLowerCase() === mon.toLowerCase()) + 1;
  if (month !== m || Number(dd || monDay) !== d) return t;
  if (wd && DAYS_SHORT[new Date(y, m - 1, d).getDay()].toLowerCase() !== wd.slice(0, 3).toLowerCase()) return t;
  const rest = t.slice(0, x.index).trim();
  return rest && !DANGLING.test(rest) ? rest : t;
};

class HomeCard extends HTMLElement {
  constructor() {
    super();
    this._config = null;
    this._hass = null;
    this._entities = [];
    this._tplVals = {};
    this._unsubs = [];
    this._subGen = 0;
    this._subscribed = false;
    this._boundConn = null;
    this._onConnReady = () => {
      if (this._hass && this._config) {
        this._unsubscribeAll();
        this._subscribeAll();
      }
    };
    this._rafId = null;
    this._camTimer = null;
    this._lastSig = null;
    this._actions = [];
    this._confirmState = null;
    this._pendingRender = false;
    this._holdTimer = null;
    this._holdState = null;
    this._suppressClickEl = null;

    this._pkgItems = {};
    this._pkgStateRef = {};
    this._pkgLoaded = {};
    this._pkgSeq = {};
    this._pkgVersion = 0;
    this._pkgExpanded = {};
    this._pkgCards = {};

    this._forecasts = {};
    this._forecastVersion = 0;

    this._charts = new Map();
    this._chartVersion = 0;
    this._chartGen = 0;
    this._chartTimer = null;

    this._askEl = null;
    this._embedGen = 0;
    this._domReady = false;
    this._heroEl = null;
    this._askHostEl = null;
    this._sectionHosts = [];
    this._wrapEl = null;
    this._duoEl = null;
    this._modalRootEl = null;
  }

  static getStubConfig() {
    return { sections: [] };
  }

  static dayHours(list, states, startMs, nowMs, minMs) {
    return dayHours(list, states, startMs, nowMs, minMs);
  }

  getCardSize() {
    return 12;
  }

  setConfig(config) {
    if (!config || !Array.isArray(config.sections)) {
      throw new Error("home-card: config.sections must be an array");
    }
    this._config = config;
    this._entities = collectEntities(config);
    this.classList.toggle("terrarium", config.theme === "terrarium");
    this._lastSig = null;
    this._pkgLoaded = {};
    this._pkgStateRef = {};
    this._pkgExpanded = {};
    this._charts.clear();
    this._chartGen++;
    this._syncChartTimer();

    if (this._domReady) {
      this._buildStructure();
    }
    if (this._hass) {
      this._unsubscribeAll();
      this._subscribeAll();
      this._checkPackagesFetch(this._hass);
      this._syncCameraTimer();
      this._syncChartTimer();
      this._syncEmbeddedHass(this._hass);
      this._requestRender(true);
    }
  }

  set hass(hass) {
    const first = !this._hass;
    const prevConn = this._hass && this._hass.connection;
    this._hass = hass;

    if (!this.shadowRoot) {
      this._initShadow();
    }

    if (prevConn !== (hass && hass.connection)) {
      this._unbindConnReady();
      this._bindConnReady();
      if (!first && this._subscribed) {
        this._unsubscribeAll();
      }
    }

    if (this._config) {
      if (!this._subscribed) {
        this._subscribeAll();
      }
      this._checkPackagesFetch(hass);
      this._syncCameraTimer();
      this._syncChartTimer();
      this._syncEmbeddedHass(hass);
      this._requestRender(false);
    }
  }

  connectedCallback() {
    this._bindConnReady();
    if (this._hass && this._config && !this._subscribed) {
      this._subscribeAll();
    }
    this._syncCameraTimer();
    this._syncChartTimer();
  }

  disconnectedCallback() {
    this._unsubscribeAll();
    this._unbindConnReady();
    this._clearCamTimer();
    this._clearChartTimer();
    this._clearHold();
    if (this._rafId !== null) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(this._rafId);
      else clearTimeout(this._rafId);
      this._rafId = null;
    }
  }

  _bindConnReady() {
    const conn = this._hass && this._hass.connection;
    if (!conn || conn === this._boundConn || typeof conn.addEventListener !== "function") return;
    this._unbindConnReady();
    this._boundConn = conn;
    conn.addEventListener("ready", this._onConnReady);
  }

  _unbindConnReady() {
    if (this._boundConn && typeof this._boundConn.removeEventListener === "function") {
      this._boundConn.removeEventListener("ready", this._onConnReady);
    }
    this._boundConn = null;
  }

  _hasCameras() {
    return Boolean(
      this._config &&
      Array.isArray(this._config.sections) &&
      this._config.sections.some((s) => s && (s.type === "cameras" || s.type === "photos"))
    );
  }

  _syncCameraTimer() {
    if (this.isConnected && this._hasCameras()) {
      if (!this._camTimer) {
        this._camTimer = setInterval(() => {
          this._requestRender(false);
        }, CAM_REFRESH_MS);
      }
    } else {
      this._clearCamTimer();
    }
  }

  _clearCamTimer() {
    if (this._camTimer) {
      clearInterval(this._camTimer);
      this._camTimer = null;
    }
  }

  _hasCharts() {
    return Boolean(
      this._config &&
      Array.isArray(this._config.sections) &&
      this._config.sections.some((s) => s && (s.type === "chart" || s.type === "daybars"))
    );
  }

  _syncChartTimer() {
    if (this.isConnected && this._hasCharts()) {
      if (!this._chartTimer) {
        this._chartTimer = setInterval(() => {
          this._refreshCharts();
        }, CHART_REFRESH_MS);
      }
    } else {
      this._clearChartTimer();
    }
  }

  _clearChartTimer() {
    if (this._chartTimer) {
      clearInterval(this._chartTimer);
      this._chartTimer = null;
    }
  }

  _refreshCharts() {
    if (!this.isConnected || !this._hass || !this._config) return;
    const sections = this._config.sections || [];
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      if (!sec || (sec.type !== "chart" && sec.type !== "daybars")) continue;
      if (!this._charts.has(i) || !this._isShown(sec)) continue;
      if (sec.type === "chart") this._fetchChart(i, sec, true);
      else this._fetchDaybars(i, sec, true);
    }
  }

  _fetchChart(idx, sec, isRefresh) {
    const hass = this._hass;
    const hours = typeof sec.hours === "number" && Number.isFinite(sec.hours) && sec.hours > 0 ? sec.hours : 24;
    const endMs = Date.now();
    const startMs = endMs - hours * 3600000;
    const series = Array.isArray(sec.series) ? sec.series : [];
    const entityIds = [
      ...new Set(
        series
          .map((s) => (s && typeof s.entity === "string" ? s.entity.trim() : ""))
          .filter(Boolean)
      ),
    ];

    const existing = this._charts.get(idx);
    const seq = ((existing && existing.seq) || 0) + 1;
    const gen = this._chartGen;

    if (!entityIds.length) {
      const entry = { status: "empty", seq, t0: startMs, t1: endMs, hours, seriesPts: series.map(() => []) };
      this._charts.set(idx, entry);
      if (isRefresh) {
        this._chartVersion++;
        this._requestRender(false);
      }
      return entry;
    }

    if (!hass || typeof hass.callWS !== "function") {
      const entry = { status: "error", seq, t0: startMs, t1: endMs, hours, seriesPts: [] };
      this._charts.set(idx, entry);
      if (isRefresh) {
        this._chartVersion++;
        this._requestRender(false);
      }
      return entry;
    }

    const entry = isRefresh && existing
      ? { ...existing, seq }
      : { status: "loading", seq, t0: startMs, t1: endMs, hours, seriesPts: [] };
    this._charts.set(idx, entry);

    let wsPromise;
    try {
      wsPromise = hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(startMs).toISOString(),
        end_time: new Date(endMs).toISOString(),
        entity_ids: entityIds,
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
    } catch (e) {
      const errEntry = isRefresh && existing && existing.status === "ready"
        ? { ...existing, seq }
        : { status: "error", seq, t0: startMs, t1: endMs, hours, seriesPts: [] };
      this._charts.set(idx, errEntry);
      if (isRefresh) {
        this._chartVersion++;
        this._requestRender(false);
      }
      return errEntry;
    }

    Promise.resolve(wsPromise).then(
      (res) => {
        const cur = this._charts.get(idx);
        if (gen !== this._chartGen || !cur || cur.seq !== seq) return;
        if (!res || typeof res !== "object") {
          if (!isRefresh || cur.status !== "ready") {
            this._charts.set(idx, { status: "error", seq, t0: startMs, t1: endMs, hours, seriesPts: [] });
          }
          this._chartVersion++;
          this._requestRender(false);
          return;
        }
        const seriesPts = series.map((s) => {
          const eid = s && typeof s.entity === "string" ? s.entity.trim() : "";
          return eid ? parseChartSeries(res[eid], startMs, endMs) : [];
        });
        const hasAny = seriesPts.some((pts) => pts.length > 0);
        this._charts.set(idx, {
          status: hasAny ? "ready" : "empty",
          seq,
          t0: startMs,
          t1: endMs,
          hours,
          seriesPts,
        });
        this._chartVersion++;
        this._requestRender(false);
      },
      () => {
        const cur = this._charts.get(idx);
        if (gen !== this._chartGen || !cur || cur.seq !== seq) return;
        if (!isRefresh || cur.status !== "ready") {
          this._charts.set(idx, { status: "error", seq, t0: startMs, t1: endMs, hours, seriesPts: [] });
        }
        this._chartVersion++;
        this._requestRender(false);
      }
    );

    return entry;
  }

  _fetchDaybars(idx, sec, isRefresh) {
    const hass = this._hass;
    const days = typeof sec.days === "number" && Number.isFinite(sec.days) && sec.days >= 1
      ? Math.floor(sec.days)
      : 14;
    const endMs = Date.now();
    const nowDt = new Date(endMs);
    const startMs = new Date(nowDt.getFullYear(), nowDt.getMonth(), nowDt.getDate() - (days - 1), 0, 0, 0, 0).getTime();
    const entity = typeof sec.entity === "string" ? sec.entity.trim() : "";
    const states = Array.isArray(sec.states) ? sec.states.filter((s) => typeof s === "string") : [];

    const existing = this._charts.get(idx);
    const seq = ((existing && existing.seq) || 0) + 1;
    const gen = this._chartGen;

    if (!entity) {
      const entry = { status: "empty", seq, startMs, endMs, days, hours: new Array(days).fill(0) };
      this._charts.set(idx, entry);
      if (isRefresh) {
        this._chartVersion++;
        this._requestRender(false);
      }
      return entry;
    }

    if (!hass || typeof hass.callWS !== "function") {
      const entry = { status: "error", seq, startMs, endMs, days, hours: [] };
      this._charts.set(idx, entry);
      if (isRefresh) {
        this._chartVersion++;
        this._requestRender(false);
      }
      return entry;
    }

    const entry = isRefresh && existing
      ? { ...existing, seq }
      : { status: "loading", seq, startMs, endMs, days, hours: [] };
    this._charts.set(idx, entry);

    let wsPromise;
    try {
      wsPromise = hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(startMs).toISOString(),
        end_time: new Date(endMs).toISOString(),
        entity_ids: [entity],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
    } catch (e) {
      const errEntry = isRefresh && existing && existing.status === "ready"
        ? { ...existing, seq }
        : { status: "error", seq, startMs, endMs, days, hours: [] };
      this._charts.set(idx, errEntry);
      if (isRefresh) {
        this._chartVersion++;
        this._requestRender(false);
      }
      return errEntry;
    }

    Promise.resolve(wsPromise).then(
      (res) => {
        const cur = this._charts.get(idx);
        if (gen !== this._chartGen || !cur || cur.seq !== seq) return;
        if (!res || typeof res !== "object") {
          if (!isRefresh || cur.status !== "ready") {
            this._charts.set(idx, { status: "error", seq, startMs, endMs, days, hours: [] });
          }
          this._chartVersion++;
          this._requestRender(false);
          return;
        }
        const hours = dayHours(res[entity], states, startMs, endMs, sec.min_stay > 0 ? sec.min_stay * 60000 : 0);
        this._charts.set(idx, {
          status: "ready",
          seq,
          startMs,
          endMs,
          days,
          hours,
        });
        this._chartVersion++;
        this._requestRender(false);
      },
      () => {
        const cur = this._charts.get(idx);
        if (gen !== this._chartGen || !cur || cur.seq !== seq) return;
        if (!isRefresh || cur.status !== "ready") {
          this._charts.set(idx, { status: "error", seq, startMs, endMs, days, hours: [] });
        }
        this._chartVersion++;
        this._requestRender(false);
      }
    );

    return entry;
  }

  _tv(key) {
    if (!key || !Object.prototype.hasOwnProperty.call(this._tplVals, key)) return "";
    const v = this._tplVals[key];
    if (v === null || v === undefined) return "";
    if (typeof v === "boolean") return v ? "true" : "false";
    return String(v).trim();
  }

  _truthy(key) {
    const s = this._tv(key).toLowerCase();
    return s === "true" || s === "yes" || s === "on" || s === "1";
  }

  _isShown(item) {
    if (!item || typeof item !== "object") return false;
    if (!item.show_t) return true;
    return this._truthy(item.show_t);
  }

  _subscribeAll() {
    const conn = this._hass && this._hass.connection;
    if (!conn || typeof conn.subscribeMessage !== "function" || !this._config) return;
    const gen = ++this._subGen;
    this._subscribed = true;

    const addSub = (promise) => {
      Promise.resolve(promise)
        .then((unsub) => {
          if (typeof unsub !== "function") return;
          if (gen !== this._subGen) {
            try { unsub(); } catch (e) {}
          } else {
            this._unsubs.push(unsub);
          }
        })
        .catch(() => {});
    };

    const tpls = this._config.templates;
    if (tpls && typeof tpls === "object") {
      for (const key of Object.keys(tpls)) {
        const template = tpls[key];
        if (!Object.prototype.hasOwnProperty.call(this._tplVals, key)) {
          this._tplVals[key] = "";
        }
        try {
          const p = conn.subscribeMessage(
            (msg) => {
              if (gen !== this._subGen) return;
              this._tplVals[key] = msg && "result" in msg ? msg.result : "";
              this._scheduleRender();
            },
            { type: "render_template", template }
          );
          addSub(p);
        } catch (e) {
          this._tplVals[key] = "";
        }
      }
    }

    const weatherSeen = new Set();
    for (const sec of this._config.sections || []) {
      if (!sec || sec.type !== "weather" || !sec.entity || weatherSeen.has(sec.entity)) continue;
      weatherSeen.add(sec.entity);
      const entityId = sec.entity;
      try {
        const p = conn.subscribeMessage(
          (msg) => {
            if (gen !== this._subGen) return;
            this._forecasts[entityId] = msg && Array.isArray(msg.forecast) ? msg.forecast : [];
            this._forecastVersion++;
            this._scheduleRender();
          },
          { type: "weather/subscribe_forecast", forecast_type: "daily", entity_id: entityId }
        );
        addSub(p);
      } catch (e) {}
    }
  }

  _unsubscribeAll() {
    this._subGen++;
    this._subscribed = false;
    const list = this._unsubs.splice(0);
    for (const unsub of list) {
      try { unsub(); } catch (e) {}
    }
  }

  _scheduleRender() {
    if (this._rafId !== null) return;
    const run = () => {
      this._rafId = null;
      this._requestRender(false);
    };
    if (typeof requestAnimationFrame === "function") {
      this._rafId = requestAnimationFrame(run);
    } else {
      this._rafId = setTimeout(run, 0);
    }
  }

  _checkPackagesFetch(hass) {
    if (!this._config || !hass) return;
    const states = hass.states || {};
    const seen = new Set();
    for (const sec of this._config.sections || []) {
      if (!sec || (sec.type !== "packages" && sec.type !== "todo") || !sec.entity || seen.has(sec.entity)) continue;
      seen.add(sec.entity);
      const entity = sec.entity;
      const st = states[entity];
      if (!this._pkgLoaded[entity] || this._pkgStateRef[entity] !== st) {
        this._pkgLoaded[entity] = true;
        this._pkgStateRef[entity] = st;
        this._fetchPackages(entity);
      }
    }
  }

  async _fetchPackages(entity) {
    const hass = this._hass;
    if (!hass || !entity) return;
    const seq = (this._pkgSeq[entity] || 0) + 1;
    this._pkgSeq[entity] = seq;
    try {
      let res;
      if (typeof hass.callWS === "function") {
        res = await hass.callWS({ type: "todo/item/list", entity_id: entity });
      } else if (hass.connection && typeof hass.connection.sendMessagePromise === "function") {
        res = await hass.connection.sendMessagePromise({ type: "todo/item/list", entity_id: entity });
      } else {
        return;
      }
      if (seq !== this._pkgSeq[entity]) return;
      this._pkgItems[entity] = res && Array.isArray(res.items) ? res.items : [];
      (this._pkgFail = this._pkgFail || {})[entity] = false;
      this._pkgVersion++;
      this._requestRender(false);
    } catch (e) {
      // Say so instead of "Loading" or "Nothing" forever, and try again shortly
      if (seq !== undefined && seq !== this._pkgSeq[entity]) return;
      (this._pkgFail = this._pkgFail || {})[entity] = true;
      this._pkgVersion++;
      this._requestRender(false);
      clearTimeout((this._pkgRetry = this._pkgRetry || {})[entity]);
      this._pkgRetry[entity] = setTimeout(() => { if (this.isConnected) this._fetchPackages(entity); }, 30000);
    }
  }
  // Why a list has nothing to show yet: "" once it has loaded
  _listState(entity) {
    return this._pkgItems[entity] ? "" : (this._pkgFail || {})[entity] ? "Couldn't Load" : "Loading…";
  }

  _computeSig() {
    const hass = this._hass;
    const states = (hass && hass.states) || {};
    const now = new Date(Date.now());
    const parts = [
      `D:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`,
      `U:${(hass && hass.user && hass.user.id) || ""}`,
      `P:${this._pkgVersion}`,
      `F:${this._forecastVersion}`,
      `H:${this._chartVersion}`,
    ];
    if (this._hasCameras()) {
      parts.push(`C:${Math.floor(Date.now() / CAM_REFRESH_MS)}`);
    }
    const tpls = (this._config && this._config.templates) || {};
    for (const k of Object.keys(tpls)) {
      parts.push(`T:${k}=${this._tv(k)}`);
    }
    for (const ent of this._entities) {
      const st = states[ent];
      if (!st) {
        parts.push(`E:${ent}=-`);
      } else {
        const a = st.attributes || {};
        parts.push(
          `E:${ent}=${st.state ?? ""}|${st.last_updated ?? ""}|${a.temperature ?? ""}|${a.brightness ?? ""}|${a.entity_picture ?? ""}`
        );
      }
    }
    return parts.join("\x1f");
  }

  _requestRender(force) {
    if (!this._config || !this._domReady) return;
    if (this._confirmState) {
      this._pendingRender = true;
      return;
    }
    const sig = this._computeSig();
    if (!force && sig === this._lastSig) return;
    this._lastSig = sig;
    this._render();
  }

  _initShadow() {
    const sr = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    this._wrapEl = document.createElement("div");
    this._wrapEl.className = "wrap";
    this._modalRootEl = document.createElement("div");
    this._modalRootEl.className = "modal-root";
    sr.appendChild(style);
    sr.appendChild(this._wrapEl);
    sr.appendChild(this._modalRootEl);

    sr.addEventListener("pointerdown", (e) => this._onPointerDown(e));
    sr.addEventListener("pointermove", (e) => this._onPointerMove(e));
    sr.addEventListener("pointerup", () => this._clearHold());
    sr.addEventListener("pointercancel", () => this._clearHold());
    sr.addEventListener("pointerleave", () => this._clearHold());
    sr.addEventListener("click", (e) => this._onClick(e));
    sr.addEventListener("keydown", (e) => this._onKeyDown(e));

    this._domReady = true;
    if (this._config) {
      this._buildStructure();
    }
  }

  _buildStructure() {
    if (!this._wrapEl || !this._config) return;
    this._wrapEl.textContent = "";
    this._sectionHosts = [];
    this._embedGen++;

    this._sceneEl = null;
    this._plantKey = "";
    if (this._config.theme === "terrarium") {
      this._sceneEl = document.createElement("div");
      this._sceneEl.className = "scene";
      this._sceneEl.innerHTML = TERRARIUM();
      this._sceneEl.addEventListener("click", (e) => {
        const pet = e.target.closest("[data-pet]");
        const act = pet && pet.dataset.pet;
        if (!pet || pet.classList.contains(act)) return;
        pet.classList.add(act);
        if (act === "zap") {
          this._hue = ((this._hue || 0) + 75) % 360;
          pet.style.filter = `hue-rotate(${this._hue}deg)`;
        }
        setTimeout(() => pet.classList.remove(act), act === "curled" ? 2600 : 900);
      });
      this._wrapEl.appendChild(this._sceneEl);
    }

    if (this._config.hero && typeof this._config.hero === "object") {
      this._heroEl = document.createElement("section");
      this._heroEl.className = "card hero";
      this._wrapEl.appendChild(this._heroEl);
    } else {
      this._heroEl = null;
    }

    if (!this._askHostEl) {
      this._askHostEl = document.createElement("div");
      this._askHostEl.className = "ask-host";
      this._askHostEl.hidden = true;
    }
    this._wrapEl.appendChild(this._askHostEl);

    // Terrarium: sections sit in their own box so a wide screen can flow them into two even columns.
    this._duoEl = null;
    if (this._config.theme === "terrarium") {
      this._duoEl = document.createElement("div");
      this._duoEl.className = "duo";
      this._wrapEl.appendChild(this._duoEl);
    }

    for (let i = 0; i < this._config.sections.length; i++) {
      const sec = this._config.sections[i];
      if (!sec || !KNOWN_SECTIONS.has(sec.type)) {
        this._sectionHosts.push(null);
        continue;
      }
      const el = document.createElement("section");
      el.className = this._sectionClass(sec);
      if (sec.type === "packages") {
        const summaryEl = document.createElement("div");
        summaryEl.className = "pkg-summary";
        const expandEl = document.createElement("div");
        expandEl.className = "pkg-expand";
        expandEl.hidden = !this._pkgExpanded[i];
        const entityKey = sec.entity || "";
        let pkgCard = this._pkgCards[entityKey];
        if (!pkgCard) {
          pkgCard = document.createElement("packages-card");
          if (typeof pkgCard.setConfig === "function") {
            pkgCard.setConfig({ type: "custom:packages-card", entity: sec.entity });
          }
          this._pkgCards[entityKey] = pkgCard;
        }
        expandEl.appendChild(pkgCard);
        el.appendChild(summaryEl);
        el.appendChild(expandEl);
        this._sectionHosts.push({ el, summaryEl, expandEl, pkgCard });
      } else if (sec.type === "card") {
        const headEl = document.createElement("div");
        headEl.className = "embed-head";
        const embedEl = document.createElement("div");
        embedEl.className = "embed";
        el.appendChild(headEl);
        el.appendChild(embedEl);
        const host = { el, headEl, embedEl, cardEl: null, lastHeadHtml: null };
        this._initEmbedCard(host, sec);
        this._sectionHosts.push(host);
      } else {
        this._sectionHosts.push({ el });
      }
    }
  }

  _sectionClass(sec) {
    const span = sec && sec.span;
    if (span === 6) return "card c6";
    if (span === 4) return "card c4";
    if (span === 8) return "card c8";
    return "card";
  }

  _initEmbedCard(host, sec) {
    const cfg = sec && sec.card;
    const rawType = cfg && typeof cfg.type === "string" ? cfg.type.trim() : "";
    const tag = rawType.replace(/^custom:/, "").trim();
    if (!cfg || typeof cfg !== "object" || !tag) {
      host.cardEl = null;
      host.embedEl.innerHTML = `<div class="embed-err">Couldn't Load Card</div>`;
      return;
    }
    const isCustomTag = tag.includes("-");
    if (
      isCustomTag &&
      typeof customElements !== "undefined" &&
      typeof customElements.get === "function" &&
      !customElements.get(tag) &&
      typeof customElements.whenDefined === "function"
    ) {
      const gen = this._embedGen;
      Promise.resolve(customElements.whenDefined(tag)).then(
        () => {
          if (gen !== this._embedGen) return;
          this._mountEmbedCard(host, cfg, tag, true);
        },
        () => {
          if (gen !== this._embedGen) return;
          host.cardEl = null;
          host.embedEl.innerHTML = `<div class="embed-err">Couldn't Load Card</div>`;
        }
      );
      return;
    }
    this._mountEmbedCard(host, cfg, tag, false);
  }

  _mountEmbedCard(host, cfg, tag, syncHass) {
    try {
      const el = document.createElement(tag);
      if (typeof el.setConfig === "function") {
        el.setConfig(cfg);
      }
      host.cardEl = el;
      host.embedEl.textContent = "";
      host.embedEl.appendChild(el);
      if (syncHass && this._hass) {
        try { el.hass = this._hass; } catch (e) {}
      }
    } catch (e) {
      host.cardEl = null;
      host.embedEl.innerHTML = `<div class="embed-err">Couldn't Load Card</div>`;
    }
  }

  _syncEmbeddedHass(hass) {
    if (!hass) return;
    if (this._askEl) this._askEl.hass = hass;
    for (const k of Object.keys(this._pkgCards)) {
      if (this._pkgCards[k]) this._pkgCards[k].hass = hass;
    }
    for (const host of this._sectionHosts) {
      if (host && host.cardEl) {
        try { host.cardEl.hass = hass; } catch (e) {}
      }
    }
  }

  _syncAskBox() {
    if (!this._askHostEl || !this._config) return;
    const users = Array.isArray(this._config.ask_users) ? this._config.ask_users : [];
    const uid = this._hass && this._hass.user && this._hass.user.id;
    const allowed = Boolean(uid && users.includes(uid));
    if (allowed) {
      if (!this._askEl) {
        this._askEl = document.createElement("ask-box-card");
        if (typeof this._askEl.setConfig === "function") {
          this._askEl.setConfig({ type: "custom:ask-box-card", examples: [] });
        }
      }
      if (this._askEl.parentNode !== this._askHostEl) {
        this._askHostEl.appendChild(this._askEl);
      }
      if (this._hass) this._askEl.hass = this._hass;
      this._askHostEl.hidden = false;
    } else {
      this._askHostEl.hidden = true;
      if (this._askEl && this._askEl.parentNode === this._askHostEl) {
        this._askHostEl.removeChild(this._askEl);
      }
    }
  }

  _regAction(tap, hold, internal) {
    const hasTap = isActionable(tap) || typeof internal === "function";
    const hasHold = isActionable(hold);
    if (!hasTap && !hasHold) return "";
    const idx = this._actions.length;
    this._actions.push({
      tap: isActionable(tap) ? tap : null,
      hold: hasHold ? hold : null,
      internal: typeof internal === "function" ? internal : null,
    });
    return ` data-act="${idx}" role="button" tabindex="0"`;
  }

  _clearHold() {
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
    this._holdState = null;
  }

  _onPointerDown(e) {
    this._suppressClickEl = null;
    if (typeof e.button === "number" && e.button !== 0) return;
    const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
    if (!el) return;
    const act = this._actions[Number(el.dataset.act)];
    if (!act || !act.hold) return;
    this._clearHold();
    const x = typeof e.clientX === "number" ? e.clientX : 0;
    const y = typeof e.clientY === "number" ? e.clientY : 0;
    this._holdState = { el, act, x, y };
    this._holdTimer = setTimeout(() => {
      const st = this._holdState;
      this._holdTimer = null;
      this._holdState = null;
      if (!st) return;
      this._suppressClickEl = st.el;
      this._runTap(st.act.hold);
    }, HOLD_MS);
  }

  _onPointerMove(e) {
    if (!this._holdTimer || !this._holdState) return;
    const x = typeof e.clientX === "number" ? e.clientX : 0;
    const y = typeof e.clientY === "number" ? e.clientY : 0;
    if (Math.hypot(x - this._holdState.x, y - this._holdState.y) > MOVE_TOLERANCE_PX) {
      this._clearHold();
    }
  }

  _onClick(e) {
    const modalBtn = e.target && e.target.closest ? e.target.closest("[data-modal]") : null;
    if (modalBtn) {
      const kind = modalBtn.dataset.modal;
      if (kind === "confirm") {
        const tap = this._confirmState && this._confirmState.tap;
        this._closeConfirm();
        if (tap) this._executeTap(tap);
      } else if (kind === "cancel" || (kind === "backdrop" && e.target === modalBtn)) {
        this._closeConfirm();
      }
      return;
    }

    const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
    if (this._suppressClickEl && el && el === this._suppressClickEl) {
      this._suppressClickEl = null;
      e.preventDefault();
      return;
    }
    this._suppressClickEl = null;
    if (!el) return;
    const act = this._actions[Number(el.dataset.act)];
    if (!act) return;
    if (act.internal) {
      act.internal();
    } else if (act.tap) {
      this._runTap(act.tap);
    }
  }

  _onKeyDown(e) {
    if (this._confirmState && e.key === "Escape") {
      e.preventDefault();
      this._closeConfirm();
      return;
    }
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
    if (!el) return;
    const act = this._actions[Number(el.dataset.act)];
    if (!act) return;
    e.preventDefault();
    if (act.internal) {
      act.internal();
    } else if (act.tap) {
      this._runTap(act.tap);
    }
  }

  _runTap(tap) {
    if (!isActionable(tap)) return;
    if (tap.confirm) {
      this._openConfirm(tap);
      return;
    }
    this._executeTap(tap);
  }

  _openConfirm(tap) {
    this._confirmState = { tap };
    if (!this._modalRootEl) return;
    this._modalRootEl.innerHTML =
      `<div class="modal-backdrop" data-modal="backdrop" role="dialog" aria-modal="true">` +
      `<div class="modal-sheet">` +
      `<div class="modal-q">${esc(tap.confirm)}</div>` +
      `<div class="modal-actions">` +
      `<button type="button" class="mbtn cancel" data-modal="cancel">${esc(tap.no || "Cancel")}</button>` +
      `<button type="button" class="mbtn confirm" data-modal="confirm">${esc(tap.yes || "Confirm")}</button>` +
      `</div>` +
      `</div>` +
      `</div>`;
  }

  _closeConfirm() {
    this._confirmState = null;
    if (this._modalRootEl) this._modalRootEl.innerHTML = "";
    if (this._pendingRender) {
      this._pendingRender = false;
      this._requestRender(false);
    }
  }

  _executeTap(tap) {
    if (!tap || !tap.action || tap.action === "none") return;
    const hass = this._hass;

    if (tap.action === "navigate") {
      if (tap.path) {
        history.pushState(null, "", tap.path);
        window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true }));
      }
      return;
    }

    if (tap.action === "more-info") {
      if (tap.entity) {
        this.dispatchEvent(
          new CustomEvent("hass-more-info", {
            detail: { entityId: tap.entity },
            bubbles: true,
            composed: true,
          })
        );
      }
      return;
    }

    if (tap.action === "toggle") {
      Promise.resolve()
        .then(() => {
          if (!hass || typeof hass.callService !== "function") {
            throw new Error("Service Unavailable");
          }
          return hass.callService("homeassistant", "toggle", { entity_id: tap.entity });
        })
        .then(() => {
          this._toast(tap.toast || "Sent");
        })
        .catch((err) => {
          const msg = err && err.message ? err.message : String(err || "Unknown error");
          this._toast("Failed: " + msg);
        });
      return;
    }

    if (tap.action === "perform") {
      Promise.resolve()
        .then(() => {
          if (!hass || typeof hass.callService !== "function") {
            throw new Error("Service Unavailable");
          }
          const svc = String(tap.service || "");
          const dot = svc.indexOf(".");
          if (dot <= 0 || dot === svc.length - 1) {
            throw new Error("Invalid Service");
          }
          const domain = svc.slice(0, dot);
          const name = svc.slice(dot + 1);
          return hass.callService(domain, name, tap.data || {}, tap.target);
        })
        .then(() => {
          this._toast(tap.toast || "Sent");
        })
        .catch((err) => {
          const msg = err && err.message ? err.message : String(err || "Unknown error");
          this._toast("Failed: " + msg);
        });
    }
  }

  _toast(message) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", {
        detail: { message, duration: 4000 },
        bubbles: true,
        composed: true,
      })
    );
  }

  _renderChip(chip) {
    if (!this._isShown(chip)) return "";
    const ico = chip.icon ? `<ha-icon icon="${esc(chip.icon)}"></ha-icon>` : "";
    let dot = "";
    if (chip.dot_t) {
      const col = DOT_COLORS[this._tv(chip.dot_t).toLowerCase()];
      if (col) dot = `<span class="dot" style="--c:${col}"></span>`;
    }
    const label = chip.label ? `<b>${esc(chip.label)}</b>` : "";
    const text = chip.text_t ? this._tv(chip.text_t) : "";
    const sep = label && text ? " " : "";
    const act = this._regAction(chip.tap, chip.hold);
    return `<span class="chip"${act}>${ico}${dot}${label}${sep}${text ? esc(text) : ""}</span>`;
  }

  _renderHero() {
    if (!this._heroEl || !this._config || !this._config.hero || typeof this._config.hero !== "object") return;
    const hero = this._config.hero;
    const states = (this._hass && this._hass.states) || {};
    const now = new Date(Date.now());
    const eyebrow = `${DAYS_FULL[now.getDay()]}, ${MONTHS_SHORT[now.getMonth()]} ${now.getDate()}`;

    const rawAttn = hero.attention_t ? this._tv(hero.attention_t) : "";
    let items = rawAttn
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (items.length === 1 && items[0].toLowerCase() === "nothing needs attention.") {
      items = [];
    }

    const headline =
      items.length === 0
        ? "All Good"
        : items.length === 1
          ? cleanAttentionLine(items[0]).replace(/^[^A-Za-z0-9]+/, "")
          : `${items.length} Things Need You`;
    // One item: the headline is the item itself (no "1 Thing Needs You" plus the same thing repeated below).
    const single = items.length === 1;

    let wxHtml = "";
    if (hero.weather && states[hero.weather]) {
      const st = states[hero.weather];
      const temp = st.attributes && st.attributes.temperature;
      const tempStr =
        temp !== undefined && temp !== null && Number.isFinite(Number(temp))
          ? `${Math.round(Number(temp))}°`
          : "";
      const condStr = titleCaseState(st.state);
      wxHtml = `<div class="wx num"${this._regAction({ action: "more-info", entity: hero.weather })}><b>${esc(tempStr)}</b><span>${esc(condStr)}</span></div>`;
    }

    const needsHtml = (single ? [] : items)
      .map((line) => {
        const clean = cleanAttentionLine(line);
        return `<div class="need"><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span>${esc(clean.replace(/^[^A-Za-z0-9]+/, ""))}</span></div>`;
      })
      .join("");

    const metaParts = [];
    for (const p of hero.people || []) {
      if (!p || !this._isShown(p)) continue;
      const st = p.entity ? states[p.entity] : null;
      const dotCol = st && st.state === "home" ? "var(--good)" : "#56616b";
      const text = p.text_t ? this._tv(p.text_t) : "";
      const act = this._regAction(withFallbackEntity(p.tap, p.entity), withFallbackEntity(p.hold, p.entity));
      metaParts.push(
        `<span class="chip"${act}><span class="dot" style="--c:${dotCol}"></span><b>${esc(p.name || "")}</b>${text ? " " + esc(text) : ""}</span>`
      );
    }
    for (const c of hero.chips || []) {
      const h = this._renderChip(c);
      if (h) metaParts.push(h);
    }
    const metaHtml = metaParts.length ? `<div class="meta">${metaParts.join("")}</div>` : "";

    this._heroEl.innerHTML =
      `<div class="htop">` +
      `<div>` +
      `<div class="eyebrow">${esc(eyebrow)}</div>` +
      `<div class="big${single ? " one" : ""}">${single ? `<ha-icon icon="mdi:alert-circle-outline"></ha-icon>` : ""}${esc(headline)}</div>` +
      `</div>` +
      wxHtml +
      `</div>` +
      needsHtml +
      metaHtml;
  }

  _sectionHeader(sec, overrideMore, internalTap) {
    const title = sec.title || "";
    const icon = sec.icon ? `<ha-icon icon="${esc(sec.icon)}"></ha-icon>` : "";
    const more =
      overrideMore !== undefined
        ? overrideMore
        : sec.more_t
          ? this._tv(sec.more_t)
          : sec.more || "";
    const act = this._regAction(sec.tap, sec.hold, internalTap);
    const moreHtml = more ? `<span class="more">${esc(more)}</span>` : "";
    return `<h2${act}>${icon}${esc(title)}${moreHtml}</h2>`;
  }

  _renderTiles(sec) {
    const states = (this._hass && this._hass.states) || {};
    const tiles = [];
    for (const item of sec.items || []) {
      if (!this._isShown(item)) continue;
      const st = item.entity ? states[item.entity] : null;
      const isOn = (item.tone_t && !item.entity)
        ? false
        : (item.on_t ? this._truthy(item.on_t) : Boolean(st && st.state === "on"));
      const rawTone = item.tone_t ? this._tv(item.tone_t).toLowerCase() : "";
      const tone = TILE_TONES.has(rawTone) ? rawTone : "";

      let sub = "";
      if (item.state_t) {
        sub = this._tv(item.state_t);
      } else if (item.entity) {
        if (isOn) {
          const br = st && st.attributes && st.attributes.brightness;
          if (br !== undefined && br !== null && Number.isFinite(Number(br))) {
            sub = `${Math.round((Number(br) / 255) * 100)}%`;
          } else {
            sub = "On";
          }
        } else {
          sub = "Off";
        }
      }

      const tap = withFallbackEntity(item.tap, item.entity);
      const hold = withFallbackEntity(item.hold, item.entity);
      const act = this._regAction(tap, hold);
      const tileCls = `t${isOn ? " on" : ""}${tone ? ` tone-${tone}` : ""}`;
      tiles.push(
        `<div class="${tileCls}"${act}>` +
        `<div class="ico"><ha-icon icon="${esc(item.icon || "mdi:lightbulb")}"></ha-icon></div>` +
        `<div class="tx"><b>${esc(item.name || "")}</b><span>${esc(sub)}</span></div>` +
        `</div>`
      );
    }
    return this._sectionHeader(sec) + `<div class="tg">${tiles.join("")}</div>`;
  }

  _renderTruck(sec) {
    const pctStr = sec.pct_t ? this._tv(sec.pct_t) : "";
    const pctNum = Math.max(0, Math.min(100, Number(pctStr) || 0));
    const lineStr = sec.line_t ? this._tv(sec.line_t) : "";
    const colorKey = sec.color_t ? this._tv(sec.color_t).toLowerCase() : "";
    const barColor = BAR_COLORS[colorKey] || "var(--good)";

    const visibleBtns = (sec.buttons || []).filter((b) => this._isShown(b));
    let btnsHtml = "";
    if (visibleBtns.length) {
      const cols = Math.min(4, visibleBtns.length);
      const items = visibleBtns.map((b) => {
        const active = b.active_t ? this._truthy(b.active_t) : false;
        const act = this._regAction(b.tap, b.hold);
        return (
          `<div class="btn${active ? " active" : ""}"${act}>` +
          `<ha-icon icon="${esc(b.icon || "")}"></ha-icon>` +
          `<span>${esc(b.name || "")}</span>` +
          `</div>`
        );
      });
      btnsHtml = `<div class="btns" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${items.join("")}</div>`;
    }

    const chips = (sec.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
    const chipsHtml = chips.length ? `<div class="meta">${chips.join("")}</div>` : "";

    return (
      this._sectionHeader(sec) +
      `<div class="trow num"><b>${pctStr !== "" ? esc(pctStr) + "%" : ""}</b><div class="segs"><div>${lineStr.split(" · ").map((p) => `<span>${esc(p)}</span>`).join(" ")}</div></div></div>` +
      `<div class="track"><div class="fill" style="width:${pctNum}%;background:${barColor}"></div></div>` +
      btnsHtml +
      chipsHtml
    );
  }

  _renderAgenda(sec) {
    const groups = Array.isArray(sec.groups) ? sec.groups : [];
    const blocks = [];

    for (const g of groups) {
      if (!g) continue;
      const raw = g.text_t ? this._tv(g.text_t) : "";
      const rawLines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const lines = [];
      let extraMore = 0;
      for (const line of rawLines) {
        const moreM = /^\+(\d+) More$/.exec(line);
        if (moreM) extraMore += Number(moreM[1]);
        else lines.push(line);
      }

      if (!lines.length && !extraMore) {
        const whenHtml = g.label ? `<span class="when">${esc(g.label)}</span>` : "";
        blocks.push(`<div class="li muted">${whenHtml}<span class="what">Nothing Scheduled</span></div>`);
        continue;
      }

      const max = typeof g.max === "number" && g.max >= 0 ? g.max : lines.length;
      const shown = lines.slice(0, max);
      const parsed = shown.map((line, idx) => {
        let when = "";
        let what = line;
        let tag = "";
        const dueM = /^Due:\s*(.*)$/i.exec(line);
        if (dueM) {
          when = "Due";
          what = dueM[1].trim();
        } else {
          const timeM = /^(\d{1,2}:\d{2}\s*[AP]M)\s+(.+)$/i.exec(line);
          if (timeM) {
            tag = timeM[1].trim();
            what = timeM[2].trim();
          }
        }
        if (idx === 0 && g.label) {
          when = g.label;
        }
        return { when, what, tag };
      });

      const anyWhen = parsed.some((r) => r.when);
      const rowsHtml = parsed
        .map((r) => {
          const whenHtml = anyWhen ? `<span class="when">${esc(r.when)}</span>` : "";
          const tagHtml = r.tag ? `<span class="tag num">${esc(r.tag)}</span>` : "";
          return `<div class="li">${whenHtml}<span class="what">${esc(r.what)}</span>${tagHtml}</div>`;
        })
        .join("");

      let moreHtml = "";
      const rem = (lines.length - shown.length) + extraMore;
      if (rem > 0) {
        const suffix = g.more_suffix ? " " + g.more_suffix : " More";
        moreHtml = `<div class="sub">+${rem}${esc(suffix)}</div>`;
      }
      blocks.push(rowsHtml + moreHtml);
    }

    return this._sectionHeader(sec) + blocks.join(`<div class="sep"></div>`);
  }

  _pkgDayLabel(dueDate, today) {
    if (!dueDate) return { label: "", late: false };
    const diff = dayDiff(today, dueDate);
    if (diff < 0) return { label: "Late", late: true };
    if (diff === 0) return { label: "Today", late: false };
    if (diff === 1) return { label: "Tomorrow", late: false };
    if (diff <= 6) return { label: DAYS_FULL[dueDate.getDay()], late: false };
    return { label: `${MONTHS_SHORT[dueDate.getMonth()]} ${dueDate.getDate()}`, late: false };
  }

  _renderPackages(sec, idx, host) {
    const rawItems = (sec.entity && this._pkgItems[sec.entity]) || [];
    const open = rawItems.filter((it) => it && it.status === "needs_action");
    const more = open.length > 0 ? `${open.length} On The Way ›` : this._listState(sec.entity) || "Nothing On The Way";

    const now = new Date(Date.now());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const regular = [];
    const live = [];
    for (let i = 0; i < open.length; i++) {
      const it = open[i];
      const meta = parsePkgDesc(it.description);
      const dueDate = parseLocalDate(it.due);
      const entry = {
        idx: i,
        it,
        summary: String(it.summary || ""),
        dueDate,
        dueMs: dueDate ? dueDate.getTime() : Infinity,
        carrier: meta.carrier,
      };
      if (meta.live) live.push(entry);
      else regular.push(entry);
    }

    const byDue = (a, b) => (a.dueMs !== b.dueMs ? a.dueMs - b.dueMs : a.idx - b.idx);
    regular.sort(byDue);
    live.sort(byDue);

    // Several with the same name and no date are one line that opens the list
    const same = (r) => (r.dueDate ? 1 : regular.filter((x) => !x.dueDate && x.summary === r.summary).length);
    const lines = regular.filter((r) => same(r) < 2 || regular.find((x) => !x.dueDate && x.summary === r.summary) === r);
    const max = typeof sec.max === "number" && sec.max >= 0 ? sec.max : lines.length;
    const shown = lines.slice(0, max);
    const rest = lines.slice(max);
    const toggleExpand = () => {
      this._pkgExpanded[idx] = !this._pkgExpanded[idx];
      if (host && host.expandEl) {
        host.expandEl.hidden = !this._pkgExpanded[idx];
      }
      if (host && host.pkgCard && this._hass) {
        host.pkgCard.hass = this._hass;
      }
    };
    // Tapping one asks whether it came, with what is known about it
    const gotIt = ({ it, dueDate, carrier }) => {
      const facts = [dueDate ? `Expected ${dueDate.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}` : "", carrier].filter(Boolean).join(" · ");
      const description = String(it.description || "").replace(/^[^\n]*/, (l) => ["Delivered", ...l.split(" · ").slice(1)].join(" · ")).replace(/^Status: .*$/m, "Status: Delivered");
      return this._regAction({ action: "perform", service: "todo.update_item", data: { entity_id: sec.entity, item: it.uid, status: "completed", description }, confirm: `${it.summary}${facts ? `\n${facts}` : ""}\n\nDid it arrive?`, yes: "Got It", no: "Not Yet", toast: "Marked Received" });
    };

    const parts = [];
    for (const r of shown) {
      const dl = this._pkgDayLabel(r.dueDate, today);
      const whenStyle = dl.late ? ' style="color:var(--warn)"' : "";
      const what = r.summary.replace(/\s*\(Amazon\)\s*$/i, "").trim();
      const tagHtml = r.carrier ? `<span class="tag">${esc(r.carrier)}</span>` : "";
      const many = same(r);
      parts.push(
        `<div class="li"${many > 1 ? this._regAction(null, null, toggleExpand) : gotIt(r)}><span class="when"${whenStyle}>${esc(dl.label)}</span><span class="what">${esc(what)}</span>${many > 1 ? `<span class="tag">${many} ›</span>` : tagHtml}</div>`
      );
    }

    if (rest.length > 0) {
      const counts = [];
      const byLabel = new Map();
      for (const r of rest) {
        const dl = this._pkgDayLabel(r.dueDate, today);
        const key = dl.label || "";
        let grp = byLabel.get(key);
        if (!grp) {
          grp = { label: key, count: 0 };
          byLabel.set(key, grp);
          counts.push(grp);
        }
        grp.count++;
      }
      const subText = counts
        .map((g, gi) => {
          if (gi === 0) return g.label ? `+${g.count} More ${g.label}` : `+${g.count} More`;
          return g.label ? `${g.count} ${g.label}` : `${g.count} Undated`;
        })
        .join(" · ");
      parts.push(`<div class="sub">${esc(subText)}</div>`);
    }

    if (live.length > 0) {
      if (parts.length > 0) parts.push(`<div class="sep"></div>`);
      for (const r of live) {
        // A bare weekday only means something inside the coming week
        const far = r.dueDate ? dayDiff(today, r.dueDate) : 0;
        const tag = !r.dueDate ? "" : far >= 0 && far < 7 ? DAYS_SHORT[r.dueDate.getDay()] : this._pkgDayLabel(r.dueDate, today).label;
        const what = `${r.summary} · Bring In On Arrival`;
        const tagHtml = tag ? `<span class="tag">${esc(tag)}</span>` : "";
        parts.push(
          `<div class="li"${gotIt(r)}><span class="when" style="color:var(--info)">Live</span><span class="what">${esc(what)}</span>${tagHtml}</div>`
        );
      }
    }

    const head = this._sectionHeader(sec, more, toggleExpand);
    return head + parts.join("");
  }

  _renderCameras(sec) {
    const states = (this._hass && this._hass.states) || {};
    const bucket = Math.floor(Date.now() / CAM_REFRESH_MS);
    const cams = [];
    for (const item of sec.items || []) {
      if (!item) continue;
      const st = item.entity ? states[item.entity] : null;
      const pic = st && st.attributes && st.attributes.entity_picture;
      const offline = !st || st.state === "unavailable" || !pic;
      const label = offline ? `${item.name || ""} · Offline` : item.name || "";
      const bgStyle = offline
        ? ""
        : ` style="background-image:linear-gradient(to top,rgba(14,17,19,.75) 0%,rgba(14,17,19,0) 55%),url('${escCssUrl(`${pic}&t=${bucket}`)}');background-size:cover;background-position:center"`;
      const act = item.entity ? this._regAction({ action: "more-info", entity: item.entity }) : "";
      cams.push(`<div class="cam${offline ? " offline" : ""}"${bgStyle}${act}><span>${esc(label)}</span></div>`);
    }
    return this._sectionHeader(sec) + `<div class="cams">${cams.join("")}</div>`;
  }

  _renderPhotos(sec) {
    const states = (this._hass && this._hass.states) || {};
    const bucket = Math.floor(Date.now() / CAM_REFRESH_MS);
    const rawCols = Number(sec.columns);
    const cols = Number.isFinite(rawCols) && rawCols >= 1 ? Math.floor(rawCols) : 2;
    const colsSm = cols === 4 ? 2 : 1;
    const cards = [];
    let feature = Boolean(sec.feature); // the first photo is shown large, with its rows beside it

    for (const item of sec.items || []) {
      if (!this._isShown(item)) continue;
      const st = item.entity ? states[item.entity] : null;
      const pic = st && st.attributes && st.attributes.entity_picture;
      const photoAllowed = item.photo_show_t ? this._truthy(item.photo_show_t) : true;
      const showPhoto = Boolean(photoAllowed && st && st.state !== "unavailable" && pic);

      const tap = item.tap !== undefined && item.tap !== null
        ? withFallbackEntity(item.tap, item.entity)
        : (item.entity ? { action: "more-info", entity: item.entity } : null);
      const hold = withFallbackEntity(item.hold, item.entity);
      const act = this._regAction(tap, hold);

      let picHtml;
      if (showPhoto) {
        const sep = String(pic).includes("?") ? "&" : "?";
        const picUrl = `${pic}${sep}t=${bucket}`;
        picHtml = `<div class="photo-img" style="background-image:url('${escCssUrl(picUrl)}');background-size:cover;background-position:center"${act}></div>`;
      } else {
        const phIcon = item.icon || "mdi:image-outline";
        picHtml = `<div class="photo-img photo-ph"${act}><ha-icon icon="${esc(phIcon)}"></ha-icon></div>`;
      }

      const rawTone = typeof item.tone === "string" ? item.tone.trim().toLowerCase() : "";
      const toneColor = CHART_COLORS[rawTone] || "var(--muted)";
      const title = item.title_t ? this._tv(item.title_t) : "";
      const caption = item.caption_t ? this._tv(item.caption_t) : "";
      const sub = item.sub_t ? this._tv(item.sub_t) : "";

      const lines = [];
      if (title) {
        const ico = item.icon
          ? `<ha-icon icon="${esc(item.icon)}" style="color:${toneColor}"></ha-icon>`
          : "";
        lines.push(`<div class="photo-title">${ico}<b>${esc(title)}</b></div>`);
      }
      if (caption) {
        lines.push(`<div class="photo-cap">${esc(caption)}</div>`);
      }
      if (sub) {
        lines.push(`<div class="photo-sub">${esc(sub)}</div>`);
      }
      for (const r of item.rows || []) {
        if (!r || !this._isShown(r)) continue;
        lines.push(`<div class="li"><span class="when">${esc(r.label || "")}</span><span class="what">${esc(r.text_t ? this._tv(r.text_t) : "")}</span></div>`);
      }
      const bodyHtml = lines.length ? `<div class="photo-body">${lines.join("")}</div>` : "";
      cards.push(`<div class="photo${feature ? " feature" : ""}">${picHtml}${bodyHtml}</div>`);
      feature = false;
    }

    return this._sectionHeader(sec) + `<div class="photos" style="--cols:${cols};--cols-sm:${colsSm}">${cards.join("")}</div>`;
  }

  // The forecast for today only covers the hours left, so its high drops in the evening. `today` names a sensor that keeps the day's real high and low.
  _dailyList(sec) {
    const list = (sec.entity && this._forecasts[sec.entity]) || [], a = ((sec.today && this._hass && (this._hass.states || {})[sec.today]) || {}).attributes || {};
    return list.map((d) => {
      const dt = a.day ? parseLocalDate(d.datetime) : null;
      const same = dt && a.day === `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      return same && Number.isFinite(a.high) ? { ...d, temperature: a.high, templow: Number.isFinite(a.low) ? a.low : d.templow } : d;
    });
  }

  _renderWeather(sec) {
    const list = this._dailyList(sec);
    const days = list.slice(0, 5).map((d) => {
      const dt = parseLocalDate(d.datetime);
      const dayLabel = dt ? DAYS_SHORT[dt.getDay()] : "";
      // A daily forecast is about the day: some sources say clear-night for a sunny one.
      const cond = String(d.condition || "").toLowerCase();
      const ico = WEATHER_ICONS[cond === "clear-night" ? "sunny" : cond] || "mdi:weather-cloudy";
      const hi = d.temperature !== undefined && d.temperature !== null && Number.isFinite(Number(d.temperature))
        ? `${Math.round(Number(d.temperature))}°`
        : "—";
      const lo = d.templow !== undefined && d.templow !== null && Number.isFinite(Number(d.templow))
        ? `${Math.round(Number(d.templow))}°`
        : "";
      return `<div>${esc(dayLabel)}<ha-icon icon="${esc(ico)}"></ha-icon><b>${esc(hi)}</b>${esc(lo)}</div>`;
    });
    const act = sec.entity ? this._regAction({ action: "more-info", entity: sec.entity }) : "";
    return this._sectionHeader(sec) + `<div class="days num"${act}>${days.join("")}</div>`;
  }

  _renderAnimals(sec) {
    const ok = sec.ok_t ? this._truthy(sec.ok_t) : true;
    const summary = sec.summary_t ? this._tv(sec.summary_t) : "";
    const tag = sec.tag_t ? this._tv(sec.tag_t) : "";
    const dotCol = ok ? "var(--good)" : "var(--warn)";
    const tagHtml = tag ? `<span class="tag">${esc(tag)}</span>` : "";
    const mainRow =
      `<div class="li">` +
      `<span class="dot" style="align-self:center;--c:${dotCol}"></span>` +
      `<span class="what">${esc(summary)}</span>` +
      tagHtml +
      `</div>`;

    const rawProb = sec.problems_t ? this._tv(sec.problems_t) : "";
    const probLines = rawProb.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const probMax = typeof sec.max === "number" && sec.max >= 0 ? sec.max : probLines.length;
    const probMore = probLines.length > probMax
      ? `<div class="sub"${this._regAction(sec.tap)}>+${probLines.length - probMax} More ›</div>`
      : "";
    const probRows = probLines
      .slice(0, probMax)
      .map((line) => {
        const parts = line.split("|").map((s) => s.trim());
        const name = parts[0] || "";
        const text = parts[1] || "";
        const navPath = parts[2] || "";
        const label = [name, text].filter(Boolean).join(" · ");
        const act = navPath ? this._regAction({ action: "navigate", path: navPath }) : "";
        return (
          `<div class="li"${act}>` +
          `<span class="dot" style="align-self:center;--c:var(--warn)"></span>` +
          `<span class="what">${esc(label)}</span>` +
          `</div>`
        );
      })
      .join("");

    const chips = (sec.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
    const chipsHtml = chips.length ? `<div class="pets">${chips.join("")}</div>` : "";

    return this._sectionHeader(sec) + mainRow + probRows + probMore + chipsHtml;
  }

  _renderPlant() {
    if (!this._sceneEl) return;
    if (window.SceneHolidays) window.SceneHolidays(this._sceneEl.firstChild, "terrarium", this._config, this._hass);
    const sec = this._config.sections.find((x) => x && x.type === "todo" && x.check !== false);
    const all = (sec && this._pkgItems[sec.entity]) || [];
    const done = all.filter((it) => it && it.status === "completed").length;
    const key = `${done}/${all.length}`;
    if (key === this._plantKey) return;
    this._plantKey = key;
    this._sceneEl.querySelector(".plant").innerHTML = plantSvg(done, all.length - done);
  }

  // A to-do list: tap a line to check it off, tap again to undo. `check: false` shows it read only.
  _renderTodo(sec) {
    const all = this._pkgItems[sec.entity];
    if (!all) return this._sectionHeader(sec, "") + `<div class="li muted"><span class="what">${this._listState(sec.entity)}</span></div>`;
    const canCheck = sec.check !== false;
    const now = new Date(Date.now());
    const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const today = key(now);
    const open = all.filter((it) => it && it.status !== "completed");
    if (sec.sort === "due") open.sort((a, b) => String(a.due || "9999").localeCompare(String(b.due || "9999")));
    if (this._sceneEl) open.sort((a, b) => dayPart(a) - dayPart(b));
    const done = canCheck ? all.filter((it) => it && it.status === "completed") : [];
    const max = Number(sec.max) > 0 ? Number(sec.max) : 8;
    const line = (it, isDone) => {
      const due = String(it.due || "");
      const day = due.slice(0, 10);
      let tag = "";
      let late = false;
      let what = it.summary;
      if (!isDone && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
        const [y, m, d] = day.split("-").map(Number);
        const t = /T(\d{2}):(\d{2})/.exec(due);
        const clock = t ? `${Number(t[1]) % 12 || 12}${t[2] === "00" ? "" : ":" + t[2]} ${Number(t[1]) < 12 ? "AM" : "PM"}` : "";
        late = day < today;
        tag = late ? "Late" : day === today ? clock || "Today" : `${DAYS_FULL[new Date(y, m - 1, d).getDay()].slice(0, 3)} ${m}/${d}`;
        if (this._sceneEl && !late && day !== today) what = dropRowDate(what, y, m, d);
      }
      const act = canCheck && it.uid ? this._regAction(null, null, () => this._toggleTodo(sec.entity, it)) : "";
      const box = canCheck ? `<ha-icon class="box" icon="${isDone ? (this._sceneEl ? "mdi:leaf-circle" : "mdi:check-circle") : "mdi:circle-outline"}"></ha-icon>` : "";
      const aria = act ? ` aria-pressed="${isDone}"` : "";
      return `<div class="li todo${isDone ? " done" : ""}${late ? " late" : ""}"${act}${aria}>${box}<span class="what">${esc(what)}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ""}</div>`;
    };
    const shown = open.slice(0, max);
    const rest = open.length - shown.length;
    const more = sec.more || (canCheck ? (open.length ? `${open.length} Left ›` : "All Done ›") : "");
    return (
      this._sectionHeader(sec, more) +
      (open.length ? shown.map((it) => line(it, false)).join("") : `<div class="li muted"><span class="what">${esc(sec.empty || "Nothing To Do")}</span></div>`) +
      (rest > 0 ? `<div class="sub">+${rest} More</div>` : "") +
      done.slice(0, max).map((it) => line(it, true)).join("")
    );
  }

  _toggleTodo(entity, it) {
    const to = it.status === "completed" ? "needs_action" : "completed";
    const from = it.status;
    it.status = to;
    this._pkgVersion++;
    this._requestRender(false);
    return Promise.resolve()
      .then(() => this._hass.callService("todo", "update_item", { entity_id: entity, item: it.uid, status: to }))
      .then(() => this._fetchPackages(entity))
      .catch((err) => {
        it.status = from;
        this._pkgVersion++;
        this._requestRender(true);
        this._toast("Failed: " + ((err && err.message) || "Unknown error"));
      });
  }

  _renderRows(sec) {
    const rows = (sec.rows || [])
      .filter((r) => this._isShown(r))
      .map((r) => {
        const when = r.label || "";
        const what = r.text_t ? this._tv(r.text_t) : "";
        const tag = r.tag_t ? this._tv(r.tag_t) : "";
        const act = this._regAction(r.tap, r.hold);
        const whenHtml = when ? `<span class="when">${esc(when)}</span>` : "";
        const tagHtml = tag ? `<span class="tag">${esc(tag)}</span>` : "";
        return `<div class="li${sec.wide_labels ? " wide" : ""}"${act}>${whenHtml}<span class="what">${esc(what)}</span>${tagHtml}</div>`;
      })
      .join("");
    return this._sectionHeader(sec) + rows;
  }

  _renderStats(sec) {
    const items = (sec.items || []).filter((it) => this._isShown(it));
    const n = Math.max(1, items.length);
    const cells = items
      .map((it) => {
        const sub = it.sub_t ? this._tv(it.sub_t) : "";
        return (
          `<div class="stat${it.lead ? " lead" : ""}"${this._regAction(it.tap, it.hold)}>` +
          `<span>${esc(it.label || "")}</span><b class="num">${esc(it.text_t ? this._tv(it.text_t) : "")}</b>` +
          (sub ? `<i>${esc(sub)}</i>` : "") +
          `</div>`
        );
      })
      .join("");
    return this._sectionHeader(sec) + `<div class="stats" style="--n:${n};--ns:${n === 4 ? 2 : Math.min(3, n)}">${cells}</div>`;
  }

  // Items in order: front left, front right, rear left, rear right.
  _renderVehicle(sec) {
    const tone = { green: "var(--good)", amber: "var(--warn)", red: "var(--bad)" };
    const items = (sec.items || []).slice(0, 4);
    const cols = items.map((it) => tone[(it.tone_t ? this._tv(it.tone_t) : "").toLowerCase()] || "#56616b");
    const wheel = (x, y, i) => `<rect x="${x}" y="${y}" width="13" height="34" rx="5" fill="${cols[i] || "#56616b"}"/>`;
    const svg =
      `<svg viewBox="0 0 118 224" role="img" aria-label="${esc(sec.title || "Vehicle")}">` +
      wheel(8, 38, 0) + wheel(97, 38, 1) + wheel(8, 156, 2) + wheel(97, 156, 3) +
      `<rect x="17" y="6" width="84" height="212" rx="20" fill="#2a333b" stroke="#414d58" stroke-width="2"/>` +
      `<path d="M27 58 Q59 44 91 58 L86 80 Q59 72 32 80 Z" fill="#11161a"/>` +
      `<rect x="32" y="84" width="54" height="36" rx="6" fill="#36414b"/>` +
      `<rect x="30" y="124" width="58" height="8" rx="3" fill="#11161a"/>` +
      `<rect x="25" y="138" width="68" height="72" rx="8" fill="#171c21" stroke="#414d58" stroke-width="1.5"/>` +
      `<path d="M39 146V202M59 146V202M79 146V202" stroke="#2a333b" stroke-width="2"/>` +
      `<rect x="24" y="10" width="16" height="6" rx="3" fill="#f0e6c0"/><rect x="78" y="10" width="16" height="6" rx="3" fill="#f0e6c0"/>` +
      `</svg>`;
    const cells = items
      .map((it, i) =>
        `<div class="vt ${i % 2 ? "r" : "l"}" style="--tc:${cols[i]};grid-row:${i < 2 ? 1 : 2}"${this._regAction(withFallbackEntity(it.tap, it.entity), it.hold)}>` +
        `<span>${esc(it.name || "")}</span><b class="num">${esc(it.state_t ? this._tv(it.state_t) : "")}</b></div>`)
      .join("");
    return this._sectionHeader(sec) + `<div class="veh">${svg}${cells}</div>`;
  }

  _renderChipsSection(sec) {
    const chips = (sec.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
    return this._sectionHeader(sec) + `<div class="pets">${chips.join("")}</div>`;
  }

  _renderChart(sec, idx) {
    let entry = this._charts.get(idx);
    if (!entry && this._hass) {
      entry = this._fetchChart(idx, sec, false);
    }
    const head = this._sectionHeader(sec);
    if (!entry || entry.status === "loading") {
      return head + `<div class="chart-state">Loading…</div>`;
    }
    if (entry.status === "error") {
      return head + `<div class="chart-state">Couldn't Load History</div>`;
    }
    if (entry.status === "empty") {
      return head + `<div class="chart-state">No Data Yet</div>`;
    }

    const series = Array.isArray(sec.series) ? sec.series : [];
    const seriesPts = sec.smooth ? (entry.seriesPts || []).map((p) => smoothPts(p, entry.t0, entry.t1)) : entry.seriesPts || [];
    const unit = typeof sec.unit === "string" ? sec.unit : "";
    const hours = entry.hours || 24;
    const t0 = entry.t0;
    const t1 = entry.t1 > t0 ? entry.t1 : t0 + 1;

    let dataMin = Infinity;
    let dataMax = -Infinity;
    for (let si = 0; si < seriesPts.length; si++) {
      const pts = seriesPts[si];
      for (let k = 0; k < pts.length; k++) {
        const v = pts[k][1];
        if (v < dataMin) dataMin = v;
        if (v > dataMax) dataMax = v;
      }
    }
    if (!Number.isFinite(dataMin) || !Number.isFinite(dataMax)) {
      return head + `<div class="chart-state">No Data Yet</div>`;
    }

    const hasMin = typeof sec.min === "number" && Number.isFinite(sec.min);
    const hasMax = typeof sec.max === "number" && Number.isFinite(sec.max);
    let yMin;
    let yMax;
    if (hasMin && hasMax) {
      yMin = sec.min;
      yMax = sec.max > sec.min ? sec.max : sec.min + 1;
    } else if (hasMin) {
      yMin = sec.min;
      const span = Math.max(0, dataMax - yMin);
      yMax = dataMax + span * 0.05;
      if (yMax - yMin < 1) yMax = yMin + 1;
    } else if (hasMax) {
      yMax = sec.max;
      const span = Math.max(0, yMax - dataMin);
      yMin = dataMin - span * 0.05;
      if (yMax - yMin < 1) yMin = yMax - 1;
    } else {
      const span = dataMax - dataMin;
      const pad = span * 0.05;
      yMin = dataMin - pad;
      yMax = dataMax + pad;
      if (yMax - yMin < 1) {
        const mid = (yMin + yMax) / 2;
        yMin = mid - 0.5;
        yMax = mid + 0.5;
      }
    }

    // Draw at the section's real pixel width so axis text stays the same size on a phone and a tablet.
    const host = this._sectionHosts && this._sectionHosts[idx];
    const hostEl = host && (host.el || host);
    const hostW = hostEl && hostEl.clientWidth ? hostEl.clientWidth - 34 : 0;
    const W = Math.max(260, Math.min(1200, hostW || 600));
    const H = 180;
    const padL = 48;
    const padR = 10;
    const padT = 14;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const mapX = (t) => padL + ((t - t0) / (t1 - t0)) * plotW;
    const mapY = (v) => {
      const clamped = Math.max(yMin, Math.min(yMax, v));
      return padT + plotH - ((clamped - yMin) / (yMax - yMin)) * plotH;
    };
    const fmtC = (n) => Number(n.toFixed(1));

    const yLevels = [
      { v: yMax, y: padT, lbl: `${Math.round(yMax)}${/^[%°]/.test(unit) ? "" : " "}${unit}` },
      { v: (yMin + yMax) / 2, y: padT + plotH / 2, lbl: `${Math.round((yMin + yMax) / 2)}` },
      { v: yMin, y: padT + plotH, lbl: `${Math.round(yMin)}` },
    ];
    const gridHtml = yLevels
      .map(
        (lv) =>
          `<line class="chart-grid" x1="${padL}" y1="${fmtC(lv.y)}" x2="${W - padR}" y2="${fmtC(lv.y)}"/>` +
          `<text class="chart-ylbl" x="${padL - 8}" y="${fmtC(lv.y)}" text-anchor="end" dominant-baseline="middle">${esc(lv.lbl)}</text>`
      )
      .join("");

    const xMarks = [
      { ts: t0, x: padL, anchor: "start" },
      { ts: (t0 + t1) / 2, x: padL + plotW / 2, anchor: "middle" },
      { ts: t1, x: W - padR, anchor: "end" },
    ];
    const xLblHtml = xMarks
      .map(
        (xm) =>
          `<text class="chart-xlbl" x="${fmtC(xm.x)}" y="${H - 6}" text-anchor="${xm.anchor}">${esc(fmtChartTime(xm.ts, hours))}</text>`
      )
      .join("");

    const seriesMeta = series.map((s, si) => {
      const rawCol = s && typeof s.color === "string" ? s.color.trim().toLowerCase() : "";
      const colKey = Object.prototype.hasOwnProperty.call(CHART_COLORS, rawCol)
        ? rawCol
        : CHART_COLOR_CYCLE[si % CHART_COLOR_CYCLE.length];
      return {
        name: (s && s.name) || (s && s.entity) || "",
        color: CHART_COLORS[colKey],
        pts: seriesPts[si] || [],
      };
    });

    const pathsHtml = seriesMeta
      .map((sm, si) => {
        const pts = sm.pts;
        if (!pts.length) return "";
        let d = `M ${fmtC(mapX(pts[0][0]))} ${fmtC(mapY(pts[0][1]))}`;
        for (let k = 1; k < pts.length; k++) {
          const xk = fmtC(mapX(pts[k][0]));
          const yPrev = fmtC(mapY(pts[k - 1][1]));
          const yk = fmtC(mapY(pts[k][1]));
          d += sec.smooth ? ` L ${xk} ${yk}` : ` L ${xk} ${yPrev} L ${xk} ${yk}`;
        }
        const last = pts[pts.length - 1];
        if (last[0] < t1 || pts.length === 1) {
          d += ` L ${fmtC(mapX(t1))} ${fmtC(mapY(last[1]))}`;
        }
        return `<path class="chart-line" data-series="${si}" d="${d}" fill="none" stroke="${sm.color}"/>`;
      })
      .join("");

    const svgHtml =
      `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(sec.title || "Chart")}">` +
      gridHtml +
      pathsHtml +
      xLblHtml +
      `</svg>`;

    const legendHtml =
      `<div class="chart-leg">` +
      seriesMeta
        .map((sm) => {
          const raw = (entry.seriesPts || [])[seriesMeta.indexOf(sm)] || [];
          const latest = raw.length ? raw[raw.length - 1][1] : NaN;
          return (
            `<span class="chart-leg-item">` +
            `<span class="dot" style="--c:${sm.color}"></span>` +
            `<span class="chart-leg-name">${esc(sm.name)}</span>` +
            `<b class="chart-leg-val num">${esc(fmtChartVal(latest, unit))}</b>` +
            `</span>`
          );
        })
        .join("") +
      `</div>`;

    return head + svgHtml + legendHtml;
  }

  _renderDaybars(sec, idx) {
    let entry = this._charts.get(idx);
    if (!entry && this._hass) {
      entry = this._fetchDaybars(idx, sec, false);
    }
    const head = this._sectionHeader(sec);
    if (!entry || entry.status === "loading") {
      return head + `<div class="chart-state">Loading…</div>`;
    }
    if (entry.status === "error") {
      return head + `<div class="chart-state">Couldn't Load History</div>`;
    }

    const days = entry.days || 14;
    const hours = Array.isArray(entry.hours) ? entry.hours : [];
    const maxVal = hours.reduce((m, v) => (v > m ? v : m), 0);
    if (entry.status === "empty" || !hours.length || maxVal <= 0) {
      return head + `<div class="chart-state">${esc(`None In The Last ${days} Days`)}</div>`;
    }

    const rawCol = typeof sec.color === "string" ? sec.color.trim().toLowerCase() : "";
    const barColor = Object.prototype.hasOwnProperty.call(CHART_COLORS, rawCol)
      ? CHART_COLORS[rawCol]
      : CHART_COLORS.blue;

    const host = this._sectionHosts && this._sectionHosts[idx];
    const hostEl = host && (host.el || host);
    const hostW = hostEl && hostEl.clientWidth ? hostEl.clientWidth - 34 : 0;
    const W = Math.max(260, Math.min(1200, hostW || 600));
    const H = 170;
    const padL = 14;
    const padR = 14;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;
    const slotW = plotW / days;
    const gap = Math.max(2, Math.min(8, slotW * 0.24));
    const barW = Math.max(2, slotW - gap);
    const showVal = slotW >= 21;
    const yMax = Math.max(1, maxVal);
    const fmtC = (n) => Number(n.toFixed(1));

    const startDt = new Date(entry.startMs);
    const y0 = startDt.getFullYear();
    const m0 = startDt.getMonth();
    const d0 = startDt.getDate();

    const barsHtml = [];
    const valsHtml = [];
    const xLblHtml = [];
    for (let i = 0; i < days; i++) {
      const v = hours[i] || 0;
      const x = padL + i * slotW + gap / 2;
      const cx = x + barW / 2;
      const isToday = i === days - 1;
      if (v <= 0) {
        barsHtml.push(
          `<rect class="daybar-bar daybar-zero" data-day="${i}" x="${fmtC(x)}" y="${fmtC(baseY - 2)}" width="${fmtC(barW)}" height="2" rx="1" ry="1" fill="var(--line)"/>`
        );
      } else {
        const h = Math.max(2, (v / yMax) * plotH);
        const y = baseY - h;
        const r = fmtC(Math.min(4, barW / 2, h / 2));
        const opAttr = isToday ? "" : ` fill-opacity="0.8"`;
        barsHtml.push(
          `<rect class="daybar-bar${isToday ? " daybar-today" : ""}" data-day="${i}" x="${fmtC(x)}" y="${fmtC(y)}" width="${fmtC(barW)}" height="${fmtC(h)}" rx="${r}" ry="${r}" fill="${barColor}"${opAttr}/>`
        );
        if (showVal && v >= 0.05) {
          valsHtml.push(
            `<text class="daybar-val" x="${fmtC(cx)}" y="${fmtC(y - 5)}" text-anchor="middle">${esc(fmtChartVal(v, ""))}</text>`
          );
        }
      }
      const dt = new Date(y0, m0, d0 + i);
      const dow = dt.getDay();
      xLblHtml.push(
        `<text class="chart-xlbl" x="${fmtC(cx)}" y="${fmtC(baseY + 14)}" text-anchor="middle">${DAYS_INIT[dow]}</text>`
      );
      if (i === 0 || dow === 1) {
        const dateLbl = `${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}`;
        xLblHtml.push(
          `<text class="daybar-date" x="${fmtC(cx)}" y="${fmtC(baseY + 28)}" text-anchor="middle">${esc(dateLbl)}</text>`
        );
      }
    }

    const svgHtml =
      `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(sec.title || "Chart")}">` +
      barsHtml.join("") +
      valsHtml.join("") +
      xLblHtml.join("") +
      `</svg>`;

    // A few minutes is driving past, not being there
    const thereDays = hours.filter((h) => h >= 0.25);
    const daysThere = thereDays.length;
    const avg = daysThere > 0 ? thereDays.reduce((a, b) => a + b, 0) / daysThere : 0;
    const subHtml = `<div class="daybar-sub num">${esc(`Avg ${fmtChartVal(avg, "")} hr On Days There · ${daysThere} Of ${days} Days`)}</div>`;

    return head + svgHtml + subHtml;
  }

  _render() {
    if (!this._domReady || !this._config) return;
    this._actions = [];

    this._renderPlant();
    this._renderHero();
    this._syncAskBox();

    const parent = this._duoEl || this._wrapEl;
    let prevNode = this._duoEl ? null : this._askHostEl;
    for (let i = 0; i < this._config.sections.length; i++) {
      const sec = this._config.sections[i];
      const host = this._sectionHosts[i];
      if (!sec || !host) continue;
      if (!this._isShown(sec)) {
        if (host.el.parentNode === parent) {
          parent.removeChild(host.el);
        }
        continue;
      }
      host.el.hidden = false;
      if (host.el.parentNode !== parent || host.el.previousSibling !== prevNode) {
        parent.insertBefore(host.el, prevNode ? prevNode.nextSibling : parent.firstChild);
      }
      prevNode = host.el;
      if (sec.type === "packages") {
        host.summaryEl.innerHTML = this._renderPackages(sec, i, host);
        host.expandEl.hidden = !this._pkgExpanded[i];
      } else if (sec.type === "card") {
        const hasHead = Boolean(sec.title || (sec.more_t ? this._tv(sec.more_t) : sec.more));
        if (!hasHead) {
          host.headEl.hidden = true;
          if (host.lastHeadHtml !== "") {
            host.headEl.innerHTML = "";
            host.lastHeadHtml = "";
          }
        } else {
          host.headEl.hidden = false;
          const headHtml = this._sectionHeader(sec);
          if (headHtml !== host.lastHeadHtml) {
            host.headEl.innerHTML = headHtml;
            host.lastHeadHtml = headHtml;
          }
        }
      } else {
        let html = "";
        if (sec.type === "tiles") html = this._renderTiles(sec);
        else if (sec.type === "truck") html = this._renderTruck(sec);
        else if (sec.type === "agenda") html = this._renderAgenda(sec);
        else if (sec.type === "cameras") html = this._renderCameras(sec);
        else if (sec.type === "photos") html = this._renderPhotos(sec);
        else if (sec.type === "weather") html = this._renderWeather(sec);
        else if (sec.type === "animals") html = this._renderAnimals(sec);
        else if (sec.type === "rows") html = this._renderRows(sec);
        else if (sec.type === "todo") html = this._renderTodo(sec);
        else if (sec.type === "stats") html = this._renderStats(sec);
        else if (sec.type === "vehicle") html = this._renderVehicle(sec);
        else if (sec.type === "chips") html = this._renderChipsSection(sec);
        else if (sec.type === "chart") html = this._renderChart(sec, i);
        else if (sec.type === "daybars") html = this._renderDaybars(sec, i);
        host.el.innerHTML = html;
      }
    }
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
  --purple: #b48ead;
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
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 14px;
}
.wrap > * { grid-column: span 12; min-width: 0; }
@media (min-width: 720px) {
  .c6 { grid-column: span 6; }
  .c4 { grid-column: span 4; }
  .c8 { grid-column: span 8; }
}
.num { font-variant-numeric: tabular-nums; }
h2 > ha-icon { --mdc-icon-size: 18px; width: 18px; height: 18px; display: inline-flex; color: var(--good); }
:host(.terrarium) { --bg: #0c1510; --surface: #14211a; --line: #263b2e; --text: #f0f4e8; --muted: #9db098; --good: #84cc7e; --on: #f3c969; --info: #8ccab4; background: linear-gradient(#0c1510, #0f1a13); }
:host(.terrarium) :is(.chip, .t, .btn) { background: #101b15; }
:host(.terrarium) .t:not(.on) .ico { background: #22352a; color: #a9c4a2; }
:host(.terrarium) .ask-host { --card-background-color: var(--surface); --ha-card-background: var(--surface); --ha-card-border-radius: 18px; --divider-color: var(--line); --primary-color: var(--good); --text-primary-color: #0c1510; --secondary-background-color: #101b15; --primary-text-color: var(--text); --secondary-text-color: var(--muted); }
:host(.terrarium) .track { background: #26392d; }
:host(.terrarium) h2 { font-size: 15px; letter-spacing: 0; text-transform: none; color: var(--text); }
:host(.terrarium) .hero { background: radial-gradient(120% 140% at 0% 0%, #234632 0%, var(--surface) 62%); }
:host(.terrarium) .eyebrow { letter-spacing: 0; text-transform: none; font-size: 13px; }
:host(.terrarium) .big { text-wrap: balance; }
@media (max-width: 479px) { :host(.terrarium) .big:not(.one) { font-size: clamp(22px, 6.2vw, 30px); } }
:host(.terrarium) .duo { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
@media (min-width: 720px) {
  :host(.terrarium) .duo { display: block; columns: 2; column-gap: 14px; }
  :host(.terrarium) .duo > * { break-inside: avoid; margin: 0 0 14px; }
}
:host(.terrarium) :is(.li.todo, .pkg-summary .li) .what { -webkit-line-clamp: 3; line-clamp: 3; }
:host(.terrarium) .tg { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
:host(.terrarium) .t .tx b { white-space: normal; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
:host(.terrarium) .chip[data-act] { min-height: 44px; padding-left: 14px; padding-right: 14px; align-content: center; border-radius: 22px; }
:host(.terrarium) [data-act] { cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .12s, filter .12s; }
:host(.terrarium) [data-act]:active { transform: scale(.97); filter: brightness(1.3); }
@media (prefers-reduced-motion: reduce) { :host(.terrarium) [data-act] { transition: none; } :host(.terrarium) [data-act]:active { transform: none; } }
.scene { border-radius: 24px; overflow: hidden; border: 1px solid var(--line); line-height: 0; }
.scene svg { display: block; width: 100%; height: auto; aspect-ratio: 400 / 150; min-height: 180px; }
.sway { animation: sway 9s ease-in-out infinite alternate; }
.leaf { animation: grow .7s ease-out; }
.iso { cursor: pointer; animation: crawl 74s linear infinite; }
.i1 { animation-delay: -30s; } .i2 { animation-duration: 96s; animation-delay: -22s; } .i3 { animation-duration: 60s; animation-delay: -48s; }
.legs { animation: legs .5s steps(2) infinite; }
.ball { display: none; }
.curled { animation-play-state: paused; }
.curled .walk { display: none; }
.curled .ball { display: block; animation: wobble .6s ease-out; transform-origin: 0 -8px; }
[data-pet] { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.cham { transition: filter 1.2s; }
.tongue { transform: scaleX(0); transform-origin: 40px -15px; }
.zap .tongue { animation: zap .8s ease-in-out; }
.scene:has(.zap) .fly { opacity: 0; transition: opacity .1s .35s; }
.fly { animation: buzz 7s ease-in-out infinite; transition: opacity 1s 2s; }
.look { animation: look 8s steps(1) infinite; }
.eyes { animation: blink 6s infinite; transform-origin: 0 -20px; }
.hop { animation: hop .8s cubic-bezier(.3, 0, .5, 1); }
@keyframes zap { 45%, 55% { transform: scaleX(1); } }
@keyframes buzz { 25% { transform: translate(7px, -6px); } 50% { transform: translate(-3px, -11px); } 75% { transform: translate(-8px, -3px); } }
@keyframes look { 35% { transform: translate(-2.600px, -1px); } 60% { transform: translate(-1.300px, 2px); } }
@keyframes blink { 0%, 94%, 100% { transform: none; } 97% { transform: scaleY(.12); } }
@keyframes hop { 20% { transform: scale(1.080, .86); } 55% { transform: translateY(-34px) scale(.95, 1.080); } 88% { transform: scale(1.080, .88); } }
@keyframes sway { from { transform: rotate(-2deg); } to { transform: rotate(3deg); } }
@keyframes grow { from { opacity: 0; transform: scale(.3); } }
@keyframes crawl { from { transform: translateX(-30px); } to { transform: translateX(430px); } }
@keyframes legs { to { transform: skewX(14deg); } }
@keyframes wobble { from { transform: rotate(-70deg); } 60% { transform: rotate(14deg); } }
@media (prefers-reduced-motion: reduce) { .sway, .leaf, .legs, .curled .ball, .fly, .look, .eyes, .hop { animation: none; } .iso { animation-play-state: paused; } }
.card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.card[hidden] { display: none; }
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
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  padding: 5px 11px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #12161a;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border-radius: 16px;
  flex-wrap: wrap;
  row-gap: 0;
}
.chip ha-icon {
  --mdc-icon-size: 14px;
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  flex: none;
}
.chip b { color: var(--text); font-weight: 700; }
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c, var(--good));
  flex: none;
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
.htop { display: flex; align-items: flex-start; gap: 16px; }
.big {
  font-size: clamp(30px, 7vw, 44px);
  line-height: 1.02;
  font-weight: 800;
  letter-spacing: -.03em;
}
.big.one { font-size: clamp(22px, 5vw, 32px); line-height: 1.12; letter-spacing: -.02em; }
.big.one ha-icon { --mdc-icon-size: .9em; color: var(--warn, #e9a94b); margin-right: .3em; vertical-align: -.08em; }
.wx { margin-left: auto; text-align: right; flex: none; }
.wx b { display: block; font-size: 30px; font-weight: 800; letter-spacing: -.02em; line-height: 1; }
.wx span { font-size: 12px; color: var(--muted); font-weight: 600; }
.need {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid #3d3322;
  background: #1c1810;
  font-size: 13px;
  font-weight: 600;
}
.need ha-icon {
  color: var(--warn);
  --mdc-icon-size: 18px;
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  flex: none;
}
.meta { display: flex; gap: 8px; flex-wrap: wrap; }
.ask-host[hidden] { display: none; }
/* toggles */
.tg {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  gap: 10px;
}
.t {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: #13171a;
  min-width: 0;
}
.t .ico {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  flex: none;
  background: #20262c;
  color: var(--muted);
}
.t .ico ha-icon {
  --mdc-icon-size: 18px;
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.t.on .ico {
  background: color-mix(in srgb, var(--on) 18%, transparent);
  color: var(--on);
}
.t.tone-green .ico {
  background: color-mix(in srgb, var(--good) 18%, transparent);
  color: var(--good);
}
.t.tone-amber .ico {
  background: color-mix(in srgb, var(--warn) 18%, transparent);
  color: var(--warn);
}
.t.tone-red .ico {
  background: color-mix(in srgb, var(--bad) 18%, transparent);
  color: var(--bad);
}
.t.tone-gray .ico {
  background: #20262c;
  color: var(--muted);
}
.t .tx { display: flex; flex-direction: column; line-height: 1.15; min-width: 0; }
.t .tx b {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.t .tx span { font-size: 12px; color: var(--muted); font-weight: 600; }
.t.on .tx span { color: var(--on); }
/* truck */
.trow { display: flex; align-items: baseline; gap: 10px; }
.trow b { font-size: 30px; font-weight: 800; letter-spacing: -.02em; }
/* the dot sits in each part's left padding and is clipped at the start of a line, so a wrap never leaves one dangling */
.segs { overflow: hidden; min-width: 0; font-size: 14px; color: var(--muted); font-weight: 600; }
.segs > div { display: flex; flex-wrap: wrap; margin-left: -16px; }
.segs span { position: relative; padding-left: 16px; }
.segs span::before { content: "·"; position: absolute; left: 6px; }
.track { height: 7px; border-radius: 999px; background: #242c33; overflow: hidden; }
.fill { height: 100%; border-radius: 999px; background: var(--good); }
.btns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 4px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: #13171a;
  font-size: 12px;
  font-weight: 700;
}
.btn ha-icon {
  --mdc-icon-size: 20px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  color: var(--muted);
}
.btn.active ha-icon { color: var(--info); }
/* lists */
.li {
  display: flex;
  gap: 12px;
  align-items: baseline;
  font-size: 14px;
  font-weight: 600;
  padding: 2px 0;
}
.li .when { width: 64px; flex: none; font-size: 12px; color: var(--muted); font-weight: 700; }
.li[data-act] { min-height: 40px; margin: -4px 0; align-items: center; }
h2[data-act] { padding: 12px 0; margin: -12px 0; }
.li.wide .when { width: 96px; }
.li .what { min-width: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; }
.li.muted .what { color: var(--muted); }
.li .tag { margin-left: auto; flex: 0 0 auto; max-width: 45%; text-align: right; font-size: 12px; color: var(--muted); font-weight: 700; }
.li.todo { align-items: center; min-height: 40px; }
.li.todo .box { --mdc-icon-size: 22px; width: 22px; height: 22px; flex: none; color: var(--muted); }
.li.todo.done .what { color: var(--muted); text-decoration: line-through; }
.li.todo.done .box { color: var(--good); }
.li.todo.late .tag { color: var(--warn); }
.sep { height: 1px; background: var(--line); margin: 2px 0; }
.sub { font-size: 12px; color: var(--muted); font-weight: 700; }
.pkg-summary { display: flex; flex-direction: column; gap: 12px; }
.pkg-expand { margin-top: 4px; }
.pkg-expand[hidden] { display: none; }
/* cameras */
.cams { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
@media (min-width: 720px) { .cams { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.cam {
  aspect-ratio: 16/9;
  border-radius: 12px;
  background: linear-gradient(135deg, #232b33, #12161a);
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: flex-end;
  padding: 8px 10px;
  font-size: 12px;
  font-weight: 700;
  position: relative;
  overflow: hidden;
}
.cam span { position: relative; z-index: 1; text-shadow: 0 1px 3px rgba(0, 0, 0, .85); }
/* photos */
.photos {
  display: grid;
  grid-template-columns: repeat(var(--cols-sm, 1), minmax(0, 1fr));
  gap: 12px;
}
@media (min-width: 520px) {
  .photos {
    grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
  }
}
.photo {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.photo-img {
  aspect-ratio: 4/3;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: #13171a;
  background-size: cover;
  background-position: center;
  overflow: hidden;
}
.photo-ph {
  display: grid;
  place-items: center;
  color: var(--muted);
}
.photo-ph ha-icon {
  --mdc-icon-size: 32px;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.photo-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.photo-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  line-height: 1.25;
  min-width: 0;
}
.photo-title ha-icon {
  --mdc-icon-size: 16px;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  flex: none;
}
.photo-title { align-items: flex-start; }
.photo-title b {
  font-weight: 700;
  color: var(--text);
  overflow-wrap: anywhere;
}
.photo-cap {
  font-size: 13px;
  font-weight: 400;
  color: var(--text);
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.photo-sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.photo-img.photo-ph { aspect-ratio: 16/5; }
.photo.feature { grid-column: 1 / -1; }
.photo.feature .photo-title { font-size: 16px; }
.photo.feature .photo-cap { font-size: 15px; }
.photo.feature .photo-body { gap: 6px; }
@media (min-width: 720px) {
  .photo.feature { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 18px; align-items: center; }
}
/* big numbers */
.stats { display: grid; grid-template-columns: repeat(var(--ns, 2), minmax(0, 1fr)); gap: 8px; }
@media (min-width: 720px) { .c12 .stats { grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); } }
.stat { min-width: 0; padding: 10px 11px; border-radius: 14px; border: 1px solid var(--line); background: #13171a; display: flex; flex-direction: column; gap: 3px; }
.stat b { font-size: 17px; font-weight: 800; letter-spacing: -.02em; }
.stat.lead b { font-size: 21px; }
.stat span { font-size: 12px; font-weight: 600; color: var(--muted); }
.stat i { font-style: normal; font-size: 12px; font-weight: 600; color: var(--muted); }
/* truck from above */
.veh { display: grid; grid-template-columns: minmax(0, 1fr) 118px minmax(0, 1fr); gap: 10px; align-items: center; max-width: 480px; width: 100%; margin: 0 auto; }
.veh svg { width: 118px; height: auto; display: block; grid-row: 1 / span 2; grid-column: 2; }
.vt { display: flex; flex-direction: column; gap: 2px; padding: 10px; border-radius: 14px; border: 1px solid var(--line); background: #13171a; min-width: 0; border-top: 3px solid var(--tc); }
.vt b { font-size: 19px; font-weight: 800; letter-spacing: -.02em; }
.vt span { font-size: 12px; font-weight: 600; color: var(--muted); }
.vt.r { grid-column: 3; text-align: right; }
.vt.l { grid-column: 1; }
/* embedded card */
.embed-head[hidden] { display: none; }
.embed {
  /* Solid, not transparent: embedded cards reuse this for popups, which must hide the page behind them. */
  --ha-card-background: var(--surface);
  --card-background-color: var(--surface);
  --ha-card-border-width: 0;
  --ha-card-box-shadow: none;
  --primary-text-color: var(--text);
  --secondary-text-color: var(--muted);
  --divider-color: var(--line);
  --primary-background-color: var(--bg);
  --secondary-background-color: #13171a;
  --primary-color: var(--info);
  min-width: 0;
}
.embed-err {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  padding: 12px 0;
  text-align: center;
}
/* weather */
.days { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; text-align: center; }
.days div {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}
.days ha-icon {
  --mdc-icon-size: 20px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  color: var(--on);
}
.days b { color: var(--text); font-size: 14px; }
.pets { display: flex; gap: 8px; flex-wrap: wrap; }
/* chart */
.chart-svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
.chart-grid {
  stroke: var(--line);
  stroke-width: 1;
  opacity: .75;
}
.chart-ylbl, .chart-xlbl {
  fill: var(--muted);
  font-size: 12px;
  font-weight: 600;
  font-family: var(--font);
  font-variant-numeric: tabular-nums;
}
.chart-line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: miter;
  stroke-linecap: butt;
  vector-effect: non-scaling-stroke;
}
.chart-leg {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  align-items: center;
}
.chart-leg-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  min-width: 0;
}
.chart-leg-val {
  color: var(--text);
  font-weight: 700;
}
.chart-state {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  padding: 20px 0;
  text-align: center;
}
.daybar-val {
  fill: var(--muted);
  font-size: 12px;
  font-weight: 700;
  font-family: var(--font);
  font-variant-numeric: tabular-nums;
}
.daybar-date {
  fill: var(--muted);
  font-size: 12px;
  font-weight: 600;
  font-family: var(--font);
  opacity: .8;
}
.daybar-sub {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}
/* interactions */
[data-act] {
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
}
[data-act]:focus-visible {
  outline: 2px solid var(--info);
  outline-offset: 2px;
}
/* confirm modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.modal-sheet {
  width: 100%;
  max-width: 360px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
}
.modal-q {
  white-space: pre-line;
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.4;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.mbtn {
  padding: 9px 16px;
  border-radius: 12px;
  border: 1px solid var(--line);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.mbtn.cancel {
  background: #13171a;
  color: var(--muted);
}
.mbtn.confirm {
  background: var(--info);
  border-color: var(--info);
  color: #0e1113;
}
`;

if (!customElements.get("home-card")) customElements.define("home-card", HomeCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "home-card",
  name: "Home",
  description: "Config-driven Home page for Home Assistant",
});
})();
