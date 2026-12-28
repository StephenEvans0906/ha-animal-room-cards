// Fills in the App Store Connect listing of Corkbark or Leaflitter (version 1.0, English (U.S.)) from the app's
// store/ios-<app>/listing.md, and uploads the screenshots in store/ios-<app>/screenshots/6.9 and /6.5.
//   listing.js <corkbark|leaflitter> [--apply] [--text-only|--shots-only]
// Without --apply it only reads App Store Connect and prints what it would change. It never submits for review and never
// touches pricing, in-app purchases, builds or any other app (every request is checked against a short list first).
// Needs KEY_ID, ISSUER and KEY_P8 (the .p8 text) in the environment, as apple.js. Prints no key, no token.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "..");
const BASE = "https://api.appstoreconnect.apple.com/v1/";
const APPS = {
  corkbark: { id: "6853262620", bundle: "app.onemoretank.reptiles", dir: "store/ios-corkbark", label: "Corkbark" },
  leaflitter: { id: "6853262657", bundle: "app.onemoretank.isopods", dir: "store/ios-leaflitter", label: "Leaflitter" },
};
const LOCALE = "en-US";
// The folder names are the display sizes in inches; Apple's 6.7" type also takes the 6.9" sizes.
const SHOTS = {
  "6.9": { type: "APP_IPHONE_67", sizes: ["1320x2868", "1290x2796"] },
  "6.5": { type: "APP_IPHONE_65", sizes: ["1284x2778", "1242x2688"] },
};
const LIMITS = { name: 30, subtitle: 30, promotionalText: 170, keywords: 100, description: 4000, notes: 4000, whatsNew: 4000 };
const EDITABLE = ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY"];
const len = (s) => [...(s || "")].length;

