// Leaflitter day-one fixes (Dec 30 2026, from a 25-bin keeper's first day): a colony added this week isn't "Tended" (no
// "✓ This Wk"); a colony with Calcium overdue says so in its red line, never "Tended" in red; Colonies' Due box and the
// Today badge are one number; Top-Up has a 30-day default, so it reaches Today; the Arrival Checklist's protein step
// follows the colony's schedule; "Springtails" asks which springtail and links the guide.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  // one Due number
  await a.tab("colonies");
  const due = a.$$(".k-stat").find((x) => /Due/.test(x.textContent)), nb = a.$('.iso-nav [data-tab="today"] .nb');
  check(due && nb && parseInt(due.textContent, 10) === +nb.textContent, `Colonies' Due (${due && due.textContent}) and the badge (${nb && nb.textContent}) agree`);
  // Top-Up: 30 days by default; Zebra's last was Nov 20
  check(a.w.IsopodLogic.schedEvery({}, "topup") === 30, "Top-Up every 30 days unless set");
  check(a.card.dueSchedule(1)[0].items.some((it) => it.bin === "Zebra" && it.kind === "Top-Up" && it.late === 4), "Zebra's Top-Up is due, 4 days late");
  // Duck: Calcium overdue, checked off this week → its page says Calcium Overdue, not Tended
  await a.click('[data-tjob="mist"][data-bin="Duck"]', 300).catch(async () => { await a.tab("today"); await a.click('[data-tjob="mist"][data-bin="Duck"]', 300); });
  await a.open("Duck");
  const hero = a.$(".k-hero") && a.$(".k-hero").textContent;
  check(/Calcium Overdue/.test(hero) && !/Tended/.test(hero), `the hero says what's overdue (${hero})`);
  // a colony added this week: not Tended, Due In … after Monday
  await a.closeAll(); await a.tab("colonies"); await a.click("#addbtn", 100);
  a.type("#newname", "Magic Potion"); await a.click("#addgo", 400);
  await a.open("Magic Potion");
  const row = a.$$("#ov .kv").find((k) => /^Misted \+ Fed/.test(k.textContent));
  check(row && !/This Wk/.test(row.textContent), `a new colony isn't "✓ This Wk" (${row && row.textContent})`);
  // the Arrival Checklist's protein step
  const st = a.w.ARC.ISOARRIVE && a.w.ARC.ISOARRIVE.steps ? a.w.ARC.ISOARRIVE.steps : null;
  if (st) { const ge = a.w.ARC.ISOGUIDE.byId("p-laevis-dairy-cow"), s14 = JSON.stringify(st(ge, "isopod", 14)), s7 = JSON.stringify(st(ge, "isopod", 7)); check(/Protein Every 14 Days/.test(s14) && /Protein Once A Week/.test(s7), "protein step follows the schedule"); }
  else check(/Protein Every \$\{pe\} Days/.test(require("fs").readFileSync(require("path").join(__dirname, "../apps/isopod/src/isoarrive.js"), "utf8")), "protein step follows the schedule");
  // Springtails
  const G = a.w.ARC.ISOGUIDE;
  check(G && G.springLike && G.springLike("Springtails") && G.springLike("pink springtails") && !G.springLike("Dairy Cow"), "Springtails is a springtail, Dairy Cow isn't");
  done();
})().catch((e) => { console.error(e); process.exit(1); });
