// Reptile Room + Fish Room cards for Home Assistant.
// Data lives in local_todo lists; each item's description is a JSON record.
(() => {
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
const DAY = 86400000;
// dates are YYYY-MM-DD in Phoenix time (no DST, UTC-7)
const todayStr = () => new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10);
const dnum = (s) => Date.parse(s + "T00:00:00Z");
const dstr = (n) => new Date(n).toISOString().slice(0, 10);
const addDays = (s, n) => dstr(dnum(s) + n * DAY);
const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
const nextFri = (s) => { const d = new Date(dnum(s)); const add = (5 - d.getUTCDay() + 7) % 7; return addDays(s, add); };
const pretty = (s) => { if (!s) return "—"; const d = new Date(dnum(s)); return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); };
const ago = (s) => { if (!s) return ""; const n = daysBetween(s, todayStr()); return n === 0 ? "today" : n === 1 ? "yesterday" : n < 0 ? `in ${-n}d` : `${n}d ago`; };
const g2oz = (g) => (g / 28.3495).toFixed(g < 100 ? 2 : 1);
const fmtG = (g) => g == null || g === "" ? "" : `${+(+g).toFixed(1)} g (${g2oz(+g)} oz)`;

class BaseRoomCard extends HTMLElement {
  setConfig(config) { this._config = config || {}; }
  getCardSize() { return 10; }
  getGridOptions() { return { columns: "full" }; }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) { this._state = {}; this._data = {}; this.attachShadow({ mode: "open" }); this._subscribe(); this._render(); }
    else if (this._wantsLive && !this.shadowRoot.activeElement && Date.now() - (this._lastLive || 0) > 30000) { this._lastLive = Date.now(); this._render(); }
  }
  connectedCallback() { if (this._hass && !this._subs) this._subscribe(); }
  disconnectedCallback() { (this._subs || []).forEach((p) => p.then((u) => u && u()).catch(() => {})); this._subs = null; }
  _subscribe() {
    if (!this._hass || this._subs) return;
    const c = this._hass.connection;
    this._subs = this.LISTS.map((eid) => c.subscribeMessage((m) => { this._data[eid] = m.items || []; this._render(); }, { type: "todo/item/subscribe", entity_id: eid }));
  }
  _items(eid) { return this._data[eid] || []; }
  // ---- page settings (whitelisted, changed via script.page_settings_update) ----
  _settingsDoc() { const it = this._items(this.SETTINGS_LIST).find((x) => x.summary === "Page Settings"); return it ? parse(it.description) : {}; }
  _st() { const c = this._settingsDoc().current; return c && typeof c === "object" ? c : {}; }
  _lbl(key, def) { const l = this._st().labels; return (l && typeof l[key] === "string" && l[key]) || def; }
  _show(field) { const t = this._st().tile; return !Array.isArray(t) || t.includes(field); }
  _sections(defs) {
    // defs: [[key, html]] in default order; apply order + hide
    const st = this._st(), hide = Array.isArray(st.hide) ? st.hide : [], order = Array.isArray(st.order) ? st.order : [];
    const keys = defs.map((d) => d[0]); const map = Object.fromEntries(defs);
    const seq = order.filter((k) => keys.includes(k)).concat(keys.filter((k) => !order.includes(k)));
    const hidden = seq.filter((k) => hide.includes(k));
    return seq.filter((k) => !hide.includes(k)).map((k) => map[k]).join("") + (hidden.length ? `<div class="muted small" style="margin-top:10px">Hidden: ${hidden.join(", ")} (ask the box to show them)</div>` : "");
  }
  _styleExtra() {
    const st = this._st(), a = (this.ACCENTS || {})[st.accent];
    let css = "";
    if (a) css += `:host { --t-accent: ${a}; } button.primary { background: ${a}; } .sect { color: ${a}; } .qb:active, .segb.on { background: ${a}; border-color: ${a}; } .logedit { border-color: ${a}; }`;
    if (st.density === "compact") css += `.grid { grid-template-columns: repeat(auto-fill, minmax(135px, 1fr)); gap: 7px; } .tile { padding: 7px 9px; } .tname { font-size: .95em; } .tstat { font-size: .85em; margin-top: 2px; } .tsub { font-size: .74em; } .badge { font-size: .7em; } .sect2 { margin: 12px 0 6px; } ha-card { padding: 14px; }`;
    return css;
  }
  _undoHtml() { const d = this._settingsDoc(); return d.prev && JSON.stringify(d.prev) !== JSON.stringify(d.current || {}) ? `<div style="text-align:right;margin-top:10px"><button class="link small" id="layoutundo">↩️ Undo last layout change</button></div>` : ""; }
  async _layoutUndo() {
    const r = await this._script("page_settings_update", { page: this.PAGE, undo: true });
    this._toast(r.ok ? `✅ ${r.summary}` : `⚠️ Couldn't undo: ${r.error}`);
  }
  _toast(message) { this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 4500 }, bubbles: true, composed: true })); }
  async _script(service, data) {
    try {
      const res = await this._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
      return (res && res.response) || { ok: false, error: "No response" };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  }
  _toastUndo(message, eid, id) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 10000, action: { text: "Undo", action: () => this._undo(eid, id) } }, bubbles: true, composed: true }));
  }
  async _undo(eid, id) {
    for (let i = 0; i < 6; i++) {
      const it = (this._data[eid] || []).find((x) => parse(x.description).id === id);
      if (it) {
        try { await this._hass.callService("todo", "remove_item", { entity_id: eid, item: it.uid }); this._toast(`↩️ Undone: ${it.summary}`); }
        catch (e) { this._toast(`⚠️ Couldn't undo: ${e.message || e}`); }
        return;
      }
      await new Promise((res) => setTimeout(res, 700));
    }
    this._toast("⚠️ Couldn't find that entry to undo. Delete it from Recent instead.");
  }
  async _logVia(service, data, busyKey, eid) {
    if (busyKey) { this._state.busy = busyKey; this._render(); }
    const r = await this._script(service, data);
    if (busyKey) { this._state.busy = null; }
    if (r.ok && r.id && eid) this._toastUndo(`✅ Logged: ${r.summary}`, eid, r.id);
    else if (r.ok) this._toast(`✅ ${r.summary}`);
    else this._toast(`⚠️ Not saved: ${r.error || "unknown error"}`);
    this._render();
    return r.ok;
  }
  // only the fields that changed; "" clears to empty, numbers stay numbers
  _diff(old, fields) {
    const ch = {};
    for (const [k, v] of Object.entries(fields)) {
      const o = old[k];
      if (Array.isArray(v) ? JSON.stringify(v) !== JSON.stringify(o) : String(v ?? "") !== String(o ?? "")) ch[k] = v;
    }
    return ch;
  }
  async _removeLog(eid, uid, label) {
    try { await this._hass.callService("todo", "remove_item", { entity_id: eid, item: uid }); this._toast(`🗑️ Deleted: ${label}`); }
    catch (e) { this._toast(`⚠️ Couldn't delete: ${e.message || e}`); }
    this._state.confirmDel = null; this._render();
  }
  async _ask(service) {
    const r = this.shadowRoot;
    const text = r.getElementById("asktext").value.trim();
    if (!text || this._state.asking) return;
    Object.assign(this._state, { asking: true, answer: null, askText: text }); this._render();
    const out = await this._script(service, { text });
    if (out.reply !== undefined) {
      this._state.answer = { q: text, reply: out.reply || "No answer came back.", done: out.done || [], failed: out.failed || [] };
      this._state.askText = "";
      if ((out.done || []).length) this._toast(`✅ Logged ${out.done.length} thing${out.done.length === 1 ? "" : "s"}`);
    } else {
      this._state.answer = { q: text, reply: `⚠️ Couldn't reach Gemini: ${out.error}. Nothing was logged.`, done: [], failed: [] };
    }
    this._state.asking = false;
    const box = this.shadowRoot.getElementById("asktext"); if (box) box.value = this._state.askText || "";
    this._render();
  }
  _askHtml(ph) {
    const s = this._state;
    return `<div class="ask"><textarea id="asktext" rows="1" placeholder="${esc(ph)}" ${s.asking ? "disabled" : ""}></textarea>
      <button class="primary" id="askbtn" ${s.asking ? "disabled" : ""}>${s.asking ? "⏳" : esc(this._lbl("send", "Send"))}</button></div>
      ${s.asking ? `<div class="answer muted">⏳ Working on: “${esc(s.askText)}”…</div>` : ""}
      ${s.answer ? `<div class="answer"><div class="ahead"><span class="muted">You: ${esc(s.answer.q)}</span><button class="x" id="ansclose">✕</button></div>
        ${s.answer.done.length ? `<div class="good">${s.answer.done.map((d) => `✅ ${esc(d)}`).join("<br>")}</div>` : ""}
        ${s.answer.failed.length ? `<div class="bad">${s.answer.failed.map((d) => `⚠️ Not logged: ${esc(d)}`).join("<br>")}</div>` : ""}
        <div>${esc(s.answer.reply)}</div></div>` : ""}`;
  }
  _logList(eid, logs, strip) {
    if (!logs.length) return `<div class="muted">Nothing logged yet.</div>`;
    return logs.map((l) => {
      const d = l._d; const conf = this._state.confirmDel === l.uid;
      if (this._state.editLog === l.uid) return this._editLogHtml(l);
      let text = l.summary; (strip || []).forEach((x) => { text = text.replace(x, ""); });
      return `<div class="logline"><div><div>${esc(text)}</div>${d.note ? `<div class="muted small">${esc(d.note)}</div>` : ""}</div>
        ${this._lineBtns(eid, l, conf)}</div>`;
    }).join("");
  }
  _lineBtns(eid, l, conf) {
    return `<span class="lbtns"><button class="del" data-editlog="${esc(l.uid)}" data-eid="${eid}" aria-label="Edit">✏️</button><button class="del ${conf ? "on" : ""}" data-del="${esc(l.uid)}" data-eid="${eid}" data-label="${esc(l.summary)}">${conf ? "Delete?" : "✕"}</button></span>`;
  }
  // ---- edit a log entry in place: fields come from the subclass ----
  _editLogHtml(l) {
    const d = l._d;
    const f = this._editFields(d);
    const val = (k) => (k === "price" && d[k] != null && d[k] !== "" ? (+d[k]).toFixed(2).replace(/\.00$/, "") : d[k] ?? "");
    return `<div class="logedit"><div class="muted small">Editing: ${esc(l.summary)}</div>
      ${f.map(([k, label, kind]) => kind === "select" ? `<label>${label}<select id="le_${k}">${(this._editOptions(k) || []).map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(d[k] ?? "") ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`
        : `<label>${label}<input id="le_${k}" ${kind === "num" ? 'inputmode="decimal"' : ""} ${k === "date" ? 'type="date"' : ""} value="${esc(val(k))}"></label>`).join("")}
      <div class="row2" style="margin-top:10px"><button class="primary alt" id="lecancel">Cancel</button><button class="primary" id="lesave">Save</button></div></div>`;
  }
  _editOptions() { return []; }
  async _saveLogEdit() {
    const r = this.shadowRoot, s = this._state, eid = s.editLogEid;
    const it = this._items(eid).find((x) => x.uid === s.editLog);
    if (!it) { this._toast("⚠️ That entry is gone (deleted elsewhere?)"); s.editLog = null; this._render(); return; }
    const old = parse(it.description), d = { ...old };
    for (const [k, label, kind] of this._editFields(old)) {
      const el = r.getElementById(`le_${k}`); if (!el) continue;
      const v = el.value.trim();
      if (k === "date") {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { this._toast("Pick a date"); return; }
        if (v !== old.date) {
          // keep the time-of-day part of the sort key, move the day
          const off = old.sortKey != null && old.date ? old.sortKey - (dnum(old.date) + 7 * 3600000) : (old.ts || 0) % DAY;
          d.date = v; d.sortKey = dnum(v) + 7 * 3600000 + off;
        }
        continue;
      }
      if (v === "") { delete d[k]; continue; }
      if (kind === "num") { const n = v.replace("$", ""); if (!/^\d+(\.\d+)?$/.test(n)) { this._toast(`${label} must be a number`); return; } d[k] = +n; }
      else d[k] = v;
    }
    if (JSON.stringify(d) === JSON.stringify(old)) { s.editLog = null; this._render(); return; }
    const summary = this._summaryFor(d, it.summary);
    try {
      await this._hass.callService("todo", "update_item", { entity_id: eid, item: it.uid, rename: summary, description: JSON.stringify(d) });
      this._toast(`✅ Saved: ${summary}`); s.editLog = null;
    } catch (e) { this._toast(`⚠️ Not saved: ${e.message || e}`); }
    this._render();
  }
  // keep typed values + scroll across re-renders
  _snapshot() {
    const keep = {}; const r = this.shadowRoot;
    r.querySelectorAll("input, textarea, select").forEach((el) => { if (el.id) keep[el.id] = el.value; });
    const ov = r.getElementById("ov");
    return { keep, scroll: ov ? ov.scrollTop : null };
  }
  _restore(snap) {
    const r = this.shadowRoot;
    Object.entries(snap.keep).forEach(([id, v]) => { if (this._skipLe && id.startsWith("le_")) return; const el = r.getElementById(id); if (el && (el.tagName !== "SELECT" || id.startsWith("ed_") || id.startsWith("le_"))) el.value = v; });
    this._skipLe = false;
    const ov = r.getElementById("ov"); if (ov && snap.scroll != null) ov.scrollTop = snap.scroll;
    if (this._state.asking && this._state.askText) { const t = r.getElementById("asktext"); if (t) t.value = this._state.askText; }
  }
  _bindCommon(askService) {
    const r = this.shadowRoot;
    r.getElementById("askbtn")?.addEventListener("click", () => this._ask(askService));
    r.getElementById("asktext")?.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this._ask(askService); } });
    r.getElementById("ansclose")?.addEventListener("click", () => { this._state.answer = null; this._render(); });
    const close = () => { Object.assign(this._state, { open: null, modal: null, confirmDel: null, editing: null, confirmArch: null, editLog: null }); this._render(); };
    r.getElementById("close")?.addEventListener("click", close);
    const ov = r.getElementById("ov"); if (ov) ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    r.querySelectorAll("[data-del]").forEach((el) => el.addEventListener("click", () => {
      if (this._state.confirmDel === el.dataset.del) this._removeLog(el.dataset.eid, el.dataset.del, el.dataset.label);
      else { this._state.confirmDel = el.dataset.del; this._render(); }
    }));
    r.querySelectorAll("[data-editlog]").forEach((el) => el.addEventListener("click", () => { Object.assign(this._state, { editLog: el.dataset.editlog, editLogEid: el.dataset.eid, confirmDel: null }); this._skipLe = true; this._render(); }));
    r.getElementById("lecancel")?.addEventListener("click", () => { this._state.editLog = null; this._render(); });
    r.getElementById("lesave")?.addEventListener("click", () => this._saveLogEdit());
    r.getElementById("layoutundo")?.addEventListener("click", () => this._layoutUndo());
    r.querySelectorAll("[data-nav]").forEach((el) => el.addEventListener("click", () => {
      history.pushState(null, "", el.dataset.nav); window.dispatchEvent(new CustomEvent("location-changed"));
    }));
  }
}

