// D1 Siphon helpers: boot the real phone app (zlib.boot, scripts from the build's own index.html), call its scripts the way
// the card does, build a phone with every new field (Dec 25 features), and compare two phones record by record.
const L = require("./zlib.js");
const { J, P, tick } = L;
// a card script through the app's local Home Assistant (what the card's _script does)
async function call(h, service, data) {
  const r = await h.card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
  await tick(30);
  const res = r && r.response;
  if (!res || res.ok === false) throw new Error(`${service}: ${J(res)}`);
  return res;
}
const listOf = (h, n) => P(h.files[`fishroom/${n}.json`] || "[]");
// a phone's data by record id: {list: {id: {summary, status, d}}} (uids differ by phone, so they are left out)
function byId(files) {
  const out = {};
  for (const n of ["tanks", "log", "supplies", "deleted"]) {
    out[n] = {};
    for (const it of P(files[`fishroom/${n}.json`] || "[]")) { let d = {}; try { d = P(it.description); } catch (e) {} const id = n === "deleted" ? it.summary : String(d.id); out[n][id] = { summary: it.summary, status: it.status || "needs_action", d }; }
  }
  return out;
}
// the new fields only, per record, so a diff reads short: tanks away/cycling/autoDoses/seasons, log time/cause/health
// fields, supplies shop/gear fields
const NEWF = { tanks: ["away", "cycling", "autoDoses", "seasons"], log: ["time", "p_temp", "cause", "symptoms", "outcome", "closed", "health", "roomGear", "type", "what", "note", "date", "sortKey", "amount", "unit"], supplies: ["shop", "got", "shopGot", "kind", "gk", "act", "every", "everyU", "gal", "last", "added", "done", "bought", "price", "warranty", "note", "buyId", "ml0", "mlAt", "mlDay", "size", "sizeU"] };
function newFields(files) {
  const a = byId(files), o = {};
  for (const n of ["tanks", "log", "supplies"]) { o[n] = {}; for (const [id, r] of Object.entries(a[n])) { const x = {}; for (const k of NEWF[n]) if (r.d[k] !== undefined) x[k] = r.d[k]; o[n][`${r.summary} (${id})`] = x; } }
  return o;
}
// every difference between two phones' records (ignoring `updated`/`fat` stamps when asked)
function diff(a, b, { ignore = [] } = {}) {
  const A = byId(a), B = byId(b), out = [];
  const strip = (r) => { if (!r) return r; const d = { ...r.d }; for (const k of ignore) delete d[k]; return J({ s: r.summary, st: r.status, d: sortKeys(d) }); };
  for (const n of ["tanks", "log", "supplies", "deleted"]) for (const id of new Set([...Object.keys(A[n]), ...Object.keys(B[n])])) {
    const x = strip(A[n][id]), y = strip(B[n][id]);
    if (x !== y) out.push(`${n} ${id}: ${x === undefined ? "(missing)" : x.slice(0, 900)}\n      -> ${y === undefined ? "(missing)" : y.slice(0, 900)}`);
  }
  return out;
}
const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortKeys(x[k])])) : x);
// a record-level diff of only the new fields
function newDiff(a, b) {
  const A = newFields(a), B = newFields(b), out = [];
  for (const n of Object.keys(A)) for (const k of new Set([...Object.keys(A[n]), ...Object.keys(B[n])])) { const x = J(sortKeys(A[n][k])), y = J(sortKeys(B[n][k])); if (x !== y) out.push(`${n} ${k}: ${x} -> ${y}`); }
  return out;
}
// what the person sees that the new features work out (Today, mL Left, season status, cycling stage, open cases)
function seen(h) {
  const c = h.card(); const m = c._model();
  const o = {};
  for (const t of m.tanks) o[t.name] = { status: t.status, wc: t.wcText || t.wcStatus, feed: [t.feedStatus, t.feedText], away: (t.away || []).length, autoN: (c._adRaw ? c._adRaw(t) : []).length, open: (c._hlOpen ? c._hlOpen(t) : []).map((l) => l._d.id) };
  o.supplies = (m.supplies || []).map((s) => [s.name, s.mlLeft, s.auto && s.auto.perDay]);
  o.shop = c._shopItems ? c._shopItems().map((x) => [x.name, !!x.got]) : null;
  o.gear = c._rgList ? c._rgList().map((x) => [x.name, x.last, (x.done || []).length]) : null;
  return o;
}

