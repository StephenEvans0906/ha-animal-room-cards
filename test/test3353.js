// R7 findings 25 and 26 (Siphon + the Fish Room card, no-change saves): Edit Entry from Search on an entry whose tank is
// gone keeps its tank (offered as "Tank Not Found (<id>)") and says "No Changes"; Automatic Doses on a pump line saved in
// lower case ("easy green") says "No Changes" and starts no new version, while a real change still does.
const assert = require("assert");
const { rig, mk, tank, J } = require("./r6s-rig.js");
const T = [tank("u-t1", "Reef 20", { id: "t1", volume: 20 }), tank("u-a1", "Lower Case", { autoDoses: [{ id: "ad1", sid: "ad1", what: "easy green", ml: 2, per: 1, wd: null, from: "2026-12-01" }] })];
const LOG = [mk("gone", "x", { id: "gone", tankId: "deleted-tank", sortKey: Date.parse("2026-12-10"), date: "2026-12-10", type: "wc", pct: 30 })];
(async () => {
  for (const app of [true, false]) {
    const tag = app ? "app" : "dashboard";
    const { h, c, rec } = await rig({ "fishroom/tanks.json": J(T), "fishroom/log.json": J(LOG) }, app);
    Object.assign(c()._state, { open: null, modal: "search", editLog: "gone", editLogEid: "todo.fish_log", fromSearch: true }); await h.render();
    const sel = h.R("#le_tankId");
    assert.strictEqual(sel.value, "deleted-tank", tag);
    assert.strictEqual(sel.selectedOptions[0].textContent, "Tank Not Found (deleted-tank)", tag);
    h.$("toasttext").textContent = ""; await h.tap("#lesave", 300);
    assert.strictEqual(h.toast().trim(), "No Changes", tag);
    assert.strictEqual(rec("log", "gone").tankId, "deleted-tank", tag);
    Object.assign(c()._state, { editLog: null, modal: null }); await h.render();
    const ad = async (fn) => {
      Object.assign(c()._state, { open: "u-a1", modal: "autodose", adEdit: "ad1", editing: null }); await h.render();
      if (fn) fn(h);
      h.$("toasttext").textContent = ""; await h.tap("#adsave", 300);
      const r = { toast: h.toast().trim(), after: rec("tanks", "u-a1").autoDoses };
      Object.assign(c()._state, { open: null, modal: null, adEdit: null }); await h.render();
      return r;
    };
    let r = await ad();
    assert.strictEqual(r.toast, "No Changes", `${tag} ${r.toast}`);
    assert.strictEqual(J(r.after), J([{ id: "ad1", sid: "ad1", what: "easy green", ml: 2, per: 1, wd: null, from: "2026-12-01" }]), tag);
    r = await ad((hh) => { const el = hh.R("#ad_ml"); el.value = "3"; el.dispatchEvent(new hh.w.Event("input")); });
    assert.ok(/^✅ Changed Automatic Dose: Easy Green · 3 mL/.test(r.toast), `${tag} ${r.toast}`);
    assert.strictEqual(r.after[1].what, "easy green", `${tag} the untouched name stays as saved`);
    assert.strictEqual(r.after.length, 2, tag);
    h.w.close();
  }
  console.log("test3353 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
