// test6205: Corkbark's Bluetooth / location permissions (for optional Govee sensors) must not make Play treat any hardware as
// required: bluetooth, bluetooth_le, location and location.gps are declared android:required="false" (Dec 31 2026: Play
// showed 4 required features and 18 devices dropped).
const assert = require("assert"), fs = require("fs"), path = require("path");
const m = fs.readFileSync(path.join(__dirname, "../apps/reptile/android/app/src/main/AndroidManifest.xml"), "utf8");
for (const f of ["bluetooth", "bluetooth_le", "location", "location.gps"]) {
  const re = new RegExp(`<uses-feature android:name="android\\.hardware\\.${f.replace(".", "\\.")}" android:required="false" />`);
  assert.ok(re.test(m), `android.hardware.${f} is optional`);
}
assert.ok(!/android:required="true"/.test(m), "no hardware is required");
console.log("test6205 ok");
