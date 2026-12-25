const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only" });
const w = dom.window;
// Loading shared.js twice must be harmless
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/animal-room-cards.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../app/www/isopodlogic.js"), "utf8"));
w.eval(fs.readFileSync(path.join(__dirname, "../cards/isopod-room-card.js"), "utf8"));

const J = JSON.stringify;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const today = new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10);

const scriptCalls = [];
const svcCalls = [];
const toasts = [];
let failNextScript = false;

w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail));

const subs = {};
const data = {
  "todo.reptiles": [
    { uid: "ru1", summary: "Snakey", description: J({ id: "gtp", species: "Green tree python", feedDays: 14, freezerItem: "weanedrat", prey: "Weaned rat (30-37 g), F/T" }) },
    { uid: "ru2", summary: "Retired", description: J({ id: "old1", species: "Corn snake", archived: true }) },
  ],
  "todo.reptile_log": [
    { uid: "rl1", summary: `${today} · Snakey · Expense · UVB bulb · $35`, description: J({ id: "re1", animalId: "gtp", type: "expense", what: "UVB bulb", price: 35, cat: "Heat / Light", date: today, sortKey: 100 }) },
  ],
  "todo.reptile_freezer": [
    { uid: "rf1", summary: "Weaned rat", description: J({ id: "weanedrat", name: "Weaned rat", unitCost: 2.5, low: 2, source: "order" }) },
  ],
  "todo.reptile_briefing": [],
  "todo.fish_tanks": [
    { uid: "ft1", summary: "Blue Dreams", description: J({ id: "blue-dreams", group: "Shrimp", size: "10g", wcDays: 14, livestock: [{ name: "Blue Dreams", count: 40 }] }) },
    { uid: "ft2", summary: "Old 20g", description: J({ id: "old-20", group: "Fish", size: "20g", wcDays: 14, archived: true }) },
  ],
  "todo.fish_log": [
    { uid: "fl1", summary: `${today} · Blue Dreams · Sale · Blue Dreams · 10 · $25`, description: J({ id: "fs1", tankId: "blue-dreams", type: "sale", what: "Blue Dreams", count: 10, price: 25, buyer: "Sam", cat: "Shrimp", date: today, sortKey: 200 }) },
    { uid: "fl2", summary: `${today} · Blue Dreams · Sale · Blue Dreams · 5 · $15`, description: J({ id: "fs2", tankId: "blue-dreams", type: "sale", what: "Blue Dreams", count: 5, price: 15, buyer: "Sam", cat: "Shrimp", date: today, sortKey: 201 }) },
    { uid: "fl3", summary: `${today} · Blue Dreams · Expense · Shrimp food · $12`, description: J({ id: "fe1", tankId: "blue-dreams", type: "expense", what: "Shrimp food", price: 12, cat: "Food", date: today, sortKey: 150 }) },
  ],
  "todo.fish_notes": [],
  "todo.isopods": [
    { uid: "ib1", summary: "Rubber Ducky", status: "needs_action", description: J({ count: "30", added: "2026-01-10", mancae: "Nov 20", care: { name: "Cubaris sp.", difficulty: "Moderate", mist_schedule: "Twice weekly" } }) },
    { uid: "ib2", summary: "Old Bin", status: "completed", description: J({ count: "0", archived: true, care: { name: "Porcellio scaber", difficulty: "Easy" } }) },
  ],
  "todo.isopod_log": [
    { uid: "il_wk", summary: "Week of Nov 30", description: J({ type: "week", week: "2026-11-30", done: ["Rubber Ducky"], missed: [] }) },
    { uid: "il_old", summary: "Nov 15 · Rubber Ducky · Sold ~5 · $20 · Alex", description: "" },
    { uid: "il_new", summary: "Dec 1 · Rubber Ducky · Sold 10 · $35 · → Sam", description: J({ type: "event", id: "ie1", date: today, sortKey: 500, species: "Rubber Ducky", event: "Sold", qty: 10, price: 35, what: "10ct", cat: "Isopods", buyer: "Sam", note: "local" }) },
    { uid: "il_buy", summary: "Dec 2 · General · Bought · $18 · Cork bark", description: J({ type: "event", id: "ie2", date: today, sortKey: 510, species: "", event: "Bought", price: 18, what: "Cork bark", cat: "Supplies", note: "expo" }) },
  ],
  "todo.isopod_notes": [],
};

