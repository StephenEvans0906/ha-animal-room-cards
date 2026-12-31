// test5411: Corkbark and Leaflitter iPhone 1.0.1 (scripts/roomapp-ios/submit.js <app> --version=1.0.1
// --shots=store/ios-<app>/screenshots-v2) against the pretend App Store Connect (test/asc-mock.js). The dry run only reads.
// --apply creates 1.0.1 (always released by itself after approval, though the live 1.0 was MANUAL), puts What's New from store/ios-<app>/release-1.0.1.md on
// 1.0.1's own en-US localization, then on that localization replaces the 6.9" and 6.5" iPhone sets and, with iPad on in
// store/ipad.json, the 13" iPad set, with the repo's PNGs in their numbered order and their MD5 checksums; it waits for
// Apple to process them, and only then puts the newest 5000+ build on and submits. The live version's localization and
// screenshots are never written. A live or in-review version is refused before any write, a folder of the other app is
// refused, and without --shots the screenshot requests aren't on the list at all. The workflow passes the inputs through.
const assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const M = require("./asc-mock.js");
const S = require("../scripts/roomapp-ios/submit.js");
const Shots = require("../scripts/roomapp-ios/shots.js");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const md5 = (f) => crypto.createHash("md5").update(fs.readFileSync(f)).digest("hex");
const IDS = { corkbark: ["6853262620", "app.onemoretank.reptiles"], leaflitter: ["6853262657", "app.onemoretank.isopods"] };
const ok = { gate: () => ({ ok: true, lines: [] }) }; // (the notes gate itself: test5405 and notes-check.js)

// the live 1.0 with its own localization and old screenshots, the three products approved, a processed 1.0.1 build
function world(app, { liveState = "READY_FOR_SALE", extra = [] } = {}) {
  const st = M.state(...IDS[app]);
  st.versions = [{ type: "appStoreVersions", id: "v-live", attributes: { platform: "IOS", versionString: "1.0", appVersionState: liveState, releaseType: "MANUAL" } }, ...extra];
  st.verLocs = [{ type: "appStoreVersionLocalizations", id: "vl-live", ver: "v-live", attributes: { locale: "en-US", whatsNew: null, description: "the 1.0 description" } }];
  for (const [type, n] of [["APP_IPHONE_67", 3], ["APP_IPHONE_65", 2]]) {
    st.sets.push({ type: "appScreenshotSets", id: "live-" + type, loc: "vl-live", attributes: { screenshotDisplayType: type } });
    for (let i = 0; i < n; i++) st.shots.push({ set: "live-" + type, data: { type: "appScreenshots", id: `old-${type}-${i}`, attributes: { fileName: `old${i}.png`, sourceFileChecksum: "0".repeat(32), assetDeliveryState: { state: "COMPLETE" } } } });
  }
  st.builds = [{ type: "builds", id: "b-new", attributes: { version: "5040", uploadedDate: "2027-01-01T10:00", usesNonExemptEncryption: null } }, { type: "builds", id: "b-gh", attributes: { version: "12", uploadedDate: "2026-12-20T00:00" } }];
  const P = S.PRODUCTS[app];
  st.iaps = [{ type: "inAppPurchases", id: "iap1", attributes: { productId: P[0], state: "APPROVED" } }];
  st.groups = [{ id: "g1", subs: [{ type: "subscriptions", id: "s1", attributes: { productId: P[1], state: "APPROVED" } }, { type: "subscriptions", id: "s2", attributes: { productId: P[2], state: "APPROVED" } }] }];
  st.process = true;
  return st;
}
const writes = (api) => api.calls.filter((c) => c.method !== "GET");
const files = (app, size) => Shots.list(path.join(ROOT, `store/ios-${app}/screenshots-v2`, size));

