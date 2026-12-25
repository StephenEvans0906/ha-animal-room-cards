// Breeding (the Siphon app only; tests 1420-1429). Built on the log kinds that already exist (Berried, Birth, Count, Loss,
// Sale, Move Livestock) plus two the app adds: Spawn (eggs laid, with how many if known) and Fry Seen. None of the new
// ones change a livestock count; Birth adds as it always did, and fry go to a grow-out tank with Move Livestock (marked
// `fry: true` on both halves, so the Breeding view can count Fry Moved).
//   * the tank page's Livestock tab: a Breeding card per animal: "Berried Since Dec 10 · Hatch Around Jan 9" for shrimp,
//     what was seen (Berried, Spawn, Fry Seen, Fry Moved, Births), a colony chart from the row's own count history
//     (FishLogic.rowHistory: the same replay as the count), and buttons that open Log Something on that animal, or Move
//     Livestock marked as fry
//   * the Tanks screen's ⋮ menu: Breeding, the whole room: who's berried now, expected hatches, colony growth this month
//     (the growth numbers are Siphon Pro, like the water insights; the rest is free)
// Hatch timing: the species guide's `brood: [min, max]` days (and `broodTyp`; `broodAbout`: one source only, shown as
// "About") when the linked species has them; otherwise
// a general dwarf shrimp default (3 to 5 weeks, typically about 30 days), shown as "About". The rules below are pure
// (node-testable through ARC.BREED); the page only draws and opens the card's own forms. Not in the dashboard bundle, so
// the dashboard card never shows any of it.
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.BREED) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const str = (x) => (x == null ? "" : String(x));
  const ic = (n, s = 20) => (ARC.APP && ARC.APP.ic ? ARC.APP.ic(n, s) : "");
  const key = (x) => str(x).toLowerCase().replace(/\s+/g, " ").trim();
  const DAYMS = 86400000;
  const dn = (d) => Date.parse(`${d}T00:00:00Z`);
  const real = (d) => /^\d{4}-\d{2}-\d{2}$/.test(str(d)) && !isNaN(dn(d)) && new Date(dn(d)).toISOString().slice(0, 10) === d;
  const addD = (d, n) => new Date(dn(d) + n * DAYMS).toISOString().slice(0, 10);
  const diffD = (a, b) => Math.round((dn(b) - dn(a)) / DAYMS);
  const fmtN = (n) => (typeof n === "number" && isFinite(n) ? n.toLocaleString("en-US") : str(n));
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // "Dec 10"; a date more than ~10 months away carries its year ("Dec 10, 2025")
  const day = (d, today) => { if (!real(d)) return ""; const s = `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`; return today && Math.abs(diffD(today, d)) > 300 ? `${s}, ${d.slice(0, 4)}` : s; };

  // ---------- hatch timing ----------
  // a general dwarf shrimp default (Neocaridina and Caridina: eggs carried 3 to 5 weeks, about 30 days in a warm tank)
  const DEF = { min: 21, max: 35, typ: 30, guide: false };
  const broodOf = (sp) => {
    const b = sp && Array.isArray(sp.brood) ? sp.brood.map(Number) : null;
    if (!b || b.length !== 2 || !b.every((x) => isFinite(x) && x > 0) || b[0] > b[1]) return null;
    const typ = isFinite(+sp.broodTyp) && +sp.broodTyp >= b[0] && +sp.broodTyp <= b[1] ? +sp.broodTyp : Math.round((b[0] + b[1]) / 2);
    return { min: b[0], max: b[1], typ, guide: true, ...(sp.broodAbout ? { about: true } : {}) }; // (broodAbout: only one source gives the figure)
  };
  const SNAIL = /snail|nerite|ramshorn|ramshorns|mystery|apple snail|bladder|trumpet|\bmts\b|rabbit snail|assassin/i;
  const SHRIMP = /shrimp|caridina|neocaridina|\bcrs\b|\bcbs\b|amano|bee\b|taiwan bee|tiger bee|blue velvet|sakura|bloody mary|blue dream|rili|orange sunkist|snowball|chocolate|yellow goldenback/i;
  const NOT_SHRIMP = /snail|nerite|ramshorn|limpet|fish|pleco|otocinclus|cory|tetra|guppy|rasbora|betta/i;
  const INVERT = /crayfish|crawfish|lobster|crab|cpo|cherax|procambarus/i;
  const speciesOf = (row) => { const S = W.SpeciesData; const id = row && (row.species || row.sp); return id && S && S.byId ? S.byId(id) : null; };
  // what kind of animal a livestock row is: "shrimp" | "snail" | "invert" | "fish" | "other"
  const kindOf = (row, tank, sp) => {
    const g = sp && sp.g, n = str(row && row.name);
    if (g === "Shrimp") return "shrimp";
    if (g === "Snail") return "snail";
    if (g === "Crab" || g === "Crayfish" || g === "Invert") return "invert";
    if (g === "Fish") return "fish";
    if (g) return "other";
    if (SNAIL.test(n)) return "snail";
    if (INVERT.test(n)) return "invert";
    if (SHRIMP.test(n) || (tank && tank.group === "Shrimp" && !NOT_SHRIMP.test(n))) return "shrimp";
    if (tank && (tank.group === "Fish" || /fish|tetra|guppy|guppies|platy|platies|molly|mollies|swordtail|endler|rasbora|betta|pleco|cory|corydoras|killi|cichlid|apisto|ricefish|medaka/i.test(n))) return "fish";
    return "other";
  };
  // the egg-carrying window for a row: the guide's when its species has one, else the shrimp default (null: not shrimp)
  const windowOf = (row, tank, sp) => { const g = broodOf(sp); if (g) return g; return kindOf(row, tank, sp) === "shrimp" ? DEF : null; };
  // The berried spell going on now, from a row's Berried dates and the dates its young appeared (Fry Seen, Birth):
  // Berried entries after the last young; a new spell starts when one is logged more than the window's longest after the
  // spell began. It is over once young are logged, or when nothing berried was logged for the longest window plus a week.
  // Returns null, or {since, last, count, from, to, hatch, state: "waiting" | "due" | "late", about}
  const episode = (berried, young, today, win) => {
    const ends = (young || []).filter(real).sort(), lastEnd = ends.length ? ends[ends.length - 1] : "";
    const xs = (berried || []).filter((b) => b && real(b.date) && b.date <= today && b.date > lastEnd).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (!xs.length) return null;
    const w = win || null, max = w ? w.max : 35;
    let start = xs[0], count = null;
    for (const b of xs) { if (diffD(start.date, b.date) > max) { start = b; count = null; } if (+b.count > 0) count = Math.max(count || 0, +b.count); }
    const last = xs[xs.length - 1].date;
    if (diffD(last, today) > max + 7) return null;
    const out = { since: start.date, last, count };
    if (!w) return out;
    out.from = addD(start.date, w.min); out.to = addD(start.date, w.max); out.hatch = addD(start.date, w.typ); out.about = !w.guide || !!w.about;
    out.state = today < out.from ? "waiting" : today <= out.to ? "due" : "late";
    return out;
  };
  // "Berried Since Dec 10 · Hatch Around Jan 9" (About: the default, not the guide's figure)
  const epText = (ep, today) => {
    if (!ep) return "";
    const head = `Berried Since ${day(ep.since, today)}${ep.count ? ` · ${fmtN(ep.count)} Seen` : ""}`;
    if (!ep.hatch) return head;
    if (ep.state === "waiting") return `${head} · Hatch ${ep.about ? "About" : "Around"} ${day(ep.hatch, today)}`;
    if (ep.state === "due") return `${head} · Hatching Any Day Now`;
    return `${head} · Hatch Was Due ${day(ep.hatch, today)}`;
  };

  // ---------- a row's breeding facts ----------
  // does log entry d belong to livestock row x of tank t (its row id, its name or an old name; a breeding entry with no
  // name counts for a tank's only row)
  const rowsOf = (t) => (Array.isArray(t && t.livestock) ? t.livestock : []).filter((x) => x && typeof x === "object" && str(x.name).trim());
  const mineFor = (t, x, d) => {
    if (!d || !(d.tankId === t.id || (d.fx && d.fx.tank === t.id))) return false;
    const rid = x.base && x.base.rid;
    if (d.rid != null && rid != null) return str(d.rid) === str(rid);
    if (d.row != null) return str(d.row) === str(x.name) || (x.base && Array.isArray(x.base.names) && x.base.names.some((n) => key(n) === key(d.row)));
    if (!str(d.what).trim()) return rowsOf(t).length === 1;
    return key(d.what) === key(x.name) || (x.base && Array.isArray(x.base.names) && x.base.names.some((n) => key(n) === key(d.what)));
  };
  const KINDS = ["berried", "spawn", "fry", "birth"];
  // logs: plain log records (all tanks); today: "YYYY-MM-DD"
  const rowFacts = (t, x, logs, today) => {
    const sp = speciesOf(x), kind = kindOf(x, t, sp), win = windowOf(x, t, sp);
    const mine = (logs || []).filter((d) => d && KINDS.includes(d.type) && real(d.date) && d.date <= today && mineFor(t, x, d));
    const of = (ty) => mine.filter((d) => d.type === ty).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const sum = (xs) => xs.reduce((a, d) => a + (+d.count > 0 ? +d.count : 0), 0);
    const FL = W.FishLogic, hist = FL && FL.rowHistory ? FL.rowHistory(t, logs, x.name) : { points: [], now: null };
    const moved = hist.points.filter((p) => p.move === "out" && p.fry);
    const b = of("berried"), sw = of("spawn"), fr = of("fry"), bi = of("birth");
    const ep = episode(b, fr.concat(bi).map((d) => d.date), today, win);
    const last = (xs) => (xs.length ? xs[xs.length - 1].date : "");
    return {
      name: str(x.name), kind, sp, win, ep, now: hist.now, points: hist.points,
      berried: { n: b.length, last: last(b) }, spawn: { n: sw.length, last: last(sw), eggs: sum(sw) }, fry: { n: fr.length, last: last(fr), seen: sum(fr) },
      moved: { n: moved.length, total: moved.reduce((a, p) => a + p.count, 0), last: moved.length ? moved[moved.length - 1].date : "" },
      births: { n: bi.length, last: last(bi), total: sum(bi) },
      any: mine.length > 0 || moved.length > 0,
      colony: kind === "shrimp" || kind === "snail" || bi.length > 0,
    };
  };
  // the row's number on a date (the last point on or before it; 0 before its first)
  const nOn = (points, date) => { let n = 0; for (const p of points) { if (p.date <= date) n = p.n; else break; } return n; };
  // this month: the number at the start of the month, now, and how many were born in it
  const growth = (f, today) => {
    const m0 = `${today.slice(0, 7)}-01`, before = addD(m0, -1);
    const start = nOn(f.points.filter((p) => p.date <= before), before), now = f.now != null ? f.now : nOn(f.points, today);
    const born = f.points.filter((p) => p.type === "birth" && p.date >= m0 && p.date <= today).reduce((a, p) => a + p.count, 0);
    return { start, now, change: now - start, born };
  };

  // ---------- the colony chart (Siphon's chart style: the Water tab's line and dots, its axis labels and caption) ----------
  const chartHtml = (f, today) => {
    const pts = f.points.filter((p) => p.date <= today);
    if (!pts.length) return "";
    const now = f.now != null ? f.now : pts[pts.length - 1].n;
    const all = pts.map((p) => ({ date: p.date, n: p.n, birth: p.type === "birth" })).concat(pts[pts.length - 1].date < today || now !== pts[pts.length - 1].n ? [{ date: today, n: now, now: true }] : []);
    if (all.length < 2) return `<div class="muted small">Log another Count, Birth or Move to see ${esc(f.name)} over time.</div>`;
    const Wd = 300, H = 120, t0 = dn(all[0].date), t1 = dn(all[all.length - 1].date), span = t1 - t0 || DAYMS;
    const ns = all.map((p) => p.n); let y0 = Math.min(...ns), y1 = Math.max(...ns); const pad = (y1 - y0) * 0.12 || Math.max(y1 * 0.1, 1); y0 = Math.max(0, y0 - pad); y1 += pad;
    const px = (d) => 40 + ((dn(d) - t0) / span) * (Wd - 46), py = (v) => H - 6 - ((v - y0) / (y1 - y0 || 1)) * (H - 12);
    // a count holds until the next entry changes it: steps, not slopes
    let line = ""; all.forEach((p, i) => { const x = px(p.date).toFixed(1), y = py(p.n).toFixed(1); line += i ? ` ${x},${py(all[i - 1].n).toFixed(1)} ${x},${y}` : `${x},${y}`; });
    const dots = all.map((p) => { const cx = px(p.date).toFixed(1), cy = py(p.n).toFixed(1); return p.birth ? `<circle cx="${cx}" cy="${cy}" r="3.2" fill="var(--t-ok, #5fe0d0)"/>` : `<circle cx="${cx}" cy="${cy}" r="2.6" fill="var(--t-accent)"/>`; }).join("");
    const lo = Math.min(...ns), hi = Math.max(...ns), births = all.some((p) => p.birth);
    return `<div class="wcwrap brchartw"><svg class="hist wchart2 brchart" role="img" aria-label="${esc(`${f.name} Count Over Time: ${fmtN(all[0].n)} On ${day(all[0].date, today)}, ${fmtN(now)} Now`)}" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none"><polyline points="${line}" fill="none" stroke="var(--t-accent)" stroke-width="1.6" vector-effect="non-scaling-stroke"/>${dots}</svg><span class="wcax" style="top:${(py(hi) / H * 100).toFixed(1)}%" aria-hidden="true">${esc(fmtN(hi))}</span>${hi !== lo ? `<span class="wcax" style="top:${(py(lo) / H * 100).toFixed(1)}%" aria-hidden="true">${esc(fmtN(lo))}</span>` : ""}</div>
      <div class="muted small">${esc(day(all[0].date, today))} To Today · Low ${esc(fmtN(lo))} · High ${esc(fmtN(hi))} · Now ${esc(fmtN(now))}${births ? " · Green Dots: Births" : ""}</div>`;
  };

  // ---------- the tank page's Livestock tab ----------
  const logsOf = (card) => card._model().logs.map((l) => l._d).filter(Boolean);
  const today = () => (ARC.todayStr ? ARC.todayStr() : new Date().toISOString().slice(0, 10));
  const canLog = (card, t) => !t.archived && !t.planned && !(card._isPaused && card._isPaused(t));
  const stat = (label, v) => `<span class="brst"><span class="brsl">${esc(label)}</span> <span>${esc(v)}</span></span>`;
  const rowCard = (card, t, f, td, open, others) => {
    const lines = [];
    if (f.berried.n) lines.push(stat("Berried", `${f.berried.n}× · Last ${day(f.berried.last, td)}`));
    if (f.spawn.n) lines.push(stat("Spawn", `${f.spawn.n}×${f.spawn.eggs ? ` · ${fmtN(f.spawn.eggs)} Eggs` : ""} · Last ${day(f.spawn.last, td)}`));
    if (f.fry.n) lines.push(stat("Fry Seen", `${f.fry.seen ? `${fmtN(f.fry.seen)} · ` : ""}Last ${day(f.fry.last, td)}`));
    if (f.moved.n) lines.push(stat("Fry Moved", `${fmtN(f.moved.total)} · Last ${day(f.moved.last, td)}`));
    if (f.births.n) lines.push(stat("Births", `${fmtN(f.births.total)}${f.births.total ? "" : ` (${f.births.n}×)`} · Last ${day(f.births.last, td)}`));
    const ep = f.ep, hdr = ep ? epText(ep, td) : f.births.n || f.fry.n ? `Young Last Seen ${day([f.births.last, f.fry.last].filter(Boolean).sort().pop(), td)}` : f.any ? "" : "Nothing logged yet.";
    const about = ep && ep.about && ep.hatch ? (broodOf(f.sp) ? `<div class="muted small brabout">About: the guide's figure for ${esc(f.sp ? f.sp.n : f.name)} (${f.sp && f.sp.brood ? `${f.sp.brood[0]} to ${f.sp.brood[1]} days` : ""}) rests on one source.</div>` : `<div class="muted small brabout">About: a typical dwarf shrimp carries eggs 3 to 5 weeks (about 30 days). The guide has no figure for ${esc(f.sp ? f.sp.n : f.name)}.</div>`) : "";
    const btn = (ev, label, icon) => `<button type="button" class="primary alt brb" data-brlog="${esc(ev)}" data-brrow="${esc(f.name)}" aria-label="${esc(`Log ${label}: ${f.name}`)}">${ic(icon, 18)}${esc(label)}</button>`;
    const kindsHere = f.kind === "shrimp" ? ["berried", "fry", "birth"] : f.kind === "invert" || f.kind === "other" ? ["berried", "spawn", "fry", "birth"] : ["spawn", "fry", "birth"];
    const LBL = { berried: ["Berried", "egg"], spawn: ["Spawn", "egg"], fry: ["Fry Seen", f.kind === "shrimp" ? "shrimp" : "fish"], birth: ["Births", "plus"] };
    const acts = canLog(card, t) ? `<div class="bracts">${kindsHere.map((k) => btn(k, LBL[k][0], LBL[k][1])).join("")}${(f.now == null || f.now > 0) && others ? `<button type="button" class="primary alt brb" data-brmove="${esc(f.name)}" aria-label="${esc(`Move Fry: ${f.name}`)}">${ic("move", 18)}Move Fry</button>` : ""}</div>` : "";
    const chart = f.colony ? chartHtml(f, td) : "";
    const sub = [f.kind === "shrimp" ? "Shrimp" : f.kind === "snail" ? "Snails" : f.kind === "fish" ? "Fish" : f.kind === "invert" ? "Invertebrates" : "", f.now != null ? `${fmtN(f.now)} Now` : ""].filter(Boolean).join(" · ");
    return `<details class="lcard brrow" data-brrowcard="${esc(f.name)}" ${open ? "open" : ""}><summary><span class="brn"><b>${esc(f.name)}</b>${sub ? `<span class="muted small">${esc(sub)}</span>` : ""}</span>${hdr ? `<span class="brhd${ep && ep.state === "late" ? " warnc" : ""}">${esc(hdr)}</span>` : ""}</summary>
      ${about}${lines.length ? `<div class="brstats">${lines.join("")}</div>` : ""}${chart}${acts}</details>`;
  };
  const tankBlock = (card, t) => {
    try {
      if (!t || t.broken || t.planned) return "";
      const rows = rowsOf(t); if (!rows.length) return "";
      const td = today(), logs = logsOf(card), s = card._state, opened = (s.brOpen && s.brOpen[t.uid]) || {};
      const others = card._model().tanks.some((x) => !x.archived && !x.broken && x.uid !== t.uid && (!card._appIsKit || card._appIsKit(x) === card._appIsKit(t)));
      const facts = rows.map((x) => rowFacts(t, x, logs, td)).filter((f) => f.any || f.now == null || f.now > 0);
      if (!facts.length) return "";
      const recent = (f) => [f.berried.last, f.spawn.last, f.fry.last, f.births.last, f.moved.last].some((d) => d && diffD(d, td) <= 90);
      const cards = facts.map((f) => rowCard(card, t, f, td, f.name in opened ? opened[f.name] : !!f.ep || recent(f), others)).join("");
      return `${card._sect("Breeding")}<div class="brlist">${cards}</div>`;
    } catch (e) { return ""; }
  };

  // ---------- the whole room (Tanks ⋮ → Breeding) ----------
  const liveTanks = (card) => card._model().tanks.filter((t) => t && !t.broken && !t.archived && !t.planned && t.id && !(card._appIsKit && card._appIsKit(t)));
  const any = (card) => { try { return liveTanks(card).some((t) => rowsOf(t).length); } catch (e) { return false; } };
  const room = (card) => {
    const td = today(), logs = logsOf(card), out = { berried: [], hatches: [], growth: [], total: { start: 0, now: 0, born: 0 } };
    for (const t of liveTanks(card)) {
      for (const x of rowsOf(t)) {
        const f = rowFacts(t, x, logs, td);
        if (f.ep) out.berried.push({ t, f });
        if (f.ep && f.ep.hatch) out.hatches.push({ t, f });
        if (f.colony && f.points.length) { const g = growth(f, td); out.growth.push({ t, f, g }); out.total.start += g.start; out.total.now += g.now; out.total.born += g.born; }
      }
    }
    out.berried.sort((a, b) => (a.f.ep.since < b.f.ep.since ? -1 : 1));
    out.hatches.sort((a, b) => (a.f.ep.hatch < b.f.ep.hatch ? -1 : a.f.ep.hatch > b.f.ep.hatch ? 1 : 0));
    out.growth.sort((a, b) => b.g.change - a.g.change || a.f.name.localeCompare(b.f.name));
    return out;
  };
  const sign = (n) => (n > 0 ? `+${fmtN(n)}` : n < 0 ? `−${fmtN(-n)}` : "No Change");
  const html = (card) => {
    const td = today();
    const head = `<div class="overlay" id="ov"><div class="modal brm" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Breeding</div><button class="x" id="close" aria-label="Back">${ic("back", 24) || "←"}</button></div>`;
    let body;
    try {
      const R = room(card), pro = !card._pro || card._pro();
      const item = (x, line) => `<button type="button" class="britem" data-brgo="${esc(x.t.uid)}"><span class="brn"><b>${esc(x.f.name)}</b><span class="muted small">${esc(x.t.name)}</span><span class="small">${esc(line)}</span></span><span class="brgo" aria-hidden="true">›</span></button>`;
      const h3 = (t) => `<h3 class="brh3">${esc(t)}</h3>`;
      const ber = R.berried.length ? `<div class="brl">${R.berried.map((x) => item(x, epText(x.f.ep, td))).join("")}</div>` : `<div class="muted brempty">No berried females logged lately. Log Berried from a tank's Livestock tab when you see eggs.</div>`;
      const hat = R.hatches.length ? `<div class="brl">${R.hatches.map((x) => item(x, x.f.ep.state === "waiting" ? `${x.f.ep.about ? "About" : "Around"} ${day(x.f.ep.hatch, td)} · ${diffD(td, x.f.ep.hatch)} Day${diffD(td, x.f.ep.hatch) === 1 ? "" : "s"} To Go` : x.f.ep.state === "due" ? `Any Day Now · Due ${day(x.f.ep.hatch, td)}` : `Was Due ${day(x.f.ep.hatch, td)} · Log Fry Seen Or Births`)).join("")}</div>` : `<div class="muted brempty">No hatches expected. They show here once shrimp are logged as berried.</div>`;
      const grow = !R.growth.length ? `<div class="muted brempty">No colony counts yet. Log a Count, Birth or Move for your shrimp or snails to see them grow.</div>`
        : !pro ? `<div class="muted small">${R.growth.length} Colon${R.growth.length === 1 ? "y" : "ies"} Tracked</div><button type="button" class="primary alt brpro" id="brpro">⭐ Colony Growth With Siphon Pro</button>`
          : `<div class="brtot"><b>${esc(sign(R.total.now - R.total.start))}</b><span class="muted small">This Month Across ${R.growth.length} Colon${R.growth.length === 1 ? "y" : "ies"} · ${fmtN(R.total.start)} → ${fmtN(R.total.now)}${R.total.born ? ` · ${fmtN(R.total.born)} Born` : ""}</span></div><div class="brl">${R.growth.map((x) => item(x, `${sign(x.g.change)} · ${fmtN(x.g.start)} → ${fmtN(x.g.now)}${x.g.born ? ` · ${fmtN(x.g.born)} Born` : ""}`)).join("")}</div>`;
      body = `${h3("Berried Now")}${ber}${h3("Expected Hatches")}${hat}${h3(`Colony Growth In ${MON[+td.slice(5, 7) - 1]}`)}${grow}`;
    } catch (e) { body = `<div class="muted">This page can't be shown. Go back and try again.</div>`; }
    return `${head}<div class="brbody">${body}</div></div></div>`;
  };

  // ---------- taps ----------
  const bind = (card) => {
    const s = card._state, r = card.shadowRoot;
    r.getElementById("bropen")?.addEventListener("click", () => { Object.assign(s, { open: null, modal: "breed", editing: null, moving: null, editLog: null, confirmDel: null, appMenu: null }); card._render(); card._appFocus = "#mtitle"; if (card._appDoFocus) card._appDoFocus(); });
    // a row's card opened or closed by hand stays so while the tank is open
    r.querySelectorAll("[data-brrowcard]").forEach((d) => d.addEventListener("toggle", () => { const u = s.open; if (!u) return; s.brOpen = s.brOpen || {}; s.brOpen[u] = s.brOpen[u] || {}; s.brOpen[u][d.dataset.brrowcard] = d.open; }));
    r.querySelectorAll("[data-brlog]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); card._appLogFor(b.dataset.brlog, b.dataset.brrow); }));
    r.querySelectorAll("[data-brmove]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); card._appMoveFry(b.dataset.brmove); }));
    if (s.modal !== "breed") return;
    r.getElementById("brpro")?.addEventListener("click", () => card._getPro("breeding"));
    r.querySelectorAll("[data-brgo]").forEach((b) => b.addEventListener("click", () => {
      const u = b.dataset.brgo; if (!card._model().tanks.some((x) => x.uid === u)) return;
      Object.assign(s, { modal: null, open: u, ttab: "livestock", ttabKeep: true, appReturnBr: true }); card._render();
    }));
  };
  const CSS = `
.brlist { display: flex; flex-direction: column; gap: 8px; }
.brrow { padding: 0; }
.brrow > summary, .tpanel details.brrow > summary { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-height: 48px; padding: 12px 14px; cursor: pointer; list-style: none; box-sizing: border-box; text-align: left; }
.brrow > summary::-webkit-details-marker { display: none; }
.brrow > summary::after { content: "⌄"; position: absolute; right: 14px; top: 12px; color: var(--t-soft); }
.brrow { position: relative; }
.brrow[open] > summary::after { content: "⌃"; }
.brrow > :not(summary) { margin-left: 14px; margin-right: 14px; }
.brrow > :last-child { margin-bottom: 12px; }
.brn { display: flex; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; padding-right: 22px; }
.brhd { font-size: .95em; overflow-wrap: anywhere; }
.brstats { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.brst { display: inline-flex; flex-wrap: wrap; gap: 4px; align-items: baseline; padding: 6px 10px; border-radius: 12px; border: 1px solid var(--t-line); font-size: .9em; max-width: 100%; overflow-wrap: anywhere; }
.brsl { font-weight: 600; }
.brabout { margin-bottom: 8px; }
.tpanel .brchart, .brchart { height: auto; aspect-ratio: 300 / 120; border-radius: 8px; }
.brchartw { margin-top: 4px; }
.bracts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.bracts .brb { min-height: 48px; display: inline-flex; align-items: center; gap: 6px; flex: 1 1 auto; justify-content: center; }
.brm .brbody { display: flex; flex-direction: column; gap: 8px; padding-bottom: 24px; }
.brm .brh3 { margin: 16px 0 4px; font-size: 1.05em; font-weight: 600; color: var(--a-tx, var(--t-ink)); }
.brm .brl { display: flex; flex-direction: column; gap: 6px; }
.brm .britem { display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; min-height: 56px; padding: 10px 14px; border-radius: 14px; border: 1px solid var(--t-line); background: var(--a-s1, rgba(124,196,255,.05)); color: var(--a-tx, var(--t-ink)); font: inherit; text-align: left; cursor: pointer; }
.brm .britem .brn { flex: 1 1 auto; padding-right: 0; }
.brm .brgo { margin-left: auto; color: var(--t-soft); font-size: 1.2em; flex: none; }
.brm .brtot { display: flex; flex-direction: column; gap: 2px; padding: 4px 2px 8px; }
.brm .brtot b { font-size: 1.4em; }
.brm .brpro { min-height: 48px; }
.brm .brempty { padding: 4px 2px; }
`;
  ARC.BREED = { html, bind, tankBlock, any, room, rowFacts, episode, epText, windowOf, broodOf, kindOf, growth, chartHtml, nOn, day, DEF, CSS };
  if (typeof module === "object" && module.exports) module.exports = ARC.BREED;
})();
