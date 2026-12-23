const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;

// Pin "now" to Tue Dec 8, 2026 12:00 PM Phoenix time (UTC-7) -> 19:00 UTC so todayStr() === "2026-12-08"
const RealDate = w.Date;
const mockNowMs = Date.parse("2026-12-08T19:00:00Z");
class MockDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(mockNowMs);
    else super(...args);
  }
  static now() { return mockNowMs; }
}
w.Date = MockDate;

w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const sk = (date, hr = 12) => Date.parse(`${date}T07:00:00Z`) + hr * 3600000;

const toasts = [];
w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));

function mountReptile(initialData) {
  const subs = {};
  const svcCalls = [];
  const data = {
    "todo.reptiles": [],
    "todo.reptile_log": [],
    "todo.reptile_freezer": [],
    "todo.reptile_briefing": [],
    ...initialData,
  };
  const hass = {
    states: {},
    connection: {
      subscribeMessage: (cb, msg) => {
        subs[msg.entity_id] = cb;
        setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
        return Promise.resolve(() => { delete subs[msg.entity_id]; });
      },
      sendMessagePromise: async () => ({ response: { ok: true, summary: "ok", id: "x" } }),
    },
    callService: async (domain, service, serviceData) => {
      svcCalls.push(JSON.parse(JSON.stringify({ domain, service, data: serviceData })));
    },
  };
  const card = w.document.createElement("reptile-room-card");
  card.setConfig({});
  w.document.body.appendChild(card);
  card.hass = hass;
  return { card, svcCalls };
}

function getByAnimalRows(root) {
  const modal = root.querySelector(".modal");
  assert.ok(modal, "Money modal must be open");
  const sects = [...modal.querySelectorAll(".sect")];
  const bySect = sects.find((el) => txt(el) === "By Animal");
  assert.ok(bySect, "By Animal section must exist");
  const rows = [];
  let cur = bySect.nextElementSibling;
  while (cur && cur.classList.contains("kv")) {
    const spans = cur.querySelectorAll("span");
    rows.push({
      label: txt(spans[0]),
      value: txt(spans[1]),
      muted: cur.classList.contains("muted"),
    });
    cur = cur.nextElementSibling;
  }
  return rows;
}

function parseLeadingMoney(s) {
  const m = /^(−|-)?\$(\d+(?:\.\d+)?)/.exec(s.trim());
  assert.ok(m, `Expected dollar amount at start of "${s}"`);
  return (m[1] ? -1 : 1) * parseFloat(m[2]);
}

function getAllTimeSpent(root) {
  // the summary row of the Money popup (All Time picked): In · Spent · Net
  assert.ok(root.querySelector('[data-mper="all"]').classList.contains("on"), "All Time picked");
  const cell = root.querySelectorAll(".modal .msum > div")[1];
  assert.ok(cell && txt(cell.querySelector(".muted")) === "Spent", "Spent in the summary row");
  return parseLeadingMoney(txt(cell.querySelector(".big")));
}

