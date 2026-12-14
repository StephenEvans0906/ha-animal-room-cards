// Home card: hero-less config, tile tone_t, chart section, dayHours helper, and daybars section.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, {
  url: "http://localhost/",
  runScripts: "outside-only",
});
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/home-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const waitRender = () => new Promise((resolve) => setTimeout(resolve, 40));

// Fixed local date: Sunday Dec 13, 2026 12:00 PM
const DEC13_NOON = new w.Date(2026, 11, 13, 12, 0, 0).getTime();
w.Date.now = () => DEC13_NOON;
const localSec = (y, m, d, hh, mm = 0) =>
  Math.floor(new w.Date(y, m - 1, d, hh, mm, 0).getTime() / 1000);

function makeConn() {
  const subs = [];
  const connection = {
    subscribeMessage(cb, msg) {
      const rec = { cb, msg };
      subs.push(rec);
      return Promise.resolve(() => {});
    },
    addEventListener() {},
    removeEventListener() {},
  };
  return { connection, subs };
}

(async () => {
  try {
    const Ctor = w.customElements.get("home-card");
    assert.ok(Ctor, "home-card custom element registered");
    assert.strictEqual(typeof Ctor.dayHours, "function", "HomeCard.dayHours exposed");

    // -------------------------------------------------------------------------
    // 1. Existing features without tests: no-hero config, tiles tone_t, chart section
    // -------------------------------------------------------------------------
    {
      const { connection, subs } = makeConn();
      const wsCalls = [];
      let resolveHistory;

      const config = {
        templates: {
          t_tone: "{{ states('sensor.tone') }}",
          t_on: "{{ states('sensor.on_flag') }}",
          t_sub: "{{ states('sensor.sub') }}",
        },
        sections: [
          {
            type: "tiles",
            title: "Status",
            items: [
              { name: "Mode", tone_t: "t_tone", on_t: "t_on", state_t: "t_sub" },
            ],
          },
          {
            type: "chart",
            title: "Temps",
            hours: 12,
            unit: "°F",
            series: [
              { entity: "sensor.temp_a", name: "Warm", color: "amber" },
              { entity: "sensor.temp_b", name: "Cool", color: "blue" },
            ],
          },
        ],
      };

      const card = w.document.createElement("home-card");
      card.setConfig(config);
      w.document.body.appendChild(card);

      const hass1 = {
        user: { id: "u1" },
        states: {},
        callWS(msg) {
          wsCalls.push(msg);
          return new Promise((resolve) => { resolveHistory = resolve; });
        },
        connection,
      };
      card.hass = hass1;
      await waitRender();

      const sr = card.shadowRoot;
      assert.strictEqual(sr.querySelector(".hero"), null, "config without hero renders no .hero");
      assert.strictEqual(sr.querySelectorAll("section.card").length, 2, "sections still render without hero");

      // Push template values for tone_t tile
      const pushTpl = (key, result) => {
        const rec = subs.find((s) => s.msg && s.msg.template === config.templates[key]);
        assert.ok(rec, "found template sub for " + key);
        rec.cb({ result });
      };
      pushTpl("t_tone", "green");
      pushTpl("t_on", "true");
      pushTpl("t_sub", "Ready");
      await waitRender();

      const tile = sr.querySelector(".t");
      assert.ok(tile, "tile rendered");
      assert.ok(tile.classList.contains("tone-green"), "tone_t adds tone-green class");
      assert.ok(!tile.classList.contains("on"), "tile with tone_t and no entity never gets .on");
      assert.strictEqual(txt(tile.querySelector(".tx span")), "Ready", "tile state_t rendered");

      // Chart called callWS once with right entity_ids and 12h window
      assert.strictEqual(wsCalls.length, 1, "chart called callWS once on initial render");
      const req = wsCalls[0];
      assert.strictEqual(req.type, "history/history_during_period");
      assert.deepEqual(req.entity_ids, ["sensor.temp_a", "sensor.temp_b"]);
      assert.strictEqual(req.minimal_response, true);
      assert.strictEqual(req.no_attributes, true);
      assert.strictEqual(req.significant_changes_only, false);
      const reqStart = new Date(req.start_time).getTime();
      const reqEnd = new Date(req.end_time).getTime();
      assert.strictEqual(reqEnd, DEC13_NOON, "chart end_time is now");
      assert.strictEqual(reqEnd - reqStart, 12 * 3600000, "chart window matches 12 hours");

      // Second hass set must not trigger another callWS
      card.hass = { ...hass1 };
      await waitRender();
      assert.strictEqual(wsCalls.length, 1, "chart does not call callWS again on second hass set");

      // Resolve history data and verify legend shows latest values
      resolveHistory({
        "sensor.temp_a": [
          { s: "80.0", lu: localSec(2026, 12, 13, 2, 0) },
          { s: "82.5", lu: localSec(2026, 12, 13, 11, 0) },
        ],
        "sensor.temp_b": [
          { s: "72.0", lu: localSec(2026, 12, 13, 3, 0) },
          { s: "74.0", lu: localSec(2026, 12, 13, 10, 30) },
        ],
      });
      await waitRender();

      assert.ok(sr.querySelector("svg.chart-svg"), "chart svg rendered");
      const legVals = [...sr.querySelectorAll(".chart-leg-val")].map(txt);
      assert.deepEqual(legVals, ["82.5°F", "74°F"], "chart legend shows latest values");

      card.remove();
    }

    // Chart "No Data Yet" state
    {
      const { connection } = makeConn();
      const card = w.document.createElement("home-card");
      card.setConfig({
        sections: [
          {
            type: "chart",
            title: "Empty Chart",
            hours: 24,
            series: [{ entity: "sensor.empty_one", name: "Empty" }],
          },
        ],
      });
      w.document.body.appendChild(card);
      card.hass = {
        user: { id: "u1" },
        states: {},
        callWS: () => Promise.resolve({ "sensor.empty_one": [] }),
        connection,
      };
      await waitRender();

      const sr = card.shadowRoot;
      assert.ok(txt(sr).includes("No Data Yet"), "chart shows No Data Yet for empty history");
      assert.strictEqual(sr.querySelector("svg"), null, "no svg when No Data Yet");
      card.remove();
    }

    // Chart "Couldn't Load History" state
    {
      const { connection } = makeConn();
      const card = w.document.createElement("home-card");
      card.setConfig({
        sections: [
          {
            type: "chart",
            title: "Broken Chart",
            hours: 24,
            series: [{ entity: "sensor.bad_one", name: "Bad" }],
          },
        ],
      });
      w.document.body.appendChild(card);
      card.hass = {
        user: { id: "u1" },
        states: {},
        callWS: () => Promise.reject(new Error("ws failed")),
        connection,
      };
      await waitRender();

      const sr = card.shadowRoot;
      assert.ok(txt(sr).includes("Couldn't Load History"), "chart shows Couldn't Load History on error");
      assert.strictEqual(sr.querySelector("svg"), null, "no svg on error");
      card.remove();
    }

    // -------------------------------------------------------------------------
    // 2. dayHours pure function unit tests
    // -------------------------------------------------------------------------
    {
      const startMs = new w.Date(2026, 11, 11, 0, 0, 0).getTime();
      const nowMs = DEC13_NOON; // Dec 13 12:00 (3 days: Dec 11, Dec 12, Dec 13)

      // Interval spanning midnight is split correctly
      const splitRes = Ctor.dayHours(
        [
          { s: "Work", lu: localSec(2026, 12, 11, 22, 0) },
          { s: "Home", lu: localSec(2026, 12, 12, 3, 30) },
        ],
        ["Work"],
        startMs,
        nowMs
      );
      assert.deepEqual(splitRes, [2, 3.5, 0], "midnight-spanning interval splits across days");

      // Non-matching states count zero (exact string match)
      const nonMatchRes = Ctor.dayHours(
        [
          { s: "Home", lu: localSec(2026, 12, 11, 8, 0) },
          { s: "work", lu: localSec(2026, 12, 12, 9, 0) },
          { s: "Working", lu: localSec(2026, 12, 12, 17, 0) },
        ],
        ["Work"],
        startMs,
        nowMs
      );
      assert.deepEqual(nonMatchRes, [0, 0, 0], "non-matching states count zero");

      // First entry before start (using only lc) is clamped to startMs
      const clampRes = Ctor.dayHours(
        [
          { s: "Work", lc: localSec(2026, 12, 10, 20, 0) },
          { s: "Home", lu: localSec(2026, 12, 11, 5, 0) },
        ],
        ["Work"],
        startMs,
        nowMs
      );
      assert.deepEqual(clampRes, [5, 0, 0], "first entry before start is clamped to startMs");

      // Last state runs to nowMs
      const tailRes = Ctor.dayHours(
        [{ s: "Work", lu: localSec(2026, 12, 13, 8, 30) }],
        ["Work"],
        startMs,
        nowMs
      );
      assert.deepEqual(tailRes, [0, 0, 3.5], "last matching state runs to nowMs");
    }

    // -------------------------------------------------------------------------
    // 3. daybars section tests
    // -------------------------------------------------------------------------
    {
      const { connection } = makeConn();
      const wsCalls = [];
      const card = w.document.createElement("home-card");
      card.setConfig({
        sections: [
          {
            type: "daybars",
            title: "Work Hours",
            entity: "person.alex",
            states: ["Work"],
            days: 14,
            color: "purple",
          },
        ],
      });
      w.document.body.appendChild(card);

      const historyData = {
        "person.alex": [
          { s: "Work", lu: localSec(2026, 12, 7, 9, 0) },
          { s: "Home", lu: localSec(2026, 12, 7, 17, 0) }, // 8h on Mon Dec 7
          { s: "Work", lu: localSec(2026, 12, 10, 10, 0) },
          { s: "Home", lu: localSec(2026, 12, 10, 16, 0) }, // 6h on Thu Dec 10
          { s: "Work", lu: localSec(2026, 12, 13, 8, 0) }, // 4h on Sun Dec 13 (today, runs to noon)
        ],
      };

      const hass = {
        user: { id: "u1" },
        states: {},
        callWS(msg) {
          wsCalls.push(msg);
          return Promise.resolve(historyData);
        },
        connection,
      };
      card.hass = hass;
      await waitRender();

      // One callWS for the entity with local midnight 13 days ago -> now
      assert.strictEqual(wsCalls.length, 1, "daybars calls callWS once");
      const req = wsCalls[0];
      assert.strictEqual(req.type, "history/history_during_period");
      assert.deepEqual(req.entity_ids, ["person.alex"]);
      assert.strictEqual(req.minimal_response, true);
      assert.strictEqual(req.no_attributes, true);
      assert.strictEqual(req.significant_changes_only, false);
      const expectedStart = new w.Date(2026, 11, 13 - 13, 0, 0, 0, 0).getTime();
      assert.strictEqual(new Date(req.start_time).getTime(), expectedStart, "daybars start_time is local midnight days-1 ago");
      assert.strictEqual(new Date(req.end_time).getTime(), DEC13_NOON, "daybars end_time is now");

      // Second hass set does not re-fetch
      card.hass = { ...hass };
      await waitRender();
      assert.strictEqual(wsCalls.length, 1, "daybars does not re-fetch on second hass set");

      const sr = card.shadowRoot;
      const bars = [...sr.querySelectorAll("rect.daybar-bar")];
      assert.strictEqual(bars.length, 14, "daybars renders 14 bars");

      // Zero day (day 0 = Nov 30) is a 2px stub in grid color
      assert.strictEqual(bars[0].getAttribute("height"), "2", "zero day bar is 2px stub");
      assert.strictEqual(bars[0].getAttribute("fill"), "var(--line)", "zero day bar uses grid color");

      // Earlier non-zero day (day 7 = Dec 7) uses purple at 55% opacity
      assert.strictEqual(bars[7].getAttribute("fill"), "var(--purple)", "earlier bar uses configured purple");
      assert.strictEqual(bars[7].getAttribute("fill-opacity"), "0.55", "earlier bar is at 55% opacity");

      // Today's bar (day 13 = Dec 13) uses full purple (no 0.55 opacity)
      assert.strictEqual(bars[13].getAttribute("fill"), "var(--purple)", "today bar uses configured purple");
      assert.strictEqual(bars[13].getAttribute("fill-opacity"), null, "today bar is full color");

      // No y axis labels
      assert.strictEqual(sr.querySelectorAll(".chart-ylbl").length, 0, "daybars has no y axis labels");

      // Value labels above non-zero bars (at default width 600, 14 bars are >= 26px wide)
      const valLabels = [...sr.querySelectorAll(".daybar-val")].map(txt);
      assert.deepEqual(valLabels, ["8", "6", "4"], "value labels drop trailing .0 above non-zero bars");

      // Weekday initials + Monday/first-bar date labels
      assert.strictEqual(sr.querySelectorAll(".chart-xlbl").length, 14, "weekday initial under every bar");
      const dateLabels = [...sr.querySelectorAll(".daybar-date")].map(txt);
      assert.deepEqual(dateLabels, ["Nov 30", "Dec 7"], "date labels under first bar and Mondays");

      // Summary line under chart
      assert.strictEqual(
        txt(sr.querySelector(".daybar-sub")),
        "Avg 6 h On Days There · 3 Of 14 Days",
        "daybars summary line matches"
      );

      card.remove();
    }

    // daybars all-zero data shows "None In The Last <days> Days"
    {
      const { connection } = makeConn();
      const card = w.document.createElement("home-card");
      card.setConfig({
        sections: [
          {
            type: "daybars",
            title: "Empty Work",
            entity: "person.alex",
            states: ["Work"],
            days: 14,
          },
        ],
      });
      w.document.body.appendChild(card);
      card.hass = {
        user: { id: "u1" },
        states: {},
        callWS: () => Promise.resolve({ "person.alex": [{ s: "Home", lc: localSec(2026, 12, 1, 0, 0) }] }),
        connection,
      };
      await waitRender();

      const sr = card.shadowRoot;
      assert.ok(
        txt(sr).includes("None In The Last 14 Days"),
        "all-zero daybars shows None In The Last 14 Days"
      );
      assert.strictEqual(sr.querySelector("svg"), null, "no svg when all days are zero");
      card.remove();
    }

    // daybars with callWS missing shows "Couldn't Load History"
    {
      const { connection } = makeConn();
      const card = w.document.createElement("home-card");
      card.setConfig({
        sections: [
          {
            type: "daybars",
            title: "No WS",
            entity: "person.alex",
            states: ["Work"],
            days: 7,
          },
        ],
      });
      w.document.body.appendChild(card);
      card.hass = {
        user: { id: "u1" },
        states: {},
        connection,
      };
      await waitRender();

      const sr = card.shadowRoot;
      assert.ok(
        txt(sr).includes("Couldn't Load History"),
        "daybars shows Couldn't Load History when callWS is missing"
      );
      assert.strictEqual(sr.querySelector("svg"), null, "no svg when callWS is missing");
      card.remove();
    }

    console.log("test30 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
