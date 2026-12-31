// test6200: ios-auto-release.js releases a held, approved version (PENDING_DEVELOPER_RELEASE) with a release request, sets a
// version not yet approved to AFTER_APPROVAL, leaves live and already-automatic versions alone, and says Nothing to do after.
const assert = require("assert");
const R = require("../scripts/ios-auto-release.js");
const V = (id, v, st, rt) => ({ id, attributes: { versionString: v, appStoreState: st, releaseType: rt } });
const S = { "6851736963": [V("s4", "1.0.4", "READY_FOR_SALE", "AFTER_APPROVAL"), V("s3", "1.0.3", "REPLACED_WITH_NEW_VERSION", "MANUAL")],
  "6853262620": [V("c1", "1.0.1", "WAITING_FOR_REVIEW", "MANUAL"), V("c0", "1.0", "READY_FOR_SALE", "MANUAL")],
  "6853262657": [V("l1", "1.0.1", "PENDING_DEVELOPER_RELEASE", "MANUAL"), V("l0", "1.0", "READY_FOR_SALE", "MANUAL")] };
(async () => {
  const calls = [], out = [];
  const fetchJson = async (m, p, body) => {
    calls.push([m, p, body]);
    if (m === "GET") return { data: S[p.split("/")[1]] };
    if (m === "PATCH") { const v = Object.values(S).flat().find((x) => x.id === body.data.id); v.attributes.releaseType = body.data.attributes.releaseType; }
    if (m === "POST") Object.values(S).flat().find((x) => x.id === body.data.relationships.appStoreVersion.data.id).attributes.appStoreState = "PROCESSING_FOR_DISTRIBUTION";
    return { data: {} };
  };
  const r = await R.run({ fetchJson, log: (s) => out.push(s) });
  assert.strictEqual(r.bad, 0);
  const w = calls.filter((c) => c[0] !== "GET");
  assert.deepStrictEqual(w.map((c) => c[0] + " " + c[1]), ["PATCH appStoreVersions/c1", "POST appStoreVersionReleaseRequests"]);
  assert.deepStrictEqual(w[0][2].data.attributes, { releaseType: "AFTER_APPROVAL" });
  assert.strictEqual(w[1][2].data.relationships.appStoreVersion.data.id, "l1");
  assert.ok(out.some((s) => /Leaflitter 1\.0\.1: release now/.test(s)) && out.some((s) => /Corkbark 1\.0\.1: set to release after approval/.test(s)), out.join("\n"));
  const out2 = []; await R.run({ fetchJson, log: (s) => out2.push(s) });
  assert.ok(/Nothing to do/.test(out2.join("\n")), out2.join("\n"));
  // a refusal is reported, not thrown, and counted
  S["6853262620"][0].attributes.releaseType = "MANUAL";
  const out3 = []; const r3 = await R.run({ fetchJson: async (m, p, b) => { if (m !== "GET") throw new Error("Apple said 409: nope"); return fetchJson(m, p, b); }, log: (s) => out3.push(s) });
  assert.strictEqual(r3.bad, 1); assert.ok(/::error::Corkbark 1\.0\.1/.test(out3.join("\n")));
  console.log("test6200 ok");
})().catch((e) => { console.error(e); process.exit(1); });
