// Sends Corkbark's or Leaflitter's version 1.0 to App Review through Apple's API:
//   submit.js <corkbark|leaflitter> [--apply]
// 1. picks the newest processed TestFlight build of version 1.0 from Codemagic (build number above 5000; those builds are
//    made with PRO_FOR_ALL "false", paid Pro), 2. answers
//    export compliance (no non-exempt encryption) if the build still asks, 3. puts that build on version 1.0, 4. sends the
//    three Pro products along (Apple reviews a first purchase together with the version), 5. submits the version.
// First submission of a new app: Apple refuses inAppPurchaseSubmissions for its first purchases (409 STATE_ERROR); they
// must be ticked on the version page in App Store Connect and go in with the version (a browser step). Later versions
// with new products can use this script as is.
// Without --apply it only reads and prints what it would do. It refuses Siphon and every request off its list, and it
// stops before submitting if the listing, App Privacy or a product isn't ready. Needs KEY_ID, ISSUER, KEY_P8 (as listing.js).
// The release notes gate (scripts/notes-check.js <app> ios --version 1.0) runs first: 1.0 is the first release, recorded
// in docs/launch/releases.json, so it passes; a later version needs its coverage file (docs/launch/notes/) to pass. With
// --apply a failure stops it before Apple is asked anything; a dry run prints it and fails at the end.
const { APPS } = require("./listing.js");
const BASE = "https://api.appstoreconnect.apple.com/";
const PRODUCTS = { corkbark: ["reptile_pro", "reptile_pro_yearly", "reptile_pro_monthly"], leaflitter: ["isopod_pro", "isopod_pro_yearly", "isopod_pro_monthly"] };

