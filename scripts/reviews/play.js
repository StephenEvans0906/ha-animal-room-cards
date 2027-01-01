// Google Play reviews for the three apps (Android Publisher API v3), with a service account whose JSON key is in
// PLAY_REVIEWS_JSON. The JWT is signed here with Node's crypto (RS256): no npm packages. Prints nothing itself.
// Google only returns reviews from the last 7 days, and only those with text.
//   list(pkg, {fetch, key, since})        reviews down to `since` (ms), with whether a developer reply exists
//   reply(pkg, id, text, {fetch, key})    posts a reply (350 characters at most); refuses when one is already there
const crypto = require("crypto");
const API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/";
const SCOPE = "https://www.googleapis.com/auth/androidpublisher";
const MAX = 350;

function parseKey(raw) {
  if (!raw || !String(raw).trim()) return null;
  // Tolerate what a copy and paste adds: a byte-order mark, outer quotes, a base64 copy of the file.
  let t = String(raw).replace(/^\uFEFF/, "").trim(), k;
  if (/^["'][\s\S]*["']$/.test(t)) t = t.slice(1, -1).trim();
  if (!t.startsWith("{")) { try { const d = Buffer.from(t, "base64").toString("utf8").trim(); if (d.startsWith("{")) t = d; } catch (e) { /* not base64 */ } }
  try { k = JSON.parse(t); } catch (e) {
    // Shape only (public log): never any of the key's text.
    const shape = `${t.length} characters, starts with ${t.startsWith("{") ? "{" : "something else"}, ends with ${t.endsWith("}") ? "}" : "something else"}`;
    throw new Error(`PLAY_REVIEWS_JSON isn't valid JSON (${shape}): paste the whole key file`);
  }
  if (!k.client_email || !k.private_key) throw new Error("PLAY_REVIEWS_JSON has no client_email / private_key: use the service account's JSON key file");
  return k;
}
function jwt(key, now = Math.floor(Date.now() / 1000)) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = b({ alg: "RS256", typ: "JWT" }) + "." + b({ iss: key.client_email, scope: SCOPE, aud: key.token_uri || "https://oauth2.googleapis.com/token", iat: now - 30, exp: now + 3000 });
  return body + "." + crypto.sign("sha256", Buffer.from(body), key.private_key.replace(/\\n/g, "\n")).toString("base64url");
}
async function access(opt) {
  if (opt._access) return opt._access;
  const f = opt.fetch || fetch, key = opt.key;
  const r = await f(key.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt(key) }).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { const e = new Error(`Google sign-in said HTTP ${r.status}`); e.status = r.status; throw e; }
  opt._access = j.access_token;
  return j.access_token;
}
async function call(opt, path, init) {
  const tok = await access(opt);
  const r = await (opt.fetch || fetch)(API + path, { ...(init || {}), headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`Google Play said HTTP ${r.status}`); e.status = r.status; throw e; }
  return j;
}

const secs = (t) => (t && t.seconds ? Number(t.seconds) * 1000 : 0);
function shape(rev) {
  const user = (rev.comments || []).map((c) => c.userComment).find(Boolean) || {};
  const devc = (rev.comments || []).map((c) => c.developerComment).find(Boolean), dev = !!devc;
  const lang = user.reviewerLanguage || "";
  return { id: rev.reviewId, stars: user.starRating, title: "", body: (user.text || "").trim(), date: new Date(secs(user.lastModified) || 0).toISOString(),
    country: /[_-]([A-Za-z]{2})$/.test(lang) ? lang.slice(-2).toUpperCase() : "", lang, version: user.appVersionName || "", answered: dev, reply: (devc && devc.text) || "" };
}
const okPkg = (p) => /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(String(p));

async function list(pkg, opt = {}) {
  if (!okPkg(pkg)) throw new Error("Google Play: bad package name");
  const since = opt.since || 0, out = [];
  let token = "";
  for (let page = 0; page < 10; page++) {
    const j = await call(opt, `${pkg}/reviews?maxResults=100${token ? "&token=" + encodeURIComponent(token) : ""}`);
    out.push(...(j.reviews || []).map(shape));
    token = j.tokenPagination && j.tokenPagination.nextPageToken;
    if (!token) break;
  }
  return out.filter((r) => Date.parse(r.date) >= since);
}

async function reply(pkg, id, text, opt = {}) {
  if (!okPkg(pkg)) throw new Error("refused: bad package name");
  if (!/^[A-Za-z0-9:_.-]{1,200}$/.test(String(id))) throw new Error("refused: that isn't a Google Play review id");
  if (!text || !text.trim()) throw new Error("refused: the reply is empty");
  if (text.length > MAX) throw new Error(`refused: Google Play allows ${MAX} characters (this one is ${text.length})`);
  const cur = await call(opt, `${pkg}/reviews/${id}`);
  if (shape(cur).answered) throw new Error("refused: this review already has a reply (not overwritten)");
  await call(opt, `${pkg}/reviews/${id}:reply`, { method: "POST", body: JSON.stringify({ replyText: text }) });
  return "replied";
}

module.exports = { list, reply, jwt, parseKey, SCOPE, MAX };
