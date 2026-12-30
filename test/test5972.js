// test5972 (Leaflitter seller sim D13/D60, Stephen Dec 30 2026): the Available List keeps one breeding group per line (species
// + morph) across all its bins, not 20 in every bin, so a line split into starter bins stays sellable; a bin switched to Sale
// Stock in Edit Bin keeps nothing back; a typed Ready is the keeper's (only more than the bins hold is refused); claims work
// on split starter bins; a line left off the list stays off next time.
const { app, tick, check, done } = require("./d9leaf.js");
const SEED = { tanks: [
  { summary: "Milkback", d: { id: "m1", added: "2026-12-01", count: 20 } },
  { summary: "Milkback #2", d: { id: "m2", added: "2026-12-01", count: 20 } },
  { summary: "Milkback #3", d: { id: "m3", added: "2026-12-01", count: 20 } },
  { summary: "Bolivari", d: { id: "b1", added: "2026-12-01", count: 25 } },
  { summary: "Bolivari #2", d: { id: "b2", added: "2026-12-01", count: 20, saleStock: true } },
  { summary: "Bolivari #3", d: { id: "b3", added: "2026-12-01", count: 20, saleStock: true } },
] };
(async () => {
  const a = await app({ freeColonies: 99 });
  const C = a.card, s = C._state, S = a.w.ARC.ISOSELL;
  await a.seed(SEED);
  const line = (n) => S.lines(C, C._model()).find((x) => x.line === n);
  check(line("Milkback").ready === 4, `Milkback: 60 in 3 bins keeps 20 once → 4 Ready (was 0) (${line("Milkback").ready})`);
  check(line("Bolivari").ready === 4, `Bolivari: 40 Sale Stock + (25 − 20) → 4 Ready (${line("Bolivari").ready})`);
  // a typed Ready over the reserve is the keeper's; more than the bins hold is refused
  let copied = []; a.w.navigator.clipboard = { writeText: async (t) => { copied.push(t); } };
  const idx = (n) => S.rowsNow(C, C._model()).findIndex((x) => x.line === n);
  const openAv = async () => { await a.closeAll(); S.go(C, "avail", { isoAvail: null }); await tick(150); };
  await openAv();
  check(/Each line keeps 20 \(or a starter's worth\) to breed across its bins, and a Sale Stock bin keeps none/.test(a.$("#isotoolov").textContent), "the sheet says how the reserve works");
  check(/All Sale Stock|2 Sale Stock Bins/.test(a.$$("#isotoolov .isosell-av").find((el) => /Bolivari/.test(el.textContent)).textContent), "Bolivari's line names its Sale Stock bins");
  a.type(`[data-avready="${idx("Milkback")}"]`, "6"); await tick(40); await a.click("#av_copy", 300);
  check(/✅ Copied/.test(a.toast()) && /Milkback · 10 ct · Ask · 6 Ready/.test(copied.slice(-1)[0] || ""), `a typed Ready 6 is allowed (${a.toast()})`);
  await openAv(); a.type(`[data-avready="${idx("Milkback")}"]`, "7"); await tick(40); await a.click("#av_copy", 300);
  check(/⚠️ Milkback: Ready Can Be At Most 6: The Bins Hold About 60/.test(a.toast()), `more than the bins hold is refused (${a.toast()})`);
  // a line left off stays off when the sheet opens again
  await openAv(); const i0 = idx("Bolivari"); a.$(`[data-avon="${i0}"]`).checked = false; a.$(`[data-avon="${i0}"]`).dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(80);
  await a.closeAll(); s.isoTool = null; s.isoAvail = null; C._render(); await openAv();
  check(!a.$(`[data-avon="${idx("Bolivari")}"]`).checked && a.$(`[data-avon="${idx("Milkback")}"]`).checked, "Bolivari stays off, Milkback on");
  a.$(`[data-avon="${idx("Bolivari")}"]`).checked = true; a.$(`[data-avon="${idx("Bolivari")}"]`).dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(80);
  await a.closeAll(); s.isoTool = null; s.isoAvail = null; C._render(); await openAv();
  check(a.$(`[data-avon="${idx("Bolivari")}"]`).checked, "ticked again, it stays on");
  // a claim on the split starter bins (Pro in this build)
  await a.closeAll(); S.go(C, "claims", { isoClaimLine: "Milkback", isoClaimF: null }); await tick(120);
  a.type("#cl_who", "Jordan"); a.type("#cl_n", "3"); await a.click("#cl_add", 200);
  check(S.claimsAll().length === 1 && S.claimsAll()[0].what === "Milkback" && /🔖 Claimed: Jordan · 3 × Milkback/.test(a.toast()), `a claim on Milkback's split bins (${a.toast()})`);
  check(line("Milkback").ready === 1, `3 claimed come off Ready (${line("Milkback").ready})`);
  // Edit Bin: Sale Stock on, with its toast; the list follows
  await a.open("Bolivari"); await a.click("#editbtn", 100);
  const box = a.$("#ed_salestock");
  check(box && !box.checked && /Sale Stock \(Keep No Breeding Group\)/.test(box.closest("label").textContent), "Edit Bin has a Sale Stock switch");
  box.checked = true; await a.click("#edsave", 300);
  check(a.bin("Bolivari").d.saleStock === true && /✅ Saved: Bolivari · Sale Stock On/.test(a.toast()), `saved (${a.toast()})`);
  check(line("Bolivari").ready === 6, `Bolivari, every bin Sale Stock: 65 → 6 Ready (${line("Bolivari").ready})`);
  done("test5972");
})().catch((e) => { console.error(e); process.exit(1); });
