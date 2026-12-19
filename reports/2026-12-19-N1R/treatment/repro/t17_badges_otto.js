// N1R: tile badges: treatment 💊 vs regular doses 🧪 (N1 POLISH 9); a tank switched to Quarantine whose rows have no
// Added entry (listed by hand before the switch): what the row shows and whether Move Out asks.
// Run: TZ=America/Phoenix BOOT=app node t17_badges_otto.js   (BOOT=dash)
const H = require("./h.js");
const { check, J } = H;
const dash = process.env.BOOT === "dash";
const boot = dash ? H.bootDash : H.bootApp;
(async () => {
  if (dash) H.setNow(Date.UTC(2026, 11, 19, 19, 0)); else H.setNow(H.localMs("2026-12-19T12:00:00"));
  const T = dash ? "2026-12-19" : H.localToday();
  const h = await boot({ tanks: [
    H.tk("alpha", { doses: [{ what: "Easy Green", every: 2 }, { what: "Prime", every: 3 }] }),
    H.tk("qt", { livestock: [{ name: "Otto", count: 3 }] }), H.tk("main"),
  ], log: [H.lg("alpha", "treat", H.addD(T, -1), { id: "c1", what: "Kanaplex", days: 3 })] });
  const a = h.txt(h.tile("Alpha"));
  check("tile: treatment badge 💊 Kanaplex Day 2 Of 3, regular doses 🧪 2 Doses Due", a.includes("💊 Kanaplex Day 2 Of 3") && a.includes("🧪 2 Doses Due") && !a.includes("💊 2 Doses"), a);
  await h.open("Qt"); h.$("editbtn").click(); await H.tick(); h.$("ed_quarantine").checked = true; h.$("edsave").click(); await H.tick(250);
  const m = h.txt(h.modal());
  const i = m.indexOf("Otto");
  check("QT switched on, Otto listed by hand earlier (no Added): row shows a quarantine line [observation]", /Clear On|Quarantine Done|In Since/.test(m.slice(i, i + 60)), m.slice(i, i + 60));
  h.$("movebtn").click(); await H.tick();
  h.set("mv_dest", "main", "change"); h.set("mv_what", "Otto", "change"); h.set("mv_count", "1"); h.$("mvsave").click(); await H.tick(250);
  check("Move Otto out of the new QT: asks first [observation]", h.last().startsWith("⚠️"), h.last());
  check("counts: Otto 3 -> 2 in QT, 1 in Main", h.tankRec("Qt").livestock.find((x) => x.name === "Otto").count === 2 && h.tankRec("Main").livestock.find((x) => x.name === "Otto").count === 1, J(h.tankRec("Qt").livestock) + J(h.tankRec("Main").livestock));
  H.done();
})().catch((e) => { console.error(e); process.exit(1); });
