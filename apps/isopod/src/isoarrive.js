// Leaflitter app only: the New Arrival Checklist (window.ARC.ISOARRIVE; not in the dashboard bundle, so the Isopod Grove
// card on Home Assistant never shows it). A colony or culture added in the app (Add Species, the guide's Add This Species,
// Purchase → New Bin) gets `arrival: {on, st: "offer"}` on its bin record; its popup shows a quiet offer card (Start
// Checklist / Dismiss) and the add toast a second action, "Arrival Checklist". Starting it saves the steps, made by the pure
// `steps(entry, kind)` from the colony's guide entry (moisture, temperatures, substrate, diet, protein, ventilation; "About"
// where the guide marks the value uncertain), or generic steps with no numbers when it has no guide entry.
// Record: arrival = {on: "YYYY-MM-DD", st: "offer" | "on" | "done" | "off", steps: [{k, t, n?, day?, log?, done?, logId?, by?}],
// fin?: "YYYY-MM-DD"} (on the bin, so backups and restores carry it; older bins have none and show nothing; fields a newer
// build adds are kept). A Count Update logged for the bin on or after its arrival day checks First Count Update In A Month
// (by: "count"); taking back or deleting the log entry a step was checked by unchecks it again.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  if (ARC.ISOARRIVE) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I_BINS = "todo.isopods", I_LOG = "todo.isopod_log";
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n) => String(n).padStart(2, "0");
  const dayStr = (t = new Date()) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  const isoDate = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) : null);
  const short = (s) => { const d = isoDate(s); return d ? `${MON[d.getMonth()]} ${d.getDate()}` : ""; };
  const plus = (s, n) => { const d = isoDate(s); if (!d) return ""; d.setDate(d.getDate() + n); return dayStr(d); };
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const sentence = (s) => { const t = String(s || "").trim(); if (!t) return ""; const u = t[0].toUpperCase() + t.slice(1); return /[.!?]$/.test(u) ? u : `${u}.`; };

  // ---------- the steps (pure) ----------
  // entry: a guide entry (ARC.ISOGUIDE.byId) or null; kind: "springtail" for a culture
  // pEvery: the colony's own Protein schedule in days (Edit Bin, else the default 14), so the step and the Protein tile
  // say the same thing (Dec 30 2026: the step said once a week while the tile said every 14 days)
  function steps(e, kind, pEvery) {
    const pe = Math.round(+pEvery) > 0 ? Math.round(+pEvery) : 14, pt = pe === 7 ? "Protein Once A Week" : `Protein Every ${pe} Days`;
    const spring = kind === "springtail" || (e && e.kind === "springtail");
    const ab = (k) => (e && Array.isArray(e.unc) && e.unc.includes(k) ? "About " : "");
    const out = [];
    const still = { k: "still", t: "Leave Undisturbed 2 Weeks", n: "Only top up water and food; no digging while it settles.", day: 14 };
    if (!e) {
      if (spring) {
        out.push({ k: "moist", t: "Keep It Damp", n: "Springtails dry out fast; never let the base dry." });
        out.push({ k: "sub", t: "Set Up A Damp Substrate", n: "Charcoal, clay or coco coir, damp but not waterlogged." });
        out.push({ k: "temp", t: "Keep It At Room Temperature", n: "Away from heaters and cold windows." });
        out.push({ k: "food", t: "First Feeding: A Small Pinch", n: "Feed a little, and take out food that molds.", day: 1 });
        out.push(still);
      } else {
        out.push({ k: "moist", t: "Set A Moisture Gradient", n: "Keep one side damp and the other side drier." });
        out.push({ k: "litter", t: "Add Leaf Litter + Wood", n: "Leaf litter is their main food; wood and bark give hides." });
        out.push({ k: "protein", t: pt, n: "Fish flakes or shrimp pellets, a little at a time.", day: Math.min(7, pe), log: "Protein" });
        out.push(still);
        out.push({ k: "count", t: "First Count Update In A Month", day: 30, log: "count" });
      }
      return out;
    }
    const m = e.moist, t = Array.isArray(e.t) && e.t.length === 2 ? e.t : null;
    if (spring) {
      const MW = { dry: "Lightly Damp", medium: "Damp, Not Wet", humid: "Always Damp" };
      if (MW[m]) out.push({ k: "moist", t: `Moisture: ${ab("moist")}${MW[m]}`, n: m === "humid" ? "Never let the culture dry out." : "Add a little water when the surface looks dry." });
    } else {
      const MG = { dry: "Mostly Dry", medium: "Half Damp", humid: "Mostly Damp" };
      const MN = { dry: "Keep one corner damp and the rest dry.", medium: "Keep about half damp and half dry.", humid: "Keep most of it damp, with one drier corner." };
      if (MG[m]) out.push({ k: "moist", t: `Moisture Gradient: ${ab("moist")}${MG[m]}`, n: e.grad ? sentence(e.grad) : MN[m] });
    }
    if (t) out.push({ k: "temp", t: `Keep At ${ab("t")}${t[0]}–${t[1]} °F`, n: "Away from heaters and cold windows." });
    if (spring) {
      out.push({ k: "sub", t: "Set Up The Substrate", ...(e.sub ? { n: sentence(e.sub) } : {}) });
    } else {
      const txt = `${e.sub || ""} ${e.diet || ""}`, leaf = /leaf/i.test(txt), wood = /wood|bark/i.test(txt);
      out.push({ k: "litter", t: leaf && wood ? "Add Leaf Litter + Wood" : leaf ? "Add Leaf Litter" : wood ? "Add Wood And Bark" : "Set Up The Substrate", ...(e.sub ? { n: sentence(e.sub) } : {}) });
    }
    const VN = { High: "Plenty of air holes or a mesh panel.", Medium: "A few air holes.", Low: "Few holes, so it stays humid." };
    if (VN[e.vent]) out.push({ k: "vent", t: `Ventilation: ${ab("vent")}${e.vent}`, n: VN[e.vent] });
    if (spring) out.push({ k: "food", t: "First Feeding: A Small Pinch", ...(e.diet ? { n: sentence(e.diet) } : {}), day: 1 });
    else if (e.pro === "High" || e.pro === "Medium" || /protein|fish|shrimp|insect/i.test(e.diet || "")) {
      out.push({ k: "protein", t: `${pt}${ab("pro") ? " (About)" : ""}`, n: e.pro === "High" ? "It needs plenty of protein." : "A little fish flake or shrimp pellet.", day: Math.min(7, pe), log: "Protein" });
    }
    out.push(still);
    if (!spring) out.push({ k: "count", t: "First Count Update In A Month", day: 30, log: "count" });
    return out.slice(0, 8);
  }

  // ---------- the card side ----------
  const G = () => ARC.ISOGUIDE || null;
  const binOf = (card, name) => (card._items ? card._items(I_BINS) : []).find((x) => x.summary === name) || null;
  // the guide entry for a bin: its link, or for a culture the one springtail entry its name matches
  function entryFor(card, b) {
    const g = G(), d = b._d || parse(b.description);
    if (!g || !g.ready) return null;
    if (d.guide && g.byId(d.guide)) return g.byId(d.guide);
    // (a culture is never linked to the guide: its name has to fit one springtail entry clearly)
    if (d.kind === "springtail" && g.search) { const r = g.search(b.summary, 2), x = r[0] && g.byId(r[0].id); if (x && x.kind === "springtail" && r[0].score >= 95 && (!r[1] || r[1].score <= r[0].score - 5)) return x; }
    return null;
  }
  // write the bin's arrival (fn gets a copy, returns the new one or undefined to remove it); returns the one before
  async function save(card, name, fn) {
    const b = binOf(card, name);
    if (!b) throw new Error("that colony is gone");
    const d = parse(b.description), prev = d.arrival ? JSON.parse(JSON.stringify(d.arrival)) : undefined;
    const next = fn(prev ? JSON.parse(JSON.stringify(prev)) : undefined, d);
    if (next === undefined) delete d.arrival; else d.arrival = next;
    await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(card._stamp(I_BINS, d)) });
    return prev;
  }
  const put = (card, name, val) => save(card, name, () => val);
  const st = (card) => card._state;
  const busy = (card, name) => (st(card).nacBusy || {})[name];
  // a second tap on the same control within half a second (a double tap) does nothing: one toggle, one log entry
  const TAP_MS = 500;
  async function guard(card, name, fn, tap) {
    const s = st(card); s.nacBusy = s.nacBusy || {};
    if (s.nacBusy[name]) return false;
    if (tap) {
      const now = Date.now(), ms = W.__isoTapGuardMs != null ? W.__isoTapGuardMs : TAP_MS, k = `${name}\u0001${tap}`;
      s.nacTap = s.nacTap || {};
      if (now - (s.nacTap[k] || 0) < ms) return false;
      s.nacTap[k] = now;
    }
    s.nacBusy[name] = true;
    try { return await fn(); } catch (err) { card._toast(`⚠️ Not Saved: ${(err && err.message) || err}`); return false; }
    finally { delete s.nacBusy[name]; card._render(); }
  }

  // a new bin: the offer (quiet, on its popup)
  const offer = (card, name) => save(card, name, (a) => a || { on: dayStr(), st: "offer" }).catch(() => {});

  async function start(card, name) {
    return guard(card, name, async () => {
      const b = binOf(card, name);
      if (!b) { card._toast("⚠️ Not Started: That Colony Is Gone"); return false; }
      const d = parse(b.description), g = G();
      if (d.kind !== "springtail" && d.guide && g && !g.ensure(card)) { card._toast("⏳ Loading The Guide: Try Again In A Moment"); return false; }
      const list = steps(entryFor(card, { ...b, _d: d }), d.kind, W.IsopodLogic && W.IsopodLogic.schedEvery ? W.IsopodLogic.schedEvery(d, "protein") : 14);
      const prev = await save(card, name, (a) => ({ ...(a || {}), on: (a && a.on) || dayStr(), st: "on", steps: list }));
      card._toastAct(`✅ Arrival Checklist Started: ${list.length} Steps`, async () => {
        try { await put(card, name, prev); card._toast("↩️ Undone: Arrival Checklist Not Started"); } catch (err) { card._toast(`⚠️ Couldn't Undo: ${(err && err.message) || err}`); }
        card._render();
      });
      return true;
    }, "start");
  }
  async function dismiss(card, name) {
    return guard(card, name, async () => {
      const prev = await save(card, name, (a) => ({ ...(a || { on: dayStr() }), st: "off" }));
      card._toastAct("✅ Arrival Checklist Dismissed", async () => {
        try { await put(card, name, prev); card._toast("↩️ Undone: Arrival Checklist Back"); } catch (err) { card._toast(`⚠️ Couldn't Undo: ${(err && err.message) || err}`); }
        card._render();
      });
      return true;
    }, "dismiss");
  }
  // mark step i done (or not); all done → st "done" with today's date. was: {done?, logId?, by?} (the log entry that
  // checked it, and how; an Undo puts back the step as it was)
  const mark = (a, i, on, was = {}) => {
    const x = a.steps[i];
    delete x.logId; delete x.by;
    if (on) { x.done = was.done || dayStr(); if (was.logId) x.logId = was.logId; if (was.by) x.by = was.by; } else delete x.done;
    const all = a.steps.every((y) => y.done);
    if (all) { a.st = "done"; a.fin = a.fin || dayStr(); } else { if (a.st === "done") a.st = "on"; delete a.fin; }
    return a;
  };
  async function toggle(card, name, i) {
    return guard(card, name, async () => {
      const b = binOf(card, name), a = b && parse(b.description).arrival;
      const x = a && Array.isArray(a.steps) && a.steps[i];
      if (!x) { card._toast("⚠️ Not Saved: That Step Is Gone"); return false; }
      const undoTo = async (msg) => { try { await save(card, name, (c) => (c && c.steps && c.steps[i] ? mark(c, i, !!x.done, x) : c)); if (msg) card._toast(msg); } catch (err) { card._toast(`⚠️ Couldn't Undo: ${(err && err.message) || err}`); } card._render(); };
      if (x.done) {
        await save(card, name, (c) => mark(c, i, false));
        card._toastAct(`↩️ Not Done: ${x.t}`, () => undoTo(`↩️ Undone: ${x.t} Done Again`));
        return true;
      }
      const allAfter = a.steps.every((y, j) => j === i || y.done);
      const tail = allAfter ? " · Arrival Checklist Done" : "";
      if (x.log === "Protein") {
        const lr = await card._script("isopod_log", { species: name, event: "Protein" });
        if (!lr.ok) { card._toast(`⚠️ Not Done: Protein Not Logged (${lr.error || "unknown error"})`); return false; }
        await save(card, name, (c) => mark(c, i, true, { logId: lr.id }));
        // Undo takes back both: the Protein entry (the card's own Undo; taking the entry away unchecks its step, see wire)
        card._toastUndo(`✅ Done: ${x.t} · Protein Logged${tail}`, I_LOG, lr.id, async () => " · Step Unchecked");
        return true;
      }
      await save(card, name, (c) => mark(c, i, true));
      card._toastAct(`✅ Done: ${x.t}${tail}`, () => undoTo(`↩️ Undone: ${x.t}`));
      return true;
    }, `step${i}`);
  }
  // the colony's Count Update form, on its popup
  function countForm(card, name) {
    const s = st(card);
    Object.assign(s, { open: name, modal: null, ev: "Count Update", editing: null, editLog: null });
    card._render();
    const q = card.shadowRoot && card.shadowRoot.getElementById("qty");
    if (q) { try { q.scrollIntoView({ block: "center" }); q.focus(); } catch (e) { /* nothing */ } }
    card._toast("📝 Count Update: Type The New Count, Then Log");
  }
  // the add toast's "Arrival Checklist": the colony's popup, checklist started
  async function fromToast(card, name) {
    const s = st(card);
    Object.assign(s, { open: name, modal: null, editing: null, editLog: null });
    card._render();
    const b = binOf(card, name), a = b && parse(b.description).arrival;
    if (a && (a.st === "on" || a.st === "done")) return true;
    return start(card, name);
  }

  // ---------- the popup block ----------
  const CSS = `<style>.nac{border:1px solid #4b5f40;border-radius:14px;padding:10px 12px;margin:10px 0;background:rgba(46,59,41,.45)}.nac .nach{font-weight:700;font-size:1.05em;margin:0 0 4px}.nac .nacbtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.nac button.nacb{min-height:48px;min-width:48px;height:auto;margin:0;padding:6px 16px;border-radius:12px}.nac button.nacb:not(.primary){background:transparent;border:1px solid var(--w-gold,#c9a45c);color:var(--w-gold,#c9a45c);font-weight:600}.nac .nacrow{display:flex;align-items:flex-start;gap:10px;width:100%;min-height:48px;height:auto;margin:4px 0;padding:8px 10px;border-radius:12px;border:1px solid #4b5f40;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}.nac .nacrow[aria-checked=true]{border-color:var(--w-gold,#c9a45c)}.nac .nacrow[aria-checked=true] .nact{text-decoration:line-through;opacity:.75}.nac .nacbox{flex:0 0 26px;height:26px;border:2px solid var(--w-gold,#c9a45c);border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font-weight:700}.nac .nacx{display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere}.nac .nact{font-weight:600}.nac .nacnw{white-space:nowrap}.nac .nacn,.nac .nacd{font-size:.88em;opacity:.8}.nac .naclink{min-height:48px;height:auto;margin:0 0 4px 36px;padding:4px 10px}.nac button.nacdone{width:100%;min-height:48px;height:auto;margin:0;text-align:left;background:transparent;border:0;color:inherit;font:inherit;font-weight:600;cursor:pointer}</style>`;
  // a section of the colony popup, so a level-4 heading like the popup's other sections (card._sect)
  const H = (t) => `<div class="nach" id="nach" role="heading" aria-level="4">${t}</div>`;
  const DIS = `aria-label="Dismiss New Arrival Checklist"`;
  function html(card, b) {
    const d = b._d || parse(b.description), a = d.arrival, name = b.summary;
    // an archived colony shows none (Unarchive brings it back as it was)
    if (!a || typeof a !== "object" || a.st === "off" || d.archived) return "";
    const dis = busy(card, name) ? "disabled" : "";
    if (a.st === "offer" || !Array.isArray(a.steps) || !a.steps.length) {
      return `${CSS}<div class="nac" id="nac" role="group" aria-labelledby="nach">${H("New Arrival Checklist")}
        <div class="muted small">A few first-month steps to help ${esc(name)} settle in${d.kind !== "springtail" && d.guide ? ", from its guide care" : ""}.</div>
        <div class="nacbtns"><button class="nacb primary" data-nac="start" ${dis}>Start Checklist</button><button class="nacb" data-nac="dismiss" ${DIS} ${dis}>Dismiss</button></div></div>`;
    }
    const open = (st(card).nacOpen || {})[name];
    const fin = `Arrival Checklist Done ✓${a.fin ? ` (${esc(short(a.fin))})` : ""}`;
    if (a.st === "done" && !open) return `${CSS}<div class="nac nacfin" id="nac"><button class="nacdone" data-nac="toggle" aria-expanded="false">${fin}</button></div>`;
    const n = a.steps.filter((x) => x.done).length;
    const rows = a.steps.map((x, i) => {
      const t = String(x.t || ""), when = short(plus(a.on, x.day));
      const due = x.day ? `Day ${x.day}${when ? ` · ${when}` : ""}` : "";
      const dn = x.done ? `Done${short(x.done) ? ` ${short(x.done)}` : ""}` : "";
      const row = `<button class="nacrow" role="checkbox" aria-checked="${x.done ? "true" : "false"}" data-nacstep="${i}" ${dis}><span class="nacbox" aria-hidden="true">${x.done ? "✓" : ""}</span><span class="nacx"><span class="nact">${esc(t).replace(/\d+(–\d+)? °F/g, (m) => `<span class="nacnw">${m}</span>`)}</span>${x.n ? `<span class="nacn">${esc(x.n)}</span>` : ""}${dn ? `<span class="nacd nacdn">${esc(dn)}</span>` : ""}${due ? `<span class="nacd">${esc(due)}</span>` : ""}</span></button>`;
      return row + (x.log === "count" && !x.done ? `<button class="link small naclink" data-nac="count">📝 Log A Count Update</button>` : "");
    }).join("");
    const head = a.st === "done" ? `<button class="nacdone" data-nac="toggle" aria-expanded="true">${fin}</button>` : `${H("New Arrival Checklist")}<div class="muted small">${n} Of ${a.steps.length} Done · Arrived ${esc(short(a.on))}</div>`;
    return `${CSS}<div class="nac" id="nac" role="group" aria-label="New Arrival Checklist">${head}${rows}${a.st === "done" ? "" : `<div class="nacbtns"><button class="nacb link small" data-nac="dismiss" ${DIS} ${dis}>Dismiss</button></div>`}</div>`;
  }
  // a damaged record (a newer build's, a bad restore) never breaks the popup
  const safeHtml = (card, b) => { try { return html(card, b); } catch (e) { return `${CSS}<div class="nac" id="nac" role="group" aria-label="New Arrival Checklist"><div class="bad">⚠️ Can't Show This One</div><div class="muted small">The arrival checklist on this colony couldn't be read.</div></div>`; } };
  function bind(card, b) {
    const r = card.shadowRoot, el = r && r.getElementById("nac");
    if (!el || !b) return;
    const name = b.summary;
    el.querySelectorAll("[data-nac]").forEach((x) => x.addEventListener("click", () => {
      const k = x.dataset.nac;
      if (k === "start") start(card, name);
      else if (k === "dismiss") dismiss(card, name);
      else if (k === "count") countForm(card, name);
      else if (k === "toggle") { const s = st(card); s.nacOpen = { ...(s.nacOpen || {}), [name]: !(s.nacOpen || {})[name] }; card._render(); }
    }));
    // focus stays on the step after the redraw (it is disabled while it saves, so the card is asked to put it back)
    el.querySelectorAll("[data-nacstep]").forEach((x) => x.addEventListener("click", () => {
      const sel = `[data-nacstep="${x.dataset.nacstep}"]`;
      card._wantFocus = { sel, at: Date.now() };
      toggle(card, name, +x.dataset.nacstep).then((ok) => { if (!ok && card._wantFocus && card._wantFocus.sel === sel) card._wantFocus = null; });
    }));
  }

  // ---------- wiring (isoapp.js calls it once on the app's card) ----------
  function wire(c) {
    if (!c || c.__nacWired) return;
    c.__nacWired = true;
    const g = G();
    if (g && !g.__nac) {
      g.__nac = true;
      const bh = g.binHtml, bd = g.bind;
      g.binHtml = function (card, b) { let x = ""; x = safeHtml(card, b); return x + bh.call(this, card, b); };
      g.bind = function (card, b) { const out = bd.call(this, card, b); try { bind(card, b); } catch (e) { /* nothing */ } return out; };
    }
    // the add paths: which bin they added (isopod_add's species, or the culture's name)
    const sc = c._script;
    c._script = async function (service, data) {
      const res = await sc.call(this, service, data);
      if (service === "isopod_add" && this.__nacWant && res && res.ok && data && data.species) this.__nacNew = data.species;
      return res;
    };
    const track = (m, pre) => {
      const o = c[m]; if (typeof o !== "function") return;
      c[m] = async function (...a) {
        if (pre) this.__nacNew = pre(...a);
        if (this.__nacWant) return o.apply(this, a);
        this.__nacWant = true;
        let ok;
        try { ok = await o.apply(this, a); } finally { this.__nacWant = false; }
        const nm = this.__nacNew; this.__nacNew = null;
        if (ok && nm && binOf(this, nm)) { await offer(this, nm); this._render(); }
        return ok;
      };
    };
    track("_add"); track("_buyNewBin"); track("_addCulture", (species) => species);
    // the add toast gets a second action
    const de = c.dispatchEvent;
    c.dispatchEvent = function (ev) {
      const nm = this.__nacNew, m = ev && ev.type === "hass-notification" && ev.detail ? String(ev.detail.message || "") : "";
      if (nm && m && /^(✅|⚠️ Added)/.test(m) && !ev.detail.action2) ev.detail.action2 = { text: "Arrival Checklist", action: () => fromToast(this, nm) };
      return de.call(this, ev);
    };
    // a Count Update logged for a colony (on or after its arrival day) checks First Count Update In A Month; the log's
    // own toast says so, and its Undo takes back both
    const lv = c._logVia, tu = c._toastUndo, ri = c._removeItem;
    c._logVia = async function (service, data, ...rest) {
      const nm = data && data.species;
      if (service !== "isopod_log" || !data || data.event !== "Count Update" || !nm || countStep(this, nm, data.date) < 0) return lv.call(this, service, data, ...rest);
      this.__nacCount = nm;
      try { return await lv.call(this, service, data, ...rest); } finally { this.__nacCount = null; }
    };
    c._toastUndo = function (message, eid, id, more) {
      const nm = this.__nacCount;
      if (!nm || eid !== I_LOG || !id || Array.isArray(id)) return tu.call(this, message, eid, id, more);
      this.__nacCount = null;
      return (async () => {
        let tail = "", t = "";
        try {
          await save(this, nm, (a, d) => {
            const i = countStep(this, nm, null, a, d);
            if (i < 0) return a;
            t = a.steps[i].t;
            mark(a, i, true, { logId: id, by: "count" });
            tail = ` · Checklist: ${t} Done${a.st === "done" ? " · Arrival Checklist Done" : ""}`;
            return a;
          });
        } catch (err) { tail = " · ⚠️ Checklist Not Updated"; t = ""; }
        const back = t ? async () => `${(more && (await more())) || ""} · Checklist: ${t} Not Done` : more;
        tu.call(this, `${message}${tail}`, eid, id, back);
        this._render();
      })();
    };
    // a log entry taken back (Undo) or deleted: a step it checked is not done any more
    c._removeItem = async function (eid, it) {
      const res = await ri.call(this, eid, it);
      const d = eid === I_LOG && it ? parse(it.description) : {};
      if (d.id && d.species) {
        try {
          let t = "";
          const b = binOf(this, d.species), a = b && parse(b.description).arrival;
          if (a && Array.isArray(a.steps) && a.steps.some((x) => x && x.done && x.logId === d.id)) {
            await save(this, d.species, (c2) => { c2.steps.forEach((x, i) => { if (x && x.done && x.logId === d.id) { t = x.t; mark(c2, i, false); } }); return c2; });
            if (res && typeof res === "object") res.note = `${res.note || ""} · Checklist: ${t} Not Done`;
          }
        } catch (err) { if (res && typeof res === "object") res.note = `${res.note || ""} · ⚠️ Checklist Not Updated`; }
      }
      return res;
    };
  }
  // the First Count Update step a Count Update (dated `on`, blank = today) checks: its index, or -1 (none, already done, or
  // the count is from before the colony arrived)
  function countStep(card, name, on, a, d) {
    if (!a) { const b = binOf(card, name); d = b ? parse(b.description) : {}; a = d.arrival; }
    if (!a || typeof a !== "object" || (a.st !== "on" && a.st !== "done") || !Array.isArray(a.steps) || (d && d.archived)) return -1;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(on || "")) ? on : dayStr();
    if (a.on && day < a.on) return -1;
    return a.steps.findIndex((x) => x && x.log === "count" && !x.done);
  }

  ARC.ISOARRIVE = { steps, entryFor, html: safeHtml, bind, countStep, wire, start, dismiss, toggle, countForm, fromToast, offer };
})();
