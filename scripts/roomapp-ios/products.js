// Sets up Corkbark's or Leaflitter's Pro products in App Store Connect, from the table in store/ios-<app>/listing.md
// ("In-App Purchases And The Subscription Group"), plus the app's price (Free) and availability (United States only).
//   products.js <corkbark|leaflitter> [--apply]
// Without --apply it only reads App Store Connect and prints what it would make. Each step first looks for what is already
// there and skips it, so running it again is safe. It never submits anything for review, never touches Siphon or any other
// app, and never deletes anything. Needs KEY_ID, ISSUER and KEY_P8 in the environment (as listing.js). Prints no key.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { APPS } = require("./listing.js");
const ROOT = path.join(__dirname, "..", "..");
const BASE = "https://api.appstoreconnect.apple.com/";
const LOCALE = "en-US", TERRITORY = "USA";

function parse(md, label) {
  const at = md.indexOf("## In-App Purchases And The Subscription Group");
  if (at < 0) throw new Error("listing.md has no In-App Purchases section");
  const sec = md.slice(at);
  const rows = [...sec.matchAll(/^\| (Non-Consumable|Auto-Renewable[^|]*?) \| ([^|]+?) \| `([a-z_]+)` \| ([^|]+?) \| \$([\d.]+) \| ([^|]+?) \|$/gm)].map((m) => ({
    kind: m[1].startsWith("Non") ? "lifetime" : "sub", refName: m[2].trim(), productId: m[3], period: /Year/.test(m[4]) ? "ONE_YEAR" : /Month/.test(m[4]) ? "ONE_MONTH" : null,
    price: m[5], displayName: m[6].trim(), level: Number((/level (\d)/.exec(m[1]) || [])[1] || 0), group: (/group `([^`]+)`/.exec(m[1]) || [])[1] || null,
  }));
  const d = /Descriptions \(55\): Lifetime `([^`]+)` · Yearly `([^`]+)` ·\s*\n?\s*Monthly `([^`]+)`/.exec(sec);
  if (!d) throw new Error("listing.md has no product descriptions");
  for (const r of rows) r.description = r.kind === "lifetime" ? d[1] : r.period === "ONE_YEAR" ? d[2] : d[3];
  const group = (/Subscription group: reference name `([^`]+)`, localization display name `([^`]+)`/.exec(sec) || []);
  if (rows.length !== 3 || !group[1]) throw new Error("listing.md's product table should have 3 rows and a subscription group");
  for (const r of rows) if (r.description.length > 55 || r.displayName.length > 30) throw new Error(`${r.productId}: name or description too long`);
  return { rows, groupRef: group[1], groupName: group[2], trial: /Introductory offer on Yearly only: \*\*Free\*\*, \*\*1 Week\*\*/.test(sec) };
}

// The only requests this script may make (path without the query). Anything else is refused.
const ALLOWED = [
  /^GET v1\/apps\/(\d+)$/, /^GET v1\/territories$/, /^GET v1\/apps\/(\d+)\/(inAppPurchasesV2|subscriptionGroups|appPricePoints|subscriptionGracePeriod|appPriceSchedule|appAvailabilityV2)$/,
  /^GET v1\/subscriptionGroups\/[\w-]+\/(subscriptions|subscriptionGroupLocalizations)$/,
  /^GET v2\/inAppPurchases\/[\w-]+\/(pricePoints|inAppPurchaseLocalizations|iapPriceSchedule|inAppPurchaseAvailability|appStoreReviewScreenshot)$/,
  /^GET v1\/subscriptionPricePoints\/[^/]+\/equalizations$/,
  /^GET v1\/subscriptions\/[\w-]+\/(pricePoints|subscriptionLocalizations|prices|subscriptionAvailability|introductoryOffers|appStoreReviewScreenshot)$/,
  /^POST v2\/inAppPurchases$/, /^POST v1\/(inAppPurchaseLocalizations|inAppPurchasePriceSchedules|inAppPurchaseAvailabilities|inAppPurchaseAppStoreReviewScreenshots)$/,
  /^POST v1\/(subscriptionGroups|subscriptionGroupLocalizations|subscriptions|subscriptionLocalizations|subscriptionPrices|subscriptionAvailabilities|subscriptionIntroductoryOffers|subscriptionAppStoreReviewScreenshots)$/,
  /^GET v1\/appPriceSchedules\/[^/]+\/manualPrices$/,
  /^POST v1\/appPriceSchedules$/, /^POST v2\/appAvailabilities$/,
  /^PATCH v1\/(inAppPurchaseAppStoreReviewScreenshots|subscriptionAppStoreReviewScreenshots|subscriptionGracePeriods)\/[\w-]+$/,
];
function client({ fetch, token, appId }) {
  let tok = null, made = 0;
  const bearer = () => { if (!tok || Date.now() - made > 600e3) { tok = token(); made = Date.now(); } return tok; };
  async function call(method, p, body) {
    const key = method + " " + p.split("?")[0];
    const m = ALLOWED.map((re) => re.exec(key)).find(Boolean);
    if (!m) throw new Error(`refused: ${key} isn't one of the product requests`);
    if (m[1] && /^\d+$/.test(m[1]) && m[1] !== appId) throw new Error(`refused: ${key} is another app`);
    const r = await fetch(BASE + p, { method, headers: { Authorization: "Bearer " + bearer(), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 204) return {};
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(`${key}: Apple said ${r.status}: ` + (j.errors || []).map((x) => `${x.code}: ${x.title}. ${x.detail || ""}`).join(" | ")); e.status = r.status; throw e; }
    return j;
  }
  async function upload(op, buf) {
    if (!/^https:\/\//.test(op.url)) throw new Error("refused: an upload address that isn't https");
    const headers = {}; for (const h of op.requestHeaders || []) headers[h.name] = h.value;
    const r = await fetch(op.url, { method: op.method || "PUT", headers, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!r.ok) throw new Error(`a review screenshot part didn't upload (${r.status})`);
  }
  return { call, upload };
}
const get = async (api, p) => { try { return await api.call("GET", p); } catch (e) { if (e.status === 404) return { data: null }; throw e; } };
const rel = (type, id) => ({ data: { type, id } });

async function pricePoint(api, p, price) {
  let next = p;
  while (next) {
    const j = await api.call("GET", next);
    const hit = (j.data || []).find((x) => x.attributes.customerPrice === price || Number(x.attributes.customerPrice) === Number(price));
    if (hit) return hit.id;
    next = j.links && j.links.next ? j.links.next.replace(BASE, "") : null;
  }
  throw new Error(`no ${TERRITORY} price point for $${price}`);
}

async function run({ app, apply = false, fetch = globalThis.fetch, token, log = console.log, root = ROOT }) {
  const A = APPS[app]; if (!A) throw new Error("app must be corkbark or leaflitter");
  const P = parse(fs.readFileSync(path.join(root, A.dir, "listing.md"), "utf8"), A.label);
  const shotPath = path.join(root, A.dir, "pro-sheet.png"), shot = fs.existsSync(shotPath) ? fs.readFileSync(shotPath) : null;
  const api = client({ fetch, token, appId: A.id });
  const a = (await api.call("GET", `v1/apps/${A.id}?fields[apps]=bundleId`)).data;
  if (!a || a.attributes.bundleId !== A.bundle) throw new Error(`refused: app ${A.id} isn't ${A.bundle}`);
  log(`${A.label} (${A.id}): Pro products, ${apply ? "making what's missing" : "dry run, nothing is changed"}`);
  const todo = [], done = [];
  const step = async (what, have, make) => { if (have) { done.push(what); return have; } todo.push(what); log(`  ${apply ? "Making" : "Would make"}: ${what}`); return apply ? await make() : null; };

  async function reviewShot(kind, ownerType, ownerId) {
    if (!shot || !ownerId) return;
    const base = kind === "iap" ? `v2/inAppPurchases/${ownerId}` : `v1/subscriptions/${ownerId}`;
    const cur = (await get(api, `${base}/appStoreReviewScreenshot`)).data;
    await step(`review screenshot for ${ownerType} ${ownerId}`, cur && cur.attributes && cur.attributes.assetDeliveryState && cur.attributes.assetDeliveryState.state !== "FAILED" ? cur : null, async () => {
      const t = kind === "iap" ? "inAppPurchaseAppStoreReviewScreenshots" : "subscriptionAppStoreReviewScreenshots";
      const r = (await api.call("POST", `v1/${t}`, { data: { type: t, attributes: { fileName: "pro-sheet.png", fileSize: shot.length }, relationships: { [kind === "iap" ? "inAppPurchaseV2" : "subscription"]: rel(kind === "iap" ? "inAppPurchases" : "subscriptions", ownerId) } } })).data;
      for (const op of r.attributes.uploadOperations || []) await api.upload(op, shot);
      await api.call("PATCH", `v1/${t}/${r.id}`, { data: { type: t, id: r.id, attributes: { uploaded: true, sourceFileChecksum: crypto.createHash("md5").update(shot).digest("hex") } } });
      return r;
    });
  }

  // ---- the app: Free, United States only
  const sched = (await get(api, `v1/apps/${A.id}/appPriceSchedule`)).data;
  // A new app answers with an empty schedule: count it as set only when it holds a price.
  const priced = sched && ((await get(api, `v1/appPriceSchedules/${sched.id}/manualPrices?limit=1`)).data || []).length > 0;
  await step("app price Free (USD 0)", priced ? sched : null, async () => {
    const pp = await pricePoint(api, `v1/apps/${A.id}/appPricePoints?filter[territory]=${TERRITORY}&limit=200`, "0.0");
    return (await api.call("POST", "v1/appPriceSchedules", { data: { type: "appPriceSchedules", relationships: { app: rel("apps", A.id), baseTerritory: rel("territories", TERRITORY), manualPrices: { data: [{ type: "appPrices", id: "${p0}" }] } } }, included: [{ type: "appPrices", id: "${p0}", attributes: { startDate: null }, relationships: { appPricePoint: rel("appPricePoints", pp) } }] })).data;
  });
  const avail = (await get(api, `v1/apps/${A.id}/appAvailabilityV2`)).data;
  await step("app availability: United States only", avail, async () => {
    // Apple wants every territory listed, each available or not
    const all = ((await api.call("GET", "v1/territories?limit=200")).data || []).map((t) => t.id);
    if (!all.includes(TERRITORY)) throw new Error("Apple's territory list has no " + TERRITORY);
    const inc = all.map((t, i) => ({ type: "territoryAvailabilities", id: "${t" + i + "}", attributes: { available: t === TERRITORY }, relationships: { territory: rel("territories", t) } }));
    return (await api.call("POST", "v2/appAvailabilities", { data: { type: "appAvailabilities", attributes: { availableInNewTerritories: false }, relationships: { app: rel("apps", A.id), territoryAvailabilities: { data: inc.map((x) => ({ type: x.type, id: x.id })) } } }, included: inc })).data;
  });

  // ---- lifetime (non-consumable)
  const L = P.rows.find((r) => r.kind === "lifetime");
  const iaps = (await api.call("GET", `v1/apps/${A.id}/inAppPurchasesV2?limit=200`)).data || [];
  const iap = await step(`non-consumable ${L.productId} "${L.refName}"`, iaps.find((x) => x.attributes.productId === L.productId), async () =>
    (await api.call("POST", "v2/inAppPurchases", { data: { type: "inAppPurchases", attributes: { name: L.refName, productId: L.productId, inAppPurchaseType: "NON_CONSUMABLE", familySharable: false }, relationships: { app: rel("apps", A.id) } } })).data);
  if (iap) {
    const locs = (await api.call("GET", `v2/inAppPurchases/${iap.id}/inAppPurchaseLocalizations`)).data || [];
    await step(`${L.productId} English name and description`, locs.find((x) => x.attributes.locale === LOCALE), async () =>
      (await api.call("POST", "v1/inAppPurchaseLocalizations", { data: { type: "inAppPurchaseLocalizations", attributes: { locale: LOCALE, name: L.displayName, description: L.description }, relationships: { inAppPurchaseV2: rel("inAppPurchases", iap.id) } } })).data);
    const ps = (await get(api, `v2/inAppPurchases/${iap.id}/iapPriceSchedule`)).data;
    await step(`${L.productId} price $${L.price}`, ps, async () => {
      const pp = await pricePoint(api, `v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=${TERRITORY}&limit=200`, L.price);
      return (await api.call("POST", "v1/inAppPurchasePriceSchedules", { data: { type: "inAppPurchasePriceSchedules", relationships: { inAppPurchase: rel("inAppPurchases", iap.id), baseTerritory: rel("territories", TERRITORY), manualPrices: { data: [{ type: "inAppPurchasePrices", id: "${p0}" }] } } }, included: [{ type: "inAppPurchasePrices", id: "${p0}", attributes: { startDate: null }, relationships: { inAppPurchasePricePoint: rel("inAppPurchasePricePoints", pp) } }] })).data;
    });
    const ia = (await get(api, `v2/inAppPurchases/${iap.id}/inAppPurchaseAvailability`)).data;
    await step(`${L.productId} sold in the United States`, ia, async () => (await api.call("POST", "v1/inAppPurchaseAvailabilities", { data: { type: "inAppPurchaseAvailabilities", attributes: { availableInNewTerritories: false }, relationships: { inAppPurchase: rel("inAppPurchases", iap.id), availableTerritories: { data: [{ type: "territories", id: TERRITORY }] } } } })).data);
    await reviewShot("iap", L.productId, iap.id);
  }

  // ---- the subscription group and its two subscriptions
  const groups = (await api.call("GET", `v1/apps/${A.id}/subscriptionGroups?limit=50`)).data || [];
  const g = await step(`subscription group "${P.groupRef}"`, groups.find((x) => x.attributes.referenceName === P.groupRef), async () =>
    (await api.call("POST", "v1/subscriptionGroups", { data: { type: "subscriptionGroups", attributes: { referenceName: P.groupRef }, relationships: { app: rel("apps", A.id) } } })).data);
  if (g) {
    const gl = (await api.call("GET", `v1/subscriptionGroups/${g.id}/subscriptionGroupLocalizations`)).data || [];
    await step(`group English name "${P.groupName}"`, gl.find((x) => x.attributes.locale === LOCALE), async () =>
      (await api.call("POST", "v1/subscriptionGroupLocalizations", { data: { type: "subscriptionGroupLocalizations", attributes: { locale: LOCALE, name: P.groupName }, relationships: { subscriptionGroup: rel("subscriptionGroups", g.id) } } })).data);
  }
  const subsNow = g ? (await api.call("GET", `v1/subscriptionGroups/${g.id}/subscriptions?limit=50`)).data || [] : [];
  for (const S of P.rows.filter((r) => r.kind === "sub").sort((x, y) => x.level - y.level)) {
    const s = await step(`subscription ${S.productId} "${S.refName}" (${S.period}, level ${S.level})`, subsNow.find((x) => x.attributes.productId === S.productId), async () =>
      (await api.call("POST", "v1/subscriptions", { data: { type: "subscriptions", attributes: { name: S.refName, productId: S.productId, subscriptionPeriod: S.period, groupLevel: S.level, familySharable: false }, relationships: { group: rel("subscriptionGroups", g.id) } } })).data);
    if (!s) continue;
    const sl = (await api.call("GET", `v1/subscriptions/${s.id}/subscriptionLocalizations`)).data || [];
    await step(`${S.productId} English name and description`, sl.find((x) => x.attributes.locale === LOCALE), async () =>
      (await api.call("POST", "v1/subscriptionLocalizations", { data: { type: "subscriptionLocalizations", attributes: { locale: LOCALE, name: S.displayName, description: S.description }, relationships: { subscription: rel("subscriptions", s.id) } } })).data);
    // Availability first: Apple refuses a price in a territory the subscription isn't sold in yet
    const sa = (await get(api, `v1/subscriptions/${s.id}/subscriptionAvailability`)).data;
    await step(`${S.productId} sold in the United States`, sa, async () => (await api.call("POST", "v1/subscriptionAvailabilities", { data: { type: "subscriptionAvailabilities", attributes: { availableInNewTerritories: false }, relationships: { subscription: rel("subscriptions", s.id), availableTerritories: { data: [{ type: "territories", id: TERRITORY }] } } } })).data);
    const pr = (await api.call("GET", `v1/subscriptions/${s.id}/prices?limit=5`)).data || [];
    await step(`${S.productId} price $${S.price}`, pr.length ? pr : null, async () => {
      const pp = await pricePoint(api, `v1/subscriptions/${s.id}/pricePoints?filter[territory]=${TERRITORY}&limit=200`, S.price);
      return (await api.call("POST", "v1/subscriptionPrices", { data: { type: "subscriptionPrices", attributes: { startDate: null, preserveCurrentPrice: false }, relationships: { subscription: rel("subscriptions", s.id), territory: rel("territories", TERRITORY), subscriptionPricePoint: rel("subscriptionPricePoints", pp) } } })).data;
    });
    // Apple keeps a subscription at Missing Metadata until it has a price in every territory (175), even though it is sold
    // only in the US: add Apple's own equivalents of the US price wherever one is missing.
    if (apply || pr.length) {
      const have = (await api.call("GET", `v1/subscriptions/${s.id}/prices?include=territory&limit=200`)).data || [];
      const priced = new Set(have.map((x) => x.relationships && x.relationships.territory && x.relationships.territory.data && x.relationships.territory.data.id).filter(Boolean));
      const usPP = await pricePoint(api, `v1/subscriptions/${s.id}/pricePoints?filter[territory]=${TERRITORY}&limit=200`, S.price);
      let eq = [], next = `v1/subscriptionPricePoints/${usPP}/equalizations?include=territory&limit=200`;
      while (next) { const j = await api.call("GET", next); eq = eq.concat(j.data || []); next = j.links && j.links.next ? j.links.next.replace(BASE, "") : null; }
      const todoEq = eq.map((x) => ({ pp: x.id, t: x.relationships && x.relationships.territory && x.relationships.territory.data && x.relationships.territory.data.id })).filter((x) => x.t && !priced.has(x.t));
      await step(`${S.productId} matching prices in ${todoEq.length} more territories`, todoEq.length ? null : true, async () => {
        for (const x of todoEq) await api.call("POST", "v1/subscriptionPrices", { data: { type: "subscriptionPrices", attributes: { startDate: null, preserveCurrentPrice: false }, relationships: { subscription: rel("subscriptions", s.id), territory: rel("territories", x.t), subscriptionPricePoint: rel("subscriptionPricePoints", x.pp) } } });
        return true;
      });
    }
    if (P.trial && S.period === "ONE_YEAR") {
      const io = (await api.call("GET", `v1/subscriptions/${s.id}/introductoryOffers?limit=5`)).data || [];
      await step(`${S.productId} free 1-week trial`, io.length ? io : null, async () => (await api.call("POST", "v1/subscriptionIntroductoryOffers", { data: { type: "subscriptionIntroductoryOffers", attributes: { duration: "ONE_WEEK", offerMode: "FREE_TRIAL", numberOfPeriods: 1, startDate: null, endDate: null }, relationships: { subscription: rel("subscriptions", s.id), territory: rel("territories", TERRITORY) } } })).data);
    }
    await reviewShot("sub", S.productId, s.id);
  }

  // ---- billing grace period: 16 days, all renewals, production and sandbox
  const gp = (await get(api, `v1/apps/${A.id}/subscriptionGracePeriod`)).data;
  if (gp) {
    const want = { optIn: true, sandboxOptIn: true, duration: "SIXTEEN_DAYS", renewalType: "ALL_RENEWALS" };
    const same = Object.entries(want).every(([k, v]) => gp.attributes[k] === v);
    await step("billing grace period 16 days", same ? gp : null, async () => (await api.call("PATCH", `v1/subscriptionGracePeriods/${gp.id}`, { data: { type: "subscriptionGracePeriods", id: gp.id, attributes: want } })).data);
  }

  log(`Already there: ${done.length}${done.length ? " (" + done.join("; ") + ")" : ""}`);
  log(todo.length ? (apply ? `Made ${todo.length}. Nothing was submitted for review.` : `Run again with --apply to make these ${todo.length}.`) : "Nothing to make.");
  log("Still by hand: App Privacy (Data Not Collected). The products go to review with the app's first version (Add for Review).");
  return { todo, done };
}
module.exports = { parse, ALLOWED, client, run };

if (require.main === module) {
  const args = process.argv.slice(2), app = args.find((x) => !x.startsWith("--"));
  if (!APPS[app]) { console.log("::error::products.js <corkbark|leaflitter> [--apply]"); process.exit(1); }
  run({ app, apply: args.includes("--apply"), token: require("./apple.js").token }).catch((e) => { console.log("::error::" + String(e.message || e)); process.exit(1); });
}