(async () => {
  // 0. each app submits its project's version; iPad is on for both, so the 13" set goes too
  assert.deepStrictEqual(S.VERSIONS, { corkbark: "1.0.1", leaflitter: "1.0.1" });
  for (const app of ["corkbark", "leaflitter"]) assert.deepStrictEqual(Object.keys(Shots.sizes(app)), ["6.9", "6.5", "ipad-13"], app + ": iPhone and iPad sets");

  for (const app of ["corkbark", "leaflitter"]) {
    const shots = `store/ios-${app}/screenshots-v2`, wn = require("../scripts/ios-submit-siphon.js").notes(read(`store/ios-${app}/release-1.0.1.md`)).whatsNew;
    for (const size of ["6.9", "6.5", "ipad-13"]) assert.ok(files(app, size).length >= 3 && files(app, size).length <= 10, `${app} ${size}: the v2 set is in the repo`);

    // 1. the dry run only reads, and says what it would do
    let st = world(app), api = M.mock(st), out = [];
    const r = await S.run({ app, shots, fetch: api.fetch, token: () => "t", log: (s) => out.push(s), ...ok, wait: async () => {} });
    assert.deepStrictEqual(writes(api), [], app + ": the dry run writes nothing");
    assert.ok(!api.calls.some((c) => !c.path), app + ": no upload in a dry run");
    assert.ok(r.steps[0].startsWith("create version 1.0.1 (iOS, release AFTER_APPROVAL)"), r.steps[0]);
    for (const size of ["6.9", "6.5", "ipad-13"]) assert.ok(r.steps.some((x) => x.startsWith(`replace the ${size}" screenshots`)), `${app}: the plan replaces ${size}`);
    assert.ok(out.some((l) => /Would: put build 5040 on version 1\.0\.1/.test(l)), out.join("\n"));

    // 2. --apply: version, What's New, the three sets on 1.0.1's own localization, then the build and the submission
    st = world(app); api = M.mock(st); out = [];
    let waited = 0;
    await S.run({ app, shots, apply: true, fetch: api.fetch, token: () => "t", log: (s) => out.push(s), ...ok, wait: async () => { waited++; } });
    const v = st.versions.find((x) => x.attributes.versionString === "1.0.1");
    assert.ok(v && v.attributes.releaseType === "AFTER_APPROVAL", app + ": 1.0.1 made, released by itself after approval");
    const loc = st.verLocs.find((l) => l.ver === v.id);
    assert.strictEqual(loc.attributes.whatsNew, wn, app + ": What's New from the release notes");
    assert.ok(wn.length > 200 && [...wn].length <= 4000, app + ": What's New under Apple's 4,000");
    const live = st.verLocs.find((l) => l.id === "vl-live");
    assert.strictEqual(live.attributes.whatsNew, null, app + ": the live version's localization is untouched");
    for (const [size, type] of [["6.9", "APP_IPHONE_67"], ["6.5", "APP_IPHONE_65"], ["ipad-13", "APP_IPAD_PRO_3GEN_129"]]) {
      const set = st.sets.find((x) => x.loc === loc.id && x.attributes.screenshotDisplayType === type);
      assert.ok(set, `${app} ${size}: a set on 1.0.1's localization`);
      const got = st.shots.filter((x) => x.set === set.id).map((x) => x.data.attributes);
      const want = files(app, size);
      assert.deepStrictEqual(got.map((x) => x.fileName), want.map((f) => path.basename(f)), `${app} ${size}: the repo's files in order`);
      assert.deepStrictEqual(got.map((x) => x.sourceFileChecksum), want.map(md5), `${app} ${size}: with their checksums`);
    }
    for (const type of ["APP_IPHONE_67", "APP_IPHONE_65"]) assert.strictEqual(st.shots.filter((x) => x.set === "live-" + type).length, type === "APP_IPHONE_67" ? 3 : 2, app + ": the live version's screenshots stay");
    assert.ok(!writes(api).some((c) => /vl-live|live-APP|old-APP/.test(c.path + JSON.stringify(c.body || {}))), app + ": nothing written to the live version");
    const W = writes(api).map((c) => c.method + " " + c.path);
    const lastShot = W.map((x, i) => (/appScreenshots/.test(x) ? i : -1)).reduce((a, b) => Math.max(a, b));
    assert.ok(W.indexOf("POST appStoreVersions") === 0, app + ": the version is made first");
    assert.ok(W.indexOf("PATCH appStoreVersions/" + v.id + "/relationships/build") > lastShot && W.indexOf("POST reviewSubmissions") > lastShot, app + ": build and submission after the screenshots");
    assert.strictEqual(st.onBuild[v.id].id, "b-new", app + ": the 5000+ build, never the old one");
    assert.strictEqual(st.builds[0].attributes.usesNonExemptEncryption, false, app + ": export compliance answered");
    assert.ok(!W.some((x) => /inAppPurchaseSubmissions|subscriptionSubmissions/.test(x)), app + ": approved products aren't sent again");
    assert.strictEqual(st.submissions[0].attributes.state, "WAITING_FOR_REVIEW", app + ": submitted");
    const uploads = api.calls.filter((c) => !c.path);
    assert.ok(uploads.length === 2 * (files(app, "6.9").length + files(app, "6.5").length + files(app, "ipad-13").length) && uploads.every((c) => !c.auth), app + ": every part uploaded, with no token");
    assert.ok(waited >= 0 && !out.some((l) => /KEY_P8|PRIVATE KEY|Bearer/.test(l)), app + ": no key or token printed");
  }

  // 3. refusals, before any write
  const refuse = async (st, opts, re, why) => { const api = M.mock(st); await assert.rejects(S.run({ app: "corkbark", fetch: api.fetch, token: () => "t", log: () => {}, ...ok, wait: async () => {}, ...opts }), re, why); assert.deepStrictEqual(writes(api), [], why + ": no write"); };
  await refuse(world("corkbark", { extra: [{ type: "appStoreVersions", id: "v-101", attributes: { versionString: "1.0.1", appVersionState: "READY_FOR_SALE" } }] }), { shots: "store/ios-corkbark/screenshots-v2", apply: true }, /refused: version 1\.0\.1 is READY_FOR_SALE: its screenshots can't be changed/, "a live 1.0.1");
  await refuse(world("corkbark", { extra: [{ type: "appStoreVersions", id: "v-101", attributes: { versionString: "1.0.1", appVersionState: "IN_REVIEW" } }] }), { shots: "store/ios-corkbark/screenshots-v2", apply: true }, /IN_REVIEW/, "1.0.1 in review");
  await refuse(world("corkbark", { liveState: "WAITING_FOR_REVIEW" }), { apply: true }, /refused: version 1\.0 is WAITING_FOR_REVIEW/, "another version waiting");
  await refuse(world("corkbark"), { shots: "store/ios-leaflitter/screenshots-v2", apply: true }, /must be in store\/ios-corkbark\//, "the other app's pictures");
  await refuse(world("corkbark"), { shots: "../outside", apply: true }, /a folder in the repo/, "a folder outside the repo");
  await refuse(world("corkbark"), { apply: true, gate: () => ({ ok: false, lines: ["notes-check corkbark ios 1.0.1: FAILED"] }) }, /refused: the release notes/, "the notes gate");
  await refuse(world("corkbark"), { shots: "store/ios-corkbark/screenshots-v2", version: "1.0", apply: true }, /--shots is for a version after 1\.0/, "1.0's pictures came from listing.js");

  // 4. without --shots: What's New and the submission, and no screenshot request is even allowed
  const st4 = world("leaflitter"), api4 = M.mock(st4);
  await S.run({ app: "leaflitter", apply: true, fetch: api4.fetch, token: () => "t", log: () => {}, ...ok, wait: async () => {} });
  assert.ok(!api4.calls.some((c) => /appScreenshot/.test(c.path || "")), "no screenshot request without --shots");
  const c = S.client({ fetch: api4.fetch, token: () => "t", appId: "6853262657", allowed: S.ALLOWED.concat(S.VERSION_ALLOWED) });
  await assert.rejects(c.call("DELETE", "v1/appScreenshots/x"), /isn't one of/);
  await assert.rejects(c.call("GET", "v1/appStoreVersionLocalizations/x/appScreenshotSets"), /isn't one of/);
  assert.ok(st4.verLocs.some((l) => l.ver !== "v-live" && l.attributes.whatsNew), "What's New set without --shots too");

  // 5. a build still processing: not ready (exit 2), nothing written
  const st5 = world("corkbark"); st5.builds = [];
  const api5 = M.mock(st5);
  await assert.rejects(S.run({ app: "corkbark", apply: true, fetch: api5.fetch, token: () => "t", log: () => {}, ...ok }), (e) => e instanceof S.NotReady);
  assert.deepStrictEqual(writes(api5), [], "not ready: no write");

  // 6. the workflow: version and screenshots inputs, a dry run by default, the gate on that version
  const yml = read(".github/workflows/roomapps-submit.yml");
  assert.ok(/screenshots:\s*\n\s*description:[^\n]*screenshots-v2[^\n]*\n\s*type: boolean\s*\n\s*default: false/.test(yml), "a screenshots input, off by default");
  assert.ok(/version:\s*\n\s*description:[^\n]*\n\s*required: true\s*\n\s*default: "1\.0\.1"/.test(yml), "a version input, 1.0.1 by default");
  assert.ok(/dry_run:\s*\n\s*description:[^\n]*\n\s*type: boolean\s*\n\s*default: true/.test(yml), "a dry run by default");
  assert.ok(yml.includes('node scripts/notes-check.js "$APP" ios --version "$VERSION"'), "the gate checks the version asked for");
  assert.ok(yml.includes('$([ "$SHOTS" = "true" ] && echo "--shots=store/ios-$APP/screenshots-v2")') && yml.includes('"--version=$VERSION"'), "the inputs reach submit.js");
  assert.ok(/node test\/test5411\.js/.test(yml), "the workflow runs this test first");
  console.log("ok test5411");
})().catch((e) => { console.error(e); process.exit(1); });
