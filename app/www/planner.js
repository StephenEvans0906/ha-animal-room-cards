// Stocking Planner (the Siphon app only; tests 1370-1379): plan a tank's stock before buying. A full-screen page in the
// Fish Room card (modal "planner"), opened from the Tanks screen's ⋮ menu (Plan A Tank) or a tank page's ⋮ menu (Plan
// Additions: that tank's linked livestock counts as already in). A plan: name, size (gal, or L × W × H in), water,
// planted or not, and species with counts. Its live summary works on the whole list together: crowding (the Will It Fit?
// sum, SpeciesData.crowdAll), conflicts both ways (fit() / warnings()), the shared water window (SpeciesData.overlap),
// group sizes, smallest tank, adult size against the tank's length, plant ideas for a planted plan, and Good Additions
// (species every one of them has as a good tankmate, that pass the check with the whole list). Values the guide is less
// sure of say About.
// Plans are kept on this phone (localStorage fishroom/plans, `ARC.PLANS`) and go in Full Backup, the weekly Automatic
// Backup and Cloud Backup as the backup's optional `plans` (older files have none and leave the plans alone; a restore
// adds or replaces plans by id and never deletes one). Turn Into Tank makes a Planned tank through fish_tank_update
// (water targets as Use These Settings sets them, the species as livestock), with Undo. Siphon Free keeps one plan,
// Siphon Pro any number (`_pro()`; the dashboard never shows the planner). Rules here are pure (calc, goodAdds, plants,
// shareText); the page draws through the card's helpers.
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.PLANNER) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KEY = "fishroom/plans", MAX = 200, ROWS = 60, FREE = 1;
  const WATERS = [["fresh", "Freshwater"], ["brackish", "Brackish"], ["salt", "Saltwater"]];
  const WWORD = { fresh: "freshwater", brackish: "brackish water", salt: "saltwater" };
  const KEYS = ["t", "ph", "gh", "kh", "sg"];
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  // (a comma only as thousands, "1,250"; "1,5" is not 15: the one comma rule, ARC.readNum)
  const posNum = (v, max) => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && (!v.includes(",") || /^\s*[1-9]\d{0,2}(,\d{3})+(\.\d*)?\s*$/.test(v)) && /^[\d,.\s]+$/.test(v) ? Number(v.replace(/,/g, "")) : NaN; return Number.isFinite(n) && n > 0 && n <= max ? Math.round(n * 10) / 10 : null; };
  const cnt = (v) => { const n = Math.round(+v); return Number.isFinite(n) && n >= 1 ? Math.min(n, 9999) : 1; };
  const finned = (s) => s && (s.g === "Fish" || s.g === "Amphibian");
  const unc = (s, k) => Array.isArray(s && s.unc) && s.unc.includes(k);
  const list = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const newId = () => `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  // ---------- plans on this phone ----------
  // a plan: {id, name, gal, dims: {l, w, h} (in) | null, w, planted, tank (a tank id: Plan Additions) | null, rows: [{sp, count}], made, updated}
  const cleanPlan = (p) => {
    if (!isObj(p) || typeof p.id !== "string" || !p.id || p.id.length > 80) return null;
    const name = String(typeof p.name === "string" ? p.name : "").trim().slice(0, MAX) || "My Plan";
    const d = isObj(p.dims) ? { l: posNum(p.dims.l, 1000), w: posNum(p.dims.w, 1000), h: posNum(p.dims.h, 1000) } : null;
    const rows = (Array.isArray(p.rows) ? p.rows : []).filter((r) => isObj(r) && typeof r.sp === "string" && r.sp && r.sp.length <= 120).slice(0, ROWS).map((r) => ({ sp: r.sp, count: cnt(r.count) }));
    return {
      id: p.id, name, gal: posNum(p.gal, 100000), dims: d && (d.l || d.w || d.h) ? d : null,
      w: ["fresh", "brackish", "salt"].includes(p.w) ? p.w : "fresh", planted: p.planted === true,
      tank: typeof p.tank === "string" && p.tank ? p.tank.slice(0, MAX) : null, rows,
      made: typeof p.made === "string" ? p.made.slice(0, 40) : "", updated: Number.isFinite(+p.updated) ? +p.updated : 0,
    };
  };
  const clean = (arr) => { const seen = new Set(), out = []; for (const p of Array.isArray(arr) ? arr : []) { const c = cleanPlan(p); if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } } return out.slice(0, 500); };
  const PLANS = {
    KEY,
    all() { try { const v = JSON.parse(W.localStorage.getItem(KEY) || "null"); return clean(isObj(v) ? v.plans : v); } catch (e) { return []; } },
    _write(arr) { try { W.localStorage.setItem(KEY, JSON.stringify({ v: 1, plans: clean(arr) })); return true; } catch (e) { return false; } },
    get(id) { return PLANS.all().find((p) => p.id === id) || null; },
    put(p) { const c = cleanPlan({ ...p, updated: Date.now() }); if (!c) return false; const all = PLANS.all(), i = all.findIndex((x) => x.id === c.id); if (i < 0) all.push(c); else all[i] = c; return PLANS._write(all) ? c : false; },
    remove(id) { const all = PLANS.all(), i = all.findIndex((x) => x.id === id); if (i < 0) return null; const [gone] = all.splice(i, 1); return PLANS._write(all) ? { plan: gone, at: i } : null; },
    restore(plan, at) { const all = PLANS.all().filter((x) => x.id !== plan.id); all.splice(Math.min(at, all.length), 0, plan); return PLANS._write(all); },
    // a backup's plans: added, or replacing the one with the same id; plans only on the phone are kept. → how many
    merge(arr) { const inc = clean(arr); if (!inc.length) return 0; const all = PLANS.all(); for (const p of inc) { const i = all.findIndex((x) => x.id === p.id); if (i < 0) all.push(p); else all[i] = p; } return PLANS._write(all) ? inc.length : 0; },
    clean,
  };
  ARC.PLANS = PLANS;
  // the phone's own day (ARC.todayStr, as every other save path; E2 #3: never the UTC day, which is tomorrow from 5 PM in
  // Phoenix and yesterday on a morning in Sydney)
  const localToday = () => { if (typeof ARC.todayStr === "function") return ARC.todayStr(); const t = new Date(), p = (n) => String(n).padStart(2, "0"); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; };

  // ---------- the rules (pure; S = SpeciesData, P = PlantData or null) ----------
  // input: {gal, len (in) | null, w, planted, base: [{name, count, sp}] (a tank's livestock now), rows: [{sp, count}] (the plan)}
  const galOf = (p) => p.gal || (p.dims && p.dims.l && p.dims.w && p.dims.h ? Math.round((p.dims.l * p.dims.w * p.dims.h) / 231 * 10) / 10 : null);
  const combined = (S, input) => {
    const per = new Map();
    const add = (sp, c, which) => { const s = S.byId(sp); if (!s) return; const x = per.get(s.id) || { s, plan: 0, have: 0, about: false }; if (c == null || c === "" || !isFinite(+c)) { x.about = true; x[which] += which === "have" ? 1 : 0; } else x[which] += +c; per.set(s.id, x); };
    for (const r of input.base || []) if (r && r.sp && !(r.count === 0 || r.count === "0")) add(r.sp, r.count, "have");
    for (const r of input.rows || []) add(r.sp, r.count, "plan");
    return [...per.values()].map((x) => ({ ...x, total: x.plan + x.have }));
  };
  const IT = ["pred", "mouth", "aggr", "nip", "pushy"];
  const calc = (S, input) => {
    const gal = input.gal != null && +input.gal > 0 ? +input.gal : null, w = input.w || "fresh";
    const sp = combined(S, input), rows = sp.map((x) => ({ name: S.plural(x.s), count: x.total, sp: x.s.id }));
    const out = { species: sp, gal, crowd: null, conflicts: [], know: [], water: [], groups: [], sizes: [], lengths: [], verdict: "good", empty: !sp.length };
    if (!sp.length) return out;
    out.crowd = S.crowdAll(gal, rows);
    // water type: the plan's, and salt with fresh among the species
    const off = sp.filter((x) => (x.s.w || "fresh") !== w);
    if (off.length) out.conflicts.push({ kind: "wtype", lv: w === "salt" || off.some((x) => x.s.w === "salt") ? "bad" : "know", a: off.map((x) => x.s), w });
    // tankmates, both ways: each species checked against all the others (its own "it" lines; rivals once per pair)
    const seen = new Set();
    for (const x of sp) {
      const others = rows.filter((r) => r.sp !== x.s.id);
      if (!others.length) break;
      const res = S.fit({ gal: null, targets: {}, w: "" }, others, { sp: x.s.id, count: x.total });
      if (!res) continue;
      for (const it of res.items) {
        if (!((IT.includes(it.kind) && it.dir === "it") || it.kind === "rivals")) continue;
        const b = it.mates.map((m) => m.s).filter(Boolean); if (!b.length) continue;
        const key = it.kind === "rivals" ? `rivals:${[x.s.id, ...b.map((s) => s.id)].sort().join(",")}` : `${it.kind}:${x.s.id}`;
        if (seen.has(key)) continue; seen.add(key);
        (it.lv === "bad" ? out.conflicts : out.know).push({ kind: it.kind, lv: it.lv, a: [x.s], b, about: !!it.about, temp: x.s.temp });
      }
    }
    // the shared water window
    const ov = S.overlap(sp.map((x) => x.s.id));
    for (const k of KEYS) {
      const have = sp.filter((x) => Array.isArray(x.s[k]) && x.s[k].length === 2 && x.s[k][0] != null);
      if (!have.length) continue;
      const about = have.some((x) => unc(x.s, k)), c = ov.conflicts.find((y) => y.k === k);
      if (c) {
        // the outliers: each species whose range misses the window the others share
        const outl = have.filter((x) => { const rest = have.filter((y) => y !== x); if (!rest.length) return false; const lo = Math.max(...rest.map((y) => y.s[k][0])), hi = Math.min(...rest.map((y) => y.s[k][1])); return lo <= hi && (x.s[k][1] < lo || x.s[k][0] > hi); }).map((x) => x.s);
        out.water.push({ k, r: null, about, high: S.byId(c.high.id), low: S.byId(c.low.id), outliers: outl });
      } else out.water.push({ k, r: ov.ranges[k], about, n: have.length });
    }
    if (out.water.some((x) => !x.r)) out.conflicts.push({ kind: "nowater", lv: "bad", keys: out.water.filter((x) => !x.r).map((x) => x.k) });
    // groups, smallest tank, adult size against the length
    for (const x of sp) {
      const s = x.s;
      if (+s.school > 1) out.groups.push({ s, need: +s.school, total: x.total, about: unc(s, "school") || x.about, ok: x.total >= +s.school });
      if (gal != null && +s.tank > 0 && gal < +s.tank - 0.5) out.sizes.push({ s, need: +s.tank, gal, about: unc(s, "tank"), lv: gal < 0.8 * +s.tank ? "bad" : "know" });
      if (input.len && finned(s) && +s.sz > 0 && input.len < 4 * +s.sz) out.lengths.push({ s, sz: +s.sz, need: Math.ceil(4 * +s.sz), len: input.len, about: unc(s, "sz") });
    }
    for (const g of out.groups) if (!g.ok) out.know.push({ kind: "school", lv: "know", ...g });
    for (const z of out.sizes) (z.lv === "bad" ? out.conflicts : out.know).push({ kind: "size", ...z });
    for (const l of out.lengths) out.know.push({ kind: "length", lv: "know", ...l });
    if (out.crowd && out.crowd.lv !== "good") (out.crowd.lv === "bad" ? out.conflicts : out.know).push({ kind: "crowd", lv: out.crowd.lv, ...out.crowd });
    if (out.water.length && out.water.every((x) => x.r)) for (const x of out.water) if (x.r[1] - x.r[0] < { t: 2, ph: 0.3, gh: 2, kh: 1, sg: 0.002 }[x.k]) out.know.push({ kind: "narrow", lv: "know", k: x.k, r: x.r, about: x.about });
    out.verdict = out.conflicts.length ? "bad" : out.know.length ? "know" : "good";
    return out;
  };
  // Good Additions: species every one in the list has as a good tankmate (SpeciesData.mates), of the plan's water, that
  // the Will It Fit? check passes with the whole list (no conflict, no crowding or size line, inside the shared window),
  // best fit first. → [{s, count, res}]
  const goodAdds = (S, input, limit = 6) => {
    const sp = combined(S, input); if (!sp.length) return [];
    const gal = input.gal != null && +input.gal > 0 ? +input.gal : null, w = input.w || "fresh";
    let cand = null;
    for (const x of sp) { const m = S.mates(x.s.id, { limit: 9999 }); const ids = new Set(m ? m.good.map((g) => g.id) : []); cand = cand ? cand.filter((id) => ids.has(id)) : [...ids]; if (!cand.length) return []; }
    const rows = sp.map((x) => ({ name: S.plural(x.s), count: x.total, sp: x.s.id })), have = new Set(sp.map((x) => x.s.id));
    const out = [];
    cand.forEach((id, i) => {
      const s = S.byId(id); if (!s || have.has(id) || (s.w || "fresh") !== w) return;
      const count = Math.max(1, +s.school || 1);
      const res = S.fit({ gal, targets: {}, w }, rows, { sp: id, count }); if (!res || res.n.bad) return;
      if (res.items.some((y) => ["crowd", "size", "nowin", "target", "pushy", "rivals"].includes(y.kind) && y.lv !== "good")) return;
      out.push({ s, count, res, i });
    });
    // (at most two of one kind, such as two shrimp or two rasboras, while others are left)
    const kind = (s) => `${s.g}:${s.g === "Fish" ? String(s.n).split(/\s+/).pop().toLowerCase() : ""}`, per = new Map(), pick = [];
    const sorted = out.sort((a, b) => a.res.score - b.res.score || a.i - b.i);
    for (const x of sorted) { if (pick.length >= limit) break; const k = kind(x.s), n = per.get(k) || 0; if (n < 2) { pick.push(x); per.set(k, n + 1); } }
    for (const x of sorted) { if (pick.length >= limit) break; if (!pick.includes(x)) pick.push(x); }
    return pick.map(({ s, count, res }) => ({ s, count, res }));
  };
  // plant ideas for a planted plan: easy, low or medium light, no CO2 needed, inside the shared temperature and pH, one of a type first
  const plants = (P, res, limit = 6) => {
    if (!P || !P.list) return [];
    const win = {}; for (const x of res.water || []) if (x.r) win[x.k] = x.r;
    const ok = (p, k) => !win[k] || !Array.isArray(p[k]) || (p[k][0] <= win[k][0] && p[k][1] >= win[k][1]);
    const all = P.list.filter((p) => p.difficulty === "easy" && p.light !== "high" && p.co2 !== "needed" && !p.legal && ok(p, "t") && ok(p, "ph")).sort((a, b) => a.n.localeCompare(b.n));
    const pick = [], types = new Set();
    for (const p of all) if (pick.length < limit && !types.has(p.type)) { pick.push(p); types.add(p.type); }
    for (const p of all) if (pick.length < limit && !pick.includes(p)) pick.push(p);
    return pick;
  };
  // the plan as text to share: what's in it, no verdicts (range: the card's own wording of a range)
  const shareText = (S, plan, input, range) => {
    const res = calc(S, input), size = [input.gal ? `${Math.round(input.gal * 10) / 10} Gal` : "", WATERS.find((x) => x[0] === (input.w || "fresh"))[1], plan.planted ? "Planted" : ""].filter(Boolean).join(" · ");
    const lines = res.species.map((x) => `• ${x.total} ${x.total === 1 ? x.s.n : S.plural(x.s)}`);
    const water = res.water.filter((x) => x.r).map((x) => `${{ t: "Temp", ph: "pH", gh: "GH", kh: "KH", sg: "Salinity" }[x.k]} ${range(x.k, x.r)}`);
    return [`🐟 ${plan.name}`, size, "", ...(lines.length ? lines : ["Still choosing."]), ...(water.length ? ["", water.join(" · ")] : []), "", "Planned With Siphon"].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n").trim();
  };

  // ---------- the page ----------
  const st = (card) => card._state.pln;
  const S_ = (card) => card._sp(), P_ = (card) => card._pg();
  const ic = (n) => (ARC.APP && ARC.APP.ic ? ARC.APP.ic(n, 22) : "");
  const h3 = (t) => `<h3 class="sgdh">${esc(t)}</h3>`;
  const tanksOf = (card) => card._model().tanks.filter((t) => !t.broken && !t.archived && t.id);
  const tankOf = (card, id) => (id ? card._model().tanks.find((t) => !t.broken && t.id === id) || null : null);
  // what the rules read from a plan (a Plan Additions plan: its tank's size, water and livestock, as they are now)
  const inputOf = (card, p) => {
    const t = tankOf(card, p.tank);
    if (t) { const c = card._fitCtx(t); return { gal: c.gal != null ? Math.round(c.gal * 10) / 10 : null, len: posNum(t.dimUnit === "cm" ? +t.dimL / 2.54 : t.dimL, 1000), w: c.w || "fresh", planted: p.planted, base: c.rows, rows: p.rows, tank: t }; }
    return { gal: galOf(p), len: p.dims ? p.dims.l : null, w: p.w, planted: p.planted, base: [], rows: p.rows, tank: null };
  };
  const draw = (card) => { card._skipIds = /^pln/; card._render(); };
  const canAdd = (card) => card._pro() || PLANS.all().length < FREE;
  const gate = (card) => { if (canAdd(card)) return true; card._toast(`⭐ Siphon Free Keeps ${FREE} Plan: Siphon Pro plans as many as you like`); card._getPro("plans"); return false; };
  // open(card, {tank: uid} | {}): Plan Additions for a tank (its plan, or a new one), else the plans list
  const open = (card, opts = {}) => {
    const s = card._state, from = s.open && !s.modal ? s.open : null;
    s.pln = { view: "list", id: null, draft: null, q: "", from, confirm: null };
    Object.assign(s, { open: null, modal: "planner", editing: null, moving: null, editLog: null, confirmDel: null, appMenu: null });
    if (opts.tank) {
      const t = card._model().tanks.find((x) => x.uid === opts.tank);
      const mine = t && PLANS.all().find((p) => p.tank === t.id);
      if (mine) { edit(card, mine.id); return; }
      if (t && gate(card)) { startNew(card, { name: `${t.name} Additions`, tank: t.id }); return; }
    }
    draw(card);
  };
  const startNew = (card, base) => {
    const g = st(card), p = cleanPlan({ id: newId(), name: "", w: "fresh", rows: [], made: new Date().toISOString(), ...base });
    Object.assign(g, { view: "plan", id: p.id, draft: p, fresh: true, q: "", confirm: null });
    draw(card);
    if (!base.tank) { const n = card.shadowRoot.getElementById("plnname"); if (n) { try { n.focus({ preventScroll: true }); } catch (e) { /* no focus */ } } }
  };
  const edit = (card, id) => { const p = PLANS.get(id); const g = st(card); if (!p) { card._toast("⚠️ That Plan Is Gone"); g.view = "list"; draw(card); return; } Object.assign(g, { view: "plan", id, draft: JSON.parse(JSON.stringify(p)), fresh: false, q: "", confirm: null }); draw(card); };
  const dirty = (g) => g.draft && (g.fresh ? g.draft.rows.length || g.draft.name.trim() : JSON.stringify(cleanPlan(g.draft)) !== JSON.stringify(cleanPlan(PLANS.get(g.id) || {})));
  const save = (card, quiet) => {
    const g = st(card), d = g.draft; if (!d) return false;
    if (!String(d.name || "").trim()) d.name = d.tank ? "Tank Additions" : "My Plan";
    if (g.fresh && !canAdd(card)) { gate(card); return false; }
    const r = PLANS.put(d);
    if (!r) { card._toast("⚠️ Not Saved: This phone couldn't keep the plan. Free some space and try again."); return false; }
    g.draft = JSON.parse(JSON.stringify(r)); g.fresh = false;
    if (!quiet) card._toast(`✅ Plan Saved: ${r.name}`);
    return true;
  };
  // Back: the plan saves first (with a toast) and goes to the list; the list goes back to the tank it came from
  const back = (card) => {
    const s = card._state, g = s.pln; if (s.modal !== "planner" || !g) return false;
    if (g.view === "plan") {
      if (dirty(g) && !save(card)) return true;
      g.view = "list"; g.draft = null; g.q = ""; draw(card); return true;
    }
    if (g.from && card._model().tanks.some((x) => x.uid === g.from)) { const u = g.from; s.pln = null; Object.assign(s, { modal: null, open: u }); card._render(); return true; }
    s.pln = null; return false;
  };

  // words
  const P = (card, s) => card._spPl(s);
  const A = (b) => (b ? "about " : "");
  const names = (card, ss) => list(ss.map((s) => P(card, s)));
  const lineOf = (card, x) => {
    switch (x.kind) {
      case "wtype": return `${names(card, x.a.slice(0, 3))} need ${list([...new Set(x.a.map((s) => WWORD[s.w || "fresh"]))])}; this plan is ${WWORD[x.w]}.`;
      case "nowater": return `No shared ${list(x.keys.map((k) => card._spKName(k)))} for every species at once (see Shared Water).`;
      case "pred": return `${P(card, x.a[0])} may eat ${names(card, x.b)}.`;
      case "mouth": return `${P(card, x.a[0])} grow to ${A(x.about)}${x.a[0].sz} in and can swallow ${names(card, x.b)}.`;
      case "aggr": return `${P(card, x.a[0])} are aggressive and may bully ${names(card, x.b)}.`;
      case "nip": return `${P(card, x.a[0])} nip fins; ${names(card, x.b)} have long fins.`;
      case "rivals": return `${P(card, x.a[0])} and ${names(card, x.b)} are both aggressive and may fight.`;
      case "pushy": return `${P(card, x.a[0])} are ${x.temp === "aggressive" ? "aggressive" : "semi-aggressive"} and may push around ${names(card, x.b)}, half their size or less.`;
      case "school": return `${P(card, x.s)} do best in a group of ${A(x.about)}${x.need}+; this plan has ${x.total}.`;
      case "size": return `${P(card, x.s)} need ${A(x.about)}${x.need}+ gal; this tank is ${x.gal} gal.`;
      case "length": return `${P(card, x.s)} grow to ${A(x.about)}${x.sz} in; a tank ${x.need}+ in long suits them, and this one is ${x.len} in.`;
      case "crowd": return x.lv === "bad" ? `Too many fish together: ${x.fish} fish suit ${A(x.about)}${x.need}+ gal; this tank is ${x.gal} gal.` : `A heavy load: ${x.fish} fish suit ${A(x.about)}${x.need}+ gal; this tank is ${x.gal} gal. Plan on strong filtration and more water changes.`;
      case "narrow": return `The shared ${card._spKName(x.k)} is narrow (${A(x.about)}${card._spRange(x.k, x.r)}): keep it steady.`;
      default: return "";
    }
  };
  const VERDICT = { bad: ["⚠️", "Conflicts To Check"], know: ["💡", "Worth Knowing"], good: ["✅", "Looks Good Together"] };
  const listHtml = (card, g) => {
    const all = PLANS.all();
    const item = (p) => {
      const t = tankOf(card, p.tank), inp = inputOf(card, p), gal = inp.gal;
      const sub = [t ? `For ${t.name}` : p.tank ? "Its Tank Is Gone" : "", gal ? `${gal} Gal` : "", t ? "" : (WATERS.find((x) => x[0] === p.w) || WATERS[0])[1], `${p.rows.length} Species`].filter(Boolean).join(" · ");
      return `<div role="listitem"><button type="button" class="sgdit" data-plnopen="${esc(p.id)}"><span class="sgdn"><b>${esc(p.name)}</b><span class="muted small">${esc(sub)}</span></span><span class="sgdgo" aria-hidden="true">›</span></button></div>`;
    };
    const free = !card._pro();
    return `<div class="muted small">Pick fish and invertebrates for a tank before you buy. Nothing changes in your tanks until you turn a plan into one.</div>
      <div class="sgdacts"><button type="button" class="primary" id="plnnew">${canAdd(card) ? "➕ New Plan" : "⭐ New Plan · Siphon Pro"}</button></div>
      ${h3("Your Plans")}${all.length ? `<div class="sgdlist" role="list">${all.map(item).join("")}</div>` : `<div class="muted sgdempty">No plans yet. Start one with New Plan, or open a tank's ⋮ menu and tap Plan Additions.</div>`}
      ${free ? `<div class="muted small">Siphon Free keeps ${FREE} plan; Siphon Pro keeps as many as you like.</div>` : ""}`;
  };
  const addResHtml = (card, g) => {
    const q = String(g.q || "").trim(); if (!q) return "";
    const res = S_(card).search(q, 8);
    // (Your Own Species, app/www/ownspecies.js: the ways to add one the guide doesn't have)
    const own = (more) => (ARC.OWNSP ? ARC.OWNSP.noMatchHtml(card, q, "plnq", more) : "");
    if (!res.length) return `<div class="muted sgdempty">Nothing in the guide matches “${esc(q)}”. Try another name, or the scientific name.</div>${own(false)}`;
    return `<div class="sgdlist" role="list">${res.map((x) => { const s = S_(card).byId(x.id); return `<div role="listitem"><button type="button" class="sgdit" data-plnadd="${esc(x.id)}"><span class="sgdn"><b>${esc(x.n)}</b><span class="muted small">${esc([s.g === "Invert" ? "Invertebrate" : s.g, (WATERS.find((w) => w[0] === (s.w || "fresh")) || WATERS[0])[1], +s.school > 1 ? `Groups Of ${s.school}+` : "", s.own ? "⭐ Your Species" : ""].filter(Boolean).join(" · "))}</span></span><span class="sgdgo" aria-hidden="true">＋</span></button></div>`; }).join("")}</div>${own(true)}`;
  };
  const summaryHtml = (card, g) => {
    const S = S_(card), d = g.draft, inp = inputOf(card, d), res = calc(S, inp);
    if (res.empty) return `${h3("Will It Fit?")}<div class="muted sgdempty">Add a species to see how the whole list fits together.</div>`;
    const [vi, vt] = VERDICT[res.verdict];
    const cr = res.crowd, pct = cr ? Math.round(cr.ratio * 100) : null;
    const crowd = cr ? `<div class="plncrowd lv-${cr.lv}"><span class="plnck">Stocking</span><b>${cr.about ? "About " : ""}${pct}%</b><span class="plnbar" aria-hidden="true"><i style="width:${Math.min(100, pct / 1.5).toFixed(0)}%"></i></span><span class="muted small">${esc(`${cr.fish} fish suit ${cr.about ? "about " : ""}${cr.need}+ gal; this tank is ${cr.gal} gal.`)}</span></div>`
      : inp.gal == null ? `<div class="muted small">Add the tank's size to check space and crowding.</div>` : "";
    const lines = (xs, cls) => xs.map((x) => `<div class="small ${cls} plnln">${esc(lineOf(card, x))}</div>`).join("");
    const water = res.water.length ? `${h3("Shared Water")}<div class="plnwater">${res.water.map((x) => `<div class="sptg"><span class="sptk">${esc(card._spKName(x.k))}</span>${x.r ? `<b>${x.about ? "About " : ""}${esc(card._spRange(x.k, x.r))}</b><span class="muted small">${x.n === 1 ? "From the one species with a range" : `Shared by all ${x.n}`}</span>` : `<b class="neg">No Overlap</b><span class="muted small">${esc(x.outliers.length ? `${list(x.outliers.slice(0, 3).map((o) => `${P(card, o)} (${card._spRange(x.k, o[x.k])})`))} fall outside what the rest share` : `${P(card, x.high)} want ${card._spRange(x.k, x.high[x.k])}; ${P(card, x.low)} want ${card._spRange(x.k, x.low[x.k])}`)}.</span>`}</div>`).join("")}</div>` : "";
    const groups = res.groups.length ? `${h3("Group Sizes")}${res.groups.map((x) => `<div class="sptg"><span class="sptk">${esc(x.s.n)}</span><b class="${x.ok ? "" : "neg"}">${x.ok ? "✓" : ""} ${x.total} Of ${x.about ? "About " : ""}${x.need}+</b><span class="muted small">${x.ok ? "Enough for a group" : `Needs ${x.need}+`}</span></div>`).join("")}` : "";
    const head = `<div class="plnverdict lv-${res.verdict}" role="status"><span aria-hidden="true">${vi}</span><b>${esc(vt)}</b></div>`;
    const pl = d.planted && P_(card) ? plants(P_(card), res) : [];
    const plHtml = d.planted ? `${h3("Plant Ideas")}${pl.length ? `<div class="sgdchips">${pl.map((p) => `<span class="sgdchip plnplant">${esc(p.n)}</span>`).join("")}</div><div class="muted small">Easy plants that need no CO2 and suit the shared temperature and pH.</div>` : `<div class="muted sgdempty">No easy plant suits this whole water window.</div>`}` : "";
    return `${h3("Will It Fit?")}${head}${crowd}${res.conflicts.length ? `<div class="plngrp"><div class="sphead">Conflicts</div>${lines(res.conflicts, "warnc")}</div>` : ""}${res.know.length ? `<div class="plngrp"><div class="sphead">Worth Knowing</div>${lines(res.know, "")}</div>` : ""}
      ${water}${groups}${plHtml}`;
  };
  const addsHtml = (card, g) => {
    const S = S_(card), inp = inputOf(card, g.draft);
    if (!combined(S, inp).length) return "";
    const adds = goodAdds(S, inp);
    return `${h3("Good Additions")}${adds.length ? `<div class="sgdlist" role="list">${adds.map((x) => `<div role="listitem"><button type="button" class="sgdit" data-plnadd="${esc(x.s.id)}" data-plnn="${x.count}"><span class="sgdn"><b>${esc(x.s.n)}</b><span class="muted small">${esc([x.s.temp ? String(x.s.temp).replace(/(^|-)([a-z])/g, (m, a, c) => a + c.toUpperCase()) : "", +x.s.sz > 0 ? `Grows To ${unc(x.s, "sz") ? "About " : ""}${x.s.sz} In` : "", x.count > 1 ? `Add ${x.count}` : "Add 1"].filter(Boolean).join(" · "))}</span></span><span class="sgdgo" aria-hidden="true">＋</span></button></div>`).join("")}</div><div class="muted small">Good tankmates for every species here that also fit this tank's space and shared water.</div>`
      : `<div class="muted sgdempty">No species in the guide is a good tankmate for all of these and still fits. Try a bigger tank or fewer kinds.</div>`}`;
  };
  const planHtml = (card, g) => {
    const d = g.draft, S = S_(card), t = tankOf(card, d.tank), inp = inputOf(card, d), busy = card._state.busy === "pln";
    const setup = t ? `<div class="muted small">Based on ${esc(t.name)}: ${inp.base.filter((r) => r.sp).length ? "its linked livestock counts as already in" : "it has no livestock linked to the species guide yet"}${inp.gal ? ` · ${inp.gal} gal` : ""}.</div>`
      : `<div class="plnsize"><label class="lf">Gallons<input id="plngal" inputmode="decimal" autocomplete="off" maxlength="8" value="${esc(d.gal || "")}" placeholder="e.g. 29"></label><span class="muted small plnor">Or Size In Inches</span>
        <div class="plndims">${["l", "w", "h"].map((k) => `<label class="lf">${{ l: "Length", w: "Width", h: "Height" }[k]}<input id="plnd${k}" inputmode="decimal" autocomplete="off" maxlength="6" value="${esc((d.dims && d.dims[k]) || "")}"></label>`).join("")}</div>
        ${!d.gal && galOf(d) ? `<div class="muted small">Using About ${galOf(d)} gal From Its Size.</div>` : d.gal ? `<div class="muted small">Using ${d.gal} gal.</div>` : ""}</div>
        <div class="sgdchips" role="radiogroup" aria-label="Water">${WATERS.map(([k, n]) => `<button type="button" class="sgdchip" role="radio" data-plnw="${k}" aria-checked="${d.w === k}" aria-pressed="${d.w === k}">${n}</button>`).join("")}</div>`;
    const rows = d.rows.map((r, i) => {
      const s = S.byId(r.sp), have = inp.base.filter((b) => b.sp === r.sp).reduce((a, b) => a + (+b.count || 0), 0);
      if (!s) return `<div class="plnrow"><span class="sgdn"><b>${esc(r.sp)}</b><span class="muted small">No longer in the guide.</span></span><button type="button" class="ib plnx" data-plnrm="${i}" aria-label="Remove">✕</button></div>`;
      return `<div class="plnrow"><span class="sgdn"><b>${esc(s.n)}</b><span class="muted small">${esc([have ? `${have} Already In` : "", +s.school > 1 ? `Groups Of ${unc(s, "school") ? "About " : ""}${s.school}+` : ""].filter(Boolean).join(" · "))}</span></span>
        <span class="plnstep"><button type="button" class="plnb" data-plnminus="${i}" aria-label="One Fewer ${esc(s.n)}">−</button><b class="plnc" aria-label="${r.count} ${esc(s.n)}">${r.count}</b><button type="button" class="plnb" data-plnplus="${i}" aria-label="One More ${esc(s.n)}">+</button></span>
        <button type="button" class="plnb plnx" data-plnrm="${i}" aria-label="Remove ${esc(s.n)}">✕</button></div>`;
    }).join("");
    const del = g.confirm === "del";
    return `<label class="lf">Plan Name<input id="plnname" autocomplete="off" maxlength="80" value="${esc(d.name)}" placeholder="${t ? `${esc(t.name)} Additions` : "e.g. Living Room 29"}"></label>
      ${setup}
      <button type="button" class="sgdchip plnplanted" id="plnplanted" aria-pressed="${!!d.planted}">${d.planted ? "✓ " : ""}Planted</button>
      ${h3("Species")}${rows ? `<div class="plnrows">${rows}</div>` : `<div class="muted sgdempty">No species yet. Search the guide below.</div>`}
      <label class="lf sgdsearch">Add A Species<input id="plnq" class="sgdq" type="search" autocomplete="off" maxlength="80" value="${esc(g.q || "")}" placeholder="e.g. Neon Tetra, Amano Shrimp"></label>
      <div id="plnres">${addResHtml(card, g)}</div>
      <div id="plnsum">${summaryHtml(card, g)}${addsHtml(card, g)}</div>
      <div class="sgdacts plnacts">
        <button type="button" class="primary" id="plnsave">Save Plan</button>
        <button type="button" class="primary alt" id="plnshare">Share Plan</button>
        ${t ? "" : `<button type="button" class="primary alt" id="plntank" ${busy ? "disabled" : ""}>${busy ? "Saving…" : "Turn Into Tank"}</button>`}
        ${g.fresh ? "" : `<button type="button" class="primary alt" id="plndup">Duplicate</button><button type="button" class="link danger" id="plndel">${del ? "Tap Again To Delete" : "Delete Plan"}</button>`}
      </div>
      <div class="muted small sgdnote">Worked out from the guide's typical ranges, sizes and temperaments. Individual fish vary, so use it as a guide.</div>`;
  };
  const html = (card) => {
    const g = st(card);
    const head = (title) => `<div class="overlay" id="ov"><div class="modal sgdm plnm" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(title)}</div><button class="x" id="close" aria-label="Back">${ic("back") || "←"}</button></div>`;
    if (!g || !S_(card)) return `${head("Stocking Planner")}<div class="muted">The species guide is still loading. Try again in a moment.</div></div></div>`;
    let body, title = "Stocking Planner";
    try {
      if (g.view === "plan" && g.draft) { title = g.fresh ? (g.draft.tank ? "Plan Additions" : "New Plan") : g.draft.name || "Plan"; body = planHtml(card, g); }
      else body = listHtml(card, g);
    } catch (e) { body = `<div class="muted">This page can't be shown. Go back and try again.</div>`; }
    return `${head(title)}<div class="sgdbody plnbody" data-plnv="${esc(g.view)}">${body}</div></div></div>`;
  };

  // ---------- actions ----------
  const addSp = (card, id, n) => {
    const g = st(card), d = g.draft, s = S_(card).byId(id); if (!s) return;
    const row = d.rows.find((x) => x.sp === id), c = n != null ? cnt(n) : Math.max(1, +s.school || 1);
    if (row) { card._toast(`✅ ${s.n} Is Already In The Plan`); return; }
    if (d.rows.length >= ROWS) { card._refuse(`⚠️ Not Added: A plan holds up to ${ROWS} species.`); return; }
    d.rows.push({ sp: id, count: c }); g.q = "";
    card._toast(`✅ Added To Plan: ${c} ${c === 1 ? s.n : card._spPl(s)}`);
    draw(card);
  };
  const turnIntoTank = async (card) => {
    const s = card._state, g = st(card), d = g.draft; if (s.busy || !d || d.tank) return;
    const S = S_(card), name = String(d.name || "").trim(), gal = galOf(d);
    if (!name) { card._refuse("⚠️ Not Saved: Give The Plan A Name First"); return; }
    if (card._model().tanks.some((t) => String(t.name).trim().toLowerCase() === name.toLowerCase())) { card._refuse(`⚠️ Not Saved: A tank called ${name} already exists. Rename the plan first.`); return; }
    if (card._atTankLimit && card._atTankLimit()) { card._refuse(`⚠️ Not Saved: Siphon Free covers ${card._freeTanks()} active tanks. Archive one, or get Siphon Pro.`); return; }
    const ids = d.rows.map((r) => r.sp).filter((id) => S.byId(id)), sug = card.suggestTargets(ids);
    const base = card._wpDefault().map((k) => ({ k })), wp = base.map((p) => { const n = sug.waterParams.find((x) => x.k === p.k); return n ? { ...p, lo: n.lo, hi: n.hi } : p; });
    sug.waterParams.forEach((n) => { if (!wp.some((p) => p.k === n.k)) wp.push({ k: n.k, lo: n.lo, hi: n.hi }); });
    const ch = { group: ids.length && ids.every((id) => S.byId(id).g === "Shrimp") ? "Shrimp" : "Fish", planned: true, added: localToday(), waterParams: wp,
      livestock: d.rows.filter((r) => S.byId(r.sp)).map((r) => ({ name: r.count === 1 ? S.byId(r.sp).n : card._spPl(S.byId(r.sp)), count: r.count, species: r.sp })) };
    if (gal) { ch.volume = gal; ch.volumeUnit = "gal"; }
    if (d.dims && d.dims.l && d.dims.w && d.dims.h) Object.assign(ch, { dimL: d.dims.l, dimW: d.dims.w, dimH: d.dims.h, dimUnit: "in" });
    if (d.planted) ch.waterPreset = "planted";
    if (dirty(g)) save(card, true);
    s.busy = "pln"; draw(card);
    const res = await card._script("fish_tank_update", { tank: name, changes: ch, add: true });
    s.busy = null;
    if (!res.ok) { card._toast(`⚠️ Not Saved: ${res.error}`); draw(card); return; }
    const it = card._items("todo.fish_tanks").find((x) => { try { return JSON.parse(x.description).id === res.id; } catch (e) { return false; } });
    const made = it ? it.description : null;
    card._spUndoToast(`✅ Planned Tank Made: ${name}`, () => undoTank(card, res.id, made, name));
    draw(card);
  };
  // Undo: the tank goes again (with a deletion marker for the sync), unless it changed since
  const undoTank = async (card, id, made, name) => {
    const it = card._items("todo.fish_tanks").find((x) => { try { return JSON.parse(x.description).id === id; } catch (e) { return false; } });
    if (!it) { card._toast("⚠️ Couldn't Undo: The Tank Is Gone Already"); return; }
    if (made && it.description !== made) { card._toast("⚠️ Couldn't Undo: The Tank Changed Since"); return; }
    try {
      await card._hass.callService("todo", "remove_item", { entity_id: "todo.fish_tanks", item: it.uid });
      await card._tombstone("todo.fish_tanks", it);
      card._toast(`↩️ Undone: ${name} Removed`);
    } catch (e) { card._toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
    card._render();
  };
  const share = async (card) => {
    const g = st(card), d = g.draft, text = shareText(S_(card), d, inputOf(card, d), (k, r) => card._spRange(k, r));
    try {
      if (W.navigator && W.navigator.share) { await W.navigator.share({ title: d.name, text }); card._toast("✅ Plan Shared"); return; }
      if (W.navigator && W.navigator.clipboard && W.navigator.clipboard.writeText) { await W.navigator.clipboard.writeText(text); card._toast("✅ Plan Copied: Paste it anywhere."); return; }
      throw new Error("Sharing isn't available here");
    } catch (e) { if (e && e.name === "AbortError") { card._toast("Share Cancelled"); return; } card._toast(`⚠️ Couldn't Share: ${(e && e.message) || e}`); }
  };
  const bindAdds = (card, root) => root.querySelectorAll("[data-plnadd]").forEach((b) => b.addEventListener("click", () => addSp(card, b.dataset.plnadd, b.dataset.plnn != null ? +b.dataset.plnn : null)));
  const bind = (card) => {
    const s = card._state, r = card.shadowRoot;
    r.getElementById("plnopen")?.addEventListener("click", () => open(card, {}));
    r.getElementById("plnadd")?.addEventListener("click", () => { const u = s.open; open(card, { tank: u }); });
    if (s.modal !== "planner" || !s.pln) return;
    const g = s.pln;
    r.getElementById("plnnew")?.addEventListener("click", () => { if (gate(card)) startNew(card, {}); });
    r.querySelectorAll("[data-plnopen]").forEach((b) => b.addEventListener("click", () => edit(card, b.dataset.plnopen)));
    if (g.view !== "plan" || !g.draft) return;
    const d = g.draft;
    r.getElementById("plnname")?.addEventListener("input", (e) => { d.name = e.target.value; });
    // junk is refused naming the box (ARC.readNum), never dropped without a word; Gallons or Size In Inches, one at a time
    // (ARC.EITHER): a gallon number clears the size, a size clears the gallons, and the line under them says which is used
    const num = (id, label, set) => r.getElementById(id)?.addEventListener("change", (e) => {
      const A = window.ARC, x = A && A.readNum ? A.readNum(e.target.value, "value", label) : { v: posNum(e.target.value, 100000) };
      if (x.err) { card._toast(x.err); return; }
      if (x.v != null && !(x.v > 0 && x.v <= 100000)) { card._toast(`⚠️ ${label} Must Be More Than 0`); return; }
      set(x.v); draw(card);
    });
    num("plngal", "Gallons", (v) => { d.gal = v; if (v != null) d.dims = null; });
    for (const k of ["l", "w", "h"]) num(`plnd${k}`, { l: "Length", w: "Width", h: "Height" }[k], (v) => { d.dims = { ...(d.dims || {}), [k]: v }; if (v != null) d.gal = null; });
    r.querySelectorAll("[data-plnw]").forEach((b) => b.addEventListener("click", () => { d.w = b.dataset.plnw; draw(card); }));
    r.getElementById("plnplanted")?.addEventListener("click", () => { d.planted = !d.planted; draw(card); });
    r.querySelectorAll("[data-plnplus]").forEach((b) => b.addEventListener("click", () => { const x = d.rows[+b.dataset.plnplus]; if (x) { x.count = cnt(x.count + 1); draw(card); } }));
    r.querySelectorAll("[data-plnminus]").forEach((b) => b.addEventListener("click", () => { const x = d.rows[+b.dataset.plnminus]; if (x && x.count > 1) { x.count -= 1; draw(card); } }));
    r.querySelectorAll("[data-plnrm]").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.plnrm, x = d.rows[i]; if (!x) return; d.rows.splice(i, 1); draw(card);
      const sp = S_(card).byId(x.sp);
      card._spUndoToast(`✅ Removed From Plan: ${sp ? sp.n : x.sp}`, () => { const g2 = st(card); if (!g2 || g2.draft !== d) { card._toast("⚠️ That Undo Is Out Of Date"); return; } d.rows.splice(Math.min(i, d.rows.length), 0, x); card._toast("↩️ Undone: Species Back"); draw(card); });
    }));
    const q = r.getElementById("plnq");
    q?.addEventListener("input", () => { g.q = q.value; const box = r.getElementById("plnres"); if (box) { box.innerHTML = addResHtml(card, g); bindAdds(card, box); } });
    bindAdds(card, r);
    r.getElementById("plnsave")?.addEventListener("click", () => { if (save(card)) draw(card); });
    r.getElementById("plnshare")?.addEventListener("click", () => share(card));
    r.getElementById("plntank")?.addEventListener("click", () => turnIntoTank(card));
    r.getElementById("plndup")?.addEventListener("click", () => {
      if (!gate(card)) return;
      if (dirty(g) && !save(card, true)) return;
      const copy = { ...JSON.parse(JSON.stringify(d)), id: newId(), name: `${d.name} Copy`.slice(0, MAX), made: new Date().toISOString() };
      const res = PLANS.put(copy); if (!res) { card._toast("⚠️ Not Saved: This phone couldn't keep the copy."); return; }
      Object.assign(g, { id: res.id, draft: JSON.parse(JSON.stringify(res)), fresh: false, confirm: null });
      card._toast(`✅ Plan Duplicated: ${res.name}`); draw(card);
    });
    r.getElementById("plndel")?.addEventListener("click", () => {
      if (g.confirm !== "del") { g.confirm = "del"; draw(card); return; }
      const gone = PLANS.remove(g.id); g.confirm = null;
      if (!gone) { card._toast("⚠️ Not Deleted: This phone couldn't change its plans."); return; }
      Object.assign(g, { view: "list", draft: null, id: null, q: "" }); draw(card);
      card._spUndoToast(`🗑️ Plan Deleted: ${gone.plan.name}`, () => { card._toast(PLANS.restore(gone.plan, gone.at) ? `↩️ Undone: ${gone.plan.name} Back` : "⚠️ Couldn't Undo: This phone couldn't change its plans."); if (card._state.modal === "planner") draw(card); });
    });
  };
  const CSS = `
.plnm .lf { display: flex; flex-direction: column; gap: 6px; }
.plnm .lf input { min-height: 48px; font: inherit; box-sizing: border-box; width: 100%; }
.plnm .plnsize { display: flex; flex-direction: column; gap: 6px; }
.plnm .plndims { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.plnm .plnor { margin-top: 2px; }
.plnm .plnplanted { align-self: flex-start; }
.plnm .plnrows { display: flex; flex-direction: column; gap: 6px; }
.plnm .plnrow { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 10px; border-radius: 14px; border: 1px solid var(--t-line); background: var(--a-s1, rgba(124,196,255,.05)); }
.plnm .plnrow .sgdn { flex: 1 1 140px; }
.plnm .plnstep { display: flex; align-items: center; gap: 4px; }
.plnm .plnb { min-width: 48px; min-height: 48px; border-radius: 24px; border: 1px solid var(--t-line); background: transparent; color: var(--a-tx, var(--t-ink)); font: inherit; font-size: 1.15em; cursor: pointer; }
.plnm .plnc { min-width: 2.2em; text-align: center; }
.plnm .plnverdict { display: flex; gap: 8px; align-items: center; padding: 12px 14px; border-radius: 14px; border: 1px solid var(--t-line); }
.plnm .plnverdict.lv-bad { border-color: var(--a-late, var(--t-late)); background: rgba(240,110,110,.10); }
.plnm .plnverdict.lv-know { border-color: var(--a-warn, var(--t-warn)); background: rgba(242,177,76,.10); }
.plnm .plnverdict.lv-good { border-color: var(--t-accent); background: rgba(95,224,208,.10); }
.plnm .plncrowd { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; align-items: center; padding: 8px 2px; }
.plnm .plncrowd .plnbar { grid-column: 1 / -1; height: 8px; border-radius: 4px; background: var(--t-line); overflow: hidden; }
.plnm .plncrowd .plnbar i { display: block; height: 100%; background: var(--t-accent); }
.plnm .plncrowd.lv-know .plnbar i { background: var(--a-warn, var(--t-warn)); }
.plnm .plncrowd.lv-bad .plnbar i { background: var(--a-late, var(--t-late)); }
.plnm .plncrowd .muted { grid-column: 1 / -1; }
.plnm .plngrp { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
.plnm .plnln { line-height: 1.4; overflow-wrap: anywhere; }
.plnm .plnwater .sptg, .plnm .sptg { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; padding: 6px 0; }
.plnm .sptk { min-width: 4.5em; color: var(--t-soft); }
.plnm .neg { color: var(--a-late, var(--t-late)); }
.plnm .plnplant { cursor: default; min-height: 0; padding: 6px 12px; }
.plnm .plnacts .link.danger { min-height: 48px; color: var(--a-late, var(--t-late)); }
`;
  ARC.PLANNER = { html, bind, open, back, calc, goodAdds, plants, shareText, combined, galOf, inputOf, CSS, PLANS, FREE };
})();