// ======================= REPTILES =======================
const R_ANIMALS = "todo.reptiles", R_LOG = "todo.reptile_log", R_FREEZER = "todo.reptile_freezer";
const R_LABEL = { feed: "Fed", refuse: "Refused", blue: "In Blue", shed: "Shed", weight: "Weighed", waste: "Waste", handle: "Handled", clean: "Cleaned", vet: "Vet", note: "Note", reading: "Temp / RH", freezer: "Freezer", expense: "Expense" };
const R_FORM = ["note", "feed", "refuse", "blue", "shed", "weight", "waste", "handle", "clean", "vet"];
const R_CATS = ["Supplies", "Food", "Enclosure", "Heat / Light", "Vet", "Animal", "Other"];
const R_MONEY = (n) => `$${(+n || 0).toFixed(2).replace(/\.00$/, "")}`;

class ReptileRoomCard extends BaseRoomCard {
  constructor() { super(); this.LISTS = [R_ANIMALS, R_LOG, R_FREEZER, "todo.reptile_briefing"]; this.SETTINGS_LIST = "todo.reptile_briefing"; this.PAGE = "reptile"; this.ACCENTS = { amber: "#e39b3f", jade: "#4fb38a", crimson: "#d0574b", violet: "#9b7be0", slate: "#8aa0b4" }; this._wantsLive = true; this.THEME = R_THEME; }

  _model() {
    const logs = this._items(R_LOG).map((l) => ({ ...l, _d: parse(l.description) })).sort((a, b) => (a._d.sortKey || 0) - (b._d.sortKey || 0));
    const freezer = this._items(R_FREEZER).map((f) => ({ ...parse(f.description), uid: f.uid }));
    const today = todayStr();
    const animals = this._items(R_ANIMALS).map((it) => {
      const a = parse(it.description); a.name = it.summary; a.uid = it.uid;
      const mine = logs.filter((l) => l._d.animalId === a.id);
      const last = (t) => { for (let i = mine.length - 1; i >= 0; i--) if (t.includes(mine[i]._d.type)) return mine[i]; return null; };
      const lastOffer = last(["feed", "refuse"]), lastFeed = last(["feed"]), lastBlue = last(["blue"]), lastShed = last(["shed"]);
      const weights = mine.filter((l) => l._d.type === "weight" && l._d.grams).map((l) => ({ date: l._d.date, g: +l._d.grams }));
      let due = null, status = "none", statusText = "";
      if (a.noFeedTracking) { status = "none"; statusText = "No feed tracking"; }
      else if (lastBlue && (!lastOffer || lastBlue._d.sortKey > lastOffer._d.sortKey) && !(lastShed && lastShed._d.sortKey > lastBlue._d.sortKey)) { status = "blue"; statusText = "In blue, feeding paused"; }
      else {
        if (lastBlue && lastShed && lastShed._d.sortKey > lastBlue._d.sortKey && (!lastOffer || lastBlue._d.sortKey > lastOffer._d.sortKey)) due = nextFri(addDays(lastShed._d.date, 1));
        else if (lastOffer) due = lastOffer._d.type === "feed" ? nextFri(addDays(lastOffer._d.date, (a.feedDays || 7) - 3)) : nextFri(addDays(lastOffer._d.date, 4));
        if (!due) { status = "none"; statusText = "No feeds logged"; }
        else if (due > today) { status = "ok"; statusText = `Next feed ${pretty(due)}`; }
        else if (due === today) { status = "due"; statusText = "Feed due today"; }
        else { status = "late"; statusText = `Feed overdue since ${pretty(due)}`; }
      }
      // alerts
      const alerts = [];
      let streak = 0; for (let i = mine.length - 1; i >= 0; i--) { const t = mine[i]._d.type; if (t === "refuse") streak++; else if (t === "feed") break; }
      if (streak >= 3) alerts.push(`${streak} refusals in a row`);
      if (weights.length >= 2 && weights[weights.length - 1].g < weights[weights.length - 2].g) alerts.push(`Weight down ${+(weights[weights.length - 2].g - weights[weights.length - 1].g).toFixed(1)} g`);
      let noHandle = null;
      if (lastFeed && lastFeed._d.ts) { const until = lastFeed._d.ts + 48 * 3600000; if (until > Date.now()) noHandle = until; }
      // prey size vs body weight
      const pg = mine.filter((l) => l._d.type === "feed" && l._d.preyG).map((l) => +l._d.preyG).slice(-3);
      const m = /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*g/.exec(a.prey || "");
      const preyG = pg.length ? pg.reduce((s, x) => s + x, 0) / pg.length : m ? (+m[1] + +m[2]) / 2 : null;
      let preyChk = null;
      if (preyG && weights.length && Array.isArray(a.preyPct)) {
        const w = weights[weights.length - 1].g, pct = (preyG / w) * 100;
        preyChk = { preyG, w, pct, lo: a.preyPct[0], hi: a.preyPct[1], stepUp: pct < a.preyPct[0], big: pct > a.preyPct[1] + 3 };
        if (preyChk.stepUp) alerts.push(`Prey is ${pct.toFixed(1)}% of body weight: time to step up`);
      }
      // food cost: freezer unit cost × feeds per month
      const fi = freezer.find((f) => f.id === a.freezerItem);
      const costMo = fi && fi.unitCost && a.feedDays && !a.noFeedTracking && !a.archived ? (+fi.unitCost * 30.4) / +a.feedDays : null;
      return { ...a, logs: mine, lastFeed, lastShed, lastOffer, weights, due, status, statusText, alerts, streak, noHandle, preyChk, costMo, costItem: fi };
    });
    // freezer counts
    const fz = freezer.filter((f) => !f.unused).map((f) => {
      const flogs = logs.filter((l) => l._d.type === "freezer" && l._d.item === f.id);
      const counts = flogs.filter((l) => l._d.kind === "count");
      const base = counts.length ? counts[counts.length - 1] : null;
      const baseKey = base ? base._d.sortKey : -Infinity;
      const buys = flogs.filter((l) => l._d.kind === "buy" && l._d.sortKey > baseKey);
      const used = logs.filter((l) => ["feed", "refuse"].includes(l._d.type) && l._d.freezerItem === f.id && !l._d.fromShop && !l._d.live && l._d.sortKey > baseKey).length;
      const count = (base ? +base._d.qty : 0) + buys.reduce((s, l) => s + (+l._d.qty || 0), 0) - used;
      // demand moves to the next size for snakes due to step up
      const nextOf = (id) => (freezer.find((x) => x.id === id) || {}).nextItem || "";
      const tracked = animals.filter((a) => !a.archived && !a.noFeedTracking && a.freezerItem);
      const eaters = tracked.filter((a) => a.freezerItem === f.id && !(a.preyChk && a.preyChk.stepUp && nextOf(a.freezerItem)));
      const coming = tracked.filter((a) => a.preyChk && a.preyChk.stepUp && nextOf(a.freezerItem) === f.id);
      const leaving = tracked.filter((a) => a.freezerItem === f.id && a.preyChk && a.preyChk.stepUp && nextOf(a.freezerItem));
      const perWeek = eaters.concat(coming).reduce((s, a) => s + 7 / (a.feedDays || 7), 0);
      const weeks = perWeek ? count / perWeek : null;
      // oldest purchase still in stock (newest buys cover the count first)
      const allBuys = flogs.filter((l) => l._d.kind === "buy").slice().reverse();
      let need = count, oldest = null; for (const b of allBuys) { if (need <= 0) break; oldest = b._d.date; need -= +b._d.qty || 0; }
      const th = this._st().thresholds || {};
      const old = oldest && daysBetween(oldest, todayStr()) > (+th.oldDays || 270);
      const low = (f.low != null && f.low !== "" && count <= +f.low) || (weeks != null && weeks < (f.source === "order" ? (+th.orderWeeks || 5) : (+th.shopWeeks || 2)));
      return { ...f, count, weeks, eaters, coming, leaving, low, old, oldest };
    });
    const costMo = animals.reduce((t, a) => t + (a.costMo || 0), 0);
    // purchases: expenses plus freezer buys that have a price
    const buys = logs.filter((l) => (l._d.type === "expense" || (l._d.type === "freezer" && l._d.kind === "buy")) && l._d.price != null && l._d.price !== "");
    const ym = todayStr().slice(0, 7), yr = todayStr().slice(0, 4);
    const catOf = (l) => (l._d.type === "freezer" ? "Food" : l._d.cat || "Other");
    const sumP = (arr) => arr.reduce((t, l) => t + (+l._d.price || 0), 0);
    const byCat = {}; buys.filter((l) => (l._d.date || "").startsWith(yr)).forEach((l) => { byCat[catOf(l)] = (byCat[catOf(l)] || 0) + (+l._d.price || 0); });
    const spend = { buys, month: sumP(buys.filter((l) => (l._d.date || "").startsWith(ym))), year: sumP(buys.filter((l) => (l._d.date || "").startsWith(yr))), all: sumP(buys), byCat };
    return { animals, logs, fz, costMo, spend };
  }

  // ---- log editing ----
  _editFields(d) {
    if (d.type === "freezer") return [["date", "Date"], ["qty", "How many", "num"], ["price", "Total paid $", "num"], ["note", "Note"]];
    if (d.type === "expense") return [["date", "Date"], ["what", "What"], ["price", "Total paid $", "num"], ["cat", "Category", "select"], ["animalId", "For", "select"], ["note", "Note"]];
    const f = [["date", "Date"], ["type", "What happened", "select"]];
    if (["feed", "refuse"].includes(d.type)) f.push(["prey", "Prey"], ["freezerItem", "Came from", "select"], ["preyG", "Prey grams", "num"]);
    if (d.type === "weight") f.push(["grams", "Body grams", "num"]);
    if (d.type === "shed") f.push(["quality", "Shed", "select"]);
    f.push(["note", "Note"]);
    return f;
  }
  _editOptions(k) {
    if (k === "type") return R_FORM.map((t) => [t, R_LABEL[t]]);
    if (k === "cat") return R_CATS.map((c) => [c, c]);
    if (k === "animalId") return [["", "General (no animal)"]].concat(this._items(R_ANIMALS).map((x) => [parse(x.description).id, x.summary]));
    if (k === "quality") return [["clean", "Clean"], ["sections", "In sections"], ["retained", "Retained"]];
    if (k === "freezerItem") return [["", "Live / shop (not my freezer)"]].concat(this._items(R_FREEZER).map((f) => parse(f.description)).map((f) => [f.id, `Freezer: ${f.name}`]));
    return [];
  }
  _summaryFor(d, oldSummary) {
    const parts = oldSummary.split(" · ");
    if (d.type === "freezer") { parts[0] = d.date; parts[2] = `${d.kind === "count" ? "Recount" : "Bought"} ${d.qty ?? 0}`; const p4 = parts.slice(0, 4); if (d.price != null && d.price !== "") p4.push(`$${+(+d.price).toFixed(2)}`); return p4.join(" · "); }
    if (d.type === "expense") { const an = this._items(R_ANIMALS).find((x) => parse(x.description).id === d.animalId); if (!d.animalId) delete d.animalId; return [d.date, an ? an.summary : "General", "Expense", d.what, d.price != null && d.price !== "" ? `$${+(+d.price).toFixed(2)}` : ""].filter(Boolean).join(" · "); }
    let out = `${d.date} · ${parts[1]} · ${R_LABEL[d.type] || d.type}`;
    if (d.prey) out += ` · ${d.prey}`;
    const g = d.type === "weight" ? d.grams : d.preyG; if (g != null && g !== "") out += ` · ${g} g`;
    if (d.quality) out += ` · ${d.quality}`;
    return out;
  }

