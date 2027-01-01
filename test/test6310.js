// test6310: store reviews, fetch (scripts/reviews/run.js, docs/launch/reviews.md). Reviews from the last 8 days go to
// Home Assistant from both stores, as JSON kind "review" without the reviewer's name; answered ones carry
// answered: true and the reply's text (Jan 1 2027); older ones don't go (FETCH_DAYS reaches further); the public log
// has counts only; Google Play with no key is a soft skip.
const assert = require("assert"), crypto = require("crypto"), fs = require("fs"), path = require("path");
const R = require("../scripts/reviews/run.js");
const NOW = Date.parse("2026-12-31T12:00:00Z"), DAY = 86400000;
const iso = (d) => new Date(NOW - d * DAY).toISOString();
const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const KEY = JSON.stringify({ client_email: "reviews@x.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: "https://oauth2.googleapis.com/token" });
const HOOK = "https://ha.example/api/webhook/secret-hook-id";
const SECRET_WORDS = ["Thanks for the note", "Glad it helps", "Loved the cycling", "Great App", "NickName42", "Jane Doe", "Old one", "Already done", "secret-hook-id", "Crashes on open"];

function fake() {
  const sent = [], calls = [];
  async function fetch(url, opt = {}) {
    calls.push({ url, method: opt.method || "GET" });
    const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (url === HOOK) { sent.push(JSON.parse(opt.body)); return ok({}); }
    if (url === "https://oauth2.googleapis.com/token") return ok({ access_token: "ya29.fake" });
    let m = /^https:\/\/api\.appstoreconnect\.apple\.com\/v1\/apps\/(\d+)\/customerReviews\?/.exec(url);
    if (m) {
      if (m[1] !== "6851736963") return ok({ data: [] });
      assert.ok(/sort=-createdDate/.test(url) && /include=response/.test(url) && /limit=50/.test(url), url);
      return ok({
        data: [
          { type: "customerReviews", id: "r-new", attributes: { rating: 5, title: "Great App", body: "Loved the cycling", reviewerNickname: "NickName42", createdDate: iso(1), territory: "USA" }, relationships: { response: { data: null } } },
          { type: "customerReviews", id: "r-done", attributes: { rating: 4, title: "Already done", body: "x", reviewerNickname: "NickName42", createdDate: iso(2), territory: "GBR" }, relationships: { response: { data: { type: "customerReviewResponses", id: "resp1" } } } },
          { type: "customerReviews", id: "r-done2", attributes: { rating: 3, title: "Already done", body: "x", reviewerNickname: "NickName42", createdDate: iso(3), territory: "GBR" }, relationships: {} },
          { type: "customerReviews", id: "r-old", attributes: { rating: 2, title: "Old one", body: "x", reviewerNickname: "NickName42", createdDate: iso(9), territory: "USA" }, relationships: { response: { data: null } } },
        ],
        included: [{ type: "customerReviewResponses", id: "resp1", attributes: { responseBody: "Thanks for the note" } }, { type: "customerReviewResponses", id: "resp2", attributes: { responseBody: "Glad it helps" }, relationships: { review: { data: { type: "customerReviews", id: "r-done2" } } } }],
        links: { next: "https://api.appstoreconnect.apple.com/v1/apps/6851736963/customerReviews?cursor=abc" },
      });
    }
    m = /^https:\/\/androidpublisher\.googleapis\.com\/androidpublisher\/v3\/applications\/([a-z.]+)\/reviews\?maxResults=100/.exec(url);
    if (m) {
      assert.strictEqual(opt.headers.Authorization, "Bearer ya29.fake");
      if (m[1] !== "app.onemoretank.reptiles") return ok({});
      const sec = (d) => ({ seconds: String(Math.floor((NOW - d * DAY) / 1000)) });
      return ok({ reviews: [
        { reviewId: "gp:AOqpTOnew", authorName: "Jane Doe", comments: [{ userComment: { text: "\tCrashes on open " + "y".repeat(2000), lastModified: sec(0.5), starRating: 2, reviewerLanguage: "en_GB", appVersionName: "1.0.3" } }] },
        { reviewId: "gp:AOqpTOdone", authorName: "Jane Doe", comments: [{ userComment: { text: "Already done", lastModified: sec(1), starRating: 5 } }, { developerComment: { text: "Thanks", lastModified: sec(1) } }] },
      ] });
    }
    return { ok: false, status: 404, json: async () => ({}) };
  }
  return { sent, calls, fetch };
}

(async () => {
  // both stores set up
  let F = fake(), out = [];
  const env = { MODE: "fetch", SALES_HOOK: HOOK, KEY_ID: "K", ISSUER: "I", KEY_P8: "P", PLAY_REVIEWS_JSON: KEY };
  let bad = await R.main(env, { fetch: F.fetch, log: (s) => out.push(s), now: NOW, token: () => "apple.jwt" });
  assert.strictEqual(bad, 0, out.join("\n"));
  assert.deepStrictEqual(F.sent.map((p) => p.id).sort(), ["gp:AOqpTOdone", "gp:AOqpTOnew", "r-done", "r-done2", "r-new"], "every review from the last 8 days");
  assert.strictEqual(F.sent.find((p) => p.id === "r-done").reply, "Thanks for the note"); assert.strictEqual(F.sent.find((p) => p.id === "r-done").answered, true);
  assert.strictEqual(F.sent.find((p) => p.id === "r-done2").reply, "Glad it helps");
  assert.deepStrictEqual([F.sent.find((p) => p.id === "gp:AOqpTOdone").answered, F.sent.find((p) => p.id === "gp:AOqpTOdone").reply], [true, "Thanks"]);
  const a = F.sent.find((p) => p.id === "r-new");
  assert.deepStrictEqual(a, { kind: "review", app: "siphon", store: "ios", id: "r-new", stars: 5, title: "Great App", body: "Loved the cycling", date: "2026-12-30", country: "USA" });
  const g = F.sent.find((p) => p.store === "play");
  assert.strictEqual(g.app, "corkbark"); assert.strictEqual(g.stars, 2); assert.strictEqual(g.version, "1.0.3"); assert.strictEqual(g.country, "GB");
  assert.strictEqual(g.date, "2026-12-31"); assert.ok(g.body.startsWith("Crashes on open") && g.body.length === 1500, "body trimmed to 1500");
  for (const p of F.sent) { assert.ok(!/NickName42|Jane Doe/.test(JSON.stringify(p)), "no reviewer name"); assert.ok(!("nickname" in p) && !("author" in p)); }
  assert.strictEqual(F.calls.filter((c) => c.url.startsWith("https://oauth2")).length, 1, "one Google sign-in for the three apps");
  assert.ok(!F.calls.some((c) => /cursor=abc/.test(c.url)), "stops paging once past 8 days");
  assert.strictEqual(out.length, 6, out.join("\n"));
  assert.ok(out.includes("Siphon iPhone: 3 sent (2 already answered)"), out.join("\n"));
  assert.ok(out.includes("Corkbark Google Play: 2 sent (1 already answered)"), out.join("\n"));
  assert.ok(out.includes("Leaflitter iPhone: 0 sent (0 already answered)"));
  const log = out.join("\n");
  for (const w of SECRET_WORDS) assert.ok(!log.includes(w), "the log never has: " + w);

  // Google Play with no key: a soft skip, iPhone still sent
  F = fake(); out = [];
  bad = await R.main({ ...env, PLAY_REVIEWS_JSON: "" }, { fetch: F.fetch, log: (s) => out.push(s), now: NOW, token: () => "apple.jwt" });
  assert.strictEqual(bad, 0, "not a failure");
  assert.ok(out.includes("Google Play: not set up yet"), out.join("\n"));
  assert.deepStrictEqual(F.sent.map((p) => p.id), ["r-new", "r-done", "r-done2"]);
  assert.ok(!F.calls.some((c) => /google/.test(c.url)), "Google not asked");

  // FETCH_DAYS reaches further back (a run by hand, to fill in older reviews once)
  F = fake(); out = [];
  const paged = async (url, opt) => (/cursor=abc/.test(url) ? { ok: true, status: 200, json: async () => ({ data: [] }) } : F.fetch(url, opt));
  bad = await R.main({ ...env, PLAY_REVIEWS_JSON: "", FETCH_DAYS: "30" }, { fetch: paged, log: (s) => out.push(s), now: NOW, token: () => "apple.jwt" });
  assert.strictEqual(bad, 0); assert.ok(F.sent.some((p) => p.id === "r-old"), "the 9-day-old one with 30 days");

  // a broken key is a failure that names the secret, not its contents
  F = fake(); out = [];
  bad = await R.main({ ...env, PLAY_REVIEWS_JSON: "{not json" }, { fetch: F.fetch, log: (s) => out.push(s), now: NOW, token: () => "apple.jwt" });
  assert.ok(bad > 0 && out.some((l) => /PLAY_REVIEWS_JSON isn't valid JSON/.test(l)), out.join("\n"));

  // no hook: nothing read, nothing sent, not a failure
  F = fake(); out = [];
  bad = await R.main({ ...env, SALES_HOOK: "" }, { fetch: F.fetch, log: (s) => out.push(s), now: NOW, token: () => "apple.jwt" });
  assert.strictEqual(bad, 0); assert.strictEqual(F.calls.length, 0); assert.ok(/SALES_HOOK not set yet/.test(out[0]));

  // a store error is reported by status only, and the others carry on
  F = fake(); out = [];
  const err = async (url, opt) => /customerReviews/.test(url) ? { ok: false, status: 401, json: async () => ({ errors: [{ detail: "NickName42" }] }) } : F.fetch(url, opt);
  bad = await R.main(env, { fetch: err, log: (s) => out.push(s), now: NOW, token: () => "apple.jwt" });
  assert.strictEqual(bad, 3, out.join("\n"));
  assert.ok(out.includes("Siphon iPhone: couldn't read reviews (HTTP 401)"), out.join("\n"));
  assert.deepStrictEqual(F.sent.map((p) => p.id), ["gp:AOqpTOnew", "gp:AOqpTOdone"]);

  // the workflow: twice a day, by hand with the reply inputs, read-only, secrets as env, inputs never in a run line
  const wf = fs.readFileSync(path.join(__dirname, "../.github/workflows/store-reviews.yml"), "utf8");
  assert.ok(wf.includes('cron: "17 13 * * *"') && wf.includes('cron: "17 1 * * *"'), "schedule");
  for (const k of ["mode", "store", "app", "id", "text", "days"]) assert.ok(new RegExp(`\\n      ${k}:\\n`).test(wf), "input " + k);
  assert.ok(/permissions:\n  contents: read\n/.test(wf), "read only");
  assert.ok(/node-version: 22/.test(wf) && !/npm (ci|install)/.test(wf), "Node 22, nothing installed");
  for (const s of ["APP_STORE_CONNECT_KEY_ID", "APP_STORE_CONNECT_ISSUER_ID", "APP_STORE_CONNECT_KEY_P8", "SALES_HOOK", "PLAY_REVIEWS_JSON"]) assert.ok(wf.includes("secrets." + s), s);
  for (const line of wf.split("\n").filter((l) => /run:|echo/.test(l))) assert.ok(!/\$\{\{/.test(line), "no ${{ }} in a run line: " + line);
  console.log("test6310 ok");
})().catch((e) => { console.error(e); process.exit(1); });
