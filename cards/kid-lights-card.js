// Kid Lights card for Home Assistant: a kid's own page: day, countdowns, chores and a big light remote.
// Self-contained, config-driven (name, entity, theme, party script, scenes, kid, calendar, chores, repeat, strip); no hardcoded entities.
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
// The pictures are 2:1 and always shown whole. In a wider box the ground is mirrored out to the sides.
const MIRROR = (id) => `<use href="#${id}" transform="matrix(-1 0 0 1 1 0)"/><use href="#${id}" transform="matrix(-1 0 0 1 839 0)"/>`;
// Dino theme: volcano, hills, a long-neck and a T. rex, drawn here so nothing has to load.
// data-pet lists what a tap does (one class at a time, in turn). The .prog group follows the chores, see PROGRESS.
// Holiday parts go in the data-h slots (cards/scene-holidays.js, cards/holiday-art.js).
const DINO_ART =
  `<svg class="art" viewBox="0 0 420 210" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g data-h="sky"></g>` +
  `<g data-pet="erupt" data-ms="3000"><path d="M150 170 L208 62 Q222 54 238 62 L300 170Z" fill="#5b3a2e"/>` +
  `<path class="flow" d="M214 70 Q206 104 192 130 T176 168 H196 Q206 140 216 118 L221 86 Q230 120 246 142 L256 168 H276 Q262 136 248 112 T236 70Z" fill="#ff5a1f"/>` +
  `<path d="M208 62 Q222 54 238 62 L246 80 Q238 90 232 78 Q226 104 218 80 Q210 92 202 74Z" fill="#ff7a2f"/>` +
  `<g class="lava">${[[-58, 40], [-34, 62], [-12, 50], [12, 66], [34, 52], [60, 38]].map(([x, y], i) => `<circle cx="222" cy="58" r="${5 + (i % 3)}" fill="${i % 2 ? "#ffd23f" : "#ff7a2f"}" style="--x:${x}px;--y:${-y}px;--f:${70 - y / 3}px"/>`).join("")}</g></g>` +
  `<g class="smoke" fill="#f3d9b0" opacity=".55"><circle cx="222" cy="42" r="11"/><circle cx="236" cy="28" r="14"/><circle cx="256" cy="16" r="11"/></g>` +
  `<g id="kl-hill"><path d="M0 150 Q90 112 190 150 T420 140 V210 H0Z" fill="#2f6b3a"/><g data-h="mid"></g><g data-h="hill"></g></g>${MIRROR("kl-hill")}` +
  `<g data-pet="stomp">` +
  `<path d="M22 176 Q42 158 60 146 Q80 128 112 134 Q130 136 136 118 Q142 92 146 74 Q150 56 168 56 Q184 57 185 66 Q184 73 170 73 Q163 74 161 88 Q158 118 152 140 Q148 158 140 164 L140 192 H126 L124 168 Q104 174 88 168 L88 192 H74 L70 160 Q48 172 22 176Z" fill="#7ccf6b"/>` +
  `<circle cx="168" cy="63" r="2.6" fill="#12301a"/>` +
  `<g fill="#58ad4d"><circle cx="86" cy="146" r="5"/><circle cx="102" cy="142" r="6"/><circle cx="118" cy="148" r="5"/></g><g data-h="neck"></g><g data-h="neckhat" transform="translate(163 58) rotate(-4) scale(.95)"></g></g>` +
  `<g data-pet="roar" data-ms="1900">` +
  `<path d="M404 176 Q380 166 366 146 Q352 128 330 126 Q318 124 318 112 Q318 100 306 94 Q290 86 270 92 Q258 96 260 106 L282 110 L262 114 Q266 124 284 124 Q292 126 292 138 L280 144 L284 149 L295 146 Q298 160 308 166 L304 184 L294 192 H316 L322 170 L338 168 L342 184 L334 192 H356 L354 160 Q378 176 404 176Z" fill="#ff9f43"/>` +
  `<circle cx="292" cy="99" r="3" fill="#3a1d05"/>` +
  `<path d="M264 107 l4 5 l4 -4 l4 5 l4 -3Z" fill="#fff"/><g data-h="rex" transform="translate(291 92) rotate(8) scale(1.15)"></g></g>` +
  `<g class="say"><path d="M186 84 H246 Q254 84 254 92 V96 L264 102 L254 106 V110 Q254 118 246 118 H186 Q178 118 178 110 V92 Q178 84 186 84Z" fill="#fff"/><text x="216" y="107" text-anchor="middle" font-size="17" font-weight="800" fill="#7a2f1d">ROAR!</text></g>` +
  `<g id="kl-ground"><path d="M0 188 Q110 172 220 188 T420 184 V210 H0Z" fill="#1f4d2a"/><g data-h="ground"></g></g>${MIRROR("kl-ground")}` +
  `<g stroke="#3f8d47" stroke-width="5" stroke-linecap="round" fill="none"><path d="M210 200 Q206 178 192 170 M210 200 Q211 176 214 166 M210 200 Q216 180 232 174"/><path d="M400 204 Q396 186 386 180 M400 204 Q402 184 408 178"/></g><g class="prog"></g><g data-h="front"></g>` +
  `</svg>`;

// Pop star theme: a dancer in profile, up on his toes, hand on the fedora, gloved arm thrown back, in colored smoke.
const floorTiles = (cols) => [[168, 46, 178, 54], [178, 54, 191, 64.4], [191, 64.4, 210, 79.6]].map(([y, a, y2, b], k) => cols.map((i) =>
  `<path d="M${210 + (i - 5) * a} ${y}H${210 + (i - 4) * a}L${210 + (i - 4) * b} ${y2}H${210 + (i - 5) * b}Z" fill="${(k === 1 ? ["#ff5fa2", "#a76bff", "#ff8a3a"] : ["#7dff9b", "#ffd23f", "#5ad1ff"])[(i + 12) % 3]}" opacity="${(i + k) % 2 ? 0.5 : 0.95}"/>`).join("")).join("");
