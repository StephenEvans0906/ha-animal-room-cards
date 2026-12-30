// Sends Siphon's iPhone version 1.0.2 to App Review through Apple's API:   node scripts/ios-submit-siphon.js [--apply]
// 1. finds (or creates) App Store version 1.0.2, 2. puts What's New from store/ios/release-1.0.2.md on its en-US
// localization, 3. picks the newest processed 1.0.2 build from Codemagic (build number above 5000, PRO_FOR_ALL "false"),
// 4. answers export compliance (no non-exempt encryption) if the build still asks, 5. puts the build on the version,
// 6. submits it (reviewSubmissions: create or reuse the draft, add the version, submitted: true).
// Release type: the same as the live version's (1.0.1); AFTER_APPROVAL if that one has none.
// Everything is read and checked before the first write. It refuses (exit 1) when another version is in review, and says
// "not ready yet" (exit 2, run it again later) while the build is still processing or not uploaded. --build=NNNN takes
// exactly that build (not ready until it is processed), so an older processed build can't go in by mistake. No products are sent:
// Siphon's Pro products are approved already. Without --apply it only reads and prints. Needs KEY_ID, ISSUER, KEY_P8.
// Reads nothing about sales or App Review contact details, and prints no key or token.
// --resubmit: when 1.0.2 is Waiting For Review (not In Review yet), pull it back first (the review submission is
// canceled, Apple puts the version back to Developer Rejected), then go on as above: new notes, the build asked for,
// submit again. It refuses once Apple has started (In Review). It costs the place in Apple's queue.
// The notes gate (scripts/notes-check.js) runs first: every user-facing commit since 1.0.1 up to the build's commit
// (--commit=<sha>, default HEAD) must be covered by What's New or skipped with a reason in
// docs/launch/notes/siphon-ios-1.0.2.json, checked against the exact text this script would send. With --apply a failure
// stops it before anything is read from or written to Apple; a dry run prints the gaps, the plan, and then fails.
const fs = require("fs"), path = require("path");
const { client } = require("./roomapp-ios/submit.js");
const APP = { id: "6851736963", bundle: "app.siphon.tanks", label: "Siphon" };
const VERSION = "1.0.2", LOCALE = "en-US", NOTES = "store/ios/release-1.0.2.md";
const ALLOWED = [
  /^GET v1\/apps\/(\d+)$/, /^GET v1\/apps\/(\d+)\/(appStoreVersions|reviewSubmissions)$/, /^GET v1\/builds$/,
  /^GET v1\/appStoreVersions\/[\w-]+\/(appStoreVersionLocalizations|build)$/,
  /^POST v1\/(appStoreVersions|appStoreVersionLocalizations|reviewSubmissions|reviewSubmissionItems)$/,
  /^PATCH v1\/(appStoreVersions|appStoreVersionLocalizations|builds|reviewSubmissions)\/[\w-]+$/, /^PATCH v1\/appStoreVersions\/[\w-]+\/relationships\/build$/,
];
const LIVE = ["READY_FOR_SALE", "READY_FOR_DISTRIBUTION"];
const BUSY = ["WAITING_FOR_REVIEW", "IN_REVIEW", "PENDING_DEVELOPER_RELEASE", "PENDING_APPLE_RELEASE", "ACCEPTED", "PROCESSING_FOR_DISTRIBUTION"];
const EDITABLE = ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "READY_FOR_REVIEW", "INVALID_BINARY"];
const state = (v) => v.attributes.appStoreState || v.attributes.appVersionState;
class NotReady extends Error {}

// What's New: the fenced block under "## What's New (Paste Into App Store Connect)"; the listing section must ask for nothing
function notes(text) {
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
const notesGate = ({ whatsNew, commit }) => require("./notes-check.js").check({ app: "siphon", store: "ios", version: VERSION, commit: commit || "HEAD", notesText: whatsNew });

async function run({ apply = false, build = null, resubmit = false, commit = null, gate = notesGate, wait = (ms) => new Promise((r) => setTimeout(r, ms)), fetch = globalThis.fetch, token, log = console.log, text = fs.readFileSync(path.join(__dirname, "..", NOTES), "utf8") }) {
  const api = client({ fetch, token, appId: APP.id, allowed: ALLOWED });
  const { whatsNew, listing } = notes(text);
  const g = gate({ whatsNew, commit });
  for (const l of g.lines) log(l);
  if (!g.ok && apply) throw new Error("refused: the release notes don't account for every user-facing change (the notes check above); nothing was read from or sent to Apple. Fix docs/launch/notes/siphon-ios-1.0.2.json or the notes first.");
  const a = (await api.call("GET", `v1/apps/${APP.id}?fields[apps]=bundleId`)).data;
  if (!a || a.attributes.bundleId !== APP.bundle) throw new Error(`refused: app ${APP.id} isn't ${APP.bundle}`);
  log(`${APP.label} (${APP.id}) iPhone ${VERSION}: App Review, ${apply ? "submitting" : "dry run, nothing is changed"}`);
  if (listing) log(`  Listing: ${listing} (screenshots are left as they are)`);

  // ---- read and check everything first ----
  const vers = (await api.call("GET", `v1/apps/${APP.id}/appStoreVersions?filter[platform]=IOS&limit=20`)).data || [];
  const v = vers.find((x) => x.attributes.versionString === VERSION);
  const live = vers.find((x) => LIVE.includes(state(x)));
  const releaseType = (live && ["MANUAL", "AFTER_APPROVAL"].includes(live.attributes.releaseType) && live.attributes.releaseType) || "AFTER_APPROVAL";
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
      if (now && EDITABLE.includes(state(now))) return run({ apply, build, resubmit: false, commit, gate, wait, fetch, token, log, text });
    }
    throw new Error(`pulled back, but ${VERSION} isn't editable after 6 minutes: run it again without resubmit`);
  }
  if (v && resubmit && state(v) === "IN_REVIEW") throw new Error(`refused: ${VERSION} is In Review already; Apple has started, so it can't be pulled back without losing the review`);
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
  const onV = v ? (await api.call("GET", `v1/appStoreVersions/${v.id}/build`).catch((e) => { if (e.status === 404) return { data: null }; throw e; })).data : null;

  // the build: newest processed 1.0.2 from Codemagic (5000+); not ready while a newer one is still processing
  const builds = ((await api.call("GET", `v1/builds?filter[app]=${APP.id}&filter[preReleaseVersion.version]=${VERSION}&filter[preReleaseVersion.platform]=IOS&sort=-uploadedDate&limit=20`)).data || [])
    .filter((x) => Number(x.attributes.version) > 5000 && !x.attributes.expired).sort((x, y) => Number(y.attributes.version) - Number(x.attributes.version));
  if (build != null && !/^\d+$/.test(String(build))) throw new Error("--build takes a build number");
  const b = builds.find((x) => x.attributes.processingState === "VALID" && (build == null || x.attributes.version === String(build)));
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
module.exports = { ALLOWED, run, notes, NotReady };

if (require.main === module) {
  const pin = process.argv.find((x) => x.startsWith("--build=")), at = process.argv.find((x) => x.startsWith("--commit="));
  run({ commit: at ? at.slice(9) || null : null, apply: process.argv.includes("--apply"), resubmit: process.argv.includes("--resubmit"), build: pin ? pin.slice(8) || null : null, token: require("./roomapp-ios/apple.js").token })
    .catch((e) => { console.log("::error::" + String(e.message || e)); process.exit(e instanceof NotReady ? 2 : 1); });
}
