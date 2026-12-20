// Z5: the Android manifest and build config, read from the repo (no Gradle, no Android SDK, no plugin sources here).
// Prints each check with what it found. Run: REPO=<checkout> node z5-android-config.js
const fs = require("fs"), path = require("path");
const ROOT = process.env.REPO || "/root/w/zr2wC";
const A = (p) => path.join(ROOT, "app", p);
const rd = (p) => { try { return fs.readFileSync(A(p), "utf8"); } catch (e) { return null; } };
const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const man = rd("android/app/src/main/AndroidManifest.xml");
const gradle = rd("android/app/build.gradle"), vars = rd("android/variables.gradle"), top = rd("android/build.gradle");
const capb = rd("android/app/capacitor.build.gradle"), caps = rd("android/capacitor.settings.gradle");
const pkg = JSON.parse(rd("package.json")), conf = JSON.parse(rd("capacitor.config.json"));
const xml = (f) => rd(`android/app/src/main/res/xml/${f}`);
const attr = (tag, name) => { const m = new RegExp(`${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const appTag = /<application[\s\S]*?>/.exec(man)[0];
say("Commit:", require("child_process").execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim());
say("\n-- Permissions (app manifest) --");
for (const m of man.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)) say("  ", m[1]);
say("   plugins in app/package.json (their own manifests merge in; their sources aren't in this checkout):", Object.keys(pkg.dependencies).filter((k) => !/core|android$/.test(k)).join(", "));
say("\n-- Backup --");
say("   allowBackup:", attr(appTag, "android:allowBackup"), "· fullBackupContent:", attr(appTag, "android:fullBackupContent"), "· dataExtractionRules:", attr(appTag, "android:dataExtractionRules"));
for (const f of ["backup_rules.xml", "data_extraction_rules.xml"]) { const x = xml(f); say(`   ${f}:`, x ? [...x.matchAll(/<(include|exclude) domain="([^"]+)" path="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}:${m[3]}`).join(", ") : "MISSING"); }
const dx = xml("data_extraction_rules.xml") || "";
say("   excluded domains:", [...new Set([...dx.matchAll(/domain="([^"]+)"/g)].map((m) => m[1]))].join(", "), "(sharedpref, where the secure-storage plugin keeps its encrypted copy, is not excluded; database/root, where the WebView keeps IndexedDB photos and localStorage, are backed up)");
say("\n-- Components --");
for (const m of man.matchAll(/<(activity|service|receiver|provider)\b([\s\S]*?)(\/>|>)/g)) say(`   ${m[1]} ${attr(m[2], "android:name")} exported=${attr(m[2], "android:exported")}${attr(m[2], "android:launchMode") ? ` launchMode=${attr(m[2], "android:launchMode")}` : ""}${attr(m[2], "android:grantUriPermissions") ? ` grantUriPermissions=${attr(m[2], "android:grantUriPermissions")}` : ""}`);
for (const m of man.matchAll(/<data\s+([^>]*)\/>/g)) say("   deep link:", m[1].replace(/\s+/g, " "));
say("   FileProvider paths:", (xml("file_paths.xml") || "").replace(/<!--[\s\S]*?-->/g, "").match(/<(cache|files|external|external-cache|external-files|root)-path[^>]*>/g).join(" "));
say("\n-- Network --");
say("   usesCleartextTraffic:", attr(appTag, "android:usesCleartextTraffic"), "· networkSecurityConfig:", attr(appTag, "android:networkSecurityConfig"), "· capacitor.config android.allowMixedContent:", conf.android && conf.android.allowMixedContent, "· server:", J(conf.server || null), "· loggingBehavior:", conf.loggingBehavior || "(not set: Capacitor's default)");
say("\n-- SDK levels --");
say("   variables.gradle:", (vars.match(/(minSdkVersion|compileSdkVersion|targetSdkVersion)\s*=\s*\d+/g) || []).join(", "));
say("   app/build.gradle sets:", ["minSdkVersion", "compileSdk", "targetSdkVersion", "targetSdk"].map((k) => `${k}${new RegExp(`\\b${k}\\b`).test(gradle) ? " yes" : " NO"}`).join(", "));
say("   Android Gradle Plugin:", (/com\.android\.tools\.build:gradle:([\d.]+)/.exec(top) || [])[1]);
say("   manifest <uses-sdk>:", /<uses-sdk/.test(man) ? "present" : "none (comes from Gradle)");
say("\n-- Release build --");
say("   release minifyEnabled:", /release\s*\{[\s\S]*?minifyEnabled\s+(\w+)/.exec(gradle)[1], "· signed only with the upload key from CI:", /if \(System\.getenv\("UPLOAD_KEYSTORE"\)\) signingConfig signingConfigs\.upload/.test(gradle));
say("   debug key in the repo (test builds only):", fs.existsSync(A("android/app/debug.keystore")), "· google-services.json:", fs.existsSync(A("android/app/google-services.json")));
say("\n-- Generated Capacitor files in the repo (CI regenerates them with `npx cap sync android`) --");
for (const d of Object.keys(pkg.dependencies).filter((k) => !/core|android$/.test(k))) { const id = d.replace(/^@capacitor\//, "capacitor-").replace(/^capacitor-secure-storage-plugin$/, "capacitor-secure-storage-plugin"); say(`   ${d}: capacitor.build.gradle ${capb.includes(`':${id}'`) ? "yes" : "NO"} · capacitor.settings.gradle ${caps.includes(`':${id}'`) ? "yes" : "NO"}`); }
say("\n-- Web page --");
const html = fs.readFileSync(path.join(ROOT, "app/www/index.html"), "utf8");
say("   Content-Security-Policy:", /Content-Security-Policy/i.test(html) ? "set" : "none", "· external scripts/styles:", (html.match(/(src|href)="(https?:)?\/\/[^"]+"/g) || []).join(" ") || "none", "· inline <script> blocks:", (html.match(/<script>/g) || []).length);
function J(x) { return JSON.stringify(x); }
fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "z5-android-config.txt"), out.join("\n") + "\n");