const FLOOR = floorTiles([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), FLOOR_SIDES = floorTiles([-2, -1, 10, 11]);
const POP_ART =
  `<svg class="art" viewBox="0 0 420 210" preserveAspectRatio="xMidYMax meet" aria-hidden="true">` +
  `<defs><linearGradient id="sm" gradientUnits="userSpaceOnUse" x1="0" x2="420"><stop offset="0" stop-color="#e08a12"/><stop offset=".42" stop-color="#c58a86"/><stop offset=".6" stop-color="#5a8fe6"/><stop offset="1" stop-color="#0b46c4"/></linearGradient><radialGradient id="pf"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="dk"><stop offset="0" stop-color="#120b22" stop-opacity=".7"/><stop offset="1" stop-color="#120b22" stop-opacity="0"/></radialGradient></defs>` +
  `<rect x="-120" width="660" height="210" fill="url(#sm)"/>` +
  `<g fill="url(#dk)"><ellipse cx="20" cy="30" rx="80" ry="50"/><ellipse cx="70" cy="125" rx="60" ry="34"/><ellipse cx="400" cy="20" rx="80" ry="46"/><ellipse cx="370" cy="150" rx="70" ry="30"/></g>` +
  `<g fill="url(#pf)"><ellipse cx="215" cy="90" rx="110" ry="90"/><ellipse cx="110" cy="70" rx="70" ry="40"/><ellipse cx="320" cy="85" rx="80" ry="46"/><ellipse cx="150" cy="160" rx="90" ry="30"/></g>` +
  `<g data-h="back"></g><g class="floor" stroke="#120b22" stroke-width="2.5">${FLOOR}</g><g class="floor sides" stroke="#120b22" stroke-width="2.5">${FLOOR_SIDES}</g><g data-h="floor"></g><g class="prog"></g>` +
  `<g class="dancer" data-pet="spin,glide,toes" data-ms="2600"><rect x="165" y="8" width="112" height="178" fill="transparent"/><ellipse cx="208" cy="184" rx="44" ry="6" fill="#fff" opacity=".6"/><g transform="translate(128 -64) scale(.178)">` +
  `<g transform="translate(62 -6)"><path d="M272 1084 L352 1092 Q398 1165 436 1236 L396 1262 Q336 1190 286 1146Z" fill="#07060c"/><path d="M394 1258 L436 1232 L456 1268 L416 1298Z" fill="#fff"/><path d="M410 1294 L456 1262 Q500 1262 512 1290 Q484 1326 468 1366 Q446 1392 408 1382 Q402 1334 410 1294Z" fill="#07060c"/></g><path d="M272 1084 L352 1092 Q398 1165 436 1236 L396 1262 Q336 1190 286 1146Z" fill="#07060c"/><path d="M394 1258 L436 1232 L456 1268 L416 1298Z" fill="#fff"/><path d="M410 1294 L456 1262 Q500 1262 512 1290 Q484 1326 468 1366 Q446 1392 408 1382 Q402 1334 410 1294Z" fill="#07060c"/>` +
  `<path d="M520 620 Q600 730 622 880 Q580 870 540 905Z" fill="#07060c"/>` +
  `<path d="M412 890 L550 880 Q564 962 520 1012 Q440 1062 356 1110 L292 1142 Q258 1112 278 1078 Q330 996 412 890Z" fill="#07060c"/>` +
  `<path d="M380 652 Q450 612 540 604 L562 664 Q532 720 548 890 L414 925 Q408 800 356 726Z" fill="#07060c"/>` +
  `<path d="M530 640 L650 598 L752 528" fill="none" stroke="#07060c" stroke-width="56" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<g fill="none" stroke="#fff" stroke-linecap="round"><path d="M752 530 L772 512" stroke-width="50"/><path d="M776 500 L768 446 M784 498 L798 438 M792 506 L828 466 M790 520 L834 508" stroke-width="17"/></g>` +
  `<path d="M412 742 L376 896 L292 790" fill="none" stroke="#07060c" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M302 640 Q292 690 300 716 L288 738 L304 746 Q306 776 336 774 Q400 760 420 700 Q430 630 380 604Z" fill="#07060c"/><g fill="#07060c"><circle cx="400" cy="640" r="30"/><circle cx="418" cy="680" r="28"/><circle cx="410" cy="722" r="26"/><circle cx="388" cy="752" r="20"/></g>` +
  `<path d="M350 612 Q322 576 290 584 Q254 598 246 650 Q240 684 254 694 Q270 704 290 708Z" fill="#07060c"/><path d="M345 606 L284 706" stroke="#fff" stroke-width="15"/>` +
  `<path d="M392 540 Q352 580 326 642 Q300 706 286 786 Q264 748 270 702 Q296 616 340 588 Q366 566 392 540Z" fill="#07060c"/>` +
  `<path d="M284 800 L286 768" stroke="#07060c" stroke-width="40" stroke-linecap="round"/>` +
  `</g></g>` +
  `<g class="stars"><path d="M284 6 L285.8 12.2 L292 14 L285.8 15.8 L284 22 L282.2 15.8 L276 14 L282.2 12.2Z" fill="#fff"/><path d="M298 29 L299.1 32.9 L303 34 L299.1 35.1 L298 39 L296.9 35.1 L293 34 L296.9 32.9Z" fill="#fff"/><path d="M48 30 L49.3 34.7 L54 36 L49.3 37.3 L48 42 L46.7 37.3 L42 36 L46.7 34.7Z" fill="#fff"/><path d="M366 45 L367.5 50.5 L373 52 L367.5 53.5 L366 59 L364.5 53.5 L359 52 L364.5 50.5Z" fill="#fff"/><path d="M110 84 L110.9 87.1 L114 88 L110.9 88.9 L110 92 L109.1 88.9 L106 88 L109.1 87.1Z" fill="#fff"/></g><g data-h="front"></g>` +
  `</svg>`;

const ART = { dino: DINO_ART, popstar: POP_ART };
// What the chores change in the scene: an egg that cracks and hatches, or one stage light per chore.
const PROGRESS = {
  dino: (done, n) => {
    // Lifted so the nest sits clear of the bottom edge and the rounded corners.
    const up = (svg) => `<g transform="translate(0 -10)">${svg}</g>`;
    const step = n && done >= n ? 3 : done ? Math.min(2, Math.max(1, Math.floor((done / n) * 3))) : 0;
    const nest = `<path d="M136 202Q166 192 198 202Q194 210 167 210T136 202Z" fill="#8a5a2b"/><path d="M140 203L196 206M146 208L192 201M152 200L186 209" stroke="#b98a4a" stroke-width="2" stroke-linecap="round"/>`;
    const spots = `<g fill="#6fbf73"><circle cx="159" cy="192" r="3.2"/><circle cx="176" cy="196" r="2.6"/></g>`;
    if (step === 3) {
      return up(`<g data-pet="hop">` + `<path d="M154 200Q150 174 166 172Q184 172 181 200Z" fill="#58c4dd"/><path d="M160 200Q160 184 167 183Q175 184 175 200Z" fill="#c9f1f7"/>` +
        `<path d="M150 164C148 146 184 144 186 162C187 174 178 178 167 178S151 175 150 164Z" fill="#58c4dd"/><circle cx="160" cy="162" r="5" fill="#fff"/><circle cx="176" cy="162" r="5" fill="#fff"/><circle cx="161" cy="162.5" r="2.7" fill="#12301a"/><circle cx="175" cy="162.5" r="2.7" fill="#12301a"/><path d="M161 171Q168 176 175 171" stroke="#12301a" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
        `<path d="M151 153C153 138 183 138 185 153L179 149L173 154L167 149L161 154L156 149Z" fill="#fff3d9"/><circle cx="171" cy="146" r="2.4" fill="#6fbf73"/></g>` +
        `<path d="M147 190L153 195L159 190L165 196L171 190L177 195L186 189Q187 207 167 207T147 190Z" fill="#fff3d9"/>${spots}` + nest);
    }
    const cracks = ["", "M160 172L166 178L162 183L169 188", "M150 184L157 180L162 186L168 179L174 186L183 181M166 179L163 171L168 166"][step];
    return up(`<g data-pet="wiggle"><g class="${step === 2 ? "soon" : ""}"><path d="M167 160C179 160 187 178 187 189C187 201 178 206 167 206S147 201 147 189C147 178 155 160 167 160Z" fill="#fff3d9"/><g fill="#6fbf73"><circle cx="170" cy="169" r="3"/><circle cx="179" cy="190" r="3"/></g>${spots}` +
      (cracks ? `<path d="${cracks}" stroke="#6b4a2a" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : "") + `</g></g>` + nest);
  },
  popstar: (done, n) => {
    const count = Math.min(n, 6), col = ["#ffd23f", "#ff5fa2", "#5ad1ff", "#7dff9b", "#a76bff", "#ff8a3a"];
    let out = "";
    for (let i = 0; i < count; i++) {
      const x = 210 + (count > 1 ? (i / (count - 1) - 0.5) * 300 : 0), on = i < done, turn = Math.round((Math.atan2(x - 210, 178) * 180) / Math.PI);
      out += (on ? `<g class="beam" style="--d:${i * -1.7}s;transform-origin:${x}px 14px"><path d="M${x - 5} 18L${170} 184H${250}L${x + 5} 18Z" fill="${col[i]}" opacity=".42"/></g>` : "") +
        `<g transform="translate(${x} 10) rotate(${turn})"><path d="M-9 -4H9L7 12H-7Z" fill="#17101f"/><ellipse cy="12" rx="7" ry="3" fill="${on ? col[i] : "#4b4356"}"/></g>`;
    }
    if (n && done >= n) out += `<g class="glit">${Array.from({ length: 22 }, (_, i) => `<rect x="${(i * 67) % 414}" y="-8" width="5" height="8" rx="1" fill="${col[i % 6]}" style="--d:${-((i * i * 17 + i * 5) % 59) / 10}s"/>`).join("")}</g>`;
    return out;
  },
};
const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? c : "#6aa9e8");

