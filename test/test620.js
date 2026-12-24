// Look pass: kid lights remote, truck picture, big numbers, smooth chart, Visitors filters, calendar strip and merge, Today's shared habitat count.
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path"), assert = require("assert");
const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", pretendToBeVisual: true }).window;
w.eval(fs.readFileSync(path.join(__dirname, "../dist/ha-animal-room-cards.js"), "utf8"));
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const make = async (tag, cfg, hass) => {
  const el = w.document.createElement(tag);
  el.setConfig(cfg); w.document.body.append(el); el.hass = hass; await wait(); return el;
};
const $ = (el, s) => el.shadowRoot.querySelector(s), $$ = (el, s) => [...el.shadowRoot.querySelectorAll(s)];
(async () => {
  // Kid lights
  const calls = []; let fail = false; const toasts = [];
  const light = (state, a = {}) => ({ "light.k": { state, attributes: a }, "script.party": { state: "off", attributes: {} } });
  const H = (states) => ({ states, callService: async (d, s, data) => { if (fail) throw new Error("No Reply"); calls.push([`${d}.${s}`, data]); } });
  const cfg = { name: "<i>Kid</i>", entity: "light.k", party: "script.party", theme: "nope", scenes: [{ name: "Bright", icon: "mdi:x", service: "script.bright", color: "red;x" }] };
  const k = await make("kid-lights-card", cfg, H(light("on", { brightness: 128, rgb_color: [1, 2, 3] })));
  k.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  assert.ok(!$(k, "h1 i"), "name is escaped"); assert.ok($(k, ".page.space.on"));
  assert.strictEqual($(k, ".status").textContent, "Lights On · 50%");
  $(k, "[data-scene]").click(); await wait(); assert.deepStrictEqual(calls.pop()[0], "script.bright");
  $(k, "[data-color='5']").click(); await wait(); assert.deepStrictEqual(JSON.parse(JSON.stringify(calls.pop())), ["light.turn_on", { entity_id: "light.k", rgb_color: [30, 100, 255] }]);
  const party = light("on", { brightness: 255 }); party["script.party"].state = "on"; k.hass = H(party);
  assert.strictEqual($(k, ".status").textContent, "Party Time!");
  calls.length = 0; $(k, "[data-color='0']").click(); await wait(); assert.deepStrictEqual(calls.map((c) => c[0]), ["script.turn_off", "light.turn_on"], "a color ends Party first");
  const sl = $(k, "[data-bri]"); sl.value = "30"; sl.dispatchEvent(new w.Event("input", { bubbles: true }));
  k.hass = H(light("on", { brightness: 255 })); assert.strictEqual(sl.value, "30", "an update does not move the slider mid-drag");
  calls.length = 0; sl.dispatchEvent(new w.Event("change", { bubbles: true })); await wait(); assert.strictEqual(calls[0][1].brightness_pct, 30);
  calls.length = 0; $(k, "[data-power]").click(); await wait(); assert.strictEqual(calls[0][0], "light.turn_off");
  fail = true; $(k, "[data-power]").click(); await wait(); assert.ok(/Failed: No Reply/.test(toasts.pop()), "a failure is shown");
  k.hass = H({}); assert.strictEqual($(k, ".status").textContent, "Lights Not Connected");

  const dino = await make("kid-lights-card", { ...cfg, theme: "dino" }, H(light("off"))); assert.ok($(dino, ".page.dino .art"), "the dino theme draws its scene"); assert.ok(!$(k, ".art"));
  const pop = await make("kid-lights-card", { ...cfg, theme: "popstar" }, H(light("off"))); assert.ok($(pop, ".page.popstar .art"));

  // Kid's day, countdowns and day strip (made-up events, fixed dates)
  const L = w.customElements.get("kid-lights-card").logic, D = (x) => { const [y, m, d] = x.split("-").map(Number); return new w.Date(y, m - 1, d); };
  const A = (summary, s, e) => ({ summary, start: { date: s }, end: { date: e } });
  const evs = L.parseEvents([A("Moon", "2030-03-05", "2030-03-06"), A("Blue", "2030-03-13", "2030-03-14"), A("Red", "2030-03-16", "2030-03-17"),
    A("Zee - Spring Break", "2030-03-04", "2030-03-09"), A("Zee - No School", "2030-03-11", "2030-03-12"), A("Zee's Birthday", "2030-03-20", "2030-03-21"), A("Zee Trip?", "2030-03-07", "2030-03-08"), A("Countdown: Zoo", "2030-03-25", "2030-03-26"),
    { summary: "Zee – Dentist", start: { dateTime: "2030-03-06T07:30:00" }, end: { dateTime: "2030-03-06T08:30:00" } }, { summary: "Zee – Big Meeting", start: { dateTime: "2030-03-06T09:30:00" }, end: { dateTime: "2030-03-06T10:30:00" } },
    { summary: "Zee – Chess", start: { dateTime: "2030-03-06T17:45:00" }, end: { dateTime: "2030-03-06T18:30:00" } }]);
  assert.deepStrictEqual([...L.myDay(evs, "Zee", D("2030-03-06"), /dentist/i)[0]].map((e) => e.text + e.time), ["Spring Break", "Chess5:45 PM"], "hidden events stay off a kid's page");
  const cd = [...L.countdowns(evs, [], { kid: "Zee", repeat: [{ name: "Star Day", day: 2, unless: "^moon$" }] }, D("2030-03-05"))].map((x) => `${x.name} ${x.n}`);
  assert.deepStrictEqual(cd, ["Back To School 7", "Star Day 7", "My Birthday 15", "Zoo 20"], "back to school skips the weekend and the day off; the repeat skips the matching day");
  const strip = { here: "A", there: "B", yes: "^blue$", no: "^red$", rules: [{ days: [1] }, { days: [2, 3], unless: "^moon$", check: 2 }, { days: [6] }] };
  assert.deepStrictEqual(["2030-03-04", "2030-03-05", "2030-03-06", "2030-03-07", "2030-03-09", "2030-03-12", "2030-03-13", "2030-03-16"].map((d) => L.isHere(evs, strip, D(d))), [true, false, false, false, true, true, true, false]);
  assert.strictEqual(L.isHere(evs, { ...strip, rules: [] }, D("2030-03-13")), true, "a yes event wins");
  const items = [{ uid: "a", summary: "Water Plants", status: "completed" }, { uid: "b", summary: "Laundry", status: "needs_action" }], upd = [];
  const kh = { states: { ...light("off"), "todo.c": { state: "1", attributes: {} } }, callWS: async () => ({ items }), callApi: async () => { throw new Error("x"); }, callService: async (d, s, data) => upd.push(data) };
  const kc = await make("kid-lights-card", { ...cfg, kid: "Zee", calendar: "calendar.x", chores: "todo.c", strip }, kh);
  assert.ok(/Couldn't Load/.test($(kc, "[data-day]").textContent)); assert.ok(!$(kc, ".hs"), "no guess without the calendar");
  const ks = await make("kid-lights-card", { ...cfg, kid: "Zee", calendar: "calendar.x", strip: { here: "A", there: "B", rules: [{ days: [new Date().getDay()] }] } }, { ...kh, callApi: async () => [] }); await wait();
  assert.strictEqual($$(ks, "[data-day] section:first-child .hs .hd").length, 7, "the colored days sit in the My Day box"); assert.strictEqual($$(ks, ".hd.here").length, 1);
  assert.strictEqual($$(kc, ".chore").length, 2); assert.ok(!$(kc, ".yay")); $(kc, "[data-chore='b']").click(); await wait();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(upd)), [{ entity_id: "todo.c", item: "b", status: "completed" }]); assert.ok($(kc, ".yay"), "all done is celebrated");

  // Scenes react to taps and follow the chores
  for (const [theme, half, full] of [["dino", "[data-pet='wiggle'] path[stroke]", "[data-pet='hop']"], ["popstar", ".beam", ".glit"]]) {
    const its = [{ uid: "a", summary: "A", status: "completed" }, { uid: "b", summary: "B", status: "needs_action" }];
    const kt = await make("kid-lights-card", { ...cfg, theme, chores: "todo.c" }, { ...kh, callWS: async () => ({ items: its }) }); await wait();
    assert.ok($(kt, half) && !$(kt, full) && !$(kt, ".art.show"), theme + " part way"); $(kt, "[data-chore='b']").click(); await wait(); assert.ok($(kt, full) && $(kt, ".art.show"), theme + " all done");
    const before = upd.length;
    for (const pet of $$(kt, "[data-pet]")) { const m = pet.dataset.pet.split(","); pet.dispatchEvent(new w.Event("click", { bubbles: true })); assert.ok(pet.classList.contains(m[0]), m[0]); }
    if (theme === "popstar") { $$(kt, ".floor path")[4].dispatchEvent(new w.Event("click", { bubbles: true })); assert.strictEqual($$(kt, ".floor .lit").length, 30); }
    assert.strictEqual(upd.length, before, "playing never touches the lights or chores");
  }

  // Holidays: dates, art for every scene, birthdays, and a plain scene when the art file is missing
  const plain = await make("kid-lights-card", { ...cfg, theme: "dino", holiday: "christmas" }, H(light("off")));
  assert.ok($(plain, ".art") && !$(plain, "[data-h] *"), "no art file, no trouble");
  w.eval(fs.readFileSync(path.join(__dirname, "../dist/holiday-art.js"), "utf8"));
  const HA = w.SceneHolidayArt, on = (s) => HA.pick(D(s));
  for (const [s, want] of Object.entries({ "2030-11-30": "", "2030-12-01": "christmas", "2030-12-30": "christmas", "2030-12-31": "newyear", "2031-01-01": "newyear", "2031-01-02": "", "2027-02-07": "", "2027-02-08": "valentine", "2027-02-15": "",
    "2027-03-20": "", "2027-03-21": "easter", "2027-03-28": "easter", "2027-03-29": "", "2028-04-16": "easter", "2029-04-01": "easter", "2038-04-25": "easter", "2027-07-04": "july4", "2027-07-05": "", "2027-10-01": "halloween", "2027-11-01": "",
    "2026-11-26": "thanksgiving", "2026-11-27": "", "2027-11-25": "thanksgiving", "2027-11-14": "", "2028-11-23": "thanksgiving", "2029-11-22": "thanksgiving", "2030-11-28": "thanksgiving", "2030-11-29": "" })) assert.strictEqual(on(s), want, s);
  const terra = (o, h = {}) => make("home-card", { theme: "terrarium", sections: [], ...o }, { states: {}, connection: { subscribeMessage: async () => () => {} }, ...h });
  const filled = (el) => $$(el, "[data-h]").filter((g) => g.innerHTML).map((g) => g.dataset.h).sort().join();
  for (const holiday of HA.names) for (const [scene, el] of [["dino", await make("kid-lights-card", { ...cfg, theme: "dino", kid: "Zee", holiday }, H(light("off")))], ["popstar", await make("kid-lights-card", { ...cfg, theme: "popstar", kid: "Zee", holiday }, H(light("off")))], ["terrarium", await terra({ holiday })]]) {
    assert.strictEqual(filled(el), Object.keys(HA.get(holiday, scene, new Date())).sort().join(), `${holiday} ${scene}: every piece has a place`);
    assert.ok(!/undefined|NaN/.test($(el, "svg").innerHTML), `${holiday} ${scene}`);
  }
  assert.strictEqual(filled(await terra({ holiday: "off" })), "");
  const bday = (summary) => ({ callApi: async () => [{ summary }] });
  for (const [s, want] of [["Zee's Birthday", true], ["Zee – Max's Birthday Party", false], ["Zee's Birthday Party", false]]) { const el = await terra({ calendar: "calendar.x" + s.length }, bday(s)); assert.strictEqual($(el, "svg").dataset.holiday === "birthday", want, s); }

  // Visitors filters
  const now = Math.floor(Date.now() / 1000);
  const visit = (desc, i) => ({ summary: "v", description: JSON.stringify({ t: now - i * 60, m: 3, n: 2, cams: "Carport", desc }) });
  const vis = await make("camera-visits-card", { entity: "todo.v" }, { states: {}, callWS: async () => ({ items: ["A man walking", "Delivery driver with a box", "A gray cat", "A white truck passing", "Odd blur"].map(visit) }) });
  assert.deepStrictEqual($$(vis, ".kind").map((b) => b.textContent), ["All 5", "People 1", "Deliveries 1", "Animals 1", "Other 2"], "every visit is in a group");
  assert.strictEqual($$(vis, ".v-row").length, 5, "everything shows until a filter is picked");
  $(vis, "[data-kind='delivery']").click(); assert.strictEqual($$(vis, ".v-row").length, 1);

  // Calendar: one payday, a strip, jump targets
  const d = new Date(); const iso = (n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const pay = { summary: "Pay Day", start: { date: iso(2) }, end: { date: iso(3) } };
  const cal = await make("agenda-card", { calendars: [{ entity: "calendar.a", name: "A" }, { entity: "calendar.b", name: "B" }] }, { states: {}, callApi: async () => [pay] });
  await wait(80);
  assert.strictEqual($$(cal, ".sd").length, 14); assert.strictEqual($$(cal, ".sd.has").length, 1);
  assert.strictEqual($$(cal, ".ev").length, 1, "the same event on two calendars is one row"); assert.ok($(cal, "[data-day-idx='2']"));

  // Home card: truck picture, big numbers, attention lines, problem limit
  const home = await make("home-card", { hero: { attention_t: "a" }, templates: { a: "x", t: "x", n: "x", p: "x", l: "x" }, sections: [
    { type: "vehicle", title: "Tires", items: ["FL", "FR", "RL", "RR"].map((name) => ({ name, state_t: "t", tone_t: "n" })) },
    { type: "stats", title: "Month", items: [1, 2, 3, 4].map((i) => ({ label: `L${i}`, text_t: "t" })) },
    { type: "animals", title: "Animals", max: 1, problems_t: "p", tap: { action: "navigate", path: "/x" } },
    { type: "truck", title: "Truck", line_t: "l" },
  ] }, { states: {}, connection: { subscribeMessage: async (cb, m) => { const v = { a: "🔴 **P** · Dirty\n\n🌡️ Q", t: "40 psi", n: "red", p: "A|1|/a\nB|2|/b\nC|3|/c", l: "1 mi · Locked" }; cb({ result: Object.keys(v).length ? (m.template === "x" ? undefined : "") : "" }); return () => {}; } } });
  Object.assign(home._tplVals || home._vals || home._values || {}, {}); home._tv = (key) => ({ a: "🔴 **P** · Dirty\n\n🌡️ Q", t: "40 psi", n: "red", p: "A|1|/a\nB|2|/b\nC|3|/c", l: "1 mi · Locked" }[key] || ""); home._render();
  assert.strictEqual($$(home, ".veh .vt").length, 4); assert.strictEqual($$(home, ".stat").length, 4);
  assert.deepStrictEqual($$(home, ".need").map((n) => n.textContent), ["P · Dirty", "Q"], "no emoji beside the warning icon");
  assert.ok($$(home, ".sub").some((s) => s.textContent === "+2 More ›")); assert.strictEqual($$(home, ".segs span").length, 2);
  console.log("ok look pass");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
