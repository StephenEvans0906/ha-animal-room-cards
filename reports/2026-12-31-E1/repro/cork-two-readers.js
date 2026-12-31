// R6 part U, "two readers for one value", Corkbark vs the Reptiles dashboard card: the SAME Home Assistant items (the shapes
// older card versions, the HA chat scripts and older apps wrote) are opened by Corkbark (apps/reptile/www, its own model
// rmodel.js) and by the dashboard card (cards/reptile-room-card.js, its own model _model0). For each animal: the feeding
// interval used, the last feed's date, the next feed, care and gear due, the newest weight, the targets; and the money
// totals. A row prints SAME or DIFF. Run: REPO=<checkout> node cork-two-readers.js
const path = require("path");
const C = require("./cork-lib.js");
const rig = require("./card-rig.js");
const REPO = C.REPO, J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z"); // Mon Dec 21 2026, 12:00 Phoenix (the card rig's clock)
let uid = 1;
const item = (summary, d) => ({ uid: "x" + uid++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
// animals as older writers saved them
const animals = [
  item("Rex", { id: "rex", species: "Ball Python", feedDays: "every 10 days", prey: "Small Mice", care: { water: "3 days" }, careSet: { water: "2026-12-01" }, gear: [{ name: "UVB", kind: "uvb", every: "180", last: "2026-07-01" }], tgt: { tDay: [80, 88] }, acquired: "10/15/2026" }),
  item("Mo", { id: "mo", species: "Corn Snake", feedDays: "10-14", prey: "[object Object]", care: { spot: 7 } }), // care set with no careSet (older card / HA chat / b728435)
  item("Cy", { id: "cy", species: "Leopard Gecko", feedDays: 7, care: { water: "every 3 days" }, careSet: { water: "2026-12-01" }, gear: [{ name: "Heat Mat", every: "monthly", last: "12/01/2026" }] }),
  item("Ada", { id: "ada", species: "Ball Python", feedDays: 14, tgt: { tDay: ["84°F", "88°F"], rhDay: ["55%", "65%"] } }),
];
const log = [
  item("Rex fed", { id: "l1", animalId: "rex", type: "feed", date: "12/18/2026", sortKey: sk("2026-12-18"), ts: sk("2026-12-18") }),
  item("Mo fed", { id: "l2", animalId: "mo", type: "feed", date: "Dec 18, 2026", sortKey: sk("2026-12-18"), ts: sk("2026-12-18") }),
  item("Cy fed", { id: "l3", animalId: "cy", type: "feed", date: "2026-12-18" , sortKey: sk("2026-12-18"), ts: sk("2026-12-18") }),
  item("Cy water", { id: "l4", animalId: "cy", type: "care", care: "water", date: "12/19/2026", sortKey: sk("2026-12-19"), ts: sk("2026-12-19") }),
  item("Rex weight", { id: "l5", animalId: "rex", type: "weight", grams: "1,450", date: "2026-12-19", sortKey: sk("2026-12-19"), ts: sk("2026-12-19") }),
  item("Mo weight", { id: "l6", animalId: "mo", type: "weight", grams: "52g", date: "12/19/2026", sortKey: sk("2026-12-19"), ts: sk("2026-12-19") }),
  item("Rex gear", { id: "l7", animalId: "rex", type: "gear", what: "UVB", date: "12/02/2026", sortKey: sk("2026-12-02"), ts: sk("2026-12-02") }),
  item("Ada fed", { id: "l8", animalId: "ada", type: "feed", date: "2026-12-18T10:00:00", sortKey: sk("2026-12-18"), ts: sk("2026-12-18") }),
  item("sale", { id: "l9", animalId: null, type: "sale", what: "Hatchling", price: "$120", date: "12/20/2026", sortKey: sk("2026-12-20"), ts: sk("2026-12-20") }),
  item("buy", { id: "l10", animalId: null, type: "expense", what: "Tub", cat: "Supplies", price: "1,250.50", date: "Dec 20, 2026", sortKey: sk("2026-12-20"), ts: sk("2026-12-20") }),
];
(async () => {
  // Corkbark: the same items in its lists (the shape the owner's link copies Home Assistant's items in)
  const store = { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" };
  const h = await C.boot(REPO, store, Date.parse("2026-12-21T12:00:00"));
  const m = h.R.model;
  const app = {};
  for (const a of m.animals) app[a.id] = { feedDays: a.feedDays, lastFeed: a.lastFeed ? (a.lastFeed.d || a.lastFeed._d || a.lastFeed).date : null, due: a.due || null, care: (a.careDue || []).map((c) => `${c.k} every ${c.every}: due ${c.due}`).join("; "), gear: (a.gearList || []).map((g) => `${g.name} every ${g.every}: due ${g.due || "-"}`).join("; "), lastW: a.lastW ? `${a.lastW.g} g ${a.lastW.date}` : null, targets: (a.targets || []).map((t) => `${t.k} ${t.min}-${t.max}`).join(", ") || "none", prey: a.prey, status: a.statusText || a.status };
  const mm = m.money || {}, per = (p) => (p ? { spent: p.spent != null ? p.spent : p.out, in: p.in != null ? p.in : p.sold } : null);
  const appMoney = J({ month: per(mm.month) });
  // the dashboard card on the same items (no feeding-schedule sensor: the card works the dates out itself, as the app does)
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: NOW });
  await r.ready();
  const cm = r.card._model();
  const card = {};
  for (const a of cm.animals) card[a.id] = { feedDays: a.feedDays, lastFeed: a.lastFeed ? a.lastFeed._d.date : null, due: a.due || null, care: (a.careDue || []).map((c) => `${c.k} every ${c.every}: due ${c.due}`).join("; "), gear: (a.gearList || []).map((g) => `${g.name} every ${g.every}: due ${g.due || "-"}`).join("; "), lastW: a.weights && a.weights.length ? `${a.weights[a.weights.length - 1].g} g ${a.weights[a.weights.length - 1].date}` : null, targets: ["tDay", "tNight", "rhDay", "rhNight"].filter((k) => Array.isArray((a.tgt || {})[k])).map((k) => `${k} ${a.tgt[k].join("-")}`).join(", ") || "none", prey: a.prey, status: a.statusText || a.status };
  const cardMoney = J({ yearSpent: cm.spend.year, yearIn: cm.spend.yearIn, unpriced: cm.spend.moneyUnpriced.length });
  // the card's sensor chip for Ada (shared readSensor with a temp sensor at 86°F: inside 84-88)
  r.hass.states = { "sensor.ada_t": { state: "86", attributes: { unit_of_measurement: "°F" } } };
  const sens = window_readSensor(r, { haTemp: "sensor.ada_t", tgt: (cm.byId.ada || {}).tgt });
  console.log(`# Corkbark (rmodel.js) vs the Reptiles card (_model0), the same Home Assistant items, ${REPO}`);
  console.log(`Corkbark errors: ${h.errors.length ? h.errors.join(" | ") : "none"}`);
  let diffs = 0;
  for (const id of Object.keys(app)) {
    for (const k of Object.keys(app[id])) {
      const A = J(app[id][k]), B = J((card[id] || {})[k]);
      const same = A === B; if (!same) diffs++;
      console.log(`${same ? "SAME" : "DIFF"} ${id}.${k}: app ${A} | card ${B}`);
    }
  }
  console.log(`money: app ${appMoney} | card ${cardMoney}`);
  console.log(`card sensor chip for Ada at 86°F with tgt ${J((cm.byId.ada || {}).tgt)}: inT=${sens && sens.inT} (Corkbark targets: ${app.ada.targets})`);
  // the card's quick Fed on Mo (Prey "[object Object]", left by build 3541799's Edit Animal: D9 part U finding 2)
  const mo = animals.find((x) => x.summary === "Mo");
  r.card._state.open = mo.uid; r.card._render(); await r.tick(30);
  const qb = r.card.shadowRoot.querySelector('[data-q="feed"]');
  if (qb) { qb.click(); await r.tick(80); }
  const fedMo = r.logs().filter((l) => l.animalId === "mo" && l.type === "feed").pop();
  console.log(`card quick Fed on Mo: ${qb ? "tapped" : "no button"}; newest Mo feed saved prey ${J(fedMo && fedMo.prey)} (Corkbark shows Mo's Prey as ${J(app.mo.prey)})`);
  console.log(`${diffs} DIFF rows`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
function window_readSensor(r, src) { return r.w.ARC.readSensor(r.hass, src); }
