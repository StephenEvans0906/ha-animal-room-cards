// Your Own Species (free; the Siphon app only; tests 4700-4706): species the person adds themselves when the guide doesn't
// have them. Each one is a species guide entry with exactly the built-in keys the planner and compatibility rules read
// (app/www/species-data.js: g, w, t, ph, gh, kh, sg, sz, tank, temp, school, diet, care, nip, lf, pred, tiny, solo,
// note) plus own: true, made and updated. They join window.SpeciesData (SpeciesData.load with the built-ins first), so
// search, livestock links, the care card, Will It Fit?, Good / Bad Tankmates, Compare, Suggested Targets and the Stocking
// Planner treat them exactly like built-ins. Ids start with "my-" and never change (a rename keeps every link).
// Kept on this phone (localStorage fishroom/species.own, like the Stocking Planner's plans) and in Full Backup, the
// weekly Automatic Backup and Cloud Backup as the optional top-level `ownSpecies` (app.js backupExtra; store.js
// parseBackup passes it on and importBackup merges by id, never deleting one). Not sent anywhere else: the dashboard
// doesn't know them, so a livestock row linked to one shows there as not linked.
// Suggest It To Us: a pre-filled email (mailto:) to the app's own support address (window.SIPHON_FEEDBACK_EMAIL) in the
// person's own email app; the app sends nothing itself. No email app: the same text with Copy.
// The screen is full screen over the app (#ownspov, like Away Dates); Android Back closes the mail text, then the form.
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.OWNSP) return;
  const KEY = "fishroom/species.own", MAX = 200, NAME_MAX = 80, SCI_MAX = 100, NOTE_MAX = 300, TAP_MS = 500;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  const str = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
  // the guide's own scales (species-data.js)
  const KINDS = [["Fish", "Fish"], ["Shrimp", "Shrimp"], ["Snail", "Snail"], ["Crab", "Crab"], ["Crayfish", "Crayfish"], ["Amphibian", "Amphibian"], ["Invert", "Other Invertebrate"]];
  const WATERS = [["fresh", "Freshwater"], ["brackish", "Brackish"], ["salt", "Saltwater"]];
  const TEMPS = [["peaceful", "Peaceful"], ["semi-aggressive", "Semi-Aggressive"], ["aggressive", "Aggressive"]];
  const CARES = ["Easy", "Moderate", "Hard"];
  const DIETS = ["Omnivore", "Carnivore", "Herbivore", "Algae Grazer", "Insectivore", "Planktivore", "Detritivore"];
  const FLAGS = [["nip", "Nips Fins"], ["lf", "Long Fins"], ["pred", "Eats Small Fish Or Shrimp"], ["tiny", "Small Enough To Be Eaten"], ["solo", "Best Kept With Its Own Kind Only"]];
  // the ranges the form takes (stored units: °F, dGH, dKH, specific gravity)
  const RANGES = [["t", "Temperature"], ["ph", "pH"], ["gh", "Hardness (GH)"], ["kh", "Carbonate Hardness (KH)"], ["sg", "Salinity (SG)"]];
  const LIM = { t: [32, 104], ph: [3, 10], gh: [0, 40], kh: [0, 30], sg: [1, 1.035] };
  const DEC = { t: 1, ph: 1, gh: 1, kh: 1, sg: 3 };
  const rnd = (v, d) => { const f = Math.pow(10, d); return Math.round(v * f) / f; };
  const f2c = (f) => rnd(((+f - 32) * 5) / 9, 1), c2f = (c) => rnd((+c * 9) / 5 + 32, 1);
  const isR = (r) => Array.isArray(r) && r.length === 2 && r.every((v) => typeof v === "number" && isFinite(v)) && r[0] <= r[1];
  const KIND_SET = new Set(KINDS.map((k) => k[0])), WATER_SET = new Set(WATERS.map((w) => w[0])), TEMP_SET = new Set(TEMPS.map((t) => t[0]));

  // ---------- one stored species, cleaned (from this phone or a backup): null when it isn't one ----------
  function clean(x) {
    if (!isObj(x) || typeof x.id !== "string" || !/^my-[a-z0-9-]{1,90}$/.test(x.id)) return null;
    const n = str(x.n, NAME_MAX); if (!n) return null;
    const o = { id: x.id, n, sci: str(x.sci, SCI_MAX), g: KIND_SET.has(x.g) ? x.g : "Fish", w: WATER_SET.has(x.w) ? x.w : "fresh" };
    for (const [k] of RANGES) { const r = x[k]; o[k] = isR(r) && r[0] >= LIM[k][0] && r[1] <= LIM[k][1] ? [rnd(r[0], DEC[k]), rnd(r[1], DEC[k])] : null; }
    if (o.w === "fresh") o.sg = null;
    o.sz = typeof x.sz === "number" && x.sz > 0 && x.sz <= 200 ? rnd(x.sz, 1) : null;
    o.tank = typeof x.tank === "number" && x.tank > 0 && x.tank <= 5000 ? rnd(x.tank, 1) : null;
    if (TEMP_SET.has(x.temp)) o.temp = x.temp;
    o.school = Number.isInteger(x.school) && x.school >= 2 && x.school <= 100 ? x.school : 0;
    if (DIETS.includes(x.diet)) o.diet = x.diet;
    if (CARES.includes(x.care)) o.care = x.care;
    for (const [k] of FLAGS) o[k] = x[k] === true;
    if (!o.solo) delete o.solo; // (built-ins carry solo only when it's true)
    o.note = str(x.note, NOTE_MAX);
    o.own = true;
    o.made = Number.isFinite(+x.made) && +x.made > 0 ? +x.made : 0;
    o.updated = Number.isFinite(+x.updated) && +x.updated > 0 ? +x.updated : o.made;
    return o;
  }
  const cleanAll = (arr) => { const seen = new Set(), out = []; for (const x of Array.isArray(arr) ? arr : []) { const c = clean(x); if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } } return out.slice(0, MAX); };

  // ---------- on this phone ----------
  let builtins = null; // the guide's own list (window.SPECIES_DATA), never changed
  const store = {
    all() { try { const v = JSON.parse(W.localStorage.getItem(KEY) || "null"); return cleanAll(isObj(v) ? v.list : v); } catch (e) { return []; } },
    _write(arr) { try { W.localStorage.setItem(KEY, JSON.stringify({ v: 1, list: cleanAll(arr) })); return true; } catch (e) { return false; } },
  };
  const all = () => store.all();
  const get = (id) => all().find((x) => x.id === id) || null;
  // the guide with this phone's species in it (SpeciesData.load: search, links, fit, mates and the planner all read it)
  let waiting = false;
  function apply() {
    const S = W.SpeciesData; if (!S || typeof S.load !== "function") return false;
    if (!builtins) {
      // the guide loads on first use (species.js need()): until it is in, loading only this phone's species would make the
      // guide look loaded with none of the built-ins, so they join when it arrives ("speciesready"), without fetching it now
      if (!Array.isArray(W.SPECIES_DATA)) {
        if (!waiting && typeof W.addEventListener === "function") { waiting = true; W.addEventListener("speciesready", () => { waiting = false; apply(); }, { once: true }); }
        return true;
      }
      builtins = W.SPECIES_DATA.filter((s) => s && !s.own);
    }
    const ids = new Set(builtins.map((s) => s.id));
    S.load(builtins.concat(all().filter((x) => !ids.has(x.id))));
    return true;
  }
  const put = (x) => { const c = clean(x); if (!c) return null; const list = all(), i = list.findIndex((y) => y.id === c.id); if (i < 0) { if (list.length >= MAX) return null; list.push(c); } else list[i] = c; if (!store._write(list)) return null; apply(); return c; };
  const remove = (id) => { const list = all(), i = list.findIndex((y) => y.id === id); if (i < 0) return null; const [gone] = list.splice(i, 1); if (!store._write(list)) return null; apply(); return { sp: gone, at: i }; };
  const restore = (sp, at) => { const list = all().filter((y) => y.id !== sp.id); list.splice(Math.min(at, list.length), 0, sp); const ok = store._write(list); apply(); return ok; };
  // a backup's species: added, or replacing this phone's copy when the backup's is as new or newer. None is removed. → how many
  function merge(arr) {
    const inc = cleanAll(arr); if (!inc.length) return 0;
    const list = all(); let n = 0;
    for (const x of inc) { const i = list.findIndex((y) => y.id === x.id); if (i < 0) { if (list.length < MAX) { list.push(x); n++; } } else if ((x.updated || 0) >= (list[i].updated || 0)) { list[i] = x; n++; } }
    if (!store._write(list)) return 0;
    apply();
    return n;
  }
  const newId = (n) => `my-${String(n).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "species"}-${Date.now().toString(36)}`;

  // ---------- the form ----------
  // what the form holds (as typed: temperature in the screen's unit) → {ok: entry} or {err: a Title Case toast}
  // form: {n, sci, g, w, t: [lo, hi], ph, gh, kh, sg, sz, tank, temp, school, diet, care, nip, lf, pred, tiny, solo, note}
  // opts: {unit: "F" | "C", id (editing), taken: [names of this phone's other species], builtin: (name) → a built-in with that exact name}
  function check(form, opts = {}) {
    const f = isObj(form) ? form : {}, unit = opts.unit === "C" ? "C" : "F";
    const n = str(f.n, NAME_MAX + 1);
    if (!n) return { err: "⚠️ Not Saved: Give It A Common Name" };
    if (n.length > NAME_MAX) return { err: `⚠️ Not Saved: Names Can Be Up To ${NAME_MAX} Characters` };
    const key = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();
    if ((opts.taken || []).some((x) => key(x) === key(n))) return { err: `⚠️ Not Saved: You Already Have A Species Called ${n}` };
    const bi = opts.builtin ? opts.builtin(n) : null;
    if (bi) return { err: `⚠️ Not Saved: ${bi.n} Is Already In The Guide. Search For It, Or Use Another Name.` };
    const o = { id: opts.id || newId(n), n, sci: str(f.sci, SCI_MAX), g: KIND_SET.has(f.g) ? f.g : "Fish", w: WATER_SET.has(f.w) ? f.w : "fresh" };
    const numOf = (v) => { const t = String(v == null ? "" : v).trim().replace(",", "."); if (!t) return null; const x = +t; return isFinite(x) ? x : NaN; };
    for (const [k, label] of RANGES) {
      if (k === "sg" && o.w === "fresh") { o.sg = null; continue; }
      const r = Array.isArray(f[k]) ? f[k] : [], lo0 = numOf(r[0]), hi0 = numOf(r[1]);
      if (lo0 == null && hi0 == null) { o[k] = null; continue; }
      if (lo0 == null || hi0 == null) return { err: `⚠️ Not Saved: ${label} Needs Both Low And High, Or Neither` };
      if (Number.isNaN(lo0) || Number.isNaN(hi0)) return { err: `⚠️ Not Saved: ${label} Must Be A Number` };
      const lo = k === "t" && unit === "C" ? c2f(lo0) : lo0, hi = k === "t" && unit === "C" ? c2f(hi0) : hi0;
      const [a, b] = LIM[k], show = (v) => (k === "t" && unit === "C" ? f2c(v) : v);
      if (lo > hi) return { err: `⚠️ Not Saved: ${label} Low Is Above High` };
      if (lo < a || hi > b) return { err: `⚠️ Not Saved: ${label} Must Be ${show(a)} To ${show(b)}${k === "t" ? ` °${unit}` : ""}` };
      o[k] = [rnd(lo, DEC[k]), rnd(hi, DEC[k])];
    }
    const sz = numOf(f.sz), tank = numOf(f.tank), school = numOf(f.school);
    if (Number.isNaN(sz) || (sz != null && !(sz > 0 && sz <= 200))) return { err: "⚠️ Not Saved: Adult Size Must Be More Than 0 And Up To 200 In" };
    if (Number.isNaN(tank) || (tank != null && !(tank > 0 && tank <= 5000))) return { err: "⚠️ Not Saved: Smallest Tank Must Be More Than 0 And Up To 5000 Gal" };
    if (Number.isNaN(school) || (school != null && !(Number.isInteger(school) && school >= 0 && school <= 100))) return { err: "⚠️ Not Saved: Group Minimum Must Be A Whole Number Up To 100" };
    o.sz = sz == null ? null : rnd(sz, 1); o.tank = tank == null ? null : rnd(tank, 1); o.school = school != null && school >= 2 ? school : 0;
    if (TEMP_SET.has(f.temp)) o.temp = f.temp;
    if (DIETS.includes(f.diet)) o.diet = f.diet;
    if (CARES.includes(f.care)) o.care = f.care;
    for (const [k] of FLAGS) o[k] = f[k] === true;
    const note = String(f.note == null ? "" : f.note).trim();
    if (note.length > NOTE_MAX) return { err: `⚠️ Not Saved: Notes Can Be Up To ${NOTE_MAX} Characters` };
    o.note = str(note, NOTE_MAX);
    const now = Date.now(); o.made = +opts.made > 0 ? +opts.made : now; o.updated = now;
    const c = clean({ ...o });
    return c ? { ok: c } : { err: "⚠️ Not Saved: Check The Values" };
  }
  // a stored species as the form shows it (temperature in the screen's unit)
  function formOf(sp, unit) {
    const x = sp || {}, u = unit === "C" ? "C" : "F", R = (k) => (isR(x[k]) ? x[k].map((v) => String(k === "t" && u === "C" ? f2c(v) : v)) : ["", ""]);
    const o = { n: x.n || "", sci: x.sci || "", g: x.g || "Fish", w: x.w || "fresh", sz: x.sz != null ? String(x.sz) : "", tank: x.tank != null ? String(x.tank) : "", temp: x.temp || "", school: +x.school > 1 ? String(x.school) : "", diet: x.diet || "", care: x.care || "", note: x.note || "" };
    for (const [k] of RANGES) o[k] = R(k);
    for (const [k] of FLAGS) o[k] = x[k] === true;
    return o;
  }

  // ---------- Suggest It To Us: the email text (only what the person typed, nothing else from the phone) ----------
  const LABEL = (list, v) => (list.find((x) => x[0] === v) || [])[1] || "";
  function mailText(form, unit) {
    const f = isObj(form) ? form : {}, u = unit === "C" ? "C" : "F", t = (v) => String(v == null ? "" : v).trim();
    const n = str(f.n, NAME_MAX), lines = [];
    const add = (k, v) => { if (v) lines.push(`${k}: ${v}`); };
    const rg = (k, unitTxt) => { const r = Array.isArray(f[k]) ? f[k].map(t) : []; if (!r[0] && !r[1]) return ""; return `${r[0] || "?"}–${r[1] || "?"}${unitTxt ? ` ${unitTxt}` : ""}`; };
    add("Common Name", str(f.n, NAME_MAX));
    add("Scientific Name", str(f.sci, SCI_MAX));
    add("Kind", [LABEL(KINDS, f.g), LABEL(WATERS, f.w)].filter(Boolean).join(" · "));
    add("Temperature", rg("t", `°${u}`));
    add("pH", rg("ph", ""));
    add("Hardness (GH)", rg("gh", "dGH"));
    add("Carbonate Hardness (KH)", rg("kh", "dKH"));
    if (f.w && f.w !== "fresh") add("Salinity", rg("sg", "SG"));
    add("Adult Size", t(f.sz) ? `${t(f.sz)} in` : "");
    add("Smallest Tank", t(f.tank) ? `${t(f.tank)} gal` : "");
    add("Temperament", LABEL(TEMPS, f.temp));
    add("Group Minimum", +t(f.school) > 1 ? t(f.school) : "");
    add("Diet", DIETS.includes(f.diet) ? f.diet : "");
    add("Care", CARES.includes(f.care) ? f.care : "");
    add("Watch For", FLAGS.filter(([k]) => f[k] === true).map((x) => x[1]).join(", "));
    add("Notes", str(f.note, NOTE_MAX));
    // (nothing typed yet: the lines to fill in)
    const blank = !str(f.n, NAME_MAX), subject = blank ? "Species Suggestion" : `Species Suggestion: ${n}`;
    const list = blank ? ["Common Name:", "Scientific Name:", "Temperature:", "pH:", "Adult Size:", "Temperament:", "Notes:"].join("\n") : lines.join("\n");
    const body = `Please consider adding this species to Siphon's species guide.\n\n${list}\n\n(Written in Siphon's Suggest It To Us. Only what is above is included.)`;
    return { subject, body };
  }
  const address = () => String(W.SIPHON_FEEDBACK_EMAIL || "").trim();
  const mailto = (m) => `mailto:${address()}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;

  // ---------- what uses a species (asked before it is deleted) ----------
  function usedBy(card, id) {
    const rows = [], tanks = new Set();
    try { for (const t of card._model().tanks) for (const x of t.livestock || []) if (x && x.species === id) { rows.push(x.name); tanks.add(t.name); } } catch (e) { /* no tanks */ }
    let plans = 0;
    try { plans = ((ARC.PLANS && ARC.PLANS.all()) || []).filter((p) => (p.rows || []).some((r) => r && r.sp === id)).length; } catch (e) { plans = 0; }
    return { rows: rows.length, tanks: [...tanks], plans };
  }

  // ---------- the screen ----------
  let cur = null; // {card, view: "form" | "mail", edit: id | "", form, confirm, mail, from: {input, guide}, prevFocus}
  const CSS = `#ownspov{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;background:#0a181e;color:#e8eef0;overflow-y:auto;-webkit-overflow-scrolling:touch;font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 var(--ir, 0px) 0 var(--il, 0px)}
