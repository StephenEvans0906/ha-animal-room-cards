// Z1 check: a row added in Edit Tank to a quarantine tank WITH NO COUNT (so no Added entry is logged, W1 #12):
// does it still get a quarantine line from the day it was added (batch1 decision: qSince on the row)?
// Run: TZ=America/Phoenix BOOT=app REPO=<checkout> node repro/qt-blank-row.js   (BOOT=dash for the dashboard)
process.env.REPO = process.env.REPO || "/root/w/zr2wA";
const path = require("path");
const H = require(process.env.TREAT_H || path.join(__dirname, "../run/2026-12-19-N1R/treatment/repro/h.js"));
const dash = process.env.BOOT === "dash", boot = dash ? H.bootDash : H.bootApp;
const noon = (d) => (dash ? Date.parse(d + "T19:00:00Z") : H.localMs(d + "T12:00:00"));
(async () => {
  const T = "2026-12-19"; H.setNow(noon(T));
  const h = await boot({ tanks: [H.tk("qt", { quarantine: true, qDays: 28 })], log: [H.lg("qt", "added", H.addD(T, -40), { what: "Neon", count: 10 })] });
  await h.open("Qt"); h.$("editbtn").click(); await H.tick();
  for (const [name, count] of [["Pleco", ""], ["Otto", "2"]]) {
    h.R.querySelector('[data-addrow="ls"]').click(); await H.tick();
    const r = [...h.R.querySelectorAll('#rows_ls .erow[data-row="ls"]')].pop();
    r.querySelector(".r-name").value = name; r.querySelector(".r-name").dispatchEvent(new h.w.Event("input", { bubbles: true }));
    r.querySelector(".r-count").value = count; r.querySelector(".r-count").dispatchEvent(new h.w.Event("input", { bubbles: true }));
  }
  h.$("edsave").click(); await H.tick(300);
  const m = h.txt(h.modal()), line = (n) => { const i = m.indexOf(n); return i < 0 ? "(not shown)" : m.slice(i, i + 75); };
  const rec = h.tankRec("Qt").livestock;
  console.log("rows:", JSON.stringify(rec.map((x) => [x.name, x.count, x.qSince || null])));
  for (const n of ["Pleco", "Otto"]) console.log(`${n}: ${line(n)}`);
  const ok = line("Pleco").includes(`Clear On ${H.pr(H.addD(T, 28))}`) && line("Otto").includes(`Clear On ${H.pr(H.addD(T, 28))}`);
  console.log(ok ? "PASS both new rows clear 28 days from today" : "FAIL a new row has no quarantine line from today");
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
