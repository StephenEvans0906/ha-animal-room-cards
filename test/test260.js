// Home polish: Ongoing line for long all-day events (Calendar), empty visits hidden (Visitors),
// daily forecast never shows a moon (Home), dark page behind the Budget card.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { url: "http://localhost/", runScripts: "outside-only" });
const w = dom.window;
const NOW = new w.Date(2026, 11, 22, 12, 0, 0).getTime();
w.Date.now = () => NOW;
const src = (f) => fs.readFileSync(path.join(__dirname, "../cards", f), "utf8");
w.eval(src("private-photos.js"));
w.eval(src("agenda-card.js"));
w.eval(src("camera-visits-card.js"));
w.eval(src("home-card.js"));
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const day = (a, b, summary, extra) => ({ summary, start: { date: a }, end: { date: b }, ...extra });

(async () => {
  try {
    const agenda = w.document.createElement("agenda-card");
    agenda.setConfig({ calendars: [{ entity: "calendar.a", name: "House" }], days: 14 });
    w.document.body.appendChild(agenda);
    agenda.hass = { callApi: async () => [
      day("2026-12-18", "2027-01-02", "Ann - Winter Break"),
      day("2026-12-21", "2027-01-02", "Ben - Winter Break"),
      day("2026-12-25", "2026-12-26", "Pay Day"),
      day("2026-12-28", "2026-12-31", "Short Trip"),
      day("2027-01-02", "2027-01-12", "Circus <b>"),
    ] };
    await tick();
    const ar = agenda.shadowRoot;
    const on = [...ar.querySelectorAll(".ongoing .ev")].map(txt);
    assert.strictEqual(on.length, 2, "two ongoing lines: " + on.join(" | "));
    assert.ok(on[0].includes("Winter Break · Ann, Ben") && on[0].includes("Thru Jan 1"), on[0]);
    assert.ok(on[1].includes("From Jan 2") && on[1].includes("Thru Jan 11") && on[1].includes("Circus <b>"), on[1]);
    const days = [...ar.querySelectorAll(".day")].map(txt);
    assert.ok(!days.join(" ").includes("Winter Break"), "not repeated on the days");
    assert.ok(days[0].includes("Nothing Scheduled"), "Today stays");
    assert.strictEqual(days.filter((d) => d.includes("Short Trip")).length, 3, "3-day events still show each day");
    assert.strictEqual(txt(ar.querySelector(".chip .num")), "5", "chip still counts every event");
    ar.querySelector(".chip").click();
    await tick();
    assert.strictEqual(ar.querySelector(".ongoing"), null, "hiding the calendar hides its ongoing lines");
    agenda.remove();

    const v = (t, m, desc) => ({ description: JSON.stringify({ t: NOW / 1000 - t, m, n: 1, cams: "Carport", desc, img: "" }) });
    const visits = w.document.createElement("camera-visits-card");
    visits.setConfig({ entity: "todo.v" });
    w.document.body.appendChild(visits);
    visits.hass = { states: { "todo.v": { state: "1", attributes: {} } }, callWS: async () => ({ items: [
      v(60, 0, "Empty carport with the pickup truck parked in the driveway."),
      v(120, 0, "Camera feed is black and corrupted with digital noise."),
      v(180, 0, "A man standing in the empty carport."),
      v(240, 0, "White delivery van parked in the driveway at night with lights on."),
      v(300, 12, "Empty yard with nobody visible."),
      v(360, 0, "A person beside a corrupted strip of the picture."),
    ] }) };
    await tick();
    const vr = visits.shadowRoot;
    assert.strictEqual(vr.querySelectorAll(".v-row").length, 4, "people, vehicles and long visits stay");
    assert.ok(txt(vr.querySelector(".stats")).startsWith("4 Today"), txt(vr.querySelector(".stats")));
    const btn = vr.querySelector("[data-show-empty]");
    assert.strictEqual(txt(btn), "Show 2 With Nobody In Them");
    btn.click();
    assert.strictEqual(vr.querySelectorAll(".v-row").length, 6, "nothing is lost, one tap shows them");
    assert.strictEqual(txt(vr.querySelector("[data-show-empty]")), "Hide 2 With Nobody In Them");
    visits.remove();

    const home = w.document.createElement("home-card");
    home.setConfig({ templates: {}, sections: [{ type: "weather", title: "Weather", entity: "weather.x" }] });
    home._forecasts = { "weather.x": [{ datetime: "2026-12-25T19:00:00+00:00", condition: "clear-night", temperature: 67, templow: 42 }] };
    const html = home._renderWeather({ type: "weather", entity: "weather.x" });
    assert.ok(html.includes("mdi:weather-sunny") && !html.includes("weather-night"), "daily forecast uses the day icon");

    assert.ok(/:host \{[^}]*background: #0e1113;/.test(src("budget-card.js")), "Budget has its own dark page");
    console.log("test260 ok");
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
