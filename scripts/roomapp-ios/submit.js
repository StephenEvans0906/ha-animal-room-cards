// Sends a Corkbark or Leaflitter iPhone version to App Review through Apple's API:
//   submit.js <corkbark|leaflitter> [--apply] [--version=1.0.2] [--shots=store/ios-<app>/screenshots-v2] [--build=NNNN] [--commit=<sha>]
// 1. finds the version (default VERSIONS[app], the app's Xcode version), or creates it after the first release (release
//    type as the live version's, MANUAL if none), 2. after the first release, puts What's New from
//    store/ios-<app>/release-<version>.md on its en-US localization, 3. with --shots=<folder>, replaces that version's
//    6.9" (APP_IPHONE_67) and 6.5" (APP_IPHONE_65) screenshots, and the 13" iPad set (APP_IPAD_PRO_3GEN_129) when
//    store/ipad.json has iPad on for the app, with <folder>/6.9, /6.5 and /ipad-13 in their numbered order (shots.js, as
//    ios-submit-siphon.js does for Siphon; MD5 checksums; it waits for Apple to process them), 4. picks the newest
//    processed TestFlight build of that version from Codemagic (build number above 5000; those builds are made with
//    PRO_FOR_ALL "false", paid Pro), 5. answers export compliance (no non-exempt encryption) if the build still asks,
//    6. puts that build on the version, 7. sends any Pro product still Ready To Submit along (Apple reviews a first
//    purchase together with the version), 8. submits the version.
// First submission of a new app: Apple refuses inAppPurchaseSubmissions for its first purchases (409 STATE_ERROR); they
// must be ticked on the version page in App Store Connect and go in with the version (a browser step).
// Screenshots: only the editable version's (the one being submitted) are ever changed; with --shots it refuses when that
// version is live, in review or otherwise locked, and refuses a folder outside the app's own store/ios-<app>. The
// screenshot requests aren't even on the request list without --shots.
// Everything is read and checked before the first write. It refuses (exit 1) when another version is in review or open,
// and says "not ready yet" (exit 2) while the build is still processing or not uploaded.
// Without --apply it only reads and prints what it would do. It refuses Siphon and every request off its list, and it
// stops before submitting if the listing, App Privacy or a product isn't ready. Needs KEY_ID, ISSUER, KEY_P8 (as listing.js).
// The release notes gate (scripts/notes-check.js <app> ios --version <version>) runs first, on the exact What's New this
// run would send: 1.0 was the first release, recorded in docs/launch/releases.json, so it passes; a later version needs its
// coverage file (docs/launch/notes/<app>-ios-<version>.json) to pass. With --apply a failure stops it before Apple is
// asked anything; a dry run prints it and fails at the end. Prints no key or token.
const { APPS } = require("./listing.js");
const ProGuard = require("../pro-build-guard.js");
const BASE = "https://api.appstoreconnect.apple.com/";
const PRODUCTS = { corkbark: ["reptile_pro", "reptile_pro_yearly", "reptile_pro_monthly"], leaflitter: ["isopod_pro", "isopod_pro_yearly", "isopod_pro_monthly"] };