// ---------- listing.md ----------
const AGE_ENUM = ["violenceCartoonOrFantasy", "violenceRealistic", "violenceRealisticProlongedGraphicOrSadistic", "sexualContentOrNudity", "sexualContentGraphicAndNudity", "profanityOrCrudeHumor", "horrorOrFearThemes", "alcoholTobaccoOrDrugUseOrReferences", "matureOrSuggestiveThemes", "gamblingSimulated", "contests", "medicalOrTreatmentInformation", "gunsOrOtherWeapons"];
const AGE_WORDS = [
  [/violence/i, ["violenceCartoonOrFantasy", "violenceRealistic", "violenceRealisticProlongedGraphicOrSadistic"]],
  [/sexual|nudity/i, ["sexualContentOrNudity", "sexualContentGraphicAndNudity"]],
  [/profanity/i, ["profanityOrCrudeHumor"]],
  [/horror|fear/i, ["horrorOrFearThemes"]],
  [/alcohol|tobacco|drug/i, ["alcoholTobaccoOrDrugUseOrReferences"]],
  [/mature|suggestive/i, ["matureOrSuggestiveThemes"]],
  [/simulated gambling/i, ["gamblingSimulated"]],
  [/real gambling/i, ["gambling"]],
  [/contests/i, ["contests"]],
  [/medical|treatment/i, ["medicalOrTreatmentInformation"]],
  [/unrestricted web/i, ["unrestrictedWebAccess"]],
  [/user-generated/i, ["userGeneratedContent"]],
  [/messaging|chat/i, ["messagingAndChat"]],
  [/parental/i, ["parentalControls"]],
  [/age assurance/i, ["ageAssurance"]],
  [/advertising/i, ["advertising"]],
  // Added by Apple in 2026: a declaration without them is refused (409 ATTRIBUTE.REQUIRED)
  [/weapons/i, ["gunsOrOtherWeapons"]],
  [/loot box/i, ["lootBox"]],
  [/social media/i, ["socialMedia"]],
  [/health|wellness/i, ["healthOrWellnessTopics"]],
];
function parse(md) {
  const need = (re, what) => { const m = re.exec(md); if (!m) throw new Error(`listing.md has no ${what}`); return m; };
  const counted = (label) => need(new RegExp(`\\*\\*${label} \\(\\d+\\):\\*\\* (.+?) \\(\\d+\\)$`, "m"), label)[1].trim();
  const nextLine = (label) => { const i = md.indexOf(`**${label}`); if (i < 0) throw new Error(`listing.md has no ${label}`); return md.slice(md.indexOf("\n", i) + 1).split("\n")[0].trim(); };
  const block = (head) => { const i = md.indexOf(head); if (i < 0) throw new Error(`listing.md has no ${head}`); const a = md.indexOf("```\n", i) + 4; return md.slice(a, md.indexOf("\n```", a)); };
  const url = (label) => need(new RegExp(`\\*\\*${label}[^*]*:\\*\\* (https://\\S+)`), label)[1];
  const category = (s) => s.trim().toUpperCase().replace(/[^A-Z]+/g, "_");
  const cats = need(/\*\*Primary category:\*\* ([^·\n]+?) · \*\*Secondary:\*\* (.+)$/m, "categories");
  const contact = need(/\*\*Contact:\*\* ([^,\n]+), ([^\s,]+@[^\s,]+)/, "App Review contact");
  const who = contact[1].trim().split(/\s+/);
  const out = {
    version: need(/^## Version (\S+)/m, "version")[1],
    name: counted("Name"), subtitle: counted("Subtitle"),
    primaryCategory: category(cats[1]), secondaryCategory: category(cats[2]),
    contentRights: /\*\*Content rights:\*\*.*\bdoes not contain\b/i.test(md) ? "DOES_NOT_USE_THIRD_PARTY_CONTENT" : "USES_THIRD_PARTY_CONTENT",
    promotionalText: nextLine("Promotional text (170):"), keywords: nextLine("Keywords (100"),
    supportUrl: url("Support URL"), marketingUrl: url("Marketing URL"), privacyPolicyUrl: url("Privacy Policy URL"),
    copyright: need(/\*\*Copyright:\*\* (.+)$/m, "copyright")[1].trim(),
    releaseType: /\*\*Version release:\*\* Manually/i.test(md) ? "MANUAL" : "AFTER_APPROVAL",
    description: block("## Description (4000)"),
    whatsNew: block("### What's New In This Version"),
    review: { contactFirstName: who[0], contactLastName: who.slice(1).join(" "), contactEmail: contact[2], demoAccountRequired: !/\*\*Sign-in required:\*\* No/.test(md), notes: block("- **Notes:**") },
    age: {},
  };
  const sec = need(/^## Age Rating[^\n]*\n([\s\S]*?)(?=\n## )/m, "Age Rating section")[1];
  for (const line of sec.split("\n").filter((l) => l.startsWith("- "))) {
    for (const part of line.slice(2).split(" · ")) {
      const i = part.indexOf(": "); if (i < 0) continue;
      const label = part.slice(0, i);
      if (/in-app purchases/i.test(label)) continue;
      const answers = [...part.slice(i).matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1]);
      if (!answers.length || answers.some((a) => !/^(None|No)$/.test(a))) throw new Error(`Age Rating "${label}": only None or No answers are supported here, set it by hand`);
      for (const [re, keys] of AGE_WORDS) if (re.test(label)) for (const k of keys) out.age[k] = AGE_ENUM.includes(k) ? "NONE" : false;
    }
  }
  return out;
}
function problems(L) {
  const bad = [];
  for (const [k, max] of Object.entries(LIMITS)) { const v = k === "notes" ? L.review.notes : L[k]; if (!v || len(v) > max) bad.push(`${k} is ${len(v)} characters (1 to ${max})`); }
  if (/\s/.test(L.keywords) || /,,|^,|,$/.test(L.keywords)) bad.push("keywords: commas only, no spaces");
  for (const k of ["supportUrl", "marketingUrl", "privacyPolicyUrl"]) if (!/^https:\/\/[^\s]+$/.test(L[k])) bad.push(`${k} isn't an https link`);
  if (!L.copyright) bad.push("copyright is empty");
  if (!/^[A-Z_]+$/.test(L.primaryCategory) || !/^[A-Z_]+$/.test(L.secondaryCategory)) bad.push("categories");
  if (!/@/.test(L.review.contactEmail) || !L.review.contactFirstName || !L.review.contactLastName) bad.push("App Review contact");
  if (Object.keys(L.age).length < 12) bad.push("Age Rating answers are missing");
  return bad;
}
function png(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return buf.readUInt32BE(16) + "x" + buf.readUInt32BE(20);
}
function shotFiles(dir, size) {
  const d = path.join(dir, "screenshots", size);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => /\.png$/i.test(f) && !/^pro-sheet/i.test(f)) // the Pro sheet is for App Review, not the listing
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map((f) => path.join(d, f));
}

