// Leaflitter's Room And Trips (docs/playbook/leaflitter-gaps-2026-12.md #3, #9):
//  - Room Reading: the room's temperature (°F, optional humidity), typed in from Today. Each colony linked to the guide
//    already has a target range (`tgt.t`, [low, high] °F); a reading from the last 24 hours is compared with them, and Today
//    says "Too Warm For 2 Colonies: …" / "Too Cold For 1 Colony: …" with what to do. Shown only when a colony has a range
//    or a reading was logged. Readings live in room.json on this phone and in the backup file (isoapp.js), like sitter.json.
//  - Away Dates: the Pet Sitter Sheet's trip dates with its "Pause Today And Reminders While I'm Away" box ticked
//    (sitter.json `away`). While away nothing shows as due on Today or in the daily reminder; care that falls due on a trip
//    day waits for the day after the trip (dueByDay → plan), and Today shows a Welcome Back card for 3 days after it.
// No new tabs or buttons in the bar: the room line sits on Today, the box on the sheet a keeper already opens for a trip.
(function () {
  "use strict";
  const W = window;
  if (W.IsoRoom) return;
  const A = () => W.IsoApp || null;
  const DAY = 86400000;
  const MAX = 400; // readings kept (about a year of daily ones)
  const FRESH = DAY; // a reading this new is "now"
  const WB_DAYS = 3; // the Welcome Back card shows this many days after the trip
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  // (R8: a day the month doesn't have, "2026-02-30", is no date: never rolled on to Mar 2)
  const realDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) && isFinite(dnum(s)) && new Date(dnum(s)).toISOString().slice(0, 10) === String(s);
  const addDays = (s, n) => new Date(dnum(s) + n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const localDay = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  const today = () => (W.ARC && W.ARC.todayStr ? W.ARC.todayStr() : localDay());
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pretty = (s) => (W.ARC && W.ARC.prettyShort ? W.ARC.prettyShort(s) : s);
  const dayName = (s) => new Date(dnum(s)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const deg = (t) => `${Math.round(t * 10) / 10}°F`;
  const say = (m) => { const a = A(); if (a && a.toast) a.toast(m); };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  // ---------- room.json ----------
  const num = (v, lo, hi) => (v !== null && v !== "" && isFinite(+v) && +v >= lo && +v <= hi ? Math.round(+v * 10) / 10 : null);
  // fields a newer build adds are kept as they are (a plain JSON value, up to 40 of them and 4000 characters each), so
  // saving here never drops the next new field (Duet D1 #7)
  const extras = (r, known) => { const o = {}; let n = 0; for (const k of Object.keys(r)) { if (known.has(k) || k === "__proto__" || n >= 40) continue; let t; try { t = JSON.stringify(r[k]); } catch (e) { continue; } if (t === undefined || t.length > 4000) continue; o[k] = JSON.parse(t); n++; } return o; };
  const KNOWN = new Set(["v", "readings", "wb"]);
  function norm(raw) {
    const r = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const readings = (Array.isArray(r.readings) ? r.readings : []).map((x) => {
      // (a reading dated more than a day ahead, from a backup or a phone whose clock was wrong, is left out like a damaged
      // one: it would stay the latest and hide every new reading, Duet D4 #11)
      if (!x || typeof x !== "object" || !Number.isFinite(+x.at) || +x.at <= 0 || +x.at > Date.now() + 864e5) return null;
      const t = num(x.t, -40, 150); if (t == null) return null;
      const o = { at: Math.round(+x.at), t }; const h = num(x.h, 0, 100); if (h != null) o.h = h; return o;
    }).filter(Boolean).sort((a, b) => a.at - b.at).slice(-MAX);
    const out = { ...extras(r, KNOWN), v: 1, readings };
    if (typeof r.wb === "string" && /^\d{4}-\d{2}-\d{2}\.\.\d{4}-\d{2}-\d{2}$/.test(r.wb)) out.wb = r.wb; // a Welcome Back put away
    return out;
  }
  const load = () => norm(A() && A().roomLoad ? A().roomLoad() : {});
  const save = (x) => (A() && A().roomSave ? A().roomSave(norm(x)) : Promise.reject(new Error("This Phone Can't Keep Them")));
  const latest = (room = load()) => room.readings[room.readings.length - 1] || null;
  const fresh = (x, now = Date.now()) => !!x && now - x.at < FRESH && x.at <= now + 60000;

  // ---------- the colonies against a reading ----------
  const card = () => (A() && A().card) || null;
  const live = (c = card()) => { try { return c && c._model ? c._model().bins.filter((b) => !(b._d && b._d.archived)) : []; } catch (e) { return []; } };
  // a colony's °F range: tgt.t [lo, hi], or older text that plainly is one: tgt.t "70-80", or the care card's temperature
  // "72-80°F is ideal…" (its first range in °F); anything else has no room check
  // (one reader, IsopodLogic.tgtRange, R6: the popup's Care Targets, Edit Bin and the Pet Sitter Sheet read the same range)
  const range = (b) => (W.IsopodLogic && W.IsopodLogic.tgtRange ? W.IsopodLogic.tgtRange((b && b._d) || {}) : null);
  // → {warm: [{name, lo, hi}], cold: [...], ok: n, ranged: n}
  function verdict(bins, t) {
    const out = { warm: [], cold: [], ok: 0, ranged: 0 };
    for (const b of bins) {
      const r = range(b); if (!r) continue;
      out.ranged++;
      if (t > r[1]) out.warm.push({ name: b.summary, lo: r[0], hi: r[1] });
      else if (t < r[0]) out.cold.push({ name: b.summary, lo: r[0], hi: r[1] });
      else out.ok++;
    }
    out.warm.sort((a, b) => a.hi - b.hi || a.name.localeCompare(b.name)); // the most heat-sensitive first
    out.cold.sort((a, b) => b.lo - a.lo || a.name.localeCompare(b.name));
    return out;
  }
  const names = (l, n = 4) => l.slice(0, n).map((x) => x.name).join(", ") + (l.length > n ? ` +${l.length - n} More` : "");
  const ago = (at, now = Date.now()) => { const m = Math.max(0, Math.round((now - at) / 60000)); return m < 2 ? "Just Now" : m < 60 ? `${m} Min Ago` : m < 24 * 60 ? `${Math.round(m / 60)}h Ago` : pretty(localDay(new Date(at))); };

  // Today's room lines → {top, bottom}: a reading out of range goes on top (with what to do); otherwise one quiet row at the
  // bottom. Nothing at all when no colony has a range and nothing was ever logged.
  function todayHtml(c) {
    const bins = live(c), room = load(), last = latest(room), now = Date.now();
    const ranged = bins.filter(range).length;
    if (!ranged && !last) return { top: "", bottom: "" };
    const row = (sub, label = "🌡️ Room Temperature") => `<div class="iso-row"><span class="nm">${label}${sub ? `<small>${esc(sub)}</small>` : ""}</span><button class="go" data-app="room" aria-label="Log Room Temperature">Log</button></div>`;
    if (!fresh(last, now)) return { top: "", bottom: `<div class="iso-card iso-room">${row(last ? `Last ${deg(last.t)}${last.h != null ? ` · ${last.h}%` : ""} · ${ago(last.at, now)}` : `Check it against ${plural(ranged, "colony's", "colonies'")} ranges`)}</div>` };
    const v = verdict(bins, last.t), sub = `${deg(last.t)}${last.h != null ? ` · ${last.h}% Humidity` : ""} · ${ago(last.at, now)}`;
    if (!v.warm.length && !v.cold.length) return { top: "", bottom: `<div class="iso-card iso-room">${row(`${sub}${v.ranged ? ` · ✅ OK For ${v.ranged === 1 ? "Your Colony" : `All ${v.ranged} Colonies`}` : ""}`)}</div>` };
    const lines = [];
    if (v.warm.length) lines.push(`<div class="iso-row"><span class="nm">🔥 Too Warm For ${plural(v.warm.length, "Colony", "Colonies")}<small>${esc(names(v.warm))} · Up To ${esc(deg(v.warm[0].hi))}</small></span></div><p class="muted small">Move them lower or to a cooler spot, add a frozen water bottle near (not in) the bins, and keep the substrate damp. No heat lamps on bins.</p>`);
    if (v.cold.length) lines.push(`<div class="iso-row"><span class="nm">❄️ Too Cold For ${plural(v.cold.length, "Colony", "Colonies")}<small>${esc(names(v.cold))} · ${esc(deg(v.cold[0].lo))} Or Warmer</small></span></div><p class="muted small">Move them higher or to a warmer room. A heat mat goes on the side of a bin, never under it.</p>`);
    // (the heading already says the temperature: the row under the advice says only when, and the humidity)
    return { top: `<div class="iso-card iso-room"><h2>🌡️ Room ${esc(deg(last.t))}</h2>${lines.join("")}${row([last.h != null ? `${last.h}% Humidity` : "", ago(last.at, now)].filter(Boolean).join(" · "), "Last Reading")}</div>`, bottom: "" };
  }

  // the Log Room Temperature sheet (the app's own sheet): °F, and humidity if they have it
  function open(c) {
    const a = A(); if (!a || !a.sheet) { say("⚠️ Room Readings Aren't In This Build"); return false; }
    const room = load(), bins = live(c), ranged = bins.filter(range);
    const lo = ranged.length ? Math.max(...ranged.map((b) => range(b)[0])) : null, hi = ranged.length ? Math.min(...ranged.map((b) => range(b)[1])) : null;
    const hist = room.readings.slice(-5).reverse();
    a.sheet("Room Temperature", `<p class="muted">The temperature where your bins are. Today checks it against each colony's range from the guide.</p>
      <label class="muted" for="rt_t" style="display:block;margin-top:14px">Temperature (°F)</label><input id="rt_t" class="btn" style="text-align:left" inputmode="decimal" maxlength="6" autocomplete="off">
      <label class="muted" for="rt_h" style="display:block;margin-top:14px">Humidity (%), Optional</label><input id="rt_h" class="btn" style="text-align:left" inputmode="decimal" maxlength="5" autocomplete="off">
      ${ranged.length && lo <= hi ? `<p class="muted small">Every colony with a range is happy at ${esc(deg(lo))}–${esc(deg(hi))}.</p>` : ranged.length ? `<p class="muted small">Your colonies' ranges don't all overlap: some will be too warm or too cold whatever the room is.</p>` : `<p class="muted small">Link a colony to the Species Guide to check it against its range.</p>`}
      <button class="btn primary" id="rt_save">Save Reading</button><button class="btn" id="rt_no">Cancel</button>
      ${hist.length ? `<p class="muted" style="margin:16px 0 4px"><b>Recent</b></p>${hist.map((x) => `<div class="muted small">${esc(new Date(x.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))} · ${esc(deg(x.t))}${x.h != null ? ` · ${esc(String(x.h))}%` : ""}</div>`).join("")}` : ""}`);
    const $ = (id) => document.getElementById(id);
    setTimeout(() => { const el = $("rt_t"); if (el) el.focus(); }, 40);
    $("rt_no").onclick = () => a.closeSheet();
    const go = async () => {
      const tv = String($("rt_t").value || "").trim(), hv = String($("rt_h").value || "").trim();
      const t = num(tv, 20, 130), h = hv ? num(hv.replace(/%$/, ""), 0, 100) : null;
      if (!tv) { say("⚠️ Not Saved: Type The Temperature"); return; }
      if (t == null) { say("⚠️ Temperature Must Be A Number From 20 To 130°F"); return; }
      if (hv && h == null) { say("⚠️ Humidity Must Be A Number From 0 To 100"); return; }
      const before = load(), rd = { at: Date.now(), t, ...(h != null ? { h } : {}) };
      $("rt_save").disabled = true;
      try { await save({ ...before, readings: [...before.readings, rd] }); }
      catch (e) { $("rt_save").disabled = false; say(`⚠️ Not Saved: ${(e && e.message) || e}`); return; }
      a.closeSheet(); redraw();
      const v = verdict(live(), t), note = v.warm.length ? ` · 🔥 Too Warm For ${v.warm.length}` : v.cold.length ? ` · ❄️ Too Cold For ${v.cold.length}` : "";
      // (out of range: an orange ⚠️, not a green ✅; s-shrimp, test5931)
      a.toast({ message: `${note ? "⚠️" : "✅"} Room Temperature Logged: ${deg(t)}${note}`, duration: 8000, action: { text: "Undo", action: async () => {
        try { const now = load(); await save({ ...now, readings: now.readings.filter((x) => !(x.at === rd.at && x.t === rd.t)) }); redraw(); say("↩️ Reading Removed"); }
        catch (e) { say(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
      } } });
    };
    $("rt_save").onclick = go;
    ["rt_t", "rt_h"].forEach((id) => $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } }));
    return true;
  }
  const redraw = () => { const c = card(); if (c && c._render) c._render(); };

  // ---------- Away Dates ----------
  const sitter = () => (A() && A().sitterLoad ? A().sitterLoad() || {} : {});
  // the trip when its box is ticked: {from, to, back} or null. Back (the sheet's `to`) is the first day home, the same in
  // all three apps: the trip is Leave through the day before Back, both included (`to` here: the last day away); a day
  // trip (Leave = Back) is that one day.
  function trip(s = sitter()) {
    if (!s || s.away !== true || !realDate(s.from) || !realDate(s.to) || s.to < s.from) return null;
    return { from: s.from, to: s.to > s.from ? addDays(s.to, -1) : s.from, back: s.to };
  }
  // the colonies left off the Pet Sitter Sheet (sitter.json `skip`: their ids) aren't with the sitter: they show and remind as
  // usual during a trip (Duet D3 #9, as Corkbark does) → a Set of their names
  const idOf = (b) => String((b && b._d && b._d.id) || (b && b.summary) || "");
  function skipped(s = sitter(), bins = live()) {
    const ids = new Set((s && Array.isArray(s.skip) ? s.skip : []).map(String));
    return new Set(bins.filter((b) => ids.has(idOf(b))).map((b) => b.summary));
  }
  const awayNow = (t = today(), s = sitter()) => { const x = trip(s); return x && x.from <= t && t <= x.to ? x : null; };
  const wbKey = (x) => `${x.from}..${x.back || x.to}`;
  // the trip that just ended (Welcome Back), while it hasn't been put away
  const justBack = (t = today(), s = sitter(), room = load()) => { const x = trip(s); return x && t > x.to && daysBetween(x.to, t) <= WB_DAYS && room.wb !== wbKey(x) ? x : null; };

  // the app's day-by-day plan (isoapp.js dueByDay: [{date, items: [{bin, kind, late}], named}]) with the trip skipped: a trip
  // day has nothing due; what fell due on one waits for the day after the trip (and the days after it, as overdue care does);
  // after the trip, "days late" counts from the day back, so the sitter's days never look like missed care
  function plan(days, t = today(), s = sitter()) {
    const x = trip(s); if (!x || !Array.isArray(days) || t > addDays(x.to, 60)) return days;
    const back = addDays(x.to, 1), sinceBack = Math.max(0, daysBetween(back, t)), held = [], own = skipped(s);
    const key = (it) => `${it.bin}\u0001${it.kind}`;
    const named = (items) => { const by = Object.create(null); items.forEach((it) => { (by[it.kind] = by[it.kind] || []).push(it.bin); }); return Object.entries(by).map(([k, v]) => `${k}: ${v.join(", ")}`); };
    return days.map((d) => {
      let items = (d.items || []).slice();
      // (a colony left off the sheet keeps its days as they are)
      if (d.date >= x.from && d.date <= x.to) { items.forEach((it) => { if (!own.has(it.bin) && !held.some((h) => key(h) === key(it))) held.push({ ...it, late: 0 }); }); items = items.filter((it) => own.has(it.bin)); return { ...d, items, named: named(items) }; }
      if (d.date > x.to) {
        // (what the trip held counts from the day back, also when the plan already carries it to this day, isoapp.js dueByDay)
        const hk = new Set(held.map(key)); items = items.map((it) => (hk.has(key(it)) ? { ...it, late: Math.min(+it.late || 0, Math.max(0, daysBetween(back, d.date))) } : it));
        for (const h of held) if (!items.some((it) => key(it) === key(h))) items.push({ ...h, late: Math.max(0, daysBetween(back, d.date)) });
        if (t > x.to) items = items.map((it) => (own.has(it.bin) ? it : { ...it, late: Math.min(it.late || 0, sinceBack) }));
      }
      return { ...d, items, named: named(items) };
    });
  }

  // Today while away: one card instead of the due lists
  function awayHtml(x, own = skipped()) {
    const left = [...own];
    return `<div class="iso-card iso-away"><h2>✈️ Away Until ${esc(dayName(x.to))}</h2><p class="muted">${left.length ? `Only colonies left off the Pet Sitter Sheet (${esc(left.join(", "))}) show as due while you're away; the others' reminders wait until you're back.` : "Nothing shows as late while you're away, and reminders wait until you're back."} Care due on these days shows on ${esc(dayName(addDays(x.to, 1)))}.</p><div class="iso-btns"><button class="k-btn sec iso-btn" data-app="awayback">I'm Back</button><button class="k-btn sec iso-btn" data-app="sitter">Pet Sitter Sheet</button></div></div>`;
  }
  // Today after a trip: what happened while away (entries logged, the room), put away with Got It
  // (E5: a trip that is only a gap marked as away had no sitter, so Welcome Back says nothing about one)
  const gapOnly = (x, s = sitter()) => !!(s && x && s.gapTrip === `${x.from}..${x.back || x.to}`);
  function welcomeHtml(c, x, dueN) {
    let logged = 0; try { logged = (c._model().parsed || []).filter((e) => e && e.date && e.date >= x.from && e.date <= x.to && e.kind !== "week").length; } catch (e) { logged = 0; }
    const rs = load().readings.filter((r) => { const d = localDay(new Date(r.at)); return d >= x.from && d <= x.to; });
    const bits = [logged ? `${plural(logged, "entry", "entries")} logged for those days` : "nothing was logged for those days"];
    if (rs.length) { const ts = rs.map((r) => r.t), lo = Math.min(...ts), hi = Math.max(...ts); bits.push(`the room was ${lo === hi ? deg(lo) : `${deg(lo)}–${deg(hi)}`}`); }
    return `<div class="iso-card iso-away"><div class="iso-hhead"><h2>👋 Welcome Back</h2><button class="k-btn sec iso-btn" data-app="welcomeok">Got It</button></div><p>While you were away (${esc(x.from === x.to ? pretty(x.from) : `${pretty(x.from)} – ${pretty(x.to)}`)}): ${esc(bits.join("; "))}. ${dueN ? `${esc(plural(dueN, "thing needs", "things need"))} care now, listed below.` : "Nothing needs care now."}</p><p class="muted small">${gapOnly(x) ? "" : "To log what the sitter did, open the colony and set the entry's date, so its schedule carries on from that day."}</p></div>`;
  }

  // ---------- Away Mode (More › Away Mode, Today's "Going Away?"; leaftend2, Dec 30 2026) ----------
  // the same Away Dates as the Pet Sitter Sheet (sitter.json away / from / to), without having to open the sheet: a keeper
  // with no sitter found them a month after a 2-week trip (l-casual)
  const LSK = (k, v) => { try { const ls = W.localStorage; if (v === undefined) return ls.getItem(`isopod/${k}`); if (v === null) ls.removeItem(`isopod/${k}`); else ls.setItem(`isopod/${k}`, v); } catch (e) { /* no storage */ } return null; };
  function awayLine(t = today()) {
    const x = trip(); if (!x || t > x.to) return "Off";
    return x.from <= t ? `Away Until ${dayName(x.to)}` : `${dayName(x.from)} – ${dayName(x.to)}`;
  }
  function awaySheet() {
    const a = A(); if (!a || !a.sheet) return;
    const s = sitter(), x = trip(s), t = today(), cur = x && t <= x.to ? x : null;
    const from = cur ? cur.from : t, back = cur ? cur.back : addDays(t, 7);
    a.sheet("✈️ Away Mode", `<p class="muted">While you're away nothing shows as late on Today and the reminders wait. Care that falls due on these days shows the day you're back.</p>
      <label>Leave<input type="date" id="aw_from" value="${esc(from)}"></label>
      <label>Back<input type="date" id="aw_to" value="${esc(back)}"></label>
      <p class="muted small">Back is your first day home. A sitter's feeding days and contacts are in the Pet Sitter Sheet.</p>
      <button class="btn primary" id="aw_save">${cur ? "Save Dates" : "Turn On Away Mode"}</button>
      ${cur ? `<button class="btn" id="aw_off">Turn Off Away Mode</button>` : ""}`);
    const D = W.document, val = (id) => String((D.getElementById(id) || {}).value || "").trim();
    const done = async (next, msg, undoMsg) => {
      try { await a.sitterSave(next); } catch (e) { say(`⚠️ Not Saved: ${(e && e.message) || e}`); return; }
      if (a.closeSheet) a.closeSheet(); redraw();
      a.toast({ message: msg, duration: 8000, action: { text: "Undo", action: async () => { try { await a.sitterSave(s); redraw(); say(undoMsg); } catch (e) { say(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); } } } });
    };
    D.getElementById("aw_save").onclick = () => {
      const f = val("aw_from"), b = val("aw_to");
      if (!realDate(f) || !realDate(b)) { say("⚠️ Not Saved: Pick Both Dates"); return; }
      if (b < f) { say("⚠️ Not Saved: Back Must Be On Or After Leave"); return; }
      if (b <= t) { say("⚠️ Not Saved: Back Must Be After Today"); return; }
      done({ ...s, away: true, from: f, to: b }, `✅ Away Mode On: Back ${dayName(b)}`, "↩️ Away Mode Put Back As It Was");
    };
    const off = D.getElementById("aw_off");
    if (off) off.onclick = () => { const x2 = awayNow(t, s); done(x2 && t > x2.from ? { ...s, to: t } : { ...s, away: false }, "✅ Away Mode Off", "↩️ Away Mode On Again"); };
  }
  // after 7 or more days without opening the app, the first open offers to mark those days as away (once)
  // isopod/lastSeen: the last day the app was drawn; isopod/gap: {from, to} waiting for an answer
  const GAP = 7;
  function seen(t = today()) {
    const last = LSK("lastSeen");
    if (last === t) return;
    if (realDate(last) && daysBetween(last, t) >= GAP) {
      const from = addDays(last, 1), to = addDays(t, -1), x = trip();
      // (not when a trip already covers those days)
      if (!(x && x.from <= to && (x.back || x.to) >= from)) LSK("gap", JSON.stringify({ from, to }));
    }
    LSK("lastSeen", t);
  }
  function gap(t = today()) {
    let g = null; try { g = JSON.parse(LSK("gap") || "null"); } catch (e) { g = null; }
    if (!g || !realDate(g.from) || !realDate(g.to) || g.to < g.from || daysBetween(g.to, t) > GAP) return null;
    return g;
  }
  function gapHtml(t = today()) {
    const g = gap(t); if (!g || awayNow(t)) return "";
    return `<div class="iso-card iso-away iso-gap" role="note"><h2>✈️ Were You Away?</h2><p>You last opened ${esc(brandName())} on ${esc(dayName(addDays(g.from, -1)))}. Mark ${esc(pretty(g.from))} – ${esc(pretty(g.to))} as away, so those days don't count as missed care.</p><div class="iso-btns"><button class="k-btn pri iso-btn" data-app="gapaway">Mark The Gap As Away</button><button class="k-btn sec iso-btn" data-app="gapno">No Thanks</button></div></div>`;
  }
  const brandName = () => String((W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter").replace(/ Test$/, "") || "Leaflitter";
  async function gapAway() {
    const a = A(), g = gap(); if (!a || !g) { redraw(); return; }
    const s = sitter(), next = { ...s, away: true, from: g.from, to: addDays(g.to, 1), gapTrip: `${g.from}..${addDays(g.to, 1)}` };
    try { await a.sitterSave(next); } catch (e) { say(`⚠️ Not Saved: ${(e && e.message) || e}`); return; }
    LSK("gap", null); redraw();
    a.toast({ message: `✅ Marked ${pretty(g.from)} – ${pretty(g.to)} As Away`, duration: 8000, action: { text: "Undo", action: async () => { try { await a.sitterSave(s); LSK("gap", JSON.stringify(g)); redraw(); say("↩️ Undone: Not Marked As Away"); } catch (e) { say(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); } } } });
  }

  async function action(name, c) {
    const a = A(); if (!a) return;
    if (name === "away") return awaySheet();
    if (name === "gapaway") return gapAway();
    if (name === "gapno") { LSK("gap", null); redraw(); say("Okay: Those Days Stay As They Are"); return; }
    if (name === "room") return open(c);
    if (name === "welcomeok") {
      const x = trip(); if (!x) return redraw();
      try { await save({ ...load(), wb: wbKey(x) }); } catch (e) { say(`⚠️ Not Saved: ${(e && e.message) || e}`); return; }
      redraw(); say("✅ Welcome Back Put Away"); return;
    }
    if (name === "awayback") {
      const s = sitter(), x = awayNow(today(), s); if (!x) { redraw(); return; }
      const t = today(), next = t > x.from ? { ...s, to: t } : { ...s, away: false }; // (today is the first day home)
      try { await a.sitterSave(next); } catch (e) { say(`⚠️ Not Saved: ${(e && e.message) || e}`); return; }
      redraw();
      a.toast({ message: "👋 Welcome Back: Today Shows What's Due Again", duration: 8000, action: { text: "Undo", action: async () => {
        try { await a.sitterSave(s); redraw(); say("↩️ Away Again Until " + dayName(x.to)); } catch (e) { say(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
      } } });
    }
  }

  W.IsoRoom = { norm, load, latest, fresh, verdict, range, todayHtml, open, trip, awayNow, skipped, justBack, plan, awayHtml, welcomeHtml, action, MAX, awayLine, awaySheet, seen, gap, gapHtml };
})();
