#!/usr/bin/env bash
# Builds the test-only Siphon Widget Host APK with the Android SDK's own tools (no Gradle): aapt2, javac, d8, apksigner.
# Usage: scripts/emulator/widget-host/build.sh OUT.apk      (needs ANDROID_HOME or ANDROID_SDK_ROOT, and a JDK)
set -euo pipefail
OUT="$(realpath -m "${1:-widget-host.apk}")"
HERE="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
BT="$(ls -d "$SDK"/build-tools/*/ | sort -V | tail -1)"
JAR="$(ls -d "$SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1)"
[ -f "$JAR" ] || { echo "no platforms/android-*/android.jar in $SDK"; exit 1; }
echo "build-tools: $BT"; echo "android.jar: $JAR"
W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
mkdir -p "$W/classes" "$W/dex"
"$BT/aapt2" link -o "$W/base.apk" -I "$JAR" --manifest "$HERE/AndroidManifest.xml" --min-sdk-version 26 --target-sdk-version 33 --version-code 1 --version-name 1.0
javac -nowarn --release 11 -cp "$JAR" -d "$W/classes" $(find "$HERE/src" -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$W/dex" $(find "$W/classes" -name '*.class')
cp "$W/base.apk" "$W/unsigned.apk"
(cd "$W/dex" && zip -q -j "$W/unsigned.apk" classes.dex)
"$BT/zipalign" -f 4 "$W/unsigned.apk" "$W/aligned.apk"
keytool -genkeypair -keystore "$W/k.jks" -storepass android -keypass android -alias host -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Siphon Widget Host Test" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$W/k.jks" --ks-pass pass:android --key-pass pass:android --out "$OUT" "$W/aligned.apk"
echo "built $OUT ($(stat -c %s "$OUT") bytes)"
