// D4: the free / Pro split for ICP lab results, in the real app (jsdom, Siphon Free: a Play build, not linked).
// 1. An ICP sheet picked on its own stops at the Pro sheet (as test2086).
// 2. The same ICP sheet in a workbook after an ordinary water-test sheet, imported with "All 2 Tank Sheets": does the
//    check still stop it?
const { bootApp, tick, P, FREE } = require("./siphon-rig.js");
const { xlsx } = require("./xlsx.js");
const fs = require("fs"), path = require("path");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: JSON.stringify({ updated: 1, v: 1, ...d }) });
const water = { name: "Reef 40", rows: [["Date", "pH", "Alk (dKH)"], ["12/01/2026", 8.1, 8.4], ["12/08/2026", 8.2, 8.3]] };
const icp = { name: "ICP Dec", rows: [["Sample Date", "Na (mg/L)", "Mg (mg/L)", "Ca (mg/L)", "K (mg/L)", "Sr (mg/L)", "B (mg/L)", "Br (mg/L)", "S (mg/L)", "Li (µg/L)", "I (µg/L)", "Ba (µg/L)", "Mo (µg/L)"], ["2026-12-02", 10800, 1360, 440, 400, 8.2, 4.5, 66, 910, 182, 61, 13, 11.2]] };
(async () => {
  let h = await bootApp({ "fishroom/tanks.json": JSON.stringify([rec("Reef 40", { id: "reef-40", group: "Fish" })]) }, FREE);
  // 1. the ICP sheet alone
  await h.open("lab.xlsx", xlsx([water, icp]));
  h.select("si_sheet", "1"); await tick(30);
  h.select("si_q_tank", "reef-40");
  await h.check();
  say(`1. ICP sheet alone: ${h.$("si_warn") ? `stopped: "${h.$("si_warn").textContent}"` : "NOT stopped"}; Pro sheet ${h.$("prosheet").classList.contains("hidden") ? "closed" : "open"}`);
  h.$("si_cancel") && h.$("si_cancel").click(); await tick(30);
  // 2. All sheets, the water-test sheet first
  h = await bootApp({ "fishroom/tanks.json": JSON.stringify([rec("Reef 40", { id: "reef-40", group: "Fish" })]) }, FREE);
  await h.open("lab.xlsx", xlsx([water, icp]));
  const opts = [...h.$("si_sheet").options].map((o) => `${o.value}:${o.textContent}`);
  say(`   sheet choices: ${opts.join(" | ")}`);
  h.select("si_sheet", "all"); await tick(30);
  await h.check();
  if (h.$("si_warn")) say(`2. All Sheets: stopped: "${h.$("si_warn").textContent}"`);
  else {
    say(`2. All Sheets: NOT stopped. Preview: "${h.$("si_sum").textContent}"`);
    await h.go();
    say(`   toast: "${h.toast()}"`);
    const log = h.log().filter((e) => Object.keys(e).some((k) => /^p_c_(sodium|strontium|lithium)/.test(k)));
    say(`   ICP tests saved on Siphon Free: ${log.length} (${log.map((e) => `${e.date} Na ${e.p_c_sodium}, Sr ${e.p_c_strontium}, Li ${e.p_c_lithium}`).join("; ")})`);
  }
  say("Expected in 2: the same Pro sheet as 1 (ICP lab results are Siphon Pro).");
  fs.writeFileSync(path.join(__dirname, "../../out/d4/d4-icp-pro-gate.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
