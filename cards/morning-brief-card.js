// Morning Brief card for Home Assistant: reads todo.morning_brief and todo.brief_replies,
// sends replies via script.brief_reply. Matches HA's default theme.
(() => {
const DEFAULT_BRIEF = "todo.morning_brief";
const DEFAULT_REPLIES = "todo.brief_replies";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EIGHT_DAYS_MS = 8 * 24 * 60 * 60 * 1000;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" && !Array.isArray(j) ? j : {}; } catch (e) { return {}; } };

const parseDate = (s) => {
  if (!s || typeof s !== "string") return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const fmtTime = (d) => {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ap = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
};

const fmtDayTime = (d) => `${DAYS[d.getDay()]} ${fmtTime(d)}`;
const fmtDayMonthDate = (d) => `${DAYS[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}`;
const sameLocalDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const lastFiveAm = (now = new Date()) => {
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 5, 0, 0, 0);
  if (now.getTime() < cutoff.getTime()) cutoff.setDate(cutoff.getDate() - 1);
  return cutoff;
};

const secPriority = (s) => {
  const vals = [s.key, s.title].map((v) => String(v || "").trim().toLowerCase());
  for (const v of vals) { if (v === "ask" || v === "ask me" || v === "ask_me") return 0; }
  for (const v of vals) { if (v === "due") return 1; }
  for (const v of vals) { if (v === "stale") return 2; }
  for (const v of vals) { if (v === "suggestion" || v === "suggestions") return 3; }
  return 4;
};

const shortText = (text) => {
  const s = String(text || "");
  const seps = [" — ", " – ", " · ", " ("];
  let cut = s.length;
  for (const sep of seps) {
    const idx = s.indexOf(sep);
    if (idx !== -1 && idx < cut) cut = idx;
  }
  let out = s.slice(0, cut).trim();
  if (out.length > 50) out = out.slice(0, 49).trimEnd() + "…";
  return out;
};

const parseBrief = (item) => {
  if (!item || typeof item.description !== "string" || !item.description.trim()) return null;
  try {
    const j = JSON.parse(item.description);
    if (!j || typeof j !== "object" || Array.isArray(j)) return null;
    if (j.v == null && !("written" in j) && !Array.isArray(j.sections) && typeof j.shape !== "string") return null;
    return {
      v: j.v,
      written: typeof j.written === "string" ? j.written : null,
      updated: typeof j.updated === "string" ? j.updated : null,
      shape: typeof j.shape === "string" ? j.shape : "",
      categories: Array.isArray(j.categories) ? j.categories.filter((c) => typeof c === "string" && c.trim()) : [],
      sections: Array.isArray(j.sections) ? j.sections.filter((s) => s && typeof s === "object") : [],
    };
  } catch (e) {
    return null;
  }
};

class MorningBriefCard extends HTMLElement {
  setConfig(config) {
    const prevBrief = this._briefEntity();
    const prevReplies = this._repliesEntity();
    this._config = config || {};
    if (this._subs && (prevBrief !== this._briefEntity() || prevReplies !== this._repliesEntity())) {
      this._unsubscribe();
      this._subscribe();
    }
  }

  getCardSize() { return 6; }
  getGridOptions() { return { columns: "full" }; }

  _briefEntity() { return (this._config && this._config.brief_entity) || DEFAULT_BRIEF; }
  _repliesEntity() { return (this._config && this._config.replies_entity) || DEFAULT_REPLIES; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._init();
  }

  connectedCallback() { if (this._hass && !this._subs) this._subscribe(); }
  disconnectedCallback() { this._unsubscribe(); }

  _init() {
    this._briefItems = [];
    this._replyItems = [];
    this._queued = new Set();
    this._busy = {};
    this._recatOpen = null;
    this._noteBusy = false;
    this._noteDraft = "";
    this._weeklyExpanded = null;
    this.attachShadow({ mode: "open" });
    this._subscribe();
    this._render();
  }

  _subscribe() {
    if (!this._hass || !this._hass.connection || this._subs) return;
    const c = this._hass.connection;
    this._subs = [
      c.subscribeMessage((m) => {
        this._briefItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._briefEntity() }),
      c.subscribeMessage((m) => {
        this._replyItems = (m && Array.isArray(m.items)) ? m.items : [];
        this._render();
      }, { type: "todo/item/subscribe", entity_id: this._repliesEntity() }),
    ];
  }

  _unsubscribe() {
    (this._subs || []).forEach((p) => Promise.resolve(p).then((u) => typeof u === "function" && u()).catch(() => {}));
    this._subs = null;
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 4000 }, bubbles: true, composed: true }));
  }

  _openReplyRefs() {
    const refs = new Set();
    for (const it of this._replyItems || []) {
      if (!it || it.status !== "needs_action") continue;
      const j = parse(it.description);
      if (typeof j.ref === "string" && j.ref) refs.add(j.ref);
    }
    return refs;
  }

  async _sendReply(kind, ref, value, label) {
    try {
      const res = await this._hass.connection.sendMessagePromise({
        type: "call_service",
        domain: "script",
        service: "brief_reply",
        service_data: { kind, ref, value, label },
        return_response: true,
      });
      const out = res && res.response;
      if (!out || out.ok !== true) {
        const err = (out && out.error) || "Unknown error";
        this._toast(`⚠️ Couldn't queue that: ${err}`);
        return false;
      }
      this._toast(`✓ Queued: ${label}`);
      return true;
    } catch (e) {
      this._toast(`⚠️ Couldn't queue that: ${(e && e.message) || e}`);
      return false;
    }
  }

  async _onAction(entry, action) {
    const key = entry.key;
    if (this._busy[key]) return;
    if (action.kind === "recat") {
      this._recatOpen = this._recatOpen === key ? null : key;
      this._render();
      return;
    }
    const ref = entry.id || "";
    const value = action.value !== undefined && action.value !== null ? String(action.value) : "";
    const label = `${shortText(entry.text)} · ${action.label}`;
    this._busy[key] = true;
    this._render();
    const ok = await this._sendReply(action.kind, ref, value, label);
    delete this._busy[key];
    if (ok) {
      this._queued.add(key);
      if (this._recatOpen === key) this._recatOpen = null;
    }
    this._render();
  }

  async _onRecatPick(entry, category) {
    const key = entry.key;
    if (this._busy[key]) return;
    const ref = entry.id || "";
    const label = `${shortText(entry.text)} → ${category}`;
    this._busy[key] = true;
    this._render();
    const ok = await this._sendReply("recat", ref, category, label);
    delete this._busy[key];
    if (ok) {
      this._queued.add(key);
      if (this._recatOpen === key) this._recatOpen = null;
    }
    this._render();
  }

  async _onNoteSend() {
    if (this._noteBusy) return;
    const input = this.shadowRoot && this.shadowRoot.getElementById("note-input");
    const text = input ? input.value.trim() : "";
    if (!text) {
      this._toast("Type something first");
      return;
    }
    const label = text.length > 120 ? text.slice(0, 119).trimEnd() + "…" : text;
    this._noteBusy = true;
    this._noteDraft = text;
    this._render();
    const ok = await this._sendReply("note", "", text, label);
    if (ok) {
      this._noteDraft = "";
      const cur = this.shadowRoot && this.shadowRoot.getElementById("note-input");
      if (cur) cur.value = "";
    }
    this._noteBusy = false;
    this._render();
  }

  _renderSections(rawSections, { prefix, reorder, categories, openRefs, entries }) {
    const list = rawSections
      .map((s, idx) => ({
        s,
        idx,
        pri: reorder ? secPriority(s) : 0,
        lines: Array.isArray(s.lines)
          ? s.lines.filter((l) => l && typeof l === "object" && typeof l.text === "string" && l.text.length > 0)
          : [],
      }))
      .filter((x) => x.lines.length > 0);

    if (reorder) {
      list.sort((a, b) => a.pri - b.pri || a.idx - b.idx);
    }

    let openCount = 0;
    const html = list.map(({ s, lines }, si) => {
      const title = s.title || s.key || "";
      const linesHtml = lines.map((line, li) => {
        const id = typeof line.id === "string" ? line.id : "";
        const key = id ? `${prefix}${id}` : `${prefix}_s${si}_l${li}`;
        const actions = Array.isArray(line.actions)
          ? line.actions.filter((a) => a && typeof a === "object" && typeof a.kind === "string" && typeof a.label === "string")
          : [];
        const entry = { key, id, text: line.text, actions, categories };
        entries.set(key, entry);

        const flagCls = line.flag === "urgent" ? " urgent" : line.flag === "warn" ? " warn" : "";
        const isDone = line.done === true;
        const isQueued = !isDone && (this._queued.has(key) || (id && openRefs.has(id)));
        const busy = !!this._busy[key];

        let chipHtml = "";
        let actionsHtml = "";
        let pickerHtml = "";

        if (isDone) {
          chipHtml = `<span class="chip done">✓ Done</span>`;
        } else if (isQueued) {
          chipHtml = `<span class="chip queued">✓ Queued</span>`;
        } else if (actions.length) {
          openCount++;
          actionsHtml = `<div class="actions">${actions.map((a, ai) =>
            `<button class="act" type="button" data-line-key="${esc(key)}" data-act-idx="${ai}" data-kind="${esc(a.kind)}" ${busy ? "disabled" : ""}>${esc(a.label)}</button>`
          ).join("")}</div>`;

          if (this._recatOpen === key) {
            const catBtns = categories.length
              ? categories.map((cat, ci) =>
                  `<button class="act pick-btn" type="button" data-pick-key="${esc(key)}" data-cat-idx="${ci}" ${busy ? "disabled" : ""}>${esc(cat)}</button>`
                ).join("")
              : `<div class="muted">No categories configured.</div>`;
            pickerHtml = `<div class="picker" data-picker-for="${esc(key)}"><div class="picker-label">Choose Category</div>${catBtns}<button class="act cancel-btn" type="button" data-pick-cancel="${esc(key)}" ${busy ? "disabled" : ""}>Cancel</button></div>`;
          }
        }

        return `<div class="line${flagCls}" data-line-id="${esc(id)}"><div class="lrow"><span class="ltext">${esc(line.text)}</span>${chipHtml}</div>${actionsHtml}${pickerHtml}</div>`;
      }).join("");

      return `<section class="section" data-sec-key="${esc(s.key || "")}"><div class="section-title">${esc(title)}</div>${linesHtml}</section>`;
    }).join("");

    return { html, openCount };
  }

  _render() {
    if (!this.shadowRoot) return;
    const oldInput = this.shadowRoot.getElementById("note-input");
    if (oldInput && !this._noteBusy) this._noteDraft = oldInput.value;

    const now = new Date();
    const items = this._briefItems || [];
    const briefItem = items.find((it) => it && it.summary === "Brief");
    const weeklyItem = items.find((it) => it && it.summary === "Weekly");
    const brief = parseBrief(briefItem);
    const weekly = parseBrief(weeklyItem);

    const weeklyWrittenDate = weekly ? parseDate(weekly.written) : null;
    const weeklyUpdatedDate = weekly ? parseDate(weekly.updated) : null;
    const showWeekly = !!(weekly && weeklyWrittenDate && (now.getTime() - weeklyWrittenDate.getTime()) <= EIGHT_DAYS_MS);

    if (!brief && !showWeekly) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card><div class="empty">No brief yet.</div></ha-card>`;
      return;
    }

    const openRefs = this._openReplyRefs();
    const entries = new Map();

    let bannerHtml = "";
    let dailyHtml = "";
    if (brief) {
      const writtenDate = parseDate(brief.written);
      const updatedDate = parseDate(brief.updated);
      const cutoff = lastFiveAm(now);
      const stale = !writtenDate || writtenDate.getTime() < cutoff.getTime();
      const staleSub = writtenDate ? `Last written ${fmtDayTime(writtenDate)}.` : "It has never run.";

      bannerHtml = stale
        ? `<div class="stale-banner" role="alert"><div class="stale-title">The Morning Brief Didn't Run Today</div><div class="stale-sub">${esc(staleSub)}</div></div>`
        : "";

      const metaParts = [];
      if (writtenDate) metaParts.push(`Written ${fmtTime(writtenDate)}`);
      if (updatedDate) metaParts.push(`updated ${fmtTime(updatedDate)}`);
      const headerHtml = (metaParts.length || brief.shape)
        ? `<div class="header">${metaParts.length ? `<div class="meta">${esc(metaParts.join(" · "))}</div>` : ""}${brief.shape ? `<div class="shape">${esc(brief.shape)}</div>` : ""}</div>`
        : "";

      const dailyRes = this._renderSections(brief.sections, {
        prefix: "",
        reorder: true,
        categories: brief.categories,
        openRefs,
        entries,
      });
      dailyHtml = `${headerHtml}${dailyRes.html}`;
    } else {
      dailyHtml = `<div class="empty">No brief yet.</div>`;
    }

    let weeklyHtml = "";
    let weeklyProminent = false;
    let weeklyExpanded = false;
    if (showWeekly) {
      weeklyProminent = now.getDay() === 0 || sameLocalDay(weeklyWrittenDate, now);
      weeklyExpanded = weeklyProminent ? true : this._weeklyExpanded === true;
      const weeklyCats = weekly.categories.length ? weekly.categories : (brief ? brief.categories : []);
      const weeklyRes = this._renderSections(weekly.sections, {
        prefix: "w:",
        reorder: false,
        categories: weeklyCats,
        openRefs,
        entries,
      });

      const writtenLabel = `Written ${fmtDayMonthDate(weeklyWrittenDate)}`;
      if (weeklyExpanded) {
        const weeklyMetaParts = [writtenLabel];
        if (weeklyUpdatedDate) weeklyMetaParts.push(`updated ${fmtTime(weeklyUpdatedDate)}`);
        const collapseBtn = !weeklyProminent
          ? `<button class="act weekly-collapse" type="button" data-weekly-toggle aria-expanded="true">Collapse</button>`
          : "";
        weeklyHtml = `<div class="weekly-block expanded" data-weekly-pos="${weeklyProminent ? "above" : "below"}">
          <div class="weekly-head">
            <div class="weekly-head-main">
              <div class="weekly-head-row"><span class="weekly-title">This Week</span><span class="meta">${esc(weeklyMetaParts.join(" · "))}</span></div>
              ${weekly.shape ? `<div class="shape">${esc(weekly.shape)}</div>` : ""}
            </div>
            ${collapseBtn}
          </div>
          ${weeklyRes.html}
        </div>`;
      } else {
        const openLabel = weeklyRes.openCount > 0 ? `${weeklyRes.openCount} open` : "Nothing open";
        weeklyHtml = `<div class="weekly-block collapsed" data-weekly-pos="below">
          <button class="weekly-toggle" type="button" data-weekly-toggle aria-expanded="false">
            <span class="weekly-title">This Week</span>
            <span class="weekly-sep" aria-hidden="true">·</span>
            <span class="meta">${esc(writtenLabel)}</span>
            <span class="weekly-sep" aria-hidden="true">·</span>
            <span class="weekly-open${weeklyRes.openCount === 0 ? " none" : ""}">${esc(openLabel)}</span>
          </button>
        </div>`;
      }
    }

    const noteHtml = `<div class="note-box">
      <div class="note-title">Something Else…</div>
      <div class="note-row">
        <input id="note-input" type="text" placeholder="Tell Claude something about today…" ${this._noteBusy ? "disabled" : ""}>
        <button id="note-send" class="act primary" type="button" ${this._noteBusy ? "disabled" : ""}>Send</button>
      </div>
    </div>`;

    const bodyHtml = showWeekly && weeklyProminent
      ? `${bannerHtml}${weeklyHtml}${dailyHtml}${noteHtml}`
      : `${bannerHtml}${dailyHtml}${weeklyHtml}${noteHtml}`;

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card>${bodyHtml}</ha-card>`;

    const r = this.shadowRoot;
    const noteInput = r.getElementById("note-input");
    if (noteInput) {
      noteInput.value = this._noteDraft || "";
      noteInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this._onNoteSend();
        }
      });
    }
    const noteSend = r.getElementById("note-send");
    if (noteSend) noteSend.addEventListener("click", () => this._onNoteSend());

    r.querySelectorAll("[data-weekly-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._weeklyExpanded = !weeklyExpanded;
        this._render();
      });
    });

    r.querySelectorAll("[data-act-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = entries.get(btn.dataset.lineKey);
        const action = entry && entry.actions[Number(btn.dataset.actIdx)];
        if (entry && action) this._onAction(entry, action);
      });
    });

    r.querySelectorAll("[data-cat-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = entries.get(btn.dataset.pickKey);
        const cat = entry && entry.categories[Number(btn.dataset.catIdx)];
        if (entry && cat !== undefined) this._onRecatPick(entry, cat);
      });
    });

    r.querySelectorAll("[data-pick-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._recatOpen = null;
        this._render();
      });
    });
  }
}

const STYLE = `
:host {
  display: block;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
ha-card {
  display: block;
  padding: 16px;
  background: var(--ha-card-background, var(--card-background-color, #fff));
  color: var(--primary-text-color, #212121);
}
.empty {
  color: var(--secondary-text-color, #727272);
  font-size: 0.95em;
  padding: 8px 0;
}
.stale-banner {
  border: 2px solid var(--error-color, #db4437);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 14px;
}
.stale-title {
  font-weight: 700;
  color: var(--error-color, #db4437);
}
.stale-sub {
  font-size: 0.9em;
  color: var(--primary-text-color, #212121);
  margin-top: 4px;
}
.header {
  margin-bottom: 12px;
}
.meta {
  font-size: 0.85em;
  color: var(--secondary-text-color, #727272);
}
.shape {
  font-size: 1.05em;
  font-weight: 500;
  line-height: 1.4;
  margin-top: 4px;
}
.section {
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
}
.section-title {
  font-size: 0.9em;
  font-weight: 600;
  color: var(--secondary-text-color, #727272);
  margin-bottom: 8px;
}
.line {
  padding: 4px 0;
  line-height: 1.45;
}
.line + .line {
  margin-top: 8px;
}
.line.urgent {
  border-left: 3px solid var(--error-color, #db4437);
  padding-left: 10px;
}
.line.urgent .ltext {
  color: var(--error-color, #db4437);
}
.line.warn {
  border-left: 3px solid var(--warning-color, #ffa000);
  padding-left: 10px;
}
.line.warn .ltext {
  color: var(--warning-color, #ffa000);
}
.lrow {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.ltext {
  flex: 1 1 auto;
  min-width: 0;
}
.chip {
  display: inline-block;
  font-size: 0.8em;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--success-color, #43a047);
  color: var(--success-color, #43a047);
  white-space: nowrap;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.act {
  min-height: 44px;
  min-width: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: transparent;
  color: var(--primary-text-color, #212121);
  font: inherit;
  font-size: 0.9em;
  font-weight: 500;
  cursor: pointer;
}
.act.primary {
  background: var(--primary-color, #03a9f4);
  border-color: var(--primary-color, #03a9f4);
  color: #fff;
}
.act.cancel-btn {
  color: var(--secondary-text-color, #727272);
}
.act:disabled {
  opacity: 0.5;
  cursor: default;
}
.picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  padding: 10px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 8px;
}
.picker-label {
  flex: 1 0 100%;
  font-size: 0.85em;
  font-weight: 600;
  color: var(--secondary-text-color, #727272);
}
.muted {
  color: var(--secondary-text-color, #727272);
  font-size: 0.9em;
}
.note-box {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
}
.note-title {
  font-size: 0.9em;
  font-weight: 600;
  color: var(--secondary-text-color, #727272);
  margin-bottom: 8px;
}
.note-row {
  display: flex;
  gap: 8px;
  align-items: stretch;
}
.note-row input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  background: transparent;
  color: var(--primary-text-color, #212121);
  font: inherit;
}
.weekly-block {
  border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  border-radius: 10px;
}
.weekly-block[data-weekly-pos="above"] {
  margin-bottom: 16px;
}
.weekly-block[data-weekly-pos="below"] {
  margin-top: 16px;
}
.weekly-block.expanded {
  padding: 12px 14px;
}
.weekly-block.collapsed {
  padding: 0;
}
.weekly-toggle {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  width: 100%;
  min-height: 44px;
  padding: 10px 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--primary-text-color, #212121);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.weekly-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.weekly-head-main {
  flex: 1 1 auto;
  min-width: 0;
}
.weekly-head-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}
.weekly-title {
  font-weight: 700;
  font-size: 1em;
}
.weekly-sep {
  color: var(--secondary-text-color, #727272);
}
.weekly-open {
  font-size: 0.9em;
  font-weight: 500;
  color: var(--primary-color, #03a9f4);
}
.weekly-open.none {
  color: var(--secondary-text-color, #727272);
  font-weight: 400;
}
.weekly-collapse {
  flex: 0 0 auto;
}
`;

if (!customElements.get("morning-brief-card")) customElements.define("morning-brief-card", MorningBriefCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "morning-brief-card", name: "Morning Brief", description: "Daily morning brief with quick replies" });
})();
