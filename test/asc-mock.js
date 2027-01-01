// A pretend App Store Connect for the listing tests (test3660-3669) and the room apps' submit test (test5411): answers the
// requests listing.js and scripts/roomapp-ios/submit.js make from an in-memory app, records every request in order, and
// never touches the network. Also a throwaway signing key and pretend screenshots.
// For submit.js: S.builds, S.iaps, S.groups ({ id, subs }), S.submissions; a version localization with a `ver` belongs to
// that version only (one without is every version's, as listing.js's tests have it), a screenshot set with a `loc` to that
// localization only; a new version gets a copy of the live version's localization and sets (as Apple does); with
// S.process, uploaded screenshots read as COMPLETE (Apple finished processing) from the next read on.
const crypto = require("crypto"), fs = require("fs"), os = require("os"), path = require("path"), zlib = require("zlib");
const BASE = "https://api.appstoreconnect.apple.com/v1/";

function state(appId = "6853262620", bundleId = "app.onemoretank.reptiles") {
  return {
    app: { type: "apps", id: appId, attributes: { bundleId, name: "Corkbark", contentRightsDeclaration: null } },
    infos: [{ type: "appInfos", id: "info-1", attributes: { state: "PREPARE_FOR_SUBMISSION" }, relationships: { primaryCategory: { data: null }, secondaryCategory: { data: null } } }],
    infoLocs: [{ type: "appInfoLocalizations", id: "il-1", attributes: { locale: "en-US", name: "Corkbark", subtitle: null, privacyPolicyUrl: null } }],
    age: { type: "ageRatingDeclarations", id: "age-1", attributes: { violenceCartoonOrFantasy: null, gunsOrOtherWeapons: null, lootBox: null, socialMedia: null, healthOrWellnessTopics: null, violenceRealistic: null, violenceRealisticProlongedGraphicOrSadistic: null, sexualContentOrNudity: null, sexualContentGraphicAndNudity: null, profanityOrCrudeHumor: null, horrorOrFearThemes: null, alcoholTobaccoOrDrugUseOrReferences: null, matureOrSuggestiveThemes: null, gamblingSimulated: null, gambling: null, contests: null, medicalOrTreatmentInformation: null, unrestrictedWebAccess: null, userGeneratedContent: null, messagingAndChat: null, parentalControls: null, ageAssurance: null, advertising: null, kidsAgeBand: null } },
    versions: [{ type: "appStoreVersions", id: "v-1", attributes: { platform: "IOS", versionString: "1.0", appVersionState: "PREPARE_FOR_SUBMISSION", copyright: null, releaseType: "MANUAL" } }],
    verLocs: [{ type: "appStoreVersionLocalizations", id: "vl-1", attributes: { locale: "en-US", description: null, keywords: null, promotionalText: null, supportUrl: null, marketingUrl: null, whatsNew: null } }],
    review: null, sets: [], shots: [], n: 0,
    builds: [], onBuild: {}, iaps: [], groups: [], submissions: [], process: false,
  };
}

