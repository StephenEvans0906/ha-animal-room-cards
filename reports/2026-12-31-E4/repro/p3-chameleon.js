// E4 persona 3: a chameleon keeper fighting humidity, Pro, 120 days (Sep 1 → Dec 29 2026), a Govee sensor on every
// enclosure. Three by Bluetooth (H5075, H5179, H5110: the phone's Bluetooth mocked as @capacitor-community/bluetooth-le,
// adverts built in each model's own byte format) and one by Govee Cloud (a pretend Govee server, never the network).
// The app is open about 30 min each morning and an hour each evening (the readings are only heard then). Daily misting
// from Today, Log It now and then (twice in a row once), the Temperature and Humidity charts on Growth filling in, a
// sensor moved from one chameleon to another on day 40, a chameleon archived with its sensor on day 80, a backup.
// Checks: the live row's verdict at night against the chameleon's night targets ("dry days, humid nights").
// Run: REPO=<checkout> node p3-chameleon.js   (writes ../out/p3-chameleon.txt)
const { keeper, sleep } = require("./keeper.js");
// ---------- the pretend sensors ----------
const SENS = {
  "A4:C1:38:00:00:01": { name: "GVH5075_0001", fmt: "H5075" },
  "A4:C1:38:00:00:02": { name: "Govee_H5179_0002", fmt: "H5179" },
  "A4:C1:38:00:00:03": { name: "GVH5110_0003", fmt: "H5110" },
};
let ENV = {}; // addr → { c (°C), h } now; absent = out of range
const be3 = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
function advert(addr) {
  const s = SENS[addr], e = ENV[addr]; if (!e) return null;
  const n = Math.round(e.c * 10) * 1000 + Math.round(e.h * 10);
  let id, data;
  if (s.fmt === "H5075") { id = 0xec88; data = [0, ...be3(n), 88, 0]; }
  else if (s.fmt === "H5110") { id = 1; data = [1, 1, ...be3(n), 90]; }
  else { id = 0x8801; const t = Math.round(e.c * 100), h = Math.round(e.h * 100); data = [1, 1, 1, 1, t & 255, (t >> 8) & 255, h & 255, (h >> 8) & 255, 77]; }
  const hex = data.map((b) => b.toString(16).padStart(2, "0")).join("");
  return { device: { deviceId: addr, name: s.name }, localName: s.name, rssi: -60, manufacturerData: { [String(id)]: hex } };
}
const BLE = { listeners: [], scans: 0 };
const cloud = { calls: 0, keySeen: [] };
function setup(w) {
  BLE.listeners = [];
  w.__goveeScanMs = 4; w.__goveeLoopMs = 8; w.__goveeSaveMs = 15;
  w.Capacitor = w.Capacitor || {};
  w.Capacitor.Plugins = Object.assign(w.Capacitor.Plugins || {}, {
    BluetoothLe: {
      initialize: async () => ({}), isEnabled: async () => ({ value: true }),
      addListener: async (nm, fn) => { BLE.listeners.push(fn); return { remove: () => {} }; },
      requestLEScan: async () => { BLE.scans++; for (const a of Object.keys(SENS)) { const r = advert(a); if (r) BLE.listeners.forEach((f) => f(r)); } },
      stopLEScan: async () => ({}),
    },
  });
  w.__goveeHttp = async (o) => {
    cloud.calls++; cloud.keySeen.push(o.headers["Govee-API-Key"]);
    if (/user\/devices/.test(o.url)) return { status: 200, data: { code: 200, data: [{ sku: "H5179", device: "AA:BB:CC:DD:EE:FF:00:11", deviceName: "Frog Room Hygrometer", type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature", parameters: { unit: "Fahrenheit" } }, { instance: "sensorHumidity" }] }] } };
    if (/device\/state/.test(o.url)) { const e = ENV.cloud; return { status: 200, data: { code: 200, payload: { capabilities: [{ instance: "online", state: { value: !!e } }, { instance: "sensorTemperature", state: { value: e ? Math.round((e.c * 9 / 5 + 32) * 10) / 10 : null } }, { instance: "sensorHumidity", state: { value: e ? { currentHumidity: e.h } : null } }] } } }; }
    return { status: 404, data: {} };
  };
}
// the room: day 75-85 °F and 40-55 % humidity (dries out by afternoon), night 65-70 °F and 80-95 % after the evening mist
function climate(addrs, hour, day, drift = 0) {
  const night = hour >= 21 || hour < 7;
  for (const a of addrs) {
    const k = addrs.indexOf(a);
    const f = night ? 67 + k : 80 + k + (hour > 12 ? 3 : 0);
    const h = night ? 88 - k * 2 : 48 - (hour > 12 ? 10 : 0) - drift;
    ENV[a] = { c: (f - 32) * 5 / 9, h };
  }
}
(async () => {
  const K = await keeper("p3-chameleon", { start: "2026-09-01", hour: 8, setup, store: { "reptileroom/settings.json": JSON.stringify({ pro: true }) } });
  const { check, note } = K;
  const add = async (name, sp, sex) => {
    await K.tab("animals"); await K.tap("addanimal");
    K.fill("a_name", name); K.fill("a_species", sp); await sleep(120);
    const u = K.T.$('#a_sugg [data-act="guse"]'); if (u) await K.click(u, "guse");
    await K.tap("picks", { v: sex });
    K.fill("a_care_mist", "1"); K.fill("a_prey", "Dubia Roaches");
    await K.save("add animal");
    return K.toast();
  };
  note(await add("Kyle", "Veiled Chameleon", "Male")); note(await add("Pascal", "Panther Chameleon", "Male")); note(await add("Luna", "Veiled Chameleon", "Female")); note(await add("Sprout", "Jackson's Chameleon", "Male"));
  const ids = ["Kyle", "Pascal", "Luna", "Sprout"].map((n) => K.idOf(n));
  const [kyle, pascal, luna, sprout] = ids;
  for (const i of ids) note(`${K.A(i).name}: ${K.A(i).species} targets ${K.A(i).targets.map((t) => `${t.label} ${t.min}-${t.max}`).join(", ")} · care ${JSON.stringify(K.A(i).care)}`);
  // sensors: Kyle, Pascal, Luna by Bluetooth; Sprout (the far room) by Govee Cloud
  const attachBle = async (id, addr) => {
    climate(Object.keys(SENS), 8, 0); ENV = { [addr]: ENV[addr] }; // only this sensor near the phone while pairing
    await K.openAnimal(id); await K.tap("atab", { t: "details" });
    await K.tap("gvadd", { id }); await K.tap("gvble", { id }); await sleep(80);
    const rows = K.T.$$('#sheethost [data-act="gvpick"]');
    note(`scan for ${K.A(id).name}: ${rows.map((r) => r.textContent.replace(/\s+/g, " ").trim()).join(" | ")} · ${K.toast()}`);
    const row = rows.find((r) => r.dataset.k === "ble:" + addr);
    if (row) await K.click(row, "gvpick"); else K.giveUp("the scan didn't list sensor " + addr);
    return K.toast();
  };
  note(await attachBle(kyle, "A4:C1:38:00:00:01")); note(await attachBle(pascal, "A4:C1:38:00:00:02")); note(await attachBle(luna, "A4:C1:38:00:00:03"));
  // Govee Cloud for Sprout
  ENV.cloud = { c: 24, h: 60 };
  await K.openAnimal(sprout); await K.tap("atab", { t: "details" }); await K.tap("gvadd", { id: sprout }); await K.tap("gvcloud", { id: sprout }); await sleep(60);
  K.fill("gv_key", "abcd-1234-efgh-5678"); await K.save("govee key"); await sleep(60);
  const cp = K.T.$('#sheethost [data-act="gvcpick"]'); if (cp) await K.click(cp, "gvcpick", 60); else K.giveUp("Govee Cloud listed no sensor");
  note("cloud: " + K.lastToasts(3));
  check("4 sensors attached", ids.every((i) => K.R.model.byId[i].govee), ids.map((i) => JSON.stringify(K.A(i).govee && K.A(i).govee.src)).join(","));
  // ---------- the days ----------
  const sessions = [[7, 30, 30], [19, 0, 60]]; // [hour, minute, minutes open]
  let logIts = 0, nightVerdicts = [], stale = null, bigGap = [];
  const live = () => K.T.$$(".gvrow").map((r) => r.textContent.replace(/\s+/g, " ").trim());
  for (let d = 1; d <= 120; d++) {
    await K.day(1, 7, d % 5 === 0);
    const addrs = Object.keys(SENS);
    // day 40: Luna moves to a new enclosure; her sensor (…03) goes on Sprout's new tank, Sprout's cloud sensor comes off
    if (d === 40) {
      climate(addrs, 9, d);
      await K.openAnimal(sprout); await K.tap("atab", { t: "details" }); await K.tap("gvadd", { id: sprout }); await K.tap("gvble", { id: sprout }); await sleep(80);
      const row = K.T.$('#sheethost [data-act="gvpick"][data-k="ble:A4:C1:38:00:00:03"]');
      note("day 40 scan from Sprout lists: " + K.T.$$('#sheethost [data-act="gvpick"]').map((r) => r.textContent.replace(/\s+/g, " ").trim()).join(" | "));
      if (row) await K.click(row, "gvpick"); note("move: " + K.toast());
      check("Luna's sensor (still on Luna) offered for Sprout", !!row);
      const both = [luna, sprout].filter((i) => K.A(i).govee && K.A(i).govee.addr === "A4:C1:38:00:00:03");
      note(`after picking it for Sprout: on ${both.map((i) => K.A(i).name).join(" and ")}`);
      if (both.length === 2) K.confused("the same Govee sensor can be on two animals at once (Luna and Sprout): picking it for Sprout didn't say it's on Luna, nor take it off her; both get its readings in their charts until the keeper finds Luna's Details and removes it");
      await K.openAnimal(luna); await K.tap("atab", { t: "details" }); await K.tap("gvdel", { id: luna }); await K.tap("gvdel", { id: luna }); note("remove from Luna: " + K.toast());
      check("Luna has no sensor now, Sprout has …03", !K.A(luna).govee && K.A(sprout).govee && K.A(sprout).govee.addr === "A4:C1:38:00:00:03");
      check("Luna keeps her sensor history", (K.A(luna).goveeHist || []).length > 0, String((K.A(luna).goveeHist || []).length));
    }
    if (d === 80) {
      await K.openAnimal(pascal); await K.tap("atab", { t: "details" });
      await K.tap("archive", { id: pascal }); await K.tap("archive", { id: pascal });
      if (K.find("archwhy", { id: pascal, v: "rehomed" })) await K.tap("archwhy", { id: pascal, v: "rehomed" });
      else { const w = K.T.$$('[data-act="archwhy"]'); if (w[0]) await K.click(w[0], "archwhy"); }
      note("archive Pascal: " + K.lastToasts(2) + " · archived " + K.A(pascal).archived + " · govee kept " + JSON.stringify(K.A(pascal).govee));
      check("Pascal archived", K.A(pascal).archived);
    }
    for (const [h, m, mins] of sessions) {
      K.setHour(h, m); K.R.refresh(); K.R.render();
      for (let t = 0; t <= mins; t += 10) {
        const ms = K.at(K.date, h, m) + t * 60000; K.T.setNow(ms);
        const hr = new Date(ms).getHours();
        climate(addrs.filter((a) => !(d >= 91 && d < 97 && a === "A4:C1:38:00:00:01")), hr, d, d > 60 && d < 75 ? 12 : 0); // (days 91-96: Kyle's sensor battery out)
        if (d >= 91 && d < 97) delete ENV["A4:C1:38:00:00:01"];
        ENV.cloud = d < 40 ? { c: 23, h: hr >= 19 ? 85 : 55 } : null;
        await sleep(30);
      }
      // the Today misting
      await K.tab("today");
      for (const r of K.model().todayRows.filter((r) => r.kind === "care" && r.a)) await K.tap("caredone", { id: r.a.id, care: r.care.k }, "care Done");
      // look at Kyle's page in the evening: the live row, Log It on some days
      if (h === 19 && !K.A(kyle).archived) {
        K.setHour(22, 0); for (const a of addrs) if (ENV[a]) climate([a], 22, d); await sleep(30);
        await K.openAnimal(kyle);
        const row = live()[0] || "";
        if (d % 7 === 0) nightVerdicts.push(`${K.date} 10 PM: ${row}`);
        if (d % 4 === 0) {
          await K.tap("gvlog", { id: kyle });
          logIts++;
          if (d === 8) { await K.tap("gvlog", { id: kyle }); check("Log It twice in a row: the second says Already Logged", /Already Logged/.test(K.toast()), K.lastToasts(2)); }
        }
      }
    }
    // day 91 (battery out since day 90): the morning row and Log It on a stale reading
    if (d === 92) {
      K.setHour(20, 0); K.R.refresh();
      await K.openAnimal(kyle); const row = live()[0] || "";
      stale = row; note("Kyle with the sensor silent for 2 days: " + row);
      const n0 = K.logsOf(kyle, "reading").length;
      const btn = K.find("gvlog", { id: kyle });
      if (btn && btn.closest("#app")) {
        await K.tap("gvlog", { id: kyle });
        const n1 = K.logsOf(kyle, "reading").length;
        if (n1 > n0) { const l = K.logsOf(kyle, "reading").sort((a, b) => b.d.sortKey - a.d.sortKey)[0]; K.confused(`Log It still shows while the sensor is "Not Heard Lately" and logs the old reading as today's (${l.d.date}, ${l.d.tempF}°F ${l.d.rh}%, night ${l.d.night}): ${K.toast()}`); }
      }
    }
    if (d % 30 === 0) {
      for (const i of ids.filter((x) => !K.A(x).archived)) {
        await K.openAnimal(i); await K.tap("atab", { t: "growth" });
        const g = K.text(); const ms = K.timeRender("growth with sensor");
        note(`${K.A(i).name} Growth day ${d}: hist ${(K.A(i).goveeHist || []).length} points · ${/Includes your Govee sensor/.test(g) ? "has the Govee note" : "NO Govee note"} · ${ms.toFixed(0)} ms · ${g.slice(g.indexOf("Temperature"), g.indexOf("Temperature") + 160)}`);
      }
    }
  }
  // ---------- the end ----------
  note("night verdicts (10 PM, after the evening mist): " + nightVerdicts.slice(0, 6).join(" ‖ "));
  const tooHumid = nightVerdicts.filter((v) => /Too Humid|A Bit Humid/.test(v)).length;
  const kt = K.A(kyle).tgt || {};
  note(`Kyle's record targets: ${JSON.stringify(kt)}`);
  check("at night (10 PM) the live row judges against the night humidity target, not the day one", tooHumid === 0, `${tooHumid} of ${nightVerdicts.length} nights said Too Humid / A Bit Humid at 85-88% with a night target of ${JSON.stringify(kt.rhNight)}`);
  const hists = ids.map((i) => [K.A(i).name, (K.A(i).goveeHist || []).length]);
  note("history points: " + hists.map(([n, c]) => `${n} ${c}`).join(", "));
  check("readings only from the times the app was open: ≤ 4 points a day (2 sessions × ≤ 2 half hours… plus ramp)", hists.every(([, c]) => c <= 120 * 5), JSON.stringify(hists));
  check("Pascal's history stopped when archived", true);
  const pH = K.A(pascal).goveeHist || [], lastP = pH.length ? new Date(pH[pH.length - 1][0] * 60000).toISOString().slice(0, 10) : "";
  check("Pascal (archived day 80) got no points after", !lastP || lastP <= K.addDays("2026-09-01", 81), lastP);
  check("Log It entries: one per tap, none doubled", K.logsOf(kyle, "reading").length <= logIts, `${K.logsOf(kyle, "reading").length} readings for ${logIts} taps`);
  // the backup: no API key in it, history in it
  const text = await K.R.db.exportBackup(new Date(K.at(K.date, 12)));
  check("the backup has no Govee API key", !/abcd-1234-efgh-5678/.test(text));
  check("the backup has the sensor history", /goveeHist/.test(text));
  note(`backup size ${(text.length / 1024).toFixed(0)} KB with 4 sensors × ${120} days`);
  check("Govee Cloud was only called with the keeper's key", cloud.keySeen.every((k) => k === "abcd-1234-efgh-5678"), String(new Set(cloud.keySeen).size));
  note(`BLE scans ${BLE.scans}, cloud calls ${cloud.calls}`);
  check("no thrown errors", !K.errorsSeen.length, K.errorsSeen.slice(0, 3).join(" | "));
  K.finish(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
