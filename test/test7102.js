// Corkbark test builds linked to Home Assistant (test7102): the owner's sensors are the readings display's first source
// (apps/reptile/link/rlive.js source, registered by rapp.js's loadLink): the Animals list line, Today's Off Target Now
// and the Low / High / % under the charts all work from Home Assistant, with its continuous history filling the charts.
// An animal with a Govee sensor too shows Home Assistant's reading and says so; Home Assistant down: the Govee reading,
// saying Govee. Read only: nothing but read commands, nothing saved.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const R = require("./reptile-rig.js");
const HA = require("./roomlink-ha.js");
const LINK = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/link.js"), "utf8");
const E = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
const until = async (fn, what, ms = 4000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await sleep(20); } };
const NOW = new Date("2026-12-24T12:00:00").getTime();
const T = "sensor.rough_green_snake_temperature", H = "sensor.rough_green_snake_humidity";
const ADDR = "A4:C1:38:2E:C8:01";
const H5110_A = { device: { deviceId: ADDR, name: "GVH5110_2EC8" }, localName: "GVH5110_2EC8", rssi: -58, manufacturerData: { 1: "01 01 03 8e fe 64" } }; // 73.9 °F, 21 %

(async () => {
  const seed = R.SEED();
  seed[E.animals].push({ uid: "a9", summary: "Verde", description: { id: "rough_green_snake", species: "Rough Green Snake", feedMode: "log", haTemp: T, haRh: H, tgt: { dayStart: 7, dayEnd: 19, tDay: [78, 88], tNight: [68, 75], rhDay: [20, 75], rhNight: [20, 75] } } });
  const dash = R.make({ ...seed, [E.supplies]: [], [E.deleted]: [] });
  await dash.ready();
  const lists = { get: (e) => dash.data[e], put: (e, a) => { dash.data[e] = a; } };
  const ha = HA.make(lists, { redirect: "app.onemoretank.reptiles://auth-callback" });
  const plug = HA.plugins(ha);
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
  const B = { adverts: [H5110_A], cb: null };
  const BLE = {
    initialize: async () => {}, isEnabled: async () => ({ value: true }),
    addListener: async (ev, cb) => { B.cb = cb; return { remove: async () => {} }; },
    requestLEScan: async () => { setTimeout(() => B.adverts.forEach((a) => B.cb(JSON.parse(JSON.stringify(a)))), 5); },
    stopLEScan: async () => {},
  };
  const t = await boot({}, NOW, (w) => {
    w.__goveeScanMs = 40; w.__goveeLoopMs = 120; w.__goveeTickMs = 100;
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { App: plug.App, Browser: plug.Browser, CapacitorHttp: plug.CapacitorHttp, SecureStoragePlugin: plug.SecureStoragePlugin, BluetoothLe: BLE } };
    w.WebSocket = ha.WS;
    w.eval(LINK);
  });
  const { w, $, click } = t;
  const db = () => w.__reptile.db, link = () => w.__reptile.link, CL = () => w.__reptile.climate;
  assert.strictEqual(CL().sources.map((s) => s.id).join(), "ha,govee", "Home Assistant first, then Govee");

  // ---- sign in and the first sync ----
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
  const logN = db().lists.log.length;
  const id = "rough_green_snake";
  const line = () => { const el = $(`[data-clim="${id}"]`); return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; };
  const today = () => ($("#tclim") ? $("#tclim").textContent.replace(/\s+/g, " ").trim() : "");

  // ---- the list: Home Assistant's reading, judged at noon by the day range (Pro not needed: the link is the owner's) ----
  await click('[data-act="more:back"]').catch(() => {});
  await click('[data-act="tab"][data-t="animals"]');
  await until(() => /91\.5°F/.test(line()), "the list's reading from Home Assistant");
  assert.strictEqual(line(), "🌡️ 91.5°F · 💧 60% · Too Hot · Home Assistant");
  assert.ok($(`[data-clim="${id}"] b.late`), "clearly off: the late color");
  assert.ok(!$('[data-clim="gus"]'), "an animal with no sensors: no line");
  // ---- Today ----
  await click('[data-act="tab"][data-t="today"]');
  assert.ok(/Off Target Now/.test(today()) && /Verde/.test(today()) && /Too Hot · 92°F/.test(today()) && /Home Assistant/.test(today()), today());
  await click('#tclim [data-act="animal"]');
  assert.strictEqual(w.__reptile.ui.animal, id, "the tap opens Verde");
  // ---- the charts: Home Assistant's hourly history, with its Low / High / % ----
  await click('[data-act="atab"][data-t="growth"]');
  await until(() => $(".gstat"), "the chart stats from Home Assistant's history");
  const st = [...w.document.querySelectorAll(".card:not(.ghourc) .gstat")] /* (the 90-day charts; the hour-by-hour ones above them: test7300) */.map((x) => x.textContent);
  assert.deepStrictEqual(st, ["Low 71.0°F · High 84.0°F · 100% Of Readings In The Target Band · Home Assistant", "Low 60% · High 70% · 100% Of Readings In The Target Band · Home Assistant"], st.join(" | "));

  // ---- Verde gets a Govee sensor too (Pro): Home Assistant's reading still wins ----
  db().settings.pro = true;
  db().apply(w.ReptileLogic.update(db().forLogic(), { animal: "Verde", changes: { govee: { src: "ble", addr: ADDR, model: "H5110", name: "H5110 2EC8" } } }, NOW, { tz: -420 }));
  await db().save(); w.__reptile.refresh();
  await click('[data-act="tab"][data-t="animals"]');
  await until(() => !!(w.__reptile.climate.sources[1].current(w.__reptile.model.byId[id]) || {}).t, "Govee heard too", 4000);
  await click('[data-act="tab"][data-t="today"]'); await click('[data-act="tab"][data-t="animals"]');
  assert.strictEqual(line(), "🌡️ 91.5°F · 💧 60% · Too Hot · Home Assistant", "both: Home Assistant's");
  // the charts use Home Assistant's history, not Govee's (no Govee note)
  await click(`[data-act="animal"][data-id="${id}"]`); await click('[data-act="atab"][data-t="growth"]');
  await until(() => $(".gstat"), "stats");
  assert.ok(!$(".gvnote") && /Home Assistant$/.test($(".gstat").textContent), "the charts from Home Assistant");
  // ---- Home Assistant down: the Govee reading, saying so ----
  ha.down = true;
  await link().live.refresh(w.__reptile.model.byId[id]);
  await click('[data-act="tab"][data-t="animals"]');
  await until(() => /Govee/.test(line()), "Govee's reading with Home Assistant down");
  assert.strictEqual(line(), "🌡️ 73.9°F · 💧 21% · Too Cold · Govee Bluetooth");
  ha.down = false;

  // ---- read only, never saved ----
  assert.strictEqual(db().lists.log.length, logN, "no log entries made");
  assert.ok(!asked.some((x) => /call_service|set|write/.test(x)), asked.join(" "));
  assert.ok(!/ha\.example\.test|https?:\/\/|sensor\.rough/.test($("main").textContent), "no address or entity id on the screen");
  console.log("test7102 ok: Home Assistant readings on the list, Today and the charts; preferred over Govee; read only");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
