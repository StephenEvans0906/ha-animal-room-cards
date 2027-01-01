// Pet Sitter Sheet in Siphon (free): the adapter (one of the card's computed tanks → the sheet's neutral item, see the
// header of app/www/sitter.js) and the host the shared screen (SitterSheet.open) runs on. app.js calls
// SiphonSitter.create({...}) once and opens it from More → Pet Sitter Sheet and from a tank page's ⋮ menu.
// Saved settings (contacts, notes, dates, left-out tanks) live in the phone's data folder as sitter.json (store.backend),
// go into every Siphon backup as `sitter` (Full Backup through ARC.fishBackupExtra, the weekly automatic copy, Cloud
// Backup), come back with a restore, and never go to Home Assistant (sync only moves the four lists).
// The tank's own schedule always wins: guide data (SpeciesData) only fills a feeding schedule the tank doesn't have,
// labeled "Care Guide", plus a sentence or two about what the animals eat.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SiphonSitter = api;
})(typeof window !== "undefined" ? window : null, function (root) {
  "use strict";
  const FILE = "sitter.json";
  const WDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; // the card's fastDays words
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const txt = (x) => (typeof x === "string" ? x.trim() : typeof x === "number" && isFinite(x) ? String(x) : "");
  const realDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const SD = () => (root && root.SpeciesData) || null;
  const SPD = () => (root && root.SitterSheet) || null;

  // ---- the adapter (pure; tanks as the card's _model().tanks gives them) ----
  const rows = (t) => (Array.isArray(t && t.livestock) ? t.livestock.filter((x) => x && txt(x.name)) : []);
  // fish | shrimp | snail | aquarium, from the tank's group, preset and what lives in it
  const kindOf = (t) => {
    const g = txt(t && t.group), pre = txt(t && t.waterPreset), names = rows(t).map((x) => txt(x.name).toLowerCase()).join(" ");
    if (g === "Shrimp" || pre === "neo" || pre === "caridina") return "shrimp";
    if (g === "Fish") return "fish";
    if (g === "Invert") return /snail|nerite|mystery|ramshorn|malaysian/.test(names) && !/shrimp/.test(names) ? "snail" : /shrimp/.test(names) ? "shrimp" : "aquarium";
    return "aquarium";
  };
  // the livestock, plain: "12 Ember Tetras, Nerite Snail"
  const subOf = (t) => rows(t).slice(0, 8).map((x) => (Number.isInteger(x.count) && x.count > 0 ? `${x.count} ${txt(x.name)}` : txt(x.name))).join(", ") + (rows(t).length > 8 ? `, +${rows(t).length - 8} More` : "");
  // the temperature target (°F, as saved) or null
  const tempOf = (t) => {
    const p = (Array.isArray(t && t.waterParams) ? t.waterParams : []).find((x) => x && x.k === "temp");
    const lo = p && typeof p.lo === "number" && isFinite(p.lo) ? p.lo : null, hi = p && typeof p.hi === "number" && isFinite(p.hi) ? p.hi : null;
    if (lo == null && hi == null) return null;
    return [lo != null ? lo : hi, hi != null ? hi : lo];
  };
  // the species the tank's rows are (a linked id first, else the guide's match of the name), at most 3
  const speciesOf = (t) => {
    const S = SD(); if (!S) return [];
    const out = [], seen = new Set();
    for (const r of rows(t)) {
      let sp = r.species && S.byId ? S.byId(r.species) : null;
      if (!sp && S.match) { const m = S.match(txt(r.name)); sp = m && S.byId ? S.byId(m.id) : null; }
      if (sp && !seen.has(sp.id)) { seen.add(sp.id); out.push(sp); }
      if (out.length >= 3) break;
    }
    return out;
  };
  // what the guide says they eat, as a plain fact (never a feeding instruction: the tank's own schedule says when and how much)
  const DIET = {
    Omnivore: "eat both plant and meaty foods.", Carnivore: "eat meaty foods.", Herbivore: "eat mostly plant foods.",
    "Algae Grazer": "graze on algae in the tank.", Detritivore: "pick at leftovers on the bottom.", Insectivore: "eat small insect foods.", Planktivore: "eat very small foods.",
  };

  const plural = (sp) => { const S = SD(); return S && S.plural ? S.plural(sp) : sp.n; };
  const guideOf = (t) => speciesOf(t).filter((sp) => DIET[sp.diet]).slice(0, 2).map((sp) => `${plural(sp)} ${DIET[sp.diet]}`);
  // the newest feed entry's amount, in plain words ("2 Pellets", "1 Pinch"), else ""
  const amountOf = (t) => {
    const d = t && t.lastFed && t.lastFed._d; if (!d) return "";
    const a = txt(d.amount), u = txt(d.unit);
    if (a && u) return `${a} ${u}`;
    const w = txt(d.what);
    return /\d/.test(w) && w.length <= 60 ? w : "";
  };
  // the tank's feeding schedule → the sheet's feed {every, skip, next, food, amount, src, lastFed}; a guide one only when the
  // tank has none and something lives in it (fish daily, shrimp and snails every 2 days); nothing at all: Feeding Not Set Up
  const feedOf = (t) => {
    const every = +t.feedDays > 0 ? Math.round(+t.feedDays) : 0;
    const skip = (Array.isArray(t.fastDays) ? t.fastDays : []).map((d) => WDAYS.indexOf(d)).filter((i) => i >= 0);
    const lastFed = t.lastFed && t.lastFed._d && realDate(t.lastFed._d.date) ? t.lastFed._d.date : "";
    const food = txt(t.food) || (t.lastFed && t.lastFed._d && !/\d/.test(txt(t.lastFed._d.what)) ? txt(t.lastFed._d.what) : "");
    const amount = amountOf(t);
    if (every) return { every, skip, next: realDate(t.nextFeed) ? t.nextFeed : "", food, amount, src: "you", lastFed };
    const k = kindOf(t);
    if (!rows(t).length && !food) return { food, amount, lastFed }; // nothing to go on: the sheet says Feeding Not Set Up
    const ge = k === "shrimp" || k === "snail" ? 2 : 1;
    return { every: ge, skip, next: "", food, amount, src: "guide", lastFed };
  };
  // Maintenance Days (the app's setting, window.ARC.maintDays; R5 finding 9): each meal of the trip moves as the app would
  // move it, not only the first. From the first meal (the tank's next feed, or the first day if that's past), each next is
  // that day + every, moved by maintSnap (counted from that meal, so nothing drifts), then past a fast day, as the card's
  // model does. Returns the days as `on` for SitterSheet.dates, or null when nothing moves (off, Keep Exact Date, daily).
  const mealDays = (feed, t, from, to) => {
    const A = root && root.ARC, ms = A && A.maintDays, snap = A && A.maintSnap;
    if (!snap || !ms || !feed.every || t.maintExact === true) return null;
    const S = SPD();
    const add = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
    // (no trip dates given: from the next meal for the longest trip the sheet takes)
    if (!realDate(from) || !realDate(to)) { from = realDate(feed.next) ? feed.next : S && S.localToday ? S.localToday() : ""; if (!realDate(from)) return null; to = add(from, ((S && S.MAX_DAYS) || 60) + 1); }
    const fast = (d) => feed.skip.includes(new Date(Date.parse(d + "T00:00:00Z")).getUTCDay());
    if (feed.skip.length >= 7) return null;
    let d = realDate(feed.next) && feed.next >= from ? feed.next : from;
    for (let i = 0; i < 7 && fast(d); i++) d = add(d, 1);
    const out = [];
    for (let i = 0; i < 400 && d <= to; i++) {
      out.push(d);
      let n = snap(add(d, feed.every), ms, { today: d, lastDone: d, every: feed.every });
      for (let j = 0; j < 7 && fast(n); j++) n = add(n, 1);
      d = n;
    }
    if (!S || !S.dates) return out;
    return JSON.stringify(S.dates({ on: out }, from, to)) === JSON.stringify(S.dates({ every: feed.every, skip: feed.skip, next: feed.next }, from, to)) ? null : out;
  };
  // a tank → the sheet's item (photo: a data: URL or "")
  const itemOf = (t, photo = "", from, to) => {
    const k = kindOf(t), feed = feedOf(t), guide = guideOf(t);
    if (feed.src === "you") { const on = mealDays(feed, t, from, to); if (on) feed.on = on; }
    if (feed.src === "guide") guide.unshift(k === "shrimp" || k === "snail" ? "No feeding schedule is set for this tank, so this uses the care guide's usual: a little food every 2 days." : "No feeding schedule is set for this tank, so this uses the care guide's usual: a little food once a day.");
    const temp = tempOf(t);
    return { id: txt(t.id), name: txt(t.name) || "Tank", sub: subOf(t), kind: k, photo: typeof photo === "string" ? photo : "", feed, tasks: [], checks: [], donts: [], callIf: [], guide, temp: temp || undefined };
  };
  // the tanks the screen lists: real ones (not planned, not archived, not a broken record)
  const listOf = (tanks) => (Array.isArray(tanks) ? tanks : []).filter((t) => t && t.id && !t.planned && !t.archived && !t.broken).map((t) => ({ id: String(t.id), name: txt(t.name) || "Tank", sub: subOf(t), active: true }));

  // ---- the host ----
  // deps: {backend: store.backend, card: () => the card, toast(msg), sharePdf, sharePng (ARC's, optional), copyText (optional), problem(note)}
  function create(deps) {
    const D = deps || {};
    let cache = null, loading = null;
    const norm = (x) => SPD().norm(x);
    const load = () => loading || (loading = (async () => {
      let raw = null;
      // (a torn file falls back to its .new spare, and a loss is said, never silent: Duet E13 #8)
      try {
        if (D.readSide) { const r = await D.readSide(D.backend, FILE); raw = r.text ? JSON.parse(r.text) : null; if (r.problem && D.problem) D.problem(`Pet Sitter Sheet settings: ${r.problem}`); if (r.damaged && D.toast) setTimeout(() => D.toast("⚠️ Pet Sitter Sheet Settings Couldn't Be Read: Check Them Before You Share The Sheet"), 1500); }
        else { const t = await D.backend.read(FILE); raw = t ? JSON.parse(t) : null; }
      } catch (e) { raw = null; if (D.problem) D.problem(`Error: Pet Sitter Sheet settings: ${(e && e.message) || e}`); }
      cache = norm(raw); return cache;
    })());
    const save = async (s) => { const n = norm(s), text = JSON.stringify(n); if (D.writeSide) await D.writeSide(D.backend, FILE, text); else await D.backend.write(FILE, text); cache = n; loading = Promise.resolve(n); return n; };
    // what goes into a backup ({sitter} or null when nothing was ever saved)
    const extra = () => (cache && (!SPD().isEmpty(cache) || cache.from || cache.skip.length) ? { sitter: cache } : null);
    // a restored backup's sitter settings (a backup without them keeps the phone's)
    const restore = async (raw) => { if (!isObj(raw)) return false; await save(raw); return true; };
    // read sitter.json again (Undo Last Import put an older copy of the file back)
    const reload = () => { loading = null; cache = null; return load(); };
    const tanks = () => { const c = D.card && D.card(); try { return (c && c._model && c._model().tanks) || []; } catch (e) { return []; } };
    const photoOf = async (t) => {
      const P = root && root.ARC && root.ARC.photos;
      try { if (!P || !P.available || !P.available()) return ""; const l = await P.list(P.tankKey(t.id)); return (l && l[0] && l[0].data) || ""; } catch (e) { return ""; }
    };
    const download = (name, base64, mime) => {
      const bin = atob(base64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], { type: mime }));
      const a = document.createElement("a"); a.href = url; a.download = name; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return `Downloaded ${name}`;
    };
    const copy = async (text) => {
      const C = root && root.ARC && root.ARC.copyText;
      if (C) { await C(text); return; }
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return; } } catch (e) { /* the old way below */ }
      const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      if (!ok) throw new Error("This Phone Wouldn't Copy");
    };
    // Away Dates (app/www/away.js): the sheet's dates come from the trip on now or the next one, and a trip for chosen tanks
    // picks just those. The sheet remembers that trip (saved.trip): while it is unchanged, dates and picks the person
    // changed on the sheet stand; once the trip is edited (a new Back date, tanks added or taken off) the sheet follows it,
    // keeping only the person's own left-out tanks that are still on it. Older saved dates (no trip remembered) that
    // overlap the trip stay the person's.
    const fromAway = (saved) => {
      const A = root && root.ARC && root.ARC.AWAY, c = D.card && D.card();
      if (!A || !c || !isObj(saved)) return saved;
      let tr = null, d = ""; try { d = root.ARC.todayStr(); tr = A.nextTrip(A.tripsOf(c), d); } catch (e) { tr = null; }
      if (!tr) return saved;
      const sig = norm({ trip: { id: tr.id, from: tr.from, to: tr.to, room: !!tr.room, tanks: tr.room ? [] : tr.tanks } }).trip, prev = saved.trip;
      if (prev && JSON.stringify(prev) === JSON.stringify(sig)) return saved;
      if (!prev && realDate(saved.from) && realDate(saved.to) && saved.from <= tr.to && saved.to >= tr.from) return { ...saved, trip: sig };
      const same = !!prev && prev.id === sig.id, mine = Array.isArray(saved.skip) ? saved.skip.map(String) : [];
      const all = listOf(tanks()).map((x) => x.id), on = new Set(sig.tanks);
      // (a whole-room trip keeps the person's left-out tanks, unless it was for chosen tanks before: those were the others)
      const skip = tr.room ? (same && !prev.room ? [] : mine)
        : [...new Set([...all.filter((id) => !on.has(id)), ...(same ? mine.filter((id) => on.has(id) && (prev.room || prev.tanks.includes(id))) : [])])];
      return { ...saved, from: tr.from < d ? d : tr.from, to: tr.to, skip, trip: sig };
    };
    const host = {
      app: "Siphon", word: "Tanks", one: "Tank", vetLabel: "Fish Store Or Vet",
      items: () => listOf(tanks()),
      item: async (id, from, to) => { const t = tanks().find((x) => String(x.id) === String(id)); return t ? itemOf(t, await photoOf(t), from, to) : null; },
      load: async () => fromAway(await load()), save,
      sharePdf: async (o) => { const S = root && root.ARC && root.ARC.sharePdf; return S ? S({ ...o, mode: "share" }) : download(o.name, o.base64, "application/pdf"); },
      sharePng: async (o) => { const S = root && root.ARC && root.ARC.sharePng; return S ? S({ ...o, mode: "share" }) : download(o.name, o.base64, "image/png"); },
      copy: async (text) => { try { await copy(text); } catch (e) { throw Object.assign(new Error(`⚠️ Couldn't Copy: ${(e && e.message) || e}`), { refuse: true }); } },
      toast: (m) => D.toast(m),
      // Siphon's own colors (applayout.js tokens; the app is dark only)
      theme: { bg: "#0a181e", card: "#10232a", ink: "#e8eef0", soft: "#a3bbc1", accent: "#5fe0d0", line: "#2c4a53", onAccent: "#03272b" },
      onClose: () => { if (D.onClose) D.onClose(); },
    };
    // Siphon's page CSS (index.html) styles every button, h1 and textarea; these put the shared screen's own look back
    const fixCss = () => {
      if (typeof document === "undefined" || document.getElementById("sittersiphon")) return;
      const st = document.createElement("style"); st.id = "sittersiphon";
      st.textContent = `#sitterov h1{color:var(--st-ink);font-size:20px;flex:1;min-width:0}#sitterov button{width:auto;box-sizing:border-box}#sitterov .stx{width:48px;padding:0;border:0;background:transparent}
#sitterov .stchip{display:inline-flex;justify-content:flex-start;font-weight:500;border-radius:24px}#sitterov .stbtn{border-radius:12px}#sitterov .stacts .stbtn{flex:1 1 140px}
#sitterov .stpager .stbtn{flex:0 0 auto}#sitterov textarea{font:inherit;margin-top:4px;min-height:96px;border-color:var(--st-line);background:var(--st-bg)}`;
      document.head.appendChild(st);
    };
    const open = async (only) => { fixCss(); await load(); return SPD().open(host, only ? { only: String(only) } : {}); };
    return { load, save, extra, restore, reload, open, host, back: () => SPD().back(), isOpen: () => !!(SPD() && SPD().isOpen()), cached: () => cache };
  }
  return { FILE, kindOf, subOf, tempOf, feedOf, itemOf, listOf, guideOf, create };
});
