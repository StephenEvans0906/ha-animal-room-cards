// Read-only: for each app, its App Store versions (newest first) and, per localization, which screenshot sets it holds
// (display type, how many, the first file names, whether Apple finished processing them). Prints no keys or links.
// Run by .github/workflows/siphon-status-url.yml with SHOTS_CHECK=1 (Dec 30 2026: the live listing showed old screenshots).
const { token } = require("./roomapp-ios/apple.js");
const APPS = { Siphon: "6851736963", Corkbark: "6853262620", Leaflitter: "6853262657" };
async function get(p) {
  const r = await fetch("https://api.appstoreconnect.apple.com/v1/" + p, { headers: { Authorization: "Bearer " + token() } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Apple said ${r.status} for ${p.split("?")[0]}: ` + (j.errors || []).map((e) => e.detail || e.title).join("; "));
  return j;
}
(async () => {
  const only = (process.env.APPS || "").split(",").filter(Boolean);
  for (const [name, id] of Object.entries(APPS)) {
    if (only.length && !only.includes(name)) continue;
    const vs = (await get(`apps/${id}/appStoreVersions?limit=4&fields[appStoreVersions]=versionString,appStoreState,createdDate`)).data;
    for (const v of vs) {
      console.log(`${name} ${v.attributes.versionString}: ${v.attributes.appStoreState} (made ${String(v.attributes.createdDate).slice(0, 16)})`);
      const locs = (await get(`appStoreVersions/${v.id}/appStoreVersionLocalizations?fields[appStoreVersionLocalizations]=locale`)).data;
      for (const l of locs) {
        const sets = (await get(`appStoreVersionLocalizations/${l.id}/appScreenshotSets?fields[appScreenshotSets]=screenshotDisplayType`)).data;
        for (const s of sets) {
          const shots = (await get(`appScreenshotSets/${s.id}/appScreenshots?fields[appScreenshots]=fileName,assetDeliveryState`)).data;
          const st = [...new Set(shots.map((x) => ((x.attributes.assetDeliveryState || {}).state || "?")))].join("/");
          console.log(`   ${l.attributes.locale} ${s.attributes.screenshotDisplayType}: ${shots.length} (${st}) ${shots.slice(0, 3).map((x) => x.attributes.fileName).join(", ")}${shots.length > 3 ? ", …" : ""}`);
        }
      }
    }
  }
})().catch((e) => { console.log("::error::" + e.message); process.exit(1); });