  // ---- sensor history chart (HA recorder) ----
  _histKey(a) { return `${a.id}:${this._state.histHrs || 24}`; }
  async _loadHist(a) {
    const hrs = this._state.histHrs || 24, key = this._histKey(a);
    const c = (this._hist = this._hist || {});
    if (c[key] && (c[key].loading || Date.now() - c[key].at < 300000)) return;
    c[key] = { loading: true, at: Date.now() };
    const ids = [a.haTemp, a.haRh].filter(Boolean);
    try {
      const res = await this._hass.connection.sendMessagePromise({ type: "history/history_during_period", start_time: new Date(Date.now() - hrs * 3600000).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
      const pts = (id) => (res[id] || []).map((p) => [((p.lu ?? p.lc) || 0) * 1000, parseFloat(p.s)]).filter((x) => x[0] && !isNaN(x[1]));
      const unitC = (this._hass.states[a.haTemp]?.attributes?.unit_of_measurement || "") === "°C";
      c[key] = { at: Date.now(), t: pts(a.haTemp).map(([x, y]) => [x, unitC ? y * 9 / 5 + 32 : y]), h: a.haRh ? pts(a.haRh) : [] };
    } catch (e) { c[key] = { at: Date.now(), err: e.message || String(e) }; }
    this._render();
  }
  _histChart(a) {
    if (!a.haTemp) return "";
    const hrs = this._state.histHrs || 24, h = (this._hist || {})[this._histKey(a)];
    if (!h || (!h.loading && Date.now() - h.at >= 300000)) setTimeout(() => this._loadHist(a), 0);
    const btns = `<div class="seg">${[[24, "24 h"], [168, "7 days"]].map(([v, t]) => `<button class="segb ${v === hrs ? "on" : ""}" data-hrs="${v}">${t}</button>`).join("")}</div>`;
    if (!h || h.loading) return `${btns}<div class="muted small">Loading history…</div>`;
    if (h.err) return `${btns}<div class="bad small">⚠️ Couldn't load history: ${esc(h.err)}</div>`;
    const tg = a.tgt || {}, t1 = Date.now(), t0 = t1 - hrs * 3600000;
    const isDay = (ms) => { const hr = new Date(ms - 7 * 3600000).getUTCHours(); return tg.dayStart != null ? hr >= tg.dayStart && hr < tg.dayEnd : true; };
    const panel = (pts, dayR, nightR, unit, fmt) => {
      if (pts.length < 2) return `<div class="muted small">Not enough ${unit === "%" ? "humidity" : "temperature"} history yet.</div>`;
      const W = 300, H = 80, ys = pts.map((p) => p[1]).concat([dayR, nightR].filter(Boolean).flat());
      let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * 0.1 || 1; y0 -= pad; y1 += pad;
      const px = (x) => ((x - t0) / (t1 - t0)) * W, py = (y) => H - ((y - y0) / (y1 - y0)) * H;
      let band = "";
      // one block per day/night stretch (no seams between hours)
      let segStart = t0, segR = isDay(t0) ? dayR : nightR;
      const flush = (end) => { if (segR) band += `<rect x="${px(segStart).toFixed(1)}" y="${py(segR[1]).toFixed(1)}" width="${(px(end) - px(segStart)).toFixed(1)}" height="${(py(segR[0]) - py(segR[1])).toFixed(1)}" fill="var(--success-color, #43a047)" opacity=".15"/>`; };
      for (let x = t0 + 3600000; x < t1; x += 3600000) { const r = isDay(x) ? dayR : nightR; if (r !== segR) { flush(x); segStart = x; segR = r; } }
      flush(t1);
      const line = pts.filter((p) => p[0] >= t0).map((p) => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(" ");
      const vals = pts.map((p) => p[1]), lo = Math.min(...vals), hi = Math.max(...vals);
      const inR = (p) => { const r = isDay(p[0]) ? dayR : nightR; return !r || (p[1] >= r[0] && p[1] <= r[1]); };
      const pctIn = Math.round((pts.filter(inR).length / pts.length) * 100);
      return `<svg class="hist" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${band}<polyline points="${line}" fill="none" stroke="var(--primary-color)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>
        <div class="muted small">Low ${fmt(lo)} · high ${fmt(hi)}${dayR || nightR ? ` · ${pctIn}% of readings in the green target band` : ""}</div>`;
    };
    const fF = (v) => `${v.toFixed(1)}°F (${((v - 32) * 5 / 9).toFixed(1)}°C)`, fH = (v) => `${Math.round(v)}%`;
    return `${btns}<div class="small" style="margin-top:6px"><b>Temperature</b></div>${panel(h.t, tg.tDay, tg.tNight, "°F", fF)}
      ${a.haRh ? `<div class="small" style="margin-top:6px"><b>Humidity</b></div>${panel(h.h, tg.rhDay, tg.rhNight, "%", fH)}` : ""}`;
  }

  _sensor(a) {
    if (!a.haTemp || !this._hass) return null;
    const t = this._hass.states[a.haTemp], h = a.haRh ? this._hass.states[a.haRh] : null;
    const tv = t ? parseFloat(t.state) : NaN, hv = h ? parseFloat(h.state) : NaN;
    const hr = new Date(Date.now() - 7 * 3600000).getUTCHours();
    const tg = a.tgt || {};
    const day = tg.dayStart != null ? hr >= tg.dayStart && hr < tg.dayEnd : true;
    const tr = day ? tg.tDay : tg.tNight, hrng = day ? tg.rhDay : tg.rhNight;
    const tf = t && t.attributes.unit_of_measurement === "°C" ? tv * 9 / 5 + 32 : tv;
    const inT = tr && !isNaN(tf) ? tf >= tr[0] && tf <= tr[1] : null;
    const inH = hrng && !isNaN(hv) ? hv >= hrng[0] && hv <= hrng[1] : null;
    return { tf, hv, inT, inH, tr, hrng, day };
  }
  _sensorHtml(a, big) {
    const s = this._sensor(a); if (!s || isNaN(s.tf)) return "";
    const c = (f) => (f === null ? "" : f ? "in" : "out");
    const tc = ((s.tf - 32) * 5 / 9).toFixed(1);
    if (!big) return `<div class="sens"><span class="${c(s.inT)}">${s.tf.toFixed(1)}°F</span>${isNaN(s.hv) ? "" : ` · <span class="${c(s.inH)}">${Math.round(s.hv)}%</span>`}</div>`;
    return `<div class="kv"><span>Now (${s.day ? "day" : "night"} target)</span><span><span class="${c(s.inT)}">${s.tf.toFixed(1)}°F (${tc}°C)</span>${s.tr ? ` <span class="muted">vs ${s.tr[0]}–${s.tr[1]}°F</span>` : ""}${isNaN(s.hv) ? "" : `<br><span class="${c(s.inH)}">${Math.round(s.hv)}% RH</span>${s.hrng ? ` <span class="muted">vs ${s.hrng[0]}–${s.hrng[1]}%</span>` : ""}`}</span></div>`;
  }
  _spark(weights) {
    if (weights.length < 2) return "";
    const W = 320, H = 140, L = 44, R = 14, T = 20, B = 26;
    const xs = weights.map((w) => dnum(w.date)), ys = weights.map((w) => w.g);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const mn = Math.min(...ys), mx = Math.max(...ys);
    // keep the scale honest: show at least ±15% around the middle so small changes don't look huge
    const mid = (mn + mx) / 2, half = Math.max((mx - mn) * 0.65, mid * 0.15);
    const lo = Math.max(0, mid - half), hi = mid + half;
    const px = (x) => L + ((x - x0) / ((x1 - x0) || 1)) * (W - L - R), py = (y) => T + (1 - (y - lo) / (hi - lo)) * (H - T - B);
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((x) => (hi - lo) / x <= 4) || 1000;
    let grid = "";
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      const y = py(v);
      grid += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="currentColor" opacity=".55">${v} g</text>`;
    }
    const pts = weights.map((w) => [px(dnum(w.date)), py(w.g)]);
    const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const area = `${L},${H - B} ${line} ${(W - R)},${H - B}`;
    const showVal = (i) => weights.length <= 6 || i === 0 || i === weights.length - 1;
    const dots = weights.map((w, i) => `<circle cx="${pts[i][0].toFixed(1)}" cy="${pts[i][1].toFixed(1)}" r="3.5" fill="var(--t-accent, var(--primary-color))"/>${showVal(i) ? `<text x="${pts[i][0].toFixed(1)}" y="${(pts[i][1] - 8).toFixed(1)}" text-anchor="${i === 0 ? "start" : i === weights.length - 1 ? "end" : "middle"}" font-size="10.5" font-weight="600" fill="currentColor">${+w.g.toFixed(1)}</text>` : ""}`).join("");
    const short = (d) => pretty(d).replace(/^\w+, /, "");
    const xl = `<text x="${L}" y="${H - 8}" font-size="10" fill="currentColor" opacity=".55">${short(weights[0].date)}</text><text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="10" fill="currentColor" opacity=".55">${short(weights[weights.length - 1].date)}</text>`;
    const f = weights[0], l = weights[weights.length - 1], dg = l.g - f.g, days = daysBetween(f.date, l.date) || 1;
    const sign = dg >= 0 ? "+" : "−";
    const sum = `${sign}${Math.abs(+dg.toFixed(1))} g (${g2oz(Math.abs(dg))} oz) · ${sign}${Math.abs((dg / f.g) * 100).toFixed(0)}% over ${days} days · ≈${sign}${Math.abs(+((dg / days) * 7).toFixed(1))} g/week`;
    return `<svg class="wchart" viewBox="0 0 ${W} ${H}"><polygon points="${area}" fill="var(--t-accent, var(--primary-color))" opacity=".10"/>${grid}<polyline points="${line}" fill="none" stroke="var(--t-accent, var(--primary-color))" stroke-width="2" stroke-linejoin="round"/>${dots}${xl}</svg>
      <div class="muted small">${sum}</div>`;
  }

  _render() {
    if (!this.shadowRoot) return;
    const snap = this._snapshot();
    const s = this._state;
    const { animals, fz, costMo, spend } = this._model();
    const live = animals.filter((a) => !a.archived);
    const rank = { late: 0, due: 1, blue: 2, ok: 3, none: 4 };
    const due = live.filter((a) => a.status === "due" || a.status === "late");
    const alertN = live.reduce((n, a) => n + a.alerts.length, 0);
    const lowN = fz.filter((f) => f.low).length;
    const summary = [due.length ? `${due.length} to feed` : "Nobody due to feed", alertN ? `${alertN} alert${alertN > 1 ? "s" : ""}` : "", lowN ? `${lowN} freezer item${lowN > 1 ? "s" : ""} low` : ""].filter(Boolean).join(" · ");

    const tiles = live.slice().sort((a, b) => (rank[a.status] - rank[b.status]) || a.name.localeCompare(b.name)).map((a) => {
      const lf = a.lastFeed ? `Fed ${ago(a.lastFeed._d.date)}` : "";
      return `<button class="tile st-${a.status}" data-open="${esc(a.uid)}">
        <div class="tname">${esc(a.name)}</div>
        ${this._show("species") ? `<div class="tsub">${esc((a.species || "").split("(")[0].trim())}</div>` : ""}
        ${this._show("status") ? `<div class="tstat">${esc(a.statusText)}</div>` : ""}
        ${lf && this._show("lastfed") ? `<div class="tsub">${esc(lf)}</div>` : ""}
        ${this._show("sensor") ? this._sensorHtml(a, false) : ""}
        ${this._show("alerts") ? `${a.noHandle ? `<div class="badge">🚫 No handling</div>` : ""}
        ${a.alerts.map((x) => `<div class="badge warn">⚠️ ${esc(x)}</div>`).join("")}` : ""}
      </button>`;
    }).join("");

    const fzRows = fz.map((f) => `<div class="fz ${f.low ? "low" : ""}"><div><b>${esc(f.name)}</b>${f.old ? ` <span class="badge warn">Old</span>` : ""}<div class="muted small">${f.source === "order" ? `📦 ${esc(f.vendor || "Ordered")}` : `🏪 ${esc(f.vendor || "Shop")}`} · ${f.eaters.map((a) => esc(a.name)).join(", ") || (f.leaving && f.leaving.length ? `${f.leaving.map((a) => esc(a.name)).join(", ")} stepping up off this size` : "No animal on this size")}${f.coming && f.coming.length ? ` · ⬆️ ${f.coming.map((a) => esc(a.name)).join(", ")} stepping up` : ""}</div></div>
      <div class="fzn">${f.count}${f.unitCost ? `<div class="muted small">${"$"}${(+f.unitCost).toFixed(2)} ea</div>` : ""}${f.weeks != null ? `<div class="muted small">${f.weeks >= 52 ? "1 yr+" : `${Math.floor(f.weeks)} wk`}</div>` : ""}</div></div>`).join("");

    let modal = "";
    if (s.modal === "freezer") {
      modal = `<div class="overlay" id="ov"><div class="modal small"><div class="mhead"><div class="mtitle">Freezer</div><button class="x" id="close">✕</button></div>
        <label>Item<select id="fzitem">${fz.map((f) => `<option value="${esc(f.id)}" ${f.id === s.fzItem ? "selected" : ""}>${esc(f.name)} (${f.count} on hand)</option>`).join("")}</select></label>
        <label>How many<input id="fzqty" inputmode="numeric" placeholder="e.g. 20"></label>
        <label>Total paid $ (optional, Bought only)<input id="fzprice" inputmode="decimal" placeholder="e.g. 54.80 incl. shipping/tax"></label>
        <label>Note (optional)<input id="fznote" placeholder="e.g. RodentPro order"></label>
        <div class="muted small">A price also updates that size's cost per feeder for the food-cost numbers.</div>
        <div class="row2"><button class="primary" id="fzbuy" ${s.busy ? "disabled" : ""}>➕ Bought</button><button class="primary alt" id="fzcount" ${s.busy ? "disabled" : ""}>🔢 Recount (sets total)</button></div></div></div>`;
    }
    const a = s.open && animals.find((x) => x.uid === s.open);
    if (a) {
      const busy = s.busy === a.uid;
      const lw = a.weights[a.weights.length - 1];
      const status = [
        ["Feeding", a.statusText],
        ["Last fed", a.lastFeed ? `${pretty(a.lastFeed._d.date)}${a.lastFeed._d.prey ? ` · ${a.lastFeed._d.prey}` : ""}${a.lastFeed._d.preyG ? ` ${fmtG(a.lastFeed._d.preyG)}` : ""}` : "—"],
        ["Last offer", a.lastOffer && a.lastOffer !== a.lastFeed ? `${R_LABEL[a.lastOffer._d.type]} ${pretty(a.lastOffer._d.date)}` : ""],
        ["Last shed", a.lastShed ? `${pretty(a.lastShed._d.date)}${a.lastShed._d.quality ? ` · ${a.lastShed._d.quality}` : ""}` : "—"],
        ["Weight", lw ? `${fmtG(lw.g)} · ${pretty(lw.date)}` : "—"],
        ["Prey size", a.preyChk ? `${+a.preyChk.preyG.toFixed(1)} g = ${a.preyChk.pct.toFixed(1)}% of body weight (target ${a.preyChk.lo}–${a.preyChk.hi}%)${a.preyChk.stepUp ? " · ⬆️ step up" : a.preyChk.big ? " · above target" : " · ✅"}` : (Array.isArray(a.preyPct) ? `target ${a.preyPct[0]}–${a.preyPct[1]}% (needs a weight and prey grams)` : "")],
        ["Food cost", a.costMo ? `≈${"$"}${a.costMo.toFixed(2)}/month (${a.costItem.name} at ${"$"}${(+a.costItem.unitCost).toFixed(2)}, every ${a.feedDays} days)` : ""],
        ["Handling", a.noHandle ? `🚫 Don't handle until ${new Date(a.noHandle).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" })}` : (a.feedDays ? "OK to handle" : "")],
      ].filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("");
      const details = [["Species", a.species], ["Sex", a.sex], ["Prey", a.prey], ["Feeds every", a.feedDays ? `${a.feedDays} days (Fridays)` : ""], ["Day temp", a.tempDay], ["Night temp", a.tempNight], ["Humidity", a.humidity], ["Enclosure", a.enclosure], ["Morph", a.morph], ["Hets / possible hets", a.hets], ["Lineage", a.lineage], ["Breeder / source", a.source], ["Acquired", a.acquired], ["Paid", a.price !== undefined && a.price !== "" && a.price != null ? (/^\d+(\.\d+)?$/.test(String(a.price)) ? `${"$"}${(+a.price).toFixed(2).replace(/\.00$/, "")}` : a.price) : ""]]
        .filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("");
      const ev = s.ev || "note";
      const showPrey = ["feed", "refuse"].includes(ev), showG = ["feed", "refuse", "weight"].includes(ev), showQ = ev === "shed";
      const logs = a.logs.slice().reverse().slice(0, 12);
      if (s.editing === a.uid) {
        modal = this._editAnimalHtml(a, fz);
      } else modal = `<div class="overlay" id="ov"><div class="modal"><div class="mhead"><div class="mtitle">${esc(a.name)}</div><button class="x" id="close">✕</button></div>
        ${a.species || a.sex || a.morph ? `<div class="msub">${esc([a.species, a.morph, a.sex].filter(Boolean).join(" · "))}</div>` : ""}
        ${a.alerts.map((x) => `<div class="banner">⚠️ ${esc(x)}</div>`).join("")}
        <div class="quick">
          ${a.noFeedTracking ? "" : `<button class="qb" data-q="feed" ${busy ? "disabled" : ""}>🍽️ Fed</button><button class="qb" data-q="refuse" ${busy ? "disabled" : ""}>🙅 Refused</button><button class="qb" data-q="blue" ${busy ? "disabled" : ""}>🔵 In Blue</button>`}
          <button class="qb" data-shed="1" ${busy ? "disabled" : ""}>🐍 Shed</button>
        </div>
        ${s.shedPick === a.uid ? `<div class="quick"><button class="qb" data-sq="clean">Clean</button><button class="qb" data-sq="sections">In sections</button><button class="qb" data-sq="retained">Retained</button></div>` : ""}
        <div class="row2"><input id="wq" inputmode="decimal" placeholder="Weight in grams"><button class="primary" id="wbtn" ${busy ? "disabled" : ""}>⚖️ Log Weight</button></div>
        ${a.prey && !a.noFeedTracking ? `<div class="muted small">Fed logs: ${esc(a.prey)}${a.freezerItem ? " · takes 1 from the freezer" : ""}</div>` : ""}
        <div class="sect">Status</div>${status}${this._sensorHtml(a, true)}
        ${a.haTemp ? `<div class="sect">Enclosure History</div>${this._histChart(a)}` : ""}
        ${a.weights.length >= 2 ? `<div class="sect">Weight</div>${this._spark(a.weights)}` : ""}
        <div class="sect">Log Something</div>
        <select id="ev">${R_FORM.map((t) => `<option value="${t}" ${t === ev ? "selected" : ""}>${R_LABEL[t]}</option>`).join("")}</select>
        ${showPrey ? `<label>Prey came from<select id="fpick">${fz.map((f) => `<option value="fz:${esc(f.id)}" ${f.id === (s.fpick ? s.fpick.replace("fz:", "") : a.freezerItem) ? "selected" : ""}>🧊 ${esc(f.name)} (${f.count} left)</option>`).join("")}
            <option value="shop" ${s.fpick === "shop" ? "selected" : ""}>🏪 Bought thawed at the shop</option><option value="live" ${s.fpick === "live" || (!s.fpick && !a.freezerItem) ? "selected" : ""}>🐁 Live</option></select></label>
          <input id="fprey" placeholder="Prey detail (blank = ${esc(a.prey ? a.prey.replace(/,?\s*F\/T.*$/i, "") : "the size picked")})">` : ""}
        ${showG || showQ ? `<div class="row2">${showG ? `<input id="fg" inputmode="decimal" placeholder="${ev === "weight" ? "Body weight (g)" : "Prey weight (g, optional)"}">` : ""}${showQ ? `<select id="fq"><option value="clean">Clean</option><option value="sections">In sections</option><option value="retained">Retained</option></select>` : ""}</div>` : ""}
        <input id="fnote" placeholder="Note${ev === "note" ? "" : " (optional)"}">
        <input id="fdate" type="date" value="${todayStr()}">
        <button class="primary wide" id="logbtn" ${busy ? "disabled" : ""}>Log It</button>
        <div class="sect">Recent</div>${this._logList(R_LOG, logs, [` · ${a.name}`])}
        <details open><summary class="sect">Details & Notes</summary>${details}${a.notes ? `<div class="notes">${esc(a.notes)}</div>` : ""}</details>
        <div class="foot"><button class="link" id="editbtn">✏️ Edit record</button>
          <button class="link danger" id="archbtn">${a.archived ? "♻️ Unarchive" : s.confirmArch === a.uid ? "Tap again to archive" : "🗄️ Archive"}</button></div>
      </div></div>`;
    }
    if (s.modal === "addanimal") modal = this._editAnimalHtml(null, fz);
    if (s.modal === "buy") {
      modal = `<div class="overlay" id="ov"><div class="modal small"><div class="mhead"><div class="mtitle">Log a Purchase</div><button class="x" id="close">✕</button></div>
        <div class="muted small">Supplies, bulbs, enclosures, vet bills, a new animal: anything you paid for. Frozen feeders go in Freezer → Bought instead so the count updates.</div>
        <label>Category<select id="bcat">${R_CATS.map((c) => `<option ${c === (s.bcat || R_CATS[0]) ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        ${s.bcat === "Animal" ? `<label>New animal's name<input id="bwhat" placeholder="e.g. Nova"></label>
        <label>Species<input id="bspecies" placeholder="e.g. False water cobra (Hydrodynastes gigas)"></label>
        <div class="row2"><label>Total paid $<input id="bprice" inputmode="decimal" placeholder="0 if free"></label><label>Sex<input id="bsex" placeholder="optional"></label></div>
        <input id="bnote" placeholder="Breeder / where from (optional)">
        <div class="muted small">Adds the animal to the room. Open it afterwards to set prey, feeding interval and temps.</div>`
        : `<label>What<input id="bwhat" placeholder="e.g. Arcadia 12% UVB bulb"></label>
        <label>Total paid $<input id="bprice" inputmode="decimal" placeholder="incl. shipping/tax"></label>
        <label>For<select id="banimal"><option value="">General (no animal)</option>${animals.filter((x) => !x.archived).map((x) => `<option value="${esc(x.name)}">${esc(x.name)}</option>`).join("")}</select></label>
        <input id="bnote" placeholder="Where from / note (optional)">`}<input id="bdate" type="date" value="${todayStr()}">
        <button class="primary wide" id="bsave" ${s.busy ? "disabled" : ""}>${s.bcat === "Animal" ? "Add Animal + Log Purchase" : "Log Purchase"}</button></div></div>`;
    }
    if (s.modal === "spend") {
      const list = spend.buys.slice().reverse();
      modal = `<div class="overlay" id="ov"><div class="modal"><div class="mhead"><div class="mtitle">Spending</div><button class="x" id="close">✕</button></div>
        <div class="kv"><span>This month</span><span>${R_MONEY(spend.month)}</span></div>
        <div class="kv"><span>This year</span><span>${R_MONEY(spend.year)}</span></div>
        <div class="kv"><span>All time logged</span><span>${R_MONEY(spend.all)}</span></div>
        <div class="kv"><span>Food at the current rate</span><span>≈${R_MONEY(costMo)}/month</span></div>
        <div class="sect">This Year by Category</div>${Object.entries(spend.byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="kv"><span>${esc(c)}</span><span>${R_MONEY(v)}</span></div>`).join("") || `<div class="muted">Nothing logged yet.</div>`}
        <div class="sect">Every Purchase</div>${this._logList(R_LOG, list, [])}
        <button class="primary wide" id="buyopen2">🧾 Log a Purchase</button></div></div>`;
    }

    const archived = animals.filter((x) => x.archived);
    this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}</style><ha-card>
      <div class="head"><div><div class="title">🦎 ${esc(this._lbl("title", "Reptile Room"))}</div><div class="big">${esc(summary)}</div><div class="muted">${esc(this._lbl("subtitle", "Everything feeds on Fridays. Tap an animal to log or see its record."))}</div></div>
      <div class="hbtns"><button class="primary alt" id="buyopen">${esc(this._lbl("purchase", "🧾 Purchase"))}</button><button class="primary alt" data-nav="/home-hub/reptile-room">${esc(this._lbl("sensors", "📈 Sensors"))}</button></div></div>
      ${this._askHtml("Log or ask anything…")}
      ${this._sections([["animals", `<div class="grid">${tiles}</div>`], ["freezer", `
      <div class="sect2"><span>${esc(this._lbl("freezer", "🧊 Freezer"))}${costMo ? ` <span class="muted small">· food ≈ ${"$"}${costMo.toFixed(2)}/mo (${"$"}${(costMo * 12).toFixed(0)}/yr)</span>` : ""}</span><button class="primary small" id="fzopen">Bought / Recount</button></div>
      <div class="fzgrid">${fzRows}</div>`], ["spending", `
      <button class="money" id="spendopen"><div><div class="muted small">Spent this month</div><div class="big">${R_MONEY(spend.month)}</div></div><div><div class="muted small">This year</div><div class="big">${R_MONEY(spend.year)}</div></div><div><div class="muted small">Food rate</div><div class="big">≈${R_MONEY(costMo)}/mo</div></div>
        <div class="muted small">${Object.entries(spend.byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `${esc(c)} ${R_MONEY(v)}`).join(" · ") || "No purchases logged yet"}<br>Tap for every purchase ›</div></button>`], ["archived", archived.length ? `<div class="muted small" style="margin-top:12px">Archived: ${archived.map((x) => `<button class="link small" data-open="${esc(x.uid)}">${esc(x.name)}</button>`).join(", ")}</div>` : ""]])}
      ${this._undoHtml()}
    </ha-card>${modal}`;
    this._restore(snap);
    this._bind(a);
  }

  _editAnimalHtml(a, fz) {
    const v = (k) => esc(a ? (a[k] ?? "") : "");
    const pp = a && Array.isArray(a.preyPct) ? a.preyPct : ["", ""];
    const fzOpts = `<option value="">— none —</option>` + this._items(R_FREEZER).map((f) => parse(f.description)).filter((f) => !f.unused || (a && a.freezerItem === f.id)).map((f) => `<option value="${esc(f.id)}" ${a && a.freezerItem === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("");
    const t = (id, label, ph) => `<label>${label}<input id="ed_${id}" value="${v(id)}" placeholder="${esc(ph || "")}"></label>`;
    return `<div class="overlay" id="ov"><div class="modal"><div class="mhead"><div class="mtitle">${a ? `Edit ${esc(a.name)}` : "Add an Animal"}</div><button class="x" id="close">✕</button></div>
      ${t("name", "Name")}${t("species", "Species", "e.g. False water cobra (Hydrodynastes gigas)")}${t("sex", "Sex")}
      ${t("prey", "Prey (what Fed logs)", "e.g. Small rat (50-60 g), F/T")}
      <div class="row2"><label>Feeds every (days)<input id="ed_feedDays" inputmode="numeric" value="${v("feedDays")}" placeholder="7, 14 or 28"></label>
        <label>Freezer size<select id="ed_freezerItem">${fzOpts}</select></label></div>
      <div class="row2"><label>Prey target min %<input id="ed_pmin" inputmode="decimal" value="${esc(pp[0])}"></label><label>Max %<input id="ed_pmax" inputmode="decimal" value="${esc(pp[1])}"></label></div>
      ${t("tempDay", "Day temps")}${t("tempNight", "Night temps")}${t("humidity", "Humidity")}${t("enclosure", "Enclosure")}
      <div class="sect">Genetics & Value</div>
      <div class="row2">${t("morph", "Morph", "e.g. Pastel Enchi")}${t("hets", "Hets", "e.g. 66% het clown")}</div>
      ${t("lineage", "Lineage", "e.g. Gamma line, sire/dam")}
      <div class="row2">${t("source", "Breeder / source")}${t("acquired", "Acquired", "YYYY-MM-DD")}</div>
      ${t("price", "Paid ($)", "e.g. 250")}
      <label>Notes<textarea id="ed_notes" rows="6">${v("notes")}</textarea></label>
      <label class="chk"><input type="checkbox" id="ed_nofeed" ${a && a.noFeedTracking ? "checked" : ""}> No feed tracking (no Todoist feed task)</label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave">${a ? "Save" : "Add Animal"}</button></div>
    </div></div>`;
  }
  async _saveAnimal(a) {
    const r = this.shadowRoot, s = this._state;
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const fields = { name: g("ed_name"), species: g("ed_species"), sex: g("ed_sex"), prey: g("ed_prey"), freezerItem: g("ed_freezerItem"), tempDay: g("ed_tempDay"), tempNight: g("ed_tempNight"), humidity: g("ed_humidity"), enclosure: g("ed_enclosure"), notes: g("ed_notes"),
      morph: g("ed_morph"), hets: g("ed_hets"), lineage: g("ed_lineage"), source: g("ed_source"), acquired: g("ed_acquired"), price: g("ed_price").replace("$", "") };
    if (!fields.name) { this._toast("Give it a name"); return; }
    const fd = g("ed_feedDays"); if (fd && !/^\d+$/.test(fd)) { this._toast("Feed interval must be whole days"); return; }
    fields.feedDays = fd ? +fd : "";
    const p1 = g("ed_pmin"), p2 = g("ed_pmax");
    if (p1 || p2) { if (!/^\d+(\.\d+)?$/.test(p1) || !/^\d+(\.\d+)?$/.test(p2)) { this._toast("Prey target needs both min and max"); return; } fields.preyPct = [+p1, +p2]; }
    const nofeed = !!r.getElementById("ed_nofeed")?.checked;
    if (a) {
      const ch = this._diff(a, fields);
      if (nofeed !== !!a.noFeedTracking) ch.noFeedTracking = nofeed;
      if (!Object.keys(ch).length) { s.editing = null; this._render(); return; }
      const res = await this._script("reptile_update", { animal: a.name, changes: ch });
      if (res.ok) { this._toast(`✅ ${res.summary}`); s.editing = null; } else this._toast(`⚠️ Not saved: ${res.error}`);
    } else {
      const ch = {}; Object.entries(fields).forEach(([k, v]) => { if (k !== "name" && v !== "" && v != null) ch[k] = v; });
      if (nofeed) ch.noFeedTracking = true;
      const res = await this._script("reptile_update", { animal: fields.name, changes: ch, add: true });
      if (res.ok) { this._toast(`✅ ${res.summary}`); s.modal = null; } else this._toast(`⚠️ Not saved: ${res.error}`);
    }
    this._render();
  }

  _bind(a) {
    const r = this.shadowRoot, s = this._state;
    this._bindCommon("reptile_assistant");
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", () => { s.open = el.dataset.open; s.ev = "note"; s.fpick = null; s.shedPick = null; s.confirmDel = null; s.editing = null; s.confirmArch = null; this._render(); }));
    r.getElementById("fzopen")?.addEventListener("click", () => { s.modal = "freezer"; this._render(); });
    r.getElementById("fzitem")?.addEventListener("change", (e) => { s.fzItem = e.target.value; });
    const fz = async (kind) => {
      const item = r.getElementById("fzitem").value, qty = r.getElementById("fzqty").value.trim(), note = r.getElementById("fznote").value.trim(), price = r.getElementById("fzprice").value.trim().replace("$", "");
      if (!/^\d+$/.test(qty)) { this._toast("Enter how many"); return; }
      if (price && !/^\d+(\.\d+)?$/.test(price)) { this._toast("Price must be a number"); return; }
      const ok = await this._logVia("reptile_log", { type: "freezer", item, kind, qty: +qty, ...(note ? { note } : {}), ...(price && kind === "buy" ? { price: +price } : {}) }, "freezer", R_LOG);
      if (ok) { s.modal = null; this._render(); }
    };
    r.getElementById("fzbuy")?.addEventListener("click", () => fz("buy"));
    r.getElementById("fzcount")?.addEventListener("click", () => fz("count"));
    r.getElementById("addanimal")?.addEventListener("click", () => { s.modal = "addanimal"; s.open = null; this._render(); });
    r.getElementById("buyopen")?.addEventListener("click", () => { s.modal = "buy"; s.bcat = null; s.open = null; this._render(); });
    r.getElementById("bcat")?.addEventListener("change", (e) => { s.bcat = e.target.value; this._render(); });
    r.getElementById("buyopen2")?.addEventListener("click", () => { s.modal = "buy"; this._render(); });
    r.getElementById("spendopen")?.addEventListener("click", () => { s.modal = "spend"; s.open = null; this._render(); });
    r.getElementById("bsave")?.addEventListener("click", async () => {
      const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
      const what = g("bwhat"), price = g("bprice").replace("$", ""), cat = g("bcat");
      if (!what) { this._toast(cat === "Animal" ? "Give the new animal a name" : "Say what you bought"); return; }
      if (!/^\d+(\.\d+)?$/.test(price)) { this._toast("Enter the total paid (0 if free)"); return; }
      if (cat === "Animal") {
        if (this._items(R_ANIMALS).some((x) => x.summary.toLowerCase() === what.toLowerCase())) { this._toast(`${what} is already in the room`); return; }
        const ch = { acquired: g("bdate") || todayStr(), price: +price };
        if (g("bspecies")) ch.species = g("bspecies"); if (g("bsex")) ch.sex = g("bsex"); if (g("bnote")) ch.source = g("bnote");
        s.busy = "buy"; this._render();
        const res = await this._script("reptile_update", { animal: what, changes: ch, add: true });
        s.busy = null;
        if (!res.ok) { this._toast(`⚠️ Not added: ${res.error}`); this._render(); return; }
        if (+price > 0) {
          const e = { type: "expense", what: `Bought ${what}${ch.species ? ` (${ch.species.split("(")[0].trim()})` : ""}`, price: +price, cat: "Animal", animal: what };
          if (g("bnote")) e.note = g("bnote"); if (g("bdate") && g("bdate") !== todayStr()) e.date = g("bdate");
          const lr = await this._script("reptile_log", e);
          this._toast(lr.ok ? `✅ Added ${what} and logged ${R_MONEY(price)}. Open ${what} to set feeding details.` : `⚠️ Added ${what}, but the purchase didn't log: ${lr.error}`);
        } else this._toast(`✅ Added ${what}. Open it to set feeding details.`);
        s.modal = null; this._render(); return;
      }
      const d = { type: "expense", what, price: +price, cat };
      if (g("banimal")) d.animal = g("banimal");
      if (g("bnote")) d.note = g("bnote");
      if (g("bdate") && g("bdate") !== todayStr()) d.date = g("bdate");
      if (await this._logVia("reptile_log", d, "buy", R_LOG)) { s.modal = null; this._render(); }
    });
    r.getElementById("edcancel")?.addEventListener("click", () => { s.editing = null; if (s.modal === "addanimal") s.modal = null; this._render(); });
    r.getElementById("edsave")?.addEventListener("click", () => this._saveAnimal(a));
    if (!a) return;
    r.getElementById("editbtn")?.addEventListener("click", () => { s.editing = a.uid; this._render(); });
    r.getElementById("archbtn")?.addEventListener("click", async () => {
      if (!a.archived && s.confirmArch !== a.uid) { s.confirmArch = a.uid; this._render(); return; }
      s.confirmArch = null;
      const res = await this._script("reptile_update", { animal: a.name, changes: { archived: !a.archived } });
      if (res.ok) { this._toast(`✅ ${a.archived ? "Unarchived" : "Archived"} ${a.name}`); s.open = null; } else this._toast(`⚠️ Not saved: ${res.error}`);
      this._render();
    });
    const base = { animal: a.name };
    r.querySelectorAll("[data-q]").forEach((el) => el.addEventListener("click", () => {
      const t = el.dataset.q; const d = { ...base, type: t };
      if (["feed", "refuse"].includes(t) && a.prey) d.prey = a.prey.replace(/,?\s*F\/T.*$/i, "");
      this._logVia("reptile_log", d, a.uid, R_LOG);
    }));
    r.querySelector("[data-shed]")?.addEventListener("click", () => { s.shedPick = s.shedPick === a.uid ? null : a.uid; this._render(); });
    r.querySelectorAll("[data-sq]").forEach((el) => el.addEventListener("click", async () => { s.shedPick = null; await this._logVia("reptile_log", { ...base, type: "shed", quality: el.dataset.sq }, a.uid, R_LOG); }));
    r.getElementById("wbtn")?.addEventListener("click", async () => {
      const v = r.getElementById("wq").value.trim();
      if (!/^\d+(\.\d+)?$/.test(v)) { this._toast("Enter the weight in grams"); return; }
      if (await this._logVia("reptile_log", { ...base, type: "weight", grams: +v }, a.uid, R_LOG)) {
        const el = r.getElementById("wq"); if (el) el.value = "";
        const pc = a.preyChk; if (pc) { const pct = (pc.preyG / +v) * 100; this._toast(`Prey ${+pc.preyG.toFixed(1)} g is now ${pct.toFixed(1)}% of ${+v} g (target ${pc.lo}–${pc.hi}%)${pct < pc.lo ? ": time to step up" : pct > pc.hi + 3 ? ": above target" : ""}`); }
      }
    });
    r.getElementById("ev")?.addEventListener("change", (e) => { s.ev = e.target.value; this._render(); });
    r.getElementById("fpick")?.addEventListener("change", (e) => { s.fpick = e.target.value; });
    r.querySelectorAll("[data-hrs]").forEach((el) => el.addEventListener("click", () => { s.histHrs = +el.dataset.hrs; this._render(); }));
    r.getElementById("logbtn")?.addEventListener("click", async () => {
      const v = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
      const t = s.ev || "note"; const d = { ...base, type: t };
      const note = v("fnote"); if (note) d.note = note;
      if (t === "note" && !note) { this._toast("Type the note first"); return; }
      if (["feed", "refuse"].includes(t)) {
        const pick = v("fpick") || (a.freezerItem ? `fz:${a.freezerItem}` : "live");
        const fzi = pick.startsWith("fz:") ? this._items(R_FREEZER).map((f) => parse(f.description)).find((f) => f.id === pick.slice(3)) : null;
        if (fzi) d.freezer_item = fzi.id; else if (pick === "live") d.live = true; else if (pick === "shop") d.from_shop = true;
        d.prey = v("fprey") || (fzi && fzi.id !== a.freezerItem ? fzi.name : (a.prey || "").replace(/,?\s*F\/T.*$/i, "")) || (pick === "live" ? "Live" : "");
        if (!d.prey) delete d.prey;
      }
      const g = v("fg"); if (g) { if (!/^\d+(\.\d+)?$/.test(g)) { this._toast("Grams must be a number"); return; } d.grams = +g; }
      if (t === "weight" && !g) { this._toast("Enter the weight in grams"); return; }
      if (t === "shed") d.quality = v("fq");
      const dt = v("fdate"); if (dt && dt !== todayStr()) d.date = dt;
      if (await this._logVia("reptile_log", d, a.uid, R_LOG)) ["fnote", "fprey", "fg"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; });
    });
  }
}

// ======================= FISH =======================
const F_TANKS = "todo.fish_tanks", F_LOG = "todo.fish_log";
const F_LABEL = { wc: "Water Change", test: "Test", loss: "Loss", birth: "Birth", berried: "Berried", molt: "Molt", filter: "Filter Clean", dose: "Dose", sale: "Sale", expense: "Expense", count: "Count", added: "Added", note: "Note", trim: "Trim" };
// fields per type: what, count, pct, price, buyer, cat
const F_FIELDS = {
  wc: ["pct"], test: [], loss: ["what", "count"], birth: ["what", "count"], berried: ["count"], molt: ["what"], filter: ["what"], dose: ["what"],
  sale: ["what", "count", "price", "buyer", "cat"], expense: ["what", "count", "price", "cat"], count: ["what", "count"], added: ["what", "count", "price"], note: [], trim: [],
};
const F_PH = { what: "What", count: "How many", pct: "Percent changed", price: "Price $ (total)", buyer: "Buyer / from" };
const F_PH_BY = { molt: { what: "Who molted (e.g. Prawn, Pluto)" }, berried: { count: "Berried females seen" }, count: { count: "How many now (recount)" }, expense: { what: "What (e.g. 20 Fire Red, FX4 impeller, food)", price: "Total paid $ (with shipping/tax)" }, filter: { what: "Which (blank = all filters)" } };
const GEAR_KINDS = ["canister", "hob", "sponge", "co2", "chiller", "wavemaker", "airpump", "heater", "light", "other"];
const GEAR_DAYS = { canister: 60, hob: 30, sponge: 90, co2: 30, chiller: 90, wavemaker: 90, airpump: 180 };
const F_GROUPS = ["Fish", "Amphibian", "Invert", "Shrimp", "Other"];
const CATS = ["Shrimp", "Fish", "Snails", "Plants", "Equipment", "Other"];
const EXP_CATS = ["Shrimp", "Fish", "Snails", "Plants", "Equipment", "Food", "Supplies", "Meds / Water", "Other"];
const fmt$ = (n) => `$${(+n || 0).toFixed(2).replace(/\.00$/, "")}`;
const sinceTxt = (s) => { if (!s) return ""; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const d = daysBetween(s, todayStr()); return `${new Date(dnum(s)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} (${d >= 60 ? `${Math.round(d / 30.4)} mo` : `${d} days`})`; } if (/^\d{4}-\d{2}$/.test(s)) return new Date(dnum(s + "-01")).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }); return s; };

