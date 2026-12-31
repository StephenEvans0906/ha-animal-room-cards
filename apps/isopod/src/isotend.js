// Leaflitter's weekly round (Dec 30 2026): the Tending Round on Today (bin by bin in rack order, each bin's due jobs as
// toggles plus Looks Fine, All Done per section, "18 Of 54 Done", done rows kept and struck), Racks And Shelves with Sort
// Colonies (Rack, Name, Due), the Log sheet in Siphon's shape (a colony and a kind in 2 taps; Several Colonies), the colony
// page's quick pop-up menus (Misted Only / Fed Only, the last foods), the Count Estimate (a photo or a tally of a sample
// area) and Breeding Pace, and the one-time Turn On Reminders card. All free. App only (window.ARC.ISOTEND, loaded after
// isolayout.js, which calls it); the dashboard card never loads it. Tests 5800-5839.
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  const ARC = (W.ARC = W.ARC || {});
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I_LOG = "todo.isopod_log", I_BINS = "todo.isopods";
  const K = () => W.APPKIT || null;
  const kic = (n, size = 20) => (K() && K().icon ? K().icon(n, size) : "");
  const L = () => W.IsopodLogic || {};
  const today = () => (ARC.todayStr ? ARC.todayStr() : new Date().toISOString().slice(0, 10));
  const iso = (v) => (L().careIso ? L().careIso(v) : /^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10) : "");
  const days = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
  const pretty = (d) => (ARC.prettyShort ? ARC.prettyShort(d) : d);
  const LS = () => { try { return W.localStorage; } catch (e) { return null; } };
  const pref = (k, v) => { const s = LS(); if (!s) return null; try { if (v === undefined) return s.getItem(`isopod/${k}`); if (v === null) s.removeItem(`isopod/${k}`); else s.setItem(`isopod/${k}`, v); } catch (e) { /* no storage */ } return null; };
  const st = (card) => card._state;
  const plural = (n, one, many) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many || `${one}s`}`;
  const parse = (d) => { try { const j = JSON.parse(d || "{}"); return j && typeof j === "object" ? j : {}; } catch (e) { return {}; } };
  const app = () => W.IsoApp || null;
  // a double tap lands once (the row under the finger changes as it saves); tests set W.__isoTapGuardMs = 0
  const guardMs = () => (W.__isoTapGuardMs != null ? W.__isoTapGuardMs : 700);

  // ---------- the care jobs a round is made of ----------
  // [key, Today's word in dueSchedule, the label, the event that does it, the bin's date field, the kit icon]
  // (plain words first, the hobby word in brackets: a beginner didn't know "Top-Up", "Mancae" or what protein to give)
  const PLAIN = { protein: "Protein (e.g. Fish Flakes)", calcium: "Calcium (e.g. Cuttlebone)", topup: "Top Up Leaf Litter", mancae: "Babies Spotted (Mancae)" };
  const JOBS = [["mist", "Misting", "Misted + Fed", "Misted & Fed", "last_care", "drop"], ["protein", "Protein", PLAIN.protein, "Protein", "protein", "food"], ["calcium", "Calcium", PLAIN.calcium, "Calcium", "calcium", "bone"], ["topup", "Top-Up", PLAIN.topup, "Litter / Substrate Top-Up", "topup", "leaf"]];
  // what a job is, said in its toast (with Undo) the first 3 times it's logged from a one-tap button on this phone: a tap
  // to find out what "Top-Up" meant logged it, and only the toast explained the word (l-beginner)
  const WHAT = { mist: "That means a spray of water on the damp end and fresh food put in.", protein: "That means a pinch of protein, such as fish flakes, shrimp pellets or dried mealworms.", calcium: "That means calcium for their shells, such as cuttlebone, eggshell or limestone.", topup: "That means a fresh layer of dry leaves on top, which is also their main food." };
  function jobSaid(k, name) {
    const n = +(pref(`said/${k}`) || 0); if (!WHAT[k] || n >= 3) return "";
    pref(`said/${k}`, String(n + 1));
    return `. ${WHAT[k]} Tap Undo if you didn't do it.`;
  }
  // a one-tap job (Today's round, the colony page's buttons): saved at once with Undo, its toast saying what it is at first
  function logJob(card, name, k, what) {
    const food = what != null ? what : (k === "protein" || k === "calcium") && card._lastFoods ? card._lastFoods(name, J[k].ev)[0] || "" : "";
    const more = jobSaid(k, name);
    return card._logVia("isopod_log", { species: name, event: J[k].ev, ...(food ? { what: food } : {}) }, name, I_LOG, more, k === "topup" ? `✅ ${name} Topped Up${more}` : "");
  }
  const J = Object.fromEntries(JOBS.map((x) => [x[0], { key: x[0], word: x[1], label: x[2], ev: x[3], field: x[4], ic: x[5] }]));
  const BY_WORD = Object.fromEntries(JOBS.map((x) => [x[1], x[0]]));
  const FINE = "Looks Fine";
  const OPT = { "Mancae Spotted": "Babies Spotted (Mancae)", "Litter / Substrate Top-Up": "Top Up Leaf Litter (Litter / Substrate Top-Up)", Protein: "Protein (e.g. Fish Flakes)", Calcium: "Calcium (e.g. Cuttlebone)" }; // (a Note: the round's record that a bin was looked at and needed nothing)

  // ---------- racks and sorting ----------
  const rackOf = (b) => String(((b && (b._d || parse(b.description))) || {}).rack || "").trim();
  // natural order: "Rack 2" before "Rack 10", "A1" before "A2"; no rack last
  const natCmp = (a, b) => String(a).localeCompare(String(b), "en", { numeric: true, sensitivity: "base" });
  const SORTS = [["rack", "Rack Or Shelf"], ["name", "Name"], ["due", "Most Due First"]];
  const sortMode = () => { const v = pref("sort"); return SORTS.some(([k]) => k === v) ? v : "name"; };
  const hasRacks = (list) => list.some((b) => rackOf(b));
  // how late a bin's most overdue job is (-1: nothing due), for Most Due First
  const lateOf = (items, name) => items.filter((it) => it.bin === name).reduce((m, it) => Math.max(m, it.late || 0), -1);
  function sortBins(card, list, mode = sortMode()) {
    const out = [...list];
    if (mode === "rack") return out.sort((a, b) => { const ra = rackOf(a), rb = rackOf(b); return (!ra - !rb) || natCmp(ra, rb) || natCmp(a.summary, b.summary); });
    if (mode === "due") { let items = []; try { items = (card.dueSchedule(1)[0] || {}).items || []; } catch (e) { items = []; } return out.sort((a, b) => lateOf(items, b.summary) - lateOf(items, a.summary) || natCmp(a.summary, b.summary)); }
    return out.sort((a, b) => natCmp(a.summary, b.summary));
  }

  // ---------- what a bin needs today, and what was done today ----------
  // → [{bin, b, rack, jobs: [{k, label, ev, ic, late, done, due, job?}], fine, problem}] for the live colonies `mine` lets in
  function round(card, c, mine = () => true) {
    const t = today(), live = c.live.filter((b) => mine(b.summary)), keep = (st(card) && st(card).isoKeep && st(card).isoKeep.day === t && st(card).isoKeep.map) || {};
    let items = []; try { items = (card.dueSchedule(1)[0] || {}).items || []; } catch (e) { items = []; }
    // (around a trip its days don't count as late, as By Job says it: "Due Today", never "Overdue 12d" the day you're back)
    const R = app() && W.IsoRoom ? W.IsoRoom : null;
    let calm = false; try { calm = !!(R && (R.awayNow() || R.justBack() || (R.trip && R.trip()))); } catch (e) { calm = false; }
    if (calm) items = items.map((it) => ({ ...it, late: 0 }));
    const logs = card._items ? card._items(I_LOG) : [];
    const out = [];
    for (const b of live) {
      const d = b._d || {}, name = b.summary, jobs = [];
      for (const [k] of JOBS) {
        const due = items.find((it) => it.bin === name && it.kind === J[k].word && !it.job);
        const done = iso(d[J[k].field]) === t;
        // (a done chip tapped again is taken back and stays on the round for this session, so a stray tap can be put right
        // with one more tap; it used to vanish when the job wasn't due, l-weekly25)
        const kept = !!(keep[`${name}|${k}`]);
        if (due || done || kept) jobs.push({ k, label: J[k].label, ev: J[k].ev, ic: J[k].ic, late: due ? due.late || 0 : 0, done: done && !due, due: !!due, kept: kept && !due && !done });
      }
      // the colony's own jobs (Add A Job): due now, or done today
      let own = []; try { own = card._jobsOf ? card._jobsOf(b) : []; } catch (e) { own = []; }
      own.forEach((j) => { if (j.paused || j.finished) return; const done = j.last === t; if ((j.isDue && !done) || done) jobs.push({ k: `job:${j.id}`, label: j.name, ic: "clipboard", late: j.isDue ? j.late || 0 : 0, done: done && !j.isDue, due: !!j.isDue && !done, job: j.id }); });
      let fine = false;
      try { fine = L().IsoLogic.ents(logs, name).some((x) => x.d.event === "Note" && iso(x.d.date) === t && String(x.d.note || "").trim() === FINE); } catch (e) { fine = false; }
      out.push({ bin: name, b, rack: rackOf(b), jobs, fine, problem: String(d.problem || "").trim(), probSaid: d.problem && card._probLabel ? card._probLabel(d.problem) : "" });
    }
    return out;
  }
  const progress = (rows) => { let done = 0, total = 0; rows.forEach((r) => r.jobs.forEach((j) => { if (j.kept) return; total++; if (j.done) done++; })); return { done, total }; };

  // ---------- Today: the view switch, the progress line, the round ----------
  const todayView = () => (pref("todayView") === "job" ? "job" : "bin");
  function viewSwitchHtml() {
    const v = todayView();
    return `<div class="k-chips iso-tview" role="group" aria-label="Show Today">${[["bin", "By Bin"], ["job", "By Job"]].map(([k, n]) => `<button type="button" class="k-chip${k === v ? " on" : ""}" data-tview="${k}" aria-pressed="${k === v}">${n}</button>`).join("")}</div>`;
  }
  function progressHtml(p) {
    if (!p.total) return "";
    const pc = Math.round((p.done / p.total) * 100);
    return `<div class="iso-tprog" role="status" aria-live="polite"><div class="iso-tprog-t"><b>${p.done.toLocaleString("en-US")} Of ${p.total.toLocaleString("en-US")} Done</b>${p.done === p.total ? `<span class="iso-tprog-ok">${kic("check", 18)}Round Done</span>` : ""}</div><div class="iso-tbar" aria-hidden="true"><i style="width:${pc}%"></i></div></div>`;
  }
  const lateTxt = (j) => (j.done ? "Done" : j.kept ? "Not Done" : j.late > 0 ? `Overdue ${j.late}d` : "Due Today");
  function binHtml(r, grouped) {
    const open = r.jobs.filter((j) => !j.done && !j.kept).length, allDone = r.jobs.length > 0 && !open;
    const chips = r.jobs.map((j) => `<button type="button" class="k-chip iso-tj${j.done ? " done" : ""}${!j.done && j.late > 0 ? " late" : ""}" data-tjob="${esc(j.k)}" data-bin="${esc(r.bin)}" aria-pressed="${j.done}" aria-label="${esc(`${j.label}: ${r.bin}, ${lateTxt(j)}`)}">${kic(j.ic, 18)}<span class="iso-tjl">${esc(j.label)}</span><small>${esc(lateTxt(j))}</small></button>`).join("");
    const fine = `<button type="button" class="k-chip iso-tj iso-tfine${r.fine ? " done" : ""}" data-tfine="${esc(r.bin)}" aria-pressed="${r.fine}" aria-label="${esc(`${FINE}: ${r.bin}`)}">${kic("eye", 18)}<span class="iso-tjl">${FINE}</span></button>`;
    const prob = r.problem ? `<button type="button" class="k-chip iso-tj late" data-qlog="Problem Cleared" data-bin="${esc(r.bin)}" aria-label="${esc(`Problem Cleared: ${r.bin}, ${r.problem}`)}">${kic("warn", 18)}<span class="iso-tjl">Problem Cleared</span><small>${esc((r.probSaid || String(r.problem).split(":").slice(-1)[0].trim()).slice(0, 40))}</small></button>` : "";
    return `<div class="k-group iso-tbin${allDone ? " done" : ""}" data-tbin="${esc(r.bin)}"><div class="iso-tbh"><button type="button" class="iso-tbn" data-open="${esc(r.bin)}">${esc(r.bin)}${allDone ? `<span class="iso-tbok">${kic("check", 16)}Done</span>` : ""}</button>${r.rack && !grouped ? `<span class="iso-track">${esc(r.rack)}</span>` : ""}${open >= 2 ? `<button type="button" class="k-btn sec iso-tbdone" data-tbindone="${esc(r.bin)}" aria-label="${esc(`Mark All Done: ${r.bin}, ${plural(open, "Job")}`)}">${kic("check", 18)}Mark All Done</button>` : ""}</div><div class="k-chips iso-tjs">${chips}${prob}${fine}</div></div>`;
  }
  // the round's sections: one per rack (in rack order) when colonies have racks, else one; bins with nothing due or done
  // wait in a closed "Nothing Due" box at the end (each still has Looks Fine)
  function roundHtml(card, c, mine) {
    const rows = round(card, c, mine), mode = sortMode();
    const order = sortBins(card, rows.map((r) => r.b), hasRacks(c.live) && mode === "name" ? "rack" : mode).map((b) => b.summary);
    rows.sort((a, b) => order.indexOf(a.bin) - order.indexOf(b.bin));
    const busy = rows.filter((r) => r.jobs.length || r.problem), idle = rows.filter((r) => !r.jobs.length && !r.problem);
    const groups = new Map(), racks = busy.some((r) => r.rack);
    busy.forEach((r) => { const g = racks ? r.rack || "No Rack Set" : "Your Bins"; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); });
    const sect = [...groups.entries()].map(([g, list], i) => {
      const left = list.reduce((n, r) => n + r.jobs.filter((j) => !j.done && !j.kept).length, 0);
      return `<div class="k-listhead iso-tsh"><h2 class="k-sect">${esc(g)}<small><span class="k-vh">, </span>${plural(list.length, "Bin")}</small></h2>${g === "No Rack Set" ? racksBtnHtml() : ""}${left ? `<button type="button" class="k-btn sec iso-talldone" data-talldone="${i}" aria-label="${esc(`Mark All Done: ${g}, ${plural(left, "Job")}`)}">${kic("check", 18)}Mark All Done</button>` : ""}</div>${list.map((r) => binHtml(r, racks)).join("")}`;
    }).join("");
    const idleHtml = idle.length ? `<details class="k-fsect iso-tidle"${st(card).isoTidle ? " open" : ""}><summary class="k-sect">Nothing Due<small><span class="k-vh">, </span>${plural(idle.length, "Bin")}</small></summary>${idle.map((r) => binHtml(r, false)).join("")}</details>` : "";
    card.__isoRound = { groups: [...groups.values()].map((list) => list.map((r) => r.bin)) };
    return { html: sect + idleHtml, p: progress(rows), any: busy.length > 0 };
  }

  // the one-time card: reminders are off and something is due (More › Daily Reminder is the other way in)
  function remindHtml(due) {
    const A = app(); if (!A || !A.remAsk || !due || !A.remAsk()) return "";
    return `<div class="iso-card iso-remask" role="note"><h2>${kic("bell", 20)} Get A Reminder On Days Something Is Due?</h2><p>The phone reminds you once, on days a colony needs misting, protein, calcium or a top-up. Change the time in More.</p><div class="iso-btns"><button type="button" class="k-btn pri iso-btn" data-remask="on">Turn On Reminders</button><button type="button" class="k-btn sec iso-btn" data-remask="no">Not Now</button></div></div>`;
  }

  // ---------- doing a job from the round ----------
  const binOf = (card, name) => card._model().bins.find((x) => x.summary === name && !x._d.archived) || null;
  // today's entry that did this job (the newest), for a second tap that takes it back
  function todayEntry(card, name, test) {
    const t = today(); let list = [];
    try { list = L().IsoLogic.ents(card._items(I_LOG), name).filter((x) => iso(x.d.date) === t && test(x.d)); } catch (e) { list = []; }
    return list.length ? list[list.length - 1].d.id : null;
  }
  async function doJob(card, name, k) {
    const b = binOf(card, name); if (!b) { card._toast("⚠️ That Colony Is Gone"); return false; }
    const r = round(card, { live: [b] })[0] || { jobs: [] }, j = r.jobs.find((x) => x.k === k);
    if (j && j.done) { // a second tap: undo today's entry
      const id = j.job ? todayEntry(card, name, (d) => d.event === "Note" && d.job === j.job) : todayEntry(card, name, (d) => d.event === J[k].ev);
      if (!id) { card._toast("⚠️ Couldn't Find Today's Entry: Delete It From The Colony's History"); return false; }
      const s = st(card), t = today(); if (!s.isoKeep || s.isoKeep.day !== t) s.isoKeep = { day: t, map: {} }; s.isoKeep.map[`${name}|${k}`] = true;
      const ok = await card._undo(I_LOG, id);
      // (the chip stays, unstruck; the toast says so and Undo puts the entry back, l-weekly25's stray tap)
      if (ok && card._toastAct) card._toastAct(`↩️ ${name}: ${j.label} Taken Back. The Chip Stays Here; Tap It Or Undo To Log It Again`, () => doJob(card, name, k));
      return ok;
    }
    if (String(k).startsWith("job:")) return card._jobDone ? card._jobDone(b, k.slice(4)) : false;
    return logJob(card, name, k);
  }
  async function doFine(card, name) {
    const id = todayEntry(card, name, (d) => d.event === "Note" && String(d.note || "").trim() === FINE);
    if (id) return card._undo(I_LOG, id);
    return card._logVia("isopod_log", { species: name, event: "Note", note: FINE }, name, I_LOG, "", `✅ ${name} ${FINE}`);
  }
  // several jobs as one save (All Done, Several Colonies): one toast and one Undo for all of them
  // (Looks Fine entries in the list, the mold / mite check, are said apart: "✅ Rack 2: 3 Jobs Done + Looks Fine")
  const isFine = (x) => !!(x && x.data && x.data.event === "Note" && x.data.note === FINE);
  const saidOf = (label, list, ok) => { const f = list.filter((x, i) => ok[i] && isFine(x)).length, j = ok.filter(Boolean).length - f; return `${label}: ${j || !f ? `${plural(j, "Job")} Done` : ""}${f ? `${j ? " + " : ""}Looks Fine` : ""}`; };
  async function doMany(card, list, label) {
    const s = st(card); if (s.isoMany) return false;
    if (!list.length) { card._toast("✅ Nothing Left To Do Here"); return false; }
    s.isoMany = true; card._render();
    const ids = []; let n = 0;
    try {
      // the app: every job in ONE save (isopod_batch, journalled: an app closed part-way keeps all of them or none)
      const call = (x) => { if (!x.job) return { service: "isopod_log", data: { species: x.bin, ...x.data } }; const b = binOf(card, x.bin); return b ? { service: "isopod_log", data: { species: x.bin, event: "Note", what: (card._jobsOf(b).find((j) => j.id === x.job) || {}).name || "Job", job: x.job } } : null; };
      if (list.length > 1 && card._hass && card._hass.local && card._hasScript && card._hasScript("isopod_batch") && list.every((x) => call(x))) {
        const held = card._holdPush; card._holdPush = true;
        let r; try { r = await card._script("isopod_batch", { calls: list.map(call) }); } finally { card._holdPush = held; }
        const res = r && Array.isArray(r.results) ? r.results : list.map(() => ({ ok: false, error: (r && r.error) || "unknown error" }));
        const bad = [];
        list.forEach((x, i) => { const y = res[i] || {}; if (y.ok) { n++; if (y.id) ids.push(y.id); } else bad.push(`${x.bin}${y.error ? ` (${y.error})` : ""}`); });
        const okd = list.map((x, i) => !!(res[i] || {}).ok);
        const m = bad.length ? `⚠️ ${saidOf(label, list, okd)} · Not Done: ${bad.join(", ")}` : `✅ ${saidOf(label, list, okd)}`;
        if (ids.length) card._toastUndo(m, I_LOG, ids); else card._toast(m);
        return !bad.length;
      }
      const okd = list.map(() => false);
      for (const [i, x] of list.entries()) {
        let res;
        if (x.job) { const b = binOf(card, x.bin); res = b ? await card._script("isopod_log", { species: x.bin, event: "Note", what: (card._jobsOf(b).find((j) => j.id === x.job) || {}).name || "Job", job: x.job }) : { ok: false, error: "Not Found" }; }
        else res = await card._script("isopod_log", { species: x.bin, ...x.data });
        if (!res.ok) { const m = `⚠️ Stopped At ${x.bin}: ${res.error || "unknown error"}${n ? ` (${plural(n, "Job")} Done Before It)` : ""}`; if (ids.length) card._toastUndo(m, I_LOG, ids); else card._toast(m); return false; }
        if (res.id) ids.push(res.id); n++; okd[i] = true;
      }
      const m = `✅ ${saidOf(label, list, okd)}`;
      if (ids.length) card._toastUndo(m, I_LOG, ids); else card._toast(m);
      return true;
    } finally { s.isoMany = false; card._render(); }
  }
  // (fine: each bin with something left to do also gets Looks Fine, the mold / mite check, unless it has a problem logged
  // or was already looked at today; Mark All Done and Log All Due both do it)
  function groupJobs(card, names, fine = false) {
    const out = [];
    for (const name of names) {
      const b = binOf(card, name); if (!b) continue;
      const r = round(card, { live: [b] })[0];
      const look = fine && !r.fine && !r.problem && r.jobs.some((j) => !j.done && !j.kept);
      for (const j of r.jobs) {
        if (j.done || j.kept) continue; // (a chip taken back today is only there to put back by hand)
        if (j.job) { out.push({ bin: name, job: j.job }); continue; }
        const food = (j.k === "protein" || j.k === "calcium") && card._lastFoods ? card._lastFoods(name, j.ev)[0] : "";
        out.push({ bin: name, data: { event: j.ev, ...(food ? { what: food } : {}) } });
      }
      if (look) out.push({ bin: name, data: { event: "Note", note: FINE } });
    }
    return out;
  }
  // who Today is for: while away, only the colonies left off the Pet Sitter Sheet (as isolayout.js today() reads it)
  function mineNow() {
    const R = app() && W.IsoRoom ? W.IsoRoom : null, away = R ? R.awayNow() : null, own = away && R.skipped ? R.skipped() : null;
    return (n) => !away || !!(own && own.has(n));
  }
  // Log All Due (Today's header, the Log sheet): every open job on the round, each such bin's Looks Fine with it, one save
  function dueList(card, c, mine = mineNow()) {
    const rows = round(card, c, mine), names = rows.filter((r) => r.jobs.some((j) => !j.done && !j.kept)).map((r) => r.bin);
    const n = rows.reduce((t, r) => t + r.jobs.filter((j) => !j.done && !j.kept).length, 0);
    return { names, n };
  }
  async function tendAll(card) {
    const s = st(card); if (s.tendingAll || s.isoMany) return false;
    const m = card._model(), c = { live: m.bins.filter((b) => !b._d.archived) }, { names, n } = dueList(card, c);
    if (!n) { card._toast("✅ Nothing Is Due Today"); return false; }
    s.tendingAll = true;
    try { return await doMany(card, groupJobs(card, names, true), `Tended ${plural(names.length, "Bin")}`); }
    finally { s.tendingAll = false; card._render(); }
  }

  // ---------- Sort Colonies and Racks And Shelves (sheets) ----------
  function sortSheetHtml(card, c) {
    const m = sortMode();
    return `<div class="overlay iso-sheet" id="tsortov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="tsortt"><div class="mhead"><div class="mtitle" id="tsortt" tabindex="-1" role="heading" aria-level="2">Sort Colonies</div><button class="x" id="tsortx" aria-label="Close">✕</button></div>
      <div class="k-group" role="radiogroup" aria-label="Sort Colonies">${SORTS.map(([k, n]) => `<button type="button" class="k-row iso-tsort" role="radio" data-tsort="${k}" aria-checked="${k === m}"><span class="k-row-main"><span class="k-row-t">${esc(n)}</span>${k === "rack" ? `<span class="k-row-sub">${hasRacks(c.live) ? "Racks in order, then names" : "Set each colony's rack below"}</span>` : k === "due" ? `<span class="k-row-sub">The most overdue colony first</span>` : ""}</span>${k === m ? `<span class="k-chev">${kic("check", 20)}</span>` : ""}</button>`).join("")}</div>
      <p class="muted small">The Colonies list and Today's Tending Round both follow it.</p>
      <button type="button" class="k-btn sec iso-btn wide" id="tracksopen">${kic("tag", 18)}Set Racks And Shelves</button></div></div>`;
  }
  function racksSheetHtml(card, c) {
    const list = sortBins(card, c.live, "rack"), keep = st(card).isoRackT || {};
    return `<div class="overlay iso-sheet" id="tracksov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="trackst"><div class="mhead"><div class="mtitle" id="trackst" tabindex="-1" role="heading" aria-level="2">Racks And Shelves</div><button class="x" id="tracksx" aria-label="Close">✕</button></div>
      <p class="muted small">Where each bin sits, so the Tending Round walks them in order. Leave blank for none.</p>
      <div class="iso-tracks">${list.map((b) => `<label class="iso-trackrow"><span>${esc(b.summary)}</span><input data-trackin="${esc(b.uid)}" maxlength="40" value="${esc(keep[b.uid] != null ? keep[b.uid] : rackOf(b))}" placeholder="Rack A, Shelf 2" aria-label="${esc(`Rack Or Shelf: ${b.summary}`)}"></label>`).join("")}</div>
      <div class="row2 k-sheet-foot"><button type="button" class="primary alt k-btn sec" id="trackscancel">Cancel</button><button type="button" class="primary k-btn pri" id="trackssave">Save</button></div></div></div>`;
  }
  async function racksSave(card) {
    const r = card.shadowRoot, s = st(card), ch = [];
    r.querySelectorAll("[data-trackin]").forEach((el) => {
      const it = card._items(I_BINS).find((x) => x.uid === el.dataset.trackin); if (!it) return;
      const v = String(el.value || "").trim().replace(/\s+/g, " ").slice(0, 40), d = parse(it.description);
      if (v !== String(d.rack || "").trim()) ch.push({ it, d, v });
    });
    if (!ch.length) { card._toast("No Changes"); s.isoRacks = false; s.isoRackT = null; card._render(); return true; }
    const before = [];
    try {
      for (const { it, d, v } of ch) {
        const next = { ...d, updated: Date.now() }; if (v) next.rack = v; else delete next.rack;
        await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: it.uid, description: JSON.stringify(card._stamp(I_BINS, next)) });
        before.push({ uid: it.uid, rack: d.rack });
      }
    } catch (e) { card._toast(`⚠️ Not All Saved: ${(e && e.message) || e}${before.length ? ` (${plural(before.length, "Bin")} Saved)` : ""}`); card._render(); return false; }
    s.isoRacks = false; s.isoRackT = null;
    if (sortMode() === "name") pref("sort", "rack"); // (racks set: the round and the list go by them)
    const undo = async () => {
      try { for (const x of before) { const it = card._items(I_BINS).find((y) => y.uid === x.uid); if (!it) continue; const d = { ...parse(it.description), updated: Date.now() }; if (x.rack) d.rack = x.rack; else delete d.rack; await card._hass.callService("todo", "update_item", { entity_id: I_BINS, item: it.uid, description: JSON.stringify(card._stamp(I_BINS, d)) }); } card._toast("↩️ Racks Put Back"); }
      catch (e) { card._toast(`⚠️ Couldn't Undo: ${(e && e.message) || e}`); }
      card._render();
    };
    if (card._toastAct) card._toastAct(`✅ Racks Saved: ${plural(ch.length, "Bin")}`, undo); else card._toast(`✅ Racks Saved: ${plural(ch.length, "Bin")}`);
    card._render(); return true;
  }

  // ---------- the Log sheet (Siphon's: a colony and what you did, 2 taps; Several Colonies) ----------
  // [key, label, icon, how: "now" (saved at once, Undo in the toast), "form" (the colony's History tab, that entry's form),
  // "buy" / "sale" (the card's own forms), "est" (Count Estimate)]
  const KINDS = [["mist", "Misted + Fed", "drop", "now"], ["mistonly", "Misted Only", "mist", "now"], ["fedonly", "Fed Only", "food", "now"], ["protein", PLAIN.protein, "food", "now"], ["calcium", PLAIN.calcium, "bone", "now"], ["topup", PLAIN.topup, "leaf", "now"], ["fine", FINE, "eye", "now"],
    ["count", "Count", "isopod", "form"], ["est", "Count Estimate", "calc", "est"], ["mancae", PLAIN.mancae, "egg", "now"], ["problem", "Mold / Mites", "warn", "form"], ["loss", "Loss", "refuse", "form"], ["split", "Split", "split", "form"], ["note", "Note", "note", "form"], ["buy", "Purchase", "receipt", "buy"], ["sale", "Sale", "cash", "sale"]];
  const KIND_EV = { mist: "Misted & Fed", mistonly: "Misted & Fed", fedonly: "Misted & Fed", protein: "Protein", calcium: "Calcium", topup: "Litter / Substrate Top-Up", mancae: "Mancae Spotted", count: "Count Update", problem: "Mold / Mites", loss: "Loss", split: "Split", note: "Note" };
  // what Several Colonies can log at once (a count, a split, a loss and money are one colony's)
  const MULTI = ["mist", "mistonly", "fedonly", "protein", "calcium", "topup", "fine", "mancae", "problem", "note"];
  const kindData = (k, card, name, v = {}) => {
    const food = (k === "protein" || k === "calcium") ? (v.food != null ? v.food : card._lastFoods ? card._lastFoods(name, KIND_EV[k])[0] || "" : "") : "";
    if (k === "mistonly") return { event: "Misted & Fed", note: "Misted Only" };
    if (k === "fedonly") return { event: "Misted & Fed", note: "Fed Only" };
    if (k === "fine") return { event: "Note", note: FINE };
    if (k === "note") return { event: "Note", note: String(v.note || "").trim() };
    if (k === "problem") return { event: "Mold / Mites", ...(String(v.note || "").trim() ? { note: String(v.note).trim() } : {}) };
    return { event: KIND_EV[k], ...(food ? { what: food } : {}) };
  };
  function sheetHtml(card, c) {
    const s = st(card), live = sortBins(card, c.live);
    if (!live.length) return "";
    const pick = live.some((b) => b.summary === s.ltPick) ? s.ltPick : s.open && live.some((b) => b.summary === s.open) ? s.open : live[0].summary;
    s.ltPick = pick;
    const head = `<div class="mhead"><div class="mtitle" id="isosheett" tabindex="-1" role="heading" aria-level="2">Log</div><button class="x" id="isosheetx" aria-label="Close">✕</button></div>`;
    const kindBtn = (k, n, ic, on = true) => `<button type="button" class="iso-ltk k-kind" data-ltkind="${k}" ${on ? "" : 'disabled aria-disabled="true"'}><span class="c">${kic(ic, 24)}</span>${esc(n)}</button>`;
    const spring = (name) => ((live.find((b) => b.summary === name) || {})._d || {}).kind === "springtail";
    let body;
    if (s.ltMulti) {
      if (!Array.isArray(s.ltSel)) s.ltSel = [pick];
      s.ltSel = s.ltSel.filter((n) => live.some((b) => b.summary === n));
      const n = s.ltSel.length, q = String(s.ltQ || "").trim().toLowerCase(), shown = q ? live.filter((b) => b.summary.toLowerCase().includes(q) || rackOf(b).toLowerCase().includes(q)) : live;
      const mk = MULTI.includes(s.ltKind) ? s.ltKind : null;
      if (mk) {
        const name = (KINDS.find((x) => x[0] === mk) || [])[1], v = s.ltV || {};
        const foods = (mk === "protein" || mk === "calcium") && card._lastFoods ? [...new Set([...card._lastFoods(s.ltSel[0] || pick, KIND_EV[mk]), ...((mk === "protein" ? ["Fish Flakes", "Shrimp Pellets", "Dried Mealworms"] : ["Cuttlebone", "Eggshell", "Limestone"]))])].slice(0, 4) : [];
        const form = mk === "note" || mk === "problem" ? `<label class="lmf">${mk === "note" ? "Note" : "What You Saw (Optional)"}<textarea id="lt_note" maxlength="300" rows="2">${esc(v.note || "")}</textarea></label>`
          : foods.length ? `<div class="k-chips" role="group" aria-label="What Was Fed">${foods.map((f) => `<button type="button" class="k-chip${(v.food != null ? v.food : foods[0]) === f ? " on" : ""}" data-ltfood="${esc(f)}" aria-pressed="${(v.food != null ? v.food : foods[0]) === f}">${esc(f)}</button>`).join("")}</div>` : "";
        body = `<div class="bsm bpick" aria-live="polite">${esc(name)} For <b>${plural(n, "Colony", "Colonies")}</b></div>${form ? `<div class="lmform">${form}</div>` : ""}<div class="row2 lmbtns"><button type="button" class="k-btn sec" id="ltback">${kic("back", 18)}Back</button><button type="button" class="k-btn pri" id="ltgo" ${n ? "" : "disabled"}>${kic("check", 18)}Log For ${plural(n, "Colony", "Colonies")}</button></div>`;
      } else {
        body = `<div class="bsm bpick" aria-live="polite">${n ? `Logging for <b>${plural(n, "Colony", "Colonies")}</b>` : "Pick the colonies, then what you did."}</div>
          <div class="k-chips lsrow"><button type="button" class="k-chip on" id="ltmulti" aria-pressed="true">${kic("check", 18)}Several Colonies</button><button type="button" class="k-chip" id="ltall">Select All</button><button type="button" class="k-chip" id="ltnone" ${n ? "" : "disabled"}>Clear</button></div>
          ${live.length > 8 ? `<label class="lmsearch"><span class="iso-vh">Find A Colony</span>${kic("search", 18)}<input id="ltq" type="search" maxlength="40" placeholder="Find A Colony Or Rack" value="${esc(s.ltQ || "")}"></label>` : ""}
          <div class="k-chips iso-ltcols multi" role="group" aria-label="Colonies">${shown.map((b) => { const on = s.ltSel.includes(b.summary); return `<button type="button" class="k-chip" role="checkbox" data-ltsel="${esc(b.summary)}" aria-checked="${on}">${on ? kic("check", 16) : ""}${esc(b.summary)}</button>`; }).join("")}${shown.length ? "" : `<span class="bsm">No colony matches.</span>`}</div>
          <div class="iso-ltgrid" role="group" aria-label="What You Did">${KINDS.map(([k, nm, ic]) => kindBtn(k, nm, ic, MULTI.includes(k) && n > 0)).join("")}</div>
          ${n ? `<div class="bsm">Counts, splits, losses and money are logged one colony at a time.</div>` : ""}`;
      }
    } else {
      const b = live.find((x) => x.summary === pick), cnt = L().binCount ? L().binCount(b._d || {}) : { n: null };
      body = `<div class="bsm bpick" aria-live="polite">Logging for <b>${esc(pick)}</b>${cnt.n != null ? ` · ~${cnt.n.toLocaleString("en-US")}` : ""}${rackOf(b) ? ` · ${esc(rackOf(b))}` : ""}</div>
        ${live.length > 1 ? `<div class="k-chips lsrow"><button type="button" class="k-chip" id="ltmulti" aria-pressed="false">${kic("grid", 18)}Several Colonies</button></div>` : ""}
        <div class="k-chips iso-ltcols" role="radiogroup" aria-label="Colony">${live.map((x) => `<button type="button" class="k-chip" role="radio" data-ltpick="${esc(x.summary)}" aria-checked="${x.summary === pick}" tabindex="${x.summary === pick ? 0 : -1}">${x.summary === pick ? kic("check", 16) : ""}${esc(x.summary)}</button>`).join("")}</div>
        <div class="iso-ltgrid" role="group" aria-label="What You Did">${KINDS.filter(([k]) => !(spring(pick) && ["protein", "calcium", "mancae"].includes(k))).map(([k, nm, ic]) => kindBtn(k, nm, ic)).join("")}</div>
        <div class="iso-btns iso-ltmore"><button type="button" class="k-btn sec iso-btn" id="isotend" ${s.tendingAll || !dueList(card, c).n ? "disabled" : ""}>${kic("check", 18)}Log All Due${dueList(card, c).n ? ` (${dueList(card, c).n})` : ""}</button><button type="button" class="k-btn sec iso-btn" id="isoadd">${kic("plus", 18)}Add Species</button><button type="button" class="k-btn sec iso-btn" data-isotool="split">${kic("split", 18)}Split Into New Bins</button><button type="button" class="k-btn sec iso-btn" data-isotool="cull">${kic("scissors", 18)}Cull Or Sell Out</button></div>`;
    }
    return `<div class="overlay iso-sheet iso-lt" id="isosheetov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="isosheett">${head}${body}</div></div>`;
  }
  function closeSheet(card, back) {
    const s = st(card); Object.assign(s, { isoSheet: false, ltMulti: false, ltKind: null, ltV: null, ltQ: "" });
    card._render();
    if (back) setTimeout(() => { const r = card.shadowRoot, f = r.getElementById("isodfab") || r.getElementById("isofab"); if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* gone */ } }, 30);
  }
  async function kindTap(card, k) {
    const s = st(card), name = s.ltPick, kind = KINDS.find((x) => x[0] === k); if (!kind || !name) return;
    if (s.ltMulti) { s.ltKind = k; s.ltV = {}; card._render(); setTimeout(() => card.shadowRoot.getElementById("ltgo")?.focus(), 30); return; }
    const how = kind[3], from = s.open;
    if (how === "now") {
      Object.assign(s, { isoSheet: false });
      if (J[k]) return logJob(card, name, k);
      if (k === "fine") return doFine(card, name);
      const data = kindData(k, card, name), said = k === "mistonly" ? `✅ ${name} Misted` : k === "fedonly" ? `✅ ${name} Fed` : "";
      return card._logVia("isopod_log", { species: name, ...data }, name, I_LOG, "", said);
    }
    // (‹ Back on this second step goes back to the Log sheet: stepBack)
    s.ltFrom = { bin: name, open: from || null, dtab: s.isoDtab || null, dtabFor: s.isoDtabFor || null, modal: how === "buy" || how === "sale" || how === "est" ? how : null, n: card._items(I_LOG).length };
    Object.assign(s, { isoSheet: false, ltMulti: false });
    if (how === "buy") { Object.assign(s, { open: null, editing: null, editLog: null, confirmDel: null, modal: "buy", bcat: "Isopods", bfor: name, bwhatSel: null, bsup: false, bsupName: "", bsupTouched: false }); card._render(); return; }
    if (how === "sale") { Object.assign(s, { open: null, editing: null, editLog: null, confirmDel: null, modal: "sale", saleType: "Sold", saleFor: name, saleCat: "Isopods", saleWhat: null }); card._render(); return; }
    if (how === "est") { estOpen(card, name); return; }
    // a form: the colony's History tab, that entry chosen, its first box ready
    Object.assign(s, { open: name, modal: null, editing: null, ev: KIND_EV[k], isoDtab: "log", isoDtabFor: name });
    if (from !== name) s.isoDtabFor = name;
    card._render();
    setTimeout(() => { const r = card.shadowRoot, f = r.querySelector("#ov #qty") || r.querySelector("#ov #fnote") || r.querySelector("#ov #ev"); if (f) { try { f.scrollIntoView({ block: "center" }); } catch (e) { /* jsdom */ } try { f.focus({ preventScroll: true }); } catch (e) { /* none */ } } }, 40);
  }
  // ‹ Back on a second step (Stephen, Dec 30 2026: Log, then a kind by mistake, had no way back to the Log choices): the
  // form a Log sheet's kind opened (the colony's History form, Purchase, Sale, Count Estimate) has a ‹ Back at its top left,
  // and Android Back does the same, back to the Log sheet for that colony (nothing saved; typing asks first)
  function onStep(card) {
    const s = st(card), f = s.ltFrom; if (!f || s.isoSheet) return false;
    if (card._items(I_LOG).length !== f.n) return false; // (something was logged since: the step is done)
    if (f.modal === "est") return !!(s.isoEst && s.isoEst.bin === f.bin);
    if (f.modal) return s.modal === f.modal && !s.open;
    return !s.modal && !s.isoEst && s.open === f.bin && s.isoDtab === "log" && !s.editing && !s.editLog;
  }
  function stepSig(card) {
    const r = card.shadowRoot, box = r && (r.getElementById("estt") ? r.getElementById("estov") || r : r.getElementById("ov")); if (!box) return "";
    return JSON.stringify([...box.querySelectorAll("input, textarea, select")].filter((el) => !["date", "time", "hidden", "file"].includes(el.type)).map((el) => (el.type === "checkbox" || el.type === "radio" ? el.checked : el.value)).concat([(s0 => s0 && s0.isoEst ? [s0.isoEst.n, (s0.isoEst.dots || []).length] : [])(st(card))]));
  }
  function stepBack(card) {
    const s = st(card); if (!onStep(card)) return false;
    const f = s.ltFrom, typed = f.sig != null && stepSig(card) !== f.sig;
    if (typed && !(card._ltBackAt && Date.now() - card._ltBackAt < 5000)) { card._ltBackAt = Date.now(); card._toast("⚠️ Not saved yet. Tap Back again to discard"); return true; }
    card._ltBackAt = 0; s.ltFrom = null;
    Object.assign(s, { modal: null, isoEst: null, editing: null, editLog: null, confirmDel: null, open: f.open, isoDtab: f.dtab, isoDtabFor: f.dtabFor, isoSheet: true, ltPick: f.bin, ltMulti: false, ltKind: null, ltV: null });
    card._skipIds = /^(qty|fnote)$/; card._edKey = null; // (the form under the sheet starts over)
    card._render(); setTimeout(() => card.shadowRoot.getElementById("isosheett")?.focus(), 30);
    card._toast(typed ? "Discarded Changes" : "Nothing Saved");
    return true;
  }
  function stepBind(card) {
    const r = card.shadowRoot, s = st(card);
    if (s.ltFrom && !s.isoSheet && !onStep(card)) s.ltFrom = null; // (left the form another way)
    if (!onStep(card) || r.getElementById("ltback")) return;
    const f = s.ltFrom, et = f.modal === "est" ? r.getElementById("estt") : null;
    const head = et ? et.parentNode : f.modal ? r.querySelector("#ov .mhead") : null, ev = !f.modal ? r.querySelector("#ov #ev") : null;
    if (!head && !ev) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "ltback"; b.className = "k-sback ltback"; b.textContent = "‹ Back"; b.setAttribute("aria-label", "Back To Log");
    if (head) head.insertBefore(b, head.firstChild); else ev.parentNode.insertBefore(b, ev);
    b.addEventListener("click", () => stepBack(card));
    if (f.sig == null || f.ev !== s.ev) { f.sig = stepSig(card); f.ev = s.ev; }
    r.querySelectorAll("#logbtn, #estsave, #bsave, #ssave").forEach((x) => x.addEventListener("click", () => { s.ltFrom = null; }, true)); // (saved: no ‹ Back)
  }
  async function multiGo(card) {
    const s = st(card), k = s.ltKind, names = [...(s.ltSel || [])], v = s.ltV || {};
    const r = card.shadowRoot, note = r.getElementById("lt_note"); if (note) v.note = note.value;
    if (k === "note" && !String(v.note || "").trim()) { card._toast("⚠️ Not Logged: Type The Note First"); return false; }
    if (!names.length) { card._toast("⚠️ Not Logged: Pick A Colony"); return false; }
    const list = names.map((n) => ({ bin: n, data: kindData(k, card, n, v) }));
    Object.assign(s, { isoSheet: false, ltMulti: false, ltKind: null, ltV: null, ltSel: null, ltQ: "" });
    return doMany(card, list, `${(KINDS.find((x) => x[0] === k) || [])[1]} For ${plural(names.length, "Colony", "Colonies")}`);
  }

  // ---------- the colony page's quick buttons: the kit's pop-up menus (Siphon's Water Change ▾) ----------
  // Misted + Fed ▾ (Both / Misted Only / Fed Only), Protein ▾ and Calcium ▾ (the last foods, then Other Food…), Top-Up,
  // Looks Fine and Sale, at most 6 (3 across)
  function quickMenus(card, m, b) {
    const Kt = K(); if (!Kt || !Kt.qmenu || !b || m.querySelector(".k-pills .k-qopen")) return;
    const q = m.querySelector(":scope > .k-pills"); if (!q) return;
    const name = b.summary, mist = q.querySelector('[data-q="Misted & Fed"]');
    // (the card's own buttons the menus stand for: kept, hidden, out of the row; the Misted + Fed tile still clicks its own)
    let lot = m.querySelector(":scope > .iso-qpark"); if (!lot) { lot = W.document.createElement("div"); lot.className = "iso-qpark"; lot.hidden = true; m.appendChild(lot); }
    const park = (el) => { el.hidden = true; lot.appendChild(el); };
    const add = [];
    if (mist) {
      const mm = Kt.qmenu({ key: `mf-${name}`, label: "Misted + Fed", ic: kic("drop", 20), text: "Misted + Fed", items: `<button type="button" data-qmf="both">${kic("drop", 20)}Misted + Fed</button><button type="button" data-qmf="mistonly">${kic("mist", 20)}Misted Only</button><button type="button" data-qmf="fedonly">${kic("food", 20)}Fed Only</button>`, attrs: 'data-qmenu="mist"' });
      mist.insertAdjacentHTML("beforebegin", mm.tile); park(mist); add.push(mm.menu);
    }
    for (const ev of ["Protein", "Calcium"]) {
      const bt = q.querySelector(`[data-q="${ev}"]`); if (!bt) continue;
      const foods = card._lastFoods ? card._lastFoods(name, ev).slice(0, 3) : [];
      const fm = Kt.qmenu({ key: `${ev}-${name}`, label: PLAIN[ev.toLowerCase()], ic: kic(ev === "Protein" ? "food" : "bone", 20), text: PLAIN[ev.toLowerCase()], items: `${foods.length ? foods.map((f) => `<button type="button" data-qfood="${esc(f)}" data-qev="${ev}">${kic(ev === "Protein" ? "food" : "bone", 20)}${esc(f)}</button>`).join("") : `<button type="button" data-qfood="" data-qev="${ev}">${kic(ev === "Protein" ? "food" : "bone", 20)}${PLAIN[ev.toLowerCase()]}</button>`}<button type="button" class="k-qother" data-qother="${ev}">Other Food…</button>`, attrs: `data-qmenu="${ev}"` });
      bt.insertAdjacentHTML("beforebegin", fm.tile); park(bt); add.push(fm.menu);
    }
    // Top-Up and Looks Fine beside them (before Sale): one tap each, saved at once with Undo
    const sale = q.querySelector("#binsold"), extra = `<button type="button" class="qb k-pill" data-qtop="1" aria-label="${esc(`${PLAIN.topup}: ${name}`)}"><span class="qi" aria-hidden="true">${kic("leaf", 20)}</span>${PLAIN.topup}</button><button type="button" class="qb k-pill" data-qfine="1" aria-label="${esc(`${FINE}: ${name}`)}"><span class="qi" aria-hidden="true">${kic("eye", 20)}</span>${FINE}</button>`;
    if (sale) sale.insertAdjacentHTML("beforebegin", extra); else q.insertAdjacentHTML("beforeend", extra);
    q.classList.add("k-q6");
    const box = W.document.createElement("div"); box.innerHTML = add.join(""); [...box.children].forEach((el) => m.appendChild(el));
    // (after a choice, focus goes back to the button that opened the menu, on the page as drawn again)
    const back2 = (sel, p) => Promise.resolve(p).then((v) => { const o = card.shadowRoot.querySelector(`#ov ${sel}`); if (o) try { o.focus({ preventScroll: true }); } catch (e) { /* gone */ } return v; });
    m.querySelectorAll("[data-qmf]").forEach((el) => el.addEventListener("click", once(card, `qmf:${name}:${el.dataset.qmf}`, () => back2('[data-qmenu="mist"]', el.dataset.qmf === "both" ? logJob(card, name, "mist") : card._logVia("isopod_log", { species: name, ...kindData(el.dataset.qmf, card, name) }, name, I_LOG, "", el.dataset.qmf === "mistonly" ? `✅ ${name} Misted` : `✅ ${name} Fed`)))));
    m.querySelectorAll("[data-qfood]").forEach((el) => el.addEventListener("click", once(card, `qfood:${name}:${el.dataset.qev}`, () => back2(`[data-qmenu="${el.dataset.qev}"]`, logJob(card, name, el.dataset.qev.toLowerCase(), el.dataset.qfood)))));
    q.querySelector("[data-qtop]")?.addEventListener("click", once(card, `qtop:${name}`, () => logJob(card, name, "topup")));
    q.querySelector("[data-qfine]")?.addEventListener("click", once(card, `qfine:${name}`, () => doFine(card, name)));
    m.querySelectorAll("[data-qother]").forEach((el) => el.addEventListener("click", () => { const s = st(card); s.ev = el.dataset.qother; s.isoDtab = "log"; card._render(); setTimeout(() => card.shadowRoot.querySelector("#ov #ffood")?.focus(), 40); }));
    if (Kt.qmenuBind) Kt.qmenuBind(card.shadowRoot);
  }
  const cq = (v) => String(v).replace(/["\\]/g, "\\$&"); // (a value inside a quoted attribute selector)
  const once = (card, key, fn) => (card._once ? card._once(key, fn) : fn);

  // ---------- Count Estimate (a photo or a tally of a sample area, times how many such areas the bin has) ----------
  const PARTS = [2, 4, 6, 8, 10, 12, 16, 20];
  function estOpen(card, name) {
    const s = st(card);
    Object.assign(s, { isoEst: { bin: name, mode: "tally", n: 0, parts: 8, dots: [], img: "", back: s.open || null }, open: null, modal: null, isoSheet: false });
    card._render(); setTimeout(() => card.shadowRoot.getElementById("estt")?.focus(), 30);
  }
  const estimate = (e) => Math.round((e.mode === "photo" ? e.dots.length : e.n) * (+e.parts || 1));
  function estHtml(card) {
    const e = st(card).isoEst; if (!e) return "";
    const counted = e.mode === "photo" ? e.dots.length : e.n, est = estimate(e);
    const tabs = `<div class="k-chips" role="group" aria-label="Count By">${[["tally", "Quick Tally"], ["photo", "From A Photo"]].map(([k, n]) => `<button type="button" class="k-chip${e.mode === k ? " on" : ""}" data-estmode="${k}" aria-pressed="${e.mode === k}">${n}</button>`).join("")}</div>`;
    const count = e.mode === "tally"
      ? `<p class="muted small">Pick one patch of the bin (lift one leaf or one piece of bark) and tap + for each isopod you see there.</p><div class="iso-tally"><button type="button" class="k-btn sec iso-tminus" id="estminus" aria-label="One Less" ${e.n ? "" : "disabled"}>−</button><output class="iso-tn" id="estn" aria-live="polite">${counted}</output><button type="button" class="k-btn pri iso-tplus" id="estplus" aria-label="One More">+</button></div>`
      : `<p class="muted small">Take a photo of one patch of the bin, then tap each isopod in it. Tap a dot again to take it off.</p>${e.img ? `<div class="iso-estph" id="estph" role="img" aria-label="${esc(`Photo, ${counted} Counted`)}"><img src="${esc(e.img)}" alt="">${e.dots.map(([x, y], i) => `<button type="button" class="iso-dot k-mark" data-estdot="${i}" style="left:${x}%;top:${y}%" aria-label="${esc(`Counted ${i + 1}: Take Off`)}">${i + 1}</button>`).join("")}</div><div class="bsm">${plural(counted, "Isopod")} Counted</div>` : ""}<label class="k-btn sec iso-btn wide iso-estpick">${kic("camera", 18)}${e.img ? "Another Photo" : "Take Or Pick A Photo"}<input type="file" id="estfile" accept="image/*" capture="environment" hidden></label>`;
    return `<div class="overlay iso-sheet" id="estov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="estt"><div class="mhead"><div class="mtitle" id="estt" tabindex="-1" role="heading" aria-level="2">Count Estimate: ${esc(e.bin)}</div><button class="x" id="estx" aria-label="Close">✕</button></div>
      ${tabs}${count}
      <h2 class="k-sect">The Bin Is About This Many Patches Like It</h2>
      <div class="k-chips" role="radiogroup" aria-label="Patches In The Bin">${PARTS.map((p) => `<button type="button" class="k-chip${+e.parts === p ? " on" : ""}" role="radio" data-estparts="${p}" aria-checked="${+e.parts === p}">${p}</button>`).join("")}</div>
      <div class="iso-estout" aria-live="polite">${counted ? `<b>About ${est.toLocaleString("en-US")}</b><span class="muted small">${counted} Counted × ${e.parts} Patches</span>` : `<span class="muted small">Count one patch to see the estimate.</span>`}</div>
      <div class="row2 k-sheet-foot"><button type="button" class="primary alt k-btn sec" id="estcancel">Cancel</button><button type="button" class="primary k-btn pri" id="estsave" ${counted ? "" : "disabled"}>Save As Count</button></div></div></div>`;
  }
  function estClose(card) { const s = st(card), back = s.isoEst && s.isoEst.back; s.isoEst = null; if (back && card._model().bins.some((b) => b.summary === back)) s.open = back; card._render(); }
  async function estSave(card) {
    const s = st(card), e = s.isoEst; if (!e) return false;
    const n = estimate(e), counted = e.mode === "photo" ? e.dots.length : e.n;
    if (!(n > 0)) { card._toast("⚠️ Not Saved: Count One Patch First"); return false; }
    if (n > 100000) { card._toast("⚠️ Not Saved: Count Must Be 0 To 100,000"); return false; }
    const note = `Estimate: ${counted} counted × ${e.parts} patches${e.mode === "photo" ? " (from a photo)" : ""}`;
    const name = e.bin; s.isoEst = null; if (e.back) s.open = e.back;
    return card._logVia("isopod_log", { species: name, event: "Count Update", quantity: n, note }, name, I_LOG, "", `✅ ${name}: About ${n.toLocaleString("en-US")} (${counted} × ${e.parts})`);
  }
  // a photo, scaled down (the dots are what's kept; the photo stays on the phone only while the sheet is open)
  function estPhoto(card, file) {
    if (!file) return;
    const fr = new W.FileReader();
    fr.onload = () => {
      const img = new W.Image();
      img.onload = () => { try { const sc = Math.min(1, 1200 / Math.max(img.width, img.height)), cv = W.document.createElement("canvas"); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); const e = st(card).isoEst; if (e) { e.img = cv.toDataURL("image/jpeg", 0.8); e.dots = []; } } catch (err) { const e = st(card).isoEst; if (e) { e.img = String(fr.result); e.dots = []; } } card._render(); };
      img.onerror = () => card._toast("⚠️ Couldn't Open That Photo");
      img.src = String(fr.result);
    };
    fr.onerror = () => card._toast("⚠️ Couldn't Open That Photo");
    fr.readAsDataURL(file);
  }

  // ---------- Breeding Pace (the colony's own log against the guide's breeding speed) ----------
  function pace(card, b) {
    const d = b._d || {}, t = today();
    let ents = []; try { ents = L().IsoLogic.ents(card._items(I_LOG), b.summary).map((x) => x.d); } catch (e) { ents = []; }
    const added = iso(d.added) || (ents[0] && ents[0].date) || "";
    const man = ents.filter((e) => e.event === "Mancae Spotted" && e.date).map((e) => e.date).sort();
    const firstMan = man[0] || iso(d.mancae) || "";
    const recentMan = man.filter((x) => days(x, t) <= 90).length;
    const splits = ents.filter((e) => e.event === "Split" && e.date).map((e) => e.date).sort();
    let c = null; const pts = [];
    for (const x of ents) { if (c == null && x.event !== "Count Update") continue; c = L().IsoLogic.step(c || { n: null, text: "" }, x); if (c.n != null && x.date) pts.push([x.date, c.n]); }
    const first = pts[0], last = pts[pts.length - 1];
    let growth = null;
    if (first && last && last[0] !== first[0] && first[1] > 0) { const mo = days(first[0], last[0]) / 30.4; if (mo >= 0.5) growth = { from: first[1], to: last[1], mo, pct: Math.round((Math.pow(last[1] / first[1], 1 / mo) - 1) * 100) }; }
    const firstDays = added && firstMan ? days(added, firstMan) : null;
    let G = null; try { const g = ARC.ISOGUIDE; G = g && d.guide && g.byId ? g.byId(d.guide) : null; } catch (e) { G = null; }
    const guide = G && (G.breed || (G.of && ARC.ISOGUIDE.byId(G.of) || {}).breed) || "";
    // the colony's own pace: first mancae within 60 days of arriving, or growing 25% a month, is fast
    const own = firstDays != null ? (firstDays <= 60 ? "Fast" : firstDays <= 120 ? "Moderate" : "Slow") : growth ? (growth.pct >= 25 ? "Fast" : growth.pct >= 8 ? "Moderate" : "Slow") : "";
    return { added, firstMan, firstDays, recentMan, splits, growth, own, guide, since: added ? days(added, t) : null };
  }
  function paceHtml(card, b) {
    if (!b || (b._d || {}).kind === "springtail") return "";
    const p = pace(card, b), rows = [];
    if (p.firstMan) rows.push(["First Mancae", `${pretty(p.firstMan)}${p.firstDays != null && p.firstDays >= 0 ? ` · ${plural(p.firstDays, "Day")} After It Arrived` : ""}`]);
    rows.push(["Mancae In 90 Days", p.recentMan ? `Seen ${plural(p.recentMan, "Time")}` : "None Seen"]);
    if (p.growth) rows.push(["Growth", `${p.growth.from.toLocaleString("en-US")} → ${p.growth.to.toLocaleString("en-US")} In ${p.growth.mo < 1.5 ? "About A Month" : `${Math.round(p.growth.mo)} Months`}${p.growth.pct ? ` · About ${p.growth.pct > 0 ? "+" : ""}${p.growth.pct}% A Month` : ""}`]);
    if (p.splits.length) rows.push(["First Split", `${pretty(p.splits[0])}${p.added ? ` · ${plural(Math.max(0, days(p.added, p.splits[0])), "Day")} After It Arrived` : ""}`]);
    const said = p.own ? `${p.own}${p.guide ? ` · The Guide Says ${p.guide}` : ""}` : p.since != null && p.since < 45 ? "Too Early To Tell" : "Log Mancae And Counts To See It";
    rows.unshift(["Breeding Pace", said]);
    return `<div class="sect" role="heading" aria-level="4">Breeding Pace</div><div class="iso-pace">${rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("")}</div>
      <button type="button" class="k-btn sec iso-btn wide" data-estopen="${esc(b.summary)}">${kic("calc", 18)}Count Estimate</button>`;
  }

  // ---------- the colony page: History, one Log control, Breeding Pace in Growth ----------
  // (the page's "Log" tab is History: its form and recent entries; + Log opens the Log sheet for this colony and is not drawn
  // on History, whose own form and Edit / Delete buttons it would cover)
  function detail(card, m, b) {
    if (!m || !b) return;
    const t = m.querySelector(':scope > .k-tabs [data-kdtab="log"]'); if (t && t.textContent !== "History") t.textContent = "History";
    const g = m.querySelector('[data-kdp="growth"]');
    if (g && !g.querySelector(".iso-pace")) { const box = W.document.createElement("div"); box.innerHTML = paceHtml(card, b); [...box.children].forEach((el) => g.appendChild(el)); }
    else if (!g && !m.querySelector(".iso-pace")) { const ov = m.querySelector('[data-kdp="overview"]'); if (ov) { const box = W.document.createElement("div"); box.innerHTML = paceHtml(card, b); [...box.children].forEach((el) => ov.appendChild(el)); } }
    // (Breeding Pace's heading at the level the page's other sections were given)
    const ps = m.querySelector(".iso-pace"), hd = ps && ps.previousElementSibling, lv = [...m.querySelectorAll('.sect[role="heading"]')].find((x) => x !== hd);
    if (hd && lv && lv.getAttribute("aria-level")) hd.setAttribute("aria-level", lv.getAttribute("aria-level"));
    // the Count Update form: Count Estimate beside its box
    const qty = m.querySelector("#qty"), ev = m.querySelector("#ev");
    if (ev) [...ev.options].forEach((o) => { const t = OPT[o.value]; if (t && o.textContent !== t) o.textContent = t; });
    if (qty && ev && ev.value === "Count Update" && !m.querySelector("#estform")) (qty.closest("label") || qty).insertAdjacentHTML("afterend", `<button type="button" class="k-btn text iso-estlink" id="estform" data-estopen="${esc(b.summary)}">${kic("calc", 18)}Count Estimate</button>`);
    quickMenus(card, m, b);
    dfabShow(card);
  }
  function dfabShow(card) {
    const r = card.shadowRoot, f = r.getElementById("isodfab"); if (!f) return;
    const on = st(card).isoDtab !== "log"; f.hidden = !on;
  }

  // ---------- binding (after every draw; isolayout.js bind calls it) ----------
  function bind(card) {
    const r = card.shadowRoot, s = st(card);
    stepBind(card);
    // Today
    r.querySelectorAll("[data-tview]").forEach((el) => el.addEventListener("click", () => { pref("todayView", el.dataset.tview); card._render(); r.querySelector(`[data-tview="${el.dataset.tview}"]`)?.focus(); }));
    const tap = (fn) => (e) => { const now = Date.now(); if (now - (card._isoTjAt || 0) < guardMs()) return; card._isoTjAt = now; return fn(e); };
    r.querySelectorAll("[data-tjob]").forEach((el) => el.addEventListener("click", tap(() => doJob(card, el.dataset.bin, el.dataset.tjob).then(() => r.querySelector(`[data-tjob="${cq(el.dataset.tjob)}"][data-bin="${cq(el.dataset.bin)}"]`)?.focus()))));
    r.querySelectorAll("[data-tfine]").forEach((el) => el.addEventListener("click", tap(() => doFine(card, el.dataset.tfine).then(() => r.querySelector(`[data-tfine="${cq(el.dataset.tfine)}"]`)?.focus()))));
    r.querySelectorAll("[data-talldone]").forEach((el) => el.addEventListener("click", tap(() => { const g = ((card.__isoRound || {}).groups || [])[+el.dataset.talldone] || [], head = el.closest(".iso-tsh"), name = head ? (head.querySelector("h2").firstChild || {}).textContent || "Section" : "Section"; return doMany(card, groupJobs(card, g, true), name.trim()); })));
    r.querySelectorAll("[data-tbindone]").forEach((el) => el.addEventListener("click", tap(() => doMany(card, groupJobs(card, [el.dataset.tbindone], true), el.dataset.tbindone))));
    const idle = r.querySelector(".iso-tidle"); if (idle) idle.addEventListener("toggle", () => { s.isoTidle = idle.open; });
    r.querySelectorAll("[data-remask]").forEach((el) => el.addEventListener("click", async () => { const A = app(); if (!A) return; if (el.dataset.remask === "on") await A.remTurnOn(); else A.remDismiss(); card._render(); }));
    // Sort Colonies, Racks And Shelves
    r.querySelectorAll("[data-tsortopen]").forEach((el) => el.addEventListener("click", () => { s.isoSort = true; card._render(); setTimeout(() => r.getElementById("tsortt")?.focus(), 30); }));
    r.querySelectorAll("[data-tsort]").forEach((el) => el.addEventListener("click", () => { pref("sort", el.dataset.tsort); card._toast(`✅ Colonies Sorted By ${(SORTS.find(([k]) => k === el.dataset.tsort) || [])[1]}`); card._render(); r.querySelector(`[data-tsort="${el.dataset.tsort}"]`)?.focus(); }));
    r.getElementById("tsortx")?.addEventListener("click", () => { s.isoSort = false; card._render(); });
    r.getElementById("tsortov")?.addEventListener("click", (e) => { if (e.target.id === "tsortov") { s.isoSort = false; card._render(); } });
    r.querySelectorAll("[data-tracksopen]").forEach((el) => el.addEventListener("click", () => { Object.assign(s, { isoSort: false, isoRacks: true }); card._render(); setTimeout(() => r.querySelector("[data-trackin]")?.focus(), 30); }));
    r.getElementById("tracksopen")?.addEventListener("click", () => { s.isoSort = false; s.isoRacks = true; if (card._lastTap && card._lastTap.k === "racks") card._lastTap = null; card._render(); setTimeout(() => r.querySelector("[data-trackin]")?.focus(), 30); });
    r.querySelectorAll("[data-trackin]").forEach((el) => el.addEventListener("input", () => { s.isoRackT = { ...(s.isoRackT || {}), [el.dataset.trackin]: el.value }; }));
    const racksClose = () => { const typed = s.isoRackT && Object.keys(s.isoRackT).length; s.isoRacks = false; s.isoRackT = null; card._render(); if (typed) card._toast("Discarded Changes"); };
    r.getElementById("tracksx")?.addEventListener("click", racksClose);
    r.getElementById("trackscancel")?.addEventListener("click", racksClose);
    // (once: a double tap on Save lands once; opening the sheet again starts a new save, so its Save isn't taken for one)
    r.getElementById("trackssave")?.addEventListener("click", once(card, "racks", () => racksSave(card)));
    // the Log sheet
    const ov = r.getElementById("isosheetov");
    if (ov) {
      if (ov.parentNode && ov !== ov.parentNode.lastElementChild) ov.parentNode.appendChild(ov); // (over a colony's page: last, so it's the open dialog)
      r.getElementById("isosheetx")?.addEventListener("click", () => closeSheet(card, true));
      ov.addEventListener("click", (e) => { if (e.target === ov) closeSheet(card, true); });
      r.querySelectorAll("[data-ltpick]").forEach((el) => el.addEventListener("click", () => { s.ltPick = el.dataset.ltpick; card._render(); r.querySelector(`[data-ltpick="${cq(el.dataset.ltpick)}"]`)?.focus(); }));
      r.getElementById("ltmulti")?.addEventListener("click", () => { s.ltMulti = !s.ltMulti; s.ltSel = s.ltMulti ? [s.ltPick].filter(Boolean) : null; s.ltKind = null; card._render(); r.getElementById("ltmulti")?.focus(); });
      r.getElementById("ltall")?.addEventListener("click", () => { const shown = [...r.querySelectorAll("[data-ltsel]")].map((x) => x.dataset.ltsel); s.ltSel = [...new Set([...(s.ltSel || []), ...shown])]; card._render(); });
      r.getElementById("ltnone")?.addEventListener("click", () => { s.ltSel = []; card._render(); });
      r.querySelectorAll("[data-ltsel]").forEach((el) => el.addEventListener("click", () => { const n = el.dataset.ltsel, l = s.ltSel || []; s.ltSel = l.includes(n) ? l.filter((x) => x !== n) : [...l, n]; card._render(); r.querySelector(`[data-ltsel="${cq(n)}"]`)?.focus(); }));
      const q = r.getElementById("ltq"); if (q) q.addEventListener("input", () => { s.ltQ = q.value; const at = q.selectionStart; card._render(); const q2 = r.getElementById("ltq"); if (q2) { q2.focus(); try { q2.setSelectionRange(at, at); } catch (e) { /* type=search */ } } });
      r.querySelectorAll("[data-ltkind]").forEach((el) => el.addEventListener("click", once(card, `lt:${el.dataset.ltkind}:${s.ltPick}`, () => kindTap(card, el.dataset.ltkind))));
      r.querySelectorAll("[data-ltfood]").forEach((el) => el.addEventListener("click", () => { s.ltV = { ...(s.ltV || {}), food: el.dataset.ltfood }; card._render(); }));
      r.getElementById("lt_note")?.addEventListener("input", (e) => { s.ltV = { ...(s.ltV || {}), note: e.target.value }; });
      r.getElementById("ltback")?.addEventListener("click", () => { s.ltKind = null; card._render(); });
      r.getElementById("ltgo")?.addEventListener("click", once(card, "ltgo", () => multiGo(card)));
    }
    // Count Estimate
    r.querySelectorAll("[data-estopen]").forEach((el) => el.addEventListener("click", () => estOpen(card, el.dataset.estopen)));
    const e = s.isoEst;
    if (e && r.getElementById("estov")) {
      const eov = r.getElementById("estov"); if (eov !== eov.parentNode.lastElementChild) eov.parentNode.appendChild(eov);
      const close = () => { const typed = (e.mode === "photo" ? e.dots.length : e.n) > 0; estClose(card); if (typed) card._toast("Discarded Changes"); };
      r.getElementById("estx")?.addEventListener("click", close);
      r.getElementById("estcancel")?.addEventListener("click", close);
      r.querySelectorAll("[data-estmode]").forEach((el) => el.addEventListener("click", () => { e.mode = el.dataset.estmode; card._render(); }));
      r.querySelectorAll("[data-estparts]").forEach((el) => el.addEventListener("click", () => { e.parts = +el.dataset.estparts; card._render(); r.querySelector(`[data-estparts="${e.parts}"]`)?.focus(); }));
      r.getElementById("estplus")?.addEventListener("click", () => { e.n++; card._render(); r.getElementById("estplus")?.focus(); });
      r.getElementById("estminus")?.addEventListener("click", () => { e.n = Math.max(0, e.n - 1); card._render(); (r.getElementById("estminus") && !r.getElementById("estminus").disabled ? r.getElementById("estminus") : r.getElementById("estplus"))?.focus(); });
      r.getElementById("estfile")?.addEventListener("change", (ev) => estPhoto(card, ev.target.files && ev.target.files[0]));
      const ph = r.getElementById("estph");
      if (ph) ph.addEventListener("click", (ev) => {
        const dot = ev.target.closest && ev.target.closest("[data-estdot]");
        if (dot) { e.dots.splice(+dot.dataset.estdot, 1); card._render(); return; }
        const rc = ph.getBoundingClientRect(); if (!rc.width || !rc.height) return;
        e.dots.push([Math.round(((ev.clientX - rc.left) / rc.width) * 1000) / 10, Math.round(((ev.clientY - rc.top) / rc.height) * 1000) / 10]); card._render();
      });
      r.getElementById("estsave")?.addEventListener("click", once(card, "estsave", () => estSave(card)));
    }
  }
  // Android Back: the sheets this file draws, top first. true when one closed.
  function back(card) {
    const s = st(card);
    if (stepBack(card)) return true; // (a form the Log sheet opened: back to the Log sheet)
    if (s.isoEst) { estClose(card); return true; }
    if (s.isoSheet) { if (s.ltMulti && s.ltKind) { s.ltKind = null; card._render(); return true; } closeSheet(card, true); return true; }
    if (s.isoRacks) { s.isoRacks = false; s.isoRackT = null; card._render(); return true; }
    if (s.isoSort) { s.isoSort = false; card._render(); return true; }
    return false;
  }
  // the sheets this file draws, for isolayout.js page() (after the card's popup, so they sit over a colony's page)
  function overlays(card, c) {
    const s = st(card);
    if (s.isoEst) return estHtml(card);
    if (s.isoRacks && !s.open && !s.modal) return racksSheetHtml(card, c);
    if (s.isoSort && !s.open && !s.modal) return sortSheetHtml(card, c);
    return "";
  }
  // Set Racks And Shelves from the Colonies list and Today's No Rack Set (it was only under Sort › Rack Or Shelf: a keeper
  // with 25 bins set them one Edit Bin at a time, about 125 taps)
  const racksBtnHtml = (cls = "") => `<button type="button" class="k-btn text iso-tracksb${cls ? ` ${cls}` : ""}" data-tracksopen="1">${kic("tag", 18)}Set Racks And Shelves</button>`;
  const sortBtnHtml = () => `<button type="button" class="k-btn text iso-tsortb" data-tsortopen="1" aria-label="${esc(`Sort Colonies: ${(SORTS.find(([k]) => k === sortMode()) || [])[1]}`)}">${kic("list", 18)}${esc((SORTS.find(([k]) => k === sortMode()) || [])[1])}</button>`;

  const css = `
.k-fab[hidden], #isodfab[hidden] { display: none !important; }
.iso-tview { margin: 4px 0 10px; }
.iso-tprog { margin: 0 0 12px; }
.iso-tprog-t { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 16px; }
.iso-tprog-ok { display: inline-flex; align-items: center; gap: 4px; color: var(--k-accent); font-weight: 600; }
.iso-tbar { height: 8px; border-radius: 4px; background: var(--k-surface-2); margin-top: 6px; overflow: hidden; }
.iso-tbar > i { display: block; height: 100%; border-radius: 4px; background: var(--k-accent); transition: width .2s; }
.iso-tsh { margin-top: 10px; }
.iso-tsh .k-sect small, .iso-tidle > summary small { margin-left: 8px; font-weight: 400; color: var(--k-muted); font-size: 13px; font-family: inherit; }
.k-group.iso-tbin { padding: 10px 12px 12px; }
.iso-tbin.done .iso-tbn { color: var(--k-muted); } /* (no dimming: done stays 4.5:1; the ✓ and the strike-through say done, Duet E8 #6) */
.iso-tbh { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.iso-tbn { all: unset; cursor: pointer; font-weight: 700; font-size: 17px; color: var(--k-ink); min-height: 40px; display: inline-flex; align-items: center; gap: 8px; overflow-wrap: anywhere; }
.iso-tbn:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; border-radius: 6px; }
.iso-tbok { white-space: nowrap; display: inline-flex; align-items: center; gap: 2px; font-size: 13px; font-weight: 600; color: var(--k-accent); }
.k-btn.iso-tbdone { flex: none; min-height: 40px; padding: 0 14px; font-size: 15px; margin-left: auto; }
.iso-tbh .iso-track + .iso-tbdone { margin-left: 0; }
.iso-track { flex: none; font-size: 13px; color: var(--k-muted); border: 1px solid var(--k-line); border-radius: 12px; padding: 2px 10px; }
.k-chip.iso-tj { min-height: 48px; padding: 0 12px; font-size: 15px; display: inline-flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 0 5px; text-align: left; white-space: normal; max-width: 100%; min-width: 0; }
.iso-tj .iso-tjl { overflow-wrap: anywhere; min-width: 0; }
/* (Today's bar: with big text, Log All Due (N) goes under the title rather than squeeze it) */
.iso-app[data-page=today] .iso-bar.k-bar { flex-wrap: wrap; row-gap: 6px; } .iso-app[data-page=today] .iso-bar #tendall { white-space: normal; max-width: 100%; }
.iso-tjs.k-chips { gap: 8px; flex-wrap: wrap; }
.iso-tj small { font-size: 12px; color: var(--k-warn); }
.iso-tj.late small { color: var(--k-late); }
.iso-tj.done .iso-tjl { text-decoration: line-through; }
.iso-tj.done small { color: var(--k-muted); }
.iso-tfine small { display: none; }
.iso-tidle { margin-top: 12px; }
.iso-remask h2 { display: flex; align-items: center; gap: 8px; }
.iso-lt .iso-ltcols { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.iso-lt .iso-ltcols.multi { flex-wrap: wrap; overflow: visible; max-height: 40vh; overflow-y: auto; }
.iso-lt .iso-ltcols > .k-chip { flex: none; min-height: 44px; display: inline-flex; align-items: center; gap: 4px; }
.iso-lt .lsrow { margin: 4px 0 10px; }
.iso-ltgrid { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
.iso-ltgrid > .iso-ltk { flex: 1 0 max(96px, 6.6em); min-width: min-content !important; }
.iso-ltk { hyphens: manual; word-break: normal; overflow-wrap: normal; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 88px; padding: 10px 6px; border-radius: 20px; border: 0; background: var(--k-surface-2); color: var(--k-ink); font: inherit; font-weight: 600; font-size: 14px; text-align: center; cursor: pointer; }
.iso-ltk .c { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 14px; background: var(--k-surface-3); color: var(--k-accent); }
.iso-ltk:disabled { opacity: .45; cursor: default; }
.iso-ltk:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.iso-lt .bsm { color: var(--k-muted); margin: 2px 0 8px; }
.iso-lt .lmsearch { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; }
.iso-lt .lmsearch input { flex: 1; }
.iso-lt .lmbtns { margin-top: 12px; }
.iso-ltmore { margin-top: 4px; }
.iso-tracks { display: grid; gap: 8px; margin: 8px 0 12px; }
.iso-trackrow { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 9em); align-items: center; gap: 10px; margin: 0; }
.iso-trackrow > span { overflow-wrap: anywhere; }
.iso-tsortb { margin-left: auto; }
.iso-tsh .iso-tracksb { margin-left: auto; } .iso-tsh .iso-tracksb + .iso-talldone { margin-left: 0; }
.iso-tracksb.wide { width: 100%; justify-content: center; margin: 8px 0 0; }
.iso-tally { display: flex; align-items: center; justify-content: center; gap: 20px; margin: 12px 0; }
.iso-tally .k-btn { min-width: 72px; min-height: 72px; font-size: 32px; border-radius: 36px; }
.iso-tn { min-width: 3ch; text-align: center; font-size: 40px; font-weight: 700; font-family: var(--k-display, inherit); }
.iso-estph { position: relative; margin: 8px 0; border-radius: 12px; overflow: hidden; touch-action: manipulation; cursor: crosshair; }
.iso-estph img { display: block; width: 100%; height: auto; user-select: none; pointer-events: none; }
.iso-dot { position: absolute; transform: translate(-50%, -50%); width: 30px; height: 30px; min-height: 0; padding: 0; border-radius: 50%; border: 2px solid #fff; background: var(--k-accent); color: var(--k-on-accent); font-size: 12px; font-weight: 700; line-height: 1; }
.iso-estpick { position: relative; }
.iso-estout { display: flex; flex-direction: column; align-items: center; gap: 2px; margin: 14px 0 6px; }
.iso-estout b { font-size: 24px; }
.iso-estlink { margin: 2px 0 8px; }
.iso-pace + .k-btn { margin-top: 8px; }
.iso-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;

  ARC.ISOTEND = { stepBack, onStep, css, JOBS, KINDS, MULTI, FINE, round, progress, todayView, viewSwitchHtml, progressHtml, roundHtml, remindHtml, sortMode, sortBins, rackOf, hasRacks, sortBtnHtml, racksBtnHtml, sheetHtml, overlays, bind, back, detail, dfabShow, estimate, pace, paceHtml, doJob, doFine, doMany, groupJobs, PLAIN, logJob, dueList, tendAll, mineNow };
})();
