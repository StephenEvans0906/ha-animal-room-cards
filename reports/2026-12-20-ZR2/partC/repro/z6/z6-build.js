// Z6 part 1: which build.json shapes unlock Pro (fail closed), driven through the real app shell.
// Run: REPO=<checkout> node z6-build.js
const L = require("./lib.js");
const { boot, check, tick, J } = L;

const SHAPES = [
  ["no build.json (read fails)", "throw", false],
  ["build.json not JSON (truncated)", { raw: '{"number": 85, "commit": "6c8e' }, false],
  ["build.json empty file", { raw: "" }, false],
  ["build.json is null", { raw: "null" }, false],
  ['store "unknown"', { store: "unknown" }, false],
  ["test build (GitHub apk.yml shape)", { number: 85, commit: "6c8ebce", date: "2026-12-19" }, true],
  ["Play, proForAll false", { number: 9, commit: "6c8ebce", date: "2026-12-19", store: "play", proForAll: false }, false],
  ["Play, proForAll true", { number: 9, commit: "6c8ebce", date: "2026-12-19", store: "play", proForAll: true }, true],
  ["Play, proForAll missing", { number: 9, commit: "6c8ebce", date: "2026-12-19", store: "play" }, false],
  ["Play, proForAll null", { store: "play", proForAll: null }, false],
  ["Play, proForAll 0", { store: "play", proForAll: 0 }, false],
  ['Play, proForAll "" (empty string)', { store: "play", proForAll: "" }, false],
  // garbage: what does a non-boolean do? A fail-closed check would unlock only on the boolean true
  ['Play, proForAll "false" (string)', { store: "play", proForAll: "false" }, false],
  ['Play, proForAll "no"', { store: "play", proForAll: "no" }, false],
  ["Play, proForAll 1", { store: "play", proForAll: 1 }, false],
  ["Play, proForAll {} (object)", { store: "play", proForAll: {} }, false],
  ['Play, proForAll "true" (string)', { store: "play", proForAll: "true" }, false],
  // store spelled differently: these are treated as a test build (Pro + GitHub update check)
  ['store "Play" (capital P), proForAll false', { store: "Play", proForAll: false }, false],
  ['store " play" (space), proForAll false', { store: " play", proForAll: false }, false],
  ["build.json is [] (array)", { raw: "[]" }, false],
  ["build.json is {} (no fields)", { raw: "{}" }, false],
];

(async () => {
  const rows = [];
  for (const [name, build, want] of SHAPES) {
    const h = await boot({}, { build });
    const P = h.w.SiphonPro, upd = h.fetched.filter((u) => u !== "build.json");
    const st = h.at("prostatus"), preview = h.shown("propreview");
    rows.push({ name, active: P.active, reason: P.reason, status: st, preview, updateCheck: upd.length > 0 });
    check(`build shape: ${name} → Pro ${want ? "on" : "off"}`, P.active === want, `active=${P.active} reason="${P.reason}" status="${st}" previewButton=${preview} updateCheckFetch=${upd.length > 0}`);
    h.w.close();
  }
  // Preview Free on a test build
  {
    const h = await boot({}, { build: { number: 85, commit: "6c8ebce", date: "2026-12-19" }, previewFree: true });
    check("test build + Preview Free → Pro off", h.w.SiphonPro.active === false && h.w.SiphonPro.reason === "test", `status="${h.at("prostatus")}" button="${h.at("propreview")}"`);
    h.w.close();
  }
  // Preview Free saved on a Play build (e.g. left over from a test build of the same app id): ignored, and the button hidden
  {
    const h = await boot({}, { build: { store: "play", proForAll: true }, previewFree: true });
    check("Play proForAll true + leftover Preview Free pref → still Pro, no preview button", h.w.SiphonPro.active === true && !h.shown("propreview"), `status="${h.at("prostatus")}"`);
    h.w.close();
  }
  // before build.json is read: Pro is off (a slow read)
  {
    const h = await boot({}, { build: { number: 85 }, wait: 50, buildDelay: 400 });
    // build.json takes 400 ms to read
    const before = h.w.SiphonPro.active;
    await tick(600);
    check("before build.json is read: Pro off; after: test build Pro on", before === false && h.w.SiphonPro.active === true, `before=${before} after=${h.w.SiphonPro.active}`);
    h.w.close();
  }
  require("fs").writeFileSync(require("path").join(__dirname, "..", "..", "out", "z6-build-table.json"), J(rows, null, 1));
  const bad = L.results.filter((r) => !r.ok);
  console.log(`\n${L.results.length - bad.length}/${L.results.length} passed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
