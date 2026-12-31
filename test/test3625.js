// R11 finding 13 (part K 7, 9, 12), Leaflitter's iPhone and its files: the iPhone view passes Settings › Text Size to the
// page as Siphon's does (the same steps, 88-150%); scripts/ios.js checks that the iPhone-only switch was applied (it throws
// on a pbxproj still allowing iPad); Cormorant Garamond is bundled with its license, the build copies it into www, and
// index.html loads it with @font-face (no font from the internet).
const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const { check, done, read, ROOT } = require("./iso-boot.js");
const sw = read("apps/isopod/native/ios/CapacitorView.swift"), sip = read("app/ios/App/App/CapacitorView.swift");
const steps = (s) => (s.match(/case [^:]+: return \d+/g) || []).join("|");
check(/webkitTextSizeAdjust='\\\(textPercent\(\)\)%'/.test(sw) && /UIContentSizeCategory\.didChangeNotification/.test(sw) && /observe\(\\\.isLoading\)/.test(sw), "the iPhone view sets the page's text size on load and on a change");
check(steps(sw) && steps(sw) === steps(sip), `with Siphon's steps (${steps(sw).split("|").length} of them, up to 150%)`);
check(/return 150/.test(sw), "up to 150%");
// ios.js: the device family from store/ipad.json through scripts/ipad-family.js (test5600), then a check that throws
const ios = read("apps/isopod/scripts/ios.js"), IPAD = require("../scripts/ipad-family.js");
check(/IPAD\.apply\(fs\.readFileSync\(pbx, "utf8"\), IPAD\.ipad\("leaflitter"\)\)/.test(ios) && /if \(!IPAD\.check\(px, IPAD\.ipad\("leaflitter"\)\)\) throw/.test(ios), "ios.js sets TARGETED_DEVICE_FAMILY from store/ipad.json and checks it");
const run = (src, on = false) => { try { const px = IPAD.apply(src, on); if (!IPAD.check(px, on)) throw new Error("not set"); return px; } catch (e) { return "ERR " + e.message; } };
check(run('TARGETED_DEVICE_FAMILY = "1,2";\nTARGETED_DEVICE_FAMILY = "1,2";') === "TARGETED_DEVICE_FAMILY = 1;\nTARGETED_DEVICE_FAMILY = 1;", "the template's \"1,2\" becomes iPhone only while iPad is off");
check(run("TARGETED_DEVICE_FAMILY = 2;") === "TARGETED_DEVICE_FAMILY = 1;" && run('TARGETED_DEVICE_FAMILY = "1,2,3";') === "TARGETED_DEVICE_FAMILY = 1;", "any other spelling is set too");
check(/^ERR/.test(run("nothing here")), "and a project without the setting stops the build");
check(IPAD.ipad("leaflitter") === true, "Leaflitter is on iPad from 1.0.1, after its first App Store approval (store/ipad.json)");
// the font: bundled, licensed, built into www, loaded by index.html
for (const w of ["600", "700"]) { const f = path.join(ROOT, `apps/isopod/src/cormorant-garamond-${w}.woff2`); check(fs.existsSync(f) && fs.readFileSync(f).slice(0, 4).toString() === "wOF2", `cormorant-garamond-${w}.woff2 is bundled (a WOFF2 file)`); }
check(/SIL Open Font License, Version 1\.1/.test(read("apps/isopod/src/cormorant-garamond-OFL.txt")), "with its license (OFL 1.1)");
const html = read("apps/isopod/src/index.html");
check(/@font-face \{ font-family: "Cormorant Garamond";[^}]*font-weight: 600;[^}]*src: url\(cormorant-garamond-600\.woff2\)/.test(html) && /font-weight: 700;[^}]*src: url\(cormorant-garamond-700\.woff2\)/.test(html), "index.html loads both weights with @font-face");
check(!/fonts\.googleapis|fonts\.gstatic/.test(html), "and nothing from the internet");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "iso3625-"));
const r = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: out } });
check(r.status === 0 && ["cormorant-garamond-600.woff2", "cormorant-garamond-700.woff2", "cormorant-garamond-OFL.txt"].every((f) => fs.existsSync(path.join(out, f))), "the build copies the font and its license into www");
fs.rmSync(out, { recursive: true, force: true });
done("test3625");
