// Fish Room phone database.
// Records are kept in the same shape Home Assistant's todo lists use ({uid, summary, status, description}
// where description is the record's JSON), one file per list, so the Fish Room card and the sync layer
// can use them as-is. Records are matched across devices by the `id` inside the description.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FishStore = api;
})(typeof self !== "undefined" ? self : this, function () {
  const LISTS = ["tanks", "log", "supplies", "deleted"];
  const JOURNAL = "journal.json";
  const REDO_MAX = 256 * 1024; // the most of a change the journal keeps for Redo (a bulk log is a few KB; an import keeps none)
  const FAILED_FILE = "journal.failed.json"; // {key} of a journal whose save the app reported as not saved
  const BACKUP_FORMAT = "fish-room-backup";
  const BACKUP_VERSION = 1;
  const NAME_MAX = 200; // longest name kept (a tank, a supply, a livestock row)
  const cut16 = (s, n) => { s = String(s); if (s.length <= n) return s; const c = s.charCodeAt(n - 1); return s.slice(0, c >= 0xD800 && c <= 0xDBFF ? n - 1 : n); }; // (a name cut to NAME_MAX never ends in half an emoji: E10 #8)
  // A log entry's line is built from its date, tank name, kind, what (each up to 200) and count / percent / price, so it can
  // be longer than a name: cutting it at 200 made a restored entry lose its count and price from the line (data safety
  // round trip, test780). It is still capped, so a crafted file can't bring in a huge line.
  const LINE_MAX = 2000;
  const capOf = (list) => (list === "log" || list === "deleted" ? LINE_MAX : NAME_MAX);
  const LOST_FILE = "lost.json"; // lists whose files were missing at start-up, until a sync has dealt with them
  const STATE_FILE = "sync-state.json";

  const parseJson = (t) => { try { return JSON.parse(t); } catch (e) { return undefined; } };
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  // a real calendar date written YYYY-MM-DD
  const validDate = (x) => {
    if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
    const [y, m, d] = x.split("-").map(Number);
    const t = new Date(Date.UTC(2000, m - 1, d)); t.setUTCFullYear(y);
    return m >= 1 && m <= 12 && d >= 1 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  };
  // a date the card reads (R8 3): YYYY-MM-DD, or another shape ARC.oldDate reads ("12/19/2026", "Dec 19, 2026"); the card
  // shows that day, so the sync and Restore keep the entry as stored (never rewritten here). Without ARC (Node): YYYY-MM-DD only.
  const arc = () => (typeof self !== "undefined" && self.ARC) || (typeof window !== "undefined" && window.ARC) || null;
  const readableDate = (x) => validDate(x) || (typeof x === "string" && !!(arc() && arc().oldDate && arc().oldDate(x)));

  const blank = (x) => typeof x !== "string" || x.replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "").trim() === "";
  // short fingerprint of a file's text (FNV-1a plus the length): tells "still the same content" apart from "changed"
  const hashText = (text) => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); } return `${(h >>> 0).toString(36)}.${text.length.toString(36)}`; };
  // The fingerprint of a whole list (what a list file holds), for the journal: each record's own fingerprint (kept with the
  // record object while its four fields are the same strings, so a save works out only what changed), folded in order with
  // the count. Hashing the whole log's text on every save was most of a log tap's time with a big log (Duet E11 #4: 62% at
  // 50 tanks × 10 years). "L…" marks this kind; an older build's journal holds hashText(JSON.stringify(list)) (printIs).
  const itemPrints = new WeakMap(), ITEM_KEYS = ["uid", "summary", "status", "description"];
  const itemPrint = (it) => {
    if (it && typeof it === "object") {
      const c = itemPrints.get(it);
      if (c && c.u === it.uid && c.s === it.summary && c.st === it.status && c.d === it.description && Object.keys(it).length === c.k) return c.h;
    }
    const t = JSON.stringify(it === undefined ? null : it); let h = 0x811c9dc5;
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h = (Math.imul(h ^ t.length, 0x01000193)) >>> 0;
    // (only a plain record is kept: one with other fields could change without its four fields changing)
    if (it && typeof it === "object" && !Array.isArray(it)) { const k = Object.keys(it).length; if (Object.keys(it).every((x) => ITEM_KEYS.includes(x))) itemPrints.set(it, { u: it.uid, s: it.summary, st: it.status, d: it.description, k, h }); }
    return h;
  };
  const listPrint = (arr) => {
    const a = Array.isArray(arr) ? arr : []; let h = 0x811c9dc5;
    for (let i = 0; i < a.length; i++) { h ^= itemPrint(a[i]); h = Math.imul(h, 0x01000193); h ^= h >>> 15; }
    return `L${(h >>> 0).toString(36)}.${a.length.toString(36)}`;
  };
  // does this list match a journal's fingerprint (this build's, or an older build's whole-text one)?
  const printIs = (arr, h) => (typeof h !== "string" ? false : h[0] === "L" ? listPrint(arr) === h : hashText(JSON.stringify(arr)) === h);
  // A record the app can work with safely: nested at most MAX_DEPTH deep (a crafted record nested thousands of levels
  // would overflow the stack in JSON.stringify and stop every sync or import) and with no "__proto__" key (dropped in
  // place: it could set an object's prototype once copied with Object.assign). Walked without recursion.
  // Returns { bad } (why the record can't be used, "" when fine) and { dropped } (how many "__proto__" keys went).
  const MAX_DEPTH = 64;
  const scrubTree = (root) => {
    const todo = [[root, 1]]; let dropped = 0;
    while (todo.length) {
      const [o, depth] = todo.pop();
      if (depth > MAX_DEPTH) return { bad: "nested too deeply to read", dropped };
      if (Array.isArray(o)) { for (const v of o) if (v && typeof v === "object") todo.push([v, depth + 1]); continue; }
      if (Object.prototype.hasOwnProperty.call(o, "__proto__")) { delete o["__proto__"]; dropped++; }
      for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === "object") todo.push([v, depth + 1]); }
    }
    return { bad: "", dropped };
  };
  // a list item the card can use: an object whose description is text
  const goodItem = (x) => isObj(x) && typeof x.description === "string";
  let uidSeq = 0;
  const newUid = () => `local-${Date.now().toString(36)}-${(++uidSeq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  // ---- storage backends: read(name) -> text|null, write(name, text) ----
  // App: Capacitor Filesystem in the app's private data folder.
  function capacitorBackend(fs) {
    const opts = (path) => ({ path: `fishroom/${path}`, directory: "DATA", encoding: "utf8" });
    return {
      kind: "phone",
      label: "Saved in the app's private storage on this phone",
      async read(name) {
        try { const r = await fs.readFile(opts(name)); return typeof r.data === "string" ? r.data : null; }
        catch (e) {
          // "no such file" is normal (nothing saved yet). Any other failure must not look like an empty
          // list, or the next save would overwrite real data: if the file is there, report the error.
          if (typeof fs.stat === "function") {
            let there = false;
            try { await fs.stat({ path: `fishroom/${name}`, directory: "DATA" }); there = true; } catch (e2) { there = false; }
            if (there) throw new Error(`Couldn't read ${name}: ${(e && e.message) || e}`);
          }
          return null;
        }
      },
      async write(name, text) { await fs.writeFile({ ...opts(name), data: text, recursive: true }); },
    };
  }
  // Browser preview: localStorage (not for real data).
  function localStorageBackend(ls) {
    return {
      kind: "browser",
      label: "⚠️ Saved in browser storage (preview only, not the phone app)",
      async read(name) { return ls.getItem(`fishroom/${name}`); },
      async write(name, text) { ls.setItem(`fishroom/${name}`, text); },
    };
  }
  // Tests.
  function memoryBackend(files = {}) {
    return {
      kind: "memory", label: "In memory (tests)", files,
      async read(name) { return Object.prototype.hasOwnProperty.call(files, name) ? files[name] : null; },
      async write(name, text) { files[name] = text; },
    };
  }

  // ---- backup file (Export → Full Backup) ----
  // Returns {ok, error} or {ok, lists, counts, skipped, skippedBy, missing, empty, exported}.
  //   skipped    one line per record left out ("tanks: Name")
  //   skippedBy  {tanks: [names], log: [...], supplies: [...], deleted: [...]} the same records, per list
  //   missing    which of the four lists the file didn't have at all
  //   empty      true when there is nothing to import (0 records)
  // opts.keepOld (Leaflitter, D9): records older builds and the dashboard wrote are kept as written: one with no id (the first
  // card's), a summary-only line, a log record with no YYYY-MM-DD date (week records, "12/12/2026"), and a text price
  // (read as its number when it plainly is one, "$1,250.50"; kept as typed otherwise). Siphon passes nothing: unchanged.
  function parseBackup(text, opts = {}) {
    const keepOld = !!(opts && opts.keepOld);
    const doc = parseJson(String(text || "").trim());
    if (!isObj(doc)) {
      // a Siphon backup that stops part-way: say so, so nobody thinks they picked the wrong file
      if (/^\uFEFF?\s*\{\s*"format"\s*:\s*"fish-room-backup"/.test(String(text || ""))) return { ok: false, damaged: true, error: "This Backup Is Damaged Or Cut Off: Export It Again" };
      return { ok: false, error: "That isn't a Siphon backup file." };
    }
    if (doc.format !== BACKUP_FORMAT) return { ok: false, error: "That file isn't a Siphon backup. Use Export → Full Backup." };
    const version = doc.version == null ? 1 : doc.version; // the first backups had no version number
    if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return { ok: false, error: "That file isn't a Siphon backup (its version number is damaged)." };
    if (version > BACKUP_VERSION) return { ok: false, error: "This backup was made by a newer version. Update the app first." };
    if (!isObj(doc.lists)) return { ok: false, error: "The backup has no data in it." };
    const lists = {}, skipped = [], skippedBy = {}, missing = [];
    for (const name of LISTS) {
      if (doc.lists[name] == null) missing.push(name);
      const src = doc.lists[name] == null ? [] : doc.lists[name];
      if (!Array.isArray(src)) return { ok: false, error: `The backup's ${name} list is damaged.` };
      const seen = new Set(), out = [];
      const skip = (label, why) => { skipped.push(`${name}: ${why ? `${why} ` : ""}${label}`); skippedBy[name].push(label); };
      skippedBy[name] = [];
      for (const it of src) {
        const d = isObj(it) && typeof it.description === "string" ? parseJson(it.description) : undefined;
        const id = isObj(d) && d.id != null && d.id !== "" && (typeof d.id === "string" || typeof d.id === "number") ? String(d.id) : null;
        const named = isObj(it) && typeof it.summary === "string" && !blank(it.summary);
        if (keepOld && named && (it.description == null || (typeof it.description === "string" && it.description.trim() === ""))) {
          out.push({ uid: newUid(), summary: it.summary.slice(0, capOf(name)), status: it.status === "completed" ? "completed" : "needs_action", description: "" }); continue;
        }
        if (keepOld && named && isObj(d) && !id) {
          const sc0 = scrubTree(d); if (sc0.bad) { skip(it.summary, "damaged"); continue; }
          const before0 = sc0.dropped ? "" : JSON.stringify(d); cleanRecord(name, d, { keepOld });
          const after0 = JSON.stringify(d);
          out.push({ uid: newUid(), summary: it.summary.slice(0, capOf(name)), status: it.status === "completed" ? "completed" : "needs_action", description: after0 === before0 ? it.description : after0 }); continue;
        }
        if (!id || !isObj(it) || typeof it.summary !== "string") { skip(isObj(it) && it.summary && typeof it.summary === "string" ? it.summary : "an unreadable record"); continue; }
        if (seen.has(id)) { skip(it.summary, "duplicate"); continue; }
        const sc = scrubTree(d);
        if (sc.bad) { skip(it.summary, "damaged"); continue; }
        // records the card can't show: a tank or supply with no name, a log entry with no real date
        if ((name === "tanks" || name === "supplies") && blank(it.summary)) { skip(`a ${name === "tanks" ? "tank" : "supply"} with no name (${id})`); continue; }
        if (name === "log" && !readableDate(d.date) && !keepOld) { skip(it.summary.trim() || `an entry (${id})`, "no date on"); continue; }
        seen.add(id);
        // fields of the wrong kind are cleaned out; the text is only rewritten when something had to change
        const before = sc.dropped ? "" : JSON.stringify(d);
        cleanRecord(name, d, { keepOld });
        const after = JSON.stringify(d);
        out.push({ uid: newUid(), summary: it.summary.length > capOf(name) ? it.summary.slice(0, capOf(name)) : it.summary, status: it.status === "completed" ? "completed" : "needs_action", description: after === before ? it.description : after });
      }
      lists[name] = out;
    }
    // photos (kept on the phone, not in the lists): only well-formed ones (a key, a time, base64 image data: the same rule as
    // ARC.photos.validData) are passed on, the app adds them to the phone's photos. Keys: tank:, row:, plant: and entry:<log id>
    // (a Health case's photos, test2500)
    const photos = Array.isArray(doc.photos) ? doc.photos.filter((x) => isObj(x) && typeof x.key === "string" && /^(tank:[^:]+|row:[^:]+:[^:]+|plant:[^:]+:[^:]+|entry:[^:]+)$/.test(x.key) && typeof x.data === "string" && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(x.data) && Number.isFinite(+x.at)).map((x) => { const o = { key: x.key, at: +x.at, data: x.data }; if (typeof x.cap === "string" && x.cap.trim()) o.cap = x.cap.trim().slice(0, 140); if (x.cover === true) o.cover = true; return o; }) : [];
    // the Pet Sitter Sheet's saved settings (app/www/sitter-siphon.js cleans them): passed on as they are, or null
    const sitter = isObj(doc.sitter) ? doc.sitter : null;
    // Maintenance Days (app.js cleans them): passed on as they are, or null
    const maint = isObj(doc.maint) ? doc.maint : null;
    // Stocking Planner plans (optional; older backups have none): passed on as they are, the app cleans and merges them
    const plans = Array.isArray(doc.plans) ? doc.plans.filter((p) => isObj(p) && typeof p.id === "string" && !scrubTree(p).bad).slice(0, 500) : null;
    // Your Own Species (optional; app/www/ownspecies.js cleans and merges them): passed on as they are
    const ownSpecies = Array.isArray(doc.ownSpecies) ? doc.ownSpecies.filter((x) => isObj(x) && typeof x.id === "string" && !scrubTree(x).bad).slice(0, 500) : null;
    // Phone Reminders (on, time, Pro's settings; E1 #2): passed on as they are, the app cleans them (remindIn)
    const remind = isObj(doc.remind) ? doc.remind : null;
    return { ok: true, lists, counts: countsOf(lists), photos, plans, ownSpecies, sitter, maint, remind, skipped, skippedBy, missing, empty: LISTS.every((n) => !lists[n].length), exported: typeof doc.exported === "string" ? doc.exported : null };
  }
  // Make one backup record safe for the card, in place. null and "" (the card's "not set") are left as they are.
  function cleanRecord(list, d, opts = {}) {
    const unset = (v) => v === undefined || v === null || v === "";
    // text that isn't plainly a number but that the card reads ("2 weeks", "monthly", "$12.50", "30%", "12/01/2026") is kept
    // as stored: the card reads it with its own readers (ARC.oldDays, ARC.oldNum, ARC.oldDate) on the phone as on the
    // dashboard, and a phone write never removes it from Home Assistant (R8 3). Text nothing reads, a plain number out of
    // range, or a value of the wrong kind is fixed as before. (Without the card's readers, in Node: fixed as before.)
    const A = arc() || {};
    const reads = (f, v) => typeof v === "string" && typeof f === "function" && f(v) != null && f(v) !== "";
    const plain = (v) => /^\s*-?(\d+(\.\d+)?|\.\d+)\s*$/.test(v);
    const days = (o, k) => {
      if (unset(o[k])) return;
      // (text only within the range a plain number keeps, R9: "5000 days" is dropped as 5000 is)
      if (typeof o[k] === "string" && !plain(o[k]) && reads(A.oldDays, o[k]) && A.oldDays(o[k]) > 0 && A.oldDays(o[k]) <= 3650) return;
      const n = typeof o[k] === "number" ? o[k] : typeof o[k] === "string" ? Number(o[k]) : NaN;
      if (Number.isFinite(n) && n >= 0 && n <= 3650) o[k] = n; else delete o[k];
    };
    const text = (o, k) => { if (o[k] !== undefined && o[k] !== null && typeof o[k] !== "string") delete o[k]; };
    if (typeof d.id === "number") d.id = String(d.id);
    for (const k of ["buyer", "note", "what", "notes"]) text(d, k);
    if (typeof d.name === "string" && d.name.length > NAME_MAX) d.name = cut16(d.name, NAME_MAX);
    // numbers: a price is a real amount, a percent is 0 to 100, a count is a whole non-negative number
    // (keepOld, Leaflitter's Restore: text is a number only when it plainly is one, "12.5"; "1e3", "0x10" or "Infinity"
    // stay as typed for its own checks, never $1,000 / $16. Siphon passes nothing and reads as before; R7)
    // (Siphon too since R8: the same rule as Leaflitter's Restore, R7)
    const num = (v) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? (!plain(v) ? NaN : Number(v)) : NaN);
    // (text kept as typed: Leaflitter's Restore, any text; Siphon, text the card's ARC.oldNum reads)
    // (Siphon, R9: only when what it reads is in the range a plain number keeps, lo to hi: "150%", "-$5", "-3 fish",
    // "$20,000,000" are dropped as 150, -5, -3 and 20000000 are)
    const inRange = (v, lo, hi) => { const x = reads(A.oldNum, v) ? Number(A.oldNum(v)) : NaN; return Number.isFinite(x) && x >= lo && x <= hi; };
    const isText = (v, lo, hi) => typeof v === "string" && !Number.isFinite(num(v)) && (opts.keepOld || inRange(v, lo, hi));
    if (!unset(d.price)) {
      let n = num(d.price);
      // (keepOld: "$1,250.50" is 1250.5; a text price that isn't plainly a number, "12.99 each", is kept as typed)
      const t = typeof d.price === "string" ? d.price.trim().replace(/^\$\s*/, "") : "";
      if (opts.keepOld && !Number.isFinite(n) && /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) n = Number(t.replace(/,/g, ""));
      if (Number.isFinite(n) && n >= 0 && n <= 1e7) d.price = n; else if (!isText(d.price, 0, 1e7) || Number.isFinite(n)) delete d.price;
    }
    if (!unset(d.pct)) { const n = num(d.pct); if (Number.isFinite(n) && n >= 0 && n <= 100) d.pct = n; else if (!(isText(d.pct, 0, 100) && reads(A.oldNum, d.pct))) delete d.pct; }
    if (list === "log" && !unset(d.count)) { const n = num(d.count); if (Number.isFinite(n) && n >= 0 && n <= 1e6) d.count = n; else if (!isText(d.count, 0, 1e6)) delete d.count; }
    if (list !== "tanks") return;
    // rows are kept when they are objects with the text field the card reads: name (livestock, gear), k (water values), what (doses)
    for (const [k, key] of [["livestock", "name"], ["equipmentList", "name"], ["waterParams", "k"], ["doses", "what"]]) {
      if (d[k] === undefined) continue;
      if (!Array.isArray(d[k])) { delete d[k]; continue; }
      if (d[k].some((x) => !isObj(x) || typeof x[key] !== "string")) d[k] = d[k].filter((x) => isObj(x) && typeof x[key] === "string");
    }
    // a livestock count written as text ("lots") is kept as written (the card reads text as "not counted"); only a
    // number that is negative, too big or not finite is fixed. (A numeric text like "-3" is a number written as text: fixed too.)
    for (const g of d.livestock || []) {
      if (!unset(g.count)) {
        const n = num(g.count), isText = typeof g.count === "string" && !Number.isFinite(n);
        if (!isText && !(Number.isFinite(n) && n >= 0 && n <= 1e6)) g.count = 0;
      }
      if (g.name.length > NAME_MAX) g.name = cut16(g.name, NAME_MAX);
    }
    // (a Last in another shape the card reads, "12/01/2026", is kept: ARC.oldDate)
    for (const g of d.equipmentList || []) { if (!unset(g.last) && !validDate(g.last) && !reads(A.oldDate, g.last)) delete g.last; days(g, "every"); }
    text(d, "started");
    days(d, "wcDays"); days(d, "feedDays");
  }

  // A record that arrived from Home Assistant, cleaned the way a backup import cleans it.
  // Returns {summary, description, changed, bad}: bad is why the record can't be used at all (the sync leaves it alone).
  function cleanItem(list, it) {
    const d = isObj(it) && typeof it.description === "string" ? parseJson(it.description) : undefined;
    if (!isObj(d)) return { summary: it && it.summary, description: it && it.description, changed: false, bad: null };
    let summary = typeof it.summary === "string" ? it.summary : "";
    if (list === "log" && d.date !== undefined && d.date !== null && d.date !== "" && !readableDate(d.date)) return { summary, description: it.description, changed: false, bad: "not a real date" };
    const sc = scrubTree(d);
    if (sc.bad) return { summary, description: it.description, changed: false, bad: sc.bad };
    const before = sc.dropped ? "" : JSON.stringify(d);
    cleanRecord(list, d);
    if (summary.length > capOf(list)) summary = summary.slice(0, capOf(list));
    const after = JSON.stringify(d);
    const changed = after !== before || summary !== it.summary;
    return { summary, description: after === before ? it.description : after, changed, bad: null };
  }

  function countsOf(lists) {
    const tanks = (lists.tanks || []).map((x) => (x && parseJson(x.description)) || {});
    const archived = tanks.filter((t) => t.archived).length;
    return {
      tanks: tanks.length, activeTanks: tanks.length - archived, archivedTanks: archived,
      log: (lists.log || []).length, supplies: (lists.supplies || []).length, deleted: (lists.deleted || []).length,
    };
  }

  // A list whose text is at least this long keeps only the changed stretch in the save journal
  const BIG_LIST = 200000;
  // What an old list differs from a new one by: the items before and after the changed stretch are shared (the same
  // objects), so only the old items of that stretch are kept. null when that is most of the list (it is kept whole then).
  function patchBack(old, next) {
    const a = old.length, b = next.length, m = Math.min(a, b);
    let p = 0; while (p < m && old[p] === next[p]) p++;
    let s = 0; while (s < m - p && old[a - 1 - s] === next[b - 1 - s]) s++;
    const mid = old.slice(p, a - s);
    return mid.length * 4 > a ? null : { n: b, p, s, mid };
  }

  // ---- small settings files (maintdays.json, sitter.json): written to <file>.new first, then <file>, as the lists are,
  // so a write cut off by a kill or a full phone leaves one whole copy. readSide gives the first copy that parses (JSON),
  // and says when the spare was used or nothing good was left (the damaged text kept as <file>.damaged.json), so the start
  // can say so instead of losing the settings silently (Duet E13 #8). ----
  async function writeSide(backend, name, text) { await backend.write(`${name}.new`, text); await backend.write(name, text); }
  async function readSide(backend, name) {
    const rd = async (f) => { try { return await backend.read(f); } catch (e) { return null; } };
    const ok = (t) => { if (typeof t !== "string" || !t) return false; try { JSON.parse(t); return true; } catch (e) { return false; } };
    const main = await rd(name), spare = await rd(`${name}.new`);
    if (ok(main)) return { text: main, problem: null };
    // (an empty file with no spare, or an empty spare too, is a file emptied on purpose: Undo Last Import puts back "never saved")
    if (!main && !spare) return { text: null, problem: null };
    if (ok(spare)) return { text: spare, spare: true, problem: `${name} was damaged, so its spare copy was used` };
    const bad = main || spare, base = name.replace(/\.json$/, "");
    try { await backend.write(`${base}.damaged.json`, bad); } catch (e) { /* the note still says it */ }
    return { text: null, damaged: true, problem: `${name} was damaged and no good copy was left, so its text was kept as ${base}.damaged.json` };
  }

  // ---- the store ----
  class Store {
    constructor(backend) { this.backend = backend; this.lists = { tanks: [], log: [], supplies: [], deleted: [] }; this.meta = {}; this.lost = {}; this.problems = []; this._disk = {}; this._diskArr = {}; this._noCopy = {}; this._fromSpare = {}; this._pending = null; }

    // Each list is written to <name>.json.new first, then <name>.json, so a crash mid-save
    // always leaves one complete copy; load() falls back to the .new copy if the main one is damaged.
    async _readList(name) {
      let damaged = null, mainGone = false, firstArr = null;
      // how many records in a list file are damaged: not an item, a description that isn't text, or one that is text
      // but not a whole record (cut short). A file that parses but holds damaged records isn't taken over a whole
      // spare (Duet E13 #6): the spare is used and the damaged main copy kept as <name>.damaged.json.
      const badIn = (arr) => { let n = 0; for (const x of arr) { if (!goodItem(x)) { n++; continue; } const d = x.description; if (d && (d[0] === "{" || d[0] === "[")) { try { JSON.parse(d); } catch (e) { n++; } } } return n; };
      for (const file of [`${name}.json`, `${name}.json.new`]) {
        const text = await this.backend.read(file);
        if (text == null) { if (!file.endsWith(".new")) mainGone = true; continue; }
        const arr = parseJson(text);
        if (Array.isArray(arr)) {
          const nBad = arr.length ? badIn(arr) : 0;
          if (nBad && !file.endsWith(".new")) { firstArr = { arr, text, nBad, file }; continue; } // look at the spare first
          if (firstArr && (nBad || !arr.length)) break; // the spare is no better (or empty): the main copy, its damaged records left out
          // the main copy was damaged (or never written) and the spare one is good: load() writes the main copy
          // once the journal has been looked at (writing it now would hide that a save was cut off)
          if (file.endsWith(".new") && (mainGone || firstArr || this.problems.some((p) => p.startsWith(`${name}.json `)))) this._fixMain[name] = true;
          if (firstArr) {
            try { await this.backend.write(`${name}.damaged.json`, firstArr.text); this.problems.push(`${name}.json had ${firstArr.nBad} damaged ${firstArr.nBad === 1 ? "record" : "records"}, so its spare copy was used (the damaged file was kept as ${name}.damaged.json)`); }
            catch (e) { this.problems.push(`${name}.json had ${firstArr.nBad} damaged ${firstArr.nBad === 1 ? "record" : "records"}, so its spare copy was used`); }
          }
          this._diskArr[name] = arr; // its fingerprint is worked out only if something asks (a journal to check, the next save)
          if (file.endsWith(".new")) this._fromSpare[name] = true;
          return this._usable(arr, file);
        }
        this.problems.push(`${file} was damaged`);
        if (damaged == null) damaged = text;
      }
      // the main copy parses but holds damaged records, and there's no better spare: it is used, its damaged records left
      // out, and the whole file kept as <name>.damaged.json before the next save writes over it
      if (firstArr) {
        try { await this.backend.write(`${name}.damaged.json`, firstArr.text); this.problems.push(`${firstArr.nBad} damaged ${firstArr.nBad === 1 ? "record" : "records"} in ${name}.json (no good spare copy; the file was kept as ${name}.damaged.json)`); }
        catch (e) { this.problems.push(`${firstArr.nBad} damaged ${firstArr.nBad === 1 ? "record" : "records"} in ${name}.json (no good spare copy)`); }
        this._diskArr[name] = firstArr.arr;
        const good = firstArr.arr.filter(goodItem);
        return good.length === firstArr.arr.length ? firstArr.arr : good;
      }
      // no good copy at all: keep what was there before the next save writes over it
      if (damaged != null) {
        try { await this.backend.write(`${name}.damaged.json`, damaged); this.problems.push(`no good copy of ${name} was left, so it starts empty (the damaged text was kept as ${name}.damaged.json)`); }
        catch (e) { this.problems.push(`no good copy of ${name} was left, and the damaged text couldn't be kept`); }
      }
      this._disk[name] = listPrint([]);
      if (damaged != null) this._noCopy[name] = true;
      this.lost[name] = true; // both files gone (or both damaged): the list starts empty, and a sync has to know it didn't start that way
      if (damaged == null) this._absent[name] = true; // (no file at all: load() decides whether it was ever there)
      return [];
    }
    // the fingerprint of what a list's file holds (worked out the first time it is needed)
    _dh(name) {
      if (!(name in this._disk) && this._diskArr[name]) { this._disk[name] = listPrint(this._diskArr[name]); }
      return this._disk[name];
    }
    // does the list's file hold what this fingerprint names (either kind: printIs)?
    _dhIs(name, h) {
      if (typeof h !== "string") return false;
      if (h[0] === "L") return this._dh(name) === h;
      return this._diskArr[name] ? printIs(this._diskArr[name], h) : this._dh(name) === listPrint([]) && h === hashText("[]");
    }
    // items the card would choke on (null, not an object, no description text) are left out, and said so
    _usable(arr, where) {
      const good = arr.filter(goodItem);
      if (good.length !== arr.length) this.problems.push(`${arr.length - good.length} unreadable ${arr.length - good.length === 1 ? "item" : "items"} in ${where} left out`);
      return good.length === arr.length ? arr : good;
    }
    async load() {
      this.problems = []; this.lost = {}; this._absent = {}; this._disk = {}; this._diskArr = {}; this._noCopy = {}; this._fromSpare = {}; this._fixMain = {}; this._pending = null; this._journalStuck = false; this.full = false; this.undone = null; this.undoneRedo = null; this.recovered = null;
      for (const name of LISTS) this.lists[name] = await this._readList(name);
      // a save that touched several lists and didn't finish: the journal holds all of them, so finish it.
      // Only when the files are still where that save left them: each one holds what it held before the
      // save (the journal keeps a fingerprint of that) or what the save was writing. If anything else has
      // been saved since, the journal is old news and replaying it would undo newer changes.
      const j = parseJson((await this.backend.read(JOURNAL)) || "");
      let clearJ = false; // the journal is cleared last, so a start stopped part-way does all of this again
      const listsOk = (o) => isObj(o) && Object.keys(o).length && Object.keys(o).every((n) => LISTS.includes(n) && Array.isArray(o[n]));
      const patchOk = (o) => isObj(o) && Object.keys(o).every((n) => LISTS.includes(n) && isObj(o[n]) && Array.isArray(o[n].mid) && [o[n].n, o[n].p, o[n].s].every((x) => Number.isInteger(x) && x >= 0) && o[n].p + o[n].s <= o[n].n);
      const hasPatch = isObj(j) && j.patch !== undefined && patchOk(j.patch) && Object.keys(j.patch).length > 0;
      if (isObj(j) && (listsOk(j.back) || (hasPatch && (j.back === undefined || isObj(j.back) && Object.keys(j.back).every((n) => LISTS.includes(n) && Array.isArray(j.back[n]))))) && isObj(j.before) && isObj(j.after)) {
        // a save that didn't finish (the app stopped, or storage failed and the app was closed before it could
        // put things back). The app never said "saved" for it, so it is undone: every list goes back to what
        // it held before. Only when the files are still where that save left them (each holds what it held
        // before or what the save was writing); if they all hold the new version, the save did finish.
        const names = [...Object.keys(j.back || {}), ...(hasPatch ? Object.keys(j.patch) : [])];
        const isAfter = (n) => this._dhIs(n, j.after[n]);
        const isBefore = (n) => this._dhIs(n, j.before[n]);
        // (a list read from its spare copy was still being written: that save did not finish)
        // (a save the app said had failed is never finished, even when every file holds the new version)
        let failed = false;
        try { const f = parseJson((await this.backend.read(FAILED_FILE)) || ""); failed = isObj(f) && typeof j.key === "string" && f.key === j.key; } catch (e) { failed = false; }
        if (!failed && names.every((n) => isAfter(n) && !this._fromSpare[n])) clearJ = true; // finished; only the journal wasn't cleared
        else if (names.every((n) => isAfter(n) || isBefore(n) || (this._noCopy[n] && !(hasPatch && j.patch[n])))) {
          const changed = names.filter((n) => !isBefore(n));
          const cur0 = { ...this.lists };
          for (const n of changed) {
            if (j.back && j.back[n]) { this.lists[n] = this._usable(j.back[n], "the unfinished change"); continue; }
            // a big list: the old one is the new one (what the files hold) with the changed stretch put back
            const q = j.patch[n], cur = this.lists[n];
            const old = cur.length === q.n ? cur.slice(0, q.p).concat(q.mid, cur.slice(q.n - q.s)) : null;
            if (old && printIs(old, j.before[n])) this.lists[n] = this._usable(old, "the unfinished change");
            else this.problems.push(`an unfinished change to ${n} could not be undone, because the saved copy doesn't match the journal`);
          }
          // a list whose two files were both torn by that save is whole again (put back from the journal): not lost (it used to
          // stay flagged lost, so the automatic backup was skipped and a sync warned of missing data: data safety test783)
          for (const n of names) if (this.lists[n] !== cur0[n] || this._noCopy[n]) { delete this.lost[n]; delete this._absent[n]; }
          // (said even when nothing needed writing back: the app may have been stopped again while it was undoing)
          this.undone = names;
          // what was undone, so the app can name it and offer Redo (a journal from 1.0.2 or older has no `redo`)
          this.undoneRedo = this._redoOf(j.redo);
          // a file torn by that cut-off save is expected, and what it held is replaced by the undo: no alarm for it
          this.problems = this.problems.filter((p) => !names.some((n) => p.startsWith(`${n}.json`) || p.startsWith(`no good copy of ${n} `)));
          clearJ = await this._writeOrPend(changed);
        } else { this.problems.push(`an unfinished change to ${names.join(", ")} from an earlier session was left out, because newer changes were saved after it`); clearJ = true; }
      } else if (isObj(j) && listsOk(j.lists)) {
        // a journal from an older build holds the new version of each list, so it is finished instead
        const names = Object.keys(j.lists);
        const isAfter = (n) => this._dh(n) === listPrint(j.lists[n]);
        let fits;
        // (a file with no readable copy was being written when the app stopped: the journal is what it should hold)
        if (isObj(j.before)) fits = names.every((n) => isAfter(n) || this._dhIs(n, j.before[n]) || this._noCopy[n]);
        else {
          // no fingerprints either. The only clock it has is its own `at`, and the records carry the time they
          // were last changed, so: it is replayed only if no file it covers holds a record changed at or after
          // the time the journal was written (that file was saved later, so the journal is stale). A file that
          // already holds exactly what the journal was writing always fits.
          const stampOf = (it) => { const d = (goodItem(it) && parseJson(it.description)) || {}; return Math.max(...[d.updated, d.ts, d.deleted].map((x) => (typeof x === "number" && Number.isFinite(x) ? x : 0))); };
          fits = typeof j.at === "number" && names.every((n) => isAfter(n) || !this.lists[n].some((it) => stampOf(it) >= j.at));
        }
        if (!fits) { this.problems.push(`an unfinished change to ${names.join(", ")} from an earlier session was left out, because newer changes were saved after it`); clearJ = true; }
        else if (!names.every(isAfter)) {
          for (const n of names) { this.lists[n] = this._usable(j.lists[n], "the unfinished change"); delete this.lost[n]; delete this._absent[n]; }
          this.recovered = names;
          clearJ = await this._writeOrPend(names);
        } else clearJ = true;
      } else if (isObj(j)) clearJ = true;
      // lists read from their spare copy, and lists with no good copy at all (their damaged text is kept as
      // <name>.damaged.json): write them out whole now, so the next start doesn't trip over the same files
      for (const n of LISTS) {
        if ((!this._fixMain[n] && !this._noCopy[n]) || (this._pending && this._pending[n])) continue;
        try {
          if (this._fixMain[n] && !this._noCopy[n]) await this._repairMain(n);
          else await this.saveList(n);
        } catch (e) { /* the next save writes both copies anyway */ }
      }
      if (clearJ) await this._clearJournal();
      this.meta = parseJson((await this.backend.read("meta.json")) || "{}") || {};
      // A list with no file at all (nothing damaged) was usually never written: supplies.json comes with the first supply,
      // deleted.json with the first delete, log.json with the first entry, and a fresh phone has none. Counting those as
      // lost made every new phone look damaged, so the automatic backup and Cloud Backup never ran (audit 2026-12-23,
      // test431). Only tanks missing beside other lists is lost here; a synced list that vanished is still caught by the
      // sync itself (its last-sync memory has records the empty list doesn't).
      // A list the last sync knew records in stays lost, so a record added before the next sync can't hide it.
      const some = LISTS.some((n) => !this._absent[n]);
      let synced = {};
      if (LISTS.some((n) => this._absent[n])) { try { const st = parseJson((await this.backend.read(STATE_FILE)) || ""); synced = (isObj(st) && isObj(st.base) && isObj(st.base.lists) && st.base.lists) || {}; } catch (e) { /* unreadable: no memory of a sync */ } }
      for (const n of LISTS) if (this._absent[n] && !(n === "tanks" && some) && !(isObj(synced[n]) && Object.keys(synced[n]).length)) delete this.lost[n];
      await this._keepLost();
      this._warmSoon();
      return this;
    }
    // The first save needs each list file's fingerprint (the journal's "before"); for a big log that is a whole second of
    // work on a cheap phone. Worked out when the phone is idle after start instead (the same hash _dh makes, only earlier;
    // a save before then works it out itself). Only where requestIdleCallback exists (the app's WebView). Test: test1932.
    _warmSoon() {
      if (typeof window === "undefined" || typeof window.requestIdleCallback !== "function") return;
      const g = window;
      const names = LISTS.filter((n) => !(n in this._disk) && this._diskArr[n]);
      // then FishLogic's ids of every log entry (its first save would read them all)
      const next = () => { const n = names.shift(); if (!n) { g.requestIdleCallback(() => { try { if (g.FishLogic && g.FishLogic.warmIds) g.FishLogic.warmIds(this.lists.log); } catch (e) { /* read at the save */ } }, { timeout: 5000 }); return; } g.requestIdleCallback(() => { try { this._dh(n); } catch (e) { /* the save works it out */ } next(); }, { timeout: 5000 }); };
      next();
    }
    // Remember which lists were missing until a sync has copied them back from Home Assistant (a restart
    // in between must not forget it, and a new record added to the empty list doesn't make it any less lost).
    // Only kept when the phone has synced before: a fresh phone has nothing to lose.
    async _keepLost() {
      let was = [];
      try { const a = parseJson((await this.backend.read(LOST_FILE)) || ""); if (Array.isArray(a)) was = a.filter((n) => LISTS.includes(n)); } catch (e) { /* unreadable: nothing remembered */ }
      for (const n of was) this.lost[n] = true;
      const names = LISTS.filter((n) => this.lost[n]);
      if (names.length === was.length && names.every((n) => was.includes(n))) return;
      try { if ((await this.backend.read(STATE_FILE)) || "") await this.backend.write(LOST_FILE, JSON.stringify(names)); } catch (e) { /* the flag still holds until the app closes */ }
    }
    async clearLost() {
      this.lost = {};
      try { if ((await this.backend.read(LOST_FILE)) || "") await this.backend.write(LOST_FILE, ""); } catch (e) { /* harmless: the sync ignores it when nothing is missing */ }
    }
    // At start-up: write lists that load() changed (an undo, or an old journal finished) and clear the journal.
    // If storage won't take it (full), the app still opens with the lists as they should be; they are written
    // before the next save (finishPending), and until then the journal on disk still does the same on a restart.
    async _writeOrPend(names) {
      try { for (const n of names) await this.saveList(n); }
      catch (e) {
        this._pending = Object.fromEntries(names.map((n) => [n, this.lists[n]]));
        this.full = true;
        return false;
      }
      return true;
    }
    async _clearJournal() { try { await this.backend.write(JOURNAL, ""); } catch (e) { this._journalStuck = true; } }
    // The main copy was torn and the ".new" copy is the good one: the good copy is never written over while it is
    // the only one. The main file is written directly (a cut-off write leaves ".new" whole, and the next start repairs again).
    async _repairMain(name) {
      const text = JSON.stringify(this.lists[name]);
      this._disk[name] = null; delete this._diskArr[name];
      await this.backend.write(`${name}.json`, text);
      this._disk[name] = listPrint(this.lists[name]);
    }
    // text/hash: the list's text and fingerprint when the caller has already made them (a big list is stringified once per
    // save); the text is always this.lists[name]'s
    async saveList(name, text = JSON.stringify(this.lists[name]), hash = null) {
      this._disk[name] = null; // unknown until both copies are written
      delete this._diskArr[name];
      // normally the spare (.new) first, then the main copy; when the main copy is the damaged one (the list was read from
      // the spare), the main copy first, so the only good copy is never written over before the other is whole again
      if (this._fixMain && this._fixMain[name]) { await this.backend.write(`${name}.json`, text); await this.backend.write(`${name}.json.new`, text); delete this._fixMain[name]; }
      else { await this.backend.write(`${name}.json.new`, text); await this.backend.write(`${name}.json`, text); }
      this._disk[name] = hash || listPrint(this.lists[name]);
    }
    // A save that failed, and whose files couldn't be put back straight away either (storage still failing).
    // The app already shows the lists as they were before it and said "not saved", so the files are put back
    // to match here, before anything else is saved. Nothing on screen changes. Returns true when it wrote
    // something; throws if storage still won't write (it stays pending, and the journal undoes it on the
    // next start).
    async finishPending() {
      const p = this._pending;
      if (!p) return false;
      for (const n of Object.keys(p)) this.lists[n] = p[n];
      for (const n of Object.keys(p)) await this.saveList(n);
      this._pending = null;
      try { await this.backend.write(JOURNAL, ""); } catch (e) { this._journalStuck = true; }
      return true;
    }
    // Swap in new arrays for some lists and save them. The lists as they were go to the journal first, so a
    // save cut off part-way (a log entry without its tank change, half an import) is undone on the next start.
    // If saving fails while the app keeps running, the old lists are put back.
    async _saveAll(next, redo) {
      const names = Object.keys(next);
      await this.finishPending();
      // a journal that couldn't be cleared earlier (its change is fully saved, or fully put back) must go
      // before anything else is saved, or the next start would replay it over newer data
      if (this._journalStuck) { await this.backend.write(JOURNAL, ""); this._journalStuck = false; }
      // every save goes to the journal first, holding the lists as they were: if it is cut off, it is undone
      // (a big list keeps only what differs from the new one, not a whole second copy of itself)
      const before = {}, after = {}, back = {}, patch = {}, texts = {};
      for (const name of names) {
        before[name] = this._dh(name) || listPrint(this.lists[name]);
        texts[name] = JSON.stringify(next[name]);
        after[name] = listPrint(next[name]);
        const p = texts[name].length >= (this.bigList || BIG_LIST) ? patchBack(this.lists[name], next[name]) : null;
        if (p) patch[name] = p; else back[name] = this.lists[name];
      }
      const key = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; // names this save (FAILED_FILE)
      const jdoc = Object.keys(patch).length ? { at: Date.now(), key, before, after, back, patch } : { at: Date.now(), key, before, after, back };
      // the change itself (applyOps' ops), when it is small: if the save is cut off and undone on the next start, the app can
      // say what was undone and save it again (Redo; s-fishroom: "6 of 11 feeds, with no word on which were lost")
      if (Array.isArray(redo) && redo.length) { const t = JSON.stringify(redo); if (t.length <= REDO_MAX) jdoc.redo = redo; }
      await this.backend.write(JOURNAL, JSON.stringify(jdoc));
      const prev = {};
      for (const name of names) { prev[name] = this.lists[name]; this.lists[name] = next[name]; }
      try { for (const name of names) await this.saveList(name, texts[name], after[name]); }
      catch (e) {
        // not saved: the app goes back to the lists as they were, and so do the files
        Object.assign(this.lists, prev);
        // said first, in a file of its own (the journal is never written over here: a torn journal can't undo anything): a
        // write can report an error after it has written the file, so every file may hold the new version, and if putting
        // them back fails too, the next start would take the save as finished (data safety test783)
        try { await this.backend.write(FAILED_FILE, JSON.stringify({ key })); } catch (e3) { /* storage failing: as before */ }
        let putBack = false;
        try { for (const name of names) await this.saveList(name); putBack = true; await this.backend.write(JOURNAL, ""); }
        catch (e2) {
          // put back but the journal won't clear: clear it before the next save. Not put back: put the files
          // back before the next save (or the journal undoes it on the next start).
          if (putBack) this._journalStuck = true; else this._pending = prev;
        }
        throw e;
      }
      // the change is saved; a journal that won't clear is retried before the next save
      try { await this.backend.write(JOURNAL, ""); } catch (e) { this._journalStuck = true; }
    }
    async saveMeta() { await this.backend.write("meta.json", JSON.stringify(this.meta)); }
    counts() { return countsOf(this.lists); }
    isEmpty() { return LISTS.every((n) => !this.lists[n].length); }

    // Replace everything on the phone with a parsed backup.
    async importBackup(parsed) {
      if (!parsed || !parsed.ok) throw new Error("Nothing to import");
      await this.finishPending();
      const next = {}; for (const name of LISTS) next[name] = parsed.lists[name];
      await this._saveAll(next);
      await this.clearLost();
      // a backup's Stocking Planner plans join this phone's (by id; none is removed). A backup without plans leaves them alone.
      if (Array.isArray(parsed.plans) && parsed.plans.length) { try { const G = typeof window !== "undefined" ? window : globalThis; if (G.ARC && G.ARC.PLANS) G.ARC.PLANS.merge(parsed.plans); } catch (e) { /* the plans are extra: the lists are saved */ } }
      // and its own species join this phone's the same way (by id; none is removed)
      if (Array.isArray(parsed.ownSpecies) && parsed.ownSpecies.length) { try { const G = typeof window !== "undefined" ? window : globalThis; if (G.ARC && G.ARC.OWNSP) G.ARC.OWNSP.merge(parsed.ownSpecies); } catch (e) { /* the species are extra: the lists are saved */ } }
      // the import date is only for show: all the lists are saved, so a failure here doesn't undo the import
      this.meta = { ...this.meta, importedAt: new Date().toISOString(), backupExported: parsed.exported || null };
      this.metaFailed = false;
      try { await this.saveMeta(); } catch (e) { this.metaFailed = true; }
      // read it back so what we show is what's actually stored
      const check = await new Store(this.backend).load();
      const a = JSON.stringify(check.counts()), b = JSON.stringify(parsed.counts);
      if (a !== b) throw new Error("Saved data didn't match the backup when read back");
      return check.counts();
    }
    // Put back whole lists (the copy saved before the last sync). Journalled, so it's all or nothing.
    async restoreLists(lists) {
      if (!isObj(lists) || !LISTS.every((n) => Array.isArray(lists[n]))) throw new Error("That saved copy is damaged");
      const next = {}; for (const n of LISTS) next[n] = lists[n].slice();
      await this._saveAll(next);
      await this.clearLost();
      return this.counts();
    }

    // Apply todo-list changes (from FishLogic, or the card's own todo calls) and save the lists they touch.
    // Every op is checked before anything changes, so a bad op leaves the phone data as it was.
    async applyOps(ops) {
      await this.finishPending(); // a cut-off change is finished first, so these changes go on top of it
      const next = {};
      const get = (name) => {
        if (!LISTS.includes(name)) throw new Error(`Unknown list ${name}`);
        return next[name] || (next[name] = this.lists[name].slice());
      };
      const added = [];
      for (const op of ops || []) {
        const arr = get(op.list);
        if (op.op === "add") {
          if (typeof op.summary !== "string" || !op.summary.trim()) throw new Error("An item needs a name");
          const it = { uid: newUid(), summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) };
          arr.push(it); added.push(it.uid);
        } else if (op.op === "update" || op.op === "remove") {
          const i = arr.findIndex((x) => x.uid === op.uid);
          if (i < 0) throw new Error(`Item not found in ${op.list}`);
          if (op.op === "remove") arr.splice(i, 1);
          else {
            const it = { ...arr[i] };
            if (op.rename != null) it.summary = String(op.rename);
            if (op.description != null) it.description = String(op.description);
            if (op.status) it.status = op.status === "completed" ? "completed" : "needs_action";
            arr[i] = it;
          }
        } else throw new Error(`Unknown change ${op.op}`);
      }
      await this._saveAll(next, ops);
      return added;
    }
    // the journal's `redo` (applyOps' ops), checked, with what each item it changes held when it was undone (Redo only
    // goes ahead while they still hold that): {ops, want, what: ["Endler Colony · Fed", ...], adds, others}
    _redoOf(redo) {
      if (!Array.isArray(redo) || !redo.length) return null;
      const okOp = (o) => isObj(o) && LISTS.includes(o.list) && (o.op === "add" ? typeof o.summary === "string" && o.summary.trim() : (o.op === "update" || o.op === "remove") && typeof o.uid === "string");
      if (!redo.every(okOp)) return null;
      const want = {};
      for (const o of redo) {
        if (o.op === "add") continue;
        const it = this.lists[o.list].find((x) => x.uid === o.uid);
        if (!it) return null; // (an item the change edited isn't there: it can't be saved again as it was)
        want[`${o.list}\u0000${o.uid}`] = JSON.stringify(it);
      }
      const adds = redo.filter((o) => o.op === "add");
      const logAdds = adds.filter((o) => o.list === "log");
      return { ops: redo, want, what: (logAdds.length ? logAdds : adds).map((o) => String(o.summary)), adds: adds.length, others: redo.length - adds.length };
    }
    // Save again the change that was undone at start (undoneRedo), as one save. Refused when anything it touches changed
    // since, or what it adds is already there again (logged again by hand): nothing is saved twice.
    async redoUndone() {
      const u = this.undoneRedo;
      if (!u) throw new Error("There's nothing to redo");
      const ids = {};
      const idsOf = (n) => ids[n] || (ids[n] = new Set(this.lists[n].map((x) => { const d = parseJson(x.description); return isObj(d) && d.id != null ? String(d.id) : null; }).filter(Boolean)));
      for (const o of u.ops) {
        if (o.op === "add") {
          const d = parseJson(o.description || ""), id = isObj(d) ? d.id : null;
          if (id != null && id !== "" && idsOf(o.list).has(String(id))) throw new Error("It's already saved again");
          continue;
        }
        const it = this.lists[o.list].find((x) => x.uid === o.uid);
        if (!it || JSON.stringify(it) !== u.want[`${o.list}\u0000${o.uid}`]) throw new Error("Something it changes was changed since. Log it again instead");
      }
      await this.applyOps(u.ops);
      this.undoneRedo = null;
      return u;
    }
    records(name) { return this.lists[name].map((it) => ({ ...it, data: parseJson(it.description) || {} })); }
  }

  // "11 Log Entries (Endler Colony · Fed, Cory Breeding · Fed, Cichlid Tank · Fed +8 More)": what an undone change (Store.undoneRedo) held
  function undoneWords(u) {
    if (!u || !Array.isArray(u.what)) return "";
    const n = u.what.length, logs = u.ops && u.ops.some((o) => o.op === "add" && o.list === "log");
    const head = n ? `${n} ${logs ? (n === 1 ? "Log Entry" : "Log Entries") : n === 1 ? "New Item" : "New Items"}` : `${u.others} ${u.others === 1 ? "Change" : "Changes"}`;
    return n ? `${head} (${u.what.slice(0, 3).join(", ")}${n > 3 ? ` +${n - 3} More` : ""})` : head;
  }
  function defaultBackend(g) {
    const fs = g && g.Capacitor && g.Capacitor.Plugins && g.Capacitor.Plugins.Filesystem;
    if (fs && g.Capacitor.isNativePlatform && g.Capacitor.isNativePlatform()) return capacitorBackend(fs);
    return localStorageBackend(g.localStorage);
  }

  return { Store, LISTS, JOURNAL, undoneWords, parseBackup, cleanItem, NAME_MAX, countsOf, validDate, hashText, memoryBackend, capacitorBackend, localStorageBackend, defaultBackend, BACKUP_FORMAT, BACKUP_VERSION, LINE_MAX, readSide, writeSide, listPrint };
});
