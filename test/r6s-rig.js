// R6 part S (Siphon + the Fish Room dashboard card): shared helpers for tests 3250-3262. Boots the app (or the dashboard
// card with layout: false), opens a form on a saved record, taps Save with nothing changed (or after one change) and says
// what the toast was and which stored fields changed.
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const diff = (b, a) => Object.keys({ ...a, ...b }).filter((k) => !["updated", "v", "fat"].includes(k) && J(a[k]) !== J(b[k]));
const tank = (uid, name, d) => mk(uid, name, { id: uid.replace(/^u-/, ""), name, group: "Fish", wcDays: 7, livestock: [], started: "2026-11-01", ...d });
async function rig(files, layout = true) {
  const h = await boot({ layout, files });
  const c = () => h.card();
  const rec = (list, uid) => (h.recs(list).find((x) => x.uid === uid) || {}).d;
  const type = (el, v) => { el.value = v; el.dispatchEvent(new h.w.Event("input")); el.dispatchEvent(new h.w.Event("change")); };
  // Edit Entry on a log entry of tank t (the ✏️ on its Log tab); fn(h) may change boxes before Save
  const editLog = async (uid, fn) => {
    const before = rec("log", uid);
    const t = c()._model().tanks.find((x) => x.id === before.tankId);
    Object.assign(c()._state, { open: t ? t.uid : null, ttab: "log", modal: null, editing: null, editLog: uid, editLogEid: "todo.fish_log", confirmDel: null }); await h.render();
    if (fn) await fn(h);
    h.$("toasttext").textContent = "";
    await h.tap("#lesave", 300);
    const after = rec("log", uid) || {};
    const r = { toast: h.toast().trim(), changed: diff(before, after), after };
    Object.assign(c()._state, { editLog: null }); await h.render();
    return r;
  };
  const editSup = async (uid, fn) => {
    const before = rec("supplies", uid);
    Object.assign(c()._state, { modal: "supply", supEdit: uid, open: null, editing: null }); await h.render();
    if (fn) await fn(h);
    h.$("toasttext").textContent = "";
    await h.tap("#spsave", 300);
    const after = rec("supplies", uid) || {};
    const r = { toast: h.toast().trim(), changed: diff(before, after), after };
    Object.assign(c()._state, { modal: null, supEdit: null }); await h.render();
    return r;
  };
  const editRg = async (uid, fn) => {
    const before = rec("supplies", uid);
    c()._rgOpen(uid); await h.tick(80);
    if (fn) await fn(h);
    h.$("toasttext").textContent = "";
    await h.tap("#rgsave", 300);
    const after = rec("supplies", uid) || {};
    const r = { toast: h.toast().trim(), changed: diff(before, after), after };
    Object.assign(c()._state, { modal: null, rgEdit: null }); await h.render();
    return r;
  };
  const editTank = async (uid, fn) => {
    const before = rec("tanks", uid);
    Object.assign(c()._state, { open: uid, editing: uid, modal: null }); await h.render();
    if (fn) await fn(h);
    h.$("toasttext").textContent = "";
    await h.tap("#edsave", 400);
    const after = rec("tanks", uid) || {};
    const r = { toast: h.toast().trim(), changed: diff(before, after), after };
    Object.assign(c()._state, { open: null, editing: null }); await h.render();
    return r;
  };
  return { h, c, rec, type, editLog, editSup, editRg, editTank };
}
module.exports = { rig, mk, tank, J };
