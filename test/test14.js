// Tests for custom:enclosure-chart-card (ARC.histChartHtml / ARC.loadHist + EnclosureChartCard).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/enclosure-chart-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 35) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;

const now = Date.now();
const makePts = (hrs, base, amp) =>
  Array.from({ length: 24 }, (_, i) => ({
    s: String((base + Math.sin(i) * amp).toFixed(1)),
    lu: (now - hrs * 3600000 + ((i + 1) / 24) * hrs * 3600000) / 1000,
  }));

const animals = [
  {
    uid: "u1",
    summary: "Mossy Gecko",
    description: J({
      id: "mossy",
      haTemp: "sensor.mossy_temp",
      haRh: "sensor.mossy_rh",
      tgt: {
        tDay: [78, 84],
        tNight: [70, 76],
        rhDay: [50, 70],
        rhNight: [55, 75],
        dayStart: 7,
        dayEnd: 19,
      },
    }),
  },
];

function makeMockHass({ states = {}, histFn } = {}) {
  const histCalls = [];
  const subs = [];
  let unsubCount = 0;

  const connection = {
    subscribeMessage: (cb, msg) => {
      subs.push(msg);
      if (msg.type === "todo/item/subscribe" && msg.entity_id === "todo.reptiles") {
        setTimeout(() => cb({ items: animals }), 0);
      }
      return Promise.resolve(() => { unsubCount++; });
    },
    sendMessagePromise: async (msg) => {
      if (msg.type === "history/history_during_period") {
        histCalls.push(msg);
        if (histFn) return histFn(msg);
        const startMs = Date.parse(msg.start_time);
        const hrs = Math.max(1, Math.round((Date.now() - startMs) / 3600000));
        const out = {};
        for (const id of msg.entity_ids) {
          out[id] = id.includes("rh") ? makePts(hrs, 58, 5) : makePts(hrs, 80, 3);
        }
        return out;
      }
      return {};
    },
  };

  const makeObj = (nextStates = states) => ({ states: nextStates, connection });
  return { hass: makeObj(), makeObj, histCalls, subs, getUnsubCount: () => unsubCount };
}

