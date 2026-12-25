// Morning Brief card: card-owned live tiles & rows (handling, animal_status, peak, ha,
// truck_lock, mail/packages, school, for_claude, next_leave).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Fixed fake clock: Thu Dec 10, 2026 10:00:00 Phoenix (17:00:00Z).
const RealDate = w.Date;
let mockNowMs = Date.parse("2026-12-10T17:00:00Z");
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

function mountCard(config, { brief, reptiles = [], packages = [], school = [], forClaude = [], states = {}, callService = null }) {
  const subs = {};
  const data = {
    [config.brief_entity || "todo.morning_brief"]: brief ? [{ uid: "b1", summary: "Brief", status: "needs_action", description: J(brief) }] : [],
    [config.replies_entity || "todo.brief_replies"]: [],
    [config.reptiles_list || "todo.reptiles"]: reptiles,
    [config.packages || "todo.packages"]: packages,
    [config.kids_school || "todo.kids_school"]: school,
    [config.for_claude || "todo.for_claude"]: forClaude,
  };
  const hass = {
    states,
    user: { name: "Test" },
    callService: callService || (async () => ({ response: { lines: {} } })),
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
  const todayWritten = new RealDate(2026, 11, 10, 6, 40, 0).toISOString();

  // (a) Brief has old handling/mail/school/peak/ha; live entities override all of them
  // (b) Handling on hold (2 entries, handling_next today 7:40 PM) -> "No Handling" 2, "Handling OK" "7:40 PM"
  // (c) Packages: 2 open (one LIVE due today -> warn) + mail_today changed today
  // (d) kids_school: past-due hidden, today flagged warn, future has " · Thu 12/17"
  // (e) for_claude: brief "For Claude: 9 old" removed; live line with count 2
  // (f) leave: valid next_leave overrides brief leave
  // (g) animal_status: callService returns lines -> shown, Freezer/due flagged warn
  // (h) update.*: one on -> "HA: 1 Update – Home Assistant Core Update", flag warn
  {
    mockNowMs = Date.parse("2026-12-10T17:00:00Z");
    const todayNextOk = new RealDate(2026, 11, 10, 19, 40, 0).toISOString();
    const { card, hass } = mountCard({
      truck_soc: "sensor.truck_soc",
      truck_plug: "sensor.truck_plug",
      truck_lock: "lock.truck_door",
    }, {
      states: {
        "sensor.snakes_no_handling": { state: "Betty until Thu 7:40 PM, Loki until Thu 7:55 PM" },
        "sensor.snakes_next_handling_ok": { state: todayNextOk },
        "input_text.peak_watch_last": { state: "Thu 5–10 pm: no charging ✓" },
        "binary_sensor.srp_on_peak": { state: "on" },
        "input_boolean.truck_charging_held_for_peak": { state: "off" },
        "sensor.truck_soc": { state: "75" },
        "sensor.truck_plug": { state: "CONNECTED" },
        "lock.truck_door": { state: "unlocked" },
        "input_text.mail_today": { state: "3 Pieces · Capital One", last_changed: "2026-12-10T16:00:00Z" },
        "input_text.next_leave": { state: "Leave by 3:25 PM · Pickup: Milo soccer at 4:00 PM · 22 min drive" },
        "input_datetime.next_leave": { state: "2026-12-10 15:25:00", attributes: { timestamp: Math.floor(mockNowMs / 1000) + 3600 } },
        "update.home_assistant_core_update": { state: "on", attributes: { title: "Home Assistant Core Update" } },
        "update.other_off": { state: "off", attributes: { title: "Ignored Off Update" } },
      },
      packages: [
        {
          uid: "p1",
          summary: "Tissue-culture plants #125656 (Orange Lake Nursery)",
          status: "needs_action",
          due: "2026-12-10",
          description: "Shipped · USPS …1197 · LIVE – bring in on arrival\nStatus: Shipped\nLive: yes",
        },
        {
          uid: "p2",
          summary: "Filter Media",
          status: "needs_action",
          due: "2026-12-14",
          description: "Ordered · Amazon\nStatus: Ordered",
        },
        {
          uid: "p3",
          summary: "Already Delivered Pkg",
          status: "completed",
          due: "2026-12-09",
          description: "Status: Delivered",
        },
      ],
      school: [
        { uid: "s0", summary: "Old Past Form", status: "needs_action", due: "2026-12-09" },
        { uid: "s1", summary: "Library Books Due", status: "needs_action", due: "2026-12-10" },
        { uid: "s2", summary: "Winter Concert", status: "needs_action", due: "2026-12-17" },
        { uid: "s3", summary: "Done Item", status: "completed", due: "2026-12-10" },
        { uid: "s4", summary: "Soccer: practice Tue 12/15, game Sat 12/19", status: "needs_action", due: "2026-12-19" },
      ],
      forClaude: [
        { uid: "c1", summary: "Fix thermostat automation", status: "needs_action" },
        { uid: "c2", summary: "Check energy script", status: "needs_action" },
        { uid: "c3", summary: "Third ignored in summary", status: "needs_action" },
      ],
      callService: async (domain, service) => {
        assert.strictEqual(domain, "script");
        assert.strictEqual(service, "animal_room_status");
        return {
          response: {
            lines: {
              freezer: "Freezer: 3 small mice left",
              stepups: "",
              wc: "55g water change due",
              gear: "UVB bulb check",
              molts: "",
            },
          },
        };
      },
      brief: {
        v: 1,
        written: todayWritten,
        shape: "Live override day.",
        sections: [
          { key: "leave", title: "Leave", lines: [{ text: "Leave by 8:00 am — OLD BRIEF LEAVE" }] },
          { key: "handling", title: "No Handling", stats: [{ label: "No Handling", value: "99" }], lines: [{ text: "OLD HANDLING TEXT" }] },
          { key: "animals", title: "Animals", lines: [{ text: "OLD BRIEF ANIMALS LINE" }] },
          { key: "mail", title: "Mail", lines: [{ text: "OLD BRIEF MAIL LINE" }] },
          { key: "school", title: "School", lines: [{ text: "OLD BRIEF SCHOOL LINE" }] },
          { key: "peak", title: "Peak", lines: [{ text: "OLD BRIEF PEAK LINE" }] },
          { key: "ha", title: "HA", lines: [{ text: "OLD BRIEF HA LINE" }] },
          { key: "needs", title: "Needs You", lines: [{ text: "For Claude: 9 old" }, { text: "Sign permission slip" }] },
        ],
      },
    });
    await tick(40);
    const r = card.shadowRoot;

    // (a) Old brief text absent
    const allText = txt(r);
    for (const old of ["OLD BRIEF LEAVE", "OLD HANDLING TEXT", "OLD BRIEF ANIMALS LINE", "OLD BRIEF MAIL LINE", "OLD BRIEF SCHOOL LINE", "OLD BRIEF PEAK LINE", "OLD BRIEF HA LINE", "For Claude: 9 old"]) {
      assert.ok(!allText.includes(old), `Old brief text should be absent: ${old}`);
    }

    // (b) Handling on hold
    const animalsTile = r.querySelector('[data-tile="animals"]');
    const animalsTxt = txt(animalsTile);
    assert.ok(animalsTile.querySelector(".live-badge"), "Animals tile shows Live badge");
    assert.ok(animalsTxt.includes("2") && animalsTxt.includes("No Handling"), "No Handling = 2");
    assert.ok(animalsTxt.includes("7:40 PM") && animalsTxt.includes("Handling OK"), "Handling OK = 7:40 PM");
    assert.ok(animalsTxt.includes("No handling: Betty until Thu 7:40 PM, Loki until Thu 7:55 PM"), "Handling line shown");

    // (g) animal_status lines & warn flags
    assert.ok(animalsTxt.includes("Freezer: 3 small mice left"), "Live freezer line shown");
    assert.ok(animalsTxt.includes("55g water change due"), "Live wc line shown");
    assert.ok(animalsTxt.includes("UVB bulb check"), "Live gear line shown");
    const animalWarnLines = [...animalsTile.querySelectorAll(".line.warn")].map(txt);
    assert.ok(animalWarnLines.some((t) => t.includes("Freezer:")), "Freezer line flagged warn");
    assert.ok(animalWarnLines.some((t) => t.includes("due")), "Due line flagged warn");

    // (c) Mail & Packages
    const mailTile = r.querySelector('[data-tile="mail"]');
    const mailTxt = txt(mailTile);
    assert.ok(mailTile.querySelector(".live-badge"), "Mail tile shows Live badge");
    assert.ok(mailTxt.includes("Mail: 3 Pieces · Capital One"), "Valid mail_today shown as first line");
    assert.ok(mailTxt.includes("Packages") && mailTxt.includes("2") && mailTxt.includes("Live") && mailTxt.includes("1"), "Packages 2, Live 1 stats");
    assert.ok(mailTxt.includes("Tissue-culture plants #125656 (Orange Lake Nursery) · USPS …1197 · LIVE – bring in on arrival · Thu 12/10"), "Leading Shipped stripped, due formatted: " + mailTxt);
    assert.ok(mailTile.querySelector(".line.warn"), "Live package due today flagged warn");

    // (d) School
    const schoolTile = r.querySelector('[data-tile="school"]');
    const schoolTxt = txt(schoolTile);
    assert.ok(schoolTile.querySelector(".live-badge"), "School tile shows Live badge");
    assert.ok(!schoolTxt.includes("Old Past Form"), "Past-due school item hidden");
    assert.ok(!schoolTxt.includes("Done Item"), "Completed school item hidden");
    assert.ok(schoolTxt.includes("Library Books Due"), "Today school item shown");
    assert.ok(txt(schoolTile.querySelector(".line.warn")).includes("Library Books Due"), "Today school item flagged warn");
    assert.ok(schoolTxt.includes("Winter Concert · Thu 12/17"), "Future school item has short date: " + schoolTxt);
    assert.ok(schoolTxt.includes("Soccer: practice Tue 12/15, game Sat 12/19") && !schoolTxt.includes("12/19 · 12/19") && !schoolTxt.includes("Sat 12/19 · "), "Item whose text already has a date gets no second date: " + schoolTxt);

    // (e) For Claude in Needs You
    const needsTile = r.querySelector('[data-tile="needs"]');
    const needsTxt = txt(needsTile);
    assert.ok(needsTxt.includes("Sign permission slip"), "Existing needs line preserved");
    assert.ok(needsTxt.includes("For Claude: Fix thermostat automation") && needsTxt.includes("For Claude: Check energy script") && needsTxt.includes("Say 'do the For Claude list' in a Claude chat"), "One line per For Claude request: " + needsTxt);
    assert.strictEqual(needsTile.querySelectorAll("button.chk").length, 0, "For Claude requests have no check button");
    // A handled line leaves, and is remembered with the account
    const host = r.host, saved = [], real = host._hass; host._hass = { ...real, callWS: async (q) => { saved.push(JSON.parse(JSON.stringify(q))); return {}; } };
    assert.strictEqual(needsTile.querySelectorAll("[data-handled]").length, 1, "only the brief's own lines");
    needsTile.querySelector("[data-handled]").click();
    assert.ok(!txt(r.querySelector('[data-tile="needs"]')).includes("Sign permission slip"));
    assert.strictEqual(saved[0].type, "frontend/set_user_data"); assert.deepStrictEqual(saved[0].value.lines, ["Sign permission slip"]);
    host._handled = null; host._hass = real; host._render();

    // (f) Live Leave
    const todayTile = r.querySelector('[data-tile="today"]');
    assert.ok(todayTile.querySelector(".leave-box .live-badge"), "Live leave has Live badge");
    assert.strictEqual(txt(todayTile.querySelector(".leave-chip")), "Leave by 3:25 PM");

    // (h) Home: HA update, Peak warn, Truck unlocked warn
    const homeTile = r.querySelector('[data-tile="home"]');
    const homeTxt = txt(homeTile);
    assert.ok(homeTxt.includes("HA: 1 Update – Home Assistant Core Update"), "HA 1 Update shown: " + homeTxt);
    assert.ok(homeTxt.includes("On-Peak Now") && !homeTxt.includes("Thu 5–10 pm"), "during a peak, how the last one went is not shown");
    assert.ok(homeTxt.includes("75% · Plugged In · Unlocked"), "Truck lock state appended: " + homeTxt);
    const homeWarnRows = [...homeTile.querySelectorAll(".home-row.warn")].map(txt);
    assert.ok(homeWarnRows.some((t) => t.includes("HA: 1 Update")), "HA update row flagged warn");
    assert.ok(homeWarnRows.some((t) => t.includes("On-Peak Now")), "Peak row flagged warn when on-peak, not held, plugged in");
    assert.ok(homeWarnRows.some((t) => t.includes("Unlocked")), "Truck row flagged warn when unlocked");

    // (c2) Update mail_today to yesterday -> Mail line disappears on re-render
    hass.states = {
      ...hass.states,
      "input_text.mail_today": { state: "3 Pieces · Capital One", last_changed: "2026-12-09T16:00:00Z" },
      "sensor.snakes_no_handling": { state: "All OK to handle" },
      "sensor.snakes_next_handling_ok": { state: new RealDate(2026, 11, 10, 9, 0, 0).toISOString() },
    };
    card.hass = { ...hass };
    await tick(25);
    assert.ok(!txt(r.querySelector('[data-tile="mail"]')).includes("Mail:"), "Yesterday mail_today is not shown");
    assert.ok(txt(r.querySelector('[data-tile="animals"]')).includes("All OK") && txt(r.querySelector('[data-tile="animals"]')).includes("Handling"), "Past handling_next shows Handling: All OK");

    card.remove();
  }

  // (f2) Expired next_leave (timestamp 1h ago) -> brief leave shown; (g2) animal_status rejects -> brief animals shown
  {
    mockNowMs = Date.parse("2026-12-10T17:00:00Z");
    const { card } = mountCard({}, {
      states: {
        "input_text.next_leave": { state: "Leave by 8:30 AM · Expired event" },
        "input_datetime.next_leave": { state: "2026-12-10 08:30:00", attributes: { timestamp: Math.floor(mockNowMs / 1000) - 3600 } },
      },
      callService: async () => { throw new Error("script failed"); },
      brief: {
        v: 1,
        written: todayWritten,
        shape: "Fallback check.",
        sections: [
          { key: "leave", title: "Leave", lines: [{ text: "Leave by 4:00 pm for dentist" }] },
          { key: "animals", title: "Animals", lines: [{ text: "Fallback brief animals line" }] },
        ],
      },
    });
    await tick(40);
    const r = card.shadowRoot;
    assert.strictEqual(txt(r.querySelector(".leave-chip")), "Leave by 4:00 pm");
    assert.strictEqual(r.querySelector(".leave-box .live-badge"), null, "Fallback brief leave has no Live badge");
    assert.ok(txt(r.querySelector('[data-tile="animals"]')).includes("Fallback brief animals line"), "Brief animals fallback shown when script rejects");
    card.remove();
  }

  console.log("test19 passed");
}

run().catch((e) => { console.error(e); process.exit(1); });
