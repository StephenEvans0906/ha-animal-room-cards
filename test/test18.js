// Morning Brief card: live readings, stale cutoff 06:30, doubled label strip,
// mail sorting & subtitle, evening view (past rows + Tomorrow strip), chat leftovers, stat aliases.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Fixed fake clock: Thu Dec 10, 2026 06:00:00 local initially (changed per scenario).
const RealDate = w.Date;
let mockNowMs = new RealDate(2026, 11, 10, 6, 0, 0).getTime();
class MockDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(mockNowMs);
    else super(...args);
  }
  static now() { return mockNowMs; }
}
w.Date = MockDate;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/morning-brief-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

function mountCard(config, { brief, reptiles = [], states = {} }) {
  const subs = {};
  const data = {
    "todo.morning_brief": brief ? [{ uid: "b1", summary: "Brief", status: "needs_action", description: J(brief) }] : [],
    "todo.brief_replies": [],
    [config.reptiles_list || "todo.reptiles"]: reptiles,
  };
  const hass = {
    states,
    user: { name: "Test" },
    connection: {
      subscribeMessage: (cb, msg) => {
        subs[msg.entity_id] = cb;
        setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
        return Promise.resolve(() => { delete subs[msg.entity_id]; });
      },
      sendMessagePromise: async () => ({ response: { ok: true } }),
    },
  };
  const card = w.document.createElement("morning-brief-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  card.hass = hass;
  return { card, subs, hass };
}

async function run() {
  // 1. Stale cutoff 06:30: at 06:00 local with yesterday's brief (Dec 9, 06:45 am), NOT stale & banner date = Dec 9
  {
    mockNowMs = new RealDate(2026, 11, 10, 6, 0, 0).getTime();
    const yestWritten = new RealDate(2026, 11, 9, 6, 45, 0).toISOString();
    const { card } = mountCard({}, {
      brief: {
        v: 1,
        written: yestWritten,
        shape: "Steady day.",
        sections: [{ key: "today", title: "Today", lines: [{ text: "9:00 am — Meeting" }] }],
      },
    });
    await tick(35);
    const r = card.shadowRoot;
    assert.strictEqual(r.querySelector(".stale-banner"), null, "06:00 with yesterday 06:45 brief is not stale");
    assert.ok(txt(r.querySelector(".banner-date")).includes("Dec 9"), "banner date shows brief written date (Dec 9) before cutoff");
    card.remove();
  }

  // 2. Live readings (reptiles, truck, weather), doubled labels, mail order, chat leftovers, stat aliases
  {
    // Pin to 10:00 am Phoenix (UTC-7 -> 17:00 UTC) so day target applies
    mockNowMs = Date.parse("2026-12-10T17:00:00Z");
    const todayWritten = new RealDate(2026, 11, 10, 6, 40, 0).toISOString();
    const { card, hass } = mountCard({
      truck_soc: "sensor.truck_soc",
      truck_range: "sensor.truck_range",
      truck_plug: "sensor.truck_plug",
      weather: "weather.home",
    }, {
      states: {
        "sensor.truck_soc": { state: "67.6", attributes: {} },
        "sensor.truck_range": { state: "193.9137", attributes: {} },
        "sensor.truck_plug": { state: "CONNECTED", attributes: {} },
        "weather.home": { state: "sunny", attributes: { temperature: 72, temperature_unit: "°F" } },
        "sensor.loki_temp": { state: "84.6", attributes: { unit_of_measurement: "°F" } },
        "sensor.loki_rh": { state: "41.5", attributes: { unit_of_measurement: "%" } },
        "sensor.frogs_temp": { state: "74.0", attributes: { unit_of_measurement: "°F" } },
        "sensor.frogs_rh": { state: "78.0", attributes: { unit_of_measurement: "%" } },
      },
      reptiles: [
        {
          uid: "r1",
          summary: "Jennie's Ball Python",
          description: J({
            id: "bp_jennie",
            haTemp: "sensor.loki_temp",
            haRh: "sensor.loki_rh",
            tgt: { dayStart: 7, dayEnd: 19, tDay: [75, 82], tNight: [72, 76], rhDay: [55, 65], rhNight: [55, 65] },
          }),
        },
        {
          uid: "r2",
          summary: "Blackfoot dart frogs",
          description: J({
            id: "frogs",
            haTemp: "sensor.frogs_temp",
            haRh: "sensor.frogs_rh",
            tgt: { dayStart: 7, dayEnd: 19, tDay: [70, 78], tNight: [65, 72], rhDay: [70, 90], rhNight: [70, 90] },
          }),
        },
        {
          uid: "r3",
          summary: "Archived Snake",
          description: J({ id: "old", archived: true, haTemp: "sensor.loki_temp" }),
        },
      ],
      brief: {
        v: 1,
        written: todayWritten,
        shape: "Full day.",
        sections: [
          { key: "weather", title: "Weather", lines: [{ text: "High 78°F, Low 54°F" }] },
          {
            key: "purchases",
            title: "Purchases",
            lines: [
              { text: "Corner Mart $12.40 – Household – reply 'do it' to approve", id: "p1", actions: [{ kind: "recat", label: "Recategorize" }] },
              { text: "Reply with any fixes to these categories." },
            ],
          },
          {
            key: "mail",
            title: "Mail",
            lines: [
              { text: "Mail: 3 pieces" },
              { text: "Pkg 1 delivered", status: "delivered" },
              { text: "Pkg 2 delivered", status: "delivered" },
              { text: "Pkg 3 delivered", status: "delivered" },
              { text: "Pkg 4 delivered", status: "delivered" },
              { text: "Pkg 5 delivered", status: "delivered" },
              { text: "Live shrimp order", status: "in_transit", badge: "live" },
            ],
          },
          {
            key: "handling",
            title: "No Handling",
            stats: [{ label: "Snakes", value: "2" }, { label: "OK Next", value: "now" }],
            lines: [{ text: "No handling: Loki until Thu" }],
          },
          {
            key: "animals",
            title: "Animals",
            lines: [{ text: "Animals: Order crickets today" }],
          },
          {
            key: "truck",
            title: "Truck",
            lines: [{ text: "Truck: 85% · 243 mi · plugged in." }],
          },
          {
            key: "ha",
            title: "HA",
            lines: [{ text: "HA: Nightly backup ok" }],
          },
        ],
      },
    });
    await tick(35);
    const r = card.shadowRoot;

    // Weather chip has live current temp + condition + brief high/low
    const weatherTxt = txt(r.querySelector(".weather-chip"));
    assert.ok(weatherTxt.includes("72°F (22°C)") && weatherTxt.includes("Sunny") && weatherTxt.includes("78°F (26°C)"), "weather chip merges live temp/condition with brief high/low: " + weatherTxt);

    // Animals tile: live On Target 1/2, off-target Loki line, stat aliases, label strip, From the brief label
    const animalsTile = r.querySelector('[data-tile="animals"]');
    const animalsTxt = txt(animalsTile);
    assert.ok(animalsTxt.includes("1/2") && animalsTxt.includes("On Target"), "Animals shows live On Target 1/2: " + animalsTxt);
    assert.ok(animalsTxt.includes("Loki: 84.6°F (29.2°C) (target 75–82°F) · 41.5% RH (target 55–65%)"), "Animals lists off-target Loki: " + animalsTxt);
    assert.ok(animalsTxt.includes("No Handling") && animalsTxt.includes("Next OK") && animalsTxt.includes("Now"), "Stat aliases applied: " + animalsTxt);
    assert.ok(animalsTxt.includes("From the 6:40 am brief"), "Animals shows brief context label: " + animalsTxt);
    assert.ok(!animalsTxt.includes("No handling: Loki") && animalsTxt.includes("Loki until Thu"), "Doubled No handling label stripped");
    assert.ok(!animalsTxt.includes("Animals: Order") && animalsTxt.includes("Order crickets today"), "Doubled Animals label stripped");

    // Home tile: live truck row, stats (no km), label strip, no stray "· "
    const homeTile = r.querySelector('[data-tile="home"]');
    const homeTxt = txt(homeTile);
    assert.ok(homeTxt.includes("68%") && homeTxt.includes("194 mi") && !homeTxt.includes("km"), "Home stats use live Battery/Range without km: " + homeTxt);
    assert.ok(homeTxt.includes("68% · 194 mi · Plugged In"), "Home shows live truck row: " + homeTxt);
    assert.ok(!homeTxt.includes("193.9") && !homeTxt.includes("67.6"), "Live truck values are rounded: " + homeTxt);
    assert.strictEqual(homeTxt.split("Truck").length - 1, 1, "Only the live Truck row when the brief line is just the plug state: " + homeTxt);
    assert.ok(!homeTxt.includes("· Plugged in.") && !homeTxt.includes("Truck: 85%"), "Truck label & stats stripped cleanly: " + homeTxt);
    assert.ok(homeTxt.includes("Nightly backup ok") && !homeTxt.includes("HA: Nightly"), "HA label stripped: " + homeTxt);

    // Mail tile: subtitle = "Mail: 3 pieces", live shrimp sorted into first 5
    const mailTile = r.querySelector('[data-tile="mail"]');
    assert.strictEqual(txt(mailTile.querySelector(".tile-sub")), "Mail: 3 pieces", "Mail subtitle shows plain count line");
    const mailLinesTxt = [...mailTile.querySelectorAll(".line")].map(txt);
    assert.strictEqual(mailLinesTxt.length, 5, "Mail collapsed to 5 package rows (count line excluded)");
    assert.ok(mailLinesTxt[0].includes("Live shrimp order"), "Live in-transit shrimp sorted first among packages: " + mailLinesTxt[0]);

    // Purchases: chat leftover hidden, count = 1, trailing reply 'do it' stripped
    const moneyTile = r.querySelector('[data-tile="money"]');
    assert.strictEqual(txt(moneyTile.querySelector(".count-pill")), "1", "Purchases count excludes chat leftover");
    moneyTile.querySelector("[data-purchases-toggle]").click();
    await tick(15);
    const purchTxt = txt(r.querySelector('[data-tile="money"] .purchases-list'));
    assert.ok(!purchTxt.includes("Reply with any fixes"), "Chat leftover hidden");
    assert.ok(!purchTxt.includes("reply 'do it'"), "Trailing reply 'do it' stripped");
    assert.ok(purchTxt.includes("Corner Mart $12.40 – Household"), "Purchase text preserved");

    // Fallback when truck entities become unavailable (advance clock by 31s for throttle)
    mockNowMs += 31000;
    hass.states = { ...hass.states, "sensor.truck_soc": { state: "unavailable" }, "sensor.truck_range": { state: "unavailable" }, "sensor.truck_plug": { state: "unavailable" } };
    card.hass = { ...hass };
    await tick(20);
    const homeFallbackTxt = txt(r.querySelector('[data-tile="home"]'));
    assert.ok(homeFallbackTxt.includes("85%") && homeFallbackTxt.includes("243 mi") && !homeFallbackTxt.includes("km"), "Falls back to brief truck values without km: " + homeFallbackTxt);
    assert.ok(homeFallbackTxt.includes("TruckPlugged in.") || homeFallbackTxt.includes("Truck Plugged in."), "Without live data the brief's stripped truck line stays: " + homeFallbackTxt);

    card.remove();
  }

  // 3. Evening view (19:30 local): past timeline row, past leave chip, Tomorrow strip from Heads Up
  {
    mockNowMs = new RealDate(2026, 11, 10, 19, 30, 0).getTime();
    const todayWritten = new RealDate(2026, 11, 10, 6, 40, 0).toISOString();
    const { card } = mountCard({ evening_from: 18 }, {
      brief: {
        v: 1,
        written: todayWritten,
        shape: "Evening wrap.",
        sections: [
          { key: "leave", title: "Leave", lines: [{ text: "School drop-off — leave by 7:45 am" }] },
          {
            key: "today",
            title: "Today",
            lines: [
              { text: "9:00 am — Dentist" },
              { text: "9:00 pm — Lock coop" },
            ],
          },
          {
            key: "heads",
            title: "Heads Up",
            lines: [
              { text: "Tomorrow: Trash pickup at 7 am" },
              { text: "Filter order arrives Friday" },
            ],
          },
        ],
      },
    });
    await tick(35);
    const r = card.shadowRoot;

    assert.ok(r.querySelector(".leave-chip.past"), "Leave chip gets .past after leave-by time");
    const timedRows = [...r.querySelectorAll(".tl-row.timed")];
    assert.ok(timedRows[0].classList.contains("past"), "9:00 am row is .past at 19:30");
    assert.ok(!timedRows[1].classList.contains("past"), "9:00 pm row is NOT .past at 19:30");

    const tomorrowStrip = r.querySelector('[data-tile="tomorrow"]');
    assert.ok(tomorrowStrip, "Tomorrow strip rendered after 18:00");
    assert.ok(txt(tomorrowStrip).includes("Trash pickup at 7 am") && !txt(tomorrowStrip).includes("Tomorrow:"), "Tomorrow prefix stripped in strip");
    const headsTxt = txt(r.querySelector('[data-tile="heads"]'));
    assert.ok(!headsTxt.includes("Trash pickup") && headsTxt.includes("Filter order arrives Friday"), "Tomorrow line removed from Heads Up");

    card.remove();
  }

  console.log("test18 passed");
}

run().catch((e) => { console.error(e); process.exit(1); });
