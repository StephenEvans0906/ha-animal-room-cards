// Pet Sitter Sheet (free, all three apps: Siphon, Corkbark, Leaflitter): one sheet for whoever looks after the tanks,
// animals or colonies while the owner is away. Pick the dates away and what to include; the sheet has one section per
// item (its photo whole and small, what to feed, how much, how often and on which days of the trip, daily checks, what
// not to do, when to call), the owner's contacts and an emergency vet / fish store, free-text notes, and a day-by-day
// checklist page to print and tick off on paper. Shared as a PDF (US Letter, written by cards/journal.js's PDF writer:
// window.ARC.journal.pdf), as one tall image (PNG), or copied as text.
//
// window.SitterSheet (module.exports in Node) has three layers:
//   1. pure rules (node-testable): days, feedDates, often, build (the sheet), text (Copy As Text), norm (saved settings)
//   2. layout: lay (pages of display operations, the same ops cards/journal.js writes), doc (US Letter pages for its pdf()
//      and svg()), paint (one page onto a canvas, for the image)
//   3. the screen: open(host) draws the sheet's own full-screen page into document.body; each app hands it a `host`
//      (its items, saved settings, photo reader, share / copy / toast functions, theme colors). See docs/playbook/sitter.md.
// Each app turns its own data into the neutral item shape below (its adapter, in that app's own folder: Siphon's is
// app/www/sitter-siphon.js). Guide data may fill a gap the keeper left (labeled "Care Guide"), never replacing the
// keeper's own schedule.
//
// An item (from an adapter):
//   {id, name, sub, kind: fish|shrimp|snail|aquarium|snake|lizard|amphibian|turtle|isopod|springtail|other, photo (data: URL),
//    feed: {none, noneWhy, food, amount, every (days), weekdays [0-6], next (YYYY-MM-DD, the owner's next due), skip [0-6]
//           (fast days), snap (0-6: weekly feeds land on this weekday), src: "you"|"guide", lastFed},
//    tasks: [{key, label, every, next, weekdays, src, how}]   (misting, fresh water, top off... on a schedule)
//    checks: [label], donts: [label] (added to the kind's own), callIf: [label] (added to the kind's own),
//    guide: [sentence] (care guide facts, shown labeled), lights: {on: "08:00", off: "20:00"}, temp: [lo, hi] °F, rh: [lo, hi]}
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SitterSheet = api;
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : null, function (root) {
  "use strict";
  const DAY = 86400000, MAX_DAYS = 60;
  const realDate = (s) => { if (typeof s !== "string" || !/^(19|20)\d{2}-\d{2}-\d{2}$/.test(s)) return false; const n = Date.parse(s + "T00:00:00Z"); return isFinite(n) && new Date(n).toISOString().slice(0, 10) === s; };
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  const dstr = (n) => new Date(n).toISOString().slice(0, 10);
  const addDays = (s, n) => dstr(dnum(s) + n * DAY);
  const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const wd = (s) => new Date(dnum(s)).getUTCDay();
  const localToday = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const WD3 = WEEKDAYS.map((w) => w.slice(0, 3));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MON = MONTHS.map((m) => m.slice(0, 3));
  // a saved trip day in an older shape ("12/28/2026", "12/28/26", "2026/12/28", "2026.12.28", "2026-12-28T09:00:00",
  // "Dec 28, 2026", "December 28th, 2026", "28 Dec 2026") reads as that day, so the sheet, the save and the app's trip agree
  // (R8 #22). One reader (R9): the cards' ARC.oldDate (cards/shared.js), loaded first in all three apps; the same rules are
  // written here for a page without it (test3446 checks they agree). Anything else is no date
  const MON3 = MON.map((n) => n.toLowerCase());
  const dayOf = (v) => {
    if (realDate(v)) return v; if (typeof v !== "string") return "";
    const A = typeof window !== "undefined" && window.ARC;
    if (A && typeof A.oldDate === "function") { const x = A.oldDate(v); return realDate(x) ? x : ""; }
    const t = v.trim(), mk = (y, m, d) => { const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; return realDate(iso) ? iso : ""; };
    let x;
    if ((x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]\d{1,2}:\d{2}.*)?$/.exec(t))) return mk(x[1], x[2], x[3]);
    if ((x = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(t))) return mk(x[3].length === 2 ? `20${x[3]}` : x[3], x[1], x[2]);
    if ((x = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(t)) && MON3.includes(x[1].toLowerCase())) return mk(x[3], MON3.indexOf(x[1].toLowerCase()) + 1, x[2]);
    if ((x = /^(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/i.exec(t)) && MON3.includes(x[2].toLowerCase())) return mk(x[3], MON3.indexOf(x[2].toLowerCase()) + 1, x[1]);
    return "";
  };
  const str = (x, max = 300) => (x == null ? "" : typeof x === "string" || typeof x === "number" ? String(x) : "").replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, max);
  const para = (x, max = 2000) => (typeof x === "string" ? x : "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
  const num = (n) => (typeof n === "number" && isFinite(n) ? n : typeof n === "string" && n.trim() !== "" && isFinite(+n) ? +n : null);
  const short = (s) => (realDate(s) ? `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8)}` : "");
  const dayLabel = (s) => (realDate(s) ? `${WD3[wd(s)]}, ${short(s)}` : "");
  const longDate = (s) => (realDate(s) ? `${MONTHS[+s.slice(5, 7) - 1]} ${+s.slice(8)}, ${s.slice(0, 4)}` : "");
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  // "8:00 AM" from "08:00" / "20:30"; "" when it isn't a time
  const clock = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || "")); if (!m || +m[1] > 23 || +m[2] > 59) return ""; const h = +m[1]; return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`; };
  const rangeF = (r, unit) => (Array.isArray(r) && r.length === 2 && num(r[0]) != null && num(r[1]) != null ? (+r[0] === +r[1] ? `${+r[0]}${unit}` : `${+r[0]}–${+r[1]}${unit}`) : "");

  // ---------- 1. the rules ----------
  // What "Leave" and "Back" mean, the same in all three apps (Siphon away.js, Corkbark rmodel.js, Leaflitter isoroom.js
  // call these): Back is the first day home, so the days away (the sitter's days) are Leave up to the day before Back,
  // both included. Leave = Back is a one-day trip: that one day is away. null / [] when the dates aren't real or Back is
  // before Leave.
  //   lastAway(from, to): the last day away; firstHome(from, to): the first day home; isAway(from, to, day): true on a
  //   day away; awayDays(from, to): the days away, at most MAX_DAYS
  const lastAway = (from, to) => (!realDate(from) || !realDate(to) || to < from ? null : to === from ? from : addDays(to, -1));
  const firstHome = (from, to) => { const l = lastAway(from, to); return l ? addDays(l, 1) : null; };
  const isAway = (from, to, day) => { const l = lastAway(from, to); return !!l && realDate(day) && from <= day && day <= l; };
  const awayDays = (from, to) => {
    const l = lastAway(from, to); if (!l) return [];
    const n = Math.min(daysBetween(from, l) + 1, MAX_DAYS), out = [];
    for (let i = 0; i < n; i++) out.push(addDays(from, i));
    return out;
  };
  // the trip's days with the sitter (the days away above)
  const days = awayDays;
  // checks the dates a person picked: {ok, from, to, n} or {ok: false, error} (a toast: Title Case headline)
  const trip = (from, to, today) => {
    if (!realDate(from) || !realDate(to)) return { ok: false, error: "⚠️ Pick Both Dates" };
    if (to < from) return { ok: false, error: "⚠️ The Return Date Is Before The Leave Date" };
    const n = days(from, to).length;
    if (daysBetween(from, lastAway(from, to)) + 1 > MAX_DAYS) return { ok: false, error: `⚠️ Pick A Trip Of ${MAX_DAYS} Days Or Less` };
    if (realDate(today) && lastAway(from, to) < today) return { ok: false, error: "⚠️ That Trip Is Already Over: Pick Dates Ahead" };
    return { ok: true, from, to, n };
  };
  // the days away (days(from, to): Leave up to the day before Back) something on a schedule happens (feeding, misting...). s: {none, every, weekdays, next, skip, snap}
  //  - none, or no every and no weekdays: never
  //  - on: [dates] (an app that works its days out itself, e.g. Corkbark's After Payday): those days of the trip
  //  - weekdays only: those weekdays of the trip
  //  - every N days: from the owner's next due date (a date already past counts as the first day of the trip; no date: the
  //    first day), then every N days; a skipped weekday (a fast day) moves to the next day, snap moves to that weekday
  const dates = (s, from, to) => {
    const span = days(from, to); if (!s || s.none || !span.length) return [];
    if (Array.isArray(s.on)) { const on = new Set(s.on.filter(realDate)); return span.filter((d) => on.has(d)); }
    const last = span[span.length - 1];
    const skip = new Set((Array.isArray(s.skip) ? s.skip : []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6));
    const every = num(s.every) > 0 ? Math.round(num(s.every)) : 0;
    const wds = (Array.isArray(s.weekdays) ? s.weekdays : []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6);
    if (!every) return wds.length ? span.filter((d) => wds.includes(wd(d)) && !skip.has(wd(d))) : [];
    if (skip.size >= 7) return [];
    const snap = Number.isInteger(s.snap) && s.snap >= 0 && s.snap <= 6 ? s.snap : null;
    let d = realDate(s.next) ? s.next : from;
    if (d < from) d = from;
    const out = [];
    for (let guard = 0; guard < 400 && d <= last; guard++) {
      let x = d;
      if (snap != null) x = addDays(x, (snap - wd(x) + 7) % 7);
      for (let i = 0; i < 7 && skip.has(wd(x)); i++) x = addDays(x, 1);
      if (x > last) break;
      if (!out.includes(x)) out.push(x);
      d = addDays(x, every);
    }
    return out;
  };
  // how often, as a label: "Every Day", "Every 2 Days", "Once A Week", "Every 2 Weeks", "Saturdays", "Mondays And Thursdays"
  const often = (s) => {
    if (!s || s.none) return "";
    const sk = [...new Set((Array.isArray(s.skip) ? s.skip : []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort();
    const base = often0(s);
    return base && sk.length && sk.length < 7 && num(s.every) > 0 ? `${base} Except ${sk.map((x) => WEEKDAYS[x] + "s").join(" And ")}` : base;
  };
  const often0 = (s) => {
    const every = num(s.every) > 0 ? Math.round(num(s.every)) : 0;
    if (!every) {
      const w = [...new Set((Array.isArray(s.weekdays) ? s.weekdays : []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort();
      if (!w.length) return "";
      if (w.length === 7) return "Every Day";
      const n = w.map((x) => WEEKDAYS[x] + "s");
      return n.length === 1 ? n[0] : `${n.slice(0, -1).join(", ")} And ${n[n.length - 1]}`;
    }
    if (every === 1) return "Every Day";
    if (every === 7) return "Once A Week";
    if (every % 7 === 0 && every <= 56) return `Every ${every / 7} Weeks`;
    return `Every ${every} Days`;
  };
  // which days, as a label: "Every Day", "On Saturday" (a trip of a week or less names weekdays), else short dates
  const onDays = (list, span) => {
    if (!list.length) return "";
    if (span.length > 1 && list.length === span.length) return "Every Day";
    const names = span.length <= 7 ? list.map((d) => WEEKDAYS[wd(d)]) : list.map(dayLabel);
    if (names.length === 1) return `On ${names[0]}`;
    return `On ${names.slice(0, -1).join(", ")} And ${names[names.length - 1]}`;
  };

  // what each kind of animal needs said, when the owner says nothing: what not to do and when to call (labels)
  const KINDS = {
    fish: { word: "Tank", donts: ["Don't Overfeed: Fish Can Go A Week Without Food", "Don't Clean The Filter", "Don't Change The Water Or Move Decorations"], callIf: ["A Fish Is Dead Or Stuck To The Filter", "The Water Turns Cloudy Or Smells Bad", "The Filter, Heater Or Light Stops", "Water On The Floor Or A Crack In The Glass"], checks: ["Count The Fish: All Swimming", "Filter Running And Bubbling"], amount: "A Small Pinch: All Eaten In 2 Minutes" },
    shrimp: { word: "Tank", donts: ["Don't Overfeed: Shrimp Can Go A Week Without Food", "Don't Clean The Filter", "Don't Add Tap Water"], callIf: ["Several Shrimp Are Dead", "The Water Turns Cloudy Or Smells Bad", "The Filter Or Heater Stops", "Water On The Floor"], checks: ["Filter Running"], amount: "A Tiny Pinch: Gone In A Few Hours" },
    snail: { word: "Tank", donts: ["Don't Overfeed: Snails Can Go A Week Without Food", "Don't Clean The Filter"], callIf: ["A Bad Smell From The Tank", "The Filter Stops", "Water On The Floor"], checks: ["Filter Running"], amount: "A Tiny Pinch" },
    aquarium: { word: "Tank", donts: ["Don't Overfeed: Fish Can Go A Week Without Food", "Don't Clean The Filter", "Don't Change The Water Or Move Decorations"], callIf: ["Anything Is Dead Or Stuck To The Filter", "The Water Turns Cloudy Or Smells Bad", "The Filter, Heater Or Light Stops", "Water On The Floor"], checks: ["Filter Running"], amount: "A Small Pinch: All Eaten In 2 Minutes" },
    snake: { word: "Enclosure", donts: ["Don't Handle", "Don't Feed Extra: A Skipped Meal Is Fine", "Don't Leave The Lid Unlocked: Snakes Escape"], callIf: ["The Snake Is Out Or The Lid Is Open", "The Heat Lamp Or Heat Mat Isn't Working", "It Looks Hurt Or Breathes With Its Mouth Open", "It Leaves Food Uneaten Overnight"], checks: ["Lid Closed And Locked", "Snake Is Inside: Look Under The Hides"], amount: "" },
    lizard: { word: "Enclosure", donts: ["Don't Handle", "Don't Turn Off The Heat Or UVB Light", "Don't Leave The Lid Or Door Open"], callIf: ["It Isn't Moving Or Looks Hurt", "The Heat Lamp Or UVB Light Is Out", "It Escaped", "It Isn't Eating For Several Days"], checks: ["Lid Or Doors Closed"], amount: "" },
    amphibian: { word: "Enclosure", donts: ["Don't Handle: Their Skin Is Delicate", "Don't Use Soap Or Sprays Near The Enclosure", "Don't Leave The Lid Open"], callIf: ["It Isn't Moving Or Looks Hurt", "The Enclosure Is Dry", "It Escaped", "The Water Smells Bad"], checks: ["Lid Closed", "Enclosure Still Damp"], amount: "" },
    turtle: { word: "Enclosure", donts: ["Don't Handle", "Don't Overfeed", "Don't Clean The Filter"], callIf: ["It Isn't Moving Or Looks Hurt", "The Heat Lamp Or UVB Light Is Out", "The Filter Stops", "Water On The Floor"], checks: ["Basking Light On"], amount: "" },
    isopod: { word: "Bin", donts: ["Don't Overfeed: Extra Food Grows Mold", "Don't Flood The Bin: Mist Lightly", "Don't Dig Through The Substrate"], callIf: ["Lots Of White Fuzzy Mold", "Many Dead Isopods On Top", "Tiny White Mites Everywhere", "The Bin Is Bone Dry Or Has Standing Water"], checks: ["One Side Still Damp"], amount: "A Small Piece: Gone In A Day Or Two" },
    springtail: { word: "Culture", donts: ["Don't Overfeed: Extra Food Grows Mold", "Don't Let It Dry Out"], callIf: ["Lots Of Mold", "The Culture Is Dry"], checks: ["Still Damp"], amount: "A Few Grains" },
    other: { word: "Enclosure", donts: ["Don't Handle", "Don't Overfeed"], callIf: ["It Isn't Moving Or Looks Hurt", "It Escaped", "Something Is Broken"], checks: [], amount: "" },
  };
  const kindOf = (k) => (Object.prototype.hasOwnProperty.call(KINDS, k) ? k : "other");
  const uniq = (list) => { const seen = new Set(), out = []; for (const x of list) { const v = str(x, 160); const k = v.toLowerCase(); if (v && !seen.has(k)) { seen.add(k); out.push(v); } } return out; };

  // fields a newer build adds are kept as they are (a plain JSON value, up to 40 of them and 4000 characters each), so
  // saving here never drops the next new field (Duet D1 #7)
  const extras = (r, known) => { const o = {}; let n = 0; for (const k of Object.keys(r)) { if (known.has(k) || k === "__proto__" || n >= 40) continue; let t; try { t = JSON.stringify(r[k]); } catch (e) { continue; } if (t === undefined || t.length > 4000) continue; o[k] = JSON.parse(t); n++; } return o; };
  // saved settings (one record per app, in its own store; part of the app's backups). Old or damaged values come back clean.
  const norm = (raw) => {
    const r = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const person = (p) => { const o = p && typeof p === "object" ? p : {}; return { name: str(o.name, 80), phone: str(o.phone, 40) }; };
    const notes = {};
    if (r.itemNotes && typeof r.itemNotes === "object" && !Array.isArray(r.itemNotes)) Object.keys(r.itemNotes).slice(0, 200).forEach((k) => { const v = para(r.itemNotes[k], 600); if (v && str(k, 120)) notes[str(k, 120)] = v; });
    const out = {
      v: 1,
      owner: person(r.owner), backup: person(r.backup), vet: person(r.vet),
      notes: para(r.notes, 2000), itemNotes: notes,
      from: dayOf(r.from), to: dayOf(r.to),
      skip: Array.isArray(r.skip) ? uniq(r.skip.map((x) => str(x, 120))).slice(0, 200) : [],
      // Away Dates (an app that asks for it: host.awayLabel, Leaflitter's isoroom.js): kept only when ticked
      ...(r.away === true ? { away: true } : {}),
      // the app's own trip these dates and picks came from (Siphon's Away Dates, sitter-siphon.js): when that trip is
      // edited the sheet follows it; while it is unchanged, what the person changed here stands
      ...(r.trip && typeof r.trip === "object" && !Array.isArray(r.trip) && str(r.trip.id, 60) ? { trip: { id: str(r.trip.id, 60), from: realDate(r.trip.from) ? r.trip.from : "", to: realDate(r.trip.to) ? r.trip.to : "", ...(r.trip.room === true ? { room: true } : {}), tanks: Array.isArray(r.trip.tanks) ? uniq(r.trip.tanks.map((x) => str(x, 120))).sort().slice(0, 200) : [] } } : {}),
    };
    return { ...extras(r, new Set([...Object.keys(out), "away"])), ...out };
  };
  const isEmpty = (s) => { const n = norm(s); return !n.owner.name && !n.owner.phone && !n.backup.name && !n.backup.phone && !n.vet.name && !n.vet.phone && !n.notes && !Object.keys(n.itemNotes).length; };

  // "Feed: 2 Pellets On Friday", but a title with no amount or food already starts with Feed: "Feed On Friday" (R5 finding 13)
  const feedLine = (t) => (/^Feed\b/.test(t) ? t : `Feed: ${t}`);
  // the sheet: input {app, word (Tanks / Animals / Colonies), vetLabel, from, to, today, items: [item], settings}
  const build = (input) => {
    const I = input || {}, span = days(I.from, I.to), S = norm(I.settings), from = span[0] || "", to = span[span.length - 1] || "";
    const items = (Array.isArray(I.items) ? I.items : []).filter((x) => x && typeof x === "object").map((it) => {
      const k = kindOf(it.kind), K = KINDS[k], f = it.feed && typeof it.feed === "object" ? it.feed : {};
      const guideFeed = f.src === "guide";
      const feedDates = dates(f, I.from, I.to);
      const when = onDays(feedDates, span);
      const amount = str(f.amount, 80) || (f.none ? "" : K.amount), amountGuess = !str(f.amount, 80) && !!amount;
      let feed;
      if (f.none) feed = { none: true, title: "No Feeding Needed", why: str(f.noneWhy, 240) || "Please don't feed while I'm away.", dates: [] };
      else if (!feedDates.length && (num(f.every) > 0 || (f.weekdays || []).length || Array.isArray(f.on))) {
        const nx = realDate(f.next) && f.next > to ? f.next : "";
        feed = { none: true, title: "No Feeding Needed", why: nx ? `The next meal is due ${dayLabel(nx)}, after the trip.` : "No meal falls on these dates.", dates: [], food: str(f.food, 80), often: often(f) };
      } else if (!feedDates.length) feed = { none: true, unknown: true, title: "Feeding Not Set Up", why: "Ask me before feeding.", dates: [] };
      else feed = { none: false, title: [str(f.amount, 80) || str(f.food, 80) || amount || "Feed", feedDates.length <= 3 || span.length <= 7 ? when : often(f)].filter(Boolean).join(" "), food: str(f.food, 80), amount, amountGuess, often: often(f), when, dates: feedDates, guide: guideFeed };
      const tasks = (Array.isArray(it.tasks) ? it.tasks : []).filter((t) => t && str(t.label)).map((t) => ({ key: str(t.key, 40), label: str(t.label, 60), how: str(t.how, 160), often: often(t), dates: dates(t, I.from, I.to), guide: t.src === "guide" })).filter((t) => t.dates.length);
      const checks = [];
      const L = it.lights && typeof it.lights === "object" ? it.lights : {};
      if (clock(L.on) && clock(L.off)) checks.push(`Lights On At ${clock(L.on)}, Off At ${clock(L.off)}`);
      else if (clock(L.on)) checks.push(`Lights On At ${clock(L.on)}`);
      else if (clock(L.off)) checks.push(`Lights Off At ${clock(L.off)}`);
      const tt = rangeF(it.temp, "°F"); if (tt) checks.push(`Temperature ${tt}`);
      const rh = rangeF(it.rh, "%"); if (rh) checks.push(`Humidity ${rh}`);
      return {
        id: str(it.id, 120), name: str(it.name, 80) || "?", sub: str(it.sub, 160), kind: k, word: K.word, photo: typeof it.photo === "string" ? it.photo : "",
        feed, tasks, checks: uniq([...checks, ...(Array.isArray(it.checks) ? it.checks : []), ...K.checks]),
        donts: uniq([...(Array.isArray(it.donts) ? it.donts : []), ...K.donts]), callIf: uniq([...(Array.isArray(it.callIf) ? it.callIf : []), ...K.callIf]),
        guide: uniq(Array.isArray(it.guide) ? it.guide : []).slice(0, 6), notes: S.itemNotes[str(it.id, 120)] || "",
      };
    });
    const dayRows = span.map((d) => {
      const rows = [];
      items.forEach((it) => {
        if (!it.feed.none && it.feed.dates.includes(d)) rows.push({ item: it.name, kind: "feed", text: `Feed ${it.name}: ${(!it.feed.amountGuess && it.feed.amount) || it.feed.food || it.feed.amount || "Food"}` });
        it.tasks.forEach((t) => { if (t.dates.includes(d)) rows.push({ item: it.name, kind: t.key || "task", text: `${t.label}: ${it.name}` }); });
        rows.push({ item: it.name, kind: "check", text: `Check ${it.name}${it.checks.length ? `: ${it.checks.slice(0, 3).map((c) => c.split(": ")[0]).join(" · ")}` : ""}` });
      });
      return { date: d, label: dayLabel(d), rows };
    });
    const contacts = [["Me", S.owner], ["Backup Contact", S.backup], [str(I.vetLabel, 40) || "Emergency Vet", S.vet]].filter(([, p]) => p.name || p.phone).map(([label, p]) => ({ label, name: p.name, phone: p.phone }));
    const app = str(I.app, 40) || "Siphon";
    return {
      app, title: "Pet Sitter Sheet", word: str(I.word, 40) || "Tanks", from, to, n: span.length, back: span.length ? firstHome(I.from, I.to) : "",
      range: span.length ? `${longDate(from)} – ${longDate(to)}` : "", rangeShort: span.length ? `${dayLabel(from)} – ${dayLabel(to)}` : "",
      contacts, notes: S.notes, items, days: dayRows, vetLabel: str(I.vetLabel, 40) || "Emergency Vet",
      file: `${app.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-sitter-sheet-${from || "dates"}`,
    };
  };

  // Copy As Text: the sheet for a message (checkbox characters for the day list)
  const text = (sh) => {
    const out = [], L = (s) => out.push(s);
    L(`${sh.title}${sh.range ? `: ${sh.range} (${plural(sh.n, "Day")}${sh.back ? `, Back ${longDate(sh.back)}` : ""})` : ""}`);
    if (sh.contacts.length) { L(""); sh.contacts.forEach((c) => L(`${c.label}: ${[c.name, c.phone].filter(Boolean).join(", ")}`)); }
    if (sh.notes) { L(""); L("Notes"); L(sh.notes); }
    sh.items.forEach((it) => {
      L(""); L(`== ${it.name}${it.sub ? ` (${it.sub})` : ""} ==`);
      if (it.feed.none) L(`Feeding: ${it.feed.title}. ${it.feed.why}`);
      else {
        L(`${feedLine(it.feed.title)}${it.feed.guide ? " (Care Guide)" : ""}`);
        if (it.feed.food) L(`  Food: ${it.feed.food}`);
        if (it.feed.amount) L(`  How Much: ${it.feed.amount}${it.feed.amountGuess ? " (General Tip)" : ""}`);
        if (it.feed.often) L(`  How Often: ${it.feed.often}`);
      }
      it.tasks.forEach((t) => L(`${t.label}: ${t.often}${t.dates.length < sh.n ? ` (${t.dates.map(dayLabel).join(", ")})` : ""}${t.how ? `. ${t.how}` : ""}${t.guide ? " (Care Guide)" : ""}`));
      if (it.checks.length) L(`Every day: ${it.checks.join("; ")}`);
      if (it.donts.length) L(`Please don't: ${it.donts.join("; ")}`);
      if (it.callIf.length) L(`Call me if: ${it.callIf.join("; ")}`);
      if (it.guide.length) L(`From the care guide: ${it.guide.join(" ")}`);
      if (it.notes) L(`Notes: ${it.notes}`);
    });
    if (sh.days.length) {
      L(""); L("Day By Day");
      sh.days.forEach((d) => { L(d.label); d.rows.forEach((r) => L(`☐ ${r.text}`)); });
    }
    L(""); L(`Made with ${sh.app}.`);
    return out.join("\n");
  };

  // ---------- 2. layout ----------
  const J = () => (root && root.ARC && root.ARC.journal) || null;
  const C = { ink: "#1D2A2E", soft: "#55676D", faint: "#7A8A8F", line: "#D6DEDF", accent: "#2D7A6A", tint: "#EEF5F2", band: "#DDEEE8", warn: "#9A4A1C", warnTint: "#FBEFE6", white: "#FFFFFF" };
  // pages of ops for a page w × h (h Infinity: one long page, for the image). o: {w, h, m (margin), colors, checklist}
  const lay = (sh, o = {}) => {
    const Jn = J(); if (!Jn) throw new Error("The PDF Maker Isn't Loaded");
    const W = o.w || 612, H = o.h || 792, M = o.m || 44, CW = W - 2 * M, long = !isFinite(H), col = { ...C, ...(o.colors || {}) };
    const bottom = long ? 1e9 : H - 40;
    const pages = [], images = {}, imgs = new Map();
    let page, y;
    const add = (op) => { page.ops.push(op); return op; };
    const T = (x, yy, s, size, opt = {}) => add({ t: "text", x, y: yy, s: Jn.win(s), size, bold: !!opt.bold, color: opt.color || col.ink, align: opt.align });
    const foot = () => { if (long) return; T(M, H - 22, `${sh.title} · ${sh.rangeShort}`, 7.5, { color: col.faint }); T(W - M, H - 22, `Page ${pages.length}`, 7.5, { color: col.faint, align: "right" }); };
    const newPage = () => { page = { ops: [] }; pages.push(page); y = M; foot(); };
    let measuring = false;
    const need = (h) => { if (!measuring && y + h > bottom) newPage(); };
    const lines = (s, size, bold, w) => Jn.wrap(s, size, bold, w);
    const imgOf = (url) => { if (imgs.has(url)) return imgs.get(url); const im = Jn.imageOf(url); const v = im ? { id: `Im${imgs.size + 1}`, ...im } : null; imgs.set(url, v); if (v) images[v.id] = v; return v; };
    // a paragraph at x, width w; returns the new y
    const para2 = (x, w, s, size, opt = {}) => { const lh = size * 1.32; lines(s, size, opt.bold, w).forEach((ln) => { need(lh); T(x, y + size, Jn.unwin(ln), size, opt); y += lh; }); return y; };
    const heading = (s) => { need(30); T(M, y + 13, s, 13, { bold: true, color: col.accent }); y += 20; };
    newPage();
    // title block
    add({ t: "rect", x: M, y, w: CW, h: 58, fill: col.band, r: 8 });
    T(M + 14, y + 26, sh.title, 20, { bold: true });
    T(M + 14, y + 44, sh.range ? `${sh.range} · ${plural(sh.n, "Day")}${sh.back ? ` · Back ${dayLabel(sh.back)}` : ""}` : "", 10.5, { color: col.soft });
    if (!long || W > 380) T(M + CW - 14, y + 26, sh.app, 10, { color: col.soft, align: "right" });
    y += 72;
    // contacts and notes
    if (sh.contacts.length) {
      heading("Contacts");
      sh.contacts.forEach((c) => { need(18); T(M, y + 11, c.label, 10, { bold: true, color: col.soft }); T(M + 110, y + 11, [c.name, c.phone].filter(Boolean).join("  ·  "), 11.5, { bold: !!c.phone }); y += 18; });
      y += 6;
    }
    if (sh.notes) { heading("Notes"); sh.notes.split("\n").forEach((p) => { if (p.trim()) para2(M, CW, p, 10.5); else y += 6; }); y += 8; }
    // one section per item
    const item = (it) => {
      const im = it.photo ? imgOf(it.photo) : null;
      const box = long ? Math.min(84, CW * 0.24) : 84; // the photo's box; the photo fits inside it whole (never cropped)
      const tx = im ? M + box + 14 : M, tw = CW - (tx - M);
      need(Math.max(box, 60) + 30);
      y += 6; add({ t: "line", x1: M, y1: y, x2: M + CW, y2: y, stroke: col.line, lw: 0.8 }); y += 12;
      const top = y;
      if (im) {
        const k = Math.min(box / im.w, box / im.h), w = im.w * k, h = im.h * k;
        add({ t: "rect", x: M, y: top, w: box, h: box, fill: col.tint, r: 4 });
        add({ t: "img", id: im.id, x: M + (box - w) / 2, y: top + (box - h) / 2, w, h });
      }
      para2(tx, tw, Jn.printable ? Jn.printable(it.name, `${it.word || "Pet"} (Emoji Name)`) : it.name, 15, { bold: true }); // (only emoji prints as nothing: E10 #10) y += 1;
      if (it.sub) para2(tx, tw, it.sub, 9.5, { color: col.soft });
      y += 4;
      const sect = (label, list, opt = {}) => {
        if (!list.length) return;
        need(30); T(tx, y + 10, label, 10, { bold: true, color: opt.color || col.accent }); y += 15;
        list.forEach((s) => { const ls = lines(s, 10, false, tw - 12); ls.forEach((ln, i) => { need(13.5); if (i === 0) add({ t: "circle", x: tx + 3, y: y + 6.6, r: 1.6, fill: opt.color || col.soft }); T(tx + 11, y + 10, Jn.unwin(ln), 10); y += 13.5; }); });
        y += 5;
      };
      // feeding
      const f = it.feed;
      need(f.none ? 56 : 34);
      if (f.none) {
        add({ t: "rect", x: tx, y, w: tw, h: 0, fill: col.tint, r: 4 });
        const r0 = page.ops[page.ops.length - 1], y0 = y; y += 6;
        T(tx + 8, y + 11, f.title, 11.5, { bold: true }); y += 16;
        para2(tx + 8, tw - 16, f.why, 10, { color: col.soft });
        y += 5; r0.h = y - y0;
        y += 8;
      } else {
        para2(tx, tw, feedLine(f.title), 12, { bold: true }); y += 3;
        const rows = [["Food", f.food], ["How Much", f.amount ? `${f.amount}${f.amountGuess ? " (General Tip)" : ""}` : ""], ["How Often", `${f.often}${f.guide ? " (Care Guide)" : ""}`], ["Which Days", f.dates.length === sh.n ? "Every Day Of The Trip" : f.dates.map(dayLabel).join(", ")]].filter(([, v]) => v);
        rows.forEach(([k, v]) => { const ls = lines(v, 10, false, tw - 78); need(13.5 * ls.length); T(tx, y + 10, k, 9.5, { bold: true, color: col.soft }); ls.forEach((ln) => { T(tx + 78, y + 10, Jn.unwin(ln), 10); y += 13.5; }); });
        y += 6;
      }
      if (it.tasks.length) sect("Other Care", it.tasks.map((t) => `${t.label}: ${t.often}${t.dates.length < sh.n ? `, ${t.dates.map(dayLabel).join(", ")}` : ""}${t.how ? `. ${t.how}` : ""}${t.guide ? " (Care Guide)" : ""}`));
      sect("Check Every Day", it.checks);
      sect("Please Don't", it.donts, { color: col.warn });
      sect("Call Me If", it.callIf, { color: col.warn });
      if (it.guide.length) { need(30); T(tx, y + 10, "From The Care Guide", 10, { bold: true, color: col.soft }); y += 15; para2(tx, tw, it.guide.join(" "), 9.5, { color: col.soft }); y += 5; }
      if (it.notes) { need(30); T(tx, y + 10, "Notes", 10, { bold: true, color: col.accent }); y += 15; it.notes.split("\n").forEach((p) => { if (p.trim()) para2(tx, tw, p, 10); }); y += 5; }
      if (im && y < top + box + 8) y = top + box + 8;
    };
    // a section that fits on a page is kept on one page: measured first (laid out on a scratch page), then placed
    sh.items.forEach((it) => {
      if (!long) {
        const keep = { page, y }; page = { ops: [] }; y = 0; measuring = true;
        try { item(it); } finally { measuring = false; }
        const h = y; page = keep.page; y = keep.y;
        if (y + h - 8 > bottom && h < bottom - M) newPage();
      }
      item(it);
    });
    // the day-by-day checklist: its own page in the PDF (to print and tick off on paper)
    if (o.checklist !== false && sh.days.length) {
      if (long) { y += 14; } else newPage();
      T(M, y + 18, "Day-By-Day Checklist", 18, { bold: true }); y += 26;
      para2(M, CW, "Check each box when it's done.", 10, { color: col.soft }); y += 6;
      sh.days.forEach((d) => {
        need(22 + 17 * Math.min(2, d.rows.length));
        add({ t: "rect", x: M, y, w: CW, h: 18, fill: col.band, r: 3 });
        T(M + 8, y + 12.5, d.label, 10.5, { bold: true }); y += 22;
        d.rows.forEach((r) => {
          const ls = lines(r.text, 10, r.kind === "feed", CW - 26);
          need(Math.max(17, 13 * ls.length + 4));
          add({ t: "rect", x: M + 4, y: y + 1.5, w: 10, h: 10, stroke: col.ink, lw: 0.9 });
          ls.forEach((ln, i) => T(M + 22, y + 10 + i * 13, Jn.unwin(ln), 10, { bold: r.kind === "feed" }));
          y += Math.max(17, 13 * ls.length + 4);
        });
        y += 4;
      });
    }
    if (long) page.h = y + M;
    return { pages, images, w: W, h: long ? y + M : H };
  };
  // US Letter pages for ARC.journal.pdf / svg
  const doc = (sh, o = {}) => { const L = lay(sh, { ...o, w: 612, h: 792 }); return { pages: L.pages, images: L.images, title: `${sh.title}: ${sh.rangeShort}`, file: `${sh.file}.pdf`, creator: sh.app, producer: `${sh.app} Pet Sitter Sheet` }; };
  const pdf = (sh, o) => { const Jn = J(), d = doc(sh, o), bin = Jn.pdf(d); return { bin, base64: Jn.b64(bin), name: d.file, pages: d.pages.length, title: d.title, doc: d }; };
  const svg = (sh, i = 0, o = {}) => { const Jn = J(); return Jn.svg(doc(sh), i, o); };
  // one page's ops onto a 2D canvas context, scaled (images: their loaded <img> by id)
  const paint = (ctx, pg, els, scale, w, h) => {
    const Jn = J();
    ctx.save(); ctx.scale(scale, scale);
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, w, h);
    const rr = (o) => { const r = Math.min(o.r || 0, o.w / 2, Math.abs(o.h) / 2); ctx.beginPath(); if (ctx.roundRect && r) ctx.roundRect(o.x, o.y, o.w, o.h, r); else ctx.rect(o.x, o.y, o.w, o.h); };
    for (const o of pg.ops) {
      if (o.t === "rect") { rr(o); if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); } if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 1; ctx.stroke(); } }
      else if (o.t === "line") { ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 1; ctx.setLineDash(o.dash || []); ctx.stroke(); ctx.setLineDash([]); }
      else if (o.t === "circle") { ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fillStyle = o.fill; ctx.fill(); }
      else if (o.t === "text") { ctx.font = `${o.bold ? "700 " : ""}${o.size}px Helvetica, Arial, "Liberation Sans", sans-serif`; ctx.fillStyle = o.color; ctx.textAlign = o.align === "right" ? "right" : o.align === "center" ? "center" : "left"; ctx.fillText(Jn.unwin(o.s), o.x, o.y); }
      else if (o.t === "img" && els[o.id]) ctx.drawImage(els[o.id], o.x, o.y, o.w, o.h);
    }
    ctx.restore();
  };
  // the image: the whole sheet as one tall PNG, phone width (browser only). → {base64, dataUrl, name}
  const png = async (sh, o = {}) => {
    const L = lay(sh, { w: 420, h: Infinity, m: 22, checklist: o.checklist });
    const els = {};
    await Promise.all(Object.values(L.images).map((im) => new Promise((res) => { const el = new Image(); el.onload = () => { els[im.id] = el; res(); }; el.onerror = () => res(); el.src = im.url; })));
    const scale = Math.max(1, Math.min(2.5, 30000 / L.h));
    const cv = document.createElement("canvas"); cv.width = Math.round(L.w * scale); cv.height = Math.round(L.h * scale);
    const ctx = cv.getContext("2d"); if (!ctx) throw new Error("This Phone Can't Draw The Image");
    paint(ctx, L.pages[0], els, scale, L.w, L.h);
    const dataUrl = cv.toDataURL("image/png"), m = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
    if (!m) throw new Error("The Image Came Out Empty");
    return { base64: m[1], dataUrl, name: `${sh.file}.png` };
  };
  // a photo as a small JPEG data: URL (whole, never cropped), or "" (browser only)
  const toJpeg = (url, max = 520) => new Promise((res) => {
    if (!url || typeof url !== "string" || typeof Image === "undefined") return res("");
    const el = new Image();
    el.onload = () => { try { const k = Math.min(1, max / Math.max(el.naturalWidth || el.width, el.naturalHeight || el.height)); const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round((el.naturalWidth || el.width) * k)); cv.height = Math.max(1, Math.round((el.naturalHeight || el.height) * k)); const c = cv.getContext("2d"); c.fillStyle = "#FFFFFF"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(el, 0, 0, cv.width, cv.height); const out = cv.toDataURL("image/jpeg", 0.82); res(/^data:image\/jpeg;base64,/.test(out) ? out : ""); } catch (e) { res(""); } };
    el.onerror = () => res(""); el.src = url;
  });

  // ---------- 3. the screen ----------
  // host: {app, word ("Tanks"), one ("Tank"), vetLabel, today(), items(): [{id, name, sub, active}], item(id, from, to) → item
  //        (may be a Promise; photo as any data: URL), load() → settings, save(settings) → Promise, sharePdf({name, base64,
  //        title}) → Promise<message>, sharePng({name, base64, title}) → Promise<message>, copy(text) → Promise, toast(msg),
  //        theme: {bg, card, ink, soft, accent, line, onAccent}, onClose()}
  let open1 = null;
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const CSS = `#sitterov{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;background:var(--st-bg);color:var(--st-ink);overflow-y:auto;-webkit-overflow-scrolling:touch;font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 var(--ir, 0px) 0 var(--il, 0px)}
#sitterov *{box-sizing:border-box}#sitterov .stbar{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:calc(var(--it, env(safe-area-inset-top, 0px)) + 8px) 8px 8px 16px;background:var(--st-bg);border-bottom:1px solid var(--st-line);z-index:2}
#sitterov .stbar h1{flex:1;font-size:20px;margin:0}#sitterov .stx{min-width:48px;min-height:48px;border:0;background:transparent;color:var(--st-ink);font-size:22px;border-radius:24px;cursor:pointer}
#sitterov .stwrap{max-width:720px;margin:0 auto;padding:8px 16px max(calc(var(--ib, env(safe-area-inset-bottom, 0px)) + 40px), calc(var(--arc-overlay-bottom, 0px) + 16px))}#sitterov .stcard{background:var(--st-card);border:1px solid var(--st-line);border-radius:14px;padding:14px;margin:12px 0}
#sitterov h2{font-size:17px;margin:0 0 8px}#sitterov .sthint{color:var(--st-soft);font-size:14px;margin:4px 0 8px}
#sitterov label{display:block;font-size:14px;color:var(--st-soft);margin:6px 0}#sitterov label.stcheck{display:flex;align-items:center;gap:12px;min-height:48px;margin:8px 0 0;font-size:15px;color:var(--st-ink)}#sitterov .stcheck input{width:24px;height:24px;min-height:0;margin:0;padding:0;flex:none;accent-color:var(--st-accent)}#sitterov input,#sitterov textarea{display:block;width:100%;min-height:48px;margin-top:4px;padding:10px 12px;border:1px solid var(--st-line);border-radius:10px;background:var(--st-bg);color:var(--st-ink);font:inherit}
#sitterov textarea{min-height:96px;resize:vertical}#sitterov .strow{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:420px){#sitterov .strow{grid-template-columns:1fr}}
#sitterov .stchips{display:flex;flex-wrap:wrap;gap:8px}#sitterov .stchip{min-height:48px;padding:8px 14px;border-radius:24px;border:1px solid var(--st-line);background:var(--st-bg);color:var(--st-ink);font:inherit;cursor:pointer;max-width:100%;overflow-wrap:anywhere;text-align:left}
#sitterov .stchip[aria-pressed="true"]{background:var(--st-accent);border-color:var(--st-accent);color:var(--st-on)}#sitterov .stlinks{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
#sitterov .stbtn{min-height:48px;padding:10px 16px;border-radius:12px;border:1px solid var(--st-line);background:var(--st-card);color:var(--st-ink);font:inherit;font-weight:600;cursor:pointer}
#sitterov .stbtn.p{background:var(--st-accent);border-color:var(--st-accent);color:var(--st-on)}#sitterov .stacts{display:flex;flex-wrap:wrap;gap:10px}#sitterov .stacts .stbtn{flex:1 1 140px}
#sitterov .stprev{background:#fff;border-radius:8px;overflow:hidden;border:1px solid var(--st-line)}#sitterov .stprev svg{display:block;width:100%;height:auto}#sitterov .stprev .sthint{color:#555}
#sitterov .stbtn:disabled{opacity:.45;cursor:default}#sitterov .stpager{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}#sitterov details summary{min-height:48px;display:flex;align-items:center;cursor:pointer;font-weight:600}
#sitterov .stsum{font-size:15px;margin:6px 0 0}#sitterov .stsum li{margin:2px 0}`;
  // Focus back where the sheet was opened from (screen readers). The opener is the focused element inside any shadow root
  // (document.activeElement is only the card's host), else the control last tapped (a TalkBack double-tap doesn't always
  // move focus). If the app redrew it while the sheet was open, the same control is found again by its id or data-*
  // attributes in the same root. Test: test1931.
  let lastTap = null;
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("click", (e) => {
      const t = e.composedPath ? e.composedPath()[0] : e.target;
      const b = t && t.closest && t.closest('button, a[href], [role="button"], [tabindex]');
      if (b && !(b.closest && b.closest("#sitterov"))) lastTap = b;
    }, true);
  }
  const deepActive = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  const opener = () => {
    const a = deepActive();
    const el = a && a !== document.body && a !== document.documentElement && !a.shadowRoot ? a : lastTap;
    if (!el) return null;
    const keys = [...el.attributes].filter((x) => /^data-/.test(x.name)).map((x) => `[${x.name}="${String(x.value).replace(/["\\]/g, "\\$&")}"]`).join("");
    return { el, root: el.getRootNode ? el.getRootNode() : document, id: el.id, sel: keys ? el.tagName.toLowerCase() + keys : "" };
  };
  const refocus = (f) => {
    if (!f) return;
    let el = f.el;
    if (!el || !el.isConnected) el = (f.id && f.root.getElementById && f.root.getElementById(f.id)) || (f.sel && f.root.querySelector && f.root.querySelector(f.sel)) || null;
    if (el && el.focus) el.focus();
  };
  // the page behind a full-screen sheet can't be reached by TalkBack or Tab: every other part of the page goes inert while it
  // is open (not a toast or another live region, which must still be heard), and comes back as it was on close
  const inertBehind = (ov, on) => {
    if (!on) { (ov.__inerted || []).forEach((el) => el.removeAttribute("inert")); ov.__inerted = []; return; }
    ov.__inerted = [...ov.ownerDocument.body.children].filter((el) => el !== ov && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName) && !el.hasAttribute("inert") && !el.matches('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"]'));
    ov.__inerted.forEach((el) => el.setAttribute("inert", ""));
  };
  const close = () => {
    if (!open1) return false;
    const o = open1; open1 = null;
    const ov = document.getElementById("sitterov"); if (ov) { inertBehind(ov, false); ov.remove(); }
    document.documentElement.classList.remove("sitter-open");
    const st = document.getElementById("sitterstyle"); if (st) st.remove();
    try { o.host.onClose && o.host.onClose(); } catch (e) { /* the app's own */ }
    // (after onClose, which may redraw the app)
    const f = o.prevFocus;
    try { refocus(f); } catch (e) { /* gone */ }
    setTimeout(() => { try { const a = deepActive(); if (!a || a === document.body || a === document.documentElement) refocus(f); } catch (e) { /* gone */ } }, 60);
    return true;
  };
  const isOpen = () => !!open1;
  // open the screen; o: {only: item id (from an item's ⋮: just that one picked)}
  const open = async (host, o = {}) => {
    if (typeof document === "undefined") return false;
    if (open1) close();
    const prev = opener(); // (before the await: the app may redraw meanwhile)
    const today = (host.today && host.today()) || localToday();
    const saved = norm(await Promise.resolve(host.load ? host.load() : {}).catch(() => ({})));
    const list = (host.items ? host.items() : []).filter((x) => x && x.id);
    const st = { host, saved, list, pg: 0, prevFocus: prev };
    // a trip already under way keeps its dates (Corkbark's Away Dates read them); a past trip starts fresh from tomorrow
    const from = saved.from && (saved.from >= today || (saved.to && saved.to >= today)) ? saved.from : addDays(today, 1);
    const to = saved.to && saved.to >= from ? saved.to : addDays(from, 6);
    st.from = from; st.to = to;
    // (R7: dates the sheet filled in itself, not the saved trip; Save with them untouched doesn't store them as a trip)
    st.pre = saved.from === from && saved.to === to ? null : { from, to };
    st.pick = new Set(o.only && list.some((x) => x.id === o.only) ? [o.only] : list.filter((x) => x.active !== false && !saved.skip.includes(x.id)).map((x) => x.id));
    if (!st.pick.size && !o.only) list.filter((x) => x.active !== false).forEach((x) => st.pick.add(x.id));
    open1 = st;
    const th = host.theme || {};
    const style = document.createElement("style"); style.id = "sitterstyle"; style.textContent = CSS; document.head.appendChild(style);
    const ov = document.createElement("div"); ov.id = "sitterov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "sttitle");
    [["bg", "#FFFFFF"], ["card", "#F6F8F8"], ["ink", "#1D2A2E"], ["soft", "#55676D"], ["accent", "#2D7A6A"], ["line", "#D6DEDF"], ["on", "#FFFFFF"]].forEach(([k, d]) => ov.style.setProperty(`--st-${k}`, th[k === "on" ? "onAccent" : k] || d));
    document.body.appendChild(ov); inertBehind(ov, true);
    document.documentElement.classList.add("sitter-open"); // (an app lifts its toast above the sheet with html.sitter-open)
    draw(st);
    const t = document.getElementById("sttitle"); if (t) t.focus();
    return true;
  };
  // the settings as typed now
  const read = (st) => {
    const v = (id) => { const el = document.getElementById(id); return el ? el.value : ""; };
    // (starts from what was saved, so a key this build doesn't know, from a later build, is kept: R5 finding 8)
    const s = norm({ ...(st.saved && typeof st.saved === "object" ? st.saved : {}), owner: { name: v("st_on"), phone: v("st_op") }, backup: { name: v("st_bn"), phone: v("st_bp") }, vet: { name: v("st_vn"), phone: v("st_vp") }, notes: v("st_notes"), from: v("st_from"), to: v("st_to"), skip: st.list.filter((x) => !st.pick.has(x.id)).map((x) => x.id), itemNotes: { ...st.saved.itemNotes }, trip: st.saved.trip, away: st.host.awayLabel ? !!(document.getElementById("st_away") || {}).checked : st.saved.away === true });
    st.list.forEach((x) => { const el = document.getElementById(`st_in_${x.id}`); if (el) { const t = para(el.value, 600); if (t) s.itemNotes[x.id] = t; else delete s.itemNotes[x.id]; } });
    return s;
  };
  const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
  // (R7: the dates the sheet filled in itself, left as they were, aren't saved as a trip: the saved ones stay)
  const unPre = (st, s) => { if (!st.pre || s.from !== st.pre.from || s.to !== st.pre.to) return s; const sv0 = st.saved && typeof st.saved === "object" ? st.saved : {}; s.from = sv0.from || ""; s.to = sv0.to || ""; return s; };
  const save = async (st, quiet) => {
    const s = read(st);
    if (!quiet) unPre(st, s);
    // a phone with no digits in it ("call me") isn't saved, the way the apps' own Vet box refuses it (R6 part C 16);
    // one saved that way before is left as it is
    const sv = st.saved && typeof st.saved === "object" ? st.saved : {};
    for (const [now1, was1, label] of [[s.owner, sv.owner, "Your Phone"], [s.backup, sv.backup, "Backup Phone"], [s.vet, sv.vet, `${st.host.vetLabel || "Emergency Vet"} Phone`]]) {
      const ph = now1 && now1.phone, was = was1 && was1.phone;
      if (ph && ph !== was && !/\d/.test(ph)) { st.host.toast(`⚠️ ${label}: Enter A Number`); return false; }
    }
    if (same(s, st.saved)) { if (!quiet) st.host.toast("✅ Sitter Details Already Saved"); return true; }
    try { await st.host.save(s); st.saved = s; if (!quiet) st.host.toast("✅ Sitter Details Saved"); return true; }
    catch (e) { st.host.toast(`⚠️ Not Saved: ${(e && e.message) || e}`); return false; }
  };
  const sheetOf = async (st) => {
    const s = read(st), tr = trip(s.from, s.to, (st.host.today && st.host.today()) || localToday());
    if (!tr.ok) throw Object.assign(new Error(tr.error), { refuse: true });
    const ids = st.list.filter((x) => st.pick.has(x.id)).map((x) => x.id);
    if (!ids.length) throw Object.assign(new Error(`⚠️ Pick At Least One ${st.host.one || "Tank"}`), { refuse: true });
    const items = [];
    for (const id of ids) { const it = await Promise.resolve(st.host.item(id, tr.from, tr.to)); if (it) { if (it.photo && !/^data:image\/jpe?g;base64,/.test(it.photo)) it.photo = await toJpeg(it.photo); else if (it.photo) it.photo = await toJpeg(it.photo); items.push(it); } }
    return build({ app: st.host.app, word: st.host.word, vetLabel: st.host.vetLabel, from: tr.from, to: tr.to, items, settings: s });
  };
  // "7 days with the sitter: Dec 27 – Jan 2. Back Jan 3 is your first day home."
  const daysHint = (from, to) => {
    const sp = days(from, to); if (!sp.length) return "Pick the dates you're away.";
    // (a trip over the limit says so, not the first 60 days and a far-off day home: R6 part C 16)
    const all = daysBetween(from, lastAway(from, to)) + 1; if (all > MAX_DAYS) return `That's ${plural(all, "day")} away: pick ${MAX_DAYS} days or less.`;
    const b = firstHome(from, to);
    return `${plural(sp.length, "day")} with the sitter: ${sp.length === 1 ? dayLabel(sp[0]) : `${dayLabel(sp[0])} – ${dayLabel(sp[sp.length - 1])}`}.${from === to ? " A one-day trip." : ` Back ${dayLabel(b)} is your first day home.`}`;
  };
  const draw = (st) => {
    const ov = document.getElementById("sitterov"); if (!ov) return;
    const H = st.host, s = st.saved, one = H.one || "Tank", word = H.word || "Tanks";
    ov.innerHTML = `<div class="stbar"><h1 id="sttitle" tabindex="-1">Pet Sitter Sheet</h1><button class="stx" id="stclose" aria-label="Close">✕</button></div><div class="stwrap">
      <p class="sthint">One sheet for whoever looks after your ${esc(word.toLowerCase())} while you're away: what to feed, on which days, what to check, and who to call.</p>
      <div class="stcard"><h2>Dates Away</h2><div class="strow"><label>Leave<input type="date" id="st_from" value="${esc(st.from)}"></label><label>Back<input type="date" id="st_to" value="${esc(st.to)}"></label></div><p class="sthint" id="stdays" aria-live="polite">${esc(daysHint(st.from, st.to))}</p>${H.datesHint ? `<p class="sthint">${esc(H.datesHint)}</p>` : ""}${H.awayLabel ? `<label class="stcheck"><input type="checkbox" id="st_away" ${s.away ? "checked" : ""}><span>${esc(H.awayLabel)}</span></label>${H.awayHint ? `<p class="sthint">${esc(H.awayHint)}</p>` : ""}` : ""}</div>
      <div class="stcard"><h2>Include</h2>${st.list.length ? `<div class="stchips" role="group" aria-label="Include">${st.list.map((x) => `<button type="button" class="stchip" data-stpick="${esc(x.id)}" aria-pressed="${st.pick.has(x.id)}">${esc(x.name)}${x.active === false ? " (Archived)" : ""}</button>`).join("")}</div><div class="stlinks"><button type="button" class="stbtn" id="stall">Pick All</button><button type="button" class="stbtn" id="stnone">Pick None</button></div>` : `<p class="sthint">Nothing to include yet. Add a ${esc(one.toLowerCase())} first.</p>`}</div>
      <div class="stcard"><h2>Contacts</h2><div class="strow"><label>Your Name<input id="st_on" autocomplete="name" maxlength="80" value="${esc(s.owner.name)}"></label><label>Your Phone<input id="st_op" type="tel" autocomplete="tel" maxlength="40" value="${esc(s.owner.phone)}"></label></div>
        <div class="strow"><label>Backup Contact<input id="st_bn" maxlength="80" value="${esc(s.backup.name)}"></label><label>Backup Phone<input id="st_bp" type="tel" maxlength="40" value="${esc(s.backup.phone)}"></label></div>
        <div class="strow"><label>${esc(H.vetLabel || "Emergency Vet")}<input id="st_vn" maxlength="80" value="${esc(s.vet.name)}"></label><label>${esc(H.vetLabel || "Emergency Vet")} Phone<input id="st_vp" type="tel" maxlength="40" value="${esc(s.vet.phone)}"></label></div></div>
      <div class="stcard"><h2>Notes For The Sitter</h2><label for="st_notes" class="sthint">Where the food is, the door code, anything else.</label><textarea id="st_notes" maxlength="2000">${esc(s.notes)}</textarea>
        ${st.list.length ? `<details><summary>Notes For Each ${esc(one)}</summary>${st.list.map((x) => `<label>${esc(x.name)}<input id="st_in_${esc(x.id)}" maxlength="600" value="${esc(s.itemNotes[x.id] || "")}"></label>`).join("")}</details>` : ""}
        <div class="stlinks"><button type="button" class="stbtn" id="stsave">Save Details</button></div></div>
      <div class="stcard"><h2>Preview</h2><div class="stprev" id="stprev"><p class="sthint" style="padding:12px">Making the preview…</p></div><div class="stpager"><button type="button" class="stbtn" id="stpgp" aria-label="Back: Previous Page" disabled>‹ Back</button><span id="stpgn" aria-live="polite"></span><button type="button" class="stbtn" id="stpgn2" aria-label="Next Page" disabled>Next ›</button></div></div>
      <div class="stcard"><h2>Share</h2><div class="stacts"><button type="button" class="stbtn p" id="stpdf">Share PDF</button><button type="button" class="stbtn" id="stpng">Share Image</button><button type="button" class="stbtn" id="sttext">Copy As Text</button></div><p class="sthint">The PDF has a day-by-day checklist page to print.</p></div>
    </div>`;
    const $ = (id) => document.getElementById(id);
    $("stclose").addEventListener("click", () => { finish(st); });
    const redate = () => { st.from = $("st_from").value; st.to = $("st_to").value; $("stdays").textContent = daysHint(st.from, st.to); preview(st); };
    $("st_from").addEventListener("change", () => { if (realDate($("st_from").value) && (!realDate($("st_to").value) || $("st_to").value < $("st_from").value)) $("st_to").value = addDays($("st_from").value, 6); redate(); });
    $("st_to").addEventListener("change", redate);
    ov.querySelectorAll("[data-stpick]").forEach((b) => b.addEventListener("click", () => { const id = b.dataset.stpick; if (st.pick.has(id)) st.pick.delete(id); else st.pick.add(id); b.setAttribute("aria-pressed", String(st.pick.has(id))); H.toast(st.pick.has(id) ? `✅ Included ${b.textContent}` : `Left Out ${b.textContent}`); preview(st); }));
    $("stall") && $("stall").addEventListener("click", () => { st.list.forEach((x) => st.pick.add(x.id)); ov.querySelectorAll("[data-stpick]").forEach((b) => b.setAttribute("aria-pressed", "true")); H.toast(`✅ All ${word} Included`); preview(st); });
    $("stnone") && $("stnone").addEventListener("click", () => { st.pick.clear(); ov.querySelectorAll("[data-stpick]").forEach((b) => b.setAttribute("aria-pressed", "false")); H.toast(`Left Out All ${word}`); preview(st); });
    $("stsave").addEventListener("click", () => save(st));
    // Away Dates: saved as soon as it's ticked, with the trip's dates (they must be real first)
    $("st_away") && $("st_away").addEventListener("change", async (e) => {
      const on = e.currentTarget.checked, tr = trip($("st_from").value, $("st_to").value, (H.today && H.today()) || localToday());
      if (on && !tr.ok) { e.currentTarget.checked = false; H.toast(tr.error); return; }
      if (await save(st, true)) H.toast(on ? `✈️ Away Dates On: ${dayLabel(tr.from)} – ${dayLabel(tr.to)}` : "Away Dates Off");
      else e.currentTarget.checked = !on;
    });
    ov.querySelectorAll("input:not([type=date]),textarea").forEach((el) => el.addEventListener("change", () => preview(st)));
    $("stpgp").addEventListener("click", () => { if (st.pg > 0) { st.pg--; preview(st, true); } });
    $("stpgn2").addEventListener("click", () => { if (st.pg < (st.pages || 1) - 1) { st.pg++; preview(st, true); } });
    const go = async (btn, fn) => {
      if (st.busy) { H.toast("Just A Moment, Still Making It"); return; }
      st.busy = true; btn.disabled = true;
      try { await save(st, true); const sh = await sheetOf(st); await fn(sh); }
      catch (e) { H.toast(e && e.refuse ? e.message : `⚠️ Couldn't Make The Sheet: ${(e && e.message) || e}`); }
      finally { st.busy = false; if ($(btn.id)) $(btn.id).disabled = false; }
    };
    $("stpdf").addEventListener("click", (e) => go(e.currentTarget, async (sh) => { const p = pdf(sh); const msg = await H.sharePdf({ name: p.name, base64: p.base64, title: p.title }); H.toast(/^Not /.test(msg || "") ? msg : `✅ ${msg || "PDF Ready"}`); }));
    $("stpng").addEventListener("click", (e) => go(e.currentTarget, async (sh) => { const im = await png(sh); const msg = await H.sharePng({ name: im.name, base64: im.base64, title: `${sh.title}: ${sh.rangeShort}` }); H.toast(/^Not /.test(msg || "") ? msg : `✅ ${msg || "Image Ready"}`); }));
    $("sttext").addEventListener("click", (e) => go(e.currentTarget, async (sh) => { await H.copy(text(sh)); H.toast("✅ Copied: Paste It Into A Message"); }));
    preview(st);
  };
  // the preview: page pg of the PDF as SVG (made a moment after the last change)
  const preview = (st, now) => {
    clearTimeout(st.pvT);
    st.pvT = setTimeout(async () => {
      if (open1 !== st) return;
      const box = document.getElementById("stprev"), pn = document.getElementById("stpgn"); if (!box) return;
      try {
        const sh = await sheetOf(st); if (open1 !== st) return;
        const d = doc(sh); st.pages = d.pages.length; if (st.pg >= st.pages) st.pg = st.pages - 1;
        box.innerHTML = J().svg(d, st.pg, { label: `Page ${st.pg + 1} Of ${st.pages}` });
        pn.textContent = `Page ${st.pg + 1} Of ${st.pages}`;
      } catch (e) { box.innerHTML = `<p class="sthint" style="padding:12px">${esc(e && e.refuse ? String(e.message).replace(/^⚠️\s*/, "") : "The preview couldn't be made.")}</p>`; pn.textContent = ""; st.pages = 1; st.pg = 0; }
      pager(st);
    }, now ? 0 : 250);
  };
  // the pager: ‹ Back off on the first page, Next › off on the last (a one-page sheet: both off)
  const pager = (st) => {
    const p = document.getElementById("stpgp"), n = document.getElementById("stpgn2"), last = Math.max(0, (st.pages || 1) - 1);
    if (p) p.disabled = !(st.pg > 0);
    if (n) n.disabled = !(st.pg < last);
  };
  // closing keeps what was typed (one toast when it saved something)
  const finish = async (st) => { const s = unPre(st, read(st)); if (!same(s, st.saved)) await save(st); close(); };
  const back = () => { if (!open1) return false; finish(open1); return true; };

  return { MAX_DAYS, KINDS, days, awayDays, lastAway, firstHome, isAway, trip, dates, often, onDays, norm, isEmpty, build, text, lay, doc, pdf, svg, paint, png, toJpeg, open, close, back, isOpen, dayLabel, clock, addDays, localToday, dayOf };
});
