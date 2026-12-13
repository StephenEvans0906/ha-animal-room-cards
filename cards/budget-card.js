// Budget card for Home Assistant: monthly variable spending against caps.
// Self-contained custom card reading sensor.budget_* states (display only).
(() => {
const PHX_OFFSET_MS = 7 * 3600000;
const STALE_MS = 36 * 3600000;
const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const CATEGORIES = [
  { name: "Groceries", slug: "groceries", icon: "mdi:cart" },
  { name: "Restaurants", slug: "restaurants", icon: "mdi:silverware-fork-knife" },
  { name: "Pets", slug: "pets", icon: "mdi:paw" },
  { name: "Gas", slug: "gas", icon: "mdi:gas-station" },
  { name: "Household", slug: "household", icon: "mdi:home-variant" },
  { name: "Medical", slug: "medical", icon: "mdi:medical-bag" },
  { name: "Auto Maintenance", slug: "auto_maintenance", icon: "mdi:car-wrench" },
  { name: "Shopping", slug: "shopping", icon: "mdi:shopping" },
  { name: "Home Improvement", slug: "home_improvement", icon: "mdi:hammer-wrench" },
  { name: "Entertainment", slug: "entertainment", icon: "mdi:movie-open" },
  { name: "Personal", slug: "personal", icon: "mdi:account" },
  { name: "Gifts", slug: "gifts", icon: "mdi:gift" },
  { name: "Coffee", slug: "coffee", icon: "mdi:coffee" },
  { name: "Electronics", slug: "electronics", icon: "mdi:laptop" },
  { name: "Clothing", slug: "clothing", icon: "mdi:tshirt-crew" },
  { name: "Streaming", slug: "streaming", icon: "mdi:play-box-multiple" },
  { name: "Child Activities", slug: "child_activities", icon: "mdi:human-child" },
  { name: "Cash & ATM", slug: "cash_atm", icon: "mdi:cash-multiple" },
  { name: "Travel", slug: "travel", icon: "mdi:airplane" },
];

const TOTAL_ENTITY = "sensor.budget_variable_total";
const SNAPSHOT_ENTITY = "sensor.budget_snapshot";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const fmtMoney = (n) => "$" + Math.round(Math.abs(n)).toLocaleString("en-US");

const colorFor = (pct) => (pct > 100 ? "var(--bad)" : pct >= 85 ? "var(--warn)" : "var(--good)");

const isAvail = (st) => {
  if (!st || st.state === undefined || st.state === null) return false;
  const s = String(st.state).trim().toLowerCase();
  return s !== "" && s !== "unavailable" && s !== "unknown";
};

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const phxDate = (ms) => new Date(ms - PHX_OFFSET_MS);

const formatPhxTime = (d) => {
  const h24 = d.getUTCHours();
  const m = d.getUTCMinutes();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const snapshotChip = (st, nowMs, nowPhx) => {
  if (!isAvail(st)) return null;
  const snapMs = Date.parse(String(st.state).trim());
  if (!Number.isFinite(snapMs)) return null;
  const snapPhx = phxDate(snapMs);
  const sameDay =
    snapPhx.getUTCFullYear() === nowPhx.getUTCFullYear() &&
    snapPhx.getUTCMonth() === nowPhx.getUTCMonth() &&
    snapPhx.getUTCDate() === nowPhx.getUTCDate();
  const timeStr = formatPhxTime(snapPhx);
  const stale = (nowMs - snapMs) > STALE_MS;
  const datePart = sameDay
    ? timeStr
    : `${MONTHS_SHORT[snapPhx.getUTCMonth()]} ${snapPhx.getUTCDate()}, ${timeStr}`;
  return {
    label: stale ? `Stale · Updated ${datePart}` : `Updated ${datePart}`,
    stale,
  };
};

class BudgetCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = config || {};
    if (this._hass) {
      this._lastSig = null;
      this._render();
    }
  }

  getCardSize() {
    return 12;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
    }
    const sig = this._stateSig(hass);
    if (sig === this._lastSig) return;
    this._lastSig = sig;
    this._render();
  }

  _stateSig(hass) {
    const states = (hass && hass.states) || {};
    const nowMs = Date.now();
    const nowPhx = phxDate(nowMs);
    const dayKey = `${nowPhx.getUTCFullYear()}-${nowPhx.getUTCMonth()}-${nowPhx.getUTCDate()}`;
    const snapSt = states[SNAPSHOT_ENTITY];
    const snap = snapshotChip(snapSt, nowMs, nowPhx);
    const parts = [dayKey, snap ? `${snap.stale ? 1 : 0}:${snap.label}` : ""];
    parts.push("B:" + staleBanks(snapSt).map((b) => b.text).join(","));

    const tot = states[TOTAL_ENTITY];
    if (isAvail(tot)) {
      const a = tot.attributes || {};
      parts.push(`T:${tot.state}|${a.spent ?? ""}|${a.cap ?? ""}|${a.left ?? ""}`);
    } else {
      parts.push("T:");
    }

    for (const cat of CATEGORIES) {
      const st = states[`sensor.budget_${cat.slug}`];
      if (!isAvail(st)) {
        parts.push("");
        continue;
      }
      const a = st.attributes || {};
      parts.push(`${st.state}|${a.spent ?? ""}|${a.cap ?? ""}|${a.left ?? ""}|${a.status ?? ""}`);
    }
    return parts.join(";");
  }

  _renderCard(c) {
    const col = c.over ? "var(--bad)" : colorFor(c.pct);
    const width = Math.min(100, Math.max(0, c.pct));
    return (
      `<div class="card${c.over ? " over" : ""}" style="--c:${col}">` +
      `<div class="row">` +
      `<div class="ico"><ha-icon icon="${esc(c.icon)}"></ha-icon></div>` +
      `<div class="name">${esc(c.name)}</div>` +
      `<div class="amt num"><b>${esc(fmtMoney(c.left))}</b><span>${c.over ? "Over" : "Left"}</span></div>` +
      `</div>` +
      `<div class="track"><div class="fill" style="width:${width}%"></div></div>` +
      `<div class="foot num"><span>${esc(fmtMoney(c.spent))} spent</span><span>of ${esc(fmtMoney(c.cap))}</span></div>` +
      `</div>`
    );
  }

  _renderMini(c) {
    return (
      `<div class="mini">` +
      `<div class="ico"><ha-icon icon="${esc(c.icon)}"></ha-icon></div>` +
      `<div class="t num"><b>${esc(c.name)}</b><span>${esc(fmtMoney(c.cap))} Cap</span></div>` +
      `</div>`
    );
  }

  _render() {
    if (!this.shadowRoot) return;
    const states = (this._hass && this._hass.states) || {};

    const items = [];
    for (const cat of CATEGORIES) {
      const st = states[`sensor.budget_${cat.slug}`];
      if (!isAvail(st)) continue;
      const a = st.attributes || {};
      const spent = toNum(a.spent);
      const cap = toNum(a.cap);
      const left = (a.left !== undefined && a.left !== null && Number.isFinite(Number(a.left)))
        ? Number(a.left)
        : (cap - spent);
      const pct = cap > 0 ? (spent / cap) * 100 : 0;
      items.push({
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon,
        spent,
        cap,
        left,
        pct,
        over: spent > cap,
      });
    }

    if (!items.length) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="wrap"><div class="empty">No budget data yet</div></div>`;
      return;
    }

    const over = items
      .filter((c) => c.spent > c.cap)
      .sort((a, b) => (b.spent - b.cap) - (a.spent - a.cap));
    const within = items
      .filter((c) => c.spent <= c.cap && c.spent > 0)
      .sort((a, b) => b.pct - a.pct);
    const unused = items.filter((c) => c.spent <= 0);

    let totalSpent = 0;
    let totalCap = 0;
    let totalLeft = 0;
    let totalPct = 0;

    const totSt = states[TOTAL_ENTITY];
    if (isAvail(totSt)) {
      const a = totSt.attributes || {};
      totalSpent = toNum(a.spent);
      totalCap = toNum(a.cap);
      totalLeft = (a.left !== undefined && a.left !== null && Number.isFinite(Number(a.left)))
        ? Number(a.left)
        : (totalCap - totalSpent);
      const rawPct = Number(totSt.state);
      totalPct = Number.isFinite(rawPct)
        ? Math.round(rawPct)
        : (totalCap > 0 ? Math.round((totalSpent / totalCap) * 100) : 0);
    } else {
      for (const c of items) {
        totalSpent += c.spent;
        totalCap += c.cap;
      }
      totalLeft = totalCap - totalSpent;
      totalPct = totalCap > 0 ? Math.round((totalSpent / totalCap) * 100) : 0;
    }

    const totalOver = totalLeft < 0;
    const nowMs = Date.now();
    const nowPhx = phxDate(nowMs);
    const y = nowPhx.getUTCFullYear();
    const m = nowPhx.getUTCMonth();
    const day = nowPhx.getUTCDate();
    const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const daysLeft = Math.max(0, daysInMonth - day);
    const daysLeftLabel = `${daysLeft} ${daysLeft === 1 ? "Day" : "Days"} Left`;
    const monthName = MONTHS_FULL[m];
    const snap = snapshotChip(states[SNAPSHOT_ENTITY], nowMs, nowPhx);

    const R = 62;
    const C = 2 * Math.PI * R;
    const ringCol = totalOver ? "var(--bad)" : colorFor(totalPct);
    const arcLen = C * Math.min(Math.max(totalPct, 0), 100) / 100;
    const arcSvg = totalPct > 0
      ? `<circle cx="74" cy="74" r="${R}" fill="none" stroke="${ringCol}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${arcLen} ${C}"></circle>`
      : "";

    const chips = [
      `<span class="chip"><ha-icon icon="mdi:calendar-month-outline"></ha-icon>${esc(daysLeftLabel)}</span>`,
    ];
    if (snap) {
      chips.push(
        `<span class="chip${snap.stale ? " warn" : ""}"><ha-icon icon="mdi:clock-outline"></ha-icon>${esc(snap.label)}</span>`
      );
    }
    for (const b of staleBanks(states[SNAPSHOT_ENTITY])) {
      chips.push(`<span class="chip warn"><ha-icon icon="mdi:bank-off-outline"></ha-icon>${esc(b.text)}</span>`);
    }
    if (over.length > 0) {
      chips.push(
        `<span class="chip"><ha-icon class="bad-ico" icon="mdi:alert-circle-outline"></ha-icon>${over.length} Over Cap</span>`
      );
    }

    let html =
      `<section class="hero">` +
      `<div class="ring">` +
      `<svg viewBox="0 0 148 148" aria-hidden="true">` +
      `<circle cx="74" cy="74" r="${R}" fill="none" stroke="var(--track)" stroke-width="12"></circle>` +
      arcSvg +
      `</svg>` +
      `<div class="pct num"><b>${esc(totalPct)}%</b><span>Used</span></div>` +
      `</div>` +
      `<div class="hero-main">` +
      `<div class="eyebrow">Variable Spending · ${esc(monthName)}</div>` +
      `<div class="big num${totalOver ? " over" : ""}">${esc(fmtMoney(totalLeft))} <span class="big-unit">${totalOver ? "Over" : "Left"}</span></div>` +
      `<div class="sub num"><b>${esc(fmtMoney(totalSpent))}</b> of ${esc(fmtMoney(totalCap))} spent</div>` +
      `<div class="meta">${chips.join("")}</div>` +
      `</div>` +
      `</section>`;

    if (over.length > 0) {
      const overTot = over.reduce((acc, c) => acc + (c.spent - c.cap), 0);
      html +=
        `<section class="group" data-group="over">` +
        `<div class="ghead"><h2>Over Cap</h2><span class="count">${over.length}</span><span class="tot bad num">${esc(fmtMoney(overTot))} over</span></div>` +
        `<div class="grid">${over.map((c) => this._renderCard(c)).join("")}</div>` +
        `</section>`;
    }

    if (within.length > 0) {
      const withinLeft = within.reduce((acc, c) => acc + (c.cap - c.spent), 0);
      html +=
        `<section class="group" data-group="within">` +
        `<div class="ghead"><h2>Within Cap</h2><span class="count">${within.length}</span><span class="tot good num">${esc(fmtMoney(withinLeft))} left</span></div>` +
        `<div class="grid">${within.map((c) => this._renderCard(c)).join("")}</div>` +
        `</section>`;
    }

    if (unused.length > 0) {
      html +=
        `<section class="group" data-group="unused">` +
        `<div class="ghead"><h2>Not Used Yet</h2><span class="count">${unused.length}</span><span class="tot mut">No spending this month</span></div>` +
        `<div class="chips">${unused.map((c) => this._renderMini(c)).join("")}</div>` +
        `</section>`;
    }

    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="wrap">${html}</div>`;
  }
}

