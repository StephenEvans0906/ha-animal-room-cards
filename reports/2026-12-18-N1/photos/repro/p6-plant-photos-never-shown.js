// Plant photos: the 📷 in Edit Tank's plant editor saves a photo under plant:<tank>:<plantId>, but nothing anywhere
// shows it: no thumbnail on the plant row, the Tank Map, the plant's history, or the editor; so it can't be viewed or
// deleted either. Spec (BATCH1_SPEC 4+8): "Livestock rows and plants show a small round thumbnail when they have one."
// Also: the 📷 is offered on a plant added in this edit that is then discarded (Cancel): its photo stays stored, orphaned.
const { J, tick, rec, IMG, boot } = require("./h.js");
(async () => {
  const plants2 = [{ id: "p1", name: "Java Fern", cells: ["bl"], tags: ["wood"] }, { id: "p2", name: "Crypt Wendtii", cells: [], tags: [] }];
  const h = await boot({ tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish", plants2 })] });
  h.w.ARC.photos.resize = async () => IMG("fern");
  await h.open("Scape");
  // save through the plant editor's own 📷 button
  h.R.getElementById("editbtn").click(); await tick();
  [...h.R.querySelectorAll("[data-plopen]")].find((b) => b.textContent.includes("Java Fern")).click(); await tick();
  const btn = h.R.querySelector(".pled .phbtn");
  console.log("plant 📷 key:", btn && btn.dataset.photo, "| label:", btn && btn.getAttribute("aria-label"));
  await h.card._phSave(btn.dataset.photo, { type: "image/jpeg" }); await tick(80);
  console.log("toast:", h.last(), "| stored:", (await h.w.ARC.photos.list("plant:scape:p1")).length);
  const inEditor = h.R.querySelectorAll('[data-thumb^="plant:"]').length;
  h.R.getElementById("pl_done").click(); await tick();
  const inEditorRow = h.R.querySelectorAll('[data-thumb^="plant:"]').length;
  h.R.getElementById("edcancel").click(); await tick(); h.R.getElementById("edcancel") && h.R.getElementById("edcancel").click(); await tick();
  // the popup (Tank Map + plant history)
  const nm = [...h.R.querySelectorAll("[data-plhist]")].find((b) => b.textContent.includes("Java Fern"));
  nm && nm.click(); await tick(80);
  const inPopup = h.R.querySelectorAll('[data-thumb^="plant:"]').length;
  const anyImg = [...h.R.querySelectorAll("#ov img")].map((i) => i.closest("[data-thumb]") && i.closest("[data-thumb]").dataset.thumb);
  console.log(J({ plantThumbsInEditor: inEditor, plantThumbsInEditorRows: inEditorRow, plantThumbsInPopupWithHistoryOpen: inPopup, imagesInPopup: anyImg, historyOpen: !!h.R.querySelector(".plhist") }));
  console.log(inPopup + inEditor + inEditorRow === 0 ? "RESULT: BROKEN (a plant photo is saved but never shown, viewable or deletable)" : "RESULT: ok");

  // a new plant's photo, then Cancel the edit
  h.R.getElementById("editbtn").click(); await tick();
  h.R.getElementById("pl_add").click(); await tick();
  const nb = h.R.querySelector(".pled .phbtn");
  await h.card._phSave(nb.dataset.photo, { type: "image/jpeg" }); await tick(60);
  const cancel = () => { const b = h.R.getElementById("edcancel"); if (b) b.click(); };
  cancel(); await tick(); cancel(); await tick();
  const t = JSON.parse(h.st.lists.tanks[0].description);
  console.log(J({ newPlantKey: nb.dataset.photo, plantSaved: t.plants2.some((p) => nb.dataset.photo.endsWith(p.id)), photoStillStored: (await h.w.ARC.photos.list(nb.dataset.photo)).length, editorClosed: !h.R.getElementById("edcancel") }));
})().catch((e) => { console.error(e); process.exit(1); });
