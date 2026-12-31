// test6311: store reviews, reply (scripts/reviews/run.js). Posts one reply on either store; refuses a review that
// already has one, a reply that is too long (iPhone 5970, Google Play 350) or that has a personal name, a sign-off
// or "owner" in it; logs only the outcome. The Google JWT is a well-formed RS256 token for the androidpublisher scope.
const assert = require("assert"), crypto = require("crypto");
const R = require("../scripts/reviews/run.js"), P = require("../scripts/reviews/play.js");
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const keyObj = { client_email: "reviews@x.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };
const KEY = JSON.stringify(keyObj);
const TEXT = "Glad the cycling guide helped. Fish-in cycling is coming in 1.0.4.";

function fake({ answered = false } = {}) {
  const calls = [];
  async function fetch(url, opt = {}) {
    const method = opt.method || "GET";
    calls.push({ url, method, body: opt.body });
    const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (url === "https://oauth2.googleapis.com/token") return ok({ access_token: "ya29.fake" });
    if (url === "https://api.appstoreconnect.apple.com/v1/customerReviews/r-1?include=response")
      return ok({ data: { type: "customerReviews", id: "r-1", relationships: { response: { data: answered ? { type: "customerReviewResponses", id: "x" } : null } } } });
    if (url === "https://api.appstoreconnect.apple.com/v1/customerReviewResponses" && method === "POST") return ok({ data: { id: "new" } });
    const base = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/app.onemoretank.isopods/reviews/gp:AOqp-1";
    if (url === base) return ok({ reviewId: "gp:AOqp-1", comments: [{ userComment: { text: "x", starRating: 4 } }].concat(answered ? [{ developerComment: { text: "y" } }] : []) });
    if (url === base + ":reply" && method === "POST") return ok({ result: { replyText: "z" } });
    return { ok: false, status: 404, json: async () => ({}) };
  }
  return { calls, fetch };
}
const posts = (F) => F.calls.filter((c) => c.method === "POST" && !/oauth2/.test(c.url));
const ios = (text, extra) => ({ MODE: "reply", STORE: "ios", APP: "siphon", ID: "r-1", TEXT: text, ...extra });
const gp = (text, extra) => ({ MODE: "reply", STORE: "play", APP: "leaflitter", ID: "gp:AOqp-1", TEXT: text, PLAY_REVIEWS_JSON: KEY, ...extra });

(async () => {
  // Apple: the exact body, the log says only "replied"
  let F = fake(), out = [];
  await R.main(ios(TEXT), { fetch: F.fetch, log: (s) => out.push(s), token: () => "t" });
  assert.deepStrictEqual(out, ["Siphon iPhone: replied"]);
  assert.strictEqual(posts(F).length, 1);
  assert.deepStrictEqual(JSON.parse(posts(F)[0].body), { data: { type: "customerReviewResponses", attributes: { responseBody: TEXT }, relationships: { review: { data: { type: "customerReviews", id: "r-1" } } } } });
  // Google Play: the exact body
  F = fake(); out = [];
  await R.main(gp(TEXT), { fetch: F.fetch, log: (s) => out.push(s) });
  assert.deepStrictEqual(out, ["Leaflitter Google Play: replied"]);
  assert.deepStrictEqual(JSON.parse(posts(F)[0].body), { replyText: TEXT });
  assert.strictEqual(posts(F)[0].url, "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/app.onemoretank.isopods/reviews/gp:AOqp-1:reply");

  // a reply already there: refused on both stores, nothing posted
  for (const env of [ios(TEXT), gp(TEXT)]) {
    F = fake({ answered: true });
    await assert.rejects(R.main(env, { fetch: F.fetch, log: () => {}, token: () => "t" }), /already has a (response|reply)/);
    assert.strictEqual(posts(F).length, 0, env.STORE + ": not overwritten");
  }
  // too long, forbidden words, sign-offs, empty: refused before anything is asked, and the text isn't in the message
  const refused = [
    [ios("a".repeat(5971)), /too long/], [gp("a".repeat(351)), /too long/], [gp(""), /empty/],
    [ios("Thanks for the kind words. – Stephen"), /personal name/], [gp("stephen here, thanks"), /personal name/],
    [ios("As the owner of the app, thanks."), /owner/], [gp("Thanks for trying it!\n- Alex"), /sign-off/],
    [ios("Thanks so much for this.\n\nCheers,\nAlex"), /sign-off/],
    [{ ...ios(TEXT), STORE: "web" }, /store must be/], [{ ...ios(TEXT), APP: "x" }, /app must be/], [{ ...ios(TEXT), ID: "../apps" }, /isn't an App Store review id/],
  ];
  for (const [env, re] of refused) {
    F = fake();
    const e = await R.main(env, { fetch: F.fetch, log: () => {}, token: () => "t" }).then(() => null, (x) => x);
    assert.ok(e && re.test(e.message) && /^refused/.test(e.message), `${JSON.stringify(env).slice(0, 80)}: ${e && e.message}`);
    if (env.TEXT && env.TEXT.length > 5) assert.ok(!e.message.includes(env.TEXT.slice(0, 20)), "the reply text isn't repeated");
    assert.strictEqual(posts(F).length, 0);
  }
  assert.strictEqual(R.replyProblem("ios", "a".repeat(5970)), "", "5970 is allowed on iPhone");
  assert.strictEqual(R.replyProblem("play", "a".repeat(350)), "", "350 is allowed on Google Play");
  assert.strictEqual(R.replyProblem("ios", "Thanks - the Top Off fix is in 1.0.4."), "", "a dash mid-sentence is fine");
  // Google Play not set up: refused with a clear line
  await assert.rejects(R.main(gp(TEXT, { PLAY_REVIEWS_JSON: "" }), { fetch: fake().fetch, log: () => {} }), /not set up yet/);

  // the JWT: three base64url parts, RS256 header, the right claims, a signature the public key accepts
  const now = 1798000000, t = P.jwt(keyObj, now), parts = t.split(".");
  assert.strictEqual(parts.length, 3);
  for (const p of parts) assert.ok(/^[A-Za-z0-9_-]+$/.test(p), "base64url");
  const dec = (s) => JSON.parse(Buffer.from(s, "base64url").toString());
  assert.deepStrictEqual(dec(parts[0]), { alg: "RS256", typ: "JWT" });
  const c = dec(parts[1]);
  assert.strictEqual(c.iss, keyObj.client_email); assert.strictEqual(c.scope, "https://www.googleapis.com/auth/androidpublisher");
  assert.strictEqual(c.aud, "https://oauth2.googleapis.com/token"); assert.ok(c.iat <= now && c.exp > now && c.exp - c.iat <= 3600);
  assert.ok(crypto.verify("sha256", Buffer.from(parts[0] + "." + parts[1]), publicKey, Buffer.from(parts[2], "base64url")), "signature verifies");
  // a key whose line breaks arrived as \n text still signs
  const flat = { ...keyObj, private_key: keyObj.private_key.replace(/\n/g, "\\n") };
  assert.ok(crypto.verify("sha256", Buffer.from(P.jwt(flat, now).split(".").slice(0, 2).join(".")), publicKey, Buffer.from(P.jwt(flat, now).split(".")[2], "base64url")));
  // the token exchange posts the jwt-bearer grant
  F = fake();
  await R.main(gp(TEXT), { fetch: F.fetch, log: () => {} });
  const ex = F.calls.find((x) => /oauth2/.test(x.url)), form = new URLSearchParams(ex.body);
  assert.strictEqual(form.get("grant_type"), "urn:ietf:params:oauth:grant-type:jwt-bearer");
  assert.strictEqual(form.get("assertion").split(".").length, 3);
  console.log("test6311 ok");
})().catch((e) => { console.error(e); process.exit(1); });
