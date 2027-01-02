// Corkbark live readings in the app (test6025): a test build linked to a pretend Home Assistant (test/roomlink-ha.js)
// shows an animal's sensors on its page (temperature, humidity, the dashboard's status word, how long ago) and fills
// the Growth tab's Temperature and Humidity charts with Home Assistant's statistics, merged with the logged readings,
// never saved as log entries and never synced back. Read only: Home Assistant gets no service calls from it. Down:
// "Couldn't Reach Home Assistant" with the last known value, and Refresh says how it went. An animal without sensors
// shows nothing; a store build's rapp.js has none of it (scripts/roomapp-store.js cut).
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const R = require("./reptile-rig.js");
const HA = require("./roomlink-ha.js");
const S = require("../scripts/roomapp-store.js");
const LINK = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/link.js"), "utf8"); // made by configure.js (the rig runs it)
const E = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
const until = async (fn, what, ms = 4000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(20); } };
const NOW = new Date("2026-12-24T12:00:00").getTime();
const T = "sensor.rough_green_snake_temperature", H = "sensor.rough_green_snake_humidity";

(async () => {
  const seed = R.SEED();
  seed[E.animals].push({ uid: "a9", summary: "Verde", description: { id: "rough_green_snake", species: "Rough Green Snake", feedMode: "log", haTemp: T, haRh: H, tgt: { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [50, 75], rhNight: [50, 75] } } });
  // one logged reading on Dec 20 (day): it keeps its date on the chart
  seed[E.log].push({ uid: "l9", summary: "2026-12-20 · Verde · Temp / RH", description: { id: "e9", animalId: "rough_green_snake", type: "reading", date: "2026-12-20", sortKey: Date.parse("2026-12-20T12:00:00-07:00"), tempF: 90, rh: 55 } });
  const dash = R.make({ ...seed, [E.supplies]: [], [E.deleted]: [] });
  await dash.ready();
  const lists = { get: (e) => dash.data[e], put: (e, a) => { dash.data[e] = a; } };
  const ha = HA.make(lists, { redirect: "app.onemoretank.reptiles://auth-callback" });
  const plug = HA.plugins(ha);
  // the sensors: Verde 91.5 °F (too hot at noon) and 60%, updated 4 minutes ago; hourly statistics for Dec 19-23
  const at = (d, h) => new Date(`${d}T${String(h).padStart(2, "0")}:00:00`).getTime();
  const state = { [T]: { s: "91.5", a: { unit_of_measurement: "°F" }, lc: (NOW - 4 * 60000) / 1000 }, [H]: { s: "60", a: { unit_of_measurement: "%" }, lc: (NOW - 4 * 60000) / 1000 } };
  const stats = { [T]: [], [H]: [] };
  for (const d of ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"]) for (let h = 0; h < 24; h++) { const day = h >= 9 && h < 19; stats[T].push({ start: at(d, h), mean: day ? 84 : 71 }); stats[H].push({ start: at(d, h), mean: day ? 60 : 70 }); }
  const asked = [];
  ha.more = (m, { result }) => {
    asked.push(m.type);
    if (m.type === "subscribe_entities") return [result(m.id, null), { id: m.id, type: "event", event: { a: Object.fromEntries(m.entity_ids.filter((e) => state[e]).map((e) => [e, state[e]])) } }];
    if (m.type === "unsubscribe_events") return result(m.id, null);
    if (m.type === "recorder/statistics_during_period") return result(m.id, Object.fromEntries(m.statistic_ids.map((e) => [e, stats[e] || []])));
    if (m.type === "history/history_during_period") return result(m.id, {});
    return undefined;
  };
  const t = await boot({}, NOW, (w) => {
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { App: plug.App, Browser: plug.Browser, CapacitorHttp: plug.CapacitorHttp, SecureStoragePlugin: plug.SecureStoragePlugin } };
    w.WebSocket = ha.WS;
    w.eval(LINK);
  });
  const { w, $, click, toast } = t;
  const db = () => w.__reptile.db, link = () => w.__reptile.link;
  assert.ok(link() && link().live, "a test build has the live readings");

  // ---- not linked yet: Verde's page has no reading row ----
  await click('[data-act="tab"][data-t="more"]');
  for (let i = 0; i < 7; i++) await click('[data-act="buildline"]');
  await until(() => link().isOwner() && $("#rl_url"), "the link shows");
  const u = $("#rl_url"); u.value = "ha.example.test"; u.dispatchEvent(new w.Event("input", { bubbles: true }));
  await click('[data-link="signin"]'); await sleep(50);
  const au = new URL(plug.opened[0]);
  await plug.callback(`app.onemoretank.reptiles://auth-callback?code=${ha.code()}&state=${au.searchParams.get("state")}`);
  await until(() => link().state.plan, "the first sync waits for OK");
  await click('[data-link="plango"]');
  await until(() => !link().state.busy && db().lists.animals.length === 4, "first sync done");
  const logN = db().lists.log.length, callsN = ha.calls.length;

  // ---- Verde's page: the reading now, judged at noon against the day range ----
  await click('[data-act="tab"][data-t="animals"]');
  await click('[data-act="animal"][data-id="rough_green_snake"]');
  await until(() => $(".livers") && /91\.5°F/.test($(".livers").textContent), "the live row");
  const row = () => $(".livers").textContent.replace(/\s+/g, " ");
  assert.ok(/🌡️ 91\.5°F · 💧 60% · Too Hot/.test(row()) && /Day Target 78–88°F, 50–75% · Updated 4 Min Ago/.test(row()), row());
  assert.ok($(".livers").classList.contains("s-late") && $(".livers b.late"), "the clearly-off color");
  assert.ok(asked.includes("subscribe_entities"), "read through the signed-in connection");
  // Refresh: says it worked; Home Assistant down: says so and keeps the last value
  await click('[data-live="refresh"]'); await until(() => /Readings Updated/.test(toast()), "refresh toast");
  assert.strictEqual(toast(), "✅ Readings Updated");
  ha.down = true;
  await click('[data-live="refresh"]'); await until(() => /Couldn't Reach/.test(toast()), "the down toast");
  assert.strictEqual(toast(), "⚠️ Couldn't Reach Home Assistant");
  assert.ok(/91\.5°F/.test(row()) && /Couldn't Reach Home Assistant/.test(row()) && /Last Known · Updated 4 Min Ago/.test(row()) && $('.livers [data-live="refresh"]').textContent === "Try Again", row());
  assert.ok(!/ha\.example\.test|https?:/.test($("main").textContent), "the Home Assistant address is never on the page");
  ha.down = false;
  await click('[data-live="refresh"]'); await until(() => /Readings Updated/.test(toast()), "back");

  // ---- Growth: Home Assistant's days fill the charts; the logged Dec 20 reading keeps its date ----
  await click('[data-act="atab"][data-t="growth"]');
  await until(() => /Includes Home Assistant/.test($("main").textContent), "the charts with Home Assistant's history");
  assert.ok(asked.includes("recorder/statistics_during_period"), "statistics for the 90 days");
  const charts = [...w.document.querySelectorAll(".gsvg[role=img]")].map((x) => x.getAttribute("aria-label")).filter((x) => /Temperature|Humidity/.test(x));
  // (one line for each over the stepping band: test7300 / test7301; the hourly statistics of the last 24 hours)
  assert.deepStrictEqual(charts, ["Temperature, Last 24 Hours: 12 readings", "Humidity, Last 24 Hours: 12 readings"], charts.join(" | "));
  assert.ok(/^Newest 71\.0 °F · Yesterday 11:00 PM$/.test($(".ghourc .gval").textContent), $(".ghourc .gval").textContent);
  // 7 days: the 5 days of statistics and the logged Dec 20 reading merged in as a point; 90 days: 6-hour means
  await click('.ghourc [data-act="hwin"][data-v="168"]');
  assert.strictEqual($(".gsvg.ghour").getAttribute("aria-label"), "Temperature, Last 7 Days: 121 readings");
  await click('.ghourc [data-act="hwin"][data-v="2160"]');
  assert.strictEqual($(".gsvg.ghour").getAttribute("aria-label"), "Temperature, Last 90 Days: 20 6-hour averages");
  assert.ok(/Includes Home Assistant/.test($("main").textContent), "the note stays");
  await click('.ghourc [data-act="hwin"][data-v="24"]');
  // never saved, never synced, nothing written to Home Assistant
  assert.strictEqual(db().lists.log.length, logN, "no log entries made");
  assert.ok(!/"mean"|84\.0|sensor\.reptile_habitat/.test(JSON.stringify(t.dump())), "nothing from Home Assistant in the phone's storage");
  await link().sync({ manual: true });
  assert.strictEqual(ha.calls.length, callsN, "a sync after it changes nothing in Home Assistant");
  assert.ok(!asked.some((x) => /call_service|set|write/.test(x)), asked.join(" "));

  // ---- an animal without sensors: no row ----
  await click('[data-act="tab"][data-t="animals"]');
  await click('[data-act="animal"][data-id="gus"]'); await sleep(40);
  assert.ok(!$(".livers"), "Gus has no sensors: nothing");

  // ---- a store build: the cut rapp.js has none of it ----
  const cut = S.strip(fs.readFileSync(path.join(__dirname, "../apps/reptile/www/rapp.js"), "utf8"));
  assert.ok(!/LINK\.live|animalShown/.test(cut), "the hooks are test-only code");
  for (const s of S.literals(cut)) assert.ok(!/home assistant|\bowner\b/i.test(s), s);
  console.log("test6025 ok: live readings on the animal page and the Growth charts, read only, never saved");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
