// Asks Apple (App Store Server API) to send each app's test purchase notice to the link set in App Store Connect, so
// Stephen's phone shows "💰 <App>: Test From Apple: Purchase Pings Work". App Store Connect's page has no test button.
// Run by .github/workflows/siphon-status-url.yml with TEST=1. Prints only Apple's answer codes, never links or keys.
// Apple takes a team key here only if it has In-App Purchase access; if it says 401, the first real purchase is the test.
const crypto = require("crypto");
const { pem } = require("./roomapp-ios/apple.js");
const APPS = { Siphon: "app.siphon.tanks", Corkbark: "app.onemoretank.reptiles", Leaflitter: "app.onemoretank.isopods" };
const env = (k) => (process.env[k] || "").trim();
function token(bid) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), now = Math.floor(Date.now() / 1000);
  const body = b({ alg: "ES256", kid: env("KEY_ID"), typ: "JWT" }) + "." + b({ iss: env("ISSUER"), iat: now - 30, exp: now + 900, aud: "appstoreconnect-v1", bid });
  return body + "." + crypto.sign("sha256", Buffer.from(body), { key: pem(process.env.KEY_P8 || ""), dsaEncoding: "ieee-p1363" }).toString("base64url");
}
(async () => {
  const only = env("APPS").split(",").filter(Boolean);
  let bad = 0;
  for (const [name, bid] of Object.entries(APPS)) {
    if (only.length && !only.includes(name)) continue;
    const r = await fetch("https://api.storekit.itunes.apple.com/inApps/v1/notifications/test", { method: "POST", headers: { Authorization: "Bearer " + token(bid) } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) console.log(`${name}: Apple is sending the test notice`);
    else { bad++; console.log(`::warning::${name}: Apple said ${r.status}${j.errorCode ? " (" + j.errorCode + " " + (j.errorMessage || "") + ")" : ""}`); }
  }
  if (bad) process.exit(1);
})().catch((e) => { console.log("::error::" + e.message); process.exit(1); });
