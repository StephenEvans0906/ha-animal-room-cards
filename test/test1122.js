// Isopod guide v2.1 (test1122): the Josh's Frogs cross-check. Every entry still has provenance; each field firmed in
// v2.1 is no longer "About" and its entry has two or more sources, one of them the new Josh's Frogs page; disagreements
// are marked "About"; the 41 approximate entries and the 9 unconfirmed ids are all kept.
const { check, done, read } = require("./iso-boot.js");
global.window = global;
eval(read("apps/isopod/src/isoguide-data.js"));
const RAW = window.ISOPOD_GUIDE_DATA, SRC = window.ISOPOD_GUIDE_SRC;
const by = (id) => RAW.find((e) => e.id === id);
const unc = (id) => by(id).unc || [];

check(RAW.length >= 171, `the 171 v2 entries kept, and the Dec 29 additions (${RAW.length})`);
const noProv = RAW.filter((e) => !Array.isArray(e.src) || !e.src.length || e.src.some((k) => !SRC[k] || !/^https:\/\//.test(SRC[k][1])) || e.checked !== "2026-12");
check(!noProv.length, `every entry still has provenance${noProv.length ? ": " + noProv.map((e) => e.id).join(", ") : ""}`);

const FIRMED = { "scaber-lemonade": "price", "pruinosus-white-out": "price", "pruinosus-oreo-crumble": "price", "maculatum-yellow": "price", "porcellio-spinicornis": "price", "cubaris-white-shark": "price", "armadillidium-klugii": "breed", "klugii-dubrovnik": "n" };
for (const [id, f] of Object.entries(FIRMED)) {
  const e = by(id);
  check(e && !unc(id).includes(f), `${id}: ${f} is firm`);
  check(e && e.src.length >= 2 && e.src.some((k) => /joshsfrogs\.com\/sp\//.test(SRC[k][1])) && e.src.some((k) => !/joshsfrogs/.test(SRC[k][1])), `${id}: two sources, Josh's Frogs and another`);
}
check(["scaber-lemonade", "pruinosus-white-out", "pruinosus-oreo-crumble", "maculatum-yellow"].every((id) => !by(id).unc), "four entries are now fully two-source");
check(["laevis-orange", "laevis-milkback", "scaber-red-calico", "pruinosus-orange-cream", "vulgare-magic-potion", "cubaris-panda-king"].every((id) => unc(id).includes("price")), "price disagreements say About");
check(unc("atlantoscia-floridana").includes("t") && by("atlantoscia-floridana").t[0] === 60 && by("atlantoscia-floridana").t[1] === 80, "Florida Fast's temperature covers both sources and says About");

check(RAW.slice(0, 171).filter((e) => e.approx).length === 41, "41 of the v2 entries still approximate"); // (the Dec 29 additions follow them)
const NINE = ["laevis-panda", "dilatatus-magic-potion", "ornatus-pied", "vulgare-super-spotted", "vulgare-calico", "merulanella-ruby", "cubaris-shrimp", "cubaris-mandarin-ducky", "armadillidium-esterelanum"];
check(NINE.every((id) => by(id) && by(id).approx), "the 9 unconfirmed ids are kept and still approximate");
const jf = Object.keys(SRC).filter((k) => /^joshsfrogs\d+$/.test(k));
check(jf.length >= 51 && jf.every((k) => SRC[k][0] === "Josh's Frogs"), `Josh's Frogs sources, labeled (${jf.length})`);
check(new Set(Object.values(SRC).map((v) => v[1])).size === Object.keys(SRC).length, "no source URL is listed twice");
done("test1122");
