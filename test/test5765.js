// corkpro 6, Leaflitter: Cloud Backup (Pro; Siphon's, ported, as Corkbark's test5764). With the RoomBackup plugin,
// More has a Cloud Backup row; Free sees the Pro button (opens the Pro sheet, which names Cloud Backup), Pro backs up to
// a folder (leaflitter-auto-… and leaflitter-photos-… copies in the isopod-backup format), and a new phone restores a
// copy, photos from the photo copy included, through Restore This Backup?, which ends the place's hold.
const { boot, tick, check, done } = require("./iso-boot");
const { FB, fakePlugin } = require("./folder-rig.js");
const K = FB.forApp({ prefix: "leaflitter", app: "Leaflitter" });
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
const PIX = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
// a small in-memory photo store (ARC.photos' shape)
// (on top of the page's own, which jsdom can't keep: what the card draws with stays the page's)
const photoStore = (real, list = []) => Object.assign(Object.create(real || {}), { _l: list, available: () => true, all: async () => list.map((x) => ({ ...x })), count: async () => list.length, restore: async (ps) => { for (const p of ps) list.push({ ...p }); return ps.length; }, index: async () => list.map((x) => ({ id: x.key, ...x })) });
(async () => {
  const sheetText = (a) => a.w.document.getElementById("sheetbody").textContent.replace(/\s+/g, " ");
  const btns = (a) => [...a.w.document.querySelectorAll("#sheetbody .cbk button")].map((b) => b.textContent.trim());
  const cb = async (a, k, ms = 200) => { const el = a.w.document.querySelector(`#sheetbody [data-cb="${k}"]`); if (!el) throw new Error(`no ${k}: ${btns(a).join(" | ")}`); el.click(); await tick(ms); };

  // no plugin: no row
  const n0 = await boot(); await tick(200); await n0.tab("more"); await tick(60);
  check(!n0.$('[data-app="cloud"]'), "no Cloud Backup row without the plugin");

  // Free (previewFree on the test build)
  const P = fakePlugin({ kit: K, pick: { uri: "content://com.android.externalstorage.documents/tree/primary%3ABackups", name: "Backups" } });
  const a = await boot({ previewFree: true, setup: (w) => { w.Capacitor.Plugins.RoomBackup = P; } }); await tick(200);
  a.w.ARC.photos = photoStore(a.w.ARC.photos);
  await run(a, "isopod_add", { species: "Dairy Cow", count: "30" }); await tick(200);
  await a.tab("more"); await tick(60);
  const row = a.$('[data-app="cloud"]');
  check(row && /Cloud Backup/.test(row.textContent) && /⭐ Pro/.test(row.textContent), `More row: ${row && row.textContent}`);
  await a.click(row);
  check(/Cloud Backup Comes With Leaflitter Pro/.test(sheetText(a)) && /Restoring from a backup is free/.test(sheetText(a)), sheetText(a));
  check(JSON.stringify(btns(a)) === JSON.stringify(["⭐ Turn On With Leaflitter Pro", "↩️ Restore From A Backup"]), btns(a).join(" | "));
  await cb(a, "pro");
  check(/Pro/.test(a.w.document.getElementById("sheett").textContent) && /Cloud Backup comes with Pro/.test(sheetText(a)) && /Cloud Backup every night/.test(sheetText(a)), "the Pro sheet says why and names Cloud Backup: " + sheetText(a).slice(0, 200));

  // Pro: a folder, backed up at once
  a.w.localStorage.removeItem("isopod/previewFree");
  a.w.IsoApp.cloud().start(); await tick(100);
  a.w.ARC.photos._l.push({ key: `tank:iso-${JSON.parse(a.lists().tanks[0].description).id}`, at: 1, data: PIX });
  a.w.document.querySelector('[data-app="cloud"]') || (await a.tab("more"));
  await a.click(a.$('[data-app="cloud"]'));
  check(/Cloud Backup Is Off/.test(sheetText(a)), sheetText(a));
  await cb(a, "folder", 400);
  const names = [...P.folder.keys()];
  check(names.some((x) => /^leaflitter-auto-\d{4}-\d\d-\d\d-\d{4}\.json$/.test(x)) && names.some((x) => /^leaflitter-photos-/.test(x)), "dated copies: " + names.join(", "));
  const lists = JSON.parse(P.folder.get(names.find((x) => /auto/.test(x))));
  check(lists.format === "isopod-backup" && lists.lists.bins.length === 1 && lists.app === "Leaflitter", "the isopod-backup format, 1 colony");
  check(/✅ Backed Up To .*1 Colony/.test(a.toast()), a.toast());

  // a new phone (Pro): Restore From A Backup → Backup Folder → the copy → Restore This Backup?
  const P2 = fakePlugin({ kit: K, folder: Object.fromEntries(P.folder), pick: P.pick });
  const b = await boot({ setup: (w) => { w.Capacitor.Plugins.RoomBackup = P2; } }); await tick(200);
  b.w.ARC.photos = photoStore(b.w.ARC.photos);
  await b.tab("more"); await tick(60);
  await b.click(b.$('[data-app="cloud"]'));
  await cb(b, "restore");
  check(/Where is your backup\?/.test(sheetText(b)), sheetText(b));
  await cb(b, "rfolder", 400);
  check(P2.calls.includes("pickFolder:true") && P2.st.hold === true, "picked to restore from: held");
  check(/Restore This Backup/.test(sheetText(b)) && /1 Colony/.test(sheetText(b)) && /Another Phone/.test(sheetText(b)), sheetText(b));
  await cb(b, "copy", 400);
  check(/Restore This Backup\?/.test(b.w.document.getElementById("sheett").textContent) && /From the backup folder/.test(sheetText(b)) && /1<\/b> photo|1 photo/.test(sheetText(b)), sheetText(b));
  b.w.document.getElementById("rgo").click(); await tick(500);
  check(b.bins().length === 1 && b.bins()[0].name === "Dairy Cow", "restored the colony");
  check(b.w.ARC.photos._l.length === 1 && b.w.ARC.photos._l[0].data === PIX, "the photo from the photo copy");
  check(P2.st.hold === false, "restored from: the hold ends");
  done("test5765");
})().catch((e) => { console.error(e); process.exit(1); });
