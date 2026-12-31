// E13: Corkbark, rapid double taps (two trusted taps 120 ms apart on the same spot) on the tap-twice buttons and the one-tap
// buttons. A tap-twice button (🗑️ Delete Animal, a log entry's ✕, 🗃️ Archive, a supply's ✕, a job's Delete, a bulb's Remove) asks
// "Tap Again…" so one tap can't delete: a double tap shouldn't be that second tap (Siphon's and Leaflitter's cards ignore a
// second tap within 500 ms of arming: shared.js _armFresh). Also Save on a sheet, Fed, Done For All, the toast's Undo, and Buy.
//   REPO=<checkout> node dbl-cork.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib");
const { tapT, doubleTap, sleep } = require("./trusted");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const NOW = Date.parse("2027-01-04T09:00:00");
const q = (T, s) => T.w.document.querySelector(s);
async function seed() {
  const o = { native: true, files: {}, now: NOW }; const T = await C.boot(o);
  await T.addFeeder("Small Mice", 10); await T.addAnimal("Noodle", { a_fz: "small_mice" }); await T.addAnimal("Pickles", { a_fz: "small_mice" });
  const ids = T.recs().map((a) => a.id);
  await T.openAnimal(ids[0]); await C.act(T, "quickfeed", { id: ids[0] }, 200);
  return { files: { ...o.files }, ls: T.dump(), ids };
}
(async () => {
  const S = await seed();
  const fresh = async () => { const T = await C.boot({ native: true, files: JSON.parse(JSON.stringify(S.files)), store: S.ls, now: NOW }); T.w.__trustTaps = true; return T; };
  const count = (T) => ({ animals: T.R.db.lists.animals.length, active: T.recs().filter((a) => !a.archived).length, log: T.R.db.lists.log.length, deleted: T.R.db.lists.deleted.length });
  const row = (name, before, after, extra = "") => say(`${name}: ${JSON.stringify(before)} → ${JSON.stringify(after)} · toast "${extra}"`);
  // 1. Delete Animal (Details tab)
  { const T = await fresh(); await T.openAnimal(S.ids[0]); await T.click('[data-act="atab"][data-t="details"]'); const b0 = count(T);
    const sel = `[data-act="delanimal"][data-id="${S.ids[0]}"]`; await doubleTap(q(T, sel), 120, () => q(T, sel)); row("🗑️ Delete Animal, double tap", b0, count(T), T.toast()); }
  // 2. Archive
  { const T = await fresh(); await T.openAnimal(S.ids[0]); await T.click('[data-act="atab"][data-t="details"]'); const b0 = count(T);
    const sel = `[data-act="archive"][data-id="${S.ids[0]}"]`; await doubleTap(q(T, sel), 120, () => q(T, sel)); row("🗃️ Archive, double tap", b0, count(T), T.toast()); }
  // 3. a log entry's ✕ (History tab, or the Log tab)
  { const T = await fresh(); await T.openAnimal(S.ids[0]); await T.click('[data-act="atab"][data-t="history"]'); const b0 = count(T);
    let el = q(T, '[data-act="dellog"]'); if (!el) { await T.tab("log"); el = q(T, '[data-act="dellog"]'); }
    if (!el) say("✕ on a log entry: none found"); else { const uid = el.dataset.uid; const sel = `[data-act="dellog"][data-uid="${uid}"]`; await doubleTap(el, 120, () => q(T, sel)); row("✕ Delete a log entry, double tap", b0, count(T), T.toast()); } }
  // 4. the same with ONE tap: arms only (control)
  { const T = await fresh(); await T.openAnimal(S.ids[0]); await T.click('[data-act="atab"][data-t="details"]'); const b0 = count(T);
    tapT(q(T, `[data-act="delanimal"][data-id="${S.ids[0]}"]`)); await sleep(300); row("🗑️ Delete Animal, one tap (control)", b0, count(T), T.toast()); }
  // 5. Fed, double tap (guarded: one-tap actions ignore a repeat)
  { const T = await fresh(); await T.openAnimal(S.ids[1]); const b0 = count(T); const sel = `[data-act="quickfeed"][data-id="${S.ids[1]}"]`;
    await doubleTap(q(T, sel), 120, () => q(T, sel)); row("Fed, double tap", b0, count(T), T.toast()); }
  // 6. Add An Animal's Save, double tap
  { const T = await fresh(); const b0 = count(T); await T.tab("animals"); await T.click('[data-act="addanimal"]'); T.fill("a_name", "Twice");
    const sel = '#sheethost [data-act="save"]'; await doubleTap(q(T, sel), 60, () => q(T, sel)); row("Add An Animal › Save, double tap", b0, count(T), T.toast()); }
  // 7. Weigh: the log sheet's Save
  { const T = await fresh(); await T.openAnimal(S.ids[1]); const b0 = count(T); const w = [...T.w.document.querySelectorAll(`[data-act="log"][data-id="${S.ids[1]}"]`)].find((x) => /Weigh/.test(x.textContent)); w.click(); await sleep(80);
    const box = [...T.w.document.querySelectorAll("#sheethost input")].find((x) => /weight|grams|^l_w|wt/i.test(x.id + x.name + (x.getAttribute("aria-label") || ""))) || T.w.document.querySelector("#sheethost input");
    if (box) { box.value = "120"; box.dispatchEvent(new T.w.Event("input", { bubbles: true })); }
    const sel = '#sheethost [data-act="save"]'; await doubleTap(q(T, sel), 60, () => q(T, sel)); row("Weigh › Save, double tap", b0, count(T), T.toast()); }
  // 8. the toast's Undo, double tap, after a Fed
  { const T = await fresh(); await T.openAnimal(S.ids[1]); const b0 = count(T); await C.act(T, "quickfeed", { id: S.ids[1] }, 200); const mid = count(T);
    await doubleTap(T.w.document.getElementById("toastact"), 80); row(`Fed (${mid.log} entries), then Undo double tap`, b0, count(T), T.toast()); }
  fs.writeFileSync(path.join(OUT, "dbl-cork.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