// ---- Which light button is on. Judged from the light itself, never just from a tap.
// After a tap the light gets this long to settle; what it shows then is what that button means.
const SETTLE = 6000;
const isParty = (s, party) => Boolean(s) && (/party/i.test(s.name || "") || (Boolean(party) && (s.service === party || (s.data || {}).entity_id === party)));
const close = (a, b, tol) => Math.abs(Number(a ?? NaN) - Number(b)) <= tol;
const kelvinOf = (a) => a.color_temp_kelvin ?? (a.color_temp ? 1e6 / a.color_temp : undefined);
// What a button says it sets (`match` on the scene, or a light.turn_on's data) against the light; false when it says nothing.
const sceneMatches = (s, a) => {
  const t = s.match || (s.service === "light.turn_on" ? s.data : null) || {};
  const checks = [];
  const bri = t.brightness_pct !== undefined ? t.brightness_pct * 2.55 : t.brightness;
  if (bri !== undefined) checks.push(close(a.brightness, bri, 8));
  const k = t.color_temp_kelvin ?? t.kelvin ?? (t.color_temp ? 1e6 / t.color_temp : undefined);
  if (k !== undefined) checks.push((!a.color_mode || a.color_mode === "color_temp") && close(kelvinOf(a), k, 150));
  if (Array.isArray(t.rgb_color)) checks.push(a.color_mode !== "color_temp" && t.rgb_color.every((v, i) => close((a.rgb_color || [])[i], v, 25)));
  return checks.length > 0 && checks.every(Boolean);
};
const lookOf = (a) => ({ bri: a.brightness ?? 0, temp: a.color_mode === "color_temp", k: kelvinOf(a) ?? 0, rgb: Array.isArray(a.rgb_color) ? a.rgb_color : [] });
const sameLook = (p, q) => close(p.bri, q.bri, 8) && p.temp === q.temp &&
  (p.temp ? close(p.k, q.k, 150) : p.rgb.length === q.rgb.length && p.rgb.every((v, i) => close(v, q.rgb[i], 25)));

