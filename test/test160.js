// Emulator check wiring (test160): what scripts/emulator/device_check.py taps and waits for must still be in the app,
// so a renamed button breaks this fast test instead of a 15-minute emulator run. Also: the restore file is a valid,
// made-up Siphon backup; the widget host binds this app's widget; the workflow runs the script with its files, keeps
// its artifacts and caches the emulator; scripts/store-shots.js can be required without running and frames device shots.
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

const py = read("scripts/emulator/device_check.py");
const appText = read("app/www/index.html") + read("app/www/app.js") + read("cards/animal-room-cards.js") + read("app/www/fishlogic.js") + read("cards/applayout.js"); // (applayout.js: the app's bottom bar screens, Redesign B)
const javaDir = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom";
const widgetText = fs.readdirSync(path.join(ROOT, javaDir)).map((f) => read(`${javaDir}/${f}`)).join("\n") + read("app/android/app/src/main/res/layout/widget_siphon.xml");

// 1. the script is valid Python
const c = spawnSync("python3", ["-m", "py_compile", path.join(ROOT, "scripts/emulator/device_check.py")], { encoding: "utf8" });
assert.strictEqual(c.status, 0, "device_check.py doesn't compile: " + c.stderr);

// 2. every app text the script looks for is still in the app (tap_text / wait_for / toast_wait / exact matches)
const used = new Set();
for (const m of py.matchAll(/(?:tap_text|wait_for|toast_wait|wait_any|find\(\s*(?:screen\(\)|widget_nodes\(\)|nodes)\s*,)\(?\s*\[?\s*"([^"]+)"/g)) used.add(m[1]);
const notApp = new Set(["unfold kept", "30% Water Change", "Welcome To Siphon", "Added Living Room Tank", "siphon-backup", "Show roots", "Downloads", "Living Room Tank", "Emulator Tank", " Due", "Siphon", "Rhythm Tank", "Water Change: Every 6 Days"]); // (Smart Reminders step E: a made-up tank, and a line built in code: checked below) // the picker, made-up names, or partial
const appWords = [...used].filter((s) => !notApp.has(s));
assert.ok(appWords.length >= 14, "fewer app texts found in device_check.py than expected: " + J(appWords));
for (const s of appWords) {
  const inApp = appText.includes(s), inWidget = widgetText.includes(s);
  assert.ok(inApp || inWidget, `device_check.py waits for "${s}", which is no longer in the app or the widget`);
}
function J(x) { return JSON.stringify(x); }
// the toasts and messages it reads are built in code: check their fixed parts
assert.ok(appText.includes("Welcome To ${esc((this._config && this._config.title)") && /title: "Siphon"/.test(read("app/www/app.js")), "\"Welcome To Siphon\" changed");
for (const s of ["summary: `Added ${nm}`", "`✅ ${res.summary}", "✅ Logged: ", "Water Change", "✅ Imported ${plural(c.tanks, \"tank\")}, ${plural(c.log, \"log entry\", \"log entries\")}", "✅ Logged From Widget: ", "Replace Everything", "🐟 Open Siphon"])
  assert.ok(appText.includes(s), "the app no longer says: " + s);
for (const s of ["Tap Again To Log", "Logged · Tap To Undo", "android:text=\"Today\"", "· \" + late + \"d Late"])
  assert.ok(widgetText.includes(s), "the widget no longer says: " + s);
// Smart Reminders (step E, test480-485): the popup line, the phone line and the receiver the script wakes
{
  const hab = read("app/www/habits.js"), man0 = read("app/android/app/src/main/AndroidManifest.xml"), rem = read(`${javaDir}/SiphonReminders.java`);
  assert.ok(hab.includes('`Every ${n} Days`') && hab.includes('task.kind === "wc" ? "Water Change"') && read("cards/animal-room-cards.js").includes("${x.icon} ${nm}: ${esc(H.everyText(x.h.every))}"), "the popup's \"Water Change: Every 6 Days\" line changed");
  assert.ok(hab.includes("${noun(task)} usually ${everySentence(h.every)}, it's been ${h.since}."), "the phone line step E looks for changed");
  assert.ok(py.includes("Rhythm Tank: Water Change usually every 6 days, it's been 8."), "step E looks for the phone line");
  assert.ok(/android:name="\.ReminderReceiver"/.test(man0) && rem.includes('ACTION_ALARM = "app.siphon.tanks.REMINDER_ALARM"') && py.includes("fishroom.ReminderReceiver -a app.siphon.tanks.REMINDER_ALARM"), "the reminder alarm step E sends changed");
  assert.ok(rem.includes('PREFS = "siphon_reminders"') && py.includes("shared_prefs/siphon_reminders.xml"), "where the plan is kept changed");
}
assert.ok(/data-wc="\$\{p\}" aria-label="\$\{p\}% Water Change"/.test(read("cards/animal-room-cards.js")), "the quick 💧 30% Water Change button changed");
assert.ok(/id="firsttank"[^>]*>[^<]*Use The Full Tank Form/.test(read("cards/animal-room-cards.js")), "Use The Full Tank Form changed"); // (the app's guided welcome, test300)

// 3. the backup it restores: a valid Siphon backup the app's own parser takes, made-up names only
const seed = JSON.parse(read("scripts/emulator/seed-backup.json"));
const FishStore = require(path.join(ROOT, "app/www/store.js"));
const parsed = FishStore.parseBackup(JSON.stringify(seed));
assert.ok(parsed && parsed.ok !== false && parsed.lists, "the app refuses seed-backup.json: " + J(parsed && parsed.error));
assert.strictEqual(parsed.lists.tanks.length, 6);
assert.ok(parsed.lists.log.length >= 50, "seed log too short");
const names = seed.lists.tanks.map((t) => t.summary).sort();
assert.deepStrictEqual(names, ["Axolotl Tank", "Bichir Planted", "Blue Crayfish", "Cory Tank", "Guppy Tank", "Planted Community"]); // Stephen's six tanks (store/photos)
const text = JSON.stringify(seed);
assert.ok(!/stephen|evans|@gmail|nabu\.casa|token/i.test(text), "the seed backup holds something that isn't made up");
// the widget check ticks off a water change: the Guppy Tank's is due on Dec 20 (last one 8 days before, every 7)
const guppy = JSON.parse(seed.lists.tanks.find((t) => t.summary === "Guppy Tank").description);
assert.strictEqual(guppy.wcDays, 7);
assert.ok(!/"photos"/.test(text), "the seed backup carries photos (the emulator restores the lists only)");
assert.match(py, /CLOCK = \("1220095826", "2026-12-20"\)/, "the emulator clock and the seed's day moved apart");
assert.match(read("scripts/store-shots.js"), /const NOW = "2026-12-20T10:00:00"/, "store-shots NOW moved: re-run make-seed.js and change CLOCK in device_check.py");

// 4. the widget host: a home screen that binds this app's widget
const man = read("scripts/emulator/widget-host/AndroidManifest.xml"), home = read("scripts/emulator/widget-host/src/app/siphon/widgethost/Home.java");
assert.ok(man.includes("android.intent.category.HOME") && man.includes('package="app.siphon.widgethost"'));
const appId = /applicationId "([^"]+)"/.exec(read("app/android/app/build.gradle"))[1];
assert.ok(home.includes(`startsWith("${appId}")`), "the widget host looks for another app's widget than " + appId);
assert.ok(py.includes('HOST_PKG = "app.siphon.widgethost"') && py.includes("appwidget grantbind --package {HOST_PKG}"));
assert.ok(/dp\(817\)/.test(home) && /VIEW = \{ width: 412, height: Math\.floor/.test(read("scripts/store-shots.js")), "the host's 817 dp box no longer matches the store frame");
const build = read("scripts/emulator/widget-host/build.sh");
for (const t of ["aapt2\" link", "javac", "d8\"", "zipalign\"", "apksigner\" sign"]) assert.ok(build.includes(t), "build.sh misses " + t);
assert.ok(!/\.jks"?\s*$/m.test(spawnSync("git", ["-C", ROOT, "ls-files", "scripts/emulator"], { encoding: "utf8" }).stdout), "a keystore is committed under scripts/emulator");

// 5. the workflow
const wf = read(".github/workflows/emulator.yml");
assert.ok(wf.includes("python3 scripts/emulator/device_check.py --apk new/fish-room.apk --prev prev/fish-room.apk --host widget-host.apk --seed scripts/emulator/seed-backup.json"));
assert.ok(wf.includes("scripts/emulator/widget-host/build.sh"));
assert.ok(/uses: actions\/cache@v4[\s\S]*~\/\.android\/avd/.test(wf), "the emulator isn't cached");
assert.ok(/force-avd-creation: false/.test(wf) && /-no-snapshot-save/.test(wf));
assert.ok(/name: emulator-shots/.test(wf) && /name: store-shot-widget/.test(wf), "artifacts missing");
assert.ok(/DEVICE_SHOTS=emulator-shots node scripts\/store-shots\.js 3/.test(wf) && wf.includes("emulator-shots/raw/3-widget.png"));
for (const m of wf.matchAll(/timeout-minutes: (\d+)/g)) assert.ok(+m[1] <= 30, "a job may run longer than 30 minutes");
assert.ok(!fs.existsSync(path.join(ROOT, "app/scripts/emulator-check.py")), "the old emulator script is back");

// 6. store-shots.js: requiring it runs nothing; device shots are framed like the rest
const shots = require(path.join(ROOT, "scripts/store-shots.js"));
assert.strictEqual(typeof shots.frameHtml, "function");
assert.strictEqual(typeof shots.steps, "function");
assert.ok(shots.SHOTS.some((s) => s.file === "3-widget.png" && s.device && /Home Screen/.test(s.caption)));
assert.strictEqual(shots.SHOTS.length, 8);
assert.ok(py.includes('raw="3-widget.png"'), "the emulator saves the widget shot under another name than store-shots.js reads");
// the store screenshots folder holds exactly the eight shots
const files = fs.readdirSync(path.join(ROOT, "store/screenshots")).filter((f) => f.endsWith(".png")).sort();
assert.deepStrictEqual(files, shots.SHOTS.map((s) => s.file).sort(), "store/screenshots has other files than the eight shots");
// only Stephen's own photos are used, and each tank in the shots has one
for (const [tank, p] of Object.entries(shots.PHOTOS)) { assert.ok(fs.existsSync(path.join(ROOT, "store/photos", p.file)), p.file); assert.ok(names.includes(tank), tank); }
for (const sh of shots.SHOTS) assert.ok(!/\btick/i.test(sh.caption), "a caption says tick (Stephen's wording: log): " + sh.caption);
const html = shots.frameHtml("Log Today's Tasks From Your Home Screen", Buffer.from("x"));
assert.ok(html.includes("Log Today's Tasks From Your Home Screen") && html.includes('class="phone"') && html.includes('class="pill"'));
// the host's 817 dp box at 1080 px wide fills the frame's screen with nothing cut off: 412 x 817 css px
assert.strictEqual(shots.VIEW.width, 412);
assert.ok(Math.abs(shots.VIEW.height - 817) <= 1, "frame screen height changed: " + shots.VIEW.height);

console.log(`test160 ok: ${appWords.length} app texts checked, seed ${parsed.lists.tanks.length} tanks / ${parsed.lists.log.length} log entries`);
