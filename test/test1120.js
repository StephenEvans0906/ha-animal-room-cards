// Isopod guide v2, the data (test1120): 150+ entries checked in December 2026, every one with sources (keys into
// ISOPOD_GUIDE_SRC, each an https URL) and checked: "2026-12"; every v1 id still there (colonies link by id); no duplicate
// ids or names; sane ranges; approximate entries say why; current taxonomy with the old names still found; every alias
// finds its entry; five springtail cultures that are never offered as an isopod colony's species.
const { check, done, read } = require("./iso-boot.js");
global.window = global;
eval(read("apps/isopod/src/isoguide-data.js"));
eval(read("apps/isopod/src/isoguide.js"));
const G = window.ARC.ISOGUIDE, RAW = window.ISOPOD_GUIDE_DATA, SRC = window.ISOPOD_GUIDE_SRC;
const V1 = ["porcellio-scaber","scaber-dalmatian","scaber-orange","scaber-calico","scaber-spanish-orange","scaber-lava","scaber-koi","scaber-ghost","porcellio-laevis","laevis-dairy-cow","laevis-orange","laevis-milkback","laevis-panda","porcellio-dilatatus","dilatatus-giant-canyon","dilatatus-magic-potion","porcellio-expansus","porcellio-hoffmannseggi","porcellio-bolivari","porcellio-ornatus","ornatus-high-yellow","ornatus-pied","porcellio-werneri","porcellio-haasi","porcellio-spinicornis","porcellio-duboscqui","porcellio-magnificus","porcellio-succinctus","porcellio-flavomarginatus","porcellio-silvestrii","porcellio-spatulatus","porcellionides-pruinosus","pruinosus-powder-blue","pruinosus-powder-orange","pruinosus-white-out","pruinosus-oreo-crumble","armadillidium-vulgare","vulgare-magic-potion","vulgare-orange-vigor","vulgare-jelly-bean","vulgare-super-spotted","vulgare-t-albino","vulgare-calico","armadillidium-maculatum","armadillidium-klugii","klugii-dubrovnik","armadillidium-gestroi","armadillidium-esterelanum","armadillidium-espanol","armadillidium-nasatum","armadillidium-granulatum","armadillidium-frontirostre","armadillidium-werneri","armadillidium-peraccae","cubaris-murina","murina-papaya","cubaris-rubber-ducky","cubaris-amber-ducky","cubaris-mandarin-ducky","cubaris-panda-king","cubaris-jupiter","cubaris-shrimp","cubaris-lemon-blue","cubaris-cappuccino","cubaris-white-shark","oniscus-asellus","oniscus-orange","philoscia-muscorum","trachelipus-rathkii","cylisticus-convexus","agabiformius-lentus","trichorhina-tomentosa","trichorhina-dwarf-purple","atlantoscia-floridana","venezillo-parvus","nesodillo-archangeli","merulanella-ember-bee","merulanella-ruby","laureola-sp","spherillo-sp","pseudarmadillo-sp","armadillo-officinalis"];
const spr = G.list.filter((e) => e.kind === "springtail"), iso = G.list.filter((e) => e.kind !== "springtail");

// ---- size and ids ----
check(iso.length >= 150 && G.count() === iso.length, `150+ isopod species and morphs (${iso.length})`);
check(V1.every((id) => G.byId(id)), `every v1 id is kept${V1.filter((id) => !G.byId(id)).length ? ": missing " + V1.filter((id) => !G.byId(id)).join(", ") : ""}`);
check(RAW.every((e) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) && new Set(RAW.map((e) => e.id)).size === RAW.length, "ids are unique lowercase-hyphen words");
const spN = RAW.filter((e) => !e.of).map((e) => e.n.toLowerCase());
check(new Set(spN).size === spN.length, "no two species share a name");
const mN = RAW.filter((e) => e.of).map((e) => `${e.of}|${e.n.toLowerCase()}`);
check(new Set(mN).size === mN.length, "no species has two morphs of the same name");
check(RAW.filter((e) => e.of).every((m) => RAW.find((s) => s.id === m.of && !s.of)), "every morph names a species");

// ---- provenance ----
const keys = Object.keys(SRC || {});
check(keys.length >= 100 && keys.every((k) => Array.isArray(SRC[k]) && SRC[k][0] && /^https:\/\/[^\s]+$/.test(SRC[k][1])), `a source table of labeled https URLs (${keys.length})`);
const noSrc = RAW.filter((e) => !Array.isArray(e.src) || !e.src.length || e.src.some((k) => !SRC[k]) || e.checked !== "2026-12");
check(!noSrc.length, `every entry has its own sources and checked 2026-12${noSrc.length ? ": " + noSrc.map((e) => e.id).join(", ") : ""}`);
const used = new Set(RAW.flatMap((e) => e.src));
check(keys.every((k) => used.has(k)), "every source in the table is used");
check(RAW.filter((e) => !e.of && e.kind !== "springtail").filter((e) => e.src.length >= 2 || e.approx).length === RAW.filter((e) => !e.of && e.kind !== "springtail").length, "a species has two sources or says it is approximate");
check(G.byId("laevis-dairy-cow").src.length > RAW.find((e) => e.id === "laevis-dairy-cow").src.length, "a morph adds its species' sources");
check(G.srcLine(G.byId("porcellio-scaber")).startsWith("Sources: ") && G.srcLine(G.byId("porcellio-scaber")).endsWith(" · Checked Dec 2026"), `the source line (${G.srcLine(G.byId("porcellio-scaber"))})`);
check(/checked Dec 2026/.test(G.careCard(G.byId("cubaris-rubber-ducky")).sources) && !/hobby consensus/.test(G.careCard(G.byId("cubaris-rubber-ducky")).sources), "the care card names its sources");
const apx = RAW.filter((e) => e.approx);
check(apx.length >= 10 && apx.every((e) => typeof e.approx === "string" && e.approx.length > 10 && (G.byId(e.id).unc.length > 0)), `approximate entries say why and mark About (${apx.length})`);
check(!/\btick/i.test(JSON.stringify(RAW)) && !/\d\s?(°C|cm|mm)\b/.test(JSON.stringify(RAW)), "no tick wording, US units only");

