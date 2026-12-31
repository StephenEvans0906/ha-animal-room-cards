// E15: Leaflitter's import at 5 of 5 Free with ONE new colony. Two helpers fixed this sheet's wording (E4 #12 for Corkbark
// with Rule 0, E5 #11), and the merge (82649edd) kept E5's words, which always say "These". Corkbark's says "this one goes".
// REPO=<checkout> node leaf-noroom-one.js   (uses the repo's test/e5leaf.js rig)
const path = require("path"), REPO = process.env.REPO || "/root/w/e15w";
const L = require(path.join(REPO, "test/e5leaf.js")), { tick } = require(path.join(REPO, "test/iso-boot.js"));
(async () => {
  const c = await L.boot({ now: "2027-01-04T19:00:00", pro: false });
  for (const n of ["Dairy Cow", "Zebra", "Rubber Ducky", "Panda King", "Magic Potion"]) await L.addColony(c, { name: n, count: 20 });
  await c.w.IsoApp.importBytes("one.csv", new TextEncoder().encode("Name,Count\nLemon Blue,20\n")); await tick(200);
  console.log(`${REPO}: ${(c.sheet().match(/The Free Version[^]*?brings (it|them) back\.?/) || [c.sheet().slice(0, 300)])[0]}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
