// Sends a Siphon iPhone version to App Review through Apple's API:
//   node scripts/ios-submit-siphon.js [--apply] [--version=1.0.5] [--shots=store/ios/screenshots-v2] [--build=NNNN] [--commit=<sha>] [--resubmit]
// 1. finds (or creates) App Store version <version> (default 1.0.5), 2. puts What's New from store/ios/release-<version>.md
// on its en-US localization, 3. with --shots=<folder>, replaces that version's 6.9" (APP_IPHONE_67) and 6.5" (APP_IPHONE_65)
// screenshots with <folder>/6.9 and <folder>/6.5 in their numbered order (scripts/roomapp-ios/shots.js, as listing.js
// does for the room apps; MD5 checksums; it waits for Apple to process them), 4. picks the newest processed build of that
// version from Codemagic (build number above 5000, PRO_FOR_ALL "false"), 5. answers export compliance (no non-exempt
// encryption) if the build still asks, 6. puts the build on the version, 7. submits it (reviewSubmissions: create or
// reuse the draft, add the version, submitted: true).
// Release type: always AFTER_APPROVAL (it goes live by itself once approved; Stephen, Dec 31 2026).
// Screenshots: only the editable version's (the one being submitted) are ever changed. With --shots it refuses when that
// version is live, in review or otherwise locked; the screenshot requests aren't even on the request list without it.
// Everything is read and checked before the first write. It refuses (exit 1) when another version is in review, and says
// "not ready yet" (exit 2, run it again later) while the build is still processing or not uploaded. --build=NNNN takes
// exactly that build (not ready until it is processed), so an older processed build can't go in by mistake. No products are sent:
// Siphon's Pro products are approved already. Without --apply it only reads and prints. Needs KEY_ID, ISSUER, KEY_P8.
// Reads nothing about sales or App Review contact details, and prints no key or token.
// --resubmit: when 1.0.2 is Waiting For Review (not In Review yet), pull it back first (the review submission is
// canceled, Apple puts the version back to Developer Rejected), then go on as above: new notes, the build asked for,
// submit again. It refuses once Apple has started (In Review). It costs the place in Apple's queue.
// The notes gate (scripts/notes-check.js) runs first: every user-facing commit since the last iPhone release
// (docs/launch/releases.json) up to the build's commit (--commit=<sha>, default HEAD) must be covered by What's New or
// skipped with a reason in docs/launch/notes/siphon-ios-<version>.json, checked against the exact text this script would send. With --apply a failure
// stops it before anything is read from or written to Apple; a dry run prints the gaps, the plan, and then fails.
const fs = require("fs"), path = require("path");
const { client } = require("./roomapp-ios/submit.js");
const Shots = require("./roomapp-ios/shots.js");
const ProGuard = require("./pro-build-guard.js");
const ROOT = path.join(__dirname, "..");
const APP = { id: "6851736963", bundle: "app.siphon.tanks", label: "Siphon" };
const VERSION = "1.0.5", LOCALE = "en-US"; // the next iPhone version (1.0.4 is live since 2026-12-31)
const notesFile = (version) => `store/ios/release-${version}.md`;
const ALLOWED = [
  /^GET v1\/apps\/(\d+)$/, /^GET v1\/apps\/(\d+)\/(appStoreVersions|reviewSubmissions)$/, /^GET v1\/builds$/,
  /^GET v1\/appStoreVersions\/[\w-]+\/(appStoreVersionLocalizations|build)$/,
  /^POST v1\/(appStoreVersions|appStoreVersionLocalizations|reviewSubmissions|reviewSubmissionItems)$/,
  /^PATCH v1\/(appStoreVersions|appStoreVersionLocalizations|builds|reviewSubmissions)\/[\w-]+$/, /^PATCH v1\/appStoreVersions\/[\w-]+\/relationships\/build$/,
];
// added to the list only with --shots: the screenshot sets of a version localization, and their screenshots
const SHOT_ALLOWED = [
  /^GET v1\/appStoreVersionLocalizations\/[\w-]+\/appScreenshotSets$/, /^GET v1\/appScreenshotSets\/[\w-]+\/appScreenshots$/,
  /^POST v1\/(appScreenshotSets|appScreenshots)$/, /^PATCH v1\/appScreenshots\/[\w-]+$/, /^DELETE v1\/appScreenshots\/[\w-]+$/,
];
// With --shots, the smaller iPhone sets left over from older versions are removed, so Apple scales the new 6.9"/6.5" ones
// down for those phones (and iPads showing iPhone shots). Dec 30 2026: 1.0.3 kept 1.0.2's 6.1" set, and iPads and smaller
// iPhones still showed the old screenshots after release.
const STALE_IPHONE = ["APP_IPHONE_61", "APP_IPHONE_58", "APP_IPHONE_55", "APP_IPHONE_47", "APP_IPHONE_40", "APP_IPHONE_35"];
const LIVE = ["READY_FOR_SALE", "READY_FOR_DISTRIBUTION"];
const BUSY = ["WAITING_FOR_REVIEW", "IN_REVIEW", "PENDING_DEVELOPER_RELEASE", "PENDING_APPLE_RELEASE", "ACCEPTED", "PROCESSING_FOR_DISTRIBUTION"];
const EDITABLE = ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "READY_FOR_REVIEW", "INVALID_BINARY"];
const state = (v) => v.attributes.appStoreState || v.attributes.appVersionState;
class NotReady extends Error {}

