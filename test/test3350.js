// R7 finding 4 (Siphon + the Fish Room card): Edit Tank's no-change save keeps shapes the Home Assistant chat or a hand
// edit wrote: a dose amount "2 mL" and every "weekly", nameless dose rows, a custom water range key "ph2" (its readings
// stay with it) and key-less range rows, gear button words the list doesn't have and Added dates in other shapes, plant
// rows with no id, quarantine "abc", and two livestock rows "Otos" / "otos" (no longer a reason to refuse every save).
// One change writes only that field; a box changed in a row writes that box and keeps the row's other saved values.
const assert = require("assert");
const { rig, tank, J } = require("./r6s-rig.js");
const T = [
  tank("u-g2", "Odd Button", { equipmentList: [{ name: "Canister", kind: "canister", every: 30, act: "Polished" }, { name: "CO2", kind: "co2", every: 30, act: "Checked", act2: "Polished" }] }),
  tank("u-g3", "Odd Dates", { equipmentList: [{ name: "Canister", kind: "canister", every: 30, added: "abc" }, { name: "HOB", kind: "hob", every: 7, added: "12/01/2026" }] }),
  tank("u-d1", "Odd Doses", { doses: [{ what: "Prime", amount: "2 mL", unit: "mL", every: 7 }, { what: "   ", amount: 1 }, { amount: 3, unit: "mL" }, { what: "Excel", amount: 1, unit: "mL", every: "weekly" }] }),
  tank("u-w1", "Odd Ranges", { waterParams: [{ k: "ph", lo: 6.5, hi: 7.5 }, { lo: 1, hi: 2 }, { k: "", hi: 5 }, { k: "ph2", name: "pH Probe", lo: "6,5", hi: "abc" }] }),
  tank("u-f1", "Flag Words", { quarantine: "abc", qDays: "14 days" }),
  tank("u-p1", "Odd Plants", { plants2: [{ name: "Java Fern" }, { name: "   " }, "Anubias", { id: "p3", name: "Moss", count: "lots" }] }),
  tank("u-l1", "Dup Rows", { livestock: [{ name: "Otos", count: 3 }, { name: "otos", count: 2 }] }),
];
const setWc = (hh) => { const el = hh.R("#ed_wcDays"); el.value = "5"; el.dispatchEvent(new hh.w.Event("input")); };
(async () => {
  for (const app of [true, false]) {
    const { h, editTank, rec } = await rig({ "fishroom/tanks.json": J(T) }, app);
    const tag = app ? "app" : "dashboard";
    for (const t of T) {
      const r0 = await editTank(t.uid);
      assert.strictEqual(r0.toast, "No Changes", `${tag} ${t.summary}: ${r0.toast} ${J(r0.changed)}`);
      const before = rec("tanks", t.uid);
      const r1 = await editTank(t.uid, setWc);
      assert.deepStrictEqual(r1.changed, ["wcDays"], `${tag} ${t.summary}: one change writes only it (${J(r1.changed)})`);
      for (const k of ["doses", "waterParams", "equipmentList", "plants2", "livestock", "quarantine", "qDays"]) assert.strictEqual(J(r1.after[k]), J(before[k]), `${tag} ${t.summary} ${k} kept`);
    }
    // a changed product name: the row's untouched amount and every stay as saved; a typed amount is read
    const d = await editTank("u-d1", (hh) => { const n = hh.RA('[data-row="dose"] .r-name')[0]; n.value = "Seachem Prime"; n.dispatchEvent(new hh.w.Event("input")); });
    assert.ok(/^✅/.test(d.toast), `${tag} ${d.toast}`);
    assert.strictEqual(J(d.after.doses[0]), J({ what: "Seachem Prime", amount: "2 mL", unit: "mL", every: 7 }), `${tag} ${J(d.after.doses)}`);
    assert.strictEqual(d.after.doses.length, 4, `${tag} nameless dose rows kept`);
    const d2 = await editTank("u-d1", (hh) => { const a = hh.RA('[data-row="dose"] .r-amt')[1]; assert.strictEqual(a.value, "1"); a.value = "4"; a.dispatchEvent(new hh.w.Event("input")); });
    assert.strictEqual(J(d2.after.doses[3]), J({ what: "Excel", amount: 4, unit: "mL", every: "weekly" }), `${tag} ${J(d2.after.doses)}`);
    // the custom range is drawn with its saved name; a typed Max keeps its key
    const w = await editTank("u-w1", (hh) => { const hi = hh.RA('[data-row="wp"] .r-hi')[1]; hi.value = "8"; hi.dispatchEvent(new hh.w.Event("input")); });
    assert.strictEqual(J(w.after.waterParams), J([{ k: "ph", lo: 6.5, hi: 7.5 }, { lo: 1, hi: 2 }, { k: "", hi: 5 }, { k: "ph2", name: "pH Probe", lo: "6,5", hi: 8 }]), `${tag} (its unit box left as drawn: no unit added, R8) ${J(w.after.waterParams)}`);
    // the duplicate rows from the chat: a new duplicate typed here is still refused
    const dup = await editTank("u-l1", (hh) => { const n = hh.RA('[data-row="ls"] .r-name')[0]; n.value = "OTOS"; n.dispatchEvent(new hh.w.Event("input")); });
    assert.ok(/in the livestock list twice/.test(dup.toast), `${tag} ${dup.toast}`);
    h.w.close();
  }
  console.log("test3350 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