// ---- sane ranges ----
const odd = G.list.filter((e) => e.t[1] - e.t[0] < 5 || e.t[0] < 50 || e.t[0] > 75 || e.t[1] < 70 || e.t[1] > 90 || e.sz > 2 || (e.kind === "springtail" ? e.sz > 0.2 : e.sz < 0.08) || (e.brood && +e.brood.split("-")[0] >= +e.brood.split("-")[1]));
check(!odd.length, `temperatures, sizes and broods are sane${odd.length ? ": " + odd.map((e) => e.id).join(", ") : ""}`);
check(G.byId("porcellio-hoffmannseggi").sz >= G.byId("porcellio-scaber").sz * 1.5 && G.byId("trichorhina-tomentosa").sz < 0.3, "giants are big and dwarfs small");
check(G.list.filter((e) => e.moist === "dry").every((e) => e.vent !== "Low") && G.list.filter((e) => e.temper === "molts").every((e) => e.pro !== "Low"), "dry bins aren't low-airflow; molt eaters need protein");

// ---- taxonomy: current names, old names still found ----
const sci = (id) => G.byId(id).sci;
check(sci("porcellionides-pruinosus") === "Porcellionides pruinosus" && sci("armadillidium-klugii") === "Armadillidium klugii" && sci("porcellio-hoffmannseggi") === "Porcellio hoffmannseggii" && sci("nesodillo-archangeli") === "Nesodillo arcangelii" && G.byId("merulanella-ember-bee").g === "Ardentiella", "current scientific names");
const M = (q) => { const m = G.match(q); return m ? m.id || `?${m.choices.join(",")}` : null; };
const exp = { "Merulanella Ember Bee": "merulanella-ember-bee", "Ember Bee": "merulanella-ember-bee", "Porcellio hoffmannseggi": "porcellio-hoffmannseggi", "Nesodillo archangeli": "nesodillo-archangeli", "Little Sea": "cubaris-murina", "Saint Lucia": "vulgare-jelly-bean", "Florida Fast": "atlantoscia-floridana", "Peach Nasatum": "nasatum-peach", "Red Tiger": "cubaris-red-tiger" };
const wrong = Object.entries(exp).filter(([q, id]) => M(q) !== id).map(([q, id]) => `${q} → ${M(q)} (want ${id})`);
check(!wrong.length, `old and trade names find the entry${wrong.length ? ": " + wrong.join("; ") : ""}`);
const lost = []; for (const e of G.list) for (const a of [e.n, ...(e.syn || [])]) if (!G.search(a, 40).some((x) => x.id === e.id)) lost.push(`${e.id}: ${a}`);
check(!lost.length, `search finds every name and alias${lost.length ? ": " + lost.slice(0, 8).join(", ") : ""}`);
const shared = new Map(); for (const e of G.list) for (const a of e.syn || []) { const k = G.tokens(a).join(" "); shared.set(k, [...(shared.get(k) || []), e.id]); }
const clash = [...shared].filter(([k, v]) => new Set(v).size > 1).map(([k]) => k).sort();
check(clash.every((k) => ["dwarf striped", "pied", "whiteout"].includes(k)), `aliases two entries share are only the known ones (${clash.join(", ")})`);

// ---- springtails ----
check(spr.length >= 5 && spr.every((e) => e.id.startsWith("springtail-") && !("price" in e) && !("temper" in e) && e.diff && e.moist && e.t && e.breed), `springtail cultures (${spr.length}) with their own fields`);
check(["Silver", "Tropical Pink", "Orange", "Temperate White"].every((n) => spr.some((e) => e.n.startsWith(n))), "Silver, Tropical Pink, Orange and Temperate White are in");
check(G.byId("springtail-temperate-white").sci === "Folsomia candida" && G.search("Pink Springtails")[0].id === "springtail-tropical-pink", "Temperate White is Folsomia candida; Pink finds Tropical Pink");
check(M("Temperate White Springtails") === null && M("Folsomia candida") === null && M("Springtails") === null, "a springtail is never offered as a colony's species");
const sc = G.careCard(G.byId("springtail-silver"));
check(!sc.protein_calcium && /Mites/.test(sc.watch_out) && sc.guide === "springtail-silver" && /°F\.$/.test(sc.temperature), "a springtail care card has no isopod protein and calcium line");
done("test1120");
