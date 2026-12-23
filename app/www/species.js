// Species guide rules (pure; no DOM, no saving): search the built-in species list (app/www/species-data.js, which sets
// window.SPECIES_DATA), match what someone typed for a livestock row to a species, the overlap of several species' water
// ranges (suggested targets) and calm warnings for a tank. The Fish Room card (dashboard and the Siphon app) and onboarding
// use it through window.SpeciesData (and the card's speciesSearch / suggestTargets). Tests: test/test330.js-test349.js.
// Units are the stored ones: °F, inches, US gallons, dGH, dKH. The card converts temperature for display.
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  if (root.SpeciesData && root.SpeciesData._v) return; // loaded twice (bundle + app): keep the first
  const RANGE_KEYS = ["t", "ph", "gh", "kh", "sg"];
  // words that say what kind of animal or how many, not which species ("Betta Fish", "Cherry Shrimp Colony")
  const GENERIC = new Set(["fish", "shrimp", "snail", "crab", "crayfish", "frog", "male", "female", "juvenile", "juvie", "baby", "babies", "adult", "pair", "trio", "group", "colony", "breeding", "breeder", "young", "tank", "bred", "small", "medium", "large", "big", "sexed", "unsexed", "the", "a", "an", "of", "and", "my", "school", "fry", "grade", "quality", "high", "aquarium", "freshwater", "saltwater", "marine", "tropical", "common", "m", "f", "cat"]);
  // a typed animal word must fit the species' group ("Blue Shrimp" is not the Blue Crayfish)
  const ANIMAL = { fish: ["Fish"], shrimp: ["Shrimp"], snail: ["Snail"], crab: ["Crab"], crayfish: ["Crayfish"], frog: ["Amphibian"] };
  // words that name a marine angelfish ("Koran Angel", "Flame Angel"): never the freshwater angelfish (Pterophyllum)
  const MARINE_ANGEL = ["koran", "emperor", "queen", "french", "lemonpeel", "lemon", "bicolor", "potter", "flame", "coral", "beauty", "majestic", "blueface", "yellowface", "rock", "cherub", "pygmy", "regal", "semicircle", "annularis", "lamarck", "swallowtail", "bellus", "watanabei", "multibar", "multicolor", "griffis", "eibli", "flagfin", "herald", "keyhole", "resplendent", "rusty", "midnight", "personifer", "clarion", "passer", "centropyge", "pomacanthus", "holacanthus", "genicanthus", "marine", "saltwater", "reef", "dwarf"];
  const NOT = { angelfish: MARINE_ANGEL, "altum-angelfish": MARINE_ANGEL };
  const strip = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // one word made singular, the same way for the list and for what was typed (so "corydoras" and "cory doras" still meet)
  const sing = (w) => {
    if (w.length <= 3) return w;
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
    if (/(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
    if (/[^su]s$/.test(w) && !/(is|us|ss)$/.test(w)) return w.slice(0, -1);
    return w;
  };
  const tokens = (s) => strip(s).toLowerCase().replace(/&/g, " and ").replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w && !/^\d+$/.test(w)).map(sing);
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
  // two words the same, or one typo apart in a longer word: 0 exact, 1 near, -1 no
  const tokEq = (a, b) => (a === b ? 0 : Math.min(a.length, b.length) >= 5 && dist(a, b, 2) <= (Math.min(a.length, b.length) >= 10 ? 2 : 1) ? 1 : -1);

  let LIST = [], BY = new Map(), IDX = [], KIND = new Set(), VOCAB = [], CACHE = new Map();
  const load = (data) => {
    LIST = (Array.isArray(data) ? data : []).filter((s) => s && typeof s === "object" && s.id && s.n);
    BY = new Map(LIST.map((s) => [s.id, s]));
    IDX = []; KIND = new Set(); CACHE = new Map(); const lastN = new Map(), voc = new Set();
    for (const s of LIST) {
      const names = [[s.n, "n"], ...(Array.isArray(s.syn) ? s.syn : []).map((x) => [x, "syn"]), ...(s.sci ? [[s.sci, "sci"]] : [])];
      const own = new Set();
      for (const [label, kind] of names) {
        const tk = tokens(label); if (!tk.length) continue;
        tk.forEach((w) => { own.add(w); voc.add(w); });
        const core = tk.filter((w) => !GENERIC.has(w));
        IDX.push({ s, label, kind, str: tk.join(" "), core: core.length ? core : tk, dropped: core.length > 0 && tk.some((w) => ANIMAL[w]) });
      }
      s._own = own;
      // the last word of a main name says the kind of animal (Tetra, Barb, Gourami...): a typed kind word the species
      // doesn't have rules it out ("Yellow Gourami" is not the shrimp whose morph is called Yellow)
      const last = tokens(s.n).filter((w) => !GENERIC.has(w)).pop(); if (last && last.length > 2) lastN.set(last, (lastN.get(last) || 0) + 1);
    }
    for (const [w, c] of lastN) if (c >= 2) KIND.add(w); // (a word ending two or more names: "Crystal Red Shrimp" alone doesn't make "red" a kind)
    ["cory", "pleco", "cichlid", "tetra", "barb", "danio", "rasbora", "gourami", "loach", "goby", "betta", "guppy", "molly", "platy", "swordtail", "puffer", "angelfish", "angel", "discus", "oscar", "catfish", "eel", "tang", "wrasse", "clownfish", "clown", "damsel", "blenny", "snail", "shrimp", "crab", "crayfish", "frog", "axolotl", "killifish", "rainbowfish", "rainbow", "minnow", "goldfish", "koi", "shark", "knifefish", "knife", "hatchetfish", "pencilfish", "otocinclus", "oto", "urchin", "star", "anemone", "chromis", "cardinal", "gramma", "dottyback", "hawkfish", "lionfish", "trigger", "foxface", "bass", "arowana", "gar", "stingray", "tilapia", "perch", "pike", "trout", "sunfish", "bluegill", "tetra"].forEach((w) => KIND.add(w));
    VOCAB = [...voc];
    KIND.delete("fish"); KIND.delete("shrimp"); KIND.delete("snail"); KIND.delete("crab"); KIND.delete("crayfish"); KIND.delete("frog");
  };
  // how well a typed name fits one of a species' names: 0-100
  // near: typed word -> the list's words one typo from it (worked out once per search)
  const score1 = (qTok, qStr, e, near) => {
    if (NOT[e.s.id] && qTok.some((w) => NOT[e.s.id].includes(w))) return 0;
    const tq = (a, b) => (a === b ? 0 : near.has(a) && near.get(a).has(b) ? 1 : -1);
    if (qStr === e.str) return 100;
    const qc0 = qTok.filter((w) => !GENERIC.has(w)), qc = qc0.length ? qc0 : qTok;
    const nt = e.core;
    // a kind word typed that this species has nowhere in its names
    const alien = qc.some((w) => KIND.has(w) && !e.s._own.has(w) && ![...(near.get(w) || [])].some((o) => e.s._own.has(o)));
    let best = qc.join(" ") === e.core.join(" ") ? 98 : 0;
    // whole-string typo ("Neon Tetre", "Corydras")
    const cs = qc.join(" "), es = nt.join(" "), d = dist(cs, es, 3);
    if (d <= allow(Math.min(cs.length, es.length))) best = Math.max(best, 92 - 8 * d);
    // the species' name is all inside what was typed ("Halfmoon Betta Male", "Blue Dream Shrimp")
    const used = new Set(); let fz = 0, hit = 0;
    for (const w of nt) {
      let k = -1, f = 0;
      for (let i = 0; i < qc.length; i++) { if (used.has(i)) continue; const r = tq(qc[i], w); if (r >= 0) { k = i; f = r; if (r === 0) break; } }
      if (k >= 0) { used.add(k); hit++; fz += f; }
    }
    if (hit === nt.length) {
      const extra = qc.length - hit;
      best = Math.max(best, 95 - 6 * extra - 3 * fz + 2 * hit - (nt.length === 1 && extra ? 8 : 0));
    } else if (hit === qc.length && hit > 0) {
      // what was typed is all inside the species' name ("Bristlenose" → Bristlenose Pleco)
      best = Math.max(best, 60 + Math.round(25 * hit / nt.length) - 3 * fz);
    }
    // a name whose animal word was dropped ("Blue Crayfish" → blue) met by a query without that word: no stronger than a
    // partial match, so "Blue" or "Tiger" alone suggests nothing
    if (e.dropped && !qTok.some((w) => ANIMAL[w])) best = Math.min(best, e.core.length === 1 ? 72 : 78);
    if (alien) best -= 30;
    if (qTok.some((w) => ANIMAL[w] && !ANIMAL[w].includes(e.s.g) && !(w === "fish" && e.s.g === "Amphibian"))) best -= 30;
    return Math.max(0, Math.min(100, best));
  };
  // every species that fits what was typed, best first: [{id, n, sci, g, w, score, via}] (via: the name that matched)
  // opts.w: the tank's water ("fresh" | "brackish" | "salt") when known: species of other water rank lower
  const search = (q, limit = 20, opts) => {
    const pw = opts && ["fresh", "brackish", "salt"].includes(opts.w) ? opts.w : "";
    const qTok = tokens(q); if (!qTok.length) return [];
    const qStr = qTok.join(" "), best = new Map(), ck = `${qStr}|${limit}|${pw}`;
    if (CACHE.has(ck)) return CACHE.get(ck).map((x) => ({ ...x }));
    const near = new Map();
    for (const w of new Set(qTok)) if (w.length >= 5) { const set = new Set(); for (const v of VOCAB) if (v !== w && tokEq(w, v) === 1) set.add(v); near.set(w, set); }
    for (const e of IDX) {
      const ew = e.s.w || "fresh", far = pw && ew !== pw ? (pw === "salt" || ew === "salt" ? 30 : 4) : 0;
      const sc = score1(qTok, qStr, e, near) - far; if (sc < 55) continue;
      const b = best.get(e.s.id);
      if (!b || sc > b.score || (sc === b.score && e.kind === "n")) best.set(e.s.id, { score: sc, via: e.label, kind: e.kind });
    }
    const out = [...best.entries()].map(([id, b]) => { const s = BY.get(id); return { id, n: s.n, sci: s.sci || "", g: s.g || "", w: s.w || "fresh", score: b.score, via: b.via }; })
      .sort((a, b) => b.score - a.score || a.n.localeCompare(b.n)).slice(0, Math.max(1, limit));
    if (CACHE.size > 500) CACHE.clear();
    CACHE.set(ck, out);
    return out.map((x) => ({ ...x }));
  };
  // the one species a livestock name most likely is, or null when nothing fits well or two different species fit alike
  const match = (name, opts) => {
    const r = search(name, 3, opts); if (!r.length || r[0].score < 70) return null;
    if (r[1] && r[1].score > r[0].score - 6) return null;
    return { id: r[0].id, n: r[0].n, score: r[0].score, via: r[0].via };
  };
  const byId = (id) => BY.get(String(id || "")) || null;
  // "Neon Tetra" → "Neon Tetras", "Molly" → "Mollies", "Discus" stays (a species can carry its own `pl`)
  const plural = (s) => {
    const sp = typeof s === "string" ? { n: s } : s || {}; if (sp.pl) return sp.pl;
    const n = String(sp.n || "");
    if (/(fish|shrimp|s|axolotl kit)$/i.test(n) || /\b(Otocinclus|Corydoras|Tropheus|Apistogramma)$/i.test(n)) return n;
    if (/[^aeiou]y$/i.test(n)) return n.slice(0, -1) + "ies";
    if (/(ch|sh|x|z)$/i.test(n)) return n + "es";
    return n + "s";
  };
  const isR = (r) => Array.isArray(r) && r.length === 2 && isFinite(r[0]) && isFinite(r[1]) && r[0] !== null && r[1] !== null;
  const ROUND = { t: 0, ph: 1, gh: 0, kh: 0, sg: 3 };
  const rnd = (k, v) => { const f = Math.pow(10, ROUND[k]); return Math.round(v * f) / f; };
  // The water every one of these species is happy in: the overlap of their ranges, per value.
  // Returns {ranges: {t: [lo, hi], ...}, conflicts: [{k, high: {id, n, r}, low: {id, n, r}}], waters: [...], mixed, species}
  // A conflict names the species wanting the warmest (highest low) and the one wanting the coolest (lowest high).
  const overlap = (ids) => {
    const sp = [...new Set((Array.isArray(ids) ? ids : []).map(String))].map(byId).filter(Boolean);
    const out = { ranges: {}, conflicts: [], waters: [...new Set(sp.map((s) => s.w || "fresh"))], mixed: false, species: sp.map((s) => s.id) };
    out.mixed = out.waters.includes("salt") && out.waters.includes("fresh");
    for (const k of RANGE_KEYS) {
      const have = sp.filter((s) => isR(s[k])); if (!have.length) continue;
      const hiLow = have.reduce((a, s) => (s[k][0] > a[k][0] ? s : a)), loHigh = have.reduce((a, s) => (s[k][1] < a[k][1] ? s : a));
      if (hiLow[k][0] > loHigh[k][1]) out.conflicts.push({ k, high: { id: hiLow.id, n: hiLow.n, r: hiLow[k].slice() }, low: { id: loHigh.id, n: loHigh.n, r: loHigh[k].slice() } });
      else out.ranges[k] = [rnd(k, hiLow[k][0]), rnd(k, loHigh[k][1])];
    }
    return out;
  };
  // Calm warnings for one tank. tank: {gal (US gallons or null), targets: {t|ph|gh|kh: [lo, hi]}}; rows: [{name, count, sp}]
  // (sp: a species id; rows without one are left out). Each warning: {key, kind, ids, ...facts}; the card words it.
  // kinds: water (fresh with salt), size (tank smaller than the species' minimum), school (fewer than its group minimum),
  // aggr (an aggressive species with peaceful fish), nip (fin-nippers with long fins), pred (eats small fish or shrimp it
  // shares with), range (the tank's target, by its middle, outside the species' range).
  const warnings = (tank, rows) => {
    const out = [], T = tank || {};
    const live = (Array.isArray(rows) ? rows : []).filter((r) => r && r.sp && byId(r.sp) && !(r.count === 0 || r.count === "0"));
    const per = new Map(); // species id -> {s, count (null when any row isn't counted)}
    for (const r of live) {
      const s = byId(r.sp), c = r.count == null || r.count === "" || !isFinite(+r.count) ? null : +r.count;
      const p = per.get(s.id); if (!p) per.set(s.id, { s, count: c, names: [r.name] }); else { p.count = p.count == null || c == null ? null : p.count + c; p.names.push(r.name); }
    }
    const all = [...per.values()].map((p) => p.s);
    const salt = all.filter((s) => s.w === "salt"), fresh = all.filter((s) => (s.w || "fresh") === "fresh");
    if (salt.length && fresh.length) out.push({ key: `water:${salt.map((s) => s.id).sort().join(",")}|${fresh.map((s) => s.id).sort().join(",")}`, kind: "water", ids: [salt[0].id, fresh[0].id], salt: salt[0], fresh: fresh[0] });
    const gal = T.gal != null && isFinite(T.gal) && +T.gal > 0 ? +T.gal : null;
    for (const p of per.values()) {
      const s = p.s;
      if (gal != null && +s.tank > 0 && gal < +s.tank - 0.5) out.push({ key: `size:${s.id}`, kind: "size", ids: [s.id], s, need: +s.tank, gal });
      if (+s.school > 1 && p.count != null && p.count > 0 && p.count < +s.school) out.push({ key: `school:${s.id}`, kind: "school", ids: [s.id], s, need: +s.school, have: p.count });
    }
    const fishy = (s) => s.g === "Fish" || s.g === "Amphibian";
    for (const a of all.filter((s) => s.temp === "aggressive")) {
      const v = all.filter((s) => s !== a && fishy(s) && s.temp === "peaceful");
      if (v.length) out.push({ key: `aggr:${a.id}|${v.map((s) => s.id).sort().join(",")}`, kind: "aggr", ids: [a.id, ...v.map((s) => s.id)], s: a, victims: v });
    }
    for (const a of all.filter((s) => s.nip)) {
      const v = all.filter((s) => s !== a && s.lf);
      if (v.length) out.push({ key: `nip:${a.id}|${v.map((s) => s.id).sort().join(",")}`, kind: "nip", ids: [a.id, ...v.map((s) => s.id)], s: a, victims: v });
    }
    for (const a of all.filter((s) => s.pred)) {
      // (bigger than its prey; any predator goes after dwarf shrimp and their young, even a pea puffer)
      const v = all.filter((s) => s !== a && s.tiny && (s.g === "Shrimp" || !(+s.sz > 0) || !(+a.sz > 0) || +a.sz >= 2 * +s.sz));
      if (v.length) out.push({ key: `pred:${a.id}|${v.map((s) => s.id).sort().join(",")}`, kind: "pred", ids: [a.id, ...v.map((s) => s.id)], s: a, victims: v });
    }
    const tg = T.targets || {};
    for (const k of ["t", "ph", "gh", "kh", "sg"]) {
      const r = tg[k]; if (!isR(r)) continue;
      const mid = (+r[0] + +r[1]) / 2;
      const tol = { t: 1, ph: 0.2, gh: 1, kh: 1, sg: 0.001 }[k]; // (just past an edge is no reason for a tip)
      for (const s of all) if (isR(s[k]) && (mid < s[k][0] - tol || mid > s[k][1] + tol)) out.push({ key: `range:${k}:${s.id}`, kind: "range", ids: [s.id], s, k, target: [+r[0], +r[1]], want: s[k].slice() });
    }
    return out;
  };
  root.SpeciesData = { _v: 1, load, get list() { return LIST; }, byId, search, match, overlap, warnings, plural, norm, tokens, dist, RANGE_KEYS };
  load(root.SPECIES_DATA);
})();
