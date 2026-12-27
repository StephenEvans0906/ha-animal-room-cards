// Away Dates (free; the Siphon app only; tests 2040-2049). Mark a trip: Leave and Back dates, an optional note, and the
// whole room or chosen tanks. While away nothing shows Late (a task that comes due on a trip day is Due, with "Sitter" on
// Today), phone reminders pause for those tanks on those days, and Smart Reminders (habits.js) leave the trip's days out
// of the learned rhythm. Overdue days that fell on a trip don't count after it either, so coming back is a gentle
// "Welcome Back" card on Today with what's due now, not a wall of Overdue. The Pet Sitter Sheet fills its dates (and
// tanks) from the next Away Dates (sitter-siphon.js asks nextTrip()).
// Stored on each tank record as `away` (saved through fish_tank_update, one fish_batch for all the tanks a trip covers),
// so it syncs with Home Assistant like any tank setting (the dashboard ignores it: this file isn't in its bundle), is in
// every backup and restores with the tanks; older builds keep fields they don't know:
//   away: [{ id: "aw-<base36>", from: "2026-12-28", to: "2027-01-03", note?: "Grandma's", room?: true }]
// A trip with room: true is the whole room: it is written on every tank there is and counts for every tank, also one
// added later. Trips that ended over a year ago are dropped on the next save (KEEP_DAYS).
// Welcome Back: shown on Today for 3 days after a trip ends, until Got It (a per-phone choice: fishroom/pref.awaySeen).
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.AWAY) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const parse = (s) => { try { return obj(JSON.parse(s)) || {}; } catch (e) { return {}; } };
  const DAY = 864e5;
  const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
  const dn = (s) => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY);
  const ds = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  const addDays = (s, n) => ds(dn(s) + n);
  const between = (a, b) => dn(b) - dn(a);
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = () => (ARC.todayStr ? ARC.todayStr() : ymd(new Date()));
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const short = (s) => (isDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}` : "");
  const span = (a, b) => (a === b ? short(a) : `${short(a)} – ${short(b)}`);
  const MAX_DAYS = 120, KEEP_DAYS = 365, KEEP = 20, NOTE_MAX = 140, WELCOME_DAYS = 3, TAP_MS = 500;
  const LIST = "todo.fish_tanks", SEEN = "fishroom/pref.awaySeen";

  // ---------- pure ----------
  // one stored trip, cleaned (null when it can't be used: bad dates, Back before Leave)
  function clean(r) {
    const x = obj(r); if (!x || !isDate(x.from) || !isDate(x.to) || x.to < x.from || x.id == null || x.id === "") return null;
    const note = typeof x.note === "string" ? x.note.trim().slice(0, NOTE_MAX) : "";
    return { id: String(x.id), from: x.from, to: x.to, ...(note ? { note } : {}), ...(x.room === true ? { room: true } : {}) };
  }
  // the trips of the room, from the tanks' records ([{description}] or parsed records): one per id, with the tank ids
  // it is on (tanks) and room when any copy says so (a room trip counts for every tank)
  function trips(recs) {
    const by = new Map();
    for (const it of Array.isArray(recs) ? recs : []) {
      const r = it && typeof it.description === "string" ? parse(it.description) : obj(it) || {};
      if (!Array.isArray(r.away)) continue;
      for (const a of r.away) {
        const c = clean(a); if (!c) continue;
        const was = by.get(c.id);
        if (!was) by.set(c.id, { ...c, tanks: r.id != null ? [String(r.id)] : [] });
        else { if (r.id != null && !was.tanks.includes(String(r.id))) was.tanks.push(String(r.id)); if (c.room) was.room = true; }
      }
    }
    return [...by.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.id < b.id ? -1 : 1));
  }
  const forTank = (all, id) => (all || []).filter((x) => x.room || x.tanks.includes(String(id)));
  // Back is the first day home, the same in all three apps (SitterSheet.lastAway / firstHome in sitter.js, which loads
  // after this file, so the rule is written here too; test2550 checks they agree): a trip's days away are Leave up to the
  // day before Back, both included; Leave = Back is a one-day trip (that day is away)
  const lastAway = (x) => (x.to <= x.from ? x.from : addDays(x.to, -1));
  const firstHome = (x) => addDays(lastAway(x), 1);
  const ranges = (all) => (all || []).map((x) => [x.from, lastAway(x)]);
  const onDay = (all, d) => (all || []).find((x) => x.from <= d && d <= lastAway(x)) || null;
  // how many of the days from a to b (both in) are on a trip
  const awayIn = (rs, a, b) => { if (!rs.length || !isDate(a) || !isDate(b) || b < a) return 0; let n = 0; for (let d = dn(a), e = dn(b); d <= e; d++) { const s = ds(d); if (rs.some((r) => r[0] <= s && s <= r[1])) n++; } return n; };
  // the days a task due on `next` is late on `on`, leaving out the days away (0 while away: never Late on a trip)
  function lateDays(next, on, rs) {
    if (!isDate(next) || !isDate(on) || next >= on) return 0;
    if (rs.some((r) => r[0] <= on && on <= r[1])) return 0;
    return Math.max(0, between(next, on) - awayIn(rs, next, addDays(on, -1)));
  }
  // the trip on now, else the next one to come (for the Pet Sitter Sheet and Today), else null
  const nextTrip = (all, d) => (all || []).filter((x) => lastAway(x) >= d).sort((a, b) => (a.from < b.from ? -1 : 1))[0] || null;
  // a trip whose first day home is one of the last WELCOME_DAYS days (that day included) and isn't seen: the Welcome
  // Back card's (another trip on today doesn't hide it: todayBanner shows the tanks that are home)
  const backFrom = (all, d, seen) => (all || []).filter((x) => firstHome(x) <= d && between(firstHome(x), d) < WELCOME_DAYS && !(seen || []).includes(x.id)).sort((a, b) => (a.to < b.to ? 1 : -1))[0] || null;
  // checks what was typed: {ok, from, to, note} or {ok: false, error} (a toast)
  function check(from, to, note, d) {
    if (!isDate(from) || !isDate(to)) return { ok: false, error: "⚠️ Not Saved: Pick Both Dates" };
    if (to < from) return { ok: false, error: "⚠️ Not Saved: The Back Date Is Before The Leave Date" };
    if (between(from, to) + 1 > MAX_DAYS) return { ok: false, error: `⚠️ Not Saved: A Trip Can Be Up To ${MAX_DAYS} Days` };
    if (to < addDays(d, -KEEP_DAYS)) return { ok: false, error: "⚠️ Not Saved: That Trip Is Over A Year Ago" };
    if (from > addDays(d, 730)) return { ok: false, error: "⚠️ Not Saved: Pick A Leave Date In The Next 2 Years" };
    return { ok: true, from, to, note: String(note || "").trim().slice(0, NOTE_MAX) };
  }
  // a tank's new `away` list: its trips without `id`, plus rec when it covers the tank; trips over a year old dropped
  function listFor(rawAway, id, rec, covers, d) {
    const old = (Array.isArray(rawAway) ? rawAway : []).filter((x) => obj(x));
    // an edited trip stays where it was in the list and keeps the fields this form doesn't write; a note the form showed cut
    // (over NOTE_MAX, or with spaces around it) and left as it was stays exactly as saved (R8: a no-change save writes nothing)
    const was = old.find((x) => String(x.id) === String(id));
    const mergeRec = (x) => {
      const m = { ...x, ...rec };
      if (!rec.note) delete m.note; if (!rec.room) delete m.room;
      if (typeof x.note === "string" && x.note.trim().slice(0, NOTE_MAX) === (rec.note || "") && (rec.note || x.note === "")) m.note = x.note;
      return m;
    };
    let next = old.filter((x) => (rec && covers && x === was) || (String(x.id) !== String(id) && !(isDate(x.to) && x.to < addDays(d, -KEEP_DAYS)))).map((x) => (x === was ? mergeRec(x) : x));
    if (rec && covers && !was) next.push(rec);
    if (next.length > KEEP) next = next.slice(next.length - KEEP);
    return next;
  }
  const newId = () => `aw-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

  // ---------- the card's model while away (hooks below) ----------
  const tripsOf = (card) => { try { return trips(card._items(LIST)); } catch (e) { return []; } };
  // a tank's due things, with overdue days on a trip left out: late on a trip day is Due; after it, late from its end
  function fixTank(t, all, d) {
    const mine = forTank(all, t.id); if (!mine.length) return;
    const rs = ranges(mine), now = onDay(mine, d);
    t.awayTrips = mine; t.awayNow = now;
    const fix = (x) => {
      if (!x || x.left == null || !(x.left < 0) || !isDate(x.next)) return;
      const n = lateDays(x.next, d, rs);
      x.left = -n; x.late = n > 0; x.due = n === 0;
    };
    if (t.status === "late" && isDate(t.nextWc)) {
      const n = lateDays(t.nextWc, d, rs);
      if (!n) { t.status = "due"; t.statusText = "Water Change Due Today"; }
      else if (!/None Logged/.test(String(t.statusText))) t.statusText = `Water Change Overdue ${n}d`;
    }
    (t.gear || []).forEach(fix);
    if (Array.isArray(t.gear)) t.gearDue = t.gear.filter((g) => g.late || g.due);
    (t.doseAll || []).forEach(fix);
    if (Array.isArray(t.doseAll)) t.doseDue = t.doseAll.filter((x) => x.late || x.due);
    fix(t.testInfo); fix(t.topInfo);
    if (t.feedStatus === "late" && isDate(t.nextFeed)) {
      const n = lateDays(t.nextFeed, d, rs);
      t.feedStatus = n ? "late" : "due"; t.feedText = n ? `Feed Overdue ${n}d` : "Feed Due Today";
    }
  }
  function fixModel(card, m) {
    const all = tripsOf(card); if (!all.length || !m || !Array.isArray(m.tanks)) return m;
    const d = today();
    for (const t of m.tanks) { if (!t || t.broken || !t.id) continue; try { fixTank(t, all, d); } catch (e) { /* that tank as it was */ } }
    m.awayAll = all;
    return m;
  }
  // a day's supply lines (Supplies Low / Expiring / Running Out), to move to another day
  const SUP = /^(Suppl(y|ies) (Low|Expiring)|Running Out Soon)\b|Suppl(y|ies) (Low|Expiring|Running Out)$/;
  const supOf = (e) => { const named = (e.named || []).filter((l) => SUP.test(l)), text = String(e.text || "").split(" · ").filter((l) => SUP.test(l)); return named.length || text.length ? { named, text } : null; };
  const withSup = (e, d, c) => {
    const x = e ? { ...e, named: [...(e.named || [])] } : { date: d, text: "", named: [] };
    for (const l of c.named) if (!x.named.includes(l)) x.named.push(l);
    x.text = [x.text, ...c.text].filter(Boolean).join(" · ");
    return x;
  };
  // phone reminders: a day on a trip leaves that trip's tanks out (worked out again for that day without them), and a
  // Whole Room trip's days leave out Room Equipment and supplies (a low supply waits for the first day home)
  function scheduleWithout(card, orig, days) {
    const out = orig.call(card, days), m = card._model(), all = m.awayAll || [];
    if (!all.length) return out;
    const d0 = today(), res = [], room = all.filter((x) => x.room);
    let carry = null; // (today on a Whole Room trip: its supply lines wait for the first day home)
    for (let i = 0; i < days; i++) {
      const d = addDays(d0, i), off = new Set(m.tanks.filter((t) => t && t.id && onDay(forTank(all, t.id), d)).map((t) => t.uid));
      // a Whole Room trip covers the room's own things too: Room Equipment and supplies
      const roomOff = !!onDay(room, d);
      let e = null;
      if (!off.size && !roomOff) e = out.find((x) => x.date === d) || null;
      else {
        const m2 = { ...m, tanks: m.tanks.filter((t) => !off.has(t.uid)), ...(roomOff ? { supplies: [] } : {}) };
        card._model = () => m2; if (roomOff) card._rgList = () => [];
        try { e = orig.call(card, i + 1).find((x) => x.date === d) || null; } finally { delete card._model; if (roomOff) delete card._rgList; }
        if (i === 0 && roomOff) { const e0 = out.find((x) => x.date === d); if (e0) carry = supOf(e0); }
      }
      if (carry && !roomOff) { e = withSup(e, d, carry); carry = null; }
      if (e) res.push(e);
    }
    return res;
  }
  // Today's rows: a tank on a trip that day says "Sitter" (in the app) and is never late; the phone reminders' tasks for
  // a later day on a trip leave it out (reminders pause), as dueSchedule does
  function rowsWithout(card, rows, on, opts) {
    const all = (card._model().awayAll) || []; if (!all.length) return rows;
    const d = isDate(on) && on > today() ? on : today(), fut = d !== today(), kit = !!(opts && opts.kit);
    const byId = new Map(card._model().tanks.filter((t) => t && t.id).map((t) => [t.id, t]));
    const out = [];
    for (const r of rows) {
      // (Room Equipment, no one tank's: a Whole Room trip covers it)
      const t = byId.get(r.tank), mine = t ? forTank(all, t.id) : r.room ? all.filter((x) => x.room) : [], trip = onDay(mine, d);
      // (not on a trip that day: its late days already leave the trips out, through the card's _lateDays below)
      if (!trip) { out.push(r); continue; }
      if (fut && !kit) continue;
      out.push({ ...r, late: 0, lateText: "Sitter", sitter: true, extra: r.extra ? `${r.extra} · Sitter` : "Sitter", text: `${r.sub} · ${r.title} · Sitter` });
    }
    return out;
  }

  // ---------- saving ----------
  const tankItems = (card) => (card._items(LIST) || []).filter((it) => it && typeof it === "object");
  // the tanks a trip can be for: real ones that aren't archived (planned ones too: a room trip covers them)
  const liveTanks = (card) => card._model().tanks.filter((t) => t && !t.broken && t.id && !t.archived);
  // writes `id` (rec or null = removed) on every tank: covered when rec.room or its id is in ids. One save (fish_batch).
  // Returns {ok, error, before: [{tank, away}]} (before: what Undo puts back)
  async function write(card, id, rec, ids) {
    const d = today(), calls = [], before = [];
    for (const it of tankItems(card)) {
      const r = parse(it.description); if (r.id == null || r.id === "") continue;
      if (r.archived && !(Array.isArray(r.away) && r.away.some((x) => x && String(x.id) === String(id)))) continue;
      const covers = !!rec && (rec.room || ids.includes(String(r.id))) && !r.archived;
      const next = listFor(r.away, id, rec, covers, d), old = Array.isArray(r.away) ? r.away : [];
      if (JSON.stringify(next) === JSON.stringify(old)) continue;
      calls.push({ service: "fish_tank_update", data: { tank: r.id, changes: { away: next } } });
      before.push({ tank: r.id, away: old });
    }
    if (!calls.length) return { ok: true, before, none: true };
    return { ...(await run(card, calls)), before };
  }
  async function run(card, calls) {
    let res;
    try { res = calls.length === 1 ? await card._script(calls[0].service, calls[0].data) : await card._script("fish_batch", { calls }); } catch (e) { res = { ok: false, error: (e && e.message) || String(e) }; }
    if (!res || !res.ok) return { ok: false, error: (res && res.error) || "No response" };
    const bad = Array.isArray(res.results) ? res.results.filter((x) => !x || !x.ok) : [];
    if (bad.length) return { ok: false, error: (bad[0] && bad[0].error) || "Part of it wasn't saved", part: true };
    return { ok: true };
  }
  async function putBack(card, before) {
    const calls = before.map((b) => ({ service: "fish_tank_update", data: { tank: b.tank, changes: { away: b.away } } }));
    return calls.length ? run(card, calls) : { ok: true };
  }
  const undoToast = (card, msg, fn) => (card._spUndoToast ? card._spUndoToast(msg, fn) : card._toast(msg));
  const undoWith = (card, before, said) => async () => {
    const r = await putBack(card, before);
    card._toast(r.ok ? said : `⚠️ Couldn't Undo: ${r.error}`); card._render(); draw();
  };
  // save a trip (new when id is empty); o: {from, to, note, room, ids}
  async function save(card, id, o) {
    const c = check(o.from, o.to, o.note, today()); if (!c.ok) { card._toast(c.error); return false; }
    const room = !!o.room, ids = room ? [] : (o.ids || []).map(String);
    if (!room && !ids.length) { card._toast("⚠️ Not Saved: Pick The Tanks, Or Whole Room"); return false; }
    const rec = { id: id || newId(), from: c.from, to: c.to, ...(c.note ? { note: c.note } : {}), ...(room ? { room: true } : {}) };
    const r = await write(card, rec.id, rec, ids);
    if (!r.ok) { card._toast(`⚠️ Not Saved: ${r.error}`); card._render(); return false; }
    if (r.none) { card._toast("No Changes"); return true; }
    undoToast(card, `✅ Away Dates Saved: ${span(rec.from, rec.to)}`, undoWith(card, r.before, id ? "↩️ Undone: Trip Back As It Was" : "↩️ Undone: Trip Removed"));
    card._render();
    return rec;
  }
  async function remove(card, id) {
    const tr = tripsOf(card).find((x) => x.id === id); if (!tr) { card._toast("⚠️ Not Deleted: That trip is gone."); return false; }
    const r = await write(card, id, null, []);
    if (!r.ok) { card._toast(`⚠️ Not Deleted: ${r.error}`); card._render(); return false; }
    undoToast(card, `✅ Trip Deleted: ${span(tr.from, tr.to)}`, undoWith(card, r.before, "↩️ Undone: Trip Back"));
    card._render();
    return true;
  }
  // Welcome Back's Got It (a per-phone choice, with Undo)
  const seenList = () => { try { const v = JSON.parse(W.localStorage.getItem(SEEN) || "[]"); return Array.isArray(v) ? v.map(String) : []; } catch (e) { return []; } };
  const seenSet = (v) => { try { W.localStorage.setItem(SEEN, JSON.stringify(v.slice(-40))); return true; } catch (e) { return false; } };
  function gotIt(card, id) {
    const was = seenList();
    if (!seenSet([...was.filter((x) => x !== id), id])) { card._toast("⚠️ Not Saved: This phone's storage is full."); return; }
    undoToast(card, "✅ Welcome Back Hidden", () => { seenSet(was); card._toast("↩️ Undone: Welcome Back Shown"); card._render(); });
    card._render();
  }

  // ---------- Today: the trip line and Welcome Back ----------
  const tankNames = (card, tr) => {
    if (tr.room) return "Whole Room";
    const names = card._model().tanks.filter((t) => t && t.id && tr.tanks.includes(String(t.id)) && !t.archived).map((t) => t.name);
    return names.length > 3 ? `${names.slice(0, 3).join(", ")} +${names.length - 3}` : names.join(", ") || "No Tanks";
  };
  function todayBanner(card) {
    const all = (card._model().awayAll) || []; if (!all.length) return "";
    const d = today(), now = onDay(all, d), soon = !now ? nextTrip(all, d) : null;
    let html = "";
    if (now) {
      const left = between(d, now.to);
      html += `<section class="awy awynow" role="region" aria-label="Away Now"><h2 class="awyt">✈️ Away Until ${esc(short(lastAway(now)))}</h2><div class="small">${esc(tankNames(card, now))}${now.note ? ` · ${esc(now.note)}` : ""}${left > 0 ? ` · Back In ${left}d` : " · A One-Day Trip"}</div>
        <div class="muted small">Nothing shows as late while you're away, and phone reminders for these tanks wait until you're back. Tasks due now say Sitter.</div>
        <div class="awybtns"><button type="button" class="primary alt small" data-awayopen="" aria-label="Edit Away Dates">Edit Away Dates</button>${ARC.AWAY._sitter ? `<button type="button" class="primary alt small" data-awaysitter="">Pet Sitter Sheet</button>` : ""}</div></section>`;
    }
    // Welcome Back: also while another trip is on (overlapping trips), for the trip's tanks that are home today
    const back = backFrom(all, d, seenList());
    const ts = card._model().tanks.filter((t) => t && t.id && !t.archived && (back && (back.room || back.tanks.includes(String(t.id)))));
    const home = new Set(ts.filter((t) => !onDay(forTank(all, t.id), d)).map((t) => String(t.id)));
    if (back && (home.size || (back.room && !ts.length))) {
      const roomHome = back.room && !onDay(all.filter((x) => x.room), d);
      const rows = card.widgetRows(undefined, { kit: true }).filter((r) => !r.sitter && (r.room ? roomHome : home.has(String(r.tank))));
      const list = rows.slice(0, 6).map((r) => `<li>${esc(r.title)} · ${esc(r.sub)}</li>`).join("") + (rows.length > 6 ? `<li>+${rows.length - 6} More</li>` : "");
      html += `<section class="awy awyback" role="region" aria-label="Welcome Back"><h2 class="awyt">👋 Welcome Back</h2><div class="muted small">You were away ${esc(span(back.from, lastAway(back)))}. ${rows.length ? `${rows.length === 1 ? "One thing is" : `${rows.length} things are`} due now; the days away don't count as late.` : "Nothing is due right now."}</div>
        ${rows.length ? `<ul class="awyl">${list}</ul>` : ""}<div class="awybtns"><button type="button" class="primary small" data-awaygot="${esc(back.id)}">Got It</button></div></section>`;
    }
    if (html) return html;
    if (soon && between(d, soon.from) <= 14) return `<div class="awy awysoon"><button type="button" class="link small" data-awayopen="" aria-label="Away Dates: ${esc(span(soon.from, lastAway(soon)))}">✈️ Away ${esc(span(soon.from, lastAway(soon)))} · ${esc(tankNames(card, soon))}</button></div>`;
    return "";
  }

  // ---------- the Away Dates screen (full screen over the app, like the Pet Sitter Sheet) ----------
  let cur = null; // {card, edit: trip id | "" (new) | null (list), confirm, prevFocus, form}
  const CSS = `#awayov{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;background:#0a181e;color:#e8eef0;overflow-y:auto;-webkit-overflow-scrolling:touch;font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 var(--ir, 0px) 0 var(--il, 0px)}
#awayov *{box-sizing:border-box}#awayov .awbar{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:calc(var(--it, env(safe-area-inset-top, 0px)) + 8px) 8px 8px 16px;background:#0a181e;border-bottom:1px solid #2c4a53;z-index:2}
#awayov h1{flex:1;font-size:20px;margin:0;color:#e8eef0;min-width:0}#awayov .awx{width:48px;min-width:48px;min-height:48px;padding:0;border:0;background:transparent;color:#e8eef0;font-size:22px;border-radius:24px;cursor:pointer}
#awayov .awwrap{max-width:720px;margin:0 auto;padding:8px 16px max(calc(var(--ib, env(safe-area-inset-bottom, 0px)) + 40px), calc(var(--arc-overlay-bottom, 0px) + 16px))}
#awayov .awcard{background:#10232a;border:1px solid #2c4a53;border-radius:14px;padding:14px;margin:12px 0}#awayov h2{font-size:17px;margin:0 0 8px;color:#e8eef0}
#awayov .awhint{color:#a3bbc1;font-size:14px;margin:4px 0 8px}#awayov label{display:block;font-size:14px;color:#a3bbc1;margin:6px 0}
#awayov input{display:block;width:100%;min-height:48px;margin-top:4px;padding:10px 12px;border:1px solid #2c4a53;border-radius:10px;background:#0a181e;color:#e8eef0;font:inherit}
#awayov .awrow{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:360px){#awayov .awrow{grid-template-columns:1fr}}
#awayov .awchips{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}#awayov .awchip{min-height:48px;min-width:48px;width:auto;padding:8px 14px;border-radius:24px;border:1px solid #2c4a53;background:#0a181e;color:#e8eef0;font:inherit;cursor:pointer;max-width:100%;overflow-wrap:anywhere;text-align:left}
#awayov .awchip[aria-pressed="true"]{background:#5fe0d0;border-color:#5fe0d0;color:#03272b}
#awayov .awbtn{min-height:48px;width:auto;padding:10px 16px;border-radius:12px;border:1px solid #2c4a53;background:#10232a;color:#e8eef0;font:inherit;font-weight:600;cursor:pointer}
#awayov .awbtn.p{background:#5fe0d0;border-color:#5fe0d0;color:#03272b}#awayov .awbtn.d{color:#ffb4a8}#awayov .awacts{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}#awayov .awacts .awbtn{flex:1 1 140px}
#awayov .awtrip{display:flex;flex-direction:column;gap:4px;padding:10px 0;border-top:1px solid #2c4a53}#awayov .awtrip:first-of-type{border-top:0}#awayov .awtrip b{overflow-wrap:anywhere}#awayov .awsub{color:#a3bbc1;font-size:14px;overflow-wrap:anywhere}
#awayov .awnow{color:#5fe0d0;font-weight:600}#awayov :focus-visible{outline:2px solid #5fe0d0;outline-offset:2px}`;
  const deepActive = () => { let a = W.document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  function open(card, o = {}) {
    if (!W.document || !card) return false;
    if (cur) close();
    cur = { card, edit: o.edit != null ? o.edit : null, confirm: null, prevFocus: deepActive(), form: null };
    const st = W.document.createElement("style"); st.id = "awaystyle"; st.textContent = CSS; W.document.head.appendChild(st);
    const ov = W.document.createElement("div"); ov.id = "awayov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "awtitle");
    W.document.body.appendChild(ov); inertBehind(ov, true);
    W.document.documentElement.classList.add("sitter-open"); // (the app lifts its toast above a full-screen sheet with this)
    ov.addEventListener("click", onTap); ov.addEventListener("input", onInput);
    draw(); focusTitle();
    return true;
  }
  const focusTitle = () => { const t = W.document.getElementById("awtitle"); if (t) t.focus(); };
  // the page behind a full-screen sheet can't be reached by TalkBack or Tab: every other part of the page goes inert while it
  // is open (not a toast or another live region, which must still be heard), and comes back as it was on close
  const inertBehind = (ov, on) => {
    if (!on) { (ov.__inerted || []).forEach((el) => el.removeAttribute("inert")); ov.__inerted = []; return; }
    ov.__inerted = [...W.document.body.children].filter((el) => el !== ov && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName) && !el.hasAttribute("inert") && !el.matches('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"]'));
    ov.__inerted.forEach((el) => el.setAttribute("inert", ""));
  };
  function close() {
    if (!cur) return false;
    const c = cur; cur = null;
    const ov = W.document.getElementById("awayov"); if (ov) { inertBehind(ov, false); ov.remove(); }
    const st = W.document.getElementById("awaystyle"); if (st) st.remove();
    if (!W.document.getElementById("sitterov")) W.document.documentElement.classList.remove("sitter-open");
    try { c.card._render(); } catch (e) { /* the card's own */ }
    try { if (c.prevFocus && c.prevFocus.isConnected && c.prevFocus.focus) c.prevFocus.focus(); } catch (e) { /* gone */ }
    return true;
  }
  // Android Back: the form first (back to the list), then the screen
  function back() { if (!cur) return false; if (cur.edit != null) { cur.edit = null; cur.form = null; draw(); focusTitle(); return true; } return close(); }
  const isOpen = () => !!cur;
  function formOf(card, tr) {
    const d = today();
    if (tr) return { from: tr.from, to: tr.to, note: tr.note || "", room: !!tr.room, ids: tr.room ? [] : tr.tanks.slice() };
    return { from: addDays(d, 1), to: addDays(d, 7), note: "", room: true, ids: [] };
  }
  function draw() {
    const ov = W.document.getElementById("awayov"); if (!ov || !cur) return;
    const card = cur.card, all = tripsOf(card), d = today();
    let body;
    if (cur.edit != null) {
      const tr = cur.edit ? all.find((x) => x.id === cur.edit) : null;
      if (cur.edit && !tr) { cur.edit = null; return draw(); }
      const f = cur.form || (cur.form = formOf(card, tr));
      const tanks = liveTanks(card);
      body = `<div class="awcard awform" role="group" aria-labelledby="awft"><h2 id="awft">${tr ? "Edit Trip" : "Add A Trip"}</h2>
        <div class="awrow"><label>Leave<input type="date" id="aw_from" value="${esc(f.from)}"></label><label>Back<input type="date" id="aw_to" value="${esc(f.to)}"></label></div>
        <div class="awhint">Back is your first day home. For a one-day trip, pick the same day twice.</div>
        <label>Note (Optional)<input id="aw_note" maxlength="${NOTE_MAX}" value="${esc(f.note)}" placeholder="Where Or Who's Looking After Them"></label>
        <div class="awhint" id="awwh">Which tanks?</div><div class="awchips" role="group" aria-labelledby="awwh">
          <button type="button" class="awchip" data-awroom="" aria-pressed="${f.room}">Whole Room</button>
          ${tanks.map((t) => `<button type="button" class="awchip" data-awtank="${esc(t.id)}" aria-pressed="${!f.room && f.ids.includes(String(t.id))}">${esc(t.name)}</button>`).join("")}</div>
        <div class="awacts"><button type="button" class="awbtn" data-awcancel="">Cancel</button><button type="button" class="awbtn p" data-awsave="">Save</button></div></div>`;
    } else {
      const shown = all.filter((x) => x.to >= addDays(d, -60)).reverse();
      const list = shown.map((x) => {
        const now = x.from <= d && d <= x.to, del = cur.confirm === x.id;
        return `<div class="awtrip"><b>${esc(span(x.from, x.to))}${now ? ' <span class="awnow">· Away Now</span>' : ""}</b> <span class="awsub">${esc(tankNames(card, x))}${x.note ? ` · ${esc(x.note)}` : ""} · ${between(x.from, lastAway(x)) + 1 === 1 ? "1 Day Away" : `${between(x.from, lastAway(x)) + 1} Days Away`}</span>
          <div class="awacts"><button type="button" class="awbtn" data-awedit="${esc(x.id)}" aria-label="Edit Trip ${esc(span(x.from, x.to))}">Edit</button> <button type="button" class="awbtn d" data-awdel="${esc(x.id)}" aria-label="${del ? "Tap Again To Delete" : "Delete"} Trip ${esc(span(x.from, x.to))}">${del ? "Tap Again To Delete" : "Delete"}</button></div></div>`;
      }).join("");
      body = `<div class="awcard"><p class="awhint">Mark the days you're away. Nothing shows late on those days, phone reminders pause for those tanks, and Smart Reminders leave the trip out of your usual rhythm.</p>
        <div class="awacts"><button type="button" class="awbtn p" data-awnew="">Add A Trip</button>${ARC.AWAY._sitter ? '<button type="button" class="awbtn" data-awaysitter="">Pet Sitter Sheet</button>' : ""}</div></div>
        ${shown.length ? `<div class="awcard"><h2>Your Trips</h2>${list}</div>` : `<div class="awcard"><h2>No Trips Yet</h2><p class="awhint">Add one before you go; the Pet Sitter Sheet picks up its dates.</p></div>`}`;
    }
    ov.innerHTML = `<div class="awbar"><h1 id="awtitle" tabindex="-1">Away Dates</h1><button type="button" class="awx" data-awclose="" aria-label="Close">✕</button></div><div class="awwrap">${body}</div>`;
  }
  const readForm = () => {
    const g = (id) => { const el = W.document.getElementById(id); return el ? el.value : ""; };
    if (cur && cur.form) Object.assign(cur.form, { from: g("aw_from"), to: g("aw_to"), note: g("aw_note") });
  };
  function onInput() { readForm(); }
  let last = null, busy = false;
  async function onTap(e) {
    const b = e.target && e.target.closest && e.target.closest("button"); if (!b || !cur || b.disabled) return;
    const k = [...b.attributes].filter((a) => /^data-aw/.test(a.name)).map((a) => `${a.name}=${a.value}`).join("|"), now = Date.now();
    if (busy || (last && last.k === k && now - last.at < TAP_MS)) return; // (a double tap is one tap)
    last = { k, at: now };
    const c = cur, card = c.card, dd = b.dataset;
    if (dd.awclose != null) { close(); return; }
    if (dd.awaysitter != null) { const s = ARC.AWAY._sitter; close(); if (s) s(); return; }
    if (dd.awnew != null) { c.edit = ""; c.form = null; c.confirm = null; draw(); W.document.getElementById("aw_from")?.focus(); return; }
    if (dd.awedit != null) { c.edit = dd.awedit; c.form = null; c.confirm = null; draw(); W.document.getElementById("aw_from")?.focus(); return; }
    if (dd.awcancel != null) { c.edit = null; c.form = null; draw(); focusTitle(); return; }
    if (dd.awroom != null) { readForm(); c.form.room = !c.form.room; if (c.form.room) c.form.ids = []; draw(); W.document.querySelector("#awayov [data-awroom]")?.focus(); return; }
    if (dd.awtank != null) {
      readForm(); const f = c.form, id = dd.awtank;
      if (f.room) { f.room = false; f.ids = [id]; } else f.ids = f.ids.includes(id) ? f.ids.filter((x) => x !== id) : [...f.ids, id];
      draw(); W.document.querySelector(`#awayov [data-awtank="${String(id).replace(/["\\]/g, "\\$&")}"]`)?.focus(); return;
    }
    if (dd.awdel != null) {
      if (c.confirm !== dd.awdel) { c.confirm = dd.awdel; draw(); W.document.querySelector(`#awayov [data-awdel="${String(dd.awdel).replace(/["\\]/g, "\\$&")}"]`)?.focus(); return; }
      busy = true; try { await remove(card, dd.awdel); } finally { busy = false; }
      if (cur) { cur.confirm = null; draw(); focusTitle(); }
      return;
    }
    if (dd.awsave != null) {
      readForm(); busy = true; let r;
      try { r = await save(card, c.edit || "", c.form); } finally { busy = false; }
      if (r && cur) { cur.edit = null; cur.form = null; draw(); focusTitle(); }
    }
  }

  // ---------- hooks into the Fish Room card (the app only) ----------
  function bindOnce(card) {
    if (card._awayBound || !card.shadowRoot) return;
    card._awayBound = true;
    card.shadowRoot.addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-awayopen],[data-awaygot],[data-awaysitter]");
      if (!b || b.disabled) return;
      e.stopPropagation();
      if (b.dataset.awayopen != null) open(card);
      else if (b.dataset.awaygot != null) gotIt(card, b.dataset.awaygot);
      else if (b.dataset.awaysitter != null && ARC.AWAY._sitter) ARC.AWAY._sitter();
    });
  }
  function hook() {
    const C = W.customElements && W.customElements.get("fish-room-card");
    if (!C || C.prototype._awayHooked) return;
    C.prototype._awayHooked = true;
    const bm = C.prototype._buildModel;
    C.prototype._buildModel = function (...args) { const m = bm.apply(this, args); try { fixModel(this, m); } catch (e) { /* the model as built */ } return m; };
    // Smart Reminders: the days away (habits.js leaves them out of the rhythm)
    C.prototype._awayRanges = function (t) { const all = (this._model().awayAll) || []; const r = t && t.id ? ranges(forTank(all, t.id)) : []; return r.length ? r : null; };
    const due = C.prototype.dueSchedule;
    C.prototype.dueSchedule = function (days = 14) { try { return scheduleWithout(this, due, days); } catch (e) { return due.call(this, days); } };
    // the card's one lateness count (Tanks list, tank page, Today, widget, reminders, Room Equipment): trip days left out
    const ld = C.prototype._lateDays;
    if (ld) C.prototype._lateDays = function (t, next, on) {
      const n = ld.call(this, t, next, on); if (!n) return 0;
      try { const all = (this._model().awayAll) || []; const mine = t && t.id ? forTank(all, t.id) : t ? [] : all.filter((x) => x.room); return mine.length ? lateDays(next, on || today(), ranges(mine)) : n; } catch (e) { return n; }
    };
    // a trip on today for this tank (null: a Whole Room trip, Room Equipment): its rows due now or later in the trip, up to its
    // last night away, say "With The Sitter" (R8; R9, as Leaflitter and Corkbark): {left: days to that night}, or false
    C.prototype._awaySitter = function (t) { try { const all = (this._model().awayAll) || [], d = today(), x = onDay(t && t.id ? forTank(all, t.id) : all.filter((y) => y.room), d); return x ? { left: between(d, lastAway(x)) } : false; } catch (e) { return false; } };
    const wr = C.prototype._widgetRowsCalc;
    C.prototype._widgetRowsCalc = function (on, opts) { const rows = wr.call(this, on, opts); try { return rowsWithout(this, rows, on, opts); } catch (e) { return rows; } };
    const APP = ARC.APP;
    if (APP && APP.todayHtml && !APP.todayHtml._away) {
      const th = APP.todayHtml;
      APP.todayHtml = function (card) {
        const html = th(card);
        let extra = ""; try { bindOnce(card); extra = todayBanner(card); } catch (e) { extra = ""; }
        return extra ? html.replace('<div class="apage" id="today">', `<div class="apage" id="today"><style>${TCSS}</style>${extra}`) : html;
      };
      APP.todayHtml._away = true;
    }
  }
  const TCSS = `.awy { border: 1px solid var(--t-line); border-radius: 14px; padding: 12px 14px; margin: 4px 16px 12px; background: var(--a-s1, rgba(124,196,255,.05)); display: flex; flex-direction: column; gap: 6px; overflow-wrap: anywhere; }
.awy .awyt { margin: 0; font-size: 1.02em; font-weight: 600; color: var(--a-tx, var(--t-ink)); }
.awy .awybtns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
.awy .awybtns > button { min-height: 48px; max-width: 100%; white-space: normal; }
.awy .awyl { margin: 2px 0 0; padding-left: 20px; }
.awy.awysoon { padding: 0 2px; border: 0; background: transparent; }
.awy.awysoon button { min-height: 48px; text-align: left; }`;
  // a Whole Room trip on that day (app.js: a low supply's reminder never moves onto one)
  const roomAwayOn = (card, d) => !!onDay(tripsOf(card).filter((x) => x.room), d);
  ARC.AWAY = { clean, trips, forTank, lastAway, firstHome, roomAwayOn, ranges, onDay, awayIn, lateDays, nextTrip, backFrom, check, listFor, fixTank, fixModel, rowsWithout, save, remove, gotIt, todayBanner, open, close, back, isOpen, hook, tripsOf, MAX_DAYS, WELCOME_DAYS, SEEN, _sitter: null };
  hook();
})();
