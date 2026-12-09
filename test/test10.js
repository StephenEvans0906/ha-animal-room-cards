const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Pin "now" to Tue Dec 8, 2026 10:00 AM local time
const RealDate = w.Date;
let mockNowMs = new RealDate(2026, 11, 8, 10, 0, 0).getTime();
class MockDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(mockNowMs);
    else super(...args);
  }
  static now() { return mockNowMs; }
}
w.Date = MockDate;

// Capture window.open calls
const opened = [];
w.open = (url, target, features) => {
  opened.push({ url, target, features });
  return null;
};

w.eval(fs.readFileSync(path.join(__dirname, "../cards/packages-card.js"), "utf8"));

const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const localIso = (y, m, d, hh = 9, mm = 0) => new RealDate(y, m - 1, d, hh, mm, 0).toISOString();

const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

function makeMockHass(initialItems, opts = {}) {
  let listItems = initialItems.slice();
  const listCalls = [];
  const wsCalls = [];
  const serviceCalls = [];
  let subCb = null;
  let subCount = 0;
  let unsubCount = 0;
  const entityId = opts.entity || "todo.packages";

  const makeState = (n, ts) => ({
    [entityId]: {
      state: String(n),
      last_updated: ts,
      last_changed: ts,
    },
  });

  const connection = {
    async sendMessagePromise(msg) {
      if (msg && msg.type === "todo/item/list") {
        listCalls.push(msg);
        return { items: listItems.slice() };
      }
      wsCalls.push(JSON.parse(JSON.stringify(msg)));
      if (msg && msg.type === "call_service" && msg.domain === "script" && msg.service === "package_link") {
        if (typeof opts.onPackageLink === "function") {
          return opts.onPackageLink(msg);
        }
        return { response: { ok: true, summary: `Linked ${msg.service_data.from_uid} → ${msg.service_data.to_uid}` } };
      }
      return {};
    },
    subscribeMessage(cb, msg) {
      subCount++;
      subCb = cb;
      if (opts.emitOnSubscribe) {
        setTimeout(() => cb({ items: listItems.slice() }), 0);
      }
      return Promise.resolve(() => {
        unsubCount++;
        if (subCb === cb) subCb = null;
      });
    },
  };

  async function callService(domain, service, data) {
    serviceCalls.push({ domain, service, data });
    if (opts.failRename && data && data.rename === opts.failRename) {
      throw new Error("backend write failed");
    }
  }

  let states = makeState(listItems.length, "2026-12-08T10:00:00Z");

  const makeHassObj = () => ({
    states,
    connection,
    callService,
  });

  return {
    hass: makeHassObj(),
    listCalls,
    wsCalls,
    serviceCalls,
    getSubCount: () => subCount,
    getUnsubCount: () => unsubCount,
    setListItems(next) {
      listItems = next.slice();
    },
    updateState(n, ts) {
      states = makeState(n, ts);
      return makeHassObj();
    },
    sameStateHass() {
      return makeHassObj();
    },
    push(items) {
      listItems = items.slice();
      if (subCb) subCb({ items: listItems.slice() });
    },
  };
}

function mountCard(initialItems, config = {}, opts = {}) {
  const mock = makeMockHass(initialItems, { ...opts, entity: config.entity || "todo.packages" });
  const card = w.document.createElement("packages-card");
  card.setConfig(config);
  w.document.body.appendChild(card);
  card.hass = mock.hass;
  return { card, mock };
}

