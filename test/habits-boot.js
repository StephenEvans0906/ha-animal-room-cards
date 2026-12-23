// Smart Reminders test rig (tests 480-489): the Fish card with app/www/habits.js, on fixtures shaped like the real
// fish_log (summary "date · tank · Water Change · 20%", description {id, tankId, type, date, sortKey, ts, pct, what,
// updated, v}). Dates are relative to the page's today, so the tests never break when the day rolls over.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

// build: (helpers) => ({tanks: [...], log: [...]}) where helpers = {d(n): date n days from today, T(id, name, extra), L(tankId, type, date, extra), gaps(tankId, type, gapsArr, since, extra)}
async function boot(build, { pro, noHabits, cfg = {} } = {}) {
  const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {};
  if (pro != null) w.SiphonPro = { active: pro };
  w.eval(read("cards/shared.js"));
  if (!noHabits) w.eval(read("app/www/habits.js"));
  w.eval(read("cards/animal-room-cards.js"));
  const { todayStr, addDays } = w.ARC, today = todayStr(), d = (n) => addDays(today, n);
  let k = 0;
  const T = (id, name, extra = {}) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, group: "Fish", wcDays: 0, livestock: [], updated: 1, v: 1, ...extra }) });
  const LBL = { wc: "Water Change", filter: "Filter Clean", test: "Test", dose: "Dose", feed: "Fed", treat: "Treatment" };
  const L = (tankId, type, date, extra = {}) => { k++; const sk = Date.parse(`${date}T19:00:00Z`) + k; return { uid: `l${k}`, summary: `${date} · ${tankId} · ${LBL[type] || type}${extra.pct ? ` · ${extra.pct}%` : ""}${extra.what ? ` · ${extra.what}` : ""}`, status: "needs_action", description: J({ id: `e${k}`, tankId, type, date, sortKey: sk, ts: sk + 3600000, updated: sk + 3600000, v: 1, ...extra }) }; };
  // entries from gaps (oldest first), the newest `since` days ago
  const gaps = (tankId, type, gs, since, extra = {}) => { const ds = [-since]; for (let i = gs.length - 1; i >= 0; i--) ds.unshift(ds[0] - gs[i]); return ds.map((n) => L(tankId, type, d(n), typeof extra === "function" ? extra(n) : extra)); };
  const { tanks, log } = build({ d, T, L, gaps });
  const data = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_supplies": [] };
  const calls = [];
  const hass = { states: {}, services: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: data[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
  w.customElements.get("ha-card") || w.customElements.define("ha-card", class extends w.HTMLElement {});
  const F = w.document.createElement("fish-room-card"); F.setConfig({ type: "custom:fish-room-card", ask: false, ...cfg }); w.document.body.appendChild(F); F.hass = hass;
  await tick(60);
  const toasts = [];
  F.addEventListener("hass-notification", (e) => toasts.push(e.detail));
  return { w, F, data, calls, toasts, today, d, J };
}
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const openTank = async (F, uid) => { F._state.open = uid; F._render(); await tick(10); return F.shadowRoot.querySelector("#ov") || F.shadowRoot; };
module.exports = { boot, txt, tick, openTank, read, J };
