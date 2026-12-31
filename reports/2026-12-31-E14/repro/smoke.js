// boots all three apps once with nothing set up and prints the first screen (a check that the boots work)
const path = require("path");
const S = require("./sip-boot.js"), L = require("./leaf-boot.js"), C = require("./cork-boot.js"), LK = require("./look.js");
(async () => {
  S.setNow("2027-01-04T08:00:00");
  const s = await S.boot({});
  console.log("SIPHON errors:", s.errors.slice(0, 5)); console.log(LK.outline(s.w.document.body).slice(0, 60).join("\n"));
  const l = await L.boot({ now: "2027-01-04T08:00:00" });
  console.log("LEAF errs:", l.errs.slice(0, 5)); console.log(LK.outline(l.w.document.body).slice(0, 60).join("\n"));
  const c = await C.boot({ now: Date.parse("2027-01-04T08:00:00") });
  console.log("CORK errs:", c.errors.slice(0, 5)); console.log(LK.outline(c.w.document.body).slice(0, 60).join("\n"));
  process.exit(0);
})();
