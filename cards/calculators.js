// Calculators (free on Siphon Free and Pro): the sums fishkeepers do all the time, one tap away from the Fish Room page and
// from a tank's popup (filled in from that tank). window.ARC.CALC holds the pure sums (tested against hand-worked
// examples in test320...) and draws the popup; the Fish card (cards/animal-room-cards.js, "Calculators" block) opens it,
// passes the tanks in and saves what it works out (Save To Tank, Save To Doses, Start Treatment).
// Stored data stays as the card keeps it: a tank's volume in the unit typed (gal or L), temperatures in °F.
(() => {
const ARC = (window.ARC = window.ARC || {});
if (ARC.CALC) return;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---- numbers typed: "1,250", " 12.5 ", ".5" are fine; blank is no answer yet; anything else says what is wrong ----
// o: { label, zero (0 allowed), neg (negative allowed), max, min (lowest allowed when neg) }
const num = (raw, o = {}) => {
  const label = o.label || "Value";
  let s = String(raw == null ? "" : raw).trim().replace(/\s+/g, "");
  // commas, the one rule in every app (ARC.readNum, R6): a comma before exactly three digits is thousands ("1,250");
  // any other comma is refused, never read as "0,5" = 0.5 or 5
  if (/^[-+]?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, ""); else if (s.includes(",")) return { v: null, err: "⚠️ Use A Period For Decimals (3.5)" };
  if (!s) return { blank: true, v: null, err: "" };
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return { v: null, err: `⚠️ ${label} Must Be A Number` };
  const v = +s;
  if (!isFinite(v)) return { v: null, err: `⚠️ ${label} Must Be A Number` };
  if (v < 0 && !o.neg) return { v: null, err: `⚠️ ${label} Can't Be Negative` };
  if (o.min != null && v < o.min) return { v: null, err: `⚠️ ${label} Can't Be Below ${fmtPlain(o.min)}` };
  if (v === 0 && !o.zero) return { v: null, err: `⚠️ ${label} Must Be More Than 0` };
  if (o.max != null && v > o.max) return { v: null, err: `⚠️ ${label} Looks Too Big (Over ${fmtPlain(o.max)})` };
  return { v, err: "" };
};
const LIM = { vol: 100000, pct: 100, amt: 10000, per: 100000, days: 365, every: 60, dim: 2000, conc: 100000 };

// ---- rounding: sensible places for the size of the number, trailing zeros dropped, thousands separated ----
const group = (s) => s.replace(/^(-?\d+)/, (m) => m.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
const fixed = (v, dp) => { const f = 10 ** dp; return Math.round((+v + (v >= 0 ? 1 : -1) * Number.EPSILON * Math.abs(v)) * f) / f; };
const fmtDp = (v, dp) => group(String(fixed(v, dp)));
const fmtPlain = (v) => group(String(v));
// 0.75 · 6.25 · 12.3 · 150 · 1,250
const fmtQ = (v) => { const a = Math.abs(v); return fmtDp(v, a >= 100 ? 0 : a >= 10 ? 1 : 2); };
// a dose as it can be measured: drops / pumps whole, tablets to the half, the rest as fmtQ
const fmtDose = (v, unit) => {
  const u = String(unit || "").toLowerCase();
  if (u === "drops" || u === "pumps") return v > 0 && v < 0.5 ? "Less Than 1" : fmtDp(v, 0);
  if (u === "tablets") { const h = Math.round(v * 2) / 2; return v > 0 && h === 0 ? "Less Than ½" : group(String(h)); }
  const q = fmtQ(v); return v > 0 && q === "0" ? "Less Than 0.01" : q;
};
// "1 tablet", "2 drops": a plural unit loses its s for exactly 1 (as the card's unitTxt)
const unitFor = (shown, unit) => { const u = String(unit || ""); return /(^|\s)(1|½)$/.test(shown) && /[^s]s$/i.test(u) && u.length > 3 ? u.slice(0, -1) : u; };
// a dose as it can be measured (what the popup shows and what is saved): drops / pumps whole, tablets to the half
const roundDose = (v, unit) => { const u = String(unit || "").toLowerCase(), a = Math.abs(v); return u === "drops" || u === "pumps" ? Math.round(v) : u === "tablets" ? Math.round(v * 2) / 2 : fixed(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 0.01 ? 2 : 4); };
const withUnit = (shown, unit) => (unit ? `${shown} ${unitFor(shown, unit)}` : shown);

// ---- conversions ----
const GAL_L = 3.785411784, IN3_L = 0.016387064, CM3_L = 0.001, IN_CM = 2.54, DH_PPM = 17.86, SG_PPT = 1326; // ppt ≈ (SG − 1) × 1326 at 77°F
const toL = (v, u) => (u === "L" ? +v : +v * GAL_L);
const fromL = (l, u) => (u === "L" ? +l : +l / GAL_L);
const conv = {
  f2c: (f) => ((+f - 32) * 5) / 9, c2f: (c) => (+c * 9) / 5 + 32,
  gal2l: (g) => +g * GAL_L, l2gal: (l) => +l / GAL_L,
  dh2ppm: (d) => +d * DH_PPM, ppm2dh: (p) => +p / DH_PPM,
  ppm2mgl: (p) => +p, mgl2ppm: (m) => +m,
  // (SG rounded first: 1.025 − 1 is 0.02499… in floating point)
  sg2ppt: (sg) => ((Math.round(+sg * 1e6) - 1e6) / 1e6) * SG_PPT, ppt2sg: (p) => 1 + +p / SG_PPT,
  in2cm: (i) => +i * IN_CM, cm2in: (c) => +c / IN_CM,
};

// ---- the sums ----
// a water change of pct percent: what comes out, what goes back in, what stays
const wc = (vol, pct) => { const remove = (+vol * +pct) / 100; return { remove, refill: remove, left: +vol - remove }; };
const wcPct = (vol, amount) => (+amount / +vol) * 100;
// two changes in a row replace less than their sum: 25% then 25% replaces 43.75% of the old water
const twoStep = (a, b) => (1 - (1 - +a / 100) * (1 - +b / 100)) * 100;
// a reading after a change (new water with none of it): 40 ppm nitrate, 30% change → 28 ppm
const after = (conc, pct, fresh = 0) => +conc * (1 - +pct / 100) + +fresh * (+pct / 100);
// a product's dose for a volume: "5 mL per 50 gal" for 20 gal → 2 mL (units of the rate and of the volume may differ)
const dose = (amt, per, perUnit, vol, volUnit) => (perUnit === volUnit ? (+amt * +vol) / +per : (+amt * toL(vol, volUnit)) / toL(per, perUnit));
// a course: a dose every `every` days for `days` days (day 1 included) and what the whole course takes
const course = (perDose, days, every = 1) => { const doses = Math.floor((+days - 1) / Math.max(1, +every)) + 1; return { doses, total: +perDose * doses }; };
// a tank's water from its size, in liters. Rectangle L × W × H; cylinder by diameter and height;
// bowfront: the rectangle plus the bow as a parabolic segment (⅔ × length × bow depth), times the height
const cube = (du) => (du === "cm" ? CM3_L : IN3_L);
const rectL = (l, w, h, du) => +l * +w * +h * cube(du);
const cylL = (d, h, du) => Math.PI * (+d / 2) ** 2 * +h * cube(du);
const bowL = (l, w, bow, h, du) => (+l * +w + (2 / 3) * +l * +bow) * +h * cube(du);

// ---- the popup ----
// [key, icon, short name on the tab, full name]
const TABS = [["wc", "💧", "Water", "Water Change"], ["dose", "🧪", "Dosing", "Dosing"], ["med", "💊", "Meds", "Medication"], ["vol", "📐", "Volume", "Tank Volume"], ["units", "🔁", "Units", "Units"]];
const SHAPES = [["rect", "Rectangle"], ["cyl", "Cylinder"], ["bow", "Bowfront"]];
const VOLU = ["gal"], DIMU = ["in"]; // (US units only)
// the converter's rows (no metric: temperature, volume, length and mg/L went, US units only): [key, left unit, right unit, left → right, right → left, left check, right check, places left, places right]
const UNITS = [
  ["hard", "dKH / dGH", "ppm", conv.dh2ppm, conv.ppm2dh, { zero: true, max: 1000 }, { zero: true, max: 20000 }, 1, 0, "Hardness"],
  ["sal", "SG", "ppt", conv.sg2ppt, conv.ppt2sg, { min: 1, max: 1.1 }, { zero: true, max: 130 }, 3, 1, "Salinity"],
];
const fmtPlaces = (v, p) => (p === "q" ? fmtQ(v) : fmtDp(v, p));

const STYLE = `
.calc .cxtabs { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin: 4px 0 12px; }
.calc .cxtabs .segb { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 56px; min-width: 0; padding: 6px 2px; border-radius: 12px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; font-weight: 600; cursor: pointer; }
.calc .cxtabs .segb.on { background: var(--t-accent, var(--primary-color)); border-color: var(--t-accent, var(--primary-color)); color: #04161c; }
.calc .cxti { font-size: 1.25em; line-height: 1.1; }
.calc .cxtn { font-size: .74em; letter-spacing: .01em; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.calc .cxtank { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; align-items: end; padding: 10px 12px; border-radius: 12px; background: var(--secondary-background-color); border: 1px solid var(--divider-color); }
.calc .cxtank label { margin-top: 0; }
.calc .cxfrom { grid-column: 1 / -1; margin-top: -2px; }
.calc .cxg { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 10px; }
.calc .cxg > .cxw { grid-column: 1 / -1; }
.calc label { margin-top: 10px; }
.calc .inu select { padding-left: 6px; padding-right: 6px; }
.calc .cxerr { color: var(--warning-color, #ffa000); font-size: .82em; font-weight: 600; margin-top: 4px; }
.calc .cxerr:empty { display: none; }
.calc .cxh { margin: 16px 0 2px; font-weight: 700; font-size: .95em; color: var(--t-accent, var(--primary-color)); }
.calc .cxout { margin-top: 10px; padding: 4px 12px; border-radius: 12px; border: 1px solid var(--divider-color); border-left: 4px solid var(--t-accent, var(--primary-color)); background: var(--card-background-color); }
.calc .cxout:empty { display: none; }
.calc .cxr { display: flex; align-items: center; gap: 10px; padding: 7px 0; border-bottom: 1px solid var(--divider-color); }
.calc .cxr:last-child { border-bottom: none; }
.calc .cxk { flex: 1 1 auto; min-width: 0; color: var(--secondary-text-color); font-size: .9em; overflow-wrap: anywhere; }
.calc .cxv { flex: 0 0 auto; max-width: 62%; text-align: right; font-size: 1.25em; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.calc .cxv small { display: block; font-size: .62em; font-weight: 500; color: var(--secondary-text-color); white-space: normal; }
.calc .cxcp { flex: 0 0 auto; width: 44px; height: 44px; margin: -4px -8px -4px 0; border: none; border-radius: 10px; background: none; color: inherit; font: inherit; cursor: pointer; }
.calc .cxcp:active { background: var(--secondary-background-color); }
.calc .cxnote { margin-top: 6px; }
.calc .cxacts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.calc .cxacts > button { flex: 1 1 auto; min-height: 44px; }
.calc .cxchips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.calc .cxchip { min-height: 44px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--t-accent, var(--primary-color)); background: rgba(63, 200, 192, .12); color: var(--primary-text-color); font: inherit; font-size: .85em; font-weight: 600; cursor: pointer; }
.calc .cxseg { display: flex; gap: 6px; margin-top: 8px; }
.calc .cxseg .segb { min-height: 44px; border: 1px solid var(--divider-color); border-radius: 10px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; font-weight: 600; }
.calc .cxseg .segb.on { background: var(--t-accent, var(--primary-color)); border-color: var(--t-accent, var(--primary-color)); color: #04161c; }
.calc .cxconv { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 6px; align-items: end; }
.calc .cxconv .cxeq { padding-bottom: 12px; color: var(--secondary-text-color); }
.calc .cxconv label { margin-top: 0; }
.calc .cxcrow { margin-top: 12px; }
.calc .cxcrow .cxck { font-weight: 600; font-size: .88em; }
.calc .cxcrow .cxk2 { display: flex; justify-content: space-between; gap: 6px; }
.calc .cxlink { margin-top: 8px; }
@media (max-width: 380px) { .calc .cxg { gap: 0 8px; } .calc .cxtank { padding: 10px; } }
`;

// ctx: { tanks: [{uid, id, name, vol, unit, dims: {l, w, h, u} | null, doses, archived}], v: {id: typed}, tab, tank (uid),
//        rates: [{what, amt, unit, per, perUnit}], names: [...], doseUnits: [...], tu ("F" | "C") }
const val = (ctx, id, dflt = "") => (ctx.v && ctx.v[id] != null ? ctx.v[id] : dflt);
const tankOf = (ctx) => (ctx.tanks || []).find((t) => t.uid === ctx.tank) || null;
const field = (ctx, id, label, o = {}) => {
  const unit = o.units && o.units.length === 1 ? `<span class="unitfix">${esc(o.units[0])}</span>` : o.units ? `<select id="${id}u" aria-label="${esc(label)} Unit">${o.units.map((u) => `<option value="${esc(u)}" ${u === val(ctx, `${id}u`, o.unitDef || o.units[0]) ? "selected" : ""}>${esc(u)}</option>`).join("")}</select>` : "";
  const box = `<input id="${id}" inputmode="${o.text ? "text" : "decimal"}" ${o.list ? `list="${o.list}"` : ""} maxlength="${o.text ? 120 : 14}" autocomplete="off" ${o.ph ? `placeholder="${esc(o.ph)}"` : ""} value="${esc(val(ctx, id))}" ${o.aria ? `aria-label="${esc(o.aria)}"` : ""}>`;
  return `<label class="${o.wide ? "cxw" : ""}">${esc(label)}${unit ? `<span class="inu">${box}${unit}</span>` : box}<div class="cxerr" id="ce_${id}" role="alert"></div></label>`;
};
const out = (id) => `<div class="cxout" id="${id}" aria-live="polite"></div>`;

const tabHtml = {
  wc: (ctx) => `<div class="cxg">${field(ctx, "cx_wcpct", "Change %", { ph: "e.g. 30" })}${field(ctx, "cx_wcamt", "Or Amount", { units: VOLU, unitDef: val(ctx, "cx_volu", "gal"), ph: "e.g. 6" })}</div>
    ${out("cr_wc")}<div class="cxlink" id="cx_wcdose"></div>
    <div class="cxh">Two Changes In A Row</div>
    <div class="cxg">${field(ctx, "cx_wc2a", "First %", { ph: "e.g. 25" })}${field(ctx, "cx_wc2b", "Second %", { ph: "e.g. 25" })}</div>${out("cr_wc2")}
    <div class="cxh">A Reading After The Change</div>
    <div class="cxg">${field(ctx, "cx_no3", "Nitrate Now (ppm)", { ph: "e.g. 40" })}${field(ctx, "cx_no3n", "In New Water (ppm)", { ph: "0" })}</div>${out("cr_no3")}`,
  dose: (ctx) => {
    const rates = (ctx.rates || []).slice(0, 8);
    return `${rates.length ? `<div class="muted small">Saved Rates</div><div class="cxchips">${rates.map((r, i) => `<button type="button" class="cxchip" data-cxrate="${i}">${esc(r.what)} · ${esc(withUnit(fmtQ(r.amt), r.unit))} / ${esc(fmtQ(r.per))} ${esc(r.perUnit)}</button>`).join("")}</div>` : ""}
    <div class="cxg">${field(ctx, "cx_dprod", "Product", { text: true, list: "cx_names", ph: "e.g. Prime", wide: true })}
    <label>Dose<span class="inu"><input id="cx_damt" inputmode="decimal" maxlength="14" autocomplete="off" placeholder="e.g. 5" value="${esc(val(ctx, "cx_damt"))}"><select id="cx_dunit" aria-label="Dose Unit">${(ctx.doseUnits || ["mL"]).map((u) => `<option value="${esc(u)}" ${u === val(ctx, "cx_dunit", "mL") ? "selected" : ""}>${esc(u)}</option>`).join("")}</select></span><div class="cxerr" id="ce_cx_damt" role="alert"></div></label>
    ${field(ctx, "cx_dper", "Per", { units: VOLU, unitDef: "gal", ph: "e.g. 50" })}
    ${field(ctx, "cx_dnew", "New Water Only (Optional)", { units: VOLU, unitDef: val(ctx, "cx_volu", "gal"), ph: "e.g. 9", wide: true })}</div>
    <datalist id="cx_names">${(ctx.names || []).map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
    ${out("cr_dose")}
    <div class="cxacts"><button class="primary" id="cx_savedose">💾 Save To ${esc(tankOf(ctx) ? tankOf(ctx).name : "Tank")}'s Doses</button></div><div class="muted small cxnote" id="cx_savedosenote"></div>`;
  },
  med: (ctx) => `<div class="cxg">${field(ctx, "cx_mname", "Medicine", { text: true, list: "cx_mnames", ph: "e.g. Prazipro", wide: true })}
    <label>Dose<span class="inu"><input id="cx_mamt" inputmode="decimal" maxlength="14" autocomplete="off" placeholder="e.g. 1" value="${esc(val(ctx, "cx_mamt"))}"><select id="cx_munit" aria-label="Dose Unit">${(ctx.doseUnits || ["mL"]).map((u) => `<option value="${esc(u)}" ${u === val(ctx, "cx_munit", "mL") ? "selected" : ""}>${esc(u)}</option>`).join("")}</select></span><div class="cxerr" id="ce_cx_mamt" role="alert"></div></label>
    ${field(ctx, "cx_mper", "Per", { units: VOLU, unitDef: "gal", ph: "e.g. 10" })}
    ${field(ctx, "cx_mdays", "Course Length (Days)", { ph: "e.g. 7" })}${field(ctx, "cx_mevery", "Dose Every (Days)", { ph: "1" })}</div>
    <datalist id="cx_mnames">${(ctx.medNames || []).map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
    ${out("cr_med")}
    <div class="cxacts"><button class="primary" id="cx_treat">💊 Start Treatment</button></div><div class="muted small cxnote" id="cx_treatnote"></div>`,
  vol: (ctx) => {
    const sh = val(ctx, "cx_shape", "rect");
    const dims = sh === "cyl" ? [["cx_vd", "Diameter"], ["cx_vh", "Height"]] : sh === "bow" ? [["cx_vl", "Length"], ["cx_vw", "Depth At The Ends"], ["cx_vb", "Bow (Extra Depth At Middle)"], ["cx_vh", "Height"]] : [["cx_vl", "Length"], ["cx_vw", "Width"], ["cx_vh", "Height"]];
    return `<div class="cxseg seg" role="group" aria-label="Tank Shape">${SHAPES.map(([k, n]) => `<button type="button" class="segb ${k === sh ? "on" : ""}" data-cxshape="${k}" aria-pressed="${k === sh}">${n}</button>`).join("")}</div>
    <div class="cxg"><label>Measured In<select id="cx_vdu" aria-label="Measured In">${DIMU.map((u) => `<option value="${u}" ${u === val(ctx, "cx_vdu", "in") ? "selected" : ""}>${u === "in" ? "Inches" : "Centimeters"}</option>`).join("")}</select></label>
    <label>Show In<select id="cx_vou" aria-label="Show In">${VOLU.map((u) => `<option value="${u}" ${u === val(ctx, "cx_vou", val(ctx, "cx_volu", "gal")) ? "selected" : ""}>${u === "gal" ? "Gallons" : "Liters"}</option>`).join("")}</select></label>
    ${dims.map(([id, n]) => field(ctx, id, n, { ph: "", wide: id === "cx_vb" })).join("")}</div>
    ${out("cr_vol")}
    <div class="cxacts"><button class="primary" id="cx_savevol">💾 Save To ${esc(tankOf(ctx) ? tankOf(ctx).name : "Tank")}</button></div><div class="muted small cxnote" id="cx_savevolnote"></div>`;
  },
  units: (ctx) => UNITS.map(([k, a, b, , , , , , , name]) => `<div class="cxcrow"><div class="cxck">${esc(name)}</div><div class="cxconv">
    <label>${esc(a)}<input id="cu_${k}_a" inputmode="decimal" maxlength="14" autocomplete="off" aria-label="${esc(name)} In ${esc(a)}" value="${esc(val(ctx, `cu_${k}_a`))}"></label><span class="cxeq" aria-hidden="true">⇄</span>
    <label>${esc(b)}<input id="cu_${k}_b" inputmode="decimal" maxlength="14" autocomplete="off" aria-label="${esc(name)} In ${esc(b)}" value="${esc(val(ctx, `cu_${k}_b`))}"></label></div><div class="cxerr" id="ce_cu_${k}" role="alert"></div></div>`).join("")
    + `<div class="muted small cxnote">1 dKH = 17.86 ppm · Salinity At 77°F</div>`,
};

const html = (ctx) => {
  const t = tankOf(ctx), tab = TABS.some((x) => x[0] === ctx.tab) ? ctx.tab : "wc";
  const tankSel = tab === "units" ? "" : `<div class="cxtank"><label>Tank<select id="cx_tank" aria-label="Tank"><option value="">No Tank</option>${(ctx.tanks || []).filter((x) => !x.archived || x.uid === ctx.tank).map((x) => `<option value="${esc(x.uid)}" ${x.uid === ctx.tank ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
    ${field(ctx, "cx_vol", "Water Volume", { units: VOLU, unitDef: t ? t.unit : "gal", ph: "e.g. 20" })}
    <div class="muted small cxfrom" id="cx_from"></div></div>`;
  return `<style>${STYLE}</style><div class="overlay" id="ov"><div class="modal small calc" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">🧮 Calculators</div><button class="x" id="close" aria-label="Close">✕</button></div>
    <div class="cxtabs" role="tablist" aria-label="Calculator">${TABS.map(([k, ic, n, full]) => `<button type="button" class="segb ${k === tab ? "on" : ""}" role="tab" aria-selected="${k === tab}" aria-label="${full}" data-cxtab="${k}"><span class="cxti" aria-hidden="true">${ic}</span><span class="cxtn">${n}</span></button>`).join("")}</div>
    ${tankSel}<div role="tabpanel" aria-label="${esc(TABS.find((x) => x[0] === tab)[3])}">${tabHtml[tab](ctx)}</div></div></div>`;
};

// ---- live answers: read the boxes, work it out, write the results (no redraw, so typing is never interrupted) ----
const row = (k, v, copy, sub) => `<div class="cxr"><span class="cxk">${esc(k)}</span><span class="cxv">${esc(v)}${sub ? `<small>${esc(sub)}</small>` : ""}</span><button type="button" class="cxcp" data-cxcopy="${esc(copy || v)}" aria-label="Copy: ${esc(k)} ${esc(v)}">📋</button></div>`;
// every answer from the boxes as typed: { errs: {id: msg}, results: {id: html}, vol, ... } (pure: tests call it with a plain object)
const compute = (tab, g, ctx = {}) => {
  const errs = {}, res = {}, rd = {};
  const n = (id, o) => { const x = num(g(id), o); if (x.err) errs[id] = x.err; return x; };
  const vu = VOLU.includes(g("cx_volu")) ? g("cx_volu") : "gal";
  const vol = tab === "units" ? { blank: true } : n("cx_vol", { label: "Volume", max: LIM.vol });
  rd.vol = vol.v; rd.vu = vu;
  const V = (x) => withUnit(fmtQ(x), vu);
  if (tab === "wc") {
    const p = n("cx_wcpct", { label: "Change %", zero: true, max: LIM.pct });
    const au = VOLU.includes(g("cx_wcamtu")) ? g("cx_wcamtu") : vu;
    const a = n("cx_wcamt", { label: "Amount", max: LIM.vol });
    let html = "";
    if (p.v != null && vol.v != null) {
      const w = wc(vol.v, p.v); rd.remove = w.remove;
      html += row("Remove", V(w.remove)) + row("Refill With", V(w.refill), V(w.refill), "New Water, Conditioned") + row("Left In The Tank", V(w.left));
    }
    if (p.v != null && a.v != null) html += `<div class="cxr cxuse"><span class="cxk">Worked Out From The Change % (Clear It To Use The Amount)</span></div>`;
    else if (p.v != null && vol.v != null) html = `<div class="cxr cxuse"><span class="cxk">Worked Out From The Change %</span></div>` + html;
    if (a.v != null && p.v == null && vol.v != null) {
      const aV = fromL(toL(a.v, au), vu);
      if (aV > vol.v * 1.0005) errs.cx_wcamt = "⚠️ That's More Than The Whole Tank";
      else { const pc = wcPct(vol.v, aV); rd.pctOf = pc; html += `<div class="cxr cxuse"><span class="cxk">Worked Out From The Amount</span></div>` + row(`${withUnit(fmtQ(a.v), au)} Is`, `${fmtDp(pc, 1)}%`, `${fmtDp(pc, 1)}%`, "Of The Tank"); }
    }
    if ((p.v != null || a.v != null) && vol.v == null && !errs.cx_vol) html += `<div class="cxr"><span class="cxk">Enter The Water Volume Above</span></div>`;
    res.cr_wc = html;
    const a2 = n("cx_wc2a", { label: "First %", zero: true, max: LIM.pct }), b2 = n("cx_wc2b", { label: "Second %", zero: true, max: LIM.pct });
    if (a2.v != null && b2.v != null) {
      const e = twoStep(a2.v, b2.v); rd.two = e;
      res.cr_wc2 = row("Old Water Replaced", `${fmtDp(e, 1)}%`, `${fmtDp(e, 1)}%`, `Not ${fmtDp(a2.v + b2.v, 1)}%`)
        + (vol.v != null ? row("New Water In Total", V((vol.v * (a2.v + b2.v)) / 100)) : "");
    } else res.cr_wc2 = "";
    const c = n("cx_no3", { label: "Nitrate", zero: true, max: LIM.conc }), f = n("cx_no3n", { label: "New Water", zero: true, max: LIM.conc });
    const pc = p.v != null ? p.v : rd.pctOf;
    if (c.v != null && pc != null) { const x = after(c.v, pc, f.v || 0); rd.no3 = x; res.cr_no3 = row(`After A ${fmtDp(pc, 1)}% Change`, `${fmtQ(x)} ppm`); }
    else res.cr_no3 = c.v != null ? `<div class="cxr"><span class="cxk">Enter The Change % Above</span></div>` : "";
  }
  if (tab === "dose") {
    const amt = n("cx_damt", { label: "Dose", max: LIM.amt }), per = n("cx_dper", { label: "Per", max: LIM.per });
    const unit = g("cx_dunit") || "", pu = VOLU.includes(g("cx_dperu")) ? g("cx_dperu") : "gal";
    const nw = n("cx_dnew", { label: "New Water", max: LIM.vol }), nu = VOLU.includes(g("cx_dnewu")) ? g("cx_dnewu") : vu;
    let html = "";
    if (amt.v != null && per.v != null) {
      if (vol.v != null) { const d = dose(amt.v, per.v, pu, vol.v, vu); rd.tankDose = d; const s = withUnit(fmtDose(d, unit), unit); html += row(`For ${fmtQ(vol.v)} ${vu}`, s); }
      if (nw.v != null) { const d = dose(amt.v, per.v, pu, nw.v, nu); rd.newDose = d; const s = withUnit(fmtDose(d, unit), unit); html += row(`New Water (${fmtQ(nw.v)} ${nu})`, s); }
      if (vol.v == null && nw.v == null && !errs.cx_vol) html += `<div class="cxr"><span class="cxk">Enter The Water Volume Above</span></div>`;
    }
    rd.rate = amt.v != null && per.v != null ? { amt: amt.v, unit, per: per.v, perUnit: pu } : null;
    res.cr_dose = html;
  }
  if (tab === "med") {
    const amt = n("cx_mamt", { label: "Dose", max: LIM.amt }), per = n("cx_mper", { label: "Per", max: LIM.per });
    const unit = g("cx_munit") || "", pu = VOLU.includes(g("cx_mperu")) ? g("cx_mperu") : "gal";
    const days = n("cx_mdays", { label: "Course Length", max: LIM.days }), ev = n("cx_mevery", { label: "Dose Every", max: LIM.every });
    if (days.v != null && !Number.isInteger(days.v)) errs.cx_mdays = "⚠️ Course Length Must Be Whole Days";
    if (ev.v != null && !Number.isInteger(ev.v)) errs.cx_mevery = "⚠️ Dose Every Must Be Whole Days";
    if (ev.v != null && days.v != null && ev.v > days.v && !errs.cx_mevery) errs.cx_mevery = "⚠️ Longer Than The Course";
    let html = "";
    if (amt.v != null && per.v != null && vol.v != null) {
      const d = dose(amt.v, per.v, pu, vol.v, vu); rd.perDose = d; rd.unit = unit;
      html += row("Each Dose", withUnit(fmtDose(d, unit), unit), "", `For ${fmtQ(vol.v)} ${vu}`);
      if (days.v != null && !errs.cx_mdays && !errs.cx_mevery) {
        // the total from the dose as measured (1 tablet × 7, not 1.2 × 7); a dose too small to measure counts as typed
        const rdz = roundDose(d, unit), c = course(rdz > 0 ? rdz : d, days.v, ev.v || 1); rd.doses = c.doses; rd.total = c.total; rd.every = ev.v || 1;
        html += row("Doses", String(c.doses), "", (ev.v || 1) > 1 ? `Every ${ev.v} Days For ${days.v} Days` : `Once A Day For ${days.v} Day${days.v === 1 ? "" : "s"}`) + row("Total Needed", withUnit(fmtDose(c.total, unit), unit));
      }
    } else if (amt.v != null && per.v != null && !errs.cx_vol) html += `<div class="cxr"><span class="cxk">Enter The Water Volume Above</span></div>`;
    rd.days = days.v != null && !errs.cx_mdays ? days.v : null;
    res.cr_med = html;
  }
  if (tab === "vol") {
    const sh = g("cx_shape") || "rect", du = DIMU.includes(g("cx_vdu")) ? g("cx_vdu") : "in", ou = VOLU.includes(g("cx_vou")) ? g("cx_vou") : vu;
    const ids = sh === "cyl" ? [["cx_vd", "Diameter"], ["cx_vh", "Height"]] : sh === "bow" ? [["cx_vl", "Length"], ["cx_vw", "Depth"], ["cx_vb", "Bow"], ["cx_vh", "Height"]] : [["cx_vl", "Length"], ["cx_vw", "Width"], ["cx_vh", "Height"]];
    const vals = ids.map(([id, label]) => n(id, { label, max: LIM.dim, zero: id === "cx_vb" }));
    let html = "";
    if (vals.every((x) => x.v != null)) {
      const [a, b, c, d] = vals.map((x) => x.v);
      const L = sh === "cyl" ? cylL(a, b, du) : sh === "bow" ? bowL(a, b, c, d, du) : rectL(a, b, c, du);
      const v = fromL(L, ou); rd.calcVol = v; rd.calcUnit = ou; rd.shape = sh; rd.dims = sh === "rect" ? { l: a, w: b, h: c, u: du } : null;
      if (v > LIM.vol) errs[ids[0][0]] = "⚠️ That Tank Looks Too Big (Over 100,000)";
      else html = row(SHAPES.find((x) => x[0] === sh)[1], withUnit(fmtDp(v, 1), ou), withUnit(fmtDp(v, 1), ou), sh === "bow" ? "Approximate" : "") + row("After Substrate & Decor", `≈${withUnit(fmtQ(v * 0.9), ou)}`, withUnit(fmtQ(v * 0.9), ou), "About 10% Less");
    }
    res.cr_vol = html;
  }
  if (tab === "units") {
    rd.units = {};
    for (const [k, a, b, ab, ba, oa, ob, pa, pb, name] of UNITS) {
      const side = (ctx.convSide && ctx.convSide[k]) || "a";
      const x = num(g(`cu_${k}_${side}`), { label: `${name} In ${side === "a" ? a : b}`, ...(side === "a" ? oa : ob) });
      if (x.err) errs[`cu_${k}`] = x.err;
      rd.units[k] = x.v == null ? "" : side === "a" ? fmtPlaces(ab(x.v), pb) : fmtPlaces(ba(x.v), pa);
      rd.units[`${k}_side`] = side;
    }
  }
  return { errs, res, rd };
};

// the "From Reef 20" line under the volume: says where the number came from, or that the tank has no size yet
const fromTxt = (ctx, g) => {
  const t = tankOf(ctx); if (!t) return "";
  const x = num(g("cx_vol"));
  // (t.vol is the card's one size reader, ARC.tankGal: a size saved as old text, "90g", has one here too)
  if (t.vol == null) return x.v != null ? `Using The ${fmtDp(x.v, 1)} ${g("cx_volu") || "gal"} Typed Above (${t.name} Has No Size Saved)` : `${t.name} has no size yet. 📐 Tank Volume can work it out.`;
  const same = x.v != null && Math.abs(x.v - +fixed(t.vol, 1)) < 0.05 && g("cx_volu") === t.unit;
  return same ? `From ${t.name}${t.approx ? " (From Its Dimensions)" : ""}` : `${t.name} Is ${fmtDp(t.vol, 1)} ${t.unit}`;
};

const update = (root, ctx) => {
  const g = (id) => { const el = root.getElementById(id); return el ? el.value : ctx.v && ctx.v[id] != null ? String(ctx.v[id]) : ""; }; // (the shape is kept, not a box)
  const tab = ctx.tab || "wc";
  const { errs, res, rd } = compute(tab, g, ctx);
  root.querySelectorAll(".calc .cxerr").forEach((el) => { const id = el.id.replace(/^ce_/, ""); const m = errs[id] || ""; if (el.textContent !== m) el.textContent = m; });
  Object.entries(res).forEach(([id, h]) => { const el = root.getElementById(id); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } });
  const from = root.getElementById("cx_from"); if (from) from.textContent = fromTxt(ctx, g);
  const t = tankOf(ctx);
  const note = (id, m) => { const el = root.getElementById(id); if (el) el.textContent = m; };
  if (tab === "wc") {
    const box = root.getElementById("cx_wcdose");
    if (box) { const h = rd.remove ? `<button type="button" class="link small" id="cx_todose">🧪 Dose For The ${esc(withUnit(fmtQ(rd.remove), rd.vu))} Of New Water ›</button>` : ""; if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; root.getElementById("cx_todose")?.addEventListener("click", () => ctx.hooks && ctx.hooks.toDose(fixed(rd.remove, 2), rd.vu)); } }
  }
  if (tab === "dose") note("cx_savedosenote", t ? "" : "Pick A Tank Above To Save This Dose To It");
  if (tab === "med") note("cx_treatnote", t ? "" : "Pick A Tank Above To Start A Treatment");
  if (tab === "vol") note("cx_savevolnote", t ? "" : "Pick A Tank Above To Save This To It");
  if (tab === "units") for (const [k] of UNITS) { const side = rd.units[`${k}_side`], other = root.getElementById(`cu_${k}_${side === "a" ? "b" : "a"}`); if (other && root.activeElement !== other && other.value !== rd.units[k]) other.value = rd.units[k]; }
  ctx.last = { errs, rd };
  return { errs, rd };
};

// wire the popup: typing updates the answers in place; tabs, tank, shape and the buttons go through hooks
// hooks: { save(v) (keep what's typed), tab(k), tank(uid), shape(k), toDose(amount, unit), rate(i), copy(text), saveDose(), saveVol(), treat() }
const bind = (root, ctx) => {
  const h = ctx.hooks || {};
  const keep = (el) => { if (!ctx.v) ctx.v = {}; ctx.v[el.id] = el.value; if (h.save) h.save(ctx.v); };
  // Change % or Amount: one at a time (ARC.oneOf, before the answers' own listeners so they see the cleared box)
  if (ARC.oneOf) ARC.oneOf(["cx_wcpct", "cx_wcamt"].map((id) => root.getElementById(id)), keep);
  root.querySelectorAll(".calc input, .calc select").forEach((el) => {
    if (el.id === "cx_tank") { el.addEventListener("change", () => h.tank && h.tank(el.value)); return; }
    const on = () => {
      const m = /^cu_(\w+)_([ab])$/.exec(el.id); if (m) { ctx.convSide = { ...(ctx.convSide || {}), [m[1]]: m[2] }; if (h.side) h.side(ctx.convSide); }
      if (el.id === "cx_volu") for (const [b, u] of [["cx_wcamt", "cx_wcamtu"], ["cx_dnew", "cx_dnewu"], ["cx_vl", "cx_vou"]]) { const bx = root.getElementById(b), us = root.getElementById(u); if (us && !(bx && bx.value.trim())) { us.value = el.value; keep(us); } }
      keep(el); const r = update(root, ctx);
      if (m) { const o = root.getElementById(`cu_${m[1]}_${m[2] === "a" ? "b" : "a"}`); if (o) { o.value = r.rd.units[m[1]]; keep(o); } }
    };
    el.addEventListener("input", on); if (el.tagName === "SELECT") el.addEventListener("change", on);
  });
  root.querySelectorAll("[data-cxtab]").forEach((el) => el.addEventListener("click", () => h.tab && h.tab(el.dataset.cxtab)));
  root.querySelectorAll("[data-cxshape]").forEach((el) => el.addEventListener("click", () => h.shape && h.shape(el.dataset.cxshape)));
  root.querySelectorAll("[data-cxrate]").forEach((el) => el.addEventListener("click", () => h.rate && h.rate(+el.dataset.cxrate)));
  // (the copy buttons are drawn with the answers, so one listener on the popup takes them all)
  const md = root.querySelector(".calc"); if (md) md.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-cxcopy]"); if (b && h.copy) h.copy(b.dataset.cxcopy); });
  root.getElementById("cx_savedose")?.addEventListener("click", () => h.saveDose && h.saveDose(update(root, ctx)));
  root.getElementById("cx_savevol")?.addEventListener("click", () => h.saveVol && h.saveVol(update(root, ctx)));
  root.getElementById("cx_treat")?.addEventListener("click", () => h.treat && h.treat(update(root, ctx)));
  return update(root, ctx);
};

ARC.CALC = { roundDose, num, fmtQ, fmtDp, fmtDose, withUnit, toL, fromL, conv, wc, wcPct, twoStep, after, dose, course, rectL, cylL, bowL, TABS, SHAPES, UNITS, LIM, STYLE, html, compute, update, bind, fixed };
})();
