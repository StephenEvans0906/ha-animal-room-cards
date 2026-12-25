// New Arrival Checklists (the Siphon app only; tests 1360-1363). When livestock is added (a Purchase with livestock, an
// Added entry, a new row in Edit Tank or Add Tank, an order marked Arrived), the tank's Overview offers a quiet card per
// arrived row ("New Arrival Checklist": Start Checklist / Dismiss) and the save's toast offers "Arrival Checklist".
// The steps come from a pure function, steps(), from that row's species guide entry (app/www/species-data.js: temp, pH or
// salinity, GH, group size, diet; a value in the entry's unc list is "About") and fish-keeping basics; a row with no guide
// link gets the basic steps without numbers. Quarantine 2-4 Weeks shows only when a tank is marked Quarantine Tank.
// Stored on the tank record as `arrivals` (saved through fish_tank_update like any tank setting), so it syncs with Home
// Assistant (the dashboard ignores it), and it is in every backup (Full Backup, Cloud Backup) and restores with the tank:
// [{ at: the Added entry's id, row: "Neon Tetras", sp: "neon-tetra" | "", date: "2026-12-20", state: "on" | "off",
//    done: { stepId: "2026-12-21" }, logs: { stepId: a Feed entry's id }, doneAt: "2026-12-23" }]
// No record: offered (an Added entry from the last 14 days). The app loads this after the card; the dashboard never has it.
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ARRIVAL) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v) => { const n = Math.round(+v * 1000) / 1000; return isFinite(n) ? String(n) : ""; };
  const key = (s) => String(s == null ? "" : s).trim().toLowerCase().replace(/\s+/g, " ");
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = () => ymd(new Date());
  const addDays = (date, n) => { const [y, m, d] = String(date).split("-").map(Number); return ymd(new Date(y, m - 1, d + n)); };
  const short = (date) => { const [, m, d] = String(date).split("-").map(Number); return m && d ? `${MON[m - 1]} ${d}` : ""; };
  const OFFER_DAYS = 14, DONE_DAYS = 30, KEEP = 40, LOG = "todo.fish_log";
  const SOFT = ["Shrimp", "Snail", "Crab", "Crayfish", "Invert"]; // drip acclimated
  const DIET = { Carnivore: "meaty pellets or frozen food", Omnivore: "flakes or pellets", Herbivore: "algae wafers or soft veggies", "Algae Grazer": "an algae wafer", Insectivore: "small frozen or live food", Planktivore: "small frozen or live food", Detritivore: "a sinking wafer" };
  const KIND = { Shrimp: "shrimp", Snail: "snails", Crab: "crabs", Crayfish: "crayfish", Invert: "invertebrates" };

  // ---------- the steps (pure) ----------
  // o: { sp: the guide entry or null, group: "Fish" | "Shrimp" | ... (the entry's, else the tank's), name: the row's name,
  //      count, date: the arrival date, quar: { has: a quarantine tank exists, here: this is one, name } }
  // Returns 5-8 steps: { id, label, note, day (days after arrival, 0 = arrival day), due ("Day 3 · Dec 23" or ""), log }
  function steps(o) {
    const sp = o && o.sp && typeof o.sp === "object" ? o.sp : null;
    const g = (sp && sp.g) || (o && o.group) || "Fish", nm = String((o && o.name) || "");
    const soft = SOFT.includes(g) || (!sp && /shrimp|snail|crab|crayfish|clam|mussel/i.test(nm));
    const unc = new Set(sp && Array.isArray(sp.unc) ? sp.unc : []);
    const ab = (k) => (unc.has(k) ? "About " : "");
    const rg = (k) => (sp && Array.isArray(sp[k]) && sp[k].length === 2 && sp[k].every((x) => x != null && isFinite(+x)) ? (k === "sg" ? `${(+sp[k][0]).toFixed(3)}-${(+sp[k][1]).toFixed(3)}` : `${num(sp[k][0])}-${num(sp[k][1])}`) : "");
    const who = soft ? KIND[g] || "invertebrates" : "fish";
    const out = [];
    const add = (id, label, note, day = 0, log = "") => out.push({ id, label, note, day, log });
    add("accl", soft ? "Drip Acclimate" : "Float Bag Or Drip Acclimate", soft ? `Drip tank water into the bag slowly; ${who} don't like sudden changes.` : "Float the bag to match the temp, then mix in tank water slowly.");
    if (rg("t")) add("temp", `Match Temp ${ab("t")}${rg("t")} °F`, "Check the heater and thermometer before they go in.");
    else add("temp", "Match The Tank's Temp", "The bag and the tank should be the same temp before they go in.");
    if (sp && sp.w === "salt" && rg("sg")) add("water", `Check Salinity ${ab("sg")}${rg("sg")}`, "Match the bag's salinity slowly if it differs.");
    else if (rg("ph")) add("water", `Check pH ${ab("ph")}${rg("ph")}`, soft && rg("gh") ? `GH ${ab("gh").toLowerCase()}${rg("gh")} helps them molt.` : "A test strip before they go in is enough.");
    if (sp && +sp.school > 1) add("group", `Keep ${num(sp.school)}+ Together`, o.count != null && +o.count > 0 && +o.count < +sp.school ? `You added ${num(o.count)}; they feel safer in a bigger group.` : "They feel safer in a group.");
    if (o && o.quar && o.quar.has) add("quar", "Quarantine 2-4 Weeks", o.quar.here ? "This is a quarantine tank: watch them here for sickness before they move." : `Watch for sickness before they meet other tanks; ${o.quar.name || "your quarantine tank"} is ready for that.`);
    add("lights", "Lights Off First Day", "Dim and quiet helps them settle in.");
    add("feed", "Feed Lightly From Day 2", sp && DIET[sp.diet] ? `A small pinch of ${DIET[sp.diet]} is enough.` : "A small pinch is enough; take out what isn't eaten.", 2, "feed");
    add("test", "First Water Test In 3 Days", "New arrivals add waste; a test shows the tank keeps up.", 3, "test");
    const date = o && o.date;
    return out.slice(0, 8).map((x) => ({ ...x, due: x.day && date ? `Day ${x.day} · ${short(addDays(date, x.day))}` : "" }));
  }

  // ---------- what a tank has ----------
  const raw = (card, t) => card._spRaw(t.uid) || {};
  const recsOf = (card, t) => { const a = raw(card, t).arrivals; return Array.isArray(a) ? a.filter((x) => x && typeof x === "object" && x.at != null) : []; };
  const rowOf = (t, name) => (t.livestock || []).find((x) => x && key(x.name) === key(name));
  const quarOf = (card, t) => {
    const qs = card._model().tanks.filter((x) => !x.broken && !x.archived && !x.planned && x.quarantine === true);
    const here = qs.some((x) => x.uid === t.uid), other = qs.find((x) => x.uid !== t.uid);
    return { has: qs.length > 0, here, name: here ? t.name : other ? other.name : "" };
  };
  const spOf = (card, id) => { const S = card._sp && card._sp(); return id && S && S.byId ? S.byId(id) || null : null; };
  // the Added entries of the last 14 days with no checklist yet: the newest per row (not a Move In; a row still here)
  function offers(card, t) {
    const recs = recsOf(card, t), seen = new Set(recs.map((x) => String(x.at))), from = addDays(today(), -OFFER_DAYS), to = today(), by = new Map();
    for (const l of t.logs || []) {
      const d = l && l._d; if (!d || d.type !== "added" || d.move || d.id == null || !d.what || !d.date || d.date < from || d.date > to) continue;
      const row = rowOf(t, d.what); if (!row || row.count === 0 || row.count === "0") continue;
      const k = key(d.what), was = by.get(k);
      if (!was || d.date >= was.date) by.set(k, { at: String(d.id), row: row.name, sp: row.species || "", date: d.date, count: d.count });
    }
    // (a row whose newest Added already has a checklist is not offered again for an older one)
    return [...by.values()].filter((x) => !seen.has(x.at) && !recs.some((r) => key(r.row) === key(x.row) && r.date >= x.date));
  }
  const stepsFor = (card, t, r) => { const row = rowOf(t, r.row), sp = spOf(card, (row && row.species) || r.sp); return steps({ sp, group: t.group, name: r.row, count: r.count, date: r.date, quar: quarOf(card, t) }); };
  const allDone = (st, r) => st.every((x) => r.done && r.done[x.id]);

  // ---------- drawing (the tank page's Overview) ----------
  function html(card, t) {
    if (!t || t.broken || t.archived || t.planned || !t.uid) return "";
    let recs = [], offs = [];
    try { recs = recsOf(card, t); offs = offers(card, t); } catch (e) { return ""; }
    const s = card._state, busy = !!s.busy, u = esc(t.uid), parts = [];
    for (const r of recs) {
      if (r.state !== "on") continue;
      const st = stepsFor(card, t, r), k = esc(r.at), n = st.filter((x) => r.done && r.done[x.id]).length;
      if (allDone(st, r)) {
        if (r.doneAt && r.doneAt < addDays(today(), -DONE_DAYS)) continue;
        const open = s.arrOpen === `${t.uid}|${r.at}`;
        parts.push(`<div class="arr arrfin"><button type="button" class="arrdone" data-arrexp="${k}" data-arrt="${u}" aria-expanded="${open}">Arrival Checklist Done ✓ (${esc(short(r.doneAt || today()))})<span class="muted small">${esc(r.row)}</span></button>${open ? stepList(st, r, k, u, busy) : ""}</div>`);
        continue;
      }
      parts.push(`<section class="arr" role="region" aria-label="Arrival Checklist: ${esc(r.row)}"><div class="arrh"><h3 class="arrt">Arrival Checklist</h3><span class="muted small">${esc(r.row)} · Added ${esc(short(r.date))} · ${n} Of ${st.length} Done</span></div>
        ${stepList(st, r, k, u, busy)}<div class="arrbtns"><button type="button" class="link small arrdis" data-arrdis="${k}" data-arrt="${u}">Dismiss</button></div></section>`);
    }
    for (const o of offs) {
      const k = esc(o.at), cnt = o.count != null && +o.count > 0 ? `${num(o.count)} ` : "";
      parts.push(`<section class="arr arroff" role="region" aria-label="New Arrival Checklist: ${esc(o.row)}"><h3 class="arrt">New Arrival Checklist</h3><div class="muted small">A few steps to help the ${esc(cnt)}${esc(o.row)} settle in.</div>
        <div class="arrbtns"><button type="button" class="primary small" data-arrgo="${k}" data-arrt="${u}" ${busy ? "disabled" : ""}>Start Checklist</button><button type="button" class="primary alt small" data-arrdis="${k}" data-arrt="${u}" ${busy ? "disabled" : ""}>Dismiss</button></div></section>`);
    }
    return parts.length ? `<style>${CSS}</style><div class="arrs">${parts.join("")}</div>` : "";
  }
  function stepList(st, r, k, u, busy) {
    return `<div class="arrlist" role="group" aria-label="Steps">${st.map((x) => {
      const on = !!(r.done && r.done[x.id]);
      return `<div class="arrrow"><button type="button" class="arrst" role="checkbox" aria-checked="${on}" data-arrstep="${esc(x.id)}" data-arrk="${k}" data-arrt="${u}" ${busy ? "disabled" : ""}><span class="arrbox" aria-hidden="true"></span><span class="arrl"><b>${esc(x.label)}</b>${x.note ? `<span class="muted small">${esc(x.note)}</span>` : ""}${x.due ? `<span class="arrdue small">${esc(x.due)}</span>` : ""}</span></button>${x.log === "test" ? `<button type="button" class="link small arrtest" data-arrtest="${k}" data-arrt="${u}" aria-label="Log A Test For This Step">Log A Test</button>` : ""}</div>`;
    }).join("")}</div>`;
  }

  // ---------- saving ----------
  const tankOf = (card, uid) => card._model().tanks.find((x) => x.uid === uid && !x.broken);
  // put one record (by its Added entry's id) in the tank's list, or take it out (rec null); the rest stay as they are
  async function put(card, t, at, rec) {
    const r0 = raw(card, t), list = Array.isArray(r0.arrivals) ? r0.arrivals.filter((x) => x && typeof x === "object") : [];
    let next = list.filter((x) => String(x.at) !== String(at));
    if (rec) next.push(rec);
    if (next.length > KEEP) next = next.slice(next.length - KEEP);
    const s = card._state; s.busy = "arr";
    let res; try { res = await card._script("fish_tank_update", { tank: r0.id || t.id, changes: { arrivals: next } }); } catch (e) { res = { ok: false, error: (e && e.message) || String(e) }; }
    s.busy = null;
    return res || { ok: false, error: "No response" };
  }
  const recNow = (card, t, at) => recsOf(card, t).find((x) => String(x.at) === String(at)) || null;
  const undoToast = (card, msg, fn) => (card._spUndoToast ? card._spUndoToast(msg, fn) : card._toast(msg));
  const fail = (card, res) => { card._toast(`⚠️ Not Saved: ${(res && res.error) || "Try again"}`); card._render(); };
  // back to what the record was (an Undo); says so
  async function restore(card, uid, at, prev, said) {
    const t = tankOf(card, uid); if (!t) { card._toast("⚠️ Couldn't Undo: That Tank Is Gone"); return false; }
    const res = await put(card, t, at, prev);
    if (!res.ok) { card._toast(`⚠️ Couldn't Undo: ${res.error}`); card._render(); return false; }
    if (said) card._toast(said);
    card._render(); return true;
  }
  async function start(card, uid, at, quiet) {
    const t = tankOf(card, uid); if (!t || card._state.busy) return false;
    const o = offers(card, t).find((x) => x.at === String(at)), prev = recNow(card, t, at);
    if (!o && !prev) { card._toast("⚠️ Not Started: That Added entry is gone."); return false; }
    const rec = prev ? { ...prev, state: "on" } : { at: o.at, row: o.row, sp: o.sp, date: o.date, ...(o.count != null ? { count: o.count } : {}), state: "on", done: {}, logs: {} };
    const res = await put(card, t, at, rec); if (!res.ok) { fail(card, res); return false; }
    if (!quiet) undoToast(card, `✅ Arrival Checklist Started: ${rec.row}`, () => restore(card, uid, at, prev, "↩️ Undone: Checklist Not Started"));
    card._render(); return rec;
  }
  async function dismiss(card, uid, at) {
    const t = tankOf(card, uid); if (!t || card._state.busy) return;
    const prev = recNow(card, t, at), o = offers(card, t).find((x) => x.at === String(at));
    const base = prev || (o && { at: o.at, row: o.row, sp: o.sp, date: o.date, done: {}, logs: {} });
    if (!base) return;
    const res = await put(card, t, at, { ...base, state: "off" }); if (!res.ok) { fail(card, res); return; }
    undoToast(card, `✅ Checklist Dismissed: ${base.row}`, () => restore(card, uid, at, prev, "↩️ Undone: Checklist Back"));
    card._render();
  }
  async function toggle(card, uid, at, id) {
    const t = tankOf(card, uid), r = t && recNow(card, t, at); if (!r || card._state.busy) return;
    const st = stepsFor(card, t, r), x = st.find((y) => y.id === id); if (!x) return;
    const done = { ...(r.done || {}) }, logs = { ...(r.logs || {}) }, was = !!done[id];
    if (was) {
      delete done[id]; delete logs[id];
      const res = await put(card, t, at, { ...r, done, logs, doneAt: undefined }); if (!res.ok) { fail(card, res); return; }
      undoToast(card, `↩️ Not Done: ${x.label}`, () => restore(card, uid, at, r, `↩️ Undone: ${x.label} Done Again`));
      card._render(); return;
    }
    // a step with a log kind that needs no number (Feed): the entry is logged too, and Undo removes both
    let logId = null;
    if (x.log === "feed") {
      const lr = await card._script("fish_log", { tank: raw(card, t).id || t.id, type: "feed", ...(t.food ? { what: t.food } : {}) });
      if (!lr || !lr.ok) { card._toast(`⚠️ Not Logged: ${(lr && lr.error) || "Try again"}`); card._render(); return; }
      logId = lr.id || null;
    }
    done[id] = today(); if (logId) logs[id] = logId;
    const fin = st.every((y) => done[y.id]);
    const next = { ...r, done, logs, ...(fin ? { doneAt: today() } : { doneAt: undefined }) };
    const t2 = tankOf(card, uid) || t; // (the Feed entry changed the tank's card copy)
    const res = await put(card, t2, at, next);
    if (!res.ok) { if (logId) await card._undoQuiet(LOG, logId); fail(card, res); return; }
    const msg = `✅ Done: ${x.label}${logId ? " · Feed Logged" : ""}${fin ? " · Arrival Checklist Done" : ""}`;
    undoToast(card, msg, async () => {
      if (logId) { const u = await card._undoQuiet(LOG, logId); if (u.error) { card._toast(`⚠️ Couldn't Undo: ${u.error}`); card._render(); return; } }
      await restore(card, uid, at, r, `↩️ Undone: ${x.label}${logId ? " · Feed Entry Removed" : ""}`);
    });
    card._render();
  }

  // ---------- taps (one listener on the card's page) ----------
  function bindOnce(card) {
    if (card._arrBound || !card.shadowRoot) return;
    card._arrBound = true;
    card.shadowRoot.addEventListener("click", (e) => {
      const b = e.target && e.target.closest && e.target.closest("[data-arrgo],[data-arrdis],[data-arrstep],[data-arrtest],[data-arrexp]");
      if (!b || b.disabled) return;
      e.stopPropagation();
      const uid = b.dataset.arrt;
      if (b.dataset.arrgo != null) start(card, uid, b.dataset.arrgo);
      else if (b.dataset.arrdis != null) dismiss(card, uid, b.dataset.arrdis);
      else if (b.dataset.arrstep != null) toggle(card, uid, b.dataset.arrk, b.dataset.arrstep);
      else if (b.dataset.arrtest != null) { const t = tankOf(card, uid); if (t && card.widgetOpen(t.id, "test")) card._toast("📊 Log A Test: Check off the step once it's saved."); }
      else if (b.dataset.arrexp != null) { const k = `${uid}|${b.dataset.arrexp}`; card._state.arrOpen = card._state.arrOpen === k ? null : k; card._render(); }
    });
  }

  // ---------- the add toast's "Arrival Checklist" ----------
  // the Added entries a save just made (fish_log type added, not a Move In), for the toast that follows it
  let pending = [];
  function noted(card, data, res) {
    if (!res || !res.ok || res.id == null || !data || data.type !== "added" || (data.extra && data.extra.move)) return;
    const now = Date.now(); pending = pending.filter((x) => now - x.when < 8000);
    pending.push({ card, id: String(res.id), tank: data.tank, when: now });
  }
  // app.js asks this for each toast: a "✅" toast right after an Added save gets the action (once)
  function toastAction(message) {
    const now = Date.now(), p = pending.filter((x) => now - x.when < 8000); pending = [];
    if (!p.length || !/^✅/.test(String(message || ""))) return null;
    return { text: "Arrival Checklist", action: () => openFrom(p) };
  }
  async function openFrom(p) {
    const card = p[0].card, m = card._model();
    const hits = p.map((x) => { const t = m.tanks.find((y) => !y.broken && (y.id === x.tank || y.name === x.tank || (y.logs || []).some((l) => l._d && String(l._d.id) === x.id))); return t ? { t, at: x.id } : null; }).filter(Boolean);
    const live = hits.filter((h) => offers(card, h.t).some((o) => o.at === h.at) || (recNow(card, h.t, h.at) || {}).state === "on");
    if (!live.length) { card._toast("⚠️ No Checklist: That Added entry is gone."); return; }
    const t = live[0].t, s = card._state;
    Object.assign(s, { modal: null, open: t.uid, editing: null, moving: null, editLog: null, sharing: null, ttab: "overview", ttabKeep: true, appMenu: null });
    const started = [];
    for (const h of live.filter((x) => x.t.uid === t.uid)) { const r0 = recNow(card, t, h.at); if (r0 && r0.state === "on") continue; const r = await start(card, t.uid, h.at, true); if (r) started.push(r); }
    card._render();
    if (started.length) {
      const prevs = started.map((r) => r.at);
      undoToast(card, `✅ Arrival Checklist Started: ${started.length === 1 ? started[0].row : `${started.length} Rows`}`, async () => { for (const at of prevs) await restore(card, t.uid, at, null, ""); card._toast("↩️ Undone: Checklist Not Started"); });
    }
  }

  // ---------- hooks into the Fish Room card (the app only: this file is not in the dashboard bundle) ----------
  function hook() {
    const C = W.customElements && W.customElements.get("fish-room-card");
    if (!C || C.prototype._arrHooked) return;
    C.prototype._arrHooked = true;
    const run = C.prototype._script;
    C.prototype._script = async function (service, data) {
      const res = await run.call(this, service, data);
      try { if (service === "fish_log" && this._app && this._app()) noted(this, data, res); } catch (e) { /* the save itself is done */ }
      return res;
    };
    const APP = ARC.APP;
    if (APP && APP.tankPage && !APP.tankPage._arr) {
      const page = APP.tankPage;
      APP.tankPage = function (card, t, p) {
        let extra = "";
        try { bindOnce(card); extra = html(card, t); } catch (e) { extra = ""; }
        return page(card, t, extra ? { ...p, ordHtml: `${extra}${p.ordHtml || ""}` } : p);
      };
      APP.tankPage._arr = true;
    }
  }
  const CSS = `
.arrs { display: flex; flex-direction: column; gap: 10px; margin: 12px 0; }
.arr { border: 1px solid var(--t-line); border-radius: 14px; padding: 12px 14px; background: var(--a-s1, rgba(124,196,255,.05)); display: flex; flex-direction: column; gap: 6px; }
.arr .arrt { margin: 0; font-size: 1.02em; font-weight: 600; color: var(--a-tx, var(--t-ink)); }
.arr .arrh { display: flex; flex-direction: column; gap: 2px; }
.arr .arrbtns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
.arr .arrbtns > button, .arr .arrtest, .arr .arrdis { min-height: 48px; }
.arr .arrlist { display: flex; flex-direction: column; gap: 4px; }
.arr .arrrow { display: flex; flex-direction: column; }
.arr .arrst { display: flex; align-items: flex-start; gap: 12px; width: 100%; min-height: 56px; box-sizing: border-box; padding: 10px 8px; border: 0; border-radius: 10px; background: transparent; color: var(--a-tx, var(--t-ink)); font: inherit; text-align: left; cursor: pointer; }
.arr .arrst:active { background: rgba(124,196,255,.10); }
.arr .arrbox { flex: none; width: 26px; height: 26px; margin-top: 1px; border-radius: 7px; border: 2px solid var(--t-soft, #7a8b90); box-sizing: border-box; position: relative; }
.arr .arrst[aria-checked="true"] .arrbox { background: var(--t-accent, #0b8f84); border-color: var(--t-accent, #0b8f84); }
.arr .arrst[aria-checked="true"] .arrbox::after { content: ""; position: absolute; left: 7px; top: 2px; width: 6px; height: 12px; border: solid #fff; border-width: 0 3px 3px 0; transform: rotate(45deg); }
.arr .arrst[aria-checked="true"] .arrl b { text-decoration: line-through; opacity: .7; }
.arr .arrl { display: flex; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
.arr .arrl .muted { display: block; }
.arr .arrdue { color: var(--t-accent, #0b8f84); font-weight: 600; }
.arr .arrtest { align-self: flex-start; margin-left: 46px; }
.arr .arrdis { align-self: flex-start; }
.arrfin { padding: 0; }
.arrfin .arrdone { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: 100%; min-height: 48px; padding: 10px 14px; border: 0; background: transparent; color: var(--a-tx, var(--t-ink)); font: inherit; font-weight: 600; text-align: left; cursor: pointer; }
.arrfin .arrdone .muted { font-weight: 400; }
.arrfin .arrlist { padding: 0 8px 8px; }
`;
  ARC.ARRIVAL = { steps, offers, html, start, dismiss, toggle, toastAction, hook, CSS, OFFER_DAYS };
  hook();
})();
