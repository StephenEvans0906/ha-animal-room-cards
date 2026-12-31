// E10 (Corkbark Govee, new since R12): hostile names and ids from Govee Cloud's device list and from Bluetooth adverts.
// Device names (and sku / device ids) a Govee account or a nearby stranger's sensor can carry: script, quotes, 5,000
// characters, RTL / bidi, emoji. Where they end up: Pick Your Sensor, the animal page's row, the Details card, the backup,
// Hand Over. Also a device list that isn't a list, 2,000 devices, and an advert from a stranger's sensor with a hostile name.
// REPO=<checkout> node c-govee-hostile.js
const path = require("path");
const fs = require("fs");
const L = require("./govee-lib.js");
const H = require("./hostile.js");
const { until, sleep, checker } = L;
const C = checker("c-govee-hostile");
const NOW = new Date("2026-12-24T12:00:00").getTime();
const KEY = "k-e10";
const dev = (device, name, sku = "H5179") => ({ sku, device, deviceName: name, type: "devices.types.thermometer", capabilities: [{ instance: "sensorTemperature" }, { instance: "sensorHumidity" }] });
const out = [];
const log = (s) => { out.push(s); console.log(s); };
const sheetOf = (t) => { const e = t.w.document.getElementById("sheethost"); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; };
const scanAll = (t, where) => { const hits = H.scan(t.w.document, where); hits.forEach((h) => log(`  MARKUP ${h.where}: ${h.what}`)); return hits.length; };

