// The bedside clock (dist/bedside-card.js): clock, tap to wake, many quick taps, good night, morning, a stranger's photo. Sample names only.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom"), tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
// compared as text: some of it was made inside the page
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
(async () => {
  const w = new JSDOM("<!DOCTYPE html><body></body>", { url: "http://localhost/", runScripts: "outside-only", pretendToBeVisual: true }).window;
  w.Image = class { get src() { return this._s; } set src(p) { this._s = p; setTimeout(() => (/bad/.test(p) ? this.onerror() : this.onload()), 1); } };
  w.eval(fs.readFileSync(path.join(__dirname, "../dist/bedside-card.js"), "utf8"));
  let skew = 0; const real = w.Date.now.bind(w.Date); w.Date.now = () => real() + skew;
  const subs = {}, calls = []; let gone = 0, failNext = false, events = [];
  const c = w.document.createElement("bedside-card");
  assert.throws(() => c.setConfig({}), /templates/);
  const T = ["wrong", "still", "outside", "alarm", "lights_on", "step", "fan_on", "stranger", "wx", "wx2"];
  c.setConfig({
    templates: Object.fromEntries(T.map((k) => [k, k])), idle: 20, night: { from: 21, to: 5 }, morning: { from: 5, to: 8, rows: [{ icon: "mdi:sun", text_t: "wx", sub_t: "wx2" }, { icon: "mdi:calendar", calendar: true }] },
    calendars: ["calendar.a", "calendar.b"], climate: { entity: "climate.x", service: "script.nudge", limits: { heat: [64, 76] }, step_t: "step" },
    lights: { off: { service: "script.off", data: { do: "off" } }, back: { service: "script.off", data: { do: "back" } }, room: { entity: "light.den", name: "Den" } },
    fan: { service: "script.fan", items: [{ name: "1 Hour", minutes: 60 }, { name: "Stop Fan", minutes: 0 }] },
  });
  let at = new w.Date(2026, 0, 5, 23, 7); c._now = () => at;
  const st = { "climate.x": { state: "heat", attributes: { temperature: 70 } }, "light.den": { state: "off", attributes: {} } };
  const hass = () => ({ connected: true, states: { ...st }, connection: { subscribeMessage: async (cb, m) => { subs[m.template] = cb; return () => { gone++; }; } },
    callService: async (d, s, x) => { calls.push([`${d}.${s}`, x]); if (failNext) { failNext = false; throw new Error("no"); } },
    callWS: async (m) => ({ path: `${m.path}?authSig=1` }), callApi: async (m, p) => { if (/calendar\.b/.test(p)) throw new Error("x"); return events; } });
  const put = async () => { c.hass = hass(); await tick(5); }, say = async (k, v) => { subs[k]({ result: v }); await tick(5); };
  w.document.body.appendChild(c); await put();
  const $ = (x) => c.shadowRoot.querySelector(x), text = () => $(".r").textContent.replace(/\s+/g, " ").trim(), cls = () => $(".r").className;
  const click = (x) => { const el = typeof x === "string" ? $(x) : x; for (const n of ["pointerdown", "pointerup", "click"]) if (el.isConnected) el.dispatchEvent(new w.Event(n, { bubbles: true, composed: true })); };
  const later = (ms) => { skew += ms; };
  assert.strictEqual(Object.keys(subs).length, T.length);
  // the clock: red at night, and nothing is said to be good before it is known
  assert.match(text(), /^11:07PM/); assert.ok(!/All Good/.test(text())); assert.match(cls(), /clock night/);
  await say("wrong", ""); await say("outside", "49°"); await say("alarm", "6:15 AM"); assert.match(text(), /49°.*6:15 AM.*All Good/);
  await say("wrong", "A Open\nB Offline\nC Cold\nD"); assert.match(text(), /A Open · B Offline · 2 More/); assert.ok($(".ok.bad")); c._page = "panel"; c._until = Infinity; c._draw(); assert.match(text(), /A Open · B Offline · C Cold · D/); c._page = "clock";
  await say("wrong", "<b>x</b>"); assert.ok(!$(".ok b")); await say("wrong", "");
  subs.wrong({ error: "boom" }); await tick(); c._was = ""; c._draw(); assert.ok(!/All Good/.test(text()), "a broken check is not All Good"); await say("wrong", "");
  c.hass = { ...hass(), connected: false }; assert.match(text(), /No Connection/); await put();
  // twelve quick taps on the sleeping clock wake it and press nothing
  await say("step", true); await say("lights_on", 2); assert.strictEqual(c.resting, true);
  for (let i = 0; i < 12; i++) click(".r"); assert.ok($("[data-do=night]") || cls().includes("clock")); same(calls, []); c._page = "clock"; c._draw(); later(5000);
  click(".r"); assert.ok($("[data-do=night]")); assert.strictEqual(c.resting, false); click("[data-do=off]"); same(calls, [], "a double tap does not press what appeared under it"); later(500);
  // temperature: taps add up, one is sent, and it stops at the limit
  for (let i = 0; i < 12; i++) click("[data-do=up]"); assert.match($(".mid b").textContent, /76°/); await tick(1000); same(calls.splice(0), [["script.nudge", { temperature: 76 }]]);
  st["climate.x"].attributes.temperature = 76; await put(); later(1000); click("[data-do=down]"); assert.match(text(), /75°/); later(13000); c._tick(); c._draw(); assert.match(text(), /76°/, "no answer: back to what it really is"); clearTimeout(c._send);
  await say("step", false); assert.ok($("[data-do=up]").disabled); click("[data-do=up]"); await tick(950); same(calls, []); await say("step", true);
  // one room: quick taps count once
  later(500); for (let i = 0; i < 12; i++) click("[data-do=room]"); await tick(); same(calls.splice(0), [["homeassistant.toggle", { entity_id: "light.den" }]]);
  st["light.den"].state = "on"; await put(); assert.ok($("[data-do=room].on"));
  // fan: hours, and Stop only while it runs
  later(2000); click("[data-do=fan]"); same([...c.shadowRoot.querySelectorAll("button")].map((x) => x.textContent), ["1 Hour"]); await say("fan_on", true); assert.strictEqual(c.shadowRoot.querySelectorAll("button").length, 2);
  later(2000); for (let i = 0; i < 6; i++) { const b = $("[data-do='fan:60']"); if (b) click(b); } await tick(); same(calls.splice(0), [["script.fan", { minutes: 60 }]]); assert.match(text(), /Fan On/);
  // tapping the temperature opens the modes and the fan times; one with "sure" asks first, and many quick taps never answer it
  const slow = () => { let done; const h = hass(), was = h.callService; h.callService = (...x) => { was(...x); return new Promise((r) => (done = r)); }; c.hass = h; return () => done(); };
  Object.assign(c._c.climate, { modes: [{ name: "Heat", icon: "i", state: "heat", service: "script.mode", data: { mode: "heat" } }, { name: "Off", icon: "i", state: "off", sure: "Turn Off?", service: "script.mode", data: { mode: "off" } }] });
  await say("fan_on", false); later(3000); c._tick(); click("[data-do=up]"); click("[data-do=fan].mid"); assert.ok($("[data-do='mode:0'].on")); assert.ok(!$("[data-do='fan:0']"));
  later(2000); for (let i = 0; i < 12; i++) { const b = $("[data-do='mode:1']"); if (b) click(b); } await tick(); same(calls, []); assert.match(text(), /Turn Off\?/);
  later(2000); let finish = slow(); click("[data-do='mode:1']"); await tick(1000); same(calls.splice(0), [["script.mode", { mode: "off" }]], "the temperature that was waiting is not sent after it"); assert.match(text(), /Sending/, "said before it is done"); finish(); await tick(); assert.match(text(), /Set To Off/); await put();
  await say("fan_on", true); later(2000); click("[data-do=fan].mid"); assert.ok(!$(".line .on"), "the fan runs: no mode is lit"); assert.ok($("[data-do='fan:0']")); later(2000); finish = slow(); click("[data-do='fan:0']"); await tick(); assert.match(text(), /Stopping The Fan/); finish(); await tick(); assert.match(text(), /Fan Stopped/); calls.length = 0; await put(); delete c._c.climate.modes;
  // a button of your own in place of Fan Only
  c._c.extra = { name: "Shoo", icon: "i", entity: "switch.x", service: "script.shoo", wait: "Shooing" }; c._was = ""; c._draw(); assert.ok($("[data-do=extra]").disabled, "not connected"); st["switch.x"] = { state: "off", attributes: {} }; await put();
  later(2000); finish = slow(); for (let i = 0; i < 12; i++) click("[data-do=extra]"); await tick(); same(calls.splice(0), [["script.shoo", null]].map(([a]) => [a, {}])); assert.match(text(), /Shooing/); finish(); await tick(); assert.match(text(), /Done/); st["switch.x"].state = "on"; await put(); assert.ok($("[data-do=extra].on")); delete c._c.extra;
  // good night: many quick taps are one, the lights are followed, then what is still open
  later(2000); await say("still", "Truck Not Plugged In"); for (let i = 0; i < 12; i++) { const b = $("[data-do=night]") || $("[data-do=back]"); if (b) click(b); } await tick(); same(calls.splice(0), [["script.off", { do: "off" }]]);
  assert.match(text(), /Good Night ?Turning Lights Off.*Truck Not Plugged In/); await say("lights_on", 0); assert.match(text(), /Lights Are Off/); await say("still", ""); assert.match(text(), /Everything Is Set/);
  await say("lights_on", 1); later(13000); c._draw(); assert.match(text(), /1 Light Still On/); click("[data-do=back]"); await tick(); same(calls.splice(0), [["script.off", { do: "back" }]]);
  later(2000); failNext = true; click("[data-do=off]"); await tick(); assert.match(text(), /Didn't Work/); calls.length = 0;
  // Good Night may keep a night light on: its own call and its own count
  c._c.lights.night = { service: "script.off", data: { do: "off", keep: "light.stove" } }; c._page = "panel"; c._was = ""; c._draw(); later(2000); click("[data-do=night]"); await tick(); same(calls.splice(0), [["script.off", { do: "off", keep: "light.stove" }]]);
  await say("lights_on", 1); c._v.night_on = 0; later(13000); c._draw(); assert.match(text(), /Lights Are Off/); c._page = "off"; c._draw(); assert.match(text(), /1 Light Still On/); delete c._v.night_on;
  // lights.hide_off: no All Off, Good Night takes its place
  c._c.lights.hide_off = true; c._page = "panel"; c._draw(); assert.ok(!$("[data-do=off]")); assert.ok($("[data-do=night].wide")); c._c.lights.hide_off = false; c._draw(); assert.ok($("[data-do=off]")); assert.ok(!$(".wide"));
  // left alone it goes back to the clock
  later(31000); c._tick(); assert.match(cls(), /clock night/);
  // a press is not redrawn away
  click(".r"); later(500); const b = $("[data-do=off]"); b.dispatchEvent(new w.Event("pointerdown", { bubbles: true, composed: true })); await say("outside", "48°"); await say("lights_on", 5); assert.strictEqual($("[data-do=off]"), b); b.dispatchEvent(new w.Event("pointerup", { bubbles: true, composed: true })); await tick(90);
  later(21000); c._tick();
  // a stranger: a new photo for a minute, dim, then the clock; an old one, a missing one or the same one again is not shown
  const s = () => Math.floor(w.Date.now() / 1000);
  await say("stranger", `${s() - 900}|/media/local/a.jpg|Yard`); await tick(); assert.ok(!$("img")); await say("stranger", `${s()}|/media/local/bad.jpg|Yard`); await tick(); assert.ok(!$("img"));
  later(5000); const one = `${s()}|/media/local/a.jpg?v=3|In The <Yard>`; await say("stranger", one); await tick(); assert.strictEqual($("img").getAttribute("src"), "/media/local/a.jpg?authSig=1"); assert.match(text(), /In The <Yard>/); assert.match(cls(), /who night/); assert.strictEqual(c.resting, false);
  later(61000); c._tick(); assert.ok(!$("img")); await say("stranger", one); await tick(); assert.ok(!$("img"));
  later(5000); await say("stranger", `${s()}|/media/local/a.jpg|Yard`); await tick(); click("img"); assert.ok(!$("img")); assert.match(cls(), /clock/); same(calls, []);
  // morning: the first thing with a time that isn't over, else the all-day one, and yesterday's all-day event is not today's
  at = new w.Date(2026, 0, 6, 6, 30); const iso = (h) => new Date(2026, 0, 6, h).toISOString();
  events = [{ summary: "Old", start: { date: "2026-01-05" }, end: { date: "2026-01-06" } }, { summary: "Break", start: { date: "2026-01-02" }, end: { date: "2026-01-09" } }, { summary: "Late", start: { dateTime: iso(15) }, end: { dateTime: iso(16) } }, { summary: "Dentist", start: { dateTime: iso(9) }, end: { dateTime: iso(10) } }, { summary: "Early", start: { dateTime: iso(4) }, end: { dateTime: iso(5) } }];
  await say("wx", "49° Clear"); c._tick(); await tick(); assert.match(cls(), /am/); assert.ok(!/night/.test(cls())); assert.match(text(), /6:30AM ?Tue, Jan 6.*49° Clear.*Dentist ?9:00 AM/);
  events = events.slice(0, 2); later(601000); c._tick(); await tick(); assert.match(text(), /Break ?All Day/); events = []; later(601000); c._tick(); await tick(); assert.match(text(), /Nothing Planned/);
  // by day a plain clock; the picture moves a little; gone from the page it stops listening
  at = new w.Date(2026, 0, 6, 12, 0); c._draw(); assert.match(cls(), /^r clock$/); const a = $(".in").style.transform; at = new w.Date(2026, 0, 6, 12, 1); c._draw(); assert.notStrictEqual($(".in").style.transform, a);
  // asleep holds the morning view back and keeps red; a lit room needs no red
  at = new w.Date(2026, 0, 6, 6, 30); c._v.asleep = "True"; c._draw(); assert.match(cls(), /clock night/); c._v.asleep = "False"; c._draw(); assert.match(cls(), /^r am$/);
  at = new w.Date(2026, 0, 6, 22, 0); c._c.night.lit = "light.den"; st["light.den"].state = "on"; await put(); c._draw(); assert.match(cls(), /^r clock$/); st["light.den"].state = "off"; await put(); assert.match(cls(), /clock night/);
  // sunrise glow: before the alarm, over the night look, gone at 0; a tap still opens the buttons
  at = new w.Date(2026, 0, 6, 5, 0); c._v.asleep = "True"; c._v.glow = 30; c._draw(); assert.match(cls(), /^r clock glow$/); assert.strictEqual($(".r").style.getPropertyValue("--glow"), "0.3"); c._v.glow = 100; c._draw(); assert.match(cls(), /glow high$/);
  click(".r"); assert.ok($("[data-do=night]")); c._page = "clock"; c._v.glow = 0; c._draw(); assert.match(cls(), /clock night/); c._v.alarm = "No Alarm Set"; c._draw(); assert.ok($("ha-icon[icon='mdi:alarm-off']")); c._v.asleep = "";
  // holding the room's button sends its low light once, and letting go is not a tap; a short press still toggles
  c._c.lights.room.hold = { service: "light.turn_on", data: { entity_id: "light.den", brightness_pct: 12 } }; c._page = "panel"; c._until = Infinity; c._was = ""; c._draw(); later(5000); calls.length = 0;
  const hb = $("[data-do=room]"), ev = (n) => hb.dispatchEvent(new w.Event(n, { bubbles: true, composed: true }));
  ev("pointerdown"); await tick(620); ev("pointerup"); ev("click"); await tick(80); same(calls.splice(0), [["light.turn_on", { entity_id: "light.den", brightness_pct: 12 }]]);
  later(2000); click("[data-do=room]"); await tick(); same(calls.splice(0), [["homeassistant.toggle", { entity_id: "light.den" }]]); await tick(80);
  st["light.den"].state = "off"; await put(); c._c.lights.room.on = { brightness: 254 }; later(2000); click("[data-do=room]"); await tick(); same(calls.splice(0), [["light.turn_on", { entity_id: "light.den", brightness: 254 }]]); await tick(80);
  // the evening's Good Night also shows the day that comes; after midnight that is today
  at = new w.Date(2026, 0, 6, 22, 0); c._c.tomorrow = { forecast: "weather.x", leave_t: "leave", truck_t: "tk", truck_sub_t: "tk2" }; const iso7 = (h) => new Date(2026, 0, 7, h).toISOString();
  events = [{ summary: "Dentist", start: { dateTime: iso7(9) }, end: { dateTime: iso7(10) } }]; Object.assign(c._v, { still: "", leave: "Other|Leave 7:00\nDentist|Leave 8:20", tk: "Truck 82%", tk2: "Enough Range" }); c._page = "panel"; c._draw(); later(2000);
  click("[data-do=night]"); await tick(); subs[undefined]({ type: "hourly", forecast: [{ datetime: iso7(3), temperature: 41 }, { datetime: iso7(6), temperature: 38.4 }, { datetime: iso7(12), temperature: 20 }] }); await tick();
  assert.match(text(), /Good Night.*Wednesday.*Dentist ?9:00 AM · Leave 8:20.*Low 38°.*Truck 82% ?Enough Range/); assert.strictEqual(c._next().getDate(), 7); at = new w.Date(2026, 0, 7, 0, 30); assert.strictEqual(c._next().getDate(), 7); delete c._c.tomorrow; calls.length = 0;
  // the morning line for what happened overnight takes the place of All Good
  at = new w.Date(2026, 0, 6, 6, 30); c._page = "clock"; c._v.slept = "Gordon <67>"; c._v.wrong = ""; c._draw(); assert.match($(".slept").textContent, /Gordon <67>/); assert.ok(!/All Good/.test(text())); c._v.slept = "";
  // the stranger's photo: lights and live video, each once; the video closes by itself or on a tap
  at = new w.Date(2026, 0, 6, 23, 0); c._c.cams = { Yard: { entity: "camera.y", timer: "timer.y", lights: ["light.p"], lights_name: "Porch" } }; c._c.cam_service = "script.cam"; c._c.cam_light = { brightness: 254 };
  Object.assign(st, { "camera.y": { state: "idle", attributes: {} }, "timer.y": { state: "idle", attributes: {} }, "light.p": { state: "off", attributes: {} } }); await put();
  later(5000); await say("stranger", `${s()}|/media/local/b.jpg|Yard`); await tick(); assert.ok($("[data-do=watch]")); for (let i = 0; i < 6; i++) click("[data-do=porch]"); await tick(); same(calls.splice(0), [["light.turn_on", { entity_id: ["light.p"], brightness: 254 }]]);
  w.loadCardHelpers = async () => ({ createCardElement: () => { const d = w.document.createElement("div"); d.innerHTML = "<video></video>"; Object.defineProperty(d.firstChild, "readyState", { value: 4 }); return d; } });
  click("[data-do=watch]"); await tick(); same(calls.splice(0), [["script.cam", { cam: "camera.y", action: "open" }]]); assert.match($(".live small").textContent, /Waking/); assert.strictEqual(c.resting, false);
  st["camera.y"].state = "streaming"; st["timer.y"].state = "active"; await put(); c._tick(); await tick(); later(3100); c._tick(); await tick(); c._tick(); await tick(); assert.strictEqual($(".live small").textContent, "Live"); assert.strictEqual($(".live video").muted, true);
  st["timer.y"].state = "idle"; await put(); c._tick(); await tick(); assert.ok(!$(".live")); same(calls.splice(0), [["script.cam", { cam: "camera.y", action: "close" }]]); assert.match(cls(), /clock/);
  c._seen = ""; st["camera.y"].state = "idle"; await put(); await say("stranger", `${s()}|/media/local/b.jpg|Yard`); await tick(); click("[data-do=watch]"); $(".live").click(); assert.ok($(".live"), "the second half of a double tap does not close it"); later(1000); $(".live").click(); assert.ok(!$(".live")); calls.length = 0;
  // live_stills: pictures instead of video, stopped when it is closed
  c._c.live_stills = true; st["camera.y"] = { state: "streaming", attributes: { access_token: "k&1" } }; st["timer.y"].state = "active"; await put(); c._seen = ""; later(5000); await say("stranger", `${s()}|/media/local/b.jpg|Yard`); await tick(); click("[data-do=watch]"); c._tick(); later(1600); c._tick(); await tick(30);
  assert.match($(".live img").getAttribute("src"), /camera_proxy\/camera\.y\?token=k%261&t=/); c._tick(); assert.strictEqual($(".live small").textContent, "Live"); later(1000); $(".live").click(); assert.ok(!$(".live")); calls.length = 0;
  c.remove(); await tick(); assert.strictEqual(gone, T.length + 1); assert.strictEqual(c._t, null);
  // the page frame (dist/scene-cards.js) waits for a card whose file arrives later instead of saying it couldn't load
  for (const f of ["../cards/home-card.js", "../dist/scene-cards.js"]) w.eval(fs.readFileSync(path.join(__dirname, f), "utf8"));
  const fr = w.document.createElement("wall-frame-card"); fr.setConfig({ from: "x" }); w.document.body.appendChild(fr);
  fr.hass = { callWS: async () => ({ views: [{ cards: [{ type: "custom:late-card" }] }] }) }; await tick(60); assert.strictEqual(fr.textContent, "");
  w.eval("customElements.define('late-card', class extends HTMLElement { setConfig() { this.textContent = 'here'; } })"); await tick(60); assert.strictEqual(fr.textContent, "here"); fr.remove();
  console.log("test1613 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
