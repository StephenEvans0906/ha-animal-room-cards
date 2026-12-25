// Isopod app species guide, the data and its rules (test1060): apps/isopod/src/isoguide-data.js has 80+ entries, every one
// complete and in range (morphs take their species' care), names match the way people label bins ("is this the right
// species?"), ambiguous names ask instead of guessing, and the care card and care targets an entry gives.
const { check, done, read } = require("./iso-boot.js");
global.window = global;
eval(read("apps/isopod/src/isoguide-data.js"));
eval(read("apps/isopod/src/isoguide.js"));
const G = window.ARC.ISOGUIDE, RAW = window.ISOPOD_GUIDE_DATA;

// ---- the data ----
check(G.ready && G.list.length >= 80, `80+ entries (${G.list.length})`);
check(new Set(RAW.map((e) => e.id)).size === RAW.length, "ids are unique");
const species = RAW.filter((e) => !e.of), morphs = RAW.filter((e) => e.of);
check(species.length >= 50 && morphs.length >= 20, `${species.length} species and ${morphs.length} morphs`);
check(morphs.every((m) => species.some((s) => s.id === m.of)), "every morph names a species in the guide");
const KEYS = { diff: ["Beginner", "Intermediate", "Advanced"], moist: ["dry", "medium", "humid"], vent: ["High", "Medium", "Low"], pro: ["Low", "Medium", "High"], breed: ["Fast", "Moderate", "Slow"], temper: ["calm", "molts"], spring: ["yes", "caution"], price: [1, 2, 3, 4] };
// springtail cultures (kind "springtail") have no isopod-only fields (protein, brood, temperament, springtails, price)
const ISO_ONLY = ["pro", "temper", "spring", "price"];
const bad = G.list.filter((e) => !e.n || !e.sci || !e.g || !e.sub || !e.diet || !e.note || !(Array.isArray(e.t) && e.t.length === 2 && e.t[0] >= 50 && e.t[1] <= 90 && e.t[0] < e.t[1]) || !(e.sz > 0 && e.sz <= 2) || Object.entries(KEYS).some(([k, ok]) => !(e.kind === "springtail" && ISO_ONLY.includes(k)) && !ok.includes(e[k])) || (e.brood && !/^\d+-\d+$/.test(e.brood)));
check(!bad.length, `every entry is complete and in range${bad.length ? `: ${bad.map((e) => e.id).join(", ")}` : ""}`);
const UNC = new Set(["n", "sci", "diff", "moist", "t", "vent", "pro", "breed", "brood", "sz", "temper", "spring", "price"]);
check(RAW.every((e) => (e.unc || []).every((k) => UNC.has(k))), "uncertain fields name real fields");
check(G.list.every((e) => /^[A-Z0-9“"]/.test(e.n) && !/\b(a|an|the|of)\b/.test(e.n) && e.n.split(/\s+/).every((w) => /^[A-Z0-9+]/.test(w))), "hobby names are in Title Case");
check(G.list.every((e) => /[.!]$/.test(e.note) && /^[A-Z]/.test(e.note)), "beginner notes are sentences");
check(!RAW.some((e) => /\d\s?(°C|cm|mm)\b/.test(JSON.stringify(e))), "US units only (°F, inches)");
const dc = G.byId("laevis-dairy-cow");
check(dc.sci === "Porcellio laevis" && dc.morphOf === "porcellio-laevis" && dc.moist === "medium" && dc.t[0] === 60 && dc.temper === "molts" && dc.note.includes("Black and white"), "a morph takes its species' care with its own name and note");
check(G.byId("scaber-spanish-orange").unc.includes("price") && !G.byId("laevis-dairy-cow").unc.includes("price") && G.byId("laevis-dairy-cow").unc.includes("brood"), "a morph's About marks: its own, plus its species' for what it inherits");
const need = ["porcellio-scaber", "scaber-dalmatian", "scaber-orange", "scaber-calico", "scaber-spanish-orange", "scaber-lava", "laevis-dairy-cow", "laevis-orange", "dilatatus-giant-canyon", "dilatatus-magic-potion", "porcellio-expansus", "porcellio-hoffmannseggi", "porcellio-bolivari", "porcellio-ornatus", "porcellio-werneri", "armadillidium-vulgare", "vulgare-magic-potion", "vulgare-orange-vigor", "vulgare-jelly-bean", "armadillidium-maculatum", "armadillidium-klugii", "armadillidium-gestroi", "armadillidium-esterelanum", "armadillidium-espanol", "murina-papaya", "cubaris-rubber-ducky", "cubaris-panda-king", "cubaris-jupiter", "cubaris-shrimp", "cubaris-lemon-blue", "cubaris-amber-ducky", "pruinosus-powder-blue", "pruinosus-powder-orange", "pruinosus-white-out", "oniscus-asellus", "trichorhina-tomentosa", "nesodillo-archangeli", "merulanella-ember-bee", "venezillo-parvus", "philoscia-muscorum", "atlantoscia-floridana", "laureola-sp", "spherillo-sp", "pseudarmadillo-sp"];
const miss = need.filter((id) => !G.byId(id));
check(!miss.length, `the asked-for species and morphs are all in${miss.length ? `: missing ${miss.join(", ")}` : ""}`);
check(G.byId("porcellio-hoffmannseggi").temper === "molts" && G.byId("porcellio-laevis").temper === "molts" && G.byId("cubaris-rubber-ducky").temper === "calm", "molt eaters are marked");

// ---- matching what a bin is called ----
const M = (q) => { const m = G.match(q); return m ? m.id || `?${m.choices.join(",")}` : null; };
const exp = { "Rubber Ducky": "cubaris-rubber-ducky", "rubber duckies": "cubaris-rubber-ducky", "Dairy Cows Isopods": "laevis-dairy-cow", "Zebra": "armadillidium-maculatum", "P. scaber": "porcellio-scaber", "Porcellio scaber": "porcellio-scaber", "Porcellio scaber Dalmatian": "scaber-dalmatian", "Scaber Dalmatian": "scaber-dalmatian", "Powder Blue": "pruinosus-powder-blue", "Dwarf Whites": "trichorhina-tomentosa", "Hoffmanseggi": "porcellio-hoffmannseggi", "Montenegro": "armadillidium-klugii", "Panda King": "cubaris-panda-king", "Amber Ducky": "cubaris-amber-ducky", "A. vulgare Magic Potion": "vulgare-magic-potion", "Magic Potion Dilatatus": "dilatatus-magic-potion", "Orange Laevis": "laevis-orange", "Orange Vigor": "vulgare-orange-vigor", "Atlantoscia": "atlantoscia-floridana", "Giant Canyon 10 Count": "dilatatus-giant-canyon", "Papaya Cubaris": "murina-papaya", "Shrimp Isopods": "cubaris-shrimp" };
const wrong = Object.entries(exp).filter(([q, id]) => M(q) !== id).map(([q, id]) => `${q} → ${M(q)} (want ${id})`);
check(!wrong.length, `bin names find their species${wrong.length ? `: ${wrong.join("; ")}` : ""}`);
check(M("Magic Potion") === "?vulgare-magic-potion,dilatatus-magic-potion" || M("Magic Potion") === "?dilatatus-magic-potion,vulgare-magic-potion", "Magic Potion (a vulgare and a dilatatus) asks which one");
check(/^\?/.test(M("Orange")) && /^\?/.test(M("Werneri")), "Orange and Werneri ask which one");
check(M("Isopods") === null && M("Springtails") === null && M("Cubaris") === null && M("Porcellio Rubber Ducky") === null && M("") === null, "generic or wrong-genus names match nothing");
check(/^\?/.test(M("Dalmation")) && M("Dalmation").includes("scaber-dalmatian") && /^\?(nasatum|werneri)-orange,(nasatum|werneri)-orange$/.test(M("Armadillidium Orange")), "a morph name several species have (Dalmatian, an Armadillidium Orange) asks which one");
check(!JSON.stringify(G.match("Rubber Ducky", new Set(["cubaris-rubber-ducky"])) || "").includes('"cubaris-rubber-ducky"'), "an answered Not This is left out");
check(G.search("cubaris", 50).length >= 10 && G.search("Rubber Ducky")[0].id === "cubaris-rubber-ducky", "search lists a whole genus and puts the exact name first");

// ---- care card and targets ----
const rd = G.byId("cubaris-rubber-ducky"), c = G.careCard(rd);
check(c.name === 'Rubber Ducky (Cubaris sp. "Rubber Ducky")' && c.guide === rd.id && /^Advanced; slow breeding$/.test(c.difficulty) && c.temperature === "70-80°F." && /^Twice a week/.test(c.mist_schedule), "care card: name, difficulty, temperature, misting (twice a week for humid)");
check(["moisture", "ventilation", "substrate", "diet", "protein_calcium", "watch_out", "confidence", "sources"].every((k) => typeof c[k] === "string" && c[k].length > 5), "care card fills every care field");
check(/Slow to breed/.test(c.watch_out) && /eat molting/.test(G.careCard(G.byId("porcellio-hoffmannseggi")).watch_out) && /damp side/.test(G.careCard(G.byId("porcellio-hoffmannseggi")).watch_out), "Watch Out says molt eating, springtail caution and slow breeding");
check(/^About /.test(G.careCard(G.byId("porcellio-bolivari")).temperature) && G.careCard(G.byId("porcellio-bolivari")).confidence.includes("approximate"), "uncertain values say About");
check(JSON.stringify(G.targets(rd)) === '{"moist":"humid","t":[70,80]}' && G.tgtText(G.targets(rd)) === "Humid · 70–80°F", "care targets: moisture and °F range");
const f = Object.fromEntries(G.facts(G.byId("scaber-dalmatian")));
check(f.Difficulty === "Beginner" && f.Moisture === "Medium · Half Damp, Half Dry" && f.Temperature === "About 60–85°F" && f.Breeding === "Fast · About 25–90 Per Brood" && f["Adult Size"] === "0.7 in" && f.Temperament === "About Peaceful" && f.Springtails === "Good Together" && f["Starter Price"] === "Under ~$20 (Varies)", "short care card rows (Title Case labels and values)");
check(G.replaceable(null) && G.replaceable({ error: "x" }) && G.replaceable({ guide: "a" }) && !G.replaceable({ guide: "a", edited: "2026-12-01" }) && !G.replaceable({ name: "Researched" }), "the guide replaces only a missing, failed or untouched guide care card");
done("test1060");
