const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Fix clock to Tue Dec 8, 2026 12:00 pm local so date formatting is deterministic
const RealDate = w.Date;
let mockNowMs = new RealDate(2026, 11, 8, 12, 0, 0).getTime();
class MockDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(mockNowMs);
    else super(...args);
  }
  static now() { return mockNowMs; }
}
w.Date = MockDate;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/morning-brief-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const localIso = (y, m, d, hh = 5, mm = 52) => new RealDate(y, m - 1, d, hh, mm, 0).toISOString();

const writtenToday = localIso(2026, 12, 8, 5, 52);
const updatedToday = localIso(2026, 12, 8, 11, 46);

const calls = [];
const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

function makeHass(initialData) {
  const subs = {};
  const hass = {
    connection: {
      subscribeMessage: (cb, msg) => {
        subs[msg.entity_id] = cb;
        setTimeout(() => cb({ items: initialData[msg.entity_id] || [] }), 0);
        return Promise.resolve(() => { delete subs[msg.entity_id]; });
      },
      sendMessagePromise: async (m) => {
        calls.push(m);
        if (m.service_data && m.service_data.ref === "due-fail") {
          return { response: { ok: false, error: "bad ref" } };
        }
        return { response: { ok: true } };
      },
    },
  };
  return {
    hass,
    push: (entityId, items) => { if (subs[entityId]) subs[entityId]({ items }); },
  };
}

