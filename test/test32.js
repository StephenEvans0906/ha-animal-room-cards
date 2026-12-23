// Camera Visits card: day grouping, header stats, durations, Long pill, Happening Now banner,
// pagination, empty state, photo modal, and config.open.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Anchor "now" in local time: Mon Dec 14, 2026 at 3:00 PM local time.
const localSec = (y, m, d, hh, mm, ss = 0) =>
  Math.floor(new Date(y, m - 1, d, hh, mm, ss).getTime() / 1000);
const NOW_MS = new Date(2026, 11, 14, 15, 0, 0).getTime();
w.Date.now = () => NOW_MS;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/private-photos.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/camera-visits-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

function mountCard(states, callWS, config = {}) {
  const card = w.document.createElement("camera-visits-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  const hass = { states, callWS };
  card.hass = hass;
  return { card, hass };
}

async function run() {
  // (1) Synchronous callWS on first hass, loading state, empty state (omits Longest), error state
  {
    let resolveWS;
    const wsCalls = [];
    const callWS = (msg) => {
      wsCalls.push(msg);
      return new Promise((r) => { resolveWS = r; });
    };
    const { card } = mountCard(
      { "todo.camera_visits": { state: "0", attributes: {} } },
      callWS,
      { entity: "todo.camera_visits" }
    );
    const sr = card.shadowRoot;

    // callWS must be called synchronously inside hass setter (before any await)
    assert.strictEqual(wsCalls.length, 1, "callWS called once synchronously on first hass");
    assert.deepEqual(wsCalls[0], { type: "todo/item/list", entity_id: "todo.camera_visits" });
    assert.ok(txt(sr).includes("Loading…"), "shows Loading state while pending");

    resolveWS({ items: [] });
    await tick(30);

    assert.strictEqual(txt(sr.querySelector(".title")), "Visitors", "header title is Visitors");
    assert.strictEqual(txt(sr.querySelector(".stats")), "0 Today · 0 This Week", "omits Longest when no visits");
    assert.ok(txt(sr).includes("No Visitors Logged Yet"), "empty state title rendered");
    assert.ok(txt(sr).includes("Each visit shows up here once it ends."), "empty state subtitle rendered");
    assert.strictEqual(sr.querySelector(".v-row"), null, "no visit rows in empty state");

    card.remove();
  }

  {
    const { card } = mountCard(
      { "todo.camera_visits": { state: "1", attributes: {} } },
      async () => { throw new Error("ws fail"); },
      { entity: "todo.camera_visits" }
    );
    await tick(30);
    assert.ok(txt(card.shadowRoot).includes("Couldn't Load Visitors"), "error state shown when callWS rejects");
    card.remove();
  }

  // (2) Bad JSON skipped, newest first, day grouping headers, header stats & Longest (over last 7 days),
  // duration formats, Passing for n=1, Long pill at 30+ min, thumbnails & placeholder, photo modal
  // (with & without photo), escaping, and refetch only when entity state object changes.
  {
    const items = [
      // Intentionally out of order to verify newest-first sorting
      // Mon Dec 7 (7 days ago, older than 7*24h rolling window): 120 min (2 hr) - should NOT count in This Week / Longest
      {
        uid: "old1",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 7, 10, 0),
          e: localSec(2026, 12, 7, 12, 0),
          m: 120,
          n: 8,
          cams: "Driveway",
          desc: "Landscaping crew working along front edge",
          img: "",
        }),
      },
      // Yesterday Dec 13, 2:10 PM - 3:50 PM: 100 min (1 hr 40 min) -> Longest in last 7 days, Long pill
      {
        uid: "y1",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 13, 14, 10),
          e: localSec(2026, 12, 13, 15, 50),
          m: 100,
          n: 5,
          cams: "Carport, Backyard",
          desc: "Two visitors <b>chatting</b> by the patio table",
          img: "/local/visits/y1.jpg",
        }),
      },
      // Today Dec 14, 1:05 PM: 29 min (no Long pill), 3 sightings
      {
        uid: "t2",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 14, 13, 5),
          e: localSec(2026, 12, 14, 13, 34),
          m: 29,
          n: 3,
          cams: "Front Porch",
          desc: "Delivery drop-off and quick check",
          img: "",
        }),
      },
      // Today Dec 14, 2:20 PM: single sighting -> Passing, no Long pill
      {
        uid: "t1",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 14, 14, 20),
          e: localSec(2026, 12, 14, 14, 20),
          m: 0,
          n: 1,
          cams: "Side Gate",
          desc: "Walker passing along sidewalk",
          img: "/local/visits/t1.jpg",
        }),
      },
      // Today Dec 14, 9:00 AM: 30 min exact -> gets Long pill; n=2
      {
        uid: "t3",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 14, 9, 0),
          e: localSec(2026, 12, 14, 9, 30),
          m: 30,
          n: 2,
          cams: "Carport",
          desc: "Maintenance tech at electrical panel",
          img: "",
        }),
      },
      // Yesterday Dec 13, 8:00 AM: 0.5 min, 2 sightings -> "Under 1 min"
      {
        uid: "y2",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 13, 8, 0),
          e: localSec(2026, 12, 13, 8, 0, 30),
          m: 0.5,
          n: 2,
          cams: "Driveway",
          desc: "Quick turnaround",
          img: "",
        }),
      },
      // Bad JSON / non-numeric t items -> all skipped
      { uid: "bad1", status: "needs_action", description: "{not json" },
      { uid: "bad2", status: "needs_action", description: J({ cams: "Carport" }) },
      { uid: "bad3", status: "needs_action", description: J({ t: "abc", cams: "Carport" }) },
      { uid: "bad4", status: "needs_action", description: J({ t: null, cams: "Carport" }) },
      { uid: "bad5", status: "needs_action", description: J({ t: true, cams: "Carport" }) },
      { uid: "bad6", status: "needs_action", description: "" },
    ];

    const entityStateObj = { state: "6", attributes: {} };
    const wsCalls = [];
    const callWS = (msg) => {
      wsCalls.push(msg);
      return Promise.resolve({ items });
    };

    const { card } = mountCard(
      { "todo.camera_visits": entityStateObj },
      callWS,
      { entity: "todo.camera_visits" }
    );
    assert.strictEqual(wsCalls.length, 1, "callWS called synchronously");
    await tick(30);
    const sr = card.shadowRoot;

    // Header stats: 3 Today (t1, t2, t3), 5 This Week (t1, t2, t3, y1, y2; old1 is >7d ago), Longest 1 hr 40 min
    assert.strictEqual(
      txt(sr.querySelector(".stats")),
      "3 Today · 5 This Week · Longest 1 hr 40 min",
      "header stats match: " + txt(sr.querySelector(".stats"))
    );

    // Day group headers: Today, Yesterday, Mon Dec 7
    const dayHeads = [...sr.querySelectorAll(".day-head h2")].map(txt);
    assert.deepEqual(dayHeads, ["Today", "Yesterday", "Mon Dec 7"], "day group headers match");

    // 6 valid rows rendered in newest-first order
    const rows = [...sr.querySelectorAll(".v-row")];
    assert.strictEqual(rows.length, 6, "6 valid visits rendered (6 bad skipped)");

    // Row 0: Today 2:20 PM · Passing (n=1), no Long pill, no "Sightings" text, has img
    assert.strictEqual(txt(rows[0].querySelector(".v-head")), "2:20 PM · Passing");
    assert.strictEqual(rows[0].querySelector(".long-pill"), null, "passing visit has no Long pill");
    assert.strictEqual(txt(rows[0].querySelector(".v-sub")), "Side Gate", "single sighting omits Sightings count");
    const img0 = rows[0].querySelector("img.thumb-img");
    assert.ok(img0 && img0.getAttribute("src") === "/local/visits/t1.jpg", "row 0 renders thumbnail img");

    // Row 1: Today 1:05 PM · 29 min (no Long pill), Front Porch · 3 Sightings, camera placeholder SVG
    assert.strictEqual(txt(rows[1].querySelector(".v-head")), "1:05 PM · 29 min");
    assert.strictEqual(rows[1].querySelector(".long-pill"), null, "29 min visit has no Long pill");
    assert.strictEqual(txt(rows[1].querySelector(".v-sub")), "Front Porch · 3 Sightings");
    assert.strictEqual(rows[1].querySelector("img.thumb-img"), null, "empty img has no <img>");
    assert.ok(rows[1].querySelector("svg.thumb-ph"), "empty img shows camera placeholder svg");

    // Row 2: Today 9:00 AM · 30 min -> gets Long pill!
    assert.strictEqual(txt(rows[2].querySelector(".v-head")), "9:00 AM · 30 min");
    assert.strictEqual(txt(rows[2].querySelector(".long-pill")), "Long", "30 min visit gets Long pill");

    // Row 3: Yesterday 2:10 PM · 1 hr 40 min -> Long pill, escaped HTML in desc
    assert.strictEqual(txt(rows[3].querySelector(".v-head")), "2:10 PM · 1 hr 40 min");
    assert.strictEqual(txt(rows[3].querySelector(".long-pill")), "Long", "100 min visit gets Long pill");
    assert.strictEqual(txt(rows[3].querySelector(".v-sub")), "Carport, Backyard · 5 Sightings");
    assert.strictEqual(
      txt(rows[3].querySelector(".v-desc")),
      "Two visitors <b>chatting</b> by the patio table",
      "description text escaped"
    );
    assert.strictEqual(sr.querySelector("b"), null, "<b> tag is escaped, not parsed as HTML");

    // Row 4: Yesterday 8:00 AM · Under 1 min (n=2, m=0.5)
    assert.strictEqual(txt(rows[4].querySelector(".v-head")), "8:00 AM · Under 1 min");

    // Row 5: Mon Dec 7 10:00 AM · 2 hr (m=120 -> "2 hr" when minutes are 0)
    assert.strictEqual(txt(rows[5].querySelector(".v-head")), "10:00 AM · 2 hr");
    assert.strictEqual(txt(rows[5].querySelector(".long-pill")), "Long", "120 min visit gets Long pill");

    // Tap row WITH photo (row 3) -> opens photo modal with full-width photo, start-end range, cams, sightings, desc
    rows[3].click();
    let modal = sr.querySelector(".modal.photo-modal");
    assert.ok(modal, "photo modal opens on row tap");
    const mImg = modal.querySelector("img.photo-img");
    assert.ok(mImg && mImg.getAttribute("src") === "/local/visits/y1.jpg", "modal shows full photo");
    assert.strictEqual(txt(modal.querySelector(".photo-time")), "2:10 – 3:50 PM · 1 hr 40 min");
    assert.strictEqual(txt(modal.querySelector(".photo-meta")), "Carport, Backyard · 5 Sightings");
    assert.strictEqual(txt(modal.querySelector(".photo-cap")), "Two visitors <b>chatting</b> by the patio table");
    assert.strictEqual(modal.querySelector("b"), null, "modal escapes HTML in description");

    // Close via Close button
    modal.querySelector(".m-btn[data-close]").click();
    assert.strictEqual(sr.querySelector(".modal"), null, "Close button closes modal");

    // Tap row WITHOUT photo (row 1) -> still opens modal, with NO image
    // the card re-renders when a modal closes, so look the rows up again
    sr.querySelectorAll(".v-row")[1].click();
    modal = sr.querySelector(".modal.photo-modal");
    assert.ok(modal, "row without photo still opens modal");
    assert.strictEqual(modal.querySelector("img"), null, "modal for row without photo has no image");
    assert.strictEqual(txt(modal.querySelector(".photo-time")), "1:05 – 1:34 PM · 29 min");
    assert.strictEqual(txt(modal.querySelector(".photo-meta")), "Front Porch · 3 Sightings");

    // Close via backdrop click
    sr.querySelector(".modal-bg").click();
    assert.strictEqual(sr.querySelector(".modal"), null, "backdrop click closes modal");

    // Same entity state object reference does NOT refetch; new state object DOES refetch synchronously
    card.hass = { states: { "todo.camera_visits": entityStateObj }, callWS };
    assert.strictEqual(wsCalls.length, 1, "same entity state object does not refetch");
    card.hass = { states: { "todo.camera_visits": { state: "7", attributes: {} } }, callWS };
    assert.strictEqual(wsCalls.length, 2, "changed entity state object triggers synchronous refetch");
    await tick(30);

    card.remove();
  }

  // (3) Happening Now banner: shown only when active==="on" AND last within 10 min; hidden when stale or off;
  // thumbnail opens modal; live updates without refetching todo list.
  {
    const todoState = { state: "0", attributes: {} };
    const wsCalls = [];
    const callWS = (msg) => {
      wsCalls.push(msg);
      return Promise.resolve({ items: [] });
    };
    const cfg = {
      entity: "todo.camera_visits",
      active: "input_boolean.visit_active",
      start: "input_datetime.visit_start",
      last: "input_datetime.visit_last",
      count: "counter.visit_count",
      cams: "input_text.visit_cams",
      desc: "input_text.visit_desc",
      pic: "input_text.visit_pic",
    };

    // Case A: active is on AND last is 4 min ago -> banner shown with thumbnail
    const statesOn = {
      "todo.camera_visits": todoState,
      "input_boolean.visit_active": { state: "on", attributes: {} },
      "input_datetime.visit_start": {
        state: "2026-12-14 14:45:00",
        attributes: { timestamp: localSec(2026, 12, 14, 14, 45) },
      },
      "input_datetime.visit_last": {
        state: "2026-12-14 14:56:00",
        attributes: { timestamp: localSec(2026, 12, 14, 14, 56) },
      },
      "counter.visit_count": { state: "4", attributes: {} },
      "input_text.visit_cams": { state: "Carport, Front Porch", attributes: {} },
      "input_text.visit_desc": { state: "Person unloading boxes from truck", attributes: {} },
      "input_text.visit_pic": { state: "/local/visits/live.jpg", attributes: {} },
    };

    const { card } = mountCard(statesOn, callWS, cfg);
    await tick(30);
    const sr = card.shadowRoot;

    const banner = sr.querySelector("[data-live-banner]");
    assert.ok(banner, "banner shown when active is on and last is within 10 min");
    assert.strictEqual(txt(banner.querySelector(".banner-title")), "Here Now · Carport, Front Porch");
    assert.strictEqual(txt(banner.querySelector(".banner-sub")), "15 min · 4 Sightings");
    assert.strictEqual(txt(banner.querySelector(".banner-desc")), "Person unloading boxes from truck");
    const bThumb = banner.querySelector(".banner-thumb img.thumb-img");
    assert.ok(bThumb && bThumb.getAttribute("src") === "/local/visits/live.jpg", "banner renders 4:3 thumbnail");

    // Tap banner thumbnail -> opens photo modal
    banner.querySelector(".banner-thumb").click();
    const liveModal = sr.querySelector(".modal.photo-modal");
    assert.ok(liveModal, "clicking banner thumbnail opens photo modal");
    assert.strictEqual(liveModal.querySelector("img.photo-img").getAttribute("src"), "/local/visits/live.jpg");
    w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.strictEqual(sr.querySelector(".modal"), null, "Escape closes live photo modal");

    // Case B: active is on, but last is 11 minutes ago -> banner HIDDEN (and no extra callWS)
    card.hass = {
      states: {
        ...statesOn,
        "input_datetime.visit_last": {
          state: "2026-12-14 14:49:00",
          attributes: { timestamp: localSec(2026, 12, 14, 14, 49) },
        },
      },
      callWS,
    };
    assert.strictEqual(wsCalls.length, 1, "updating banner states does not refetch todo list");
    assert.strictEqual(sr.querySelector("[data-live-banner]"), null, "banner hidden when last is older than 10 min");

    // Case C: last is recent (2 min ago), but active is off -> banner HIDDEN
    card.hass = {
      states: {
        ...statesOn,
        "input_boolean.visit_active": { state: "off", attributes: {} },
        "input_datetime.visit_last": {
          state: "2026-12-14 14:58:00",
          attributes: { timestamp: localSec(2026, 12, 14, 14, 58) },
        },
      },
      callWS,
    };
    assert.strictEqual(sr.querySelector("[data-live-banner]"), null, "banner hidden when active is off");

    // Case D: active on, last parsed from YYYY-MM-DD HH:MM:SS string without timestamp attr, empty pic -> no thumbnail
    card.hass = {
      states: {
        ...statesOn,
        "input_datetime.visit_last": { state: "2026-12-14 14:55:00", attributes: {} },
        "input_text.visit_pic": { state: "", attributes: {} },
      },
      callWS,
    };
    const bNoPic = sr.querySelector("[data-live-banner]");
    assert.ok(bNoPic, "banner shown when last is parsed from state string within 10 min");
    assert.strictEqual(bNoPic.querySelector(".banner-thumb"), null, "no thumbnail when pic is empty");

    card.remove();
  }

  // (4) Pagination: default max 30, Show More reveals 30 more each tap, disappears when all shown
  {
    const baseT = localSec(2026, 12, 14, 14, 0);
    const items = [];
    for (let i = 0; i < 65; i++) {
      items.push({
        uid: `v${i}`,
        status: "needs_action",
        description: J({
          t: baseT - i * 1800,
          e: baseT - i * 1800 + 300,
          m: 5,
          n: 2,
          cams: "Driveway",
          desc: `Visit #${i + 1}`,
          img: "",
        }),
      });
    }
    const { card } = mountCard(
      { "todo.camera_visits": { state: "65", attributes: {} } },
      async () => ({ items }),
      { entity: "todo.camera_visits" }
    );
    await tick(30);
    const sr = card.shadowRoot;

    assert.strictEqual(sr.querySelectorAll(".v-row").length, 30, "initially shows default max 30 visits");
    const more1 = sr.querySelector("[data-show-more]");
    assert.ok(more1 && txt(more1) === "Show More", "Show More button visible when > 30 visits");

    more1.click();
    assert.strictEqual(sr.querySelectorAll(".v-row").length, 60, "first Show More reveals 30 more (60)");
    const more2 = sr.querySelector("[data-show-more]");
    assert.ok(more2, "Show More still visible at 60 of 65");

    more2.click();
    assert.strictEqual(sr.querySelectorAll(".v-row").length, 65, "second Show More reveals all 65");
    assert.strictEqual(sr.querySelector("[data-show-more]"), null, "Show More hidden once all visits shown");

    card.remove();
  }

  // (5) Custom max & config.open auto-opens photo modal for the matching unix timestamp t
  {
    const targetT = localSec(2026, 12, 14, 11, 15);
    const items = [
      {
        uid: "o1",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 14, 13, 0),
          e: localSec(2026, 12, 14, 13, 10),
          m: 10,
          n: 2,
          cams: "Front Porch",
          desc: "Newer visit",
          img: "/local/visits/o1.jpg",
        }),
      },
      {
        uid: "o2",
        status: "needs_action",
        description: J({
          t: targetT,
          e: localSec(2026, 12, 14, 11, 45),
          m: 30,
          n: 4,
          cams: "Backyard",
          desc: "Target screenshot visit",
          img: "/local/visits/o2.jpg",
        }),
      },
      {
        uid: "o3",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 13, 16, 0),
          e: localSec(2026, 12, 13, 16, 5),
          m: 5,
          n: 2,
          cams: "Side Gate",
          desc: "Older visit",
          img: "",
        }),
      },
    ];

    const { card } = mountCard(
      { "todo.custom_visits": { state: "3", attributes: {} } },
      async (msg) => {
        assert.deepEqual(msg, { type: "todo/item/list", entity_id: "todo.custom_visits" });
        return { items };
      },
      { entity: "todo.custom_visits", max: 2, open: targetT }
    );
    await tick(30);
    const sr = card.shadowRoot;

    assert.strictEqual(sr.querySelectorAll(".v-row").length, 2, "respects custom max: 2");
    const modal = sr.querySelector(".modal.photo-modal");
    assert.ok(modal, "config.open auto-opens photo modal for matching visit");
    assert.strictEqual(modal.querySelector("img.photo-img").getAttribute("src"), "/local/visits/o2.jpg");
    assert.strictEqual(txt(modal.querySelector(".photo-time")), "11:15 – 11:45 AM · 30 min");
    assert.strictEqual(txt(modal.querySelector(".photo-cap")), "Target screenshot visit");

    card.remove();
  }

  console.log("test32 passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
