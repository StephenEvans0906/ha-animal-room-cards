// Cycling Tracker (free; the Siphon app only; tests 2050-2059). A tank marked as cycling (Add Tank's "Track Cycling (New
// Tank)", or a tank page's ⋮ → Track Cycling) gets a card on its Overview that reads the Water Tests already logged
// (Ammonia nh3, Nitrite no2, Nitrate no3) since the start and shows where the cycle is: Ammonia Spike → Nitrite Spike →
// Nitrate Only, with plain guidance for each stage. When ammonia and nitrite have read zero for a week (2 tests or more,
// the first and last at least LOOKS_DAYS apart) with nitrate or an earlier spike seen, it says "Looks Cycled". It is
// never a pass or fail: the keeper ends it with Mark As Cycled (or Stop Tracking), both with Undo. Nothing of it goes on a
// share card.
// Fish-in or fishless (test5938; s-betta, Dec 30 2026: her betta was in the tank and the card said "the bacteria need an
// ammonia source: a pinch of fish food… or bottled ammonia", and ammonia 1.0 with a fish got no "change water now"). The
// card asks With Fish / Fishless (saved as `how`); unset, a tank with animals in it is With Fish. With fish, the advice
// is to feed lightly, use a conditioner and test every day or two, and ammonia or nitrite at 0.25 ppm or more says to
// change 25–50% of the water today and retest tomorrow.
// Stored on the tank record as `cycling` (saved through fish_tank_update, so it syncs with Home Assistant like any tank
// setting and is in every backup; the dashboard and older builds keep it as it is):
//   cycling: { on: true, since: "2026-12-01", how: "fish" | "fishless" } → confirmed: { on: false, since, done: "2026-12-30" } → stopped: { on: false, since, off: "…" }
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.CYCLE) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const parse = (s) => { try { return obj(JSON.parse(s)) || {}; } catch (e) { return {}; } };
  const DAY = 864e5;
  const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
  const dn = (s) => Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY);
  const between = (a, b) => dn(b) - dn(a);
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = () => (ARC.todayStr ? ARC.todayStr() : ymd(new Date()));
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const short = (s) => (isDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}` : "");
  const fmt = (v) => String(Math.round(v * 100) / 100);
  const ZERO = 0.1, LOOKS_DAYS = 7, LOOKS_TESTS = 2, DONE_SHOW = 14, TAP_MS = 500;
  const num = (v) => (v == null || v === "" || !isFinite(+v) || +v < 0 ? null : +v);

  // ---------- the stage (pure) ----------
  // tests: [{date, nh3, no2, no3}] (numbers, or null when not tested), any order; since: the start date (tests before it
  // don't count). Returns {key: "start" | "ammonia" | "nitrite" | "nitrate", step (0-3), looks, zeroDays, zeroTests, n,
  // latest: {nh3, no2, no3, date (the newest test), on: {nh3, no2, no3} (the date each value was read)}, peak: {nh3, no2}, title, say (a sentence or two)}
  const FISH_ACT = 0.25;
  function stage(tests, since, d, how) {
    const ts = (Array.isArray(tests) ? tests : []).filter((x) => x && isDate(x.date) && (!isDate(since) || x.date >= since) && (!isDate(d) || x.date <= d))
      .map((x) => ({ date: x.date, nh3: num(x.nh3), no2: num(x.no2), no3: num(x.no3) })).filter((x) => x.nh3 != null || x.no2 != null || x.no3 != null)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const latest = { nh3: null, no2: null, no3: null, date: "", on: { nh3: "", no2: "", no3: "" } }, peak = { nh3: 0, no2: 0 };
    for (const x of ts) {
      for (const k of ["nh3", "no2", "no3"]) if (x[k] != null) { latest[k] = x[k]; latest.on[k] = x.date; }
      latest.date = x.date;
      if (x.nh3 != null) peak.nh3 = Math.max(peak.nh3, x.nh3);
      if (x.no2 != null) peak.no2 = Math.max(peak.no2, x.no2);
    }
    const zero = (v) => v != null && v < ZERO;
    // the newest run of tests where ammonia and nitrite (as far as each test says) read zero: from its first test to its
    // last (a later nitrate-only test doesn't stretch it)
    let zs = "", ze = "", zn = 0;
    for (let i = ts.length - 1; i >= 0; i--) {
      const x = ts[i]; if (x.nh3 == null && x.no2 == null) continue;
      if ((x.nh3 == null || zero(x.nh3)) && (x.no2 == null || zero(x.no2))) { zs = x.date; if (!ze) ze = x.date; zn++; } else break;
    }
    const zeroDays = zs ? between(zs, ze) : 0;
    const seen = peak.nh3 >= ZERO || peak.no2 >= ZERO || (latest.no3 != null && latest.no3 >= ZERO);
    let key = "start";
    if (zero(latest.nh3) && zero(latest.no2) && seen) key = "nitrate";
    else if (peak.no2 >= ZERO) key = "nitrite";
    else if (peak.nh3 >= ZERO) key = "ammonia";
    const looks = key === "nitrate" && zn >= LOOKS_TESTS && zeroDays >= LOOKS_DAYS;
    const step = { start: 0, ammonia: 1, nitrite: 2, nitrate: 3 }[key];
    const TITLE = { start: ts.length ? "Waiting For Ammonia" : "Getting Started", ammonia: "Ammonia Spike", nitrite: "Nitrite Spike", nitrate: "Nitrate Only" };
    const fish = how === "fish", hiK = ["nh3", "no2"].filter((k) => latest[k] != null && latest[k] >= FISH_ACT);
    // with fish in: what to do now when ammonia or nitrite reads high (the newest reading of each)
    const act = fish && hiK.length ? `${hiK.map((k) => `${{ nh3: "Ammonia", no2: "Nitrite" }[k]} ${fmt(latest[k])} ppm`).join(" and ")} with fish in: change 25–50% of the water today (with a conditioner) and retest tomorrow.` : "";
    const SAY = fish ? {
      start: "With fish in, feed lightly (a little once a day) and use a water conditioner that binds ammonia. Test ammonia and nitrite every day or two and log them as a Water Test.",
      ammonia: "The first bacteria are getting going. Keep feeding lightly and testing every day or two; nitrite shows up next as ammonia comes down.",
      nitrite: "Ammonia is being turned into nitrite. Keep feeding lightly and testing; nitrite falls once the second bacteria catch up, and nitrate starts to rise.",
      nitrate: looks ? `Ammonia and nitrite have read zero for ${zeroDays} days. Add more animals a few at a time and keep testing for the first weeks.`
        : "Ammonia and nitrite read zero now. Keep feeding lightly and testing; once they stay at zero for a week, the tank looks cycled.",
    } : {
      start: ts.length ? "No ammonia yet. The bacteria need an ammonia source: a pinch of fish food every day or two, or bottled ammonia. Keep testing every 2–3 days."
        : "Test ammonia, nitrite and nitrate every 2–3 days and log them as a Water Test. The bacteria need an ammonia source: a pinch of fish food every day or two, or bottled ammonia.",
      ammonia: "The first bacteria are getting going. Keep the ammonia source and keep testing; nitrite shows up next as ammonia comes down.",
      nitrite: "Ammonia is being turned into nitrite. Keep going; nitrite falls once the second bacteria catch up, and nitrate starts to rise.",
      nitrate: looks ? `Ammonia and nitrite have read zero for ${zeroDays} days. A big water change before adding livestock brings nitrate down; add a few animals at a time.`
        : "Ammonia and nitrite read zero now. Keep the routine and keep testing; once they stay at zero for a week, the tank looks cycled.",
    };
    return { key, step, looks, zeroDays, zeroTests: zn, n: ts.length, latest, peak, title: TITLE[key], say: act ? `${act} ${SAY[key]}` : SAY[key], act, how: fish ? "fish" : "fishless" };
  }
  const N3 = ["nh3", "no2", "no3"], N3N = { nh3: "Ammonia", no2: "Nitrite", no3: "Nitrate" };
  const STEPS = [["ammonia", "Ammonia Spike"], ["nitrite", "Nitrite Spike"], ["nitrate", "Nitrate Only"]];

  // ---------- what a tank has ----------
  const raw = (card, t) => card._spRaw(t.uid) || {};
  const recOf = (card, t) => obj(raw(card, t).cycling);
  const testsOf = (t) => (t.logs || []).map((l) => l && l._d).filter((x) => x && x.type === "test" && isDate(x.date)).map((x) => ({ date: x.date, nh3: x.p_nh3, no2: x.p_no2, no3: x.p_no3 }));
  const can = (t) => t && !t.broken && !t.archived && t.uid && t.id;
  const NEW_DAYS = 120;
  // (a Started that isn't a day, "Since 2019", counts from the day the card reads it as, t._from; none at all: new; R8)
  const startOf = (t) => (isDate(t.started) ? t.started : isDate(t._from) ? t._from : "");
  const recent = (t) => !startOf(t) || between(startOf(t), today()) <= NEW_DAYS
    || testsOf(t).some((x) => between(x.date, today()) <= 30 && ((num(x.nh3) || 0) >= ZERO || (num(x.no2) || 0) >= ZERO));
  // With Fish or Fishless: as chosen, else With Fish when animals are in the tank (a row counted more than 0)
  const hasFish = (t) => (t.livestock || []).some((x) => x && x.name && !(x.count === 0 || x.count === "0"));
  const howOf = (t, r) => (r && (r.how === "fish" || r.how === "fishless") ? r.how : hasFish(t) ? "fish" : "fishless");
  const stageOf = (card, t, r) => stage(testsOf(t), isDate(r && r.since) ? r.since : "", today(), howOf(t, r));

  // ---------- drawing (the tank page's Overview) ----------
  function html(card, t) {
    if (!can(t)) return "";
    let r; try { r = recOf(card, t); } catch (e) { return ""; }
    const u = esc(t.uid), busy = !!card._state.busy;
    if (!r || (!r.on && !(isDate(r.done) && between(r.done, today()) <= DONE_SHOW))) return fishInHtml(card, t, u, busy);
    if (!r.on) {
      return `<style>${CSS}</style><div class="cyc cycfin"><b>Cycled ✓ (${esc(short(r.done))})</b><span class="muted small">You marked ${esc(t.name)} as cycled. Add livestock a few at a time and keep testing for the first weeks.</span></div>`;
    }
    let st; try { st = stageOf(card, t, r); } catch (e) { return `<style>${CSS}</style><div class="cyc"><b class="bad">⚠️ Can't Show This One</b><span class="muted small">Its saved data can't be read. The rest of the page still works.</span></div>`; }
    const day = isDate(r.since) ? between(r.since, today()) + 1 : 0;
    const L = st.latest, parts = [["nh3", "Ammonia"], ["no2", "Nitrite"], ["no3", "Nitrate"]].filter(([k]) => L[k] != null).map(([k, n]) => `${n} ${fmt(L[k])}${L.on && L.on[k] && L.on[k] !== L.date ? ` (${short(L.on[k])})` : ""}`); // (a value read on an earlier test says when)
    const steps = STEPS.map(([k, n], i) => {
      const on = st.step === i + 1, done = st.step > i + 1 || (st.looks && i === 2);
      return `<li class="cycst${on ? " on" : ""}${done ? " done" : ""}"${on ? ' aria-current="step"' : ""}><span class="cycdot" aria-hidden="true">${done ? "✓" : i + 1}</span> <span>${n}${done ? '<span class="sr"> (Done)</span>' : ""}</span></li>`;
    }).join("");
    return `<style>${CSS}</style><section class="cyc" role="region" aria-label="Cycling Tracker"><div class="cych"><h2 class="cyct">🔄 Cycling Tracker</h2><span class="muted small">${isDate(r.since) ? `Started ${esc(short(r.since))} · Day ${day}` : "Started"} · ${esc(st.title)}</span></div>
      <div class="cychow k-chips" role="group" aria-label="Cycle Type">${[["fish", "With Fish"], ["fishless", "Fishless"]].map(([k, n]) => `<button type="button" class="fc k-chip${st.how === k ? " on" : ""}" aria-pressed="${st.how === k}" data-cychow="${k}" data-cyct="${u}" ${busy ? "disabled" : ""}>${n}</button>`).join("")}</div>
      <ol class="cycsteps" aria-label="Cycle Stages">${steps}</ol>
      ${parts.length ? `<div class="small">Latest ${esc(short(L.date))}: ${esc(parts.join(" · "))} ppm</div>` : ""}
      ${st.looks ? '<div class="cyclooks"><b>✅ Looks Cycled</b></div>' : ""}
      ${st.act ? `<div class="small cycact" role="note"><b>⚠️ ${esc(st.act)}</b></div>` : ""}
      <div class="muted small">${esc(st.act ? st.say.slice(st.act.length + 1) : st.say)}</div>
      <div class="cycbtns"><button type="button" class="primary alt small" data-cyctest="" data-cyct="${u}" ${busy ? "disabled" : ""}>Log A Test</button><button type="button" class="primary${st.looks ? "" : " alt"} small" data-cycdone="" data-cyct="${u}" ${busy ? "disabled" : ""}>Mark As Cycled</button><button type="button" class="link small" data-cycoff="" data-cyct="${u}" ${busy ? "disabled" : ""} aria-label="Stop Tracking Cycling For ${esc(t.name)}">Stop Tracking</button></div></section>`;
  }
  // not tracking cycling, animals in the tank, and the newest test (this week) reads ammonia or nitrite at 0.25 ppm or more:
  // the same "change water now" line the tracker gives a fish-in cycle, and Track Cycling one tap away (E3 #3: a beginner
  // in Set Up My First Tank never met the tracker, so her betta's 1 ppm ammonia said only "Out Of Range")
  function fishInHtml(card, t, u, busy) {
    if (!hasFish(t)) return "";
    const ts = testsOf(t).filter((x) => between(x.date, today()) <= 7 && between(x.date, today()) >= 0);
    if (!ts.length) return "";
    const st = stage(ts, "", today(), "fish");
    if (!st.act) return "";
    return `<style>${CSS}</style><section class="cyc cycadv" role="region" aria-label="Ammonia And Nitrite"><div class="small cycact" role="note"><b>⚠️ ${esc(st.act)}</b></div>
      <div class="muted small">In a new tank this is the nitrogen cycle getting going. Track Cycling follows it test by test.</div>
      <div class="cycbtns"><button type="button" class="primary alt small" data-cycstart="${u}" ${busy ? "disabled" : ""}>Track Cycling</button></div></section>`;
  }
  // the Add Tank form's box (app layout only); its state is kept across redraws while the form is open
  function addHtml(card) {
    const on = !!(card._cycAdd && card._cycAdd.on);
    return `<label class="chk"><input type="checkbox" id="ed_cycling" ${on ? "checked" : ""}> Track Cycling (New Tank)</label>`;
  }

  // ---------- saving ----------
  const tankOf = (card, uid) => card._model().tanks.find((x) => x.uid === uid && !x.broken);
  async function put(card, t, rec, more) {
    const r0 = raw(card, t), s = card._state;
    s.busy = "cyc";
    let res; try { res = await card._script("fish_tank_update", { tank: r0.id || t.id, changes: { cycling: rec, ...(more || {}) } }); } catch (e) { res = { ok: false, error: (e && e.message) || String(e) }; }
    s.busy = null;
    return res || { ok: false, error: "No response" };
  }
  const undoToast = (card, msg, fn) => (card._spUndoToast ? card._spUndoToast(msg, fn) : card._toast(msg));
  // back to what was there before (an Undo). A tank that never had one gets cycling: {on: false}: Home Assistant keeps
  // fields it isn't sent, so an empty value is the only way to take it back everywhere
  async function restore(card, uid, prev, said, more) {
    const t = tankOf(card, uid); if (!t) { card._toast("⚠️ Couldn't Undo: That Tank Is Gone"); return false; }
    const res = await put(card, t, prev || { on: false }, more);
    if (!res.ok) { card._toast(`⚠️ Couldn't Undo: ${res.error}`); card._render(); return false; }
    card._toast(said); card._render(); return true;
  }
  const refocus = (card, sel) => { try { const el = card.shadowRoot && card.shadowRoot.querySelector(sel); if (el && el.focus) el.focus({ preventScroll: true }); } catch (e) { /* focus only */ } };
  async function start(card, uid) {
    const t = tankOf(card, uid); if (!can(t)) return false;
    const prev = recOf(card, t);
    if (prev && prev.on) { card._toast("✅ Already Tracking Cycling"); return false; }
    const rec = { on: true, since: today() };
    // a tank that tracks its own list of water values without these gets them (no targets), so Log A Test asks for them
    const wp0 = raw(card, t).waterParams, has = Array.isArray(wp0) ? wp0.filter((p) => obj(p) && p.k) : [];
    const miss = has.length ? N3.filter((k) => !has.some((p) => p.k === k)) : [];
    const more = miss.length ? { waterParams: [...wp0, ...miss.map((k) => ({ k }))] } : null;
    const res = await put(card, t, rec, more); if (!res.ok) { card._toast(`⚠️ Not Saved: ${res.error}`); card._render(); return false; }
    Object.assign(card._state, { appMenu: null, ttab: "overview", ttabKeep: true });
    undoToast(card, `✅ Tracking Cycling: ${t.name}${miss.length ? ` · ${miss.map((k) => N3N[k]).join(", ")} Added To Water Tests` : ""}`, () => restore(card, uid, prev, "↩️ Undone: Not Tracking Cycling", more ? { waterParams: wp0 } : null));
    card._render(); refocus(card, ".cyc .cyct");
    return true;
  }
  // With Fish / Fishless: saved on the record (Undo puts the old one back)
  async function setHow(card, uid, how) {
    const t = tankOf(card, uid), prev = t && recOf(card, t); if (!prev || !prev.on || !["fish", "fishless"].includes(how)) return false;
    if (howOf(t, prev) === how && prev.how === how) return false;
    const res = await put(card, t, { ...prev, how }); if (!res.ok) { card._toast(`⚠️ Not Saved: ${res.error}`); card._render(); return false; }
    undoToast(card, `✅ ${how === "fish" ? "Fish-In Cycle" : "Fishless Cycle"}: ${t.name}`, () => restore(card, uid, prev, "↩️ Undone: Cycle Type"));
    card._render();
    return true;
  }
  async function finish(card, uid, how) {
    const t = tankOf(card, uid), prev = t && recOf(card, t); if (!prev || !prev.on) return false;
    const rec = how === "done" ? { ...prev, on: false, done: today() } : { ...prev, on: false, off: today() };
    const res = await put(card, t, rec); if (!res.ok) { card._toast(`⚠️ Not Saved: ${res.error}`); card._render(); return false; }
    undoToast(card, how === "done" ? `✅ Marked As Cycled: ${t.name}` : `✅ Stopped Tracking Cycling: ${t.name}`, () => restore(card, uid, prev, "↩️ Undone: Tracking Cycling Again"));
    card._render();
    return true;
  }

  // ---------- taps ----------
  function guard(card, k) {
    const now = Date.now(), l = card._cycLast;
    if (card._cycLock || (l && l.k === k && now - l.at < TAP_MS)) return false;
    card._cycLast = { k, at: now }; card._cycLock = true; return true;
  }
  function bindOnce(card) {
    if (card._cycBound || !card.shadowRoot) return;
    card._cycBound = true;
    card.shadowRoot.addEventListener("change", (e) => {
      const el = e.target; if (el && el.id === "ed_cycling") card._cycAdd = { on: !!el.checked };
    });
    card.shadowRoot.addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-cycstart],[data-cyctest],[data-cycdone],[data-cycoff],[data-cychow]");
      if (!b || b.disabled) return;
      e.stopPropagation();
      const d = b.dataset, uid = d.cycstart != null ? d.cycstart : d.cyct;
      const k = `${uid}|${d.cycstart != null ? "go" : d.cyctest != null ? "test" : d.cycdone != null ? "done" : d.cychow != null ? "how" : "off"}`;
      if (!guard(card, k)) return;
      let p;
      try {
        if (d.cycstart != null) p = start(card, uid);
        else if (d.cyctest != null) { const t = tankOf(card, uid); if (t) card.widgetOpen(t.id, "test"); }
        else if (d.cycdone != null) p = finish(card, uid, "done");
        else if (d.cychow != null) p = setHow(card, uid, d.cychow);
        else p = finish(card, uid, "off");
      } finally { Promise.resolve(p).catch(() => {}).then(() => { card._cycLock = false; }); }
    });
  }

  // ---------- hooks into the Fish Room card (the app only: this file is not in the dashboard bundle) ----------
  function hook() {
    const C = W.customElements && W.customElements.get("fish-room-card");
    if (!C || C.prototype._cycHooked) return;
    C.prototype._cycHooked = true;
    C.prototype._cycAddHtml = function () { try { bindOnce(this); return this._app && this._app() ? addHtml(this) : ""; } catch (e) { return ""; } };
    // the ⋮ menu's Track Cycling (applayout.js asks): a tank that isn't archived and isn't being tracked, and could be
    // cycling: started in the last NEW_DAYS (or no start date), tracked before, or a test in the last 30 days read
    // ammonia or nitrite (a crash or a new filter); a long-settled tank's menu stays short
    C.prototype._cycOn = function (t) { try { bindOnce(this); const r = can(t) ? recOf(this, t) : null; return can(t) && !(r && r.on) && (!!r || recent(t)); } catch (e) { return false; } };
    // the box's state lives only while the Add Tank form is open (closed without saving: the next one starts unchecked)
    const draw = C.prototype._render;
    C.prototype._render = function (...a) { if (this._cycAdd && !(this._state && this._state.modal === "addtank")) this._cycAdd = null; return draw.apply(this, a); };
    // Add Tank with Track Cycling turned on: the new tank starts with it (in the same save)
    const run = C.prototype._script;
    C.prototype._script = async function (service, data) {
      if (service === "fish_tank_update" && data && data.add && this._cycAdd && this._cycAdd.on && this._state && this._state.modal === "addtank") {
        data = { ...data, changes: { ...(data.changes || {}), cycling: { on: true, since: today() } } };
        this._cycAdd = null;
      }
      return run.call(this, service, data);
    };
    const APP = ARC.APP;
    if (APP && APP.tankPage && !APP.tankPage._cyc) {
      const page = APP.tankPage;
      APP.tankPage = function (card, t, p) {
        let extra = "";
        try { bindOnce(card); extra = html(card, t); } catch (e) { extra = ""; }
        return page(card, t, extra ? { ...p, ordHtml: `${extra}${p.ordHtml || ""}` } : p);
      };
      APP.tankPage._cyc = true;
    }
  }
  const CSS = `
.cyc { border: 1px solid var(--t-line); border-radius: 14px; padding: 12px 14px; margin: 12px 0; background: var(--a-s1, rgba(124,196,255,.05)); display: flex; flex-direction: column; gap: 6px; min-width: 0; overflow-wrap: anywhere; }
.cyc .cyct { margin: 0; font-size: 1.02em; font-weight: 600; color: var(--a-tx, var(--t-ink)); }
.cyc .cych { display: flex; flex-direction: column; gap: 2px; }
.cyc .cycsteps { list-style: none; margin: 4px 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.cyc .cycst { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; font-size: .88em; line-height: 1.2; color: var(--a-mu, var(--t-soft, #9fb3b8)); }
.cyc .cycst.on { border-color: var(--t-accent, #0b8f84); color: var(--a-tx, var(--t-ink)); font-weight: 600; }
.cyc .cycst.done { color: var(--a-tx, var(--t-ink)); }
.cyc .cycdot { flex: none; width: 30px; height: 30px; border-radius: 15px; display: inline-flex; align-items: center; justify-content: center; border: 2px solid currentColor; font-size: .9em; }
.cyc .cycst.done .cycdot, .cyc .cycst.on .cycdot { background: var(--t-accent, #0b8f84); border-color: var(--t-accent, #0b8f84); color: #fff; }
.cyc .cychow { display: flex; flex-wrap: wrap; gap: 8px; }
.cyc .cychow > button { min-height: 44px; }
.cyc .cycact b { color: var(--t-warn, #e0a030); font-weight: 600; }
.cyc .cyclooks b { color: var(--t-accent, #0b8f84); }
.cyc .cycbtns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
.cyc .cycbtns > button { min-height: 48px; max-width: 100%; white-space: normal; }
.cyc .cycbtns > .link { padding-left: 8px; padding-right: 8px; }
.cyc .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.cycfin { flex-direction: column; }
.cycfin .bad, .cyc .bad { font-weight: 600; }`;
  ARC.CYCLE = { stage, html, addHtml, start, finish, setHow, howOf, hook, CSS, ZERO, LOOKS_DAYS, LOOKS_TESTS, STEPS };
  hook();
})();