async function main() {
  const mounted = [];

  // ---------------------------------------------------------------------------
  // 1. Empty state + optional header (hidden when title unset, shown when set)
  // ---------------------------------------------------------------------------
  {
    const { card } = mountCard([], {});
    mounted.push(card);
    await tick();
    const r = card.shadowRoot;
    assert.strictEqual(r.querySelector(".card-head"), null, "Header hidden when title not set");
    const empty = r.querySelector(".empty");
    assert.ok(empty, "Empty state renders when no visible rows");
    assert.strictEqual(txt(empty), "No Packages on the Way");
    assert.strictEqual(empty.querySelector("ha-icon").getAttribute("icon"), "mdi:package-variant");
  }

  // ---------------------------------------------------------------------------
  // 2. Parsing, status normalization, chips, sorting, completed filtering,
  //    header with count, and never exposing raw description text
  // ---------------------------------------------------------------------------
  const items = [
    // Shipped + LIVE + Tomorrow (Dec 9) + UPS tracking inferred (no Carrier key)
    {
      uid: "p-live-shipped",
      summary: "Live Moss Pack",
      status: "needs_action",
      description: [
        "In Transit · UPS …6784",
        "status: In Transit",
        "Tracking: 1Z999AA10123456784",
        "ETA: 2026-12-09",
        "live: live plants",
        "UnknownKey: secret-ignored-value",
        "Updated: 2026-12-08 07:30",
      ].join("\n"),
    },
    // Out for Delivery + Today (Dec 8) + USPS
    {
      uid: "p-ofd",
      summary: "Ceramic Heat Emitter",
      status: "needs_action",
      description: [
        "Out for Delivery · USPS …3291",
        "Status: Out for Delivery",
        "Carrier: USPS",
        "Tracking: 9400111899223456783291",
        "ETA: 2026-12-08",
        "Live: no",
      ].join("\n"),
    },
    // Out for Delivery + LIVE (must sort ABOVE non-LIVE Out for Delivery!)
    {
      uid: "p-ofd-live",
      summary: "Feeder Crickets Box",
      status: "needs_action",
      description: [
        "Status: out for delivery (on truck)",
        "Carrier: FedEx",
        "Tracking: 123456789012",
        "ETA: 2026-12-08",
        "Live: yes",
      ].join("\n"),
    },
    // Problem + past ETA (Mon Dec 7 -> Late · Mon) + Live: false
    {
      uid: "p-problem",
      summary: "Thermostat Probe",
      status: "needs_action",
      description: [
        "Status: Weather delay at hub",
        "Carrier: DHL",
        "Tracking: 5544332211",
        "ETA: 2026-12-07",
        "Live: false",
      ].join("\n"),
    },
    // Shipped + weekday within 6 days (Thu Dec 10) + ETA fallback from item.due
    {
      uid: "p-due-fallback",
      summary: "Shelf Brackets",
      status: "needs_action",
      due: "2026-12-10",
      description: [
        "Status: Label created",
        "Seller: Cedar Craft",
        "Tracking: 778899001122334",
      ].join("\n"),
    },
    // Ordered + >6 days out (Dec 18) + Seller Amazon + Order
    {
      uid: "p-amazon",
      summary: "Hygrometer Pack",
      status: "needs_action",
      description: [
        "Status: Processing",
        "Seller: Amazon",
        "Order: 111-2222222-3333333",
        "ETA: 2026-12-18",
      ].join("\n"),
    },
    // Ordered (empty status) + no ETA + no carrier/seller/tracking -> no link
    {
      uid: "p-nolink",
      summary: "Alpha Driftwood",
      status: "needs_action",
      description: "Free Header Only Without Keys",
    },
    // needs_action item with Status: Delivered (confirmed) + past ETA -> NOT Late!
    {
      uid: "p-delivered-active",
      summary: "Zeta Manual",
      status: "needs_action",
      description: [
        "Status: Delivered (confirmed)",
        "Carrier: USPS",
        "Tracking: 9300111899223456789988",
        "ETA: 2026-12-07",
      ].join("\n"),
    },
    // Completed today (via Updated) -> Delivered Today (muted, at bottom)
    {
      uid: "p-done-today-updated",
      summary: "Field Guide Book",
      status: "completed",
      description: [
        "Status: Out for Delivery",
        "Carrier: USPS",
        "Tracking: 9200190123456789014321",
        "Updated: 2026-12-08 09:45",
      ].join("\n"),
    },
    // Completed today (via completed timestamp fallback, no Updated) -> Delivered Today
    {
      uid: "p-done-today-completed",
      summary: "Glass Spray Bottle",
      status: "completed",
      completed: localIso(2026, 12, 8, 8, 15),
      description: "Status: Delivered\nSeller: Garden Co",
    },
    // Completed yesterday -> MUST BE HIDDEN
    {
      uid: "p-done-old",
      summary: "Old Delivered Item",
      status: "completed",
      completed: localIso(2026, 12, 7, 15, 0),
      description: "Status: Delivered\nUpdated: 2026-12-07 15:00",
    },
  ];

  const { card: c2, mock: m2 } = mountCard(items, { title: "Packages" });
  mounted.push(c2);
  await tick();

  const r2 = c2.shadowRoot;
  // Header with title and count of active (needs_action) items = 8
  assert.strictEqual(txt(r2.querySelector(".card-title")), "Packages");
  assert.strictEqual(txt(r2.querySelector(".count-chip")), "8 on the way");

  // Never show raw description text
  const fullText = txt(r2);
  assert.ok(!fullText.includes("Status:"), "Must never display raw 'Status:'");
  assert.ok(!fullText.includes("Updated:"), "Must never display raw 'Updated:'");
  assert.ok(!fullText.includes("UnknownKey"), "Must ignore unknown keys");
  assert.ok(!fullText.includes("secret-ignored-value"), "Must never render unknown key values");
  assert.ok(!fullText.includes("Free Header Only"), "Must ignore free header line");
  assert.ok(!fullText.includes("Old Delivered Item"), "Older completed items must be hidden");

  // Verify every row is a real <button> and check sort order
  const rowEls = [...r2.querySelectorAll(".pkg-row")];
  assert.strictEqual(rowEls.length, 10, "8 active + 2 Delivered Today = 10 rows");
  rowEls.forEach((el) => assert.strictEqual(el.tagName, "BUTTON", "Each row must be a real <button>"));

  const uidOrder = rowEls.map((el) => el.dataset.uid);
  assert.deepStrictEqual(uidOrder, [
    "p-ofd-live",             // Out for Delivery + Live
    "p-ofd",                  // Out for Delivery
    "p-live-shipped",         // Live + Shipped
    "p-problem",              // ETA Dec 7 (Late), name "Thermostat Probe"
    "p-delivered-active",     // ETA Dec 7, name "Zeta Manual"
    "p-due-fallback",         // ETA Dec 10 (due fallback)
    "p-amazon",               // ETA Dec 18
    "p-nolink",               // No ETA
    "p-done-today-updated",   // Delivered Today (muted, bottom; "Field Guide Book")
    "p-done-today-completed", // Delivered Today (muted, bottom; "Glass Spray Bottle")
  ]);

  // Verify chips on each row
  const rowOf = (uid) => r2.querySelector(`.pkg-row[data-uid="${uid}"]`);

  // Out for Delivery + LIVE + Today + FedEx ···9012
  {
    const row = rowOf("p-ofd-live");
    assert.ok(row.classList.contains("has-link"));
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Out for Delivery");
    assert.ok(row.querySelector(".status-chip").classList.contains("status-out"));
    assert.strictEqual(txt(row.querySelector(".carrier-chip")), "FedEx ···9012");
    assert.strictEqual(txt(row.querySelector(".day-chip")), "Today");
    assert.ok(!row.querySelector(".day-chip").classList.contains("late"));
    assert.strictEqual(txt(row.querySelector(".badge-live")), "LIVE");
  }

  // Out for Delivery + USPS ···3291 + Live: no (no LIVE badge)
  {
    const row = rowOf("p-ofd");
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Out for Delivery");
    assert.strictEqual(txt(row.querySelector(".carrier-chip")), "USPS ···3291");
    assert.strictEqual(txt(row.querySelector(".day-chip")), "Today");
    assert.strictEqual(row.querySelector(".badge-live"), null, "Live: no must not show LIVE badge");
  }

  // Shipped + LIVE + Tomorrow + tracking-only carrier chip
  {
    const row = rowOf("p-live-shipped");
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Shipped");
    assert.ok(row.querySelector(".status-chip").classList.contains("status-shipped"));
    assert.strictEqual(txt(row.querySelector(".carrier-chip")), "···6784");
    assert.strictEqual(txt(row.querySelector(".day-chip")), "Tomorrow");
    assert.strictEqual(txt(row.querySelector(".badge-live")), "LIVE");
  }

  // Problem + Late · Mon (warning class) + Live: false
  {
    const row = rowOf("p-problem");
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Problem");
    assert.ok(row.querySelector(".status-chip").classList.contains("status-problem"));
    assert.strictEqual(txt(row.querySelector(".carrier-chip")), "DHL ···2211");
    assert.strictEqual(txt(row.querySelector(".day-chip")), "Late · Mon");
    assert.ok(row.querySelector(".day-chip").classList.contains("late"));
    assert.strictEqual(row.querySelector(".badge-live"), null);
  }

  // Delivered (confirmed) -> normalized to Delivered, past ETA is NOT marked Late
  {
    const row = rowOf("p-delivered-active");
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Delivered");
    assert.ok(row.querySelector(".status-chip").classList.contains("status-delivered"));
    assert.strictEqual(txt(row.querySelector(".day-chip")), "Dec 7");
    assert.ok(!row.querySelector(".day-chip").classList.contains("late"));
  }

  // Due fallback (Dec 10 = Thu) + Seller fallback + last 4 of tracking
  {
    const row = rowOf("p-due-fallback");
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Shipped");
    assert.strictEqual(txt(row.querySelector(".carrier-chip")), "Cedar Craft ···2334");
    assert.strictEqual(txt(row.querySelector(".day-chip")), "Thu");
  }

  // Ordered + >6 days (Dec 18) + Seller Amazon (no tracking)
  {
    const row = rowOf("p-amazon");
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Ordered");
    assert.ok(row.querySelector(".status-chip").classList.contains("status-ordered"));
    assert.strictEqual(txt(row.querySelector(".carrier-chip")), "Amazon");
    assert.strictEqual(txt(row.querySelector(".day-chip")), "Dec 18");
  }

  // No carrier, no seller, no tracking, no ETA -> omitted chips, no-link class
  {
    const row = rowOf("p-nolink");
    assert.ok(row.classList.contains("no-link"));
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Ordered");
    assert.strictEqual(row.querySelector(".carrier-chip"), null);
    assert.strictEqual(row.querySelector(".day-chip"), null);
  }

  // Delivered Today rows -> muted class + "Delivered Today" chip
  for (const uid of ["p-done-today-updated", "p-done-today-completed"]) {
    const row = rowOf(uid);
    assert.ok(row.classList.contains("delivered-today"), `${uid} must have delivered-today muted class`);
    assert.strictEqual(txt(row.querySelector(".status-chip")), "Delivered Today");
    assert.ok(row.querySelector(".status-chip").classList.contains("status-delivered-today"));
  }

  // ---------------------------------------------------------------------------
  // 3. Tap URL opening (USPS, UPS inferred, FedEx, DHL, Amazon order, FedEx 15-digit inferred, no-link toast)
  // ---------------------------------------------------------------------------
  opened.length = 0;
  rowOf("p-ofd").click();
  assert.deepStrictEqual(opened[opened.length - 1], {
    url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223456783291",
    target: "_blank",
    features: "noopener",
  });

  rowOf("p-live-shipped").click(); // inferred UPS from 1Z...
  assert.strictEqual(
    opened[opened.length - 1].url,
    "https://www.ups.com/track?tracknum=1Z999AA10123456784"
  );

  rowOf("p-ofd-live").click(); // FedEx
  assert.strictEqual(
    opened[opened.length - 1].url,
    "https://www.fedex.com/fedextrack/?trknbr=123456789012"
  );

  rowOf("p-due-fallback").click(); // inferred FedEx from 15 digits
  assert.strictEqual(
    opened[opened.length - 1].url,
    "https://www.fedex.com/fedextrack/?trknbr=778899001122334"
  );

  rowOf("p-problem").click(); // DHL
  assert.strictEqual(
    opened[opened.length - 1].url,
    "https://www.dhl.com/us-en/home/tracking/tracking-express.html?submit=1&tracking-id=5544332211"
  );

  rowOf("p-amazon").click(); // Amazon seller + Order
  assert.strictEqual(
    opened[opened.length - 1].url,
    "https://www.amazon.com/gp/your-account/order-details?orderID=111-2222222-3333333"
  );

  // Tap row with no link -> toast, no window.open
  const openCountBefore = opened.length;
  const toastsBeforeNoLink = toasts.length;
  rowOf("p-nolink").click();
  assert.strictEqual(opened.length, openCountBefore, "No link row must not call window.open");
  assert.strictEqual(toasts.length, toastsBeforeNoLink + 1);
  assert.strictEqual(toasts[toasts.length - 1], "No Tracking Link for This Package");

  // ---------------------------------------------------------------------------
  // 4. Long-press (pointerdown >= 500ms without moving > 10px), movement cancel,
  //    contextmenu, inline action bar (Rename / Link To… / Cancel), Escape,
  //    inline rename Save / Failure / Empty / Unchanged / Escape /
  //    push preservation / single active row mode
  // ---------------------------------------------------------------------------
  const { card: c3, mock: m3 } = mountCard(
    [
      {
        uid: "r-1",
        summary: "Heat Lamp",
        status: "needs_action",
        description: "Status: Shipped\nCarrier: USPS\nTracking: 9400111899223456783291\nETA: 2026-12-09",
      },
      {
        uid: "r-2",
        summary: "Water Filter",
        status: "needs_action",
        description: "Status: Ordered\nSeller: Amazon\nOrder: 123-4567890-1234567",
      },
    ],
    {},
    { failRename: "Force Fail Name" }
  );
  mounted.push(c3);
  await tick();
  const r3 = c3.shadowRoot;

  // 4a. Moving > 10px cancels long-press
  {
    const btn = r3.querySelector('.pkg-row[data-uid="r-1"]');
    btn.dispatchEvent(new w.MouseEvent("pointerdown", { clientX: 20, clientY: 20, button: 0, bubbles: true }));
    btn.dispatchEvent(new w.MouseEvent("pointermove", { clientX: 35, clientY: 20, bubbles: true }));
    await tick(540);
    assert.strictEqual(r3.querySelector(".pkg-menu"), null, "Moving > 10px must cancel long-press");
    assert.strictEqual(r3.querySelector(".pkg-rename"), null, "Moving > 10px must not open rename");
  }

  // 4b. Long-press >= 500ms (with <= 10px jitter) opens inline action bar and does NOT open tracking URL
  {
    const openCount = opened.length;
    const btn = r3.querySelector('.pkg-row[data-uid="r-1"]');
    btn.dispatchEvent(new w.MouseEvent("pointerdown", { clientX: 20, clientY: 20, button: 0, bubbles: true }));
    btn.dispatchEvent(new w.MouseEvent("pointermove", { clientX: 25, clientY: 24, bubbles: true }));
    await tick(540);
    btn.dispatchEvent(new w.MouseEvent("pointerup", { clientX: 25, clientY: 24, bubbles: true }));
    btn.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    assert.strictEqual(opened.length, openCount, "Long-press must not open tracking URL");
    const menuBar = r3.querySelector('.pkg-menu[data-uid="r-1"]');
    assert.ok(menuBar, "Long-press must open inline action bar");
    assert.strictEqual(txt(menuBar.querySelector("[data-menu-rename]")), "Rename");
    assert.strictEqual(txt(menuBar.querySelector("[data-menu-link]")), "Link To…");
    assert.strictEqual(txt(menuBar.querySelector("[data-menu-cancel]")), "Cancel");
  }

  // 4b2. Push while action bar is open MUST NOT wipe the menu state
  {
    m3.push([
      {
        uid: "r-1",
        summary: "Heat Lamp",
        status: "needs_action",
        description: "Status: In Transit\nCarrier: USPS\nTracking: 9400111899223456783291\nETA: 2026-12-09",
      },
      {
        uid: "r-2",
        summary: "Water Filter",
        status: "needs_action",
        description: "Status: Ordered\nSeller: Amazon\nOrder: 123-4567890-1234567",
      },
    ]);
    await tick();
    assert.ok(r3.querySelector('.pkg-menu[data-uid="r-1"]'), "Push must not wipe open action bar");
  }

  // 4b3. Cancel and Escape close action bar; clicking Rename opens rename box
  {
    r3.querySelector("[data-menu-cancel]").click();
    assert.strictEqual(r3.querySelector(".pkg-menu"), null, "Cancel must close action bar");

    r3.querySelector('.pkg-row[data-uid="r-1"]').dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    assert.ok(r3.querySelector('.pkg-menu[data-uid="r-1"]'), "contextmenu must open action bar");
    r3.querySelector(".pkg-menu").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.strictEqual(r3.querySelector(".pkg-menu"), null, "Escape must close action bar");

    r3.querySelector('.pkg-row[data-uid="r-1"]').dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    r3.querySelector("[data-menu-rename]").click();
    const renameBox = r3.querySelector('.pkg-rename[data-uid="r-1"]');
    assert.ok(renameBox, "Clicking Rename must open inline rename box");
    assert.strictEqual(renameBox.querySelector(".rename-input").value, "Heat Lamp");
    assert.strictEqual(txt(renameBox.querySelector("[data-rename-save]")), "Save");
    assert.strictEqual(txt(renameBox.querySelector("[data-rename-cancel]")), "Cancel");
  }

  // 4c. Subscription push during rename MUST NOT wipe typed text
  {
    const input = r3.querySelector(".rename-input");
    input.value = "Ceramic Heat Lamp 100W";
    input.dispatchEvent(new w.Event("input", { bubbles: true }));
    m3.push([
      {
        uid: "r-1",
        summary: "Heat Lamp",
        status: "needs_action",
        description: "Status: Out for Delivery\nCarrier: USPS\nTracking: 9400111899223456783291\nETA: 2026-12-08",
      },
      {
        uid: "r-2",
        summary: "Water Filter",
        status: "needs_action",
        description: "Status: Ordered\nSeller: Amazon\nOrder: 123-4567890-1234567",
      },
    ]);
    await tick();
    const inputAfterPush = r3.querySelector(".rename-input");
    assert.ok(inputAfterPush, "Rename box must stay open across push");
    assert.strictEqual(inputAfterPush.value, "Ceramic Heat Lamp 100W", "Push must not wipe typed rename text");
  }

  // 4d. Only one row in menu/edit mode at a time (contextmenu on r-2 switches from r-1 rename to r-2 menu)
  {
    const btn2 = r3.querySelector('.pkg-row[data-uid="r-2"]');
    const cmEv = new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    btn2.dispatchEvent(cmEv);
    assert.strictEqual(cmEv.defaultPrevented, true, "contextmenu must preventDefault");
    assert.strictEqual(r3.querySelectorAll(".pkg-rename").length, 0, "Previous rename box closes");
    assert.strictEqual(r3.querySelectorAll(".pkg-menu").length, 1, "Only one row in menu mode at a time");
    assert.ok(r3.querySelector('.pkg-menu[data-uid="r-2"]'));
    assert.ok(r3.querySelector('.pkg-row[data-uid="r-1"]'), "Previous rename row reverts to button");
    r3.querySelector("[data-menu-rename]").click();
    assert.ok(r3.querySelector('.pkg-rename[data-uid="r-2"]'));
  }

  // 4e. Escape cancels rename without service call
  {
    const callsBefore = m3.serviceCalls.length;
    const input = r3.querySelector(".rename-input");
    input.value = "Unsaved Edit";
    input.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.strictEqual(r3.querySelector(".pkg-rename"), null, "Escape must close rename box");
    assert.strictEqual(m3.serviceCalls.length, callsBefore, "Escape must not call service");
  }

  const openRenameFor = (root, uid) => {
    root.querySelector(`.pkg-row[data-uid="${uid}"]`).dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    root.querySelector("[data-menu-rename]").click();
  };

  // 4f. Empty name -> toast "Name can't be empty", no call
  {
    openRenameFor(r3, "r-1");
    const callsBefore = m3.serviceCalls.length;
    const input = r3.querySelector(".rename-input");
    input.value = "   ";
    input.dispatchEvent(new w.Event("input", { bubbles: true }));
    r3.querySelector("[data-rename-save]").click();
    await tick();
    assert.strictEqual(m3.serviceCalls.length, callsBefore, "Empty name must not call service");
    assert.strictEqual(toasts[toasts.length - 1], "Name can't be empty");
    assert.ok(r3.querySelector(".pkg-rename"), "Rename box stays open on empty name");
  }

  // 4g. Unchanged name -> closes without service call or toast
  {
    const callsBefore = m3.serviceCalls.length;
    const toastsBefore = toasts.length;
    const input = r3.querySelector(".rename-input");
    input.value = "Heat Lamp";
    input.dispatchEvent(new w.Event("input", { bubbles: true }));
    r3.querySelector("[data-rename-save]").click();
    await tick();
    assert.strictEqual(r3.querySelector(".pkg-rename"), null, "Unchanged name closes rename box");
    assert.strictEqual(m3.serviceCalls.length, callsBefore, "Unchanged name must not call service");
    assert.strictEqual(toasts.length, toastsBefore, "Unchanged name should not toast");
  }

  // 4h. Failure on Save -> error toast, stays in rename mode
  {
    openRenameFor(r3, "r-1");
    const input = r3.querySelector(".rename-input");
    input.value = "Force Fail Name";
    input.dispatchEvent(new w.Event("input", { bubbles: true }));
    r3.querySelector("[data-rename-save]").click();
    await tick();
    assert.strictEqual(toasts[toasts.length - 1], "⚠️ Couldn't rename: backend write failed");
    assert.ok(r3.querySelector(".pkg-rename"), "Rename box remains open after failed save");
  }

  // 4i. Success on Save (via Enter key) -> calls todo.update_item with rename + success toast
  {
    const input = r3.querySelector(".rename-input");
    input.value = "Terrarium Heat Lamp";
    input.dispatchEvent(new w.Event("input", { bubbles: true }));
    input.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await tick();
    const lastCall = m3.serviceCalls[m3.serviceCalls.length - 1];
    assert.deepStrictEqual(
      { domain: lastCall.domain, service: lastCall.service, data: { ...lastCall.data } },
      {
        domain: "todo",
        service: "update_item",
        data: {
          entity_id: "todo.packages",
          item: "r-1",
          rename: "Terrarium Heat Lamp",
        },
      }
    );
    assert.strictEqual(toasts[toasts.length - 1], "✓ Renamed to Terrarium Heat Lamp");
    assert.strictEqual(r3.querySelector(".pkg-rename"), null);
    assert.strictEqual(txt(r3.querySelector('.pkg-row[data-uid="r-1"] .pkg-name')), "Terrarium Heat Lamp");
  }

  // ---------------------------------------------------------------------------
  // 5. Refresh via todo/item/list on state change, ignore identical state,
  //    refresh via subscription push, and unsubscribe/resubscribe on disconnect/connect
  // ---------------------------------------------------------------------------
  {
    const listCallsBefore = m2.listCalls.length;
    // Same state -> should NOT trigger extra todo/item/list
    c2.hass = m2.sameStateHass();
    await tick();
    assert.strictEqual(m2.listCalls.length, listCallsBefore, "Unchanged state must not re-fetch list");

    // Changed state -> triggers todo/item/list and renders new items
    m2.setListItems([
      {
        uid: "p-state-refreshed",
        summary: "State Refreshed Parcel",
        status: "needs_action",
        description: "Status: Shipped\nCarrier: UPS\nTracking: 1Z0000000000000001\nETA: 2026-12-11",
      },
    ]);
    c2.hass = m2.updateState(1, "2026-12-08T10:05:00Z");
    await tick();
    assert.strictEqual(m2.listCalls.length, listCallsBefore + 1, "State change must trigger todo/item/list");
    assert.strictEqual(txt(r2.querySelector(".pkg-name")), "State Refreshed Parcel");

    // Subscription push updates items without entity state change
    m2.push([
      {
        uid: "p-push-refreshed",
        summary: "Push Updated Parcel",
        status: "needs_action",
        description: "Status: Out for Delivery\nCarrier: USPS\nTracking: 9400111899223456781111",
      },
    ]);
    await tick();
    assert.strictEqual(txt(r2.querySelector(".pkg-name")), "Push Updated Parcel");
    assert.strictEqual(txt(r2.querySelector(".status-chip")), "Out for Delivery");

    // Disconnect -> unsubscribes; reconnect -> resubscribes
    const unsubBefore = m2.getUnsubCount();
    const subBefore = m2.getSubCount();
    c2.remove();
    await tick();
    assert.strictEqual(m2.getUnsubCount(), unsubBefore + 1, "Disconnect must unsubscribe");
    w.document.body.appendChild(c2);
    await tick();
    assert.strictEqual(m2.getSubCount(), subBefore + 1, "Reconnect must resubscribe");
  }

  // ---------------------------------------------------------------------------
  // 6. esc() escaping of malicious HTML in package names, carriers, and title
  // ---------------------------------------------------------------------------
  {
    const { card: cEsc } = mountCard(
      [
        {
          uid: "esc-1",
          summary: 'Box <img src=x onerror=alert(1)> & "Quote"',
          status: "needs_action",
          description: "Status: Shipped\nCarrier: <b>USPS</b>\nTracking: 940011189922345678<b>1</b>",
        },
      ],
      { title: "Packages <script>bad()</script>" }
    );
    mounted.push(cEsc);
    await tick();
    const rEsc = cEsc.shadowRoot;
    assert.strictEqual(rEsc.querySelector("img"), null, "Must not render raw <img> in name");
    assert.strictEqual(rEsc.querySelector("b"), null, "Must not render raw <b> in carrier/tracking");
    assert.strictEqual(rEsc.querySelector("script"), null, "Must not render raw <script> in title");
    assert.ok(txt(rEsc.querySelector(".pkg-name")).includes("<img src=x onerror=alert(1)>"));
    assert.ok(txt(rEsc.querySelector(".card-title")).includes("<script>bad()</script>"));
    assert.ok(txt(rEsc.querySelector(".carrier-chip")).includes("<b>USPS</b>"));
  }

  // ---------------------------------------------------------------------------
  // 7. encodeURIComponent for tracking/order IDs with special chars + USPS pattern inference
  // ---------------------------------------------------------------------------
  {
    const { card: cUrl } = mountCard([
      {
        uid: "u-usps-inferred",
        summary: "USPS Inferred",
        status: "needs_action",
        description: "Status: Shipped\nTracking: 9400111899223456783291",
      },
      {
        uid: "u-enc",
        summary: "Encoded Order",
        status: "needs_action",
        description: "Status: Ordered\nSeller: Amazon\nOrder: 111-222&foo=bar",
      },
    ]);
    mounted.push(cUrl);
    await tick();
    const rUrl = cUrl.shadowRoot;
    opened.length = 0;
    rUrl.querySelector('.pkg-row[data-uid="u-usps-inferred"]').click();
    assert.strictEqual(
      opened[opened.length - 1].url,
      "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223456783291"
    );
    rUrl.querySelector('.pkg-row[data-uid="u-enc"]').click();
    assert.strictEqual(
      opened[opened.length - 1].url,
      "https://www.amazon.com/gp/your-account/order-details?orderID=111-222%26foo%3Dbar"
    );
  }

  // ---------------------------------------------------------------------------
  // 8. Shipper in carrier chip, Suggest hidden raw, Maybe chip + Link button
  //    (exact script.package_link call, ok + error toasts, doesn't open URL, esc)
  // ---------------------------------------------------------------------------
  {
    let nextLinkResponse = { response: { ok: false, error: "Target already merged" } };
    const { card: cLink, mock: mLink } = mountCard(
      [
        {
          uid: "s-unk-1",
          summary: "Unknown USPS Package",
          status: "needs_action",
          description: [
            "Status: In Transit",
            "Carrier: USPS",
            "Shipper: Shopify",
            "Tracking: 9400111899223456783291",
            "ETA: 2026-12-09",
            "Suggest: s-target | Ceramic Heater",
          ].join("\n"),
        },
        {
          uid: "s-unk-lower",
          summary: "unknown small parcel",
          status: "needs_action",
          description: [
            "Status: Shipped",
            "Shipper: <b>ParcelHub</b>",
            "Suggest: s-target | Heater <img src=x onerror=alert(1)>",
          ].join("\n"),
        },
        {
          uid: "s-target",
          summary: "Ceramic Heater",
          status: "needs_action",
          description: [
            "Status: Ordered",
            "Seller: Valley Supply",
            "Carrier: USPS",
            "Shipper: Shopify",
            "Tracking: 9400111899223456789900",
          ].join("\n"),
        },
        {
          uid: "s-known-suggest",
          summary: "Terrarium Thermometer",
          status: "needs_action",
          description: [
            "Status: Shipped",
            "Carrier: UPS",
            "Tracking: 1Z999AA10123456784",
            "Suggest: s-target | Ceramic Heater",
          ].join("\n"),
        },
        {
          uid: "s-unk-completed-target",
          summary: "Unknown FedEx Box",
          status: "needs_action",
          description: [
            "Status: Shipped",
            "Carrier: FedEx",
            "Tracking: 123456789012",
            "Suggest: s-done | Delivered Today Box",
          ].join("\n"),
        },
        {
          uid: "s-unk-missing-target",
          summary: "Unknown Missing Target",
          status: "needs_action",
          description: "Status: Shipped\nSuggest: no-such-uid | Ghost Item",
        },
        {
          uid: "s-done",
          summary: "Delivered Today Box",
          status: "completed",
          description: "Status: Delivered\nUpdated: 2026-12-08 09:00",
        },
      ],
      {},
      { onPackageLink: () => nextLinkResponse }
    );
    mounted.push(cLink);
    await tick();
    const rL = cLink.shadowRoot;

    // Shipper shown when there is no Seller
    assert.strictEqual(
      txt(rL.querySelector('.pkg-row[data-uid="s-unk-1"] .carrier-chip')),
      "USPS ···3291 · from Shopify"
    );
    // Shipper NOT shown when Seller is present
    assert.strictEqual(
      txt(rL.querySelector('.pkg-row[data-uid="s-target"] .carrier-chip')),
      "USPS ···9900"
    );
    // Shipper-only (no carrier/seller/tracking) and escaped HTML
    assert.strictEqual(
      txt(rL.querySelector('.pkg-row[data-uid="s-unk-lower"] .carrier-chip')),
      "from <b>ParcelHub</b>"
    );
    assert.strictEqual(rL.querySelector("b"), null, "Shipper HTML must be escaped");
    assert.strictEqual(rL.querySelector("img"), null, "Suggest name HTML must be escaped");

    // Suggest line must NEVER be shown raw anywhere
    const allText = txt(rL);
    assert.ok(!allText.includes("Suggest:"), "Must never display raw 'Suggest:'");
    assert.ok(!allText.includes("s-target |"), "Must never display raw suggest uid/pipe");
    assert.ok(!allText.includes("no-such-uid"), "Must never display raw suggest uid");

    // Maybe chip shown ONLY for Unknown… rows whose Suggest uid matches another listed open item
    const sug1 = rL.querySelector('.pkg-suggest[data-suggest-for="s-unk-1"]');
    assert.ok(sug1, "Unknown row with matching open Suggest uid must show suggestion line");
    assert.strictEqual(txt(sug1.querySelector(".suggest-text")), "Maybe: Ceramic Heater?");
    assert.strictEqual(txt(sug1.querySelector(".suggest-link-btn")), "Link");

    const sugLower = rL.querySelector('.pkg-suggest[data-suggest-for="s-unk-lower"]');
    assert.ok(sugLower, "Case-insensitive 'unknown' row must show suggestion line");
    assert.strictEqual(txt(sugLower.querySelector(".suggest-text")), "Maybe: Heater <img src=x onerror=alert(1)>?");

    assert.strictEqual(
      rL.querySelector('.pkg-suggest[data-suggest-for="s-known-suggest"]'),
      null,
      "Non-Unknown row must not show suggestion line"
    );
    assert.strictEqual(
      rL.querySelector('.pkg-suggest[data-suggest-for="s-unk-completed-target"]'),
      null,
      "Suggest pointing to completed item must not show suggestion line"
    );
    assert.strictEqual(
      rL.querySelector('.pkg-suggest[data-suggest-for="s-unk-missing-target"]'),
      null,
      "Suggest pointing to missing item must not show suggestion line"
    );

    // Tap Link -> error toast + exact call + does NOT open tracking URL
    const opensBeforeLink = opened.length;
    sug1.querySelector(".suggest-link-btn").click();
    await tick();
    assert.strictEqual(opened.length, opensBeforeLink, "Link button must not trigger row's tracking URL");
    assert.deepStrictEqual(mLink.wsCalls[mLink.wsCalls.length - 1], {
      type: "call_service",
      domain: "script",
      service: "package_link",
      service_data: { from_uid: "s-unk-1", to_uid: "s-target" },
      return_response: true,
    });
    assert.strictEqual(toasts[toasts.length - 1], "⚠️ Couldn't link: Target already merged");
    assert.ok(rL.querySelector('.pkg-row[data-uid="s-unk-1"]'), "Row stays after link error");

    // Tap Link -> ok toast + exact call + does NOT open tracking URL
    nextLinkResponse = { response: { ok: true, summary: "Linked into Ceramic Heater" } };
    rL.querySelector('.pkg-suggest[data-suggest-for="s-unk-1"] .suggest-link-btn').click();
    await tick();
    assert.strictEqual(opened.length, opensBeforeLink, "Link button must not trigger row's tracking URL");
    assert.deepStrictEqual(mLink.wsCalls[mLink.wsCalls.length - 1], {
      type: "call_service",
      domain: "script",
      service: "package_link",
      service_data: { from_uid: "s-unk-1", to_uid: "s-target" },
      return_response: true,
    });
    assert.strictEqual(toasts[toasts.length - 1], "✓ Linked into Ceramic Heater");
    assert.strictEqual(rL.querySelector('.pkg-row[data-uid="s-unk-1"]'), null, "Linked source row removed");
  }

  // ---------------------------------------------------------------------------
  // 9. Long-press -> Link To… inline list (other open items only, not itself,
  //    not completed), push preservation, Cancel / Escape, picking sends exact
  //    call and toasts (error + ok)
  // ---------------------------------------------------------------------------
  {
    let nextPickRes = { response: { ok: false, error: "Merge rejected" } };
    const initialLinkItems = [
      {
        uid: "l-1",
        summary: "Unknown UPS Package",
        status: "needs_action",
        description: "Status: In Transit\nCarrier: UPS\nTracking: 1Z999AA10123456784\nETA: 2026-12-09",
      },
      {
        uid: "l-2",
        summary: "Moss Starter Kit",
        status: "needs_action",
        description: "Status: Shipped\nSeller: Meadow Co\nCarrier: UPS\nTracking: 1Z999AA10123455555\nETA: 2026-12-10",
      },
      {
        uid: "l-3",
        summary: "Heat Mat",
        status: "needs_action",
        description: "Status: Ordered\nSeller: Amazon\nOrder: 111-3333333-4444444\nETA: 2026-12-12",
      },
      {
        uid: "l-done",
        summary: "Delivered Book",
        status: "completed",
        description: "Status: Delivered\nUpdated: 2026-12-08 08:30",
      },
    ];
    const { card: cPick, mock: mPick } = mountCard(
      initialLinkItems,
      {},
      { onPackageLink: () => nextPickRes }
    );
    mounted.push(cPick);
    await tick();
    const rP = cPick.shadowRoot;

    // Long-press l-1 -> menu -> click Link To…
    const row1 = rP.querySelector('.pkg-row[data-uid="l-1"]');
    row1.dispatchEvent(new w.MouseEvent("pointerdown", { clientX: 10, clientY: 10, button: 0, bubbles: true }));
    await tick(540);
    row1.dispatchEvent(new w.MouseEvent("pointerup", { clientX: 10, clientY: 10, bubbles: true }));
    assert.ok(rP.querySelector('.pkg-menu[data-uid="l-1"]'), "Long-press opens action bar");
    rP.querySelector('[data-menu-link="l-1"]').click();

    const picker = rP.querySelector('.pkg-link-picker[data-uid="l-1"]');
    assert.ok(picker, "Link To… opens inline picker");
    const optBtns = [...picker.querySelectorAll("[data-link-to]")];
    assert.deepStrictEqual(
      optBtns.map((b) => b.dataset.linkTo),
      ["l-2", "l-3"],
      "Link To… must list ONLY other open items (not itself, not completed)"
    );
    assert.strictEqual(txt(optBtns[0].querySelector(".link-opt-name")), "Moss Starter Kit");
    assert.strictEqual(txt(optBtns[0].querySelector(".link-opt-sub")), "Meadow Co · UPS ···5555");
    assert.strictEqual(txt(optBtns[1].querySelector(".link-opt-name")), "Heat Mat");
    assert.strictEqual(txt(optBtns[1].querySelector(".link-opt-sub")), "Amazon");

    // Push while Link To… is open MUST NOT wipe picker state
    mPick.push(initialLinkItems);
    await tick();
    assert.ok(rP.querySelector('.pkg-link-picker[data-uid="l-1"]'), "Push must not wipe Link To… picker");

    // Cancel closes picker
    rP.querySelector('[data-link-cancel="l-1"]').click();
    assert.strictEqual(rP.querySelector(".pkg-link-picker"), null, "Cancel must close Link To… picker");

    // Escape closes picker
    rP.querySelector('.pkg-row[data-uid="l-1"]').dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    rP.querySelector('[data-menu-link="l-1"]').click();
    assert.ok(rP.querySelector('.pkg-link-picker[data-uid="l-1"]'));
    rP.querySelector(".pkg-link-picker").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.strictEqual(rP.querySelector(".pkg-link-picker"), null, "Escape must close Link To… picker");

    // Only one row in picker/menu mode at a time
    rP.querySelector('.pkg-row[data-uid="l-1"]').dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    rP.querySelector('[data-menu-link="l-1"]').click();
    rP.querySelector('.pkg-row[data-uid="l-2"]').dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    assert.strictEqual(rP.querySelector(".pkg-link-picker"), null, "Opening menu on another row closes previous picker");
    assert.ok(rP.querySelector('.pkg-menu[data-uid="l-2"]'));

    // Re-open Link To… on l-1 and pick l-2 (error then ok)
    rP.querySelector('.pkg-row[data-uid="l-1"]').dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    rP.querySelector('[data-menu-link="l-1"]').click();
    rP.querySelector('[data-link-to="l-2"]').click();
    await tick();
    assert.deepStrictEqual(mPick.wsCalls[mPick.wsCalls.length - 1], {
      type: "call_service",
      domain: "script",
      service: "package_link",
      service_data: { from_uid: "l-1", to_uid: "l-2" },
      return_response: true,
    });
    assert.strictEqual(toasts[toasts.length - 1], "⚠️ Couldn't link: Merge rejected");
    assert.ok(rP.querySelector('.pkg-link-picker[data-uid="l-1"]'), "Picker stays open after link error");

    nextPickRes = { response: { ok: true, summary: "Linked into Moss Starter Kit" } };
    rP.querySelector('[data-link-to="l-2"]').click();
    await tick();
    assert.deepStrictEqual(mPick.wsCalls[mPick.wsCalls.length - 1], {
      type: "call_service",
      domain: "script",
      service: "package_link",
      service_data: { from_uid: "l-1", to_uid: "l-2" },
      return_response: true,
    });
    assert.strictEqual(toasts[toasts.length - 1], "✓ Linked into Moss Starter Kit");
    assert.strictEqual(rP.querySelector(".pkg-link-picker"), null, "Picker closes on link success");
    assert.strictEqual(rP.querySelector('.pkg-row[data-uid="l-1"]'), null, "Source row removed on link success");
  }

  mounted.forEach((c) => c.remove());
  console.log("PACKAGES CARD TESTS PASSED. OPENED:", opened.length, "TOASTS:", toasts.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
