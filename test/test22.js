// Reptile Room Feeding List section: ordering (smallest prey first, quarantine last),
// freezer pull summary with short-stock warning, and tapping a row opens the animal modal.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));

const FRI = Date.UTC(2026, 11, 11, 19), MON = Date.UTC(2026, 11, 14, 19);
w.Date.now = () => FRI;
const { todayStr, addDays } = w.ARC;
const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

const oldDate = addDays(todayStr(), -21);
const buyDate = addDays(todayStr(), -5);

const data = {
  "todo.reptiles": [
    { uid: "u2", summary: "Liam's Ball", description: J({ id: "bp_liam", species: "Ball python", enclosure: "Quarantine", feedDays: 14, prey: "Small rat (50-60 g)", freezerItem: "smallrat" }) },
    { uid: "u3", summary: "Jennie's King", description: J({ id: "king_jennie", species: "Kingsnake", feedDays: 14, prey: "Small rat (60-80 g)", freezerItem: "smallrat" }) },
    { uid: "u1", summary: "Corn", description: J({ id: "corn", species: "Corn snake", feedDays: 7, prey: "Small pinky mouse (1-2 g), F/T", freezerItem: "pinky" }) },
  ],
  "todo.reptile_log": [
    { uid: "l1", summary: "fed", description: J({ id: "a1", animalId: "corn", type: "feed", date: oldDate, sortKey: 1 }) },
    { uid: "l2", summary: "fed", description: J({ id: "a2", animalId: "bp_liam", type: "feed", date: oldDate, sortKey: 2 }) },
    { uid: "l3", summary: "fed", description: J({ id: "a3", animalId: "king_jennie", type: "feed", date: oldDate, sortKey: 3 }) },
    { uid: "f1", summary: "buy", description: J({ id: "a4", type: "freezer", item: "smallrat", kind: "buy", qty: 1, date: buyDate, sortKey: 4 }) },
    { uid: "f2", summary: "buy", description: J({ id: "a5", type: "freezer", item: "pinky", kind: "buy", qty: 0, date: buyDate, sortKey: 5 }) },
  ],
  "todo.reptile_freezer": [
    { uid: "z1", summary: "Small rat", description: J({ id: "smallrat", name: "Small rat", low: 2, source: "order", vendor: "RodentPro" }) },
    { uid: "z2", summary: "Pinky", description: J({ id: "pinky", name: "Pinky mouse", low: 2, source: "shop", vendor: "Reptile Junction" }) },
  ],
  "todo.reptile_briefing": [],
};

const calls = [];
const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => {
      setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
      return Promise.resolve(() => {});
    },
    sendMessagePromise: async (m) => { calls.push(m.service + " " + JSON.stringify(m.service_data)); return ({ response: { ok: true, summary: "x", id: "x1" } }); },
  },
  callService: async (d, sv, x) => { calls.push(d + "." + sv + " " + JSON.stringify(x)); },
};

const R = w.document.createElement("reptile-room-card");
R.setConfig({});
w.document.body.appendChild(R);
R.hass = hass;

