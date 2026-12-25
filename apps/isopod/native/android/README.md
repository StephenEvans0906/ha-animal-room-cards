# Isopod Grove: Android overlay

`android/` is generated in CI (`npx cap add android`), then `scripts/android.js` copies these files in:

- `java/*.java` go to `android/app/src/main/java/<appId as a path>/` (`__PKG__` becomes the appId from app.config.json).
- `res/**` goes to `android/app/src/main/res/` (`__BG__` becomes colors.bg without the `#`).

The script also patches build.gradle (test key, `.test` suffix, VERSION_CODE), variables.gradle (SDK levels from
Siphon's), AndroidManifest.xml (the IsoWidget receiver) and the app labels (testName for debug builds).
