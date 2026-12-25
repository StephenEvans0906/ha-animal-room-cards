// Reptile app care guide v3 (apps/reptile/www/rguide-data.js): a second care source (Reptiles Magazine, Josh's Frogs,
// next to ReptiFiles and Tortoise Trust) firms up husbandry values. A temperature or humidity shown without "About" must
// come from two different care sites; every entry keeps its provenance; Stephen's own animals have their core fields
// (temps, humidity) firmed by two sources where they could be; the new source keys resolve to real URLs.
const assert = require("assert");
const D = require("../apps/reptile/www/rguide-data.js");
const G = require("../apps/reptile/www/rguide.js");
const CARE = ["rf", "jf", "rm", "tt", "rc", "bw", "la"]; // v4 (test1390) added Reptile Centre, Backwater Reptiles, LiveAquaria
const sites = (e) => new Set(e.src.map((s) => s.split(":")[0]).filter((k) => CARE.includes(k)));
const CORE = ["day", "night", "bask", "rh", "rhN", "water"];
// provenance on every entry
for (const e of D) {
  assert.ok(e.src.length >= 1 && /^20\d\d-\d\d$/.test(e.checked), e.id + " provenance");
  assert.strictEqual(G.sources(e).length, e.src.length, e.id + " every source resolves");
  // the two-source rule: a confirmed (no "About") temperature or humidity has two care sites behind it
  const firm = CORE.filter((f) => e[f] && !e.unc.includes(f));
  if (firm.length) assert.ok(sites(e).size >= 2, `${e.id} ${firm} shown as confirmed with care sites ${[...sites(e)]}`);
}
// the new keys
assert.strictEqual(G.SRC.jf[0], "Josh's Frogs");
const corn = G.byId("corn-snake");
const urls = G.sources(corn).map((s) => s.url);
assert.ok(urls.some((u) => /^https:\/\/(joshsfrogs|reptilesmagazine)\.com\/\S+$/.test(u)), "corn snake has a Josh's Frogs or Reptiles Magazine page " + urls);
assert.ok(/Sources: .*(Josh's Frogs|Reptiles Magazine)/.test(G.sourceLine(corn)), G.sourceLine(corn));
G.sources({ src: ["rm:corn-snake-care-sheet", "jf:care-sheet/caring-for-corn-snakes"] }).forEach((s) => assert.ok(/^https:\/\/[a-z.]+\/\S+$/.test(s.url), s.url));
// Stephen's animals: core fields firmed by two sources, no "About" on them
const STEPHEN = ["ball-python", "jungle-carpet-python", "green-tree-python", "california-kingsnake", "corn-snake", "rough-green-snake", "veiled-chameleon", "giant-day-gecko", "crested-gecko", "kuhls-flying-gecko", "blue-poison-dart-frog", "dyeing-dart-frog", "golden-poison-frog", "whites-tree-frog", "pacman-frog", "chubby-frog"];
let firmed = 0;
for (const id of STEPHEN) {
  const e = G.byId(id);
  assert.ok(e, id);
  const card = Object.fromEntries(G.card(e));
  if (!e.unc.includes("day")) {
    firmed++;
    assert.ok(sites(e).size >= 2, id + " two care sites");
    assert.ok(!/^About/.test(card["Day Temp"]), id + " Day Temp " + card["Day Temp"]);
  } else assert.ok(/^About/.test(card["Day Temp"]), id + " unconfirmed Day Temp says About");
}
assert.ok(firmed >= 12, `Stephen's animals with firm day temps: ${firmed}`);
// v3 firmed a real share of the guide's temperatures
const dayFirm = D.filter((e) => !e.unc.includes("day")).length;
assert.ok(dayFirm >= 80, `entries with a firm day temp: ${dayFirm}`);
console.log(`test1103 ok (${firmed}/${STEPHEN.length} of Stephen's animals firm, ${dayFirm} entries with firm day temps)`);
