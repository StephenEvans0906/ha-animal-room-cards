// Isopod Room card for Home Assistant: bins from todo.isopods, log to todo.isopod_log.
// Data per bin is JSON in the todo item's description (care card + status fields).
(() => {
const BINS = "todo.isopods";
const LOG = "todo.isopod_log";
const EVENTS = ["Count Update", "Sold", "Bought", "Traded", "Mancae Spotted", "Mold / Mites", "Split", "Loss", "Note"];
// which inputs each log type needs: [quantity placeholder, show price, note placeholder]
const FIELDS = {
  "Count Update": ["New count", false, ""],
  "Sold": ["How many", true, "Buyer (optional)"],
  "Bought": ["How many", true, "From (optional)"],
  "Traded": ["How many", false, "Traded for / with whom"],
  "Mancae Spotted": ["", false, "Note (optional)"],
  "Mold / Mites": ["", false, "What you saw / what you did"],
  "Split": ["", false, "Split into (optional)"],
  "Loss": ["How many (optional)", false, "Cause, if known"],
  "Note": ["", false, "Note"],
};
const CARE = [
  ["temperature", "🌡️", "Temperature"],
  ["mist_schedule", "🗓️", "Misting Schedule"],
  ["moisture", "💧", "Moisture"],
  ["ventilation", "🌬️", "Ventilation"],
  ["substrate", "🪵", "Substrate"],
  ["diet", "🥕", "Diet"],
  ["protein_calcium", "🍤", "Protein & Calcium"],
  ["watch_out", "⚠️", "Watch Out"],
];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const CUTE = ["🍄", "🌿", "🌙", "🔮", "🪨", "🕯️", "🪲", "🍂", "🌱", "🪵", "🦎", "🌘", "🪴", "🐍"];
const cute = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return CUTE[h % CUTE.length]; };
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };

