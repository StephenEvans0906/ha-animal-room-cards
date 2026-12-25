const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

const RealDate = w.Date;
let mockNowMs = new RealDate(2026, 11, 6, 9, 0, 0).getTime(); // Sun Dec 6, 2026 9:00 am local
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
const localIso = (y, m, d, hh = 7, mm = 0) => new RealDate(y, m - 1, d, hh, mm, 0).toISOString();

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
        if (m.service_data && m.service_data.ref === "w-fail") {
          return { response: { ok: false, error: "weekly fail" } };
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

function makeDaily(writtenIso) {
  return {
    v: 1,
    written: writtenIso,
    shape: "Daily overview sentence.",
    categories: ["Household", "Groceries", "Auto"],
    sections: [
      {
        key: "weather",
        title: "Weather",
        lines: [{ text: "High 70°F (21°C)" }],
      },
      {
        key: "today",
        title: "Today",
        lines: [{ text: "9:00 am — Morning sync" }],
      },
      {
        key: "inbox",
        title: "Inbox",
        lines: [{ text: "2 newsletters archived" }],
      },
      {
        key: "applied",
        title: "Applied from the Page",
        lines: [{ text: "Applied yesterday's taps" }],
      },
    ],
  };
}

function makeWeekly(writtenIso, overrides = {}) {
  return {
    v: 1,
    written: writtenIso,
    updated: null,
    shape: "Steady week ahead with two renewals and a school event.",
    categories: ["Subscriptions", "School", "Travel"],
    sections: [
      {
        key: "flagged",
        title: "Flagged",
        lines: [
          {
            id: "w-paid-1",
            text: "Car registration $142 — due Friday",
            flag: "urgent",
            actions: [{ kind: "paid", label: "Mark Paid", value: "142" }],
          },
          {
            id: "w-fail",
            text: "Mock failure line — retries cleanly",
            actions: [{ kind: "paid", label: "Mark Paid" }],
          },
        ],
      },
      {
        key: "week",
        title: "Week Ahead",
        lines: [
          { text: "Cooler midweek, highs around 64°F (18°C)" },
          { id: "w-done-1", text: "Completed weekly chore", done: true, actions: [{ kind: "paid", label: "Hidden" }] },
          { id: "w-queued-1", text: "Pre-queued weekly item", actions: [{ kind: "paid", label: "Mark Paid" }] },
        ],
      },
      {
        key: "empty_sec",
        title: "Empty Section",
        lines: [],
      },
      {
        key: "stale",
        title: "Stale",
        lines: [
          {
            id: "w-stale-1",
            text: "Organize garage shelf (10 days old)",
            actions: [
              { kind: "stale_keep", label: "Keep" },
              { kind: "stale_tomorrow", label: "Tomorrow" },
              { kind: "stale_delete", label: "Delete" },
            ],
          },
          {
            id: "w-stale-2",
            text: "Donate old books — 12 days old",
            actions: [
              { kind: "stale_keep", label: "Keep" },
              { kind: "stale_tomorrow", label: "Tomorrow" },
              { kind: "stale_delete", label: "Delete" },
            ],
          },
          {
            id: "w-stale-3",
            text: "Clean attic · 20 days old",
            actions: [
              { kind: "stale_keep", label: "Keep" },
              { kind: "stale_tomorrow", label: "Tomorrow" },
              { kind: "stale_delete", label: "Delete" },
            ],
          },
        ],
      },
      {
        key: "ask",
        title: "Ask Me",
        lines: [
          {
            id: "w-ask-1",
            text: "Cloud storage $9.99 — auto-categorized as Misc",
            flag: "warn",
            actions: [
              { kind: "ask_ok", label: "Looks Right" },
              { kind: "recat", label: "Recategorize" },
            ],
          },
          {
            id: "w-ask-2",
            text: "Field trip fee $25 · School?",
            actions: [
              { kind: "ask_ok", label: "Looks Right", value: "School" },
              { kind: "recat", label: "Recategorize" },
            ],
          },
        ],
      },
      {
        key: "renewals",
        title: "Renewals",
        lines: [
          {
            id: "w-sugg-1",
            text: "Streaming plan renews Dec 14 — pause for winter?",
            actions: [
              { kind: "sugg_yes", label: "Yes" },
              { kind: "sugg_no", label: "Skip" },
            ],
          },
          {
            id: "w-sugg-2",
            text: "Magazine renewal $30 (annual)",
            actions: [
              { kind: "sugg_yes", label: "Yes" },
              { kind: "sugg_no", label: "Skip" },
            ],
          },
        ],
      },
      {
        key: "applied",
        title: "Applied",
        lines: [{ text: "Auto-archived 14 receipts" }],
      },
    ],
    ...overrides,
  };
}

async function main() {
  const mounted = [];

  // 1. Sunday (Dec 6, 2026) with Weekly written yesterday (Sat Dec 5) -> EXPANDED and ABOVE daily tile grid
  mockNowMs = new RealDate(2026, 11, 6, 9, 0, 0).getTime(); // Sun Dec 6 2026
  const sunDaily = makeDaily(localIso(2026, 12, 6, 5, 30));
  const satWeekly = makeWeekly(localIso(2026, 12, 5, 18, 0), {
    updated: localIso(2026, 12, 6, 8, 15),
  });

  const { card: c1 } = mountCard({
    "todo.morning_brief": [
      { uid: "b1", summary: "Brief", description: J(sunDaily) },
      { uid: "w1", summary: "Weekly", description: J(satWeekly) },
    ],
    "todo.brief_replies": [
      { uid: "r1", summary: "Pre-queued", status: "needs_action", description: J({ kind: "paid", ref: "w-queued-1", value: "", ts: localIso(2026, 12, 6, 8, 0) }) },
      { uid: "r2", summary: "Completed", status: "completed", description: J({ kind: "paid", ref: "w-paid-1", value: "", ts: localIso(2026, 12, 6, 8, 0) }) },
    ],
  });
  mounted.push(c1);
  await tick(30);

  const r1 = c1.shadowRoot;
  const wb1 = r1.querySelector(".weekly-block");
  assert.ok(wb1, "Weekly tile must render on Sunday");
  assert.ok(wb1.classList.contains("tile") && wb1.classList.contains("tile-full"), "Weekly must be a full-width tile");
  assert.ok(wb1.classList.contains("expanded"), "Weekly must be expanded on Sunday");
  assert.ok(wb1.classList.contains("edge-urgent"), "Weekly has urgent line -> edge-urgent");
  assert.strictEqual(wb1.dataset.weeklyPos, "above", "Weekly must be placed above daily grid on Sunday");
  assert.strictEqual(wb1.querySelector("[data-weekly-toggle]"), null, "Prominent Sunday Weekly has no collapse toggle");
  assert.strictEqual(wb1.querySelector("ha-icon").getAttribute("icon"), "mdi:calendar-week");

  // Verify DOM order: Banner -> Weekly tile -> daily .grid
  const banner1 = r1.querySelector(".banner");
  const grid1 = r1.querySelector(".grid");
  assert.ok(banner1.compareDocumentPosition(wb1) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Weekly comes after top banner");
  assert.ok(wb1.compareDocumentPosition(grid1) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Weekly comes above daily tile grid on Sunday");

  // Verify Weekly header text
  assert.strictEqual(txt(wb1.querySelector(".weekly-title")), "This Week");
  assert.strictEqual(txt(wb1.querySelector(".weekly-head .meta")), "Written Sat Dec 5 · updated 8:15 am");
  assert.strictEqual(txt(wb1.querySelector(".weekly-head .shape")), satWeekly.shape);

  // Verify Weekly section order is preserved in JSON order and empty section hidden
  const wSecTitles = [...wb1.querySelectorAll(".sub-title")].map(txt);
  assert.deepStrictEqual(wSecTitles, ["Flagged", "Week Ahead", "Stale", "Ask Me", "Renewals", "Applied"]);

  // Verify flag classes, done chip, and pre-queued chip
  assert.ok(wb1.querySelector('[data-line-id="w-paid-1"]').classList.contains("urgent"));
  assert.ok(wb1.querySelector('[data-line-id="w-ask-1"]').classList.contains("warn"));
  const wDoneEl = wb1.querySelector('[data-line-id="w-done-1"]');
  assert.strictEqual(txt(wDoneEl.querySelector(".chip.done")), "✓ Done");
  assert.strictEqual(wDoneEl.querySelectorAll("button").length, 0);
  const wQueuedEl = wb1.querySelector('[data-line-id="w-queued-1"]');
  assert.strictEqual(txt(wQueuedEl.querySelector(".chip.queued")), "✓ Queued");
  assert.strictEqual(wQueuedEl.querySelectorAll("button").length, 0);

  // Helper to verify last call + toast + queued chip inside wb1
  const expectWeeklyCall = (expectedData, lineId) => {
    const lastCall = calls[calls.length - 1];
    assert.strictEqual(lastCall.type, "call_service");
    assert.strictEqual(lastCall.domain, "script");
    assert.strictEqual(lastCall.service, "brief_reply");
    assert.strictEqual(lastCall.return_response, true);
    assert.deepStrictEqual({ ...lastCall.service_data }, expectedData);
    assert.strictEqual(toasts[toasts.length - 1], `✓ Queued: ${expectedData.label}`);
    if (lineId) {
      const el = r1.querySelector(`.weekly-block [data-line-id="${lineId}"]`);
      assert.strictEqual(txt(el.querySelector(".chip.queued")), "✓ Queued");
      assert.strictEqual(el.querySelectorAll("button").length, 0);
    }
  };

  // Test every Weekly button kind
  const callsBeforeRecat = calls.length;
  r1.querySelector('.weekly-block [data-line-id="w-ask-1"] [data-kind="recat"]').click();
  await tick();
  assert.strictEqual(calls.length, callsBeforeRecat);
  const wPicker = r1.querySelector('.weekly-block [data-line-id="w-ask-1"] .picker');
  assert.ok(wPicker);
  assert.deepStrictEqual([...wPicker.querySelectorAll(".pick-btn")].map(txt), ["Subscriptions", "School", "Travel"]);
  [...wPicker.querySelectorAll(".pick-btn")].find((b) => txt(b) === "School").click();
  await tick();
  expectWeeklyCall({ kind: "recat", ref: "w-ask-1", value: "School", label: "Cloud storage $9.99 → School" }, "w-ask-1");

  r1.querySelector('.weekly-block [data-line-id="w-ask-2"] [data-kind="ask_ok"]').click();
  await tick();
  expectWeeklyCall({ kind: "ask_ok", ref: "w-ask-2", value: "School", label: "Field trip fee $25 · Looks Right" }, "w-ask-2");

  r1.querySelector('.weekly-block [data-line-id="w-paid-1"] [data-kind="paid"]').click();
  await tick();
  expectWeeklyCall({ kind: "paid", ref: "w-paid-1", value: "142", label: "Car registration $142 · Mark Paid" }, "w-paid-1");

  const toastsBeforeFail = toasts.length;
  r1.querySelector('.weekly-block [data-line-id="w-fail"] [data-kind="paid"]').click();
  await tick();
  assert.strictEqual(toasts.length, toastsBeforeFail + 1);
  assert.strictEqual(toasts[toasts.length - 1], "⚠️ Couldn't queue that: weekly fail");
  assert.strictEqual(r1.querySelector('.weekly-block [data-line-id="w-fail"] .chip.queued'), null);

  r1.querySelector('.weekly-block [data-line-id="w-stale-1"] [data-kind="stale_keep"]').click();
  await tick();
  expectWeeklyCall({ kind: "stale_keep", ref: "w-stale-1", value: "", label: "Organize garage shelf · Keep" }, "w-stale-1");

  r1.querySelector('.weekly-block [data-line-id="w-stale-2"] [data-kind="stale_tomorrow"]').click();
  await tick();
  expectWeeklyCall({ kind: "stale_tomorrow", ref: "w-stale-2", value: "", label: "Donate old books · Tomorrow" }, "w-stale-2");

  r1.querySelector('.weekly-block [data-line-id="w-stale-3"] [data-kind="stale_delete"]').click();
  await tick();
  expectWeeklyCall({ kind: "stale_delete", ref: "w-stale-3", value: "", label: "Clean attic · Delete" }, "w-stale-3");

  r1.querySelector('.weekly-block [data-line-id="w-sugg-1"] [data-kind="sugg_yes"]').click();
  await tick();
  expectWeeklyCall({ kind: "sugg_yes", ref: "w-sugg-1", value: "", label: "Streaming plan renews Dec 14 · Yes" }, "w-sugg-1");

  r1.querySelector('.weekly-block [data-line-id="w-sugg-2"] [data-kind="sugg_no"]').click();
  await tick();
  expectWeeklyCall({ kind: "sugg_no", ref: "w-sugg-2", value: "", label: "Magazine renewal $30 · Skip" }, "w-sugg-2");

  // 2. Non-Sunday (Tuesday Dec 8) when Weekly.written is TODAY -> COLLAPSED and BELOW daily grid
  mockNowMs = new RealDate(2026, 11, 8, 10, 0, 0).getTime(); // Tue Dec 8 2026
  const tueDaily = makeDaily(localIso(2026, 12, 8, 5, 30));
  const tueWeekly = makeWeekly(localIso(2026, 12, 8, 6, 15));
  const { card: c2 } = mountCard({
    "todo.morning_brief": [
      { uid: "b2", summary: "Brief", description: J(tueDaily) },
      { uid: "w2", summary: "Weekly", description: J(tueWeekly) },
    ],
    "todo.brief_replies": [],
  });
  mounted.push(c2);
  await tick(30);

  const r2 = c2.shadowRoot;
  const wb2 = r2.querySelector(".weekly-block");
  assert.ok(wb2 && wb2.classList.contains("collapsed"));
  assert.strictEqual(wb2.dataset.weeklyPos, "below");
  assert.ok(r2.querySelector(".grid").compareDocumentPosition(wb2) & w.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(txt(wb2.querySelector("[data-weekly-toggle]")).startsWith("This Week · Written Tue Dec 8 · "));

  // 3. Another day (Wednesday Dec 9, Weekly written Mon Dec 7) -> COLLAPSED and BELOW daily grid, BEFORE Applied footer
  mockNowMs = new RealDate(2026, 11, 9, 10, 0, 0).getTime(); // Wed Dec 9 2026
  const wedDaily = makeDaily(localIso(2026, 12, 9, 5, 30));
  const monWeekly = makeWeekly(localIso(2026, 12, 7, 7, 0));
  const { card: c3, push: push3 } = mountCard({
    "todo.morning_brief": [
      { uid: "b3", summary: "Brief", description: J(wedDaily) },
      { uid: "w3", summary: "Weekly", description: J(monWeekly) },
    ],
    "todo.brief_replies": [
      { uid: "r3", summary: "Queued", status: "needs_action", description: J({ kind: "paid", ref: "w-queued-1", value: "", ts: localIso(2026, 12, 7, 8, 0) }) },
    ],
  });
  mounted.push(c3);
  await tick(30);

  const r3 = c3.shadowRoot;
  let wb3 = r3.querySelector(".weekly-block");
  assert.ok(wb3 && wb3.classList.contains("collapsed"));
  assert.strictEqual(wb3.dataset.weeklyPos, "below");

  // Verify DOM order: daily .grid < .inbox-footer < weekly-block < .applied-footer < .note-box
  const grid3 = r3.querySelector(".grid");
  const inbox3 = r3.querySelector(".inbox-footer");
  const applied3 = r3.querySelector(".applied-footer");
  const noteBox3 = r3.querySelector(".note-box");
  assert.strictEqual(r3.querySelector('[data-tile="inbox"]'), null, "Inbox must not be a tile");
  assert.ok(inbox3, "Inbox footer must exist");
  assert.ok(grid3.compareDocumentPosition(wb3) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Weekly must come after daily grid");
  assert.ok(inbox3.compareDocumentPosition(wb3) & w.Node.DOCUMENT_POSITION_FOLLOWING, "the inbox note belongs with today, above Weekly");
  assert.ok(wb3.querySelectorAll(".weekly-left .line").length === 5 && wb3.querySelector(".weekly-left .act"), "closed, it still shows what is open, with its buttons");
  assert.ok(inbox3.compareDocumentPosition(applied3) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Inbox footer must come before Applied footer");
  assert.ok(applied3.compareDocumentPosition(noteBox3) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Applied footer must come before note box");
  assert.strictEqual(txt(r3.querySelector(".weather-temps")), "High 70°F");
  assert.strictEqual(r3.querySelector(".weather-sub"), null);

  // Top banner "<n> to answer" counts the 9 open lines inside collapsed Weekly!
  assert.strictEqual(txt(r3.querySelector("[data-jump-week]")), "9 In This Week");

  // Verify collapsed button semantics and "<n> open" count
  const toggleBtn = wb3.querySelector("[data-weekly-toggle]");
  assert.strictEqual(toggleBtn.tagName, "BUTTON");
  assert.strictEqual(toggleBtn.getAttribute("aria-expanded"), "false");
  assert.strictEqual(txt(toggleBtn), "This Week · Written Mon Dec 7 · 9 Open");
  assert.strictEqual(wb3.querySelector(".sub-sec"), null);

  // Clicking top banner "9 to answer" expands collapsed Weekly and highlights w-paid-1!
  r3.querySelector("[data-jump-week]").click();
  await tick();
  wb3 = r3.querySelector(".weekly-block");
  assert.ok(wb3.classList.contains("expanded"), "Jump badge must expand collapsed Weekly tile");
  assert.ok(wb3.querySelector('[data-line-id="w-paid-1"]').classList.contains("highlight"), "Jump badge must highlight first Weekly open line");

  // Collapse back, then test manual toggle
  wb3.querySelector("[data-weekly-toggle]").click();
  await tick();
  wb3 = r3.querySelector(".weekly-block");
  assert.ok(wb3.classList.contains("collapsed"));

  wb3.querySelector("[data-weekly-toggle]").click();
  await tick();
  wb3 = r3.querySelector(".weekly-block");
  assert.ok(wb3.classList.contains("expanded"));
  const collapseBtn = wb3.querySelector("[data-weekly-toggle]");
  assert.ok(collapseBtn && collapseBtn.tagName === "BUTTON");
  assert.strictEqual(txt(collapseBtn), "Collapse");
  assert.strictEqual(collapseBtn.getAttribute("aria-expanded"), "true");
  assert.ok(wb3.querySelectorAll(".sub-sec").length > 0);

  // Subscription update must NOT reset user's expanded toggle
  push3("todo.brief_replies", [
    { uid: "r3", summary: "Queued", status: "needs_action", description: J({ kind: "paid", ref: "w-queued-1", value: "", ts: localIso(2026, 12, 7, 8, 0) }) },
    { uid: "r4", summary: "Queued 2", status: "needs_action", description: J({ kind: "paid", ref: "w-paid-1", value: "", ts: localIso(2026, 12, 9, 10, 5) }) },
  ]);
  await tick();
  wb3 = r3.querySelector(".weekly-block");
  assert.ok(wb3.classList.contains("expanded"));

  // Tap Collapse -> reflects decremented count (8 open)
  wb3.querySelector("[data-weekly-toggle]").click();
  await tick();
  wb3 = r3.querySelector(".weekly-block");
  assert.ok(wb3.classList.contains("collapsed"));
  assert.strictEqual(txt(wb3.querySelector("[data-weekly-toggle]")), "This Week · Written Mon Dec 7 · 8 Open");

  // Test "Nothing open" when 0 open lines remain
  const zeroOpenWeekly = {
    v: 1,
    written: localIso(2026, 12, 7, 7, 0),
    shape: "All clear.",
    categories: [],
    sections: [
      {
        key: "reset",
        title: "Reset",
        lines: [
          { text: "Info only" },
          { id: "w-done-only", text: "Finished", done: true, actions: [{ kind: "paid", label: "Paid" }] },
          { id: "w-queued-1", text: "Already queued", actions: [{ kind: "paid", label: "Paid" }] },
        ],
      },
    ],
  };
  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(wedDaily) },
    { uid: "w3", summary: "Weekly", description: J(zeroOpenWeekly) },
  ]);
  await tick();
  assert.strictEqual(txt(r3.querySelector(".weekly-block [data-weekly-toggle]")), "This Week · Written Mon Dec 7 · Nothing Open");
  assert.strictEqual(txt(r3.querySelector(".all-answered")), "All Answered", "All answered shows when Weekly open = 0 and daily needs = 0");

  // Combined Weekly open + Daily needs badge check: both show together, and All answered hidden
  const wedDailyWithNeeds = {
    ...wedDaily,
    sections: [...wedDaily.sections, { key: "needs", title: "Needs You", lines: [{ text: "Approve camp form" }] }],
  };
  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(wedDailyWithNeeds) },
    { uid: "w3", summary: "Weekly", description: J(monWeekly) },
  ]);
  await tick();
  assert.strictEqual(txt(r3.querySelector("[data-jump-week]")), "8 In This Week");
  assert.strictEqual(txt(r3.querySelector("[data-jump-needs]")), "1 Needs You");
  assert.strictEqual(r3.querySelector(".all-answered"), null);

  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(wedDailyWithNeeds) },
    { uid: "w3", summary: "Weekly", description: J(zeroOpenWeekly) },
  ]);
  await tick();
  assert.strictEqual(r3.querySelector("[data-jump-open]"), null); assert.strictEqual(r3.querySelector("[data-jump-week]"), null);
  assert.strictEqual(txt(r3.querySelector("[data-jump-needs]")), "1 Needs You");
  assert.strictEqual(r3.querySelector(".all-answered"), null, "All answered must stay hidden while daily needs > 0");

  // 4. Visibility rules: hidden when written is null, unparseable, or 9 days old; visible at 8 days old
  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(wedDaily) },
    { uid: "w3", summary: "Weekly", description: J({ ...zeroOpenWeekly, written: null }) },
  ]);
  await tick();
  assert.strictEqual(r3.querySelector(".weekly-block"), null);

  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(wedDaily) },
    { uid: "w3", summary: "Weekly", description: J({ ...zeroOpenWeekly, written: "not-a-date" }) },
  ]);
  await tick();
  assert.strictEqual(r3.querySelector(".weekly-block"), null);

  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(wedDaily) },
    { uid: "w3", summary: "Weekly", description: J({ ...zeroOpenWeekly, written: localIso(2026, 11, 30, 9, 0) }) },
  ]);
  await tick();
  assert.strictEqual(r3.querySelector(".weekly-block"), null);

  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(wedDaily) },
    { uid: "w3", summary: "Weekly", description: J({ ...zeroOpenWeekly, written: localIso(2026, 12, 1, 10, 0) }) },
  ]);
  await tick();
  assert.ok(r3.querySelector(".weekly-block"));

  // 5. Fallback categories (Weekly categories empty -> uses daily categories)
  mockNowMs = new RealDate(2026, 11, 6, 9, 0, 0).getTime(); // Sunday
  const fallbackWeekly = {
    v: 1,
    written: localIso(2026, 12, 6, 6, 0),
    shape: "Fallback category check.",
    categories: [],
    sections: [
      {
        key: "ask",
        title: "Ask Me",
        lines: [
          {
            id: "w-fb-1",
            text: "Hardware store $32 — check category",
            actions: [{ kind: "recat", label: "Recategorize" }],
          },
        ],
      },
    ],
  };
  const { card: c4 } = mountCard({
    "todo.morning_brief": [
      { uid: "b4", summary: "Brief", description: J(sunDaily) },
      { uid: "w4", summary: "Weekly", description: J(fallbackWeekly) },
    ],
    "todo.brief_replies": [],
  });
  mounted.push(c4);
  await tick(30);
  const r4 = c4.shadowRoot;
  r4.querySelector('.weekly-block [data-line-id="w-fb-1"] [data-kind="recat"]').click();
  await tick();
  const fbCats = [...r4.querySelectorAll('.weekly-block [data-line-id="w-fb-1"] .pick-btn')].map(txt);
  assert.deepStrictEqual(fbCats, ["Household", "Groceries", "Auto"]);

  // 6. No key collisions between a daily line and a weekly line WITHOUT ids + escaping check
  const noIdDaily = {
    v: 1,
    written: localIso(2026, 12, 6, 5, 30),
    shape: "Daily no-id test.",
    categories: ["DailyCat"],
    sections: [
      {
        key: "ask",
        title: "Ask Me",
        lines: [
          {
            text: "Daily line without id",
            actions: [
              { kind: "ask_ok", label: "Looks Right" },
              { kind: "recat", label: "Recategorize" },
            ],
          },
        ],
      },
    ],
  };
  const noIdWeekly = {
    v: 1,
    written: localIso(2026, 12, 6, 6, 0),
    shape: "Weekly <b>shape</b> <img src=x onerror=alert(1)>",
    categories: ["Weekly<b>Cat</b>"],
    sections: [
      {
        key: "ask",
        title: "Ask <i>Title</i>",
        lines: [
          {
            text: "Weekly line <b>no id</b>",
            actions: [
              { kind: "ask_ok", label: "Looks <b>Right</b>" },
              { kind: "recat", label: "Recategorize" },
            ],
          },
        ],
      },
    ],
  };
  const { card: c5 } = mountCard({
    "todo.morning_brief": [
      { uid: "b5", summary: "Brief", description: J(noIdDaily) },
      { uid: "w5", summary: "Weekly", description: J(noIdWeekly) },
    ],
    "todo.brief_replies": [],
  });
  mounted.push(c5);
  await tick(30);
  const r5 = c5.shadowRoot;

  const wb5 = r5.querySelector(".weekly-block");
  assert.strictEqual(wb5.querySelector("b"), null);
  assert.strictEqual(wb5.querySelector("i"), null);
  assert.strictEqual(wb5.querySelector("img"), null);
  assert.ok(txt(wb5.querySelector(".shape")).includes("<b>shape</b>"));
  assert.ok(txt(wb5.querySelector(".sub-title")).includes("<i>Title</i>"));
  assert.ok(txt(wb5.querySelector(".ltext")).includes("<b>no id</b>"));

  // Open recat on daily no-id line -> weekly no-id line must NOT open picker
  r5.querySelector('.grid [data-kind="recat"]').click();
  await tick();
  assert.ok(r5.querySelector(".grid .picker"), "Daily picker should open");
  assert.strictEqual(r5.querySelector(".weekly-block .picker"), null, "Weekly picker must NOT open");

  // Click ask_ok on daily no-id line -> daily queues, weekly still has its buttons
  r5.querySelector('.grid [data-kind="ask_ok"]').click();
  await tick();
  assert.strictEqual(txt(r5.querySelector(".grid .chip.queued")), "✓ Queued");
  assert.strictEqual(r5.querySelector(".weekly-block .chip.queued"), null);
  assert.strictEqual(r5.querySelectorAll(".weekly-block .line button").length, 2);

  // Open recat on weekly no-id line -> verify escaped category text and pick it
  r5.querySelector('.weekly-block [data-kind="recat"]').click();
  await tick();
  assert.strictEqual(r5.querySelector(".weekly-block .picker b"), null);
  assert.strictEqual(txt(r5.querySelector(".weekly-block .picker .pick-btn")), "Weekly<b>Cat</b>");
  r5.querySelector(".weekly-block .picker .pick-btn").click();
  await tick();
  assert.strictEqual(txt(r5.querySelector(".weekly-block .chip.queued")), "✓ Queued");
  assert.strictEqual(calls[calls.length - 1].service_data.ref, "");
  assert.strictEqual(calls[calls.length - 1].service_data.value, "Weekly<b>Cat</b>");

  // 7. Missing daily "Brief" item while "Weekly" is valid -> still show Weekly + "No brief yet."
  const { card: c6 } = mountCard({
    "todo.morning_brief": [
      { uid: "w6", summary: "Weekly", description: J(satWeekly) },
    ],
    "todo.brief_replies": [],
  });
  mounted.push(c6);
  await tick(30);
  const r6 = c6.shadowRoot;
  assert.ok(r6.querySelector(".weekly-block"));
  assert.strictEqual(txt(r6.querySelector(".empty")), "No brief yet.");
  r6.querySelector('.weekly-block [data-line-id="w-paid-1"] [data-kind="paid"]').click();
  await tick();
  assert.strictEqual(txt(r6.querySelector('.weekly-block [data-line-id="w-paid-1"] .chip.queued')), "✓ Queued");

  mounted.forEach((c) => c.remove());
  console.log("WEEKLY TESTS PASSED. CALLS:", calls.length, "TOASTS:", toasts.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
