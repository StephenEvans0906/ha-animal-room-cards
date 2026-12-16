#!/usr/bin/env bash
# Makes the Google Play upload key for Siphon and stores it as GitHub Actions secrets, without showing it.
# Needs: Java's keytool, and the GitHub CLI signed in (gh auth login) with access to this repo.
# Run once:  bash scripts/make-upload-key.sh
# Optional:  KEEP_COPY=1 bash scripts/make-upload-key.sh   (also leaves siphon-upload.jks + its password file here)
set -euo pipefail
REPO="StephenEvans0906/ha-animal-room-cards"
command -v keytool >/dev/null || { echo "keytool not found: install a Java JDK first."; exit 1; }
command -v gh >/dev/null || { echo "gh not found: install the GitHub CLI and run 'gh auth login'."; exit 1; }
if gh secret list -R "$REPO" | grep -q '^UPLOAD_KEYSTORE_B64'; then echo "An upload key is already saved in $REPO. Not replacing it."; exit 1; fi
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
PW=$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)
keytool -genkeypair -keystore "$TMP/upload.jks" -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 \
  -validity 10000 -storepass "$PW" -keypass "$PW" -dname "CN=Siphon Upload, O=Siphon" >/dev/null 2>&1
base64 < "$TMP/upload.jks" | tr -d '\n' | gh secret set UPLOAD_KEYSTORE_B64 -R "$REPO"
printf '%s' "$PW" | gh secret set UPLOAD_KEYSTORE_PASSWORD -R "$REPO"
printf 'upload' | gh secret set UPLOAD_KEY_ALIAS -R "$REPO"
if [ "${KEEP_COPY:-}" = "1" ]; then cp "$TMP/upload.jks" ./siphon-upload.jks; printf '%s\n' "$PW" > ./siphon-upload-password.txt; chmod 600 ./siphon-upload*; echo "Kept a copy: siphon-upload.jks and siphon-upload-password.txt (keep them private, never commit them)."; fi
echo "Done: the upload key is saved as GitHub secrets. Now run Actions -> play -> Run workflow."
