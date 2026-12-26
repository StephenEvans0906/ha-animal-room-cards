// Reptile Room rules in one place (Phase R10): a JavaScript copy of Home Assistant's script.reptile_log and
// script.reptile_update, so the Reptile card can work without the scripts (an app later, or card config `use_logic: true`)
// and both give the same records. Pure: it reads the lists it is given and returns what to write; it never writes.
// Keep it in step with the scripts (test/test210.js compares it with the copies in test/reptile-rig.js).
(function () {
  "use strict";
  const P = (s) => { try { const x = JSON.parse(s); return x && typeof x === "object" ? x : {}; } catch (e) { return {}; } };
  const LABELS = { blue: "In Blue", clean: "Cleaned", feed: "Fed", handle: "Handled", note: "Note", reading: "Temp / RH", refuse: "Refused", shed: "Shed", vet: "Vet", waste: "Waste", weight: "Weighed", expense: "Expense", sale: "Sale", med: "Medication", dose: "Dose Given", move: "Moved", pair: "Paired", clutch: "Clutch Laid", care: "Care", gear: "Gear" };
  const KEEP = ["id", "type", "date", "sortKey", "ts", "animalId", "source"];
  const title = (s) => String(s).replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const fmtG = (n) => String(+n); // Jinja prints a float as typed ("33.5", "400.0" → the script shows the number given)
  const dollars = (n) => String(+(+n).toFixed(6)); // '%g'
  const has = (v) => v != null && v !== "";
  // the Phoenix day of a time (the scripts run in Home Assistant's zone, UTC-7, no DST)
  // tz: minutes ahead of UTC (Phoenix -420, the scripts' zone, when not given; the phone app gives its own, so a day's
  // entries keep their order wherever the phone is: in London a 6 am and an 8 am entry no longer swap at 7 am)
  const PHX = -420, DAY = 86400000;
  const today = (now, tz = PHX) => new Date(now + tz * 60000).toISOString().slice(0, 10);
  // (the time of day there: an entry logged after 5 pm sorts after that morning's, fixed in the script 2026-12-23)
  const sortKeyOf = (d, ts, tz = PHX) => Date.parse(d + "T00:00:00Z") - tz * 60000 + ((((ts + tz * 60000) % DAY) + DAY) % DAY);
  const find = (animals, name) => {
    const n = String(name || "").toLowerCase().trim(); if (!n) return [];
    const ex = animals.filter((i) => String(i.summary).toLowerCase() === n);
    return ex.length ? ex : animals.filter((i) => String(i.summary).toLowerCase().startsWith(n));
  };
  // lists: {"todo.reptiles": items, "todo.reptile_freezer": items} (items as todo.get_items gives them). x: the script's fields.
  // Returns { result: {ok, summary, id} | {ok:false, error}, adds: [{entity_id, item, description}], updates: [{entity_id, item (uid), description}] }
  // opts.tz: the phone's zone (minutes ahead of UTC); Home Assistant's copy is Phoenix
  const log = (lists, x, now = Date.now(), opts = {}) => {
    const tz = Number.isFinite(opts.tz) ? opts.tz : PHX;
    const ts = now, d = x.date || today(now, tz), ev = String(x.type == null ? "note" : x.type).toLowerCase().trim();
    const sortKey = sortKeyOf(d, ts, tz), out = { adds: [], updates: [] };
    const merge = (e) => { if (x.extra && typeof x.extra === "object" && !Array.isArray(x.extra)) Object.entries(x.extra).forEach(([k, v]) => { if (!KEEP.includes(k)) e[k] = v; }); return e; };
    const animals = lists["todo.reptiles"] || [], freezer = lists["todo.reptile_freezer"] || [];
    const m = find(animals, x.animal);
    if (ev === "freezer") {
      const it = String(x.item || "").toLowerCase(), fi = freezer.find((f) => P(f.description).id === it), f = fi ? P(fi.description) : null;
      if (!f) return { ...out, result: { ok: false, error: `Unknown freezer item: ${x.item || ""}` } };
      const kind = x.kind || "buy", qty = Math.trunc(+x.qty || 0);
      let e = { id: "ha-" + ts, type: "freezer", item: f.id, kind, qty, date: d, animalId: m.length === 1 && kind === "pull" ? P(m[0].description).id : null, sortKey, ts, note: x.note || null };
      if (has(x.price)) e.price = +x.price;
      e = merge({ ...e, updated: ts, v: 1 });
      const summary = `${d} · Freezer · ${kind === "count" ? "Recount" : kind === "pull" ? "Pulled" : "Bought"} ${qty} · ${f.name}${has(x.price) ? ` · $${dollars(x.price)}` : ""}`;
      out.adds.push({ entity_id: "todo.reptile_log", item: summary, description: JSON.stringify(e) });
      if (kind === "buy" && has(x.price) && qty > 0) out.updates.push({ entity_id: "todo.reptile_freezer", item: fi.uid, description: JSON.stringify({ ...f, unitCost: Math.round((+x.price / qty) * 100) / 100, costNote: `Last purchase ${d}: $${dollars(x.price)} for ${qty}` }) });
      return { ...out, result: { ok: true, summary, id: e.id } };
    }
    if (m.length !== 1 && !(["expense", "sale"].includes(ev) && !x.animal)) return { ...out, result: { ok: false, error: m.length === 0 ? `No animal named ${x.animal || ""}` : `More than one animal matches ${x.animal}` } };
    const a = m.length === 1 ? P(m[0].description) : { id: null }, aname = m.length === 1 ? m[0].summary : "General";
    const fz = x.freezer_item || a.freezerItem || null;
    let e = { id: "ha-" + ts, animalId: a.id, type: ev, date: d, sortKey, ts, source: x.source || "ha" };
    if (x.prey) e.prey = x.prey;
    if (has(x.grams)) { if (ev === "weight") e.grams = +x.grams; else e.preyG = +x.grams; }
    if (x.quality) e.quality = x.quality;
    if (x.live) e.live = true;
    if (x.from_shop) e.fromShop = true;
    if (["feed", "refuse"].includes(ev) && !x.live && !x.from_shop && fz != null) e.freezerItem = fz;
    if (has(x.price)) e.price = +x.price;
    if (x.what) e.what = x.what;
    if (["expense", "sale"].includes(ev)) e.cat = x.cat || "Other";
    if (x.buyer) e.buyer = x.buyer;
    if (has(x.count)) e.count = Math.trunc(+x.count);
    if (x.note) e.note = x.note;
    e = merge({ ...e, updated: ts, v: 1 });
    const summary = [d, aname, LABELS[ev] || title(ev), x.prey, has(x.grams) ? `${fmtG(x.grams)} g` : "", x.quality, has(x.count) ? String(x.count) : "", x.what, has(x.price) ? `$${dollars(x.price)}` : "", x.buyer ? `→ ${x.buyer}` : ""].filter(Boolean).join(" · ");
    out.adds.push({ entity_id: "todo.reptile_log", item: summary, description: JSON.stringify(e) });
    return { ...out, result: { ok: true, summary, id: e.id } };
  };
  // reptile_update: merge changes into an animal's record, or add one (add: true). Returns the same shape as log().
  const update = (lists, x, now = Date.now(), opts = {}) => {
    const tz = Number.isFinite(opts.tz) ? opts.tz : PHX;
    const nm = String(x.animal || "").trim(), ch = x.changes && typeof x.changes === "object" && !Array.isArray(x.changes) ? x.changes : {}, out = { adds: [], updates: [] };
    const animals = lists["todo.reptiles"] || [], fzIds = (lists["todo.reptile_freezer"] || []).map((f) => P(f.description).id);
    if (has(ch.freezerItem) && !fzIds.includes(ch.freezerItem)) return { ...out, result: { ok: false, error: `Unknown freezer item ${ch.freezerItem}. Known: ${fzIds.join(", ")}` } };
    if (x.add) {
      if (!nm || animals.some((i) => i.summary === nm)) return { ...out, result: { ok: false, error: nm ? `${nm} already exists` : "Give the animal a name" } };
      const base = nm.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || `animal_${Math.floor(now / 1000)}`;
      const ids = animals.map((i) => P(i.description).id);
      // a free id: the name's letters, else animal_<seconds>; taken → _<seconds>, then _2, _3… until free (D5: three
      // non-Latin names in one second got one id and merged)
      let id = base;
      if (ids.includes(id)) { const b2 = `${base}_${Math.floor(now / 1000)}`; id = b2; for (let i = 2; ids.includes(id); i++) id = `${b2}_${i}`; }
      const rec = { archived: false, acquired: today(now, tz), added: today(now, tz), ...ch, id, name: nm, updated: now, v: 1 };
      out.adds.push({ entity_id: "todo.reptiles", item: nm, description: JSON.stringify(rec) });
      return { ...out, result: { ok: true, summary: `Added ${nm}` } };
    }
    const m = find(animals, nm);
    if (m.length !== 1) return { ...out, result: { ok: false, error: m.length === 0 ? `No animal named ${nm}` : `More than one animal matches ${nm}` } };
    const old = P(m[0].description), newname = String(ch.name || m[0].summary).trim();
    const merged = { ...old, ...ch };
    if (ch.tgt && typeof ch.tgt === "object" && old.tgt && typeof old.tgt === "object") merged.tgt = { ...old.tgt, ...ch.tgt };
    Object.assign(merged, { id: old.id, name: newname, updated: now, v: 1 });
    out.updates.push({ entity_id: "todo.reptiles", item: m[0].uid, rename: newname, description: JSON.stringify(merged) });
    return { ...out, result: { ok: true, summary: `Updated ${newname}: ${Object.keys(ch).join(", ")}` } };
  };
  const api = { log, update, LABELS, sortKeyOf, today };
  if (typeof window !== "undefined") window.ReptileLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
