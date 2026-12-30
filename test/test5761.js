// corkpro 2, Leaflitter: the weekly Automatic Backup (free; apps/shared/autobackup.js, Siphon's rules), as Corkbark's
// (test5760): a copy of the lists once a week with the copy before it, More → Automatic Backup restores either through
// Restore This Backup? or shares the latest.
const { boot, tick, check, done } = require("./iso-boot");
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
const key = (files, n) => Object.keys(files).find((k) => k.endsWith("/" + n) || k === n);
(async () => {
  const a = await boot(); await tick(200);
  check(!key(a.files, "auto-backup.json"), "an empty phone makes no copy");
  await run(a, "isopod_add", { species: "Dairy Cow", count: "30" }); await tick(200);
  check(await a.w.IsoApp.autoBackup() === true, "the first copy is made");
  const k = key(a.files, "auto-backup.json"), d1 = JSON.parse(a.files[k]);
  check(d1.format === "isopod-backup" && d1.lists.bins.length === 1 && !d1.photos, "isopod-backup format, 1 colony, no photos");
  check(await a.w.IsoApp.autoBackup() === false, "not again the same week");
  await run(a, "isopod_add", { species: "Zebra", count: "10" }); await tick(200);
  // a week on: the app makes a new copy when it opens; the first one is kept as the older copy
  const b = await boot({ files: JSON.parse(JSON.stringify(a.files)), now: "2027-01-01T10:00:00" }); await tick(400);
  const kb = key(b.files, "auto-backup.json"), kp = key(b.files, "auto-backup.prev.json");
  check(kb && JSON.parse(b.files[kb]).lists.bins.length === 2, "a new copy a week later, at start");
  check(kp && JSON.parse(b.files[kp]).lists.bins.length === 1, "the older copy kept");
  await b.tab("more"); await tick(60);
  const row = b.$('[data-app="autobackup"]');
  check(row && /Automatic Backup/.test(row.textContent) && /Fri, Jan 1 · 10:00 AM · No Photos · Older: Thu, Dec 24/.test(row.textContent), `More row: ${row && row.textContent}`);
  await b.click(row);
  const w = b.w, sheetText = () => w.document.getElementById("sheet") ? w.document.getElementById("sheet").textContent : w.document.body.textContent;
  check(!!w.document.getElementById("abrestore") && !!w.document.getElementById("abolder") && !!w.document.getElementById("abshare"), "Restore, Restore Older and Share");
  w.document.getElementById("abshare").click(); await tick(100);
  check(b.shared.some((x) => x.name === "leaflitter-auto-backup-2027-01-01.json"), "Share hands over the latest copy");
  w.document.getElementById("abolder").click(); await tick(150);
  check(/Restore This Backup\?/.test(sheetText()) && /automatic backup from Thu, Dec 24/.test(sheetText()), "the restore sheet says which copy");
  w.document.getElementById("rgo").click(); await tick(400);
  check(b.bins().length === 1, "restored the older copy (1 colony)");
  done("test5761");
})().catch((e) => { console.error(e); process.exit(1); });
