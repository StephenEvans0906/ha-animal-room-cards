// Wildlife Log card: sightings summary, species list, time-of-day chart, pagination, and modals.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Anchor "now" in local time: Mon Dec 14, 2026 at 3:00 PM local time.
const localSec = (y, m, d, hh, mm) => Math.floor(new Date(y, m - 1, d, hh, mm, 0).getTime() / 1000);
const NOW_MS = new Date(2026, 11, 14, 15, 0, 0).getTime();
w.Date.now = () => NOW_MS;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/private-photos.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/wildlife-log-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

function mountCard(states, callWS, config = {}) {
  const card = w.document.createElement("wildlife-log-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  const hass = { states, callWS: (m) => (m.type === "auth/sign_path" ? Promise.resolve({ path: m.path + "?authSig=ok" }) : callWS(m)) };
  card.hass = hass;
  return { card, hass };
}

async function run() {
  // (1) Loading, empty state, and error state
  {
    let resolveWS;
    const wsCalls = [];
    const callWS = (msg) => {
      wsCalls.push(msg);
      return new Promise((r) => { resolveWS = r; });
    };
    const { card } = mountCard({ "todo.wildlife_log": { state: "0", attributes: {} } }, callWS);
    const sr = card.shadowRoot;

    assert.ok(txt(sr).includes("Loading…"), "shows Loading state while fetch is pending");
    assert.strictEqual(wsCalls.length, 1, "fetches on first hass");
    assert.deepEqual(wsCalls[0], { type: "todo/item/list", entity_id: "todo.wildlife_log" });

    resolveWS({ items: [] });
    await tick(30);

    assert.ok(txt(sr).includes("No Sightings Logged Yet"), "empty state shows No Sightings Logged Yet: " + txt(sr));
    assert.strictEqual(sr.querySelector(".stats"), null, "no stats line in empty state");
    assert.strictEqual(sr.querySelector('[data-group="species"]'), null, "no By Species section in empty state");
    assert.strictEqual(sr.querySelector('[data-group="tod"]'), null, "no By Time Of Day section in empty state");
    assert.strictEqual(sr.querySelector('[data-group="recent"]'), null, "no Recent Sightings section in empty state");

    card.remove();
  }

  {
    const { card } = mountCard(
      { "todo.wildlife_log": { state: "1", attributes: {} } },
      async () => { throw new Error("ws fail"); }
    );
    await tick(30);
    assert.ok(txt(card.shadowRoot).includes("Couldn't Load Wildlife Log"), "error state shown when callWS rejects");
    card.remove();
  }

  // (2) Stats line, species sort & counts with animals sum, time-of-day bucket choice (with tie -> most recent),
  // relative date text, bad JSON / incomplete items skipped, escaping of <b> in caption,
  // species modal & photo modal (from list and from species modal), Escape / backdrop / Close, refetch on state change.
  {
    const items = [
      // Coyote: 2 sightings, 3 animals total; Morning (Dec 14 7:41 AM) vs Night (Dec 13 9:02 PM) -> tie broken by most recent = Morning;
      // cameras: Front Yard NW (most recent) vs Back Patio -> tie broken by most recent = Front Yard NW.
      {
        uid: "c1",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 14, 7, 41),
          sp: "coyote",
          n: 2,
          cam: "Front Yard NW",
          cap: "Coyote pair with <b>bold</b> text crossing driveway",
          img: "wildlife/1797100001.jpg",
          concern: true,
        }),
      },
      {
        uid: "c2",
        status: "completed",
        description: J({
          t: localSec(2026, 12, 13, 21, 2),
          sp: "coyote",
          n: 1,
          cam: "Back Patio",
          cap: "Solo coyote trotting along fence",
        }),
      },
      // Javelina: 3 sightings, 5 animals total; 2 Night (22:15, 03:30) + 1 Evening (19:00) -> Mostly Night;
      // cameras: Side Gate x2, Front Yard NW x1 -> Top Camera = Side Gate.
      {
        uid: "j1",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 13, 22, 15),
          sp: "javelina",
          n: 3,
          cam: "Side Gate",
          cap: "Small herd rooting near cacti",
          img: "wildlife/1797100002.jpg",
          concern: false,
        }),
      },
      {
        uid: "j2",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 10, 3, 30),
          sp: "javelina",
          n: 1,
          cam: "Side Gate",
          cap: "Late night visitor",
        }),
      },
      {
        uid: "j3",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 8, 19, 0),
          sp: "javelina",
          n: 1,
          cam: "Front Yard NW",
          cap: "Dusk sighting by mailbox",
        }),
      },
      // Roadrunner: 1 sighting, 1 animal (animals === sightings -> omit "Animals ·", count < 2 -> omit "Mostly ..."),
      // Tue Dec 8 12:21 PM (Midday) -> earliest sighting overall!
      {
        uid: "r1",
        status: "needs_action",
        description: J({
          t: localSec(2026, 12, 8, 12, 21),
          sp: "roadrunner",
          n: 1,
          cam: "Driveway",
          cap: "Sprinting across gravel",
        }),
      },
      // Bad JSON / missing fields -> all skipped
      { uid: "bad1", status: "needs_action", description: "{not json" },
      { uid: "bad2", status: "needs_action", description: J({ sp: "bobcat" }) },
      { uid: "bad3", status: "needs_action", description: J({ t: localSec(2026, 12, 12, 10, 0) }) },
      { uid: "bad4", status: "needs_action", description: J({ t: "nope", sp: "bobcat" }) },
      { uid: "bad5", status: "needs_action", description: "" },
    ];

    const wsCalls = [];
    const callWS = async (msg) => {
      wsCalls.push(msg);
      return { items };
    };

    const { card } = mountCard({ "todo.wildlife_log": { state: "6", attributes: {} } }, callWS);
    await tick(30);
    const sr = card.shadowRoot;

    // Stats line: 6 valid sightings (5 bad skipped), 3 species, earliest Dec 8
    const stats = txt(sr.querySelector(".stats"));
    assert.strictEqual(stats, "6 Sightings · 3 Species · Since Dec 8", "stats line matches: " + stats);

    // Species order: Javelina (3), Coyote (2), Roadrunner (1)
    const spRows = [...sr.querySelectorAll(".sp-row")];
    assert.strictEqual(spRows.length, 3, "3 species rows rendered");
    assert.deepEqual(
      spRows.map((el) => el.getAttribute("data-sp")),
      ["javelina", "coyote", "roadrunner"],
      "species sorted by sightings desc then most recent"
    );
    for (const el of spRows) {
      assert.strictEqual(el.getAttribute("role"), "button", "species row has role=button");
    }

    // Javelina row details
    const javTxt = txt(spRows[0]);
    assert.ok(javTxt.includes("Javelina"), "Title Case species name");
    assert.strictEqual(txt(spRows[0].querySelector(".sp-cnt")), "3", "Javelina count = 3");
    assert.ok(javTxt.includes("5 Animals · Last Yesterday 10:15 PM"), "Javelina animals sum & Yesterday relative time: " + javTxt);
    assert.ok(javTxt.includes("Mostly Night · Side Gate"), "Javelina top ToD & top camera: " + javTxt);
    assert.strictEqual(spRows[0].querySelector(".sp-fill").style.width, "100%", "top species bar is 100%");

    // Coyote row details: tie-break Morning (most recent), Front Yard NW (most recent), Today 7:41 AM
    const coyTxt = txt(spRows[1]);
    assert.ok(coyTxt.includes("Coyote"), "Coyote Title Case");
    assert.strictEqual(txt(spRows[1].querySelector(".sp-cnt")), "2", "Coyote count = 2");
    assert.ok(coyTxt.includes("3 Animals · Last Today 7:41 AM"), "Coyote animals sum & Today relative time: " + coyTxt);
    assert.ok(coyTxt.includes("Mostly Morning · Front Yard NW"), "Coyote tie-break picks most recent ToD & camera: " + coyTxt);

    // Roadrunner row details: 1 sighting, 1 animal -> no "Animals", no "Mostly", older date "Tue Dec 8 12:21 PM"
    const rrTxt = txt(spRows[2]);
    assert.ok(rrTxt.includes("Roadrunner"), "Roadrunner Title Case");
    assert.ok(!rrTxt.includes("Animal"), "omits Animals when animals === sightings: " + rrTxt);
    assert.ok(rrTxt.includes("Last Tue Dec 8 12:21 PM"), "older relative date formatted properly: " + rrTxt);
    assert.strictEqual(spRows[2].querySelector(".sp-sub"), null, "omits Mostly line when sightings < 2");

    // By Time Of Day: 5 columns with counts Night=3 (c2, j1, j2), Morning=1 (c1), Midday=1 (r1), Afternoon=0, Evening=1 (j3)
    const todCols = [...sr.querySelectorAll(".tod-col")];
    assert.strictEqual(todCols.length, 5, "5 time-of-day columns");
    assert.deepEqual(
      todCols.map((c) => [c.getAttribute("data-tod"), txt(c.querySelector(".tod-cnt"))]),
      [
        ["Night", "3"],
        ["Morning", "1"],
        ["Midday", "1"],
        ["Afternoon", "0"],
        ["Evening", "1"],
      ],
      "time-of-day counts match local hour buckets"
    );

    // Recent sightings: newest first, concern badge, count prefix >1, escaped <b>, paw placeholder when no img
    const recentRows = [...sr.querySelectorAll('[data-group="recent"] .s-row')];
    assert.strictEqual(recentRows.length, 6, "6 recent rows rendered");
    assert.ok(txt(recentRows[0]).includes("⚠️ 2 Coyote"), "concern + n>1 prefix on newest row: " + txt(recentRows[0]));
    assert.ok(txt(recentRows[0]).includes("Coyote pair with <b>bold</b> text crossing driveway"), "caption text contains literal <b>");
    assert.strictEqual(sr.querySelector("b"), null, "<b> in caption is escaped and not parsed as HTML");
    const thumb0 = recentRows[0].querySelector("img.thumb-img");
    assert.ok(thumb0, "row with img renders thumbnail <img>");
    assert.strictEqual(thumb0.getAttribute("data-private-path"), "/media/local/cam_look/wildlife/1797100001.jpg", "photo comes from the private media folder");
    assert.strictEqual(thumb0.getAttribute("loading"), "lazy", "thumbnail uses lazy loading");
    assert.strictEqual(recentRows[0].getAttribute("role"), "button", "row with photo is tappable");

    // Row without img has paw emoji placeholder and is NOT tappable
    const noImgRow = recentRows[2]; // c2 (Dec 13 21:02, no img)
    assert.strictEqual(noImgRow.querySelector("img"), null, "row without img has no <img>");
    assert.ok(txt(noImgRow.querySelector(".thumb")).includes("🐾"), "row without img shows paw emoji placeholder");
    assert.strictEqual(noImgRow.getAttribute("data-photo-idx"), null, "row without photo is not tappable");
    noImgRow.click();
    assert.strictEqual(sr.querySelector(".modal"), null, "clicking row without photo does not open modal");

    // Image load error swaps thumbnail to paw emoji placeholder
    const thumb1 = recentRows[1].querySelector("img.thumb-img");
    assert.ok(thumb1, "second row has thumbnail img");
    thumb1.dispatchEvent(new w.Event("error"));
    assert.strictEqual(recentRows[1].querySelector("img.thumb-img"), null, "errored img replaced");
    assert.ok(txt(recentRows[1].querySelector(".thumb")).includes("🐾"), "errored img shows paw placeholder");

    // Tap Coyote species row -> opens species modal listing ONLY Coyote sightings
    spRows[1].click();
    const spModal = sr.querySelector(".modal.species-modal");
    assert.ok(spModal, "species modal opens on species row tap");
    assert.strictEqual(txt(spModal.querySelector(".m-title")), "Coyote", "species modal title");
    assert.strictEqual(txt(spModal.querySelector(".m-sub")), "2 Sightings · 3 Animals · First Dec 13", "species modal summary");
    const modalRows = [...spModal.querySelectorAll(".s-row")];
    assert.strictEqual(modalRows.length, 2, "species modal lists only Coyote sightings");
    assert.ok(!txt(spModal).includes("Javelina") && !txt(spModal).includes("Roadrunner"), "species modal excludes other species");

    // Tap photo row inside species modal -> opens photo modal
    modalRows[0].click();
    const phModal = sr.querySelector(".modal.photo-modal");
    assert.ok(phModal, "photo modal opens from sighting inside species modal");
    const phImg = phModal.querySelector("img.photo-img");
    assert.ok(phImg && phImg.getAttribute("data-private-path") === "/media/local/cam_look/wildlife/1797100001.jpg", "photo modal displays full image");
    assert.ok(txt(phModal).includes("Coyote pair with <b>bold</b> text crossing driveway"), "photo modal shows escaped caption");
    assert.strictEqual(phModal.querySelector("b"), null, "photo modal caption escapes <b>");
    assert.ok(txt(phModal).includes("Front Yard NW · Today 7:41 AM"), "photo modal shows camera and date");
    const closeBtn = phModal.querySelector(".m-btn[data-close]");
    assert.ok(closeBtn && txt(closeBtn) === "Close", "photo modal has Close button");

    // Clicking Close returns to species modal; then Escape closes species modal
    closeBtn.click();
    assert.ok(sr.querySelector(".modal.species-modal"), "closing photo modal returns to species modal");
    w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.strictEqual(sr.querySelector(".modal"), null, "Escape closes species modal");

    // Tap photo row directly in Recent Sightings -> opens photo modal; backdrop click closes it
    sr.querySelector('[data-group="recent"] .s-row.has-photo').click();
    assert.ok(sr.querySelector(".modal.photo-modal"), "photo modal opens from Recent Sightings row");
    sr.querySelector(".modal-bg").click();
    assert.strictEqual(sr.querySelector(".modal"), null, "backdrop click closes photo modal");

    // Same entity state does NOT refetch; changed entity state DOES refetch
    card.hass = { states: { "todo.wildlife_log": { state: "6", attributes: {} } }, callWS };
    await tick(20);
    assert.strictEqual(wsCalls.length, 1, "unchanged entity state does not refetch");
    card.hass = { states: { "todo.wildlife_log": { state: "7", attributes: {} } }, callWS };
    await tick(30);
    assert.strictEqual(wsCalls.length, 2, "changed entity state triggers refetch");

    card.remove();
  }

  // (3) Hide By Time Of Day when fewer than 3 sightings; config `open: "<species>"` auto-opens modal once loaded
  {
    const items = [
      {
        uid: "a1",
        status: "needs_action",
        description: J({ t: localSec(2026, 12, 14, 6, 30), sp: "bobcat", n: 1, cam: "Back Gate", cap: "Morning stroll" }),
      },
      {
        uid: "a2",
        status: "needs_action",
        description: J({ t: localSec(2026, 12, 13, 16, 15), sp: "owl", n: 1, cam: "Patio", cap: "Perched on pergola" }),
      },
    ];
    const { card } = mountCard(
      { "todo.custom_wild": { state: "2", attributes: {} } },
      async (msg) => {
        assert.deepEqual(msg, { type: "todo/item/list", entity_id: "todo.custom_wild" });
        return { items };
      },
      { entity: "todo.custom_wild", open: "bobcat" }
    );
    await tick(30);
    const sr = card.shadowRoot;
    assert.strictEqual(sr.querySelector('[data-group="tod"]'), null, "By Time Of Day hidden with < 3 sightings");
    const modal = sr.querySelector(".modal.species-modal");
    assert.ok(modal, "config open opens species modal once data loads");
    assert.strictEqual(txt(modal.querySelector(".m-title")), "Bobcat", "opened modal matches config.open species");
    card.remove();
  }

  // (4) Pagination: Show More starts at 10, adds 20 at a time, disappears when all shown
  {
    const baseT = localSec(2026, 12, 14, 14, 0);
    const items = [];
    for (let i = 0; i < 35; i++) {
      items.push({
        uid: `s${i}`,
        status: "needs_action",
        description: J({
          t: baseT - i * 3600,
          sp: "rabbit",
          n: 1,
          cam: "Lawn",
          cap: `Sighting #${i + 1}`,
        }),
      });
    }
    const { card } = mountCard(
      { "todo.wildlife_log": { state: "35", attributes: {} } },
      async () => ({ items })
    );
    await tick(30);
    const sr = card.shadowRoot;

    assert.strictEqual(sr.querySelectorAll('[data-group="recent"] .s-row').length, 10, "initially shows 10 recent sightings");
    const more1 = sr.querySelector("[data-show-more]");
    assert.ok(more1 && txt(more1) === "Show More", "Show More button visible when > 10 sightings");

    more1.click();
    assert.strictEqual(sr.querySelectorAll('[data-group="recent"] .s-row').length, 30, "first Show More adds 20 (total 30)");
    const more2 = sr.querySelector("[data-show-more]");
    assert.ok(more2, "Show More still visible when 35 > 30");

    more2.click();
    assert.strictEqual(sr.querySelectorAll('[data-group="recent"] .s-row').length, 35, "second Show More reveals remaining up to 35");
    assert.strictEqual(sr.querySelector("[data-show-more]"), null, "Show More hidden once all sightings are shown");

    card.remove();
  }

  console.log("test29 passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
