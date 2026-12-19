// N1R: the same photos restored twice at the same moment (photos.restore reads what's there, then adds in a second
// transaction). And a backup listing the same photo twice.
const { J, tick, IMG2, loadShared2 } = require("./h2.js");
(async () => {
  const w = loadShared2(), P = w.ARC.photos;
  const list = Array.from({ length: 5 }, (_, i) => ({ key: "tank:ta", at: 100 + i, data: IMG2(i) }));
  const r = await Promise.all([P.restore(list), P.restore(list)]);
  console.log(J({ restoredEach: r, stored: (await P.all()).length, expected: 5 }));
  const w2 = loadShared2(), P2 = w2.ARC.photos;
  console.log(J({ sameTwiceInOneFile: await P2.restore([list[0], { ...list[0] }, { ...list[0], data: IMG2("other") }]), stored: (await P2.all()).length }));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