// ---- My Day, countdowns and day strip: read from a calendar. Every rule about a family comes from the card config.
const DAY = 86400000;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const daysTo = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const clock = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() >= 12 ? "PM" : "AM"}`;
const sleeps = (n) => (n <= 0 ? "Today!" : n === 1 ? "1 Sleep" : `${n} Sleeps`);
const reEsc = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Events a kid's page leaves out; the config `hide` pattern adds to this.
const PRIVATE_RE = /\?|meeting|surprise|gift|present/i;
const rx = (p) => { try { return p ? new RegExp(p, "i") : null; } catch { return null; } };
const FUN_HOLIDAY = [[/christmas day/i, "Christmas", "🎄"], [/valentine/i, "Valentine's Day", "💌"], [/easter sunday/i, "Easter", "🐰"], [/independence day/i, "Fourth Of July", "🎆"], [/halloween/i, "Halloween", "🎃"], [/thanksgiving/i, "Thanksgiving", "🦃"], [/^new year's day/i, "New Year's Day", "🎉"]];

const parseEvents = (list) =>
  (Array.isArray(list) ? list : []).map((e) => {
    const allDay = Boolean(e.start && e.start.date);
    const at = (x) => { if (!x) return null; if (x.date) { const [y, m, d] = x.date.split("-").map(Number); return new Date(y, m - 1, d); } return new Date(x.dateTime); };
    const start = at(e.start);
    if (!start || isNaN(start)) return null;
    let end = at(e.end);
    if (!end || isNaN(end)) end = start;
    return { title: String(e.summary || "").trim(), allDay, start, from: midnight(start), to: allDay ? plus(end, end > start ? -1 : 0) : midnight(start) };
  }).filter((e) => e && e.title);

// "Name - Something" is that kid's "Something".
const ownTitle = (title, kid, hide) => {
  if (PRIVATE_RE.test(title) || (hide && hide.test(title))) return "";
  const m = new RegExp(`^${reEsc(kid)}\\s*[-–—:·]\\s*(.+)$`, "i").exec(title);
  return m ? m[1].trim() : "";
};

const has = (events, re, d) => Boolean(re) && events.some((e) => re.test(e.title) && e.from <= d && e.to >= d);
const known = (events, re) => !re || events.some((e) => re.test(e.title));

const myDay = (events, kid, today, hide) => [0, 1].map((n) => {
  const d = plus(today, n);
  return events.filter((e) => e.from <= d && e.to >= d).map((e) => ({ text: ownTitle(e.title, kid, hide), time: e.allDay ? "" : clock(e.start), at: e.allDay ? 0 : e.start.getTime() }))
    .filter((e) => e.text).sort((a, b) => a.at - b.at);
});

const countdowns = (events, holidays, cfg, today) => {
  const kid = cfg.kid;
  const out = [];
  const add = (name, date, icon) => { const n = daysTo(today, date); if (n >= 0 && n <= 150 && !out.some((o) => o.name === name)) out.push({ name, n, icon, date }); };
  const own = events.map((e) => ({ ...e, own: ownTitle(e.title, kid, rx(cfg.hide)) }));
  const off = (d) => d.getDay() % 6 === 0 || own.some((e) => e.own && e.from <= d && e.to >= d && /break|no school|holiday/i.test(e.own));
  for (const e of own.slice().sort((a, b) => a.from - b.from)) {
    const bd = /^(.+?['’]s) birthday$/i.exec(e.title);
    if (bd && e.to >= today) { const mine = new RegExp(`^${reEsc(kid)}['’]s$`, "i").test(bd[1]); add(mine ? "My Birthday" : `${bd[1]} Birthday`, e.from, "🎂"); }
    const cd = /^countdown\s*[-–—:·]?\s*(.+)$/i.exec(e.title);
    if (cd) add(cd[1], e.from, "⭐");
    if (/break$/i.test(e.own) && e.to > e.from) {
      if (e.from > today) add(e.own, e.from, "🏖️");
      else if (e.to >= today) { let d = plus(e.to, 1); for (let i = 0; i < 14 && off(d); i++) d = plus(d, 1); add("Back To School", d, "🎒"); }
    }
    if (/^last day of school/i.test(e.own)) add("Last Day Of School", e.from, "🏫");
  }
  for (const h of holidays) for (const [re, name, icon] of FUN_HOLIDAY) if (re.test(h.title) && !/observed/i.test(h.title)) add(name, h.from, icon);
  for (const x of cfg.dates || []) {
    const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(x && x.date));
    if (!m) continue;
    let d = new Date(today.getFullYear(), m[1] - 1, m[2]);
    if (d < today) d = new Date(today.getFullYear() + 1, m[1] - 1, m[2]);
    add(x.name, d, x.icon || "🎂");
  }
  // repeat: [{name, icon, day (0 = Sunday), unless}] = the next such weekday with no matching event on it.
  for (const x of cfg.repeat || []) {
    const no = rx(x.unless);
    if (!known(events, no)) continue;
    for (let i = 0; i < 28; i++) { const d = plus(today, i); if (d.getDay() === Number(x.day) && !has(events, no, d)) { add(x.name, d, x.icon || "⭐"); break; } }
  }
  return out.sort((a, b) => a.n - b.n).slice(0, 6);
};

// Which of two labels a day gets. strip: {here, there, yes, no, rules: [{days, unless, check}]}.
// A `yes` or `no` event wins; otherwise a rule listing that weekday makes it `here`, unless an `unless` event falls on
// that week's `check` weekday (counted back from the day).
const isHere = (events, cfg, d) => {
  if (has(events, rx(cfg.yes), d)) return true;
  if (has(events, rx(cfg.no), d)) return false;
  return (cfg.rules || []).some((x) => (x.days || []).includes(d.getDay()) &&
    !has(events, rx(x.unless), x.check === undefined ? d : plus(d, -((d.getDay() - x.check + 7) % 7))));
};

const choreIcon = (t) =>
  /snake|water/i.test(t) ? "mdi:snake" : /laundry|clothes/i.test(t) ? "mdi:washing-machine" : /room|clean/i.test(t) ? "mdi:broom" : /trash/i.test(t) ? "mdi:trash-can" : /dish/i.test(t) ? "mdi:dishwasher" : "mdi:star";

class KidLightsCard extends HTMLElement {
  static getStubConfig() {
    return { name: "My", entity: "light.bedroom", theme: "space", scenes: [] };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("kid-lights-card needs an entity");
    this._config = config;
    this._built = false;
    this._tap = null;
    if (this._hass) this._update();
  }

