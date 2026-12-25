// Isopod app: the built-in species and morph guide (window.ARC.ISOGUIDE). Rules (search, "is this the right species?"
// matching, the care card and care targets a guide entry gives) plus the screens the Isopod Grove card asks for when the
// app passes `layout: "app"` (the dashboard never loads this file, and the card ignores it without the app layout).
// The data (isoguide-data.js, window.ISOPOD_GUIDE_DATA) is loaded the first time something needs it.
// What a colony (todo.isopods item) gets when it is linked: `guide` (an entry id), `tgt` {moist: "dry" | "medium" |
// "humid", t: [low, high] °F} (its care targets; editable in Edit Bin) and, when it has no care card of its own yet, `care`
// written from the entry (care.guide = the id). Tests: test1060-1069, test1120-1139.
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
  const load = (data, srcs) => {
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
      .sort((a, b) => b.score - a.score || a.n.localeCompare(b.n)).slice(0, Math.max(1, limit));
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
  const tgtText = (tgt) => (tgt && typeof tgt === "object" ? [MOIST[tgt.moist] || "", range(tgt.t)].filter(Boolean).join(" · ") : "");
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
  const careCard = (e) => {
    const lo = Array.isArray(e.t) ? e.t[0] : "", hi = Array.isArray(e.t) ? e.t[1] : "";
    const mist = { humid: "Twice a week: keep the damp side wet and never let the whole bin dry out.", medium: "Weekly: rewet the damp half when it starts to dry.", dry: "Weekly: water the damp corner only; the rest stays dry." }[e.moist] || "";
    const vent = { High: "High: plenty of air holes or a mesh panel; stale, wet air harms them.", Medium: "Medium: some air holes, enough that condensation doesn't build up.", Low: "Low: a few small holes keep the bin humid." }[e.vent] || "";
    const pro = { High: "Protein every week (fish flakes, dried shrimp, insects)", Medium: "Protein every week or two (fish flakes, dried shrimp)", Low: "A little protein now and then" }[e.pro] || "Some protein now and then";
    if (isSpring(e)) {
      const sc = {
        name: nameLine(e), difficulty: `${e.diff}; ${String(e.breed || "").toLowerCase()} breeding`,
        temperature: lo !== "" ? `${about(e, "t") ? "About " : ""}${lo}-${hi}°F.` : "", mist_schedule: mist,
        moisture: e.grad ? `${e.grad}.` : "", ventilation: vent, substrate: e.sub ? `${e.sub}.` : "", diet: e.diet ? `${e.diet}.` : "",
        watch_out: "Mites and mold from leftover food: feed small amounts and take out what isn't eaten in a few days.",
        confidence: e.unc && e.unc.length ? "Built-in guide (some values approximate)" : "Built-in guide",
        sources: srcText(e), guide: e.id,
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
      difficulty: `${e.diff}; ${String(e.breed || "").toLowerCase()} breeding`,
      temperature: lo !== "" ? `${about(e, "t") ? "About " : ""}${lo}-${hi}°F.` : "",
      mist_schedule: mist,
      moisture: e.grad ? `${e.grad}.` : "",
      ventilation: vent,
      substrate: e.sub ? `${e.sub}.` : "",
      diet: e.diet ? `${e.diet}.` : "",
      protein_calcium: `${pro}; calcium (cuttlebone, limestone) always in.`,
      watch_out: watch.length ? watch.join(" ") : "Mold and mites from leftover food: take out uneaten vegetables after a day or two.",
      confidence: e.unc && e.unc.length ? "Built-in guide (some values approximate)" : "Built-in guide",
      sources: srcText(e),
      guide: e.id,
    };
    if (e.morphOf) c.looks = e.note || "";
    Object.keys(c).forEach((k) => { if (c[k] === "") delete c[k]; });
    return c;
  };
  const targets = (e) => ({ moist: e.moist, t: Array.isArray(e.t) ? [+e.t[0], +e.t[1]] : null });
  // a care card the guide may replace: none, a failed research, or one the guide wrote and nobody edited since
  const replaceable = (care) => !care || typeof care !== "object" || !!care.error || (!!care.guide && !care.edited);

  // ---------- device-only "Not This" answers ----------
  const NO_KEY = "isopod/guide.no";
  const noGet = () => { try { const a = JSON.parse(W.localStorage.getItem(NO_KEY) || "[]"); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } };
  const noFor = (name) => new Set(noGet().filter((x) => x.startsWith(`${name}\u0001`)).map((x) => x.slice(name.length + 1)));

  // ---------- the card hooks ----------
  const st = (card) => card._state;
  const binOf = (card, name) => card._items(I_BINS).find((x) => x.summary === name) || null;
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const factsHtml = (e) => facts(e).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("");
  const chip = (attrs, label, on) => `<button class="gchip" ${attrs} ${on === undefined ? "" : `aria-pressed="${on ? "true" : "false"}"`}>${esc(label)}</button>`;
  const CSS = `<style>button.grow{height:auto;margin:0}.gchips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}.gchip{min-height:44px;padding:4px 14px;border-radius:22px;border:1px solid #4b5f40;background:#2e3b29;color:var(--w-parch,#efe6d0);font:inherit;max-width:100%;overflow-wrap:anywhere;text-align:left;cursor:pointer}.gchip[aria-pressed=true]{border-color:var(--w-gold,#c9a45c);background:#3f5a3a;font-weight:700}.grow{display:block;width:100%;text-align:left;min-height:48px;padding:8px 4px;border:0;border-top:1px solid #36452f;background:none;color:inherit;font:inherit;cursor:pointer;overflow-wrap:anywhere}.grow small{display:block;color:var(--w-soft,#b3ab94)}.gsci{font-style:italic;color:var(--w-soft,#b3ab94);overflow-wrap:anywhere}.gnote{margin:8px 0}</style>`;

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
  const sugHtml = (card, name) => {
    if (!ensure(card)) return failed ? "" : `<div class="muted small">⏳ Loading The Guide…</div>`;
    if (!String(name || "").trim() && !st(card).addGuide) return "";
    const p = addPick(card, name);
    if (!p.choices.length && st(card).addGuide !== "none") return `<div class="muted small">📖 Not in the guide; you can write its care card after adding it.</div>`;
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
    if (d.tgt && typeof d.tgt === "object") out.tgt = { ...d.tgt };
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
      return e ? `${CSS}${card._sect("Species Guide")}<div class="tname">${esc(e.n)}</div><div class="gsci">${esc(e.sci)} · springtail</div>${factsHtml(e)}${e.note ? `<div class="note gnote">${esc(e.note)}</div>` : ""}${srcLine(e) ? `<div class="muted small">${esc(srcLine(e))}</div>` : ""}` : "";
    }
    if (!ensure(card)) return failed ? "" : `${card._sect("Species Guide")}<div class="muted small">⏳ Loading The Guide…</div>`;
    const e = d.guide && byId(d.guide);
    const pick = `<button class="link small" id="gpick">📖 ${e ? "Change" : "Pick From Guide"}</button>`;
    if (e) {
      return `${CSS}${card._sect("Species Guide", { right: `${pick} <button class="link small" id="gunlink">✕ Unlink</button>` })}
        <div class="tname">${esc(e.n)}</div><div class="gsci">${esc(e.sci)}${e.morphOf ? ` · A morph of ${esc(e.ofN)}` : ""}</div>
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
  const statusRows = (card, b) => { const t = tgtText(b._d && b._d.tgt); return t ? [["Care Targets", t]] : []; };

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
    if (s.modal === "guide") Object.assign(s, { modal: null, open: name, gSel: null, guideFor: null });
    const msg = `✅ Guide Linked: ${e.n} · Targets ${tgtText(next.tgt)}${fill ? " · Care Card Filled" : " · Your Care Card Kept"}`;
    const undo = async () => {
      const nowB = binOf(card, name); if (!nowB) { card._toast("⚠️ Couldn't Undo: The Colony Is Gone"); return; }
      const nd = parse(nowB.description);
      for (const k of ["guide", "tgt", "care"]) { if (prev[k] === undefined) delete nd[k]; else nd[k] = prev[k]; }
      try { await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: nowB.uid, description: JSON.stringify(card._stamp(I_BINS, nd)) }); card._toast(`↩️ Undone: ${name} Unlinked From ${e.n}`); }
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
  const listHtml = (s) => {
    const xs = filtered(s), sp = s.guideFor ? 0 : LIST.filter(isSpring).length, all = LIST.length - (s.guideFor ? LIST.filter(isSpring).length : 0);
    const whole = `${all - sp} Species And Morphs${sp ? ` · ${sp} Springtail${sp === 1 ? "" : "s"}` : ""}`;
    return `<div class="muted small" id="gcount">${xs.length === all ? whole : `${xs.length} Of ${all} Shown`}</div>${xs.length ? xs.map((e) => `<button class="grow" data-gid="${esc(e.id)}">${esc(e.n)}<small>${esc(e.morphOf ? `${e.sci} morph` : isSpring(e) ? `${e.sci} · springtail` : e.sci)} · ${esc(meta(e))}</small></button>`).join("") : `<div class="muted">Nothing in the guide matches that.</div>`}`;
  };
  const modalHtml = (card) => {
    const s = st(card), forB = s.guideFor && binOf(card, s.guideFor);
    const head = (title) => `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle">${CSS}<div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><button class="x" id="close" aria-label="Close">✕</button></div>`;
    if (!ensure(card)) return `${head("Species Guide")}<div class="muted">${failed ? "⚠️ The guide couldn't be opened on this phone." : "⏳ Loading The Guide…"}</div></div></div>`;
    const e = s.gSel && byId(s.gSel);
    if (e) {
      const c = careCard(e), morphs = MORPHS.get(e.id) || [];
      const rows = [["🌡️", "Temperature", c.temperature], ["🗓️", "Misting Schedule", c.mist_schedule], ["🌬️", "Ventilation", c.ventilation], ["🪵", "Substrate", c.substrate], ["🥕", "Diet", c.diet], ["🍤", "Protein & Calcium", c.protein_calcium], ["⚠️", "Watch Out", c.watch_out]].filter((x) => x[2]);
      const act = forB && isSpring(e) ? `<div class="muted small">A springtail culture can't be an isopod colony's species.</div>` : forB ? `<button class="primary wide" data-guse="${esc(e.id)}">✅ Use For ${esc(s.guideFor)}</button>` : `<button class="primary wide" id="gaddsp" data-gid2="${esc(e.id)}">🌱 ${isSpring(e) ? "Add This Culture" : "Add This Species"}</button>`;
      const sl = srcLine(e);
      return `${head(e.n)}<button class="link small" id="gback">‹ All Species</button>
        <div class="gsci">${esc(e.sci)}${e.morphOf ? ` · A morph of ${esc(e.ofN)}` : ""}</div>
        ${factsHtml(e)}${e.note ? `<div class="note gnote">${esc(e.note)}</div>` : ""}
        ${rows.map(([i, t, v]) => `<div class="care"><div class="ct">${i} ${esc(t)}</div><div>${esc(v)}</div></div>`).join("")}
        ${morphs.length ? `${card._sect("Morphs")}<div class="gchips">${morphs.map((m) => chip(`data-gid="${esc(m.id)}"`, m.n)).join("")}</div>` : e.morphOf ? `<div class="gchips">${chip(`data-gid="${esc(e.morphOf)}"`, `‹ ${e.ofN}`)}</div>` : ""}
        ${e.unc.length ? `<div class="muted small">"About" marks values keepers report differently or that are known only for the genus.${isSpring(e) ? "" : " Prices vary by seller and size."}</div>` : isSpring(e) ? "" : `<div class="muted small">Prices vary by seller and size.</div>`}
        ${e.approx ? `<div class="muted small">Approximate: ${esc(e.approx)}</div>` : ""}
        ${sl ? `<div class="muted small" id="gsrc">${esc(sl)}</div>` : ""}
        <div style="margin-top:12px">${act}</div></div></div>`;
    }
    return `${head(forB ? `Species Guide · ${s.guideFor}` : "Species Guide")}
      <input id="gq" placeholder="Search Name, Morph Or Genus" aria-label="Search The Guide" value="${esc(s.gQ || "")}" autocomplete="off">
      <div class="gchips" role="group" aria-label="Show">${FILTERS.filter(([k]) => !(forB && k === "springtail")).map(([k, l]) => chip(`data-gf="${k}"`, l, (s.gF || "all") === k)).join("")}</div>
      <div id="glist">${listHtml(s)}</div></div></div>`;
  };
  const open = (card, forName) => {
    Object.assign(st(card), { modal: "guide", guideFor: forName || null, gSel: null, gQ: "", gF: "all", open: null, editing: null, editLog: null, confirmDel: null, isoSheet: false });
    card._render();
  };
  // ✕ / Back: the entry goes back to the list, the list (opened from a colony) back to the colony
  const closeTo = (card) => {
    const s = st(card);
    if (s.modal !== "guide") return false;
    if (s.gSel) { s.gSel = null; card._render(); return true; }
    if (s.guideFor && binOf(card, s.guideFor)) { Object.assign(s, { modal: null, open: s.guideFor, guideFor: null }); card._render(); return true; }
    return false;
  };

  // ---------- Edit Bin: the care targets ----------
  const editHtml = (card, b) => {
    const t = (b._d && b._d.tgt) || {}, tt = Array.isArray(t.t) ? t.t : [];
    return `${card._sect("Care Targets", { sub: "From The Guide Or Your Own" })}
      <div class="row2"><label>Moisture<select id="gt_moist"><option value="">Not Set</option>${["dry", "medium", "humid"].map((k) => `<option value="${k}" ${t.moist === k ? "selected" : ""}>${MOIST[k]}</option>`).join("")}</select></label><span></span></div>
      <div class="row2"><label>Temp Low °F<input id="gt_lo" inputmode="numeric" value="${esc(tt[0] ?? "")}" placeholder="Optional"></label><label>Temp High °F<input id="gt_hi" inputmode="numeric" value="${esc(tt[1] ?? "")}" placeholder="Optional"></label></div>`;
  };
  // → {err} | {changed: false} | {changed: true, tgt (null = clear)}; base: the bin as Edit opened it
  const editRead = (card, base) => {
    const r = card.shadowRoot; if (!r.getElementById("gt_moist")) return { changed: false };
    const was = (base && base.tgt) || {}, wt = Array.isArray(was.t) ? was.t : [];
    const m = r.getElementById("gt_moist").value, lo = r.getElementById("gt_lo").value.trim(), hi = r.getElementById("gt_hi").value.trim();
    if (m === (was.moist || "") && lo === String(wt[0] ?? "") && hi === String(wt[1] ?? "")) return { changed: false };
    if ((lo === "") !== (hi === "")) return { err: "⚠️ Enter Both Temp Low And Temp High, Or Neither" };
    let t = null;
    if (lo !== "") {
      const a = +lo, z = +hi;
      if (!/^\d{2,3}$/.test(lo) || !/^\d{2,3}$/.test(hi) || a < 40 || z > 100) return { err: "⚠️ Temperatures Must Be Whole °F From 40 To 100" };
      if (a > z) return { err: "⚠️ Temp Low Must Not Be Above Temp High" };
      t = [a, z];
    }
    const tgt = {}; if (m) tgt.moist = m; if (t) tgt.t = t;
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
        box.innerHTML = hide ? (ce ? `<div class="muted small">${esc(`📖 Care from the guide: ${nameLine(ce)}.`)}</div>` : "") : sugHtml(card, nn.value);
        box.querySelectorAll("[data-gadd]").forEach((el) => el.addEventListener("click", () => {
          const v = el.dataset.gadd; s.addGuide = v === "none" ? (s.addGuide === "none" ? undefined : "none") : v; draw();
        }));
      };
      nn.addEventListener("input", () => { if (s.addGuide !== "none") s.addGuide = undefined; draw(); }); // (None Of These stays chosen while the name is edited)
      r.getElementById("newkind")?.addEventListener("change", draw);
      draw();
    }
    if (s.modal === "guide") {
      const q = r.getElementById("gq"), list = r.getElementById("glist");
      const bindList = () => list && list.querySelectorAll("[data-gid]").forEach((el) => el.addEventListener("click", () => { s.gSel = el.dataset.gid; card._render(); }));
      if (q && list) q.addEventListener("input", () => { s.gQ = q.value; list.innerHTML = listHtml(s); bindList(); });
      bindList();
      r.querySelectorAll("[data-gf]").forEach((el) => el.addEventListener("click", () => { s.gF = el.dataset.gf; card._render(); }));
      r.querySelectorAll(".modal [data-gid]").forEach((el) => { if (!list || !list.contains(el)) el.addEventListener("click", () => { s.gSel = el.dataset.gid; card._render(); }); });
      r.getElementById("gback")?.addEventListener("click", () => { s.gSel = null; card._render(); });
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
    load, ensure, search, match, byId, sources, srcLine, careCard, targets, facts, tgtText, tokens, replaceable,
    get list() { return LIST; }, get ready() { return loaded; }, // count: isopod species and morphs; springCount: springtail cultures
    count: () => (loaded ? LIST.filter((e) => !isSpring(e)).length : 0), springCount: () => (loaded ? LIST.filter(isSpring).length : 0),
    // card hooks
    addHtml, addData, inherit, bulkData, binHtml, statusRows, modalHtml, closeTo, editHtml, editRead, bind, open, useFor, unlink, notThis,
  };
  if (W.ISOPOD_GUIDE_DATA) load(W.ISOPOD_GUIDE_DATA, W.ISOPOD_GUIDE_SRC);
})();
