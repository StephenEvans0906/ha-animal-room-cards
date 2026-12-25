// Plant guide rules (pure; no DOM, no saving): search the built-in plant list (app/www/plant-data.js, which sets
// window.PLANT_DATA), match what someone typed for a plant row to a guide entry, and calm Plant Tips for a tank.
// The Fish Room card (dashboard and the Siphon app) uses it through window.PlantData (and the card's plantSearch /
// plantInfo). Tests: test/test450.js-test469.js. Units are the stored ones: °F and inches. The card converts
// temperature for display.
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  if (root.PlantData && root.PlantData._v) return; // loaded twice (bundle + app): keep the first
  // words that say how a plant is sold or how much, not which plant ("Java Fern Potted", "Monte Carlo Tissue Culture")
  const GENERIC = new Set(["plant", "stem", "pot", "potted", "portion", "bunch", "cup", "tissue", "culture", "tc", "vitro", "in", "emersed", "submersed", "submerged", "grown", "form", "the", "a", "an", "of", "and", "my", "sp", "spp", "var", "cf", "aff", "aquarium", "aquatic", "live", "freshwater", "pack", "bundle", "clump", "mat", "large", "small", "big", "piece", "on", "with", "wood", "rock", "driftwood", "carpet", "focal", "new", "old"]);
  const NOTLIVE = new Set(["fake", "plastic", "silk", "artificial", "fabric"]);
  const strip = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/gi, "o").replace(/æ/gi, "ae").replace(/ß/g, "ss");
  // one word made singular, the same way for the list and for what was typed ("Java Ferns" → java fern)
  const sing = (w) => {
    if (w.length <= 3) return w;
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
    if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
    if (/[^su]s$/.test(w) && !/(is|us|ss|ns)$/.test(w)) return w.slice(0, -1);
    return w;
  };
  const tokens = (s) => strip(s).toLowerCase().replace(/&/g, " and ").replace(/['’‘`"“”]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w && !/^\d+$/.test(w) && !/^x\d+$/.test(w)).map(sing);
  const norm = (s) => tokens(s).join(" ");
  // Damerau-Levenshtein (optimal string alignment) distance, stopping early once over max
  const dist = (a, b, max = 3) => {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const m = a.length, n = b.length; let p2 = null, p1 = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const c = [i]; let lo = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + cost);
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < lo) lo = v;
      }
      if (lo > max) return max + 1;
      p2 = p1; p1 = c;
    }
    return p1[n];
  };
  const allow = (len) => (len < 5 ? 0 : len <= 8 ? 1 : len <= 14 ? 2 : 3);
  // two words the same, or one typo apart in a longer word ("Rotundifolia" / "Rotundifola"): 0 exact, 1 near, -1 no
  const tokEq = (a, b) => (a === b ? 0 : Math.min(a.length, b.length) >= 5 && dist(a, b, 2) <= (Math.min(a.length, b.length) >= 10 ? 2 : 1) ? 1 : -1);

  let LIST = [], BY = new Map(), IDX = [], VOCAB = [], CACHE = new Map();
  const load = (data) => {
    LIST = (Array.isArray(data) ? data : []).filter((p) => p && typeof p === "object" && p.id && p.n);
    BY = new Map(LIST.map((p) => [p.id, p]));
    IDX = []; CACHE = new Map(); const voc = new Set();
    for (const p of LIST) {
      const names = [[p.n, "n"], ...(Array.isArray(p.syn) ? p.syn : []).map((x) => [x, "syn"]), ...(p.sci ? [[p.sci, "sci"]] : [])];
      for (const [label, kind] of names) {
        const tk = tokens(label); if (!tk.length) continue;
        tk.forEach((w) => voc.add(w));
        const core = tk.filter((w) => !GENERIC.has(w));
        IDX.push({ p, label, kind, str: tk.join(" "), core: core.length ? core : tk });
      }
    }
    VOCAB = [...voc];
  };
  // how well a typed name fits one of a plant's names: 0-100. A plant's variety word matters ("Rotala Macrandra
  // 'Variegated'" is not plain Rotala Macrandra), so a typed word the name doesn't have costs more than for livestock.
  const score1 = (qTok, qStr, e, near) => {
    if (qStr === e.str) return 100;
    const tq = (a, b) => (a === b ? 0 : near.has(a) && near.get(a).has(b) ? 1 : -1);
    const qc0 = qTok.filter((w) => !GENERIC.has(w)), qc = qc0.length ? qc0 : qTok, nt = e.core;
    if (qc.join(" ") === nt.join(" ")) return 98;
    let best = 0;
    // whole-string typo ("Monte Carlo" typed "Monte Calro")
    const cs = qc.join(" "), es = nt.join(" "), d = dist(cs, es, 3);
    if (d <= allow(Math.min(cs.length, es.length))) best = Math.max(best, 92 - 8 * d);
    // the plant's name is all inside what was typed ("Java Fern Windelov Potted")
    const used = new Set(); let fz = 0, hit = 0;
    for (const w of nt) {
      let k = -1, f = 0;
      for (let i = 0; i < qc.length; i++) { if (used.has(i)) continue; const r = tq(qc[i], w); if (r >= 0) { k = i; f = r; if (r === 0) break; } }
      if (k >= 0) { used.add(k); hit++; fz += f; }
    }
    if (hit === nt.length) {
      const extra = qc.length - hit;
      best = Math.max(best, 95 - 8 * extra - 3 * fz + 2 * hit - (nt.length === 1 && extra ? 10 : 0));
    } else if (hit === qc.length && hit > 0) {
      // what was typed is all inside the plant's name ("Kimberley" → Pogostemon Stellatus 'Kimberley')
      best = Math.max(best, 60 + Math.round(25 * hit / nt.length) - 3 * fz);
    }
    return Math.max(0, Math.min(100, best));
  };
  // every plant that fits what was typed, best first: [{id, n, sci, type, score, via}] (via: the name that matched)
  const search = (q, limit = 20) => {
    const qTok = tokens(q); if (!qTok.length) return [];
    const qStr = qTok.join(" "), best = new Map(), ck = `${qStr}|${limit}`;
    if (CACHE.has(ck)) return CACHE.get(ck).map((x) => ({ ...x }));
    const near = new Map();
    for (const w of new Set(qTok)) if (w.length >= 5) { const set = new Set(); for (const v of VOCAB) if (v !== w && tokEq(w, v) === 1) set.add(v); near.set(w, set); }
    for (const e of IDX) {
      const sc = score1(qTok, qStr, e, near); if (sc < 55) continue;
      const b = best.get(e.p.id);
      if (!b || sc > b.score || (sc === b.score && e.kind === "n")) best.set(e.p.id, { score: sc, via: e.label });
    }
    const out = [...best.entries()].map(([id, b]) => { const p = BY.get(id); return { id, n: p.n, sci: p.sci || "", type: p.type || "", score: b.score, via: b.via }; })
      .sort((a, b) => b.score - a.score || a.n.localeCompare(b.n)).slice(0, Math.max(1, limit));
    if (CACHE.size > 500) CACHE.clear();
    CACHE.set(ck, out);
    return out.map((x) => ({ ...x }));
  };
  // the one guide entry a plant name most likely is, or null when nothing fits well or two different plants fit alike
  // ("Rotala" alone, "Anubias" alone: too many kinds to say)
  const match = (name) => {
    const s = String(name || "").trim();
    if (!s || /^unknown\b/i.test(s)) return null; // "Unknown: red stem by the trunk" is a placeholder, not a name
    const tk = tokens(s), r = search(s, 3); if (!r.length || r[0].score < 70) return null;
    if (r[0].score < 100) {
      // two plants in one row ("Java Fern And Anubias") or not a live plant ("Fake Java Fern")
      if (/[&+]|\band\b|\bwith\b|\//i.test(s) || tk.some((w) => NOTLIVE.has(w))) return null;
      // one word that is only part of a name ("Gold", "Coral", "Floating Plant"): too little to say
      if (r[0].score < 90 && tk.filter((w) => !GENERIC.has(w)).length < 2) return null;
    }
    if (r[1] && r[1].score > r[0].score - 6) return null;
    return { id: r[0].id, n: r[0].n, score: r[0].score, via: r[0].via };
  };
  const byId = (id) => BY.get(String(id || "")) || null;
  const isR = (r) => Array.isArray(r) && r.length === 2 && r[0] !== null && r[1] !== null && isFinite(r[0]) && isFinite(r[1]);
  const LIGHT = { low: 1, medium: 2, high: 3 };
  const DAY = 86400000;
  const dnum = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
  // Calm Plant Tips for one tank. tank: {co2: true | false | null (null: not known, no CO2 tip), light: "low" |
  // "medium" | "high" | "" (the tank's light for plants, "" not set: no light tip), targets: {t: [lo, hi]} (°F),
  // today: "YYYY-MM-DD"}; rows: [{id, name, plant (a guide id), cells, tags, added, gone}] (rows without a guide id,
  // and removed ones, are left out). Each tip: {key, kind, plants: [entry], rows: [row], ...facts}; the card words it.
  // kinds: co2 (plants that need injected CO2, none listed), carpet (a carpet plant that needs more light or CO2 than
  // the tank has), light (plants that need more light than the tank's), range (the tank's temperature target, by its
  // middle, outside the plant's range), melt (a crypt or other melter planted in the last 30 days: expect it),
  // rhiz (an epiphyte placed in the substrate with no wood or rock tag: keep its rhizome above).
  const tips = (tank, rows) => {
    const T = tank || {}, out = [];
    const live = (Array.isArray(rows) ? rows : []).filter((r) => r && !r.gone && r.plant && byId(r.plant));
    const per = new Map(); // guide id -> {p, rows}
    for (const r of live) { const p = byId(r.plant), o = per.get(p.id); if (o) o.rows.push(r); else per.set(p.id, { p, rows: [r] }); }
    const all = [...per.values()];
    const ids = (xs) => xs.map((o) => o.p.id).sort().join(",");
    const lt = LIGHT[T.light] || 0, noCo2 = T.co2 === false;
    const carpet = all.filter((o) => o.p.type === "carpet" && ((noCo2 && o.p.co2 === "needed") || (lt && (LIGHT[o.p.light] || 0) > lt)));
    for (const o of carpet) out.push({ key: `carpet:${o.p.id}`, kind: "carpet", plants: [o.p], rows: o.rows, p: o.p, needCo2: noCo2 && o.p.co2 === "needed", needLight: lt && (LIGHT[o.p.light] || 0) > lt ? o.p.light : "", light: T.light || "" });
    const inCarpet = new Set(carpet.map((o) => o.p.id));
    const co2 = noCo2 ? all.filter((o) => o.p.co2 === "needed" && !inCarpet.has(o.p.id)) : [];
    if (co2.length) out.push({ key: `co2:${ids(co2)}`, kind: "co2", plants: co2.map((o) => o.p), rows: co2.flatMap((o) => o.rows) });
    const light = lt ? all.filter((o) => (LIGHT[o.p.light] || 0) > lt && !inCarpet.has(o.p.id)) : [];
    if (light.length) out.push({ key: `light:${T.light}:${ids(light)}`, kind: "light", plants: light.map((o) => o.p), rows: light.flatMap((o) => o.rows), light: T.light });
    const r = T.targets && T.targets.t;
    if (isR(r)) {
      const mid = (+r[0] + +r[1]) / 2;
      for (const o of all) if (isR(o.p.t) && (mid < o.p.t[0] - 1 || mid > o.p.t[1] + 1)) out.push({ key: `range:t:${o.p.id}`, kind: "range", plants: [o.p], rows: o.rows, p: o.p, target: [+r[0], +r[1]], want: o.p.t.slice(), warm: mid > o.p.t[1] });
    }
    const today = dnum(T.today);
    if (today != null) {
      const fresh = all.map((o) => ({ ...o, rows: o.rows.filter((x) => { const a = dnum(x.added); return a != null && today - a >= 0 && today - a <= 30 * DAY; }) })).filter((o) => o.p.melt && o.rows.length);
      if (fresh.length) out.push({ key: `melt:${fresh.flatMap((o) => o.rows.map((x) => x.id)).sort().join(",")}`, kind: "melt", plants: fresh.map((o) => o.p), rows: fresh.flatMap((o) => o.rows) });
    }
    for (const o of all) {
      if (!o.p.rhiz) continue;
      const buried = o.rows.filter((x) => Array.isArray(x.cells) && x.cells.length && !(Array.isArray(x.tags) && x.tags.some((t) => t === "wood" || t === "rock" || t === "floating" || t === "emersed")));
      if (buried.length) out.push({ key: `rhiz:${buried.map((x) => x.id).sort().join(",")}`, kind: "rhiz", plants: [o.p], rows: buried, p: o.p });
    }
    return out;
  };
  // where a plant's care values came from: [{key, n, url}] from the one source table (window.PLANT_SRC in plant-data.js)
  const sources = (p) => { const T = root.PLANT_SRC || {}; return (p && Array.isArray(p.src) ? p.src : []).filter((k) => T[k]).map((k) => ({ key: k, n: T[k].n, url: T[k].url })); };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // "2026-12" → "Dec 2026" ("" when not checked)
  const checkedLabel = (p) => { const m = /^(\d{4})-(\d{2})$/.exec(String((p && p.checked) || "")); return m && +m[2] >= 1 && +m[2] <= 12 ? `${MON[+m[2] - 1]} ${m[1]}` : ""; };
  // compare(a, b) for the app's Species & Plant Guide (app/www/guide.js; tests 1290-1295): two plants side by side →
  // {a, b, rows: [{k, a, b, same, range, ov, none, ua, ub}]} (raw stored values; the card words them). Rows neither has
  // are left out; range rows (height, temperature, pH) carry their overlap `ov` [lo, hi], or none: true when they don't meet.
  const CMP_KEYS = ["type", "placement", "light", "co2", "growth", "difficulty", "height", "t", "ph"], CMP_RANGE = ["height", "t", "ph"];
  const compare = (a, b) => {
    const A = byId(a), B = byId(b); if (!A || !B) return null;
    const val = (p, k) => { const v = p[k]; if (CMP_RANGE.includes(k)) return isR(v) ? v.slice() : null; if (Array.isArray(v)) return v.length ? v.slice() : null; return v == null || v === "" ? null : v; };
    const rows = CMP_KEYS.map((k) => {
      const x = val(A, k), y = val(B, k); if (x == null && y == null) return null;
      const range = CMP_RANGE.includes(k), row = { k, a: x, b: y, same: JSON.stringify(x) === JSON.stringify(y), range, ov: null, none: false, ua: Array.isArray(A.unc) && A.unc.includes(k), ub: Array.isArray(B.unc) && B.unc.includes(k) };
      if (range && x && y) { const lo = Math.max(x[0], y[0]), hi = Math.min(x[1], y[1]); if (lo <= hi) row.ov = [lo, hi]; else row.none = true; }
      return row;
    }).filter(Boolean);
    return { a: A, b: B, rows };
  };
  root.PlantData = { _v: 1, load, get list() { return LIST; }, byId, search, match, tips, compare, norm, tokens, sources, checkedLabel, LIGHT };
  load(root.PLANT_DATA);
})();
