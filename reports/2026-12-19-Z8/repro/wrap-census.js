// Runs one of the W1 walks (walk1.js / walk2.js / extra-screens.js) with the Z8 census hooked into every census() call
// and every toast, then saves the strings to out/census-<name>.json. Run: REPO=<checkout> node wrap-census.js walk1
const fs = require("fs"), path = require("path");
const L = require("./lib.js"), C = require("./census2.js");
const name = process.argv[2] || "walk1";
const orig = L.census;
L.census = (h, where) => { orig(h, where); C.scan(h, where); h.toasts.forEach((t) => C.addToast(t, where)); };
const save = () => {
  const out = path.join(__dirname, "..", "out", `census-${name}.json`);
  fs.writeFileSync(out, JSON.stringify([...C.seen.values()].map((v) => ({ ...v, where: [...v.where] }))));
};
const realExit = process.exit.bind(process);
process.exit = (c) => { try { save(); } catch (e) { console.error(e); } realExit(c); };
process.on("beforeExit", save);
require(`./${name}.js`);
