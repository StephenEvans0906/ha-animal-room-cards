// Isopod app (test954): your data. Save A Backup File goes through the share sheet as the card's "isopod-backup" format;
// Restore reads it back exactly (counts shown first, Replace Everything, a copy kept, Undo Restore); a file that isn't a
// backup, a newer one or a damaged list is refused with nothing changed; the card's CSV and backup exports use the share
// sheet; the home-screen widget gets what's due today after each change.
const { boot, check, done, tick } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  await a.w.IsoApp.samples(); await tick(250); await a.w.IsoApp.keepSamples(); await tick(250); // (samples are left out of backups unless kept: test1385)
  const before = JSON.stringify(a.lists());
  await a.tab("more"); await a.click('[data-app="backup"]', 120);
  const f = a.shared.find((x) => x.name && /^leaflitter-backup-2026-12-24\.json$/.test(x.name));
  check(f && a.shared.some((x) => x.share && x.share.files && /leaflitter-backup/.test(x.share.files[0])), "backup file handed to the share sheet");
  const doc = JSON.parse(f.data);
  check(doc.format === "isopod-backup" && doc.lists.bins.length === 3 && doc.lists.log.length === a.lists().log.length, "backup holds every colony and entry");
  check(/Ready To Save/.test(a.toast()), "backup confirmed with a toast");

  // restore into a fresh phone
  const b = await boot();
  await b.w.IsoApp.restore(f.data); await tick(40);
  const sb = () => b.w.document.getElementById("sheetbody").textContent;
  check(/3 colonies/.test(sb()) && /Replace Everything|replaced/.test(sb()), "restore shows what's in the file first");
  b.w.document.getElementById("rgo").click(); await tick(300);
  const strip = (l) => JSON.stringify(Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.map((x) => ({ s: x.summary, st: x.status, d: x.description }))])));
  check(strip(b.lists()) === strip(JSON.parse(before)), "restored data is the same as the backup");
  check(/Restored: 3 Colonies/.test(b.toast()) && b.$$(".iso-app .nmb.k-row, .iso-app .k-pcard, .iso-app .tile").length === 3, "restore confirmed and drawn");
  // Undo Restore puts the empty phone back
  await b.w.IsoApp.restore(JSON.stringify({ ...doc, lists: { ...doc.lists, bins: doc.lists.bins.slice(0, 1) } })); await tick(40);
  b.w.document.getElementById("rgo").click(); await tick(300);
  check(b.lists().tanks.length === 1, "second restore replaced everything");
  b.w.document.getElementById("toastact").click(); await tick(300);
  check(b.lists().tanks.length === 3 && /Undone/.test(b.toast()), "Undo Restore brings back what was there");

  // refused files: nothing changes
  const n0 = JSON.stringify(b.lists());
  for (const [txt, why] of [["not json", "unreadable"], [JSON.stringify({ format: "fish-room-backup", lists: {} }), "a Siphon backup"], [JSON.stringify({ ...doc, v: 9 }), "a newer backup"], [JSON.stringify({ ...doc, lists: { ...doc.lists, log: "x" } }), "a damaged list"]]) {
    await b.w.IsoApp.restore(txt); await tick(30);
    check(/⚠️/.test(b.toast()) && b.w.document.getElementById("appsheet").classList.contains("hidden") && JSON.stringify(b.lists()) === n0, `${why} refused, nothing changed`);
  }

  // the card's exports use the share sheet
  a.shared.length = 0;
  a.card._exDownload("bins"); await tick(80);
  const csv = a.shared.find((x) => x.name && /isopods-bins-.*\.csv$/.test(x.name));
  check(csv && /^\uFEFFName,Kind,Count/.test(csv.data) && /Rubber Ducky/.test(csv.data), "CSV export through the share sheet");

  // widget: what's due today, after each change
  const last = () => a.widget[a.widget.length - 1];
  check(last() && last().title === "Due Today" && /Colon|Caught Up/i.test(last().sub + last().empty), "widget has today's list");
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Misted & Fed", date: "2026-12-01" } });
  await tick(600);
  check(a.widget.length >= 2 && Array.isArray(last().rows) && last().rows.length <= 5, "widget redrawn after a change, at most 5 rows");
  done("test954");
})().catch((e) => { console.error(e); process.exit(1); });
