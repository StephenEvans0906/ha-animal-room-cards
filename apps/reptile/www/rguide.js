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
  const data = () => {
    if (DATA) return DATA;
    let d = root && root.REPTILE_GUIDE;
    if (!d && typeof require === "function") { try { d = require("./rguide-data.js"); } catch (e) { d = null; } }
    if (Array.isArray(d)) DATA = d;
    return DATA || [];
  };
  const ready = () => data().length > 0;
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
    return all.map((e) => ({ e, s: score(e, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.e.n.localeCompare(b.e.n)).slice(0, opts.limit || 30).map((x) => x.e);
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
  function card(e) {
    if (!e) return [];
    const size = pair(e.len) ? `${rng(e.len)} in${e.lenU === "svl" ? " (Snout To Vent)" : e.lenU === "shell" ? " (Shell)" : ""}` : "";
    const rows = [["Group", [e.g, e.hab].filter(Boolean).join(" · ")], ["Day Temp", rng(e.day, " °F")], ["Night Temp", rng(e.night, " °F")], ["Basking Spot", e.bask ? rng(e.bask, " °F") : "None Needed"], e.water ? ["Water Temp", rng(e.water, " °F")] : null,
      ["Humidity Day", e.rh ? rng(e.rh, "%") : "Fully Aquatic"], ["Humidity Night", e.rhN ? rng(e.rhN, "%") : ""], ["Adult Size", size], ["Lifespan", pair(e.life) ? `${rng(e.life)} Years` : ""], ["Diet", e.diet],
      ...(e.feed ? STAGES.map(([k, t]) => [`Feeding (${t})`, days(e.feed[k])]) : []),
      e.prey ? ["Prey Size", `${rng(e.prey.grow, "%")} Of Body Weight Growing, ${rng(e.prey.adult, "%")} Adult`] : null,
      ["UVB", `${e.uvb || ""}${e.zone ? ` (Ferguson Zone ${e.zone})` : ""}`], ["Enclosure", e.encl ? `${e.encl} Minimum` : ""], ["Temperament", e.temp], ["Level", e.lvl]];
    const field = (k) => ({ "Day Temp": "day", "Night Temp": "night", "Basking Spot": "bask", "Humidity Day": "rh", "Humidity Night": "rhN", "Adult Size": "len", "Lifespan": "life", "Water Temp": "water", "Enclosure": "encl", "UVB": "uvb", "Diet": "diet" }[k] || (/^Feeding \(/.test(k) ? "feed" : ""));
    // "About" reads only before a number ("About 75–85 °F", "About Every 5–7 Days"); a word value says it after ("Daily (Approximate)")
    const about = (v) => (/^(\d|Every )/.test(v) ? `About ${v}` : `${v} (Approximate)`);
    return rows.filter((r) => r && r[1]).map(([k, v]) => [k, (e.unc || []).includes(field(k)) && !/^(None Needed|Fully Aquatic)$/.test(v) ? about(v) : v]);
  }
  // where each entry's values come from: e.src is ["rf:ball-python-care-guide", "rdb:genus=Python&species=regius", …]
  // (short key + the page's own path), e.checked the month it was last checked ("2026-12")
  const SRC = { rf: ["ReptiFiles", "https://reptifiles.com/", "/"], rdb: ["Reptile Database", "https://reptile-database.reptarium.cz/species?", ""], aw: ["AmphibiaWeb", "https://amphibiaweb.org/species/", ""], tt: ["Tortoise Trust", "https://www.tortoisetrust.org/", ""], wp: ["Wikipedia", "https://en.wikipedia.org/wiki/", ""], rm: ["Reptiles Magazine", "https://www.reptilesmagazine.com/", ""] };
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
  return { data, ready, byId, search, match, fill, card, score, key, STAGES, GROUPS, SRC, sources, sourceLine, rng, days, _reset: () => { DATA = null; } };
});
