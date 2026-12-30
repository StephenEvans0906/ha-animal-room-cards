// Leaflitter Tending Round (Dec 30 2026, isotend.js): Today starts By Bin, the bins in rack order (Rack 2 before Rack 10,
// no rack last) under a heading per rack, each bin's due jobs as toggles with how late; the progress line counts them;
// a bin with nothing due waits under Nothing Due; By Job is the list per job, kept on this phone.
const { app, check, done } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  await a.tab("today");
  check(a.$('[data-tview="bin"]').getAttribute("aria-pressed") === "true", "Today starts By Bin");
  const heads = a.$$(".iso-tsh h2").map((h) => h.firstChild.textContent);
  check(heads.join("|") === "Rack 2|Rack 10|No Rack Set", `a heading per rack, in rack order (${heads.join("|")})`);
  const bins = a.$$(".iso-tsh ~ .iso-tbin, .iso-app > .iso-wrap .iso-tbin").filter((b) => !b.closest(".iso-tidle")).map((b) => b.dataset.tbin);
  check(bins.join(",") === "Zebra,Duck,Orange", `bins in rack order (${bins.join(",")})`);
  const z = a.$$('[data-bin="Zebra"][data-tjob]').map((b) => b.dataset.tjob);
  check(z.join(",") === "mist,protein,topup", `Zebra's due jobs (${z.join(",")})`);
  check(a.$('[data-tjob="protein"][data-bin="Zebra"]').getAttribute("aria-label") === "Protein (e.g. Fish Flakes): Zebra, Overdue 9d", "a toggle says its job, bin and how late");
  check(/^0 Of 6 Done/.test(a.$(".iso-tprog").textContent), `progress: ${a.$(".iso-tprog").textContent}`);
  const nb = a.$('.iso-nav [data-tab="today"] .nb');
  check(nb && +nb.textContent === 6, `the Today badge says the same 6 (${nb && nb.textContent})`);
  check(a.$(".iso-tidle") && /Nothing Due/.test(a.$(".iso-tidle summary").textContent) && a.$('.iso-tidle [data-tfine="Cow"]'), "Cow (nothing due) waits under Nothing Due, with Looks Fine");
  check(!!a.$('[data-qlog="Problem Cleared"][data-bin="Orange"]'), "Orange's problem has Problem Cleared in its row");
  check(!/\btick\b/i.test(a.$(".iso-app").textContent), "no 'tick' in the words");
  await a.click('[data-tview="job"]', 100);
  check(a.w.localStorage.getItem("isopod/todayView") === "job" && a.$$(".k-sect").some((e) => /Mist \+ Feed \(3\)/.test(e.textContent)) && !a.$(".iso-tbin"), "By Job: the list per job, kept");
  check(/^0 Of 6 Done/.test(a.$(".iso-tprog").textContent), "By Job keeps the progress line");
  await a.click('[data-tview="bin"]', 100);
  check(!!a.$(".iso-tbin"), "back to By Bin");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
