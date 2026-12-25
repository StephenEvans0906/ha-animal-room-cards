// Isopod app (test956): the toast never covers a sheet (as Siphon: sheets and the app's own sheets end above it, the Log
// button rises over it, a tap puts it away, Undo still works), and photos ride in the backup file: Save A Backup File
// holds every colony photo, Restore adds them back (only valid image data on colony keys, nothing removed), and a backup
// with photos the phone can't keep still restores the data and says so.
const { boot, check, done, tick } = require("./iso-boot.js");
const IMG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP8=";
const fakePhotos = (w, start = []) => {
  const db = start.slice(), restored = [];
  w.ARC.photos = { validData: (d) => /^data:image\//.test(d || ""), available: () => true, async all() { return db.slice(); }, async list(k) { return db.filter((x) => x.key === k); }, async restore(l) { restored.push(...l); db.push(...l); return l.length; }, async add() {}, async remove() {}, async removeMany() {}, async count() { return db.length; } };
  return { db, restored };
};
(async () => {
  const a = await boot();
  await a.w.IsoApp.samples(); await tick(250); await a.w.IsoApp.keepSamples(); await tick(250); // (samples are left out of backups unless kept: test1385)
  const root = a.w.document.documentElement, cs = () => [a.card.style.getPropertyValue("--arc-overlay-bottom"), a.card.style.getPropertyValue("--toastlift")];
  check(/Sample Colonies|As Your Own/.test(a.toast()) && parseInt(cs()[0]) > 0 && root.style.getPropertyValue("--arc-overlay-bottom") === cs()[0], "while a toast shows, sheets are told to end above it");
  const css = a.$("style").textContent;
  check(/\.overlay \{[^}]*padding: [^;]*max\(var\(--arc-overlay-bottom, 0px\), var\(--ib, 0px\)\)/.test(css) && /\.iso-fab[^}]*var\(--toastlift/.test(css), "card popups end above the toast (their backdrop reaches the bottom), Log button rises");
  check(/#appsheet \{[^}]*top: 0; right: 0; bottom: 0; left: 0;[^}]*padding: [^;]*max\(var\(--ib\), var\(--arc-overlay-bottom, 0px\)\) \+ 12px/.test(a.w.document.querySelector("style").textContent), "the app's own sheets end above the toast too (the backdrop still reaches the bottom: the page never shows beside the toast)");
  a.w.document.getElementById("toastmsg").click(); await tick(30);
  check(a.toast() === "" && cs()[0] === "0px" && cs()[1] === "0px", "a tap puts the toast away and the sheets go back down");
  // Undo on a toast still works (the tap on Undo isn't a dismiss)
  await a.click(a.$('[data-open="Dairy Cow"]'), 80); await a.click('[data-q="Protein"]', 250);
  const n = a.lists().log.length;
  a.w.document.getElementById("toastact").click(); await tick(300);
  check(a.lists().log.length === n - 1 && /Undone/.test(a.toast()), "Undo on the toast still works");

  // photos in the backup file
  const binId = JSON.parse(a.lists().tanks.find((x) => x.summary === "Dairy Cow").description).id;
  const key = `tank:iso-${binId}`;
  fakePhotos(a.w, [{ id: 1, key, at: 1798100000000, data: IMG }, { id: 2, key: "tank:fish-1", at: 1, data: IMG }]);
  a.shared.length = 0;
  await a.w.IsoApp.action("backup"); await tick(120);
  const f = a.shared.find((x) => x.name && /leaflitter-backup/.test(x.name)), doc = JSON.parse(f.data);
  check(Array.isArray(doc.photos) && doc.photos.length === 1 && doc.photos[0].key === key && doc.photos[0].data === IMG, "backup file holds the colony photos");
  // the card's Full Backup export goes the same way
  a.shared.length = 0; a.card._exDownload("backup"); await tick(120);
  check(a.shared.some((x) => x.name && /leaflitter-backup/.test(x.name) && JSON.parse(x.data).photos.length === 1), "the card's Full Backup includes photos too");

  const b = await boot(); const ph = fakePhotos(b.w);
  const bad = { ...doc, photos: [...doc.photos, { key: "tank:iso-x", at: 5, data: "javascript:alert(1)" }, { key: "row:1:2", at: 6, data: IMG }, { key: "tank:iso-y", data: IMG }] };
  await b.w.IsoApp.restore(JSON.stringify(bad)); await tick(30);
  check(/1<\/b> photo/.test(b.w.document.getElementById("sheetbody").innerHTML) && /none are removed/.test(b.w.document.getElementById("sheetbody").textContent), "restore counts only valid colony photos and says nothing is removed");
  b.w.document.getElementById("rgo").click(); await tick(300);
  check(ph.restored.length === 1 && ph.restored[0].key === key && /3 Colonies.*1 Photo/.test(b.toast()), "photos restored with the data");

  const c = await boot();
  c.w.ARC.photos = { validData: () => false, available: () => false, async all() { return []; }, async list() { return []; } };
  await c.w.IsoApp.restore(JSON.stringify(doc)); await tick(30);
  c.w.document.getElementById("rgo").click(); await tick(300);
  check(c.lists().tanks.length === 3 && /Photos Not Restored/.test(c.toast()), "data restored even when photos can't be kept, and it says so");
  done("test956");
})().catch((e) => { console.error(e); process.exit(1); });