async function run() {
  const mounted = [];

  // =========================================================================
  // 1. Freezer log display: plural, singular, no-plural, missing item, dates
  //    (current year "Dec 2" & previous year "Dec 2, 2025"), non-freezer logs,
  //    Freezer History recounts, and "Editing:" header
  // =========================================================================
  {
    const { card, svcCalls } = mountReptile({
      "todo.reptiles": [
        { uid: "a1", summary: "Bramble", description: J({ id: "bramble", species: "Ball python", feedDays: 7, freezerItem: "smallrat" }) },
      ],
      "todo.reptile_freezer": [
        { uid: "z1", summary: "Small rat", description: J({ id: "smallrat", name: "Small rat", plural: "small rats", unitCost: 2.47, source: "order" }) },
        { uid: "z2", summary: "Hopper mouse", description: J({ id: "hopper", name: "Hopper mouse", unitCost: 1.5, source: "shop" }) },
      ],
      "todo.reptile_log": [
        { uid: "fb_pl", summary: "2026-12-02 · Freezer · Bought 40 · smallrat · $98.80", description: J({ id: "fb1", type: "freezer", item: "smallrat", kind: "buy", qty: 40, price: 98.8, date: "2026-12-02", sortKey: sk("2026-12-02", 10) }) },
        { uid: "fb_sg", summary: "2026-12-03 · Freezer · Bought 1 · smallrat · $2.50", description: J({ id: "fb2", type: "freezer", item: "smallrat", kind: "buy", qty: 1, price: 2.5, date: "2026-12-03", sortKey: sk("2026-12-03", 10) }) },
        { uid: "fb_old", summary: "2025-12-02 · Freezer · Bought 10 · hopper · $15", description: J({ id: "fb3", type: "freezer", item: "hopper", kind: "buy", qty: 10, price: 15, date: "2025-12-02", sortKey: sk("2025-12-02", 10) }) },
        { uid: "fc_pl", summary: "2026-12-04 · Freezer · Recount 12 · smallrat", description: J({ id: "fc1", type: "freezer", item: "smallrat", kind: "count", qty: 12, date: "2026-12-04", sortKey: sk("2026-12-04", 10) }) },
        { uid: "fc_miss", summary: "2025-11-20 · Freezer · Recount 5 · ghost_item", description: J({ id: "fc2", type: "freezer", item: "ghost_item", kind: "count", qty: 5, date: "2025-11-20", sortKey: sk("2025-11-20", 10) }) },
        { uid: "fb_miss", summary: "2026-12-05 · Freezer · Bought 3 · ghost_item · $9", description: J({ id: "fb4", type: "freezer", item: "ghost_item", kind: "buy", qty: 3, price: 9, date: "2026-12-05", sortKey: sk("2026-12-05", 10) }) },
        { uid: "e_cur", summary: "2026-12-01 · Bramble · Expense · Heat bulb · $18", description: J({ id: "e1", type: "expense", animalId: "bramble", what: "Heat bulb", price: 18, cat: "Heat / Light", date: "2026-12-01", sortKey: sk("2026-12-01", 10) }) },
        { uid: "e_old", summary: "2025-10-15 · General · Expense · Tongs · $12", description: J({ id: "e2", type: "expense", what: "Tongs", price: 12, cat: "Supplies", date: "2025-10-15", sortKey: sk("2025-10-15", 10) }) },
        { uid: "pl_cur", summary: "pull", description: J({ id: "pl1", type: "freezer", item: "smallrat", kind: "pull", qty: 1, animalId: "bramble", date: "2026-12-06", sortKey: sk("2026-12-06", 11) }) },
        { uid: "pl_old", summary: "pull", description: J({ id: "pl2", type: "freezer", item: "hopper", kind: "pull", qty: 1, animalId: "bramble", date: "2025-12-02", sortKey: sk("2025-12-02", 11) }) },
        { uid: "fd_cur", summary: "2026-12-06 · Bramble · Fed · Small rat · 55 g", description: J({ id: "fd1", type: "feed", animalId: "bramble", freezerItem: "smallrat", prey: "Small rat", preyG: 55, date: "2026-12-06", sortKey: sk("2026-12-06", 10) }) },
        { uid: "fd_old", summary: "2025-12-02 · Bramble · Fed · Hopper mouse · 14 g", description: J({ id: "fd2", type: "feed", animalId: "bramble", freezerItem: "hopper", prey: "Hopper mouse", preyG: 14, date: "2025-12-02", sortKey: sk("2025-12-02", 10) }) },
      ],
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    // 1a. Money modal Every Purchase lines
    r.getElementById("moneyopen").click(); await tick();
    r.querySelector('[data-mper="all"]').click(); await tick(); r.querySelector('[data-mtab="buys"]').click(); await tick();
    // (Transactions are Money rows since Reptile R5; the log-line wording is still what _formatLog gives Freezer History, Recent and Edit)
    assert.ok(r.querySelector(".modal [data-mentry]"), "Transactions are Money rows");
    const moneyLines = card._model().spend.moneySpends.map((e) => card._formatLog(e.item));
    assert.ok(moneyLines.includes("Dec 2 · Freezer · Bought 40 Small Rats · $98.80"), `Missing plural freezer buy: ${moneyLines.join(" | ")}`);
    assert.ok(moneyLines.includes("Dec 3 · Freezer · Bought 1 Small Rat · $2.50"), `Missing singular freezer buy: ${moneyLines.join(" | ")}`);
    assert.ok(moneyLines.includes("Dec 2, 2025 · Freezer · Bought 10 Hopper Mouse · $15"), `Missing prev-year no-plural buy: ${moneyLines.join(" | ")}`);
    assert.ok(moneyLines.includes("Dec 5 · Freezer · Bought 3 ghost_item · $9"), `Missing fallback-id buy: ${moneyLines.join(" | ")}`);
    assert.ok(moneyLines.includes("Dec 1 · Bramble · Expense · Heat bulb · $18"), `Missing current-year expense date: ${moneyLines.join(" | ")}`);
    assert.ok(moneyLines.includes("Oct 15, 2025 · General · Expense · Tongs · $12"), `Missing prev-year expense date: ${moneyLines.join(" | ")}`);
    assert.ok(!moneyLines.some((l) => /smallrat|\b2026-|\b2025-/.test(l)), "Must not show raw freezer id or ISO date in Money modal");

    // 1b. Edit popup "Editing:" header shows display name + short date
    r.querySelector("[data-mentry='fb_pl']").click(); await tick(); r.getElementById("mentryedit").click(); await tick();
    const editHead = txt(r.querySelector(".logedit .muted"));
    assert.strictEqual(editHead, "Editing Dec 2 · Freezer · Bought 40 Small Rats · $98.80");
    r.getElementById("le_qty").value = "42";
    r.getElementById("lesave").click(); await tick();
    assert.strictEqual(svcCalls[svcCalls.length - 1].service, "update_item");
    assert.strictEqual(JSON.parse(svcCalls[svcCalls.length - 1].data.description).qty, 42);
    assert.ok(toasts[toasts.length - 1].startsWith("✅ Saved:"));
    r.getElementById("close").click(); await tick();

    // 1c. Freezer modal shows Freezer History including Recount lines + Editing header
    r.getElementById("fzopen").click(); await tick();
    const fzLines = [...r.querySelectorAll(".modal .logline")].map((el) => txt(el.querySelector("div > div")));
    assert.ok(fzLines.includes("Dec 4 · Freezer · Recount 12 Small Rats"), `Missing recount line: ${fzLines.join(" | ")}`);
    assert.ok(fzLines.includes("Nov 20, 2025 · Freezer · Recount 5 ghost_item"), `Missing prev-year missing-id recount: ${fzLines.join(" | ")}`);
    assert.ok(fzLines.includes("Dec 2 · Freezer · Bought 40 Small Rats · $98.80"));
    r.querySelector("[data-editlog='fc_pl']").click(); await tick();
    assert.strictEqual(txt(r.querySelector(".logedit .muted")), "Editing Dec 4 · Freezer · Recount 12 Small Rats");
    r.getElementById("close").click(); await tick();

    // 1d. Animal modal Recent list formats dates for every reptile log line
    r.querySelector("[data-open='a1']").click(); await tick();
    const anLines = [...r.querySelectorAll(".modal .logline")].map((el) => txt(el.querySelector("div > div")));
    assert.ok(anLines.includes("Dec 6 · Fed · Small rat · 55 g"), `Missing current-year feed: ${anLines.join(" | ")}`);
    assert.ok(anLines.includes("Dec 2, 2025 · Fed · Hopper mouse · 14 g"), `Missing prev-year feed: ${anLines.join(" | ")}`);
    assert.ok(anLines.includes("Dec 1 · Expense · Heat bulb · $18"), `Missing current-year animal expense: ${anLines.join(" | ")}`);
    assert.ok(!anLines.some((l) => /\b2026-|\b2025-/.test(l)), "Must not show ISO dates in Animal Recent");
    r.getElementById("close").click(); await tick();
  }

  // =========================================================================
  // 2. Money popup "By Animal": weighted average unit cost across two buys,
  //    feed/refuse with freezerItem, fromShop without price, tied & untied
  //    non-food expenses, archived animal (muted), In Freezer (Unused),
  //    sorting, and exact sum to All Time Spent WITHOUT Unallocated Food row
  // =========================================================================
  {
    const logs = [
      // Two smallrat buys at different prices: 20 @ $40 ($2.00) + 30 @ $90 ($3.00) -> weighted avg = $130 / 50 = $2.60
      { uid: "b1", summary: "2026-06-01 · Freezer · Bought 20 · smallrat · $40", description: J({ id: "b1", type: "freezer", item: "smallrat", kind: "buy", qty: 20, price: 40, date: "2026-06-01", sortKey: sk("2026-06-01", 9) }) },
      { uid: "b2", summary: "2026-09-01 · Freezer · Bought 30 · smallrat · $90", description: J({ id: "b2", type: "freezer", item: "smallrat", kind: "buy", qty: 30, price: 90, date: "2026-09-01", sortKey: sk("2026-09-01", 9) }) },
      // One fuzzy buy: 10 @ $15 ($1.50)
      { uid: "b3", summary: "2026-08-01 · Freezer · Bought 10 · fuzzy · $15", description: J({ id: "b3", type: "freezer", item: "fuzzy", kind: "buy", qty: 10, price: 15, date: "2026-08-01", sortKey: sk("2026-08-01", 9) }) },
      // Freezer deducts on Pulled now (not on Fed): pulls matching the feeds below
      { uid: "pu1", summary: "Pulled 8 smallrat", description: J({ id: "pu1", type: "freezer", item: "smallrat", kind: "pull", qty: 8, date: "2026-10-10", sortKey: sk("2026-10-10", 13) }) },
      { uid: "pu2", summary: "Pulled 4 fuzzy", description: J({ id: "pu2", type: "freezer", item: "fuzzy", kind: "pull", qty: 4, date: "2026-10-14", sortKey: sk("2026-10-14", 13) }) },
      // Alpha: 5 feeds + 1 refuse of smallrat (6 * $2.60 = $15.60) + 1 fromShop without price ($0)
      ...Array.from({ length: 5 }, (_, i) => ({
        uid: `af${i}`, summary: `2026-10-0${i + 1} · Alpha · Fed`,
        description: J({ id: `af${i}`, type: "feed", animalId: "alpha", freezerItem: "smallrat", date: `2026-10-0${i + 1}`, sortKey: sk(`2026-10-0${i + 1}`, 12) }),
      })),
      { uid: "ar1", summary: "2026-10-08 · Alpha · Refused", description: J({ id: "ar1", type: "refuse", animalId: "alpha", freezerItem: "smallrat", date: "2026-10-08", sortKey: sk("2026-10-08", 12) }) },
      { uid: "ashop", summary: "2026-10-09 · Alpha · Fed · Shop rat", description: J({ id: "ashop", type: "feed", animalId: "alpha", fromShop: true, prey: "Shop rat", date: "2026-10-09", sortKey: sk("2026-10-09", 12) }) },
      // Beta: 4 feeds of fuzzy (4 * $1.50 = $6)
      ...Array.from({ length: 4 }, (_, i) => ({
        uid: `bf${i}`, summary: `2026-10-1${i} · Beta · Fed`,
        description: J({ id: `bf${i}`, type: "feed", animalId: "beta", freezerItem: "fuzzy", date: `2026-10-1${i}`, sortKey: sk(`2026-10-1${i}`, 12) }),
      })),
      // Gamma (archived): 2 feeds of smallrat (2 * $2.60 = $5.20)
      { uid: "gf1", summary: "2026-07-01 · Gamma · Fed", description: J({ id: "gf1", type: "feed", animalId: "gamma", freezerItem: "smallrat", date: "2026-07-01", sortKey: sk("2026-07-01", 12) }) },
      { uid: "gf2", summary: "2026-07-15 · Gamma · Fed", description: J({ id: "gf2", type: "feed", animalId: "gamma", freezerItem: "smallrat", date: "2026-07-15", sortKey: sk("2026-07-15", 12) }) },
      // Non-food expenses: Alpha $12, Gamma $8, untied General $10
      { uid: "ex1", summary: "2026-10-02 · Alpha · Expense · Heat bulb · $12", description: J({ id: "ex1", type: "expense", animalId: "alpha", what: "Heat bulb", price: 12, cat: "Heat / Light", date: "2026-10-02", sortKey: sk("2026-10-02", 14) }) },
      { uid: "ex2", summary: "2026-07-05 · Gamma · Expense · Hide · $8", description: J({ id: "ex2", type: "expense", animalId: "gamma", what: "Hide", price: 8, cat: "Supplies", date: "2026-07-05", sortKey: sk("2026-07-05", 14) }) },
      { uid: "ex3", summary: "2026-10-03 · General · Expense · Tongs · $10", description: J({ id: "ex3", type: "expense", what: "Tongs", price: 10, cat: "Supplies", date: "2026-10-03", sortKey: sk("2026-10-03", 14) }) },
    ];

    const { card } = mountReptile({
      "todo.reptiles": [
        { uid: "u_a", summary: "Alpha", description: J({ id: "alpha", species: "Boa", feedDays: 14, freezerItem: "smallrat" }) },
        { uid: "u_b", summary: "Beta", description: J({ id: "beta", species: "Corn snake", feedDays: 7, freezerItem: "fuzzy" }) },
        { uid: "u_g", summary: "Gamma", description: J({ id: "gamma", species: "Python", archived: true }) },
      ],
      "todo.reptile_freezer": [
        // Stored unitCost 9.99 must be overridden by weighted avg $2.60
        { uid: "fz1", summary: "Small rat", description: J({ id: "smallrat", name: "Small rat", plural: "small rats", unitCost: 9.99 }) },
        { uid: "fz2", summary: "Fuzzy mouse", description: J({ id: "fuzzy", name: "Fuzzy mouse", plural: "fuzzy mice", unitCost: 1.5 }) },
      ],
      "todo.reptile_log": logs,
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    r.getElementById("moneyopen").click(); await tick();
    r.querySelector('[data-mper="all"]').click(); await tick(); r.querySelector('[data-mtab="entity"]').click(); await tick();
    const allSpent = getAllTimeSpent(r);
    assert.strictEqual(allSpent, 175, "All Time Spent = 40+90+15+12+8+10 = 175");

    const rows = getByAnimalRows(r);
    assert.deepStrictEqual(
      rows.map((x) => x.label),
      ["Alpha", "Gamma", "Beta", "General", "In Freezer (Unused)"],
      "Sorted by amount descending with General and In Freezer (Unused) last, and no Unallocated Food row"
    );
    assert.strictEqual(rows[0].value, "$27.60 (Food $15.60 · Other $12)");
    assert.strictEqual(rows[0].muted, false);
    assert.strictEqual(rows[1].value, "$13.20 (Food $5.20 · Other $8)");
    assert.strictEqual(rows[1].muted, true, "Archived animal row must be muted");
    assert.strictEqual(rows[2].value, "$6 (Food $6)");
    assert.strictEqual(rows[3].value, "$10");
    assert.strictEqual(rows[4].value, "$118.20", "In Freezer = 42*2.60 (109.20) + 6*1.50 (9.00) = 118.20");

    const sumRows = rows.reduce((s, x) => s + parseLeadingMoney(x.value), 0);
    assert.strictEqual(Math.round(sumRows * 100), Math.round(allSpent * 100), "By Animal rows must sum to All Time Spent exactly");
    r.getElementById("close").click(); await tick();
  }

  // =========================================================================
  // 3. Negative Unallocated Food (live with price + fallback unitCost before
  //    any purchase) AND exact sum to All Time Spent
  // =========================================================================
  {
    const { card } = mountReptile({
      "todo.reptiles": [
        { uid: "u1", summary: "Delta", description: J({ id: "delta", species: "Kingsnake", feedDays: 7, freezerItem: "smallrat" }) },
      ],
      "todo.reptile_freezer": [
        { uid: "fz1", summary: "Small rat", description: J({ id: "smallrat", name: "Small rat", plural: "small rats" }) },
        // No priced buys for pinky -> fallback to stored unitCost 1.25
        { uid: "fz2", summary: "Pinky mouse", description: J({ id: "pinky", name: "Pinky mouse", plural: "pinky mice", unitCost: 1.25 }) },
      ],
      "todo.reptile_log": [
        { uid: "b1", summary: "2026-11-01 · Freezer · Bought 10 · smallrat · $20", description: J({ id: "b1", type: "freezer", item: "smallrat", kind: "buy", qty: 10, price: 20, date: "2026-11-01", sortKey: sk("2026-11-01", 9) }) },
        { uid: "pu3", summary: "Pulled 2 smallrat", description: J({ id: "pu3", type: "freezer", item: "smallrat", kind: "pull", qty: 2, date: "2026-11-12", sortKey: sk("2026-11-12", 11) }) },
        // 2 smallrat ($4) + 1 live with price ($4.50) + 1 fromShop without price ($0) + 2 pinky at fallback $1.25 ($2.50) = $11
        { uid: "f1", summary: "2026-11-05 · Delta · Fed", description: J({ id: "f1", type: "feed", animalId: "delta", freezerItem: "smallrat", date: "2026-11-05", sortKey: sk("2026-11-05", 12) }) },
        { uid: "f2", summary: "2026-11-12 · Delta · Fed", description: J({ id: "f2", type: "feed", animalId: "delta", freezerItem: "smallrat", date: "2026-11-12", sortKey: sk("2026-11-12", 12) }) },
        { uid: "f3", summary: "2026-11-19 · Delta · Fed · Live", description: J({ id: "f3", type: "feed", animalId: "delta", live: true, price: 4.5, date: "2026-11-19", sortKey: sk("2026-11-19", 12) }) },
        { uid: "f4", summary: "2026-11-26 · Delta · Fed · Shop", description: J({ id: "f4", type: "feed", animalId: "delta", fromShop: true, date: "2026-11-26", sortKey: sk("2026-11-26", 12) }) },
        { uid: "f5", summary: "2026-12-01 · Delta · Fed", description: J({ id: "f5", type: "feed", animalId: "delta", freezerItem: "pinky", date: "2026-12-01", sortKey: sk("2026-12-01", 12) }) },
        { uid: "f6", summary: "2026-12-04 · Delta · Fed", description: J({ id: "f6", type: "feed", animalId: "delta", freezerItem: "pinky", date: "2026-12-04", sortKey: sk("2026-12-04", 12) }) },
      ],
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    r.getElementById("moneyopen").click(); await tick();
    r.querySelector('[data-mper="all"]').click(); await tick(); r.querySelector('[data-mtab="entity"]').click(); await tick();
    const allSpent = getAllTimeSpent(r);
    assert.strictEqual(allSpent, 20);

    const rows = getByAnimalRows(r);
    assert.deepStrictEqual(rows.map((x) => x.label), ["Delta", "In Freezer (Unused)", "Unallocated Food"]);
    assert.strictEqual(rows[0].value, "$11 (Food $11)");
    assert.strictEqual(rows[1].value, "$16");
    assert.strictEqual(rows[2].value, "−$7");

    const sumRows = rows.reduce((s, x) => s + parseLeadingMoney(x.value), 0);
    assert.strictEqual(Math.round(sumRows * 100), Math.round(allSpent * 100), "Rows including negative Unallocated Food must sum to All Time Spent exactly");
    r.getElementById("close").click(); await tick();
  }

  // =========================================================================
  // 4. Positive Unallocated Food (Recount shows fewer feeders remaining)
  // =========================================================================
  {
    const { card } = mountReptile({
      "todo.reptiles": [
        { uid: "u1", summary: "Echo", description: J({ id: "echo", species: "Hognose", feedDays: 7, freezerItem: "smallrat" }) },
      ],
      "todo.reptile_freezer": [
        { uid: "fz1", summary: "Small rat", description: J({ id: "smallrat", name: "Small rat", plural: "small rats" }) },
      ],
      "todo.reptile_log": [
        { uid: "b1", summary: "2026-11-01 · Freezer · Bought 10 · smallrat · $25", description: J({ id: "b1", type: "freezer", item: "smallrat", kind: "buy", qty: 10, price: 25, date: "2026-11-01", sortKey: sk("2026-11-01", 9) }) },
        { uid: "f1", summary: "2026-11-05 · Echo · Fed", description: J({ id: "f1", type: "feed", animalId: "echo", freezerItem: "smallrat", date: "2026-11-05", sortKey: sk("2026-11-05", 12) }) },
        { uid: "f2", summary: "2026-11-12 · Echo · Fed", description: J({ id: "f2", type: "feed", animalId: "echo", freezerItem: "smallrat", date: "2026-11-12", sortKey: sk("2026-11-12", 12) }) },
        // Recount says 5 left (3 unaccounted for -> $7.50 Unallocated Food)
        { uid: "rc1", summary: "2026-11-15 · Freezer · Recount 5 · smallrat", description: J({ id: "rc1", type: "freezer", item: "smallrat", kind: "count", qty: 5, date: "2026-11-15", sortKey: sk("2026-11-15", 12) }) },
      ],
    });
    mounted.push(card);
    await tick(40);
    const r = card.shadowRoot;

    r.getElementById("moneyopen").click(); await tick();
    r.querySelector('[data-mper="all"]').click(); await tick(); r.querySelector('[data-mtab="entity"]').click(); await tick();
    const allSpent = getAllTimeSpent(r);
    assert.strictEqual(allSpent, 25);

    const rows = getByAnimalRows(r);
    assert.deepStrictEqual(rows.map((x) => x.label), ["Echo", "In Freezer (Unused)", "Unallocated Food"]);
    assert.strictEqual(rows[0].value, "$5 (Food $5)");
    assert.strictEqual(rows[1].value, "$12.50");
    assert.strictEqual(rows[2].value, "$7.50");

    const sumRows = rows.reduce((s, x) => s + parseLeadingMoney(x.value), 0);
    assert.strictEqual(Math.round(sumRows * 100), Math.round(allSpent * 100), "Rows including positive Unallocated Food must sum to All Time Spent exactly");
    r.getElementById("close").click(); await tick();
  }

  mounted.forEach((c) => c.remove());
  console.log("test11 passed (reptile freezer display & By Animal food cost)");
}

run().catch((e) => { console.error(e); process.exit(1); });
