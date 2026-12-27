// R10 blocker 3 on the dashboard card (Home Assistant lists, IsoScripts as script.isopod_log): a Note-only Edit Entry save on
// " Sold ", "Bought ", an empty or missing Event, and a Bin "Dairy Cow " changes only the note, and Dairy Cow's count stays.
// shared.js compares a select's box with the stored value both trimmed (all three cards share it).
const { JSDOM } = require("jsdom");
const { tick, check, done, read } = require("./iso-boot.js");
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const E = (id, extra) => ({ type: "event", id, date: "2026-12-20", sortKey: Date.parse("2026-12-20T12:00:00Z"), species: "Dairy Cow", ...extra });
const SHAPES = [
  E("s1", { event: " Sold ", qty: 5, price: 10, buyer: "Lee", seller: "Bug Shop" }),
  E("s2", { event: "Bought ", qty: 5, price: 10, buyer: "Lee", fee: 1.5, what: "Starter Culture" }),
  E("s4", { event: "", qty: 5, what: "carrot", note: "old note" }),
  E("s5", { qty: 5, what: "carrot", note: "old note" }),
  E("s6", { species: "Dairy Cow ", event: "Sold", qty: 5, price: 10 }),
];
(async () => {
  for (const sh of SHAPES) {
    const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
    const w = dom.window;
    for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
    const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
    await store.restoreLists({ tanks: [{ uid: "b", summary: "Dairy Cow", status: "needs_action", description: JSON.stringify({ id: "b1", added: "2026-12-01", count: 40 }) }], log: [{ uid: "l", summary: "Dec 20 · Dairy Cow · ?", status: "needs_action", description: JSON.stringify(sh) }], supplies: [], deleted: [] });
    const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
    const toasts = []; w.document.body.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
    const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
    await tick(150);
    Object.assign(c._state, { editLog: "l", editLogEid: "todo.isopod_log" }); c._render(); await tick(60);
    // the card's own Edit Entry form for that line, as its log list draws it
    const r = c.shadowRoot, it = c._items("todo.isopod_log").find((x) => x.uid === "l");
    if (!r.getElementById("le_note")) { const host = w.document.createElement("div"); host.innerHTML = c._editLogHtml(it); r.appendChild(host); }
    const ev = r.getElementById("le_event");
    if (!sh.event) check(ev && ev.value === "" && ev.options[ev.selectedIndex].textContent === "Not Set", `card: the empty Event shows Not Set (${ev && ev.value})`);
    const note = r.getElementById("le_note");
    if (!note) { check(false, `${JSON.stringify(sh.event)}: no Note box in the card's Edit Entry`); continue; }
    note.value = "checked R10";
    await c._saveLogEdit(); await tick(200);
    const d = P(store.lists.log[0].description), bin = P(store.lists.tanks[0].description);
    const changed = [...new Set([...Object.keys(sh), ...Object.keys(d)])].filter((k) => !["updated", "v"].includes(k) && JSON.stringify(sh[k]) !== JSON.stringify(d[k]));
    check(/^✅ Saved/.test(toasts[toasts.length - 1] || "") && changed.join() === "note" && String(bin.count) === "40" && !bin.last_care, `card: Note-only on ${JSON.stringify(sh.event)} / ${JSON.stringify(sh.species)}: ${toasts[toasts.length - 1]} · changed ${changed} · count ${bin.count}`);
  }
  done("test3509");
})();
