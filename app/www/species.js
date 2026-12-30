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
  const GENERIC = new Set(["fish", "shrimp", "snail", "crab", "crayfish", "frog", "male", "female", "juvenile", "juvie", "baby", "babies", "adult", "pair", "trio", "group", "colony", "breeding", "breeder", "young", "tank", "bred", "small", "medium", "large", "big", "sexed", "unsexed", "the", "a", "an", "of", "and", "my", "school", "fry", "grade", "quality", "high", "aquarium", "freshwater", "saltwater", "tropical", "common", "m", "f", "cat"]);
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
  // an L-number however it is typed ("L-046", "L 46", "l46") is the guide's "L046"
  const tokens = (s) => strip(s).toLowerCase().replace(/\bl[\s-]*0*(\d{1,3})\b/g, (m, n) => ` l${n.padStart(3, "0")} `).replace(/&/g, " and ").replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w && !/^\d+$/.test(w)).map(sing);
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
  // which letters a text has, as bits: one typo changes two of them at most, so texts whose letters differ more can't be
  // that close (a quick skip before the slow dist; it never changes a result)
  const mask = (s) => { let m = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i) - 97; if (c >= 0 && c < 26) m |= 1 << c; } return m; };
  const bits = (x) => { let n = 0; for (; x; x &= x - 1) n++; return n; };
  // two words the same, or one typo apart in a longer word: 0 exact, 1 near, -1 no
  const tokEq = (a, b) => (a === b ? 0 : Math.min(a.length, b.length) >= 5 && dist(a, b, 2) <= (Math.min(a.length, b.length) >= 10 ? 2 : 1) ? 1 : -1);

  let LIST = [], BY = new Map(), IDX = [], KIND = new Set(), VOCAB = [], VSET = new Set(), CACHE = new Map();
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
        const cr = core.length ? core : tk, cs = cr.join(" ");
        IDX.push({ s, label, kind, str: tk.join(" "), core: cr, cs, mask: mask(cs), dropped: core.length > 0 && tk.some((w) => ANIMAL[w]) });
      }
      s._own = own;
      // the last word of a main name says the kind of animal (Tetra, Barb, Gourami...): a typed kind word the species
      // doesn't have rules it out ("Yellow Gourami" is not the shrimp whose morph is called Yellow)
      const last = tokens(s.n).filter((w) => !GENERIC.has(w)).pop(); if (last && last.length > 2) lastN.set(last, (lastN.get(last) || 0) + 1);
    }
    for (const [w, c] of lastN) if (c >= 2) KIND.add(w); // (a word ending two or more names: "Crystal Red Shrimp" alone doesn't make "red" a kind)
    ["cory", "pleco", "cichlid", "tetra", "barb", "danio", "rasbora", "gourami", "loach", "goby", "betta", "guppy", "molly", "platy", "swordtail", "puffer", "angelfish", "angel", "discus", "oscar", "catfish", "eel", "tang", "wrasse", "clownfish", "clown", "damsel", "blenny", "snail", "shrimp", "crab", "crayfish", "frog", "axolotl", "killifish", "rainbowfish", "rainbow", "minnow", "goldfish", "koi", "shark", "knifefish", "knife", "hatchetfish", "pencilfish", "otocinclus", "oto", "urchin", "star", "anemone", "chromis", "cardinal", "gramma", "dottyback", "hawkfish", "lionfish", "trigger", "foxface", "bass", "arowana", "gar", "stingray", "tilapia", "perch", "pike", "trout", "sunfish", "bluegill", "tetra"].forEach((w) => KIND.add(w));
    VOCAB = [...voc].map((w) => ({ w, m: mask(w) })); VSET = voc;
    KIND.delete("fish"); KIND.delete("shrimp"); KIND.delete("snail"); KIND.delete("crab"); KIND.delete("crayfish"); KIND.delete("frog");
  };
  // how well a typed name fits one of a species' names: 0-100
  // near: typed word -> the list's words one typo from it (worked out once per search)
  const score1 = (qTok, qStr, e, near, q) => {
    if (NOT[e.s.id] && qTok.some((w) => NOT[e.s.id].includes(w))) return 0;
    // (a typo stands in for a word only when what was typed isn't itself a kind of animal in the guide: "Danio" is never
    // read as "Dadio", so "Quixotic Danio" or "Purple Danio" is no Dadio; "Tetre" still finds Tetra)
    const tq = (a, b) => (a === b ? 0 : near.has(a) && near.get(a).has(b) && !(KIND.has(a) && VSET.has(a)) ? 1 : -1);
    if (qStr === e.str) return 100;
    const qc = q.qc, nt = e.core;
    // a kind word typed that this species has nowhere in its names
    const alien = qc.some((w) => KIND.has(w) && !e.s._own.has(w) && (VSET.has(w) || ![...(near.get(w) || [])].some((o) => e.s._own.has(o))));
    const cs = q.cs, es = e.cs;
    let best = cs === es ? 98 : 0;
    // whole-string typo ("Neon Tetre", "Corydras")
    const al = allow(Math.min(cs.length, es.length));
    if (Math.abs(cs.length - es.length) <= al && bits(q.mask ^ e.mask) <= 2 * al) { const d = dist(cs, es, al); if (d <= al) best = Math.max(best, 92 - 8 * d); }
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
      // a one-word name ("Bichir") met with a word no species in the guide has ("Endlicher's Bichir"): most likely another
      // species the guide doesn't know, so it's only offered, never the match (under 70)
      if (nt.length === 1 && extra && qc.some((w, i) => !used.has(i) && !VSET.has(w) && !(near.get(w) || new Set()).size)) best = Math.min(best, 69);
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
  // a tie in score goes to the species more people keep: more trade names, easier care (typing "Pleco" offers the
  // Bristlenose before 60 niche L-number plecos that match it as well); a species of the keeper's own (Your Own Species)
  // wins a tie with a built-in, since they added it to be found: "Peckoltia compta" finds theirs first (test4700)
  const known = (id) => { const s = BY.get(id) || {}; return (s.own ? 100 : 0) + Math.min(10, Array.isArray(s.syn) ? s.syn.length : 0) + (s.care === "Easy" ? 3 : s.care === "Moderate" ? 1 : 0); };
  const search = (q, limit = 20, opts) => {
    const pw = opts && ["fresh", "brackish", "salt"].includes(opts.w) ? opts.w : "";
    const qTok = tokens(q); if (!qTok.length) return [];
    const qStr = qTok.join(" "), best = new Map(), ck = `${qStr}|${limit}|${pw}`;
    if (CACHE.has(ck)) return CACHE.get(ck).map((x) => ({ ...x }));
    const near = new Map();
    for (const w of new Set(qTok)) if (w.length >= 5) { const set = new Set(), wm = mask(w); for (const v of VOCAB) if (v.w !== w && bits(wm ^ v.m) <= 4 && tokEq(w, v.w) === 1) set.add(v.w); near.set(w, set); }
    const qc0 = qTok.filter((w) => !GENERIC.has(w)), qc = qc0.length ? qc0 : qTok, qcs = qc.join(" "), qi = { qc, cs: qcs, mask: mask(qcs) };
    // a group word alone ("snail", "Shrimps", "crab"): every species of that group with the word in one of its names, the
    // most kept first (s-betta: "snail" found nothing while "mystery" found Mystery Snail; s-parent: "shrimp"; test5937).
    // Not "fish": that would be every fish.
    const grp = qc0.length ? null : qTok.find((w) => ANIMAL[w] && w !== "fish");
    for (const e of IDX) {
      const ew = e.s.w || "fresh", far = pw && ew !== pw ? (pw === "salt" || ew === "salt" ? 30 : 4) : 0;
      const g0 = grp && ANIMAL[grp].includes(e.s.g) && e.s._own.has(grp) && tokens(e.label).includes(grp) ? (e.kind === "n" ? 72 : 70) : 0;
      const sc = Math.max(score1(qTok, qStr, e, near, qi), g0) - far; if (sc < 55) continue;
      const b = best.get(e.s.id);
      if (!b || sc > b.score || (sc === b.score && e.kind === "n")) best.set(e.s.id, { score: sc, via: e.label, kind: e.kind });
    }
    const out = [...best.entries()].map(([id, b]) => { const s = BY.get(id); return { id, n: s.n, sci: s.sci || "", g: s.g || "", w: s.w || "fresh", score: b.score, via: b.via }; })
      .sort((a, b) => b.score - a.score || known(b.id) - known(a.id) || a.n.localeCompare(b.n)).slice(0, Math.max(1, limit));
    if (CACHE.size > 500) CACHE.clear();
    CACHE.set(ck, out);
    return out.map((x) => ({ ...x }));
  };
  // the one species a livestock name most likely is, or null when nothing fits well or two different species fit alike
  // (a species' own full name or synonym, typed exactly, wins over one that only comes close: "Flagfish")
  const match1 = (name, opts) => {
    const r = search(name, 3, opts); if (!r.length || r[0].score < 70) return null;
    if (r[1] && r[1].score > r[0].score - 6 && !(r[0].score >= 98 && r[1].score < 98)) return null;
    return { id: r[0].id, n: r[0].n, score: r[0].score, via: r[0].via };
  };
  // A name with a nickname in parentheses ("Endlicher's Bichir (Linguine)") is matched without it; when that fits nothing,
  // with it ("Tetra (Neon)"), then by the part in parentheses alone ("Linguine (Endlicher's Bichir)").
  const PAREN = /\([^()]*(?:\)|$)|\[[^\[\]]*(?:\]|$)/g;
  const match = (name, opts) => {
    const full = String(name == null ? "" : name), inner = full.match(PAREN);
    if (!inner) return match1(full, opts);
    const outer = full.replace(PAREN, " ");
    return (tokens(outer).length ? match1(outer, opts) : null) || match1(full, opts) || match1(inner.join(" "), opts);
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
  // shares with), solo (kept with its own kind only, with other fish), clash (kinds that fight: rivals / grp), range (the tank's target, by its middle, outside the species' range).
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
    // solo: kept with its own kind only (axolotl, Exodon, most puffers, big crayfish, newts): every other fish, amphibian,
    // crayfish or crab with it is a conflict
    const solid = (s) => fishy(s) || s.g === "Crayfish" || s.g === "Crab";
    for (const a of all.filter((s) => s.solo)) {
      const v = all.filter((s) => s !== a && solid(s));
      if (v.length) out.push({ key: `solo:${a.id}|${v.map((s) => s.id).sort().join(",")}`, kind: "solo", ids: [a.id, ...v.map((s) => s.id)], s: a, victims: v });
    }
    // clash: kinds that fight one another (rivals names the groups: a male betta with gouramis, two Labeo sharks); said once
    // per pair (by the one first in id order when both list the other)
    for (const a of all.filter((s) => Array.isArray(s.rivals))) {
      const v = all.filter((s) => s !== a && s.grp && a.rivals.includes(s.grp) && !(Array.isArray(s.rivals) && a.grp && s.rivals.includes(a.grp) && s.id < a.id));
      if (v.length) out.push({ key: `clash:${a.id}|${v.map((s) => s.id).sort().join(",")}`, kind: "clash", ids: [a.id, ...v.map((s) => s.id)], s: a, victims: v });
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
  // ---------- Check Before You Buy: "Will it fit in this tank?" (tests 470-479) ----------
  // fit(tank, rows, add): what one species, about to be bought, would meet in one tank. Nothing is saved.
  // tank: {gal, targets: {t|ph|gh|kh|sg: [lo, hi]}, w: the tank's water ("fresh" | "brackish" | "salt" | "" unknown)}
  // rows: the tank's livestock now [{name, count, sp}] (rows at 0 are left out; rows without a known sp are "unlinked")
  // add: {sp: species id, count: how many (null = not decided)}
  // Returns null for an unknown species, else {s, count, have, total, items, win, verdict, n: {good, know, bad}, mates, score}:
  // items [{lv: "good" | "know" | "bad", kind, ...facts}] (the card words them; mates: [{name, s, count}] the tankmates
  // involved, about: the guide is less sure of a value it rests on, so the card says "About"), win: per range key
  // {r: the shared window [lo, hi] or null, own, about, none: [{name, s, r}] tankmates with no overlap, target, outside, mates}.
  // Reuses warnings() for size / aggression / fin nipping / predators, in both directions ("it" = the new fish does it to
  // them, "them" = they do it to the new fish).
  const FIT_TOL = { t: 1, ph: 0.2, gh: 1, kh: 1, sg: 0.001 };
  const FIT_W = { fresh: "fresh", brackish: "brackish", salt: "salt" };
  const TEMPER = { peaceful: 0, "semi-aggressive": 1, aggressive: 2 };
  // crowd(gal, s, cnt, ownCount, mates) → null (not a fish, no size or count) or {need, gal, total, others, about, ratio,
  // before, already}: need = the largest guide tank among them + CROWD_K × length² (in) for every fish but the one (or the
  // group of a schooling kind) that tank is for, rounded up to 5 gal; ratio = need / the tank, with the new fish (before: without them). More than
  // CROWD_KNOW × the tank is worth knowing, more than CROWD_BAD a conflict, unless the tank was that full already and
  // these fish add little (already: true, worth knowing). Tuned so a 55 gal with 2 Angelfish, 15 Rummy-Nose, 6
  // Corydoras and a Bristlenose is fine, a pair of Oscars in 75 gal is worth knowing, and 7 Oscars in 75 gal or 30 Neons
  // in 10 gal is too many.
  const CROWD_K = 0.12, CROWD_KNOW = 1.15, CROWD_BAD = 1.5, CROWD_ADD = 0.15, finned = (x) => x.g === "Fish" || x.g === "Amphibian";
  const crowdNeed = (groups) => {
    if (!groups.length) return 0;
    const big = groups.reduce((a, g) => (+g.s.tank > +a.s.tank ? g : a), groups[0]);
    const inBase = Math.min(big.n, Math.max(1, +big.s.school || 0)); // (the guide's tank is for one, or for a group of a schooling kind)
    return (+big.s.tank || 0) + groups.reduce((a, g) => a + g.n * CROWD_K * g.s.sz * g.s.sz, 0) - inBase * CROWD_K * big.s.sz * big.s.sz;
  };
  const crowd = (gal, s, cnt, ownCount, mates) => {
    if (gal == null || cnt == null || !finned(s) || !(+s.sz > 0)) return null;
    const rest = [];
    for (const m of mates) if (finned(m.s) && +m.s.sz > 0) { const c = m.count == null || m.count === "" || !isFinite(+m.count) ? null : +m.count; if (c === 0) continue; rest.push({ s: m.s, n: c == null ? 1 : c, about: c == null }); }
    const own = ownCount || 0, raw = crowdNeed([{ s, n: own + cnt }, ...rest]), was = crowdNeed(own ? [{ s, n: own }, ...rest] : rest);
    const ratio = raw / gal, before = was / gal;
    return { need: Math.ceil(raw / 5) * 5, gal, total: own + cnt, others: rest.reduce((a, g) => a + g.n, 0), about: ownCount == null || rest.some((g) => g.about), ratio, before, already: before > CROWD_KNOW && ratio - before < CROWD_ADD };
  };
  // crowdAll(gal, rows [{sp, count}]) (Stocking Planner, test1372): the same crowding sum for a whole list at once →
  // null (no size or no fish that count) or {need, gal, ratio, about, fish, lv: "good" | "know" | "bad"}; an uncounted
  // row counts as one and makes it About. Shrimp and snails don't count, as in fit().
  const crowdAll = (gal, rows) => {
    const g = gal != null && isFinite(gal) && +gal > 0 ? +gal : null; if (g == null) return null;
    const per = new Map();
    for (const r of Array.isArray(rows) ? rows : []) {
      const s = r && byId(r.sp); if (!s || !finned(s) || !(+s.sz > 0)) continue;
      const c = r.count == null || r.count === "" || !isFinite(+r.count) ? null : +r.count; if (c === 0) continue;
      const p = per.get(s.id) || { s, n: 0, about: false }; p.n += c == null ? 1 : c; p.about = p.about || c == null; per.set(s.id, p);
    }
    const groups = [...per.values()]; if (!groups.length) return null;
    const raw = crowdNeed(groups), ratio = raw / g;
    return { need: Math.ceil(raw / 5) * 5, gal: g, ratio, about: groups.some((x) => x.about), fish: groups.reduce((a, x) => a + x.n, 0), lv: ratio > CROWD_BAD ? "bad" : ratio > CROWD_KNOW ? "know" : "good" };
  };
  const fit = (tank, rows, add) => {
    const T = tank || {}, s = byId(add && add.sp); if (!s) return null;
    const cnt = add.count == null || add.count === "" || !isFinite(+add.count) || +add.count <= 0 ? null : Math.round(+add.count);
    const unc = new Set(Array.isArray(s.unc) ? s.unc : []), uncOf = (x, k) => Array.isArray(x.unc) && x.unc.includes(k);
    const live = (Array.isArray(rows) ? rows : []).filter((r) => r && String(r.name || "").trim() && !(r.count === 0 || r.count === "0"));
    const linked = live.filter((r) => r.sp && byId(r.sp)), unlinked = live.filter((r) => !(r.sp && byId(r.sp)));
    const own = linked.filter((r) => r.sp === s.id), mates = linked.filter((r) => r.sp !== s.id).map((r) => ({ name: String(r.name).trim(), s: byId(r.sp), count: r.count == null || r.count === "" ? null : r.count }));
    const ownCount = own.length && own.every((r) => r.count != null && r.count !== "" && isFinite(+r.count)) ? own.reduce((a, r) => a + +r.count, 0) : own.length ? null : 0;
    const total = cnt == null || ownCount == null ? null : ownCount + cnt;
    const items = [], push = (lv, kind, o) => items.push({ lv, kind, mates: [], ...o });
    const namesOf = (sps) => { const ids = new Set(sps.map((x) => x.id)); return mates.filter((m) => ids.has(m.s.id)); };
    const gal = T.gal != null && isFinite(T.gal) && +T.gal > 0 ? +T.gal : null;
    // the existing rules, on the tank with the new fish in it; only what involves the new species
    const after = linked.map((r) => ({ name: r.name, count: r.count, sp: r.sp })).concat([{ name: s.n, count: cnt, sp: s.id }]);
    const ws = warnings({ gal, targets: {} }, after).filter((w) => w.ids.includes(s.id));
    // water: the tank's own (its preset or salinity) first, then the tankmates'
    const tw = FIT_W[T.w] || "", sw = s.w || "fresh";
    const wMates = mates.filter((m) => (m.s.w || "fresh") !== sw);
    if (tw && tw !== sw) push(tw === "salt" || sw === "salt" ? "bad" : "know", "water", { tank: tw, want: sw });
    else if (wMates.length) push(wMates.some((m) => m.s.w === "salt") || sw === "salt" ? "bad" : "know", "water", { tank: "", want: sw, mates: wMates });
    else if (!tw && !mates.length && sw !== "fresh") push("know", "water", { tank: "", want: sw, unknown: true }); // (nothing tells this tank's water)
    else push("good", "water", { tank: tw, want: sw, n: mates.length });
    // space: the smallest tank the guide gives, and how big it grows
    const wsz = ws.find((w) => w.kind === "size");
    if (gal == null) push("know", "nosize", { need: +s.tank || null, about: unc.has("tank") });
    else if (wsz) push(gal < 0.8 * wsz.need ? "bad" : "know", "size", { need: wsz.need, gal, sz: +s.sz || null, about: unc.has("tank"), aboutSz: unc.has("sz") });
    else push("good", "size", { need: +s.tank || null, gal, sz: +s.sz || null, about: unc.has("tank"), aboutSz: unc.has("sz") });
    // crowding (test850): every fish together, not just one of them (when the tank is too small for even one, only if
    // a tank big enough for one would still be crowded). The biggest tank any of them needs, plus a share for
    // each other fish that grows with its adult length squared. Fish only (shrimp and snail colonies live dense).
    const cr = crowd(gal, s, cnt, ownCount, mates);
    if (cr && cr.ratio > CROWD_KNOW && (!wsz || cr.need > wsz.need * CROWD_BAD)) push(cr.ratio > CROWD_BAD && !cr.already ? "bad" : "know", "crowd", cr);
    // the group: how many, with the ones already here
    const sch = +s.school > 1 ? +s.school : 0;
    if (sch) {
      const o = { need: sch, have: ownCount, add: cnt, total, about: unc.has("school") };
      if (ownCount != null && ownCount >= sch) push("good", "school", { ...o, total: total == null ? ownCount : total });
      else if (total == null) push("know", "school", o);
      else if (total < sch) push("know", "school", { ...o, short: sch - total });
      else push("good", "school", o);
    } else if (ownCount) push(s.temp === "peaceful" ? "good" : "know", "have", { have: ownCount, note: s.temp === "peaceful" ? "" : s.note || "" }); // (one male per tank and the like)
    // tankmates, both directions
    let rough = false;
    for (const w of ws) {
      if (!["aggr", "nip", "pred"].includes(w.kind)) continue;
      const it = w.s.id === s.id, ms = it ? namesOf(w.victims) : namesOf([w.s]);
      if (!ms.length) continue;
      rough = true;
      const about = ["aggr", "solo", "clash"].includes(w.kind) ? false : unc.has(w.kind) || ms.some((m) => uncOf(m.s, w.kind));
      push("bad", w.kind, { dir: it ? "it" : "them", mates: ms, about });
    }
    const said = (kind, dir, m) => items.some((x) => x.kind === kind && x.dir === dir && x.mates.some((y) => y.s.id === m.s.id));
    const hit = (dir, m) => items.some((x) => x.lv === "bad" && x.dir === dir && x.mates.some((y) => y.s.id === m.s.id)); // any conflict with it already
    // kept with its own kind only, or kinds that fight: said only for tankmates no conflict above covers already
    for (const w of ws) {
      if (!["solo", "clash"].includes(w.kind)) continue;
      const it = w.s.id === s.id, dir = it ? "it" : "them", ms = (it ? namesOf(w.victims) : namesOf([w.s])).filter((m) => !hit(dir, m) && !hit(dir === "it" ? "them" : "it", m));
      if (!ms.length) continue;
      rough = true;
      push("bad", w.kind, { dir, mates: ms, about: false });
    }
    const fishy = (x) => x.g === "Fish" || x.g === "Amphibian";
    // a predator and a fish small enough to fit in its mouth (a third of its adult length or less), when not said already
    const mouth = (a, b) => a.pred && +a.sz > 0 && +b.sz > 0 && +b.sz * 3 <= +a.sz && fishy(b);
    const mIt = mates.filter((m) => mouth(s, m.s) && !said("pred", "it", m)), mThem = mates.filter((m) => mouth(m.s, s) && !said("pred", "them", m));
    if (mIt.length) { rough = true; push("bad", "mouth", { dir: "it", mates: mIt, about: unc.has("sz") || mIt.some((m) => uncOf(m.s, "sz")) }); }
    if (mThem.length) { rough = true; push("bad", "mouth", { dir: "them", mates: mThem, about: unc.has("sz") || mThem.some((m) => uncOf(m.s, "sz")) }); }
    // two aggressive kinds together
    if (s.temp === "aggressive" && fishy(s)) { const a = mates.filter((m) => m.s.temp === "aggressive" && fishy(m.s)); if (a.length) { rough = true; push("know", "rivals", { mates: a }); } }
    // a rougher fish with ones half its size or less (left out where a conflict with them is said already)
    const pushy = (a, b) => fishy(a) && fishy(b) && (TEMPER[a.temp] || 0) > (TEMPER[b.temp] || 0) && TEMPER[a.temp] >= 1 && +a.sz > 0 && +b.sz > 0 && +b.sz * 2 <= +a.sz;
    const sIt = mates.filter((m) => pushy(s, m.s) && !hit("it", m)), sThem = mates.filter((m) => pushy(m.s, s) && !hit("them", m));
    const tempOf = (ms) => (ms.every((m) => m.s.temp === ms[0].s.temp) ? ms[0].s.temp : "mixed");
    if (sIt.length) { rough = true; push("know", "pushy", { dir: "it", mates: sIt, temp: s.temp }); }
    if (sThem.length) { rough = true; push("know", "pushy", { dir: "them", mates: sThem, temp: tempOf(sThem) }); }
    if (!rough && mates.length) push("good", "mates", { mates });
    // water values: the window the new fish shares with every tankmate, and the tank's targets against it
    const win = {}, tg = T.targets || {};
    for (const k of RANGE_KEYS) {
      if (!isR(s[k])) continue;
      const have = mates.filter((m) => isR(m.s[k]));
      const none = have.filter((m) => m.s[k][1] < s[k][0] || m.s[k][0] > s[k][1]).map((m) => ({ name: m.name, s: m.s, count: m.count, r: m.s[k].slice() }));
      let lo = s[k][0], hi = s[k][1];
      for (const m of have) { lo = Math.max(lo, m.s[k][0]); hi = Math.min(hi, m.s[k][1]); }
      const r = !none.length && lo <= hi ? [rnd(k, lo), rnd(k, hi)] : null;
      const tr = isR(tg[k]) ? [+tg[k][0], +tg[k][1]] : null, ref = r || s[k];
      const outside = !!tr && !none.length && (tr[1] < ref[0] - FIT_TOL[k] || tr[0] > ref[1] + FIT_TOL[k]);
      const inside = !!tr && !none.length && tr[0] >= ref[0] - FIT_TOL[k] && tr[1] <= ref[1] + FIT_TOL[k]; // (the whole target, not just a part)
      const about = unc.has(k) || have.some((m) => uncOf(m.s, k));
      win[k] = { r, own: s[k].slice(), about, none, target: tr, outside, inside, mates: have.length };
      if (none.length) push("bad", "range", { k, want: s[k].slice(), mates: none, about });
      else if (!r) push("know", "nowin", { k, want: s[k].slice(), about });
      else if (outside) push("know", "target", { k, target: tr, win: r, about });
    }
    if (!items.some((x) => ["range", "nowin", "target"].includes(x.kind)) && Object.keys(win).length) push("good", "window", { keys: Object.keys(win).filter((k) => win[k].r), n: mates.length, targets: Object.keys(win).some((k) => win[k].target), inside: Object.keys(win).every((k) => !win[k].target || win[k].inside) });
    if (s.care === "Hard") push("know", "care", {});
    if (unlinked.length) push("know", "unlinked", { mates: unlinked.map((r) => ({ name: String(r.name).trim(), s: null, count: r.count })) });
    const n = { good: items.filter((x) => x.lv === "good").length, know: items.filter((x) => x.lv === "know").length, bad: items.filter((x) => x.lv === "bad").length };
    const verdict = n.bad ? "bad" : n.know ? "know" : "good";
    // for ranking tanks: conflicts weigh most, then what's worth knowing; space to spare breaks ties
    const room = gal != null && +s.tank > 0 ? Math.min(gal / +s.tank, 4) : 0;
    return { s, count: cnt, have: ownCount, total, items, win, verdict, n, mates: mates.length, score: n.bad * 100 + n.know * 10 - room };
  };
  // fitRank(tanks, add): every tank for one species, best fit first. tanks: [{key, name, gal, targets, w, rows}]
  // → [{key, name, res}] (tanks the check can't run on are left out)
  const fitRank = (tanks, add) => (Array.isArray(tanks) ? tanks : [])
    .map((t, i) => ({ key: t && t.key, name: String((t && t.name) || ""), i, res: t ? fit(t, t.rows, add) : null }))
    .filter((x) => x.res)
    .sort((a, b) => a.res.score - b.res.score || a.i - b.i)
    .map(({ key, name, res }) => ({ key, name, res }));
  // where an entry was checked (test1140): its src keys ("sf:petitella-bleheri") through window.SPECIES_SOURCES (species-data.js)
  // → {sites: [{key, name, url}], checked: "2026-12", line: "Sources: Seriously Fish, FishBase · Checked Dec 2026"} or null
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const sources = (sp) => {
    const s = typeof sp === "string" ? byId(sp) : sp, T = root.SPECIES_SOURCES || {};
    if (!s || !Array.isArray(s.src) || !s.src.length) return null;
    const sites = s.src.map((k) => { const i = String(k).indexOf(":"), site = T[String(k).slice(0, i)]; return site && i > 0 ? { key: k, name: site.name, url: site.url + String(k).slice(i + 1) + (site.end || "") } : null; }).filter(Boolean);
    const m = /^(\d{4})-(\d{2})$/.exec(String(s.checked || "")), when = m ? `${MON[+m[2] - 1]} ${m[1]}` : "";
    const names = [...new Set(sites.map((x) => x.name))];
    return { sites, checked: s.checked || "", line: [names.length ? `Sources: ${names.join(", ")}` : "", when ? `Checked ${when}` : ""].filter(Boolean).join(" · ") };
  };
  // ---------- Species & Plant Guide (the app's guide screen, app/www/guide.js; tests 1290-1295) ----------
  // mates(id, {limit}): good and bad tankmates for one species, worked out from the guide's own fields through fit()
  // (which reuses warnings()), both directions: → {good: [{id, why, kind, sev, win}], bad: [{id, why, kind, sev}]}, top
  // `limit` (8) each, deterministic; null for an unknown species. Good: the same water (never marine with freshwater),
  // no conflict of any kind either way, every shared range overlapping widely, temperaments one step apart at most;
  // easy-care species, the same temperament and a similar tank size rank first. Bad: a clear conflict (eats or swallows
  // it, kept with its own kind only, rival kinds that fight, bullies, nips long fins, no shared range, saltwater with freshwater), the most serious first, species of the same
  // water before others (those are the ones people would consider), then easy care and a similar tank size. At most two
  // of one kind (Tetra, Barb, Shrimp…) while others are left. `why` is one sentence-case line without temperatures (the
  // card shows those in its own unit from `win`).
  const SEV = { water: 100, pred: 90, mouth: 85, aggr: 80, clash: 78, nip: 75, range: 60, solo: 55, rivals: 50, waterKnow: 45, pushy: 40 };
  const MATE_MIN = { t: 3, ph: 0.4, gh: 2, kh: 1, sg: 0.002 };
  const KWORD = { t: "temperature", ph: "pH", gh: "GH", kh: "KH", sg: "salinity" };
  const UP = { t: "warmer water", ph: "a higher pH", gh: "harder water", kh: "a higher KH", sg: "higher salinity" }, DOWN = { t: "cooler water", ph: "a lower pH", gh: "softer water", kh: "a lower KH", sg: "lower salinity" };
  const WNAME = { fresh: "freshwater", brackish: "brackish water", salt: "saltwater" };
  const kindOf = (s) => { const w = tokens(s.n).filter((x) => !GENERIC.has(x)).pop(); return s.g === "Fish" ? w || s.g : s.g; };
  const listJoin = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  // (the cache keeps every species worked out, so it holds only what can't be worked out again cheaply: the order, which
  // tankmate, which conflict and the shared ranges. Reasons are worded when asked for; whole entries took 1.4 MB a
  // species, over 4 GB once the guide had 3,300 species, and now take a few dozen KB)
  const MCACHE = new Map();
  let POS = null, POS_OF = null;
  const posOf = (o) => { if (POS_OF !== LIST) { POS = new Map(LIST.map((x, i) => [x.id, i])); POS_OF = LIST; } return POS.get(o.id); };
  const KD = new Map(); // (kind words, one per species, shared by every list it is in)
  const kdOf = (o) => { let k = KD.get(o); if (k === undefined) { k = kindOf(o); KD.set(o, k); } return k; };
  const BAD_KINDS = ["water", "pred", "mouth", "aggr", "clash", "nip", "range", "solo", "rivals", "pushy"];
  // a bad one in one number: the tankmate's place in the list, its conflict, which way and which range, its severity
  const packBad = (i, x, sev) => ((i * 16 + BAD_KINDS.indexOf(x.kind)) * 2 + (x.dir === "them" ? 1 : 0)) * 8 * 128 + (Math.max(0, RANGE_KEYS.indexOf(x.k)) * 128) + sev;
  const unpackBad = (v) => { const sev = v % 128; v = (v - sev) / 128; const k = RANGE_KEYS[v % 8]; v = (v - v % 8) / 8; const dir = v % 2 ? "them" : "it"; v = (v - v % 2) / 2; return { i: Math.floor(v / 16), kind: BAD_KINDS[v % 16], dir, k, sev }; };
  const mateWhy = (s, o, x) => {
    const P = plural(s), O = plural(o), a = x.dir === "them" ? O : P, b = x.dir === "them" ? P : O, A = x.dir === "them" ? o : s;
    switch (x.kind) {
      case "water": return `${P} need ${WNAME[s.w || "fresh"]}; ${O} need ${WNAME[o.w || "fresh"]}`;
      case "pred": return `${a} may eat ${b}`;
      case "mouth": return `${a} grow to ${A.sz} in and can swallow ${b}`;
      case "aggr": return `${a} are aggressive and may bully ${b}`;
      case "nip": return `${a} nip fins; ${b} have long fins`;
      case "range": return `No shared ${KWORD[x.k]} range: ${O} want ${o[x.k][0] > s[x.k][1] ? UP[x.k] : DOWN[x.k]}`;
      case "solo": return x.dir === "them" ? `${O} are best kept with their own kind only` : `${P} are best kept with their own kind only`;
      case "clash": return `${P} and ${O} tend to fight`;
      case "rivals": return `${P} and ${O} are both aggressive and may fight`;
      case "pushy": { const how = A.temp === "aggressive" ? "aggressive" : "semi-aggressive"; return x.dir === "it" ? `${P} are ${how} and may push around ${O}, half their size or less` : `${O} are ${how} and may push ${P} around`; }
      default: return "";
    }
  };
  const goodWhy = (s, o, win) => {
    const dt = Math.abs((TEMPER[s.temp] || 0) - (TEMPER[o.temp] || 0)), keys = RANGE_KEYS.filter((k) => win[k]);
    return `${dt === 0 ? `Both ${s.temp}` : "Close in temperament"}; ${listJoin(keys.map((k) => KWORD[k]))} ranges overlap well${o.care === "Easy" ? "; easy care" : ""}`;
  };
  const LABY = /^(Betta|Trichogaster|Trichopodus|Colisa|Macropodus|Parosphromenus|Sphaerichthys|Trichopsis|Belontia|Ctenops|Pseudosphromenus|Malpulutta|Osphronemus|Helostoma|Anabas|Ctenopoma|Microctenopoma|Sandelia)\b/;
  const grpOf = (o) => o.grp || (o.g === "Fish" && LABY.test(String(o.sci || "")) ? "labyrinth" : "");
  const LF_NO = (o) => !!o.nip || /\b(nips?|nipping|spar|spars|sparring|territorial|feisty)\b/i.test(String(o.note || "")) || /\b(killi\w*|lyretail|panchax)\b/i.test(`${o.n} ${(o.syn || []).join(" ")}`) || /^(Aphyosemion|Aplocheilus|Epiplatys|Fundulopanchax|Nothobranchius|Pachypanchax|Austrolebias|Simpsonichthys|Rivulus|Aplocheilichthys)\b/.test(String(o.sci || ""));
  const mateAll = (id) => {
    const s = byId(id); if (!s) return null;
    if (MCACHE.has(s.id)) return MCACHE.get(s.id);
    const sw = s.w || "fresh", good = [], bad = [], ctx = { gal: null, targets: {}, w: "" };
    // (commonly kept: easy care, a tank size like this one's, and many trade names and color forms)
    const pop = (o) => (o.care === "Easy" ? 0.4 : o.care === "Moderate" ? 0.2 : 0) - 0.25 * Math.abs(Math.log((+o.tank || 10) / (+s.tank || 10))) + 0.04 * Math.min(10, Array.isArray(o.syn) ? o.syn.length : 0);
    const inv = (x) => !(x.g === "Fish" || x.g === "Amphibian"), rough = (x) => x.pred || x.temp === "aggressive";
    for (const o of LIST) {
      if (o.id === s.id) continue;
      const res = fit(ctx, [{ name: o.n, count: null, sp: o.id }], { sp: s.id, count: null }); if (!res) continue;
      const ow = o.w || "fresh", same = ow === sw;
      let top = null, topSev = -1, ranged = false;
      for (const x of res.items) {
        if (x.lv === "good" || !BAD_KINDS.includes(x.kind)) continue;
        const sev = x.kind === "water" ? (x.lv === "bad" ? SEV.water : SEV.waterKnow) : SEV[x.kind];
        if (x.kind === "range") ranged = true;
        if (sev > topSev) { top = x; topSev = sev; } // (the first of the most serious, as a stable sort would give)
      }
      if (top) {
        // (one people would consider first: the same water, ranges that meet and a clear conflict; then the rest by severity)
        const tier = same ? (ranged || topSev < SEV.nip ? 1 : 2) : 0;
        bad.push({ v: packBad(posOf(o), top, topSev), tier, sev: topSev, pop: pop(o), n: o.n });
        continue;
      }
      if (!same) continue; // (brackish with fresh, or any other water: never good)
      if ((inv(s) && rough(o)) || (inv(o) && rough(s))) continue; // (the guide can't say a predator or bully leaves an invertebrate be)
      if ((s.pred && +o.sz > 0 && +o.sz * 2 <= +s.sz) || (o.pred && +s.sz > 0 && +s.sz * 2 <= +o.sz)) continue; // (nor a predator one half its size or less)
      const dt = Math.abs((TEMPER[s.temp] || 0) - (TEMPER[o.temp] || 0)); if (dt > 1) continue;
      // conservative with long fins (test5938's sibling test5939; s-betta, Dec 30 2026: a betta's Good Tankmates were
      // Kribensis, Lionhead Cichlid, Marbled Headstander): a long-finned species is only offered peaceful tankmates no more
      // than half again its size, and is offered to no one who isn't peaceful or is that much bigger
      const lfOk = (a, b) => !a.lf || ((TEMPER[b.temp] || 0) === 0 && !b.nip && !(+a.sz > 0 && +b.sz > 1.5 * +a.sz));
      if (!lfOk(s, o) || !lfOk(o, s)) continue;
      // nor a species that fights its own kind with another of that kind ("rivals": two labyrinth fish; a gourami the
      // guide doesn't mark is still one, by its genus), nor a long-finned one with a nipper, a sparring or territorial
      // species, or a killifish (bright surface males that rival it)
      if (Array.isArray(s.rivals) && s.rivals.some((g) => grpOf(o) === g)) continue;
      if (Array.isArray(o.rivals) && o.rivals.some((g) => grpOf(s) === g)) continue;
      if ((s.lf && LF_NO(o)) || (o.lf && LF_NO(s))) continue;
      const keys = RANGE_KEYS.filter((k) => res.win[k] && res.win[k].r && isR(o[k]));
      if (!keys.length || !keys.includes("t")) continue;
      let frac = 0, wide = true;
      for (const k of keys) {
        const r = res.win[k].r, w = r[1] - r[0], min = Math.min(s[k][1] - s[k][0], o[k][1] - o[k][0]);
        if (w + 1e-9 < Math.min(MATE_MIN[k], min)) { wide = false; break; }
        frac += min > 0 ? Math.min(1, w / min) : 1;
      }
      if (!wide) continue;
      const win = {}; keys.forEach((k) => { win[k] = res.win[k].r; });
      good.push({ o, win, score: 2 * frac / keys.length + (dt === 0 ? 0.5 : 0) + pop(o), n: o.n });
    }
    good.sort((a, b) => b.score - a.score || a.n.localeCompare(b.n));
    bad.sort((a, b) => b.tier - a.tier || b.sev - a.sev || b.pop - a.pop || a.n.localeCompare(b.n));
    // (good ones as 11 numbers each: the tankmate's place in the list, then each shared range's ends, NaN for none)
    const G = new Float64Array(good.length * 11).fill(NaN);
    good.forEach(({ o, win }, j) => { G[j * 11] = posOf(o); RANGE_KEYS.forEach((k, q) => { if (win[k]) { G[j * 11 + 1 + 2 * q] = win[k][0]; G[j * 11 + 2 + 2 * q] = win[k][1]; } }); });
    const out = { s, good: G, bad: Float64Array.from(bad, (x) => x.v) };
    MCACHE.set(s.id, out);
    return out;
  };
  // the first eight with at most two of one kind while others are left, then the rest in order, up to `limit`
  // (n entries, kd(j) the kind of the j-th, item(j) the j-th worded)
  const spread = (n, kd, item, limit) => {
    const pick = [], per = new Map(), head = Math.min(limit, 8), took = new Set();
    for (let j = 0; j < n && pick.length < head; j++) { const k = kd(j), c = per.get(k) || 0; if (c < 2) { pick.push(j); took.add(j); per.set(k, c + 1); } }
    for (let j = 0; j < n && pick.length < Math.min(head, n); j++) if (!took.has(j)) { pick.push(j); took.add(j); }
    for (let j = 0; j < n && pick.length < limit; j++) if (!took.has(j)) { pick.push(j); took.add(j); }
    return pick.map(item);
  };
  const mates = (id, opts) => {
    const all = mateAll(id); if (!all) return null;
    const limit = Math.max(1, Math.round(+(opts && opts.limit) || 8)), s = all.s, B = all.bad;
    // opts.gal: the tank it's for: only tankmates whose own smallest tank fits it (test5939: a betta in 5 gal)
    const gal = opts && +opts.gal > 0 ? +opts.gal : 0;
    let G = all.good;
    if (gal) { const keep = []; for (let j = 0; j < G.length / 11; j++) { const o = LIST[G[j * 11]]; if (!(+o.tank > gal + 0.5)) keep.push(...G.slice(j * 11, j * 11 + 11)); } G = Float64Array.from(keep); }
    const good = spread(G.length / 11, (j) => kdOf(LIST[G[j * 11]]), (j) => {
      const o = LIST[G[j * 11]], win = {};
      RANGE_KEYS.forEach((k, q) => { const lo = G[j * 11 + 1 + 2 * q]; if (lo === lo) win[k] = [lo, G[j * 11 + 2 + 2 * q]]; });
      return { id: o.id, why: goodWhy(s, o, win), kind: "good", sev: 0, win };
    }, limit);
    const bad = spread(B.length, (j) => kdOf(LIST[unpackBad(B[j]).i]), (j) => {
      const x = unpackBad(B[j]), o = LIST[x.i];
      return { id: o.id, why: mateWhy(s, o, x), kind: x.kind, sev: x.sev };
    }, limit);
    return { good, bad };
  };
  // compare(a, b): two species side by side → {a, b, rows: [{k, a, b, same, range, ov, none, ua, ub}]} (raw stored values;
  // the card words and converts them). Rows neither species has are left out (Salinity for two freshwater fish). range
  // rows carry their overlap `ov` [lo, hi], or none: true when both have one and they don't meet. ua / ub: the guides
  // agree on that value less (the card's ≈). The guide has no lifespan, so there is no Lifespan row.
  const CMP_KEYS = ["w", "t", "ph", "gh", "kh", "sg", "sz", "tank", "diet", "temp", "school", "care"];
  const has = (v) => v != null && v !== "" && !(Array.isArray(v) && !isR(v));
  const cmpRows = (A, B, keys, rangeKeys) => keys.map((k) => {
    const a = has(A[k]) ? A[k] : null, b = has(B[k]) ? B[k] : null;
    if (a == null && b == null) return null;
    const range = rangeKeys.includes(k), row = { k, a, b, same: JSON.stringify(a) === JSON.stringify(b), range, ov: null, none: false, ua: Array.isArray(A.unc) && A.unc.includes(k), ub: Array.isArray(B.unc) && B.unc.includes(k) };
    if (range && isR(a) && isR(b)) { const lo = Math.max(a[0], b[0]), hi = Math.min(a[1], b[1]); if (lo <= hi) row.ov = [lo, hi]; else row.none = true; }
    return row;
  }).filter(Boolean);
  const compare = (a, b) => {
    const A = byId(a), B = byId(b); if (!A || !B) return null;
    const w = (s) => ({ ...s, w: s.w || "fresh", school: +s.school > 1 ? +s.school : 0 });
    return { a: A, b: B, rows: cmpRows(w(A), w(B), CMP_KEYS, RANGE_KEYS) };
  };
  // ---- the data on first use (the Siphon app; tests 5200-5201) ----
  // The app's page doesn't load species-data.js with a script tag (it is large and only needed once something asks for a
  // species): it sets window.SPECIES_DATA_SRC, and the first call that reads the guide while it is empty fetches the file
  // (need()). Until it is in, the list is empty, so pages show their "still loading" line; once it is in, ready() callbacks
  // run and a "speciesready" event fires on window (the app redraws). The dashboard bundle fetches its own guide chunk
  // (build/lazy.js) and the tests load the data first, so for them need() has nothing to do.
  let pend = null, failAt = 0;
  const waiters = [];
  const arrived = () => {
    if (!LIST.length && Array.isArray(root.SPECIES_DATA)) { MCACHE.clear(); load(root.SPECIES_DATA); }
    if (!LIST.length) return false;
    waiters.splice(0).forEach((f) => { try { f(); } catch (e) { /* one listener's failure is not the guide's */ } });
    try { if (typeof root.dispatchEvent === "function" && typeof root.Event === "function") root.dispatchEvent(new root.Event("speciesready")); } catch (e) { /* no events here */ }
    return true;
  };
  // Promise (true once the guide is in), or null where there is nothing to fetch. A failed fetch can be tried again after
  // 10 seconds (a drawing page asks often; a tap always counts as asking).
  const need = () => {
    if (LIST.length) return Promise.resolve(true);
    if (Array.isArray(root.SPECIES_DATA)) return Promise.resolve(arrived());
    if (pend) return pend;
    const src = root.SPECIES_DATA_SRC, d = root.document;
    if (typeof src !== "string" || !src || !d || typeof d.createElement !== "function") return null;
    if (failAt && Date.now() - failAt < 10000) return null;
    pend = new Promise((resolve, reject) => {
      const el = d.createElement("script");
      el.src = src; el.async = true;
      const end = (err) => { clearTimeout(timer); el.onload = el.onerror = null; try { el.remove(); } catch (e) {} pend = null; if (!err && arrived()) { failAt = 0; resolve(true); } else { failAt = Date.now(); reject(err || new Error("species guide: not ready")); } };
      const timer = setTimeout(() => end(new Error("species guide: timed out")), 20000);
      el.onload = () => end(null);
      el.onerror = () => end(new Error(`species guide: could not load ${src}`));
      (d.head || d.documentElement).appendChild(el);
    });
    pend.catch(() => {}); // (a caller that doesn't wait isn't an unhandled rejection)
    return pend;
  };
  const wake = () => { if (!LIST.length && !pend) need(); };
  // ready(fn): fn runs once the guide is in (at once when it already is); starts the fetch
  const ready = (fn) => { if (typeof fn !== "function") return; if (LIST.length) { fn(); return; } waiters.push(fn); wake(); };
  // every reader starts the fetch when the guide is still empty (and answers from what is there: nothing, until it arrives)
  const lazy = (f) => function () { if (!LIST.length) wake(); return f.apply(this, arguments); };
  root.SpeciesData = { _v: 1, load: (d) => { const was = LIST.length > 0; MCACHE.clear(); load(d); if (!was && LIST.length) arrived(); }, get list() { if (!LIST.length) wake(); return LIST; }, get loaded() { return LIST.length > 0; }, need, ready,
    byId: lazy(byId), search: lazy(search), match: lazy(match), overlap: lazy(overlap), warnings: lazy(warnings), fit: lazy(fit), fitRank: lazy(fitRank), crowdAll: lazy(crowdAll), mates: lazy(mates), compare: lazy(compare), cmpRows, plural, norm, tokens, dist, sources, RANGE_KEYS };
  load(root.SPECIES_DATA);
})();
