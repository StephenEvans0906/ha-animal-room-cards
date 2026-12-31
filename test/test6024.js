// Corkbark live readings (test6024): apps/reptile/link/rlive.js judges a sensor reading as the Reptile Room dashboard
// does (targets from sensor.reptile_habitat_data first, else the record's tgt; day from dayStart to dayEnd; the 2 hours
// after lights on and lights off are ramp hours with the day and night ranges combined; 3 °F / 10 points off is "Too",
// less is "A Bit"), reads Home Assistant through a pretend connection only with read commands (subscribe_entities,
// recorder statistics, history), keeps what it read in memory, and draws the animal page's row: nothing without a
// sensor, "Couldn't Reach Home Assistant" with the last known value, Sensor Not Reporting after 3 hours.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const L = require("../apps/reptile/link/rlive.js");
const P = (x) => JSON.parse(JSON.stringify(x));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the ranges at an hour: the rough green snake's lights are 7 am to 7 pm ----
const rgs = [7, 19, 78, 88, 50, 75, 68, 75, 50, 75, 0];
const habitat = { rough_green_snake: rgs, snakey: [8, 22, 82, 88, 50, 65, 72, 76, 65, 90, 14] };
const tg = L.habitatTgt(habitat, ["rough_green_snake"]);
assert.deepStrictEqual(P(L.rangesAt(tg, 6)), { phase: "night", t: [68, 75], rh: [50, 75] }, "6 am: night");
assert.deepStrictEqual(P(L.rangesAt(tg, 7)), { phase: "ramp", t: [68, 88], rh: [50, 75] }, "7 am: lights on, ramp");
assert.strictEqual(L.rangesAt(tg, 8).phase, "ramp", "8 am: still ramp");
assert.deepStrictEqual(P(L.rangesAt(tg, 9)), { phase: "day", t: [78, 88], rh: [50, 75] }, "9 am: day");
assert.strictEqual(L.rangesAt(tg, 18).phase, "day", "6 pm: day");
assert.strictEqual(L.rangesAt(tg, 19).phase, "ramp", "7 pm: lights off, ramp");
assert.strictEqual(L.rangesAt(tg, 20).phase, "ramp");
assert.strictEqual(L.rangesAt(tg, 21).phase, "night", "9 pm: night");
// the same ranges as the dashboard's own rule (cards/shared.js targetsAt) at every hour
const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
dom.window.eval(fs.readFileSync(path.join(__dirname, "../cards/shared.js"), "utf8"));
const ARC = dom.window.ARC;
const hass = { states: { "sensor.reptile_habitat_data": { state: "19", attributes: { targets: habitat } } } };
for (const key of ["rough_green_snake", "gtp"]) {
  const card = ARC.habitatTgt(hass, key), mine = L.habitatTgt(habitat, [key]);
  for (let hr = 0; hr < 24; hr++) {
    const c = ARC.targetsAt(card, hr), m = L.rangesAt(mine, hr);
    assert.deepStrictEqual([P(m.t), P(m.rh)], [P(c.tr), P(c.hrng)], `${key} at ${hr}: the dashboard's ranges`);
  }
}
// gtp is Snakey on the dashboard; the name in the temperature sensor finds it too; the record's tgt is the fallback
assert.strictEqual(L.targetsFor({ id: "gtp" }, habitat).tDay[0], 82);
assert.strictEqual(L.targetsFor({ id: "x1", haTemp: "sensor.rough_green_snake_temperature" }, habitat).dayStart, 7);
assert.strictEqual(L.targetsFor({ id: "x1", sensorId: "rough_green_snake" }, habitat).dayEnd, 19);
const own = L.targetsFor({ id: "nobody", tgt: { dayStart: 9, dayEnd: 21, tDay: [80, 85], tNight: ["70°F", "74"], rhDay: [40, 60] } }, habitat);
assert.deepStrictEqual(P(own), { dayStart: 9, dayEnd: 21, tDay: [80, 85], tNight: [70, 74], rhDay: [40, 60], rhNight: null, src: "record" }, "the record's targets, text read as numbers");
assert.strictEqual(L.targetsFor({ id: "nobody", tgt: {} }, null), null, "no targets at all");
// (no light hours: 7 am to 7 pm, as Corkbark's Govee row and Log It (Duet E6 #1, test6500); a record with only a day
// range uses it at night too)
assert.deepStrictEqual(P(L.rangesAt({ tDay: [80, 85] }, 3)), { phase: "night", t: [80, 85], rh: null }, "no light hours: 3 am is night, the only range");
assert.deepStrictEqual(P(L.rangesAt({ tDay: [80, 85], tNight: [70, 75] }, 3)), { phase: "night", t: [70, 75], rh: null }, "no light hours: the night range at 3 am");