class FishRoomCard extends BaseRoomCard {
  constructor() { super(); this.LISTS = [F_TANKS, F_LOG, "todo.fish_notes"]; this.SETTINGS_LIST = "todo.fish_notes"; this.PAGE = "fish"; this.ACCENTS = { aqua: "#3fc8c0", coral: "#f08a6c", violet: "#9b8cf0", gold: "#e2b54a", lime: "#8fd14f" }; this.THEME = F_THEME; }
  _model() {
    const logs = this._items(F_LOG).map((l) => ({ ...l, _d: parse(l.description) })).sort((a, b) => (a._d.sortKey || 0) - (b._d.sortKey || 0));
    const today = todayStr();
    const tanks = this._items(F_TANKS).map((it) => {
      const t = parse(it.description); t.name = it.summary; t.uid = it.uid;
      const mine = logs.filter((l) => l._d.tankId === t.id);
      const last = (ty) => { for (let i = mine.length - 1; i >= 0; i--) if (mine[i]._d.type === ty) return mine[i]; return null; };
      const lastWc = last("wc"), lastFilter = last("filter");
      const noWc = String(t.wcDays) === "0", wcDays = noWc ? 0 : (+t.wcDays || 30);
      let status = "none", statusText = "No water change logged", nextWc = null;
      if (t.planned) { status = "planned"; statusText = "Planned"; }
      else if (noWc) { status = "ok"; statusText = "WC only as needed"; }
      else if (lastWc) {
        nextWc = addDays(lastWc._d.date, wcDays);
        const left = daysBetween(today, nextWc);
        status = left < 0 ? "late" : left === 0 ? "due" : "ok";
        statusText = left < 0 ? `WC overdue ${-left}d` : left === 0 ? "WC due today" : `WC in ${left}d`;
      }
      // molts per animal
      const molts = {};
      mine.filter((l) => l._d.type === "molt").forEach((l) => { const w = l._d.what || "Molt"; (molts[w] = molts[w] || []).push(l._d.date); });
      const moltInfo = Object.entries(molts).map(([who, dates]) => {
        const lastD = dates[dates.length - 1], since = daysBetween(lastD, today);
        const gaps = dates.slice(1).map((d, i) => daysBetween(dates[i], d));
        const avg = gaps.length ? Math.round(gaps.reduce((s, x) => s + x, 0) / gaps.length) : null;
        return { who, last: lastD, since, avg, soft: since < 5, safeOn: addDays(lastD, 5), nextAbout: avg ? addDays(lastD, avg) : null };
      });
      // population estimate: last recount (or founders) + added + births - sold - losses since
      let est = null, estFrom = "", berriedLast = null;
      const pop = mine.filter((l) => ["count", "added", "birth", "sale", "loss"].includes(l._d.type));
      const counts = mine.filter((l) => l._d.type === "count" && l._d.count != null);
      const base = counts.length ? counts[counts.length - 1] : null;
      if (base) {
        est = +base._d.count;
        estFrom = `recount ${pretty(base._d.date)}`;
        pop.filter((l) => l._d.sortKey > base._d.sortKey).forEach((l) => {
          const n = +l._d.count || 0; if (l._d.type === "added" || l._d.type === "birth") est += n; else if (l._d.type === "sale" || l._d.type === "loss") est -= n;
        });
      }
      const br = mine.filter((l) => ["berried", "birth"].includes(l._d.type)); if (br.length) berriedLast = br[br.length - 1]._d.date;
      let health = null;
      if (t.group === "Shrimp" && !t.planned) {
        const age = t.started ? daysBetween(t.started, today) : null;
        if (base && est != null && est < 5) health = { k: "gone", text: "Basically gone (<5 at last count)" };
        else if (berriedLast && daysBetween(berriedLast, today) <= 60) health = { k: "good", text: `Breeding (berried/young ${ago(berriedLast)})` };
        else if (berriedLast && (age == null || age > 60)) health = { k: "stalled", text: `Stalled? last berried ${ago(berriedLast)}` };
        else health = { k: "unknown", text: "Log Berried when you see berried females, and a Count during the rack move, to get thriving / stalled / gone flags." };
      }
      // equipment due dates
      const gear = (Array.isArray(t.equipmentList) ? t.equipmentList : []).map((g) => {
        const next = g.every && g.last ? addDays(g.last, +g.every) : null;
        const left = next ? daysBetween(today, next) : null;
        return { ...g, next, left, late: left != null && left < 0, due: left === 0 };
      });
      const gearDue = gear.filter((g) => g.late || g.due);
      const livestock = Array.isArray(t.livestock) ? t.livestock : [];
      // for sale: the line's count (recount estimate for shrimp, else the livestock count) minus what you keep
      let forSale = null;
      if (t.salePrice) {
        const item = livestock.find((x) => x.name === t.saleItem) || livestock[0];
        const have = t.group === "Shrimp" ? est : item && item.count != null ? +item.count : null;
        forSale = { item: item ? item.name : t.name, have, avail: have == null ? null : Math.max(have - (+t.keepMin || 0), 0) };
      }
      return { ...t, logs: mine, lastWc, lastFilter, status, statusText, nextWc, moltInfo, est, estFrom, berriedLast, health, gear, gearDue, livestock, forSale };
    });
    const sales = logs.filter((l) => l._d.type === "sale" && l._d.price != null);
    const spend = logs.filter((l) => (l._d.type === "expense" || l._d.type === "added") && l._d.price != null && l._d.price !== "");
    const ym = today.slice(0, 7), y = today.slice(0, 4);
    const sum = (arr) => arr.reduce((s, l) => s + (+l._d.price || 0), 0);
    const month = sales.filter((l) => (l._d.date || "").startsWith(ym)), year = sales.filter((l) => (l._d.date || "").startsWith(y));
    const spendYear = spend.filter((l) => (l._d.date || "").startsWith(y));
    const byCat = {}; year.forEach((l) => { const c = l._d.cat || "Other"; byCat[c] = (byCat[c] || 0) + (+l._d.price || 0); });
    return { tanks, logs, sales, spend, money: { month: sum(month), year: sum(year), byCat, n: year.length, spentYear: sum(spendYear), spentMonth: sum(spend.filter((l) => (l._d.date || "").startsWith(ym))) } };
  }
  _editFields(d) {
    const f = [["date", "Date"], ["tankId", "Tank", "select"], ["type", "What happened", "select"]];
    (F_FIELDS[d.type] || []).forEach((k) => f.push([k, (F_PH_BY[d.type] && F_PH_BY[d.type][k]) || (k === "cat" ? "Category" : F_PH[k]), k === "cat" ? "select" : ["count", "pct", "price"].includes(k) ? "num" : ""]));
    f.push(["note", "Note"]);
    return f;
  }
  _editOptions(k) {
    if (k === "type") return Object.keys(F_LABEL).map((t) => [t, F_LABEL[t]]);
    if (k === "cat") return [...new Set(CATS.concat(EXP_CATS))].map((c) => [c, c]);
    if (k === "tankId") return [["", "General (no tank)"]].concat(this._items(F_TANKS).map((t) => [parse(t.description).id, t.summary]).sort((a, b) => a[1].localeCompare(b[1])));
    return [];
  }
  _summaryFor(d) {
    const t = this._items(F_TANKS).find((x) => parse(x.description).id === d.tankId);
    if (!d.tankId) delete d.tankId;
    let out = `${d.date} · ${t ? t.summary : "General"} · ${F_LABEL[d.type] || d.type}`;
    if (d.what) out += ` · ${d.what}`;
    if (d.count) out += ` · ${d.count}`;
    if (d.pct) out += ` · ${d.pct}%`;
    if (d.price != null && d.price !== "") out += ` · $${+(+d.price).toFixed(2)}`;
    return out;
  }
  _logLine(l, tanksById, hideTank) {
    const d = l._d; const t = tanksById[d.tankId];
    const bits = [pretty(d.date).replace(/^\w+, /, "")];
    if (!hideTank) bits.push(t ? t.name : "General");
    bits.push(F_LABEL[d.type] || d.type);
    if (d.what) bits.push(d.what);
    if (d.count) bits.push(`${d.count}`);
    if (d.pct) bits.push(`${d.pct}%`);
    if (d.price != null && d.price !== "") bits.push(fmt$(d.price));
    if (d.buyer) bits.push(`→ ${d.buyer}`);
    return bits.join(" · ");
  }
  _fishLogList(logs, tanksById, hideTank) {
    if (!logs.length) return `<div class="muted">Nothing logged yet.</div>`;
    return logs.map((l) => { const conf = this._state.confirmDel === l.uid;
      if (this._state.editLog === l.uid) return this._editLogHtml(l);
      return `<div class="logline"><div><div>${esc(this._logLine(l, tanksById, hideTank))}</div>${l._d.note ? `<div class="muted small">${esc(l._d.note)}</div>` : ""}</div>
        ${this._lineBtns(F_LOG, l, conf)}</div>`; }).join("");
  }
  _salesHtml(sales, spend, tanksById) {
    const byLine = {}, byBuyer = {};
    const lineOf = (key) => (byLine[key] = byLine[key] || { rev: 0, n: 0, cnt: 0, first: "9999", last: "", spent: 0 });
    spend.forEach((l) => { const t = tanksById[l._d.tankId]; lineOf(t ? t.name : "General (not tied to a tank)").spent += +l._d.price || 0; });
    sales.forEach((l) => {
      const d = l._d, t = tanksById[d.tankId];
      const key = t ? t.name : (d.cat ? `${d.cat} (no tank)` : "Other");
      const x = lineOf(key); x.rev += +d.price || 0; x.n++; x.cnt += +d.count || 0; if (d.date < x.first) x.first = d.date; if (d.date > x.last) x.last = d.date;
      if (d.buyer || (d.note && /facebook|auction/i.test(d.note))) {
        const b = (d.buyer || d.note).replace(/\s*-\s*facebook/i, "").split(" (")[0].trim();
        const y = (byBuyer[b] = byBuyer[b] || { rev: 0, n: 0, last: "", what: new Set() }); y.rev += +d.price || 0; y.n++; if (d.date > y.last) y.last = d.date; y.what.add(t ? t.name : (d.what || d.cat || ""));
      }
    });
    const net = (v) => v.rev - v.spent;
    const lines = Object.entries(byLine).sort((a, b) => net(b[1]) - net(a[1])).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${v.n ? `${fmt$(v.rev)} in · ${v.cnt ? `${v.cnt} sold · ${fmt$(v.rev / v.cnt)} each` : `${v.n} sale${v.n > 1 ? "s" : ""}`}` : "No sales yet"}${v.spent ? `<br>${fmt$(v.spent)} spent · <b class="${net(v) >= 0 ? "pos" : "neg"}">${net(v) >= 0 ? "+" : "−"}${fmt$(Math.abs(net(v)))} net</b>` : ""}${v.n ? `<br><span class="muted small">${v.first === v.last ? pretty(v.first).replace(/^\w+, /, "") : `${pretty(v.first).replace(/^\w+, /, "")} – ${pretty(v.last).replace(/^\w+, /, "")}`}</span>` : ""}</span></div>`).join("");
    const buyers = Object.entries(byBuyer).sort((a, b) => b[1].rev - a[1].rev).map(([k, v]) => `<div class="kv"><span>${esc(k)}${v.n > 1 ? ` <span class="badge">repeat ×${v.n}</span>` : ""}</span><span>${fmt$(v.rev)} · last ${pretty(v.last).replace(/^\w+, /, "")}<br><span class="muted small">${esc([...v.what].filter(Boolean).join(", "))}</span></span></div>`).join("");
    const total = sales.reduce((s, l) => s + (+l._d.price || 0), 0), spent = spend.reduce((s, l) => s + (+l._d.price || 0), 0);
    const spendList = spend.slice().sort((a, b) => (b._d.sortKey || 0) - (a._d.sortKey || 0));
    const all = sales.slice().sort((a, b) => (b._d.sortKey || 0) - (a._d.sortKey || 0));
    let lastMonth = "";
    const list = all.map((l) => {
      const mo = new Date(dnum(l._d.date)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
      const head = mo !== lastMonth ? `<div class="sect">${esc(mo)} · ${fmt$(all.filter((x) => (x._d.date || "").slice(0, 7) === l._d.date.slice(0, 7)).reduce((s, x) => s + (+x._d.price || 0), 0))}</div>` : "";
      lastMonth = mo;
      return head + this._fishLogList([l], tanksById, false);
    }).join("");
    return `<div class="overlay" id="ov"><div class="modal"><div class="mhead"><div class="mtitle">Money</div><button class="x" id="close">✕</button></div>
      <div class="kv"><span>All time in</span><span>${fmt$(total)} from ${sales.length} sales</span></div>
      <div class="kv"><span>All time spent</span><span>${fmt$(spent)} on stock & supplies</span></div>
      <div class="kv"><span>Net</span><span><b class="${total - spent >= 0 ? "pos" : "neg"}">${total - spent >= 0 ? "+" : "−"}${fmt$(Math.abs(total - spent))}</b></span></div>
      <div class="sect2"><span>Every Sale</span></div>${list || `<div class="muted">No sales yet.</div>`}
      <div class="sect">By Tank / Line (in, spent, net)</div>${lines || `<div class="muted">No sales yet.</div>`}
      <div class="sect">Spending by Category</div>${Object.entries(spend.reduce((m, l) => { const c = l._d.type === "added" ? (l._d.cat || "Livestock") : (l._d.cat || "Other"); m[c] = (m[c] || 0) + (+l._d.price || 0); return m; }, {})).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="kv"><span>${esc(c)}</span><span>${fmt$(v)}</span></div>`).join("") || `<div class="muted">No purchases logged yet.</div>`}
      <details open><summary class="sect">Every Purchase (${spendList.length})</summary>${this._fishLogList(spendList, tanksById, false)}</details>
      <div class="sect">Buyers</div>${buyers || `<div class="muted">No buyers logged yet.</div>`}
    </div></div>`;
  }
  _editTankHtml(t) {
    const v = (k) => esc(t[k] ?? "");
    const inp = (id, label, ph) => `<label>${label}<input id="ed_${id}" value="${v(id)}" placeholder="${esc(ph || "")}"></label>`;
    const ta = (id, label, rows) => `<label>${label}<textarea id="ed_${id}" rows="${rows || 3}">${v(id)}</textarea></label>`;
    return `<div class="overlay" id="ov"><div class="modal"><div class="mhead"><div class="mtitle">Edit ${esc(t.name)}</div><button class="x" id="close">✕</button></div>
      ${inp("name", "Name")}<div class="row2">${inp("size", "Size")}<label>Group<select id="ed_group">${F_GROUPS.map((g) => `<option ${g === (t.group || "Other") ? "selected" : ""}>${g}</option>`).join("")}</select></label></div>
      <div class="row2"><label>Water change every (days, 0 = only as needed)<input id="ed_wcDays" inputmode="numeric" value="${v("wcDays")}"></label>${inp("founders", "Founders")}</div>
      ${inp("line", "Line")}<div class="row2">${inp("started", "Started (YYYY-MM-DD or YYYY-MM)")}${inp("startedNote", "Start note")}</div>
      <label>Livestock (one per line: Name: count, ? if unknown)<textarea id="ed_livestockTxt" rows="${Math.max(3, t.livestock.length + 1)}">${esc(t.livestock.map((x) => `${x.name}: ${x.count == null ? "?" : x.count}`).join("\n"))}</textarea></label>
      <label>Equipment to maintain (one per line: Name | kind | clean every N days)<textarea id="ed_gearTxt" rows="${Math.max(3, t.gear.length + 1)}" placeholder="FX6 | canister | 60">${esc(t.gear.map((g) => `${g.name} | ${g.kind || "other"} | ${g.every || ""}`).join("\n"))}</textarea></label>
      <div class="muted small">Kinds: ${GEAR_KINDS.join(", ")}. Leave days blank to use the default (canister 60, HOB 30, sponge 90, CO2 30, chiller 90).</div>
      <div class="sect">For Sale</div>
      <div class="row2">${inp("salePrice", "Price each ($)", "e.g. 2")}${inp("saleBulk", "Bulk deal", "e.g. 10 for $15")}</div>
      <div class="row2"><label>What you sell<select id="ed_saleItem">${t.livestock.map((x) => `<option ${x.name === t.saleItem ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>${inp("keepMin", "Always keep (min)", "e.g. 30")}</div>
      ${ta("stock", "Stock notes", 2)}${ta("equipment", "Equipment notes", 2)}${ta("lights", "Lights", 2)}${ta("plants", "Plants", 3)}${ta("notes", "Notes", 5)}
      <label class="chk"><input type="checkbox" id="ed_planned" ${t.planned ? "checked" : ""}> Planned (not set up yet)</label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave">Save</button></div>
    </div></div>`;
  }
  async _saveTank(t) {
    const r = this.shadowRoot, s = this._state;
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const fields = {}; ["name", "size", "group", "line", "started", "startedNote", "stock", "equipment", "lights", "plants", "notes", "saleBulk", "saleItem"].forEach((k) => { fields[k] = g(`ed_${k}`); });
    // livestock lines
    const ls = [];
    for (const line of g("ed_livestockTxt").split("\n").map((x) => x.trim()).filter(Boolean)) {
      const m = /^(.*?)(?:\s*[:×x]\s*(\d+|\?))?$/.exec(line);
      const name = (m && m[1] ? m[1] : line).trim(); if (!name) continue;
      ls.push({ name, count: m && m[2] && m[2] !== "?" ? +m[2] : null });
    }
    fields.livestock = ls;
    // equipment lines, keeping the last-cleaned date for names that stay
    const gear = [];
    for (const line of g("ed_gearTxt").split("\n").map((x) => x.trim()).filter(Boolean)) {
      const [name, kind0, days] = line.split("|").map((x) => (x || "").trim());
      if (!name) continue;
      const kind = GEAR_KINDS.includes((kind0 || "").toLowerCase()) ? kind0.toLowerCase() : "other";
      if (days && !/^\d+$/.test(days)) { this._toast(`Days for ${name} must be a whole number`); return; }
      const prev = t.gear.find((x) => x.name.toLowerCase() === name.toLowerCase());
      gear.push({ name, kind, every: days ? +days : (GEAR_DAYS[kind] || null), last: prev ? prev.last || null : null });
    }
    fields.equipmentList = gear;
    const sp = g("ed_salePrice").replace("$", ""), km = g("ed_keepMin");
    if (sp && !/^\d+(\.\d+)?$/.test(sp)) { this._toast("Price each must be a number"); return; }
    if (km && !/^\d+$/.test(km)) { this._toast("Keep minimum must be a whole number"); return; }
    fields.salePrice = sp ? +sp : ""; fields.keepMin = km ? +km : "";
    if (!fields.name) { this._toast("Give it a name"); return; }
    const wc = g("ed_wcDays"); if (wc && !/^\d+$/.test(wc)) { this._toast("Water change interval must be whole days"); return; }
    fields.wcDays = wc ? +wc : 30;
    const fo = g("ed_founders"); if (fo && !/^\d+$/.test(fo)) { this._toast("Founders must be a number"); return; }
    fields.founders = fo ? +fo : "";
    const ch = this._diff({ ...t, livestock: t.livestock, equipmentList: t.equipmentList || [] }, fields);
    const planned = !!r.getElementById("ed_planned")?.checked; if (planned !== !!t.planned) ch.planned = planned;
    if (!Object.keys(ch).length) { s.editing = null; this._render(); return; }
    const res = await this._script("fish_tank_update", { tank: t.id, changes: ch });
    if (res.ok) { this._toast(`✅ ${res.summary}`); s.editing = null; } else this._toast(`⚠️ Not saved: ${res.error}`);
    this._render();
  }
  _tile(t) {
    const soft = t.moltInfo.filter((m) => m.soft);
    return `<button class="tile st-${t.status}" data-open="${esc(t.uid)}">
      <div class="tname">${esc(t.name)}</div>${this._show("size") ? `<div class="tsub">${esc(t.size || "")}</div>` : ""}
      ${this._show("status") ? `<div class="tstat">${esc(t.statusText)}</div>` : ""}
      ${t.lastWc && !t.planned && this._show("lastwc") ? `<div class="tsub">Last WC ${esc(ago(t.lastWc._d.date))}${t.lastWc._d.pct ? ` · ${t.lastWc._d.pct}%` : ""}</div>` : ""}
      ${t.started && this._show("since") ? `<div class="tsub">Since ${esc(sinceTxt(t.started).replace(/ \(.*\)$/, ""))}</div>` : ""}
      ${t.group === "Shrimp" && !t.planned && this._show("count") ? `<div class="tsub">${t.est != null ? `≈${Math.max(t.est, 0)} shrimp` : "Not counted yet"}</div>` : ""}
      ${!this._show("alerts") ? "" : `${t.gearDue.length && !t.planned ? `<div class="badge warn">🧽 ${esc(t.gearDue.map((g) => g.name).join(", "))} ${t.gearDue.some((g) => g.late) ? "overdue" : "due"}</div>` : ""}
      ${t.health && ["gone", "stalled"].includes(t.health.k) ? `<div class="badge warn">${esc(t.health.text)}</div>` : t.health && t.health.k === "good" ? `<div class="badge">🥚 Breeding</div>` : ""}
      ${soft.map((m) => `<div class="badge warn">🦐 ${esc(m.who)} molted ${esc(ago(m.last))}</div>`).join("")}`}
    </button>`;
  }
  _render() {
    if (!this.shadowRoot) return;
    const snap = this._snapshot();
    const s = this._state;
    const { tanks, logs, sales, spend, money } = this._model();
    const tanksById = {}; tanks.forEach((t) => { tanksById[t.id] = t; });
    const live = tanks.filter((t) => !t.planned), planned = tanks.filter((t) => t.planned);
    const dueN = live.filter((t) => t.status === "late" || t.status === "due").length;
    const groups = F_GROUPS.concat([...new Set(live.map((t) => t.group).filter((g) => !F_GROUPS.includes(g)))]);
    const body = groups.map((g) => {
      const ts = live.filter((t) => (t.group || "Other") === g).sort((a, b) => (+a.order || 99) - (+b.order || 99));
      if (!ts.length) return "";
      return `<div class="sect2"><span>${esc(g)}</span></div><div class="grid">${ts.map((t) => this._tile(t)).join("")}</div>`;
    }).join("");
    const plannedHtml = planned.length ? `<div class="sect2"><span>Planned</span></div><div class="grid">${planned.map((t) => this._tile(t)).join("")}</div>` : "";
    const moneyHtml = `<button class="money" id="salesopen"><div><div class="muted small">This month</div><div class="big">${fmt$(money.month)}</div></div><div><div class="muted small">This year</div><div class="big">${fmt$(money.year)}</div></div>
      <div><div class="muted small">Spent this year</div><div class="big">${fmt$(money.spentYear)}</div></div><div><div class="muted small">Net this year</div><div class="big ${money.year - money.spentYear >= 0 ? "pos" : "neg"}">${money.year - money.spentYear >= 0 ? "+" : "−"}${fmt$(Math.abs(money.year - money.spentYear))}</div></div>
      <div class="muted small">${Object.entries(money.byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `${esc(c)} ${fmt$(v)}`).join(" · ")}<br>Tap for sales, purchases & net by tank ›</div></button>`;

    let modal = "";
    const t = s.open && tanks.find((x) => x.uid === s.open);
    const general = s.modal === "sale" || s.modal === "buy", buying = s.modal === "buy";
    if (s.modal === "sales") modal = this._salesHtml(sales, spend, tanksById);
    else if (t && s.editing === t.uid) modal = this._editTankHtml(t);
    else if (t || general) {
      const ev = buying ? "expense" : general ? "sale" : (s.ev || "note");
      const busy = s.busy === (t ? t.uid : "general");
      const fields = F_FIELDS[ev] || [];
      const ph = (f) => (F_PH_BY[ev] && F_PH_BY[ev][f]) || F_PH[f];
      const fieldHtml = (buying ? `<label>For which tank<select id="f_tank"><option value="">General (no tank)</option>${tanks.slice().sort((a, b) => a.name.localeCompare(b.name)).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</select></label>` : "") + fields.map((f) => f === "cat" ? `<select id="f_cat">${(ev === "expense" ? EXP_CATS : CATS).map((c) => `<option ${c === (t && t.group === "Shrimp" ? "Shrimp" : t ? "Fish" : ev === "expense" ? "Supplies" : "Other") ? "selected" : ""}>${c}</option>`).join("")}</select>`
        : `<input id="f_${f}" ${["count", "pct", "price"].includes(f) ? 'inputmode="decimal"' : ""} ${f === "what" && t ? 'list="whatlist"' : ""} placeholder="${esc(ph(f))}">`).join("")
        + (t ? `<datalist id="whatlist">${(ev === "filter" ? t.gear.map((g) => g.name) : t.livestock.map((x) => x.name)).map((n) => `<option value="${esc(n)}">`).join("")}</datalist>` : "");
      const form = `${general ? "" : `<select id="ev">${Object.keys(F_LABEL).map((k) => `<option value="${k}" ${k === ev ? "selected" : ""}>${F_LABEL[k]}</option>`).join("")}</select>`}
        ${fieldHtml}<input id="fnote" placeholder="Note${ev === "note" ? "" : " (optional)"}"><input id="fdate" type="date" value="${todayStr()}">
        <button class="primary wide" id="logbtn" ${busy ? "disabled" : ""}>Log It</button>`;
      if (general) {
        modal = buying ? `<div class="overlay" id="ov"><div class="modal small"><div class="mhead"><div class="mtitle">Log a Purchase</div><button class="x" id="close">✕</button></div>
          <div class="muted small">Livestock, plants, food, filters, meds: anything you paid for. Enter the total paid including shipping and tax. Livestock that arrived goes in as Added on its tank instead (with the price) so counts update.</div>${form}</div></div>`
          : `<div class="overlay" id="ov"><div class="modal small"><div class="mhead"><div class="mtitle">Log a Sale</div><button class="x" id="close">✕</button></div>
          <div class="muted small">For sales not tied to one tank (auction lots, equipment). Tank sales: open the tank.</div>${form}</div></div>`;
      } else {
        const info = [["Stock notes", t.stock], ["Equipment notes", t.equipment], ["Lights", t.lights], ["Plants", t.plants], ["Line", t.line], ["Founders", t.founders], ["Water changes", String(t.wcDays) === "0" ? "Only as needed (no schedule)" : `every ${t.wcDays || 30} days`]]
          .filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("");
        const recent = t.logs.slice().reverse().slice(0, 12);
        const molters = t.moltInfo.map((m) => m.who);
        const moltHtml = t.moltInfo.map((m) => `<div class="kv"><span>🦐 ${esc(m.who)}</span><span>Molted ${pretty(m.last)} (${ago(m.last)})${m.avg ? ` · ~${m.avg}-day cycle, next ≈ ${pretty(m.nextAbout)}` : ""}${m.soft ? `<br><b>🚫 Don't net until ${pretty(m.safeOn)}</b>` : ""}</span></div>`).join("");
        const popHtml = t.group === "Shrimp" && !t.planned ? (t.est != null ? `<div class="kv"><span>Estimate</span><span>≈${Math.max(t.est, 0)} (from ${esc(t.estFrom)}, plus added/born, minus sold/lost)${t.health ? `<br>${esc(t.health.text)}` : ""}</span></div><div class="muted small">Unlogged breeding isn't counted: log a Count now and then to reset it.</div>`
          : `<div class="kv"><span>Estimate</span><span>Not counted yet: log a Count during the rack move${t.health && t.health.k !== "unknown" ? `<br>${esc(t.health.text)}` : ""}</span></div>`) : "";
        const lsHtml = t.livestock.length ? t.livestock.map((x) => `<div class="kv"><span>${esc(x.name)}</span><span>${x.count == null ? `<span class="muted">not counted</span>` : x.count}</span></div>`).join("") + `<div class="muted small">Sales, losses, additions and counts logged with a matching name update these. ✏️ Edit tank to fix one.</div>` : `<div class="muted small">No livestock listed. ✏️ Edit tank to add.</div>`;
        const gearHtml = t.gear.map((g) => `<div class="kv gear"><span>${esc(g.name)}<br><span class="muted small">${esc(g.kind || "")}${g.every ? ` · every ${g.every}d` : ""}</span></span><span>${g.last ? `Cleaned ${esc(ago(g.last))}` : `<span class="muted">Never logged</span>`}${g.next ? `<br><span class="${g.late ? "neg" : g.due ? "warnc" : "muted"} small">${g.late ? `Overdue ${-g.left}d` : g.due ? "Due today" : `Due in ${g.left}d`}</span>` : ""}
          ${g.every ? `<br><button class="primary small" data-gear="${esc(g.name)}" ${busy ? "disabled" : ""}>✓ Cleaned</button>` : ""}</span></div>`).join("");
        const saleHtml = t.forSale ? `<div class="kv"><span>For sale</span><span>${esc(t.forSale.item)} · ${fmt$(t.salePrice)} each${t.saleBulk ? ` · ${esc(t.saleBulk)}` : ""}<br>${t.forSale.avail == null ? `<span class="muted">Not counted yet</span>` : `${t.forSale.avail} available (keeping ${+t.keepMin || 0})`}</span></div>` : "";
        modal = `<div class="overlay" id="ov"><div class="modal"><div class="mhead"><div class="mtitle">${esc(t.name)}</div><button class="x" id="close">✕</button></div>
          <div class="muted">${esc(t.statusText)}${t.nextWc ? ` · next ${pretty(t.nextWc)}` : ""}</div>
          ${t.planned ? "" : `<div class="quick">${[20, 30, 50].map((p) => `<button class="qb" data-wc="${p}" ${busy ? "disabled" : ""}>💧 ${p}% WC</button>`).join("")}</div>
          <div class="quick"><button class="qb" data-ft="filter" ${busy ? "disabled" : ""}>🧽 Filter Clean</button><button class="qb" data-ft="trim" ${busy ? "disabled" : ""}>✂️ Trim</button><button class="qb" data-ft="dose" ${busy ? "disabled" : ""}>🧪 Dosed</button>
            ${molters.map((w) => `<button class="qb" data-molt="${esc(w)}" ${busy ? "disabled" : ""}>🦐 ${esc(w)} Molted</button>`).join("")}</div>`}
          <div class="kv"><span>Last water change</span><span>${t.lastWc ? `${pretty(t.lastWc._d.date)}${t.lastWc._d.pct ? ` · ${t.lastWc._d.pct}%` : ""}` : "—"}</span></div>
          <div class="kv"><span>Last filter clean</span><span>${t.lastFilter ? `${pretty(t.lastFilter._d.date)}${t.lastFilter._d.what ? ` · ${esc(t.lastFilter._d.what)}` : ""}` : "—"}</span></div>
          <div class="kv"><span>Started</span><span>${t.started ? `${esc(sinceTxt(t.started))}${t.startedNote ? `<br><span class="muted small">${esc(t.startedNote)}</span>` : ""}` : `<span class="muted">Not recorded (✏️ Edit tank to add)</span>`}</span></div>
          ${popHtml}${moltHtml}${saleHtml}
          <div class="sect">Livestock</div>${lsHtml}
          ${t.gear.length ? `<div class="sect">Equipment</div>${gearHtml}` : ""}
          <div class="sect">Log Something</div>${form}
          <div class="sect">Recent</div>${this._fishLogList(recent, tanksById, true)}
          <details><summary class="sect">Tank Details</summary>${info}${t.notes ? `<div class="notes">${esc(t.notes)}</div>` : ""}</details>
          <div class="foot"><button class="link" id="editbtn">✏️ Edit tank</button></div>
        </div></div>`;
      }
    }
    const generalSales = logs.filter((l) => !l._d.tankId).slice().reverse().slice(0, 6);
    this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}</style><ha-card>
      <div class="head"><div><div class="title">🐟 ${esc(this._lbl("title", "Fish Room"))}</div><div class="big">${dueN ? `${dueN} tank${dueN > 1 ? "s" : ""} due for a water change` : "All water changes current"}</div><div class="muted">${esc(this._lbl("subtitle", `${live.length} tanks${planned.length ? ` + ${planned.length} planned` : ""}. Tap one to log or see its setup.`))}</div></div>
      <div class="hbtns"><button class="primary alt" id="buyopen">${esc(this._lbl("purchase", "🧾 Log a Purchase"))}</button><button class="primary alt" id="saleopen">${esc(this._lbl("sale", "💵 Log a Sale"))}</button></div></div>
      ${this._askHtml("Log or ask anything…")}
      ${this._sections([["money", moneyHtml], ["forsale", this._forSaleHtml(tanks)], ["groups", body], ["planned", plannedHtml], ["general", generalSales.length ? `<div class="sect2"><span>Sales Not Tied to a Tank</span></div>${this._fishLogList(generalSales, tanksById, true)}` : ""]])}
      ${this._undoHtml()}
    </ha-card>${modal}`;
    this._restore(snap);
    this._bind(t);
  }
  _forSaleHtml(tanks) {
    const fs = tanks.filter((t) => t.forSale && !t.planned);
    if (!fs.length) return `<div class="muted small" style="margin:8px 0">For-sale list: set a price on a tank (✏️ Edit tank → For Sale) to list it here with a copy-ready post.</div>`;
    return `<div class="sect2"><span>${esc(this._lbl("forsale", "🏷️ For Sale"))}</span><button class="primary small" id="copypost">📋 Copy Post</button></div>
      ${fs.map((t) => `<div class="kv"><span>${esc(t.name)}</span><span>${t.forSale.avail == null ? `<span class="muted">Not counted yet</span>` : `<b>${t.forSale.avail}</b> available`} · ${fmt$(t.salePrice)} ea${t.saleBulk ? ` · ${esc(t.saleBulk)}` : ""}</span></div>`).join("")}
      ${this._state.postText ? `<textarea rows="6" readonly>${esc(this._state.postText)}</textarea>` : ""}`;
  }
  _postText() {
    const { tanks } = this._model();
    const rows = tanks.filter((t) => t.forSale && !t.planned && t.forSale.avail).map((t) => `• ${t.forSale.item === t.name ? t.name : `${t.forSale.item} (${t.name})`}: ${t.forSale.avail} available, ${fmt$(t.salePrice)} each${t.saleBulk ? `, ${t.saleBulk}` : ""}`);
    if (!rows.length) return "";
    return `Available now:\n${rows.join("\n")}\n\nLocal pickup. Message me to reserve.`;
  }
  async _copyPost() {
    const text = this._postText();
    if (!text) { this._toast("Nothing counted as available yet: log a Count on the tanks you sell from"); return; }
    try { await navigator.clipboard.writeText(text); this._toast("✅ Post copied. Paste it into Facebook."); }
    catch (e) { this._state.postText = text; this._toast("⚠️ Couldn't copy automatically: the text is shown below to copy by hand"); this._render(); }
  }
  _bind(t) {
    const r = this.shadowRoot, s = this._state;
    this._bindCommon("fish_assistant");
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { open: el.dataset.open, modal: null, ev: "note", confirmDel: null, editing: null }); this._render(); }));
    r.getElementById("saleopen")?.addEventListener("click", () => { s.modal = "sale"; s.open = null; this._render(); });
    r.getElementById("buyopen")?.addEventListener("click", () => { s.modal = "buy"; s.open = null; this._render(); });
    r.getElementById("salesopen")?.addEventListener("click", () => { s.modal = "sales"; s.open = null; this._render(); });
    r.getElementById("ev")?.addEventListener("change", (e) => { s.ev = e.target.value; this._render(); });
    r.getElementById("editbtn")?.addEventListener("click", () => { s.editing = t.uid; this._render(); });
    r.getElementById("edcancel")?.addEventListener("click", () => { s.editing = null; this._render(); });
    r.getElementById("edsave")?.addEventListener("click", () => this._saveTank(t));
    const key = t ? t.uid : "general";
    const base = t ? { tank: t.id } : {};
    r.querySelectorAll("[data-wc]").forEach((el) => el.addEventListener("click", () => this._logVia("fish_log", { ...base, type: "wc", pct: +el.dataset.wc }, key, F_LOG)));
    r.querySelectorAll("[data-ft]").forEach((el) => el.addEventListener("click", () => this._logVia("fish_log", { ...base, type: el.dataset.ft }, key, F_LOG)));
    r.querySelectorAll("[data-gear]").forEach((el) => el.addEventListener("click", () => this._logVia("fish_log", { ...base, type: "filter", what: el.dataset.gear }, key, F_LOG)));
    r.getElementById("copypost")?.addEventListener("click", () => this._copyPost());
    r.querySelectorAll("[data-molt]").forEach((el) => el.addEventListener("click", () => this._logVia("fish_log", { ...base, type: "molt", what: el.dataset.molt }, key, F_LOG)));
    r.getElementById("logbtn")?.addEventListener("click", async () => {
      const v = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
      const ev = s.modal === "buy" ? "expense" : s.modal === "sale" ? "sale" : (s.ev || "note");
      const d = { ...base, type: ev };
      if (s.modal === "buy" && v("f_tank")) d.tank = v("f_tank");
      for (const f of F_FIELDS[ev] || []) {
        const val = v(`f_${f}`); if (!val) continue;
        if (["count", "pct", "price"].includes(f)) { const n = val.replace("$", ""); if (!/^\d+(\.\d+)?$/.test(n)) { this._toast(`${F_PH[f]} must be a number`); return; } d[f] = +n; }
        else d[f] = val;
      }
      const note = v("fnote"); if (note) d.note = note;
      if (ev === "note" && !note) { this._toast("Type the note first"); return; }
      if (ev === "wc" && d.pct == null) { this._toast("Enter the percent changed"); return; }
      if ((ev === "sale" || ev === "expense") && d.price == null) { this._toast("Enter the price"); return; }
      if (ev === "expense" && !d.what) { this._toast("Say what you bought"); return; }
      if (ev === "count" && d.count == null) { this._toast("Enter the count"); return; }
      if (ev === "molt" && !d.what) { this._toast("Say who molted"); return; }
      const dt = v("fdate"); if (dt && dt !== todayStr()) d.date = dt;
      if (await this._logVia("fish_log", d, key, F_LOG)) {
        r.querySelectorAll("input:not([type=date])").forEach((el) => { el.value = ""; });
        if (s.modal === "sale" || s.modal === "buy") { s.modal = null; this._render(); }
      }
    });
  }
}

const STYLE = `
ha-card { padding: 16px; }
.head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
.title { font-size: 1.5em; font-weight: 700; }
.big { font-size: 1.15em; font-weight: 600; margin-top: 2px; }
.muted { color: var(--secondary-text-color); font-size: .9em; }
.small { font-size: .8em; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 10px; }
.tile { text-align: left; border: 1px solid var(--divider-color); border-left: 5px solid var(--divider-color); border-radius: 12px; padding: 10px 12px; background: var(--card-background-color); color: var(--primary-text-color); cursor: pointer; font: inherit; }
.tile:active { transform: scale(.98); }
.st-ok { border-left-color: var(--success-color, #43a047); }
.st-due { border-left-color: var(--warning-color, #ffa000); }
.st-late { border-left-color: var(--error-color, #db4437); }
.st-blue { border-left-color: #4f8bd6; }
.tname { font-weight: 700; font-size: 1.05em; }
.tstat { margin-top: 4px; font-size: .92em; font-weight: 600; }
.tsub { margin-top: 2px; font-size: .8em; color: var(--secondary-text-color); }
.sens { margin-top: 4px; font-size: .85em; }
.in { color: var(--success-color, #43a047); } .out { color: var(--warning-color, #ffa000); font-weight: 600; }
.badge { display: inline-block; margin-top: 4px; font-size: .75em; padding: 2px 6px; border-radius: 8px; background: var(--secondary-background-color); }
.badge.warn { background: rgba(255,160,0,.18); color: var(--warning-color, #ffa000); }
.banner { margin-top: 8px; padding: 8px 10px; border-radius: 10px; background: rgba(255,160,0,.15); color: var(--warning-color, #ffa000); font-weight: 600; }
button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); border: none; border-radius: 10px; padding: 10px 14px; font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
button.primary.alt { background: var(--secondary-background-color); color: var(--primary-text-color); border: 1px solid var(--divider-color); }
button.primary.small { padding: 6px 10px; font-size: .85em; }
button.primary:disabled, .qb:disabled { opacity: .5; }
button.wide { width: 100%; margin-top: 10px; }
.sect { margin: 16px 0 6px; font-weight: 700; text-transform: uppercase; font-size: .78em; letter-spacing: .06em; color: var(--secondary-text-color); cursor: default; }
details summary.sect { cursor: pointer; }
.sect2 { display: flex; justify-content: space-between; align-items: center; margin: 18px 0 8px; font-weight: 700; font-size: 1.05em; }
.kv { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; border-bottom: 1px solid var(--divider-color); font-size: .93em; }
.kv span:first-child { color: var(--secondary-text-color); white-space: nowrap; }
.kv span:last-child { text-align: right; }
.notes { margin-top: 10px; padding: 10px; border-radius: 10px; background: var(--secondary-background-color); white-space: pre-wrap; font-size: .9em; line-height: 1.4; }
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,.55); z-index: 999; display: flex; align-items: flex-start; justify-content: center; overflow-y: auto; padding: 24px 8px; }
.modal { background: var(--card-background-color, #1c1c1c); color: var(--primary-text-color); border-radius: 16px; padding: 16px; width: 100%; max-width: 560px; box-shadow: 0 8px 30px rgba(0,0,0,.4); }
.modal.small { max-width: 420px; }
.mhead { display: flex; justify-content: space-between; align-items: center; }
.mtitle { font-size: 1.35em; font-weight: 700; }
.x { background: none; border: none; color: var(--primary-text-color); font-size: 1.4em; cursor: pointer; padding: 4px 8px; }
.quick { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 8px; margin: 10px 0 4px; }
.qb { border: 1px solid var(--divider-color); border-radius: 10px; padding: 12px 4px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; font-weight: 600; cursor: pointer; }
select, input, textarea { width: 100%; box-sizing: border-box; padding: 10px; margin-top: 6px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; }
input[type=checkbox] { width: auto; margin: 0 6px 0 0; }
label { display: block; margin-top: 10px; font-size: .9em; }
label.chk { display: flex; align-items: center; }
.row2 { display: flex; gap: 8px; align-items: stretch; margin-top: 6px; }
.row2 > * { flex: 1; margin-top: 0; }
.row2 button { flex: 0 0 auto; }
.logline { display: flex; justify-content: space-between; gap: 8px; align-items: flex-start; padding: 6px 0; border-bottom: 1px solid var(--divider-color); font-size: .9em; }
.del { background: none; border: 1px solid transparent; color: var(--secondary-text-color); border-radius: 8px; cursor: pointer; padding: 2px 8px; font: inherit; white-space: nowrap; }
.del.on { color: var(--error-color, #db4437); border-color: var(--error-color, #db4437); font-weight: 600; }
.ask { display: flex; gap: 8px; align-items: stretch; margin-bottom: 10px; }
.ask textarea { flex: 1; margin-top: 0; resize: vertical; }
.answer { padding: 12px; border-radius: 12px; background: var(--secondary-background-color); margin-bottom: 12px; line-height: 1.4; }
.ahead { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.good { margin: 6px 0; font-weight: 600; color: var(--success-color, #43a047); }
.bad { margin: 6px 0; font-weight: 600; color: var(--warning-color, #ffa000); }
.fzgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }
.fz { display: flex; justify-content: space-between; gap: 8px; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: 12px; }
.fz.low { border-color: var(--warning-color, #ffa000); }
.fzn { font-size: 1.4em; font-weight: 700; text-align: right; }
.wchart { width: 100%; height: auto; display: block; margin-top: 4px; }
.hbtns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.foot { display: flex; justify-content: space-between; margin-top: 16px; }
.link { background: none; border: none; color: var(--primary-color); font: inherit; cursor: pointer; padding: 6px 0; }
.link.small { font-size: inherit; padding: 0; }
.link.danger { color: var(--error-color, #db4437); }
.st-planned { border-left-color: var(--secondary-text-color); border-style: dashed; }
.pos { color: var(--success-color, #43a047); } .neg { color: var(--error-color, #db4437); } .warnc { color: var(--warning-color, #ffa000); }
.seg { display: flex; gap: 6px; margin-top: 4px; }
.segb { flex: 1; border: 1px solid var(--divider-color); border-radius: 8px; padding: 6px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; }
.segb.on { background: var(--primary-color); color: var(--text-primary-color, #fff); border-color: var(--primary-color); }
.hist { width: 100%; height: 80px; margin-top: 4px; border-radius: 8px; background: var(--secondary-background-color); }
.logedit { padding: 10px; margin: 6px 0; border: 1px solid var(--primary-color); border-radius: 10px; }
.lbtns { display: flex; gap: 2px; flex: 0 0 auto; }
.kv.gear button { margin-top: 4px; }
button.money { width: 100%; text-align: left; background: var(--card-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; }
.money { display: flex; gap: 24px; align-items: flex-end; flex-wrap: wrap; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: 12px; margin-bottom: 4px; }
`;

// ---- Reptile Room: warm terrarium (basalt, sand, amber) ----
const R_THEME = `
:host { --t-ink: #efe6d6; --t-soft: #a9997f; --t-line: #3b3228; --t-accent: #e39b3f; --t-sand: #dcbc82; --t-ok: #93b46c; --t-warn: #e8a640; --t-late: #dc664d; }
ha-card { background: radial-gradient(120% 70% at 0% 0%, #33281c 0%, #1c1814 55%, #161310 100%); color: var(--t-ink); border: 1px solid var(--t-line); border-radius: 18px; padding: 20px; box-shadow: inset 0 1px 0 rgba(255,220,160,.06); }
.title { font-family: Georgia, "Iowan Old Style", "Palatino Linotype", serif; font-weight: 600; color: var(--t-sand); letter-spacing: .01em; }
.big { color: var(--t-ink); }
.muted, .tsub, .kv span:first-child { color: var(--t-soft); }
.sect { color: var(--t-accent); letter-spacing: .12em; }
.sect2 { color: var(--t-sand); font-family: Georgia, serif; font-weight: 600; border-bottom: 1px solid var(--t-line); padding-bottom: 6px; }
.tile { background: linear-gradient(165deg, #2b241c 0%, #201b16 100%); border: 1px solid var(--t-line); border-left: 4px solid var(--t-line); border-radius: 14px; color: var(--t-ink); box-shadow: 0 3px 12px rgba(0,0,0,.35); }
.tname { font-family: Georgia, serif; color: #f6ecdb; }
.st-ok { border-left-color: var(--t-ok); } .st-due { border-left-color: var(--t-warn); } .st-late { border-left-color: var(--t-late); } .st-blue { border-left-color: #6f9bd1; }
.in { color: var(--t-ok); } .out { color: var(--t-warn); }
.badge { background: #352c22; color: var(--t-sand); }
.badge.warn { background: rgba(232,166,64,.16); color: var(--t-warn); }
.banner { background: rgba(232,166,64,.14); color: var(--t-warn); }
button.primary { background: var(--t-accent); color: #1d1308; box-shadow: 0 2px 8px rgba(0,0,0,.3); }
button.primary.alt { background: rgba(220,188,130,.06); color: var(--t-sand); border: 1px solid #5a4934; box-shadow: none; }
.qb { background: #2a231c; color: var(--t-ink); border: 1px solid var(--t-line); }
.qb:active, .segb.on { background: var(--t-accent); color: #1d1308; border-color: var(--t-accent); }
.segb { background: #221d18; color: var(--t-ink); border-color: var(--t-line); }
.overlay { background: rgba(12,9,6,.65); backdrop-filter: blur(2px); }
.modal { background: linear-gradient(175deg, #2a2219 0%, #1b1713 100%); color: var(--t-ink); border: 1px solid #4a3c2b; border-radius: 18px; }
.mtitle { font-family: Georgia, serif; color: var(--t-sand); font-weight: 600; }
.msub { color: var(--t-soft); font-style: italic; margin-top: -2px; }
.x { color: var(--t-soft); }
select, input, textarea, .ask textarea { color-scheme: dark; background: #1a1612; color: var(--t-ink); border: 1px solid var(--t-line); }
select:focus, input:focus, textarea:focus { outline: none; border-color: var(--t-accent); }
.kv, .logline { border-bottom-color: #2e271f; }
.fz { background: linear-gradient(165deg, #251f19, #1d1915); border-color: var(--t-line); }
.fz.low { border-color: var(--t-warn); }
.fzn { color: var(--t-sand); }
.fzn .small { font-size: .5em; font-weight: 500; margin-top: 0; }
.answer, .notes { background: #231d17; border: 1px solid var(--t-line); }
.hist { background: #1a1612; }
.link { color: var(--t-sand); }
.logedit { border-color: var(--t-accent); }
button.money, .money { background: linear-gradient(165deg, #2a231c, #1f1a15); border: 1px solid var(--t-line); color: var(--t-ink); margin-top: 10px; }
.money .big { color: var(--t-sand); }
`;
// ---- Fish Room: deep water (navy, teal, aqua) ----
const F_THEME = `
:host { --t-ink: #e2f0f4; --t-soft: #8db0bd; --t-line: rgba(124,196,255,.16); --t-accent: #3fc8c0; --t-sky: #7cc4ff; --t-ok: #45cf9c; --t-warn: #f2b84b; --t-late: #ef6b6b; }
ha-card { background: radial-gradient(70% 45% at 85% 0%, rgba(124,196,255,.14), transparent 70%), radial-gradient(60% 40% at 10% 15%, rgba(63,200,192,.10), transparent 70%), linear-gradient(180deg, #0f2a38 0%, #0b1c26 50%, #08131a 100%); color: var(--t-ink); border: 1px solid #1d3b4a; border-radius: 18px; padding: 20px; }
.title { font-weight: 700; letter-spacing: .02em; background: linear-gradient(90deg, #8fe3dc, #7cc4ff); -webkit-background-clip: text; background-clip: text; color: transparent; }
.big { color: var(--t-ink); }
.muted, .tsub, .kv span:first-child { color: var(--t-soft); }
.sect { color: var(--t-accent); letter-spacing: .12em; }
.sect2 { color: #bfe6ee; border-bottom: 1px solid var(--t-line); padding-bottom: 6px; letter-spacing: .02em; }
.tile { background: linear-gradient(165deg, rgba(124,196,255,.07), rgba(255,255,255,.02)); border: 1px solid var(--t-line); border-left: 4px solid var(--t-line); border-radius: 14px; color: var(--t-ink); box-shadow: 0 3px 14px rgba(0,0,0,.35); }
.tname { color: #f1fbfd; }
.st-ok { border-left-color: var(--t-ok); } .st-due { border-left-color: var(--t-warn); } .st-late { border-left-color: var(--t-late); } .st-planned { border-left-color: #4b6b7a; border-style: dashed; }
.badge { background: rgba(124,196,255,.12); color: #bfe6ee; }
.badge.warn { background: rgba(242,184,75,.15); color: var(--t-warn); }
button.primary { background: linear-gradient(135deg, #3fc8c0, #3a9fd8); color: #04161c; box-shadow: 0 2px 10px rgba(0,0,0,.35); }
button.primary.alt { background: rgba(124,196,255,.08); color: #bfe6ee; border: 1px solid rgba(124,196,255,.28); box-shadow: none; }
.qb { background: rgba(124,196,255,.07); color: var(--t-ink); border: 1px solid var(--t-line); }
.qb:active { background: var(--t-accent); color: #04161c; }
.overlay { background: rgba(3,10,14,.7); backdrop-filter: blur(3px); }
.modal { background: linear-gradient(180deg, #11303f 0%, #0b1c26 100%); color: var(--t-ink); border: 1px solid #245065; border-radius: 18px; }
.mtitle { color: #bfe6ee; }
.x { color: var(--t-soft); }
select, input, textarea, .ask textarea { color-scheme: dark; background: #0a1820; color: var(--t-ink); border: 1px solid #1f3d4d; }
select:focus, input:focus, textarea:focus { outline: none; border-color: var(--t-accent); }
.kv, .logline { border-bottom-color: rgba(124,196,255,.10); }
button.money, .money { background: linear-gradient(135deg, rgba(63,200,192,.10), rgba(124,196,255,.05)); border: 1px solid var(--t-line); color: var(--t-ink); }
.money .big { color: #e9fbff; }
.pos { color: var(--t-ok); } .neg { color: var(--t-late); } .warnc { color: var(--t-warn); }
.answer, .notes { background: rgba(124,196,255,.06); border: 1px solid var(--t-line); }
.link { color: var(--t-sky); }
.logedit { border-color: var(--t-accent); }
`;

if (!customElements.get("reptile-room-card")) customElements.define("reptile-room-card", ReptileRoomCard);
if (!customElements.get("fish-room-card")) customElements.define("fish-room-card", FishRoomCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "reptile-room-card", name: "Reptile Room", description: "Animals, feeding, freezer" }, { type: "fish-room-card", name: "Fish Room", description: "Tanks, water changes, sales" });
})();
