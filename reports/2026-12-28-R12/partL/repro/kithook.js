// R11 part L: preload for running the repo's own Leaflitter jsdom tests on the new look.
//   REPO=<checkout> node -r <OUT>/repro/kithook.js <checkout>/test/testNNN.js
// Any require of test/iso-boot.js gets kitboot.js instead (the same boot with every script index.html loads, the shared
// app kit apps/shared/appkit.js included). Nothing in the checkout is changed.
const Module = require("module"), path = require("path");
const kit = require("./kitboot.js");
const real = Module._load;
Module._load = function (req, parent, isMain) {
  if (/(^|[\/\\])iso-boot(\.js)?$/.test(req)) return kit;
  return real.apply(this, arguments);
};
