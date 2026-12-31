// On These Days (test5953; 1.0.4, Stephen: "on these days" vs just every N days). A Regular Dose (Siphon) or a job (Add A
// Job, all three apps: app/www/carejobs.js) can repeat on any mix of the 7 days of the week, Sun to Sat, beside Every N
// Days. Due / overdue: the first picked day after the last time done; once that has come, Overdue counts from the latest
// picked day missed. Stored as `weekdays` [0-6] with `every` kept about as often, so older builds and Home Assistant read
// it as every N days; a record with no weekdays is every N days, as before. Today, the widget rows (the phone reminders,
// later days with their own Overdue), the tank page line ("Dosed 6d Ago · Every Mon, Wed, Fri"), Edit Tank and Edit Job.
const assert = require("assert");
const { JSDOM } = require("jsdom");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  // ---- the rules (CareJobs.onDays): Sun Dec 20 2026; Mon/Wed/Fri ----
  global.window = globalThis; delete globalThis.CareJobs; require("../app/www/carejobs.js"); const C = globalThis.CareJobs;
  const MWF = [1, 3, 5];
  assert.strictEqual(C.onDays(MWF, "2026-12-14", "", "2026-12-20"), "2026-12-18", "Mon done, Wed and Fri missed: overdue from Fri");
  assert.strictEqual(C.onDays(MWF, "2026-12-18", "", "2026-12-20"), "2026-12-21", "Fri done: due Mon");
  assert.strictEqual(C.onDays(MWF, "2026-12-15", "", "2026-12-16"), "2026-12-16", "done on a Tuesday: due Wed (today)");
  assert.strictEqual(C.onDays(MWF, "", "2026-12-17", "2026-12-17"), "2026-12-18", "never done: the first picked day from its start");
  assert.strictEqual(C.onDays([0, 1, 2, 3, 4, 5, 6], "2026-12-19", "", "2026-12-20"), "2026-12-20", "every day");
  assert.strictEqual(C.onDays([6], "2026-12-05", "", "2026-12-20"), "2026-12-19", "Saturdays: two missed, overdue from the latest");
  assert.strictEqual(C.daysText([5, 1, 3, 3]), "Every Mon, Wed, Fri"); assert.strictEqual(C.daysText([0, 1, 2, 3, 4, 5, 6]), "Every Day"); assert.strictEqual(C.daysText([0, 6]), "Every Sun, Sat");
  // a job: cleaned, Overdue from the latest missed day, Maintenance Days don't move it, older records stay every N days
  const [wj, oj] = C.clean([{ id: "j1", name: "Feed Shrimp", weekdays: ["Mon", 3, 5, 9, 3], every: 2, unit: "d" }, { id: "j2", name: "Glass", every: 7, unit: "d", start: "2026-12-01" }]);
  assert.strictEqual(J(wj.weekdays), J(MWF)); assert.ok(!("weekdays" in oj), "no weekdays: every N days");
  const st = C.state(wj, [{ date: "2026-12-14", job: "j1" }], "2026-12-20", { snap: () => "2026-12-26" });
  assert.ok(st.next === "2026-12-18" && st.late === 2 && !st.moved, J(st));
  assert.strictEqual(C.dueText(st), "Overdue 2d"); assert.strictEqual(C.lastText(st, "2026-12-20"), "Done 6d Ago · Every Mon, Wed, Fri");
  assert.strictEqual(C.dueOn(st, "2026-12-23"), "2026-12-23"); assert.strictEqual(C.dueOn(st, "2026-12-24"), "2026-12-23");
  assert.strictEqual(C.state(oj, [], "2026-12-20").next, "2026-12-01", "every N days as before");
  // the form: Repeat → On These Days shows the seven boxes (Sun to Sat, any of them), at least one, saved with every
  {
    const d = new JSDOM(`<div id="f">${C.formHtml(null, { p: "jb", today: "2026-12-20" })}</div>`).window.document, f = d.getElementById("f");
    const rep = d.getElementById("jb_rep");
    assert.ok([...rep.options].some((o) => o.value === "wd" && o.textContent === "On These Days"), "the Repeat choice");
    assert.ok(f.querySelector(".cj-days").hasAttribute("hidden"), "the days hidden for Every N Days");
    C.bindForm(f, "jb"); rep.value = "wd"; rep.dispatchEvent(new d.defaultView.Event("change"));
    assert.ok(!f.querySelector(".cj-days").hasAttribute("hidden") && f.querySelector(".cj-every").hasAttribute("hidden"), "On These Days: the days, no Every box");
    assert.strictEqual(f.querySelectorAll(".cj-days input[type=checkbox]").length, 7, "all seven days");
    d.getElementById("jb_name").value = "feed shrimp";
    assert.strictEqual(C.readForm(f, { p: "jb", today: "2026-12-20" }).err, "Not Saved: Pick At Least One Day");
    for (const i of [0, 2, 6]) d.getElementById(`jb_wd${i}`).checked = true;
    const got = C.readForm(f, { p: "jb", today: "2026-12-20" });
    assert.ok(got.job && J(got.job.weekdays) === J([0, 2, 6]) && got.job.unit === "d" && got.job.every === 2, J(got));
    // editing it back to Every N Days drops the days
    const d2 = new JSDOM(`<div id="f">${C.formHtml(got.job, { p: "jb" })}</div>`).window.document;
    assert.ok(d2.getElementById("jb_rep").value === "wd" && d2.getElementById("jb_wd6").checked && !d2.getElementById("jb_wd1").checked, "the saved days are ticked");
    d2.getElementById("jb_rep").value = "d"; d2.getElementById("jb_n").value = "5";
    const back = C.readForm(d2.getElementById("f"), { p: "jb", old: got.job });
    assert.ok(back.job && !("weekdays" in back.job) && back.job.every === 5, J(back));
  }
  delete global.window;

  // ---- Siphon: a Regular Dose On These Days (the app, the dashboard's card code) ----
  const tank = { id: "reef", name: "Reef", group: "Fish", started: "2026-12-01", wcDays: 0, livestock: [],
    doses: [{ what: "Easy Green", amount: 2, unit: "mL", every: 2, weekdays: [1, 3, 5] }, { what: "Iron", amount: 1, unit: "mL", every: 7 }], v: 1, updated: 1 };
  const log = [{ id: "d1", tankId: "reef", type: "dose", what: "Easy Green", date: "2026-12-14", sortKey: 1, v: 1, updated: 1 }];
  const items = (list) => JSON.stringify(list.map((d) => ({ uid: `u-${d.id}`, summary: d.name || d.what || d.type, status: "needs_action", description: JSON.stringify(d) })));
  const h = await boot({ files: { "fishroom/tanks.json": items([tank]), "fishroom/log.json": items(log) } });
  await h.tick(300);
  const c = h.card(), mt = () => c._model().tanks.find((t) => t.id === "reef");
  let t = mt();
  const eg = t.doseAll.find((x) => x.what === "Easy Green"), fe = t.doseAll.find((x) => x.what === "Iron");
  assert.ok(eg && eg.next === "2026-12-18" && eg.left === -2 && eg.late && eg.wdTxt === "Every Mon, Wed, Fri", J(eg));
  assert.ok(fe && fe.next === "2026-12-08" && !fe.wdTxt, `no weekdays: every 7 days as before: ${J(fe)}`);
  assert.ok(t.doseDue.some((x) => x.what === "Easy Green"), "due on Today");
  // the widget rows and the reminders' later days: each day's own Overdue (Wed 23: due that day; Thu 24: 1d)
  const row = (d) => c.widgetRows(d).find((r) => r.key === "dose|reef|easy green");
  assert.strictEqual(row().late, 2); assert.strictEqual(row("2026-12-23").late, 0); assert.strictEqual(row("2026-12-24").late, 1);
  // the tank page line
  c._state.open = t.uid; c._render(); await h.tick(60);
  const root = c.shadowRoot || c, page = h.sq(root.textContent);
  assert.ok(/Easy Green\s*Overdue 2d\s*Dosed 6d Ago · Every Mon, Wed, Fri/.test(page), page.slice(page.indexOf("Regular Doses"), page.indexOf("Regular Doses") + 300));
  // logged today (Sunday): due Monday
  const res = await h.send("fish_log", { tank: "Reef", type: "dose", what: "Easy Green" }); assert.ok(res && res.ok !== false, J(res)); await h.tick(200);
  t = mt(); assert.strictEqual(t.doseAll.find((x) => x.what === "Easy Green").next, "2026-12-21");
  // Edit Tank: Repeat, the seven boxes, saved as weekdays with every beside them; Iron left untouched stays as it was
  root.getElementById("editbtn").click(); await h.tick(80);
  const drow = () => [...root.querySelectorAll("#rows_dose .erow")].find((x) => x.querySelector(".r-name").value === "Easy Green");
  let r0 = drow();
  assert.ok(r0.querySelector(".r-rep").value === "wd" && J([...r0.querySelectorAll(".r-wdd")].filter((x) => x.checked).map((x) => +x.value)) === J([1, 3, 5]), "Edit Tank shows the days");
  assert.ok(r0.querySelector(".rf-every").hidden && !r0.querySelector(".r-wd").hidden);
  for (const x of r0.querySelectorAll(".r-wdd")) x.checked = ["2", "4"].includes(x.value); // Tue, Thu
  root.getElementById("edsave").click(); await h.tick(300);
  const rec = () => JSON.parse(JSON.parse(h.files["fishroom/tanks.json"]).find((x) => JSON.parse(x.description).id === "reef").description);
  let saved = rec().doses;
  assert.strictEqual(J(saved.find((x) => x.what === "Easy Green")), J({ what: "Easy Green", amount: 2, unit: "mL", every: 4, weekdays: [2, 4] }), J(saved));
  assert.strictEqual(J(saved.find((x) => x.what === "Iron")), J({ what: "Iron", amount: 1, unit: "mL", every: 7 }), "untouched: as saved");
  // none ticked: refused; back to Every N Days: the days go
  c._state.open = mt().uid; c._render(); await h.tick(40); root.getElementById("editbtn").click(); await h.tick(80);
  r0 = drow(); for (const x of r0.querySelectorAll(".r-wdd")) x.checked = false;
  root.getElementById("edsave").click(); await h.tick(200);
  assert.ok(/Pick At Least One Day For Easy Green/.test(h.$("toasttext").textContent), h.$("toasttext").textContent);
  const sel = r0.querySelector(".r-rep"); sel.value = "n"; sel.dispatchEvent(new h.w.Event("change", { bubbles: true })); await h.tick(20);
  assert.ok(!r0.querySelector(".rf-every").hidden && r0.querySelector(".r-wd").hidden, "Every N Days: the Every box again");
  r0.querySelector(".r-every").value = "3";
  root.getElementById("edsave").click(); await h.tick(300);
  saved = rec().doses.find((x) => x.what === "Easy Green");
  assert.ok(saved.every === 3 && !("weekdays" in saved), J(saved));
  // the shared fish rules (the dashboard and the app) refuse days that aren't Sun to Sat
  const FL = h.w.FishLogic || require("../app/www/fishlogic.js");
  void FL;
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "app/www/fishlogic.js"), "utf8");
  assert.ok(src.includes("On These Days For ${nm} Must Be Days From Sun To Sat"), "fish_tank_update checks the days");
  const bad = await h.send("fish_tank_update", { tank: "Reef", changes: { doses: [{ what: "Easy Green", every: 2, weekdays: [1, 9] }] } });
  assert.ok(bad && bad.ok === false && /Sun To Sat/.test(J(bad)), J(bad));
  console.log("test5953 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
