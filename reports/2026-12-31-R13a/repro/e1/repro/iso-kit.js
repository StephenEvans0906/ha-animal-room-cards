// R11 part U: Leaflitter's jsdom boot WITH the shared look. test/iso-boot.js (the repo's own, and the one R10's repros
// used) never loads apps/shared/appkit.js, so it boots the old non-kit markup; the shipped app loads lib/appkit.js
// between isobreed.js and isolayout.js (apps/isopod/src/index.html). kitBoot(root) returns that root's iso-boot module with
// the kit put in its script list at the index.html place, when the root has the kit (older builds don't: unchanged).
//   const NB = require("./iso-kit.js")(REPO);  await NB.boot({...})
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e1w");
const GEN = path.join(__dirname, "..", "out", "_gen");
const made = {};
module.exports = function kitBoot(root) {
  root = path.resolve(root);
  if (made[root]) return made[root];
  const src0 = path.join(root, "test/iso-boot.js");
  if (process.env.NOKIT === "1" || !fs.existsSync(path.join(root, "apps/shared/appkit.js"))) return (made[root] = require(src0));
  let s = fs.readFileSync(src0, "utf8");
  const a = 'const ROOT = path.join(__dirname, "..");';
  if (!s.includes(a)) throw new Error("iso-kit: iso-boot.js has no ROOT line");
  s = s.replace(a, `const ROOT = ${JSON.stringify(root)};`).replace('require("jsdom")', `require(${JSON.stringify(path.join(REPO, "node_modules/jsdom"))})`);
  // E1: main's own iso-boot.js loads the kit now (R11 finding 8 fixed): then only ROOT and jsdom are swapped
  if (s.includes('"apps/shared/appkit.js"')) { /* already there */ } else if (!/"apps\/isopod\/src\/isobreed\.js", "apps\/isopod\/src\/isolayout\.js"/.test(s)) throw new Error("iso-kit: script list changed");
  else s = s.replace('"apps/isopod/src/isobreed.js", "apps/isopod/src/isolayout.js"', '"apps/isopod/src/isobreed.js", "apps/shared/appkit.js", "apps/isopod/src/isolayout.js"');
  // E1: index.html's lib/phototimeline.js and lib/appupdate.js, which the repo's rig leaves out (What's New "seen" needs appupdate)
  const html = fs.readFileSync(path.join(root, "apps/isopod/src/index.html"), "utf8");
  if (/lib\/phototimeline\.js/.test(html) && fs.existsSync(path.join(root, "cards/phototimeline.js")) && !s.includes('"cards/phototimeline.js"')) s = s.replace('"app/www/store.js",', '"cards/phototimeline.js", "app/www/store.js",');
  if (/lib\/appupdate\.js/.test(html) && fs.existsSync(path.join(root, "app/www/appupdate.js")) && !s.includes('"app/www/appupdate.js"')) s = s.replace('"apps/isopod/src/isoapp.js"]', '"app/www/appupdate.js", "apps/isopod/src/isoapp.js"]');
  fs.mkdirSync(GEN, { recursive: true });
  const f = path.join(GEN, `iso-boot-kit-${root.replace(/[^A-Za-z0-9]+/g, "_")}.js`);
  fs.writeFileSync(f, s);
  return (made[root] = require(f));
};
