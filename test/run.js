// Runs every card test in a fake browser (jsdom) and fails on any JS error.
const { spawnSync } = require("child_process");
const path = require("path");
let bad = 0;
<<<<<<< HEAD
for (const f of ["test2", "test3", "test4", "test5", "test6", "test7", "test8", "test9", "test10", "test11", "test12", "test13", "test14", "test15", "test16", "test17", "test18", "test19", "test20", "test21", "test22", "test23", "test24", "test25", "test26", "test27", "test28", "test29", "test30", "test31", "test32", "test33", "test34", "test35", "test36", "test37", "test38", "test39", "test40", "test41", "test42", "test43", "test44", "test45", "test46", "test47", "test48", "test49", "test50", "test51", "test52", "test53", "test54", "test55", "test56", "test57", "test58", "test59", "test60", "test61", "test62", "test63", "test64", "test65", "test66", "test67", "test68", "test69", "test70", "test71", "test72", "test73", "test74", "test75", "test76", "test77", "test78", "test79", "test80", "test81", "test82", "test83", "test84", "test85", "test86", "test87", "test88", "test89", "test90", "test91", "test92", "test93", "test94", "test95", "test96", "test97", "test98", "test99", "test100", "test101", "test102", "test103", "test104", "test105", "test106", "test107", "test108", "test109", "test110", "test111", "test112", "test113", "test114", "test115", "test116", "test117", "test118", "test119", "test120", "test121", "test122", "test123", "test124", "test310", "test311", "test312", "test160", "test161", "test140", "test141", "test142", "test143", "test144", "test145", "test146", "test150", "test151", "test152", "test153", "test170", "test171", "test172", "test180", "test181", "test182", "test183", "test184", "test185", "test186", "test187", "test188", "test189", "test200", "test201", "test202", "test203", "test204", "test205", "test206", "test207", "test208", "test209", "test210", "test211", "test250", "test251", "test252", "test253", "test260", "test262", "test254", "test255", "test256", "test257", "test258", "test259", "test261", "test350", "test351", "test352", "test353", "test300", "test301", "test302", "test303", "test304", "test305", "test330", "test331", "test332", "test333", "test334", "test335", "test336", "test337", "test320", "test321", "test400", "test401", "test402", "test403", "test404", "test405", "test406", "test407", "test408", "test409", "test420", "test421", "test410", "test411", "test412", "test430", "test431", "test432"]) {
=======
for (const f of ["test2", "test3", "test4", "test5", "test6", "test7", "test8", "test9", "test10", "test11", "test12", "test13", "test14", "test15", "test16", "test17", "test18", "test19", "test20", "test21", "test22", "test23", "test24", "test25", "test26", "test27", "test28", "test29", "test30", "test31", "test32", "test33", "test34", "test35", "test36", "test37", "test38", "test39", "test40", "test41", "test42", "test43", "test44", "test45", "test46", "test47", "test48", "test49", "test50", "test51", "test52", "test53", "test54", "test55", "test56", "test57", "test58", "test59", "test60", "test61", "test62", "test63", "test64", "test65", "test66", "test67", "test68", "test69", "test70", "test71", "test72", "test73", "test74", "test75", "test76", "test77", "test78", "test79", "test80", "test81", "test82", "test83", "test84", "test85", "test86", "test87", "test88", "test89", "test90", "test91", "test92", "test93", "test94", "test95", "test96", "test97", "test98", "test99", "test100", "test101", "test102", "test103", "test104", "test105", "test106", "test107", "test108", "test109", "test110", "test111", "test112", "test113", "test114", "test115", "test116", "test117", "test118", "test119", "test120", "test121", "test122", "test123", "test124", "test310", "test311", "test312", "test160", "test161", "test140", "test141", "test142", "test143", "test144", "test145", "test146", "test150", "test151", "test152", "test153", "test170", "test171", "test172", "test180", "test181", "test182", "test183", "test184", "test185", "test186", "test187", "test188", "test189", "test200", "test201", "test202", "test203", "test204", "test205", "test206", "test207", "test208", "test209", "test210", "test211", "test250", "test251", "test252", "test253", "test260", "test262", "test254", "test255", "test256", "test257", "test258", "test259", "test261", "test350", "test351", "test352", "test353", "test300", "test301", "test302", "test303", "test304", "test305", "test330", "test331", "test332", "test333", "test334", "test335", "test336", "test337", "test320", "test321", "test400", "test401", "test402", "test403", "test404", "test405", "test406", "test407", "test408", "test409", "test420", "test421", "test410", "test411", "test412", "test430", "test431", "test500"]) {
>>>>>>> 50c8774 (Wording: "WC" spelled out as "Water Change" on tiles, header, quick buttons, reminders, insights, widgets and help (test500; expected text updated in tests 65, 68, 70, 80, 91, 120, 123, 152, 160, 310, 311))
  const r = spawnSync(process.execPath, [path.join(__dirname, f + ".js")], { encoding: "utf8", timeout: 90000 });
  const out = (r.stdout || "") + (r.stderr || "");
  const err = r.status !== 0 || /\b(TypeError|ReferenceError|SyntaxError|Uncaught|is not a function|Cannot read prop)/.test(out);
  console.log(`${err ? "FAIL" : "ok  "} ${f}`);
  if (err) { bad++; console.log(out.split("\n").slice(-25).join("\n")); }
}
const c0j = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/journal.js")], { encoding: "utf8" });
if (c0j.status !== 0) { bad++; console.log("FAIL syntax journal.js\n" + c0j.stderr); }
const c0s = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/share-card.js")], { encoding: "utf8" });
if (c0s.status !== 0) { bad++; console.log("FAIL syntax share-card.js\n" + c0s.stderr); }
const c0 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/shared.js")], { encoding: "utf8" });
if (c0.status !== 0) { bad++; console.log("FAIL syntax shared.js\n" + c0.stderr); }
const chk = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/animal-room-cards.js")], { encoding: "utf8" });
if (chk.status !== 0) { bad++; console.log("FAIL syntax animal-room-cards.js\n" + chk.stderr); }
const cR = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/reptile-room-card.js")], { encoding: "utf8" });
if (cR.status !== 0) { bad++; console.log("FAIL syntax reptile-room-card.js\n" + cR.stderr); }
const c1 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/enclosure-chart-card.js")], { encoding: "utf8" });
if (c1.status !== 0) { bad++; console.log("FAIL syntax enclosure-chart-card.js\n" + c1.stderr); }
if (require("fs").existsSync(path.join(__dirname, "../cards/isopod-room-card.js"))) {
  const c2 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/isopod-room-card.js")], { encoding: "utf8" });
  if (c2.status !== 0) { bad++; console.log("FAIL syntax isopod-room-card.js\n" + c2.stderr); }
}
const c3 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/morning-brief-card.js")], { encoding: "utf8" });
if (c3.status !== 0) { bad++; console.log("FAIL syntax morning-brief-card.js\n" + c3.stderr); }
const c4 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/packages-card.js")], { encoding: "utf8" });
if (c4.status !== 0) { bad++; console.log("FAIL syntax packages-card.js\n" + c4.stderr); }
const c5 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/ask-box-card.js")], { encoding: "utf8" });
if (c5.status !== 0) { bad++; console.log("FAIL syntax ask-box-card.js\n" + c5.stderr); }
const c6 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/budget-card.js")], { encoding: "utf8" });
if (c6.status !== 0) { bad++; console.log("FAIL syntax budget-card.js\n" + c6.stderr); }
const c7 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/home-card.js")], { encoding: "utf8" });
if (c7.status !== 0) { bad++; console.log("FAIL syntax home-card.js\n" + c7.stderr); }
const c8 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/agenda-card.js")], { encoding: "utf8" });
if (c8.status !== 0) { bad++; console.log("FAIL syntax agenda-card.js\n" + c8.stderr); }
const c9 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/room-sensors-card.js")], { encoding: "utf8" });
if (c9.status !== 0) { bad++; console.log("FAIL syntax room-sensors-card.js\n" + c9.stderr); }
const c10 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/wildlife-log-card.js")], { encoding: "utf8" });
if (c10.status !== 0) { bad++; console.log("FAIL syntax wildlife-log-card.js\n" + c10.stderr); }
const c10b = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/hall-log-card.js")], { encoding: "utf8" });
if (c10b.status !== 0) { bad++; console.log("FAIL syntax hall-log-card.js\n" + c10b.stderr); }
const c11 = spawnSync(process.execPath, ["--check", path.join(__dirname, "../cards/camera-visits-card.js")], { encoding: "utf8" });
if (c11.status !== 0) { bad++; console.log("FAIL syntax camera-visits-card.js\n" + c11.stderr); }
const b = spawnSync(process.execPath, ["--check", path.join(__dirname, "../dist/ha-animal-room-cards.js")], { encoding: "utf8" });
if (b.status !== 0) { bad++; console.log("FAIL syntax dist bundle\n" + b.stderr); }
process.exit(bad ? 1 : 0);