function mountCard(initialData) {
  const { hass, push } = makeHass(initialData);
  const card = w.document.createElement("morning-brief-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  card.hass = hass;
  return { card, push };
}

const sampleBrief = {
  v: 1,
  written: writtenToday,
  updated: updatedToday,
  shape: "Light morning, two bills to watch and a clear afternoon.",
  categories: ["Household", "Groceries", "Auto"],
  sections: [
    {
      key: "weather",
      title: "Weather",
      lines: [
        { text: "High 72°F (22°C), low 49°F (9°C) · clear skies" },
      ],
    },
    {
      key: "empty_sec",
      title: "Empty Section",
      lines: [],
    },
    {
      key: "suggestion",
      title: "Suggestions",
      lines: [
        {
          id: "sugg-1",
          text: "Batch errands after 2 pm — saves a second trip",
          actions: [
            { kind: "sugg_yes", label: "Yes" },
            { kind: "sugg_no", label: "Skip" },
          ],
        },
        {
          id: "sugg-2",
          text: "Move water change to Friday (busy Thursday)",
          actions: [
            { kind: "sugg_yes", label: "Yes" },
            { kind: "sugg_no", label: "Skip" },
          ],
        },
      ],
    },
    {
      key: "stale",
      title: "Stale",
      lines: [
        {
          id: "stale-1",
          text: "Call dentist (5 days old)",
          actions: [
            { kind: "stale_keep", label: "Keep" },
            { kind: "stale_tomorrow", label: "Tomorrow" },
            { kind: "stale_delete", label: "Delete" },
          ],
        },
        {
          id: "stale-2",
          text: "Return router – 4 days old",
          actions: [
            { kind: "stale_keep", label: "Keep" },
            { kind: "stale_tomorrow", label: "Tomorrow" },
            { kind: "stale_delete", label: "Delete" },
          ],
        },
        {
          id: "stale-3",
          text: "Old draft <b>x</b> · untouched",
          actions: [
            { kind: "stale_keep", label: "Keep" },
            { kind: "stale_tomorrow", label: "Tomorrow" },
            { kind: "stale_delete", label: "Delete" },
          ],
        },
      ],
    },
    {
      key: "due",
      title: "Due",
      lines: [
        {
          id: "due-1",
          text: "Electric bill $118 — due today",
          flag: "urgent",
          actions: [{ kind: "paid", label: "Mark Paid", value: "118" }],
        },
        {
          id: "due-fail",
          text: "Water bill $45 — triggers mock failure",
          actions: [{ kind: "paid", label: "Mark Paid" }],
        },
        {
          id: "queued-1",
          text: "Internet bill $75 — already queued",
          actions: [{ kind: "paid", label: "Mark Paid" }],
        },
      ],
    },
    {
      key: "ask",
      title: "Ask Me",
      lines: [
        {
          id: "ask-1",
          text: "Northside Market $84.12 — auto-categorized as Shopping",
          flag: "warn",
          actions: [
            { kind: "ask_ok", label: "Looks Right" },
            { kind: "recat", label: "Recategorize" },
          ],
        },
        {
          id: "ask-2",
          text: "Corner Grocer $53.40 · Groceries?",
          actions: [
            { kind: "ask_ok", label: "Looks Right", value: "Groceries" },
            { kind: "recat", label: "Recategorize" },
          ],
        },
      ],
    },
    {
      key: "today",
      title: "Today",
      lines: [
        { id: "done-1", text: "Trash bins out", done: true, actions: [{ kind: "paid", label: "Should Not Show" }] },
        { id: "done-str-1", text: "Clinic appointment confirmed", done: "✓ Fixed in chat" },
        { id: "done-str-2", text: "Permission slip signed", done: "Handled yesterday" },
      ],
    },
  ],
};

async function main() {
  // === PART 1: Core actions, banner, escaping, done/queued, stale ===
  const { card } = mountCard({
    "todo.morning_brief": [{ uid: "b1", summary: "Brief", description: J(sampleBrief) }],
    "todo.brief_replies": [
      { uid: "r1", summary: "Internet bill · Mark Paid", status: "needs_action", description: J({ kind: "paid", ref: "queued-1", value: "", ts: writtenToday }) },
      { uid: "r2", summary: "Completed reply", status: "completed", description: J({ kind: "paid", ref: "due-1", value: "", ts: writtenToday }) },
    ],
  });
  await tick(30);

  const r = card.shadowRoot;

  // 1. Banner assertions (date, shape, weather text fallback, meta, count badge, no stale banner)
  assert.strictEqual(txt(r.querySelector(".banner-date")), "Tuesday, Dec 8");
  assert.strictEqual(txt(r.querySelector(".banner .shape")), sampleBrief.shape);
  assert.strictEqual(txt(r.querySelector(".banner .meta")), "Written 5:52 am · updated 11:46 am");
  assert.strictEqual(r.querySelector(".stale-banner"), null, "Fresh brief should not show stale banner");

  // Weather chip derived from text fallback; weather NOT a tile
  assert.strictEqual(r.querySelector('[data-tile="weather"]'), null, "Weather must not be rendered as a tile");
  assert.strictEqual(r.querySelector(".weather-icon").getAttribute("icon"), "mdi:weather-sunny");
  assert.strictEqual(txt(r.querySelector(".weather-temps")), "High 72°F (22°C) · Low 49°F (9°C)");
  assert.strictEqual(txt(r.querySelector(".weather-sub")), "High 72°F (22°C), low 49°F (9°C) · clear skies");

  // Count badge: ask-1, ask-2, due-1, due-fail, stale-1, stale-2, stale-3, sugg-1, sugg-2 = 9 open (queued-1 excluded, done excluded)
  const badgeBtn = r.querySelector("[data-jump-open]");
  assert.ok(badgeBtn && badgeBtn.tagName === "BUTTON");
  assert.strictEqual(txt(badgeBtn), "9 to answer");

  // Jump button scrolls and highlights first open line (ask-1)
  let scrolledTarget = null;
  const firstOpenEl = r.querySelector('[data-line-id="ask-1"]');
  firstOpenEl.scrollIntoView = function () { scrolledTarget = this; };
  badgeBtn.click();
  await tick();
  assert.strictEqual(scrolledTarget, firstOpenEl, "Jump badge must scroll to first open line");
  assert.ok(firstOpenEl.classList.contains("highlight"), "Jump badge must highlight target line");

  // 2. Needs a Tap sub-headers order (Ask Me, Due, Stale, Suggestions); empty section hidden
  const tapTile = r.querySelector('[data-tile="needs-a-tap"]');
  assert.ok(tapTile, "Needs a Tap tile must render");
  assert.ok(tapTile.classList.contains("tile-full"), "Needs a Tap must be full width");
  assert.ok(tapTile.classList.contains("edge-urgent"), "Needs a Tap has urgent line -> edge-urgent");
  const subTitles = [...tapTile.querySelectorAll(".sub-title")].map(txt);
  assert.deepStrictEqual(subTitles, ["Ask Me", "Due", "Stale", "Suggestions"]);
  assert.strictEqual(r.querySelector('[data-sec-key="empty_sec"]'), null);

  // 3. Flag classes on lines
  const ask1El = r.querySelector('[data-line-id="ask-1"]');
  const due1El = r.querySelector('[data-line-id="due-1"]');
  assert.ok(ask1El.classList.contains("warn"), "ask-1 should have warn class");
  assert.ok(due1El.classList.contains("urgent"), "due-1 should have urgent class");

  // 4. Escaping check
  const stale3El = r.querySelector('[data-line-id="stale-3"]');
  assert.strictEqual(stale3El.querySelector("b"), null, "HTML tags in text must be escaped");
  assert.ok(txt(stale3El).includes("<b>x</b>"));

  // 5. Done (true + string with ✓ + string without ✓) and pre-queued
  const doneEl = r.querySelector('[data-line-id="done-1"]');
  assert.strictEqual(txt(doneEl.querySelector(".chip.done")), "✓ Done");
  assert.strictEqual(doneEl.querySelectorAll("button").length, 0);

  assert.strictEqual(txt(r.querySelector('[data-line-id="done-str-1"] .chip.done')), "✓ Fixed in chat");
  assert.strictEqual(txt(r.querySelector('[data-line-id="done-str-2"] .chip.done')), "✓ Handled yesterday");

  const queuedEl = r.querySelector('[data-line-id="queued-1"]');
  assert.strictEqual(txt(queuedEl.querySelector(".chip.queued")), "✓ Queued");
  assert.strictEqual(queuedEl.querySelectorAll("button").length, 0);

  // Helper to assert last call + toast + queued state
  const expectCall = (expectedData, lineId, shouldQueue = true) => {
    const lastCall = calls[calls.length - 1];
    assert.strictEqual(lastCall.type, "call_service");
    assert.strictEqual(lastCall.domain, "script");
    assert.strictEqual(lastCall.service, "brief_reply");
    assert.strictEqual(lastCall.return_response, true);
    assert.deepStrictEqual({ ...lastCall.service_data }, expectedData);
    assert.strictEqual(toasts[toasts.length - 1], `✓ Queued: ${expectedData.label}`);
    if (lineId && shouldQueue) {
      const el = r.querySelector(`[data-line-id="${lineId}"]`);
      assert.strictEqual(txt(el.querySelector(".chip.queued")), "✓ Queued");
      assert.strictEqual(el.querySelectorAll("button").length, 0);
    }
  };

  // 6. Test recat: open picker -> 3 categories -> Cancel -> open again -> pick Groceries
  const callsBeforeRecat = calls.length;
  r.querySelector('[data-line-id="ask-1"] [data-kind="recat"]').click();
  await tick();
  assert.strictEqual(calls.length, callsBeforeRecat);
  const picker1 = r.querySelector('[data-picker-for="ask-1"]');
  assert.ok(picker1);
  assert.deepStrictEqual([...picker1.querySelectorAll(".pick-btn")].map(txt), ["Household", "Groceries", "Auto"]);
  picker1.querySelector(".cancel-btn").click();
  await tick();
  assert.strictEqual(r.querySelector('[data-picker-for="ask-1"]'), null);
  assert.strictEqual(calls.length, callsBeforeRecat);

  r.querySelector('[data-line-id="ask-1"] [data-kind="recat"]').click();
  await tick();
  [...r.querySelectorAll('[data-picker-for="ask-1"] .pick-btn')].find((b) => txt(b) === "Groceries").click();
  await tick();
  expectCall({ kind: "recat", ref: "ask-1", value: "Groceries", label: "Northside Market $84.12 → Groceries" }, "ask-1");

  // 7. ask_ok
  r.querySelector('[data-line-id="ask-2"] [data-kind="ask_ok"]').click();
  await tick();
  expectCall({ kind: "ask_ok", ref: "ask-2", value: "Groceries", label: "Corner Grocer $53.40 · Looks Right" }, "ask-2");

  // 8. paid (success)
  r.querySelector('[data-line-id="due-1"] [data-kind="paid"]').click();
  await tick();
  expectCall({ kind: "paid", ref: "due-1", value: "118", label: "Electric bill $118 · Mark Paid" }, "due-1");

  // 9. paid (failure)
  const toastsBeforeFail = toasts.length;
  r.querySelector('[data-line-id="due-fail"] [data-kind="paid"]').click();
  await tick();
  assert.strictEqual(toasts.length, toastsBeforeFail + 1);
  assert.strictEqual(toasts[toasts.length - 1], "⚠️ Couldn't queue that: bad ref");
  const failEl = r.querySelector('[data-line-id="due-fail"]');
  assert.strictEqual(failEl.querySelector(".chip.queued"), null);
  assert.strictEqual(failEl.querySelectorAll("button").length, 1);

  // 10. stale_keep, stale_tomorrow, stale_delete
  r.querySelector('[data-line-id="stale-1"] [data-kind="stale_keep"]').click();
  await tick();
  expectCall({ kind: "stale_keep", ref: "stale-1", value: "", label: "Call dentist · Keep" }, "stale-1");

  r.querySelector('[data-line-id="stale-2"] [data-kind="stale_tomorrow"]').click();
  await tick();
  expectCall({ kind: "stale_tomorrow", ref: "stale-2", value: "", label: "Return router · Tomorrow" }, "stale-2");

  r.querySelector('[data-line-id="stale-3"] [data-kind="stale_delete"]').click();
  await tick();
  expectCall({ kind: "stale_delete", ref: "stale-3", value: "", label: "Old draft <b>x</b> · Delete" }, "stale-3");

  // 11. sugg_yes and sugg_no
  r.querySelector('[data-line-id="sugg-1"] [data-kind="sugg_yes"]').click();
  await tick();
  expectCall({ kind: "sugg_yes", ref: "sugg-1", value: "", label: "Batch errands after 2 pm · Yes" }, "sugg-1");

  r.querySelector('[data-line-id="sugg-2"] [data-kind="sugg_no"]').click();
  await tick();
  expectCall({ kind: "sugg_no", ref: "sugg-2", value: "", label: "Move water change to Friday · Skip" }, "sugg-2");

  // Count badge now shows "1 to answer" (only due-fail remains)
  assert.strictEqual(txt(r.querySelector("[data-jump-open]")), "1 to answer");

  // 12. Note box: empty, Send button, Enter key
  const callsBeforeEmpty = calls.length;
  const toastsBeforeEmpty = toasts.length;
  r.getElementById("note-send").click();
  await tick();
  assert.strictEqual(calls.length, callsBeforeEmpty);
  assert.strictEqual(toasts.length, toastsBeforeEmpty + 1);
  assert.strictEqual(toasts[toasts.length - 1], "Type something first");

  r.getElementById("note-input").value = "  Dentist moved to 3 pm  ";
  r.getElementById("note-send").click();
  await tick();
  expectCall({ kind: "note", ref: "", value: "Dentist moved to 3 pm", label: "Dentist moved to 3 pm" }, null, false);
  assert.strictEqual(r.getElementById("note-input").value, "");

  const input2 = r.getElementById("note-input");
  input2.value = "Pick up milk on the way home";
  input2.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await tick();
  expectCall({ kind: "note", ref: "", value: "Pick up milk on the way home", label: "Pick up milk on the way home" }, null, false);
  assert.strictEqual(r.getElementById("note-input").value, "");

  // === PART 2: Full Dashboard Tiles, Grouping, Order, Stats, Collapse, Escaping ===
  const richBrief = {
    v: 1,
    written: writtenToday,
    shape: "Busy <b>day</b> across every tile.",
    categories: ["Dining", "Animals", "Household"],
    sections: [
      {
        key: "weather",
        title: "Weather",
        stats: [
          { label: "High", value: "66°F (19°C)" },
          { label: "Low", value: "44°F (7°C)" },
        ],
        lines: [{ text: "Partly cloudy with light wind <i>note</i>" }],
      },
      // Put sections out of order to verify canonical tile ordering!
      { key: "inbox", title: "Inbox", lines: [{ text: "2 newsletters archived <b>x</b>" }] },
      { key: "applied", title: "Applied from the Page", lines: [{ text: "Marked water bill paid <b>ok</b>" }] },
      { key: "garden", title: "garden notes", lines: [{ text: "Drip line Zone 2 ran <b>15m</b>" }] },
      { key: "heads", title: "Heads Up", lines: [{ text: "Frost possible Thursday <i>brr</i>" }] },
      { key: "needs", title: "Needs You", lines: [{ text: "Sign dental form <b>now</b>", flag: "warn" }] },
      {
        key: "school",
        title: "School",
        lines: [
          { text: "Item 1" },
          { text: "Item 2" },
          { text: "Item 3" },
          { text: "Item 4" },
          { text: "Item 5" },
          { text: "Item 6 collapsed" },
          { id: "sch-open", text: "Item 7 open action — never hidden", actions: [{ kind: "sugg_yes", label: "Ack" }] },
        ],
      },
      { key: "ha", title: "HA", lines: [{ text: "All sensors online <b>ok</b>" }] },
      { key: "peak", title: "Peak", lines: [{ text: "Peak 4–7 pm" }] },
      { key: "truck", title: "Truck", lines: [{ text: "Battery 82%, 245 mi range, plugged in" }] },
      { key: "kitty", title: "Kitty", lines: [{ text: "Feeder ok" }] },
      { key: "overnight", title: "Overnight", lines: [{ text: "Quiet overnight" }] },
      {
        key: "enclosures",
        title: "Enclosures",
        lines: [
          { text: "Bramble cool side low <b>72F</b>", flag: "warn" },
          { text: "Ember warm side on target" },
          { text: "Moss misting urgent", flag: "urgent" },
        ],
      },
      { key: "animals", title: "Animals", lines: [{ text: "Fish room water change Thursday" }] },
      {
        key: "handling",
        title: "No Handling",
        lines: [{ text: "Bramble (fed Tue, ok 7:40 pm), Ember (fed Mon, ok 4:15 pm), Moss (in blue)" }],
      },
      {
        key: "mail",
        title: "Mail",
        lines: [
          { text: "Feeder box A <b>x</b>", status: "out_for_delivery", badge: "frozen" },
          { text: "Cricket order — live crickets in transit" },
          { text: "Bracket order — awaiting pickup" },
          { text: "Label created, shipped yesterday" },
          { text: "Book parcel delivered at front porch" },
          { text: "Mail: nothing important" },
        ],
      },
      {
        key: "purchases",
        title: "Purchases",
        lines: [
          {
            id: "pur-1",
            text: "Corner Bakery $14.50 — Misc <b>b</b>",
            actions: [{ kind: "recat", label: "Recategorize" }],
          },
        ],
      },
      {
        key: "money",
        title: "Money",
        stats: [
          { label: "Spent MTD", value: "$1,420" },
          { label: "Bills Left", value: "$315" },
          { label: "Checking", value: "$4,890" },
          { label: "Fourth Stat", value: "Ignored" },
        ],
        lines: [
          { text: "Groceries on pace <b>ok</b>" },
          {
            id: "mon-recat",
            text: "Maple Hardware $38.45 — Misc",
            actions: [
              { kind: "recat", label: "Recategorize" },
              { kind: "ask_ok", label: "Looks Right" },
            ],
          },
        ],
      },
      {
        key: "leave",
        title: "Leave",
        lines: [{ text: "Leave by 3:27 for soccer pickup on Oak Ave <b>go</b>" }],
      },
      {
        key: "today",
        title: "Today",
        lines: [
          { text: "1:30–2:45 pm — Project review <b>call</b>" },
          { text: "Trash day — bins out" },
          { time: "3:00 pm", text: "Dentist checkup" },
          { text: "4:15 pm Library book drop" },
          { text: "All day — Spirit day" },
        ],
      },
      // All done in Ask Me -> Needs a Tap must be HIDDEN
      {
        key: "ask",
        title: "Ask Me",
        lines: [{ id: "ask-done", text: "Already answered", done: true, actions: [{ kind: "ask_ok", label: "OK" }] }],
      },
    ],
  };

  const { card: cRich, push: pushRich } = mountCard({
    "todo.morning_brief": [{ uid: "br", summary: "Brief", description: J(richBrief) }],
    "todo.brief_replies": [],
  });
  await tick(30);
  const rr = cRich.shadowRoot;

  // Weather chip from stats (icon partly-cloudy)
  assert.strictEqual(rr.querySelector(".weather-icon").getAttribute("icon"), "mdi:weather-partly-cloudy");
  assert.strictEqual(txt(rr.querySelector(".weather-temps")), "High 66°F (19°C) · Low 44°F (7°C)");
  assert.strictEqual(txt(rr.querySelector(".weather-sub")), "Partly cloudy with light wind <i>note</i>");

  // Needs a Tap HIDDEN because its only line is done
  assert.strictEqual(rr.querySelector('[data-tile="needs-a-tap"]'), null, "Needs a Tap must hide when all lines are done");

  // Tile order check (Inbox must be LAST; Applied is NOT a tile)
  const tileIds = [...rr.querySelectorAll(".grid > .tile")].map((el) => el.dataset.tile);
  assert.deepStrictEqual(tileIds, ["today", "money", "mail", "animals", "home", "school", "needs", "heads", "sec-garden", "inbox"]);
  assert.ok(rr.querySelector('[data-tile="inbox"]').classList.contains("tile-compact"));

  // Applied footer above note-box, not a tile
  const appliedFooter = rr.querySelector(".applied-footer");
  const noteBoxRich = rr.querySelector(".note-box");
  assert.ok(appliedFooter, "Applied footer must exist");
  assert.strictEqual(rr.querySelector('[data-tile="applied"]'), null, "Applied must not be a tile");
  assert.ok(appliedFooter.compareDocumentPosition(noteBoxRich) & w.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(txt(appliedFooter).includes("Applied from the Page"));

  // Left-edge classes: Animals has urgent -> edge-urgent; Needs You has warn -> edge-warn; School has none -> edge-accent
  assert.ok(rr.querySelector('[data-tile="animals"]').classList.contains("edge-urgent"));
  assert.ok(rr.querySelector('[data-tile="needs"]').classList.contains("edge-warn"));
  assert.ok(rr.querySelector('[data-tile="school"]').classList.contains("edge-accent"));

  // Today tile: Leave chip + untimed first + parsed times
  const todayTile = rr.querySelector('[data-tile="today"]');
  assert.strictEqual(txt(todayTile.querySelector(".leave-chip")), "Leave by 3:27");
  assert.strictEqual(txt(todayTile.querySelector(".leave-sub")), "Leave by 3:27 for soccer pickup on Oak Ave <b>go</b>");
  const tlRows = [...todayTile.querySelectorAll(".tl-row")];
  assert.strictEqual(tlRows.length, 5);
  assert.ok(tlRows[0].classList.contains("untimed"), "First timeline row must be untimed");
  assert.ok(tlRows[1].classList.contains("untimed"), "Second timeline row must be untimed");
  assert.strictEqual(txt(tlRows[0]), "Trash day — bins out");
  assert.strictEqual(txt(tlRows[1]), "All day — Spirit day");
  assert.strictEqual(txt(tlRows[2].querySelector(".tl-time")), "1:30–2:45 pm");
  assert.strictEqual(txt(tlRows[2].querySelector(".ltext")), "Project review <b>call</b>");
  assert.strictEqual(txt(tlRows[3].querySelector(".tl-time")), "3:00 pm");
  assert.strictEqual(txt(tlRows[3].querySelector(".ltext")), "Dentist checkup");
  assert.strictEqual(txt(tlRows[4].querySelector(".tl-time")), "4:15 pm");
  assert.strictEqual(txt(tlRows[4].querySelector(".ltext")), "Library book drop");

  // Money tile: max 3 stats, regular line only (recat line moved to Yesterday's Purchases)
  const moneyTile = rr.querySelector('[data-tile="money"]');
  const moneyStatVals = [...moneyTile.querySelectorAll(".stat-val")].map(txt);
  assert.deepStrictEqual(moneyStatVals, ["$1,420", "$315", "$4,890"], "Money stats capped at 3");
  assert.strictEqual(moneyTile.querySelectorAll(".lines > .line").length, 1, "Recat money line moved into Purchases");
  const purchToggle = moneyTile.querySelector("[data-purchases-toggle]");
  assert.strictEqual(purchToggle.getAttribute("aria-expanded"), "false", "Purchases collapsed by default");
  assert.ok(txt(purchToggle).includes("Yesterday's Purchases"));
  assert.ok(txt(purchToggle).includes("2"));
  assert.strictEqual(moneyTile.querySelector(".purchases-list"), null);

  // Jump badge counts: pur-1 + mon-recat (inside collapsed Purchases) + sch-open = 3 to answer!
  assert.strictEqual(txt(rr.querySelector("[data-jump-open]")), "3 to answer");

  // Clicking jump expands collapsed Yesterday's Purchases and highlights pur-1!
  rr.querySelector("[data-jump-open]").click();
  await tick();
  assert.strictEqual(rr.querySelector("[data-purchases-toggle]").getAttribute("aria-expanded"), "true", "Jump must expand collapsed Purchases");
  const pur1El = rr.querySelector('[data-line-id="pur-1"]');
  assert.ok(pur1El && pur1El.classList.contains("highlight"), "Jump must highlight first open purchase row");

  // Verify ✏️ recat button in Purchases + other action (Looks Right) on mon-recat
  const purRecatBtn = pur1El.querySelector('[data-kind="recat"]');
  assert.strictEqual(purRecatBtn.getAttribute("aria-label"), "Recategorize");
  assert.strictEqual(txt(purRecatBtn), "✏️");
  purRecatBtn.click();
  await tick();
  const purPicker = rr.querySelector('[data-picker-for="pur-1"]');
  assert.ok(purPicker, "✏️ button must open recat picker");
  [...purPicker.querySelectorAll(".pick-btn")].find((b) => txt(b) === "Dining").click();
  await tick();
  assert.deepStrictEqual({ ...calls[calls.length - 1].service_data }, {
    kind: "recat",
    ref: "pur-1",
    value: "Dining",
    label: "Corner Bakery $14.50 → Dining",
  });
  assert.strictEqual(txt(rr.querySelector('[data-line-id="pur-1"] .chip.queued')), "✓ Queued");

  // mon-recat has both ✏️ and Looks Right button
  const monRecatEl = rr.querySelector('[data-line-id="mon-recat"]');
  assert.ok(monRecatEl.querySelector('[data-kind="recat"]'));
  assert.ok(monRecatEl.querySelector('[data-kind="ask_ok"]'));
  monRecatEl.querySelector('[data-kind="ask_ok"]').click();
  await tick();
  assert.strictEqual(txt(rr.querySelector('[data-line-id="mon-recat"] .chip.queued')), "✓ Queued");

  // Mail & Packages tile: 6 lines -> collapsed to 5 + Show All (6)
  let mailTile = rr.querySelector('[data-tile="mail"]');
  assert.strictEqual(mailTile.querySelectorAll(".line").length, 5);
  assert.strictEqual(txt(mailTile.querySelector("[data-tile-toggle]")), "Show All (6)");
  mailTile.querySelector("[data-tile-toggle]").click();
  await tick();
  mailTile = rr.querySelector('[data-tile="mail"]');
  assert.strictEqual(mailTile.querySelectorAll(".line").length, 6);
  assert.strictEqual(txt(mailTile.querySelector("[data-tile-toggle]")), "Show Less");

  const mailLines = [...mailTile.querySelectorAll(".line")];
  assert.strictEqual(txt(mailLines[0].querySelector(".pkg-chip.pkg-primary")), "Out for Delivery");
  assert.strictEqual(txt(mailLines[0].querySelector(".pkg-badge.badge-frozen")), "Frozen");
  assert.strictEqual(txt(mailLines[1].querySelector(".pkg-chip.pkg-secondary")), "In Transit");
  assert.strictEqual(txt(mailLines[1].querySelector(".pkg-badge.badge-live")), "Live");
  assert.strictEqual(txt(mailLines[2].querySelector(".pkg-chip.pkg-secondary")), "Awaiting Tracking");
  assert.strictEqual(txt(mailLines[3].querySelector(".pkg-chip.pkg-secondary")), "Awaiting Tracking");
  assert.strictEqual(txt(mailLines[4].querySelector(".pkg-chip.pkg-success")), "Delivered");
  assert.strictEqual(mailLines[5].querySelector(".pkg-chip"), null, "Plain mail line must have no status chip");

  // Animals combined tile: sub-headers + derived stats (3, 4:15 pm, 2)
  const animalsTile = rr.querySelector('[data-tile="animals"]');
  assert.deepStrictEqual([...animalsTile.querySelectorAll(".sub-title")].map(txt), ["No Handling", "Animals", "Enclosures"]);
  const animalStats = [...animalsTile.querySelectorAll(".stat")].map((s) => `${txt(s.querySelector(".stat-lbl"))}:${txt(s.querySelector(".stat-val"))}`);
  assert.deepStrictEqual(animalStats, ["No Handling:3", "Next OK:4:15 pm", "Off Target:2"]);

  // Home tile: compact rows in order + derived truck stats with km
  const homeTile = rr.querySelector('[data-tile="home"]');
  assert.deepStrictEqual([...homeTile.querySelectorAll(".home-label")].map(txt), ["Overnight", "Kitty", "Truck", "Peak", "HA"]);
  const homeStats = [...homeTile.querySelectorAll(".stat")].map((s) => `${txt(s.querySelector(".stat-lbl"))}:${txt(s.querySelector(".stat-val"))}`);
  assert.deepStrictEqual(homeStats, ["Battery:82%", "Range:245 mi (394 km)"]);

  // School tile: 7 lines with open button at index 6 -> NEVER hidden when collapsed!
  const schoolTile = rr.querySelector('[data-tile="school"]');
  assert.strictEqual(schoolTile.querySelectorAll(".line").length, 5, "School collapses to 5 lines");
  assert.ok(schoolTile.querySelector('[data-line-id="sch-open"]'), "Open-button line at index 6 must never be collapsed");
  assert.strictEqual(txt(schoolTile.querySelector("[data-tile-toggle]")), "Show All (7)");

  // Expand School -> persists across subscription push
  schoolTile.querySelector("[data-tile-toggle]").click();
  await tick();
  assert.strictEqual(rr.querySelector('[data-tile="school"]').querySelectorAll(".line").length, 7);
  assert.strictEqual(txt(rr.querySelector('[data-tile="school"] [data-tile-toggle]')), "Show Less");

  pushRich("todo.brief_replies", []);
  await tick();
  assert.strictEqual(rr.querySelector('[data-tile="school"]').querySelectorAll(".line").length, 7, "Show All state must persist across re-renders");

  // Answer last open item (sch-open) -> "All answered" chip appears, jump button gone
  rr.querySelector('[data-line-id="sch-open"] [data-kind="sugg_yes"]').click();
  await tick();
  assert.strictEqual(rr.querySelector("[data-jump-open]"), null);
  assert.strictEqual(txt(rr.querySelector(".all-answered")), "All answered");

  // Escaping check across ALL tiles in richBrief: zero <b> or <i> elements anywhere
  assert.strictEqual(rr.querySelector("b"), null, "No unescaped <b> allowed anywhere");
  assert.strictEqual(rr.querySelector("i"), null, "No unescaped <i> allowed anywhere");

  // === PART 3: Leave-only Today tile + weather icon variants + stale/missing checks ===
  const leaveOnlyBrief = {
    v: 1,
    written: writtenToday,
    shape: "Only leave line.",
    categories: [],
    sections: [
      { key: "weather", title: "Weather", lines: [{ text: "Thunderstorms likely, high 60°F (16°C)" }] },
      { key: "leave", title: "Leave", lines: [{ text: "Head out early for rain" }] },
    ],
  };
  const { card: cLeave } = mountCard({
    "todo.morning_brief": [{ uid: "bl", summary: "Brief", description: J(leaveOnlyBrief) }],
    "todo.brief_replies": [],
  });
  await tick(30);
  const rl = cLeave.shadowRoot;
  assert.strictEqual(rl.querySelector(".weather-icon").getAttribute("icon"), "mdi:weather-lightning");
  assert.strictEqual(txt(rl.querySelector(".weather-temps")), "High 60°F (16°C)");
  const leaveTile = rl.querySelector('[data-tile="today"]');
  assert.ok(leaveTile, "Today tile must render when only leave section exists");
  assert.strictEqual(txt(leaveTile.querySelector(".leave-chip")), "Head out early for rain");

  // === PART 4: Explicit stats overrides, Needs a Tap never collapses, extra escaping & weather icons ===
  const overrideBrief = {
    v: 1,
    written: writtenToday,
    shape: "Override checks.",
    categories: [],
    sections: [
      { key: "weather", title: "Weather", lines: [{ text: "Light rain showers expected" }] },
      {
        key: "due",
        title: "Due",
        lines: [
          { id: "t1", text: "Task 1", actions: [{ kind: "paid", label: "Done" }] },
          { id: "t2", text: "Task 2", actions: [{ kind: "paid", label: "Done" }] },
          { id: "t3", text: "Task 3", actions: [{ kind: "paid", label: "Done" }] },
          { id: "t4", text: "Task 4", actions: [{ kind: "paid", label: "Done" }] },
          { id: "t5", text: "Task 5", actions: [{ kind: "paid", label: "Done" }] },
          { id: "t6", text: "Task 6", actions: [{ kind: "paid", label: "Done" }] },
        ],
      },
      {
        key: "today",
        title: "Today",
        lines: [{ time: "<i>1:00 pm</i>", text: "Escaped time", done: "<b>ok</b>" }],
      },
      {
        key: "animals",
        title: "Animals",
        stats: [{ label: "<b>Custom</b>", value: "<i>4</i>" }],
        lines: [{ text: "All good" }],
      },
      {
        key: "truck",
        title: "Truck",
        stats: [{ label: "Charge", value: "95%" }],
        lines: [{ text: "Battery 50%, 100 mi" }],
      },
    ],
  };
  const { card: cOver } = mountCard({
    "todo.morning_brief": [{ uid: "bo", summary: "Brief", description: J(overrideBrief) }],
    "todo.brief_replies": [],
  });
  await tick(30);
  const ro = cOver.shadowRoot;
  assert.strictEqual(ro.querySelector(".weather-icon").getAttribute("icon"), "mdi:weather-rainy");
  // Needs a Tap has 6 lines and never collapses
  const tapOver = ro.querySelector('[data-tile="needs-a-tap"]');
  assert.strictEqual(tapOver.querySelectorAll(".action-card").length, 6, "Needs a Tap must never collapse");
  assert.strictEqual(tapOver.querySelector("[data-tile-toggle]"), null);
  // Explicit stats override derived stats and are escaped
  assert.strictEqual(txt(ro.querySelector('[data-tile="animals"] .stat-lbl')), "<b>Custom</b>");
  assert.strictEqual(txt(ro.querySelector('[data-tile="animals"] .stat-val')), "<i>4</i>");
  assert.strictEqual(txt(ro.querySelector('[data-tile="home"] .stat-lbl')), "Charge");
  assert.strictEqual(txt(ro.querySelector('[data-tile="home"] .stat-val')), "95%");
  // String done and time are escaped
  assert.strictEqual(txt(ro.querySelector('[data-tile="today"] .tl-time')), "<i>1:00 pm</i>");
  assert.strictEqual(txt(ro.querySelector('[data-tile="today"] .chip.done')), "✓ <b>ok</b>");
  assert.strictEqual(ro.querySelector("b"), null);
  assert.strictEqual(ro.querySelector("i"), null);

  // Stale banner checks (yesterday, null, now) + missing / bad JSON
  const yesterdayIso = new RealDate(mockNowMs - 30 * 3600 * 1000).toISOString();
  const { card: card2, push: push2 } = mountCard({
    "todo.morning_brief": [
      { uid: "b2", summary: "Brief", description: J({ v: 1, written: yesterdayIso, shape: "Yesterday brief", categories: [], sections: [] }) },
    ],
    "todo.brief_replies": [],
  });
  await tick(30);
  const r2 = card2.shadowRoot;
  let banner = r2.querySelector(".stale-banner");
  assert.ok(banner && txt(banner).includes("The Morning Brief Didn't Run Today") && txt(banner).includes("Last written "));

  push2("todo.morning_brief", [
    { uid: "b2", summary: "Brief", description: J({ v: 1, written: null, shape: "", categories: [], sections: [] }) },
  ]);
  await tick();
  banner = r2.querySelector(".stale-banner");
  assert.ok(banner && txt(banner).includes("The Morning Brief Didn't Run Today") && txt(banner).includes("It has never run."));

  push2("todo.morning_brief", [
    { uid: "b2", summary: "Brief", description: J({ v: 1, written: new RealDate(mockNowMs).toISOString(), shape: "Fresh brief", categories: [], sections: [] }) },
  ]);
  await tick();
  assert.strictEqual(r2.querySelector(".stale-banner"), null);

  push2("todo.morning_brief", [{ uid: "other", summary: "Something Else", description: "{}" }]);
  await tick();
  assert.strictEqual(txt(r2.querySelector("ha-card")), "No brief yet.");

  push2("todo.morning_brief", [{ uid: "b2", summary: "Brief", description: "{not valid json" }]);
  await tick();
  assert.strictEqual(txt(r2.querySelector("ha-card")), "No brief yet.");

  // Clean up cards so any highlight timers clear
  [card, cRich, cLeave, cOver, card2].forEach((c) => c.remove());
  console.log("TEST7 PASSED. TOTAL CALLS:", calls.length, "TOTAL TOASTS:", toasts.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
