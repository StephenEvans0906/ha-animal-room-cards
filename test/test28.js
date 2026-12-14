// Budget card: tappable category bars and transaction detail modal.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

const DEC14_NOON_PHX = Date.UTC(2026, 11, 14, 19, 0, 0);
w.Date.now = () => DEC14_NOON_PHX;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/budget-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

const makeCat = (spent, cap) => {
  const left = cap - spent;
  const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0;
  const status = spent > cap ? "Over Cap" : spent === 0 ? "Not Used" : pct >= 85 ? "Near Cap" : "Under Cap";
  return { state: String(pct), attributes: { spent, cap, left, status } };
};

const baseStates = (snapState = "2026-12-14T12:54:00Z") => ({
  "sensor.budget_groceries": makeCat(554, 1400),
  "sensor.budget_restaurants": makeCat(568, 300),
  "sensor.budget_gas": makeCat(18, 200),
  "sensor.budget_medical": makeCat(0, 100),
  "sensor.budget_variable_total": {
    state: "57",
    attributes: { spent: 1140, cap: 2000, left: 860 },
  },
  "sensor.budget_snapshot": { state: snapState, attributes: {} },
});

function mountCard(states, callWS, sendMessagePromise) {
  const card = w.document.createElement("budget-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  const hass = {
    states,
    callWS,
    ...(sendMessagePromise ? { connection: { sendMessagePromise } } : {}),
  };
  card.hass = hass;
  return { card, hass };
}

