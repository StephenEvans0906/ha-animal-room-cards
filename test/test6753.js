// test6753 (Duet campaign 4, E13 #3 and #5, Leaflitter): two real taps 120 ms apart (a finger bounce) never get through a
// "Tap Again" confirm. The photo viewer's 🗑️ Delete only arms (the photo stays) and Select Colonies › 🗑️ Delete 2 Colonies
// only arms (both stay). Two taps further apart still confirm. Taps are trusted (isTrusted, as on a phone) through jsdom's
// own event code, as Duet's repro does: the guards ignore scripted clicks.
const path = require("path");
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
const NM = path.join(__dirname, "..", "node_modules/jsdom/lib/jsdom/living");
const utils = require(path.join(NM, "generated/utils.js")), { fireAnEvent } = require(path.join(NM, "helpers/events.js")), ME = require(path.join(NM, "generated/MouseEvent.js"));
const tapT = (el) => { if (!el) throw new Error("nothing to tap"); fireAnEvent("click", utils.implForWrapper(el), ME, { bubbles: true, cancelable: true, composed: true, detail: 1 }); };
(async () => {
  const a = await L.boot({});
  for (const n of ["Dairy Cow", "Rubber Ducky", "Zebra"]) await L.addColony(a, { name: n, count: 20 });
  const c = a.card();
  // the photo viewer, with a stand-in photo store
  let photos = [{ id: "p1", key: "bin:x", at: 1, data: "data:image/png;base64,AA==" }, { id: "p2", key: "bin:x", at: 2, data: "data:image/png;base64,AA==" }];
  c._P = () => ({ list: async () => photos.slice(), remove: async (id) => { photos = photos.filter((p) => p.id !== id); }, available: () => true, validData: () => true });
  await c._phOpen("bin:x"); await tick(80);
  const del = () => a.w.document.querySelector('#phv [data-pv="del"]') || a.sr().querySelector('#phv [data-pv="del"]');
  check(!!del(), "the viewer shows 🗑️ Delete");
  tapT(del()); await tick(120); tapT(del()); await tick(300);
  check(photos.length === 2 && /Tap Again/i.test(del().textContent), `a double tap only arms it (photos ${photos.length}, "${del().textContent.trim()}")`);
  await tick(500); tapT(del()); await tick(300);
  check(photos.length === 1, `a second tap after half a second deletes (photos ${photos.length}; ${a.toast()})`);
  c._phClose(); await tick(50);
  // Select Colonies › Delete
  a.w.IsoApp.action("selectbins"); await tick(100);
  const box = (n) => [...a.w.document.querySelectorAll("#sheetbody [data-selbin]")][n];
  check(!!box(0), "Select Colonies opens");
  box(0).checked = true; box(0).dispatchEvent(new a.w.Event("change")); await tick(40);
  box(1).checked = true; box(1).dispatchEvent(new a.w.Event("change")); await tick(40);
  const sd = () => a.w.document.getElementById("seldel");
  tapT(sd()); await tick(120); tapT(sd()); await tick(400);
  check(a.bins().length === 3 && /Tap Again To Delete 2 Colonies/.test(sd().textContent), `a double tap on Delete 2 Colonies only arms it (${a.bins().length} colonies; "${sd().textContent}")`);
  await tick(500); tapT(sd()); await tick(500);
  check(a.bins().length === 1, `a later second tap deletes them (${a.bins().length} left; ${a.toast()})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6753");
})().catch((e) => { console.error(e); process.exit(1); });
