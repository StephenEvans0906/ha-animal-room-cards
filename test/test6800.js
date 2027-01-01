// test6800 (E9 #3): a Pro For Everyone build can't go to App Review. The TestFlight upload (both testflight.sh) marks such a
// build's TestFlight What to Test "PRO FOR EVERYONE" (apple.js mark) when the shipped build.json / appconfig.js says
// proForAll true; both submit scripts read it back (scripts/pro-build-guard.js) and refuse that build before any write.
// A normal build (no What to Test, or an ordinary one) still goes. Google Play's closed test → production promote is in the
// Play Console, out of the repo's reach: listed for Stephen (a date limit on proForAll in Play builds).
const assert = require("assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const G = require("../scripts/pro-build-guard.js");
const M = require("./asc-mock.js");
const RS = require("../scripts/roomapp-ios/submit.js");
const SS = require("../scripts/ios-submit-siphon.js");

assert.ok(G.isMarked([{ attributes: { whatsNew: G.TEXT } }]) && !G.isMarked([{ attributes: { whatsNew: "Try the new Log" } }]) && !G.isMarked([]), "the mark reads back");
assert.ok(/Never submit this build to App Review/.test(G.TEXT));

// the uploads mark it, from the shipped file, and fail if they can't
for (const [sh, js] of [["app/ios/scripts/testflight.sh", "app/ios/scripts/apple.js"], ["scripts/roomapp-ios/testflight.sh", "scripts/roomapp-ios/apple.js"]]) {
  const s = read(sh);
  assert.ok(/grep -qs?E '"proForAll": \*true' "\$BUILT\/public\/build\.json"/.test(s) && /apple\.js" ?.*mark "\$BUILD"|apple\.js (\"\$ID\" )?mark "\$BUILD"/.test(s), sh + ": marks a Pro For Everyone build");
  assert.ok(/set -euo pipefail/.test(s), sh + ": a failed mark fails the job");
  const a = read(js);
  assert.ok(/async function mark\(build\)/.test(a) && /what === "mark"/.test(a) && /betaBuildLocalizations/.test(a) && /isMarked/.test(a), js + ": mark writes and reads back What to Test");
}
assert.ok(/proForAll": *true|"proForAll": \*true/.test(read("scripts/roomapp-ios/testflight.sh")) && /appconfig\.js/.test(read("scripts/roomapp-ios/testflight.sh")), "Leaflitter's stamp (appconfig.js) is read too");

(async () => {
  // Corkbark / Leaflitter submit (the pretend App Store Connect)
  const IDS = { corkbark: ["6853262620", "app.onemoretank.reptiles"] };
  const world = (marked) => {
    const st = M.state(...IDS.corkbark);
    st.versions = [{ type: "appStoreVersions", id: "v-live", attributes: { platform: "IOS", versionString: "1.0", appVersionState: "READY_FOR_SALE", releaseType: "MANUAL" } }];
    st.verLocs = [{ type: "appStoreVersionLocalizations", id: "vl-live", ver: "v-live", attributes: { locale: "en-US", whatsNew: null } }];
    st.builds = [{ type: "builds", id: "b-new", attributes: { version: "6012", uploadedDate: "2027-01-01T10:00", usesNonExemptEncryption: null } }];
    st.betaLoc = { "b-new": [{ id: "bl1", attributes: { locale: "en-US", whatsNew: marked ? G.TEXT : "Try the new Today" } }] };
    const P = RS.PRODUCTS.corkbark;
    st.iaps = [{ type: "inAppPurchases", id: "iap1", attributes: { productId: P[0], state: "APPROVED" } }];
    st.groups = [{ id: "g1", subs: [{ type: "subscriptions", id: "s1", attributes: { productId: P[1], state: "APPROVED" } }, { type: "subscriptions", id: "s2", attributes: { productId: P[2], state: "APPROVED" } }] }];
    return st;
  };
  const opts = (api, apply) => ({ app: "corkbark", apply, fetch: api.fetch, token: () => "t", log: () => {}, gate: () => ({ ok: true, lines: [] }), wait: async () => {} });
  let api = M.mock(world(true));
  await assert.rejects(RS.run(opts(api, true)), /Pro For Everyone TestFlight build/, "a marked build is refused");
  assert.deepStrictEqual(api.calls.filter((c) => c.method !== "GET"), [], "refused before any write");
  api = M.mock(world(false));
  const r = await RS.run(opts(api, false));
  assert.ok(r && !/refused/.test(JSON.stringify(r)), "an ordinary build still goes: " + JSON.stringify(r));

  // Siphon submit
  const fake = (marked, status = 200) => {
    const calls = [];
    const ok = (data, s = 200) => ({ ok: true, status: s, json: async () => ({ data }) });
    async function fetch(url, o) {
      const method = (o && o.method) || "GET", bare = url.replace("https://api.appstoreconnect.apple.com/", "").split("?")[0];
      calls.push({ method, bare });
      if (bare === "v1/apps/6851736963") return ok({ id: "6851736963", attributes: { bundleId: "app.siphon.tanks" } });
      if (bare === "v1/apps/6851736963/appStoreVersions") return ok([{ id: "v101", attributes: { versionString: "1.0.1", appStoreState: "READY_FOR_SALE", releaseType: "MANUAL" } }]);
      if (bare === "v1/apps/6851736963/reviewSubmissions") return ok([]);
      if (bare === "v1/builds") return ok([{ id: "b6050", attributes: { version: "6050", processingState: "VALID", uploadedDate: "2026-12-30T10:00" } }]);
      if (bare === "v1/builds/b6050/betaBuildLocalizations") return status === 200 ? ok([{ id: "x", attributes: { locale: "en-US", whatsNew: marked ? G.TEXT : "hello" } }]) : { ok: false, status, json: async () => ({}) };
      if (method === "GET" && bare.endsWith("/build")) return { ok: false, status: 404, json: async () => ({}) };
      if (method === "GET") return ok([]);
      return ok({}, 201);
    }
    return { calls, fetch };
  };
  const q = { version: "1.0.2", token: () => "t", log: () => {}, gate: () => ({ ok: true, lines: [] }) };
  let F = fake(true);
  await assert.rejects(SS.run({ ...q, fetch: F.fetch, apply: true }), /Pro For Everyone TestFlight build/, "Siphon: a marked build is refused");
  assert.deepStrictEqual(F.calls.filter((c) => c.method !== "GET"), [], "Siphon: before any write");
  F = fake(false, 500);
  await assert.rejects(SS.run({ ...q, fetch: F.fetch, apply: true }), /couldn't read build 6050's TestFlight What to Test/, "a failed read never lets one through");
  F = fake(false);
  const r2 = await SS.run({ ...q, fetch: F.fetch });
  assert.strictEqual(r2.build, "6050", "Siphon: an ordinary build still goes");
  console.log("ok test6800");
})().catch((e) => { console.error(e); process.exit(1); });
