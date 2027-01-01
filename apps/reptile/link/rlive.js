// Corkbark's live enclosure readings from the owner's Home Assistant (test builds only, like the rest of www/link.js:
// apps/reptile/scripts/configure.js puts this file in it, and a store or iPhone build has no link.js).
// Each animal record may name its sensors (haTemp / haRh, as the Reptile Room card reads them). Read only: it never
// writes a state, and readings from Home Assistant are never saved as log entries (kept in memory, so nothing syncs).
//   - The animal page: the temperature and humidity now, how long ago they came, and a status word judged the way the
//     dashboard judges it (cards/shared.js habitatTgt / targetsAt): targets from sensor.reptile_habitat_data when it
//     has this animal, else the record's own `tgt`; hours from dayStart to dayEnd are day; the 2 hours after lights on
//     and after lights off are ramp hours, when the day and night ranges are combined. 3 °F or 10 points of humidity
//     outside the range is clearly off (the card's warning box); less is "A Bit" off (its Slightly Off line).
//   - The Growth tab's Temperature and Humidity charts: Home Assistant's hourly statistics for the chart's days
//     (recorder/statistics_during_period), or its history (history/history_during_period) for a sensor without
//     statistics, as a day and a night average for each date. A date with a hand-logged reading keeps that reading.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CorkbarkLive = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const HABITAT_SENSOR = "sensor.reptile_habitat_data";
  // the dashboard's own names for some of its animals (cards/shared.js HABITAT_KEYS)
  const HABITAT_KEYS = { gtp: "snakey", carpet: "betty", bp_jennie: "loki", cham: "kyle", frogs: "frogs" };
  const BIG = { t: 3, rh: 10 };
  const STALE_MS = 3 * 3600000, LIVE_MS = 60000, HIST_MS = 15 * 60000, HIST_DAYS = 10;
  const isNum = (x) => typeof x === "number" && isFinite(x);
  const num = (x) => { const n = typeof x === "number" ? x : parseFloat(x); return isFinite(n) ? n : null; };
  const pair = (r) => { const a = Array.isArray(r) && r.length === 2 ? r.map(num) : null; return a && a[0] != null && a[1] != null && a[0] <= a[1] ? a : null; };
  const span = (a, b) => (a && b ? [Math.min(a[0], b[0]), Math.max(a[1], b[1])] : a || b || null);
  const toF = (v, unit) => (unit === "°C" ? v * 9 / 5 + 32 : v);
  const fmtT = (v) => `${(Math.round(v * 10) / 10).toFixed(1)}°F`, fmtH = (v) => `${Math.round(v)}%`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dateOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  // the sensors an animal names (none: nothing is shown or asked for)
  const sensorsOf = (a) => ({ t: a && typeof a.haTemp === "string" && a.haTemp.trim() ? a.haTemp.trim() : "", h: a && typeof a.haRh === "string" && a.haRh.trim() ? a.haRh.trim() : "" });
  // targets: the dashboard's habitat sensor first (by sensorId, key, id, or the name in the temperature sensor), else the record's
  function habitatTgt(all, keys) {
    if (!all || typeof all !== "object") return null;
    for (const key of keys) {
      if (!key) continue;
      const k = String(key).toLowerCase(), x = all[HABITAT_KEYS[k] || k] || all[k];
      if (Array.isArray(x) && x.length >= 10 && x.slice(0, 10).every(isNum)) return { dayStart: x[0], dayEnd: x[1], tDay: [x[2], x[3]], rhDay: [x[4], x[5]], tNight: [x[6], x[7]], rhNight: [x[8], x[9]], src: "habitat" };
    }
    return null;
  }
  function recordTgt(t) {
    if (!t || typeof t !== "object") return null;
    const g = { dayStart: num(t.dayStart), dayEnd: num(t.dayEnd), tDay: pair(t.tDay), tNight: pair(t.tNight), rhDay: pair(t.rhDay), rhNight: pair(t.rhNight), src: "record" };
    return g.tDay || g.tNight || g.rhDay || g.rhNight ? g : null;
  }
  function targetsFor(a, habitat) {
    const fromEntity = (sensorsOf(a).t.match(/^sensor\.(.+?)_temp(erature)?$/) || [])[1];
    return habitatTgt(habitat, [a && a.sensorId, a && a.key, a && a.id, fromEntity]) || recordTgt(a && a.tgt);
  }
  // the ranges at an hour (0-23): { phase: "day" | "night" | "ramp", t, rh }
  function rangesAt(tg, hr) {
    if (!tg) return { phase: "day", t: null, rh: null };
    // no Lights On / Off on the record (Edit Animal sets them, Jan 1 2027): 7 am to 7 pm, as rgovee.js (Duet E6 #1)
    if (!isNum(tg.dayStart) || !isNum(tg.dayEnd)) tg = { ...tg, dayStart: 7, dayEnd: 19, tDay: tg.tDay || tg.tNight, tNight: tg.tNight || tg.tDay, rhDay: tg.rhDay || tg.rhNight, rhNight: tg.rhNight || tg.rhDay };
    const day = hr >= tg.dayStart && hr < tg.dayEnd;
    const ramp = (hr >= tg.dayStart && hr < tg.dayStart + 2) || (hr >= tg.dayEnd && hr < tg.dayEnd + 2);
    if (ramp) return { phase: "ramp", t: span(tg.tDay, tg.tNight), rh: span(tg.rhDay, tg.rhNight) };
    return day ? { phase: "day", t: tg.tDay || null, rh: tg.rhDay || null } : { phase: "night", t: tg.tNight || null, rh: tg.rhNight || null };
  }
  // one reading against its range: { k: "ok" | "warn" | "bad", word } (no range or no reading: null)
  function judge(v, r, kind) {
    if (!isNum(v) || !r) return null;
    const off = Math.max(r[0] - v, v - r[1], 0);
    if (!off) return { k: "ok", word: "In Range", off: 0 };
    const hi = v > r[1], big = off >= BIG[kind];
    const word = kind === "t" ? (hi ? (big ? "Too Hot" : "A Bit Warm") : (big ? "Too Cold" : "A Bit Cool")) : (hi ? (big ? "Too Humid" : "A Bit Humid") : (big ? "Too Dry" : "A Bit Dry"));
    return { k: big ? "bad" : "warn", word, off };
  }
  // status({ tf, rh, tg, hr }) → { phase, t, h, k, word }: k is the worse of the two; word names what is off
  function status({ tf, rh, tg, hr }) {
    const r = rangesAt(tg, hr), t = judge(tf, r.t, "t"), h = judge(rh, r.rh, "rh");
    const both = [t, h].filter(Boolean), rank = { ok: 0, warn: 1, bad: 2 };
    const k = both.length ? both.reduce((m, x) => (rank[x.k] > rank[m] ? x.k : m), "ok") : null;
    const off = both.filter((x) => x.k !== "ok").map((x) => x.word);
    return { phase: r.phase, tr: r.t, hr: r.rh, t, h, k, word: k == null ? "" : off.length ? off.join(" · ") : "In Range" };
  }
  // hourly points [[ms, v], …] → a day and a night average for each date (ramp hours left out: they are in between)
  function daily(pts, tg) {
    const day = {}, night = {};
    for (const [ms, v] of pts || []) {
      if (!isNum(ms) || !isNum(v)) continue;
      const ph = rangesAt(tg, new Date(ms).getHours()).phase;
      if (ph === "ramp") continue;
      const b = ph === "night" ? night : day, d = dateOf(ms);
      (b[d] = b[d] || []).push(v);
    }
    const out = (b) => Object.keys(b).sort().map((d) => ({ date: d, v: Math.round((b[d].reduce((s, x) => s + x, 0) / b[d].length) * 10) / 10 }));
    return { day: out(day), night: out(night) };
  }
  // hand-logged points win their date; Home Assistant's fill the others (between from and to), oldest first
  function merge(logged, ha, from, to) {
    const have = new Set(logged.map((p) => p.date));
    return logged.concat((ha || []).filter((p) => !have.has(p.date) && (!from || p.date >= from) && (!to || p.date <= to))).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  }
  const agoText = (ms, now) => { const m = Math.max(0, Math.floor((now - ms) / 60000)); if (m < 1) return "Just Now"; if (m < 60) return `${m} Min Ago`; const h = Math.floor(m / 60); if (h < 48) return `${h} ${h === 1 ? "Hour" : "Hours"} Ago`; return `${Math.round(h / 24)} Days Ago`; };

  // ---- Home Assistant (through the link's read(), its own sign-in) ----
  // the states now: subscribe_entities for just these, its first message, then unsubscribed
  function statesOf(conn, ids, ms = 15000) {
    return new Promise((resolve, reject) => {
      let un = null, done = false;
      const end = (err, v) => { if (done) return; done = true; clearTimeout(t); if (un) un(); if (err) reject(err); else resolve(v); };
      const t = setTimeout(() => end(new Error("Home Assistant didn't send the readings.")), ms);
      conn.subscribe({ type: "subscribe_entities", entity_ids: ids }, (ev) => { if (ev && ev.a) end(null, ev.a); })
        .then((u) => { un = u; if (done) u(); }, (e) => end(e));
    });
  }
  const parseState = (x) => {
    if (!x) return null;
    const v = num(x.s), at = Math.max(num(x.lu) || 0, num(x.lc) || 0) * 1000;
    return { v, at: at || null, unit: (x.a && x.a.unit_of_measurement) || "", attrs: x.a || {} };
  };
  async function readNow(conn, s) {
    const ids = [s.t, s.h, HABITAT_SENSOR].filter(Boolean);
    const a = await statesOf(conn, ids);
    const t = parseState(a[s.t]), h = parseState(a[s.h]), hab = a[HABITAT_SENSOR];
    return {
      t: t && t.v != null ? { v: toF(t.v, t.unit), at: t.at, unit: t.unit } : null,
      h: h && h.v != null ? { v: h.v, at: h.at } : null,
      habitat: hab && hab.a && hab.a.targets && typeof hab.a.targets === "object" ? hab.a.targets : null,
    };
  }
  async function readHist(conn, s, fromMs, toMs, unitT) {
    const ids = [s.t, s.h].filter(Boolean), out = {};
    let st = {};
    try {
      st = await conn.call({ type: "recorder/statistics_during_period", start_time: new Date(fromMs).toISOString(), end_time: new Date(toMs).toISOString(), statistic_ids: ids, period: "hour", types: ["mean"], units: { temperature: "°F" } }) || {};
    } catch (e) { st = {}; }
    for (const id of ids) {
      const rows = Array.isArray(st[id]) ? st[id] : [];
      out[id] = rows.map((r) => [typeof r.start === "number" ? (r.start < 1e11 ? r.start * 1000 : r.start) : Date.parse(r.start), num(r.mean)]).filter((p) => isNum(p[0]) && p[1] != null);
    }
    // a sensor without statistics: its recorded history (Home Assistant keeps about 10 days of it), hour by hour
    const bare = ids.filter((id) => !out[id].length);
    if (bare.length) {
      const h = await conn.call({ type: "history/history_during_period", start_time: new Date(Math.max(fromMs, toMs - HIST_DAYS * 86400000)).toISOString(), end_time: new Date(toMs).toISOString(), entity_ids: bare, minimal_response: true, no_attributes: true, significant_changes_only: false }) || {};
      for (const id of bare) {
        const hours = {};
        for (const p of Array.isArray(h[id]) ? h[id] : []) { const ms = (num(p.lu) || num(p.lc) || 0) * 1000, v = num(p.s); if (ms && v != null) { const k = Math.floor(ms / 3600000); (hours[k] = hours[k] || []).push(v); } }
        out[id] = Object.keys(hours).map((k) => [+k * 3600000 + 1800000, hours[k].reduce((a, b) => a + b, 0) / hours[k].length]);
        if (id === s.t) out[id] = out[id].map(([ms, v]) => [ms, toF(v, unitT)]);
      }
    }
    return { t: s.t ? out[s.t] || [] : [], h: s.h ? out[s.h] || [] : [] };
  }

  // create({ read(fn), now(), signedIn(), onChange(id), toast(msg) }): the animal page's row and the charts' points
  function create(o) {
    const now = o.now || (() => Date.now());
    const live = {}, hist = {}, busy = {};
    let habitat = null;
    const changed = (id) => { try { if (o.onChange) o.onChange(id); } catch (e) { /* redrawn later */ } };
    function fetchLive(a, manual) {
      const s = sensorsOf(a), key = "l:" + a.id;
      if (busy[key]) return busy[key];
      busy[key] = o.read((conn) => readNow(conn, s)).then((r) => {
        if (r.habitat) habitat = r.habitat;
        live[a.id] = { ...r, got: now(), err: false };
        if (manual) toast(r.t || r.h ? "✅ Readings Updated" : "⚠️ Home Assistant Has No Reading For These Sensors");
        return true;
      }, () => {
        const old = live[a.id] || {};
        live[a.id] = { ...old, got: now(), err: true };
        if (manual) toast("⚠️ Couldn't Reach Home Assistant");
        return false;
      }).finally(() => { delete busy[key]; changed(a.id); });
      return busy[key];
    }
    const toast = (m) => { try { if (o.toast) o.toast(m); } catch (e) { /* no toast */ } };
    // the row on the animal page ("" when the animal names no sensor or the link is signed out)
    function html(a) {
      const s = sensorsOf(a);
      if (!a || (!s.t && !s.h) || !o.signedIn()) return "";
      const L = live[a.id];
      if (!L || now() - L.got > LIVE_MS) { if (!busy["l:" + a.id]) fetchLive(a, false); }
      const btn = `<div class="tdo"><button type="button" class="qb" data-live="refresh" data-id="${esc(a.id)}">${L && L.err ? "Try Again" : "Refresh"}</button></div>`;
      if (!L) return `<div class="trow s-soon livers" id="live_${esc(a.id)}"><div class="tt"><div class="tn">🏠 Reading Home Assistant…</div></div></div>`;
      const t = L.t, h = L.h;
      if (!t && !h) return L.err ? `<div class="trow s-soon livers" id="live_${esc(a.id)}"><div class="tt"><div class="tn warn">⚠️ Couldn't Reach Home Assistant</div><div class="tx">No reading yet.</div></div>${btn}</div>` : "";
      const at = Math.max((t && t.at) || 0, (h && h.at) || 0), stale = at && now() - at > STALE_MS;
      const tg = targetsFor(a, habitat), hr = new Date(now()).getHours();
      const st = stale ? null : status({ tf: t ? t.v : NaN, rh: h ? h.v : NaN, tg, hr });
      const cls = { ok: "ok", warn: "warn", bad: "late" }, row = { ok: "s-ok", warn: "s-due", bad: "s-late" };
      const k = st && st.k;
      const val = (x, f, j) => `<span class="${j ? cls[j.k] : ""}">${f(x.v)}</span>`;
      const vals = [t ? `🌡️ ${val(t, fmtT, st && st.t)}` : "", h ? `💧 ${val(h, fmtH, st && st.h)}` : ""].filter(Boolean).join(" · ");
      const word = L.err ? `<span class="warn">⚠️ Couldn't Reach Home Assistant</span>` : stale ? `<span class="warn">Sensor Not Reporting</span>` : k ? `<b class="${cls[k]}">${esc(st.word)}</b>` : "";
      const phase = st ? { day: "Day", night: "Night", ramp: "Ramp" }[st.phase] : "";
      const tgt = st && (st.tr || st.hr) ? `${phase} Target ${[st.tr ? `${st.tr[0]}–${st.tr[1]}°F` : "", st.hr ? `${st.hr[0]}–${st.hr[1]}%` : ""].filter(Boolean).join(", ")}` : "";
      const when = at ? `${L.err ? "Last Known · " : ""}Updated ${agoText(at, now())}` : "";
      return `<div class="trow ${L.err || stale ? "s-soon" : k ? row[k] : "s-soon"} livers" id="live_${esc(a.id)}"><div class="tt"><div class="tn">${vals}${word ? ` · ${word}` : ""}</div><div class="tx">${esc([tgt, when].filter(Boolean).join(" · "))}</div></div>${btn}</div>`;
    }
    // the charts: { t: {day, night}, rh: {day, night} } daily points from Home Assistant for an animal (null: none yet)
    function history(a, from, to) {
      const s = sensorsOf(a);
      if (!a || (!s.t && !s.h) || !o.signedIn()) return null;
      const H = hist[a.id], key = "h:" + a.id;
      if ((!H || now() - H.got > HIST_MS || H.from !== from) && !busy[key]) {
        const toMs = now(), fromMs = Date.parse(from + "T00:00:00") || toMs - 90 * 86400000;
        const unitT = (live[a.id] && live[a.id].t && live[a.id].t.unit) || "";
        busy[key] = o.read((conn) => readHist(conn, s, fromMs, toMs, unitT)).then((r) => { hist[a.id] = { r, got: now(), from, err: false }; }, () => { hist[a.id] = { ...(H || {}), got: now(), from, err: true }; })
          .finally(() => { delete busy[key]; changed(a.id); });
      }
      if (!H || !H.r) return { t: { day: [], night: [] }, rh: { day: [], night: [] }, note: H && H.err ? "⚠️ Couldn't Reach Home Assistant For Its History" : "🏠 Reading Home Assistant's History…" };
      const tg = targetsFor(a, habitat), d = (pts) => { const x = daily(pts, tg); return { day: x.day.filter((p) => p.date >= from && p.date <= to), night: x.night.filter((p) => p.date >= from && p.date <= to) }; };
      return { t: d(H.r.t), rh: d(H.r.h), note: `${H.err ? "⚠️ Couldn't Reach Home Assistant: Showing What It Sent Before. " : ""}🏠 Includes Home Assistant: A Day And A Night Average For Each Date Without A Logged Reading` };
    }
    // the Refresh / Try Again buttons (one listener on the document, as the link's own buttons)
    function delegate(doc, find) {
      if (!doc || !doc.addEventListener) return;
      doc.addEventListener("click", (ev) => {
        const el = ev.target && ev.target.closest ? ev.target.closest("[data-live]") : null;
        if (!el) return;
        ev.stopPropagation();
        const a = find(el.getAttribute("data-id"));
        if (!a) { toast("⚠️ Couldn't Find That Animal"); return; }
        fetchLive(a, true); // (a second tap while reading waits for the same read)
      }, true);
    }
    // the readings display's second source (apps/reptile/www/rclimate.js: the Animals list, Today's Off Target Now and
    // the charts' Low / High): registered first, so an animal with Govee too shows Home Assistant's reading, which has
    // the whole history (Stephen, Jan 1 2027). Judged by the same targets as the row above (the habitat sensor first).
    const source = {
      id: "ha", label: "Home Assistant",
      has: (a) => { const s = sensorsOf(a); return !!a && !a.archived && (!!s.t || !!s.h) && !!o.signedIn(); },
      targets: (a) => targetsFor(a, habitat),
      current(a) {
        if (!source.has(a)) return null;
        const L = live[a.id];
        if ((!L || now() - L.got > LIVE_MS) && !busy["l:" + a.id]) fetchLive(a, false);
        if (!L) return null;
        const t = L.t, h = L.h, err = L.err ? "Couldn't Reach Home Assistant" : "";
        if (!t && !h) return err ? { t: null, rh: null, at: 0, error: err, stale: false } : null;
        const at = Math.max((t && t.at) || 0, (h && h.at) || 0);
        return { t: t ? t.v : null, rh: h ? h.v : null, at, error: err, stale: !!at && now() - at > STALE_MS };
      },
      // (what the charts read already: hourly means, never asked for again here)
      history(a, fromMs, toMs) {
        const H = source.has(a) ? hist[a.id] : null; if (!H || !H.r) return null;
        return H.r.t.map(([ms, v]) => [ms, v, null]).concat(H.r.h.map(([ms, v]) => [ms, null, v])).filter((p) => p[0] >= fromMs && p[0] <= toMs);
      },
    };
    return { html, history, delegate, source, refresh: (a) => fetchLive(a, true), cache: { live, hist } };
  }

  return { HABITAT_SENSOR, BIG, sensorsOf, habitatTgt, recordTgt, targetsFor, rangesAt, judge, status, daily, merge, agoText, statesOf, readNow, readHist, create };
});
