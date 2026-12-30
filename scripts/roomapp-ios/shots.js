// iPhone screenshot upload through the App Store Connect API, shared by listing.js (Corkbark, Leaflitter) and
// ios-submit-siphon.js (Siphon): the files in a 6.9 / 6.5 folder, the sizes Apple takes, their MD5 checksums, and the
// replace sequence on one screenshot set (delete its old shots, upload the new ones in order, commit each with its
// checksum, then check Apple didn't turn one down). The callers decide which version and localization; this file only
// works on the set it is handed, through the caller's api (its request list still applies).
const fs = require("fs"), path = require("path"), crypto = require("crypto");

// The folder names are the display sizes in inches; Apple's 6.7" type also takes the 6.9" sizes.
const SHOTS = {
  "6.9": { type: "APP_IPHONE_67", sizes: ["1320x2868", "1290x2796"] },
  "6.5": { type: "APP_IPHONE_65", sizes: ["1284x2778", "1242x2688"] },
};
// iPad (docs/launch/ipad.md): the 13" set, Apple's APP_IPAD_PRO_3GEN_129 type (also shown on smaller iPads). Only an app with
// iPad on in store/ipad.json uploads it (sizes(app)); until then it is never sent, so an iPhone-only version stays as it is.
const IPAD = {
  "ipad-13": { type: "APP_IPAD_PRO_3GEN_129", sizes: ["2064x2752", "2048x2732"] },
};
const ALL = { ...SHOTS, ...IPAD };
// the display sizes one app's listing takes: the iPhone's two, and the iPad's when store/ipad.json turns iPad on for it
const sizes = (app) => (require("../ipad-family.js").ipad(app) ? ALL : SHOTS);

function png(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return buf.readUInt32BE(16) + "x" + buf.readUInt32BE(20);
}
// the PNGs of one folder in their numbered order (1-…, 2-…, 10-…); the Pro sheet is for App Review, not the listing
function list(d) {
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => /\.png$/i.test(f) && !/^pro-sheet/i.test(f))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map((f) => path.join(d, f));
}
// { "6.9": [files], "6.5": [files], "ipad-13"?: [files] } → the problems Apple would turn them down for
function check(files) {
  const bad = [];
  for (const [size, l] of Object.entries(files)) {
    if (l.length > 10) bad.push(`${size}": ${l.length} screenshots, Apple takes at most 10`);
    for (const f of l) {
      const d = png(fs.readFileSync(f)), ok = ALL[size].sizes.flatMap((s) => [s, s.split("x").reverse().join("x")]);
      if (!ok.includes(d)) bad.push(`${path.basename(f)} (${size}") is ${d || "not a PNG"}, not ${ALL[size].sizes.join(" or ")}`);
    }
  }
  return bad;
}
const md5 = (b) => crypto.createHash("md5").update(b).digest("hex");
function load(l) { const bufs = l.map((f) => fs.readFileSync(f)); return { files: l, bufs, sums: bufs.map(md5) }; }
// the set already holds exactly these files, in this order
const same = (now, sums) => now.length === sums.length && now.every((s, i) => s.attributes.sourceFileChecksum === sums[i]);

// one part of a screenshot to Apple's upload address (it takes no token)
async function uploadPart(fetch, op, buf) {
  if (!/^https:\/\//.test(op.url)) throw new Error("refused: an upload address that isn't https");
  const headers = {}; for (const h of op.requestHeaders || []) headers[h.name] = h.value;
  const r = await fetch(op.url, { method: op.method || "PUT", headers, body: buf.subarray(op.offset, op.offset + op.length) });
  if (!r.ok) throw new Error(`a screenshot part didn't upload (${r.status})`);
}

// The screenshot sets by display type for one version localization: { APP_IPHONE_67: { id, shots } }
async function readSets(api, locId, v1 = "") {
  const sets = {};
  for (const s of (await api.call("GET", `${v1}appStoreVersionLocalizations/${locId}/appScreenshotSets`)).data || []) {
    const shots = (await api.call("GET", `${v1}appScreenshotSets/${s.id}/appScreenshots`)).data || [];
    sets[s.attributes.screenshotDisplayType] = { id: s.id, shots };
  }
  return sets;
}

// Replaces the screenshots of one display type on one localization. set: { id, shots } as readSets gives it, or null
// (a new set is made). v1: the path prefix of the caller's api ("" for listing.js, "v1/" for the submit client).
// Returns the set's id.
async function replace(api, { locId, set, type, files, bufs, sums, size, v1 = "" }) {
  let setId = set && set.id;
  if (setId) for (const s of set.shots) await api.call("DELETE", `${v1}appScreenshots/${s.id}`);
  else setId = (await api.call("POST", `${v1}appScreenshotSets`, { data: { type: "appScreenshotSets", attributes: { screenshotDisplayType: type }, relationships: { appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: locId } } } } })).data.id;
  for (let i = 0; i < files.length; i++) {
    const buf = bufs[i], fileName = path.basename(files[i]);
    const res = (await api.call("POST", `${v1}appScreenshots`, { data: { type: "appScreenshots", attributes: { fileName, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: setId } } } } })).data;
    for (const op of res.attributes.uploadOperations || []) await api.upload(op, buf);
    await api.call("PATCH", `${v1}appScreenshots/${res.id}`, { data: { type: "appScreenshots", id: res.id, attributes: { uploaded: true, sourceFileChecksum: sums[i] } } });
  }
  const after = (await api.call("GET", `${v1}appScreenshotSets/${setId}/appScreenshots`)).data || [];
  const failed = after.filter((s) => ((s.attributes.assetDeliveryState || {}).state || "") === "FAILED");
  if (failed.length) throw new Error(`${size}": Apple couldn't process ${failed.map((s) => s.attributes.fileName).join(", ")}`);
  return setId;
}

module.exports = { SHOTS, IPAD, ALL, sizes, png, list, check, md5, load, same, uploadPart, readSets, replace };