setTimeout(async () => {
  try {
    const r = R.shadowRoot;
    const cardTxt = txt(r.querySelector("ha-card"));

    // Section heading contains 'Feeding List'
    assert.ok(cardTxt.includes("Feeding List"), "card text contains Feeding List");
    const firstSect = r.querySelector(".sect2");
    assert.ok(txt(firstSect).includes("Feeding List"), "Feeding List section heading rendered");

    // Rows ordered: Corn (1-2 g), Jennie's King (60-80 g), Liam's Ball (50-60 g, Quarantine last)
    const rows = [...r.querySelectorAll(".fllist .flrow")];
    assert.strictEqual(rows.length, 3, "expected 3 feeding list rows");
    assert.deepStrictEqual(
      rows.map((el) => txt(el.querySelector("b"))),
      ["Corn", "Jennie's King", "Liam's Ball"],
      "rows ordered smallest prey first, quarantine last"
    );
    assert.ok(txt(rows[2]).includes("Last, Own Tools"), "quarantine row shows Last, Own Tools badge");

    // No pull tiles anymore; rows show the count left and a Pulled button
    assert.ok(!txt(r.querySelector(".fllist")).includes("Pull 2"), "no pull tiles");
    assert.ok(!r.querySelector(".fllist").previousElementSibling.classList.contains("fzgrid"), "no tile grid above rows");
    assert.ok(txt(rows[0]).includes("left"), "row shows freezer count left");
    assert.ok(rows[0].querySelector("[data-flpull]"), "Pulled button on the row");
    // Shop Run banner (pinky: 0 in freezer, 1 needed) with a Bought button; order item gets Order Or Bridge
    const banners = [...r.querySelectorAll(".offrow")].map((el) => txt(el));
    assert.ok(banners.some((t) => t.includes("Shop Run · Reptile Junction") && t.includes("1 Pinky mouse") && !t.includes("Buy 1")), "Shop Run banner");
    assert.ok(banners.some((t) => t.includes("📦 Order Or Bridge · RodentPro") && t.includes("1 Small rat") && !t.includes("Buy 1")), "order banner");
    const buyBtn = r.querySelector("[data-flbuy='pinky:1']");
    assert.ok(buyBtn, "Bought button on shop banner");
    assert.strictEqual(txt(buyBtn), "✅ Bought", "Bought button label");

    // Tapping a row opens that animal's modal
    rows[1].querySelector(".flinfo").click();
    const modal = r.querySelector(".modal");
    assert.ok(modal, "tapping a feeding list row opens a modal");
    assert.strictEqual(txt(modal.querySelector(".mtitle")), "Jennie's King", "modal shows tapped animal");

    r.getElementById("close")?.click();
    // Fed button logs for that animal and does not open a modal
    r.querySelectorAll(".flrow")[0].querySelector("[data-flfed]").click();
    await new Promise((x) => setTimeout(x, 30));
    assert.ok(calls.some((c) => c.includes("Corn") && c.includes("feed")), "Fed button logs a feed for Corn: " + calls.join(" | "));

    // Pulled logs a freezer pull for the animal; Bought logs a freezer buy
    r.querySelectorAll(".flrow")[0].querySelector("[data-flpull]").click();
    await new Promise((x) => setTimeout(x, 30));
    assert.ok(calls.some((c) => c.includes('"kind":"pull"') && c.includes("pinky") && c.includes("Corn")), "Pulled logs a pull: " + calls.join(" | "));
    r.querySelector("[data-flbuy='pinky:1']").click();
    await new Promise((x) => setTimeout(x, 30));
    assert.ok(calls.some((c) => c.includes('"kind":"buy"') && c.includes("pinky")), "Bought logs a buy");

    // Monday with overdue animals: full overdue list with Fed buttons, not the compact line
    w.Date.now = () => MON;
    R._render();
    const r2o = R.shadowRoot;
    const ovTxt = txt(r2o.querySelector("ha-card"));
    assert.ok(ovTxt.includes("Feeding Overdue"), "overdue heading mid-week: " + ovTxt.slice(0, 300));
    assert.ok(r2o.querySelectorAll(".flrow").length > 0, "overdue rows shown mid-week");
    assert.ok([...r2o.querySelectorAll(".flrow")].every((el) => txt(el).includes("Overdue")), "only overdue animals get rows");
    assert.ok(r2o.querySelector("[data-flfed]"), "Fed button on overdue rows");
    assert.ok(!ovTxt.includes("Feeding:"), "no compact names line when overdue");

    // Compact mode on a Monday with nothing overdue: no rows, short line, no Bought button
    const recent = addDays(todayStr(), -2);
    const saved = data["todo.reptile_log"].map((x) => x.description);
    data["todo.reptile_log"].forEach((x) => { const d = JSON.parse(x.description); if (d.type === "feed") { d.date = recent; x.description = J(d); } });
    R._render();
    const r2 = R.shadowRoot;
    assert.ok(!r2.querySelector(".flrow"), "no rows in compact mode");
    assert.ok(!r2.querySelector("[data-flbuy]"), "no Bought button in compact mode");
    assert.ok(txt(r2.querySelector("ha-card")).includes("Next Feed"), "compact heading");
    assert.ok(txt(r2.querySelector("ha-card")).includes("Feeding:"), "compact names line");
    data["todo.reptile_log"].forEach((x, i) => { x.description = saved[i]; });

    // Multi-item shop run logs every short shop item in sequence
    w.Date.now = () => FRI;
    data["todo.reptiles"].push({ uid: "u4", summary: "Hognose", description: J({ id: "hog", species: "Hognose", feedDays: 7, prey: "Hopper mouse (7-12 g), F/T", freezerItem: "hopper" }) });
    data["todo.reptile_log"].push({ uid: "l4", summary: "fed", description: J({ id: "a6", animalId: "hog", type: "feed", date: oldDate, sortKey: 6 }) });
    data["todo.reptile_freezer"].push({ uid: "z3", summary: "Hopper", description: J({ id: "hopper", name: "Hopper mouse", low: 2, source: "shop", vendor: "Reptile Junction" }) });
    R._render();
    const r3 = R.shadowRoot;
    const multiBanner = [...r3.querySelectorAll(".offrow")].map((el) => txt(el)).find((t) => t.includes("Shop Run"));
    assert.ok(multiBanner && multiBanner.includes("1 Pinky mouse, 1 Hopper mouse"), "multi-item Shop Run banner: " + multiBanner);
    const multiBtn = r3.querySelector("[data-flbuy='pinky:1,hopper:1']");
    assert.ok(multiBtn, "multi-item Bought button");
    calls.length = 0;
    multiBtn.click();
    await new Promise((x) => setTimeout(x, 50));
    assert.ok(calls.some((c) => c.includes('"kind":"buy"') && c.includes('"item":"pinky"')), "multi Bought logs pinky");
    assert.ok(calls.some((c) => c.includes('"kind":"buy"') && c.includes('"item":"hopper"')), "multi Bought logs hopper");

    console.log("test22 ok");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}, 50);
