// Store reviews for Siphon, Corkbark and Leaflitter (.github/workflows/store-reviews.yml; docs/launch/reviews.md).
//   MODE=fetch  every review from the last 8 days (FETCH_DAYS, 1 to 400, reaches further back on a run by hand), on both
//               stores, is sent to Home Assistant (SALES_HOOK, JSON kind "review"; Home Assistant drops ids it already
//               has). An answered one carries answered: true and the reply's text, so Home Assistant lists it as replied
//               without a ping (Jan 1 2027: the App Sales page shows replies too). The reviewer's name is never sent.
//   MODE=reply  STORE (ios|play), APP (siphon|corkbark|leaflitter), ID, TEXT: posts that one reply, after the checks below.
// The repository and its Actions logs are public: this prints counts, outcomes and HTTP statuses only, never review
// text, titles, names, reply text or the hook address.
const apple = require("./apple.js"), play = require("./play.js");

const APPS = {
  siphon: { name: "Siphon", apple: "6851736963", play: "app.siphon.tanks" },
  corkbark: { name: "Corkbark", apple: "6853262620", play: "app.onemoretank.reptiles" },
  leaflitter: { name: "Leaflitter", apple: "6853262657", play: "app.onemoretank.isopods" },
};
const STORES = { ios: "iPhone", play: "Google Play" };
const DAYS = 8, BODY = 1500;

// Replies are public and go out as the studio: no personal name, no sign-off, not "owner" (handoff-reviews.md).
function replyProblem(store, text) {
  const t = String(text || "");
  if (!t.trim()) return "the reply is empty";
  const max = store === "play" ? play.MAX : apple.MAX;
  if (t.length > max) return `too long for ${STORES[store]} (${t.length} of ${max} characters)`;
  if (/stephen/i.test(t)) return "it contains a personal name";
  if (/owner/i.test(t)) return 'it contains the word "owner"';
  if (/(^|\n)\s*[-–—~]+\s*[A-Z][\w.]*(\s+[A-Z][\w.]*)?\s*$/.test(t.trim())) return "it ends with a sign-off name";
  if (/\b(cheers|regards|best|sincerely|thanks|thank you|warmly|cordially)\s*,?\s*\n\s*[A-Z][\w.]*(\s+[A-Z][\w.]*)?\s*$/i.test(t.trim())) return "it ends with a sign-off name";
  return "";
}

const day = (iso) => String(iso || "").slice(0, 10);
function payload(app, store, r) {
  const p = { kind: "review", app, store, id: r.id, stars: r.stars, title: (r.title || "").slice(0, 200), body: (r.body || "").slice(0, BODY), date: day(r.date), country: r.country || "" };
  if (r.version) p.version = r.version;
  if (r.answered) { p.answered = true; p.reply = String(r.reply || "").slice(0, BODY); }
  return p;
}

async function hook(env, f, p) {
  const r = await f(env.SALES_HOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
  if (!r.ok) { const e = new Error(`Home Assistant said HTTP ${r.status}`); e.status = r.status; throw e; }
}

const has = (env, ...k) => k.every((x) => env[x] && String(env[x]).trim());

async function fetchAll(env, deps) {
  const f = deps.fetch || fetch, log = deps.log || console.log, now = deps.now || Date.now();
  if (!has(env, "SALES_HOOK")) { log("SALES_HOOK not set yet: nothing sent"); return 0; }
  const days = Math.min(400, Math.max(1, parseInt(env.FETCH_DAYS, 10) || DAYS));
  const since = now - days * 86400000;
  const iosOn = has(env, "KEY_ID", "ISSUER", "KEY_P8") || !!deps.token;
  let key = null, bad = 0;
  try { key = play.parseKey(env.PLAY_REVIEWS_JSON); } catch (e) { log("Google Play: " + e.message); bad++; }
  if (!iosOn) log("App Store: not set up yet");
  if (!key && !bad) log("Google Play: not set up yet");
  const popt = { fetch: f, key, since }; // one Google sign-in for all three apps
  for (const [app, a] of Object.entries(APPS)) {
    for (const store of ["ios", "play"]) {
      const label = `${a.name} ${STORES[store]}`;
      if (store === "ios" ? !iosOn : !key) continue;
      let revs;
      try { revs = store === "ios" ? await apple.list(a.apple, { fetch: f, token: deps.token, since }) : await play.list(a.play, popt); }
      catch (e) { log(`${label}: couldn't read reviews (${e.status ? "HTTP " + e.status : "error"})`); bad++; continue; }
      const done = revs.filter((r) => r.answered).length;
      let sent = 0;
      for (const r of revs) {
        try { await hook(env, f, payload(app, store, r)); sent++; }
        catch (e) { log(`${label}: Home Assistant didn't take one (${e.status ? "HTTP " + e.status : "error"})`); bad++; }
      }
      log(`${label}: ${sent} sent (${done} already answered)`);
    }
  }
  return bad;
}

async function replyOne(env, deps) {
  const f = deps.fetch || fetch, log = deps.log || console.log;
  const store = String(env.STORE || "").trim(), app = String(env.APP || "").trim(), id = String(env.ID || "").trim(), text = String(env.TEXT || "").trim();
  if (!STORES[store]) throw new Error("refused: store must be ios or play");
  if (!APPS[app]) throw new Error("refused: app must be siphon, corkbark or leaflitter");
  if (!id) throw new Error("refused: no review id");
  const why = replyProblem(store, text);
  if (why) throw new Error("refused: " + why);
  const label = `${APPS[app].name} ${STORES[store]}`;
  let out;
  if (store === "ios") {
    if (!has(env, "KEY_ID", "ISSUER", "KEY_P8") && !deps.token) throw new Error("refused: the App Store key isn't set up");
    out = await apple.reply(id, text, { fetch: f, token: deps.token });
  } else {
    const key = play.parseKey(env.PLAY_REVIEWS_JSON);
    if (!key) throw new Error("refused: Google Play: not set up yet (PLAY_REVIEWS_JSON)");
    out = await play.reply(APPS[app].play, id, text, { fetch: f, key });
  }
  log(`${label}: ${out}`);
  return 0;
}

async function main(env = process.env, deps = {}) {
  const mode = String(env.MODE || "fetch").trim();
  if (mode === "fetch") return fetchAll(env, deps);
  if (mode === "reply") return replyOne(env, deps);
  throw new Error("MODE must be fetch or reply");
}

module.exports = { main, replyProblem, payload, APPS, DAYS };
if (require.main === module) main().then((bad) => { if (bad) { console.log(`::error::${bad} problem(s) above`); process.exit(1); } })
  .catch((e) => { console.log("::error::" + (/^refused|^Apple said|^Google|^PLAY_REVIEWS_JSON|^MODE/.test(e.message) ? e.message : "failed (" + (e.status ? "HTTP " + e.status : e.name) + ")")); process.exit(1); });
