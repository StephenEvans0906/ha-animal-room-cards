// Every app releases by itself once Apple approves it (Stephen, Dec 31 2026: "set everything to auto release from now on").
// For each app: a version already approved and held (PENDING_DEVELOPER_RELEASE) is released now; a version not yet
// approved (being prepared, waiting for or in review) is set to release after approval. Live versions are left alone.
// Prints app, version and what it did; no keys or links. Run by .github/workflows/siphon-status-url.yml with AUTO_RELEASE=1.
const { token } = require("./roomapp-ios/apple.js");
const APPS = { Siphon: "6851736963", Corkbark: "6853262620", Leaflitter: "6853262657" };
const NOT_YET = ["PREPARE_FOR_SUBMISSION", "READY_FOR_REVIEW", "WAITING_FOR_REVIEW", "IN_REVIEW", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED"];
async function plan(fetchJson) {
  const acts = [];
  for (const [name, id] of Object.entries(APPS)) {
    const vs = (await fetchJson("GET", `apps/${id}/appStoreVersions?limit=5&fields[appStoreVersions]=versionString,appStoreState,releaseType`)).data;
    for (const v of vs) {
      const a = v.attributes, st = a.appStoreState;
      if (st === "PENDING_DEVELOPER_RELEASE") acts.push({ name, v: a.versionString, what: "release now", id: v.id });
      else if (NOT_YET.includes(st) && a.releaseType !== "AFTER_APPROVAL") acts.push({ name, v: a.versionString, what: `set to release after approval (was ${a.releaseType || "not set"}, ${st})`, id: v.id, patch: true });
    }
  }
  return acts;
}
async function run({ fetchJson, log = console.log }) {
  const acts = await plan(fetchJson);
  if (!acts.length) log("Nothing to do: every version releases by itself after approval.");
  let bad = 0;
  for (const x of acts) {
    try {
      if (x.patch) await fetchJson("PATCH", `appStoreVersions/${x.id}`, { data: { type: "appStoreVersions", id: x.id, attributes: { releaseType: "AFTER_APPROVAL" } } });
      else await fetchJson("POST", "appStoreVersionReleaseRequests", { data: { type: "appStoreVersionReleaseRequests", relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: x.id } } } } });
      log(`✅ ${x.name} ${x.v}: ${x.what}`);
    } catch (e) { bad++; log(`::error::${x.name} ${x.v}: could not ${x.what}: ${e.message}`); }
  }
  return { acts, bad };
}
module.exports = { run, plan, APPS };
if (require.main === module) {
  const fetchJson = async (method, p, body) => {
    const r = await fetch("https://api.appstoreconnect.apple.com/v1/" + p, { method, headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Apple said ${r.status}: ` + (j.errors || []).map((e) => e.detail || e.title).join("; "));
    return j;
  };
  run({ fetchJson }).then((r) => process.exit(r.bad ? 1 : 0), (e) => { console.log("::error::" + e.message); process.exit(1); });
}