function mount(config, mockOpts) {
  const mock = makeMockHass(mockOpts);
  const card = w.document.createElement("enclosure-chart-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  card.hass = mock.hass;
  return { card, mock };
}

async function run() {
  const mounted = [];
  try {

  // 1. Animal config (case-insensitive lookup), shaded target bands, both charts, °F + °C, in/out colors, no default title
  {
    // Choose a temperature guaranteed inside or outside depending on Phoenix hour:
    // Use an animal target or pick values and verify against current Phoenix hour.
    const hr = new Date(Date.now() - 7 * 3600000).getUTCHours();
    const isDay = hr >= 7 && hr < 19;
    const inTemp = isDay ? "81.0" : "73.0";
    const inTempC = (((parseFloat(inTemp) - 32) * 5) / 9).toFixed(1);
    const outRh = "35"; // below both day [50,70] and night [55,75]

    const { card, mock } = mount(
      { animal: "mossy gecko" },
      {
        states: {
          "sensor.mossy_temp": { state: inTemp, attributes: { unit_of_measurement: "°F" } },
          "sensor.mossy_rh": { state: outRh, attributes: { unit_of_measurement: "%" } },
        },
      }
    );
    mounted.push(card);
    await tick(60);

    const r = card.shadowRoot;
    assert.strictEqual(mock.subs.length, 1, "animal config must subscribe to todo.reptiles");
    assert.strictEqual(mock.subs[0].entity_id, "todo.reptiles");
    assert.strictEqual(r.querySelector(".title"), null, "No title by default");

    const nowTemp = r.querySelector(".now-temp");
    const nowRh = r.querySelector(".now-rh");
    assert.strictEqual(txt(nowTemp), `${inTemp}°F (${inTempC}°C)`, "Current temp shows °F and °C");
    assert.strictEqual(txt(nowRh), "35%", "Current humidity shows %");
    assert.ok(nowTemp.classList.contains("in"), "In-target temp gets .in class");
    assert.ok(nowRh.classList.contains("out"), "Out-of-target humidity gets .out class");

    const svgs = r.querySelectorAll("svg.hist");
    assert.strictEqual(svgs.length, 2, "Both Temperature and Humidity charts render");
    assert.ok(svgs[0].querySelectorAll("rect").length > 0, "Temperature chart has target band rects");
    assert.ok(svgs[1].querySelectorAll("rect").length > 0, "Humidity chart has target band rects");
    assert.ok(svgs[0].querySelector("polyline").getAttribute("points").split(" ").length >= 2, "Temp polyline has points");
    assert.ok(svgs[1].querySelector("polyline").getAttribute("points").split(" ").length >= 2, "Humidity polyline has points");

    const cardTxt = txt(r.querySelector("ha-card"));
    assert.ok(cardTxt.includes("Temperature"), "Temperature heading present");
    assert.ok(cardTxt.includes("Humidity"), "Humidity heading present");
    assert.ok(cardTxt.includes("°C)"), "Chart summary includes °C");
    assert.ok(cardTxt.includes("green target band"), "Target band summary present");

    // 44px target styling for 24h / 7d buttons
    const css = r.querySelector("style").textContent;
    assert.ok(/min-height:\s*44px/.test(css), "Toggle buttons must have 44px min-height");
    assert.ok(/min-width:\s*44px/.test(css), "Toggle buttons must have 44px min-width");

    // 24h default request -> toggle to 7d changes request start_time
    assert.strictEqual(mock.histCalls.length, 1, "Initial 24h history fetch called once");
    assert.deepStrictEqual([...mock.histCalls[0].entity_ids], ["sensor.mossy_temp", "sensor.mossy_rh"]);
    const hrs0 = (Date.now() - Date.parse(mock.histCalls[0].start_time)) / 3600000;
    assert.ok(hrs0 > 23 && hrs0 < 25, `Initial request should span ~24h, got ${hrs0.toFixed(2)}h`);
    assert.strictEqual(txt(r.querySelector(".segb.on")), "24h");

    r.querySelector("[data-hrs='168']").click();
    await tick(60);
    assert.strictEqual(txt(r.querySelector(".segb.on")), "7d");
    assert.strictEqual(mock.histCalls.length, 2, "Toggling to 7d triggers a new history request");
    const hrs1 = (Date.now() - Date.parse(mock.histCalls[1].start_time)) / 3600000;
    assert.ok(hrs1 > 167 && hrs1 < 169, `7d request should span ~168h, got ${hrs1.toFixed(2)}h`);

    // Live hass state update refreshes current reading & color
    card.hass = mock.makeObj({
      "sensor.mossy_temp": { state: "95.0", attributes: { unit_of_measurement: "°F" } },
      "sensor.mossy_rh": { state: "62", attributes: { unit_of_measurement: "%" } },
    });
    assert.strictEqual(txt(r.querySelector(".now-temp")), "95.0°F (35.0°C)");
    assert.ok(r.querySelector(".now-temp").classList.contains("out"), "Hot temp flips to .out");
    assert.ok(r.querySelector(".now-rh").classList.contains("in"), "Normal humidity flips to .in");
  }

  // 2. Direct temp/humidity config without tgt: no band rects, no todo.reptiles sub, °C sensor conversion, optional title
  {
    const { card, mock } = mount(
      {
        temp: "sensor.room_temp",
        humidity: "sensor.room_rh",
        name: "Reptile Room",
        title: "Room Ambient",
      },
      {
        states: {
          "sensor.room_temp": { state: "25.0", attributes: { unit_of_measurement: "°C" } },
          "sensor.room_rh": { state: "48", attributes: { unit_of_measurement: "%" } },
        },
        histFn: (msg) => {
          const out = {};
          for (const id of msg.entity_ids) {
            out[id] = id === "sensor.room_temp" ? makePts(24, 24.5, 1.0) : makePts(24, 48, 4);
          }
          return out;
        },
      }
    );
    mounted.push(card);
    await tick(60);

    const r = card.shadowRoot;
    assert.strictEqual(mock.subs.length, 0, "Direct sensor config must not subscribe to todo.reptiles");
    assert.strictEqual(txt(r.querySelector(".title")), "Room Ambient", "Optional title renders");
    assert.strictEqual(txt(r.querySelector(".now-temp")), "77.0°F (25.0°C)", "°C sensor converts cleanly to °F (°C)");
    assert.strictEqual(txt(r.querySelector(".now-rh")), "48%");
    assert.ok(!r.querySelector(".now-temp").classList.contains("in") && !r.querySelector(".now-temp").classList.contains("out"), "No target -> no in/out class");

    const svgs = r.querySelectorAll("svg.hist");
    assert.strictEqual(svgs.length, 2, "Both charts render without tgt");
    assert.strictEqual(r.querySelectorAll("svg.hist rect").length, 0, "No tgt -> zero band rects");
    assert.ok(svgs[0].querySelector("polyline").getAttribute("points").split(" ").length >= 2);
    assert.ok(!txt(r.querySelector("ha-card")).includes("green target band"), "No tgt -> no band percentage text");
  }

  // 3. Missing animal shows a short "Not found" note + esc() of animal name
  {
    const xssAnimal = `<img src=x onerror="alert(1)"> & "Ghost"`;
    const { card, mock } = mount({ animal: xssAnimal });
    mounted.push(card);
    await tick(60);

    const r = card.shadowRoot;
    assert.strictEqual(r.querySelector("img"), null, "Animal name must be escaped");
    assert.strictEqual(r.querySelectorAll("svg.hist").length, 0, "Missing animal renders no charts");
    assert.strictEqual(mock.histCalls.length, 0, "Missing animal does not request history");
    const bodyTxt = txt(r.querySelector("ha-card"));
    assert.ok(/not found/i.test(bodyTxt), `Missing animal shows 'Not found' note, got: ${bodyTxt}`);
    assert.ok(bodyTxt.includes(xssAnimal), "Escaped animal name appears as plain text");
  }

  // 4. esc() of title and name on direct sensor config
  {
    const badTitle = `<b>Tank</b> & <img src=x onerror=1>`;
    const badName = `"Room" <script>alert(1)</script>`;
    const { card } = mount(
      {
        temp: "sensor.t2",
        humidity: "sensor.h2",
        name: badName,
        title: badTitle,
      },
      {
        states: {
          "sensor.t2": { state: "81.0", attributes: { unit_of_measurement: "°F" } },
          "sensor.h2": { state: "56", attributes: { unit_of_measurement: "%" } },
        },
      }
    );
    mounted.push(card);
    await tick(60);

    const r = card.shadowRoot;
    assert.strictEqual(r.querySelector("img"), null, "Title HTML must be escaped");
    assert.strictEqual(r.querySelector("script"), null, "Name HTML must be escaped");
    assert.strictEqual(r.querySelector(".title b"), null, "No raw HTML tags in title");
    assert.strictEqual(txt(r.querySelector(".title")), badTitle);
    assert.strictEqual(txt(r.querySelector(".now-temp")), "81.0°F (27.2°C)");
    assert.strictEqual(txt(r.querySelector(".now-rh")), "56%");
  }

  } finally {
    // Cleanup: removing cards stops timers & unsubscribes
    mounted.forEach((c) => c.remove());
  }
  console.log("test14 passed (enclosure-chart-card)");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