const ALLOWED = [
  /^GET v1\/apps\/(\d+)$/, /^GET v1\/apps\/(\d+)\/(appStoreVersions|inAppPurchasesV2|subscriptionGroups|reviewSubmissions)$/, /^GET v1\/builds$/,
  /^GET v1\/appStoreVersions\/[\w-]+\/build$/, /^GET v1\/subscriptions\/[\w-]+\/(subscriptionLocalizations|prices|subscriptionAvailability|appStoreReviewScreenshot|introductoryOffers)$/,
  /^GET v1\/subscriptionGroups\/[\w-]+\/subscriptionGroupLocalizations$/, /^GET v1\/subscriptionAvailabilities\/[\w-]+\/availableTerritories$/, /^GET v1\/subscriptionGroups\/[\w-]+\/subscriptions$/,
  /^PATCH v1\/builds\/[\w-]+$/, /^PATCH v1\/appStoreVersions\/[\w-]+\/relationships\/build$/,
  /^POST v1\/(inAppPurchaseSubmissions|subscriptionSubmissions|reviewSubmissions|reviewSubmissionItems)$/, /^PATCH v1\/reviewSubmissions\/[\w-]+$/,
];
// a version after the first: create it, its release type, its What's New (its own en-US localization)
const VERSION_ALLOWED = [
  /^GET v1\/appStoreVersions\/[\w-]+\/appStoreVersionLocalizations$/, /^POST v1\/(appStoreVersions|appStoreVersionLocalizations)$/,
  /^PATCH v1\/(appStoreVersions|appStoreVersionLocalizations)\/[\w-]+$/,
];
// added only with --shots: the screenshot sets of a version localization, and their screenshots (as Siphon's SHOT_ALLOWED)
const SHOT_ALLOWED = [
  /^GET v1\/appStoreVersionLocalizations\/[\w-]+\/appScreenshotSets$/, /^GET v1\/appScreenshotSets\/[\w-]+\/appScreenshots$/,
  /^POST v1\/(appScreenshotSets|appScreenshots)$/, /^PATCH v1\/appScreenshots\/[\w-]+$/, /^DELETE v1\/appScreenshots\/[\w-]+$/,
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
      if (key === "GET v1/builds" && !p.includes(`filter[app]=${appId}`)) throw new Error("refused: builds of another app");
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

// The version each app submits: its Xcode project's MARKETING_VERSION (Corkbark: apps/reptile/ios/App/App.xcodeproj;
// Leaflitter: apps/isopod/scripts/ios.js writes it into the generated project). test3521 keeps them the same.
const VERSIONS = { corkbark: "1.0.2", leaflitter: "1.0.2" };
const FIRST = "1.0"; // the first release: no What's New, the version made by hand in App Store Connect
const LOCALE = "en-US";
const LIVE = ["READY_FOR_SALE", "READY_FOR_DISTRIBUTION"];
const BUSY = ["WAITING_FOR_REVIEW", "IN_REVIEW", "PENDING_DEVELOPER_RELEASE", "PENDING_APPLE_RELEASE", "ACCEPTED", "PROCESSING_FOR_DISTRIBUTION"];
const EDITABLE = ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "READY_FOR_REVIEW", "INVALID_BINARY"];
const state = (v) => v.attributes.appStoreState || v.attributes.appVersionState;
const notesFile = (app, version) => `${APPS[app].dir}/release-${version}.md`;
class NotReady extends Error {}
const notesGate = ({ app, version, whatsNew = null, commit = "HEAD" }) => require("../notes-check.js").check({ app, store: "ios", version, commit, notesText: whatsNew });

// --shots=<folder>: its 6.9 and 6.5 PNGs (and ipad-13 with iPad on), checked against Apple's sizes, read with their
// checksums. Only a folder of the app's own store/ios-<app>. Nothing is asked of Apple.
function shotsFrom(root, folder, app) {
  const path = require("path"), Shots = require("./shots.js");
  const dir = path.resolve(root, folder), rel = path.relative(root, dir).split(path.sep).join("/");
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) throw new Error(`refused: --shots must be a folder in the repo, not ${folder}`);
  if (!rel.startsWith(APPS[app].dir + "/")) throw new Error(`refused: --shots for ${APPS[app].label} must be in ${APPS[app].dir}/, not ${rel}`);
  const files = {};
  for (const size of Object.keys(Shots.sizes(app))) {
    files[size] = Shots.list(path.join(dir, size));
    if (!files[size].length) throw new Error(`refused: no screenshots in ${rel}/${size}; every set is needed (6.9 and 6.5, and ipad-13 with iPad on)`);
  }
  const bad = Shots.check(files);
  if (bad.length) throw new Error("screenshots Apple would turn down:\n- " + bad.join("\n- "));
  return { rel, sets: Object.fromEntries(Object.entries(files).map(([size, l]) => [size, Shots.load(l)])) };
}

