// Day 0 setup through the UI, like a new user after their first hour. Exports setup(h, log).
const { set, setEl, click, clickSel, byText, openTank, closeAll, T, tick } = require("./h.js");
async function act(h, log, name, fn, wait = 250) {
  const b = h.toasts.length; let err = null;
  try { await fn(); } catch (e) { err = e; }
  await tick(wait);
  const said = h.toasts.slice(b);
  log(`• ${name}${err ? `  !! ERROR ${err.message}` : ""}${said.length ? "  → " + said.join(" / ") : "  (no toast)"}`);
  return said;
}
async function addRow(h, kind) { clickSel(h, `[data-addrow="${kind}"]`); await tick(); const rows = h.R().querySelectorAll(`#rows_${kind} .erow`); return rows[rows.length - 1]; }
async function addPlant(h, name, cells, tags) {
  click(h, "pl_add"); await tick();
  set(h, "pl_name", name);
  for (const c of cells) { clickSel(h, `[data-plcell="${c}"]`); await tick(20); }
  for (const t of tags) { clickSel(h, `[data-pltag="${t}"]`); await tick(20); }
  click(h, "pl_done"); await tick();
}
async function setup(h, log, D0) {
  await act(h, log, "Add Your First Tank", () => click(h, "firsttank"), 100);
  log("   Started box on a new tank: " + JSON.stringify(h.$("ed_started") && h.$("ed_started").value));
  await act(h, log, "Planted 20: name, 🔔 Remind Me Every 7 Days, Test Every 3, Planted (CO2) preset, Feed Every 1, Neon Tetra 10, Easy Green 2 mL every 2 days, 2 plants, Save", async () => {
    set(h, "ed_name", "Planted 20");
    click(h, "wcq7"); await tick();
    log("   after 🔔 7: wcDays box = " + JSON.stringify(h.$("ed_wcDays").value));
    set(h, "ed_testDays", "3");
    set(h, "ed_waterPreset", "planted", "change"); await tick();
    set(h, "ed_feedDays", "1"); set(h, "ed_food", "Flakes");
    let r = await addRow(h, "ls"); setEl(h, r.querySelector(".r-name"), "Neon Tetra"); setEl(h, r.querySelector(".r-count"), "10");
    r = await addRow(h, "dose"); setEl(h, r.querySelector(".r-name"), "Easy Green"); setEl(h, r.querySelector(".r-amt"), "2"); const u = r.querySelector(".r-unit"); setEl(h, u, [...u.options].find((o) => /^ml$/i.test(o.value)).value); setEl(h, r.querySelector(".r-every"), "2");
    await addPlant(h, "Rotala", ["bl", "bc"], []);
    await addPlant(h, "Java Fern", [], ["wood"]);
    click(h, "edsave");
  }, 500);
  await act(h, log, "Shrimp 10: Shrimp group, WC every 7, Neocaridina preset, Feed Every 2, Cherry Shrimp 25, Save", async () => {
    click(h, "addtankbtn"); await tick();
    set(h, "ed_name", "Shrimp 10"); set(h, "ed_group", "Shrimp", "change"); set(h, "ed_wcDays", "7");
    const o = [...h.$("ed_waterPreset").options].find((x) => /Neocaridina/.test(x.textContent)); set(h, "ed_waterPreset", o.value, "change"); await tick();
    set(h, "ed_feedDays", "2");
    const r = await addRow(h, "ls"); setEl(h, r.querySelector(".r-name"), "Cherry Shrimp"); setEl(h, r.querySelector(".r-count"), "25");
    click(h, "edsave");
  }, 500);
  await act(h, log, "QT 10: Quarantine Tank, Quarantine Days 10, Started 3 days ago, WC every 3, Harlequin Rasbora 8 paid $24, Save", async () => {
    click(h, "addtankbtn"); await tick();
    set(h, "ed_name", "QT 10"); set(h, "ed_wcDays", "3");
    const q = h.$("ed_quarantine"); q.checked = true; q.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick();
    set(h, "ed_qDays", "10"); set(h, "ed_started", D0.minus3, "change");
    const r = await addRow(h, "ls"); setEl(h, r.querySelector(".r-name"), "Harlequin Rasbora"); setEl(h, r.querySelector(".r-count"), "8"); setEl(h, r.querySelector(".r-paid"), "24");
    click(h, "edsave");
  }, 500);
  await act(h, log, "QT 10: 💊 Treat, Paraguard, 5 Days, 5 mL, Log", async () => {
    await openTank(h, "QT 10"); clickSel(h, "[data-treat]"); await tick();
    log("   treat form labels: " + [...h.R().querySelectorAll(".lf")].map((x) => T(x).slice(0, 40)).join(" | "));
    set(h, "f_what", "Paraguard"); set(h, "f_days", "5"); set(h, "f_amount", "5"); const u = h.$("f_unit"); setEl(h, u, [...u.options].find((o) => /^ml$/i.test(o.value)).value);
    click(h, "logbtn");
  }, 400);
  await act(h, log, "Planted 20: 📊 Test, Nitrate 10, pH 6.8, Ammonia 0, Log", async () => {
    await openTank(h, "Planted 20"); clickSel(h, "[data-test]"); await tick();
    set(h, "f_p_no3", "10"); set(h, "f_p_ph", "6.8"); set(h, "f_p_nh3", "0"); click(h, "logbtn");
  }, 400);
  await closeAll(h);
  await act(h, log, "Settings → Turn On Phone Reminders", async () => { click(h, "dataopen", h.w.document); await tick(200); click(h, "remtoggle", h.w.document); }, 800);
  log("   remstatus: " + T(h.$a("remstatus")));
  await act(h, log, "Back to the tanks", async () => { click(h, "back", h.w.document); }, 100);
}
module.exports = { setup, act };