function mock(S) {
  const calls = [];
  const json = (status, body) => ({ ok: status < 300, status, json: async () => body });
  const patch = (obj, body) => { Object.assign(obj.attributes, body.data.attributes || {}); for (const [k, v] of Object.entries(body.data.relationships || {})) obj.relationships[k] = v; return json(200, { data: obj }); };
  async function fetch(url, opt = {}) {
    const method = opt.method || "GET", body = opt.body && typeof opt.body === "string" ? JSON.parse(opt.body) : null;
    if (!url.startsWith(BASE)) { calls.push({ method, url, auth: opt.headers && opt.headers.Authorization, bytes: opt.body ? opt.body.length : 0 }); return json(200, {}); }
    const p = url.slice(BASE.length).split("?")[0];
    calls.push({ method, path: p, query: url.split("?")[1] || "", body, auth: opt.headers && opt.headers.Authorization });
    let m;
    const key = method + " " + p;
    if (key === `GET apps/${S.app.id}`) return json(200, { data: S.app });
    if (/^GET apps\/\d+$/.test(key)) return json(404, { errors: [{ code: "NOT_FOUND", title: "no app" }] });
    if (key === `GET apps/${S.app.id}/appInfos`) return json(200, { data: S.infos });
    if ((m = /^GET appInfos\/([\w-]+)$/.exec(key))) return json(200, { data: S.infos.find((i) => i.id === m[1]) });
    if (/^GET appInfos\/[\w-]+\/appInfoLocalizations$/.test(key)) return json(200, { data: S.infoLocs });
    if (/^GET appInfos\/[\w-]+\/ageRatingDeclaration$/.test(key)) return json(200, { data: S.age });
    if (key === `GET apps/${S.app.id}/appStoreVersions`) return json(200, { data: S.versions });
    if ((m = /^GET appStoreVersions\/([\w-]+)\/appStoreVersionLocalizations$/.exec(key))) return json(200, { data: S.verLocs.filter((l) => !l.ver || l.ver === m[1]) });
    if (/^GET appStoreVersions\/[\w-]+\/appStoreReviewDetail$/.test(key)) return S.review ? json(200, { data: S.review }) : json(404, { errors: [{ code: "NOT_FOUND", title: "none" }] });
    if ((m = /^GET appStoreVersionLocalizations\/([\w-]+)\/appScreenshotSets$/.exec(key))) return json(200, { data: S.sets.filter((s) => !s.loc || s.loc === m[1]) });
    if ((m = /^GET appScreenshotSets\/([\w-]+)\/appScreenshots$/.exec(key))) {
      const out = S.shots.filter((s) => s.set === m[1]).map((s) => s.data);
      const now = out.map((d) => ({ ...d, attributes: { ...d.attributes } }));
      if (S.process) for (const d of out) if ((d.attributes.assetDeliveryState || {}).state === "UPLOAD_COMPLETE") d.attributes.assetDeliveryState = { state: "COMPLETE" };
      return json(200, { data: now });
    }
    if (key === `PATCH apps/${S.app.id}`) return patch(S.app, body);
    if ((m = /^PATCH appInfos\/([\w-]+)$/.exec(key))) return patch(S.infos.find((i) => i.id === m[1]), body);
    if ((m = /^PATCH appInfoLocalizations\/([\w-]+)$/.exec(key))) return patch(S.infoLocs.find((i) => i.id === m[1]), body);
    if (key === `PATCH ageRatingDeclarations/${S.age.id}`) return patch(S.age, body);
    if ((m = /^PATCH appStoreVersions\/([\w-]+)$/.exec(key))) return patch(S.versions.find((i) => i.id === m[1]), body);
    if ((m = /^PATCH appStoreVersionLocalizations\/([\w-]+)$/.exec(key))) return patch(S.verLocs.find((i) => i.id === m[1]), body);
    if (key === "POST appStoreReviewDetails") { S.review = { type: "appStoreReviewDetails", id: "rd-1", attributes: { ...body.data.attributes } }; return json(201, { data: S.review }); }
    if ((m = /^PATCH appStoreReviewDetails\/([\w-]+)$/.exec(key))) return patch(S.review, body);
    if (key === "POST appScreenshotSets") { const s = { type: "appScreenshotSets", id: "set-" + ++S.n, attributes: { ...body.data.attributes } }; const rel = body.data.relationships && body.data.relationships.appStoreVersionLocalization; if (rel && S.verLocs.some((l) => l.ver)) s.loc = rel.data.id; S.sets.push(s); return json(201, { data: s }); }
    if (key === "POST appScreenshots") {
      const id = "shot-" + ++S.n, size = body.data.attributes.fileSize, half = Math.ceil(size / 2);
      const data = { type: "appScreenshots", id, attributes: { ...body.data.attributes, uploadOperations: [
        { method: "PUT", url: `https://upload.example.test/${id}/0`, offset: 0, length: half, requestHeaders: [{ name: "Content-Type", value: "image/png" }] },
        { method: "PUT", url: `https://upload.example.test/${id}/1`, offset: half, length: size - half, requestHeaders: [{ name: "Content-Type", value: "image/png" }] }] } };
      S.shots.push({ set: body.data.relationships.appScreenshotSet.data.id, data }); return json(201, { data });
    }
    if ((m = /^PATCH appScreenshots\/([\w-]+)$/.exec(key))) { const s = S.shots.find((x) => x.data.id === m[1]).data; Object.assign(s.attributes, body.data.attributes, { assetDeliveryState: { state: "UPLOAD_COMPLETE" } }); delete s.attributes.uploadOperations; return json(200, { data: s }); }
    if ((m = /^DELETE appScreenshots\/([\w-]+)$/.exec(key))) { S.shots = S.shots.filter((x) => x.data.id !== m[1]); return { ok: true, status: 204, json: async () => ({}) }; }
    // submit.js (test5411)
    if (key === "GET builds") return json(200, { data: S.builds });
    if ((m = /^GET builds\/([\w-]+)\/betaBuildLocalizations$/.exec(key))) return json(200, { data: (S.betaLoc || {})[m[1]] || [] });
    if ((m = /^GET appStoreVersions\/([\w-]+)\/build$/.exec(key))) return S.onBuild[m[1]] ? json(200, { data: S.onBuild[m[1]] }) : json(404, { errors: [{ code: "NOT_FOUND", title: "no build" }] });
    if (key === `GET apps/${S.app.id}/inAppPurchasesV2`) return json(200, { data: S.iaps });
    if (key === `GET apps/${S.app.id}/subscriptionGroups`) return json(200, { data: S.groups.map((g) => ({ type: "subscriptionGroups", id: g.id, attributes: { referenceName: g.id } })) });
    if ((m = /^GET subscriptionGroups\/([\w-]+)\/subscriptions$/.exec(key))) return json(200, { data: (S.groups.find((g) => g.id === m[1]) || { subs: [] }).subs });
    if (key === `GET apps/${S.app.id}/reviewSubmissions`) return json(200, { data: S.submissions });
    if (key === "POST appStoreVersions") {
      const v = { type: "appStoreVersions", id: "v-" + ++S.n, attributes: { ...body.data.attributes, appVersionState: "PREPARE_FOR_SUBMISSION" } };
      const live = S.versions.find((x) => ["READY_FOR_SALE", "READY_FOR_DISTRIBUTION"].includes(x.attributes.appVersionState || x.attributes.appStoreState));
      S.versions.push(v);
      for (const l of S.verLocs.filter((x) => live && x.ver === live.id)) {
        const nl = { type: "appStoreVersionLocalizations", id: "vl-" + ++S.n, ver: v.id, attributes: { ...l.attributes, whatsNew: null } };
        S.verLocs.push(nl);
        for (const set of S.sets.filter((x) => x.loc === l.id)) {
          const ns = { type: "appScreenshotSets", id: "set-" + ++S.n, loc: nl.id, attributes: { ...set.attributes } };
          S.sets.push(ns);
          for (const sh of S.shots.filter((x) => x.set === set.id)) S.shots.push({ set: ns.id, data: { type: "appScreenshots", id: "shot-" + ++S.n, attributes: { ...sh.data.attributes } } });
        }
      }
      return json(201, { data: v });
    }
    if (key === "POST appStoreVersionLocalizations") { const l = { type: "appStoreVersionLocalizations", id: "vl-" + ++S.n, ver: body.data.relationships.appStoreVersion.data.id, attributes: { ...body.data.attributes } }; S.verLocs.push(l); return json(201, { data: l }); }
    if ((m = /^PATCH appStoreVersions\/([\w-]+)\/relationships\/build$/.exec(key))) { S.onBuild[m[1]] = S.builds.find((b) => b.id === body.data.id); return { ok: true, status: 204, json: async () => ({}) }; }
    if ((m = /^PATCH builds\/([\w-]+)$/.exec(key))) { const b = S.builds.find((x) => x.id === m[1]); Object.assign(b.attributes, body.data.attributes); return json(200, { data: b }); }
    if (key === "POST reviewSubmissions") { const r = { type: "reviewSubmissions", id: "rs-" + ++S.n, attributes: { ...body.data.attributes, state: "READY_FOR_REVIEW" } }; S.submissions.push(r); return json(201, { data: r }); }
    if (key === "POST reviewSubmissionItems") return json(201, { data: { type: "reviewSubmissionItems", id: "rsi-" + ++S.n } });
    if ((m = /^PATCH reviewSubmissions\/([\w-]+)$/.exec(key))) { const r = S.submissions.find((x) => x.id === m[1]); if (body.data.attributes.submitted) r.attributes.state = "WAITING_FOR_REVIEW"; return json(200, { data: r }); }
    if (key === "POST inAppPurchaseSubmissions" || key === "POST subscriptionSubmissions") return json(201, { data: { id: "ps-" + ++S.n } });
    return json(400, { errors: [{ code: "UNEXPECTED", title: "the mock doesn't know " + key }] });
  }
  return { fetch, calls };
}

// a throwaway key and values in the right shapes, so the real token code runs
function secrets() {
  const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  return { KEY_ID: "ABCDE12345", ISSUER: "0f8e6a2c-1234-4d5e-9abc-0123456789ab", KEY_P8: privateKey.export({ type: "pkcs8", format: "pem" }) };
}
// a copy of an app's store folder with pretend PNG screenshots of the given sizes
function png(w, h, seed) {
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  const row = Buffer.alloc(w + 1, seed % 256); row[0] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array(8).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}
function store(app, shots = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "listing-"));
  const dir = path.join(root, "store", "ios-" + app);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "store", "ios-" + app, "listing.md"), path.join(dir, "listing.md"));
  for (const [size, list] of Object.entries(shots)) {
    fs.mkdirSync(path.join(dir, "screenshots", size), { recursive: true });
    list.forEach(([name, w, h], i) => fs.writeFileSync(path.join(dir, "screenshots", size, name), png(w, h, i + 1)));
  }
  return root;
}
module.exports = { state, mock, secrets, store, BASE };
