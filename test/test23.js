// Budget card: hero totals & ring, category grouping/sorting, freshness & stale chip,
// missing/unavailable sensor handling, fallback totals, and empty state.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/budget-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

// Fixed Phoenix mid-December 2026 time: Dec 13, 2026 12:00 PM Phoenix (19:00 UTC)
const DEC13_NOON_PHX = Date.UTC(2026, 11, 13, 19, 0, 0);
w.Date.now = () => DEC13_NOON_PHX;

const makeCat = (spent, cap) => {
  const left = cap - spent;
  const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0;
  const status = spent > cap ? "Over Cap" : spent === 0 ? "Not Used" : pct >= 85 ? "Near Cap" : "Under Cap";
  return { state: String(pct), attributes: { spent, cap, left, status } };
};

const baseStates = () => ({
  "sensor.budget_groceries": makeCat(554, 1400),
  "sensor.budget_restaurants": makeCat(568, 300),
  "sensor.budget_pets": makeCat(628, 600),
  "sensor.budget_gas": makeCat(18, 200),
  "sensor.budget_household": makeCat(246, 200),
  "sensor.budget_medical": makeCat(0, 100),
  "sensor.budget_auto_maintenance": makeCat(37, 100),
  "sensor.budget_shopping": makeCat(280, 300),
  "sensor.budget_home_improvement": makeCat(83, 200),
  "sensor.budget_entertainment": makeCat(97, 100),
  "sensor.budget_personal": makeCat(0, 100),
  "sensor.budget_gifts": makeCat(0, 75),
  "sensor.budget_coffee": makeCat(0, 40),
  "sensor.budget_electronics": makeCat(175, 50),
  "sensor.budget_clothing": makeCat(82, 100),
  "sensor.budget_streaming": makeCat(91, 150),
  "sensor.budget_child_activities": makeCat(0, 250),
  "sensor.budget_cash_atm": makeCat(0, 200),
  "sensor.budget_travel": makeCat(0, 200),
  "sensor.budget_variable_total": {
    state: "61",
    attributes: { spent: 2859, cap: 4665, left: 1806 },
  },
  // Dec 13, 2026 5:47 AM Phoenix = 12:47 UTC (same Phoenix day)
  "sensor.budget_snapshot": { state: "2026-12-13T12:47:00Z", attributes: {} },
});

