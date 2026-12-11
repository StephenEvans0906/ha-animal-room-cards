// Morning Brief card: Weekly Sunday-only Phoenix prominence and Monthly ("This Month") tile.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

const RealDate = w.Date;
let mockNowMs = Date.parse("2026-12-06T17:00:00Z"); // Sun Dec 6, 2026 10:00 AM Phoenix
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

const calls = [];
const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

function mountCard(initialData = {}, { rejectFail = false } = {}) {
  const subs = {};
  const data = {
    "todo.morning_brief": [],
    "todo.brief_replies": [],
    "todo.reptiles": [],
    "todo.packages": [],
    "todo.kids_school": [],
    "todo.for_claude": [],
    ...initialData,
  };
  const hass = {
    states: {},
    user: { name: "Test" },
    callService: async () => ({ response: { lines: {} } }),
    connection: {
      subscribeMessage: (cb, msg) => {
        subs[msg.entity_id] = cb;
        setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
        return Promise.resolve(() => { delete subs[msg.entity_id]; });
      },
      sendMessagePromise: async (payload) => {
        calls.push(payload);
        if (rejectFail && payload.service_data && payload.service_data.ref === "m-fail") {
          throw new Error("network down");
        }
        return { response: { ok: true } };
      },
    },
  };
  const card = w.document.createElement("morning-brief-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  card.hass = hass;
  const push = (entityId, items) => {
    data[entityId] = items;
    if (subs[entityId]) subs[entityId]({ items });
  };
  return { card, push };
}

function makeDaily(written) {
  return {
    v: 1,
    written,
    shape: "Steady day.",
    categories: ["Household", "Groceries"],
    sections: [
      { key: "today", title: "Today", lines: [{ text: "Normal errand" }] },
    ],
  };
}

async function main() {
  const mounted = [];

  // (a) Weekly written null -> no weekly tile; Monthly written null -> no monthly tile
  mockNowMs = Date.parse("2026-12-06T17:00:00Z"); // Sun Dec 6 Phoenix
  const { card: c1, push: push1 } = mountCard({
    "todo.morning_brief": [
      { uid: "b1", summary: "Brief", description: J(makeDaily("2026-12-06T13:00:00Z")) },
      { uid: "w1", summary: "Weekly", description: J({ v: 1, written: null, shape: "x", categories: [], sections: [{ key: "week", title: "Week", lines: [{ text: "Line" }] }] }) },
      { uid: "m1", summary: "Monthly", description: J({ v: 1, written: null, shape: "y", categories: [], sections: [{ key: "debt", title: "Debt", lines: [{ text: "Line" }] }] }) },
    ],
  });
  mounted.push(c1);
  await tick(35);
  const r1 = c1.shadowRoot;
  assert.strictEqual(r1.querySelector('[data-tile="weekly"]'), null, "Weekly written null -> no weekly tile");
  assert.strictEqual(r1.querySelector('[data-tile="monthly"]'), null, "Monthly written null -> no monthly tile");

  // (b) & (c) Weekly on Sunday -> expanded above grid; arbitrary section keys (week, overdue, money) + warn + action button
  const sunWeekly = {
    v: 1,
    written: "2026-12-06T13:00:00Z",
    shape: "Week ahead overview.",
    categories: [],
    sections: [
      { key: "week", title: "Week Ahead", lines: [{ text: "Dentist Wednesday" }] },
      { key: "overdue", title: "Overdue", lines: [{ id: "w-od-1", text: "Return library book", flag: "warn", actions: [{ kind: "stale_keep", label: "Keep" }] }] },
      { key: "money", title: "Money", lines: [{ text: "Utilities steady" }] },
    ],
  };
  push1("todo.morning_brief", [
    { uid: "b1", summary: "Brief", description: J(makeDaily("2026-12-06T13:00:00Z")) },
    { uid: "w1", summary: "Weekly", description: J(sunWeekly) },
  ]);
  await tick();
  const wbSun = r1.querySelector('[data-tile="weekly"]');
  assert.ok(wbSun && wbSun.classList.contains("expanded"), "Weekly expanded on Sunday");
  assert.strictEqual(wbSun.dataset.weeklyPos, "above", "Weekly placed above grid on Sunday");
  assert.ok(wbSun.compareDocumentPosition(r1.querySelector(".grid")) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Weekly DOM before .grid on Sunday");
  assert.deepStrictEqual([...wbSun.querySelectorAll(".sub-title")].map(txt), ["Week Ahead", "Overdue", "Money"]);
  assert.ok(wbSun.querySelector('[data-line-id="w-od-1"]').classList.contains("warn"), "Overdue warn line has .warn class");
  wbSun.querySelector('[data-line-id="w-od-1"] [data-kind="stale_keep"]').click();
  await tick();
  assert.strictEqual(txt(r1.querySelector('[data-tile="weekly"] [data-line-id="w-od-1"] .chip.queued')), "✓ Queued");

  // Monday (even when written TODAY) -> collapsed header, click toggles open
  mockNowMs = Date.parse("2026-12-07T17:00:00Z"); // Mon Dec 7, 10:00 AM Phoenix
  const monWeekly = {
    ...sunWeekly,
    written: "2026-12-07T13:00:00Z",
  };
  push1("todo.morning_brief", [
    { uid: "b1", summary: "Brief", description: J(makeDaily("2026-12-07T13:00:00Z")) },
    { uid: "w1", summary: "Weekly", description: J(monWeekly) },
  ]);
  await tick();
  let wbMon = r1.querySelector('[data-tile="weekly"]');
  assert.ok(wbMon && wbMon.classList.contains("collapsed"), "Weekly collapsed on Monday even when written today");
  assert.strictEqual(wbMon.dataset.weeklyPos, "below", "Weekly placed below grid on Monday");
  assert.ok(r1.querySelector(".grid").compareDocumentPosition(wbMon) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Weekly DOM after .grid on Monday");
  wbMon.querySelector("[data-weekly-toggle]").click();
  await tick();
  wbMon = r1.querySelector('[data-tile="weekly"]');
  assert.ok(wbMon && wbMon.classList.contains("expanded"), "Clicking Monday Weekly header toggles open");

  // (d) & (e) Monthly with debt/fixed/budget/wrong/suggestions/briefs/applied, Yes/No buttons, rejected callService, done line
  mockNowMs = Date.parse("2026-12-08T17:00:00Z"); // Tue Dec 8, 10:00 AM Phoenix
  const monthlyDoc = {
    v: 1,
    written: "2026-12-05T14:00:00Z", // 3 days ago
    shape: "Monthly finances and review.",
    categories: [],
    sections: [
      { key: "debt", title: "Debt", lines: [{ text: "Auto loan $310/mo" }] },
      { key: "fixed", title: "Fixed Bills", lines: [{ text: "Internet $75/mo" }] },
      { key: "budget", title: "Budget", stats: [{ label: "Spent", value: "$2,400" }], lines: [{ text: "Groceries on pace", flag: "warn" }] },
      { key: "wrong", title: "What Went Wrong", lines: [{ text: "Two duplicate charges caught" }] },
      {
        key: "suggestions",
        title: "Suggestions",
        lines: [
          {
            id: "m-sugg-1",
            text: "Cancel unused cloud backup $10/mo",
            actions: [
              { kind: "msugg_yes", label: "Yes", value: "cancel-backup" },
              { kind: "msugg_no", label: "No", value: "keep-backup" },
            ],
          },
          {
            id: "m-fail",
            text: "Switch phone plan to 10GB",
            actions: [
              { kind: "msugg_yes", label: "Yes", value: "switch-plan" },
              { kind: "msugg_no", label: "No", value: "keep-plan" },
            ],
          },
          {
            id: "m-done-1",
            text: "Lower thermostat overnight",
            done: "Applied in chat",
            actions: [
              { kind: "msugg_yes", label: "Yes", value: "lower-tstat" },
            ],
          },
        ],
      },
      { key: "briefs", title: "Briefs", lines: [{ text: "28 of 30 briefs delivered" }] },
      { key: "applied", title: "Applied", lines: [{ text: "Archived 3 old reminders" }] },
    ],
  };
  const { card: c2 } = mountCard({
    "todo.morning_brief": [
      { uid: "b2", summary: "Brief", description: J(makeDaily("2026-12-08T13:00:00Z")) },
      { uid: "m2", summary: "Monthly", description: J(monthlyDoc) },
    ],
  }, { rejectFail: true });
  mounted.push(c2);
  await tick(35);
  const r2 = c2.shadowRoot;
  const mb2 = r2.querySelector('[data-tile="monthly"]');
  assert.ok(mb2 && mb2.classList.contains("expanded") && mb2.classList.contains("tile-full"), "Monthly renders expanded full-width");
  assert.strictEqual(txt(mb2.querySelector(".weekly-title")), "This Month");
  assert.ok(mb2.compareDocumentPosition(r2.querySelector(".grid")) & w.Node.DOCUMENT_POSITION_FOLLOWING, "Monthly placed above daily .grid");
  assert.deepStrictEqual(
    [...mb2.querySelectorAll(".sub-title")].map(txt),
    ["Debt", "Fixed Bills", "Budget", "What Went Wrong", "Suggestions", "Briefs", "Applied"]
  );
  assert.ok(mb2.querySelector('[data-sec-key="budget"] .line.warn'), "Warn line in Monthly gets .warn class");

  // (e) Done line shows done text and no buttons
  const mDoneEl = mb2.querySelector('[data-line-id="m-done-1"]');
  assert.strictEqual(txt(mDoneEl.querySelector(".chip.done")), "✓ Applied in chat");
  assert.strictEqual(mDoneEl.querySelectorAll("button").length, 0, "Done line has no buttons");

  // (g) "to answer" badge counts monthly open suggestions (m-sugg-1 + m-fail = 2)
  assert.strictEqual(txt(r2.querySelector("[data-jump-open]")), "2 to answer");

  // (d) Suggestion line shows Yes & No; clicking Yes calls brief_reply with msugg_yes and queues
  const suggBtns = [...mb2.querySelectorAll('[data-line-id="m-sugg-1"] button')].map(txt);
  assert.deepStrictEqual(suggBtns, ["Yes", "No"]);
  mb2.querySelector('[data-line-id="m-sugg-1"] [data-kind="msugg_yes"]').click();
  await tick();
  const lastCall = calls[calls.length - 1];
  assert.strictEqual(lastCall.type, "call_service");
  assert.strictEqual(lastCall.domain, "script");
  assert.strictEqual(lastCall.service, "brief_reply");
  assert.strictEqual(lastCall.return_response, true);
  assert.deepStrictEqual({ ...lastCall.service_data }, {
    kind: "msugg_yes",
    ref: "m-sugg-1",
    value: "cancel-backup",
    label: "Cancel unused cloud backup $10/mo · Yes",
  });
  assert.strictEqual(txt(r2.querySelector('[data-tile="monthly"] [data-line-id="m-sugg-1"] .chip.queued')), "✓ Queued");

  // Rejected callService shows error toast and does not queue
  const toastsBefore = toasts.length;
  r2.querySelector('[data-tile="monthly"] [data-line-id="m-fail"] [data-kind="msugg_yes"]').click();
  await tick();
  assert.strictEqual(toasts.length, toastsBefore + 1);
  assert.ok(toasts[toasts.length - 1].startsWith("⚠️ Couldn't queue that: network down"));
  assert.strictEqual(r2.querySelector('[data-tile="monthly"] [data-line-id="m-fail"] .chip.queued'), null);

  // (f) Monthly visibility: 3 days ago unanswered -> shown; brief_replies with ref -> hidden; 8 days ago -> hidden
  const oneSuggMonthly = {
    v: 1,
    written: "2026-12-05T14:00:00Z", // 3 days before Dec 8
    shape: "One suggestion.",
    categories: [],
    sections: [
      {
        key: "suggestions",
        title: "Suggestions",
        lines: [
          {
            id: "m-vis-1",
            text: "Review streaming bundle",
            actions: [
              { kind: "msugg_yes", label: "Yes", value: "review" },
              { kind: "msugg_no", label: "No", value: "skip" },
            ],
          },
        ],
      },
    ],
  };
  const { card: c3, push: push3 } = mountCard({
    "todo.morning_brief": [
      { uid: "b3", summary: "Brief", description: J(makeDaily("2026-12-08T13:00:00Z")) },
      { uid: "m3", summary: "Monthly", description: J(oneSuggMonthly) },
    ],
    "todo.brief_replies": [],
  });
  mounted.push(c3);
  await tick(35);
  const r3 = c3.shadowRoot;
  assert.ok(r3.querySelector('[data-tile="monthly"]'), "Monthly 3 days old with unanswered suggestion is shown");

  // Answered via completed brief_replies item -> hidden
  push3("todo.brief_replies", [
    { uid: "rep1", summary: "Answered", status: "completed", description: J({ kind: "msugg_yes", ref: "m-vis-1", value: "review", ts: "2026-12-06T10:00:00Z" }) },
  ]);
  await tick();
  assert.strictEqual(r3.querySelector('[data-tile="monthly"]'), null, "Monthly hidden once all action lines have a reply in brief_replies (including completed)");

  // Unanswered but 8 days old -> hidden
  push3("todo.brief_replies", []);
  push3("todo.morning_brief", [
    { uid: "b3", summary: "Brief", description: J(makeDaily("2026-12-08T13:00:00Z")) },
    { uid: "m3", summary: "Monthly", description: J({ ...oneSuggMonthly, written: "2026-11-30T10:00:00Z" }) },
  ]);
  await tick();
  assert.strictEqual(r3.querySelector('[data-tile="monthly"]'), null, "Monthly 8 days old with unanswered suggestion is hidden");

  // Missing Brief but Monthly visible -> still renders Monthly + "No brief yet."
  push3("todo.morning_brief", [
    { uid: "m3", summary: "Monthly", description: J(oneSuggMonthly) },
  ]);
  await tick();
  assert.ok(r3.querySelector('[data-tile="monthly"]'), "Monthly renders even when Brief is missing");
  assert.strictEqual(txt(r3.querySelector(".empty")), "No brief yet.");

  mounted.forEach((c) => c.remove());
  console.log("TEST20 PASSED. CALLS:", calls.length, "TOASTS:", toasts.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
