// Data safety, Corkbark backups across phones (test1804): a backup file cut off at any length, with bytes changed, from a
// newer version, from another app, or empty is refused with a clear message and the phone's data is untouched (storage
// byte for byte); a damaged file says so ("Damaged Or Cut Off"). A partial backup (lists missing) restores what it has.
// Restore keeps a copy first: Undo Restore brings back every animal, log entry, setting and photo; when the copy can't be
// kept, nothing changes. Backups from the older builds' storage (test1801's fixtures) restore whole.
const fs = require("fs"), path = require("path");
const { boot } = require("./reptile-app-rig.js");
const S = require("../apps/reptile/www/rstore.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const NOW = Date.parse("2026-12-24T15:00:00");
const F = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/upgrade/corkbark-89b0110.json"), "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
(async () => {
  const h = await boot({ ...F.storage.localStorage }, NOW);
  await h.R.db.movePhotos(); // (the start-up move of older photo files into photos/ has finished: test1900)
  if (h.w.__autoBackup) await h.w.__autoBackup(); // (and the weekly Automatic Backup made at start: test5760)
  const text = await h.R.db.exportBackup(new Date(NOW));
  const before = h.dump();
  // cut off and corrupted copies: never ok unless whole, always a clear message
  let cutBad = 0, cutN = 0;
  for (let k = 0; k < text.length - 1; k += Math.max(1, Math.floor(text.length / 3000))) { cutN++; const r = S.readBackup(text.slice(0, k)); if (r.ok || !/Damaged Or Cut Off|Isn't A/.test(r.error)) cutBad++; }
  check(cutBad === 0, `a backup cut off at ${cutN} lengths is refused every time with a clear message (${cutBad} bad)`);
  check(/Damaged Or Cut Off/.test(S.readBackup(text.slice(0, Math.floor(text.length / 2))).error), "a backup cut in half says it's damaged or cut off");
  let seed = 3; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let corrupt = 0, crashed = 0;
  for (let n = 0; n < 400; n++) {
    const a = text.split(""); for (let j = 0; j < 3; j++) a[Math.floor(rnd() * a.length)] = String.fromCharCode(32 + Math.floor(rnd() * 90));
    try { const r = S.readBackup(a.join("")); if (r.ok) { if (!(r.lists.animals.length <= 8)) corrupt++; } else if (!r.error) corrupt++; } catch (e) { crashed++; }
  }
  check(crashed === 0 && corrupt === 0, `400 corrupted copies: no crash, each refused with a message or read within bounds (${crashed} crashed, ${corrupt} odd)`);
  const J = JSON.parse(text);
  const cases = [["", "an empty file"], ["{", "one brace"], [text.slice(0, 5000), "the first 5 KB"], [JSON.stringify({ ...J, version: 2 }), "a newer version"], [JSON.stringify({ format: "isopod-backup", v: 1, lists: {} }), "a Leaflitter backup"], [JSON.stringify({ format: "fish-room-backup", version: 1, lists: {} }), "a Siphon backup"], ["\u0000\u0001PK", "binary"]];
  for (const [t, what] of cases) {
    h.R.importText(t); await h.sleep(30);
    const msg = h.toast();
    check(/^⚠️ /.test(msg) && msg.length > 12 && !h.w.document.querySelector(".sheet"), `${what}: refused with "${msg}"`);
    check(same(h.dump(), before), `${what}: the phone's data is untouched`);
  }
  check(/Newer Version/.test(S.readBackup(JSON.stringify({ ...J, version: 2 })).error), "a newer version says to update the app");
  // a partial backup: only the animals list (an old or hand-trimmed file) restores what it has
  const part = S.readBackup(JSON.stringify({ format: J.format, version: 1, lists: { animals: J.lists.animals } }));
  check(part.ok && part.counts.animals === 8 && part.counts.log === 0, "a partial backup (animals only) reads with what it has");
  // restore a different (smaller) backup, then Undo Restore brings everything back
  const small = JSON.stringify({ format: J.format, version: 1, exported: J.exported, lists: { animals: J.lists.animals.slice(0, 1), log: J.lists.log.slice(0, 3) }, settings: {} });
  h.R.importText(small); await h.sleep(30);
  const go = [...h.w.document.querySelectorAll(".sheet [data-act]")].find((b) => /^Restore$/.test(b.textContent.trim()));
  check(!!go, "Restore sheet for the small backup");
  go.click(); await h.sleep(400);
  check(h.R.db.lists.animals.length === 1 && h.R.db.lists.log.length === 3, "the small backup replaced the phone's data");
  check(/Restored 1 Animal/.test(h.toast()) && !h.$("#toastact").classList.contains("hidden"), `the toast offers Undo ("${h.toast()}")`);
  h.$("#toastact").click(); await h.sleep(500);
  const db = h.R.db, ids = db.lists.animals.map((x) => JSON.parse(x.description).id);
  let ph = 0; for (const id of ids) ph += (await db.photoList(id)).length;
  check(db.lists.animals.length === 8 && db.lists.log.length === F.expect.log && db.lists.freezer.length === 2 && db.settings.remind.on && db.settings.pro, `Undo Restore brings back every animal, log entry, freezer item and setting (${db.lists.animals.length}/${db.lists.log.length})`);
  check(ph === 13, `Undo Restore brings back every photo (${ph} of 13)`);
  check(/Restore Undone/.test(h.toast()), `Undo Restore says so ("${h.toast()}")`);
  const h3 = await boot(h.dump(), NOW + 60000);
  check(h3.R.db.lists.log.length === F.expect.log, "after a restart the undone restore stays undone");
  // the copy can't be kept (a full phone): nothing changes
  const h4 = await boot({ ...F.storage.localStorage }, NOW);
  await h4.R.db.movePhotos(); if (h4.w.__autoBackup) await h4.w.__autoBackup();
  const b4 = h4.dump(), realWrite = h4.R.db.backend.write;
  h4.R.db.backend.write = async (n, t) => { if (n === "before-restore.json") throw new Error("disk full"); return realWrite(n, t); };
  h4.R.importText(small); await h4.sleep(30);
  [...h4.w.document.querySelectorAll(".sheet [data-act]")].find((b) => /^Restore$/.test(b.textContent.trim())).click(); await h4.sleep(300);
  check(/Not Restored/.test(h4.toast()) && h4.R.db.lists.animals.length === 8 && same(h4.dump(), b4), `no room for the copy: not restored, nothing changed ("${h4.toast()}")`);
  if (failed) { console.log(`test1804: ${failed} failed`); process.exit(1); }
  console.log("test1804: all passed"); process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