try {
  // Registration & stub config & card size
  const Ctor = w.customElements.get("budget-card");
  assert.ok(Ctor, "budget-card custom element registered");
  const stub = Ctor.getStubConfig();
  assert.ok(stub && typeof stub === "object" && Object.keys(stub).length === 0, "getStubConfig returns {}");
  assert.ok(
    Array.isArray(w.customCards) && w.customCards.some((c) => c.type === "budget-card"),
    "window.customCards includes budget-card"
  );

  const card = w.document.createElement("budget-card");
  assert.strictEqual(card.getCardSize(), 12, "getCardSize returns 12");
  card.setConfig({});
  w.document.body.appendChild(card);

  const states = baseStates();
  card.hass = { states };

  const sr = card.shadowRoot;
  assert.ok(sr, "shadowRoot created");
  assert.ok(!sr.querySelector("ha-card"), "ha-card-free markup");
  assert.ok(sr.querySelector(".wrap"), "plain .wrap container rendered");

  // Hero assertions
  const heroTxt = txt(sr.querySelector(".hero"));
  assert.ok(heroTxt.includes("$1,806") && heroTxt.includes("Left"), "hero shows $1,806 Left: " + heroTxt);
  assert.ok(heroTxt.includes("61%"), "hero ring shows 61%");
  assert.ok(heroTxt.includes("$2,859") && heroTxt.includes("$4,665"), "hero shows spent and cap");
  assert.ok(heroTxt.includes("Variable Spending · December"), "hero eyebrow shows December");
  assert.ok(heroTxt.includes("18 Days Left"), "hero shows 18 Days Left");
  assert.ok(heroTxt.includes("Updated 5:47 AM"), "hero shows same-day Updated time: " + heroTxt);
  assert.ok(!heroTxt.includes("Over Cap"), "the count is on the Over Cap group only");
  assert.ok(!heroTxt.includes("Stale"), "fresh snapshot does not show Stale");

  // Over Cap group: Restaurants (268), Electronics (125), Household (46), Pets (28)
  const overGroup = sr.querySelector('[data-group="over"]');
  assert.ok(overGroup, "Over Cap group rendered");
  assert.ok(txt(overGroup.querySelector(".ghead")).includes("$467 over"), "Over Cap total is $467 over");
  const overCards = [...overGroup.querySelectorAll(".card")];
  assert.deepStrictEqual(
    overCards.map((el) => txt(el.querySelector(".name"))),
    ["Restaurants", "Electronics", "Household", "Pets"],
    "Over Cap ordered by amount over descending"
  );
  const restAmt = txt(overCards[0].querySelector(".amt"));
  assert.ok(restAmt.includes("$268") && restAmt.includes("Over"), "Restaurants shows $268 Over: " + restAmt);
  assert.ok(overCards[0].classList.contains("over"), "Restaurants card has .over class");

  // Within Cap group: 8 cards, ordered by percent descending
  const withinGroup = sr.querySelector('[data-group="within"]');
  assert.ok(withinGroup, "Within Cap group rendered");
  const withinCards = [...withinGroup.querySelectorAll(".card")];
  assert.strictEqual(withinCards.length, 8, "Within Cap has 8 cards");
  assert.strictEqual(txt(withinCards[0].querySelector(".name")), "Entertainment", "highest pct first in Within Cap");
  assert.strictEqual(txt(withinCards[7].querySelector(".name")), "Gas", "lowest pct last in Within Cap");

  // Not Used Yet group: 7 chips
  const unusedGroup = sr.querySelector('[data-group="unused"]');
  assert.ok(unusedGroup, "Not Used Yet group rendered");
  const unusedChips = [...unusedGroup.querySelectorAll(".mini")];
  assert.strictEqual(unusedChips.length, 7, "Not Used Yet has 7 chips");

  // Signature check: unrelated entity change does not re-render
  const prevHeroEl = sr.querySelector(".hero");
  card.hass = { states: { ...states, "sensor.unrelated": { state: "42", attributes: {} } } };
  assert.strictEqual(sr.querySelector(".hero"), prevHeroEl, "unchanged budget states do not re-render");

  // Earlier day within 36 hours shows date without Stale (Dec 12 5:47 AM Phoenix = 30h13m old)
  const statesYesterday = {
    ...baseStates(),
    "sensor.budget_snapshot": { state: "2026-12-12T12:47:00Z", attributes: {} },
  };
  card.hass = { states: statesYesterday };
  const yesterdayHero = txt(sr.querySelector(".hero"));
  assert.ok(yesterdayHero.includes("Updated Dec 12, 5:47 AM"), "earlier day shows month/day: " + yesterdayHero);
  assert.ok(!yesterdayHero.includes("Stale"), "within 36h is not Stale");

  // Snapshot older than 36 hours shows Stale with warning class (Dec 11 5:47 AM Phoenix = 54h13m old)
  const statesStale = {
    ...baseStates(),
    "sensor.budget_snapshot": { state: "2026-12-11T12:47:00Z", attributes: {} },
  };
  card.hass = { states: statesStale };
  const staleChip = sr.querySelector(".chip.warn");
  assert.ok(staleChip, "stale snapshot chip gets .warn class");
  assert.ok(txt(staleChip).includes("Stale") && txt(staleChip).includes("Dec 11, 5:47 AM"), "stale chip text: " + txt(staleChip));

  // Missing and unavailable sensors are skipped without throwing; unavailable total falls back to sum
  const statesPartial = baseStates();
  delete statesPartial["sensor.budget_restaurants"];
  statesPartial["sensor.budget_travel"] = { state: "unavailable", attributes: {} };
  statesPartial["sensor.budget_variable_total"] = { state: "unavailable", attributes: {} };
  card.hass = { states: statesPartial };
  assert.strictEqual(sr.querySelectorAll('[data-group="over"] .card').length, 3, "missing over-cap sensor skipped");
  assert.strictEqual(sr.querySelectorAll('[data-group="unused"] .mini').length, 6, "unavailable unused sensor skipped");
  assert.ok(txt(sr.querySelector(".hero")).includes("$2,291"), "fallback total spent summed from remaining categories");

  // Singular day left (Dec 30) and 0 days left (Dec 31)
  w.Date.now = () => Date.UTC(2026, 11, 30, 19, 0, 0);
  card.hass = { states: baseStates() };
  assert.ok(txt(sr.querySelector(".hero")).includes("1 Day Left"), "singular 1 Day Left");
  w.Date.now = () => Date.UTC(2026, 11, 31, 19, 0, 0);
  card.hass = { states: baseStates() };
  assert.ok(txt(sr.querySelector(".hero")).includes("0 Days Left"), "0 Days Left on last day");

  // Total over cap shows Over in hero
  w.Date.now = () => DEC13_NOON_PHX;
  const statesOverTotal = {
    "sensor.budget_restaurants": makeCat(500, 300),
    "sensor.budget_variable_total": { state: "167", attributes: { spent: 500, cap: 300, left: -200 } },
  };
  card.hass = { states: statesOverTotal };
  const overHero = txt(sr.querySelector(".hero"));
  assert.ok(overHero.includes("$200") && overHero.includes("Over"), "over-cap total shows $200 Over: " + overHero);
  assert.ok(!sr.querySelector('[data-group="within"]'), "empty Within Cap group hidden");
  assert.ok(!sr.querySelector('[data-group="unused"]'), "empty Not Used Yet group hidden");

  // Stale bank chips come from sensor.budget_snapshot data.stale
  w.Date.now = () => DEC13_NOON_PHX;
  const staleStates = baseStates();
  staleStates["sensor.budget_snapshot"] = {
    state: staleStates["sensor.budget_snapshot"].state,
    attributes: { data: { stale: [{ n: "Capital One", h: 50 }, { n: "PayPal", h: 40 }, { n: "Navy Federal", h: 999 }] } },
  };
  card.hass = { states: staleStates };
  const staleHero = txt(sr.querySelector(".hero"));
  assert.ok(staleHero.includes("Capital One 2 Days Behind"), "stale bank chip (days): " + staleHero);
  assert.ok(staleHero.includes("PayPal 40 Hours Behind"), "stale bank chip (hours): " + staleHero);
  assert.ok(staleHero.includes("Navy Federal Needs Reconnect"), "reconnect chip: " + staleHero);
  card.hass = { states: baseStates() };
  assert.ok(!txt(sr.querySelector(".hero")).includes("Behind"), "no stale chips when none");

  // No sensors at all shows "No budget data yet"
  card.hass = { states: {} };
  assert.strictEqual(txt(sr.querySelector(".wrap")), "No budget data yet", "empty state shows No budget data yet");

  console.log("test23 ok");
} catch (err) {
  console.error(err);
  process.exit(1);
}
