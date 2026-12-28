// R7 part S (class: saves that change what wasn't touched). Edit Tank opened on records in shapes R6 didn't seed (a
// nameless equipment row or dose row, a water range with no key, a button word the form doesn't list, Added / Last dates
// in other shapes or in the future, a dose amount as text, words in archived / quarantine, plants and trips in odd shapes,
// founders as an object), then Save with nothing changed, then Save with one change (Water Change Every 5).
// Prints the toast and every stored field that changed. App by default; DASH=1 for the dashboard card.
// Run: REPO=<checkout> node repro/r7s-edittank-shapes.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/r11wS";
const { rig, tank, J } = require(path.join(REPO, "test/r6s-rig.js"));
const T = [
  tank("u-g1", "Nameless Gear", { equipmentList: [{ name: "Canister", kind: "canister", every: 30 }, { name: "   ", kind: "heater" }, { kind: "light", every: 7 }] }),
  tank("u-g2", "Odd Button", { equipmentList: [{ name: "Canister", kind: "canister", every: 30, act: "Polished" }, { name: "CO2", kind: "co2", every: 30, act: "Checked", act2: "Polished" }] }),
  tank("u-g3", "Odd Dates", { equipmentList: [{ name: "Canister", kind: "canister", every: 30, added: "abc" }, { name: "HOB", kind: "hob", every: 7, added: "12/01/2026" }, { name: "Light", kind: "light", every: 30, last: "2027-06-01" }] }),
  tank("u-g4", "Gear Every Words", { equipmentList: [{ name: "Canister", kind: "canister", every: "2 weeks" }, { name: "HOB", kind: "hob", every: 0 }, { name: "Sponge", kind: "sponge", every: "abc" }] }),
  tank("u-d1", "Odd Doses", { doses: [{ what: "Prime", amount: "2 mL", unit: "mL", every: 7 }, { what: "   ", amount: 1 }, { amount: 3, unit: "mL" }, { what: "Excel", amount: 1, unit: "mL", every: "weekly" }] }),
  tank("u-w1", "Odd Ranges", { waterParams: [{ k: "ph", lo: 6.5, hi: 7.5 }, { lo: 1, hi: 2 }, { k: "", hi: 5 }, { k: "ph2", name: "pH Probe", lo: "6,5", hi: "abc" }] }),
  tank("u-f1", "Flag Words", { archived: "no", quarantine: "abc", planned: 0 }),
  tank("u-f2", "Founders Object", { founders: { a: 1 }, startedNote: 12, stock: 5 }),
  tank("u-p1", "Odd Plants", { plants2: [{ name: "Java Fern" }, { name: "   " }, "Anubias", { id: "p3", name: "Moss", count: "lots" }] }),
  tank("u-a1", "Odd Trips", { away: [{ id: "a1", from: "abc", to: "12/26" }, { id: "a2", from: "2026-12-24", to: "2026-12-26" }] }),
  tank("u-s1", "Odd Seasons", { seasons: { wc: { on: [13, "abc"] }, "gear:canister": { alt: { m: [12], every: -3 } } }, equipmentList: [{ name: "Canister", kind: "canister", every: 30 }] }),
  tank("u-l1", "Dup Rows", { livestock: [{ name: "Otos", count: 3 }, { name: "otos", count: 2 }] }),
  tank("u-v1", "Volume Words", { volume: "about 75 gal", size: "", dimL: "24 in" }),
  tank("u-n1", "Food Number", { food: 12, notes: 5, line: 7, feedDays: "every other day" }),
];
(async () => {
  const DASH = !!process.env.DASH;
  const { h, editTank } = await rig({ "fishroom/tanks.json": J(T) }, !DASH);
  const out = [`# ${DASH ? "Dashboard card" : "Siphon app"}: Edit Tank on odd shapes`];
  for (const t of T) {
    let r0, r1;
    try { r0 = await editTank(t.uid); } catch (e) { r0 = { toast: "ERR " + e.message, changed: [], after: {} }; }
    const before = JSON.parse(t.description);
    out.push(`${t.summary} | no change: ${J(r0.toast)} | changed: ${r0.changed.length ? r0.changed.map((k) => `${k}: ${J(before[k])} → ${J(r0.after[k])}`).join("; ") : "(nothing)"}`);
    try {
      r1 = await editTank(t.uid, async (hh) => { const el = hh.R("#ed_wcDays") || hh.R("[data-ed='wcDays']") || hh.RA("input").find((x) => /wc/i.test(x.id)); if (el) { el.value = "5"; el.dispatchEvent(new hh.w.Event("input")); el.dispatchEvent(new hh.w.Event("change")); } });
    } catch (e) { r1 = { toast: "ERR " + e.message, changed: [], after: {} }; }
    const b1 = r0.after && Object.keys(r0.after).length ? r0.after : before;
    out.push(`   one change (Water Change Every 5): ${J(r1.toast)} | changed: ${r1.changed.length ? r1.changed.map((k) => `${k}: ${J(b1[k])} → ${J(r1.after[k])}`).join("; ") : "(nothing)"}`);
  }
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
