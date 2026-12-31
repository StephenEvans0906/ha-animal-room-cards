// test5403: scripts/ios-submit-siphon.js (Siphon iPhone 1.0.2 to App Review) against a pretend App Store Connect. The dry
// run only reads; --apply creates 1.0.2 (release type as the live 1.0.1), sets What's New from store/ios/release-1.0.2.md,
// answers export compliance, puts the newest processed 5000+ build on it and submits, in that order. It refuses while
// another version is in review, and says "not ready yet" (no writes) while the build is processing or missing.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const S = require("../scripts/ios-submit-siphon.js");
const WN = S.notes(fs.readFileSync(path.join(__dirname, "..", "store/ios/release-1.0.2.md"), "utf8")).whatsNew;

function fake({ versions, builds, subs = [], locs = [{ id: "l1", attributes: { locale: "en-US", whatsNew: "old notes" } }] } = {}) {
  const calls = [];
  let created = null;
  const ok = (data, status = 200) => ({ ok: true, status, json: async () => ({ data }) });
  versions = versions || [{ id: "v101", attributes: { versionString: "1.0.1", appStoreState: "READY_FOR_SALE", releaseType: "MANUAL" } }];
  builds = builds || [
    { id: "b5012", attributes: { version: "5012", processingState: "VALID", uploadedDate: "2026-12-30T10:00", usesNonExemptEncryption: null } },
    { id: "b5009", attributes: { version: "5009", processingState: "VALID", uploadedDate: "2026-12-29T10:00" } },
    { id: "b40", attributes: { version: "40", processingState: "VALID", uploadedDate: "2026-12-31T10:00" } },
  ];
  async function fetch(url, opt) {
    const method = (opt && opt.method) || "GET", p = url.replace("https://api.appstoreconnect.apple.com/", ""), bare = p.split("?")[0];
    const body = opt && opt.body ? JSON.parse(opt.body) : null;
    calls.push({ method, bare, p, body });
    if (bare === "v1/apps/6851736963") return ok({ id: "6851736963", attributes: { bundleId: "app.siphon.tanks" } });
    if (bare === "v1/apps/6851736963/appStoreVersions") return ok(versions);
    if (bare === "v1/apps/6851736963/reviewSubmissions") return ok(subs);
    if (bare === "v1/builds") return ok(builds);
    if (/appStoreVersionLocalizations$/.test(bare) && method === "GET") return ok(locs);
    if (method === "GET" && bare.endsWith("/build")) return { ok: false, status: 404, json: async () => ({}) };
    if (method === "POST" && bare === "v1/appStoreVersions") { created = { id: "v102", attributes: { versionString: "1.0.2" } }; return ok(created, 201); }
    if (method === "POST" && bare === "v1/reviewSubmissions") return ok({ id: "rs1" }, 201);
    if (method === "POST") return ok({}, 201);
    if (method === "PATCH") return ok({});
    return { ok: false, status: 404, json: async () => ({}) };
  }
  const writes = () => calls.filter((c) => c.method !== "GET");
  return { calls, writes, fetch };
}
const quiet = { version: "1.0.2", token: () => "t", log: () => {}, gate: () => ({ ok: true, lines: [] }) }; // (the notes gate has its own test, test5405; 1.0.2 is the version these were written for, 1.0.3 and the screenshots are test5410)

