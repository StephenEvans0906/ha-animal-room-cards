// test3663: --apply --shots-only uploads store/ios-<app>/screenshots/6.9 and /6.5 in file-name order (2 before 10), leaving
// out pro-sheet.png (App Review's, not the listing's): a new 6.7"/6.9" set (APP_IPHONE_67) is made; the 6.5" set
// (APP_IPHONE_65) that was there is emptied first (each old screenshot deleted), then each file is reserved, sent in the parts
// Apple names (no token on those), and committed with its MD5. Run again with the same files, nothing is sent. A picture of
// the wrong size, or more than 10, stops the run before any request.
const assert = require("assert"), crypto = require("crypto"), fs = require("fs"), path = require("path");
const L = require("../scripts/roomapp-ios/listing.js"), M = require("./asc-mock.js");
(async () => {
  const S = M.state(), api = M.mock(S), out = [];
  const root = M.store("corkbark", { "6.9": [["10-money.png", 1320, 2868], ["2-today.png", 1320, 2868], ["1-animals.png", 1290, 2796], ["pro-sheet.png", 1320, 2868]], "6.5": [["1-animals.png", 1284, 2778]] });
  S.sets.push({ type: "appScreenshotSets", id: "set-old", attributes: { screenshotDisplayType: "APP_IPHONE_65" } });
  S.shots.push({ set: "set-old", data: { type: "appScreenshots", id: "old-1", attributes: { fileName: "x.png", sourceFileChecksum: "aa" } } }, { set: "set-old", data: { type: "appScreenshots", id: "old-2", attributes: { fileName: "y.png", sourceFileChecksum: "bb" } } });
  // dry run first: says what would happen, sends nothing
  await L.run({ app: "corkbark", only: "shots", fetch: api.fetch, token: () => "t", log: (s) => out.push(s), root });
  assert.ok(api.calls.every((c) => c.method === "GET"));
  assert.ok(out.includes('  Screenshots 6.9" (APP_IPHONE_67): 0 now → 3 from store/ios-corkbark/screenshots/6.9: 1-animals.png, 2-today.png, 10-money.png'), out.join("\n"));
  assert.ok(out.includes('  Screenshots 6.5" (APP_IPHONE_65): 2 now → 1 from store/ios-corkbark/screenshots/6.5: 1-animals.png'), out.join("\n"));
  assert.ok(!out.some((l) => /appInfoLocalizations|App Information ›/.test(l)), "shots only: no text");
  api.calls.length = 0;
  await L.run({ app: "corkbark", apply: true, only: "shots", fetch: api.fetch, token: () => "t", log: () => {}, root });
  const seq = api.calls.filter((c) => c.method !== "GET").map((c) => c.path ? c.method + " " + c.path : c.method + " upload");
  assert.deepStrictEqual(seq, [
    "POST appScreenshotSets", "POST appScreenshots", "PUT upload", "PUT upload", "PATCH appScreenshots/shot-2",
    "POST appScreenshots", "PUT upload", "PUT upload", "PATCH appScreenshots/shot-3",
    "POST appScreenshots", "PUT upload", "PUT upload", "PATCH appScreenshots/shot-4",
    "DELETE appScreenshots/old-1", "DELETE appScreenshots/old-2",
    "POST appScreenshots", "PUT upload", "PUT upload", "PATCH appScreenshots/shot-5",
  ], "set, then reserve / upload / commit each, in order; the old set emptied before its new pictures");
  const posts = api.calls.filter((c) => c.method === "POST" && c.path === "appScreenshots").map((c) => [c.body.data.attributes.fileName, c.body.data.relationships.appScreenshotSet.data.id]);
  assert.deepStrictEqual(posts, [["1-animals.png", "set-1"], ["2-today.png", "set-1"], ["10-money.png", "set-1"], ["1-animals.png", "set-old"]]);
  assert.strictEqual(api.calls.find((c) => c.path === "appScreenshotSets").body.data.attributes.screenshotDisplayType, "APP_IPHONE_67");
  assert.ok(api.calls.filter((c) => c.url).every((c) => !c.auth), "Apple's upload addresses get no token");
  const file = fs.readFileSync(path.join(root, "store/ios-corkbark/screenshots/6.9/1-animals.png"));
  assert.strictEqual(api.calls.filter((c) => c.url && c.url.includes("/shot-2/")).reduce((n, c) => n + c.bytes, 0), file.length, "every byte, in Apple's parts");
  assert.deepStrictEqual(api.calls.find((c) => c.path === "appScreenshots/shot-2").body.data.attributes, { uploaded: true, sourceFileChecksum: crypto.createHash("md5").update(file).digest("hex") });
  // the same files again: nothing to send
  api.calls.length = 0;
  await L.run({ app: "corkbark", apply: true, only: "shots", fetch: api.fetch, token: () => "t", log: () => {}, root });
  assert.deepStrictEqual(api.calls.filter((c) => c.method !== "GET"), [], "already there");
  // the wrong size, or too many: stopped before any request
  const bad = M.store("corkbark", { "6.5": [["1-a.png", 1320, 2868]] });
  api.calls.length = 0;
  await assert.rejects(L.run({ app: "corkbark", apply: true, fetch: api.fetch, token: () => "t", log: () => {}, root: bad }), /1-a\.png \(6\.5"\) is 1320x2868/);
  const many = M.store("corkbark", { "6.9": Array.from({ length: 11 }, (_, i) => [`${i + 1}.png`, 1320, 2868]) });
  await assert.rejects(L.run({ app: "corkbark", apply: true, fetch: api.fetch, token: () => "t", log: () => {}, root: many }), /at most 10/);
  assert.strictEqual(api.calls.length, 0, "no request was made");
  console.log("ok test3663");
})().catch((e) => { console.error(e); process.exit(1); });
