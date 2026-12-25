# Leaflitter (the Isopod app)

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
  `claude/app-isopod`; newest APK: https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/isopod-latest/leaflitter.apk
- Species guide: `src/isoguide-data.js` (82 species and morphs; morphs inherit their species' care; sources in
  `docs/isopod-guide-sources.md`) and `src/isoguide.js` (`ARC.ISOGUIDE`: search, "is this the right species?" matching,
  care card and care targets, and the screens the card asks for only with `layout: "app"`). The data loads the first time
  the Add form, a colony or the guide needs it. Linking a colony saves `guide`, `tgt` and (when it has no care card of its
  own) `care`; backups carry them as they are. Tests: test1060-1062.
- Charts, money and sharing: `src/isocharts.js` (`ARC.ISOCHARTS`): Colony Size step chart on a colony page (in place of the
  card's small line; the dashboard keeps its own), Could Split Soon, Room Over Time (Colonies), Breeder Money (Money) and
  Share Colony (Square / Story image, photo whole). Adds an optional Bin Size to the colony (`binSize` on the bin record: Edit, colony page, Share Colony;
  carried by backups and the sync like any field). Share's layout and Show Count are kept on the phone per colony.
  Tests: test1350-1355. Screenshots: `docs/design/leaflitter-charts-share/capture.js`.
- Tests: test950-954 (`test/iso-boot.js` boots the app in jsdom). Screenshots: `docs/design/isopod-app/capture.js`.

Local preview: `node apps/isopod/scripts/build.js`, then open `apps/isopod/www/index.html` in a browser (data in
localStorage, preview only).
