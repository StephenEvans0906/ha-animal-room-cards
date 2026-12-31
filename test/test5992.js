// test5992 (leaftend2, Dec 30 2026): Away Mode has its own row in More and a "Going Away?" link on Today (the Pet Sitter
// Sheet's Away Dates, without opening the sheet): Turn On saves the trip (toast with Undo), Today then shows the Away
// card, More says "Away Until …", Turn Off ends it. The first open after 7 or more days away from the app offers Mark The
// Gap As Away once: it saves those days as a trip (so they don't count as missed care) and Today says Welcome Back.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  const D = a.w.document, sheet = () => D.getElementById("sheetbody"), open = () => !D.getElementById("appsheet").classList.contains("hidden");
  await a.tab("more");
  const row = a.$('[data-app="away"]');
  check(row && /Away Mode/.test(row.textContent) && /Off/.test(row.textContent), `More has Away Mode (${row && row.textContent.trim()})`);
  await a.tab("today");
  const link = a.$('.iso-goaway [data-app="away"]');
  check(link && /Going Away\?/.test(link.textContent), "Today has Going Away?");
  check(!a.$(".iso-gap"), "no gap offer on a first open");
  await a.click(link, 80);
  check(open() && /Away Mode/.test(D.getElementById("sheett").textContent) && D.getElementById("aw_from").value === "2026-12-24" && D.getElementById("aw_to").value === "2026-12-31", "the sheet: Leave today, Back in a week");
  D.getElementById("aw_from").value = "2026-12-26"; D.getElementById("aw_to").value = "2027-01-03";
  D.getElementById("aw_save").click(); await tick(200);
  const s = a.A.sitterLoad();
  check(s.away === true && s.from === "2026-12-26" && s.to === "2027-01-03" && !open(), `saved as the Pet Sitter Sheet's Away Dates (${JSON.stringify(s)})`);
  check(/^✅ Away Mode On: Back /.test(a.toast()) && D.getElementById("toastact").textContent === "Undo", `toast: ${a.toast()}`);
  await a.tab("more");
  check(/Sat, Dec 26 – Sat, Jan 2/.test(a.$('[data-app="away"]').textContent), `More says the dates (${a.$('[data-app="away"]').textContent.trim()})`);
  await a.click('[data-app="away"]', 80);
  check(!!D.getElementById("aw_off"), "Turn Off is offered");
  D.getElementById("aw_off").click(); await tick(200);
  check(a.A.sitterLoad().away !== true && /Away Mode Off/.test(a.toast()), `turned off: ${a.toast()}`);

  // back after 2 weeks without opening it
  const b = await app({ ls: { "isopod/lastSeen": "2026-12-09" } });
  await b.tab("today");
  const g = b.$(".iso-gap");
  check(g && /Were You Away\?/.test(g.textContent) && /Mark Dec 10 – Dec 23 as away/.test(g.textContent), `the offer: ${g && g.textContent.trim().slice(0, 160)}`);
  await b.click('[data-app="gapaway"]', 250);
  const t = b.A.sitterLoad();
  check(t.away === true && t.from === "2026-12-10" && t.to === "2026-12-24", `the gap saved as a trip, back today (${JSON.stringify(t)})`);
  check(!b.$(".iso-gap") && /Welcome Back/.test(b.$(".iso-app").textContent) && /Marked Dec 10 – Dec 23 As Away/.test(b.toast()), `Welcome Back instead (${b.toast()})`);
  check(!/Overdue \d+d/.test(b.$(".iso-app").textContent), "nothing says overdue for the days away");
  // No Thanks puts it away for good
  const c = await app({ ls: { "isopod/lastSeen": "2026-12-01" } });
  await c.tab("today");
  await c.click('[data-app="gapno"]', 150);
  check(!c.$(".iso-gap") && c.A.sitterLoad().away !== true, "No Thanks: no trip, the offer gone");
  c.card._render(); await tick(60);
  check(!c.$(".iso-gap"), "and it doesn't come back");
  done("test5992");
})().catch((e) => { console.error(e); process.exit(1); });
