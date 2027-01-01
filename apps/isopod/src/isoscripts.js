// The Isopod app's stand-in for the Home Assistant scripts the Isopod Grove card calls, run against the phone Store:
// isopod_log (IsopodLogic.isoLog, the JavaScript copy of script.isopod_log that test258 keeps in step) and isopod_add (what
// script.isopod_add does, without the care research: that needs Home Assistant's AI). Plain functions; the Store holds the
// lists as Home Assistant's todo items ({uid, summary, status, description}): "tanks" = the bins (todo.isopods), "log",
// "supplies", "deleted".
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.IsoScripts = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  const L = () => (root && root.IsopodLogic) || globalThis.IsopodLogic || (typeof require === "function" ? require("../../../app/www/isopodlogic.js") : null);
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const localToday = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const today = (opts) => opts.today || (root && root.ARC && root.ARC.todayStr ? root.ARC.todayStr() : localToday(opts.now != null ? opts.now : Date.now()));
  // an id no record in these lists has yet: two saves in the same millisecond (samples, a split's two entries) must not share one
  // (E11 #3: each item's id is read once while its text stays the same; a batch keeps one set of every id as it goes, ids,
  // instead of reading the whole log again for each of its hundreds of entries)
  const ID_OF = typeof WeakMap === "function" ? new WeakMap() : null;
  const idOf = (it) => {
    const c = ID_OF && it && typeof it === "object" ? ID_OF.get(it) : null;
    if (c && c.desc === it.description) return c.id;
    let id = null; try { const v = JSON.parse(it.description || "{}").id; if (v != null) id = String(v); } catch (e) { /* not JSON */ }
    if (ID_OF && it && typeof it === "object") ID_OF.set(it, { desc: it.description, id });
    return id;
  };
  const idsOf = (lists) => { const used = new Set(); for (const n of ["tanks", "log"]) for (const it of lists[n] || []) { const id = idOf(it); if (id != null) used.add(id); } return used; };
  const freeId = (lists, base, ids) => {
    const used = ids instanceof Set ? ids : idsOf(lists);
    if (!used.has(base)) return base;
    for (let i = 2; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
  };
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };

  // isopod_log: one entry on a bin (or a General purchase / sale) → {result:{ok, summary, id}, ops}
  function isopodLog(lists, data, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now();
    const sp = String((data && data.species) || "").trim();
    const bin = sp ? lists.tanks.find((x) => x.summary === sp) || null : null;
    const r = L().isoLog(bin, data || {}, { now, log: lists.log, bins: lists.tanks, today: today(opts), tz: opts.tz != null ? opts.tz : -new Date(now).getTimezoneOffset() }); // (the phone's zone)
    if (!r.ok) return { result: r, ops: [] };
    // ids made on the phone start with "app-" (the dashboard's with "ha-"), so the two never meet
    const entry = { ...r.entry, id: freeId(lists, String(r.entry.id).replace(/^ha-/, "app-"), opts.ids) };
    const ops = [{ op: "add", list: "log", summary: r.summary, description: JSON.stringify(entry) }];
    if (bin && r.next) {
      // (a backdated Count's baseline names the entry by the id it is saved with)
      if (r.next.countBase && Array.isArray(r.next.countBase.seen)) r.next = { ...r.next, countBase: { ...r.next.countBase, seen: r.next.countBase.seen.map((x) => (x === r.entry.id ? entry.id : x)) } };
      const desc = JSON.stringify(r.next);
      if (desc !== bin.description || r.status !== bin.status) ops.push({ op: "update", list: "tanks", uid: bin.uid, description: desc, status: r.status });
    }
    return { result: { ok: true, summary: r.summary, id: entry.id }, ops };
  }

  // isopod_add: a new bin (checked off until next Monday, as the script does) and its "Added" entry
  function isopodAdd(lists, data, opts = {}) {
    const now = opts.now != null ? opts.now : Date.now(), t = today(opts);
    // (invisible and control characters out, so "Dairy Cow" and "Dairy Cow\u200B" are one name: E10 #7)
    const sp = String((data && data.species) || "").replace(/[\u200B\u200C\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]|(?<!\p{Extended_Pictographic}\uFE0F?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu, "").replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim();
    if (!sp) return { result: { ok: false, error: "Type a species name first." }, ops: [] };
    if (L().binNameErr && L().binNameErr(sp)) return { result: { ok: false, error: L().binNameErr(sp) }, ops: [] };
    // (R7: as long as Add Species's box takes, 80 characters; a 3,000-character name is refused, never stored)
    if (sp.length > 80) return { result: { ok: false, error: "A Species Name Can Be At Most 80 Characters" }, ops: [] };
    // one line per bin: a name with two lines or species in it ("Dairy Cow (Line A x Line B)", "A / B", "Mixed Isopods")
    const mixed = [true, "true", "on", 1, "1"].includes(data && data.mixed);
    // (a Mixed Bin, Cleanup Crew, takes any species: its name is free)
    if (!mixed && L().twoNames(sp)) return { result: { ok: false, error: "A bin holds one line: give each line or species its own bin." }, ops: [] };
    const dup = lists.tanks.find((x) => String(x.summary).replace(/[\u200B\u200C\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]|(?<!\p{Extended_Pictographic}\uFE0F?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu, "").replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase() === sp.toLowerCase());
    if (dup) return { result: { ok: false, error: `There is already a bin named ${dup.summary}.` }, ops: [] };
    const num = (v) => { const s = String(v == null ? "" : v).trim().replace(/^\$\s*/, "").replace(/^(\d{1,3})((?:,\d{3})+)(?=\.|$)/, (m, x, y) => x + y.replace(/,/g, "")); return s === "" ? null : /^\d+(\.\d+)?$/.test(s) ? +s : s; };
    const count = String(data.count == null ? "" : data.count).trim();
    // D9: what the Add Species form refuses is refused here too, naming the field (the YAML's matching change:
    // docs/playbook/ha-prompt-2026-12-27-d9-isopod.md)
    const Lg = L(), bad = (error) => ({ result: { ok: false, error }, ops: [] });
    if (count) {
      if (/^(~|≈|about\s*|approx\.?\s*)?\s*-\s*\d/i.test(count)) return bad("Rough Count Can't Be Negative");
      if (Lg.badComma(count)) return bad("Rough Count: Use A Period For Decimals (3.5)");
      const c = Lg.countParse(count); if (c.n == null) return bad("Rough Count Must Be A Number, A Range Like 20-30, Or 1.5k"); if (c.n > 100000) return bad("Rough Count Must Be 0 To 100,000");
    }
    const szT = String(data.starterSize == null ? "" : data.starterSize).trim();
    const szE = Lg.wholeErr(szT, "Starter Size"); if (szE) return bad(szE);
    const prE = Lg.moneyErr(data.starterPrice, "Starter Price"); if (prE) return bad(prE);
    const d = { id: freeId(lists, `bin-app-${now}`, opts.ids), added: `${MON[+t.slice(5, 7) - 1]} ${+t.slice(8, 10)}, ${t.slice(0, 4)}`, count };
    const sz = num(data.starterSize), pr = num(data.starterPrice);
    if (sz != null) d.starterSize = sz;
    if (pr != null) d.starterPrice = pr;
    // the app's species guide (isoguide.js): the entry, its care targets and care card, when the colony was linked as it was added
    // (R6: the targets' shape is AGENTS.md's {moist: "dry" | "medium" | "humid", t: [low, high] °F}, 40 to 100 like Edit
    // Bin's boxes; a guide id must be one of the guide's entries. The YAML side:
    // docs/playbook/ha-prompt-2026-12-27-r6-leaflitter.md)
    if (data.guide != null && data.guide !== "") {
      const G = root && root.ARC && root.ARC.ISOGUIDE;
      if (typeof data.guide !== "string" || (G && G.isLoaded && G.isLoaded() && !G.byId(data.guide))) return bad("Guide Isn't One Of The Guide's Species");
      d.guide = data.guide;
    }
    if (data.tgt != null) {
      const tg = data.tgt;
      if (!tg || typeof tg !== "object" || Array.isArray(tg)) return bad("Care Targets Must Be Moisture And A Temperature Range");
      const out = {};
      if (tg.moist != null && tg.moist !== "") { const m = Lg.moistOf(tg.moist); if (!m) return bad("Moisture Must Be Dry, Medium Or Humid"); out.moist = m; }
      if (tg.t != null && tg.t !== "") {
        const r = Array.isArray(tg.t) || typeof tg.t === "string" ? Lg.tgtRange({ tgt: { t: tg.t } }) : null; // ("70-80" said aloud is [70, 80])
        if (!r) return bad("Temperatures Must Be Whole °F From 40 To 100, Low Then High");
        out.t = r;
      }
      if (Object.keys(out).length) d.tgt = out;
    }
    if (data.care && typeof data.care === "object") d.care = data.care;
    if (data.kind === "springtail") d.kind = "springtail"; // a split of a springtail culture stays one
    if (mixed) d.mixed = true;
    Object.assign(d, { updated: now, v: 1 });
    const e = { type: "event", id: freeId(lists, `app-${now}`, opts.ids), date: t, sortKey: now, species: sp, event: "Added", updated: now, v: 1 };
    if (count) e.qty = count;
    const ops = [
      { op: "add", list: "tanks", summary: sp, description: JSON.stringify(d), status: "completed" },
      { op: "add", list: "log", summary: `${MON[+t.slice(5, 7) - 1]} ${+t.slice(8, 10)} · ${sp} · Added${count ? ` · ~${count.replace(/^~\s*/, "")}` : ""}`, description: JSON.stringify(e) },
    ];
    return { result: { ok: true, summary: `Added ${sp}.`, id: d.id }, ops };
  }

  // Several isopod_log calls as ONE save (Tend All): each worked out on the lists as the ones before it left them, and all
  // their changes saved together, journalled (an app closed part-way keeps all of them or none, never some). As Siphon's
  // fish_batch: args.calls [{service, data}], result.results each call's own result; a call that fails changes nothing.
  function isopodBatch(lists, args = {}, opts = {}) {
    const calls = Array.isArray(args && args.calls) ? args.calls : [];
    if (!calls.length) return { result: { ok: false, error: "Nothing to log" }, ops: [] };
    let work = { ...lists }, n = 0;
    const ops = [], results = [], PEND = "\u0000pending-", addOf = {};
    const FN = { isopod_log: isopodLog, isopod_add: isopodAdd };
    // every id in work, kept up to date as each call's changes go in (null: worked out again, after a change it can't follow)
    let ids = idsOf(work);
    const idIn = (desc) => idOf({ description: desc });
    for (const c of calls) {
      const fn = c && FN[c.service];
      if (!fn) { results.push({ ok: false, error: `The app can't run ${c && c.service} in a batch` }); continue; }
      if (!ids) ids = idsOf(work);
      let r; try { r = fn(work, c.data || {}, { ...opts, ids }); } catch (e) { results.push({ ok: false, error: e && e.message ? e.message : String(e) }); continue; }
      results.push(r.result);
      if (!r.result || !r.result.ok || !r.ops.length) continue;
      const next = { ...work }, own = {};
      const get = (name) => own[name] || (own[name] = next[name] = (next[name] || []).slice());
      for (const op0 of r.ops) {
        const op = { ...op0 }, arr = get(op.list);
        if (op.op === "add") { const uid = PEND + ++n, it = { uid, summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) }; arr.push(it); addOf[uid] = op; ops.push(op); if (ids) { const id = idOf(it); if (id != null) ids.add(id); } continue; }
        const i = arr.findIndex((x) => x.uid === op.uid);
        // (a removed item, or one whose id changes: the set is made again before the next call)
        if (ids && i >= 0 && (op.op === "remove" || (op.description != null && idIn(String(op.description)) !== idOf(arr[i])))) ids = null;
        if (i >= 0 && op.op === "remove") arr.splice(i, 1);
        else if (i >= 0) arr[i] = { ...arr[i], ...(op.description != null ? { description: String(op.description) } : {}), ...(op.status ? { status: op.status === "completed" ? "completed" : "needs_action" } : {}) };
        // a change to an item this batch adds (a split's new bin gets its Split In): folded into that add, which has no uid yet
        if (addOf[op.uid]) { const a = addOf[op.uid]; if (op.op === "remove") { ops.splice(ops.indexOf(a), 1); delete addOf[op.uid]; } else { if (op.description != null) a.description = String(op.description); if (op.status) a.status = op.status; } continue; }
        ops.push(op);
      }
      work = next;
    }
    const okN = results.filter((x) => x && x.ok).length;
    // args.all: every call must work, or nothing is saved (a split: never a new bin without its entries)
    if (args.all && okN < calls.length) return { result: { ok: false, results, error: (results.find((x) => x && x.error) || {}).error || "Nothing saved" }, ops: [] };
    return { result: { ok: okN > 0, results, summary: `${okN} Of ${calls.length} Saved`, ...(okN ? {} : { error: (results.find((x) => x && x.error) || {}).error || "Nothing saved" }) }, ops };
  }

  const SCRIPTS = { isopod_log: isopodLog, isopod_add: isopodAdd, isopod_batch: isopodBatch };
  // (no "Home Assistant" in words the phone app shows: a store build must not name it)
  const NO_AI = { isopod_research: "Care research isn't in the phone app. Tap ✏️ Edit Care to write the care card yourself.", isopod_assistant: "The Ask box isn't in the phone app." };

  async function runScript(store, service, data, opts = {}) {
    if (NO_AI[service]) return { ok: false, error: NO_AI[service] };
    const fn = SCRIPTS[service];
    if (!fn) return { ok: false, error: `The app can't run ${service}` };
    try { if (typeof store.finishPending === "function") await store.finishPending(); } catch (e) { return { ok: false, error: `Couldn't save on this phone: ${e && e.message ? e.message : e}` }; }
    const { result, ops } = fn(store.lists, data, opts);
    if (!result.ok || !ops.length) return result;
    try { await store.applyOps(ops); } catch (e) { return { ok: false, error: `Couldn't save on this phone: ${e && e.message ? e.message : e}` }; }
    return result;
  }

  return { isopodLog, isopodAdd, isopodBatch, runScript, SCRIPTS, parse, freeId };
});
