// Shared boot for the R11 Leaflitter tests (test3620-test3639): d9leaf.js's app (iso-boot.js), with the shared app kit
// (apps/shared/appkit.js) loaded first, so the new look is drawn as on the phone. appkit.js needs nothing the app loads
// before it, so it goes in through boot's setup hook; if iso-boot.js loads the kit itself, the kit's own guard
// (window.APPKIT) keeps the second copy out. Not a test itself.
const L = require("./d9leaf.js");
const { read } = require("./iso-boot.js");
const KIT = read("apps/shared/appkit.js");
async function app(opts = {}) {
  const setup = opts.setup;
  const a = await L.app({ ...opts, setup: (w) => { w.eval(KIT); if (setup) setup(w); } });
  if (!a.w.APPKIT) throw new Error("the kit didn't load");
  return a;
}
module.exports = { ...L, app };
