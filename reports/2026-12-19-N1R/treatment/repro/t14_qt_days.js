// N1R: quarantine for rows added by hand in Edit Tank (qSince), its stability over days, rename, re-add, count edit,
// a row added before the switch, both in one save; Quarantine Days 0 / 00 / -1 / 1.5 / blank / huge; Treatment Days in
// the Log form and Edit Entry (0, blank, a type change into Treatment with no Days); a sync where the dashboard's
// newer tank record wins (does the phone's qSince row survive); counts never change.
// Run: TZ=America/Phoenix BOOT=app node t14_qt_days.js   (BOOT=dash)
const H = require("./h.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
const noon = (d) => (dash ? Date.parse(d + "T19:00:00Z") : H.localMs(d + "T12:00:00"));
(async () => {
  const T = "2026-12-19"; H.setNow(noon(T));
  const h = await boot({ tanks: [H.tk("qt", { quarantine: true, qDays: 28 }), H.tk("plain"), H.tk("main")], log: [H.lg("qt", "added", H.addD(T, -40), { what: "Neon", count: 10 })] });
  const modal = () => h.txt(h.modal());
  const rowLine = (n) => { const m = modal(); const i = m.indexOf(n); return i < 0 ? "" : m.slice(i, i + 70); };
  const addRow = async (name, count) => {
    h.R.querySelector('[data-addrow="ls"]').click(); await H.tick();
    const r = [...h.R.querySelectorAll('#rows_ls .erow[data-row="ls"]')].pop();
    r.querySelector(".r-name").value = name; r.querySelector(".r-name").dispatchEvent(new h.w.Event("input", { bubbles: true }));
    r.querySelector(".r-count").value = count; r.querySelector(".r-count").dispatchEvent(new h.w.Event("input", { bubbles: true }));
  };
  const rowEl = (name) => [...h.R.querySelectorAll('#rows_ls .erow[data-row="ls"]')].find((r) => r.querySelector(".r-name").value === name);
  const lsRec = (tank) => h.tankRec(tank).livestock;
  // ---- A. Edit Tank adds Pleco in the QT ----
  await h.open("Qt"); h.$("editbtn").click(); await H.tick();
  await addRow("Pleco", "2"); h.$("edsave").click(); await H.tick(300);
  const pl = lsRec("Qt").find((x) => x.name === "Pleco");
  check("A. row added in Edit Tank stores qSince = today", pl && pl.qSince === T, J(pl));
  check("A. shows Clear On today+28", rowLine("Pleco").includes(`Clear On ${H.pr(H.addD(T, 28))}`), rowLine("Pleco"));
  await h.close();
  // ---- B. two days later: the clear date stays put ----
  H.setNow(noon(H.addD(T, 2))); if (h.st) h.local.notify(); else h.card.hass = { ...h.hass }; await H.tick(80);
  await h.open("Qt");
  check("B. two days later Clear On is still today+28 (not restarted)", rowLine("Pleco").includes(`Clear On ${H.pr(H.addD(T, 28))}`), rowLine("Pleco"));
  // ---- C. rename Pleco -> Bristlenose; D. change its count by hand ----
  h.$("editbtn").click(); await H.tick();
  const pe = rowEl("Pleco"); pe.querySelector(".r-name").value = "Bristlenose"; pe.querySelector(".r-name").dispatchEvent(new h.w.Event("input", { bubbles: true }));
  pe.querySelector(".r-count").value = "3"; pe.querySelector(".r-count").dispatchEvent(new h.w.Event("input", { bubbles: true }));
  h.$("edsave").click(); await H.tick(300);
  const br = lsRec("Qt").find((x) => x.name === "Bristlenose");
  check("C/D. rename + count change keeps qSince (clear date unchanged)", br && br.qSince === T && rowLine("Bristlenose").includes(`Clear On ${H.pr(H.addD(T, 28))}`), J(br) + " · " + rowLine("Bristlenose"));
  check("C/D. count is 3 as typed", br && br.count === 3, J(br));
  // ---- E. remove it, then add 'Bristlenose' again by hand: new qSince (today) ----
  h.$("editbtn").click(); await H.tick();
  const be = rowEl("Bristlenose"); (be.querySelector("[data-rowx], .rowx, button[aria-label^=Remove]") || {}).click?.(); await H.tick();
  h.$("edsave").click(); await H.tick(300);
  h.$("editbtn").click(); await H.tick(); await addRow("Bristlenose", "1"); h.$("edsave").click(); await H.tick(300);
  const br2 = lsRec("Qt").filter((x) => x.name === "Bristlenose" && !x.gone);
  check("E. removed then re-added by hand: one row, qSince the new day", br2.length === 1 && br2[0].qSince === H.addD(T, 2), J(lsRec("Qt")));
  await h.close();
  // ---- F. a row added by hand in a tank that is NOT a QT, then the tank switched to QT ----
  await h.open("Plain"); h.$("editbtn").click(); await H.tick(); await addRow("Otto", "2"); h.$("edsave").click(); await H.tick(300);
  check("F. not a QT: no qSince stored", !("qSince" in (lsRec("Plain").find((x) => x.name === "Otto") || {})), J(lsRec("Plain")));
  h.$("editbtn").click(); await H.tick(); h.$("ed_quarantine").checked = true; await addRow("Cory", "4"); h.$("edsave").click(); await H.tick(300);
  check("F. switched on + row added in the same save: Cory gets qSince", (lsRec("Plain").find((x) => x.name === "Cory") || {}).qSince === H.addD(T, 2), J(lsRec("Plain")));
  check("F. Otto (added by hand before the switch, no Added entry): what does it show?", true, rowLine("Otto"));
  check("F. Neon of Plain (no Added entry ever): what does it show?", true, rowLine("Neon"));
  await h.close();
  // ---- G. Quarantine Days values ----
  const tryQ = async (v) => { await h.open("Qt"); h.$("editbtn").click(); await H.tick(); h.set("ed_qDays", v); h.$("edsave").click(); await H.tick(250); const r = { toast: h.last(), stored: h.tankRec("Qt").qDays }; await h.close(); return r; };
  for (const [v, ok] of [["0", false], ["00", false], ["-1", false], ["1.5", false], ["abc", false], ["4000", false], ["1", true], ["", true], ["3650", true]]) {
    const r = await tryQ(v);
    check(`G. Quarantine Days "${v}" ${ok ? "saved" : "refused"}`, ok ? r.toast.startsWith("✅") : r.toast.startsWith("⚠️"), J(r));
  }
  // Quarantine Days 0 typed while switching the tank OFF
  { await h.open("Main"); h.$("editbtn").click(); await H.tick(); const box = h.$("ed_qDays"); const vis = box ? !box.closest("[hidden]") && box.offsetParent !== undefined : false;
    if (box) { h.set("ed_qDays", "0"); h.$("ed_quarantine").checked = false; h.$("edsave").click(); await H.tick(250); }
    check("G. non-QT tank, Quarantine Days box typed 0, switch off: result", true, `box present ${!!box}; toast ${h.last()}`); await h.close(); }
  // ---- H. Treatment Days: Log form and Edit Entry ----
  await h.open("Main");
  for (const v of ["0", "", "-2"]) {
    h.set("ev", "treat", "change"); await H.tick(); h.set("f_what", "Paraguard"); if (h.$("f_days")) h.set("f_days", v);
    const n0 = h.logs().length; h.$("logbtn").click(); await H.tick(250);
    check(`H. Log form Treatment Days "${v}" refused`, h.last().startsWith("⚠️") && h.logs().length === n0, h.last());
  }
  // a Note changed into a Treatment in Edit Entry with no Days
  await h.close();
  const noteRec = H.lg("main", "note", H.addD(T, 2), { note: "meds" }); h.lists().log.push(noteRec);
  if (h.st) { h.st.lists.log = h.lists().log.slice(); await h.st.saveList("log"); h.local.notify(); } else { h.lists().log = h.lists().log.slice(); await h.hass.callService("todo", "update_item", { entity_id: "todo.fish_log", item: noteRec.uid }); }
  await H.tick(120); await h.open("Main");
  const e = [...h.R.querySelectorAll("[data-editlog]")].find((x) => x.dataset.editlog === noteRec.uid);
  e.click(); await H.tick(); h.set("le_type", "treat", "change"); await H.tick();
  if (h.$("le_what")) h.set("le_what", "Paraguard");
  if (h.$("le_days")) h.set("le_days", "");
  h.$("lesave").click(); await H.tick(300);
  const nr = H.P(h.lists().log.find((x) => x.uid === noteRec.uid || H.P(x.description).id === H.P(noteRec.description).id).description);
  check("H. Edit Entry: Note -> Treatment with Days blank is refused (or Days set)", h.last().startsWith("⚠️") || nr.type !== "treat" || +nr.days >= 1, `${h.last()} · stored ${J({ type: nr.type, what: nr.what, days: nr.days })} · box: ${h.txt(h.R.querySelector(".treat"))}`);
  await h.close();
  // ---- counts ----
  check("counts: Qt Neon 10, Main Neon 10", lsRec("Qt").find((x) => x.name === "Neon").count === 10 && lsRec("Main").find((x) => x.name === "Neon").count === 10, J({ qt: lsRec("Qt"), main: lsRec("Main") }));
  // ---- I. sync (app only): HA's newer Qt record without the hand-added row; does the phone's row (with qSince) survive? ----
  if (h.st) {
    const Sync = require(require("path").join(H.REPO, "app/www/sync.js"));
    const phone = JSON.parse(JSON.stringify(h.st.lists));
    const qtP = phone.tanks.find((x) => x.summary === "Qt"), dP = H.P(qtP.description);
    const dH = { ...dP, livestock: dP.livestock.filter((x) => x.name !== "Bristlenose"), notes: "dash edit", updated: (dP.updated || 0) + 5000 };
    const baseQt = { ...qtP, description: J({ ...dP, livestock: dH.livestock }) };
    const ha = { tanks: phone.tanks.map((x) => (x === qtP ? { ...qtP, uid: "h-qt", description: J(dH) } : { ...x, uid: "h-" + x.uid })), log: phone.log.map((x) => ({ ...x, uid: "h-" + x.uid })), supplies: [], deleted: [] };
    const base = { lists: { tanks: phone.tanks.map((x) => (x === qtP ? baseQt : x)), log: phone.log, supplies: [] } };
    const plan = Sync.planSync({ phone, ha, base, now: Date.now() });
    const op = plan.phoneOps.concat(plan.haOps).filter((o) => o.list === "tanks" && o.description && /Qt|qt/.test(o.rename || o.summary || "")).map((o) => H.P(o.description));
    const got = op.map((d) => (d.livestock || []).find((x) => x.name === "Bristlenose")).filter(Boolean);
    check("I. sync, HA's tank record newer: the phone's hand-added row keeps qSince", got.length > 0 && got.every((x) => x.qSince === H.addD(T, 2)), J(op.map((d) => ({ notes: d.notes, ls: d.livestock }))));
  }
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