// What's New: the fenced block under "## What's New (Paste Into App Store Connect)"; the listing section must ask for nothing
function notes(text, NOTES = notesFile(VERSION)) {
  text = "\n" + text;
  const sec = (h) => { const i = text.indexOf("\n## " + h); if (i < 0) return null; const r = text.slice(i + 4 + h.length); const j = r.indexOf("\n## "); return j < 0 ? r : r.slice(0, j); };
  const m = /```[^\n]*\n([\s\S]*?)\n```/.exec(sec("What's New (Paste Into App Store Connect)") || "");
  if (!m || !m[1].trim()) throw new Error(`${NOTES} has no What's New block`);
  const whatsNew = m[1].trim();
  if ([...whatsNew].length > 4000) throw new Error("What's New is over Apple's 4,000 characters");
  const listing = sec("Listing Change (Paste With This Version)");
  if (listing && !/^\s*None needed for the words\./.test(listing)) throw new Error(`${NOTES} asks for a listing change: make it in App Store Connect, or teach this script`);
  return { whatsNew, listing: listing ? listing.trim().split(/(?<=\.)\s/)[0] : null };
}

// the notes gate: { ok, lines } (scripts/notes-check.js), on the What's New text this run would send
const notesGate = ({ whatsNew, commit, version = VERSION }) => require("./notes-check.js").check({ app: "siphon", store: "ios", version, commit: commit || "HEAD", notesText: whatsNew });

// --shots=<folder>: its 6.9 and 6.5 PNGs, checked against Apple's sizes, read with their checksums. Nothing is asked of Apple.
function shotsFrom(root, folder) {
  const dir = path.resolve(root, folder), rel = path.relative(root, dir);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) throw new Error(`refused: --shots must be a folder in the repo, not ${folder}`);
  const files = {};
  for (const size of Object.keys(Shots.sizes("siphon"))) { // (the iPhone sizes, and ipad-13 once store/ipad.json turns iPad on)
    files[size] = Shots.list(path.join(dir, size));
    if (!files[size].length) throw new Error(`refused: no screenshots in ${rel}/${size}; every set is needed (6.9 and 6.5, and ipad-13 with iPad on)`);
  }
  const bad = Shots.check(files);
  if (bad.length) throw new Error("screenshots Apple would turn down:\n- " + bad.join("\n- "));
  return { rel, sets: Object.fromEntries(Object.entries(files).map(([size, l]) => [size, Shots.load(l)])) };
}

