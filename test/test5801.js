// Leaflitter Tending Round: a toggle logs its job (Misted + Fed checks the bin off; Protein brings the last food), turns A bin with 2 or more open jobs has its own All Done.
// struck and stays in the list; a second tap takes back today's entry; All Done does a section's open jobs in one save
// with one Undo; Looks Fine notes the bin was looked at; done bins stay, dimmed, until tomorrow.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  await a.tab("today");
  await a.click('[data-tjob="protein"][data-bin="Zebra"]', 300);
  check(/Logged: Dec 24 · Zebra · Protein/.test(a.toast()), `toast: ${a.toast()}`);
  const p = a.$('[data-tjob="protein"][data-bin="Zebra"]');
  check(p && p.classList.contains("done") && p.getAttribute("aria-pressed") === "true" && /Done/.test(p.getAttribute("aria-label")), "the toggle stays, done");
  check(/^1 Of 6 Done/.test(a.$(".iso-tprog").textContent), "1 Of 6 Done");
  await a.click(p, 300);
  check(/Taken Back/.test(a.toast()) && !a.logOf("Zebra").some((e) => e.event === "Protein" && e.date === "2026-12-24"), `a second tap takes it back (${a.toast()})`);
  check(/^0 Of 6 Done/.test(a.$(".iso-tprog").textContent), "back to 0 Of 6");
  await a.click('[data-tjob="mist"][data-bin="Duck"]', 300);
  check(a.bin("Duck").status === "completed" && a.$('[data-tjob="mist"][data-bin="Duck"]').classList.contains("done"), "Misted + Fed checks Duck off and stays, done");
  // All Done on Rack 2 (Zebra): its three open jobs, one save, one Undo
  const n0 = a.lists().log.length;
  await a.click('[data-talldone="0"]', 900);
  check(/Rack 2: 3 Jobs Done/.test(a.toast()) && a.lists().log.length === n0 + 4, `Mark All Done (3 jobs + Looks Fine): ${a.toast()}`);
  check(a.$$('[data-bin="Zebra"][data-tjob]').every((b) => b.classList.contains("done")) && a.$('.iso-tbin[data-tbin="Zebra"]').classList.contains("done"), "Zebra's row stays, all struck, dimmed");
  check(!a.$('[data-talldone="0"]'), "nothing left: no All Done on Rack 2");
  check(/^4 Of 6 Done/.test(a.$(".iso-tprog").textContent), `4 Of 6 (${a.$(".iso-tprog").textContent})`);
  const undo = a.w.document.getElementById("toastact"); // (the app's toast: its Undo)
  if (undo && undo.textContent === "Undo") { undo.click(); await tick(900); check(a.lists().log.length === n0, "one Undo takes all three back"); check(/^1 Of 6 Done/.test(a.$(".iso-tprog").textContent), "1 Of 6 after Undo"); }
  else check(false, "All Done's toast has Undo");
  // a bin's own All Done: Orange's open jobs (Misted + Fed), with more than one open
  check(!a.$('[data-tbindone="Orange"]') && !!a.$('[data-tbindone="Zebra"]'), "a bin's All Done shows with 2 or more open jobs");
  await a.click('[data-tbindone="Zebra"]', 900);
  check(/Zebra: 3 Jobs Done/.test(a.toast()) && a.$$('[data-bin="Zebra"][data-tjob]').every((b) => b.classList.contains("done")), `Zebra's All Done (${a.toast()})`);
  await a.click('[data-tfine="Cow"]', 300);
  check(/✅ Cow Looks Fine/.test(a.toast()) && a.logOf("Cow").some((e) => e.event === "Note" && e.note === "Looks Fine"), "Looks Fine logs a note and says so");
  check(a.$('[data-tfine="Cow"]').getAttribute("aria-pressed") === "true", "Looks Fine shows done");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
