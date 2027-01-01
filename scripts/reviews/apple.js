// App Store reviews for the three apps, through the App Store Connect API (the same key as the iPhone submits:
// KEY_ID / ISSUER / KEY_P8, signed by scripts/roomapp-ios/apple.js). Prints nothing itself; run.js logs counts only.
//   list(appleId, {fetch, token, since})  newest reviews down to `since` (ms), with whether a developer response exists
//                                          and its text (reply)
//   reply(id, text, {fetch, token})       posts a response; refuses when one is already there (never overwrites)
const API = "https://api.appstoreconnect.apple.com/v1/";
const MAX = 5970;

function bearer(opt) { return opt.token ? opt.token() : require("../roomapp-ios/apple.js").token(); }
async function call(opt, path, init) {
  const url = /^https:/.test(path) ? path : API + path;
  if (!url.startsWith(API)) throw new Error("Apple: unexpected next-page address");
  const r = await (opt.fetch || fetch)(url, { ...(init || {}), headers: { Authorization: "Bearer " + bearer(opt), "Content-Type": "application/json", ...((init || {}).headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`Apple said HTTP ${r.status}`); e.status = r.status; throw e; } // Apple's error text is left out: the log is public
  return j;
}

function answered(rev, included) {
  const rel = rev.relationships && rev.relationships.response;
  if (rel && rel.data) return true;
  return (included || []).some((x) => x.type === "customerReviewResponses" && x.relationships && x.relationships.review && x.relationships.review.data && x.relationships.review.data.id === rev.id);
}
// the developer response's text, when Apple included it (include=response)
function replyText(rev, included) {
  const rel = rev.relationships && rev.relationships.response && rev.relationships.response.data;
  const r = (included || []).find((x) => x.type === "customerReviewResponses" && ((rel && x.id === rel.id) || (x.relationships && x.relationships.review && x.relationships.review.data && x.relationships.review.data.id === rev.id)));
  return (r && r.attributes && r.attributes.responseBody) || "";
}
function shape(rev, included) {
  const a = rev.attributes || {};
  return { id: rev.id, stars: a.rating, title: a.title || "", body: a.body || "", date: a.createdDate || "", country: a.territory || "", answered: answered(rev, included), reply: replyText(rev, included) };
}

async function list(appleId, opt = {}) {
  if (!/^\d+$/.test(String(appleId))) throw new Error("Apple: bad app id");
  const since = opt.since || 0, out = [];
  let next = `apps/${appleId}/customerReviews?sort=-createdDate&limit=50&include=response`;
  for (let page = 0; next && page < 10; page++) {
    const j = await call(opt, next);
    const revs = (j.data || []).map((r) => shape(r, j.included));
    out.push(...revs);
    const last = revs[revs.length - 1];
    if (!last || Date.parse(last.date) < since) break;
    next = j.links && j.links.next;
  }
  return out.filter((r) => Date.parse(r.date) >= since);
}

async function reply(id, text, opt = {}) {
  if (!/^[A-Za-z0-9-]{1,100}$/.test(String(id))) throw new Error("refused: that isn't an App Store review id");
  if (!text || !text.trim()) throw new Error("refused: the reply is empty");
  if (text.length > MAX) throw new Error(`refused: Apple allows ${MAX} characters`);
  const j = await call(opt, `customerReviews/${id}?include=response`);
  if (!j.data) throw new Error("refused: review not found");
  if (answered(j.data, j.included)) throw new Error("refused: this review already has a response (not overwritten)");
  const body = { data: { type: "customerReviewResponses", attributes: { responseBody: text }, relationships: { review: { data: { type: "customerReviews", id } } } } };
  await call(opt, "customerReviewResponses", { method: "POST", body: JSON.stringify(body) });
  return "replied";
}

module.exports = { list, reply, answered, MAX };
