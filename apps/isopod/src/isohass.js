// The Isopod app's copy of app/www/localhass.js (Siphon's, left as it is): a stand-in for Home Assistant's `hass` object,
// backed by the phone Store, so the real Isopod Grove card (cards/shared.js + cards/isopod-room-card.js) runs offline.
// Lists: todo.isopods = the Store's "tanks", todo.isopod_log = "log", todo.isopod_supplies, todo.isopod_deleted.
// todo.isopod_notes (Page Settings) isn't kept: it reads as an empty list.
// The card only uses these parts of hass:
//   connection.subscribeMessage(cb, {type:"todo/item/subscribe", entity_id})   live list contents
//   connection.sendMessagePromise({type:"call_service", domain:"script", ...})  script calls -> IsoScripts
//   callService("todo", "add_item" | "update_item" | "remove_item", data)       direct list edits
//   callService("todo", "batch", {changes: [{entity_id, item, rename?, description?, status?}]})  the app only: several
//     items' edits, in one or more lists, as ONE journalled save (all of them or none: a rename's log, E11 #1); with
//     rename: {from, to}, opts.onRename moves the bin's claims and Waitlist wants too (E19 #1) → {moved}
// Writes run one at a time, and every subscriber gets the new list contents after each one.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.IsoHass = api;
})(typeof self !== "undefined" ? self : this, function () {
  const ENTITY = { "todo.isopods": "tanks", "todo.isopod_log": "log", "todo.isopod_supplies": "supplies", "todo.isopod_deleted": "deleted" };

  function createLocalHass(store, logic, opts = {}) {
    const subs = new Map(); // entity_id -> Set(callback)
    let queue = Promise.resolve();
    const serial = (fn) => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };
    const snapshot = (eid) => { const n = ENTITY[eid]; return { items: n ? store.lists[n].map((x) => ({ ...x })) : [] }; };
    // Tell cards about the current data: only lists that changed (Store.applyOps swaps in a new array
    // for each list it changes), or every list after an import replaced everything.
    const notify = (before) => {
      for (const [eid, set] of subs) {
        const n = ENTITY[eid];
        if (before && (!n || store.lists[n] === before[n])) continue;
        for (const cb of set) { try { cb(snapshot(eid)); } catch (e) { if (typeof console !== "undefined") console.error(e); } }
      }
      if (opts.onChange) opts.onChange();
    };
    // true when any list was swapped since `before` (also when a cut-off change was finished by the store)
    const changed = (before) => Object.keys(before).some((n) => store.lists[n] !== before[n]);
    const listOf = (eid) => {
      const n = ENTITY[eid];
      if (!n) throw new Error(`${eid || "That list"} isn't kept in the app`);
      return n;
    };
    const findUid = (list, ref) => {
      const arr = store.lists[list];
      const it = arr.find((x) => x.uid === ref) || arr.find((x) => x.summary === ref);
      if (!it) throw new Error("That item wasn't found. It may have just been changed; try again.");
      return it.uid;
    };

    const connection = {
      subscribeMessage(cb, msg) {
        if (!msg || msg.type !== "todo/item/subscribe") return Promise.reject(new Error(`The app doesn't support ${msg && msg.type}`));
        const eid = msg.entity_id;
        if (!subs.has(eid)) subs.set(eid, new Set());
        subs.get(eid).add(cb);
        Promise.resolve().then(() => cb(snapshot(eid)));
        return Promise.resolve(() => { const s = subs.get(eid); if (s) s.delete(cb); });
      },
      sendMessagePromise(msg) {
        if (msg && msg.type === "call_service" && msg.domain === "script") {
          return serial(async () => {
            const before = { ...store.lists };
            const response = await logic.runScript(store, msg.service, msg.service_data || {});
            // scripts: isopod_log, isopod_add (IsoScripts.SCRIPTS)
            if ((response && response.ok) || changed(before)) notify(before);
            return { context: { id: "local" }, response };
          });
        }
        // todo.get_items: a fresh read of a list (the isopod card reads the bin and its log this way before putting a bin
        // back after an Undo, delete or edit). Waits for writes in line, so it sees every change made before it.
        if (msg && msg.type === "call_service" && msg.domain === "todo" && msg.service === "get_items") {
          return serial(async () => {
            const eid = msg.target && msg.target.entity_id;
            const n = ENTITY[eid];
            const items = n ? store.lists[n].map((x) => ({ ...x })) : [];
            return { context: { id: "local" }, response: { [eid]: { items } } };
          });
        }
        return Promise.reject(new Error(`The app doesn't support ${msg && msg.type}`));
      },
    };

    function callService(domain, service, data = {}) {
      if (domain !== "todo") return Promise.reject(new Error(`${domain}.${service} isn't available in the app`));
      return serial(async () => {
        const list = service === "batch" ? null : listOf(data.entity_id);
        if (service === "batch") (Array.isArray(data.changes) ? data.changes : []).forEach((c) => listOf(c && c.entity_id));
        // a change that was cut off earlier is finished first. An edit worked out from the old copy of that
        // list would write over it, so that edit is refused once: the card now shows the finished change.
        if (typeof store.finishPending === "function") {
          const was = { ...store.lists };
          if (await store.finishPending()) {
            notify(was);
            const edits = service === "batch" ? [...new Set((Array.isArray(data.changes) ? data.changes : []).map((c) => ENTITY[c && c.entity_id]).filter(Boolean))] : service === "update_item" ? [list] : [];
            if (edits.some((n) => store.lists[n] !== was[n])) throw new Error("An earlier change that was cut off has just been finished. Check it, then try again.");
          }
        }
        let ops;
        if (service === "batch") {
          const ch = Array.isArray(data.changes) ? data.changes : [];
          if (!ch.length) return { context: { id: "local" } };
          ops = ch.map((c) => { const l = listOf(c.entity_id); return { op: "update", list: l, uid: findUid(l, c.item), rename: c.rename, description: c.description, status: c.status }; });
          const before = { ...store.lists };
          // a rename's batch ({rename: {from, to}}) also moves that bin's claims, holds and Waitlist wants (buyers.json, Duet
          // E19 #1): opts.onRename marks the move first, so an app stopped part-way still moves them at its next start
          // (isoapp.js), then moves them once the lists are saved → moved (how many; -1 when the Buyer Book couldn't be saved)
          const mv = data.rename && typeof opts.onRename === "function" && data.rename.from && data.rename.to ? { from: String(data.rename.from), to: String(data.rename.to) } : null;
          if (mv) await opts.onRename("before", mv);
          try { await store.applyOps(ops); } catch (e) { if (mv) await Promise.resolve(opts.onRename("cancel", mv)).catch(() => {}); if (changed(before)) notify(before); throw e; }
          let moved = 0;
          if (mv) { try { moved = (await opts.onRename("after", mv)) || 0; } catch (e) { moved = -1; } }
          notify(before);
          return { context: { id: "local" }, moved };
        }
        if (service === "add_item") {
          ops = [{ op: "add", list, summary: data.item, description: data.description, status: data.status }];
        } else if (service === "update_item") {
          ops = [{ op: "update", list, uid: findUid(list, data.item), rename: data.rename, description: data.description, status: data.status }];
        } else if (service === "remove_item") {
          const refs = Array.isArray(data.item) ? data.item : [data.item];
          ops = refs.map((r) => ({ op: "remove", list, uid: findUid(list, r) }));
        } else throw new Error(`todo.${service} isn't available in the app`);
        const before = { ...store.lists };
        try { await store.applyOps(ops); } catch (e) { if (changed(before)) notify(before); throw e; }
        notify(before);
        return { context: { id: "local" } };
      });
    }

    return {
      // services: which scripts exist here, as Home Assistant lists them (cards check before using a newer script)
      hass: { local: true, connection, callService, services: { script: Object.fromEntries(Object.keys(logic.SCRIPTS || {}).map((k) => [k, {}])), todo: { add_item: {}, update_item: {}, remove_item: {}, batch: {} } }, states: {}, user: { name: opts.userName || "Phone" }, language: "en", locale: { language: "en" }, themes: { darkMode: true }, config: {} },
      notify: () => notify(),
      run: serial, // run fn with the card's writes waiting (used by sync)
      idle: () => queue,
    };
  }

  return { createLocalHass, ENTITY };
});
