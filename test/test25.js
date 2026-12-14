// Agenda card: callApi per calendar, all-day before timed & sorted, DUE + course tag cleanup,
// 3-day all-day expansion, empty Today placeholder, calendar chip filtering, HTML escaping,
// partial/total calendar failures, expandable details, and past-event dimming.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, {
  url: "http://localhost/",
  runScripts: "outside-only",
});
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/agenda-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const waitRender = () => new Promise((resolve) => setTimeout(resolve, 30));

// Fixed local date: Sunday Dec 13, 2026 12:00 PM
const DEC13_NOON = new w.Date(2026, 11, 13, 12, 0, 0).getTime();
let fakeNow = DEC13_NOON;
w.Date.now = () => fakeNow;

const localISO = (y, m, d, hh, mm) => {
  const dt = new w.Date(y, m - 1, d, hh, mm, 0, 0);
  return dt.toISOString();
};

(async () => {
  try {
    // Registration, card size, and config validation
    const Ctor = w.customElements.get("agenda-card");
    assert.ok(Ctor, "agenda-card custom element registered");
    assert.ok(
      Array.isArray(w.customCards) && w.customCards.some((c) => c.type === "agenda-card"),
      "window.customCards includes agenda-card"
    );

    const card = w.document.createElement("agenda-card");
    assert.strictEqual(card.getCardSize(), 10, "getCardSize returns 10");

    assert.throws(() => card.setConfig({}), /calendars/i, "setConfig throws when calendars missing");
    assert.throws(() => card.setConfig({ calendars: [] }), /calendars/i, "setConfig throws when calendars empty");

    // 1. Primary multi-calendar scenario including one failing calendar
    const apiCalls = [];
    let releaseDeferred;
    const deferred = new Promise((resolve) => { releaseDeferred = resolve; });

    const calResponses = {
      "calendar.family": [
        // Timed events out of order on Tomorrow (Dec 14) + one all-day event
        {
          summary: "Dinner Out",
          start: { dateTime: localISO(2026, 12, 14, 17, 45) },
          end: { dateTime: localISO(2026, 12, 14, 18, 30) },
          location: "Downtown Grill",
          description: "<p>Table for <b>four</b>.</p>" + "x".repeat(320),
        },
        {
          summary: "Morning Vet",
          start: { dateTime: localISO(2026, 12, 14, 9, 0) },
          end: { dateTime: localISO(2026, 12, 14, 9, 45) },
        },
        {
          summary: "<b>Bold</b> Holiday",
          start: { date: "2026-12-14" },
          end: { date: "2026-12-15" },
        },
        // 3-day all-day event covering Dec 15, Dec 16, Dec 17 (end exclusive = Dec 18)
        {
          summary: "Winter Break",
          start: { date: "2026-12-15" },
          end: { date: "2026-12-18" },
        },
      ],
      "calendar.school": [
        {
          summary: "DUE: Ch. 15 Mini Quiz [PSY230 15856]",
          start: { date: "2026-12-14" },
          end: { date: "2026-12-15" },
        },
      ],
      "calendar.broken": "FAIL",
    };

    const config = {
      type: "custom:agenda-card",
      title: "Upcoming",
      days: 14,
      calendars: [
        { entity: "calendar.family", name: "Family", color: "#6aa9e8" },
        { entity: "calendar.school", name: "School", color: "#e9a94b" },
        { entity: "calendar.broken", name: "Broken", color: "#e86a62" },
      ],
    };

    const makeHass = (responder) => ({
      callApi(method, apiPath) {
        apiCalls.push({ method, apiPath });
        return responder(method, apiPath);
      },
    });

    card.setConfig(config);
    w.document.body.appendChild(card);

    card.hass = makeHass((method, apiPath) => {
      const m = /^calendars\/([^?]+)/.exec(apiPath);
      const ent = m ? m[1] : "";
      const val = calResponses[ent];
      if (val === "FAIL") return Promise.reject(new Error("boom"));
      if (ent === "calendar.school") return deferred.then(() => val);
      return Promise.resolve(val || []);
    });

    const sr = card.shadowRoot;
    assert.ok(sr, "shadowRoot created");
    // While first load is pending, shows Loading…
    assert.ok(txt(sr.querySelector(".state")).includes("Loading…"), "shows Loading… while first load runs");

    releaseDeferred();
    await waitRender();

    // 1. One callApi per calendar with start and end in the path
    assert.strictEqual(apiCalls.length, 3, "called callApi once per calendar");
    for (const cal of config.calendars) {
      const call = apiCalls.find((c) => c.apiPath.startsWith("calendars/" + cal.entity + "?"));
      assert.ok(call, `callApi called for ${cal.entity}`);
      assert.strictEqual(call.method, "GET", "uses GET method");
      assert.ok(call.apiPath.includes("start=") && call.apiPath.includes("&end="), "path includes start and end");
    }

    // Hero eyebrow and date
    assert.strictEqual(txt(sr.querySelector(".hero .eyebrow")), "Upcoming", "eyebrow shows configured title");
    assert.strictEqual(txt(sr.querySelector(".hero .big")), "Sunday, Dec 13", "hero big line shows today's date");

    // 5. Today is always shown with "Nothing Scheduled" when empty
    const dayCards = [...sr.querySelectorAll("section.card.day")];
    const findDay = (heading) =>
      dayCards.find((el) => {
        const h2 = el.querySelector("h2");
        return h2 && txt(h2).startsWith(heading);
      });

    const todayCard = findDay("Today");
    assert.ok(todayCard, "Today card rendered even when empty");
    assert.strictEqual(txt(todayCard.querySelector("h2 .more")), "Dec 13", "Today .more is Dec 13");
    assert.strictEqual(txt(todayCard.querySelector(".li.muted .what")), "Nothing Scheduled", "empty Today shows Nothing Scheduled");

    // 2, 3, 7. Tomorrow (Dec 14): all-day first (alphabetical), then timed sorted; DUE + course tag; escaping
    const tomorrowCard = findDay("Tomorrow");
    assert.ok(tomorrowCard, "Tomorrow card rendered");
    assert.strictEqual(txt(tomorrowCard.querySelector("h2 .more")), "Dec 14", "Tomorrow .more is Dec 14");

    const tmrRows = [...tomorrowCard.querySelectorAll(".ev")];
    assert.strictEqual(tmrRows.length, 4, "4 events on Tomorrow");

    const rowData = tmrRows.map((r) => ({
      when: txt(r.querySelector(".when")),
      what: txt(r.querySelector(".what")),
      tag: txt(r.querySelector(".tag")),
    }));

    // All-day events sorted alphabetically ("<b>Bold</b> Holiday" then "Ch. 15 Mini Quiz"),
    // then timed events by start time (9:00 AM then 5:45 PM)
    assert.deepStrictEqual(rowData, [
      { when: "All Day", what: "<b>Bold</b> Holiday", tag: "" },
      { when: "Due", what: "Ch. 15 Mini Quiz", tag: "PSY230" },
      { when: "9:00 AM", what: "Morning Vet", tag: "\u2013 9:45 AM" },
      { when: "5:45 PM", what: "Dinner Out", tag: "\u2013 6:30 PM" },
    ]);

    // 7. Verify <b> in summary is escaped and NOT rendered as an HTML element
    assert.strictEqual(
      tmrRows[0].querySelector(".what b"),
      null,
      "summary containing <b> is escaped, not rendered as a tag"
    );

    // Detail toggle on Dinner Out (location + HTML-stripped description capped to <=300 chars)
    tmrRows[3].click();
    const detail = sr.querySelector(".detail");
    assert.ok(detail, "tapping row with location/description opens detail block");
    assert.strictEqual(txt(detail.querySelector(".loc")), "Downtown Grill", "detail shows location");
    assert.strictEqual(detail.querySelector(".desc b"), null, "HTML tags stripped from description");
    const descText = txt(detail.querySelector(".desc"));
    assert.ok(descText.startsWith("Table for four."), "description preserves stripped text");
    assert.ok(descText.length <= 300, `description capped to <=300 chars (got ${descText.length})`);

    // Tapping again collapses it
    sr.querySelectorAll("section.card.day")[1].querySelectorAll(".ev")[3].click();
    assert.strictEqual(sr.querySelector(".detail"), null, "tapping again collapses detail block");

    // 4. 3-day all-day event ("Winter Break") appears on Tuesday Dec 15, Wednesday Dec 16, Thursday Dec 17
    const winterDays = dayCards.filter((c) => txt(c).includes("Winter Break"));
    assert.strictEqual(winterDays.length, 3, "3-day all-day event appears on exactly 3 days");
    assert.deepStrictEqual(
      winterDays.map((c) => txt(c.querySelector("h2")).replace(/\s+/g, "")),
      ["TuesdayDec15", "WednesdayDec16", "ThursdayDec17"]
    );

    // 8. One failed calendar (calendar.broken) did not break Family or School
    const chips = [...sr.querySelectorAll(".hero .chip")];
    assert.strictEqual(chips.length, 3, "one chip per configured calendar");
    assert.deepStrictEqual(
      chips.map((c) => txt(c)),
      ["Family4", "School1", "Broken0"]
    );

    // 6. Tapping a calendar chip hides its events and dims the chip
    chips[0].click(); // hide Family
    const chipsAfter = [...sr.querySelectorAll(".hero .chip")];
    assert.ok(chipsAfter[0].classList.contains("off"), "hidden chip is dimmed (.off)");
    const visibleText = txt(sr.querySelector(".days"));
    assert.ok(!visibleText.includes("Dinner Out"), "hidden calendar events removed");
    assert.ok(!visibleText.includes("Winter Break"), "hidden calendar multi-day events removed");
    assert.ok(visibleText.includes("Ch. 15 Mini Quiz"), "other calendar events still shown");

    // Tapping again restores Family events
    chipsAfter[0].click();
    assert.ok(!sr.querySelectorAll(".hero .chip")[0].classList.contains("off"), "unhidden chip is not dimmed");
    assert.ok(txt(sr.querySelector(".days")).includes("Dinner Out"), "unhidden calendar events restored");

    // Past timed event dimming today + all-calendars-fail scenario
    const card2 = w.document.createElement("agenda-card");
    card2.setConfig({
      calendars: [{ entity: "calendar.mine", name: "Mine", color: "#62bb7e" }],
    });
    w.document.body.appendChild(card2);
    card2.hass = {
      callApi() {
        return Promise.resolve([
          {
            summary: "Early Standup",
            start: { dateTime: localISO(2026, 12, 13, 9, 0) },
            end: { dateTime: localISO(2026, 12, 13, 9, 30) },
          },
          {
            summary: "Afternoon Sync",
            start: { dateTime: localISO(2026, 12, 13, 14, 0) },
            end: { dateTime: localISO(2026, 12, 13, 15, 0) },
          },
        ]);
      },
    };
    await waitRender();
    const todayRows2 = [...card2.shadowRoot.querySelectorAll("section.card.day .ev")];
    assert.strictEqual(todayRows2.length, 2, "two timed events today");
    assert.ok(todayRows2[0].classList.contains("past"), "already-ended timed event today is dimmed (.past)");
    assert.ok(!todayRows2[1].classList.contains("past"), "upcoming timed event today is not dimmed");

    // All calendars fail -> shows "Couldn't Load The Calendar"
    const card3 = w.document.createElement("agenda-card");
    card3.setConfig({
      calendars: [{ entity: "calendar.down", name: "Down", color: "#e86a62" }],
    });
    w.document.body.appendChild(card3);
    card3.hass = {
      callApi() {
        return Promise.reject(new Error("offline"));
      },
    };
    await waitRender();
    assert.strictEqual(
      txt(card3.shadowRoot.querySelector(".state .what")),
      "Couldn't Load The Calendar",
      "all failed calendars shows Couldn't Load The Calendar"
    );

    // Clean up timers on disconnect
    card.remove();
    card2.remove();
    card3.remove();

    console.log("test25 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
