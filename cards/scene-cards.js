// Scene cards: a Home page under a desert sky (scene-home-card) and a truck seen from above (truck-xray-card),
// plus a month calendar (month-card) and who came by (visits-day-card).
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

// The serif for the "ember" look, loaded the first time a page uses it
const SERIF = "https://cdn.jsdelivr.net/npm/@fontsource-variable/fraunces@5.2.9/files/fraunces-latin-opsz-normal.woff2";
const loadSerif = () => {
  try {
    if (typeof FontFace !== "function" || !document.fonts || [...document.fonts].some((f) => f.family === "Fraunces")) return;
    const f = new FontFace("Fraunces", `url(${SERIF})`, { weight: "100 900", display: "swap" });
    document.fonts.add(f);
    f.load().catch(() => {});
  } catch (e) {}
};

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
.stage.short { height:250px; }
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
.nw { display:flex; gap:14px; align-items:center; min-height:56px; border-top:1px solid var(--lr,var(--line)); padding:8px 0; } .nw:first-of-type { border:0; } .nw[data-act] { cursor:pointer; }
.nw > b { flex:none; width:74px; color:var(--acc); font-size:18px; font-weight:800; line-height:1.15; overflow-wrap:anywhere; } .nw > b.calm { color:var(--text); } .nw > b.warn { color:var(--warn); } .nw > b.bad { color:var(--bad); } .nw ha-icon { --mdc-icon-size:26px; color:var(--warn); }
.nw div { flex:1; min-width:0; font-weight:700; } .nw small { display:block; font-size:14px; font-weight:600; color:var(--muted); }
.quiet { color:var(--muted); font-weight:600; padding:6px 0; } .morebtn { min-height:44px; display:flex; align-items:center; font-weight:700; color:var(--acc); cursor:pointer; }
.plan { display:grid; gap:5px; grid-template-columns:repeat(6,minmax(0,1fr)); grid-auto-rows:92px; background:var(--in); padding:5px; border-radius:26px; }
.rm { border-radius:21px; background:var(--surface); padding:12px 13px; font-weight:700; line-height:1.2; display:flex; flex-direction:column; justify-content:space-between; cursor:pointer; user-select:none; -webkit-tap-highlight-color:transparent; }
.rm small { font-size:14px; font-weight:600; color:var(--muted); } .rm.lit { background:radial-gradient(circle at 50% 38%,color-mix(in srgb,var(--c) 38%,#fff),var(--c)); color:var(--ci); } .rm.lit small { color:inherit; opacity:.8; } .rm.gone { color:var(--muted); } .rm small ha-icon { --mdc-icon-size:16px; margin-right:5px; vertical-align:-3px; color:var(--warn); }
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
.tp { position:absolute; width:25%; font-size:clamp(15px,4.6vw,19px); font-weight:800; line-height:1.15; cursor:pointer; min-height:44px; } .tp small { display:block; font-size:clamp(12.5px,3.4vw,14px); font-weight:600; color:var(--muted); }
.tp.fl { left:0; top:18%; } .tp.fr { right:0; top:18%; text-align:right; } .tp.rl { left:0; top:74%; } .tp.rr { right:0; top:74%; text-align:right; }
.tp.red { color:var(--bad); } .tp.amber { color:var(--warn); }
.next { animation:pulse 1.4s ease-in-out infinite alternate; } @keyframes pulse { from { opacity:.25; } }
.tlw { position:relative; } .tbar { position:relative; height:56px; border-radius:16px; overflow:hidden; background:var(--in); } .tbar i { position:absolute; top:0; bottom:0; display:grid; place-items:center; font-style:normal; font-weight:700; font-size:14px; color:var(--bg); white-space:nowrap; overflow:hidden; }
.tbar .peak { background:var(--bad); } .tbar .cheap { background:color-mix(in srgb,var(--good) 30%,var(--in)); color:var(--text); } .tbar .chg { background:var(--good); top:28px; border-radius:10px 10px 0 0; } .tbar .peak, .tbar .cheap { bottom:28px; }
.nowm { position:absolute; top:-5px; bottom:-5px; width:4px; border-radius:4px; background:var(--text); } .tk { position:relative; height:22px; margin-top:6px; font-size:13px; font-weight:600; color:var(--muted); } .tk span { position:absolute; translate:-50% 0; white-space:nowrap; }
.rdy { font-weight:700; }
.rain { animation:fall .7s linear infinite; } .snow { animation:fall 6s linear infinite; } @keyframes fall { from { transform:translateY(-18px); } to { transform:translateY(18px); } }
@media (prefers-reduced-motion:reduce) { .next, .rain, .snow { animation:none; } }
.ln { display:flex; align-items:center; gap:16px; min-height:56px; } .ln[data-act] { cursor:pointer; } .ln > div { flex:1; min-width:0; } .ln small { display:block; margin-top:4px; font-size:15px; font-weight:600; color:var(--muted); } .ln > b { font-size:40px; font-weight:800; line-height:1; letter-spacing:-.02em; }
.sheet-bg { position:fixed; inset:0; z-index:90; background:#000a; display:flex; align-items:flex-end; justify-content:center; overscroll-behavior:contain; }
.sheet { width:min(480px,100%); max-height:86vh; overflow:auto; background:var(--surface); color:var(--text); border-radius:24px 24px 0 0; padding:20px 24px calc(26px + env(safe-area-inset-bottom)); display:grid; gap:18px; font-size:16px; font-weight:600; outline:0; animation:up .18s ease-out; } @keyframes up { from { transform:translateY(24px); opacity:0; } }
@media (min-width:720px) { .sheet-bg { align-items:center; } .sheet { border-radius:24px; } } @media (prefers-reduced-motion:reduce) { .sheet { animation:none; } }
.sheet button, .sheet .so { font:inherit; color:inherit; border:0; border-radius:14px; background:var(--in); min-height:52px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; padding:8px; text-align:center; user-select:none; -webkit-tap-highlight-color:transparent; }
.sh { display:flex; align-items:center; gap:12px; } .sh h2 { flex:1; font-size:26px; } .sheet .sx { width:44px; min-height:44px; padding:0; background:none; font-size:20px; color:var(--muted); }
.sv { display:grid; grid-template-columns:64px 1fr 64px; align-items:center; text-align:center; } .sv b { grid-column:2; font-family:var(--hf,inherit); font-size:72px; font-weight:var(--hw,800); line-height:1; letter-spacing:-.03em; color:var(--acc); } .sv .so { box-sizing:border-box; width:64px; height:64px; min-height:0; padding:0; font-size:30px; border-radius:50%; touch-action:manipulation; user-select:none; -webkit-user-select:none; } .sl { text-align:center; color:var(--muted); }
.sm { height:min(46vh,480px); overflow:hidden; border-radius:14px; } .sm img { width:100%; height:100%; object-fit:contain; display:block; }
.pl { display:block; width:100%; height:clamp(260px,calc(86vh - 312px - env(safe-area-inset-bottom,0px)),640px); --wall:color-mix(in srgb,var(--muted) 80%,var(--surface)); } .pl text { font-size:52px; font-weight:700; fill:var(--text); text-anchor:middle; pointer-events:none; } .rp { fill:var(--in); stroke:var(--wall); stroke-width:10; cursor:pointer; outline:0; -webkit-tap-highlight-color:transparent; } .rp.on { fill:var(--acc); } .rp:focus-visible { stroke:var(--text); } .pl text.on { fill:var(--bg); } .pl text.no { fill:var(--muted); } .pl .gap { stroke:var(--in); stroke-width:13; } .pl .fx { fill:color-mix(in srgb,var(--muted) 22%,var(--in)); } .pl .out { fill:none; stroke:var(--wall); stroke-width:16; } .pl .gap, .pl .fx, .pl .out, .pl .bot { pointer-events:none; } .pl .bot { fill:var(--good); stroke:var(--bg); stroke-width:6; }
.sg { display:grid; grid-template-columns:repeat(var(--n,3),minmax(0,1fr)); gap:8px; } .sheet .so.on, .sheet button.on { background:var(--acc); color:var(--bg); } .so ha-icon { --mdc-icon-size:22px; }
.sheet .so:is(.going,.sent) { background:var(--acc); color:var(--bg); } .sheet .so:is(.going,.sent)::before { content:""; box-sizing:border-box; flex:none; width:18px; height:18px; border:3px solid; border-right-color:transparent; border-radius:50%; animation:going .8s linear infinite; } .sheet .so.sent::before { width:9px; height:16px; margin:0 4px 4px; border-width:0 3px 3px 0; border-color:currentColor; border-radius:0; transform:rotate(45deg); animation:none; } .sheet .sv .so:is(.going,.sent)::before { display:none; } @keyframes going { to { transform:rotate(1turn); } } @media (prefers-reduced-motion:reduce) { .sheet .so.going::before { animation-duration:4s; } }
.sheet input[type=range] { width:100%; height:44px; margin:0; accent-color:var(--acc); cursor:pointer; } .sheet .lk { background:none; color:var(--acc); min-height:44px; }
:host([data-look=ember]) { --bg:#1b1512; --surface:#261d18; --in:#32271f; --line:#3f322b; --text:#f3e9de; --muted:#b8a493; --acc:#e8915f; --good:#a3c087; --warn:#ecb35f; --bad:#f28673; --on:#f3cf7c; --info:#9dbbd0; --stageink:#f3e9de; color-scheme:dark;
  --hf:Fraunces,Georgia,"Times New Roman",serif; --hw:400; --hh:500; --hs:24px; --cb:none; --cr:0; --cp:20px 0; --ct:1px solid var(--line); --dc:none; --dr:0; --sg:0 40px; --lr:#3f322b73; --ix:0; --dg:0px; --shb:linear-gradient(color-mix(in srgb,var(--info) 20%,transparent),transparent); --shl:4px; --shk:var(--info);
  --k1:#3d312a; --k2:#483a31; --k3:#120d0b; --k4:#57463b; --k5:#2a211c; --k6:#30261f; --k7:#dccab6; --k8:#0d0a08; }
:host([data-look=ember]) .stage { height:auto; } :host([data-look=ember]) .stage .hero { padding:26px 24px 20px; gap:16px; } :host([data-look=ember]) .top { display:flex; justify-content:space-between; gap:12px; font-size:15px; font-weight:600; color:var(--muted); }
:host([data-look=ember]) h1 { font:400 clamp(36px,10vw,54px)/1.06 var(--hf); letter-spacing:-.02em; } :host([data-look=ember]) h2 { font-family:var(--hf); font-weight:500; font-size:24px; } :host([data-look=ember]) .sh h2 { font-size:28px; } :host([data-look=ember]) h2 .more { font-family:var(--font); font-size:15px; }
:host([data-look=ember]) .stage .meta { gap:4px 20px; } :host([data-look=ember]) .stage .chip { background:none; padding:6px 0; font-size:15px; color:var(--muted); }
:host([data-look=ember]) .wrap { padding:8px 24px 0; gap:0; } @media (min-width:720px) { :host([data-look=ember]) .cols { columns:2; column-gap:40px; } .cols > * { break-inside:avoid; } .cols > :not(.c6) { column-span:all; } } :host([data-look=ember]) .wrap.under { margin-top:0; padding-bottom:0; }
:host([data-look=ember]) .card:not(.hero) { background:none; border-radius:0; border-top:1px solid var(--line); padding:20px 0; } :host([data-look=ember]) .card:has(> .embed) { border:0; padding:0; } :host([data-look=ember]) .card.xray { border:0; }
:host([data-look=ember]) .chip { background:none; border:1px solid var(--line); font-size:14px; } .chip:not(:has(b)) { flex-wrap:nowrap; text-wrap:pretty; }
.li .what small { display:block; font-size:14px; font-weight:500; color:var(--muted); } .li .what.good { color:var(--good); } .li .what.warn { color:var(--warn); } .li .what.bad { color:var(--bad); } :host([data-look=ember]) .stage .chip { border:0; }
:host([data-look=ember]) .nw > b { font-family:var(--hf); font-weight:500; font-size:19px; } :host([data-look=ember]) .nw div { font-weight:600; }
:host([data-look=ember]) .ln > b, :host([data-look=ember]) .trow b, :host([data-look=ember]) .xh b { font-family:var(--hf); font-weight:400; color:var(--acc); } :host([data-look=ember]) .ln > b { font-size:48px; } :host([data-look=ember]) .trow b { font-size:44px; line-height:1; }
:host([data-look=ember]) .plan { grid-template-columns:repeat(2,minmax(0,1fr)); grid-auto-rows:auto; gap:0 32px; background:none; padding:0; border-radius:0; } :host([data-look=ember]) .rm { grid-column:auto !important; grid-row:auto !important; background:none !important; border-radius:0; padding:0; min-height:48px; flex-direction:row; align-items:center; gap:10px; font-size:16px; font-weight:600; } :host([data-look=ember]) .rm small { font-size:15px; text-align:right; white-space:nowrap; } :host([data-look=ember]) .rm { position:relative; } :host([data-look=ember]) .rm small.q { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); } :host([data-look=ember]) .rm.lit { color:var(--acc); }
:host([data-look=ember]) .btn, :host([data-look=ember]) .t { border-radius:12px; background:var(--surface); } :host([data-look=ember]) .xs.btn { background:var(--in); color:var(--text); } :host([data-look=ember]) .xs.btn.active { background:var(--acc); color:var(--bg); } :host([data-look=ember]) .track { height:4px; }
:host([data-look=ember]) .stat { background:none; padding:4px 0; } :host([data-look=ember]) .stat b { font-family:var(--hf); font-weight:400; font-size:clamp(22px,6.8vw,28px); } :host([data-look=ember]) .tbar { border-radius:6px; }
:host([data-look=ember]) .ask-host { --ha-card-border-radius:14px; padding:20px 0; }
:host([data-look=ember]) .dock { bottom:0; width:100%; padding:6px 0 calc(6px + env(safe-area-inset-bottom)); border-radius:0; background:var(--surface); color:var(--muted); box-shadow:0 0 0 100vmax var(--surface); clip-path:inset(0 -100vmax); } :host([data-look=ember]) .dock button[aria-current] { background:none; color:var(--acc); }
@media (max-width:719px) { :host([data-look=ember]) { --bleed:0 -24px; } }
:host([data-look=ember]) :is(.xh b,.sv b) { font-weight:500; font-variation-settings:"opsz" 30; }
@media (min-width:1200px) { :host([data-look=ember][data-wide]) .wrap, :host([data-look=ember][data-wide]) .stage .hero { max-width:1240px; } }
:host([data-look=ember]) .chip[data-act], :host([data-look=ember]) .btn, :host([data-look=ember]) .top [data-act] { min-height:44px; display:inline-flex; align-items:center; } :host([data-look=ember]) .top { align-items:center; min-height:44px; } :host([data-look=ember]) .btn { justify-content:center; } :host([data-look=ember]) .xs.btn { flex-direction:column; }
:host([data-look=ember]) :is(.li .when,.li .tag,.stat span,.stat i,.photo-sub,.t span,.t small) { font-size:14px; } :host([data-look=ember]) .li .when { width:5.2em; } :host([data-look=ember]) .li.wide .when { width:7em; } :host([data-look=ember]) .li .what { -webkit-line-clamp:4; line-clamp:4; } :host([data-look=ember]) .li .tag { max-width:55%; }
:host([data-look=ember]) .photo-title { font-size:16px; } :host([data-look=ember]) .photo-cap { font-size:15px; } :host([data-look=ember]) .photo-img { border:0; background-color:var(--in); }
@media (min-width:720px) { :host([data-look=ember]) .photo.feature:not(:only-child) { grid-column:auto; display:flex; gap:8px; align-items:stretch; } }
:host([data-look=ember]) h2[data-act] { padding:7px 0; margin:-7px 0; } :host([data-look=ember]) :is(.chart-ylbl,.chart-xlbl) { font-size:12.5px; }
:host([data-look=ember]) .sep { height:0; margin:8px 0; background:none; } :host([data-look=ember]) .ln[data-act]::after { content:""; flex:none; width:9px; height:9px; margin:0 3px 0 -4px; border:solid var(--muted); border-width:2px 2px 0 0; transform:rotate(45deg); }
.sr { display:grid; } .sr > * { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:2px 12px; align-items:center; min-height:48px; padding:9px 0; border-top:1px solid var(--lr,var(--line)); font-size:16px; font-weight:600; } .sr > :first-child { border:0; } .sr [data-act] { cursor:pointer; } .sr small { grid-column:1; font-size:14px; color:var(--muted); font-weight:600; } .sr em { grid-row:1/3; grid-column:2; font-style:normal; font-size:14px; color:var(--muted); text-align:right; } .sr em.bad { color:var(--bad); } .sr em.warn { color:var(--warn); } .sr em.good { color:var(--good); } .sheet a.so { text-decoration:none; }
.wd { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:4px; } .wd > div { padding:8px 0; border-radius:12px; cursor:pointer; } .wd > .on { background:var(--in); } .wx1 { margin-top:10px; font-size:15px; font-weight:600; line-height:1.5; } .wx1 b { display:block; }
[data-act], .dock button, .so, .sheet button { transition:opacity .12s; } [data-act]:active, .dock button:active, .so:active, .sheet button:active { opacity:.55; }
`;

const WEATHER = { "clear-night": "mdi:weather-night", cloudy: "mdi:weather-cloudy", fog: "mdi:weather-fog", hail: "mdi:weather-hail", lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy", partlycloudy: "mdi:weather-partly-cloudy", pouring: "mdi:weather-pouring", rainy: "mdi:weather-rainy", snowy: "mdi:weather-snowy", "snowy-rainy": "mdi:weather-snowy-rainy", sunny: "mdi:weather-sunny", windy: "mdi:weather-windy", "windy-variant": "mdi:weather-windy-variant" };
// The wall page (wall-home-card), on top of the ember look
const WALL = `
:host { display:flex; flex-direction:column; gap:20px; padding:20px; user-select:none; -webkit-user-select:none; touch-action:manipulation; } .modal-root, .pops { position:absolute; }
:host([data-look=ember]) .stage .hero { padding:0; max-width:none; display:flex; flex-direction:row; justify-content:space-between; align-items:flex-end; gap:16px; font-size:18px; font-weight:600; color:var(--muted); }
.clk { font:400 84px/.95 var(--hf); letter-spacing:-.03em; color:var(--text); min-height:80px; font-variant-numeric:lining-nums tabular-nums; } .when1 > :last-child { margin-top:8px; color:var(--text); }
.ppl { align-self:center; display:grid; gap:5px; font-size:16px; line-height:1.25; } .ppl div { display:flex; align-items:center; gap:8px; } .ppl i { width:10px; height:10px; border-radius:50%; box-shadow:inset 0 0 0 2px var(--muted); } .ppl .home { color:var(--text); } .ppl .home i { background:var(--good); box-shadow:none; } .ppl span { position:absolute; clip-path:inset(50%); } .ppl div:not(.home) span { position:static; clip-path:none; font-size:15px; }
.sky { text-align:right; cursor:pointer; } .sky > :first-child { display:flex; align-items:center; justify-content:flex-end; gap:10px; margin-bottom:8px; } .sky b { font:400 48px/1 var(--hf); color:var(--text); } .sky ha-icon { --mdc-icon-size:40px; color:var(--on); }
.spot { display:flex; flex-direction:column; gap:14px; min-width:0; min-height:0; } .box { flex:1; min-height:0; display:grid; }
.tabs { flex:none; display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:6px; padding:6px; border-radius:18px; background:var(--surface); } .tab { min-height:52px; display:flex; align-items:center; justify-content:center; gap:10px; border-radius:13px; font-size:18px; font-weight:700; color:var(--muted); cursor:pointer; } .tab[aria-pressed=true] { background:var(--in); color:var(--acc); }
.lts { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); grid-auto-rows:minmax(104px,1fr); gap:12px; }
.lt { display:flex; flex-direction:column; justify-content:space-between; gap:8px; padding:18px; border-radius:20px; background:var(--surface); font-size:19px; font-weight:700; line-height:1.2; cursor:pointer; transition:background .25s,color .25s,opacity .12s; } .lt ha-icon { --mdc-icon-size:32px; color:var(--muted); } .lt small { display:block; margin-top:4px; font-size:16px; font-weight:600; color:var(--muted); }
.lt.lit { background:linear-gradient(160deg,var(--c),color-mix(in srgb,var(--c) 78%,#7a4a1c)); color:var(--ci); } .lt.lit :is(ha-icon,small) { color:inherit; } .lt.gone { color:var(--muted); } .lt.gone ha-icon { color:var(--warn); }
.hm, .hm * { -webkit-tap-highlight-color:transparent; } .hm { position:relative; min-width:0; min-height:0; flex:1; container-type:inline-size; display:grid; place-items:center; overflow:hidden; border-radius:20px; background:#100f0e; } .hm .fit { position:relative; overflow:hidden; aspect-ratio:var(--ar); width:min(100cqw,(100dvh - 150px)*var(--ar)); } .hm :is(canvas,svg) { position:absolute; inset:0; width:100%; height:100%; } .hm canvas { inset:auto; left:var(--cx,0); top:var(--cy,0); width:var(--cw,100%); height:var(--ch,100%); pointer-events:none; -webkit-mask-image:linear-gradient(90deg,#0000,#000 2%,#000 97.5%,#0000); mask-image:linear-gradient(90deg,#0000,#000 2%,#000 97.5%,#0000); } /* its sides run out into the panel, which is as wide as the buttons above */
.hm.out { background:none; } .hm.out .fit { border-radius:20px; } .hm.out canvas { -webkit-mask-image:none; mask-image:none; }
.hm .bot { pointer-events:none; transition:transform 4s ease-in-out; } .hm .bot .glow { fill:var(--good); opacity:.28; } .hm .bot .b1 { fill:#efe9e1; stroke:#0009; stroke-width:2; } .hm .bot .b2 { fill:#d5cdc3; } .hm .bot .b3 { fill:none; stroke:#8b8279; stroke-width:3; } .hm .bot .b4 { fill:#4a433d; } .hm .bot .b5 { fill:var(--good); } .hm .parcel { cursor:pointer; } @media (prefers-reduced-motion:reduce) { .hm .bot { transition:none; } }
.gb.spin ha-icon { animation:fanspin 2.8s linear infinite; } @keyframes fanspin { to { transform:rotate(360deg); } } @media (prefers-reduced-motion:reduce) { .gb.spin ha-icon { animation:none; } }
.when1 > :last-child, .sky span { white-space:nowrap; }
.hrs { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:14px 4px; margin-bottom:12px; text-align:center; } .hrs > div { display:grid; justify-items:center; gap:4px; font-size:16px; font-weight:600; } .hrs span { color:var(--muted); font-size:15px; white-space:nowrap; } .hrs ha-icon { --mdc-icon-size:28px; color:var(--on); } .hrs b { font:400 24px/1 var(--hf); } .hrs small:empty { display:none; } .hrs small { font-size:15px; color:var(--info,#9dbbd0); }
.tell .thin { grid-column:1/-1; margin:0; display:flex; flex-wrap:wrap; gap:4px 22px; font-size:17px; font-weight:600; color:var(--muted); } .tell .thin span { display:flex; align-items:center; gap:8px; min-height:44px; cursor:pointer; } .tell .thin ha-icon { --mdc-icon-size:22px; color:inherit; }
.song { grid-column:1/-1; min-width:0; display:flex; align-items:center; gap:10px; min-height:60px; padding:0 8px 0 16px; border-radius:16px; background:var(--surface); font-size:18px; font-weight:700; } .song > span { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .tell .song small { display:block; margin:1px 0 0; overflow:hidden; text-overflow:ellipsis; } .song > ha-icon { color:var(--acc) !important; } .song button { flex:none; width:52px; height:52px; border:0; border-radius:50%; background:var(--in); color:var(--text); cursor:pointer; display:grid; place-items:center; } .tell .song button ha-icon { color:inherit; } .hm .rp { fill:transparent; stroke:none; cursor:pointer; } .hm .rp.on { fill:color-mix(in srgb,var(--acc) 42%,transparent); stroke:var(--acc); stroke-width:5; } .hm .rp:focus-visible { outline:none; stroke:var(--acc); stroke-width:5; }
.hm text { font:700 25px var(--font,sans-serif); letter-spacing:.09em; fill:#f6ecdc; opacity:.78; text-anchor:middle; pointer-events:none; paint-order:stroke; stroke:#0b0908cc; stroke-width:7px; stroke-linejoin:round; } .hm text.up { opacity:1; } .hm text.sm { font-size:22px; letter-spacing:0; } .hm text.bad { fill:var(--warn); }
.box .wait { display:grid; place-items:center; color:var(--muted); font-size:18px; font-weight:600; }
.hm .ex { position:absolute; top:0; right:0; display:flex; gap:10px; } .hm .ex div { min-height:48px; display:flex; align-items:center; gap:8px; padding:0 16px; border-radius:16px; background:var(--surface); font-size:16px; font-weight:700; cursor:pointer; } .hm .ex .lit { background:var(--on); color:#2b1c05; } .hm .ex ha-icon { --mdc-icon-size:22px; }
.hm .cam { cursor:pointer; } .hm .cam .hit { fill:transparent; } .hm .cam .shade { fill:url(#camShade); } .hm .cam .body { filter:brightness(var(--day,1)); transition:filter .6s; } .hm .cam:is(.on,:focus-visible) .body { filter:none; } .hm .cam path { stroke-linecap:round; fill:none; } .hm .cam .mount { stroke:#5d5751; } .hm .cam .plate { fill:#d9d5ce; stroke:#6d675f; stroke-width:1.5; } .hm .cam .edge { stroke:#4d4843; } .hm .cam .shell { stroke:#b4aea5; } .hm .cam .top { stroke:#eeebe5; } .hm .cam .shine { stroke:#fff; } .hm .cam .rim { fill:#8d877e; } .hm .cam .face { fill:#14110f; } .hm .cam .ring { fill:#3a3632; } .hm .cam .lens { fill:url(#camLens); } .hm .cam .glint { fill:#dff1ff; } .hm .cam .lamp { fill:#6b645c; } .hm .cam .beam { fill:url(#camBeam) !important; opacity:0; transition:opacity .6s; } .hm .cam.on .beam { opacity:1; animation:cambeam 2.4s ease-in-out infinite; } .hm .cam.on .lamp { fill:var(--acc); } .hm .cam.gone .body { opacity:.4; } @keyframes cambeam { 50% { opacity:.55; } } .hm .cam:focus-visible { outline:none; } .hm .cam:focus-visible .edge { stroke:var(--acc); } @media (prefers-reduced-motion:reduce) { .hm .cam.on .beam { animation:none; } }
.live { position:fixed; inset:0; z-index:20; display:flex; flex-direction:column; background:#0b0908; color:var(--text); padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); } .live header { display:flex; align-items:center; gap:14px; padding:14px 20px; } .live h2 { display:block; margin:0; flex:1; min-width:0; font:500 26px/1.2 var(--hf); } .live h2 small { display:block; margin-top:2px; font:600 16px/1.3 var(--font,sans-serif); color:var(--muted); } .live.airing h2 small { color:var(--good); } .live button { min-height:52px; padding:0 22px; border:0; border-radius:16px; background:var(--in); color:var(--text); font:700 17px var(--font,sans-serif); cursor:pointer; } .live button.again { background:var(--acc); color:var(--bg); } .live button[hidden] { display:none; } .live .view { position:relative; flex:1; min-height:0; } .live .view > * { position:absolute; inset:0; width:100%; height:100%; } .live img { object-fit:contain; } .live img[hidden] { display:none; } .live:not(.airing):not(.still) img { opacity:.6; } .live .film { display:grid; align-content:center; overflow:hidden; --ha-card-border-width:0; --ha-card-border-radius:0; --ha-card-background:none; } .live .film > * { display:block; width:min(100%,(100dvh - 90px)*16/9); margin:0 auto; }
.vac { display:flex; flex-direction:column; gap:12px; min-height:0; } .vac .sl { font-size:17px; font-weight:600; } .vac .pl { flex:1; min-height:320px; height:auto; } .vb { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:10px; }
.vac .so { flex:none; min-height:56px; display:flex; align-items:center; justify-content:center; gap:8px; border-radius:16px; background:var(--surface); font-size:17px; font-weight:700; cursor:pointer; } .vac .so.on { background:var(--acc); color:var(--bg); }
.dial { display:flex; align-items:center; gap:16px; padding-top:18px; border-top:1px solid var(--line); } .in { flex:1; min-width:0; display:flex; align-items:center; gap:14px; font-size:18px; font-weight:700; cursor:pointer; } .in b { font:400 52px/1 var(--hf); color:var(--acc); } .in small { display:block; margin-top:3px; font-size:17px; font-weight:600; color:var(--muted); }
.set { flex:none; display:flex; align-items:center; gap:4px; } .set b { min-width:58px; text-align:center; font-size:24px; font-weight:700; } .set b.wait { color:var(--acc); } .stp { width:56px; height:56px; border-radius:50%; background:var(--in); display:grid; place-items:center; font-size:28px; font-weight:600; cursor:pointer; }
.gb { display:flex; align-items:center; gap:12px; min-height:56px; padding:0 14px; border-radius:16px; background:var(--surface); font-size:17px; font-weight:700; line-height:1.2; cursor:pointer; } .gb ha-icon { flex:none; --mdc-icon-size:28px; color:var(--muted); } .gb small { display:block; margin-top:2px; font-size:16px; font-weight:600; color:var(--muted); } .gb.on { background:var(--acc); color:var(--bg); } .gb.on :is(ha-icon,small) { color:inherit; }
.wrap .ln small { font-size:17px; } .again { position:fixed; inset:0; z-index:40; cursor:pointer; } .tell { display:none; grid-template-columns:minmax(0,1fr); } :host([data-tell]) .tell { display:grid; gap:10px; } .tell > div { display:flex; align-items:center; gap:14px; min-height:56px; padding:0 16px; border-radius:16px; background:var(--surface); font-size:18px; font-weight:700; line-height:1.25; cursor:pointer; } .tell ha-icon { flex:none; --mdc-icon-size:28px; color:var(--warn); } .tell small { font-size:16px; font-weight:600; color:var(--muted); margin-left:10px; }
.tell.two { grid-template-columns:repeat(2,minmax(0,1fr)); } .tell.two > div { gap:10px; padding:4px 12px; font-size:17px; line-height:1.2; } .tell.two small { display:block; margin:1px 0 0; font-size:15px; }
.tell.two.more { grid-template-columns:repeat(2,minmax(0,1fr)) auto; } .tell .rest { grid-column:3; grid-row:1/-1; flex-direction:column; justify-content:center; gap:0 !important; } .tell.two .rest small { margin:0; }
.lost { position:fixed; z-index:18; top:calc(14px + env(safe-area-inset-top)); left:50%; transform:translateX(-50%); padding:12px 24px; border-radius:16px; background:var(--warn); color:#1b1512; font-size:18px; font-weight:700; text-align:center; } .lost[hidden] { display:none; } .lost small { display:block; font-size:15px; font-weight:600; } :host([data-lost]) .spot .box { filter:grayscale(1) brightness(.6); }
.live nav { display:flex; gap:6px; } .live nav button { padding:0 13px; font-size:15px; color:var(--muted); } .live nav button[aria-pressed=true] { background:var(--acc); color:var(--bg); } .live nav button:disabled { opacity:.4; text-decoration:line-through; } @media (max-width:959px) { .live header { flex-wrap:wrap; } .live nav { order:3; flex:1 1 100%; } .live nav button { flex:1; white-space:nowrap; } } @media (max-width:479px) { .live nav { display:grid; grid-template-columns:1fr 1fr; } }
.tab small { margin-left:8px; font-size:15px; font-weight:600; color:var(--good); } .sl small { display:block; margin-top:4px; font-size:16px; font-weight:600; color:var(--muted); } .dim { position:fixed; inset:0; z-index:15; background:#000; opacity:0; pointer-events:none; transition:opacity .25s; } .dim.on { opacity:.66; transition:opacity 3s; }
.modal-sheet { min-width:min(420px,90vw); } .modal-q { font-size:20px; line-height:1.35; } .modal-actions .mbtn { min-height:60px; min-width:120px; padding:0 24px; font-size:18px; border-radius:16px; }
.pops input[type=range] { -webkit-appearance:none; appearance:none; height:52px; background:none; } .pops input[type=range]::-webkit-slider-runnable-track { height:16px; border-radius:8px; background:var(--surface-alt,#3f322b); } .pops input[type=range]::-moz-range-track { height:16px; border-radius:8px; background:var(--surface-alt,#3f322b); } .pops input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:40px; height:40px; margin-top:-12px; border:0; border-radius:50%; background:var(--acc); } .pops input[type=range]::-moz-range-thumb { width:40px; height:40px; border:0; border-radius:50%; background:var(--acc); }
.go { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:12px; } .go .gb { min-height:84px; }
.go.vac { display:flex; } .spot { order:-2; } .go.vac { order:-1; } .go.vac .so { min-height:64px; font-size:19px; } .go.vac .sl { font-size:18px; }
:host([data-look=ember]) .wrap { padding:0; margin:0; max-width:none; width:100%; } :host([data-look=ember]) .cols { columns:auto; } .lt:active { opacity:.7; }
@media (max-width:479px) { :host([data-look=ember]) .stage .hero { font-size:15px; } .stage .hero { flex-wrap:wrap; } .ppl { order:3; flex:1 1 100%; display:flex; gap:16px; } .dial { flex-wrap:wrap; justify-content:space-between; } .dial .in { flex:1 1 100%; } }
@media (min-width:960px) and (min-height:640px) {
  :host { display:grid; box-sizing:border-box; min-height:0; height:calc(100dvh - var(--top,0px)); overflow:hidden; padding:calc(24px + var(--dy,0px)) calc(28px - var(--dx,0px)) calc(24px - var(--dy,0px) + env(safe-area-inset-bottom)) calc(28px + var(--dx,0px)); gap:20px 36px; grid-template-columns:minmax(0,var(--mapw,1.06fr)) minmax(0,1fr); grid-template-rows:auto auto minmax(0,1fr) auto; }
  :host { touch-action:none; } .wrap, .sheet { touch-action:pan-y; overscroll-behavior:contain; } :host([data-whole]) .wrap, :host([data-short]) .sheet { touch-action:none; } /* nothing to drag, so a tap that slides moves nothing and doesn't pull to refresh; only a list that is too long scrolls */
  .hm { container-type:size; } .hm .fit { width:min(100cqw,100cqh*var(--ar)); } /* one screen: the map fills the height that is left; on a phone the page scrolls and the map is as wide as the page */
  .spot { grid-column:1; grid-row:1/-1; } .stage { grid-column:2; grid-row:1; } .dial { grid-column:2; grid-row:2; } .wrap { grid-column:2; grid-row:3; overflow:hidden auto; scrollbar-width:none; } .go { grid-column:2; grid-row:4; }
  :host([data-tell]) { grid-template-rows:auto auto minmax(0,1fr) auto auto; } .tell { grid-column:2; grid-row:4; } :host([data-tell]) .go { grid-row:5; }
  @media (max-height:830px) { :host { gap:14px 36px; padding:calc(18px + var(--dy,0px)) calc(28px - var(--dx,0px)) calc(18px - var(--dy,0px) + env(safe-area-inset-bottom)) calc(28px + var(--dx,0px)); } .dial { padding-top:14px; } .go .gb { min-height:66px; } .tell { gap:8px !important; } .tell > div { min-height:54px; } } /* an iPad on its side: room for the notes without cutting off what is above them */
  :host([data-far]) .go { display:none; } :host([data-far]) .stage .hero { flex-wrap:wrap; gap:12px 20px; font-size:22px; } :host([data-far]) .clk { font-size:132px; min-height:122px; } :host([data-far]) .sky b { font-size:76px; } :host([data-far]) .sky ha-icon { --mdc-icon-size:58px; } :host([data-far]) .ppl { order:3; flex:1 1 100%; display:flex; gap:22px; font-size:20px; } :host([data-far]) .ppl div:not(.home) span { font-size:18px; } :host([data-far]) .ppl.many { gap:14px; font-size:17px; white-space:nowrap; } :host([data-far]) .ppl.many div { gap:6px; } :host([data-far]) .ppl.many div:not(.home) span { font-size:15px; }
  :host([data-far]) .in { font-size:23px; } :host([data-far]) .in b { font-size:76px; } :host([data-far]) .in small { font-size:21px; } :host([data-far]) .dial .gb { font-size:20px; min-height:64px; } :host([data-far]) .wrap { zoom:1.2; } :host([data-far][data-snug]) .wrap { zoom:1; } :host([data-snug="2"]) .wrap { zoom:.92; } :host([data-far][data-snug="2"]) .wrap { zoom:.92; }
  /* music and a note at the same time: the clock and the inside temperature give some of their room too */
  :host(:is([data-snug="3"],[data-snug="4"])) .wrap, :host([data-far]:is([data-snug="3"],[data-snug="4"])) .wrap { zoom:.92; } :host(:is([data-snug="3"],[data-snug="4"])) { row-gap:12px; }
  :host([data-far]:is([data-snug="3"],[data-snug="4"])) .clk { font-size:104px; min-height:96px; } :host([data-far]:is([data-snug="3"],[data-snug="4"])) .sky b { font-size:62px; } :host([data-far]:is([data-snug="3"],[data-snug="4"])) .in b { font-size:58px; } :host([data-far]:is([data-snug="3"],[data-snug="4"])) .stage .hero { gap:6px 20px; }
  :host([data-snug="4"]) .wrap, :host([data-far][data-snug="4"]) .wrap { zoom:.84; } :host([data-far][data-snug="4"]) .clk { font-size:84px; min-height:78px; } :host([data-far]) .tell > div { font-size:22px; } :host([data-far]) .tell small { font-size:18px; } :host([data-far][data-snug]) .tell.two > div:not(.rest) { font-size:18px; } :host([data-far][data-snug]) .tell.two small { font-size:16px; } :host([data-far]) .thin { font-size:20px; } :host .tell.two.pk > div:not(.rest), :host([data-far]) .tell.two.pk > div:not(.rest) { font-size:17px; gap:8px; padding:4px 10px; } :host([data-far]) .tell.two.pk small { font-size:15px; } .tell.two.pk ha-icon { --mdc-icon-size:24px; }
  .pops .sheet-bg { justify-content:flex-end; padding:0 28px; background:linear-gradient(90deg,#0000 46%,#000c 54%); } .pops .sheet { width:min(528px,47vw); box-sizing:border-box; } /* over the right side, so the house stays in view while its light changes */
}
`;

// Cards with their own look, restyled when an ember page holds them. Adopted sheets stay when the card redraws itself.
const FLAT = "background:none;border:0;border-top:1px solid var(--line);border-radius:0;padding:20px 0;", HEAD = "font:500 24px/1.2 var(--hf);letter-spacing:0;text-transform:none;color:var(--text);";
const TOKENS = ":host{background:none;min-height:0;--surface:#261d18;--surface-alt:#32271f;--surface-mini:#261d18;--hero-glow:#32271f;--track:#32271f;--line:#3f322b;--line-over:#3f322b;--text:#f3e9de;--muted:#b8a493;--mini-ico:#b8a493;--good:#a3c087;--warn:#ecb35f;--bad:#f28673;--on:#f3cf7c;--gold:#f3cf7c;--info:#9dbbd0;--font:Figtree,system-ui,sans-serif;font-family:var(--font);color:var(--text)}button:active,[role=button]:active{opacity:.6}:focus-visible{outline:3px solid #e8915f;outline-offset:2px}";
const SKINS = {
  "morning-brief-card": `${TOKENS}:host{--bg:#1b1512}.brief-root{max-width:none;padding:0;gap:0}.grid,.pair>.col{gap:0}.pair{gap:0 40px}
.banner{background:none;border:0;border-radius:0;padding:18px 0 22px;gap:14px}.banner-eyebrow{font-size:15px;font-weight:600;letter-spacing:0;text-transform:none}.banner-headline{font:400 clamp(36px,10vw,54px)/1.06 var(--hf);letter-spacing:-.02em;text-wrap:balance}.weather-now{font:400 34px/1 var(--hf)}.weather-temps,.run-status{font-size:14px}.shape{font-size:17px;color:var(--text)}
.tile,.rest-card,.tomorrow-strip,.note-box,.weekly-block{${FLAT}}.tile.row{padding:13px 0}.weekly-block.collapsed{padding:0}.weekly-toggle{padding:18px 0}.tile-title,.tomorrow-title,.weekly-title,.note-title{${HEAD}}.row-title-row .tile-title{font:700 16px/1.3 var(--font)}.tile-icon,.row-ico .tile-icon{color:#e8915f}.row-ico{background:var(--surface)}.row-summary{font-size:14px;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.line{font-size:16px}.sub-title,.tile-sub,.tile-meta,.due-lbl,.tl-time,.meta,.home-label,.picker-label,.muted-footer,.applied-title{font-size:14px}.muted-footer{padding:14px 0}.chip,.pkg-chip,.pkg-badge,.count-pill,.stat-sub,.stat-lbl,.due-tag{font-size:13px}.stat-main{font:400 28px/1.15 var(--hf)}
.answer-badge,.action-card,.leave-box,.leave-chip,.purchases-toggle,.purchase-row,.act,.show-toggle,.picker,.note-row input,.line.highlight{background:var(--surface)}.chip,.pkg-chip,.pkg-badge,.chip.all-answered{background:none}.action-card{border:0;padding:16px}.action-card .act{background:var(--surface-alt)}
.act,.show-toggle,.answer-badge,.icon-act,.purchases-toggle,.note-row input,.picker-note input{min-height:44px;font-size:15px}.act.primary{background:#e8915f;border-color:#e8915f;color:#1b1512}.chk{position:relative}.chk::after{content:"";position:absolute;inset:-12px}
@container brief (min-width:600px){.action-cards{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}}.tl-row.past,.leave-chip.past{opacity:.7}`,
  "budget-card": `${TOKENS}.wrap{max-width:none;padding:0;gap:0}
.hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 20px;padding:18px 0 22px;background:none;border:0;border-radius:0}.hero-main{display:contents}.hero-main>*{grid-column:1}.ring{grid-column:2;grid-row:1/4;width:96px;height:96px}.ring .pct b{font:500 25px/1.1 var(--hf);letter-spacing:0}.ring .pct span{font-size:12px;letter-spacing:0;text-transform:none}
.eyebrow{font-size:15px;font-weight:600;letter-spacing:0;text-transform:none}.big{font:400 clamp(44px,13vw,60px)/1.05 var(--hf)}.big-unit{font:inherit;font-size:.6em}.sub{font-size:16px}.hero-main .meta{grid-column:1/-1;gap:4px 20px;margin-top:12px}.hero .chip{background:none;border:0;padding:4px 0;font-size:15px}
.group{border-top:1px solid var(--line);padding:20px 0;gap:4px}.ghead{padding:0}.ghead h2{${HEAD}}.ghead .count,.ghead .tot{font-size:15px}.grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:0 40px}
.card{background:none;border:0;border-radius:0;padding:14px 0;gap:10px}.card+.card{border-top:1px solid var(--line)}@media(min-width:720px){.card+.card{border:0}}.card.over::before{display:none}.card:hover{background:none}.name{font-size:17px;white-space:normal;line-height:1.25}.amt b{font:500 24px/1.1 var(--hf)}.amt span{font-size:13px;letter-spacing:0;text-transform:none}.foot{font-size:14px}.track{height:8px}
.chips{grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr))}.mini{border:0;border-radius:12px;min-height:52px}.mini .t b{font-size:15px;white-space:normal}.mini .t span{font-size:13px}`,
  "year-review-card": `${TOKENS}.wrap{display:block;max-width:none;padding:0}header{background:none;border:0;border-radius:0;padding:18px 0 22px;text-align:left}header>span{font-size:15px}h1{font:400 clamp(72px,24vw,120px)/1 var(--hf);color:#e8915f}nav{justify-content:flex-start}button.on{background:var(--surface-alt)}
section{${FLAT}break-inside:avoid}h2{${HEAD}}h2 span,p{font:600 15px/1.4 var(--font)}.n b{font:400 52px/1.1 var(--hf)}figcaption b{font:500 20px/1.3 var(--hf)}figcaption span,.ax,.strip div,.kinds div{font-size:14px}em{font-size:14px}em.bad{color:var(--bad)}.kinds i,img{background:var(--surface)}.kinds u,.bars i{filter:saturate(.65)}.kinds div{grid-template-columns:90px 1fr 40px}.fact{font-size:16px;min-height:44px;align-items:center}h2 [data-go]{display:inline-flex;align-items:center;min-height:44px;margin:-10px 0}.strip{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
@media(min-width:720px){.wrap{columns:2;column-gap:40px}header,section:nth-of-type(4){column-span:all}}`,
  "hall-log-card": `${TOKENS}:host{border-top:1px solid var(--line);padding:20px 0}.info{padding:10px 0 12px}.cap{font-size:15px}.meta{font-size:13px}.sub{white-space:nowrap}.head,.head.flat{flex-direction:row;align-items:baseline;justify-content:space-between;padding:0;border:0;background:none;border-radius:0}.title,.head.flat .title{${HEAD}}.sub,.head.flat .sub{font-size:15px;font-weight:600}.chips .chip{min-height:44px;font-size:14px;background:none}.chip.on{background:var(--surface-alt);border-color:transparent}.tile{border:0;background:none;border-radius:0}.tile .thumb{border-radius:14px;overflow:hidden}
@media(min-width:800px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}`,
  "wildlife-log-card": `${TOKENS}:host{border-top:1px solid var(--line);padding:20px 0}.head,.head.flat{padding:0;border:0;background:none;border-radius:0}.title,.head .title,.head.flat .title,.ghead h2{${HEAD}}.sub,.stats,.head.flat .stats{font-size:15px;font-weight:600}.s-list,.tod-card,.sp-row{border:0}.s-title{font-size:16px}.s-cap{font-size:15px}.s-meta{font-size:14px}`,
};
const sheets = {};
const skin = (el) => {
  const css = el && el.localName && SKINS[el.localName], root = el && el.shadowRoot;
  if (!css || !root || el._skin === root || !("adoptedStyleSheets" in root) || typeof CSSStyleSheet !== "function") return;
  try {
    const s = sheets[el.localName] = sheets[el.localName] || new CSSStyleSheet();
    if (!s.cssRules.length) s.replaceSync(css);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, s];
    el._skin = root;
  } catch (e) {}
};

const define = (Base) => {
  // Shared look: colors by time of day, a bottom bar, and the Now, room plan and charging timeline sections.
  class SceneCard extends Base {
    setConfig(config) {
      super.setConfig(config);
      if (config.look === "ember") { this.dataset.look = "ember"; loadSerif(); } else delete this.dataset.look;
      this.toggleAttribute("data-wide", Boolean(config.wide));
      this._sheet = null;
      this._picked = new Set();
      this._entities = [...new Set([...this._entities, "sun.sun", ...(((config.scene || {}).windows) || []), (config.scene || {}).car, ...Object.values(config.sheets || {}).map((x) => x && x.map && x.map.entity)].filter(Boolean))];
    }

    _initShadow() {
      super._initShadow();
      // Letting go after a hold is never a tap, even when the held element was drawn again or something opened under the finger
      this.shadowRoot.addEventListener("click", (e) => { if (!this._suppressClickEl) return; this._suppressClickEl = null; e.preventDefault(); e.stopPropagation(); }, true);
      const s = document.createElement("style");
      s.textContent = STYLE;
      const sr = this.shadowRoot, box = (this._sheetEl = document.createElement("div"));
      sr.insertBefore(s, this._wrapEl === this._colsEl ? this._pageEl : this._wrapEl);
      sr.appendChild(box);
      box.addEventListener("click", (e) => { if (e.target.dataset.sheet) this._closeSheet(); });
      sr.addEventListener("keydown", (e) => { if (e.key === "Escape" && this._sheet && !e.defaultPrevented) { e.preventDefault(); this._closeSheet(); } });
      box.addEventListener("input", (e) => { this._sliding = true; const b = box.querySelector(".sv b"); if (b) b.textContent = `${e.target.value}%`; });
      // Redraw after a drag: button numbers may have moved meanwhile. Show the chosen level until the light reports it.
      box.addEventListener("change", (e) => { this._sliding = false; this._want = { v: Number(e.target.value), until: Date.now() + 4000 }; this._requestRender(true); this._executeTap({ action: "perform", service: "light.turn_on", data: { entity_id: this._sheet.light, brightness_pct: Number(e.target.value) }, quiet: true }); });
    }

    // Pop-ups: { action: "sheet", sheet: "name" } opens config.sheets.name; { action: "sheet", light: "light.x", name: "Den" } opens a light
    _goTo(t) { return !t ? null : t.startsWith("sheet:") ? { action: "sheet", sheet: t.slice(6) } : t.startsWith("/") ? { action: "navigate", path: t } : /^[a-z_]+\.[a-z0-9_]+$/.test(t) ? { action: "more-info", entity: t } : null; }
    _executeTap(tap) {
      // quiet: the screen already shows the change (a slider), so only a failure says anything
      if (tap && tap.quiet) { Promise.resolve().then(() => this._hass.callService(...tap.service.split("."), tap.data)).catch((e) => this._toast(`Failed: ${(e && e.message) || e || "Unknown error"}`)); return; }
      if (tap && tap.action === "navigate" && String(tap.path).startsWith("sheet:")) tap = this._goTo(tap.path);
      if (tap && tap.action === "sheet") {
        this._sheet = tap.light ? { light: tap.light, name: tap.name } : tap.pkg ? { pkg: tap.pkg, list: tap.list, title: "Package" } : tap.sheet === "" ? { title: "Needs You", need: true } : (this._config.sheets || {})[tap.sheet] || null;
        this._sliding = false;
        this._picked.clear();
        this._want = null;
        this._drawn = false;
        return void this._requestRender(true);
      }
      if (tap && tap.action === "dial") return void this._turn(tap);
      if (this._sheet && tap && (tap.action === "navigate" || tap.action === "more-info")) this._closeSheet();
      if (tap && tap.action === "perform" && /^[^.]+\../.test(tap.service || "")) return void this._send(tap);
      super._executeTap(tap);
    }
    // A script answers only when it is finished, which can take many seconds. So the button in a pop-up turns on at once and stays on until then
    // (tap.wait: what the line says meanwhile), then shows a check. Anywhere else a slow one says so.
    _send(tap) {
      const box = Boolean(this._sheet), me = (this._going = { key: this._tapKey(tap), wait: tap.wait || "Sending…", done: false }), redraw = () => { if (this._sheet) this._requestRender(true); };
      const over = () => { clearTimeout(slow); if (this._going === me) { this._going = null; redraw(); } };
      const slow = setTimeout(() => { if (!box) this._toast(me.wait); }, 600);
      window.dispatchEvent(new CustomEvent("haptic", { detail: "light" }));
      redraw();
      const at = tap.service.indexOf(".");
      Promise.resolve().then(() => { if (!this._hass || typeof this._hass.callService !== "function") throw new Error("Service Unavailable"); return this._hass.callService(tap.service.slice(0, at), tap.service.slice(at + 1), tap.data || {}, tap.target); })
        .then(() => { clearTimeout(slow); me.done = true; if (this._going === me) redraw(); this._toast(tap.toast || "Sent"); setTimeout(over, 2500); })
        .catch((e) => { over(); this._toast(`Failed: ${(e && e.message) || e || "Unknown error"}`); });
    }
    _tapKey(tap) { return tap && tap.action === "perform" ? JSON.stringify([tap.service, tap.data || 0, tap.target || 0]) : ""; }
    _closeSheet() { this._sheet = null; this._sliding = false; this._sheetEl.innerHTML = ""; this._behind(false); }
    // plan: a floor plan drawn from the config (this file is public, so no home's layout belongs in it). Taps pick rooms; the button under it sends them.
    // { view, rooms: [{ name, clean, note (why it can't be picked), text: [lines], at, points }], gaps, fixtures, outline, words, dock, here_t, home_t, go_t, service, all: { name, tap } }
    _planBody(p) { return this._planParts(p).join(""); }
    // [the plan, the button that sends]
    _planParts(p) {
      const low = (x) => String(x || "").toLowerCase().trim(), pts = (l) => l.map((q) => q.join(",")).join(" "), can = this._truthy(p.go_t), rooms = p.rooms || [];
      if (!can) this._picked.clear();
      const on = (r) => this._picked.has(r.clean), redraw = () => this._requestRender(true);
      // Why a room can't be picked shows in the line above the plan: one at a time, and never over the button
      const note = (t) => { clearTimeout(this._planNoteT); this._planNote = t; if (t) this._planNoteT = setTimeout(() => { this._planNote = ""; redraw(); }, 4000); redraw(); };
      const word = (t, at, cls) => t.map((l, i) => `<text class="${cls}" x="${at[0]}" y="${at[1] + 18 + (i - (t.length - 1) / 2) * 58}">${esc(l)}</text>`).join("");
      const pick = (r) => () => { if (!r.clean) return note(`${r.name}: ${r.note || "Not Mapped Yet"}`); if (!can) return note("Pause It First"); if (this._planNote) note(""); if (on(r)) this._picked.delete(r.clean); else this._picked.add(r.clean); redraw(); };
      const here = p.here_t && low(this._tv(p.here_t)), inRoom = here && rooms.find((r) => low(r.clean) === here), bot = p.home_t && this._truthy(p.home_t) ? p.dock : inRoom ? inRoom.dot || [inRoom.at[0], inRoom.at[1] + 75] : null;
      let svg = `<svg class="pl" viewBox="${p.view.join(" ")}" role="group" aria-label="Floor Plan">${rooms.map((r) => `<polygon class="rp${on(r) ? " on" : ""}" points="${pts(r.points)}" aria-label="${esc(r.name)}" aria-pressed="${on(r)}"${this._regAction(null, null, pick(r))}/>`).join("")}` +
        `${(p.gaps || []).map(([a, b]) => `<path class="gap" d="M${a.join(" ")}L${b.join(" ")}"/>`).join("")}${(p.fixtures || []).map((f) => `<polygon class="fx" points="${pts(f)}"/>`).join("")}${p.outline ? `<polygon class="out" points="${pts(p.outline)}"/>` : ""}` +
        `${rooms.map((r) => word(r.text || [r.name], r.at, on(r) ? "on" : r.clean ? "" : "no")).join("")}${(p.words || []).map((x) => word(x.text, x.at, "no")).join("")}${bot ? `<circle class="bot" cx="${bot[0]}" cy="${bot[1]}" r="24"/>` : ""}</svg>`;
      // On the picture of the house: rooms carry their own shape there (map: { points, at, text, dot }), so the drawn plan stays as the spare
      if (p.on_map && this._mapOk()) {
        const q = rooms.filter((r) => r.map), b2 = this._botAt(p);
        svg = this._mapBody(q.map((r) => `<polygon class="rp${on(r) ? " on" : ""}" points="${pts(r.map.points)}" aria-label="${esc(r.name)}" aria-pressed="${on(r)}"${this._regAction(null, null, pick(r))}/>`).join("") + q.filter((r) => on(r) || this._labels()).map((r) => this._mapWord(r.map.text || [r.name], r.map.at, on(r))).join("") + (b2 ? this._bot(b2) : ""));
      }
      if (!can) return [svg, ""];
      // Right after a send the button rests, so a double tap can't start the whole house
      if (this._planRest) return [svg, `<div class="so">Sent</div>`];
      const names = rooms.filter(on).map((r) => r.clean), tap = names.length ? { action: "perform", service: p.service, data: { room: names.join(", ") }, toast: `${names.length > 2 ? `${names.length} Rooms` : names.join(" + ")} Sent` } : p.all.tap;
      const send = () => { if (tap.confirm) return void this._runTap(tap); this._picked.clear(); this._planRest = setTimeout(() => { this._planRest = null; redraw(); }, 5000); this._executeTap(tap); redraw(); };
      return [svg, `<div class="so on"${this._regAction(null, null, send)}>${esc(names.length ? `Clean ${names.length > 2 ? `${names.length} Rooms` : names.join(" + ")}` : p.all.name)}</div>`];
    }
    _mapOk() { return false; }
    // Where the vacuum is on the picture of the house
    _botAt(p) {
      if (p.home_t && this._truthy(p.home_t)) return p.map_dock;
      const here = p.here_t && String(this._tv(p.here_t) || "").toLowerCase().trim(), r = here && (p.rooms || []).find((x) => String(x.clean || "").toLowerCase().trim() === here), i = r && r.map;
      return i ? i.dot || [i.at[0], i.at[1] + 42] : null;
    }
    // map.labels false: a name only where it says something (a chosen room, a lamp that is offline)
    _labels() { return ((this._config.wall || {}).map || {}).labels !== false; }
    // Up and down for a thermostat: the number moves at once, and only where it stops is sent
    _dialNow(d) {
      const st = this._st(d.entity), v = st && st.attributes && st.attributes.temperature, t = this._turned;
      if (!st || typeof v !== "number" || !Number.isFinite(v)) return null;
      if (t && t.sent && Math.round(v) === t.v) this._turned = null;
      const lim = (d.limits || {})[st.state] || [50, 90];
      return { v: this._turned ? this._turned.v : Math.round(v), lim, wait: Boolean(this._turned) };
    }
    _turn(tap) {
      const d = tap.dial, now = this._dialNow(d);
      if (!now) return;
      const v = Math.max(now.lim[0], Math.min(now.lim[1], now.v + tap.by));
      if (v === now.v && !now.wait) return;
      if (this._turned) clearTimeout(this._turned.timer);
      const t = (this._turned = { v, sent: false }), stop = (why) => { if (this._turned !== t) return; this._turned = null; this._toast(why); this._renderSheet(); };
      t.timer = setTimeout(() => {
        t.sent = true;
        t.timer = setTimeout(() => { this._dialNow(d); stop("The Thermostat Didn't Answer"); this._renderSheet(); }, 30000);
        const [domain, name] = d.service.split(".");
        Promise.resolve().then(() => this._hass.callService(domain, name, { temperature: t.v })).then(() => this._renderSheet()).catch(() => { clearTimeout(t.timer); stop("Couldn't Change The Temperature"); });
      }, 900);
      this._renderSheet();
    }
    // What an alert line opens: the first hero.taps entry whose word is in it
    _needTap(text) { const x = (((this._config.hero || {}).taps) || []).find((y) => String(text).includes(y.match)); return x ? x.tap : null; }
    // One package: what is known, where to track it, and a way to check it off
    _pkgBody(c, btn, lines) {
      const it = (this._pkgItems[c.list] || []).find((x) => x && x.uid === c.pkg);
      if (!it) return `<div class="sl">This package is no longer on the list.</div>`;
      const d = String(it.description || ""), f = (k) => { const m = new RegExp(`^${k}: *(.+)$`, "mi").exec(d); return m ? m[1].trim() : ""; };
      const done = it.status === "completed", clean = (s) => String(s || "").replace(/[|\r\n]/g, " ").trim(), due = dayOf(it.due), no = f("Tracking").replace(/\s/g, ""), order = f("Order"), who = `${f("Carrier")} ${f("Shipper")}`.toLowerCase();
      const site = no && (/^1z/i.test(no) || who.includes("ups")) ? ["https://www.ups.com/track?tracknum=", no] : no && (who.includes("usps") || /^9\d{19,21}$/.test(no)) ? ["https://tools.usps.com/go/TrackConfirmAction?tLabels=", no] : no && who.includes("fedex") ? ["https://www.fedex.com/fedextrack/?trknbr=", no] : no && who.includes("dhl") ? ["https://www.dhl.com/us-en/home/tracking/tracking-express.html?submit=1&tracking-id=", no] : /^\d{3}-\d{7}-\d{7}$/.test(order) ? ["https://www.amazon.com/gp/your-account/order-details?orderID=", order] : null;
      const facts = [["Status", done ? f("Status") || "Received" : f("Status")], ["Expected", due ? due.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) : ""], ["From", f("Seller")], ["Carrier", f("Carrier")], ["Items", f("Items")], ["Tracking", no], ["Order", order], ["Bring Inside", /^live: *yes/im.test(d) ? "Live Animal" : ""]];
      // the first line and the Status line both say where it is
      const mark = (word, status, toast) => ({ action: "perform", service: "todo.update_item", data: { entity_id: c.list, item: it.uid, status, description: d.replace(/^[^\n]*/, (l) => [word, ...l.split(" · ").slice(1)].join(" · ")).replace(/^Status: .*$/m, `Status: ${word}`) }, toast });
      return `<div class="sl" style="color:var(--text)">${esc(it.summary)}</div><div class="sr">${lines(facts.filter((x) => x[1]).map((x) => `${x[0]}||${clean(x[1])}`).join("\n"))}</div><div class="sg" style="--n:2">` +
        (done ? btn({ name: "Put It Back", tap: mark("Ordered", "needs_action", "Back On The List") }) : btn({ name: "Got It", icon: "mdi:check", tap: mark("Delivered", "completed", "Marked Received") }, "on") + btn({ name: "Not Coming", tap: { ...mark("Cancelled", "completed", "Taken Off The List"), confirm: "Take this package off the list?" } })) + `</div>` +
        (site ? `<a class="so" target="_blank" rel="noopener noreferrer" href="${esc(site[0] + encodeURIComponent(site[1]))}">${no ? "Track It" : "Open The Order"}</a>` : "");
    }
    // Nothing behind an open pop-up can be reached with the keyboard
    _behind(off) { for (const el of [this._stageEl, this._pageEl || this._wrapEl]) if (el) el.inert = off; }

    // An embedded card may build itself late, so this also runs with every update
    _syncEmbeddedHass(hass) {
      super._syncEmbeddedHass(hass);
      if (this.dataset.look) for (const h of this._sectionHosts || []) if (h) skin(h.cardEl);
    }
    _mountEmbedCard(host, ...rest) {
      super._mountEmbedCard(host, ...rest);
      if (this.dataset.look) skin(host.cardEl);
    }

    _renderSheet() {
      const c = this._sheet, el = this._sheetEl;
      if (!c || !el || this._sliding) return;
      const go = this._going, sent = (i) => Boolean(go && i.tap && go.key === this._tapKey(i.tap));
      const btn = (i, cls = "") => `<div class="so ${cls}${i.on_t && this._truthy(i.on_t) ? " on" : ""}${sent(i) ? (go.done ? " sent" : " going") : ""}"${sent(i) && !go.done ? ' aria-busy="true"' : ""}${i.aria ? ` aria-label="${esc(i.aria)}"` : ""}${this._regAction(i.tap)}>${i.icon ? `<ha-icon icon="${esc(i.icon)}"></ha-icon>` : ""}<span>${esc(i.name)}</span></div>`;
      const step = (tap, sign, aria) => (tap && !(c.step_t && !this._truthy(c.step_t)) ? btn({ name: sign, aria, tap }) : "");
      let body = "";
      // "Name|Small text|Right side|Where a tap goes|bad, warn or good", one per line
      const lines = (l) => l.split(/\r?\n/).map((x) => x.split("|").map((y) => y.trim())).filter((x) => x[0]).map(([a, b, tag, go, tone]) => `<div${this._regAction(this._goTo(go))}><span>${esc(a)}</span>${b ? `<small>${esc(b)}</small>` : ""}${tag ? `<em class="${/^(bad|warn|good)$/.test(tone) ? tone : ""}">${esc(tag)}</em>` : ""}</div>`).join("");
      if (c.days) body = `${this._hours()}<div class="sr">${lines([c.lines_t && this._tv(c.lines_t), this._air(), this._days()].filter(Boolean).join("\n")) || "<div>No Forecast Right Now</div>"}</div>`;
      else if (c.rows) body = `<div class="sr">${lines(c.rows())}</div>`;
      else if (c.notes) body = `<div class="sr">${(this._told || []).map((n) => `<div${n.run || n.tap ? this._regAction(null, null, () => { this._closeSheet(); if (n.run) n.run(); else this._executeTap(n.tap); }) : ""}><span>${esc(n.text)}</span>${n.more ? `<small>${esc(n.more)}</small>` : ""}</div>`).join("") || "<div>Nothing Right Now</div>"}</div>`;
      else if (c.need) body = `<div class="sr">${this._needs().map((a) => `<div${this._regAction(this._needTap(a))}><span>${esc(a)}</span></div>`).join("") || "<div>Nothing Needs You</div>"}</div>`;
      else if (c.pkg) body = this._pkgBody(c, btn, lines);
      else if (c.light) {
        const st = this._st(c.light), a = (st && st.attributes) || {}, on = Boolean(st && st.state === "on"), modes = a.supported_color_modes || [], send = (data, toast) => ({ action: "perform", service: "light.turn_on", data: { entity_id: c.light, ...data }, toast });
        if (!st || st.state === "unavailable") body = `<div class="sl">Offline. Check The Wall Switch.</div>`;
        else {
          const want = this._want && Date.now() < this._want.until ? this._want.v : 0, pct = want ? want : on ? Math.max(1, Math.round((Number(a.brightness || 255) / 255) * 100)) : 0, dim = modes.some((m) => m !== "onoff");
          const whites = modes.includes("color_temp") ? [["Warm", 2700], ["Neutral", 4000], ["Cool", 6000]].map(([name, k]) => btn({ name, tap: send({ color_temp_kelvin: k }, `${name} Sent`) })).join("") : "";
          body = `<div class="sv"><b class="num">${on || want ? (dim ? `${pct}%` : "On") : "Off"}</b></div>${dim ? `<input type="range" min="1" max="100" value="${pct || 1}" aria-label="Brightness">` : ""}${whites ? `<div class="sg">${whites}</div>` : ""}` +
            btn({ name: on ? "Turn Off" : "Turn On", tap: { action: "perform", service: `${c.light.startsWith("light.") ? "light" : "homeassistant"}.turn_${on ? "off" : "on"}`, data: { entity_id: c.light }, toast: on ? "Off Sent" : "On Sent" } }) + (modes.some((m) => /^(hs|xy|rgb|rgbw|rgbww)$/.test(m)) ? btn({ name: "More Colors", tap: { action: "more-info", entity: c.light } }, "lk") : "");
        }
      } else {
        const items = (c.items || []).filter((i) => this._isShown(i)), chips = (c.chips || []).map((x) => this._renderChip(x)).filter(Boolean);
        const now = c.dial ? this._dialNow(c.dial) : null, by = (n) => (c.dial ? now && { action: "dial", by: n, dial: c.dial } : n < 0 ? c.minus : c.plus);
        // map: { entity: "image.x", zoom: 1.2 } shows a picture; its time is in the address so a new one loads
        const m = c.map && this._st(c.map.entity), pic = m && m.state !== "unavailable" && m.attributes && m.attributes.entity_picture;
        const map = pic ? `<div class="sm"><img src="${esc(`${pic}${pic.includes("?") ? "&" : "?"}at=${encodeURIComponent(m.state)}`)}" alt="${esc(c.map.name || c.title || "")}" style="transform:scale(${Number(c.map.zoom) || 1})"></div>` : "";
        body = `${c.big_t ? `<div class="sv">${step(by(-1), "−", "Down")}<b class="num">${esc(now && now.wait ? `${now.v}°` : this._tv(c.big_t))}</b>${step(by(1), "+", "Up")}</div>` : ""}${c.line_t || (c.plan && this._planNote) ? `<div class="sl" role="status">${esc(now && now.wait ? "Setting…" : go && !go.done && items.some(sent) ? go.wait : (c.plan && this._planNote) || this._tv(c.line_t))}</div>` : ""}${map}${c.plan ? this._planBody(c.plan) : ""}${c.lines_t ? `<div class="sr">${lines(this._tv(c.lines_t)) || `<div>${esc(c.empty || "Nothing Here")}</div>`}</div>` : ""}${items.length ? `<div class="sg" style="--n:${Math.min(3, items.length === 4 ? 2 : items.length)}">${items.map((i) => btn(i)).join("")}</div>` : ""}${chips.length ? `<div class="meta" style="justify-content:center">${chips.join("")}</div>` : ""}${c.link ? btn({ name: c.link.name, tap: { action: "navigate", path: c.link.path } }, "lk") : ""}`;
      }
      const title = c.light ? c.name : c.title, had = el.contains(this.shadowRoot.activeElement) ? [...el.querySelectorAll("button,.so,.rp,input")].indexOf(this.shadowRoot.activeElement) : -1;
      // Nothing changed: leave the buttons alone, or a tap that is under way gets lost
      if (this._drawn && this._bodyWas === body) return;
      this._bodyWas = body;
      if (this._drawn) { el.querySelector(".sbody").innerHTML = body; } else {
        el.innerHTML = `<div class="sheet-bg" data-sheet="close"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><div class="sh"><h2>${esc(title)}</h2><button type="button" class="sx" data-sheet="close" aria-label="Close">✕</button></div><div class="sbody" style="display:grid;gap:18px">${body}</div></div></div>`;
        this._drawn = true;
        this._behind(true);
        el.querySelector(".sheet").focus({ preventScroll: true });
      }
      const back = had > 0 ? el.querySelectorAll("button,.so,.rp,input")[had] : null;
      if (back) back.focus({ preventScroll: true });
    }

    _buildStructure() {
      if (this._pageEl && this._wrapEl === this._colsEl) { this._wrapEl = this._pageEl; this._colsEl.remove(); }
      super._buildStructure();
      if (!this._wrapEl || !this._config) return;
      if (this._stageEl) this._stageEl.remove();
      this._stageEl = null;
      this._skyKey = "";
      if (!this._titleOn) { this._titleOn = true; this.shadowRoot.addEventListener("scene-title", (e) => { e.stopPropagation(); if (this._sky !== e.detail) { this._sky = e.detail; this._renderHero(); } }); }
      if (this._config.scene && this._heroEl) {
        this._stageEl = document.createElement("div");
        this._stageEl.className = this._config.scene.short ? "stage short" : "stage";
        this._stageEl.appendChild(this._heroEl);
        this.shadowRoot.insertBefore(this._stageEl, this._wrapEl);
      }
      this._wrapEl.classList.toggle("under", Boolean(this._stageEl));
      this._config.sections.forEach((sec, i) => {
        const el = sec && this._sectionHosts[i] && this._sectionHosts[i].el;
        if (el && sec.xray) el.classList.add("xray");
        if (el && sec.rowspan) { el.classList.add("tall"); el.style.setProperty("--rows", Number(sec.rowspan) || 1); }
      });
      if (this.dataset.look) {
        // the sections get their own box (two even columns when wide); the card adds and hides them in there
        const cols = this._colsEl = document.createElement("div");
        cols.className = "cols";
        cols.append(...this._wrapEl.children);
        this._pageEl = this._wrapEl;
        this._pageEl.appendChild(cols);
      }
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
      if (this.dataset.look) this._wrapEl = this._colsEl;
    }

    _st(id) { return (this._hass && this._hass.states && this._hass.states[id]) || null; }

    _render() {
      this.dataset.t = this._config.time || timeOfDay(this._st("sun.sun"), new Date(Date.now()));
      super._render();
      this._renderSheet();
      const sc = this._config && this._config.scene;
      if (!sc || !this._stageEl || this.dataset.look) return;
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

    // Everything that needs a person: the alert lines, then rows of the Now section marked `need` (or `need_t`)
    _needs() {
      const now = ((this._config && this._config.sections) || []).find((x) => x && x.now), rows = ((now && now.rows) || []).filter((r) => (r.need || (r.need_t && this._truthy(r.need_t))) && this._isShown(r));
      return this._attention().concat(rows.map((r) => (r.text_t ? this._tv(r.text_t) : r.text)));
    }

    _renderHero() {
      if (!this._heroEl || !this._config.scene) return super._renderHero();
      const h = this._config.hero, items = this._needs(), now = new Date(Date.now());
      const wx = this._st(h.weather), temp = wx && wx.attributes ? Number(wx.attributes.temperature) : NaN;
      const word = wx ? String(wx.state).replace("clear-night", "clear").replace("partlycloudy", "partly cloudy").replace("lightning-rainy", "thunderstorms").replace("-variant", "").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "";
      const people = (h.people || []).filter((p) => this._isShown(p)).map((p) => {
        const tap = p.tap ? { ...p.tap, entity: p.tap.entity || p.entity } : null;
        return `<span class="chip"${this._regAction(tap)}><span class="dot" style="--c:${(this._st(p.entity) || {}).state === "home" ? "var(--good)" : "var(--muted)"}"></span><b>${esc(p.name)}</b> ${esc(this._tv(p.text_t))}</span>`;
      });
      const chips = (h.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
      const [big, small] = this._config.scene.short ? String((h.title_t && this._tv(h.title_t)) || this._sky || "|").split("|") : [];
      const title = big !== undefined ? big : !items.length ? "All Good" : items.length === 1 ? items[0] : `${items.length} Things Need You`;
      if (this.dataset.look) {
        this._heroEl.innerHTML = `<div class="top"><span${this._regAction(h.date_tap)}>${esc(now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }))}</span>${wx ? `<span class="num"${this._regAction({ action: "more-info", entity: h.weather })}>${Number.isFinite(temp) ? Math.round(temp) + "° " : ""}${esc(word)}</span>` : ""}</div><h1${this._regAction(this._needTap(title) || h.tap || (items.length > 1 ? { action: "sheet", sheet: "" } : null))}>${esc(title)}${small ? `<br>${esc(small)}` : ""}</h1>${people.length || chips.length ? `<div class="meta">${people.concat(chips).join("")}</div>` : ""}`;
        return;
      }
      this._heroEl.innerHTML = `<div class="htop"><div><div class="day">${esc(now.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }))}</div><h1>${esc(title)}</h1>${small ? `<div class="day" style="margin-top:8px">${esc(small)}</div>` : ""}</div>` +
        (wx ? `<div class="wx num"${this._regAction({ action: "more-info", entity: h.weather })}><b>${Number.isFinite(temp) ? Math.round(temp) + "°" : ""}</b><span>${esc(word)}</span></div>` : "") + `</div><div class="meta">${people.concat(chips).join("")}</div>`;
    }

    _renderRows(sec) {
      if (sec.timeline) return this._timeline(sec);
      // feed_t: a list that comes from the data, one line each: "Label|Text|Small text|Right side|Where a tap goes|bad, warn or good"
      if (sec.feed_t) {
        const rows = this._tv(sec.feed_t).split(/\r?\n/).map((x) => x.split("|").map((y) => y.trim())).filter((x) => x[0]).map(([a, b, sub, tag, go, tone]) => `<div class="li${sec.wide_labels ? " wide" : ""}"${this._regAction(this._goTo(go))}><span class="when">${esc(a)}</span><span class="what${/^(bad|warn|good)$/.test(tone) ? ` ${tone}` : ""}">${esc(b)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ""}</div>`).join("");
        return this._sectionHeader(sec) + (rows || `<div class="li muted"><span class="what">${esc(sec.empty || "Nothing Yet")}</span></div>`);
      }
      if (sec.line) {
        const chips = (sec.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
        return `<div class="ln"${this._regAction(sec.tap, sec.hold)}><div><h2>${esc(sec.title)}</h2>${sec.sub_t ? `<small>${esc(this._tv(sec.sub_t))}</small>` : ""}</div><b class="num">${esc(this._tv(sec.big_t))}</b></div>${chips.length ? `<div class="meta">${chips.join("")}</div>` : ""}`;
      }
      if (!sec.now) return super._renderRows(sec);
      const row = (big, title, sub, act) => `<div class="nw"${act}>${big}<div>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;
      const att = this._attention(), needs = this._needs(), out = [];
      if (needs.length > 1) for (const a of att) if (!sec.skip || !a.includes(sec.skip)) out.push(row(`<b><ha-icon icon="mdi:alert-circle-outline"></ha-icon></b>`, a, "", this._regAction(this._needTap(a))));
      for (const r of sec.rows || []) {
        if (!this._isShown(r)) continue;
        const says = r.text_t ? this._tv(r.text_t) : r.text;
        if (needs.length === 1 && (needs[0] === says || (sec.skip && says === sec.skip && needs[0].includes(sec.skip)))) continue; // the headline says it
        if (r.lines_t) {
          for (const l of this._tv(r.lines_t).split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) {
            const [big, title, sub, path, calm] = l.split("|").map((x) => x.trim());
            out.push(row(`<b${calm ? ` class="${/^(warn|bad)$/.test(calm) ? calm : "calm"}"` : ""}>${esc(big)}</b>`, title, sub, this._regAction(this._goTo(path))));
          }
        } else {
          out.push(row(`<b>${esc(r.big_t ? this._tv(r.big_t) : r.big)}</b>`, r.text_t ? this._tv(r.text_t) : r.text, r.sub_t ? this._tv(r.sub_t) : r.sub, this._regAction(r.tap)));
        }
      }
      const max = sec.max || 5, all = this._nowOpen || out.length <= max + 1;
      const more = out.length > max + 1 ? `<div class="morebtn"${this._regAction(null, null, () => { this._nowOpen = !this._nowOpen; this._requestRender(true); })}>${all ? "Show Less" : `+${out.length - max} More`}</div>` : "";
      const title = sec.title || { morning: "This Morning", day: "Right Now", evening: "This Evening", night: "Tonight" }[this.dataset.t];
      return `<h2>${esc(title)}${sec.more ? `<span class="more">${esc(sec.more)}</span>` : ""}</h2>${out.length ? `<div>${(all ? out : out.slice(0, max)).join("")}${more}</div>` : `<div class="quiet">Nothing Needs Doing</div>`}`;
    }

    // "+N More" opens where it is instead of leaving the page
    _moreBtn(text, fn) { return `<div class="morebtn"${this._regAction(null, null, () => { fn(); this._requestRender(true); })}>${esc(text)}</div>`; }
    _renderAnimals(sec) {
      if (!this.dataset.look) return super._renderAnimals(sec);
      const n = (sec.problems_t ? this._tv(sec.problems_t) : "").split(/\r?\n/).filter((l) => l.trim()).length, max = sec.max, long = max >= 0 && n > max;
      // The Now section already names who is off target: only the next feeding is left to say here
      const now = this._config.sections.find((x) => x && x.now), needs = this._needs();
      if (now && now.skip && sec.tag_t && needs.length > 1 && needs.some((x) => x.includes(now.skip))) sec = { ...sec, ok_t: undefined, summary_t: sec.tag_t, summary_tap: sec.tag_tap, tag_t: undefined };
      let html = super._renderAnimals(long ? { ...sec, max: this._petsOpen ? n : max } : sec).replace(/<div class="sub"[^>]*>\+\d+ More ›<\/div>/, "");
      html = html.replace('<div class="li">', () => `<div class="li"${this._regAction(sec.summary_tap)}>`).replace('<span class="tag">', () => `<span class="tag"${this._regAction(sec.tag_tap)}>`);
      if (!long) return html;
      const btn = this._moreBtn(this._petsOpen ? "Show Less" : `+${n - max} More`, () => { this._petsOpen = !this._petsOpen; }), at = html.indexOf('<div class="pets">');
      return at < 0 ? html + btn : html.slice(0, at) + btn + html.slice(at);
    }
    // Every package opens its own pop-up; the header still opens the full list for renaming and linking
    _renderPackages(sec, idx, host) {
      const n = new Date(Date.now()), today = new Date(n.getFullYear(), n.getMonth(), n.getDate()), max = sec.max >= 0 ? sec.max : 99;
      const flip = () => { const open = (this._pkgExpanded[idx] = !this._pkgExpanded[idx]); if (host && host.expandEl) host.expandEl.hidden = !open; if (host && host.pkgCard && this._hass) host.pkgCard.hass = this._hass; };
      const all = (this._pkgItems[sec.entity] || []).filter((i) => i && i.status === "needs_action").map((i, k) => ({ i, k, due: dayOf(i.due), live: /^live: *yes/im.test(i.description || ""), by: (/^carrier: *(.+)$/im.exec(i.description || "") || [])[1] || "" })).sort((a, b) => a.live - b.live || (a.due || 9e15) - (b.due || 9e15) || a.k - b.k);
      const row = ({ i, due, live, by }) => {
        const g = due ? gap(today, due) : null, day = g === null ? "" : g < 0 ? "Late" : g === 0 ? "Today" : g === 1 ? "Tomorrow" : g < 7 ? due.toLocaleDateString("en-US", { weekday: live ? "short" : "long" }) : md(due);
        const name = String(i.summary || "Package").replace(/\s*\(Amazon\)\s*$/i, "") + (live ? " · Bring In On Arrival" : ""), tag = live ? day : by;
        return `<div class="li"${this._regAction({ action: "sheet", pkg: i.uid, list: sec.entity })}><span class="when" style="color:var(--${live ? "info" : g < 0 && day ? "warn" : "muted"})">${live ? "Live" : esc(day)}</span><span class="what">${esc(name)}</span>${tag ? `<span class="tag">${esc(tag)}</span>` : ""}</div>`;
      };
      // Several with the same name and no date are one line; a tap lists them
      const same = new Map(), key = (x) => (x.live || x.due ? "" : String(x.i.summary || ""));
      for (const x of all) if (key(x)) same.set(key(x), (same.get(key(x)) || 0) + 1);
      const plain = all.filter((x) => !x.live && (!(same.get(key(x)) > 1) || this._pkgSame === key(x) || all.find((y) => key(y) === key(x)) === x)), live = all.filter((x) => x.live), long = plain.length > max;
      return this._sectionHeader(sec, all.length ? `${all.length} On The Way ›` : (this._listState && this._listState(sec.entity)) || "Nothing On The Way", flip) + (this._pkgOpen ? plain : plain.slice(0, max)).map((x) => (same.get(key(x)) > 1 && this._pkgSame !== key(x) ? `<div class="li"${this._regAction(null, null, () => { this._pkgSame = key(x); this._pkgOpen = true; this._requestRender(true); })}><span class="when"></span><span class="what">${esc(x.i.summary)}</span><span class="tag">${same.get(key(x))} ›</span></div>` : row(x))).join("") +
        (long ? this._moreBtn(this._pkgOpen ? "Show Less" : `+${plain.length - max} More`, () => { this._pkgOpen = !this._pkgOpen; }) : "") + live.map(row).join("");
    }
    // Tapping a day tells more about it
    _renderWeather(sec) {
      const days = ((sec.entity && this._forecasts[sec.entity]) || []).slice(0, 5);
      if (!this.dataset.look || !days.length) return super._renderWeather(sec);
      const cells = super._renderWeather(sec).replace(/^[\s\S]*?<div class="days num"[^>]*>/, "").replace(/<\/div>$/, "");
      let i = -1;
      const row = cells.replace(/<div>/g, () => { const n = ++i, on = this._wxDay === n; return `<div${on ? ' class="on"' : ""} aria-expanded="${on}"${this._regAction(null, null, () => { this._wxDay = on ? null : n; this._requestRender(true); })}>`; });
      const d = days[this._wxDay], a = (this._st(sec.entity) || {}).attributes || {}, num = (v) => v !== undefined && v !== null && Number.isFinite(Number(v));
      let more = "";
      if (d) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d.datetime), w = String(d.condition || "").replace("clear-night", "sunny").replace("partlycloudy", "partly cloudy").replace(/-/g, " ").replace(/\b[a-z]/g, (x) => x.toUpperCase());
        const facts = [num(d.precipitation_probability) ? `Rain ${Math.round(d.precipitation_probability)}%` : num(d.precipitation) ? (d.precipitation > 0 ? `Rain ${Number(d.precipitation).toFixed(2)} ${a.precipitation_unit || "in"}` : "No Rain") : "", num(d.wind_speed) ? `Wind ${Math.round(d.wind_speed)} ${a.wind_speed_unit || "mph"}` : "", num(d.humidity) ? `Humidity ${Math.round(d.humidity)}%` : "", num(d.uv_index) ? `UV ${Math.round(d.uv_index)}` : ""].filter(Boolean).join(" · ");
        more = `<div class="wx1"><b>${m ? esc(new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("en-US", { weekday: "long" })) + " · " : ""}${esc(w)}</b>${esc(facts)}</div><div class="morebtn"${this._regAction({ action: "more-info", entity: sec.entity })}>Full Forecast ›</div>`;
      }
      return `${this._sectionHeader(sec)}<div class="days wd num">${row}</div>${more}`;
    }

    // What a light tile shows: on, offline, its level in words and its color
    _lamp(i) {
      const st = i.entity ? this._st(i.entity) : null, gone = Boolean(i.entity && (!st || st.state === "unavailable"));
      const on = i.on_t ? this._truthy(i.on_t) : Boolean(st && st.state === "on"), a = (st && st.attributes) || {}, br = Number(a.brightness);
      const sub = i.state_t ? this._tv(i.state_t) : gone ? "Offline" : !on ? "Off" : br > 0 ? `${Math.max(1, Math.round((br / 255) * 100))}%` : "On";
      const rgb = a.color_mode && !/color_temp|white/.test(a.color_mode) && Array.isArray(a.rgb_color) && a.rgb_color.length >= 3 ? a.rgb_color.slice(0, 3).map((n) => Math.max(0, Math.min(255, Number(n) || 0))) : null;
      return { on, gone, sub, rgb, dark: rgb && rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 < 120 };
    }
    _renderTiles(sec) {
      if (!sec.plan) return super._renderTiles(sec);
      const rooms = (sec.items || []).filter((i) => this._isShown(i)).map((i) => {
        const { on, gone, sub, rgb, dark } = this._lamp(i);
        const quiet = !gone && /^(Off|On|100%)$/.test(sub); // the color already says it: the Ember look hides these words from sight only
        const style = `grid-column:span ${Number(i.w) || 2};grid-row:span ${Number(i.h) || 1}${on ? `;--c:${rgb ? `rgb(${rgb.join(",")})` : "var(--on)"};--ci:${dark ? "#fff;--on:#0000" : "#3d2700"}` : ""}`;
        const bg = on && dark ? `;background:rgb(${rgb.join(",")})` : "";
        return `<div class="rm${on ? " lit" : ""}${gone ? " gone" : ""}" style="${style}${bg}"${this._regAction(i.tap, i.hold)}>${esc(i.name)}<small${quiet ? ` class="q"` : ""}>${gone ? `<ha-icon icon="mdi:power-plug-off-outline"></ha-icon>` : ""}${esc(sub)}</small></div>`;
      });
      return this._sectionHeader(sec) + `<div class="plan">${rooms.join("")}</div>`;
    }

    // plan_t: "state|start|end|limit" (or "split|start|pause|limit|pause at %|start again|end": stops part way and finishes later) and bands_t: "peak,start,end;cheap,start,end", times in epoch seconds.
    _timeline(sec) {
      const [state, a, b, limit, stop, a2, b2] = this._tv(sec.plan_t).split("|").map((x) => x.trim());
      const t0 = Date.now() - 3600000, span = (sec.hours || 16) * 3600000, t1 = t0 + span;
      const pos = (ms) => Math.max(0, Math.min(100, ((ms - t0) / span) * 100));
      const bar = (cls, s, e, text) => { const l = pos(s), w = pos(e) - l; return w > 1.5 ? `<i class="${cls}" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%">${w > 22 ? esc(text) : ""}</i>` : ""; };
      const bands = this._tv(sec.bands_t).split(";").map((x) => x.split(",")).filter((x) => x.length === 3).map(([k, s, e]) => bar(k === "peak" ? "peak" : "cheap", s * 1000, e * 1000, k === "peak" ? "Peak Price" : "Cheapest")).join("");
      const s = Number(a) * 1000, e = Number(b) * 1000, has = s > 0 && e > s, day = (ms) => (new Date(ms).toDateString() === new Date(Date.now()).toDateString() ? "" : new Date(ms).getHours() < 12 && ms - Date.now() < 86400000 ? "" : " Tomorrow");
      const s2 = Number(a2) * 1000, e2 = Number(b2) * 1000, split = state === "split";
      const title = { split: `Pausing At ${stop}%, Then ${clock(s2)} To ${limit}%`, charging: has ? `Ready About ${clock(e)}` : "Charging Now", waiting: has ? `Charging Starts At ${clock(s)}${day(s)}` : "Waiting To Charge", done: "Charged To The Limit", unplugged: "Power Price", unknown: "Power Price", paused: "Charging Is Paused" }[state] || "Charging";
      const step = span / 4, first = Math.ceil(t0 / 3600000) * 3600000, ticks = [];
      for (let i = 0; i < 4; i++) { const m = first + i * step; ticks.push(`<span style="left:${Math.max(7, pos(m)).toFixed(1)}%">${clock(m)}</span>`); }
      const sub = /^un/.test(state) ? "" : split ? `At ${esc(stop)}% About ${clock(e)} · Ready About ${clock(e2)}` : state === "charging" ? `${esc(limit)}% Limit` : has ? `Ready About ${clock(e)} · ${esc(limit)}% Limit` : limit ? `${esc(limit)}% Limit` : "";
      return `<h2>${esc(title)}</h2><div class="tlw" aria-label="${esc(title)}"${this._regAction(sec.tap)}><div class="tbar">${bands}${has ? bar("chg", Math.max(s, t0), e, `To ${split ? stop : limit}%`) : ""}${split ? bar("chg", s2, e2, `To ${limit}%`) : ""}</div><div class="nowm" style="left:${pos(Date.now()).toFixed(2)}%"></div></div><div class="tk">${ticks.join("")}</div>${sub ? `<div class="rdy">${sub}</div>` : ""}`;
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
      const wheel = (k, x, y) => `<rect x="${x}" y="${y}" width="34" height="82" rx="12" fill="var(--k8,#11141c)"${tone[k] ? ` stroke="${tone[k]}" stroke-width="5"` : ""}/>`;
      const chips = (sec.chips || []).map((c) => this._renderChip(c)).filter(Boolean);
      return `<div class="xh"${this._regAction(sec.pct_tap)}><b class="num">${raw === "" ? "–" : `${Math.round(pct)}%`}</b>${this._tv(sec.line_t).split(" · ").filter(Boolean).map((p) => `<span>${esc(p)}</span>`).join("")}</div><div class="xr"><svg viewBox="0 0 230 520" role="img" aria-label="Battery ${Math.round(pct)}%">` +
        wheel("fl", 4, 80) + wheel("fr", 192, 80) + wheel("rl", 4, 372) + wheel("rr", 192, 372) +
        `<rect x="22" y="8" width="186" height="504" rx="42" fill="var(--k1,#39425a)"/><path d="M36 20Q115-2 194 20L186 34Q115 18 44 34Z" fill="${this._truthy(sec.running_t) ? "#fff7c8" : "var(--k7,#aeb8cf)"}"/><path d="M70 60Q115 48 160 60L166 124Q115 108 64 124Z" fill="var(--k2,#424c67)"/><path d="M44 142Q115 112 186 142L174 186Q115 168 56 186Z" fill="var(--k3,#141a2b)"/><path d="M56 196H174V300H56Z" fill="var(--k4,#4b5674)"/><path d="M34 324H196V494Q115 502 34 494Z" fill="var(--k5,#232a3f)"/><path d="M12 146h14v16H12ZM204 146h14v16h-14Z" fill="var(--k6,#2c3448)"/><path d="M36 494h22v9H36ZM172 494h22v9h-22Z" fill="#ff5b4d"/>` +
        [...Array(10)].map((_, i) => `<rect class="${i === full && chg ? "next" : "cell"}" x="66" y="${420 - i * 25}" width="98" height="20" rx="5" fill="${i < full || (i === full && chg) ? col : "var(--k3,#0b0f1a)"}"${i >= full && !(i === full && chg) ? ` fill-opacity=".55"` : ""}/>`).join("") +
        `</svg>${btns}${tires}</div>${chips.length ? `<div class="meta" style="justify-content:center">${chips.join("")}</div>` : ""}`;
    }
  }
  // A picture of a house that is lit by its real lights. Each layer is what one lamp adds (light values, stored as square roots so dark
  // parts stay smooth); they are added up here with every lamp's own brightness and color. "base" layers are the house with no lights and with many.
  // map: { dir, size: [w, h], layers: [{ file, at: [x, y, w, h], max, lamp | base }], away: [layers for the part that changes], awayAt, away_t, words, labels,
  //   swaps: { at: [x, y, w, h], entities: [ids], sets: { "10": [layers], "10-away": [layers] } } } A small part drawn again for doors: one digit per entity, 1 = open (on). A list of these for several doorways.
  const lin = (c) => c.map((v) => (v / 255) ** 2.2);
  const TONE = new Uint8ClampedArray(6001);
  for (let i = 0; i <= 6000; i++) { const v = (i / 2000) ** 2 * 1.15; TONE[i] = 255 * Math.max(0, Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14))) ** (1 / 2.2) + 0.5; }
  const tone3 = (sum, i, out, o) => { out[o] = TONE[Math.min(6000, Math.sqrt(sum[i]) * 2000) | 0]; out[o + 1] = TONE[Math.min(6000, Math.sqrt(sum[i + 1]) * 2000) | 0]; out[o + 2] = TONE[Math.min(6000, Math.sqrt(sum[i + 2]) * 2000) | 0]; out[o + 3] = 255; };
  const mixMap = (layers, want, box, lit, keep) => {
    const [bx, by, bw, bh] = box, sum = new Float32Array(bw * bh * 3); if (keep) keep.sum = sum;
    for (const l of layers) {
      const t = l.lamp ? want.get(l.lamp) : Array(3).fill(l.base ? lit : 1 - lit);
      if (!t || !(t[0] + t[1] + t[2] > 0)) continue;
      const T = t.map((k) => { const a = new Float32Array(256); for (let i = 0; i < 256; i++) a[i] = (i / 255) ** 2 * l.max * k; return a; }), [R, G, B] = T, d = l.px, [lx, ly, lw, lh] = l.at;
      for (let y = Math.max(ly, by), ye = Math.min(ly + lh, by + bh); y < ye; y++) {
        let i = ((y - ly) * lw + Math.max(0, bx - lx)) * 3, o = ((y - by) * bw + Math.max(0, lx - bx)) * 3;
        for (let n = Math.min(lx + lw, bx + bw) - Math.max(lx, bx); n > 0; n--, i += 3, o += 3) { sum[o] += R[d[i]]; sum[o + 1] += G[d[i + 1]]; sum[o + 2] += B[d[i + 2]]; }
      }
    }
    const out = new Uint8ClampedArray(bw * bh * 4);
    for (let i = 0, o = 0; o < out.length; i += 3, o += 4) tone3(sum, i, out, o);
    return out;
  };
  const CAM_PAINT = `<defs><radialGradient id="camShade"><stop offset=".3" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><radialGradient id="camLens" cx=".6" cy=".4"><stop offset="0" stop-color="#5d8db5"/><stop offset="1" stop-color="#0d1a26"/></radialGradient><radialGradient id="camBeam" gradientUnits="userSpaceOnUse" cx="16" cy="0" r="130"><stop offset="0" stop-color="#ffb27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb27a" stop-opacity="0"/></radialGradient></defs>`;
  // The weather outside the walls. map.sky: { house: [[x, y]...], carport: [[x, y]...], sun: "sun.sun" } in the picture's pixels, north at the top.
  // The ground takes the color of the hour and the sky, the house throws a shadow, and rain, snow, lightning or dust move on a second small canvas.
  // Also map.sky: roofs: [[[x, y]...]...] more covered ground (a porch), windows: [[[x, y]...]...] glass that shows, faces: [{ p: [[x, y]...], az }] walls that show, by the way they look (180 is south), trees: [[x, y, r]...] crowns seen from above, solid: [[[x, y]...]...] what sticks out over the ground while map.away_t is false (a car longer than its carport): no gravel on it.
  const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
  const skyLook = (word, el, az) => {
    const w = String(word || ""), fx = /lightning/.test(w) ? "storm" : /pouring/.test(w) ? "pour" : /rainy|hail/.test(w) && !/snow/.test(w) ? "rain" : /snow/.test(w) ? "snow" : /windy/.test(w) ? "wind" : "";
    const gray = fx && fx !== "wind" ? 1 : /^cloudy|fog|windy-variant/.test(w) ? 0.85 : /partly/.test(w) ? 0.3 : 0, e = Math.round(clamp(el, -7, 15) / 1.5) * 1.5, gold = clamp((e + 6) / 6), day = clamp((e - 1) / 11);
    let g = mix3(mix3([17, 22, 36], [118, 66, 46], gold), [174, 146, 125], day), car = mix3(mix3([1, 1.02, 1.15], [1.24, 1.06, 1], gold), [1.24, 1.2, 1.13], day); // the yard's gravel is a pinkish tan; a carport is shade
    const l = g[0] * 0.3 + g[1] * 0.55 + g[2] * 0.15; g = mix3(g, [l * 0.78, l * 0.8, l * 0.84], gray); car = mix3(car, Array(3).fill((car[0] + car[1] + car[2]) / 3 * 0.86), gray);
    if (gray === 1) { const k = fx === "snow" ? 1.35 : fx === "storm" ? 0.48 : 0.62; g = [Math.max(11, g[0] * k * 0.86), Math.max(15, g[1] * k), Math.max(25, g[2] * k * 1.18)]; car = [0.72, 0.8, 0.95].map((v, j) => Math.max(v, car[j] * k * [1.12, 1.2, 1.36][j])); }
    // Shadows are a third of their real length: whole ones would leave the picture. The sun moves on in small steps, so the picture is drawn again only a few times an hour.
    const E = el > 15 ? Math.round(el / 3) * 3 : e, a = (Math.round(az / 7.5) * 7.5 * Math.PI) / 180, len = clamp(73 / Math.tan((Math.max(E, 6) * Math.PI) / 180), 18, 150), k = clamp((e + 1.5) / 6) * (1 - gray * 0.85);
    return { g: g.map((v) => Math.round(v * 10) / 10), car: car.map((v) => Math.round(v * 100) / 100), sh: Math.round((1 - gray * 0.8) * 64 * clamp((e + 3) / 6)) / 100, off: e > -3 ? [Math.round(-Math.sin(a) * len), Math.round(Math.cos(a) * len * 0.81)] : [0, 8], sun: [Math.round(Math.sin(a) * 100) / 100, Math.round(-Math.cos(a) * 100) / 100, Math.round(k * Math.cos((Math.max(E, 0) * Math.PI) / 180) * 20) / 20], k: Math.round(k * 20) / 20, night: el < -5, fx };
  };
  // The moon over a place: how high, where (0 north, clockwise) and how much of it is lit, good to a degree or two
  const moonAt = (t, lat, lon) => {
    const R = Math.PI / 180, d = t / 864e5 + 2440587.5 - 2451545, L = R * (218.316 + 13.176396 * d), M = R * (134.963 + 13.064993 * d), F = R * (93.272 + 13.22935 * d), l = L + R * 6.289 * Math.sin(M), b = R * 5.128 * Math.sin(F), e = R * 23.4397, ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
    const H = R * (280.16 + 360.9856235 * d) + R * lon - ra, f = R * lat, alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f));
    const m = R * (357.5291 + 0.98560028 * d), s = m + R * (1.9148 * Math.sin(m) + 282.9372), sd = Math.asin(Math.sin(e) * Math.sin(s)), sr = Math.atan2(Math.sin(s) * Math.cos(e), Math.cos(s)), far = Math.acos(clamp(Math.sin(sd) * Math.sin(dec) + Math.cos(sd) * Math.cos(dec) * Math.cos(sr - ra), -1, 1));
    return { alt: alt / R, az: (az / R + 180) % 360, lit: (1 - Math.cos(far)) / 2 };
  };
  // Moonlight on the yard: silver ground and soft shadows, by how full and how high it is. In steps, so the picture is drawn again only now and then
  const moonLook = (sky, moon, word) => {
    const w = String(word || ""), k = Math.round(moon.lit * clamp(Math.sin((moon.alt * Math.PI) / 180) * 2.2) * (/partly/.test(w) ? 0.6 : /clear|sunny/.test(w) ? 1 : 0.1) * 10) / 10; if (!sky.night || moon.alt < 2 || k < 0.1) return sky;
    const h = Math.round(moon.alt / 10) * 10, a = (Math.round(moon.az / 15) * 15 * Math.PI) / 180, n = clamp(73 / Math.tan((Math.max(h, 10) * Math.PI) / 180), 18, 150); return { ...sky, g: sky.g.map((v, j) => Math.round((v + [20, 27, 42][j] * k) * 10) / 10), car: sky.car.map((v) => Math.round(v * (1 + 0.12 * k) * 100) / 100), sh: Math.round(50 * k) / 100, off: [Math.round(-Math.sin(a) * n), Math.round(Math.cos(a) * n * 0.81)], moon: k };
  };
  // Cats on the map. map.cats: { list: [{ coat: "tabby" | "plain" | "patch", colors: [fur, dark, light], eyes, fluff: 0 to 1, size, build: 1 (slim is less), ears: 1, nose, ear, paw, muzzle, chest: colors, out: may go outside }], nodes: { id: [x, y, "out"?] }, links: ["a b"], doors: ["a b"], spots: [{ at: node, xy, do: [...], face: degrees, dry, truck }] }
  // They stroll along the links and nap, wash, stretch, play, roll, knead or look at a tank. fluff goes from a sleek coat to a long groomed one with a neck ruff and a plume of a tail.
  let nowMs = () => Date.now(); // the time on the map: another one while a day is played again
  const TAU = Math.PI * 2, catRnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  // A small hat for a holiday: [color, second color, kind], its tip leans up the picture whichever way she looks
  const catHat = (g, [a, b, kind], [ux, uy], r, ink) => {
    const px = -uy, py = ux, R = r * 0.62, at = (u, v) => [-1.5 + ux * u + px * v, uy * u + py * v], T = kind === "top" ? 9 : 14;
    if (kind === "witch" || kind === "top") { g.fillStyle = ink(a); g.beginPath(); g.ellipse(-1.5, 0, R * 1.65, R * 1.65, 0, 0, TAU); g.fill(); }
    g.fillStyle = ink(a); g.beginPath(); g.moveTo(...at(0, -R)); g.quadraticCurveTo(...at(-R * 0.9, 0), ...at(0, R)); if (kind === "top") { g.lineTo(...at(T, R * 0.9)); g.lineTo(...at(T, -R * 0.9)); } else g.lineTo(...at(T, 0)); g.closePath(); g.fill();
    g.strokeStyle = ink(b); g.lineWidth = kind === "party" ? 1.5 : 2.4; g.beginPath(); for (const u of kind === "party" ? [1, 4.6, 8.2] : [0.8]) { const w = kind === "top" ? R * 0.95 : R * (1 - u / T); g.moveTo(...at(u, -w)); g.quadraticCurveTo(...at(u - w * 0.7, 0), ...at(u, w)); } g.stroke();
    if (kind === "party" || kind === "santa") { g.fillStyle = ink(b); g.beginPath(); g.arc(...at(T, 0), 2.3, 0, TAU); g.fill(); }
  };
  class Cat {
    constructor(look, n) { this.k = { coat: "plain", colors: [[120, 122, 130], [84, 86, 94], [170, 172, 180]], eyes: [205, 190, 90], fluff: 0.3, size: 1, build: 1, ears: 1, nose: [214, 128, 126], ear: [222, 168, 160], ...look }; const R = catRnd(911 + n * 7717); this.tone = Array.from({ length: 400 }, () => R() - 0.5); }
    // p: { x, y, a: where she looks, len, wide, curl, step, walk: 0 to 1, head: turned by, tail: [bend, wave], shut: eyes, belly: on her back, up: off the ground, reach, knead, paw, lick, tuck, hip }
    draw(g, p, lamp, sun) {
      const { k, tone } = this, [fur, dark, light] = k.colors, f = k.fluff, plain = k.coat === "plain", tabby = k.coat === "tabby", patch = k.coat === "patch", S = k.size * (1 + (p.up || 0) * 0.012), L = (40 + f * 3) * (p.len || 1), W = (9.6 + f * 5.2) * k.build * (p.wide || 1), K = p.curl || 0, hip = p.hip || 0;
      // a dark coat still shows in a dark room
      { const l = lamp.reduce((t, v, i) => t + v * fur[i], 0) / 3; if (l < 60) lamp = lamp.map((v) => (v * 60) / Math.max(l, 1)); }
      const ink = (c, o = 1) => `rgba(${c.map((v, i) => Math.round(clamp(v * lamp[i], 0, 255)))},${o})`, blob = (x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
      g.save(); g.lineCap = "round"; g.lineJoin = "round";
      // sun: [x, y, how much of it]: outdoors the shadow falls away from the sun, elsewhere it stays under her
      const [sx, sy, sk] = sun || [0, 0, 0], sm = 1 + (p.up || 0) * 0.06; blob(p.x + (2 + (p.up || 0) * 0.3) * (1 - sk) + sx * sm * sk, p.y + (4 + (p.up || 0) * 0.8) * (1 - sk) + sy * sm * sk, (K > 2 ? 21 + f * 3 : L * 0.62) * S, (K > 2 ? 20 + f * 3 : W * 1.12) * S, `rgba(0,0,0,${0.26 + 0.2 * sk})`, K > 2 ? 0 : p.a);
      g.translate(p.x, p.y - (p.up || 0) * 0.5); g.rotate(p.a); g.scale(S, S);
      // the spine; place(u, v): u from tail to neck, v from side to side
      const N = 24, P = []; let x = 0, y = 0; for (let i = 0; i <= N; i++) { const h = K * (i / N - 0.5); P.push([x, y, h]); x += (Math.cos(h) * L) / N; y += (Math.sin(h) * L) / N; }
      const cx = P.reduce((s, q) => s + q[0], 0) / (N + 1), cy = P.reduce((s, q) => s + q[1], 0) / (N + 1); for (const q of P) { q[0] -= cx; q[1] -= cy; }
      const at = (u) => { const i = clamp(u) * N, a = P[Math.min(N, Math.floor(i))], b = P[Math.min(N, Math.floor(i) + 1)], t = i - Math.floor(i); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]]; };
      const wide = (u) => W * (0.87 + 0.13 * Math.cos(u * Math.PI * 2)) * Math.sqrt(clamp(1.02 - Math.pow(Math.abs(clamp(u) * 2 - 1), 2.8 - hip), 0.04)) * (1 + hip * (1 - u) * 0.4), place = (u, v) => { const [a, b, h] = at(u), w = wide(u) * v; return [a - Math.sin(h) * w, b + Math.cos(h) * w]; };
      // a coat outline: locks that lie one over the other, all toward the tail; pt(u, v) as place, out: how far they stand off
      const coat = (pt, k, n, out) => { g.beginPath(); g.moveTo(...pt(1, k)); for (const w of [1, -1]) for (let i = 0; i < n; i++) { const u0 = w > 0 ? 1 - i / n : i / n, u1 = w > 0 ? 1 - (i + 1) / n : (i + 1) / n, m = (u0 + u1) / 2; if (out < 0.05) g.lineTo(...pt(u1, w * k)); else if (w > 0) { g.quadraticCurveTo(...pt(m, k + out), ...pt(u1 - 0.35 / n, k + out * 0.8)); g.quadraticCurveTo(...pt(u1 + 0.1 / n, k + out * 0.2), ...pt(u1, k)); } else { g.quadraticCurveTo(...pt(u0 - 0.1 / n, -k - out * 0.2), ...pt(u0 - 0.35 / n, -k - out * 0.8)); g.quadraticCurveTo(...pt(m, -k - out), ...pt(u1, -k)); } } g.closePath(); };
      const paw = k.paw || (plain ? mix3(fur, light, 0.25) : light), leg = (x0, y0, x1, y1, w = 5) => { g.strokeStyle = ink(mix3(fur, dark, 0.2)); g.lineWidth = w + f * 1.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * 0.75, y0 + (y1 - y0) * 0.75); g.stroke(); if (tabby && Math.hypot(x1 - x0, y1 - y0) > 6) { const a = Math.atan2(y1 - y0, x1 - x0), d = (w + f) * 0.5; g.strokeStyle = ink(dark, 0.8); g.lineWidth = 1.1; g.beginPath(); for (const z of [0.3, 0.52, 0.72]) { const m = x0 + (x1 - x0) * z, n = y0 + (y1 - y0) * z; g.moveTo(m - Math.sin(a) * d, n + Math.cos(a) * d); g.lineTo(m + Math.sin(a) * d, n - Math.cos(a) * d); } g.stroke(); } blob(x1, y1, 3.6, 2.9, ink(paw), Math.atan2(y1 - y0, x1 - x0)); };
      const edge = mix3(fur, light, plain ? 0.4 : 0.3), back = mix3(fur, dark, plain ? 0.55 : patch ? 0.32 : 0.22);
      // tail: slim, or a plume
      { const [bend, wave] = p.tail || [0, 0], n = 18, T = [], [tx, ty, th] = at(0.03); let a = th + Math.PI, X = tx, Y = ty; for (let i = 0; i <= n; i++) { T.push([X, Y, a]); a += bend / n + (wave * i) / n / n; X += Math.cos(a) * (1.75 + f * 0.25); Y += Math.sin(a) * (1.75 + f * 0.25); }
        const w = (u) => (2.3 - u * 0.5) + f * 6.8 * Math.pow(Math.sin(Math.PI * clamp(0.1 + u * 0.8)), 0.8), round = (u) => Math.sqrt(clamp(1.03 - Math.pow(clamp(u), 6), 0.03)), pt = (u, v) => { const t = clamp(1 - u) * n, i = Math.min(n, Math.floor(t)), j = Math.min(n, i + 1), d = t - i, A = T[i][2], r = w(1 - u) * round(1 - u) * v, over = Math.min(0, u) * -30; return [T[i][0] + (T[j][0] - T[i][0]) * d - Math.sin(A) * r + Math.cos(A) * over, T[i][1] + (T[j][1] - T[i][1]) * d + Math.cos(A) * r + Math.sin(A) * over]; }, base = edge;
        for (const [q, m] of [[1, 0], [0.72, 0.35], [0.42, 0.7]]) { g.fillStyle = ink(mix3(base, back, m)); coat(pt, q, 7, q === 1 ? f * 0.3 : 0); g.fill(); }
        if (tabby || patch) { g.save(); coat(pt, 1, 7, f * 0.3); g.clip(); g.strokeStyle = ink(dark, tabby ? 0.9 : 0.45); g.lineWidth = 2; g.beginPath(); for (const u of [0.88, 0.76, 0.64, 0.52, 0.4]) { g.moveTo(...pt(u, 1.2)); g.quadraticCurveTo(...pt(u + 0.05, 0), ...pt(u, -1.2)); } g.stroke(); g.fillStyle = ink(dark, tabby ? 1 : 0.3); g.beginPath(); g.moveTo(...pt(0.24, 1.6)); g.quadraticCurveTo(...pt(0.3, 0), ...pt(0.24, -1.6)); g.lineTo(...pt(-0.2, -2)); g.lineTo(...pt(-0.2, 2)); g.fill(); g.restore(); }
        if (f > 0.3) { g.lineWidth = 0.5; for (const v of [-0.8, -0.5, -0.2, 0.2, 0.5, 0.8]) { g.strokeStyle = ink(mix3(base, light, Math.abs(v)), 0.5); g.beginPath(); g.moveTo(...pt(0.92, v * 0.7)); for (let u = 0.8; u > 0.02; u -= 0.12) g.lineTo(...pt(u, v)); g.stroke(); } } }
      const s = p.step || 0, q = p.walk || 0;
      if (K < 2 && !p.belly) {
        if (q || p.show) for (const [u, v, ph] of [[0.84, 1, 0], [0.84, -1, Math.PI], [0.16, 1, Math.PI], [0.16, -1, 0]]) { const [a, b] = place(u, v * 0.62); leg(a, b, a + Math.sin(s + ph) * 8 * q + (u > 0.5 ? 3 : -1), b + v * (3.4 + f)); }
        const front = p.reach ? [0.5, 15 * p.reach, 5] : p.knead !== undefined ? [0.6, 7, 6] : hip ? [0.42, 7 + f * 2, 3] : null; if (front) for (const w of [1, -1]) { if (p.paw && w > 0) continue; const [a, b] = place(0.95, w * front[0]); leg(a, b, a + front[1] + (p.knead !== undefined ? Math.sin(p.knead + (w > 0 ? 0 : Math.PI)) * 4 : 0), b + w * front[2]); }
      }
      // body: soft layers from the edge to the back, the markings, then fine hair that follows them
      const rim = p.belly ? mix3(fur, light, plain ? 0.3 : 0.5) : edge, mid = p.belly ? light : back, locks = 9, stand = 0.03 + f * 0.2;
      for (let i = 0; i < 6; i++) { g.fillStyle = ink(mix3(rim, mid, i / 5).map((c) => c * (i ? 1 : 0.9)), i ? 0.75 : 1); coat(place, 1 - i * 0.15, locks, i > 2 ? 0 : stand * (1 - i * 0.3)); g.fill(); }
      if (!p.belly && !plain) {
        g.save(); coat(place, 1, locks, stand); g.clip();
        // thin stripes from the spine down the sides; faint ones on an orange coat
        const bars = 12, deep = tabby ? 0.86 : 0.42; g.strokeStyle = ink(dark, deep * 0.9); g.lineWidth = tabby ? 2.2 : 1.6; g.beginPath(); g.moveTo(...place(0.02, 0)); for (let u = 0.1; u <= 1; u += 0.1) g.lineTo(...place(u, 0)); g.stroke();
        g.fillStyle = ink(dark, deep); for (let i = 0; i < bars; i++) for (const w of [1, -1]) { const u = 0.07 + (i / bars) * 0.95 + tone[i] * 0.022, z = 0.013 + (tone[i + 9] + 0.5) * 0.008, e = 0.82 + tone[i * 2 + (w > 0 ? 30 : 61)] * 0.4; g.beginPath(); g.moveTo(...place(u + z, 0.05 * w)); g.quadraticCurveTo(...place(u + z + 0.02, 0.5 * w), ...place(u - 0.045, e * w)); g.quadraticCurveTo(...place(u - z, 0.5 * w), ...place(u - z, 0.05 * w)); g.fill(); }
        g.restore();
      }
      { const lanes = 7 + Math.round(f * 6), step = 0.15 + f * 0.03; g.lineWidth = 0.55; let n = 0; for (let i = 0; i < lanes; i++) for (let u = 1 - (i % 3) * step * 0.33; u > 0.08; u -= step) { const v = ((i + 0.5) / lanes) * 1.9 - 0.95, t = tone[n++ % 400]; g.strokeStyle = ink(t > 0 ? light : mix3(fur, dark, 0.8), (p.belly ? 0.22 : 0.3) + Math.abs(t) * 0.3); g.beginPath(); g.moveTo(...place(u, v)); g.quadraticCurveTo(...place(u - step * 0.5, v * 1.02), ...place(u - step * 0.95, v * (1.03 + f * 0.07))); g.stroke(); } }
      if (p.belly && k.chest) for (const [m, c] of [[1, mix3(fur, k.chest, 0.6)], [0.7, k.chest]]) { const [a, b, h] = at(0.72); blob(a, b, 6 * m, 3 * m, ink(c), h); }
      if (p.belly) for (const [u, v, d, m] of [[0.82, 0.5, 5, 0], [0.82, -0.5, 5, 1.7], [0.2, 0.55, -5, 3.4], [0.2, -0.55, -5, 5.1]]) { const [a, b] = place(u, v), o = Math.sin(s + m) * 2.5, w = Math.sign(v); leg(a, b, a + d + o, b + w * 4 + o * 0.6, 4.4); blob(a + d + o, b + w * 4 + o * 0.6, 1.2, 1.2, ink(plain && k.nose[0] < 90 ? mix3(k.nose, [225, 150, 150], 0.35) : [225, 150, 150])); }
      // head
      const [hx, hy] = at(1), ha = at(1)[2], H = ha + (p.head || 0) + K * 0.12, r = 9.4 + f * 0.8, reach = 6.5 + f * 1.5 - (p.tuck || 0); g.translate(hx + Math.cos(ha) * reach, hy + Math.sin(ha) * reach); g.rotate(H); if (p.belly) g.scale(1, -1);
      // the ruff: a collar of long locks laid back over the shoulders
      const collar = (R, c, n, l) => { g.fillStyle = c; g.beginPath(); g.moveTo(3, R * 0.8); for (let i = 0; i < n; i++) { const a0 = 1.15 + (i / n) * (TAU - 2.3), a1 = 1.15 + ((i + 1) / n) * (TAU - 2.3), m = (a0 + a1) / 2, X = (a, q) => [Math.cos(a) * R * q - 1, Math.sin(a) * R * q]; g.quadraticCurveTo(...X(a0 + (m - a0) * 0.5, 1 + l * 0.75), X(m, 1 + l)[0] - l * R * 0.35, X(m, 1 + l)[1]); g.quadraticCurveTo(...X(m + (a1 - m) * 0.6, 1 + l * 0.6), ...X(a1, 1)); } g.closePath(); g.fill(); };
      if (f > 0.25) for (const [R, m, n, l] of [[1 + f * 0.46, 0.2, 19, 0.13], [0.99 + f * 0.28, 0.42, 17, 0.12], [0.95 + f * 0.1, 0.6, 15, 0.1]]) collar(r * R, ink(mix3(fur, light, m)), n, f * l);
      if (patch) blob(0.5, 0, r * 1.02, r * 1.13, ink(mix3(light, fur, 0.12)));
      if (p.paw) leg(1, 9, 8 + p.paw * 2, 4.5 - p.paw * 2, 4.2);
      const base = fur, E = k.ears;
      for (const w of [1, -1]) { g.fillStyle = ink(mix3(fur, dark, plain ? 0.35 : 0.5)); g.beginPath(); g.moveTo(3.5 * E, w * r * 0.5); g.quadraticCurveTo(2, w * (r + 5.5 * E), -2, w * (r + 5.6 * E)); g.quadraticCurveTo(-6 * E, w * (r + 1), -6.4 * E, w * r * 0.5); g.fill(); g.fillStyle = ink(k.ear); g.beginPath(); g.moveTo(1.7 * E, w * r * 0.7); g.quadraticCurveTo(0.6, w * (r + 3.4 * E), -1.8, w * (r + 3.7 * E)); g.quadraticCurveTo(-3.8 * E, w * (r + 1), -3.8 * E, w * r * 0.75); g.fill(); }
      const muzzle = k.muzzle || (plain ? mix3(base, light, 0.4) : light);
      if (patch) { blob(0, 0, r, r, ink(light)); blob(-1.7, 0, r * 0.86, r * 0.98, ink(base)); blob(4.5, 0, 3.4, 1.7, ink(base)); } else blob(0, 0, r, r, ink(mix3(base, light, 0.16)));
      blob(-1.4, 0, r * 0.8, r * 0.8, ink(mix3(base, dark, 0.12), 0.8)); if (!plain) blob(-2, 0, r * 0.52, r * 0.48, ink(mix3(base, dark, 0.2), 0.45));
      // the M on the forehead, and lines back over the cheeks
      { g.strokeStyle = ink(dark, tabby ? 0.9 : plain ? 0.38 : 0.5); g.lineWidth = plain ? 1.5 : 1.15; g.beginPath(); for (const v of [-4.4, -1.6, 1.6, 4.4]) { g.moveTo(-8, v * 1.1); g.quadraticCurveTo(-3, v * 1.15, 1.6, v * 0.75); } for (const w of [1, -1]) { g.moveTo(3, w * 7.4); g.quadraticCurveTo(0, w * 8.4, -3.4, w * 7.8); } g.stroke(); }
      blob(r * 0.7, 0, 3.5, 4.4, ink(muzzle)); if (tabby) blob(r * 0.52, 0, 3.6, 1.5, ink(mix3(base, muzzle, 0.18)));
      if (!plain && !p.shut) for (const w of [1, -1]) blob(3.9, w * 4.5, 3, 3.3, ink(mix3(base, light, 0.75), 0.9));
      for (const w of [1, -1]) if (p.shut) { g.strokeStyle = ink([30, 26, 24]); g.lineWidth = 1; g.beginPath(); g.arc(3.2, w * 4.4, 1.9, -1.1, 1.1); g.stroke(); } else { blob(3.9, w * 4.5, 2.2, 2.5, ink([26, 22, 20])); blob(4, w * 4.5, 1.75, 2.05, ink(k.eyes)); blob(4.3, w * 4.5, 1.2, 0.95, "#0b0908"); blob(3.6, w * 4.5 - 0.7, 0.5, 0.5, "rgba(255,255,255,.85)"); }
      g.fillStyle = ink(k.nose); g.beginPath(); g.moveTo(r * 0.99, 0); g.lineTo(r * 0.82, 1.5); g.lineTo(r * 0.82, -1.5); g.fill(); if (p.lick) blob(r + 1.5, 0.6, 2, 1.2, ink([236, 130, 140]));
      g.strokeStyle = ink([240, 238, 232], 0.5); g.lineWidth = 0.4; g.beginPath(); for (const w of [1, -1]) for (const o of [0, 0.35, 0.7]) { g.moveTo(r * 0.75, w * 3); g.quadraticCurveTo(r * 0.75 + 4 - o * 3, w * 7, r * 0.75 + 4.5 - o * 7, w * (11 + o)); } g.stroke();
      if (this.hat && !p.belly) { const t = -(p.a + H) - Math.PI / 2; catHat(g, this.hat, [Math.cos(t), Math.sin(t)], r, ink); }
      g.restore();
    }
  }
  // All layers of the map move on one beat of 66 ms: a tablet then puts the whole stack together once for all of them, not once for each
  const beat = (ms, now = Date.now()) => (ms < 60 || ms > 1400 ? ms : Math.max(20, Math.round((now + ms) / 66) * 66 - now));
  // Draws only what moves, and whatever overlaps it; all: everything once. items, back to front: { k: name, live: moves now, box: [[x, y, w, h]...] the room it needs, draw }
  const redraw = (o, g, all, items) => {
    const old = o.kept || new Map(), go = new Set(), wipe = [], meet = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3], add = (i) => { go.add(i); wipe.push(...(old.get(i.k) || []), ...i.box); };
    for (const [k, b] of old) if (!items.some((i) => i.k === k)) wipe.push(...b);
    for (const i of items) if (all || i.live || !old.has(i.k)) add(i);
    for (let more = true; more; ) { more = false; for (const i of items) if (!go.has(i) && old.get(i.k).some((a) => wipe.some((b) => meet(a, b)))) { add(i); more = true; } }
    for (const b of wipe) g.clearRect(...b); for (const i of items) if (go.has(i)) i.draw();
    o.kept = new Map(items.map((i) => [i.k, go.has(i) ? i.box : old.get(i.k)]));
  };
  class CatLife {
    // see(x, y): how bright the picture is there, [r, g, b] from 0 to 1
    constructor(c, see, rnd = Math.random) {
      this.c = c; this.see = see; this.R = rnd; this.near = {}; this.world = { rain: false, away: false }; const doors = new Set((c.doors || []).flatMap((d) => [d, d.split(" ").reverse().join(" ")])); this.doors = doors;
      for (const l of c.links || []) { const [a, b] = l.split(" "); (this.near[a] = this.near[a] || []).push(b); (this.near[b] = this.near[b] || []).push(a); }
      this.cats = (c.list || []).map((k, i) => ({ i, k, look: new Cat(k, i + 1), path: [], lamp: [1, 1, 1], t: 0, tail: this.R() * 9, a: 0 }));
      // They were here before you looked: everyone starts in the middle of something
      for (const q of this.cats) { const g = this.goal(q, true); q.at = g.at; [q.x, q.y] = g.xy || this.c.nodes[g.at]; q.spot = g.xy ? g : null; q.up = 0; q.want = g; this.begin(q, g.act, g); q.for *= 0.3 + this.R() * 0.6; }
    }
    ok(q, id) { return q.k.out || this.c.nodes[id][2] !== "out"; }
    pick(l) { return l[Math.floor(this.R() * l.length)]; }
    night() { const h = new Date(nowMs()).getHours(); return h >= 22 || h < 6; }
    // Somebody sits or stands right there, or is about to. this.folk() gives [x, y] of everyone settled or on the way; who is in bed doesn't count, a cat may lie there too
    sat(g, near) { const [x, y] = g.xy || this.c.nodes[g.at]; return Boolean(this.folk) && this.folk().some(([a, b, far]) => !(near && far > 110) && Math.abs(x - a) < 42 && y > b - 78 && y < b + 28); }
    // Somebody comes to sit where a cat lies: she gets up first and finds another place
    shoo(q, dt) {
      q.shy = Math.max(0, (q.shy || 0) - dt); if (!this.folk || q.hop || q.act === "walk" || q.shy || this.called(q) || !this.sat({ xy: [q.x, q.y] }, true)) return false;
      if (dt) { q.shy = 4; q.up = 0; if (q.act === "play") [q.x, q.y] = q.base; q.act = "sit"; this.next(q); return true; }
      const g = this.goal(q); if (this.sat(g)) return false; q.at = g.at; [q.x, q.y] = g.xy || this.c.nodes[g.at]; q.spot = g.xy ? g : null; q.up = 0; q.want = g; q.path = []; this.begin(q, g.act, g); return true; // no moving pictures: she is simply there
    }
    // A camera saw the one that goes outside: she goes there, and is there at once when the page has just been opened
    spotted(s, now) { const q = this.cats.find((o) => o.k.out), l = s && s.near.filter((id) => this.c.nodes[id]); if (!q || !l || !l.length || (q.call && q.call.t === s.t)) return; q.call = { t: s.t, near: l, until: s.until }; if (now) { q.at = this.pick(l); [q.x, q.y] = this.c.nodes[q.at]; q.path = []; q.hop = q.spot = null; q.up = 0; q.want = { at: q.at, act: "sit" }; this.begin(q, "sit"); } else if (q.act !== "walk" && !q.hop) q.for = Math.min(q.for, q.t + 1); }
    called(q) { return Boolean(q.call && nowMs() < q.call.until); }
    goal(q, first) {
      if (this.called(q)) { const l = q.call.near, g = (this.c.spots || []).filter((x) => l.includes(x.at) && !(x.truck && this.world.away)); if (g.length && this.R() < 0.6) { const x = this.pick(g); return { ...x, act: this.pick(x.do) }; } return { at: this.pick(l), act: this.pick(["sit", "wash", "watch", "roll", "loaf"]) }; }
      if (this.world.late && !q.k.out && !first) { const l = (this.c.spots || []).filter((g) => g.do.includes("sleep") && this.ok(q, g.at) && this.c.nodes[g.at][2] !== "out" && !this.sat(g) && !this.cats.some((o) => o !== q && o.want && o.want.xy && g.xy && Math.hypot(o.want.xy[0] - g.xy[0], o.want.xy[1] - g.xy[1]) < 45)), b = l.filter((g) => g.bed); if (l.length && this.R() < 0.92) return { ...this.pick(b.length && this.R() < 0.75 ? b : l), act: "sleep" }; }
      const R = this.R, wet = this.world.rain, taken = this.cats.filter((o) => o !== q && o.want).map((o) => o.want), free = (g) => !this.sat(g) && !taken.some((o) => (o.xy ? g.xy && Math.hypot(o.xy[0] - g.xy[0], o.xy[1] - g.xy[1]) < 45 : !g.xy && o.at === g.at));
      const wantOut = q.k.out && R() < 0.7, side = (id) => (this.c.nodes[id][2] === "out") === wantOut, can = (g) => this.ok(q, g.at) && !(g.truck && this.world.away) && free(g);
      const bot = this.world.bot, spots = (this.c.spots || []).filter((g) => can(g) && !(bot && Math.hypot((g.xy || this.c.nodes[g.at])[0] - bot[0], (g.xy || this.c.nodes[g.at])[1] - bot[1]) < 200) && (g.at !== q.at || first) && !(wet && this.c.nodes[g.at][2] === "out" && !g.dry)), here = spots.filter((g) => side(g.at)), pool = here.length ? here : spots, sleepy = this.night() ? 0.72 : 0.3, r = R();
      if (!first && !q.k.out && this.night() && this.world.cold) { const o = this.cats.find((o) => o !== q && !o.k.out && o.act === "sleep" && o.spot && !(o.want || {}).cuddle); if (o && R() < 0.85) return { at: o.at, xy: [o.x + 31, o.y + 7], act: "sleep", do: ["sleep"], face: 200, cuddle: true }; }
      const lit = (this.world.sunny || []).filter((g) => can(g) && side(g.at)); if (!first && !wet && lit.length && R() < 0.6) return { ...this.pick(lit), act: this.pick(["sleep", "loaf", "sleep", "wash", "roll"]), sunny: true };
      const beds = pool.filter((g) => g.do.includes("sleep")); if (r < sleepy && beds.length) return { ...this.pick(beds), act: "sleep" };
      if ((r < 0.84 || first || wet) && pool.length) { const g = this.pick(pool), acts = g.do.filter((a) => a !== "sleep"); return { ...g, act: this.pick(acts.length ? acts : g.do) }; }
      const nodes = Object.keys(this.c.nodes).filter((id) => can({ at: id }) && side(id) && id !== q.at && !/^door/.test(id)); return nodes.length ? { at: this.pick(nodes), act: this.pick(["sit", "wash", "roll", "tail", "loaf", "sit"]) } : { at: q.at, act: "sit" };
    }
    route(q, to) {
      const N = this.c.nodes, D = { [q.at]: 0 }, from = {}, open = new Set([q.at]);
      while (open.size) { let u = null; for (const id of open) if (u === null || D[id] < D[u]) u = id; open.delete(u); if (u === to) break; for (const v of this.near[u] || []) { if (!this.ok(q, v)) continue; const d = D[u] + Math.hypot(N[u][0] - N[v][0], N[u][1] - N[v][1]) * (0.85 + this.R() * 0.3); if (D[v] === undefined || d < D[v]) { D[v] = d; from[v] = u; open.add(v); } } }
      if (D[to] === undefined) return null; const l = []; for (let v = to; v !== q.at; v = from[v]) l.unshift(v); return l;
    }
    begin(q, act, g = {}) {
      const R = this.R, s = { sleep: 70 + R() * 140, loaf: 40 + R() * 60, sit: 14 + R() * 30, watch: 20 + R() * 40, wash: 10 + R() * 12, roll: 5 + R() * 5, tail: 3 + R() * 3, play: 7 + R() * 9, knead: 8 + R() * 8, stretch: 2.8, friend: 7 + R() * 5 }[act] || 10;
      q.act = act; q.t = 0; q.for = s * (act === "sleep" && this.night() ? 4 : 1); q.base = [q.x, q.y]; if (act === "play") q.for = Math.round(s / 3.4) * 3.4 || 3.4; q.face = g.face !== undefined ? (g.face * Math.PI) / 180 : q.a + (R() - 0.5); q.side = R() < 0.5 ? 1 : -1;
    }
    // The vacuum comes near: whoever is on the floor runs to somewhere far from it, whoever lies on something high keeps an eye on it
    scare(q, dt) {
      const b = this.world.bot; q.calm = Math.max(0, (q.calm || 0) - dt); if (!b || q.hop || q.calm || Math.hypot(q.x - b[0], q.y - b[1]) > 135) return false;
      if (q.spot && q.spot.xy && Math.hypot(q.x - b[0], q.y - b[1]) > 45) { if (q.act !== "watch") this.begin(q, "watch"); q.for = q.t + 6; q.face = Math.atan2(b[1] - q.y, b[0] - q.x); return false; }
      const far = (g) => { const [x, y] = g.xy || this.c.nodes[g.at]; return Math.hypot(x - b[0], y - b[1]); }; let best = null; for (let i = 0; i < 9; i++) { const g = this.goal(q), way = this.route(q, g.at); if (way && (!best || far(g) > far(best[0]))) best = [g, way]; }
      q.calm = 5; if (!best || !best[1].length) return false; if (q.spot) { q.hop = { from: [q.x, q.y], to: this.c.nodes[q.at], t: 0 }; q.spot = null; } if (q.act === "play" && q.base) [q.x, q.y] = q.base; q.up = 0; q.want = best[0]; q.path = best[1]; q.fast = 4; q.act = "walk"; return true;
    }
    next(q) {
      // After a nap a stretch, then somewhere else; sometimes to a friend, sometimes much too fast
      if (q.act === "sleep" || q.act === "loaf") return this.begin(q, "stretch", {});
      const R = this.R, o = !this.called(q) && !this.world.late && this.cats.find((o) => o !== q && !o.spot && !o.path.length && !o.hop && ["sit", "loaf", "watch"].includes(o.act) && o.for - o.t > 14 && this.ok(q, o.at)); let g = null;
      if (o && R() < 0.35) { const n = this.c.nodes[o.at], d = R() < 0.5 ? 1 : -1; g = { at: o.at, act: "friend", friend: o, near: [n[0] + 36 * d, n[1] + 4] }; }
      g = g || this.goal(q); let way = this.route(q, g.at); if (!way) { g = { at: q.at, act: "sit" }; way = []; }
      q.want = g; q.path = way; q.fast = way.length > 3 && R() < 0.12 ? 4 : 1; if (q.spot) { q.hop = { from: [q.x, q.y], to: this.c.nodes[q.at], t: 0 }; q.spot = null; } q.act = "walk";
    }
    move(q, to, dt, speed) { const d = Math.hypot(to[0] - q.x, to[1] - q.y), h = Math.atan2(to[1] - q.y, to[0] - q.x), w = turn(q.a, h); q.a += clamp(w, -5.5 * dt * Math.sqrt(speed), 5.5 * dt * Math.sqrt(speed)); const v = 36 * speed * (q.k.pace || 1) * clamp(1.15 - Math.abs(w) / 1.6, 0.12) * dt; if (d <= Math.max(v, 1.5)) { q.x = to[0]; q.y = to[1]; return true; } q.x += ((to[0] - q.x) / d) * v; q.y += ((to[1] - q.y) / d) * v; q.step = (q.step || 0) + v * 0.32; return false; }
    tick(dt) {
      let busy = false; const N = this.c.nodes;
      for (const q of this.cats) {
        q.tail += dt; q.fade = 1; if (this.scare(q, dt) || this.shoo(q, dt)) busy = true;
        if (q.hop) { const h = q.hop; h.t += dt / (0.4 + Math.hypot(h.to[0] - h.from[0], h.to[1] - h.from[1]) / 330); const u = clamp(h.t); q.a += turn(q.a, Math.atan2(h.to[1] - h.from[1], h.to[0] - h.from[0])) * clamp(dt * 12); q.x = h.from[0] + (h.to[0] - h.from[0]) * u; q.y = h.from[1] + (h.to[1] - h.from[1]) * u; q.up = Math.sin(u * Math.PI) * 14; busy = true; if (u >= 1) { q.hop = null; q.up = 0; if (h.then) { q.spot = h.then; this.begin(q, h.then.act, h.then); } } continue; }
        if (q.act === "walk") {
          busy = true;
          if (q.path.length) { const id = q.path[0], a = N[q.at], b = N[id]; if (this.move(q, b, dt, q.fast)) { q.at = id; q.path.shift(); } else if (this.doors.has(`${q.at} ${id}`)) { const u = clamp(Math.hypot(q.x - a[0], q.y - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)); q.fade = clamp(Math.abs(u * 2 - 1) * 1.5 - 0.25); } }
          else if (q.want.xy && !(q.want.truck && this.world.away)) q.hop = { from: [q.x, q.y], to: q.want.xy, t: 0, then: q.want };
          else if (q.want.near) { if (this.move(q, q.want.near, dt, 1)) { const o = q.want.friend; if (o.path.length || o.act === "walk") { q.want = { at: q.at, act: "sit" }; this.begin(q, "sit"); } else { this.begin(q, "friend"); q.face = Math.atan2(o.y - q.y, o.x - q.x); o.for = Math.max(o.for, o.t + q.for); } } }
          else this.begin(q, q.want.act, q.want);
          continue;
        }
        q.t += dt; q.a += turn(q.a, q.face) * clamp(dt * 3);
        if (!["sleep", "loaf", "sit", "watch"].includes(q.act)) busy = true;
        if (q.act === "tail") { q.a += q.side * dt * 7; q.face = q.a; }
        if (q.act === "play") { const u = q.t % 3.4, f = u < 2 ? 0 : u < 2.35 ? (u - 2) / 0.35 : u < 2.9 ? 1 : 1 - (u - 2.9) / 0.5; q.x = q.base[0] + Math.cos(q.face) * 24 * f; q.y = q.base[1] + Math.sin(q.face) * 24 * f; q.up = u > 2 && u < 2.35 ? Math.sin(f * Math.PI) * 9 : 0; if (u < dt) q.face += (this.R() - 0.5) * 2.4; }
        const leave = (q.spot && q.spot.truck && this.world.away) || (this.world.rain && !this.called(q) && N[q.at][2] === "out" && !(q.spot && q.spot.dry));
        if (q.spot && q.spot.sunny && !(this.world.sunny || []).some((g) => Math.hypot(g.xy[0] - q.x, g.xy[1] - q.y) < 75)) q.for = Math.min(q.for, q.t + 4); // the sun has moved on
        if (q.t > q.for || leave) { q.up = 0; if (q.act === "play") [q.x, q.y] = q.base; if (leave) q.act = "sit"; this.next(q); busy = true; }
      }
      return busy;
    }
    pose(q) {
      const t = q.t, w = q.tail, slow = Math.sin(w * 0.9), sit = { len: 0.62, wide: 1.1, hip: 0.7, tail: [2.5 * (q.side || 1), 0.9 + slow * 0.7] }, p = { x: q.x, y: q.y, a: q.a, up: q.up || 0 };
      if (q.hop) return { ...p, len: 1.15, wide: 0.92, reach: 0.6, tail: [0, slow * 0.4] };
      if (q.act === "walk") return { ...p, walk: q.fast > 1 ? 1.35 : 1, step: q.step || 0, len: q.fast > 1 ? 1.12 : 1, tail: [Math.sin((q.step || 0) * 0.35) * 0.5, slow * 0.9], head: Math.sin(w * 0.7) * 0.12 };
      return { ...p, ...({
        sleep: () => ({ curl: 4.3 * (q.side || 1), len: 1.2, wide: 0.95 * (1 + Math.sin(w * 1.5) * 0.025), shut: 1, tail: [-3.3 * (q.side || 1), -(q.side || 1)], tuck: 3 }),
        loaf: () => ({ len: 0.76, wide: 1.12 * (1 + Math.sin(w * 1.6) * 0.015), tail: [2.7 * (q.side || 1), 1.6], tuck: 2, shut: Math.sin(w * 0.23) > 0.2, head: Math.sin(w * 0.31) * 0.15 }),
        sit: () => ({ ...sit, head: Math.sin(w * 0.37) > 0.35 ? 0.55 : Math.sin(w * 0.37) < -0.5 ? -0.5 : 0, shut: w % 4.7 < 0.18 }),
        watch: () => ({ ...sit, tail: [1.6 * (q.side || 1), Math.sin(w * 2.6) * 1.6], head: Math.sin(w * 0.55) * 0.45, shut: w % 5.3 < 0.18 }),
        wash: () => ({ ...sit, head: 0.55 + Math.sin(t * 4.6) * 0.22, paw: 0.9 + Math.sin(t * 4.6) * 0.5, lick: Math.sin(t * 4.6) > -0.2, shut: 1 }),
        roll: () => ({ belly: 1, len: 0.95, wide: 1.1, step: t * 5, shut: Math.sin(t * 1.3) > 0, a: q.a + Math.sin(t * 2.1) * 0.35, head: Math.sin(t * 1.7) * 0.5, tail: [Math.sin(t * 1.9) * 1.2, 0.6] }),
        tail: () => ({ curl: 2.6 * q.side, len: 1.05, tail: [2.2 * -q.side, 0], walk: 1, step: t * 12 }),
        play: () => { const u = t % 3.4; return u < 2 ? { len: 0.88, wide: 1.05, hip: 0.5, a: q.a + (u > 0.8 ? Math.sin(u * 22) * 0.07 : 0), tail: [Math.sin(u * 7) * 0.8, 0], reach: 0.3 } : { len: 1.14, reach: 1, tail: [0, Math.sin(u * 9)] }; },
        knead: () => ({ len: 0.85, hip: 0.4, knead: t * 5.5, shut: 1, tail: [0.6, slow], reach: 0 }),
        stretch: () => { const u = Math.sin(clamp(t / 2.8) * Math.PI); return { len: 0.9 + 0.42 * u, wide: 1.05 - 0.17 * u, reach: Math.max(0.05, u), hip: 0.3, shut: u > 0.4, tail: [0.3, -0.9 * u], show: 1 }; },
        friend: () => ({ ...sit, head: Math.sin(t * 3.4) * 0.18, lick: Math.sin(t * 6.8) > 0, shut: 1 })
      }[q.act] || (() => sit))() };
    }
    draw(g, w, h, all = true) {
      redraw(this, g, all, [...this.cats].sort((a, b) => a.y - b.y).map((q) => ({ k: q, live: Boolean(q.hop) || !["sleep", "loaf", "sit", "watch"].includes(q.act) || q.fade < 1 || q.x !== q.ox || q.y !== q.oy, box: [[q.x - 75, q.y - 80, 150, 150]], draw: () => { q.ox = q.x; q.oy = q.y; this.one(g, q); } })));
    }
    one(g, q) {
      {
        const see = this.see(q.x, q.y); q.lamp = q.lit ? q.lamp.map((v, i) => v + (see[i] - v) * 0.2) : see; q.lit = true;
        g.globalAlpha = q.fade === undefined ? 1 : q.fade; q.look.hat = this.world.hat; q.look.draw(g, this.pose(q), q.lamp, this.sun && this.sun(q.x, q.y));
        const float = (n, f) => { const u = (q.t * 0.45 + n / 2) % 1; g.globalAlpha = Math.sin(u * Math.PI) * 0.8; f(q.x + 15 + Math.sin(u * 5 + n * 3) * 4 + n * 5, q.y - 16 - u * 24, 0.7 + u * 0.5); };
        if (q.act === "sleep") { g.fillStyle = "#e9eef8"; for (const n of [0, 1]) float(n, (x, y, s) => { g.font = `700 ${Math.round(11 * s)}px sans-serif`; g.fillText("z", x, y); }); }
        if (q.act === "friend" || q.act === "knead") { g.fillStyle = "#f0718a"; for (const n of [0, 1]) float(n, (x, y, s) => { g.beginPath(); g.moveTo(x, y + 4 * s); g.bezierCurveTo(x - 7 * s, y - 1 * s, x - 3 * s, y - 6 * s, x, y - 2 * s); g.bezierCurveTo(x + 3 * s, y - 6 * s, x + 7 * s, y - 1 * s, x, y + 4 * s); g.fill(); }); }
        g.globalAlpha = 1;
      }
    }
  }
  // People on the map, only while they are home. map.people: { door: node, spots: { id: { at: node, xy, do: [...], turn: -1 to 1, back } }, list: [{ name, home_t, bed_t, size, kid, skin, hair: [color, style], beard, top, print, bottom, legs: "long" | "shorts" | "rolled", shoes, eyes, bed: { at, xy, a, len, cover }, spots: [ids] }] }
  // They use the cats' paths (map.cats.nodes and links). Small cartoon figures: style is cap, long, side, mop, pony or crop (short; band: a headband's color, studs: earrings); print is speckle or buttons; cord: the color of a lanyard.
  // Animals: a person's pets: [{ kind: "snake" | "lizard", colors: [main, bands], thick, at: spot id }] and hold: [spot ids]: takes one out at its spot, carries it, sits with it, and puts it back.
  // Tanks: do: ["siphon" | "scrub" | "feed"], with clip: y of the tank's rim (a person behind it is hidden below that) and pail: [x, y] for the bucket.
  class Person {
    constructor(k) { this.k = { size: 0.9, skin: [232, 184, 150], hair: [[60, 44, 36], "side"], top: [90, 120, 160], bottom: [70, 74, 84], legs: "long", shoes: [60, 60, 64], eyes: [84, 58, 40], ...k }; }
    // p: { x, y, turn: -1 to 1, back, step, walk: 0 to 1, act, t, hat, fade }
    draw(g, p, lamp) {
      const k = this.k, kid = k.kid || 0, S = k.size, ink = (c, o = 1) => `rgba(${c.map((v, i) => Math.round(clamp(v * lamp[i], 0, 255)))},${o})`, dk = (c, m = 0.78) => c.map((v) => v * m), lt = (c, m = 0.25) => c.map((v) => v + (255 - v) * m);
      const oval = (x, y, a, b, c, t = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); g.fill(); }, line = (P, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); }, shape = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.closePath(); g.fill(); };
      g.save(); g.lineCap = "round"; g.lineJoin = "round"; g.translate(p.x, p.y); g.scale(S, S);
      if (p.act === "sleep") { this.asleep(g, p, ink, oval, shape); g.restore(); return; }
      const held = p.carry && p.act !== "reach", pose = p.act === "drop" ? "drop" : held || p.box ? "hold" : p.act, sit = p.act === "hold" && p.seat || p.act === "sit" || p.act === "phone" && p.seat || p.act === "game" || p.act === "read", floor = p.act === "play" || Boolean(p.low && p.act === "mist"), up = p.act === "cheer" ? Math.abs(Math.sin(p.t * 5)) * 5 : p.act === "dance" ? Math.abs(Math.sin(p.t * 6.2)) * 2.5 : 0, leg = floor ? 7 : sit ? 17 : 36 - kid * 9, T = 31 - kid * 6, r = 15.5 + kid * 0.8, W = 12.5 - kid * 2.2 - (k.slim || 0), q = p.walk || 0, s = p.step || 0, sway = Math.sin(p.t * 1.7) * 0.5, tn = p.back ? 0 : p.turn || 0, side = Math.abs(tn), sh = -(leg + T - 3), hy = -(leg + T + r * 0.72) - sway - Math.abs(Math.sin(s)) * 1.6 * q, skin = ink(k.skin), top = ink(k.top), long = k.hair[1] === "long", hair = k.hair[0];
      oval(1, 1, 17 + side * 2, 6, "rgba(0,0,0,.34)"); if (p.sun) this.cast(g, p, leg + T, r); g.translate(p.act === "dance" ? Math.sin(p.t * 3.1) * 3 : 0, -up);
      // long hair hangs behind the shoulders
      if (long && !p.back) { shape(ink(dk(hair, 0.8)), () => { g.moveTo(-r * 0.9, hy - 4); g.bezierCurveTo(-r * 1.75, hy + 14, -r * 1.35, sh + 12, -r * 1.3, sh + 25 + sway); g.quadraticCurveTo(0, sh + 17, r * 1.3, sh + 25 - sway); g.bezierCurveTo(r * 1.35, sh + 12, r * 1.75, hy + 14, r * 0.9, hy - 4); }); }
      // legs
      const cloth = ink(k.bottom), bare = k.legs === "shorts" || k.legs === "skirt";
      if (floor) { for (const m of [-1, 1]) { line([[m * 6, -9], [m * 15, -4], [m * 3, -1]], 8.5, m < 0 ? ink(dk(k.bottom, 0.85)) : cloth); if (bare) line([[m * 14, -4], [m * 5, -1]], 6.5, skin); oval(m * 2, 0, 5.5, 3.4, ink(k.shoes)); } }
      else for (const m of tn < 0 ? [1, -1] : [-1, 1]) {
        const sw = Math.sin(s + (m > 0 ? 0 : Math.PI)) * q, hx = m * (5.4 - side * 2), fx = sit ? m * 7 : m * (6 - side * 2.5) + sw * 9 * side * Math.sign(tn || 1), fy = -Math.max(0, side > 0.4 ? Math.cos(s + (m > 0 ? 0 : Math.PI)) * 3.5 * q : sw * 6), kx = sit ? m * 9 : (hx + fx) / 2, ky = sit ? -14 : (-leg + fy) / 2, c = m < 0 ? ink(dk(k.bottom, 0.86)) : cloth, C = [kx + (fx - kx) * 0.55, ky + (fy - ky) * 0.55];
        if (bare) { line([[hx, -leg], [kx, ky], [fx, fy - 2]], 6.8, skin); line([[hx, -leg], k.legs === "skirt" ? [hx + (kx - hx) * 0.5, -leg + (ky + leg) * 0.5] : [kx, ky]], 10, c); } else { line([[hx, -leg], [kx, ky], k.legs === "rolled" ? C : [fx, fy - 3]], 9.4, c); if (k.legs === "rolled") { line([C, [fx, fy - 2]], 6, skin); line([C, C], 10.4, ink(lt(k.bottom, 0.35))); } }
        oval(fx + tn * 2, fy - 0.5, 6.6, 3.9, ink(k.shoes)); if (k.check) { g.fillStyle = ink([245, 245, 245]); for (const [a, b] of [[-3, -2], [1, -2], [-1, 0], [3, 0]]) g.fillRect(fx + tn * 2 + a, fy - 0.5 + b, 2, 2); }
      }
      // arms: elbow and hand for what she or he is doing
      const wv = Math.sin(p.t * 9), swing = Math.sin(s) * 7 * q, dir = Math.sign(tn) || 1, rub = Math.sin(p.t * 3.2), beat = Math.sin(p.t * 6.2), arms = { brush: [[-W - 3.5, sh + 11, -W - 3, sh + 23], [W + 8, sh + 6, 10 + wv * 2, sh - 3]], dance: [[-W - 9, sh + 5 - beat * 4, -W - 7 - beat * 3, sh - 7 - beat * 10], [W + 9, sh + 5 + beat * 4, W + 7 - beat * 3, sh - 7 + beat * 10]], stretch: [[-W - 7, sh - 5, -6, sh - 25 + Math.sin(p.t * 1.6) * 2], [W + 7, sh - 5, 6, sh - 25 + Math.sin(p.t * 1.6) * 2]], mist: [[-W - 4, sh + 12, -W - 3, sh + 22], [dir * (W + 6), sh + 7, dir * (W + 13), sh + 5 + Math.max(0, wv)]], drop: [[-W - 3, sh + 14, -7, sh + 25], [W + 3, sh + 14, 7, sh + 25]], offer: [[dir * (W + 3), sh + 11, dir * (W + 6), sh + 15], [dir * (W + 6), sh + 6, dir * (W + 15), sh + 7 + rub]], hold: [[-W - 5, sh + 11, -8, sh + 14], [W + 5, sh + 11, 8, sh + 13 + Math.sin(p.t * 1.3)]], reach: p.back ? [[-W - 6, sh + 7, -W + 1, sh - 4], [W + 6, sh + 7, W - 1, sh - 4]] : [[dir * (W + 4), sh + 8, dir * (W + 17), sh + 8 + rub], [dir * (W + 6), sh + 3, dir * (W + 16), sh + 3 - rub]], scrub: p.back ? [[-W - 5, sh + 10, -W - 2, sh + 20], [W + 6, sh + 7 + rub, W + rub * 2, sh - 3 + rub * 3]] : tn ? [[dir * (W + 4), sh + 9, dir * (W + 15), sh + 9], [dir * (W + 6), sh + 6, dir * (W + 17), sh + 5 + rub * 5]] : [[-W - 4, sh + 11, -9, sh + 22], [W + 4, sh + 12, 9 + rub * 7, sh + 23]], siphon: p.back ? [[-W - 5, sh + 9, -W + 1, sh - 1], [W + 5, sh + 10, W + 4, sh + 16]] : [[-W - 4, sh + 11, -7, sh + 21 + rub], [W + 5, sh + 11, 9, sh + 19]], feed: p.back ? [[-W - 5, sh + 9, -W + 1, sh], [W + 6, sh + 4, W, sh - 6]] : [[-W - 4, sh + 11, -7, sh + 18], [W + 5, sh + 9, 9, sh + 14 + wv]], flex: [[-W - 12, sh + 5, -W - 9, sh - 12], [W + 12, sh + 5, W + 9, sh - 12]], cheer: [[-W - 8, sh - 6, -W - 7 + wv * 3, sh - 24], [W + 8, sh - 6, W + 7 + wv * 3, sh - 24]], wave: [[-W - 4, sh + 12, -W - 3, sh + 23], [W + 9, sh + 2, W + 10 + wv * 4, sh - 14]], phone: [[-W - 3, sh + 12, -3, sh + 15], [W + 3, sh + 12, 4, sh + 15]], game: [[-W - 3, sh + 12, -5, sh + 17 + wv * 0.4], [W + 3, sh + 12, 5, sh + 17 - wv * 0.4]], read: [[-W - 4, sh + 12, -8, sh + 16], [W + 4, sh + 12, 8, sh + 16]], play: [[-W - 4, sh + 9, -7, sh + 18 + Math.sin(p.t * 3) * 2], [W + 4, sh + 9, 8 + Math.sin(p.t * 3) * 3, sh + 18]], cook: [[-W - 4, sh + 10, -7, sh + 6], [W + 5, sh + 10, 9 + Math.sin(p.t * 4) * 3, sh + 5 + Math.cos(p.t * 4) * 1.5]] }[pose] || (side > 0.4 ? [[-W + 4 - swing * 0.35, sh + 13, -W + 4 + swing + tn * 3, sh + 23], [W - 4 + swing * 0.35, sh + 13, W - 4 - swing + tn * 3, sh + 23]] : 0) || [[-W - 3.5, sh + 11, -W - 3 + (side > 0.4 ? swing : 0), sh + 23 - (side > 0.4 ? 0 : Math.max(0, swing) * 0.6)], [W + 3.5, sh + 11, W + 3 - (side > 0.4 ? swing : 0), sh + 23 - (side > 0.4 ? 0 : Math.max(0, -swing) * 0.6)]];
      const arm = (m) => { const [ex, ey, hx, y] = arms[m < 0 ? 0 : 1], x0 = m * (W - 2 - side * 2.5); line([[x0, sh + 4], [ex, ey], [hx, y]], 5.8, skin); line([[x0, sh + 4], [x0 + (ex - x0) * 0.85, sh + 4 + (ey - sh - 4) * 0.85]], 8.2, m < 0 ? ink(dk(k.top, 0.86)) : top); oval(hx, y, 3.5, 3.5, skin); }, front = !p.back && (/phone|game|read|play|hold/.test(pose) || !tn && /scrub|siphon|feed/.test(pose)), far = tn < 0 ? 1 : -1;
      const away = p.act === "cook" || p.back && (held || /reach|scrub|siphon|feed/.test(pose)); if (away) { arm(-1); arm(1); } else arm(far); if (!front && side < 0.4 && !away) arm(-far);
      const pack = p.pack && !floor && ink(p.pack), bag = (a, b, c, d, f) => { g.fillStyle = f; g.beginPath(); if (g.roundRect) g.roundRect(a, b, c, d, 4); else g.rect(a, b, c, d); g.fill(); }; if (pack && !p.back) bag(-W * (1 - side * 0.5) - 3 - tn * 9, sh + 1, 2 * W * (1 - side * 0.5) + 6, 19, ink(dk(p.pack)));
      if (p.box && p.back) this.parcel(g, 0, sh + 14, ink);
      const cape = () => shape(ink(p.back ? p.cape : dk(p.cape)), () => { const z = Math.sin(p.t * 2.2) * 2 + Math.sin(s) * 3 * q; g.moveTo(-W + 1, sh); g.quadraticCurveTo(0, sh - 4, W - 1, sh); g.quadraticCurveTo(W + 6, -leg - 6, W + 6 + z, -leg + 13); g.quadraticCurveTo(0, -leg + 18, -W - 6 + z, -leg + 13); g.quadraticCurveTo(-W - 6, -leg - 6, -W + 1, sh); }); if (p.cape && !p.back && !floor) cape();
      // shirt
      const body = () => { g.moveTo(-W + side * 2, sh + 1); g.quadraticCurveTo(0, sh - 4, W - side * 2, sh + 1); g.quadraticCurveTo(W - 0.5 - side * 2, -leg - 8, W - 1 - side * 2, -leg + 3); g.quadraticCurveTo(0, -leg + 6, -W + 1 + side * 2, -leg + 3); g.quadraticCurveTo(-W + 0.5 + side * 2, -leg - 8, -W + side * 2, sh + 1); };
      shape(top, body); g.save(); g.beginPath(); body(); g.clip(); g.fillStyle = "rgba(0,0,0,.13)"; g.fillRect(-W - 2, sh - 4, W * 0.62, T + 14);
      if (!p.back && k.print === "speckle") for (let i = 0; i < 34; i++) { g.fillStyle = ink([[232, 120, 60], [236, 232, 224], [90, 150, 190], [190, 70, 90]][i % 4], 0.85); g.fillRect(-6.5 + ((i * 7.3) % 13) + tn * 2, sh + 7 + Math.floor(i / 6) * 2.4, 1.7, 1.2); }
      if (k.print === "stripe") for (let i = -2; i <= 2; i++) line([[i * 5 + tn * 2, sh - 3], [i * 5 + tn * 2, -leg + 6]], 1.3, ink([255, 255, 255], 0.55));
      if (k.print === "zip") { line([[-W, -leg + 1], [0, -leg + 4], [W, -leg + 1]], 3, ink(dk(k.top, 0.7))); if (!p.back) line([[tn * 4, sh + 3], [tn * 4, -leg + 4]], 1.3, ink([206, 210, 216])); }
      if (!p.back && k.print === "ribs") { line([[tn * 3, sh + 4], [tn * 3, -leg + 2]], 2, ink([240, 240, 232])); for (let i = 0; i < 4; i++) line([[tn * 3 - 7 + i * 0.8, sh + 8 + i * 4.4], [tn * 3, sh + 6.6 + i * 4.4], [tn * 3 + 7 - i * 0.8, sh + 8 + i * 4.4]], 1.7, ink([240, 240, 232])); }
      if (!p.back && k.print === "star") { g.fillStyle = ink([250, 210, 70]); g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, z = i % 2 ? 2.6 : 6; g.lineTo(tn * 3 + Math.cos(a) * z, sh + 13 + Math.sin(a) * z); } g.fill(); }
      if (!p.back && k.cord) { line([[-5 + tn * 2, sh], [tn * 3, sh + 16], [5 + tn * 2, sh]], 1.7, ink(k.cord)); oval(tn * 3, sh + 17.5, 1.5, 2.2, ink(lt(k.cord, 0.5))); }
      if (!p.back && k.print === "buttons") { line([[tn * 4, sh], [tn * 4, -leg + 4]], 0.8, ink(dk(k.top, 0.8))); for (let i = 0; i < 4; i++) oval(tn * 4, sh + 6 + i * 5, 0.95, 0.95, ink([250, 250, 250])); }
      g.restore();
      if (p.cape && p.back && !floor) cape(); if (pack && p.back) { bag(-W + 1.5, sh + 1, 2 * W - 3, 21, pack); bag(-W + 4, sh + 11, 2 * W - 8, 8.5, ink(lt(p.pack, 0.16))); line([[-3, sh + 1], [0, sh - 2], [3, sh + 1]], 1.6, ink(dk(p.pack))); } else if (pack) for (const m of [-1, 1]) line([[m * (W - 4) + tn * 2, sh], [m * (W - 4.5) + tn * 2, sh + 13]], 2.6, pack);
      if (!p.back) { shape(skin, () => { g.moveTo(-4.4 + tn * 2, sh - 5); g.lineTo(4.4 + tn * 2, sh - 5); g.quadraticCurveTo(4 + tn * 2, sh + 3.4, tn * 2, sh + 3.6); g.quadraticCurveTo(-4 + tn * 2, sh + 3.4, -4.4 + tn * 2, sh - 5); }); if (k.print === "buttons") for (const m of [-1, 1]) shape(ink(lt(k.top)), () => { g.moveTo(tn * 2, sh + 5); g.lineTo(tn * 2 + m * 7.5, sh + 2.6); g.lineTo(tn * 2 + m * 5, sh - 2.4); }); }
      if (front) { arm(-far); if (p.act === "phone") { g.fillStyle = "#14161b"; g.fillRect(-3.4, sh + 8, 7.4, 10.5); g.fillStyle = "#b9dcff"; g.fillRect(-2.6, sh + 9, 5.8, 8.2); } if (p.act === "game") shape("#24262d", () => { g.ellipse(0, sh + 17, 8, 4, 0, 0, TAU); }); if (p.act === "read") for (const m of [-1, 1]) { shape(ink([170, 58, 52]), () => { g.moveTo(0, sh + 9); g.lineTo(m * 10, sh + 7); g.lineTo(m * 10, sh + 19); g.lineTo(0, sh + 21); }); } if (p.act === "play") { g.fillStyle = ink([214, 66, 54]); g.fillRect(3 + Math.sin(p.t * 3) * 3, sh + 16, 11, 5); oval(6 + Math.sin(p.t * 3) * 3, sh + 21.5, 2, 2, "#17181c"); oval(11.5 + Math.sin(p.t * 3) * 3, sh + 21.5, 2, 2, "#17181c"); } }
      if (side >= 0.4 && !front && !away) arm(-far); if (held && p.back) this.pet(g, p, sh, W, ink, oval, line, dk); this.tool(g, p, arms, sh, W, ink, oval, line); if (p.box && !p.back) this.parcel(g, tn * 4, sh + (p.act === "drop" ? 22 : 15), ink);
      g.save(); g.translate(tn * 1.5 + sway * 0.4, hy); if (front) g.translate(0, 1.4); this.head(g, p, r, tn, ink, oval, line, shape, dk, lt); g.restore(); if (p.act === "brush" && !p.back) { const X = 10 + wv * 2; line([[X, sh - 4], [X - 8, sh - 5.5]], 1.9, ink([90, 200, 230])); line([[X - 8, sh - 6.4], [X - 10.5, sh - 6.8]], 2.8, ink([250, 250, 250])); oval(X, sh - 3, 3.4, 3.4, skin); } if (held && !p.back) { this.pet(g, p, sh, W, ink, oval, line, dk); for (const [, , x, y] of arms) oval(x, y, 3.3, 3.3, skin); }
      g.restore();
    }
    // The sun or the moon on somebody outside: a shadow that lies on the ground the way the house's does. p.sun: [x, y, how strong]
    cast(g, p, tall, r) {
      const [x, y, k] = p.sun, n = Math.hypot(x, y) || 1, L = clamp(n * 4.4, 16, 78) / this.k.size, u = x / n, v = y / n; g.save(); g.globalAlpha *= 0.4 * k; g.fillStyle = "#000"; g.beginPath(); g.moveTo(v * 7, -u * 7); g.lineTo(u * L * 0.72 + v * 11, v * L * 0.72 - u * 11); g.lineTo(u * L * 0.72 - v * 11, v * L * 0.72 + u * 11); g.lineTo(-v * 7, u * 7); g.closePath(); g.ellipse(u * L * 0.92, v * L * 0.92, r * 0.92, r * 0.84, 0, 0, TAU); g.fill(); g.restore();
    }
    // An animal in both hands: a snake looped over the arms, or a lizard on the forearm
    pet(g, p, sh, W, ink, oval, line, dk) {
      const { kind, colors: [a, b], thick = 4.6 } = p.carry, u = Math.sin(p.t * 0.9), v = Math.sin(p.t * 1.4 + 1), t = p.t;
      if (kind === "lizard") { if (p.back) return; const y = sh + 10.5, A = ink(a), B = ink(b); g.lineWidth = 2.6; g.strokeStyle = A; g.beginPath(); g.moveTo(-6, y + 1); g.bezierCurveTo(-13, y + 1, -15, y + 9, -10, y + 10 + u); g.bezierCurveTo(-7, y + 10, -8, y + 6, -10, y + 7); g.stroke(); for (const x of [-4, 3]) line([[x, y + 2], [x + 1, y + 5.5]], 1.8, A); oval(-0.5, y, 7.6, 4.4, A); for (const x of [-4.5, -1, 2.5]) line([[x, y - 3.4], [x + 0.6, y + 3]], 1.4, B); g.fillStyle = A; g.beginPath(); g.moveTo(4, y - 3); g.lineTo(7, y - 8.5); g.lineTo(11, y - 2.5); g.lineTo(13.5 + u * 0.4, y); g.quadraticCurveTo(10, y + 3.4, 4, y + 3); g.fill(); oval(9.6, y - 1.4, 1.9, 1.9, B); oval(9.6 + u * 0.7, y - 1.4 + v * 0.5, 0.8, 0.8, "#111"); return; }
      const path = () => { g.beginPath(); if (p.back) { g.moveTo(-W - 3, sh + 25 + u); g.quadraticCurveTo(-W - 9, sh + 14, -W + 1, sh + 3); g.moveTo(W + 3, sh + 23 + v); g.quadraticCurveTo(W + 9, sh + 13, W - 1, sh + 3); return; } g.moveTo(-W - 4 + u, sh + 27 + v); g.bezierCurveTo(-W - 9, sh + 18, -W - 2, sh + 9, -8, sh + 13); g.bezierCurveTo(-3, sh + 17, 1, sh + 21 + u, 7, sh + 14); g.bezierCurveTo(12, sh + 8, W + 7, sh + 9, W + 5 + v, sh + 1.5 + u); };
      g.lineCap = "round"; g.strokeStyle = ink(dk(a, 0.6)); g.lineWidth = thick + 1.2; path(); g.stroke(); g.strokeStyle = ink(a); g.lineWidth = thick; path(); g.stroke(); g.lineCap = "butt"; g.setLineDash([2.6, 3.4]); g.strokeStyle = ink(b); g.lineWidth = thick * 0.94; path(); g.stroke(); g.setLineDash([]); g.lineCap = "round"; if (p.back) return;
      const x = W + 5 + v, y = sh + 0.5 + u; if (t % 3.1 < 0.35) line([[x + 1, y - 3], [x + 1.6, y - 6.5]], 0.7, "#c8323c"); oval(x, y - 0.6, thick * 0.66, thick * 0.86, ink(a)); oval(x - 1.2, y - 1.2, 0.7, 0.7, "#111"); oval(x + 1.4, y - 1.2, 0.7, 0.7, "#111");
    }
    parcel(g, x, y, ink) { g.fillStyle = ink([196, 148, 96]); g.fillRect(x - 11, y - 7, 22, 15); g.fillStyle = ink([222, 178, 122]); g.fillRect(x - 11, y - 10, 22, 4); g.fillStyle = ink([240, 220, 178]); g.fillRect(x - 2, y - 10, 4, 18); }
    // What is in the hands at a tank
    tool(g, p, arms, sh, W, ink, oval, line) {
      if (arms[1] && p.act === "offer") { const [, , x, y] = arms[1], m = Math.sign(p.turn) || 1, w = Math.sin(p.t * 5); line([[x, y], [x + m * 13, y + 2]], 1.6, ink([196, 202, 210])); line([[x, y + 2], [x + m * 13, y + 3]], 1.6, ink([150, 156, 164])); oval(x + m * 15, y + 6, 3, 4.6, ink([206, 190, 180])); oval(x + m * 15, y + 11, 2.3, 2.5, ink([216, 200, 190])); line([[x + m * 15, y + 2], [x + m * (15 + w), y - 4]], 1, ink([224, 160, 160])); return; }
      if (arms[1] && p.act === "mist") { const [, , x, y] = arms[1], m = Math.sign(p.turn) || 1; g.fillStyle = ink([238, 242, 246]); g.fillRect(x - 3, y - 1, 6, 9); g.fillStyle = ink([70, 150, 210]); g.fillRect(x - 3, y + 3, 6, 5); g.fillRect(x - 2, y - 4, 4 + 0 * m, 3); g.fillRect(m > 0 ? x : x - 5, y - 5, 5, 2.2); for (let i = 0; i < 16; i++) { const u = (p.t * 1.5 + i / 16) % 1, a = ((i * 7) % 11) / 5.5 - 1; oval(x + m * (6 + u * 21), y - 4 + a * u * 10 + u * u * 5, 0.8 + u * 0.7, 0.8 + u * 0.7, `rgba(206,232,250,${0.85 * (1 - u)})`); } return; }
      if (!arms[1] || !/^(scrub|siphon|feed)$/.test(p.act)) return; const [, , ax, ay] = arms[0], [, , bx, by] = arms[1];
      if (p.act === "feed") { if (!p.back) oval(bx, by - 1.5, 2.4, 3.4, ink([222, 92, 58])); for (let i = 0; i < 5; i++) { const u = (p.t * 0.9 + i / 5) % 1; oval(bx - 3 + ((i * 5) % 7), by + 2 + u * 11, 0.9, 0.9, ink([226, 150, 70], 1 - u)); } }
      if (p.act === "scrub" && !p.back) line([[bx, by], [bx + (p.turn ? Math.sign(p.turn) * 5 : 0), by + (p.turn ? 0 : 5)]], 3.4, ink([70, 190, 120]));
      if (p.act === "siphon" && !p.back) line([[ax, ay - 3], [ax, ay + 7]], 4, "rgba(214,236,246,.75)");
      if (p.act === "siphon" && p.pail) { const k = this.k.size, x = (p.pail[0] - p.x) / k, y = (p.pail[1] - p.y) / k - 17, sx = p.back ? bx : ax, sy = p.back ? by : ay - 3; for (const [z, c] of [[3.2, "rgba(214,236,246,.85)"], [1.5, "rgba(98,168,190,.9)"]]) { g.strokeStyle = c; g.lineWidth = z; g.beginPath(); g.moveTo(sx, sy); g.bezierCurveTo(sx + (x - sx) * 0.3, sy - 16, x - (x - sx) * 0.15, y - 30, x, y + 3); g.stroke(); } }
    }
    // The bucket stands on the floor beside the tank
    pail(g, p, lamp) {
      const k = this.k.size, ink = (c) => `rgb(${c.map((v, i) => Math.round(clamp(v * lamp[i], 0, 255)))})`, oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
      g.save(); g.translate(...p.pail); g.scale(k, k); oval(1, 1, 13, 5, "rgba(0,0,0,.34)"); g.fillStyle = ink([236, 238, 240]); g.beginPath(); g.moveTo(-10.5, -17); g.lineTo(10.5, -17); g.lineTo(8.5, 0); g.quadraticCurveTo(0, 4, -8.5, 0); g.fill(); g.fillStyle = ink([58, 132, 190]); g.beginPath(); g.moveTo(-9.9, -12); g.lineTo(9.9, -12); g.lineTo(9.4, -7.5); g.quadraticCurveTo(0, -5, -9.4, -7.5); g.fill(); oval(0, -17, 10.5, 3.8, ink([206, 210, 214])); oval(0, -16.6, 9, 2.9, ink([112, 160, 160])); if (p.act === "siphon") { const u = (p.t * 1.6) % 1; g.strokeStyle = `rgba(230,244,248,${0.7 * (1 - u)})`; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, -16.6, 2 + u * 6, 0.8 + u * 1.8, 0, 0, TAU); g.stroke(); } g.restore();
    }
    // The head, its middle at 0,0
    head(g, p, r, tn, ink, oval, line, shape, dk, lt) {
      const k = this.k, [hair, style] = k.hair, H = ink(hair), H2 = ink(dk(hair, 0.76)), HL = ink(lt(hair, 0.2)), skin = ink(k.skin), ox = tn * 5.2, back = p.back, cap = style === "cap";
      if (style === "pony") { const m = tn > 0.2 ? -1 : 1, w = Math.sin(p.t * 2) * 1 + Math.sin((p.step || 0)) * 2 * (p.walk || 0); shape(H2, () => { g.moveTo(m * r * 0.5, -r * 0.85); g.bezierCurveTo(m * r * 1.5, -r * 1.35, m * (r * 1.65 + w), -r * 0.1, m * (r * 1.3 + w), r * 0.75); g.bezierCurveTo(m * r * 1.1, r * 0.3, m * r * 0.95, -r * 0.2, m * r * 0.5, -r * 0.5); }); }
      if (!back) for (const m of [-1, 1]) if (tn * m < 0.5) { oval(m * r * 0.97 + tn * 1.5, 2, 3, 3.9, skin); oval(m * r * 0.97 + tn * 1.5, 2.2, 1.4, 2.2, ink(dk(k.skin, 0.84))); }
      if (back) { oval(0, 0, r, r * 1.05, cap ? H2 : H); if (style === "long") shape(H, () => { g.moveTo(-r, 0); g.bezierCurveTo(-r * 1.4, 18, -r * 1.2, 30, -r, 38); g.quadraticCurveTo(0, 43, r, 38); g.bezierCurveTo(r * 1.2, 30, r * 1.4, 18, r, 0); }); if (cap) shape(ink(k.cap || [52, 52, 56]), () => { g.ellipse(0, -1.5, r * 1.04, r * 1.05, 0, Math.PI, TAU); g.quadraticCurveTo(r * 0.7, 8, 0, 8); g.quadraticCurveTo(-r * 0.7, 8, -r * 1.04, -1.5); }); else if (style !== "long") oval(0, r * 0.82, r * 0.5, r * 0.32, skin); for (let i = -2; i <= 2; i++) line([[i * 4, -r * 0.7], [i * 5.2, r * 0.45]], 0.7, cap ? "rgba(0,0,0,.2)" : H2); return void this.hat(g, p, r, ink); }
      oval(0, 0.4, r * 0.98, r * 1.06, skin); oval(-r * 0.55, 3, r * 0.4, r * 0.7, "rgba(0,0,0,.05)");
      // beard, from ear to ear, with the mouth in it
      if (k.beard) shape(ink(k.beard), () => { g.moveTo(-r * 0.99, 1); g.quadraticCurveTo(-r * 0.76 + ox * 0.6, 4, -r * 0.5 + ox, 4.6); g.quadraticCurveTo(ox, 1.2, r * 0.5 + ox, 4.6); g.quadraticCurveTo(r * 0.76 + ox * 0.6, 4, r * 0.99, 1); g.bezierCurveTo(r * 1.04, r * 0.85, r * 0.6, r * 1.42, ox * 0.4, r * 1.45); g.bezierCurveTo(-r * 0.6, r * 1.42, -r * 1.04, r * 0.85, -r * 0.99, 1); });
      const happy = /cheer|wave|flex/.test(p.act), blink = p.t % 4.3 < 0.13;
      for (const m of [-1, 1]) { const x = m * 5.7 + ox, w = 1 - 0.25 * Math.max(0, tn * m); if (blink) line([[x - 2.6, -1], [x, -0.2], [x + 2.6, -1]], 1.1, ink([50, 36, 30])); else { oval(x, -0.9, 3 * w, 2.8, ink([250, 249, 246])); const lx = tn * 0.9, ly = /phone|read|play|game/.test(p.act) ? 1 : 0; oval(x + lx, -1 + ly * 0.7, 2.15, 2.4, ink(k.eyes)); oval(x + lx, -1 + ly * 0.7, 1.15, 1.35, "#120d0b"); oval(x + lx + 0.7, -1.8 + ly * 0.7, 0.6, 0.6, "#fff"); line([[x - 3.1, -2.2], [x - 1.2, -3.7], [x + 1.4, -3.7], [x + 3.1, -2.2]], k.lash ? 1.5 : 1.25, ink([44, 30, 26])); if (k.lash) line([[x + 2.9 * m, -2.4], [x + 4.4 * m, -3.9]], 1, ink([44, 30, 26])); } line([[x - 3, -6.7 + (m > 0 ? 0 : 0.6)], [x, -7.7], [x + 3, -6.7 + (m < 0 ? 0 : 0.6)]], k.beard ? 1.7 : 1.15, ink(dk(k.brow || hair, 0.8))); oval(m * 8.6 + ox, 4, 2.6, 1.5, "rgba(235,96,84,.16)"); }
      line([[ox * 1.15 - 1.1, 3.2], [ox * 1.15 + 0.2, 3.7], [ox * 1.15 + 1.2, 3.2]], 1, ink(dk(k.skin, 0.72)));
      // an open smile: corners up, a curved row of teeth at the top, the tongue below
      if (happy) { shape("#6e2026", () => { g.moveTo(ox - 5, 5.9); g.quadraticCurveTo(ox, 7.9, ox + 5, 5.9); g.bezierCurveTo(ox + 4.6, 10.2, ox + 2.6, 12.6, ox, 12.6); g.bezierCurveTo(ox - 2.6, 12.6, ox - 4.6, 10.2, ox - 5, 5.9); }); oval(ox, 11.1, 2.3, 1.2, "#dd7680"); shape("#fffdf8", () => { g.moveTo(ox - 4.4, 6.3); g.quadraticCurveTo(ox, 8, ox + 4.4, 6.3); g.quadraticCurveTo(ox + 3.4, 9, ox, 9.1); g.quadraticCurveTo(ox - 3.4, 9, ox - 4.4, 6.3); }); } else { g.strokeStyle = ink(k.lips || dk(k.skin, 0.6)); g.lineWidth = k.lips ? 1.8 : 1.3; g.beginPath(); g.moveTo(ox - 3.6, 7.4); g.quadraticCurveTo(ox + 0.4, 10, ox + 3.8, 7.1); g.stroke(); }
      // hair in front
      if (cap) { const c = k.cap || [52, 52, 56]; shape(ink(c), () => { g.moveTo(-r * 1.05, -2.6); g.bezierCurveTo(-r * 1.1, -r * 1.5, r * 1.1, -r * 1.5, r * 1.05, -2.6); g.quadraticCurveTo(r * 0.6 + ox * 0.5, -8.2, ox * 0.6, -8.4); g.quadraticCurveTo(-r * 0.6 + ox * 0.5, -8.2, -r * 1.05, -2.6); }); shape(skin, () => { g.ellipse(ox * 0.8, -8.6, 4.6, 3.4, 0, Math.PI, TAU); }); line([[ox * 0.8 - 5.6, -8.2], [ox * 0.8, -7.8], [ox * 0.8 + 5.6, -8.2]], 1.9, ink(dk(c, 0.7))); line([[0, -r * 1.23], [ox * 0.6, -12]], 0.7, "rgba(0,0,0,.25)"); }
      else if (style === "long") for (const m of [-1, 1]) { shape(m < 0 ? ink(dk(hair, 0.93)) : H, () => { g.moveTo(ox * 0.5 - 1.5 * m, -r * 1.13); g.bezierCurveTo(m * r * 1.15, -r * 1.3, m * r * 1.3, -r * 0.1, m * r * 1.12, r * 0.9); g.bezierCurveTo(m * r * 1.45, r * 1.5, m * r * 1.2, r * 2, m * r * 1.05, r * 2.35); g.bezierCurveTo(m * r * 0.72, r * 1.9, m * r * 0.95, r * 1.2, m * r * 0.8, r * 0.5); g.bezierCurveTo(m * r * 0.9, -r * 0.2, m * r * 0.55 + ox * 0.5, -r * 0.62, ox * 0.5, -r * 0.8); }); line([[m * r * 0.45, -r * 0.98], [m * r * 0.98, -r * 0.2], [m * r * 1.02, r * 0.9]], 0.9, HL); }
      else if (style === "mop") { shape(H, () => { g.moveTo(-r * 1.1, 3.5); g.bezierCurveTo(-r * 1.4, -r * 1.05, -r * 0.4, -r * 1.55, r * 0.25, -r * 1.36); g.bezierCurveTo(r * 1.25, -r * 1.25, r * 1.25, -r * 0.2, r * 1.08, 3.5); g.quadraticCurveTo(r * 0.92, -1, r * 0.86, -5.6); g.quadraticCurveTo(r * 0.5 + ox, -5, r * 0.28 + ox, -8.6); g.quadraticCurveTo(-r * 0.1 + ox, -3.6, -r * 0.78 + ox * 0.5, -3.8); g.quadraticCurveTo(-r * 0.92, -1, -r * 1.1, 3.5); }); for (const a of [-7, -1, 5]) line([[a + 4, -r * 1.12], [a + 1, -r * 0.8], [a - 3, -r * 0.52]], 0.8, HL); }
      else if (style === "crop") {
        shape(H, () => { g.moveTo(-r * 1.04, 5); g.bezierCurveTo(-r * 1.3, -r * 0.5, -r * 0.95, -r * 1.36, 0, -r * 1.34); g.bezierCurveTo(r * 0.98, -r * 1.36, r * 1.3, -r * 0.5, r * 1.04, 5); g.quadraticCurveTo(r * 0.98, 1, r * 0.86, -3.4); g.quadraticCurveTo(r * 0.74 + ox * 0.4, -r * 0.6, r * 0.42 + ox * 0.7, -r * 0.62); g.quadraticCurveTo(ox, -r * 0.5, -r * 0.3 + ox * 0.7, -r * 0.6); g.quadraticCurveTo(-r * 0.74 + ox * 0.4, -r * 0.56, -r * 0.86, -3.4); g.quadraticCurveTo(-r * 0.98, 1, -r * 1.04, 5); });
        for (const a of [-8, -4, 0, 4, 8]) line([[a * 0.7, -r * 1.22], [a * 1.05 + ox * 0.3, -r * 0.94], [a * 1.15 + ox * 0.6, -r * 0.68]], 0.8, a % 8 ? H2 : HL);
        if (k.band) line([-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => [u * r * 0.98 + ox * 0.2, -r * (1.08 - 0.62 * u * u)]), 1.5, ink(k.band));
        if (k.studs) for (const m of [-1, 1]) if (tn * m < 0.5) oval(m * r * 1.02, 7, 1.2, 1.2, ink(k.studs));
      } else if (style === "pony") { shape(H, () => { g.moveTo(-r * 1.02, 1); g.bezierCurveTo(-r * 1.15, -r * 1.35, r * 1.15, -r * 1.35, r * 1.02, 1); g.quadraticCurveTo(r * 0.86, -2, r * 0.76 + ox * 0.4, -4); g.quadraticCurveTo(ox, -5.6, -r * 0.76 + ox * 0.4, -4); g.quadraticCurveTo(-r * 0.86, -3, -r * 1.02, 1); }); for (const a of [-7, -3.5, 0, 3.5, 7]) line([[a * 0.7, -r * 0.95], [a + ox * 0.6, -5]], 0.7, a % 7 ? HL : H2); oval((tn > 0.2 ? -1 : 1) * r * 0.62, -r * 0.82, 2.7, 2.7, ink(k.tie || [120, 176, 214])); }
      else { shape(H, () => { g.moveTo(-r * 1, 1); g.bezierCurveTo(-r * 1.14, -r * 0.9, -r * 0.75, -r * 1.36, r * 0.1, -r * 1.34); g.bezierCurveTo(r * 0.95, -r * 1.36, r * 1.14, -r * 0.7, r, 1); g.quadraticCurveTo(r * 0.92, -4, r * 0.8, -7.4); g.quadraticCurveTo(r * 0.1 + ox, -8.8, -r * 0.5 + ox * 0.5, -10.4); g.quadraticCurveTo(-r * 0.84, -6.4, -r * 1, 1); }); for (const a of [0, 4, 8]) line([[a - 7, -r * 0.92 + a * 0.1], [a, -r * 1.08], [a + 4, -r * 0.8]], 0.8, HL); }
      this.hat(g, p, r, ink);
    }
    hat(g, p, r, ink) {
      if (!p.hat) return; if (p.hat[2] === "crown") { g.fillStyle = ink(p.hat[0]); g.beginPath(); g.moveTo(-8, -r * 1.0); for (let i = 0; i <= 6; i++) g.lineTo(-8 + i * 2.67, -r * 1.0 - (i % 2 ? 6 : 11)); g.lineTo(8, -r * 1.0); g.quadraticCurveTo(0, -r * 0.9, -8, -r * 1.0); g.fill(); return; } const [a, b, kind] = p.hat, y = -r * 1.08, w = kind === "witch" ? 11 : kind === "top" ? 9 : 8.5, h = kind === "top" ? 14 : 19; g.fillStyle = ink(a); if (kind === "witch" || kind === "top") { g.beginPath(); g.ellipse(0, y, w * 1.75, 3.6, 0, 0, TAU); g.fill(); }
      g.beginPath(); g.moveTo(-w, y); if (kind === "top") { g.lineTo(-w * 0.95, y - h); g.lineTo(w * 0.95, y - h); } else if (kind === "santa") g.quadraticCurveTo(-2, y - h, 12, y - h * 0.62); else g.lineTo(1, y - h); g.lineTo(w, y); g.quadraticCurveTo(0, y + 3.5, -w, y); g.fill();
      g.strokeStyle = ink(b); g.lineWidth = kind === "party" ? 2 : 3.4; g.beginPath(); for (const u of kind === "party" ? [0.12, 0.4, 0.68] : [0.08]) { const q = w * (kind === "top" ? 1 : 1 - u); g.moveTo(-q + u, y - h * u); g.quadraticCurveTo(u, y - h * u + 3.4 * (1 - u), q + u, y - h * u); } g.stroke(); if (kind === "party" || kind === "santa") { g.fillStyle = ink(b); g.beginPath(); g.arc(kind === "santa" ? 12 : 1, y - h * (kind === "santa" ? 0.62 : 1), 3, 0, TAU); g.fill(); }
    }
    // In bed: a head on the pillow and a blanket that breathes
    asleep(g, p, ink, oval, shape) {
      const k = this.k, b = k.bed || {}, n = b.len || 92, w = (b.wide || 15) + Math.sin(p.t * 1.1) * 0.7, c = b.cover || [90, 110, 150], line = (P, z, o) => { g.strokeStyle = o; g.lineWidth = z; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); };
      const dk = (v, m = 0.78) => v.map((z) => z * m), lt = (v, m = 0.25) => v.map((z) => z + (255 - z) * m), r = 13;
      g.rotate(b.a || 0); for (const [m, z] of [[0.72, 2.5], [1, 0]]) shape(ink(dk(c, m)), () => { g.moveTo(-w - z, 12); g.bezierCurveTo(-w - 3 - z, n * 0.4, -w - z, n * 0.7, -w * 0.86 - z, n * 0.9); g.quadraticCurveTo(-w * 0.7, n + z, 0, n + z); g.quadraticCurveTo(w * 0.7, n + z, w * 0.86 + z, n * 0.9); g.bezierCurveTo(w + z, n * 0.7, w + 3 + z, n * 0.4, w + z, 12); g.quadraticCurveTo(0, 17, -w - z, 12); }); for (const m of [-1, 1]) line([[m * 4, n * 0.35], [m * 6, n * 0.62], [m * 5, n * 0.86]], 1.6, ink(dk(c, 0.84))); line([[-w + 1, 13], [0, 16], [w - 1, 13]], 4, ink(lt(c, 0.3)));
      if (k.hair[1] === "long") shape(ink(k.hair[0]), () => { g.moveTo(-r, -4); g.bezierCurveTo(-r * 2, 2, -r * 1.7, 14, -r * 1.2, 19); g.lineTo(r * 1.2, 19); g.bezierCurveTo(r * 1.8, 12, r * 1.9, 0, r, -4); });
      const cap = k.hair[1] === "cap", K = cap ? new Person({ ...k, hair: [k.hair[0], "side"] }) : this; g.save(); g.scale(r / 15.5, r / 15.5); K.head(g, { ...p, act: "sleep", t: 0.05, hat: null, back: false, walk: 0 }, 15.5, 0, ink, oval, line, shape, dk, lt); g.restore();
    }
  }
  const MOVES = /walk|wave|cheer|brush|cook|play|game|hold|reach|scrub|siphon|feed|dance|offer|stretch|mist|drop/;
  class PeopleLife {
    constructor(c, paths, see, rnd = Math.random) {
      this.c = c; this.nodes = paths.nodes || {}; this.see = see; this.R = rnd; this.near = {}; this.world = {}; for (const l of paths.links || []) { const [a, b] = l.split(" "); (this.near[a] = this.near[a] || []).push(b); (this.near[b] = this.near[b] || []).push(a); }
      this.all = (c.list || []).map((k, i) => ({ i, k, look: new Person(k), on: false, home: null, bed: false, path: [], t: rnd() * 9, fade: 0, turn: 0, lamp: [1, 1, 1], for: 0 }));
    }
    // Outside on the way in or out. c.ride: { node, xy }: the car door, for whoever has car: true while the car is home; c.road: { node, xy }: where a drive starts. A person with pass: { nodes, xy } doesn't come in: up the drive and away to her own place
    gate(q) { return ((q.k.car || (q.k.rides && this.world.ride)) && !this.world.away && this.c.ride) || this.c.road; }
    stroll(q, back) { const P = q.k.pass, l = [...P.nodes.map((n) => this.nodes[n]), P.xy].map(([x, y]) => [x, y, null]); if (this.c.road) l.unshift([...this.c.road.xy, null]); if (back) l.reverse(); const [x, y] = l.shift(); Object.assign(q, { on: true, x, y, fade: 0, act: "walk", path: l, end: null, spot: null, clip: 0, walk: 0, back: false, passing: true, leaving: false }); }
    // Somebody was fed: one of those who may do it (c.feeds: { by: [names], at: { animal: spot }, spot }) goes there
    feed(animal) { const F = this.c.feeds; if (!F) return null; const q = (F.by || []).map((n) => this.all.find((o) => o.k.name === n)).find((o) => o && o.on && !o.leaving && !o.bed && o.home); if (!q) return null; (q.chores = q.chores || []).push([(F.at || {})[animal] || F.spot, "offer"]); if (!q.carry && !q.want && q.act !== "walk") q.for = 0; return q; }
    // A water change in the log: c.water: { by, at: { tank: spot } }: a siphon and a bucket at that very tank
    water(tank) { const W = this.c.water, id = W && (W.at || {})[tank]; return id ? this.chore(W.by, [id], "siphon") : null; }
    // A checked-off task is acted out by whose it is: one place after the other
    chore(name, spots, act) { const q = this.all.find((o) => o.k.name === name); if (!q || !q.on || q.leaving || q.bed || !q.home) return null; q.chores = [...(q.chores || []), ...spots.map((x) => [x, act])]; if (!q.carry && !q.want && q.act !== "walk") q.for = 0; return q; }
    // A parcel arrives. c.driver: { ways: { "x,y" of the parcel: [nodes from the road] } }: somebody carries it there, in the carrier's color, and leaves again. The parcel shows once it is put down
    deliver(at, color) {
      const D = this.c.driver, way = D && (D.ways || {})[at], R = this.c.road; if (!way || !R || this.errand) return false; const [x, y] = at.split(",").map(Number);
      const q = { i: 99, k: { name: "driver" }, look: new Person({ size: 0.88, hair: [[58, 44, 36], "cap"], cap: color.map((v) => v * 0.7), skin: [214, 168, 132], top: color, bottom: [58, 60, 68], shoes: [40, 40, 44] }), on: true, home: true, x: R.xy[0], y: R.xy[1], path: [...way.map((n) => [...this.nodes[n], null]), [x + (D.beside || 40), y + 6, null]], act: "walk", t: 0, fade: 0, turn: 0, lamp: [1, 1, 1], for: 0, box: true, errand: true, spot: "errand" };
      q.back2 = [...way.map((n) => [...this.nodes[n], null]).reverse(), [...R.xy, null]]; this.all.push(q); this.errand = q; return true;
    }
    // Where everyone is or is going to be: [x, y, how far they still have to go]
    seats() { return this.all.filter((q) => q.on && q.act !== "sleep" && !q.leaving && !(q.act === "walk" && !q.end)).map((q) => { if (q.act !== "walk") return [q.x, q.y, 0]; const [x, y] = q.end.xy || this.nodes[q.end.at]; return [x, y, Math.hypot(x - q.x, y - q.y)]; }); }
    // who: [{ home, bed }] in the order of the list
    set(who, world) { const music = Boolean(this.world.music); Object.assign(this.world, world); if (Boolean(this.world.music) !== music) for (const q of this.all) if (q.on && !q.bed && !q.carry && !q.want && q.act !== "walk" && (!music || q.act === "dance")) q.for = Math.min(q.for, this.R() * (music ? 2 : 8)); who.forEach((w, i) => { const q = this.all[i], first = q.home === null, slept = q.bed; q.bed = Boolean(w.bed); if (!q.bed) { q.rite = null; q.riting = false; } else if (!slept && !first && q.on && w.home && this.c.night && q.k.bed) q.rite = q.k.kid ? "wave" : (this.c.night[q.k.name] || null); // c.night: { name: spot }: before bed the children wave, the others brush their teeth there
      // up in the morning: a stretch beside the bed; the first of c.morning.by goes to the kitchen
      const now = new Date(Date.now()), M = this.c.morning; if (slept && !q.bed && q.on && w.home && now.getHours() >= 3 && now.getHours() < 10) { q.wake = true; if (M && (M.by || []).includes(q.k.name) && this.up !== now.toDateString()) { this.up = now.toDateString(); q.chores = [[M.spots[Math.floor(this.R() * M.spots.length)], null], ...(q.chores || [])]; } }
      if (w.home !== q.home && q.home !== null) q.pack = w.pack || null; if (w.home === q.home) return; q.home = w.home; if (q.k.pass) { if (!first) this.stroll(q, !w.home); return; } if (w.home) { if (q.on) { q.leaving = false; q.for = 0; return; } q.on = true; q.leaving = false; if (first) { const [id, s] = this.pick(q); this.place(q, id, s); q.fade = 1; q.for = 8 + this.R() * 60; } else { const G = this.gate(q); q.at = G ? G.node : this.c.door; [q.x, q.y] = G ? G.xy : this.nodes[q.at]; q.act = "walk"; q.path = []; q.end = null; q.spot = null; q.clip = 0; q.fade = 0; q.for = 0; } } else if (q.on) { q.leaving = true; q.chores = null; this.go(q, null); } }); }
    open(id) { const n = this.nodes[id]; return n && (n[2] !== "out" || (this.c.outside || []).includes(id) || /^door/.test(id)) && !(n[2] === "out" && (this.world.rain || this.world.night)); }
    pick(q) {
      const S = this.c.spots || {}, taken = new Set(this.all.filter((o) => o !== q && o.on).map((o) => o.spot)); if (q.bed && q.rite) { const t = q.rite; q.rite = null; if (t === "wave" || S[t]) { q.riting = true; return t === "wave" ? ["nite", { at: q.at, do: ["wave"] }] : [t, { ...S[t], do: ["brush"] }]; } } q.riting = false; if (q.bed && q.k.bed) return ["bed", { ...q.k.bed, do: ["sleep"] }];
      if (q.wake) { q.wake = false; if (q.k.bed) return ["up", { at: q.k.bed.at, do: ["stretch"] }]; }
      if (q.chores && q.chores.length && q.act) { const [id, act] = q.chores.shift(); if (S[id]) return [id, act ? { ...S[id], do: [act] } : S[id]]; }
      // music in the kitchen: most of them dance, where there is room for it
      if (this.world.music && !q.carry) { const l = (this.c.dance || []).filter((id) => S[id] && !taken.has(id)); if (l.length && this.R() < 0.8) { const id = l[Math.floor(this.R() * l.length)]; return [id, { ...S[id], do: ["dance"] }]; } }
      // now and then one of the animals comes out, when its place and a seat are free
      const pets = (q.k.pets || []).filter((x) => S[x.at] && !taken.has(x.at) && !this.all.some((o) => o !== q && o.carry === x)); if (!q.carry && pets.length && q.act && !this.world.show && !this.world.music && this.seat(q, taken) && this.R() < (this.c.pet_odds || 0.4)) { q.want = pets[Math.floor(this.R() * pets.length)]; return [q.want.at, S[q.want.at]]; }
      const l = (q.k.spots || Object.keys(S)).filter((id) => S[id] && S[id].do && !taken.has(id) && id !== q.spot && this.open(S[id].at)), id = l[Math.floor(this.R() * l.length)]; return id ? [id, S[id]] : ["door", { at: this.c.door, do: ["stand"] }];
    }
    seat(q, taken) { const S = this.c.spots || {}, l = (q.k.hold || []).filter((id) => S[id] && !taken.has(id) && this.open(S[id].at)), id = l[Math.floor(this.R() * l.length)]; return id ? [id, S[id]] : null; }
    place(q, id, s) { q.spot = id; q.at = s.at; q.clip = s.clip; q.pail = s.pail; [q.x, q.y] = s.xy || this.nodes[s.at]; this.begin(q, s); }
    begin(q, s) { if (!q.leaving) q.pack = null; if (!this.outdoors || !this.outdoors(q.x, q.y)) q.coat = false; q.low = s.low; if (q.want || q.carry) { const fetch = Boolean(q.want) || q.home2; q.act = fetch ? "reach" : "hold"; q.seat = s.seat; q.turn = s.turn || 0; q.back = Boolean(s.back); q.walk = 0; q.for = fetch ? 6 : 60 + this.R() * 120; return; } q.act = s.do[Math.floor(this.R() * s.do.length)]; q.seat = s.seat; q.turn = s.turn || 0; q.back = Boolean(s.back); q.walk = 0; q.for = q.act === "sleep" ? 1e9 : /wave|flex/.test(q.act) ? 5 : q.act === "brush" ? 14 : q.act === "offer" ? 24 : q.act === "stretch" ? 6 : q.act === "mist" ? 13 : q.act === "dance" ? 18 + this.R() * 30 : this.world.music ? 12 + this.R() * 20 : 50 + this.R() * 150; }
    way(a, b, any) { const from = { [a]: a }, l = [a]; while (l.length) { const n = l.shift(); if (n === b) { const p = []; for (let x = b; x !== a; x = from[x]) p.unshift(x); return p; } for (const m of this.near[n] || []) if (!from[m] && (any || this.open(m) || m === b)) { from[m] = n; l.push(m); } } return null; }
    go(q, to) { const G = !to && q.leaving && this.gate(q), [id, s] = to || ["door", G ? { at: G.node, xy: G.xy, do: ["stand"] } : { at: this.c.door, do: ["stand"] }], w = this.way(q.at, s.at, Boolean(G) || (this.nodes[q.at] || [])[2] === "out"); if (!w) { q.for = 20; return; } q.act = "walk"; q.back = false; q.spot = id; q.end = s; q.clip = s.clip || (q.y > (q.clip || 1e9) ? q.clip : 0); q.pail = s.pail; q.path = [...(Math.hypot(q.x - this.nodes[q.at][0], q.y - this.nodes[q.at][1]) > 4 ? [q.at] : []), ...w].map((n) => [this.nodes[n][0], this.nodes[n][1], n]); if (s.xy) q.path.push([...s.xy, null]); }
    tick(dt) {
      let busy = false;
      for (const q of this.all) {
        if (!q.on) continue; q.t += dt; q.fade = clamp(q.fade + dt * 1.6 * (q.leaving && q.act !== "walk" ? -1 : 1));
        if (q.leaving && q.fade <= 0 && q.act !== "walk") { q.on = false; if (q.k.name === "driver") { this.all = this.all.filter((o) => o !== q); busy = true; continue; } if (q.k.pass) q.leaving = false; q.spot = null; busy = true; continue; } if (q.fade < 1) busy = true;
        if (q.act === "walk") {
          busy = true; let go = 46 * (q.k.kid ? 1.15 : 1) * dt; q.step = (q.step || 0) + dt * (q.k.kid ? 11 : 8.6); q.walk = Math.min(1, (q.walk || 0) + dt * 4);
          while (go > 0 && q.path.length) { const [a, b, n] = q.path[0], d = Math.hypot(a - q.x, b - q.y); if (d <= go) { q.x = a; q.y = b; go -= d; q.path.shift(); if (n) q.at = n; } else { q.x += ((a - q.x) / d) * go; q.y += ((b - q.y) / d) * go; const u = (a - q.x) / d, v = (b - q.y) / d; q.turn += (clamp(u * 1.3, -1, 1) - q.turn) * Math.min(1, dt * 7); q.back = v < -0.72; go = 0; } }
          if (!q.path.length && q.errand) { if (q.box) { q.act = "drop"; q.turn = 0; q.back = false; q.for = 1.6; } else { q.act = "stand"; q.leaving = true; q.errand = false; q.spot = "door"; } continue; } if (!q.path.length && q.passing) { q.passing = false; q.act = "stand"; q.leaving = true; q.spot = "door"; continue; } if (!q.path.length) { if (q.end) this.begin(q, q.end); else q.act = "stand"; q.end = null; if (q.leaving) q.act = "stand"; }
          continue;
        }
        if (q.act === "drop") { busy = true; if ((q.for -= dt) <= 0) { q.box = false; this.errand = null; if (this.laid) this.laid(); q.act = "walk"; q.path = q.back2; } continue; }
        if (MOVES.test(q.act)) busy = true;
        if (q.leaving) { q.want = q.carry = null; q.home2 = false; if (q.spot !== "door") this.go(q, null); continue; }
        if (q.leaving || q.bed || !q.on) { q.want = q.carry = null; q.home2 = false; if (/^(hold|reach)$/.test(q.act)) q.for = 0; } if (q.act === "sleep" && !q.bed) q.for = 0; if (q.bed && q.act !== "sleep" && q.k.bed && !q.riting) q.for = 0;
        if (this.world.show && q.act !== "sleep") { busy = true; continue; }
        if ((q.for -= dt) > 0) continue;
        if (q.act === "reach" || q.act === "hold") { // taken out: to a seat with it; held: back it goes; put away: on with the day
          const taken = new Set(this.all.filter((o) => o !== q && o.on).map((o) => o.spot));
          if (q.want) { const to = this.seat(q, taken); q.carry = to ? q.want : null; q.want = null; if (to) { this.go(q, to); continue; } } else if (q.act === "hold" && q.carry) { const at = q.carry.at; if (taken.has(at)) { q.for = 12; continue; } q.home2 = true; this.go(q, [at, this.c.spots[at]]); continue; } else { q.carry = null; q.home2 = false; }
        }
        this.go(q, this.pick(q));
      }
      return busy || Boolean(this.c.trailer) && Date.now() % 5000 < 500 || Boolean(this.world.music || this.world.party || (this.world.print || {}).on);
    }
    // The side of a trailer at the edge of the picture, seen from above the house: c.trailer: { foot: [[x, y], [x, y]] (its lower edge, far end first), wide: how far the wall reaches, who: the name of who lives there, lamp: her string lights }. Home: she looks out of the window, her head toward its roof, asleep from 10 to 7. After sundown until 10 the lamp is on behind her: it shines through the curtains and out on the ground
    trailer(g) {
      const c = this.c.trailer; if (!c) return; const [[ax, ay], [bx, by]] = c.foot, wd = c.wide, q = this.all.find((o) => o.k.name === c.who), W = this.world, P = (u, v) => [ax + (bx - ax) * u - wd * v, ay + (by - ay) * u + (u - 0.45) * 26 * v], sunny = this.wall ? this.wall() : null, L = this.see(ax + 14, (ay + by) / 2).map((v) => Math.round((Math.min(1.06, v / (sunny ? sunny.base : 1)) * (W.night ? 0.46 : 0.96)) * 50) / 50), home = Boolean(q && q.home && !q.on), hour = new Date(Date.now()).getHours(), bed = hour >= 22 || hour < 7, t = Date.now() / 1000;
      const eve = Boolean(home && W.night && !bed), dark = clamp(1.15 - (L[0] + L[1] + L[2]) / 3), noon = home && !W.night && !bed, pane = eve ? [255, 222, 156] : noon ? [222, 214, 198].map((v, i) => Math.round(v * clamp(0.72 + 0.28 * L[i], 0.6, 1) + [18, 4, -26][i] * dark)) : home ? [255, 214, 148].map((v, i) => Math.round(v * (bed ? 0.34 : 0.62 + 0.38 * dark) + [0, 0, 10][i])) : null, w = [0.3, 0.56, 0.37, 0.87];
      this.boxes.push([0, ay - 30, ax + 96, by - ay + 60]);
      // what stands still is drawn once for each light, twice as fine
      const key = [L, home, bed, W.sui, W.night, sunny && sunny.key].join(), fixed = (name, paint) => {
        if (typeof document === "undefined") return paint(g); const T = (this.parked = this.parked || {}), o = (T[name] = T[name] || { c: document.createElement("canvas") }), X = Math.ceil(Math.max(ax, bx) + 96), Y = Math.floor(ay - 30), H = Math.ceil(by - ay + 60);
        if (o.key !== key) { o.key = key; o.c.width = X * 2; o.c.height = H * 2; const z = o.c.getContext("2d"); z.save(); z.scale(2, 2); z.translate(0, -Y); paint(z); if (sunny && sunny.k > 0) this.sunWall(z, sunny, P); z.restore(); } g.drawImage(o.c, 0, Y, X, H);
      };
      const ink = (r, m = 1, o = 1) => `rgba(${r.map((x, i) => Math.round(clamp(x * L[i] * m, 0, 255)))},${o})`, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const kit = (z) => {
        const poly = (l, f) => { z.fillStyle = f; z.beginPath(); l.forEach((p, i) => z[i ? "lineTo" : "moveTo"](...p)); z.closePath(); z.fill(); }, quad = (u0, u1, v0, v1, f) => poly([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], f);
        const soft = (u0, u1, v0, v1, r, f) => { const K = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], to = (a, b) => { const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(r, n / 2) / n; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }; z.beginPath(); K.forEach((p, i) => { z[i ? "lineTo" : "moveTo"](...to(p, K[(i + 3) % 4])); z.quadraticCurveTo(...p, ...to(p, K[(i + 1) % 4])); }); z.closePath(); if (f) { z.fillStyle = f; z.fill(); } };
        const oval = (x, y, a, b, f) => { z.fillStyle = f; z.beginPath(); z.ellipse(x, y, a, b, 0, 0, TAU); z.fill(); }, line = (l, n, f) => { z.strokeStyle = f; z.lineWidth = n; z.lineCap = "round"; z.beginPath(); l.forEach((p, i) => z[i ? "lineTo" : "moveTo"](...p)); z.stroke(); };
        const glow = (x, y, r, o) => { const m = z.createRadialGradient(x, y, 3, x, y, r); m.addColorStop(0, `rgba(255,200,118,${o})`); m.addColorStop(1, "rgba(255,200,118,0)"); z.fillStyle = m; z.fillRect(x - r, y - r, r * 2, r * 2); };
        const pot = (x, y, s, leaf, bloom) => { oval(x + 3, y + 4 * s, 9 * s, 4.5 * s, "rgba(0,0,0,.25)"); oval(x, y + 2 * s, 6.5 * s, 5.5 * s, ink([150, 84, 56])); oval(x, y, 6.5 * s, 5 * s, ink([188, 112, 76])); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = (2 + (i % 3) * 2.2) * s; oval(x + Math.cos(a) * d, y - 2 * s + Math.sin(a) * d * 0.85, 3.6 * s, 2.7 * s, ink(leaf, 0.82 + (i % 3) * 0.16)); } if (bloom) for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; oval(x + Math.cos(a) * 4.4 * s, y - 2 * s + Math.sin(a) * 3.8 * s, 1.7 * s, 1.7 * s, ink(bloom)); } };
        return { poly, quad, soft, oval, line, glow, pot };
      };
      const window = ({ quad, soft }, [u0, u1, v0, v1]) => { soft(u0 - 0.018, u1 + 0.018, v0 - 0.075, v1 + 0.06, 9, ink([40, 34, 30], 1, 0.3)); soft(u0 - 0.014, u1 + 0.014, v0 - 0.055, v1 + 0.055, 8, ink([250, 248, 242])); soft(u0 - 0.004, u1 + 0.004, v0 - 0.018, v1 + 0.018, 6, ink([150, 146, 140])); soft(u0, u1, v0, v1, 5, pane ? `rgb(${pane})` : ink([66, 86, 102])); if (!pane) quad(u0 + (u1 - u0) * 0.16, u0 + (u1 - u0) * 0.3, v0, v1, ink([140, 164, 180], 1, 0.5)); };
      fixed("back", (z) => {
        const K = kit(z), { poly, quad, soft, oval, line, glow, pot } = K;
        // its shadow on the ground, then the wall: two colors, siding, a chrome line between them, a rounded edge where the roof begins
        for (const [n, o] of this.wall ? [[8, 0.1], [4, 0.18]] : [[17, 0.09], [11, 0.12], [5, 0.18]]) poly([P(-0.005, 0.1), [ax + n, ay + 5], [bx + n, by + 5], P(1.006, 0.1)], `rgba(0,0,0,${o})`);
        quad(0, 1, 0, 0.06, ink([50, 48, 50])); const [x0] = P(0.5, 0.05), [x1] = P(0.5, 1.1), m = z.createLinearGradient(x0 + 4, 0, x1 - 4, 0); [[0, [204, 192, 172]], [0.3, [236, 228, 212]], [0.72, [248, 243, 232]], [0.9, [255, 253, 247]], [1, [214, 206, 192]]].forEach(([s, k]) => m.addColorStop(s, ink(k))); soft(0, 1, 0.04, 1.7, 7, m);
        soft(0, 1, 0.04, 0.27, 6, ink([150, 96, 64])); quad(0.004, 0.996, 0.04, 0.085, ink([118, 72, 48])); quad(0.002, 0.998, 0.2, 0.225, ink([178, 124, 86])); quad(0, 1, 0.265, 0.295, ink([222, 224, 226])); quad(0, 1, 0.262, 0.271, ink([120, 118, 118]));
        for (let v = 0.35; v < 0.93; v += 0.06) { quad(0.003, 0.997, v, v + 0.011, ink([196, 186, 168], 1, 0.75)); quad(0.003, 0.997, v + 0.011, v + 0.02, ink([255, 255, 255], 1, 0.5)); }
        for (const u of [0.235, 0.62, 0.865]) quad(u, u + 0.0022, 0.05, 0.95, ink([150, 138, 120], 1, 0.6)); quad(0, 1, 0.945, 0.972, ink([150, 146, 140])); quad(0, 1, 0.972, 1.02, ink([238, 240, 242])); quad(0, 1, 1.02, 1.7, ink([222, 220, 214]));
        // two tires under one rounded fender
        soft(0.655, 0.845, -0.02, 0.215, 22, ink([206, 206, 206])); soft(0.663, 0.837, -0.03, 0.18, 19, ink([26, 24, 26])); for (const u of [0.706, 0.794]) { const [x, y] = P(u, 0.05); oval(x + 2, y, 10.5, 20, ink([30, 30, 33])); oval(x + 3, y, 7.6, 14.6, ink([56, 56, 60])); oval(x + 3.4, y, 5.6, 11, ink([236, 234, 228])); oval(x + 3.6, y, 4, 8, ink([150, 154, 160])); oval(x + 3.8, y, 1.9, 3.6, ink([226, 230, 234])); }
        // the door: its window with a little curtain, a handle, hinges, a lamp beside it, a step and a mat
        soft(0.061, 0.187, 0.06, 0.885, 9, ink([40, 34, 30], 1, 0.3)); soft(0.064, 0.183, 0.075, 0.87, 8, ink([250, 248, 242])); soft(0.071, 0.176, 0.1, 0.84, 6, ink([172, 112, 76])); soft(0.08, 0.167, 0.15, 0.44, 4, ink([148, 92, 62])); soft(0.085, 0.162, 0.17, 0.42, 3, ink([184, 124, 86]));
        soft(0.083, 0.164, 0.5, 0.79, 5, ink([250, 248, 242])); soft(0.088, 0.159, 0.52, 0.77, 4, pane && !bed ? `rgb(${pane})` : ink([78, 100, 116])); quad(0.088, 0.159, 0.69, 0.77, ink([226, 150, 156], home ? 1.1 : 0.95)); for (let i = 0; i < 6; i++) oval(...P(0.094 + i * 0.0118, 0.69), 1.6, 3.2, ink([226, 150, 156], home ? 1.1 : 0.95));
        oval(...P(0.166, 0.47), 2.2, 3, ink([232, 206, 128])); for (const v of [0.22, 0.74]) quad(0.068, 0.074, v, v + 0.06, ink([196, 192, 186]));
        soft(0.072, 0.176, -0.21, 0.05, 3, "rgba(0,0,0,.25)"); soft(0.078, 0.17, -0.19, 0.045, 3, ink([132, 92, 62])); soft(0.082, 0.166, -0.07, 0.05, 3, ink([178, 130, 90])); for (const v of [-0.145, -0.1, -0.03, 0.01]) quad(0.083, 0.165, v, v + 0.008, ink([104, 70, 46], 1, 0.7)); soft(0.098, 0.15, -0.055, 0.035, 2, ink([92, 128, 110]));
        { const [x, y] = P(0.205, 0.62); if (home && dark > 0.3) glow(x, y, 46, 0.5 * dark); oval(x, y, 4.2, 5.2, ink([70, 66, 64])); oval(x + 0.6, y, 2.6, 3.4, home && dark > 0.3 ? "#ffe6ae" : ink([236, 226, 200])); }
        pot(...P(0.045, -0.06), 0.95, [92, 140, 78], [232, 110, 126]); pot(...P(0.215, -0.07), 1.1, [78, 128, 84]);
        // the windows, and what shines out of hers
        if (home && dark > 0.3) { const [x, y] = P(0.43, 0.3); if (!eve) glow(x, y, 92, 0.36 * (bed ? 0.4 : 1) * dark); }
        if (eve) { // light on the ground, wider and weaker the further out, and around the frame
          for (let i = 0; i < 12; i++) { const s = i * 0.012 - 0.02, o = 0.034; const A = P((w[0] + w[1]) / 2, 0.1), B = P((w[0] + w[1]) / 2, -0.95), f = z.createLinearGradient(...A, ...B); f.addColorStop(0, `rgba(255,206,128,${o * 1.5})`); f.addColorStop(0.5, `rgba(255,200,118,${o * 0.6})`); f.addColorStop(1, "rgba(255,200,118,0)"); poly([P(w[0] - s * 0.35 + 0.02, 0.1), P(w[1] + s * 0.35 - 0.02, 0.1), P(w[1] + s, -0.95), P(w[0] - s, -0.95)], f); }
          glow(...P((w[0] + w[1]) / 2, 0.6), 100, 0.5);
        }
        window(K, w); if (eve) { const [x, y] = P(w[0] + (w[1] - w[0]) * 0.5, 0.72), f = z.createRadialGradient(x, y, 4, x, y, 62); f.addColorStop(0, "rgba(255,250,226,.95)"); f.addColorStop(0.5, "rgba(255,232,178,.5)"); f.addColorStop(1, "rgba(240,160,90,.35)"); soft(...w, 5, f); }
        if (noon) { // her room by day: wallpaper, a shelf with cups and a plant, a picture, the back of a chair
          const on = (k, m = 1) => `rgb(${k.map((v, i) => Math.round(clamp(v * m * clamp(0.72 + 0.28 * L[i], 0.6, 1), 0, 255)))})`, U = (u) => w[0] + (w[1] - w[0]) * u, R = (v) => w[2] + (w[3] - w[2]) * v;
          for (let u = 0.04; u < 1; u += 0.085) quad(U(u), U(u + 0.03), w[2], w[3], on([232, 224, 208]));
          quad(w[0], w[1], w[2], R(0.2), on([170, 130, 96])); quad(w[0], w[1], R(0.2), R(0.235), on([206, 168, 128]));
          for (const u of [0.1, 0.72]) { quad(U(u), U(u + 0.2), R(0.6), R(0.64), on([150, 110, 78])); }
          [[0.13, [232, 110, 126]], [0.19, [110, 160, 176]], [0.25, [244, 206, 120]]].forEach(([u, k]) => soft(U(u), U(u + 0.042), R(0.645), R(0.74), 2, on(k)));
          { const [x, y] = P(U(0.82), R(0.72)); oval(...P(U(0.82), R(0.67)), 4.5, 4, on([190, 112, 76])); for (let i = 0; i < 7; i++) oval(x + Math.cos(i * 2.4) * 4 - 3, y + Math.sin(i * 2.4) * 4.6, 3.3, 2.7, on([92, 140, 78], 0.85 + (i % 3) * 0.14)); }
          soft(U(0.12), U(0.26), R(0.3), R(0.52), 2, on([250, 248, 242])); soft(U(0.135), U(0.245), R(0.33), R(0.49), 1, on([150, 184, 190]));
          const gl = z.createLinearGradient(...P(w[0], w[3]), ...P(w[1], w[2])); [[0, 0.3], [0.22, 0.05], [0.3, 0.2], [0.36, 0.02], [1, 0]].forEach(([q, o]) => gl.addColorStop(q, `rgba(255,255,255,${o})`)); soft(...w, 5, gl);
        } window(K, [0.895, 0.962, 0.5, 0.8]); for (const [a, b] of [[0.895, 0.911], [0.946, 0.962]]) quad(a, b, 0.5, 0.8, ink([226, 150, 156], home ? 1.1 : 0.9));
        soft(0.625, 0.648, 0.45, 0.62, 2, ink([176, 168, 154])); for (let i = 0; i < 4; i++) quad(0.6275 + i * 0.005, 0.63 + i * 0.005, 0.47, 0.6, ink([112, 104, 94]));
      });
      if (home) {
        const k = this.wear({ ...q, on: false, looks: (q.looks = q.looks || {}) }), r = c.face || 14, blink = (t % 4.7) < 0.14, m = P((w[0] + w[1]) / 2, w[2] + (w[3] - w[2]) * 0.56), up = Math.atan2(by - ay, bx - ax) - Math.PI, lit = pane.map((v) => clamp(v / 235, bed ? 0.4 : 0.72, 1.05)), ik = (z, o = 1) => `rgba(${z.map((v, i) => Math.round(clamp(v * lit[i], 0, 255)))},${o})`, oval = (x, y, a, b, f, z = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, z, 0, TAU); g.fill(); }, line = (l, a, f) => { g.strokeStyle = f; g.lineWidth = a; g.beginPath(); l.forEach((z, i) => (i ? g.lineTo(...z) : g.moveTo(...z))); g.stroke(); }, shape = (f, z) => { g.fillStyle = f; g.beginPath(); z(); g.closePath(); g.fill(); };
        g.save(); g.beginPath(); [[w[0], w[2]], [w[1], w[2]], [w[1], w[3]], [w[0], w[3]]].forEach(([u, v], i) => g[i ? "lineTo" : "moveTo"](...P(u, v))); g.closePath(); g.clip(); g.lineCap = "round"; g.lineJoin = "round"; g.translate(...m); g.rotate(up); g.translate(bed ? 0 : Math.sin(t * 0.32) * 5, (bed ? 3 : 0) + Math.sin(t * 1.1) * 0.5); g.scale(r / 15.5, r / 15.5); shape(ik(k.k.top), () => { g.moveTo(-19, 46); g.quadraticCurveTo(-18, 17, 0, 16); g.quadraticCurveTo(18, 17, 19, 46); });
        k.head(g, { t: bed || blink ? 0.05 : t, act: bed ? "sleep" : "stand", turn: 0, back: false, walk: 0, hat: W.hat }, 15.5, bed ? 0 : Math.sin(t * 0.32) * 0.35, ik, oval, line, shape, (z, n = 0.78) => z.map((v) => v * n), (z, n = 0.25) => z.map((v) => v + (255 - v) * n)); g.restore();
        if (bed) { g.fillStyle = "rgba(230,232,250,.8)"; g.font = "700 11px sans-serif"; const u = (t * 0.3) % 1; g.globalAlpha = Math.sin(u * Math.PI); g.save(); g.translate(...m); g.rotate(up); g.fillText("z", 17 + u * 5, 2 - u * 13); g.restore(); g.globalAlpha = 1; }
      }
      // in front of her: curtains held back, a flower box, and her string lights under the edge of the roof
      fixed("front", (z) => {
        const { soft, quad, oval, line } = kit(z), rose = [226, 150, 156], f = home ? 1.1 : 0.9, cloth = (c, m) => (eve ? `rgb(${c.map((v, i) => Math.round(clamp(v * m * [1, 0.86, 0.72][i], 0, 255)))})` : ink(c, m)), near = eve ? 1.9 : 1; // lit from behind
        for (const [a, s] of [[w[0], 1], [w[1], -1]]) { z.fillStyle = cloth(rose, f); z.beginPath(); z.moveTo(...P(a, w[3])); z.lineTo(...P(a + s * 0.06, w[3])); z.quadraticCurveTo(...P(a + s * 0.052, 0.68), ...P(a + s * 0.02, 0.56)); z.quadraticCurveTo(...P(a + s * 0.036, 0.46), ...P(a + s * 0.042, w[2])); z.lineTo(...P(a, w[2])); z.closePath(); z.fill(); for (const n of [0.25, 0.5, 0.75]) line([P(a + s * 0.06 * n, w[3]), mid(P(a + s * 0.057 * n, 0.7), P(a + s * 0.04 * n, 0.66)), P(a + s * 0.02 * n, 0.56), P(a + s * 0.042 * n, w[2])], 0.9, cloth(rose, f * 0.78)); line([P(a, 0.56), P(a + s * 0.021, 0.56)], 2.6, cloth([250, 232, 200], f)); }
        quad(w[0], w[1], w[3] - 0.022, w[3], cloth([196, 120, 128], f));
        soft(w[0] - 0.012, w[1] + 0.012, 0.15, 0.3, 3, "rgba(0,0,0,.28)"); soft(w[0] - 0.01, w[1] + 0.01, 0.18, 0.31, 3, ink([244, 240, 230])); quad(w[0] - 0.006, w[1] + 0.006, 0.215, 0.228, ink([196, 188, 172])); for (let i = 0; i < 26; i++) { const [x, y] = P(w[0] + 0.002 + (i / 25) * (w[1] - w[0] - 0.004), 0.305 + (i % 3) * 0.022); oval(x, y, 3.6, 3.2, ink([84, 138, 80], (0.8 + (i % 4) * 0.12) * near)); } for (let i = 0; i < 17; i++) { const [x, y] = P(w[0] + 0.006 + (i / 16) * (w[1] - w[0] - 0.012), 0.3 + ((i * 7) % 4) * 0.022); oval(x, y, 2.5, 2.5, ink([[236, 96, 116], [250, 204, 92], [244, 240, 248], [186, 124, 214]][i % 4], 1.05 * near)); oval(x, y, 0.8, 0.8, ink([250, 226, 130])); }
        const at = (u) => P(u, 0.965 - 0.075 * Math.abs(Math.sin(u * Math.PI * 9))); line([...Array(109).keys()].map((i) => at(i / 108)), 0.9, ink([62, 62, 60])); for (let i = 0; i < 36; i++) { const [x, y] = at((i + 0.5) / 36); if (W.sui) { oval(x, y, 9, 9, "rgba(255,200,110,.14)"); oval(x, y, 5, 5, "rgba(255,210,126,.3)"); } oval(x, y, 2, 2.2, W.sui ? "#ffe9b8" : ink([236, 226, 200])); }
      });
    }
    // Sun and shade over what was just drawn of the trailer, and only there: dark where the sun doesn't reach, a little warmer where it does
    sunWall(z, l, P) {
      const o = document.createElement("canvas"); o.width = l.w; o.height = l.h; const g = o.getContext("2d"), d = g.createImageData(l.w, l.h); l.lit.forEach((v, i) => { const a = 0.3 * l.k * (1 - v), b = 0.2 * l.k * v, t = a + b || 1; d.data.set([255 * b / t, 232 * b / t, 180 * b / t, 255 * (a + b)].map(Math.round), i * 4); }); g.putImageData(d, 0, 0);
      const [x, y] = P(0, 0), [a, b] = P(1, 0), [c, e] = P(0.45, 1), [m, n] = P(0.45, 0); z.save(); z.globalCompositeOperation = "source-atop"; z.imageSmoothingEnabled = true; const q = 1.06 / l.w, f = 2 / l.h; z.transform((a - x) * q, (b - y) * q, (c - m) * f, (e - n) * f, x - (a - x) * 0.03 - (c - m) * 0.3, y - (b - y) * 0.03 - (e - n) * 0.3); z.drawImage(o, 0, 0); z.restore();
    }
    // Things that are only there sometimes: a cake and balloons (c.party: { cake: [x, y], balloons: [[x, y]...] }), and the 3D printer at work behind its glass (c.printer: { at: [x, y, w, h] })
    props(g) {
      const t = Date.now() / 1000, W = this.world, pr = this.c.printer, pa = this.c.party, ell = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
      if (pr && W.print && W.print.on) {
        const [x, y, w, h] = pr.at, u = clamp((Number(W.print.progress) || 0) / 100), top = y + h - 2.5 - u * (h - 7), nx = x + w * (0.5 + 0.34 * Math.sin(t * 2.7) * Math.cos(t * 0.6)); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = "#dfe9e4"; g.globalAlpha = 0.86; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.fillStyle = "#3a3f45"; g.fillRect(x + 2, y + h - 2.5, w - 4, 2.5); g.fillStyle = "#f08a3c"; g.beginPath(); g.moveTo(x + w * 0.3, y + h - 2.5); g.lineTo(x + w * 0.3 + (y + h - top) * 0.12, top); g.lineTo(x + w * 0.7 - (y + h - top) * 0.12, top); g.lineTo(x + w * 0.7, y + h - 2.5); g.fill(); g.fillStyle = "#6d747c"; g.fillRect(x, top - 5.4, w, 1.4); g.fillStyle = "#23272c"; g.fillRect(nx - 3, top - 6.6, 6, 4.4); g.beginPath(); g.moveTo(nx - 1.6, top - 2.4); g.lineTo(nx + 1.6, top - 2.4); g.lineTo(nx, top); g.fill(); g.restore();
        const q = g.createRadialGradient(x + w / 2, y + h, 4, x + w / 2, y + h, 34); q.addColorStop(0, `rgba(190,255,220,${0.2 + 0.05 * Math.sin(t * 3)})`); q.addColorStop(1, "rgba(190,255,220,0)"); g.fillStyle = q; g.fillRect(x - 24, y - 12, w + 48, h + 48); this.boxes.push([x - 26, y - 14, w + 52, h + 52]);
      }
      if (pa && W.party) {
        const col = [[232, 74, 84], [66, 140, 226], [250, 196, 62], [92, 190, 116], [196, 104, 214]], lit = (c, l, m = 1) => `rgb(${c.map((v, i) => Math.round(clamp(v * l[i] * m, 0, 255)))})`;
        (pa.balloons || []).forEach(([x, y], n) => { const l = this.see(x, y).map((v) => clamp(v, 0.6, 1.06)); ell(x, y + 1, 7, 3, "rgba(0,0,0,.3)"); for (let i = 0; i < 3; i++) { const c = col[(n * 2 + i) % 5], bx = x + (i - 1) * 17 + Math.sin(t * 0.9 + i * 2 + n) * 3, by = y - 72 - (i === 1 ? 16 : 0) + Math.sin(t * 1.2 + i + n) * 2; g.strokeStyle = lit([226, 226, 226], l, 0.8); g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (bx - x) * 0.2, y - 34, bx, by + 14); g.stroke(); ell(bx, by, 10.5, 13, lit(c, l)); ell(bx - 3.6, by - 5, 2.6, 4, "rgba(255,255,255,.45)"); g.fillStyle = lit(c, l, 0.8); g.beginPath(); g.moveTo(bx - 2.4, by + 15.6); g.lineTo(bx + 2.4, by + 15.6); g.lineTo(bx, by + 12); g.fill(); } this.boxes.push([x - 36, y - 108, 72, 116]); });
        if (pa.cake) { const [x, y] = pa.cake, l = this.see(x, y).map((v) => clamp(v, 0.6, 1.06)); ell(x, y + 3, 21, 8.5, lit([238, 240, 244], l)); for (const [r, b, h, c] of [[16, y, 11, [246, 176, 196]], [10.5, y - 10, 9, [255, 246, 236]]]) { g.fillStyle = lit(c, l, 0.86); g.beginPath(); g.ellipse(x, b, r, r * 0.42, 0, 0, Math.PI); g.lineTo(x - r, b - h); g.lineTo(x + r, b - h); g.fill(); ell(x, b - h, r, r * 0.42, lit(c, l)); for (let i = 0; i < 6; i++) ell(x + Math.cos(0.35 + i * 0.49) * r, b - h + Math.sin(0.35 + i * 0.49) * r * 0.42 + 2, 1.7, 2.4, lit([255, 255, 255], l)); } for (let i = 0; i < 5; i++) { const a = x - 7 + i * 3.5, b = y - 20 + (i % 2 ? 1.6 : -1); g.fillStyle = lit(col[i], l); g.fillRect(a - 0.8, b - 7, 1.6, 7); ell(a, b - 9, 1.3, 2.4 + Math.sin(t * 9 + i * 2) * 0.5, "#ffd25e"); ell(a, b - 8.4, 0.6, 1.2, "#fff6d8"); } const q = g.createRadialGradient(x, y - 28, 2, x, y - 28, 40); q.addColorStop(0, "rgba(255,206,110,.3)"); q.addColorStop(1, "rgba(255,206,110,0)"); g.fillStyle = q; g.fillRect(x - 40, y - 68, 80, 80); this.boxes.push([x - 42, y - 70, 84, 86]); }
      }
    }
    // What she or he wears: the everyday clothes, a jacket outside when it is cold, pajamas from 9:30 PM to 7 AM indoors (a pale version of the shirt, or list[].pj: { top, bottom, shoes, print }), a costume on Halloween afternoon
    wear(q) {
      if (q.errand || q.box || q.k.name === "driver") return q.look; const d = new Date(nowMs()), h = d.getHours() + d.getMinutes() / 60, k = q.k, top = k.top || [90, 110, 140], dk = (c, m) => c.map((v) => v * m), lt = (c, m) => c.map((v) => v + (255 - v) * m); let mode = "";
      if (d.getMonth() === 9 && d.getDate() === 31 && h >= 15 && h < 22) mode = "boo"; else if (q.on && this.world.temp < 58 && (q.coat || (this.outdoors && this.outdoors(q.x, q.y)))) mode = "coat"; else if ((h >= 21.5 || h < 7) && !(this.outdoors && this.outdoors(q.x, q.y))) mode = "pj";
      if (!mode) return q.look; if (mode === "coat") q.coat = true; const L = (q.looks = q.looks || {}); if (L[mode]) return L[mode]; const plain = { cord: null, print: null, check: false };
      const fun = [{ top: [34, 34, 38], bottom: [30, 30, 34], legs: "long", print: "ribs" }, { top: [70, 44, 104], bottom: [40, 32, 52], legs: "skirt", suit: [[52, 40, 66], [240, 138, 40], "witch"] }, { top: [236, 236, 240], bottom: [26, 26, 30], legs: "long", cape: [150, 26, 34] }, { top: [44, 96, 200], bottom: [44, 96, 200], legs: "long", cape: [206, 44, 40], print: "star" }, { top: [238, 150, 196], bottom: [232, 128, 184], legs: "skirt", suit: [[238, 196, 70], [250, 240, 200], "crown"] }, { top: [70, 44, 104], bottom: [40, 32, 52], suit: [[52, 40, 66], [120, 200, 90], "witch"] }];
      const own = mode === "boo" ? fun[q.i % fun.length] : mode === "coat" ? { top: dk(top, 0.66), print: "zip" } : { top: lt(top, 0.5), bottom: lt(top, 0.42), legs: "long", shoes: lt(top, 0.7), print: "stripe", ...((k.hair || [])[1] === "cap" ? { hair: [k.hair[0], "side"] } : {}), ...(k.pj || {}) };
      return (L[mode] = new Person({ ...k, ...plain, ...own }));
    }
    // all: false draws only who moves (and who stands behind or before them); the trailer and those who sit still wait for the next whole picture
    draw(g, all = true) {
      const c = this.c, W = this.world, now = Date.now(), pr = c.printer, print = Boolean(pr && W.print && W.print.on), T = c.trailer, items = []; this.boxes = [];
      if (T) { const [[ax, ay], [, by]] = T.foot; items.push({ k: "trailer", live: now % 5000 < 500, box: [[0, ay - 30, ax + 96, by - ay + 60]], draw: () => this.trailer(g) }); }
      if (print || W.party) items.push({ k: "props", live: true, box: print ? [[pr.at[0] - 26, pr.at[1] - 14, pr.at[2] + 52, pr.at[3] + 52]] : [], draw: () => this.props(g) });
      for (const q of this.all.filter((o) => o.on).sort((a, b) => a.y - b.y)) items.push({ k: q, live: q.fade < 1 || Boolean(q.leaving || W.show) || q.x !== q.ox || q.y !== q.oy || MOVES.test(q.act), box: [[q.x - 125, q.y - 135, 250, 260]], draw: () => { q.ox = q.x; q.oy = q.y; this.one(g, q); } });
      for (const b of this.extra || []) g.clearRect(...b); redraw(this, g, all || Boolean(W.party) || Boolean(this.extra && this.extra.length), items); this.extra = W.party ? this.boxes : [];
    }
    one(g, q) {
      {
        const s = this.see(q.x, q.y - 20).map((v) => clamp(v, 0.6, 1.06)); q.lamp = q.lit ? q.lamp.map((v, i) => v + (s[i] - v) * 0.15) : s; q.lit = true; g.globalAlpha = q.fade;
        const look = this.wear(q), work = q.pail && /scrub|siphon|feed/.test(q.act); if (work) look.pail(g, q, q.lamp); g.save(); if (q.clip && q.y > q.clip) { g.beginPath(); g.rect(q.x - 130, q.clip - 200, 260, 200); g.clip(); }
        const party = this.world.show && !q.carry && !q.clip && !/walk|sleep|reach/.test(q.act); look.draw(g, { ...q, act: party ? "cheer" : q.act, back: party ? false : q.back, hat: look.k.suit || this.world.hat, cape: look.k.cape, sun: q.act === "sleep" ? null : this.sun && this.sun(q.x, q.y), pack: q.pack, box: q.box, low: q.low, ...(q.act === "dance" ? { walk: 0.55, step: q.t * 6.2, turn: Math.sin(q.t * 1.55) * 0.3 } : {}) }, q.lamp); g.restore();
        if (q.act === "dance") { g.fillStyle = "#ffe2a8"; for (const n of [0, 1]) { const u = (q.t * 0.5 + n / 2 + q.i * 0.3) % 1; g.globalAlpha = Math.sin(u * Math.PI) * 0.9 * q.fade; const x = q.x + (n ? 24 : -26) + Math.sin(u * 6 + n) * 4, y = q.y - 58 - u * 34; g.beginPath(); g.ellipse(x, y, 3.4, 2.6, -0.4, 0, TAU); g.fill(); g.fillRect(x + 2.2, y - 11, 1.4, 11); if (n) { g.beginPath(); g.moveTo(x + 2.2, y - 11); g.quadraticCurveTo(x + 9, y - 8, x + 7, y - 3); g.quadraticCurveTo(x + 7, y - 7, x + 2.2, y - 7.6); g.fill(); } } g.globalAlpha = 1; }
        if (q.act === "sleep") { g.fillStyle = "#e9eef8"; for (const n of [0, 1]) { const u = (q.t * 0.4 + n / 2) % 1; g.globalAlpha = Math.sin(u * Math.PI) * 0.8 * q.fade; g.font = `700 ${Math.round(12 + u * 5)}px sans-serif`; g.fillText("z", q.x + 12 + n * 6 + Math.sin(u * 5) * 4, q.y - 14 - u * 24); } }
        g.globalAlpha = 1;
      }
    }
  }
  // Holidays on the map. map.fest: { eaves: [[x, y]...] the roof's edge for string lights, behind: [[x, y, w, h]...] tall things in front of them (no bulbs there), spots: [[x, y]...] places outside for pumpkins, eggs or gifts, launch: [[x, y]...] where rockets start, show: "newyear" (only to try one) }
  // Everything is drawn on one canvas of its own over the map; nothing moves while nobody could see it, and with reduced motion only the lights show.
  const holiday = (d, only) => {
    const y = d.getFullYear(), n = (d.getMonth() + 1) * 100 + d.getDate(), days = (a) => Math.round((new Date(y, d.getMonth(), d.getDate()) - a) / 864e5);
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, e = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, f = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - e - (c % 4)) % 7, m = Math.floor((a + 11 * e + 22 * f) / 451), o = e + f - 7 * m + 114, easter = days(new Date(y, Math.floor(o / 31) - 1, (o % 31) + 1));
    const turkey = days(new Date(y, 10, 22 + ((11 - new Date(y, 10, 1).getDay()) % 7)));
    const H = {
      newyear: { on: n === 1231 || n === 101, lights: ["#ffd98a", "#fff3d6", "#ffd98a", "#9fd0ff"], fire: true, hat: [[232, 178, 58], [250, 246, 236], "party"] },
      valentine: { on: n >= 210 && n <= 214, lights: ["#ff5d7d", "#ffb3c4", "#ff5d7d", "#fff0f0"], fly: "heart" },
      patrick: { on: n >= 315 && n <= 317, lights: ["#4fd36b", "#d8ffd0", "#ffd98a"], fly: "clover", hat: [[38, 128, 62], [232, 190, 70], "top"] },
      easter: { on: easter <= 0 && easter >= -3, lights: ["#ffc6de", "#fff2a8", "#bfe6ff", "#cdf5c4"], set: "egg" },
      july: { on: n >= 701 && n <= 704, lights: ["#ff5a4d", "#fff6ea", "#5d8dff"], fire: n >= 703, hat: [[206, 52, 50], [246, 246, 250], "party"] },
      halloween: { on: n >= 1018 && n <= 1031, lights: ["#ff8a1f", "#a45cff", "#ff8a1f"], set: "lantern", fly: "bat", hat: [[52, 40, 66], [240, 138, 40], "witch"] },
      thanksgiving: { on: n >= 1110 && turkey <= 0, lights: ["#ffb04d", "#ffe0a8", "#e0703a"], set: "pumpkin", fly: "leaf" },
      christmas: { on: turkey > 0 && n <= 1230, lights: ["#ff4d42", "#46d160", "#ffd45e", "#4f8dff", "#ff7ad1"], set: "gift", hat: [[204, 40, 42], [250, 250, 250], "santa"] },
    }, k = only && H[only] ? only : Object.keys(H).find((q) => H[q].on);
    return k ? { name: k, ...H[k] } : null;
  };
  class Fest {
    constructor(c, el) { this.c = c; this.el = el; this.f = c.fest; this.bits = []; this.flares = []; this.fly = []; this.jobs = []; this.R = Math.random; this.k = el.width / c.size[0]; this.still = Boolean(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches); }
    // the bulbs along the roof, evenly spaced
    bulbs() {
      if (this.bl) return this.bl; const P = this.f.eaves || this.c.sky.house, out = []; let left = 0;
      P.forEach(([x, y], i) => { const [a, b] = P[(i + 1) % P.length], l = Math.hypot(a - x, b - y); let t = left; for (; t < l; t += 27) out.push([x + ((a - x) * t) / l, y + ((b - y) * t) / l]); left = t - l; });
      const hid = this.f.behind || []; return (this.bl = out.filter(([x, y]) => !hid.some(([a, b, w, h]) => x >= a && x <= a + w && y >= b && y <= b + h)));
    }
    go(night, idle) { this.night = night; this.idle = idle; if (this.T) return; if (!this.day()) { if (this.used) { this.used = false; this.el.getContext("2d").clearRect(0, 0, this.el.width, this.el.height); } return; } this.last = Date.now(); this.step(); }
    day() { const d = new Date(Date.now()), k = d.toDateString(); if (this.dk !== k) { this.dk = k; this.now = holiday(d, this.f.show); this.next = 0; this.after = Date.now() + 8000; } return this.now; }
    // When the next shells go up. Evenings: a few now and then, twelve on the hour. The last ten seconds of the year are counted, then the big show.
    plan(t) {
      const D = this.now; this.big = false; if (!D || !D.fire || !this.night || this.still) return;
      const d = new Date(t), h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600, m = d.getMonth(), eve = m === 11, first = m === 0, big = first ? h < 0.06 : D.name === "july" && d.getDate() === 4 && h >= 21 && h < 21.06, to = eve ? 86400 - (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) : 99999;
      this.big = big || to <= 10; if (to <= 10 && to !== this.count) { this.count = to; this.word(String(to), 430, 0.8, ["#ffe9b0", "#ffffff", "#ffc24d"]); }
      if (big && !this.wrote) { this.wrote = true; this.word(first ? String(d.getFullYear()) : "4TH", 330, 6.5, ["#ffd76a", "#ffffff", "#ffb02e"]); if (first) this.jobs.push([t + 11000, () => this.word("HAPPY", 200, 4.5, ["#9fd0ff", "#ffffff"], -170)], [t + 11000, () => this.word("NEW YEAR", 160, 4.5, ["#ffd76a", "#ffffff"], 90)]); }
      if (t < (this.next || 0) || to <= 11) return;
      const some = (n, gap) => { for (let i = 0; i < n; i++) this.jobs.push([t + i * gap * (0.6 + this.R() * 0.8), () => this.shell()]); }, wait = (a, b) => { this.next = t + (a + this.R() * (b - a)) * 1000; };
      if (big) { some(this.bits.length > 1100 ? 1 : 2, 260); return wait(0.55, 1.1); }
      if (first && h < 0.25) { some(2, 500); return wait(3, 6); }
      if (first && h < 1) { some(2, 700); return wait(15, 40); }
      if (h < 12 || (h >= 23 && !eve)) return wait(60, 60);
      if (h >= 17 && d.getMinutes() === 0 && this.hour !== d.getHours()) { this.hour = d.getHours(); some(12, 420); return wait(40, 60); }
      if (eve && h >= 23.9) { some(3, 500); return wait(6, 12); }
      some(2 + Math.floor(this.R() * 3), 650); wait(first ? 90 : 30, first ? 200 : 75);
    }
    pal() { const D = this.now, P = D.name === "july" ? [["#ff5a4d", "#ffd0c8"], ["#fff6ea", "#ffe9b0"], ["#5d8dff", "#cfe0ff"]] : [["#ffd76a", "#fff3cf"], ["#ff6b8b", "#ffd2dc"], ["#6fb7ff", "#e0f0ff"], ["#7ce08a", "#e6ffe2"], ["#c08bff", "#f0e2ff"], ["#ff9a4d", "#ffe3c4"], ["#fff6ea", "#ffd76a"]]; return P[Math.floor(this.R() * P.length)]; }
    // A rocket climbs from the yard; from above that is up the picture
    shell(x, y, kind) {
      const [w, h] = this.c.size, R = this.R, L = this.f.launch || [[w * 0.05, h * 0.9]], [sx, sy] = L[Math.floor(R() * L.length)], tx = x ?? w * (0.14 + R() * 0.72), ty = y ?? h * (0.13 + R() * 0.5), T = 0.75 + R() * 0.35;
      this.bits.push({ x: sx, y: sy, px: sx, py: sy, vx: (tx - sx) / T, vy: (ty - sy) / T, t: 0, end: T, c: "#ffdf9e", s: 2.4, rocket: kind || ["peony", "peony", "double", "ring", "willow", "crackle", "palm"][Math.floor(R() * 7)] });
    }
    burst(x, y, kind) {
      const R = this.R, [c1, c2] = this.pal(), size = 1.05 + R() * 0.7, gold = "#ffcf6e", add = (vx, vy, o) => this.bits.push({ x, y, px: x, py: y, vx, vy, t: 0, end: 1.25 + R() * 0.4, c: c1, s: 3.6, drag: 1.9, g: 60, ...o });
      this.flares.push([x, y, kind === "willow" || kind === "palm" ? gold : c1, 1, 260 + 200 * size]);
      // a round shell: directions spread evenly over a ball, seen from above
      const ball = (n, v, o) => { for (let i = 0; i < n; i++) { const z = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, r = Math.sqrt(1 - z * z), q = v * size * (0.94 + R() * 0.12); add(Math.cos(a) * r * q, (Math.sin(a) * r * 0.81 - z * 0.58) * q, o); } };
      if (kind === "ring") { const t = R() * 3; for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU, u = Math.cos(a) * 330 * size, v = Math.sin(a) * 150 * size; add(u * Math.cos(t) - v * Math.sin(t), u * Math.sin(t) + v * Math.cos(t), {}); } ball(16, 90, { c: c2 }); }
      else if (kind === "willow") ball(64, 250, { c: gold, end: 2.3 + R() * 0.5, drag: 1.5, g: 70, s: 2 });
      else if (kind === "palm") for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + R() * 0.3; for (let k = 0; k < 5; k++) add(Math.cos(a) * (300 - k * 16) * size, Math.sin(a) * (250 - k * 14) * size, { c: gold, s: 3.6 - k * 0.4, end: 1.7, g: 80 }); }
      else if (kind === "crackle") ball(54, 290, { c: c1, pop: true, end: 1.05 + R() * 0.35 });
      else { ball(104, 340, {}); if (kind === "double") ball(34, 165, { c: c2 }); }
    }
    // Sparks that fly together into a word, stay a moment and rain down
    word(text, size, hold, colors, dy = 0) {
      const [w, h] = this.c.size, q = document.createElement("canvas"); q.width = w / 2; q.height = size; const g = q.getContext("2d", { willReadFrequently: true }); g.font = `800 ${Math.round(size / 2)}px Georgia,serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.fillText(text, w / 4, size / 2);
      const R = this.R, d = g.getImageData(0, 0, q.width, q.height).data, step = text.length < 3 ? 5 : 4, P = []; for (let y = 0; y < q.height; y += step) for (let x = (y / step) % 2 ? step / 2 : 0; x < q.width; x += step) if (d[(Math.floor(y) * q.width + Math.floor(x)) * 4 + 3] > 120) P.push([x * 2, h * 0.42 + dy + (y - size / 2) * 2]);
      const cx = w / 2, cy = h * 0.42 + dy; for (const [x, y] of P.sort(() => R() - 0.5).slice(0, 1300)) this.bits.push({ x: cx, y: cy, px: cx, py: cy, vx: 0, vy: 0, t: 0, to: [x, y], hold, end: hold + 1.1, c: colors[Math.floor(R() * colors.length)], s: 4.2, g: 90, ph: R() * 6 });
      this.flares.push([cx, cy, colors[0], 1, 520]);
    }
    // The house goes a little darker while something is in the sky, more behind a word, so it stands out; it comes back slowly
    dim() {
      const k = this.bits.some((b) => b.to) ? 0.36 : this.bits.length || this.jobs.length ? 0.62 : 1; if (k === this.dimmed) return; this.dimmed = k;
      for (const e of this.under || []) { e.style.transition = `opacity ${k === 1 ? 2.5 : 0.7}s`; e.style.opacity = k; }
    }
    move(dt) {
      const more = [], bang = [];
      this.bits = this.bits.filter((b) => {
        b.t += dt; b.px = b.x; b.py = b.y;
        if (b.to && b.t < b.hold) { const k = 1 - Math.exp(-dt * 9); b.x += (b.to[0] - b.x) * k; b.y += (b.to[1] - b.y) * k; if (b.t + dt >= b.hold) { b.vx = (this.R() - 0.5) * 60; b.vy = this.R() * -40; b.drag = 0.6; } }
        else { if (b.drag) { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy = b.vy * k + (b.g || 0) * dt; } b.x += b.vx * dt; b.y += b.vy * dt; }
        if (b.t < b.end) return true;
        if (b.rocket) bang.push(b);
        if (b.pop && this.R() < 0.75) for (let i = 0; i < 3; i++) { const a = this.R() * TAU; more.push({ x: b.x, y: b.y, px: b.x, py: b.y, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95, t: 0, end: 0.16 + this.R() * 0.3, c: "#fff6dc", s: 1.8, drag: 3 }); }
        return false;
      });
      this.bits.push(...more); for (const b of bang) this.burst(b.x, b.y, b.rocket); this.flares = this.flares.filter((f) => (f[3] -= dt * 1.9) > 0);
      this.fly = this.fly.filter((q) => { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; return q.t < q.end; });
    }
    glow(g, x, y, r, c, a) { const k = (this.spr = this.spr || {}); if (!k[c]) { const q = document.createElement("canvas"); q.width = q.height = 64; const z = q.getContext("2d"), s = z.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, c); s.addColorStop(0.25, `${c}88`); s.addColorStop(1, `${c}00`); z.fillStyle = s; z.fillRect(0, 0, 64, 64); k[c] = q; } g.globalAlpha = a; g.drawImage(k[c], x - r, y - r, r * 2, r * 2); }
    paint(dt) {
      const g = this.el.getContext("2d"), [w, h] = this.c.size, D = this.now, t = Date.now(), live = this.bits.length + this.flares.length; this.used = true;
      // sparks leave a trail: the last picture fades out instead of going at once
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (live) { g.globalCompositeOperation = "destination-out"; g.fillStyle = `rgba(0,0,0,${clamp(dt * 4.6, 0.09, 0.5)})`; g.fillRect(0, 0, this.el.width, this.el.height); } else g.clearRect(0, 0, this.el.width, this.el.height);
      g.setTransform(this.k, 0, 0, this.k, 0, 0); g.globalCompositeOperation = "source-over";
      if (!live || !D.set) this.props(g, t);
      g.globalCompositeOperation = "lighter";
      this.bulbs().forEach(([x, y], i) => { const c = D.lights[i % D.lights.length]; if (!this.night) { g.globalAlpha = 0.75; g.fillStyle = c; g.beginPath(); g.arc(x, y, 2.1, 0, TAU); g.fill(); return; } const on = this.still ? 0.8 : 0.55 + 0.45 * Math.sin(t / 700 + i * 2.4) * Math.sin(t / 1900 + i); this.glow(g, x, y, 15, c, (live ? 0.3 : 0.75) * on); g.globalAlpha = 0.95; g.fillStyle = c; g.beginPath(); g.arc(x, y, 2.3, 0, TAU); g.fill(); });
      for (const [x, y, c, a, r] of this.flares) this.glow(g, x, y, r, c, a * a * 0.16);
      g.lineCap = "round";
      for (const b of this.bits) { const u = b.to ? (b.t < b.hold ? 0.72 + 0.28 * Math.sin(b.t * 13 + b.ph) : clamp((b.end - b.t) / 1)) : b.rocket ? 0.9 : Math.pow(clamp(1 - b.t / b.end), 0.7); g.globalAlpha = u; g.strokeStyle = g.fillStyle = !b.to && !b.rocket && b.t < 0.12 ? "#ffffff" : b.c; if (Math.abs(b.x - b.px) + Math.abs(b.y - b.py) < 1) { g.beginPath(); g.arc(b.x, b.y, b.s / 2 + 0.4, 0, TAU); g.fill(); } else { g.lineWidth = b.s; g.beginPath(); g.moveTo(b.px, b.py); g.lineTo(b.x, b.y); g.stroke(); } }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      for (const q of this.fly) { g.save(); g.translate(q.x + Math.sin(q.t * 2 + q.n) * 18, q.y + Math.cos(q.t * 1.6 + q.n) * 10); g.globalAlpha = clamp(Math.min(q.t, q.end - q.t) * 1.5) * 0.92; this.sprite(g, q); g.restore(); }
      void w; void h;
    }
    sprite(g, q) {
      const s = q.s;
      if (q.k === "bat") { const f = Math.sin(q.t * 15 + q.n) * 0.5 + 0.7; g.scale(s, s); g.fillStyle = "#17131c"; g.strokeStyle = "#8d7ba6"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, -4); for (const m of [1, -1]) { g.moveTo(0, -3); g.quadraticCurveTo(m * 9 * f, -11, m * 19 * f, -3); g.quadraticCurveTo(m * 14 * f, -2, m * 12 * f, 3); g.quadraticCurveTo(m * 8 * f, 0, m * 5 * f, 4); g.lineTo(0, 6); } g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, 0, 3, 5.5, 0, 0, TAU); g.fill(); }
      else if (q.k === "heart") { g.scale(s, s); g.fillStyle = q.c; g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-15, -3, -6, -13, 0, -5); g.bezierCurveTo(6, -13, 15, -3, 0, 8); g.fill(); g.fillStyle = "#ffffff66"; g.beginPath(); g.ellipse(-4, -4, 2, 1.3, -0.7, 0, TAU); g.fill(); }
      else if (q.k === "leaf") { g.rotate(q.t * 1.3 + q.n); g.scale(s, s * (0.5 + 0.5 * Math.abs(Math.cos(q.t * 2 + q.n)))); g.fillStyle = q.c; g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(0, -9, 11, 0); g.quadraticCurveTo(0, 9, -10, 0); g.fill(); g.strokeStyle = "#0004"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-14, 0); g.lineTo(9, 0); g.stroke(); }
      else { g.rotate(q.t * 0.8 + q.n); g.scale(s, s); g.fillStyle = q.c; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-10, -5, -5, -14, 0, -9); g.bezierCurveTo(5, -14, 10, -5, 0, 0); g.fill(); g.rotate(TAU / 3); } g.strokeStyle = q.c; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(4, 7, 2, 12); g.stroke(); }
    }
    // things that stand outside
    props(g, t) {
      const D = this.now, S = this.f.spots || []; if (!D.set) return;
      S.forEach(([x, y, z = 1], i) => {
        g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = "#0006"; g.beginPath(); g.ellipse(2, 8, 17, 6, 0, 0, TAU); g.fill();
        if (D.set === "egg") for (const [a, b, c] of [[-10, 3, "#ffb7d5"], [9, 4, "#a9dcff"], [0, -3, "#fff0a0"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(a, b, 6, 8, 0.15 * a / 9, 0, TAU); g.fill(); g.strokeStyle = "#ffffffcc"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(a - 5, b + 1); g.lineTo(a - 2, b - 2); g.lineTo(a + 1, b + 1); g.lineTo(a + 5, b - 2); g.stroke(); }
        else if (D.set === "gift") { if (!i) { for (const [r, yy, c] of [[27, 0, "#17472b"], [20, -13, "#1d5a35"], [13, -25, "#24703f"]]) { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU, q = r * (k % 2 ? 0.8 : 1); g.lineTo(Math.cos(a) * q, yy + Math.sin(a) * q * 0.75); } g.fill(); } for (let k = 0; k < 15; k++) { const a = k * 2.4, r = 5 + (k / 15) * 19, on = this.night && !this.still ? 0.6 + 0.4 * Math.sin(t / 500 + k * 2) : 0.85; g.globalAlpha = on; g.fillStyle = D.lights[k % D.lights.length]; g.beginPath(); g.arc(Math.cos(a) * r, -25 + (k / 15) * 24 + Math.sin(a) * r * 0.6, 2.3, 0, TAU); g.fill(); } g.globalAlpha = 1; g.fillStyle = "#ffe07a"; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU - Math.PI / 2, q = k % 2 ? 3 : 7; g.lineTo(Math.cos(a) * q, -33 + Math.sin(a) * q); } g.fill(); } else { const [c, r] = [["#b8322f", "#f4d58a"], ["#2d6fb0", "#f3f3f3"], ["#2f7d45", "#e25b52"]][i % 3]; g.fillStyle = c; g.fillRect(-12, -10, 24, 19); g.fillStyle = "#0003"; g.fillRect(-12, 3, 24, 6); g.fillStyle = r; g.fillRect(-2, -10, 4, 19); g.fillRect(-12, -3, 24, 4); g.beginPath(); g.ellipse(-5, -12, 5, 3, 0.5, 0, TAU); g.ellipse(5, -12, 5, 3, -0.5, 0, TAU); g.fill(); } }
        else { for (const [a, r, c] of [[-9, 8, "#c25a12"], [9, 8, "#c25a12"], [-5, 9, "#dd6c18"], [5, 9, "#dd6c18"], [0, 8, "#ee7f24"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(a, 0, r, 11.5, 0, 0, TAU); g.fill(); } g.strokeStyle = "#5b7a34"; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(1, -15, 5, -16); g.stroke(); if (D.set === "lantern") { const on = !this.night ? 0 : this.still ? 1 : 0.75 + 0.25 * Math.sin(t / 130 + i * 2) * Math.sin(t / 47); if (on) this.glow(g, 0, 4, 46, "#ff9a2e", 0.55 * on); g.globalAlpha = 1; g.fillStyle = on ? "#ffe28a" : "#33180a"; g.beginPath(); for (const m of [1, -1]) { g.moveTo(m * 8, -1); g.lineTo(m * 2.5, -1); g.lineTo(m * 5, -6); g.closePath(); } g.moveTo(-9, 3); for (let k = 0; k <= 6; k++) g.lineTo(-9 + k * 3, k % 2 ? 5 : 3); g.quadraticCurveTo(0, 12, -9, 3); g.fill(); } }
        g.restore();
      });
    }
    visitors(t) {
      const D = this.now; if (!D.fly || this.still || t < (this.after || 0) || (D.fly === "bat" && !this.night)) return; this.after = t + 25000 + this.R() * 45000;
      const R = this.R, [w, h] = this.c.size, up = D.fly === "heart", C = { heart: ["#ff5d7d", "#ff8fa6", "#e8365c"], leaf: ["#d9772b", "#b8461f", "#e0a63a"], clover: ["#3fae55", "#63c874", "#2c8a43"], bat: [""] }[D.fly];
      for (let i = 0, y0 = h * (0.15 + R() * 0.6); i < 7; i++) this.fly.push({ k: D.fly, t: -i * 0.35, n: R() * 6, end: up ? 7 : 10, s: 0.8 + R() * 0.8, c: C[i % C.length], x: up ? w * (0.1 + R() * 0.8) : -40 - R() * 120, y: up ? h * (0.5 + R() * 0.45) : y0 + (R() - 0.5) * 220, vx: up ? 0 : w / 8, vy: up ? -70 - R() * 40 : D.fly === "leaf" ? 45 : (R() - 0.5) * 30 });
    }
    step() {
      this.T = null; if (!this.el.isConnected || !this.day()) return void this.go0(); const t = Date.now(), dt = clamp((t - this.last) / 1000, 0, 0.1), off = document.hidden || (this.idle && this.idle()); this.last = t;
      if (!off) { this.plan(t); this.visitors(t); if (this.jobs.length) this.jobs = this.jobs.filter(([at, f]) => at > t || (t - at < 3000 && f(), false)); this.move(dt); this.paint(dt); } else { this.jobs = []; this.bits = []; this.flares = []; } this.dim();
      const busy = this.bits.length || this.flares.length || this.fly.length, twinkle = this.night && !this.still;
      this.T = setTimeout(() => this.step(), off ? 1500 : busy ? 33 : this.jobs.length ? 60 : twinkle ? beat(this.near(t) ? 100 : 350) : 5000);
    }
    near(t) { const d = new Date(t); return this.now.fire && d.getHours() === 23 && d.getMinutes() === 59; }
    go0() { this.bits = []; this.flares = []; this.fly = []; this.jobs = []; this.dim(); if (this.used) { this.used = false; this.el.getContext("2d").clearRect(0, 0, this.el.width, this.el.height); } }
  }
  // Where the sun is over a place: how high and where (0 north, clockwise), good to a fraction of a degree
  const sunAt = (t, lat, lon) => {
    const R = Math.PI / 180, d = t / 864e5 + 2440587.5 - 2451545, m = R * (357.5291 + 0.98560028 * d), l = m + R * (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 282.9372), e = R * 23.4397, dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.sin(l) * Math.cos(e), Math.cos(l)), H = R * (280.16 + 360.9856235 * d) + R * lon - ra, f = R * lat;
    return { elevation: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)) / R, azimuth: (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f)) / R + 180) % 360 };
  };
  // Animals that were seen outside, drawn like the cats but in another shape
  const BEASTS = [
    [/bird|quail|dove|pigeon|hawk|owl|roadrunner|crow|raven|duck|sparrow|finch|hummingbird|grackle|egret/, null, "bird"], [/lizard|gecko|iguana|toad|frog/, null, "lizard"], [/snake/, null, "snake"],
    [/cat|kitten/, { colors: [[112, 108, 106], [66, 62, 60], [170, 164, 158]], fluff: 0.2, size: 0.95 }], [/coyote|wolf|fox/, { colors: [[164, 136, 104], [106, 84, 64], [214, 196, 170]], fluff: 0.5, size: 1.4, build: 0.95, ears: 1.25 }], [/bobcat|puma|lion/, { coat: "tabby", colors: [[186, 146, 100], [108, 78, 54], [226, 206, 174]], fluff: 0.2, size: 1.4 }],
    [/rabbit|hare|bunny/, { colors: [[158, 136, 112], [112, 94, 78], [226, 216, 202]], fluff: 0.7, size: 0.6, ears: 1.9, build: 1.15 }], [/javelina|pig|boar/, { colors: [[88, 82, 78], [54, 50, 48], [140, 132, 124]], fluff: 0.35, size: 1.25, build: 1.7, ears: 0.7 }], [/raccoon|skunk|opossum|possum|ringtail|badger/, { coat: "tabby", colors: [[104, 102, 104], [38, 36, 38], [220, 220, 218]], fluff: 0.8, size: 1 }], [/squirrel|rat|mouse/, { colors: [[142, 122, 102], [96, 80, 66], [210, 198, 182]], fluff: 0.6, size: 0.5 }],
    [/./, { colors: [[178, 142, 102], [116, 88, 62], [228, 210, 184]], fluff: 0.15, size: 1.3, build: 1.12, ears: 0.9 }],
  ];
  // The year in the yard (map.sky.seasons: true): the crown's color, blossoms, thin: part of the leaves is gone, fall: some come down
  const seasonOf = (d) => { const n = (d.getMonth() + 1) * 100 + d.getDate(); return n >= 215 && n <= 420 ? "spring" : n >= 1110 || n <= 110 ? "fall" : n < 215 ? "winter" : "summer"; };
  const SEASONS = { spring: { tone: [0.62, 0.8, 0.42], bloom: [252, 226, 214] }, summer: { tone: [0.6, 0.72, 0.42] }, fall: { tone: [0.68, 0.68, 0.38], mixed: [0.92, 0.7, 0.3] }, winter: { tone: [0.64, 0.64, 0.42], thin: true } };
  // Nights with many shooting stars, by the evening they start: 3 is the best night
  const SHOWERS = { 102: 1, 103: 3, 421: 1, 422: 2, 504: 1, 505: 2, 730: 1, 811: 2, 812: 3, 813: 1, 1021: 1, 1117: 1, 1212: 1, 1213: 3, 1214: 2, 1222: 1 };
  const showerOn = (d) => { const e = new Date(d.getTime() - 432e5); return SHOWERS[(e.getMonth() + 1) * 100 + e.getDate()] || 0; };
  // What comes and goes around the house, on a canvas of its own under the cats:
  // map.truck: { nose: { file, at }, tail: { file, at } } (the car alone, its front to the house or to the street), drive: [x, y] from its place to the street, glass: { nose, tail } its windshield, plug: [x, y] the charger, port: { nose, tail }, bar: { nose: { front: [[x, y]..], back }, tail } its light bars, back_t: it stands tail in, plug_t: it is plugged in, charge_t: it is charging (light runs down the cable), light, always: true: it is never the one on the house picture }
  // map.wild: { log: a to-do list with JSON { t, sp, cam, cap }, paths: { camera: [[x, y]...] }, guests: { camera: [x, y] } }, map.sway: [[x, y, r]...] what the wind moves, map.strings: [[[x, y]...]...] cords the wind moves, map.heat: [[x, y]...] a slab that shimmers, map.flights: { entity } with attributes planes: [[id, lat, lon, feet, knots, track, type]...] and at: seconds
  class Goings {
    constructor(map, done, rnd = Math.random) { this.m = map; this.c = map.c; this.done = done; this.R = rnd; this.world = {}; this.pic = {}; this.T = { u: null, wait: 0, hold: 0, settle: 0 }; this.beasts = []; this.guests = new Map(); this.passing = []; this.leaves = []; this.stars = []; this.seen = new Map(); this.boxes = []; this.over = []; this.t = 0; }
    // away: the car is not there (or not yet): for the people and the cats. bare: the house's own picture is the one without the car
    get away() { return this.T.u !== null && this.T.u < 1; }
    get bare() { return this.away || Boolean(this.T.u === 1 && (this.T.tail || this.c.truck.always)); }
    set(world, still) {
      this.fresh = true; Object.assign(this.world, world); const T = this.T, home = Boolean(this.world.truck); if (!this.c.truck) return;
      if (T.u === null || still) { const was = T.u, wt = T.tail; T.u = T.goal = home ? 1 : 0; T.tail = home && Boolean(this.world.tail); T.go = T.hold = T.settle = 0; if (was !== null && (was !== T.u || wt !== T.tail)) this.done(); return; }
      if ((home ? 1 : 0) !== T.goal) { T.goal = home ? 1 : 0; T.wait = home ? 0 : 40; T.since = Date.now(); T.hold = 0.9; T.settle = 0; }
      if (T.u === 1 && T.goal === 1 && Boolean(this.world.tail) !== Boolean(T.tail) && !T.go) { T.tail = Boolean(this.world.tail); T.settle = 1.2; this.done(); }
    }
    drive(dt) {
      const T = this.T; if (T.u === null) return false; if (T.settle > 0) { T.settle = Math.max(0, T.settle - dt); return true; } if (T.u === T.goal) return false;
      // Everybody gets in first. The car says that it left before the phones do: as long as somebody who may ride along is still inside, it waits, 200 seconds at most (1.5 in a replay). Then for who is on the way to it
      if (T.goal === 0 && T.u === 1 && !T.go) { const all = ((this.m.men || {}).all || []).filter((q) => (q.k.car || q.k.rides) && q.on); if (all.some((q) => q.leaving) && T.wait > 0) { T.wait -= dt; return true; } if (all.some((q) => !q.leaving && !q.bed) && Date.now() - T.since < (this.world.quick ? 1500 : 200000)) { T.wait = 40; return false; } }
      if (T.u === 1 && T.goal === 0 && !T.go) { T.go = 1; T.ghost = true; T.u = 0.99999; this.done(); return true; } T.go = 1; if (T.hold > 0) { T.hold -= dt; return true; }
      T.u = clamp(T.u + (Math.sign(T.goal - T.u) * dt) / 6.5); if (T.u === T.goal) { T.go = 0; T.hold = 0; if (T.u === 1) { T.settle = 1.4; T.tail = false; T.parked = Date.now(); } else T.tail = false; this.done(); } return true;
    }
    see(x, y) { return this.m.see(x, y).map((v) => clamp(v, 0.2, 1.1)); }
    truck(g) {
      const c = this.c.truck, T = this.T; if (!c || T.u === null) return; const w = this.world, side = T.tail ? "tail" : "nose", p = this.pic[side], P = c[side], [x, y, a, b] = P.at, u = T.u, e = u * u * (3 - 2 * u), dx = c.drive[0] * (1 - e), dy = c.drive[1] * (1 - e), show = u > 0 && (u < 1 || T.tail || c.always || T.settle > 0);
      if (p && show) {
        const L = this.see(x + a / 2 + dx, Math.max(60, y + b + dy - 20)), k = c.light || 0.9, o = u < 1 || T.tail || c.always ? 1 : clamp(T.settle / 0.9), even = (L[0] + L[1] + L[2]) / 3, ink = L.map((v, i) => Math.round(clamp((even + (v - even) * 0.5) * k * (1 + [0, 0.005, 0.03][i] * e) * (w.night ? 0.56 : 1), 0, 1) * 64) * 4 - 1).map((v) => Math.max(0, v)), beside = w.night ? [x - 26, x + a + 22].map((X) => [0.3, 0.55, 0.8].map((q) => this.see(X + dx, Math.max(60, y + b * q + dy)).map((v) => Math.round(v * 12) / 12))) : [], key = `${side} ${ink} ${beside}`;
        // the car in the light of where it stands; made again only when that changes
        if (this.dyeKey !== key) { this.dyeKey = key; const q = (this.dye = this.dye || document.createElement("canvas")); q.width = a; q.height = b; const z = q.getContext("2d"); z.drawImage(p, 0, 0, a, b); z.globalCompositeOperation = "multiply"; z.fillStyle = `rgb(${ink})`; z.fillRect(0, 0, a, b); beside.forEach((l, i) => { // at night: the lamps on either side catch the paint nearest to them
            z.globalCompositeOperation = "lighter"; l.forEach((c, j) => { const q = clamp((c[0] + c[1] + c[2]) / 3 - 0.24), Y = b * [0.3, 0.55, 0.8][j], f = z.createRadialGradient(i ? a : 0, Y, 0, i ? a : 0, Y, a * 0.62); if (!q) return; f.addColorStop(0, `rgba(${[1, 0.8, 0.52].map((m, n) => Math.round(150 * m * c[n]))},${(q * 0.5).toFixed(3)})`); f.addColorStop(1, "rgba(0,0,0,0)"); z.fillStyle = f; z.fillRect(0, 0, a, b); });
          });
          z.globalCompositeOperation = "destination-in"; z.drawImage(p, 0, 0, a, b); z.globalCompositeOperation = "source-over"; }
        // its shadow: dark and tight under the body, softer further out, and a little away from the sun (the rest is under the carport roof)
        const S = (this.m.sky || {}), [sx, sy] = S.off || [0, 0], far = Math.hypot(sx, sy) || 1, lean = Math.min(9, far * 0.12), ax = (sx / far) * lean, ay = (sy / far) * lean; g.save(); g.fillStyle = "#000"; const deep = w.night ? 0.45 : 1; for (let i = 0; i < 7; i++) { const z = 6.5 - i * 2.1, f = i / 6, X = x + 6 - z + dx + ax * (1 - f), Y = y + 6 - z + dy + ay * (1 - f) + 2, A = a - 12 + 2 * z, B = b - 12 + 2 * z; g.globalAlpha = o * deep * (0.03 + 0.017 * i); g.beginPath(); if (g.roundRect) g.roundRect(X, Y, A, B, 24 - i); else g.rect(X, Y, A, B); g.fill(); } g.globalAlpha = o;
        const bars = c.bar && c.bar[side], ends = bars && [bars.front[0][0], bars.front[bars.front.length - 1][0]], front = side === "nose" ? 1 : -1, cx = ends ? (ends[0] + ends[1]) / 2 + dx : x + a / 2 + dx, half = ends ? Math.abs(ends[1] - ends[0]) / 2 - 8 : a * 0.32, fy = side === "nose" ? y + b + dy - 8 : y + dy + 8, by = side === "nose" ? y + dy + 6 : y + b + dy - 6; if (u < 1 && w.night) for (const m of [-1, 1]) { const q = g.createLinearGradient(0, fy, 0, fy + front * 210); q.addColorStop(0, "rgba(255,240,200,.42)"); q.addColorStop(1, "rgba(255,240,200,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(cx + m * half - 8, fy); g.lineTo(cx + m * half + 8, fy); g.lineTo(cx + m * half * 1.38 + 46, fy + front * 210); g.lineTo(cx + m * half * 1.38 - 46, fy + front * 210); g.fill(); }
        g.drawImage(this.dye, x + dx, y + dy, a, b); if (u < 1 && !bars) for (const m of [-1, 1]) { const q = g.createRadialGradient(cx + m * a * 0.4, by, 1, cx + m * a * 0.4, by, 26); q.addColorStop(0, "rgba(255,50,36,.75)"); q.addColorStop(1, "rgba(255,50,36,0)"); g.fillStyle = q; g.fillRect(cx + m * a * 0.4 - 26, by - 26, 52, 52); }
        // light bars across the whole front and back: on while it drives, and until the driver has parked
        const on = u < 1 ? 1 : clamp(T.settle / 0.9); if (bars && on > 0) { g.lineCap = g.lineJoin = "round"; for (const [l, wide, core] of [[bars.front, "255,246,226", "255,255,255"], [bars.back, "255,44,30", "255,120,104"]]) for (const [n, k, o] of [[18, wide, 0.16], [10, wide, 0.3], [3, core, 0.95]]) { g.globalAlpha = on * o * (w.night ? 1 : 0.7); g.strokeStyle = `rgb(${k})`; g.lineWidth = n; g.beginPath(); l.forEach(([p, q], i) => g[i ? "lineTo" : "moveTo"](p + dx, q + dy)); g.stroke(); } }
        g.restore(); this.box(x + dx - 60, y + dy - 230, a + 120, b + 460);
      }
      if (u !== 1) return;
      if (w.frost && c.glass) { const G = c.glass[side], xs = G.map((q) => q[0]), ys = G.map((q) => q[1]), L = this.see(...G[0]), l = clamp((L[0] + L[1] + L[2]) / 3, 0.35, 1), [a0, b0] = [Math.min(...xs), Math.min(...ys)]; g.save(); g.beginPath(); G.forEach((q, i) => g[i ? "lineTo" : "moveTo"](...q)); g.closePath(); g.clip(); g.fillStyle = `rgba(${[222, 236, 250].map((v) => Math.round(v * l))},.62)`; g.fillRect(a0, b0, 200, 120); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; g.strokeStyle = `rgba(255,255,255,${0.75 * l})`; g.lineWidth = 0.8; for (let i = 0; i < 46; i++) { const X = a0 + rnd() * (Math.max(...xs) - a0), Y = b0 + rnd() * (Math.max(...ys) - b0), z = rnd() * 3, n = 2 + rnd() * 4; g.beginPath(); for (let j = 0; j < 3; j++) { const v = z + (j * Math.PI) / 3; g.moveTo(X - Math.cos(v) * n, Y - Math.sin(v) * n); g.lineTo(X + Math.cos(v) * n, Y + Math.sin(v) * n); } g.stroke(); } g.restore(); this.box(a0 - 2, b0 - 2, 204, 124); }
      if (w.plug && c.plug) this.wire(g, c.plug, c.port[side]);
    }
    // The charging cable: a box on the wall, the cable hanging from it, and at the car an open flap with the handle plugged in
    wire(g, [ax, ay], [bx, by]) {
      const far = Math.abs(bx - ax) > 90, m = far ? -1 : 1, L = this.see(ax, ay), P = this.see(bx + m * 14, by), ink = (v, l = P) => `rgb(${v.map((q, i) => Math.round(clamp(q * l[i], 0, 255)))})`, ex = bx + m * 23, ey = by - 2, K = far ? [ax - 20, by - 70, ex - 30, ey - 74] : [ax + 1, ay + 58, ex + 22, ey + 13];
      const path = (o) => { g.beginPath(); g.moveTo(ax, ay + 5 + o); g.bezierCurveTo(K[0], K[1] + o, K[2], K[3] + o, ex, ey + o); g.stroke(); }, slab = (x, y, a, b, r, f) => { g.fillStyle = f; g.beginPath(); if (g.roundRect) g.roundRect(x, y, a, b, r); else g.rect(x, y, a, b); g.fill(); };
      g.save(); g.lineCap = "round"; g.strokeStyle = "rgba(0,0,0,.16)"; g.lineWidth = 7; path(4); g.strokeStyle = "rgba(0,0,0,.24)"; g.lineWidth = 4; path(3.5); g.strokeStyle = ink([22, 23, 26], L); g.lineWidth = 4; path(0); g.strokeStyle = ink([92, 96, 104], L); g.lineWidth = 1; path(-1);
      // the box on the wall
      slab(ax - 7, ay - 12, 16, 22, 4, "rgba(0,0,0,.3)"); slab(ax - 8, ay - 14, 16, 22, 4, ink([232, 234, 238], L)); slab(ax - 5.6, ay - 11.6, 11.2, 13, 2.4, ink([44, 47, 54], L)); slab(ax - 2.6, ay + 3, 5.2, 6, 2, ink([30, 31, 35], L));
      // the car: the flap folded open above the socket, the socket, and the handle with its grip
      g.translate(bx, by); g.scale(m, 1); slab(-4, -7, 9, 14, 2.5, ink([26, 27, 31])); g.fillStyle = ink([150, 152, 160]); g.beginPath(); g.moveTo(-3, -8); g.lineTo(4, -8); g.lineTo(9, -17); g.lineTo(0, -17); g.closePath(); g.fill(); g.fillStyle = ink([96, 98, 106]); g.beginPath(); g.moveTo(4, -8); g.lineTo(9, -17); g.lineTo(10.4, -16); g.lineTo(5.4, -7.4); g.closePath(); g.fill();
      g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(14, 6, 12, 3.4, 0, 0, TAU); g.fill(); slab(1, -4, 7, 8, 1.6, ink([70, 73, 80])); g.fillStyle = ink([32, 33, 38]); g.beginPath(); g.moveTo(6.5, -5); g.lineTo(13, -5); g.quadraticCurveTo(20, -5, 24, -4); g.lineTo(24, 0.2); g.quadraticCurveTo(17, 1.5, 13, 5); g.lineTo(6.5, 5); g.closePath(); g.fill(); g.strokeStyle = ink([118, 122, 132]); g.lineWidth = 1; g.beginPath(); g.moveTo(7.5, -3.8); g.lineTo(13, -3.8); g.quadraticCurveTo(19, -3.8, 23, -3); g.stroke(); slab(9, -1.6, 4, 2.6, 1.2, ink([196, 200, 208]));
      g.restore(); this.cable = [ax, ay + 5, ...K, ex, ey, bx + m * 1, by]; this.box(Math.min(ax, bx) - 60, Math.min(ay, by) - 90, Math.abs(ax - bx) + 120, Math.abs(ay - by) + 180);
    }
    // Charging: pulses of blue light run down the cable from the charger to the car, its port glows as each one comes in
    current(g, [x0, y0, x1, y1, x2, y2, x3, y3, x4 = x3, y4 = y3], t) {
      const on = (u) => { const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; return [a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3]; }, dot = (x, y, n, k, o) => { g.globalAlpha = o; g.fillStyle = k; g.beginPath(); g.ellipse(x, y, n, n, 0, 0, Math.PI * 2); g.fill(); };
      let far = 0, was = [x0, y0]; for (let i = 1; i <= 16; i++) { const q = on(i / 16); far += Math.hypot(q[0] - was[0], q[1] - was[1]); was = q; }
      const gap = 78, lead = (t * 62) % gap, tail = 30; let hit = 0;
      for (let at = lead; at < far + tail; at += gap) { for (let i = 9; i >= 0; i--) { const u = (at - (i * tail) / 10) / far; if (u < 0 || u > 1) continue; const [x, y] = on(u), k = 1 - i / 10; if (i % 3 === 0) dot(x, y, 4 + 4 * k, "rgb(40,140,255)", 0.16 * k); dot(x, y, 1.2 + 1.4 * k, i ? "rgb(70,170,255)" : "rgb(214,240,255)", 0.25 + 0.7 * k); } if (at > far - 14) hit = Math.max(hit, 1 - Math.abs(at - far) / tail); }
const h = clamp(hit), bar = (a, b, k, o) => { g.globalAlpha = o; g.fillStyle = k; g.beginPath(); g.ellipse(x4, y4, a, b, 0, 0, Math.PI * 2); g.fill(); }; bar(7, 11, "rgb(40,140,255)", 0.1 + 0.16 * h); bar(4, 8.5, "rgb(70,170,255)", 0.16 + 0.3 * h); bar(1.3, 5.6, "rgb(190,228,255)", 0.7 + 0.3 * h); dot(x0, y0 - 12, 1.8, "rgb(90,180,255)", 0.95); g.globalAlpha = 1;
    }
    get flows() { return Boolean(this.world.charge && this.world.plug && this.T.u === 1 && this.cable); }
    box(...b) { this.boxes.push(b); }
    // Somebody saw an animal: it wanders along that side of the yard and is gone
    animal(sp, cam, cap = "") {
      const P = ((this.c.wild || {}).paths || {})[cam]; if (!P || this.beasts.length > 3) return null; const say = `${sp} ${cap}`.toLowerCase(), [, look, kind] = BEASTS.find(([r]) => r.test(String(sp).toLowerCase())), tone = /black/.test(say) ? [[44, 42, 44], [26, 25, 27], [92, 88, 88]] : /orange|ginger/.test(say) ? [[212, 142, 78], [160, 90, 44], [244, 226, 198]] : /white/.test(say) ? [[228, 224, 216], [184, 178, 168], [246, 244, 240]] : /gr[ae]y/.test(say) ? [[128, 130, 136], [82, 84, 92], [190, 190, 192]] : null, way = this.R() < 0.5 ? P : [...P].reverse();
      const b = { kind: kind || "cat", look: look ? new Cat({ ...look, ...(tone ? { colors: tone } : {}) }, 9) : null, x: way[0][0], y: way[0][1], a: 0, path: way.slice(1), step: 0, rest: 0, t: 0, fade: 0, pace: kind === "bird" ? 34 : /rabbit|squirrel/.test(say) ? 60 : 40 }; this.beasts.push(b); return b;
    }
    // cams: the cameras that see a person just now
    guest(cams) { const G = (this.c.wild || {}).guests || {}; for (const n of cams) if (G[n] && !this.guests.has(n)) this.guests.set(n, { at: G[n], fade: 0, t: this.R() * 9 }); for (const [n, q] of this.guests) q.here = cams.includes(n); }
    living(dt, g) {
      for (const b of this.beasts) {
        b.t += dt; if (b.rest > 0) b.rest -= dt; else if (b.path.length) { const [x, y] = b.path[0], d = Math.hypot(x - b.x, y - b.y), go = b.pace * dt; b.a += turn(b.a, Math.atan2(y - b.y, x - b.x)) * clamp(dt * 6); if (d <= go + 1) { b.path.shift(); if (b.path.length && this.R() < 0.7) b.rest = 3 + this.R() * 7; } else { b.x += ((x - b.x) / d) * go; b.y += ((y - b.y) / d) * go; b.step += go * 0.32; } } else b.gone = true;
        b.fade = clamp(b.fade + dt * (b.gone ? -1.2 : 1.2)); const L = this.see(b.x, b.y), sun = this.m.sunOn(b.x, b.y), move = b.rest > 0 || b.gone ? 0 : 1; g.globalAlpha = b.fade;
        if (b.look) b.look.draw(g, move ? { x: b.x, y: b.y, a: b.a, walk: 1, step: b.step, tail: [Math.sin(b.step * 0.35) * 0.5, Math.sin(b.t) * 0.6], head: 0 } : { x: b.x, y: b.y, a: b.a, len: 0.9, head: Math.sin(b.t * 1.4) * 0.6, tail: [0.6, Math.sin(b.t * 2)] }, L, sun); else this.small(g, b, L, move);
        g.globalAlpha = 1; this.box(b.x - 80, b.y - 80, 160, 160);
      }
      this.beasts = this.beasts.filter((b) => !(b.gone && b.fade <= 0));
      for (const [n, q] of this.guests) { q.t += dt; q.fade = clamp(q.fade + dt * (q.here ? 0.8 : -0.8)); if (!q.here && q.fade <= 0) { this.guests.delete(n); continue; } this.gray = this.gray || new Person({ size: 0.9, skin: [150, 154, 162], hair: [[108, 112, 120], "side"], top: [122, 126, 136], bottom: [92, 96, 106], shoes: [70, 73, 80] }); g.globalAlpha = q.fade * 0.92; const [x, y] = q.at; this.gray.draw(g, { x, y, t: q.t, act: "stand", turn: 0, back: true, sun: this.m.sunOn(x, y) }, this.see(x, y).map((v) => clamp(v, 0.6, 1.06))); g.globalAlpha = 1; this.box(x - 90, y - 120, 180, 220); }
    }
    small(g, b, L, move) {
      const ink = (c) => `rgb(${c.map((v, i) => Math.round(clamp(v * L[i], 0, 255)))})`, el = (x, y, r, s, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, s, a, 0, TAU); g.fill(); }, w = Math.sin(b.step * 1.6); g.save(); g.translate(b.x, b.y); el(2, 4, 12, 6, "rgba(0,0,0,.28)", b.a); g.rotate(b.a);
      if (b.kind === "bird") { const peck = !move && b.t % 2 < 0.4 ? 3 : 0; el(-13, 0, 7, 2.6, ink([88, 78, 72])); el(-1, 0, 9.5, 6, ink([140, 126, 116])); el(-2, 0, 7, 4, ink([116, 102, 94])); el(9 + peck, w * 0.8, 3.9, 3.5, ink([128, 114, 106])); g.fillStyle = ink([222, 170, 70]); g.beginPath(); g.moveTo(12 + peck, -1.2); g.lineTo(16.5 + peck, 0); g.lineTo(12 + peck, 1.2); g.fill(); }
      else if (b.kind === "snake") { g.lineCap = "round"; for (const [z, c] of [[5, [122, 98, 66]], [2, [176, 150, 108]]]) { g.strokeStyle = ink(c); g.lineWidth = z; g.beginPath(); for (let i = 0; i <= 18; i++) g.lineTo(20 - i * 3, Math.sin(i * 0.75 + b.step) * 6 * Math.min(1, i / 4)); g.stroke(); } el(22, 0, 4.4, 3.2, ink([122, 98, 66])); }
      else { g.strokeStyle = ink([116, 104, 82]); g.lineWidth = 2; g.lineCap = "round"; for (const [x, m] of [[5, 1], [5, -1], [-5, 1], [-5, -1]]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * m * 2, m * 7); g.stroke(); } g.lineWidth = 3; g.beginPath(); g.moveTo(-7, 0); g.quadraticCurveTo(-15, w * 4, -23, -w * 4); g.stroke(); el(0, 0, 9, 3.8, ink([138, 124, 98])); el(10, 0, 4.2, 3, ink([138, 124, 98])); }
      g.restore();
    }
    // A plane that passes close by, at the moment it does: its shadow by day, its lights at night
    planes(dt, g) {
      const W = this.world, [w, h] = this.c.size, now = Date.now() / 1000;
      if (W.here && W.planes && W.planes.length) for (const [id, lat, lon, , kt, track, type] of W.planes) {
        if (!(kt > 30) || now - (this.seen.get(id) || 0) < 600) continue; const X = (lon - W.here[1]) * 60 * Math.cos((W.here[0] * Math.PI) / 180), Y = (lat - W.here[0]) * 60, a = (track * Math.PI) / 180, vx = Math.sin(a), vy = Math.cos(a), s = -(X * vx + Y * vy), late = now - W.planesAt - (s / kt) * 3600, miss = X * vy - Y * vx; if (late < 0 || late > 6 || Math.abs(miss) > 1.6) continue;
        this.seen.set(id, now); const big = /^(A3|A2|B7|B3|BCS|E1|E7|CRJ|MD|C17|C5|K35|A19|A20|A21)/.test(type || ""), heli = /^(H|EC|AS3|AS5|R22|R44|R66|B06|B40|B4|S76|UH|A10[0-9])/.test(type || ""), side = clamp(miss * 260, -330, 330), dx = vx, dy = -vy; this.passing.push({ x: w / 2 - dx * 1000 + dy * -side, y: h / 2 - dy * 1000 + dx * side, dx, dy, t: 0, s: big ? 1.5 : heli ? 0.75 : 0.8, heli }); }
      for (const p of this.passing) {
        p.t += dt; const v = 240 * dt; p.x += p.dx * v; p.y += p.dy * v; g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.dy, p.dx)); g.scale(p.s, p.s);
        if (W.night) { const on = Math.sin(p.t * 7) > 0.55, dot = (x, y, c, r) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }; dot(0, -46, "rgba(255,70,60,.9)", 9); dot(0, 46, "rgba(80,255,130,.9)", 9); if (on) dot(-6, 0, "rgba(255,255,255,.95)", 17); }
        else { g.globalAlpha = 0.1 + 0.2 * (W.sun || 0); g.fillStyle = "#0a0f1c"; g.beginPath(); if (p.heli) { g.ellipse(6, 0, 20, 9, 0, 0, TAU); g.rect(-46, -2, 40, 4); g.rect(-50, -9, 5, 18); g.fill(); g.globalAlpha *= 0.55; g.beginPath(); g.arc(4, 0, 44, 0, TAU); g.fill(); } else { g.moveTo(62, 0); g.quadraticCurveTo(52, -7, 34, -7); g.lineTo(18, -7); g.lineTo(-14, -60); g.lineTo(-26, -60); g.lineTo(-10, -7); g.lineTo(-42, -5); g.lineTo(-56, -22); g.lineTo(-64, -22); g.lineTo(-57, 0); g.lineTo(-64, 22); g.lineTo(-56, 22); g.lineTo(-42, 5); g.lineTo(-10, 7); g.lineTo(-26, 60); g.lineTo(-14, 60); g.lineTo(18, 7); g.lineTo(34, 7); g.quadraticCurveTo(52, 7, 62, 0); g.fill(); } }
        g.restore(); this.box(p.x - 110, p.y - 110, 220, 220);
      }
      this.passing = this.passing.filter((p) => p.t < 8.5);
    }
    // The wind in the tree, the plants and the cords, and hot air over the slab: the house's own picture, row by row a little to the side
    bend(g, x, y, w, h, clip, row) {
      const src = this.m.els[0], [W, H] = this.c.size; x = Math.round(x); y = Math.round(y); g.save(); g.beginPath(); clip(g); g.clip(); for (let j = Math.max(0, -y); j < h && y + j < H; j += 3) { const s = row(j / h, y + j), X = Math.max(0, x), n = Math.min(W, x + w) - X; if (n > 0) g.drawImage(src, X, y + j, n, Math.min(3, H - y - j), X + s, y + j, n, Math.min(3, H - y - j)); } g.restore(); this.box(x - 8, y - 2, w + 16, h + 4);
    }
    air(g) {
      const W = this.world, t = this.t, k = clamp(((W.wind || 0) - 6) / 24), gust = 0.6 + 0.4 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1);
      if (k > 0) {
        for (const [x, y, r] of this.c.sway || []) this.bend(g, x - r, y - r, 2 * r, 2 * r, (q) => q.arc(x, y, r * 0.96, 0, TAU), (u, Y) => (1.2 + r * 0.045) * (0.35 + k) * gust * Math.sin(u * Math.PI) * Math.sin(t * (2.2 + 26 / (r + 10)) + Y * 0.035 + x));
        for (const P of this.c.strings || []) { const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), x = Math.min(...xs) - 9, y = Math.min(...ys), w = Math.max(...xs) - x + 9, h = Math.max(...ys) - y; this.bend(g, x, y, w, h, (q) => { P.forEach(([a, b], i) => { if (!i) return; const [c, d] = P[i - 1], n = Math.hypot(a - c, b - d) || 1, u = (-(b - d) / n) * 8, v = ((a - c) / n) * 8; q.moveTo(c + u, d + v); q.lineTo(a + u, b + v); q.lineTo(a - u, b - v); q.lineTo(c - u, d - v); q.closePath(); }); }, (u, Y) => (1 + 2.4 * k) * gust * Math.sin(t * 2.6 + Y * 0.03)); }
      }
      if (W.hot && this.c.heat) { const P = this.c.heat, xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), x = Math.min(...xs), y = Math.min(...ys); this.bend(g, x, y, Math.max(...xs) - x, Math.max(...ys) - y, (q) => { P.forEach(([a, b], i) => q[i ? "lineTo" : "moveTo"](a, b)); q.closePath(); }, (u, Y) => Math.sin(Y * 0.16 - t * 5.2) * 1.25 + Math.sin(Y * 0.05 - t * 2.1) * 0.9); }
    }
    // After rain, when the sun is back: a rainbow on the side away from the sun
    rainbow(g) {
      const k = this.world.bow || 0, s = this.world.sunAt; if (!(k > 0) || !s) return; const [w, h] = this.c.size, a = Math.atan2(-s[1], -s[0]), x = w / 2, y = h / 2, R = Math.min(w, h) * 0.47; g.save(); g.lineWidth = 7.5;
      ["255,70,60", "255,150,50", "255,226,70", "80,210,100", "70,150,255", "140,90,230"].forEach((c, i) => { for (let j = -12; j < 12; j++) { g.strokeStyle = `rgba(${c},${(0.3 * k * Math.cos(((j + 0.5) / 12) * (Math.PI / 2))).toFixed(3)})`; g.beginPath(); g.arc(x, y, R - i * 7, a + j * 0.1, a + (j + 1) * 0.1); g.stroke(); } }); g.restore(); this.box(0, 0, w, h);
    }
    // Blossoms on the porch plants in spring; in late fall now and then a leaf comes off the tree
    season(dt, g) {
      const S = this.world.season, trees = (this.c.sky || {}).trees || [], ink = (c, L) => `rgb(${c.map((v, i) => Math.round(clamp(v * L[i], 0, 255)))})`;
      if (S === "spring") for (const [x, y, r] of this.c.sway || []) { if (r > 60) continue; const L = this.see(x, y); for (let i = 0; i < 7; i++) { const a = i * 2.4 + x, d = r * 0.62 * Math.sqrt((i + 0.6) / 7), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; g.fillStyle = ink([[255, 140, 170], [255, 214, 92], [250, 244, 250]][i % 3], L); for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(X + Math.cos(j * 1.257) * 2.3, Y + Math.sin(j * 1.257) * 2.3, 1.7, 0, TAU); g.fill(); } g.fillStyle = ink([255, 190, 60], L); g.beginPath(); g.arc(X, Y, 1.4, 0, TAU); g.fill(); } this.box(x - r, y - r, 2 * r, 2 * r); }
      if (S === "fall" && trees.length) { this.nextLeaf = (this.nextLeaf === undefined ? 4 : this.nextLeaf) - dt; if (this.nextLeaf <= 0 && this.leaves.length < 7) { this.nextLeaf = (8 + this.R() * 26) / (1 + (this.world.wind || 0) / 12); const [x, y, r] = trees[0], a = Math.PI * (0.55 + this.R() * 0.4), d = r * (0.6 + this.R() * 0.35); this.leaves.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, a: this.R() * 6, t: 0, fall: 3 + this.R() * 2.5, side: -0.3 - this.R(), c: [[206, 150, 62], [184, 112, 46], [170, 150, 70]][Math.floor(this.R() * 3)] }); } }
      for (const l of this.leaves) { l.t += dt; const u = l.t < l.fall; if (u) { l.x += (l.side * 9 + Math.sin(l.t * 3) * 16) * dt; l.y += 22 * dt; l.a += Math.cos(l.t * 3) * 2.4 * dt; } const o = clamp((l.fall + 40 - l.t) / 6), L = this.see(l.x, l.y); g.save(); g.translate(l.x, l.y); g.rotate(l.a); g.globalAlpha = o; g.fillStyle = ink(l.c, L); g.beginPath(); g.ellipse(0, 0, 5, u ? 1.2 + 1.4 * Math.abs(Math.sin(l.t * 4)) : 2.5, 0, 0, TAU); g.fill(); g.strokeStyle = ink(l.c.map((v) => v * 0.65), L); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-5, 0); g.lineTo(6.5, 0); g.stroke(); g.restore(); this.box(l.x - 12, l.y - 12, 24, 24); }
      this.leaves = this.leaves.filter((l) => l.t < l.fall + 40);
    }
    // Shooting stars over the yard on the nights that have them
    meteors(dt, g) {
      const n = this.world.night && this.world.clear ? this.world.shower || 0 : 0, [w, h] = this.c.size; if (n) { this.nextStar = (this.nextStar === undefined ? 3 : this.nextStar) - dt; if (this.nextStar <= 0) { this.nextStar = (10 + this.R() * 40) / n; const a = 2.2 + (this.R() - 0.5) * 0.5, top = this.R() < 0.5; this.stars.push({ x: top ? w * (0.35 + this.R() * 0.65) : w * (0.9 + this.R() * 0.1), y: top ? h * (0.03 + this.R() * 0.05) : h * (0.1 + this.R() * 0.7), dx: Math.cos(a), dy: Math.sin(a), t: 0, len: 110 + this.R() * 130, big: this.R() < 0.2 }); } }
      if (!this.stars.length) return; g.save(); g.beginPath(); g.rect(0, 0, w, h); const H = (this.c.sky || {}).house; if (H) { H.forEach((q, i) => g[i ? "lineTo" : "moveTo"](...q)); g.closePath(); g.clip("evenodd"); } g.lineCap = "round";
      for (const m of this.stars) { m.t += dt; const u = m.t / 0.9, d = m.len * 2 * u, x = m.x + m.dx * d, y = m.y + m.dy * d, o = Math.sin(Math.PI * clamp(u)), b = m.len * Math.min(1, u * 2), q = g.createLinearGradient(x, y, x - m.dx * b, y - m.dy * b); q.addColorStop(0, `rgba(240,248,255,${(0.95 * o).toFixed(3)})`); q.addColorStop(1, "rgba(150,190,255,0)"); g.strokeStyle = q; g.lineWidth = m.big ? 4 : 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - m.dx * b, y - m.dy * b); g.stroke(); this.box(Math.min(x, x - m.dx * b) - 8, Math.min(y, y - m.dy * b) - 8, Math.abs(m.dx * b) + 16, Math.abs(m.dy * b) + 16); }
      g.restore(); this.stars = this.stars.filter((m) => m.t < 0.9);
    }
    // One picture; gives back how long until the next. far: a second canvas for what moves fast (visitors, animals, planes, shooting stars): the car, the plants and the string lights under them then keep their own slow pace
    step(dt, g, far = null) {
      this.t += dt; this.due = (this.due || 0) + dt; const W = this.world, goes = this.drive(dt), windy = ((W.wind || 0) > 6 && Boolean(this.c.sway || this.c.strings)) || Boolean(W.hot && this.c.heat), falls = () => this.leaves.some((l) => l.t < l.fall), fast = this.beasts.length || this.guests.size || this.passing.length || this.stars.length;
      if (!far) for (const b of this.over) g.clearRect(...b);
      if (!far || !fast || goes || this.went || this.fresh || this.due >= (windy || falls() ? 0.12 : 0.95)) {
        const d = this.due; this.due = 0; this.fresh = false; for (const b of this.boxes) g.clearRect(...b); this.boxes = []; if (windy) this.air(g); this.season(d, g); this.truck(g); this.rainbow(g);
      }
      this.went = goes; const under = this.boxes, top = far || g; if (far) for (const b of this.over) top.clearRect(...b); this.boxes = []; this.living(dt, top); this.planes(dt, top); this.meteors(dt, top); this.over = this.boxes; this.boxes = under;
      return this.stars.length ? 40 : goes || this.beasts.length || this.passing.length || [...this.guests.values()].some((q) => !q.here || q.fade < 1) ? 66 : windy || falls() ? 125 : this.guests.size ? 200 : 1000;
    }
  }
  // What lies on the floors, under everybody: the vacuum's stripes on the carpet, and patches of sun behind the windows. At half the size
  // map.floor: { mask: file (where there is carpet), hours: 3, area_t: template with the area cleaned this time (then rooms it only drives through stay plain), windows: [{ a: [x, y], b: [x, y] on the floor below the window, in: [x, y] into the room }] }
  class Floors {
    constructor(map) { this.m = map; this.c = map.c.floor; this.done = {}; try { this.done = JSON.parse(localStorage.getItem("wall-vacuumed") || "{}") || {}; } catch (e) { this.done = {}; } }
    // rooms: [{ clean, points }] of the vacuum's plan; here: the one it is in now; area: how much it has cleaned this time. A room it only drives through does not count: the area has to grow while it is there
    clean(here, rooms, now = Date.now(), area = null) {
      this.rooms = rooms; if (area !== null) { const a = parseFloat(area), v = this.visit; if (!here) { this.visit = null; return; } if (!v || v.here !== here) this.visit = { here, a: isFinite(a) ? a : null, grown: 0, since: now }; else if (isFinite(a)) { if (v.a !== null && a > v.a) v.grown += a - v.a; v.a = a; } const q = this.visit; if (q.grown < 0.6) return; if (!q.told) { q.told = true; const r = this.done[here]; this.done[here] = { from: r && q.since - r.to < 3e5 ? r.from : q.since, to: now }; } }
      if (here) { const r = this.done[here] || {}; this.done[here] = { from: r.to && now - r.to < 3e5 ? r.from : now, to: now }; try { localStorage.setItem("wall-vacuumed", JSON.stringify(this.done)); } catch (e) { /* it only forgets sooner */ } }
    }
    // Patches of sun: from a window the light falls the way the shadows do. [[points], [middle]]
    patches(sky) {
      if (!sky || !(sky.k > 0.35)) return []; const [ox, oy] = sky.off, n = Math.hypot(ox, oy) || 1; return (this.c.windows || []).filter((w) => (ox * w.in[0] + oy * w.in[1]) / n > 0.25).map(({ a, b }) => { const p = [0.18, 0.95].map((k) => [ox * k, oy * k]), P = [[a[0] + p[0][0], a[1] + p[0][1]], [b[0] + p[0][0], b[1] + p[0][1]], [b[0] + p[1][0], b[1] + p[1][1]], [a[0] + p[1][0], a[1] + p[1][1]]]; return [P, [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2]]; });
    }
    carpet(x, y) { const m = this.mask; return Boolean(m && x >= 0 && y >= 0 && x < m.w && y < m.h && m.a[Math.floor(y / 2) * (m.w / 2) + Math.floor(x / 2)] > 128); }
    draw(g, sky, now = Date.now()) {
      const m = this.mask; if (!m) return; const hours = this.c.hours || 3, live = Object.entries(this.done).map(([k, r]) => [k, r, clamp(1 - (now - r.to) / 36e5 / hours)]).filter((x) => x[2] > 0), sun = this.patches(sky), key = JSON.stringify([live.map(([k, r, f]) => [k, Math.round(f * 20), Math.round((r.to - r.from) / 2e4)]), sun.map((p) => p[1].map(Math.round)), sky && sky.k]); if (key === this.key) return; this.key = key;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, m.w, m.h); g.setTransform(0.5, 0, 0, 0.5, 0, 0);
      for (const [k, r, f] of live) { const q = (this.rooms || []).find((x) => String(x.clean).toLowerCase() === k); if (!q) continue; const P = q.points, xs = P.map((z) => z[0]), ys = P.map((z) => z[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, tall = h > w, part = clamp(0.12 + (r.to - r.from) / 42e4); g.save(); g.beginPath(); P.forEach((z, i) => g[i ? "lineTo" : "moveTo"](...z)); g.closePath(); g.clip(); const L = tall ? w : h, Z = 17; for (let i = 0; i * Z < L * part; i++) { g.fillStyle = i % 2 ? `rgba(255,248,232,${0.15 * f})` : `rgba(0,0,0,${0.15 * f})`; if (tall) g.fillRect(x0 + i * Z, y0, Z, h); else g.fillRect(x0, y0 + i * Z, w, Z); } g.restore(); }
      for (const [P] of sun) { g.fillStyle = `rgba(255,222,150,${0.3 * sky.k})`; g.beginPath(); P.forEach((z, i) => g[i ? "lineTo" : "moveTo"](...z)); g.closePath(); g.fill(); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(m.img, 0, 0, m.w / 2, m.h / 2); g.globalCompositeOperation = "source-over";
    }
  }
  class HouseMap {
    constructor(c, hass, done) { this.c = c; this.hass = hass; this.done = done; this.els = [Object.assign(document.createElement("canvas"), { width: c.size[0], height: c.size[1] })]; if (c.sky) this.els.push(Object.assign(document.createElement("canvas"), { className: "fx", width: c.size[0] >> 1, height: c.size[1] >> 1 })); if (c.cats) this.els.splice(1, 0, (this.catEl = Object.assign(document.createElement("canvas"), { className: "cats", width: c.size[0], height: c.size[1] }))); this.fxEl = c.sky ? this.els[this.els.length - 1] : null; if (c.truck || c.wild || c.sway || c.flights) this.els.splice(1, 0, (this.goEl = Object.assign(document.createElement("canvas"), { className: "goings", width: c.size[0], height: c.size[1] }))); if (this.goEl) { this.els.splice(2, 0, (this.farEl = Object.assign(document.createElement("canvas"), { className: "far", width: c.size[0], height: c.size[1] }))); this.farEl.style.display = "none"; } if (c.truck && c.truck.charge_t) this.els.splice(2, 0, (this.flowEl = Object.assign(document.createElement("canvas"), { className: "flow", width: 1, height: 1 }))); if (c.floor) this.els.splice(1, 0, (this.floorEl = Object.assign(document.createElement("canvas"), { className: "floor", width: c.size[0] >> 1, height: Math.ceil(c.size[1] / 2) }))); if (c.people) { this.folkEl = Object.assign(document.createElement("canvas"), { className: "folk", width: c.size[0], height: c.size[1] }); const i = this.els.indexOf(this.fxEl); this.els.splice(i < 0 ? this.els.length : i, 0, this.folkEl); } if (c.fest) { this.festEl = Object.assign(document.createElement("canvas"), { className: "fest", width: Math.round(c.size[0] * 0.75), height: Math.round(c.size[1] * 0.75) }); this.els.push(this.festEl); } }
    // Where the ground is (0 yard, 1 under a roof, 2 house), soft copies of the house, the roofs and the trees for their shadows (a quarter of the size), and gravel
    ground() {
      const [w, h] = this.c.size, c = this.c.sky, zone = new Uint8Array(w * h), W = Math.ceil(w / 4), H = Math.ceil(h / 4), roofs = [c.carport, ...(c.roofs || [])].filter(Boolean);
      const fill = (P, f) => { const Y = P.map((q) => q[1]); for (let y = Math.max(0, Math.floor(Math.min(...Y))); y < Math.min(h, Math.max(...Y) + 1); y++) { const v = y + 0.5, X = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], d = P[j]; if (a[1] > v !== d[1] > v) X.push(((d[0] - a[0]) * (v - a[1])) / (d[1] - a[1]) + a[0]); } X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let x = Math.max(0, Math.ceil(X[k] - 0.5)), e = Math.min(w, X[k + 1] - 0.5); x < e; x++) f(y * w + x); } }; // row by row, between the edges
      for (const P of roofs) fill(P, (n) => { zone[n] = 1; }); fill(c.house, (n) => { zone[n] = 2; }); const park = (this.c.people || {}).trailer, low = park ? new Float32Array(W * H) : null; if (park) { const [[ax, ay], [bx, by]] = park.foot; for (let y = Math.max(0, Math.ceil(ay / 4)); y < Math.min(H, by / 4); y++) for (let x = 0; x < Math.min(W, (ax + 16 + ((bx - ax) * (y * 4 - ay)) / (by - ay)) / 4); x++) low[y * W + x] = 1; }
      const blur = (a, r) => { for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0; for (let k = -r; k <= r; k++) { const i = x + k * dx, j = y + k * dy; if (i >= 0 && j >= 0 && i < W && j < H) t += a[j * W + i]; } o[y * W + x] = t / (2 * r + 1); } a = o; } return a; };
      const small = (z) => { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = zone[Math.min(h - 1, y * 4) * w + Math.min(w - 1, x * 4)] === z ? 1 : 0; return o; };
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      // gravel: fine grain, wide soft patches, some stones. 128 is plain ground
      const raw = Float32Array.from({ length: 65536 }, rnd), tex = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) { const r0 = (y & 255) << 8, r1 = ((y + 1) & 255) << 8, sy = 2 * Math.sin(y * 0.007); for (let x = 0, n = y * w; x < w; x++, n++) { if (zone[n] === 2) continue; const a = x & 255, b = (x + 1) & 255, q = raw[r0 + a]; tex[n] = 128 + (q - 0.5) * 20 + (q + raw[r0 + b] + raw[r1 + a] + raw[r1 + b] - 2) * 9 + Math.sin(x * 0.011 + sy) * 4 + Math.sin(y * 0.017 + x * 0.004) * 3; } }
      for (let i = 0; i < 420; i++) { const X = Math.floor(rnd() * w), Y = Math.floor(rnd() * h), r = 1 + rnd() * rnd() * 3.4, t = rnd() * 34 - 8; for (let y = -4; y <= 5; y++) for (let x = -4; x <= 4; x++) { const a = X + x, b = Y + y; if (a < 0 || b < 0 || a >= w || b >= h) continue; const d = Math.hypot(x, y * 1.2); if (d <= r) tex[b * w + a] = clamp(138 + t - y * 5, 60, 200); else if (Math.hypot(x, (y - 1.5) * 1.2) <= r) tex[b * w + a] = 92; } }
      // crowns: many small leaf clusters with gaps between them, lighter toward the middle
      // leaf: how light, cover: how much of the spot a leaf covers, kind: a number per leaf that picks its color in spring and fall
      const trees = c.trees || [], [leaf, cover, kind] = [0, 1, 2].map(() => (trees.length ? new Uint8Array(w * h) : null)), shade = new Float32Array(W * H);
      for (const [tx, ty, r] of trees) {
        for (let y = Math.max(0, Math.floor((ty - r) / 4)); y < Math.min(H, (ty + r) / 4); y++) for (let x = Math.max(0, Math.floor((tx - r) / 4)); x < Math.min(W, (tx + r) / 4); x++) { const d = Math.hypot(x * 4 - tx, y * 4 - ty) / r; if (d < 1) shade[y * W + x] = Math.max(shade[y * W + x], (rnd() > 0.34 ? 1 : 0.15) * clamp((1 - d) * 4)); }
        // round clumps, the low ones at the rim first, the high ones in the middle last; each is a heap of small pointed leaves, lit from the upper left
        const lumps = Array.from({ length: 24 }, (_, i) => { const a = i * 2.4 + rnd() * 0.5, d = Math.sqrt((i + 0.5) / 24) * r * 0.8; return [tx + Math.cos(a) * d, ty + Math.sin(a) * d, r * (0.17 + rnd() * 0.11), d / r]; }).sort((p, q) => q[3] - p[3]);
        const put = (X, Y, a, L, B, v, t) => { const ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(L + 1); for (let y = Math.max(0, Math.floor(Y - R)); y <= Math.min(h - 1, Y + R); y++) for (let x = Math.max(0, Math.floor(X - R)); x <= Math.min(w - 1, X + R); x++) { const e = ((x - X) * ca + (y - Y) * sa) / L, f = (y - Y) * ca - (x - X) * sa; if (e <= -1 || e >= 1) continue; const o = clamp(B * (1 - e * e) - Math.abs(f) + 0.5); if (!o) continue; const n = y * w + x, c0 = cover[n] / 255, g = clamp(v + (Math.abs(f) < 0.5 ? 14 : 0) - (f > 0 ? 9 : 0), 30, 240); leaf[n] = Math.round(c0 ? leaf[n] + (g - leaf[n]) * o : g); cover[n] = Math.round(255 * (1 - (1 - c0) * (1 - o))); if (o > 0.5 || !kind[n]) kind[n] = t; } };
        for (const [lx, ly, lr, far] of lumps) for (let i = 0, N = Math.round(lr * lr * 0.3); i < N; i++) { const u = i / N, a = rnd() * 6.283, d = Math.sqrt(1 - u * 0.96) * lr * (0.94 + rnd() * 0.16), dx = Math.cos(a) * d, dy = Math.sin(a) * d, lit = 66 + 74 * u - ((dx + dy) / lr) * 24 - far * 18 + (rnd() - 0.5) * 30; put(lx + dx, ly + dy, a + (rnd() - 0.5) * 1.5, 4 + rnd() * 2.4, 1.5 + rnd() * 0.8, lit, 1 + Math.floor(rnd() * 254)); }
      }
      const panes = (c.windows || []).map((P) => { const l = [], Y = P.map((q) => q[1]), top = Math.min(...Y), tall = Math.max(...Y) - top || 1; fill(P, (n) => l.push(n)); return [Uint32Array.from(l), top, tall]; }), faces = (c.faces || []).map((f) => { const l = []; fill(f.p, (n) => l.push(n)); return [Uint32Array.from(l), (f.az * Math.PI) / 180]; });
      const solid = new Uint8Array(w * h); for (const P of c.solid || []) fill(P, (n) => { solid[n] = 1; });
      return { zone, solid, house: blur(blur(small(2), 1), 1), roof: blur(blur(small(1), 1), 1), trees: trees.length ? blur(shade, 1) : null, low: low && blur(blur(low, 1), 1), W, H, tex, leaf, cover, kind, faces, panes };
    }
    // Where water stands after rain: uneven pools on the gravel, deepest in the middle, always at the same places
    pools() {
      const [w, h] = this.c.size, { zone, solid } = this.gr, m = new Uint8Array(w * h), at = [], [vx, vy, vw, vh] = this.c.view || [0, 0, w, h]; let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, dry = (x, y) => { const n = Math.round(y) * w + Math.round(x); return x < 0 || y < 0 || x >= w || y >= h || zone[n] || solid[n]; };
      for (let i = 0; i < 700 && at.length < 24; i++) { const x = vx + rnd() * vw, y = vy + rnd() * vh, r = 13 + rnd() * 30; if (dry(x, y) || dry(x - r * 0.7, y) || dry(x + r * 0.7, y) || at.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2] + r + 16)) continue; at.push([x, y, r, rnd() * 6, rnd() * 6]); }
      for (const [x, y, r, p, q] of at) for (let b = Math.max(0, Math.floor(y - r)); b < Math.min(h, y + r); b++) for (let a = Math.max(0, Math.floor(x - r * 1.5)); a < Math.min(w, x + r * 1.5); a++) { const n = b * w + a; if (zone[n]) continue; const u = (a - x) / 1.35, v = (b - y) * 1.45, t = Math.atan2(v, u), R = r * (0.78 + 0.13 * Math.sin(t * 2 + p) + 0.09 * Math.sin(t * 3 + q) + 0.05 * Math.sin(t * 5 + p)), d = 1 - Math.hypot(u, v) / R; if (d > 0) m[n] = Math.max(m[n], Math.round(255 * Math.min(1, d * 1.6))); }
      this.gr.pool = m; this.gr.poolAt = at; return m;
    }
    // How much of the sun is kept off each place: walls shade everything up to the tip of their shadow, a roof or a crown only the place it falls on
    shadows([ox, oy]) {
      const { house, roof, trees, low, W, H } = this.gr, out = new Float32Array(W * H), n = Math.max(2, Math.ceil(Math.hypot(ox, oy) / 10)), m = n * 3, at = (a, x, y) => { const i = Math.round(x), j = Math.round(y); return i < 0 || j < 0 || i >= W || j >= H ? 0 : a[j * W + i]; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let k = 0; k <= n && s < 0.99; k++) s = Math.max(s, at(house, x - (ox * k) / n / 4, y - (oy * k) / n / 4)); if (low) for (let k = 0; k <= m && s < 0.99; k++) s = Math.max(s, at(low, x - (ox * k) / m / 4, y - (oy * k) / m / 4)); out[y * W + x] = Math.max(s, at(roof, x - (ox * 0.85) / 4, y - (oy * 0.85) / 4)); }
      // two shadows that all but meet are one: no thin line of sun between a wall's and a roof's (first the darkest within 5 spots, then the lightest of those)
      const near = (a, pick) => { for (const d of [1, W]) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = d === 1 ? x : y, e = d === 1 ? W : H, q = y * W + x; let v = a[q]; for (let k = Math.max(-5, -c); k <= 5 && c + k < e; k++) v = pick(v, a[q + k * d]); o[q] = v; } a = o; } return a; };
      const whole = near(near(out, (a, b) => (b > a ? b : a)), (a, b) => (b < a ? b : a));
      if (trees) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = y * W + x; whole[q] = 1 - (1 - whole[q]) * (1 - 0.8 * at(trees, x - (ox * 1.1) / 4, y - (oy * 1.1) / 4)); }
      return whole;
    }
    // The sun on the trailer's wall (map.people.trailer): a small picture of its light, from a little before its far end to a little past the near one, and from the ground in front of it to its roof (u -0.03 to 1.03, v -0.3 to 1.7). The roof beside it keeps the sun off up to its own height, the house only while the sun is low.
    // base: how much darker the ground at its foot is for its own shadow, which the wall's color is taken from
    wallLight() {
      const s = this.sky, G = this.gr, T = (this.c.people || {}).trailer; if (!s || !G || !T || !this.sh) return null; const key = [s.off, s.sun, s.k, s.sh].join(); if (this.wl && this.wl.key === key) return this.wl;
      const [[ax, ay], [bx, by]] = T.foot, [ox, oy] = s.off, d = Math.hypot(bx - ax, by - ay) || 1, face = s.k > 0 ? clamp(((((by - ay) / d) * s.sun[0] - ((bx - ax) / d) * s.sun[1]) * s.sun[2] * 1.5) / s.k) : 0, w = 34, h = 20, lit = new Float32Array(w * h), at = (a, x, y) => { const i = Math.round(x / 4), j = Math.round(y / 4); return i < 0 || j < 0 || i >= G.W || j >= G.H ? 0 : a[j * G.W + i]; };
      if (face) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = clamp(((i + 0.5) / w) * 1.06 - 0.03), v = ((j + 0.5) / h) * 2 - 0.3, z = clamp(v) * 0.95, x = ax + (bx - ax) * u, y = ay + (by - ay) * u; let sh = z < 0.85 ? at(G.roof, x - ox * (0.85 - z), y - oy * (0.85 - z)) : 0; for (let k = z; k <= 1 && sh < 0.99; k += 0.05) sh = Math.max(sh, at(G.house, x - ox * (k - z), y - oy * (k - z))); lit[j * w + i] = face * (1 - sh); } for (let j = 13; j < h; j++) lit.fill(0.7, j * w, j * w + w); // its roof has the sun all day
      return (this.wl = { key, w, h, lit, k: s.k, base: 1 - s.sh * at(this.sh, ax + 14, (ay + by) / 2) });
    }
    outdoors(px, sky, away, box) {
      const [w, h] = this.c.size, [vx, vy, vw, vh] = this.c.view || [0, 0, w, h], { zone, solid, W, H, tex, leaf, cover, kind, faces, panes } = (this.gr = this.gr || this.ground()), key = sky.off.join(), S = this.shKey === key ? this.sh : (this.sh = this.shadows(sky.off)); this.shKey = key; this.sky = sky;
      const shade = (x, y) => { const a = x / 4, b = y / 4, i = Math.min(W - 2, Math.floor(a)), j = Math.min(H - 2, Math.floor(b)), u = Math.min(1, a - i), v = Math.min(1, b - j), k = j * W + i; return (S[k] * (1 - u) + S[k + 1] * u) * (1 - v) + (S[k + W] * (1 - u) + S[k + W + 1] * u) * v; };
      const lum = sky.g[0] * 0.3 + sky.g[1] * 0.55 + sky.g[2] * 0.15, bright = clamp((lum - 25) / 60), cool = [1 - 0.1 * sky.k, 1, 1 + 0.16 * sky.k], warm = [1.03, 1, 0.92], wet = sky.wet || 0, pool = wet ? this.gr.pool || this.pools() : null, water = [0.78, 0.86, 0.95].map((v) => v * lum + 8), Y = SEASONS[sky.season] || SEASONS.summer, [green, gold, bloom] = [Y.tone, Y.mixed || Y.tone, (Y.bloom || [0, 0, 0]).map((v) => v / 190)].map((c) => c.map((v, j) => v * (lum * 0.93 + 9) * (0.6 + 0.4 * (sky.g[j] / Math.max(lum, 1)))));
      const [bx, by, bw, bh] = box || [0, 0, w, h], ex = bx + bw, ey = by + bh;
      for (let y = by; y < ey; y++) for (let x = bx; x < ex; x++) {
        const n = y * w + x, z = !away && solid[n] && !zone[n] ? 1 : zone[n]; if (z === 2) continue;
        const i = n * 4, s = shade(x, y), edge = bright === 1 ? 1 : 1 - (1 - clamp(Math.min(x - vx, y - vy, vx + vw - 1 - x, vy + vh - 1 - y) / 50)) * (1 - bright), t = tex[n] / 128;
        if (z === 1) { const l = (1 - s) * sky.k * 0.62; for (let j = 0; j < 3; j++) px[i + j] *= sky.car[j] * (1 + l * warm[j]); }
        else { const k = (1 - sky.sh * s) * edge * t; const f = 1 - clamp((Math.max(px[i], px[i + 1], px[i + 2]) - 16) / 60), day = 1 + (1 - f) * sky.k * (0.75 - 0.6 * s); for (let j = 0; j < 3; j++) px[i + j] = px[i + j] * day + sky.g[j] * k * (1 + (cool[j] - 1) * s) * f; if (wet) { const d = 1 - 0.34 * wet, o = clamp((pool[n] / 255 - (1 - wet) * 0.8) * 5) * 0.8 * f; for (let j = 0; j < 3; j++) { const v = px[i + j] * (1 - (1 - d * [0.98, 1, 1.04][j]) * f); px[i + j] = v + (water[j] * (1 - 0.35 * sky.k * s) * edge * (pool[n] < 70 + (1 - wet) * 200 ? 0.86 : 1) - v) * o; } } }
        if (leaf && cover[n]) { const c = kind[n] / 255; if (!(Y.thin && c < 0.3)) { const q = Y.bloom && c < 0.22 ? bloom : Y.mixed && c < 0.38 ? gold : green, v = (leaf[n] / 128) * (0.55 + 0.45 * edge), o = cover[n] / 255; for (let j = 0; j < 3; j++) px[i + j] += (px[i + j] * 0.22 + q[j] * v - px[i + j]) * o; } }
      }
      // glass: the sky by day, its glow at dusk, nearly black at night with a little of the room in it; streaks and lamps in the picture stay
      if (panes.length) { const day = clamp((lum - 30) / 90), low = clamp((sky.g[0] - sky.g[2] - 34) / 40) * (1 - clamp(sky.k * 2)), blue = [120 + 62 * sky.k, 158 + 44 * sky.k, 192 + 38 * sky.k], dusk = [236, 158, 110], up = Math.min(1, day * 4);
        for (const [list, top, tall] of panes) for (const n of list) { const x = n % w, y = (n - x) / w; if (box && (x < bx || x >= ex || y < by || y >= ey)) continue; const i = n * 4, was = (px[i] + px[i + 1] + px[i + 2]) / 3, v = 1.12 - 0.3 * ((y - top) / tall), o = 0.14 + 0.62 * day; for (let j = 0; j < 3; j++) { const sk = (blue[j] + (dusk[j] - blue[j]) * low) * v * (0.25 + 0.75 * day) * (0.82 + was / 420); px[i + j] = px[i + j] * (0.72 + 0.28 * up) * (1 - o) + sk * o * (0.5 + 0.5 * up); } } }
      const [sx, sy, sk] = sky.sun;
      if (sk > 0) for (const [list, az] of faces) { const l = (Math.sin(az) * sx - Math.cos(az) * sy) * sk; if (l > 0.02) for (const n of list) if (!box || (n % w >= bx && n % w < ex && n >= by * w && n < ey * w)) for (let j = 0; j < 3; j++) { const p = px[n * 4 + j]; px[n * 4 + j] = p + (196 - p) * l * [0.6, 0.52, 0.42][j] * (p > 196 ? 0 : 1); } }
    }
    // The sun on a cat: [where her shadow goes, how strong]. Nothing indoors or in the shade
    sunOn(x, y) {
      const s = this.sky, G = this.gr, [w, h] = this.c.size; if (!s || !G || !this.sh || x < 0 || y < 0 || x >= w || y >= h || G.zone[Math.round(y) * w + Math.round(x)] === 2) return null;
      return [s.off[0] * 0.11, s.off[1] * 0.11, clamp((1 - this.sh[Math.min(G.H - 1, Math.round(y / 4)) * G.W + Math.min(G.W - 1, Math.round(x / 4))]) * Math.max(s.k, (s.moon || 0) * 0.7))];
    }
    // What falls or blows: about 15 pictures a second, only while there is something to show and somebody could see it
    // wind: [bearing it comes from, mph]; north is up, so a north wind blows down the picture
    weather(kind, idle, wind) {
      const el = this.fxEl; if (!el) return;
      const [from, mph] = wind || [], known = Number.isFinite(from) && Number.isFinite(mph), rad = ((known ? from : 270) * Math.PI) / 180; this.air = [-Math.sin(rad), Math.cos(rad), known ? clamp(mph / 25) : 0];
      if (kind === this.fx && (this.fxT || !kind)) return;
      clearTimeout(this.fxT); this.fxT = null; this.fx = kind; const g = el.getContext("2d"), w = el.width, h = el.height; g.clearRect(0, 0, w, h); if (!kind) return;
      const still = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches, many = { rain: 90, pour: 190, storm: 190, snow: 110, wind: 26, cloud: 0 }[kind], R = Math.random, bits = Array.from({ length: many }, () => [R() * w, R() * h, 0.7 + R() * 0.6]);
      // Shadows of small clouds: soft dark patches that drift with the wind, five pictures a second
      const puff = kind === "cloud" ? Array.from({ length: 4 }, (_, i) => { const e = Object.assign(document.createElement("canvas"), { width: 340, height: 240 }), q = e.getContext("2d"); for (let j = 0; j < 9; j++) { const x = 90 + R() * 160, y = 80 + R() * 80, r = 45 + R() * 40, k = q.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, "rgba(12,16,30,.3)"); k.addColorStop(0.6, "rgba(12,16,30,.19)"); k.addColorStop(1, "rgba(12,16,30,0)"); q.fillStyle = k; q.fillRect(0, 0, 340, 240); } return [e, R() * (w + 340) - 340, (i / 4) * h + R() * 60 - 100, 0.8 + R() * 0.5]; }) : null;
      const poly = (P) => { P.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x / 2, y / 2)); g.closePath(); }; let flash = 0, next = Date.now() + 6000 + R() * 15000;
      const step = () => {
        this.fxT = null; if (!el.isConnected) { this.fx = ""; return; }
        if (!still) this.fxT = setTimeout(step, document.hidden || idle() ? 1500 : beat(puff ? 200 : 66));
        if (document.hidden || idle()) return;
        g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h); poly(this.c.sky.house); g.clip("evenodd");
        if (puff) { const [ax, ay, s] = this.air, v = 1 + 3 * s; for (const b of puff) { b[1] += v * ax * b[3]; b[2] += v * ay * b[3]; if (b[1] > w) b[1] = -340; else if (b[1] < -340) b[1] = w; if (b[2] > h) b[2] = -240; else if (b[2] < -240) b[2] = h; g.drawImage(b[0], b[1], b[2]); } return void g.restore(); }
        g.strokeStyle = kind === "wind" ? "rgba(214,184,140,.3)" : "rgba(196,216,236,.42)"; g.fillStyle = "rgba(240,246,255,.75)"; g.lineWidth = 1; g.beginPath();
        const [ax, ay, s] = this.air, fx = 11 * s * ax, fy = 13 + 5 * s * ay; // rain always comes down the picture, the wind makes it lean
        for (const b of bits) {
          if (kind === "snow") { b[1] += (1.1 + 0.8 * s * ay) * b[2]; b[0] += Math.sin(b[1] / 17 + b[2] * 9) * 0.5 + 2.4 * s * ax; g.moveTo(b[0] + 1.4 * b[2], b[1]); g.arc(b[0], b[1], 1.4 * b[2], 0, 6.3); }
          else if (kind === "wind") { const o = Math.sin((b[0] + b[1]) / 40 + b[2] * 9) * 0.8; b[0] += 7 * b[2] * ax - o * ay; b[1] += 7 * b[2] * ay + o * ax; g.moveTo(b[0], b[1]); g.lineTo(b[0] - 22 * b[2] * ax, b[1] - 22 * b[2] * ay); }
          else { b[1] += fy * b[2]; b[0] += fx * b[2]; g.moveTo(b[0], b[1]); g.lineTo(b[0] - 0.7 * fx * b[2], b[1] - 0.7 * fy * b[2]); }
          if (b[1] > h + 24) { b[1] = -4; b[0] = R() * w; } else if (b[1] < -24) { b[1] = h; b[0] = R() * w; } if (b[0] > w + 24) { b[0] = -4; b[1] = R() * h; } else if (b[0] < -24) { b[0] = w; b[1] = R() * h; }
        }
        if (kind === "snow") g.fill(); else g.stroke();
        const pools = (this.gr || {}).poolAt; if (pools && /rain|pour|storm/.test(kind)) { g.strokeStyle = "rgba(226,238,250,.34)"; g.beginPath(); pools.forEach(([x, y, r, p], i) => { const u = (Date.now() / 900 + i * 0.37) % 1, k = Math.floor(Date.now() / 900 + i * 0.37), a = x / 2 + Math.sin(k * 7 + p) * r * 0.3, c = y / 2 + Math.cos(k * 5 + p) * r * 0.16; g.moveTo(a + 1 + u * r * 0.16, c); g.ellipse(a, c, 1 + u * r * 0.16, 0.6 + u * r * 0.09, 0, 0, 6.3); }); g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1; }
        if (kind === "storm") { if (Date.now() > next) { flash = 0.3; next = Date.now() + 12000 + R() * 30000; } if (flash > 0.01) { g.fillStyle = `rgba(214,226,255,${flash})`; g.fillRect(0, 0, w, h); flash *= 0.72; } }
        g.restore();
      };
      step();
    }
    // How bright the picture is around a place, so a cat or person in a dark room is dark too
    see(x, y) {
      const d = this.seen, [w, h] = this.c.size, r = [0, 0, 0]; let n = 0; if (!d) return [1, 1, 1];
      for (let a = -36; a <= 36; a += 9) for (let b = -36; b <= 36; b += 9) { const X = Math.round(x + a), Y = Math.round(y + b); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const i = (Y * w + X) * 4; for (let j = 0; j < 3; j++) r[j] += d[i + j]; n++; }
      const l = (r[0] * 0.3 + r[1] * 0.55 + r[2] * 0.15) / n, m = clamp(0.3 + l / 150, 0.38, 1.08); return r.map((v) => m * (0.75 + (0.25 * (v / n + 20)) / (l + 20)));
    }
    // The cats: 15 pictures a second while one moves, 4 while all rest, none while nobody could see them
    cats(world, idle) {
      const el = this.catEl; if (!el || !this.ready) return;
      if (!this.life) { this.life = new CatLife(this.c.cats, (x, y) => this.see(x, y)); this.life.sun = (x, y) => this.sunOn(x, y); this.life.folk = () => (this.men ? this.men.seats() : []); }
      if (world.late && !this.life.world.late) for (const q of this.life.cats) if (!q.k.out && q.act !== "sleep") q.for = Math.min(q.for, q.t + 5 + Math.random() * 20); // good night: they look for a place to sleep
      Object.assign(this.life.world, world); this.life.spotted(world.seen, !this.catT); if (this.catT) return;
      const g = el.getContext("2d"), [w, h] = this.c.size, still = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches; let last = Date.now();
      let whole = 0; const step = () => {
        this.catT = null; if (!el.isConnected) return; const t = Date.now(), away = document.hidden || idle(); let busy = false;
        if (!away) { busy = this.life.tick(still ? 0 : clamp((t - last) / 1000, 0, 0.3) * (this.fast || 1)); const all = !busy || t - whole >= 240; if (all) whole = t; this.life.draw(g, w, h, all); } last = t;
        this.catT = setTimeout(step, still ? 30000 : away ? 1500 : beat(busy ? 66 : 250));
      };
      step();
    }
    // The people who are home: 15 pictures a second while one walks or does something, one a second while all sit still
    folk(who, world, idle) {
      const el = this.folkEl; if (!el || !this.ready) return; if (!this.men) this.men = new PeopleLife({ printer: this.c.printer, ...this.c.people }, this.c.cats || this.c.people, (x, y) => this.see(x, y)); this.men.sun = (x, y) => this.sunOn(x, y); this.men.wall = () => this.wallLight(); this.men.outdoors = (x, y) => Boolean(this.gr) && this.gr.zone[Math.round(y) * this.c.size[0] + Math.round(x)] !== 2;
      this.men.set(who, world); if (this.folkT) return; const g = el.getContext("2d"), still = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches; let last = Date.now(), whole = 0;
      const step = () => { this.folkT = null; if (!el.isConnected) return; const t = Date.now(), away = document.hidden || idle(); let busy = false; this.men.world.show = Boolean(this.fest && this.fest.big); if (!away) { busy = this.men.tick(still ? 0 : clamp((t - last) / 1000, 0, 0.3) * (this.fast || 1)); const all = !busy || t - whole >= 380; if (all) whole = t; this.men.draw(g, all); } last = t; this.folkT = setTimeout(step, still ? 30000 : away ? 1500 : beat(busy ? 66 : 400)); };
      step();
    }
    // The car, visitors, animals, planes, wind and heat: the class Goings does the work
    around(world, idle) {
      if (!this.goEl || !this.ready) return; const still = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches, off = () => document.hidden || idle(); if (!this.go) { this.go = new Goings(this, this.done); if (this.pics) this.go.pic = this.pics; }
      this.go.set(world, still || off()); if (this.goT) return; const g = this.goEl.getContext("2d"), far = this.farEl.getContext("2d"); let last = Date.now();
      const step = () => { this.goT = null; if (!this.goEl.isConnected) return; const t = Date.now(), dt = clamp((t - last) / 1000, 0, 0.3) * (this.fast || 1); last = t; let next = 1500; if (!off()) { next = this.go.step(still ? 0 : dt, g, far); const show = this.go.over.length ? "" : "none"; if (this.farEl.style.display !== show) this.farEl.style.display = show; if (still) next = 30000; this.flow(still, off); } this.goNext = next; this.goT = setTimeout(step, beat(next)); };
      this.kick = () => { if (this.goT && this.goNext > 200) { clearTimeout(this.goT); last = Date.now(); step(); } this.flow(still, off); }; step(); this.flow(still, off);
    }
    // The light in the charging cable has a canvas of its own, only as big as the cable: the big one with the car, the plants and the string lights would be drawn again 15 times a second with it, and that made a tablet lag
    flow(still, off) {
      const el = this.flowEl, G = this.go; if (!el || this.flowT || !G.flows) return; const [W, H] = this.c.size, V = this.c.view || [0, 0, W, H]; let t = 0, last = Date.now(), key = "";
      const step = () => {
        this.flowT = null; let g = el.getContext("2d"); if (!G.flows) { g.clearRect(0, 0, el.width, el.height); return; } if (!el.isConnected) return; const now = Date.now(); t += still ? 0 : clamp((now - last) / 1000, 0, 0.3); last = now;
        if (!off()) {
          const C = G.cable, xs = C.filter((_, i) => !(i % 2)), ys = C.filter((_, i) => i % 2), x = Math.floor(Math.min(...xs)) - 16, y = Math.floor(Math.min(...ys)) - 16, w = Math.ceil(Math.max(...xs)) + 16 - x, h = Math.ceil(Math.max(...ys)) + 16 - y, k = [x, y, w, h].join();
          if (k !== key) { key = k; el.width = w; el.height = h; const pc = (v) => `${(v * 100).toFixed(4)}%`; Object.assign(el.style, { left: pc((x - V[0]) / V[2]), top: pc((y - V[1]) / V[3]), width: pc(w / V[2]), height: pc(h / V[3]), maskImage: "none", webkitMaskImage: "none" }); g = el.getContext("2d"); } else g.clearRect(0, 0, w, h);
          g.save(); g.translate(-x, -y); G.current(g, C, t); g.restore();
        }
        this.flowT = setTimeout(step, still ? 30000 : off() ? 1500 : beat(83));
      }; step();
    }
    floors(here, rooms, area = null) { if (!this.floorEl || !this.ready) return []; const F = (this.floor = this.floor || new Floors(this)); if (this.maskPic) F.mask = this.maskPic; F.clean(here, rooms, Date.now(), area); F.draw(this.floorEl.getContext("2d"), this.sky); return F.patches(this.sky).filter(([, m]) => F.carpet(...m)).map(([, m]) => m); }
    // Holidays: the class above does the work
    party(night, idle) { if (!this.festEl) return; if (!this.fest) { this.fest = new Fest(this.c, this.festEl); this.fest.under = this.els.filter((e) => e !== this.festEl); } this.fest.go(night, idle); }
    load() {
      if (this.ready || this.busy || Date.now() < (this.again || 0)) return;
      this.busy = true;
      const one = async (l) => {
        const r = await this.hass().callWS({ type: "auth/sign_path", path: `${this.c.dir}/${l.file}`, expires: 600 }), img = new Image();
        await new Promise((yes, no) => { const slow = setTimeout(() => no(new Error("too slow")), 20000); img.onload = () => { clearTimeout(slow); yes(); }; img.onerror = () => { clearTimeout(slow); no(new Error("no picture")); }; img.src = r.path; });
        const [, , w, h] = l.at, cv = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = cv.getContext("2d", { willReadFrequently: true });
        x.drawImage(img, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data, px = new Uint8Array(w * h * 3);
        for (let i = 0, o = 0; o < px.length; i += 4, o += 3) { px[o] = d[i]; px[o + 1] = d[i + 1]; px[o + 2] = d[i + 2]; }
        cv.width = cv.height = 0; // gives the memory back at once on an iPad
        return { ...l, px };
      };
      // One after another: a tablet has little memory to spare
      (async () => { const get = async (list) => { const a = []; for (const l of list || []) a.push(await one(l)); return a; }; this.main = await get(this.c.layers); this.away = await get(this.c.away); this.ready = true; this.busy = false; this.done(); await this.doors(get); await this.extras(); })()
        .catch(() => { this.failed = true; this.again = Date.now() + 60000; }).then(() => { this.busy = false; this.done(); });
    }
    // The car alone and the carpet come last: until then it is there or not, without driving
    async extras() {
      const pic = async (file) => { const r = await this.hass().callWS({ type: "auth/sign_path", path: `${this.c.dir}/${file}`, expires: 600 }), img = new Image(); await new Promise((yes, no) => { const slow = setTimeout(() => no(new Error("too slow")), 20000); img.onload = () => { clearTimeout(slow); yes(); }; img.onerror = () => { clearTimeout(slow); no(new Error("no picture")); }; img.src = r.path; }); return img; };
      for (let n = 0; n < 3; n++) try { const T = this.c.truck; if (T && !this.pics) { const p = { nose: await pic(T.nose.file), tail: await pic(T.tail.file) }; this.pics = p; if (this.go) this.go.pic = p; this.done(); } if (this.c.floor && !this.maskPic) { const img = await pic(this.c.floor.mask), [w, h] = [this.c.size[0], Math.ceil(this.c.size[1] / 2) * 2], q = Object.assign(document.createElement("canvas"), { width: w / 2, height: h / 2 }), z = q.getContext("2d", { willReadFrequently: true }); z.drawImage(img, 0, 0, w / 2, h / 2); const d = z.getImageData(0, 0, w / 2, h / 2).data, a = new Uint8Array((w / 2) * (h / 2)); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3]; this.maskPic = { img: q, w, h, a }; this.done(); } return; } catch (e) { await new Promise((yes) => setTimeout(yes, 20000)); }
    }
    // The door pictures come after the house, so the map shows as early as before; without them it shows the house as it was drawn
    async doors(get) {
      const all = [].concat(this.c.swaps || []), sets = all.map(() => ({}));
      if (!all.length) return;
      for (let n = 0; n < 3 && !this.sets; n++) try { for (const [i, w] of all.entries()) for (const [k, l] of Object.entries(w.sets || {})) sets[i][k] = sets[i][k] || await get(l); this.sets = sets; this.key += "+"; } catch (e) { await new Promise((yes) => setTimeout(yes, 20000)); }
    }
    // lights: [{ lamp, on, br, rgb, tint }]
    show(lights, away, doors = "", sky = null) {
      if (!this.ready) return;
      const want = new Map(), inside = new Set(this.c.outside || []); let lit = 0;
      for (const l of lights) if (l.on) {
        const k = 0.22 + 0.78 * (l.br / 255), c = l.rgb ? lin(l.rgb.map((v) => v * 0.9 + 25)) : lin(l.tint || [255, 210, 160]);
        want.set(l.lamp, c.map((v) => v * k)); if (!inside.has(l.lamp)) lit = 0.5; // the same for one lamp or many, so switching one room leaves the others alone
      }
      const key = JSON.stringify([...want, away, doors, ...(sky ? [sky] : [])]);
      if (key === this.key) return;
      const first = !this.key, t = Date.now(); this.key = key; this.job = [want, away, lit, first, doors, sky];
      if (first) return void this.draw(...this.job);
      // The bulbs of one room report one after another: wait until they are done (at most half a second), then draw once
      if (!this.wait) this.since = t;
      clearTimeout(this.wait);
      this.wait = setTimeout(() => { this.wait = null; this.draw(...this.job); }, Math.max(0, Math.min(140, this.since + 500 - t)));
    }
    // The whole house, or only the part a lamp reaches when nothing but lamps changed: a tap is on screen sooner. After 40 such steps everything is added up afresh
    mix(want, away, lit, doors, sky) {
      const [w, h] = this.c.size, key = JSON.stringify([away, lit, doors, sky, Boolean(this.sets), this.main.length, (this.away || []).length]), M = this.mem, zero = [0, 0, 0];
      const over = []; if (away && this.c.awayAt && this.away.length) over.push([this.away, this.c.awayAt]);
      if (this.sets) [].concat(this.c.swaps).forEach((q, i) => { const sets = this.sets[i], k = doors.split(" ")[i], set = (away && sets[`${k}-away`]) || sets[k]; if (set && set.length) over.push([set, q.at]); }); // doors: one group of digits per doorway, "10 01"
      const meet = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3], join = (a, b) => { const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]); return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y]; };
      const put = (next, layers, b) => { const part = mixMap(layers, want, b, lit), n = b[2] * 4; for (let y = 0; y < b[3]; y++) next.set(part.subarray(y * n, (y + 1) * n), ((b[1] + y) * w + b[0]) * 4); };
      if (!M || M.key !== key || M.n >= 40) {
        const keep = {}, base = mixMap(this.main, want, [0, 0, w, h], lit, keep), next = base.slice(); for (const [l, b] of over) put(next, l, b); if (sky) this.outdoors(next, sky, away);
        this.mem = { key, n: 0, sum: keep.sum, base, want: new Map(want), last: next }; return { next: next.slice(), box: null };
      }
      let box = null; const { sum, base } = M;
      for (const l of [...this.main, ...over.flatMap((o) => o[0])]) if (l.lamp) {
        const a = M.want.get(l.lamp) || zero, b = want.get(l.lamp) || zero; if (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) continue;
        box = box ? join(box, l.at) : l.at; if (!this.main.includes(l)) continue;
        const [R, G, B] = b.map((v, j) => { const t = new Float32Array(256); for (let i = 0; i < 256; i++) t[i] = (i / 255) ** 2 * l.max * (v - a[j]); return t; }), d = l.px, [lx, ly, lw, lh] = l.at;
        for (let y = 0, i = 0; y < lh; y++) for (let x = 0, o = ((ly + y) * w + lx) * 3; x < lw; x++, i += 3, o += 3) { sum[o] = Math.max(0, sum[o] + R[d[i]]); sum[o + 1] = Math.max(0, sum[o + 1] + G[d[i + 1]]); sum[o + 2] = Math.max(0, sum[o + 2] + B[d[i + 2]]); }
      }
      M.want = new Map(want); M.n++; const next = M.last; if (!box) return { next, box: [0, 0, 0, 0] };
      for (let more = true; more; ) { more = false; for (const o of over) if (!o[2] && meet(box, o[1])) { o[2] = more = true; box = join(box, o[1]); } }
      for (let y = box[1]; y < box[1] + box[3]; y++) { const a = y * w + box[0]; for (let n = a; n < a + box[2]; n++) tone3(sum, n * 3, base, n * 4); next.set(base.subarray(a * 4, (a + box[2]) * 4), a * 4); }
      for (const [l, b, on] of over) if (on) put(next, l, b); if (sky) this.outdoors(next, sky, away, box);
      return { next, box };
    }
    // One picture, and only the part that changed is drawn again: nothing outside it is touched. (Two stacked pictures fading into each other made every room flash on an iPad.)
    draw(want, away, lit, first, doors = "", sky = null) {
      const [w, h] = this.c.size, { next, box } = this.mix(want, away, lit, doors, sky);
      cancelAnimationFrame(this.frame);
      if (first || !this.seen) { this.seen = next.slice(); return void this.els[0].getContext("2d").putImageData(new ImageData(next, w, h), 0, 0); }
      const seen = this.seen; let x0 = w, y0 = h, x1 = -1, y1 = -1;
      // only lamps changed: nothing outside their part can differ, apart from a fade that was still going on
      const old = this.fading, U = !box ? [0, 0, w, h] : !old ? box : !box[2] ? old : [Math.min(box[0], old[0]), Math.min(box[1], old[1]), Math.max(box[0] + box[2], old[0] + old[2]), Math.max(box[1] + box[3], old[1] + old[3])].map((v, i, a) => (i < 2 ? v : v - a[i - 2])); this.fading = null;
      for (let y = U[1]; y < U[1] + U[3]; y++) for (let x = U[0], i = (y * w + x) * 4; x < U[0] + U[2]; x++, i += 4) if (Math.abs(next[i] - seen[i]) > 2 || Math.abs(next[i + 1] - seen[i + 1]) > 2 || Math.abs(next[i + 2] - seen[i + 2]) > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
      if (x1 < 0) return; this.fading = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, part = new ImageData(bw, bh), d = part.data, cut = (a) => { const o = new Uint8ClampedArray(d.length); for (let y = 0; y < bh; y++) { const i = ((y0 + y) * w + x0) * 4; o.set(a.subarray(i, i + bw * 4), y * bw * 4); } return o; }, from = cut(seen), to = cut(next), [D, A, B] = [d, from, to].map((v) => new Uint32Array(v.buffer));
      let start = null;
      const step = (t) => {
        if (start === null) start = t;
        const k = Math.min(1, (t - start) / 400);
        if (k < 1) { const m = Math.round(k * 256), r = 256 - m; for (let i = 0; i < D.length; i++) { const f = A[i], g = B[i]; D[i] = f === g ? f : ((((f & 0xff00ff) * r + (g & 0xff00ff) * m) >>> 8) & 0xff00ff) | ((((f >>> 8) & 0xff00ff) * r + ((g >>> 8) & 0xff00ff) * m) & 0xff00ff00); } } else d.set(to); // two colors at a time: quick enough for an old tablet
        for (let y = 0; y < bh; y++) seen.set(d.subarray(y * bw * 4, (y + 1) * bw * 4), ((y0 + y) * w + x0) * 4); // always what is on screen, so a tap in the middle of a fade goes on from there
        this.els[0].getContext("2d").putImageData(part, x0, y0);
        if (k < 1) this.frame = requestAnimationFrame(step); else this.fading = null;
      };
      this.frame = requestAnimationFrame(step);
    }
  }
  // A page for a tablet on the wall: everything fits one screen. On the left a large spot with buttons above it that change what it holds
  // (lights, a floor plan for the vacuum); on the right the clock, thermostat, the config's sections and a row of large buttons.
  // map.cams: [{ name, entity, fallback: "image.x", sees: "binary_sensor.x", timer: "timer.x", at: [x, y], look: degrees }] with map.cam_service: camera icons; a tap opens that camera (see _openCam)
  // map.cam_still: true: a tap shows the last sighting first (cams[].seen: { photo: "camera.x", text: "input_text.x" holding "seconds|what it was" }), the video only on Watch Live
  // wall: { modes: [{ name, icon, items: [light tiles] } or { name, icon, sheet: "a sheet with a plan" }], idle: seconds, map: a HouseMap (then light tiles take lamp, area: [[x, y]...] or spot: [x, y, r], at, text; a plan takes on_map),
  //   dial: { entity, service, limits, now_t, line_t, step_t, tap, buttons: [...] }, go: [{ name, icon, state_t, on_t, tap }], hero uses hi_t for the day's range }
  class WallCard extends SceneCard {
    setConfig(config) {
      super.setConfig({ look: "ember", scene: {}, hero: {}, ...config });
      const w = config.wall || {};
      this._mode = 0;
      this._entities = [...new Set([...this._entities, ...(w.modes || []).flatMap((m) => (m.items || []).map((i) => i.entity)), (w.dial || {}).entity, ...((config.hero || {}).people || []).map((x) => x.entity), (config.hero || {}).spare, ((w.map || {}).sky || {}).sun, (w.music || {}).entity, ((w.map || {}).printer || {}).status, ((w.map || {}).flights || {}).entity, (((w.map || {}).cats || {}).seen || {}).at, (((w.map || {}).cats || {}).seen || {}).text, ((w.map || {}).printer || {}).progress, ...[].concat((w.map || {}).swaps || []).flatMap((q) => q.entities || []), ...((w.map || {}).cams || []).flatMap((x) => [x.entity, x.fallback, x.sees, x.timer, (x.seen || {}).text])].filter(Boolean))];
    }
    connectedCallback() {
      super.connectedCallback();
      this._clockT = this._clockT || setInterval(() => this._tock(), 2000);
      this._fit = this._fit || (() => { this._place(); this._tellKey = null; });
      window.addEventListener("resize", this._fit);
      this._back = this._back || (() => this._wentBack());
      window.addEventListener("popstate", this._back);
    }
    disconnectedCallback() {
      super.disconnectedCallback();
      clearInterval(this._clockT); this._clockT = null;
      clearTimeout(this._idleT); this._idleT = null; for (const t of Object.values(this._glowT || {})) clearTimeout(t); clearTimeout(this._undoT); this._undo = null; this._lostAt = 0;
      for (const u of this._skies || []) u.then((f) => { if (typeof f === "function") f(); }).catch(() => {}); this._skies = null;
      this._shutCam(); if (this._held) this._hold();
      window.removeEventListener("resize", this._fit);
      window.removeEventListener("popstate", this._back); this._leaving = false;
    }
    _initShadow() {
      super._initShadow();
      const s = document.createElement("style");
      s.textContent = WALL;
      this._sheetEl.before(s);
      this._sheetEl.className = "pops";
      this._dimEl = Object.assign(document.createElement("div"), { className: "dim" }); this._sheetEl.after(this._dimEl);
      this._lostEl = Object.assign(document.createElement("div"), { className: "lost", hidden: true }); this._lostEl.setAttribute("role", "status"); this._lostEl.innerHTML = "Not Connected<small>Lights And Doors May Be Out Of Date</small>"; this._dimEl.after(this._lostEl);
      for (const ev of ["pointerdown", "input", "keydown"]) this.shadowRoot.addEventListener(ev, () => this._awake());
    }
    _buildStructure() {
      super._buildStructure();
      if (!this._stageEl) return;
      const was = this._parts, make = (cls) => Object.assign(document.createElement("div"), { className: cls });
      if (was) for (const el of Object.values(was)) el.remove();
      const p = this._parts = { spot: make("spot"), dial: make("dial"), go: make("go"), tell: make("tell") };
      this._stageEl.before(p.spot);
      this._stageEl.after(p.dial);
      this._pageEl.after(p.tell, p.go);
    }
    // hero.days: a weather entity for the days in the weather pop-up; wall.rain: { entity, hours } for "Rain Around 4 PM"
    _watchSky() {
      const conn = this._hass && this._hass.connection, ask = (key, entity_id, forecast_type) => {
        if (!entity_id || !conn || !conn.subscribeMessage) return;
        this._skies.push(Promise.resolve(conn.subscribeMessage((m) => { this._sky2[key] = (m && m.forecast) || []; this._requestRender(true); }, { type: "weather/subscribe_forecast", forecast_type, entity_id })).catch(() => null));
      };
      if (this._skies || !conn || !this.isConnected) return;
      this._skies = []; this._sky2 = this._sky2 || {};
      ask("days", (this._config.hero || {}).days, (this._config.hero || {}).days_type || "daily"); ask("rain", ((this._config.wall || {}).rain || {}).entity, "hourly");
      const box = ((this._config.wall || {}).notes || []).find((n) => n.arriving);
      if (box) this._skies.push(Promise.resolve(conn.subscribeMessage((m) => { this._sky2.boxes = (m && m.items) || []; this._requestRender(true); }, { type: "todo/item/subscribe", entity_id: box.arriving })).catch(() => null));
      // map.people.feeds.log: a to-do list where every feeding is an item with JSON { type: "feed", ts, animalId }. What is new and from the last 10 minutes is acted out
      const map = (this._config.wall || {}).map || {}, log = ((map.people || {}).feeds || {}).log;
      if (log) this._skies.push(Promise.resolve(conn.subscribeMessage((m) => { const was = this._fed; this._fed = new Set(); for (const i of (m && m.items) || []) { let d = null; try { d = JSON.parse(i.description); } catch (e) { continue; } if (!d || d.type !== "feed") continue; this._fed.add(d.id); if (was && !was.has(d.id) && Date.now() - Number(d.ts) < 600000 && this._map && this._map.men) this._map.men.feed(d.animalId); } }, { type: "todo/item/subscribe", entity_id: log })).catch(() => null));
      // map.people.water.log: every water change is an item with JSON { type: "wc", ts, tankId }; map.wild.log: every animal seen one with { t, sp, cam, cap }. What is new and from the last 10 minutes is acted out
      const news = (id, make) => { let was = null; if (id) this._skies.push(Promise.resolve(conn.subscribeMessage((m) => { const old = was; was = new Set(); for (const i of (m && m.items) || []) { was.add(i.uid); if (!old || old.has(i.uid) || !this._map) continue; let d = null; try { d = JSON.parse(i.description); } catch (e) { continue; } if (d) make(d); } }, { type: "todo/item/subscribe", entity_id: id })).catch(() => null)); };
      news(((map.people || {}).water || {}).log, (d) => { if (d.type === "wc" && Date.now() - Number(d.ts) < 6e5 && this._map.men) this._map.men.water(d.tankId); });
      news((map.wild || {}).log, (d) => { if (Date.now() / 1000 - Number(d.t) < 600 && this._map.go && !this._live && this._map.go.animal(d.sp, d.cam, d.cap) && this._map.kick) this._map.kick(); });
      // map.people.tasks: { list, by, does: [{ match, spots, act }] }: an item checked off while the page is open is acted out
      const jobs = (map.people || {}).tasks; if (jobs) this._skies.push(Promise.resolve(conn.subscribeMessage((m) => { const was = this._jobs; this._jobs = new Map(((m && m.items) || []).map((i) => [i.uid, i.status])); for (const i of (m && m.items) || []) { const d = i.status === "completed" && was && was.get(i.uid) === "needs_action" && (jobs.does || []).find((x) => String(i.summary).includes(x.match)); if (d && this._map && this._map.men) this._map.men.chore(jobs.by, d.spots, d.act); } }, { type: "todo/item/subscribe", entity_id: jobs.list })).catch(() => null));
      // The page was loaded after the rain: when it last fell is in the history
      const wx = (this._config.hero || {}).weather; if (map.sky && wx && this._hass.callWS) Promise.resolve(this._hass.callWS({ type: "history/history_during_period", start_time: new Date(Date.now() - 108e5).toISOString(), end_time: new Date(Date.now()).toISOString(), entity_ids: [wx], minimal_response: true, no_attributes: true })).then((r) => { const l = (r && r[wx]) || []; l.forEach((x, i) => { if (/rain|pour|hail|snow/.test(x.s || x.state || "")) this._rained = Math.max(this._rained || 0, i + 1 < l.length ? Number(l[i + 1].lu || l[i + 1].lc) * 1000 || 0 : Date.now()); }); this._requestRender(true); }).catch(() => null);
    }
    _word(s) { return String(s || "").replace("clear-night", "clear").replace("partlycloudy", "partly cloudy").replace("lightning-rainy", "thunderstorms").replace("-variant", "").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()); }
    _days() {
      // hero.days_type "twice_daily": a day and its night become one line; a night alone is tonight
      let list = (this._sky2 || {}).days || [];
      if (list.some((f) => f.is_daytime !== undefined)) { const by = []; for (const f of list) { const k = new Date(f.datetime).toDateString(), was = by[by.length - 1]; if (f.is_daytime) by.push({ ...f, k, templow: null }); else if (was && was.k === k && !was.night) Object.assign(was, { templow: f.temperature, precipitation_probability: Math.max(Number(was.precipitation_probability) || 0, Number(f.precipitation_probability) || 0), late: /rain|pour|snow|hail/.test(f.condition) && !/rain|pour|snow|hail/.test(was.condition) && Number(f.precipitation_probability) >= 50 ? (/lightning/.test(f.condition) ? "Storms At Night" : /snow/.test(f.condition) ? "Snow At Night" : "Rain At Night") : "" }); else by.push({ ...f, k, night: true, templow: null }); } list = by; }
      return list.slice(0, 6).map((f) => {
        const d = new Date(f.datetime), today = d.toDateString() === new Date(Date.now()).toDateString(), wet = Number(f.precipitation), odds = Number(f.precipitation_probability), n = (v) => `${Math.round(Number(v))}°`;
        const dry = /^(clear-night|sunny|partlycloudy|cloudy)$/.test(f.condition), rain = wet >= 0.05; // the word is for the middle of the day: rain at another hour would read "Sunny · 0.8 in Rain"
        return `${today ? (f.night ? "Tonight" : "Today") : d.toLocaleDateString("en-US", { weekday: "long" })}|${rain && dry ? "Some Rain" : this._word(f.condition).replace(/^Clear$/, f.night ? "Clear" : "Sunny")}${rain ? ` · ${wet.toFixed(1)} in` : ""}${f.late ? ` · ${f.late}` : ""}${odds >= 20 ? ` · ${odds}% Chance` : ""}|${n(f.temperature)}${Number.isFinite(Number(f.templow)) && f.templow !== null ? ` / ${n(f.templow)}` : ""}`;
      }).join("\n");
    }
    _rainNote() {
      const c = (this._config.wall || {}).rain, now = Date.now();
      const f = c && ((this._sky2 || {}).rain || []).find((x) => { const t = Date.parse(x.datetime); return t + 3600000 > now && t < now + (c.hours || 12) * 3600000 && Number(x.precipitation_probability) >= (c.odds || 50); });
      return f ? { text: Date.parse(f.datetime) <= now ? "Rain Expected Now" : `Rain Around ${new Date(f.datetime).toLocaleTimeString("en-US", { hour: "numeric" })}`, more: `${Math.round(f.precipitation_probability)}% Chance`, icon: "mdi:weather-rainy", tap: (this._config.hero || {}).tap } : null;
    }
    // The weather pop-up: the next 12 hours, then wind and the sun
    _hours() {
      const now = Date.now(), l = ((this._sky2 || {}).rain || []).filter((x) => Date.parse(x.datetime) + 3600000 > now).slice(0, 12), sun = ((this._st("sun.sun") || {}).attributes) || {}, up = Date.parse(sun.next_rising), down = Date.parse(sun.next_setting);
      return l.length ? `<div class="hrs">${l.map((f) => { const t = Date.parse(f.datetime), day = f.is_daytime ?? (Number.isFinite(up) && Number.isFinite(down) ? (down < up ? t < down || t >= up : t >= up && t < down) : true), odds = Number(f.precipitation_probability), w = !day && f.condition === "sunny" ? "clear-night" : f.condition; return `<div><span>${t <= now ? "Now" : new Date(t).toLocaleTimeString("en-US", { hour: "numeric" })}</span><ha-icon icon="${(!day && w === "partlycloudy" && "mdi:weather-night-partly-cloudy") || WEATHER[w] || "mdi:weather-partly-cloudy"}"></ha-icon><b class="num">${Math.round(f.temperature)}°</b><small>${odds >= 10 ? `${Math.round(odds)}%` : ""}</small></div>`; }).join("")}</div>` : "";
    }
    _air() {
      const a = ((this._wx() || {}).attributes) || {}, v = Number(a.wind_speed), b = Number(a.wind_bearing), sun = ((this._st("sun.sun") || {}).attributes) || {}, at = (t) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), rows = [];
      if (Number.isFinite(v) && a.wind_speed !== null) rows.push(`Wind||${v < 1 ? "Calm" : `${Math.round(v)} mph${Number.isFinite(b) && a.wind_bearing !== null ? ` From The ${["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"][Math.round(b / 45) % 8]}` : ""}`}`);
      for (const [t, k] of [["Sunrise", "next_rising"], ["Sunset", "next_setting"]].sort((x, y) => Date.parse(sun[x[1]]) - Date.parse(sun[y[1]]))) if (sun[k]) rows.push(`${t}||${at(sun[k])}`);
      return rows.join("\n");
    }
    // How many packages are due today. Only the number: what is in them may be a present
    _boxNote() {
      const d = new Date(Date.now()), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, due = (f) => ((this._sky2 || {}).boxes || []).filter((x) => x.status !== "completed" && f(String(x.due || "").slice(0, 10))).length, n = due((x) => x === day);
      const rows = () => [["Due Today", (x) => x === day], ["Late", (x) => x && x < day], ["Due Later", (x) => x > day], ["No Date Yet", (x) => !x]].map(([t, f]) => [t, due(f)]).filter((x) => x[1]).map((x) => x.join("||")).join("\n") || "Nothing Due";
      return n ? { text: `${n} ${n === 1 ? "Package" : "Packages"} Due Today`, icon: "mdi:package-variant-closed", run: () => this._openOwn({ title: "Packages", rows }) } : null;
    }
    // A pop-up that isn't in the config's sheets
    _openOwn(sheet) { this._sheet = sheet; this._sliding = false; this._picked.clear(); this._drawn = false; this._requestRender(true); this._syncBack(); }
    // Lines that show only while they matter, the most urgent first. wall.notes: [{ text_t, more_t, icon, tap, wake }]: an empty text hides it. wake: true (and a person at a camera): the page is bright at night for its first 10 minutes.
    // { cams: true }: someone in front of a camera (its `where`: "In The Yard"); { arriving: "todo.x" }: packages due today; { rain: true }: where the rain line goes (else last)
    _drawTell() {
      const own = (this._config.wall || {}).notes || [], cams = ((this._config.wall || {}).map || {}).cams || [];
      const all = own.flatMap((n) => n.cams ? cams.filter((x) => this._sees(x)).map((x) => ({ text: `Person ${x.where || `At ${x.name}`}`, icon: "mdi:account-eye", wake: true, run: () => this._openCam(x) })) : n.arriving ? this._boxNote() || [] : n.rain ? this._rainNote() || [] : { ...n, text: this._tv(n.text_t), more: n.more_t ? this._tv(n.more_t) : "" }).concat(own.some((n) => n.rain) ? [] : this._rainNote() || []).filter((n) => n.text);
      let thin = all.filter((n) => n.small); const song = this._song(); all.splice(0, all.length, ...all.filter((n) => !n.small), ...thin); // a small note is a line of text, not a box
      const key = all.map((n) => n.text).join("|") + Boolean(song) + this.hasAttribute("data-far"); if (this._tellKey !== key) { this._tellKey = key; this._tellMax = this._packed ? 2 : 4; } // another song is as tall as the last one
      const pack = Boolean(this._packed && thin.length && thin.length < all.length); if (pack) thin = []; // no room left: the small line goes beside the note as a second box, or under +1 More
      const boxes = all.length - thin.length, list = all.slice(0, Math.min(boxes, this._tellMax)), show = (list.length || thin.length || song) && !this._side, el = this._parts.tell, rest = boxes - list.length, loud = all.filter((n) => n.wake).map((n) => n.text);
      if (loud.some((t) => !(this._loud || []).includes(t))) this._loudAt = Date.now();
      this._loud = loud; this._told = all; this._dimNow();
      this.toggleAttribute("data-tell", Boolean(show));
      el.classList.toggle("two", list.length > 1); el.classList.toggle("more", rest > 0); el.classList.toggle("pk", pack);
      this._put(el, show ? list.map((n) => `<div role="status"${n.run ? this._regAction(null, null, n.run) : this._regAction(n.tap)}><ha-icon icon="${esc(n.icon)}"></ha-icon><span>${esc(n.text)}${n.more ? `<small>${esc(n.more)}</small>` : ""}</span></div>`).join("") + (rest > 0 ? `<div class="rest" aria-label="${rest} More"${this._regAction(null, null, () => this._openOwn({ title: "Right Now", notes: true }))}>+${rest}<small>More</small></div>` : "") + (thin.length ? `<p class="thin">${thin.map((n) => `<span role="status"${this._regAction(n.tap)}><ha-icon icon="${esc(n.icon)}"></ha-icon>${esc(n.text)}</span>`).join("")}</p>` : "") + song : "");
      // On a low screen a second row would push the page's own lines out of view: keep the two that matter most
      if (show && list.length > 2) requestAnimationFrame(() => { const w = this._pageEl; if (w && this._tellMax > 2 && getComputedStyle(this).display === "grid" && w.scrollHeight > w.clientHeight + 2) { this._tellMax = 2; this._drawTell(); } });
    }
    // wall.music: { entity }: what a speaker plays, with pause, skip (when it can) and volume. Only for something with a title, so a spoken alert doesn't show; paused, it stays 10 minutes
    _song() {
      const c = (this._config.wall || {}).music, s = c && this._st(c.entity); let a = (s && s.attributes) || {}, on = Boolean(s) && s.state !== "paused";
      // Between two songs (half a second) and in a commercial (half a minute) the speaker has no title: the last one stays, or the page would grow and shrink again each time
      const old = this._sung; clearTimeout(this._sungT);
      if (s && !a.media_title && old && /^(playing|buffering|paused)$/.test(s.state) && Date.now() - (old.gone = old.gone || Date.now()) < 40000) { ({ a, on } = old); this._sungT = setTimeout(() => this.isConnected && this._drawTell(), 40100 - (Date.now() - old.gone)); } else {
        this._sung = null;
        if (!s || !a.media_title || !(/^(playing|buffering)$/.test(s.state) || (s.state === "paused" && Date.now() - Date.parse(s.last_changed) < 600000))) return "";
        this._sung = { a, on };
      }
      const b = (icon, name, service) => `<button type="button" aria-label="${name}"${this._regAction({ action: "perform", service: `media_player.${service}`, data: { entity_id: c.entity }, quiet: true })}><ha-icon icon="mdi:${icon}"></ha-icon></button>`;
      return `<section class="song"><ha-icon icon="mdi:music"></ha-icon><span>${esc(a.media_title)}<small>${esc(a.media_artist || c.name || "")}</small></span>${b("volume-minus", "Quieter", "volume_down")}${b(on ? "pause" : "play", on ? "Pause" : "Play", "media_play_pause")}${(Number(a.supported_features) || 0) & 32 ? b("skip-next", "Next Song", "media_next_track") : ""}${b("volume-plus", "Louder", "volume_up")}</section>`;
    }
    // wall.tomorrow: { text_t, from: 16 }: from that hour, tomorrow's weather and a few words next to "Tomorrow" in the calendar. Rain or storms that are likely show all day
    _tellSoon() {
      const c = (this._config.wall || {}).tomorrow, card = c && this.shadowRoot && this.shadowRoot.querySelector("month-card"), d = new Date(Date.now());
      if (!card) return;
      const name = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toLocaleDateString("en-US", { weekday: "long" }), wx = (this._days().split("\n").find((l) => l.startsWith(`${name}|`)) || "").split("|").slice(1).reverse();
      const late = d.getHours() >= (c.from ?? 16), wet = /(Rain|Storm|Snow|Thunder|Pour|Hail)/.test(wx[1] || "") && Number((/(\d+)% Chance/.exec(wx[1]) || [])[1]) >= 60;
      card.soon = late || wet ? [late && c.text_t && this._tv(c.text_t), ...(late ? wx : wx.slice(1))].filter(Boolean).join(" · ").replace("% Chance", "%") : "";
    }
    // { from: 22, to: 6 }: is it between these hours
    _during(c) { const h = new Date(Date.now()).getHours(); return Boolean(c && (c.from > c.to ? h >= c.from || h < c.to : h >= c.from && h < c.to)); }
    // The connection is gone: what is on the page may be old, and a tap would wait and be sent much later
    get _lost() { const h = this._hass; return Boolean(h && (h.connected === false || (h.connection && h.connection.connected === false))); }
    _link() {
      if (!this._lost) this._lostAt = 0; else if (!this._lostAt) this._lostAt = Date.now();
      const show = Boolean(this._lostAt && Date.now() - this._lostAt >= 5000);
      if (this._lostEl && this._lostEl.hidden === show) { this._lostEl.hidden = !show; this.toggleAttribute("data-lost", show); }
    }
    // A light with ask: { from, to } asks before it goes on between those hours (someone may be asleep there)
    _tapLight(i) { this._runTap(this._during(i.ask) && !this._lamp(i).on ? { ...i.tap, confirm: `Turn on the ${i.ask.name || i.name} light?`, yes: "Turn On" } : i.tap); }
    // wall.dim: { from: 22, to: 6 } (hours): darker overnight until someone touches it
    _dimNow() {
      const loud = (this._loud || []).length && Date.now() - this._loudAt < 600000;
      const on = Boolean(this._during((this._config.wall || {}).dim) && !loud && !this._live && !this._sheet && !this._confirmState && Date.now() - (this._touched || 0) > ((this._config.wall || {}).idle || 60) * 1000);
      if (this._dimEl) this._dimEl.classList.toggle("on", on);
    }
    // wall.far: true: a minute after the last touch the clock, temperatures and events grow so they read from across the room. The large buttons wait until someone is there.
    _farNow() {
      const w = this._config.wall || {}, far = Boolean(w.far && !this._side && !this._live && !this._sheet && !this._confirmState && !this._undo && Date.now() - (this._touched || 0) > (w.idle || 60) * 1000);
      if (far !== this.hasAttribute("data-far") && (far || Date.now() - (this._touched || 0) > 600)) { this.toggleAttribute("data-far", far); this._tellKey = null; this._drawTell(); } // the tap that wakes it still lands on what was under the finger
      // wall.drift: true: a few pixels to another place every 10 minutes, against a ghost image
      if (w.drift && Date.now() - (this._touched || 0) > 60000) { const n = Math.floor(Date.now() / 600000) % 8, [x, y] = [[0, 0], [3, 2], [4, -2], [1, -4], [-3, -3], [-4, 1], [-2, 4], [2, 3]][n]; if (this._drift !== n) { this._drift = n; this.style.setProperty("--dx", `${x}px`); this.style.setProperty("--dy", `${y}px`); } }
      // Coming events only where there is room for them
      const card = this.shadowRoot && this.shadowRoot.querySelector("month-card"), page = this._pageEl;
      if (card && page) {
        const k = [this.hasAttribute("data-far"), this._tellKey, card.rows, window.innerWidth, window.innerHeight].join(), steps = [() => card.setAttribute("tight", ""), () => this.setAttribute("data-snug", ""), () => this.setAttribute("data-snug", "2"), () => { this._packed = true; this._tellMax = 2; this._drawTell(); }, () => this.setAttribute("data-snug", "3"), () => this.setAttribute("data-snug", "4"), () => card.setAttribute("tight", "2")]; // the last one: tomorrow's events go, its weather stays
        const large = () => { this._room = 0; if (this._packed) { this._packed = false; this._tellMax = 4; this._drawTell(); } card.removeAttribute("tight"); this.removeAttribute("data-snug"); }, over = () => this._room < steps.length && getComputedStyle(this).display === "grid" && page.scrollHeight > page.clientHeight + 2;
        if (k !== this._roomKey) { this._roomKey = k; this._roomAt = Date.now(); this._roomTry = 0; large(); }
        // While the page loads something can be too tall for a moment: the large size gets another chance after 8 seconds and after a minute, tried and measured before anything is painted
        if (this._room && Date.now() - this._roomAt > [8000, 60000, Infinity][this._roomTry]) { this._roomTry++; large(); while (over()) steps[this._room++](); }
        // Tighter until nothing is cut off, all before the next picture, so no size in between is ever seen (Stephen saw it zoom in and back). Looked at again every time: events and fonts can come in after the first look
        const fit = () => { while (over()) steps[this._room++](); };
        fit(); cancelAnimationFrame(this._roomT); this._roomT = requestAnimationFrame(fit);
      }
    }
    // One screen that never moves: the page behind it can't be dragged either, and the parts that fit don't scroll. On a phone everything scrolls as usual
    _hold() {
      const one = this.isConnected && getComputedStyle(this).display === "grid", root = document.documentElement, fits = (e) => Boolean(e) && e.scrollHeight <= e.clientHeight + 2, open = this.shadowRoot ? [...this.shadowRoot.querySelectorAll(".sheet")] : [];
      if (one !== Boolean(this._held)) { this._held = one; root.style.touchAction = one ? "none" : ""; root.style.overscrollBehavior = one ? "none" : ""; }
      this.toggleAttribute("data-whole", one && fits(this._pageEl)); this.toggleAttribute("data-short", one && open.length > 0 && open.every(fits));
    }
    // Nobody is using it: safe to load the page again
    get resting() { return !this._live && !this._sheet && !this._confirmState && !this._picked.size && Date.now() - (this._touched || 0) > 120000; }
    // Nobody has touched it for a while: close what was left open and go back to the first view
    _awake() {
      this._touched = Date.now(); this._dimNow(); if (this.hasAttribute("data-far")) { clearTimeout(this._farT); this._farT = setTimeout(() => this._farNow(), 700); }
      clearTimeout(this._idleT);
      this._idleT = setTimeout(() => {
        this._idleT = null;
        if (this._confirmState) this._closeConfirm();
        if (this._sheet) this._closeSheet();
        this._picked.clear();
        this._mode = 0;
        this._requestRender(true);
      }, (Number((this._config.wall || {}).idle) || 60) * 1000);
    }
    _behind(off) { super._behind(off); for (const el of Object.values(this._parts || {})) el.inert = off; }
    _place() {
      const top = `${Math.max(0, Math.round(this.getBoundingClientRect().top + (window.scrollY || 0)))}px`;
      if (this._top !== top) this.style.setProperty("--top", (this._top = top));
    }
    _tock() {
      const el = this._heroEl && this._heroEl.querySelector(".clk"), d = new Date(nowMs()), t = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`;
      if (el && el.textContent !== t) el.textContent = t;
      this._tellSoon();
      this._dimNow();
      this._farNow();
      this._link();
      this._hold();
      if (this._day !== undefined && this._day !== d.getDate()) this._requestRender(true);
    }
    // Changes only what is different and leaves every other element where it is: the picture never leaves the page, and a tap under way keeps its button
    _morph(el, html) {
      if (el._html === html) return;
      el._html = html;
      const t = document.createElement("template"); t.innerHTML = html;
      const walk = (a, b) => {
        const old = [...a.childNodes].filter((n) => n.localName !== "canvas"), next = [...b.childNodes];
        next.forEach((n, i) => {
          const o = old[i];
          if (!o) a.appendChild(n);
          else if (o.nodeName !== n.nodeName) o.replaceWith(n);
          else if (!n.attributes) { if (o.data !== n.data) o.data = n.data; } else {
            for (const { name, value } of [...n.attributes]) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
            for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
            walk(o, n);
          }
        });
        for (const o of old.slice(next.length)) o.remove();
      };
      walk(el, t.content);
    }
    // Same markup as before: leave it, or a tap that is under way gets lost
    _put(el, html) { if (el._html !== html) { el._html = html; el.innerHTML = html; } }
    _renderHero() {
      if (!this._heroEl || !this._parts) return;
      this._watchSky();
      const h = this._config.hero, d = new Date(nowMs()), wx = this._wx(), temp = wx && wx.attributes ? Number(wx.attributes.temperature) : NaN, dark = (this._st("sun.sun") || {}).state === "below_horizon", [ico, word] = wx ? [(dark && { sunny: "mdi:weather-night", partlycloudy: "mdi:weather-night-partly-cloudy" }[wx.state]) || WEATHER[wx.state] || "mdi:weather-partly-cloudy", this._word(dark && wx.state === "sunny" ? "clear" : wx.state)] : [];
      this._day = d.getDate();
      this._put(this._heroEl, `<div class="when1"${((this._config.wall || {}).map || {}).replay ? this._regAction(null, { action: "replay" }) : ""}><div class="clk num"></div><div>${this._past ? "Replay · " : ""}${esc(d.toLocaleDateString("en-US", { weekday: this._past ? "short" : "long", month: "short", day: "numeric" }))}</div></div>${this._people(h.people)}${wx && Number.isFinite(temp) ? `<div class="sky"${this._regAction(h.tap || { action: "more-info", entity: h.weather })}><div><ha-icon icon="${ico}"></ha-icon><b class="num">${Math.round(temp)}°</b></div><div><span>${esc(word)}</span>${h.hi_t && this._tv(h.hi_t) ? ` · <span>${esc(this._tv(h.hi_t))}</span>` : ""}</div></div>` : ""}`);
      this._tock();
      this._place();
      this._drawSpot();
      this._drawDial();
      this._drawCam();
      this._drawTell();
      this._parts.go.className = this._side ? "go vac" : "go";
      this._morph(this._parts.go, this._side || ((this._config.wall || {}).go || []).filter((b) => this._isShown(b)).map((b) => this._big(b)).join(""));
    }
    // hero.people: [{ entity: "person.x", name }]: home or away, never where
    _people(l) { return l && l.length ? `<div class="ppl${l.filter((x) => (this._st(x.entity) || {}).state !== "home").length > 2 ? " many" : ""}">${l.map((x) => { const v = (this._st(x.entity) || {}).state, home = v === "home", none = !v || v === "unknown" || v === "unavailable"; return `<div class="${home ? "home" : ""}"><i></i>${esc(x.name)}<span>${none ? "Unknown" : home ? "Home" : "Away"}</span></div>`; }).join("")}</div>` : ""; }
    // tap.undo: { name, icon, when_t, seconds, tap }: for a few seconds after the tap the button puts it back
    _offerUndo(tap) {
      const u = tap.undo; if (!u || (u.when_t && !this._truthy(u.when_t))) return;
      clearTimeout(this._undoT); this._undo = { of: tap, u }; this._undoT = setTimeout(() => this._dropUndo(), (u.seconds || 10) * 1000);
      this._requestRender(true);
    }
    _dropUndo() { clearTimeout(this._undoT); this._undo = null; this._requestRender(true); }
    _big(b) {
      if (this._undo && this._undo.of === b.tap) { const u = this._undo.u; return `<div class="gb on"${this._regAction(null, null, () => { this._dropUndo(); this._executeTap(u.tap); })}><ha-icon icon="${esc(u.icon || "mdi:undo-variant")}"></ha-icon><div>${esc(u.name)}</div></div>`; }
      return `<div class="gb${b.on_t && this._truthy(b.on_t) ? ` on${b.spin ? " spin" : ""}` : ""}"${this._regAction(b.tap)}><ha-icon icon="${esc(b.icon)}"></ha-icon><div>${esc(b.name)}${b.state_t && this._tv(b.state_t) ? `<small>${esc(this._tv(b.state_t))}</small>` : ""}</div></div>`;
    }
    _drawSpot() {
      const modes = (this._config.wall || {}).modes || [], m = modes[this._mode] || modes[0];
      if (!m) return;
      const tabs = modes.length > 1 ? `<div class="tabs">${modes.map((x) => `<div class="tab" aria-pressed="${x === m}"${this._regAction(null, null, () => { this._mode = modes.indexOf(x); this._picked.clear(); this._requestRender(true); })}><ha-icon icon="${esc(x.icon)}"></ha-icon><span>${esc(x.name)}${x.state_t && this._tv(x.state_t) ? `<small>${esc(this._tv(x.state_t))}</small>` : ""}</span></div>`).join("")}</div>` : "";
      let body = "";
      this._side = "";
      if (m.sheet) {
        const c = (this._config.sheets || {})[m.sheet] || {}, items = (c.items || []).filter((i) => this._isShown(i));
const say = `<div class="sl" role="status">${esc(this._planNote || this._tv(c.line_t))}${c.plan && c.plan.hint && !this._picked.size && this._truthy(c.plan.go_t) ? `<small>${esc(c.plan.hint)}</small>` : ""}</div>`, [plan, send] = c.plan ? this._planParts(c.plan) : ["", ""], more = `<div class="vb">${items.map((i) => `<div class="so"${this._regAction(i.tap)}><ha-icon icon="${esc(i.icon)}"></ha-icon>${esc(i.name)}</div>`).join("")}</div>`;
        // On the picture of the house nothing moves between the views: what belongs to this one takes the place of the large buttons
        if (c.plan && c.plan.on_map && this._mapOk()) { body = plan; this._side = say + send + more; } else body = `<div class="vac">${say}${plan}${send}${more}</div>`;
      } else if (this._mapOk()) {
        const map = this._config.wall.map, all = (m.items || []).filter((i) => this._isShown(i)), at = all.filter((i) => i.area || i.spot);
        const shape = (i, l) => { const a = `class="rp" aria-label="${esc(`${i.name}, ${l.sub}`)}" aria-pressed="${l.on}"${l.gone ? this._regAction(null, i.hold, () => this._toast(`${i.name} Is Offline`)) : i.ask ? this._regAction(null, i.hold, () => this._tapLight(i)) : this._regAction(i.tap, i.hold)}`; return i.spot ? `<circle cx="${i.spot[0]}" cy="${i.spot[1]}" r="${Number(i.spot[2]) || 60}" ${a}/>` : `<polygon points="${i.area.map((q) => q.join(",")).join(" ")}" ${a}/>`; };
        const word = (i, l) => i.at && (l.gone || this._labels()) ? this._mapWord(i.text || [i.name], i.at, l.on) + (/^(On|Off|100%)$/.test(l.sub) ? "" : `<text class="sm${l.gone ? " bad" : " up"}" x="${i.at[0]}" y="${i.at[1] + 9 + ((i.text || [1]).length + 1) * 15}">${esc(l.sub)}</text>`) : "";
        const seen = at.map((i) => [i, this._lamp(i)]), away = this._carGone(map);
        // map.spots: [{ name, points, tap or say, away: false }]: things on the map that aren't lights. say: why nothing happens there
        const spots = (map.spots || []).filter((x) => !(away && x.away === false)).map((x) => `<polygon points="${x.points.map((q) => q.join(",")).join(" ")}" class="rp" aria-label="${esc(x.name)}"${x.tap ? this._regAction(x.tap) : this._regAction(null, null, () => this._toast(x.say))}/>`).join("");
        const vac = modes.map((x) => ((this._config.sheets || {})[x.sheet] || {}).plan).find((x) => x && x.on_map), bot = vac && vac.home_t && !this._truthy(vac.home_t) && !(vac.off_t && this._truthy(vac.off_t)) ? this._botAt(vac) : null;
        body = this._mapBody((this._labels() ? map.words || [] : []).map((x) => this._mapWord(x.text, x.at)).join("") + seen.sort((a, b) => (a[0].spot ? 1 : 0) - (b[0].spot ? 1 : 0)).map((x, n, l) => (n === l.findIndex((y) => y[0].spot) ? spots : "") + shape(...x)).join("") + (at.some((i) => i.spot) ? "" : spots) + this._things() + (bot ? this._bot(bot) : "") + seen.map((x) => word(...x)).join("") + ((map.cams || []).length ? CAM_PAINT : "") + (map.cams || []).map((x) => this._camIcon(x)).join(""),
          all.filter((i) => !at.includes(i)).map((i) => { const l = this._lamp(i); return `<div class="${l.on ? "lit" : ""}" aria-pressed="${l.on}"${this._regAction(i.tap, i.hold)}><ha-icon icon="${esc(l.gone ? "mdi:power-plug-off-outline" : i.icon || "mdi:lightbulb")}"></ha-icon>${esc(i.name)}</div>`; }).join(""));
      } else if (this._config.wall.map && !(this._map && this._map.failed)) {
        body = `<div class="wait" role="status">Loading The House</div>`;
      } else {
        body = `<div class="lts">${(m.items || []).filter((i) => this._isShown(i)).map((i) => {
          const l = this._lamp(i), c = l.rgb ? `rgb(${l.rgb.join(",")})` : "var(--on)";
          return `<div class="lt${l.on ? " lit" : ""}${l.gone ? " gone" : ""}" aria-pressed="${l.on}" style="grid-column:span ${Number(i.w) || 1}${l.on ? `;--c:${c};--ci:${l.dark ? "#fff" : "#2b1c05"}` : ""}"${i.ask ? this._regAction(null, i.hold, () => this._tapLight(i)) : this._regAction(i.tap, i.hold)}><ha-icon icon="${esc(l.gone ? "mdi:power-plug-off-outline" : i.icon || "mdi:lightbulb")}"></ha-icon><div>${esc(i.name)}<small>${esc(l.sub)}</small></div></div>`;
        }).join("")}</div>`;
      }
      if ((this._config.wall || {}).wide) this.style.setProperty("--mapw", `${Number(this._config.wall.wide)}fr`); // how wide the map's side is; the other side is 1
      this._morph(this._parts.spot, `${tabs}<div class="box">${body}</div>`);
      const map = this._config.wall.map, host = this._parts.spot.querySelector(".hm .fit");
      if (!map) return;
      if (!this._map) { this._map = new HouseMap(map, () => this._hass, () => this._requestRender(true)); }
      this._map.load();
      if (host && this._map.els[0].parentNode !== host) host.prepend(...this._map.els);
      if (host) this._map.show(modes.flatMap((x) => x.items || []).filter((i) => i.lamp).map((i) => ({ lamp: i.lamp, tint: i.tint, ...this._lamp(i), br: Number(((this._st(i.entity) || {}).attributes || {}).brightness) || 255 })), this._carBare(map), [].concat(map.swaps || []).map((q) => (q.entities || []).map((e) => ((this._st(e) || {}).state === "on" ? 1 : 0)).join("")).join(" "), this._outside());
      if (host && map.sky) this._map.weather(map.sky.still ? "" : (this._outside() || {}).fx, () => Boolean(this._live), this._wind());
      const out = map.fest && this._outside(), day = out && holiday(new Date(Date.now()), map.fest.show);
      if (host && map.fest) this._map.party(Boolean(out && out.night), () => Boolean(this._live || this._past));
      if (host) this._around(map, modes);
      const pr = map.printer, vp = modes.map((x) => ((this._config.sheets || {})[x.sheet] || {}).plan).find((x) => x && x.on_map), sp = this._st(((this._config.wall || {}).music || {}).entity), born = this._birthday(), hat = (day && day.hat) || (born ? [[74, 142, 226], [250, 214, 92], "party"] : null);
      const bot = vp && vp.home_t && !this._truthy(vp.home_t) && !(vp.off_t && this._truthy(vp.off_t)) ? this._botAt(vp) : null, gone = this._carGone(map);
      const yes = (t) => Boolean(t && this._truthy(t)), wet = /^(rain|pour|storm|snow)$/.test((this._outside() || {}).fx || "");
      if (host && map.people) this._map.folk((map.people.list || []).map((q) => ({ home: this._arrived(q, yes(q.home_t), gone), bed: yes(q.bed_t), pack: this._bag(q.name) })), { hat, ride: this._riding(map, gone), temp: this._cold(), sui: Boolean((map.people.trailer || {}).lit_t && yes(map.people.trailer.lit_t)), away: gone, party: born, music: Boolean(sp && sp.state === "playing" && (sp.attributes || {}).media_title), print: pr ? { on: /^(running|prepare)$/.test((this._st(pr.status) || {}).state || ""), progress: (this._st(pr.progress) || {}).state } : null, rain: wet, night: Boolean((this._outside() || {}).night) }, () => Boolean(this._live));
      if (host && map.people) this._driver();
      if (host && map.cats) this._map.cats({ hat, bot, rain: /^(rain|pour|storm|snow)$/.test((this._outside() || {}).fx || ""), away: gone, cold: this._cold() < 45, sunny: this._sunny, late: yes(map.cats.bed_t), seen: this._spotted(map.cats) }, () => Boolean(this._live));
    }
    _cold() { const t = Number(((this._wx() || {}).attributes || {}).temperature); return Number.isFinite(t) ? t : 70; }
    // Is the car away, for whoever is on the map, and does the house's picture need to be the one without it? While it drives the class Goings says so
    _carGone(map) { const G = this._map && this._map.go; return G && map.truck && G.T.u !== null ? G.away : Boolean(map.away_t && this._truthy(map.away_t)); }
    _carBare(map) { const G = this._map && this._map.go; return G && map.truck && G.T.u !== null && (this._map.pics || G.T.u === 0) ? G.bare : Boolean(map.away_t && this._truthy(map.away_t)); }
    // The car is about to leave, or just came: whoever goes or comes now rides in it
    _riding(map, gone) { const T = ((this._map && this._map.go) || {}).T; return Boolean(T && map.truck && !gone && ((this._past && this._past.tv(map.away_t, 36e4) === "True") || (map.away_t && this._truthy(map.away_t)) || Date.now() - (T.parked || 0) < 60000)); }
    // Whoever drives (car: true) comes in from the car: the phone is often home first, so she or he waits for it, 4 minutes at most. Who may ride along (rides: true) waits 20 seconds, and on while the driver does
    _arrived(q, home, gone) {
      const W = (this._waits = this._waits || {}), was = W[q.name], now = Date.now(), fast = Boolean(this._past); if (!home || !(q.car || q.rides) || !this._map.go) { W[q.name] = { in: home, car: q.car }; return home; } if (!was || was.in) { W[q.name] = { in: true, car: q.car }; return true; }
      const since = was.since || now, held = Object.values(W).some((x) => x.car && !x.in && x.since), most = q.car || held ? (fast ? 12000 : 239000) : fast ? 1500 : 19000; if (!gone || now - since > most) { W[q.name] = { in: true, car: q.car }; return true; } if (!was.since) for (const ms of fast ? [1600, 12100] : [20000, 240000]) setTimeout(() => this._requestRender(true), ms); W[q.name] = { in: false, since, car: q.car }; return false;
    }
    _around(map, modes) {
      const yes = (t) => Boolean(t && this._truthy(t)), out = this._outside() || {}, plan = modes.map((x) => ((this._config.sheets || {})[x.sheet] || {}).plan).find((x) => x && x.on_map), T = map.truck || {}, temp = this._cold(), h = new Date(nowMs()).getHours();
      const on = plan && plan.home_t && !this._truthy(plan.home_t) && !(plan.off_t && this._truthy(plan.off_t)), here = on && plan.here_t ? String(this._tv(plan.here_t) || "").toLowerCase().trim() : "", rooms = plan ? (plan.rooms || []).filter((r) => r.map).map((r) => ({ clean: r.clean, points: r.map.points })) : [];
      const N = Object.keys((map.cats || {}).nodes || {}).filter((id) => map.cats.nodes[id][2] !== "out" && !/^door/.test(id)), near = ([x, y]) => N.reduce((a, b) => (Math.hypot(map.cats.nodes[a][0] - x, map.cats.nodes[a][1] - y) <= Math.hypot(map.cats.nodes[b][0] - x, map.cats.nodes[b][1] - y) ? a : b));
      this._sunny = map.floor && !this._past ? this._map.floors(rooms.some((r) => String(r.clean).toLowerCase() === here) ? here : "", rooms, map.floor.area_t ? this._tv(map.floor.area_t) : null).filter(() => N.length).map((xy) => ({ at: near(xy), xy, do: ["sleep", "loaf"], face: 40 })) : this._sunny || [];
      const F = map.flights && this._st(map.flights.entity), fa = (F && F.attributes) || {}, g = ((this._hass || {}).config) || {}, men = (this._map.men || {}).all || [], own = men.some((q) => q.errand || (q.on && (q.leaving || (q.act === "walk" && this._map.men.outdoors && this._map.men.outdoors(q.x, q.y)))));
      this._map.around({ truck: !yes(map.away_t), tail: yes(T.back_t), plug: yes(T.plug_t), charge: !this._past && yes(T.charge_t), frost: temp <= 34 && (h >= 20 || h < 9), night: Boolean(out.night), sun: out.k || 0, wind: this._past ? 0 : Number(this._wind()[1]) || 0, hot: temp >= 105 && !out.night, season: out.season, bow: this._bow(out), sunAt: out.sun, clear: /^(clear-night|sunny|partlycloudy)$/.test((this._wx() || {}).state || ""), shower: map.sky && map.sky.showers ? showerOn(new Date(nowMs())) : 0, quick: Boolean(this._past), here: Number.isFinite(g.latitude) ? [g.latitude, g.longitude] : null, planes: this._past ? [] : fa.planes || [], planesAt: Number(fa.at) || 0 }, () => Boolean(this._live));
      if (this._map.go) { if (map.wild) this._map.go.guest(this._past || own ? [] : (map.cams || []).filter((x) => x.sees && this._sees(x)).map((x) => x.name)); if (this._map.kick) this._map.kick(); }
    }
    // The sun is out low enough and it rained less than 45 minutes ago
    _bow(out) { const t = (nowMs() - ((this._past || this)._rained || 0)) / 6e4, wet = /^(rain|pour|storm|snow)$/.test(out.fx || ""), el = Number((((this._st(((this._config.wall.map || {}).sky || {}).sun || "sun.sun") || {}).attributes) || {}).elevation); return !wet && t < 45 && el > 4 && el < 42 && out.k > 0.3 ? Math.round(clamp((45 - t) / 15) * out.k * 20) / 20 : 0; }
    // map.cats.seen: { at: when a camera last saw the cat that goes outside, text: words that end in "· camera", near: { camera: [nodes] } }: for 12 minutes she is there on the map too
    _spotted(C) { const s = C && C.seen; if (!s) return null; const t = new Date(String((this._st(s.at) || {}).state || "").replace(" ", "T")).getTime(), near = (s.near || {})[String((this._st(s.text) || {}).state || "").split("·").pop().trim()], until = t + (this._past ? 54e5 : 72e4); return near && t <= nowMs() + 6e4 && nowMs() < until ? { t, near, until } : null; }
    // Hold the clock: the day once more in a minute. map.replay: { tv: { "a template's name": { entity, is: [states], not: [states], any: [rules], all: [rules], hours: [from, to] } }, from: 5 }: before 9 AM it is yesterday. A touch ends it
    async _again() {
      const R = (this._config.wall.map || {}).replay; if (!R || this._past || this._asked || !this._mapOk() || !this._hass.callWS) return; this._asked = true; const end = Date.now(), d = new Date(end), early = d.getHours() < 9, day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (early ? 1 : 0), R.from ?? 5).getTime(), till = early ? Math.min(end, day + 864e5 - 36e5 * (R.from ?? 5)) : end;
      const ids = new Set((this._entities || []).filter((e) => /^(light|switch|person|binary_sensor|weather|input_boolean)\./.test(e) || Object.values(((this._config.wall.map.cats || {}).seen) || {}).includes(e))), walk = (r) => { if (r.entity) ids.add(r.entity); for (const x of [...(r.any || []), ...(r.all || [])]) walk(x); }; Object.values(R.tv || {}).forEach(walk);
      try {
        const wx = [...ids].filter((e) => e.startsWith("weather.")), ask = (l, full) => (l.length ? this._hass.callWS({ type: "history/history_during_period", start_time: new Date(day).toISOString(), end_time: new Date(till).toISOString(), entity_ids: l, minimal_response: !full, no_attributes: !full, significant_changes_only: !full }) : {}), [a, b] = await Promise.all([ask([...ids].filter((e) => !e.startsWith("weather."))), ask(wx, true)]), all = {};
        for (const [e, l] of Object.entries({ ...a, ...b })) all[e] = (l || []).map((x) => [Number(x.lu || x.lc) * 1000, x.s, x.a]); if (!Object.keys(all).length) throw new Error("nothing");
        // people are read 4 minutes ahead: phones tell it that much later than the car
        const at = (e) => { const l = all[e]; if (!l || !l.length) return null; let i = 0, j = l.length - 1; const t = this._past.t + (this._past.ahead || (/^person\./.test(e) ? 24e4 : 0)); while (i < j) { const m = (i + j + 1) >> 1; if (l[m][0] <= t) i = m; else j = m - 1; } return l[i]; }, rule = (r) => { if (r.any) return r.any.some(rule); if (r.all) return r.all.every(rule); if (r.hours) { const h = new Date(this._past.t).getHours(), [x, y] = r.hours; return x > y ? h >= x || h < y : h >= x && h < y; } const s = (at(r.entity) || [])[1]; return r.not ? s !== undefined && !r.not.includes(s) : (r.is || ["on"]).includes(s); };
        const g = this._hass.config || {}, sun = (this._config.wall.map.sky || {}).sun || "sun.sun";
        this._past = { t: day, st: (e) => { if (e === sun && Number.isFinite(g.latitude)) { const q = sunAt(this._past.t, g.latitude, g.longitude); return { state: q.elevation > -0.8 ? "above_horizon" : "below_horizon", attributes: q }; } const x = at(e), now = (this._hass.states || {})[e]; return x ? { ...now, state: x[1], attributes: x[2] || (now || {}).attributes || {}, last_changed: new Date(end).toISOString() } : undefined; }, tv: (k, ahead = 0) => { const r = (R.tv || {})[k]; if (!r) return undefined; this._past.ahead = ahead; const v = rule(r); this._past.ahead = 0; return v ? "True" : "False"; } };
      } catch (e) { this._asked = false; this._toast("No History To Show"); return; }
      this._asked = false; const t0 = Date.now(), P = this._past; nowMs = () => P.t; this._map.fast = 5; this._replayed = 0; const cover = (this._cover = Object.assign(document.createElement("div"), { className: "again" })); cover.setAttribute("role", "button"); cover.setAttribute("aria-label", "Stop The Replay"); const stop = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } this._stopAgain(); }; cover.addEventListener("pointerup", stop); cover.addEventListener("click", stop); this.shadowRoot.appendChild(cover);
      // while people get into the car and it drives, the day waits, 12 seconds at most each time
      let was = t0, run = 0, held = 0;
      this._againT = setInterval(() => { const now = Date.now(), T = (this._map.go || {}).T, busy = Boolean(T && T.u !== null && (T.goal !== T.u)); held = busy ? held + now - was : 0; if (!busy || held > 12000) run += now - was; was = now; const u = run / 60000; if (u >= 1 || !this.isConnected || document.hidden) return void this._stopAgain(); P.t = day + (till - day) * u; this._tock(); if (Date.now() - this._replayed > 1100) { this._replayed = Date.now(); this._drawn = false; this._requestRender(true); } }, 150); this._requestRender(true);
    }
    _stopAgain() { if (!this._past) return; clearInterval(this._againT); this._past = null; nowMs = () => Date.now(); if (this._map) { this._map.fast = 1; this._map.mem = null; } const c = this._cover; this._cover = null; setTimeout(() => c && c.remove(), 350); this._drawn = false; this._requestRender(true); }
    _st(id) { const v = this._past && id ? this._past.st(id) : undefined; return v === undefined ? super._st(id) : v; }
    _tv(key) { const v = this._past ? this._past.tv(key) : undefined; return v === undefined ? super._tv(key) : v; }
    // Until its pictures are here (or if they can't be loaded) the page keeps the plain tiles and the drawn plan
    _mapOk() { return Boolean(this._map && this._map.ready); }
    // The weather with a number in it: hero.weather, or hero.spare while that one has none
    _wx() { const h = this._config.hero || {}, ok = (s) => s && !/^(unavailable|unknown)$/.test(s.state) && s.attributes && Number.isFinite(parseFloat(s.attributes.temperature)); return [h.weather, h.spare].filter(Boolean).map((e) => this._st(e)).find(ok) || this._st(h.weather); }
    _wind() { const a = (this._wx() || {}).attributes || {}, n = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v)); return [n(a.wind_bearing), n(a.wind_speed)]; }
    // Whose birthday it is: map.birthdays: { calendar, names }: an all-day "Ann's Birthday" today, for the names on the list. Asked once an hour
    _birthday() {
      const b = ((this._config.wall || {}).map || {}).birthdays; if (!b) return ""; const d = new Date(Date.now()), k = `${d.toDateString()} ${d.getHours()}`, day = new Date(d.getFullYear(), d.getMonth(), d.getDate()); if (this._born && this._born.day !== d.toDateString()) this._born = null;
      if (this._bornK !== k && this._hass && this._hass.callApi) { this._bornK = k; Promise.resolve(this._hass.callApi("GET", `calendars/${b.calendar}?start=${encodeURIComponent(day.toISOString())}&end=${encodeURIComponent(new Date(day.getTime() + 864e5).toISOString())}`)).then((l) => { const own = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, name = (b.names || []).find((n) => (l || []).some((e) => ((e.start || {}).date || e.start) === own && new RegExp(`^${n}['\u2019]?s? birthday$`, "i").test(String(e.summary || "").trim()))) || ""; this._born = { day: d.toDateString(), name, days: (l || []).filter((e) => (e.start || {}).date).map((e) => String(e.summary || "")) }; this._requestRender(true); }).catch(() => { this._bornK = ""; }); }
      return b.show || (this._born || {}).name || "";
    }
    // A school bag on the way out in the morning or home in the afternoon. map.school: { "a name in the list": the name in the calendar }: not on weekends, in June, or on a day the calendar has a break for them
    _bag(name) { const n = ((this._config.wall.map || {}).school || {})[name], d = new Date(Date.now()), h = d.getHours() + d.getMinutes() / 60, B = this._born; return n && B && B.days && d.getDay() % 6 && d.getMonth() !== 5 && ((h >= 6 && h < 9.5) || (h >= 13 && h < 18)) && !B.days.some((x) => x.toLowerCase().includes(n.toLowerCase()) && /break|no school|teacher work|holiday|closed|vacation/i.test(x)) ? [[232, 146, 44], [46, 92, 168], [70, 140, 92]][Object.keys(this._config.wall.map.school).indexOf(name) % 3] : null; }
    // A new parcel: map.people.driver.when: a template "seconds|carrier". What is less than 10 minutes old and new since the page was opened is carried in
    _driver() {
      const D = ((this._config.wall.map || {}).people || {}).driver, M = this._map && this._map.men; if (!D || !M) return; const [at, who] = String(this._tv(D.when) || "").split("|"); if (!Number(at)) return; if (this._dropped === undefined) { this._dropped = at; return; } if (at === this._dropped) return; this._dropped = at; if (Date.now() / 1000 - Number(at) > 600) return;
      const box = ((this._config.wall.map || {}).things || [])[0], xy = box && String(this._tv(box.at_t) || ""); if (!xy) return; if (M.deliver(xy, { amazon: [38, 72, 112], ups: [92, 60, 34], fedex: [84, 48, 128], usps: [92, 132, 178], dhl: [226, 176, 40] }[String(who).toLowerCase()] || [96, 112, 104])) { this._carried = Date.now(); const show = () => { this._carried = 0; this._drawn = false; this._requestRender(true); }; M.laid = show; setTimeout(() => { if (this._carried) show(); }, 60000); this._drawn = false; this._requestRender(true); }
    }
    // 1 while it rains, then less and less for 3 hours, in four steps
    _wetNow(word) { const k = this._past || this, t = nowMs(); if (/rain|pour|hail|snow/.test(word || "")) k._rained = t; const h = (t - (k._rained || 0)) / 36e5; return h < 0.02 ? 1 : h < 3 ? Math.ceil((1 - h / 3) * 4) / 4 : 0; }
    _outside() { const s = this._skyOnly(); if (!s) return s; const word = (this._wx() || {}).state, g = ((this._hass || {}).config) || {}, wet = this._wetNow(word), sun = (this._st(((this._config.wall.map || {}).sky || {}).sun || "sun.sun") || {}).attributes || {}, out = s.night && Number.isFinite(g.latitude) && Number.isFinite(g.longitude) ? moonLook(s, moonAt(nowMs(), g.latitude, g.longitude), word) : s; return { ...out, ...(wet ? { wet } : {}), ...(((this._config.wall.map || {}).sky || {}).seasons ? { season: seasonOf(new Date(nowMs())) } : {}), ...(!s.fx && /partly/.test(word || "") && sun.elevation > 6 ? { fx: "cloud" } : {}) }; }
    _skyOnly() { const c = (this._config.wall.map || {}).sky, wx = c && this._wx(), a = ((this._st((c || {}).sun || "sun.sun") || {}).attributes) || {}; return c ? skyLook((wx || {}).state, Number.isFinite(a.elevation) ? a.elevation : -7, Number(a.azimuth) || 180) : null; }
    // The vacuum on the map, from above; it glides to the next room
    _bot(at) { return `<g class="bot" style="transform:translate(${at[0]}px,${at[1]}px)"><circle class="glow" r="24"/><circle class="b1" r="18"/><circle class="b2" r="13"/><path class="b3" d="M-13 -9A16 16 0 0 1 13 -9"/><circle class="b4" r="5.5"/><circle class="b5" cx="0" cy="10" r="2.2"/></g>`; }
    // map.things: [{ name, at_t: a template with "x,y" (empty: not there), tap }]: a parcel on the ground
    _things() { return ((this._config.wall.map || {}).things || []).map((t) => { const at = String((this._carried && Date.now() - this._carried < 60000 ? "" : this._tv(t.at_t)) || "").split(",").map(Number); return at.length === 2 && at.every(Number.isFinite) ? `<g class="parcel" role="button" aria-label="${esc(t.name)}" transform="translate(${at[0]} ${at[1]})"${this._regAction(t.tap)}><circle r="44" fill="transparent"/><ellipse cx="3" cy="17" rx="29" ry="9" fill="#0007"/><path d="M-24 -8L0 -17L24 -8L24 13L0 23L-24 13Z" fill="#b98a55"/><path d="M-24 -8L0 2L0 23L-24 13Z" fill="#a0733f"/><path d="M-24 -8L0 -17L24 -8L0 2Z" fill="#d9ac74"/><path d="M-13 -12L11 -3L11 4L16 2L16 -5L-8 -14Z" fill="#efd9b0"/></g>` : ""; }).join(""); }
    _mapWord(t, at, up) { return t.map((l, i) => `<text class="${up ? "up" : ""}" x="${at[0]}" y="${at[1] + 9 + (i - (t.length - 1) / 2) * 30}">${esc(l)}</text>`).join(""); }
    // map.view: [x, y, width, height], the part of the picture to show (all of it without)
    _mapBody(inner, extra = "") { const [w, h] = this._config.wall.map.size, [x, y, a, b] = this._config.wall.map.view || [0, 0, w, h], pc = (n) => `${+(n * 100).toFixed(3)}%`; return `<div class="hm${this._config.wall.map.sky ? " out" : ""}" style="--ar:${a / b};--cx:${pc(-x / a)};--cy:${pc(-y / b)};--cw:${pc(w / a)};--ch:${pc(h / b)}"><div class="fit"><svg viewBox="${x} ${y} ${a} ${b}" role="group" aria-label="House Map">${inner}</svg></div>${extra ? `<div class="ex">${extra}</div>` : ""}</div>`; }
    // Cameras on the map. The icon glows while the camera sees someone and for a minute after
    _sees(x) {
      const s = this._st(x.sees), ago = s ? Date.now() - Date.parse(s.last_changed) : NaN, seen = (this._glowed = this._glowed || new Set()), at = (this._glowT = this._glowT || {});
      const stuck = Boolean(s && s.state === "on" && ago >= 600000), on = Boolean(s) && !stuck && (s.state === "on" || (s.state === "off" && ago < 60000 && seen.has(x.sees))); // on for 10 minutes: the sensor hangs, nobody stands there that long
      if (s && s.state === "on" && !stuck) seen.add(x.sees); else if (!on) seen.delete(x.sees);
      clearTimeout(at[x.sees]); if (on && ago >= 0) at[x.sees] = setTimeout(() => this._requestRender(true), (s.state === "on" ? 600500 : 60500) - ago);
      return on;
    }
    _camIcon(x) {
      const gone = (this._st(x.entity) || {}).state === "unavailable", on = !gone && this._sees(x);
      const [a, b] = x.at;
      // A white camera on a wall bracket, seen from above like the house: it points where it looks (x.look: degrees, 0 = right, 90 = down) and is lit from above whichever way that is. Someone there: its light comes on and it lights up what it sees
      const look = Number(x.look) || 0, r = (look * Math.PI) / 180, u = Math.cos(r), v = Math.sin(r) * 0.78, f = (n) => +n.toFixed(1), at = (d, dy = 0) => `${f(u * d)},${f(v * d + dy)}`, bar = (dy, d = 9) => `M${at(-d, dy)} L${at(d, dy)}`;
      const open = 0.34 + 0.6 * Math.max(0, Math.sin(r)), el = Number((((this._st(((this._config.wall.map.sky) || {}).sun) || {}).attributes) || {}).elevation ?? 20), day = 0.45 + 0.55 * Math.min(1, Math.max(0, (el + 6) / 14)); // how much of its face shows; dimmer at night, like the yard
      return `<g class="cam${on ? " on" : ""}${gone ? " gone" : ""}" aria-label="${esc(`${x.name} Camera${on ? ", Someone There" : gone ? ", Offline" : ""}`)}" transform="translate(${a} ${b})"${this._regAction(null, null, () => this._openCam(x))}><circle class="hit" r="58"/><g transform="rotate(${look})"><path class="beam" d="M16,-7 L132,-62 A146,146 0 0 1 132,62 L16,7 Z"/></g><ellipse class="shade" cx="3" cy="13" rx="27" ry="15"/><g class="body" style="--day:${day.toFixed(2)}" transform="scale(.9)"><ellipse class="plate" cx="${f(-u * 27)}" cy="${f(-v * 27 + 3)}" rx="${f(4 + 5 * Math.abs(Math.sin(r)))}" ry="9"/><path class="mount" stroke-width="7" stroke-linecap="round" d="M${at(-26, 3)} L${at(-14, 3)}"/><path class="edge" stroke-width="25" stroke-linecap="round" d="${bar(0.6)}"/><path class="shell" stroke-width="22" stroke-linecap="round" d="${bar(0)}"/><path class="top" stroke-width="15" stroke-linecap="round" d="${bar(-2.6)}"/><path class="shine" stroke-width="4" stroke-linecap="round" d="${bar(-6, 6)}"/><g transform="translate(${at(13)}) rotate(${f((Math.atan2(v, u) * 180) / Math.PI)})"><ellipse class="rim" rx="${f(11.6 * open)}" ry="11.6"/><ellipse class="face" cx=".8" rx="${f(10.2 * open)}" ry="10.2"/><ellipse class="ring" cx="1" rx="${f(6.6 * open)}" ry="6.6"/><ellipse class="lens" cx="1.2" rx="${f(5 * open)}" ry="5"/></g><circle class="glint" cx="${f(u * 14 - 1.6)}" cy="${f(v * 14 - 2)}" r="1.4"/><circle class="lamp" cx="${f(u * 1)}" cy="${f(v * 1 - 3)}" r="2.6"/></g></g>`;
    }
    _camCall(x, action) { const [d, n] = String((this._config.wall.map || {}).cam_service || "").split("."); return n ? Promise.resolve().then(() => this._hass.callService(d, n, { cam: x.entity, action })) : Promise.resolve(); }
    // One camera over the whole page. A battery camera has to wake up: until then its last picture. The service starts it and ends it (its timer runs while it may be shown), this only asks.
    // from: the camera that was open until now: opening this one ends it, so it isn't closed on its own
    // map.cam_still: opens on the last sighting (its photo, what it was and when) without waking the camera; Watch Live starts it
    _openCam(x, from) {
      if (this._live) return;
      if (this._lost) return void this._toast("Not Connected");
      if ((this._st(x.entity) || {}).state === "unavailable") return void this._toast(`${x.name} Camera Is Offline`);
      const all = (this._config.wall.map || {}).cams || [];
      const el = Object.assign(document.createElement("div"), { className: "live" });
      el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", `${x.name} Camera`);
      el.innerHTML = `<header><h2>${esc(x.name)}<small role="status"></small></h2>${all.length > 1 ? `<nav aria-label="Cameras">${all.map((y, n) => `<button type="button" data-cam="${n}" aria-pressed="${y === x}">${esc(y.name)}</button>`).join("")}</nav>` : ""}<button type="button" class="again" hidden>Try Again</button><button type="button" class="shut">Close</button></header><div class="view"><img alt="" hidden><div class="film"></div></div>`;
      const still = Boolean(this._config.wall.map.cam_still), v = (this._live = { x, el, film: null, from, still });
      for (const b of el.querySelectorAll("[data-cam]")) b.addEventListener("click", () => this._swapCam(all[b.dataset.cam]));
      el.querySelector(".shut").addEventListener("click", () => this._shutCam());
      el.querySelector(".again").addEventListener("click", (e) => { if (!e.currentTarget.hidden) this._askCam(); }); // once per question
      el.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); this._shutCam(); } });
      this._sheetEl.after(el);
      this._behind(true);
      this._syncBack();
      el.querySelector(".shut").focus();
      if (still) {
        if (from) { this._camCall(from, "close").catch(() => {}); v.from = null; }
        v.end = setTimeout(() => this._shutCam(), 180000);
        this._stillCam(v); return void this._drawCam();
      }
      const cam = this._st(x.entity) || {}, ev = this._st(x.fallback), pic = (s) => s && s.state !== "unavailable" && (s.attributes || {}).entity_picture, own = pic(cam), snap = pic(ev), evAt = ev ? Date.parse(ev.state) : NaN, late = snap && !(own && Date.parse(cam.last_changed) > evAt), img = el.querySelector("img");
      v.when = late && Number.isFinite(evAt) ? ` · ${seenAt(ev.state)}` : "";
      img.onload = () => { img.hidden = false; };
      img.onerror = () => { img.hidden = true; v.when = ""; if (late && own) { img.onerror = null; img.src = own; } };
      if (late || own) img.src = late ? snap : own;
      if (from) { v.t = setTimeout(() => this._askCam(), 700); this._drawCam(); } else this._askCam(); // someone looking for the right camera: only the one they stop at is woken
    }
    // The last sighting. x.seen: { photo: entity with the saved photo, text: entity that says "seconds|what it was" }; without one (or until there is one) the camera's own last picture
    _stillCam(v) {
      const { x, el } = v, s = x.seen || {}, said = String((this._st(s.text) || {}).state || "").match(/^(\d{9,})(?:\.\d+)?\|(.*)$/), url = (e) => { const a = this._st(e); return a && a.state !== "unavailable" && (a.attributes || {}).entity_picture; };
      const ev = this._st(x.fallback), evAt = ev ? Date.parse(ev.state) : NaN, shot = said && url(s.photo);
      const src = shot ? `${shot}${shot.includes("?") ? "&" : "?"}v=${said[1]}` : (Number.isFinite(evAt) && url(x.fallback)) || url(x.entity) || url(x.fallback) || "";
      const at = shot ? new Date(said[1] * 1000).toISOString() : src && Number.isFinite(evAt) && src === url(x.fallback) ? ev.state : "";
      v.said = shot ? said[2].trim() : ""; v.when = at ? ` · ${seenWhen(at)}` : "";
      const key = shot ? said[1] : at || "x"; if (v.key === key) return;
      v.key = key;
      const img = el.querySelector("img"); img.onload = () => { img.hidden = false; }; img.onerror = () => { img.hidden = true; };
      if (src) img.src = src;
    }
    _swapCam(x) {
      const v = this._live; if (!v || v.x === x || this._lost || (this._st(x.entity) || {}).state === "unavailable") return;
      const from = v.asked ? v.x : v.from;
      this._live = null; for (const t of [v.t, v.end, v.lead, v.look]) clearTimeout(t);
      v.el.remove(); this._openCam(x, from);
    }
    // The device's Back closes the camera, not the page: an open camera is one step in the browser's history, taken out again when it is closed any other way
    // The same goes for every pop-up and question here.
    _marked() { return Boolean((history.state || {}).wallPop); }
    _syncBack() {
      if (this._leaving || !this.isConnected) return;
      const open = Boolean(this._confirmState || this._live || this._sheet), on = this._marked();
      if (open && !on) history.pushState({ wallPop: true }, "");
      else if (!open && on) { this._leaving = true; history.back(); }
    }
    _wentBack() {
      if (this._leaving) { this._leaving = false; return void this._syncBack(); }
      if (this._marked()) return; // still on it: something opened over the pop-up was closed
      if (this._confirmState) this._closeConfirm(); else if (this._live) this._shutCam(); else if (this._sheet) this._closeSheet();
    }
    _openConfirm(tap) { super._openConfirm(tap); this._syncBack(); }
    _closeConfirm() { super._closeConfirm(); this._syncBack(); }
    _closeSheet() { super._closeSheet(); this._syncBack(); }
    _executeTap(tap) {
      if (tap && tap.action === "replay") return void this._again();
      if (this._lost && tap && (tap.action === "perform" || tap.action === "dial")) return void this._toast("Not Connected");
      if (tap && tap.action === "mode") { this._mode = tap.mode; this._picked.clear(); return void this._requestRender(true); }
      // Leaving a pop-up for another page: its step has to be out of the history first, or it would take the new page with it
      if (this._sheet && tap && (tap.action === "navigate" || tap.action === "more-info")) {
        this._closeSheet();
        const t0 = Date.now(), go = () => { if (this._leaving && Date.now() - t0 < 500) return void setTimeout(go, 20); super._executeTap(tap); };
        return void go();
      }
      if (tap && tap.undo) this._offerUndo(tap); // before it is sent: afterwards nothing is on
      super._executeTap(tap); this._syncBack();
    }
    _askCam() {
      const v = this._live; if (!v) return;
      const busy = (this._st(v.x.entity) || {}).state === "streaming" && (this._st(v.x.timer) || {}).state !== "active"; // still ending the last time: it has to finish first
      Object.assign(v, { from: null, asked: Date.now(), limit: busy ? 190000 : 85000, busy, was: false, bad: false });
      clearTimeout(v.t); v.t = setTimeout(() => this._drawCam(), v.limit + 100);
      clearTimeout(v.end); v.end = null;
      this._camCall(v.x, "open").catch(() => { if (this._live === v) { v.bad = true; this._drawCam(); } });
      this._drawCam();
    }
    _drawCam() {
      const v = this._live; if (!v) return;
      for (const b of v.el.querySelectorAll("[data-cam]")) b.disabled = (this._st(this._config.wall.map.cams[b.dataset.cam].entity) || {}).state === "unavailable";
      v.el.classList.toggle("still", Boolean(v.still && !v.asked));
      if (v.still && !v.asked) {
        this._stillCam(v);
        const line = v.el.querySelector("small"), go = v.el.querySelector(".again"), say = v.said ? `${v.said.replace(/[.\s]+$/, "")}${v.when}` : v.when ? `Last Seen${v.when}` : "Last Picture";
        if (line.textContent !== say) line.textContent = say;
        go.hidden = false; go.textContent = "Watch Live"; return;
      }
      if (!v.asked) { v.el.querySelector("small").textContent = `Waking Up The Camera · Last Picture${v.when}`; return; }
      const live = (this._st(v.x.entity) || {}).state === "streaming" && (this._st(v.x.timer) || {}).state === "active", on = (this._st(v.x.timer) || {}).state === "active", over = !live && ((v.was && !on) || v.bad || Date.now() - v.asked >= v.limit);
      if (live) {
        v.was = true;
        // The camera says it is running a second or two before its video is there. Asked too soon, the request fails and is only tried again 10 seconds later
        const lead = (v.up = v.up || Date.now()) + (this._config.wall.map.cam_lead ?? 3000) - Date.now();
        if (!v.film && lead > 0) { clearTimeout(v.lead); v.lead = setTimeout(() => this._drawCam(), lead); }
        else if (!v.film) this._filmCam(v); else if (v.film.setConfig) v.film.hass = this._hass;
      }
      else if (v.up) { v.up = 0; v.film = null; v.shown = false; v.el.querySelector(".film").replaceChildren(); }
      // The camera runs before its video is on the screen: until then this is still the last picture, and it says so
      if (live && !v.shown) { v.shown = this._airs(v.el.querySelector(".film")); if (!v.shown) { clearTimeout(v.look); v.look = setTimeout(() => this._drawCam(), 400); } }
      const airing = Boolean(live && v.shown);
      v.el.classList.toggle("airing", airing);
      const say = airing ? "Live · A Few Seconds Behind" : live ? `Starting The Video · Last Picture${v.when}` : over ? (v.was ? "Paused To Save Battery" : `Camera Didn't Answer · Last Picture${v.when}`) : `${v.busy ? "Getting Ready · Up To 2 Minutes" : "Waking Up The Camera"} · Last Picture${v.when}`, line = v.el.querySelector("small"), again = v.el.querySelector(".again");
      if (line.textContent !== say) line.textContent = say;
      again.hidden = !over; again.textContent = v.was ? "Keep Watching" : "Try Again";
      if (over) v.end = v.end || setTimeout(() => this._shutCam(), 45000); // nobody is looking any more: back to the house
    }
    _airs(root) { for (const e of root.querySelectorAll("*")) if ((e.localName === "video" && e.readyState > 1) || (e.localName === "img" && e.naturalWidth > 0) || (e.shadowRoot && this._airs(e.shadowRoot))) return true; return false; }
    async _filmCam(v) {
      const mark = (v.film = {});
      try {
        const make = (await window.loadCardHelpers()).createCardElement, none = { action: "none" };
        if (this._live !== v || v.film !== mark) return;
        const el = make({ type: "picture-entity", entity: v.x.entity, camera_view: "live", show_name: false, show_state: false, tap_action: none, hold_action: none, double_tap_action: none });
        el.hass = this._hass; v.film = el;
        v.el.querySelector(".film").replaceChildren(el);
      } catch (e) { if (this._live === v && v.film === mark) { v.film = null; v.bad = true; } }
    }
    _shutCam() {
      const v = this._live; if (!v) return;
      this._live = null; clearTimeout(v.t); clearTimeout(v.end); clearTimeout(v.lead);
      v.el.remove(); this._behind(false);
      this._syncBack();
      const x = v.asked ? v.x : v.from; if (x) this._camCall(x, "close").catch(() => {});
    }
    _drawDial() {
      const c = (this._config.wall || {}).dial;
      if (!c) return;
      const now = this._dialNow(c), can = now && (!c.step_t || this._truthy(c.step_t)), step = (by, sign, aria) => `<div class="stp" aria-label="${aria}"${this._regAction({ action: "dial", by, dial: c })}>${sign}</div>`;
      this._put(this._parts.dial, `<div class="in"${this._regAction(c.tap)}><b class="num">${esc(this._tv(c.now_t))}</b><div>${esc(c.name || "Inside")}<small>${esc(this._tv(c.line_t))}</small></div></div>${can ? `<div class="set">${step(-1, "−", "Cooler")}<b class="num"></b>${step(1, "+", "Warmer")}</div>` : ""}${(c.buttons || []).filter((b) => this._isShown(b)).map((b) => this._big(b)).join("")}`);
      this._dialText();
    }
    // The number moves with the finger; the buttons around it stay the same ones
    _dialText() {
      const c = (this._config.wall || {}).dial, el = this._parts && this._parts.dial.querySelector(".set b"), now = c && el && this._dialNow(c);
      if (now) { el.textContent = `${now.v}°`; el.classList.toggle("wait", now.wait); }
    }
    _renderSheet() { super._renderSheet(); this._dialText(); }
  }
  if (!customElements.get("wall-home-card")) customElements.define("wall-home-card", WallCard);
  // Shows the first card of another dashboard, so a login can open to it without a second copy of its settings.
  // { from: "dashboard-path", hide_menu: true }: hide_menu puts the side menu away once per page load (the button at the top still opens it)
  // hide_bar: true: also hides Home Assistant's bar at the top while this page is open; holding the clock 2 seconds brings it back for 2 minutes
  class WallFrame extends HTMLElement {
    setConfig(c) { if (!c || !c.from) throw new Error("wall-frame-card: from is needed"); this._c = c; this.style.display = "block"; }
    set hass(h) {
      this._h = h;
      if (this._c.hide_menu && !this._hid) { this._hid = true; this._menu = h.dockedSidebar !== undefined && h.dockedSidebar !== "always_hidden"; this._put(); }
      if (this._card) this._card.hass = h; else this._load();
    }
    connectedCallback() {
      if (this._c && this._c.hide_bar) {
        if (!this._holds) {
          this._holds = true;
          const stop = () => { clearTimeout(this._hold); this._hold = null; };
          this.addEventListener("pointerdown", (e) => { stop(); if (e.composedPath().some((x) => x.classList && x.classList.contains("clk"))) this._hold = setTimeout(() => { this._bar(true); clearTimeout(this._shown); this._shown = setTimeout(() => this._bar(false), 120000); }, 2000); });
          for (const n of ["pointerup", "pointercancel", "pointerleave"]) this.addEventListener(n, stop);
        }
        this._bar(false);
      }
      this._put(); if (this._h && !this._card) this._load(); if (this._c && this._c.refresh) this._w = setInterval(() => this._check(), 60000); }
    disconnectedCallback() { clearTimeout(this._t); this._t = null; clearInterval(this._w); clearTimeout(this._hold); clearTimeout(this._shown); this._bar(true); this._root = null; }
    // The bar belongs to the page this card is on (hui-root). When Home Assistant builds it differently one day, the bar just stays
    _bar(show) {
      if (!this._root) { let n = this; while (n && n.localName !== "hui-root") n = n.parentNode || n.host; this._root = n || null; }
      const root = this._root, bar = root && root.shadowRoot && root.shadowRoot.querySelector(".header");
      if (!bar) return;
      bar.style.display = show ? "" : "none";
      if (show) root.style.removeProperty("--header-height"); else root.style.setProperty("--header-height", "0px");
      window.dispatchEvent(new Event("resize")); // the page measures again how much room it has
    }
    // refresh: true: a screen nobody reloads by hand. When the page or its cards were changed it loads itself again, once nobody is using it
    async _check() {
      if (this._old) { if (this._card && this._card.resting !== false) this._reload(); return; }
      if (this._asking || !this._card || Date.now() - (this._checked || 0) < 590000) return;
      this._asking = true; this._checked = Date.now();
      try {
        const now = JSON.stringify(await Promise.all([this._h.callWS({ type: "lovelace/resources" }), this._h.callWS({ type: "lovelace/config", url_path: this._c.from })]));
        if (this._was === undefined) this._was = now; else if (now !== this._was) this._old = true;
      } catch (e) { /* offline: next time */ } finally { this._asking = false; }
    }
    _reload() { location.reload(); }
    _put() { if (this._menu && this.isConnected) { this._menu = false; this.dispatchEvent(new CustomEvent("hass-dock-sidebar", { detail: { dock: "always_hidden" }, bubbles: true, composed: true })); } }
    async _load() {
      if (this._busy || this._t) return;
      this._busy = true;
      try {
        const cfg = await this._h.callWS({ type: "lovelace/config", url_path: this._c.from }), card = cfg.views[0].cards[0], tag = String(card.type).replace(/^custom:/, "");
        // the card's own file may arrive a moment after this one
        if (!customElements.get(tag)) await Promise.race([customElements.whenDefined(tag), new Promise((r) => setTimeout(r, 15000))]);
        const el = document.createElement(tag);
        el.setConfig(card); el.hass = this._h;
        this.replaceChildren(el); this._card = el;
      } catch (e) {
        this.innerHTML = `<div role="status" style="padding:40px;text-align:center;font-size:18px">Couldn't Load This Page · Trying Again</div>`;
        if (this.isConnected) this._t = setTimeout(() => { this._t = null; this._load(); }, 10000);
      } finally { this._busy = false; }
    }
    getCardSize() { return 12; }
  }
  if (!customElements.get("wall-frame-card")) customElements.define("wall-frame-card", WallFrame);
  if (!customElements.get("scene-home-card")) customElements.define("scene-home-card", SceneCard);
  if (!customElements.get("truck-xray-card")) customElements.define("truck-xray-card", class extends SceneCard {});
};

// Cameras you swipe sideways. Pictures are swapped in place, so an update never moves the swipe.
const seenWhen = (iso) => { // like seenAt, but an earlier day keeps its time: "Tue 5:20 PM", older than 6 days "Dec 12, 5:20 PM"
  const d = new Date(iso), s = seenAt(iso), t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return !s || s === t ? s : Date.now() - d < 5184e5 ? `${d.toLocaleDateString("en-US", { weekday: "short" })} ${t}` : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${t}`;
};
const seenAt = (iso) => {
  const d = new Date(iso);
  if (!Number.isFinite(+d)) return "";
  const t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === new Date(Date.now()).toDateString() ? t : `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`;
};
class SwipeCams extends HTMLElement {
  setConfig(c) {
    if (!c || !Array.isArray(c.items)) throw new Error("swipe-cams-card: items must be an array");
    this._c = c;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>:host{display:block}.s{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;border-radius:var(--cr,26px);margin:var(--bleed,0)}.s::-webkit-scrollbar{display:none}
button{flex:0 0 90%;scroll-snap-align:start;position:relative;aspect-ratio:16/10;border:0;padding:0;border-radius:var(--cr,26px);overflow:hidden;background:var(--in,#222);color:#fff;font:700 16px var(--font,sans-serif);cursor:pointer}button:only-child{flex-basis:100%}@media(min-width:720px){button{flex-basis:100%}}
img{width:100%;height:100%;object-fit:cover;display:block}img[hidden]{display:none}span{position:absolute;inset:auto 0 0;padding:34px 18px 14px;text-align:left;background:linear-gradient(transparent,#000a)}
em{position:absolute;right:10px;top:10px;font-size:13px;white-space:nowrap;font-style:normal;padding:3px 9px;border-radius:10px;background:#000a}em:empty{display:none}
.s.g{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:8px;overflow:visible;border-radius:0}.g button{border-radius:var(--cr,16px)}.g span{padding:24px 12px 8px;font-size:14px}.g+.d{display:none}@media(max-width:390px){.g em{right:6px;top:6px;font-size:12px;padding:2px 7px}}
.d{display:flex;justify-content:center;gap:2px;margin-top:4px}.d i{width:8px;height:8px;margin:6px 4px;border-radius:9px;background:var(--muted,#888);opacity:.6;transition:width .2s}button:active{opacity:.7}button.old img{filter:grayscale(.75) brightness(.72)}.old em{background:var(--warn,#ecb35f);color:#1b1512}.d i.on{width:22px;opacity:1;background:var(--acc,#fff)}:focus-visible{outline:3px solid var(--acc,#fff);outline-offset:-3px}</style><div class="s${c.grid ? " g" : ""}" role="group" aria-label="Cameras">${c.items.map((i, n) => `<button type="button" data-n="${n}"><img alt="" hidden><span></span><em></em></button>`).join("")}</div><div class="d" aria-hidden="true">${c.items.map((_, n) => `<i class="${n ? "" : "on"}"></i>`).join("")}</div>`;
    const s = this.shadowRoot.querySelector(".s"), dots = [...this.shadowRoot.querySelectorAll(".d i")];
    s.addEventListener("scroll", () => { const w = s.firstElementChild ? s.firstElementChild.offsetWidth + 10 : 1, end = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4; const at = end ? dots.length - 1 : Math.round(s.scrollLeft / w); dots.forEach((d, i) => d.classList.toggle("on", i === at)); }, { passive: true });
    s.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: c.items[b.dataset.n].entity }, bubbles: true, composed: true })); });
    s.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; const b = d && e.target.closest("button"); const n = b && (d > 0 ? b.nextElementSibling : b.previousElementSibling); if (n) { e.preventDefault(); n.focus(); n.scrollIntoView({ inline: "start", block: "nearest", behavior: "smooth" }); } });
    if (this._h) this._sync();
  }
  set hass(h) { this._h = h; this._sync(); }
  // When cameras reconnect, their last change is the reconnect, not a picture: the history knows the last real one
  async _past() {
    const ids = this._c.items.flatMap((i) => [i.entity, i.fallback]).filter(Boolean);
    const key = this._c.items.map((i) => ((this._h.states || {})[i.entity] || {}).last_changed).join("|");
    if (this._pastKey === key || typeof this._h.callWS !== "function") return;
    this._pastKey = key;
    try {
      const got = await this._h.callWS({ type: "history/history_during_period", start_time: new Date(Date.now() - 3 * 864e5).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true });
      const at = {};
      for (const i of this._c.items) {
        let best = 0;
        for (const x of (got && got[i.fallback]) || []) { const t = Date.parse(x.s); if (t > best) best = t; }
        const cam = (got && got[i.entity]) || [];
        // a still is left when a live view ends
        cam.forEach((x, n) => { if (x.s === "streaming" || (n && cam[n - 1].s === "streaming")) best = Math.max(best, x.lu * 1000); });
        const gone = cam.filter((x, n) => n && /^un(available|known)$/.test(cam[n - 1].s)).pop();
        at[i.entity] = { best, back: gone ? gone.lu * 1000 : 0 };
      }
      if (this._pastKey !== key) return;
      this._at = at;
      this.shadowRoot.querySelectorAll("button").forEach((b) => { b._key = ""; });
      this._sync();
    } catch (e) {}
  }
  connectedCallback() { this._timer = this._timer || setInterval(() => this._sync(), 10000); }
  disconnectedCallback() { clearInterval(this._timer); this._timer = null; }
  _sync() {
    if (!this._c || !this._h || !this.shadowRoot) return;
    this._past();
    const tick = Math.floor(Date.now() / 10000);
    this.shadowRoot.querySelectorAll("button").forEach((b, n) => {
      const it = this._c.items[n], st = (this._h.states || {})[it.entity], pic = st && st.state !== "unavailable" && st.attributes && st.attributes.entity_picture;
      const img = b.querySelector("img"), label = pic ? it.name : `${it.name} · Offline`, cap = b.querySelector("span");
      if (cap.textContent !== label) cap.textContent = label;
      if (!pic) { img.hidden = true; b.classList.remove("old"); b._key = ""; b.querySelector("em").textContent = ""; return; }
      const ev = it.fallback && (this._h.states || {})[it.fallback], evPic = ev && ev.state !== "unavailable" && ev.attributes && ev.attributes.entity_picture;
      const key = `${pic}|${evPic || ""}|${tick}`;
      if (b._key === key) return;
      b._key = key;
      // A battery camera only has the last still it took, so the tile says when that was
      const load = (url, when, next) => {
        const pre = new Image();
        pre.onload = () => {
          if (b._key !== key && !img.hidden) return;
          const old = Date.now() - Date.parse(when) > (this._c.old || 60) * 60000;
          img.src = pre.src; img.hidden = false; b.classList.toggle("old", old); b.querySelector("em").textContent = when ? `${old ? "Last Picture " : ""}${seenAt(when)}` : "Last Picture";
        };
        pre.onerror = () => { if (next) next(); else if (b._key === key) { img.hidden = true; b.classList.remove("old"); b.querySelector("em").textContent = "No Picture"; } };
        pre.src = `${url}${url.includes("?") ? "&" : "?"}t=${tick}`;
      };
      // Live view and motion each leave their own picture: show the newer one, the other only if it won't load
      const past = (this._at || {})[it.entity], since = Date.parse(st.last_changed);
      const real = past && past.back && Math.abs(since - past.back) < 5000 ? (past.best ? new Date(past.best).toISOString() : "") : st.last_changed;
      const live = [pic, real], shot = evPic && [evPic, ev.state];
      const [first, second] = shot && st.state !== "streaming" && Date.parse(shot[1]) > (Date.parse(live[1]) || 0) ? [shot, live] : [live, shot];
      load(...first, second ? () => load(...second) : null);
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
    const days = this._c.days || 14, lag = this._c.lag || 0, d = new Date(); // lag: the number for a day arrives this many days later
    const from = new Date(d.getFullYear(), d.getMonth(), d.getDate() - days + 1 - lag);
    try {
      const r = await this._h.callWS({ type: "recorder/statistics_during_period", start_time: from.toISOString(), statistic_ids: [this._c.entity], period: "day", types: ["change"] });
      const got = new Map(((r && r[this._c.entity]) || []).map((x) => [new Date(x.start).toDateString(), Math.max(0, Number(x.change) || 0)]));
      this._rows = [...Array(days)].map((_, i) => { const t = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i); return [t, got.get(new Date(t.getFullYear(), t.getMonth(), t.getDate() + lag).toDateString()) || 0]; });
      this._err = false;
    } catch (e) { this._err = !this._rows; }
    this._draw();
  }
  _draw() {
    const c = this._c, r = this._rows || [], max = Math.max(1, ...r.map((x) => x[1])), top = r.reduce((a, b) => (b[1] > (a ? a[1] : 0) ? b : a), null);
    const n = (v) => v.toLocaleString("en-US", { maximumFractionDigits: v < 10 ? 1 : 0 }), u = c.unit || "";
    const at = (x) => `${n(x[1])} ${u} · ${x[0].toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`;
    const text = this._err ? "Couldn't Load This" : !this._rows ? "Loading…" : !top ? "Nothing Yet" : `${c.best || "Longest"}: ${at(top)}`;
    this.shadowRoot.innerHTML = `<style>:host{display:block;background:var(--cb,var(--surface));border-radius:var(--cr,26px);border-top:var(--ct,0);padding:var(--cp,20px);color:var(--text);font-family:var(--font)}h2{margin:0;font-family:var(--hf,inherit);font-size:var(--hs,20px);font-weight:var(--hh,700)}.b{display:flex;gap:4px;height:120px;margin:16px 0 6px}.b button{border:0;background:none;padding:0;font:inherit;cursor:pointer;flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;text-align:center;font-size:13px;font-weight:600;color:var(--muted)}.b i{display:block;background:var(--acc);border-radius:5px 5px 0 0;min-height:3px;opacity:.55;margin-bottom:4px}.b .top i{opacity:1}h2+p{margin-top:8px}p{margin:0;font-size:14px;font-weight:600;color:var(--muted)}</style><h2>${esc(c.title)}</h2>${top ? `<div class="b" role="group" aria-label="${esc(text)}">${r.map((x) => `<button type="button" class="${x === top ? "top" : ""}" aria-label="${esc(at(x))}"><i style="height:${((x[1] / max) * 92).toFixed(1)}px"></i>${"SMTWTFS"[x[0].getDay()]}</button>`).join("")}</div>` : ""}<p aria-live="polite">${esc(text)}</p>`;
    // tapping a day shows its number
    this.shadowRoot.querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => { this.shadowRoot.querySelectorAll("button").forEach((o) => o.classList.toggle("top", o === b)); this.shadowRoot.querySelector("p").textContent = at(r[i]); }));
  }
  getCardSize() { return 3; }
}
if (!customElements.get("stat-bars-card")) customElements.define("stat-bars-card", StatBars);

// A month at a glance. Calendars, day marks and the shaded-day rule all come from the config.
const dayOf = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const kOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const gap = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const rx = (t) => { try { return new RegExp(t, "i"); } catch (e) { return /$^/; } };
const time = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const md = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const plain = (t) => String(t || "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>|<\/(p|div|li)>/gi, "\n").replace(/<\/?[a-z][^>]*>/gi, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 300);
const LONG = 4;
class MonthCard extends HTMLElement {
  setConfig(c) {
    if (!c || !Array.isArray(c.calendars) || !c.calendars.length) throw new Error("month-card: calendars must be a list");
    this._c = c;
    this._off = 0; this._sel = null; this._hide = new Set(); this._open = new Set(); this._more = false; this._ev = null; this._err = ""; this._key = "";
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).addEventListener("click", (e) => this._tap(e));
    }
    this._draw();
    if (this._h) this._load();
  }
  set hass(h) { this._h = h; if (this._c && (!this._at || Date.now() - this._at > 300000 || this._day !== kOf(new Date(Date.now())))) this._load(); }
  connectedCallback() { this._timer = this._timer || setInterval(() => this._h && this._load(), 300000); if (this._c) this._draw(); }
  disconnectedCallback() { clearInterval(this._timer); this._timer = null; }
  getCardSize() { return 10; }
  _span() {
    const n = new Date(Date.now()), today = new Date(n.getFullYear(), n.getMonth(), n.getDate()), first = new Date(n.getFullYear(), n.getMonth() + this._off, 1);
    const from = plus(first, -first.getDay()), len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return { today, first, from, cells: Math.ceil((first.getDay() + len) / 7) * 7 };
  }
  async _load() {
    const seq = (this._seq = (this._seq || 0) + 1), s = this._span(), ahead = plus(s.today, (this._c.days || 14) + 1);
    this._at = Date.now(); this._day = kOf(s.today);
    if (this._c.brief) { s.from = s.today; s.cells = Math.max(2, 1 + (Number(this._c.ahead) || 0)); }
    const last = plus(s.from, s.cells), a = s.from < s.today ? s.from : s.today, b = last > ahead ? last : ahead;
    // rules look at a nearby day (a weekend asks about its Friday), so read a week extra on both sides
    const q = `?start=${encodeURIComponent(plus(a, -7).toISOString())}&end=${encodeURIComponent(plus(b, 7).toISOString())}`;
    const got = await Promise.all(this._c.calendars.map(async (c) => { try { const r = await this._h.callApi("GET", `calendars/${c.entity}${q}`); return Array.isArray(r) ? r : null; } catch (e) { return null; } }));
    if (seq !== this._seq) return;
    const bad = this._c.calendars.filter((_, i) => !got[i]).map((c) => c.name);
    this._err = !bad.length ? "" : bad.length === got.length ? "Couldn't Load Calendars" : `Couldn't Load ${bad.join(", ")}`;
    if (bad.length < got.length) this._ev = this._named(this._parse(got), a, b);
    this._draw();
  }
  _parse(got) {
    const out = [], seen = new Map();
    got.forEach((list, ci) => (list || []).forEach((e) => {
      if (!e || !e.start) return;
      const all = !e.start.dateTime, st = all ? dayOf(e.start.date) : new Date(e.start.dateTime);
      if (!st || isNaN(st)) return;
      let en = all ? dayOf(e.end && e.end.date) : new Date((e.end && e.end.dateTime) || st);
      if (!en || isNaN(en) || en < st) en = all ? plus(st, 1) : st;
      const d0 = new Date(st.getFullYear(), st.getMonth(), st.getDate()), endDay = all ? plus(en, -1) : plus(new Date(en - 1 < st ? st : en - 1), 0);
      const v = { ci, all, st, en, d0, d1: endDay < d0 ? d0 : endDay, title: String(e.summary || "Busy").trim(), loc: String(e.location || "").trim(), desc: plain(e.description), cals: [ci] };
      // `maybe: true` on a calendar: a title ending in "?" or notes starting with "Maybe" is only a maybe
      if ((this._c.calendars[ci] || {}).maybe && (/\?\s*$/.test(v.title) || /^\s*maybe\b/i.test(v.desc))) { v.maybe = true; v.title = v.title.replace(/[\s?]+$/, "") || v.title; }
      const id = `${+st}|${+en}|${v.title.toLowerCase()}`, was = seen.get(id);
      if (was) { was.cals.push(ci); was.loc = was.loc || v.loc; was.desc = was.desc || v.desc; return; }
      seen.set(id, v); out.push(v);
    }));
    return out.map((v, i) => ({ ...v, id: String(i), long: v.all && gap(v.d0, v.d1) + 1 >= LONG })).sort((a, b) => a.d0 - b.d0 || b.all - a.all || a.st - b.st || a.title.localeCompare(b.title));
  }
  // Marks with a name ("12-25", "Christmas") are listed like events, unless a calendar already has that name that day
  _named(evs, a, b) {
    const out = [];
    for (let d = a; d < b; d = plus(d, 1)) for (const m of this._c.marks || []) {
      const day = d, is = (v) => +v.d0 === +day && v.title.toLowerCase().replace(/ day$/, "") === m.name.toLowerCase().replace(/ day$/, "");
      if (m.name && m.date && kOf(d).endsWith(m.date) && !evs.some(is)) out.push({ ci: -1, mark: true, all: true, st: d, en: plus(d, 1), d0: d, d1: d, title: m.name, loc: "", desc: "", cals: [-1], id: `h${kOf(d)}`, long: false });
    }
    return out.concat(evs).sort((x, y) => x.d0 - y.d0);
  }
  _on(d, hidden) { return (this._ev || []).filter((v) => v.d0 <= d && v.d1 >= d && (hidden || v.cals.some((c) => !this._hide.has(c)))); }
  _shaded(d) {
    const s = this._c.shade;
    if (!s || !this._ev || (s.from && kOf(d) < s.from)) return false;
    const has = (day, t) => t && this._on(day, true).some((v) => rx(t).test(v.title));
    if (has(d, s.yes)) return true;
    if (has(d, s.no)) return false;
    return (s.rules || []).some((r) => {
      if (!(r.days || []).includes(d.getDay())) return false;
      if (!r.unless) return true;
      const back = r.check === undefined ? 0 : (d.getDay() - r.check + 7) % 7;
      return !has(plus(d, -back), r.unless);
    });
  }
  _marks(d, evs) {
    const out = [];
    for (const m of this._c.marks || []) if ((m.date ? kOf(d).endsWith(m.date) : evs.some((v) => rx(m.match).test(v.title))) && !out.includes(m.text)) out.push(m.text);
    return out;
  }
  // Short list for a home page: today and tomorrow, what's left of them opens in place, a tap tells more
  set soon(t) { t = t || ""; if (t !== (this._soon || "")) { this._soon = t; this._draw(); } }
  _brief(s) {
    const c = this._c, max = c.max || 3, name = (v) => v.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    const day = (n) => {
      const d = plus(s.today, n), seen = new Set(), pre = `${n}-`;
      const evs = this._on(d).filter((v) => { const k = c.calendars[v.ci] || {}; return !(k.skip && rx(k.skip).test(v.title)) && !(n && v.long && v.d0 <= s.today) && (v.all || v.en > Date.now()) && !seen.has(name(v)) && seen.add(name(v)); })
        .map((v) => ({ ...v, title: `${(v.all && (c.calendars[v.ci] || {}).before) || ""}${v.title.replace(/\s*\[[^\]]*\]\s*$/, "")}` }));
      const all = this._rows(evs, null, pre).split(/(?=<button type="button" data-ev)/).filter(Boolean), open = this._open.has(pre) || all.length <= max;
      return (open ? all : all.slice(0, max)).join("") + (all.length > max ? `<button type="button" class="mo" id="m${n}" data-ev="${pre}" aria-expanded="${open}">${open ? "Show Less" : `+${all.length - max} More`}</button>` : "");
    };
    // ahead: days: on quiet days what comes after tomorrow, up to `max` lines in all
    const today = day(0), next = day(1), used = `${today}${next}`.split("data-ev").length - 1, soon = [];
    for (let n = 2; n <= (Number(c.ahead) || 0) && used + soon.length < max; n++) { const d = plus(s.today, n), had = new Set(soon.map(name)); for (const v of this._on(d)) if (v.d0.getTime() === d.getTime() && !((c.calendars[v.ci] || {}).skip && rx(c.calendars[v.ci].skip).test(v.title)) && !had.has(name(v)) && used + soon.length < max) { had.add(name(v)); soon.push({ ...v, title: v.title.replace(/\s*\[[^\]]*\]\s*$/, "") }); } }
    this.rows = used + soon.length;
    const wait = this._ev ? "" : `<p>${esc(this._err || "Loading…")}</p>`, link = typeof c.link === "string" ? c.link : "";
    return `<section class="b"><h2>Today${link ? `<button type="button" class="go" id="go" data-link="1">Calendar ›</button>` : ""}</h2>${wait || today || "<p>Nothing Left Today</p>"}${wait ? "" : `<h3>Tomorrow${this._soon ? `<span>${esc(this._soon)}</span>` : ""}</h3>${next || "<p>Nothing Scheduled</p>"}${soon.length ? `<div class="soon"><h3>Coming Up</h3>${this._rows(soon, (v) => v.d0.toLocaleDateString("en-US", { weekday: "short", day: "numeric" }), "s-")}</div>` : ""}`}${this._err && this._ev ? `<p class="err">${esc(this._err)}</p>` : ""}</section>`;
  }
  _rows(evs, when, pre = "") {
    // "Ann - Winter Break" and "Ben - Winter Break" on the same dates share one row
    const list = [], by = new Map();
    for (const v of evs) {
      const m = v.long && /^([^-–]{1,24}?)\s+[-–]\s+(.+)$/.exec(v.title), k = m && `${m[2].toLowerCase()}|${+v.d1}`;
      if (k && by.has(k)) { by.get(k).who.push(m[1]); continue; }
      const r = { v, who: m ? [m[1]] : [], base: m ? m[2] : "" };
      if (k) by.set(k, r);
      list.push(r);
    }
    return list.map(({ v, who, base }) => {
      const key = pre + v.id, open = this._open.has(key), more = pre || v.loc || v.desc, name = who.length > 1 ? `${base} · ${who.join(", ")}` : v.title;
      const past = !v.all && v.en <= Date.now(), t = v.long ? `Thru ${md(v.d1)}` : v.all ? "All Day" : time(v.st);
      const sub = [v.maybe ? "Maybe" : "", when ? (v.long || v.all ? "" : t) : !v.all && v.en > v.st ? `Until ${time(v.en)}` : "", v.loc && !open ? v.loc.split(/[,\n]/)[0] : ""].filter(Boolean).join(" · ");
      return `<${more ? `button type="button" data-ev="${key}"${pre ? ` id="e${key}"` : ""} aria-expanded="${open}"` : "div"} class="r${past ? " past" : ""}${v.maybe ? " mb" : ""}"><b class="w">${esc(when ? when(v) : t)}</b><span><i style="background:${this._col(v.ci)}"></i>${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ""}${open ? `<small class="full">${esc([pre && this._full(v), v.loc, v.desc].filter(Boolean).join("\n"))}</small>` : ""}</span></${more ? "button" : "div"}>`;
    }).join("");
  }
  _full(v) {
    const d = (x) => x.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), days = +v.d1 > +v.d0 ? `${d(v.d0)} To ${d(v.d1)}` : d(v.d0);
    return [days, v.all ? "All Day" : `${time(v.st)}${v.en > v.st ? ` To ${time(v.en)}` : ""}`, v.mark ? "Holiday" : `${(this._c.calendars[v.ci] || {}).name || ""} Calendar`.trim()].join(" · ");
  }
  _col(i) { const c = String((this._c.calendars[i] || {}).color || ""); return /^#[0-9a-f]{3,8}$/i.test(c) ? c : "var(--acc)"; }
  _tap(e) {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.link) { history.pushState(null, "", this._c.link); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); return; }
    if (d.go !== undefined) { this._off = d.go === "0" ? 0 : this._off + Number(d.go); this._sel = null; this._load(); }
    else if (d.day) this._sel = this._sel === d.day ? null : d.day;
    else if (d.ev) this._open.has(d.ev) ? this._open.delete(d.ev) : this._open.add(d.ev);
    else if (d.cal) this._hide.has(+d.cal) ? this._hide.delete(+d.cal) : this._hide.add(+d.cal);
    else if (d.more) this._more = !this._more;
    this._draw(b.id);
  }
  _draw(focus) {
    if (!this._c || !this.shadowRoot) return;
    const s = this._span(), c = this._c, tk = kOf(s.today), month = s.first.toLocaleDateString("en-US", { month: "long", ...(s.first.getFullYear() === s.today.getFullYear() ? {} : { year: "numeric" }) });
    let shade = false;
    const cells = [...Array(s.cells)].map((_, i) => {
      const d = plus(s.from, i);
      if (d.getMonth() !== s.first.getMonth()) return "<span></span>";
      const k = kOf(d), evs = this._on(d), sh = this._shaded(d), marks = this._marks(d, evs), sec = d.getDay() === 0 || d.getDate() === 1;
      // a long event is named where it starts (and again each week); a line runs along the bottom of all its days
      const base = (v) => v.title.replace(/^[^-–]{1,24}?\s+[-–]\s+/, ""), same = new Map();
      for (const v of evs) if (v.long) { const k = `${base(v).toLowerCase()}|${+v.d1}`; same.set(k, same.has(k) ? { ...same.get(k), title: base(v) } : v); }
      const longs = [...same.values()];
      const list = evs.filter((v) => !v.mark && (!v.long || +v.d0 === +d)), names = list.concat(sec ? longs.filter((v) => +v.d0 !== +d) : []);
      shade = shade || sh;
      const say = [d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }), sh ? c.shade.name : "", ...evs.filter((v) => v.mark).map((v) => v.title), list.length ? `${list.length} ${list.length === 1 ? "event" : "events"}${list.some((v) => v.maybe) ? `, ${list.filter((v) => v.maybe).length} maybe` : ""}` : "", ...longs.filter((v) => +v.d0 !== +d).map((v) => v.title)].filter(Boolean).join(", ");
      return `<button type="button" id="d${k}" data-day="${k}" class="d${sh ? " sh" : ""}${k === tk ? " now" : ""}${k < tk ? " old" : ""}" aria-label="${esc(say)}" aria-pressed="${this._sel === k}"><b>${d.getDate()}</b><em>${marks.slice(0, 2).map(esc).join("")}</em><i class="dots">${[...new Set(list.map((v) => v.cals.find((x) => !this._hide.has(x))))].slice(0, 4).map((x) => `<u style="background:${this._col(x)}"></u>`).join("")}</i><span class="names${names.length === 1 ? " one" : ""}" lang="en">${names.slice(0, 2).map((v) => `<s${v.maybe ? ` class="mb"` : ""} style="--e:${this._col(v.ci)}">${esc(v.title)}</s>`).join("")}${names.length > 2 ? `<s>+${names.length - 2}</s>` : ""}</span>${longs.length ? `<i class="lg">${longs.slice(0, 2).map((v) => `<u style="background:${this._col(v.cals.find((x) => !this._hide.has(x)))}"></u>`).join("")}</i>` : ""}</button>`;
    });
    const sel = this._sel ? dayOf(this._sel) : s.today, dayEv = this._on(sel), soon = [];
    for (const v of this._ev || []) if (v.d0 > s.today && gap(s.today, v.d0) <= (c.days || 14) && v.cals.some((x) => !this._hide.has(x))) soon.push(v);
    const max = c.max || 6, show = this._more ? soon : soon.slice(0, max);
    const wait = this._ev ? "" : `<p>${esc(this._err || "Loading…")}</p>`, isToday = kOf(sel) === tk;
    const full = sel.toLocaleDateString("en-US", { weekday: isToday ? "short" : "long", month: "short", day: "numeric" });
    const css = `<style>
:host{display:block;color:var(--text);font:600 16px/1.35 var(--font,system-ui,sans-serif)}*{box-sizing:border-box;min-width:0}button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
:host([tight]) .soon,:host([tight="2"]) .b h3~:is(.r,p,.mo){display:none}.all{display:grid;gap:var(--sg,20px)}section{background:var(--cb,var(--surface));border-radius:var(--cr,26px);border-top:var(--ct,0);padding:var(--cp,16px)}h2{margin:0 var(--ix,4px) 8px;font-family:var(--hf,inherit);font-size:var(--hs,20px);font-weight:var(--hh,700);display:flex;justify-content:space-between;align-items:baseline;gap:10px}h2 span{font-family:var(--font);font-size:14px;font-weight:600;color:var(--muted)}
.nav{display:flex;align-items:center;margin-bottom:6px}.nav h2{flex:1;margin:0 var(--ix,4px)}.nav button{min-width:46px;height:46px;border-radius:16px;background:var(--in);margin-left:6px;padding:0 12px;font-weight:700;display:grid;place-items:center}.nav svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.g{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px var(--dg,4px)}.g .h{text-align:center;font-size:13px;color:var(--muted);padding:4px 0}
.d{background:var(--dc,var(--in));border-radius:var(--dr,12px);border-top:var(--ct,0);height:60px;padding:5px 6px;text-align:left;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;font-size:14px}.d b{font-weight:700;line-height:1.1}.d em{font-style:normal;font-size:17px;line-height:1;height:18px;color:var(--warn);font-weight:800;white-space:nowrap}
.d.old{opacity:.6}.d{position:relative}.d.sh{background:var(--shb,color-mix(in srgb,var(--info) 34%,var(--surface)))}.d.sh::before{content:"";position:absolute;inset:0 0 auto;height:var(--shl,0);background:var(--info)}.d.now{box-shadow:inset 0 0 0 3px var(--acc);opacity:1}.d[aria-pressed=true]{background:var(--text);color:var(--bg);opacity:1}
.dots{display:flex;gap:3px;height:6px}.dots u{width:6px;height:6px;border-radius:6px}.names{display:none}.lg{position:absolute;inset:auto 0 0;display:grid;gap:2px}.lg u{height:4px}.d:has(.lg){padding-bottom:11px}button:active{opacity:.6}
.key{display:flex;flex-wrap:wrap;gap:0 2px;margin-top:8px;font-size:14px}.key>*{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 6px;border-radius:14px}.key i{width:11px;height:11px;border-radius:4px}.key button[aria-pressed=false]{opacity:.45;text-decoration:line-through}
.r{width:100%;display:grid;grid-template-columns:88px 1fr;gap:12px;padding:12px var(--ix,4px);border-top:1px solid var(--lr,var(--line));text-align:left;font-weight:700;align-items:baseline;overflow-wrap:anywhere}h2+.r{border:0}.r .w{color:var(--acc);font-weight:800}.r span i{display:inline-block;width:9px;height:9px;border-radius:9px;margin-right:8px}.r small{display:block;font-size:14px;font-weight:600;color:var(--muted)}.r .full{white-space:pre-line;margin-top:4px}${c.big ? ".r{font-size:18px}.r .w{white-space:nowrap}.b .r{grid-template-columns:104px 1fr}.b button.r{grid-template-columns:104px 1fr 12px}.r small,h3{font-size:16px}" : ""}.r.past,.mb{opacity:.7}button.r{grid-template-columns:88px 1fr 12px}button.r::after{content:"";align-self:center;width:8px;height:8px;border:solid var(--muted);border-width:0 2px 2px 0;transform:rotate(45deg)}h3 span{margin-left:10px;font-weight:600;color:var(--text)}button.r[aria-expanded=true]::after{transform:rotate(-135deg)}.b .r{border:0;padding:9px var(--ix,4px)}h3{margin:14px var(--ix,4px) 2px;font-size:15px;font-weight:600;color:var(--muted)}.go{font:600 15px var(--font);color:var(--muted);min-height:44px;margin:-10px 0;padding:0}
p{margin:0;padding:6px var(--ix,4px);color:var(--muted)}.err{color:var(--bad)}.mo{min-height:44px;color:var(--acc);font-weight:700;padding:0 4px}
@media(min-width:720px){.all{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}.m{grid-column:span 2}.names.one s{-webkit-line-clamp:4!important}.d{height:116px;padding:6px}.d em{position:absolute;right:6px;top:5px}.d{position:relative;justify-content:flex-start;gap:3px}.dots{display:none}.names{display:block;font-size:13px;line-height:1.3}.names s{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;text-decoration:none;overflow:hidden;line-height:1.15;margin-bottom:4px;overflow-wrap:break-word;border-left:3px solid var(--e);padding-left:4px}.r{grid-template-columns:78px 1fr}button.r{grid-template-columns:78px 1fr 12px}}
@media(min-width:1200px){.all.wide{grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);grid-template-rows:auto 1fr;column-gap:40px}.wide .m{grid-column:1;grid-row:1/3}}
</style>`;
    this.shadowRoot.innerHTML = css + (c.brief ? this._brief(s) : `<div class="all${c.wide ? " wide" : ""}"><section class="m"><div class="nav"><h2>${esc(month)}</h2>${this._off ? `<button type="button" id="n0" data-go="0">Today</button>` : ""}<button type="button" id="np" data-go="-1" aria-label="Month before"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" id="nn" data-go="1" aria-label="Month after"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div><div class="g">${["S", "M", "T", "W", "T", "F", "S"].map((x) => `<span class="h" aria-hidden="true">${x}</span>`).join("")}${cells.join("")}</div>
<div class="key">${shade ? `<span><i style="background:var(--shk,color-mix(in srgb,var(--info) 60%,var(--surface)))"></i>${esc(c.shade.name)}</span>` : ""}${c.calendars.map((x, i) => `<button type="button" id="c${i}" data-cal="${i}" aria-pressed="${!this._hide.has(i)}"><i style="background:${this._col(i)}"></i>${esc(x.name)}</button>`).join("")}</div>${this._err && this._ev ? `<p class="err">${esc(this._err)}</p>` : ""}</section>
<section><h2>${isToday ? "Today" : esc(full)}${isToday ? `<span>${esc(full)}</span>` : ""}</h2>${wait || this._rows(dayEv) || "<p>Nothing Planned</p>"}</section>
<section><h2>Coming Up</h2>${wait || this._rows(show, (v) => v.d0.toLocaleDateString("en-US", gap(s.today, v.d0) < 7 ? { weekday: "short" } : { month: "short" }) + ` ${v.d0.getDate()}`) || "<p>Nothing Planned</p>"}${soon.length > max ? `<button type="button" class="mo" id="more" data-more="1">${this._more ? "Show Less" : `+${soon.length - max} More`}</button>` : ""}</section></div>`);
    const f = focus && this.shadowRoot.getElementById(focus);
    if (f) f.focus({ preventScroll: true });
    if (c.brief) return;
    // the next thing today goes in the sky above
    const next = this._on(s.today).find((v) => !v.all && v.st > Date.now()) || soon.find((v) => !v.long);
    const say = !this._ev ? "" : next ? `${next.title.replace(/\|/g, "/")}|${gap(s.today, next.d0) === 0 ? "Today" : gap(s.today, next.d0) === 1 ? "Tomorrow" : next.d0.toLocaleDateString("en-US", { weekday: "long" })}${next.all ? "" : ` · ${time(next.st)}`}` : "Nothing Planned|";
    if (say && this.isConnected) this.dispatchEvent(new CustomEvent("scene-title", { detail: say, bubbles: true, composed: true }));
  }
}
if (!customElements.get("month-card")) customElements.define("month-card", MonthCard);

// Who came by: the latest photo, a timeline of the day, the cameras and the visit list. Reads the visit log (a to-do list with JSON notes).
const PEOPLE = /\b(m[ae]n|wom[ae]n|person|people|adults?|driver|kids?|child(ren)?|boys?|girls?|toddler|worker|someone|figure|neighbor)\b/i;
const DROP = /\b(deliver\w*|courier|mail ?(man|woman|carrier|truck)|postal|amazon|ups|fedex|usps|dhl|package)\b/i;
const BEAST = /\b(cats?|kitty|kitten|dogs?|puppy|birds?|coyotes?|rabbits?|javelinas?|raccoons?|animals?)\b/i;
const BLANK = /^(an? )?empty\b|\b(nobody|no one|no-one)\b|\b(corrupt\w*|garbled|unreadable)\b|no visible subject/i;
const KIND = { people: ["People", "var(--acc)"], delivery: ["Deliveries", "var(--on)"], animals: ["Animals", "var(--good)"], other: ["Other", "var(--info)"], family: ["Likely Family", "var(--muted)"] };
// (unbreakable spaces, so "48 min" never splits over two lines)
const stay = (m) => { const n = Math.round(m); return (n < 1 ? "Under 1 min" : n < 60 ? `${n} min` : `${Math.floor(n / 60)} hr${n % 60 ? ` ${n % 60} min` : ""}`).replace(/ /g, "\u00a0"); };
const secs = (st) => { const a = st && st.attributes && Number(st.attributes.timestamp), d = st && Date.parse(String(st.state).replace(" ", "T")); return a > 0 ? a : Number.isFinite(d) ? d / 1000 : 0; };
class WhoCard extends HTMLElement {
  setConfig(c) {
    if (!c || !c.entity) throw new Error("visits-day-card: entity is required");
    this._c = c; this._v = null; this._err = false; this._back = 0; this._pick = null; this._only = ""; this._n = this._few(); this._fam = false; this._blank = false; this._bad = new Set(); this._was = undefined;
    if (!this.shadowRoot) {
      const r = this.attachShadow({ mode: "open" });
      r.innerHTML = `<style>
:host{display:block;color:var(--text);font:600 16px/1.35 var(--font,system-ui,sans-serif)}*{box-sizing:border-box;min-width:0}button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
.all{display:grid;gap:var(--sg,20px)}section{background:var(--cb,var(--surface));border-radius:var(--cr,26px);border-top:var(--ct,0);padding:var(--cp,18px)}h2{margin:0 0 12px;font-family:var(--hf,inherit);font-size:var(--hs,20px);font-weight:var(--hh,700);display:flex;justify-content:space-between;align-items:baseline;gap:10px}h2 span{font-family:var(--font);font-weight:600;font-size:14px;color:var(--muted)}p{margin:0;color:var(--muted)}
#top{padding:0;border:0;overflow:hidden;margin:var(--bleed,0)}.ph{position:relative;display:block;width:100%;background:var(--in);overflow:hidden}.ph img{width:100%;height:100%;object-fit:cover;display:block;position:absolute;inset:0}.ph svg{position:absolute;left:50%;top:42%;translate:-50% -50%;width:44px;fill:none;stroke:var(--muted);stroke-width:1.8}
.hero{aspect-ratio:16/10}.cap{position:absolute;inset:auto 0 0;padding:56px 20px 14px;text-align:left;color:#fff;background:linear-gradient(transparent,#000d);font-size:15px}.cap b{display:block;font-family:var(--hf,inherit);font-size:var(--hs,20px);line-height:1.2;font-weight:var(--hh,800);margin-bottom:4px;text-wrap:pretty;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.tag{position:absolute;left:14px;top:14px;background:var(--surface);color:var(--text);border-radius:14px;padding:6px 12px;font-size:14px;font-weight:700}.tag.live{background:var(--bad);color:var(--bg)}
.nav{display:flex;align-items:center;margin-bottom:12px}.nav h2{flex:1;margin:0;display:block}.nav h2 span{display:block}.nav button{width:46px;height:46px;border-radius:16px;background:var(--in);margin-left:6px;display:grid;place-items:center}.nav button[disabled]{opacity:.35}.nav svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.rib{position:relative;height:72px;background:var(--in);border-radius:16px;padding:0 14px}.in{position:relative;height:100%}.in button{position:absolute;bottom:0;width:26px;margin-left:-13px;height:100%;display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px}.in u{width:12px;height:46px;border-radius:6px;background:var(--k)}.in .family u{height:16px;opacity:.7}.in [aria-pressed=true]{z-index:1}.in [aria-pressed=true] u{box-shadow:0 0 0 3px var(--surface),0 0 0 6px var(--text)}.in>i{position:absolute;top:0;bottom:0;width:2px;background:var(--text);opacity:.35}
.hr{display:flex;justify-content:space-between;font-size:13px;color:var(--muted);margin:6px 0 4px}.key{display:flex;flex-wrap:wrap;gap:0 2px;font-size:14px}.key button{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 7px;border-radius:14px}.key i{width:11px;height:11px;border-radius:4px;background:var(--k)}.key [aria-pressed=true]{background:var(--in)}
.dy{font-size:14px;color:var(--muted);margin:12px 0 2px}.v{width:100%;display:grid;grid-template-columns:112px 1fr;gap:14px;padding:10px 0;text-align:left;align-items:center;border-top:1px solid var(--lr,var(--line))}.dy+.v{border:0}.v .ph{aspect-ratio:16/11;border-radius:14px}.v .ph svg{width:28px;top:50%}.v b{display:block;font-weight:700;line-height:1.25;overflow-wrap:anywhere}.v small{display:block;font-size:14px;color:var(--muted);margin-top:2px}.v[aria-current=true] .ph{box-shadow:0 0 0 3px var(--acc)}
.more{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.more button{min-height:46px;padding:0 16px;border-radius:16px;background:var(--in);font-weight:700}
dialog{border:0;padding:0;margin:auto;max-width:min(96vw,1200px);background:none;color:#fff}dialog::backdrop{background:#000d}dialog img{display:block;max-width:100%;max-height:76vh;margin:auto;border-radius:16px}dialog p{color:#fff;padding:14px 4px}button:active{opacity:.65}dialog button{display:block;margin:auto;min-height:48px;padding:0 28px;border-radius:16px;background:#fff;color:#111;font-weight:700}
@media(min-width:720px){.all{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:start}.left,.right{display:grid;gap:var(--sg,20px)}}@media(max-width:719px){.left,.right{display:contents}}
</style><div class="all"><div class="left"><section id="top"></section><section id="day"></section><section id="live"></section></div><div class="right"><section id="list"></section></div></div><dialog aria-label="Photo"></dialog>`;
      r.addEventListener("click", (e) => this._tap(e));
      r.addEventListener("error", (e) => { const i = e.target; if (i.tagName === "IMG" && i.closest(".ph")) { this._bad.add(i.dataset.k); i.remove(); } }, true);
      const watch = () => window.harPrivatePhotos && window.harPrivatePhotos.watch(r, () => this._h);
      if (window.harPrivatePhotos) watch(); else setTimeout(() => { watch(); this._draw(); }, 1500);
    }
    const live = this._$("live");
    live.innerHTML = ""; live.hidden = !(c.cameras || []).length;
    if (!live.hidden) {
      live.innerHTML = `<h2>Cameras <span>Tap For Live</span></h2>`;
      this._cams = document.createElement("swipe-cams-card"); this._cams.setConfig({ grid: true, items: c.cameras }); live.appendChild(this._cams);
      if (this._h) this._cams.hass = this._h;
    }
    this._draw();
    if (this._h) this.hass = this._h;
  }
  _$(id) { return this.shadowRoot.getElementById(id); }
  getCardSize() { return 12; }
  _s(k) { const st = this._c[k] && (this._h.states || {})[this._c[k]]; return st && !/^(unknown|unavailable|)$/.test(st.state) ? st : null; }
  set hass(h) {
    this._h = h;
    if (!this._c) return;
    if (this._cams) this._cams.hass = h;
    const st = (h.states || {})[this._c.entity], key = st ? `${st.state}|${st.last_updated}` : "";
    if (key !== this._was) { this._was = key; this._load(); }
    const now = JSON.stringify([this._here(), new Date(Date.now()).toDateString(), Math.floor(Date.now() / 6e5)]);
    if (now !== this._nowKey) { this._nowKey = now; this._draw(); }
  }
  // Someone is here right now (the visit has not been closed yet)
  _here() {
    const on = this._s("active"), last = secs(this._s("last"));
    if (!on || on.state !== "on" || Date.now() / 1000 - last > 600) return null;
    const t = (k) => (this._s(k) || {}).state || "", a = secs(this._s("start")) || last;
    return { live: true, t: a, e: last, m: (last - a) / 60, n: Number(t("count")) || 1, cams: t("cams"), desc: t("desc"), img: t("pic"), kind: t("family") ? "family" : this._kind(t("desc")) };
  }
  _kind(d) { return DROP.test(d) ? "delivery" : PEOPLE.test(d) ? "people" : BEAST.test(d) ? "animals" : "other"; }
  async _load() {
    const seq = (this._seq = (this._seq || 0) + 1);
    let items = null;
    try { items = (await this._h.callWS({ type: "todo/item/list", entity_id: this._c.entity })).items; } catch (e) {}
    if (seq !== this._seq) return;
    this._err = !Array.isArray(items);
    if (!this._err) {
      this._v = items.map((i) => { try { return JSON.parse(i.description); } catch (e) { return null; } }).filter((d) => d && Number(d.t) > 0).map((d) => {
        const t = Number(d.t), m = Math.max(0, Number(d.m) || 0), desc = String(d.desc || "").trim();
        return { t, e: Number(d.e) || t + m * 60, m, n: Math.max(1, Math.round(Number(d.n) || 1)), cams: String(d.cams || ""), desc, img: String(d.img || ""), kind: d.q === true ? "family" : this._kind(desc), blank: m <= 2 && BLANK.test(desc) && !PEOPLE.test(desc.replace(BLANK, "")) };
      }).sort((a, b) => b.t - a.t);
      if (!this._opened && Number(this._c.open)) { this._opened = true; const v = this._v.find((x) => x.t === Number(this._c.open)); if (v) { this._pick = v.t; this._back = this._ago(v); } }
    }
    this._draw();
  }
  _few() { return window.matchMedia && window.matchMedia("(min-width:720px)").matches ? 6 : this._c.max || 8; }
  _ago(v) { return gap(new Date(v.t * 1000), new Date(Date.now())); }
  _ph(v, cls) {
    const ok = v.img && !this._bad.has(v.img), src = !ok ? "" : window.harPrivatePhotos ? window.harPrivatePhotos.attr(v.img, esc) : /^\/media\//.test(v.img) ? "" : `src="${esc(v.img)}"`;
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>${src ? `<img ${src} data-k="${esc(v.img)}" alt="" ${cls ? "" : 'loading="lazy"'}>` : ""}`;
  }
  _line(v) { return [v.cams, v.n > 1 ? stay(v.m) : ""].filter(Boolean).join(" · "); }
  _dayName(ago, d) { return ago === 0 ? "Today" : ago === 1 ? "Yesterday" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }); }
  _tap(e) {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.close !== undefined) return void this.shadowRoot.querySelector("dialog").close();
    if (d.big !== undefined) return void this._big();
    if (d.v) { this._pick = Number(d.v); if (d.up) this._$("top").scrollIntoView({ block: "center", behavior: "smooth" }); }
    else if (d.go) { this._back = Math.max(0, this._back + Number(d.go)); this._pick = null; this._n = this._few(); }
    else if (d.kind) this._only = this._only === d.kind ? "" : d.kind;
    else if (d.act === "more") this._n += 20;
    else if (d.act === "fam") this._fam = !this._fam;
    else if (d.act === "blank") this._blank = !this._blank;
    else return;
    const id = b.id;
    this._draw();
    const f = id && this._$(id); if (f) f.focus({ preventScroll: true });
  }
  _big() {
    const v = this._shown, g = this.shadowRoot.querySelector("dialog");
    if (!v || !v.img || this._bad.has(v.img) || !g.showModal) return;
    const at = new Date(v.t * 1000);
    g.innerHTML = `<img ${window.harPrivatePhotos ? window.harPrivatePhotos.attr(v.img, esc) : ""} alt=""><p>${esc(v.desc)}<br>${esc(`${this._dayName(this._ago(v), at)} ${time(at)}${v.n > 1 && v.e > v.t ? ` to ${time(new Date(v.e * 1000))}` : ""} · ${v.cams}${v.n > 1 ? ` · ${v.n} Sightings` : ""}`)}</p><button type="button" data-close>Close</button>`;
    g.showModal();
  }
  _draw() {
    if (!this._c || !this._h) return;
    const here = this._here(), all = (this._v || []).filter((v) => !v.blank), day = (this._v || []).filter((v) => this._ago(v) === this._back && !v.blank);
    const base = plus(new Date(Date.now()), -this._back), wait = this._v ? "" : this._err ? "Couldn't Load Visits" : "Loading…";
    const today = (this._v || []).filter((x) => !this._ago(x) && !x.blank && x.kind !== "family").length, sky = here ? `Someone Here Now|${here.cams.includes(",") ? `On ${here.cams.split(",").length} Cameras` : here.cams}` : this._v ? `${today || "No"} ${today === 1 ? "Visit" : "Visits"}|Today` : "";
    if (sky && sky !== this._sky && this.isConnected) { this._sky = sky; this.dispatchEvent(new CustomEvent("scene-title", { detail: sky, bubbles: true, composed: true })); }
    // Top: the one you tapped, someone here now, or the latest that is not likely family
    const v = (this._pick && (this._v || []).find((x) => x.t === this._pick)) || (!this._back && here) || (this._back ? day : all).find((x) => x.kind !== "family") || day[0] || (this._back ? null : all[0]);
    this._shown = v;
    const at = v && new Date(v.t * 1000), when = v && `${this._ago(v) ? `${this._dayName(this._ago(v), at)} ` : ""}${time(at)}`;
    this._put("top", !v ? `<div class="ph hero">${this._ph({})}<div class="cap"><b>${esc(wait || "No Visits")}</b></div></div>` : `<button type="button" class="ph hero" id="hero" data-big aria-label="Open photo: ${esc(v.desc || v.cams)}">${this._ph(v, 1)}${v.live ? `<span class="tag live">Here Now</span>` : v.kind === "family" ? `<span class="tag">Likely Family</span>` : ""}<div class="cap"><b>${esc(v.desc || "No Description")}</b>${esc(`${when} · ${this._line(v)}`)}</div></button>`);
    // Day: one mark per visit
    const hrs = day.map((x) => { const d = new Date(x.t * 1000); return d.getHours() + d.getMinutes() / 60; }), wide = hrs.some((h) => h < 6 || h > 22), h0 = wide ? 0 : 6, span = wide ? 24 : 16, X = (h) => (((h - h0) / span) * 100).toFixed(2);
    const count = (k) => day.filter((x) => x.kind === k).length, fams = count("family"), seen = day.length - fams, drops = count("delivery"), say = seen ? [`${seen} ${seen === 1 ? "Visit" : "Visits"}`, drops && `${drops} ${drops === 1 ? "Delivery" : "Deliveries"}`].filter(Boolean).join(" · ") : "";
    const nd = new Date(Date.now()), nh = nd.getHours() + nd.getMinutes() / 60, lab = [...Array(5)].map((_, i) => { const h = h0 + (i * span) / 4; return `<span>${(h % 24) % 12 || 12} ${h % 24 < 12 ? "AM" : "PM"}</span>`; }).join("");
    const oldest = this._v && this._v.length ? this._ago(this._v[this._v.length - 1]) : 0, arrow = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
    this._put("day", `<div class="nav"><h2>${esc(this._dayName(this._back, base))}<span>${esc(wait || say || (fams ? "Likely Family Only" : "No Visits"))}</span></h2><button type="button" id="gp" data-go="1" aria-label="Day before"${this._back >= oldest ? " disabled" : ""}>${arrow("M15 5l-7 7 7 7")}</button><button type="button" id="gn" data-go="-1" aria-label="Day after"${this._back ? "" : " disabled"}>${arrow("M9 5l7 7-7 7")}</button></div>
<div class="rib"><div class="in">${!this._back && nh >= h0 && nh <= h0 + span ? `<i style="left:${X(nh)}%"></i>` : ""}${day.map((x, i) => (!this._only || x.kind === this._only ? `<button type="button" id="m${x.t}" class="${x.kind}" data-v="${x.t}" style="left:${X(hrs[i])}%;--k:${KIND[x.kind][1]}" aria-pressed="${Boolean(v && v.t === x.t)}" aria-label="${esc(`${time(new Date(x.t * 1000))}, ${KIND[x.kind][0]}: ${x.desc}`)}"><u></u></button>` : "")).join("")}</div></div><div class="hr">${lab}</div>
<div class="key">${Object.keys(KIND).map((k) => `<button type="button" id="k${k}" data-kind="${k}" style="--k:${KIND[k][1]}" aria-pressed="${this._only === k}"><i></i>${KIND[k][0]}</button>`).join("")}</div>`);
    // List: newest first from the chosen day back
    const pool = (this._v || []).filter((x) => this._ago(x) >= this._back), want = pool.filter((x) => (this._only ? x.kind === this._only : x.kind !== "family" || this._fam) && (this._blank || !x.blank)), rows = want.slice(0, this._n);
    const fam = pool.filter((x) => x.kind === "family" && !x.blank).length, blank = pool.filter((x) => x.blank).length;
    let last = null;
    const html = rows.map((x) => { const a = this._ago(x), d = new Date(x.t * 1000), head = a === last ? "" : `<div class="dy">${esc(this._dayName(a, d))}</div>`; last = a; return `${head}<button type="button" class="v" id="v${x.t}" data-v="${x.t}" data-up="1" aria-current="${Boolean(v && v.t === x.t)}"><span class="ph">${this._ph(x)}</span><span><b>${esc(x.desc || "No Description")}</b><small>${esc(`${time(d)} · ${this._line(x)}`)}</small></span></button>`; }).join("");
    const btn = (a, t) => `<button type="button" id="b${a}" data-act="${a}">${t}</button>`;
    this._put("list", `<h2>${esc(this._only ? KIND[this._only][0] : "Visits")} <span>Newest First</span></h2>${wait || !rows.length ? `<p>${esc(wait || "Nothing Here")}</p>` : html}<div class="more">${want.length > rows.length ? btn("more", "Show More") : ""}${fam && !this._only ? btn("fam", this._fam ? "Hide Likely Family" : `${fam} Likely Family`) : ""}${blank ? btn("blank", this._blank ? "Hide Empty" : `${blank} Empty`) : ""}</div>${this._err && this._v ? "<p>Couldn't Refresh Visits</p>" : ""}`);
  }
  // Only redraw a part that changed, so pictures don't flicker
  _put(id, html) { const el = this._$(id); if (el._html === html) return; el._html = html; el.innerHTML = html; }
}
if (!customElements.get("visits-day-card")) customElements.define("visits-day-card", WhoCard);

window.SceneCards = { timeOfDay, desert };
const Home = customElements.get("home-card");
if (Home) define(Home);
else if (customElements.whenDefined) customElements.whenDefined("home-card").then(() => define(customElements.get("home-card")));
})();