// ---- the words ----
const w = (tf, rh, hr = 12) => { const s = L.status({ tf, rh, tg, hr }); return [s.k, s.word]; };
assert.deepStrictEqual(w(82, 60), ["ok", "In Range"]);
assert.deepStrictEqual(w(89.5, 60), ["warn", "A Bit Warm"]);
assert.deepStrictEqual(w(91, 60), ["bad", "Too Hot"]);
assert.deepStrictEqual(w(76, 60), ["warn", "A Bit Cool"]);
assert.deepStrictEqual(w(74.9, 60), ["bad", "Too Cold"]);
assert.deepStrictEqual(w(82, 80), ["warn", "A Bit Humid"]);
assert.deepStrictEqual(w(82, 39), ["bad", "Too Dry"]);
assert.deepStrictEqual(w(89, 45), ["warn", "A Bit Warm · A Bit Dry"], "both off: both words, the worse color");
assert.deepStrictEqual(w(95, 45), ["bad", "Too Hot · A Bit Dry"]);
assert.deepStrictEqual(w(76.28, 65.8, 19), ["ok", "In Range"], "7:43 pm, 76.3 °F: a ramp hour, in range");
assert.deepStrictEqual(w(76.28, 65.8, 22), ["warn", "A Bit Warm"], "the same at 10 pm: night, a bit warm");
assert.deepStrictEqual(w(NaN, 60), ["ok", "In Range"], "humidity only");
assert.deepStrictEqual(P(L.status({ tf: 80, rh: NaN, tg: null, hr: 12 })), { phase: "day", tr: null, hr: null, t: null, h: null, k: null, word: "" }, "no targets: no word");

// ---- daily averages and the merge with logged readings ----
const at = (d, h) => new Date(`${d}T${String(h).padStart(2, "0")}:30:00`).getTime();
const pts = [[at("2026-12-20", 12), 80], [at("2026-12-20", 14), 84], [at("2026-12-20", 7), 70], [at("2026-12-20", 23), 71], [at("2026-12-20", 3), 69], [at("2026-12-21", 12), 86]];
assert.deepStrictEqual(L.daily(pts, tg), { day: [{ date: "2026-12-20", v: 82 }, { date: "2026-12-21", v: 86 }], night: [{ date: "2026-12-20", v: 70 }] }, "day and night averages; the 7 am ramp hour left out");
const m = L.merge([{ date: "2026-12-21", v: 90 }], [{ date: "2026-12-20", v: 82 }, { date: "2026-12-21", v: 86 }, { date: "2026-08-01", v: 1 }], "2026-12-01", "2026-12-31");
assert.deepStrictEqual(m, [{ date: "2026-12-20", v: 82 }, { date: "2026-12-21", v: 90 }], "a logged reading keeps its date; outside the chart's days left out");
assert.strictEqual(L.agoText(0, 30000), "Just Now"); assert.strictEqual(L.agoText(0, 5 * 60000), "5 Min Ago"); assert.strictEqual(L.agoText(0, 60 * 60000), "1 Hour Ago");