const hass = {
  states: {},
  connection: {
    subscribeMessage: (cb, msg) => {
      subs[msg.entity_id] = cb;
      setTimeout(() => cb({ items: data[msg.entity_id] || [] }), 0);
      return Promise.resolve(() => { delete subs[msg.entity_id]; });
    },
    sendMessagePromise: async (m) => {
      if (m.domain === "todo" && m.service === "get_items") { const e = m.target.entity_id; return { response: { [e]: { items: (data[e] || []).map((x) => ({ ...x })) } } }; } // (a fresh read of a list, not a script call)
      scriptCalls.push(JSON.parse(JSON.stringify({ service: m.service, data: m.service_data })));
      if (failNextScript) {
        failNextScript = false;
        return { response: { ok: false, error: "x" } };
      }
      if (m.service.endsWith("_assistant")) {
        return { response: { reply: "All set.", done: ["Logged one"], failed: ["Bad entry"] } };
      }
      return { response: { ok: true, summary: `${m.service} ok`, id: "new-id-1" } };
    },
  },
  callService: async (domain, service, serviceData) => {
    svcCalls.push(JSON.parse(JSON.stringify({ domain, service, data: serviceData })));
  },
};

function push(eid, items) {
  data[eid] = items;
  if (subs[eid]) subs[eid]({ items });
}