const ALLOWED = [
  /^GET v1\/apps\/(\d+)$/, /^GET v1\/apps\/(\d+)\/(appStoreVersions|inAppPurchasesV2|subscriptionGroups|reviewSubmissions)$/, /^GET v1\/builds$/,
  /^GET v1\/appStoreVersions\/[\w-]+\/build$/, /^GET v1\/subscriptions\/[\w-]+\/(subscriptionLocalizations|prices|subscriptionAvailability|appStoreReviewScreenshot|introductoryOffers)$/,
  /^GET v1\/subscriptionGroups\/[\w-]+\/subscriptionGroupLocalizations$/, /^GET v1\/subscriptionAvailabilities\/[\w-]+\/availableTerritories$/, /^GET v1\/subscriptionGroups\/[\w-]+\/subscriptions$/,
  /^PATCH v1\/builds\/[\w-]+$/, /^PATCH v1\/appStoreVersions\/[\w-]+\/relationships\/build$/,
  /^POST v1\/(inAppPurchaseSubmissions|subscriptionSubmissions|reviewSubmissions|reviewSubmissionItems)$/, /^PATCH v1\/reviewSubmissions\/[\w-]+$/,
];
function client({ fetch, token, appId, allowed = ALLOWED }) {
  let tok = null, made = 0;
  const bearer = () => { if (!tok || Date.now() - made > 600e3) { tok = token(); made = Date.now(); } return tok; };
  return {
    async call(method, p, body) {
      const key = method + " " + p.split("?")[0];
      const m = allowed.map((re) => re.exec(key)).find(Boolean);
      if (!m) throw new Error(`refused: ${key} isn't one of the submit requests`);
      if (m[1] && /^\d+$/.test(m[1]) && m[1] !== appId) throw new Error(`refused: ${key} is another app`);
      if (key.startsWith("GET v1/builds") && !p.includes(`filter[app]=${appId}`)) throw new Error("refused: builds of another app");
      if (method === "PATCH" && key.startsWith("PATCH v1/builds/") && Object.keys(body.data.attributes).join() !== "usesNonExemptEncryption") throw new Error("refused: only export compliance is set on a build");
      const r = await fetch(BASE + p, { method, headers: { Authorization: "Bearer " + bearer(), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
      if (r.status === 204) return {};
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(`${key}: Apple said ${r.status}: ` + (j.errors || []).map((x) => `${x.code}: ${x.title}. ${x.detail || ""}`).join(" | ")); e.status = r.status; throw e; }
      return j;
    },
    // a screenshot part to Apple's upload address (no token; only callers whose list allows appScreenshots get one)
    upload: (op, buf) => require("./shots.js").uploadPart(fetch, op, buf),
  };
}

const VERSION = "1.0";
const notesGate = ({ app }) => require("../notes-check.js").check({ app, store: "ios", version: VERSION });

async function run({ app, apply = false, fetch = globalThis.fetch, token, log = console.log, gate = notesGate }) {
  const A = APPS[app]; if (!A) throw new Error("app must be corkbark or leaflitter");
  const g = gate({ app });
  for (const l of g.lines) log(l);
  if (!g.ok && apply) throw new Error("refused: the release notes don't account for every user-facing change (the notes check above); nothing was sent to Apple");
  const api = client({ fetch, token, appId: A.id });
  const a = (await api.call("GET", `v1/apps/${A.id}?fields[apps]=bundleId`)).data;
  if (!a || a.attributes.bundleId !== A.bundle) throw new Error(`refused: app ${A.id} isn't ${A.bundle}`);
  const say = (s) => log(`  ${apply ? "" : "Would: "}${s}`);
  log(`${A.label} (${A.id}): App Review, ${apply ? "submitting" : "dry run, nothing is changed"}`);

  // the version
  const vers = (await api.call("GET", `v1/apps/${A.id}/appStoreVersions?filter[platform]=IOS&limit=10`)).data || [];
  const v = vers.find((x) => x.attributes.versionString === "1.0");
  if (!v) throw new Error("no version 1.0");
  const st = v.attributes.appStoreState || v.attributes.appVersionState;
  if (!["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "READY_FOR_REVIEW"].includes(st)) { log(`  Version 1.0 is ${st}: nothing to do.`); return { state: st }; }

  // the build: newest processed 1.0 build from Codemagic (5000+), never one older than that
  const builds = (await api.call("GET", `v1/builds?filter[app]=${A.id}&filter[preReleaseVersion.version]=1.0&filter[processingState]=VALID&sort=-uploadedDate&limit=10`)).data || [];
  const b = builds.find((x) => Number(x.attributes.version) > 5000 && !x.attributes.expired);
  if (!b) throw new Error("no processed 1.0 build above 5000 yet (Codemagic's TestFlight build)");
  log(`  Build ${b.attributes.version} (uploaded ${String(b.attributes.uploadedDate).slice(0, 16)})`);
  if (b.attributes.usesNonExemptEncryption == null) { say("answer export compliance: no non-exempt encryption"); if (apply) await api.call("PATCH", `v1/builds/${b.id}`, { data: { type: "builds", id: b.id, attributes: { usesNonExemptEncryption: false } } }); }
  const onV = (await api.call("GET", `v1/appStoreVersions/${v.id}/build`).catch((e) => { if (e.status === 404) return { data: null }; throw e; })).data;
  if (!onV || onV.id !== b.id) { say(`put build ${b.attributes.version} on version 1.0`); if (apply) await api.call("PATCH", `v1/appStoreVersions/${v.id}/relationships/build`, { data: { type: "builds", id: b.id } }); }

  // the products: all three must be ready
  const want = PRODUCTS[app];
  const iaps = (await api.call("GET", `v1/apps/${A.id}/inAppPurchasesV2?limit=200`)).data || [];
  const groups = (await api.call("GET", `v1/apps/${A.id}/subscriptionGroups?limit=50`)).data || [];
  const subs = []; for (const g of groups) subs.push(...((await api.call("GET", `v1/subscriptionGroups/${g.id}/subscriptions?limit=50`)).data || []));
  const found = want.map((id) => { const i = iaps.find((x) => x.attributes.productId === id); if (i) return { id, kind: "iap", obj: i }; const s = subs.find((x) => x.attributes.productId === id); return s ? { id, kind: "sub", obj: s } : { id, kind: null }; });
  const missing = found.filter((f) => !f.kind).map((f) => f.id);
  if (missing.length) throw new Error("missing products: " + missing.join(", ") + " (run roomapps-products first)");
  const notReady = found.filter((f) => !["READY_TO_SUBMIT", "WAITING_FOR_REVIEW", "IN_REVIEW", "APPROVED"].includes(f.obj.attributes.state));
  if (notReady.length) {
    // say what each one has, so the missing piece shows (Apple's state doesn't name it)
    const arr = (x) => (Array.isArray(x) ? x : []);
    const peek = async (p) => { try { return (await api.call("GET", p)).data; } catch (e) { return "error " + e.status; } };
    for (const g of groups) { const gl = await peek(`v1/subscriptionGroups/${g.id}/subscriptionGroupLocalizations`); log(`  group ${(g.attributes || {}).referenceName}: localizations ${JSON.stringify(arr(gl).map((x) => [x.attributes.locale, x.attributes.state]))}`); }
    for (const f of notReady.filter((x) => x.kind === "sub")) {
      const id = f.obj.id;
      const loc = await peek(`v1/subscriptions/${id}/subscriptionLocalizations`), pr = await peek(`v1/subscriptions/${id}/prices?include=territory&limit=200`);
      const av = await peek(`v1/subscriptions/${id}/subscriptionAvailability`), shot = await peek(`v1/subscriptions/${id}/appStoreReviewScreenshot`);
      const terr = av && av.id ? await peek(`v1/subscriptionAvailabilities/${av.id}/availableTerritories?limit=200`) : null;
      log(`  ${f.id}: localizations ${JSON.stringify(arr(loc).map((x) => [x.attributes.locale, x.attributes.state]))}; prices ${Array.isArray(pr) ? pr.length : pr}; available in ${Array.isArray(terr) ? terr.map((t) => t.id).join(",") : JSON.stringify(av)}; review screenshot ${shot && shot.attributes ? JSON.stringify(shot.attributes.assetDeliveryState) : JSON.stringify(shot)}; attrs ${JSON.stringify(f.obj.attributes)}`);
    }
    throw new Error("products not ready to submit: " + notReady.map((f) => `${f.id} is ${f.obj.attributes.state}`).join(", "));
  }
  for (const f of found.filter((x) => x.obj.attributes.state === "READY_TO_SUBMIT")) {
    say(`send ${f.id} with the version`);
    if (apply) {
      if (f.kind === "iap") await api.call("POST", "v1/inAppPurchaseSubmissions", { data: { type: "inAppPurchaseSubmissions", relationships: { inAppPurchaseV2: { data: { type: "inAppPurchases", id: f.obj.id } } } } });
      else await api.call("POST", "v1/subscriptionSubmissions", { data: { type: "subscriptionSubmissions", relationships: { subscription: { data: { type: "subscriptions", id: f.obj.id } } } } });
    }
  }

  // the submission
  const open = ((await api.call("GET", `v1/apps/${A.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW&limit=5`)).data || [])[0];
  if (open && open.attributes.state !== "READY_FOR_REVIEW") { log(`  Already submitted (${open.attributes.state}).`); return { state: open.attributes.state }; }
  say("add version 1.0 to a review submission and submit it");
  if (apply) {
    const sub = open || (await api.call("POST", "v1/reviewSubmissions", { data: { type: "reviewSubmissions", attributes: { platform: "IOS" }, relationships: { app: { data: { type: "apps", id: A.id } } } } })).data;
    try { await api.call("POST", "v1/reviewSubmissionItems", { data: { type: "reviewSubmissionItems", relationships: { reviewSubmission: { data: { type: "reviewSubmissions", id: sub.id } }, appStoreVersion: { data: { type: "appStoreVersions", id: v.id } } } } }); }
    catch (e) { if (!/already|ENTITY_ERROR.RELATIONSHIP.INVALID.*appStoreVersion/i.test(e.message)) throw e; }
    await api.call("PATCH", `v1/reviewSubmissions/${sub.id}`, { data: { type: "reviewSubmissions", id: sub.id, attributes: { submitted: true } } });
    log("  Submitted for App Review. Apple usually answers in 1-3 days; releasing after approval is by hand (Version release: Manually).");
  } else { if (!g.ok) throw new Error("the notes check failed (above): fix it before --apply"); log("Run again with --apply to submit."); }
  return { build: b.attributes.version };
}
module.exports = { ALLOWED, client, run, PRODUCTS };

if (require.main === module) {
  const args = process.argv.slice(2), app = args.find((x) => !x.startsWith("--"));
  if (!APPS[app]) { console.log("::error::submit.js <corkbark|leaflitter> [--apply]"); process.exit(1); }
  run({ app, apply: args.includes("--apply"), token: require("./apple.js").token }).catch((e) => { console.log("::error::" + String(e.message || e)); process.exit(1); });
}
