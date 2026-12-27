// Scene cards (dist/scene-cards.js): desert Home, truck from above, swipe cameras, daily bars. Sample names only.
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only" }).window;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const tick = (ms = 45) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // Order does not matter: this file can load before the main bundle.
  w.eval(read("dist/scene-cards.js"));
  assert.ok(!w.customElements.get("scene-home-card"), "waits for home-card");
  w.eval(read("cards/home-card.js"));
  await tick();
  assert.ok(w.customElements.get("scene-home-card") && w.customElements.get("truck-xray-card"), "both cards defined");
  w.eval(read("dist/scene-cards.js")); // loaded twice: no error

  const NOW = new w.Date(2026, 11, 13, 20, 0, 0).getTime();
  w.Date.now = () => NOW;
  const calls = [], subs = [], events = [];
  const tpl = (card, key, val) => { card._tplVals[key] = val; };
  const mk = (tag, cfg, states) => {
    const c = w.document.createElement(tag);
    c.setConfig(cfg);
    w.document.body.appendChild(c);
    c.hass = { user: { id: "u1" }, states, callService: (d, s, data) => { calls.push([d, s, data]); return Promise.resolve(); }, callWS: () => Promise.resolve({ items: [] }),
      connection: { subscribeMessage: (cb, m) => { subs.push(m); return Promise.resolve(() => {}); }, addEventListener() {}, removeEventListener() {} } };
    for (const n of ["hass-more-info", "hass-toggle-menu", "hass-notification"]) c.addEventListener(n, (e) => events.push([n, e.detail]));
    return c;
  };
  const st = (state, attributes = {}) => ({ state, attributes });

  // time of day
  const T = w.SceneCards.timeOfDay, at = (h) => new w.Date(2026, 5, 1, h);
  assert.strictEqual(T(st("x", { elevation: 40 }), at(11)), "day");
  assert.strictEqual(T(st("x", { elevation: 5 }), at(7)), "morning");
  assert.strictEqual(T(st("x", { elevation: -3 }), at(18)), "evening");
  assert.strictEqual(T(st("x", { elevation: -40 }), at(20)), "night");
  assert.strictEqual(T(null, at(13)), "day", "no sun entity: uses the clock");

  // ---- Home
  const home = mk("scene-home-card", {
    templates: { attn: "a", where: "b", big: "c", big_show: "d", lines: "e" },
    scene: { windows: ["light.a"], car: "device_tracker.car" },
    hero: { attention_t: "attn", weather: "weather.x", people: [{ name: "Sam", entity: "person.sam", text_t: "where", tap: { action: "more-info" } }] },
    sections: [
      { type: "rows", now: true, max: 3, rows: [{ big_t: "big", text: "Door <Open>", sub: "Since Noon", show_t: "big_show", tap: { action: "perform", service: "lock.lock", data: { a: 1 }, confirm: "Lock it?" } }, { lines_t: "lines" }] },
      { type: "tiles", plan: true, title: "Lights", items: [
        { name: "Den", w: 4, h: 2, entity: "light.a", tap: { action: "toggle", entity: "light.a" }, hold: { action: "more-info", entity: "light.a" } },
        { name: "Hall", entity: "light.b", tap: { action: "toggle", entity: "light.b" } }, { name: "Porch", entity: "light.gone", tap: { action: "toggle", entity: "light.gone" } }] },
      { type: "card", card: { type: "custom:swipe-cams-card", items: [{ name: "Gate", entity: "camera.g" }, { name: "Yard", entity: "camera.y" }] } },
    ],
    dock: [{ name: "Home", icon: "mdi:home", current: true }, { name: "Cal", icon: "mdi:calendar", path: "/x/cal" }, { name: "More", icon: "mdi:menu", menu: true }],
  }, {
    "sun.sun": st("below_horizon", { elevation: -40 }), "weather.x": st("clear-night", { temperature: 57.6 }), "person.sam": st("home"), "device_tracker.car": st("home"),
    "light.a": st("on", { brightness: 128, color_mode: "rgb", rgb_color: [10, 20, 200] }), "light.b": st("off"), "camera.g": st("idle", { entity_picture: "/api/g?token=1" }), "camera.y": st("unavailable"),
  });
  tpl(home, "attn", "Nothing needs attention."); tpl(home, "where", "Home"); tpl(home, "big", "2"); tpl(home, "big_show", "True"); tpl(home, "lines", "5 PM|Practice|Bring Water|/x/cal\n\n7 PM|Dinner");
  home._requestRender(true);
  const r = home.shadowRoot;
  assert.strictEqual(home.dataset.t, "night");
  assert.strictEqual(txt(r.querySelector("h1")), "All Good");
  assert.strictEqual(txt(r.querySelector(".wx")), "58°Clear");
  assert.strictEqual(r.querySelectorAll(".stage svg").length, 1);
  assert.ok(r.querySelector(".stage .car"), "truck is home: it is in the picture");
  assert.strictEqual(r.querySelectorAll('.win[fill="#ffcf70"]').length, 1, "lit window follows the light");
  const rows = [...r.querySelectorAll(".nw")];
  same(rows.map(txt), ["2Door <Open>Since Noon", "5 PMPracticeBring Water", "7 PMDinner"]);
  // "Off", "On" and "100%" say nothing the color doesn't: marked quiet, still there for screen readers. A dimmed or offline light keeps its word.
  same([...r.querySelectorAll(".rm")].map((x) => [x.querySelector("small").textContent, x.querySelector("small").classList.contains("q")]), [["50%", false], ["Off", true], ["Offline", false]]);
  assert.strictEqual(txt(rows[0].closest(".card").querySelector("h2")), "Tonight");
  rows[0].click();
  assert.strictEqual(txt(r.querySelector(".modal-q")), "Lock it?", "asks first");
  assert.strictEqual(calls.length, 0);
  r.querySelector('[data-modal="confirm"]').click();
  await tick();
  same(calls.pop(), ["lock", "lock", { a: 1 }]);
  assert.strictEqual(events.pop()[1].message, "Sent");
  const rooms = [...r.querySelectorAll(".rm")];
  same(rooms.map(txt), ["Den50%", "HallOff", "PorchOffline"]);
  assert.ok(rooms[0].classList.contains("lit") && /span 4/.test(rooms[0].getAttribute("style")) && /10,20,200/.test(rooms[0].getAttribute("style")), "room shows the light's color");
  rooms[1].click(); await tick();
  same(calls.pop(), ["homeassistant", "toggle", { entity_id: "light.b" }]);
  // dock
  const dock = [...r.querySelectorAll(".dock button")];
  dock[1].click(); assert.strictEqual(w.location.pathname, "/x/cal");
  events.length = 0; dock[2].click(); assert.strictEqual(events[0][0], "hass-toggle-menu");
  assert.strictEqual(r.querySelectorAll(".dock").length, 1);
  // two or more problems: counted in the headline, listed in the card, capped with a More button
  tpl(home, "attn", "🔴 **Pump** · Stopped\n\n🪫 **Remote** · 5%\n\n[Printer](http://x) Jam"); home._requestRender(true);
  assert.strictEqual(txt(r.querySelector("h1")), "3 Things Need You");
  assert.strictEqual(txt(r.querySelector(".nw")), "Pump · Stopped");
  assert.strictEqual(r.querySelectorAll(".nw").length, 3);
  assert.strictEqual(txt(r.querySelector(".morebtn")), "+3 More");
  r.querySelector(".morebtn").click(); assert.strictEqual(r.querySelectorAll(".nw").length, 6);
  // new config on the same card (dashboard edited while open): still one sky, one dock
  home.setConfig({ ...home._config }); home._requestRender(true);
  assert.strictEqual(r.querySelectorAll(".stage").length, 1); assert.strictEqual(r.querySelectorAll(".dock").length, 1);
  // cameras
  const cams = r.querySelector("swipe-cams-card");
  same([...cams.shadowRoot.querySelectorAll("button")].map(txt), ["Gate", "Yard · Offline"]);
  events.length = 0; cams.shadowRoot.querySelector("button").click();
  assert.strictEqual(events[0][1].entityId, "camera.g", "tap opens the live camera");

  // ---- Truck
  const sec = (h) => Math.floor(new w.Date(2026, 11, 13 + (h >= 24 ? 1 : 0), h % 24).getTime() / 1000);
  const truck = mk("truck-xray-card", {
    templates: { pct: "a", line: "b", col: "c", chg: "d", t1: "e", tone: "f", yes: "g", no: "h", plan: "i", bands: "j" },
    sections: [
      { type: "truck", xray: true, pct_t: "pct", line_t: "line", color_t: "col", charging_t: "chg",
        buttons: [{ slot: "tl", name: "Start", icon: "i", show_t: "yes", tap: { action: "perform", service: "script.go", confirm: "Start it?" } }, { slot: "tl", name: "Stop", icon: "i", show_t: "no", tap: { action: "perform", service: "script.go" } }],
        tires: ["fl", "fr", "rl", "rr"].map((slot) => ({ slot, name: "Tire", state_t: "t1", tone_t: "tone", tap: { action: "more-info", entity: "sensor.t" } })) },
      { type: "rows", timeline: true, plan_t: "plan", bands_t: "bands" },
    ],
  }, { "sun.sun": st("above_horizon", { elevation: 40 }) });
  tpl(truck, "pct", "24"); tpl(truck, "line", "48 mi · Locked"); tpl(truck, "col", "red"); tpl(truck, "chg", "False"); tpl(truck, "yes", "True"); tpl(truck, "no", "False"); tpl(truck, "t1", "35 psi · 5 Low"); tpl(truck, "tone", "red");
  tpl(truck, "plan", `waiting|${sec(22)}|${sec(27)}|85`); tpl(truck, "bands", `peak,${sec(17)},${sec(22)};cheap,${sec(32)},${sec(39)};broken`);
  truck._requestRender(true);
  const x = truck.shadowRoot, cells = () => [...x.querySelectorAll(".xr .cell")];
  assert.strictEqual(txt(x.querySelector(".xh")), "24%48 miLocked");
  assert.strictEqual(cells().filter((c) => c.getAttribute("fill") === "var(--bad)").length, 2, "24% lights 2 of 10");
  assert.strictEqual(x.querySelectorAll(".next").length, 0);
  same([...x.querySelectorAll(".xs")].map(txt), ["Start"], "one button per corner");
  x.querySelector(".xs").click(); assert.strictEqual(calls.length, 0, "never acts without a yes"); assert.strictEqual(txt(x.querySelector(".modal-q")), "Start it?");
  x.querySelector('[data-modal="cancel"]').click(); await tick(); assert.strictEqual(calls.length, 0);
  assert.strictEqual(txt(x.querySelector(".tp.fl")), "35 psi5 Low");
  assert.strictEqual(x.querySelectorAll('svg rect[stroke="var(--bad)"]').length, 4);
  assert.ok(!x.querySelector(".scene") && !r.querySelector(".scene"), "no clash with the plant scene styles of home-card");
  const card = x.querySelector(".tlw").closest(".card");
  assert.strictEqual(txt(card.querySelector("h2")), "Charging Starts At 10 PM");
  assert.strictEqual(txt(card.querySelector(".rdy")), "Ready About 3 AM · 85% Limit");
  assert.strictEqual(card.querySelectorAll(".peak").length, 1); assert.strictEqual(card.querySelectorAll(".cheap").length, 1); assert.strictEqual(card.querySelectorAll(".chg").length, 1);
  tpl(truck, "chg", "True"); tpl(truck, "plan", `charging|${sec(20)}|${sec(23)}|85`); truck._requestRender(true);
  assert.strictEqual(x.querySelectorAll(".next").length, 1, "the cell being filled pulses");
  assert.strictEqual(txt(x.querySelectorAll("h2")[0]), "Ready About 11 PM");
  // stops at the minimum tonight and finishes in the cheap hours
  tpl(truck, "plan", `split|${sec(22)}|${sec(23)}|80|60|${sec(32)}|${sec(34)}`); truck._requestRender(true);
  assert.strictEqual(txt(x.querySelectorAll("h2")[0]), "Pausing At 60%, Then 8 AM To 80%");
  assert.strictEqual(txt(x.querySelector(".rdy")), "At 60% About 11 PM · Ready About 10 AM");
  assert.strictEqual(x.querySelectorAll(".tbar .chg").length, 2, "one bar tonight, one in the morning");
  assert.ok(/\.chip:not\(:has\(b\)\) \{ flex-wrap:nowrap/.test(x.innerHTML + [...x.querySelectorAll("style")].map((q) => q.textContent).join("")), "a dot stays beside its text");
  tpl(truck, "plan", "unplugged|||85"); tpl(truck, "pct", ""); truck._requestRender(true);
  assert.strictEqual(txt(x.querySelectorAll("h2")[0]), "Power Price"); assert.ok(/^–(?!%)/.test(txt(x.querySelector(".xh"))), "no reading is not shown as zero");

  // ---- Daily bars
  const bars = w.document.createElement("stat-bars-card");
  bars.setConfig({ entity: "sensor.odo", title: "Driven", unit: "mi", days: 3 });
  bars.hass = { callWS: (m) => { assert.strictEqual(m.period, "day"); const d = new w.Date(); d.setHours(0, 0, 0, 0); return Promise.resolve({ "sensor.odo": [{ start: d.getTime(), change: 42.4 }] }); } };
  await tick();
  assert.strictEqual(bars.shadowRoot.querySelectorAll(".b button").length, 3); assert.ok(txt(bars.shadowRoot.querySelector("p")).startsWith("Longest: 42 mi"));
  bars.shadowRoot.querySelector(".b button").click(); assert.ok(txt(bars.shadowRoot.querySelector("p")).startsWith("0 mi"), "a tapped day shows its number");
  // a report that comes a day later counts for the day before it
  const lag = w.document.createElement("stat-bars-card"); lag.setConfig({ entity: "sensor.dl", title: "Downloads", unit: "Downloads", days: 3, lag: 1, best: "Most" });
  lag.hass = { callWS: () => { const d = new w.Date(); d.setHours(0, 0, 0, 0); return Promise.resolve({ "sensor.dl": [{ start: d.getTime(), change: 7 }] }); } }; await tick();
  const yest = new w.Date(); yest.setDate(yest.getDate() - 1);
  assert.strictEqual(txt(lag.shadowRoot.querySelector("p")), `Most: 7 Downloads · ${yest.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`);
  assert.strictEqual(lag.shadowRoot.querySelectorAll(".b button").length, 3);
  // a list made from data: names, small text, colors and taps; an empty one says so
  const feed = mk("truck-xray-card", { templates: { f: "a", g: "b" }, sheets: { siphon: { title: "Siphon", lines_t: "g" } }, sections: [{ type: "rows", title: "Apps", feed_t: "f", empty: "No Sales Yet" }] }, {});
  tpl(feed, "f", ""); feed._requestRender(true); assert.strictEqual(txt(feed.shadowRoot.querySelector(".li")), "No Sales Yet");
  tpl(feed, "f", "Siphon|$1,284.60|12 Downloads|iPhone|sheet:siphon|\n\nCorkbark|Refund <b>|||/x|bad"); tpl(feed, "g", "Downloads||12"); feed._requestRender(true);
  const fl = [...feed.shadowRoot.querySelectorAll(".li")]; assert.strictEqual(fl.length, 2);
  assert.strictEqual(txt(fl[0]), "Siphon$1,284.6012 DownloadsiPhone"); assert.ok(fl[1].querySelector(".what.bad") && !fl[1].querySelector(".what b"), "colored, and text stays text");
  fl[0].click(); await tick(); assert.strictEqual(txt(feed.shadowRoot.querySelector(".sheet h2")), "Siphon", "a line opens its pop-up");
  // a pop-up can show a picture, a new one loads when it changes, and a missing one leaves no gap
  const mp = { "image.map": st("2026-12-27T05:00:00+00:00", { entity_picture: "/api/image_proxy/image.map?token=a" }) };
  const mc = mk("truck-xray-card", { sheets: { vac: { title: "Vacuum", map: { entity: "image.map", name: "Map", zoom: 1.2 }, items: [{ name: "Rooms", tap: { action: "sheet", sheet: "rooms" } }] }, rooms: { title: "Clean A Room", items: [{ name: "Kitchen", tap: { action: "perform", service: "vacuum.send_command", data: { entity_id: "vacuum.x", command: "app_segment_clean", params: [{ segments: [19], repeat: 1 }] } } }] } }, sections: [{ type: "rows", title: "A", rows: [{ label: "V", tap: { action: "sheet", sheet: "vac" } }] }] }, mp);
  mc.shadowRoot.querySelector(".li").click(); await tick();
  const src = () => { const i = mc.shadowRoot.querySelector(".sm img"); return i && i.getAttribute("src"); };
  assert.ok(src().startsWith("/api/image_proxy/image.map?token=a&at=2026-12-27T05"), src());
  mc.hass = { ...mc._hass, states: { "image.map": st("2026-12-27T05:01:00+00:00", { entity_picture: "/api/image_proxy/image.map?token=a" }) } }; await tick(); mc._requestRender(false); await tick();
  assert.ok(decodeURIComponent(src()).includes("05:01"), "new picture");
  mc.hass = { ...mc._hass, states: { "image.map": st("unavailable") } }; await tick(); mc._requestRender(true); assert.strictEqual(src(), null);
  mc.shadowRoot.querySelector(".sheet .so").click(); await tick(); assert.strictEqual(txt(mc.shadowRoot.querySelector(".sheet h2")), "Clean A Room");
  mc.shadowRoot.querySelector(".sheet .so").click(); await tick(); same(calls[calls.length - 1], ["vacuum", "send_command", { entity_id: "vacuum.x", command: "app_segment_clean", params: [{ segments: [19], repeat: 1 }] }]);
  // a floor plan from the config: pick rooms, then send them; made-up rooms only
  const sq = (x) => [[x, 0], [x + 100, 0], [x + 100, 100], [x, 100]];
  const pc = mk("truck-xray-card", { templates: { go: "x", here: "x", home: "x" }, sheets: { p: { title: "Vacuum", plan: { view: [0, 0, 400, 100], service: "script.clean", go_t: "go", here_t: "here", home_t: "home", dock: [5, 5], all: { name: "Clean Whole House", tap: { action: "perform", service: "vacuum.start", data: {} } }, gaps: [[[100, 10], [100, 40]]], fixtures: [sq(20)], outline: sq(0), words: [{ text: ["Nook"], at: [50, 80] }], rooms: [{ name: "Red Room", clean: "Red Room", text: ["Red", "Room"], at: [50, 50], points: sq(0) }, { name: "Blue <b>", clean: "Blue <b>", at: [150, 50], points: sq(100) }, { name: "Hall", clean: "Hall", at: [250, 50], points: sq(200) }, { name: "Attic", at: [350, 50], points: sq(300) }] } } }, sections: [{ type: "rows", title: "A", rows: [{ label: "V", tap: { action: "sheet", sheet: "p" } }] }] }, {});
  tpl(pc, "go", "True"); tpl(pc, "here", "Red room"); tpl(pc, "home", "True"); pc._requestRender(true); await tick();
  const rp = (i) => pc.shadowRoot.querySelectorAll(".rp")[i], go = () => pc.shadowRoot.querySelector(".pl + .so"), tapped = async (el) => { el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, composed: true })); await tick(); };
  await tapped(pc.shadowRoot.querySelector(".li"));
  assert.strictEqual(txt(go()), "Clean Whole House"); assert.strictEqual(pc.shadowRoot.querySelector(".bot").getAttribute("cx"), "5", "on its dock");
  assert.strictEqual(rp(0).getAttribute("role"), "button"); assert.ok(!pc.shadowRoot.querySelector(".pl b"), "names are text");
  await tapped(rp(0)); assert.strictEqual(txt(go()), "Clean Red Room"); assert.strictEqual(rp(0).getAttribute("aria-pressed"), "true");
  await tapped(rp(1)); assert.strictEqual(txt(go()), "Clean Red Room + Blue <b>"); await tapped(rp(2)); assert.strictEqual(txt(go()), "Clean 3 Rooms");
  await tapped(rp(1)); const sent = calls.length; await tapped(rp(3)); assert.strictEqual(txt(go()), "Clean Red Room + Hall", "a room that isn't mapped can't be picked"); assert.strictEqual(calls.length, sent, "picking sends nothing");
  const line = () => txt(pc.shadowRoot.querySelector(".sheet .sl")); let toasts = 0; pc.addEventListener("hass-notification", () => toasts++);
  assert.strictEqual(line(), "Attic: Not Mapped Yet"); for (let i = 0; i < 6; i++) await tapped(rp(3)); assert.strictEqual(toasts, 0, "many taps stack no messages"); assert.strictEqual(pc.shadowRoot.querySelectorAll(".sheet .sl").length, 1);
  pc._sheet.plan.rooms[3].note = "Name It <b>"; await tapped(rp(3)); assert.strictEqual(line(), "Attic: Name It <b>"); await tapped(rp(2)); assert.ok(!pc.shadowRoot.querySelector(".sheet .sl"), "a pick clears it"); await tapped(rp(2));
  await tapped(go()); same(calls[calls.length - 1], ["script", "clean", { room: "Red Room, Hall" }]);
  await tapped(go()); assert.strictEqual(calls.length, sent + 1, "a second tap does not start the whole house"); assert.strictEqual(txt(go()), "Sent");
  clearTimeout(pc._planRest); pc._planRest = null; pc._requestRender(true); await tapped(go()); same(calls[calls.length - 1].slice(0, 2), ["vacuum", "start"]);
  clearTimeout(pc._planRest); pc._planRest = null; tpl(pc, "go", "False"); tpl(pc, "home", "False"); pc._requestRender(true); await tick();
  assert.ok(!go(), "no clean button while it runs"); assert.strictEqual(pc.shadowRoot.querySelector(".bot").getAttribute("cx"), "50", "in the red room"); await tapped(rp(0)); assert.strictEqual(rp(0).getAttribute("aria-pressed"), "false");
  tpl(pc, "here", "Nowhere"); pc._requestRender(true); await tick(); assert.ok(!pc.shadowRoot.querySelector(".bot"));
  const none = w.document.createElement("stat-bars-card"); none.setConfig({ entity: "sensor.odo", title: "Heat", unit: "hr" }); none.hass = { callWS: async () => ({}) }; await tick();
  assert.ok(!none.shadowRoot.querySelector(".b") && txt(none.shadowRoot.querySelector("p")) === "Nothing Yet", "no empty chart");
  const bad = w.document.createElement("stat-bars-card"); bad.setConfig({ entity: "sensor.odo", title: "Driven" }); bad.hass = { callWS: () => Promise.reject(new Error("x")) }; await tick();
  assert.strictEqual(txt(bad.shadowRoot.querySelector("p")), "Couldn't Load This");
  console.log("test640 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
