// E3: a water test typed with a 10x nitrate (310 for 31), fixed from the Log tab's ✏️ (planted persona).
//   REPO=<checkout> node e3-edit-test.js
const { Sim } = require("./e3-sim");
(async () => {
  const s = new Sim("ed", { start: "2027-01-03", build: { number: 1, store: "play", proForAll: true }, daily: async () => {} });
  s.day = "2027-01-03"; await s.open("19:30", true); const h = s.H;
  await s.addTankForm({ name: "Dutch 75", vol: 75, wc: 7, preset: "planted" });
  await s.logKind("Dutch 75", "dose", { f_what: "Excel", f_amount: "2.5" });
  const r = await s.logKind("Dutch 75", "test", { f_p_no3: "310", f_p_ph: "6.6" }); console.log("logged:", r.toast);
  await s.tab("log");
  const eds = h.RA("[data-editlog]").map((b) => h.nameOf(b)); console.log("Log tab ✏️:", eds.join(" ‖ "));
  const e = h.RA("[data-editlog]").find((b) => /Test/.test(h.nameOf(b)));
  await s.tapEl(e, 250);
  const boxes = h.RA("input, select, textarea").filter((x) => !h.hidden(x)).map((x) => `${x.id}=${x.value}`);
  console.log("Edit Entry boxes:", boxes.join(" ; "));
  const no3 = h.RA("input").find((x) => !h.hidden(x) && /no3/i.test(x.id));
  if (!no3) { console.log("✗ no Nitrate box in Edit Entry"); process.exit(0); }
  h.type(no3, "31"); const sv = h.byName(/^Save/); await s.tapEl(sv, 400); console.log("save:", s.toast());
  const t = h.recs("log").find((x) => x.d.type === "test"); console.log(`${(t.d.extra || {}).p_no3 === 31 || t.d.p_no3 === 31 ? "✓" : "✗"} nitrate now ${JSON.stringify(t.d.extra)}`);
  await s.openTank("Dutch 75"); await s.tapSel("[data-ttab=water]", 200); const w = h.sq(s.screen()); console.log("Water tab:", w.slice(w.indexOf("Last Test"), w.indexOf("Last Test") + 200));
  process.exit(0);
})();
