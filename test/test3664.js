// test3664: listing.js changes only Corkbark (6853262620) and Leaflitter (6853262657). Siphon's id 6851736963, or any other,
// is refused before a single request, from the command line too; an app id whose bundle isn't the expected one is refused
// after the first read, with nothing written; a version already sent to Apple (Waiting For Review) is left alone; and the
// request list itself refuses submissions, builds, prices, purchases, another app's record and any other change to the app.
const assert = require("assert"), cp = require("child_process"), path = require("path");
const L = require("../scripts/roomapp-ios/listing.js"), M = require("./asc-mock.js");
const SCRIPT = path.join(__dirname, "../scripts/roomapp-ios/listing.js");
(async () => {
  const S = M.state(), api = M.mock(S), root = M.store("corkbark");
  for (const id of ["6851736963", "siphon", "1234567890"]) {
    await assert.rejects(L.run({ app: id, apply: true, fetch: api.fetch, token: () => "t", log: () => {}, root }), /refused: .* isn't Corkbark .* or Leaflitter/, id);
    const r = cp.spawnSync(process.execPath, [SCRIPT, id, "--apply"], { encoding: "utf8", env: { PATH: process.env.PATH } });
    assert.ok(r.status !== 0 && /::error::refused: /.test(r.stdout), `${id} from the command line: ${r.stdout}${r.stderr}`);
  }
  assert.strictEqual(api.calls.length, 0, "no request for another app");
  // Corkbark's id, but App Store Connect says it is Siphon: stop after the read
  const S2 = M.state("6853262620", "app.siphon.tanks"), api2 = M.mock(S2);
  await assert.rejects(L.run({ app: "corkbark", apply: true, fetch: api2.fetch, token: () => "t", log: () => {}, root }), /refused: App Store Connect app 6853262620 is app\.siphon\.tanks/);
  assert.deepStrictEqual(api2.calls.map((c) => c.method + " " + c.path), ["GET apps/6853262620"]);
  // a version Apple already has
  const S3 = M.state(), api3 = M.mock(S3); S3.versions[0].attributes.appVersionState = "WAITING_FOR_REVIEW";
  await assert.rejects(L.run({ app: "corkbark", apply: true, fetch: api3.fetch, token: () => "t", log: () => {}, root }), /WAITING_FOR_REVIEW: its listing can't be changed now/);
  assert.ok(api3.calls.every((c) => c.method === "GET"));
  // the request list
  const c = L.client({ fetch: api.fetch, token: () => "t", appId: "6853262620" });
  for (const [m, p, body] of [["POST", "reviewSubmissions"], ["POST", "appStoreVersionSubmissions"], ["POST", "reviewSubmissionItems"], ["PATCH", "builds/1"], ["GET", "apps/6853262620/builds"],
    ["PATCH", "appStoreVersions/v-1/relationships/build"], ["POST", "appPriceSchedules"], ["GET", "apps/6853262620/inAppPurchasesV2"], ["POST", "subscriptionGroups"],
    ["PATCH", "apps/6851736963", { data: { attributes: { contentRightsDeclaration: "x" } } }], ["GET", "apps/6851736963"], ["DELETE", "apps/6853262620"], ["DELETE", "appScreenshotSets/s"],
    ["PATCH", "apps/6853262620", { data: { attributes: { contentRightsDeclaration: "x", primaryLocale: "fr-FR" } } }]]) {
    await assert.rejects(c.call(m, p, body), /refused/, `${m} ${p}`);
  }
  assert.strictEqual(api.calls.length, 0, "refused requests never leave");
  console.log("ok test3664");
})().catch((e) => { console.error(e); process.exit(1); });