(async () => {
  // the release notes' block
  assert.ok(WN.startsWith("Thanks for using Siphon! New in this update:") && WN.includes("Quick menus") && !WN.includes("```"), "What's New is the fenced block");
  assert.throws(() => S.notes("# x\n## What's New (Paste Into App Store Connect)\n\nno block\n"), /no What's New/);
  assert.throws(() => S.notes("## What's New (Paste Into App Store Connect)\n```\nhi\n```\n## Listing Change (Paste With This Version)\n\nNew subtitle: x\n"), /listing change/);

  // dry run: reads only, says what it would do
  let F = fake(), out = [];
  let r = await S.run({ ...quiet, fetch: F.fetch, log: (s) => out.push(s) });
  assert.strictEqual(F.writes().length, 0, "dry run makes no writes");
  assert.strictEqual(r.build, "5012", "newest processed 5000+ build, never the GitHub 40");
  assert.strictEqual(r.releaseType, "AFTER_APPROVAL", "always released by itself, even when the live 1.0.1 was by hand");
  assert.ok(out.some((s) => /Would: create version 1\.0\.2/.test(s)) && out.some((s) => /Would: .*submit it/.test(s)), out.join("\n"));
  assert.ok(F.calls.find((c) => c.bare === "v1/builds").p.includes("filter[app]=6851736963"), "builds of Siphon only");

  // apply: the order of the writes and their bodies
  F = fake();
  r = await S.run({ ...quiet, fetch: F.fetch, apply: true });
  const w = F.writes().map((c) => c.method + " " + c.bare);
  assert.deepStrictEqual(w, [
    "POST v1/appStoreVersions", "PATCH v1/appStoreVersionLocalizations/l1", "PATCH v1/builds/b5012",
    "PATCH v1/appStoreVersions/v102/relationships/build", "POST v1/reviewSubmissions", "POST v1/reviewSubmissionItems", "PATCH v1/reviewSubmissions/rs1",
  ], w.join("\n"));
  const W = F.writes();
  assert.deepStrictEqual(W[0].body.data.attributes, { platform: "IOS", versionString: "1.0.2", releaseType: "AFTER_APPROVAL" });
  assert.strictEqual(W[0].body.data.relationships.app.data.id, "6851736963");
  assert.strictEqual(W[1].body.data.attributes.whatsNew, WN);
  assert.deepStrictEqual(W[2].body.data.attributes, { usesNonExemptEncryption: false });
  assert.strictEqual(W[3].body.data.id, "b5012");
  assert.strictEqual(W[5].body.data.relationships.appStoreVersion.data.id, "v102");
  assert.deepStrictEqual(W[6].body.data.attributes, { submitted: true });
  assert.ok(!F.calls.some((c) => /inAppPurchase|subscription|appStoreReviewDetail|salesReports|finance/i.test(c.bare)), "no products, no review contact, no sales");

  // no release type on the live one: AFTER_APPROVAL; an existing 1.0.2 with the notes already on it and a draft submission
  F = fake({
    versions: [{ id: "v101", attributes: { versionString: "1.0.1", appStoreState: "READY_FOR_SALE" } }, { id: "v102", attributes: { versionString: "1.0.2", appStoreState: "PREPARE_FOR_SUBMISSION", releaseType: "AFTER_APPROVAL" } }],
    builds: [{ id: "b5012", attributes: { version: "5012", processingState: "VALID", usesNonExemptEncryption: false } }],
    locs: [{ id: "l1", attributes: { locale: "en-US", whatsNew: WN } }],
    subs: [{ id: "draft1", attributes: { state: "READY_FOR_REVIEW" } }],
  });
  r = await S.run({ ...quiet, fetch: F.fetch, apply: true });
  assert.strictEqual(r.releaseType, "AFTER_APPROVAL");
  assert.deepStrictEqual(F.writes().map((c) => c.method + " " + c.bare), ["PATCH v1/appStoreVersions/v102/relationships/build", "POST v1/reviewSubmissionItems", "PATCH v1/reviewSubmissions/draft1"], "only what's missing; the draft is reused");

  // not ready yet: a newer build still processing, or none at all; nothing is written even with --apply
  for (const builds of [
    [{ id: "b5013", attributes: { version: "5013", processingState: "PROCESSING" } }, { id: "b5012", attributes: { version: "5012", processingState: "VALID" } }],
    [{ id: "b5013", attributes: { version: "5013", processingState: "PROCESSING" } }],
    [],
  ]) {
    F = fake({ builds });
    await assert.rejects(S.run({ ...quiet, fetch: F.fetch, apply: true }), (e) => e instanceof S.NotReady && /not ready yet/.test(e.message));
    assert.strictEqual(F.writes().length, 0, "not ready: no writes");
  }

  // --build pins one: 5009 (older, processed) is taken when asked; 5099 isn't there yet: not ready, no writes
  F = fake();
  r = await S.run({ ...quiet, fetch: F.fetch, build: "5009" });
  assert.strictEqual(r.build, "5009");
  F = fake();
  await assert.rejects(S.run({ ...quiet, fetch: F.fetch, apply: true, build: "5099" }), (e) => e instanceof S.NotReady && /build 5099/.test(e.message));
  assert.strictEqual(F.writes().length, 0);
  await assert.rejects(S.run({ ...quiet, fetch: fake().fetch, build: "50; x" }), /build number/);

  // refused: another version in review, or a submission waiting
  F = fake({ versions: [{ id: "v101", attributes: { versionString: "1.0.1", appStoreState: "WAITING_FOR_REVIEW" } }] });
  await assert.rejects(S.run({ ...quiet, fetch: F.fetch, apply: true }), /refused: version 1\.0\.1 is WAITING_FOR_REVIEW/);
  F = fake({ subs: [{ id: "x", attributes: { state: "IN_REVIEW" } }] });
  await assert.rejects(S.run({ ...quiet, fetch: F.fetch, apply: true }), /refused: a submission is IN_REVIEW/);
  F = fake({ versions: [{ id: "v103", attributes: { versionString: "1.0.3", appStoreState: "PREPARE_FOR_SUBMISSION" } }] });
  await assert.rejects(S.run({ ...quiet, fetch: F.fetch, apply: true }), /refused: version 1\.0\.3 is open/);
  for (const ff of [F]) assert.strictEqual(ff.writes().length, 0);
  // 1.0.2 already in review: nothing to do
  F = fake({ versions: [{ id: "v102", attributes: { versionString: "1.0.2", appStoreState: "IN_REVIEW" } }] });
  r = await S.run({ ...quiet, fetch: F.fetch, apply: true });
  assert.strictEqual(r.state, "IN_REVIEW"); assert.strictEqual(F.writes().length, 0);

  // --resubmit: 1.0.2 Waiting For Review is pulled back (submission canceled), then notes, build and submit again
  {
    const vs = [{ id: "v101", attributes: { versionString: "1.0.1", appStoreState: "READY_FOR_SALE", releaseType: "AFTER_APPROVAL" } },
      { id: "v102", attributes: { versionString: "1.0.2", appStoreState: "WAITING_FOR_REVIEW", releaseType: "AFTER_APPROVAL" } }];
    const subs = [{ id: "rs0", attributes: { state: "WAITING_FOR_REVIEW" } }];
    const G = fake({ versions: vs, subs });
    const fetch = async (url, opt) => {
      const res = await G.fetch(url, opt);
      if (opt && opt.method === "PATCH" && /reviewSubmissions\/rs0$/.test(url) && JSON.parse(opt.body).data.attributes.canceled === true) { vs[1].attributes.appStoreState = "DEVELOPER_REJECTED"; subs.length = 0; }
      return res;
    };
    r = await S.run({ ...quiet, fetch, resubmit: true, wait: async () => {} });
    assert.strictEqual(r.resubmit, true); assert.strictEqual(G.writes().length, 0, "the dry run pulls nothing back");
    r = await S.run({ ...quiet, fetch, apply: true, resubmit: true, build: "5012", wait: async () => {} });
    const w = G.writes().map((c) => `${c.method} ${c.bare} ${JSON.stringify((c.body && c.body.data && c.body.data.attributes) || {})}`);
    assert.ok(/^PATCH v1\/reviewSubmissions\/rs0 \{"canceled":true\}/.test(w[0]), "pulled back first: " + w[0]);
    assert.ok(w.some((x) => /appStoreVersionLocalizations\/l1/.test(x) && x.includes("Your own jobs")), "the new notes go on");
    assert.ok(/"submitted":true/.test(w[w.length - 1]), "submitted again last");
    // In Review: refused, nothing written
    const H = fake({ versions: [vs[0], { id: "v102", attributes: { versionString: "1.0.2", appStoreState: "IN_REVIEW" } }] });
    await assert.rejects(S.run({ ...quiet, fetch: H.fetch, apply: true, resubmit: true }), /In Review already/);
    assert.strictEqual(H.writes().length, 0);
    assert.ok(/resubmit:[\s\S]*?default: false/.test(fs.readFileSync(path.join(__dirname, "..", ".github/workflows/siphon-ios-submit.yml"), "utf8")), "resubmit is off by default");
  }

  // the request list: another app, or a request off the list, is refused
  const { client } = require("../scripts/roomapp-ios/submit.js");
  const api = client({ fetch: fake().fetch, token: () => "t", appId: "6851736963", allowed: S.ALLOWED });
  await assert.rejects(api.call("GET", "v1/apps/6853262620"), /another app/);
  await assert.rejects(api.call("GET", "v1/apps/6851736963/inAppPurchasesV2"), /isn't one of/);
  await assert.rejects(api.call("GET", "v1/appStoreVersions/v1/appStoreReviewDetail"), /isn't one of/);
  await assert.rejects(api.call("DELETE", "v1/appStoreVersions/v102"), /isn't one of/);

  // the workflow: by hand, dry run by default, the three secrets, the test first
  const yml = fs.readFileSync(path.join(__dirname, "..", ".github/workflows/siphon-ios-submit.yml"), "utf8");
  assert.ok(/workflow_dispatch:/.test(yml) && !/\n  (push|schedule|pull_request)/.test(yml), "by hand only");
  assert.ok(/dry_run:[\s\S]*?default: true/.test(yml), "dry run by default");
  for (const k of ["APP_STORE_CONNECT_KEY_ID", "APP_STORE_CONNECT_ISSUER_ID", "APP_STORE_CONNECT_KEY_P8"]) assert.ok(yml.includes(`secrets.${k}`), k);
  assert.ok(yml.indexOf("node test/test5403.js") < yml.indexOf("node scripts/ios-submit-siphon.js"), "the test runs first");
  assert.ok(!/echo .*\$\{\{ *secrets/.test(yml) && !/set -x/.test(yml), "no secret printed");
  console.log("test5403 passed");
})().catch((e) => { console.error(e); process.exit(1); });
