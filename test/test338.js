// Species guide coverage (docs/species/coverage-2026-12-24.md): typed names, nicknames in parentheses and misspellings reach
// the right species; new entries don't take names from older ones; the new entries' care values make sense together.
// Run by test330.js (test/run.js lists that one); also runs by itself.
const assert = require("assert");
const S = require("./species-load.js")();
const m = (q, w) => (S.match(q, w ? { w } : undefined) || {}).id || null;
const cases = {
  // bichirs
  "Endlicher's Bichir": "endlichers-bichir", "Endlicher's Bichir (Linguine)": "endlichers-bichir", "endlichers bicher": "endlichers-bichir", "Endlicheri": "endlichers-bichir", "Saddled Bichir": "endlichers-bichir", "Polypterus endlicheri": "endlichers-bichir",
  "Ornate Bichir": "ornate-bichir", "Delhezi": "delhezi-bichir", "Lapradei Bichir": "lapradei-bichir", "Palmas Bichir": "palmas-bichir", "Weeksii": "weeks-bichir",
  "Senegal Bichir": "senegal-bichir", "Bichir": "senegal-bichir", "Dinosaur Bichir": "senegal-bichir", "Albino Bichir": "senegal-bichir", "Gray Bichir": "senegal-bichir",
  // rays, arowanas, datnoids and other big fish
  "Motoro": "motoro-stingray", "Motoro Sting Ray": "motoro-stingray", "Freshwater Stingray": "motoro-stingray", "Pearl Ray": "pearl-stingray", "Black Diamond Ray": "black-diamond-stingray", "Teacup Stingray": "teacup-stingray",
  "Silver Arowana (Big Guy)": "silver-arowana", "silver arrowana": "silver-arowana", "Jardini": "jardini-arowana", "Asian Arowana": "asian-arowana", "Datnoid": "indonesian-tiger-datnoid", "Indo Datnoid": "indonesian-tiger-datnoid",
  "Peacock Bass": "peacock-bass", "Bowfin": "bowfin", "Fahaka": "fahaka-puffer", "Mbu Puffer": "mbu-puffer", "Fire Eel": "fire-eel", "Piranhas": "red-bellied-piranha", "Tilapia": "nile-tilapia",
  // oddballs and brackish
  "Leaf Fish": "leaf-fish", "Ctenopoma": "leopard-ctenopoma", "Leopard Ctenopoma": "leopard-ctenopoma", "Dragon Goby": "dragon-goby", "Violet Goby": "dragon-goby", "Mudskippers": "mudskipper", "Columbian Shark": "colombian-shark-catfish",
  // plecos by number, cichlids, reef animals
  "L134": "leopard-frog-pleco", "L200 Pleco": "green-phantom-pleco", "L046": "zebra-pleco", "L144": "bristlenose-pleco", "Maingano": "maingano-cichlid", "Red Terror": "red-terror-cichlid",
  "Queen Angel": "queen-angelfish", "Koran Angel": "koran-angelfish", "Seahorse": "lined-seahorse", "Mantis Shrimp": "peacock-mantis-shrimp", "Marine Betta": "marine-betta",
  // older entries keep their names
  "Betta": "betta", "Female Betta": "betta", "Betta (Halfmoon)": "betta", "Peacock": "peacock-cichlid", "Green Terror": "green-terror", "Raphael": "striped-raphael-catfish", "Hillstream": "hillstream-loach", "Flagfish": "american-flagfish", "Male Flagfish": "american-flagfish", "Red Eye Tetra": "red-eye-tetra", "Neon Goby": "neon-goby", "Zebra Danio": "zebra-danio", "Clarkii": "clarkii-clownfish", "Flame Angel": "flame-angelfish",
  // parentheses: the part outside, else all of it, else the part inside
  "Neon Tetras (12)": "neon-tetra", "Tetra (Neon)": "neon-tetra", "Linguine (Endlicher's Bichir)": "endlichers-bichir", "Oscar [Bruno]": "oscar", "Betta (": "betta",
};
const bad = Object.entries(cases).filter(([q, id]) => m(q) !== id).map(([q, id]) => `${q}: ${m(q)} (want ${id})`);
assert.deepStrictEqual(bad, [], "matches:\n" + bad.join("\n"));
for (const q of ["Shark", "Tetra", "Loach", "Goby", "Puffer", "Tang", "Crayfish", "Bob (?)", "()", "(Linguine)"]) assert.strictEqual(m(q), null, `"${q}" suggests nothing (got ${m(q)})`);
assert.strictEqual(m("Koran Angel", "salt"), "koran-angelfish"); assert.strictEqual(m("Betta", "salt") === "marine-betta", false, "a bare Betta is never the Marine Betta");
// every main name and synonym, typed as written, finds its own species
const lost = [];
for (const s of S.list) for (const x of [s.n, ...s.syn]) if (m(x) !== s.id) lost.push(`${x} (${s.id}): ${m(x)}`);
assert.deepStrictEqual(lost, [], "names that miss their own species:\n" + lost.join("\n"));
// care values agree with each other and with the rules in Will It Fit?
for (const s of S.list) {
  const at = `${s.id}: `;
  if (s.g === "Fish" && s.sz >= 12) assert.ok(s.tank >= 30 && s.tank >= s.sz * 2, at + `${s.sz} in needs more than ${s.tank} gal`);
  if (s.g === "Fish" && s.sz >= 24 && !/eel|moray|dragon goby/i.test(s.n)) assert.ok(s.tank >= 125, at + `a ${s.sz} in fish in ${s.tank} gal`);
  if (s.tiny) assert.ok(s.sz <= 3.5, at + "tiny prey is small");
  const tip = S.fit({ gal: s.tank, targets: {}, w: s.w }, [], { sp: s.id, count: Math.max(1, s.school) });
  assert.ok(tip && tip.n.bad === 0, at + "fits an empty tank of its own smallest size");
  assert.ok(!tip.items.some((i) => i.kind === "size" && i.lv !== "good"), at + "own smallest tank is big enough");
  assert.ok(!/\bWC\b/.test(s.note) && !/\d ?(cm|mm|°C|liters?|litres?)\b/i.test(s.note), at + "US wording in the note");
}
// a tank of community fish and a new predator: the check says so
const f = S.fit({ gal: 200, targets: {}, w: "fresh" }, [{ name: "Neons", count: 10, sp: "neon-tetra" }], { sp: "endlichers-bichir", count: 1 });
assert.strictEqual(f.verdict, "bad", "a bichir with neon tetras is a conflict");
assert.ok(["motoro-stingray", "black-diamond-stingray", "pearl-stingray", "teacup-stingray"].every((id) => /Venomous/.test(S.byId(id).note)), "ray notes warn about the spine");
assert.ok(S.list.length >= 554, `coverage kept (${S.list.length})`);
console.log("test338 ok");
