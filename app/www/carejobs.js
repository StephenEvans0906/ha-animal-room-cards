// Add A Job (tests 4800-4809): the keeper's own jobs on a tank, an animal or a colony, beside the built-in ones (water
// change, feeding, misting...). One file for all three apps and the dashboard: Siphon loads it as app/www/carejobs.js,
// Corkbark's configure.js and Leaflitter's build.js copy it in, the dashboard bundle (build/build.js) and the apps' look
// on the dashboard (build/applook-*.json) take it as it is. window.CareJobs; nothing in it talks to Home Assistant.
//
// A job lives inside its item's own record, as `jobs` (so it syncs, backs up and restores with the tank / animal / colony):
//   {id: "j-…", name: "Replace UVB Bulb", every: 2, unit: "d" | "w" | "m", start: "YYYY-MM-DD", note?: "…", paused?: true}
//   {id, name, once: true, start: "YYYY-MM-DD", …}  (Just Once: due on its date, gone from the due lists once Done)
// Fields this file doesn't know are kept (sync contract). Done is an ordinary log entry naming the job (`what` = its
// name, `job` = its id: a Note in all three apps), so Undo / Delete of the entry puts the
// job back as it was. An entry without `job` (written by an older script) still counts when its What is the job's name.
(function () {
  "use strict";
  const W = typeof window !== "undefined" ? window : globalThis;
  if (W.CareJobs) return;
  const MAX = 20, NAME_MAX = 60, NOTE_MAX = 300;
  const UNITS = { d: ["Day", "Days", 3650], w: ["Week", "Weeks", 520], m: ["Month", "Months", 120] };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const txt = (x) => (x == null ? "" : String(x));
  const key = (x) => txt(x).trim().replace(/\s+/g, " ").toLowerCase();
  // ---------- dates (YYYY-MM-DD, as every app keeps them) ----------
  const real = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(txt(d)); if (!m) return false; const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return t.getUTCFullYear() === +m[1] && t.getUTCMonth() === +m[2] - 1 && t.getUTCDate() === +m[3]; };
  const dnum = (d) => { const [y, m, x] = txt(d).split("-").map(Number); return Date.UTC(y, m - 1, x); };
  const dstr = (n) => new Date(n).toISOString().slice(0, 10);
  const addDays = (d, n) => dstr(dnum(d) + n * 86400000);
  const between = (a, b) => Math.round((dnum(b) - dnum(a)) / 86400000);
  // a month on: the same day of the month, or its last day (Jan 31 + 1 month = Feb 28)
  const addMonths = (d, n) => { const [y, m, x] = txt(d).split("-").map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(x, last)); return dstr(t.getTime()); };
  const today0 = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
  const short = (d, today) => { if (!real(d)) return ""; const [y, m, x] = d.split("-").map(Number); return `${MON[m - 1]} ${x}${today && String(y) !== String(today).slice(0, 4) ? `, ${y}` : ""}`; };
  const ago = (d, today) => { const n = between(d, today); return n === 0 ? "Today" : n === 1 ? "Yesterday" : n > 1 ? `${n}d Ago` : short(d, today); };
  const title = (s) => txt(s).trim().replace(/\s+/g, " ").replace(/(^|[\s(/-])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());

  // ---------- the record ----------
  // the jobs a record holds, readable ones only (a broken row is left out, never shown half): each a copy, fields kept
  function clean(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter((j) => isObj(j) && txt(j.id).trim() && txt(j.name).trim() && !seen.has(txt(j.id)) && seen.add(txt(j.id))).map((j) => {
      const o = { ...j, id: txt(j.id), name: txt(j.name).trim().slice(0, NAME_MAX) };
      if (o.once === true || o.unit === "once") { o.once = true; delete o.every; delete o.unit; }
      else { o.once = false; const u = UNITS[o.unit] ? o.unit : "d", n = Math.round(+o.every); o.unit = u; o.every = n >= 1 && n <= UNITS[u][2] ? n : u === "d" ? 7 : 1; }
      if (!real(o.start)) delete o.start;
      if (o.note != null) o.note = txt(o.note).slice(0, NOTE_MAX);
      o.paused = o.paused === true;
      return o;
    });
  }
  const everyText = (j) => (j.once ? "Just Once" : j.every === 1 ? `Every ${UNITS[j.unit][0]}` : `Every ${j.every} ${UNITS[j.unit][1]}`);
  const stepDays = (j) => (j.once ? 0 : j.unit === "m" ? j.every * 30 : j.unit === "w" ? j.every * 7 : j.every);
  const nextAfter = (j, last) => (j.unit === "m" ? addMonths(last, j.every) : addDays(last, j.unit === "w" ? j.every * 7 : j.every));
  const newId = (taken = [], now = Date.now()) => { const b = `j-${Number(now).toString(36)}`; let id = b; for (let i = 2; taken.includes(id); i++) id = `${b}-${i}`; return id; };
  // the days a job was done, oldest first, from log entries {date, job, what}: its id, or (no id) its name as What
  // (by name only from the day the job was added: an older note that happens to have its name doesn't count)
  function doneDates(j, entries) {
    const k = key(j.name), since = real(j.added) ? j.added : "", out = [];
    for (const e of Array.isArray(entries) ? entries : []) {
      if (!e || !real(e.date)) continue;
      if (e.job != null && e.job !== "" ? txt(e.job) === j.id : key(e.what) === k && e.date >= since) out.push(e.date);
    }
    return out.sort();
  }
  // where a job stands on `today`: {job, id, name, next, left, late, isDue, soon, last, never, finished, paused, moved, everyText}
  // opts.from: where a job with no start counts from (the item's start); opts.snap(due, lastDone, everyDays): Maintenance Days
  function state(j, entries, today, opts = {}) {
    const T = real(today) ? today : today0(), dates = doneDates(j, entries), last = dates.length ? dates[dates.length - 1] : "";
    const start = j.start || (real(opts.from) ? opts.from : T);
    const st = { job: j, id: j.id, name: j.name, last, never: !last, paused: j.paused, finished: false, moved: false, every: everyText(j), next: "", left: null, late: 0, isDue: false, soon: false };
    if (j.once) {
      // (Just Once: done on or after the day it was set up counts; it is then finished)
      if (dates.length) { st.finished = true; return st; }
      st.next = start;
    } else {
      const raw = last ? nextAfter(j, last) : start;
      let due = raw;
      if (typeof opts.snap === "function") { try { const s = opts.snap(raw, last || "", stepDays(j)); if (real(s)) due = s; } catch (e) { due = raw; } }
      st.next = due; st.moved = due !== raw;
    }
    if (st.paused) return st;
    st.left = between(T, st.next); st.late = st.left < 0 ? -st.left : 0; st.isDue = st.left <= 0; st.soon = st.left > 0 && st.left <= 3;
    return st;
  }
  // every job of a record worked out (paused and finished ones too, for the item page)
  const list = (jobs, entries, today, opts) => clean(jobs).map((j) => state(j, entries, today, opts));
  // due by day d (today or later) if nothing is done before then: the due lists, reminders and the coming days
  const dueBy = (st, d) => !!st && !st.paused && !st.finished && !!st.next && st.next <= d;
  // (st.away: Corkbark's Away Dates rest it with the sitter, as its care)
  const dueText = (st) => (st.away && !st.paused && !st.finished ? "With The Sitter" : st.paused ? "Paused" : st.finished ? "Finished" : st.left < 0 ? `Overdue ${-st.left}d` : st.left === 0 ? "Due Today" : `Due In ${st.left}d`) + (st.moved && !st.paused && !st.finished && st.left >= 0 ? " (Maintenance Day)" : "");
  const lastText = (st, today) => (st.finished ? `Done ${short(st.last, today)} · Just Once` : `${st.last ? `Done ${ago(st.last, today)}` : "Never Logged"} · ${st.job.once ? `Just Once · ${short(st.next, today)}` : st.every}`);
  const dueCls = (st) => (st.paused || st.finished ? "" : st.left < 0 ? "late" : st.left <= 3 ? "warn" : "");

  // ---------- the page: the Jobs rows (the shared kit's rows; the same in all three apps) ----------
  // opts: {today, icon (html), attr: "data-…" prefix for the buttons, or attrs(kind "edit" | "done", state) → the button's
  // own attributes (Corkbark's data-act), busy, readOnly}
  function rowsHtml(states, opts = {}) {
    const T = opts.today || today0(), a = opts.attr || "data-job", ic = opts.icon || "", at = typeof opts.attrs === "function" ? opts.attrs : (k, st) => `${a}${k}="${esc(st.id)}"`;
    return `<div class="k-group cj-list">${states.map((st) => {
      const due = dueText(st), cls = dueCls(st), can = !opts.readOnly && !st.paused && !st.finished;
      const said = `${st.name}, ${due}${st.job.note ? `, ${st.job.note}` : ""}`;
      return `<div class="k-row cj-row${cls ? ` s-${cls}` : ""}"><button type="button" class="k-row-tap cj-open" ${at("edit", st)} aria-label="Edit Job: ${esc(said)}"${opts.readOnly ? " disabled" : ""}>${ic ? `<span class="k-row-av" aria-hidden="true">${ic}</span>` : ""}<span class="k-row-main"><span class="k-row-t">${esc(st.name)}</span><span class="k-row-sub cj-due${cls ? ` ${cls}` : ""}">${esc(due)}</span><span class="k-row-sub">${esc(lastText(st, T))}</span>${st.job.note ? `<span class="k-row-sub cj-note">${esc(st.job.note)}</span>` : ""}</span></button>${can ? `<button type="button" class="k-btn ${st.isDue ? "pri" : "sec"} cj-done" ${at("done", st)} aria-label="Done: ${esc(st.name)}" ${opts.busy ? "disabled" : ""}>Done</button>` : ""}</div>`;
    }).join("")}</div>`;
  }
  // the add button under the rows (or alone, when the item has none yet)
  const addHtml = (opts = {}) => `<button type="button" class="k-btn sec cj-add${opts.cls ? ` ${opts.cls}` : ""}" ${opts.attrs || `${opts.attr || "data-job"}add="1"`}${opts.disabled ? " disabled" : ""}>➕ Add A Job</button>`;

  // ---------- the form (Add A Job / Edit Job) ----------
  const REP = [["d", "Every N Days"], ["w", "Every N Weeks"], ["m", "Every N Months"], ["once", "Just Once"]];
  const repOf = (j) => (!j ? "d" : j.once ? "once" : j.unit);
  const nLabel = (r) => ({ d: "Every How Many Days", w: "Every How Many Weeks", m: "Every How Many Months" })[r] || "Every";
  // p: the id prefix of the boxes (one form at a time per screen)
  function formHtml(j, opts = {}) {
    const p = opts.p || "cj", T = opts.today || today0(), r = repOf(j);
    return `<div class="cj-form" data-cjform="${esc(p)}">
      <label class="cj-f">Name<input id="${p}_name" maxlength="${NAME_MAX}" autocomplete="off" placeholder="Like Clean Glass Or Replace UVB Bulb" value="${esc(j ? j.name : "")}"></label>
      <label class="cj-f">Repeat<select id="${p}_rep">${REP.map(([k, n]) => `<option value="${k}" ${k === r ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="cj-f cj-every"${r === "once" ? " hidden" : ""}><span class="cj-nl">${nLabel(r)}</span><input id="${p}_n" inputmode="numeric" maxlength="4" value="${esc(j && !j.once ? j.every : r === "d" ? 7 : 1)}"></label>
      <label class="cj-f"><span class="cj-sl">${r === "once" ? "Due On" : "First Due"}</span><input id="${p}_start" type="date" value="${esc((j && j.start) || T)}"></label>
      <label class="cj-f">Notes (Optional)<textarea id="${p}_note" rows="2" maxlength="${NOTE_MAX}" placeholder="Anything to remember, like the bulb's size">${esc(j && j.note ? j.note : "")}</textarea></label>
    </div>`;
  }
  // Repeat picks the Every box's words (and hides it for Just Once); root: the form's container (a shadow root works)
  function bindForm(root, p = "cj") {
    const g = (s) => (root && root.querySelector ? root.querySelector(`#${p}_${s}`) : null), rep = g("rep");
    if (!rep || rep.__cj) return; rep.__cj = true;
    rep.addEventListener("change", () => {
      const r = rep.value, ev = rep.closest(".cj-form").querySelector(".cj-every"), sl = rep.closest(".cj-form").querySelector(".cj-sl"), n = g("n");
      if (ev) { if (r === "once") ev.setAttribute("hidden", ""); else ev.removeAttribute("hidden"); const l = ev.querySelector(".cj-nl"); if (l) l.textContent = nLabel(r); }
      if (sl) sl.textContent = r === "once" ? "Due On" : "First Due";
      if (n && !n.value.trim()) n.value = r === "d" ? "7" : "1";
    });
  }
  // the boxes read into a job (old: the job being edited, kept whole where unchanged; others: the item's other jobs)
  // → {job} or {err, field}
  function readForm(root, opts = {}) {
    const p = opts.p || "cj", g = (s) => (root && root.querySelector ? root.querySelector(`#${p}_${s}`) : null), v = (s) => (g(s) ? String(g(s).value || "").trim() : "");
    const old = opts.old || null, others = (opts.others || []).filter((x) => !old || x.id !== old.id);
    const name = title(v("name").replace(/\s+/g, " "));
    if (!name) return { err: "Not Saved: Give The Job A Name", field: `${p}_name` };
    if (name.length > NAME_MAX) return { err: `Not Saved: A Job's Name Can Be At Most ${NAME_MAX} Characters`, field: `${p}_name` };
    if (others.some((x) => key(x.name) === key(name))) return { err: `Not Saved: ${name} Is Already A Job Here`, field: `${p}_name` };
    if (!old && others.length >= MAX) return { err: `Not Saved: ${MAX} Jobs Is The Most For One`, field: `${p}_name` };
    const r = REP.some(([k]) => k === v("rep")) ? v("rep") : "d", start = v("start");
    if (!real(start)) return { err: r === "once" ? "Not Saved: Pick The Day It's Due" : "Not Saved: Pick The Day It's First Due", field: `${p}_start` };
    const note = v("note");
    if (note.length > NOTE_MAX) return { err: `Not Saved: Notes Can Be At Most ${NOTE_MAX} Characters`, field: `${p}_note` };
    const job = { ...(old || {}), id: old ? old.id : newId((opts.taken || others.map((x) => x.id)), opts.now), name, start };
    if (r === "once") { job.once = true; delete job.every; delete job.unit; }
    else {
      const raw = v("n"), n = /^\d+$/.test(raw) ? +raw : NaN, lim = UNITS[r][2];
      if (!(n >= 1 && n <= lim)) return { err: `Not Saved: Every Must Be A Whole Number From 1 To ${lim.toLocaleString("en-US")} ${UNITS[r][1]}`, field: `${p}_n` };
      delete job.once; job.every = n; job.unit = r;
    }
    if (note) job.note = note; else delete job.note;
    if (job.paused !== true) delete job.paused;
    if (!old) job.added = opts.today || today0();
    return { job };
  }
  // a job as stored (no worked-out fields; once false is left out)
  const store = (j) => { const o = { ...j }; if (o.once !== true) delete o.once; if (o.paused !== true) delete o.paused; return o; };
  // the record's jobs with one added, changed (same id) or removed (job null)
  function put(jobs, id, job) {
    const raw = Array.isArray(jobs) ? jobs.filter((x) => isObj(x)) : [];
    if (!job) return raw.filter((x) => txt(x.id) !== id);
    const at = raw.findIndex((x) => txt(x.id) === id);
    return at < 0 ? raw.concat([store(job)]) : raw.map((x, i) => (i === at ? store({ ...x, ...job }) : x));
  }

  // structural looks, against the shared kit's colors (with plain fallbacks where the kit isn't loaded: the dashboard)
  const CSS = `
:where(.cj-list) { display: block; margin: 0 0 8px; padding: 0; border: 1px solid var(--k-line, rgba(127,127,127,.35)); border-radius: var(--k-r2, 16px); overflow: hidden; background: var(--k-surface, transparent); }
:where(.cj-row) { display: flex; align-items: center; gap: 8px; min-height: 64px; padding: 0 8px 0 12px; box-sizing: border-box; }
:where(.cj-row + .cj-row) { border-top: 1px solid var(--k-line, rgba(127,127,127,.35)); }
:where(.cj-row) > :where(.cj-open) { flex: 1 1 auto; min-width: 0; min-height: 48px; display: flex; align-items: center; gap: 12px; margin: 0; padding: 6px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
:where(.cj-row) :where(.k-row-main) { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
:where(.cj-row) :where(.k-row-t) { font-weight: 600; overflow-wrap: anywhere; }
:where(.cj-row) :where(.k-row-sub) { opacity: .85; font-size: .92em; overflow-wrap: anywhere; }
.cj-row .cj-due { font-weight: 700; font-size: 1.02em; opacity: 1; color: var(--k-ink, inherit); }
.cj-row .cj-due.late { color: var(--k-late, #e5484d); } .cj-row .cj-due.warn { color: var(--k-warn, #c98a00); }
.cj-row .cj-note { font-style: italic; }
.cj-row .cj-done { flex: none; min-height: 44px; min-width: 64px; }
:where(.cj-add) { display: block; width: 100%; min-height: 48px; margin: 4px 0 8px; }
.cj-form .cj-f { display: block; margin: 0 0 12px; }
.cj-form .cj-f[hidden] { display: none; }
.cj-form input, .cj-form select, .cj-form textarea { display: block; width: 100%; max-width: 100%; box-sizing: border-box; min-height: 48px; margin-top: 4px; font-size: 16px; }
.cj-form textarea { min-height: 72px; resize: vertical; }
.cj-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.cj-acts > button { flex: 1 1 8rem; min-height: 48px; }
.cj-more { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--k-line, rgba(127,127,127,.35)); }
.cj-more > button { flex: 1 1 8rem; min-height: 48px; }
`;
  // the edit form's Pause / Resume and Delete (Delete asks once more: "Tap Again To Delete")
  const moreHtml = (j, opts = {}) => { if (!j) return ""; const at = typeof opts.attrs === "function" ? opts.attrs : (k) => `${opts.attr || "data-job"}${k}="${esc(j.id)}"`; return `<div class="cj-more"><button type="button" class="k-btn sec" ${at("pause")}>${j.paused ? "▶️ Resume Job" : "⏸️ Pause Job"}</button><button type="button" class="k-btn sec danger cj-del${opts.armed ? " arm" : ""}" ${at("del")}>${opts.armed ? "Tap Again To Delete" : "🗑️ Delete Job"}</button></div>`; };

  W.CareJobs = { version: 1, MAX, clean, state, list, dueBy, dueText, lastText, dueCls, everyText, stepDays, doneDates, newId, rowsHtml, addHtml, formHtml, bindForm, readForm, moreHtml, put, store, CSS, real, addDays, addMonths, between, short, ago, key };
})();
