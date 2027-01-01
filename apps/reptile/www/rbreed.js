// Corkbark (the Reptile Room app): breeding, the model. Pure functions over ReptileModel's model (its animals and log):
// pairings (Paired, Lock Observed, Ovulation, Pre-lay Shed, Gravid), clutches of eggs (laid date, mother and father, egg
// count, good vs slugs, incubator, method, candling, losses, hatches), live births (neonates instead of eggs), the hatch
// window and countdown, hatchlings waiting to become animals, and seasons with their hatch rate. Nothing here writes;
// rbreedui.js makes the records through ReptileLogic. Every record is an ordinary todo.reptile_log entry on the mother
// (animalId), so backups and the owner's Home Assistant sync carry them whole, with no new list:
//   pair / lock / ovul / preshed / gravid  {mateId?, what?: the male's name}
//   clutch  {count: eggs laid, good?, slugs?, mateId?, what?: the father's name, incName?, incF?, incRh?, method?, expect?}
//   birth   {count: born alive, still?: stillborn, slugs?, mateId?, what?}
//   candle  {clutchId, good?, slugs?}   eggloss {clutchId, count}   hatch {clutchId, count}
// A hatchling made into an animal carries {clutchId, dam, sire, hatched} on its own record.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileBreed = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const RMOD = () => (typeof window !== "undefined" && window.ReptileModel) || require("./rmodel.js");
  const DAY = 86400000;
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const realDate = (v) => RMOD().realDate(v);
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  const addDays = (s, n) => new Date(dnum(s) + n * DAY).toISOString().slice(0, 10);
  const between = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const int = (v) => (v == null || v === "" || typeof v === "boolean" || !isFinite(+v) ? null : Math.max(0, Math.trunc(+v)));
  // one reader per value (D9): the model's, so a value never reads in one screen and not in another
  const num = (v) => RMOD().num(v);
  const txt = (v) => (typeof v === "string" ? v.trim() : "");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const md = (s) => { const [, m, d] = s.split("-").map(Number); return `${MONTHS[m - 1]} ${d}`; };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

  const PAIRING = ["pair", "lock", "ovul", "preshed", "gravid"];
  const GRAVID = ["ovul", "preshed", "gravid"];
  const LITTER = ["clutch", "birth"];
  const UPDATES = ["candle", "eggloss", "hatch"];
  const TYPES = PAIRING.concat(LITTER, UPDATES);
  const LABEL = { pair: "Paired", lock: "Lock Observed", ovul: "Ovulation", preshed: "Pre-lay Shed", gravid: "Gravid", clutch: "Clutch Laid", birth: "Live Birth", candle: "Candled", eggloss: "Egg Loss", hatch: "Hatched" };
  // Ovulation and Pre-lay Shed are snake signs
  const SNAKE_ONLY = ["ovul", "preshed"];
  // incubation methods offered as one-tap picks (anything else can be typed)
  const METHODS = ["Vermiculite", "Perlite", "Spawn Free", "HatchRite", "Sphagnum Moss"];
  const WINDOW_SOON = 7; // "Hatching Soon": the last week before the window opens, and while it's open

  // live-bearers: boas, anacondas, garter and water snakes, most vipers, blue-tongued and prehensile-tailed skinks,
  // Jackson's chameleons… (a first guess for the Eggs / Live Birth pick: the keeper can always change it)
  const LIVE = /\bboas?\b|boa constrictor|anaconda|rainbow boa|tree boa|sand boa|rosy boa|rubber boa|dumeril|garter|ribbon snake|water snake|brown snake|dekay|rattlesnake|copperhead|cottonmouth|moccasin|viper|blue[- ]?tongue|tiliqua|solomon|prehensile|corucia|monkey[- ]tail|shingleback|egernia|cunningham|jackson'?s? chameleon|trioceros jacksonii|\beunectes\b|\bepicrates\b|\bcorallus\b|\bcandoia\b|\bcharina\b|\blichanura\b|\beryx\b|\bthamnophis\b|\bnerodia\b|\bcrotalus\b|\bagkistrodon\b|xenosaurus|night lizard|alligator lizard|slow worm|anguis|fire salamander|salamandra|caecilian/i;
  const liveGuess = (a) => !!a && LIVE.test(`${a.species || ""} ${a.morph || ""}`);

  // the guide's incubation data, if an entry has any: inc: {days: [min, max], f?: [lo, hi] (°F)} (or a bare [min, max]),
  // or {byTemp: [{f: [lo, hi], days: [min, max]}, …]} when the time depends on the temperature (leopard geckos…).
  // "inc" in the entry's unc: one source only, so every label says "About".
  const pair2 = (r) => (Array.isArray(r) && r.length === 2 && num(r[0]) != null && num(r[1]) != null && +r[0] > 0 && +r[0] <= +r[1] ? [+r[0], +r[1]] : null);
  function incOf(e) {
    const v = e && e.inc;
    if (!v) return null;
    const about = Array.isArray(e.unc) && e.unc.includes("inc");
    if (pair2(v)) return { days: pair2(v), f: null, bands: null, about };
    if (typeof v !== "object") return null;
    const bands = Array.isArray(v.byTemp) ? v.byTemp.map((b) => ({ f: pair2(b && b.f), days: pair2(b && b.days) })).filter((b) => b.f && b.days).sort((x, y) => x.f[0] - y.f[0]) : [];
    if (bands.length) return { days: [Math.min(...bands.map((b) => b.days[0])), Math.max(...bands.map((b) => b.days[1]))], f: null, bands, about };
    return pair2(v.days) ? { days: pair2(v.days), f: pair2(v.f), bands: null, about } : null;
  }
  // species whose incubation temperature sets the hatchlings' sex (said on the clutch page while eggs incubate; E18 #9)
  const TSD = {
    "leopard-gecko": "Incubation temperature decides a leopard gecko's sex: about 80°F gives mostly females, about 90°F mostly males, and the temperatures between a mix.",
    "bearded-dragon": "Bearded dragons have sex chromosomes, but incubating warmer than about 90°F can turn genetic males into females.",
  };
  const tsdOf = (guideId) => TSD[guideId] || "";
  const fmtF = (f) => (f[0] === f[1] ? `${f[0]}°F` : `${f[0]}–${f[1]}°F`);
  const fmtDays = (d) => `${d[0] === d[1] ? d[0] : `${d[0]}–${d[1]}`} Days`;
  // the hatch window for a clutch: from the guide (the band holding the incubator's temperature when it depends on it, the
  // nearest band, marked "About", when the temperature is outside every band), else the keeper's own expected date, else
  // none. {kind: guide | temp | near | wide | manual | none, from, to, days, label}
  function hatchWindow(c, inc) {
    if (!c || !realDate(c.laid)) return { kind: "none" };
    if (inc) {
      let days = inc.days, kind = "guide", label = inc.f ? `At ${fmtF(inc.f)}: ${fmtDays(days)}` : fmtDays(days), about = inc.about, outside = "";
      // (an incubator temperature outside the guide's band says so: the window is only a rough guide then; R5 finding 13)
      const tIn = num(c.incF), warn = (t) => `${Math.round(t * 10) / 10}°F Is Outside The Guide's Range`;
      if (!inc.bands && inc.f && tIn != null && (tIn < inc.f[0] || tIn > inc.f[1])) { about = true; outside = warn(tIn); }
      if (inc.bands) {
        const t = num(c.incF);
        if (t == null) { kind = "wide"; label = `${fmtDays(days)} (Depends On The Temperature)`; }
        else {
          let b = inc.bands.find((x) => t >= x.f[0] && t <= x.f[1]);
          // (between two bands, 81.5°F between 79–81 and 82–85: inside the guide's range, the window spans both; E18 #9)
          const lo = inc.bands.filter((x) => x.f[1] < t).pop(), hi = inc.bands.find((x) => x.f[0] > t);
          if (!b && lo && hi) {
            days = [Math.min(lo.days[0], hi.days[0]), Math.max(lo.days[1], hi.days[1])];
            return { kind: "temp", days, from: addDays(c.laid, days[0]), to: addDays(c.laid, days[1]), label: `About ${fmtDays(days)} · ${Math.round(t * 10) / 10}°F Is Between ${fmtF(lo.f)} And ${fmtF(hi.f)}`, about: true };
          }
          if (b) kind = "temp";
          else { kind = "near"; about = true; b = inc.bands.reduce((best, x) => { const dist = Math.min(Math.abs(t - x.f[0]), Math.abs(t - x.f[1])); return !best || dist < best.dist ? { x, dist } : best; }, null).x; }
          days = b.days; label = `At ${fmtF(b.f)}: ${fmtDays(days)}`; if (kind === "near") outside = warn(t);
        }
      }
      return { kind, days, from: addDays(c.laid, days[0]), to: addDays(c.laid, days[1]), label: (about ? "About " : "") + label + (outside ? ` · ${outside}` : ""), about: !!about, ...(outside ? { outside: true } : {}) };
    }
    if (realDate(c.expect)) return { kind: "manual", from: c.expect, to: c.expect, days: null, label: "Your Expected Date" };
    return { kind: "none" };
  }
  // what the countdown says on Today and the clutch page while eggs are incubating
  function countdown(c, w, today) {
    const day = Math.max(1, between(c.laid, today) + 1), out = { day, soon: false, late: false, text: "", sub: `Day ${day} Of Incubation` };
    if (!w || w.kind === "none") { out.text = `Incubating: Day ${day}`; out.sub = "Typical Range Unknown"; return out; }
    const toFrom = between(today, w.from), toTo = between(today, w.to), one = w.from === w.to;
    const when = (n) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} Days`);
    if (toTo < 0) { out.late = true; out.text = one ? `${plural(-toTo, "Day")} Past The Expected Date` : `${plural(-toTo, "Day")} Past The Hatch Window`; }
    else if (toFrom <= 0) { out.soon = true; out.text = one ? "Hatching Soon: Expected Today" : `Hatching Soon: Window Open, Closes ${when(toTo)}`; }
    else if (toFrom <= WINDOW_SOON) { out.soon = true; out.text = one ? `Hatching Soon: Expected ${when(toFrom)}` : `Hatching Soon: Window Opens ${when(toFrom)}`; }
    else out.text = one ? `Hatch Expected ${when(toFrom)}` : `Hatch In ${toFrom}–${toTo} Days`;
    out.toFrom = toFrom; out.toTo = toTo;
    return out;
  }
  // the eggs' numbers after every update: good and slugs from the newest candling that gives them, losses and hatches added
  function eggCounts(laid, updates) {
    const eggs = int(laid.count) || 0;
    let slugs = int(laid.slugs), good = int(laid.good);
    if (good == null) good = Math.max(0, eggs - (slugs || 0));
    if (slugs == null) slugs = Math.max(0, eggs - good);
    let lost = 0, hatched = 0;
    updates.forEach((u) => {
      const d = u.d;
      if (d.type === "candle") { const g = int(d.good), s = int(d.slugs); if (g != null) { good = g; if (s == null) slugs = Math.max(0, eggs - g); } if (s != null) { slugs = s; if (g == null) good = Math.max(0, eggs - s); } }
      if (d.type === "eggloss") lost += int(d.count) || 0;
      if (d.type === "hatch") hatched += int(d.count) || 0;
    });
    good = Math.min(good, eggs);
    return { eggs, good, slugs: Math.min(slugs, eggs), lost, hatched, left: Math.max(0, good - hatched - lost) };
  }
  // the next free "Hatchling #N" names (case ignored), starting after this clutch's own count
  function hatchlingNames(n, start, taken) {
    const used = new Set([...taken].map((x) => String(x).toLowerCase())), out = [];
    for (let i = Math.max(1, start); out.length < n; i++) { const nm = `Hatchling #${i}`; if (!used.has(nm.toLowerCase())) { out.push(nm); used.add(nm.toLowerCase()); } }
    return out;
  }
  // the animal an entry names: its id (mateId) if that animal is still here, else the name typed (what), matched whole
  const who = (m, id, name) => (id && m.byId[id] ? m.byId[id] : name ? m.animals.find((a) => a.name.toLowerCase() === String(name).trim().toLowerCase()) || null : null);

  // m: ReptileModel.build's model. opts: {today, guide: (guideId) => entry | null}
  function build(m, opts = {}) {
    const today = opts.today || m.today, guide = opts.guide || (() => null);
    const logs = m.logs.filter((l) => TYPES.includes(l.d.type));
    const kids = Object.create(null);
    m.animals.forEach((a) => { if (a.clutchId) (kids[a.clutchId] = kids[a.clutchId] || []).push(a); });
    // the mother of an entry: its animal, unless that's a male and the mate is named (an old Paired logged on the male)
    const damOf = (l) => {
      const a = m.byId[l.d.animalId];
      if (a && /^m/i.test(a.sex || "") && PAIRING.includes(l.d.type)) { const f = who(m, l.d.mateId, l.d.what); if (f && f.id !== a.id) return { dam: f, sire: a }; }
      return { dam: a || null, sire: who(m, l.d.mateId, l.d.what) };
    };
    // litters (clutches and births), each with its updates (by clutchId; an old Hatched with none goes to that
    // mother's newest clutch laid on or before it)
    const litters = logs.filter((l) => LITTER.includes(l.d.type) && l.d.animalId);
    const byId = Object.create(null); litters.forEach((l) => { byId[l.d.id] = l; });
    const ups = Object.create(null);
    logs.filter((l) => UPDATES.includes(l.d.type)).forEach((u) => {
      let c = u.d.clutchId && byId[u.d.clutchId];
      if (!c && !u.d.clutchId && u.d.type === "hatch") c = litters.filter((l) => l.d.type === "clutch" && l.d.animalId === u.d.animalId && l.d.date <= u.d.date).pop();
      if (c) (ups[c.d.id] = ups[c.d.id] || []).push(u);
    });
    // a litter with no father written down: the male of her last pairing before it (since the litter before), if any
    const pairedBefore = (l) => {
      const prev = litters.filter((x) => x !== l && x.d.animalId === l.d.animalId && x.d.date < l.d.date).map((x) => x.d.date).sort().pop() || "";
      const p = logs.filter((x) => (x.d.type === "pair" || x.d.type === "lock") && x.d.date <= l.d.date && x.d.date > prev && damOf(x).dam && damOf(x).dam.id === l.d.animalId).pop();
      if (!p) return null;
      const s = damOf(p).sire; return s ? { id: s.id, name: s.name } : txt(p.d.what) ? { id: "", name: txt(p.d.what) } : null;
    };
    const clutches = litters.map((l) => {
      const d = l.d, { dam } = damOf(l), mine = ups[d.id] || [], birth = d.type === "birth";
      let { sire } = damOf(l);
      const guess = !sire && !txt(d.what) ? pairedBefore(l) : null;
      if (guess && guess.id) sire = m.byId[guess.id];
      const made = (kids[d.id] || []).slice().sort((a, b) => (a.hatchNo || 0) - (b.hatchNo || 0) || a.name.localeCompare(b.name));
      let n;
      if (birth) { const alive = int(d.count) || 0, still = int(d.still) || 0, slugs = int(d.slugs) || 0; n = { eggs: alive + still + slugs, good: alive + still, slugs, lost: still, hatched: alive, left: 0, alive, still }; }
      else n = eggCounts(d, mine);
      const hatches = mine.filter((u) => u.d.type === "hatch" && realDate(u.d.date)).map((u) => u.d.date).sort();
      const c = {
        id: d.id, uid: l.uid, kind: birth ? "birth" : "eggs", laid: d.date, season: (d.date || "").slice(0, 4), dam, damId: d.animalId, sire,
        sireName: sire ? sire.name : txt(d.what) || (guess ? guess.name : ""), sireId: sire ? sire.id : txt(d.mateId) || "", sireGuessed: !!guess, note: txt(d.note),
        incName: txt(d.incName), incF: num(d.incF), incRh: num(d.incRh), method: txt(d.method), expect: RMOD().readDate(d.expect),
        ...n, made, waiting: Math.max(0, n.hatched - made.length), updates: mine.slice(), entry: l,
        hatchDate: birth ? d.date : hatches.length ? hatches[hatches.length - 1] : "",
      };
      c.status = birth ? "born" : c.left > 0 ? "incubating" : c.hatched > 0 ? "hatched" : "done";
      c.rate = c.eggs > 0 ? c.hatched / c.eggs : null;
      if (c.status === "incubating" && realDate(c.laid)) {
        const ge = dam && dam.guide ? guide(dam.guide) : null;
        c.inc = incOf(ge);
        c.window = hatchWindow(c, c.inc);
        c.countdown = countdown(c, c.window, today);
      }
      return c;
    }).sort((a, b) => (b.laid || "").localeCompare(a.laid || "") || (b.entry.d.sortKey || 0) - (a.entry.d.sortKey || 0));
    // each female's cycle: what happened since her last clutch or birth (pairings, locks, then the gravid signs). A
    // sign logged before the clutch was (Gravid today, then the clutch backdated to last week) belongs to that clutch.
    const cycles = Object.create(null), lastLitter = Object.create(null);
    litters.forEach((l) => { const p = lastLitter[l.d.animalId]; if (!p || l.d.date > p.d.date || (l.d.date === p.d.date && (l.d.ts || 0) > (p.d.ts || 0))) lastLitter[l.d.animalId] = l; });
    logs.filter((l) => PAIRING.includes(l.d.type)).forEach((l) => {
      const { dam, sire } = damOf(l); if (!dam) return;
      const cy = cycles[dam.id] = cycles[dam.id] || { dam, events: [] };
      const lit = lastLitter[dam.id];
      if (lit && (l.d.date <= lit.d.date || (+l.d.ts || 0) <= (+lit.d.ts || 0))) return;
      cy.events.push({ l, sire, type: l.d.type, date: l.d.date });
    });
    const pairings = [], gravid = [];
    Object.values(cycles).forEach((cy) => {
      const ev = cy.events.filter((e) => realDate(e.date)); if (!ev.length || cy.dam.archived) return;
      const last = ev[ev.length - 1]; if (between(last.date, today) > 365) return; // a year with nothing new: no longer current
      const males = []; ev.forEach((e) => { const nm = e.sire ? e.sire.name : txt(e.l.d.what); if (nm && !males.some((x) => x.name === nm)) males.push({ name: nm, id: e.sire ? e.sire.id : "" }); });
      const locks = ev.filter((e) => e.type === "lock"), pairs = ev.filter((e) => e.type === "pair" || e.type === "lock");
      const g = ev.filter((e) => GRAVID.includes(e.type));
      const row = { dam: cy.dam, males, since: (pairs[0] || ev[0]).date, last: last.date, lastType: last.type, locks: locks.length, lastLock: locks.length ? locks[locks.length - 1].date : "", pairs: pairs.length, events: ev };
      if (g.length) {
        const first = g[0], sign = g[g.length - 1];
        Object.assign(row, { gravidSince: first.date, gravidDays: between(first.date, today), sign: sign.type, signDate: sign.date, signDays: between(sign.date, today), ovul: (ev.filter((e) => e.type === "ovul").pop() || {}).date || "", preshed: (ev.filter((e) => e.type === "preshed").pop() || {}).date || "" });
        gravid.push(row);
      } else pairings.push(row);
    });
    pairings.sort((a, b) => b.last.localeCompare(a.last)); gravid.sort((a, b) => a.gravidSince.localeCompare(b.gravidSince));
    // seasons: the year each clutch was laid or litter born, with its hatch rate (hatched or born alive / every egg)
    const seasons = [];
    clutches.forEach((c) => {
      if (!c.season) return;
      let s = seasons.find((x) => x.year === c.season);
      if (!s) seasons.push((s = { year: c.season, clutches: [], eggs: 0, good: 0, slugs: 0, lost: 0, hatched: 0, left: 0, females: new Set() }));
      s.clutches.push(c); ["eggs", "good", "slugs", "lost", "hatched", "left"].forEach((k) => { s[k] += c[k] || 0; }); if (c.damId) s.females.add(c.damId);
    });
    seasons.forEach((s) => { s.rate = s.eggs ? s.hatched / s.eggs : null; s.females = s.females.size; });
    seasons.sort((a, b) => b.year.localeCompare(a.year));
    const incubating = clutches.filter((c) => c.status === "incubating").sort((a, b) => (a.window && a.window.from ? a.window.from : "9999").localeCompare(b.window && b.window.from ? b.window.from : "9999") || a.laid.localeCompare(b.laid));
    const waiting = clutches.filter((c) => c.waiting > 0);
    // per animal: its litters (as mother or father) and its current pairing / gravid row
    const forAnimal = (id) => ({ clutches: clutches.filter((c) => c.damId === id || c.sireId === id), pairing: pairings.find((p) => p.dam.id === id) || null, gravid: gravid.find((p) => p.dam.id === id) || null, asMale: pairings.concat(gravid).filter((p) => p.males.some((x) => x.id === id)) });
    return { today, clutches, byId: Object.fromEntries(clutches.map((c) => [c.id, c])), pairings, gravid, incubating, waiting, seasons, forAnimal, any: logs.length > 0 };
  }

  const pct = (r) => (r == null ? "" : `${Math.round(r * 100)}%`);
  // one line for an entry in the Log, History and search ("12 Eggs · 10 Good · 2 Slugs · With Rex")
  function entryText(l, nameOf) {
    const d = l.d, bits = [], k = d.type, mate = (d.mateId && nameOf && nameOf(d.mateId)) || txt(d.what);
    if (PAIRING.includes(k) && mate) bits.push(`With ${mate}`);
    if (k === "clutch") {
      const c = int(d.count); if (c != null) bits.push(plural(c, "Egg"));
      if (int(d.good) != null && int(d.good) !== c) bits.push(`${d.good} Good`);
      if (int(d.slugs)) bits.push(plural(int(d.slugs), "Slug"));
      if (mate && (d.mateId || d.incName || d.method || int(d.good) != null)) bits.push(`Father ${mate}`); else if (mate) bits.push(mate);
      if (txt(d.incName) || num(d.incF) != null) bits.push([txt(d.incName), num(d.incF) != null ? `${d.incF}°F` : "", num(d.incRh) != null ? `${d.incRh}%` : ""].filter(Boolean).join(" "));
      if (txt(d.method)) bits.push(txt(d.method));
    }
    if (k === "birth") { bits.push(`${int(d.count) || 0} Born Alive`); if (int(d.still)) bits.push(`${d.still} Stillborn`); if (int(d.slugs)) bits.push(plural(int(d.slugs), "Slug")); if (mate) bits.push(`Father ${mate}`); }
    if (k === "candle") { if (int(d.good) != null) bits.push(`${d.good} Good`); if (int(d.slugs) != null) bits.push(plural(int(d.slugs), "Slug")); }
    if (k === "eggloss" && int(d.count) != null) bits.push(`${plural(int(d.count), "Egg")} Lost`);
    if (k === "hatch" && int(d.count) != null) bits.push(plural(int(d.count), "Hatchling"));
    return bits.join(" · ");
  }

  // Family Tree (test2140): an animal's parents, clutch mates and offspring, from the dam / sire / clutchId hatchlings
  // carry (archived animals included: a sold hatchling is still family). animals: the model's animals (id, name, dam, sire,
  // sireName / damName (a parent known only by name: a hand-over), clutchId, archived, hatched).
  // → {dam, sire, sireName, damName, mates, kids, clutches, any}
  function family(animals, id) {
    const list = Array.isArray(animals) ? animals : [], byId = Object.fromEntries(list.map((a) => [a.id, a])), a = byId[id];
    const none = { dam: null, sire: null, sireName: "", mates: [], kids: [], clutches: 0, any: false };
    if (!a) return none;
    const dam = a.dam && byId[a.dam] && a.dam !== id ? byId[a.dam] : null, sire = a.sire && byId[a.sire] && a.sire !== id ? byId[a.sire] : null;
    const sireName = !sire ? txt(a.sireName) : "", damName = !dam ? txt(a.damName) : "";
    const order = (x, y) => (txt(x.hatched) || "9999").localeCompare(txt(y.hatched) || "9999") || String(x.name).localeCompare(String(y.name), undefined, { numeric: true });
    // clutch mates: the same clutch; with no clutch, the same two parents (both known)
    const mates = list.filter((o) => o.id !== id && ((a.clutchId && o.clutchId === a.clutchId) || (!a.clutchId && a.dam && a.sire && o.dam === a.dam && o.sire === a.sire))).sort(order);
    const kids = list.filter((o) => o.id !== id && (o.dam === id || o.sire === id)).sort(order);
    const clutches = new Set(kids.map((k) => k.clutchId || `${k.dam || ""}|${k.sire || ""}|${k.hatched || ""}`)).size;
    return { dam, sire, sireName, damName, mates, kids, clutches, any: !!(dam || sire || sireName || damName || mates.length || kids.length) };
  }

  // Related Pairing (Stephen, Jan 1 2027): two of your animals who are clutch mates (the same clutch, or with no clutch the
  // same two known parents) or a parent and its own offspring. A warning only: pairing them is never blocked.
  // → { k: "mates" | "parent", text } or null
  function kin(animals, aId, bId) {
    const list = Array.isArray(animals) ? animals : [], byId = Object.fromEntries(list.map((x) => [x.id, x]));
    const a = byId[aId], b = byId[bId];
    if (!a || !b || a.id === b.id) return null;
    const par = (kid, p) => (kid.dam === p.id ? "Mother" : kid.sire === p.id ? "Father" : "");
    const pa = par(b, a), pb = par(a, b);
    if (pa || pb) { const [p, kid, w] = pa ? [a, b, pa] : [b, a, pb]; return { k: "parent", text: `Parent And Offspring: ${p.name} Is ${kid.name}'s ${w}` }; }
    if ((a.clutchId && a.clutchId === b.clutchId) || (a.dam && a.sire && a.dam === b.dam && a.sire === b.sire)) return { k: "mates", text: `Clutch Mates: ${a.name} And ${b.name} Have The Same Parents` };
    return null;
  }

  return { TYPES, TSD, tsdOf, PAIRING, GRAVID, LITTER, UPDATES, LABEL, SNAKE_ONLY, METHODS, WINDOW_SOON, liveGuess, incOf, hatchWindow, countdown, eggCounts, hatchlingNames, build, entryText, pct, md, plural, addDays, between, family, kin };
});
