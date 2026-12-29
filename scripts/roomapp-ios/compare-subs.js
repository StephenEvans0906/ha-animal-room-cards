// Read-only: prints everything Apple's API shows about each app's subscriptions, to compare a working one (Siphon) with
// one stuck at Missing Metadata. Only GET requests, nothing is changed. Prints no key and no price amounts beyond counts.
//   compare-subs.js <app id> [<app id> ...]
const BASE = "https://api.appstoreconnect.apple.com/";
const OK = /^(6851736963|6853262620|6853262657)$/; // Siphon, Corkbark, Leaflitter only
async function main() {
  const { token } = require("./apple.js");
  const get = async (p) => { const r = await fetch(BASE + p, { headers: { Authorization: "Bearer " + token() } }); const j = await r.json().catch(() => ({})); return r.ok ? j : { error: r.status, codes: (j.errors || []).map((e) => e.code + " " + (e.detail || "")) }; };
  const short = (o) => JSON.stringify(o).slice(0, 600);
  for (const id of process.argv.slice(2)) {
    if (!OK.test(id)) { console.log("skip " + id); continue; }
    console.log(`==== app ${id}`);
    const groups = (await get(`v1/apps/${id}/subscriptionGroups?limit=20`)).data || [];
    for (const g of groups) {
      console.log(`group ${short(g.attributes)}`);
      const gl = await get(`v1/subscriptionGroups/${g.id}/subscriptionGroupLocalizations`);
      console.log(`  group localizations ${short((gl.data || []).map((x) => x.attributes))}`);
      const subs = (await get(`v1/subscriptionGroups/${g.id}/subscriptions?limit=20`)).data || [];
      for (const s of subs) {
        console.log(`  sub ${short(s.attributes)}`);
        for (const r of ["subscriptionLocalizations", "subscriptionAvailability", "appStoreReviewScreenshot", "introductoryOffers", "promotionalOffers", "images", "winBackOffers", "offerCodes"]) {
          const j = await get(`v1/subscriptions/${s.id}/${r}?limit=50`);
          const d = j.data; console.log(`    ${r}: ${j.error ? short(j) : Array.isArray(d) ? d.length + " " + short(d.map((x) => x.attributes)) : short(d && d.attributes)}`);
        }
        const pr = await get(`v1/subscriptions/${s.id}/prices?limit=200`);
        console.log(`    prices: ${pr.error ? short(pr) : (pr.data || []).length + " (meta " + short(pr.meta) + ")"}`);
        const av = await get(`v1/subscriptions/${s.id}/subscriptionAvailability`);
        if (av.data) { const t = await get(`v1/subscriptionAvailabilities/${av.data.id}/availableTerritories?limit=200`); console.log(`    territories: ${(t.data || []).length}`); }
      }
    }
    const iaps = (await get(`v1/apps/${id}/inAppPurchasesV2?limit=20`)).data || [];
    for (const i of iaps) console.log(`iap ${short(i.attributes)}`);
    const app = await get(`v1/apps/${id}?fields[apps]=subscriptionStatusUrl,subscriptionStatusUrlVersion,subscriptionStatusUrlForSandbox`);
    console.log(`app sub settings ${short(app.data && app.data.attributes)}`);
  }
}
main().catch((e) => { console.log("::error::" + e.message); process.exit(1); });
