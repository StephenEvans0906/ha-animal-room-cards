// Extra helpers for N1R: add / remove log records from outside the card (another device, voice, a sync) in either boot.
const H = require("./h.js");
async function setList(h, name, arr) {
  if (h.st) { h.st.lists[name] = arr; await h.st.saveList(name); h.local.notify(); await H.tick(120); return; }
  const L = h.lists()[name];
  for (const x of L.slice()) if (!arr.some((y) => y.uid === x.uid)) await h.hass.callService("todo", "remove_item", { entity_id: `todo.fish_${name}`, item: x.uid });
  for (const y of arr) if (!L.some((x) => x.uid === y.uid)) { h.lists()[name].push({ ...y }); h.lists()[name] = h.lists()[name].slice(); }
  // a no-op update pushes the lists to the card
  const any = h.lists()[name][0]; if (any) await h.hass.callService("todo", "update_item", { entity_id: `todo.fish_${name}`, item: any.uid });
  await H.tick(120);
}
async function addLog(h, rec) { await setList(h, "log", [...h.lists().log, rec]); }
async function dropLog(h, pred) { await setList(h, "log", h.lists().log.filter((x) => !pred(H.P(x.description), x))); }
const tankM = (h, name) => h.card._model().tanks.find((x) => x.name === name);
module.exports = { setList, addLog, dropLog, tankM };
