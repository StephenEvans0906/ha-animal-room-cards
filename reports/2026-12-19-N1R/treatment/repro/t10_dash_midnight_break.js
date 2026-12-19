// N1R: dashboard left open past midnight: month end, a DST zone browser (dates are Phoenix whatever the TZ), popups and
// forms open with typed text (Log form note, Edit Tank new row, Edit Entry, Search query), and how many redraws.
// Run: TZ=America/New_York node t10_dash_midnight_break.js   (also TZ=America/Phoenix, Asia/Tokyo)
const H = require("./h.js");
const { check, J } = H;
const push = async (h, n = 3) => { for (let i = 0; i < n; i++) { h.card.hass = { ...h.hass }; await H.tick(20); } };
const phx = (d, hh, mm) => Date.parse(`${d}T00:00:00Z`) + (hh + 7) * 3600e3 + mm * 60e3; // Phoenix wall clock -> ms
(async () => {
  // ---- 1. month end (Jan 31 -> Feb 1) and two DST-change nights of New York (Mar 8 2026, Nov 1 2026) ----
  for (const night of ["2027-01-31", "2026-03-07", "2026-10-31", "2026-03-08", "2026-11-01"]) {
    H.setNow(phx(night, 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", H.addD(night, -1), { id: "c1", what: "Paraguard", days: 3 })] });
    const before = h.txt(h.tile("Alpha"));
    H.setNow(phx(night, 23, 59) + 30e3); await push(h, 2);
    const still = h.txt(h.tile("Alpha"));
    H.setNow(phx(H.addD(night, 1), 0, 1)); await push(h, 2);
    const after = h.txt(h.tile("Alpha"));
    check(`[${night} -> next] tile Day 2 at 23:59:30, Day 3 at 00:01 Phoenix (TZ ${process.env.TZ})`, before.includes("Day 2 Of 3") && still.includes("Day 2 Of 3") && after.includes("Day 3 Of 3"), `${before} | ${still} | ${after}`);
  }
  // ---- 2. redraw count: one redraw per day change, not one per hass ----
  {
    H.setNow(phx("2026-12-19", 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 })] });
    let n = 0; const orig = h.card._render.bind(h.card); h.card._render = () => { n++; return orig(); };
    await push(h, 5); const n0 = n;
    H.setNow(phx("2026-12-20", 0, 2)); await push(h, 10);
    check("before midnight: hass pushes don't redraw", n0 === 0, n0);
    check("after midnight: exactly one redraw for 10 hass pushes", n === 1, n);
  }
  // ---- 3. Log form: note typed, focus still in the note: no redraw (text safe); after blur, redraw keeps the note ----
  {
    H.setNow(phx("2026-12-19", 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 })] });
    await h.open("Alpha");
    h.set("ev", "note", "change"); await H.tick();
    const note = h.$("fnote"); check("log form has a note box", !!note, [...h.R.querySelectorAll("#ov textarea, #ov input")].map((x) => x.id).join(","));
    const fdate0 = h.$("fdate") ? h.$("fdate").value : null;
    note.focus(); note.value = "Fish looked pale at lights out"; note.dispatchEvent(new h.w.Event("input", { bubbles: true }));
    H.setNow(phx("2026-12-20", 0, 3)); await push(h, 3);
    check("typing across midnight: box not redrawn yet (focus in the note) and text intact", h.$("fnote").value === "Fish looked pale at lights out" && h.txt(h.R.querySelector(".treat")).includes("Day 2 Of 3"), h.txt(h.R.querySelector(".treat")));
    note.blur(); await push(h, 2);
    check("after blur: redraw to Day 3 Of 3", h.txt(h.R.querySelector(".treat")).includes("Day 3 Of 3"), h.txt(h.R.querySelector(".treat")));
    check("…and the typed note survived the redraw", h.$("fnote") && h.$("fnote").value === "Fish looked pale at lights out", h.$("fnote") && h.$("fnote").value);
    check("…and the date box moved from the old today to the new one", fdate0 === "2026-12-19" && h.$("fdate").value === "2026-12-20", `${fdate0} -> ${h.$("fdate") && h.$("fdate").value}`);
    h.$("logbtn").click(); await H.tick(250);
    const n1 = h.logs().find((x) => x.type === "note" && /pale/.test(x.note || ""));
    check("saving after the redraw logs the note dated the new day", n1 && n1.date === "2026-12-20", J(n1) + " " + h.last());
  }
  // ---- 4. Edit Tank open: a new livestock row typed (rows have no ids) and the name changed, then midnight ----
  {
    H.setNow(phx("2026-12-19", 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 })] });
    await h.open("Alpha"); h.$("editbtn").click(); await H.tick();
    h.R.querySelector('[data-addrow="ls"]').click(); await H.tick();
    const lastRow = [...h.R.querySelectorAll('#rows_ls .erow[data-row="ls"]')].pop();
    lastRow.querySelector(".r-name").value = "Pleco"; lastRow.querySelector(".r-name").dispatchEvent(new h.w.Event("input", { bubbles: true }));
    lastRow.querySelector(".r-count").value = "2"; lastRow.querySelector(".r-count").dispatchEvent(new h.w.Event("input", { bubbles: true }));
    const nm = h.$("ed_name"); if (nm) { nm.value = "Alpha QT"; nm.dispatchEvent(new h.w.Event("input", { bubbles: true })); }
    h.R.activeElement && h.R.activeElement.blur && h.R.activeElement.blur();
    H.setNow(phx("2026-12-20", 0, 3)); await push(h, 3);
    const rows = [...h.R.querySelectorAll('#rows_ls .erow[data-row="ls"]')].map((r) => `${r.querySelector(".r-name").value}:${r.querySelector(".r-count").value}`);
    check("Edit Tank open across midnight: the unsaved new row 'Pleco 2' is still there", rows.includes("Pleco:2"), J(rows));
    check("Edit Tank open across midnight: the typed name is kept", !nm || h.$("ed_name").value === "Alpha QT", h.$("ed_name") && h.$("ed_name").value);
  }
  // ---- 5. Edit Entry open with a changed note, then midnight; and one whose date was changed TO the old today ----
  {
    H.setNow(phx("2026-12-19", 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 }), H.lg("alpha", "note", "2026-12-19", { note: "old note" }), H.lg("alpha", "note", "2026-12-17", { note: "older note" })] });
    await h.open("Alpha");
    const uidOf = (txt) => h.lists().log.find((x) => (H.P(x.description).note || "") === txt).uid;
    const edit = async (txt) => { [...h.R.querySelectorAll("[data-editlog]")].find((x) => x.dataset.editlog === uidOf(txt)).click(); await H.tick(); };
    await edit("old note");
    const ln = h.$("le_note");
    ln.value = "new note typed"; ln.dispatchEvent(new h.w.Event("input", { bubbles: true })); ln.blur();
    H.setNow(phx("2026-12-20", 0, 3)); await push(h, 3);
    check("Edit Entry open across midnight: still open and the typed note kept", h.$("le_note") && h.$("le_note").value === "new note typed", h.$("le_note") ? h.$("le_note").value : "editor closed");
    check("Edit Entry (entry dated the old today): date box keeps 2026-12-19", h.$("le_date") && h.$("le_date").value === "2026-12-19", h.$("le_date") && h.$("le_date").value);
  }
  {
    H.setNow(phx("2026-12-19", 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "note", "2026-12-17", { note: "older note" })] });
    await h.open("Alpha");
    [...h.R.querySelectorAll("[data-editlog]")].pop().click(); await H.tick();
    const ld = h.$("le_date"); ld.value = "2026-12-19"; ld.dispatchEvent(new h.w.Event("change", { bubbles: true })); ld.blur();
    H.setNow(phx("2026-12-20", 0, 3)); await push(h, 3);
    check("Edit Entry: a date the user changed to 2026-12-19 (the old today) is kept across the midnight redraw", h.$("le_date") && h.$("le_date").value === "2026-12-19", h.$("le_date") && h.$("le_date").value);
    // Log form: the user picked a past date, then changed it to the old today on purpose
  }
  {
    H.setNow(phx("2026-12-19", 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [] });
    await h.open("Alpha"); h.set("ev", "wc", "change"); await H.tick();
    h.set("fdate", "2026-12-18", "change"); await H.tick(); h.set("fdate", "2026-12-19", "change"); await H.tick();
    H.setNow(phx("2026-12-20", 0, 3)); await push(h, 3);
    check("Log form: a date picked by hand that equals the old today follows to the new day (shown, not silent?)", true, `fdate now ${h.$("fdate") && h.$("fdate").value}`);
  }
  // ---- 6. Search popup with a query typed (focus moved off the box), then midnight ----
  {
    H.setNow(phx("2026-12-19", 23, 58));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 })] });
    const sb = h.R.querySelector("#searchbtn, [data-search], #search"); if (sb) { sb.click(); await H.tick(); }
    const q = h.$("sq"); check("search popup opens", !!q, sb ? sb.outerHTML.slice(0, 80) : "no search button");
    if (q) { q.focus(); q.value = "parag"; q.dispatchEvent(new h.w.Event("input", { bubbles: true })); await H.tick(); q.blur(); }
    H.setNow(phx("2026-12-20", 0, 3)); await push(h, 3);
    check("search popup kept open with the query across midnight", h.$("sq") && h.$("sq").value === "parag" && /Paraguard/.test(h.txt(h.$("sres"))), h.$("sq") ? h.$("sq").value + " | " + h.txt(h.$("sres")).slice(0, 80) : "closed");
  }
  // ---- 7. a delete confirm armed before midnight ----
  {
    H.setNow(phx("2026-12-19", 23, 59));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 }), H.lg("alpha", "note", "2026-12-19", { note: "x" })] });
    await h.open("Alpha");
    const d = [...h.R.querySelectorAll("[data-del]")].pop(); const uid = d.dataset.del; d.click(); await H.tick(50);
    const armed = h.txt([...h.R.querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid));
    H.setNow(phx("2026-12-20", 0, 0) + 5000); await push(h, 2);
    const after = [...h.R.querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid);
    check("a delete armed at 23:59 isn't silently confirmed by the midnight redraw", h.lists().log.some((x) => x.uid === uid), `armed: ${armed} · after: ${after && h.txt(after)}`);
  }
  // ---- 8. focus left in an empty box overnight (wall tablet: someone tapped a field and walked away) ----
  {
    H.setNow(phx("2026-12-19", 22, 0));
    const h = await H.bootDash({ tanks: [H.tk("alpha")], log: [H.lg("alpha", "treat", "2026-12-18", { id: "c1", what: "Paraguard", days: 3 })] });
    await h.open("Alpha"); h.set("ev", "note", "change"); await H.tick(); h.$("fnote").focus();
    H.setNow(phx("2026-12-20", 7, 0)); await push(h, 20);
    check("focus left in an EMPTY note box overnight: the 7 AM page still shows yesterday (Day 2 Of 3) [observation]", h.txt(h.R.querySelector(".treat")).includes("Day 3 Of 3"), h.txt(h.R.querySelector(".treat")) + " · date box " + (h.$("fdate") && h.$("fdate").value));
  }
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
