// Corkbark's live enclosure readings, one display for every source (tests 7100-7110). Store builds too (no test-only
// markers here, and no source of its own): it shows what the sources it is given read.
//   - The Animals list: an animal with a live reading shows its temperature and humidity on its row, colored by the same
//     words and ranges as the animal page's row (rgovee.js status / rangesAt: day, night and the 2 ramp hours). A reading
//     too old, or a sensor error, says so, and is never shown as In Range.
//   - Today: a card at the top naming each animal off its target now ("Snakey: Too Cold · 71°F"); a tap opens the animal.
//     Nothing when every reading is in range (on the screen only: no notification).
//   - Under the Growth tab's Temperature and Humidity charts: the Low, the High and how many of the readings were in the
//     target band at their hour, for the chart's days (as the dashboard's history chart, cards/shared.js histChartHtml).
//   - Above those charts: the readings hour by hour for the last 24 hours or 7 days (series), over the target band as it
//     steps between day and night (bandSteps), from the first source with readings then.
// A source: { id, label, has(a), current(a) → { t (°F), rh, at (ms), error ("" or words), stale } | null,
//             history(a, fromMs, toMs) → [[ms, °F | null, % | null], …] | null, targets?(a) → ranges (rangesAt's) }
// The first source registered with { first: true } goes before the others; a source with a good reading now wins over
// one whose reading is old or in error. Corkbark Pro's Govee sensors are the store builds' one source (rgovee.js).
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && typeof root === "object") root.CorkbarkClimate = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const G = () => (root && root.CorkbarkGovee) || require("./rgovee.js");
  const isNum = (x) => typeof x === "number" && isFinite(x);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtT = (v) => `${(Math.round(v * 10) / 10).toFixed(1)}°F`, fmtH = (v) => `${Math.round(v)}%`;
  const CLS = { ok: "ok", warn: "warn", bad: "late" };

  // the Low, the High and the share in the band for one kind ("t" or "rh") of [[ms, °F, %], …] → null with no reading;
  // pct null when no reading had a range at its hour (hourOf: the phone's hour of a time, for tests)
  function statsOf(pts, tg, kind, hourOf) {
    const i = kind === "t" ? 1 : 2, hr = hourOf || ((ms) => new Date(ms).getHours());
    const vals = (pts || []).filter((p) => Array.isArray(p) && isNum(p[0]) && isNum(p[i]));
    if (!vals.length) return null;
    let lo = Infinity, hi = -Infinity, judged = 0, inside = 0;
    for (const p of vals) {
      const v = p[i]; if (v < lo) lo = v; if (v > hi) hi = v;
      const r = G().rangesAt(tg, hr(p[0]))[kind === "t" ? "t" : "rh"];
      if (r) { judged++; if (v >= r[0] && v <= r[1]) inside++; }
    }
    return { lo, hi, n: vals.length, pct: judged ? Math.round((inside / judged) * 100) : null };
  }
  // the target band hour by hour from fromMs to toMs: [{ x0, x1, lo, hi, phase }] (ms), a new step whenever the range at
  // the hour changes (day, night and the 2 ramp hours between: rangesAt), none where an hour has no range
  function bandSteps(tg, kind, fromMs, toMs, hourOf) {
    const hr = hourOf || ((ms) => new Date(ms).getHours()), out = [], H = 3600000;
    if (!isNum(fromMs) || !isNum(toMs) || toMs <= fromMs) return out;
    let cur = null;
    for (let x = fromMs; x < toMs; x = Math.min(toMs, Math.floor(x / H) * H + H)) {
      const g = G().rangesAt(tg, hr(x)), r = g[kind === "t" ? "t" : "rh"];
      if (cur && r && cur.lo === r[0] && cur.hi === r[1]) continue;
      if (cur) { cur.x1 = x; out.push(cur); }
      cur = r ? { x0: x, x1: toMs, lo: r[0], hi: r[1], phase: g.phase } : null;
    }
    if (cur) { cur.x1 = toMs; out.push(cur); }
    return out;
  }
  const statsText = (s, kind) => (s ? [`Low ${kind === "t" ? fmtT(s.lo) : fmtH(s.lo)}`, `High ${kind === "t" ? fmtT(s.hi) : fmtH(s.hi)}`, s.pct != null ? `${s.pct}% Of Readings In The Target Band` : ""].filter(Boolean).join(" · ") : "");

  // create({ now() }) → the display
  function create(o) {
    const now = (o && o.now) || (() => Date.now());
    const sources = [];
    function register(src, opt) {
      if (!src || typeof src.current !== "function" || sources.some((s) => s.id === src.id)) return;
      if (opt && opt.first) sources.unshift(src); else sources.push(src);
    }
    const call = (s, f, ...args) => { try { return typeof s[f] === "function" ? s[f](...args) : null; } catch (e) { return null; } };
    const has = (a) => !!a && !a.archived && sources.some((s) => call(s, "has", a));
    const good = (r) => r && !r.error && !r.stale && (isNum(r.t) || isNum(r.rh));
    const tgOf = (s, a) => call(s, "targets", a) || G().recordTgt(a && a.tgt);
    // the reading to show for an animal now: the first source with a good reading, else the first with anything
    function reading(a) {
      if (!a || a.archived) return null;
      let first = null;
      for (const s of sources) {
        const r = call(s, "current", a); if (!r) continue;
        const x = { ...r, src: s.id, label: r.label || s.label || "", tg: tgOf(s, a) };
        if (good(x)) return x;
        if (!first) first = x;
      }
      return first;
    }
    // the reading judged: { r, st } (st null for an old or failed reading: it is never In Range)
    function judged(a) {
      const r = reading(a); if (!r) return null;
      if (!good(r)) return { r, st: null };
      return { r, st: G().status({ tf: isNum(r.t) ? r.t : NaN, rh: isNum(r.rh) ? r.rh : NaN, tg: r.tg, hr: new Date(now()).getHours() }) };
    }
    // the Animals list row's line ("" with no reading)
    function rowInner(a) {
      const j = judged(a); if (!j) return "";
      const { r, st } = j;
      const val = (v, f, x) => `<span class="${x ? CLS[x.k] : ""}">${f(v)}</span>`;
      const vals = [isNum(r.t) ? `🌡️ ${val(r.t, fmtT, st && st.t)}` : "", isNum(r.rh) ? `💧 ${val(r.rh, fmtH, st && st.h)}` : ""].filter(Boolean).join(" · ");
      const word = r.error ? `<span class="warn">⚠️ ${esc(r.error)}</span>` : r.stale ? `<span class="warn">Sensor Not Reporting</span>` : st && st.k ? `<b class="${CLS[st.k]}">${esc(st.word)}</b>` : "";
      const from = r.label ? `<span class="muted clsrc"> · ${esc(r.label)}</span>` : "";
      return [vals, word].filter(Boolean).join(" · ") + from;
    }
    const rowHtml = (a) => (has(a) ? `<span class="k-row-sub aclim" data-clim="${esc(a.id)}">${rowInner(a)}</span>` : "");
    // the animals off their target now, worst first
    function offTarget(list) {
      const out = [];
      for (const a of list || []) { const j = judged(a); if (j && j.st && (j.st.k === "warn" || j.st.k === "bad")) out.push({ a, ...j }); }
      return out.sort((x, y) => (x.st.k === y.st.k ? 0 : x.st.k === "bad" ? -1 : 1));
    }
    // "Too Cold · 71°F · Too Dry · 40%": what is off, with its reading
    // (with the target it is judged by now, Stephen Jan 2 2027: "No targets?"): "A Bit Dry · 46% (Target 50–70%)"
    const tgtOf = (r, u) => (Array.isArray(r) && isNum(r[0]) && isNum(r[1]) ? ` (Target ${Math.round(r[0])}–${Math.round(r[1])}${u})` : "");
    const offText = (x) => [x.st.t && x.st.t.k !== "ok" ? `${x.st.t.word} · ${Math.round(x.r.t)}°F${tgtOf(x.st.tr, "°F")}` : "", x.st.h && x.st.h.k !== "ok" ? `${x.st.h.word} · ${fmtH(x.r.rh)}${tgtOf(x.st.hr, "%")}` : ""].filter(Boolean).join(" · ");
    function todayInner(list, kit) {
      const off = offTarget(list); if (!off.length) return "";
      const row = (x) => kit
        ? `<div class="trow k-row s-${x.st.k === "bad" ? "late" : "due"} clrow"><button type="button" class="tt k-row-tap" data-act="animal" data-id="${esc(x.a.id)}"><span class="k-row-av" aria-hidden="true">${kit.icon("thermo", 22)}</span><span class="k-row-main"><span class="tn k-row-t">${esc(x.a.name)}</span><span class="tx k-row-sub ${CLS[x.st.k]}">${esc(offText(x))}</span>${x.r.label ? `<span class="small muted">${esc(x.r.label)}</span>` : ""}</span></button></div>`
        : `<div class="trow s-${x.st.k === "bad" ? "late" : "due"} clrow"><button type="button" class="tt" data-act="animal" data-id="${esc(x.a.id)}"><div class="tn">🌡️ ${esc(x.a.name)}: ${esc(offText(x))}</div>${x.r.label ? `<div class="tx small muted">${esc(x.r.label)}</div>` : ""}</button></div>`;
      return `<div class="sect${kit ? " k-sect" : ""}" role="heading" aria-level="2">Off Target Now</div>${kit ? `<div class="k-group">${off.map(row).join("")}</div>` : off.map(row).join("")}`;
    }
    const todayHtml = (list, kit) => ((list || []).some(has) ? `<div id="tclim" data-climtoday>${todayInner(list, kit)}</div>` : "");
    // a chart's line: the first source with readings in the chart's days ("" with none)
    function statsLine(a, fromMs, toMs, kind) {
      if (!a) return "";
      for (const s of sources) {
        if (!call(s, "has", a)) continue;
        const pts = call(s, "history", a, fromMs, toMs);
        const st = statsOf(Array.isArray(pts) ? pts.filter((p) => p[0] >= fromMs && p[0] <= toMs) : [], tgOf(s, a), kind);
        if (st) return `<div class="small muted gstat">${esc(statsText(st, kind))}${s.label ? ` · ${esc(s.label)}` : ""}</div>`;
      }
      return "";
    }
    // the hour-by-hour chart's readings: the first source (in order) with readings of this kind between fromMs and toMs →
    // { id, label, pts: [[ms, v], …] oldest first, tg } | null
    function series(a, fromMs, toMs, kind) {
      if (!a) return null;
      const i = kind === "t" ? 1 : 2;
      for (const s of sources) {
        if (!call(s, "has", a)) continue;
        const h = call(s, "history", a, fromMs, toMs);
        const pts = (Array.isArray(h) ? h : []).filter((p) => Array.isArray(p) && isNum(p[0]) && isNum(p[i]) && p[0] >= fromMs && p[0] <= toMs).map((p) => [p[0], p[i]]).sort((x, y) => x[0] - y[0]);
        if (pts.length) return { id: s.id, label: s.label || "", pts, tg: tgOf(s, a) };
      }
      return null;
    }
    return { register, sources, has, reading, judged, rowInner, rowHtml, offTarget, offText, todayInner, todayHtml, statsLine, series };
  }
  return { create, statsOf, statsText, bandSteps };
});