// ---- a pretend Home Assistant connection (only read commands are answered; anything else fails the test) ----
const NOW = new Date("2026-12-30T19:43:30").getTime();
function conn(opts = {}) {
  const calls = [];
  const c = {
    calls,
    async call(msg) {
      calls.push(msg.type);
      if (msg.type === "unsubscribe_events") return null;
      if (msg.type === "recorder/statistics_during_period") {
        assert.deepStrictEqual(msg.units, { temperature: "°F" }); assert.strictEqual(msg.period, "hour");
        return opts.stats || {};
      }
      if (msg.type === "history/history_during_period") {
        assert.ok(msg.minimal_response && msg.no_attributes, "minimal history, no attributes");
        return opts.history || {};
      }
      throw new Error(`a read-only link sent ${msg.type}`);
    },
    async subscribe(msg, cb) {
      assert.strictEqual(msg.type, "subscribe_entities");
      calls.push(msg.type + ":" + msg.entity_ids.join(","));
      setTimeout(() => cb({ a: Object.fromEntries(Object.entries(opts.states || {}).filter(([k]) => msg.entity_ids.includes(k))) }), 1);
      return () => { calls.push("unsubscribe"); return Promise.resolve(); };
    },
  };
  return c;
}
const states = {
  "sensor.rough_green_snake_temperature": { s: "76.28", a: { unit_of_measurement: "°F" }, lc: (NOW - 2 * 60000) / 1000 },
  "sensor.rough_green_snake_humidity": { s: "65.8", a: { unit_of_measurement: "%" }, lc: (NOW - 3 * 60000) / 1000, lu: (NOW - 30000) / 1000 },
  "sensor.reptile_habitat_data": { s: "19", a: { targets: habitat } },
};
(async () => {
  const s = { t: "sensor.rough_green_snake_temperature", h: "sensor.rough_green_snake_humidity" };
  const c1 = conn({ states });
  const r = await L.readNow(c1, s);
  assert.strictEqual(r.t.v, 76.28); assert.strictEqual(r.h.v, 65.8); assert.strictEqual(r.h.at, NOW - 30000, "last updated"); assert.ok(r.habitat.rough_green_snake);
  assert.ok(c1.calls[0] === "subscribe_entities:sensor.rough_green_snake_temperature,sensor.rough_green_snake_humidity,sensor.reptile_habitat_data" && c1.calls.includes("unsubscribe"), c1.calls.join(" "));
  // a sensor in °C is shown in °F
  const rc = await L.readNow(conn({ states: { "sensor.c": { s: "25", a: { unit_of_measurement: "°C" }, lc: NOW / 1000 } } }), { t: "sensor.c", h: "" });
  assert.strictEqual(rc.t.v, 77); assert.strictEqual(rc.h, null);
  // statistics first; a sensor without them: its history, hour by hour
  const c2 = conn({ stats: { [s.t]: [{ start: at("2026-12-20", 12) - 1800000, mean: 81 }] }, history: { [s.h]: [{ s: "60", lu: at("2026-12-20", 12) / 1000 }, { s: "70", lu: (at("2026-12-20", 12) + 60000) / 1000 }, { s: "unavailable", lu: at("2026-12-20", 13) / 1000 }] } });
  const hst = await L.readHist(c2, s, NOW - 90 * 86400000, NOW, "°F");
  assert.deepStrictEqual(hst.t, [[at("2026-12-20", 12) - 1800000, 81]]);
  assert.strictEqual(hst.h.length, 1); assert.strictEqual(hst.h[0][1], 65, "the hour's average; unavailable left out");
  assert.deepStrictEqual(c2.calls, ["recorder/statistics_during_period", "history/history_during_period"]);

  // ---- create(): the animal page's row ----
  let t = NOW, signed = true, reads = 0, down = false, redraws = 0;
  const toasts = [];
  const live = L.create({ now: () => t, signedIn: () => signed, toast: (x) => toasts.push(x), onChange: () => { redraws++; },
    read: async (fn) => { reads++; if (down) throw new Error("Couldn't reach Home Assistant at https://example.invalid."); return fn(conn({ states })); } });
  const rgsA = { id: "rough_green_snake", haTemp: s.t, haRh: s.h, tgt: { dayStart: 8, dayEnd: 22, tDay: [80, 90] } };
  assert.strictEqual(live.html({ id: "gus" }), "", "no sensor: nothing");
  assert.strictEqual(live.html({ id: "gus", key: "gus", sensorId: "gus" }), "", "a key / sensorId without sensors: nothing");
  assert.strictEqual(reads, 0, "and nothing asked for");
  signed = false; assert.strictEqual(live.html(rgsA), "", "signed out: nothing"); signed = true;
  assert.ok(/Reading Home Assistant…/.test(live.html(rgsA)), "the first time: reading");
  await sleep(20);
  assert.strictEqual(reads, 1); assert.ok(redraws >= 1, "the page is drawn again when the reading comes");
  let h = live.html(rgsA);
  assert.ok(/🌡️ <span class="ok">76\.3°F<\/span> · 💧 <span class="ok">66%<\/span> · <b class="ok">In Range<\/b>/.test(h), h);
  assert.ok(/Ramp Target 68–88°F, 50–75% · Updated Just Now/.test(h), "the dashboard's targets (habitat sensor, lights off at 7 pm), not the record's: " + h);
  assert.ok(/trow s-ok/.test(h) && /data-live="refresh"/.test(h) && />Refresh</.test(h));
  assert.strictEqual(reads, 1, "kept for a minute: no second read");
  t += 30 * 60000 + 60000; // 8:14 pm
  live.html(rgsA); await sleep(20); assert.strictEqual(reads, 2, "read again after a minute");
  t = new Date("2026-12-30T22:10:00").getTime(); // 10:10 pm, night: 76.3 is a bit warm
  states["sensor.rough_green_snake_temperature"].lc = (t - 5 * 60000) / 1000; states["sensor.rough_green_snake_humidity"].lu = (t - 5 * 60000) / 1000;
  live.html(rgsA); await sleep(20);
  h = live.html(rgsA);
  assert.ok(/<b class="warn">A Bit Warm<\/b>/.test(h) && /trow s-due/.test(h) && /Night Target 68–75°F, 50–75% · Updated 5 Min Ago/.test(h), h);
  // Home Assistant down: the last known value, said so, Try Again; the button tells how it went
  down = true; t += 2 * 60000;
  live.html(rgsA); await sleep(20);
  h = live.html(rgsA);
  assert.ok(/76\.3°F/.test(h) && /⚠️ Couldn&#39;t Reach Home Assistant|⚠️ Couldn't Reach Home Assistant/.test(h) && /Last Known · Updated 7 Min Ago/.test(h) && />Try Again</.test(h), h);
  assert.ok(!/example\.invalid|https?:/.test(h), "the address is never shown");
  await live.refresh(rgsA); assert.strictEqual(toasts.pop(), "⚠️ Couldn't Reach Home Assistant");
  down = false; await live.refresh(rgsA); assert.strictEqual(toasts.pop(), "✅ Readings Updated");
  // a sensor that stopped reporting 3 hours ago: no status word
  t += 4 * 3600000; live.html(rgsA); await sleep(20);
  h = live.html(rgsA);
  assert.ok(/Sensor Not Reporting/.test(h) && !/In Range|Warm|Cool/.test(h) && /Updated 4 Hours Ago/.test(h), h);
  // down with nothing known: one line and Try Again
  const live2 = L.create({ now: () => t, signedIn: () => true, read: async () => { throw new Error("x"); } });
  live2.html(rgsA); await sleep(10);
  h = live2.html(rgsA); assert.ok(/Couldn't Reach Home Assistant/.test(h) && /No reading yet/.test(h) && />Try Again</.test(h), h);
  // sensors Home Assistant doesn't have: nothing
  const live3 = L.create({ now: () => t, signedIn: () => true, read: async (fn) => fn(conn({ states: {} })) });
  live3.html(rgsA); await sleep(10); assert.strictEqual(live3.html(rgsA), "", "unknown sensors: nothing");

  // ---- create(): the charts' points, kept in memory only ----
  const live4 = L.create({ now: () => NOW, signedIn: () => true, read: async (fn) => fn(conn({ stats: { [s.t]: pts.map(([ms, v]) => [ms - 1800000, v]).map(([start, mean]) => ({ start, mean })), [s.h]: [{ start: at("2026-12-21", 12) - 1800000, mean: 60 }] } })) });
  const first = live4.history(rgsA, "2026-10-01", "2026-12-30");
  assert.ok(/Reading Home Assistant's History/.test(first.note) && !first.t.day.length);
  await sleep(20);
  const got = live4.history(rgsA, "2026-10-01", "2026-12-30");
  // (no habitat sensor read yet: the record's 8 am to 10 pm, so 7:30 am is night and 11:30 pm ramp)
  assert.deepStrictEqual(P(got.t), { day: [{ date: "2026-12-20", v: 82 }, { date: "2026-12-21", v: 86 }], night: [{ date: "2026-12-20", v: 69.5 }] }, JSON.stringify(got.t));
  assert.deepStrictEqual(P(got.rh), { day: [{ date: "2026-12-21", v: 60 }], night: [] });
  assert.ok(/Includes Home Assistant/.test(got.note));
  assert.deepStrictEqual(Object.keys(live4.cache.hist), ["rough_green_snake"], "kept in memory");
  console.log("test6024 ok: live readings judged as the dashboard does, read-only, kept in memory");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
