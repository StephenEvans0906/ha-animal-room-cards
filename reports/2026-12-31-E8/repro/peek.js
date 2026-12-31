// quick look: the main screen's tree for one app
const path = require("path"); const { BOOT, REPO, tick } = require("./boot"); const { Cascade } = require("./cascade"); const A = require("./a11ylib");
const fs = require("fs");
const { cascadeFor } = require("./csfor");
if (require.main === module) (async () => { const app = process.argv[2]; const h = await BOOT[app](); const cs = await cascadeFor(h); const t = A.tree(h.w.document, cs); console.log("top:", t.top && A.describe(t.top)); for (const it of t.items) console.log((it.nested ? "  NESTED " : "") + A.say(it), " <" + A.describe(it.e) + ">"); process.exit(0); })();

