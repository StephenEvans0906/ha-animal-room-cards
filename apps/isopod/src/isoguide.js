// Isopod app: the built-in species and morph guide (window.ARC.ISOGUIDE). Rules (search, "is this the right species?"
// matching, the care card and care targets a guide entry gives) plus the screens the Isopod Grove card asks for when the
// app passes `layout: "app"` (the dashboard never loads this file, and the card ignores it without the app layout).
// The data (isoguide-data.js, window.ISOPOD_GUIDE_DATA) is loaded the first time something needs it.
// What a colony (todo.isopods item) gets when it is linked: `guide` (an entry id), `tgt` {moist: "dry" | "medium" |
// "humid", t: [low, high] °F} (its care targets; editable in Edit Bin) and, when it has no care card of its own yet, `care`
// written from the entry (care.guide = the id). Tests: test1060-1069, test1120-1139; Bin Mates, Compare, Use These Settings, Your Colonies / Recently Viewed
// (localStorage leaflitter/guide.recent): test1304-1306.
// Provenance: each entry's `src` keys name rows of window.ISOPOD_GUIDE_SRC ({key: [label, url]}) and `checked` says when
// (a morph adds its species' sources to its own). Entries with kind "springtail" are springtail cultures: shown and
// searchable in the guide, never offered as an isopod colony's species.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOGUIDE) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I_BINS = "todo.isopods";
  const DATA_SRC = "isoguide-data.js";

  // ---------- names and matching ----------
  // words that say how many or what kind of thing, not which species ("Rubber Ducky Isopods 10 Count")
  const GENERIC = new Set(["isopod", "isopods", "colony", "culture", "starter", "pack", "count", "ct", "adult", "juvenile", "juvie", "baby", "mixed", "sp", "spp", "cf", "aff", "the", "a", "an", "of", "and", "my", "bin", "tub", "group", "breeding", "line"]);
  const strip = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const sing = (w) => {
    if (w.length <= 3) return w;
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
    if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
    if (/[^su]s$/.test(w) && !/(is|us|ss)$/.test(w)) return w.slice(0, -1);
    return w;
  };
  // words of a name, lowercased and singular; single letters (the "P." of "P. scaber") and numbers left out
  const tokens = (s) => strip(s).toLowerCase().replace(/\+/g, " plus ").replace(/['’`"]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w.length > 1 && !/^\d+$/.test(w)).map(sing);
  const core = (tk) => { const c = tk.filter((w) => !GENERIC.has(w)); return c.length ? c : tk; };
  // Damerau-Levenshtein (optimal string alignment), stopping once over max
  const dist = (a, b, max = 2) => {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const m = a.length, n = b.length; let p2 = null, p1 = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const c = [i]; let lo = i;
      for (let j = 1; j <= n; j++) {
        let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < lo) lo = v;
      }
      if (lo > max) return max + 1;
      p2 = p1; p1 = c;
    }
    return p1[n];
  };
  // two words the same (0), one typo apart in a longer word (1: "hoffmanseggi", "dalmation"), or not (-1)
  const tokEq = (a, b) => { if (a === b) return 0; const l = Math.min(a.length, b.length); return l >= 5 && dist(a, b, 2) <= (l >= 9 ? 2 : 1) ? 1 : -1; };

  let LIST = [], BY = new Map(), IDX = [], GENERA = new Set(), SRC = {}, loaded = false;
  const MORPHS = new Map(); // species id -> its morph entries
  // the keeper's own species (Your Own Species, isoownsp.js: entries with these same keys and own: true) come after the
  // built-in ones: load() keeps the built-in list, setOwn() indexes both again, so search, matching, the care card, Bin Mates,
  // Compare and Use These Settings treat them the same
  let BASE = null, OWN = [];
  const load = (data, srcs) => { BASE = Array.isArray(data) ? data : []; return index(OWN.length ? BASE.concat(OWN) : BASE, srcs); };
  const setOwn = (list) => { OWN = Array.isArray(list) ? list.filter((e) => e && e.own && !e.of) : []; if (BASE) index(OWN.length ? BASE.concat(OWN) : BASE, SRC); };
  const index = (data, srcs) => {
    SRC = srcs && typeof srcs === "object" ? srcs : W.ISOPOD_GUIDE_SRC && typeof W.ISOPOD_GUIDE_SRC === "object" ? W.ISOPOD_GUIDE_SRC : {};
    const raw = (Array.isArray(data) ? data : []).filter((e) => e && typeof e === "object" && e.id && e.n);
    const base = new Map(raw.filter((e) => !e.of).map((e) => [e.id, e]));
    LIST = []; BY = new Map(); IDX = []; GENERA = new Set(); MORPHS.clear();
    // a genus with one species in the guide finds it by the genus alone ("Atlantoscia")
    const perG = new Map(); for (const e of base.values()) perG.set(e.g, (perG.get(e.g) || 0) + 1);
    for (const r of raw) {
      const p = r.of ? base.get(r.of) : null;
      if (r.of && !p) continue;
      // a morph has its species' care, with only what it says itself; its "About" marks are its own plus the species'
      // for what it inherits
      const e = p ? { ...p, syn: [], note: "", ...r, sci: p.sci, g: p.g, morphOf: p.id, ofN: p.n, unc: [...new Set([...(p.unc || []).filter((k) => !(k in r)), ...(r.unc || [])])], src: [...new Set([...(r.src || []), ...(p.src || [])])], checked: r.checked || p.checked || "" } : { ...r, unc: [...(r.unc || [])], src: [...(r.src || [])], checked: r.checked || "" };
      delete e.of;
      const epi = String(e.sci || "").split(/\s+/)[1] || "";
      // (a morph is never found by its species' scientific name alone; a species is, and by its second word: "Werneri")
      const names = [e.n, ...(e.syn || []), e.bn || "", ...(p ? [] : [e.sci, /^[a-z]{4,}$/.test(epi) ? epi : "", perG.get(e.g) === 1 ? e.g : ""])];
      if (p) names.push(`${p.sci} ${r.n}`, `${epi} ${r.n}`, `${r.n} ${epi}`, `${p.n} ${r.n}`);
      e._names = [...new Set(names.filter(Boolean))];
      LIST.push(e); BY.set(e.id, e);
      if (p) { if (!MORPHS.has(p.id)) MORPHS.set(p.id, []); MORPHS.get(p.id).push(e); }
      if (e.g) GENERA.add(sing(e.g.toLowerCase()));
      for (const label of e._names) { const tk = tokens(label); if (tk.length) IDX.push({ e, label, tk: core(tk), str: tk.join(" ") }); }
    }
    loaded = LIST.length > 0;
    // the words that name a species or morph: the line check counts only these as another morph (Duet E15 #1)
    try { if (W.IsopodLogic && W.IsopodLogic.setMorphNames) W.IsopodLogic.setMorphNames(LIST.flatMap((e) => e._names || [e.n])); } catch (e) { /* the check stays as it was */ }
    return loaded;
  };
  // how well what was typed fits one of an entry's names: 0-100
  // pre: the last word typed may be the start of a word (the guide screen's search while typing: "dair", "rubber du")
  const score1 = (qc, ix, pre) => {
    const nt = ix.tk, used = new Set(), last = qc.length - 1; let hit = 0, fz = 0;
    for (const w of nt) {
      let k = -1, f = 0;
      for (let i = 0; i < qc.length; i++) { if (used.has(i)) continue; let r = tokEq(qc[i], w); if (r < 0 && pre && i === last && qc[i].length >= 2 && w.startsWith(qc[i])) r = 1; if (r >= 0) { k = i; f = r; if (r === 0) break; } }
      if (k >= 0) { used.add(k); hit++; fz += f; }
    }
    let best = 0;
    if (hit === nt.length) best = 100 - 9 * (qc.length - hit) - 4 * fz; // the whole name is in what was typed
    else if (hit === qc.length && hit) best = 60 + Math.round(25 * hit / nt.length) - 4 * fz; // what was typed is part of the name
    // a genus typed that this entry isn't in ("Armadillidium Orange" is no Porcellio)
    if (best && qc.some((w) => GENERA.has(w) && w !== sing(String(ix.e.g || "").toLowerCase()))) best -= 30;
    return Math.max(0, best);
  };
  // every entry that fits what was typed, best first: [{id, n, sci, score, via}]
  // pre: also words begun (search while typing) and names typed run together ("rubberducky")
  const search = (q, limit = 20, pre = false) => {
    if (!loaded) return [];
    const raw = strip(String(q || "")).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w.length >= 2 && !/^\d+$/.test(w));
    const qt = tokens(q); if (!qt.length) return [];
    // (while typing, the last word is kept as typed: "cubar" isn't made singular or matched loosely; a whole plural
    // typed, "dairy cows", still finds what the finished words find)
    const whole = core(qt.slice());
    if (pre && raw.length === qt.length) qt[qt.length - 1] = raw[raw.length - 1];
    const qc = pre ? qt : core(qt), best = new Map(), glued = qt.join("");
    // the group word alone ("isopod", "Isopods"): every isopod in the guide, not nothing (as Siphon's "snail"; test5937)
    if (qt.every((w) => GENERIC.has(w)) && qt.some((w) => /^isopods?$/.test(w))) {
      return LIST.filter((e) => !isSpring(e)).map((e) => ({ id: e.id, n: e.n, sci: e.sci, score: 70, via: e.n }))
        .sort((a, b) => (BY.get(b.id).own ? 1 : 0) - (BY.get(a.id).own ? 1 : 0) || a.n.localeCompare(b.n)).slice(0, Math.max(1, limit));
    }
    for (const ix of IDX) {
      let sc = score1(qc, ix, pre);
      if (pre && sc < 55 && whole.length) sc = Math.max(sc, score1(whole, ix, false));
      // a name typed run together ("Dairycow"), while typing and in a colony's own name (its start only while typing)
      if (sc < 90 && glued.length >= 4) { const sq = ix.str.replace(/ /g, ""); if (sq === glued) sc = 90; else if (pre && sc < 55 && sq.startsWith(glued)) sc = 70; } // the whole name typed run together beats a longer name that starts with it
      if (sc < 55) continue;
      const b = best.get(ix.e.id);
      if (!b || sc > b.score) best.set(ix.e.id, { score: sc, via: ix.label });
    }
    return [...best.entries()].map(([id, b]) => ({ id, n: BY.get(id).n, sci: BY.get(id).sci, score: b.score, via: b.via }))
      // (a tie goes to the keeper's own species: they added it to be found, as in Siphon's guide, test4700)
      .sort((a, b) => b.score - a.score || (BY.get(b.id).own ? 1 : 0) - (BY.get(a.id).own ? 1 : 0) || a.n.localeCompare(b.n)).slice(0, Math.max(1, limit));
  };
  // "Is this the right species?": {id} when one entry clearly fits a colony's name, {choices: [...]} when two or more fit
  // about as well ("Orange" is a scaber, a laevis or an Oniscus), or null. no: ids already answered "Not This".
  const match = (q, no) => {
    const skip = no instanceof Set ? no : new Set(no || []);
    const all = search(q, 8);
    // a name that best fits a springtail culture is no isopod's ("Temperate White Springtails")
    if (all.length && isSpring(BY.get(all[0].id))) return null;
    const r = all.filter((x) => !skip.has(x.id) && !isSpring(BY.get(x.id)));
    if (!r.length || r[0].score < 75) return null;
    const close = r.filter((x) => x.score >= 75 && x.score > r[0].score - 6);
    // one sure fit links by itself; a name with words the guide's name hasn't ("Red Panda" for Panda) asks instead
    return close.length === 1 && r[0].score >= 95 ? { id: r[0].id, score: r[0].score } : { choices: close.slice(0, 4).map((x) => x.id) };
  };
  const byId = (id) => BY.get(String(id || "")) || null;
  const isLoaded = () => loaded && BY.size > 0; // (isoscripts.js checks a guide id only once the guide is here)
  // " · A Morph Of Porcellio Scaber" under a morph's scientific name; when the species' guide name is that scientific name,
  // just " · A Morph" (not "Porcellio laevis · A morph of Porcellio Laevis")
  const morphOfTxt = (e) => (!e || !e.morphOf ? "" : String(e.ofN || "").toLowerCase() === String(e.sci || "").toLowerCase() ? " · A Morph" : ` · A Morph Of ${esc(e.ofN)}`);
  const isSpring = (e) => !!e && e.kind === "springtail";
  // where an entry's values come from: [{key, label, url}] and the line the screens show
  const sources = (e) => (e && Array.isArray(e.src) ? e.src : []).map((k) => (Array.isArray(SRC[k]) ? { key: k, label: String(SRC[k][0] || k), url: String(SRC[k][1] || "") } : null)).filter(Boolean);
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const checkedText = (e) => { const m = /^(\d{4})-(\d{2})$/.exec(String((e && e.checked) || "")); return m && +m[2] >= 1 && +m[2] <= 12 ? `${MONTHS[+m[2] - 1]} ${m[1]}` : ""; };
  const srcLine = (e) => { const l = [...new Set(sources(e).map((x) => x.label))], c = checkedText(e); return l.length ? `Sources: ${l.join(", ")}${c ? ` · Checked ${c}` : ""}` : ""; };

  // ---------- lazy loading ----------
  const waiting = new Set();
  let asked = false, failed = false;
  // true once the data is in; otherwise starts loading it (once) and redraws the card when it arrives
  const ensure = (card) => {
    if (loaded) return true;
    if (W.ISOPOD_GUIDE_DATA && load(W.ISOPOD_GUIDE_DATA, W.ISOPOD_GUIDE_SRC)) return true;
    if (card) waiting.add(card);
    if (asked || failed || typeof document === "undefined") return false;
    asked = true;
    const sc = document.createElement("script");
    sc.src = DATA_SRC;
    sc.onload = () => { load(W.ISOPOD_GUIDE_DATA, W.ISOPOD_GUIDE_SRC); for (const c of waiting) { try { c._render(); } catch (e) { /* closed */ } } waiting.clear(); };
    sc.onerror = () => { failed = true; for (const c of waiting) { try { c._render(); } catch (e) { /* closed */ } } waiting.clear(); };
    document.head.appendChild(sc);
    return false;
  };

  // ---------- what an entry says, as the screen shows it ----------
  const MOIST = { dry: "Dry", medium: "Medium", humid: "Humid" };
  const TEMPER = { calm: "Peaceful", molts: "May Eat Molting Isopods" };
  const SPRING = { yes: "Good Together", caution: "Only On The Damp Side" };
  const PRICE = { 1: "Under ~$20", 2: "About $20–40", 3: "About $40–100", 4: "Over ~$100" };
  const titleCase = (s) => String(s || "").replace(/(^|[\s(-])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
  const about = (e, k) => (e && Array.isArray(e.unc) && e.unc.includes(k) ? "About " : "");
  const range = (t) => (Array.isArray(t) && t.length === 2 ? (+t[0] === +t[1] ? `${+t[0]}°F` : `${+t[0]}–${+t[1]}°F`) : "");
  // a colony's targets in words, read the one way the room check reads them (IsopodLogic.tgtRange, moistOf; R6): "70-80"
  // text is 70–80°F, ["", 80] or [80, 70] is no range; a moisture that isn't one of the three is shown as stored
  const L = () => W.IsopodLogic || {};
  const moistWord = (m) => { const k = L().moistOf ? L().moistOf(m) : String(m || "").trim().toLowerCase(); return MOIST[k] || (typeof m === "string" && m.trim() ? titleCase(m.trim()) : ""); };
  const rangeTxt = (r) => (r ? (r[0] === r[1] ? `${r[0]}°F` : `${r[0]}–${r[1]}°F`) : "");
  const binRange = (d) => { if (L().tgtRange) return L().tgtRange(d); const t = d && d.tgt && d.tgt.t; return Array.isArray(t) && t.length === 2 && t.every((v) => v !== "" && v != null && isFinite(+v)) && +t[0] <= +t[1] ? [+t[0], +t[1]] : null; };
  const tgtText = (tgt) => (tgt && typeof tgt === "object" ? [moistWord(tgt.moist), rangeTxt(binRange({ tgt }))].filter(Boolean).join(" · ") : "");
  // the short care card: [label, value] rows
  const facts = (e) => [
    ["Difficulty", e.diff],
    ["Moisture", `${about(e, "moist")}${MOIST[e.moist] || ""}${e.grad ? ` · ${titleCase(e.grad)}` : ""}`],
    ["Temperature", `${about(e, "t")}${range(e.t)}`],
    ["Ventilation", `${about(e, "vent")}${e.vent || ""}`],
    ["Breeding", [`${about(e, "breed")}${e.breed || ""}`, e.brood ? `About ${String(e.brood).replace("-", "–")} Per Brood` : ""].filter(Boolean).join(" · ")],
    ["Adult Size", e.sz ? `${about(e, "sz")}${+e.sz} in` : ""],
    ["Temperament", `${about(e, "temper")}${TEMPER[e.temper] || ""}`],
    ["Springtails", SPRING[e.spring] || ""],
    ["Starter Price", PRICE[e.price] ? `${PRICE[e.price]} (Varies)` : ""],
  ].filter(([, v]) => v && v.trim());
  const nameLine = (e) => (e.morphOf ? `${e.n} (${e.sci})` : e.sci && e.sci !== e.n ? `${e.n} (${e.sci})` : e.n);
  const meta = (e) => [e.diff, MOIST[e.moist], range(e.t)].filter(Boolean).join(" · ");
  // the colony's care card (the card's CARE fields), written from an entry
  const srcText = (e) => { const l = [...new Set(sources(e).map((x) => x.label))], c = checkedText(e); return l.length ? `${l.join(", ")}${c ? ` (checked ${c})` : ""}` : "Keeper care sheets and breeder notes (hobby consensus)"; };
  const diffTxt = (e) => [e.diff, e.breed ? `${String(e.breed).toLowerCase()} breeding` : ""].filter(Boolean).join("; ");
  const careCard = (e) => {
    const lo = Array.isArray(e.t) ? e.t[0] : "", hi = Array.isArray(e.t) ? e.t[1] : "";
    const mist = { humid: "Twice a week: keep the damp side wet and never let the whole bin dry out.", medium: "Weekly: rewet the damp half when it starts to dry.", dry: "Weekly: water the damp corner only; the rest stays dry." }[e.moist] || "";
    const vent = { High: "High: plenty of air holes or a mesh panel; stale, wet air harms them.", Medium: "Medium: some air holes, enough that condensation doesn't build up.", Low: "Low: a few small holes keep the bin humid." }[e.vent] || "";
    const pro = { High: "Protein every week (fish flakes, dried shrimp, insects)", Medium: "Protein every week or two (fish flakes, dried shrimp)", Low: "A little protein now and then" }[e.pro] || "Some protein now and then";
    if (isSpring(e)) {
      const sc = {
        name: nameLine(e), difficulty: diffTxt(e),
        temperature: lo !== "" ? `${about(e, "t") ? "About " : ""}${lo}-${hi}°F.` : "", mist_schedule: mist,
        moisture: e.grad ? `${e.grad}.` : "", ventilation: vent, substrate: e.sub ? `${e.sub}.` : "", diet: e.diet ? `${e.diet}.` : "",
        watch_out: "Mites and mold from leftover food: feed small amounts and take out what isn't eaten in a few days.",
        confidence: e.own ? "Your own species (the values you entered)" : e.unc && e.unc.length ? "Built-in guide (some values approximate)" : "Built-in guide",
        sources: e.own ? "Your own values" : srcText(e), guide: e.id,
      };
      Object.keys(sc).forEach((k) => { if (sc[k] === "") delete sc[k]; });
      return sc;
    }
    const watch = [
      e.temper === "molts" ? "May eat molting or weak isopods: keep the species on its own and well fed with protein." : "",
      e.spring === "caution" ? "Springtails only last on the damp side of a dry bin." : "",
      e.breed === "Slow" ? "Slow to breed: leave a new culture undisturbed for a few months." : "",
    ].filter(Boolean);
    const c = {
      name: nameLine(e),
      difficulty: diffTxt(e),
      temperature: lo !== "" ? `${about(e, "t") ? "About " : ""}${lo}-${hi}°F.` : "",
      mist_schedule: mist,
      moisture: e.grad ? `${e.grad}.` : "",
      ventilation: vent,
      substrate: e.sub ? `${e.sub}.` : "",
      diet: e.diet ? `${e.diet}.` : "",
      protein_calcium: `${pro}; calcium (cuttlebone, limestone) always in.`,
      watch_out: watch.length ? watch.join(" ") : "Mold and mites from leftover food: take out uneaten vegetables after a day or two.",
      confidence: e.own ? "Your own species (the values you entered)" : e.unc && e.unc.length ? "Built-in guide (some values approximate)" : "Built-in guide",
      sources: e.own ? "Your own values" : srcText(e),
      guide: e.id,
    };
    if (e.morphOf) c.looks = e.note || "";
    Object.keys(c).forEach((k) => { if (c[k] === "") delete c[k]; });
    return c;
  };
  const targets = (e) => ({ moist: e.moist, t: Array.isArray(e.t) ? [+e.t[0], +e.t[1]] : null });
  // a care card the guide may replace: none, a failed research, or one the guide wrote and nobody edited since
  const replaceable = (care) => !care || typeof care !== "object" || !!care.error || (!!care.guide && !care.edited);

  // ---------- Bin Mates (only from the entries' fields: moist, t, spring, breed, temper, g, of, kind): the springtail
  // cultures that suit an isopod's bin and why it keeps its own bin; never one isopod with another ----------
  const LV = { dry: 0, medium: 1, humid: 2 };
  // the °F two ranges share, [lo, hi], or null
  const overlap = (a, b) => { if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 2 || b.length !== 2) return null; const lo = Math.max(+a[0], +b[0]), hi = Math.min(+a[1], +b[1]); return lo <= hi ? [lo, hi] : null; };
  const MIN_SHARE = 5; // °F two ranges must share to count as suiting each other
  // a springtail culture in an isopod's bin: its moisture the same as the bin's or one step damper (it then lives on the
  // damp side), and at least MIN_SHARE °F of their temperatures shared; damp: only on the damp side (wetter culture, or
  // the isopod's spring "caution")
  const suits = (iso, sp) => {
    const d = LV[sp.moist] - LV[iso.moist], ov = overlap(iso.t, sp.t);
    if (!(d >= 0 && d <= 1) || !ov || ov[1] - ov[0] < MIN_SHARE) return null;
    return { t: ov, damp: d === 1 || iso.spring === "caution" };
  };
  const isoSpecies = () => LIST.filter((x) => !isSpring(x) && !x.morphOf);
  const byName = (a, b) => a.n.localeCompare(b.n);
  // → {springtails: [{id, n, t, damp, why}], isopods: [{id, n, g}] (springtail entries), genera: [[genus, count]],
  //    notes: [sentences about its springtails / the isopods it suits], apart: [sentences: why an isopod keeps its own
  //    bin], reason (why no springtails / isopods are listed), rows: [[label, value]]}
  const mixes = (e) => {
    const out = { springtails: [], isopods: [], genera: [], notes: [], apart: [], reason: "", rows: [] };
    if (!e) return out;
    if (isSpring(e)) {
      out.isopods = isoSpecies().filter((x) => suits(x, e)).sort(byName).map((x) => ({ id: x.id, n: x.n, g: x.g }));
      const per = new Map(); out.isopods.forEach((x) => per.set(x.g, (per.get(x.g) || 0) + 1));
      out.genera = [...per.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const lv = { humid: "humid and medium", medium: "medium and dry", dry: "dry" }[e.moist] || "";
      if (out.isopods.length) out.notes.push(`Suits ${out.isopods.length} isopod species in the guide: ${lv} bins that share at least ${MIN_SHARE}°F of ${range(e.t)}.`);
      else out.reason = `No isopod in the guide shares its moisture and at least ${MIN_SHARE}°F of ${range(e.t)}.`;
      out.notes.push("Morphs take their species' care, so they suit it too.");
      out.rows = [["Isopod Species", String(out.isopods.length)], ["Genera", out.genera.map(([g, n]) => `${g} (${n})`).join(", ")]].filter(([, v]) => v && v !== "0");
      return out;
    }
    if (e.own && (!range(e.t) || !MOIST[e.moist])) {
      out.reason = "Add its moisture and temperature to see which springtail cultures suit it.";
      out.apart.push("When two species share a bin, one usually outcompetes the other.");
      out.rows = [["Springtails", "None Listed"], ["Other Isopods", "Keep Separate"]];
      return out;
    }
    out.springtails = LIST.filter(isSpring).map((sp) => { const f = suits(e, sp); return f ? { id: sp.id, n: sp.n, t: f.t, damp: f.damp, why: `Shares ${range(f.t)}. ${f.damp ? "Only on the damp side." : "Same moisture."}` } : null; }).filter(Boolean).sort(byName);
    if (!out.springtails.length) out.reason = `None of the guide's springtail cultures shares its moisture and at least ${MIN_SHARE}°F of ${range(e.t)}.`;
    if (e.spring === "caution") out.notes.push("Springtails only last on the damp side of its bin.");
    const sp = e.morphOf ? byId(e.morphOf) : e, A = out.apart;
    if (e.morphOf) A.push(`Morphs of ${e.ofN} interbreed: a morph line stays true only in its own bin.`);
    else if ((MORPHS.get(e.id) || []).length) A.push("Its morphs interbreed with it: a morph line stays true only in its own bin.");
    if (e.g && isoSpecies().some((x) => x.g === e.g && x.id !== sp.id)) A.push(`Other ${e.g} species may hybridize with it.`);
    if (e.temper === "molts") A.push("It may eat molting isopods of any kind.");
    if (e.breed === "Fast") A.push("It breeds fast and would crowd out a slower species.");
    else if (e.breed === "Slow" || e.breed === "Moderate") A.push("A fast breeder in its bin would crowd it out.");
    A.push("When two species share a bin, one usually outcompetes the other.");
    out.rows = [["Springtails", out.springtails.map((x) => x.n).join(", ") || "None Listed"], ["Other Isopods", "Keep Separate"]];
    return out;
  };

  // ---------- Compare 2 ----------
  const NONE = "Not Listed";
  const CMP = [
    ["Difficulty", "diff", (e) => e.diff],
    ["Moisture", "moist", (e) => (MOIST[e.moist] ? `${about(e, "moist")}${MOIST[e.moist]}` : "")],
    ["Temp", "t", (e) => (range(e.t) ? `${about(e, "t")}${range(e.t)}` : "")],
    ["Ventilation", "vent", (e) => (e.vent ? `${about(e, "vent")}${e.vent}` : "")],
    ["Adult Size", "sz", (e) => (e.sz ? `${about(e, "sz")}${+e.sz} in` : "")],
    ["Breeding Speed", "breed", (e) => (e.breed ? `${about(e, "breed")}${e.breed}` : "")],
    ["Protein", "pro", (e) => e.pro || ""],
    ["Temperament", "temper", (e) => (TEMPER[e.temper] ? `${about(e, "temper")}${TEMPER[e.temper]}` : "")],
    ["Springtails", "spring", (e) => SPRING[e.spring] || ""],
    ["Price", "price", (e) => (PRICE[e.price] ? `${PRICE[e.price]} (Varies)` : "")],
  ];
  // → {a, b, rows: [{label, key, a, b, diff}], overlap: [lo, hi] | null, overlapText}
  const compare = (a, b) => {
    if (!a || !b) return null;
    const rows = CMP.map(([label, key, f]) => ({ label, key, a: f(a) || NONE, b: f(b) || NONE, diff: JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null) }));
    const ov = overlap(a.t, b.t);
    return { a, b, rows, overlap: ov, overlapText: ov ? `Overlap ${range(ov)}` : "No Overlap" };
  };

  // ---------- Recently Viewed (this phone only) ----------
  const RECENT_KEY = "leaflitter/guide.recent";
  const recent = () => { try { const a = JSON.parse(W.localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(a) ? a.map(String).filter((id) => BY.has(id)).slice(0, 10) : []; } catch (e) { return []; } };
  const remember = (id) => { if (!BY.has(id)) return; try { W.localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recent().filter((x) => x !== id)].slice(0, 10))); } catch (e) { /* storage full: not kept */ } };

  // ---------- device-only "Not This" answers ----------
  const NO_KEY = "isopod/guide.no";
  const noGet = () => { try { const a = JSON.parse(W.localStorage.getItem(NO_KEY) || "[]"); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } };
  const noFor = (name) => new Set(noGet().filter((x) => x.startsWith(`${name}\u0001`)).map((x) => x.slice(name.length + 1)));

  // ---------- Your Own Species (isoownsp.js, the app only: ARC.ISOOWN; nothing without it) ----------
  const OW = () => (W.ARC && W.ARC.ISOOWN) || null;
  const ownMiss = (card, q, more) => (OW() ? OW().missHtml(card, q, more) : "");

  // ---------- the card hooks ----------
  const st = (card) => card._state;
  const binOf = (card, name) => card._items(I_BINS).find((x) => x.summary === name) || null;
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const factsHtml = (e) => facts(e).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("");
  const chip = (attrs, label, on) => `<button class="gchip" ${attrs} ${on === undefined ? "" : `aria-pressed="${on ? "true" : "false"}"`}>${esc(label)}</button>`;
  const CSS = `<style>button.grow{height:auto;margin:0}.gchips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}.gchip{min-height:48px;padding:4px 14px;border-radius:22px;border:1px solid #4b5f40;background:#2e3b29;color:var(--w-parch,#efe6d0);font:inherit;max-width:100%;overflow-wrap:anywhere;text-align:left;cursor:pointer}.gchip[aria-pressed=true]{border-color:var(--w-gold,#c9a45c);background:#3f5a3a;font-weight:700}.grow{display:block;width:100%;text-align:left;min-height:48px;padding:8px 4px;border:0;border-top:1px solid #36452f;background:none;color:inherit;font:inherit;cursor:pointer;overflow-wrap:anywhere}.grow small{display:block;color:var(--w-soft,#b3ab94)}.gsci{font-style:italic;color:var(--w-soft,#b3ab94);overflow-wrap:anywhere}.gnote{margin:8px 0}.gsub{font-weight:700;margin:10px 0 2px;color:var(--w-leaf,#b9eaa0)}.gmix{margin:6px 0;overflow-wrap:anywhere}.gacts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.gacts button{min-height:48px;flex:1 1 auto;margin:0}.gcmp{width:100%;border-collapse:collapse;table-layout:fixed;margin:8px 0}.gcmp th,.gcmp td{text-align:left;vertical-align:top;padding:4px;overflow-wrap:break-word;font-weight:400}.gcmp thead th{font-weight:700;color:var(--w-leaf,#b9eaa0);padding-bottom:8px}.gcmp tbody th{color:var(--w-soft,#b3ab94);border-top:1px solid #36452f;padding-top:8px}.gcmp tbody td{padding-bottom:8px}.gcmp tbody.gdiff td{font-weight:700}.gcmp tbody.gdiff{background:rgba(185,234,160,.08)}.gdm{display:inline-block;margin-left:8px;color:var(--w-leaf,#b9eaa0);font-weight:700;font-size:.9em}.estline{margin:8px 0 10px;padding:8px 12px;border:1px solid var(--w-gold,#c9a45c);border-radius:12px;background:rgba(201,164,92,.16);font-weight:700;line-height:1.35;overflow-wrap:anywhere}</style>`;
  // a guide entry whose care was copied from close relatives (est: true): one line at the top of its care card
  const EST_LINE = "Care Based On Close Relatives, Check Before Buying";
  const estHtml = (e) => (e && e.est && !e.own ? `<div class="estline" role="note" aria-label="${EST_LINE}">⚠️ ${EST_LINE}</div>` : "");
  // the colonies a guide entry's settings can go to: isopod bins (not springtail cultures), not archived (a bin's todo status
  // is its tended check, not archiving)
  // (spring: springtail cultures too, for the guide's Your Colonies list)
  const colonies = (card, spring) => (card._items ? card._items(I_BINS) : []).map((b) => ({ b, d: parse(b.description) })).filter(({ b, d }) => b.summary && (spring || d.kind !== "springtail") && !d.archived);

  // the Add Species form: which guide entry the new colony takes its care from
  const addPick = (card, name) => {
    const s = st(card);
    if (s.addGuide === "none") return { id: null, choices: [] };
    // (a springtail culture picked in the guide, then the Kind switched to Isopods: not an isopod colony's species)
    if (s.addGuide && byId(s.addGuide) && !isSpring(byId(s.addGuide))) return { id: s.addGuide, choices: [s.addGuide], picked: true };
    const m = match(name);
    if (!m) return { id: null, choices: search(name, 3).filter((x) => x.score >= 60 && !isSpring(byId(x.id))).map((x) => x.id) };
    return m.id ? { id: m.id, choices: [m.id] } : { id: null, choices: m.choices };
  };
  // springtails typed as an isopod colony ("Springtails", "Pink springtails"): the guide's springtail cultures to pick from
  // (Dec 30 2026: the most common thing a beginner types said "Not in the guide"); picking one makes it a culture
  const SPRING_RE = /spring\s*tails?\b|springies|collembola/i;
  const SPRING_COMMON = ["springtail-tropical-pink", "springtail-temperate-white", "springtail-silver", "springtail-tropical-white", "springtail-orange"];
  const springPicks = (name) => {
    // ("Springtails" alone: the five keepers buy most, most common first)
    if (!String(name || "").replace(SPRING_RE, "").trim()) { const c = SPRING_COMMON.filter((id) => byId(id)); if (c.length) return c; }
    const hits = search(name, 8).filter((x) => x.score >= 60 && isSpring(byId(x.id))).map((x) => x.id);
    return (hits.length ? hits : [...BY.values()].filter((e) => isSpring(e) && !e.morphOf).map((e) => e.id)).slice(0, 5);
  };
  const springLike = (name) => { const t = String(name || "").trim(); if (!t) return false; if (SPRING_RE.test(t)) return true; const top = search(t, 1)[0]; return !!top && top.score >= 95 && isSpring(byId(top.id)); };
  const springHtml = (card, name, lead) => `<div class="muted small">${esc(lead)}</div><div class="gchips">${springPicks(name).map((id) => chip(`data-gspring="${esc(id)}"`, nameLine(byId(id)), st(card).addGuide === id)).join("")}${chip('data-gadd="none"', "None Of These", st(card).addGuide === "none")}</div>`;
  const sugHtml = (card, name) => {
    if (!ensure(card)) return failed ? "" : `<div class="muted small">⏳ Loading The Guide…</div>`;
    if (!String(name || "").trim() && !st(card).addGuide) return "";
    if (st(card).addGuide !== "none" && !(st(card).addGuide && byId(st(card).addGuide) && !isSpring(byId(st(card).addGuide))) && springLike(name)) return springHtml(card, name, "📖 Springtails are kept as a culture. Which one is it?");
    const p = addPick(card, name);
    if (!p.choices.length && st(card).addGuide !== "none") return `<div class="muted small">📖 Not in the guide; you can write its care card after adding it.</div>${ownMiss(card, name)}`;
    const lead = p.id ? `📖 Care from the guide: ${nameLine(byId(p.id))}. Is this the right species?` : p.choices.length > 1 ? "📖 Which one is it? The guide has several with this name." : st(card).addGuide === "none" ? "📖 No guide care for this colony." : "📖 Pick the species to take its care from the guide.";
    return `<div class="muted small">${esc(lead)}</div><div class="gchips">${p.choices.map((id) => chip(`data-gadd="${esc(id)}"`, nameLine(byId(id)), id === p.id)).join("")}${chip('data-gadd="none"', "None Of These", st(card).addGuide === "none")}</div>`;
  };
  const addHtml = (card) => `${CSS}<div id="gsug" aria-live="polite">${sugHtml(card, "")}</div>`;
  // a springtail culture's guide entry: the one picked in the guide (Add This Culture), else one its name clearly is
  const culturePick = (card, name) => {
    const s = st(card);
    if (s.addGuide === "none" || !ensure()) return null;
    if (s.addGuide && isSpring(byId(s.addGuide))) return byId(s.addGuide);
    const top = search(name, 1)[0];
    return top && top.score >= 95 && isSpring(byId(top.id)) ? byId(top.id) : null;
  };
  // what the new colony saves from the guide ({} for none); a springtail culture takes its own entry's care
  const addData = (card, name) => {
    const r = card.shadowRoot;
    if (((r.getElementById("newkind") || {}).value || "") === "springtail") { const e = culturePick(card, name); return e ? { guide: e.id, tgt: targets(e), care: careCard(e) } : {}; }
    if (!ensure()) return {};
    const p = addPick(card, name), e = p.id && byId(p.id);
    return e ? { guide: e.id, tgt: targets(e), care: careCard(e) } : {};
  };

  // what a bin made from another (a split) takes over from it: kind, guide link, care targets, care card
  const inherit = (card, fromName) => {
    const b = card._items ? card._items("todo.isopods").find((x) => x.summary === fromName) : null, d = b ? parse(b.description) : {}, out = {};
    if (d.kind === "springtail") out.kind = "springtail";
    if (d.guide && typeof d.guide === "string") out.guide = d.guide;
    // (the targets as the room check reads them, R6: "Humid" → humid, "70-80" text → [70, 80]; isopod_add takes only that shape)
    if (d.tgt && typeof d.tgt === "object") {
      const Lg = W.IsopodLogic || {}, m = Lg.moistOf ? Lg.moistOf(d.tgt.moist) : "", t = Lg.tgtRange && d.tgt.t != null ? Lg.tgtRange({ tgt: { t: d.tgt.t } }) : null;
      if (m || t) out.tgt = { ...(m ? { moist: m } : {}), ...(t ? { t } : {}) };
    }
    if (d.care && typeof d.care === "object" && !d.care.error) out.care = { ...d.care };
    return out;
  };
  // Add Several Bins: the guide entry for the typed species (or species and line), when the guide is sure of one
  const bulkData = (sp, line) => {
    if (!ensure()) return {};
    for (const q of [line ? `${sp} ${line}` : "", sp]) { if (!q) continue; const m = match(q); if (m && m.id && byId(m.id)) { const e = byId(m.id); return { guide: e.id, tgt: targets(e), care: careCard(e) }; } }
    return {};
  };

  // the colony popup: the guide block above its care card
  const binHtml = (card, b) => {
    const d = b._d || {}, s = st(card);
    if (d.kind === "springtail") {
      const e = d.guide && ensure(card) && byId(d.guide);
      return e ? `${CSS}${card._sect("Species Guide")}<div class="tname">${esc(e.n)}</div><div class="gsci">${esc(e.sci)} · springtail</div>${estHtml(e)}${factsHtml(e)}${e.note ? `<div class="note gnote">${esc(e.note)}</div>` : ""}${srcLine(e) ? `<div class="muted small">${esc(srcLine(e))}</div>` : ""}` : "";
    }
    if (!ensure(card)) return failed ? "" : `${card._sect("Species Guide")}<div class="muted small">⏳ Loading The Guide…</div>`;
    const e = d.guide && byId(d.guide);
    const pick = `<button class="link small" id="gpick">📖 ${e ? "Change" : "Pick From Guide"}</button>`;
    if (e) {
      return `${CSS}${card._sect("Species Guide", { right: `${pick} <button class="link small" id="gunlink">✕ Unlink</button>` })}
        <div class="tname">${esc(e.n)}</div><div class="gsci">${esc(e.sci)}${morphOfTxt(e)}</div>${estHtml(e)}
        ${factsHtml(e)}${e.note ? `<div class="note gnote">${esc(e.note)}</div>` : ""}${e.unc.length ? `<div class="muted small">"About" marks values keepers report differently or that are known only for the genus.</div>` : ""}${srcLine(e) ? `<div class="muted small">${esc(srcLine(e))}</div>` : ""}`;
    }
    const m = match(b.summary, noFor(b.summary));
    let ask = "";
    if (m && m.id) {
      const x = byId(m.id);
      ask = `<div class="note gnote">📖 Is this ${esc(nameLine(x))}?</div><div class="gchips">${chip(`data-guse="${esc(x.id)}"`, "✅ Yes, Use Its Care")}${chip(`data-gno="${esc(x.id)}"`, "Not This")}</div>`;
    } else if (m && m.choices) {
      ask = `<div class="note gnote">📖 Which one is this? The guide has several with this name.</div><div class="gchips">${m.choices.map((id) => chip(`data-guse="${esc(id)}"`, nameLine(byId(id)))).join("")}</div>`;
    } else ask = `<div class="muted small">No guide match for this name.</div>`;
    return `${CSS}${card._sect("Species Guide", { right: pick })}${ask}`;
  };
  // extra Status rows
  // (the bin's own range as the room check uses it, the care card's "72-80°F" too when there's no target of its own)
  const statusRows = (card, b) => { const d = (b && b._d) || {}, tg = d.tgt && typeof d.tgt === "object" ? d.tgt : {}, t = [moistWord(tg.moist), rangeTxt(binRange(d))].filter(Boolean).join(" · "); return t ? [["Care Targets", t]] : []; };

  // link a colony to an entry: targets always, the care card when it has none of its own
  const useFor = async (card, name, id) => {
    const e = byId(id), b = binOf(card, name);
    if (!e || !b) { card._toast("⚠️ Not Linked: That Colony Or Species Is Gone"); return false; }
    const cur = parse(b.description), prev = { guide: cur.guide, tgt: cur.tgt, care: cur.care };
    const next = { ...cur, guide: e.id, tgt: targets(e) };
    const fill = replaceable(cur.care);
    if (fill) next.care = careCard(e);
    try {
      await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(card._stamp(I_BINS, next)) });
    } catch (err) { card._toast(`⚠️ Not Linked: ${err.message || err}`); return false; }
    const s = st(card);
    if (s.modal === "guide") Object.assign(s, { modal: null, open: name, gSel: null, guideFor: null, gCmp: null, gUse: null });
    const msg = `✅ Guide Linked: ${e.n} · Targets ${tgtText(next.tgt)}${fill ? " · Care Card Filled" : " · Your Care Card Kept"}`;
    const undo = async () => {
      const nowB = binOf(card, name); if (!nowB) { card._toast("⚠️ Couldn't Undo: The Colony Is Gone"); return; }
      const nd = parse(nowB.description);
      for (const k of ["guide", "tgt", "care"]) { if (prev[k] === undefined) delete nd[k]; else nd[k] = prev[k]; }
      try { await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: nowB.uid, description: JSON.stringify(card._stamp(I_BINS, nd)) }); const was = prev.guide && byId(prev.guide), how = was && was.id !== e.id ? `Back To ${was.n}` : was ? "Settings Put Back" : `Unlinked From ${e.n}`; card._toast(`↩️ Undone: ${name} ${how}`); }
      catch (err) { card._toast(`⚠️ Couldn't Undo: ${err.message || err}`); }
    };
    if (card._toastAct) card._toastAct(msg, undo); else card._toast(msg);
    card._render();
    return true;
  };
  const unlink = async (card, name) => {
    const b = binOf(card, name); if (!b) return false;
    const cur = parse(b.description), was = cur.guide, e = byId(was);
    delete cur.guide;
    try { await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(card._stamp(I_BINS, cur)) }); }
    catch (err) { card._toast(`⚠️ Not Unlinked: ${err.message || err}`); return false; }
    card._toast(`✅ Unlinked From ${e ? e.n : "The Guide"} · Care Card And Targets Kept`);
    card._render();
    return true;
  };
  const notThis = (card, name, id) => {
    const e = byId(id), a = noGet(), k = `${name}\u0001${id}`;
    if (!a.includes(k)) a.push(k);
    try { W.localStorage.setItem(NO_KEY, JSON.stringify(a.slice(-300))); } catch (err) { card._toast("⚠️ Couldn't Save That Choice On This Phone"); return false; }
    card._toast(`✅ Won't Suggest ${e ? e.n : "That Species"} For ${name}`);
    card._render();
    return true;
  };

  // ---------- the guide screen (s.modal "guide"; s.guideFor: the colony it picks for; s.gSel: the entry shown) ----------
  const FILTERS = [["all", "All"], ["Beginner", "Beginner"], ["humid", "Humid"], ["medium", "Medium"], ["dry", "Dry"], ["fast", "Fast Breeders"], ["morph", "Morphs"], ["springtail", "Springtails"]];
  const filtered = (s) => {
    const f = s.gF || "all", q = String(s.gQ || "").trim();
    let xs = q ? search(q, 200, true).map((x) => byId(x.id)) : LIST.slice().sort((a, b) => a.n.localeCompare(b.n));
    if (f === "Beginner") xs = xs.filter((e) => e.diff === "Beginner");
    else if (["humid", "medium", "dry"].includes(f)) xs = xs.filter((e) => e.moist === f);
    else if (f === "fast") xs = xs.filter((e) => e.breed === "Fast");
    else if (f === "morph") xs = xs.filter((e) => e.morphOf);
    else if (f === "springtail") xs = xs.filter(isSpring);
    // picking for an isopod colony: springtail cultures aren't offered
    if (s.guideFor) xs = xs.filter((e) => !isSpring(e));
    return xs;
  };
  const listHtml = (s, card) => {
    const xs = filtered(s), sp = s.guideFor ? 0 : LIST.filter(isSpring).length, all = LIST.length - (s.guideFor ? LIST.filter(isSpring).length : 0);
    const whole = `${all - sp} Species And Morphs${sp ? ` · ${sp} Springtail${sp === 1 ? "" : "s"}` : ""}`;
    return `<div class="muted small" id="gcount">${xs.length === all ? whole : `${xs.length} Of ${all} Shown`}</div>${xs.length ? xs.map((e) => `<button class="grow" data-gid="${esc(e.id)}">${esc(e.n)}<small>${esc(subOf(e))}</small></button>`).join("") : `<div class="muted">Nothing in the guide matches that.</div>`}${card && String(s.gQ || "").trim() ? (xs.length ? (xs.some((e) => tokens(e.n).join(" ") === tokens(s.gQ).join(" ")) ? "" : ownMiss(card, s.gQ, true)) : ownMiss(card, s.gQ)) : ""}`;
  };
  // a row's second line: a keeper's own species says so
  const subOf = (e) => (e.own ? [e.sci, e.g !== e.sci ? e.g : "", isSpring(e) ? "springtail" : "", meta(e), "⭐ Your Species"].filter(Boolean).join(" · ") : `${e.morphOf ? `${e.sci} morph` : isSpring(e) ? `${e.sci} · springtail` : e.sci} · ${meta(e)}${e.est ? " · Estimated" : ""}`);
  // Bin Mates, on an entry's page
  const mixHtml = (card, e) => {
    const m = mixes(e), lines = (xs) => xs.map((t) => `<div class="gmix">${esc(t)}</div>`).join(""), notes = lines(m.notes);
    if (isSpring(e)) {
      return `<div id="gmixes">${card._sect("Bin Mates")}<div class="gsub" role="heading" aria-level="5">Isopods It Suits</div>
        ${m.reason ? `<div class="gmix">${esc(m.reason)}</div>` : ""}${notes}
        ${m.genera.length ? `<div class="gchips" role="group" aria-label="Genera It Suits">${m.genera.map(([g, n]) => chip(`data-ggen="${esc(g)}"`, `${g} (${n})`)).join("")}</div>` : ""}</div>`;
    }
    return `<div id="gmixes">${card._sect("Bin Mates")}<div class="gsub" role="heading" aria-level="5">Springtails For This Bin</div>
      ${m.springtails.length ? m.springtails.map((x) => `<button class="grow" data-gid="${esc(x.id)}">${esc(x.n)}<small>${esc(x.why)}</small></button>`).join("") : `<div class="gmix">${esc(m.reason)}</div>`}${notes}
      <div class="gsub" role="heading" aria-level="5" id="gapart">Keep It In Its Own Bin</div>${lines(m.apart)}<div class="gmix">Split keeps lines pure: it won't move a colony into a bin of another species, morph or line. Edit Bin's Line boxes record where a line came from and what it's selected for.</div></div>`;
  };
  // Compare: pick another entry, then the two side by side
  const cmpListHtml = (s, e) => {
    const q = String(s.gCmp.q || "").trim();
    const xs = (q ? search(q, 200, true).map((x) => byId(x.id)) : LIST.slice().sort(byName)).filter((x) => x && x.id !== e.id);
    return xs.length ? xs.map((x) => `<button class="grow" data-gcw="${esc(x.id)}">${esc(x.n)}<small>${esc(x.morphOf ? `${x.sci} morph` : isSpring(x) ? `${x.sci} · springtail` : x.sci)} · ${esc(meta(x))}</small></button>`).join("") : `<div class="muted">Nothing in the guide matches that.</div>`;
  };
  const cmpHtml = (card, e) => {
    const s = st(card), o = s.gCmp.with && byId(s.gCmp.with);
    const back = `<button class="link small" id="gcback">‹ ${esc(e.n)}</button>`;
    if (!o) {
      return `${back}<div class="muted small">Pick another species, morph or culture to compare with ${esc(e.n)}.</div>
        <input id="gcq" placeholder="Search Name, Morph Or Genus" aria-label="Search For One To Compare" value="${esc(s.gCmp.q || "")}" autocomplete="off">
        <div id="gclist">${cmpListHtml(s, e)}</div>`;
    }
    const c = compare(e, o), nd = c.rows.filter((r) => r.diff).length;
    // each care item is its own row group: its name across the top, the two values side by side under it (two columns
    // leave room for 200% text)
    const grp = (key, diff, label, cells) => `<tbody class="${diff ? "gdiff" : "gsame"}" data-row="${esc(key)}"><tr><th colspan="2" scope="rowgroup">${esc(label)}${diff ? `<span class="gdm">≠ Differs</span>` : ""}</th></tr><tr>${cells}</tr></tbody>`;
    const body = c.rows.map((r) => grp(r.key, r.diff, r.label, `<td>${esc(r.a)}</td><td>${esc(r.b)}</td>`) + (r.key === "t" ? grp("overlap", !c.overlap, "Temp Overlap", `<td colspan="2" id="gcov">${esc(c.overlapText)}</td>`) : "")).join("");
    return `${back}<div class="muted small" id="gcsum">${nd ? `${nd} of ${c.rows.length} differ: marked ≠ Differs.` : "Everything listed here is the same."}</div>
      <table class="gcmp" id="gcmptab"><caption class="muted small" style="text-align:left">${esc(e.n)} And ${esc(o.n)}</caption><thead><tr><th scope="col">${esc(e.n)}</th><th scope="col">${esc(o.n)}</th></tr></thead>${body}</table>
      <div class="gacts"><button class="primary alt" id="gcagain">Compare Another</button><button class="primary alt" data-gid="${esc(o.id)}">Open ${esc(o.n)}</button></div>`;
  };
  // Use These Settings: pick a colony (linked to this entry first), then confirm what it sets
  const useHtml = (card, e) => {
    const s = st(card), back = `<button class="link small" id="gusback">‹ ${esc(e.n)}</button>`, want = targets(e);
    const pick = s.gUse.pick && colonies(card).find((x) => x.b.summary === s.gUse.pick);
    if (pick) {
      const cur = pick.d, fill = replaceable(cur.care), was = tgtText(cur.tgt), other = cur.guide && cur.guide !== e.id && byId(cur.guide);
      const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`;
      return `${back}<div class="note gnote" id="gusq">Use ${esc(e.n)}'s settings for ${esc(pick.b.summary)}?</div>
        ${kv("Guide Link", other ? `${e.n} (Was ${other.n})` : e.n)}
        ${kv("Care Targets", `${tgtText(want)}${was && was !== tgtText(want) ? ` (Was ${was})` : ""}`)}
        ${kv("Care Card", fill ? "Filled From The Guide" : "Your Own Kept")}
        <div class="muted small">${fill ? "The care card is written from the guide entry." : "This colony's care card was written or edited by you, so it stays as it is."} Undo puts everything back.</div>
        <div class="gacts"><button class="primary" id="gusego" data-gname="${esc(pick.b.summary)}">✅ Use These Settings</button><button class="primary alt" id="guseno">Cancel</button></div>`;
    }
    const all = colonies(card), linked = all.filter((x) => x.d.guide === e.id), rest = all.filter((x) => x.d.guide !== e.id).sort((a, b) => a.b.summary.localeCompare(b.b.summary));
    const rowB = (x) => `<button class="grow" data-gusepick="${esc(x.b.summary)}">${esc(x.b.summary)}<small>${esc(tgtText(x.d.tgt) ? `Now ${tgtText(x.d.tgt)}` : "No care targets yet")}${x.d.guide && byId(x.d.guide) && x.d.guide !== e.id ? esc(` · Linked to ${byId(x.d.guide).n}`) : ""}</small></button>`;
    if (!all.length) return `${back}<div class="note gnote" id="gusnone">No isopod colonies yet. Add one from Colonies, then use these settings for it.</div>`;
    return `${back}<div class="muted small">Pick a colony to take ${esc(e.n)}'s care targets (${esc(tgtText(want))}) and guide link.</div>
      ${linked.length ? `${card._sect(`Linked To ${e.n}`)}${linked.map(rowB).join("")}` : ""}
      ${rest.length ? `${card._sect(linked.length ? "Other Colonies" : "Your Colonies")}${rest.map(rowB).join("")}` : ""}`;
  };
  // the guide's home: Your Colonies (entries colonies are linked to) and Recently Viewed (this phone), above the search
  const homeHtml = (card) => {
    const s = st(card), per = new Map();
    for (const { b, d } of colonies(card, true)) { const x = d.guide && byId(d.guide); if (!x || (s.guideFor && isSpring(x))) continue; if (!per.has(x.id)) per.set(x.id, []); per.get(x.id).push(b.summary); }
    const mine = [...per.entries()].map(([id, names]) => ({ e: byId(id), names: names.sort((a, b) => a.localeCompare(b)) })).sort((a, b) => byName(a.e, b.e));
    const rec = recent().map(byId).filter((x) => x && !(s.guideFor && isSpring(x)));
    return `${mine.length ? `<div id="gmine">${card._sect("Your Colonies")}${mine.map(({ e, names }) => `<button class="grow" data-gid="${esc(e.id)}">${esc(e.n)}<small>${esc(names.join(", "))}</small></button>`).join("")}</div>` : ""}
      ${rec.length ? `<div id="grecent">${card._sect("Recently Viewed")}<div class="gchips">${rec.map((x) => chip(`data-gid="${esc(x.id)}"`, x.n)).join("")}</div></div>` : ""}
      ${OW() ? OW().homeHtml(card, LIST.filter((e) => e.own && !(s.guideFor && isSpring(e))).sort(byName), (e) => `<button class="grow" data-gid="${esc(e.id)}">${esc(e.n)}<small>${esc(subOf(e))}</small></button>`) : ""}`;
  };
  const modalHtml = (card) => {
    const s = st(card), forB = s.guideFor && binOf(card, s.guideFor);
    const head = (title) => `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle">${CSS}<div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><button class="x" id="close" aria-label="Close">✕</button></div>`;
    if (!ensure(card)) return `${head("Species Guide")}<div class="muted">${failed ? "⚠️ The guide couldn't be opened on this phone." : "⏳ Loading The Guide…"}</div></div></div>`;
    const e = s.gSel && byId(s.gSel);
    if (e && s.gCmp) return `${head(s.gCmp.with && byId(s.gCmp.with) ? "Compare" : `Compare ${e.n}`)}${cmpHtml(card, e)}</div></div>`;
    if (e && s.gUse && !isSpring(e)) return `${head("Use These Settings")}${useHtml(card, e)}</div></div>`;
    if (e) {
      const c = careCard(e), morphs = MORPHS.get(e.id) || [];
      const rows = [["🌡️", "Temperature", c.temperature], ["🗓️", "Misting Schedule", c.mist_schedule], ["🌬️", "Ventilation", c.ventilation], ["🪵", "Substrate", c.substrate], ["🥕", "Diet", c.diet], ["🍤", "Protein & Calcium", c.protein_calcium], ["⚠️", "Watch Out", c.watch_out]].filter((x) => x[2]);
      const act = forB && isSpring(e) ? `<div class="muted small">A springtail culture can't be an isopod colony's species.</div>` : forB ? `<button class="primary wide" data-guse="${esc(e.id)}">✅ Use For ${esc(s.guideFor)}</button>` : `<button class="primary wide" id="gaddsp" data-gid2="${esc(e.id)}">🌱 ${isSpring(e) ? "Add This Culture" : "Add This Species"}</button>`;
      const sl = srcLine(e);
      return `${head(e.n)}<button class="link small" id="gback">‹ All Species</button>
        <div class="gsci">${esc(e.sci)}${morphOfTxt(e)}</div>${estHtml(e)}
        ${factsHtml(e)}${e.note ? `<div class="note gnote">${esc(e.note)}</div>` : ""}
        ${rows.map(([i, t, v]) => `<div class="care"><div class="ct">${i} ${esc(t)}</div><div>${esc(v)}</div></div>`).join("")}
        ${morphs.length ? `${card._sect("Morphs")}<div class="gchips">${morphs.map((m) => chip(`data-gid="${esc(m.id)}"`, m.n)).join("")}</div>` : e.morphOf ? `<div class="gchips">${chip(`data-gid="${esc(e.morphOf)}"`, `‹ ${e.ofN}`)}</div>` : ""}
        ${e.unc.length ? `<div class="muted small">"About" marks values keepers report differently or that are known only for the genus.${isSpring(e) ? "" : " Prices vary by seller and size."}</div>` : isSpring(e) ? "" : `<div class="muted small">Prices vary by seller and size.</div>`}
        ${e.approx ? `<div class="muted small">Approximate: ${esc(e.approx)}</div>` : ""}
        ${e.own ? `<div class="muted small" id="gsrc">⭐ Your Species: the values you entered. Kept on this phone and in your backups.</div>` : sl ? `<div class="muted small" id="gsrc">${esc(sl)}</div>` : ""}
        ${mixHtml(card, e)}
        <div style="margin-top:12px">${act}</div>
        <div class="gacts"><button class="primary alt" id="gcmp">⚖️ Compare</button>${!forB && !isSpring(e) ? `<button class="primary alt" id="guseset">Use These Settings</button>` : ""}</div>${e.own && OW() ? OW().pageActsHtml(card, e) : ""}</div></div>`;
    }
    return `${head(forB ? `Species Guide · ${s.guideFor}` : "Species Guide")}
      <div id="ghome">${s.gQ ? "" : homeHtml(card)}</div>
      <input id="gq" placeholder="Search Name, Morph Or Genus" aria-label="Search The Guide" value="${esc(s.gQ || "")}" autocomplete="off">
      <div class="gchips" role="group" aria-label="Show">${FILTERS.filter(([k]) => !(forB && k === "springtail")).map(([k, l]) => chip(`data-gf="${k}"`, l, (s.gF || "all") === k)).join("")}</div>
      <div id="glist">${listHtml(s, card)}</div></div></div>`;
  };
  const open = (card, forName) => {
    Object.assign(st(card), { modal: "guide", guideFor: forName || null, gSel: null, gCmp: null, gUse: null, gQ: "", gF: "all", open: null, editing: null, editLog: null, confirmDel: null, isoSheet: false });
    card._render();
  };
  // ✕ / Back: the entry goes back to the list, the list (opened from a colony) back to the colony
  const closeTo = (card) => {
    const s = st(card);
    if (s.modal !== "guide") return false;
    if (s.gUse) { if (s.gUse.pick) s.gUse.pick = null; else s.gUse = null; card._render(); return true; }
    if (s.gCmp) { if (s.gCmp.with) s.gCmp.with = null; else s.gCmp = null; card._render(); return true; }
    if (s.gSel) { s.gSel = null; card._render(); return true; }
    if (s.guideFor && binOf(card, s.guideFor)) { Object.assign(s, { modal: null, open: s.guideFor, guideFor: null }); card._render(); return true; }
    return false;
  };

  // ---------- Edit Bin: the care targets ----------
  const editHtml = (card, b) => {
    const t = (b._d && b._d.tgt) || {}, tt = Array.isArray(t.t) ? t.t : [];
    // (D9: a range the room check reads from older text, "70-80" or the care card's "72-80°F", is shown, so what's used is
    // visible; typing your own replaces it)
    const rd = !tt.length ? binRange(b._d) : null;
    // (R6: "Humid" is humid; a moisture that isn't one of the three, "wet", stays a choice of its own as saved, so a save
    // with nothing changed keeps it)
    const mk = L().moistOf ? L().moistOf(t.moist) : t.moist, odd = !mk && typeof t.moist === "string" && t.moist.trim() ? t.moist : "";
    return `${card._sect("Care Targets", { sub: "From The Guide Or Your Own" })}
      <div class="row2"><label>Moisture<select id="gt_moist"><option value="">Not Set</option>${["dry", "medium", "humid"].map((k) => `<option value="${k}" ${mk === k ? "selected" : ""}>${MOIST[k]}</option>`).join("")}${odd ? `<option value="${esc(odd)}" selected>${esc(titleCase(odd.trim()))} (As Saved)</option>` : ""}</select></label><span></span></div>
      <div class="row2"><label>Temp Low °F<input id="gt_lo" inputmode="numeric" value="${esc(tt[0] ?? "")}" placeholder="${rd ? esc(rd[0]) : "Optional"}"></label><label>Temp High °F<input id="gt_hi" inputmode="numeric" value="${esc(tt[1] ?? "")}" placeholder="${rd ? esc(rd[1]) : "Optional"}"></label></div>${rd ? `<div class="muted small" id="gt_from">The room check uses ${esc(rd[0])}–${esc(rd[1])}°F from ${typeof t.t === "string" ? "the saved target" : "the care card"} until you type your own.</div>` : ""}`;
  };
  // → {err} | {changed: false} | {changed: true, tgt (null = clear)}; base: the bin as Edit opened it
  const editRead = (card, base) => {
    const r = card.shadowRoot; if (!r.getElementById("gt_moist")) return { changed: false };
    const was = (base && base.tgt && typeof base.tgt === "object") ? base.tgt : {}, wt = Array.isArray(was.t) ? was.t : [];
    const m = r.getElementById("gt_moist").value, lo = r.getElementById("gt_lo").value.trim(), hi = r.getElementById("gt_hi").value.trim();
    // (the moisture as the select showed it: "Humid" shows as Humid, "wet" as itself; R6)
    const mWas = (L().moistOf ? L().moistOf(was.moist) : "") || (typeof was.moist === "string" ? was.moist : "");
    const mCh = m !== mWas, tCh = lo !== String(wt[0] ?? "") || hi !== String(wt[1] ?? "");
    if (!mCh && !tCh) return { changed: false };
    // only what was changed is written: an untouched "70-80" text range stays when only Moisture changes, and fields
    // the form doesn't show are kept
    const tgt = { ...was };
    if (mCh) { if (m) tgt.moist = m; else delete tgt.moist; }
    if (tCh) {
      if ((lo === "") !== (hi === "")) return { err: "⚠️ Enter Both Temp Low And Temp High, Or Neither" };
      if (lo !== "") {
        const a = +lo, z = +hi;
        if (!/^\d{2,3}$/.test(lo) || !/^\d{2,3}$/.test(hi) || a < 40 || z > 100) return { err: "⚠️ Temperatures Must Be Whole °F From 40 To 100" };
        if (a > z) return { err: "⚠️ Temp Low Must Not Be Above Temp High" };
        tgt.t = [a, z];
      } else delete tgt.t;
    }
    return { changed: true, tgt: Object.keys(tgt).length ? tgt : null };
  };

  // ---------- binding (called on every draw) ----------
  const bind = (card, b) => {
    const r = card.shadowRoot, s = st(card);
    r.getElementById("guideopen")?.addEventListener("click", () => open(card, null));
    // Add Species: the guide line follows the name as it is typed (redrawn in place, so the keyboard stays up)
    const nn = r.getElementById("newname"), box = r.getElementById("gsug");
    if (nn && box) {
      if (s.gPrefill) { nn.value = s.gPrefill.name; s.addGuide = s.gPrefill.id; if (s.gPrefill.kind && r.getElementById("newkind")) r.getElementById("newkind").value = s.gPrefill.kind; s.gPrefill = null; card._edClean = card._edSig ? card._edSig() : card._edClean; }
      const draw = () => {
        const hide = ((r.getElementById("newkind") || {}).value || "") === "springtail", ce = hide && culturePick(card, nn.value);
        box.innerHTML = hide ? (ce ? `<div class="muted small">${esc(`📖 Care from the guide: ${nameLine(ce)}.`)}</div>` : String(nn.value || "").trim() && s.addGuide !== "none" && ensure() ? springHtml(card, nn.value, "📖 Pick the springtail to take its care from the guide.") : "") : sugHtml(card, nn.value);
        box.querySelectorAll("[data-gadd]").forEach((el) => el.addEventListener("click", () => {
          const v = el.dataset.gadd; s.addGuide = v === "none" ? (s.addGuide === "none" ? undefined : "none") : v; draw();
        }));
        // (a springtail picked: the colony becomes a culture, with that entry's care)
        box.querySelectorAll("[data-gspring]").forEach((el) => el.addEventListener("click", () => {
          const k = r.getElementById("newkind"); if (k && k.value !== "springtail") { k.value = "springtail"; k.dispatchEvent(new Event("change", { bubbles: true })); }
          s.addGuide = el.dataset.gspring; draw();
        }));
      };
      nn.addEventListener("input", () => { if (s.addGuide !== "none") s.addGuide = undefined; draw(); }); // (None Of These stays chosen while the name is edited)
      r.getElementById("newkind")?.addEventListener("change", draw);
      draw();
    }
    if (s.modal === "guide") {
      const q = r.getElementById("gq"), list = r.getElementById("glist"), home = r.getElementById("ghome");
      // opening an entry (from the list, the home sections, a morph, a springtail or a compared one) remembers it
      const show = (id) => { s.gSel = id; s.gCmp = null; s.gUse = null; remember(id); card._render(); };
      const bindIn = (box) => box && box.querySelectorAll("[data-gid]").forEach((el) => el.addEventListener("click", () => show(el.dataset.gid)));
      if (q && list) q.addEventListener("input", () => { s.gQ = q.value; list.innerHTML = listHtml(s, card); bindIn(list); if (home) { home.innerHTML = s.gQ ? "" : homeHtml(card); bindIn(home); } });
      bindIn(list);
      r.querySelectorAll("[data-gf]").forEach((el) => el.addEventListener("click", () => { s.gF = el.dataset.gf; card._render(); }));
      r.querySelectorAll(".modal [data-gid]").forEach((el) => { if (!list || !list.contains(el)) el.addEventListener("click", () => show(el.dataset.gid)); });
      r.getElementById("gback")?.addEventListener("click", () => { s.gSel = null; card._render(); });
      r.querySelectorAll("[data-ggen]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { gSel: null, gCmp: null, gUse: null, gQ: el.dataset.ggen, gF: "all" }); card._render(); }));
      // Compare
      r.getElementById("gcmp")?.addEventListener("click", () => { s.gCmp = { q: "", with: null }; s.gUse = null; card._render(); });
      r.getElementById("gcback")?.addEventListener("click", () => { s.gCmp = null; card._render(); });
      r.getElementById("gcagain")?.addEventListener("click", () => { s.gCmp = { q: "", with: null }; card._render(); });
      const cq = r.getElementById("gcq"), cl = r.getElementById("gclist"), e0 = byId(s.gSel);
      const bindCmp = () => cl && cl.querySelectorAll("[data-gcw]").forEach((el) => el.addEventListener("click", () => { if (s.gCmp) { s.gCmp.with = el.dataset.gcw; card._render(); } }));
      if (cq && cl && e0) cq.addEventListener("input", () => { s.gCmp.q = cq.value; cl.innerHTML = cmpListHtml(s, e0); bindCmp(); });
      bindCmp();
      // Use These Settings
      r.getElementById("guseset")?.addEventListener("click", () => { s.gUse = { pick: null }; s.gCmp = null; card._render(); });
      r.getElementById("gusback")?.addEventListener("click", () => { s.gUse = null; card._render(); });
      r.getElementById("guseno")?.addEventListener("click", () => { s.gUse = null; card._render(); });
      r.querySelectorAll("[data-gusepick]").forEach((el) => el.addEventListener("click", () => { if (s.gUse) { s.gUse.pick = el.dataset.gusepick; s.gUse.at = Date.now(); card._render(); } }));
      // (the rest of a double tap on a colony lands on the confirm button drawn under the finger: not a confirm)
      const go = r.getElementById("gusego");
      if (go && e0) go.addEventListener("click", card._once(`gusego:${go.dataset.gname}`, () => { if (card._tapTrusted && s.gUse && s.gUse.at && Date.now() - s.gUse.at < 500) return false; return useFor(card, go.dataset.gname, e0.id); }));
      r.getElementById("gaddsp")?.addEventListener("click", (ev) => {
        const e = byId(ev.currentTarget.dataset.gid2); if (!e) return;
        Object.assign(s, { modal: "add", gSel: null, guideFor: null, gPrefill: { name: e.bn || e.n, id: e.id, kind: isSpring(e) ? "springtail" : "" } });
        card._render();
      });
      r.querySelectorAll("[data-guse]").forEach((el) => el.addEventListener("click", card._once(`guse:${s.guideFor}`, () => useFor(card, s.guideFor, el.dataset.guse))));
    }
    if (!b || s.modal) return;
    r.getElementById("gpick")?.addEventListener("click", () => open(card, b.summary));
    r.getElementById("gunlink")?.addEventListener("click", card._once(`gun:${b.summary}`, () => unlink(card, b.summary)));
    r.querySelectorAll("[data-guse]").forEach((el) => el.addEventListener("click", card._once(`guse:${b.summary}`, () => useFor(card, b.summary, el.dataset.guse))));
    r.querySelectorAll("[data-gno]").forEach((el) => el.addEventListener("click", () => notThis(card, b.summary, el.dataset.gno)));
  };

  ARC.ISOGUIDE = {
    // rules
    load, setOwn, ensure, search, match, byId, isLoaded, sources, srcLine, careCard, targets, facts, tgtText, tokens, replaceable, mixes, compare, recent, remember, overlap, springLike, springPicks,
    get list() { return LIST; }, get ready() { return loaded; }, // count: isopod species and morphs; springCount: springtail cultures
    count: () => (loaded ? LIST.filter((e) => !isSpring(e)).length : 0), springCount: () => (loaded ? LIST.filter(isSpring).length : 0),
    // card hooks
    addHtml, addData, inherit, bulkData, binHtml, statusRows, modalHtml, closeTo, editHtml, editRead, bind, open, useFor, unlink, notThis,
  };
  if (W.ISOPOD_GUIDE_DATA) load(W.ISOPOD_GUIDE_DATA, W.ISOPOD_GUIDE_SRC);
})();
