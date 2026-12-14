// Room Sensors card: config validation, live tiles (temp, humidity, battery, offline),
// alert chip (state sync + hass-more-info, no callService), back button & tile navigation,
// 24h/7d history fetch via history/history_during_period, SVG multi-line charts,
// legend toggle, HTML escaping, colors hex validation, and state-change signature updates.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, {
  url: "http://localhost/",
  runScripts: "outside-only",
});
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/room-sensors-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const waitRender = () => new Promise((resolve) => setTimeout(resolve, 30));

// Fixed timestamp: Sunday Dec 13, 2026 12:00 PM local
const NOW = new w.Date(2026, 11, 13, 12, 0, 0).getTime();
let fakeNow = NOW;
w.Date.now = () => fakeNow;

(async () => {
  try {
    // Registration, getCardSize, and setConfig validation
    const Ctor = w.customElements.get("room-sensors-card");
    assert.ok(Ctor, "room-sensors-card custom element registered");
    assert.ok(
      Array.isArray(w.customCards) && w.customCards.some((c) => c.type === "room-sensors-card"),
      "window.customCards includes room-sensors-card"
    );

    const card = w.document.createElement("room-sensors-card");
    assert.strictEqual(card.getCardSize(), 12, "getCardSize returns 12");

    assert.throws(() => card.setConfig({}), /sensors/i, "setConfig throws when sensors missing");
    assert.throws(() => card.setConfig({ sensors: [] }), /sensors/i, "setConfig throws when sensors empty");

    // Track navigation and more-info events
    const pushedPaths = [];
    const origPushState = w.history.pushState.bind(w.history);
    w.history.pushState = (state, title, url) => {
      pushedPaths.push(url);
      return origPushState(state, title, url);
    };
    let locEvents = 0;
    w.addEventListener("location-changed", () => { locEvents++; });

    const moreInfoIds = [];
    w.document.body.addEventListener("hass-more-info", (e) => {
      moreInfoIds.push(e.detail && e.detail.entityId);
    });

    const serviceCalls = [];
    const wsCalls = [];
    let releaseFirstHist;
    const firstHistGate = new Promise((resolve) => { releaseFirstHist = resolve; });

    const makeSeries = (baseVal, step, count, spanHrs) => {
      const pts = [];
      const startMs = fakeNow - spanHrs * 3600000;
      for (let i = 0; i < count; i++) {
        const tsSec = Math.floor((startMs + (i / Math.max(1, count - 1)) * spanHrs * 3600000) / 1000);
        pts.push({ lu: tsSec, s: String((baseVal + Math.sin(i / 4) * step).toFixed(1)) });
      }
      return pts;
    };

    const states = {
      "automation.reptile_danger_alerts": { state: "on", attributes: {} },
      "sensor.snakey_temperature": { state: "81.44", attributes: { unit_of_measurement: "°F" } },
      "sensor.snakey_humidity": { state: "64.6", attributes: { unit_of_measurement: "%" } },
      "sensor.snakey_battery": { state: "100", attributes: { battery_low: false } },
      "sensor.room_temperature": { state: "67.6", attributes: { unit_of_measurement: "°F" } },
      "sensor.room_humidity": { state: "39.2", attributes: { unit_of_measurement: "%" } },
      "sensor.room_battery": { state: "12", attributes: { battery_low: false } },
      "sensor.bold_temperature": { state: "75.0", attributes: { unit_of_measurement: "°F" } },
      "sensor.bold_humidity": { state: "50", attributes: { unit_of_measurement: "%" } },
      "sensor.bold_battery": { state: "80", attributes: { battery_low: true } },
      "sensor.warn_temperature": { state: "unavailable", attributes: { unit_of_measurement: "°F" } },
      "sensor.warn_humidity": { state: "44", attributes: { unit_of_measurement: "%" } },
      "sensor.warn_battery": { state: "24", attributes: {} },
      "sensor.nodata_temperature": { state: "72.0", attributes: { unit_of_measurement: "°F" } },
      "sensor.nodata_humidity": { state: "48", attributes: { unit_of_measurement: "%" } },
      "sensor.nodata_battery": { state: "unavailable", attributes: {} },
    };

    const config = {
      type: "custom:room-sensors-card",
      title: "Reptile Room Sensors",
      back: { label: "Animals", path: "/reptile-room/animals" },
      alert: {
        entity: "automation.reptile_danger_alerts",
        label: "Danger Alerts",
        note: "Alerts Below 60°F Or Above 85°F",
      },
      colors: {
        accent: "#d98b2b",
        sand: "red; background:url(javascript:alert(1))", // invalid, must be ignored
      },
      sensors: [
        {
          name: "Snakey",
          temp: "sensor.snakey_temperature",
          humidity: "sensor.snakey_humidity",
          battery: "sensor.snakey_battery",
          path: "/reptile-room/animals?animal=snakey",
        },
        {
          name: "Room",
          temp: "sensor.room_temperature",
          humidity: "sensor.room_humidity",
          battery: "sensor.room_battery",
          room: true,
        },
        {
          name: "<b>Bold</b> Enclosure",
          temp: "sensor.bold_temperature",
          humidity: "sensor.bold_humidity",
          battery: "sensor.bold_battery",
        },
        {
          name: "Warn Box",
          temp: "sensor.warn_temperature",
          humidity: "sensor.warn_humidity",
          battery: "sensor.warn_battery",
        },
        {
          name: "No Data Box",
          temp: "sensor.nodata_temperature",
          humidity: "sensor.nodata_humidity",
          battery: "sensor.nodata_battery",
        },
      ],
    };

    const makeHass = (curStates) => ({
      states: curStates,
      callService(domain, service, data) {
        serviceCalls.push({ domain, service, data });
        return Promise.resolve();
      },
      connection: {
        sendMessagePromise(msg) {
          wsCalls.push(msg);
          const spanHrs = Math.round((fakeNow - Date.parse(msg.start_time)) / 3600000);
          const payload = {
            "sensor.snakey_temperature": makeSeries(81, 2, 420, spanHrs),
            "sensor.snakey_humidity": makeSeries(64, 5, 420, spanHrs),
            "sensor.room_temperature": makeSeries(68, 1.5, 40, spanHrs),
            "sensor.room_humidity": makeSeries(39, 3, 40, spanHrs),
            "sensor.bold_temperature": makeSeries(75, 1, 20, spanHrs),
            "sensor.bold_humidity": makeSeries(50, 2, 20, spanHrs),
            // sensor.warn_temperature and sensor.nodata_temperature intentionally empty
          };
          if (wsCalls.length === 1) {
            return firstHistGate.then(() => payload);
          }
          return Promise.resolve(payload);
        },
      },
    });

    card.setConfig(config);
    w.document.body.appendChild(card);
    card.hass = makeHass(states);

    const sr = card.shadowRoot;
    assert.ok(sr, "shadowRoot created");

    // Color override validation: valid hex applied, invalid injection rejected
    const styleText = sr.getElementById("card-style").textContent;
    assert.ok(styleText.includes("--t-accent: #d98b2b;"), "valid hex color override applied");
    assert.ok(!styleText.includes("javascript:"), "invalid color override rejected");

    // Loading state while first history request is in flight
    assert.ok(txt(sr.querySelector('[data-chart-panel="temp"]')).includes("Loading…"), "shows Loading… while history loads");

    // Header checks
    assert.strictEqual(txt(sr.querySelector(".title")), "Reptile Room Sensors", "header title rendered");
    assert.strictEqual(txt(sr.querySelector(".big")), "67.6°F · 39%", "header big line shows room:true sensor reading");
    assert.strictEqual(txt(sr.querySelector(".head .muted")), "Alerts Below 60°F Or Above 85°F", "header shows alert.note");

    // Alert chip shows On and fires hass-more-info (NOT callService)
    const alertChip = sr.querySelector(".alertchip");
    assert.ok(alertChip, "alert chip rendered");
    assert.strictEqual(txt(alertChip), "Danger Alerts On", "alert chip shows On when entity is on");
    assert.ok(alertChip.querySelector(".dot.on"), "alert chip has green (.on) dot");
    alertChip.click();
    assert.deepStrictEqual(moreInfoIds, ["automation.reptile_danger_alerts"], "tapping alert chip fires hass-more-info");
    assert.strictEqual(serviceCalls.length, 0, "tapping alert chip does not callService / toggle");

    // Back button navigates with history.pushState + location-changed
    const backBtn = sr.querySelector(".backbtn");
    assert.ok(backBtn, "back button rendered");
    assert.strictEqual(txt(backBtn), "‹ Animals", "back button label");
    backBtn.click();
    assert.strictEqual(pushedPaths[0], "/reptile-room/animals", "back button calls history.pushState with path");
    assert.strictEqual(locEvents, 1, "back button dispatches location-changed");

    // Tiles checks: name, temp, humidity, battery text & classes, offline, escaping
    const tiles = [...sr.querySelectorAll(".tile")];
    assert.strictEqual(tiles.length, 5, "one tile per sensor");

    // Tile 0: Snakey (path navigation, normal battery)
    assert.strictEqual(txt(tiles[0].querySelector(".tname")), "Snakey", "tile 0 name");
    assert.strictEqual(txt(tiles[0].querySelector(".ttemp")), "81.4°F", "tile 0 temp 1 decimal");
    assert.strictEqual(txt(tiles[0].querySelector(".trh")), "65%", "tile 0 humidity rounded");
    assert.strictEqual(txt(tiles[0].querySelector(".tbatt")), "Battery 100%", "tile 0 battery text");
    assert.ok(!tiles[0].querySelector(".tbatt").classList.contains("batt-low"), "100% battery not low");
    assert.ok(!tiles[0].querySelector(".tbatt").classList.contains("batt-warn"), "100% battery not warn");
    tiles[0].click();
    assert.strictEqual(pushedPaths[1], "/reptile-room/animals?animal=snakey", "tile with path navigates");
    assert.strictEqual(locEvents, 2, "tile navigation dispatches location-changed");

    // Tile 1: Room (no path -> more-info for temp, battery < 15 -> batt-low)
    assert.strictEqual(txt(tiles[1].querySelector(".tbatt")), "Battery 12%", "tile 1 battery text");
    assert.ok(tiles[1].querySelector(".tbatt").classList.contains("batt-low"), "battery under 15% has batt-low class");
    tiles[1].click();
    assert.strictEqual(moreInfoIds[1], "sensor.room_temperature", "tile without path fires hass-more-info for temp");

    // Tile 2: <b>Bold</b> Enclosure (HTML escaped, battery_low attr true -> batt-low)
    assert.strictEqual(txt(tiles[2].querySelector(".tname")), "<b>Bold</b> Enclosure", "name with <b> kept as text");
    assert.strictEqual(tiles[2].querySelector(".tname b"), null, "<b> in sensor name is escaped, not an element");
    assert.ok(tiles[2].querySelector(".tbatt").classList.contains("batt-low"), "battery_low attribute triggers batt-low");

    // Tile 3: Offline temp + amber battery (< 30%)
    assert.strictEqual(txt(tiles[3].querySelector(".offline")), "Offline", "unavailable temp shows Offline");
    assert.strictEqual(txt(tiles[3].querySelector(".tbatt")), "Battery 24%", "tile 3 battery text");
    assert.ok(tiles[3].querySelector(".tbatt").classList.contains("batt-warn"), "battery under 30% has batt-warn class");

    // Tile 4: Non-numeric battery shows Battery No Data
    assert.strictEqual(txt(tiles[4].querySelector(".tbatt")), "Battery No Data", "non-numeric battery shows Battery No Data");
    assert.ok(tiles[4].querySelector(".tbatt").classList.contains("batt-none"), "non-numeric battery has batt-none class");

    // Finish first history request
    releaseFirstHist();
    await waitRender();

    assert.strictEqual(wsCalls.length, 1, "one history WS call on initial load");
    assert.strictEqual(wsCalls[0].type, "history/history_during_period", "uses history/history_during_period");
    const firstStartDiffHrs = Math.round((fakeNow - Date.parse(wsCalls[0].start_time)) / 3600000);
    assert.strictEqual(firstStartDiffHrs, 24, "default 24h range requests 24h start_time");

    // Each chart has one path per sensor with data (3 sensors have data: Snakey, Room, Bold)
    const tempPanel = sr.querySelector('[data-chart-panel="temp"]');
    const humPanel = sr.querySelector('[data-chart-panel="humidity"]');
    const tempPaths = [...tempPanel.querySelectorAll("svg path")];
    const humPaths = [...humPanel.querySelectorAll("svg path")];
    assert.strictEqual(tempPaths.length, 3, "temperature chart has one path per sensor with data");
    assert.strictEqual(humPaths.length, 3, "humidity chart has one path per sensor with data");

    // Downsampling check: 420 points series downsampled to <= 300 segments
    const snakeyD = tempPaths[0].getAttribute("d") || "";
    const pointCount = (snakeyD.match(/[ML]/g) || []).length;
    assert.ok(pointCount <= 300 && pointCount >= 100, `series downsampled to <=300 points (got ${pointCount})`);

    // Legend escaping check
    assert.strictEqual(tempPanel.querySelector(".legend b"), null, "<b> in legend sensor name is escaped");

    // Tapping a legend entry hides/removes that line from that chart
    const tempLegendBtns = [...tempPanel.querySelectorAll(".leg-item")];
    assert.strictEqual(tempLegendBtns.length, 5, "legend has one entry per sensor");
    tempLegendBtns[0].click(); // hide Snakey in Temperature chart
    const tempPanelAfterHide = sr.querySelector('[data-chart-panel="temp"]');
    assert.strictEqual(tempPanelAfterHide.querySelectorAll("svg path").length, 2, "tapping legend removes that line");
    assert.ok(tempPanelAfterHide.querySelectorAll(".leg-item")[0].classList.contains("off"), "hidden legend item marked .off");
    // Humidity chart still has all 3 lines
    assert.strictEqual(sr.querySelector('[data-chart-panel="humidity"]').querySelectorAll("svg path").length, 3, "other chart unaffected");

    // Tapping again restores that line
    tempPanelAfterHide.querySelectorAll(".leg-item")[0].click();
    assert.strictEqual(sr.querySelector('[data-chart-panel="temp"]').querySelectorAll("svg path").length, 3, "tapping legend again restores line");

    // Switching to 7d triggers a new history request with a 7-day start
    const btn7d = sr.querySelector('[data-hrs="168"]');
    assert.ok(btn7d, "7d segmented button present");
    btn7d.click();
    await waitRender();
    assert.strictEqual(wsCalls.length, 2, "switching to 7d triggers a new history request");
    const sevenDayDiffHrs = Math.round((fakeNow - Date.parse(wsCalls[1].start_time)) / 3600000);
    assert.strictEqual(sevenDayDiffHrs, 168, "7d request start_time is 7 days (168h) ago");
    assert.ok(sr.querySelector('[data-hrs="168"]').classList.contains("on"), "7d button marked active (.on)");

    // State update re-renders header & tiles WITHOUT refetching history
    const updatedStates = {
      ...states,
      "automation.reptile_danger_alerts": { state: "off", attributes: {} },
      "sensor.room_temperature": { state: "70.1", attributes: { unit_of_measurement: "°F" } },
    };
    card.hass = makeHass(updatedStates);
    assert.strictEqual(wsCalls.length, 2, "state change does not refetch history");
    assert.strictEqual(txt(sr.querySelector(".alertchip")), "Danger Alerts Off", "alert chip updates to Off");
    assert.ok(sr.querySelector(".alertchip .dot.off"), "alert chip has red (.off) dot");
    assert.strictEqual(txt(sr.querySelector(".big")), "70.1°F · 39%", "header big line updates on state change");

    // Error state: failed history shows "Couldn't Load History"
    const cardErr = w.document.createElement("room-sensors-card");
    cardErr.setConfig({
      sensors: [{ name: "Room", temp: "sensor.t", humidity: "sensor.h" }],
    });
    w.document.body.appendChild(cardErr);
    cardErr.hass = {
      states: {
        "sensor.t": { state: "70", attributes: { unit_of_measurement: "°F" } },
        "sensor.h": { state: "45", attributes: { unit_of_measurement: "%" } },
      },
      callWS() {
        return Promise.reject(new Error("ws down"));
      },
    };
    await waitRender();
    assert.strictEqual(
      txt(cardErr.shadowRoot.querySelector('[data-chart-panel="temp"] .chart-state')),
      "Couldn't Load History",
      "history error shows Couldn't Load History"
    );

    // Clean up timers on disconnect
    card.remove();
    cardErr.remove();

    console.log("test26 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
