# Isopod Grove app (working name)

A phone app made from the Isopod Grove Home Assistant card: works fully offline, no account. Separate from Siphon
(`app/`), which this folder never changes (test950).

- `app.config.json`: the ONE place for the name, app ID, free-tier limit and feedback address. Rename before the first
  Play upload (an app ID can never change after that).
- `src/`: the app's own code. `isoapp.js` (shell: Store, Pro gate `IsoPro`, backup/restore, share sheet, samples, widget
  data, Android Back), `isolayout.js` (the phone screens the card draws with `layout: "app"`), `isoscripts.js`
  (`isopod_log` = `IsopodLogic.isoLog`, `isopod_add` as script.isopod_add does it, no AI research), `isohass.js` (the
  Home Assistant stand-in, a copy of Siphon's `localhass.js` with the isopod lists).
- `scripts/build.js`: makes `www/` (src + `cards/shared.js`, `cards/isopod-room-card.js`, `app/www/isopodlogic.js`,
  `app/www/store.js`, copied as they are) and `capacitor.config.json`. Env `BUILD_NUMBER`, `ISO_RELEASE=1` for a store build.
- `scripts/android.js` + `native/android/`: the Android project is generated (`cap add android`) and this overlay applied
  (MainActivity with safe-area insets, the Due Today widget, icon, test-build name and signing).
- CI: `.github/workflows/isopod-apk.yml` builds the debug APK and an emulator start check on pushes to
  `claude/app-isopod`; newest APK: https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/isopod-latest/isopod-grove.apk
- Tests: test950-954 (`test/iso-boot.js` boots the app in jsdom). Screenshots: `docs/design/isopod-app/capture.js`.

Local preview: `node apps/isopod/scripts/build.js`, then open `apps/isopod/www/index.html` in a browser (data in
localStorage, preview only).