#ownspov *{box-sizing:border-box}#ownspov .osbar{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:calc(var(--it, env(safe-area-inset-top, 0px)) + 8px) 8px 8px 16px;background:#0a181e;border-bottom:1px solid #2c4a53;z-index:2}
#ownspov h1{flex:1;font-size:20px;margin:0;color:#e8eef0;min-width:0;overflow-wrap:anywhere}#ownspov .osx{width:48px;min-width:48px;min-height:48px;padding:0;border:0;background:transparent;color:#e8eef0;font-size:22px;border-radius:24px;cursor:pointer}
#ownspov .oswrap{max-width:720px;margin:0 auto;padding:8px 16px max(calc(var(--ib, env(safe-area-inset-bottom, 0px)) + 40px), calc(var(--arc-overlay-bottom, 0px) + 16px))}
#ownspov .oscard{background:#10232a;border:1px solid #2c4a53;border-radius:14px;padding:14px;margin:12px 0}#ownspov h2{font-size:17px;margin:0 0 8px;color:#e8eef0}
#ownspov .oshint{color:#a3bbc1;font-size:14px;margin:4px 0 8px}#ownspov label{display:block;font-size:14px;color:#a3bbc1;margin:8px 0}
#ownspov input,#ownspov select,#ownspov textarea{display:block;width:100%;min-height:48px;margin-top:4px;padding:10px 12px;border:1px solid #2c4a53;border-radius:10px;background:#0a181e;color:#e8eef0;font:inherit}
#ownspov textarea{min-height:96px;resize:vertical}
#ownspov .osrow{display:flex;flex-wrap:wrap;gap:10px}#ownspov .osrow > label{flex:1 1 130px;margin:4px 0}
#ownspov fieldset{border:0;margin:10px 0 0;padding:0;min-width:0}#ownspov legend{font-size:14px;color:#e8eef0;font-weight:600;padding:0;margin-bottom:2px}
#ownspov .oschips{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}#ownspov .oschip{min-height:48px;min-width:48px;width:auto;padding:8px 14px;border-radius:24px;border:1px solid #2c4a53;background:#0a181e;color:#e8eef0;font:inherit;cursor:pointer;max-width:100%;overflow-wrap:anywhere;text-align:left}
#ownspov .oschip[aria-pressed="true"],#ownspov .oschip[aria-checked="true"]{background:#5fe0d0;border-color:#5fe0d0;color:#03272b}
#ownspov .osbtn{min-height:48px;width:auto;max-width:100%;padding:10px 16px;border-radius:12px;border:1px solid #2c4a53;background:#10232a;color:#e8eef0;font:inherit;font-weight:600;cursor:pointer;white-space:normal;text-align:center}
#ownspov .osbtn.p{background:#5fe0d0;border-color:#5fe0d0;color:#03272b}#ownspov .osbtn.d{color:#ffb4a8}#ownspov .osacts{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}#ownspov .osacts .osbtn{flex:1 1 150px}
#ownspov .osconfirm{border:1px solid #ffb4a8;border-radius:12px;padding:12px;margin-top:12px}#ownspov .osreq{color:#5fe0d0}
#ownspov .osmail{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px}#ownspov :focus-visible{outline:2px solid #5fe0d0;outline-offset:2px}`;
  const deepActive = () => { let a = W.document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  const unitOf = (card) => { try { return card && card._tempUnit && card._tempUnit() === "C" ? "C" : "F"; } catch (e) { return "F"; } };
  const toast = (card, m) => { try { card._toast(m); } catch (e) { /* no card */ } };
  const inertBehind = (ov, on) => {
    if (!on) { (ov.__inerted || []).forEach((el) => el.removeAttribute("inert")); ov.__inerted = []; return; }
    ov.__inerted = [...W.document.body.children].filter((el) => el !== ov && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName) && !el.hasAttribute("inert") && !el.matches('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"]'));
    ov.__inerted.forEach((el) => el.setAttribute("inert", ""));
  };
  // open(card, {q: the name typed (a new one), edit: id, input: the search box it came from, guide: true}); mail: true opens
  // Suggest It To Us straight away (from a no-match state, with just the name)
  function open(card, o = {}) {
    if (!W.document || !card) return false;
    if (cur) close(true);
    const sp = o.edit ? get(o.edit) : null;
    if (o.edit && !sp) { toast(card, "⚠️ That Species Is Gone"); return false; }
    const form = sp ? formOf(sp, unitOf(card)) : { ...formOf(null, unitOf(card)), n: str(o.q, NAME_MAX) };
    last = null; // (a new screen: a quick tap on it is never the last screen's double tap)
    cur = { card, view: "form", edit: sp ? sp.id : "", form, confirm: false, mail: null, from: { input: o.input || null, guide: !!o.guide }, prevFocus: deepActive() };
    const st = W.document.createElement("style"); st.id = "ownspstyle"; st.textContent = CSS; W.document.head.appendChild(st);
    const ov = W.document.createElement("div"); ov.id = "ownspov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "ostitle");
    W.document.body.appendChild(ov); inertBehind(ov, true);
    W.document.documentElement.classList.add("sitter-open"); // (the app lifts its toast above a full-screen sheet with this)
    ov.addEventListener("click", onTap); ov.addEventListener("input", readForm); ov.addEventListener("change", readForm);
    ov.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); back(); } });
    draw(); focusTitle();
    return true;
  }
  const focusTitle = () => { const t = W.document.getElementById("ostitle"); if (t) t.focus(); };
  function close(quiet) {
    if (!cur) return false;
    const c = cur; cur = null;
    const ov = W.document.getElementById("ownspov"); if (ov) { inertBehind(ov, false); ov.remove(); }
    const st = W.document.getElementById("ownspstyle"); if (st) st.remove();
    if (!W.document.getElementById("sitterov") && !W.document.getElementById("awayov")) W.document.documentElement.classList.remove("sitter-open");
    if (!quiet) try { if (c.prevFocus && c.prevFocus.isConnected && c.prevFocus.focus) c.prevFocus.focus(); } catch (e) { /* gone */ }
    return true;
  }
  // Android Back: the mail text first (back to the form), then the screen
  function back() { if (!cur) return false; if (cur.view === "mail") { cur.view = "form"; cur.mail = null; draw(); focusTitle(); return true; } return close(); }
  const isOpen = () => !!cur;
  const chips = (name, list, val, radio) => `<div class="oschips" role="${radio ? "radiogroup" : "group"}" aria-labelledby="osl_${name}">${list.map(([k, l]) => `<button type="button" class="oschip" ${radio ? `role="radio" aria-checked="${val === k}"` : `aria-pressed="${val === k}"`} data-osset="${name}" data-osv="${esc(k)}">${esc(l)}</button>`).join("")}</div>`;
  function formHtml(c) {
    const f = c.form, u = unitOf(c.card), sp = c.edit ? get(c.edit) : null;
    const range = ([k, label]) => {
      if (k === "sg" && f.w === "fresh") return "";
      const unitTxt = k === "t" ? ` (°${u})` : k === "gh" ? " (dGH)" : k === "kh" ? " (dKH)" : "";
      return `<fieldset><legend id="osl_${k}">${esc(label + unitTxt)}</legend><div class="osrow"><label>Low<input id="os_${k}_lo" inputmode="decimal" autocomplete="off" maxlength="8" value="${esc(f[k][0])}" aria-label="${esc(label)} Low"></label><label>High<input id="os_${k}_hi" inputmode="decimal" autocomplete="off" maxlength="8" value="${esc(f[k][1])}" aria-label="${esc(label)} High"></label></div></fieldset>`;
    };
    const used = sp ? usedBy(c.card, sp.id) : null;
    const confirm = c.confirm && sp ? `<div class="osconfirm" role="alertdialog" aria-labelledby="osdelq"><b id="osdelq">Delete ${esc(sp.n)}?</b><p class="oshint">${used.rows ? `${used.rows === 1 ? "1 livestock row" : `${used.rows} livestock rows`} in ${esc(used.tanks.join(", "))} ${used.rows === 1 ? "uses" : "use"} it. They stay, just without its care info and checks.` : "No livestock uses it."}${used.plans ? ` ${used.plans === 1 ? "1 stocking plan has" : `${used.plans} stocking plans have`} it; ${used.plans === 1 ? "it shows" : "they show"} it as no longer in the guide.` : ""}</p>
      <div class="osacts"><button type="button" class="osbtn d" data-osdelyes="">🗑️ Delete</button><button type="button" class="osbtn" data-osdelno="">Keep It</button></div></div>` : "";
    return `<div class="oscard"><p class="oshint">${sp ? "Changes apply wherever it is used, the Tank Planner and tankmate checks included." : "Not in the guide? Add it with the values from your care sheet or store. The Tank Planner and tankmate checks use them just like the guide's own species."} Kept on this phone and in your backups.</p>
      <label>Common Name <span class="osreq">(Required)</span><input id="os_n" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(f.n)}" placeholder="e.g. Blue Eye Tiger Pleco"></label>
      <label>Scientific Name (Optional)<input id="os_sci" maxlength="${SCI_MAX}" autocomplete="off" value="${esc(f.sci)}" placeholder="e.g. Ancistrus sp."></label>
      <fieldset><legend id="osl_g">Kind</legend>${chips("g", KINDS, f.g, true)}</fieldset>
      <fieldset><legend id="osl_w">Water</legend>${chips("w", WATERS, f.w, true)}</fieldset></div>
      <div class="oscard"><h2>Water Values</h2><p class="oshint">Leave a row blank if you don't know it.</p>${RANGES.map(range).join("")}</div>
      <div class="oscard"><h2>Size And Behavior</h2><div class="osrow"><label>Adult Size (In)<input id="os_sz" inputmode="decimal" autocomplete="off" maxlength="6" value="${esc(f.sz)}"></label><label>Smallest Tank (Gal)<input id="os_tank" inputmode="decimal" autocomplete="off" maxlength="6" value="${esc(f.tank)}"></label></div>
      <fieldset><legend id="osl_temp">Temperament</legend>${chips("temp", TEMPS, f.temp, true)}</fieldset>
      <label>Schooling Minimum (Optional)<input id="os_school" inputmode="numeric" autocomplete="off" maxlength="3" value="${esc(f.school)}" placeholder="Blank = Fine Alone"></label>
      <fieldset><legend id="osl_flags">Watch For</legend><div class="oschips" role="group" aria-labelledby="osl_flags">${FLAGS.map(([k, l]) => `<button type="button" class="oschip" aria-pressed="${f[k] === true}" data-osflag="${k}">${esc(l)}</button>`).join("")}</div></fieldset>
      <div class="osrow"><label>Diet (Optional)<select id="os_diet"><option value="">Not Set</option>${DIETS.map((d) => `<option value="${esc(d)}" ${f.diet === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label><label>Care (Optional)<select id="os_care"><option value="">Not Set</option>${CARES.map((d) => `<option value="${esc(d)}" ${f.care === d ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label></div>
      <label>Notes (Optional)<textarea id="os_note" maxlength="${NOTE_MAX}" placeholder="Anything worth knowing">${esc(f.note)}</textarea></label></div>
      <div class="osacts"><button type="button" class="osbtn p" data-ossave="">${sp ? "Save Changes" : "Save Species"}</button><button type="button" class="osbtn" data-oscancel="">Cancel</button></div>
      <div class="osacts"><button type="button" class="osbtn" data-osmail="">✉️ Suggest It To Us</button>${sp ? `<button type="button" class="osbtn d" data-osdel="">🗑️ Delete Species</button>` : ""}</div>${confirm}`;
  }
  function mailHtml(c) {
    const m = c.mail, to = address();
    return `<div class="oscard"><h2>No Email App Opened?</h2><p class="oshint">Copy this and send it to ${esc(to)} from any email app. Siphon doesn't send anything itself.</p>
      <div class="oshint">To: <b>${esc(to)}</b></div><div class="oshint">Subject: <b>${esc(m.subject)}</b></div>
      <div class="oscard osmail" id="osmailtext" tabindex="0" role="document" aria-label="Email Text">${esc(m.body)}</div>
      <div class="osacts"><button type="button" class="osbtn p" data-oscopy="">📋 Copy</button><button type="button" class="osbtn" data-osmailback="">Back</button></div></div>`;
  }
  function draw() {
    const ov = W.document.getElementById("ownspov"); if (!ov || !cur) return;
    const title = cur.view === "mail" ? "Suggest It To Us" : cur.edit ? "Edit Your Species" : "Add Your Own Species";
    ov.innerHTML = `<div class="osbar"><h1 id="ostitle" tabindex="-1">${esc(title)}</h1><button type="button" class="osx" data-osclose="" aria-label="Close">✕</button></div><div class="oswrap">${cur.view === "mail" ? mailHtml(cur) : formHtml(cur)}</div>`;
  }
  function readForm() {
    if (!cur || cur.view !== "form") return;
    const g = (id) => { const el = W.document.getElementById(id); return el ? el.value : null; }, f = cur.form;
    for (const k of ["n", "sci", "sz", "tank", "school", "diet", "care", "note"]) { const v = g(`os_${k}`); if (v != null) f[k] = v; }
    for (const [k] of RANGES) { const lo = g(`os_${k}_lo`), hi = g(`os_${k}_hi`); if (lo != null) f[k] = [lo, hi == null ? "" : hi]; }
  }
  const refocus = (sel) => { const el = W.document.querySelector(`#ownspov ${sel}`); if (el) el.focus(); };
  let last = null, busy = false;
  async function onTap(e) {
    const b = e.target && e.target.closest && e.target.closest("button"); if (!b || !cur || b.disabled) return;
    const k = [...b.attributes].filter((a) => /^data-os/.test(a.name)).map((a) => `${a.name}=${a.value}`).join("|"), now = Date.now();
    if (busy || (last && last.k === k && now - last.at < TAP_MS)) return; // (a double tap is one tap)
    last = { k, at: now };
    const c = cur, card = c.card, dd = b.dataset;
    if (dd.osclose != null) { close(); toast(card, c.edit ? "✅ Closed: Nothing Changed" : "✅ Closed: Not Added"); return; }
    if (dd.oscancel != null) { close(); toast(card, c.edit ? "✅ Cancelled: Nothing Changed" : "✅ Cancelled: Not Added"); return; }
    if (dd.osset != null) {
      readForm(); const name = dd.osset, v = dd.osv;
      c.form[name] = name === "temp" && c.form.temp === v ? "" : v; // (Temperament can be left unset: tap again)
      draw(); refocus(`[data-osset="${name}"][data-osv="${String(v).replace(/["\\]/g, "\\$&")}"]`); return;
    }
    if (dd.osflag != null) { readForm(); c.form[dd.osflag] = !c.form[dd.osflag]; draw(); refocus(`[data-osflag="${dd.osflag}"]`); return; }
    if (dd.osdel != null) { readForm(); c.confirm = true; draw(); refocus("[data-osdelyes]"); return; }
    if (dd.osdelno != null) { c.confirm = false; draw(); refocus("[data-osdel]"); toast(card, "✅ Kept: Nothing Deleted"); return; }
    if (dd.osdelyes != null) { await del(c); return; }
    if (dd.osmail != null) { readForm(); suggest(card, c.form); return; }
    if (dd.osmailback != null) { back(); return; }
    if (dd.oscopy != null) { await copy(card, c.mail); return; }
    if (dd.ossave != null) { readForm(); busy = true; try { save(c); } finally { busy = false; } }
  }
  function save(c) {
    const card = c.card, S = W.SpeciesData, old = c.edit ? get(c.edit) : null;
    const key = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
    const builtin = (n) => (builtins || []).find((s) => key(s.n) === key(n)) || null;
    const r = check(c.form, { unit: unitOf(card), id: old ? old.id : "", made: old ? old.made : 0, taken: all().filter((x) => !old || x.id !== old.id).map((x) => x.n), builtin });
    if (r.err) { toast(card, r.err); return; }
    if (!old && all().length >= MAX) { toast(card, `⚠️ Not Saved: Up To ${MAX} Of Your Own Species Fit On This Phone`); return; }
    const sp = put(r.ok);
    if (!sp) { toast(card, "⚠️ Not Saved: This Phone Couldn't Store It"); return; }
    const from = c.from;
    close(true);
    toast(card, old ? `✅ Saved Changes To ${sp.n}` : `✅ Added ${sp.n} To Your Species`);
    // back where it came from: the guide on its page, or the search box showing it ready to pick
    const s = card._state || {};
    if (s.modal === "spguide" && s.sgd && ARC.GUIDE) {
      const g = s.sgd, top = g.stack[g.stack.length - 1];
      if (!(top && top.v === "sp" && top.id === sp.id)) ARC.GUIDE.push(card, `sp:${sp.id}`); else { card._skipIds = /^sgd/; card._render(); }
      return;
    }
    const inp = from.input;
    if (inp && inp.isConnected) { inp.value = sp.n; try { inp.dispatchEvent(new W.Event("input", { bubbles: true, composed: true })); inp.focus(); } catch (e) { /* the box is gone */ } return; }
    if (S) try { card._render(); } catch (e) { /* the card's own */ }
  }
  async function del(c) {
    const card = c.card, id = c.edit, r = remove(id);
    if (!r) { toast(card, "⚠️ Not Deleted: This Phone Couldn't Change Its List"); return; }
    close(true);
    const s = card._state || {};
    if (s.modal === "spguide" && s.sgd) { const g = s.sgd; g.stack = g.stack.filter((v) => !(v.v === "sp" && v.id === id) && !(v.v === "use" && v.id === id)); if (!g.stack.length) g.stack.push({ v: "home", q: "", br: "", n: 40 }); }
    try { card._render(); } catch (e) { /* the card's own */ }
    const undo = () => { if (get(id)) { toast(card, "⚠️ Already Back"); return; } if (restore(r.sp, r.at)) { toast(card, `↩️ Undone: ${r.sp.n} Is Back`); try { card._render(); } catch (e) { /* the card's own */ } } else toast(card, "⚠️ Couldn't Undo: This Phone Couldn't Change Its List"); };
    if (card._spUndoToast) card._spUndoToast(`✅ Deleted ${r.sp.n}`, undo); else toast(card, `✅ Deleted ${r.sp.n}`);
  }
  // the email in the person's own email app; no email app (or it couldn't open): the same text with Copy
  function suggest(card, form) {
    const to = address();
    if (!to) { toast(card, "⚠️ Suggestions Aren't Set Up In This Build"); return false; }
    const m = mailText(form, unitOf(card)), url = mailto(m);
    W.__lastMailto = url;
    let opened = true;
    try { (W.__openUrl || ((u) => { W.location.href = u; }))(url); } catch (e) { opened = false; }
    toast(card, opened ? "✉️ Opening Email…" : "⚠️ Couldn't Open An Email App: Copy The Text Instead");
    const showText = () => {
      if (!cur) open(card, { q: str(form && form.n, NAME_MAX) });
      if (!cur) return;
      Object.assign(cur.form, isObj(form) ? form : {});
      cur.view = "mail"; cur.mail = m; draw(); focusTitle();
    };
    if (!opened) { showText(); return false; }
    // an email app opening puts Siphon in the background; still showing a moment later: none opened, so the text
    let away = false;
    const vis = () => { if (W.document.hidden) away = true; };
    W.document.addEventListener("visibilitychange", vis);
    setTimeout(() => { W.document.removeEventListener("visibilitychange", vis); if (!away && !W.document.hidden) showText(); }, 1500);
    return true;
  }
  async function copy(card, m) {
    if (!m) return;
    const text = `To: ${address()}\nSubject: ${m.subject}\n\n${m.body}`;
    try {
      if (ARC.copyText) await ARC.copyText(text); else await W.navigator.clipboard.writeText(text);
      toast(card, "📋 Copied: Paste It Into Any Email");
    } catch (e) { toast(card, "⚠️ Couldn't Copy: Press And Hold The Text To Select It"); }
  }

  // ---------- in the card's screens (the app only) ----------
  // the taps live on the card's shadow root once: ➕ Add Your Own Species, ✉️ Suggest It To Us, ✏️ Edit
  function bindCard(card) {
    if (!card || !card.shadowRoot || card._ownspBound) return;
    card._ownspBound = true;
    card.shadowRoot.addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-ownadd],[data-ownsug],[data-ownedit]");
      if (!b || b.disabled) return;
      e.stopPropagation(); e.preventDefault();
      const box = b.closest("[data-ownq]"), q = b.dataset.ownadd != null ? b.dataset.ownadd : b.dataset.ownsug != null ? b.dataset.ownsug : "";
      // (the search box it came from: the nearest one before the buttons, so a save can show the new species there)
      let input = null;
      if (box && box.dataset.ownin) input = card.shadowRoot.getElementById(box.dataset.ownin);
      if (!input && box) { const pick = box.closest(".sppick, .onbmodal, .fitm, .sgdm"); input = pick ? pick.querySelector('input[type="search"], input.spq, #gd_spq, #fitq, #plnq') : null; }
      const guide = !!(card._state && card._state.modal === "spguide");
      if (b.dataset.ownedit != null) { open(card, { edit: b.dataset.ownedit, guide }); return; }
      if (b.dataset.ownadd != null) { open(card, { q, input, guide }); return; }
      const sp = b.dataset.ownsp ? get(b.dataset.ownsp) : null;
      suggest(card, sp ? formOf(sp, unitOf(card)) : { n: q });
    });
  }
  // (a result box redraws by itself, and the app's icon pass (applayout.js iconize) would redraw it again when anything in it
  // isn't drawn in the app's look yet, dropping the listeners of the results beside these: so they come drawn in it)
  const kit = (html) => { try { return ARC.APP && ARC.APP.deEmoji ? ARC.APP.deEmoji(html) : html; } catch (e) { return html; } };
  // a search with no match: the two ways on (q: what was typed; inId: the search box's id when it has one). more: under
  // results that may not be the one (a near name), the same two as a quiet "Not Listed?" line
  function noMatchHtml(card, q, inId, more) {
    bindCard(card);
    const t = str(q, NAME_MAX); if (!t) return "";
    const cls = more ? "link small" : "primary alt small";
    return kit(`<div class="ownnm" data-ownq="" ${inId ? `data-ownin="${esc(inId)}"` : ""} style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px">${more ? `<span class="muted small">Not Listed?</span>` : ""}<button type="button" class="${cls}" style="min-height:48px" data-ownadd="${esc(t)}">➕ Add Your Own Species</button><button type="button" class="${cls}" style="min-height:48px" data-ownsug="${esc(t)}">✉️ Suggest It To Us</button></div>`);
  }
  // a species' page in the guide: its actions when it is one of this phone's
  function pageActsHtml(card, sp) {
    if (!sp || !sp.own) return "";
    bindCard(card);
    return `<div class="muted small">Kept on this phone and in your backups.</div><div class="sgdacts" data-ownq=""><button type="button" class="primary alt" data-ownedit="${esc(sp.id)}">✏️ Edit</button><button type="button" class="primary alt" data-ownsug="${esc(sp.n)}" data-ownsp="${esc(sp.id)}">✉️ Suggest It To Us</button></div>`;
  }
  const isOwn = (id) => { const S = W.SpeciesData, s = S && S.byId ? S.byId(id) : null; return !!(s && s.own); };

  ARC.OWNSP = { KEY, MAX, KINDS, WATERS, TEMPS, CARES, DIETS, FLAGS, RANGES, clean, cleanAll, all, get, put, remove, restore, merge, apply, check, formOf, mailText, mailto, address, usedBy, open, close, back, isOpen, suggest, bindCard, noMatchHtml, pageActsHtml, isOwn, kit };
  apply();
})();
