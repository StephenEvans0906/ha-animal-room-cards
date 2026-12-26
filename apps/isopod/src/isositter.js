// Leaflitter's Pet Sitter Sheet: the adapter (each active colony → the sheet's neutral item, app/www/sitter.js's header)
// and the host the shared screen (SitterSheet.open) is given. Free for everyone. Opened from More → Pet Sitter Sheet, or a
// colony's popup (its footer's 🧾 Sitter Sheet: only that colony picked). Android Back closes it first (isoapp.js).
// Leaflitter has one care event, "Misted & Fed": so a colony's feeding and its misting follow the mist schedule, and the
// sheet says both (Feed, plus a Mist task on the same days: two things to do, two boxes on the checklist). Protein, calcium
// and the litter top-up are tasks, shown only when they fall in the trip. The schedules are the keeper's own (Edit Bin, or the
// app's defaults the Today page and reminders already use); the care card (when the guide wrote it) only adds labeled facts.
// Saved details (contacts, notes, dates) live in sitter.json on this phone and in the backup file (isoapp.js), never in the
// lists that sync.
(function () {
  "use strict";
  const W = window;
  if (W.IsoSitter) return;
  const S = () => W.SitterSheet || null;
  const A = () => W.IsoApp || null;
  const parse = (t) => { try { const j = JSON.parse(t || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const DAY = 86400000;
  const dnum = (s) => Date.parse(s + "T00:00:00Z");
  const addDays = (s, n) => new Date(dnum(s) + n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((dnum(b) - dnum(a)) / DAY);
  const localDay = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  const today = () => (W.ARC && W.ARC.todayStr ? W.ARC.todayStr() : localDay());
  const careIso = (v) => (W.IsopodLogic && W.IsopodLogic.careIso ? W.IsopodLogic.careIso(v) : /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");
  // "added" is YYYY-MM-DD or "Dec 10, 2026"
  const addedIso = (v) => {
    const t = String(v || "").trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    const m = t.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/); if (!m) return "";
    const mo = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[1].toLowerCase());
    return mo < 0 ? "" : `${m[3]}-${String(mo + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  };

  // ---------- the schedules: the same rule as the card's dueOf (cards/isopod-room-card.js; test1455 checks they agree) ----------
  const SCHED = { mist: ["last_care", 7], protein: ["protein", 14], calcium: ["calcium", 30], topup: ["topup", 0] };
  const every = (d, k) => {
    const v = d && d.every && typeof d.every === "object" ? d.every[k] : undefined;
    if (v !== undefined && v !== null && v !== "" && isFinite(+v)) return Math.max(0, Math.round(+v));
    if (d && d.kind === "springtail" && (k === "protein" || k === "calcium")) return 0;
    return k === "mist" && /twice/i.test(String((d && d.care && d.care.mist_schedule) || "")) ? 3 : SCHED[k] ? SCHED[k][1] : 0;
  };
  // one schedule of a bin ({_d or description, status}) → null (none) or {every, last, next}
  const sched = (b, k, t = today()) => {
    const d = b._d || parse(b.description), n = every(d, k); if (!n) return null;
    const last = careIso(d[SCHED[k][0]]);
    if (!last && k === "mist") return b.status === "completed" ? { every: n, last: "", next: addDays(t, n) } : { every: n, last: "", next: t };
    const from = last || addedIso(d.added) || t, real = addDays(from, n), L = W.IsopodLogic, set = maint();
    // Maintenance Days (isoapp.js, tests 2960-2962): the same move onto a care day as the card's dueOf
    if (!L || !L.maintSnap) return { every: n, last, next: real };
    const ctx = { today: t, lastDone: last || addedIso(d.added) || "", every: n, exact: d.maintExact === true };
    const next = L.maintSnap(real, set, ctx);
    return { every: n, last, next, snap: L.maintOn(set) && !ctx.exact && n >= L.maintGap(L.maintNorm(set).days) ? { set, ctx } : null };
  };
  const maint = () => { try { const a = A(); return a && a.maint ? a.maint() : null; } catch (e) { return null; } };
  // the days on a trip a moved schedule falls on: the sitter does it on the care day, and the next one counts from there
  // (a date already past counts as the first day of the trip, as the sheet's own rule)
  const snapDays = (x, from, to) => {
    const L = W.IsopodLogic, out = []; if (!from || !to) return null;
    let d = x.next < from ? from : x.next;
    for (let i = 0; i < 400 && d < to; i++) { out.push(d); const real = addDays(d, x.every); d = L.maintSnap(real, x.snap.set, { ...x.snap.ctx, today: from, lastDone: d }); }
    return out;
  };
  // the keeper set this schedule themself (Edit Bin), rather than the app's default
  const ownSched = (d, k) => { const v = d && d.every && typeof d.every === "object" ? d.every[k] : undefined; return v !== undefined && v !== null && v !== "" && isFinite(+v); };

  // ---------- the adapter ----------
  const card = () => (A() && A().card) || null;
  const live = () => { const c = card(); if (!c || !c._model) return []; try { return c._model().bins.filter((b) => !(b._d && b._d.archived)); } catch (e) { return []; } };
  const idOf = (b) => String((b._d && b._d.id) || b.summary || "");
  const titleWords = (s) => String(s || "").replace(/(^|[\s(])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
  // the count in plain words: "About 60 Isopods", "About 20-30 Isopods", "Not Counted"
  const countWords = (d, spring) => {
    const c = W.IsopodLogic && W.IsopodLogic.binCount ? W.IsopodLogic.binCount(d) : { n: null, text: "" };
    if (spring) return "A Springtail Culture";
    if (c.n != null) return `About ${Number(c.n).toLocaleString("en-US")} ${c.n === 1 ? "Isopod" : "Isopods"}`;
    if (c.text) return /^\d/.test(c.text) ? `About ${c.text} Isopods` : `Not Counted (${c.text})`;
    return "Not Counted";
  };
  // what to put in, in a sitter's words (from the care card's diet when there is one)
  const foodOf = (d, spring) => {
    const diet = String((d.care && d.care.diet) || "").toLowerCase();
    if (spring || /yeast|rice/.test(diet)) return "Dry Yeast Or Rice";
    if (/springtail food|fungus/.test(diet)) return "Springtail Food";
    if (!diet || /vegetable|veggie/.test(diet)) return "Veggies (Carrot Or Squash)";
    return "Fish Flakes";
  };
  // the care card's words are the guide's (or the built-in springtail card) while nobody edited it
  const guideCard = (care) => !!care && typeof care === "object" && !care.edited && !care.error && (!!care.guide || /Built-in/i.test(String(care.confidence || "")));
  const sentence = (s) => { const t = String(s || "").trim().replace(/\s+/g, " "); return t ? (/[.!?]$/.test(t) ? t : `${t}.`) : ""; };

  // the newest photo of a colony (ARC.photos, this phone only), or ""
  async function photoOf(b) {
    const ph = W.ARC && W.ARC.photos, c = card();
    try {
      if (!ph || !ph.available() || !c || !c._binKey) return "";
      const key = c._binKey(b); if (!key) return "";
      const rec = (await ph.index()).find((x) => x.key === key); if (!rec) return "";
      const x = await ph.get(rec.id); return x && typeof x.data === "string" ? x.data : "";
    } catch (e) { return ""; }
  }

  // one bin → the sheet's item (photo left out when withPhoto is false: tests, Node)
  async function item(b, o = {}) {
    const d = b._d || parse(b.description), spring = d.kind === "springtail", care = d.care && typeof d.care === "object" ? d.care : {};
    const t = o.today || today();
    const mist = sched(b, "mist", t);
    const sci = care.name && String(care.name).toLowerCase() !== String(b.summary).toLowerCase() ? String(care.name) : "";
    const it = {
      id: idOf(b), name: b.summary, sub: [sci, countWords(d, spring)].filter(Boolean).join(" · "), kind: spring ? "springtail" : "isopod",
      feed: mist ? { every: mist.every, next: mist.next, ...(mist.snap && o.from ? { on: snapDays(mist, o.from, o.to) } : {}), food: foodOf(d, spring), src: "you" } : {},
      tasks: [], checks: [], donts: [], callIf: [], guide: [],
    };
    if (mist) it.tasks.push({ key: "mist", label: "Mist", every: mist.every, next: mist.next, ...(mist.snap && o.from ? { on: snapDays(mist, o.from, o.to) } : {}), how: spring ? "Add a few drops of water if the top looks dry" : "A light spray on the damp side; never flood the bin", src: "you" });
    const TASK = {
      protein: ["Add Protein", "A pinch of fish flakes or dried shrimp in one spot; take out what's left after a day or two"],
      calcium: ["Add Calcium", "Put a piece of cuttlebone or crushed eggshell on top if the last piece is gone"],
      topup: ["Top Up The Leaf Litter", "Add a handful of dry leaves on top"],
    };
    for (const k of ["protein", "calcium", "topup"]) {
      if (spring && k !== "topup") continue; // a springtail culture has no protein or calcium schedule
      const x = sched(b, k, t); if (x) it.tasks.push({ key: k, label: TASK[k][0], every: x.every, next: x.next, ...(x.snap && o.from ? { on: snapDays(x, o.from, o.to) } : {}), how: TASK[k][1], src: "you" });
    }
    // per-bin targets (stored on the bin when it was linked to the guide): the temperature in °F
    if (d.tgt && Array.isArray(d.tgt.t) && d.tgt.t.length === 2 && d.tgt.t.every((v) => isFinite(+v))) it.temp = [+d.tgt.t[0], +d.tgt.t[1]];
    if (d.problem) it.callIf.push("The Mold Or Mites I Saw Come Back Or Spread");
    if (d.quarantine && d.quarantine.since) it.donts.push("Don't Use The Same Spoon Or Mister In Other Bins (In Quarantine)");
    // the care card fills gaps, labeled, while the guide's own words: what they eat, and how often to mist unless the keeper set it
    if (guideCard(care)) {
      if (care.diet) it.guide.push(`They eat: ${sentence(care.diet).replace(/^./, (c) => c.toLowerCase())}`);
      if (care.mist_schedule && !ownSched(d, "mist")) it.guide.push(`Misting: ${sentence(care.mist_schedule).replace(/^./, (c) => c.toLowerCase())}`);
    }
    if (o.photo !== false) { const p = await photoOf(b); if (p) it.photo = p; }
    return it;
  }

  // ---------- the host ----------
  const brand = () => String((W.ISO_CONFIG && W.ISO_CONFIG.appName) || "Leaflitter").replace(/ Test$/, "") || "Leaflitter";
  const say = (m) => { const a = A(); if (a && a.toast) a.toast(m); };
  async function copy(text) {
    try { if (W.navigator.clipboard && W.navigator.clipboard.writeText) { await W.navigator.clipboard.writeText(text); return; } } catch (e) { /* the fallback below */ }
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand && document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    if (!ok) throw new Error("This Phone Wouldn't Copy The Text");
  }
  const host = () => ({
    app: brand(), word: "Colonies", one: "Colony",
    // isopods aren't taken to a vet: the people who know them are whoever sold them (a breeder or a shop)
    vetLabel: "Breeder Or Shop",
    // Away Dates (isoroom.js): while away, nothing shows as due on Today or in the reminder; it waits for the day back
    awayLabel: "Pause Today And Reminders While I'm Away", awayHint: "Care that falls due on these days shows the day you're back, not as missed.",
    today,
    items: () => live().map((b) => ({ id: idOf(b), name: b.summary, sub: "", active: true })),
    item: (id, from, to) => { const b = live().find((x) => idOf(x) === id); return b ? item(b, { from, to }) : null; },
    load: () => (A() && A().sitterLoad ? A().sitterLoad() : {}),
    save: (s) => { if (!A() || !A().sitterSave) return Promise.reject(new Error("This Phone Can't Keep Them")); return A().sitterSave(s); },
    sharePdf: (f) => A().shareB64(f.name, f.base64, "application/pdf"),
    sharePng: (f) => A().shareB64(f.name, f.base64, "image/png"),
    copy, toast: say,
    // Leaflitter's earthy theme (apps/isopod/src/index.html): leaf-litter brown, parchment text, leaf green
    theme: { bg: "#140b06", card: "#2e1f14", ink: "#e9e2cf", soft: "#b8ac98", accent: "#b9eaa0", line: "#4a3423", onAccent: "#13240c" },
    onClose: () => { document.documentElement.classList.remove("sitter-open"); const c = card(); if (c && c._render) c._render(); }, // (Today follows Away Dates)
  });
  async function open(o = {}) {
    const SS = S();
    if (!SS || !SS.open) { say("⚠️ The Pet Sitter Sheet Isn't In This Build"); return false; }
    if (!live().length) { say("🌱 Add A Colony First: The Sheet Lists Your Colonies"); return false; }
    document.documentElement.classList.add("sitter-open");
    try { return await SS.open(host(), o.only ? { only: o.only } : {}); }
    catch (e) { document.documentElement.classList.remove("sitter-open"); say(`⚠️ Couldn't Open The Sitter Sheet: ${(e && e.message) || e}`); return false; }
  }
  const back = () => { const SS = S(); return !!(SS && SS.isOpen && SS.isOpen() && SS.back()); };
  const isOpen = () => { const SS = S(); return !!(SS && SS.isOpen && SS.isOpen()); };

  W.IsoSitter = { open, back, isOpen, item, sched, every, host, idOf, foodOf, countWords };
})();
