// Leaflitter: ‹ Back on a second step (Stephen, Dec 30 2026: Log, then a kind by mistake, had no way back to the Log
// choices). The Log sheet's Note (the colony's History form), Sale, Purchase and Count Estimate each get a ‹ Back at the
// top left; it and Android Back go back to the Log sheet for that colony, nothing saved; typing asks first.
const { app, check, done } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  const s = a.card._state, n0 = a.logs().length;
  const open = async (bin, k) => { await a.click("#isofab", 100); await a.click(`[data-ltpick="${bin}"]`, 50); await a.click(`[data-ltkind="${k}"]`, 200); };
  const picked = () => { const b = a.$('[data-ltpick][aria-checked="true"]'); return b && b.dataset.ltpick; };
  // 1. Note: the colony's History form, ‹ Back before What Happened
  await open("Cow", "note");
  check(s.open === "Cow" && !a.$("#isosheetov"), "Note opens Cow's form");
  const b = a.$("#ltback");
  check(b && b.textContent.trim() === "‹ Back" && b.getAttribute("aria-label") === "Back To Log", "‹ Back on the form");
  check(b && (b.compareDocumentPosition(a.$("#ov #ev")) & 4), "‹ Back comes before What Happened");
  await a.click("#ltback", 100);
  check(a.$("#isosheetov") && picked() === "Cow" && !s.open, `back to the Log sheet for Cow (${picked()}, open ${s.open})`);
  check(a.toast() === "Nothing Saved" && a.logs().length === n0, `nothing saved (${a.toast()})`);
  // 2. typed: asks first, then discards
  await a.click('[data-ltkind="note"]', 200);
  const note = a.$("#ov #fnote"); note.value = "molting"; note.dispatchEvent(new a.w.Event("input", { bubbles: true }));
  await a.click("#ltback", 100);
  check(/Not saved yet/.test(a.toast()) && !a.$("#isosheetov") && s.open === "Cow", `typed: asks first (${a.toast()})`);
  await a.click("#ltback", 100);
  check(a.$("#isosheetov") && a.toast() === "Discarded Changes" && a.logs().length === n0, `second tap discards (${a.toast()})`);
  // 3. Android Back on the step: the Log sheet, then closed
  await a.click('[data-ltkind="note"]', 200);
  await a.back(); check(a.$("#isosheetov") && picked() === "Cow", "Android Back: back to the Log sheet");
  await a.back(); check(!a.$("#isosheetov"), "then the sheet closes");
  // 4. Sale and Purchase: ‹ Back first in their head
  await open("Cow", "sale");
  const sb = a.$("#ltback"); check(s.modal === "sale" && sb && sb.closest(".mhead") && sb.parentNode.firstElementChild === sb, "‹ Back top left on Sale");
  await a.click("#ltback", 100); check(a.$("#isosheetov") && !s.modal, "Sale: back to the Log sheet");
  await a.click('[data-ltpick="Orange"]', 50); await a.click('[data-ltkind="buy"]', 200);
  check(s.modal === "buy" && a.$("#ltback"), "‹ Back on Purchase");
  await a.back(); check(a.$("#isosheetov") && picked() === "Orange", "Purchase: Android Back goes back to the Log sheet");
  await a.back();
  // Count Estimate: ‹ Back in its head; a tally is typing (asks first)
  await open("Zebra", "est");
  check(s.isoEst && a.$("#ltback") && a.$("#ltback").closest(".mhead"), "‹ Back on Count Estimate");
  await a.click("#estplus", 50); await a.click("#ltback", 100);
  check(/Not saved yet/.test(a.toast()) && s.isoEst, `a tally asks first (${a.toast()})`);
  await a.click("#ltback", 100); check(a.$("#isosheetov") && !s.isoEst && picked() === "Zebra", "then back to the Log sheet");
  await a.back();
  // 5. a quick button saved on the step's page: no ‹ Back after, Back closes the page as before
  await open("Cow", "note");
  const q = a.$("#ov [data-q]");
  if (q) { await a.click(q, 250); check(a.logs().length > n0 && !a.$("#ltback"), `saved: no ‹ Back (${a.toast()})`); await a.back(); check(!s.open, "Back then closes the colony page"); }
  else console.log("  (no quick button on the form)");
  // 6. the colony's own History tab (not from the sheet) has none
  s.ltFrom = null; s.open = "Cow"; s.isoDtab = "log"; s.isoDtabFor = "Cow"; a.card._render(); await new Promise((r) => setTimeout(r, 50));
  check(!a.$("#ltback"), "no ‹ Back on a form not opened from the Log sheet");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
