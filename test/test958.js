// Isopod app (test958): fixes from the first code review. The card's own Full Backup (records as `data`) restores; a backup
// with nothing usable is refused and nothing changes; log-entry photos ride in the backup; one Add Supply button that works;
// Undo on "Archived" keeps the free limit; overdue care is reminded on the following days too; the widget gets the next 7
// days so it's right without the app open; Undo Last Restore stays in More; Back closes an entry being edited; a double tap
// on Try Sample Colonies adds them once; the backup file is named by the phone's own date.
const { boot, check, done, tick } = require("./iso-boot.js");
const IMG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP8=";
(async () => {
  const a = await boot();
  await a.w.IsoApp.samples(); await tick(250); await a.w.IsoApp.keepSamples(); await tick(250); // (samples are left out of backups unless kept: test1385)
  // 1. the card's Full Backup format
  const cardDoc = a.card._exportData("backup").text;
  const b = await boot();
  await b.w.IsoApp.restore(cardDoc); await tick(30);
  check(/3<\/b> colonies/.test(b.w.document.getElementById("sheetbody").innerHTML), "the card's Full Backup is read (records as data)");
  b.w.document.getElementById("rgo").click(); await tick(300);
  check(b.lists().tanks.length === 3 && b.lists().log.length === a.lists().log.length, "and restores everything");
  const n0 = JSON.stringify(b.lists());
  for (const [doc, why] of [[{ format: "isopod-backup", lists: {} }, "an empty backup"], [{ format: "isopod-backup", lists: { bins: [{ summary: "X" }, { nope: 1 }] } }, "a backup with nothing readable"]]) {
    await b.w.IsoApp.restore(JSON.stringify(doc)); await tick(30);
    check(/⚠️/.test(b.toast()) && /nothing was changed/.test(b.toast()) && JSON.stringify(b.lists()) === n0, `${why} is refused, nothing changed`);
  }
  // 9. Undo Last Restore stays in More
  await b.tab("more");
  check(!!b.$('[data-app="undorestore"]') && /Undo Last Restore/.test(b.$('[data-app="undorestore"]').textContent), "More offers Undo Last Restore after a restore");
  await b.click('[data-app="undorestore"]', 300);
  check(b.lists().tanks.length === 0 && /Undone/.test(b.toast()) && !b.$('[data-app="undorestore"]'), "it puts the phone back and goes away");

  // 2. log-entry photos (row:iso-<bin>:<entry>) in the backup
  const binId = JSON.parse(a.lists().tanks[0].description).id, eid = JSON.parse(a.lists().log[0].description).id;
  const db = [{ key: `tank:iso-${binId}`, at: 1, data: IMG }, { key: `row:iso-${binId}:${eid}`, at: 2, data: IMG }];
  a.w.ARC.photos = { validData: () => true, available: () => true, async all() { return db; }, async list(k) { return db.filter((x) => x.key === k); } };
  const doc = await a.w.IsoApp.backupFile();
  check(doc.photos.length === 2 && doc.photos.some((x) => x.key.startsWith("row:iso-")), "log-entry photos are in the backup");
  check(a.w.IsoApp.readBackup(JSON.stringify(doc)).photos.length === 2, "and read back on restore");
  // 12. file named by the phone's date
  a.shared.length = 0; await a.w.IsoApp.action("backup"); await tick(120);
  const d = new a.w.Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  check(a.shared.some((x) => x.name === `leaflitter-backup-${day}.json`), "backup file named by the phone's own date");

  // 5. one Add Supply button, and it opens the form
  await a.tab("more");
  check(a.$$("#supadd").length === 1, "one Add Supply button before any supply");
  await a.click("#supadd", 80);
  check(a.card._state.modal === "supply", "it opens the supply form");
  a.type("#su_name", "Oak Leaves"); await a.click("#susave", 250);
  a.card._state.modal = null; a.card._render(); await tick(30);
  check(a.lists().supplies.length === 1 && a.$$("#supadd").length === 1, "with a supply: still one Add Supply button");
  await a.click("#supadd", 80);
  check(a.card._state.modal === "supply", "and it works");
  a.card._state.modal = null; a.card._render(); await tick(30);

  // 7 + 8. overdue care carried to the next days (reminders, widget)
  await a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Misted & Fed", date: "2026-12-10" } });
  await tick(700);
  const plan = a.w.IsoApp.remPlan();
  const tomorrow = plan.find((x) => x.schedule.at.getDate() === 25);
  check(tomorrow && /Rubber Ducky/.test(tomorrow.body), "a colony overdue today is reminded tomorrow too");
  const wj = a.widget[a.widget.length - 1];
  check(wj.days && Object.keys(wj.days).length === 7 && wj.days["2026-12-25"] && wj.days["2026-12-25"].rows.some((r) => r.name === "Rubber Ducky"), "the widget gets 7 days, overdue carried");

  // 6. Undo on Archived keeps the limit
  const c = await boot({ previewFree: true });
  const addVia = async (n) => { await c.click("#addbtn", 60); c.type("#newname", n); await c.click("#addgo", 250); };
  for (const n of ["A One", "B Two", "C Three", "B Four", "B Five"]) await addVia(n);
  await c.click(c.$('[data-open="A One"]'), 60); await c.click("#archbtn", 40); if (/Tap Again/.test((c.$("#archbtn") || {}).textContent || "")) await c.click("#archbtn", 250);
  const undo = c.w.document.getElementById("toastact").onclick;
  Object.assign(c.card._state, { open: null, modal: null }); c.card._render(); await tick(30);
  await addVia("D Four");
  undo(); await tick(300);
  check(c.bins().filter((x) => !x.d.archived).length === 5 && /Free Version Keeps/.test(c.toast()), "Undo Archive refused at the free limit");
  c.w.document.getElementById("sheetx").click(); await tick(30);

  // 10. Back closes an entry being edited, saying the typing is dropped
  await c.tab("log");
  const ed = c.$(".logline [data-edit], .logline .edit, .logline button[aria-label^='Edit']");
  if (ed) { await c.click(ed, 80); const inp = c.$(".logedit input, .logedit textarea"); if (inp) c.type(inp, "changed text"); await c.back();
    check(c.$(".iso-app").dataset.page === "log" && !c.card._state.editLog, "Back closes the edit and stays on Log"); }
  else check(false, "an Edit button on the Log page");

  // 11. double tap on Try Sample Colonies
  const e = await boot();
  e.w.IsoApp.samples(); await e.w.IsoApp.samples(); await tick(400);
  check(e.bins().length === 3 && !/⚠️/.test(e.toast()), "a double tap adds the samples once, no warning");
  done("test958");
})().catch((x) => { console.error(x); process.exit(1); });
