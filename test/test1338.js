// test1338: Corkbark's Photos tab (rapp.js): an animal's one photo from before the timeline shows as its first photo
// and cover; Details says "Add A Photo" (never "Change Photo") and adding keeps the old one, newest first, the newest
// the cover, toast with Undo; each photo shows its date, "Owned …" from the acquired date and its caption (escaped);
// the full view shows the photo whole (object-fit: contain) with ‹ › and swipe, Set As Cover, Edit Caption and Delete
// (tap twice, toast with Undo; the file goes only once Undo has run out); Backup & Restore has the size note; Restore
// of a new backup brings the whole timeline back.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const IMG = (c) => `data:image/jpeg;base64,${c}AAAA`;
const NOW = Date.parse("2026-12-24T15:00:00");
(async () => {
  let t = await boot({}, NOW);
  await t.addAnimal("Noodle", { a_species: "ball python", a_acq: "2025-09-01" });
  assert.ok(/Added Noodle/.test(t.toast()), t.toast());
  // a photo kept by an older version (photo-<id>.txt), then a fresh start
  t.w.localStorage.setItem("reptileroom/photo-noodle.txt", IMG("OLD"));
  const store = t.dump();
  t = await boot(store, NOW);
  await t.click('[data-act="animal"][data-id="noodle"]');
  assert.ok(t.$(".hero img") && t.$(".hero img").getAttribute("src") === IMG("OLD"), "the hero is the old photo");
  assert.deepStrictEqual(t.$$(".tabs button").map((b) => b.textContent), ["Overview", "Growth", "History", "Photos", "Details"]);
  await t.click('[data-act="atab"][data-t="details"]');
  assert.ok(!/Change Photo/.test(t.$("main").textContent), "no Change Photo");
  assert.ok(t.$$('main [data-act="photo"]').some((b) => /Add A Photo/.test(b.textContent)), "Add A Photo");
  await t.click('[data-act="atab"][data-t="photos"]'); await sleep(60);
  let cells = t.$$(".pcell");
  assert.strictEqual(cells.length, 1, "the old photo is the first entry");
  assert.ok(/Sep 1, 2025/.test(cells[0].textContent) && /Cover/.test(cells[0].textContent), cells[0].textContent);
  assert.ok(/First Day Home/.test(cells[0].textContent), "dated by the acquired date: its first day");
  assert.ok(/second photo to compare/.test(t.$("main").textContent), "one photo: Compare needs a second");

  // ---- Add A Photo: kept, newest first, cover, toast with Undo ----
  t.setNow(Date.parse("2026-03-04T09:00:00"));
  await t.R.addPhotoUrl("noodle", IMG("B")); await sleep(30);
  assert.strictEqual(t.toast(), "✅ Photo Added"); assert.ok(!t.$("#toastact").classList.contains("hidden"), "with Undo");
  t.setNow(Date.parse("2026-11-20T09:00:00"));
  await t.R.addPhotoUrl("noodle", IMG("C")); await sleep(30);
  cells = t.$$(".pcell");
  assert.deepStrictEqual(cells.map((c) => c.querySelector(".pd").textContent.replace(/ ⭐ Cover/, "")), ["Nov 20, 2026", "Mar 4, 2026", "Sep 1, 2025"], "newest first");
  assert.ok(cells[0].classList.contains("cover") && !cells[1].classList.contains("cover"), "the newest is the cover");
  assert.ok(/Owned 1 Yr 2 Mo/.test(cells[0].textContent) && /Owned 6 Months/.test(cells[1].textContent), cells.map((c) => c.textContent).join(" | "));
  assert.strictEqual(t.$(".hero img").getAttribute("src"), IMG("C"), "the hero follows the cover");
  assert.strictEqual(await t.R.db.photo("noodle"), IMG("C"));
  // Undo the last add: the photo goes, its file too, the cover is back
  await t.click("#toastact"); await sleep(60);
  assert.strictEqual(t.toast(), "↩️ Undone"); assert.strictEqual(t.$$(".pcell").length, 2); assert.strictEqual(await t.R.db.photo("noodle"), IMG("B"));
  assert.ok(!Object.keys(t.dump()).some((k) => k.endsWith(`${Date.parse("2026-11-20T09:00:00")}.txt`)), "its file is gone");
  await t.R.addPhotoUrl("noodle", IMG("C")); await sleep(30);
  // thumbnails are whole, never cropped
  const css = fs.readFileSync(path.join(__dirname, "../apps/reptile/www/styles.css"), "utf8");
  assert.ok(/\.pth img \{[^}]*object-fit: contain/.test(css) && /\.pview img \{[^}]*object-fit: contain/.test(css), "object-fit: contain everywhere");
  assert.ok(!/\.(pth|pview|thumbs)[^{]*\{[^}]*object-fit: cover/.test(css), "never cover");

  // ---- full view: whole photo, ‹ ›, swipe ----
  await t.click(t.$$(".pcell")[1]); await sleep(30);
  assert.ok(t.$(".sheet #pview img"), "full view"); assert.strictEqual(t.$("#pview img").getAttribute("src"), IMG("B"));
  assert.ok(/Noodle · 2 Of 3/.test(t.$("#shtitle").textContent), t.$("#shtitle").textContent);
  await t.click('[data-act="phstep"][data-v="1"]'); assert.strictEqual(t.$("#pview img").getAttribute("src"), IMG("OLD"), "› older");
  assert.ok(t.$('[data-act="phstep"][data-v="1"]').disabled, "› off at the oldest");
  const swipe = (dx) => { const pv = t.$("#pview"); const T = (x) => ({ clientX: x }); const e1 = new t.w.Event("touchstart"); e1.touches = [T(200)]; pv.dispatchEvent(e1); const e2 = new t.w.Event("touchend"); e2.changedTouches = [T(200 + dx)]; pv.dispatchEvent(e2); };
  swipe(120); await sleep(30); assert.strictEqual(t.$("#pview img").getAttribute("src"), IMG("B"), "swipe right: newer");
  swipe(-120); await sleep(30); assert.strictEqual(t.$("#pview img").getAttribute("src"), IMG("OLD"), "swipe left: older");
  await t.click('[data-act="phstep"][data-v="-1"]');

  // ---- Set As Cover (Undo) ----
  await t.click('[data-act="phcover"]'); await sleep(60);
  assert.strictEqual(t.toast(), "✅ Cover Photo Set");
  assert.strictEqual(await t.R.db.photo("noodle"), IMG("B")); assert.ok(/Cover Photo/.test(t.$(".sheet").textContent));
  assert.strictEqual(t.$(".hero img").getAttribute("src"), IMG("B"), "hero follows");
  await t.click("#toastact"); await sleep(60); assert.strictEqual(await t.R.db.photo("noodle"), IMG("C"), "Undo");
  await t.click('[data-act="phcover"]'); await sleep(60);

  // ---- Edit Caption: saved, escaped, max 140 ----
  await t.click('.sheet [data-act="phcap"]');
  assert.strictEqual(t.$("#p_cap").getAttribute("maxlength"), "140");
  t.fill("p_cap", '  <img src=x onerror="alert(1)"> On the branch  ');
  await t.click('[data-act="save"]'); await sleep(60);
  assert.strictEqual(t.toast(), "✅ Caption Saved");
  assert.ok(t.$("#pview"), "back on the photo");
  assert.strictEqual(t.$(".pcap").textContent, '<img src=x onerror="alert(1)"> On the branch', "shown as text");
  assert.ok(!t.$(".pcap img") && !t.$$(".pcell img").some((i) => i.getAttribute("src") === "x"), "never as HTML");
  assert.ok(t.$$(".pcell .pc").some((p) => /On the branch/.test(p.textContent)), "the caption is on the grid too");

  // ---- Delete: tap twice, toast with Undo, file kept until Undo runs out ----
  const del = () => t.$('[data-act="phdel"]');
  await t.click(del()); assert.strictEqual(del().textContent, "Tap Again To Delete");
  await t.click(del()); await sleep(60);
  assert.ok(/Photo From Mar 4, 2026 Deleted/.test(t.toast()), t.toast());
  assert.strictEqual(t.$$(".pcell").length, 2); assert.strictEqual(await t.R.db.photo("noodle"), IMG("C"), "the newest left is the cover");
  const fileB = `reptileroom/photos/photo-noodle.${Date.parse("2026-03-04T09:00:00")}.txt`;
  assert.ok(t.dump()[fileB], "the file stays while Undo is offered");
  await t.click("#toastact"); await sleep(60);
  assert.strictEqual(t.$$(".pcell").length, 3, "Undo: back"); assert.strictEqual(await t.R.db.photo("noodle"), IMG("B"), "and the cover too");
  // delete again and let Undo run out
  if (t.$(".sheet")) await t.click('.sheet [data-act="close"]');
  await t.click(t.$$(".pcell").find((c) => /Mar 4, 2026/.test(c.textContent)));
  await t.click(del()); await t.click(del()); await sleep(7800);
  assert.ok(!t.dump()[fileB], "once Undo has run out the file goes");
  assert.strictEqual(t.$$(".pcell").length, 2);

  // ---- Backup & Restore: the size note, and the whole timeline back ----
  if (t.$(".sheet")) await t.click('.sheet [data-act="close"]');
  await t.click('[data-act="back"]'); await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:backup"]'); await sleep(80);
  assert.ok(/^Photos: 2 · About 0\.1 MB in backups$/.test(t.$(".psize").textContent), t.$(".psize").textContent);
  await t.click('[data-act="export"]'); await sleep(60);
  assert.strictEqual(t.toast(), "✅ Backup File Saved");
  const backup = t.w.__lastDownload.text, doc = JSON.parse(backup);
  assert.strictEqual(doc.photoTimeline.noodle.length, 2); assert.strictEqual(doc.photos.noodle, IMG("C"));
  const u = await boot({}, NOW);
  u.R.importText(backup); await sleep(30);
  assert.ok(/2 Photos/.test(u.$(".sheet").textContent), u.$(".sheet").textContent);
  await u.click('[data-act="save"]'); await sleep(150);
  await u.click('[data-act="animal"][data-id="noodle"]'); await u.click('[data-act="atab"][data-t="photos"]'); await sleep(80);
  assert.deepStrictEqual(u.$$(".pcell .pd").map((x) => x.textContent.replace(/ ⭐ Cover/, "")), ["Nov 20, 2026", "Sep 1, 2025"], "restored: every photo");
  assert.strictEqual(u.$(".hero img").getAttribute("src"), IMG("C"));
  console.log("test1338 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
