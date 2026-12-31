// test5410: Siphon iPhone 1.0.3 with the v2 screenshots (scripts/ios-submit-siphon.js --version=1.0.3
// --shots=store/ios/screenshots-v2) against a pretend App Store Connect. The dry run writes nothing. --apply creates 1.0.3
// (release type as the live 1.0.2), sets What's New, then on 1.0.3's own en-US localization deletes the old 6.9" and 6.5"
// screenshots and uploads the 8 + 8 from the repo in their order with their MD5 checksums, waits for Apple to process
// them, and only then puts the build on and submits. A live, waiting or in-review version is refused with no writes, the
// live version's screenshots are never read or changed, and without --shots the screenshot requests aren't allowed at all.
// iPad is on for Siphon from 1.0.5 (store/ipad.json), so --shots also makes and fills the 13" iPad set (store/ios/screenshots-v2/ipad-13).
// The shared upload code (scripts/roomapp-ios/shots.js) is the one listing.js uses (test3663 covers that side).
const assert = require("assert");
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const S = require("../scripts/ios-submit-siphon.js");
const Shots = require("../scripts/roomapp-ios/shots.js");
const L = require("../scripts/roomapp-ios/listing.js");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const NAMES = ["1-glance.png", "2-today.png", "3-tankmates.png", "4-quick.png", "5-money.png", "6-jobs.png", "7-free.png", "8-share.png"];
const md5 = (f) => crypto.createHash("md5").update(fs.readFileSync(path.join(ROOT, "store/ios/screenshots-v2", f))).digest("hex");
const TEXT = "# Siphon 1.0.3\n\n## What's New (Paste Into App Store Connect)\n\n```\nThanks for using Siphon! New store pictures.\n```\n";

