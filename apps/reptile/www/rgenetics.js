// Corkbark Pro: the Genetics Calculator's rules (window.ReptileGenetics; node: require). Pure: no screen, no storage.
// Punnett-square odds for a pairing, gene by gene, multiplied together: recessive genes (visual, het, 66% / 50% possible
// het), incomplete-dominant genes (one copy, or the super form with two) and dominant genes. Genes that sit at the same
// place on the chromosome (the ball python's BEL complex: Mojave, Lesser, Butter, Russo, Phantom) share one locus, so a
// snake carries at most two of them and two of them make one combined form. A possible-het parent counts as the chance it
// is het (a 66% het passes the gene a third of the time), so every percentage is the real expected share of the clutch.
// The gene lists are curated (docs/launch/genetics-sources.md): nothing here is guessed, and a morph name the list
// doesn't know is said back as "Not Recognized", never turned into a gene.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ReptileGenetics = api;
})(typeof self !== "undefined" ? self : this, function () {
  // type: "rec" recessive · "inc" incomplete dominant / co-dominant (super form with two copies) · "dom" dominant (two
  // copies look like one). locus: genes that are alleles of each other. superName: the two-copy form's name.
  // aka: other names a keeper may type (lowercase). note: shown when the gene is in a pairing. warn: a welfare concern.
  const BP = [
    { id: "albino", name: "Albino", type: "rec", aka: ["amel", "t- albino"] },
    { id: "piebald", name: "Piebald", type: "rec", aka: ["pied"] },
    { id: "clown", name: "Clown", type: "rec" },
    { id: "axanthic", name: "Axanthic (VPI)", short: "Axanthic", type: "rec", aka: ["vpi axanthic", "vpi", "axanthic"], note: "Axanthic (VPI) is one of several axanthic lines. TSK, Jolliff and MJ axanthic are separate genes: a VPI × TSK baby looks normal." },
    { id: "lavender", name: "Lavender Albino", type: "rec", aka: ["lavender"], note: "Lavender Albino is a different gene from Albino: an Albino × Lavender Albino baby looks normal and is het for both." },
    { id: "hypo", name: "Hypo (Ghost)", short: "Hypo", type: "rec", aka: ["hypo", "ghost"] },
    { id: "desertghost", name: "Desert Ghost", type: "rec" },
    { id: "pastel", name: "Pastel", type: "inc", superName: "Super Pastel" },
    { id: "mojave", name: "Mojave", type: "inc", locus: "bel", superName: "Super Mojave", aka: ["mojo"] },
    { id: "lesser", name: "Lesser", type: "inc", locus: "bel", superName: "Super Lesser" },
    { id: "butter", name: "Butter", type: "inc", locus: "bel", superName: "Super Butter" },
    { id: "russo", name: "Russo", type: "inc", locus: "bel", superName: "Super Russo", aka: ["russo leucistic"] },
    { id: "phantom", name: "Phantom", type: "inc", locus: "bel", superName: "Super Phantom" },
    { id: "spider", name: "Spider", type: "dom", warn: "Spider carries the wobble: a head tremor and balance problem seen in spider morphs, from barely there to severe. Many breeders won't work with it." },
    { id: "pinstripe", name: "Pinstripe", type: "dom", aka: ["pin"] },
    { id: "champagne", name: "Champagne", type: "dom", warn: "Champagne can wobble too, and the super form (Champagne × Champagne) is reported not to survive. Many breeders avoid pairing two Champagnes." },
    { id: "enchi", name: "Enchi", type: "inc", superName: "Super Enchi" },
    { id: "yellowbelly", name: "Yellow Belly", type: "inc", superName: "Ivory", aka: ["yb", "yellowbelly", "super yellow belly"] },
    { id: "fire", name: "Fire", type: "inc", superName: "Black-Eyed Leucistic", aka: ["super fire"] },
    { id: "cinnamon", name: "Cinnamon", type: "inc", superName: "Super Cinnamon", aka: ["cinny"] },
    { id: "blackpastel", name: "Black Pastel", type: "inc", superName: "Super Black Pastel" },
    { id: "banana", name: "Banana (Coral Glow)", short: "Banana", type: "inc", superName: "Super Banana", aka: ["banana", "coral glow"], note: "Banana (Coral Glow) is sex-linked: a male from a Banana father mostly gives Banana sons, a male from a Banana mother mostly Banana daughters (male and female makers). The odds here are for the clutch as a whole, either sex." },
    { id: "leopard", name: "Leopard", type: "inc", superName: "Super Leopard" },
    { id: "ghi", name: "GHI", type: "inc", superName: "Super GHI", aka: ["gotta have it"] },
  ];
  const LEO = [
    { id: "tremper", name: "Tremper Albino", type: "rec", aka: ["tremper"], group: "albino" },
    { id: "bell", name: "Bell Albino", type: "rec", aka: ["bell"], group: "albino" },
    { id: "rainwater", name: "Rainwater Albino", type: "rec", aka: ["rainwater", "las vegas albino"], group: "albino" },
    { id: "eclipse", name: "Eclipse", type: "rec" },
    { id: "blizzard", name: "Blizzard", type: "rec" },
    { id: "murphy", name: "Murphy Patternless", type: "rec", aka: ["patternless", "murphy"] },
    { id: "marbleeye", name: "Marble Eye", type: "rec" },
    { id: "enigma", name: "Enigma", type: "dom", warn: "Enigma comes with Enigma Syndrome: circling, stargazing, head tilt and trouble catching food, mild in some geckos and severe in others. Many breeders won't work with it." },
    { id: "wy", name: "White & Yellow", type: "dom", aka: ["white and yellow", "w&y", "w and y"] },
    { id: "macksnow", name: "Mack Snow", type: "inc", superName: "Super Snow", aka: ["mack", "snow"] },
    { id: "lemonfrost", name: "Lemon Frost", type: "inc", superName: "Super Lemon Frost", aka: ["lf"], warn: "Lemon Frost geckos often grow white skin tumors (iridophoroma) as they age, and supers are more affected." },
  ];
  // combinations with their own names (each needs every gene named; the genes it used are listed under it)
  const COMBOS = {
    bp: [
      { name: "Killer Bee", need: ["spider", "pastel:2"] },
      { name: "Bumblebee", need: ["spider", "pastel:1"] },
      { name: "Lemon Blast", need: ["pinstripe", "pastel:1"] },
      { name: "Snow", need: ["albino", "axanthic"] },
      { name: "Purple Passion", need: ["mojave+phantom"] },
    ],
    leo: [
      { name: "Raptor", need: ["tremper", "eclipse"] },
      { name: "Radar", need: ["bell", "eclipse"] },
      { name: "Typhoon", need: ["rainwater", "eclipse"] },
      { name: "Total Eclipse", need: ["macksnow:2", "eclipse"] },
      { name: "Blazing Blizzard", need: ["@albino", "blizzard"] },
    ],
  };
  const BEL_FORM = ["mojave", "lesser", "butter", "russo"]; // any two of these (or a super) is Blue-Eyed Leucistic
  const SPECIES = {
    bp: { id: "bp", name: "Ball Python", genes: BP, combos: COMBOS.bp, match: /\bball python|\bpython regius|\broyal python/i },
    leo: { id: "leo", name: "Leopard Gecko", genes: LEO, combos: COMBOS.leo, match: /\bleopard gecko|\beublepharis macularius/i },
  };
  const geneOf = (sp, id) => (SPECIES[sp] ? SPECIES[sp].genes.find((g) => g.id === id) : null);
  const locusOf = (g) => g.locus || g.id;
  // which species the calculator knows an animal as, from its species (or guide id) text: "bp" | "leo" | ""
  function speciesOf(text) {
    const t = String(text || "");
    for (const s of Object.values(SPECIES)) if (s.match.test(t)) return s.id;
    return "";
  }
  // the states a gene can be picked in, for one parent
  const STATES = { rec: [["vis", "Visual"], ["het", "Het"], ["66", "66% Possible Het"], ["50", "50% Possible Het"]], inc: [["1", "One Copy"], ["2", "Super (Two Copies)"]], dom: [["1", "Has It"], ["2", "Two Copies (Homozygous)"]] };
  const statesFor = (g) => STATES[g.type];
  // a parent's picks {geneId: state} → per locus the genotypes it may have: {locus: [{a: [allele, allele], p}]}, or
  // {error}. "+" is the normal allele.
  function genotypes(sp, picks) {
    const out = {}, copies = {};
    for (const [id, st] of Object.entries(picks || {})) {
      const g = geneOf(sp, id); if (!g || !st) continue;
      if (!statesFor(g).some(([v]) => v === st)) return { error: `${g.name}: Pick How It Is Carried` };
      const L = locusOf(g);
      if (g.type === "rec") {
        out[L] = st === "vis" ? [{ a: [id, id], p: 1 }] : st === "het" ? [{ a: [id, "+"], p: 1 }] : st === "66" ? [{ a: [id, "+"], p: 2 / 3 }, { a: ["+", "+"], p: 1 / 3 }] : [{ a: [id, "+"], p: 0.5 }, { a: ["+", "+"], p: 0.5 }];
        continue;
      }
      (copies[L] = copies[L] || []).push(...(st === "2" ? [id, id] : [id]));
    }
    for (const [L, al] of Object.entries(copies)) {
      if (al.length > 2) return { error: L === "bel" ? "One Animal Can Carry Only Two BEL Complex Genes (Mojave, Lesser, Butter, Russo, Phantom)" : "One Animal Can Carry A Gene Only Twice" };
      out[L] = [{ a: al.length === 2 ? al : [al[0], "+"], p: 1 }];
    }
    return { loci: out };
  }
  const normal = [{ a: ["+", "+"], p: 1 }];
  // a parent's gametes at one locus: {allele: p}
  function gametes(gts) {
    const g = {};
    for (const x of gts || normal) for (const al of x.a) g[al] = (g[al] || 0) + x.p / 2;
    return g;
  }
  // the young at one locus: [{a (sorted), p}]
  function cross(ga, gb) {
    const m = new Map();
    for (const [x, px] of Object.entries(ga)) for (const [y, py] of Object.entries(gb)) {
      const a = [x, y].sort((u, v) => (u === "+" ? 1 : v === "+" ? -1 : u < v ? -1 : u > v ? 1 : 0)), k = a.join("|");
      m.set(k, { a, p: (m.has(k) ? m.get(k).p : 0) + px * py });
    }
    return [...m.values()];
  }
  // one locus's young as classes that look different: [{p, vis: [piece] , het: {id, q} | null}]
  // a piece is {id (the gene, or "a+b" for two at one locus), copies, label, genes: [ids]}
  function classes(sp, L, kids) {
    const g0 = geneOf(sp, L.split("|")[0]);
    if (g0 && g0.type === "rec" && !g0.locus) {
      const pv = kids.filter((k) => k.a[0] === L && k.a[1] === L).reduce((n, k) => n + k.p, 0);
      const ph = kids.filter((k) => (k.a[0] === L) !== (k.a[1] === L)).reduce((n, k) => n + k.p, 0);
      const out = [];
      if (pv > 1e-12) out.push({ p: pv, vis: [{ id: L, copies: 2, label: shortName(g0), genes: [L] }], het: null });
      if (1 - pv > 1e-12) out.push({ p: 1 - pv, vis: [], het: ph > 1e-12 ? { id: L, q: ph / (1 - pv) } : null });
      return out;
    }
    return kids.filter((k) => k.p > 1e-12).map((k) => {
      const ix = (id) => SPECIES[sp].genes.findIndex((g) => g.id === id);
      const [x, y] = k.a[1] !== "+" && ix(k.a[1]) < ix(k.a[0]) ? [k.a[1], k.a[0]] : k.a;
      if (x === "+" && y === "+") return { p: k.p, vis: [], het: null };
      const gx = geneOf(sp, x), gy = y === "+" ? null : geneOf(sp, y);
      if (!gy) return { p: k.p, vis: [{ id: x, copies: 1, label: shortName(gx), genes: [x] }], het: null };
      if (x === y) return { p: k.p, vis: [{ id: x, copies: 2, label: superLabel(gx), genes: [x] }], het: null };
      return { p: k.p, vis: [{ id: `${x}+${y}`, copies: 1, label: pairLabel(gx, gy), genes: [x, y] }], het: null };
    });
  }
  const shortName = (g) => g.short || g.name;
  function superLabel(g) {
    if (g.type === "dom") return `${shortName(g)} (Homozygous)`;
    if (BEL_FORM.includes(g.id)) return `${g.superName} (Blue-Eyed Leucistic)`;
    return g.superName || `Super ${shortName(g)}`;
  }
  // two different genes at one locus (BEL complex)
  function pairLabel(a, b) {
    if (BEL_FORM.includes(a.id) && BEL_FORM.includes(b.id)) return `${shortName(a)} ${shortName(b)} (Blue-Eyed Leucistic)`;
    return `${shortName(a)} ${shortName(b)}`;
  }
  // the name of a set of pieces: named combinations first (each takes the genes it used), then the rest in list order
  function nameOf(sp, pieces) {
    const S = SPECIES[sp], left = pieces.slice(), named = [];
    const has = (tok) => {
      if (tok.startsWith("@")) return left.find((x) => x.copies === 2 && x.genes.length === 1 && (geneOf(sp, x.id) || {}).group === tok.slice(1));
      if (tok.includes("+")) { const [u, v] = tok.split("+"); return left.find((x) => x.genes.length === 2 && x.genes.includes(u) && x.genes.includes(v)); }
      const [id, c] = tok.split(":");
      return left.find((x) => x.genes.length === 1 && x.id === id && (!c || x.copies === +c || (geneOf(sp, id) || {}).type === "rec"));
    };
    for (const cb of S.combos) {
      const got = cb.need.map(has);
      if (got.every(Boolean) && new Set(got).size === got.length) { named.push({ name: cb.name, genes: got.map((x) => x.label) }); got.forEach((x) => left.splice(left.indexOf(x), 1)); }
    }
    // (the colour and pattern genes first, then the recessives: "Pastel Mojave Clown")
    const order = (x) => { const i = S.genes.findIndex((g) => g.id === x.genes[0]); return (S.genes[i] && S.genes[i].type === "rec" ? 1000 : 0) + i; };
    left.sort((a, b) => order(a) - order(b));
    const parts = named.map((n) => n.name).concat(left.map((x) => x.label));
    return { name: parts.join(" ") || "Normal", from: named.length ? named.map((n) => n.genes.join(" + ")).join(" · ") : "" };
  }
  const hetLabel = (sp, h) => { const g = geneOf(sp, h.id), n = shortName(g); return h.q > 1 - 1e-9 ? `Het ${n}` : `${Math.floor(h.q * 100 + 1e-9)}% Possible Het ${n}`; };
  // "1 In 16" when the share is a simple fraction
  function oneIn(p) {
    for (let d = 2; d <= 4096; d++) { const n = Math.round(p * d); if (n >= 1 && Math.abs(n / d - p) < 1e-9) { const gcd = (a, b) => (b ? gcd(b, a % b) : a), k = gcd(n, d); return n / k === 1 ? `1 In ${d / k}` : `${n / k} In ${d / k}`; } }
    return "";
  }
  const pct = (p) => `${String(Math.round(p * 10000) / 100)}%`;
  // the pairing: {sp, dam: picks, sire: picks} → {ok, outcomes: [{p, pct, oneIn, name, from, hets: [text], genes}], notes, warns}
  function pair(sp, dam, sire) {
    if (!SPECIES[sp]) return { ok: false, error: "Pick A Species" };
    const a = genotypes(sp, dam), b = genotypes(sp, sire);
    if (a.error) return { ok: false, error: `Female: ${a.error}` };
    if (b.error) return { ok: false, error: `Male: ${b.error}` };
    const loci = [...new Set(Object.keys(a.loci).concat(Object.keys(b.loci)))];
    const order = (L) => SPECIES[sp].genes.findIndex((g) => locusOf(g) === L);
    loci.sort((x, y) => order(x) - order(y));
    let rows = [{ p: 1, vis: [], hets: [] }];
    for (const L of loci) {
      const cl = classes(sp, L, cross(gametes(a.loci[L]), gametes(b.loci[L])));
      const next = [];
      for (const r of rows) for (const c of cl) next.push({ p: r.p * c.p, vis: r.vis.concat(c.vis), hets: c.het ? r.hets.concat([c.het]) : r.hets });
      rows = next;
    }
    const outcomes = rows.filter((r) => r.p > 1e-12).map((r) => {
      const n = nameOf(sp, r.vis);
      return { p: r.p, pct: pct(r.p), oneIn: oneIn(r.p), name: n.name, from: n.from, hets: r.hets.map((h) => hetLabel(sp, h)), genes: r.vis.flatMap((x) => x.genes) };
    }).sort((x, y) => y.p - x.p || (x.name < y.name ? -1 : 1));
    // what a breeder should know about this pairing
    const used = new Set(loci.flatMap((L) => SPECIES[sp].genes.filter((g) => locusOf(g) === L && ((dam || {})[g.id] || (sire || {})[g.id])).map((g) => g.id)));
    const warns = [], notes = [];
    for (const id of used) { const g = geneOf(sp, id); if (g.warn) warns.push(g.warn); if (g.note) notes.push(g.note); }
    if (sp === "bp" && outcomes.some((o) => /Blue-Eyed Leucistic/.test(o.name))) notes.push("Two BEL complex genes together (Mojave, Lesser, Butter, Russo, or a super of one) make a Blue-Eyed Leucistic: all white with blue eyes.");
    if (sp === "leo") {
      const strains = ["tremper", "bell", "rainwater"].filter((id) => used.has(id));
      if (strains.length > 1) notes.push("Tremper, Bell and Rainwater Albino are separate genes that don't work together: a baby from two different strains isn't albino, only het for each.");
    }
    if (sp === "bp" && (dam || {}).champagne && (sire || {}).champagne) warns.unshift("Both parents carry Champagne: a quarter of the eggs would be super Champagne, which is reported not to survive.");
    return { ok: true, outcomes, notes, warns, any: loci.length > 0 };
  }
  // the animal's morph and hets text → picks, and what wasn't recognized. Morph names a gene as visual (a recessive) or
  // one copy; "Super X" / a super's own name two copies; combination names their genes; "Het X" / "66% Het X" /
  // "Pos Het X" (50%) hets. The Hets box is read as hets throughout.
  function readMorph(sp, morph, hets) {
    const S = SPECIES[sp]; if (!S) return { picks: {}, unknown: [] };
    const picks = {}, unknown = [];
    const words = [];
    S.genes.forEach((g) => {
      [g.name, g.short].concat(g.aka || []).filter(Boolean).forEach((w) => words.push({ w: w.toLowerCase(), g, two: false }));
      if (g.superName) words.push({ w: g.superName.toLowerCase(), g, two: true });
      if (g.type !== "rec") words.push({ w: `super ${shortName(g).toLowerCase()}`, g, two: true });
    });
    S.combos.forEach((cb) => words.push({ w: cb.name.toLowerCase(), combo: cb }));
    words.sort((x, y) => y.w.length - x.w.length);
    const take = (text, asHet) => {
      let t = ` ${String(text || "").toLowerCase().replace(/[(),;/]+/g, " , ").replace(/\s+/g, " ")} `;
      const set = (g, st) => { if (!picks[g.id] || (picks[g.id] !== "vis" && st === "vis")) picks[g.id] = st; };
      // hets first: "66% het clown", "pos het albino", "ph clown", "het pied"
      const hetRe = /(?:(\d{2,3})\s*%\s*(?:pos(?:sible)?\s+)?(?:het\s+)?|(?:pos(?:sible)?\s+het|ph)\s+|het\s+)/g;
      let m; const spans = [];
      while ((m = hetRe.exec(t))) spans.push({ i: m.index, end: hetRe.lastIndex, n: m[1] ? +m[1] : /pos|ph/.test(m[0]) ? 50 : 100 });
      for (const sp2 of spans) {
        const rest = t.slice(sp2.end);
        const w = words.find((x) => x.g && x.g.type === "rec" && rest.startsWith(x.w) && /^[\s,]/.test(rest.slice(x.w.length)));
        if (w) { set(w.g, sp2.n >= 100 ? "het" : sp2.n >= 60 ? "66" : "50"); t = t.slice(0, sp2.i) + " ".repeat(sp2.end - sp2.i + w.w.length) + t.slice(sp2.end + w.w.length); }
      }
      for (const w of words) {
        const re = new RegExp(`(^|[\\s,])${w.w.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")}(?=[\\s,])`, "g");
        if (!re.test(t)) continue;
        t = t.replace(re, "$1 ");
        if (w.combo) { w.combo.need.forEach((tok) => { if (tok.startsWith("@")) { unknown.push(`${w.combo.name} (Pick The Albino Strain)`); return; } tok.split("+").forEach((part) => { const [id, c] = part.split(":"); const g = geneOf(sp, id); if (g) set(g, g.type === "rec" ? (asHet ? "het" : "vis") : c === "2" ? "2" : "1"); }); }); continue; }
        set(w.g, w.g.type === "rec" ? (asHet ? "het" : "vis") : w.two ? "2" : "1");
      }
      t.split(",").map((x) => x.replace(/\d+\s*%/g, " ").replace(/\b(normal|wild type|wildtype|hets?|pos|possible|ph)\b/g, " ").trim()).filter((x) => x.length > 1).forEach((x) => unknown.push(x.replace(/\b\w/g, (c) => c.toUpperCase())));
    };
    take(morph, false); take(hets, true);
    return { picks, unknown: [...new Set(unknown)] };
  }
  // "Pastel Het Clown" for the picks
  function describe(sp, picks) {
    const S = SPECIES[sp]; if (!S) return "";
    const vis = [], het = [];
    S.genes.forEach((g) => {
      const st = (picks || {})[g.id]; if (!st) return;
      if (g.type === "rec") { if (st === "vis") vis.push(shortName(g)); else het.push(st === "het" ? `Het ${shortName(g)}` : `${st}% Possible Het ${shortName(g)}`); }
      else vis.push(st === "2" ? superLabel(g) : shortName(g));
    });
    return vis.concat(het).join(" ") || "Normal";
  }
  return { SPECIES, BP, LEO, COMBOS, STATES, statesFor, geneOf, speciesOf, genotypes, gametes, cross, pair, readMorph, describe, oneIn, pct, nameOf };
});
