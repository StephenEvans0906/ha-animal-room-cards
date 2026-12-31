// Add A Job (test4800): the shared rules in app/www/carejobs.js (window.CareJobs), the same for Siphon, Corkbark and
// Leaflitter. A job: {id, name, every + unit "d" | "w" | "m"} or {id, name, once: true}, with start, note, paused; Done is a
// log entry naming the job (`job` id, or, from Home Assistant's scripts that keep no id, its name as What).
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const src = fs.readFileSync(path.join(__dirname, "../app/www/carejobs.js"), "utf8");
const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only" });
dom.window.eval(src);
const C = dom.window.CareJobs, D = dom.window.document;
// (values from the page's own realm: compared as JSON)
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
assert.ok(C && C.version === 1, "window.CareJobs loads");
const T = "2026-12-29";

// clean(): readable jobs only, unknown fields kept, broken numbers mended, no duplicate ids
{
  const out = C.clean([{ id: "a", name: " Clean Glass ", every: 2, unit: "w", start: "2026-12-01", extra: { x: 1 } }, { id: "a", name: "Dup" }, { name: "No Id" }, { id: "b", name: "" }, null, "x", { id: "c", name: "Odd", every: "abc", unit: "y", start: "Dec 1" }, { id: "d", name: "Once", unit: "once", every: 3, start: "2027-01-02" }]);
  eq(out.map((j) => j.id), ["a", "c", "d"]);
  assert.strictEqual(out[0].name, "Clean Glass"); eq(out[0].extra, { x: 1 });
  assert.strictEqual(out[1].unit, "d"); assert.strictEqual(out[1].every, 7); assert.strictEqual(out[1].start, undefined);
  assert.strictEqual(out[2].once, true); assert.strictEqual(out[2].every, undefined);
  eq(C.clean("nope"), []); eq(C.clean(undefined), []);
}
// everyText
eq([{ every: 1, unit: "d" }, { every: 3, unit: "d" }, { every: 1, unit: "w" }, { every: 2, unit: "w" }, { every: 1, unit: "m" }, { every: 6, unit: "m" }, { once: true }].map((j) => C.everyText(j)), ["Every Day", "Every 3 Days", "Every Week", "Every 2 Weeks", "Every Month", "Every 6 Months", "Just Once"]);

