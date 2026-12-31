// A Pro For Everyone build must never reach App Review (E9 #3). The App Store can't show how a build was stamped, so the
// TestFlight upload (app/ios/scripts/testflight.sh, scripts/roomapp-ios/testflight.sh) writes MARK into that build's
// TestFlight "What to Test" when the shipped build.json / appconfig.js says proForAll true, and fails if it can't.
// The submit scripts (scripts/ios-submit-siphon.js, scripts/roomapp-ios/submit.js) read it back here and refuse such a build.
const MARK = "PRO FOR EVERYONE";
const TEXT = `${MARK}: TestFlight testers only. Every Pro feature is unlocked with no purchase. Never submit this build to App Review.`;
const isMarked = (locs) => (locs || []).some((l) => new RegExp(MARK, "i").test(String((l.attributes || {}).whatsNew || "")));
// api: the submit script's client (call(method, path)); b: the build it picked. Throws when the build is a Pro For Everyone one,
// or when its What to Test can't be read (so a failed read never lets one through; 404, no such list, is a build with none).
async function check(api, b) {
  let locs;
  try { locs = (await api.call("GET", `v1/builds/${b.id}/betaBuildLocalizations?limit=50`)).data || []; }
  catch (e) { if (e.status === 404) locs = []; else throw new Error(`refused: couldn't read build ${b.attributes.version}'s TestFlight What to Test, so it can't be checked for Pro For Everyone (${e.message})`); }
  if (isMarked(locs)) throw new Error(`refused: build ${b.attributes.version} is a Pro For Everyone TestFlight build (its What to Test says so): it unlocks Pro for everyone, so it must never go to App Review. Build a normal one (pro_for_all off) and pass --build with its number`);
}
module.exports = { MARK, TEXT, isMarked, check, ALLOWED: [/^GET v1\/builds\/[\w-]+\/betaBuildLocalizations$/] };
