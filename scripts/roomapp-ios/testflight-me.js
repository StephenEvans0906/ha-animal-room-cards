// Puts the account holder on an internal TestFlight group ("Me", every build) for each app id given, so the builds
// show up in the TestFlight app on Stephen's iPhone. Also answers export compliance (no non-exempt encryption) on the
// newest builds that are still missing it, which otherwise keeps a build out of TestFlight.
// Prints no secrets, names or email addresses: only group, build and tester states.
//   node scripts/roomapp-ios/testflight-me.js <apple app id> [<apple app id> ...]
const crypto = require("crypto");
const env = (k) => (process.env[k] || "").trim();
const IDS = process.argv.slice(2).filter((x) => /^\d{6,12}$/.test(x));
if (!IDS.length) { console.log("::error::testflight-me.js <apple app id> ..."); process.exit(1); }

function pem(text) {
  const m = /-----BEGIN PRIVATE KEY-----([\s\S]*?)-----END PRIVATE KEY-----/.exec(text.replace(/\\n/g, "\n"));
  if (!m) throw new Error("APP_STORE_CONNECT_KEY_P8 isn't a whole .p8 file.");
  return "-----BEGIN PRIVATE KEY-----\n" + m[1].replace(/\s+/g, "").match(/.{1,64}/g).join("\n") + "\n-----END PRIVATE KEY-----\n";
}
function token() {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), now = Math.floor(Date.now() / 1000);
  const body = b({ alg: "ES256", kid: env("KEY_ID"), typ: "JWT" }) + "." + b({ iss: env("ISSUER"), iat: now - 30, exp: now + 900, aud: "appstoreconnect-v1" });
  return body + "." + crypto.sign("sha256", Buffer.from(body), { key: pem(process.env.KEY_P8 || ""), dsaEncoding: "ieee-p1363" }).toString("base64url");
}
async function api(method, path, body) {
  const r = await fetch("https://api.appstoreconnect.apple.com/" + path, { method, headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`${method} ${path.split("?")[0]}: Apple said ${r.status}: ` + (j.errors || []).map((x) => `${x.code}: ${x.title}. ${(x.detail || "").replace(/\S+@\S+/g, "(an address)")}`).join(" | ")); e.status = r.status; throw e; }
  return j;
}

(async () => {
  let bad = 0;
  // the account holder (Stephen): internal testers must be App Store Connect users
  const users = (await api("GET", "v1/users?limit=50&fields[users]=roles,username,firstName,lastName")).data || [];
  const me = users.find((u) => (u.attributes.roles || []).includes("ACCOUNT_HOLDER")) || users[0];
  if (!me) throw new Error("no App Store Connect user found");
  console.log(`account holder found (${users.length} user${users.length === 1 ? "" : "s"} on the team)`);
  for (const app of IDS) {
    console.log(`\n== app ${app}`);
    try {
      // export compliance on recent builds
      const builds = (await api("GET", `v1/builds?filter[app]=${app}&sort=-uploadedDate&limit=5&fields[builds]=version,processingState,usesNonExemptEncryption,expired`)).data || [];
      for (const bl of builds) {
        const a = bl.attributes;
        if (a.processingState === "VALID" && !a.expired && a.usesNonExemptEncryption == null) {
          await api("PATCH", `v1/builds/${bl.id}`, { data: { type: "builds", id: bl.id, attributes: { usesNonExemptEncryption: false } } });
          console.log(`build ${a.version}: export compliance answered (no non-exempt encryption)`);
        } else console.log(`build ${a.version}: ${a.processingState}${a.expired ? ", expired" : ""}, compliance ${a.usesNonExemptEncryption == null ? "missing" : "set"}`);
      }
      // the internal group
      const groups = (await api("GET", `v1/apps/${app}/betaGroups?limit=50&fields[betaGroups]=name,isInternalGroup,hasAccessToAllBuilds`)).data || [];
      let g = groups.find((x) => x.attributes.isInternalGroup);
      if (!g) {
        g = (await api("POST", "v1/betaGroups", { data: { type: "betaGroups", attributes: { name: "Me", isInternalGroup: true, hasAccessToAllBuilds: true }, relationships: { app: { data: { type: "apps", id: app } } } } })).data;
        console.log(`made internal group "Me" (every build)`);
      } else console.log(`internal group "${g.attributes.name}" already there (every build: ${g.attributes.hasAccessToAllBuilds})`);
      // is the account holder in it?
      const testers = (await api("GET", `v1/betaGroups/${g.id}/betaTesters?limit=200&fields[betaTesters]=email`)).data || [];
      const email = String(me.attributes.username || "").toLowerCase();
      if (testers.some((t) => String(t.attributes.email || "").toLowerCase() === email)) console.log("account holder already a tester in it");
      else {
        await api("POST", "v1/betaTesters", { data: { type: "betaTesters", attributes: { email: me.attributes.username, firstName: me.attributes.firstName || "", lastName: me.attributes.lastName || "" }, relationships: { betaGroups: { data: [{ type: "betaGroups", id: g.id }] } } } });
        console.log("account holder added as a tester");
      }
      // what the builds look like to internal testers now
      for (const bl of builds.slice(0, 2)) {
        const d = (await api("GET", `v1/builds/${bl.id}/buildBetaDetail?fields[buildBetaDetails]=internalBuildState`)).data;
        console.log(`build ${bl.attributes.version}: internal testing ${d && d.attributes.internalBuildState}`);
      }
    } catch (e) { bad++; console.log(`::error::${e.message}`); }
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(`::error::${e.message}`); process.exit(1); });
