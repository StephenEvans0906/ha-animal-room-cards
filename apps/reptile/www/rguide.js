// Reptile Room app: the care guide's rules (pure; no DOM, no saving). The species list is rguide-data.js (window.
// REPTILE_GUIDE), loaded only when the guide is first needed (rapp.js loadGuide). search() for the guide screen and the
// picker, match() for "Is this the right species?" under what was typed, fill() for the targets a species gives an
// animal (the keeper can edit every one after). Units are the stored ones: °F, inches, days, % of body weight.
// Tests: test/test1020.js-test1022.js.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileGuide = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  let DATA = null;
  const base = () => {
    if (DATA) return DATA;
    let d = root && root.REPTILE_GUIDE;
    if (!d && typeof require === "function") { try { d = require("./rguide-data.js"); } catch (e) { d = null; } }
    if (Array.isArray(d)) DATA = d;
    return DATA || [];
  };
  // the keeper's own species (Your Own Species, rapp.js: window.REPTILE_OWN, entries with these same keys and own: true)
  // come after the built-in ones, so search, the species pages, fill, compare and share treat them the same
  let OWNREF = null, ALL = null;
  const data = () => {
    const b = base(), o = root && Array.isArray(root.REPTILE_OWN) ? root.REPTILE_OWN : null;
    if (!o || !o.length || !b.length) return b;
    if (o !== OWNREF || !ALL || ALL.length !== b.length + o.length) { OWNREF = o; ALL = b.concat(o); }
    return ALL;
  };
  const ready = () => base().length > 0;
  // words that say how many, which sex, age or morph, not which species ("Female Pastel Ball Python Hatchling")
  const GENERIC = new Set(["male", "female", "baby", "babies", "hatchling", "hatchlings", "juvenile", "juvie", "adult", "subadult", "sub", "pair", "trio", "group", "colony", "breeder", "young", "cb", "wc", "ch", "captive", "bred", "het", "hets", "poss", "possible", "normal", "wild", "type", "morph", "the", "a", "an", "of", "and", "my", "pet", "s"]);
  const strip = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const sing = (w) => (w.length > 3 && /[^su]s$/.test(w) && !/(is|us|ss)$/.test(w) ? w.slice(0, -1) : /ies$/.test(w) && w.length > 4 ? w.slice(0, -3) + "y" : w);
  const tokens = (s) => strip(s).toLowerCase().replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map(sing);
  const key = (s) => tokens(s).join(" ");
  // every name a species answers to: common name, other names, scientific name
  const namesOf = (e) => [e.n, ...(e.syn || []), e.sci].filter(Boolean);
  const byId = (id) => data().find((e) => e.id === id) || null;

  // score how well a typed text names a species (0 = not at all)
  function score(e, q) {
    const qk = key(q); if (!qk) return 0;
    const qt = qk.split(" ").filter((w) => !GENERIC.has(w));
    let best = 0;
    for (const nm of namesOf(e)) {
      const nk = key(nm); if (!nk) continue;
      if (nk === qk) return 100;
      const nt = nk.split(" ");
      if (qt.length && qt.join(" ") === nk) best = Math.max(best, 95);
      // every word of the name is in what was typed ("Pastel Ball Python" → Ball Python): more words is better
      if (nt.every((w) => qt.includes(w))) best = Math.max(best, 60 + nt.length * 5 - Math.max(0, qt.length - nt.length));
      // what was typed starts the name, for the search box ("ball py")
      if (nk.startsWith(qk) && qk.length >= 2) best = Math.max(best, 55 + Math.min(20, qk.length));
      if (qt.length && qt.every((w) => nt.some((x) => x.startsWith(w))) && qt.join("").length >= 3) best = Math.max(best, 40 + qt.length * 4);
    }
    return best;
  }
  // the guide screen and the picker: best first; an empty query lists everything by name
  function search(q, opts = {}) {
    const g = opts.group || "";
    const all = data().filter((e) => !g || e.g === g);
    if (!String(q || "").trim()) return all.slice().sort((a, b) => a.n.localeCompare(b.n)).slice(0, opts.limit || 400);
    // (a tie goes to the keeper's own species: they added it to be found, as in Siphon's guide, test4700)
    return all.map((e) => ({ e, s: score(e, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || (b.e.own ? 1 : 0) - (a.e.own ? 1 : 0) || a.e.n.localeCompare(b.e.n)).slice(0, opts.limit || 30).map((x) => x.e);
  }
  // "Is this the right species?": the one species a typed name most likely means, or null when it's unclear
  function match(q) {
    const r = data().map((e) => ({ e, s: score(e, q) })).filter((x) => x.s >= 60).sort((a, b) => b.s - a.s);
    if (!r.length) return null;
    if (r.length > 1 && r[1].s === r[0].s && r[0].s < 100) return null; // two equally good: let the keeper pick
    return { entry: r[0].e, exact: r[0].s >= 95 };
  }
  const STAGES = [["baby", "Hatchling"], ["juv", "Juvenile"], ["adult", "Adult"]];
  const mid = (r) => (Array.isArray(r) ? Math.round((+r[0] + +r[1]) / 2) : null);
  const pair = (r) => (Array.isArray(r) && r.length === 2 && isFinite(r[0]) && isFinite(r[1]) ? [+r[0], +r[1]] : null);
  // what picking a species fills in on an animal (all editable): species name, guide id, group, feeding interval for its
  // life stage, prey size rule (snakes), the temperature / humidity targets (the same tgt keys the dashboard card reads)
  function fill(e, stage = "adult") {
    if (!e) return null;
    const st = STAGES.some((s) => s[0] === stage) ? stage : "adult";
    const f = e.feed && pair(e.feed[st]);
    const tgt = { tDay: pair(e.day), tNight: pair(e.night), rhDay: pair(e.rh), rhNight: pair(e.rhN), bask: pair(e.bask) };
    if (e.water) tgt.water = pair(e.water);
    Object.keys(tgt).forEach((k) => { if (!tgt[k]) delete tgt[k]; });
    const out = { species: e.n, guide: e.id, group: e.g, stage: st, tgt };
    if (f) out.feedDays = mid(f);
    if (e.prey) { const p = pair(st === "adult" ? e.prey.adult : e.prey.grow); if (p) out.preyPct = p; }
    return out;
  }
  // the card's lines, ready to show (Title Case labels; values in US units)
  const rng = (r, u = "") => (pair(r) ? (r[0] === r[1] ? `${r[0]}${u}` : `${r[0]}–${r[1]}${u}`) : "");
  const days = (r) => (pair(r) ? (r[0] === 1 && r[1] === 1 ? "Daily" : `Every ${rng(r)} ${r[1] === 1 ? "Day" : "Days"}`) : "");
  // a value not confirmed in two sources: "About" reads only before a number ("About 75–85 °F", "About Every 5–7 Days");
  // a word value says it after ("Daily (Approximate)"); "None Needed" / "Fully Aquatic" are never marked
  const unconf = (e, f, v) => (v && v !== "—" && f && (e.unc || []).includes(f) && !/^(None Needed|Fully Aquatic)$/.test(v) ? (/^(\d|Every )/.test(v) ? `About ${v}` : `${v} (Approximate)`) : v);
  function card(e) {
    if (!e) return [];
    const size = pair(e.len) ? `${rng(e.len)} in${e.lenU === "svl" ? " (Snout To Vent)" : e.lenU === "shell" ? " (Shell)" : ""}` : "";
    const rows = [["Group", [e.g, e.hab].filter(Boolean).join(" · ")], ["Day Temp", rng(e.day, " °F")], ["Night Temp", rng(e.night, " °F")], ["Basking Spot", e.bask ? rng(e.bask, " °F") : e.own ? "" : "None Needed"], e.water ? ["Water Temp", rng(e.water, " °F")] : null,
      ["Humidity Day", e.rh ? rng(e.rh, "%") : e.own ? "" : "Fully Aquatic"], ["Humidity Night", e.rhN ? rng(e.rhN, "%") : ""], ["Adult Size", size], ["Lifespan", pair(e.life) ? `${rng(e.life)} Years` : ""], ["Diet", e.diet],
      ...(e.feed ? STAGES.map(([k, t]) => [`Feeding (${t})`, days(e.feed[k])]) : []),
      e.prey && pair(e.prey.grow) && pair(e.prey.adult) ? ["Prey Size", `${rng(e.prey.grow, "%")} Of Body Weight Growing, ${rng(e.prey.adult, "%")} Adult`] : null,
      ["UVB", `${e.uvb || ""}${e.zone ? ` (Ferguson Zone ${e.zone})` : ""}`], ["Enclosure", e.encl ? `${e.encl} Minimum` : ""], ["Temperament", e.temp], ["Level", e.lvl]];
    const field = (k) => ({ "Day Temp": "day", "Night Temp": "night", "Basking Spot": "bask", "Humidity Day": "rh", "Humidity Night": "rhN", "Adult Size": "len", "Lifespan": "life", "Water Temp": "water", "Enclosure": "encl", "UVB": "uvb", "Diet": "diet" }[k] || (/^Feeding \(/.test(k) ? "feed" : ""));
    return rows.filter((r) => r && r[1]).map(([k, v]) => [k, unconf(e, field(k), v)]);
  }
  // where each entry's values come from: e.src is ["rf:ball-python-care-guide", "rdb:genus=Python&species=regius", …]
  // (short key + the page's own path), e.checked the month it was last checked ("2026-12")
  const SRC = { rf: ["ReptiFiles", "https://reptifiles.com/", "/"], rdb: ["Reptile Database", "https://reptile-database.reptarium.cz/species?", ""], aw: ["AmphibiaWeb", "https://amphibiaweb.org/species/", ""], tt: ["Tortoise Trust", "https://www.tortoisetrust.org/", ""], wp: ["Wikipedia", "https://en.wikipedia.org/wiki/", ""], rm: ["Reptiles Magazine", "https://reptilesmagazine.com/", "/"], jf: ["Josh's Frogs", "https://joshsfrogs.com/", ""], rc: ["Reptile Centre", "https://www.reptilecentre.com/", ""], bw: ["Backwater Reptiles", "https://www.backwaterreptiles.com/", ".html"], la: ["LiveAquaria", "https://www.liveaquaria.com/", ""], ca: ["Chameleon Academy", "https://chameleonacademy.com/", "/"], cc: ["Caudata Culture", "https://www.caudata.org/cc/species/", ""], atp: ["Austin's Turtle Page", "https://www.austinsturtlepage.com/", ""], an: ["Melissa Kaplan's Herp Care", "https://www.anapsid.org/", ".html"] };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function sources(e) {
    return ((e && e.src) || []).map((s) => { const i = String(s).indexOf(":"), k = String(s).slice(0, i), p = String(s).slice(i + 1), d = SRC[k]; return d && p ? { key: k, name: d[0], url: d[1] + p.replace(/^\/+|\/+$/g, "") + d[2] } : null; }).filter(Boolean);
  }
  // "Sources: ReptiFiles, Reptile Database · Checked Dec 2026"
  function sourceLine(e) {
    const names = [...new Set(sources(e).map((s) => s.name))];
    const m = /^(\d{4})-(\d{2})$/.exec((e && e.checked) || "");
    const when = m && +m[2] >= 1 && +m[2] <= 12 ? `Checked ${MONTHS[+m[2] - 1]} ${m[1]}` : "";
    return [names.length ? `Sources: ${names.join(", ")}` : "", when].filter(Boolean).join(" · ");
  }
  const GROUPS = ["Snake", "Lizard", "Gecko", "Chameleon", "Turtle", "Tortoise", "Frog", "Salamander", "Caecilian"];

  // "Can Share An Enclosure?": read from the entry's own words (note, temperament, enclosure), else a careful line for its
  // group. kind: "alone" | "group" | "pairs" | "unknown". Never says two different species can share. Test: test1298.js.
  const sentences = (s) => (String(s || "").match(/[^.!?]+[.!?]*/g) || []).map((x) => x.trim()).filter(Boolean);
  const ALONE = /\b(house[sd]? (it )?alone|kept alone|keep (it )?alone|one per enclosure|solitary|singly)\b/i;
  const ONE_MALE = /\bone male per\b/i;
  const CAUTION = /\b(cannibal\w*|eat other snakes|eats anything that fits|territori\w*|bull(y|ies)|males may fight|fight|squabble|aggressive toward other)\b/i;
  const GROUPISH = /\b(groups?|colony|social|per extra)\b/i;
  const PAIRISH = /\bpair\b/i;
  const SOLO_LINE = {
    Snake: "Snakes are best housed one per enclosure: sharing adds stress, feeding fights and the risk of one eating the other.",
    Lizard: "Most lizards are housed one per enclosure, since males are often territorial and sharing adds stress.",
    Gecko: "Most geckos are housed one per enclosure, since males are often territorial and sharing adds stress.",
    Chameleon: "Chameleons are housed one per enclosure, since sharing adds stress.",
    Turtle: "Most keepers house one per enclosure, since sharing can lead to bullying and competition for food.",
    Tortoise: "Most keepers house one per enclosure, since sharing can lead to bullying and competition for food.",
  };
  const SEP = "Keep species separate.";
  function share(e) {
    if (!e) return { kind: "unknown", title: "No Grouping Note", reason: "This species isn't in the guide." };
    const said = [...sentences(e.note), ...sentences(e.temp)];
    const pick = (re) => said.filter((s) => re.test(s));
    const both = (list) => [...new Set(list)].join(" ");
    const alone = pick(ALONE), oneMale = pick(ONE_MALE), caution = pick(CAUTION);
    const encl = String(e.encl || "");
    if (alone.length) return { kind: "alone", title: "Best Kept Alone", reason: both([...alone, ...caution]) };
    if (oneMale.length) return { kind: "alone", title: "One Male Per Enclosure", reason: both([...oneMale, ...caution, SEP]) };
    const grp = pick(GROUPISH), pr = pick(PAIRISH), enclGroup = GROUPISH.test(encl) ? [`Enclosure: ${encl}.`] : [];
    if (grp.length || enclGroup.length) return { kind: "group", title: "Can Live In A Group", reason: both([...grp, ...pr, ...enclGroup, ...caution, SEP]) };
    if (pr.length) return { kind: "pairs", title: "Can Live As A Pair", reason: both([...pr, ...caution, SEP]) };
    if (SOLO_LINE[e.g]) return { kind: "alone", title: "Best Kept Alone", reason: both([...caution, SOLO_LINE[e.g]]) };
    if (caution.length) return { kind: "alone", title: "Best Kept Alone", reason: both(caution) };
    return { kind: "unknown", title: "No Grouping Note", reason: `This guide has no note on keeping more than one together. ${SEP} Check a care sheet for this species before adding a second.` };
  }

  // Compare 2 Species: the same rows for both, a differs flag per row, and for ranges the overlap (or "No Overlap").
  // Test: test1299.js.
  function overlap(a, b, u) {
    const x = pair(a), y = pair(b); if (!x || !y) return "";
    const lo = Math.max(x[0], y[0]), hi = Math.min(x[1], y[1]);
    return lo > hi ? "No Overlap" : `Overlap ${rng([lo, hi], u)}`;
  }
  function compare(a, b) {
    if (!a || !b) return [];
    const size = (e) => (pair(e.len) ? `${rng(e.len)} in${e.lenU === "svl" ? " (Snout To Vent)" : e.lenU === "shell" ? " (Shell)" : ""}` : "");
    const uvb = (e) => `${e.uvb || ""}${e.zone ? ` (Ferguson Zone ${e.zone})` : ""}`;
    // (k: the field whose "About" marks apply, as on the species page)
    const R = (label, f, ov, k) => {
      const ra = f(a) || "—", rb = f(b) || "—"; // (differs: the values themselves, whatever their marks)
      return { label, a: unconf(a, k, ra), b: unconf(b, k, rb), differs: ra !== rb, overlap: ov ? ov() : "" };
    };
    return [
      R("Group", (e) => [e.g, e.hab].filter(Boolean).join(" · ")),
      R("Day Temp", (e) => rng(e.day, " °F"), () => overlap(a.day, b.day, " °F"), "day"),
      R("Night Temp", (e) => rng(e.night, " °F"), () => overlap(a.night, b.night, " °F"), "night"),
      R("Basking", (e) => (e.bask ? rng(e.bask, " °F") : e.own ? "" : "None Needed"), () => overlap(a.bask, b.bask, " °F"), "bask"),
      R("Humidity", (e) => (e.rh ? rng(e.rh, "%") : e.own ? "" : "Fully Aquatic"), () => overlap(a.rh, b.rh, "%"), "rh"),
      R("Adult Size", size, () => (a.lenU === b.lenU ? overlap(a.len, b.len, " in") : ""), "len"),
      R("Enclosure Minimum", (e) => e.encl || "", null, "encl"),
      R("Diet", (e) => e.diet || "", null, "diet"),
      R("Feeding (Adult)", (e) => (e.feed ? days(e.feed.adult) : ""), null, "feed"),
      R("Temperament", (e) => e.temp || ""),
      R("Level", (e) => e.lvl || ""),
      R("Lifespan", (e) => (pair(e.life) ? `${rng(e.life)} Years` : ""), () => overlap(a.life, b.life, " Years"), "life"),
      R("UVB", uvb, null, "uvb"),
    ];
  }

  // the Care Guide home: "Your Animals" (active animals' linked species with their names) and "Recently Viewed"
  // (ids, newest first, no repeats, last 10). Test: test1300.js.
  function yours(animals) {
    const by = new Map();
    for (const a of animals || []) {
      const e = a && a.guide && byId(a.guide); if (!e) continue;
      if (!by.has(e.id)) by.set(e.id, { e, names: [] });
      by.get(e.id).names.push(a.name);
    }
    return [...by.values()].sort((x, y) => x.e.n.localeCompare(y.e.n));
  }
  const RECENT_MAX = 10;
  function recentAdd(list, id) {
    if (!id) return (list || []).slice(0, RECENT_MAX);
    return [id, ...(Array.isArray(list) ? list : []).filter((x) => x !== id && typeof x === "string")].slice(0, RECENT_MAX);
  }
  return { data, base, ready, byId, search, match, fill, card, score, key, STAGES, GROUPS, SRC, sources, sourceLine, rng, days, share, compare, overlap, yours, recentAdd, RECENT_MAX, _reset: () => { DATA = null; ALL = null; OWNREF = null; } };
});