const staleBanks = (snapSt) => {
  const d = snapSt && snapSt.attributes && snapSt.attributes.data;
  const list = d && Array.isArray(d.stale) ? d.stale : [];
  return list
    .filter((b) => b && b.n)
    .map((b) => {
      const h = Number(b.h);
      const label = h >= 999 ? "Needs Reconnect" : h >= 48 ? `${Math.floor(h / 24)} Days Behind` : `${Math.round(h)} Hours Behind`;
      return { text: `${b.n} ${label}` };
    });
};

const STYLE = `
:host {
  display: block;
  box-sizing: border-box;
  background: transparent;
  --surface: #161a1e;
  --surface-alt: #12161a;
  --surface-mini: #13171a;
  --hero-glow: #1b2228;
  --line: #232a30;
  --line-over: #3a2523;
  --track: #242c33;
  --text: #e9edf0;
  --muted: #8995a0;
  --mini-ico: #6f7b86;
  --good: #62bb7e;
  --warn: #e9a94b;
  --bad: #e86a62;
  --font: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--text);
  font-family: var(--font);
  -webkit-font-smoothing: antialiased;
}
*, *::before, *::after {
  box-sizing: border-box;
}
.wrap {
  display: flex;
  flex-direction: column;
  gap: 26px;
  max-width: 1040px;
  margin: 0 auto;
  padding: 16px;
  color: var(--text);
  font-family: var(--font);
}
.num {
  font-variant-numeric: tabular-nums;
}
.empty {
  padding: 28px 16px;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
}

/* hero */
.hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px 32px;
  padding: 28px 32px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: radial-gradient(120% 140% at 0% 0%, var(--hero-glow) 0%, var(--surface) 55%);
}
.ring {
  position: relative;
  width: 148px;
  height: 148px;
  flex: none;
}
.ring svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.ring .pct {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.ring .pct b {
  font-size: 34px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
}
.ring .pct span {
  font-size: 11px;
  color: var(--muted);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.hero-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1 1 240px;
}
.eyebrow {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}
.big {
  font-size: clamp(40px, 8vw, 56px);
  white-space: nowrap;
  line-height: 1;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--text);
}
.big.over {
  color: var(--bad);
}
.big-unit {
  font-size: 22px;
  font-weight: 700;
  color: var(--muted);
  letter-spacing: 0;
}
.big.over .big-unit {
  color: var(--bad);
}
.sub {
  font-size: 15px;
  color: var(--muted);
  font-weight: 500;
}
.sub b {
  color: var(--text);
  font-weight: 700;
}
.meta {
  margin-top: 8px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  padding: 5px 11px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface-alt);
}
.chip.warn {
  color: var(--warn);
  border-color: color-mix(in srgb, var(--warn) 35%, var(--line));
}
.chip ha-icon {
  --mdc-icon-size: 14px;
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.chip ha-icon.bad-ico {
  color: var(--bad);
}

/* groups */
.group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ghead {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 0 4px;
}
.ghead h2 {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text);
}
.ghead .count {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}
.ghead .tot {
  margin-left: auto;
  font-size: 13px;
  font-weight: 700;
}
.tot.bad {
  color: var(--bad);
}
.tot.good {
  color: var(--good);
}
.tot.mut {
  color: var(--muted);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

/* cards */
.card {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 16px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}
.card.over {
  border-color: var(--line-over);
}
.card.over::before {
  content: "";
  position: absolute;
  left: 0;
  top: 14px;
  bottom: 14px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--bad);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ico {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  flex: none;
  background: color-mix(in srgb, var(--c) 14%, transparent);
  color: var(--c);
}
.ico ha-icon {
  --mdc-icon-size: 20px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.name {
  font-size: 15px;
  font-weight: 700;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
}
.amt {
  margin-left: auto;
  text-align: right;
  line-height: 1.05;
  flex: none;
}
.amt b {
  display: block;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text);
}
.amt span {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}
.card.over .amt b,
.card.over .amt span {
  color: var(--bad);
}
.track {
  height: 7px;
  border-radius: 999px;
  background: var(--track);
  overflow: hidden;
}
.fill {
  height: 100%;
  border-radius: 999px;
  background: var(--c);
}
.foot {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}

/* not used */
.chips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
}
.mini {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface-mini);
}
.mini .ico {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  --c: var(--mini-ico);
}
.mini .ico ha-icon {
  --mdc-icon-size: 16px;
  width: 16px;
  height: 16px;
}
.mini .t {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.15;
}
.mini .t b {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
}
.mini .t span {
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
}
`;

if (!customElements.get("budget-card")) customElements.define("budget-card", BudgetCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "budget-card",
  name: "Budget",
  description: "Monthly variable spending against caps",
});
})();