// versions: [{ id, v, st, rt }]; each version's en-US localization is "l-<id>", holding sets { type: [shot] }
function fake({ versions, sets = {}, failOne = false } = {}) {
  const calls = [], puts = [];
  versions = versions || [{ id: "v102", v: "1.0.2", st: "READY_FOR_SALE", rt: "AFTER_APPROVAL" }];
  // Apple copies the live version's screenshots into a new version; the live one has 3 old 6.9" and 2 old 6.5"
  const old = (p, n) => Array.from({ length: n }, (_, i) => ({ id: `${p}${i + 1}`, attributes: { fileName: `old${i + 1}.png`, sourceFileChecksum: "0".repeat(31) + i, assetDeliveryState: { state: "COMPLETE" } } }));
  const loc = {}; // loc id → { setId: { type, shots } }
  for (const x of versions) loc["l-" + x.id] = sets[x.id] || { ["s67-" + x.id]: { type: "APP_IPHONE_67", shots: old("o67-" + x.id + "-", 3) }, ["s65-" + x.id]: { type: "APP_IPHONE_65", shots: old("o65-" + x.id + "-", 2) } };
  let n = 0;
  const ok = (data, status = 200) => ({ ok: true, status, json: async () => ({ data }) });
  const asV = (x) => ({ id: x.id, attributes: { versionString: x.v, appStoreState: x.st, releaseType: x.rt } });
  const setOf = (id) => { for (const l of Object.values(loc)) if (l[id]) return l[id]; return null; };
  async function fetch(url, opt) {
    const method = (opt && opt.method) || "GET";
    if (url.startsWith("https://upload.example/")) { puts.push({ url, method, len: opt.body.length, head: opt.headers }); return { ok: true, status: 200 }; }
    const p = url.replace("https://api.appstoreconnect.apple.com/", ""), bare = p.split("?")[0];
    const body = opt && opt.body ? JSON.parse(opt.body) : null;
    calls.push({ method, bare, p, body });
    let m;
    if (bare === "v1/apps/6851736963") return ok({ id: "6851736963", attributes: { bundleId: "app.siphon.tanks" } });
    if (bare === "v1/apps/6851736963/appStoreVersions") return ok(versions.map(asV));
    if (bare === "v1/apps/6851736963/reviewSubmissions") return ok([]);
    if (bare === "v1/builds") return ok([{ id: "b5040", attributes: { version: "5040", processingState: "VALID", uploadedDate: "2027-01-02T10:00", usesNonExemptEncryption: false } }]);
    if ((m = /^v1\/appStoreVersions\/([\w-]+)\/appStoreVersionLocalizations$/.exec(bare))) return ok(loc["l-" + m[1]] ? [{ id: "l-" + m[1], attributes: { locale: "en-US", whatsNew: "old" } }] : []);
    if (method === "GET" && bare.endsWith("/build")) return { ok: false, status: 404, json: async () => ({}) };
    if ((m = /^v1\/appStoreVersionLocalizations\/([\w-]+)\/appScreenshotSets$/.exec(bare))) return ok(Object.entries(loc[m[1]] || {}).map(([id, s]) => ({ id, attributes: { screenshotDisplayType: s.type } })));
    if ((m = /^v1\/appScreenshotSets\/([\w-]+)\/appScreenshots$/.exec(bare))) {
      const s = setOf(m[1]);
      for (const x of s.shots) if (x.reads != null && ++x.reads >= 3) x.attributes.assetDeliveryState = { state: failOne && x.attributes.fileName === "5-money.png" ? "FAILED" : "COMPLETE" };
      return ok(s.shots.map((x) => ({ id: x.id, attributes: x.attributes })));
    }
    if (method === "POST" && bare === "v1/appStoreVersions") {
      const x = { id: "v103", v: body.data.attributes.versionString, st: "PREPARE_FOR_SUBMISSION", rt: body.data.attributes.releaseType };
      versions.push(x);
      const live = versions.find((y) => y.st === "READY_FOR_SALE");
      loc["l-v103"] = {}; // Apple copies the live version's sets (new ids, the same pictures)
      for (const [id, s] of Object.entries(live ? loc["l-" + live.id] : {})) loc["l-v103"][id.replace(live.id, "v103")] = { type: s.type, shots: s.shots.map((y) => ({ id: y.id.replace(live.id, "v103"), attributes: { ...y.attributes } })) };
      return ok(asV(x), 201);
    }
    if (method === "POST" && bare === "v1/appScreenshotSets") { const id = "new-" + body.data.attributes.screenshotDisplayType; loc[body.data.relationships.appStoreVersionLocalization.data.id][id] = { type: body.data.attributes.screenshotDisplayType, shots: [] }; return ok({ id }, 201); }
    if (method === "POST" && bare === "v1/appScreenshots") {
      const id = "shot" + ++n, s = setOf(body.data.relationships.appScreenshotSet.data.id), size = body.data.attributes.fileSize, half = Math.ceil(size / 2);
      s.shots.push({ id, reads: null, attributes: { fileName: body.data.attributes.fileName, assetDeliveryState: { state: "AWAITING_UPLOAD" } } });
      return ok({ id, attributes: { uploadOperations: [{ method: "PUT", url: `https://upload.example/${id}/0`, offset: 0, length: half, requestHeaders: [{ name: "Content-Type", value: "image/png" }] }, { method: "PUT", url: `https://upload.example/${id}/1`, offset: half, length: size - half, requestHeaders: [] }] } }, 201);
    }
    if (method === "PATCH" && (m = /^v1\/appScreenshots\/([\w-]+)$/.exec(bare))) {
      for (const l of Object.values(loc)) for (const s of Object.values(l)) for (const x of s.shots) if (x.id === m[1]) { x.attributes.sourceFileChecksum = body.data.attributes.sourceFileChecksum; x.attributes.assetDeliveryState = { state: "UPLOAD_COMPLETE" }; x.reads = 0; }
      return ok({});
    }
    if (method === "DELETE" && (m = /^v1\/appScreenshots\/([\w-]+)$/.exec(bare))) {
      for (const l of Object.values(loc)) for (const s of Object.values(l)) s.shots = s.shots.filter((x) => x.id !== m[1]);
      return { ok: true, status: 204, json: async () => ({}) };
    }
    if (method === "POST" && bare === "v1/reviewSubmissions") return ok({ id: "rs1" }, 201);
    if (method === "POST") return ok({}, 201);
    if (method === "PATCH") return ok({});
    return { ok: false, status: 404, json: async () => ({}) };
  }
  const writes = () => calls.filter((c) => c.method !== "GET");
  return { calls, puts, writes, fetch, loc };
}
let waits = 0;
const base = { version: "1.0.3", shots: "store/ios/screenshots-v2", text: TEXT, token: () => "t", log: () => {}, gate: () => ({ ok: true, lines: [] }), wait: async () => { waits++; } };
const touchesLive = (F) => F.calls.some((c) => /l-v102|s6[57]-v102|o6[57]-v102/.test(c.p));

