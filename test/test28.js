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

function mountCard(states, callWS) {
  const card = w.document.createElement("budget-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  const hass = { states, callWS };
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

    assert.strictEqual(wsCalls.length, 1, "callWS called once on first open");
    assert.deepEqual(wsCalls[0], { type: "todo/item/list", entity_id: "todo.budget_snapshot" });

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
    assert.strictEqual(wsCalls.length, 1, "hass update with same snapshot does not refetch");

    // Clicking close button removes modal
    modalAfter.querySelector("[data-close]").click();
    assert.strictEqual(sr.querySelector(".modal"), null, "close button removes modal");

    // Opening a second category with same snapshot state reuses cache (callWS still called once)
    sr.querySelector('[data-cat="Groceries"]').click();
    await tick(20);
    assert.strictEqual(wsCalls.length, 1, "callWS called only once across two opens when snapshot unchanged");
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
    assert.strictEqual(wsCalls.length, 2, "snapshot state change triggers refetch");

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

  console.log("test28 passed");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
