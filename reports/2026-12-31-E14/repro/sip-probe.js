// probe: print the screen after a list of taps given on the command line (names or /regex/); for learning flows
const S = require("./sip-boot.js"); const { person } = require("./person.js");
(async () => {
  S.setNow(process.env.NOW || "2027-01-04T08:00:00");
  const h = await S.boot({ forcePro: process.env.FREE ? false : true }); const P = person(h.w);
  const steps = process.argv.slice(2);
  for (const s of steps) {
    if (s === "BACK") { await h.back(); continue; }
    if (s.startsWith("fill:")) { const [_, k, v] = s.split(":"); await P.fill(k.startsWith("#") ? k : (k.startsWith("/") ? new RegExp(k.slice(1, -1)) : k), v); continue; }
    const want = s.startsWith("/") ? new RegExp(s.slice(1, -1)) : s;
    try { await P.tap(want, 300); } catch (e) { console.log("!! " + e.message.slice(0, 3000)); break; }
  }
  console.log(P.screen().join("\n")); console.log("TOAST:", h.toast()); console.log("taps", P.taps, "fills", P.fills, "errors", h.errors.slice(0, 3));
  process.exit(0);
})();
