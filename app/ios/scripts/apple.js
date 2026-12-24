// Asks App Store Connect the questions a TestFlight upload depends on, before Mac minutes are spent on it. Prints no secrets.
//   apple.js key <out.p8>    writes the key from $KEY_P8 as a proper .p8 file, even if its line breaks were lost on the way
//   apple.js check           is the key accepted, and are the two App IDs, App Groups and the app record there?
//   apple.js wait <build>    waits (up to 8 minutes) for Apple to finish processing that build
const crypto = require("crypto"), fs = require("fs");
const APP = "app.siphon.tanks", IDS = [APP, APP + ".widgets"];
const env = k => (process.env[k] || "").trim();
const sleep = s => new Promise(r => setTimeout(r, s * 1000));

function pem(text) {
  const m = /-----BEGIN PRIVATE KEY-----([\s\S]*?)-----END PRIVATE KEY-----/.exec(text.replace(/\\n/g, "\n"));
  if (!m) throw new Error("APP_STORE_CONNECT_KEY_P8 isn't a whole .p8 file: it starts with -----BEGIN PRIVATE KEY----- and has a matching END line. Copy all of the file's text into the secret.");
  const out = "-----BEGIN PRIVATE KEY-----\n" + m[1].replace(/\s+/g, "").match(/.{1,64}/g).join("\n") + "\n-----END PRIVATE KEY-----\n";
  try { crypto.createPrivateKey(out); } catch (e) { throw new Error("APP_STORE_CONNECT_KEY_P8 has the right first and last lines, but the middle is damaged. Copy the file's text again."); }
  return out;
}
function token() {
  const b = o => Buffer.from(JSON.stringify(o)).toString("base64url"), now = Math.floor(Date.now() / 1000);
  const body = b({ alg: "ES256", kid: env("KEY_ID"), typ: "JWT" }) + "." + b({ iss: env("ISSUER"), iat: now - 30, exp: now + 900, aud: "appstoreconnect-v1" });
  return body + "." + crypto.sign("sha256", Buffer.from(body), { key: pem(process.env.KEY_P8 || ""), dsaEncoding: "ieee-p1363" }).toString("base64url");
}
async function get(path) {
  const r = await fetch("https://api.appstoreconnect.apple.com/v1/" + path, { headers: { Authorization: "Bearer " + token() } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`Apple said ${r.status}: ` + (j.errors || []).map(x => `${x.code}: ${x.title}. ${x.detail || ""}`).join(" | ")); e.status = r.status; throw e; }
  return j;
}
const record = async () => (await get(`apps?filter[bundleId]=${APP}&fields[apps]=name,bundleId`)).data.find(a => a.attributes.bundleId === APP);

async function check() {
  const bad = [];
  let ids;
  try { ids = await get(`bundleIds?filter[identifier]=${APP}&include=bundleIdCapabilities&limit=50`); }
  catch (e) {
    if (e.status === 401) throw new Error(e.message + "\nThe key wasn't accepted: the key ID, issuer ID and .p8 file must all belong to the same Team key.");
    throw e;
  }
  const caps = new Map((ids.included || []).map(c => [c.id, c.attributes && c.attributes.capabilityType]));
  for (const id of IDS) {
    const b = ids.data.find(x => x.attributes.identifier === id);
    if (!b) { bad.push(`The App ID ${id} isn't registered.`); continue; }
    const has = ((b.relationships.bundleIdCapabilities || {}).data || []).map(c => caps.get(c.id) || c.id);
    console.log(`App ID ${id}: registered, ${has.some(c => /APP_GROUPS/.test(c)) ? "App Groups on" : "App Groups OFF"}`);
    if (!has.some(c => /APP_GROUPS/.test(c))) bad.push(`App Groups isn't on for ${id}.`);
    if (env("TEAM") && b.attributes.seedId && b.attributes.seedId !== env("TEAM")) console.log(`Note: APPLE_TEAM_ID differs from the prefix of ${id}. Check it if signing fails.`);
  }
  const a = await record();
  if (a) console.log(`App record: there ("${a.attributes.name}")`);
  else bad.push(`App Store Connect has no app record for ${APP} (My Apps → + → New App).`);
  if (bad.length) throw new Error("Missing on Apple's side:\n- " + bad.join("\n- "));
  console.log("Apple's side looks ready (it doesn't say here which App Group is chosen; signing shows that).");
}
async function wait(build) {
  const a = await record();
  for (let i = 0; i < 16; i++) {
    const b = (await get(`builds?filter[app]=${a.id}&filter[version]=${build}&fields[builds]=version,processingState`)).data[0];
    const s = b ? b.attributes.processingState : "not listed yet";
    console.log(`Build ${build}: ${s}`);
    if (s === "VALID") return console.log("It is in TestFlight.");
    if (s === "INVALID" || s === "FAILED") throw new Error("Apple turned the build down while processing it. The reason is in Apple's email to the account holder.");
    await sleep(30);
  }
  console.log("Apple is still processing it. It was uploaded; look in TestFlight later.");
}
const [what, arg] = process.argv.slice(2);
(async () => {
  if (what === "key") fs.writeFileSync(arg, pem(process.env.KEY_P8 || ""), { mode: 0o600 });
  else if (what === "check") await check();
  else if (what === "wait") await wait(arg);
  else throw new Error("apple.js key|check|wait");
})().catch(e => { console.log("::error::" + e.message); process.exit(1); });
