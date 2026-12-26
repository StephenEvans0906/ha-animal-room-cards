// Runs every card test in a fake browser (jsdom) and fails on any JS error.
const { spawnSync, execFile } = require("child_process");
const path = require("path");
let bad = 0;
const tests = ["test2", "test3", "test4", "test5", "test6", "test7", "test8", "test9", "test10", "test11", "test12", "test13", "test14", "test15", "test16", "test17", "test18", "test19", "test20", "test21", "test22", "test23", "test24", "test25", "test26", "test27", "test28", "test29", "test30", "test31", "test32", "test33", "test34", "test35", "test36", "test37", "test38", "test39", "test40", "test41", "test42", "test43", "test44", "test45", "test46", "test47", "test48", "test49", "test50", "test51", "test52", "test53", "test54", "test55", "test56", "test57", "test58", "test59", "test60", "test61", "test62", "test63", "test64", "test65", "test66", "test67", "test68", "test69", "test70", "test71", "test72", "test73", "test74", "test75", "test76", "test77", "test78", "test79", "test80", "test81", "test82", "test83", "test84", "test85", "test86", "test87", "test88", "test89", "test90", "test91", "test92", "test93", "test94", "test95", "test96", "test97", "test98", "test99", "test100", "test101", "test102", "test103", "test104", "test105", "test106", "test107", "test108", "test109", "test110", "test111", "test112", "test113", "test114", "test115", "test116", "test117", "test118", "test119", "test120", "test121", "test122", "test123", "test124", "test310", "test311", "test312", "test160", "test161", "test140", "test141", "test142", "test143", "test144", "test145", "test146", "test150", "test151", "test152", "test153", "test170", "test171", "test172", "test180", "test181", "test182", "test183", "test184", "test185", "test186", "test187", "test188", "test189", "test200", "test201", "test202", "test203", "test204", "test205", "test206", "test207", "test208", "test209", "test210", "test211", "test250", "test251", "test252", "test253", "test260", "test262", "test254", "test255", "test256", "test257", "test258", "test259", "test261", "test350", "test351", "test352", "test353", "test300", "test301", "test302", "test303", "test304", "test305", "test330", "test331", "test332", "test333", "test334", "test335", "test336", "test337", "test320", "test321", "test400", "test401", "test402", "test403", "test404", "test405", "test406", "test407", "test408", "test409", "test420", "test421", "test410", "test411", "test412", "test430", "test431", "test432", "test500", "test502", "test503", "test450", "test451", "test452", "test453", "test454", "test455", "test456", "test470", "test471", "test472", "test473", "test505", "test490", "test491", "test492", "test493", "test494", "test495", "test496", "test497", "test480", "test481", "test482", "test483", "test484", "test485", "test510", "test511", "test512", "test513", "test514", "test515", "test516", "test517", "test518", "test519", "test520", "test521", "test522", "test523", "test621", "test620", "test640", "test720", "test700", "test760", "test750", "test751", "test730", "test731", "test732", "test710", "test711", "test835", "test780", "test781", "test782", "test783", "test784", "test785", "test820", "test821", "test822", "test770", "test771", "test772", "test773", "test800", "test801", "test790", "test890", "test891", "test892", "test860", "test861", "test870", "test871", "test872", "test880", "test881", "test850", "test851", "test852", "test641", "test642", "test643", "test644", "test645", "test646", "test1080", "test1081", "test1090", "test1091", "test900", "test901", "test902", "test903", "test904", "test905", "test906", "test907", "test908", "test1000", "test1001", "test1002", "test1003", "test1020", "test1021", "test1022", "test1023", "test1024", "test950", "test951", "test952", "test953", "test954", "test955", "test956", "test957", "test958", "test959", "test960", "test961", "test1040", "test1041", "test1042", "test1043", "test1060", "test1061", "test1062", "test1250", "test1251", "test1120", "test1121", "test1100", "test1101", "test1102", "test1180", "test1181", "test1182", "test1183", "test1200", "test1201", "test1202", "test1240", "test1241", "test1140", "test1141", "test1160", "test1161", "test1162", "test1310", "test1280", "test1281", "test1290", "test1291", "test1292", "test1293", "test1294", "test1295", "test1298", "test1299", "test1300", "test1301", "test1302", "test1304", "test1305", "test1306", "test1103", "test1104", "test1311", "test1370", "test1371", "test1372", "test1373", "test1374", "test1375", "test1260", "test1261", "test1262", "test1263", "test1264", "test1380", "test1381", "test1382", "test1383", "test1384", "test1385", "test1320", "test1321", "test1322", "test1323", "test1122", "test1123", "test1124", "test1340", "test1341", "test1342", "test1386", "test1387", "test1350", "test1351", "test1352", "test1353", "test1354", "test1410", "test1411", "test1412", "test1413", "test1414", "test1415", "test1416", "test1440", "test1441", "test1442", "test1443", "test1444", "test1445", "test1446", "test1447", "test1430", "test1431", "test1432", "test1433", "test1434", "test1435", "test1436", "test1437", "test1400", "test1401", "test1402", "test1403", "test1404", "test1405", "test1420", "test1421", "test1422", "test1423", "test1424", "test1425", "test1426", "test1265", "test1266", "test1267", "test1343", "test1360", "test1361", "test1362", "test1363", "test1364", "test1365", "test1366", "test1367", "test1368", "test1369", "test1330", "test1331", "test1332", "test1333", "test1334", "test1335", "test1336", "test1337", "test1338", "test1339", "test1450", "test1451", "test1452", "test1453", "test1454", "test1455", "test1456", "test1457", "test1390", "test1500", "test1501", "test1163", "test1164", "test1165", "test1166", "test1167", "test1750", "test1751", "test1700", "test1600", "test1800", "test1801", "test1802", "test1803", "test1804", "test1900", "test1901", "test1903", "test1904", "test1850", "test1851", "test1852", "test1930", "test1931", "test1932", "test1933", "test2060", "test2061", "test2066", "test2070", "test2072", "test2020", "test2021", "test2022", "test2023", "test2080", "test2081", "test2085", "test2086", "test2000", "test2001", "test2002", "test2100", "test2101", "test2105", "test2106", "test2110", "test2111", "test2200", "test2040", "test2041", "test2042", "test2043", "test2050", "test2051", "test2120", "test2121", "test2125", "test2130", "test2132", "test2220", "test2221", "test2222", "test2223", "test2224", "test2240", "test2241", "test2242", "test2140", "test2141", "test2142", "test2143", "test2144", "test2145", "test2146", "test2147", "test2420", "test2440", "test2300", "test2301", "test2302", "test2303", "test2304", "test2305", "test2550", "test2551", "test2552", "test2553", "test2554", "test2555"];
// Several tests at once (each is its own process): 4 on GitHub, 2 elsewhere so a home server stays usable. JOBS=1 runs them in turn.
const jobs = Math.max(1, Number(process.env.JOBS) || (process.env.CI ? 4 : 2));
// A test that fails beside others runs once more by itself at the end: only that result counts, and the log says so.
const again = [];
const runOne = (f, alone) => new Promise((resolve) => {
  execFile(process.execPath, [path.join(__dirname, f + ".js")], { encoding: "utf8", timeout: 180000, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
    const out = (stdout || "") + (stderr || "");
    const err = Boolean(error) || /\b(TypeError|ReferenceError|SyntaxError|Uncaught|is not a function|Cannot read prop)/.test(out);
    if (err && !alone && jobs > 1) { again.push(f); console.log(`...  ${f} failed beside others, will run again alone`); return resolve(); }
    console.log(`${err ? "FAIL" : "ok  "} ${f}${alone ? " (alone)" : ""}`);
    if (err) { bad++; console.log(out.split("\n").slice(-25).join("\n") + (error && error.killed ? "\ntimed out" : "")); }
    resolve();
  });
});
const runAll = async () => { const queue = [...tests]; await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) await runOne(queue.shift()); })); for (const f of again) await runOne(f, true); };
runAll().then(() => {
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
});