(async () => {
  const NAMES = [H.XSS[0], H.XSS[1], H.XSS[2], H.XSS[7], H.XSS[8], H.LONG(5000), H.BIDI, H.RTL, H.EMOJI, H.ZW, H.AMP, "", "   "];
  const devices = NAMES.map((n, i) => dev(i === 3 ? `D"><img src=xqz1 onerror=1>` : `D${i}`, n, i === 4 ? `H5179"><b id=xqz3>` : "H5179"));
  const state = Object.fromEntries(devices.map((d) => [d.device, { t: 80 + Math.random(), h: 50 }]));
  const S = { key: KEY, devices, state };
  const t = await L.boot({ now: NOW, native: true, S, SS: {} });
  await t.addAnimal("Verde");
  t.db().settings.pro = true; await t.db().save(); t.w.__reptile.refresh();
  const id = t.recOf("Verde").id;
  await t.page(id, "details"); await t.click('[data-act="gvadd"]'); await t.click('.sheet [data-act="gvcloud"]'); await sleep(30);
  if (t.w.__reptile.ui.sheet.kind === "gvkey") { t.fill("gv_key", `${H.XSS[0]}${KEY}`); await t.click('.sheet [data-act="save"]'); await sleep(40); }
  // (the key with markup in front is the wrong key: Govee says 401; then the right one)
  if (t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvkey") { log(`  key with markup: "${t.toast()}" · sheet: ${sheetOf(t).slice(0, 120)}`); scanAll(t, "key sheet after a bad key"); t.fill("gv_key", KEY); await t.click('.sheet [data-act="save"]'); }
  await until(() => t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvlist", "list");
  const rows = t.$$('.sheet [data-act="gvcpick"]');
  log(`Pick Your Sensor: ${rows.length} rows of ${devices.length} devices`);
  C.ok(scanAll(t, "Pick Your Sensor") === 0, "Pick Your Sensor: no device name, sku or id became markup");
  const listText = sheetOf(t);
  C.ok(listText.includes("<img src=xqz1") && listText.includes('"><svg onload=xqz2>'), "Pick Your Sensor shows the hostile names as typed (text)", listText.slice(0, 160));
  C.ok(!H.doubleEsc(listText), "Pick Your Sensor: no &amp; / &lt; shown (escaped once)");
  const longRow = rows.find((b) => /Longxxx/.test(b.textContent));
  log(`  the 5,000-character name's row holds ${longRow ? longRow.textContent.length : 0} characters`);
  // pick each hostile one in turn and look at the animal page
  for (let i = 0; i < NAMES.length; i++) {
    if (i) { await t.page(id, "details"); const ch = t.$('[data-act="gvchange"], [data-act="gvadd"], [data-act="gvedit"]'); if (!ch) { log(`  (no change button for #${i})`); break; } await t.click(ch); const cl = t.$('.sheet [data-act="gvcloud"]'); if (cl) await t.click(cl); await sleep(30); await until(() => t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvlist", "list " + i); }
    const b = t.$(`.sheet [data-act="gvcpick"][data-i="${i}"]`); if (!b) { log(`  #${i}: no row`); continue; }
    await t.click(b); await sleep(80);
    const rec = t.recOf("Verde").govee || {};
    await t.page(id); await sleep(120);
    const row = t.row();
    const n = scanAll(t, `animal page, sensor #${i}`);
    await t.page(id, "details"); const n2 = scanAll(t, `Details, sensor #${i}`);
    log(`  #${i} saved name ${JSON.stringify(String(rec.name).slice(0, 60))}${String(rec.name).length > 60 ? `… (${String(rec.name).length} chars)` : ""} device ${JSON.stringify(rec.device)} · row: ${row.slice(0, 120)}`);
    C.ok(n + n2 === 0, `sensor #${i} (${JSON.stringify(NAMES[i].slice(0, 30))}): no markup on the animal page or Details`);
  }
  // the 5,000-character name: what's kept on the record (synced and backed up)
  {
    await t.page(id, "details"); const ch = t.$('[data-act="gvchange"], [data-act="gvadd"], [data-act="gvedit"]'); await t.click(ch); const cl = t.$('.sheet [data-act="gvcloud"]'); if (cl) await t.click(cl); await sleep(30);
    await until(() => t.w.__reptile.ui.sheet && t.w.__reptile.ui.sheet.kind === "gvlist", "list long");
    await t.click('.sheet [data-act="gvcpick"][data-i="5"]'); await sleep(80);
    const nm = String((t.recOf("Verde").govee || {}).name || "");
    C.ok(nm.length <= 200, "a 5,000-character Govee device name is cut before it's saved on the animal (it syncs and goes in every backup)", `${nm.length} characters kept`);
    await t.page(id); await sleep(100);
    const row = t.$(".gvrow"); log(`  long name: the row's text is ${row ? row.textContent.length : 0} characters`);
  }
  // the backup: a JSON string survives, and restoring it shows no markup
  const bk = await t.db().exportBackup(new Date(NOW));
  C.ok(typeof bk === "string" && JSON.parse(bk), "the backup with hostile Govee names is valid JSON", `${bk.length} bytes`);
  // a device list that isn't a list, an empty object, 2,000 devices
  for (const [label, devs] of [["data: an object, not a list", { a: 1 }], ["data: a string", "<img src=xqz1>"], ["data: null", null], ["2,000 devices", Array.from({ length: 2000 }, (_, i) => dev(`X${i}`, `Sensor ${i} ${H.XSS[0]}`))], ["devices with no name / no id", [{ sku: "H5179" }, { device: "Z" }, {}, null, 5, "x"]]]) {
    const S2 = { key: KEY, devices: devs, state: {} };
    const t2 = await L.boot({ now: NOW, native: true, S: S2, SS: {} });
    await t2.addAnimal("Verde"); t2.db().settings.pro = true; await t2.db().save(); t2.w.__reptile.refresh();
    const id2 = t2.recOf("Verde").id;
    await t2.page(id2, "details"); await t2.click('[data-act="gvadd"]'); await t2.click('.sheet [data-act="gvcloud"]'); await sleep(30);
    if (t2.w.__reptile.ui.sheet.kind === "gvkey") { t2.fill("gv_key", KEY); const t0 = Date.now(); await t2.click('.sheet [data-act="save"]'); await sleep(200); log(`  ${label}: ${Date.now() - t0} ms; sheet "${sheetOf(t2).slice(0, 140)}" · toast "${t2.toast()}" · errors ${t2.errors ? t2.errors.length : "?"}`); }
    const n = H.scan(t2.w.document, label).length;
    C.ok(n === 0 && !(t2.errors || []).length, `Govee list ${label}: refused or listed cleanly, no markup, no error`, (t2.errors || []).slice(0, 2));
  }
  // Bluetooth: a stranger's sensor nearby advertising a hostile name (anyone can name a BLE device)
  {
    const B = { adverts: [L.advert("AA:BB:CC:00:00:01", `GVH5075_${H.XSS[0]}`, 0xec88, L.h5075(26, 50)), L.advert("AA:BB:CC:00:00:02", `GVH5075_${H.LONG(5000)}`, 0xec88, L.h5075(26, 50)), L.advert(`AA"><b id=xqz3>`, `GVH5075_${H.BIDI}`, 0xec88, L.h5075(26, 50))] };
    const t3 = await L.boot({ now: NOW, native: true, B, S: { key: KEY, devices: [] }, SS: {} });
    await t3.addAnimal("Verde"); t3.db().settings.pro = true; await t3.db().save(); t3.w.__reptile.refresh();
    const id3 = t3.recOf("Verde").id;
    await t3.page(id3, "details"); await t3.click('[data-act="gvadd"]'); await sleep(60);
    const ble = t3.$('.sheet [data-act="gvble"], .sheet [data-act="gvscan"]'); if (ble) { await t3.click(ble); }
    await sleep(400);
    log(`  Bluetooth list: ${sheetOf(t3).slice(0, 220)}`);
    C.ok(H.scan(t3.w.document, "Bluetooth list").length === 0, "Bluetooth Pick Your Sensor: a nearby sensor's hostile name or address makes no markup");
    const picks = t3.$$('.sheet [data-act="gvpick"], .sheet [data-act="gvbpick"]');
    if (picks.length) { await t3.click(picks[0]); await sleep(80); await t3.page(id3); await sleep(80); C.ok(H.scan(t3.w.document, "BLE row").length === 0, "the picked Bluetooth sensor's row: no markup", t3.row()); }
    else log("  (no Bluetooth pick buttons found)");
  }
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/c-govee-hostile.txt"), out.join("\n") + "\n\n" + C.res.map((r) => `${r.ok ? "✓" : "✗"} ${r.label}${r.detail !== undefined ? " :: " + JSON.stringify(r.detail) : ""}`).join("\n") + "\n");
  C.done(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
