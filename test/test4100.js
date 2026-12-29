// Fish Room in Siphon's look on the dashboard (test4100; docs/design/applook/fish.md): the dashboard bundle (dist, with its
// extras file, as Home Assistant fetches it) plus the files of build/applook-fish.json (what dist/app-look.js holds), on a
// stand-in Home Assistant (`local: false`: the card saves as on a real dashboard, FishLogic + todo actions). A card with
// layout: "app" draws the app's screens with the tab bar and the dashboard's More; Done on Today saves through the card's
// own path (hass.callService todo.add_item on todo.fish_log) and toasts; nothing phone-only shows (Siphon Pro, backups,
// Home Assistant sync, phone reminders, widgets); a plain card on the same page draws as before (no tab bar, no app
// look, no Find Species, no phone-reminder hint).
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const NOW = "2026-12-20T10:00:00";

(async () => {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://ha.local/fish-room/0" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, t0 = RD.now(), fixed = new RD(NOW).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  // Home Assistant's ha-card
  w.customElements.define("ha-card", class extends w.HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<style>:host{display:block}</style><slot></slot>"; } });
  w.eval(read("dist/ha-animal-room-cards.js"));
  assert.ok(w.ARC.chunk && w.ARC.chunk.has("extras"), "the dashboard bundle keeps the app layout's methods in its extras file");
  const list = JSON.parse(read("build/applook-fish.json"));
  assert.ok(Array.isArray(list) && list.length && list.every((f) => fs.existsSync(path.join(ROOT, f))), "build/applook-fish.json: files that exist");
  assert.ok(list.includes("apps/dashboard/applook-fish.js") && list.indexOf("cards/applayout.js") < list.indexOf("apps/dashboard/applook-fish.js"), "applayout.js before applook-fish.js");
  for (const f of list) w.eval(read(f));
  for (const f of list) w.eval(read(f)); // (listed twice by two helpers: each file loads once)
  assert.ok(w.ARC.LOOK && w.ARC.LOOK.fish && w.ARC.APP && w.APPKIT, "the look, the app layout and the kit are in");
  // not in yet: an app-look card waits for the extras file (as the browser fetches it: here read in by hand)
  const C = w.customElements.get("fish-room-card");
  const pre = new C(); pre.setConfig({ type: "custom:fish-room-card", layout: "app" });
  assert.strictEqual(pre._app(), false, "no app layout before the extras file is in");
  w.eval(read("dist/ha-animal-room-cards.extras.js"));
  assert.ok(w.ARC.fishExtras, "extras in");
  for (const k of ["calc", "share", "journal"]) w.eval(read(`dist/ha-animal-room-cards.${k}.js`)); // (fetched on first use in a browser)
  assert.strictEqual(pre._app(), true, "then the app layout");

  // the stand-in Home Assistant: four todo lists in memory, every call recorded
  const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
  const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
  const st = await new Store(memoryBackend({})).load();
  const local = LocalHass.createLocalHass(st, w.FishLogic);
  const run = async (service, data) => { const r = await local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); assert.ok(r && r.response && r.response.ok !== false, `seed ${service}: ${JSON.stringify(r && r.response)}`); };
  await run("fish_tank_update", { add: true, tank: "Planted Community", changes: { group: "Fish", started: "2025-03-15", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", livestock: [{ name: "Ember Tetras", count: 12 }], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }] } });
  await run("fish_tank_update", { add: true, tank: "Shrimp Rack", changes: { group: "Shrimp", size: "10 gal", wcDays: 10, livestock: [] } });
  await run("fish_log", { tank: "Planted Community", type: "wc", pct: 30, date: "2026-12-12" });
  await run("fish_log", { tank: "Shrimp Rack", type: "wc", pct: 20, date: "2026-12-14" });
  await run("fish_log", { tank: "Planted Community", type: "test", date: "2026-12-18", extra: { p_temp: 78, p_no3: 10 } });
  await run("fish_log", { tank: "Planted Community", type: "expense", what: "Plants", price: 24, date: "2026-12-06", extra: { cat: "Plants" } });
  const calls = [];
  // (Home Assistant answers todo.get_items over its websocket: the card reads the lists fresh before it saves)
  const getItems = (m) => { const eid = m.target && m.target.entity_id, n = LocalHass.ENTITY[eid]; if (!n) return Promise.reject(new Error(`no ${eid}`)); return Promise.resolve({ context: {}, response: { [eid]: { items: st.lists[n].map((x) => ({ ...x })) } } }); };
  const hass = { ...local.hass, local: false, user: { name: "Test", is_admin: true }, states: {},
    callService: (d, s, data) => { calls.push([d, s, data]); return local.hass.callService(d, s, data); },
    connection: { ...local.hass.connection, sendMessagePromise: (m) => (m && m.type === "call_service" && m.domain === "todo" && m.service === "get_items" ? getItems(m) : local.hass.connection.sendMessagePromise(m)) } };
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const mount = (cfg) => { const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ...cfg }); w.document.body.appendChild(c); c.hass = hass; return c; };
  const plain = mount({});
  const card = mount({ layout: "app" });
  await tick(150);
  const R = card.shadowRoot, s = card._state;
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const click = async (sel, ms = 60) => { const el = R.querySelector(sel); assert.ok(el, `there: ${sel}`); el.click(); await tick(ms); };

  // ---- the plain card: as before ----
  const P = plain.shadowRoot;
  assert.ok(!P.querySelector("ha-card.app") && !P.getElementById("alknav") && !P.getElementById("alkmore"), "a card without layout: app keeps the dashboard look");
  assert.ok(/Planted Community/.test(txt(P)), "the plain card shows the tanks");
  assert.ok(!P.querySelector("[data-spfind]"), "no Find Species on the plain card");

  // ---- the app look: Tanks, the tab bar ----
  assert.ok(R.querySelector("ha-card.app"), "the app's page");
  const nav = R.getElementById("alknav");
  assert.ok(nav && nav.classList.contains("k-nav"), "the kit's tab bar");
  assert.deepStrictEqual([...nav.querySelectorAll("[data-alknav]")].map((b) => txt(b).replace(/\d+$/, "").trim()), ["Tanks", "Today", "Log", "Money", "More"]);
  assert.strictEqual(nav.querySelector("#alk_tanks").getAttribute("aria-selected"), "true", "Tanks first, as in the app");
  assert.ok(R.querySelectorAll("[data-open]").length >= 2 && /Planted Community/.test(txt(R.querySelector("ha-card.app"))), "Tanks lists the tanks");
  assert.ok(/Siphon/.test(txt(R.querySelector(".appbar"))), "Siphon's bar");
  assert.ok((R.adoptedStyleSheets && R.adoptedStyleSheets.length) || R.querySelector("style[data-appkit]"), "the kit's styles are in the card");
  assert.ok(/--alk-t/.test(card.getAttribute("style") || ""), "placed under Home Assistant's top bar");

  // a tank page and its tabs
  s.open = card._model().tanks.find((t) => t.name === "Planted Community").uid; card._render(); await tick();
  assert.ok(R.querySelector("#ov > .tpage") || R.querySelector(".tpage"), "the tank page");
  for (const t of ["water", "livestock", "log", "overview"]) { await click(`#tt-${t}`); assert.strictEqual(s.ttab, t, `tank tab ${t}`); }
  assert.ok(!nav.classList.contains("cover"), "a tank page keeps the tab bar");

  // Today, Log, Money
  await click("#alk_today");
  assert.strictEqual(s.appTab, "today"); assert.ok(!s.open, "the tank page closed");
  assert.ok(/Today/.test(txt(R.querySelector(".appbar"))), "Today's bar");
  assert.ok(R.querySelector('[data-todaycheck="wc|planted-community"]'), "Today's Done button for the Water Change due");
  assert.strictEqual(nav.querySelector("#alk_today").getAttribute("aria-selected"), "true");
  await click("#alk_log");
  assert.strictEqual(s.appTab, "log"); assert.ok(/Log/.test(txt(R.querySelector(".appbar"))) && /Water Change|Test/.test(txt(R.querySelector("ha-card.app"))), "Log: every entry");
  await click("#alk_money");
  assert.strictEqual(s.appTab, "money"); assert.strictEqual(s.modal, "money"); assert.ok(R.querySelector(".overlay.apptab"), "Money's page");

  // More: the dashboard's, no phone-only rows
  await click("#alk_more");
  const more = R.getElementById("alkmore");
  assert.ok(more && !more.hidden, "More");
  assert.strictEqual(nav.querySelector("#alk_more").getAttribute("aria-selected"), "true");
  const mt = txt(more);
  for (const w0 of ["Search", "Calculators", "Tank Journal", "Export", "Species & Plant Guide", "About"]) assert.ok(mt.includes(w0), `More has ${w0}: ${mt}`);
  for (const no of [/Siphon Pro/, /Backup/, /Restore/, /Home Assistant Link|Sync/, /Phone Reminders/, /Widget/, /Report A Problem/, /What's New/, /Pet Sitter/, /Maintenance Days/, /Away Dates/, /\bPRO\b/]) assert.ok(!no.test(mt), `More has no ${no}`);
  assert.ok(R.querySelector("ha-card.app").hasAttribute("inert"), "the page under More is out of reach");
  await click('[data-alkmore="calc"]', 200);
  assert.strictEqual(s.modal, "calc", "Calculators open from More");
  assert.ok(!R.getElementById("alkmore"), "More steps aside for the page");
  await click("#ov #close", 120);
  assert.ok(R.getElementById("alkmore") && !s.modal, "closing it comes back to More");
  await click('[data-alkmore="about"]');
  assert.ok(R.getElementById("alkabout") && /Home Assistant/.test(toasts[toasts.length - 1] || "") === false && /About/.test(toasts[toasts.length - 1]), "About answers with a toast");

  // the Fish Room card's Ask box is on More (script.fish_assistant), and it works from there (More is drawn outside the card's page)
  assert.ok(R.getElementById("asktext") && R.getElementById("alkmore").contains(R.getElementById("askbtn")), "More has the Ask box");
  const asked = [], script0 = card._script;
  card._script = async (svc, data) => { asked.push([svc, data && data.text]); return { reply: "Done.", done: ["Fed Planted Community"], failed: [] }; };
  R.getElementById("asktext").value = "fed planted community";
  await click("#askbtn", 120);
  assert.deepStrictEqual(asked, [["fish_assistant", "fed planted community"]], "Send asks the Fish Room assistant");
  assert.ok(/Fed Planted Community/.test(txt(R.getElementById("alkmore"))) && /Logged 1 thing/.test(toasts[toasts.length - 1]), "the answer shows on More, with a toast");
  const ta = R.getElementById("asktext"); ta.value = "and the shrimp rack";
  ta.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await tick(120);
  assert.strictEqual(asked.length, 2, "Enter sends too");
  await click("#ansclose");
  assert.ok(!/Fed Planted Community/.test(txt(R.getElementById("alkmore"))) && !s.answer, "✕ clears the answer");
  card._script = script0;

  // ---- a save through the card's own path: Done on Today's Water Change ----
  await click("#alk_today");
  assert.ok(!R.getElementById("alkmore"), "More closed by Today");
  const done = R.querySelector('[data-todaycheck="wc|planted-community"]');
  await tick(600); // (a popup just closed: taps right after it are held for a moment, _shieldUntil)
  calls.length = 0; const nT = toasts.length;
  done.click(); await tick(450); // (the app's rule: the first tap arms it, "Tap Again To Log")
  assert.ok(/^Tap Again To Log/.test(toasts[toasts.length - 1]), `armed: ${toasts[toasts.length - 1]}`);
  assert.ok(!calls.some(([d]) => d === "todo"), "nothing saved on the first tap");
  R.querySelector('[data-todaycheck="wc|planted-community"]').click(); await tick(500);
  const add = calls.find(([d, sv, data]) => d === "todo" && sv === "add_item" && data.entity_id === "todo.fish_log");
  assert.ok(add, `the save went through hass.callService todo.add_item on todo.fish_log: ${JSON.stringify(calls.map((c) => c.slice(0, 2)))}`);
  const entry = JSON.parse(add[2].description || "{}");
  assert.ok(entry.type === "wc" && entry.date === "2026-12-20", `the entry: ${add[2].description}`);
  assert.ok(toasts.length > nT && /^✅/.test(toasts[toasts.length - 1]), `a toast says it saved: ${toasts.slice(nT).join(" | ")}`);
  assert.ok(st.lists.log.some((x) => { const d = JSON.parse(x.description || "{}"); return d.type === "wc" && d.date === "2026-12-20"; }), "Home Assistant's list has it");
  assert.ok(!R.querySelector('[data-todaycheck="wc|planted-community"]'), "and Today no longer lists it as due");

  // ---- nothing phone-only anywhere in the app look ----
  const all = [card, plain].map((c) => txt(c.shadowRoot)).join(" ");
  for (const no of [/Siphon Pro/, /Phone Reminders/, /Backup & Restore/, /Home Assistant Link/, /Add A Widget|Home Screen Widget/, /Pro Ended/]) assert.ok(!no.test(all), `nothing phone-only: ${no}`);
  s.editing = card._model().tanks[0].uid; card._render(); await tick();
  assert.ok(!R.getElementById("ed_remhint") && !P.getElementById("ed_remhint"), "no phone-reminder hint in Edit Tank");
  console.log("test4100 ok");
})().catch((e) => { console.error(e); process.exit(1); });