// ---- a phone with every Dec 25 field, made through the app's own scripts and forms ----
async function makeNew(h, { prefix = "" } = {}) {
  const T = (n) => prefix + n;
  const gear = (name, kind, every) => ({ name, kind, every });
  await call(h, "fish_tank_update", { add: true, tank: T("Reef 40"), changes: { group: "Fish", started: "2026-01-10", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Pellets", waterParams: [{ k: "temp", lo: 76, hi: 80 }, { k: "ph", lo: 7.8, hi: 8.4 }], livestock: [], equipmentList: [gear("Canister", "canister", 30)], doses: [{ what: "Easy Green", amt: 2, unit: "mL", every: 1 }] } });
  await call(h, "fish_tank_update", { add: true, tank: T("Patio Pond"), changes: { group: "Fish", started: "2025-05-01", size: "100 gal", volume: 100, volumeUnit: "gal", wcDays: 14, feedDays: 1, livestock: [] } });
  await call(h, "fish_tank_update", { add: true, tank: T("New 20"), changes: { group: "Fish", started: "2026-12-10", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, livestock: [] } });
  const tanks = () => listOf(h, "tanks").map((x) => ({ uid: x.uid, name: x.summary, ...P(x.description) }));
  const id = (n) => tanks().find((t) => t.name === T(n)).id;
  // livestock + Time Of Day tests + Cause Of Loss + Health cases
  await call(h, "fish_log", { tank: id("Reef 40"), type: "added", what: "Clownfish", count: 4, date: "2026-11-01", extra: { cat: "Fish" } });
  await call(h, "fish_log", { tank: id("Reef 40"), type: "test", date: "2026-12-18", extra: { p_temp: 78, p_ph: 8.1, time: "07:45" } });
  await call(h, "fish_log", { tank: id("Reef 40"), type: "test", date: "2026-12-18", extra: { p_temp: 79, p_ph: 8.2, time: "19:30" } });
  await call(h, "fish_log", { tank: id("Reef 40"), type: "test", date: "2026-12-19", extra: { p_temp: 78 } }); // (no time: as the HA script writes)
  await call(h, "fish_log", { tank: id("Reef 40"), type: "loss", what: "Clownfish", count: 1, date: "2026-12-12", extra: { cause: "jumped" } });
  await call(h, "fish_log", { tank: id("Reef 40"), type: "health", what: "Clownfish", note: "two fish scratching", date: "2026-12-15", extra: { symptoms: ["White Spots", "Clamped Fins"] } });
  await call(h, "fish_log", { tank: id("Reef 40"), type: "health", what: "Clownfish", date: "2026-12-05", extra: { symptoms: ["Not Eating"] } });
  const caseB = listOf(h, "log").map((x) => P(x.description)).find((d) => d.type === "health" && d.date === "2026-12-05");
  await call(h, "fish_log", { tank: id("Reef 40"), type: "loss", what: "Clownfish", count: 1, date: "2026-12-09", extra: { cause: "disease", health: caseB.id } });
  // close case B as lost (the card's Lost path: the Loss closes it; also make sure outcome is there)
  const cB = listOf(h, "log").map((x) => P(x.description)).find((d) => d.id === caseB.id);
  if (!cB.outcome) await h.card()._hlClose(caseB.id, "lost", "2026-12-09", true);
  // Cycling Tracker on New 20, with readings
  await call(h, "fish_tank_update", { tank: id("New 20"), changes: { cycling: { on: true, since: "2026-12-10" }, waterParams: [{ k: "nh3" }, { k: "no2" }, { k: "no3" }] } });
  await call(h, "fish_log", { tank: id("New 20"), type: "test", date: "2026-12-14", extra: { p_nh3: 2, p_no2: 0.5, p_no3: 5, time: "08:00" } });
  // Seasonal Schedules on the pond; Automatic Doses on the reef (two versions: a change)
  await call(h, "fish_tank_update", { tank: id("Patio Pond"), changes: { seasons: { feed: { on: [4, 5, 6, 7, 8, 9, 10] }, wc: { on: [3, 4, 5, 6, 7, 8, 9, 10, 11], alt: { m: [6, 7, 8], every: 7 } } } } });
  await call(h, "fish_tank_update", { tank: id("Reef 40"), changes: { autoDoses: [{ id: "ad1", sid: "ad1", what: "Easy Green", ml: 2, per: 1, wd: null, from: "2026-12-01", to: "2026-12-14" }, { id: "ad2", sid: "ad1", what: "Easy Green", ml: 3, per: 1, wd: null, from: "2026-12-15" }, { id: "ad3", sid: "ad3", what: "Alk", ml: 5, per: 2, wd: [1, 3, 5], from: "2026-12-02", paused: true, to: "2026-12-10" }] } });
  // Away Dates: a past trip for the reef only, and a whole-room trip ahead (through the app's own Away save)
  const A = h.w.ARC.AWAY;
  await A.save(h.card(), "", { from: "2026-12-21", to: "2026-12-28", note: "Flagstaff", room: true }); await tick(60);
  await A.save(h.card(), "", { from: "2026-12-02", to: "2026-12-04", ids: [String(id("Reef 40"))] }); await tick(60);
  // Supplies: a bottle (mL Left works out with the auto doses), a manual dose, a Shopping List item and a checked one
  await h.card()._hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: "Easy Green", description: J({ id: `s-${prefix}eg`, name: "Easy Green", size: 500, sizeU: "mL", ml0: 500, mlAt: Date.parse("2026-11-30T09:00:00"), mlDay: "2026-11-30", qty: 1, unit: "bottles" }) });
  await tick(40);
  await call(h, "fish_log", { tank: id("Reef 40"), type: "dose", what: "Easy Green", date: "2026-12-16", extra: { amount: 4, unit: "mL" } });
  await h.card()._shopAdd(T("Filter Floss")); await tick(40);
  await h.card()._shopAdd(T("Nitrate Test Kit")); await tick(40);
  const fl = h.card()._shopItems().find((x) => x.name === T("Nitrate Test Kit"));
  if (fl) { await h.card()._shopCheck(fl.uid); await tick(40); }
  // Room Equipment through its form, with a price (logged in Money: buyId) and a ✓ Replaced
  h.card()._rgOpen(); await tick(60);
  const R = h.R(), set = (i, v) => { R.getElementById(i).value = v; };
  set("rg_name", T("RO/DI Cartridges")); set("rg_every", "6"); set("rg_gal", "50"); set("rg_last", "2026-06-20"); set("rg_bought", "2025-01-02"); set("rg_price", "$129.99"); set("rg_warr", "2027-01-02"); set("rg_note", "5-stage");
  R.getElementById("rgsave").click(); await tick(150);
  const rg = h.card()._rgList().find((x) => x.name === T("RO/DI Cartridges"));
  if (rg) { h.card()._rgOpen(rg.uid); await tick(60); const done = R.getElementById("rgdone") || [...R.querySelectorAll("button")].find((b) => /^✓ .*Today$/.test(b.textContent.trim())); if (done) { done.click(); await tick(150); } h.card()._closeModal ? h.card()._closeModal() : null; }
  await tick(100);
  return { id };
}
module.exports = { ...L, call, listOf, byId, newFields, diff, newDiff, seen, makeNew, sortKeys };