class IsopodRoomCard extends HTMLElement {
  setConfig(config) { this._config = config || {}; }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: "full" }; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) { this._init(); }
  }

  connectedCallback() { if (this._hass && !this._subs) this._subscribe(); }
  disconnectedCallback() { (this._subs || []).forEach((p) => p.then((u) => u && u()).catch(() => {})); this._subs = null; }

  _init() {
    this._bins = []; this._log = []; this._open = null; this._adding = false; this._busy = {}; this._ev = EVENTS[0];
    this.attachShadow({ mode: "open" });
    this._subscribe();
    this._render();
  }

  _subscribe() {
    if (!this._hass || this._subs) return;
    const c = this._hass.connection;
    this._subs = [
      c.subscribeMessage((m) => { this._bins = m.items || []; this._render(); }, { type: "todo/item/subscribe", entity_id: BINS }),
      c.subscribeMessage((m) => { this._log = m.items || []; this._render(); }, { type: "todo/item/subscribe", entity_id: LOG }),
    ];
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 4000 }, bubbles: true, composed: true }));
  }

  async _call(domain, service, data, okMsg, failMsg) {
    try {
      await this._hass.callService(domain, service, data);
      if (okMsg) this._toast(okMsg);
      return true;
    } catch (e) {
      this._toast(`⚠️ ${failMsg || "Didn't save"}: ${e.message || e}`);
      return false;
    }
  }

  _binData(b) { return parse(b.description); }

  // ---------- sales + weekly history (parsed from the colony log) ----------
  _events() {
    const yr = new Date().getFullYear();
    return this._log.map((l) => {
      const j = parse(l.description);
      if (j.type === "week") return { week: j.week, done: j.done || [], missed: j.missed || [] };
      if (j.type === "event") return { date: j.date || "", species: j.species, event: j.event, qty: parseInt(j.qty, 10) || 0, price: +String(j.price || "").replace("$", "") || 0, note: j.note || "" };
      const m = /^(\w{3} \d{1,2}) · (.+?) · (Sold|Bought|Traded)(?: ~?(\d+))?(?: · \$([\d.]+))?(?: · (.*))?$/.exec(l.summary || "");
      if (!m) return null;
      const dt = new Date(`${m[1]}, ${yr} 12:00`);
      return { date: isNaN(dt) ? "" : dt.toISOString().slice(0, 10), species: m[2], event: m[3], qty: +m[4] || 0, price: +m[5] || 0, note: m[6] || "" };
    }).filter(Boolean);
  }
  _avail(d) {
    const size = +d.starterSize || 0;
    if (!d.starterPrice || !size) return null;
    const c = parseInt(String(d.count || "").replace(/[^\d]/g, ""), 10);
    if (isNaN(c)) return { unknown: true, size, price: +d.starterPrice };
    return { n: Math.max(Math.floor((c - (+d.keepMin || 0)) / size), 0), size, price: +d.starterPrice };
  }
  _money(n) { return `$${(+n || 0).toFixed(2).replace(/\.00$/, "")}`; }
  _weeksHtml(b) {
    const name = b.summary;
    const weeks = this._events().filter((e) => e.week).sort((x, y) => (x.week < y.week ? 1 : -1)).slice(0, 8);
    const cell = (label, ok, cur) => `<span class="wkc ${ok === true ? "y" : ok === false ? "n" : "u"}"><b>${ok === true ? "✓" : ok === false ? "✗" : cur ? "…" : "·"}</b><small>${esc(label)}</small></span>`;
    const cells = [cell("This wk", b.status === "completed" ? true : null, true)].concat(weeks.map((w) => cell(new Date(`${w.week}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }), w.done.includes(name) ? true : w.missed.includes(name) ? false : null)));
    const tended = weeks.filter((w) => w.done.includes(name)).length, counted = weeks.filter((w) => w.done.includes(name) || w.missed.includes(name)).length;
    return `<div class="sect">Weekly Tending</div><div class="wk">${cells.join("")}</div>
      <div class="muted">${counted ? `Tended ${tended} of the last ${counted} week${counted === 1 ? "" : "s"}.` : "History fills in each Monday when the checklist resets."}</div>`;
  }
  _saleFormHtml(d) {
    const a = this._avail(d);
    return `<div class="sect">For Sale</div>
      <div class="row"><input id="s_price" inputmode="decimal" placeholder="Starter $" value="${esc(d.starterPrice ?? "")}"><input id="s_size" inputmode="numeric" placeholder="Starter size" value="${esc(d.starterSize ?? "")}"><input id="s_keep" inputmode="numeric" placeholder="Always keep" value="${esc(d.keepMin ?? "")}"></div>
      <div class="muted">${!a ? "Set a starter price and size to list this bin in the for-sale post." : a.unknown ? "Log a Count Update so it knows how many starters are available." : `${a.n} starter${a.n === 1 ? "" : "s"} of ${a.size} available at ${this._money(a.price)}`}</div>
      <button class="primary wide" id="salesave">Save Sale Info</button>`;
  }
  async _saveSale() {
    const r = this.shadowRoot, b = this._bins.find((x) => x.summary === this._open);
    if (!b) return;
    const v = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim().replace("$", "") : "");
    const p = v("s_price"), s = v("s_size"), k = v("s_keep");
    if ([p, s, k].some((x) => x && !/^\d+(\.\d+)?$/.test(x))) { this._toast("Use numbers only"); return; }
    const d = { ...this._binData(b) };
    const set = (key, val) => { if (val === "") delete d[key]; else d[key] = +val; };
    set("starterPrice", p); set("starterSize", s); set("keepMin", k);
    await this._call("todo", "update_item", { entity_id: BINS, item: b.uid, description: JSON.stringify(d) }, `✅ Saved sale info for ${b.summary}`, "Didn't save");
  }
  _postText() {
    const rows = this._bins.map((b) => ({ name: b.summary, a: this._avail(this._binData(b)) })).filter((x) => x.a && x.a.n > 0).sort((x, y) => x.name.localeCompare(y.name));
    if (!rows.length) return "";
    return `Isopods available:\n${rows.map((x) => `• ${x.name}: ${x.a.n} starter${x.a.n === 1 ? "" : "s"} of ${x.a.size} for ${this._money(x.a.price)}`).join("\n")}\n\nLocal pickup. Message me to reserve.`;
  }
  async _copyPost() {
    const text = this._postText();
    if (!text) { this._toast("No starters available yet: set a starter price and size on a bin and keep its count current"); return; }
    try { await navigator.clipboard.writeText(text); this._toast("✅ Post copied. Paste it into Facebook."); }
    catch (e) { this._postText_ = text; this._toast("⚠️ Couldn't copy automatically: it's shown in Sales to copy by hand"); this._render(); }
  }
  _salesHtml() {
    const ev = this._events().filter((e) => e.event);
    const sold = ev.filter((e) => e.event === "Sold"), bought = ev.filter((e) => e.event === "Bought"), traded = ev.filter((e) => e.event === "Traded");
    const sum = (a) => a.reduce((s, e) => s + e.price, 0);
    const y = String(new Date().getFullYear());
    const by = {};
    const row = (k) => (by[k] = by[k] || { n: 0, qty: 0, rev: 0, spent: 0 });
    sold.forEach((e) => { const x = row(e.species); x.n++; x.qty += e.qty; x.rev += e.price; });
    bought.forEach((e) => { row(e.species).spent += e.price; });
    const buyers = {};
    sold.forEach((e) => { const k = (e.note || "").split(" (")[0].trim(); if (!k) return; const x = (buyers[k] = buyers[k] || { n: 0, rev: 0, last: "" }); x.n++; x.rev += e.price; if (e.date > x.last) x.last = e.date; });
    const pd = (s) => (s ? new Date(`${s}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
    const avail = this._bins.map((b) => ({ name: b.summary, a: this._avail(this._binData(b)) })).filter((x) => x.a).sort((p, q) => p.name.localeCompare(q.name));
    const net = sum(sold) - sum(bought);
    const recent = sold.concat(traded).sort((p, q) => (p.date < q.date ? 1 : -1)).slice(0, 15);
    return `<div class="overlay" id="ov"><div class="modal">
      <div class="mhead"><div class="mtitle">🪙 Sales & Trades</div><button class="x" id="close">✕</button></div>
      <div class="kv"><span>Sold this year</span><span>${this._money(sum(sold.filter((e) => e.date.startsWith(y))))}</span></div>
      <div class="kv"><span>All time in</span><span>${this._money(sum(sold))} from ${sold.length} sale${sold.length === 1 ? "" : "s"}</span></div>
      <div class="kv"><span>All time spent</span><span>${this._money(sum(bought))}</span></div>
      <div class="kv"><span>Net</span><span>${net >= 0 ? "+" : "−"}${this._money(Math.abs(net))}</span></div>
      <div class="kv"><span>Trades</span><span>${traded.length}</span></div>
      <div class="sect">Available Now</div>
      ${avail.length ? avail.map((x) => `<div class="kv"><span>${esc(x.name)}</span><span>${x.a.unknown ? "Count unknown" : `${x.a.n} × ${x.a.size}`} · ${this._money(x.a.price)}</span></div>`).join("") + `<button class="primary wide" id="copypost">📋 Copy Post</button>` : `<div class="muted">Open a bin and fill in For Sale (starter price and size) to list it here.</div>`}
      ${this._postText_ ? `<textarea class="post" rows="6" readonly>${esc(this._postText_)}</textarea>` : ""}
      <div class="sect">By Species</div>
      ${Object.keys(by).length ? Object.entries(by).sort((p, q) => q[1].rev - p[1].rev).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${v.n ? `${this._money(v.rev)} · ${v.n} sale${v.n === 1 ? "" : "s"}${v.qty ? ` · ${v.qty} sold` : ""}` : "No sales yet"}${v.spent ? `<br><span class="muted">${this._money(v.spent)} spent</span>` : ""}</span></div>`).join("") : `<div class="muted">No sales logged yet. Log a Sold on a bin (or tell the box above).</div>`}
      <div class="sect">Buyers</div>
      ${Object.keys(buyers).length ? Object.entries(buyers).sort((p, q) => q[1].rev - p[1].rev).map(([k, v]) => `<div class="kv"><span>${esc(k)}${v.n > 1 ? ` · repeat ×${v.n}` : ""}</span><span>${this._money(v.rev)} · last ${pd(v.last)}</span></div>`).join("") : `<div class="muted">Put the buyer's name in the note when logging a sale to track repeat buyers.</div>`}
      <div class="sect">Recent Sales & Trades</div>
      ${recent.length ? recent.map((e) => `<div class="logline">${esc([pd(e.date), e.species, e.event, e.qty || "", e.price ? this._money(e.price) : "", e.note].filter(Boolean).join(" · "))}</div>`).join("") : `<div class="muted">Nothing yet.</div>`}
    </div></div>`;
  }

  // ---------- actions ----------
  async _quick(name, event, label) {
    this._busy[name] = true; this._render();
    await this._call("script", "isopod_log", { species: name, event }, `✅ ${name} · ${label}`, `${name} · ${label} didn't save`);
    this._busy[name] = false; this._render();
  }

  async _logForm() {
    const r = this.shadowRoot;
    const name = this._open;
    const event = r.getElementById("ev").value;
    const val = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const quantity = val("qty");
    const price = val("price");
    const note = val("note");
    if (event === "Count Update" && !quantity) { this._toast("Enter the new count in Quantity"); return; }
    if (event === "Note" && !note) { this._toast("Type the note first"); return; }
    const bits = [event, quantity, price ? `$${price.replace("$", "")}` : "", note].filter(Boolean).join(" · ");
    const ok = await this._call("script", "isopod_log", { species: name, event, quantity, price, note }, `✅ Logged: ${name} · ${bits}`, "Didn't log");
    if (ok) { ["qty", "price", "note"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; }); }
  }

  async _add() {
    const r = this.shadowRoot;
    const species = r.getElementById("newname").value.trim();
    const count = r.getElementById("newcount").value.trim();
    if (!species) { this._toast("Type the species name"); return; }
    if (this._bins.some((b) => b.summary.toLowerCase() === species.toLowerCase())) { this._toast(`${species} is already a bin`); return; }
    this._adding = false; this._render();
    this._toast(`⏳ Adding ${species} and researching its care (about 30 seconds)…`);
    // script.turn_on returns right away; the bin appears now and fills in when research finishes
    await this._call("script", "turn_on", { entity_id: "script.isopod_add", variables: { species, count } }, null, "Couldn't add");
  }

  async _ask() {
    const r = this.shadowRoot;
    const text = r.getElementById("asktext").value.trim();
    if (!text || this._asking) return;
    this._asking = true; this._answer = null; this._askText = text; this._render();
    try {
      const res = await this._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_assistant", service_data: { text }, return_response: true });
      const out = (res && res.response) || {};
      this._answer = { q: text, reply: out.reply || "No answer came back. Try again.", done: out.done || [] };
      this._askText = "";
      if ((out.done || []).length) this._toast(`✅ Logged ${out.done.length} thing${out.done.length === 1 ? "" : "s"}`);
    } catch (e) {
      this._answer = { q: text, reply: `⚠️ Couldn't reach Gemini: ${e.message || e}. Nothing was logged.`, done: [] };
      this._askText = text;
    }
    this._asking = false;
    // clear the box only when it worked; on an error keep the text so she can resend
    const box = this.shadowRoot.getElementById("asktext");
    if (box) box.value = this._askText || "";
    this._render();
  }

  async _research(name) {
    this._toast(`⏳ Researching ${name} (about 30 seconds)…`);
    await this._call("script", "turn_on", { entity_id: "script.isopod_research", variables: { species: name } }, null, "Couldn't start research");
  }

  async _remove(name) {
    const b = this._bins.find((x) => x.summary === name);
    if (!b) return;
    const ok = await this._call("todo", "remove_item", { entity_id: BINS, item: b.uid }, `🗑️ Removed ${name}`, "Couldn't remove");
    if (ok) {
      const d = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
      await this._call("todo", "add_item", { entity_id: LOG, item: `${d} · ${name} · Bin removed` });
      this._open = null; this._render();
    }
  }

  // ---------- render ----------
  _render() {
    if (!this.shadowRoot) return;
    // keep anything typed (and scroll position) across live updates
    const keep = {};
    ["qty", "price", "note", "newname", "newcount", "asktext", "s_price", "s_size", "s_keep"].forEach((id) => { const el = this.shadowRoot.getElementById(id); if (el) keep[id] = el.value; });
    const ovOld = this.shadowRoot.getElementById("ov");
    const scroll = ovOld ? ovOld.scrollTop : 0;
    const bins = [...this._bins].sort((a, b) => a.summary.localeCompare(b.summary));
    const done = bins.filter((b) => b.status === "completed").length;
    const left = bins.length - done;
    const tiles = bins.map((b) => {
      const d = this._binData(b);
      const ok = b.status === "completed";
      const care = d.care || {};
      const researching = !d.care;
      const flags = [
        /twice/i.test(care.mist_schedule || "") ? "💧 2×/week" : "",
        d.count ? `~${esc(d.count)}` : "",
        d.mancae ? `👶 ${esc(d.mancae)}` : "",
        d.problem ? `⚠️ ${esc(d.problem.split(":")[0])}` : "",
      ].filter(Boolean).join(" · ");
      const diff = researching ? "⏳ Researching care…" : care.error ? "⚠️ Research failed" : esc(care.looks || (care.difficulty || "").split(/[;,.]/)[0]);
      return `<button class="tile ${ok ? "done" : "due"}" data-open="${esc(b.summary)}">
        <div class="temoji">${cute(b.summary)}</div>
        <div class="tname">${esc(b.summary)}</div>
        <div class="tstat">${ok ? "🌿 Tended" : "🕯️ Needs tending"}</div>
        <div class="tsub">${diff}</div>
        ${flags ? `<div class="tsub">${flags}</div>` : ""}
      </button>`;
    }).join("");

    const lw = this._events().filter((e) => e.week).sort((x, y) => (x.week < y.week ? 1 : -1))[0];
    const lastWk = lw ? ` Last week: ${lw.done.length} of ${lw.done.length + lw.missed.length} tended.` : "";
    const header = `<div class="head">
      <div><div class="title">🌙 Jennie's Isopod Grove 🍄</div><div class="big">${bins.length === 0 ? "The grove is empty… for now." : left === 0 ? `All ${bins.length} colonies tended 🌿` : `${left} of ${bins.length} colonies need tending`}</div>
      <div class="muted">Mondays: mist + feed. Tap a bin for its care notes and to log anything.${lastWk}</div></div>
      <div class="hb"><button class="primary" id="salesbtn">🪙 Sales</button><button class="primary" id="addbtn">🌱 Add Species</button></div></div>
      <div class="ask">
        <textarea id="asktext" rows="1" placeholder="Log or ask anything…" ${this._asking ? "disabled" : ""}></textarea>
        <button class="primary" id="askbtn" ${this._asking ? "disabled" : ""}>${this._asking ? "⏳" : "Send"}</button>
      </div>
      ${this._asking ? `<div class="answer"><div class="muted">⏳ Thinking about: “${esc(this._askText)}”…</div></div>` : ""}
      ${this._answer ? `<div class="answer"><div class="ahead"><span class="muted">You: ${esc(this._answer.q)}</span><button class="x" id="ansclose">✕</button></div>
        ${this._answer.done.length ? `<div class="logged">${this._answer.done.map((d) => `✅ ${esc(d)}`).join("<br>")}</div>` : ""}
        <div>${esc(this._answer.reply)}</div></div>` : ""}`;

    const add = this._adding ? `<div class="overlay" id="ov"><div class="modal small">
      <div class="mhead"><div class="mtitle">Add a Species</div><button class="x" id="close">✕</button></div>
      <label>Species (as you label the bin)<input id="newname" placeholder="e.g. Rubber Ducky"></label>
      <label>Rough count (optional)<input id="newcount" placeholder="e.g. 20"></label>
      <div class="muted">Care research runs automatically and shows up on the bin in about 30 seconds.</div>
      <button class="primary wide" id="addgo">Add + Research</button></div></div>` : "";

    let modal = this._salesOpen ? this._salesHtml() : "";
    const b = this._open && this._bins.find((x) => x.summary === this._open);
    if (b) {
      const d = this._binData(b);
      const care = d.care || {};
      const name = b.summary;
      const busy = this._busy[name];
      const status = [
        ["Count", d.count ? `~${d.count}` : "—"],
        ["Misted + fed", b.status === "completed" ? `✅ This week${d.last_care ? ` (${d.last_care})` : ""}` : `⏳ Not yet${d.last_care ? ` · last ${d.last_care}` : ""}`],
        ["Protein", d.protein || "—"],
        ["Calcium", d.calcium || "—"],
        ["Mancae seen", d.mancae || "—"],
        ["Problem", d.problem || "None logged"],
        ["Added", d.added || "—"],
      ].map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("");
      let careHtml;
      if (!d.care) careHtml = `<div class="note">⏳ Researching care… this fills in by itself in about 30 seconds.</div>`;
      else if (care.error) careHtml = `<div class="note">⚠️ ${esc(care.error)}</div>`;
      else careHtml = `
        <div class="sci">${esc(care.name)}</div>
        ${care.looks ? `<div class="looks">${esc(care.looks)}</div>` : ""}
        <div class="muted">${esc(care.difficulty)}</div>
        ${CARE.map(([k, i, t]) => care[k] ? `<div class="care"><div class="ct">${i} ${t}</div><div>${esc(care[k])}</div></div>` : "").join("")}
        <div class="muted small">Confidence: ${esc(care.confidence)}<br>Sources: ${esc(Array.isArray(care.sources) ? care.sources.join(", ") : care.sources)}${d.researched ? ` · Researched ${esc(d.researched)}` : ""}</div>`;
      const mine = this._log.filter((l) => l.summary.includes(` · ${name} · `)).slice(-8).reverse();
      const logHtml = mine.length ? mine.map((l) => `<div class="logline">${esc(l.summary.replace(` · ${name}`, ""))}</div>`).join("") : `<div class="muted">Nothing logged yet.</div>`;
      modal = `<div class="overlay" id="ov"><div class="modal">
        <div class="mhead"><div class="mtitle">${cute(name)} ${esc(name)}</div><button class="x" id="close">✕</button></div>
        <div class="quick">
          <button class="qb ${b.status === "completed" ? "on" : ""}" data-q="Misted & Fed" ${busy ? "disabled" : ""}>💧 Misted + Fed</button>
          <button class="qb" data-q="Protein" ${busy ? "disabled" : ""}>🍤 Protein</button>
          <button class="qb" data-q="Calcium" ${busy ? "disabled" : ""}>🦴 Calcium</button>
        </div>

        <div class="sect">Status</div>${status}
        ${this._weeksHtml(b)}
        ${this._saleFormHtml(d)}
        <div class="sect">Care Card</div>${careHtml}
        <div class="sect">Log Something</div>
        <select id="ev">${EVENTS.map((e) => `<option ${e === this._ev ? "selected" : ""}>${e}</option>`).join("")}</select>
        ${(() => { const [qp, showPrice, np] = FIELDS[this._ev] || FIELDS["Note"]; const parts = [];
          if (qp || showPrice) parts.push(`<div class="row">${qp ? `<input id="qty" inputmode="numeric" placeholder="${qp}">` : ""}${showPrice ? `<input id="price" inputmode="decimal" placeholder="Price $">` : ""}</div>`);
          if (np) parts.push(`<input id="note" placeholder="${np}">`);
          return parts.join(""); })()}
        <button class="primary wide" id="logbtn">Log It</button>
        <div class="sect">Recent</div>${logHtml}
        <div class="foot">
          <button class="link" id="rr">🔄 Re-research care</button>
          <button class="link danger" id="rm">${this._confirmRm === name ? "Tap again to remove this bin" : "🗑️ Remove bin"}</button>
        </div>
      </div></div>`;
    }

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card>${header}<div class="grid">${tiles}</div></ha-card>${add}${modal}`;
    const r = this.shadowRoot;
    Object.entries(keep).forEach(([id, v]) => { const el = r.getElementById(id); if (el) el.value = v; });
    const ovNew = r.getElementById("ov");
    if (ovNew && ovOld) ovNew.scrollTop = scroll;
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", () => { this._open = el.dataset.open; this._confirmRm = null; this._render(); }));
    r.getElementById("addbtn").addEventListener("click", () => { this._adding = true; this._render(); setTimeout(() => r.getElementById("newname")?.focus(), 50); });
    const close = r.getElementById("close");
    if (close) close.addEventListener("click", () => { this._open = null; this._adding = false; this._salesOpen = false; this._postText_ = null; this._render(); });
    const ov = r.getElementById("ov");
    if (ov) ov.addEventListener("click", (e) => { if (e.target === ov) { this._open = null; this._adding = false; this._salesOpen = false; this._postText_ = null; this._render(); } });
    r.querySelectorAll("[data-q]").forEach((el) => el.addEventListener("click", () => this._quick(this._open, el.dataset.q, el.textContent.trim().replace(/^\S+\s/, ""))));
    r.getElementById("logbtn")?.addEventListener("click", () => this._logForm());
    r.getElementById("askbtn")?.addEventListener("click", () => this._ask());
    r.getElementById("asktext")?.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this._ask(); } });
    r.getElementById("ansclose")?.addEventListener("click", () => { this._answer = null; this._render(); });
    if (this._asking && this._askText) { const t = r.getElementById("asktext"); if (t) t.value = this._askText; }
    r.getElementById("ev")?.addEventListener("change", (e) => { this._ev = e.target.value; this._render(); });
    r.getElementById("addgo")?.addEventListener("click", () => this._add());
    r.getElementById("salesbtn")?.addEventListener("click", () => { this._salesOpen = true; this._open = null; this._adding = false; this._render(); });
    r.getElementById("salesave")?.addEventListener("click", () => this._saveSale());
    r.getElementById("copypost")?.addEventListener("click", () => this._copyPost());
    r.getElementById("rr")?.addEventListener("click", () => this._research(this._open));
    r.getElementById("rm")?.addEventListener("click", () => {
      if (this._confirmRm === this._open) { this._confirmRm = null; this._remove(this._open); }
      else { this._confirmRm = this._open; this._render(); }
    });
  }
}

const STYLE = `
ha-card { padding: 16px; }
.head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; }
.big { font-size: 1.3em; font-weight: 600; }
.muted { color: var(--secondary-text-color); font-size: 0.9em; margin-top: 2px; }
.small { font-size: 0.8em; margin-top: 10px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.tile { text-align: left; border: 1px solid var(--divider-color); border-radius: 12px; padding: 10px 12px; background: var(--card-background-color); color: var(--primary-text-color); cursor: pointer; font: inherit; }
.tile.done { border-left: 5px solid var(--success-color, #43a047); }
.tile.due { border-left: 5px solid var(--warning-color, #ffa000); }
.tname { font-weight: 600; font-size: 1.05em; }
.tstat { margin-top: 4px; font-size: 0.9em; }
.tsub { margin-top: 2px; font-size: 0.8em; color: var(--secondary-text-color); }
button.primary { background: var(--primary-color); color: var(--text-primary-color, #fff); border: none; border-radius: 10px; padding: 10px 14px; font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
button.wide { width: 100%; margin-top: 10px; }
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,.55); z-index: 999; display: flex; align-items: flex-start; justify-content: center; overflow-y: auto; padding: 24px 8px; }
.modal { background: var(--card-background-color, #1c1c1c); color: var(--primary-text-color); border-radius: 16px; padding: 16px; width: 100%; max-width: 560px; box-shadow: 0 8px 30px rgba(0,0,0,.4); }
.modal.small { max-width: 420px; }
.mhead { display: flex; justify-content: space-between; align-items: center; }
.mtitle { font-size: 1.35em; font-weight: 700; }
.x { background: none; border: none; color: var(--primary-text-color); font-size: 1.4em; cursor: pointer; padding: 4px 8px; }
.quick { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 12px 0 4px; }
.qb { border: 1px solid var(--divider-color); border-radius: 10px; padding: 12px 4px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; font-weight: 600; cursor: pointer; }
.qb.on { border-color: var(--success-color, #43a047); }
.qb:disabled { opacity: .5; }
.sect { margin: 16px 0 6px; font-weight: 700; text-transform: uppercase; font-size: .8em; letter-spacing: .05em; color: var(--secondary-text-color); }
.kv { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; border-bottom: 1px solid var(--divider-color); font-size: .95em; }
.kv span:last-child { text-align: right; }
.sci { font-weight: 600; }
.care { margin-top: 10px; }
.ct { font-weight: 600; margin-bottom: 2px; }
.note { padding: 10px; border-radius: 10px; background: var(--secondary-background-color); }
select, input { width: 100%; box-sizing: border-box; padding: 10px; margin-top: 6px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; }
label { display: block; margin-top: 10px; font-size: .9em; }
.row { display: flex; gap: 8px; }
.logline { padding: 4px 0; border-bottom: 1px solid var(--divider-color); font-size: .9em; }
.foot { display: flex; justify-content: space-between; margin-top: 16px; }
.link { background: none; border: none; color: var(--primary-color); font: inherit; cursor: pointer; padding: 6px 0; }
.link.danger { color: var(--error-color, #db4437); }
/* ---- earthy / witchy theme ---- */
:host { --w-bg1: #1b241d; --w-moss: #3f5a3a; --w-leaf: #8fae6b; --w-gold: #c9a45c; --w-parch: #efe6d0; --w-ink: #e9e2cf; --w-soft: #b3ab94; --w-terra: #b8643f; font-family: system-ui, sans-serif; }
ha-card { background: radial-gradient(ellipse at top left, #2f4029 0%, var(--w-bg1) 55%), var(--w-bg1); color: var(--w-ink); border-radius: 18px; border: 1px solid #4b5f40; box-shadow: inset 0 0 40px rgba(0,0,0,.35); padding: 20px; }
.title { font-family: "Cormorant Garamond", "Cinzel", Georgia, "Times New Roman", serif; font-size: 1.7em; font-weight: 600; color: var(--w-gold); letter-spacing: .03em; margin-bottom: 4px; }
.big { font-family: Georgia, serif; color: var(--w-parch); font-weight: 500; font-style: italic; }
.muted { color: var(--w-soft); }
.tile { background: linear-gradient(160deg, #2e3b29, #232d20); color: var(--w-ink); border: 1px solid #4b5f40; border-radius: 14px; padding: 12px 14px; box-shadow: 0 2px 8px rgba(0,0,0,.35); transition: transform .12s ease; }
.tile:active { transform: scale(.97); }
.tile.done { border: 1px solid var(--w-leaf); border-left: 4px solid var(--w-leaf); }
.tile.due { border: 1px solid #7a5a3a; border-left: 4px solid var(--w-terra); }
.temoji { font-size: 1.6em; line-height: 1; margin-bottom: 4px; filter: saturate(.85); }
.tname { font-family: Georgia, serif; color: var(--w-parch); }
.tsub { color: var(--w-soft); }
button.primary { background: var(--w-moss); color: var(--w-parch); border: 1px solid var(--w-gold); border-radius: 10px; padding: 10px 16px; box-shadow: 0 2px 8px rgba(0,0,0,.35); }
button.primary:disabled { opacity: .6; }
.overlay { background: rgba(10,14,10,.6); backdrop-filter: blur(2px); }
.modal { background: linear-gradient(170deg, #263222, #1b241d); color: var(--w-ink); border-radius: 18px; border: 1px solid var(--w-gold); }
.mtitle { font-family: "Cormorant Garamond", Georgia, serif; color: var(--w-gold); font-weight: 600; font-size: 1.5em; }
.x { color: var(--w-soft); }
.qb { background: #2e3b29; color: var(--w-parch); border: 1px solid #4b5f40; border-radius: 12px; }
.qb.on { border-color: var(--w-leaf); background: #33452b; }
.sect { font-family: Georgia, serif; color: var(--w-gold); letter-spacing: .12em; }
.kv { border-bottom: 1px solid #36452f; }
.care { background: var(--w-parch); color: #3a3226; border-radius: 10px; padding: 10px 12px; border: 1px solid #d6c7a1; box-shadow: inset 0 0 12px rgba(120,90,40,.15); }
.ct { font-family: Georgia, serif; color: #6b4a1f; }
.sci { font-family: Georgia, serif; font-style: italic; color: var(--w-leaf); }
.note, .answer { background: #2a3626; border: 1px solid #5a6e48; border-radius: 12px; color: var(--w-ink); }
select, input, .ask textarea { background: #1f291c; color: var(--w-parch); border: 1px solid #4b5f40; border-radius: 10px; }
select:focus, input:focus, .ask textarea:focus { outline: none; border-color: var(--w-gold); }
.logline { border-bottom: 1px solid #36452f; }
.link { color: var(--w-gold); }
.link.danger { color: #d9825b; }
.logged { color: var(--w-leaf); }
.ask { display: flex; gap: 8px; align-items: stretch; margin-bottom: 10px; }
.ask textarea { flex: 1; box-sizing: border-box; padding: 10px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; resize: vertical; }
.answer { padding: 12px; border-radius: 12px; background: var(--secondary-background-color); margin-bottom: 12px; line-height: 1.4; }
.ahead { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.logged { margin: 6px 0; font-weight: 600; }
.looks { color: var(--w-parch); margin-top: 2px; }
.hb { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.wk { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.wkc { display: flex; flex-direction: column; align-items: center; min-width: 44px; padding: 4px 2px; border-radius: 10px; border: 1px solid #4b5f40; background: #222c1f; }
.wkc b { font-size: 1.1em; }
.wkc small { font-size: .7em; color: var(--w-soft); }
.wkc.y { border-color: var(--w-leaf); color: var(--w-leaf); }
.wkc.n { border-color: var(--w-terra); color: #d9825b; }
textarea.post { width: 100%; box-sizing: border-box; margin-top: 8px; padding: 10px; border-radius: 10px; background: #1f291c; color: var(--w-parch); border: 1px solid #4b5f40; font: inherit; }
`;

if (!customElements.get("isopod-room-card")) customElements.define("isopod-room-card", IsopodRoomCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "isopod-room-card", name: "Isopod Room", description: "Jennie's isopod bins" });
})();
