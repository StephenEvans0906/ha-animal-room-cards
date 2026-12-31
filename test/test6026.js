// test6026: with --shots, scripts/ios-submit-siphon.js also empties the old smaller-iPhone screenshot sets (6.1" and
// smaller), on the version being submitted only, so Apple shows the new 6.9"/6.5" ones on those phones and on iPad.
// Dec 30 2026: 1.0.3 went live with the new 6.9"/6.5" shots but kept 1.0.2's 6.1" set, and iPads still showed the old ones.
// The set itself is never deleted (only its screenshots), the live version is never touched, and without --shots nothing is.
const assert = require("assert");
const S = require("../scripts/ios-submit-siphon.js");
const TEXT = "# Siphon 1.0.4\n\n## What's New (Paste Into App Store Connect)\n\n```\nThanks for using Siphon!\n```\n";
function fake(open) {
  const calls = [];
  const shot = (id, f) => ({ id, attributes: { fileName: f, sourceFileChecksum: "x" + id, assetDeliveryState: { state: "COMPLETE" } } });
  const loc = { "l-v103": { s61a: { type: "APP_IPHONE_61", shots: [shot("a1", "1-tanks_2.png"), shot("a2", "2-tank_2.png")] }, s67a: { type: "APP_IPHONE_67", shots: [shot("a3", "old.png")] } } };
  const versions = [{ id: "v103", v: "1.0.3", st: "READY_FOR_SALE", rt: "AFTER_APPROVAL" }];
  if (open) { versions.push({ id: "v104", v: "1.0.4", st: "DEVELOPER_REJECTED", rt: "AFTER_APPROVAL" }); loc["l-v104"] = { s61b: { type: "APP_IPHONE_61", shots: [shot("b1", "1-tanks_2.png")] }, s58b: { type: "APP_IPHONE_58", shots: [] } }; }
  const ok = (data, status = 200) => ({ ok: true, status, json: async () => ({ data }) });
  const asV = (x) => ({ id: x.id, attributes: { versionString: x.v, appStoreState: x.st, releaseType: x.rt } });
  const setOf = (id) => { for (const l of Object.values(loc)) if (l[id]) return l[id]; return null; };
  let n = 0;
  async function fetch(url, opt) {
    const method = (opt && opt.method) || "GET";
    if (url.startsWith("https://upload.example/")) return { ok: true, status: 200 };
    const p = url.replace("https://api.appstoreconnect.apple.com/", ""), bare = p.split("?")[0];
    const body = opt && opt.body ? JSON.parse(opt.body) : null;
    calls.push({ method, bare });
    let m;
    if (bare === "v1/apps/6851736963") return ok({ id: "6851736963", attributes: { bundleId: "app.siphon.tanks" } });
    if (bare === "v1/apps/6851736963/appStoreVersions") return ok(versions.map(asV));
    if (bare === "v1/apps/6851736963/reviewSubmissions") return ok([]);
    if (bare === "v1/builds") return ok([{ id: "b5039", attributes: { version: "5039", processingState: "VALID", uploadedDate: "2026-12-30T10:00", usesNonExemptEncryption: false } }]);
    if ((m = /^v1\/appStoreVersions\/([\w-]+)\/appStoreVersionLocalizations$/.exec(bare))) return ok(loc["l-" + m[1]] ? [{ id: "l-" + m[1], attributes: { locale: "en-US", whatsNew: "old" } }] : []);
    if (method === "GET" && bare.endsWith("/build")) return { ok: false, status: 404, json: async () => ({}) };
    if ((m = /^v1\/appStoreVersionLocalizations\/([\w-]+)\/appScreenshotSets$/.exec(bare))) return ok(Object.entries(loc[m[1]] || {}).map(([id, s]) => ({ id, attributes: { screenshotDisplayType: s.type } })));
    if ((m = /^v1\/appScreenshotSets\/([\w-]+)\/appScreenshots$/.exec(bare))) return ok(setOf(m[1]).shots.map((x) => ({ id: x.id, attributes: x.attributes })));
    if (method === "POST" && bare === "v1/appStoreVersions") {
      versions.push({ id: "v104", v: body.data.attributes.versionString, st: "PREPARE_FOR_SUBMISSION", rt: body.data.attributes.releaseType });
      loc["l-v104"] = {}; // Apple copies the live version's sets
      for (const [id, s] of Object.entries(loc["l-v103"])) loc["l-v104"][id + "-c"] = { type: s.type, shots: s.shots.map((y) => ({ id: y.id + "c", attributes: { ...y.attributes } })) };
      return ok(asV(versions[versions.length - 1]), 201);
    }
    if (method === "POST" && bare === "v1/appScreenshotSets") { const id = "new-" + body.data.attributes.screenshotDisplayType; loc[body.data.relationships.appStoreVersionLocalization.data.id][id] = { type: body.data.attributes.screenshotDisplayType, shots: [] }; return ok({ id }, 201); }
    if (method === "POST" && bare === "v1/appScreenshots") {
      const id = "shot" + ++n; setOf(body.data.relationships.appScreenshotSet.data.id).shots.push({ id, attributes: { fileName: body.data.attributes.fileName, assetDeliveryState: { state: "COMPLETE" } } });
      return ok({ id, attributes: { uploadOperations: [{ method: "PUT", url: `https://upload.example/${id}`, offset: 0, length: body.data.attributes.fileSize, requestHeaders: [] }] } }, 201);
    }
    if (method === "PATCH" && /^v1\/appScreenshots\//.test(bare)) return ok({});
    if (method === "DELETE" && (m = /^v1\/appScreenshots\/([\w-]+)$/.exec(bare))) { for (const l of Object.values(loc)) for (const s of Object.values(l)) s.shots = s.shots.filter((x) => x.id !== m[1]); return { ok: true, status: 204, json: async () => ({}) }; }
    if (method === "POST" && bare === "v1/reviewSubmissions") return ok({ id: "rs1" }, 201);
    if (method === "POST") return ok({}, 201);
    if (method === "PATCH") return ok({});
    return { ok: false, status: 404, json: async () => ({}) };
  }
  return { calls, fetch, loc };
}
const base = { version: "1.0.4", shots: "store/ios/screenshots-v2", text: TEXT, token: () => "t", log: () => {}, gate: () => ({ ok: true, lines: [] }), wait: async () => {} };
(async () => {
  // a new 1.0.4: Apple copies 1.0.3's 6.1" set; it is emptied on 1.0.4, and 1.0.3's stays as it is
  let F = fake(false), out = [];
  await S.run({ ...base, fetch: F.fetch, log: (s) => out.push(s) });
  assert.ok(out.some((s) => /Would: remove the older smaller-iPhone screenshot sets Apple copies/.test(s)), out.join("\n"));
  F = fake(false); out = [];
  await S.run({ ...base, fetch: F.fetch, apply: true, log: (s) => out.push(s) });
  assert.strictEqual(F.loc["l-v104"]["s61a-c"].shots.length, 0, "1.0.4's 6.1\" set is emptied");
  assert.ok(F.loc["l-v104"]["s61a-c"], "the set itself stays");
  assert.strictEqual(F.loc["l-v103"].s61a.shots.length, 2, "the live 1.0.3 is never changed");
  assert.deepStrictEqual(F.loc["l-v104"]["new-APP_IPHONE_65"].shots.length + F.loc["l-v104"]["s67a-c"].shots.length, 16, "the 8 + 8 new ones are up");
  assert.ok(!F.calls.some((c) => c.method === "DELETE" && /appScreenshotSets/.test(c.bare)), "a set is never deleted");
  assert.ok(F.calls.findIndex((c) => /reviewSubmissions$/.test(c.bare) && c.method === "POST") > F.calls.findIndex((c) => c.method === "DELETE"), "emptied before it's submitted");
  // an open 1.0.4 (pulled back) with a 6.1" set of 1 and an empty 5.8": the step names only the one with pictures
  F = fake(true); out = [];
  await S.run({ ...base, fetch: F.fetch, apply: true, log: (s) => out.push(s) });
  assert.ok(out.some((s) => /Done: remove the old smaller-iPhone screenshots of 1\.0\.4 \(APP_IPHONE_61: 1\)/.test(s)), out.join("\n"));
  assert.strictEqual(F.loc["l-v104"].s61b.shots.length, 0);
  // without --shots: nothing about screenshots is read or changed
  F = fake(true);
  await S.run({ ...base, shots: null, fetch: F.fetch, apply: true });
  assert.ok(!F.calls.some((c) => /appScreenshot/.test(c.bare)), "no --shots: screenshots untouched");
  assert.strictEqual(F.loc["l-v104"].s61b.shots.length, 1);
  console.log("test6026 passed");
})().catch((e) => { console.error(e); process.exit(1); });