async function run() {
  const R = w.document.createElement("reptile-room-card"); R.setConfig({}); w.document.body.appendChild(R); R.hass = hass;
  const F = w.document.createElement("fish-room-card"); F.setConfig({}); w.document.body.appendChild(F); F.hass = hass;
  const I = w.document.createElement("isopod-room-card"); I.setConfig({}); w.document.body.appendChild(I); I.hass = hass;
  await tick(40);

  const r = R.shadowRoot, f = F.shadowRoot, iso = I.shadowRoot;

  // ---- 1. Header buttons + Ask box on all three pages ----
  for (const [name, root, expectedBtns] of [
    ["Reptiles", r, ["🧾 Purchase", "💵 Sale", "🔍", "➕ Animal"]],
    ["Fish", f, ["🧾 Purchase", "💵 Sale", "🔍", "➕ Tank"]],
    ["Isopods", iso, ["🧾 Purchase", "💵 Sale", "💧 Tend All", "🌱 Species", "🔍"]],
  ]) {
    const btns = [...root.querySelectorAll(".hbtns button")].map(txt);
    assert.deepStrictEqual(btns, expectedBtns, `${name} header buttons mismatch`);
    assert.ok(root.getElementById("asktext") && root.getElementById("askbtn"), `${name} missing ask box`);
  }
  assert.ok(txt(iso.querySelector(".title")).includes("🌙 Jennie's Isopod Grove 🍄"), "Isopod default title");

  // ---- 2. Purchase & Sale modals -> exact payloads (preset + General) ----
  const lastScript = () => scriptCalls[scriptCalls.length - 1];
  const lastToast = () => toasts[toasts.length - 1]?.message || "";

  // Reptiles Purchase (with animal)
  r.getElementById("buyopen").click(); await tick();
  r.getElementById("bwhat").value = "Basking bulb";
  r.getElementById("bprice").value = "18.5";
  r.getElementById("bcat").value = "Heat / Light";
  r.getElementById("bfor").value = "Snakey";
  r.getElementById("bnote").value = "Petco";
  r.getElementById("bdate").value = "2026-11-10";
  r.getElementById("bsave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "reptile_log",
    data: { type: "expense", what: "Basking bulb", price: 18.5, cat: "Heat / Light", animal: "Snakey", note: "Petco", date: "2026-11-10" },
  });
  assert.ok(lastToast().startsWith("✅ Logged:"), "Reptile purchase toast");

  // Reptiles Purchase (General - no animal)
  r.getElementById("buyopen").click(); await tick();
  r.getElementById("bwhat").value = "Tongs";
  r.getElementById("bprice").value = "9";
  r.getElementById("bcat").value = "Supplies";
  r.getElementById("bfor").value = "";
  r.getElementById("bsave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "reptile_log",
    data: { type: "expense", what: "Tongs", price: 9, cat: "Supplies" },
  });

  // Reptiles Sale (with animal)
  r.getElementById("saleopen").click(); await tick();
  assert.strictEqual(r.getElementById("stype"), null, "Reptiles Sale modal must not have Type select");
  r.getElementById("swhat").value = "Extra mice";
  r.getElementById("sqty").value = "5";
  r.getElementById("sprice").value = "15";
  r.getElementById("sbuyer").value = "Jordan";
  r.getElementById("scat").value = "Feeders";
  r.getElementById("sfor").value = "Snakey";
  r.getElementById("snote").value = "local";
  r.getElementById("sdate").value = "2026-11-12";
  r.getElementById("ssave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "reptile_log",
    data: { type: "sale", what: "Extra mice", count: 5, price: 15, buyer: "Jordan", cat: "Feeders", animal: "Snakey", note: "local", date: "2026-11-12" },
  });
  assert.ok(lastToast().startsWith("✅ Logged:"), "Reptile sale toast");

  // Fish Purchase (with tank)
  f.getElementById("buyopen").click(); await tick();
  f.getElementById("bfor").value = ""; f.getElementById("bfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); // a lone tank is pre-picked
  f.getElementById("bwhat").value = "Sponge filter";
  f.getElementById("bprice").value = "14";
  f.getElementById("bqty").value = "2";
  f.getElementById("bcat").value = "Equipment";
  f.getElementById("bfor").value = "blue-dreams";
  f.getElementById("bnote").value = "Amazon";
  f.getElementById("bsave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "fish_log",
    data: { type: "expense", tank: "blue-dreams", what: "Sponge filter", count: 2, price: 14, cat: "Equipment", note: "Amazon" },
  });
  assert.ok(lastToast().startsWith("✅ Logged:"), "Fish purchase toast");

  // Fish Sale (General - no tank)
  f.getElementById("saleopen").click(); await tick();
  assert.strictEqual(f.getElementById("stype"), null, "Fish Sale modal must not have Type select");
  f.getElementById("sfor").value = ""; f.getElementById("sfor").dispatchEvent(new w.Event("change", { bubbles: true })); await tick(); // a lone tank is pre-picked
  f.getElementById("swhat").value = "Java moss";
  f.getElementById("sqty").value = "3";
  f.getElementById("sprice").value = "18";
  f.getElementById("sbuyer").value = "Taylor";
  f.getElementById("scat").value = "Plants";
  f.getElementById("sfor").value = "";
  f.getElementById("ssave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "fish_log",
    data: { type: "sale", what: "Java moss", count: 3, price: 18, buyer: "Taylor", cat: "Plants" },
  });
  assert.ok(lastToast().startsWith("✅ Logged:"), "Fish sale toast");

  // Isopods Purchase (General -> species: "")
  iso.getElementById("buyopen").click(); await tick();
  iso.getElementById("bwhat").value = "Leaf litter";
  iso.getElementById("bprice").value = "11";
  iso.getElementById("bqty").value = "1";
  iso.getElementById("bcat").value = "Substrate";
  iso.getElementById("bfor").value = "";
  iso.getElementById("bnote").value = "oak";
  iso.getElementById("bsave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "isopod_log",
    data: { event: "Bought", species: "", what: "Leaf litter", quantity: 1, price: 11, cat: "Substrate", note: "oak" },
  });
  assert.ok(lastToast().startsWith("✅ Logged:"), "Isopod purchase toast");

  // Isopods Purchase (for a specific bin)
  iso.getElementById("buyopen").click(); await tick();
  iso.getElementById("bwhat").value = "Starter add-on";
  iso.getElementById("bprice").value = "30";
  iso.getElementById("bcat").value = "Isopods";
  iso.getElementById("bfor").value = "Rubber Ducky";
  iso.getElementById("bsave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "isopod_log",
    data: { event: "Bought", species: "Rubber Ducky", what: "Starter add-on", price: 30, cat: "Isopods" },
  });

  // ---- 3. Isopod bin: 💵 Sold quick button, Traded mode, no Bought/Sold/Traded in #ev ----
  iso.querySelector("[data-open='Rubber Ducky']").click(); await tick();
  const isoEvOpts = [...iso.querySelectorAll("#ev option")].map((o) => o.value);
  assert.deepStrictEqual(isoEvOpts, ["Count Update", "Protein", "Calcium", "Mancae Spotted", "Mold / Mites", "Litter / Substrate Top-Up", "Treatment", "Split", "Selected", "Loss", "Note"]);
  assert.strictEqual(iso.getElementById("rm"), null, "Remove bin button must be gone");
  // Quick button goes through _logVia with Undo
  iso.querySelector("[data-q='Protein']").click(); await tick();
  assert.deepStrictEqual(lastScript(), { service: "isopod_log", data: { species: "Rubber Ducky", event: "Protein" } });
  assert.ok(toasts[toasts.length - 1].action && toasts[toasts.length - 1].action.text === "Undo", "Isopod quick button gets Undo toast");

  // 💵 Sold quick button opens Sale modal with bin preset
  iso.getElementById("binsold").click(); await tick();
  assert.strictEqual(iso.getElementById("sfor").value, "Rubber Ducky", "Sold quick button presets For Which Bin");
  assert.strictEqual(txt(iso.getElementById("ssave")), "Save");
  iso.getElementById("sqty").value = "10";
  iso.getElementById("sprice").value = "40";
  iso.getElementById("sbuyer").value = "Dana";
  iso.getElementById("ssave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "isopod_log",
    data: { event: "Sold", species: "Rubber Ducky", quantity: 10, price: 40, buyer: "Dana", cat: "Isopods" },
  });

  // Traded option changes button to "Log Trade", buyer label to "Traded With", and price is optional
  iso.querySelector("[data-open='Rubber Ducky']").click(); await tick();
  iso.getElementById("binsold").click(); await tick();
  iso.getElementById("stype").value = "Traded";
  iso.getElementById("stype").dispatchEvent(new w.Event("change")); await tick();
  assert.strictEqual(txt(iso.getElementById("ssave")), "Save");
  assert.ok(txt(iso.querySelector(".modal")).includes("Traded With"), "Traded shows Traded With label");
  assert.strictEqual(iso.getElementById("sfor").value, "Rubber Ducky", "Preset preserved when toggling to Traded");
  iso.getElementById("sqty").value = "6";
  iso.getElementById("sprice").value = "";
  iso.getElementById("sbuyer").value = "Chris";
  iso.getElementById("snote").value = "for Panda Kings";
  iso.getElementById("ssave").click(); await tick();
  assert.deepStrictEqual(lastScript(), {
    service: "isopod_log",
    data: { event: "Traded", species: "Rubber Ducky", quantity: 6, buyer: "Chris", cat: "Isopods", note: "for Panda Kings" },
  });

  // ---- 4. Money modal opens from tile: one summary row, period picker, breakdown tabs and the two lists ----
  // every tab of the popup for All Time, as one text
  const allTabs = async (root) => {
    root.querySelector('[data-mper="all"]').click(); await tick();
    let out = txt(root.querySelector(".modal"));
    for (const k of [...root.querySelectorAll("[data-mtab]")].map((b) => b.dataset.mtab)) { root.querySelector(`[data-mtab="${k}"]`).click(); await tick(); out += " | " + txt(root.querySelector(".modal")); }
    return out;
  };
  const rTileTxt = txt(r.getElementById("moneyopen"));
  assert.ok(/This Month/.test(rTileTxt) && /This Year/.test(rTileTxt) && /In/.test(rTileTxt) && /Spent/.test(rTileTxt) && /Net/.test(rTileTxt) && rTileTxt.includes("Food Rate"), "Reptiles money tile: This Month and This Year lines + Food Rate");
  r.getElementById("moneyopen").click(); await tick();
  assert.strictEqual(txt(r.querySelector(".mtitle")), "Money");
  const rMoneyTxt = await allTabs(r);
  assert.ok(rMoneyTxt.includes("Spent") && rMoneyTxt.includes("Category") && /Out \(\d+\)/.test(rMoneyTxt) && rMoneyTxt.includes("In (0)") && rMoneyTxt.includes("Transactions"));
  assert.ok(r.getElementById("moneybuy") && r.getElementById("moneysale"), "Money modal ends with Purchase & Sale buttons");
  r.getElementById("close").click(); await tick();

  // Fish Money modal: every tab, repeat buyer
  f.getElementById("moneyopen").click(); await tick();
  assert.strictEqual(txt(f.querySelector(".mtitle")), "Money");
  const fMoneyTxt = await allTabs(f);
  for (const h of ["All Time", "In", "Spent", "Net", "Category", "Tank", "Who", "Repeat · ", "Transactions", "In (", "Out ("]) {
    assert.ok(fMoneyTxt.includes(h), `Fish Money modal missing "${h}"`);
  }
  f.getElementById("close").click(); await tick();

  // Isopod Money modal parses JSON + legacy sales & purchases
  iso.getElementById("moneyopen").click(); await tick();
  assert.strictEqual(txt(iso.querySelector(".mtitle")), "Money");
  const iMoneyTxt = await allTabs(iso);
  for (const h of ["$55", "$18", "Bin", "Who", "Sam", "Alex", "In (", "Out ("]) {
    assert.ok(iMoneyTxt.includes(h), `Isopod Money modal missing "${h}"`);
  }
  iso.querySelector('[data-mtab="cat"]').click(); await tick();
  iso.getElementById("close").click(); await tick();

  // ---- 5. ✏️ edit + Save and ✕ -> Delete? -> delete on every page; Isopod old entry has no ✏️ ----
  const lastSvc = () => svcCalls[svcCalls.length - 1];
  // the Money popup lists follow the period and tab: show All Time and the list holding this entry
  const showEntry = async (root, uid) => {
    root.querySelector('[data-mper="all"]').click(); await tick();
    for (const k of ["sales", "buys"]) { root.querySelector(`[data-mtab="${k}"]`).click(); await tick(); if (root.querySelector(`[data-del='${uid}'], [data-mentry='${uid}']`)) return; }
  };

  // Reptiles edit + delete in Money modal
  r.getElementById("moneyopen").click(); await tick();
  await showEntry(r, "rl1");
  // (Reptile rows open the entry sheet since R5, as Fish's do)
  r.querySelector("[data-mentry='rl1']").click(); await tick(); r.getElementById("mentryedit").click(); await tick();
  r.getElementById("le_price").value = "40";
  r.getElementById("lesave").click(); await tick();
  assert.strictEqual(lastSvc().domain, "todo");
  assert.strictEqual(lastSvc().service, "update_item");
  assert.strictEqual(lastSvc().data.entity_id, "todo.reptile_log");
  assert.strictEqual(lastSvc().data.item, "rl1");
  assert.strictEqual(JSON.parse(lastSvc().data.description).price, 40);
  assert.ok(lastToast().startsWith("✅ Saved:"));
  r.querySelector("[data-mentry='rl1']").click(); await tick();
  r.getElementById("mentrydel").click(); await tick();
  assert.ok(/Tap Again/.test(txt(r.getElementById("mentrydel"))), "delete asks for a second tap");
  r.getElementById("mentrydel").click(); await tick();
  // (since Reptile R10 a delete also leaves a marker in todo.reptile_deleted, as Fish's do)
  const rsv = svcCalls.slice(-2);
  assert.deepStrictEqual(rsv[0], { domain: "todo", service: "remove_item", data: { entity_id: "todo.reptile_log", item: "rl1" } });
  assert.ok(rsv[1].service === "add_item" && rsv[1].data.entity_id === "todo.reptile_deleted" && JSON.parse(rsv[1].data.description).list === "log", "reptile delete leaves a marker");
  assert.ok(lastToast().startsWith("🗑️ Deleted:"));
  r.getElementById("close").click(); await tick();

  // Fish edit + delete in Money modal
  f.getElementById("moneyopen").click(); await tick();
  await showEntry(f, "fl3");
  // Fish rows open the entry sheet: Edit and Delete are there
  f.querySelector("[data-mentry='fl3']").click(); await tick(); f.getElementById("mentryedit").click(); await tick();
  f.getElementById("le_price").value = "15";
  f.getElementById("lesave").click(); await tick();
  assert.strictEqual(lastSvc().service, "update_item");
  assert.strictEqual(lastSvc().data.entity_id, "todo.fish_log");
  assert.strictEqual(lastSvc().data.item, "fl3");
  assert.strictEqual(JSON.parse(lastSvc().data.description).price, 15);
  const ed = JSON.parse(lastSvc().data.description);
  assert.ok(ed.updated > 0 && ed.v === 1, "fish log edit stamps updated + v");
  f.querySelector("[data-mentry='fl3']").click(); await tick();
  f.getElementById("mentrydel").click(); await tick();
  f.getElementById("mentrydel").click(); await tick();
  const svcs = svcCalls.slice(-2);
  assert.deepStrictEqual(svcs[0], { domain: "todo", service: "remove_item", data: { entity_id: "todo.fish_log", item: "fl3" } });
  assert.strictEqual(svcs[1].service, "add_item", "delete leaves a sync marker");
  assert.strictEqual(svcs[1].data.entity_id, "todo.fish_deleted");
  const mk = JSON.parse(svcs[1].data.description);
  assert.ok(mk.id === svcs[1].data.item && mk.list === "log" && mk.deleted > 0, "marker names the id and list: " + svcs[1].data.description);
  f.getElementById("close").click(); await tick();

  // Isopod Recent: week line excluded; old summary-only entry has ✕ but NO ✏️; JSON event has ✏️ + ✕
  iso.querySelector("[data-open='Rubber Ducky']").click(); await tick();
  const isoBinTxt = txt(iso.querySelector(".modal"));
  assert.ok(!isoBinTxt.includes("Week of Nov 30"), "Week line must be excluded from Isopod Recent");
  assert.strictEqual(iso.querySelector("[data-editlog='il_old']"), null, "Old summary-only entry must have no ✏️ button");
  assert.ok(iso.querySelector("[data-del='il_old']"), "Old summary-only entry must still have ✕ button");
  assert.ok(iso.querySelector("[data-editlog='il_new']"), "JSON event entry must have ✏️ button");

  iso.querySelector("[data-editlog='il_new']").click(); await tick();
  iso.getElementById("le_date").value = "2026-12-05";
  iso.getElementById("le_qty").value = "12";
  iso.getElementById("le_price").value = "42";
  iso.getElementById("le_buyer").value = "Sammy";
  iso.getElementById("lesave").click(); await tick();
  const logUp = svcCalls.filter((c) => c.service === "update_item" && c.data.entity_id === "todo.isopod_log").pop();
  assert.strictEqual(logUp.data.item, "il_new");
  assert.strictEqual(logUp.data.rename, "Dec 5 · Rubber Ducky · Sold 12 · $42 · 10ct · → Sammy · local");
  // the bin follows the edit (test252): Sold 10 → 12 takes 2 more from its count of 30
  assert.strictEqual(JSON.parse(lastSvc().data.description).count, 28, "bin recounted");
  assert.ok(lastToast().includes("Rubber Ducky Count Now 28"), lastToast());
  iso.querySelector("[data-del='il_old']").click(); await tick();
  assert.strictEqual(txt(iso.querySelector("[data-del='il_old']")), "Tap Again To Delete");
  iso.querySelector("[data-del='il_old']").click(); await tick();
  assert.deepStrictEqual(lastSvc(), { domain: "todo", service: "remove_item", data: { entity_id: "todo.isopod_log", item: "il_old" } });
  iso.getElementById("close").click(); await tick();

  // ---- 6. Archive (tap twice) & Unarchive on every page + Isopod Edit form ----
  // Reptiles Archive + Unarchive
  assert.ok(!r.querySelector(".grid [data-open='ru2']"), "Archived reptile hidden from grid");
  r.querySelector("[data-open='ru1']").click(); await tick();
  const scBeforeRA = scriptCalls.length;
  r.getElementById("archbtn").click(); await tick();
  assert.strictEqual(scriptCalls.length, scBeforeRA, "First archive tap must only confirm");
  assert.strictEqual(txt(r.getElementById("archbtn")), "Tap Again To Archive");
  r.getElementById("archbtn").click(); await tick();
  assert.deepStrictEqual(lastScript(), { service: "reptile_update", data: { animal: "Snakey", changes: { archived: true } } });
  assert.ok(lastToast().includes("Archived Snakey"));
  // Unarchive archived reptile
  r.querySelector("[data-open='ru2']").click(); await tick();
  assert.strictEqual(txt(r.getElementById("archbtn")), "♻️ Unarchive");
  r.getElementById("archbtn").click(); await tick();
  assert.deepStrictEqual(lastScript(), { service: "reptile_update", data: { animal: "Retired", changes: { archived: false } } });
  assert.ok(lastToast().includes("Unarchived Retired"));

  // Fish Archive + Unarchive
  assert.ok(!f.querySelector(".grid [data-open='ft2']"), "Archived tank hidden from grid");
  f.querySelector("[data-open='ft1']").click(); await tick();
  const scBeforeFA = scriptCalls.length;
  f.getElementById("archbtn").click(); await tick();
  assert.strictEqual(scriptCalls.length, scBeforeFA, "Fish first archive tap must only confirm");
  assert.strictEqual(txt(f.getElementById("archbtn")), "Tap Again To Archive");
  f.getElementById("archbtn").click(); await tick();
  assert.deepStrictEqual(lastScript(), { service: "fish_tank_update", data: { tank: "blue-dreams", changes: { archived: true } } });
  assert.ok(lastToast().includes("Archived Blue Dreams"));
  f.querySelector("[data-open='ft2']").click(); await tick();
  assert.strictEqual(txt(f.getElementById("archbtn")), "♻️ Unarchive");
  f.getElementById("archbtn").click(); await tick();
  assert.deepStrictEqual(lastScript(), { service: "fish_tank_update", data: { tank: "old-20", changes: { archived: false } } });
  assert.ok(lastToast().includes("Unarchived Old 20g"));

  // Isopod Edit form (merges changed keys only, preserves care)
  assert.ok(!iso.querySelector(".grid [data-open='Old Bin']"), "Archived bin hidden from grid");
  assert.ok(txt(iso.querySelector("ha-card")).includes("1 Of 1 Colonies Need Tending"), "Archived bin excluded from header counts");
  iso.querySelector("[data-open='Rubber Ducky']").click(); await tick();
  iso.getElementById("editbtn").click(); await tick();
  iso.getElementById("ed_count").value = "45";
  iso.getElementById("ed_notes").value = "Thriving on limestone";
  iso.getElementById("edsave").click(); await tick();
  assert.strictEqual(lastSvc().domain, "todo");
  assert.strictEqual(lastSvc().service, "update_item");
  assert.strictEqual(lastSvc().data.entity_id, "todo.isopods");
  assert.strictEqual(lastSvc().data.item, "ib1");
  const savedIso = JSON.parse(lastSvc().data.description);
  assert.strictEqual(savedIso.count, "30", "a new count isn't written directly: it is logged as a Count Update (test251)");
  assert.deepStrictEqual(lastScript(), { service: "isopod_log", data: { species: "Rubber Ducky", event: "Count Update", quantity: 45, note: "Changed in Edit Bin (was 30)" } });
  assert.strictEqual(savedIso.notes, "Thriving on limestone");
  assert.strictEqual(savedIso.added, "2026-01-10", "Untouched added key preserved");
  assert.deepStrictEqual(savedIso.care, { name: "Cubaris sp.", difficulty: "Moderate", mist_schedule: "Twice weekly" }, "Care card preserved");
  assert.ok(lastToast().startsWith("✅ Saved: Rubber Ducky"));

  // Isopod Archive + Unarchive
  const svcBeforeIA = svcCalls.length;
  iso.getElementById("archbtn").click(); await tick();
  assert.strictEqual(svcCalls.length, svcBeforeIA, "Isopod first archive tap must only confirm");
  assert.strictEqual(txt(iso.getElementById("archbtn")), "Tap Again To Archive");
  iso.getElementById("archbtn").click(); await tick();
  assert.strictEqual(lastSvc().service, "update_item");
  assert.strictEqual(lastSvc().data.entity_id, "todo.isopods");
  assert.strictEqual(lastSvc().data.item, "ib1");
  assert.strictEqual(lastSvc().data.status, "completed");
  assert.strictEqual(JSON.parse(lastSvc().data.description).archived, true);
  assert.ok(lastToast().includes("Archived Rubber Ducky"));

  iso.querySelector("[data-open='Old Bin']").click(); await tick();
  assert.strictEqual(txt(iso.getElementById("archbtn")), "♻️ Unarchive");
  iso.getElementById("archbtn").click(); await tick();
  assert.strictEqual(lastSvc().data.entity_id, "todo.isopods");
  assert.strictEqual(lastSvc().data.item, "ib2");
  assert.strictEqual(lastSvc().data.status, "needs_action");
  assert.strictEqual(JSON.parse(lastSvc().data.description).archived, false);
  assert.ok(lastToast().includes("Unarchived Old Bin"));

  // ---- 7. Settings layer on Isopods ----
  push("todo.isopod_notes", [
    {
      uid: "ips1",
      summary: "Page Settings",
      description: J({
        current: {
          hide: ["money"],
          labels: { title: "Bug Den" },
          tile: ["status"],
          accent: "moss",
        },
        prev: {},
      }),
    },
  ]);
  await tick();
  assert.strictEqual(txt(iso.querySelector(".title")), "Bug Den", "Isopod label override works");
  assert.strictEqual(iso.getElementById("moneyopen"), null, "Isopod hide:['money'] hides money tile");
  assert.ok(txt(iso.querySelector("ha-card")).includes("Hidden: Money. Ask the box to show them."), "Hidden section note shown");
  const tileTxt = txt(iso.querySelector(".grid .tile"));
  assert.ok(tileTxt.includes("Needs Tending"), "Isopod tile:['status'] keeps status");
  assert.ok(!tileTxt.includes("Moderate") && !tileTxt.includes("About 30") && !tileTxt.includes("2×/week"), "Isopod tile:['status'] hides care, count, flags");
  assert.ok(iso.querySelector("style").textContent.includes("#7a9a5b"), "Isopod moss accent applied in style");
  assert.ok(!iso.getElementById("layoutundo"), "Layout undo hidden on load even when prev differs");

  // ---- 8. Ask box failed rendering + error toast path {ok:false, error:"x"} ----
  iso.getElementById("asktext").value = "log two things";
  iso.getElementById("askbtn").click(); await tick();
  const ansTxt = txt(iso.querySelector(".answer"));
  assert.ok(ansTxt.includes("✅ Logged one") && ansTxt.includes("⚠️ Not logged: Bad entry"), "Ask box displays done and failed lists");

  failNextScript = true;
  r.getElementById("buyopen").click(); await tick();
  r.getElementById("bwhat").value = "Test fail";
  r.getElementById("bprice").value = "5";
  const toastCountBeforeFail = toasts.length;
  r.getElementById("bsave").click(); await tick();
  assert.strictEqual(toasts.length, toastCountBeforeFail + 1, "Failed script must fire a toast");
  assert.strictEqual(lastToast(), "⚠️ Not Saved: x", "Error toast shows script error");

  console.log(`test8 passed: ${scriptCalls.length} script calls, ${svcCalls.length} todo calls, ${toasts.length} toasts`);
}

run().catch((e) => { console.error(e); process.exit(1); });