// ---------- App Store Connect ----------
// The only requests this script may make. Anything else (submissions, builds, prices, purchases, other apps) is refused.
const ALLOWED = [
  /^GET apps\/(\d+)$/, /^GET apps\/(\d+)\/appInfos$/, /^GET apps\/(\d+)\/appStoreVersions$/, /^GET appInfos\/[\w-]+$/,
  /^GET appInfos\/[\w-]+\/(appInfoLocalizations|ageRatingDeclaration)$/,
  /^GET appStoreVersions\/[\w-]+\/(appStoreVersionLocalizations|appStoreReviewDetail)$/,
  /^GET appStoreVersionLocalizations\/[\w-]+\/appScreenshotSets$/, /^GET appScreenshotSets\/[\w-]+\/appScreenshots$/,
  /^PATCH apps\/(\d+)$/, /^PATCH (appInfos|appInfoLocalizations|ageRatingDeclarations|appStoreVersions|appStoreVersionLocalizations|appStoreReviewDetails|appScreenshots)\/[\w-]+$/,
  /^POST (appStoreReviewDetails|appScreenshotSets|appScreenshots)$/, /^DELETE appScreenshots\/[\w-]+$/,
];
function client({ fetch, token, appId }) {
  let tok = null, made = 0;
  const bearer = () => { if (!tok || Date.now() - made > 600e3) { tok = token(); made = Date.now(); } return tok; };
  async function call(method, p, body) {
    const bare = p.split("?")[0], key = method + " " + bare;
    const m = ALLOWED.map((re) => re.exec(key)).find(Boolean);
    if (!m) throw new Error(`refused: ${key} isn't one of the listing requests`);
    if (m[1] && /^\d+$/.test(m[1]) && m[1] !== appId) throw new Error(`refused: ${key} is another app`);
    if (method === "PATCH" && bare.startsWith("apps/") && Object.keys(body.data.attributes).some((k) => k !== "contentRightsDeclaration")) throw new Error("refused: only Content Rights is changed on the app");
    const r = await fetch(BASE + p, { method, headers: { Authorization: "Bearer " + bearer(), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 204) return {};
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(`${key}: Apple said ${r.status}: ` + (j.errors || []).map((x) => `${x.code}: ${x.title}. ${x.detail || ""}`).join(" | ")); e.status = r.status; throw e; }
    return j;
  }
  async function upload(op, buf) {
    if (!/^https:\/\//.test(op.url)) throw new Error("refused: an upload address that isn't https");
    const headers = {}; for (const h of op.requestHeaders || []) headers[h.name] = h.value; // Apple's upload address takes no token
    const r = await fetch(op.url, { method: op.method || "PUT", headers, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!r.ok) throw new Error(`a screenshot part didn't upload (${r.status})`);
  }
  return { call, upload };
}

async function read(api, A, L, files) {
  const app = (await api.call("GET", `apps/${A.id}?fields[apps]=bundleId,name,contentRightsDeclaration`)).data;
  if (!app || app.attributes.bundleId !== A.bundle) throw new Error(`refused: App Store Connect app ${A.id} is ${app ? app.attributes.bundleId : "missing"}, not ${A.bundle}`);
  const infos = (await api.call("GET", `apps/${A.id}/appInfos`)).data || [];
  const live = ["READY_FOR_DISTRIBUTION", "READY_FOR_SALE", "REPLACED_WITH_NEW_INFO"];
  const infoId = (infos.find((i) => !live.includes(i.attributes.state || i.attributes.appStoreState)) || infos[0] || {}).id;
  if (!infoId) throw new Error("the app has no App Information");
  const info = (await api.call("GET", `appInfos/${infoId}?include=primaryCategory,secondaryCategory`)).data;
  const infoLoc = ((await api.call("GET", `appInfos/${infoId}/appInfoLocalizations`)).data || []).find((x) => x.attributes.locale === LOCALE);
  if (!infoLoc) throw new Error(`App Information has no ${LOCALE} localization`);
  const age = (await api.call("GET", `appInfos/${infoId}/ageRatingDeclaration`)).data;
  const version = ((await api.call("GET", `apps/${A.id}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${encodeURIComponent(L.version)}`)).data || [])[0];
  if (!version) throw new Error(`there is no iOS version ${L.version} in App Store Connect`);
  const state = version.attributes.appVersionState || version.attributes.appStoreState;
  if (!EDITABLE.includes(state)) throw new Error(`version ${L.version} is ${state}: its listing can't be changed now`);
  const verLoc = ((await api.call("GET", `appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data || []).find((x) => x.attributes.locale === LOCALE);
  if (!verLoc) throw new Error(`version ${L.version} has no ${LOCALE} localization`);
  let review = null;
  try { review = (await api.call("GET", `appStoreVersions/${version.id}/appStoreReviewDetail`)).data || null; } catch (e) { if (e.status !== 404) throw e; }
  const sets = {};
  if (files) {
    for (const s of (await api.call("GET", `appStoreVersionLocalizations/${verLoc.id}/appScreenshotSets`)).data || []) {
      const shots = (await api.call("GET", `appScreenshotSets/${s.id}/appScreenshots`)).data || [];
      sets[s.attributes.screenshotDisplayType] = { id: s.id, shots };
    }
  }
  return { app, info, infoLoc, age, version, verLoc, review, sets };
}

function plan(L, cur, A, files, want, root) {
  const rel = (x) => (x && x.data ? x.data.id : null);
  const steps = [], same = [], missing = [], skipped = [];
  const fields = (title, type, id, now, to) => {
    const attributes = {};
    for (const [k, v] of Object.entries(to)) {
      const was = now[k] === undefined ? null : now[k];
      if (was === v) same.push(`${title} › ${k}`); else { attributes[k] = v; steps.push({ title: `${title} › ${k}`, was, v }); }
    }
    return Object.keys(attributes).length ? { type, id, attributes } : null;
  };
  const writes = [];
  if (want.text) {
    const push = (w, method, p) => { if (w) writes.push({ method, path: p, body: { data: w } }); };
    push(fields("App", "apps", A.id, cur.app.attributes, { contentRightsDeclaration: L.contentRights }), "PATCH", `apps/${A.id}`);
    const r = cur.info.relationships || {}, cats = {};
    for (const k of ["primaryCategory", "secondaryCategory"]) {
      if (rel(r[k]) === L[k]) same.push(`App Information › ${k}`);
      else { cats[k] = { data: { type: "appCategories", id: L[k] } }; steps.push({ title: `App Information › ${k}`, was: rel(r[k]), v: L[k] }); }
    }
    if (Object.keys(cats).length) writes.push({ method: "PATCH", path: `appInfos/${cur.info.id}`, body: { data: { type: "appInfos", id: cur.info.id, relationships: cats } } });
    push(fields("App Information", "appInfoLocalizations", cur.infoLoc.id, cur.infoLoc.attributes, { name: L.name, subtitle: L.subtitle, privacyPolicyUrl: L.privacyPolicyUrl }), "PATCH", `appInfoLocalizations/${cur.infoLoc.id}`);
    const ageNow = (cur.age && cur.age.attributes) || {}, ageTo = {};
    for (const [k, v] of Object.entries(L.age)) (k in ageNow ? (ageTo[k] = v) : missing.push(k));
    if (cur.age) push(fields("Age Rating", "ageRatingDeclarations", cur.age.id, ageNow, ageTo), "PATCH", `ageRatingDeclarations/${cur.age.id}`);
    push(fields(`Version ${L.version}`, "appStoreVersions", cur.version.id, cur.version.attributes, { copyright: L.copyright, releaseType: L.releaseType }), "PATCH", `appStoreVersions/${cur.version.id}`);
    push(fields(`Version ${L.version}`, "appStoreVersionLocalizations", cur.verLoc.id, cur.verLoc.attributes, { description: L.description, keywords: L.keywords, promotionalText: L.promotionalText, supportUrl: L.supportUrl, marketingUrl: L.marketingUrl }), "PATCH", `appStoreVersionLocalizations/${cur.verLoc.id}`);
    // Apple needs a contact phone number to save these. It comes from the APP_REVIEW_PHONE secret, never the public repo,
    // and is never printed. Without it the App Review contact is skipped and everything else still goes.
    const phone = String(process.env.REVIEW_PHONE || "").trim();
    if (cur.review) {
      push(fields("App Review", "appStoreReviewDetails", cur.review.id, cur.review.attributes, L.review), "PATCH", `appStoreReviewDetails/${cur.review.id}`);
      if (phone && !cur.review.attributes.contactPhone) { steps.push({ title: "App Review › contactPhone", was: null, v: "(from the APP_REVIEW_PHONE secret)" }); writes.push({ method: "PATCH", path: `appStoreReviewDetails/${cur.review.id}`, body: { data: { type: "appStoreReviewDetails", id: cur.review.id, attributes: { contactPhone: phone } } } }); }
    } else if (!phone) skipped.push("App Review contact (Apple needs a phone number: add the APP_REVIEW_PHONE secret, then run this again)");
    else {
      for (const [k, v] of Object.entries(L.review)) steps.push({ title: `App Review › ${k}`, was: null, v });
      steps.push({ title: "App Review › contactPhone", was: null, v: "(from the APP_REVIEW_PHONE secret)" });
      writes.push({ method: "POST", path: "appStoreReviewDetails", body: { data: { type: "appStoreReviewDetails", attributes: { ...L.review, contactPhone: phone }, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: cur.version.id } } } } } });
    }
  }
  const shots = [];
  if (want.shots) {
    for (const [size, S] of Object.entries(SHOTS)) {
      const list = files[size] || [], have = cur.sets[S.type];
      if (!list.length) { same.push(`Screenshots ${size}" (none in the repo yet, left as they are)`); continue; }
      const bufs = list.map((f) => fs.readFileSync(f)), sums = bufs.map((b) => crypto.createHash("md5").update(b).digest("hex"));
      const now = have ? have.shots : [];
      if (now.length === list.length && now.every((s, i) => s.attributes.sourceFileChecksum === sums[i])) { same.push(`Screenshots ${size}"`); continue; }
      steps.push({ title: `Screenshots ${size}" (${S.type})`, shots: `${now.length} now → ${list.length} from ${path.relative(root, path.dirname(list[0]))}: ${list.map((f) => path.basename(f)).join(", ")}` });
      shots.push({ size, S, set: have, files: list, bufs, sums });
    }
  }
  return { steps, same, writes, shots, missing, skipped };
}

const show = (v) => {
  if (v === null || v === undefined || v === "") return "(empty)";
  if (typeof v !== "string") return String(v);
  return len(v) > 70 || v.includes("\n") ? `${len(v)} characters, "${[...v.replace(/\s+/g, " ")].slice(0, 50).join("")}…"` : JSON.stringify(v);
};
function checkShots(files) {
  const bad = [];
  for (const [size, list] of Object.entries(files)) {
    if (list.length > 10) bad.push(`${size}": ${list.length} screenshots, Apple takes at most 10`);
    for (const f of list) {
      const d = png(fs.readFileSync(f)), ok = SHOTS[size].sizes.flatMap((s) => [s, s.split("x").reverse().join("x")]);
      if (!ok.includes(d)) bad.push(`${path.basename(f)} (${size}") is ${d || "not a PNG"}, not ${SHOTS[size].sizes.join(" or ")}`);
    }
  }
  return bad;
}

async function run({ app, apply = false, only = null, fetch, token, log = console.log, root = ROOT }) {
  const A = Object.values(APPS).find((x) => x.id === String(app)) || APPS[app];
  if (!A) throw new Error(`refused: ${app} isn't Corkbark (${APPS.corkbark.id}) or Leaflitter (${APPS.leaflitter.id}); this script changes no other app`);
  const want = { text: only !== "shots", shots: only !== "text" };
  const dir = path.join(root, A.dir), L = parse(fs.readFileSync(path.join(dir, "listing.md"), "utf8"));
  const bad = problems(L);
  if (bad.length) throw new Error("listing.md doesn't fit Apple's limits:\n- " + bad.join("\n- "));
  const files = {}; if (want.shots) for (const size of Object.keys(SHOTS)) files[size] = shotFiles(dir, size);
  const badShots = want.shots ? checkShots(files) : [];
  if (badShots.length) throw new Error("screenshots Apple would turn down:\n- " + badShots.join("\n- "));
  const api = client({ fetch, token, appId: A.id });
  const cur = await read(api, A, L, want.shots);
  // No APP_REVIEW_PHONE secret: use the App Review phone number already on Siphon's latest version (the same person).
  // Read-only and never printed; it stays only in this run's memory.
  if (!String(process.env.REVIEW_PHONE || "").trim() && !(cur.review && cur.review.attributes.contactPhone)) {
    try {
      const sip = client({ fetch, token, appId: "6851736963" });
      const vers = (await sip.call("GET", "apps/6851736963/appStoreVersions?limit=10")).data || [];
      for (const v of vers) {
        let rd = null; try { rd = (await sip.call("GET", `appStoreVersions/${v.id}/appStoreReviewDetail`)).data; } catch (e) { if (e.status !== 404) throw e; }
        const ph = rd && rd.attributes && rd.attributes.contactPhone;
        if (ph) { process.env.REVIEW_PHONE = ph; log("App Review phone: copied from Siphon's App Review details (not shown)"); break; }
      }
    } catch (e) { log(`App Review phone: couldn't read Siphon's (${String(e.message || e).slice(0, 120)})`); }
  }
  const p = plan(L, cur, A, files, want, root);
  log(`${A.label} (${A.id}, ${A.bundle}), version ${L.version}, ${LOCALE}: ${apply ? "writing" : "dry run, nothing is changed"}`);
  if (!p.steps.length) log("Nothing to change.");
  else { log(apply ? "Changing:" : "Would change:"); for (const s of p.steps) log(`  ${s.title}: ${s.shots || show(s.was) + " → " + show(s.v)}`); }
  if (p.same.length) log(`Already right: ${p.same.length} (${p.same.join(", ")})`);
  for (const k of p.skipped) log(`Skipped: ${k}`);
  if (p.missing.length) log(`Age Rating questions the API doesn't offer, check them by hand: ${p.missing.join(", ")}`);
  if (apply) {
    for (const w of p.writes) await api.call(w.method, w.path, w.body);
    for (const sh of p.shots) {
      let setId = sh.set && sh.set.id;
      if (setId) for (const s of sh.set.shots) await api.call("DELETE", `appScreenshots/${s.id}`);
      else setId = (await api.call("POST", "appScreenshotSets", { data: { type: "appScreenshotSets", attributes: { screenshotDisplayType: sh.S.type }, relationships: { appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: cur.verLoc.id } } } } })).data.id;
      for (let i = 0; i < sh.files.length; i++) {
        const buf = sh.bufs[i], fileName = path.basename(sh.files[i]);
        const res = (await api.call("POST", "appScreenshots", { data: { type: "appScreenshots", attributes: { fileName, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: setId } } } } })).data;
        for (const op of res.attributes.uploadOperations || []) await api.upload(op, buf);
        await api.call("PATCH", `appScreenshots/${res.id}`, { data: { type: "appScreenshots", id: res.id, attributes: { uploaded: true, sourceFileChecksum: sh.sums[i] } } });
      }
      const after = (await api.call("GET", `appScreenshotSets/${setId}/appScreenshots`)).data || [];
      const failed = after.filter((s) => ((s.attributes.assetDeliveryState || {}).state || "") === "FAILED");
      if (failed.length) throw new Error(`${sh.size}": Apple couldn't process ${failed.map((s) => s.attributes.fileName).join(", ")}`);
      log(`Screenshots ${sh.size}": ${sh.files.length} uploaded (Apple finishes processing them in a few minutes)`);
    }
    log("Done. Nothing was submitted for review.");
  } else if (p.steps.length) log("Run again with --apply to write these.");
  const hasPhone = (cur.review && cur.review.attributes.contactPhone) || process.env.REVIEW_PHONE;
  log("By hand in App Store Connect: " + [hasPhone ? null : "App Review contact phone number (it isn't in the repo)", "App Privacy answers (Data Not Collected)", "the build, prices, availability and in-app purchases (this script never touches them)", "Add for Review"].filter(Boolean).join("; "));
  return p;
}
module.exports = { APPS, SHOTS, LIMITS, ALLOWED, parse, problems, run, client };

