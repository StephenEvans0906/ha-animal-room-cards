// Isopod guide v2.1 (test1123): "Magic Potion" is the Armadillidium vulgare morph sold in the US. The name (and
// "Magic Potion Isopods") links to vulgare-magic-potion; the old dilatatus-magic-potion id still resolves for colonies
// already linked to it, labeled as the unconfirmed listing and never offered first.
const { check, done, read } = require("./iso-boot.js");
global.window = global;
eval(read("apps/isopod/src/isoguide-data.js"));
eval(read("apps/isopod/src/isoguide.js"));
const G = window.ARC.ISOGUIDE;
for (const q of ["Magic Potion", "Magic Potion Isopods", "magic potion", "Magic Potions"]) {
  const m = G.match(q);
  check(m && m.id === "vulgare-magic-potion", `"${q}" links to the vulgare Magic Potion (${JSON.stringify(m)})`);
}
const v = G.byId("vulgare-magic-potion");
check(v && v.sci === "Armadillidium vulgare" && v.src.length >= 2 && v.src.some((k) => /joshsfrogs\.com/.test(window.ISOPOD_GUIDE_SRC[k][1])), "it has vulgare care and sources, Josh's Frogs among them");
const d = G.byId("dilatatus-magic-potion");
check(d && d.sci === "Porcellio dilatatus" && /Unconfirmed/.test(d.n) && d.approx, `the old dilatatus id still resolves, labeled unconfirmed (${d && d.n})`);
check(G.search("Magic Potion", 5)[0].id === "vulgare-magic-potion", "search offers the vulgare morph first");
check(G.match("Magic Potion Dilatatus").id === "dilatatus-magic-potion", "the dilatatus listing is still findable by its own name");
done("test1123");