async function run({ apply = false, build = null, resubmit = false, commit = null, version = VERSION, shots = null, gate = notesGate, wait = (ms) => new Promise((r) => setTimeout(r, ms)), fetch = globalThis.fetch, token, log = console.log, root = ROOT, text = null }) {
  if (!/^\d+\.\d+(\.\d+)?$/.test(String(version))) throw new Error("--version takes a version like 1.0.3");
  const VERSION = String(version), NOTES = notesFile(VERSION);
  if (text == null) {
    if (!fs.existsSync(path.join(root, NOTES))) throw new Error(`${NOTES} doesn't exist yet: write ${VERSION}'s release notes first (as store/ios/release-1.0.2.md)`);
    text = fs.readFileSync(path.join(root, NOTES), "utf8");
  }
  const api = client({ fetch, token, appId: APP.id, allowed: ALLOWED.concat(ProGuard.ALLOWED, shots ? SHOT_ALLOWED : []) });
  const { whatsNew, listing } = notes(text, NOTES);
  const pics = shots ? shotsFrom(root, shots) : null;
  const g = gate({ whatsNew, commit, version: VERSION });
  for (const l of g.lines) log(l);
  if (!g.ok && apply) throw new Error(`refused: the release notes don't account for every user-facing change (the notes check above); nothing was read from or sent to Apple. Fix docs/launch/notes/siphon-ios-${VERSION}.json or the notes first.`);
  const a = (await api.call("GET", `v1/apps/${APP.id}?fields[apps]=bundleId`)).data;
  if (!a || a.attributes.bundleId !== APP.bundle) throw new Error(`refused: app ${APP.id} isn't ${APP.bundle}`);
  log(`${APP.label} (${APP.id}) iPhone ${VERSION}: App Review, ${apply ? "submitting" : "dry run, nothing is changed"}`);
  if (listing) log(`  Listing: ${listing}`);
  log(pics ? `  Screenshots: ${VERSION}'s 6.9" and 6.5" sets are to be the ones in ${pics.rel} (${Object.entries(pics.sets).map(([k, x]) => `${x.files.length} × ${k}"`).join(", ")})` : "  Screenshots: left as they are (--shots=<folder> replaces them)");

  // ---- read and check everything first ----
  const vers = (await api.call("GET", `v1/apps/${APP.id}/appStoreVersions?filter[platform]=IOS&limit=20`)).data || [];
  const v = vers.find((x) => x.attributes.versionString === VERSION);
  const live = vers.find((x) => LIVE.includes(state(x)));
  const releaseType = "AFTER_APPROVAL"; // (every version releases by itself once approved: Stephen, Dec 31 2026)
  log(`  Live: ${live ? `${live.attributes.versionString} (release ${live.attributes.releaseType || "not set"})` : "none"}; ${VERSION} will release ${releaseType === "MANUAL" ? "by hand after approval (MANUAL, as the live one)" : "automatically after approval (AFTER_APPROVAL)"}`);
  if (v && resubmit && state(v) === "WAITING_FOR_REVIEW") {
    const subs = (await api.call("GET", `v1/apps/${APP.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=WAITING_FOR_REVIEW&limit=5`)).data || [];
    if (subs.length !== 1) throw new Error(`refused: ${subs.length} submissions are Waiting For Review; expected one`);
    if (!apply) { log(`  Would: pull ${VERSION} back from App Review (Waiting For Review), then set the notes and build and submit again`); if (!g.ok) throw new Error("the notes check failed (above): fix it before --apply"); log("Run again with --apply to resubmit."); return { resubmit: true }; }
    await api.call("PATCH", `v1/reviewSubmissions/${subs[0].id}`, { data: { type: "reviewSubmissions", id: subs[0].id, attributes: { canceled: true } } });
    log(`  Done: pull ${VERSION} back from App Review`);
    for (let i = 0; i < 36; i++) {
      await wait(10000);
      const now = ((await api.call("GET", `v1/apps/${APP.id}/appStoreVersions?filter[platform]=IOS&limit=20`)).data || []).find((x) => x.attributes.versionString === VERSION);
      if (now && EDITABLE.includes(state(now))) return run({ apply, build, resubmit: false, commit, version, shots, gate, wait, fetch, token, log, root, text });
    }
    throw new Error(`pulled back, but ${VERSION} isn't editable after 6 minutes: run it again without resubmit`);
  }
  if (v && resubmit && state(v) === "IN_REVIEW") throw new Error(`refused: ${VERSION} is In Review already; Apple has started, so it can't be pulled back without losing the review`);
  if (pics && v && !EDITABLE.includes(state(v))) throw new Error(`refused: version ${VERSION} is ${state(v)}: its screenshots can't be changed now (only an editable version's are; the live version's never)`);
  if (v && BUSY.includes(state(v))) { log(`  Version ${VERSION} is ${state(v)} already: nothing to do.`); return { state: state(v) }; }
  if (v && !EDITABLE.includes(state(v))) { log(`  Version ${VERSION} is ${state(v)}: nothing to do.`); return { state: state(v) }; }
  const busy = vers.find((x) => x !== v && BUSY.includes(state(x)));
  if (busy) throw new Error(`refused: version ${busy.attributes.versionString} is ${state(busy)}; wait for it first`);
  const other = vers.find((x) => x !== v && EDITABLE.includes(state(x)));
  if (!v && other) throw new Error(`refused: version ${other.attributes.versionString} is open (${state(other)}); Apple allows one, so rename or remove it in App Store Connect`);
  const open = (await api.call("GET", `v1/apps/${APP.id}/reviewSubmissions?filter[platform]=IOS&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW,UNRESOLVED_ISSUES&limit=5`)).data || [];
  const inReview = open.find((s) => ["WAITING_FOR_REVIEW", "IN_REVIEW"].includes(s.attributes.state));
  if (inReview) throw new Error(`refused: a submission is ${inReview.attributes.state} already; wait for it first`);
  const draft = open[0] || null;

  const loc = v ? ((await api.call("GET", `v1/appStoreVersions/${v.id}/appStoreVersionLocalizations?limit=50`)).data || []).find((l) => l.attributes.locale === LOCALE) : null;
  const locOf = async (id) => ((await api.call("GET", `v1/appStoreVersions/${id}/appStoreVersionLocalizations?limit=50`)).data || []).find((l) => l.attributes.locale === LOCALE);
  const shotsNow = pics && loc ? await Shots.readSets(api, loc.id, "v1/") : {};
  const onV = v ? (await api.call("GET", `v1/appStoreVersions/${v.id}/build`).catch((e) => { if (e.status === 404) return { data: null }; throw e; })).data : null;

  // the build: newest processed 1.0.2 from Codemagic (5000+); not ready while a newer one is still processing
  const builds = ((await api.call("GET", `v1/builds?filter[app]=${APP.id}&filter[preReleaseVersion.version]=${VERSION}&filter[preReleaseVersion.platform]=IOS&sort=-uploadedDate&limit=20`)).data || [])
    .filter((x) => Number(x.attributes.version) > 5000 && !x.attributes.expired).sort((x, y) => Number(y.attributes.version) - Number(x.attributes.version));
  if (build != null && !/^\d+$/.test(String(build))) throw new Error("--build takes a build number");
  const b = builds.find((x) => x.attributes.processingState === "VALID" && (build == null || x.attributes.version === String(build)));
  if (b) await ProGuard.check(api, b); // never a Pro For Everyone build (E9 #3)
  const newer = builds.find((x) => x.attributes.processingState === "PROCESSING" && (build == null ? !b || Number(x.attributes.version) > Number(b.attributes.version) : x.attributes.version === String(build)));
  for (const x of builds.filter((x) => ["FAILED", "INVALID"].includes(x.attributes.processingState))) log(`  (build ${x.attributes.version} was turned down by Apple: ${x.attributes.processingState}; skipped)`);
  let notReady = null;
  if (newer) notReady = `build ${newer.attributes.version} is still processing at Apple`;
  else if (!b) notReady = build != null ? `build ${build} of ${VERSION} isn't processed in App Store Connect yet` : `no ${VERSION} build above 5000 in App Store Connect yet (Codemagic's siphon-testflight upload)`;
  else log(`  Build ${b.attributes.version} (processed, uploaded ${String(b.attributes.uploadedDate).slice(0, 16)}${build == null ? "; newest 5000+ in App Store Connect, pass --build to pin one" : ", as asked"})`);

  // ---- the plan ----
  const steps = [];
  if (!v) steps.push([`create version ${VERSION} (iOS, release ${releaseType})`, async (s) => { s.v = (await api.call("POST", "v1/appStoreVersions", { data: { type: "appStoreVersions", attributes: { platform: "IOS", versionString: VERSION, releaseType }, relationships: { app: { data: { type: "apps", id: APP.id } } } } })).data; }]);
  else if (v.attributes.releaseType !== releaseType) steps.push([`set version ${VERSION}'s release to ${releaseType}`, () => api.call("PATCH", `v1/appStoreVersions/${v.id}`, { data: { type: "appStoreVersions", id: v.id, attributes: { releaseType } } })]);
  if (!loc) steps.push([`set What's New (${LOCALE}, ${[...whatsNew].length} characters)`, async (s) => {
    const l = ((await api.call("GET", `v1/appStoreVersions/${s.v.id}/appStoreVersionLocalizations?limit=50`)).data || []).find((x) => x.attributes.locale === LOCALE); // Apple copies the live version's
    if (l) await api.call("PATCH", `v1/appStoreVersionLocalizations/${l.id}`, { data: { type: "appStoreVersionLocalizations", id: l.id, attributes: { whatsNew } } });
    else await api.call("POST", "v1/appStoreVersionLocalizations", { data: { type: "appStoreVersionLocalizations", attributes: { locale: LOCALE, whatsNew }, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: s.v.id } } } } });
  }]);
  else if ((loc.attributes.whatsNew || "").trim() !== whatsNew) steps.push([`set What's New (${LOCALE}, ${[...whatsNew].length} characters)`, () => api.call("PATCH", `v1/appStoreVersionLocalizations/${loc.id}`, { data: { type: "appStoreVersionLocalizations", id: loc.id, attributes: { whatsNew } } })]);
  else log(`  What's New (${LOCALE}) is already the release notes' text`);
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
  const dropStale = async (s) => {
    const l = await locOf(s.v.id);
    if (!l) return;
    const sets = await Shots.readSets(api, l.id, "v1/");
    for (const t of STALE_IPHONE) for (const x of (sets[t] || { shots: [] }).shots) await api.call("DELETE", `v1/appScreenshots/${x.id}`); // emptied, never the set itself
  };
  if (pics && !v) steps.push([`remove the older smaller-iPhone screenshot sets Apple copies from the live version (6.9" and 6.5" are scaled down for those)`, dropStale]);
  else if (pics) {
    const stale = STALE_IPHONE.filter((t) => shotsNow[t] && shotsNow[t].shots.length);
    if (stale.length) steps.push([`remove the old smaller-iPhone screenshots of ${VERSION} (${stale.map((t) => `${t}: ${shotsNow[t].shots.length}`).join(", ")}), so the new 6.9" and 6.5" ones show on those phones and on iPad`, dropStale]);
  }
  if (b) {
    if (b.attributes.usesNonExemptEncryption == null) steps.push(["answer export compliance: no non-exempt encryption", () => api.call("PATCH", `v1/builds/${b.id}`, { data: { type: "builds", id: b.id, attributes: { usesNonExemptEncryption: false } } })]);
    if (!onV || onV.id !== b.id) steps.push([`put build ${b.attributes.version} on version ${VERSION}`, (s) => api.call("PATCH", `v1/appStoreVersions/${s.v.id}/relationships/build`, { data: { type: "builds", id: b.id } })]);
  }
  steps.push([`add version ${VERSION} to ${draft ? "the open" : "a new"} review submission and submit it`, async (s) => {
    const sub = draft || (await api.call("POST", "v1/reviewSubmissions", { data: { type: "reviewSubmissions", attributes: { platform: "IOS" }, relationships: { app: { data: { type: "apps", id: APP.id } } } } })).data;
    try { await api.call("POST", "v1/reviewSubmissionItems", { data: { type: "reviewSubmissionItems", relationships: { reviewSubmission: { data: { type: "reviewSubmissions", id: sub.id } }, appStoreVersion: { data: { type: "appStoreVersions", id: s.v.id } } } } }); }
    catch (e) { if (!/already|ENTITY_ERROR.RELATIONSHIP.INVALID.*appStoreVersion/i.test(e.message)) throw e; }
    await api.call("PATCH", `v1/reviewSubmissions/${sub.id}`, { data: { type: "reviewSubmissions", id: sub.id, attributes: { submitted: true } } });
  }]);

  for (const [what] of steps) log(`  ${apply && !notReady ? "" : "Would: "}${what}`);
  if (!g.ok) throw new Error("the notes check failed (above): fix it before --apply" + (notReady ? `; also not ready yet: ${notReady}` : ""));
  if (notReady) throw new NotReady(`not ready yet: ${notReady}. Nothing was changed; run it again once the build shows "Ready to Submit" in TestFlight.`);
  if (!apply) { log("Run again with --apply to submit."); return { build: b.attributes.version, releaseType, steps: steps.map((s) => s[0]) }; }
  const s = { v };
  for (const [what, act] of steps) { await act(s); log(`  Done: ${what}`); }
  log(`  Submitted for App Review. Apple usually answers in 1-3 days; ${releaseType === "MANUAL" ? "release it by hand after approval." : "it goes live by itself once approved."}`);
  return { build: b.attributes.version, releaseType, steps: steps.map((x) => x[0]) };
}
module.exports = { ALLOWED, SHOT_ALLOWED, VERSION, run, notes, NotReady };

if (require.main === module) {
  const arg = (n) => { const x = process.argv.find((a) => a.startsWith(`--${n}=`)); return x ? x.slice(n.length + 3) || null : null; };
  run({ commit: arg("commit"), apply: process.argv.includes("--apply"), resubmit: process.argv.includes("--resubmit"), build: arg("build"), version: arg("version") || VERSION, shots: arg("shots"), token: require("./roomapp-ios/apple.js").token })
    .catch((e) => { console.log("::error::" + String(e.message || e)); process.exit(e instanceof NotReady ? 2 : 1); });
}
