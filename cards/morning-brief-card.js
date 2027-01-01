// Morning Brief card for Home Assistant: dashboard of tiles backed by
// todo.morning_brief ("Brief", "Weekly", "Monthly") and todo.brief_replies,
// sending replies via script.brief_reply.
(() => {
const DEFAULT_BRIEF = "todo.morning_brief";
const DEFAULT_REPLIES = "todo.brief_replies";
const DEFAULT_REPTILES = "todo.reptiles";
const DEFAULT_HANDLING_SENSOR = "sensor.snakes_no_handling";
const DEFAULT_HANDLING_NEXT = "sensor.snakes_next_handling_ok";
const DEFAULT_PEAK_TEXT = "input_text.peak_watch_last";
const DEFAULT_PEAK_ON = "binary_sensor.srp_on_peak";
const DEFAULT_PEAK_HELD = "input_boolean.truck_charging_held_for_peak";
const DEFAULT_PACKAGES = "todo.packages";
const DEFAULT_MAIL_TODAY = "input_text.mail_today";
const DEFAULT_KIDS_SCHOOL = "todo.kids_school";
const DEFAULT_FOR_CLAUDE = "todo.for_claude";
const DEFAULT_LEAVE_TEXT = "input_text.next_leave";
const DEFAULT_LEAVE_TIME = "input_datetime.next_leave";
const DEFAULT_ANIMAL_STATUS = "script.animal_room_status";
const DEFAULT_STALE_AFTER = "06:30";
const DEFAULT_EVENING_FROM = 18;
const ANIMAL_STATUS_TTL_MS = 15 * 60 * 1000;
const ANIMAL_STATUS_DEBOUNCE_MS = 60 * 1000;
const PHOENIX_OFFSET_MS = 7 * 60 * 60 * 1000;
const LIVE_BADGE_HTML = `<span class="pkg-badge live-badge">Live</span>`;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const EIGHT_DAYS_MS = 8 * 24 * 60 * 60 * 1000;
const MINOR_WORDS = new Set(["a", "an", "and", "as", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"]);
const MAX_COLLAPSED_LINES = 5;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const unesc = (s) => String(s ?? "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" && !Array.isArray(j) ? j : {}; } catch (e) { return {}; } };

const toTitleCase = (str) => {
  const s = String(str || "").trim();
  if (!s) return "";
  const words = s.split(/\s+/);
  return words.map((w, i) => {
    if (i > 0 && i < words.length - 1 && MINOR_WORDS.has(w.toLowerCase())) return w.toLowerCase();
    if (/^[A-Z0-9]{2,}$/.test(w)) return w;
    if (/^[a-z]/.test(w)) return w[0].toUpperCase() + w.slice(1);
    return w;
  }).join(" ");
};

const parseDate = (s) => {
  if (!s || typeof s !== "string") return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const fmtTime = (d) => {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ap = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
};

const fmtDayTime = (d) => `${DAYS[d.getDay()]} ${fmtTime(d)}`;
const fmtDayMonthDate = (d) => `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`;
const fmtFullBannerDate = (d) => `${FULL_DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
const fmtHourMinAmPm = (d) => {
  let h = d.getHours();
  const min = d.getMinutes();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return min === 0 ? `${h} ${ap}` : `${h}:${String(min).padStart(2, "0")} ${ap}`;
};
const fmtClockAmPm = (d) => {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
};
const parseLocalDateTime = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s || s === "unknown" || s === "unavailable") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const day = Number(m[3]);
    const dt = new Date(y, mo, day, Number(m[4]), Number(m[5]), Number(m[6] || 0));
    if (isNaN(dt.getTime()) || dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== day) return null;
    return dt;
  }
  const dt = new Date(s);
  return isNaN(dt.getTime()) ? null : dt;
};
const COURSE_TAG_RE = /\s*\(([A-Z]{2,5}\s?\d{2,4}[A-Z]{0,3})\)\s*$/;
const splitCourseTag = (summary) => {
  const s = String(summary || "").trim();
  const m = COURSE_TAG_RE.exec(s);
  if (!m) return { text: s, tag: "" };
  const text = s.slice(0, m.index).trim();
  if (!text) return { text: s, tag: "" };
  return { text, tag: m[1].trim() };
};
const fmtShortSlashDate = (d) => `${DAYS[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`;
const sameLocalDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();
const phoenixDayKey = (ms) => new Date(ms - PHOENIX_OFFSET_MS).toISOString().slice(0, 10);
const phoenixDayOfWeek = (d) => new Date(d.getTime() - PHOENIX_OFFSET_MS).getUTCDay();
const parseLocalDayDate = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dateOnly) {
    const dt = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    return isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(s);
  if (isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
};
const localDayMs = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const parseCutoffTime = (str) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(str || "").trim());
  if (!m) return { h: 6, m: 30 };
  return {
    h: Math.min(23, Math.max(0, Number(m[1]))),
    m: Math.min(59, Math.max(0, Number(m[2]))),
  };
};

const staleCutoffInfo = (now = new Date(), staleAfter = DEFAULT_STALE_AFTER) => {
  const { h, m } = parseCutoffTime(staleAfter);
  const todayCutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  const beforeTodayCutoff = now.getTime() < todayCutoff.getTime();
  const cutoff = new Date(todayCutoff.getTime());
  if (beforeTodayCutoff) cutoff.setDate(cutoff.getDate() - 1);
  return { cutoff, beforeTodayCutoff };
};

const normKey = (s) => String((s && (s.key || s.title)) || "").trim().toLowerCase();

const tapPriority = (s) => {
  const vals = [s && s.key, s && s.title].map((v) => String(v || "").trim().toLowerCase());
  for (const v of vals) { if (v === "ask" || v === "ask me" || v === "ask_me") return 0; }
  for (const v of vals) { if (v === "due") return 1; }
  for (const v of vals) { if (v === "stale") return 2; }
  for (const v of vals) { if (v === "suggestion" || v === "suggestions") return 3; }
  return -1;
};

const isHandlingSec = (s) => {
  const k = normKey(s);
  return k === "handling" || k === "no handling" || k === "no_handling";
};

const shortText = (text) => {
  const s = String(text || "");
  const seps = [" — ", " – ", " · ", " ("];
  let cut = s.length;
  for (const sep of seps) {
    const idx = s.indexOf(sep);
    if (idx !== -1 && idx < cut) cut = idx;
  }
  let out = s.slice(0, cut).trim();
  if (out.length > 50) out = out.slice(0, 49).trimEnd() + "…";
  return out;
};

const isLineDone = (line) => {
  if (!line) return false;
  if (line.done === true) return true;
  return typeof line.done === "string" && line.done.trim().length > 0;
};

const doneChipText = (line) => {
  if (line.done === true) return "✓ Done";
  const s = String(line.done || "").trim();
  if (/^✓\s/.test(s)) return s;
  if (s.startsWith("✓")) return `✓ ${s.slice(1).trim()}`;
  return `✓ ${s}`;
};

const STAT_LABEL_ALIASES = {
  "flex left": "Monarch Flex Left",
  snakes: "No Handling",
  "ok next": "Next OK",
  "ok at": "Handling OK",
};

const isChatLeftover = (text) => {
  const t = String(text || "").trim();
  return /^reply\b/i.test(t) || /reply with any fixes/i.test(t);
};

const stripReplyDoIt = (text) =>
  String(text || "").replace(/(?:\s*(?:[–—,;·-]|\s-\s)\s*|\s+)reply\s+['"“]?do\s+it['"”]?\s+to\s+approve\.?\s*$/i, "").trim();

// US units only: drop metric parentheticals such as "(22°C)", "(394 km)", "(38 L)", "(25 cm)".
const stripMetric = (text) =>
  String(text || "").replace(/\s*\(\s*[≈~]?-?\d+(?:[.,]\d+)?\s*(?:°\s*C|km|kilometers?|kilometres?|L|liters?|litres?|ml|mL|cm|mm)\s*\)/g, "");

const cleanLines = (s) => {
  if (!s || !Array.isArray(s.lines)) return [];
  const out = [];
  for (const l of s.lines) {
    if (!l || typeof l !== "object" || typeof l.text !== "string" || !l.text.length) continue;
    if (isChatLeftover(l.text)) continue;
    const text = stripMetric(stripReplyDoIt(l.text));
    if (!text) continue;
    out.push(text === l.text ? l : { ...l, text });
  }
  return out;
};

const cleanStats = (s) => {
  if (!s || !Array.isArray(s.stats)) return [];
  const out = [];
  for (const st of s.stats) {
    if (!st || typeof st !== "object") continue;
    let label = typeof st.label === "string" ? st.label.trim() : "";
    let value = st.value !== undefined && st.value !== null ? String(st.value).trim() : "";
    if (!label && !value) continue;
    const alias = STAT_LABEL_ALIASES[label.toLowerCase()];
    if (alias) label = alias;
    if (value.toLowerCase() === "now") value = "Now";
    out.push({ label, value });
    if (out.length >= 3) break;
  }
  return out;
};

const cleanActions = (line) =>
  Array.isArray(line.actions)
    ? line.actions.filter((a) => a && typeof a === "object" && typeof a.kind === "string" && typeof a.label === "string")
    : [];

const weatherIconFor = (text) => {
  const t = String(text || "");
  if (/\bstorms?\b|thunder/i.test(t)) return "mdi:weather-lightning";
  if (/\brain(?:y|ing|s)?\b|\bshowers?\b/i.test(t)) return "mdi:weather-rainy";
  if (/\bpartly\b/i.test(t)) return "mdi:weather-partly-cloudy";
  if (/\bsunny\b|\bclear\b/i.test(t)) return "mdi:weather-sunny";
  if (/\bcloud(?:y|s)?\b|\bovercast\b/i.test(t)) return "mdi:weather-cloudy";
  if (/\bfog(?:gy)?\b/i.test(t)) return "mdi:weather-fog";
  if (/\bwind(?:y|s)?\b/i.test(t)) return "mdi:weather-windy";
  return "mdi:weather-partly-cloudy";
};

const weatherConditionFor = (text) => {
  const t = String(text || "");
  if (/\bstorms?\b|thunder/i.test(t)) return "Storms";
  if (/\bshowers?\b/i.test(t)) return "Showers";
  if (/\brain(?:y|ing|s)?\b/i.test(t)) return "Rain";
  if (/\bpartly\b/i.test(t)) return "Partly Cloudy";
  if (/\bsunny\b/i.test(t)) return "Sunny";
  if (/\bclear\b/i.test(t)) return "Clear";
  if (/\bcloud(?:y|s)?\b|\bovercast\b/i.test(t)) return "Cloudy";
  if (/\bfog(?:gy)?\b/i.test(t)) return "Fog";
  if (/\bwind(?:y|s)?\b/i.test(t)) return "Windy";
  return "";
};

const ensureFahrenheit = (raw) => {
  const s = stripMetric(String(raw || "")).trim();
  if (!s) return "";
  const m = /^(-?\d+(?:\.\d+)?)\s*(?:°\s*F|°|F)?$/i.exec(s);
  return m ? `${m[1]}°F` : s;
};

const HA_WEATHER_MAP = {
  sunny: { label: "Sunny", icon: "mdi:weather-sunny" },
  "clear-night": { label: "Clear", icon: "mdi:weather-night" },
  partlycloudy: { label: "Partly Cloudy", icon: "mdi:weather-partly-cloudy" },
  cloudy: { label: "Cloudy", icon: "mdi:weather-cloudy" },
  rainy: { label: "Rain", icon: "mdi:weather-rainy" },
  pouring: { label: "Showers", icon: "mdi:weather-pouring" },
  lightning: { label: "Storms", icon: "mdi:weather-lightning" },
  "lightning-rainy": { label: "Storms", icon: "mdi:weather-lightning-rainy" },
  fog: { label: "Fog", icon: "mdi:weather-fog" },
  windy: { label: "Windy", icon: "mdi:weather-windy" },
  "windy-variant": { label: "Windy", icon: "mdi:weather-windy-variant" },
  snowy: { label: "Snow", icon: "mdi:weather-snowy" },
  "snowy-rainy": { label: "Snow", icon: "mdi:weather-snowy-rainy" },
  hail: { label: "Hail", icon: "mdi:weather-hail" },
  exceptional: { label: "Exceptional", icon: "mdi:alert-circle-outline" },
};

const readHaState = (hass, entityId) => {
  if (!entityId || !hass || !hass.states) return null;
  const st = hass.states[entityId];
  if (!st || st.state == null) return null;
  const v = String(st.state).trim();
  if (!v || v === "unavailable" || v === "unknown") return null;
  return st;
};

const extractWeatherInfo = (sec) => {
  if (!sec) return null;
  const lines = cleanLines(sec);
  const stats = cleanStats(sec);
  if (!lines.length && !stats.length) return null;

  const allText = lines.map((l) => l.text).join(" ");
  const firstText = lines.length ? lines[0].text : "";
  const combined = [allText, ...stats.map((st) => `${st.label} ${st.value}`)].join(" ");
  const icon = weatherIconFor(combined);
  const condition = weatherConditionFor(combined);

  let high = "";
  let low = "";
  for (const st of stats) {
    if (!high && /high/i.test(st.label)) high = st.value;
    else if (!low && /low/i.test(st.label)) low = st.value;
  }

  const tempVal = "(-?\\d+(?:\\.\\d+)?\\s*°?\\s*[FC]?(?:\\s*\\([^)]*[CF°][^)]*\\))?)";
  const tempValStrict = "(-?\\d+(?:\\.\\d+)?\\s*(?:°\\s*[FC]?|[FC])(?:\\s*\\([^)]*[CF°][^)]*\\))?)";
  if (!high && firstText) {
    const m = new RegExp(`\\bhighs?(?:\\s+(?:of|near|around))?[:\\s]+${tempVal}`, "i").exec(firstText);
    if (m) high = m[1].trim();
  }
  if (!low && firstText) {
    const m = new RegExp(`\\blows?(?:\\s+(?:of|near|around))?[:\\s]+${tempVal}`, "i").exec(firstText);
    if (m) low = m[1].trim();
  }
  if (!high && !low && firstText) {
    const m = new RegExp(`${tempValStrict}\\s*/\\s*${tempValStrict}`, "i").exec(firstText);
    if (m) {
      high = m[1].trim();
      low = m[2].trim();
    }
  }

  high = ensureFahrenheit(high);
  low = ensureFahrenheit(low);

  return { icon, condition, high, low };
};

const LEAD_TIME_RE = /^((?:\d{1,2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?\s*[–—-]\s*(?:\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?))|(?:\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?))(?:\s*[—–·:-]\s*|\s+)(.+)$/i;

const parseTimelineLine = (line) => {
  if (typeof line.time === "string" && line.time.trim()) {
    return { time: line.time.trim(), bodyText: line.text };
  }
  const m = LEAD_TIME_RE.exec(line.text);
  if (m) {
    return { time: m[1].trim(), bodyText: m[2].trim() };
  }
  return { time: "", bodyText: line.text };
};

const LEAVE_PHRASE_RE = /\bleave\s+by\s+(\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?|\d{1,2}\s*[ap]\.?m\.?)/i;

const parseLeaveLine = (text) => {
  const raw = String(text || "").trim();
  const m = LEAVE_PHRASE_RE.exec(raw);
  if (!m) return { chip: raw, sub: "", time: "" };
  const chip = `Leave by ${m[1].trim()}`;

  let b = raw.slice(0, m.index);
  let a = raw.slice(m.index + m[0].length);

  if (b.trimEnd().endsWith("(") && a.trimStart().startsWith(")")) {
    b = b.replace(/\(\s*$/, "");
    a = a.replace(/^\s*\)/, "");
  }

  const sepBeforeRe = /\s*(?:[–—·,-])\s*$/;
  const sepAfterRe = /^\s*(?:[–—·,-])\s*/;
  const hadBefore = b.replace(sepBeforeRe, "").trim().length > 0;
  const hadAfter = a.replace(sepAfterRe, "").trim().length > 0;

  if (hadBefore && hadAfter) {
    if (sepBeforeRe.test(b)) b = b.replace(sepBeforeRe, "");
    else if (sepAfterRe.test(a)) a = a.replace(sepAfterRe, "");
  } else {
    b = b.replace(sepBeforeRe, "");
    a = a.replace(sepAfterRe, "");
  }

  const bt = b.trim();
  const at = a.trim();
  let sub = bt && at ? (/^[,.;:)\]]/.test(at) ? `${bt}${at}` : `${bt} ${at}`) : (bt || at);
  sub = sub.replace(/\s+/g, " ").trim();
  if (!/[a-z0-9]/i.test(sub)) sub = "";
  return { chip, sub, time: m[1].trim() };
};

const PKG_STATUS_MAP = {
  out_for_delivery: { key: "out_for_delivery", label: "Out for Delivery", cls: "pkg-primary" },
  in_transit: { key: "in_transit", label: "In Transit", cls: "pkg-secondary" },
  awaiting_tracking: { key: "awaiting_tracking", label: "Awaiting Tracking", cls: "pkg-secondary" },
  delivered: { key: "delivered", label: "Delivered", cls: "pkg-success" },
};

const resolvePkgStatus = (line) => {
  if (typeof line.status === "string" && line.status.trim()) {
    const k = line.status.trim().toLowerCase();
    if (PKG_STATUS_MAP[k]) return PKG_STATUS_MAP[k];
  }
  const t = String(line.text || "");
  if (/\bout\s+for\s+delivery\b/i.test(t)) return PKG_STATUS_MAP.out_for_delivery;
  if (/\bdelivered\b/i.test(t)) return PKG_STATUS_MAP.delivered;
  if (/\bin\s+transit\b/i.test(t)) return PKG_STATUS_MAP.in_transit;
  if (/\b(?:awaiting\s+tracking|awaiting\s+pickup|shipped)\b/i.test(t)) return PKG_STATUS_MAP.awaiting_tracking;
  return null;
};

const resolvePkgBadges = (line) => {
  if (typeof line.badge === "string" && line.badge.trim()) {
    const b = line.badge.trim().toLowerCase();
    if (b === "live") return [{ key: "live", label: "Live" }];
    if (b === "frozen") return [{ key: "frozen", label: "Frozen" }];
  }
  const t = String(line.text || "");
  const out = [];
  if (/\blive\b/i.test(t)) out.push({ key: "live", label: "Live" });
  if (/\bfrozen\b/i.test(t)) out.push({ key: "frozen", label: "Frozen" });
  return out;
};

const isPlainMailCountLine = (text) => /^(?:mail:\s*\d+\s+piece|(?:mail:\s*)?no\s+mail\b)/i.test(String(text || "").trim());

const mailRank = (info, status, badges) => {
  if (info.isOpen) return 0;
  if (status && status.key === "out_for_delivery") return 1;
  if (status && status.key === "in_transit" && badges.some((b) => b.key === "live")) return 2;
  if (status && (status.key === "in_transit" || status.key === "awaiting_tracking")) return 3;
  if (!status) return 4;
  if (status.key === "delivered") return 5;
  return 4;
};

const PKG_DESC_KEY_RE = /^(?:Status|Seller|Shipper|Order|Tracking|Carrier|ETA|Live|Suggest|Updated)\s*:/i;
const PKG_LEAD_STATUS_RE = /^(?:Out\s+for\s+Delivery|Delivered|Shipped|In\s+Transit|Ordered|Label\s+Created|Awaiting(?:\s+Tracking|\s+Pickup)?)\s*[·:—–-]\s*/i;

const mapPackageStatusText = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (/\bdelivered\b/i.test(s)) return "delivered";
  if (/\bout\s+for\s+delivery\b/i.test(s)) return "out_for_delivery";
  if (/\b(?:shipped|in\s+transit)\b/i.test(s)) return "in_transit";
  if (/\b(?:ordered|label\s+created|awaiting)\b/i.test(s)) return "awaiting_tracking";
  return null;
};

const parsePackageTodoItem = (item, todayMs) => {
  const summary = String((item && item.summary) || "").trim();
  const desc = String((item && item.description) || "");
  const statusMatch = /^Status\s*:\s*(.+)$/im.exec(desc);
  const statusKey = statusMatch ? mapPackageStatusText(statusMatch[1]) : null;
  const status = statusKey ? PKG_STATUS_MAP[statusKey] : null;

  const nonEmptyLines = desc.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let firstLine = nonEmptyLines.length && !PKG_DESC_KEY_RE.test(nonEmptyLines[0]) ? nonEmptyLines[0] : "";
  if (firstLine && status) {
    firstLine = firstLine.replace(PKG_LEAD_STATUS_RE, "").trim();
  }

  const etaMatch = /^ETA\s*:\s*(.+)$/im.exec(desc);
  const dueDate = parseLocalDayDate(item && item.due) || (etaMatch ? parseLocalDayDate(etaMatch[1]) : null);
  const dueMs = dueDate ? dueDate.getTime() : Infinity;
  const isLive = /\bLIVE\b/.test(desc) || /^Live\s*:\s*(?:yes|true|1)\b/im.test(desc);
  const badges = isLive ? [{ key: "live", label: "Live" }] : [];
  const flag = isLive && dueDate && dueDate.getTime() <= todayMs ? "warn" : undefined;

  const text = [summary, firstLine, dueDate ? fmtShortSlashDate(dueDate) : ""].filter(Boolean).join(" · ");
  const line = { text, ...(statusKey ? { status: statusKey } : {}), ...(isLive ? { badge: "live" } : {}), ...(flag ? { flag } : {}) };
  return { line, status, badges, isLive, dueMs };
};

const splitOutsideParens = (text) => {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of String(text || "")) {
    if (ch === "(") { depth++; cur += ch; }
    else if (ch === ")") { depth = Math.max(0, depth - 1); cur += ch; }
    else if (ch === "," && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
};

const timeToMinutes = (str) => {
  const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?/i.exec(str);
  if (!m) return Infinity;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = m[3].toLowerCase();
  if (h === 12) h = ap === "a" ? 0 : 12;
  else if (ap === "p") h += 12;
  return h * 60 + min;
};

const parseClockMinutes = (str, fallbackAp = "") => {
  const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?m?\.?/i.exec(String(str || "").trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = m[3] ? m[3].toLowerCase() : fallbackAp;
  if (ap === "a") { if (h === 12) h = 0; }
  else if (ap === "p") { if (h !== 12) h += 12; }
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
};

const isTimePast = (timeStr, now = new Date()) => {
  const raw = String(timeStr || "").trim();
  if (!raw) return false;
  const parts = raw.split(/\s*[–—-]\s*/);
  const targetStr = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  const targetMin = parseClockMinutes(targetStr);
  if (targetMin === null) return false;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return targetMin < nowMin;
};

// Amounts and dates stand out in a line of text.
const EMPH_RE = /\$\d[\d,]*(?:\.\d{2})?|\b(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) )?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}\b/g;
const emph = (text) => esc(text).replace(EMPH_RE, "<strong>$&</strong>");

const deriveAnimalStats = (liveHandling, animalsSec, enclosuresSec, liveReptiles = null) => {
  const handlingStats = liveHandling && Array.isArray(liveHandling.stats) ? liveHandling.stats : [];
  const otherExplicit = [
    ...cleanStats(animalsSec),
    ...cleanStats(enclosuresSec),
  ];

  const stats = [...handlingStats];
  if (liveReptiles) {
    stats.push({ label: "On Target", value: liveReptiles.statValue });
  }
  for (const st of otherExplicit) {
    if (stats.length >= 3) break;
    if (liveReptiles && /^(?:on|off)\s*target$/i.test(st.label)) continue;
    stats.push(st);
  }
  if (!liveReptiles && stats.length < 3 && !otherExplicit.length) {
    const eLines = cleanLines(enclosuresSec);
    if (eLines.length) {
      const off = eLines.filter((l) => l.flag === "warn" || l.flag === "urgent").length;
      stats.push({ label: "Off Target", value: String(off) });
    }
  }
  return stats.slice(0, 3);
};

const escRe = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const splitStatValue = (val) => {
  const s = String(val || "").trim();
  const m = /^(.+?)\s*(\([^)]+\))$/.exec(s);
  if (m) return { main: m[1].trim(), sub: m[2].trim() };
  return { main: s, sub: "" };
};

const capitalizeFirst = (s) => {
  const t = String(s || "");
  return t ? t.replace(/^[a-z]/, (c) => c.toUpperCase()) : "";
};

const stripLeadingLabel = (text, labels) => {
  let out = String(text || "").trim();
  const list = (Array.isArray(labels) ? labels : [labels]).map((x) => String(x || "").trim()).filter(Boolean);
  for (const lbl of list) {
    const re = new RegExp(`^${escRe(lbl)}\\s*:\\s*`, "i");
    if (re.test(out)) {
      out = out.replace(re, "").trim();
      break;
    }
  }
  return out;
};

const deriveHomeStats = (truckSec, otherSecs, liveTruck = null) => {
  const truckStats = cleanStats(truckSec);
  if (!truckStats.length && truckSec) {
    const text = cleanLines(truckSec).map((l) => l.text).join(" ");
    const bat = /\b(\d{1,3}%)/.exec(text);
    if (bat) truckStats.push({ label: "Battery", value: bat[1] });
    const rng = /\b(\d+(?:\.\d+)?)\s*mi\b/i.exec(text);
    if (rng) {
      truckStats.push({ label: "Range", value: `${rng[1]} mi` });
    }
  }
  const briefTruckStats = truckStats.slice();
  if (liveTruck) {
    if (liveTruck.soc) {
      const bi = truckStats.findIndex((st) => /^(?:battery|soc|charge)$/i.test(st.label));
      if (bi !== -1) truckStats[bi] = { label: "Battery", value: liveTruck.soc };
      else truckStats.unshift({ label: "Battery", value: liveTruck.soc });
    }
    if (liveTruck.range) {
      const ri = truckStats.findIndex((st) => /^range$/i.test(st.label));
      if (ri !== -1) truckStats[ri] = { label: "Range", value: liveTruck.range };
      else truckStats.push({ label: "Range", value: liveTruck.range });
    }
  }
  const stats = truckStats.slice(0, 3);
  const shownTruckStats = stats.slice();
  for (const s of otherSecs) {
    if (stats.length >= 3) break;
    for (const st of cleanStats(s)) {
      if (stats.length >= 3) break;
      stats.push(st);
    }
  }
  return { stats, truckStats: shownTruckStats, briefTruckStats };
};

const stripTruckStatText = (text, truckStats) => {
  let out = String(text || "");
  if (!truckStats || !truckStats.length) return out.trim();

  for (const st of truckStats) {
    const val = String(st && st.value || "").trim();
    if (!val) continue;

    const pctMatch = /^(\d{1,3}%)$/.exec(val);
    const rngMatch = /^(\d+(?:\.\d+)?)\s*(mi|km|miles?)\b(?:\s*\([^)]+\))?$/i.exec(val);

    if (pctMatch) {
      const pctRe = escRe(pctMatch[1]);
      const re = new RegExp(`(?:\\b(?:battery|charge|soc)\\s*[:=-]?\\s+)?\\b${pctRe}(?:\\s+(?:battery|charge|soc)\\b)?`, "gi");
      out = out.replace(re, "");
    } else if (rngMatch) {
      const numRe = escRe(rngMatch[1]);
      const unitRe = escRe(rngMatch[2]);
      const re = new RegExp(
        `(?:\\brange\\s*[:=-]?\\s+)?\\b${numRe}\\s*${unitRe}\\b(?:\\s+range\\b)?(?:\\s*\\(\\s*\\d+(?:\\.\\d+)?\\s*(?:km|mi|miles?)\\s*\\))?(?:\\s+range\\b)?`,
        "gi"
      );
      out = out.replace(re, "");
    } else {
      const { main } = splitStatValue(val);
      out = out.replace(new RegExp(escRe(val), "gi"), "");
      if (main && main !== val) {
        out = out.replace(new RegExp(escRe(main), "gi"), "");
      }
    }
  }

  out = out.replace(/:\s*[·,–—;/-]+\s*/g, ": ");
  out = out.replace(/\(\s*[·,–—:;/-]*\s*\)/g, "");
  out = out.replace(/([·,–—;]|(?:\s-\s))(?:\s*(?:[·,–—;]|(?:\s-\s)))+/g, "$1");
  out = out.replace(/^[\s·,–—:;/-]+/, "");
  out = out.replace(/[\s·,–—:;/-]+$/, "");
  out = out.replace(/\s+,/g, ",").replace(/\s+/g, " ").trim();
  if (!/[a-z0-9]/i.test(out)) return "";
  return capitalizeFirst(out);
};

const estimateTileHeight = ({ statsCount = 0, visibleInfos = [], canCollapse = false, extra = 0 }) => {
  let h = 2;
  if (statsCount > 0) h += 2;
  for (const info of visibleInfos) {
    h += 1 + (info && info.isOpen ? 1 : 0);
  }
  if (canCollapse) h += 1;
  return h + extra;
};

const firstLineTextFromHtml = (html) => {
  if (!html) return "";
  const m = /<span\s+class="ltext[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(html);
  const raw = m ? m[1] : html;
  return unesc(raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
};

const attentionRank = (id) => {
  if (id === "needs") return 0;
  if (id.startsWith("ask")) return 1;
  if (id === "needs-a-tap") return 2;
  return -1;
};

const dayRank = (id) => {
  if (id === "today") return 0;
  if (id.startsWith("due")) return 1;
  if (id === "heads") return 2;
  if (id.startsWith("stale")) return 3;
  return -1;
};

const restRank = (id) => {
  if (id === "money") return 0;
  if (id === "animals") return 1;
  if (id === "home") return 2;
  if (id === "school") return 3;
  if (id === "mail") return 4;
  if (id.startsWith("suggestion")) return 5;
  return 6;
};

const packTiles = (tiles) => {
  const attention = [];
  const day = [];
  const extraFull = [];
  const rest = [];

  tiles.forEach((tile, origIdx) => {
    const id = String(tile.tileId || "");
    const aRank = attentionRank(id);
    if (aRank >= 0) {
      attention.push({ tile, rank: aRank, origIdx });
      return;
    }
    const dRank = dayRank(id);
    if (dRank >= 0) {
      day.push({ tile, rank: dRank, origIdx });
      return;
    }
    if (tile.full && restRank(id) === 6) {
      extraFull.push({ tile, origIdx });
      return;
    }
    rest.push({ tile, rank: restRank(id), origIdx });
  });

  const byRank = (a, b) => a.rank - b.rank || a.origIdx - b.origIdx;
  attention.sort(byRank);
  day.sort(byRank);
  rest.sort(byRank);

  const out = [];
  for (const { tile } of attention) {
    out.push(tile.render(null, false));
  }

  if (day.length) {
    const left = [];
    const right = [];
    let leftH = 0;
    let rightH = 0;
    day.forEach(({ tile }, idx) => {
      const html = tile.render(idx, false);
      if (leftH <= rightH) {
        left.push(html);
        leftH += tile.height;
      } else {
        right.push(html);
        rightH += tile.height;
      }
    });
    out.push(`<div class="pair"><div class="col">${left.join("")}</div><div class="col">${right.join("")}</div></div>`);
  }

  for (const { tile } of extraFull) {
    out.push(tile.render(null, false));
  }

  if (rest.length) {
    const restHtml = rest.map(({ tile }) => tile.render(null, true)).join("");
    out.push(`<section class="rest-card"><h2 class="tile-title">The Rest</h2>${restHtml}</section>`);
  }

  return out.join("");
};

const LEFTOVER_TAP_META = {
  1: { tileId: "due", icon: "mdi:calendar-alert", defaultTitle: "Due", order: 0 },
  0: { tileId: "ask", icon: "mdi:help-circle-outline", defaultTitle: "Ask Me", order: 1 },
  2: { tileId: "stale", icon: "mdi:clock-alert-outline", defaultTitle: "Stale", order: 2 },
  3: { tileId: "suggestion", icon: "mdi:lightbulb-outline", defaultTitle: "Suggestions", order: 3 },
};

const edgeClassForLines = (lines) => {
  let hasWarn = false;
  for (const l of lines) {
    if (!l) continue;
    if (l.flag === "urgent") return "edge-urgent";
    if (l.flag === "warn") hasWarn = true;
  }
  return hasWarn ? "edge-warn" : "edge-accent";
};

const parseBrief = (item) => {
  if (!item || typeof item.description !== "string" || !item.description.trim()) return null;
  try {
    const j = JSON.parse(item.description);
    if (!j || typeof j !== "object" || Array.isArray(j)) return null;
    if (j.v == null && !("written" in j) && !Array.isArray(j.sections) && typeof j.shape !== "string") return null;
    return {
      v: j.v,
      written: typeof j.written === "string" ? j.written : null,
      updated: typeof j.updated === "string" ? j.updated : null,
      shape: typeof j.shape === "string" ? j.shape : "",
      categories: Array.isArray(j.categories) ? j.categories.filter((c) => typeof c === "string" && c.trim()) : [],
      sections: Array.isArray(j.sections) ? j.sections.filter((s) => s && typeof s === "object") : [],
    };
  } catch (e) {
    return null;
  }
};

class MorningBriefCard extends HTMLElement {
  setConfig(config) {
    const prevSubs = [
      this._briefEntity(),
      this._repliesEntity(),
      this._reptilesEntity(),
      this._packagesEntity(),
      this._kidsSchoolEntity(),
      this._forClaudeEntity(),
      this._assignmentsEntity(),
    ];
    const prevAssignments = this._assignmentsEntity();
    this._config = config || {};
    const nextSubs = [
      this._briefEntity(),
      this._repliesEntity(),
      this._reptilesEntity(),
      this._packagesEntity(),
      this._kidsSchoolEntity(),
      this._forClaudeEntity(),
      this._assignmentsEntity(),
    ];
    if (prevAssignments !== this._assignmentsEntity()) {
      this._assignmentsItems = [];
      this._assignmentsLoaded = false;
    }
    if (this._subs && prevSubs.some((v, i) => v !== nextSubs[i])) {
      this._unsubscribe();
      this._subscribe();
    }
  }

  getCardSize() { return 6; }
  getGridOptions() { return { columns: "full" }; }

  _briefEntity() { return (this._config && this._config.brief_entity) || DEFAULT_BRIEF; }
  _repliesEntity() { return (this._config && this._config.replies_entity) || DEFAULT_REPLIES; }
  _reptilesEntity() { return (this._config && this._config.reptiles_list) || DEFAULT_REPTILES; }
  _truckSocEntity() { return this._config && this._config.truck_soc; }
  _truckRangeEntity() { return this._config && this._config.truck_range; }
  _truckPlugEntity() { return this._config && this._config.truck_plug; }
  _truckLockEntity() { return this._config && this._config.truck_lock; }
  _weatherEntity() { return this._config && this._config.weather; }
  _handlingSensorEntity() { return (this._config && this._config.handling_sensor) || DEFAULT_HANDLING_SENSOR; }
  _handlingNextEntity() { return (this._config && this._config.handling_next) || DEFAULT_HANDLING_NEXT; }
  _peakTextEntity() { return (this._config && this._config.peak_text) || DEFAULT_PEAK_TEXT; }
  _peakOnEntity() { return (this._config && this._config.peak_on) || DEFAULT_PEAK_ON; }
  _peakHeldEntity() { return (this._config && this._config.peak_held) || DEFAULT_PEAK_HELD; }
  _packagesEntity() { return (this._config && this._config.packages) || DEFAULT_PACKAGES; }
  _mailTodayEntity() { return (this._config && this._config.mail_today) || DEFAULT_MAIL_TODAY; }
  _kidsSchoolEntity() { return (this._config && this._config.kids_school) || DEFAULT_KIDS_SCHOOL; }
  _forClaudeEntity() { return (this._config && this._config.for_claude) || DEFAULT_FOR_CLAUDE; }
  _assignmentsEntity() { return (this._config && this._config.assignments) || ""; }
  _statusConfig() {
    const s = this._config && this._config.status;
    return s && typeof s === "object" && (s.published || s.text) ? s : null;
  }
  _extraStatusConfig() {
    return Array.isArray(this._config && this._config.extra_status)
      ? this._config.extra_status.filter((e) => e && typeof e === "object")
      : [];
  }
  _leaveTextEntity() { return (this._config && this._config.leave_text) || DEFAULT_LEAVE_TEXT; }
  _leaveTimeEntity() { return (this._config && this._config.leave_time) || DEFAULT_LEAVE_TIME; }
  _animalStatusScript() { return (this._config && this._config.animal_status) || DEFAULT_ANIMAL_STATUS; }
  _staleAfter() { return (this._config && this._config.stale_after) || DEFAULT_STALE_AFTER; }
  _eveningFrom() {
    const v = this._config && this._config.evening_from;
    return v !== undefined && v !== null && !isNaN(Number(v)) ? Number(v) : DEFAULT_EVENING_FROM;
  }

  _hasFocusedInput() {
    const el = this.shadowRoot && this.shadowRoot.activeElement;
    return !!(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA"));
  }

  _watchedStateSignature(hass) {
    const states = (hass && hass.states) || {};
    const statusCfg = this._statusConfig();
    const extraStatuses = this._extraStatusConfig();
    const watchedIds = [
      this._truckSocEntity(),
      this._truckRangeEntity(),
      this._truckPlugEntity(),
      this._truckLockEntity(),
      this._weatherEntity(),
      this._handlingSensorEntity(),
      this._handlingNextEntity(),
      this._peakTextEntity(),
      this._peakOnEntity(),
      this._peakHeldEntity(),
      this._mailTodayEntity(),
      this._leaveTextEntity(),
      this._leaveTimeEntity(),
      statusCfg && statusCfg.published,
      statusCfg && statusCfg.text,
      ...extraStatuses.flatMap((e) => [e.published, e.text]),
    ].filter(Boolean);
    for (const id in states) {
      if (id.startsWith("update.")) watchedIds.push(id);
    }
    return watchedIds.map((id) => {
      const st = states[id];
      if (!st) return `${id}:`;
      const ts = st.attributes && st.attributes.timestamp != null ? st.attributes.timestamp : "";
      const temp = st.attributes && st.attributes.temperature != null ? st.attributes.temperature : "";
      return `${id}:${st.state}|${st.last_changed || ""}|${ts}|${temp}`;
    }).join(";");
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    const sig = this._watchedStateSignature(hass);
    if (first) {
      this._lastStateSig = sig;
      this._init();
      if (typeof hass.callWS === "function") this._loadHandled();
    } else {
      const changed = sig !== this._lastStateSig;
      if (!this._hasFocusedInput() && (changed || Date.now() - (this._lastHassRender || 0) >= 30000)) {
        this._lastStateSig = sig;
        this._lastHassRender = Date.now();
        this._render();
      }
    }
  }

  // Handled lines are kept with the person's Home Assistant account, so every device agrees
  async _loadHandled() {
    try {
      const got = await this._hass.callWS({ type: "frontend/get_user_data", key: "brief_handled" });
      const v = got && got.value;
      if (v && Array.isArray(v.lines)) { this._handled = v; this._render(); }
    } catch (e) { /* nothing saved yet */ }
  }

  async _markHandled(written, text) {
    const was = this._handled;
    const lines = was && was.written === written ? was.lines : [];
    this._handled = { written, lines: [...lines, text] };
    this._render();
    try {
      await this._hass.callWS({ type: "frontend/set_user_data", key: "brief_handled", value: this._handled });
    } catch (e) {
      this._handled = was;
      this._render();
    }
  }

  connectedCallback() {
    if (this._hass && !this._subs) this._subscribe();
    if (!this._minuteTimer) {
      this._minuteTimer = setInterval(() => {
        if (!this._hasFocusedInput()) this._render();
      }, 60000);
      if (this._minuteTimer && typeof this._minuteTimer.unref === "function") {
        this._minuteTimer.unref();
      }
    }
  }

  disconnectedCallback() {
    this._unsubscribe();
    if (this._minuteTimer) {
      clearInterval(this._minuteTimer);
      this._minuteTimer = null;
    }
    if (this._highlightTimer) {
      clearTimeout(this._highlightTimer);
      this._highlightTimer = null;
    }
    if (this._reptileAnimalStatusTimer) {
      clearTimeout(this._reptileAnimalStatusTimer);
      this._reptileAnimalStatusTimer = null;
    }
  }

  _init() {
    this._briefItems = [];
    this._replyItems = [];
    this._reptileItems = [];
    this._packageItems = [];
    this._schoolItems = [];
    this._forClaudeItems = [];
    this._assignmentsItems = [];
    this._assignmentsLoaded = false;
    this._chkBusy = new Set();
    this._chkDone = new Set();
    this._reptilesSubInit = false;
    this._animalStatusCache = null;
    this._lastAnimalStatusFetch = 0;
    this._animalStatusInFlight = false;
    this._reptileAnimalStatusTimer = null;
    this._lastHassRender = Date.now();
    this._queued = new Set();
    this._busy = {};
    this._recatOpen = null;
    this._noteBusy = false;
    this._noteDraft = "";
    this._weeklyExpanded = null;
    this._purchasesExpanded = false;
    this._expandedTiles = new Set();
    this._openRows = new Set();
    this._rowsSeen = new Set();
    this._highlightKey = null;
    this._highlightTile = null;
    this._highlightTimer = null;
    this.attachShadow({ mode: "open" });
    this._subscribe();
    this._render();
  }

  _subscribe() {
    if (!this._hass || !this._hass.connection || this._subs) return;
    const c = this._hass.connection;
    this._subs = [
      c.subscribeMessage((m) => {
        this._briefItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._briefEntity() }),
      c.subscribeMessage((m) => {
        this._replyItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._repliesEntity() }),
      c.subscribeMessage((m) => {
        this._reptileItems = (m && Array.isArray(m.items)) ? m.items : [];
        if (this._reptilesSubInit) this._scheduleReptileAnimalStatus();
        else this._reptilesSubInit = true;
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._reptilesEntity() }),
      c.subscribeMessage((m) => {
        this._packageItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._packagesEntity() }),
      c.subscribeMessage((m) => {
        this._schoolItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._kidsSchoolEntity() }),
      c.subscribeMessage((m) => {
        this._forClaudeItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._pruneChkDone(this._forClaudeEntity(), this._forClaudeItems);
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._forClaudeEntity() }),
    ];
    const assignmentsEntity = this._assignmentsEntity();
    if (assignmentsEntity) {
      this._subs.push(
        c.subscribeMessage((m) => {
          this._assignmentsItems = (m && Array.isArray(m.items)) ? m.items : [];
          this._assignmentsLoaded = true;
          this._pruneChkDone(assignmentsEntity, this._assignmentsItems);
          this._render();
        }, { type: "todo/item/subscribe", entity_id: assignmentsEntity })
      );
    }
  }

  _pruneChkDone(entity, items) {
    if (!entity || !this._chkDone || !this._chkDone.size) return;
    const prefix = `${entity}:`;
    const openUids = new Set(
      (items || []).filter((it) => it && it.status === "needs_action" && it.uid).map((it) => String(it.uid))
    );
    for (const k of [...this._chkDone]) {
      if (k.startsWith(prefix) && !openUids.has(k.slice(prefix.length))) {
        this._chkDone.delete(k);
      }
    }
  }

  _renderChkBtn(entity, uid, busy) {
    return `<button class="chk" type="button" data-chk-entity="${esc(entity)}" data-chk-uid="${esc(uid)}" aria-label="Check Off"${busy ? " disabled" : ""}></button>`;
  }

  async _onCheckOff(item) {
    if (!item || !item.entity || !item.uid || !this._hass || typeof this._hass.callService !== "function") return;
    const key = `${item.entity}:${item.uid}`;
    if (!this._chkBusy) this._chkBusy = new Set();
    if (!this._chkDone) this._chkDone = new Set();
    if (this._chkBusy.has(key)) return;
    this._chkBusy.add(key);
    this._render();
    const isClaude = item.kind === "claude";
    try {
      await this._hass.callService(
        "todo",
        "update_item",
        { item: item.uid, status: "completed" },
        { entity_id: item.entity }
      );
      this._chkBusy.delete(key);
      this._chkDone.add(key);
      this._toast(`${isClaude ? "Removed" : "Checked Off"}: ${item.summary}`);
    } catch (e) {
      this._chkBusy.delete(key);
      this._chkDone.delete(key);
      this._toast(`${isClaude ? "Couldn't Remove" : "Couldn't Check Off"}: ${(e && e.message) || e}`);
    }
    this._render();
  }

  _formatStatusFor(pubDate, statusText, now, { prefix = "", isExtra = false } = {}) {
    const pre = prefix ? `${prefix} ` : "";
    if (!pubDate) {
      if (isExtra) {
        return now.getHours() >= 6
          ? { tone: "bad", text: `${pre}Not Updated This Morning` }
          : null;
      }
      return { tone: "warn", text: "Today Page Not Updated Yet" };
    }
    if (sameLocalDay(pubDate, now)) {
      const timeStr = fmtClockAmPm(pubDate);
      if (/^issues\b/i.test(statusText)) {
        const detail = statusText.replace(/^issues[\s:–—-]*/i, "").trim();
        return {
          tone: "warn",
          text: detail ? `${pre}Updated ${timeStr} With Issues · ${detail}` : `${pre}Updated ${timeStr} With Issues`,
        };
      }
      return {
        tone: "good",
        text: statusText ? `${pre}Updated ${timeStr} · ${statusText}` : `${pre}Updated ${timeStr}`,
      };
    }
    if (isExtra) {
      return now.getHours() >= 6
        ? { tone: "bad", text: `${pre}Not Updated This Morning` }
        : null;
    }
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (nowMin < 6 * 60 + 30) {
      return {
        tone: "info",
        text: `Today's Brief Lands About 5:50 AM · Showing ${DAYS[pubDate.getDay()]} ${fmtClockAmPm(pubDate)}`,
      };
    }
    return {
      tone: "bad",
      text: `Not Updated This Morning · Last Update ${DAYS[pubDate.getDay()]} ${MONTHS[pubDate.getMonth()]} ${pubDate.getDate()}, ${fmtClockAmPm(pubDate)}`,
    };
  }

  _renderRunStatuses(now) {
    const lines = [];
    const statusCfg = this._statusConfig();
    if (statusCfg) {
      const pubSt = readHaState(this._hass, statusCfg.published);
      const pubDate = pubSt ? parseLocalDateTime(pubSt.state) : null;
      const txtSt = readHaState(this._hass, statusCfg.text);
      const statusText = txtSt ? String(txtSt.state).trim() : "";
      const res = this._formatStatusFor(pubDate, statusText, now);
      if (res) lines.push(res);
    }
    for (const entry of this._extraStatusConfig()) {
      const show = String(entry.show || "").trim().toLowerCase();
      const matches = (show === "sunday" && now.getDay() === 0) || (show === "day2" && now.getDate() === 2);
      if (!matches) continue;
      const pubSt = readHaState(this._hass, entry.published);
      const pubDate = pubSt ? parseLocalDateTime(pubSt.state) : null;
      const txtSt = readHaState(this._hass, entry.text);
      const statusText = txtSt ? String(txtSt.state).trim() : "";
      const res = this._formatStatusFor(pubDate, statusText, now, { prefix: String(entry.name || "").trim(), isExtra: true });
      if (res) lines.push(res);
    }
    if (!lines.length) return "";
    return `<div class="run-statuses">${lines.map((l) =>
      `<div class="run-status status-${esc(l.tone)}"><span class="dot status-dot"></span><span class="run-status-text">${esc(l.text)}</span></div>`
    ).join("")}</div>`;
  }

  // Today's high and low from the same forecast the other pages use; the brief's own numbers are the backup
  _forecastToday(now) {
    // A sensor that keeps the day's real high and low; the forecast alone only covers the hours left
    const t = ((readHaState(this._hass, this._config.weather_today) || {}).attributes) || {}, pad = (v) => String(v).padStart(2, "0");
    if (t.day === `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` && Number.isFinite(t.high) && Number.isFinite(t.low)) return { high: `${Math.round(t.high)}°F`, low: `${Math.round(t.low)}°F` };
    const h = this._hass, id = this._weatherEntity();
    if (id && h && typeof h.callWS === "function" && !(Date.now() - (this._fcAt || 0) < 1800000)) {
      this._fcAt = Date.now();
      Promise.resolve(h.callWS({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "daily" }, target: { entity_id: id }, return_response: true })).then((r) => {
        this._fc = ((((r && r.response) || {})[id] || {}).forecast) || null;
        if (this._fc && !this._hasFocusedInput()) this._render();
      }).catch(() => {});
    }
    const d = (this._fc || []).find((x) => new Date(x.datetime).toDateString() === now.toDateString()), ok = (v) => v !== null && v !== undefined && Number.isFinite(Number(v));
    return d && ok(d.temperature) && ok(d.templow) ? { high: `${Math.round(d.temperature)}°F`, low: `${Math.round(d.templow)}°F` } : null;
  }

  _getLiveWeather() {
    const st = readHaState(this._hass, this._weatherEntity());
    if (!st) return null;
    const k = String(st.state).trim().toLowerCase();
    const mapped = HA_WEATHER_MAP[k] || { label: toTitleCase(k.replace(/[-_]/g, " ")), icon: weatherIconFor(k) };
    let temp = "";
    const rawTemp = st.attributes && st.attributes.temperature;
    if (rawTemp != null && rawTemp !== "" && !isNaN(Number(rawTemp))) {
      let tf = Number(rawTemp);
      if (st.attributes.temperature_unit === "°C") tf = (tf * 9) / 5 + 32;
      temp = ensureFahrenheit(String(Math.round(tf * 10) / 10));
    }
    return { temp, condition: mapped.label, icon: mapped.icon };
  }

  _getLiveTruck() {
    const socSt = readHaState(this._hass, this._truckSocEntity());
    const rngSt = readHaState(this._hass, this._truckRangeEntity());
    const plugSt = readHaState(this._hass, this._truckPlugEntity());
    const lockEntity = this._truckLockEntity();
    const lockSt = lockEntity ? readHaState(this._hass, lockEntity) : null;
    const soc = socSt && !isNaN(parseFloat(socSt.state)) ? `${Math.round(parseFloat(socSt.state))}%` : "";
    const range = rngSt && !isNaN(parseFloat(rngSt.state)) ? `${Math.round(parseFloat(rngSt.state))} mi` : "";
    const plugRaw = plugSt ? String(plugSt.state).trim().toUpperCase() : "";
    const plug = plugRaw === "CONNECTED" ? "Plugged In" : plugRaw === "DISCONNECTED" ? "Unplugged" : "";
    const lockRaw = lockSt ? String(lockSt.state).trim().toLowerCase() : "";
    const lock = lockRaw === "locked" ? "Locked" : lockRaw === "unlocked" ? "Unlocked" : "";
    const lockWarn = lockRaw === "unlocked";
    if (!soc && !range && !plug && !lock) return null;
    return { soc, range, plug, lock, lockWarn, hasAny: true };
  }

  _getLiveHandling(now) {
    const sensorSt = readHaState(this._hass, this._handlingSensorEntity());
    const nextSt = readHaState(this._hass, this._handlingNextEntity());
    if (!sensorSt && !nextSt) return null;
    const sensorText = sensorSt ? String(sensorSt.state).trim() : "";
    const isAllOk = !sensorText || /^All OK/i.test(sensorText);
    const count = isAllOk ? 0 : sensorText.split(/,\s*/).filter(Boolean).length;
    const nextDate = nextSt ? parseDate(nextSt.state) : null;
    const hasFutureNext = !!(nextDate && nextDate.getTime() > now.getTime());
    const stats = hasFutureNext
      ? [
          { label: "No Handling", value: String(count) },
          { label: "Handling OK", value: sameLocalDay(nextDate, now) ? fmtHourMinAmPm(nextDate) : `${DAYS[nextDate.getDay()]} ${fmtHourMinAmPm(nextDate)}` },
        ]
      : [{ label: "Handling", value: "All OK" }];
    const line = !isAllOk ? { text: `No handling: ${sensorText}` } : null;
    return { stats, line };
  }

  _getLivePeak(liveTruck) {
    const textSt = readHaState(this._hass, this._peakTextEntity());
    const onSt = readHaState(this._hass, this._peakOnEntity());
    const heldSt = readHaState(this._hass, this._peakHeldEntity());
    const baseText = textSt ? String(textSt.state).trim() : "";
    const isPeakOn = !!(onSt && String(onSt.state).trim().toLowerCase() === "on");
    const isPeakHeld = !!(heldSt && String(heldSt.state).trim().toLowerCase() === "on");
    if (!baseText && !isPeakOn) return null;
    let text = `Last Peak: ${baseText}`;
    if (isPeakOn) {
      const parts = ["On-Peak Now"]; // the text is how the last peak went, so it waits until this one is over
      if (isPeakHeld) parts.push("Charging Held");
      text = parts.join(" · ");
    }
    const isPluggedIn = !!(liveTruck && liveTruck.plug === "Plugged In");
    const flag = isPeakOn && !isPeakHeld && isPluggedIn ? "warn" : undefined;
    return { text, ...(flag ? { flag } : {}) };
  }

  _getLiveHa() {
    if (!this._hass || !this._hass.states) return null;
    const updates = [];
    for (const [id, st] of Object.entries(this._hass.states)) {
      if (!id.startsWith("update.")) continue;
      if (st && String(st.state).trim().toLowerCase() === "on") {
        const name = (st.attributes && (st.attributes.title || st.attributes.friendly_name)) || id;
        updates.push(String(name).trim());
      }
    }
    if (!updates.length) {
      return { text: "HA: Up to Date" };
    }
    const noun = updates.length === 1 ? "Update" : "Updates";
    return {
      text: `HA: ${updates.length} ${noun} – ${updates.slice(0, 3).join(", ")}`,
      flag: "warn",
    };
  }

  _getLiveMailToday(now) {
    const st = readHaState(this._hass, this._mailTodayEntity());
    if (!st) return "";
    const val = String(st.state).trim();
    if (!val) return "";
    const changed = parseDate(st.last_changed);
    if (!changed) return "";
    if (phoenixDayKey(changed.getTime()) !== phoenixDayKey(now.getTime())) return "";
    return `Mail: ${val}`;
  }

  _getLiveLeave(now) {
    const textSt = readHaState(this._hass, this._leaveTextEntity());
    const timeSt = readHaState(this._hass, this._leaveTimeEntity());
    const text = textSt ? String(textSt.state).trim() : "";
    const tsSec = timeSt && timeSt.attributes && timeSt.attributes.timestamp != null ? Number(timeSt.attributes.timestamp) : NaN;
    if (!text || isNaN(tsSec)) return null;
    if (tsSec * 1000 < now.getTime() - 10 * 60 * 1000) return null;
    return { text };
  }

  async _fetchAnimalStatus() {
    if (!this._hass || typeof this._hass.callService !== "function" || this._animalStatusInFlight) return;
    const scriptCfg = this._animalStatusScript();
    const dot = scriptCfg.indexOf(".");
    const domain = dot !== -1 ? scriptCfg.slice(0, dot) : "script";
    const service = dot !== -1 ? scriptCfg.slice(dot + 1) : scriptCfg;
    this._animalStatusInFlight = true;
    this._lastAnimalStatusFetch = Date.now();
    try {
      const res = await this._hass.callService(domain, service, {}, undefined, false, true);
      const rawLines = res && res.response && res.response.lines;
      if (rawLines && typeof rawLines === "object") {
        const parsed = [];
        for (const key of ["freezer", "stepups", "wc", "gear", "molts"]) {
          const val = typeof rawLines[key] === "string" ? rawLines[key].trim() : "";
          if (!val) continue;
          const flag = (/^Freezer:/i.test(val) || /\bdue\b/i.test(val)) ? "warn" : undefined;
          parsed.push({ text: val, ...(flag ? { flag } : {}) });
        }
        this._animalStatusCache = parsed;
        this._render();
      }
    } catch (e) {
      // Fall back to cache or brief's animals lines.
    } finally {
      this._animalStatusInFlight = false;
    }
  }

  _scheduleReptileAnimalStatus() {
    const elapsed = Date.now() - (this._lastAnimalStatusFetch || 0);
    if (elapsed >= ANIMAL_STATUS_TTL_MS || elapsed >= ANIMAL_STATUS_DEBOUNCE_MS) {
      if (this._reptileAnimalStatusTimer) {
        clearTimeout(this._reptileAnimalStatusTimer);
        this._reptileAnimalStatusTimer = null;
      }
      this._fetchAnimalStatus();
    } else if (!this._reptileAnimalStatusTimer) {
      this._reptileAnimalStatusTimer = setTimeout(() => {
        this._reptileAnimalStatusTimer = null;
        this._fetchAnimalStatus();
      }, ANIMAL_STATUS_DEBOUNCE_MS - elapsed);
      if (this._reptileAnimalStatusTimer && typeof this._reptileAnimalStatusTimer.unref === "function") {
        this._reptileAnimalStatusTimer.unref();
      }
    }
  }

  // Same source as the Home page (its allowance for small misses included), so the two pages can't disagree.
  _roomStatus() {
    const st = this._hass && this._hass.states && this._hass.states[this._config && this._config.animal_status];
    const a = st && st.attributes;
    const total = a ? Number(a.habitats) : 0;
    const off = a ? Number(a.habitat_issues) : NaN;
    if (!(total > 0) || !Number.isFinite(off)) return null;
    const offTargetLines = (Array.isArray(a.problems) ? a.problems : [])
      .map((p) => String(p).split("|").map((x) => x.trim()))
      .filter((p) => p[0])
      .map((p) => ({ text: p[1] ? `${p[0]}: ${p[1]}` : p[0], flag: p[0] === "Slightly Off" ? "" : "warn" }));
    return { onTarget: total - off, total, statValue: `${total - off}/${total}`, offTargetLines };
  }

  _getLiveReptiles() {
    const room = this._roomStatus();
    if (room) return room;
    const arc = window.ARC;
    if (!this._hass || !this._reptileItems || !this._reptileItems.length || !arc || typeof arc.readSensor !== "function") {
      return null;
    }
    const displayNames = arc.DISPLAY_NAMES || {};
    let totalWithSensors = 0;
    let onTargetCount = 0;
    const offTargetLines = [];
    for (const it of this._reptileItems) {
      if (!it) continue;
      const d = parse(it.description);
      if (d.archived) continue;
      if (!d.haTemp && !d.haRh) continue;
      const r = arc.readSensor(this._hass, { haTemp: d.haTemp, haRh: d.haRh, tgt: d.tgt, sensorId: d.sensorId, id: d.id });
      if (!r) continue;
      // (an animal with no range at this hour, a night with only Day targets, is left out of the count: nothing to be on
      // or off; a side with no range is left out, as Corkbark judges it; Duet E17 #4)
      const hasT = !!(d.haTemp && Array.isArray(r.tr)), hasH = !!(d.haRh && Array.isArray(r.hrng));
      if (!hasT && !hasH) continue;
      totalWithSensors++;
      const tOk = hasT ? r.inT === true : true;
      const hOk = hasH ? r.inH === true : true;
      if (tOk && hOk) onTargetCount++;
      if (r.inT === false || r.inH === false) {
        const name = (d.id && displayNames[d.id]) || it.summary || d.id || "";
        const parts = [];
        if (r.inT === false && r.tr) {
          parts.push(`${r.tf.toFixed(1)}°F (target ${r.tr[0]}–${r.tr[1]}°F)`);
        }
        if (r.inH === false && r.hrng) {
          parts.push(`${r.hv.toFixed(1)}% RH (target ${r.hrng[0]}–${r.hrng[1]}%)`);
        }
        if (parts.length) {
          offTargetLines.push({ text: `${name}: ${parts.join(" · ")}`, flag: "warn" });
        }
      }
    }
    if (!totalWithSensors) return null;
    return {
      onTarget: onTargetCount,
      total: totalWithSensors,
      statValue: `${onTargetCount}/${totalWithSensors}`,
      offTargetLines,
    };
  }

  _unsubscribe() {
    (this._subs || []).forEach((p) => Promise.resolve(p).then((u) => typeof u === "function" && u()).catch(() => {}));
    this._subs = null;
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 4000 }, bubbles: true, composed: true }));
  }

  _openReplyRefs() {
    const refs = new Set();
    for (const it of this._replyItems || []) {
      if (!it || it.status !== "needs_action") continue;
      const j = parse(it.description);
      if (typeof j.ref === "string" && j.ref) refs.add(j.ref);
    }
    return refs;
  }

  _allReplyRefs() {
    const refs = new Set();
    for (const it of this._replyItems || []) {
      if (!it) continue;
      const j = parse(it.description);
      if (typeof j.ref === "string" && j.ref) refs.add(j.ref);
    }
    return refs;
  }

  async _sendReply(kind, ref, value, label) {
    try {
      const res = await this._hass.connection.sendMessagePromise({
        type: "call_service",
        domain: "script",
        service: "brief_reply",
        service_data: { kind, ref, value, label },
        return_response: true,
      });
      const out = res && res.response;
      if (!out || out.ok !== true) {
        const err = (out && out.error) || "Unknown error";
        this._toast(`⚠️ Couldn't queue that: ${err}`);
        return false;
      }
      this._toast(`✓ Queued: ${label}`);
      return true;
    } catch (e) {
      this._toast(`⚠️ Couldn't queue that: ${(e && e.message) || e}`);
      return false;
    }
  }

  async _onAction(entry, action) {
    const key = entry.key;
    if (this._busy[key]) return;
    if (action.kind === "recat") {
      this._recatOpen = this._recatOpen === key ? null : key;
      this._render();
      return;
    }
    const ref = entry.id || "";
    const value = action.value !== undefined && action.value !== null ? String(action.value) : "";
    const label = `${shortText(entry.text)} · ${action.label}`;
    this._busy[key] = true;
    this._render();
    const ok = await this._sendReply(action.kind, ref, value, label);
    delete this._busy[key];
    if (ok) {
      this._queued.add(key);
      if (this._recatOpen === key) this._recatOpen = null;
    }
    this._render();
  }

  async _onRecatNote(entry) {
    const key = entry.key;
    if (this._busy[key]) return;
    const input = this.shadowRoot && this.shadowRoot.getElementById("recat-note");
    const text = input ? String(input.value || "").trim() : "";
    if (!text) { this._toast("Type What It Was First"); return; }
    const ref = entry.id || "";
    const full = String(entry.text || "").trim();
    const value = `About this charge: "${full}". Stephen says it was: ${text}. Pick the best category for it, apply it, and tell him which one you chose.`;
    this._recatDraft = text;
    this._busy[key] = true;
    this._render();
    const ok = await this._sendReply("note", ref, value, `${shortText(entry.text)} → "${text}"`);
    delete this._busy[key];
    if (ok) {
      this._queued.add(key);
      this._recatDraft = "";
      if (this._recatOpen === key) this._recatOpen = null;
    }
    this._render();
  }

  async _onRecatPick(entry, category) {
    const key = entry.key;
    if (this._busy[key]) return;
    const ref = entry.id || "";
    const label = `${shortText(entry.text)} → ${category}`;
    this._busy[key] = true;
    this._render();
    const ok = await this._sendReply("recat", ref, category, label);
    delete this._busy[key];
    if (ok) {
      this._queued.add(key);
      if (this._recatOpen === key) this._recatOpen = null;
    }
    this._render();
  }

  async _onNoteSend() {
    if (this._noteBusy) return;
    const input = this.shadowRoot && this.shadowRoot.getElementById("note-input");
    const text = input ? input.value.trim() : "";
    if (!text) {
      this._toast("Type something first");
      return;
    }
    const label = text.length > 120 ? text.slice(0, 119).trimEnd() + "…" : text;
    this._noteBusy = true;
    this._noteDraft = text;
    this._render();
    const ok = await this._sendReply("note", "", text, label);
    if (ok) {
      this._noteDraft = "";
      const cur = this.shadowRoot && this.shadowRoot.getElementById("note-input");
      if (cur) cur.value = "";
    }
    this._noteBusy = false;
    this._render();
  }

  _jumpToFirstOpen(openTargets) {
    if (!openTargets || !openTargets.length) return;
    const target = openTargets[0];
    let needRender = false;
    if (target.weekly && this._weeklyExpanded !== true) {
      this._weeklyExpanded = true;
      needRender = true;
    }
    if (target.purchases && !this._purchasesExpanded) {
      this._purchasesExpanded = true;
      needRender = true;
    }
    if (target.tileId && !this._openRows.has(target.tileId)) {
      const collapsedRow = this.shadowRoot && [...this.shadowRoot.querySelectorAll(".tile.row.collapsed")].find((n) => n.dataset.tile === target.tileId);
      if (collapsedRow) {
        this._openRows.add(target.tileId);
        needRender = true;
      }
    }
    if (target.tileId && !this._expandedTiles.has(target.tileId)) {
      const existing = this.shadowRoot && [...this.shadowRoot.querySelectorAll("[data-line-key]")].find((n) => n.dataset.lineKey === target.key);
      if (!existing) {
        this._expandedTiles.add(target.tileId);
        needRender = true;
      }
    }

    this._highlightKey = target.key;
    this._highlightTile = null;
    if (this._highlightTimer) {
      clearTimeout(this._highlightTimer);
      this._highlightTimer = null;
    }
    if (needRender) this._render();

    const r = this.shadowRoot;
    if (!r) return;
    r.querySelectorAll(".tile.highlight").forEach((n) => n.classList.remove("highlight"));
    const el = [...r.querySelectorAll("[data-line-key]")].find((n) => n.dataset.lineKey === target.key);
    if (el) {
      if (!needRender) el.classList.add("highlight");
      if (typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      this._highlightTimer = setTimeout(() => {
        this._highlightKey = null;
        this._highlightTimer = null;
        if (el && el.classList) el.classList.remove("highlight");
      }, 1500);
    }
  }

  _jumpToNeeds() {
    this._highlightKey = null;
    this._highlightTile = "needs";
    if (this._highlightTimer) {
      clearTimeout(this._highlightTimer);
      this._highlightTimer = null;
    }
    const r = this.shadowRoot;
    if (!r) return;
    const collapsedNeeds = r.querySelector('[data-tile="needs"].row.collapsed');
    if (collapsedNeeds) {
      this._openRows.add("needs");
      this._render();
    }
    r.querySelectorAll(".highlight").forEach((n) => n.classList.remove("highlight"));
    const el = r.querySelector('[data-tile="needs"]');
    if (el) {
      el.classList.add("highlight");
      if (typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      this._highlightTimer = setTimeout(() => {
        this._highlightTile = null;
        this._highlightTimer = null;
        if (el && el.classList) el.classList.remove("highlight");
      }, 1500);
    }
  }

  _prepareLine(line, { prefix, secIdx, lineIdx, categories, openRefs, entries, targetMeta }) {
    const id = typeof line.id === "string" ? line.id : "";
    const key = id ? `${prefix}${id}` : `${prefix}_s${secIdx}_l${lineIdx}`;
    const actions = cleanActions(line);
    const entry = { key, id, text: line.text, actions, categories };
    entries.set(key, entry);

    const isDone = isLineDone(line);
    const isQueued = !isDone && (this._queued.has(key) || (id && openRefs.has(id)));
    const isOpen = !isDone && !isQueued && actions.length > 0;
    const busy = !!this._busy[key];

    return { line, id, key, actions, entry, isDone, isQueued, isOpen, busy, categories, targetMeta };
  }

  _renderPickerHtml(info) {
    if (this._recatOpen !== info.key) return "";
    const catBtns = info.categories.length
      ? info.categories.map((cat, ci) =>
          `<button class="act pick-btn" type="button" data-pick-key="${esc(info.key)}" data-cat-idx="${ci}" ${info.busy ? "disabled" : ""}>${esc(cat)}</button>`
        ).join("")
      : `<div class="muted">No categories configured.</div>`;
    return `<div class="picker" data-picker-for="${esc(info.key)}"><div class="picker-label">Choose Category</div>${catBtns}<button class="act cancel-btn" type="button" data-pick-cancel="${esc(info.key)}" ${info.busy ? "disabled" : ""}>Cancel</button><div class="picker-label">Not Sure? Say What It Was</div><div class="picker-note"><input id="recat-note" type="text" maxlength="200" placeholder="House plant, birthday gift…" data-note-key="${esc(info.key)}" ${info.busy ? "disabled" : ""}><button class="act primary" type="button" data-note-send="${esc(info.key)}" ${info.busy ? "disabled" : ""}>Send</button></div></div>`;
  }

  _renderStatusAndActions(info, opts = {}) {
    let chipHtml = "";
    let actionsHtml = "";
    let pickerHtml = "";

    if (info.isDone) {
      chipHtml = `<span class="chip done">${esc(doneChipText(info.line))}</span>`;
    } else if (info.isQueued) {
      chipHtml = `<span class="chip queued">✓ Queued</span>`;
    } else if (info.actions.length) {
      if (opts.purchaseMode) {
        const recatIdx = info.actions.findIndex((a) => a.kind === "recat");
        const otherBtns = info.actions
          .map((a, ai) => ({ a, ai }))
          .filter(({ a }) => a.kind !== "recat")
          .map(({ a, ai }) =>
            `<button class="act" type="button" data-line-key="${esc(info.key)}" data-act-idx="${ai}" data-kind="${esc(a.kind)}" ${info.busy ? "disabled" : ""}>${esc(a.label)}</button>`
          ).join("");
        const recatBtn = recatIdx !== -1
          ? `<button class="act icon-act" type="button" aria-label="Recategorize" title="Recategorize" data-line-key="${esc(info.key)}" data-act-idx="${recatIdx}" data-kind="recat" ${info.busy ? "disabled" : ""}>✏️</button>`
          : "";
        actionsHtml = `<div class="purchase-acts">${recatBtn}${otherBtns}</div>`;
      } else {
        actionsHtml = `<div class="actions">${info.actions.map((a, ai) =>
          `<button class="act" type="button" data-line-key="${esc(info.key)}" data-act-idx="${ai}" data-kind="${esc(a.kind)}" ${info.busy ? "disabled" : ""}>${esc(a.label)}</button>`
        ).join("")}</div>`;
      }
      pickerHtml = this._renderPickerHtml(info);
    }

    return { chipHtml, actionsHtml, pickerHtml };
  }

  _lineClasses(info, extra = "") {
    const flagCls = info.line.flag === "urgent" ? " urgent" : info.line.flag === "warn" ? " warn" : "";
    const hlCls = this._highlightKey === info.key ? " highlight" : "";
    const ex = extra ? ` ${extra}` : "";
    return `line${flagCls}${hlCls}${ex}`;
  }

  _renderStandardLine(info, opts = {}) {
    const { chipHtml, actionsHtml, pickerHtml } = this._renderStatusAndActions(info, opts);
    const displayText = opts.displayText !== undefined ? opts.displayText : info.line.text;
    const prefixHtml = opts.prefixHtml || "";
    const suffixChips = opts.suffixHtml || "";
    const cls = this._lineClasses(info, opts.extraClass || "");

    if (opts.purchaseMode) {
      return `<div class="${cls}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}"><div class="purchase-main"><span class="ltext">${emph(displayText)}</span>${chipHtml}${actionsHtml}</div>${pickerHtml}</div>`;
    }
    return `<div class="${cls}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}"><div class="lrow">${prefixHtml}<span class="ltext">${emph(displayText)}</span>${suffixChips}${chipHtml}</div>${actionsHtml}${pickerHtml}</div>`;
  }

  _selectVisibleIndices(items, tileId) {
    const total = items.length;
    if (total <= MAX_COLLAPSED_LINES) {
      return { visibleSet: null, collapsed: false, canCollapse: false, total };
    }
    const openCount = items.filter((it) => it.isOpen).length;
    const canCollapse = openCount < total;
    if (!canCollapse) {
      return { visibleSet: null, collapsed: false, canCollapse: false, total };
    }
    const expanded = this._expandedTiles.has(tileId);
    if (expanded) {
      return { visibleSet: null, collapsed: false, canCollapse: true, total };
    }
    const visibleSet = new Set();
    items.forEach((it, idx) => { if (it.isOpen) visibleSet.add(idx); });
    for (let i = 0; i < total && visibleSet.size < MAX_COLLAPSED_LINES; i++) {
      visibleSet.add(i);
    }
    return { visibleSet, collapsed: true, canCollapse: true, total };
  }

  _renderToggleBtn(tileId, vis) {
    if (!vis.canCollapse) return "";
    const label = vis.collapsed ? `Show All (${vis.total})` : "Show Less";
    return `<button class="show-toggle" type="button" data-tile-toggle="${esc(tileId)}" aria-expanded="${vis.collapsed ? "false" : "true"}">${esc(label)}</button>`;
  }

  _renderStatsHtml(stats) {
    if (!stats || !stats.length) return "";
    const list = stats.slice(0, 3);
    return `<div class="stats-row" style="--stat-cols:${list.length}">${list.map((st) => {
      const { main, sub } = splitStatValue(st.value);
      const valHtml = sub
        ? `<div class="stat-val"><span class="stat-main">${esc(main)}</span> <span class="stat-sub">${esc(sub)}</span></div>`
        : `<div class="stat-val"><span class="stat-main">${esc(main)}</span></div>`;
      return `<div class="stat">${valHtml}<div class="stat-lbl">${esc(st.label)}</div></div>`;
    }).join("")}</div>`;
  }

  _renderTileShell({ tileId, icon, title, subtitle = "", rightMeta = "", edgeCls = "edge-accent", stats = [], bodyHtml = "", extraCls = "", footerHtml = "", order = null, row = false, summary = "", hasOpen = false }) {
    if (!this._openRows) this._openRows = new Set();
    if (!this._rowsSeen) this._rowsSeen = new Set();
    const hlCls = this._highlightTile === tileId ? " highlight" : "";
    const styleAttr = order !== null && order !== undefined ? ` style="order:${order}"` : "";
    const metaHtml = rightMeta ? `<span class="tile-meta">${rightMeta}</span>` : "";
    const subHtml = subtitle ? `<div class="tile-sub">${esc(subtitle)}</div>` : "";

    let rowCls = "";
    let headHtml = `<div class="tile-head">
        <div class="tile-head-left">
          <ha-icon class="tile-icon" icon="${esc(icon)}"></ha-icon>
          <h2 class="tile-title">${esc(title)}</h2>
        </div>
        ${metaHtml}
      </div>`;

    if (row) {
      const hasOpenReply = Boolean(hasOpen) || /data-act-idx="/.test(bodyHtml);
      if (!this._rowsSeen.has(tileId)) {
        this._rowsSeen.add(tileId);
        if (hasOpenReply) this._openRows.add(tileId);
      }
      const isOpen = this._openRows.has(tileId);
      rowCls = ` row ${isOpen ? "open" : "collapsed"}`;

      let summaryText = typeof summary === "string" ? summary.trim() : "";
      if (!summaryText && Array.isArray(stats) && stats.length) {
        const statParts = stats
          .filter((st) => st && /\d/.test(String(st.value || "")))
          .map((st) => [String(st.value || "").trim(), String(st.label || "").trim()].filter(Boolean).join(" "));
        if (statParts.length) summaryText = statParts.join(" · ");
      }
      if (!summaryText && bodyHtml) {
        summaryText = firstLineTextFromHtml(bodyHtml);
      }

      const warnMatches = bodyHtml.match(/\bclass="line\s+[^"]*\b(?:warn|urgent)\b[^"]*"/g);
      const warnCount = warnMatches ? warnMatches.length : 0;
      const statusHtml = warnCount > 0
        ? `<span class="row-warn"><span class="dot warn-dot"></span><span class="row-warn-num">${warnCount}</span></span>`
        : `<span class="row-ok"><ha-icon class="row-ok-icon" icon="mdi:check-circle-outline"></ha-icon></span>`;

      headHtml = `<div class="tile-head">
        <button class="row-head" type="button" data-row-toggle="${esc(tileId)}" aria-expanded="${isOpen ? "true" : "false"}">
          <span class="row-ico"><ha-icon class="tile-icon" icon="${esc(icon)}"></ha-icon></span>
          <span class="row-mid">
            <span class="row-title-row"><span class="tile-title">${esc(title)}</span>${metaHtml}</span>
            ${summaryText ? `<span class="row-summary">${esc(summaryText)}</span>` : ""}
          </span>
          <span class="row-right">
            ${statusHtml}
            <ha-icon class="row-chev" icon="mdi:chevron-right"></ha-icon>
          </span>
        </button>
      </div>`;
    }

    const cls = `tile ${edgeCls}${extraCls ? ` ${extraCls}` : ""}${hlCls}${rowCls}`;
    return `<section class="${cls}" data-tile="${esc(tileId)}"${styleAttr}>
      ${headHtml}
      ${subHtml}
      ${this._renderStatsHtml(stats)}
      <div class="tile-body">${bodyHtml}</div>
      ${footerHtml}
    </section>`;
  }

  _renderWeekly(weekly, brief, now, openRefs, entries, openTargets) {
    const weeklyWrittenDate = weekly ? parseDate(weekly.written) : null;
    const weeklyUpdatedDate = weekly ? parseDate(weekly.updated) : null;
    const showWeekly = !!(weekly && weeklyWrittenDate && (now.getTime() - weeklyWrittenDate.getTime()) <= EIGHT_DAYS_MS);
    if (!showWeekly) return { show: false, prominent: false, expanded: false, html: "" };

    const weeklyProminent = phoenixDayOfWeek(now) === 0;
    const weeklyExpanded = weeklyProminent ? true : this._weeklyExpanded === true;
    const weeklyCats = weekly.categories.length ? weekly.categories : (brief ? brief.categories : []);

    const secData = weekly.sections
      .map((s, origIdx) => ({ s, origIdx, lines: cleanLines(s), stats: cleanStats(s) }))
      .filter((x) => x.lines.length > 0);

    let openCount = 0;
    const openInfos = [];
    const allLines = [];
    const sectionsHtml = secData.map(({ s, origIdx, lines, stats }) => {
      const subTitle = toTitleCase(s.title || s.key || "");
      const linesHtml = lines.map((line, li) => {
        allLines.push(line);
        const info = this._prepareLine(line, {
          prefix: "w:",
          secIdx: origIdx,
          lineIdx: li,
          categories: weeklyCats,
          openRefs,
          entries,
        });
        if (info.isOpen) {
          openCount++;
          openInfos.push(info);
          openTargets.push({ key: info.key, id: info.id, weekly: true, purchases: false, tileId: null });
        }
        return this._renderStandardLine(info);
      }).join("");

      return `<div class="sub-sec" data-sec-key="${esc(s.key || "")}">
        <div class="sub-title">${esc(subTitle)}</div>
        ${this._renderStatsHtml(stats)}
        <div class="lines">${linesHtml}</div>
      </div>`;
    }).join("");

    const edgeCls = edgeClassForLines(allLines);
    const writtenLabel = `Written ${fmtDayMonthDate(weeklyWrittenDate)}`;
    const pos = weeklyProminent ? "above" : "below";

    if (weeklyExpanded) {
      const metaParts = [writtenLabel];
      if (weeklyUpdatedDate) metaParts.push(`updated ${fmtTime(weeklyUpdatedDate)}`);
      const collapseBtn = !weeklyProminent
        ? `<button class="act weekly-collapse" type="button" data-weekly-toggle aria-expanded="true">Collapse</button>`
        : "";
      const html = `<section class="tile tile-full weekly-block expanded ${edgeCls}" data-tile="weekly" data-weekly-pos="${pos}">
        <div class="weekly-head">
          <div class="weekly-head-main">
            <div class="weekly-head-row">
              <ha-icon class="tile-icon" icon="mdi:calendar-week"></ha-icon>
              <span class="weekly-title">This Week</span>
              <span class="meta">${esc(metaParts.join(" · "))}</span>
            </div>
            ${weekly.shape ? `<div class="shape">${esc(weekly.shape)}</div>` : ""}
          </div>
          ${collapseBtn}
        </div>
        <div class="tile-body">${sectionsHtml}</div>
      </section>`;
      return { show: true, prominent: weeklyProminent, expanded: true, html };
    }

    const openLabel = openCount > 0 ? `${openCount} Open` : "Nothing Open";
    const html = `<section class="tile tile-full weekly-block collapsed ${edgeCls}" data-tile="weekly" data-weekly-pos="below">
      <button class="weekly-toggle" type="button" data-weekly-toggle aria-expanded="false">
        <ha-icon class="tile-icon" icon="mdi:calendar-week"></ha-icon>
        <span class="weekly-title">This Week</span>
        <span class="weekly-sep" aria-hidden="true">·</span>
        <span class="meta">${esc(writtenLabel)}</span>
        <span class="weekly-sep" aria-hidden="true">·</span>
        <span class="weekly-open${openCount === 0 ? " none" : ""}">${esc(openLabel)}</span>
      </button>
      ${openInfos.length ? `<div class="lines weekly-left">${openInfos.slice(0, MAX_COLLAPSED_LINES).map((i) => this._renderStandardLine(i)).join("")}</div>` : ""}
    </section>`;
    return { show: true, prominent: false, expanded: false, html };
  }

  _isMonthlyVisible(monthly, now, allReplyRefs) {
    const writtenDate = monthly ? parseDate(monthly.written) : null;
    if (!monthly || !writtenDate) return false;
    if (now.getTime() > writtenDate.getTime() + SEVEN_DAYS_MS) return false;
    const actionLines = [];
    for (const s of monthly.sections || []) {
      for (const l of cleanLines(s)) {
        if (cleanActions(l).length > 0) actionLines.push(l);
      }
    }
    if (actionLines.length === 0) return true;
    const allAnswered = actionLines.every((l) => isLineDone(l) || (typeof l.id === "string" && l.id.length > 0 && allReplyRefs.has(l.id)));
    return !allAnswered;
  }

  _renderMonthly(monthly, brief, now, openRefs, allReplyRefs, entries, openTargets) {
    if (!this._isMonthlyVisible(monthly, now, allReplyRefs)) {
      return { show: false, html: "" };
    }
    const monthlyWrittenDate = parseDate(monthly.written);
    const monthlyUpdatedDate = parseDate(monthly.updated);
    const monthlyCats = monthly.categories.length ? monthly.categories : (brief ? brief.categories : []);

    const secData = monthly.sections
      .map((s, origIdx) => ({ s, origIdx, lines: cleanLines(s), stats: cleanStats(s) }))
      .filter((x) => x.lines.length > 0 || x.stats.length > 0);

    const allLines = [];
    const sectionsHtml = secData.map(({ s, origIdx, lines, stats }) => {
      const subTitle = toTitleCase(s.title || s.key || "");
      const linesHtml = lines.map((line, li) => {
        allLines.push(line);
        const info = this._prepareLine(line, {
          prefix: "m:",
          secIdx: origIdx,
          lineIdx: li,
          categories: monthlyCats,
          openRefs,
          entries,
        });
        if (info.isOpen) {
          openTargets.push({ key: info.key, id: info.id, weekly: false, monthly: true, purchases: false, tileId: null });
        }
        return this._renderStandardLine(info);
      }).join("");

      return `<div class="sub-sec" data-sec-key="${esc(s.key || "")}">
        <div class="sub-title">${esc(subTitle)}</div>
        ${this._renderStatsHtml(stats)}
        <div class="lines">${linesHtml}</div>
      </div>`;
    }).join("");

    const edgeCls = edgeClassForLines(allLines);
    const writtenLabel = `Written ${fmtDayMonthDate(monthlyWrittenDate)}`;
    const metaParts = [writtenLabel];
    if (monthlyUpdatedDate) metaParts.push(`updated ${fmtTime(monthlyUpdatedDate)}`);

    const html = `<section class="tile tile-full weekly-block monthly-block expanded ${edgeCls}" data-tile="monthly">
      <div class="weekly-head">
        <div class="weekly-head-main">
          <div class="weekly-head-row">
            <ha-icon class="tile-icon" icon="mdi:calendar-month"></ha-icon>
            <span class="weekly-title">This Month</span>
            <span class="meta">${esc(metaParts.join(" · "))}</span>
          </div>
          ${monthly.shape ? `<div class="shape">${esc(monthly.shape)}</div>` : ""}
        </div>
      </div>
      <div class="tile-body">${sectionsHtml}</div>
    </section>`;
    return { show: true, html };
  }

  _renderDailyTiles(brief, openRefs, entries, openTargets, { now = new Date(), writtenDate = null, liveTruck = null, liveReptiles = null, isEvening = false, chkItems = new Map() } = {}) {
    const tagged = brief.sections.map((s, origIdx) => ({ s, origIdx, key: normKey(s), lines: cleanLines(s), stats: cleanStats(s) }));

    let weatherSec = null;
    const tapSecs = [];
    let todaySec = null;
    let leaveSec = null;
    let moneySec = null;
    let purchasesSec = null;
    let mailSec = null;
    let handlingSec = null;
    let animalsSec = null;
    let enclosuresSec = null;
    const homeMap = { overnight: null, kitty: null, truck: null, peak: null, ha: null };
    let schoolSec = null;
    let needsSec = null;
    let headsSec = null;
    let inboxSec = null;
    let appliedSec = null;
    const otherSecs = [];

    for (const item of tagged) {
      const k = item.key;
      const tp = tapPriority(item.s);
      if (k === "weather") { if (!weatherSec) weatherSec = item; }
      else if (tp >= 0) { tapSecs.push({ ...item, pri: tp }); }
      else if (k === "today") { if (!todaySec) todaySec = item; }
      else if (k === "leave") { if (!leaveSec) leaveSec = item; }
      else if (k === "money") { if (!moneySec) moneySec = item; }
      else if (k === "purchases") { if (!purchasesSec) purchasesSec = item; }
      else if (k === "mail" || isHandlingSec(item.s) || k === "peak" || k === "ha" || k === "school") {
        // Card-owned live sections: ignore brief JSON for these keys.
      }
      else if (k === "animals") { if (!animalsSec) animalsSec = item; }
      else if (k === "enclosures") { if (!enclosuresSec) enclosuresSec = item; }
      else if (k in homeMap) { if (!homeMap[k]) homeMap[k] = item; }
      else if (k === "needs") { if (!needsSec) needsSec = item; }
      else if (k === "heads") { if (!headsSec) headsSec = item; }
      else if (k === "inbox") { if (!inboxSec) inboxSec = item; }
      else if (k === "applied") { if (!appliedSec) appliedSec = item; }
      else if (item.lines.length > 0 || item.stats.length > 0) { otherSecs.push(item); }
    }

    const tiles = [];
    const cats = brief.categories;

    // 1. Needs a Tap (full width, never collapses; ONLY lines with actions and not done)
    tapSecs.sort((a, b) => a.pri - b.pri || a.origIdx - b.origIdx);
    const tapPartitioned = tapSecs.map((sec) => {
      const eligible = [];
      const leftover = [];
      sec.lines.forEach((line, li) => {
        if (cleanActions(line).length > 0 && !isLineDone(line)) {
          eligible.push({ line, origLineIdx: li });
        } else {
          leftover.push({ line, origLineIdx: li });
        }
      });
      return { sec, eligible, leftover };
    });

    const tapWithEligible = tapPartitioned.filter((x) => x.eligible.length > 0);
    if (tapWithEligible.length > 0) {
      const tapLines = [];
      const tapBody = tapWithEligible.map(({ sec, eligible }) => {
        const subTitle = toTitleCase(sec.s.title || sec.s.key || "");
        const cardsHtml = eligible.map(({ line, origLineIdx }) => {
          tapLines.push(line);
          const info = this._prepareLine(line, { prefix: "", secIdx: sec.origIdx, lineIdx: origLineIdx, categories: cats, openRefs, entries });
          if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId: null });
          return this._renderStandardLine(info, { extraClass: "action-card" });
        }).join("");
        return `<div class="sub-sec" data-sec-key="${esc(sec.s.key || "")}">
          <div class="sub-title">${esc(subTitle)}</div>
          <div class="action-cards">${cardsHtml}</div>
        </div>`;
      }).join("");

      tiles.push({
        tileId: "needs-a-tap",
        full: true,
        height: 0,
        render: (order, row = false) => this._renderTileShell({
          tileId: "needs-a-tap",
          icon: "mdi:gesture-tap",
          title: "Needs A Tap",
          edgeCls: edgeClassForLines(tapLines),
          bodyHtml: tapBody,
          extraCls: "tile-full",
          order,
          row,
          hasOpen: true,
        }),
      });
    }

    // 2. Today (+ Leave)
    const todayLines = todaySec ? todaySec.lines : [];
    const liveLeave = this._getLiveLeave(now);
    const leaveLines = liveLeave ? [{ text: liveLeave.text, _isLive: true }] : (leaveSec ? leaveSec.lines : []);
    const todayStats = [...(todaySec ? todaySec.stats : []), ...(leaveSec ? leaveSec.stats : [])].slice(0, 3);
    if (todayLines.length || leaveLines.length || todayStats.length) {
      const tileId = "today";
      const leaveInfos = [];
      const leaveSecIdx = leaveSec ? leaveSec.origIdx : 900;
      const leaveHtml = leaveLines.map((line, li) => {
        const info = this._prepareLine(line, { prefix: "", secIdx: leaveSecIdx, lineIdx: li, categories: cats, openRefs, entries });
        leaveInfos.push(info);
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        const { chip: chipLabel, sub: subText, time: leaveTime } = parseLeaveLine(line.text);
        const leavePastCls = isTimePast(leaveTime, now) ? " past" : "";
        const { chipHtml, actionsHtml, pickerHtml } = this._renderStatusAndActions(info);
        const liveHtml = line._isLive ? LIVE_BADGE_HTML : "";
        const subHtml = subText ? `<div class="leave-sub">${esc(subText)}</div>` : "";
        return `<div class="${this._lineClasses(info, "leave-box")}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}">
          <div class="leave-top"><span class="leave-chip${leavePastCls}">${esc(chipLabel)}</span>${liveHtml}${chipHtml}</div>
          ${subHtml}${actionsHtml}${pickerHtml}
        </div>`;
      }).join("");

      const parsedToday = todayLines.map((line, li) => {
        const parsed = parseTimelineLine(line);
        const info = this._prepareLine(line, { prefix: "", secIdx: todaySec.origIdx, lineIdx: li, categories: cats, openRefs, entries });
        return { info, ...parsed };
      });
      const untimed = parsedToday.filter((x) => !x.time);
      const timed = parsedToday.filter((x) => !!x.time);
      const orderedToday = [...untimed, ...timed];

      orderedToday.forEach(({ info }) => {
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
      });

      const vis = this._selectVisibleIndices(orderedToday.map((x) => x.info), tileId);
      const visibleTodayInfos = [];
      const tlHtml = orderedToday.map((item, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        const { info, time, bodyText } = item;
        visibleTodayInfos.push(info);
        const { chipHtml, actionsHtml, pickerHtml } = this._renderStatusAndActions(info);
        if (!time) {
          return `<div class="${this._lineClasses(info, "tl-row untimed")}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}">
            <div class="lrow"><span class="ltext">${esc(bodyText)}</span>${chipHtml}</div>
            ${actionsHtml}${pickerHtml}
          </div>`;
        }
        const pastCls = isTimePast(time, now) ? " past" : "";
        return `<div class="${this._lineClasses(info, `tl-row timed${pastCls}`)}" data-line-id="${esc(info.id)}" data-line-key="${esc(info.key)}">
          <div class="tl-time">${esc(time)}</div>
          <div class="tl-body">
            <div class="lrow"><span class="ltext">${esc(bodyText)}</span>${chipHtml}</div>
            ${actionsHtml}${pickerHtml}
          </div>
        </div>`;
      }).join("");

      const bodyHtml = `${leaveHtml}${tlHtml ? `<div class="timeline">${tlHtml}</div>` : ""}`;
      const footerHtml = this._renderToggleBtn(tileId, vis);
      const edgeCls = edgeClassForLines([...leaveLines, ...todayLines]);
      tiles.push({
        tileId,
        full: false,
        height: estimateTileHeight({
          statsCount: todayStats.length,
          visibleInfos: [...leaveInfos, ...visibleTodayInfos],
          canCollapse: vis.canCollapse,
        }),
        render: (order, row = false) => this._renderTileShell({
          tileId,
          icon: "mdi:calendar-clock",
          // Before the new brief lands this is still the last one's plan
          title: writtenDate && !sameLocalDay(writtenDate, now) ? `${writtenDate.toLocaleDateString("en-US", { weekday: "long" })}'s Plan` : "Today",
          edgeCls,
          stats: todayStats,
          bodyHtml,
          footerHtml,
          order,
          row,
          hasOpen: openTargets.some((t) => t.tileId === tileId),
        }),
      });
    }

    // Helper for generic/single-section tiles
    const renderSimpleTile = (item, { tileId, icon, defaultTitle, lineEntries = null }) => {
      const entriesList = lineEntries || (item ? item.lines.map((line, li) => ({ line, origLineIdx: li })) : []);
      const stats = item ? item.stats : [];
      if (!item || (!entriesList.length && !stats.length)) return;
      const infos = entriesList.map(({ line, origLineIdx }) => {
        const info = this._prepareLine(line, { prefix: "", secIdx: item.origIdx, lineIdx: origLineIdx, categories: cats, openRefs, entries });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        return info;
      });
      const vis = this._selectVisibleIndices(infos, tileId);
      const visibleInfos = [];
      const linesHtml = infos.map((info, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        visibleInfos.push(info);
        return this._renderStandardLine(info);
      }).join("");
      const title = toTitleCase(item.s.title || defaultTitle || item.s.key || "");
      const edgeCls = edgeClassForLines(entriesList.map((e) => e.line));
      const footerHtml = this._renderToggleBtn(tileId, vis);
      tiles.push({
        tileId,
        full: false,
        height: estimateTileHeight({
          statsCount: stats.length,
          visibleInfos,
          canCollapse: vis.canCollapse,
        }),
        render: (order, row = false) => this._renderTileShell({
          tileId,
          icon,
          title,
          edgeCls,
          stats,
          bodyHtml: `<div class="lines">${linesHtml}</div>`,
          footerHtml,
          order,
          row,
          hasOpen: openTargets.some((t) => t.tileId === tileId),
        }),
      });
    };

    // 2a. Card-owned Due tile (live assignments with check-off)
    const assignmentsEntity = this._assignmentsEntity();
    const hasLiveAssignments = Boolean(assignmentsEntity && this._assignmentsLoaded);
    if (hasLiveAssignments) {
      const tileId = "due";
      const todayMs = localDayMs(now);
      const openItems = (this._assignmentsItems || [])
        .filter((it) => {
          if (!it || it.status !== "needs_action") return false;
          const uid = String(it.uid || "");
          return !(uid && this._chkDone && this._chkDone.has(`${assignmentsEntity}:${uid}`));
        })
        .map((it) => {
          const dueDate = parseLocalDayDate(it.due);
          if (!dueDate) return null;
          const dueMs = dueDate.getTime();
          const dayDiff = Math.round((dueMs - todayMs) / 86400000);
          const summary = String(it.summary || "").trim();
          const uid = String(it.uid || "");
          return { it, uid, summary, dueDate, dueMs, dayDiff };
        })
        .filter(Boolean)
        .sort((a, b) => a.dueMs - b.dueMs || a.summary.localeCompare(b.summary));

      const listed = [];
      let laterCount = 0;
      for (const item of openItems) {
        if (item.dayDiff <= 7) listed.push(item);
        else laterCount++;
      }

      const rowModels = listed.map((item, idx) => {
        const flag = item.dayDiff < 0 ? "urgent" : item.dayDiff === 0 ? "warn" : undefined;
        const leadLabel = item.dayDiff < 0
          ? (item.dayDiff === -1 ? "Overdue · Yesterday" : `Overdue · ${fmtShortSlashDate(item.dueDate)}`)
          : item.dayDiff === 0
            ? "Due"
            : fmtShortSlashDate(item.dueDate);
        const { text: cleanSummary, tag } = splitCourseTag(item.summary);
        const chkKey = `${assignmentsEntity}:${item.uid}`;
        if (item.uid) chkItems.set(chkKey, { entity: assignmentsEntity, uid: item.uid, summary: item.summary, kind: "assignment" });
        const line = { text: `${leadLabel} ${cleanSummary}`, ...(flag ? { flag } : {}) };
        const info = this._prepareLine(line, { prefix: "asg:", secIdx: 904, lineIdx: idx, categories: cats, openRefs, entries });
        const visItem = { ...info, isOpen: item.dayDiff <= 0 };
        return { item, flag, leadLabel, cleanSummary, tag, chkKey, info, visItem };
      });

      const vis = this._selectVisibleIndices(rowModels.map((x) => x.visItem), tileId);
      const visibleInfos = [];
      let linesHtml = "";
      if (rowModels.length === 0) {
        linesHtml = `<div class="line"><div class="lrow"><span class="ltext muted">Nothing Due This Week</span></div></div>`;
      } else {
        linesHtml = rowModels.map((m, idx) => {
          if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
          visibleInfos.push(m.info);
          const busy = !!(this._chkBusy && this._chkBusy.has(m.chkKey));
          const btnHtml = this._renderChkBtn(assignmentsEntity, m.item.uid, busy);
          const tagHtml = m.tag ? `<span class="due-tag">${esc(m.tag)}</span>` : "";
          const cls = this._lineClasses(m.info, "chk-line due-line");
          return `<div class="${cls}" data-line-id="${esc(m.info.id)}" data-line-key="${esc(m.info.key)}"><div class="lrow">${btnHtml}<span class="ltext"><span class="due-lbl">${esc(m.leadLabel)}</span> ${esc(m.cleanSummary)}</span>${tagHtml}</div></div>`;
        }).join("");
      }
      const laterHtml = laterCount > 0
        ? `<div class="line"><div class="lrow"><span class="ltext muted">+${laterCount} Later</span></div></div>`
        : "";
      const edgeCls = edgeClassForLines(rowModels.map((m) => m.info.line));
      const footerHtml = this._renderToggleBtn(tileId, vis);
      tiles.push({
        tileId,
        full: false,
        height: estimateTileHeight({
          statsCount: 0,
          visibleInfos,
          canCollapse: vis.canCollapse,
          extra: (rowModels.length === 0 ? 1 : 0) + (laterCount > 0 ? 1 : 0),
        }),
        render: (order, row = false) => this._renderTileShell({
          tileId,
          icon: "mdi:calendar-alert",
          title: "Due",
          rightMeta: LIVE_BADGE_HTML,
          edgeCls,
          bodyHtml: `<div class="lines">${linesHtml}${laterHtml}</div>`,
          footerHtml,
          order,
          row,
          hasOpen: false,
        }),
      });
    }

    // 2b. Excluded lines from Due, Ask Me, Stale, Suggestion rendered as normal tiles right after Today
    const leftoverTaps = tapPartitioned
      .filter((x) => x.leftover.length > 0)
      .sort((a, b) => LEFTOVER_TAP_META[a.sec.pri].order - LEFTOVER_TAP_META[b.sec.pri].order || a.sec.origIdx - b.sec.origIdx);
    const usedLeftoverIds = new Set();
    for (const { sec, leftover } of leftoverTaps) {
      const meta = LEFTOVER_TAP_META[sec.pri];
      let tid = meta.tileId;
      let n = 2;
      while (usedLeftoverIds.has(tid)) tid = `${meta.tileId}-${n++}`;
      usedLeftoverIds.add(tid);
      if (hasLiveAssignments && tid.startsWith("due")) continue;
      renderSimpleTile(sec, {
        tileId: tid,
        icon: meta.icon,
        defaultTitle: meta.defaultTitle,
        lineEntries: leftover,
      });
    }

    // 3. Money (+ Yesterday's Purchases)
    const moneyAll = moneySec ? moneySec.lines : [];
    const moneyRegular = [];
    const moneyRecat = [];
    moneyAll.forEach((line, li) => {
      const hasRecat = cleanActions(line).some((a) => a.kind === "recat");
      if (hasRecat) moneyRecat.push({ line, secIdx: moneySec.origIdx, lineIdx: li });
      else moneyRegular.push({ line, secIdx: moneySec.origIdx, lineIdx: li });
    });
    const purchaseItems = [
      ...(purchasesSec ? purchasesSec.lines.map((line, li) => ({ line, secIdx: purchasesSec.origIdx, lineIdx: li })) : []),
      ...moneyRecat,
    ];
    const moneyStats = [...(moneySec ? moneySec.stats : []), ...(purchasesSec ? purchasesSec.stats : [])].slice(0, 3);
    if (moneyRegular.length || purchaseItems.length || moneyStats.length) {
      const tileId = "money";
      const regInfos = moneyRegular.map((item) => {
        const info = this._prepareLine(item.line, { prefix: "", secIdx: item.secIdx, lineIdx: item.lineIdx, categories: cats, openRefs, entries });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        return info;
      });
      const vis = this._selectVisibleIndices(regInfos, tileId);
      const visibleRegInfos = [];
      const regHtml = regInfos.map((info, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        visibleRegInfos.push(info);
        return this._renderStandardLine(info);
      }).join("");

      const purchInfos = purchaseItems.map((item) => {
        // Purchase rows only offer an optional ✏️ recategorize, so they don't count as "to answer".
        return this._prepareLine(item.line, { prefix: "", secIdx: item.secIdx, lineIdx: item.lineIdx, categories: cats, openRefs, entries });
      });

      let purchasesHtml = "";
      let purchasesExtra = 0;
      if (purchInfos.length) {
        const expanded = this._purchasesExpanded === true;
        purchasesExtra = 1 + (expanded ? purchInfos.reduce((acc, info) => acc + 1 + (info.isOpen ? 1 : 0), 0) : 0);
        const rowsHtml = expanded
          ? `<div class="purchases-list">${purchInfos.map((info) => this._renderStandardLine(info, { purchaseMode: true, extraClass: "purchase-row" })).join("")}</div>`
          : "";
        purchasesHtml = `<div class="purchases-wrap">
          <button class="purchases-toggle" type="button" data-purchases-toggle aria-expanded="${expanded ? "true" : "false"}">
            <span class="purchases-label">Yesterday's Purchases</span>
            <span class="count-pill">${purchInfos.length}</span>
            <ha-icon class="chev-icon" icon="${expanded ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon>
          </button>
          ${rowsHtml}
        </div>`;
      }

      const bodyHtml = `${regHtml ? `<div class="lines">${regHtml}</div>` : ""}${this._renderToggleBtn(tileId, vis)}${purchasesHtml}`;
      const edgeCls = edgeClassForLines([...moneyAll, ...(purchasesSec ? purchasesSec.lines : [])]);
      tiles.push({
        tileId,
        full: false,
        height: estimateTileHeight({
          statsCount: moneyStats.length,
          visibleInfos: visibleRegInfos,
          canCollapse: vis.canCollapse,
          extra: purchasesExtra,
        }),
        render: (order, row = false) => this._renderTileShell({
          tileId,
          icon: "mdi:cash-multiple",
          title: "Money",
          edgeCls,
          stats: moneyStats,
          bodyHtml,
          order,
          row,
          hasOpen: openTargets.some((t) => t.tileId === tileId),
        }),
      });
    }

    // 4. Mail & Packages (card-owned)
    {
      const tileId = "mail";
      const todayMs = localDayMs(now);
      const mailTodayText = this._getLiveMailToday(now);
      const openPkgs = (this._packageItems || [])
        .filter((it) => it && it.status === "needs_action")
        .map((it, idx) => ({ ...parsePackageTodoItem(it, todayMs), origIdx: idx }))
        .sort((a, b) => a.dueMs - b.dueMs || a.origIdx - b.origIdx);

      const pkgCount = openPkgs.length;
      const liveCount = openPkgs.filter((p) => p.isLive).length;
      const mailStats = [{ label: "Packages", value: String(pkgCount) }];
      if (liveCount > 0) mailStats.push({ label: "Live", value: String(liveCount) });

      const pkgInfos = openPkgs.map((p) => ({
        ...p,
        info: this._prepareLine(p.line, { prefix: "pkg:", secIdx: 0, lineIdx: p.origIdx, categories: cats, openRefs, entries }),
      }));
      const vis = this._selectVisibleIndices(pkgInfos.map((x) => x.info), tileId);
      const visibleInfos = [];
      const mailLineHtml = mailTodayText
        ? `<div class="line"><div class="lrow"><span class="ltext">${esc(mailTodayText)}</span></div></div>`
        : "";
      const pkgLinesHtml = pkgInfos.map(({ info, status, badges }, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        visibleInfos.push(info);
        const chips = [];
        if (status) chips.push(`<span class="pkg-chip ${status.cls}" data-pkg-status="${esc(status.key)}">${esc(status.label)}</span>`);
        for (const b of badges) {
          chips.push(`<span class="pkg-badge badge-${esc(b.key)}" data-pkg-badge="${esc(b.key)}">${esc(b.label)}</span>`);
        }
        const suffixHtml = chips.length ? `<span class="pkg-tags">${chips.join("")}</span>` : "";
        return this._renderStandardLine(info, { suffixHtml, extraClass: status ? "pkg-line" : "" });
      }).join("");

      const bodyLinesHtml = (!mailTodayText && !pkgCount)
        ? `<div class="lines"><div class="line"><div class="lrow"><span class="ltext muted">No Packages Expected</span></div></div></div>`
        : `<div class="lines">${mailLineHtml}${pkgLinesHtml}</div>`;
      const edgeCls = edgeClassForLines(openPkgs.map((x) => x.line));
      const footerHtml = this._renderToggleBtn(tileId, vis);
      tiles.push({
        tileId,
        full: false,
        height: estimateTileHeight({
          statsCount: mailStats.length,
          visibleInfos,
          canCollapse: vis.canCollapse,
          extra: mailTodayText ? 1 : 0,
        }),
        render: (order, row = false) => this._renderTileShell({
          tileId,
          icon: "mdi:package-variant-closed",
          title: "Mail & Packages",
          rightMeta: LIVE_BADGE_HTML,
          edgeCls,
          stats: mailStats,
          bodyHtml: bodyLinesHtml,
          footerHtml,
          order,
          row,
          hasOpen: openTargets.some((t) => t.tileId === tileId),
        }),
      });
    }

    // 5. Animals (live handling + live/brief animals + enclosures)
    const liveHandling = this._getLiveHandling(now);
    const liveAnimalLines = this._animalStatusCache;
    const hasLiveAnimals = liveAnimalLines !== null;
    const animalGroups = [];
    if (liveHandling && liveHandling.line) {
      animalGroups.push({
        label: "No Handling",
        secKey: "handling",
        origIdx: 901,
        lines: [liveHandling.line],
        isLiveGroup: true,
        keepLabel: true,
      });
    }
    if (hasLiveAnimals) {
      if (liveAnimalLines.length) {
        animalGroups.push({
          label: "Animals",
          secKey: "animals",
          origIdx: 902,
          lines: liveAnimalLines,
          isLiveGroup: true,
          keepLabel: true,
        });
      }
    } else if (animalsSec && animalsSec.lines.length) {
      animalGroups.push({
        label: "Animals",
        secKey: animalsSec.s.key || "animals",
        origIdx: animalsSec.origIdx,
        lines: animalsSec.lines,
        sec: animalsSec,
        isLiveGroup: false,
      });
    }
    if (enclosuresSec && enclosuresSec.lines.length) {
      animalGroups.push({
        label: liveReptiles ? "Enclosures, Last 24 Hours" : "Enclosures",
        secKey: enclosuresSec.s.key || "enclosures",
        origIdx: enclosuresSec.origIdx,
        lines: enclosuresSec.lines,
        sec: enclosuresSec,
        isLiveGroup: false,
      });
    }

    const animalStats = deriveAnimalStats(
      liveHandling,
      animalsSec && animalsSec.s,
      enclosuresSec && enclosuresSec.s,
      liveReptiles
    );
    if (animalGroups.length || animalStats.length || (liveReptiles && liveReptiles.offTargetLines.length)) {
      const tileId = "animals";
      const liveRowsHtml = liveReptiles && liveReptiles.offTargetLines.length
        ? `<div class="lines">${liveReptiles.offTargetLines.map((l) => `<div class="line${l.flag ? " warn" : ""}"><div class="lrow"><span class="ltext">${esc(l.text)}</span></div></div>`).join("")}</div>`
        : "";
      const flat = [];
      for (const g of animalGroups) {
        const lbls = g.sec ? [g.label, g.sec.s.title, g.sec.s.key] : [g.label];
        g.lines.forEach((line, li) => {
          // The live count above replaces the brief's own count
          if (liveReptiles && g.secKey === "enclosures" && /^\d+ off target\b/i.test(line.text) && !cleanActions(line).length) return;
          const info = this._prepareLine(line, { prefix: g.isLiveGroup ? `al_${g.secKey}:` : "", secIdx: g.origIdx, lineIdx: li, categories: cats, openRefs, entries });
          if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
          const displayText = g.keepLabel ? line.text : capitalizeFirst(stripLeadingLabel(line.text, lbls));
          flat.push({ group: g.label, secKey: g.secKey, isLiveGroup: g.isLiveGroup, info, displayText });
        });
      }
      const vis = this._selectVisibleIndices(flat.map((x) => x.info), tileId);
      const visibleInfos = [];
      const liveByGroup = new Map();
      const briefByGroup = new Map();
      flat.forEach((item, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return;
        visibleInfos.push(item.info);
        const targetMap = item.isLiveGroup ? liveByGroup : briefByGroup;
        if (!targetMap.has(item.group)) targetMap.set(item.group, { secKey: item.secKey, rows: [] });
        targetMap.get(item.group).rows.push(this._renderStandardLine(item.info, { displayText: item.displayText }));
      });
      const renderGroups = (m) => [...m.entries()].map(([label, { secKey, rows }]) =>
        `<div class="sub-sec" data-sec-key="${esc(secKey)}"><div class="sub-title">${esc(label)}</div><div class="lines">${rows.join("")}</div></div>`
      ).join("");
      const liveGroupsHtml = renderGroups(liveByGroup);
      const briefGroupsHtml = renderGroups(briefByGroup);
      const briefCtxHtml = liveReptiles && briefGroupsHtml
        ? `<div class="muted brief-ctx-lbl">${esc(writtenDate ? `From The ${fmtClockAmPm(writtenDate)} Brief` : "From The Brief")}</div>${briefGroupsHtml}`
        : briefGroupsHtml;
      const bodyHtml = `${liveRowsHtml}${liveGroupsHtml}${briefCtxHtml}`;

      const edgeCls = edgeClassForLines([
        ...(liveReptiles ? liveReptiles.offTargetLines : []),
        ...flat.map((x) => x.info.line),
      ]);
      const footerHtml = this._renderToggleBtn(tileId, vis);
      const animalsIsLive = !!(liveHandling || liveReptiles || hasLiveAnimals);
      tiles.push({
        tileId,
        full: false,
        height: estimateTileHeight({
          statsCount: animalStats.length,
          visibleInfos,
          canCollapse: vis.canCollapse,
          extra: liveReptiles ? liveReptiles.offTargetLines.length : 0,
        }),
        render: (order, row = false) => this._renderTileShell({
          tileId,
          icon: "mdi:snake",
          title: "Animals",
          rightMeta: animalsIsLive ? LIVE_BADGE_HTML : "",
          edgeCls,
          stats: animalStats,
          bodyHtml,
          footerHtml,
          order,
          row,
          hasOpen: openTargets.some((t) => t.tileId === tileId),
        }),
      });
    }

    // 6. Home (overnight, kitty, truck, live peak, live ha)
    const homeOrder = [
      { key: "overnight", fallback: "Overnight" },
      { key: "kitty", fallback: "Kitty" },
      { key: "truck", fallback: "Truck" },
    ];
    const homeEntries = homeOrder
      .map((h) => ({ ...h, item: homeMap[h.key] }))
      .filter((h) => h.item && h.item.lines.length > 0);
    const { stats: homeStats, truckStats: shownTruckStats, briefTruckStats } = deriveHomeStats(
      homeMap.truck && homeMap.truck.s,
      homeOrder.filter((h) => h.key !== "truck").map((h) => homeMap[h.key] && homeMap[h.key].s).filter(Boolean),
      liveTruck
    );
    const livePeak = this._getLivePeak(liveTruck);
    const liveHa = this._getLiveHa();
    if (homeEntries.length || homeStats.length || (liveTruck && liveTruck.hasAny) || livePeak || liveHa) {
      const tileId = "home";
      const liveTruckText = liveTruck && liveTruck.hasAny
        ? [liveTruck.soc, liveTruck.range, liveTruck.plug, liveTruck.lock].filter(Boolean).join(" · ")
        : "";
      const liveTruckRowHtml = liveTruckText
        ? `<div class="line home-row${liveTruck.lockWarn ? " warn" : ""}"><div class="lrow"><span class="home-label">Truck</span><span class="ltext">${esc(liveTruckText)}</span></div></div>`
        : "";
      const livePeakRowHtml = livePeak
        ? `<div class="line home-row${livePeak.flag === "warn" ? " warn" : ""}"><div class="lrow"><span class="home-label">Peak</span><span class="ltext">${esc(livePeak.text)}</span></div></div>`
        : "";
      const liveHaRowHtml = liveHa
        ? `<div class="line home-row${liveHa.flag === "warn" ? " warn" : ""}"><div class="lrow"><span class="ltext">${esc(liveHa.text)}</span></div></div>`
        : "";
      const flat = [];
      const stripStats = [...shownTruckStats, ...briefTruckStats];
      for (const h of homeEntries) {
        const full = h.item.s.title ? toTitleCase(h.item.s.title) : h.fallback, rowLabel = (this._config.labels || {})[full] || full; // `labels` gives a section a shorter name
        const lbls = [rowLabel, full, h.item.s.title, h.fallback, h.key];
        h.item.lines.forEach((line, li) => {
          let displayText = stripLeadingLabel(line.text, lbls);
          if (h.key === "truck" && stripStats.length > 0) {
            const stripped = stripTruckStatText(displayText, stripStats);
            if (!stripped && !cleanActions(line).length && !isLineDone(line)) return;
            // With a live truck row, the brief's leftover plug state ("plugged in.") repeats it: drop that line.
            if (liveTruckRowHtml && /^(plugged in|unplugged|not plugged in)\.?$/i.test(stripped.trim()) && !cleanActions(line).length && !isLineDone(line)) return;
            displayText = stripped;
            // The live row knows the plug and charging better than this morning's note does
            if (liveTruckRowHtml && !cleanActions(line).length) {
              displayText = displayText.split(" · ").filter((x) => !/^(un)?plugged in\b|^not (plugged|charging)|^charging\b|^unplugged\b/i.test(x.trim())).join(" · ");
              if (!displayText && !isLineDone(line)) return;
            }
          }
          displayText = capitalizeFirst(displayText);
          const info = this._prepareLine(line, { prefix: "", secIdx: h.item.origIdx, lineIdx: li, categories: cats, openRefs, entries });
          if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
          flat.push({ label: rowLabel, secKey: h.key, info, displayText });
        });
      }
      if (flat.length || homeStats.length || liveTruckRowHtml || livePeakRowHtml || liveHaRowHtml) {
        const vis = this._selectVisibleIndices(flat.map((x) => x.info), tileId);
        const visibleInfos = [];
        let lastLabel = "";
        const rowsHtml = flat.map((row, idx) => {
          if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
          visibleInfos.push(row.info);
          const prefixHtml = row.label === lastLabel ? "" : `<span class="home-label">${esc(row.label)}</span>`;
          lastLabel = row.label;
          return this._renderStandardLine(row.info, { displayText: row.displayText, prefixHtml, extraClass: "home-row" });
        }).join("");

        const liveHomeCount = (liveTruckRowHtml ? 1 : 0) + (livePeakRowHtml ? 1 : 0) + (liveHaRowHtml ? 1 : 0);
        const edgeCls = edgeClassForLines([
          ...(liveTruck && liveTruck.lockWarn ? [{ flag: "warn" }] : []),
          ...(livePeak ? [livePeak] : []),
          ...(liveHa ? [liveHa] : []),
          ...flat.map((x) => x.info.line),
        ]);
        const footerHtml = this._renderToggleBtn(tileId, vis);
        const homeIsLive = !!(liveTruckRowHtml || livePeakRowHtml || liveHaRowHtml);
        tiles.push({
          tileId,
          full: false,
          height: estimateTileHeight({
            statsCount: homeStats.length,
            visibleInfos,
            canCollapse: vis.canCollapse,
            extra: liveHomeCount,
          }),
          render: (order, row = false) => this._renderTileShell({
            tileId,
            icon: "mdi:home",
            title: "Home",
            rightMeta: homeIsLive ? LIVE_BADGE_HTML : "",
            edgeCls,
            stats: homeStats,
            bodyHtml: (liveTruckRowHtml || rowsHtml || livePeakRowHtml || liveHaRowHtml)
              ? `<div class="home-rows">${liveTruckRowHtml}${livePeakRowHtml}${liveHaRowHtml}${rowsHtml && homeIsLive ? `<div class="muted brief-ctx-lbl">${esc(writtenDate ? `From The ${fmtClockAmPm(writtenDate)} Brief` : "From The Brief")}</div>` : ""}${rowsHtml}</div>`
              : "",
            footerHtml,
            order,
            row,
            hasOpen: openTargets.some((t) => t.tileId === tileId),
          }),
        });
      }
    }

    // 7. School (card-owned), Needs You (+ live For Claude), Heads Up, unknown sections
    let tomorrowHtml = "";
    let headsRenderSec = headsSec;
    if (isEvening && headsSec && headsSec.lines.length) {
      const tomorrowEntries = [];
      const remainEntries = [];
      headsSec.lines.forEach((line, li) => {
        if (/^\s*tomorrow\s*:\s*/i.test(line.text)) {
          tomorrowEntries.push({ line, origLineIdx: li });
        } else {
          remainEntries.push({ line, origLineIdx: li });
        }
      });
      if (tomorrowEntries.length) {
        const tRows = tomorrowEntries.map(({ line, origLineIdx }) => {
          const info = this._prepareLine(line, { prefix: "", secIdx: headsSec.origIdx, lineIdx: origLineIdx, categories: cats, openRefs, entries });
          if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId: "tomorrow" });
          const displayText = capitalizeFirst(stripLeadingLabel(line.text, "Tomorrow"));
          return this._renderStandardLine(info, { displayText });
        }).join("");
        tomorrowHtml = `<section class="tomorrow-strip" data-tile="tomorrow"><div class="tomorrow-title">Tomorrow</div><div class="lines">${tRows}</div></section>`;
        headsRenderSec = remainEntries.length || headsSec.stats.length
          ? { ...headsSec, lines: remainEntries.map((e) => e.line), _lineEntries: remainEntries }
          : null;
      }
    }

    // Card-owned School tile
    {
      const todayMs = localDayMs(now);
      const schoolLines = (this._schoolItems || [])
        .filter((it) => it && it.status === "needs_action")
        .map((it, idx) => {
          const dueDate = parseLocalDayDate(it.due);
          return { it, dueDate, dueMs: dueDate ? dueDate.getTime() : Infinity, origIdx: idx };
        })
        .filter((x) => !x.dueDate || x.dueMs >= todayMs)
        .sort((a, b) => a.dueMs - b.dueMs || a.origIdx - b.origIdx)
        .map((x) => {
          const summary = String(x.it.summary || "").trim();
          const hasOwnDate = /\b\d{1,2}\/\d{1,2}\b/.test(summary) || (x.dueDate && new RegExp(`\\b${MONTHS[x.dueDate.getMonth()].slice(0, 3)}[a-z]*\\.? ${x.dueDate.getDate()}\\b`, "i").test(summary));
          const text = x.dueDate && x.dueMs !== todayMs && !hasOwnDate ? `${summary} · ${fmtShortSlashDate(x.dueDate)}` : summary;
          const flag = x.dueDate && x.dueMs === todayMs ? "warn" : undefined;
          return { text, ...(flag ? { flag } : {}) };
        });
      if (schoolLines.length) {
        const tileId = "school";
        const infos = schoolLines.map((line, li) =>
          this._prepareLine(line, { prefix: "sch:", secIdx: 0, lineIdx: li, categories: cats, openRefs, entries })
        );
        const vis = this._selectVisibleIndices(infos, tileId);
        const visibleInfos = [];
        const linesHtml = infos.map((info, idx) => {
          if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
          visibleInfos.push(info);
          return this._renderStandardLine(info);
        }).join("");
        const edgeCls = edgeClassForLines(schoolLines);
        const footerHtml = this._renderToggleBtn(tileId, vis);
        tiles.push({
          tileId,
          full: false,
          height: estimateTileHeight({ statsCount: 0, visibleInfos, canCollapse: vis.canCollapse }),
          render: (order, row = false) => this._renderTileShell({
            tileId,
            icon: "mdi:school",
            title: "School",
            rightMeta: LIVE_BADGE_HTML,
            edgeCls,
            bodyHtml: `<div class="lines">${linesHtml}</div>`,
            footerHtml,
            order,
            row,
            hasOpen: openTargets.some((t) => t.tileId === tileId),
          }),
        });
      }
    }

    // Needs You (+ live For Claude)
    const handled = this._handled && this._handled.written === brief.written ? this._handled.lines : [];
    const filteredNeedsLines = (needsSec ? needsSec.lines : []).filter((l) => !/^\s*for\s+claude\b/i.test(l.text) && !handled.includes(l.text));
    const forClaudeEntity = this._forClaudeEntity();
    const openForClaude = (this._forClaudeItems || []).filter((it) => {
      if (!it || it.status !== "needs_action") return false;
      const uid = String(it.uid || "");
      return !(uid && this._chkDone && this._chkDone.has(`${forClaudeEntity}:${uid}`));
    });
    const needsStats = needsSec ? needsSec.stats : [];
    if (filteredNeedsLines.length || openForClaude.length || needsStats.length) {
      const tileId = "needs";
      const briefNeedsInfos = filteredNeedsLines.map((line, li) => {
        const info = this._prepareLine(line, {
          prefix: "",
          secIdx: needsSec ? needsSec.origIdx : 903,
          lineIdx: li,
          categories: cats,
          openRefs,
          entries,
        });
        if (info.isOpen) openTargets.push({ key: info.key, id: info.id, weekly: false, purchases: false, tileId });
        return { kind: "brief", info };
      });
      const claudeEntries = openForClaude.map((it, idx) => {
        const summary = String(it.summary || "").trim();
        const uid = String(it.uid || "");
        const chkKey = `${forClaudeEntity}:${uid}`;
        if (uid) chkItems.set(chkKey, { entity: forClaudeEntity, uid, summary, kind: "claude" });
        const line = { text: `For Claude: ${summary}` };
        const info = this._prepareLine(line, { prefix: "fc:", secIdx: 903, lineIdx: idx, categories: cats, openRefs, entries });
        return { kind: "claude", info, uid, chkKey };
      });
      const combined = [...briefNeedsInfos, ...claudeEntries];
      const vis = this._selectVisibleIndices(combined.map((x) => x.info), tileId);
      const visibleInfos = [];
      const linesHtml = combined.map((item, idx) => {
        if (vis.visibleSet && !vis.visibleSet.has(idx)) return "";
        visibleInfos.push(item.info);
        if (item.kind === "claude") {
          return this._renderStandardLine(item.info);
        }
        const plain = !item.info.actions.length && !item.info.isDone;
        return this._renderStandardLine(item.info, plain ? { suffixHtml: `<button class="done-btn" type="button" data-handled="${esc(item.info.line.text)}" aria-label="Mark As Handled" title="Mark As Handled"><ha-icon icon="mdi:check-circle-outline"></ha-icon></button>` } : {});
      }).join("");
      const claudeHintHtml = openForClaude.length > 0
        ? `<div class="line"><div class="lrow"><span class="ltext muted">Approved And Waiting. Say 'do the For Claude list' in a Claude chat to have it done.</span></div></div>`
        : "";
      const title = needsSec ? toTitleCase(needsSec.s.title || "Needs You") : "Needs You";
      const edgeCls = edgeClassForLines(filteredNeedsLines);
      const footerHtml = this._renderToggleBtn(tileId, vis);
      tiles.push({
        tileId,
        full: false,
        height: estimateTileHeight({
          statsCount: needsStats.length,
          visibleInfos,
          canCollapse: vis.canCollapse,
          extra: openForClaude.length > 0 ? 1 : 0,
        }),
        render: (order, row = false) => this._renderTileShell({
          tileId,
          icon: "mdi:account-alert",
          title,
          rightMeta: writtenDate && now.getTime() - writtenDate.getTime() > 6 * 3600000 ? `<span class="meta">From ${esc(fmtTime(writtenDate).toUpperCase())}</span>` : "",
          edgeCls,
          stats: needsStats,
          bodyHtml: `<div class="lines">${linesHtml}${claudeHintHtml}</div>`,
          footerHtml,
          order,
          row,
          hasOpen: openTargets.some((t) => t.tileId === tileId),
        }),
      });
    }

    if (headsRenderSec) {
      renderSimpleTile(headsRenderSec, {
        tileId: "heads",
        icon: "mdi:alert-circle-outline",
        defaultTitle: "Heads Up",
        lineEntries: headsRenderSec._lineEntries || null,
      });
    }
    otherSecs.forEach((item, idx) => {
      const tid = `sec-${item.key || idx}`;
      renderSimpleTile(item, { tileId: tid, icon: "mdi:text-box-outline", defaultTitle: item.s.key || "Notes" });
    });

    const needsCount = filteredNeedsLines.filter((l) => !isLineDone(l)).length + (openForClaude.length > 0 ? 1 : 0);

    // 8. Muted footers (Inbox first, then Applied — neither is a tile)
    const renderMutedFooter = (sec, { cls, secKey, defaultTitle }) => {
      if (!sec || !sec.lines.length) return "";
      const label = toTitleCase(sec.s.title || defaultTitle);
      const itemsHtml = sec.lines.map((l) => `<div class="applied-line">${esc(l.text)}</div>`).join("");
      return `<footer class="muted-footer ${cls}" data-sec-key="${esc(secKey)}"><div class="applied-title">${esc(label)}</div>${itemsHtml}</footer>`;
    };
    const inboxHtml = renderMutedFooter(inboxSec, { cls: "inbox-footer", secKey: "inbox", defaultTitle: "Inbox" });
    const appliedHtml = renderMutedFooter(appliedSec, { cls: "applied-footer", secKey: "applied", defaultTitle: "Applied from the Page" });

    const gridInnerHtml = tiles.length ? packTiles(tiles) : "";
    return { weatherSec, gridInnerHtml, tomorrowHtml, inboxHtml, appliedHtml, needsCount };
  }

  _render() {
    if (!this.shadowRoot) return;
    if (this._hass && (!this._lastAnimalStatusFetch || Date.now() - this._lastAnimalStatusFetch >= ANIMAL_STATUS_TTL_MS)) {
      this._fetchAnimalStatus();
    }
    const oldRecat = this.shadowRoot.getElementById("recat-note");
    // Keep the typed text only while the same purchase's editor stays open; a sent, cancelled or
    // switched editor starts empty (otherwise the last purchase's text shows up on the next one).
    if (oldRecat) this._recatDraft = oldRecat.dataset.noteKey === this._recatOpen ? oldRecat.value : "";
    const oldInput = this.shadowRoot.getElementById("note-input");
    if (oldInput && !this._noteBusy) this._noteDraft = oldInput.value;

    const now = new Date();
    const items = this._briefItems || [];
    const briefItem = items.find((it) => it && it.summary === "Brief");
    const weeklyItem = items.find((it) => it && it.summary === "Weekly");
    const monthlyItem = items.find((it) => it && it.summary === "Monthly");
    const brief = parseBrief(briefItem);
    const weekly = parseBrief(weeklyItem);
    const monthly = parseBrief(monthlyItem);

    const openRefs = this._openReplyRefs();
    const allReplyRefs = this._allReplyRefs();
    const weeklyWrittenDate = weekly ? parseDate(weekly.written) : null;
    const showWeekly = !!(weekly && weeklyWrittenDate && (now.getTime() - weeklyWrittenDate.getTime()) <= EIGHT_DAYS_MS);
    const showMonthly = this._isMonthlyVisible(monthly, now, allReplyRefs);

    if (!brief && !showWeekly && !showMonthly) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card><div class="brief-root"><div class="empty">No brief yet.</div></div></ha-card>`;
      return;
    }

    const entries = new Map();
    const chkItems = new Map();
    const dailyOpenTargets = [];
    const weeklyOpenTargets = [];
    const monthlyOpenTargets = [];

    const statusCfg = this._statusConfig();
    let staleHtml = "";
    let stale = false;
    let beforeTodayCutoff = false;
    let writtenDate = null;
    let updatedDate = null;
    let dailyRendered = { weatherSec: null, gridInnerHtml: "", tomorrowHtml: "", inboxHtml: "", appliedHtml: "", needsCount: 0 };

    if (brief) {
      writtenDate = parseDate(brief.written);
      updatedDate = parseDate(brief.updated);
      const cutoffInfo = staleCutoffInfo(now, this._staleAfter());
      beforeTodayCutoff = cutoffInfo.beforeTodayCutoff;
      stale = !writtenDate || writtenDate.getTime() < cutoffInfo.cutoff.getTime();
      const staleSub = writtenDate ? `Last written ${fmtDayTime(writtenDate)}.` : "It has never run.";
      staleHtml = (!statusCfg && stale)
        ? `<div class="stale-banner" role="alert"><div class="stale-title">The Morning Brief Didn't Run Today</div><div class="stale-sub">${esc(staleSub)}</div></div>`
        : "";
      const eveningFrom = this._eveningFrom();
      const isEvening = now.getHours() >= eveningFrom && now.getHours() < 24;
      dailyRendered = this._renderDailyTiles(brief, openRefs, entries, dailyOpenTargets, {
        now,
        writtenDate,
        liveTruck: this._getLiveTruck(),
        liveReptiles: this._getLiveReptiles(),
        isEvening,
        chkItems,
      });
    }

    const weeklyRes = this._renderWeekly(weekly, brief, now, openRefs, entries, weeklyOpenTargets);
    const monthlyRes = this._renderMonthly(monthly, brief, now, openRefs, allReplyRefs, entries, monthlyOpenTargets);
    const allOpenTargets = [
      ...(weeklyRes.show && weeklyRes.prominent ? weeklyOpenTargets : []),
      ...(monthlyRes.show ? monthlyOpenTargets : []),
      ...dailyOpenTargets,
      ...(weeklyRes.show && !weeklyRes.prominent ? weeklyOpenTargets : []),
    ];

    let bannerHtml = "";
    if (brief) {
      const bannerDate = now;
      const dateStr = fmtFullBannerDate(bannerDate);
      const metaParts = [];
      if (!statusCfg) {
        if (writtenDate) metaParts.push(`Written ${fmtTime(writtenDate)}`);
        if (updatedDate) metaParts.push(`updated ${fmtTime(updatedDate)}`);
      }

      const wInfo = extractWeatherInfo(dailyRendered.weatherSec && dailyRendered.weatherSec.s);
      const liveW = this._getLiveWeather();
      let weatherHtml = "";
      if (wInfo || liveW) {
        const icon = (liveW && liveW.icon) || (wInfo && wInfo.icon) || "mdi:weather-partly-cloudy";
        const condition = (liveW && liveW.condition) || (wInfo && wInfo.condition) || "";
        const curTemp = (liveW && liveW.temp) || "";
        let tempsStr = "";
        const fc = this._forecastToday(now);
        if (fc) tempsStr = `${fc.high} / ${fc.low}`;
        else if (wInfo && wInfo.high && wInfo.low) tempsStr = `${wInfo.high} / ${wInfo.low}`;
        else if (wInfo && wInfo.high) tempsStr = `High ${wInfo.high}`;
        else if (wInfo && wInfo.low) tempsStr = `Low ${wInfo.low}`;
        const subLabel = [condition, tempsStr].filter(Boolean).join(" · ");
        weatherHtml = `<div class="weather-wrap">
          <div class="weather-chip num">
            <div class="weather-main">
              <ha-icon class="weather-icon" icon="${esc(icon)}"></ha-icon>
              ${curTemp ? `<span class="weather-now">${esc(curTemp)}</span>` : ""}
            </div>
            ${subLabel ? `<span class="weather-temps">${esc(subLabel)}</span>` : ""}
          </div>
        </div>`;
      }

      const openTotal = allOpenTargets.length;
      const needsTotal = dailyRendered.needsCount || 0;
      const attentionTotal = openTotal + needsTotal;
      const heroHeadline =
        attentionTotal === 0
          ? "All Caught Up"
          : attentionTotal === 1
            ? "1 Thing Needs You"
            : `${attentionTotal} Things Need You`;

      const badgeParts = [];
      // Answers waiting inside This Week are counted on their own, so the numbers match what is on the page
      const weekOpen = allOpenTargets.filter((t) => t.weekly).length;
      if (openTotal > weekOpen) {
        badgeParts.push(`<button class="answer-badge" type="button" data-jump-open>${openTotal - weekOpen} To Answer</button>`);
      }
      if (needsTotal > 0) {
        const needsLabel = needsTotal === 1 ? "1 Needs You" : `${needsTotal} Need You`;
        badgeParts.push(`<button class="answer-badge needs-badge" type="button" data-jump-needs>${esc(needsLabel)}</button>`);
      }
      if (weekOpen > 0) {
        badgeParts.push(`<button class="answer-badge" type="button" data-jump-week>${weekOpen} In This Week</button>`);
      }
      if (openTotal === 0 && needsTotal === 0) {
        badgeParts.push(`<span class="chip all-answered">All Answered</span>`);
      }
      const answerHtml = `<div class="banner-badges">${badgeParts.join("")}</div>`;

      const runStatusHtml = this._renderRunStatuses(now);

      bannerHtml = `<header class="banner">
        <div class="banner-eyebrow"><span class="banner-date">${esc(dateStr)}</span>${metaParts.length ? `<span class="eyebrow-sep" aria-hidden="true"> · </span><span class="meta">${esc(metaParts.join(" · "))}</span>` : `<span class="meta"></span>`}</div>
        <div class="banner-top">
          <h1 class="banner-headline">${esc(heroHeadline)}</h1>
          ${weatherHtml}
        </div>
        ${brief.shape ? `<p class="shape">${esc(brief.shape)}</p>` : ""}
        ${answerHtml}
        ${runStatusHtml}
      </header>`;
    }

    const dailyGridHtml = brief
      ? (dailyRendered.gridInnerHtml ? `<div class="grid">${dailyRendered.gridInnerHtml}</div>` : "")
      : `<div class="empty">No brief yet.</div>`;

    const noteHtml = `<div class="note-box">
      <div class="note-title">Something Else…</div>
      <div class="note-row">
        <input id="note-input" type="text" placeholder="Tell Claude something about today…" ${this._noteBusy ? "disabled" : ""}>
        <button id="note-send" class="act primary" type="button" ${this._noteBusy ? "disabled" : ""}>Send</button>
      </div>
    </div>`;

    const parts = [staleHtml, bannerHtml, dailyRendered.tomorrowHtml];
    if (weeklyRes.show && weeklyRes.prominent) {
      parts.push(weeklyRes.html);
    }
    if (monthlyRes.show) {
      parts.push(monthlyRes.html);
    }
    parts.push(dailyGridHtml, dailyRendered.inboxHtml);
    if (weeklyRes.show && !weeklyRes.prominent) {
      parts.push(weeklyRes.html);
    }
    parts.push(dailyRendered.appliedHtml, noteHtml);

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card><div class="brief-root">${parts.join("")}</div></ha-card>`;

    const r = this.shadowRoot;
    const noteInput = r.getElementById("note-input");
    if (noteInput) {
      noteInput.value = this._noteDraft || "";
      noteInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this._onNoteSend();
        }
      });
    }
    const noteSend = r.getElementById("note-send");
    if (noteSend) noteSend.addEventListener("click", () => this._onNoteSend());

    const jumpBtn = r.querySelector("[data-jump-open]");
    if (jumpBtn) {
      jumpBtn.addEventListener("click", () => this._jumpToFirstOpen(allOpenTargets.filter((t) => !t.weekly)));
    }
    const weekBtn = r.querySelector("[data-jump-week]");
    if (weekBtn) {
      weekBtn.addEventListener("click", () => this._jumpToFirstOpen(allOpenTargets.filter((t) => t.weekly)));
    }

    const needsJumpBtn = r.querySelector("[data-jump-needs]");
    if (needsJumpBtn) {
      needsJumpBtn.addEventListener("click", () => this._jumpToNeeds());
    }

    r.querySelectorAll("[data-handled]").forEach((btn) => {
      btn.addEventListener("click", () => this._markHandled(brief.written, btn.dataset.handled));
    });

    r.querySelectorAll("[data-weekly-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._weeklyExpanded = !weeklyRes.expanded;
        this._render();
      });
    });

    r.querySelectorAll("[data-purchases-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._purchasesExpanded = !this._purchasesExpanded;
        this._render();
      });
    });

    r.querySelectorAll("[data-tile-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.tileToggle;
        if (this._expandedTiles.has(tid)) this._expandedTiles.delete(tid);
        else this._expandedTiles.add(tid);
        this._render();
      });
    });

    r.querySelectorAll("[data-row-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.rowToggle;
        if (this._openRows.has(tid)) this._openRows.delete(tid);
        else this._openRows.add(tid);
        this._render();
      });
    });

    r.querySelectorAll("[data-act-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = entries.get(btn.dataset.lineKey);
        const action = entry && entry.actions[Number(btn.dataset.actIdx)];
        if (entry && action) this._onAction(entry, action);
      });
    });

    r.querySelectorAll("[data-cat-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = entries.get(btn.dataset.pickKey);
        const cat = entry && entry.categories[Number(btn.dataset.catIdx)];
        if (entry && cat !== undefined) this._onRecatPick(entry, cat);
      });
    });

    const recatNote = r.getElementById("recat-note");
    if (recatNote) {
      recatNote.value = this._recatDraft || "";
      recatNote.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { const e = entries.get(recatNote.dataset.noteKey); if (e) this._onRecatNote(e); }
      });
    }
    r.querySelectorAll("[data-note-send]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const e = entries.get(btn.dataset.noteSend);
        if (e) this._onRecatNote(e);
      });
    });

    r.querySelectorAll("[data-pick-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._recatDraft = "";
        this._recatOpen = null;
        this._render();
      });
    });

    r.querySelectorAll("[data-chk-uid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = `${btn.dataset.chkEntity}:${btn.dataset.chkUid}`;
        const item = chkItems.get(key);
        if (item) this._onCheckOff(item);
      });
    });
  }
}

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
  background: var(--bg);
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
*, *::before, *::after {
  box-sizing: border-box;
}
ha-card {
  display: block;
  background: transparent;
  border: 0;
  box-shadow: none;
  padding: 0;
  color: var(--text);
}
.brief-root {
  container: brief / inline-size;
  max-width: 1040px;
  margin: 0 auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.empty {
  color: var(--muted);
  font-size: 14px;
  font-weight: 500;
  padding: 8px 0;
}

/* Stale Banner */
.stale-banner {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
}
.stale-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  overflow-wrap: anywhere;
}
.stale-title::before {
  content: "";
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--bad);
  flex: none;
}
.stale-sub {
  font-size: 13px;
  color: var(--muted);
  margin-top: 4px;
  padding-left: 16px;
  overflow-wrap: anywhere;
}

/* Hero Banner */
.banner {
  background: radial-gradient(120% 140% at 0% 0%, #1b2228 0%, var(--surface) 55%);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.banner-eyebrow {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.banner-date,
.banner-eyebrow .meta {
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
}
.banner-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.banner-headline {
  margin: 0;
  flex: 1 1 200px;
  min-width: 0;
  font-size: clamp(28px, 7vw, 40px);
  line-height: 1.05;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--text);
  overflow-wrap: anywhere;
}
.weather-wrap {
  margin-left: auto;
  text-align: right;
  flex: 0 1 auto;
  max-width: 100%;
  min-width: 0;
}
.weather-chip {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  color: var(--text);
}
.weather-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.weather-now {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1;
  color: var(--text);
}
.weather-icon {
  --mdc-icon-size: 20px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--on);
  flex: none;
}
.weather-temps {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.shape {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.45;
  color: #c5ced6;
  overflow-wrap: anywhere;
}
.banner-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.meta {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}
.answer-badge {
  min-height: 36px;
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #12161a;
  color: var(--text);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
}
.answer-badge.needs-badge {
  color: var(--warn);
}
.chip.all-answered {
  border: 1px solid var(--line);
  background: #12161a;
  color: var(--good);
}
.run-statuses {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.run-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  line-height: 1.35;
}
.run-status-text {
  min-width: 0;
  overflow-wrap: anywhere;
}
.run-status.status-good .status-dot {
  background: var(--good);
}
.run-status.status-warn .status-dot {
  background: var(--warn);
}
.run-status.status-bad .status-dot {
  background: var(--bad);
}
.run-status.status-info .status-dot {
  background: var(--info);
}

/* Grid, Columns & Cards */
.grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.pair {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.pair > .col {
  display: contents;
}
@container brief (min-width: 720px) {
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    align-items: start;
  }
  .pair > .col {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
}
.tile {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
  min-width: 0;
  transition: box-shadow 0.25s ease;
}
.tile.highlight {
  box-shadow: 0 0 0 2px var(--info);
}
.tile-full {
  width: 100%;
}
.tile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}
.tile-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tile-icon {
  --mdc-icon-size: 16px;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  flex: none;
}
.tile-title {
  margin: 0;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.tile-meta {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  flex: none;
}
.tile-sub {
  font-size: 13px;
  color: var(--muted);
  margin: -6px 0 10px;
  overflow-wrap: anywhere;
}
.brief-ctx-lbl {
  margin-top: 10px;
  margin-bottom: 4px;
  font-size: 12px;
}

/* The Rest Card & Row Mode */
.rest-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.rest-card > .tile-title {
  margin-bottom: 10px;
}
.tile.row {
  background: transparent;
  border: 0;
  border-top: 1px solid var(--line);
  border-radius: 0;
  padding: 13px 2px;
  box-shadow: none;
}
.tile.row.highlight {
  box-shadow: 0 0 0 2px var(--info);
  border-radius: 12px;
}
.tile.row .tile-head {
  margin-bottom: 0;
}
.tile.row.open .tile-head {
  margin-bottom: 12px;
}
.tile.row.collapsed > :not(.tile-head) {
  display: none;
}
.row-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
}
.row-head:focus-visible {
  outline: 2px solid var(--info);
  outline-offset: 3px;
  border-radius: 10px;
}
.row-ico {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  flex: none;
  background: #20262c;
  color: var(--muted);
}
.row-ico .tile-icon {
  --mdc-icon-size: 18px;
  width: 18px;
  height: 18px;
  color: var(--muted);
}
.row-mid {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.row-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.row-title-row .tile-title {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: none;
  color: var(--text);
}
.row-summary {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.row-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
  margin-left: auto;
}
.row-warn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}
.warn-dot {
  background: var(--warn);
}
.row-ok {
  display: inline-flex;
  align-items: center;
  color: var(--good);
}
.row-ok-icon {
  --mdc-icon-size: 16px;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--good);
}
.row-chev {
  --mdc-icon-size: 18px;
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  transition: transform 0.18s ease;
  flex: none;
}
.tile.row.open .row-chev {
  transform: rotate(90deg);
}

/* Tomorrow Strip */
.tomorrow-strip {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
}
.tomorrow-title {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 10px;
}

/* Stats Row */
.stats-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  margin-bottom: 12px;
  font-variant-numeric: tabular-nums;
}
.stat {
  min-width: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  padding: 0;
}
.stat-val {
  line-height: 1.15;
  color: var(--text);
  min-width: 0;
}
.stat-main {
  display: block;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
  overflow-wrap: anywhere;
}
.stat-sub {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  margin-top: 2px;
  overflow-wrap: anywhere;
}
.stat-lbl {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  margin-top: 2px;
  overflow-wrap: anywhere;
}

/* Sub-sections & Lines */
.sub-sec + .sub-sec {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.sub-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--muted);
  margin-bottom: 8px;
  overflow-wrap: anywhere;
}
.lines {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.line {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--text);
  padding: 4px 0;
  border-radius: 8px;
  transition: box-shadow 0.25s ease, background-color 0.25s ease;
  min-width: 0;
}
.line.warn .ltext::before,
.line.urgent .ltext::before {
  content: "";
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 8px;
  vertical-align: middle;
  position: relative;
  top: -1px;
}
.line.warn .ltext::before {
  background: var(--warn);
}
.line.urgent .ltext::before {
  background: var(--bad);
}
.line:has(.chip.done) .ltext {
  color: var(--muted);
  text-decoration: line-through;
}
.line.highlight {
  box-shadow: 0 0 0 2px var(--info);
  background: #12161a;
  padding: 6px 8px;
}
.lrow {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
.ltext strong { font-weight: 800; }
.ltext {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--text);
  overflow-wrap: anywhere;
}
.chk-line .lrow {
  align-items: flex-start;
  flex-wrap: nowrap;
}
.chk {
  width: 22px;
  height: 22px;
  min-width: 22px;
  padding: 0;
  margin: 1px 0 0;
  border-radius: 50%;
  border: 1.5px solid var(--muted);
  background: transparent;
  color: transparent;
  cursor: pointer;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.15s ease, background-color 0.15s ease, opacity 0.15s ease;
}
.chk:hover:not(:disabled) {
  border-color: var(--good);
  background: rgba(98, 187, 126, 0.14);
}
.chk:focus-visible {
  outline: 2px solid var(--info);
  outline-offset: 2px;
}
.chk:disabled {
  opacity: 0.45;
  cursor: default;
}
.due-lbl {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  margin-right: 6px;
  font-variant-numeric: tabular-nums;
}
.line.urgent .due-lbl {
  color: var(--bad);
}
.line.warn .due-lbl {
  color: var(--warn);
}
.due-tag {
  flex: none;
  margin-left: auto;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
  white-space: nowrap;
  align-self: baseline;
}

/* Needs a Tap action cards */
.action-cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}
@container brief (min-width: 600px) {
  .action-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.action-card {
  background: #12161a;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px;
  min-width: 0;
}

/* Today: Leave & Timeline */
.leave-box {
  background: #12161a;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 12px;
  margin-bottom: 10px;
}
.leave-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.leave-chip {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  font-weight: 700;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #1b2228;
  color: var(--info);
  max-width: 100%;
  overflow-wrap: anywhere;
}
.leave-sub {
  font-size: 13px;
  color: var(--muted);
  margin-top: 6px;
  overflow-wrap: anywhere;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tl-row.timed {
  display: grid;
  grid-template-columns: minmax(68px, auto) minmax(0, 1fr);
  gap: 10px;
  align-items: baseline;
}
.tl-time {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.tl-body {
  min-width: 0;
  border-left: 1px solid var(--line);
  padding-left: 10px;
}
.tl-row.past,
.leave-chip.past {
  opacity: 0.5;
}

/* Money: Yesterday's Purchases */
.purchases-wrap {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
.purchases-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #12161a;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  text-align: left;
}
.purchases-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}
.count-pill {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--muted);
}
.chev-icon {
  --mdc-icon-size: 18px;
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  flex: none;
}
.purchases-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}
.purchase-row {
  background: #12161a;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 8px 12px;
}
.purchase-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.purchase-acts {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.icon-act {
  padding: 6px 10px;
  min-width: 40px;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* Mail & Packages chips */
.pkg-tags {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.pkg-chip, .pkg-badge {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #12161a;
  color: var(--text);
  white-space: nowrap;
}
.pkg-chip.pkg-primary {
  color: var(--info);
}
.pkg-chip.pkg-secondary {
  color: var(--muted);
}
.pkg-chip.pkg-success {
  color: var(--good);
}
.pkg-badge.badge-live {
  color: var(--warn);
}
.pkg-badge.badge-frozen {
  color: var(--info);
}
.pkg-badge.live-badge {
  color: var(--good);
  letter-spacing: 0;
  text-transform: none;
}

/* Home compact rows */
.home-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.home-row .lrow {
  align-items: baseline;
}
.home-label {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  min-width: 68px;
}

/* Chips, Buttons, Picker */
.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #12161a;
  color: var(--good);
  white-space: nowrap;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.chip.done {
  color: var(--muted);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.act {
  min-height: 36px;
  min-width: 44px;
  padding: 7px 13px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: #12161a;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.act.primary {
  background: var(--info);
  border-color: var(--info);
  color: #0e1113;
}
.act.cancel-btn {
  color: var(--muted);
}
.act:disabled {
  opacity: 0.5;
  cursor: default;
}
.show-toggle {
  margin-top: 10px;
  min-height: 36px;
  min-width: 44px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #12161a;
  color: var(--text);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #12161a;
}
.picker-note { flex: 1 0 100%; display: flex; gap: 8px; }
.picker-note input { flex: 1; min-width: 0; height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--text); font: inherit; font-size: 14px; box-sizing: border-box; }
.picker-note input:focus { outline: none; border-color: var(--info); }
.picker-label {
  flex: 1 0 100%;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}
.muted {
  color: var(--muted);
  font-size: 13px;
}

/* Weekly & Monthly Blocks */
.weekly-block.collapsed {
  padding: 0;
}
.weekly-toggle {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 14px 16px;
  border: 0;
  border-radius: 18px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.weekly-left { padding: 0 16px 14px; }
.lrow:has(> .done-btn) { flex-wrap: nowrap; }
.done-btn {
  flex: 0 0 auto;
  min-width: 44px;
  min-height: 44px;
  margin: -12px -8px -12px 0;
  border: 0;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.weekly-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}
.weekly-head-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.weekly-head-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.weekly-title {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}
.weekly-sep {
  color: var(--muted);
}
.weekly-open {
  font-size: 13px;
  font-weight: 700;
  color: var(--info);
}
.weekly-open.none {
  color: var(--muted);
  font-weight: 600;
}
.weekly-collapse {
  flex: none;
}

/* Muted Footers (Inbox, Applied) */
.muted-footer {
  padding: 4px 4px 0;
  color: var(--muted);
  font-size: 12px;
}
.applied-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  margin-bottom: 4px;
}
.applied-line {
  line-height: 1.45;
  overflow-wrap: anywhere;
}

/* Note Box */
.note-box {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px;
}
.note-title {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 10px;
}
.note-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.note-row input {
  flex: 1;
  min-width: 0;
  min-height: 42px;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #12161a;
  color: var(--text);
  color-scheme: dark;
  font: inherit;
  font-size: 14px;
}
.note-row input::placeholder {
  color: var(--muted);
}
.note-row input:focus {
  outline: none;
  border-color: var(--info);
}
.note-row #note-send {
  border-radius: 999px;
  padding: 9px 18px;
  flex: none;
}
`;

if (!customElements.get("morning-brief-card")) customElements.define("morning-brief-card", MorningBriefCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "morning-brief-card", name: "Morning Brief", description: "Daily morning brief dashboard with quick replies" });
})();
