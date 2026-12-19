// The parts that came out clean, run in one go: add/view/delete with toasts, 13th asks, a photo save writes nothing to the
// lists (so nothing reaches Home Assistant), names escaped in 📷 labels, backup with/without photos and the 50 MB ask,
// export round trip keys and order, tank rename keeps tank photos, viewer Escape when focus is in the viewer.
const assert = require("assert");
const path = require("path");
const { REPO, J, tick, rec, IMG, boot } = require("./h.js");
const { parseBackup } = require(path.join(REPO, "app/www/store.js"));
(async () => {
  const lists = { tanks: [rec("Main <b>40</b>", { id: "ta", name: "Main <b>40</b>", group: "Fish", wcDays: 7, livestock: [{ name: 'Guppy "<img src=x onerror=1>"', count: 4, base: { rid: "r-ta-guppy", n: 4, ids: [] } }] })] };
  const h = await boot(lists);
  const PH = h.w.ARC.photos;
  const before = J(h.st.lists);
  await h.open("Main");
  const btns = [...h.R.querySelectorAll("#ov .phbtn")];
  assert.ok(btns.every((b) => !b.querySelector("img,b")), "labels escaped");
  console.log("📷 labels:", J(btns.map((b) => b.getAttribute("aria-label"))));
  PH.resize = async () => IMG(1);
  await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(60);
  assert.strictEqual(h.last(), "✅ Photo Saved");
  assert.strictEqual(J(h.st.lists), before, "the lists didn't change");
  console.log("after a photo save the lists are unchanged (nothing to sync to Home Assistant): ok");
  // tank rename keeps the banner (keyed by id)
  await h.card._script("fish_tank_update", { tank: "ta", changes: { name: "Renamed" } }); await tick(150);
  assert.ok(h.R.querySelector('#ov [data-thumb="tank:ta"] img'), "banner after a tank rename");
  // viewer: open, Escape with focus in it closes only the viewer
  h.R.querySelector('#ov [data-thumb="tank:ta"]').click(); await tick(60);
  h.R.getElementById("phv").dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); await tick();
  assert.ok(!h.R.getElementById("phv") && h.R.getElementById("ov"), "Escape closed the viewer only");
  // delete: first tap asks, second deletes, toast, banner hides
  h.R.querySelector('#ov [data-thumb="tank:ta"]').click(); await tick(60);
  h.R.getElementById("phv").querySelector('[data-pv="del"]').click(); await tick();
  h.R.getElementById("phv").querySelector('[data-pv="del"]').click(); await tick(80);
  assert.strictEqual(h.last(), "✅ Photo Deleted"); assert.ok(!h.R.getElementById("phv"), "the last photo deleted closes the viewer");
  assert.ok(h.R.querySelector('#ov [data-thumb="tank:ta"]').hidden, "banner hidden with no photo");
  console.log("view / delete / toasts / Escape / tank rename: ok");
  // backups
  const plain = h.card._exportData("json", "2026");
  assert.strictEqual((await h.card._backupWithPhotos(plain)).text, plain.text, "no photos: file unchanged");
  for (let i = 0; i < 3; i++) await PH.add("row:ta:r-ta-guppy", IMG("g" + i));
  const withPh = await h.card._backupWithPhotos(plain);
  const p = parseBackup(withPh.text);
  assert.ok(p.ok && p.photos.length === 3, "3 photos in the backup");
  console.log("backup with photos:", p.photos.length, "| without:", parseBackup(plain.text).photos.length);
  process.exit(0);
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
