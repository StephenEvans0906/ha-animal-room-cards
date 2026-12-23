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
