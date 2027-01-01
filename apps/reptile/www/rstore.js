// Corkbark (the Reptile Room app): the phone database. Lists are kept in Home Assistant's todo-item shape ({uid, summary, status,
// description: JSON}) so the same records can be synced with the Reptile Room dashboard card later. Every save writes
// the new copy and keeps the one before it (<name>.bak); start-up reads the newest copy that parses.
// Backends: the app's private data folder (Capacitor Filesystem) on a phone, localStorage in a browser or a test.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReptileStore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const LISTS = ["animals", "log", "freezer", "supplies", "deleted"];
  const FILES = [...LISTS.map((l) => `${l}.json`), "settings.json"], JOURNAL = "journal.json";
  // a short fingerprint of a file's text (null: no file), for the journal's "what it held before"
  const fp = (t) => { if (t == null) return null; let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return `${t.length}:${h.toString(36)}`; };
  const FORMAT = "reptile-room-backup", VERSION = 1; // (the file format's name: never changes with the app's name)
  const APP = () => (typeof window !== "undefined" && window.REPTILE_CONFIG && window.REPTILE_CONFIG.appName) || "Corkbark";
  const parse = (t) => { try { return JSON.parse(t); } catch (e) { return undefined; } };
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const goodItem = (x) => isObj(x) && typeof x.description === "string" && typeof x.summary === "string";
  // a real calendar day, "YYYY-MM-DD" (not Feb 30)
  const calDate = (s) => { const m = typeof s === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false; const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3]; };
  // other date shapes the app reads (rmodel.js readDate): "2026-12-18T10:00", "2026/12/20", "12/20/2026", "Dec 21, 2026"
  const readDate = (v) => { if (calDate(v)) return v; const RM = typeof window !== "undefined" && window.ReptileModel ? window.ReptileModel : typeof require === "function" ? (() => { try { return require("./rmodel.js"); } catch (e) { return null; } })() : null; return RM && RM.readDate ? RM.readDate(v) : ""; };
  let seq = 0;
  const newUid = () => `local-${Date.now().toString(36)}-${(++seq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  function localBackend(ls, prefix = "reptileroom/") {
    return {
      async read(n) { try { return ls.getItem(prefix + n); } catch (e) { return null; } },
      async write(n, t) { ls.setItem(prefix + n, t); },
      async remove(n) { try { ls.removeItem(prefix + n); } catch (e) { /* gone already */ } },
      // the names of the files kept directly in the folder, or in its sub-folder `sub` (for the photo tidy and move)
      async list(sub) { const pre = prefix + (sub ? `${sub}/` : ""), out = []; try { for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(pre) && !k.slice(pre.length).includes("/")) out.push(k.slice(pre.length)); } } catch (e) { return null; } return out; },
    };
  }
  function capBackend(fs) {
    const o = (n) => ({ path: `reptileroom/${n}`, directory: "DATA", encoding: "utf8" });
    return {
      // "no such file" is normal (nothing saved yet) and reads as null. Any other failure (storage busy, an i/o error)
      // must never look like an empty list, or the next save would write over real data (Duet E13 #1): when the file is
      // there, the error is thrown.
      async read(n) {
        try { const r = await fs.readFile(o(n)); return typeof r.data === "string" ? r.data : null; } catch (e) {
          let there = false;
          if (typeof fs.stat === "function") { try { await fs.stat({ path: `reptileroom/${n}`, directory: "DATA" }); there = true; } catch (e2) { there = false; } }
          if (there) throw new Error(`Couldn't read ${n}: ${(e && e.message) || e}`);
          return null;
        }
      },
      async write(n, t) { await fs.writeFile({ ...o(n), recursive: true, data: t }); },
      async remove(n) { try { await fs.deleteFile({ path: `reptileroom/${n}`, directory: "DATA" }); } catch (e) { /* gone already */ } },
      // when a file was last written (ms), for dating a photo kept before the timeline
      // (files only: the photos/ folder isn't a name in the list)
      async list(sub) { try { const r = await fs.readdir({ path: sub ? `reptileroom/${sub}` : "reptileroom", directory: "DATA" }); return (r.files || []).filter((f) => typeof f === "string" || f.type !== "directory").map((f) => (typeof f === "string" ? f : f.name)); } catch (e) { return sub ? [] : null; } },
      async stat(n) { try { const r = await fs.stat({ path: `reptileroom/${n}`, directory: "DATA" }); const t = +r.mtime || +r.ctime; return t > 0 ? t : null; } catch (e) { return null; } },
    };
  }
  function pickBackend() {
    const C = typeof window !== "undefined" && window.Capacitor;
    const fs = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Filesystem;
    if (fs) return capBackend(fs);
    return localBackend(typeof localStorage !== "undefined" ? localStorage : { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  }

  // ---------- the photo timeline's pure parts (tests reach them as ReptileStore.PT) ----------
  const DAYMS = 86400000;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const ymd = (x) => { if (typeof x === "string" && readDate(x)) { const [y, m, d] = readDate(x).split("-").map(Number); return { y, m: m - 1, d }; } if (typeof x !== "number" || !(x > 0)) return null; const t = new Date(x); return isNaN(t) ? null : { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() }; };
  const dayNo = (p) => Math.round(Date.UTC(p.y, p.m, p.d) / DAYMS);
  const PT = {
    CAP_MAX: 140,
    cap: (c) => (typeof c === "string" ? c.replace(/\s+/g, " ").trim().slice(0, 140) : ""),
    okData: (v) => typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
    // newest first
    order: (list) => list.slice().sort((a, b) => b.at - a.at),
    // exactly one cover (the first marked one, else the newest)
    fixCover: (list) => { const c = list.find((e) => e.cover) || PT.order(list)[0]; list.forEach((e) => { e.cover = e === c; }); return list; },
    // "Mar 4, 2026"
    dateText: (at) => { const p = ymd(at); return p ? `${MON[p.m]} ${p.d}, ${p.y}` : ""; },
    // whole calendar months and all the days from a to b (a before b); null when either isn't a date
    span: (a, b) => {
      let p = ymd(a), q = ymd(b); if (!p || !q) return null;
      if (dayNo(q) < dayNo(p)) [p, q] = [q, p];
      // (a month is full on the same day, or on the month's last day when it is shorter: a Feb 29 hatchling is a year
      // older on Feb 28, as the share card counts; Stephen, Jan 1 2027, test7002)
      let months = (q.y - p.y) * 12 + (q.m - p.m); if (q.d < Math.min(p.d, new Date(Date.UTC(q.y, q.m + 1, 0)).getUTCDate())) months--;
      return { months, days: dayNo(q) - dayNo(p) };
    },
    // "1 Yr 3 Mo", "5 Months", "12 Days" (Title Case: these sit in labels)
    spanText: (s) => {
      if (!s) return "";
      if (s.months < 1) return `${s.days} ${s.days === 1 ? "Day" : "Days"}`;
      if (s.months < 12) return `${s.months} ${s.months === 1 ? "Month" : "Months"}`;
      const y = Math.floor(s.months / 12), m = s.months % 12;
      return `${y} Yr${m ? ` ${m} Mo` : ""}`;
    },
    // the animal's age at a photo: Corkbark has no hatch date, so how long it had been home ("Owned 1 Yr 3 Mo");
    // "" with no acquired date or a photo from before it came home
    ageText: (acquired, at) => {
      const p = typeof acquired === "string" ? ymd(acquired) : null, q = ymd(at); if (!p || !q || dayNo(q) < dayNo(p)) return "";
      const s = PT.span(acquired, at);
      return s.days === 0 ? "First Day Home" : `Owned ${PT.spanText(s)}`;
    },
    // an animal's age at a photo: "Age 2 Yr 1 Mo" from its Hatched date when it has one (photos from before it hatched
    // get none), else how long it had been home (ageText from Acquired)
    animalAge: (a, at) => {
      const h = a ? readDate(a.hatched) : "";
      if (!h) return PT.ageText(a && a.acquired, at);
      const p = ymd(h), q = ymd(at); if (!p || !q || dayNo(q) < dayNo(p)) return "";
      const s = PT.span(h, at);
      return s.days === 0 ? "Hatch Day" : `Age ${PT.spanText(s)}`;
    },
    // "3 Months Apart", "12 Days Apart", "1 Yr 2 Mo Apart", "Same Day"
    apartText: (a, b) => { const s = PT.span(a, b); if (!s) return ""; return s.days === 0 ? "Same Day" : `${PT.spanText(s)} Apart`; },
    // Before & After: the older of two photos first
    pair: (list, a, b) => { const x = list.find((e) => e.at === +a), y = list.find((e) => e.at === +b); if (!x || !y || x === y) return null; return x.at <= y.at ? [x, y] : [y, x]; },
    // default pick: the oldest and the newest
    defaultPair: (list) => { if (list.length < 2) return null; const o = PT.order(list); return [o[o.length - 1].at, o[0].at]; },
    // an image fitted whole inside a box (letterboxed, never cropped): the source is always the whole image
    fit: (w, h, box) => { const k = Math.min(box.w / w, box.h / h), dw = w * k, dh = h * k; return { sx: 0, sy: 0, sw: w, sh: h, dx: box.x + (box.w - dw) / 2, dy: box.y + (box.h - dh) / 2, dw, dh }; },
    // the Before & After picture (1080 × 1350): two photos side by side, each whole on a dark fill, then the words.
    // imgs: [{w, h}, {w, h}] (older first); info: {name, species, dates: [..], ages: [..], apart, brand}
    shareLayout: (imgs, info) => {
      const W = 1080, H = 1350, pad = 36, gap = 20, top = 170, boxH = 860, boxW = (W - pad * 2 - gap) / 2;
      const boxes = [0, 1].map((i) => ({ x: pad + i * (boxW + gap), y: top, w: boxW, h: boxH }));
      const ops = [{ op: "fill", x: 0, y: 0, w: W, h: H, color: "#06140a" }];
      ops.push({ op: "text", text: info.name || "", x: W / 2, y: 78, size: 60, weight: 800, color: "#f6eadb", align: "center" });
      if (info.species) ops.push({ op: "text", text: info.species, x: W / 2, y: 128, size: 34, weight: 600, color: "#ecc58c", align: "center" });
      boxes.forEach((b, i) => {
        ops.push({ op: "fill", x: b.x, y: b.y, w: b.w, h: b.h, color: "#020805", radius: 22 });
        const im = imgs[i]; if (im && im.w > 0 && im.h > 0) ops.push({ op: "image", which: i, ...PT.fit(im.w, im.h, b) });
        ops.push({ op: "text", text: i ? "After" : "Before", x: b.x + b.w / 2, y: b.y + b.h + 56, size: 36, weight: 800, color: "#f0a344", align: "center" });
        ops.push({ op: "text", text: (info.dates || [])[i] || "", x: b.x + b.w / 2, y: b.y + b.h + 100, size: 30, weight: 600, color: "#f6eadb", align: "center" });
        if ((info.ages || [])[i]) ops.push({ op: "text", text: info.ages[i], x: b.x + b.w / 2, y: b.y + b.h + 140, size: 28, weight: 500, color: "#8ca995", align: "center" });
      });
      ops.push({ op: "pill", text: info.apart || "", x: W / 2, y: 1250, size: 40, weight: 800, color: "#1f1004", fillColor: "#f0a344", align: "center" });
      ops.push({ op: "text", text: `Made With ${info.brand || APP()}`, x: W / 2, y: 1325, size: 26, weight: 600, color: "#8ca995", align: "center" });
      return { w: W, h: H, boxes, ops };
    },
    // "Photos: 23 · About 4.1 MB in backups"
    sizeText: (count, bytes) => { const mb = bytes / 1048576; return `Photos: ${count} · About ${mb >= 10 ? Math.round(mb) : mb >= 0.1 ? mb.toFixed(1) : "0.1"} MB in backups`; },
  };

  async function open(backend) {
    const be = backend || pickBackend();
    const db = { lists: {}, settings: {}, backend: be, version: 0 };
    // Each file and its spare (.bak, one save older) are checked, not just parsed (Duet E13 #1). A list file is good when it is
    // a list of records; settings when it is an object. A copy that is torn, isn't a list, or holds damaged records is
    // "damaged": the spare is used when it is good, else the records that can still be read; the damaged text is kept as
    // <file>.damaged.json, and db.problems says what happened (the app says so at start, and the Automatic Backup skips while
    // there are problems). A read that fails with anything but "no such file" (tried 3 times) leaves db.readOnly set: every
    // save is refused, so nothing is written over data the phone couldn't read this time.
    db.problems = []; db.readOnly = false;
    const good = (n, v) => (n === "settings.json" ? isObj(v) : Array.isArray(v) && v.every(goodItem));
    // a record whose description was saved as an object (not text) is put back as text; anything else unreadable is left out
    const salvage = (v) => (Array.isArray(v) ? v.map((x) => (isObj(x) && typeof x.summary === "string" && isObj(x.description) ? { ...x, description: JSON.stringify(x.description) } : x)).filter(goodItem) : []);
    const tryRead = async (f) => { let err = null; for (let i = 0; i < 3; i++) { try { return { t: await be.read(f) }; } catch (e) { err = e; await new Promise((r) => setTimeout(r, 60)); } } return { err }; };
    const clean = {}; // file name → whether the text now on disk is a good copy (a save backs up only a good copy to .bak)
    const keepDamaged = async (n, t) => {
      try { const was = await be.read(n + ".damaged.json").catch(() => null); if (was == null || t.length > was.length) await be.write(n + ".damaged.json", t); return true; } catch (e) { return false; }
    };
    const readFile = async (n, quiet) => {
      const unreadable = () => { db.readOnly = true; if (!quiet) db.problems.push({ file: n, kind: "unreadable" }); clean[n] = false; return n === "settings.json" ? {} : []; };
      const m = await tryRead(n); if (m.err) return unreadable();
      const mv = m.t == null ? undefined : parse(m.t);
      if (m.t != null && good(n, mv)) { clean[n] = true; return mv; }
      clean[n] = false;
      const b = await tryRead(n + ".bak"); if (b.err) return unreadable(); // (the spare is read only when the main copy isn't good)
      const bv = b.t == null ? undefined : parse(b.t);
      if (m.t == null && b.t == null) return n === "settings.json" ? {} : []; // (nothing saved yet)
      if (m.t == null && good(n, bv)) return bv; // (no main copy: the spare is the newest there is)
      let out, kind;
      if (Array.isArray(mv) && n !== "settings.json" && salvage(mv).length === mv.length) { out = salvage(mv); kind = "repaired"; } // (every record put back)
      else if (good(n, bv)) { out = bv; kind = "spare"; } // the good spare (one save older)
      else if (n === "settings.json") { out = isObj(mv) ? mv : isObj(bv) ? bv : {}; kind = isObj(out) && Object.keys(out).length ? "part" : "lost"; }
      else { const a = salvage(mv), c = salvage(bv); out = a.length >= c.length ? a : c; kind = out.length ? "part" : "lost"; }
      const kept = m.t ? await keepDamaged(n, m.t) : b.t && !good(n, bv) ? await keepDamaged(n, b.t) : false; // (only damaged text: never the good spare)
      if (!quiet) db.problems.push({ file: n, kind, kept, count: Array.isArray(out) ? out.length : undefined });
      return out;
    };
    const readAll = async (quiet) => {
      for (const l of LISTS) db.lists[l] = await readFile(`${l}.json`, quiet);
      db.settings = await readFile("settings.json", quiet);
    };
    const writeText = async (n, t, old) => {
      if (old === t) return;
      // the spare is the copy from one save earlier, but only a good one: a damaged main file never replaces a good spare
      if (old != null && clean[n] !== false && good(n, parse(old))) await be.write(n + ".bak", old);
      await be.write(n, t);
      clean[n] = true;
      if (parse(await be.read(n)) === undefined) throw new Error(`Couldn't save ${n}`);
    };
    // Every save writes all its new text to journal.json first (Duet E13 #9: a single-file save too, so one cut off by a kill is
    // finished at the next start and said, not quietly put back one save older from the spare). If the app is closed part-way,
    // the next start finishes it from the journal (it is whole before any file is touched), so the files never hold half a
    // change: a bulk Done For All is all there, or (journal torn) none of it, and then db.undone says so.
    // Only while every file still holds what it held before that save or what it was writing (fingerprints): anything else
    // means newer saves came after it, and it is left out.
    db.recovered = null; db.undone = false;
    let jStuck = false;
    try {
      const jt = await be.read(JOURNAL), j = parse(jt || "");
      let clear = j !== undefined && j !== null;
      if (isObj(j) && isObj(j.files) && isObj(j.before) && Object.keys(j.files).length && Object.keys(j.files).every((n) => FILES.includes(n) && typeof j.files[n] === "string" && parse(j.files[n]) !== undefined)) {
        const cur = {}; for (const n of Object.keys(j.files)) cur[n] = await be.read(n);
        const fits = Object.keys(j.files).every((n) => cur[n] === j.files[n] || fp(cur[n]) === j.before[n] || parse(cur[n]) === undefined);
        const done = Object.keys(j.files).every((n) => cur[n] === j.files[n]);
        if (fits && !done) {
          try {
            for (const n of Object.keys(j.files)) await writeText(n, j.files[n], cur[n]);
            db.recovered = Object.keys(j.files).filter((n) => cur[n] !== j.files[n]).map((n) => n.replace(/\.json$/, ""));
          } catch (e) { clear = false; /* storage failing: the journal stays, and the next start tries again */ }
        }
      } else if (typeof jt === "string" && jt.trim() && j === undefined) { db.undone = true; clear = true; } // (torn: that change never reached a file)
      if (clear) { try { await be.write(JOURNAL, ""); } catch (e) { jStuck = true; } }
      else if (parse((await be.read(JOURNAL)) || "") !== undefined) jStuck = true; // (left for the next start: a save first clears it)
    } catch (e) { db.readOnly = true; db.problems.push({ file: JOURNAL, kind: "unreadable" }); /* nothing is written until a start that can read it */ }
    await readAll(false);
    // damaged copies kept by this start or an earlier one: while any is kept the app keeps the weekly Automatic Backup paused
    // (so it never replaces the last good copy) until the keeper restores a backup or says everything looks right
    db.damagedKept = [];
    for (const n of FILES) { try { if ((await be.read(n + ".damaged.json")) != null) db.damagedKept.push(n); } catch (e) { db.damagedKept.push(n); } }
    db.clearDamaged = async () => { for (const n of db.damagedKept) await be.remove(n + ".damaged.json"); db.damagedKept = []; db.problems = db.problems.filter((p) => p.kind === "unreadable"); };
    // save every list (only the changed ones are rewritten); throws when the phone wouldn't save
    db.save = async () => {
      if (db.readOnly) throw new Error("Couldn't Read Your Saved Data: Close And Reopen The App Before Changing Anything");
      const next = {}, old = {};
      for (const l of LISTS) next[`${l}.json`] = JSON.stringify(db.lists[l]);
      next["settings.json"] = JSON.stringify(db.settings);
      for (const n of FILES) old[n] = await be.read(n);
      const ch = FILES.filter((n) => old[n] !== next[n]);
      // (a journal that couldn't be cleared must go first, or the next start would finish it over this save)
      if (jStuck) { await be.write(JOURNAL, ""); jStuck = false; }
      const journal = ch.length > 0;
      if (journal) await be.write(JOURNAL, JSON.stringify({ at: Date.now(), files: Object.fromEntries(ch.map((n) => [n, next[n]])), before: Object.fromEntries(ch.map((n) => [n, fp(old[n])])) }));
      for (const n of ch) await writeText(n, next[n], old[n]);
      if (journal) { try { await be.write(JOURNAL, ""); } catch (e) { jStuck = true; } }
      db.version++;
    };
    // apply ReptileLogic's plan ({adds, updates}) to the lists; entity ids map to list names
    const listOf = (eid) => ({ "todo.reptiles": "animals", "todo.reptile_log": "log", "todo.reptile_freezer": "freezer", "todo.reptile_deleted": "deleted", "todo.reptile_supplies": "supplies" }[eid]);
    db.apply = (plan) => {
      (plan.adds || []).forEach((a) => { const l = listOf(a.entity_id); if (l) db.lists[l].push({ uid: newUid(), summary: a.item, status: "needs_action", description: a.description }); });
      (plan.updates || []).forEach((u) => { const l = listOf(u.entity_id); const it = l && db.lists[l].find((x) => x.uid === u.item); if (it) { it.description = u.description; if (u.rename) it.summary = u.rename; } });
    };
    db.remove = (list, uid, now = Date.now()) => {
      const i = db.lists[list].findIndex((x) => x.uid === uid); if (i < 0) return false;
      const [it] = db.lists[list].splice(i, 1), id = (parse(it.description) || {}).id;
      // the Reptile Room card's shape (todo.reptile_deleted): summary = the id, {id, list, deleted, summary, v}
      if (id) db.lists.deleted.push({ uid: newUid(), summary: String(id), status: "needs_action", description: JSON.stringify({ id: String(id), list, deleted: now, summary: it.summary, v: 1 }) });
      return true;
    };
    db.snapshot = () => JSON.stringify({ lists: db.lists, settings: db.settings });
    db.restore = (snap) => { const s = parse(snap); if (!s) return false; db.lists = s.lists; db.settings = s.settings; return true; };
    db.forLogic = () => ({ "todo.reptiles": db.lists.animals.map((x) => ({ ...x })), "todo.reptile_freezer": db.lists.freezer.map((x) => ({ ...x })), "todo.reptile_log": db.lists.log }); // (the log only read: breeding counts, R7)
    // ---------- photos: a timeline per animal ----------
    // Each photo is its own file (a downscaled JPEG data URL): photo-<id>.<at>.txt, where <at> is when it was added (ms).
    // photos-<id>.json is the animal's index: [{at, cap, cover}], one of them the cover. A photo kept before the
    // timeline (photo-<id>.txt) becomes its first entry (legacy: true, the file keeps its name) and stays the cover.
    // Never in the lists. db.photo(id) is always the cover's data URL.
    // Where (test1900): in the photos/ sub-folder (reptileroom/photos/), which Android's cloud backup leaves out
    // (android/app/src/main/res/xml/data_extraction_rules.xml: past its 25 MB limit NOTHING is backed up, lists too); the
    // lists stay in reptileroom/ and in the cloud backup. Older versions kept the photo files beside the lists: until
    // db.movePhotos has moved them (start-up), a file there is read first (it is the one the older version wrote), every
    // write goes to photos/ and then takes away the older copy of that name, and a removal takes both.
    db.clock = () => Date.now();
    const PD = "photos/";
    let oldPlace = true; // (false once movePhotos found nothing left beside the lists)
    const pread = async (n) => { if (oldPlace) { const t = await be.read(n); if (t != null) return t; } return be.read(PD + n); };
    const pwrite = async (n, t) => { await be.write(PD + n, t); if (oldPlace) await be.remove(n); };
    const premove = async (n) => { await be.remove(PD + n); if (oldPlace) await be.remove(n); };
    const isPhotoFile = (n) => /^photo-[\w-]{1,120}(\.\d+)?\.txt$/.test(n) || /^photos-[\w-]{1,120}\.json$/.test(n);
    // the one-time move of an older version's photo files into photos/ (safe to stop at any point, safe to run again):
    // each file is copied, the copy read back and compared, and only then the older copy goes. A file whose copy can't be
    // written or doesn't read back the same stays where it is (and is still the one read). Returns {moved, left}.
    db.movePhotos = () => serial(async () => {
      const names = be.list ? await be.list() : null;
      if (!Array.isArray(names)) return { moved: 0, left: 0 }; // (a backend that can't list: reads keep looking in both places)
      let moved = 0, left = 0;
      for (const n of names.filter(isPhotoFile)) {
        const t = await be.read(n); if (t == null) continue;
        try {
          if ((await be.read(PD + n)) !== t) await be.write(PD + n, t);
          if ((await be.read(PD + n)) !== t) throw new Error("copy differs");
        } catch (e) { left++; continue; }
        await be.remove(n);
        if ((await be.read(n)) != null) { left++; continue; }
        moved++;
      }
      if (!left) oldPlace = false;
      return { moved, left };
    });
    const okId = (id) => typeof id === "string" && /^[\w-]{1,120}$/.test(id);
    const fileOf = (id, e) => (e.legacy ? `photo-${id}.txt` : `photo-${id}.${e.at}.txt`);
    const idxName = (id) => `photos-${id}.json`;
    let pq = Promise.resolve(); // index changes one at a time
    const serial = (fn) => { const p = pq.then(fn); pq = p.catch(() => {}); return p; };
    const cleanIdx = (v) => {
      const out = [], seen = new Set();
      (Array.isArray(v) ? v : []).forEach((e) => { if (isObj(e) && Number.isFinite(+e.at) && +e.at > 0 && !seen.has(+e.at)) { seen.add(+e.at); out.push({ at: Math.round(+e.at), cap: PT.cap(e.cap), cover: e.cover === true, ...(e.legacy ? { legacy: true } : {}) }); } });
      return PT.fixCover(out);
    };
    const acquiredAt = (id) => {
      for (const it of db.lists.animals) { const d = parse(it.description) || {}; const acq = readDate(d.acquired); if (d.id === id && acq) { const [y, m, dd] = acq.split("-").map(Number); return new Date(y, m - 1, dd, 12).getTime(); } }
      return null;
    };
    // the photo files of an animal that are there now ({at} from photo-<id>.<at>.txt), for an index that can't be read
    const filesOf = async (id) => {
      if (!be.list) return null;
      const top = (await be.list().catch(() => null)) || [], sub = (await be.list("photos").catch(() => null)) || [];
      const re = /^photo-([\w-]{1,120})\.(\d+)\.txt$/, out = new Set();
      for (const n of [...sub, ...(oldPlace ? top : [])]) { const m = re.exec(n); if (m && m[1] === id) out.add(+m[2]); }
      return [...out];
    };
    async function readIdx(id) {
      if (!okId(id)) return [];
      const raw = await pread(idxName(id)), v = parse(raw);
      if (Array.isArray(v)) return cleanIdx(v);
      // a torn or emptied index (the app killed while writing it, a full phone: Duet E13 #2) never reads as "no photos":
      // its spare (the index before the last change) and every photo file still there are put back together
      if (raw != null) {
        const bv = parse(await pread(idxName(id) + ".bak")), idx = Array.isArray(bv) ? cleanIdx(bv) : [];
        const files = await filesOf(id);
        if (files) { const have = new Set(files); for (let i = idx.length - 1; i >= 0; i--) if (!idx[i].legacy && !have.has(idx[i].at)) idx.splice(i, 1); for (const at of files) if (!idx.some((x) => x.at === at)) idx.push({ at, cap: "", cover: false }); }
        if ((await pread(`photo-${id}.txt`)) && !idx.some((x) => x.legacy)) idx.push({ at: acquiredAt(id) || 1, cap: "", cover: false, legacy: true });
        if (idx.length || files) { const fixed = cleanIdx(idx); await pwrite(idxName(id), JSON.stringify(fixed)); return fixed; }
        return idx;
      }
      // first look since the timeline came: the one photo (if any) becomes entry one, the cover
      if (!(await pread(`photo-${id}.txt`))) return [];
      const at = (be.stat && ((await be.stat(`photo-${id}.txt`)) || (await be.stat(PD + `photo-${id}.txt`)))) || acquiredAt(id) || db.clock();
      const idx = [{ at: Math.round(at), cap: "", cover: true, legacy: true }];
      await pwrite(idxName(id), JSON.stringify(idx));
      return idx;
    }
    const writeIdx = async (id, idx, keepEmpty = true) => {
      idx = PT.fixCover(idx);
      if (idx.length || keepEmpty) {
        const was = await pread(idxName(id)); if (was != null && Array.isArray(parse(was))) await pwrite(idxName(id) + ".bak", was); // (the spare: E13 #2)
        await pwrite(idxName(id), JSON.stringify(idx));
      } else { await premove(idxName(id)); await premove(idxName(id) + ".bak"); }
      return idx;
    }; // (a timeline emptied by deletes keeps its "[]": an older photo-<id>.txt then counts as deleted)
    // the index, newest first (copies: change it through the calls below)
    db.photoList = async (id) => PT.order(await readIdx(id)).map((e) => ({ ...e }));
    db.photoData = async (id, at) => { const e = (await readIdx(id)).find((x) => x.at === +at); return e ? (await pread(fileOf(id, e))) || "" : ""; };
    db.photo = async (id) => { if (!okId(id)) return ""; const e = (await readIdx(id)).find((x) => x.cover); return e ? (await pread(fileOf(id, e))) || "" : ""; };
    // a new photo joins the timeline and becomes the cover (the others are kept); returns its entry
    db.addPhoto = (id, dataUrl, at, cap) => serial(async () => {
      if (!okId(id) || !PT.okData(dataUrl)) throw new Error("Not A Photo");
      const idx = await readIdx(id);
      let t = Math.round(+at || db.clock()); while (idx.some((x) => x.at === t)) t++;
      const e = { at: t, cap: PT.cap(cap), cover: true };
      await pwrite(fileOf(id, e), dataUrl);
      if ((await pread(fileOf(id, e))) !== dataUrl) throw new Error("The Phone Didn't Save The Photo");
      idx.forEach((x) => { x.cover = false; });
      idx.push(e); await writeIdx(id, idx);
      return { ...e };
    });
    // a photo from elsewhere (Home Assistant's media folder: apps/shared/photosync.js) at its own time; it becomes the cover
    // only when `cover` says so (the newest stays the cover otherwise). One already at that time is left as it is.
    db.putPhoto = (id, dataUrl, at, cover) => serial(async () => {
      if (!okId(id) || !PT.okData(dataUrl) || !(Math.round(+at) > 0)) throw new Error("Not A Photo");
      const idx = await readIdx(id), t = Math.round(+at);
      if (idx.some((x) => x.at === t)) return null;
      const e = { at: t, cap: "", cover: !!cover };
      await pwrite(fileOf(id, e), dataUrl);
      if ((await pread(fileOf(id, e))) !== dataUrl) throw new Error("The Phone Didn't Save The Photo");
      // (a newer photo takes over a cover that was only the newest; a picked one stays)
      const top = PT.order(idx)[0], cur = idx.find((x) => x.cover);
      if (cover || !top || (t > top.at && (!cur || cur === top))) { idx.forEach((x) => { x.cover = false; }); e.cover = true; }
      idx.push(e); await writeIdx(id, idx);
      return { ...e };
    });
    const edit = (id, fn) => serial(async () => { const idx = await readIdx(id), before = idx.map((x) => ({ ...x })); const r = fn(idx); if (r === false) return null; await writeIdx(id, idx); return before; });
    // these return the index as it was before (for Undo: db.photoUndo(id, before)), or null when nothing changed
    db.setCover = (id, at) => edit(id, (idx) => { if (!idx.some((x) => x.at === +at)) return false; idx.forEach((x) => { x.cover = x.at === +at; }); });
    db.setCaption = (id, at, cap) => edit(id, (idx) => { const e = idx.find((x) => x.at === +at); if (!e) return false; e.cap = PT.cap(cap); });
    // out of the timeline; the file stays until db.purgePhoto (once Undo has run out)
    db.removePhoto = (id, at) => edit(id, (idx) => { const i = idx.findIndex((x) => x.at === +at); if (i < 0) return false; const [e] = idx.splice(i, 1); if (e.cover && idx.length) PT.order(idx)[0].cover = true; });
    db.photoUndo = (id, before) => serial(async () => { await writeIdx(id, cleanIdx(before)); });
    // the file of a photo no longer in the timeline goes (never one still in it)
    db.purgePhoto = (id, at, legacy) => serial(async () => { if (!okId(id)) return false; if ((await readIdx(id)).some((x) => x.at === +at && !!x.legacy === !!legacy)) return false; await premove(fileOf(id, { at: +at, legacy })); return true; });
    // the whole timeline replaced by these entries ({at, cap, cover, data}); [] clears it. New files are written first,
    // then the index, and only then the old files go.
    // Start-up tidy: a photo file no timeline lists any more (left when the app was closed during a delete's Undo, or by
    // a timeline cut short) is removed. Never touched: an older single photo (photo-<id>.txt) of an animal whose timeline
    // hasn't been read yet (it becomes that timeline's first photo), any file this can't read the index of, anything
    // else in the folder. Returns how many files went (0 when the backend can't list its files).
    db.tidyPhotos = () => serial(async () => {
      const top = be.list ? await be.list() : null;
      if (!Array.isArray(top)) return 0;
      const sub = (await be.list("photos").catch(() => [])) || [];
      // (the files in photos/ and any an older version left beside the lists, each name once)
      const names = [...new Set([...sub, ...(oldPlace ? top.filter(isPhotoFile) : [])])];
      const idxOf = new Map(), have = new Set(names);
      const idx = async (id) => { if (!idxOf.has(id)) { const t = await pread(idxName(id)); const v = t == null ? null : parse(t); idxOf.set(id, t == null ? [] : Array.isArray(v) ? cleanIdx(v) : undefined); } return idxOf.get(id); };
      let gone = 0;
      for (const n of names) {
        let m = /^photo-([\w-]{1,120})\.(\d+)\.txt$/.exec(n), legacy = false;
        if (!m) { m = /^photo-([\w-]{1,120})\.txt$/.exec(n); legacy = true; }
        if (!m) continue;
        const id = m[1], l = await idx(id);
        if (!Array.isArray(l)) continue; // an index that can't be read: keep everything
        if (legacy) { if (!have.has(idxName(id))) continue; if (l.some((x) => x.legacy)) continue; }
        else if (l.some((x) => !x.legacy && x.at === +m[2])) continue;
        await premove(n); gone++;
      }
      return gone;
    });
    db.setTimeline = (id, entries) => serial(async () => {
      if (!okId(id)) return [];
      const old = await readIdx(id), idx = [];
      for (const x of entries || []) {
        if (!PT.okData(x.data)) continue;
        let t = Math.round(+x.at) || db.clock(); while (idx.some((y) => y.at === t)) t++;
        const e = { at: t, cap: PT.cap(x.cap), cover: x.cover === true };
        await pwrite(fileOf(id, e), x.data); idx.push(e);
      }
      const out = await writeIdx(id, idx, false), keep = new Set(out.map((e) => fileOf(id, e)));
      for (const e of old) if (!keep.has(fileOf(id, e))) await premove(fileOf(id, e));
      if (!old.some((e) => e.legacy)) await premove(`photo-${id}.txt`);
      return out;
    });
    // the animal's photo set to just this one (a restore of an older backup); null or "" removes them all
    db.setPhoto = (id, dataUrl) => db.setTimeline(id, dataUrl ? [{ at: db.clock(), cover: true, data: dataUrl }] : []);
    // every photo of every animal, with its data (for the backup)
    db.timelineData = async (id) => { const out = []; for (const e of PT.order(await readIdx(id))) { const d = await pread(fileOf(id, e)); if (PT.okData(d)) out.push({ at: e.at, cap: e.cap, cover: e.cover, data: d }); } return out; };
    const animalIds = () => db.lists.animals.map((it) => (parse(it.description) || {}).id).filter(okId);
    // how many photos and about how many bytes they add to a backup file (the cover is in it twice)
    db.photoStats = async () => { let count = 0, bytes = 0; for (const id of animalIds()) { const t = await db.timelineData(id); count += t.length; t.forEach((e) => { bytes += e.data.length * (e.cover ? 2 : 1) + 60 + e.cap.length; }); } return { count, bytes }; };
    // keep(list, item): optional, which records go in (rapp.js leaves sample animals out)
    db.exportBackup = async (now = new Date(), keep = null) => {
      // photos: {id: cover} as before (older versions of the app read only this); photoTimeline: every photo
      const photos = {}, photoTimeline = {}, lists = keep ? Object.fromEntries(Object.entries(db.lists).map(([l, arr]) => [l, arr.filter((it) => keep(l, it))])) : db.lists;
      const ids = lists.animals.map((it) => (parse(it.description) || {}).id).filter(okId);
      for (const id of ids) { const t = await db.timelineData(id); if (!t.length) continue; const c = t.find((e) => e.cover) || t[0]; photos[id] = c.data; photoTimeline[id] = t; }
      return JSON.stringify({ format: FORMAT, version: VERSION, exported: now.toISOString(), lists, settings: db.settings, photos, photoTimeline });
    };
    return db;
  }

  // a backup file's content, checked: { ok, lists, settings, photos, counts } or { ok: false, error }
  function readBackup(text) {
    const raw = String(text || "").replace(/^\uFEFF/, ""); let b = parse(raw);
    // a backup cut short (a download or copy that stopped part way) or changed: said as such, never "not a backup"
    if (b === undefined && raw.includes(`"format":"${FORMAT}"`)) return { ok: false, error: "This Backup File Is Damaged Or Cut Off: Nothing Was Changed" };
    if (!isObj(b) || b.format !== FORMAT) return { ok: false, error: `This Isn't A ${APP()} Backup File` };
    // the version: a backup with none is a first-version one (as Siphon and Leaflitter read theirs); the Reptiles dashboard
    // card's Full Backup writes "v" (Duet E10 #6). Only a higher number is "newer"; anything else that isn't 1.. is damaged.
    const ver = b.version != null ? b.version : b.v != null ? b.v : 1;
    if (typeof ver === "number" && Number.isInteger(ver) && ver > VERSION) return { ok: false, error: "This Backup Is From A Newer Version: Update The App First" };
    if (!(typeof ver === "number" && Number.isInteger(ver) && ver >= 1)) return { ok: false, error: "This Backup File Is Damaged (Its Version Number Can't Be Read): Nothing Was Changed" };
    // the dashboard card's lists are named by their Home Assistant lists (cards/reptile-room-card.js _exportData "backup")
    if (isObj(b.lists) && !LISTS.some((l) => Array.isArray(b.lists[l]))) {
      const EID = { "todo.reptiles": "animals", "todo.reptile_log": "log", "todo.reptile_freezer": "freezer", "todo.reptile_supplies": "supplies", "todo.reptile_deleted": "deleted" };
      const by = {}; for (const [eid, l] of Object.entries(EID)) if (Array.isArray(b.lists[eid])) by[l] = b.lists[eid];
      if (Object.keys(by).length) b = { ...b, lists: by };
    }
    const lists = {};
    // D9 (Stephen, 26 Dec 2026: nothing typed is ever thrown away): every log entry and every animal's Hatched / Acquired
    // text comes back as stored. Other date shapes ("12/20/2026", "Dec 21, 2026") are read by the app; a date that
    // can't be read ("2026-13-45") is kept and shows as No Date, left out of due dates. `undated` counts those entries.
    let damaged = 0, undated = 0;
    const fix = (l, x) => {
      if (l !== "log") return x;
      let d; try { d = JSON.parse(x.description); } catch (e) { return x; }
      if (isObj(d) && d.date != null && d.date !== "" && !readDate(d.date)) undated++;
      return x;
    };
    for (const l of LISTS) lists[l] = Array.isArray(b.lists && b.lists[l]) ? b.lists[l].filter(goodItem).map((x) => fix(l, x)).filter(Boolean).map((x) => ({ uid: typeof x.uid === "string" && x.uid ? x.uid : newUid(), summary: x.summary.slice(0, 2000), status: "needs_action", description: x.description })) : [];
    // two records with one id in a list (a hand-edited or merged file): the first is kept, the others are left out and
    // counted (`dupes`, said on the sheet and in the toast), as Siphon and Leaflitter do: two animals of one id would both
    // open the same page, so one could never be reached (Duet E10 #3). Two records with one uid: the later gets a new uid.
    let dupes = 0; const dupNames = [];
    for (const l of LISTS) {
      const ids = new Set(), uids = new Set();
      lists[l] = lists[l].filter((x) => {
        const d = parse(x.description), id = isObj(d) && d.id != null && d.id !== "" ? String(d.id) : null;
        if (id != null && l !== "deleted") { if (ids.has(id)) { dupes++; if (l === "animals") dupNames.push(x.summary.slice(0, 60)); return false; } ids.add(id); }
        if (uids.has(x.uid)) x.uid = newUid(); uids.add(x.uid);
        return true;
      });
    }
    const photos = isObj(b.photos) ? Object.fromEntries(Object.entries(b.photos).filter(([k, v]) => PT.okData(v) && /^[\w-]{1,120}$/.test(k))) : {};
    // every photo (newer backups): {id: [{at, cap, cover, data}]}, checked the same way; an older backup gives each
    // animal its one photo
    const timeline = {};
    if (isObj(b.photoTimeline)) for (const [k, v] of Object.entries(b.photoTimeline)) {
      if (!/^[\w-]{1,120}$/.test(k) || !Array.isArray(v)) continue;
      const seen = new Set(), t = [];
      for (const e of v.slice(0, 2000)) { if (!isObj(e) || !PT.okData(e.data)) continue; let at = Math.round(+e.at); if (!(at > 0) || at > 8.64e15) continue; while (seen.has(at)) at++; seen.add(at); t.push({ at, cap: PT.cap(e.cap), cover: e.cover === true, data: e.data }); }
      if (t.length) timeline[k] = PT.order(PT.fixCover(t));
    }
    const nPhotos = Object.keys(photos).filter((k) => !timeline[k]).length + Object.values(timeline).reduce((n, t) => n + t.length, 0);
    return { ok: true, lists, settings: isObj(b.settings) ? b.settings : {}, photos, timeline, counts: { animals: lists.animals.length, log: lists.log.length, freezer: lists.freezer.length, photos: nPhotos, damaged, undated, dupes, dupNames } };
  }

  return { open, readBackup, localBackend, LISTS, FORMAT, newUid, PT };
});