  getCardSize() {
    return 8;
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
    this._loadCalendar();
    this._loadChores();
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 3000 }, bubbles: true, composed: true }));
  }

  _call(service, data, okMsg) {
    const [domain, name] = String(service).split(".");
    return Promise.resolve()
      .then(() => this._hass.callService(domain, name, data || {}))
      .then(() => { if (okMsg) this._toast(okMsg); return true; })
      .catch((err) => { this._toast("Failed: " + ((err && err.message) || err || "Unknown error")); return false; });
  }

  // A picked color or brightness has to end the Party show first, or the show paints over it.
  _light(data, okMsg) {
    this._tap = null;
    const party = this._config.party;
    const st = party && this._hass.states[party];
    const stop = st && st.state === "on"
      ? this._call("script.turn_off", { entity_id: party })
      : Promise.resolve();
    return stop.then(() => this._call("light.turn_on", { entity_id: this._config.entity, ...data }, okMsg));
  }

  _togglePower() {
    this._tap = null;
    const st = this._hass.states[this._config.entity];
    const party = this._config.party;
    if (st && st.state === "on") {
      const pst = party && this._hass.states[party];
      const stop = pst && pst.state === "on" ? this._call("script.turn_off", { entity_id: party }) : Promise.resolve();
      return stop.then(() => this._call("light.turn_off", { entity_id: this._config.entity }, "Lights Off"));
    }
    return this._call("light.turn_on", { entity_id: this._config.entity }, "Lights On");
  }

  _tapScene(s, i) {
    // A button that says what it sets is judged by the light alone; the party by its script.
    const tap = isParty(s, this._config.party) || s.match || s.service === "light.turn_on" ? null : { i, until: Date.now() + SETTLE, look: null };
    this._tap = tap;
    this._call(s.service, { ...(s.data || {}) }, s.name).then((ok) => {
      if (!ok && tap && this._tap === tap) { this._tap = null; this._markScene(); }
    });
    this._markScene();
  }

  // The index of the scene button that is on right now, or -1.
  _activeScene() {
    const c = this._config, scenes = c.scenes || [];
    const st = this._hass.states[c.entity], pst = c.party && this._hass.states[c.party];
    if (pst && pst.state === "on") return scenes.findIndex((s) => isParty(s, c.party));
    const on = Boolean(st && st.state === "on"), a = (st && st.attributes) || {};
    const tap = this._tap;
    if (tap) {
      const settling = Date.now() < tap.until;
      if (on && settling) { tap.look = lookOf(a); return tap.i; }
      if (on && tap.look && sameLook(tap.look, lookOf(a))) return tap.i;
      if (!settling) this._tap = null;
    }
    return on ? scenes.findIndex((s) => !isParty(s, c.party) && sceneMatches(s, a)) : -1;
  }

  _markScene() {
    if (!this.shadowRoot || !this._hass) return;
    const at = this._activeScene();
    for (const b of this.shadowRoot.querySelectorAll("[data-scene]")) b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-scene")) === at));
  }

  _build() {
    const c = this._config;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => {
        const art = e.target && e.target.closest ? e.target.closest("[data-pet],.floor path") : null;
        if (art) { this._tapArt(art); return; }
        const t = e.target && e.target.closest ? e.target.closest("[data-power],[data-scene],[data-color],[data-chore]") : null;
        if (!t || !this._hass) return;
        if (t.hasAttribute("data-power")) this._togglePower();
        else if (t.hasAttribute("data-chore")) this._toggleChore(t.getAttribute("data-chore"));
        else if (t.hasAttribute("data-scene")) {
          const i = Number(t.getAttribute("data-scene"));
          const s = (this._config.scenes || [])[i];
          if (s && s.service) this._tapScene(s, i);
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
        `<button type="button" class="scene" data-scene="${i}" aria-pressed="false" style="--c:${safeColor(s.color)}">` +
        `<ha-icon icon="${esc(s.icon || "mdi:lightbulb")}"></ha-icon><b>${esc(s.name || "")}</b><ha-icon class="chk" icon="mdi:check-bold" aria-hidden="true"></ha-icon></button>`)
      .join("");
    const colors = COLORS
      .map((col, i) => `<button type="button" class="sw" data-color="${i}" aria-label="${col.name}" style="--c:rgb(${col.rgb.join(",")})"></button>`)
      .join("");
    this.shadowRoot.innerHTML =
      `<style>${STYLE}</style><div class="page ${theme}"><div class="wrap">` +
      `<div class="top"><h1 style="--n:${Math.max(4, String(c.name || "My").length)}">${esc(c.name || "My")}<span>Room</span></h1>` +
      `<button type="button" class="orb" data-power aria-label="Lights On Or Off"><ha-icon icon="mdi:power"></ha-icon></button></div>` +
      (ART[theme] || "") +
      `<div class="status" role="status"></div>` +
      `<div class="scenes">${scenes}</div>` +
      `<section><h2>Brightness<span class="pct"></span></h2><input type="range" min="1" max="100" step="1" data-bri aria-label="Brightness"></section>` +
      `<section><h2>Pick A Color</h2><div class="sws">${colors}</div></section>` +
      (c.kid ? `<div class="info" data-count></div><div class="info" data-day></div>` : "") +
      (c.chores ? `<section data-chores hidden></section>` : "") +
      `</div></div>`;
    this._page = this.shadowRoot.querySelector(".page");
    this._status = this.shadowRoot.querySelector(".status");
    this._pct = this.shadowRoot.querySelector(".pct");
    this._slider = this.shadowRoot.querySelector("[data-bri]");
    this._built = true;
    this._sceneKey = "";
    this._renderScene(0, 0);
    this._renderDay();
    this._renderChores();
  }

  _renderScene(done, n) {
    const theme = THEMES.has(this._config.theme) ? this._config.theme : "space";
    const g = this.shadowRoot.querySelector(".art .prog");
    const key = `${done}/${n}`;
    if (!g || !PROGRESS[theme] || key === this._sceneKey) return;
    this._sceneKey = key;
    g.innerHTML = PROGRESS[theme](done, n);
    this.shadowRoot.querySelector(".art").classList.toggle("show", n > 0 && done >= n);
  }

  _tapArt(el) {
    if (!el.dataset.pet) {
      // A dance floor tile: light runs outward from the one tapped (rows of 10).
      const tiles = [...el.parentNode.children], at = tiles.indexOf(el);
      tiles.forEach((t, i) => {
        t.classList.remove("lit");
        t.style.animationDelay = `${(Math.abs((i % 10) - (at % 10)) + Math.abs(Math.floor(i / 10) - Math.floor(at / 10))) * 90}ms`;
      });
      void this.offsetWidth;
      tiles.forEach((t) => t.classList.add("lit"));
      return;
    }
    if (el.dataset.busy) return;
    const moves = el.dataset.pet.split(","), i = Number(el.dataset.i || 0), move = moves[i % moves.length];
    el.dataset.i = i + 1;
    el.dataset.busy = "1";
    el.classList.add(move);
    setTimeout(() => { el.classList.remove(move); delete el.dataset.busy; }, Number(el.dataset.ms) || 1000);
  }

  _loadCalendar() {
    const c = this._config;
    if (!c || !c.kid || !c.calendar || typeof this._hass.callApi !== "function") return;
    const today = midnight(new Date());
    const key = isoDay(today);
    if (this._calBusy || (this._calKey === key && Date.now() - this._calAt < (this._calError ? 60000 : 1800000))) return;
    this._calBusy = true;
    const range = `start=${encodeURIComponent(plus(today, -7).toISOString())}&end=${encodeURIComponent(plus(today, 160).toISOString())}`;
    const get = (id) => this._hass.callApi("GET", `calendars/${id}?${range}`).then(parseEvents);
    Promise.all([get(c.calendar), c.holidays ? get(c.holidays).catch(() => []) : []])
      .then(([events, holidays]) => { this._events = events; this._holidays = holidays; this._calError = false; })
      .catch(() => { this._calError = true; })
      .then(() => { this._calBusy = false; this._calKey = key; this._calAt = Date.now(); this._renderDay(); });
  }

  _renderDay() {
    const c = this._config;
    if (this.shadowRoot && window.SceneHolidays) window.SceneHolidays(this.shadowRoot.querySelector(".art"), c.theme, c, this._hass);
    const box = this.shadowRoot && this.shadowRoot.querySelector("[data-day]");
    if (!box) return;
    if (!this._events) { box.innerHTML = this._calError ? `<section><h2>My Day</h2><div class="none">Couldn't Load The Calendar</div></section>` : ""; return; }
    const today = midnight(new Date());
    const [now, next] = myDay(this._events, c.kid, today, rx(c.hide));
    const rows = (list) => list.map((e) => `<div class="ev"><b>${esc(e.text)}</b>${e.time ? `<span>${esc(e.time)}</span>` : ""}</div>`).join("");
    const cds = countdowns(this._events, this._holidays || [], c, today);
    const todayRows = rows(now), nextRows = rows(next);
    const same = now.length > 0 && todayRows === nextRows;
    this.shadowRoot.querySelector("[data-count]").innerHTML = cds.length
      ? `<section><h2>Counting Down</h2><div class="cds">${cds.map((x, i) => `<div class="cd${i ? "" : " hero"}"><i>${x.icon}</i><b>${sleeps(x.n)}</b><span>${esc(x.name)}</span></div>`).join("")}</div></section>`
      : "";
    box.innerHTML =
      `<section><h2>My Day<span>${DOW[today.getDay()]} ${MON[today.getMonth()]} ${today.getDate()}</span></h2>` +
      (same ? `<div class="lbl">Today And Tomorrow</div>` : "") +
      (now.length ? todayRows : `<div class="none">Nothing Planned. Have Fun!</div>`) +
      (next.length && !same ? `<div class="lbl">Tomorrow</div>${nextRows}` : "") + this._strip(today) + `</section>`;
  }

  // Colored days at the bottom of My Day. Shown only from its `from` date, and only when the events its rules depend on
  // are really on the calendar.
  _strip(today) {
    const h = this._config.strip;
    if (!h || (h.from && isoDay(today) < h.from) || !(h.rules || []).every((x) => known(this._events, rx(x.unless)))) return "";
    const at = (n) => isHere(this._events, h, plus(today, n));
    const name = (here) => (here ? h.here : h.there);
    const days = [0, 1, 2, 3, 4, 5, 6].map((k) => { const d = plus(today, k); return `<div class="hd ${at(k) ? "here" : "there"}"><span>${k ? DOW[d.getDay()] : "Today"}</span><ha-icon icon="mdi:home-heart"></ha-icon><b>${esc(name(at(k)))}</b></div>`; }).join("");
    return `<div class="hs">${days}</div>`;
  }

  _loadChores(force) {
    const id = this._config && this._config.chores;
    if (!id || typeof this._hass.callWS !== "function") return Promise.resolve();
    const st = this._hass.states[id];
    if (!force && this._choreSt === st && this._chores) return Promise.resolve();
    if (this._choreBusy && !force) return Promise.resolve();
    this._choreSt = st;
    this._choreBusy = true;
    return this._hass.callWS({ type: "todo/item/list", entity_id: id })
      .then((r) => { this._chores = (r && r.items) || []; this._choreErr = false; })
      .catch(() => { this._choreErr = true; this._chores = this._chores || []; })
      .then(() => { this._choreBusy = false; this._renderChores(); });
  }

  _toggleChore(uid) {
    const it = (this._chores || []).find((x) => x.uid === uid);
    if (!it || this._saving) return;
    const done = it.status !== "completed";
    this._saving = true;
    Promise.resolve()
      .then(() => this._hass.callService("todo", "update_item", { entity_id: this._config.chores, item: uid, status: done ? "completed" : "needs_action" }))
      .then(() => {
        it.status = done ? "completed" : "needs_action";
        const left = this._chores.filter((x) => x.status !== "completed").length;
        this._toast(!done ? "Not Done Yet" : left ? `Nice! ${left} To Go` : "All Done! Great Job!");
      })
      .catch((err) => this._toast("Failed: " + ((err && err.message) || err || "Unknown error")))
      .then(() => { this._saving = false; this._renderChores(); });
  }

  _renderChores() {
    const box = this.shadowRoot && this.shadowRoot.querySelector("[data-chores]");
    if (!box || !this._chores) return;
    box.hidden = !this._chores.length && !this._choreErr;
    const n = this._chores.length;
    const done = this._chores.filter((x) => x.status === "completed").length;
    const all = n > 0 && done === n;
    this._renderScene(done, n);
    box.classList.toggle("all", all);
    box.innerHTML =
      `<h2>This Week's Chores<span>${n ? `${done} Of ${n}` : ""}</span></h2>` +
      (this._choreErr ? `<div class="none">Couldn't Load Chores</div>` : "") +
      this._chores.map((x) => {
        const ok = x.status === "completed";
        return `<button type="button" class="chore${ok ? " done" : ""}" data-chore="${esc(x.uid)}" aria-pressed="${ok}"><ha-icon icon="${choreIcon(x.summary)}"></ha-icon><b>${esc(x.summary)}</b><ha-icon class="tick" icon="${ok ? "mdi:check-circle" : "mdi:circle-outline"}"></ha-icon></button>`;
      }).join("") +
      (all ? `<div class="yay">🎉 All Done This Week! 🎉</div>` : "");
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
    this._markScene();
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
.art { display: block; width: 100%; margin: -4px 0 0; aspect-ratio: 2 / 1; border-radius: 26px; background: linear-gradient(180deg, #ffb35c, #ffd98f); box-shadow: 0 8px 22px rgba(0,0,0,.3); }
.wrap { position: relative; max-width: 760px; margin: 0 auto; padding: 24px 18px 32px; display: flex; flex-direction: column; gap: 20px; }
.top { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
h1 { margin: 0; font-size: clamp(24px, min(11vw, calc((100vw - 156px) / var(--n, 6) / .66)), 60px); line-height: .95; font-weight: 900; letter-spacing: -.03em; min-width: 0; }
h1 span { display: block; font-size: .5em; font-weight: 700; letter-spacing: 0; opacity: .75; margin-top: 6px; }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
button:focus-visible, input:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
button { transition: transform .12s, filter .12s; }
button:active { transform: scale(.95); filter: brightness(.85); }
.orb { width: 104px; height: 104px; flex: none; border-radius: 50%; border: 3px solid rgba(255,255,255,.35); background: rgba(0,0,0,.3); display: grid; place-items: center; transition: box-shadow .3s, background .3s; }
.orb ha-icon { --mdc-icon-size: 46px; width: 46px; height: 46px; display: inline-flex; }
.on .orb { background: var(--glow); border-color: #fff; color: #1a1a1a; box-shadow: 0 0 48px 8px var(--glow); }
.status { font-size: 18px; font-weight: 700; opacity: .9; margin-top: -8px; }
.scenes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.scene { min-height: 124px; border: 0; border-radius: 26px; padding: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
  color: #1a1405; background: linear-gradient(160deg, color-mix(in srgb, var(--c) 80%, #fff), var(--c)); box-shadow: 0 8px 22px rgba(0,0,0,.3), inset 0 -5px 0 rgba(0,0,0,.16); }
.scene ha-icon { --mdc-icon-size: 46px; width: 46px; height: 46px; display: inline-flex; }
.scene b { font-size: 19px; font-weight: 800; }
.scene { position: relative; }
.scene[aria-pressed="true"] { box-shadow: 0 0 0 5px #fff, 0 8px 22px rgba(0,0,0,.3), inset 0 -5px 0 rgba(0,0,0,.16); }
.scene .chk { display: none; position: absolute; top: 8px; right: 8px; --mdc-icon-size: 18px; width: 28px; height: 28px; border-radius: 50%; background: #fff; color: #1a1405; align-items: center; justify-content: center; }
.scene[aria-pressed="true"] .chk { display: inline-flex; }
section { background: rgba(0,0,0,.28); border-radius: 26px; padding: 18px; }
h2 { margin: 0 0 14px; font-size: 18px; font-weight: 800; display: flex; justify-content: space-between; }
.sws { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; justify-items: center; }
.sw { width: 60px; height: 60px; border-radius: 50%; border: 3px solid rgba(255,255,255,.85); background: var(--c); box-shadow: 0 5px 14px rgba(0,0,0,.35); }
input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 44px; margin: 0; border-radius: 22px; cursor: pointer;
  background: linear-gradient(90deg, #ffd66b var(--v, 0%), rgba(255,255,255,.18) var(--v, 0%)); }
input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 44px; height: 44px; border-radius: 50%; background: #fff; border: 0; box-shadow: 0 3px 10px rgba(0,0,0,.4); }
input[type=range]::-moz-range-thumb { width: 44px; height: 44px; border-radius: 50%; background: #fff; border: 0; }
.info { display: contents; }
.lbl { font-size: 14px; font-weight: 800; opacity: .75; margin: 12px 0 2px; }
.none { font-size: 17px; font-weight: 700; opacity: .9; }
h2 span { font-size: 15px; font-weight: 700; opacity: .8; }
.ev { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 5px 0; font-size: 18px; }
.ev b { font-weight: 800; min-width: 0; overflow-wrap: anywhere; }
.ev span { flex: none; font-weight: 700; color: #ffe08a; }
.cds { display: flex; flex-wrap: wrap; gap: 12px; }
.cd { flex: 1 1 calc(50% - 6px); min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 2px; padding: 12px 8px; border-radius: 20px; background: rgba(255,255,255,.12); }
.cd i { font-style: normal; font-size: 30px; line-height: 1.2; }
.cd b { font-size: 21px; font-weight: 900; }
.cd span { max-width: 100%; font-size: 14px; font-weight: 700; line-height: 1.3; opacity: .9; overflow-wrap: anywhere; text-wrap: balance; }
.cd.hero { flex-basis: 100%; padding: 18px 12px; background: rgba(255,255,255,.2); }
.cd.hero i { font-size: 64px; }
.cd.hero b { font-size: 42px; }
.cd.hero span { font-size: 21px; }
.hs { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; margin-top: 14px; }
.hd { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 0; border-radius: 14px; color: #1a1405; }
.hd span { font-size: 12px; font-weight: 700; } .hd b { font-size: 13px; font-weight: 800; }
.hd ha-icon { --mdc-icon-size: 22px; width: 22px; height: 22px; display: inline-flex; }
.hd.here { background: #ffd27a; } .hd.there { background: #8fd8ff; }
[data-chores][hidden] { display: none; }
.chore { width: 100%; min-height: 64px; display: flex; align-items: center; gap: 14px; padding: 10px 16px; margin-top: 10px; border-radius: 20px; border: 2px solid rgba(255,255,255,.28); background: rgba(255,255,255,.12); text-align: left; }
.chore b { flex: 1; font-size: 18px; font-weight: 800; min-width: 0; overflow-wrap: anywhere; }
.chore ha-icon { --mdc-icon-size: 30px; width: 30px; height: 30px; flex: none; display: inline-flex; }
.chore.done { background: #3fae5a; border-color: #8df0a5; }
.yay { margin-top: 14px; text-align: center; font-size: 20px; font-weight: 900; animation: yay 1s ease-in-out infinite alternate; }
@keyframes yay { from { transform: scale(1); } to { transform: scale(1.06); } }
/* holiday skies and tints are drawn 420 wide: stretch them over the side room too */
.art [data-h] > rect[width="420"] { x: -120px; width: 660px; }
.floor.sides { pointer-events: none; }
[data-pet], .floor path { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.glit rect { transform-box: fill-box; transform-origin: center; }
.beam, .glit, .say, .stars, .smoke { pointer-events: none; }
.say { opacity: 0; transform-origin: 264px 102px; }
.roar { animation: lunge 1.9s ease-in-out; transform-origin: 325px 192px; }
.roar + .say { animation: say 1.9s ease-out; }
.stomp { animation: rear 1s cubic-bezier(.4, 0, .6, 1); transform-origin: 80px 192px; }
.art:has(.stomp) { animation: quake .4s linear .68s; }
.smoke { animation: puff 6s ease-in-out infinite alternate; }
.lava circle { opacity: 0; }
.flow { clip-path: inset(0 0 100% 0); }
.erupt .lava circle { animation: lava 1.4s cubic-bezier(.2, .6, .5, 1) 2; }
.erupt .lava circle:nth-child(even) { animation-delay: .2s; }
.erupt .flow { animation: flow 3s ease-in-out; }
.erupt ~ .smoke { animation: burst 3s ease-out; transform-origin: 222px 50px; }
.wiggle, .soon { animation: wiggle 1s ease-in-out; transform-origin: 167px 206px; }
.soon { animation: wiggle 1s ease-in-out 1s infinite; animation-duration: 3.4s; }
.hop { animation: hop 1s ease-in-out; transform-origin: 167px 200px; }
.dancer { transform-origin: 211px 184px; }
.spin { animation: spin 2.6s cubic-bezier(.3, 0, .3, 1); }
.glide { animation: glide 2.6s ease-in-out; }
.toes { animation: toes 2.6s ease-in-out; }
.show .dancer:not([data-busy]) { animation: groove 2.4s ease-in-out infinite; }
.lit { animation: lit .9s ease-out; }
.show .stars path { animation: twinkle 2.6s ease-in-out infinite alternate; }
.show .stars path:nth-child(even) { animation-delay: -1.3s; }
.beam { animation: beam 7s ease-in-out var(--d) infinite alternate; }
.glit rect { animation: fall 6s linear var(--d) infinite; }
@keyframes lunge { 20% { transform: rotate(5deg); } 40%, 75% { transform: translateX(-10px) rotate(-7deg) scale(1.06); } }
@keyframes say { 0%, 25% { opacity: 0; transform: scale(.4); } 42%, 82% { opacity: 1; transform: none; } }
@keyframes rear { 45% { transform: rotate(-13deg); } 70% { transform: rotate(2deg); } }
@keyframes quake { 20%, 60% { transform: translateY(3px); } 40%, 80% { transform: translateY(-2px); } }
@keyframes puff { to { transform: translate(9px, -5px); } }
@keyframes burst { 40% { transform: scale(1.8) translateY(-8px); } }
@keyframes lava { 0% { opacity: 1; transform: none; } 45% { opacity: 1; transform: translate(calc(var(--x) * .6), var(--y)); } 100% { opacity: 0; transform: translate(var(--x), var(--f)); } }
@keyframes flow { 45%, 75% { clip-path: inset(0); opacity: 1; } 100% { clip-path: inset(0); opacity: 0; } }
@keyframes wiggle { 0%, 60%, 100% { transform: none; } 15%, 45% { transform: rotate(-9deg); } 30% { transform: rotate(9deg); } }
@keyframes hop { 20% { transform: scale(1.06, .9); } 50% { transform: translateY(-22px); } 80% { transform: scale(1.06, .92); } }
@keyframes spin { 25% { transform: scaleX(-1); } 50% { transform: none; } 75% { transform: scaleX(-1); } }
@keyframes glide { 12% { transform: rotate(-3deg); } 55%, 62% { transform: translateX(112px) rotate(-3deg); } }
@keyframes toes { 20%, 65% { transform: translateY(-9px) rotate(-7deg); } 42% { transform: translateY(-9px) rotate(-2deg); } }
@keyframes groove { 50% { transform: translateY(-4px) rotate(3deg); } }
@keyframes lit { 35% { opacity: 1; fill: #fff; } }
@keyframes twinkle { from { opacity: .35; } }
@keyframes beam { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }
@keyframes fall { to { transform: translateY(230px) rotate(300deg); } }
@media (prefers-reduced-motion: reduce) { .yay, .art, .art * { animation: none !important; } button { transition: none; } button:active { transform: none; } }
@media (min-width: 640px) { .art { aspect-ratio: 5 / 2; } .cd { flex-basis: calc(33.333% - 8px); } .cd.hero { flex-basis: 100%; } }
@media (min-width: 640px) { .scenes { grid-template-columns: repeat(4, minmax(0, 1fr)); } .sws { grid-template-columns: repeat(8, minmax(0, 1fr)); } }
`;

if (!customElements.get("kid-lights-card")) customElements.define("kid-lights-card", KidLightsCard);
KidLightsCard.logic = { parseEvents, myDay, countdowns, isHere, midnight };
window.customCards = window.customCards || [];
window.customCards.push({ type: "kid-lights-card", name: "Kid Lights", description: "A big, colorful remote for one bedroom light" });
})();