(async () => {
  // the repo's v2 set: 8 + 8, Apple's sizes, in the order of store/ios/screenshots.md
  for (const [size, dim] of [["6.9", "1320x2868"], ["6.5", "1284x2778"]]) {
    const l = Shots.list(path.join(ROOT, "store/ios/screenshots-v2", size));
    assert.deepStrictEqual(l.map((f) => path.basename(f)), NAMES, size);
    for (const f of l) assert.strictEqual(Shots.png(fs.readFileSync(f)), dim, f);
  }
  assert.ok(read("store/ios/screenshots.md").includes("1-glance, 2-today (1 and 2 are one panorama), 3-tankmates, 4-quick, 5-money, 6-jobs, 7-free, 8-share"), "the order is the doc's");
  // listing.js uses the same module (no second copy of the upload code)
  assert.strictEqual(L.SHOTS, Shots.SHOTS);
  const lsrc = read("scripts/roomapp-ios/listing.js");
  assert.ok(/require\("\.\/shots\.js"\)/.test(lsrc) && !/createHash|uploadOperations/.test(lsrc), "listing.js uploads through shots.js");

  // dry run, 1.0.3 not made yet: reads only, says what it would do; the live version's screenshots aren't even read
  let F = fake(), out = [];
  let r = await S.run({ ...base, fetch: F.fetch, log: (s) => out.push(s) });
  assert.strictEqual(F.writes().length, 0, "dry run: no writes");
  assert.strictEqual(F.puts.length, 0, "dry run: no uploads");
  assert.strictEqual(r.releaseType, "AFTER_APPROVAL", "release type as the live 1.0.2");
  assert.ok(out.some((s) => /Would: create version 1\.0\.3 \(iOS, release AFTER_APPROVAL\)/.test(s)), out.join("\n"));
  assert.ok(out.some((s) => s.includes(`Would: replace the 6.9" screenshots (APP_IPHONE_67) of 1.0.3: the ones Apple copies from the live version → 8 from store/ios/screenshots-v2/6.9: ${NAMES.join(", ")}`)), out.join("\n"));
  assert.ok(out.some((s) => /Would: replace the 6\.5" screenshots \(APP_IPHONE_65\) of 1\.0\.3/.test(s)), out.join("\n"));
  assert.ok(!touchesLive(F), "the live version's localization isn't touched");
  // dry run with 1.0.3 open: it reads 1.0.3's sets and still writes nothing
  F = fake({ versions: [{ id: "v102", v: "1.0.2", st: "READY_FOR_SALE", rt: "MANUAL" }, { id: "v103", v: "1.0.3", st: "PREPARE_FOR_SUBMISSION", rt: "MANUAL" }] }); out = [];
  await S.run({ ...base, fetch: F.fetch, log: (s) => out.push(s) });
  assert.strictEqual(F.writes().length + F.puts.length, 0, "dry run on an open 1.0.3: no writes");
  assert.ok(out.some((s) => /replace the 6\.9" screenshots \(APP_IPHONE_67\) of 1\.0\.3: 3 now → 8/.test(s)) && out.some((s) => /6\.5" .*: 2 now → 8/.test(s)), out.join("\n"));
  assert.ok(!touchesLive(F));

  // apply: create 1.0.3, notes, delete the copied old shots, upload 8 + 8 in order with checksums, wait, build, submit
  F = fake(); waits = 0; out = [];
  r = await S.run({ ...base, fetch: F.fetch, apply: true, log: (s) => out.push(s) });
  const w = F.writes().map((c) => c.method + " " + c.bare);
  const shotW = (set, old) => [...old.map((o) => "DELETE v1/appScreenshots/" + o), ...NAMES.flatMap((_, i) => ["POST v1/appScreenshots", `PATCH v1/appScreenshots/shot${i + 1 + (set === "s65-v103" ? 8 : 0)}`])];
  assert.deepStrictEqual(w, [
    "POST v1/appStoreVersions", "PATCH v1/appStoreVersionLocalizations/l-v103",
    ...shotW("s67-v103", ["o67-v103-1", "o67-v103-2", "o67-v103-3"]), ...shotW("s65-v103", ["o65-v103-1", "o65-v103-2"]),
    // iPad on for Siphon from 1.0.5 (store/ipad.json): the 13" set is made on the new version and gets its 8 too
    "POST v1/appScreenshotSets", ...NAMES.flatMap((_, i) => ["POST v1/appScreenshots", `PATCH v1/appScreenshots/shot${i + 17}`]),
    "PATCH v1/appStoreVersions/v103/relationships/build", "POST v1/reviewSubmissions", "POST v1/reviewSubmissionItems", "PATCH v1/reviewSubmissions/rs1",
  ], w.join("\n"));
  const W = F.writes();
  assert.deepStrictEqual(W[0].body.data.attributes, { platform: "IOS", versionString: "1.0.3", releaseType: "AFTER_APPROVAL" });
  for (const [set, size] of [["s67-v103", "6.9"], ["s65-v103", "6.5"]]) {
    const posts = W.filter((c) => c.bare === "v1/appScreenshots" && c.body.data.relationships.appScreenshotSet.data.id === set);
    assert.deepStrictEqual(posts.map((c) => c.body.data.attributes.fileName), NAMES, size + ": the order");
    posts.forEach((c, i) => assert.strictEqual(c.body.data.attributes.fileSize, fs.statSync(path.join(ROOT, "store/ios/screenshots-v2", size, NAMES[i])).size));
    const ids = F.loc["l-v103"][set].shots.map((x) => x.id);
    const sums = ids.map((id) => W.find((c) => c.bare === "v1/appScreenshots/" + id).body.data.attributes);
    sums.forEach((a, i) => assert.deepStrictEqual(a, { uploaded: true, sourceFileChecksum: md5(`${size}/${NAMES[i]}`) }, `${size} ${NAMES[i]}: its MD5`));
    assert.deepStrictEqual(F.loc["l-v103"][set].shots.map((x) => x.attributes.fileName), NAMES, size + ": 1.0.3 now holds exactly the 8");
  }
  assert.strictEqual(F.puts.length, 48, "two parts per picture (8 + 8 iPhone, 8 iPad), to Apple's upload address");
  assert.ok(F.puts.every((p) => p.method === "PUT" && !p.head.Authorization), "the upload address gets no token");
  assert.strictEqual(F.puts[0].len + F.puts[1].len, fs.statSync(path.join(ROOT, "store/ios/screenshots-v2/6.9/1-glance.png")).size, "the parts make the whole file");
  assert.ok(waits >= 1, "it waits for Apple to process them before the build and submit");
  assert.ok(!touchesLive(F), "the live 1.0.2's screenshots are never read or changed");
  assert.deepStrictEqual(Object.values(F.loc["l-v102"]).map((s) => s.shots.length), [3, 2], "1.0.2 keeps its own");
  assert.ok(!F.calls.some((c) => /inAppPurchase|subscription|appStoreReviewDetail|appInfo|ageRating|salesReports|finance/i.test(c.bare)), "nothing else of the listing");

  // run again: the pictures are already right, so only what's left is done (nothing left here but the submit itself)
  const again = F.writes().length;
  out = [];
  await S.run({ ...base, fetch: F.fetch, log: (s) => out.push(s) });
  assert.ok(out.some((s) => /Screenshots 6\.9" \(APP_IPHONE_67\) are already the 8/.test(s)) && out.some((s) => /Screenshots 6\.5" .* already the 8/.test(s)), out.join("\n"));
  assert.strictEqual(F.writes().length, again);

  // an open 1.0.3 with no 6.5" set: the set is made on 1.0.3's localization
  F = fake({ versions: [{ id: "v102", v: "1.0.2", st: "READY_FOR_SALE", rt: "AFTER_APPROVAL" }, { id: "v103", v: "1.0.3", st: "DEVELOPER_REJECTED", rt: "AFTER_APPROVAL" }], sets: { v103: { "s67-v103": { type: "APP_IPHONE_67", shots: [] } } } });
  await S.run({ ...base, fetch: F.fetch, apply: true });
  const mk = F.writes().filter((c) => c.bare === "v1/appScreenshotSets");
  assert.strictEqual(mk.length, 2, "the 6.5\" set, and the 13\" iPad set (iPad on from 1.0.5)");
  assert.deepStrictEqual(mk.map((m) => [m.body.data.attributes.screenshotDisplayType, m.body.data.relationships.appStoreVersionLocalization.data.id]), [["APP_IPHONE_65", "l-v103"], ["APP_IPAD_PRO_3GEN_129", "l-v103"]]);
  assert.strictEqual(F.writes().filter((c) => c.bare === "v1/appScreenshots").length, 24);

  // Apple turns one down: it stops before the build and the submission
  F = fake({ failOne: true });
  await assert.rejects(S.run({ ...base, fetch: F.fetch, apply: true }), /6\.9": Apple couldn't process 5-money\.png/);
  assert.ok(!F.writes().some((c) => /relationships\/build|reviewSubmission/.test(c.bare)), "not submitted");

  // refused, nothing written: 1.0.3 in review, waiting, accepted or live; or asking for the live 1.0.2 itself
  for (const st of ["IN_REVIEW", "WAITING_FOR_REVIEW", "PENDING_DEVELOPER_RELEASE", "READY_FOR_SALE"]) {
    F = fake({ versions: [{ id: "v102", v: "1.0.2", st: st === "READY_FOR_SALE" ? "REPLACED_WITH_NEW_INFO" : "READY_FOR_SALE", rt: "AFTER_APPROVAL" }, { id: "v103", v: "1.0.3", st, rt: "AFTER_APPROVAL" }] });
    await assert.rejects(S.run({ ...base, fetch: F.fetch, apply: true }), new RegExp(`refused: version 1\\.0\\.3 is ${st}: its screenshots can't be changed`), st);
    assert.strictEqual(F.writes().length + F.puts.length, 0, st + ": no writes");
    assert.ok(!F.calls.some((c) => /appScreenshot/.test(c.bare)), st + ": its screenshots aren't even read");
  }
  F = fake();
  await assert.rejects(S.run({ ...base, version: "1.0.2", fetch: F.fetch, apply: true }), /refused: version 1\.0\.2 is READY_FOR_SALE: its screenshots can't be changed/);
  assert.strictEqual(F.writes().length + F.puts.length, 0, "the live version: no writes");
  assert.ok(!touchesLive(F));
  // In Review with --resubmit too
  F = fake({ versions: [{ id: "v102", v: "1.0.2", st: "READY_FOR_SALE" }, { id: "v103", v: "1.0.3", st: "IN_REVIEW" }] });
  await assert.rejects(S.run({ ...base, fetch: F.fetch, apply: true, resubmit: true }), /refused/);
  assert.strictEqual(F.writes().length, 0);

  // without --shots the screenshot requests aren't on the list, and none are made
  F = fake({ versions: [{ id: "v102", v: "1.0.2", st: "READY_FOR_SALE", rt: "AFTER_APPROVAL" }, { id: "v103", v: "1.0.3", st: "PREPARE_FOR_SUBMISSION", rt: "AFTER_APPROVAL" }] }); out = [];
  await S.run({ ...base, shots: null, fetch: F.fetch, apply: true, log: (s) => out.push(s) });
  assert.ok(!F.calls.some((c) => /appScreenshot/.test(c.bare)) && out.some((s) => /Screenshots: left as they are/.test(s)), "no --shots: screenshots untouched");
  const { client } = require("../scripts/roomapp-ios/submit.js");
  const api = client({ fetch: fake().fetch, token: () => "t", appId: "6851736963", allowed: S.ALLOWED });
  await assert.rejects(api.call("GET", "v1/appStoreVersionLocalizations/l-v103/appScreenshotSets"), /isn't one of/);
  await assert.rejects(api.call("DELETE", "v1/appScreenshots/x"), /isn't one of/);
  const api2 = client({ fetch: fake().fetch, token: () => "t", appId: "6851736963", allowed: S.ALLOWED.concat(S.SHOT_ALLOWED) });
  await assert.rejects(api2.call("DELETE", "v1/appScreenshotSets/x"), /isn't one of/, "a whole set is never deleted");
  await assert.rejects(api2.call("DELETE", "v1/appStoreVersions/v103"), /isn't one of/);
  await assert.rejects(api2.upload({ url: "http://upload.example/x", offset: 0, length: 1 }, Buffer.alloc(1)), /isn't https/);

  // bad --shots folders, before Apple is asked anything
  for (const [shots, re] of [["../elsewhere", /a folder in the repo/], ["/etc", /a folder in the repo/], ["store/ios/screenshots", /no screenshots in store\/ios\/screenshots\/6\.9/]]) {
    F = fake();
    await assert.rejects(S.run({ ...base, shots, fetch: F.fetch }), re, shots);
    assert.strictEqual(F.calls.length, 0, shots + ": nothing asked of Apple");
  }
  // 1.0.3's notes aren't written yet: it says so and stops (once they are, this check is skipped)
  if (!fs.existsSync(path.join(ROOT, "store/ios/release-1.0.3.md"))) {
    F = fake();
    await assert.rejects(S.run({ ...base, text: null, fetch: F.fetch }), /store\/ios\/release-1\.0\.3\.md doesn't exist yet/);
    assert.strictEqual(F.calls.length, 0);
  }
  await assert.rejects(S.run({ ...base, version: "1.0.3; x", fetch: fake().fetch }), /--version takes/);
  assert.strictEqual(S.VERSION, "1.0.5", "the next version by default (1.0.4 is live)");

  // the coverage file for the notes gate: since the 1.0.2 build in releases.json
  const rel = JSON.parse(read("docs/launch/releases.json")).siphon.ios;
  const cov = JSON.parse(read("docs/launch/notes/siphon-ios-1.0.3.json"));
  assert.ok(rel.version === "1.0.2" || cov.since !== rel.commit, "releases.json still has 1.0.2 as the last iPhone release (or has moved on)");
  if (rel.version === "1.0.2") assert.strictEqual(cov.since, rel.commit);
  assert.deepStrictEqual([cov.app, cov.store, cov.version, cov.since, cov.notes[0].file], ["siphon", "ios", "1.0.3", "7ea6f9c", "store/ios/release-1.0.3.md"]);

  // the workflow: screenshots off by default, the v2 folder, the version input, the tests first
  const yml = read(".github/workflows/siphon-ios-submit.yml");
  assert.ok(/screenshots:\n\s+description: [^\n]*\n\s+type: boolean\n\s+default: false/.test(yml), "screenshots off by default");
  assert.ok(/version:\n\s+description: [^\n]*\n\s+type: string\n\s+default: "1\.0\.5"/.test(yml), "version 1.0.5 by default (1.0.4 is live)");
  assert.ok(/\$\(\[ "\$SHOTS" = "true" \] && echo --shots=store\/ios\/screenshots-v2\)/.test(yml) && /"--version=\$VERSION"/.test(yml), "the inputs reach the script");
  assert.ok(/dry_run:[\s\S]*?default: true/.test(yml) && yml.indexOf("node test/test5410.js") < yml.indexOf("node scripts/ios-submit-siphon.js"), "dry run by default; this test runs first");
  assert.ok(!/echo .*\$\{\{ *secrets/.test(yml) && !/set -x/.test(yml), "no secret printed");
  for (const f of ["scripts/roomapp-ios/shots.js", "test/test5410.js", "docs/launch/notes/siphon-ios-1.0.3.json"]) assert.ok(!new RegExp("\\bown" + "er", "i").test(read(f)), f + ": no banned word");
  console.log("test5410 passed");
})().catch((e) => { console.error(e); process.exit(1); });