if (require.main === module) {
  const args = process.argv.slice(2);
  const only = args.includes("--shots-only") ? "shots" : args.includes("--text-only") ? "text" : null;
  const unknown = args.slice(1).filter((a) => !["--apply", "--shots-only", "--text-only"].includes(a));
  (async () => {
    if (!args[0] || unknown.length || (args.includes("--shots-only") && args.includes("--text-only"))) throw new Error("listing.js <corkbark|leaflitter> [--apply] [--text-only|--shots-only]");
    const A = Object.values(APPS).find((x) => x.id === args[0]) || APPS[args[0]];
    if (!A) throw new Error(`refused: ${args[0]} isn't Corkbark (${APPS.corkbark.id}) or Leaflitter (${APPS.leaflitter.id}); this script changes no other app`);
    for (const k of ["KEY_ID", "ISSUER", "KEY_P8"]) if (!(process.env[k] || "").trim()) throw new Error(`${k} isn't set`);
    for (const k of ["KEY_ID", "ISSUER"]) process.env[k] = process.env[k].replace(/\s+/g, "");
    const { token } = require("./apple.js");
    await run({ app: args[0], apply: args.includes("--apply"), only, fetch: globalThis.fetch, token });
  })().catch((e) => { console.log("::error::" + e.message); process.exit(1); });
}
