// R10 part C: Corkbark's sample animals (Try With Samples) still load under R9's new log checks (gear / bulb / mate references,
// prey and extra caps). Run: REPO=<checkout> node r10-samples.js   (output OUT/out/r10-samples.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js"); const { seedStore, sleep } = L;
(async () => {
  const T = await L.boot({ store: seedStore({ settings: { pro: true } }) });
  let err = ""; try { await T.R.addSamples(); } catch (e) { err = String(e && e.message || e); }
  await sleep(200);
  const line = `addSamples: error ${JSON.stringify(err)} · toast ${JSON.stringify(T.toast())} · animals ${T.R.db.lists.animals.length} · log ${T.R.db.lists.log.length} · errors ${JSON.stringify(T.errors.slice(0, 2))}`;
  console.log(line);
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r10-samples.txt"), line + "\n"); process.exit(0);
})();