// state(): never done → due on its start; done → from the last time; months by the calendar (Jan 31 + 1 → Feb 28)
const [rep] = C.clean([{ id: "j1", name: "Clean Glass", every: 2, unit: "w", start: "2026-12-20", added: "2026-12-20" }]);
{
  let st = C.state(rep, [], T);
  assert.strictEqual(st.next, "2026-12-20"); assert.strictEqual(st.late, 9); assert.ok(st.isDue); assert.strictEqual(C.dueText(st), "Overdue 9d");
  assert.strictEqual(C.lastText(st, T), "Never Logged · Every 2 Weeks");
  st = C.state(rep, [{ date: "2026-12-27", job: "j1" }], T);
  assert.strictEqual(st.next, "2027-01-10"); assert.strictEqual(C.dueText(st), "Due In 12d"); assert.ok(!st.isDue);
  assert.strictEqual(C.lastText(st, T), "Done 2d Ago · Every 2 Weeks");
  // another job's entry doesn't count; a Home Assistant entry with no id counts by its name (case and spaces ignored)
  assert.strictEqual(C.state(rep, [{ date: "2026-12-27", job: "other", what: "Clean Glass" }], T).last, "");
  assert.strictEqual(C.state(rep, [{ date: "2026-12-28", what: "  clean   glass " }], T).last, "2026-12-28");
  // (by name only from the day it was added: an older note with the same words isn't a Done)
  assert.strictEqual(C.state(rep, [{ date: "2026-12-01", what: "Clean Glass" }], T).last, "");
  // today
  st = C.state(rep, [{ date: "2026-12-15", job: "j1" }], T);
  assert.strictEqual(st.next, "2026-12-29"); assert.strictEqual(C.dueText(st), "Due Today"); assert.ok(st.isDue);
  assert.strictEqual(C.dueCls(st), "warn"); assert.strictEqual(C.dueCls(C.state(rep, [], T)), "late");
  const [m] = C.clean([{ id: "m", name: "Bulb", every: 1, unit: "m", start: "2026-01-31" }]);
  assert.strictEqual(C.state(m, [{ date: "2027-01-31", job: "m" }], T).next, "2027-02-28");
  assert.strictEqual(C.addMonths("2026-12-15", 6), "2027-06-15");
}
// Just Once: due on its day; finished (out of the due lists) once Done
{
  const [o] = C.clean([{ id: "o", name: "Replace Air Stone", once: true, start: "2027-01-03" }]);
  let st = C.state(o, [], T);
  assert.strictEqual(C.dueText(st), "Due In 5d"); assert.ok(C.dueBy(st, "2027-01-03")); assert.ok(!C.dueBy(st, "2027-01-02"));
  assert.strictEqual(C.lastText(st, T), "Never Logged · Just Once · Jan 3, 2027");
  st = C.state(o, [{ date: "2026-12-29", job: "o" }], T);
  assert.ok(st.finished && !st.isDue && !C.dueBy(st, "2027-12-31")); assert.strictEqual(C.dueText(st), "Finished");
  assert.strictEqual(C.lastText(st, T), "Done Dec 29 · Just Once");
}
// paused: never due
{
  const [p] = C.clean([{ id: "p", name: "Clean Glass", every: 1, unit: "d", start: "2026-01-01", paused: true }]);
  const st = C.state(p, [], T);
  assert.ok(st.paused && !st.isDue && !C.dueBy(st, "2030-01-01")); assert.strictEqual(C.dueText(st), "Paused");
}
// Maintenance Days: snap moves a repeating job (and says so); a snap that throws or returns no date is ignored
{
  const st = C.state(rep, [{ date: "2026-12-27", job: "j1" }], T, { snap: () => "2027-01-11" });
  assert.strictEqual(st.next, "2027-01-11"); assert.ok(st.moved); assert.strictEqual(C.dueText(st), "Due In 13d (Maintenance Day)");
  assert.strictEqual(C.state(rep, [], T, { snap: () => { throw new Error("x"); } }).next, "2026-12-20");
  assert.strictEqual(C.state(rep, [], T, { snap: () => "nope" }).next, "2026-12-20");
  // with the sitter (Corkbark's Away Dates)
  assert.strictEqual(C.dueText({ ...C.state(rep, [], T), away: true }), "With The Sitter");
}
// put(): add, change (fields kept), remove; store() drops worked-out flags
{
  const raw = [{ id: "a", name: "A", every: 1, unit: "d", start: T, mine: 1 }, "junk"];
  const add = C.put(raw, "b", { id: "b", name: "B", once: true, start: T, paused: false });
  eq(add.map((j) => j.id), ["a", "b"]); assert.strictEqual("paused" in add[1], false);
  const ch = C.put(add, "a", { id: "a", name: "A2", every: 2, unit: "w", once: false, paused: true });
  assert.strictEqual(ch[0].mine, 1); assert.strictEqual(ch[0].name, "A2"); assert.strictEqual(ch[0].paused, true); assert.strictEqual("once" in ch[0], false);
  eq(C.put(ch, "a", null).map((j) => j.id), ["b"]);
  assert.ok(C.newId(["j-1"], 1) === "j-1-2" && /^j-/.test(C.newId()));
}
// the form: Add A Job reads Name (Title Case), Repeat, Every, First Due / Due On, Notes; refusals name the box
{
  const host = D.createElement("div"); D.body.appendChild(host);
  const put = (j, vals) => { host.innerHTML = C.formHtml(j, { p: "t", today: T }); C.bindForm(host, "t"); for (const [k, v] of Object.entries(vals || {})) { const e = host.querySelector(`#t_${k}`); e.value = v; if (k === "rep") e.dispatchEvent(new dom.window.Event("change")); } };
  put(null, {});
  assert.ok(host.querySelector("#t_name") && host.querySelector("#t_rep") && host.querySelector("#t_n") && host.querySelector("#t_start") && host.querySelector("#t_note"), "every box is there");
  eq([...host.querySelectorAll("#t_rep option")].map((o) => o.textContent), ["Every N Days", "Every N Weeks", "Every N Months", "On These Days", "Just Once"]); // (On These Days: 1.0.4, test5953)
  assert.strictEqual(host.querySelector("#t_start").value, T, "First Due starts on today");
  let r = C.readForm(host, { p: "t", others: [], today: T });
  assert.strictEqual(r.err, "Not Saved: Give The Job A Name"); assert.strictEqual(r.field, "t_name");
  put(null, { name: "clean the glass", rep: "w", n: "2", note: "Front first" });
  assert.strictEqual(host.querySelector(".cj-nl").textContent, "Every How Many Weeks");
  r = C.readForm(host, { p: "t", others: [], today: T, now: 5 });
  eq(r.job, { id: "j-5", name: "Clean The Glass", start: T, every: 2, unit: "w", note: "Front first", added: T });
  put(null, { name: "Clean The Glass" });
  assert.strictEqual(C.readForm(host, { p: "t", others: [{ id: "x", name: "clean the  glass" }], today: T }).err, "Not Saved: Clean The Glass Is Already A Job Here");
  put(null, { name: "X", n: "0" }); assert.match(C.readForm(host, { p: "t", others: [], today: T }).err, /Every Must Be A Whole Number From 1 To 3,650 Days/);
  put(null, { name: "X", n: "2.5" }); assert.strictEqual(C.readForm(host, { p: "t", others: [], today: T }).field, "t_n");
  put(null, { name: "X", start: "" }); assert.strictEqual(C.readForm(host, { p: "t", others: [], today: T }).err, "Not Saved: Pick The Day It's First Due");
  put(null, { name: "X" }); assert.match(C.readForm(host, { p: "t", others: Array.from({ length: 20 }, (_, i) => ({ id: "i" + i, name: "N" + i })), today: T }).err, /20 Jobs Is The Most/);
  // Just Once: the Every box hides, the date says Due On
  put(null, { name: "Replace Air Stone", rep: "once", start: "2027-01-03" });
  assert.ok(host.querySelector(".cj-every").hasAttribute("hidden")); assert.strictEqual(host.querySelector(".cj-sl").textContent, "Due On");
  r = C.readForm(host, { p: "t", others: [], today: T });
  assert.strictEqual(r.job.once, true); assert.strictEqual(r.job.every, undefined); assert.strictEqual(r.job.start, "2027-01-03");
  // editing keeps the id and fields the form doesn't show, and drops the note when cleared
  const old = { id: "j9", name: "Clean Glass", every: 1, unit: "w", start: "2026-12-01", note: "x", mine: true, added: "2026-12-01" };
  put(C.clean([old])[0], { note: "" });
  assert.strictEqual(host.querySelector("#t_n").value, "1"); assert.strictEqual(host.querySelector("#t_rep").value, "w");
  r = C.readForm(host, { p: "t", old: C.clean([old])[0], others: C.clean([old]), today: T });
  assert.strictEqual(r.job.id, "j9"); assert.strictEqual(r.job.mine, true); assert.strictEqual("note" in r.job, false); assert.strictEqual(r.job.added, "2026-12-01");
}
// the rows: the shared kit's rows (name, the due line first, last done · how often, the note), Done, tap to edit; text escaped
{
  const [j] = C.clean([{ id: "q\"", name: "<b>Glass</b>", every: 1, unit: "w", start: "2026-12-20", note: "a & b" }]);
  const h = C.rowsHtml([C.state(j, [], T)], { today: T });
  assert.ok(/class="k-group cj-list"/.test(h) && /k-row cj-row s-late/.test(h) && /k-row-t">&lt;b&gt;Glass&lt;\/b&gt;</.test(h));
  assert.ok(/data-jobdone="q&quot;"/.test(h) && /data-jobedit="q&quot;"/.test(h) && /a &amp; b/.test(h) && /Overdue 9d/.test(h));
  assert.ok(/class="k-btn pri cj-done"/.test(h), "a due job's Done is the primary button");
  const custom = C.rowsHtml([C.state(j, [], T)], { today: T, attrs: (k, st) => `data-act="job${k}" data-job="x"` });
  assert.ok(/data-act="jobdone" data-job="x"/.test(custom) && /data-act="jobedit"/.test(custom));
  const ro = C.rowsHtml([C.state(j, [], T)], { today: T, readOnly: true });
  assert.ok(!/cj-done/.test(ro), "read only: no Done");
  assert.ok(/➕ Add A Job/.test(C.addHtml()) && /data-act="jobadd"/.test(C.addHtml({ attrs: 'data-act="jobadd"' })));
  assert.ok(/⏸️ Pause Job/.test(C.moreHtml(j)) && /▶️ Resume Job/.test(C.moreHtml({ ...j, paused: true })) && /Tap Again To Delete/.test(C.moreHtml(j, { armed: true })));
  assert.strictEqual(C.moreHtml(null), "");
  // 44 px targets (48 in the CSS) and boxes that fit a narrow phone
  assert.ok(/\.cj-row \.cj-done \{[^}]*min-height: 44px/.test(C.CSS) && /cj-add\) \{[^}]*min-height: 48px/.test(C.CSS) && /\.cj-form input[^}]*max-width: 100%/.test(C.CSS));
}
// words: Title Case labels, never "tick", never "owner"
assert.ok(!/\btick/i.test(src) && !/owner/i.test(src), "no tick / owner wording");
console.log("test4800: all passed");