async function run() {
  // (1) Bars have data-cat, role="button", tabindex="0", and chevron; clicking Restaurants
  // opens modal with category transactions newest first, refund with "+$", Listed Total,
  // persists across hass updates, closes on close button, and caches callWS across two opens.
  {
    const wsCalls = [];
    const txDoc = {
      v: 1,
      written: "2026-12-14T05:54:00-07:00",
      month: "2026-12",
      tx: [
        ["2026-12-01", "Chipotle", 15.5, "Restaurants"],
        ["2026-12-13", "Raising Cane's", 56.81, "Restaurants"],
        ["2026-12-08", "DoorDash Refund", -12.34, " restaurants "],
        ["2026-12-11", "Fry's Food", 110.25, "Groceries"],
      ],
    };
    const callWS = async (msg) => {
      wsCalls.push(msg);
      return {
        items: [
          { uid: "t1", summary: "Transactions", description: J(txDoc) },
        ],
      };
    };

    const { card } = mountCard(baseStates(), callWS);
    const sr = card.shadowRoot;

    // Bars have data-cat and role="button"
    const bars = [...sr.querySelectorAll(".card")];
    assert.strictEqual(bars.length, 3, "3 active category bars rendered");
    for (const b of bars) {
      assert.strictEqual(b.getAttribute("role"), "button", "bar has role='button'");
      assert.strictEqual(b.getAttribute("tabindex"), "0", "bar has tabindex='0'");
      assert.ok(b.getAttribute("data-cat"), "bar has data-cat");
      assert.strictEqual(txt(b.querySelector(".chev")), "›", "bar header has chevron");
    }
    const mini = sr.querySelector('.mini[data-cat="Medical"]');
    assert.ok(mini && mini.getAttribute("role") === "button", "unused mini chip also tappable");

    // No callWS before first modal open
    assert.strictEqual(wsCalls.length, 0, "callWS not called before opening modal");

    // Click Restaurants bar
    const restBar = sr.querySelector('[data-cat="Restaurants"]');
    assert.ok(restBar, "Restaurants bar found");
    restBar.click();
    await tick(30);

    assert.strictEqual(wsCalls.length, 3, "callWS fetches snapshot, brief, and replies on first open");
    assert.deepEqual(wsCalls[0], { type: "todo/item/list", entity_id: "todo.budget_snapshot" });
    assert.deepEqual(wsCalls[1], { type: "todo/item/list", entity_id: "todo.morning_brief" });
    assert.deepEqual(wsCalls[2], { type: "todo/item/list", entity_id: "todo.brief_replies" });

    const modal = sr.querySelector(".modal");
    assert.ok(modal, "modal rendered after clicking Restaurants");
    const mTxt = txt(modal);
    assert.ok(mTxt.includes("Restaurants"), "modal includes category name: " + mTxt);
    assert.ok(mTxt.includes("$568 Of $300 · 3 Transactions"), "modal subtitle shows spent, cap, count: " + mTxt);
    assert.ok(!mTxt.includes("Fry's Food"), "modal excludes other categories: " + mTxt);

    // Rows newest first, exact date formatting without timezone shift, refund with "+$"
    const rows = [...modal.querySelectorAll(".tx-row")];
    assert.strictEqual(rows.length, 3, "3 Restaurants transactions rendered");
    assert.ok(txt(rows[0]).includes("Dec 13") && txt(rows[0]).includes("Raising Cane's") && txt(rows[0]).includes("$56.81"), "newest row first: " + txt(rows[0]));
    assert.ok(txt(rows[1]).includes("Dec 8") && txt(rows[1]).includes("DoorDash Refund") && txt(rows[1]).includes("+$12.34"), "refund row rendered with +$: " + txt(rows[1]));
    assert.ok(rows[1].querySelector(".tx-amt.refund"), "refund amount gets .refund class");
    assert.ok(txt(rows[2]).includes("Dec 1") && txt(rows[2]).includes("Chipotle") && txt(rows[2]).includes("$15.50"), "oldest row last: " + txt(rows[2]));

    // Listed Total = 56.81 - 12.34 + 15.50 = 59.97
    assert.ok(mTxt.includes("Listed Total $59.97"), "Listed Total sums rows with refund subtracted: " + mTxt);
    assert.strictEqual(modal.querySelector(".m-note"), null, "no stale note when tx written matches snapshot");

    // Modal persists across a hass update (same snapshot state -> no refetch)
    const updatedStates = baseStates();
    updatedStates["sensor.budget_restaurants"] = makeCat(600, 300);
    card.hass = { states: updatedStates, callWS };
    await tick(20);
    const modalAfter = sr.querySelector(".modal");
    assert.ok(modalAfter, "modal persists after hass update");
    assert.ok(txt(modalAfter).includes("$600 Of $300"), "modal subtitle updates with new hass state");
    assert.strictEqual(wsCalls.length, 3, "hass update with same snapshot does not refetch");

    // Clicking close button removes modal
    modalAfter.querySelector("[data-close]").click();
    assert.strictEqual(sr.querySelector(".modal"), null, "close button removes modal");

    // Opening a second category with same snapshot state reuses cache (callWS still called once)
    sr.querySelector('[data-cat="Groceries"]').click();
    await tick(20);
    assert.strictEqual(wsCalls.length, 3, "callWS called only once across two opens when snapshot unchanged");
    const grocModal = sr.querySelector(".modal");
    assert.ok(grocModal && txt(grocModal).includes("Fry's Food") && txt(grocModal).includes("Listed Total $110.25"), "second open shows Groceries tx");

    // Escape closes modal
    w.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.strictEqual(sr.querySelector(".modal"), null, "Escape closes modal");

    // Enter key activates bar; backdrop click closes modal
    const gasBar = sr.querySelector('[data-cat="Gas"]');
    gasBar.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await tick(20);
    assert.ok(txt(sr.querySelector(".modal")).includes("No Transactions This Month"), "category with no tx shows empty message");
    sr.querySelector(".modal-bg").click();
    assert.strictEqual(sr.querySelector(".modal"), null, "backdrop click closes modal");

    // Snapshot state change triggers a refetch
    card.hass = { states: baseStates("2026-12-14T15:00:00Z"), callWS };
    await tick(30);
    assert.strictEqual(
      wsCalls.filter((m) => m.entity_id === "todo.budget_snapshot").length,
      2,
      "snapshot state change triggers refetch"
    );

    // Opening modal when tx written is older than snapshot shows muted note
    sr.querySelector('[data-cat="Restaurants"]').click();
    await tick(20);
    assert.ok(sr.querySelector(".modal .m-note"), "older tx written shows muted note in footer");

    card.remove();
  }

  // (2) No "Transactions" item -> shows "No Transaction List Yet"
  {
    const callWS = async () => ({
      items: [{ uid: "other", summary: "Summary", description: "{}" }],
    });
    const { card } = mountCard(baseStates(), callWS);
    card.shadowRoot.querySelector('[data-cat="Restaurants"]').click();
    await tick(30);
    const modal = card.shadowRoot.querySelector(".modal");
    assert.ok(modal, "modal opens when Transactions item is absent");
    assert.ok(txt(modal).includes("No Transaction List Yet"), "shows No Transaction List Yet: " + txt(modal));
    assert.strictEqual(modal.querySelector(".tx-list"), null, "no transaction list rendered");
    card.remove();
  }

  // (3) Bad JSON treated as no list yet; fetch error shows "Couldn't Load Transactions"
  {
    const { card } = mountCard(baseStates(), async () => ({
      items: [{ uid: "bad", summary: "Transactions", description: "{not valid json" }],
    }));
    card.shadowRoot.querySelector('[data-cat="Restaurants"]').click();
    await tick(30);
    assert.ok(txt(card.shadowRoot.querySelector(".modal")).includes("No Transaction List Yet"), "bad JSON shows No Transaction List Yet");
    card.remove();
  }
  {
    const { card } = mountCard(baseStates(), async () => {
      throw new Error("ws error");
    });
    card.shadowRoot.querySelector('[data-cat="Restaurants"]').click();
    await tick(30);
    assert.ok(txt(card.shadowRoot.querySelector(".modal")).includes("Couldn't Load Transactions"), "fetch error shows Couldn't Load Transactions");
    card.remove();
  }

  // (4) Recategorize & note flow: pencil visibility, Brief categories, recat, note,
  // empty text guard, pre-queued todo.brief_replies, failed call toast, focus/state survival,
  // and resilient extra fetches.
  {
    const sent = [];
    const txDoc = {
      v: 1,
      written: "2026-12-14T05:54:00-07:00",
      month: "2026-12",
      tx: [
        ["2026-12-13", "Raising Cane's", 56.81, "Restaurants", "263139431835982936"],
        ["2026-12-10", "Chipotle", 15.5, "Restaurants", "263139431835982937"],
        ["2026-12-08", "Local Diner", 22.0, "Restaurants", "263139431835982938"],
        ["2026-12-05", "Legacy Cafe", 9.25, "Restaurants"],
      ],
    };
    const briefDoc = {
      v: 1,
      categories: ["Groceries", "Restaurants", "Pets", "Gas"],
    };
    const callWS = async (msg) => {
      if (msg.entity_id === "todo.budget_snapshot") {
        return { items: [{ uid: "t1", summary: "Transactions", description: J(txDoc) }] };
      }
      if (msg.entity_id === "todo.morning_brief") {
        return { items: [{ uid: "b1", summary: "Brief", description: J(briefDoc) }] };
      }
      if (msg.entity_id === "todo.brief_replies") {
        return {
          items: [
            {
              uid: "r1",
              status: "needs_action",
              description: J({ kind: "recat", ref: "263139431835982938", value: "Pets" }),
            },
            {
              uid: "r2",
              status: "completed",
              description: J({ kind: "recat", ref: "263139431835982936", value: "Gas" }),
            },
          ],
        };
      }
      return { items: [] };
    };
    let nextReply = async () => ({ response: { ok: true } });
    const sendMessagePromise = async (msg) => {
      sent.push(msg);
      return nextReply(msg);
    };

    const { card } = mountCard(baseStates(), callWS, sendMessagePromise);
    const sr = card.shadowRoot;
    sr.querySelector('[data-cat="Restaurants"]').click();
    await tick(30);

    const rows = [...sr.querySelectorAll(".tx-row")];
    assert.strictEqual(rows.length, 4, "4 restaurant rows rendered");

    // Rows with id (not queued) have button.tx-edit; pre-queued row has Queued chip and no pencil;
    // row without id has no pencil and no queued chip.
    assert.ok(rows[0].querySelector('button.tx-edit[data-tx-id="263139431835982936"]'), "row 0 has pencil");
    assert.ok(rows[1].querySelector('button.tx-edit[data-tx-id="263139431835982937"]'), "row 1 has pencil");
    assert.strictEqual(rows[2].querySelector("button.tx-edit"), null, "pre-queued row 2 has no pencil");
    assert.ok(txt(rows[2]).includes("Queued → Pets"), "pre-queued row 2 renders Queued → Pets: " + txt(rows[2]));
    assert.strictEqual(rows[3].querySelector("button.tx-edit"), null, "row without id has no pencil");
    assert.ok(!txt(rows[3]).includes("Queued"), "row without id has no Queued chip");

    // Queued timing note shown under Listed Total because row 2 is queued
    assert.ok(
      txt(sr.querySelector(".m-foot")).includes("Changes Apply At 11:40 AM Or The Next Morning. Bars Update The Next Morning."),
      "muted apply timing line shown when at least one row is queued"
    );

    // Click pencil on row 0 -> opens editor with Brief categories (excluding current "Restaurants") and input
    rows[0].querySelector("button.tx-edit").click();
    const editor0 = sr.querySelector(".tx-editor");
    assert.ok(editor0, "editor opens under row 0");
    const catLabels = [...editor0.querySelectorAll(".ed-cat")].map((b) => txt(b));
    assert.deepEqual(catLabels, ["Groceries", "Pets", "Gas"], "Brief categories shown with current category excluded");
    assert.ok(editor0.querySelector("input.ed-input"), "note input rendered");
    assert.strictEqual(editor0.querySelector("input.ed-input").getAttribute("maxlength"), "200", "input maxlength=200");

    // Clicking pencil on row 1 closes row 0 editor and opens row 1 editor (only one open at a time)
    sr.querySelectorAll(".tx-row")[1].querySelector("button.tx-edit").click();
    assert.strictEqual(sr.querySelectorAll(".tx-editor").length, 1, "only one editor open at a time");
    assert.strictEqual(sr.querySelector(".tx-editor").getAttribute("data-editor-id"), "263139431835982937", "row 1 editor open");

    // Clicking Cancel closes editor
    sr.querySelector("[data-cancel-edit]").click();
    assert.strictEqual(sr.querySelector(".tx-editor"), null, "Cancel closes editor");

    // Re-open row 0 and pick "Pets" -> calls sendMessagePromise with kind recat
    sr.querySelectorAll(".tx-row")[0].querySelector("button.tx-edit").click();
    let resolveInFlight;
    nextReply = () => new Promise((resolve) => { resolveInFlight = resolve; });
    sr.querySelector('.ed-cat[data-recat="Pets"]').click();
    // Buttons disabled while call is in flight
    assert.strictEqual(sr.querySelector('.ed-cat[data-recat="Pets"]').disabled, true, "editor buttons disabled in flight");
    resolveInFlight({ response: { ok: true } });
    await tick(30);

    assert.strictEqual(sent.length, 1, "recat sent once");
    assert.deepEqual(sent[0], {
      type: "call_service",
      domain: "script",
      service: "brief_reply",
      service_data: {
        kind: "recat",
        ref: "263139431835982936",
        value: "Pets",
        label: "Raising Cane's $56.81 → Pets",
      },
      return_response: true,
    });
    assert.strictEqual(sr.querySelector(".tx-editor"), null, "editor closes after recat success");
    const row0After = sr.querySelectorAll(".tx-row")[0];
    assert.strictEqual(row0After.querySelector("button.tx-edit"), null, "row 0 has no pencil after recat");
    assert.ok(txt(row0After).includes("Queued → Pets"), "row 0 shows Queued → Pets: " + txt(row0After));
    assert.ok(txt(sr.querySelector(".toast.show")).includes("Queued: Raising Cane's → Pets"), "recat toast shown");

    // Open row 1: empty text makes no call and shows toast
    nextReply = async () => ({ response: { ok: true } });
    sr.querySelectorAll(".tx-row")[1].querySelector("button.tx-edit").click();
    sr.querySelector("[data-send-note]").click();
    await tick(20);
    assert.strictEqual(sent.length, 1, "empty text makes no call");
    assert.ok(txt(sr.querySelector(".toast.show")).includes("Type What It Was First"), "empty text toast shown");

    // Type text; verify editor & text survive hass update without re-rendering while focused
    const inp = sr.querySelector("input.ed-input");
    inp.focus();
    inp.value = "Birthday lunch for kid";
    inp.dispatchEvent(new w.Event("input", { bubbles: true }));
    const statesUpdated = baseStates();
    statesUpdated["sensor.budget_restaurants"] = makeCat(610, 300);
    card.hass = { states: statesUpdated, callWS, connection: { sendMessagePromise } };
    assert.strictEqual(sr.querySelector("input.ed-input"), inp, "does not re-render while editor input has focus");
    assert.strictEqual(sr.querySelector("input.ed-input").value, "Birthday lunch for kid", "typed text preserved while focused");

    // Blur and trigger another hass update -> re-renders, editor and typed text still survive
    inp.blur();
    const statesUpdated2 = baseStates();
    statesUpdated2["sensor.budget_restaurants"] = makeCat(620, 300);
    card.hass = { states: statesUpdated2, callWS, connection: { sendMessagePromise } };
    assert.ok(sr.querySelector(".tx-editor"), "editor survives re-render");
    assert.strictEqual(sr.querySelector("input.ed-input").value, "Birthday lunch for kid", "typed text survives re-render");

    // Failed call ({ok:false, error:"x"}) shows toast "Couldn't Queue That" and leaves editor open
    nextReply = async () => ({ response: { ok: false, error: "x" } });
    sr.querySelector("[data-send-note]").click();
    await tick(30);
    assert.strictEqual(sent.length, 2, "failed note attempt called sendMessagePromise");
    assert.ok(txt(sr.querySelector(".toast.show")).includes("Couldn't Queue That"), "failure toast shown: " + txt(sr.querySelector(".toast.show")));
    assert.ok(sr.querySelector(".tx-editor"), "editor stays open on failure");
    assert.strictEqual(sr.querySelector("input.ed-input").value, "Birthday lunch for kid", "typed text kept after failure");

    // Succeed sending note via Enter key
    nextReply = async () => ({ response: { ok: true } });
    sr.querySelector("input.ed-input").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await tick(30);
    assert.strictEqual(sent.length, 3, "Enter sends note");
    assert.strictEqual(sent[2].service_data.kind, "note", "note call uses kind 'note'");
    assert.strictEqual(sent[2].service_data.ref, "263139431835982937", "note call uses row id as ref");
    assert.ok(sent[2].service_data.value.includes("Birthday lunch for kid"), "note value includes typed text");
    assert.ok(sent[2].service_data.value.includes('Chipotle $15.50 on 2026-12-10'), "note value includes charge context");
    assert.strictEqual(sent[2].service_data.label, 'Chipotle $15.50 → "Birthday lunch for kid"', "note label formatted");
    const row1After = sr.querySelectorAll(".tx-row")[1];
    assert.strictEqual(row1After.querySelector("button.tx-edit"), null, "row 1 has no pencil after note");
    assert.ok(txt(row1After).includes("Queued → Described"), "row 1 shows Queued → Described: " + txt(row1After));
    assert.ok(txt(sr.querySelector(".toast.show")).includes("Queued: Chipotle"), "note success toast shown");

    card.remove();
  }

  // (5) Extra fetch failures (morning_brief / brief_replies) do not break transaction list,
  // fallback categories are used, and queued timing note is hidden when no row is queued.
  {
    const txDoc = {
      v: 1,
      written: "2026-12-14T05:54:00-07:00",
      month: "2026-12",
      tx: [["2026-12-13", "Fry's Food", 82.4, "Groceries", "999001"]],
    };
    const callWS = async (msg) => {
      if (msg.entity_id === "todo.budget_snapshot") {
        return { items: [{ uid: "t1", summary: "Transactions", description: J(txDoc) }] };
      }
      throw new Error("extra list unavailable");
    };
    const { card } = mountCard(baseStates(), callWS);
    const sr = card.shadowRoot;
    sr.querySelector('[data-cat="Groceries"]').click();
    await tick(30);

    const rows = [...sr.querySelectorAll(".tx-row")];
    assert.strictEqual(rows.length, 1, "transaction list loads despite extra fetch errors");
    assert.ok(
      !txt(sr.querySelector(".m-foot")).includes("Changes Apply At 11:40 AM"),
      "queued timing line hidden when no row is queued"
    );
    rows[0].querySelector("button.tx-edit").click();
    const cats = [...sr.querySelectorAll(".ed-cat")].map((b) => txt(b));
    assert.ok(!cats.includes("Groceries"), "current category excluded from fallback list");
    assert.ok(cats.includes("Restaurants & Bars") && cats.includes("Travel & Vacation"), "fallback categories rendered");

    card.remove();
  }

  console.log("test28 passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