async function run({ app, apply = false, version = null, shots = null, build = null, commit = null, fetch = globalThis.fetch, token, log = console.log, gate = notesGate, root = require("path").join(__dirname, "..", ".."), text = null, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const A = APPS[app]; if (!A) throw new Error("app must be corkbark or leaflitter");
  const Shots = require("./shots.js"), path = require("path");
  const VERSION = String(version || VERSIONS[app]);
  if (!/^\d+\.\d+(\.\d+)?$/.test(VERSION)) throw new Error("--version takes a version like 1.0.1");
  const first = VERSION === FIRST;
  if (shots && first) throw new Error("refused: --shots is for a version after 1.0 (1.0's screenshots came from listing.js)");
  // What's New (none for the first release)
  let whatsNew = null;
  if (!first) {
    const NOTES = notesFile(app, VERSION), fs = require("fs");
    if (text == null) {
      if (!fs.existsSync(path.join(root, NOTES))) throw new Error(`${NOTES} doesn't exist yet: write ${VERSION}'s release notes first`);
      text = fs.readFileSync(path.join(root, NOTES), "utf8");
    }
    whatsNew = require("../ios-submit-siphon.js").notes(text, NOTES).whatsNew;
  }
  const pics = shots ? shotsFrom(root, shots, app) : null;
  const g = gate({ app, version: VERSION, whatsNew, commit: commit || "HEAD" });
  for (const l of g.lines) log(l);
  if (!g.ok && apply) throw new Error("refused: the release notes don't account for every user-facing change (the notes check above); nothing was sent to Apple");
  const api = client({ fetch, token, appId: A.id, allowed: ALLOWED.concat(ProGuard.ALLOWED, first ? [] : VERSION_ALLOWED, pics ? SHOT_ALLOWED : []) });
  const a = (await api.call("GET", `v1/apps/${A.id}?fields[apps]=bundleId`)).data;
  if (!a || a.attributes.bundleId !== A.bundle) throw new Error(`refused: app ${A.id} isn't ${A.bundle}`);
  log(`${A.label} (${A.id}) iPhone ${VERSION}: App Review, ${apply ? "submitting" : "dry run, nothing is changed"}`);
  if (pics) log(`  Screenshots: ${VERSION}'s sets are to be the ones in ${pics.rel} (${Object.entries(pics.sets).map(([k, x]) => `${x.files.length} × ${k}"`).join(", ")})`);
  else if (!first) log("  Screenshots: left as they are (--shots=<folder> replaces them)");

  // ---- read and check everything first ----
  const vers = (await api.call("GET", `v1/apps/${A.id}/appStoreVersions?filter[platform]=IOS&limit=20`)).data || [];
  const v = vers.find((x) => x.attributes.versionString === VERSION);
  const live = vers.find((x) => LIVE.includes(state(x)));
  const releaseType = "AFTER_APPROVAL"; // (every version releases by itself once approved: Stephen, Dec 31 2026)
  if (!v && first) throw new Error("no version 1.0");
  if (!first) log(`  Live: ${live ? `${live.attributes.versionString} (release ${live.attributes.releaseType || "not set"})` : "none"}; ${VERSION} will release ${releaseType === "MANUAL" ? "by hand after approval (MANUAL)" : "automatically after approval (AFTER_APPROVAL)"}`);
  if (pics && v && !EDITABLE.includes(state(v))) throw new Error(`refused: version ${VERSION} is ${state(v)}: its screenshots can't be changed now (only an editable version's are; the live version's never)`);
  if (v && !EDITABLE.includes(state(v))) { log(`  Version ${VERSION} is ${state(v)}: nothing to do.`); return { state: state(v) }; }
  const busy = vers.find((x) => x !== v && BUSY.includes(state(x)));
  if (busy) throw new Error(`refused: version ${busy.attributes.versionString} is ${state(busy)}; wait for it first`);
  const other = vers.find((x) => x !== v && EDITABLE.includes(state(x)));
  if (!v && other) throw new Error(`refused: version ${other.attributes.versionString} is open (${state(other)}); Apple allows one, so rename or remove it in App Store Connect`);
  const open = (await api.call("GET", `v1/apps/${A.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW&limit=5`)).data || [];
  const sent = open.find((s) => s.attributes.state !== "READY_FOR_REVIEW");
  if (sent) { log(`  Already submitted (${sent.attributes.state}).`); return { state: sent.attributes.state }; }
  const draft = open[0] || null;
  const locOf = async (id) => ((await api.call("GET", `v1/appStoreVersions/${id}/appStoreVersionLocalizations?limit=50`)).data || []).find((l) => l.attributes.locale === LOCALE);
  const loc = v && !first ? await locOf(v.id) : null;
  const shotsNow = pics && loc ? await Shots.readSets(api, loc.id, "v1/") : {};
  const onV = v ? (await api.call("GET", `v1/appStoreVersions/${v.id}/build`).catch((e) => { if (e.status === 404) return { data: null }; throw e; })).data : null;

  // the build: newest processed build of this version from Codemagic (5000+), never one older than that
  if (build != null && !/^\d+$/.test(String(build))) throw new Error("--build takes a build number");
  const builds = ((await api.call("GET", `v1/builds?filter[app]=${A.id}&filter[preReleaseVersion.version]=${VERSION}&filter[processingState]=VALID&sort=-uploadedDate&limit=10`)).data || [])
    .filter((x) => Number(x.attributes.version) > 5000 && !x.attributes.expired && (!x.attributes.processingState || x.attributes.processingState === "VALID"));
  const b = builds.find((x) => build == null || x.attributes.version === String(build));
  if (b) await ProGuard.check(api, b); // never a Pro For Everyone build (E9 #3)
  let notReady = null;
  if (!b) {
    if (first) throw new Error("no processed 1.0 build above 5000 yet (Codemagic's TestFlight build)");
    notReady = build != null ? `build ${build} of ${VERSION} isn't processed in App Store Connect yet` : `no processed ${VERSION} build above 5000 in App Store Connect yet (Codemagic's ${app}-testflight upload)`;
  } else log(`  Build ${b.attributes.version} (uploaded ${String(b.attributes.uploadedDate).slice(0, 16)})`);

  // the products: all three must be ready (approved ones are already on sale and stay as they are)
  const want = PRODUCTS[app];
  const iaps = (await api.call("GET", `v1/apps/${A.id}/inAppPurchasesV2?limit=200`)).data || [];
  const groups = (await api.call("GET", `v1/apps/${A.id}/subscriptionGroups?limit=50`)).data || [];
  const subs = []; for (const gr of groups) subs.push(...((await api.call("GET", `v1/subscriptionGroups/${gr.id}/subscriptions?limit=50`)).data || []));
  const found = want.map((id) => { const i = iaps.find((x) => x.attributes.productId === id); if (i) return { id, kind: "iap", obj: i }; const s = subs.find((x) => x.attributes.productId === id); return s ? { id, kind: "sub", obj: s } : { id, kind: null }; });
  const missing = found.filter((f) => !f.kind).map((f) => f.id);
  if (missing.length) throw new Error("missing products: " + missing.join(", ") + " (run roomapps-products first)");
  const notReadyP = found.filter((f) => !["READY_TO_SUBMIT", "WAITING_FOR_REVIEW", "IN_REVIEW", "APPROVED"].includes(f.obj.attributes.state));
  if (notReadyP.length) {
    // say what each one has, so the missing piece shows (Apple's state doesn't name it)
    const arr = (x) => (Array.isArray(x) ? x : []);
    const peek = async (p) => { try { return (await api.call("GET", p)).data; } catch (e) { return "error " + e.status; } };
    for (const gr of groups) { const gl = await peek(`v1/subscriptionGroups/${gr.id}/subscriptionGroupLocalizations`); log(`  group ${(gr.attributes || {}).referenceName}: localizations ${JSON.stringify(arr(gl).map((x) => [x.attributes.locale, x.attributes.state]))}`); }
    for (const f of notReadyP.filter((x) => x.kind === "sub")) {
      const id = f.obj.id;
      const lc = await peek(`v1/subscriptions/${id}/subscriptionLocalizations`), pr = await peek(`v1/subscriptions/${id}/prices?include=territory&limit=200`);
      const av = await peek(`v1/subscriptions/${id}/subscriptionAvailability`), shot = await peek(`v1/subscriptions/${id}/appStoreReviewScreenshot`);
      const terr = av && av.id ? await peek(`v1/subscriptionAvailabilities/${av.id}/availableTerritories?limit=200`) : null;
      log(`  ${f.id}: localizations ${JSON.stringify(arr(lc).map((x) => [x.attributes.locale, x.attributes.state]))}; prices ${Array.isArray(pr) ? pr.length : pr}; available in ${Array.isArray(terr) ? terr.map((t) => t.id).join(",") : JSON.stringify(av)}; review screenshot ${shot && shot.attributes ? JSON.stringify(shot.attributes.assetDeliveryState) : JSON.stringify(shot)}; attrs ${JSON.stringify(f.obj.attributes)}`);
    }
    throw new Error("products not ready to submit: " + notReadyP.map((f) => `${f.id} is ${f.obj.attributes.state}`).join(", "));
  }

  // ---- the plan ----
  const steps = [];
  if (!v) steps.push([`create version ${VERSION} (iOS, release ${releaseType})`, async (s) => { s.v = (await api.call("POST", "v1/appStoreVersions", { data: { type: "appStoreVersions", attributes: { platform: "IOS", versionString: VERSION, releaseType }, relationships: { app: { data: { type: "apps", id: A.id } } } } })).data; }]);
  else if (!first && v.attributes.releaseType !== releaseType) steps.push([`set version ${VERSION}'s release to ${releaseType}`, () => api.call("PATCH", `v1/appStoreVersions/${v.id}`, { data: { type: "appStoreVersions", id: v.id, attributes: { releaseType } } })]);
  if (!first) {
    const setWN = async (s) => {
      const l = await locOf(s.v.id); // this version's own (Apple copies the live version's into a new one)
      if (l) await api.call("PATCH", `v1/appStoreVersionLocalizations/${l.id}`, { data: { type: "appStoreVersionLocalizations", id: l.id, attributes: { whatsNew } } });
      else await api.call("POST", "v1/appStoreVersionLocalizations", { data: { type: "appStoreVersionLocalizations", attributes: { locale: LOCALE, whatsNew }, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: s.v.id } } } } });
    };
    if (!loc || (loc.attributes.whatsNew || "").trim() !== whatsNew) steps.push([`set What's New (${LOCALE}, ${[...whatsNew].length} characters)`, setWN]);
    else log(`  What's New (${LOCALE}) is already the release notes' text`);
  }
  for (const [size, sh] of Object.entries(pics ? pics.sets : {})) {
    const type = Shots.ALL[size].type, have = shotsNow[type];
    if (have && Shots.same(have.shots, sh.sums)) { log(`  Screenshots ${size}" (${type}) are already the ${sh.files.length} in ${pics.rel}/${size}`); continue; }
    const now = !v ? "the ones Apple copies from the live version" : have ? `${have.shots.length} now` : "none now";
    steps.push([`replace the ${size}" screenshots (${type}) of ${VERSION}: ${now} → ${sh.files.length} from ${pics.rel}/${size}: ${sh.files.map((f) => path.basename(f)).join(", ")}`, async (s) => {
      const l = await locOf(s.v.id); // this version's own localization: never the live version's
      if (!l) throw new Error(`version ${VERSION} has no ${LOCALE} localization for the screenshots`);
      const set = (await Shots.readSets(api, l.id, "v1/"))[type];
      if (set && Shots.same(set.shots, sh.sums)) return;
      const setId = await Shots.replace(api, { locId: l.id, set, type, ...sh, size, v1: "v1/" });
      // Apple processes them for a minute or two; the submission waits for that
      for (let i = 0; ; i++) {
        const got = (await api.call("GET", `v1/appScreenshotSets/${setId}/appScreenshots`)).data || [];
        const st = got.map((x) => ((x.attributes.assetDeliveryState || {}).state || ""));
        if (st.includes("FAILED")) throw new Error(`${size}": Apple couldn't process ${got.filter((x, k) => st[k] === "FAILED").map((x) => x.attributes.fileName).join(", ")}`);
        if (got.length === sh.files.length && st.every((x) => x === "COMPLETE")) break;
        if (i >= 30) throw new Error(`${size}": uploaded, but Apple is still processing them after 5 minutes; run this again (the uploaded ones are kept, nothing was submitted)`);
        await wait(10000);
      }
    }]);
  }
  if (b) {
    if (b.attributes.usesNonExemptEncryption == null) steps.push(["answer export compliance: no non-exempt encryption", () => api.call("PATCH", `v1/builds/${b.id}`, { data: { type: "builds", id: b.id, attributes: { usesNonExemptEncryption: false } } })]);
    if (!onV || onV.id !== b.id) steps.push([`put build ${b.attributes.version} on version ${VERSION}`, (s) => api.call("PATCH", `v1/appStoreVersions/${s.v.id}/relationships/build`, { data: { type: "builds", id: b.id } })]);
  }
  for (const f of found.filter((x) => x.obj.attributes.state === "READY_TO_SUBMIT")) {
    steps.push([`send ${f.id} with the version`, () => (f.kind === "iap"
      ? api.call("POST", "v1/inAppPurchaseSubmissions", { data: { type: "inAppPurchaseSubmissions", relationships: { inAppPurchaseV2: { data: { type: "inAppPurchases", id: f.obj.id } } } } })
      : api.call("POST", "v1/subscriptionSubmissions", { data: { type: "subscriptionSubmissions", relationships: { subscription: { data: { type: "subscriptions", id: f.obj.id } } } } }))]);
  }
  steps.push([`add version ${VERSION} to ${draft ? "the open" : "a new"} review submission and submit it`, async (s) => {
    const sub = draft || (await api.call("POST", "v1/reviewSubmissions", { data: { type: "reviewSubmissions", attributes: { platform: "IOS" }, relationships: { app: { data: { type: "apps", id: A.id } } } } })).data;
    try { await api.call("POST", "v1/reviewSubmissionItems", { data: { type: "reviewSubmissionItems", relationships: { reviewSubmission: { data: { type: "reviewSubmissions", id: sub.id } }, appStoreVersion: { data: { type: "appStoreVersions", id: s.v.id } } } } }); }
    catch (e) { if (!/already|ENTITY_ERROR.RELATIONSHIP.INVALID.*appStoreVersion/i.test(e.message)) throw e; }
    await api.call("PATCH", `v1/reviewSubmissions/${sub.id}`, { data: { type: "reviewSubmissions", id: sub.id, attributes: { submitted: true } } });
  }]);

  for (const [what] of steps) log(`  ${apply && !notReady && g.ok ? "" : "Would: "}${what}`);
  if (!g.ok) throw new Error("the notes check failed (above): fix it before --apply" + (notReady ? `; also not ready yet: ${notReady}` : ""));
  if (notReady) throw new NotReady(`not ready yet: ${notReady}. Nothing was changed; run it again once the build shows "Ready to Submit" in TestFlight.`);
  if (!apply) { log("Run again with --apply to submit."); return { build: b.attributes.version, releaseType, steps: steps.map((x) => x[0]) }; }
  const s = { v };
  for (const [what, act] of steps) { await act(s); log(`  Done: ${what}`); }
  log(`  Submitted for App Review. Apple usually answers in 1-3 days; ${releaseType === "MANUAL" ? "releasing after approval is by hand (Version release: Manually)." : "it goes live by itself once approved."}`);
  return { build: b.attributes.version, releaseType, steps: steps.map((x) => x[0]) };
}
module.exports = { ALLOWED, VERSION_ALLOWED, SHOT_ALLOWED, VERSIONS, client, run, PRODUCTS, NotReady };

if (require.main === module) {
  const args = process.argv.slice(2), app = args.find((x) => !x.startsWith("--"));
  const arg = (n) => { const x = args.find((a) => a.startsWith(`--${n}=`)); return x ? x.slice(n.length + 3) || null : null; };
  if (!APPS[app]) { console.log("::error::submit.js <corkbark|leaflitter> [--apply] [--version=x.y.z] [--shots=<folder>] [--build=NNNN] [--commit=<sha>]"); process.exit(1); }
  run({ app, apply: args.includes("--apply"), version: arg("version"), shots: arg("shots"), build: arg("build"), commit: arg("commit"), token: require("./apple.js").token })
    .catch((e) => { console.log("::error::" + String(e.message || e)); process.exit(e instanceof NotReady ? 2 : 1); });
}
